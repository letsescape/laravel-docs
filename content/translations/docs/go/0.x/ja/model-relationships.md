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
- [Filtering by related models](#filtering-by-related-models)
    - [Filtering by a parent model](#filtering-by-a-parent-model)
    - [Filtering by the number of related models](#filtering-by-the-number-of-related-models)
- [Eager loading](#eager-loading)
    - [Nested eager loading](#nested-eager-loading)
    - [Constraining eager loads](#constraining-eager-loads)
    - [Counting related models](#counting-related-models)
    - [Sums, extremes, averages, and existence](#sums-extremes-averages-and-existence)
    - [Loading into models you already have](#loading-into-models-you-already-have)
    - [Reading loaded relationships](#reading-loaded-relationships)
- [Creating and updating related models](#creating-related-models)
- [Attaching and syncing join rows](#attaching-and-syncing-join-rows)
    - [Writing join-row columns](#writing-join-row-columns)
- [Defining join-row models](#defining-join-row-models)
    - [Accessing join-row attributes](#accessing-join-row-attributes)
    - [Querying join rows directly](#querying-join-rows-directly)
    - [Filtering and ordering by join-row columns](#filtering-and-ordering-by-join-row-columns)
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

<!-- Database tables are often related to one another. For example, a blog post belongs to the user who wrote it, and it may have many comments. Relationships let you declare these connections on your [models](models.md) once. You may then load the related models, filter by them, and create them without writing the join queries yourself. -->
データベースのテーブルは、多くの場合、互いに関連しています。たとえば、ブログの投稿は、それを書いたユーザーに属し、多くのコメントを持つことがあります。リレーションを使うと、こうしたつながりを[models](models.md)上で一度だけ宣言できます。その後は、結合クエリを自分で書かずに、関連するモデルの読み込み、それらによる絞り込み、作成を行えます。

<!-- A relationship is a field of a model with a `model` tag that names the kind of relationship. For example, this `Post` belongs to a user and has many comments: -->
リレーションは、種類を指定する `model` タグが付いたモデルのフィールドです。例えば次の `Post` はユーザーに属し、複数のコメントを持ちます：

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
	Votes       int64      `json:"votes" db:",default"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`

	User     *User     `json:"user,omitzero" model:"belongs_to"`
	Comments []Comment `json:"comments,omitzero" model:"has_many"`
}
```

```go
// models/comment.go
package models

import "go.laravel.com/model"

type Comment struct {
	model.Model

	ID       int64  `json:"id"`
	PostID   int64  `json:"post_id"`
	UserID   int64  `json:"user_id"`
	Body     string `json:"body"`
	Approved bool   `json:"approved" db:",default"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
```

<!-- Once a relationship is declared, you can [eager-load](#eager-loading) it when you query the model. This handler loads a post with its author and its comments, then reads the author and the comments as the post's own fields: -->
リレーションを宣言すると、モデルの取得時に [eager-load](#eager-loading) できます。次のハンドラーは記事とその著者、コメントを読み込み、著者とコメントを記事自身のフィールドとして参照します：

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.Query[models.Post]().
		With("user", "comments").
		FromRoute(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"title":    post.Title,
		"author":   post.User.Name,
		"comments": len(post.Comments),
	})
}
```

<!-- Reading a relationship field never runs a query behind the scenes. You load the relationships you need up front with `With`, or query them directly with `model.Related`, and every query takes a context like `r`. So you can always see where your code talks to the database, and a loop over posts can't quietly run a query for each post. -->
リレーションシップのフィールドを読み取っても、裏でクエリが実行されることはありません。必要なリレーションシップは `With` であらかじめ読み込むか、`model.Related` で直接クエリし、すべてのクエリに `r` のようなコンテキストを渡します。そのため、コードのどこでデータベースとやり取りしているかを常に把握でき、投稿を処理するループ内で、投稿ごとにクエリがひそかに実行されることもありません。

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Each kind of relationship holds either one related model or many of them. For example, a post has one author but many comments, so its `User` field is a pointer and its `Comments` field is a slice. To declare a relationship, tag a field with the kind of relationship and give the field the type that this table lists: -->
各種類のリレーションシップは、関連するモデルを1つ、または複数保持します。たとえば、投稿には著者が1人、コメントが複数あるため、`User` フィールドはポインタ、`Comments` フィールドはスライスになります。リレーションシップを宣言するには、フィールドにリレーションシップの種類を示すタグを付け、この表に記載されている型を指定します:

<!--
| Tag | Field type | Holds |
| --- | --- | --- |
| `model:"has_one"` | `*Profile` | The model whose foreign key refers to this one |
| `model:"has_many"` | `[]Comment` | The models whose foreign keys refer to this one |
| `model:"belongs_to"` | `*User` | The model this one's foreign key refers to |
| `model:"belongs_to_many"` | `[]Tag` | The models a join table links to this one |
| `model:"has_one_through,through=car.owner"` | `*Owner` | The model reached through another relationship (for example, the owner of a mechanic's car) |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | The models reached through another relationship (for example, the deployments of a project's environments) |
| `model:"morph_to"` | `Commentable`, an interface | The model that this one's type and key columns refer to, which may be one of several types |
| `model:"morph_one,name=imageable"` | `*Image` | The model whose type and key columns refer to this one |
| `model:"morph_many,name=commentable"` | `[]Comment` | The models whose type and key columns refer to this one |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | The models a polymorphic join table links to this one |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | The models of one type that a polymorphic join table links to this one |
-->
| タグ | フィールドの型 | 保持するもの |
| --- | --- | --- |
| `model:"has_one"` | `*Profile` | 外部キーがこのモデルを参照しているモデル |
| `model:"has_many"` | `[]Comment` | 外部キーがこのモデルを参照しているモデル |
| `model:"belongs_to"` | `*User` | このモデルの外部キーが参照するモデル |
| `model:"belongs_to_many"` | `[]Tag` | 中間テーブルがこのモデルに関連付けるモデル |
| `model:"has_one_through,through=car.owner"` | `*Owner` | 別のリレーションを介して取得されるモデル（例：整備士の車の所有者） |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | 別のリレーションシップを介して取得されるモデル（たとえば、プロジェクトの環境のデプロイ） |
| `model:"morph_to"` | `Commentable`、インターフェース | このモデルの型カラムとキーカラムが参照するモデル。複数の型のいずれかになり得ます |
| `model:"morph_one,name=imageable"` | `*Image` | 型とキーのカラムがこのモデルを参照しているモデル |
| `model:"morph_many,name=commentable"` | `[]Comment` | 型カラムとキーカラムがこのモデルを参照しているモデル |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | ポリモーフィックな中間テーブルがこのモデルに関連付けるモデル |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | ポリモーフィックな中間テーブルがこのモデルに関連付ける、1つの型のモデル群 |

<!-- The `morph` kinds are [polymorphic relationships](#polymorphic-relationships), which refer to more than one kind of model, such as a comment on either a post or a video. -->
`morph` 系の種類は、記事または動画へのコメントのように、複数の種類のモデルを参照する [polymorphic relationships](#polymorphic-relationships) です。

<!-- A relationship field isn't a database column, so a query leaves the field empty until you ask for the relationship with [eager loading](#eager-loading). A relationship's name is its field's name in snake case, as a column's name is, so `Comments` is `comments` and `BlogPosts` is `blog_posts`. You pass that name to `With`, `Has`, and the other methods on this page. If you misspell a relationship's name, Laravel panics and lists the relationships the model does have: -->
リレーションのフィールドはデータベースのカラムではないため、[eager loading](#eager-loading) で要求するまでクエリはそのフィールドを空にします。リレーション名はカラム名と同様にフィールド名のスネークケースで、`Comments` は `comments`、`BlogPosts` は `blog_posts` です。この名前を `With`、`Has`、およびこのページの他のメソッドに渡します。名前を間違えると Laravel はパニックを起こし、モデルに存在するリレーションを列挙します：

```text
model: Post has no relationship "coments": its relationships are user, comments
```

<!-- Relationships follow Laravel's naming conventions for keys and tables. If your columns have other names, you may name them in the tag after the kind and a comma, as in `model:"belongs_to,foreign_key=author_id"`. -->
リレーションはキーとテーブルについて Laravel の命名規則に従います。カラム名が異なる場合は、`model:"belongs_to,foreign_key=author_id"` のように、タグの種類の後にカンマで区切って指定できます。

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `has_many` relationship connects a model to any number of related rows. For example, a user has many posts, and each post's `user_id` column holds the user's ID. By default, Laravel expects the foreign key on the related table to be this model's type name in snake case followed by `_id` (`user_id` for `User` and `blog_post_id` for `BlogPost`). To give the `User` model in your application its posts, add a field: -->
`has_many` リレーションシップは、モデルを任意の数の関連行に結び付けます。たとえば、ユーザーには複数の投稿があり、各投稿の `user_id` カラムにはユーザーの ID が格納されます。デフォルトでは、Laravel は関連テーブルの外部キーが、このモデルの型名をスネークケースにして `_id` を付けたもの（`User` なら `user_id`、`BlogPost` なら `blog_post_id`）であると想定します。アプリケーションの `User` モデルにその投稿を持たせるには、フィールドを追加します:

```go
// models/user.go
type User struct {
	model.Model

	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	// Other fields...

	Posts []Post `json:"posts,omitzero" model:"has_many"`
}
```

<!-- A `has_one` relationship follows the same convention when each user has at most one related row, like a `Profile` with a `user_id` column. Its field is a pointer, which stays nil when the user has no profile: -->
各ユーザーに関連する行が最大 1 つの場合、`has_one` リレーションシップも同じ規約に従います。たとえば、`user_id` カラムを持つ `Profile` がこれに当たります。そのフィールドはポインターで、ユーザーにプロフィールがない場合は nil のままになります:

```go
Profile *Profile `json:"profile,omitzero" model:"has_one"`
```

<!-- If the related model's column has another name, or holds something other than this model's ID, name the columns with `foreign_key` and `local_key`. For example, this relationship holds the posts whose `author_email` column matches the user's `email`: -->
関連モデルのカラム名が異なる場合や、このモデルの ID 以外の値を保持する場合は、`foreign_key` と `local_key` でカラムを指定します。例えば次のリレーションは、`author_email` カラムがユーザーの `email` と一致する記事を保持します：

```go
AuthoredPosts []Post `json:"authored_posts,omitzero" model:"has_many,foreign_key=author_email,local_key=email"`
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `belongs_to` relationship is the other side of a `has_one` or `has_many` relationship. It reads a foreign key column on this model that holds the related model's ID. By default, the foreign key is the relationship's name followed by `_id`, so `User` reads `user_id`. If the column is nullable (like a post's `editor_id`), make the key field a pointer. A post without an editor then loads a nil `Editor`: -->
`belongs_to` リレーションシップは、`has_one` または `has_many` リレーションシップの反対側に当たります。このモデルにある、関連モデルの ID を格納する外部キーカラムを読み取ります。デフォルトでは、外部キーはリレーションシップ名に `_id` を付けたものなので、`User` は `user_id` を読み取ります。カラムが NULL を許容する場合（投稿の `editor_id` など）は、キーフィールドをポインターにします。すると、編集者のいない投稿では、`Editor` が nil として読み込まれます:

```go
// models/post.go
type Post struct {
	model.Model

	ID       int64  `json:"id"`
	UserID   int64  `json:"user_id"`
	EditorID *int64 `json:"editor_id"`

	User   *User `json:"user,omitzero" model:"belongs_to"`
	Editor *User `json:"editor,omitzero" model:"belongs_to"`
}
```

<!-- If your columns don't follow the convention, name them in the tag. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. For example, this `Author` relationship reads the post's `author_email` column, which holds a user's `email` instead of their ID: -->
カラムが規則に従わない場合はタグで名前を指定します。`foreign_key` はこのモデルのカラムで、`owner_key` はその値と一致する関連モデルのカラムです。例えば次の `Author` リレーションは、ユーザー ID ではなく `email` を保持する記事の `author_email` カラムを読みます：

```go
Author *User `json:"author,omitzero" model:"belongs_to,foreign_key=author_email,owner_key=email"`
```

<!-- To find the posts a user wrote or edited, check out the section on [filtering by a parent model](#filtering-by-a-parent-model). -->
ユーザーが執筆または編集した投稿を検索するには、[filtering by a parent model](#filtering-by-a-parent-model)のセクションを参照してください。

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. For example, a post may have many tags, and each tag may be on many posts. A `belongs_to_many` relationship links two models like these through a join table, where each row holds the key of one post and the key of one tag. Declare the relationship on both models: -->
両方向に複数のモデルを結び付ける関係もあります。例えば記事は多数のタグを持ち、各タグは多数の記事に付けられます。`belongs_to_many` は、各行に一つの記事のキーと一つのタグのキーを持つ結合テーブルを通じて、これらのモデルを結び付けます。両方のモデルにリレーションを宣言します：

```go
// models/post.go
type Post struct {
	model.Model

	ID int64 `json:"id"`
	// ...

	Tags []Tag `json:"tags,omitzero" model:"belongs_to_many"`
}
```

```go
// models/tag.go
type Tag struct {
	model.Model

	ID   int64  `json:"id"`
	Name string `json:"name"`

	Posts []Post `json:"posts,omitzero" model:"belongs_to_many"`
}
```

<!-- By default, Laravel expects these names for the join table and its columns: -->
デフォルトでは Laravel は結合テーブルとカラムに次の名前を想定します：

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' type names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's type name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's type name in snake case, followed by `_id` | `tag_id` |
-->
| オプション | デフォルト | `Post` と `Tag` の場合 |
| --- | --- | --- |
| `table` | 両モデルの型名をスネークケースにし、アルファベット順に並べ、`_`で連結したもの | `post_tag` |
| `parent_column` | このモデルの型名をスネークケースにし、その後に `_id` を付けたもの | `post_id` |
| `related_column` | 関連モデルの型名をスネークケースにし、その後に `_id` を付けたもの | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index so that a post can't get the same tag twice: -->
[migration](migrations.md) で結合テーブルを作成します。同じタグが記事に二重に付かないよう、二つのキーカラムにユニークインデックスを指定します：

```go
// database/migrations/2026_11_10_130000_create_post_tag_table.go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPostTagTable(ctx context.Context) error {
	return schema.Create(ctx, "post_tag", func(table *schema.Blueprint) {
		table.ForeignID("post_id").Constrained().CascadeOnDelete()
		table.ForeignID("tag_id").Constrained().CascadeOnDelete()

		table.Unique("post_id", "tag_id")
	})
}
```

<!-- If your join table or its columns have other names, pass the options in the tag. For example, this relationship reads a user's roles from a `role_user` table whose user column is `member_id`: -->
結合テーブルやカラムの名前が異なる場合は、タグにオプションを指定します。例えば次のリレーションは、ユーザーカラムが `member_id` である `role_user` テーブルからユーザーのロールを読みます：

```go
Roles []Role `json:"roles,omitzero" model:"belongs_to_many,table=role_user,parent_column=member_id,related_column=role_id"`
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them. For example, a user may have placed many orders, while their account page shows only the latest one. Declare a `has_one` field with the `of_many` option next to the `has_many` field: -->
モデルに複数の関連モデルがあっても、そのうち一つだけ必要なことがあります。例えばユーザーが何度も注文していても、アカウントページでは最新の注文だけを表示します。`has_many` フィールドの隣に、`of_many` オプションを持つ `has_one` フィールドを宣言します：

```go
// models/user.go
type User struct {
	model.Model

	ID int64 `json:"id"`
	// ...

	Orders      []Order `json:"orders,omitzero" model:"has_many"`
	LatestOrder *Order  `json:"latest_order,omitzero" model:"has_one,of_many=latest"`
}
```

<!-- `LatestOrder` holds the order with the largest ID, and `of_many=oldest` would pick the order with the smallest ID. The field stays nil for a user who hasn't placed an order. -->
`LatestOrder` は ID が最大の注文を保持し、`of_many=oldest` を指定すると ID が最小の注文が選ばれます。注文していないユーザーの場合、このフィールドは nil のままです。

<!-- To pick by another column (for example, when the order was placed or how much it cost), name the column after `max:` or `min:`. These relationships pick the most recently placed order and the most expensive order: -->
別のカラム（たとえば、注文日時や注文金額）で選ぶには、`max:` または `min:` の後にカラム名を指定します。次のリレーションは、最も最近行われた注文と最も高額な注文を選びます。

```go
LatestOrder  *Order `json:"latest_order,omitzero" model:"has_one,of_many=max:placed_at"`
LargestOrder *Order `json:"largest_order,omitzero" model:"has_one,of_many=max:price"`
```

<!-- If two orders share the largest price, Laravel picks the order with the larger ID, and `min:` picks the order with the smaller ID. An order whose column is NULL is never picked. `morph_one` and [`has_one_through`](#has-many-through) relationships accept `of_many` too. -->
最高額が同じ注文が二つある場合、Laravel は ID が大きい注文を選び、`min:` は ID が小さい注文を選びます。対象カラムが NULL の注文は選ばれません。`morph_one` と [`has_one_through`](#has-many-through) リレーションも `of_many` を受け付けます。

<!-- A `has_one` relationship with `of_many` works like any other `has_one` relationship with `With`, `WithCount`, and `HasWhere`. A condition applies to the order that the relationship picked. For example, this query finds the users whose latest order is still pending, not the users who have any pending order: -->
`of_many`を指定した`has_one`リレーションは、`With`、`WithCount`、`HasWhere`において、他の`has_one`リレーションと同じように動作します。条件は、リレーションが選択した注文に適用されます。たとえば、次のクエリは、保留中の注文を持つすべてのユーザーではなく、最新の注文がまだ保留中であるユーザーを検索します。

```go
waiting, err := model.Query[models.User]().
	HasWhere("latest_order", func(q *model.Builder[models.Order]) *model.Builder[models.Order] {
		return q.WhereEq("status", "pending")
	}).
	With("latest_order").
	Get(r)
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after Laravel picks the order, so `WithWhere("latest_order", ...)` loads each user's latest order only when that order meets the clauses. If you want the latest order among the orders that meet a condition, such as the latest paid order, give the relationship a [`scope`](#filtered-relationships). Laravel applies the scope before it picks the order. -->
[Constrained eager loads](#constraining-eager-loads)もLaravelが注文を選択した後に適用されるため、`WithWhere("latest_order", ...)`は各ユーザーの最新の注文が条件を満たす場合にのみ、その注文を読み込みます。最新の支払い済み注文など、条件を満たす注文の中から最新のものを取得したい場合は、リレーションに[`scope`](#filtered-relationships)を指定してください。Laravelは注文を選択する前にスコープを適用します。

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. For example, a project may have many environments, and each environment may have many deployments. The `deployments` table has no column that refers to a project, but a project's deployments are the deployments of its environments. Declare a `has_many_through` relationship that goes through the project's environments: -->
経由リレーションは、中間モデルを通じて離れた行に到達します。例えばプロジェクトは複数の環境を持ち、各環境は複数のデプロイを持ちます。`deployments` テーブルにプロジェクトを参照するカラムはありませんが、プロジェクトのデプロイは、その環境のデプロイです。プロジェクトの環境を経由する `has_many_through` リレーションを宣言します：

```go
// models/project.go
type Project struct {
	model.Model

	ID   int64  `json:"id"`
	Name string `json:"name"`

	Environments []Environment `json:"environments,omitzero" model:"has_many"`
	Deployments  []Deployment  `json:"deployments,omitzero" model:"has_many_through,through=environments.deployments"`
}
```

```go
// models/environment.go
type Environment struct {
	model.Model

	ID        int64  `json:"id"`
	ProjectID int64  `json:"project_id"`
	Name      string `json:"name"`

	Deployments []Deployment `json:"deployments,omitzero" model:"has_many"`
}
```

<!-- The `through` option names two relationships joined by a dot. The first is this model's relationship to the intermediate model, and the second is the intermediate model's relationship to the related model. Each may be a `has_one`, `has_many`, `morph_one`, or `morph_many` relationship without `of_many`. Laravel takes the keys and columns from those two relationships, so a through relationship has no key or column options. -->
`through` オプションは二つのリレーション名をドットで結びます。最初はこのモデルから中間モデルへの関係、次は中間モデルから関連モデルへの関係です。それぞれ `of_many` のない `has_one`、`has_many`、`morph_one`、`morph_many` を使用できます。Laravel はそれらの関係からキーとカラムを取得するため、経由リレーションにキーやカラムのオプションはありません。

<!-- A `has_one_through` relationship follows the same pattern when there's at most one related row. For example, a mechanic has one car and a car has one owner, so a mechanic's `CarOwner` goes through the mechanic's `car` relationship: -->
関連行が最大一つの場合、`has_one_through` も同じパターンに従います。例えば整備士が一台の車を担当し、車に一人の所有者がいる場合、整備士の `CarOwner` は整備士の `car` リレーションを経由します：

```go
// models/mechanic.go
Car      *Car   `json:"car,omitzero" model:"has_one"`
CarOwner *Owner `json:"car_owner,omitzero" model:"has_one_through,through=car.owner"`
```

<!-- To pick one of many rows through the intermediate model (like a project's latest deployment in any environment), put [`of_many`](#has-one-of-many) on the through relationship itself rather than on the intermediate model's relationship: -->
中間モデルを介して複数の行から 1 行を選ぶには（たとえば、環境を問わずプロジェクトの最新のデプロイを選ぶ場合）、中間モデルのリレーションではなく、through リレーション自体に [`of_many`](#has-one-of-many) を指定します。

```go
LatestDeployment *Deployment `json:"latest_deployment,omitzero" model:"has_one_through,through=environments.deployments,of_many=latest"`
```

<!-- You may use a through relationship with `With`, `WithCount`, `Has`, `HasWhere`, and `model.Related`, as you would a `has_many` or `has_one` relationship. Its query joins the intermediate table, so you may also filter by that table's columns. For example, this query reads only the project's production deployments: -->
throughリレーションは、`has_many`や`has_one`リレーションと同様に、`With`、`WithCount`、`Has`、`HasWhere`、`model.Related`と組み合わせて使用できます。そのクエリは中間テーブルを結合するため、そのテーブルのカラムでフィルタリングすることもできます。たとえば、次のクエリはプロジェクトの本番デプロイのみを読み込みます。

```go
deployments, err := model.Related[models.Deployment](&project, "deployments").
	WhereEq("environments.name", "production").
	Get(r)
```

<!-- A through relationship is read-only, because Laravel can't tell which environment a new deployment should belong to. Create the deployment through its environment instead: `model.CreateRelated(r, &environment, &deployment, "deployments")`. If you call `model.CreateRelated` through the project's `deployments` relationship, Laravel panics and points you to `Environment`'s `deployments` relationship. -->
throughリレーションは読み取り専用です。Laravelは新しいデプロイがどの環境に属するべきかを判断できないためです。代わりに、その環境を通じてデプロイを作成してください。`model.CreateRelated(r, &environment, &deployment, "deployments")`。プロジェクトの`deployments`リレーションを通じて`model.CreateRelated`を呼び出すと、Laravelはパニックを発生させ、`Environment`の`deployments`リレーションを案内します。

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a relationship that holds only some of the related rows. For example, a user's profile page may list only their published posts, and the admin page may need only the roles a user administers. Write a method on the related model that adds the conditions, shaped like a [scope](models.md#scopes), and name the method in the relationship's `scope` option next to the unfiltered relationship: -->
関連行の一部だけを保持するリレーションが必要な場合があります。例えばプロフィールページには公開済みの記事だけを表示し、管理ページにはユーザーが管理するロールだけが必要かもしれません。関連モデルに [scope](models.md#scopes) の形式で条件を追加するメソッドを書き、フィルターなしの関係の隣に宣言するリレーションの `scope` オプションでその名前を指定します：

```go
// models/post.go
func (Post) Published(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereNotNull("published_at")
}
```

```go
// models/user.go
type User struct {
	model.Model

	ID int64 `json:"id"`
	// ...

	Posts          []Post `json:"posts,omitzero" model:"has_many"`
	PublishedPosts []Post `json:"published_posts,omitzero" model:"has_many,scope=Published"`
}
```

<!-- `PublishedPosts` works like any other `has_many` relationship, but it reads only published posts. The same goes for `model.Related`, `With`, `WithCount`, `Has`, `HasWhere`, `DoesntHave`, and the [aggregates](#sums-extremes-averages-and-existence). For example, this query retrieves every user who has published a post, along with those published posts: -->
`PublishedPosts`は他の`has_many`リレーションと同じように動作しますが、公開済みの投稿のみを読み込みます。`model.Related`、`With`、`WithCount`、`Has`、`HasWhere`、`DoesntHave`、[aggregates](#sums-extremes-averages-and-existence)も同様です。たとえば、次のクエリは投稿を公開したすべてのユーザーを、その公開済みの投稿とともに取得します。

```go
authors, err := model.Query[models.User]().WithRequired("published_posts").Get(r)
```

<!-- Every kind of relationship except `morph_to` accepts `scope`. If the tag names a method that doesn't exist, or a method that doesn't take and return the related model's builder, Laravel panics the first time you use the relationship and names the method it expects. -->
`morph_to` を除くすべての種類のリレーションが `scope` を受け付けます。存在しないメソッドや、関連モデルのビルダを受け取り返す形式でないメソッドをタグで指定すると、Laravel はその関係を最初に使用するときにパニックを起こし、必要なメソッドを示します。

<a name="filtering-join-row-columns"></a>
<!-- #### Filtering join-row columns -->
#### Filtering join-row columns

<!-- A `belongs_to_many` scope may also filter by the columns of the join table. For example, this scope keeps the roles whose `role_user` row holds the level `admin`: -->
`belongs_to_many` のスコープは、結合テーブルのカラムでも絞り込めます。例えば次のスコープは、`role_user` 行のレベルが `admin` のロールだけを残します：

```go
// models/role.go
func (Role) Administered(q *model.Builder[Role]) *model.Builder[Role] {
	return q.WhereEq("role_user.level", "admin")
}
```

```go
// models/user.go
AdminRoles []Role `json:"admin_roles,omitzero" model:"belongs_to_many,table=role_user,scope=Administered"`
```

<a name="creating-and-updating-through-filtered-relationships"></a>
<!-- #### Creating and updating through filtered relationships -->
#### Creating and updating through filtered relationships

<!-- A write through a filtered relationship doesn't set the columns that its scope checks, so you need to set those columns yourself. For example, `model.CreateRelated(r, &user, &post, "published_posts")` creates a draft unless you set the post's `PublishedAt`. Likewise, `model.AttachTo(r, &user, "admin_roles", role.ID)` inserts a join row whose `level` is the column's default. To grant the role as an admin, pass the level with [`model.AttachWith`](#writing-join-row-columns): -->
フィルタリングされたリレーションを通じた書き込みでは、そのスコープがチェックするカラムは設定されないため、それらのカラムを自分で設定する必要があります。たとえば、`model.CreateRelated(r, &user, &post, "published_posts")`は投稿の`PublishedAt`を設定しない限り、下書きを作成します。同様に、`model.AttachTo(r, &user, "admin_roles", role.ID)`は、`level`がカラムのデフォルト値である結合行を挿入します。管理者としてロールを付与するには、[`model.AttachWith`](#writing-join-row-columns)でレベルを渡します。

```go
err := model.AttachWith(r, &user, map[int64]db.Values{
	role.ID: {"level": "admin"},
}, "admin_roles")
```

<!-- When you [sync join rows](#attaching-and-syncing-join-rows) through a filtered `belongs_to_many` relationship, `model.Detach`, `Sync`, `Toggle`, and `UpdateJoinRow` change only the join rows of the roles that the scope keeps. So this call replaces the user's admin roles and leaves their other roles alone: -->
フィルター付きの `belongs_to_many` リレーションで [sync join rows](#attaching-and-syncing-join-rows) を行うと、`model.Detach`、`Sync`、`Toggle`、`UpdateJoinRow` は、スコープが残すロールの結合行だけを変更します。そのため、次の呼び出しはユーザーの管理者ロールだけを置き換え、他のロールは変更しません：

```go
_, err := model.Sync(r, &user, "admin_roles", form.RoleIDs)
```

<!-- Because a user has only one `role_user` row for each role, attaching a role that the user already holds at another level fails on the join table's unique index. To promote an existing membership instead, update its join row through the unfiltered relationship: -->
ユーザーは各ロールにつき一つの `role_user` 行しか持たないため、すでに別のレベルで保持するロールを追加すると、結合テーブルのユニークインデックスで失敗します。既存メンバーシップのレベルを上げるには、フィルターなしのリレーションで結合行を更新します：

```go
err := model.UpdateJoinRow(r, &user, role.ID, db.Values{"level": "admin"}, "roles")
```

<a name="combining-filters-with-other-relationships"></a>
<!-- #### Combining filters with other relationships -->
#### Combining filters with other relationships

<!-- The scope applies wherever you use the relationship, so you may combine it with [`of_many`](#has-one-of-many) and with [through relationships](#has-many-through): -->
スコープはそのリレーションを使用するすべての場所で適用されるため、[`of_many`](#has-one-of-many) や [through relationships](#has-many-through) と組み合わせられます：

```go
// Picks the latest published post...
LatestPublishedPost *Post `json:"latest_published_post,omitzero" model:"has_one,of_many=latest,scope=Published"`

// Reads only the comments on the user's published posts...
PublishedComments []Comment `json:"published_comments,omitzero" model:"has_many_through,through=published_posts.comments"`
```

<!-- A [nested route](models.md#nested-models) that finds a model through a filtered relationship (`model.Related[models.Post](&user, "published_posts").FromRoute(r)`) also finds only the rows the scope keeps. -->
フィルタリングされたリレーション（`model.Related[models.Post](&user, "published_posts").FromRoute(r)`）を通じてモデルを検索する[nested route](models.md#nested-models)も、スコープが残す行のみを検索します。

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Sometimes you only need a few of a user's posts. For example, you might want to show the signed-in user's drafts, newest first. `model.Related` starts a [model query](models.md#retrieving-models) that already limits the results to that user's posts. -->
ユーザーの投稿をいくつかだけ必要とする場合があります。たとえば、サインインしているユーザーの下書きを新しい順に表示する場合です。`model.Related`は、結果がそのユーザーの投稿に限定された[model query](models.md#retrieving-models)を開始します。

<!-- Pass the relationship's name to choose which posts to query, as in `model.Related[models.Post](user, "posts")`. If only one relationship on `User` returns `Post` models, you may omit the name: -->
`model.Related[models.Post](user, "posts")`のように、リレーション名を渡してクエリの対象となる投稿を選択します。`User`上で`Post`モデルを返すリレーションが1つだけの場合は、名前を省略できます。

```go
func Drafts(r *web.Request) *web.Response {
	user := r.User[models.User]()

	drafts, err := model.Related[models.Post](user).
		WhereNull("published_at").
		Latest().
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(drafts)
}
```

<!-- If `User` defines both `Posts` and `PublishedPosts`, Laravel asks you to name the relationship rather than guessing which posts to include. For example, you may count only published posts but delete unpopular posts from all of the user's posts: -->
`User`が`Posts`と`PublishedPosts`の両方を定義している場合、Laravelは対象となる投稿を推測する代わりに、リレーション名の指定を求めます。たとえば、公開済みの投稿だけをカウントし、ユーザーのすべての投稿から人気のない投稿を削除できます。

```go
count, err := model.Related[models.Post](user, "published_posts").Count(r)

deleted, err := model.Related[models.Post](user, "posts").WhereLt("votes", -10).Delete(r)
```

<!-- Laravel joins your conditions to the condition that keeps this user's posts with `and`. A condition that you add with `OrWhere` would be joined with `or` instead, and would match other users' posts too. To combine conditions with `or`, put them in a `WhereGroup`. For example, this query reads the user's popular posts and their posts titled "Hello", and never another user's post: -->
Laravel は指定した条件を、そのユーザーの記事だけに絞る条件と `and` で結びます。`OrWhere` で追加した条件は `or` で結ばれるため、他のユーザーの記事にも一致します。条件を `or` で組み合わせるには `WhereGroup` に入れます。例えば次のクエリは、そのユーザーの人気記事とタイトルが Hello の記事を読み、他のユーザーの記事は取得しません：

```go
posts, err := model.Related[models.Post](user, "posts").
	WhereGroup(func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 100).OrWhereEq("title", "Hello")
	}).
	Get(r)
```

<!-- `model.Related` works with every kind of relationship except `morph_to`. Through a `belongs_to_many` relationship, the query reads the related models through the join table. For example, this query reads a post's tags in alphabetical order: -->
`model.Related` は `morph_to` を除くすべての種類のリレーションで動作します。`belongs_to_many` では結合テーブルを通じて関連モデルを読みます。例えば次のクエリは記事のタグをアルファベット順に読みます：

```go
tags, err := model.Related[models.Tag](&post).OrderBy("name").Get(r)
```

<a name="filtering-by-related-models"></a>
<!-- ## Filtering by related models -->
## Filtering by related models

<!-- Sometimes you want only the models that have related models. For example, an authors page might list only the users who have written a post. Pass the relationship to `Has`. To find the users who haven't written a post, use `DoesntHave`: -->
関連モデルが存在するモデルだけ必要な場合があります。例えば著者ページには記事を書いたユーザーだけを表示します。`Has` にリレーションを渡します。記事を書いていないユーザーを探すには `DoesntHave` を使用します：

```go
authors, err := model.Query[models.User]().Has("posts").Get(r)

lurkers, err := model.Query[models.User]().DoesntHave("posts").Get(r)
```

<!-- To keep the models whose related models match a single condition without writing a callback, use `WhereRelation` or `WhereRelationEq`. These queries find users who have written a post with more than 10 votes or a published post: -->
コールバックを書かず、関連モデルが一つの条件を満たすモデルを残すには `WhereRelation` または `WhereRelationEq` を使用します。次のクエリは、得票数が 10 を超える記事、または公開済みの記事を書いたユーザーを取得します：

```go
popular, err := model.Query[models.User]().
	WhereRelation("posts", "votes", ">", 10).
	Get(r)

publishers, err := model.Query[models.User]().
	WhereRelationEq("posts", "published", true).
	Get(r)
```

<!-- When a filter needs more than one condition, a scope, or a `morph_to` relationship, use `HasWhere`. It takes a function that receives a builder for the related model and adds clauses to its query: -->
フィルタに複数の条件、スコープ、または`morph_to`リレーションが必要な場合は、`HasWhere`を使用します。これは、関連モデルのビルダを受け取り、そのクエリに句を追加する関数を引数に取ります。

```go
popular, err := model.Query[models.User]().
	HasWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 10).WhereNotNull("published_at")
	}).
	Get(r)
```

<!-- `DoesntHaveWhere` and `WhereDoesntHaveRelation` (along with `WhereDoesntHaveRelationEq`) are the opposites. This table lists what each method keeps when you filter users by their posts: -->
`DoesntHaveWhere`と`WhereDoesntHaveRelation`（および`WhereDoesntHaveRelationEq`）はその逆です。次の表は、投稿に基づいてユーザーをフィルタする際に、各メソッドが残す対象を示しています。

<!--
| Method | Keeps the models that have |
| --- | --- |
| `Has("posts")` | At least one post |
| `WhereRelation("posts", "votes", ">", 10)` | At least one post matching the condition |
| `HasWhere("posts", query)` | At least one post that `query` matches |
| `DoesntHave("posts")` | No posts |
| `WhereDoesntHaveRelation("posts", "status", "=", "flagged")` | No post matching the condition, which includes having no posts |
| `DoesntHaveWhere("posts", query)` | No post that `query` matches, which includes having no posts |
-->
| メソッド | 保持されるモデルの条件 |
| --- | --- |
| `Has("posts")` | 投稿が少なくとも1件ある |
| `WhereRelation("posts", "votes", ">", 10)` | 条件に一致する投稿が少なくとも1件ある |
| `HasWhere("posts", query)` | `query`に一致する投稿が少なくとも1件ある |
| `DoesntHave("posts")` | 投稿がない |
| `WhereDoesntHaveRelation("posts", "status", "=", "flagged")` | 条件に一致する投稿がない。投稿がまったくない場合も含む |
| `DoesntHaveWhere("posts", query)` | `query`に一致する投稿がない。投稿がまったくない場合も含む |

<!-- A dotted name looks through each relationship in turn. For example, `Has("posts.comments")` keeps the users who have a post with at least one comment, and `WhereRelationEq("posts.tags", "name", "go")` keeps the users who have a post tagged `go`. -->
ドット区切りの名前は各リレーションを順にたどります。例えば `Has("posts.comments")` はコメントが一つ以上ある記事を持つユーザーを残し、`WhereRelationEq("posts.tags", "name", "go")` は `go` タグ付きの記事を持つユーザーを残します。

<!-- Each of these methods joins its condition to the ones before it with `and`. To join it with `or` instead, use `OrHas`, `OrDoesntHave`, `OrWhereRelation`, `OrWhereRelationEq`, `OrWhereDoesntHaveRelation`, `OrWhereDoesntHaveRelationEq`, `OrHasWhere`, or `OrDoesntHaveWhere`. For example, this query finds the users who have either written a post with more than 10 votes or have a `laravel.com` address: -->
これらの各メソッドは、その条件を前の条件に`and`で結合します。代わりに`or`で結合するには、`OrHas`、`OrDoesntHave`、`OrWhereRelation`、`OrWhereRelationEq`、`OrWhereDoesntHaveRelation`、`OrWhereDoesntHaveRelationEq`、`OrHasWhere`、または`OrDoesntHaveWhere`を使用します。たとえば、次のクエリは、10票を超える投稿を書いたユーザー、または`laravel.com`アドレスを持つユーザーを検索します。

```go
users, err := model.Query[models.User]().
	WhereLike("email", "%@laravel.com", false).
	OrWhereRelation("posts", "votes", ">", 10).
	Get(r)
```

<a name="filtering-by-a-parent-model"></a>
<!-- ### Filtering by a parent model -->
### Filtering by a parent model

<!-- To find a user's posts, pass a pointer to the user to `WhereBelongsTo`. Laravel uses the keys on the [`belongs_to` relationship](#belongs-to), so you don't have to name the foreign key in your query. If `Post` has only one parent relationship that accepts a `User`, you may omit the relationship name: -->
ユーザーの投稿を検索するには、ユーザーへのポインタを`WhereBelongsTo`に渡します。Laravelは[`belongs_to` relationship](#belongs-to)のキーを使用するため、クエリで外部キーを指定する必要はありません。`Post`に`User`を受け入れる親リレーションが1つしかない場合は、リレーション名を省略できます。

```go
posts, err := model.Query[models.Post]().WhereBelongsTo(&user).Get(r)
```

<!-- If `Post` has both `User` and `Editor` relationships to the `User` model, pass the relationship name after the user. For example, use `"user"` to find the posts the user wrote: -->
`Post`に`User`モデルへの`User`と`Editor`の両方のリレーションがある場合は、ユーザーの後にリレーション名を渡します。たとえば、ユーザーが書いた投稿を検索するには、`"user"`を使用します。

```go
posts, err := model.Query[models.Post]().WhereBelongsTo(&user, "user").Get(r)
```

<!-- To find posts the user wrote or edited, chain `OrWhereBelongsTo` with the `"editor"` relationship: -->
ユーザーが書いた、または編集した投稿を検索するには、`"editor"`リレーションを指定した`OrWhereBelongsTo`をチェーンします。

```go
posts, err := model.Query[models.Post]().
	WhereBelongsTo(&user, "user").
	OrWhereBelongsTo(&user, "editor").
	Get(r)
```

<a name="filtering-by-the-number-of-related-models"></a>
<!-- ### Filtering by the number of related models -->
### Filtering by the number of related models

<!-- When checking for one related model isn't enough (for example, a leaderboard that lists only the users who have written three posts or more), pass `HasCount` the relationship, an operator, and a count. Laravel compares each user's number of posts with the count: -->
関連モデルが1件あるかどうかの確認だけでは不十分な場合（たとえば、投稿を3件以上書いたユーザーだけを表示するランキングの場合）は、`HasCount` にリレーションシップ、演算子、件数を渡します。Laravel は各ユーザーの投稿数を指定された件数と比較します。

```go
prolific, err := model.Query[models.User]().HasCount("posts", ">=", 3).Get(r)
```

<!-- To count only some of the related models, use `HasCountWhere`, which also takes a function that adds clauses to the related model's query. This query finds the users who have at least three posts with more than 10 votes each: -->
関連モデルの一部のみを数えるには、`HasCountWhere`を使用します。このメソッドには、関連モデルのクエリに条件句を追加する関数も渡します。次のクエリは、それぞれ10票を超える投稿を少なくとも3件持つユーザーを検索します。

```go
popular, err := model.Query[models.User]().
	HasCountWhere("posts", ">=", 3, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 10)
	}).
	Get(r)
```

<!-- The function you pass to `HasWhere` may count too. For example, this query finds the users who have a post with at least five comments: -->
`HasWhere`に渡す関数でも件数を数えることができます。たとえば、次のクエリは、少なくとも5件のコメントがある投稿を持つユーザーを検索します。

```go
discussed, err := model.Query[models.User]().
	HasWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.HasCount("comments", ">=", 5)
	}).
	Get(r)
```

<!-- The operator may be `=`, `<>`, `<`, `<=`, `>`, or `>=`. If zero meets the comparison, as in `HasCount("posts", "<", 3)`, the query also keeps the users who have no posts at all. -->
演算子には `=`、`<>`、`<`、`<=`、`>`、`>=` を使用できます。`HasCount("posts", "<", 3)` のように 0 も条件を満たす場合、記事が一つもないユーザーも含まれます。

<!-- A leaderboard also lists its most prolific authors first. `OrderByCountDesc` sorts the models by how many related models each one has, and `OrderByCount` sorts fewest first. A user without posts counts as zero. This query retrieves the ten users with the most posts, and sorts users with the same count by name: -->
ランキングでは執筆数の多い著者を先に表示します。`OrderByCountDesc` は関連モデルの件数が多い順に、`OrderByCount` は少ない順に並べます。記事がないユーザーは 0 件として扱います。次のクエリは記事の多いユーザー上位十人を取得し、件数が同じユーザーは名前で並べます：

```go
busiest, err := model.Query[models.User]().
	OrderByCountDesc("posts").
	OrderBy("name").
	Limit(10).
	Get(r)
```

<!-- A [filtered relationship](#filtered-relationships) counts only the rows its scope keeps, so `OrderByCountDesc("published_posts")` ranks users by their published posts. You may also sort by a relationship's [sum, average, minimum, or maximum](#sums-extremes-averages-and-existence). -->
[filtered relationship](#filtered-relationships)はそのスコープが保持する行のみをカウントするため、`OrderByCountDesc("published_posts")`はユーザーを公開済みの投稿数で順位付けします。リレーションの[sum, average, minimum, or maximum](#sums-extremes-averages-and-existence)で並べ替えることもできます。

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Suppose a page lists 25 posts with each author's name. If you found each post's author in a loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs only two queries. Pass the relationship's name to `With`, and Laravel loads the relationship into every model the query returns: -->
ページに 25 件の記事と各著者名を表示するとします。ループで各記事の著者を検索すると、記事用の一回と著者ごとのクエリで、合計 26 回実行します。Eager ローディングなら必要なクエリは二回だけです。`With` にリレーション名を渡すと、Laravel は返されるすべてのモデルにその関係を読み込みます：

```go
posts, err := model.Query[models.Post]().With("user").Latest().Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "by", post.User.Name)
}
```

<!-- The query for the posts runs first. Then one more query loads the authors of all those posts, and Laravel puts each author in its post's `User` field. To load several relationships, name each one: `With("user", "comments")`. Each relationship runs one query, however many posts there are. -->
まず、投稿を取得するクエリが実行されます。次に、もう1つのクエリでそれらすべての投稿の著者を読み込み、Laravel が各著者を対応する投稿の `User` フィールドに格納します。複数のリレーションシップを読み込むには、それぞれの名前を指定します：`With("user", "comments")`。投稿が何件あっても、リレーションシップごとに1つのクエリが実行されます。

<!-- `With` works with every method that reads models, including `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, and the [paginators](pagination.md). -->
`With` は、`Get`、`First`、`Find`、`Sole`、`ChunkByID`、`LazyByID`、および [paginators](pagination.md) を含む、モデルを読み込むすべてのメソッドで使用できます。

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- Sometimes you need the relationships of the related models too, such as the author of each comment on a post. To load them, join the relationship names with a dot. This query loads each post's author, each post's comments, and each comment's author: -->
記事の各コメントの著者など、関連モデル自身のリレーションも必要な場合があります。読み込むには関係名をドットで結びます。次のクエリは、各記事の著者、各記事のコメント、各コメントの著者を読み込みます：

```go
posts, err := model.Query[models.Post]().With("user", "comments.user").Get(r)
```

<!-- Each level runs one query, so this example runs four queries: the posts, their authors, their comments, and the comments' authors. -->
各階層で一回のクエリを実行するため、この例では記事、記事の著者、コメント、コメントの著者の四回のクエリを実行します。

<a name="constraining-eager-loads"></a>
<!-- ### Constraining eager loads -->
### Constraining eager loads

<!-- Sometimes you don't need every related model. For example, a list of authors might show only each author's three most recent published posts. To filter, sort, or limit the related models that eager loading fetches, use `WithWhere`. It takes the relationship's name and a function that receives a builder for the related model and adds clauses to the query that loads them: -->
関連モデルをすべて取得する必要がない場合もあります。たとえば、著者の一覧には、各著者が公開した最新の投稿を3件だけ表示することがあります。Eager Loadingで取得する関連モデルをフィルタリング、並べ替え、または制限するには、`WithWhere`を使用します。このメソッドには、リレーション名と、関連モデルのビルダを受け取り、それらを読み込むクエリに条件句を追加する関数を渡します。

```go
users, err := model.Query[models.User]().
	WithWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at").Latest("published_at").Limit(3)
	}).
	Get(r)
```

<!-- A `Limit` or `Offset` applies to each user's posts, not to all the posts together, so every user gets up to three posts of their own. When you limit a load, also give it an order so that you choose which posts each user gets. -->
`Limit` や `Offset` は全記事をまとめて扱うのではなく各ユーザーの記事に適用されるため、ユーザーごとに最大三件の記事を取得します。読み込み件数を制限するときは、取得対象を選べるよう並び順も指定してください。

<!-- The builder in the function is a model query of its own, so you may call `With` on it to load the related models' relationships. For example, this query loads each user's three most recent published posts, along with only the approved comments on those posts: -->
関数内のビルダ自体もモデルクエリなので、`With` を呼び出して関連モデルのリレーションを読み込めます。例えば次のクエリは、各ユーザーの最新の公開記事三件と、その記事の承認済みコメントだけを読み込みます：

```go
users, err := model.Query[models.User]().
	WithWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.
			WhereNotNull("published_at").
			Latest("published_at").
			Limit(3).
			WithWhere("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
				return q.WhereEq("approved", true)
			})
	}).
	Get(r)
```

<!-- If you pass a dotted name to `WithWhere`, the clauses apply only to the last relationship, and Laravel loads the relationships before it in full. For example, `WithWhere("posts.comments", ...)` loads every post of each user, but only the comments that match the clauses. -->
`WithWhere`にドット区切りの名前を渡した場合、条件句は最後のリレーションにのみ適用され、Laravelはそれより前のリレーションをすべて読み込みます。たとえば、`WithWhere("posts.comments", ...)`は各ユーザーのすべての投稿を読み込みますが、コメントは条件句に一致するものだけを読み込みます。

<!-- `WithWhere` keeps every user, even if none of their posts match. To load posts and leave out users who have no posts, use `WithRequired("posts")`. To require at least one published post and load only published posts, use `WithRequiredWhere`: -->
`WithWhere`は、どの投稿も条件に一致しない場合でも、すべてのユーザーを保持します。投稿を読み込み、投稿のないユーザーを除外するには、`WithRequired("posts")`を使用します。公開済みの投稿が少なくとも1件あることを必須とし、公開済みの投稿のみを読み込むには、`WithRequiredWhere`を使用します。

```go
authors, err := model.Query[models.User]().
	WithRequiredWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at")
	}).
	Get(r)
```

<a name="counting-related-models"></a>
<!-- ### Counting related models -->
### Counting related models

<!-- Sometimes you need to know how many related models there are without loading them. For example, a list of posts might show how many comments each post has. Give the model a pointer field named for the relationship followed by `Count`, and tag the field `model:"count"`: -->
関連モデルを読み込まずに件数だけ知りたい場合があります。例えば記事一覧で各記事のコメント数を表示します。モデルに、リレーション名の後に `Count` を付けた名前のポインターフィールドを追加し、`model:"count"` タグを付けます：

```go
// models/post.go
type Post struct {
	// ...

	Comments      []Comment `json:"comments,omitzero" model:"has_many"`
	CommentsCount *int      `json:"comments_count,omitzero" model:"count"`
}
```

<!-- Using `*int` with `omitzero` leaves `comments_count` out of JSON responses when a query doesn't count comments, while a loaded count of zero still encodes as `"comments_count": 0`. You may use a plain `int` instead if you don't serialize the model or don't need to distinguish an unloaded count from zero. -->
`*int` と `omitzero` を使うと、クエリがコメントを数えない場合、JSON レスポンスから `comments_count` が除外されます。一方、読み込んだ件数が 0 なら `"comments_count": 0` としてエンコードされます。モデルをシリアライズしない場合や、未取得の件数と 0 を区別する必要がない場合は、通常の `int` も使用できます。

<!-- Then pass the relationship to `WithCount`, and Laravel sets each post's `CommentsCount` field: -->
次に `WithCount` にリレーションを渡すと、Laravel が各記事の `CommentsCount` フィールドを設定します：

```go
posts, err := model.Query[models.Post]().WithCount("comments").Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "has", *post.CommentsCount, "comments")
}
```

<!-- To count only some of the related models, use `WithCountWhere`. Like `WithWhere`, it takes a function that adds clauses to the related model's query. For example, this query counts each post's approved comments: -->
関連モデルの一部だけをカウントするには、`WithCountWhere`を使用します。`WithWhere`と同様に、関連モデルのクエリに条件を追加する関数を受け取ります。たとえば、次のクエリは各投稿の承認済みコメントをカウントします。

```go
posts, err := model.Query[models.Post]().
	WithCountWhere("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.WhereEq("approved", true)
	}).
	Get(r)
```

<a name="sums-extremes-averages-and-existence"></a>
<!-- ### Sums, extremes, averages, and existence -->
### Sums, extremes, averages, and existence

<!-- Besides counting related models, Laravel can add up, average, or pick the largest or smallest value of a related model's column without loading the related models. For example, an author directory might show each author's total votes across their posts and when they last published. Give the model a field for each value, and tag the field with the function, the relationship, and the related model's column: -->
Laravel は関連モデルの件数だけでなく、モデルを読み込まずにカラムの合計、平均、最大値、最小値も求められます。例えば著者一覧に、各著者の全記事の合計得票数と最終公開日時を表示できます。モデルに値ごとのフィールドを追加し、関数、リレーション、関連モデルのカラムをタグで指定します：

```go
// models/user.go
type User struct {
	model.Model

	ID int64 `json:"id"`
	// ...

	Posts         []Post     `json:"posts,omitzero" model:"has_many"`
	PostsVotes    *int64     `json:"posts_votes,omitzero" model:"sum=posts.votes"`
	LastPublished *time.Time `json:"last_published,omitzero" model:"max=posts.published_at"`
	HasPosts      *bool      `json:"has_posts,omitzero" model:"exists=posts"`
}
```

<!-- Then pass the relationship and the column to `WithSum`, `WithAvg`, `WithMin`, or `WithMax`. To check whether any related models exist, pass the relationship to `WithExists`: -->
次に `WithSum`、`WithAvg`、`WithMin`、`WithMax` にリレーションとカラムを渡します。関連モデルが存在するか確認するには `WithExists` にリレーションを渡します：

```go
users, err := model.Query[models.User]().
	WithSum("posts", "votes").
	WithMax("posts", "published_at").
	WithExists("posts").
	Get(r)
if err != nil {
	return web.Fail(err)
}

for _, user := range users {
	if user.PostsVotes != nil {
		fmt.Println(user.Name, "has", *user.PostsVotes, "votes")
	}
}
```

<!-- Each function needs a field of a type that can hold its result. Pointer fields with `omitzero` stay nil and are left out of JSON responses when a query doesn't load them, and plain value types work as well. This table lists the field type for each tag, and the value that the field holds when the user has no posts: -->
各関数には結果を保持できる型のフィールドが必要です。`omitzero` を付けたポインターフィールドは、クエリで読み込まれない場合に nil のままで、JSON レスポンスから除外されます。通常の値型も使えます。次の表は各タグのフィールド型と、ユーザーに記事がない場合の値を示します：

<!--
| Tag | Field | Without related models |
| --- | --- | --- |
| `sum=posts.votes` | A pointer to an integer or float (or value type) | `nil`, or `0` for a value type |
| `avg=posts.votes` | A float, usually `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | The column's type, usually a pointer to it | `nil`, or the zero value |
| `exists=posts` | `*bool` (or `bool`) | `false` (non-nil for `*bool`) |
-->
| タグ | フィールド | 関連モデルがない場合 |
| --- | --- | --- |
| `sum=posts.votes` | 整数または浮動小数点数へのポインタ（または値型） | `nil`、値型の場合は `0` |
| `avg=posts.votes` | 浮動小数点数、通常は `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | カラムの型、通常はその型へのポインタ | `nil`、またはゼロ値 |
| `exists=posts` | `*bool`（または `bool`） | `false`（`*bool` の場合は nil ではない） |

<!-- Each aggregate runs one query, however many users there are. If the model has no field for an aggregate, Laravel panics and names the tag to add. To aggregate only some of the related rows (like the votes on published posts), aggregate a [filtered relationship](#filtered-relationships) with `sum=published_posts.votes`. -->
各集計は、ユーザー数にかかわらず1つのクエリを実行します。モデルに集計用のフィールドがない場合、Laravelはパニックを起こし、追加すべきタグを示します。関連する行の一部だけ（公開済みの投稿への投票など）を集計するには、`sum=published_posts.votes`を使って[filtered relationship](#filtered-relationships)を集計します。

<!-- To sort by one of these values, pass the relationship and the column to `OrderBySum`, `OrderByAvg`, `OrderByMin`, or `OrderByMax`, or add `Desc` to the name to put the largest values first. For models with no related rows, the sum is `0` while the average, minimum, and maximum are `NULL`, so add `Has` when you want to exclude them: -->
これらの値のいずれかで並べ替えるには、リレーションとカラムを`OrderBySum`、`OrderByAvg`、`OrderByMin`、または`OrderByMax`に渡します。また、名前に`Desc`を追加すると、値の大きい順に並べられます。関連する行がないモデルの場合、合計は`0`で、平均、最小値、最大値は`NULL`です。そのため、それらを除外したい場合は`Has`を追加します。

```go
topAuthors, err := model.Query[models.User]().
	WithSum("posts", "votes").
	OrderBySumDesc("posts", "votes").
	Limit(10).
	Get(r)
```

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- Sometimes you already have a model (like a user from the route) and then need its relationships. Pass the model to `model.Load` with the relationship names, which may be dotted names like the names you pass to `With`: -->
すでにモデル（ルートから取得したユーザーなど）があり、その後でリレーションシップが必要になることがあります。モデルをリレーションシップ名とともに`model.Load`に渡してください。リレーションシップ名には、`With`に渡す名前と同様に、ドット区切りの名前も使用できます。

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Load(r, &user, "posts.comments", "profile"); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- To load relationships into a slice of models, use `model.LoadMany`. Like `With`, it runs one query for each relationship, however many models the slice holds: -->
モデルのスライスにリレーションを読み込むには `model.LoadMany` を使用します。`With` と同様に、スライス内のモデル数にかかわらず、各関係につき一回のクエリを実行します：

```go
err := model.LoadMany(r, users, "posts", "profile")
```

<!-- To [constrain the load](#constraining-eager-loads), pass `model.LoadWhere` or `model.LoadManyWhere` a function that adds clauses to the related models' query, as you would pass `WithWhere`. For example, a profile page might show only the user's five most recent published posts: -->
[constrain the load](#constraining-eager-loads)には、`WithWhere`を渡す場合と同様に、関連モデルのクエリに条件を追加する関数を`model.LoadWhere`または`model.LoadManyWhere`に渡します。たとえば、プロフィールページにはユーザーの公開済み投稿のうち、最新の5件だけを表示できます。

```go
err := model.LoadWhere(
	r,
	&user,
	"posts",
	func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at").Latest("published_at").Limit(5)
	},
)
```

<!-- As with `WithWhere`, a `Limit` in `LoadManyWhere` applies to each model's related models, so every user in the slice gets up to five posts. -->
`WithWhere`と同様に、`LoadManyWhere`内の`Limit`は各モデルの関連モデルに適用されるため、スライス内の各ユーザーには最大5件の投稿が取得されます。

<!-- `Load` and `LoadMany` replace the values in the relationship fields. To keep relationships you've already loaded, use `model.LoadMissing` or `model.LoadManyMissing` instead. For example, this helper loads the authors of a feed of posts. It skips posts whose authors you've already loaded, even when the earlier query found no author: -->
`Load`と`LoadMany`はリレーションフィールドの値を置き換えます。読み込み済みのリレーションを保持するには、代わりに`model.LoadMissing`または`model.LoadManyMissing`を使用します。たとえば、次のヘルパは投稿フィードの各投稿者を読み込みます。以前のクエリで投稿者が見つからなかった場合も含め、投稿者をすでに読み込んだ投稿はスキップします。

```go
func withAuthors(ctx context.Context, posts []models.Post) error {
	return model.LoadManyMissing(ctx, posts, "user")
}
```

<!-- A dotted name skips the relationships that are already loaded at each level. For example, `model.LoadManyMissing(r, users, "posts.comments")` loads posts into the users that don't hold them yet, then loads comments into every post that doesn't hold them, including the posts that were already loaded. -->
ドット区切りの名前は各階層で読み込み済みのリレーションをスキップします。例えば `model.LoadManyMissing(r, users, "posts.comments")` は、まだ記事を保持していないユーザーに記事を読み込み、その後、以前に読み込まれた記事も含め、コメントを保持していないすべての記事にコメントを読み込みます。

<a name="loading-counts-and-aggregates"></a>
<!-- #### Loading counts and aggregates -->
#### Loading counts and aggregates

<!-- You may also count related models or [aggregate their columns](#sums-extremes-averages-and-existence) for a model you already have. `model.LoadCount` sets the model's count field as `WithCount` does in a query, and `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, and `LoadExists` set the aggregate fields. For example, this handler shows a user from the route with their `PostsCount` and the total votes on their posts: -->
すでに取得したモデルでも、関連モデルの件数取得や [aggregate their columns](#sums-extremes-averages-and-existence) を実行できます。`model.LoadCount` はクエリの `WithCount` と同様に件数フィールドを設定し、`model.LoadSum`、`LoadAvg`、`LoadMin`、`LoadMax`、`LoadExists` は集計フィールドを設定します。例えば次のハンドラーは、ルートから取得したユーザーを `PostsCount` と全記事の合計得票数とともに表示します：

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.LoadCount(r, &user, "posts"); err != nil {
		return web.Fail(err)
	}

	if err := model.LoadSum(r, &user, "posts", "votes"); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- These functions load into one model at a time. When you read many models, add `WithCount` and the other aggregates to the query instead, so that one query counts the related models of every model. -->
これらの関数は一度に一つのモデルへ読み込みます。複数のモデルを読む場合は、クエリに `WithCount` や他の集計を追加し、一回のクエリですべてのモデルの関連モデルを集計してください。

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- Once a relationship is loaded, its field holds the related models, so you read them as you read any other field: `post.User` is a `*User`, and `post.Comments` is a `[]Comment` that you may range over: -->
リレーションを読み込むとフィールドに関連モデルが格納されるため、他のフィールドと同様に読めます。`post.User` は `*User`、`post.Comments` は巡回可能な `[]Comment` です：

```go
post, err := model.Query[models.Post]().With("user", "comments").FromRoute(r)
if err != nil {
	return web.Fail(err)
}

fmt.Println(post.Title, "by", post.User.Name)

for _, comment := range post.Comments {
	fmt.Println(comment.Body)
}
```

<a name="checking-whether-a-relationship-is-loaded"></a>
<!-- #### Checking whether a relationship is loaded -->
#### Checking whether a relationship is loaded

<!-- Suppose you want to show "No editor" beside a post that doesn't have one. A nil `post.Editor` alone can't tell you whether the post has no editor or your query didn't load the relationship. Call `RelationLoaded` with the name you'd pass to `With` to tell the two cases apart: -->
投稿者がいない投稿の横に「No editor」と表示したいとします。`post.Editor`がnilであることだけでは、投稿者がいないのか、クエリがリレーションを読み込まなかったのかを判断できません。この2つのケースを区別するには、`With`に渡す名前を指定して`RelationLoaded`を呼び出します。

```go
if !post.RelationLoaded("editor") {
	return
}

if post.Editor == nil {
	fmt.Println("No editor")
} else {
	fmt.Println("Edited by", post.Editor.Name)
}
```

<!-- `RelationLoaded` reads the state that `model.Model` keeps on each record. It never runs a query. For a nested relationship such as `comments.user`, call `comment.RelationLoaded("user")` on the comment. If a post has no comments, loading `comments` gives you an empty slice and `post.RelationLoaded("comments")` returns `true`. -->
`RelationLoaded`は、`model.Model`が各レコードに保持している状態を読み取ります。クエリは実行しません。`comments.user`のようなネストされたリレーションの場合は、コメントに対して`comment.RelationLoaded("user")`を呼び出します。投稿にコメントがない場合、`comments`を読み込むと空のスライスが得られ、`post.RelationLoaded("comments")`は`true`を返します。

<!-- Loading a count or an aggregate doesn't load the relationship. For example, `WithCount("comments")` sets `CommentsCount` and leaves `Comments` nil, so `LoadMissing` still loads the comments. -->
件数や集計値を読み込んでも、リレーションは読み込まれません。たとえば、`WithCount("comments")`は`CommentsCount`を設定し、`Comments`はnilのままにするため、`LoadMissing`は引き続きコメントを読み込みます。

<!-- If you change `editor_id` with `model.Update` or `model.Save`, `LoadMissing` keeps the editor you loaded earlier, even if the query found no editor. To read the new editor, call `model.Load(r, &post, "editor")` or [refresh the post](models.md#reloading-from-the-database). If you already have the new editor, [associate the model](#creating-related-models) to update both fields together. -->
`model.Update`または`model.Save`で`editor_id`を変更しても、`LoadMissing`は以前ロードした編集者を保持します。これは、クエリで編集者が見つからなかった場合も同様です。新しい編集者を読み取るには、`model.Load(r, &post, "editor")`または[refresh the post](models.md#reloading-from-the-database)を呼び出します。新しい編集者がすでにある場合は、[associate the model](#creating-related-models)して両方のフィールドをまとめて更新します。

<!--
> [!WARNING]
> Reading through a relationship that wasn't loaded, such as `post.User.Name` after a query without `With("user")`, panics with a nil pointer dereference. Ranging over a `has_many` relationship that wasn't loaded doesn't panic, but finds no models, so a page that forgets `With("comments")` shows no comments rather than failing.
-->
> [!WARNING]
> `With("user")`を指定せずにクエリを実行した後の`post.User.Name`など、ロードされていないリレーションシップを通じて読み取ると、nilポインターの参照外しによってパニックが発生します。ロードされていない`has_many`リレーションシップをrangeで反復処理してもパニックは発生しませんが、モデルは見つかりません。そのため、`With("comments")`を忘れたページは、エラーになるのではなくコメントを表示しません。

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- When a reader comments on a post, the new comment's `post_id` column must hold the post's ID. `model.CreateRelated` sets `post_id` before it creates the comment. You may name the relationship explicitly, as in `model.CreateRelated(r, &post, &comment, "comments")`. If only one writable relationship on `Post` holds comments, pass just the post and the comment after the request: -->
読者が投稿にコメントするとき、新しいコメントの`post_id`カラムには投稿のIDが必要です。`model.CreateRelated`はコメントを作成する前に`post_id`を設定します。`model.CreateRelated(r, &post, &comment, "comments")`のように、リレーション名を明示的に指定することもできます。`Post`にコメントを保持する書き込み可能なリレーションが1つしかない場合は、リクエストの後に投稿とコメントだけを渡します:

```go
type StoreComment struct {
	Body string `json:"body"`
}

func (f *StoreComment) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Body, rule.Required, rule.Max(2000)),
	)
}

func Store(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreComment]()
	if err != nil {
		return web.Fail(err)
	}

	comment := models.Comment{UserID: r.User[models.User]().ID, Body: form.Body}
	if err := model.CreateRelated(r, &post, &comment); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Afterward, `comment` holds its new ID and its `post_id`. If the relationship names its own keys (`foreign_key=author_email,local_key=email`), Laravel sets those columns instead. `model.CreateRelated` works through `has_one`, `has_many`, `morph_one`, `morph_many`, and the relationships with join tables. -->
その後、`comment`には新しいIDと`post_id`が格納されます。リレーションシップが独自のキーを指定している場合（`foreign_key=author_email,local_key=email`）、Laravelは代わりにそれらのカラムを設定します。`model.CreateRelated`は、`has_one`、`has_many`、`morph_one`、`morph_many`、および中間テーブルを持つリレーションシップを通じて動作します。

<!-- If you want to set the foreign key now and save the comment later, use `model.Relate(&post, &comment)`. You may also pass the name explicitly, as in `model.Relate(&post, &comment, "comments")`. `Relate` doesn't write to the database, so it can't link models through a join table. -->
外部キーを今設定し、コメントを後で保存するには、`model.Relate(&post, &comment)`を使用します。`model.Relate(&post, &comment, "comments")`のように名前を明示的に渡すこともできます。`Relate`はデータベースに書き込まないため、結合テーブルを介してモデルを関連付けることはできません。

<!-- Through a `belongs_to_many` relationship, `model.CreateRelated` inserts the related model and the join row that links it in one transaction. For example, this code creates a tag and links it to the post. If inserting the join row fails, Laravel removes the new tag too: -->
`belongs_to_many`リレーションシップを通じて、`model.CreateRelated`は関連モデルとそれを結び付ける中間テーブルの行を1つのトランザクションで挿入します。たとえば、このコードはタグを作成し、投稿に結び付けます。中間テーブルへの行の挿入に失敗した場合、Laravelは新しいタグも削除します。

```go
tag := models.Tag{Name: "Go"}
if err := model.CreateRelated(r, &post, &tag); err != nil {
	return web.Fail(err)
}
```

<!-- To create several related models at once, pass a slice to `model.CreateManyRelated`. You may pass the name after the slice, as in `model.CreateManyRelated(r, &post, tags, "tags")`. Like [`model.CreateMany`](models.md#creating-many-models), it creates every model in one transaction, so if one insert fails, Laravel creates none of them: -->
複数の関連モデルを一度に作成するには、`model.CreateManyRelated`にスライスを渡します。`model.CreateManyRelated(r, &post, tags, "tags")`のようにスライスの後に名前を渡すこともできます。[`model.CreateMany`](models.md#creating-many-models)と同様に、すべてのモデルを1つのトランザクションで作成するため、1つでも挿入に失敗すると、Laravelはどのモデルも作成しません:

```go
tags := []models.Tag{{Name: "Go"}, {Name: "Laravel"}}
if err := model.CreateManyRelated(r, &post, tags); err != nil {
	return web.Fail(err)
}
```

<!-- As with `model.Create`, each model you create through a relationship runs its `Creating` [hook](models.md#hooks) and dispatches its `model.Created` [event](models.md#events). -->
`model.Create` と同様に、リレーションを通じて作成する各モデルは `Creating` [hook](models.md#hooks) を実行し、`model.Created` [event](models.md#events) をディスパッチします。

<!-- A `belongs_to` relationship works the other way, because the foreign key is on the model you're writing. To set a post's author, pass the user to `model.Associate`. It sets the post's `user_id` to the user's ID and puts a copy of the user in the post's `User` field, so you may read `post.User` without another query. Then create the post as usual: -->
`belongs_to` は書き込むモデル側に外部キーがあるため、逆方向に動作します。記事の著者を設定するには `model.Associate` にユーザーを渡します。記事の `user_id` をユーザー ID に設定し、`User` フィールドにユーザーのコピーを格納するため、追加クエリなしで `post.User` を読めます。その後、通常どおり記事を作成します：

```go
post := models.Post{Title: "Release notes"}
model.Associate(&post, r.User[models.User](), "user")

if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- If `Post` has only one parent relationship that accepts a `User`, you may omit `"user"` from the call to `model.Associate`: -->
`Post`に`User`を受け入れる親リレーションが1つしかない場合、`model.Associate`の呼び出しから`"user"`を省略できます:

```go
model.Associate(&post, r.User[models.User]())
```

<!-- To change the author of an existing post, associate the new author and save the post with [`model.Save`](models.md#saving-every-column): -->
既存の投稿の作成者を変更するには、新しい作成者を関連付け、[`model.Save`](models.md#saving-every-column)で投稿を保存します:

```go
model.Associate(&post, &author)

if err := model.Save(r, &post); err != nil {
	return web.Fail(err)
}
```

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- Unlike a `has_many` relationship, whose foreign key lives on the related table, a `belongs_to_many` relationship stores its links in a join table, such as `post_tag` between `posts` and `tags`. Rather than insert and delete those rows yourself, you may attach, detach, sync, and toggle them with the functions in the `model` package. -->
外部キーが関連テーブルにある`has_many`リレーションとは異なり、`belongs_to_many`リレーションは関連付けを結合テーブルに保存します。例えば、`posts`と`tags`の間にある`post_tag`です。これらの行を自分で挿入・削除する代わりに、`model`パッケージの関数を使って、アタッチ、デタッチ、同期、切り替えができます。

<!-- To link a tag to a post, pass the tag to `model.Attach`. Laravel looks for the one join-table relationship on the post that holds tags. For example, a tag picker that saves each click might add one tag to a post from a route like `/posts/{post}/tags/{tag}`: -->
タグを投稿に関連付けるには、`model.Attach`にタグを渡します。Laravelは、投稿上でタグを保持する結合テーブルのリレーションを探します。例えば、クリックするたびに保存するタグピッカーでは、`/posts/{post}/tags/{tag}`のようなルートから投稿にタグを1つ追加できます:

```go
func AddTag(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	tag, err := model.FromRoute[models.Tag](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Attach(r, &post, tag); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Attach` takes persisted models or pointers, as in `model.Attach(r, &post, tag1, tag2)` or `model.Attach(r, &post, tags...)`. It inserts a join row even when the tag is already linked, and that insert fails on the join table's unique index. -->
`Attach`には、`model.Attach(r, &post, tag1, tag2)`や`model.Attach(r, &post, tags...)`のように、永続化済みのモデルまたはポインタを渡します。タグがすでに関連付けられている場合でも結合行を挿入するため、結合テーブルの一意インデックスによって挿入は失敗します。

<!-- If the post may already have some of the tags, use `model.AttachMissing` to add only the missing tags. For example, if the post already has the `tutorial` tag, this call adds only `release` and keeps all existing tags: -->
投稿に一部のタグがすでに付いている可能性がある場合は、`model.AttachMissing`を使って不足しているタグだけを追加します。たとえば、投稿にすでに`tutorial`タグが付いている場合、この呼び出しは`release`だけを追加し、既存のタグをすべて保持します。

```go
changes, err := model.AttachMissing(r, &post, tutorial, release)
```

<!-- `changes.Attached` contains the models you added. -->
`changes.Attached`には、追加したモデルが含まれます。

<!-- To remove links without deleting the related models themselves, pass the models to `model.Detach`. It returns the number of join rows it deleted: -->
関連モデル自体を削除せずに関連付けを解除するには、モデルを`model.Detach`に渡します。削除した結合行の数が返されます。

```go
removed, err := model.Detach(r, &post, tag)
```

<!-- If several relationships hold tags, name the one you want, as in `model.AttachTo(r, &post, "tags", tag)`. Use the same named forms when you have IDs or UUIDs instead of models. With IDs, `changes.Attached` contains IDs: -->
複数のリレーションにタグがある場合は、`model.AttachTo(r, &post, "tags", tag)`のように対象のリレーション名を指定します。モデルの代わりにIDまたはUUIDがある場合も、同じ名前指定の形式を使います。IDを使う場合、`changes.Attached`にはIDが含まれます。

```go
err := model.AttachTo(r, &post, "tags", tag.ID)
changes, err := model.AttachMissingTo(r, &post, "tags", ids...)
removed, err := model.DetachFrom(r, &post, "tags", tag.ID)
```

<!-- When a form sends the complete set of related models that a model should have (like the tags picked when the author edits a post), use `model.Sync`. It attaches the IDs that aren't linked yet and detaches the linked IDs that aren't in the list, in a transaction. To detach every tag, sync an empty list: -->
モデルに関連付けるべきモデルの完全な集合をフォームが送信する場合（投稿の編集時に投稿者が選択したタグなど）は、`model.Sync` を使用します。トランザクション内で、まだ関連付けられていない ID を関連付け、関連付け済みの ID のうちリストにないものの関連付けを解除します。すべてのタグの関連付けを解除するには、空のリストを同期します。

```go
type PostTags struct {
	TagIDs []int64 `json:"tag_ids"`
}

func (f *PostTags) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.TagIDs, rule.Max(20), rule.Each(model.Exists[models.Tag]())),
	)
}

func UpdateTags(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[PostTags]()
	if err != nil {
		return web.Fail(err)
	}

	if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- If you'd like to flip the links of some related models, detaching the ones that are linked and attaching the ones that aren't, use `model.Toggle`: -->
一部の関連モデルのリンクを反転し、リンク済みなら解除、未リンクなら追加するには `model.Toggle` を使用します：

```go
_, err := model.Toggle(r, &post, "tags", []int64{tutorial.ID, release.ID})
```

<!-- `Sync` and `Toggle` return a `model.Changes`, whose `Attached` and `Detached` fields list the IDs that the call linked and unlinked. Its `Updated` field lists the IDs of existing [join rows](#writing-join-row-columns) that the call updated. For example, you might notify the followers of each newly added tag: -->
`Sync`と`Toggle`は`model.Changes`を返します。その`Attached`フィールドと`Detached`フィールドには、呼び出しによって関連付けられたIDと関連付けを解除されたIDがそれぞれ列挙されます。`Updated`フィールドには、呼び出しによって更新された既存の[join rows](#writing-join-row-columns)のIDが列挙されます。たとえば、新しく追加された各タグのフォロワーに通知できます。

```go
changes, err := model.Sync(r, &post, "tags", form.TagIDs)
if err != nil {
	return web.Fail(err)
}

if len(changes.Attached) > 0 {
	// Notify the followers of the new tags...
}
```

<a name="writing-join-row-columns"></a>
<!-- ### Writing join-row columns -->
### Writing join-row columns

<!-- A join table often holds more than the two keys. For example, a user may hold each role at a level, so `role_user` has a `level` column next to `user_id` and `role_id`. When an admin grants a user a role, the admin page also sets the level. `model.AttachWith` and `model.SyncWith` take a map from each related model's ID to the column values of its join row: -->
結合テーブルは二つのキー以外の値も持つことがよくあります。例えばユーザーが各ロールを特定のレベルで保持する場合、`role_user` は `user_id` と `role_id` に加えて `level` カラムを持ちます。管理者がユーザーにロールを付与するとき、管理ページでレベルも設定します。`model.AttachWith` と `model.SyncWith` は、各関連モデルの ID から結合行のカラム値へのマップを受け取ります：

```go
type GrantRole struct {
	RoleID int64  `json:"role_id"`
	Level  string `json:"level"`
}

func (f *GrantRole) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.RoleID, rule.Required, model.Exists[models.Role]()),
		rule.Field(&f.Level, rule.Required, rule.In("owner", "member")),
	)
}

func Grant(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[GrantRole]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.AttachWith(r, &user, map[int64]db.Values{
		form.RoleID: {"level": form.Level},
	}, "roles")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `SyncWith` writes each ID's column values to the join rows it inserts and to the join rows it keeps. So a form that sends every role with its level both links the roles and updates their levels. Like `Sync`, `SyncWith` returns a `model.Changes`, and its `Updated` field lists the roles the user already held, whose levels it wrote. In this example, `owner` and `editor` are `models.Role` values: -->
`SyncWith` は挿入する結合行と保持する結合行の両方に、各 ID のカラム値を書き込みます。そのため、全ロールとレベルを送るフォームは、ロールの関連付けとレベルの更新を同時に行います。`Sync` と同様に `SyncWith` は `model.Changes` を返し、`Updated` はユーザーがすでに保持し、レベルを書き込んだロールを列挙します。この例の `owner` と `editor` は `models.Role` の値です：

```go
changes, err := model.SyncWith(r, &user, "roles", map[int64]db.Values{
	owner.ID:  {"level": "owner"},
	editor.ID: {"level": "member"},
})
if err != nil {
	return web.Fail(err)
}

for _, roleID := range changes.Updated {
	// Record each level that was set in the audit log...
}
```

<!-- If you're granting a role or changing its level, use `model.AttachMissingWith` to keep the user's other roles. Both `AttachWith` and `AttachMissingWith` accept models or pointers as map keys. Use pointers if the model contains a slice or map. Pass the relationship name last for IDs or when several relationships match. The call reports newly granted roles in `Attached` and existing roles whose join rows it changed in `Updated`: -->
ロールを付与する場合やそのレベルを変更する場合は、`model.AttachMissingWith`を使ってユーザーのほかのロールを保持します。`AttachWith`と`AttachMissingWith`はどちらも、マップのキーとしてモデルまたはポインタを受け取ります。モデルにスライスまたはマップが含まれる場合は、ポインタを使います。IDを使う場合や複数のリレーションが一致する場合は、リレーション名を最後に渡します。呼び出しは、新しく付与されたロールを`Attached`に、結合行が変更された既存のロールを`Updated`に報告します。

```go
changes, err := model.AttachMissingWith(r, &user, map[*models.Role]db.Values{
	&editor: {"level": "member"},
})
```

<!-- To change the columns of one join row without attaching or detaching anything, pass the related model (or its ID) and the new column values to `model.UpdateJoinRow`. If the user doesn't hold the role, `UpdateJoinRow` changes nothing: -->
追加や解除をせず一つの結合行のカラムを変更するには、関連モデルまたは ID と新しいカラム値を `model.UpdateJoinRow` に渡します。ユーザーがそのロールを持たない場合、`UpdateJoinRow` は何も変更しません：

```go
err := model.UpdateJoinRow(r, &user, owner, db.Values{"level": "member"})
```

<!-- To create a new role and grant it in one step, so that a failed grant doesn't leave a role behind, wrap both writes in a [transaction](database.md#transactions). Pass the transaction's `ctx` to each write: -->
新しいロールの作成と付与を一つの処理で行い、付与の失敗時にロールだけが残らないようにするには、両方の書き込みを [transaction](database.md#transactions) で囲みます。各書き込みにトランザクションの `ctx` を渡してください：

```go
err := db.Transaction(r, func(ctx context.Context) error {
	role := models.Role{Name: "Billing"}
	if err := model.Create(ctx, &role); err != nil {
		return err
	}

	return model.AttachWith(ctx, &user, map[*models.Role]db.Values{
		&role: {"level": "owner"},
	})
})
```

<!-- The `db.Values` map may name any column of the join table. To read these columns back with the related models, and to have Laravel set the join row's `created_at` and `updated_at` columns, declare a [join row](#defining-join-row-models). -->
`db.Values` マップでは結合テーブルのどのカラムでも指定できます。関連モデルとともにこれらのカラムを読み、Laravel に結合行の `created_at` と `updated_at` を設定させるには、[join row](#defining-join-row-models) を宣言します。

<a name="defining-join-row-models"></a>
<!-- ## Defining join-row models -->
## Defining join-row models

<!-- Once a join row holds a user's level, the admin page will want to show each of the user's roles with that level. To read join-row columns along with the related models, declare two structs. The first struct has a field for each join-row column you use. The second struct is the relationship's element type, which embeds the related model and holds the join row in a field tagged `model:"join"`: -->
結合行にユーザーのレベルを保持すると、管理ページでは各ロールとそのレベルを表示したくなります。関連モデルと結合行のカラムを一緒に読むには、二つの構造体を宣言します。一つ目は使用する結合行の各カラムに対応するフィールドを持ちます。二つ目はリレーションの要素型で、関連モデルを埋め込み、`model:"join"` タグ付きのフィールドに結合行を保持します：

```go
// models/role.go
package models

import (
	"time"

	"go.laravel.com/model"
)

type Role struct {
	model.Model

	ID   int64  `json:"id"`
	Name string `json:"name"`
}

// Membership is a row of role_user: a user's level in a role.
type Membership struct {
	Level     string    `json:"level"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// UserRole is one of a user's roles, with its row of role_user.
type UserRole struct {
	Role
	Join Membership `json:"join" model:"join"`
}
```

<!-- The join row's fields map to columns as a model's fields do, so `CreatedAt` reads `created_at`. List only the columns you need. You may include the key columns, `user_id` and `role_id`, as fields too. -->
結合行のフィールドはモデルのフィールドと同様にカラムへ対応するため、`CreatedAt` は `created_at` を読みます。必要なカラムだけを列挙します。キーカラムの `user_id` と `role_id` もフィールドに含められます。

<!-- As on a model, `CreatedAt` and `UpdatedAt` fields turn on timestamps. When the relationship's write functions insert a join row, they set both columns, and when they change a join row, they set `updated_at`, unless you pass your own value for the column. A relationship whose field holds plain `[]Role` declares no join row, so its writes leave these columns alone. -->
モデルと同様に、`CreatedAt` と `UpdatedAt` フィールドはタイムスタンプを有効にします。リレーションの書き込み関数は、結合行の挿入時に両方のカラムを設定し、変更時には `updated_at` を設定します。ただし独自のカラム値を渡した場合はそれを使用します。通常の `[]Role` を持つリレーションは結合行を宣言しないため、書き込み時にこれらのカラムを変更しません。

<!-- Then give the relationship field the element type. The relationship still reads the `roles` table, with `role_user` as its join table: -->
次にリレーションフィールドに要素型を指定します。リレーションは引き続き `roles` テーブルを読み、`role_user` を結合テーブルとして使用します：

```go
// models/user.go
type User struct {
	model.Model

	ID int64 `json:"id"`
	// ...

	Roles []UserRole `json:"roles,omitzero" model:"belongs_to_many"`
}
```

<a name="accessing-join-row-attributes"></a>
<!-- ### Accessing join-row attributes -->
### Accessing join-row attributes

<!-- When you load the relationship, Laravel reads each role's join row along with the role. Because a `UserRole` embeds a `Role`, you may read the role's fields directly, and read the join row from its `Join` field: -->
リレーションを読み込むと Laravel は各ロールとともに結合行も読みます。`UserRole` は `Role` を埋め込むため、ロールのフィールドを直接読み、`Join` フィールドから結合行を読めます：

```go
func Show(r *web.Request) *web.Response {
	user, err := model.Query[models.User]().With("roles").FromRoute(r)
	if err != nil {
		return web.Fail(err)
	}

	for _, role := range user.Roles {
		fmt.Println(role.Name, "as", role.Join.Level)
	}

	return web.JSON(user)
}
```

<!-- To pass a role to a function that takes a `models.Role`, or to a write like `model.Update`, pass `role.Role`. -->
`models.Role` を受け取る関数や、`model.Update` のような書き込み処理にロールを渡すには、`role.Role` を渡します。

<a name="querying-join-rows-directly"></a>
<!-- ### Querying join rows directly -->
### Querying join rows directly

<!-- Sometimes you want a user's roles with their join rows without loading the roles into the user, to show one page of a long list. Pass the element type to `model.Related`. For example, this query paginates the user's roles 15 at a time, ordered by when each membership was created, and returns each role with its `Membership`: -->
長いリストの 1 ページを表示するために、ユーザーにロールを読み込まずに、そのユーザーのロールを結合行とともに取得したい場合があります。`model.Related` に要素の型を渡してください。たとえば、次のクエリは、各メンバーシップの作成日時順にユーザーのロールを 15 件ずつページ分割し、各ロールをその `Membership` とともに返します。

```go
roles, err := model.Related[models.UserRole](&user, "roles").
	Latest("role_user.created_at").
	Paginate(r, r.Page(15))
```

<!-- The query reads the `roles` table, but its read methods, such as `Get`, `First`, `Find`, `ChunkByID`, and the paginators, return `UserRole` values. `Find` reads one linked role with its join row by the role's ID, and returns a `*db.NotFoundError` when the user doesn't hold that role: -->
クエリは `roles` テーブルを読みますが、`Get`、`First`、`Find`、`ChunkByID`、ページネータなどの取得メソッドは `UserRole` を返します。`Find` はロール ID でリンク済みの一つのロールと結合行を読み、ユーザーがそのロールを持たない場合は `*db.NotFoundError` を返します：

```go
role, err := model.Related[models.UserRole](&user, "roles").Find(r, 2)
```

<!-- This works on every `belongs_to_many` relationship, including one whose field holds plain `[]Role`. So if only a few pages need the join rows, the relationship field may stay `[]Role`, and `model.Related[models.Role]` reads plain roles. -->
これはフィールドが通常の `[]Role` の場合も含め、すべての `belongs_to_many` で動作します。結合行が必要なのが一部のページだけなら、リレーションフィールドは `[]Role` のままにでき、`model.Related[models.Role]` は通常のロールを読みます。

<a name="filtering-and-ordering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- Sometimes you need only the related models whose join rows match a condition, like the roles a user owns. A query of a `belongs_to_many` relationship joins the join table, so you may use the join table's columns in clauses when you prefix them with the table's name (`role_user.level`). This works in `model.Related` queries and in the functions you pass to `WithWhere`, `WithCountWhere`, `HasWhere`, and `DoesntHaveWhere`. For example, this query loads each user's owner roles, newest first: -->
ユーザーが所有するロールのように、結合行が条件に一致する関連モデルだけが必要な場合があります。`belongs_to_many`リレーションのクエリは結合テーブルを結合するため、結合テーブルのカラムにテーブル名を接頭辞として付けることで（`role_user.level`）、句内で使用できます。これは、`model.Related`クエリと、`WithWhere`、`WithCountWhere`、`HasWhere`、`DoesntHaveWhere`に渡す関数で利用できます。たとえば、このクエリは各ユーザーのオーナーロールを新しい順に読み込みます。

```go
users, err := model.Query[models.User]().
	WithWhere("roles", func(q *model.Builder[models.UserRole]) *model.Builder[models.UserRole] {
		return q.WhereEq("role_user.level", "owner").Latest("role_user.created_at")
	}).
	Get(r)
```

<!-- To find the users who own any role, filter `HasWhere` by the join table's column: -->
いずれかのロールを所有するユーザーを取得するには、中間テーブルのカラムで`HasWhere`を絞り込みます。

```go
owners, err := model.Query[models.User]().
	HasWhere("roles", func(q *model.Builder[models.Role]) *model.Builder[models.Role] {
		return q.WhereEq("role_user.level", "owner")
	}).
	Get(r)
```

<!-- To check one user's level without loading their roles (for example, in an [ability that queries the database](authorization.md#abilities-that-query-the-database)), filter the relationship's query and call `Exists`. This query checks whether the user owns the `billing` role: -->
ロールを読み込まずに 1 人のユーザーのレベルを確認するには（たとえば [ability that queries the database](authorization.md#abilities-that-query-the-database) 内で）、リレーションシップのクエリを絞り込み、`Exists` を呼び出します。次のクエリは、ユーザーが `billing` ロールを所有しているかどうかを確認します。

```go
isOwner, err := model.Related[models.Role](&user, "roles").
	WhereEq("name", "billing").
	WhereEq("role_user.level", "owner").
	Exists(r)
```

<!-- Laravel reads a column name without a table prefix as a column of the related model, and checks the name against the model's fields. Laravel doesn't check the names of join-table columns, so a misspelled join-table column fails when the database runs the query. -->
Laravel はテーブル接頭辞のないカラム名を関連モデルのカラムと解釈し、モデルのフィールドと照合します。結合テーブルのカラム名は確認しないため、その名前を間違えるとデータベースでクエリを実行するときに失敗します。

<a name="polymorphic-relationships"></a>
<!-- ## Polymorphic relationships -->
## Polymorphic relationships

<!-- Sometimes one kind of model belongs to more than one kind of parent. For example, your application might let users comment on both blog posts and videos. Rather than keep a separate comments table for each kind of parent, a polymorphic relationship keeps every comment in one `comments` table. Each row records which kind of model the comment belongs to, and the key of that model. -->
一種類のモデルが複数の種類の親に属する場合があります。例えばアプリケーションでブログ記事と動画の両方へのコメントを許可できます。ポリモーフィックリレーションは、親の種類ごとに別のコメントテーブルを持たず、すべてのコメントを一つの `comments` テーブルに保持します。各行には、コメントが属するモデルの種類とそのキーを記録します。

<!-- The `comments` table holds a type column and a key column for the parent. In the table's migration, the schema builder's `Morphs` method adds both columns and an index on the pair: -->
`comments` テーブルは親を示す型カラムとキーカラムを持ちます。テーブルのマイグレーションで、スキーマビルダの `Morphs` メソッドが両方のカラムと、その組み合わせのインデックスを追加します：

```go
// database/migrations/2026_11_13_090000_create_comments_table.go
package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCommentsTable(ctx context.Context) error {
	return schema.Create(ctx, "comments", func(table *schema.Blueprint) {
		table.ID()
		table.Text("body")
		table.Morphs("commentable")
		table.Timestamps()
	})
}
```

<!-- `Morphs("commentable")` adds `commentable_type`, a string, and `commentable_id`, a big integer. Use `UUIDMorphs` or `ULIDMorphs` when the parents have UUID or ULID keys, and the `Nullable` forms when a row may belong to nothing. -->
`Morphs("commentable")` は文字列の `commentable_type` と、大きな整数の `commentable_id` を追加します。親が UUID または ULID のキーを持つ場合は `UUIDMorphs` または `ULIDMorphs` を使い、どの親にも属さない可能性がある行には `Nullable` 形式を使用します。

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- A comment's parent may be a post or a video, so the comment's relationship field holds an interface that both `*Post` and `*Video` implement. Declare the interface beside the `Comment` model, give the interface an unexported method, and tag the field `model:"morph_to"`: -->
コメントの親は記事か動画なので、コメントのリレーションフィールドは `*Post` と `*Video` の両方が実装するインターフェースを保持します。`Comment` モデルの隣にインターフェースを宣言し、エクスポートしないメソッドを追加して、フィールドに `model:"morph_to"` タグを付けます：

```go
// models/comment.go
package models

import (
	"time"

	"go.laravel.com/model"
)

// Commentable is a model that users comment on: a *Post or a *Video.
type Commentable interface{ commentable() }

type Comment struct {
	model.Model

	ID              int64     `json:"id"`
	Body            string    `json:"body"`
	CommentableType string    `json:"commentable_type"`
	CommentableID   int64     `json:"commentable_id"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`

	Commentable Commentable `json:"commentable,omitzero" model:"morph_to"`
}
```

<!-- Then give each parent model the interface's method. With that method in place, the compiler rejects any other model that you try to set as a comment's parent: -->
次に各親モデルへインターフェースのメソッドを追加します。これにより、他のモデルをコメントの親に設定しようとするとコンパイラーが拒否します：

```go
// models/post.go
func (*Post) commentable() {}
```

```go
// models/video.go
func (*Video) commentable() {}
```

<!-- A `morph_to` field reads the two columns named after the field, so `Commentable` reads `commentable_type` and `commentable_id`. If those columns are nullable, make both column fields pointers, `*string` and `*int64`. -->
`morph_to` フィールドは、そのフィールドにちなんで名付けられた 2 つの列を読み取るため、`Commentable` は `commentable_type` と `commentable_id` を読み取ります。これらの列が NULL を許容する場合は、両方の列フィールドをポインターの `*string` と `*int64` にしてください。

<!-- The type column stores each model's morph name. By default, a model's morph name is its type's name in snake case, so a comment on a `Post` stores `post` and a comment on a `BlogPost` stores `blog_post`. Renaming a Go type therefore changes the name its rows need. To keep a name that rows already hold (for example, after you rename `Clip` to `Video`), give the model a `MorphName` method: -->
typeカラムには、各モデルのモーフ名が格納されます。デフォルトでは、モデルのモーフ名はその型名をスネークケースにしたものなので、`Post`へのコメントには`post`が格納され、`BlogPost`へのコメントには`blog_post`が格納されます。そのため、Goの型名を変更すると、その行に必要な名前も変わります。行にすでに格納されている名前を維持するには（たとえば、`Clip`を`Video`に改名した後など）、モデルに`MorphName`メソッドを定義します。

```go
// models/video.go
func (Video) MorphName() string { return "clip" }
```

<!-- Go can't list the types that implement an interface, so you list every model that a type column may name in the `Morphs` field of your application's options, in `bootstrap/app.go`. Each `morph_to` relationship reads the models in `Morphs` that implement its interface: -->
Go はインターフェースを実装する型を列挙できないため、型カラムで指定可能な全モデルを `bootstrap/app.go` のアプリケーションオプションの `Morphs` フィールドに列挙します。各 `morph_to` リレーションは、`Morphs` に含まれ、自身のインターフェースを実装するモデルを読みます：

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Morphs: []any{models.Post{}, models.Video{}},
}
```

<!-- If a row's type column holds a name that no model in `Morphs` uses, reading that row fails with an error. -->
行の型カラムに、`Morphs` のどのモデルも使用しない名前がある場合、その行の読み取りはエラーになります。

<!-- Next, declare the other side of the relationship on each parent. A `morph_many` field's `name` option names the `morph_to` relationship on the related model, so `name=commentable` refers to `Comment`'s `Commentable` field: -->
次に各親に反対側のリレーションを宣言します。`morph_many` フィールドの `name` オプションは関連モデルの `morph_to` リレーション名を指定するため、`name=commentable` は `Comment` の `Commentable` フィールドを指します：

```go
// models/post.go
type Post struct {
	model.Model

	ID    int64  `json:"id"`
	Title string `json:"title"`

	Comments []Comment `json:"comments,omitzero" model:"morph_many,name=commentable"`
	Image    *Image    `json:"image,omitzero" model:"morph_one,name=imageable"`
}
```

<!-- A `morph_one` relationship follows the same pattern as `morph_many` when a parent has at most one related row, like a post's cover image. In this example, `Image` has `ImageableType` and `ImageableID` fields and a `morph_to` field named `Imageable`, as `Comment` has `Commentable`. -->
投稿のカバー画像のように、親に関連する行が最大1つの場合、`morph_one`リレーションは`morph_many`と同じパターンに従います。この例では、`Comment`に`Commentable`があるのと同様に、`Image`には`ImageableType`フィールドと`ImageableID`フィールド、および`Imageable`という名前の`morph_to`フィールドがあります。

<!-- You may use `morph_many` and `morph_one` relationships with `With`, `Has`, `HasWhere`, `WithCount`, `model.Related`, and `model.CreateRelated`, as you would `has_many` and `has_one` relationships. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same ID: -->
`morph_many`および`morph_one`リレーションは、`has_many`および`has_one`リレーションと同様に、`With`、`Has`、`HasWhere`、`WithCount`、`model.Related`、`model.CreateRelated`とともに使用できます。これらは型カラムに親のmorph名が入っている行だけを読み取るため、動画のコメントが同じIDの投稿の下に表示されることはありません。

```go
post, err := model.Query[models.Post]().With("comments", "image").FromRoute(r)
if err != nil {
	return web.Fail(err)
}

recent, err := model.Related[models.Comment](&post).Latest().Limit(10).Get(r)
```

<!-- On a `morph_one` relationship, you may also use [`of_many`](#has-one-of-many) to pick a single standout record (like a post's latest image): -->
`morph_one`リレーションでは、[`of_many`](#has-one-of-many)を使用して、特定の条件で選ばれる1件のレコード（投稿の最新画像など）を取得することもできます。

```go
LatestImage *Image `json:"latest_image,omitzero" model:"morph_one,name=imageable,of_many=latest"`
```

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- You load a `morph_to` relationship with `With`, as you load a `belongs_to` relationship. For example, a page of recent comments might show the title of the post or the name of the video under each comment. Because the `Commentable` field holds a pointer to either kind of parent, use a type switch to reach the model: -->
`morph_to` は `belongs_to` と同様に `With` で読み込みます。例えば最近のコメント一覧では、各コメントの下に記事のタイトルか動画名を表示できます。`Commentable` フィールドはどちらかの親へのポインターを保持するため、型スイッチでモデルにアクセスします：

```go
func Index(r *web.Request) *web.Response {
	comments, err := model.Query[models.Comment]().
		With("commentable").
		Latest().
		Limit(50).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	for _, comment := range comments {
		switch parent := comment.Commentable.(type) {
		case *models.Post:
			fmt.Println(comment.Body, "on", parent.Title)
		case *models.Video:
			fmt.Println(comment.Body, "on", parent.Name)
		}
	}

	return web.JSON(comments)
}
```

<!-- Laravel runs one query for each type that the comments refer to, so loading 50 comments on posts and videos takes three queries. If a comment's parent has been deleted, the comment loads a nil `Commentable`. -->
Laravelは、コメントが参照する型ごとに1回のクエリを実行するため、投稿と動画に対する50件のコメントを読み込むには、3回のクエリが必要です。コメントの親が削除されている場合、そのコメントの`Commentable`はnilとして読み込まれます。

<!-- Each kind of parent has relationships of its own, like a post's author or a video's channel. To load those relationships, call `WithWhere` once for each parent model whose relationships you need. Laravel runs each function only on the query for that function's model. This query loads every comment with its parent, along with each post's author and each video's channel and tags: -->
親の種類ごとに、投稿の作成者や動画のチャネルなど、固有のリレーションがあります。これらのリレーションを読み込むには、必要なリレーションを持つ親モデルごとに`WithWhere`を呼び出します。Laravelは各関数を、その関数のモデルに対するクエリでのみ実行します。このクエリは、すべてのコメントをその親とともに読み込み、各投稿の作成者と各動画のチャネルおよびタグも読み込みます。

```go
comments, err := model.Query[models.Comment]().
	WithWhere("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.With("user")
	}).
	WithWhere("commentable", func(q *model.Builder[models.Video]) *model.Builder[models.Video] {
		return q.With("channel", "tags")
	}).
	Get(r)
```

<!-- A dotted name can't go past a `morph_to` relationship, because each kind of parent has different relationships. So `With("commentable.user")` panics and points you to `WithWhere`. -->
親の種類によってリレーションが異なるため、ドット区切りの名前で`morph_to`リレーションより先を指定することはできません。そのため、`With("commentable.user")`はパニックを発生させ、`WithWhere`を案内します。

<!-- You may also load a `morph_to` relationship into comments you already have with `model.Load`, `model.LoadMany`, and `model.LoadManyMissing`. To find one comment's parent without loading it into the comment, pass the comment's type and key columns to [`model.FindMorph`](#writing-polymorphic-relationships): -->
`model.Load`、`model.LoadMany`、`model.LoadManyMissing` で既存のコメントに `morph_to` リレーションを読み込むこともできます。コメントに格納せず一つの親を探すには、コメントの型とキーカラムを [`model.FindMorph`](#writing-polymorphic-relationships) に渡します：

```go
parent, err := model.FindMorph[models.Commentable](r, comment.CommentableType, comment.CommentableID)
```

<!-- A `morph_to` relationship refers to one model, so `WithCount("commentable")` panics. To check whether a comment's parent exists, filter with `Has` instead. -->
`morph_to` は一つのモデルを参照するため、`WithCount("commentable")` はパニックになります。コメントの親が存在するか確認するには、代わりに `Has` で絞り込みます。

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- You may filter by a `morph_to` relationship as you filter by other relationships. `Has("commentable")` keeps the comments whose parent still exists, and `DoesntHave("commentable")` keeps the comments whose parent doesn't. To filter by the parent's columns, pass `HasWhere` a function that takes one parent model's builder. `HasWhere` then keeps only the comments on that kind of model. For example, this query finds the comments on posts whose titles mention Go, and skips every comment on a video: -->
`morph_to`リレーションでは、他のリレーションと同様に絞り込みができます。`Has("commentable")`は親がまだ存在するコメントを残し、`DoesntHave("commentable")`は親が存在しないコメントを残します。親のカラムで絞り込むには、親モデルのいずれかのビルダを受け取る関数を`HasWhere`に渡します。すると`HasWhere`は、その種類のモデルに対するコメントだけを残します。たとえば、このクエリはタイトルにGoを含む投稿のコメントを取得し、動画のコメントはすべて除外します。

```go
aboutGo, err := model.Query[models.Comment]().
	HasWhere("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereLike("title", "%Go%", false)
	}).
	Get(r)
```

<!-- To match more than one kind of parent in one query, join a second `HasWhere` with `OrHasWhere`. For example, this query finds the comments on posts whose titles mention Go and the comments on videos whose names mention Go: -->
1つのクエリで複数種類の親に一致させるには、`OrHasWhere`を使って2つ目の`HasWhere`を結合します。たとえば、このクエリはタイトルにGoを含む投稿のコメントと、名前にGoを含む動画のコメントを取得します。

```go
aboutGo, err := model.Query[models.Comment]().
	HasWhere("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereLike("title", "%Go%", false)
	}).
	OrHasWhere("commentable", func(q *model.Builder[models.Video]) *model.Builder[models.Video] {
		return q.WhereLike("name", "%Go%", false)
	}).
	Get(r)
```

<!-- To find the comments on one model you already have, pass the parent to `WhereBelongsTo`. It compares both the type column and the key column, so a video with the post's ID doesn't match: -->
すでに取得した一つのモデルへのコメントを探すには、親を `WhereBelongsTo` に渡します。型カラムとキーカラムの両方を比較するため、記事と同じ ID の動画には一致しません：

```go
comments, err := model.Query[models.Comment]().WhereBelongsTo(&post).Get(r)
```

<!-- `model.Related[models.Comment](&post)` reads the same rows from the parent's side. -->
`model.Related[models.Comment](&post)`は親の側から同じ行を読み取ります。

<!-- To filter by the kind of parent without a model in hand, compare the type column with the morph name that `model.MorphName` returns. This query finds every comment on a video: -->
モデルを取得せず親の種類で絞り込むには、型カラムを `model.MorphName` が返す morph 名と比較します。次のクエリは動画へのすべてのコメントを取得します：

```go
onVideos, err := model.Query[models.Comment]().
	WhereEq("commentable_type", model.MorphName[models.Video]()).
	Get(r)
```

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- When you [create a comment through its parent's relationship](#creating-related-models), Laravel sets both the type column and the key column. For example, this code creates a comment on a post: -->
[create a comment through its parent's relationship](#creating-related-models) を使用すると、Laravel が型カラムとキーカラムの両方を設定します。例えば次のコードは記事へのコメントを作成します：

```go
comment := models.Comment{Body: form.Body}
if err := model.CreateRelated(r, &post, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To set the parent directly, pass any model that implements the interface to `model.Associate`. It sets the type and key columns and puts a copy of the parent in the `Commentable` field, so reading `comment.Commentable` afterward runs no query: -->
親を直接設定するには、インターフェースを実装するモデルを `model.Associate` に渡します。型とキーカラムを設定し、`Commentable` フィールドに親のコピーを格納するため、その後 `comment.Commentable` を読んでもクエリは実行されません：

```go
comment := models.Comment{Body: "Great video!"}
model.Associate(&comment, &video)

if err := model.Create(r, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To move a comment to another parent, associate the new parent and then save the comment with `model.Save(r, &comment)`. -->
コメントを別の親に移すには、新しい親を関連付けてから `model.Save(r, &comment)` でコメントを保存します。

<!-- Sometimes a form names the parent. For example, an image's edit form might let the user pick the post or user that owns the image from a list. Take the parent's type and key as form fields, and find the parent with `model.FindMorph`. Its type argument is the `morph_to` relationship's interface, and it only finds models in `Morphs` that implement that interface: -->
フォームで親を指定することもあります。例えば画像の編集フォームで、画像を所有する記事やユーザーを一覧から選択させる場合です。親の型とキーをフォームフィールドとして受け取り、`model.FindMorph` で親を探します。型引数は `morph_to` リレーションのインターフェースで、`Morphs` に含まれ、そのインターフェースを実装するモデルだけを検索します：

```go
type ImageOwner struct {
	ImageableType string `json:"imageable_type"`
	ImageableID   int64  `json:"imageable_id"`
}

func (f *ImageOwner) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ImageableType, rule.Required, rule.In("post", "user")),
		rule.Field(&f.ImageableID, rule.Required),
	)
}

func UpdateOwner(r *web.Request) *web.Response {
	image, err := model.FromRoute[models.Image](r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[ImageOwner]()
	if err != nil {
		return web.Fail(err)
	}

	owner, err := model.FindMorph[models.Imageable](r, form.ImageableType, form.ImageableID)
	if err != nil {
		return web.Fail(err)
	}

	model.Associate(&image, owner)

	if err := model.Save(r, &image); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- If the type names none of the interface's models, or no row of that model has the key, `FindMorph` returns a `*db.NotFoundError`. Passing that error to `web.Fail` responds with a 404. -->
型がそのインターフェースのどのモデルも指さない場合、またはそのモデルにキーを持つ行がない場合、`FindMorph` は `*db.NotFoundError` を返します。このエラーを `web.Fail` に渡すと 404 を返します。

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. For example, a post may have many tags and a video may have many tags, while each tag may be on many posts and many videos. One `taggables` join table holds every link. Each row holds the tag's key, along with the type and key of the model that the tag is on: -->
タグはポリモーフィックな多対多リレーションの代表例です。例えば記事と動画はそれぞれ複数のタグを持ち、各タグも複数の記事や動画に付けられます。一つの `taggables` 結合テーブルがすべてのリンクを保持します。各行にはタグのキーと、タグが付いたモデルの型とキーを格納します：

```go
func createTaggablesTable(ctx context.Context) error {
	return schema.Create(ctx, "taggables", func(table *schema.Blueprint) {
		table.ForeignID("tag_id").Constrained().CascadeOnDelete()
		table.Morphs("taggable")

		table.Unique("tag_id", "taggable_type", "taggable_id")
	})
}
```

<!-- Each model that can be tagged declares a `morph_to_many` relationship, and the `Tag` model declares one `morphed_by_many` relationship for each type that it tags. The `name` option is the prefix of the join table's type and key columns, so `name=taggable` reads `taggable_type` and `taggable_id`: -->
タグ付け可能な各モデルは `morph_to_many` を宣言し、`Tag` モデルはタグ付けする型ごとに一つの `morphed_by_many` を宣言します。`name` オプションは結合テーブルの型とキーカラムの接頭辞なので、`name=taggable` は `taggable_type` と `taggable_id` を読みます：

```go
// models/post.go
Tags []Tag `json:"tags,omitzero" model:"morph_to_many,name=taggable"`
```

```go
// models/tag.go
type Tag struct {
	model.Model

	ID   int64  `json:"id"`
	Name string `json:"name"`

	Posts  []Post  `json:"posts,omitzero" model:"morphed_by_many,name=taggable"`
	Videos []Video `json:"videos,omitzero" model:"morphed_by_many,name=taggable"`
}
```

<!-- By default, the join table's name is `name` made plural, so `taggable` becomes `taggables`. The tag's column is the tag model's name in snake case followed by `_id`, so `Tag` reads `tag_id`. If your table or column has another name, set `table`, and set `related_column` on `morph_to_many` or `parent_column` on `morphed_by_many`. Each side of these relationships names its model types in its field, so they need no interface and no entry in `Morphs`. -->
デフォルトでは、中間テーブルの名前は `name` を複数形にしたものなので、`taggable` は `taggables` になります。タグのカラムは、タグモデルの名前をスネークケースにして `_id` を付けたものなので、`Tag` は `tag_id` を読み取ります。テーブルやカラムの名前が異なる場合は、`table` を設定し、`morph_to_many` の `related_column` または `morphed_by_many` の `parent_column` を設定します。これらのリレーションの各側はフィールドでモデルの型を指定するため、インターフェースも `Morphs` への登録も必要ありません。

<!-- These relationships work as [`belongs_to_many`](#belongs-to-many) relationships do, including an element type that [holds the join row](#defining-join-row-models). They read only the join rows that hold the model's morph name. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, and `CreateRelated` write the `taggable_type` column for you, so syncing a post's tags never touches a video's tags: -->
これらのリレーションは、[holds the join row](#defining-join-row-models) を行う要素型も含め、[`belongs_to_many`](#belongs-to-many) と同様に動作します。モデルの morph 名を持つ結合行だけを読みます。`model.Attach`、`Detach`、`Sync`、`Toggle`、`UpdateJoinRow`、`CreateRelated` が `taggable_type` カラムを書き込むため、記事のタグを同期しても動画のタグは変更されません：

```go
if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
	return web.Fail(err)
}

if err := model.Attach(r, &video, tag); err != nil {
	return web.Fail(err)
}
```

<a name="serializing-relationships"></a>
<!-- ## Serializing relationships -->
## Serializing relationships

<!-- When you return a model as JSON (with `web.JSON` or in [Inertia](inertia.md) props), each loaded relationship encodes under its field's `json` name. So a page gets the related models without a response struct of its own. Because an unloaded relationship is nil, `omitzero` in the `json` tag leaves it out, and the response contains only the relationships you loaded: -->
モデルをJSONとして返す場合（`web.JSON`を使用するか、[Inertia](inertia.md)のpropsに含める場合）、読み込み済みの各リレーションは、そのフィールドの`json`名でエンコードされます。そのため、ページは専用のレスポンス構造体なしで関連モデルを取得できます。未読み込みのリレーションはnilなので、`json`タグの`omitzero`によって省略され、レスポンスには読み込んだリレーションだけが含まれます。

```go
func Show(r *web.Request) *web.Response {
	user, err := model.Query[models.User]().With("posts").FromRoute(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- That handler returns the user along with their loaded `posts` array. A loaded relationship with no models encodes as `[]`: -->
このハンドラーはユーザーと読み込み済みの `posts` 配列を返します。読み込んだリレーションにモデルがなければ `[]` としてエンコードされます：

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

<!-- For a single related model, Laravel distinguishes a missing record from a relationship you didn't load. For example, with `json:"editor,omitzero"`, `web.JSON` and Inertia omit `editor` until you load it. If the post has no editor, loading the relationship adds `"editor": null` to the response. Calling Go's `json.Marshal` directly still omits both nil values. -->
単一の関連モデルについて、Laravelは存在しないレコードと、読み込まれていないリレーションを区別します。たとえば、`json:"editor,omitzero"`の場合、`web.JSON`とInertiaは、読み込まれるまで`editor`を省略します。投稿に編集者がいない場合、リレーションを読み込むとレスポンスに`"editor": null`が追加されます。Goの`json.Marshal`を直接呼び出した場合は、どちらのnil値も省略されたままです。

<!-- Related models follow the same [serialization rules](models.md#serializing-models) as the model you return, so a related model's fields tagged `json:"-"` stay on the server. -->
リレーション先のモデルには、返されるモデルと同じ[serialization rules](models.md#serializing-models)が適用されるため、リレーション先のモデルで`json:"-"`タグが付いたフィールドはサーバに保持されます。

<a name="serializing-aggregates"></a>
<!-- #### Serializing aggregates -->
#### Serializing aggregates

<!-- A count or an aggregate encodes under its field's `json` name (`comments_count` or `posts_votes`), alongside the model's columns: -->
件数や集計値は、モデルのカラムとともに、そのフィールドの`json`名（`comments_count`または`posts_votes`）でエンコードされます。

```json
{
	"id": 1,
	"title": "Hello",
	"comments_count": 3
}
```

<!-- Because pointer fields such as `*int` and `*bool` stay nil until a query loads them, `omitzero` leaves unloaded counts and aggregates out of JSON responses. A loaded count of zero still encodes as `"comments_count": 0`, and a loaded existence check with no related models still encodes as `"has_posts": false`. If you declare an aggregate as a plain `int` or `bool` instead, queries that don't load it still send `0` or `false` to the client, and adding `omitzero` would omit loaded zero and `false` values too. -->
`*int` や `*bool` などのポインターフィールドはクエリで読み込むまで nil のため、`omitzero` は未読み込みの件数や集計を JSON レスポンスから除外します。読み込んだ件数が 0 なら `"comments_count": 0`、関連モデルのない存在確認を読み込んだ場合は `"has_posts": false` としてエンコードされます。集計を通常の `int` や `bool` で宣言すると、読み込まないクエリでも `0` や `false` をクライアントに送ります。この場合 `omitzero` を追加すると、読み込み済みの 0 や `false` も除外されます。

<a name="serializing-join-rows"></a>
<!-- #### Serializing join rows -->
#### Serializing join rows

<!-- When a relationship's element type [holds a join row](#defining-join-row-models), each related model encodes with its join row nested under the join row field's `json` name (`join`, for example): -->
リレーションの要素型が[holds a join row](#defining-join-row-models)の場合、各関連モデルは、その結合行が結合行フィールドの`json`名（たとえば`join`）の下にネストされた形でエンコードされます。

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
				"created_at": "2026-11-10T09:00:00Z",
				"updated_at": "2026-11-10T09:00:00Z"
			}
		}
	]
}
```

<a name="serializing-polymorphic-relationships"></a>
<!-- #### Serializing polymorphic relationships -->
#### Serializing polymorphic relationships

<!-- A loaded `morph_to` relationship encodes as the model it holds, without a field that names the model's type. To tell which kind of model the parent is, read the comment's type column (`"commentable_type": "clip"` for a video): -->
読み込み済みの`morph_to`リレーションは、保持しているモデルとしてエンコードされ、モデルの型を示すフィールドは含まれません。親がどの種類のモデルかを判別するには、コメントの型カラム（動画の場合は`"commentable_type": "clip"`）を読み取ります。

```json
{
	"id": 4,
	"body": "Great video!",
	"commentable_type": "clip",
	"commentable_id": 1,
	"commentable": {
		"id": 1,
		"name": "Intro"
	}
}
```
