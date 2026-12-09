# Database: model relationships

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
## Introduction

Database tables are often related to one another. For example, a blog post belongs to the user who wrote it, and it may have many comments. Relationships let you declare these connections on your [models](models.md) once. You may then load the related models, filter by them, and create them without writing the join queries yourself.

A relationship is a field of a model with a `model` tag that names the kind of relationship. This `Post` belongs to a user and has many comments:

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

A relationship field isn't a database column, so a query leaves the field empty until you ask for the relationship with [`With`](#eager-loading). This handler loads a post with its author and its comments, then reads the author and comments as the post's own fields:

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

Reading a relationship field never runs a query. Every query takes a context, such as `r`, so you can always see where your code talks to the database.

The shorter examples on the rest of this page run in a handler like this one and use the same imports. Examples with a form struct also import `validation` and `validation/rule`. Examples that name `db.Values` import `db`, and examples that print import `fmt`.

<a name="declaring-relationships"></a>
## Declaring relationships

Each kind of relationship holds either one related model or many of them. For example, a post has one author but many comments, so its `User` field is a pointer and its `Comments` field is a slice. To declare a relationship, tag a field with the kind of relationship and give the field the type that this table lists:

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

The `morph` kinds are [polymorphic relationships](#polymorphic-relationships), which refer to more than one kind of model, such as a comment on either a post or a video.

A relationship's name is its field's name in snake case, as a column's name is, so `Comments` is `comments` and `BlogPosts` is `blog_posts`. You pass that name to `With`, `Has`, and the other methods on this page. If you misspell a relationship's name, Laravel panics and lists the relationships the model does have:

```text
model: Post has no relationship "coments": its relationships are user, comments
```

A nil pointer or a nil slice means that the relationship wasn't loaded. Once a `has_many` or `belongs_to_many` relationship is loaded, its field holds a slice that isn't nil, even when there are no related models. A loaded `belongs_to` or `has_one` relationship with no related model stays nil.

Relationships follow Laravel's naming conventions for keys and tables. If your columns have other names, you may name them in the tag after the kind and a comma, as in `model:"belongs_to,foreign_key=author_id"`.

<a name="belongs-to"></a>
### Belongs to

A `belongs_to` relationship reads a foreign key column on this model that holds the related model's ID. By default, the foreign key is the relationship's name followed by `_id`, so `User` reads `user_id`. If the column is nullable, such as a post's `editor_id`, make the key field a pointer. A post without an editor then loads a nil `Editor`:

```go
type Post struct {
	ID       int64  `json:"id"`
	UserID   int64  `json:"user_id"`
	EditorID *int64 `json:"editor_id"`

	User   *User `json:"user,omitzero" model:"belongs_to"`
	Editor *User `json:"editor,omitzero" model:"belongs_to"`
}
```

If your columns don't follow the convention, name them in the tag. `foreign_key` is this model's column, and `owner_key` is the related model's column that it matches. For example, this `Author` relationship reads the post's `author_email` column, which holds a user's `email` instead of their ID:

```go
Author *User `json:"author,omitzero" model:"belongs_to,foreign_key=author_email,owner_key=email"`
```

<a name="has-one-and-has-many"></a>
### Has one and has many

A `has_many` relationship is the other side of a `belongs_to`. For example, a user has many posts, and each post's `user_id` column holds the user's ID. By default, Laravel expects the foreign key on the related table to be this model's type name in snake case followed by `_id`, such as `user_id` for `User` and `blog_post_id` for `BlogPost`. To give the `User` model in your application its posts, add a field:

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

A `has_one` relationship follows the same convention as `has_many` when each user has at most one related row, such as a `Profile` with a `user_id` column. Its field is a pointer, which stays nil when the user has no profile:

```go
Profile *Profile `json:"profile,omitzero" model:"has_one"`
```

If the related model's column has another name, or holds something other than this model's ID, name the columns with `foreign_key` and `local_key`. For example, this relationship holds the posts whose `author_email` column matches the user's `email`:

```go
AuthoredPosts []Post `json:"authored_posts,omitzero" model:"has_many,foreign_key=author_email,local_key=email"`
```

<a name="belongs-to-many"></a>
### Belongs to many

Some relationships go both ways. For example, a post may have many tags, and each tag may be on many posts. A `belongs_to_many` relationship links two models like these through a join table, where each row holds the key of one post and the key of one tag. Declare the relationship on both models:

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

By default, Laravel expects these names for the join table and its columns:

| Option | Default | For `Post` and `Tag` |
| --- | --- | --- |
| `table` | Both models' type names in snake case, in alphabetical order, joined by `_` | `post_tag` |
| `parent_column` | This model's type name in snake case, followed by `_id` | `post_id` |
| `related_column` | The related model's type name in snake case, followed by `_id` | `tag_id` |

Create the join table in a [migration](migrations.md). Give its two key columns a unique index so that a post can't get the same tag twice:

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

If your join table or its columns have other names, pass the options in the tag. For example, this relationship reads a user's roles from a `role_user` table whose user column is `member_id`:

```go
Roles []Role `json:"roles,omitzero" model:"belongs_to_many,table=role_user,parent_column=member_id,related_column=role_id"`
```

<a name="has-one-of-many"></a>
### Has one of many

Sometimes a model has many related models, but you often need only one of them. For example, a user may have placed many orders, while their account page shows only the latest one. Declare a `has_one` field with the `of_many` option next to the `has_many` field:

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Orders      []Order `json:"orders,omitzero" model:"has_many"`
	LatestOrder *Order  `json:"latest_order,omitzero" model:"has_one,of_many=latest"`
}
```

`LatestOrder` holds the order with the largest ID, and `of_many=oldest` would pick the order with the smallest ID. To pick by another column, name the column after `max:` or `min:`. These relationships pick the most recently placed order and the most expensive order:

```go
LatestOrder  *Order `json:"latest_order,omitzero" model:"has_one,of_many=max:placed_at"`
LargestOrder *Order `json:"largest_order,omitzero" model:"has_one,of_many=max:price"`
```

If two orders share the largest price, Laravel picks the order with the larger ID, and `min:` picks the order with the smaller ID. An order whose column is NULL is never picked. `morph_one` and [`has_one_through`](#has-many-through) relationships accept `of_many` too.

A `has_one` relationship with `of_many` works like any other `has_one` relationship. You may load it with `With`, count it, query it with `model.Related`, and filter by it with `WhereHas`. A condition applies to the order that the relationship picked. For example, this query finds the users whose latest order is still pending, not the users who have any pending order:

```go
waiting, err := model.Query[models.User]().
	WhereHas("latest_order", func(q *model.Builder[models.Order]) *model.Builder[models.Order] {
		return q.Where("status", "=", "pending")
	}).
	With("latest_order").
	Get(r)
