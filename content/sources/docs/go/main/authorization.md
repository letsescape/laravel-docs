# Authorization

- [Introduction](#introduction)
- [Writing abilities](#writing-abilities)
    - [Denying with a message](#denying-with-a-message)
    - [Abilities without a record](#abilities-without-a-record)
    - [Guests](#guests)
    - [Allowing administrators everything](#allowing-administrators-everything)
    - [Abilities that query the database](#abilities-that-query-the-database)
- [Checking abilities](#checking-abilities)
    - [Authorizing a form](#authorizing-a-form)
    - [Checking types other than users](#checking-types-other-than-users)
- [Sharing abilities with the frontend](#sharing-abilities-with-the-frontend)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

[Authentication](authentication.md) tells you who the user is, but being logged in doesn't let a user do everything. For example, in a blog, any user may read a published post, while only its author may edit or delete it. Authorization is how your application decides what each user may do.

Laravel keeps each of these rules in an ability. An ability is a function that takes the user and returns `nil` to allow the action, or a denial. You write a policy as plain functions that build abilities from the records they're about, and check them in your handlers:

```go
if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
	return web.Fail(err)
}
```

<a name="writing-abilities"></a>
## Writing abilities

Put your policies in a `policies` package, one file per kind of record. Each function takes the records the decision needs and returns an `auth.Ability`, which receives the logged-in user.

Say each `Post` model has the `UserID` of the user who wrote it. This policy, in `policies/post.go`, lets only the author update or delete a post:

```go
package policies

import (
	"github.com/laravel/go-framework/auth"

	"app/models"
)

func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}
```

`auth.Allow` returns `nil` when its argument is true, and otherwise a denial with a `403` and the message "This action is unauthorized." There's nothing to register: you import the `policies` package wherever you check an ability.

Name each function after the action and the record, such as `ViewPost`, `CreatePost`, `UpdatePost`, and `DeletePost`.

<a name="denying-with-a-message"></a>
### Denying with a message

A plain "This action is unauthorized." doesn't tell the user what went wrong. To tell them why they can't act, return a denial of your own with `auth.Deny`:

```go
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID != post.UserID {
			return auth.Deny("You do not own this post.")
		}

		return nil
	}
}
```

Each denial function gives the denied user a different response. Choose the function that fits what the user should see:

| Function | What a denied user gets |
| --- | --- |
| `auth.Allow(false)` | A `403` with "This action is unauthorized." |
| `auth.Deny("...")` | A `403` with the message. |
| `auth.DenyAsNotFound()` | A `404`, as if the record didn't exist. |
| `auth.DenyWithStatus(401)` | The given status and its standard message, such as "Unauthorized". |

Use `DenyAsNotFound` to hide records from users who shouldn't know they exist, such as another team's projects.

<a name="abilities-without-a-record"></a>
### Abilities without a record

Some abilities don't involve a record yet, such as creating a post. Their functions take no arguments. This one lets users create posts once they've verified their email:

```go
func CreatePost() auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.EmailVerifiedAt != nil)
	}
}
```

An ability that doesn't involve any kind of record, such as viewing the admin dashboard, goes in a file of its own, such as `policies/admin.go`. Say your users have an `IsAdmin` field:

```go
func ViewAdminDashboard() auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.IsAdmin)
	}
}
```

<a name="guests"></a>
### Guests

An `auth.Ability` denies guests without running. To let guests through, return an `auth.GuestAbility` instead, which receives `nil` for a guest. Say posts also have a `Published` field. Anyone may view a published post, but only its author may view a draft:

```go
func ViewPost(post *models.Post) auth.GuestAbility[models.User] {
	return func(user *models.User) error {
		return auth.Allow(post.Published || user != nil && user.ID == post.UserID)
	}
}
```

<a name="allowing-administrators-everything"></a>
### Allowing administrators everything

You'll often want administrators to perform every action a policy covers. Rather than repeat the check in every ability, write a function that wraps them, in the same file:

```go
func orAdmin(ability auth.Ability[models.User]) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.IsAdmin {
			return nil
		}

		return ability(user)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return orAdmin(func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	})
}
```

The wrapper runs before the ability it wraps. It may return `nil` to allow the action, return a denial to refuse it, such as `auth.Deny("Your account is suspended.")` for a suspended user, or call the ability to let it decide. Laravel denies guests before an `auth.Ability` runs, so `orAdmin` never receives a `nil` user.

<a name="abilities-that-query-the-database"></a>
### Abilities that query the database

Sometimes an ability needs to look something up before it decides. For example, you may want authors to delete a post only until someone comments on it. Take the context as the policy function's first argument, and run the query with it:

```go
import (
	"context"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"

	"app/models"
)

func DeletePost(ctx context.Context, post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		if user.ID != post.UserID {
			return auth.Deny("You do not own this post.")
		}

		commented, err := model.Query[models.Comment]().Where("post_id", "=", post.ID).Exists(ctx)
		if err != nil {
			return err
		}
		if commented {
			return auth.Deny("You can't delete a post with comments.")
		}

		return nil
	}
}
```

A handler passes `r`, as in `policies.DeletePost(r, &post)`. An error that isn't a denial, such as a database outage, fails the request with a server error rather than denying it.

<a name="checking-abilities"></a>
## Checking abilities

Once you've written a policy, check its abilities in your handlers before they act. `auth.Authorize` returns `nil` when the logged-in user may act, and the denial otherwise. `auth.Can` returns a `bool` saying whether the user may act, so you can decide what happens next yourself. In this example, only a user who may update the post sees its edit page, and the post's page tells the frontend whether to show a **Delete** button:

```go
package posts

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/policies"
)

func Edit(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Edit", inertia.Props{"post": post})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	canDelete, err := auth.Can(r, policies.DeletePost(&post))
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post, "canDelete": canDelete})
}
```

Pass `Authorize`'s error to `web.Fail`, which responds with the [denial's response](#denying-with-a-message). `Can` returns an error only for a failure, never for a denial.

Both read the user from the context, as [`auth.User`](authentication.md#retrieving-the-logged-in-user) does, so a function your handler calls may check an ability with the `ctx` it receives, as in `auth.Authorize(ctx, policies.UpdatePost(&post))`.

A guest gets a `403` from `Authorize`, and `false` from `Can`, unless the ability is a [`GuestAbility`](#guests).

<a name="authorizing-a-form"></a>
### Authorizing a form

A form type may decide who may submit it, so every handler that validates it checks the same ability. Give it an `Authorize` method, as [Validation](validation.md#authorizing-the-request) describes. `r.Validate` calls it before it validates the input:

```go
type UpdatePost struct {
	Title string `json:"title"`
}

func (UpdatePost) Authorize(r *web.Request) error {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return err
	}

	return auth.Authorize(r, policies.UpdatePost(&post))
}

func (UpdatePost) Rules() validation.Rules {
	return validation.Rules{"title": {rule.Required, rule.Max(255)}}
}
```

A user who may not update the post gets the denial's response, not validation errors.

<a name="checking-types-other-than-users"></a>
### Checking types other than users

An ability may decide for a type other than your user, such as a team whose plan limits how many projects it has. Write it with the type in place of the user, and check it with `auth.Allows`, which takes the value to check:

```go
func CreateProject() auth.Ability[models.Team] {
	return func(team *models.Team) error {
		return auth.Allow(team.ProjectsCount < team.ProjectLimit)
	}
}
```

```go
allowed, err := auth.Allows(&team, policies.CreateProject())
```

`Allows` also checks a user other than the logged-in one, such as each member of a team. Since an ability is a function, you may also call it yourself, as in `policies.CreateProject()(&team)`, and get its denial, which responds with a `403` and its message. Your [business logic](structure.md#business-logic) checks the user it receives as an argument this way, so the check works the same in a job or a command as in a handler:

```go
func Publish(ctx context.Context, author *models.User, post *models.Post) error {
	if err := policies.UpdatePost(post)(author); err != nil {
		return err
	}

	return model.Update(ctx, post, db.Values{"published_at": date.Now(ctx)})
}
```

<a name="sharing-abilities-with-the-frontend"></a>
## Sharing abilities with the frontend

Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server, and send the results to the page. With [Inertia](inertia.md), pass them as props, as the `Show` handler [above](#checking-abilities) does.

In a [view](templates.md), check the ability where the button is, with `can`. `cannot` does the opposite. Give your views the policy as a function in `ViewFuncs`, as [Users and abilities](templates.md#users-and-abilities) shows:

```html
{{if can (updatePost .Post)}}<a href="{{route "posts.edit" "post" .Post.ID}}">Edit</a>{{end}}
```

For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's `Share` function, in `bootstrap/app.go`:

```go
func share(r *web.Request) (inertia.Props, error) {
	user := r.User[models.User]()
	canCreate, err := auth.Can(r, policies.CreatePost())
	if err != nil {
		return nil, err
	}

	return inertia.Props{
		"auth": map[string]any{
			"user":        user,
			"permissions": map[string]any{"post": map[string]bool{"create": canCreate}},
		},
	}, nil
}
```

A hidden button doesn't protect anything, so the handler for the action must still call `Authorize`.

<a name="testing"></a>
## Testing

To test a handler's authorization, send requests as different users with [`ActingAs`](authentication.md#testing), and check each response. This test expects the `UpdatePost` ability from [Denying with a message](#denying-with-a-message):

```go
package feature_test

import (
	"strconv"
	"testing"

	"github.com/laravel/go-framework/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestOnlyTheAuthorMayUpdateAPost(t *testing.T) {
	client := tests.New(t)
	author := client.Create(factories.User)
	other := client.Create(factories.User)
	post := models.Post{UserID: author.ID, Title: "Hello"}
	if err := model.Create(client.Context(), &post); err != nil {
		t.Fatal(err)
	}
	path := "/posts/" + strconv.FormatInt(post.ID, 10)

	client.ActingAs(&other).PutJSON(path, map[string]string{"title": "Goodbye"}).
		AssertForbidden().
		AssertJSONPath("message", "You do not own this post.")

	client.ActingAs(&author).PutJSON(path, map[string]string{"title": "Goodbye"}).AssertRedirect(path)
}
```

An ability is an ordinary function, so a unit test may also call it with records you build in the test, as in `policies.UpdatePost(&post)(&user)`.
