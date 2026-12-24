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
데이터베이스 테이블은 서로 관련되어 있는 경우가 많습니다. 예를 들어 블로그 게시물은 이를 작성한 사용자에게 속하며, 여러 댓글이 달릴 수 있습니다. 관계를 사용하면 이러한 연결을 [models](models.md)에 한 번 선언할 수 있습니다. 그런 다음 조인 쿼리를 직접 작성하지 않고도 관련 모델을 로드하고, 관련 모델을 기준으로 필터링하고, 관련 모델을 생성할 수 있습니다.

<!-- A relationship is a field of a model with a `model` tag that names the kind of relationship. For example, this `Post` belongs to a user and has many comments: -->
연관관계는 종류를 지정하는 `model` 태그가 붙은 모델 필드입니다. 예를 들어 다음 `Post`는 사용자에게 속하며 여러 댓글을 가집니다:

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
연관관계를 선언하면 모델을 조회할 때 [eager-load](#eager-loading)할 수 있습니다. 다음 핸들러는 게시물과 작성자, 댓글을 함께 로드한 뒤 작성자와 댓글을 게시물 자체의 필드로 읽습니다:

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
관계 필드를 읽어도 내부적으로 쿼리가 실행되는 일은 없습니다. 필요한 관계는 `With`로 미리 로드하거나 `model.Related`로 직접 쿼리하며, 모든 쿼리는 `r`와 같은 컨텍스트를 받습니다. 따라서 코드가 어디에서 데이터베이스와 통신하는지 항상 확인할 수 있으며, 게시물을 순회하는 루프가 각 게시물마다 몰래 쿼리를 실행할 수 없습니다.

<a name="declaring-relationships"></a>
<!-- ## Declaring relationships -->
## Declaring relationships

<!-- Each kind of relationship holds either one related model or many of them. For example, a post has one author but many comments, so its `User` field is a pointer and its `Comments` field is a slice. To declare a relationship, tag a field with the kind of relationship and give the field the type that this table lists: -->
각 관계 유형은 하나 또는 여러 개의 관련 모델을 담습니다. 예를 들어 게시물에는 작성자가 한 명이지만 댓글은 여러 개이므로, `User` 필드는 포인터이고 `Comments` 필드는 슬라이스입니다. 관계를 선언하려면 필드에 관계 유형을 나타내는 태그를 지정하고, 이 표에 나열된 타입을 해당 필드에 지정하세요:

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
| 태그 | 필드 타입 | 포함 대상 |
| --- | --- | --- |
| `model:"has_one"` | `*Profile` | 외래 키가 이 모델을 참조하는 모델 |
| `model:"has_many"` | `[]Comment` | 외래 키가 이 모델을 참조하는 모델들 |
| `model:"belongs_to"` | `*User` | 이 모델의 외래 키가 참조하는 모델 |
| `model:"belongs_to_many"` | `[]Tag` | 조인 테이블이 이 모델에 연결하는 모델들 |
| `model:"has_one_through,through=car.owner"` | `*Owner` | 다른 관계를 통해 도달하는 모델(예: 정비사의 자동차 소유자) |
| `model:"has_many_through,through=environments.deployments"` | `[]Deployment` | 다른 관계를 통해 접근하는 모델들(예: 프로젝트 환경의 배포들) |
| `model:"morph_to"` | `Commentable`, 인터페이스 | 이 모델의 타입 및 키 열이 참조하는 모델로, 여러 타입 중 하나일 수 있음 |
| `model:"morph_one,name=imageable"` | `*Image` | 타입 및 키 열이 이 모델을 참조하는 모델 |
| `model:"morph_many,name=commentable"` | `[]Comment` | 타입 및 키 열이 이 모델을 참조하는 모델들 |
| `model:"morph_to_many,name=taggable"` | `[]Tag` | 다형성 조인 테이블이 이 모델에 연결하는 모델들 |
| `model:"morphed_by_many,name=taggable"` | `[]Post` | 다형성 조인 테이블이 이 모델에 연결하는 한 가지 유형의 모델들 |

<!-- The `morph` kinds are [polymorphic relationships](#polymorphic-relationships), which refer to more than one kind of model, such as a comment on either a post or a video. -->
`morph` 계열은 게시물이나 동영상에 달린 댓글처럼 둘 이상의 모델 종류를 참조하는 [polymorphic relationships](#polymorphic-relationships)입니다.

<!-- A relationship field isn't a database column, so a query leaves the field empty until you ask for the relationship with [eager loading](#eager-loading). A relationship's name is its field's name in snake case, as a column's name is, so `Comments` is `comments` and `BlogPosts` is `blog_posts`. You pass that name to `With`, `Has`, and the other methods on this page. If you misspell a relationship's name, Laravel panics and lists the relationships the model does have: -->
연관관계 필드는 데이터베이스 컬럼이 아니므로 [eager loading](#eager-loading)으로 요청하기 전까지 쿼리는 필드를 비워 둡니다. 연관관계 이름은 컬럼 이름과 마찬가지로 필드 이름의 스네이크 케이스입니다. 따라서 `Comments`는 `comments`, `BlogPosts`는 `blog_posts`입니다. 이 이름을 `With`, `Has` 및 이 페이지의 다른 메서드에 전달합니다. 이름의 철자를 잘못 쓰면 Laravel은 패닉을 발생시키고 모델에 실제로 있는 연관관계를 나열합니다:

```text
model: Post has no relationship "coments": its relationships are user, comments
```

<!-- Relationships follow Laravel's naming conventions for keys and tables. If your columns have other names, you may name them in the tag after the kind and a comma, as in `model:"belongs_to,foreign_key=author_id"`. -->
연관관계는 키와 테이블에 Laravel의 명명 규칙을 따릅니다. 컬럼 이름이 다르면 `model:"belongs_to,foreign_key=author_id"`처럼 태그의 종류 뒤에 쉼표로 구분하여 지정할 수 있습니다.

<a name="has-one-and-has-many"></a>
<!-- ### Has one and has many -->
### Has one and has many

<!-- A `has_many` relationship connects a model to any number of related rows. For example, a user has many posts, and each post's `user_id` column holds the user's ID. By default, Laravel expects the foreign key on the related table to be this model's type name in snake case followed by `_id` (`user_id` for `User` and `blog_post_id` for `BlogPost`). To give the `User` model in your application its posts, add a field: -->
`has_many` 관계는 모델을 개수에 제한 없이 관련 행에 연결합니다. 예를 들어, 사용자에게는 여러 게시물이 있으며 각 게시물의 `user_id` 열에는 사용자의 ID가 저장됩니다. 기본적으로 Laravel은 관련 테이블의 외래 키가 이 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`를 붙인 이름일 것으로 예상합니다(`User`의 경우 `user_id`, `BlogPost`의 경우 `blog_post_id`). 애플리케이션의 `User` 모델에 해당 사용자의 게시물을 연결하려면 필드를 추가하세요:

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
`has_one` 관계는 각 사용자에게 관련 행이 최대 하나만 있을 때 동일한 규칙을 따릅니다. 예를 들어 `user_id` 열이 있는 `Profile`이 이에 해당합니다. 이 관계의 필드는 포인터이며, 사용자에게 프로필이 없으면 nil로 유지됩니다:

```go
Profile *Profile `json:"profile,omitzero" model:"has_one"`
```

<!-- If the related model's column has another name, or holds something other than this model's ID, name the columns with `foreign_key` and `local_key`. For example, this relationship holds the posts whose `author_email` column matches the user's `email`: -->
관련 모델의 컬럼 이름이 다르거나 현재 모델의 ID 외의 값을 보관한다면 `foreign_key`와 `local_key`로 컬럼을 지정하세요. 예를 들어 다음 연관관계는 `author_email` 컬럼이 사용자의 `email`과 일치하는 게시물을 보관합니다:

```go
AuthoredPosts []Post `json:"authored_posts,omitzero" model:"has_many,foreign_key=author_email,local_key=email"`
```

<a name="belongs-to"></a>
<!-- ### Belongs to -->
### Belongs to

<!-- A `belongs_to` relationship is the other side of a `has_one` or `has_many` relationship. It reads a foreign key column on this model that holds the related model's ID. By default, the foreign key is the relationship's name followed by `_id`, so `User` reads `user_id`. If the column is nullable (like a post's `editor_id`), make the key field a pointer. A post without an editor then loads a nil `Editor`: -->
`belongs_to` 관계는 `has_one` 또는 `has_many` 관계의 반대쪽 관계입니다. 이 관계는 관련 모델의 ID를 저장하는 현재 모델의 외래 키 열을 읽습니다. 기본적으로 외래 키는 관계 이름 뒤에 `_id`를 붙인 이름이므로, `User`는 `user_id`를 읽습니다. 열이 null을 허용한다면(게시물의 `editor_id`처럼), 키 필드를 포인터로 만드세요. 그러면 편집자가 없는 게시물은 `Editor`을 nil로 로드합니다:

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
컬럼이 규칙을 따르지 않으면 태그에 이름을 지정하세요. `foreign_key`는 현재 모델의 컬럼이고 `owner_key`는 그 값과 일치하는 관련 모델의 컬럼입니다. 예를 들어 다음 `Author` 연관관계는 사용자 ID 대신 사용자의 `email`을 보관하는 게시물의 `author_email` 컬럼을 읽습니다:

```go
Author *User `json:"author,omitzero" model:"belongs_to,foreign_key=author_email,owner_key=email"`
```

<!-- To find the posts a user wrote or edited, check out the section on [filtering by a parent model](#filtering-by-a-parent-model). -->
사용자가 작성하거나 수정한 게시물을 찾으려면 [filtering by a parent model](#filtering-by-a-parent-model) 섹션을 참고하세요.

<a name="belongs-to-many"></a>
<!-- ### Belongs to many -->
### Belongs to many

<!-- Some relationships go both ways. For example, a post may have many tags, and each tag may be on many posts. A `belongs_to_many` relationship links two models like these through a join table, where each row holds the key of one post and the key of one tag. Declare the relationship on both models: -->
일부 연관관계는 양방향으로 여러 모델을 연결합니다. 예를 들어 게시물은 여러 태그를 가질 수 있고 각 태그는 여러 게시물에 붙을 수 있습니다. `belongs_to_many`는 조인 테이블을 통해 이러한 두 모델을 연결합니다. 각 행에는 게시물 하나의 키와 태그 하나의 키가 저장됩니다. 양쪽 모델에 연관관계를 선언하세요:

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
기본적으로 Laravel은 조인 테이블과 컬럼이 다음 이름을 사용한다고 간주합니다:

<!--
| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' type names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's type name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's type name in snake case, followed by `_id` | `tag_id` |
-->
| 옵션 | 기본값 | `Post` 및 `Tag`의 경우 |
| --- | --- | --- |
| `table` | 두 모델의 타입 이름을 스네이크 케이스로 변환하고 알파벳순으로 정렬한 뒤 `_`로 연결 | `post_tag` |
| `parent_column` | 이 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`을 붙인 이름 | `post_id` |
| `related_column` | 관련 모델의 타입 이름을 스네이크 케이스로 변환한 뒤 `_id`을 붙인 이름 | `tag_id` |

<!-- Create the join table in a [migration](migrations.md). Give its two key columns a unique index so that a post can't get the same tag twice: -->
[migration](migrations.md)에서 조인 테이블을 생성하세요. 게시물에 같은 태그가 두 번 연결되지 않도록 두 키 컬럼에 고유 인덱스를 지정하세요:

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
조인 테이블이나 컬럼 이름이 다르면 태그에 옵션을 전달하세요. 예를 들어 다음 연관관계는 사용자 컬럼이 `member_id`인 `role_user` 테이블에서 사용자 역할을 읽습니다:

```go
Roles []Role `json:"roles,omitzero" model:"belongs_to_many,table=role_user,parent_column=member_id,related_column=role_id"`
```

<a name="has-one-of-many"></a>
<!-- ### Has one of many -->
### Has one of many

<!-- Sometimes a model has many related models, but you often need only one of them. For example, a user may have placed many orders, while their account page shows only the latest one. Declare a `has_one` field with the `of_many` option next to the `has_many` field: -->
모델에 관련 모델이 여러 개 있어도 그중 하나만 필요한 경우가 많습니다. 예를 들어 사용자가 여러 번 주문했어도 계정 페이지에는 최근 주문만 표시할 수 있습니다. `has_many` 필드 옆에 `of_many` 옵션이 있는 `has_one` 필드를 선언하세요:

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
`LatestOrder`는 ID가 가장 큰 주문을 담고, `of_many=oldest`는 ID가 가장 작은 주문을 선택합니다. 주문한 적이 없는 사용자의 경우 이 필드는 nil로 유지됩니다.

<!-- To pick by another column (for example, when the order was placed or how much it cost), name the column after `max:` or `min:`. These relationships pick the most recently placed order and the most expensive order: -->
다른 열을 기준으로 선택하려면(예: 주문 시점이나 주문 금액) `max:` 또는 `min:` 뒤에 열 이름을 지정하세요. 다음 관계는 가장 최근에 접수된 주문과 가장 비싼 주문을 선택합니다:

```go
LatestOrder  *Order `json:"latest_order,omitzero" model:"has_one,of_many=max:placed_at"`
LargestOrder *Order `json:"largest_order,omitzero" model:"has_one,of_many=max:price"`
```

<!-- If two orders share the largest price, Laravel picks the order with the larger ID, and `min:` picks the order with the smaller ID. An order whose column is NULL is never picked. `morph_one` and [`has_one_through`](#has-many-through) relationships accept `of_many` too. -->
최고 금액이 같은 주문이 둘이면 Laravel은 ID가 더 큰 주문을 선택하고, `min:`은 ID가 더 작은 주문을 선택합니다. 해당 컬럼이 NULL인 주문은 선택하지 않습니다. `morph_one`과 [`has_one_through`](#has-many-through) 연관관계도 `of_many`를 지원합니다.

<!-- A `has_one` relationship with `of_many` works like any other `has_one` relationship with `With`, `WithCount`, and `HasWhere`. A condition applies to the order that the relationship picked. For example, this query finds the users whose latest order is still pending, not the users who have any pending order: -->
`of_many`가 있는 `has_one` 연관관계는 다른 `has_one` 연관관계와 마찬가지로 `With`, `WithCount`, `HasWhere`와 함께 동작합니다. 조건은 연관관계가 선택한 주문에 적용됩니다. 예를 들어 다음 쿼리는 대기 중인 주문이 하나라도 있는 사용자가 아니라, 가장 최근 주문이 아직 대기 중인 사용자를 찾습니다:

```go
waiting, err := model.Query[models.User]().
	HasWhere("latest_order", func(q *model.Builder[models.Order]) *model.Builder[models.Order] {
		return q.WhereEq("status", "pending")
	}).
	With("latest_order").
	Get(r)
```

<!-- [Constrained eager loads](#constraining-eager-loads) also apply after Laravel picks the order, so `WithWhere("latest_order", ...)` loads each user's latest order only when that order meets the clauses. If you want the latest order among the orders that meet a condition, such as the latest paid order, give the relationship a [`scope`](#filtered-relationships). Laravel applies the scope before it picks the order. -->
[Constrained eager loads](#constraining-eager-loads)도 Laravel이 주문을 선택한 후에 적용되므로, `WithWhere("latest_order", ...)`는 각 사용자의 가장 최근 주문이 해당 조건을 충족할 때만 그 주문을 로드합니다. 가장 최근에 결제된 주문처럼 조건을 충족하는 주문 중 가장 최근 주문을 가져오려면 연관관계에 [`scope`](#filtered-relationships)를 지정하세요. Laravel은 주문을 선택하기 전에 스코프를 적용합니다.

<a name="has-many-through"></a>
<!-- ### Has one through and has many through -->
### Has one through and has many through

<!-- A through relationship reaches distant rows through an intermediate model. For example, a project may have many environments, and each environment may have many deployments. The `deployments` table has no column that refers to a project, but a project's deployments are the deployments of its environments. Declare a `has_many_through` relationship that goes through the project's environments: -->
경유 연관관계는 중간 모델을 거쳐 멀리 있는 행에 도달합니다. 예를 들어 프로젝트는 여러 환경을 가질 수 있고 각 환경은 여러 배포를 가질 수 있습니다. `deployments` 테이블에는 프로젝트를 참조하는 컬럼이 없지만, 프로젝트의 배포는 해당 프로젝트 환경의 배포입니다. 프로젝트 환경을 거치는 `has_many_through` 연관관계를 선언하세요:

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
`through` 옵션은 두 연관관계 이름을 점으로 연결합니다. 첫 번째는 현재 모델과 중간 모델의 연관관계이고, 두 번째는 중간 모델과 관련 모델의 연관관계입니다. 각각 `of_many`가 없는 `has_one`, `has_many`, `morph_one`, `morph_many`일 수 있습니다. Laravel은 두 연관관계에서 키와 컬럼을 가져오므로 경유 연관관계에는 키나 컬럼 옵션이 없습니다.

<!-- A `has_one_through` relationship follows the same pattern when there's at most one related row. For example, a mechanic has one car and a car has one owner, so a mechanic's `CarOwner` goes through the mechanic's `car` relationship: -->
관련 행이 최대 하나인 경우 `has_one_through`도 같은 패턴을 따릅니다. 예를 들어 정비사는 자동차 한 대를 담당하고 자동차에는 소유자 한 명이 있으므로, 정비사의 `CarOwner`는 `car` 연관관계를 거칩니다:

```go
// models/mechanic.go
Car      *Car   `json:"car,omitzero" model:"has_one"`
CarOwner *Owner `json:"car_owner,omitzero" model:"has_one_through,through=car.owner"`
```

<!-- To pick one of many rows through the intermediate model (like a project's latest deployment in any environment), put [`of_many`](#has-one-of-many) on the through relationship itself rather than on the intermediate model's relationship: -->
중간 모델을 통해 여러 행 중 하나를 선택하려면(예: 모든 환경을 통틀어 프로젝트의 가장 최근 배포) 중간 모델의 관계 대신 through 관계 자체에 [`of_many`](#has-one-of-many)를 지정하세요:

```go
LatestDeployment *Deployment `json:"latest_deployment,omitzero" model:"has_one_through,through=environments.deployments,of_many=latest"`
```

<!-- You may use a through relationship with `With`, `WithCount`, `Has`, `HasWhere`, and `model.Related`, as you would a `has_many` or `has_one` relationship. Its query joins the intermediate table, so you may also filter by that table's columns. For example, this query reads only the project's production deployments: -->
`has_many` 또는 `has_one` 연관관계와 마찬가지로 through 연관관계에 `With`, `WithCount`, `Has`, `HasWhere`, `model.Related`를 사용할 수 있습니다. 이 연관관계의 쿼리는 중간 테이블을 조인하므로 해당 테이블의 컬럼으로 필터링할 수도 있습니다. 예를 들어 다음 쿼리는 프로젝트의 프로덕션 배포만 조회합니다:

```go
deployments, err := model.Related[models.Deployment](&project, "deployments").
	WhereEq("environments.name", "production").
	Get(r)
```

<!-- A through relationship is read-only, because Laravel can't tell which environment a new deployment should belong to. Create the deployment through its environment instead: `model.CreateRelated(r, &environment, &deployment, "deployments")`. If you call `model.CreateRelated` through the project's `deployments` relationship, Laravel panics and points you to `Environment`'s `deployments` relationship. -->
Laravel은 새 배포가 어느 환경에 속해야 하는지 알 수 없으므로 through 연관관계는 읽기 전용입니다. 대신 해당 환경을 통해 배포를 생성하세요: `model.CreateRelated(r, &environment, &deployment, "deployments")`. 프로젝트의 `deployments` 연관관계를 통해 `model.CreateRelated`를 호출하면 Laravel이 패닉을 발생시키고 `Environment`의 `deployments` 연관관계를 안내합니다.

<a name="filtered-relationships"></a>
<!-- ### Filtered relationships -->
### Filtered relationships

<!-- Sometimes you want a relationship that holds only some of the related rows. For example, a user's profile page may list only their published posts, and the admin page may need only the roles a user administers. Write a method on the related model that adds the conditions, shaped like a [scope](models.md#scopes), and name the method in the relationship's `scope` option next to the unfiltered relationship: -->
관련 행 중 일부만 보관하는 연관관계가 필요할 때가 있습니다. 예를 들어 사용자 프로필에는 게시된 글만 표시하고, 관리 페이지에는 사용자가 관리하는 역할만 필요할 수 있습니다. 관련 모델에 [scope](models.md#scopes) 형태로 조건을 추가하는 메서드를 작성하고, 필터 없는 연관관계 옆에 선언할 연관관계의 `scope` 옵션에 메서드 이름을 지정하세요:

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
`PublishedPosts`는 다른 `has_many` 연관관계와 마찬가지로 동작하지만, 발행된 게시물만 조회합니다. `model.Related`, `With`, `WithCount`, `Has`, `HasWhere`, `DoesntHave` 및 [aggregates](#sums-extremes-averages-and-existence)에도 동일하게 적용됩니다. 예를 들어 다음 쿼리는 게시물을 발행한 모든 사용자를 해당 발행 게시물과 함께 가져옵니다:

```go
authors, err := model.Query[models.User]().WithRequired("published_posts").Get(r)
```

<!-- Every kind of relationship except `morph_to` accepts `scope`. If the tag names a method that doesn't exist, or a method that doesn't take and return the related model's builder, Laravel panics the first time you use the relationship and names the method it expects. -->
`morph_to`를 제외한 모든 종류의 연관관계가 `scope`를 지원합니다. 태그가 존재하지 않는 메서드나 관련 모델의 빌더를 받고 반환하지 않는 메서드를 지정하면, Laravel은 연관관계를 처음 사용할 때 패닉을 발생시키고 필요한 메서드를 알려줍니다.

<a name="filtering-join-row-columns"></a>
<!-- #### Filtering join-row columns -->
#### Filtering join-row columns

<!-- A `belongs_to_many` scope may also filter by the columns of the join table. For example, this scope keeps the roles whose `role_user` row holds the level `admin`: -->
`belongs_to_many` 스코프는 조인 테이블의 컬럼으로도 필터링할 수 있습니다. 예를 들어 다음 스코프는 `role_user` 행의 수준이 `admin`인 역할만 남깁니다:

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
필터링된 연관관계를 통한 쓰기 작업은 해당 스코프가 확인하는 컬럼을 설정하지 않으므로 직접 설정해야 합니다. 예를 들어 `model.CreateRelated(r, &user, &post, "published_posts")`는 게시물의 `PublishedAt`를 설정하지 않으면 초안을 생성합니다. 마찬가지로 `model.AttachTo(r, &user, "admin_roles", role.ID)`는 `level`가 해당 컬럼의 기본값인 조인 행을 삽입합니다. 관리자 역할을 부여하려면 [`model.AttachWith`](#writing-join-row-columns)로 레벨을 전달하세요:

```go
err := model.AttachWith(r, &user, map[int64]db.Values{
	role.ID: {"level": "admin"},
}, "admin_roles")
```

<!-- When you [sync join rows](#attaching-and-syncing-join-rows) through a filtered `belongs_to_many` relationship, `model.Detach`, `Sync`, `Toggle`, and `UpdateJoinRow` change only the join rows of the roles that the scope keeps. So this call replaces the user's admin roles and leaves their other roles alone: -->
필터된 `belongs_to_many` 연관관계로 [sync join rows](#attaching-and-syncing-join-rows)를 수행하면 `model.Detach`, `Sync`, `Toggle`, `UpdateJoinRow`는 스코프가 남긴 역할의 조인 행만 변경합니다. 따라서 다음 호출은 사용자의 관리자 역할을 교체하고 다른 역할은 그대로 둡니다:

```go
_, err := model.Sync(r, &user, "admin_roles", form.RoleIDs)
```

<!-- Because a user has only one `role_user` row for each role, attaching a role that the user already holds at another level fails on the join table's unique index. To promote an existing membership instead, update its join row through the unfiltered relationship: -->
사용자는 역할별로 `role_user` 행을 하나만 가지므로, 이미 다른 수준으로 보유한 역할을 연결하면 조인 테이블의 고유 인덱스 때문에 실패합니다. 기존 멤버십의 수준을 높이려면 필터 없는 연관관계를 통해 조인 행을 갱신하세요:

```go
err := model.UpdateJoinRow(r, &user, role.ID, db.Values{"level": "admin"}, "roles")
```

<a name="combining-filters-with-other-relationships"></a>
<!-- #### Combining filters with other relationships -->
#### Combining filters with other relationships

<!-- The scope applies wherever you use the relationship, so you may combine it with [`of_many`](#has-one-of-many) and with [through relationships](#has-many-through): -->
스코프는 해당 연관관계를 사용하는 모든 곳에 적용되므로 [`of_many`](#has-one-of-many)나 [through relationships](#has-many-through)와 조합할 수 있습니다:

```go
// Picks the latest published post...
LatestPublishedPost *Post `json:"latest_published_post,omitzero" model:"has_one,of_many=latest,scope=Published"`

// Reads only the comments on the user's published posts...
PublishedComments []Comment `json:"published_comments,omitzero" model:"has_many_through,through=published_posts.comments"`
```

<!-- A [nested route](models.md#nested-models) that finds a model through a filtered relationship (`model.Related[models.Post](&user, "published_posts").FromRoute(r)`) also finds only the rows the scope keeps. -->
필터링된 연관관계(`model.Related[models.Post](&user, "published_posts").FromRoute(r)`)를 통해 모델을 찾는 [nested route](models.md#nested-models)도 스코프가 유지하는 행만 찾습니다.

<a name="querying-related-models"></a>
<!-- ## Querying related models -->
## Querying related models

<!-- Sometimes you only need a few of a user's posts. For example, you might want to show the signed-in user's drafts, newest first. `model.Related` starts a [model query](models.md#retrieving-models) that already limits the results to that user's posts. -->
사용자의 게시글 중 일부만 필요한 경우가 있습니다. 예를 들어 로그인한 사용자의 초안을 최신순으로 표시할 수 있습니다. `model.Related`는 결과가 해당 사용자의 게시글로 제한된 [model query](models.md#retrieving-models)를 시작합니다.

<!-- Pass the relationship's name to choose which posts to query, as in `model.Related[models.Post](user, "posts")`. If only one relationship on `User` returns `Post` models, you may omit the name: -->
`model.Related[models.Post](user, "posts")`처럼 연관관계의 이름을 전달하여 조회할 게시글을 선택합니다. `User`에서 `Post` 모델을 반환하는 연관관계가 하나뿐이라면 이름을 생략할 수 있습니다:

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
`User`에 `Posts`와 `PublishedPosts`가 모두 정의되어 있으면 Laravel은 포함할 게시글을 추측하는 대신 연관관계의 이름을 지정하도록 요구합니다. 예를 들어 게시된 게시글만 세면서 사용자의 전체 게시글에서 인기가 없는 게시글을 삭제할 수 있습니다:

```go
count, err := model.Related[models.Post](user, "published_posts").Count(r)

deleted, err := model.Related[models.Post](user, "posts").WhereLt("votes", -10).Delete(r)
```

<!-- Laravel joins your conditions to the condition that keeps this user's posts with `and`. A condition that you add with `OrWhere` would be joined with `or` instead, and would match other users' posts too. To combine conditions with `or`, put them in a `WhereGroup`. For example, this query reads the user's popular posts and their posts titled "Hello", and never another user's post: -->
Laravel은 작성한 조건을 해당 사용자의 게시물만 남기는 조건과 `and`로 연결합니다. `OrWhere`로 추가한 조건은 `or`로 연결되므로 다른 사용자의 게시물에도 일치할 수 있습니다. 조건을 `or`로 조합하려면 `WhereGroup` 안에 넣으세요. 예를 들어 다음 쿼리는 해당 사용자의 인기 게시물과 제목이 Hello인 게시물만 읽고 다른 사용자의 게시물은 읽지 않습니다:

```go
posts, err := model.Related[models.Post](user, "posts").
	WhereGroup(func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 100).OrWhereEq("title", "Hello")
	}).
	Get(r)
```

<!-- `model.Related` works with every kind of relationship except `morph_to`. Through a `belongs_to_many` relationship, the query reads the related models through the join table. For example, this query reads a post's tags in alphabetical order: -->
`model.Related`는 `morph_to`를 제외한 모든 연관관계에서 작동합니다. `belongs_to_many`에서는 조인 테이블을 통해 관련 모델을 읽습니다. 예를 들어 다음 쿼리는 게시물의 태그를 알파벳순으로 읽습니다:

```go
tags, err := model.Related[models.Tag](&post).OrderBy("name").Get(r)
```

<a name="filtering-by-related-models"></a>
<!-- ## Filtering by related models -->
## Filtering by related models

<!-- Sometimes you want only the models that have related models. For example, an authors page might list only the users who have written a post. Pass the relationship to `Has`. To find the users who haven't written a post, use `DoesntHave`: -->
관련 모델이 있는 모델만 필요한 경우가 있습니다. 예를 들어 작성자 페이지에는 게시물을 작성한 사용자만 표시할 수 있습니다. `Has`에 연관관계를 전달하세요. 게시물을 작성하지 않은 사용자는 `DoesntHave`로 찾습니다:

```go
authors, err := model.Query[models.User]().Has("posts").Get(r)

lurkers, err := model.Query[models.User]().DoesntHave("posts").Get(r)
```

<!-- To keep the models whose related models match a single condition without writing a callback, use `WhereRelation` or `WhereRelationEq`. These queries find users who have written a post with more than 10 votes or a published post: -->
콜백 없이 관련 모델이 단일 조건을 만족하는 모델만 남기려면 `WhereRelation` 또는 `WhereRelationEq`를 사용하세요. 다음 쿼리는 득표수가 10을 초과하는 게시물이나 공개된 게시물을 작성한 사용자를 찾습니다:

```go
popular, err := model.Query[models.User]().
	WhereRelation("posts", "votes", ">", 10).
	Get(r)

publishers, err := model.Query[models.User]().
	WhereRelationEq("posts", "published", true).
	Get(r)
```

<!-- When a filter needs more than one condition, a scope, or a `morph_to` relationship, use `HasWhere`. It takes a function that receives a builder for the related model and adds clauses to its query: -->
필터에 둘 이상의 조건, 스코프 또는 `morph_to` 연관관계가 필요하면 `HasWhere`를 사용합니다. 이 메서드는 연관된 모델의 빌더를 받아 해당 쿼리에 절을 추가하는 함수를 인수로 받습니다:

```go
popular, err := model.Query[models.User]().
	HasWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 10).WhereNotNull("published_at")
	}).
	Get(r)
```

<!-- `DoesntHaveWhere` and `WhereDoesntHaveRelation` (along with `WhereDoesntHaveRelationEq`) are the opposites. This table lists what each method keeps when you filter users by their posts: -->
`DoesntHaveWhere`와 `WhereDoesntHaveRelation`(및 `WhereDoesntHaveRelationEq`)는 반대로 동작합니다. 다음 표는 게시글을 기준으로 사용자를 필터링할 때 각 메서드가 유지하는 모델을 보여줍니다:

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
| 메서드 | 유지하는 모델의 조건 |
| --- | --- |
| `Has("posts")` | 게시물이 하나 이상 있음 |
| `WhereRelation("posts", "votes", ">", 10)` | 조건에 일치하는 게시물이 하나 이상 있음 |
| `HasWhere("posts", query)` | `query`와 일치하는 게시물이 하나 이상 있음 |
| `DoesntHave("posts")` | 게시물이 없음 |
| `WhereDoesntHaveRelation("posts", "status", "=", "flagged")` | 조건에 일치하는 게시물이 없음. 게시물이 없는 경우도 포함 |
| `DoesntHaveWhere("posts", query)` | `query`와 일치하는 게시물이 없음. 게시물이 없는 경우도 포함 |

<!-- A dotted name looks through each relationship in turn. For example, `Has("posts.comments")` keeps the users who have a post with at least one comment, and `WhereRelationEq("posts.tags", "name", "go")` keeps the users who have a post tagged `go`. -->
점으로 구분한 이름은 각 연관관계를 차례로 확인합니다. 예를 들어 `Has("posts.comments")`는 댓글이 하나 이상인 게시물을 가진 사용자를 남기고, `WhereRelationEq("posts.tags", "name", "go")`는 `go` 태그가 붙은 게시물을 가진 사용자를 남깁니다.

<!-- Each of these methods joins its condition to the ones before it with `and`. To join it with `or` instead, use `OrHas`, `OrDoesntHave`, `OrWhereRelation`, `OrWhereRelationEq`, `OrWhereDoesntHaveRelation`, `OrWhereDoesntHaveRelationEq`, `OrHasWhere`, or `OrDoesntHaveWhere`. For example, this query finds the users who have either written a post with more than 10 votes or have a `laravel.com` address: -->
이 메서드들은 각각 자신의 조건을 앞선 조건들과 `and`로 연결합니다. 대신 `or`로 연결하려면 `OrHas`, `OrDoesntHave`, `OrWhereRelation`, `OrWhereRelationEq`, `OrWhereDoesntHaveRelation`, `OrWhereDoesntHaveRelationEq`, `OrHasWhere` 또는 `OrDoesntHaveWhere`를 사용합니다. 예를 들어 다음 쿼리는 투표를 10개 초과로 받은 게시물을 작성했거나 `laravel.com` 주소를 가진 사용자를 찾습니다:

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
사용자의 게시물을 찾으려면 해당 사용자에 대한 포인터를 `WhereBelongsTo`에 전달합니다. Laravel은 [`belongs_to` relationship](#belongs-to)의 키를 사용하므로 쿼리에서 외래 키의 이름을 지정할 필요가 없습니다. `Post`에 `User`를 허용하는 부모 연관관계가 하나만 있다면 연관관계 이름을 생략할 수 있습니다:

```go
posts, err := model.Query[models.Post]().WhereBelongsTo(&user).Get(r)
```

<!-- If `Post` has both `User` and `Editor` relationships to the `User` model, pass the relationship name after the user. For example, use `"user"` to find the posts the user wrote: -->
`Post`에 `User` 모델과 연결되는 `User` 및 `Editor` 연관관계가 모두 있다면 사용자 다음에 연관관계 이름을 전달합니다. 예를 들어 사용자가 작성한 게시물을 찾으려면 `"user"`를 사용합니다:

```go
posts, err := model.Query[models.Post]().WhereBelongsTo(&user, "user").Get(r)
```

<!-- To find posts the user wrote or edited, chain `OrWhereBelongsTo` with the `"editor"` relationship: -->
사용자가 작성하거나 수정한 게시물을 찾으려면 `"editor"` 연관관계를 지정하여 `OrWhereBelongsTo`를 체이닝합니다:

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
관련 모델이 하나 있는지 확인하는 것만으로 충분하지 않은 경우(예: 게시물을 세 개 이상 작성한 사용자만 표시하는 순위표), `HasCount`에 관계, 연산자, 개수를 전달하세요. Laravel은 각 사용자의 게시물 수를 지정한 개수와 비교합니다:

```go
prolific, err := model.Query[models.User]().HasCount("posts", ">=", 3).Get(r)
```

<!-- To count only some of the related models, use `HasCountWhere`, which also takes a function that adds clauses to the related model's query. This query finds the users who have at least three posts with more than 10 votes each: -->
관련 모델 중 일부만 세려면 `HasCountWhere`를 사용합니다. 이 메서드는 관련 모델의 쿼리에 절을 추가하는 함수도 받습니다. 다음 쿼리는 각각 투표를 10개 초과로 받은 게시물을 세 개 이상 가진 사용자를 찾습니다:

```go
popular, err := model.Query[models.User]().
	HasCountWhere("posts", ">=", 3, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereGt("votes", 10)
	}).
	Get(r)
```

<!-- The function you pass to `HasWhere` may count too. For example, this query finds the users who have a post with at least five comments: -->
`HasWhere`에 전달하는 함수에서도 개수를 셀 수 있습니다. 예를 들어 다음 쿼리는 댓글이 다섯 개 이상인 게시물을 가진 사용자를 찾습니다:

```go
discussed, err := model.Query[models.User]().
	HasWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.HasCount("comments", ">=", 5)
	}).
	Get(r)
```

<!-- The operator may be `=`, `<>`, `<`, `<=`, `>`, or `>=`. If zero meets the comparison, as in `HasCount("posts", "<", 3)`, the query also keeps the users who have no posts at all. -->
연산자는 `=`, `<>`, `<`, `<=`, `>`, `>=`를 사용할 수 있습니다. `HasCount("posts", "<", 3)`처럼 0도 비교 조건을 만족하면 게시물이 전혀 없는 사용자도 포함합니다.

<!-- A leaderboard also lists its most prolific authors first. `OrderByCountDesc` sorts the models by how many related models each one has, and `OrderByCount` sorts fewest first. A user without posts counts as zero. This query retrieves the ten users with the most posts, and sorts users with the same count by name: -->
순위표는 글을 가장 많이 쓴 작성자를 먼저 표시하기도 합니다. `OrderByCountDesc`는 관련 모델 수가 많은 순으로, `OrderByCount`는 적은 순으로 모델을 정렬합니다. 게시물이 없는 사용자는 0개로 계산합니다. 다음 쿼리는 게시물이 가장 많은 사용자 열 명을 조회하며, 개수가 같으면 이름순으로 정렬합니다:

```go
busiest, err := model.Query[models.User]().
	OrderByCountDesc("posts").
	OrderBy("name").
	Limit(10).
	Get(r)
```

<!-- A [filtered relationship](#filtered-relationships) counts only the rows its scope keeps, so `OrderByCountDesc("published_posts")` ranks users by their published posts. You may also sort by a relationship's [sum, average, minimum, or maximum](#sums-extremes-averages-and-existence). -->
[filtered relationship](#filtered-relationships)은 해당 스코프가 유지하는 행만 계산하므로, `OrderByCountDesc("published_posts")`는 사용자를 게시된 게시물 수에 따라 정렬합니다. 연관관계의 [sum, average, minimum, or maximum](#sums-extremes-averages-and-existence)을 기준으로 정렬할 수도 있습니다.

<a name="eager-loading"></a>
<!-- ## Eager loading -->
## Eager loading

<!-- Suppose a page lists 25 posts with each author's name. If you found each post's author in a loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs only two queries. Pass the relationship's name to `With`, and Laravel loads the relationship into every model the query returns: -->
페이지에서 게시물 25개와 각 작성자의 이름을 표시한다고 가정해 보겠습니다. 반복문에서 게시물마다 작성자를 조회하면 게시물 쿼리 한 번과 작성자별 쿼리로 총 26번을 실행합니다. 즉시 로딩은 쿼리가 두 번이면 됩니다. `With`에 연관관계 이름을 전달하면 Laravel은 쿼리가 반환하는 모든 모델에 연관관계를 로드합니다:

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
게시물 쿼리가 먼저 실행됩니다. 그런 다음 쿼리 하나를 더 실행하여 해당 게시물 전체의 작성자를 로드하고, Laravel은 각 작성자를 해당 게시물의 `User` 필드에 넣습니다. 여러 관계를 로드하려면 각 관계의 이름을 지정하세요: `With("user", "comments")`. 게시물이 몇 개든 각 관계마다 쿼리 하나가 실행됩니다.

<!-- `With` works with every method that reads models, including `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, and the [paginators](pagination.md). -->
`With`는 `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID` 및 [paginators](pagination.md)를 포함하여 모델을 읽는 모든 메서드에서 작동합니다.

<a name="nested-eager-loading"></a>
<!-- ### Nested eager loading -->
### Nested eager loading

<!-- Sometimes you need the relationships of the related models too, such as the author of each comment on a post. To load them, join the relationship names with a dot. This query loads each post's author, each post's comments, and each comment's author: -->
게시물의 각 댓글 작성자처럼 관련 모델의 연관관계도 필요할 때가 있습니다. 로드하려면 연관관계 이름을 점으로 연결하세요. 다음 쿼리는 각 게시물의 작성자, 댓글, 각 댓글의 작성자를 로드합니다:

```go
posts, err := model.Query[models.Post]().With("user", "comments.user").Get(r)
```

<!-- Each level runs one query, so this example runs four queries: the posts, their authors, their comments, and the comments' authors. -->
단계마다 쿼리 한 번을 실행하므로 이 예제는 게시물, 게시물 작성자, 댓글, 댓글 작성자를 위해 총 네 번의 쿼리를 실행합니다.

<a name="constraining-eager-loads"></a>
<!-- ### Constraining eager loads -->
### Constraining eager loads

<!-- Sometimes you don't need every related model. For example, a list of authors might show only each author's three most recent published posts. To filter, sort, or limit the related models that eager loading fetches, use `WithWhere`. It takes the relationship's name and a function that receives a builder for the related model and adds clauses to the query that loads them: -->
관련 모델이 모두 필요하지 않은 경우도 있습니다. 예를 들어 작성자 목록에 각 작성자의 가장 최근에 발행된 게시물 세 개만 표시할 수 있습니다. 즉시 로딩으로 가져오는 관련 모델을 필터링, 정렬하거나 개수를 제한하려면 `WithWhere`를 사용합니다. 이 메서드는 연관관계 이름과 관련 모델의 빌더를 받아 해당 모델을 로드하는 쿼리에 절을 추가하는 함수를 받습니다:

```go
users, err := model.Query[models.User]().
	WithWhere("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereNotNull("published_at").Latest("published_at").Limit(3)
	}).
	Get(r)
```

<!-- A `Limit` or `Offset` applies to each user's posts, not to all the posts together, so every user gets up to three posts of their own. When you limit a load, also give it an order so that you choose which posts each user gets. -->
`Limit`이나 `Offset`은 전체 게시물이 아니라 각 사용자의 게시물에 적용되므로, 사용자마다 자신의 게시물을 최대 세 개 받습니다. 로딩 개수를 제한할 때는 사용자에게 어떤 게시물이 전달될지 정할 수 있도록 정렬 순서도 지정하세요.

<!-- The builder in the function is a model query of its own, so you may call `With` on it to load the related models' relationships. For example, this query loads each user's three most recent published posts, along with only the approved comments on those posts: -->
함수 안의 빌더도 독립적인 모델 쿼리이므로 `With`를 호출하여 관련 모델의 연관관계를 로드할 수 있습니다. 예를 들어 다음 쿼리는 사용자마다 최근 공개 게시물 세 개와 해당 게시물의 승인된 댓글만 로드합니다:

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
`WithWhere`에 점으로 구분된 이름을 전달하면 절은 마지막 연관관계에만 적용되고, Laravel은 그 앞의 연관관계를 모두 로드합니다. 예를 들어 `WithWhere("posts.comments", ...)`는 각 사용자의 모든 게시물을 로드하지만, 댓글은 절에 일치하는 것만 로드합니다.

<!-- `WithWhere` keeps every user, even if none of their posts match. To load posts and leave out users who have no posts, use `WithRequired("posts")`. To require at least one published post and load only published posts, use `WithRequiredWhere`: -->
`WithWhere`는 게시물 중 일치하는 것이 하나도 없더라도 모든 사용자를 유지합니다. 게시물을 로드하면서 게시물이 없는 사용자를 제외하려면 `WithRequired("posts")`를 사용합니다. 게시된 게시물이 하나 이상 있어야 하며 게시된 게시물만 로드하려면 `WithRequiredWhere`를 사용합니다:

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
관련 모델을 로드하지 않고 개수만 알고 싶을 때가 있습니다. 예를 들어 게시물 목록에 각 게시물의 댓글 수를 표시할 수 있습니다. 모델에 연관관계 이름 뒤에 `Count`를 붙인 포인터 필드를 추가하고 `model:"count"` 태그를 지정하세요:

```go
// models/post.go
type Post struct {
	// ...

	Comments      []Comment `json:"comments,omitzero" model:"has_many"`
	CommentsCount *int      `json:"comments_count,omitzero" model:"count"`
}
```

<!-- Using `*int` with `omitzero` leaves `comments_count` out of JSON responses when a query doesn't count comments, while a loaded count of zero still encodes as `"comments_count": 0`. You may use a plain `int` instead if you don't serialize the model or don't need to distinguish an unloaded count from zero. -->
`*int`와 `omitzero`를 함께 사용하면 쿼리가 댓글 수를 세지 않았을 때 JSON 응답에서 `comments_count`가 빠집니다. 반면 로드한 개수가 0이면 `"comments_count": 0`으로 인코딩됩니다. 모델을 직렬화하지 않거나 로드하지 않은 개수와 0을 구분할 필요가 없다면 일반 `int`를 사용할 수 있습니다.

<!-- Then pass the relationship to `WithCount`, and Laravel sets each post's `CommentsCount` field: -->
그런 다음 `WithCount`에 연관관계를 전달하면 Laravel이 각 게시물의 `CommentsCount` 필드를 설정합니다:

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
관련 모델 중 일부만 집계하려면 `WithCountWhere`를 사용합니다. `WithWhere`와 마찬가지로 관련 모델의 쿼리에 절을 추가하는 함수를 받습니다. 예를 들어 다음 쿼리는 각 게시물의 승인된 댓글 수를 집계합니다:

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
Laravel은 관련 모델 수를 셀 뿐 아니라 관련 모델을 로드하지 않고 해당 컬럼의 합계, 평균, 최댓값, 최솟값도 계산할 수 있습니다. 예를 들어 작성자 목록에 작성자의 모든 게시물 득표수 합계와 마지막 게시 시점을 표시할 수 있습니다. 각 값을 위한 필드를 모델에 추가하고 함수, 연관관계, 관련 모델의 컬럼을 태그로 지정하세요:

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
그런 다음 `WithSum`, `WithAvg`, `WithMin`, `WithMax`에 연관관계와 컬럼을 전달하세요. 관련 모델이 하나라도 있는지 확인하려면 `WithExists`에 연관관계를 전달하세요:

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
각 함수에는 결과를 저장할 수 있는 타입의 필드가 필요합니다. `omitzero`가 있는 포인터 필드는 쿼리에서 로드하지 않으면 nil을 유지하고 JSON 응답에서 제외됩니다. 일반 값 타입도 사용할 수 있습니다. 다음 표는 각 태그의 필드 타입과 사용자에게 게시물이 없을 때의 값을 보여줍니다:

<!--
| Tag | Field | Without related models |
| --- | --- | --- |
| `sum=posts.votes` | A pointer to an integer or float (or value type) | `nil`, or `0` for a value type |
| `avg=posts.votes` | A float, usually `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | The column's type, usually a pointer to it | `nil`, or the zero value |
| `exists=posts` | `*bool` (or `bool`) | `false` (non-nil for `*bool`) |
-->
| 태그 | 필드 | 관련 모델이 없을 때 |
| --- | --- | --- |
| `sum=posts.votes` | 정수 또는 부동소수점 수에 대한 포인터(또는 값 타입) | `nil`, 값 타입인 경우 `0` |
| `avg=posts.votes` | 부동소수점 수, 일반적으로 `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | 열의 타입, 일반적으로 해당 타입의 포인터 | `nil` 또는 제로 값 |
| `exists=posts` | `*bool` (또는 `bool`) | `false` (`*bool`의 경우 nil이 아님) |

<!-- Each aggregate runs one query, however many users there are. If the model has no field for an aggregate, Laravel panics and names the tag to add. To aggregate only some of the related rows (like the votes on published posts), aggregate a [filtered relationship](#filtered-relationships) with `sum=published_posts.votes`. -->
각 집계는 사용자 수에 관계없이 쿼리 하나를 실행합니다. 모델에 집계용 필드가 없으면 Laravel은 패닉을 발생시키고 추가해야 할 태그를 알려 줍니다. 관련 행 중 일부만 집계하려면(예: 게시된 게시물의 투표 수), `sum=published_posts.votes`을 사용하여 [filtered relationship](#filtered-relationships)을 집계하세요.

<!-- To sort by one of these values, pass the relationship and the column to `OrderBySum`, `OrderByAvg`, `OrderByMin`, or `OrderByMax`, or add `Desc` to the name to put the largest values first. For models with no related rows, the sum is `0` while the average, minimum, and maximum are `NULL`, so add `Has` when you want to exclude them: -->
이 값 중 하나를 기준으로 정렬하려면 연관관계와 컬럼을 `OrderBySum`, `OrderByAvg`, `OrderByMin` 또는 `OrderByMax`에 전달합니다. 가장 큰 값이 먼저 오도록 하려면 이름에 `Desc`를 추가합니다. 관련 행이 없는 모델은 합계가 `0`이고 평균, 최솟값, 최댓값은 `NULL`이므로, 이들을 제외하려면 `Has`를 추가합니다:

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
모델이 이미 있고(예: 라우트에서 가져온 사용자) 나중에 그 관계가 필요한 경우가 있습니다. 관계 이름과 함께 모델을 `model.Load`에 전달하세요. 관계 이름은 `With`에 전달하는 이름처럼 점으로 구분된 이름일 수 있습니다:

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
모델 슬라이스에 연관관계를 로드하려면 `model.LoadMany`를 사용하세요. `With`처럼 슬라이스의 모델 수와 관계없이 각 연관관계에 쿼리 한 번을 실행합니다:

```go
err := model.LoadMany(r, users, "posts", "profile")
```

<!-- To [constrain the load](#constraining-eager-loads), pass `model.LoadWhere` or `model.LoadManyWhere` a function that adds clauses to the related models' query, as you would pass `WithWhere`. For example, a profile page might show only the user's five most recent published posts: -->
[constrain the load](#constraining-eager-loads)하려면 `WithWhere`에 전달할 때와 마찬가지로 관련 모델의 쿼리에 절을 추가하는 함수를 `model.LoadWhere` 또는 `model.LoadManyWhere`에 전달합니다. 예를 들어 프로필 페이지에는 사용자가 게시한 가장 최근 게시물 다섯 개만 표시할 수 있습니다:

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
`WithWhere`와 마찬가지로 `LoadManyWhere`의 `Limit`은 각 모델의 관련 모델에 적용되므로 슬라이스의 모든 사용자는 각각 최대 다섯 개의 게시물을 가져옵니다.

<!-- `Load` and `LoadMany` replace the values in the relationship fields. To keep relationships you've already loaded, use `model.LoadMissing` or `model.LoadManyMissing` instead. For example, this helper loads the authors of a feed of posts. It skips posts whose authors you've already loaded, even when the earlier query found no author: -->
`Load`와 `LoadMany`는 연관관계 필드의 값을 대체합니다. 이미 로드한 연관관계를 유지하려면 대신 `model.LoadMissing` 또는 `model.LoadManyMissing`를 사용합니다. 예를 들어 다음 헬퍼는 게시물 피드에 있는 게시물의 작성자를 로드합니다. 이전 쿼리에서 작성자를 찾지 못한 경우에도 작성자를 이미 로드한 게시물은 건너뜁니다:

```go
func withAuthors(ctx context.Context, posts []models.Post) error {
	return model.LoadManyMissing(ctx, posts, "user")
}
```

<!-- A dotted name skips the relationships that are already loaded at each level. For example, `model.LoadManyMissing(r, users, "posts.comments")` loads posts into the users that don't hold them yet, then loads comments into every post that doesn't hold them, including the posts that were already loaded. -->
점으로 구분한 이름은 각 단계에서 이미 로드한 연관관계를 건너뜁니다. 예를 들어 `model.LoadManyMissing(r, users, "posts.comments")`는 아직 게시물이 없는 사용자에 게시물을 로드한 뒤, 이미 로드되어 있던 게시물까지 포함하여 댓글이 없는 모든 게시물에 댓글을 로드합니다.

<a name="loading-counts-and-aggregates"></a>
<!-- #### Loading counts and aggregates -->
#### Loading counts and aggregates

<!-- You may also count related models or [aggregate their columns](#sums-extremes-averages-and-existence) for a model you already have. `model.LoadCount` sets the model's count field as `WithCount` does in a query, and `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, and `LoadExists` set the aggregate fields. For example, this handler shows a user from the route with their `PostsCount` and the total votes on their posts: -->
이미 가진 모델에서도 관련 모델 수를 세거나 [aggregate their columns](#sums-extremes-averages-and-existence)를 수행할 수 있습니다. `model.LoadCount`는 쿼리의 `WithCount`처럼 모델의 개수 필드를 설정하며, `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, `LoadExists`는 집계 필드를 설정합니다. 예를 들어 다음 핸들러는 라우트에서 얻은 사용자와 `PostsCount`, 게시물의 득표수 합계를 표시합니다:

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
이 함수들은 한 번에 모델 하나에 로드합니다. 여러 모델을 읽을 때는 쿼리에 `WithCount`와 다른 집계를 추가하여 쿼리 한 번으로 모든 모델의 관련 모델 수를 세세요.

<a name="reading-loaded-relationships"></a>
<!-- ### Reading loaded relationships -->
### Reading loaded relationships

<!-- Once a relationship is loaded, its field holds the related models, so you read them as you read any other field: `post.User` is a `*User`, and `post.Comments` is a `[]Comment` that you may range over: -->
연관관계를 로드하면 필드에 관련 모델이 저장되므로 다른 필드처럼 읽으면 됩니다. `post.User`는 `*User`이며, `post.Comments`는 순회할 수 있는 `[]Comment`입니다:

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
편집자가 없는 게시물 옆에 "No editor"를 표시한다고 가정해 보겠습니다. `post.Editor`가 nil이라는 사실만으로는 게시물에 편집자가 없는 것인지 쿼리에서 연관관계를 로드하지 않은 것인지 알 수 없습니다. 두 경우를 구분하려면 `With`에 전달할 이름으로 `RelationLoaded`를 호출합니다:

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
`RelationLoaded`는 `model.Model`이 각 레코드에 보관하는 상태를 읽습니다. 쿼리는 실행하지 않습니다. `comments.user`와 같은 중첩된 연관관계의 경우 댓글에서 `comment.RelationLoaded("user")`를 호출합니다. 게시물에 댓글이 없다면 `comments`를 로드하면 빈 슬라이스를 얻고 `post.RelationLoaded("comments")`는 `true`를 반환합니다.

<!-- Loading a count or an aggregate doesn't load the relationship. For example, `WithCount("comments")` sets `CommentsCount` and leaves `Comments` nil, so `LoadMissing` still loads the comments. -->
개수나 집계값을 로드해도 연관관계는 로드되지 않습니다. 예를 들어 `WithCount("comments")`는 `CommentsCount`을 설정하고 `Comments`는 nil로 남겨 두므로 `LoadMissing`는 여전히 댓글을 로드합니다.

<!-- If you change `editor_id` with `model.Update` or `model.Save`, `LoadMissing` keeps the editor you loaded earlier, even if the query found no editor. To read the new editor, call `model.Load(r, &post, "editor")` or [refresh the post](models.md#reloading-from-the-database). If you already have the new editor, [associate the model](#creating-related-models) to update both fields together. -->
`model.Update` 또는 `model.Save`로 `editor_id`를 변경해도 `LoadMissing`는 쿼리에서 에디터를 찾지 못한 경우를 포함해 이전에 로드한 에디터를 유지합니다. 새 에디터를 읽으려면 `model.Load(r, &post, "editor")` 또는 [refresh the post](models.md#reloading-from-the-database)를 호출합니다. 새 에디터가 이미 있다면 [associate the model](#creating-related-models)하여 두 필드를 함께 업데이트합니다.

<!--
> [!WARNING]
> Reading through a relationship that wasn't loaded, such as `post.User.Name` after a query without `With("user")`, panics with a nil pointer dereference. Ranging over a `has_many` relationship that wasn't loaded doesn't panic, but finds no models, so a page that forgets `With("comments")` shows no comments rather than failing.
-->
> [!WARNING]
> 로드되지 않은 관계를 통해 값을 읽으면 nil 포인터 역참조로 패닉이 발생합니다. 예를 들어 `With("user")` 없이 쿼리한 후 `post.User.Name`을 읽는 경우가 이에 해당합니다. 로드되지 않은 `has_many` 관계를 순회하면 패닉은 발생하지 않지만 모델을 찾을 수 없으므로, `With("comments")`을 빠뜨린 페이지는 오류가 발생하는 대신 댓글을 표시하지 않습니다.

<a name="creating-related-models"></a>
<!-- ## Creating and updating related models -->
## Creating and updating related models

<!-- When a reader comments on a post, the new comment's `post_id` column must hold the post's ID. `model.CreateRelated` sets `post_id` before it creates the comment. You may name the relationship explicitly, as in `model.CreateRelated(r, &post, &comment, "comments")`. If only one writable relationship on `Post` holds comments, pass just the post and the comment after the request: -->
독자가 게시물에 댓글을 달면 새 댓글의 `post_id` 컬럼에 게시물의 ID가 있어야 합니다. `model.CreateRelated`은 댓글을 생성하기 전에 `post_id`를 설정합니다. `model.CreateRelated(r, &post, &comment, "comments")`처럼 연관관계의 이름을 명시적으로 지정할 수 있습니다. `Post`에서 댓글을 담는 쓰기 가능한 연관관계가 하나뿐이라면 요청 뒤에 게시물과 댓글만 전달합니다:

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
이후 `comment`에는 새 ID와 `post_id`가 들어 있습니다. 관계에 자체 키가 지정되어 있으면(`foreign_key=author_email,local_key=email`), Laravel은 대신 해당 열을 설정합니다. `model.CreateRelated`은 `has_one`, `has_many`, `morph_one`, `morph_many` 및 조인 테이블을 사용하는 관계에서 작동합니다.

<!-- If you want to set the foreign key now and save the comment later, use `model.Relate(&post, &comment)`. You may also pass the name explicitly, as in `model.Relate(&post, &comment, "comments")`. `Relate` doesn't write to the database, so it can't link models through a join table. -->
지금 외래 키를 설정하고 댓글은 나중에 저장하려면 `model.Relate(&post, &comment)`를 사용합니다. `model.Relate(&post, &comment, "comments")`처럼 이름을 명시적으로 전달할 수도 있습니다. `Relate`는 데이터베이스에 쓰지 않으므로 조인 테이블을 통해 모델을 연결할 수 없습니다.

<!-- Through a `belongs_to_many` relationship, `model.CreateRelated` inserts the related model and the join row that links it in one transaction. For example, this code creates a tag and links it to the post. If inserting the join row fails, Laravel removes the new tag too: -->
`belongs_to_many` 관계를 통해 `model.CreateRelated`은 관련 모델과 이를 연결하는 조인 행을 하나의 트랜잭션으로 삽입합니다. 예를 들어 이 코드는 태그를 생성하고 게시물에 연결합니다. 조인 행 삽입에 실패하면 Laravel은 새 태그도 제거합니다:

```go
tag := models.Tag{Name: "Go"}
if err := model.CreateRelated(r, &post, &tag); err != nil {
	return web.Fail(err)
}
```

<!-- To create several related models at once, pass a slice to `model.CreateManyRelated`. You may pass the name after the slice, as in `model.CreateManyRelated(r, &post, tags, "tags")`. Like [`model.CreateMany`](models.md#creating-many-models), it creates every model in one transaction, so if one insert fails, Laravel creates none of them: -->
여러 관련 모델을 한 번에 생성하려면 `model.CreateManyRelated`에 슬라이스를 전달합니다. `model.CreateManyRelated(r, &post, tags, "tags")`처럼 슬라이스 뒤에 이름을 전달할 수 있습니다. [`model.CreateMany`](models.md#creating-many-models)처럼 모든 모델을 하나의 트랜잭션에서 생성하므로, 삽입이 하나라도 실패하면 Laravel은 어떤 모델도 생성하지 않습니다:

```go
tags := []models.Tag{{Name: "Go"}, {Name: "Laravel"}}
if err := model.CreateManyRelated(r, &post, tags); err != nil {
	return web.Fail(err)
}
```

<!-- As with `model.Create`, each model you create through a relationship runs its `Creating` [hook](models.md#hooks) and dispatches its `model.Created` [event](models.md#events). -->
`model.Create`와 마찬가지로 연관관계를 통해 생성하는 각 모델은 `Creating` [hook](models.md#hooks)을 실행하고 `model.Created` [event](models.md#events)를 디스패치합니다.

<!-- A `belongs_to` relationship works the other way, because the foreign key is on the model you're writing. To set a post's author, pass the user to `model.Associate`. It sets the post's `user_id` to the user's ID and puts a copy of the user in the post's `User` field, so you may read `post.User` without another query. Then create the post as usual: -->
`belongs_to`는 쓰려는 모델에 외래 키가 있으므로 반대 방향으로 작동합니다. 게시물 작성자를 설정하려면 `model.Associate`에 사용자를 전달하세요. 게시물의 `user_id`를 사용자 ID로 설정하고 `User` 필드에 사용자 복사본을 넣으므로 추가 쿼리 없이 `post.User`를 읽을 수 있습니다. 그런 다음 평소처럼 게시물을 생성하세요:

```go
post := models.Post{Title: "Release notes"}
model.Associate(&post, r.User[models.User](), "user")

if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

<!-- If `Post` has only one parent relationship that accepts a `User`, you may omit `"user"` from the call to `model.Associate`: -->
`Post`에 `User`를 허용하는 부모 연관관계가 하나뿐이라면 `model.Associate` 호출에서 `"user"`를 생략할 수 있습니다:

```go
model.Associate(&post, r.User[models.User]())
```

<!-- To change the author of an existing post, associate the new author and save the post with [`model.Save`](models.md#saving-every-column): -->
기존 게시물의 작성자를 변경하려면 새 작성자를 연결하고 [`model.Save`](models.md#saving-every-column)로 게시물을 저장합니다:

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
외래 키가 관련 테이블에 있는 `has_many` 연관관계와 달리, `belongs_to_many` 연관관계는 `posts`와 `tags` 사이의 `post_tag`와 같은 조인 테이블에 연결 정보를 저장합니다. 해당 행을 직접 삽입하고 삭제하는 대신 `model` 패키지의 함수로 연결, 연결 해제, 동기화, 토글할 수 있습니다.

<!-- To link a tag to a post, pass the tag to `model.Attach`. Laravel looks for the one join-table relationship on the post that holds tags. For example, a tag picker that saves each click might add one tag to a post from a route like `/posts/{post}/tags/{tag}`: -->
게시물에 태그를 연결하려면 `model.Attach`에 태그를 전달합니다. Laravel은 게시물에서 태그를 담는 조인 테이블 연관관계를 찾습니다. 예를 들어 클릭할 때마다 저장하는 태그 선택기는 `/posts/{post}/tags/{tag}`과 같은 라우트에서 게시물에 태그 하나를 추가할 수 있습니다:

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
`Attach`는 `model.Attach(r, &post, tag1, tag2)` 또는 `model.Attach(r, &post, tags...)`와 같이 저장된 모델이나 포인터를 받습니다. 태그가 이미 연결되어 있어도 조인 행을 삽입하며, 이 경우 조인 테이블의 고유 인덱스로 인해 삽입이 실패합니다.

<!-- If the post may already have some of the tags, use `model.AttachMissing` to add only the missing tags. For example, if the post already has the `tutorial` tag, this call adds only `release` and keeps all existing tags: -->
게시물에 일부 태그가 이미 있을 수 있다면 `model.AttachMissing`를 사용하여 누락된 태그만 추가합니다. 예를 들어 게시물에 `tutorial` 태그가 이미 있다면 다음 호출은 `release`만 추가하고 기존 태그는 모두 유지합니다.

```go
changes, err := model.AttachMissing(r, &post, tutorial, release)
```

<!-- `changes.Attached` contains the models you added. -->
`changes.Attached`에는 추가한 모델이 들어 있습니다.

<!-- To remove links without deleting the related models themselves, pass the models to `model.Detach`. It returns the number of join rows it deleted: -->
관련 모델 자체는 삭제하지 않고 연결만 제거하려면 `model.Detach`에 모델을 전달합니다. 삭제한 조인 행의 수가 반환됩니다.

```go
removed, err := model.Detach(r, &post, tag)
```

<!-- If several relationships hold tags, name the one you want, as in `model.AttachTo(r, &post, "tags", tag)`. Use the same named forms when you have IDs or UUIDs instead of models. With IDs, `changes.Attached` contains IDs: -->
여러 연관관계에 태그가 있다면 `model.AttachTo(r, &post, "tags", tag)`와 같이 원하는 연관관계의 이름을 지정합니다. 모델 대신 ID나 UUID가 있는 경우에도 이름을 지정하는 동일한 형식을 사용합니다. ID를 사용하면 `changes.Attached`에 ID가 들어 있습니다.

```go
err := model.AttachTo(r, &post, "tags", tag.ID)
changes, err := model.AttachMissingTo(r, &post, "tags", ids...)
removed, err := model.DetachFrom(r, &post, "tags", tag.ID)
```

<!-- When a form sends the complete set of related models that a model should have (like the tags picked when the author edits a post), use `model.Sync`. It attaches the IDs that aren't linked yet and detaches the linked IDs that aren't in the list, in a transaction. To detach every tag, sync an empty list: -->
폼이 모델에 있어야 할 관련 모델의 전체 집합을 보낼 때는(예: 작성자가 게시물을 수정할 때 선택한 태그) `model.Sync`를 사용하세요. 트랜잭션 내에서 아직 연결되지 않은 ID를 연결하고, 연결된 ID 중 목록에 없는 ID의 연결을 해제합니다. 모든 태그의 연결을 해제하려면 빈 목록을 동기화하세요:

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
일부 관련 모델의 연결을 반전하여 연결된 것은 해제하고 연결되지 않은 것은 연결하려면 `model.Toggle`을 사용하세요:

```go
_, err := model.Toggle(r, &post, "tags", []int64{tutorial.ID, release.ID})
```

<!-- `Sync` and `Toggle` return a `model.Changes`, whose `Attached` and `Detached` fields list the IDs that the call linked and unlinked. Its `Updated` field lists the IDs of existing [join rows](#writing-join-row-columns) that the call updated. For example, you might notify the followers of each newly added tag: -->
`Sync`와 `Toggle`는 `model.Changes`를 반환하며, 이 객체의 `Attached`와 `Detached` 필드에는 호출로 연결하거나 연결을 해제한 ID가 나열됩니다. `Updated` 필드에는 호출로 업데이트한 기존 [join rows](#writing-join-row-columns)의 ID가 나열됩니다. 예를 들어 새로 추가된 각 태그의 팔로워에게 알림을 보낼 수 있습니다.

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
조인 테이블에는 두 키 외의 값도 저장하는 경우가 많습니다. 예를 들어 사용자가 각 역할을 특정 수준으로 보유하면 `role_user`에는 `user_id`, `role_id` 외에 `level` 컬럼이 있습니다. 관리자가 사용자에게 역할을 부여할 때 관리 페이지는 수준도 설정합니다. `model.AttachWith`와 `model.SyncWith`는 각 관련 모델 ID를 해당 조인 행의 컬럼 값에 매핑한 맵을 받습니다:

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
`SyncWith`는 삽입하는 조인 행과 유지하는 조인 행 모두에 각 ID의 컬럼 값을 씁니다. 따라서 모든 역할과 수준을 보내는 폼은 역할 연결과 수준 갱신을 함께 수행합니다. `Sync`처럼 `SyncWith`도 `model.Changes`를 반환하며, `Updated` 필드는 사용자가 이미 보유했고 수준을 기록한 역할을 나열합니다. 이 예제의 `owner`와 `editor`는 `models.Role` 값입니다:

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
역할을 부여하거나 역할의 레벨을 변경할 때 사용자의 다른 역할을 유지하려면 `model.AttachMissingWith`를 사용합니다. `AttachWith`와 `AttachMissingWith`는 모두 모델이나 포인터를 맵 키로 받습니다. 모델에 슬라이스나 맵이 포함되어 있으면 포인터를 사용합니다. ID를 사용하거나 일치하는 연관관계가 여러 개이면 연관관계 이름을 마지막에 전달합니다. 호출 결과의 `Attached`에는 새로 부여된 역할이, `Updated`에는 조인 행이 변경된 기존 역할이 표시됩니다.

```go
changes, err := model.AttachMissingWith(r, &user, map[*models.Role]db.Values{
	&editor: {"level": "member"},
})
```

<!-- To change the columns of one join row without attaching or detaching anything, pass the related model (or its ID) and the new column values to `model.UpdateJoinRow`. If the user doesn't hold the role, `UpdateJoinRow` changes nothing: -->
연결이나 해제 없이 조인 행 하나의 컬럼을 바꾸려면 관련 모델 또는 ID와 새 컬럼 값을 `model.UpdateJoinRow`에 전달하세요. 사용자가 해당 역할을 보유하지 않으면 `UpdateJoinRow`는 아무것도 변경하지 않습니다:

```go
err := model.UpdateJoinRow(r, &user, owner, db.Values{"level": "member"})
```

<!-- To create a new role and grant it in one step, so that a failed grant doesn't leave a role behind, wrap both writes in a [transaction](database.md#transactions). Pass the transaction's `ctx` to each write: -->
새 역할의 생성과 부여를 한 단계로 수행하고, 부여가 실패했을 때 역할만 남지 않게 하려면 두 쓰기를 [transaction](database.md#transactions)으로 감싸세요. 각 쓰기에 트랜잭션의 `ctx`를 전달하세요:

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
`db.Values` 맵은 조인 테이블의 어떤 컬럼이든 지정할 수 있습니다. 관련 모델과 함께 이 컬럼을 다시 읽고, Laravel이 조인 행의 `created_at` 및 `updated_at` 컬럼을 설정하게 하려면 [join row](#defining-join-row-models)를 선언하세요.

<a name="defining-join-row-models"></a>
<!-- ## Defining join-row models -->
## Defining join-row models

<!-- Once a join row holds a user's level, the admin page will want to show each of the user's roles with that level. To read join-row columns along with the related models, declare two structs. The first struct has a field for each join-row column you use. The second struct is the relationship's element type, which embeds the related model and holds the join row in a field tagged `model:"join"`: -->
조인 행에 사용자의 수준을 저장하면 관리 페이지는 각 역할과 수준을 함께 표시해야 합니다. 관련 모델과 조인 행 컬럼을 함께 읽으려면 구조체 두 개를 선언하세요. 첫 번째는 사용하는 조인 행 컬럼별 필드를 갖습니다. 두 번째는 연관관계의 요소 타입이며, 관련 모델을 임베딩하고 `model:"join"` 태그가 있는 필드에 조인 행을 보관합니다:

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
조인 행의 필드는 모델 필드처럼 컬럼에 매핑되므로 `CreatedAt`은 `created_at`을 읽습니다. 필요한 컬럼만 나열하세요. 키 컬럼인 `user_id`와 `role_id`도 필드로 포함할 수 있습니다.

<!-- As on a model, `CreatedAt` and `UpdatedAt` fields turn on timestamps. When the relationship's write functions insert a join row, they set both columns, and when they change a join row, they set `updated_at`, unless you pass your own value for the column. A relationship whose field holds plain `[]Role` declares no join row, so its writes leave these columns alone. -->
모델과 마찬가지로 `CreatedAt`, `UpdatedAt` 필드는 타임스탬프를 활성화합니다. 연관관계의 쓰기 함수가 조인 행을 삽입하면 두 컬럼을 설정하고, 변경하면 `updated_at`을 설정합니다. 단, 직접 컬럼 값을 전달하면 그 값을 사용합니다. 필드가 일반 `[]Role`인 연관관계는 조인 행을 선언하지 않으므로 이 컬럼들을 변경하지 않습니다.

<!-- Then give the relationship field the element type. The relationship still reads the `roles` table, with `role_user` as its join table: -->
그런 다음 연관관계 필드에 요소 타입을 지정하세요. 연관관계는 여전히 `roles` 테이블을 읽으며 조인 테이블로 `role_user`를 사용합니다:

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
연관관계를 로드하면 Laravel은 각 역할과 함께 조인 행을 읽습니다. `UserRole`은 `Role`을 임베딩하므로 역할의 필드를 직접 읽고 `Join` 필드에서 조인 행을 읽을 수 있습니다:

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
역할을 `models.Role`를 받는 함수나 `model.Update` 같은 쓰기 작업에 전달하려면 `role.Role`를 전달하세요.

<a name="querying-join-rows-directly"></a>
<!-- ### Querying join rows directly -->
### Querying join rows directly

<!-- Sometimes you want a user's roles with their join rows without loading the roles into the user, to show one page of a long list. Pass the element type to `model.Related`. For example, this query paginates the user's roles 15 at a time, ordered by when each membership was created, and returns each role with its `Membership`: -->
긴 목록의 한 페이지를 표시하기 위해, 역할을 사용자에 로드하지 않고 사용자의 역할과 해당 조인 행을 가져오고 싶을 때가 있습니다. 요소 타입을 `model.Related`에 전달하세요. 예를 들어, 이 쿼리는 각 멤버십이 생성된 시점순으로 정렬하여 사용자의 역할을 한 번에 15씩 페이지로 나누고, 각 역할을 해당 `Membership`와 함께 반환합니다:

```go
roles, err := model.Related[models.UserRole](&user, "roles").
	Latest("role_user.created_at").
	Paginate(r, r.Page(15))
```

<!-- The query reads the `roles` table, but its read methods, such as `Get`, `First`, `Find`, `ChunkByID`, and the paginators, return `UserRole` values. `Find` reads one linked role with its join row by the role's ID, and returns a `*db.NotFoundError` when the user doesn't hold that role: -->
쿼리는 `roles` 테이블을 읽지만 `Get`, `First`, `Find`, `ChunkByID`, 페이지네이터 같은 조회 메서드는 `UserRole` 값을 반환합니다. `Find`는 역할 ID로 연결된 역할 하나와 조인 행을 읽으며, 사용자가 해당 역할을 보유하지 않으면 `*db.NotFoundError`를 반환합니다:

```go
role, err := model.Related[models.UserRole](&user, "roles").Find(r, 2)
```

<!-- This works on every `belongs_to_many` relationship, including one whose field holds plain `[]Role`. So if only a few pages need the join rows, the relationship field may stay `[]Role`, and `model.Related[models.Role]` reads plain roles. -->
필드가 일반 `[]Role`인 경우를 포함한 모든 `belongs_to_many` 연관관계에서 작동합니다. 따라서 일부 페이지만 조인 행이 필요하다면 연관관계 필드는 `[]Role`로 유지할 수 있으며, `model.Related[models.Role]`은 일반 역할을 읽습니다.

<a name="filtering-and-ordering-by-join-row-columns"></a>
<!-- ### Filtering and ordering by join-row columns -->
### Filtering and ordering by join-row columns

<!-- Sometimes you need only the related models whose join rows match a condition, like the roles a user owns. A query of a `belongs_to_many` relationship joins the join table, so you may use the join table's columns in clauses when you prefix them with the table's name (`role_user.level`). This works in `model.Related` queries and in the functions you pass to `WithWhere`, `WithCountWhere`, `HasWhere`, and `DoesntHaveWhere`. For example, this query loads each user's owner roles, newest first: -->
사용자가 소유한 역할처럼 조인 행이 특정 조건과 일치하는 관련 모델만 필요한 경우가 있습니다. `belongs_to_many` 연관관계의 쿼리는 조인 테이블을 조인하므로, 조인 테이블의 컬럼 앞에 테이블 이름(`role_user.level`)을 붙여 절에서 사용할 수 있습니다. 이는 `model.Related` 쿼리와 `WithWhere`, `WithCountWhere`, `HasWhere`, `DoesntHaveWhere`에 전달하는 함수에서 동작합니다. 예를 들어 다음 쿼리는 각 사용자의 owner 역할을 최신순으로 로드합니다.

```go
users, err := model.Query[models.User]().
	WithWhere("roles", func(q *model.Builder[models.UserRole]) *model.Builder[models.UserRole] {
		return q.WhereEq("role_user.level", "owner").Latest("role_user.created_at")
	}).
	Get(r)
```

<!-- To find the users who own any role, filter `HasWhere` by the join table's column: -->
역할을 하나라도 소유한 사용자를 찾으려면 조인 테이블의 컬럼으로 `HasWhere`를 필터링합니다:

```go
owners, err := model.Query[models.User]().
	HasWhere("roles", func(q *model.Builder[models.Role]) *model.Builder[models.Role] {
		return q.WhereEq("role_user.level", "owner")
	}).
	Get(r)
```

<!-- To check one user's level without loading their roles (for example, in an [ability that queries the database](authorization.md#abilities-that-query-the-database)), filter the relationship's query and call `Exists`. This query checks whether the user owns the `billing` role: -->
사용자의 역할을 로드하지 않고 해당 사용자의 수준을 확인하려면(예: [ability that queries the database](authorization.md#abilities-that-query-the-database)에서), 관계 쿼리를 필터링하고 `Exists`를 호출하세요. 이 쿼리는 사용자가 `billing` 역할을 소유하고 있는지 확인합니다:

```go
isOwner, err := model.Related[models.Role](&user, "roles").
	WhereEq("name", "billing").
	WhereEq("role_user.level", "owner").
	Exists(r)
```

<!-- Laravel reads a column name without a table prefix as a column of the related model, and checks the name against the model's fields. Laravel doesn't check the names of join-table columns, so a misspelled join-table column fails when the database runs the query. -->
Laravel은 테이블 접두사가 없는 컬럼 이름을 관련 모델의 컬럼으로 해석하며 모델 필드와 대조합니다. 조인 테이블 컬럼 이름은 확인하지 않으므로 철자가 잘못되면 데이터베이스에서 쿼리를 실행할 때 실패합니다.

<a name="polymorphic-relationships"></a>
<!-- ## Polymorphic relationships -->
## Polymorphic relationships

<!-- Sometimes one kind of model belongs to more than one kind of parent. For example, your application might let users comment on both blog posts and videos. Rather than keep a separate comments table for each kind of parent, a polymorphic relationship keeps every comment in one `comments` table. Each row records which kind of model the comment belongs to, and the key of that model. -->
한 종류의 모델이 여러 종류의 부모에 속할 수 있습니다. 예를 들어 애플리케이션에서 블로그 게시물과 동영상 모두에 댓글을 허용할 수 있습니다. 다형적 연관관계는 부모 종류마다 댓글 테이블을 따로 두는 대신 모든 댓글을 하나의 `comments` 테이블에 저장합니다. 각 행은 댓글이 속한 모델의 종류와 키를 기록합니다.

<!-- The `comments` table holds a type column and a key column for the parent. In the table's migration, the schema builder's `Morphs` method adds both columns and an index on the pair: -->
`comments` 테이블에는 부모를 위한 타입 컬럼과 키 컬럼이 있습니다. 테이블 마이그레이션에서 스키마 빌더의 `Morphs` 메서드로 두 컬럼과 두 컬럼을 묶은 인덱스를 추가합니다:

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
`Morphs("commentable")`은 문자열 `commentable_type`과 큰 정수 `commentable_id`를 추가합니다. 부모의 키가 UUID 또는 ULID라면 `UUIDMorphs`나 `ULIDMorphs`를 사용하고, 아무 부모에도 속하지 않을 수 있는 행이라면 `Nullable` 형태를 사용하세요.

<a name="declaring-polymorphic-relationships"></a>
<!-- ### Declaring polymorphic relationships -->
### Declaring polymorphic relationships

<!-- A comment's parent may be a post or a video, so the comment's relationship field holds an interface that both `*Post` and `*Video` implement. Declare the interface beside the `Comment` model, give the interface an unexported method, and tag the field `model:"morph_to"`: -->
댓글의 부모는 게시물이나 동영상일 수 있으므로 댓글의 연관관계 필드는 `*Post`와 `*Video`가 모두 구현하는 인터페이스를 보관합니다. `Comment` 모델 옆에 인터페이스를 선언하고 내보내지 않는 메서드를 추가한 뒤, 필드에 `model:"morph_to"` 태그를 지정하세요:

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
그런 다음 각 부모 모델에 인터페이스의 메서드를 추가하세요. 이 메서드가 있으면 다른 모델을 댓글의 부모로 설정하려 할 때 컴파일러가 거부합니다:

```go
// models/post.go
func (*Post) commentable() {}
```

```go
// models/video.go
func (*Video) commentable() {}
```

<!-- A `morph_to` field reads the two columns named after the field, so `Commentable` reads `commentable_type` and `commentable_id`. If those columns are nullable, make both column fields pointers, `*string` and `*int64`. -->
`morph_to` 필드는 해당 필드의 이름을 따서 명명된 두 컬럼을 읽으므로, `Commentable`는 `commentable_type`와 `commentable_id`를 읽습니다. 이 컬럼들이 null을 허용한다면 두 컬럼 필드를 모두 포인터인 `*string`와 `*int64`로 만드세요.

<!-- The type column stores each model's morph name. By default, a model's morph name is its type's name in snake case, so a comment on a `Post` stores `post` and a comment on a `BlogPost` stores `blog_post`. Renaming a Go type therefore changes the name its rows need. To keep a name that rows already hold (for example, after you rename `Clip` to `Video`), give the model a `MorphName` method: -->
타입 열에는 각 모델의 morph 이름이 저장됩니다. 기본적으로 모델의 morph 이름은 해당 타입 이름의 스네이크 케이스 형태이므로, `Post`에 달린 댓글은 `post`을 저장하고 `BlogPost`에 달린 댓글은 `blog_post`을 저장합니다. 따라서 Go 타입의 이름을 바꾸면 해당 행에 필요한 이름도 바뀝니다. 행에 이미 저장된 이름을 유지하려면(예를 들어 `Clip`의 이름을 `Video`으로 바꾼 후), 모델에 `MorphName` 메서드를 정의하세요:

```go
// models/video.go
func (Video) MorphName() string { return "clip" }
```

<!-- Go can't list the types that implement an interface, so you list every model that a type column may name in the `Morphs` field of your application's options, in `bootstrap/app.go`. Each `morph_to` relationship reads the models in `Morphs` that implement its interface: -->
Go는 인터페이스를 구현하는 타입을 나열할 수 없으므로, 타입 컬럼이 지정할 수 있는 모든 모델을 `bootstrap/app.go`의 애플리케이션 옵션 `Morphs` 필드에 나열해야 합니다. 각 `morph_to` 연관관계는 `Morphs` 중 자신의 인터페이스를 구현하는 모델을 읽습니다:

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Morphs: []any{models.Post{}, models.Video{}},
}
```

<!-- If a row's type column holds a name that no model in `Morphs` uses, reading that row fails with an error. -->
행의 타입 컬럼에 `Morphs`의 어떤 모델도 사용하지 않는 이름이 있으면 해당 행을 읽을 때 오류가 발생합니다.

<!-- Next, declare the other side of the relationship on each parent. A `morph_many` field's `name` option names the `morph_to` relationship on the related model, so `name=commentable` refers to `Comment`'s `Commentable` field: -->
다음으로 각 부모에 반대편 연관관계를 선언하세요. `morph_many` 필드의 `name` 옵션은 관련 모델의 `morph_to` 연관관계 이름을 지정하므로 `name=commentable`은 `Comment`의 `Commentable` 필드를 가리킵니다:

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
`morph_one` 관계는 게시물의 표지 이미지처럼 부모에 관련 행이 최대 하나만 있을 때 `morph_many`과 같은 패턴을 따릅니다. 이 예제에서 `Image`에는 `ImageableType` 및 `ImageableID` 필드와 `Imageable`이라는 이름의 `morph_to` 필드가 있습니다. 이는 `Comment`에 `Commentable`이 있는 것과 같습니다.

<!-- You may use `morph_many` and `morph_one` relationships with `With`, `Has`, `HasWhere`, `WithCount`, `model.Related`, and `model.CreateRelated`, as you would `has_many` and `has_one` relationships. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same ID: -->
`morph_many` 및 `morph_one` 연관관계는 `has_many` 및 `has_one` 연관관계와 마찬가지로 `With`, `Has`, `HasWhere`, `WithCount`, `model.Related`, `model.CreateRelated`과 함께 사용할 수 있습니다. 이 연관관계는 타입 컬럼에 부모의 morph 이름이 담긴 행만 읽으므로, 동영상의 댓글이 같은 ID를 가진 게시물 아래에 표시되는 일은 없습니다:

```go
post, err := model.Query[models.Post]().With("comments", "image").FromRoute(r)
if err != nil {
	return web.Fail(err)
}

recent, err := model.Related[models.Comment](&post).Latest().Limit(10).Get(r)
```

<!-- On a `morph_one` relationship, you may also use [`of_many`](#has-one-of-many) to pick a single standout record (like a post's latest image): -->
`morph_one` 관계에서는 [`of_many`](#has-one-of-many)을 사용하여 특정 기준에 따라 단일 레코드(예: 게시물의 최신 이미지)를 선택할 수도 있습니다:

```go
LatestImage *Image `json:"latest_image,omitzero" model:"morph_one,name=imageable,of_many=latest"`
```

<a name="loading-polymorphic-relationships"></a>
<!-- ### Loading polymorphic relationships -->
### Loading polymorphic relationships

<!-- You load a `morph_to` relationship with `With`, as you load a `belongs_to` relationship. For example, a page of recent comments might show the title of the post or the name of the video under each comment. Because the `Commentable` field holds a pointer to either kind of parent, use a type switch to reach the model: -->
`morph_to`는 `belongs_to`처럼 `With`로 로드합니다. 예를 들어 최근 댓글 페이지는 각 댓글 아래에 게시물 제목이나 동영상 이름을 표시할 수 있습니다. `Commentable` 필드는 두 종류 중 하나의 부모 포인터를 보관하므로 타입 스위치로 모델에 접근하세요:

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
Laravel은 댓글이 참조하는 타입마다 쿼리를 하나씩 실행하므로, 게시물과 동영상에 달린 댓글 50개를 로드하려면 쿼리 세 개가 필요합니다. 댓글의 부모가 삭제된 경우, 해당 댓글의 `Commentable`은 nil로 로드됩니다.

<!-- Each kind of parent has relationships of its own, like a post's author or a video's channel. To load those relationships, call `WithWhere` once for each parent model whose relationships you need. Laravel runs each function only on the query for that function's model. This query loads every comment with its parent, along with each post's author and each video's channel and tags: -->
게시물의 작성자나 동영상의 채널처럼 부모의 각 종류에는 고유한 연관관계가 있습니다. 이러한 연관관계를 로드하려면 필요한 연관관계가 있는 각 부모 모델에 대해 `WithWhere`를 한 번씩 호출합니다. Laravel은 각 함수를 해당 함수의 모델에 대한 쿼리에서만 실행합니다. 다음 쿼리는 모든 댓글을 부모와 함께 로드하고, 각 게시물의 작성자와 각 동영상의 채널 및 태그도 로드합니다:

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
부모의 종류마다 연관관계가 다르므로 점으로 구분된 이름은 `morph_to` 연관관계를 넘어갈 수 없습니다. 따라서 `With("commentable.user")`는 패닉을 발생시키고 `WithWhere`를 안내합니다.

<!-- You may also load a `morph_to` relationship into comments you already have with `model.Load`, `model.LoadMany`, and `model.LoadManyMissing`. To find one comment's parent without loading it into the comment, pass the comment's type and key columns to [`model.FindMorph`](#writing-polymorphic-relationships): -->
`model.Load`, `model.LoadMany`, `model.LoadManyMissing`으로 이미 가진 댓글에 `morph_to` 연관관계를 로드할 수도 있습니다. 댓글에 로드하지 않고 부모 하나를 찾으려면 댓글의 타입과 키 컬럼을 [`model.FindMorph`](#writing-polymorphic-relationships)에 전달하세요:

```go
parent, err := model.FindMorph[models.Commentable](r, comment.CommentableType, comment.CommentableID)
```

<!-- A `morph_to` relationship refers to one model, so `WithCount("commentable")` panics. To check whether a comment's parent exists, filter with `Has` instead. -->
`morph_to`는 모델 하나를 참조하므로 `WithCount("commentable")`는 패닉을 발생시킵니다. 댓글의 부모가 존재하는지 확인하려면 `Has`로 필터링하세요.

<a name="filtering-polymorphic-relationships"></a>
<!-- ### Filtering by the model a relationship refers to -->
### Filtering by the model a relationship refers to

<!-- You may filter by a `morph_to` relationship as you filter by other relationships. `Has("commentable")` keeps the comments whose parent still exists, and `DoesntHave("commentable")` keeps the comments whose parent doesn't. To filter by the parent's columns, pass `HasWhere` a function that takes one parent model's builder. `HasWhere` then keeps only the comments on that kind of model. For example, this query finds the comments on posts whose titles mention Go, and skips every comment on a video: -->
다른 연관관계를 필터링하는 것처럼 `morph_to` 연관관계로 필터링할 수 있습니다. `Has("commentable")`는 부모가 여전히 존재하는 댓글을 남기고, `DoesntHave("commentable")`는 부모가 존재하지 않는 댓글을 남깁니다. 부모의 컬럼으로 필터링하려면 부모 모델 한 종류의 빌더를 받는 함수를 `HasWhere`에 전달합니다. 그러면 `HasWhere`는 해당 종류의 모델에 달린 댓글만 남깁니다. 예를 들어 다음 쿼리는 제목에 Go가 언급된 게시물의 댓글을 찾고 동영상의 댓글은 모두 제외합니다:

```go
aboutGo, err := model.Query[models.Comment]().
	HasWhere("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.WhereLike("title", "%Go%", false)
	}).
	Get(r)
```

<!-- To match more than one kind of parent in one query, join a second `HasWhere` with `OrHasWhere`. For example, this query finds the comments on posts whose titles mention Go and the comments on videos whose names mention Go: -->
하나의 쿼리에서 둘 이상의 부모 종류에 일치시키려면 두 번째 `HasWhere`를 `OrHasWhere`로 연결합니다. 예를 들어 다음 쿼리는 제목에 Go가 언급된 게시물의 댓글과 이름에 Go가 언급된 동영상의 댓글을 찾습니다:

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
이미 가진 모델 하나의 댓글을 찾으려면 부모를 `WhereBelongsTo`에 전달하세요. 타입 컬럼과 키 컬럼을 모두 비교하므로 게시물과 ID가 같은 동영상은 일치하지 않습니다:

```go
comments, err := model.Query[models.Comment]().WhereBelongsTo(&post).Get(r)
```

<!-- `model.Related[models.Comment](&post)` reads the same rows from the parent's side. -->
`model.Related[models.Comment](&post)`는 부모 측에서 동일한 행을 읽습니다.

<!-- To filter by the kind of parent without a model in hand, compare the type column with the morph name that `model.MorphName` returns. This query finds every comment on a video: -->
모델을 갖고 있지 않은 상태에서 부모 종류로 필터링하려면 타입 컬럼을 `model.MorphName`이 반환하는 morph 이름과 비교하세요. 다음 쿼리는 동영상에 달린 모든 댓글을 찾습니다:

```go
onVideos, err := model.Query[models.Comment]().
	WhereEq("commentable_type", model.MorphName[models.Video]()).
	Get(r)
```

<a name="writing-polymorphic-relationships"></a>
<!-- ### Writing polymorphic relationships -->
### Writing polymorphic relationships

<!-- When you [create a comment through its parent's relationship](#creating-related-models), Laravel sets both the type column and the key column. For example, this code creates a comment on a post: -->
[create a comment through its parent's relationship](#creating-related-models)를 사용하면 Laravel이 타입 컬럼과 키 컬럼을 모두 설정합니다. 예를 들어 다음 코드는 게시물에 댓글을 생성합니다:

```go
comment := models.Comment{Body: form.Body}
if err := model.CreateRelated(r, &post, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To set the parent directly, pass any model that implements the interface to `model.Associate`. It sets the type and key columns and puts a copy of the parent in the `Commentable` field, so reading `comment.Commentable` afterward runs no query: -->
부모를 직접 설정하려면 인터페이스를 구현한 모델을 `model.Associate`에 전달하세요. 타입과 키 컬럼을 설정하고 `Commentable` 필드에 부모 복사본을 넣으므로 이후 `comment.Commentable`을 읽어도 쿼리를 실행하지 않습니다:

```go
comment := models.Comment{Body: "Great video!"}
model.Associate(&comment, &video)

if err := model.Create(r, &comment); err != nil {
	return web.Fail(err)
}
```

<!-- To move a comment to another parent, associate the new parent and then save the comment with `model.Save(r, &comment)`. -->
댓글을 다른 부모로 옮기려면 새 부모를 연결한 뒤 `model.Save(r, &comment)`로 댓글을 저장하세요.

<!-- Sometimes a form names the parent. For example, an image's edit form might let the user pick the post or user that owns the image from a list. Take the parent's type and key as form fields, and find the parent with `model.FindMorph`. Its type argument is the `morph_to` relationship's interface, and it only finds models in `Morphs` that implement that interface: -->
폼에서 부모를 지정할 때도 있습니다. 예를 들어 이미지 편집 폼에서 이미지 소유자인 게시물이나 사용자를 목록에서 고르게 할 수 있습니다. 부모의 타입과 키를 폼 필드로 받고 `model.FindMorph`로 부모를 찾으세요. 타입 인수는 `morph_to` 연관관계의 인터페이스이며, `Morphs`에 있는 모델 중 해당 인터페이스를 구현한 것만 찾습니다:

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
타입이 인터페이스의 어떤 모델도 가리키지 않거나 해당 모델에 키와 일치하는 행이 없으면 `FindMorph`는 `*db.NotFoundError`를 반환합니다. 이 오류를 `web.Fail`에 전달하면 404로 응답합니다.

<a name="many-to-many-polymorphic-relationships"></a>
<!-- ### Many-to-many polymorphic relationships -->
### Many-to-many polymorphic relationships

<!-- Tags are a common use of a polymorphic many-to-many relationship. For example, a post may have many tags and a video may have many tags, while each tag may be on many posts and many videos. One `taggables` join table holds every link. Each row holds the tag's key, along with the type and key of the model that the tag is on: -->
태그는 다형적 다대다 연관관계의 대표적인 사용 예입니다. 예를 들어 게시물과 동영상이 각각 여러 태그를 가질 수 있으며, 각 태그도 여러 게시물과 동영상에 붙을 수 있습니다. `taggables` 조인 테이블 하나가 모든 연결을 저장합니다. 각 행은 태그 키와 함께 태그가 붙은 모델의 타입과 키를 보관합니다:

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
태그를 붙일 수 있는 각 모델은 `morph_to_many` 연관관계를 선언하고, `Tag` 모델은 태그를 붙이는 각 타입에 대해 `morphed_by_many`를 하나씩 선언합니다. `name` 옵션은 조인 테이블의 타입 및 키 컬럼 접두사이므로 `name=taggable`은 `taggable_type`과 `taggable_id`를 읽습니다:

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
기본적으로 조인 테이블의 이름은 `name`의 복수형이므로, `taggable`는 `taggables`가 됩니다. 태그 컬럼의 이름은 태그 모델 이름을 스네이크 케이스로 변환한 뒤 `_id`를 붙인 것이므로, `Tag`는 `tag_id`를 읽습니다. 테이블이나 컬럼의 이름이 다르면 `table`을 설정하고, `morph_to_many`에 `related_column`을 설정하거나 `morphed_by_many`에 `parent_column`을 설정하세요. 이 관계의 양쪽은 각자의 필드에 모델 타입을 명시하므로, 인터페이스나 `Morphs`의 항목이 필요하지 않습니다.

<!-- These relationships work as [`belongs_to_many`](#belongs-to-many) relationships do, including an element type that [holds the join row](#defining-join-row-models). They read only the join rows that hold the model's morph name. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, and `CreateRelated` write the `taggable_type` column for you, so syncing a post's tags never touches a video's tags: -->
이 연관관계는 [holds the join row](#defining-join-row-models)를 지원하는 요소 타입을 포함하여 [`belongs_to_many`](#belongs-to-many)처럼 작동합니다. 모델의 morph 이름이 있는 조인 행만 읽습니다. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, `CreateRelated`가 `taggable_type` 컬럼을 대신 기록하므로 게시물의 태그를 동기화해도 동영상 태그는 건드리지 않습니다:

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
모델을 JSON으로 반환하면(`web.JSON`을 사용하거나 [Inertia](inertia.md) props에서), 로드된 각 관계는 해당 필드의 `json` 이름으로 인코딩됩니다. 따라서 페이지는 별도의 응답 구조체 없이 관련 모델을 받습니다. 로드되지 않은 관계는 nil이므로, `json` 태그의 `omitzero`이 이를 생략하여 응답에는 로드한 관계만 포함됩니다:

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
이 핸들러는 사용자와 함께 로드한 `posts` 배열을 반환합니다. 로드한 연관관계에 모델이 없으면 `[]`로 인코딩됩니다:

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
단일 연관 모델의 경우 Laravel은 레코드가 없는 상태와 연관관계를 로드하지 않은 상태를 구분합니다. 예를 들어 `json:"editor,omitzero"`을 사용하면 `web.JSON`와 Inertia는 `editor`를 로드하기 전까지 생략합니다. 게시물에 편집자가 없다면 연관관계를 로드할 때 응답에 `"editor": null`가 추가됩니다. Go의 `json.Marshal`를 직접 호출하면 여전히 두 nil 값이 모두 생략됩니다.

<!-- Related models follow the same [serialization rules](models.md#serializing-models) as the model you return, so a related model's fields tagged `json:"-"` stay on the server. -->
연관 모델에는 반환하는 모델과 동일한 [serialization rules](models.md#serializing-models)가 적용되므로, 연관 모델에서 `json:"-"` 태그가 지정된 필드는 서버에 남습니다.

<a name="serializing-aggregates"></a>
<!-- #### Serializing aggregates -->
#### Serializing aggregates

<!-- A count or an aggregate encodes under its field's `json` name (`comments_count` or `posts_votes`), alongside the model's columns: -->
개수나 집계 값은 모델의 열과 함께 해당 필드의 `json` 이름(`comments_count` 또는 `posts_votes`)으로 인코딩됩니다:

```json
{
	"id": 1,
	"title": "Hello",
	"comments_count": 3
}
```

<!-- Because pointer fields such as `*int` and `*bool` stay nil until a query loads them, `omitzero` leaves unloaded counts and aggregates out of JSON responses. A loaded count of zero still encodes as `"comments_count": 0`, and a loaded existence check with no related models still encodes as `"has_posts": false`. If you declare an aggregate as a plain `int` or `bool` instead, queries that don't load it still send `0` or `false` to the client, and adding `omitzero` would omit loaded zero and `false` values too. -->
`*int`, `*bool` 같은 포인터 필드는 쿼리에서 로드할 때까지 nil을 유지하므로 `omitzero`는 로드하지 않은 개수와 집계를 JSON 응답에서 제외합니다. 로드한 개수가 0이면 `"comments_count": 0`으로, 관련 모델이 없는 존재 여부 확인을 로드했다면 `"has_posts": false`로 인코딩됩니다. 대신 집계를 일반 `int`나 `bool`로 선언하면 로드하지 않는 쿼리도 클라이언트에 `0`이나 `false`를 보냅니다. 이때 `omitzero`를 추가하면 로드한 0과 `false` 값도 제외됩니다.

<a name="serializing-join-rows"></a>
<!-- #### Serializing join rows -->
#### Serializing join rows

<!-- When a relationship's element type [holds a join row](#defining-join-row-models), each related model encodes with its join row nested under the join row field's `json` name (`join`, for example): -->
관계의 요소 타입이 [holds a join row](#defining-join-row-models)일 때, 각 관련 모델은 조인 행이 조인 행 필드의 `json` 이름(예: `join`) 아래에 중첩된 형태로 인코딩됩니다:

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
로드된 `morph_to` 관계는 모델의 타입을 나타내는 필드 없이, 해당 관계가 담고 있는 모델로 인코딩됩니다. 부모가 어떤 종류의 모델인지 확인하려면 댓글의 타입 열(비디오의 경우 `"commentable_type": "clip"`)을 읽으세요:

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