```

[Constrained eager loads](#constraining-eager-loads) also apply after Laravel picks the order, so `WithQuery("latest_order", ...)` loads each user's latest order only when that order meets the clauses. If you want the latest order among the orders that meet a condition, such as the latest paid order, give the relationship a [`scope`](#filtered-relationships). Laravel applies the scope before it picks the order.

<a name="filtered-relationships"></a>
### Filtered relationships

Sometimes you want a relationship that holds only some of the related rows. For example, a user's profile page may list only their published posts, and the admin page may need only the roles a user administers. Write a method on the related model that adds the conditions, shaped like a [scope](models.md#scopes), and name the method in the relationship's `scope` option:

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

`PublishedPosts` works like any other `has_many` relationship, but it reads only published posts. The same goes for `model.Related`, `With`, `WithCount`, `Has`, `WhereHas`, `DoesntHave`, and the [aggregates](#sums-extremes-averages-and-existence). For example, this query lists the users who have published a post and loads their published posts:

```go
authors, err := model.Query[models.User]().Has("published_posts").With("published_posts").Get(r)
```

Every kind of relationship except `morph_to` accepts `scope`. If the tag names a method that doesn't exist, or a method that doesn't take and return the related model's builder, Laravel panics the first time you use the relationship and names the method it expects.

A `belongs_to_many` scope may also filter by the columns of the join table. For example, this scope keeps the roles whose `role_user` row holds the level `admin`:

```go
// models/role.go
func (Role) Administered(q *model.Builder[Role]) *model.Builder[Role] {
	return q.Where("role_user.level", "=", "admin")
}
```

```go
AdminRoles []Role `json:"admin_roles,omitzero" model:"belongs_to_many,table=role_user,scope=Administered"`
```

When you [sync join rows](#attaching-and-syncing-join-rows) through a filtered `belongs_to_many` relationship, `model.Detach`, `Sync`, `Toggle`, and `UpdateJoinRow` change only the join rows of the roles that the scope keeps. So `model.Sync(r, &user, "admin_roles", form.RoleIDs)` leaves the user's other roles alone.

A write through a filtered relationship doesn't set the columns that its scope checks, so you need to set those columns yourself. For example, `model.CreateRelated(r, &user, "published_posts", &post)` creates a draft unless you set the post's `PublishedAt`. Likewise, `model.Attach(r, &user, "admin_roles", role.ID)` inserts a join row whose `level` is the column's default. To grant the role as an admin, pass the level with `model.AttachWith`:

```go
err := model.AttachWith(r, &user, "admin_roles", map[int64]db.Values{
	role.ID: {"level": "admin"},
})
```

The scope applies wherever you use the relationship. For example, `model:"has_one,of_many=latest,scope=Published"` holds the latest published post, and a [through relationship](#has-many-through) such as `model:"has_many_through,through=published_posts.comments"` reads only the comments on published posts.

<a name="has-many-through"></a>
### Has one through and has many through

A through relationship reaches distant rows through an intermediate model. For example, a project may have many environments, and each environment may have many deployments. The `deployments` table has no column that refers to a project, but a project's deployments are the deployments of its environments. Declare a `has_many_through` relationship that goes through the project's environments:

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

The `through` option names two relationships joined by a dot. The first is this model's relationship to the intermediate model, and the second is the intermediate model's relationship to the related model. Each may be a `has_one`, `has_many`, `morph_one`, or `morph_many` relationship without `of_many`. Laravel takes the keys and columns from those two relationships, so a through relationship has no key or column options. It does accept [`scope`](#filtered-relationships), and `has_one_through` accepts [`of_many`](#has-one-of-many).

A `has_one_through` relationship follows the same pattern when there's at most one related row. For example, a mechanic has one car and a car has one owner, so a mechanic's `CarOwner` goes through the mechanic's `car` relationship. To pick one of many rows through the intermediate model, such as a project's latest deployment in any environment, put `of_many` on the through relationship itself:

```go
CarOwner         *Owner      `json:"car_owner,omitzero" model:"has_one_through,through=car.owner"`
LatestDeployment *Deployment `json:"latest_deployment,omitzero" model:"has_one_through,through=environments.deployments,of_many=latest"`
```

You may use a through relationship with `With`, `WithCount`, `Has`, `WhereHas`, and `model.Related`, as you would a `has_many` or `has_one` relationship. Its query joins the intermediate table, so you may also filter by that table's columns. For example, this query reads only the project's production deployments:

```go
deployments, err := model.Related[models.Deployment](&project, "deployments").
	Where("environments.name", "=", "production").
	Get(r)
