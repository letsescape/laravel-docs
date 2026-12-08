<!-- # Database: model relationships -->
# Database: model relationships

<!--
- [Introduction](#introduction)
- [Declaring relationships](#declaring-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Has one of many](#has-one-of-many)
    - [Filtered relationships](#filtered-relationships)
    - [Has one through and has many through](#has-many-through)
- [Eager loading](#eager-loading)
    - [Nested eager loading](#nested-eager-loading)
    - [Constraining eager loads](#constraining-eager-loads)
    - [Counting related models](#counting-related-models)
    - [Sums, extremes, averages, and existence](#sums-extremes-averages-and-existence)
    - [Loading into models you already have](#loading-into-models-you-already-have)
- [Querying related models](#querying-related-models)
- [Filtering by related models](#filtering-by-related-models)
    - [Filtering by a parent you already have](#filtering-by-a-parent)
    - [Filtering by the number of related models](#filtering-by-the-number-of-related-models)
- [Creating related models](#creating-related-models)
- [Attaching and syncing join rows](#attaching-and-syncing-join-rows)
    - [Writing join-row columns](#writing-join-row-columns)
- [Reading join-row columns](#reading-join-row-columns)
    - [Filtering and ordering by join-row columns](#filtering-and-ordering-by-join-row-columns)
- [Polymorphic relationships](#polymorphic-relationships)
    - [Declaring polymorphic relationships](#declaring-polymorphic-relationships)
    - [Loading polymorphic relationships](#loading-polymorphic-relationships)
    - [Filtering by the model a relationship refers to](#filtering-polymorphic-relationships)
    - [Writing polymorphic relationships](#writing-polymorphic-relationships)
    - [Many-to-many polymorphic relationships](#many-to-many-polymorphic-relationships)
- [Relationships in JSON](#relationships-in-json)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Declaring relationships](#declaring-relationships)
    - [Belongs to](#belongs-to)
    - [Has one and has many](#has-one-and-has-many)
    - [Belongs to many](#belongs-to-many)
    - [Has one of many](#has-one-of-many)
    - [Filtered relationships](#filtered-relationships)
    - [Has one through and has many through](#has-many-through)
- [Eager loading](#eager-loading)
    - [Nested eager loading](#nested-eager-loading)
    - [Constraining eager loads](#constraining-eager-loads)
    - [Counting related models](#counting-related-models)
    - [Sums, extremes, averages, and existence](#sums-extremes-averages-and-existence)
    - [Loading into models you already have](#loading-into-models-you-already-have)
- [Querying related models](#querying-related-models)
- [Filtering by related models](#filtering-by-related-models)
    - [Filtering by a parent you already have](#filtering-by-a-parent)
    - [Filtering by the number of related models](#filtering-by-the-number-of-related-models)
- [Creating related models](#creating-related-models)
- [Attaching and syncing join rows](#attaching-and-syncing-join-rows)
    - [Writing join-row columns](#writing-join-row-columns)
- [Reading join-row columns](#reading-join-row-columns)
    - [Filtering and ordering by join-row columns](#filtering-and-ordering-by-join-row-columns)
- [Polymorphic relationships](#polymorphic-relationships)
    - [Declaring polymorphic relationships](#declaring-polymorphic-relationships)
    - [Loading polymorphic relationships](#loading-polymorphic-relationships)
    - [Filtering by the model a relationship refers to](#filtering-polymorphic-relationships)
    - [Writing polymorphic relationships](#writing-polymorphic-relationships)
    - [Many-to-many polymorphic relationships](#many-to-many-polymorphic-relationships)
- [Relationships in JSON](#relationships-in-json)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Database tables are often related to one another. For example, a blog post belongs to the user who wrote it, and it may have many comments. Relationships let you declare these connections on your [models](models.md) once. You may then load the related models, filter by them, and create them without writing the join queries yourself. -->
データベースのテーブルは、多くの場合、互いに関連しています。たとえば、ブログの投稿は、それを書いたユーザーに属し、多くのコメントを持つことがあります。リレーションを使うと、こうしたつながりを[models](models.md)上で一度だけ宣言できます。その後は、結合クエリを自分で書かずに、関連するモデルの読み込み、それらによる絞り込み、作成を行えます。

<!-- A relationship is a field of a model with a `model` tag that names the kind of relationship. This `Post` belongs to a user and has many comments: -->
リレーションは、リレーションの種類を指定する`model`タグを持つモデルのフィールドです。この`Post`はユーザーに属し、多くのコメントを持ちます。

```go
// models/post.go
package models

import "time"

type Post struct {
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

type Comment struct {
	ID       int64  `json:"id"`
	PostID   int64  `json:"post_id"`
	UserID   int64  `json:"user_id"`
	Body     string `json:"body"`
	Approved bool   `json:"approved" db:",default"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
```

<!-- A relationship field isn't a database column, so a query leaves the field empty until you ask for the relationship with [`With`](#eager-loading). This handler loads a post with its author and its comments, then reads the author and comments as the post's own fields: -->
リレーションのフィールドはデータベースのカラムではないため、[`With`](#eager-loading)でリレーションを要求するまで、クエリはそのフィールドを空のままにします。このハンドラーは投稿をその著者とコメントとともに読み込み、著者とコメントを投稿自体のフィールドとして参照します。

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.Query[models.Post]().
		With("user", "comments").
		Find(r, r.PathValue("post"))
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

<!-- Reading a relationship field never runs a query. Every query takes a context, such as `r`, so you can always see where your code talks to the database. -->
リレーションのフィールドを参照しても、クエリが実行されることはありません。すべてのクエリは`r`などのコンテキストを受け取るため、コードがどこでデータベースとやり取りしているかを常に確認できます。

<!-- The shorter examples on the rest of this page run in a handler like this one and use the same imports. Examples with a form struct also import `validation` and `validation/rule`. Examples that name `db.Values` import `db`, and examples that print import `fmt`. -->
このページの残りの短い例は、このようなハンドラー内で実行され、同じインポートを使用します。フォーム構造体を使う例では、`validation`と`validation/rule`もインポートします。`db.Values`を記述する例では`db`をインポートし、出力を行う例では`fmt`をインポートします。

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Each kind of relationship holds either one related model or many of them. For example, a post has one author but many comments, so its `User` field is a pointer and its `Comments` field is a slice. To declare a relationship, tag a field with the kind of relationship and give the field the type that this table lists: -->
各種類のリレーションは、関連するモデルを1つ、または複数保持します。たとえば、投稿には著者が1人、コメントが複数あるため、`User`フィールドはポインター、`Comments`フィールドはスライスになります。リレーションを宣言するには、フィールドにリレーションの種類を示すタグを付け、この表に示す型をそのフィールドに指定します。

<!--
| Tag | Field type | Holds |
| --- | --- | --- |
| `model:"belongs_to"` | `*User` | The model this one's foreign key refers to |
| `model:"has_one"` | `*Profile` | The model whose foreign key refers to this one |
| `model:"has_many"` | `[]Comment` | The models whose foreign keys refer to this one |
| `model:"belongs_to_many"` | `[]Tag` | The models a join table links to this one |
| `model:"morph_to"` | `Commentable`, an interface | The model that this one's type and key columns refer to, which may be one of several types |
| `model:"morph_one,name=imageable"` | `*Image` | The model whose type and key columns refer to this one |
| `model:"morph_many,name=commentable"` | `[]Comment` | The models whose type and key columns refer to this one |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | The models a polymorphic join table links to this one |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | The models of one type that a polymorphic join table links to this one |
| `model:"has_one_through,through=car.owner"` | `*Owner` | The model reached through another relationship, such as the owner of a mechanic's car |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | The models reached through another relationship, such as the deployments of a project's environments |
-->
| タグ | フィールドの型 | 保持するもの |
| --- | --- | --- |
| `model:"belongs_to"` | `*User` | このモデルの外部キーが参照するモデル |
| `model:"has_one"` | `*Profile` | 外部キーがこのモデルを参照しているモデル |
| `model:"has_many"` | `[]Comment` | 外部キーがこのモデルを参照しているモデル |
| `model:"belongs_to_many"` | `[]Tag` | 中間テーブルがこのモデルに関連付けるモデル |
| `model:"morph_to"` | `Commentable`、インターフェース | このモデルの型カラムとキーカラムが参照するモデル。複数の型のいずれかになり得る |
| `model:"morph_one,name=imageable"` | `*Image` | 型列とキー列がこのモデルを参照するモデル |
| `model:"morph_many,name=commentable"` | `[]Comment` | 型とキーのカラムがこのモデルを参照するモデル |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | ポリモーフィックな中間テーブルがこのモデルに関連付けるモデル |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | ポリモーフィックな中間テーブルがこのモデルに関連付ける、単一の型のモデル群 |
| `model:"has_one_through,through=car.owner"` | `*Owner` | 整備士の車の所有者など、別のリレーションを介して到達するモデル |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | プロジェクトの環境のデプロイなど、別のリレーションを介してたどり着くモデル |

<!-- The `morph` kinds are [polymorphic relationships](#polymorphic-relationships), which refer to more than one kind of model, such as a comment on either a post or a video. -->
`morph` の種類は [polymorphic relationships](#polymorphic-relationships) で、投稿または動画へのコメントのように、複数の種類のモデルを参照します。

<!-- A relationship's name is its field's name in snake case, as a column's name is, so `Comments` is `comments` and `BlogPosts` is `blog_posts`. You pass that name to `With`, `Has`, and the other methods on this page. If you misspell a relationship's name, Laravel panics and lists the relationships the model does have: -->
リレーション名は、カラム名と同様にフィールド名をスネークケースにしたものなので、`Comments` は `comments` に、`BlogPosts` は `blog_posts` になります。この名前を `With`、`Has`、およびこのページのほかのメソッドに渡します。リレーション名のスペルを間違えると、Laravel はパニックを起こし、そのモデルに実際に存在するリレーションを一覧表示します。

```text
model: Post has no relationship "coments": its relationships are user, comments
```

<!-- A nil pointer or a nil slice means that the relationship wasn't loaded. Once a `has_many` or `belongs_to_many` relationship is loaded, its field holds a slice that isn't nil, even when there are no related models. A loaded `belongs_to` or `has_one` relationship with no related model stays nil. -->
nil ポインタまたは nil スライスは、リレーションがロードされていないことを意味します。`has_many` または `belongs_to_many` リレーションがロードされると、関連するモデルが存在しない場合でも、そのフィールドには nil ではないスライスが格納されます。ロード済みの `belongs_to` または `has_one` リレーションに関連するモデルが存在しない場合、そのフィールドは nil のままです。

<!-- Relationships follow Laravel's naming conventions for keys and tables. If your columns have other names, you may name them in the tag after the kind and a comma, as in `model:"belongs_to,foreign_key=author_id"`. -->
リレーションは、キーとテーブルに関する Laravel の命名規則に従います。カラムに別の名前が付いている場合は、`model:"belongs_to,foreign_key=author_id"` のように、タグ内の種類とカンマの後にその名前を指定できます。

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `belongs_to` relationship reads a foreign key column on this model that holds the related model's ID. By default, the foreign key is the relationship's name followed by `_id`, so `User` reads `user_id`. If the column is nullable, such as a post's `editor_id`, make the key field a pointer. A post without an editor then loads a nil `Editor`: -->
`belongs_to` リレーションは、このモデル上にある、関連モデルの ID を保持する外部キーカラムを読み取ります。デフォルトでは、外部キーはリレーション名に `_id` を付けたものなので、`User` は `user_id` を読み取ります。投稿の `editor_id` のように、カラムが NULL を許容する場合は、キーフィールドをポインタにします。すると、編集者のいない投稿では、`Editor` が nil としてロードされます。

```go
type Post struct {
	ID       int64  `json:"id"`
	UserID   int64  `json:"user_id"`
	EditorID *int64 `json:"editor_id"`

	User   *User `json:"user,omitzero" model:"belongs_to"`
	Editor *User `json:"editor,omitzero" model:"belongs_to"`
}
```

<!-- If your columns don't follow the convention, name them in the tag. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. For example, this `Author` relationship reads the post's `author_email` column, which holds a user's `email` instead of their ID: -->
カラムが命名規則に従っていない場合は、タグ内でその名前を指定します。`foreign_key` はこのモデルのカラムで、`owner_key` はそれと照合する関連モデルのカラムです。たとえば、この `Author` リレーションは投稿の `author_email` カラムを読み取ります。このカラムは、ユーザーの ID の代わりに `email` を保持しています。

```go
Author *User `json:"author,omitzero" model:"belongs_to,foreign_key=author_email,owner_key=email"`
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `has_many` relationship is the other side of a `belongs_to`. For example, a user has many posts, and each post's `user_id` column holds the user's ID. By default, Laravel expects the foreign key on the related table to be this model's type name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the `User` model in your application its posts, add a field: -->
`has_many` リレーションは、`belongs_to` の反対側にあたります。たとえば、ユーザーには複数の投稿があり、各投稿の `user_id` カラムはそのユーザーの ID を保持します。デフォルトでは、Laravel は関連テーブルの外部キーが、このモデルの型名をスネークケースにして `_id` を付けたものと想定します。たとえば、`User` では `user_id`、`BlogPost` では `blog_post_id` です。アプリケーションの `User` モデルにその投稿を持たせるには、フィールドを追加します。

```go
// models/user.go
type User struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	// Other fields...

	Posts []Post `json:"posts,omitzero" model:"has_many"`
}
```

<!-- A `has_one` relationship follows the same convention as `has_many` when each user has at most one related row, such as a `Profile` with a `user_id` column. Its field is a pointer, which stays nil when the user has no profile: -->
`has_one` リレーションは、`user_id` カラムを持つ `Profile` のように、各ユーザーに関連する行が最大 1 行の場合に、`has_many` と同じ規則に従います。そのフィールドはポインタで、ユーザーにプロフィールがない場合は nil のままです。

```go
Profile *Profile `json:"profile,omitzero" model:"has_one"`
```

<!-- If the related model's column has another name, or holds something other than this model's ID, name the columns with `foreign_key` and `local_key`. For example, this relationship holds the posts whose `author_email` column matches the user's `email`: -->
関連モデルのカラムが別の名前である場合や、このモデルのID以外の値を保持する場合は、`foreign_key`と`local_key`でカラムを指定します。たとえば、このリレーションシップは、`author_email`カラムがユーザーの`email`と一致する投稿を保持します:

```go
AuthoredPosts []Post `json:"authored_posts,omitzero" model:"has_many,foreign_key=author_email,local_key=email"`
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. For example, a post may have many tags, and each tag may be on many posts. A `belongs_to_many` relationship links two models like these through a join table, where each row holds the key of one post and the key of one tag. Declare the relationship on both models: -->
リレーションシップには双方向のものもあります。たとえば、1つの投稿に複数のタグが付いていることがあり、各タグも複数の投稿に付いていることがあります。`belongs_to_many`リレーションシップは、このような2つのモデルを結合テーブルを介して関連付けます。このテーブルの各行は、1つの投稿のキーと1つのタグのキーを保持します。両方のモデルでリレーションシップを宣言します:

```go
// models/post.go
type Post struct {
	ID int64 `json:"id"`
	// ...

	Tags []Tag `json:"tags,omitzero" model:"belongs_to_many"`
}
```

```go
// models/tag.go
type Tag struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`

	Posts []Post `json:"posts,omitzero" model:"belongs_to_many"`
}
```

<!-- By default, Laravel expects these names for the join table and its columns: -->
デフォルトでは、Laravelは結合テーブルとそのカラムに次の名前を想定しています:

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' type names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's type name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's type name in snake case, followed by `_id` | `tag_id` |
-->
| オプション | デフォルト | `Post` と `Tag` の場合 |
| --- | --- | --- |
| `table` | 両モデルの型名をスネークケースにし、アルファベット順に並べ、`_`で結合したもの | `post_tag` |
| `parent_column` | このモデルの型名をスネークケースにし、その後に `_id` を付けたもの | `post_id` |
| `related_column` | 関連モデルの型名をスネークケースにし、その後に `_id` を付けたもの | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index so that a post can't get the same tag twice: -->
[migration](migrations.md)で中間テーブルを作成します。投稿に同じタグが2回付かないように、2つのキーカラムにユニークインデックスを設定します。

```go
// database/migrations/2026_11_10_130000_create_post_tag_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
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
中間テーブルやそのカラムの名前が異なる場合は、タグでオプションを指定します。例えば、このリレーションは、ユーザーのカラムが`member_id`である`role_user`テーブルからユーザーのロールを読み取ります。

```go
Roles []Role `json:"roles,omitzero" model:"belongs_to_many,table=role_user,parent_column=member_id,related_column=role_id"`
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them. For example, a user may have placed many orders, while their account page shows only the latest one. Declare a `has_one` field with the `of_many` option next to the `has_many` field: -->
モデルに多数の関連モデルがあっても、そのうち1つだけが必要になることがよくあります。例えば、ユーザーが多数の注文を行っていても、アカウントページには最新の注文だけを表示する場合があります。`has_many`フィールドの隣に、`of_many`オプションを指定した`has_one`フィールドを宣言します。

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Orders      []Order `json:"orders,omitzero" model:"has_many"`
	LatestOrder *Order  `json:"latest_order,omitzero" model:"has_one,of_many=latest"`
}
```

<!-- `LatestOrder` holds the order with the largest ID, and `of_many=oldest` would pick the order with the smallest ID. To pick by another column, name the column after `max:` or `min:`. These relationships pick the most recently placed order and the most expensive order: -->
`LatestOrder`はIDが最大の注文を保持し、`of_many=oldest`はIDが最小の注文を選択します。別のカラムで選択するには、`max:`または`min:`の後にカラム名を指定します。これらのリレーションは、最も最近行われた注文と最も高額な注文を選択します。

```go
LatestOrder  *Order `json:"latest_order,omitzero" model:"has_one,of_many=max:placed_at"`
LargestOrder *Order `json:"largest_order,omitzero" model:"has_one,of_many=max:price"`
```

<!-- If two orders share the largest price, Laravel picks the order with the larger ID, and `min:` picks the order with the smaller ID. An order whose column is NULL is never picked. `morph_one` and [`has_one_through`](#has-many-through) relationships accept `of_many` too. -->
2つの注文が同じ最高価格を持つ場合、LaravelはIDが大きい方の注文を選択し、`min:`はIDが小さい方の注文を選択します。カラムがNULLの注文は選択されません。`morph_one`および[`has_one_through`](#has-many-through)リレーションでも`of_many`を指定できます。

<!-- A `has_one` relationship with `of_many` works like any other `has_one` relationship. You may load it with `With`, count it, query it with `model.Related`, and filter by it with `WhereHas`. A condition applies to the order that the relationship picked. For example, this query finds the users whose latest order is still pending, not the users who have any pending order: -->
`of_many`を指定した`has_one`リレーションは、他の`has_one`リレーションと同様に動作します。`With`で読み込み、件数を数え、`model.Related`でクエリを実行し、`WhereHas`で絞り込むことができます。条件は、リレーションが選択した注文に適用されます。例えば、このクエリは、保留中の注文があるユーザーではなく、最新の注文がまだ保留中であるユーザーを検索します。

```go
waiting, err := model.Query[models.User]().
	WhereHas("latest_order", func(q *model.Builder[models.Order]) *model.Builder[models.Order] {
		return q.Where("status", "=", "pending")
	}).
	With("latest_order").
	Get(r)
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after Laravel picks the order, so `WithQuery("latest_order", ...)` loads each user's latest order only when that order meets the clauses. If you want the latest order among the orders that meet a condition, such as the latest paid order, give the relationship a [`scope`](#filtered-relationships). Laravel applies the scope before it picks the order. -->
[Constrained eager loads](#constraining-eager-loads)もLaravelが注文を選択した後に適用されるため、`WithQuery("latest_order", ...)`は各ユーザーの最新の注文がその句の条件を満たす場合にのみ、その注文を読み込みます。支払い済みの最新の注文など、条件を満たす注文の中から最新の注文を取得したい場合は、リレーションに[`scope`](#filtered-relationships)を指定します。Laravelは注文を選択する前にスコープを適用します。

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a relationship that holds only some of the related rows. For example, a user's profile page may list only their published posts, and the admin page may need only the roles a user administers. Write a method on the related model that adds the conditions, shaped like a [scope](models.md#scopes), and name the method in the relationship's `scope` option: -->
関連する行の一部だけを保持するリレーションが必要になる場合があります。例えば、ユーザーのプロフィールページには公開済みの投稿だけを表示し、管理ページではユーザーが管理するロールだけが必要になることがあります。関連モデルに、[scope](models.md#scopes)の形式で条件を追加するメソッドを作成し、リレーションの`scope`オプションにそのメソッド名を指定します。

```go
// models/post.go
func (Post) Published(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereNotNull("published_at")
}
```

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Posts          []Post `json:"posts,omitzero" model:"has_many"`
	PublishedPosts []Post `json:"published_posts,omitzero" model:"has_many,scope=Published"`
}
```

<!-- `PublishedPosts` works like any other `has_many` relationship, but it reads only published posts. The same goes for `model.Related`, `With`, `WithCount`, `Has`, `WhereHas`, `DoesntHave`, and the [aggregates](#sums-extremes-averages-and-existence). For example, this query lists the users who have published a post and loads their published posts: -->
`PublishedPosts`はほかの`has_many`リレーションと同じように動作しますが、公開済みの投稿だけを読み込みます。`model.Related`、`With`、`WithCount`、`Has`、`WhereHas`、`DoesntHave`、および[aggregates](#sums-extremes-averages-and-existence)も同様です。たとえば、次のクエリは投稿を公開したユーザーを一覧で取得し、そのユーザーの公開済みの投稿を読み込みます。

```go
authors, err := model.Query[models.User]().Has("published_posts").With("published_posts").Get(r)
```

<!-- Every kind of relationship except `morph_to` accepts `scope`. If the tag names a method that doesn't exist, or a method that doesn't take and return the related model's builder, Laravel panics the first time you use the relationship and names the method it expects. -->
`morph_to`を除くすべての種類のリレーションで`scope`を指定できます。タグで指定されたメソッドが存在しない場合、またはそのメソッドが関連モデルのビルダーを受け取って返すものでない場合、Laravelはそのリレーションを初めて使用したときにパニックを起こし、期待するメソッド名を示します。

<!-- A `belongs_to_many` scope may also filter by the columns of the join table. For example, this scope keeps the roles whose `role_user` row holds the level `admin`: -->
`belongs_to_many`のスコープでは、結合テーブルのカラムによる絞り込みもできます。たとえば、このスコープは`role_user`の行のレベルが`admin`であるロールを残します。

```go
// models/role.go
func (Role) Administered(q *model.Builder[Role]) *model.Builder[Role] {
	return q.Where("role_user.level", "=", "admin")
}
```

```go
AdminRoles []Role `json:"admin_roles,omitzero" model:"belongs_to_many,table=role_user,scope=Administered"`
```

<!-- When you [sync join rows](#attaching-and-syncing-join-rows) through a filtered `belongs_to_many` relationship, `model.Detach`, `Sync`, `Toggle`, and `UpdateJoinRow` change only the join rows of the roles that the scope keeps. So `model.Sync(r, &user, "admin_roles", form.RoleIDs)` leaves the user's other roles alone. -->
絞り込み付きの`belongs_to_many`リレーションを通じて[sync join rows](#attaching-and-syncing-join-rows)を行う場合、`model.Detach`、`Sync`、`Toggle`、および`UpdateJoinRow`は、スコープによって残されたロールの結合行だけを変更します。そのため、`model.Sync(r, &user, "admin_roles", form.RoleIDs)`はユーザーのほかのロールを変更しません。

<!-- A write through a filtered relationship doesn't set the columns that its scope checks, so you need to set those columns yourself. For example, `model.CreateRelated(r, &user, "published_posts", &post)` creates a draft unless you set the post's `PublishedAt`. Likewise, `model.Attach(r, &user, "admin_roles", role.ID)` inserts a join row whose `level` is the column's default. To grant the role as an admin, pass the level with `model.AttachWith`: -->
絞り込み付きのリレーションを通じた書き込みでは、そのスコープがチェックするカラムは設定されないため、それらのカラムを自分で設定する必要があります。たとえば、`model.CreateRelated(r, &user, "published_posts", &post)`は、投稿の`PublishedAt`を設定しない限り下書きを作成します。同様に、`model.Attach(r, &user, "admin_roles", role.ID)`は`level`がそのカラムのデフォルト値である結合行を挿入します。管理者としてロールを付与するには、`model.AttachWith`でレベルを渡します。

```go
err := model.AttachWith(r, &user, "admin_roles", map[int64]db.Values{
	role.ID: {"level": "admin"},
})
```

<!-- The scope applies wherever you use the relationship. For example, `model:"has_one,of_many=latest,scope=Published"` holds the latest published post, and a [through relationship](#has-many-through) such as `model:"has_many_through,through=published_posts.comments"` reads only the comments on published posts. -->
スコープは、そのリレーションを使用するすべての箇所で適用されます。たとえば、`model:"has_one,of_many=latest,scope=Published"`には最新の公開済みの投稿が格納され、`model:"has_many_through,through=published_posts.comments"`のような[through relationship](#has-many-through)は公開済みの投稿に対するコメントだけを読み込みます。

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. For example, a project may have many environments, and each environment may have many deployments. The `deployments` table has no column that refers to a project, but a project's deployments are the deployments of its environments. Declare a `has_many_through` relationship that goes through the project's environments: -->
throughリレーションは、中間モデルを通じて離れた行にアクセスします。たとえば、プロジェクトには複数の環境があり、各環境には複数のデプロイがある場合があります。`deployments`テーブルにはプロジェクトを参照するカラムがありませんが、プロジェクトのデプロイは、そのプロジェクトの各環境のデプロイです。プロジェクトの環境を経由する`has_many_through`リレーションを宣言します。

```go
// models/project.go
type Project struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`

	Environments []Environment `json:"environments,omitzero" model:"has_many"`
	Deployments  []Deployment  `json:"deployments,omitzero" model:"has_many_through,through=environments.deployments"`
}
```

```go
// models/environment.go
type Environment struct {
	ID        int64  `json:"id"`
	ProjectID int64  `json:"project_id"`
	Name      string `json:"name"`

	Deployments []Deployment `json:"deployments,omitzero" model:"has_many"`
}
```

<!-- The `through` option names two relationships joined by a dot. The first is this model's relationship to the intermediate model, and the second is the intermediate model's relationship to the related model. Each may be a `has_one`, `has_many`, `morph_one`, or `morph_many` relationship without `of_many`. Laravel takes the keys and columns from those two relationships, so a through relationship has no key or column options. It does accept [`scope`](#filtered-relationships), and `has_one_through` accepts [`of_many`](#has-one-of-many). -->
`through`オプションには、ドットでつないだ2つのリレーション名を指定します。1つ目はこのモデルから中間モデルへのリレーションで、2つ目は中間モデルから関連モデルへのリレーションです。それぞれ、`of_many`を指定していない`has_one`、`has_many`、`morph_one`、または`morph_many`リレーションを使用できます。Laravelはこれら2つのリレーションからキーとカラムを取得するため、throughリレーションにはキーやカラムのオプションがありません。[`scope`](#filtered-relationships)は指定でき、`has_one_through`には[`of_many`](#has-one-of-many)を指定できます。

<!-- A `has_one_through` relationship follows the same pattern when there's at most one related row. For example, a mechanic has one car and a car has one owner, so a mechanic's `CarOwner` goes through the mechanic's `car` relationship. To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, put `of_many` on the through relationship itself: -->
関連する行が最大1行の場合、`has_one_through`リレーションも同じパターンに従います。たとえば、整備士が1台の車を持ち、車に1人の所有者がいる場合、整備士の`CarOwner`は整備士の`car`リレーションを経由します。いずれかの環境におけるプロジェクトの最新デプロイのように、中間モデルを経由して複数の行から1行を選ぶには、throughリレーション自体に`of_many`を指定します:

```go
CarOwner         *Owner      `json:"car_owner,omitzero" model:"has_one_through,through=car.owner"`
LatestDeployment *Deployment `json:"latest_deployment,omitzero" model:"has_one_through,through=environments.deployments,of_many=latest"`
```

<!-- You may use a through relationship with `With`, `WithCount`, `Has`, `WhereHas`, and `model.Related`, as you would a `has_many` or `has_one` relationship. Its query joins the intermediate table, so you may also filter by that table's columns. For example, this query reads only the project's production deployments: -->
throughリレーションは、`has_many`や`has_one`リレーションと同様に、`With`、`WithCount`、`Has`、`WhereHas`、`model.Related`で使用できます。そのクエリは中間テーブルを結合するため、そのテーブルのカラムでも絞り込めます。たとえば、このクエリはプロジェクトの本番環境のデプロイのみを読み取ります:

```go
deployments, err := model.Related[models.Deployment](&project, "deployments").
	Where("environments.name", "=", "production").
	Get(r)
```

<!-- A through relationship is read-only, because Laravel can't tell which environment a new deployment should belong to. Create the deployment through its environment instead, as in `model.CreateRelated(r, &environment, "deployments", &deployment)`. If you call `model.CreateRelated` through the project's `deployments` relationship, Laravel panics and points you to `Environment`'s `deployments` relationship. -->
throughリレーションは読み取り専用です。これは、新しいデプロイがどの環境に属するべきかをLaravelが判断できないためです。代わりに、`model.CreateRelated(r, &environment, "deployments", &deployment)`のように、その環境を通じてデプロイを作成してください。プロジェクトの`deployments`リレーションを通じて`model.CreateRelated`を呼び出すと、Laravelはパニックを起こし、`Environment`の`deployments`リレーションを案内します。

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Eager loading keeps the number of queries small when you list models with their related models. For example, a page might list 25 posts with each author's name. If you found each post's author in a loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs only two queries. Pass the relationship's name to `With`, and Laravel loads the relationship into every model the query returns: -->
Eager loadingは、モデルを関連モデルとともに一覧表示するときに、クエリ数を少なく抑えます。たとえば、あるページで25件の投稿を各著者の名前とともに一覧表示するとします。ループ内で各投稿の著者を検索すると、投稿用に1回、各著者用に1回ずつ、合計26回のクエリを実行することになります。Eager loadingなら、クエリは2回だけで済みます。リレーション名を`With`に渡すと、Laravelはクエリが返すすべてのモデルにリレーションを読み込みます:

```go
posts, err := model.Query[models.Post]().With("user").Latest("created_at").Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "by", post.User.Name)
}
```

<!-- The query for the posts runs first. Then one more query loads the authors of all those posts, and Laravel puts each author in its post's `User` field. To load several relationships, name each one, as in `With("user", "comments", "tags")`. Each relationship runs one query, however many posts there are. -->
まず、投稿を取得するクエリが実行されます。次に、もう1回のクエリでそれらすべての投稿の著者を読み込み、Laravelが各著者を対応する投稿の`User`フィールドに格納します。複数のリレーションを読み込むには、`With("user", "comments", "tags")`のようにそれぞれの名前を指定します。投稿が何件あっても、各リレーションにつき1回のクエリが実行されます。

<!-- `With` works with every method that reads models, including `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, and the [paginators](pagination.md). -->
`With`は、`Get`、`First`、`Find`、`Sole`、`ChunkByID`、`LazyByID`、[paginators](pagination.md)を含め、モデルを読み取るすべてのメソッドで使用できます。

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- Sometimes you need the relationships of the related models too, such as the author of each comment on a post. To load them, join the relationship names with a dot. This query loads each post's author, each post's comments, and each comment's author: -->
投稿に付いた各コメントの著者など、関連モデルのリレーションも必要になる場合があります。それらを読み込むには、リレーション名をドットでつなぎます。このクエリは、各投稿の著者、各投稿のコメント、各コメントの著者を読み込みます:

```go
posts, err := model.Query[models.Post]().With("user", "comments.user").Get(r)
```

<!-- Each level runs one query, so this example runs four queries: the posts, their authors, their comments, and the comments' authors. -->
各階層で1回のクエリが実行されるため、この例では、投稿、その著者、そのコメント、コメントの著者を取得する4回のクエリが実行されます。

<a name="constraining-eager-loads"></a>
<!-- ### Constraining eager loads -->
### Constraining eager loads

<!-- Sometimes you don't need every related model. For example, a list of authors might show only each author's three newest posts. To load only some related models, use `WithQuery`. It takes the relationship's name and a function that receives a builder for the related model and adds clauses to the query that loads them. This query loads each user's three newest posts and those posts' comments: -->
関連モデルをすべて必要とするとは限りません。たとえば、著者の一覧では、各著者の最新の投稿を3件だけ表示することがあります。関連モデルの一部だけを読み込むには、`WithQuery`を使用します。これは、リレーション名と、関連モデルのビルダーを受け取って読み込み用クエリに句を追加する関数を引数に取ります。次のクエリは、各ユーザーの最新の投稿3件と、それらの投稿のコメントを読み込みます。

```go
users, err := model.Query[models.User]().
	WithQuery("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.With("comments").Latest("created_at").Limit(3)
	}).
	Get(r)
```

<!-- A `Limit` or `Offset` applies to each user's posts, not to all the posts together, so every user gets three posts of their own. When you limit a load, also give it an order so that you choose which posts each user gets. -->
`Limit`や`Offset`は、すべての投稿をまとめたものではなく、各ユーザーの投稿に適用されるため、どのユーザーも自分の投稿を3件取得します。読み込み件数を制限する場合は、各ユーザーがどの投稿を取得するかを選べるように、並び順も指定してください。

<!-- If you pass a dotted name, the clauses apply only to the last relationship, and Laravel loads the relationships before it in full. For example, `WithQuery("posts.comments", ...)` loads every post of each user, but only the comments that match the clauses. -->
ドット区切りの名前を渡すと、句は最後のリレーションにのみ適用され、Laravelはそれより前のリレーションをすべて読み込みます。たとえば、`WithQuery("posts.comments", ...)`は各ユーザーのすべての投稿を読み込みますが、コメントは句に一致するものだけを読み込みます。

<a name="counting-related-models"></a>
<!-- ### Counting related models -->
### Counting related models

<!-- Sometimes you need to know how many related models there are without loading them. For example, a list of posts might show how many comments each post has. Give the model a field named for the relationship followed by `Count`, and tag the field `model:"count"`: -->
関連モデルを読み込まずに、その件数を知りたい場合があります。たとえば、投稿の一覧では、各投稿のコメント数を表示することがあります。モデルに、リレーション名の末尾に`Count`を付けた名前のフィールドを追加し、そのフィールドに`model:"count"`タグを付けてください。

```go
type Post struct {
	// ...

	Comments      []Comment `json:"comments,omitzero" model:"has_many"`
	CommentsCount int       `json:"comments_count" model:"count"`
}
```

<!-- Then pass the relationship to `WithCount`, and Laravel sets each post's `CommentsCount` field: -->
次に、リレーションを`WithCount`に渡すと、Laravelが各投稿の`CommentsCount`フィールドを設定します。

```go
posts, err := model.Query[models.Post]().WithCount("comments").Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "has", post.CommentsCount, "comments")
}
```

<!-- If you only want to count some of the comments, use `WithCountQuery`. Like `WithQuery`, it takes a function that adds clauses to the related model's query. This query counts each post's approved comments: -->
コメントの一部だけを数えたい場合は、`WithCountQuery`を使用します。`WithQuery`と同様に、関連モデルのクエリに句を追加する関数を引数に取ります。次のクエリは、各投稿の承認済みコメントを数えます。

```go
posts, err := model.Query[models.Post]().
	WithCountQuery("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.Where("approved", "=", true)
	}).
	Get(r)
```

<!-- If a page should leave out a count that the query didn't load, declare the count field as an `*int` and tag it `json:"comments_count,omitzero"`. The field stays nil until a query counts the comments. -->
クエリで読み込まれなかった件数をページで省略する必要がある場合は、件数フィールドを`*int`として宣言し、`json:"comments_count,omitzero"`タグを付けてください。クエリでコメントを数えるまで、このフィールドはnilのままです。

<a name="sums-extremes-averages-and-existence"></a>
<!-- ### Sums, extremes, averages, and existence -->
### Sums, extremes, averages, and existence

<!-- Besides counting related models, you may add up, average, or pick the largest or smallest value of a related model's column without loading the related models. For example, a list of authors might show each author's total votes across their posts and when they last published. Give the model a field for each value, and tag the field with the function, the relationship, and the related model's column: -->
関連モデルの件数を数えるだけでなく、関連モデルを読み込まずに、そのカラムの合計や平均を求めたり、最大値や最小値を取得したりできます。たとえば、著者の一覧では、各著者の全投稿の合計投票数と、最後に公開した日時を表示することがあります。モデルに各値のフィールドを追加し、そのフィールドに関数、リレーション、関連モデルのカラムを指定したタグを付けてください。

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Posts         []Post     `json:"posts,omitzero" model:"has_many"`
	PostsVotes    int64      `json:"posts_votes" model:"sum=posts.votes"`
	LastPublished *time.Time `json:"last_published" model:"max=posts.published_at"`
	HasPosts      bool       `json:"has_posts" model:"exists=posts"`
}
```

<!-- Then pass the relationship and the column to `WithSum`, `WithAvg`, `WithMin`, or `WithMax`. To check whether any related models exist, pass the relationship to `WithExists`: -->
次に、リレーションとカラムを `WithSum`、`WithAvg`、`WithMin`、または `WithMax` に渡します。関連モデルが存在するかどうかを確認するには、リレーションを `WithExists` に渡します:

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
	fmt.Println(user.Name, "has", user.PostsVotes, "votes")
}
```

<!-- Each function needs a field of a type that can hold its result. This table lists the field type for each tag, and the value that the field holds when the user has no posts: -->
各関数には、その結果を保持できる型のフィールドが必要です。この表は、各タグに対応するフィールドの型と、ユーザーに投稿がない場合にフィールドが保持する値を示しています:

<!--
| Tag | Field | Without related models |
| --- | --- | --- |
| `sum=posts.votes` | An integer or a float | 0 |
| `avg=posts.votes` | A float, usually `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | The column's type, usually a pointer to it | `nil`, or the zero value |
| `exists=posts` | `bool` | `false` |
-->
| タグ | フィールド | 関連モデルがない場合 |
| --- | --- | --- |
| `sum=posts.votes` | 整数または浮動小数点数 | 0 |
| `avg=posts.votes` | 浮動小数点数型、通常は `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | カラムの型（通常はその型へのポインタ） | `nil`、またはゼロ値 |
| `exists=posts` | `bool` | `false` |

<!-- Each aggregate runs one query, however many users there are. If the model has no field for an aggregate, Laravel panics and names the tag to add. To aggregate only some of the related rows, such as the votes on published posts, aggregate a [filtered relationship](#filtered-relationships), as in `sum=published_posts.votes`. -->
ユーザーの数にかかわらず、各集計は1つのクエリを実行します。モデルに集計用のフィールドがない場合、Laravel はパニックを起こし、追加すべきタグを示します。公開済みの投稿への投票数など、関連する行の一部だけを集計するには、`sum=published_posts.votes` のように [filtered relationship](#filtered-relationships) を集計します。

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- Sometimes you already have a model, such as a user from the route, and then need its relationships. Pass the model to `model.Load` with the relationship names, which may be dotted names like the names you pass to `With`: -->
ルートから取得したユーザーなど、すでにモデルがあり、後からそのリレーションシップが必要になることがあります。リレーションシップ名とともにモデルを `model.Load` に渡します。リレーションシップ名には、`With` に渡す名前と同様にドット区切りの名前を指定できます。

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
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
モデルのスライスにリレーションシップを読み込むには、`model.LoadMany` を使用します。`With` と同様に、スライスに含まれるモデルの数にかかわらず、リレーションシップごとに1つのクエリを実行します。

```go
err := model.LoadMany(r, users, "posts")
```

<!-- `Load` and `LoadMany` run their queries every time and replace whatever the relationship fields already hold. If some of your models may already hold a relationship, use `model.LoadMissing` or `model.LoadManyMissing` instead. For example, a helper might prepare a feed of posts with their authors, while some of its callers already loaded the authors with `With`. `LoadManyMissing` loads authors only into the posts whose `User` field is nil, and runs no query when every post already holds its author: -->
`Load` と `LoadMany` は毎回クエリを実行し、リレーションシップフィールドにすでに格納されている内容を置き換えます。一部のモデルにすでにリレーションシップが格納されている可能性がある場合は、代わりに `model.LoadMissing` または `model.LoadManyMissing` を使用します。たとえば、投稿とその著者を含むフィードを準備するヘルパーがあり、その呼び出し元の一部がすでに `With` で著者を読み込んでいる場合があります。`LoadManyMissing` は、`User` フィールドが nil の投稿にのみ著者を読み込み、すべての投稿にすでに著者が格納されている場合はクエリを実行しません。

```go
func withAuthors(ctx context.Context, posts []models.Post) error {
	return model.LoadManyMissing(ctx, posts, "user")
}
```

<!-- Because a loaded `belongs_to` or `has_one` relationship with no related model stays nil, `LoadMissing` and `LoadManyMissing` query for that relationship again. -->
関連モデルが存在しない `belongs_to` または `has_one` リレーションシップは、読み込み後も nil のままなので、`LoadMissing` と `LoadManyMissing` はそのリレーションシップを再度クエリします。

<!-- You may also count related models or [aggregate their columns](#sums-extremes-averages-and-existence) for a model you already have. `model.LoadCount` sets the model's count field as `WithCount` does in a query, and `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, and `LoadExists` set the aggregate fields. For example, this handler shows a user from the route with their `PostsCount` and the total votes on their posts: -->
すでにあるモデルについて、関連モデルを数えたり、[aggregate their columns](#sums-extremes-averages-and-existence)したりすることもできます。`model.LoadCount` は、クエリ内の `WithCount` と同様にモデルのカウントフィールドを設定し、`model.LoadSum`、`LoadAvg`、`LoadMin`、`LoadMax`、`LoadExists` は集計フィールドを設定します。たとえば、このハンドラーは、ルートから取得したユーザーを、その `PostsCount` と投稿への投票数の合計とともに表示します。

```go
func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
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
これらの関数は、一度に1つのモデルに読み込みます。多数のモデルを読み取る場合は、代わりに `WithCount` やその他の集計をクエリに追加して、1つのクエリですべてのモデルの関連モデルを数えられるようにします。

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Sometimes you want one model's related models with clauses of their own. For example, a post's page might show only its ten newest approved comments. `model.Related` starts a query of one model's related models. Its type argument is the related model, and it takes a pointer to the model and the relationship's name: -->
あるモデルの関連モデルを、それらに固有の句を指定して取得したい場合があります。たとえば、投稿のページで、承認済みのコメントのうち最新の10件だけを表示する場合です。`model.Related` は、1つのモデルの関連モデルを取得するクエリを開始します。型引数は関連モデルで、引数としてモデルへのポインターとリレーションシップ名を受け取ります。

```go
post, err := model.FromRoute[models.Post](r, "post")
if err != nil {
	return web.Fail(err)
}

comments, err := model.Related[models.Comment](&post, "comments").
	Where("approved", "=", true).
	Latest("id").
	Limit(10).
	Get(r)
```

<!-- The query is a [model query](models.md#retrieving-models) that already keeps only this post's comments, so you may use every clause and read method on it, including `Count`, `Pluck`, and `With`. For example, this query counts the post's approved comments: -->
このクエリは、この投稿のコメントだけを対象とする[model query](models.md#retrieving-models)なので、`Count`、`Pluck`、`With`を含むすべての句と読み取りメソッドを使用できます。たとえば、次のクエリは、この投稿の承認済みコメントを数えます:

```go
approved, err := model.Related[models.Comment](&post, "comments").Where("approved", "=", true).Count(r)
```

<!-- `Related` works with every kind of relationship except `morph_to`. For example, `model.Related[models.Tag](&post, "tags")` queries the post's tags through the join table, and `model.Related[models.User](&post, "user").First(r)` reads the post's author. -->
`Related`は、`morph_to`を除くすべての種類のリレーションシップで使用できます。たとえば、`model.Related[models.Tag](&post, "tags")`は中間テーブルを介して投稿のタグをクエリし、`model.Related[models.User](&post, "user").First(r)`は投稿の作成者を読み取ります。

<!-- Laravel joins your conditions to the condition that keeps this post's comments with `and`. A condition that you add with `OrWhere` would be joined with `or` instead, and would match other posts' comments too. To combine conditions with `or`, put them in a `WhereGroup`. For example, this query reads the post's approved comments and the signed-in user's own comments on the post: -->
Laravelは、この投稿のコメントに絞り込む条件に、指定した条件を`and`で結合します。`OrWhere`で追加した条件は、代わりに`or`で結合され、ほかの投稿のコメントにも一致します。条件を`or`で組み合わせるには、`WhereGroup`内に配置します。たとえば、次のクエリは、この投稿の承認済みコメントと、ログイン中のユーザー自身がこの投稿に書いたコメントを読み取ります:

```go
viewer := r.User[models.User]()

comments, err := model.Related[models.Comment](&post, "comments").
	WhereGroup(func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.Where("approved", "=", true).OrWhere("user_id", "=", viewer.ID)
	}).
	Get(r)
```

<a name="filtering-by-related-models"></a>
<!-- ## Filtering by related models -->
## Filtering by related models

<!-- Sometimes you want only the models that have related models. For example, an authors page might list only the users who have written a post. Pass the relationship to `Has`. To find the users who haven't written a post, use `DoesntHave`: -->
関連モデルを持つモデルだけが必要な場合があります。たとえば、投稿者ページでは、投稿を書いたことがあるユーザーだけを一覧表示することがあります。`Has`にリレーションシップを渡します。投稿を書いたことがないユーザーを検索するには、`DoesntHave`を使用します:

```go
authors, err := model.Query[models.User]().Has("posts").Get(r)
lurkers, err := model.Query[models.User]().DoesntHave("posts").Get(r)
```

<!-- To keep the models whose related models match conditions, use `WhereHas`. Like `WithQuery`, it takes a function that adds clauses to the related model's query. This query finds the users who have written a popular post: -->
関連モデルが条件に一致するモデルに絞り込むには、`WhereHas`を使用します。`WithQuery`と同様に、関連モデルのクエリに句を追加する関数を受け取ります。次のクエリは、人気のある投稿を書いたユーザーを検索します:

```go
popular, err := model.Query[models.User]().
	WhereHas("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 100)
	}).
	Get(r)
```

<!-- `WhereDoesntHave` is the opposite of `WhereHas`. This table lists what each method keeps when you filter users by their posts: -->
`WhereDoesntHave`は`WhereHas`の逆です。次の表は、投稿に基づいてユーザーを絞り込む際に、各メソッドがどのようなユーザーを残すかを示しています:

<!--
| Method | Keeps the models that have |
| --- | --- |
| `Has("posts")` | At least one post |
| `WhereHas("posts", query)` | At least one post that `query` matches |
| `DoesntHave("posts")` | No posts |
| `WhereDoesntHave("posts", query)` | No post that `query` matches, which includes having no posts |
-->
| メソッド | 次の条件を満たすモデルを保持 |
| --- | --- |
| `Has("posts")` | 1件以上の投稿 |
| `WhereHas("posts", query)` | `query` に一致する投稿が少なくとも1件 |
| `DoesntHave("posts")` | 投稿がない |
| `WhereDoesntHave("posts", query)` | `query` に一致する投稿がない（投稿がまったくない場合も含む） |

<!-- A dotted name looks through each relationship in turn. For example, `Has("posts.comments")` keeps the users who have a post with at least one comment. -->
ドット区切りの名前は、各リレーションを順にたどります。たとえば、`Has("posts.comments")` は、コメントが少なくとも1件ある投稿を持つユーザーを残します。

<!-- Each of these methods joins its condition to the ones before it with `and`. To join it with `or` instead, use `OrHas`, `OrDoesntHave`, `OrWhereHas`, or `OrWhereDoesntHave`. For example, this query finds the users who have written a popular post or who have a `laravel.com` address: -->
これらの各メソッドは、その条件をそれ以前の条件に `and` で結合します。代わりに `or` で結合するには、`OrHas`、`OrDoesntHave`、`OrWhereHas`、または `OrWhereDoesntHave` を使います。たとえば、このクエリは、人気のある投稿を書いたユーザー、または `laravel.com` のアドレスを持つユーザーを検索します。

```go
users, err := model.Query[models.User]().
	WhereLike("email", "%@laravel.com", false).
	OrWhereHas("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 100)
	}).
	Get(r)
```

<a name="filtering-by-a-parent"></a>
<!-- ### Filtering by a parent you already have -->
### Filtering by a parent you already have

<!-- Sometimes you hold a parent model and want the models that belong to it, such as the posts of the user from the route, in a query that starts from the posts. Pass the `belongs_to` relationship and the parent to `WhereBelongsTo`, which compares the post's `user_id` with the user's ID, or with the column the relationship's `owner_key` names: -->
親モデルを保持していて、それに属するモデルを取得したい場合があります。たとえば、投稿を起点とするクエリで、ルートから取得したユーザーの投稿を取得する場合です。`WhereBelongsTo` に `belongs_to` リレーションと親を渡すと、投稿の `user_id` がユーザーの ID、またはリレーションの `owner_key` が指定するカラムと比較されます。

```go
posts, err := model.Query[models.Post]().WhereBelongsTo("user", &user).Latest("created_at").Get(r)
```

<!-- `OrWhereBelongsTo` joins the condition with `or`, such as for the posts of either of two users. When you only need one parent's models, `model.Related[models.Post](&user, "posts")` reads the same rows from the user's side. -->
`OrWhereBelongsTo` は、2人のユーザーのいずれかに属する投稿を取得する場合などに、条件を `or` で結合します。1つの親に属するモデルだけが必要な場合は、`model.Related[models.Post](&user, "posts")` がユーザー側から同じ行を読み取ります。

<a name="filtering-by-the-number-of-related-models"></a>
<!-- ### Filtering by the number of related models -->
### Filtering by the number of related models

<!-- Sometimes one related model isn't enough. For example, a leaderboard might list only the users who have written three posts or more. Pass `HasCount` the relationship, an operator, and a count, and Laravel compares each user's number of posts with the count: -->
関連モデルが1件だけでは不十分な場合もあります。たとえば、ランキングには投稿を3件以上書いたユーザーだけを表示することがあります。`HasCount` にリレーション、演算子、件数を渡すと、Laravel は各ユーザーの投稿数をその件数と比較します。

```go
prolific, err := model.Query[models.User]().HasCount("posts", ">=", 3).Get(r)
```

<!-- To count only some of the related models, use `WhereHasCount`, which also takes a function that adds clauses to the related model's query. This query finds the users who have at least three posts with more than 10 votes each: -->
関連モデルの一部だけを数えるには、`WhereHasCount` を使います。このメソッドは、関連モデルのクエリに句を追加する関数も受け取ります。このクエリは、それぞれの得票数が 10 を超える投稿を少なくとも3件持つユーザーを検索します。

```go
popular, err := model.Query[models.User]().
	WhereHasCount("posts", ">=", 3, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 10)
	}).
	Get(r)
```

<!-- The operator may be `=`, `<>`, `<`, `<=`, `>`, or `>=`. If zero meets the comparison, as in `HasCount("posts", "<", 3)`, the query also keeps the users who have no posts at all. -->
演算子には `=`、`<>`、`<`、`<=`、`>`、または `>=` を指定できます。`HasCount("posts", "<", 3)` のように、ゼロが比較条件を満たす場合、クエリは投稿がまったくないユーザーも残します。

<a name="creating-related-models"></a>
<!-- ## Creating related models -->
## Creating related models

<!-- When a reader comments on a post, the new comment's `post_id` column must hold the post's ID. Rather than set the ID yourself, you may create the comment through the post's `comments` relationship. Pass `model.CreateRelated` the post, the relationship's name, and the comment, and Laravel sets `post_id` before it creates the comment, as [`model.Create`](models.md#creating-models) would: -->
読者が投稿にコメントするとき、新しいコメントの `post_id` カラムには投稿の ID を格納する必要があります。ID を自分で設定する代わりに、投稿の `comments` リレーションを通じてコメントを作成できます。`model.CreateRelated` に投稿、リレーション名、コメントを渡すと、Laravel は [`model.Create`](models.md#creating-models) と同様に、コメントを作成する前に `post_id` を設定します。

```go
type StoreComment struct {
	Body string `json:"body"`
}

func (StoreComment) Rules() validation.Rules {
	return validation.Rules{
		"body": {rule.Required, rule.Max(2000)},
	}
}

func Store(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	var form StoreComment
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	comment := models.Comment{UserID: r.User[models.User]().ID, Body: form.Body}
	if err := model.CreateRelated(r, &post, "comments", &comment); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Afterward, `comment` holds its new ID and its `post_id`. If the relationship names its own keys, such as `foreign_key=author_email,local_key=email`, Laravel sets those columns instead. `model.CreateRelated` works through `has_one`, `has_many`, and `belongs_to_many` relationships. -->
その後、`comment`には新しいIDと`post_id`が格納されます。リレーションシップで`foreign_key=author_email,local_key=email`のように独自のキーを指定している場合、Laravelは代わりにそれらのカラムを設定します。`model.CreateRelated`は、`has_one`、`has_many`、`belongs_to_many`リレーションシップで使用できます。

<!-- A `belongs_to` relationship works the other way, because the foreign key is on the model you're writing. To set a post's author, pass the user to `model.Associate`. It sets the post's `user_id` to the user's ID and puts a copy of the user in the post's `User` field. Then create or save the post as usual: -->
`belongs_to`リレーションシップは、書き込み対象のモデルに外部キーがあるため、逆方向に機能します。投稿の作成者を設定するには、ユーザーを`model.Associate`に渡します。これにより、投稿の`user_id`がユーザーのIDに設定され、ユーザーのコピーが投稿の`User`フィールドに格納されます。その後、通常どおり投稿を作成または保存します:

```go
user := r.User[models.User]()

post := models.Post{Title: "Release notes"}
model.Associate(&post, "user", user)

if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- Through a `belongs_to_many` relationship, `model.CreateRelated` inserts the related model and the join row that links it in one transaction. For example, this code creates a tag and links it to the post. If inserting the join row fails, Laravel removes the new tag too: -->
`belongs_to_many`リレーションシップを通じて、`model.CreateRelated`は関連モデルと、そのモデルを関連付ける中間テーブルの行を1つのトランザクションで挿入します。たとえば、このコードはタグを作成して投稿に関連付けます。中間テーブルの行の挿入に失敗した場合、Laravelは新しいタグも削除します:

```go
tag := models.Tag{Name: "Go"}
if err := model.CreateRelated(r, &post, "tags", &tag); err != nil {
	return web.Fail(err)
}
```

<!-- To create several related models at once, pass a slice to `model.CreateManyRelated`. Like [`model.CreateMany`](models.md#creating-many-models), it creates every model in one transaction, so if one insert fails, Laravel creates none of them: -->
複数の関連モデルを一度に作成するには、`model.CreateManyRelated`にスライスを渡します。[`model.CreateMany`](models.md#creating-many-models)と同様に、すべてのモデルを1つのトランザクションで作成するため、1つでも挿入に失敗すると、Laravelはどのモデルも作成しません:

```go
tags := []models.Tag{{Name: "Go"}, {Name: "Laravel"}}
if err := model.CreateManyRelated(r, &post, "tags", tags); err != nil {
	return web.Fail(err)
}
```

<!-- As with `model.Create`, each model you create through a relationship runs its `Creating` [hook](models.md#hooks) and dispatches its `model.Created` [event](models.md#events). -->
`model.Create`と同様に、リレーションシップを通じて作成する各モデルは、自身の`Creating` [hook](models.md#hooks)を実行し、自身の`model.Created` [event](models.md#events)をディスパッチします。

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- A `belongs_to_many` relationship links models through join rows, and your application decides when to add or remove those rows. For example, a post's edit form may let the author pick its tags. When the author saves the form, pass the picked tag IDs to `model.Sync`, and Laravel links the post to exactly those tags: -->
`belongs_to_many`リレーションシップは、中間テーブルの行を通じてモデルを関連付け、それらの行をいつ追加または削除するかはアプリケーションが決定します。たとえば、投稿の編集フォームで作成者がタグを選択できるようにする場合があります。作成者がフォームを保存するときに、選択したタグのIDを`model.Sync`に渡すと、Laravelは投稿をそれらのタグだけに関連付けます:

```go
type PostTags struct {
	TagIDs []int64 `json:"tag_ids"`
}

func (PostTags) Rules() validation.Rules {
	return validation.Rules{
		"tag_ids":   {rule.Max(20)},
		"tag_ids.*": {rule.Exists("tags", "id")},
	}
}

func UpdateTags(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	var form PostTags
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `model.Sync` is one of four functions that write a relationship's join rows. Each function takes a context, a pointer to the model, the relationship's name, and the IDs of the related models. The IDs have the same Go type as the join table's key column: -->
`model.Sync`は、リレーションシップの中間テーブルの行を書き込む4つの関数の1つです。各関数は、コンテキスト、モデルへのポインタ、リレーションシップ名、関連モデルのIDを受け取ります。IDのGoの型は、中間テーブルのキーカラムと同じです:

<!--
| Function | What it does |
| --- | --- |
| `model.Attach(ctx, &post, "tags", ids...)` | Inserts a join row for each ID |
| `model.Detach(ctx, &post, "tags", ids...)` | Deletes the join rows of the IDs, and returns how many it deleted |
| `model.Sync(ctx, &post, "tags", ids)` | Links exactly `ids`. It attaches the IDs that aren't linked, and detaches the linked IDs that aren't in `ids`, in a transaction |
| `model.Toggle(ctx, &post, "tags", ids)` | Detaches the IDs in `ids` that are linked, and attaches the others, in a transaction |
-->
| 関数 | 動作 |
| --- | --- |
| `model.Attach(ctx, &post, "tags", ids...)` | 各 ID に対して中間テーブルに行を挿入します |
| `model.Detach(ctx, &post, "tags", ids...)` | 指定された ID の中間テーブルの行を削除し、削除した行数を返します |
| `model.Sync(ctx, &post, "tags", ids)` | `ids` のみを関連付けます。トランザクション内で、関連付けられていない ID を関連付け、関連付けられている ID のうち `ids` に含まれないものの関連付けを解除します |
| `model.Toggle(ctx, &post, "tags", ids)` | トランザクション内で、`ids` のうち関連付けられている ID の関連付けを解除し、それ以外の ID を関連付けます |

<!-- Sometimes a page adds or removes one tag at a time, such as a tag picker that saves each click. This handler adds one tag to a post, from a route such as `/posts/{post}/tags/{tag}`: -->
クリックするたびに保存するタグピッカーのように、ページでタグを1つずつ追加または削除することがあります。このハンドラーは、`/posts/{post}/tags/{tag}`のようなルートから、投稿にタグを1つ追加します:

```go
func AddTag(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	tag, err := model.FromRoute[models.Tag](r, "tag")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Attach(r, &post, "tags", tag.ID); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- A handler that removes the tag looks the same, but calls `model.Detach(r, &post, "tags", tag.ID)` instead. -->
タグを削除するハンドラーも同様ですが、代わりに`model.Detach(r, &post, "tags", tag.ID)`を呼び出します。

<!-- `Attach` inserts a join row even when the tag is already linked, and that insert fails on the join table's unique index. If some of the tags may already be linked, use `Sync` instead. To detach every tag, sync an empty list. -->
`Attach`は、タグがすでに関連付けられていても中間テーブルの行を挿入し、その挿入は中間テーブルの一意インデックスによって失敗します。一部のタグがすでに関連付けられている可能性がある場合は、代わりに`Sync`を使用してください。すべてのタグの関連付けを解除するには、空のリストを同期します。

<!-- `Sync` and `Toggle` return a `model.Changes`, whose `Attached` and `Detached` fields list the IDs that the call linked and unlinked. For example, you might notify the followers of each newly added tag: -->
`Sync`と`Toggle`は`model.Changes`を返します。その`Attached`フィールドと`Detached`フィールドには、呼び出しによって関連付けられたIDと関連付けが解除されたIDがそれぞれ列挙されます。たとえば、新しく追加された各タグのフォロワーに通知できます:

```go
changes, err := model.Sync(r, &post, "tags", form.TagIDs)
if err != nil {
	return web.Fail(err)
}

if len(changes.Attached) > 0 {
	// Tell the followers of the new tags...
}
```

<a name="writing-join-row-columns"></a>
<!-- ### Writing join-row columns -->
### Writing join-row columns

<!-- A join table often holds more than the two keys. For example, a user may hold each role at a level, so `role_user` has a `level` column next to `user_id` and `role_id`. When an admin grants a user a role, the admin page also sets the level. `model.AttachWith` and `model.SyncWith` take a map from each related model's ID to the column values of its join row: -->
中間テーブルには、2つのキー以外の情報も格納されることがよくあります。たとえば、ユーザーが各ロールを特定のレベルで持つ場合、`role_user`には`user_id`と`role_id`に加えて`level`カラムがあります。管理者がユーザーにロールを付与するとき、管理ページではレベルも設定します。`model.AttachWith`と`model.SyncWith`は、各関連モデルのIDを、その中間テーブルの行のカラム値に対応付けるマップを受け取ります:

```go
type GrantRole struct {
	RoleID int64  `json:"role_id"`
	Level  string `json:"level"`
}

func (GrantRole) Rules() validation.Rules {
	return validation.Rules{
		"role_id": {rule.Required, rule.Exists("roles", "id")},
		"level":   {rule.Required, rule.In("owner", "member")},
	}
}

func Grant(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	var form GrantRole
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	err = model.AttachWith(r, &user, "roles", map[int64]db.Values{
		form.RoleID: {"level": form.Level},
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `SyncWith` writes each ID's column values to the join rows it inserts and to the join rows it keeps. So a form that sends every role with its level both links the roles and updates their levels. Like `Sync`, `SyncWith` returns a `model.Changes`. In this example, `owner` and `editor` are `models.Role` values: -->
`SyncWith`は、挿入する中間テーブルの行と保持する中間テーブルの行に、各IDのカラム値を書き込みます。そのため、すべてのロールをレベルとともに送信するフォームは、ロールの関連付けとレベルの更新の両方を行います。`Sync`と同様に、`SyncWith`は`model.Changes`を返します。この例では、`owner`と`editor`は`models.Role`の値です:

```go
changes, err := model.SyncWith(r, &user, "roles", map[int64]db.Values{
	owner.ID:  {"level": "owner"},
	editor.ID: {"level": "member"},
})
```

<!-- To change the columns of one join row, pass the related model's ID and the new column values to `model.UpdateJoinRow`. If the user doesn't hold the role, `UpdateJoinRow` changes nothing: -->
中間テーブルの1行のカラムを変更するには、関連モデルのIDと新しいカラム値を`model.UpdateJoinRow`に渡します。ユーザーがそのロールを持っていない場合、`UpdateJoinRow`は何も変更しません:

```go
err := model.UpdateJoinRow(r, &user, "roles", owner.ID, db.Values{"level": "member"})
```

<!-- The `db.Values` map may name any column of the join table. If you'd like Laravel to set a join row's `created_at` and `updated_at` columns, declare `CreatedAt` and `UpdatedAt` fields on the relationship's join row, as the next section shows. -->
`db.Values`マップでは、中間テーブルの任意のカラムを指定できます。Laravelに中間テーブルの行の`created_at`カラムと`updated_at`カラムを設定させたい場合は、次のセクションで示すように、リレーションシップの中間テーブルの行に`CreatedAt`フィールドと`UpdatedAt`フィールドを宣言してください。

<a name="reading-join-row-columns"></a>
<!-- ## Reading join-row columns -->
## Reading join-row columns

<!-- Once a join row holds a user's level, the admin page will want to show each of the user's roles with that level. To read join-row columns along with the related models, declare two structs. The first struct has a field for each join-row column you use. The second struct is the relationship's element type, which embeds the related model and holds the join row in a field tagged `model:"join"`: -->
中間テーブルの行にユーザーのレベルを保持するようになったら、管理ページではユーザーの各ロールとそのレベルを表示したくなります。関連モデルとともに中間テーブルの行のカラムを読み取るには、2つの構造体を宣言します。最初の構造体には、使用する中間テーブルの行の各カラムに対応するフィールドを定義します。2つ目の構造体はリレーションの要素型で、関連モデルを埋め込み、`model:"join"` タグを付けたフィールドに中間テーブルの行を保持します:

```go
// models/role.go
package models

import "time"

type Role struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

// Membership is a row of role_user: a user's level in a role.
type Membership struct {
	Level     string    `json:"level"`
	CreatedAt time.Time `json:"created_at"`
}

// UserRole is one of a user's roles, with its row of role_user.
type UserRole struct {
	Role
	Join Membership `json:"join" model:"join"`
}
```

<!-- The join row's fields map to columns as a model's fields do, so `CreatedAt` reads `created_at`. List only the columns you need. You may include the key columns, `user_id` and `role_id`, as fields too. -->
中間テーブルの行のフィールドは、モデルのフィールドと同じようにカラムに対応するため、`CreatedAt` は `created_at` を読み取ります。必要なカラムだけを列挙してください。キーとなるカラムの `user_id` と `role_id` もフィールドとして含めることができます。

<!-- As on a model, `CreatedAt` and `UpdatedAt` fields turn on timestamps. When the relationship's write functions insert a join row, they set both columns, and when they change a join row, they set `updated_at`, unless you pass your own value for the column. A relationship whose field holds plain `[]Role` declares no join row, so its writes leave these columns alone. -->
モデルと同様に、`CreatedAt` フィールドと `UpdatedAt` フィールドによってタイムスタンプが有効になります。リレーションの書き込み関数は、中間テーブルの行を挿入するときに両方のカラムを設定し、中間テーブルの行を変更するときに `updated_at` を設定します。ただし、そのカラムに独自の値を渡した場合は除きます。フィールドが通常の `[]Role` を保持するリレーションでは中間テーブルの行を宣言しないため、書き込み時にこれらのカラムは変更されません。

<!-- Then give the relationship field the element type. The relationship still reads the `roles` table, with `role_user` as its join table: -->
次に、リレーションのフィールドにその要素型を指定します。リレーションは引き続き `roles` テーブルを読み取り、`role_user` を中間テーブルとして使用します:

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Roles []UserRole `json:"roles,omitzero" model:"belongs_to_many"`
}
```

<!-- When you load the relationship, Laravel reads each role's join row along with the role. Because a `UserRole` embeds a `Role`, you may read the role's fields directly, and read the join row from its `Join` field: -->
リレーションを読み込むと、Laravel は各ロールとともに、そのロールの中間テーブルの行を読み取ります。`UserRole` は `Role` を埋め込んでいるため、ロールのフィールドを直接読み取ることができ、中間テーブルの行はその `Join` フィールドから読み取ることができます:

```go
func Show(r *web.Request) *web.Response {
	user, err := model.Query[models.User]().With("roles").Find(r, r.PathValue("user"))
	if err != nil {
		return web.Fail(err)
	}

	for _, role := range user.Roles {
		fmt.Println(role.Name, "as", role.Join.Level)
	}

	// {"id":1,...,"roles":[{"id":2,"name":"admin","join":{"level":"owner","created_at":"..."}}]}
	return web.JSON(user)
}
```

<!-- To pass a role to a function that takes a `models.Role`, or to a write such as `model.Update`, pass `role.Role`. -->
`models.Role` を受け取る関数や、`model.Update` などの書き込み処理にロールを渡すには、`role.Role` を渡してください。

<!-- Sometimes you want a user's roles with their join rows without loading the roles into the user, such as to show one page of a long list. Pass the element type to `model.Related`. This works on every `belongs_to_many` relationship, including one whose field holds plain `[]Role`. So if only a few pages need the join rows, the relationship field may stay `[]Role`: -->
長いリストの1ページを表示する場合など、ユーザーにロールを読み込まずに、ユーザーのロールを中間テーブルの行とともに取得したいことがあります。`model.Related` に要素型を渡してください。これは、フィールドが通常の `[]Role` を保持するものも含め、すべての `belongs_to_many` リレーションで機能します。そのため、中間テーブルの行が必要なページが少数しかない場合は、リレーションのフィールドを `[]Role` のままにできます:

```go
roles, err := model.Related[models.UserRole](&user, "roles").
	OrderBy("name").
	Paginate(r, r.Page(15))
```

<!-- The query reads the `roles` table, but its read methods, such as `Get`, `First`, `Find`, `ChunkByID`, and the paginators, return `UserRole` values. You may still read plain roles with `model.Related[models.Role]`. -->
クエリは `roles` テーブルを読み取りますが、`Get`、`First`、`Find`、`ChunkByID` などの読み取りメソッドとページネーターは、`UserRole` の値を返します。`model.Related[models.Role]` を使えば、引き続き通常のロールを読み取ることができます。

<a name="filtering-and-ordering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- Sometimes you need only the related models whose join rows match a condition, such as the roles a user owns. A query of a `belongs_to_many` relationship joins the join table, so you may use the join table's columns in clauses when you prefix them with the table's name, as in `role_user.level`. This works in `model.Related` queries and in the functions you pass to `WithQuery`, `WithCountQuery`, and `WhereHas`. For example, this query loads each user's owner roles, newest first: -->
ユーザーが所有するロールなど、中間テーブルの行が条件に一致する関連モデルだけが必要になることがあります。`belongs_to_many`リレーションのクエリは中間テーブルを結合するため、`role_user.level`のようにテーブル名を接頭辞として付ければ、中間テーブルのカラムを句で使用できます。これは、`model.Related`クエリと、`WithQuery`、`WithCountQuery`、`WhereHas`に渡す関数で使用できます。たとえば、次のクエリは各ユーザーが所有するロールを新しい順に読み込みます。

```go
users, err := model.Query[models.User]().
	WithQuery("roles", func(q *model.Builder[models.UserRole]) *model.Builder[models.UserRole] {
		return q.Where("role_user.level", "=", "owner").Latest("role_user.created_at")
	}).
	Get(r)
```

<!-- To check one user's level without loading their roles, such as in an [ability that queries the database](authorization.md#abilities-that-query-the-database), filter the relationship's query. This query checks whether the user owns the `billing` role: -->
[ability that queries the database](authorization.md#abilities-that-query-the-database)内などで、ロールを読み込まずにあるユーザーのレベルを確認するには、リレーションのクエリを絞り込みます。次のクエリは、ユーザーが`billing`ロールを所有しているかどうかを確認します。

```go
isOwner, err := model.Related[models.Role](&user, "roles").
	Where("name", "=", "billing").
	Where("role_user.level", "=", "owner").
	Exists(r)
```

<!-- To find the users who own any role, filter `WhereHas` by the join table's column: -->
いずれかのロールを所有するユーザーを見つけるには、中間テーブルのカラムで`WhereHas`を絞り込みます。

```go
owners, err := model.Query[models.User]().
	WhereHas("roles", func(q *model.Builder[models.Role]) *model.Builder[models.Role] {
		return q.Where("role_user.level", "=", "owner")
	}).
	Get(r)
```

<!-- Laravel reads a column name without a table prefix as a column of the related model, and checks the name against the model's fields. Laravel doesn't check the names of join-table columns, so a misspelled join-table column fails when the database runs the query. -->
Laravelは、テーブル名の接頭辞がないカラム名を関連モデルのカラムとして解釈し、その名前をモデルのフィールドと照合します。Laravelは中間テーブルのカラム名をチェックしないため、中間テーブルのカラム名にスペルミスがあると、データベースがクエリを実行するときに失敗します。

<a name="polymorphic-relationships"></a>
<!-- ## Polymorphic relationships -->
## Polymorphic relationships

<!-- Sometimes one kind of model belongs to more than one kind of parent. For example, your application might let users comment on both blog posts and videos. Rather than keep a separate comments table for each kind of parent, a polymorphic relationship keeps every comment in one `comments` table. Each row says which kind of model the comment belongs to, and the key of that model. -->
1種類のモデルが複数の種類の親に属することがあります。たとえば、アプリケーションで、ユーザーがブログ記事と動画の両方にコメントできるようにする場合があります。ポリモーフィックリレーションでは、親の種類ごとに個別のコメントテーブルを用意する代わりに、すべてのコメントを1つの`comments`テーブルに保存します。各行には、コメントが属するモデルの種類と、そのモデルのキーが記録されます。

<!-- The `comments` table holds a type column and a key column for the parent. In the table's migration, the schema builder's `Morphs` method adds both columns and an index on the pair: -->
`comments`テーブルには、親の種類を格納するカラムとキーを格納するカラムがあります。このテーブルのマイグレーションでは、スキーマビルダーの`Morphs`メソッドが両方のカラムと、その組み合わせに対するインデックスを追加します。

```go
// database/migrations/2026_11_13_090000_create_comments_table.go
package migrations

import (
	"context"

	"github.com/laravel/go-framework/schema"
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
`Morphs("commentable")`は、文字列型の`commentable_type`と大整数型の`commentable_id`を追加します。親のキーがUUIDまたはULIDの場合は`UUIDMorphs`または`ULIDMorphs`を使用し、行が何にも属さない可能性がある場合は`Nullable`形式を使用します。

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- A comment's parent may be a post or a video, so the comment's relationship field holds an interface that both `*Post` and `*Video` implement. Declare the interface beside the `Comment` model, give the interface an unexported method, and tag the field `model:"morph_to"`: -->
コメントの親は記事または動画になる可能性があるため、コメントのリレーションフィールドには、`*Post`と`*Video`の両方が実装するインターフェースを保持します。`Comment`モデルのそばでインターフェースを宣言し、そのインターフェースに非公開のメソッドを定義して、フィールドに`model:"morph_to"`タグを付けます。

```go
// models/comment.go
package models

import "time"

// Commentable is a model that users comment on: a *Post or a *Video.
type Commentable interface{ commentable() }

type Comment struct {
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
次に、各親モデルにインターフェースのメソッドを実装します。このメソッドを実装すると、それ以外のモデルをコメントの親として設定しようとした場合に、コンパイラが拒否します。

```go
// models/post.go
func (*Post) commentable() {}
```

```go
// models/video.go
func (*Video) commentable() {}
```

<!-- A `morph_to` field reads the two columns named after the field, so `Commentable` reads `commentable_type` and `commentable_id`. If those columns are nullable, make both column fields pointers, `*string` and `*int64`. -->
`morph_to` フィールドは、そのフィールドにちなんだ名前の2つのカラムを読み取るため、`Commentable` は `commentable_type` と `commentable_id` を読み取ります。これらのカラムが NULL を許容する場合は、両方のカラムのフィールドをポインタ型の `*string` と `*int64` にします。

<!-- The type column stores each model's morph name. By default, a model's morph name is its type's name in snake case, so a comment on a `Post` stores `post` and a comment on a `BlogPost` stores `blog_post`. Renaming a Go type therefore changes the name its rows need. To keep a name that rows already hold, such as after you rename `Clip` to `Video`, give the model a `MorphName` method: -->
型カラムには、各モデルのモーフ名が格納されます。デフォルトでは、モデルのモーフ名はその型名をスネークケースにしたものなので、`Post` へのコメントには `post` が格納され、`BlogPost` へのコメントには `blog_post` が格納されます。そのため、Go の型名を変更すると、その型の行に必要な名前も変わります。`Clip` を `Video` に名前変更した後などに、行にすでに格納されている名前を維持するには、モデルに `MorphName` メソッドを実装します。

```go
func (Video) MorphName() string { return "clip" }
```

<!-- Go can't list the types that implement an interface, so you list every model that a type column may name in the `Morphs` field of your application's options, in `bootstrap/app.go`. Each `morph_to` relationship reads the models in `Morphs` that implement its interface: -->
Go ではインターフェースを実装する型を列挙できないため、型カラムで指定される可能性のあるすべてのモデルを、`bootstrap/app.go` にあるアプリケーションのオプションの `Morphs` フィールドに列挙します。各 `morph_to` リレーションシップは、`Morphs` 内でそのインターフェースを実装しているモデルを読み取ります。

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Morphs: []any{models.Post{}, models.Video{}},
}
```

<!-- If a row's type column holds a name that no model in `Morphs` uses, reading that row fails with an error. -->
行の型カラムに、`Morphs` 内のどのモデルも使用していない名前が格納されている場合、その行の読み取りはエラーで失敗します。

<!-- Then declare the other side of the relationship on each parent. A `morph_many` field's `name` option names the `morph_to` relationship on the related model, so `name=commentable` refers to `Comment`'s `Commentable` field: -->
次に、各親でリレーションシップの反対側を宣言します。`morph_many` フィールドの `name` オプションは、関連モデルの `morph_to` リレーションシップの名前を指定するため、`name=commentable` は `Comment` の `Commentable` フィールドを参照します。

```go
// models/post.go
type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`

	Comments []Comment `json:"comments,omitzero" model:"morph_many,name=commentable"`
	Image    *Image    `json:"image,omitzero" model:"morph_one,name=imageable"`
}
```

<!-- A `morph_one` relationship follows the same pattern as `morph_many` when a parent has at most one related row, such as a post's cover image. In this example, `Image` has `ImageableType` and `ImageableID` fields and a `morph_to` field named `Imageable`, as `Comment` has `Commentable`. -->
投稿のカバー画像のように、親に関連する行が最大1つの場合、`morph_one` リレーションシップは `morph_many` と同じパターンに従います。この例では、`Comment` に `Commentable` があるのと同様に、`Image` には `ImageableType` フィールドと `ImageableID` フィールド、および `Imageable` という名前の `morph_to` フィールドがあります。

<!-- You may use `morph_many` and `morph_one` relationships with `With`, `Has`, `WhereHas`, `WithCount`, `model.Related`, and `model.CreateRelated`, as you would `has_many` and `has_one` relationships. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same ID. -->
`has_many` および `has_one` リレーションシップと同様に、`morph_many` および `morph_one` リレーションシップを `With`、`Has`、`WhereHas`、`WithCount`、`model.Related`、`model.CreateRelated` とともに使用できます。これらは、型カラムに親のモーフ名が格納されている行だけを読み取るため、動画のコメントが同じ ID の投稿の下に表示されることはありません。

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- You load a `morph_to` relationship with `With`, as you load any other relationship. For example, a page of recent comments might show the title of the post or the name of the video under each comment. Because the `Commentable` field holds a pointer to either kind of parent, use a type switch to reach the model: -->
`morph_to` リレーションは、他のリレーションと同様に `With` で読み込みます。たとえば、最近のコメントを表示するページでは、各コメントの下に投稿のタイトルや動画の名前を表示することがあります。`Commentable` フィールドはどちらの種類の親へのポインタも保持するため、型スイッチを使ってモデルにアクセスします。

```go
func Index(r *web.Request) *web.Response {
	comments, err := model.Query[models.Comment]().
		With("commentable").
		Latest("created_at").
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
Laravel はコメントが参照する型ごとに1つのクエリを実行するため、投稿と動画に付いた 50 件のコメントを読み込むには3つのクエリが必要です。コメントの親が削除されている場合、そのコメントの `Commentable` は nil として読み込まれます。

<!-- Each kind of parent has relationships of its own, such as a post's author or a video's channel. To load those relationships, call `WithQuery` once for each parent model whose relationships you need. Laravel runs each function only on the query for that function's model: -->
親の種類ごとに、投稿の著者や動画のチャンネルなど、独自のリレーションがあります。それらのリレーションを読み込むには、必要なリレーションを持つ親モデルごとに `WithQuery` を1回呼び出します。Laravel は各関数を、その関数のモデルに対するクエリでのみ実行します。

```go
comments, err := model.Query[models.Comment]().
	WithQuery("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.With("user")
	}).
	WithQuery("commentable", func(q *model.Builder[models.Video]) *model.Builder[models.Video] {
		return q.With("channel", "tags")
	}).
	Get(r)
```

<!-- A dotted name can't go past a `morph_to` relationship, because each kind of parent has different relationships. So `With("commentable.user")` panics and points you to `WithQuery`. You may also load `morph_to` relationships with `model.Load` and `model.LoadMissing`. -->
親の種類によってリレーションが異なるため、ドット区切りの名前で `morph_to` リレーションより先を指定することはできません。そのため、`With("commentable.user")` はパニックを起こし、`WithQuery` を使うよう案内します。`morph_to` リレーションは、`model.Load` と `model.LoadMissing` で読み込むこともできます。

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- You may filter by a `morph_to` relationship as you filter by other relationships. `Has("commentable")` keeps the comments whose parent still exists, and `DoesntHave("commentable")` keeps the comments whose parent doesn't. To filter by the parent's columns, pass `WhereHas` a function that takes one parent model's builder. `WhereHas` then keeps only the comments on that kind of model. For example, this query finds the comments on posts whose titles mention Go, and skips every comment on a video: -->
`morph_to` リレーションでも、他のリレーションと同様に絞り込めます。`Has("commentable")` は親がまだ存在するコメントを残し、`DoesntHave("commentable")` は親が存在しないコメントを残します。親のカラムで絞り込むには、1つの親モデルのビルダーを受け取る関数を `WhereHas` に渡します。すると、`WhereHas` はその種類のモデルに付いたコメントだけを残します。たとえば、次のクエリはタイトルに Go が含まれる投稿に付いたコメントを検索し、動画に付いたコメントをすべて除外します。

```go
aboutGo, err := model.Query[models.Comment]().
	WhereHas("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("title", "like", "%Go%")
	}).
	Get(r)
```

<!-- To find the comments on one model you already have, query from the parent's side with `model.Related[models.Comment](&post, "comments")`, or pass the parent to `WhereBelongsTo`, which compares both the type column and the key column, so a video with the post's ID doesn't match: -->
すでに取得している1つのモデルに付いたコメントを検索するには、`model.Related[models.Comment](&post, "comments")` を使って親側からクエリを実行するか、`WhereBelongsTo` に親を渡します。後者は型カラムとキーカラムの両方を比較するため、投稿と同じ ID を持つ動画は一致しません。

```go
comments, err := model.Query[models.Comment]().WhereBelongsTo("commentable", &post).Get(r)
```

<!-- To filter by the kind of parent without a model in hand, compare the type column with the morph name that `model.MorphName` returns. This query finds every comment on a video: -->
モデルを取得せずに親の種類で絞り込むには、型カラムを `model.MorphName` が返すモーフ名と比較します。次のクエリは、動画に付いたすべてのコメントを検索します。

```go
onVideos, err := model.Query[models.Comment]().
	Where("commentable_type", "=", model.MorphName[models.Video]()).
	Get(r)
```

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- When you [create a comment through its parent's relationship](#creating-related-models), Laravel sets both the type column and the key column. For example, this code creates a comment on a post: -->
[create a comment through its parent's relationship](#creating-related-models) を行うと、Laravel は型カラムとキーカラムの両方を設定します。たとえば、次のコードは投稿にコメントを作成します。

```go
comment := models.Comment{Body: form.Body}
if err := model.CreateRelated(r, &post, "comments", &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To set the parent directly, pass any model that implements the interface to `model.Associate`. It sets the type and key columns and puts a copy of the parent in the `Commentable` field, so reading `comment.Commentable` afterward runs no query: -->
親を直接設定するには、インターフェースを実装する任意のモデルを `model.Associate` に渡します。型とキーのカラムが設定され、親のコピーが `Commentable` フィールドに格納されるため、その後に `comment.Commentable` を読み取ってもクエリは実行されません:

```go
comment := models.Comment{Body: "Great video!"}
model.Associate(&comment, "commentable", &video)

if err := model.Create(r, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To move a comment to another parent, associate the new parent and then save the comment with `model.Save(r, &comment)`. -->
コメントを別の親に移すには、新しい親を関連付けてから、`model.Save(r, &comment)` でコメントを保存します。

<!-- Sometimes a form names the parent. For example, an image's edit form might let the user pick the post or user that owns the image from a list. Take the parent's type and key as form fields, and find the parent with `model.FindMorph`. Its type argument is the `morph_to` relationship's interface, and it only finds models in `Morphs` that implement that interface: -->
フォームで親を指定する場合もあります。たとえば、画像の編集フォームでは、その画像を所有する投稿またはユーザーをリストから選択できるようにすることがあります。親の型とキーをフォームフィールドとして受け取り、`model.FindMorph` で親を検索します。その型引数は `morph_to` リレーションのインターフェースであり、`Morphs` 内でそのインターフェースを実装するモデルのみが検索対象になります:

```go
type ImageOwner struct {
	ImageableType string `json:"imageable_type"`
	ImageableID   int64  `json:"imageable_id"`
}

func (ImageOwner) Rules() validation.Rules {
	return validation.Rules{
		"imageable_type": {rule.Required, rule.In("post", "user")},
		"imageable_id":   {rule.Required},
	}
}

func UpdateOwner(r *web.Request) *web.Response {
	image, err := model.FromRoute[models.Image](r, "image")
	if err != nil {
		return web.Fail(err)
	}

	var form ImageOwner
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	owner, err := model.FindMorph[models.Imageable](r, form.ImageableType, form.ImageableID)
	if err != nil {
		return web.Fail(err)
	}

	model.Associate(&image, "imageable", owner)
	if err := model.Save(r, &image); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- If the type names none of the interface's models, or no row of that model has the key, `FindMorph` returns a `*db.NotFoundError`. Passing that error to `web.Fail` responds with a 404. -->
型がインターフェースのどのモデルも指していない場合、またはそのモデルに指定されたキーを持つ行がない場合、`FindMorph` は `*db.NotFoundError` を返します。そのエラーを `web.Fail` に渡すと、404 で応答します。

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. For example, a post may have many tags and a video may have many tags, while each tag may be on many posts and many videos. One `taggables` join table holds every link. Each row holds the tag's key, along with the type and key of the model that the tag is on: -->
タグは、ポリモーフィックな多対多リレーションの一般的な用途です。たとえば、投稿にも動画にも複数のタグを付けることができ、各タグを複数の投稿や動画に付けることもできます。1つの `taggables` 中間テーブルにすべての関連付けを格納します。各行には、タグのキーと、そのタグが付いているモデルの型およびキーを格納します:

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
タグを付けられる各モデルは `morph_to_many` リレーションを宣言し、`Tag` モデルはタグを付ける型ごとに1つの `morphed_by_many` リレーションを宣言します。`name` オプションは中間テーブルの型カラムとキーカラムの接頭辞なので、`name=taggable` は `taggable_type` と `taggable_id` を読み取ります:

```go
// models/post.go
Tags []Tag `json:"tags,omitzero" model:"morph_to_many,name=taggable"`
```

```go
// models/tag.go
type Tag struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`

	Posts  []Post  `json:"posts,omitzero" model:"morphed_by_many,name=taggable"`
	Videos []Video `json:"videos,omitzero" model:"morphed_by_many,name=taggable"`
}
```

<!-- By default, the join table's name is `name` made plural, so `taggable` becomes `taggables`. The tag's column is the tag model's name in snake case followed by `_id`, so `Tag` reads `tag_id`. If your table or column has another name, set `table`, and set `related_column` on `morph_to_many` or `parent_column` on `morphed_by_many`. Each side of these relationships names its model types in its field, so they need no interface and no entry in `Morphs`. -->
デフォルトでは、中間テーブルの名前は `name` を複数形にしたものなので、`taggable` は `taggables` になります。タグのカラムは、タグモデルの名前をスネークケースにして `_id` を付けたものなので、`Tag` は `tag_id` を読み取ります。テーブルやカラムの名前が異なる場合は、`table` を設定し、`morph_to_many` の `related_column` または `morphed_by_many` の `parent_column` を設定します。これらのリレーションの各側はフィールドでモデルの型を指定するため、インターフェースも `Morphs` への登録も必要ありません。

<!-- These relationships work as [`belongs_to_many`](#belongs-to-many) relationships do, including an element type that [holds the join row](#reading-join-row-columns). They read only the join rows that hold the model's morph name. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, and `CreateRelated` write the `taggable_type` column for you, so syncing a post's tags never touches a video's tags: -->
これらのリレーションは、[holds the join row](#reading-join-row-columns)要素型も含め、[`belongs_to_many`](#belongs-to-many) リレーションと同じように動作します。モデルのモーフ名を持つ中間テーブルの行のみを読み取ります。`model.Attach`、`Detach`、`Sync`、`Toggle`、`UpdateJoinRow`、`CreateRelated` が `taggable_type` カラムへの書き込みを行うため、投稿のタグを同期しても動画のタグに触れることはありません:

```go
if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
	return web.Fail(err)
}
```

<a name="relationships-in-json"></a>
<!-- ## Relationships in JSON -->
## Relationships in JSON

<!-- When you return a model as JSON, each loaded relationship encodes under its field's `json` name. So a page gets the related models without a response struct of its own. Because an unloaded relationship is nil, `omitzero` in the `json` tag leaves it out, and the page gets only the relationships you loaded. A loaded relationship with no models encodes as `[]`: -->
モデルを JSON として返すと、ロード済みの各リレーションは、そのフィールドの `json` 名でエンコードされます。そのため、ページは専用のレスポンス構造体を用意せずに関連モデルを取得できます。未ロードのリレーションは nil なので、`json` タグの `omitzero` によって省略され、ページはロードしたリレーションだけを取得します。モデルが存在しないロード済みのリレーションは、`[]` としてエンコードされます:

```go
func Show(r *web.Request) *web.Response {
	user, err := model.Query[models.User]().With("posts").Find(r, r.PathValue("user"))
	if err != nil {
		return web.Fail(err)
	}

	// {"id":1,"name":"Taylor",...,"posts":[]}
	return web.JSON(user)
}
```

<!-- A loaded `belongs_to` or `has_one` relationship with no related model is nil too, so `omitzero` leaves it out as well. Without `omitzero`, every unloaded relationship encodes as `null`. -->
関連モデルが存在しないロード済みの `belongs_to` または `has_one` リレーションも nil なので、`omitzero` によって同様に省略されます。`omitzero` がない場合、未ロードのすべてのリレーションは `null` としてエンコードされます。

<!-- A loaded `morph_to` relationship encodes as the model it holds, without a field that names the model's type. To tell which kind of model the parent is, read the comment's type column, such as `"commentable_type":"clip"` for a video: -->
ロード済みの `morph_to` リレーションは、保持しているモデルとしてエンコードされ、モデルの型名を示すフィールドは含まれません。親がどの種類のモデルかを判別するには、コメントの型カラムを読み取ります。たとえば、動画の場合は `"commentable_type":"clip"` です:

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```
