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
데이터베이스 테이블은 서로 관련되어 있는 경우가 많습니다. 예를 들어 블로그 게시물은 이를 작성한 사용자에게 속하며, 여러 댓글이 달릴 수 있습니다. 관계를 사용하면 이러한 연결을 [models](models.md)에 한 번 선언할 수 있습니다. 그런 다음 조인 쿼리를 직접 작성하지 않고도 관련 모델을 로드하고, 관련 모델을 기준으로 필터링하고, 관련 모델을 생성할 수 있습니다.

<!-- A relationship is a field of a model with a `model` tag that names the kind of relationship. This `Post` belongs to a user and has many comments: -->
관계는 관계의 종류를 지정하는 `model` 태그가 있는 모델의 필드입니다. 이 `Post`는 사용자에게 속하며 여러 댓글을 가집니다:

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
관계 필드는 데이터베이스 열이 아니므로, [`With`](#eager-loading)로 관계를 요청하기 전까지 쿼리는 이 필드를 비워 둡니다. 이 핸들러는 게시물을 작성자 및 댓글과 함께 로드한 다음, 작성자와 댓글을 게시물 자체의 필드로 읽습니다:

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
관계 필드를 읽어도 쿼리는 절대 실행되지 않습니다. 모든 쿼리는 `r`와 같은 컨텍스트를 받으므로, 코드가 어디에서 데이터베이스와 통신하는지 항상 확인할 수 있습니다.

<!-- The shorter examples on the rest of this page run in a handler like this one and use the same imports. Examples with a form struct also import `validation` and `validation/rule`. Examples that name `db.Values` import `db`, and examples that print import `fmt`. -->
이 페이지의 나머지 부분에 나오는 짧은 예제는 이와 같은 핸들러에서 실행되며 동일한 import를 사용합니다. 폼 구조체가 있는 예제는 `validation`와 `validation/rule`도 임포트합니다. `db.Values`를 사용하는 예제는 `db`를 임포트하고, 출력하는 예제는 `fmt`를 임포트합니다.

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Each kind of relationship holds either one related model or many of them. For example, a post has one author but many comments, so its `User` field is a pointer and its `Comments` field is a slice. To declare a relationship, tag a field with the kind of relationship and give the field the type that this table lists: -->
각 종류의 관계는 하나 또는 여러 개의 관련 모델을 담습니다. 예를 들어 게시물에는 작성자가 한 명이지만 댓글은 여러 개이므로, `User` 필드는 포인터이고 `Comments` 필드는 슬라이스입니다. 관계를 선언하려면 필드에 관계의 종류를 나타내는 태그를 지정하고, 이 표에 나열된 타입을 필드에 지정하세요:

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
| 태그 | 필드 타입 | 보유 대상 |
| --- | --- | --- |
| `model:"belongs_to"` | `*User` | 이 모델의 외래 키가 참조하는 모델 |
| `model:"has_one"` | `*Profile` | 외래 키가 이 모델을 참조하는 모델 |
| `model:"has_many"` | `[]Comment` | 외래 키가 이 모델을 참조하는 모델들 |
| `model:"belongs_to_many"` | `[]Tag` | 조인 테이블이 이 모델에 연결하는 모델들 |
| `model:"morph_to"` | `Commentable`, 인터페이스 | 이 모델의 타입 및 키 열이 참조하는 모델로, 여러 타입 중 하나일 수 있음 |
| `model:"morph_one,name=imageable"` | `*Image` | 타입 및 키 열이 이 모델을 참조하는 모델 |
| `model:"morph_many,name=commentable"` | `[]Comment` | 타입 및 키 열이 이 모델을 참조하는 모델들 |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | 다형성 조인 테이블이 이 모델에 연결하는 모델들 |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | 다형성 조인 테이블이 이 모델에 연결하는 한 유형의 모델들 |
| `model:"has_one_through,through=car.owner"` | `*Owner` | 정비사의 자동차 소유자와 같이 다른 관계를 통해 도달하는 모델 |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | 프로젝트 환경의 배포와 같이 다른 관계를 통해 접근하는 모델들 |

<!-- The `morph` kinds are [polymorphic relationships](#polymorphic-relationships), which refer to more than one kind of model, such as a comment on either a post or a video. -->
`morph` 종류는 [polymorphic relationships](#polymorphic-relationships)으로, 게시물이나 동영상에 달린 댓글처럼 둘 이상의 모델 종류를 참조합니다.

<!-- A relationship's name is its field's name in snake case, as a column's name is, so `Comments` is `comments` and `BlogPosts` is `blog_posts`. You pass that name to `With`, `Has`, and the other methods on this page. If you misspell a relationship's name, Laravel panics and lists the relationships the model does have: -->
관계 이름은 열 이름과 마찬가지로 필드 이름을 스네이크 케이스로 변환한 것이므로, `Comments`는 `comments`이 되고 `BlogPosts`는 `blog_posts`가 됩니다. 이 이름을 `With`, `Has` 및 이 페이지의 다른 메서드에 전달합니다. 관계 이름을 잘못 입력하면 Laravel은 패닉을 발생시키고 모델에 실제로 있는 관계를 나열합니다:

```text
model: Post has no relationship "coments": its relationships are user, comments
```

<!-- A nil pointer or a nil slice means that the relationship wasn't loaded. Once a `has_many` or `belongs_to_many` relationship is loaded, its field holds a slice that isn't nil, even when there are no related models. A loaded `belongs_to` or `has_one` relationship with no related model stays nil. -->
nil 포인터나 nil 슬라이스는 관계가 로드되지 않았음을 의미합니다. `has_many` 또는 `belongs_to_many` 관계가 로드되면 관련 모델이 없어도 해당 필드에는 nil이 아닌 슬라이스가 저장됩니다. 로드된 `belongs_to` 또는 `has_one` 관계에 관련 모델이 없으면 nil로 유지됩니다.

<!-- Relationships follow Laravel's naming conventions for keys and tables. If your columns have other names, you may name them in the tag after the kind and a comma, as in `model:"belongs_to,foreign_key=author_id"`. -->
관계는 키와 테이블에 대한 Laravel의 명명 규칙을 따릅니다. 열 이름이 다른 경우 `model:"belongs_to,foreign_key=author_id"`처럼 태그에서 종류와 쉼표 뒤에 열 이름을 지정할 수 있습니다.

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `belongs_to` relationship reads a foreign key column on this model that holds the related model's ID. By default, the foreign key is the relationship's name followed by `_id`, so `User` reads `user_id`. If the column is nullable, such as a post's `editor_id`, make the key field a pointer. A post without an editor then loads a nil `Editor`: -->
`belongs_to` 관계는 관련 모델의 ID가 저장된 현재 모델의 외래 키 열을 읽습니다. 기본적으로 외래 키는 관계 이름 뒤에 `_id`를 붙인 것이므로, `User`는 `user_id`를 읽습니다. 게시물의 `editor_id`처럼 열이 null을 허용한다면 키 필드를 포인터로 만드세요. 그러면 편집자가 없는 게시물은 `Editor`를 nil로 로드합니다:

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
열이 규칙을 따르지 않으면 태그에 열 이름을 지정하세요. `foreign_key`는 현재 모델의 열이고, `owner_key`는 이 열과 일치하는 관련 모델의 열입니다. 예를 들어, 이 `Author` 관계는 게시물의 `author_email` 열을 읽으며, 이 열에는 사용자의 ID 대신 `email`가 저장됩니다:

```go
Author *User `json:"author,omitzero" model:"belongs_to,foreign_key=author_email,owner_key=email"`
```

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `has_many` relationship is the other side of a `belongs_to`. For example, a user has many posts, and each post's `user_id` column holds the user's ID. By default, Laravel expects the foreign key on the related table to be this model's type name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the `User` model in your application its posts, add a field: -->
`has_many` 관계는 `belongs_to`의 반대쪽 관계입니다. 예를 들어, 한 사용자는 여러 게시물을 가지며 각 게시물의 `user_id` 열에는 사용자의 ID가 저장됩니다. 기본적으로 Laravel은 관련 테이블의 외래 키가 현재 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`를 붙인 이름일 것으로 예상합니다. 예를 들어 `User`의 경우 `user_id`, `BlogPost`의 경우 `blog_post_id`입니다. 애플리케이션의 `User` 모델에 해당 게시물들을 연결하려면 필드를 추가하세요:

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
각 사용자에게 관련 행이 최대 하나만 있는 경우, `has_one` 관계는 `has_many`와 같은 규칙을 따릅니다. 예를 들어 `user_id` 열이 있는 `Profile`가 이에 해당합니다. 이 관계의 필드는 포인터이며, 사용자에게 프로필이 없으면 nil로 유지됩니다:

```go
Profile *Profile `json:"profile,omitzero" model:"has_one"`
```

<!-- If the related model's column has another name, or holds something other than this model's ID, name the columns with `foreign_key` and `local_key`. For example, this relationship holds the posts whose `author_email` column matches the user's `email`: -->
관련 모델의 열 이름이 다르거나 이 모델의 ID가 아닌 다른 값을 담고 있다면, `foreign_key` 및 `local_key`로 열 이름을 지정하세요. 예를 들어, 이 관계는 `author_email` 열이 사용자의 `email`와 일치하는 게시물을 담습니다:

```go
AuthoredPosts []Post `json:"authored_posts,omitzero" model:"has_many,foreign_key=author_email,local_key=email"`
```

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. For example, a post may have many tags, and each tag may be on many posts. A `belongs_to_many` relationship links two models like these through a join table, where each row holds the key of one post and the key of one tag. Declare the relationship on both models: -->
일부 관계는 양방향입니다. 예를 들어, 게시물 하나에 여러 태그가 있을 수 있고, 각 태그는 여러 게시물에 달릴 수 있습니다. `belongs_to_many` 관계는 조인 테이블을 통해 이러한 두 모델을 연결하며, 조인 테이블의 각 행에는 게시물 하나의 키와 태그 하나의 키가 저장됩니다. 두 모델 모두에 관계를 선언하세요:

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
기본적으로 Laravel은 조인 테이블과 해당 열에 다음 이름이 사용된다고 가정합니다:

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' type names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's type name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's type name in snake case, followed by `_id` | `tag_id` |
-->
| 옵션 | 기본값 | `Post` 및 `Tag`의 경우 |
| --- | --- | --- |
| `table` | 두 모델의 타입 이름을 스네이크 케이스로 변환하고 알파벳순으로 정렬한 뒤 `_`로 연결한 이름 | `post_tag` |
| `parent_column` | 이 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`을 붙인 이름 | `post_id` |
| `related_column` | 관련 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`을 붙인 이름 | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index so that a post can't get the same tag twice: -->
[migration](migrations.md)에서 조인 테이블을 생성하세요. 게시글에 같은 태그가 두 번 연결되지 않도록 두 키 컬럼에 고유 인덱스를 지정하세요:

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
조인 테이블이나 컬럼의 이름이 다르면 태그에 옵션을 전달하세요. 예를 들어, 이 관계는 사용자 컬럼이 `member_id`인 `role_user` 테이블에서 사용자의 역할을 읽습니다:

```go
Roles []Role `json:"roles,omitzero" model:"belongs_to_many,table=role_user,parent_column=member_id,related_column=role_id"`
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them. For example, a user may have placed many orders, while their account page shows only the latest one. Declare a `has_one` field with the `of_many` option next to the `has_many` field: -->
모델에 관련 모델이 여러 개 있어도 그중 하나만 필요한 경우가 많습니다. 예를 들어, 사용자가 여러 번 주문했더라도 계정 페이지에는 가장 최근 주문만 표시할 수 있습니다. `has_many` 필드 옆에 `of_many` 옵션을 지정한 `has_one` 필드를 선언하세요:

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
`LatestOrder`에는 ID가 가장 큰 주문이 담기며, `of_many=oldest`은 ID가 가장 작은 주문을 선택합니다. 다른 컬럼을 기준으로 선택하려면 `max:` 또는 `min:` 뒤에 컬럼 이름을 지정하세요. 다음 관계는 가장 최근에 접수된 주문과 가장 비싼 주문을 선택합니다:

```go
LatestOrder  *Order `json:"latest_order,omitzero" model:"has_one,of_many=max:placed_at"`
LargestOrder *Order `json:"largest_order,omitzero" model:"has_one,of_many=max:price"`
```

<!-- If two orders share the largest price, Laravel picks the order with the larger ID, and `min:` picks the order with the smaller ID. An order whose column is NULL is never picked. `morph_one` and [`has_one_through`](#has-many-through) relationships accept `of_many` too. -->
두 주문의 가격이 모두 최고가라면 Laravel은 ID가 더 큰 주문을 선택하고, `min:`는 ID가 더 작은 주문을 선택합니다. 해당 컬럼이 NULL인 주문은 절대 선택되지 않습니다. `morph_one` 및 [`has_one_through`](#has-many-through) 관계도 `of_many`를 지원합니다.

<!-- A `has_one` relationship with `of_many` works like any other `has_one` relationship. You may load it with `With`, count it, query it with `model.Related`, and filter by it with `WhereHas`. A condition applies to the order that the relationship picked. For example, this query finds the users whose latest order is still pending, not the users who have any pending order: -->
`of_many`가 지정된 `has_one` 관계는 다른 `has_one` 관계와 동일하게 작동합니다. `With`로 로드하고, 개수를 세고, `model.Related`로 조회하고, `WhereHas`로 필터링할 수 있습니다. 조건은 관계가 선택한 주문에 적용됩니다. 예를 들어, 다음 쿼리는 대기 중인 주문이 하나라도 있는 사용자가 아니라 가장 최근 주문이 아직 대기 중인 사용자를 찾습니다:

```go
waiting, err := model.Query[models.User]().
	WhereHas("latest_order", func(q *model.Builder[models.Order]) *model.Builder[models.Order] {
		return q.Where("status", "=", "pending")
	}).
	With("latest_order").
	Get(r)
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after Laravel picks the order, so `WithQuery("latest_order", ...)` loads each user's latest order only when that order meets the clauses. If you want the latest order among the orders that meet a condition, such as the latest paid order, give the relationship a [`scope`](#filtered-relationships). Laravel applies the scope before it picks the order. -->
[Constrained eager loads](#constraining-eager-loads)도 Laravel이 주문을 선택한 후에 적용되므로, `WithQuery("latest_order", ...)`은 각 사용자의 가장 최근 주문이 해당 절을 충족할 때만 그 주문을 로드합니다. 가장 최근에 결제된 주문처럼 조건을 충족하는 주문 중에서 가장 최근 주문을 원한다면 관계에 [`scope`](#filtered-relationships)를 지정하세요. Laravel은 주문을 선택하기 전에 스코프를 적용합니다.

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a relationship that holds only some of the related rows. For example, a user's profile page may list only their published posts, and the admin page may need only the roles a user administers. Write a method on the related model that adds the conditions, shaped like a [scope](models.md#scopes), and name the method in the relationship's `scope` option: -->
관련 행 중 일부만 포함하는 관계가 필요한 경우가 있습니다. 예를 들어, 사용자의 프로필 페이지에는 게시된 글만 나열하고, 관리자 페이지에는 사용자가 관리하는 역할만 필요할 수 있습니다. 관련 모델에 [scope](models.md#scopes) 형태로 조건을 추가하는 메서드를 작성하고, 관계의 `scope` 옵션에 해당 메서드 이름을 지정하세요:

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
`PublishedPosts`은 다른 `has_many` 관계와 동일하게 작동하지만, 게시된 게시물만 읽습니다. `model.Related`, `With`, `WithCount`, `Has`, `WhereHas`, `DoesntHave` 및 [aggregates](#sums-extremes-averages-and-existence)에도 동일하게 적용됩니다. 예를 들어, 다음 쿼리는 게시물을 게시한 사용자 목록을 조회하고 해당 사용자의 게시된 게시물을 로드합니다:

```go
authors, err := model.Query[models.User]().Has("published_posts").With("published_posts").Get(r)
```

<!-- Every kind of relationship except `morph_to` accepts `scope`. If the tag names a method that doesn't exist, or a method that doesn't take and return the related model's builder, Laravel panics the first time you use the relationship and names the method it expects. -->
`morph_to`을 제외한 모든 종류의 관계는 `scope`을 지원합니다. 태그에 지정된 메서드가 존재하지 않거나 관련 모델의 빌더를 인자로 받아 반환하는 메서드가 아닌 경우, Laravel은 해당 관계를 처음 사용할 때 패닉을 발생시키고 예상하는 메서드 이름을 알려줍니다.

<!-- A `belongs_to_many` scope may also filter by the columns of the join table. For example, this scope keeps the roles whose `role_user` row holds the level `admin`: -->
`belongs_to_many` 스코프는 조인 테이블의 열을 기준으로 필터링할 수도 있습니다. 예를 들어, 다음 스코프는 `role_user` 행의 레벨이 `admin`인 역할만 남깁니다:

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
필터링된 `belongs_to_many` 관계를 통해 [sync join rows](#attaching-and-syncing-join-rows)할 때, `model.Detach`, `Sync`, `Toggle` 및 `UpdateJoinRow`는 스코프에 의해 남겨진 역할의 조인 행만 변경합니다. 따라서 `model.Sync(r, &user, "admin_roles", form.RoleIDs)`은 사용자의 다른 역할을 그대로 둡니다.

<!-- A write through a filtered relationship doesn't set the columns that its scope checks, so you need to set those columns yourself. For example, `model.CreateRelated(r, &user, "published_posts", &post)` creates a draft unless you set the post's `PublishedAt`. Likewise, `model.Attach(r, &user, "admin_roles", role.ID)` inserts a join row whose `level` is the column's default. To grant the role as an admin, pass the level with `model.AttachWith`: -->
필터링된 관계를 통한 쓰기 작업은 스코프가 검사하는 열을 설정하지 않으므로, 해당 열은 직접 설정해야 합니다. 예를 들어, `model.CreateRelated(r, &user, "published_posts", &post)`은 게시물의 `PublishedAt`을 설정하지 않으면 초안을 생성합니다. 마찬가지로 `model.Attach(r, &user, "admin_roles", role.ID)`는 `level`이 해당 열의 기본값인 조인 행을 삽입합니다. 관리자 권한으로 역할을 부여하려면 `model.AttachWith`로 레벨을 전달하세요:

```go
err := model.AttachWith(r, &user, "admin_roles", map[int64]db.Values{
	role.ID: {"level": "admin"},
})
```

<!-- The scope applies wherever you use the relationship. For example, `model:"has_one,of_many=latest,scope=Published"` holds the latest published post, and a [through relationship](#has-many-through) such as `model:"has_many_through,through=published_posts.comments"` reads only the comments on published posts. -->
스코프는 해당 관계를 사용하는 모든 곳에 적용됩니다. 예를 들어, `model:"has_one,of_many=latest,scope=Published"`은 가장 최근에 게시된 게시물을 담고, `model:"has_many_through,through=published_posts.comments"`와 같은 [through relationship](#has-many-through)은 게시된 게시물의 댓글만 읽습니다.

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. For example, a project may have many environments, and each environment may have many deployments. The `deployments` table has no column that refers to a project, but a project's deployments are the deployments of its environments. Declare a `has_many_through` relationship that goes through the project's environments: -->
through 관계는 중간 모델을 통해 멀리 떨어진 행에 접근합니다. 예를 들어, 프로젝트에는 여러 환경이 있을 수 있고 각 환경에는 여러 배포가 있을 수 있습니다. `deployments` 테이블에는 프로젝트를 참조하는 열이 없지만, 프로젝트의 배포는 해당 프로젝트에 속한 환경의 배포입니다. 프로젝트의 환경을 거치는 `has_many_through` 관계를 선언하세요:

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
`through` 옵션은 점으로 연결된 두 관계의 이름을 지정합니다. 첫 번째는 이 모델에서 중간 모델로의 관계이고, 두 번째는 중간 모델에서 관련 모델로의 관계입니다. 각 관계는 `of_many`이 없는 `has_one`, `has_many`, `morph_one` 또는 `morph_many` 관계일 수 있습니다. Laravel은 이 두 관계에서 키와 열을 가져오므로, through 관계에는 키나 열 옵션이 없습니다. [`scope`](#filtered-relationships)은 지원하며, `has_one_through`은 [`of_many`](#has-one-of-many)을 지원합니다.

<!-- A `has_one_through` relationship follows the same pattern when there's at most one related row. For example, a mechanic has one car and a car has one owner, so a mechanic's `CarOwner` goes through the mechanic's `car` relationship. To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, put `of_many` on the through relationship itself: -->
관련 행이 최대 하나인 경우 `has_one_through` 관계도 같은 패턴을 따릅니다. 예를 들어, 정비사에게는 자동차가 하나 있고 자동차에는 소유자가 한 명 있으므로, 정비사의 `CarOwner`는 정비사의 `car` 관계를 거칩니다. 중간 모델을 통해 여러 행 중 하나를 선택하려면, 예를 들어 모든 환경에서 프로젝트의 최신 배포를 선택하려면, through 관계 자체에 `of_many`를 지정하세요:

```go
CarOwner         *Owner      `json:"car_owner,omitzero" model:"has_one_through,through=car.owner"`
LatestDeployment *Deployment `json:"latest_deployment,omitzero" model:"has_one_through,through=environments.deployments,of_many=latest"`
```

<!-- You may use a through relationship with `With`, `WithCount`, `Has`, `WhereHas`, and `model.Related`, as you would a `has_many` or `has_one` relationship. Its query joins the intermediate table, so you may also filter by that table's columns. For example, this query reads only the project's production deployments: -->
`has_many` 또는 `has_one` 관계와 마찬가지로 through 관계를 `With`, `WithCount`, `Has`, `WhereHas`, `model.Related`와 함께 사용할 수 있습니다. 이 관계의 쿼리는 중간 테이블을 조인하므로 해당 테이블의 열로 필터링할 수도 있습니다. 예를 들어, 다음 쿼리는 프로젝트의 프로덕션 배포만 읽습니다:

```go
deployments, err := model.Related[models.Deployment](&project, "deployments").
	Where("environments.name", "=", "production").
	Get(r)
```

<!-- A through relationship is read-only, because Laravel can't tell which environment a new deployment should belong to. Create the deployment through its environment instead, as in `model.CreateRelated(r, &environment, "deployments", &deployment)`. If you call `model.CreateRelated` through the project's `deployments` relationship, Laravel panics and points you to `Environment`'s `deployments` relationship. -->
Laravel은 새 배포가 어느 환경에 속해야 하는지 알 수 없으므로 through 관계는 읽기 전용입니다. 대신 `model.CreateRelated(r, &environment, "deployments", &deployment)`처럼 해당 환경을 통해 배포를 생성하세요. 프로젝트의 `deployments` 관계를 통해 `model.CreateRelated`를 호출하면 Laravel은 패닉을 발생시키고 `Environment`의 `deployments` 관계를 사용하도록 안내합니다.

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Eager loading keeps the number of queries small when you list models with their related models. For example, a page might list 25 posts with each author's name. If you found each post's author in a loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs only two queries. Pass the relationship's name to `With`, and Laravel loads the relationship into every model the query returns: -->
즉시 로딩은 모델을 관련 모델과 함께 나열할 때 쿼리 수를 적게 유지합니다. 예를 들어, 페이지에 게시물 25개를 각 작성자의 이름과 함께 나열할 수 있습니다. 루프에서 각 게시물의 작성자를 조회하면 게시물 조회용 하나와 각 작성자 조회용 하나씩, 총 26개의 쿼리를 실행하게 됩니다. 즉시 로딩에는 쿼리가 두 개만 필요합니다. 관계 이름을 `With`에 전달하면 Laravel이 쿼리에서 반환하는 모든 모델에 해당 관계를 로드합니다:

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
게시물 쿼리가 먼저 실행됩니다. 그런 다음 쿼리 하나를 더 실행하여 모든 게시물의 작성자를 로드하고, Laravel이 각 작성자를 해당 게시물의 `User` 필드에 넣습니다. 여러 관계를 로드하려면 `With("user", "comments", "tags")`처럼 각 관계의 이름을 지정하세요. 게시물이 몇 개이든 각 관계는 쿼리를 하나씩 실행합니다.

<!-- `With` works with every method that reads models, including `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, and the [paginators](pagination.md). -->
`With`는 `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, [paginators](pagination.md)를 포함하여 모델을 읽는 모든 메서드에서 사용할 수 있습니다.

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- Sometimes you need the relationships of the related models too, such as the author of each comment on a post. To load them, join the relationship names with a dot. This query loads each post's author, each post's comments, and each comment's author: -->
게시물에 달린 각 댓글의 작성자처럼 관련 모델의 관계도 필요할 때가 있습니다. 이를 로드하려면 관계 이름을 점으로 연결하세요. 다음 쿼리는 각 게시물의 작성자, 각 게시물의 댓글, 각 댓글의 작성자를 로드합니다:

```go
posts, err := model.Query[models.Post]().With("user", "comments.user").Get(r)
```

<!-- Each level runs one query, so this example runs four queries: the posts, their authors, their comments, and the comments' authors. -->
각 수준에서 쿼리를 하나씩 실행하므로 이 예제에서는 게시물, 게시물의 작성자, 게시물의 댓글, 댓글의 작성자를 조회하는 쿼리 총 네 개를 실행합니다.

<a name="constraining-eager-loads"></a>
<!-- ### Constraining eager loads -->
### Constraining eager loads

<!-- Sometimes you don't need every related model. For example, a list of authors might show only each author's three newest posts. To load only some related models, use `WithQuery`. It takes the relationship's name and a function that receives a builder for the related model and adds clauses to the query that loads them. This query loads each user's three newest posts and those posts' comments: -->
관련 모델이 모두 필요하지 않을 때도 있습니다. 예를 들어 작성자 목록에는 각 작성자의 최신 게시물 세 개만 표시할 수 있습니다. 관련 모델 중 일부만 로드하려면 `WithQuery`를 사용하세요. 이 메서드는 관계 이름과 함수를 받습니다. 이 함수는 관련 모델의 빌더를 받아 해당 모델을 로드하는 쿼리에 절을 추가합니다. 다음 쿼리는 각 사용자의 최신 게시물 세 개와 해당 게시물의 댓글을 로드합니다:

```go
users, err := model.Query[models.User]().
	WithQuery("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.With("comments").Latest("created_at").Limit(3)
	}).
	Get(r)
```

<!-- A `Limit` or `Offset` applies to each user's posts, not to all the posts together, so every user gets three posts of their own. When you limit a load, also give it an order so that you choose which posts each user gets. -->
`Limit` 또는 `Offset`는 전체 게시물이 아니라 각 사용자의 게시물에 적용되므로, 사용자마다 자신의 게시물 세 개를 가져옵니다. 로드를 제한할 때는 각 사용자의 어떤 게시물을 가져올지 선택할 수 있도록 정렬 순서도 지정하세요.

<!-- If you pass a dotted name, the clauses apply only to the last relationship, and Laravel loads the relationships before it in full. For example, `WithQuery("posts.comments", ...)` loads every post of each user, but only the comments that match the clauses. -->
점으로 구분된 이름을 전달하면 절은 마지막 관계에만 적용되며, Laravel은 그 앞의 관계들을 모두 로드합니다. 예를 들어 `WithQuery("posts.comments", ...)`는 각 사용자의 모든 게시물을 로드하지만, 댓글은 절에 일치하는 것만 로드합니다.

<a name="counting-related-models"></a>
<!-- ### Counting related models -->
### Counting related models

<!-- Sometimes you need to know how many related models there are without loading them. For example, a list of posts might show how many comments each post has. Give the model a field named for the relationship followed by `Count`, and tag the field `model:"count"`: -->
관련 모델을 로드하지 않고 개수만 알아야 할 때도 있습니다. 예를 들어 게시물 목록에는 각 게시물의 댓글 수를 표시할 수 있습니다. 모델에 관계 이름 뒤에 `Count`를 붙인 이름의 필드를 추가하고, 해당 필드에 `model:"count"` 태그를 지정하세요:

```go
type Post struct {
	// ...

	Comments      []Comment `json:"comments,omitzero" model:"has_many"`
	CommentsCount int       `json:"comments_count" model:"count"`
}
```

<!-- Then pass the relationship to `WithCount`, and Laravel sets each post's `CommentsCount` field: -->
그런 다음 `WithCount`에 관계를 전달하면 Laravel이 각 게시물의 `CommentsCount` 필드를 설정합니다:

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
일부 댓글만 집계하려면 `WithCountQuery`를 사용하세요. `WithQuery`와 마찬가지로 관련 모델의 쿼리에 절을 추가하는 함수를 받습니다. 다음 쿼리는 각 게시물의 승인된 댓글 수를 집계합니다:

```go
posts, err := model.Query[models.Post]().
	WithCountQuery("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.Where("approved", "=", true)
	}).
	Get(r)
```

<!-- If a page should leave out a count that the query didn't load, declare the count field as an `*int` and tag it `json:"comments_count,omitzero"`. The field stays nil until a query counts the comments. -->
쿼리에서 로드하지 않은 개수를 페이지에서 제외해야 한다면, 개수 필드를 `*int`로 선언하고 `json:"comments_count,omitzero"` 태그를 지정하세요. 쿼리에서 댓글 수를 집계하기 전까지 필드는 nil로 유지됩니다.

<a name="sums-extremes-averages-and-existence"></a>
<!-- ### Sums, extremes, averages, and existence -->
### Sums, extremes, averages, and existence

<!-- Besides counting related models, you may add up, average, or pick the largest or smallest value of a related model's column without loading the related models. For example, a list of authors might show each author's total votes across their posts and when they last published. Give the model a field for each value, and tag the field with the function, the relationship, and the related model's column: -->
관련 모델의 개수를 집계하는 것 외에도, 관련 모델을 로드하지 않고 해당 모델의 열 값에 대한 합계나 평균을 구하거나 최댓값 또는 최솟값을 선택할 수 있습니다. 예를 들어 작성자 목록에는 각 작성자의 게시물 전체에 대한 총 투표 수와 마지막 게시 시점을 표시할 수 있습니다. 모델에 각 값을 위한 필드를 추가하고, 해당 필드의 태그에 함수, 관계, 관련 모델의 열을 지정하세요:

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
그런 다음 관계와 열을 `WithSum`, `WithAvg`, `WithMin` 또는 `WithMax`에 전달합니다. 관련 모델이 하나라도 존재하는지 확인하려면 관계를 `WithExists`에 전달합니다:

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
각 함수에는 결과를 저장할 수 있는 타입의 필드가 필요합니다. 다음 표에는 각 태그의 필드 타입과 사용자에게 게시물이 없을 때 필드에 저장되는 값이 나와 있습니다:

<!--
| Tag | Field | Without related models |
| --- | --- | --- |
| `sum=posts.votes` | An integer or a float | 0 |
| `avg=posts.votes` | A float, usually `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | The column's type, usually a pointer to it | `nil`, or the zero value |
| `exists=posts` | `bool` | `false` |
-->
| 태그 | 필드 | 관련 모델이 없는 경우 |
| --- | --- | --- |
| `sum=posts.votes` | 정수 또는 부동소수점 수 | 0 |
| `avg=posts.votes` | 부동소수점 타입, 일반적으로 `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | 열의 타입, 일반적으로 해당 타입에 대한 포인터 | `nil` 또는 제로 값 |
| `exists=posts` | `bool` | `false` |

<!-- Each aggregate runs one query, however many users there are. If the model has no field for an aggregate, Laravel panics and names the tag to add. To aggregate only some of the related rows, such as the votes on published posts, aggregate a [filtered relationship](#filtered-relationships), as in `sum=published_posts.votes`. -->
각 집계는 사용자 수에 관계없이 쿼리 하나를 실행합니다. 모델에 집계용 필드가 없으면 Laravel은 패닉을 발생시키고 추가해야 할 태그를 알려 줍니다. 게시된 게시물의 투표 수처럼 관련 행의 일부만 집계하려면 `sum=published_posts.votes`처럼 [filtered relationship](#filtered-relationships)을 집계하세요.

<a name="loading-into-models-you-already-have"></a>
<!-- ### Loading into models you already have -->
### Loading into models you already have

<!-- Sometimes you already have a model, such as a user from the route, and then need its relationships. Pass the model to `model.Load` with the relationship names, which may be dotted names like the names you pass to `With`: -->
라우트에서 가져온 사용자처럼 이미 모델이 있고, 나중에 해당 모델의 관계가 필요한 경우가 있습니다. 관계 이름과 함께 모델을 `model.Load`에 전달하세요. 관계 이름은 `With`에 전달하는 이름처럼 점으로 구분된 이름일 수 있습니다:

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
모델 슬라이스에 관계를 로드하려면 `model.LoadMany`을 사용하세요. `With`과 마찬가지로 슬라이스에 포함된 모델 수에 관계없이 관계마다 쿼리 하나를 실행합니다:

```go
err := model.LoadMany(r, users, "posts")
```

<!-- `Load` and `LoadMany` run their queries every time and replace whatever the relationship fields already hold. If some of your models may already hold a relationship, use `model.LoadMissing` or `model.LoadManyMissing` instead. For example, a helper might prepare a feed of posts with their authors, while some of its callers already loaded the authors with `With`. `LoadManyMissing` loads authors only into the posts whose `User` field is nil, and runs no query when every post already holds its author: -->
`Load`과 `LoadMany`은 매번 쿼리를 실행하고 관계 필드에 이미 들어 있는 값을 모두 대체합니다. 일부 모델에 관계가 이미 들어 있을 수 있다면 대신 `model.LoadMissing` 또는 `model.LoadManyMissing`을 사용하세요. 예를 들어 헬퍼가 작성자를 포함한 게시물 피드를 준비하는데, 일부 호출자는 이미 `With`로 작성자를 로드했을 수 있습니다. `LoadManyMissing`은 `User` 필드가 nil인 게시물에만 작성자를 로드하며, 모든 게시물에 작성자가 이미 들어 있으면 쿼리를 실행하지 않습니다:

```go
func withAuthors(ctx context.Context, posts []models.Post) error {
	return model.LoadManyMissing(ctx, posts, "user")
}
```

<!-- Because a loaded `belongs_to` or `has_one` relationship with no related model stays nil, `LoadMissing` and `LoadManyMissing` query for that relationship again. -->
로드된 `belongs_to` 또는 `has_one` 관계에 관련 모델이 없으면 nil로 유지되므로, `LoadMissing`와 `LoadManyMissing`은 해당 관계를 다시 쿼리합니다.

<!-- You may also count related models or [aggregate their columns](#sums-extremes-averages-and-existence) for a model you already have. `model.LoadCount` sets the model's count field as `WithCount` does in a query, and `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, and `LoadExists` set the aggregate fields. For example, this handler shows a user from the route with their `PostsCount` and the total votes on their posts: -->
이미 가지고 있는 모델의 관련 모델 수를 세거나 [aggregate their columns](#sums-extremes-averages-and-existence)할 수도 있습니다. `model.LoadCount`은 쿼리에서 `WithCount`가 하는 것처럼 모델의 개수 필드를 설정하고, `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, `LoadExists`은 집계 필드를 설정합니다. 예를 들어 이 핸들러는 라우트에서 가져온 사용자를 해당 사용자의 `PostsCount` 및 게시물의 총 투표 수와 함께 표시합니다:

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
이 함수들은 한 번에 하나의 모델에 로드합니다. 여러 모델을 읽을 때는 대신 쿼리에 `WithCount`과 다른 집계를 추가하여, 쿼리 하나로 모든 모델의 관련 모델 수를 세도록 하세요.

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Sometimes you want one model's related models with clauses of their own. For example, a post's page might show only its ten newest approved comments. `model.Related` starts a query of one model's related models. Its type argument is the related model, and it takes a pointer to the model and the relationship's name: -->
한 모델의 관련 모델을 별도의 조건절로 조회하고 싶은 경우가 있습니다. 예를 들어 게시물 페이지에서 승인된 댓글 중 최신 댓글 열 개만 표시할 수 있습니다. `model.Related`은 한 모델의 관련 모델을 조회하는 쿼리를 시작합니다. 타입 인수는 관련 모델이며, 모델을 가리키는 포인터와 관계 이름을 받습니다:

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
이 쿼리는 이미 이 게시물의 댓글만 포함하도록 제한된 [model query](models.md#retrieving-models)이므로, `Count`, `Pluck`, `With`를 비롯한 모든 절과 조회 메서드를 사용할 수 있습니다. 예를 들어, 다음 쿼리는 게시물의 승인된 댓글 수를 셉니다:

```go
approved, err := model.Related[models.Comment](&post, "comments").Where("approved", "=", true).Count(r)
```

<!-- `Related` works with every kind of relationship except `morph_to`. For example, `model.Related[models.Tag](&post, "tags")` queries the post's tags through the join table, and `model.Related[models.User](&post, "user").First(r)` reads the post's author. -->
`Related`는 `morph_to`를 제외한 모든 종류의 관계에서 작동합니다. 예를 들어, `model.Related[models.Tag](&post, "tags")`는 조인 테이블을 통해 게시물의 태그를 조회하고, `model.Related[models.User](&post, "user").First(r)`는 게시물의 작성자를 조회합니다.

<!-- Laravel joins your conditions to the condition that keeps this post's comments with `and`. A condition that you add with `OrWhere` would be joined with `or` instead, and would match other posts' comments too. To combine conditions with `or`, put them in a `WhereGroup`. For example, this query reads the post's approved comments and the signed-in user's own comments on the post: -->
Laravel은 이 게시물의 댓글만 포함하도록 제한하는 조건에 사용자가 지정한 조건을 `and`로 연결합니다. `OrWhere`로 추가한 조건은 대신 `or`로 연결되므로 다른 게시물의 댓글도 일치하게 됩니다. 조건을 `or`로 결합하려면 `WhereGroup` 안에 넣으세요. 예를 들어, 다음 쿼리는 게시물의 승인된 댓글과 로그인한 사용자가 해당 게시물에 직접 작성한 댓글을 조회합니다:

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
관련 모델이 있는 모델만 필요한 경우가 있습니다. 예를 들어, 작성자 페이지에는 게시물을 작성한 사용자만 나열할 수 있습니다. `Has`에 관계를 전달하세요. 게시물을 작성하지 않은 사용자를 찾으려면 `DoesntHave`를 사용하세요:

```go
authors, err := model.Query[models.User]().Has("posts").Get(r)
lurkers, err := model.Query[models.User]().DoesntHave("posts").Get(r)
```

<!-- To keep the models whose related models match conditions, use `WhereHas`. Like `WithQuery`, it takes a function that adds clauses to the related model's query. This query finds the users who have written a popular post: -->
관련 모델이 조건에 일치하는 모델만 포함하려면 `WhereHas`를 사용하세요. `WithQuery`와 마찬가지로 관련 모델의 쿼리에 절을 추가하는 함수를 받습니다. 다음 쿼리는 인기 있는 게시물을 작성한 사용자를 찾습니다:

```go
popular, err := model.Query[models.User]().
	WhereHas("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 100)
	}).
	Get(r)
```

<!-- `WhereDoesntHave` is the opposite of `WhereHas`. This table lists what each method keeps when you filter users by their posts: -->
`WhereDoesntHave`는 `WhereHas`의 반대입니다. 다음 표는 사용자의 게시물을 기준으로 필터링할 때 각 메서드가 어떤 사용자를 포함하는지 보여 줍니다:

<!--
| Method | Keeps the models that have |
| --- | --- |
| `Has("posts")` | At least one post |
| `WhereHas("posts", query)` | At least one post that `query` matches |
| `DoesntHave("posts")` | No posts |
| `WhereDoesntHave("posts", query)` | No post that `query` matches, which includes having no posts |
-->
| 메서드 | 다음을 가진 모델을 유지 |
| --- | --- |
| `Has("posts")` | 게시물이 하나 이상 있음 |
| `WhereHas("posts", query)` | `query` 일치하는 게시물이 하나 이상 있음 |
| `DoesntHave("posts")` | 게시물이 없음 |
| `WhereDoesntHave("posts", query)` | `query`에 일치하는 게시물이 없음(게시물이 전혀 없는 경우도 포함) |

<!-- A dotted name looks through each relationship in turn. For example, `Has("posts.comments")` keeps the users who have a post with at least one comment. -->
점으로 구분된 이름은 각 관계를 차례로 탐색합니다. 예를 들어, `Has("posts.comments")`는 댓글이 하나 이상 달린 게시물이 있는 사용자를 남깁니다.

<!-- Each of these methods joins its condition to the ones before it with `and`. To join it with `or` instead, use `OrHas`, `OrDoesntHave`, `OrWhereHas`, or `OrWhereDoesntHave`. For example, this query finds the users who have written a popular post or who have a `laravel.com` address: -->
이 메서드들은 각각 자신의 조건을 앞선 조건들과 `and`로 연결합니다. 대신 `or`로 연결하려면 `OrHas`, `OrDoesntHave`, `OrWhereHas` 또는 `OrWhereDoesntHave`를 사용하세요. 예를 들어, 다음 쿼리는 인기 게시물을 작성했거나 `laravel.com` 주소가 있는 사용자를 찾습니다:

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
이미 부모 모델을 가지고 있고, 게시물에서 시작하는 쿼리로 라우트에서 가져온 사용자의 게시물처럼 해당 부모에 속한 모델을 조회하고 싶을 때가 있습니다. `WhereBelongsTo`에 `belongs_to` 관계와 부모를 전달하면 게시물의 `user_id`를 사용자의 ID 또는 관계의 `owner_key`에 지정된 컬럼과 비교합니다:

```go
posts, err := model.Query[models.Post]().WhereBelongsTo("user", &user).Latest("created_at").Get(r)
```

<!-- `OrWhereBelongsTo` joins the condition with `or`, such as for the posts of either of two users. When you only need one parent's models, `model.Related[models.Post](&user, "posts")` reads the same rows from the user's side. -->
`OrWhereBelongsTo`는 두 사용자 중 어느 한 사용자의 게시물을 조회하는 경우처럼 조건을 `or`로 연결합니다. 한 부모의 모델만 필요하다면 `model.Related[models.Post](&user, "posts")`로 사용자 쪽에서 동일한 행을 읽을 수 있습니다.

<a name="filtering-by-the-number-of-related-models"></a>
<!-- ### Filtering by the number of related models -->
### Filtering by the number of related models

<!-- Sometimes one related model isn't enough. For example, a leaderboard might list only the users who have written three posts or more. Pass `HasCount` the relationship, an operator, and a count, and Laravel compares each user's number of posts with the count: -->
관련 모델이 하나만 있어서는 충분하지 않을 때도 있습니다. 예를 들어, 순위표에는 게시물을 세 개 이상 작성한 사용자만 표시할 수 있습니다. `HasCount`에 관계, 연산자, 개수를 전달하면 Laravel이 각 사용자의 게시물 수를 해당 개수와 비교합니다:

```go
prolific, err := model.Query[models.User]().HasCount("posts", ">=", 3).Get(r)
```

<!-- To count only some of the related models, use `WhereHasCount`, which also takes a function that adds clauses to the related model's query. This query finds the users who have at least three posts with more than 10 votes each: -->
관련 모델 중 일부만 세려면 `WhereHasCount`를 사용하세요. 이 메서드는 관련 모델의 쿼리에 절을 추가하는 함수도 받습니다. 다음 쿼리는 각각 10표를 초과하여 받은 게시물이 세 개 이상 있는 사용자를 찾습니다:

```go
popular, err := model.Query[models.User]().
	WhereHasCount("posts", ">=", 3, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 10)
	}).
	Get(r)
```

<!-- The operator may be `=`, `<>`, `<`, `<=`, `>`, or `>=`. If zero meets the comparison, as in `HasCount("posts", "<", 3)`, the query also keeps the users who have no posts at all. -->
연산자는 `=`, `<>`, `<`, `<=`, `>` 또는 `>=`일 수 있습니다. `HasCount("posts", "<", 3)`처럼 0이 비교 조건을 충족하면 쿼리는 게시물이 전혀 없는 사용자도 남깁니다.

<a name="creating-related-models"></a>
<!-- ## Creating related models -->
## Creating related models

<!-- When a reader comments on a post, the new comment's `post_id` column must hold the post's ID. Rather than set the ID yourself, you may create the comment through the post's `comments` relationship. Pass `model.CreateRelated` the post, the relationship's name, and the comment, and Laravel sets `post_id` before it creates the comment, as [`model.Create`](models.md#creating-models) would: -->
독자가 게시물에 댓글을 달면 새 댓글의 `post_id` 컬럼에는 게시물의 ID가 저장되어야 합니다. ID를 직접 설정하는 대신 게시물의 `comments` 관계를 통해 댓글을 생성할 수 있습니다. `model.CreateRelated`에 게시물, 관계 이름, 댓글을 전달하면 Laravel은 [`model.Create`](models.md#creating-models)와 마찬가지로 댓글을 생성하기 전에 `post_id`를 설정합니다:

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
이후 `comment`에는 새 ID와 `post_id` 값이 저장됩니다. 관계에서 `foreign_key=author_email,local_key=email`처럼 자체 키를 지정하면 Laravel은 대신 해당 열을 설정합니다. `model.CreateRelated`는 `has_one`, `has_many`, `belongs_to_many` 관계를 통해 작동합니다.

<!-- A `belongs_to` relationship works the other way, because the foreign key is on the model you're writing. To set a post's author, pass the user to `model.Associate`. It sets the post's `user_id` to the user's ID and puts a copy of the user in the post's `User` field. Then create or save the post as usual: -->
`belongs_to` 관계는 외래 키가 작성 중인 모델에 있으므로 반대 방향으로 작동합니다. 게시물의 작성자를 설정하려면 사용자를 `model.Associate`에 전달하세요. 이 함수는 게시물의 `user_id`를 사용자의 ID로 설정하고 게시물의 `User` 필드에 사용자의 복사본을 넣습니다. 그런 다음 평소처럼 게시물을 생성하거나 저장하세요:

```go
user := r.User[models.User]()

post := models.Post{Title: "Release notes"}
model.Associate(&post, "user", user)

if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- Through a `belongs_to_many` relationship, `model.CreateRelated` inserts the related model and the join row that links it in one transaction. For example, this code creates a tag and links it to the post. If inserting the join row fails, Laravel removes the new tag too: -->
`belongs_to_many` 관계를 통해 `model.CreateRelated`는 관련 모델과 이를 연결하는 조인 행을 하나의 트랜잭션으로 삽입합니다. 예를 들어, 다음 코드는 태그를 생성하고 게시물에 연결합니다. 조인 행 삽입이 실패하면 Laravel은 새 태그도 제거합니다:

```go
tag := models.Tag{Name: "Go"}
if err := model.CreateRelated(r, &post, "tags", &tag); err != nil {
	return web.Fail(err)
}
```

<!-- To create several related models at once, pass a slice to `model.CreateManyRelated`. Like [`model.CreateMany`](models.md#creating-many-models), it creates every model in one transaction, so if one insert fails, Laravel creates none of them: -->
여러 관련 모델을 한 번에 생성하려면 `model.CreateManyRelated`에 슬라이스를 전달하세요. [`model.CreateMany`](models.md#creating-many-models)와 마찬가지로 모든 모델을 하나의 트랜잭션으로 생성하므로, 삽입 하나가 실패하면 Laravel은 어떤 모델도 생성하지 않습니다:

```go
tags := []models.Tag{{Name: "Go"}, {Name: "Laravel"}}
if err := model.CreateManyRelated(r, &post, "tags", tags); err != nil {
	return web.Fail(err)
}
```

<!-- As with `model.Create`, each model you create through a relationship runs its `Creating` [hook](models.md#hooks) and dispatches its `model.Created` [event](models.md#events). -->
`model.Create`와 마찬가지로, 관계를 통해 생성하는 각 모델은 자신의 `Creating` [hook](models.md#hooks)를 실행하고 자신의 `model.Created` [event](models.md#events)를 디스패치합니다.

<a name="attaching-and-syncing-join-rows"></a>
<!-- ## Attaching and syncing join rows -->
## Attaching and syncing join rows

<!-- A `belongs_to_many` relationship links models through join rows, and your application decides when to add or remove those rows. For example, a post's edit form may let the author pick its tags. When the author saves the form, pass the picked tag IDs to `model.Sync`, and Laravel links the post to exactly those tags: -->
`belongs_to_many` 관계는 조인 행을 통해 모델을 연결하며, 애플리케이션이 해당 행을 추가하거나 제거할 시점을 결정합니다. 예를 들어, 게시물 편집 폼에서 작성자가 태그를 선택하도록 할 수 있습니다. 작성자가 폼을 저장할 때 선택한 태그 ID를 `model.Sync`에 전달하면 Laravel은 게시물을 정확히 해당 태그들에 연결합니다:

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
`model.Sync`는 관계의 조인 행을 쓰는 네 가지 함수 중 하나입니다. 각 함수는 컨텍스트, 모델 포인터, 관계 이름, 관련 모델의 ID를 받습니다. ID의 Go 타입은 조인 테이블의 키 열과 같습니다:

<!--
| Function | What it does |
| --- | --- |
| `model.Attach(ctx, &post, "tags", ids...)` | Inserts a join row for each ID |
| `model.Detach(ctx, &post, "tags", ids...)` | Deletes the join rows of the IDs, and returns how many it deleted |
| `model.Sync(ctx, &post, "tags", ids)` | Links exactly `ids`. It attaches the IDs that aren't linked, and detaches the linked IDs that aren't in `ids`, in a transaction |
| `model.Toggle(ctx, &post, "tags", ids)` | Detaches the IDs in `ids` that are linked, and attaches the others, in a transaction |
-->
| 함수 | 기능 |
| --- | --- |
| `model.Attach(ctx, &post, "tags", ids...)` | 각 ID에 대해 조인 행을 삽입합니다 |
| `model.Detach(ctx, &post, "tags", ids...)` | 해당 ID의 조인 행을 삭제하고 삭제한 행 수를 반환합니다 |
| `model.Sync(ctx, &post, "tags", ids)` | 정확히 `ids`만 연결합니다. 트랜잭션 내에서 연결되지 않은 ID를 연결하고, 연결된 ID 중 `ids`에 없는 ID의 연결을 해제합니다 |
| `model.Toggle(ctx, &post, "tags", ids)` | 트랜잭션 내에서 `ids`의 ID 중 연결된 ID는 연결을 해제하고, 나머지는 연결합니다 |

<!-- Sometimes a page adds or removes one tag at a time, such as a tag picker that saves each click. This handler adds one tag to a post, from a route such as `/posts/{post}/tags/{tag}`: -->
클릭할 때마다 저장하는 태그 선택기처럼, 페이지에서 한 번에 태그 하나를 추가하거나 제거하는 경우가 있습니다. 이 핸들러는 `/posts/{post}/tags/{tag}` 같은 라우트에서 게시물에 태그 하나를 추가합니다:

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
태그를 제거하는 핸들러도 같은 형태이지만, 대신 `model.Detach(r, &post, "tags", tag.ID)`를 호출합니다.

<!-- `Attach` inserts a join row even when the tag is already linked, and that insert fails on the join table's unique index. If some of the tags may already be linked, use `Sync` instead. To detach every tag, sync an empty list. -->
`Attach`는 태그가 이미 연결되어 있어도 조인 행을 삽입하며, 이 삽입은 조인 테이블의 고유 인덱스로 인해 실패합니다. 일부 태그가 이미 연결되어 있을 수 있다면 대신 `Sync`를 사용하세요. 모든 태그의 연결을 해제하려면 빈 목록을 동기화하세요.

<!-- `Sync` and `Toggle` return a `model.Changes`, whose `Attached` and `Detached` fields list the IDs that the call linked and unlinked. For example, you might notify the followers of each newly added tag: -->
`Sync`와 `Toggle`는 `model.Changes`를 반환하며, 이 값의 `Attached` 및 `Detached` 필드에는 해당 호출이 연결하거나 연결을 해제한 ID가 나열됩니다. 예를 들어 새로 추가된 각 태그의 팔로워에게 알림을 보낼 수 있습니다:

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
조인 테이블에는 두 키 외에도 다른 정보가 저장되는 경우가 많습니다. 예를 들어 사용자가 각 역할을 특정 수준으로 보유할 수 있으므로, `role_user`에는 `user_id` 및 `role_id` 외에 `level` 열이 있습니다. 관리자가 사용자에게 역할을 부여할 때 관리자 페이지에서 수준도 설정합니다. `model.AttachWith`와 `model.SyncWith`는 각 관련 모델의 ID를 해당 조인 행의 열 값에 매핑하는 맵을 받습니다:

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
`SyncWith`는 삽입하는 조인 행과 유지하는 조인 행에 각 ID의 열 값을 기록합니다. 따라서 모든 역할을 각 수준과 함께 전송하는 폼은 역할을 연결하면서 수준도 업데이트합니다. `Sync`와 마찬가지로 `SyncWith`는 `model.Changes`를 반환합니다. 이 예제에서 `owner`와 `editor`는 `models.Role` 값입니다:

```go
changes, err := model.SyncWith(r, &user, "roles", map[int64]db.Values{
	owner.ID:  {"level": "owner"},
	editor.ID: {"level": "member"},
})
```

<!-- To change the columns of one join row, pass the related model's ID and the new column values to `model.UpdateJoinRow`. If the user doesn't hold the role, `UpdateJoinRow` changes nothing: -->
조인 행 하나의 열을 변경하려면 관련 모델의 ID와 새 열 값을 `model.UpdateJoinRow`에 전달하세요. 사용자가 해당 역할을 보유하고 있지 않으면 `UpdateJoinRow`는 아무것도 변경하지 않습니다:

```go
err := model.UpdateJoinRow(r, &user, "roles", owner.ID, db.Values{"level": "member"})
```

<!-- The `db.Values` map may name any column of the join table. If you'd like Laravel to set a join row's `created_at` and `updated_at` columns, declare `CreatedAt` and `UpdatedAt` fields on the relationship's join row, as the next section shows. -->
`db.Values` 맵에는 조인 테이블의 어떤 열이든 지정할 수 있습니다. Laravel이 조인 행의 `created_at` 및 `updated_at` 열을 설정하도록 하려면, 다음 섹션에 나오는 것처럼 관계의 조인 행에 `CreatedAt` 및 `UpdatedAt` 필드를 선언하세요.

<a name="reading-join-row-columns"></a>
<!-- ## Reading join-row columns -->
## Reading join-row columns

<!-- Once a join row holds a user's level, the admin page will want to show each of the user's roles with that level. To read join-row columns along with the related models, declare two structs. The first struct has a field for each join-row column you use. The second struct is the relationship's element type, which embeds the related model and holds the join row in a field tagged `model:"join"`: -->
조인 행에 사용자의 등급이 저장되면 관리 페이지에서는 사용자의 각 역할과 해당 등급을 함께 표시하려고 할 것입니다. 관련 모델과 함께 조인 행의 열을 읽으려면 구조체 두 개를 선언하세요. 첫 번째 구조체에는 사용하는 각 조인 행 열에 대응하는 필드가 있습니다. 두 번째 구조체는 관계의 요소 타입으로, 관련 모델을 임베딩하고 `model:"join"` 태그가 지정된 필드에 조인 행을 담습니다:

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
조인 행의 필드는 모델의 필드와 같은 방식으로 열에 매핑되므로 `CreatedAt`는 `created_at`를 읽습니다. 필요한 열만 나열하세요. 키 열인 `user_id`와 `role_id`도 필드로 포함할 수 있습니다.

<!-- As on a model, `CreatedAt` and `UpdatedAt` fields turn on timestamps. When the relationship's write functions insert a join row, they set both columns, and when they change a join row, they set `updated_at`, unless you pass your own value for the column. A relationship whose field holds plain `[]Role` declares no join row, so its writes leave these columns alone. -->
모델에서와 마찬가지로 `CreatedAt`와 `UpdatedAt` 필드는 타임스탬프를 활성화합니다. 관계의 쓰기 함수는 조인 행을 삽입할 때 두 열을 모두 설정하고, 조인 행을 변경할 때는 `updated_at`를 설정합니다. 단, 해당 열에 사용할 값을 직접 전달하면 그 값을 사용합니다. 필드에 일반 `[]Role`를 담는 관계는 조인 행을 선언하지 않으므로 쓰기 작업 시 이 열들을 그대로 둡니다.

<!-- Then give the relationship field the element type. The relationship still reads the `roles` table, with `role_user` as its join table: -->
그런 다음 관계 필드에 해당 요소 타입을 지정하세요. 관계는 여전히 `role_user`를 조인 테이블로 사용하여 `roles` 테이블을 읽습니다:

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Roles []UserRole `json:"roles,omitzero" model:"belongs_to_many"`
}
```

<!-- When you load the relationship, Laravel reads each role's join row along with the role. Because a `UserRole` embeds a `Role`, you may read the role's fields directly, and read the join row from its `Join` field: -->
관계를 로드하면 Laravel은 각 역할과 함께 해당 역할의 조인 행을 읽습니다. `UserRole`는 `Role`를 임베딩하므로 역할의 필드를 직접 읽을 수 있으며, `Join` 필드에서 조인 행을 읽을 수 있습니다:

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
`models.Role`를 받는 함수나 `model.Update` 같은 쓰기 작업에 역할을 전달하려면 `role.Role`를 전달하세요.

<!-- Sometimes you want a user's roles with their join rows without loading the roles into the user, such as to show one page of a long list. Pass the element type to `model.Related`. This works on every `belongs_to_many` relationship, including one whose field holds plain `[]Role`. So if only a few pages need the join rows, the relationship field may stay `[]Role`: -->
긴 목록의 한 페이지를 표시하는 경우처럼, 역할을 사용자에 로드하지 않고 사용자의 역할과 해당 조인 행을 함께 가져오고 싶을 때가 있습니다. `model.Related`에 요소 타입을 전달하세요. 이 방식은 필드에 일반 `[]Role`를 담는 관계를 포함하여 모든 `belongs_to_many` 관계에서 작동합니다. 따라서 몇몇 페이지에서만 조인 행이 필요하다면 관계 필드는 `[]Role`로 유지해도 됩니다:

```go
roles, err := model.Related[models.UserRole](&user, "roles").
	OrderBy("name").
	Paginate(r, r.Page(15))
```

<!-- The query reads the `roles` table, but its read methods, such as `Get`, `First`, `Find`, `ChunkByID`, and the paginators, return `UserRole` values. You may still read plain roles with `model.Related[models.Role]`. -->
쿼리는 `roles` 테이블을 읽지만, `Get`, `First`, `Find`, `ChunkByID` 같은 읽기 메서드와 페이지네이터는 `UserRole` 값을 반환합니다. `model.Related[models.Role]`를 사용하면 여전히 일반 역할을 읽을 수 있습니다.

<a name="filtering-and-ordering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- Sometimes you need only the related models whose join rows match a condition, such as the roles a user owns. A query of a `belongs_to_many` relationship joins the join table, so you may use the join table's columns in clauses when you prefix them with the table's name, as in `role_user.level`. This works in `model.Related` queries and in the functions you pass to `WithQuery`, `WithCountQuery`, and `WhereHas`. For example, this query loads each user's owner roles, newest first: -->
사용자가 소유한 역할처럼 조인 행이 조건과 일치하는 관련 모델만 필요한 경우가 있습니다. `belongs_to_many` 관계의 쿼리는 조인 테이블을 조인하므로, `role_user.level`처럼 테이블 이름을 접두사로 붙이면 절에서 조인 테이블의 열을 사용할 수 있습니다. 이는 `model.Related` 쿼리와 `WithQuery`, `WithCountQuery`, `WhereHas`에 전달하는 함수에서 사용할 수 있습니다. 예를 들어, 다음 쿼리는 각 사용자가 소유한 역할을 최신순으로 로드합니다:

```go
users, err := model.Query[models.User]().
	WithQuery("roles", func(q *model.Builder[models.UserRole]) *model.Builder[models.UserRole] {
		return q.Where("role_user.level", "=", "owner").Latest("role_user.created_at")
	}).
	Get(r)
```

<!-- To check one user's level without loading their roles, such as in an [ability that queries the database](authorization.md#abilities-that-query-the-database), filter the relationship's query. This query checks whether the user owns the `billing` role: -->
[ability that queries the database](authorization.md#abilities-that-query-the-database)에서와 같이 역할을 로드하지 않고 한 사용자의 수준을 확인하려면 관계 쿼리를 필터링하세요. 다음 쿼리는 사용자가 `billing` 역할을 소유하고 있는지 확인합니다:

```go
isOwner, err := model.Related[models.Role](&user, "roles").
	Where("name", "=", "billing").
	Where("role_user.level", "=", "owner").
	Exists(r)
```

<!-- To find the users who own any role, filter `WhereHas` by the join table's column: -->
역할을 하나라도 소유한 사용자를 찾으려면 조인 테이블의 열로 `WhereHas`를 필터링하세요:

```go
owners, err := model.Query[models.User]().
	WhereHas("roles", func(q *model.Builder[models.Role]) *model.Builder[models.Role] {
		return q.Where("role_user.level", "=", "owner")
	}).
	Get(r)
```

<!-- Laravel reads a column name without a table prefix as a column of the related model, and checks the name against the model's fields. Laravel doesn't check the names of join-table columns, so a misspelled join-table column fails when the database runs the query. -->
Laravel은 테이블 접두사가 없는 열 이름을 관련 모델의 열로 해석하고, 해당 이름을 모델의 필드와 대조하여 확인합니다. Laravel은 조인 테이블의 열 이름을 확인하지 않으므로, 조인 테이블의 열 이름에 오타가 있으면 데이터베이스가 쿼리를 실행할 때 실패합니다.

<a name="polymorphic-relationships"></a>
<!-- ## Polymorphic relationships -->
## Polymorphic relationships

<!-- Sometimes one kind of model belongs to more than one kind of parent. For example, your application might let users comment on both blog posts and videos. Rather than keep a separate comments table for each kind of parent, a polymorphic relationship keeps every comment in one `comments` table. Each row says which kind of model the comment belongs to, and the key of that model. -->
한 종류의 모델이 여러 종류의 부모에 속하는 경우가 있습니다. 예를 들어, 애플리케이션에서 사용자가 블로그 게시물과 동영상 모두에 댓글을 달 수 있도록 할 수 있습니다. 다형성 관계는 부모 종류별로 별도의 댓글 테이블을 유지하는 대신 모든 댓글을 하나의 `comments` 테이블에 저장합니다. 각 행은 댓글이 속한 모델의 종류와 해당 모델의 키를 나타냅니다.

<!-- The `comments` table holds a type column and a key column for the parent. In the table's migration, the schema builder's `Morphs` method adds both columns and an index on the pair: -->
`comments` 테이블에는 부모의 유형 열과 키 열이 있습니다. 이 테이블의 마이그레이션에서 스키마 빌더의 `Morphs` 메서드는 두 열과 이 열 쌍에 대한 인덱스를 추가합니다:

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
`Morphs("commentable")`는 문자열인 `commentable_type`와 큰 정수인 `commentable_id`를 추가합니다. 부모의 키가 UUID 또는 ULID이면 `UUIDMorphs` 또는 `ULIDMorphs`를 사용하고, 행이 아무것에도 속하지 않을 수 있으면 `Nullable` 형태를 사용하세요.

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- A comment's parent may be a post or a video, so the comment's relationship field holds an interface that both `*Post` and `*Video` implement. Declare the interface beside the `Comment` model, give the interface an unexported method, and tag the field `model:"morph_to"`: -->
댓글의 부모는 게시물 또는 동영상일 수 있으므로, 댓글의 관계 필드는 `*Post`와 `*Video`가 모두 구현하는 인터페이스를 담습니다. `Comment` 모델 옆에 인터페이스를 선언하고, 인터페이스에 외부로 공개되지 않는 메서드를 정의한 다음, 필드에 `model:"morph_to"` 태그를 지정하세요:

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
그런 다음 각 부모 모델에 인터페이스의 메서드를 추가합니다. 이 메서드가 있으면 댓글의 부모로 다른 모델을 설정하려고 할 때 컴파일러가 이를 거부합니다:

```go
// models/post.go
func (*Post) commentable() {}
```

```go
// models/video.go
func (*Video) commentable() {}
```

<!-- A `morph_to` field reads the two columns named after the field, so `Commentable` reads `commentable_type` and `commentable_id`. If those columns are nullable, make both column fields pointers, `*string` and `*int64`. -->
`morph_to` 필드는 해당 필드의 이름을 기반으로 명명된 두 컬럼을 읽으므로, `Commentable`는 `commentable_type`와 `commentable_id`를 읽습니다. 이 컬럼들이 null을 허용한다면 두 컬럼 필드를 모두 포인터인 `*string`와 `*int64`로 만드세요.

<!-- The type column stores each model's morph name. By default, a model's morph name is its type's name in snake case, so a comment on a `Post` stores `post` and a comment on a `BlogPost` stores `blog_post`. Renaming a Go type therefore changes the name its rows need. To keep a name that rows already hold, such as after you rename `Clip` to `Video`, give the model a `MorphName` method: -->
타입 컬럼은 각 모델의 morph 이름을 저장합니다. 기본적으로 모델의 morph 이름은 타입 이름을 스네이크 케이스로 변환한 것이므로, `Post`에 달린 댓글은 `post`를 저장하고 `BlogPost`에 달린 댓글은 `blog_post`를 저장합니다. 따라서 Go 타입의 이름을 바꾸면 해당 행에 필요한 이름도 바뀝니다. `Clip`의 이름을 `Video`로 바꾼 경우처럼 행에 이미 저장된 이름을 유지하려면 모델에 `MorphName` 메서드를 추가하세요:

```go
func (Video) MorphName() string { return "clip" }
```

<!-- Go can't list the types that implement an interface, so you list every model that a type column may name in the `Morphs` field of your application's options, in `bootstrap/app.go`. Each `morph_to` relationship reads the models in `Morphs` that implement its interface: -->
Go는 인터페이스를 구현하는 타입을 나열할 수 없으므로, `bootstrap/app.go`에 있는 애플리케이션 옵션의 `Morphs` 필드에 타입 컬럼이 가리킬 수 있는 모든 모델을 나열해야 합니다. 각 `morph_to` 관계는 `Morphs`에 있는 모델 중 해당 인터페이스를 구현하는 모델을 읽습니다:

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Morphs: []any{models.Post{}, models.Video{}},
}
```

<!-- If a row's type column holds a name that no model in `Morphs` uses, reading that row fails with an error. -->
행의 타입 컬럼에 `Morphs`의 어떤 모델도 사용하지 않는 이름이 저장되어 있으면 해당 행을 읽을 때 오류가 발생하며 실패합니다.

<!-- Then declare the other side of the relationship on each parent. A `morph_many` field's `name` option names the `morph_to` relationship on the related model, so `name=commentable` refers to `Comment`'s `Commentable` field: -->
그런 다음 각 부모에 관계의 반대쪽을 선언합니다. `morph_many` 필드의 `name` 옵션은 관련 모델의 `morph_to` 관계 이름을 지정하므로, `name=commentable`는 `Comment`의 `Commentable` 필드를 가리킵니다:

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
`morph_one` 관계는 게시물의 표지 이미지처럼 부모에 관련 행이 최대 하나만 있을 때 `morph_many`와 같은 패턴을 따릅니다. 이 예제에서 `Comment`에 `Commentable`가 있는 것처럼, `Image`에는 `ImageableType` 및 `ImageableID` 필드와 `Imageable`라는 이름의 `morph_to` 필드가 있습니다.

<!-- You may use `morph_many` and `morph_one` relationships with `With`, `Has`, `WhereHas`, `WithCount`, `model.Related`, and `model.CreateRelated`, as you would `has_many` and `has_one` relationships. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same ID. -->
`has_many` 및 `has_one` 관계와 마찬가지로, `morph_many` 및 `morph_one` 관계를 `With`, `Has`, `WhereHas`, `WithCount`, `model.Related`, `model.CreateRelated`와 함께 사용할 수 있습니다. 이 관계들은 타입 컬럼에 부모의 morph 이름이 저장된 행만 읽으므로, 동영상의 댓글이 같은 ID를 가진 게시물 아래에 표시되는 일은 없습니다.

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- You load a `morph_to` relationship with `With`, as you load any other relationship. For example, a page of recent comments might show the title of the post or the name of the video under each comment. Because the `Commentable` field holds a pointer to either kind of parent, use a type switch to reach the model: -->
다른 관계를 로드할 때와 마찬가지로 `With`을 사용하여 `morph_to` 관계를 로드합니다. 예를 들어 최근 댓글 페이지에서는 각 댓글 아래에 게시물 제목이나 동영상 이름을 표시할 수 있습니다. `Commentable` 필드는 두 종류의 부모 중 하나를 가리키는 포인터를 담으므로, 타입 스위치를 사용하여 모델에 접근하세요:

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
Laravel은 댓글이 참조하는 타입마다 쿼리를 하나씩 실행하므로, 게시물과 동영상의 댓글 50개를 로드하려면 쿼리 세 개가 필요합니다. 댓글의 부모가 삭제된 경우 해당 댓글의 `Commentable`은 nil로 로드됩니다.

<!-- Each kind of parent has relationships of its own, such as a post's author or a video's channel. To load those relationships, call `WithQuery` once for each parent model whose relationships you need. Laravel runs each function only on the query for that function's model: -->
각 종류의 부모에는 게시물의 작성자나 동영상의 채널처럼 고유한 관계가 있습니다. 이러한 관계를 로드하려면 관계가 필요한 부모 모델마다 `WithQuery`을 한 번씩 호출하세요. Laravel은 각 함수를 해당 함수의 모델에 대한 쿼리에서만 실행합니다:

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
각 종류의 부모에는 서로 다른 관계가 있으므로, 점으로 구분된 이름은 `morph_to` 관계를 넘어갈 수 없습니다. 따라서 `With("commentable.user")`은 패닉을 발생시키고 `WithQuery`을 사용하도록 안내합니다. `model.Load` 및 `model.LoadMissing`으로 `morph_to` 관계를 로드할 수도 있습니다.

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- You may filter by a `morph_to` relationship as you filter by other relationships. `Has("commentable")` keeps the comments whose parent still exists, and `DoesntHave("commentable")` keeps the comments whose parent doesn't. To filter by the parent's columns, pass `WhereHas` a function that takes one parent model's builder. `WhereHas` then keeps only the comments on that kind of model. For example, this query finds the comments on posts whose titles mention Go, and skips every comment on a video: -->
다른 관계로 필터링할 때와 마찬가지로 `morph_to` 관계로 필터링할 수 있습니다. `Has("commentable")`은 부모가 여전히 존재하는 댓글을 남기고, `DoesntHave("commentable")`은 부모가 존재하지 않는 댓글을 남깁니다. 부모의 컬럼으로 필터링하려면 부모 모델 하나의 빌더를 인수로 받는 함수를 `WhereHas`에 전달하세요. 그러면 `WhereHas`은 해당 종류의 모델에 달린 댓글만 남깁니다. 예를 들어 다음 쿼리는 제목에 Go가 언급된 게시물의 댓글을 찾고, 동영상의 모든 댓글은 건너뜁니다:

```go
aboutGo, err := model.Query[models.Comment]().
	WhereHas("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("title", "like", "%Go%")
	}).
	Get(r)
```

<!-- To find the comments on one model you already have, query from the parent's side with `model.Related[models.Comment](&post, "comments")`, or pass the parent to `WhereBelongsTo`, which compares both the type column and the key column, so a video with the post's ID doesn't match: -->
이미 가지고 있는 모델 하나에 달린 댓글을 찾으려면 `model.Related[models.Comment](&post, "comments")`으로 부모 쪽에서 쿼리하거나, 부모를 `WhereBelongsTo`에 전달하세요. 후자는 타입 컬럼과 키 컬럼을 모두 비교하므로 게시물과 ID가 같은 동영상은 일치하지 않습니다:

```go
comments, err := model.Query[models.Comment]().WhereBelongsTo("commentable", &post).Get(r)
```

<!-- To filter by the kind of parent without a model in hand, compare the type column with the morph name that `model.MorphName` returns. This query finds every comment on a video: -->
모델을 가지고 있지 않은 상태에서 부모의 종류로 필터링하려면 타입 컬럼을 `model.MorphName`이 반환하는 모프 이름과 비교하세요. 다음 쿼리는 동영상에 달린 모든 댓글을 찾습니다:

```go
onVideos, err := model.Query[models.Comment]().
	Where("commentable_type", "=", model.MorphName[models.Video]()).
	Get(r)
```

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- When you [create a comment through its parent's relationship](#creating-related-models), Laravel sets both the type column and the key column. For example, this code creates a comment on a post: -->
[create a comment through its parent's relationship](#creating-related-models)을 수행하면 Laravel이 타입 컬럼과 키 컬럼을 모두 설정합니다. 예를 들어 다음 코드는 게시물에 댓글을 생성합니다:

```go
comment := models.Comment{Body: form.Body}
if err := model.CreateRelated(r, &post, "comments", &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To set the parent directly, pass any model that implements the interface to `model.Associate`. It sets the type and key columns and puts a copy of the parent in the `Commentable` field, so reading `comment.Commentable` afterward runs no query: -->
부모를 직접 설정하려면 인터페이스를 구현하는 모델을 `model.Associate`에 전달하세요. 이 함수는 타입 및 키 컬럼을 설정하고 부모의 복사본을 `Commentable` 필드에 넣으므로, 이후 `comment.Commentable`을 읽을 때 쿼리가 실행되지 않습니다:

```go
comment := models.Comment{Body: "Great video!"}
model.Associate(&comment, "commentable", &video)

if err := model.Create(r, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To move a comment to another parent, associate the new parent and then save the comment with `model.Save(r, &comment)`. -->
댓글을 다른 부모로 옮기려면 새 부모를 연결한 다음 `model.Save(r, &comment)`으로 댓글을 저장하세요.

<!-- Sometimes a form names the parent. For example, an image's edit form might let the user pick the post or user that owns the image from a list. Take the parent's type and key as form fields, and find the parent with `model.FindMorph`. Its type argument is the `morph_to` relationship's interface, and it only finds models in `Morphs` that implement that interface: -->
폼에서 부모를 지정하는 경우도 있습니다. 예를 들어 이미지 편집 폼에서 사용자가 이미지를 소유한 게시물이나 사용자를 목록에서 선택하도록 할 수 있습니다. 부모의 타입과 키를 폼 필드로 받고, `model.FindMorph`으로 부모를 찾으세요. 타입 인자는 `morph_to` 관계의 인터페이스이며, `Morphs`에 있는 모델 중 해당 인터페이스를 구현하는 모델만 찾습니다:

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
타입이 해당 인터페이스의 모델 중 어느 것도 가리키지 않거나, 해당 모델에 그 키를 가진 행이 없으면 `FindMorph`은 `*db.NotFoundError`을 반환합니다. 이 오류를 `web.Fail`에 전달하면 404으로 응답합니다.

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. For example, a post may have many tags and a video may have many tags, while each tag may be on many posts and many videos. One `taggables` join table holds every link. Each row holds the tag's key, along with the type and key of the model that the tag is on: -->
태그는 다형성 다대다 관계의 일반적인 사용 사례입니다. 예를 들어 게시물 하나에 여러 태그가 있고 동영상 하나에도 여러 태그가 있을 수 있으며, 각 태그는 여러 게시물과 여러 동영상에 붙을 수 있습니다. 하나의 `taggables` 조인 테이블이 모든 연결을 저장합니다. 각 행은 태그의 키와 함께 태그가 붙은 모델의 타입과 키를 저장합니다:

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
태그를 붙일 수 있는 각 모델은 `morph_to_many` 관계를 선언하고, `Tag` 모델은 태그를 붙이는 각 타입에 대해 `morphed_by_many` 관계를 하나씩 선언합니다. `name` 옵션은 조인 테이블의 타입 및 키 컬럼에 붙는 접두사이므로, `name=taggable`는 `taggable_type`과 `taggable_id`을 읽습니다:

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
기본적으로 조인 테이블의 이름은 `name`의 복수형이므로, `taggable`는 `taggables`가 됩니다. 태그 컬럼의 이름은 태그 모델 이름을 스네이크 케이스로 변환한 뒤 `_id`를 붙인 것이므로, `Tag`는 `tag_id`를 읽습니다. 테이블이나 컬럼의 이름이 다르면 `table`을 설정하고, `morph_to_many`에 `related_column`을 설정하거나 `morphed_by_many`에 `parent_column`을 설정하세요. 이 관계의 양쪽은 각자의 필드에 모델 타입을 명시하므로, 인터페이스나 `Morphs`의 항목이 필요하지 않습니다.

<!-- These relationships work as [`belongs_to_many`](#belongs-to-many) relationships do, including an element type that [holds the join row](#reading-join-row-columns). They read only the join rows that hold the model's morph name. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, and `CreateRelated` write the `taggable_type` column for you, so syncing a post's tags never touches a video's tags: -->
이 관계들은 [holds the join row](#reading-join-row-columns) 요소 타입을 포함하여 [`belongs_to_many`](#belongs-to-many) 관계와 동일하게 동작합니다. 모델의 morph 이름을 담고 있는 조인 행만 읽습니다. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, `CreateRelated`이 `taggable_type` 컬럼을 자동으로 기록하므로, 게시물의 태그를 동기화해도 동영상의 태그에는 전혀 영향을 주지 않습니다:

```go
if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
	return web.Fail(err)
}
```

<a name="relationships-in-json"></a>
<!-- ## Relationships in JSON -->
## Relationships in JSON

<!-- When you return a model as JSON, each loaded relationship encodes under its field's `json` name. So a page gets the related models without a response struct of its own. Because an unloaded relationship is nil, `omitzero` in the `json` tag leaves it out, and the page gets only the relationships you loaded. A loaded relationship with no models encodes as `[]`: -->
모델을 JSON으로 반환하면 로드된 각 관계는 해당 필드의 `json` 이름으로 인코딩됩니다. 따라서 페이지는 별도의 응답 구조체 없이 관련 모델을 받습니다. 로드되지 않은 관계는 nil이므로 `json` 태그의 `omitzero`이 해당 관계를 제외하여 페이지는 로드한 관계만 받습니다. 로드되었지만 모델이 없는 관계는 `[]`로 인코딩됩니다:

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
로드되었지만 관련 모델이 없는 `belongs_to` 또는 `has_one` 관계도 nil이므로 `omitzero`이 해당 관계 역시 제외합니다. `omitzero`이 없으면 로드되지 않은 모든 관계는 `null`로 인코딩됩니다.

<!-- A loaded `morph_to` relationship encodes as the model it holds, without a field that names the model's type. To tell which kind of model the parent is, read the comment's type column, such as `"commentable_type":"clip"` for a video: -->
로드된 `morph_to` 관계는 모델의 타입을 나타내는 필드 없이 해당 관계가 보유한 모델로 인코딩됩니다. 부모가 어떤 종류의 모델인지 확인하려면 댓글의 타입 컬럼을 읽으세요. 예를 들어 동영상의 경우 `"commentable_type":"clip"`입니다:

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```