```

A through relationship is read-only, because Laravel can't tell which environment a new deployment should belong to. Create the deployment through its environment instead, as in `model.CreateRelated(r, &environment, "deployments", &deployment)`. If you call `model.CreateRelated` through the project's `deployments` relationship, Laravel panics and points you to `Environment`'s `deployments` relationship.

<a name="eager-loading"></a>
## Eager loading

Eager loading keeps the number of queries small when you list models with their related models. For example, a page might list 25 posts with each author's name. If you found each post's author in a loop, you'd run 26 queries: one for the posts and one for each author. Eager loading needs only two queries. Pass the relationship's name to `With`, and Laravel loads the relationship into every model the query returns:

```go
posts, err := model.Query[models.Post]().With("user").Latest("created_at").Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "by", post.User.Name)
}
```

The query for the posts runs first. Then one more query loads the authors of all those posts, and Laravel puts each author in its post's `User` field. To load several relationships, name each one, as in `With("user", "comments", "tags")`. Each relationship runs one query, however many posts there are.

`With` works with every method that reads models, including `Get`, `First`, `Find`, `Sole`, `ChunkByID`, `LazyByID`, and the [paginators](pagination.md).

<a name="nested-eager-loading"></a>
### Nested eager loading

Sometimes you need the relationships of the related models too, such as the author of each comment on a post. To load them, join the relationship names with a dot. This query loads each post's author, each post's comments, and each comment's author:

```go
posts, err := model.Query[models.Post]().With("user", "comments.user").Get(r)
```

Each level runs one query, so this example runs four queries: the posts, their authors, their comments, and the comments' authors.

<a name="constraining-eager-loads"></a>
### Constraining eager loads

Sometimes you don't need every related model. For example, a list of authors might show only each author's three newest posts. To load only some related models, use `WithQuery`. It takes the relationship's name and a function that receives a builder for the related model and adds clauses to the query that loads them. This query loads each user's three newest posts and those posts' comments:

```go
users, err := model.Query[models.User]().
	WithQuery("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.With("comments").Latest("created_at").Limit(3)
	}).
	Get(r)
```

A `Limit` or `Offset` applies to each user's posts, not to all the posts together, so every user gets three posts of their own. When you limit a load, also give it an order so that you choose which posts each user gets.

If you pass a dotted name, the clauses apply only to the last relationship, and Laravel loads the relationships before it in full. For example, `WithQuery("posts.comments", ...)` loads every post of each user, but only the comments that match the clauses.

<a name="counting-related-models"></a>
### Counting related models

Sometimes you need to know how many related models there are without loading them. For example, a list of posts might show how many comments each post has. Give the model a field named for the relationship followed by `Count`, and tag the field `model:"count"`:

```go
type Post struct {
	// ...

	Comments      []Comment `json:"comments,omitzero" model:"has_many"`
	CommentsCount int       `json:"comments_count" model:"count"`
}
```

Then pass the relationship to `WithCount`, and Laravel sets each post's `CommentsCount` field:

```go
posts, err := model.Query[models.Post]().WithCount("comments").Get(r)
if err != nil {
	return web.Fail(err)
}

for _, post := range posts {
	fmt.Println(post.Title, "has", post.CommentsCount, "comments")
}
```

If you only want to count some of the comments, use `WithCountQuery`. Like `WithQuery`, it takes a function that adds clauses to the related model's query. This query counts each post's approved comments:

```go
posts, err := model.Query[models.Post]().
	WithCountQuery("comments", func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.Where("approved", "=", true)
	}).
	Get(r)
```

If a page should leave out a count that the query didn't load, declare the count field as an `*int` and tag it `json:"comments_count,omitzero"`. The field stays nil until a query counts the comments.

<a name="sums-extremes-averages-and-existence"></a>
### Sums, extremes, averages, and existence

Besides counting related models, you may add up, average, or pick the largest or smallest value of a related model's column without loading the related models. For example, a list of authors might show each author's total votes across their posts and when they last published. Give the model a field for each value, and tag the field with the function, the relationship, and the related model's column:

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

Then pass the relationship and the column to `WithSum`, `WithAvg`, `WithMin`, or `WithMax`. To check whether any related models exist, pass the relationship to `WithExists`:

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

Each function needs a field of a type that can hold its result. This table lists the field type for each tag, and the value that the field holds when the user has no posts:

| Tag | Field | Without related models |
| --- | --- | --- |
| `sum=posts.votes` | An integer or a float | 0 |
| `avg=posts.votes` | A float, usually `*float64` | `nil` |
| `min=posts.votes`, `max=posts.votes` | The column's type, usually a pointer to it | `nil`, or the zero value |
| `exists=posts` | `bool` | `false` |

Each aggregate runs one query, however many users there are. If the model has no field for an aggregate, Laravel panics and names the tag to add. To aggregate only some of the related rows, such as the votes on published posts, aggregate a [filtered relationship](#filtered-relationships), as in `sum=published_posts.votes`.

<a name="loading-into-models-you-already-have"></a>
### Loading into models you already have

Sometimes you already have a model, such as a user from the route, and then need its relationships. Pass the model to `model.Load` with the relationship names, which may be dotted names like the names you pass to `With`:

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

To load relationships into a slice of models, use `model.LoadMany`. Like `With`, it runs one query for each relationship, however many models the slice holds:

```go
err := model.LoadMany(r, users, "posts")
```

`Load` and `LoadMany` run their queries every time and replace whatever the relationship fields already hold. If some of your models may already hold a relationship, use `model.LoadMissing` or `model.LoadManyMissing` instead. For example, a helper might prepare a feed of posts with their authors, while some of its callers already loaded the authors with `With`. `LoadManyMissing` loads authors only into the posts whose `User` field is nil, and runs no query when every post already holds its author:

```go
func withAuthors(ctx context.Context, posts []models.Post) error {
	return model.LoadManyMissing(ctx, posts, "user")
}
```

Because a loaded `belongs_to` or `has_one` relationship with no related model stays nil, `LoadMissing` and `LoadManyMissing` query for that relationship again.

You may also count related models or [aggregate their columns](#sums-extremes-averages-and-existence) for a model you already have. `model.LoadCount` sets the model's count field as `WithCount` does in a query, and `model.LoadSum`, `LoadAvg`, `LoadMin`, `LoadMax`, and `LoadExists` set the aggregate fields. For example, this handler shows a user from the route with their `PostsCount` and the total votes on their posts:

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

These functions load into one model at a time. When you read many models, add `WithCount` and the other aggregates to the query instead, so that one query counts the related models of every model.

<a name="querying-related-models"></a>
## Querying related models

Sometimes you want one model's related models with clauses of their own. For example, a post's page might show only its ten newest approved comments. `model.Related` starts a query of one model's related models. Its type argument is the related model, and it takes a pointer to the model and the relationship's name:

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

The query is a [model query](models.md#retrieving-models) that already keeps only this post's comments, so you may use every clause and read method on it, including `Count`, `Pluck`, and `With`. For example, this query counts the post's approved comments:

```go
approved, err := model.Related[models.Comment](&post, "comments").Where("approved", "=", true).Count(r)
```

`Related` works with every kind of relationship except `morph_to`. For example, `model.Related[models.Tag](&post, "tags")` queries the post's tags through the join table, and `model.Related[models.User](&post, "user").First(r)` reads the post's author.

Laravel joins your conditions to the condition that keeps this post's comments with `and`. A condition that you add with `OrWhere` would be joined with `or` instead, and would match other posts' comments too. To combine conditions with `or`, put them in a `WhereGroup`. For example, this query reads the post's approved comments and the signed-in user's own comments on the post:

```go
viewer := r.User[models.User]()

comments, err := model.Related[models.Comment](&post, "comments").
	WhereGroup(func(q *model.Builder[models.Comment]) *model.Builder[models.Comment] {
		return q.Where("approved", "=", true).OrWhere("user_id", "=", viewer.ID)
	}).
	Get(r)
```

<a name="filtering-by-related-models"></a>
## Filtering by related models

Sometimes you want only the models that have related models. For example, an authors page might list only the users who have written a post. Pass the relationship to `Has`. To find the users who haven't written a post, use `DoesntHave`:

```go
authors, err := model.Query[models.User]().Has("posts").Get(r)
lurkers, err := model.Query[models.User]().DoesntHave("posts").Get(r)
```

To keep the models whose related models match conditions, use `WhereHas`. Like `WithQuery`, it takes a function that adds clauses to the related model's query. This query finds the users who have written a popular post:

```go
popular, err := model.Query[models.User]().
	WhereHas("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 100)
	}).
	Get(r)
```

`WhereDoesntHave` is the opposite of `WhereHas`. This table lists what each method keeps when you filter users by their posts:

| Method | Keeps the models that have |
| --- | --- |
| `Has("posts")` | At least one post |
| `WhereHas("posts", query)` | At least one post that `query` matches |
| `DoesntHave("posts")` | No posts |
| `WhereDoesntHave("posts", query)` | No post that `query` matches, which includes having no posts |

A dotted name looks through each relationship in turn. For example, `Has("posts.comments")` keeps the users who have a post with at least one comment.

Each of these methods joins its condition to the ones before it with `and`. To join it with `or` instead, use `OrHas`, `OrDoesntHave`, `OrWhereHas`, or `OrWhereDoesntHave`. For example, this query finds the users who have written a popular post or who have a `laravel.com` address:

```go
users, err := model.Query[models.User]().
	WhereLike("email", "%@laravel.com", false).
	OrWhereHas("posts", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 100)
	}).
	Get(r)
```

<a name="filtering-by-a-parent"></a>
### Filtering by a parent you already have

Sometimes you hold a parent model and want the models that belong to it, such as the posts of the user from the route, in a query that starts from the posts. Pass the `belongs_to` relationship and the parent to `WhereBelongsTo`, which compares the post's `user_id` with the user's ID, or with the column the relationship's `owner_key` names:

```go
posts, err := model.Query[models.Post]().WhereBelongsTo("user", &user).Latest("created_at").Get(r)
```

`OrWhereBelongsTo` joins the condition with `or`, such as for the posts of either of two users. When you only need one parent's models, `model.Related[models.Post](&user, "posts")` reads the same rows from the user's side.

<a name="filtering-by-the-number-of-related-models"></a>
### Filtering by the number of related models

Sometimes one related model isn't enough. For example, a leaderboard might list only the users who have written three posts or more. Pass `HasCount` the relationship, an operator, and a count, and Laravel compares each user's number of posts with the count:

```go
prolific, err := model.Query[models.User]().HasCount("posts", ">=", 3).Get(r)
```

To count only some of the related models, use `WhereHasCount`, which also takes a function that adds clauses to the related model's query. This query finds the users who have at least three posts with more than 10 votes each:

```go
popular, err := model.Query[models.User]().
	WhereHasCount("posts", ">=", 3, func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("votes", ">", 10)
	}).
	Get(r)
```

The operator may be `=`, `<>`, `<`, `<=`, `>`, or `>=`. If zero meets the comparison, as in `HasCount("posts", "<", 3)`, the query also keeps the users who have no posts at all.

<a name="creating-related-models"></a>
## Creating related models

When a reader comments on a post, the new comment's `post_id` column must hold the post's ID. Rather than set the ID yourself, you may create the comment through the post's `comments` relationship. Pass `model.CreateRelated` the post, the relationship's name, and the comment, and Laravel sets `post_id` before it creates the comment, as [`model.Create`](models.md#creating-models) would:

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

Afterward, `comment` holds its new ID and its `post_id`. If the relationship names its own keys, such as `foreign_key=author_email,local_key=email`, Laravel sets those columns instead. `model.CreateRelated` works through `has_one`, `has_many`, and `belongs_to_many` relationships.

A `belongs_to` relationship works the other way, because the foreign key is on the model you're writing. To set a post's author, pass the user to `model.Associate`. It sets the post's `user_id` to the user's ID and puts a copy of the user in the post's `User` field. Then create or save the post as usual:

```go
user := r.User[models.User]()

post := models.Post{Title: "Release notes"}
model.Associate(&post, "user", user)

if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

Through a `belongs_to_many` relationship, `model.CreateRelated` inserts the related model and the join row that links it in one transaction. For example, this code creates a tag and links it to the post. If inserting the join row fails, Laravel removes the new tag too:

```go
tag := models.Tag{Name: "Go"}
if err := model.CreateRelated(r, &post, "tags", &tag); err != nil {
	return web.Fail(err)
}
```

To create several related models at once, pass a slice to `model.CreateManyRelated`. Like [`model.CreateMany`](models.md#creating-many-models), it creates every model in one transaction, so if one insert fails, Laravel creates none of them:

```go
tags := []models.Tag{{Name: "Go"}, {Name: "Laravel"}}
if err := model.CreateManyRelated(r, &post, "tags", tags); err != nil {
	return web.Fail(err)
}
```

As with `model.Create`, each model you create through a relationship runs its `Creating` [hook](models.md#hooks) and dispatches its `model.Created` [event](models.md#events).

<a name="attaching-and-syncing-join-rows"></a>
## Attaching and syncing join rows

A `belongs_to_many` relationship links models through join rows, and your application decides when to add or remove those rows. For example, a post's edit form may let the author pick its tags. When the author saves the form, pass the picked tag IDs to `model.Sync`, and Laravel links the post to exactly those tags:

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

`model.Sync` is one of four functions that write a relationship's join rows. Each function takes a context, a pointer to the model, the relationship's name, and the IDs of the related models. The IDs have the same Go type as the join table's key column:

| Function | What it does |
| --- | --- |
| `model.Attach(ctx, &post, "tags", ids...)` | Inserts a join row for each ID |
| `model.Detach(ctx, &post, "tags", ids...)` | Deletes the join rows of the IDs, and returns how many it deleted |
| `model.Sync(ctx, &post, "tags", ids)` | Links exactly `ids`. It attaches the IDs that aren't linked, and detaches the linked IDs that aren't in `ids`, in a transaction |
| `model.Toggle(ctx, &post, "tags", ids)` | Detaches the IDs in `ids` that are linked, and attaches the others, in a transaction |

Sometimes a page adds or removes one tag at a time, such as a tag picker that saves each click. This handler adds one tag to a post, from a route such as `/posts/{post}/tags/{tag}`:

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

A handler that removes the tag looks the same, but calls `model.Detach(r, &post, "tags", tag.ID)` instead.

`Attach` inserts a join row even when the tag is already linked, and that insert fails on the join table's unique index. If some of the tags may already be linked, use `Sync` instead. To detach every tag, sync an empty list.

`Sync` and `Toggle` return a `model.Changes`, whose `Attached` and `Detached` fields list the IDs that the call linked and unlinked. For example, you might notify the followers of each newly added tag:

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
### Writing join-row columns

A join table often holds more than the two keys. For example, a user may hold each role at a level, so `role_user` has a `level` column next to `user_id` and `role_id`. When an admin grants a user a role, the admin page also sets the level. `model.AttachWith` and `model.SyncWith` take a map from each related model's ID to the column values of its join row:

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

`SyncWith` writes each ID's column values to the join rows it inserts and to the join rows it keeps. So a form that sends every role with its level both links the roles and updates their levels. Like `Sync`, `SyncWith` returns a `model.Changes`. In this example, `owner` and `editor` are `models.Role` values:

```go
changes, err := model.SyncWith(r, &user, "roles", map[int64]db.Values{
	owner.ID:  {"level": "owner"},
	editor.ID: {"level": "member"},
})
```

To change the columns of one join row, pass the related model's ID and the new column values to `model.UpdateJoinRow`. If the user doesn't hold the role, `UpdateJoinRow` changes nothing:

```go
err := model.UpdateJoinRow(r, &user, "roles", owner.ID, db.Values{"level": "member"})
```

The `db.Values` map may name any column of the join table. If you'd like Laravel to set a join row's `created_at` and `updated_at` columns, declare `CreatedAt` and `UpdatedAt` fields on the relationship's join row, as the next section shows.

<a name="reading-join-row-columns"></a>
## Reading join-row columns

Once a join row holds a user's level, the admin page will want to show each of the user's roles with that level. To read join-row columns along with the related models, declare two structs. The first struct has a field for each join-row column you use. The second struct is the relationship's element type, which embeds the related model and holds the join row in a field tagged `model:"join"`:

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

The join row's fields map to columns as a model's fields do, so `CreatedAt` reads `created_at`. List only the columns you need. You may include the key columns, `user_id` and `role_id`, as fields too.

As on a model, `CreatedAt` and `UpdatedAt` fields turn on timestamps. When the relationship's write functions insert a join row, they set both columns, and when they change a join row, they set `updated_at`, unless you pass your own value for the column. A relationship whose field holds plain `[]Role` declares no join row, so its writes leave these columns alone.

Then give the relationship field the element type. The relationship still reads the `roles` table, with `role_user` as its join table:

```go
// models/user.go
type User struct {
	ID int64 `json:"id"`
	// ...

	Roles []UserRole `json:"roles,omitzero" model:"belongs_to_many"`
}
```

When you load the relationship, Laravel reads each role's join row along with the role. Because a `UserRole` embeds a `Role`, you may read the role's fields directly, and read the join row from its `Join` field:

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

To pass a role to a function that takes a `models.Role`, or to a write such as `model.Update`, pass `role.Role`.

Sometimes you want a user's roles with their join rows without loading the roles into the user, such as to show one page of a long list. Pass the element type to `model.Related`. This works on every `belongs_to_many` relationship, including one whose field holds plain `[]Role`. So if only a few pages need the join rows, the relationship field may stay `[]Role`:

```go
roles, err := model.Related[models.UserRole](&user, "roles").
	OrderBy("name").
	Paginate(r, r.Page(15))
```

The query reads the `roles` table, but its read methods, such as `Get`, `First`, `Find`, `ChunkByID`, and the paginators, return `UserRole` values. You may still read plain roles with `model.Related[models.Role]`.

<a name="filtering-and-ordering-by-join-row-columns"></a>
### Filtering and ordering by join-row columns

Sometimes you need only the related models whose join rows match a condition, such as the roles a user owns. A query of a `belongs_to_many` relationship joins the join table, so you may use the join table's columns in clauses when you prefix them with the table's name, as in `role_user.level`. This works in `model.Related` queries and in the functions you pass to `WithQuery`, `WithCountQuery`, and `WhereHas`. For example, this query loads each user's owner roles, newest first:

```go
users, err := model.Query[models.User]().
	WithQuery("roles", func(q *model.Builder[models.UserRole]) *model.Builder[models.UserRole] {
		return q.Where("role_user.level", "=", "owner").Latest("role_user.created_at")
	}).
	Get(r)
```

To check one user's level without loading their roles, such as in an [ability that queries the database](authorization.md#abilities-that-query-the-database), filter the relationship's query. This query checks whether the user owns the `billing` role:

```go
isOwner, err := model.Related[models.Role](&user, "roles").
	Where("name", "=", "billing").
	Where("role_user.level", "=", "owner").
	Exists(r)
```

To find the users who own any role, filter `WhereHas` by the join table's column:

```go
owners, err := model.Query[models.User]().
	WhereHas("roles", func(q *model.Builder[models.Role]) *model.Builder[models.Role] {
		return q.Where("role_user.level", "=", "owner")
	}).
	Get(r)
```

Laravel reads a column name without a table prefix as a column of the related model, and checks the name against the model's fields. Laravel doesn't check the names of join-table columns, so a misspelled join-table column fails when the database runs the query.

<a name="polymorphic-relationships"></a>
## Polymorphic relationships

Sometimes one kind of model belongs to more than one kind of parent. For example, your application might let users comment on both blog posts and videos. Rather than keep a separate comments table for each kind of parent, a polymorphic relationship keeps every comment in one `comments` table. Each row says which kind of model the comment belongs to, and the key of that model.

The `comments` table holds a type column and a key column for the parent. In the table's migration, the schema builder's `Morphs` method adds both columns and an index on the pair:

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

`Morphs("commentable")` adds `commentable_type`, a string, and `commentable_id`, a big integer. Use `UUIDMorphs` or `ULIDMorphs` when the parents have UUID or ULID keys, and the `Nullable` forms when a row may belong to nothing.

<a name="declaring-polymorphic-relationships"></a>
### Declaring polymorphic relationships

A comment's parent may be a post or a video, so the comment's relationship field holds an interface that both `*Post` and `*Video` implement. Declare the interface beside the `Comment` model, give the interface an unexported method, and tag the field `model:"morph_to"`:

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

Then give each parent model the interface's method. With that method in place, the compiler rejects any other model that you try to set as a comment's parent:

```go
// models/post.go
func (*Post) commentable() {}
```

```go
// models/video.go
func (*Video) commentable() {}
```

A `morph_to` field reads the two columns named after the field, so `Commentable` reads `commentable_type` and `commentable_id`. If those columns are nullable, make both column fields pointers, `*string` and `*int64`.

The type column stores each model's morph name. By default, a model's morph name is its type's name in snake case, so a comment on a `Post` stores `post` and a comment on a `BlogPost` stores `blog_post`. Renaming a Go type therefore changes the name its rows need. To keep a name that rows already hold, such as after you rename `Clip` to `Video`, give the model a `MorphName` method:

```go
func (Video) MorphName() string { return "clip" }
```

Go can't list the types that implement an interface, so you list every model that a type column may name in the `Morphs` field of your application's options, in `bootstrap/app.go`. Each `morph_to` relationship reads the models in `Morphs` that implement its interface:

```go
// bootstrap/app.go
return laravel.Options{
	// ...
	Morphs: []any{models.Post{}, models.Video{}},
}
```

If a row's type column holds a name that no model in `Morphs` uses, reading that row fails with an error.

Then declare the other side of the relationship on each parent. A `morph_many` field's `name` option names the `morph_to` relationship on the related model, so `name=commentable` refers to `Comment`'s `Commentable` field:

```go
// models/post.go
type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`

	Comments []Comment `json:"comments,omitzero" model:"morph_many,name=commentable"`
	Image    *Image    `json:"image,omitzero" model:"morph_one,name=imageable"`
}
```

A `morph_one` relationship follows the same pattern as `morph_many` when a parent has at most one related row, such as a post's cover image. In this example, `Image` has `ImageableType` and `ImageableID` fields and a `morph_to` field named `Imageable`, as `Comment` has `Commentable`.

You may use `morph_many` and `morph_one` relationships with `With`, `Has`, `WhereHas`, `WithCount`, `model.Related`, and `model.CreateRelated`, as you would `has_many` and `has_one` relationships. They read only the rows whose type column holds the parent's morph name, so a video's comments never show up under the post with the same ID.

<a name="loading-polymorphic-relationships"></a>
### Loading polymorphic relationships

You load a `morph_to` relationship with `With`, as you load any other relationship. For example, a page of recent comments might show the title of the post or the name of the video under each comment. Because the `Commentable` field holds a pointer to either kind of parent, use a type switch to reach the model:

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

Laravel runs one query for each type that the comments refer to, so loading 50 comments on posts and videos takes three queries. If a comment's parent has been deleted, the comment loads a nil `Commentable`.

Each kind of parent has relationships of its own, such as a post's author or a video's channel. To load those relationships, call `WithQuery` once for each parent model whose relationships you need. Laravel runs each function only on the query for that function's model:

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

A dotted name can't go past a `morph_to` relationship, because each kind of parent has different relationships. So `With("commentable.user")` panics and points you to `WithQuery`. You may also load `morph_to` relationships with `model.Load` and `model.LoadMissing`.

<a name="filtering-polymorphic-relationships"></a>
### Filtering by the model a relationship refers to

You may filter by a `morph_to` relationship as you filter by other relationships. `Has("commentable")` keeps the comments whose parent still exists, and `DoesntHave("commentable")` keeps the comments whose parent doesn't. To filter by the parent's columns, pass `WhereHas` a function that takes one parent model's builder. `WhereHas` then keeps only the comments on that kind of model. For example, this query finds the comments on posts whose titles mention Go, and skips every comment on a video:

```go
aboutGo, err := model.Query[models.Comment]().
	WhereHas("commentable", func(q *model.Builder[models.Post]) *model.Builder[models.Post] {
		return q.Where("title", "like", "%Go%")
	}).
	Get(r)
```

To find the comments on one model you already have, query from the parent's side with `model.Related[models.Comment](&post, "comments")`, or pass the parent to `WhereBelongsTo`, which compares both the type column and the key column, so a video with the post's ID doesn't match:

```go
comments, err := model.Query[models.Comment]().WhereBelongsTo("commentable", &post).Get(r)
```

To filter by the kind of parent without a model in hand, compare the type column with the morph name that `model.MorphName` returns. This query finds every comment on a video:

```go
onVideos, err := model.Query[models.Comment]().
	Where("commentable_type", "=", model.MorphName[models.Video]()).
	Get(r)
```

<a name="writing-polymorphic-relationships"></a>
### Writing polymorphic relationships

When you [create a comment through its parent's relationship](#creating-related-models), Laravel sets both the type column and the key column. For example, this code creates a comment on a post:

```go
comment := models.Comment{Body: form.Body}
if err := model.CreateRelated(r, &post, "comments", &comment); err != nil {
	return web.Fail(err)
}
```

To set the parent directly, pass any model that implements the interface to `model.Associate`. It sets the type and key columns and puts a copy of the parent in the `Commentable` field, so reading `comment.Commentable` afterward runs no query:

```go
comment := models.Comment{Body: "Great video!"}
model.Associate(&comment, "commentable", &video)

if err := model.Create(r, &comment); err != nil {
	return web.Fail(err)
}
```

To move a comment to another parent, associate the new parent and then save the comment with `model.Save(r, &comment)`.

Sometimes a form names the parent. For example, an image's edit form might let the user pick the post or user that owns the image from a list. Take the parent's type and key as form fields, and find the parent with `model.FindMorph`. Its type argument is the `morph_to` relationship's interface, and it only finds models in `Morphs` that implement that interface:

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

If the type names none of the interface's models, or no row of that model has the key, `FindMorph` returns a `*db.NotFoundError`. Passing that error to `web.Fail` responds with a 404.

<a name="many-to-many-polymorphic-relationships"></a>
### Many-to-many polymorphic relationships

Tags are a common use of a polymorphic many-to-many relationship. For example, a post may have many tags and a video may have many tags, while each tag may be on many posts and many videos. One `taggables` join table holds every link. Each row holds the tag's key, along with the type and key of the model that the tag is on:

```go
func createTaggablesTable(ctx context.Context) error {
	return schema.Create(ctx, "taggables", func(table *schema.Blueprint) {
		table.ForeignID("tag_id").Constrained().CascadeOnDelete()
		table.Morphs("taggable")

		table.Unique("tag_id", "taggable_type", "taggable_id")
	})
}
```

Each model that can be tagged declares a `morph_to_many` relationship, and the `Tag` model declares one `morphed_by_many` relationship for each type that it tags. The `name` option is the prefix of the join table's type and key columns, so `name=taggable` reads `taggable_type` and `taggable_id`:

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

By default, the join table's name is `name` made plural, so `taggable` becomes `taggables`. The tag's column is the tag model's name in snake case followed by `_id`, so `Tag` reads `tag_id`. If your table or column has another name, set `table`, and set `related_column` on `morph_to_many` or `parent_column` on `morphed_by_many`. Each side of these relationships names its model types in its field, so they need no interface and no entry in `Morphs`.

These relationships work as [`belongs_to_many`](#belongs-to-many) relationships do, including an element type that [holds the join row](#reading-join-row-columns). They read only the join rows that hold the model's morph name. `model.Attach`, `Detach`, `Sync`, `Toggle`, `UpdateJoinRow`, and `CreateRelated` write the `taggable_type` column for you, so syncing a post's tags never touches a video's tags:

```go
if _, err := model.Sync(r, &post, "tags", form.TagIDs); err != nil {
	return web.Fail(err)
}
```

<a name="relationships-in-json"></a>
## Relationships in JSON

When you return a model as JSON, each loaded relationship encodes under its field's `json` name. So a page gets the related models without a response struct of its own. Because an unloaded relationship is nil, `omitzero` in the `json` tag leaves it out, and the page gets only the relationships you loaded. A loaded relationship with no models encodes as `[]`:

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

A loaded `belongs_to` or `has_one` relationship with no related model is nil too, so `omitzero` leaves it out as well. Without `omitzero`, every unloaded relationship encodes as `null`.

A loaded `morph_to` relationship encodes as the model it holds, without a field that names the model's type. To tell which kind of model the parent is, read the comment's type column, such as `"commentable_type":"clip"` for a video:

```json
{"id":4,"body":"Great video!","commentable_type":"clip","commentable_id":1,"commentable":{"id":1,"name":"Intro"}}
```
