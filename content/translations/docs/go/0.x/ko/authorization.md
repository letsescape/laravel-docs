<!-- # Authorization -->
# Authorization

- [Introduction](#introduction)
- [Writing policies](#writing-policies)
    - [Policy responses](#denying-with-a-message)
    - [Abilities without a record](#abilities-without-a-record)
    - [Guests](#guests)
    - [Allowing administrators everything](#allowing-administrators-everything)
    - [Abilities that query the database](#abilities-that-query-the-database)
- [Checking abilities](#checking-abilities)
    - [Passing more arguments](#passing-more-arguments)
    - [Authorizing a form](#authorizing-a-form)
    - [Checking types other than users](#checking-types-other-than-users)
- [Sharing abilities with the frontend](#sharing-abilities-with-the-frontend)
    - [In views](#sharing-abilities-in-views)
    - [With Inertia](#sharing-abilities-with-inertia)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While [authentication](authentication.md) identifies who the current user is, authorization determines which actions they are permitted to perform. For example, in a blog application, any user may read a published post, while only its author may edit or delete it. -->
[authentication](authentication.md)이 현재 사용자가 누구인지 식별하는 반면, 인가는 해당 사용자가 어떤 작업을 수행할 수 있는지 결정합니다. 예를 들어 블로그 애플리케이션에서는 모든 사용자가 게시된 글을 읽을 수 있지만, 작성자만 글을 수정하거나 삭제할 수 있습니다.

<!-- Laravel organizes authorization rules into policies. A policy is a set of functions, one for each ability (updating or deleting a post, for example), and each function returns an `auth.Ability` that decides for a given user. Because you call the policy function itself when you check an ability, a misspelled name or a record of the wrong type is caught when your application compiles: -->
Laravel은 인가 규칙을 정책으로 구성합니다. 정책은 각 권한(예: 게시물 수정 또는 삭제)에 해당하는 함수들의 집합이며, 각 함수는 주어진 사용자에 대해 허용 여부를 결정하는 `auth.Ability`을 반환합니다. 권한을 확인할 때 정책 함수 자체를 호출하므로, 이름의 오타나 잘못된 타입의 레코드는 애플리케이션을 컴파일할 때 감지됩니다:

```go
if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
	return web.Fail(err)
}
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- Put your policies in a `policies` package, and give each model a file of its own. Each function takes the records the decision needs and returns an `auth.Ability`. The ability is a function that receives the context and the logged-in user and returns `nil` to allow the action, or a denial to refuse it. -->
정책을 `policies` 패키지에 배치하고 모델마다 별도의 파일을 만드세요. 각 함수는 판단에 필요한 레코드를 받아 `auth.Ability`을 반환합니다. 권한은 컨텍스트와 로그인한 사용자를 받아 작업을 허용하려면 `nil`을, 거부하려면 거부 결과를 반환하는 함수입니다.

<!-- For example, suppose each `Post` model stores the `UserID` of its author. This policy, in `policies/post.go`, allows only the author to update or delete a post: -->
예를 들어 각 `Post` 모델이 작성자의 `UserID`를 저장한다고 가정해 보겠습니다. `policies/post.go`에 있는 이 정책은 작성자만 게시물을 수정하거나 삭제할 수 있도록 허용합니다:

```go
package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}
```

<!-- `auth.Allow` returns `nil` when its argument is true, and otherwise a denial. There's nothing to register: you import the `policies` package wherever you check an ability. -->
`auth.Allow`은 인수가 참이면 `nil`을 반환하고, 그렇지 않으면 거부 결과를 반환합니다. 등록할 것은 없습니다. 권한을 확인하는 곳에서 `policies` 패키지를 가져오면 됩니다.

<!-- Name each function after the action it allows and the model it's about. The usual names are `ViewAnyPost`, `ViewPost`, `CreatePost`, `UpdatePost`, `DeletePost`, `RestorePost`, and `ForceDeletePost`, but you may add any ability your application needs. -->
함수 이름은 허용 동작과 모델에 맞추세요. 보통 `ViewAnyPost`, `ViewPost`, `CreatePost`, `UpdatePost`, `DeletePost`, `RestorePost`, `ForceDeletePost`를 쓰며 필요한 능력을 추가할 수 있습니다.

<!-- Because a policy is a set of ordinary functions, abilities that make the same check may share an unexported helper in the same file: -->
정책은 일반 함수들의 집합이므로, 동일한 검사를 수행하는 권한 함수들은 같은 파일에 있는 비공개 헬퍼 함수를 공유할 수 있습니다:

```go
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(ownsPost(user, post))
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(ownsPost(user, post))
	}
}

func ownsPost(user *models.User, post *models.Post) bool {
	return user.ID == post.UserID
}
```

<a name="denying-with-a-message"></a>
<!-- ### Policy responses -->
### Policy responses

<!-- When `auth.Allow` denies an action, the user gets a `403` status and the default message "This action is unauthorized." To return a custom denial message instead, return `auth.Deny` with the message, or `nil` to allow the action: -->
`auth.Allow`이 작업을 거부하면 사용자는 `403` 상태와 기본 메시지 "This action is unauthorized."를 받습니다. 대신 사용자 지정 거부 메시지를 반환하려면 메시지와 함께 `auth.Deny`를 반환하고, 작업을 허용하려면 `nil`을 반환하세요:

```go
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		if user.ID != post.UserID {
			return auth.Deny("You do not own this post.")
		}

		return nil
	}
}
```

<!-- When you want to hide whether a record exists from unauthorized users (like another team's private project), return `auth.DenyAsNotFound()`, which responds with a `404` status instead of `403`: -->
권한이 없는 사용자에게 레코드의 존재 여부를 숨기려면(예: 다른 팀의 비공개 프로젝트), `auth.DenyAsNotFound()`을 반환하세요. 그러면 `403` 대신 `404` 상태로 응답합니다:

```go
func ViewProject(project *models.Project) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		if user.TeamID != project.TeamID {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}
```

<!-- If you need a different HTTP status code altogether, call `auth.DenyWithStatus`, which responds with that status code and its standard text (like "Unauthorized" for a `401`): -->
완전히 다른 HTTP 상태 코드가 필요하다면 `auth.DenyWithStatus`를 호출하세요. 해당 상태 코드와 표준 텍스트(예: `401`의 경우 "Unauthorized")로 응답합니다:

```go
return auth.DenyWithStatus(401)
```

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, like creating a post. Their functions take no arguments. This one lets users create posts once they've verified their email address: -->
게시물 생성처럼 아직 레코드가 없는 능력도 있습니다. 이러한 능력의 함수는 인수를 받지 않습니다. 다음 능력은 이메일 주소를 인증한 사용자가 게시물을 생성할 수 있도록 합니다:

```go
func CreatePost() auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.EmailVerifiedAt != nil)
	}
}
```

<!-- Abilities that don't involve a specific model, like viewing an admin dashboard, go in a file of their own (for example, `policies/admin.go`). For example, suppose your users have an `IsAdmin` field: -->
관리자 대시보드 조회처럼 특정 모델과 관련이 없는 능력은 별도의 파일(예: `policies/admin.go`)에 작성합니다. 예를 들어 사용자에게 `IsAdmin` 필드가 있다고 가정해 보겠습니다:

```go
package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

func ViewAdminDashboard() auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.IsAdmin)
	}
}
```

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- By default, Laravel denies guests an `auth.Ability` without running it, so the ability always receives a user. To decide for guests yourself, return an `auth.GuestAbility` instead, which receives `nil` for a visitor who isn't logged in. For example, suppose posts have a `Published` field, so anyone may view a published post while only its author may view a draft: -->
기본적으로 Laravel은 게스트에 대해 `auth.Ability`를 실행하지 않고 거부하므로, 능력은 항상 사용자를 전달받습니다. 게스트에 대한 허용 여부를 직접 결정하려면 대신 `auth.GuestAbility`를 반환하세요. 이는 로그인하지 않은 방문자의 경우 `nil`을 전달받습니다. 예를 들어 게시물에 `Published` 필드가 있어, 게시된 게시물은 누구나 볼 수 있지만 초안은 작성자만 볼 수 있다고 가정해 보겠습니다:

```go
func ViewPost(post *models.Post) auth.GuestAbility[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(post.Published || user != nil && user.ID == post.UserID)
	}
}
```

<a name="allowing-administrators-everything"></a>
<!-- ### Allowing administrators everything -->
### Allowing administrators everything

<!-- Sometimes you may have administrators who are permitted to perform every action a policy covers. Rather than check `IsAdmin` in every ability, write a function in the same file that wraps an ability with the check, and wrap each ability that administrators may always perform: -->
정책이 다루는 모든 작업을 수행할 수 있는 관리자가 있을 수 있습니다. 모든 능력에서 `IsAdmin`를 확인하는 대신, 같은 파일에 이 확인 로직으로 능력을 감싸는 함수를 작성하고 관리자가 항상 수행할 수 있는 각 능력을 이 함수로 감싸세요:

```go
func orAdmin(ability auth.Ability[models.User]) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if user.IsAdmin {
			return nil
		}

		return ability(ctx, user)
	}
}

func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return orAdmin(func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	})
}
```

<!-- The wrapper runs before the ability it wraps, and decides in one of three ways: -->
래퍼는 감싸고 있는 능력보다 먼저 실행되며, 다음 세 가지 방식 중 하나로 결정합니다:

<!--
- Returning `nil` immediately grants permission without running the wrapped ability.
- Returning a denial (like `auth.Deny("Your account is suspended.")` for a suspended user) immediately denies permission.
- Calling the wrapped ability lets it decide for itself.
-->
- `nil`을 반환하면 감싸고 있는 능력을 실행하지 않고 즉시 권한을 부여합니다.
- 거부를 반환하면(예: 정지된 사용자에 대해 `auth.Deny("Your account is suspended.")` 반환) 즉시 권한을 거부합니다.
- 감싸고 있는 능력을 호출하면 해당 능력이 스스로 결정하도록 합니다.

<!-- Because Laravel denies guests before an `auth.Ability` runs, `orAdmin` never receives a `nil` user. An `auth.GuestAbility` needs a wrapper of its own that checks for `nil` first. -->
Laravel은 `auth.Ability`가 실행되기 전에 게스트를 거부하므로, `orAdmin`는 `nil`인 사용자를 절대 전달받지 않습니다. `auth.GuestAbility`에는 먼저 `nil`인지 확인하는 별도의 래퍼가 필요합니다.

<!-- If administrators may do everything except a few actions, such as permanently deleting posts, leave `orAdmin` off those abilities: -->
관리자가 게시물 영구 삭제와 같은 일부 작업을 제외한 모든 작업을 수행할 수 있도록 하려면, 해당 능력에는 `orAdmin`를 적용하지 마세요:

```go
func ForceDeletePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}
```

<a name="abilities-that-query-the-database"></a>
<!-- ### Abilities that query the database -->
### Abilities that query the database

<!-- Because every ability receives the request's `context.Context`, a policy may query the database, read the clock, or call your application's services without changing its constructor signature. For example, this policy allows authors to delete a post only while it has no comments: -->
모든 능력은 요청의 `context.Context`를 받으므로, 정책은 생성자 시그니처를 변경하지 않고도 데이터베이스를 쿼리하거나, 현재 시간을 읽거나, 애플리케이션의 서비스를 호출할 수 있습니다. 예를 들어, 이 정책은 게시물에 댓글이 없는 동안에만 작성자가 게시물을 삭제할 수 있도록 허용합니다:

```go
package policies

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/model"

	"app/models"
)

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if user.ID != post.UserID {
			return auth.Deny("You do not own this post.")
		}

		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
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

<!-- Callers check it the same way as any other policy, with `auth.Authorize(r, policies.DeletePost(&post))`. If the ability returns an error that isn't a denial, like a failed database query, Laravel fails the request with a `500` server error rather than treating it as an authorization denial. -->
호출자는 다른 정책과 동일하게 `auth.Authorize(r, policies.DeletePost(&post))`로 이를 확인합니다. 능력이 데이터베이스 쿼리 실패와 같이 거부가 아닌 오류를 반환하면, Laravel은 이를 권한 거부로 처리하는 대신 `500` 서버 오류로 요청을 실패 처리합니다.

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once your policy is written, check its abilities in your handlers with `auth.Authorize` or `auth.Can`, passing the request and the ability your policy function returns. -->
폴리시 작성 후 핸들러에서 요청과 반환된 능력을 `auth.Authorize`나 `auth.Can`에 전달하여 검사하세요.

<!-- In this example, the handlers find the post with [`model.FromRoute`](models.md#finding-a-model-from-a-route). Only a user who may update the post sees its edit page, and the post's page tells the frontend whether to show a **Delete** button: -->
다음 핸들러는 [`model.FromRoute`](models.md#finding-a-model-from-a-route)로 게시물을 찾습니다. 갱신 가능한 사용자만 편집 페이지를 보며, 게시물 페이지는 **삭제** 버튼 표시 여부를 프런트엔드에 알립니다.

```go
package posts

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

func Edit(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Edit", inertia.Props{"post": post})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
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

<!-- `auth.Authorize` returns `nil` when the user may act and the denial otherwise, so passing its error to `web.Fail` responds with the [denial's status and message](#denying-with-a-message). `auth.Can` returns a `bool` so you can branch on it yourself, and returns an error only for an unexpected failure (like a failed query), never for a denial. -->
`auth.Authorize`는 사용자가 작업을 수행할 수 있으면 `nil`를 반환하고, 그렇지 않으면 거부를 반환합니다. 따라서 해당 오류를 `web.Fail`에 전달하면 [denial's status and message](#denying-with-a-message)로 응답합니다. `auth.Can`는 `bool`를 반환하므로 직접 분기 처리할 수 있으며, 쿼리 실패와 같은 예상치 못한 실패에 대해서만 오류를 반환하고 거부에 대해서는 오류를 반환하지 않습니다.

<!-- For abilities that don't take a record, like `CreatePost`, call the policy function without arguments: -->
`CreatePost`처럼 레코드를 받지 않는 능력의 경우, 인수 없이 정책 함수를 호출하세요:

```go
func Create(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.CreatePost()); err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Create")
}
```

<!-- Both functions read the user from the context, as [`auth.User`](authentication.md#retrieving-the-logged-in-user) does, so they work the same on routes that guests may visit. A guest gets a `403` from `auth.Authorize` and `false` from `auth.Can`, unless the ability is a [`GuestAbility`](#guests). A function your handler calls may also check an ability with the `ctx` it receives: `auth.Authorize(ctx, policies.UpdatePost(&post))`. -->
두 함수 모두 [`auth.User`](authentication.md#retrieving-the-logged-in-user)처럼 컨텍스트에서 사용자를 읽으므로, 게스트가 방문할 수 있는 라우트에서도 동일하게 작동합니다. 능력이 [`GuestAbility`](#guests)인 경우를 제외하면, 게스트는 `auth.Authorize`에서 `403`를, `auth.Can`에서 `false`를 받습니다. 핸들러가 호출하는 함수도 전달받은 `ctx`로 능력을 확인할 수 있습니다: `auth.Authorize(ctx, policies.UpdatePost(&post))`.

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A policy function may take as many records as a decision needs. For example, suppose an author may move a post into a `Category` only if that category is unlocked: -->
정책 함수는 판단에 필요한 만큼의 레코드를 받을 수 있습니다. 예를 들어, 작성자가 카테고리가 잠겨 있지 않은 경우에만 게시물을 `Category`로 이동할 수 있다고 가정해 보겠습니다:

```go
func MovePost(post *models.Post, category *models.Category) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID && !category.Locked)
	}
}
```

<!-- Pass the records in the function's order when you check the ability: -->
능력을 확인할 때 함수에 정의된 순서대로 레코드를 전달하세요:

```go
if err := auth.Authorize(r, policies.MovePost(&post, &category)); err != nil {
	return web.Fail(err)
}
```

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A [form type](validation.md#authorizing-the-request) can authorize the incoming request itself, so every handler that validates the form checks the same ability and doesn't need to call `auth.Authorize`. Give the form type an `Authorize` method. When the ability needs a model, such as the post on a `/posts/{post}` route, find the model from the route and return `auth.Authorize`'s result: -->
[form type](validation.md#authorizing-the-request)이 직접 인가하면 모든 유효성 검증 핸들러가 같은 능력을 검사하며 `auth.Authorize` 호출이 필요 없습니다. 폼 타입에 `Authorize`를 추가하세요. `/posts/{post}`의 게시물처럼 모델이 필요하면 라우트에서 찾고 `auth.Authorize` 결과를 반환하세요.

```go
package posts

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

type UpdatePost struct {
	Title string `json:"title"`
}

func (UpdatePost) Authorize(r *web.Request) error {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return err
	}

	return auth.Authorize(r, policies.UpdatePost(&post))
}

func (f *UpdatePost) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Required, rule.Max(255)))
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdatePost]()
	if err != nil {
		return web.Fail(err)
	}

	// Only users who may update the post get here, with a valid form.Title...

	return web.Redirect("/posts/" + r.PathValue("post"))
}
```

<!-- `r.Validate` calls `Authorize` for the current user before it validates the input. A user who may not update the post gets the denial's response, not validation errors. -->
`r.Validate`는 입력 검증 전 현재 사용자의 `Authorize`를 호출합니다. 갱신 권한이 없으면 유효성 검증 오류 대신 거부 응답을 받습니다.

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- An ability may decide for a type other than your user, like a team whose plan limits how many projects it has. Write the ability with the type in place of the user: -->
능력은 보유할 수 있는 프로젝트 수가 요금제에 따라 제한되는 팀처럼 사용자 이외의 타입에 대해서도 판단할 수 있습니다. 사용자 대신 해당 타입을 사용하여 능력을 작성하세요:

```go
func CreateProject() auth.Ability[models.Team] {
	return func(_ context.Context, team *models.Team) error {
		return auth.Allow(team.ProjectsCount < team.ProjectLimit)
	}
}
```

<!-- `auth.Authorize` and `auth.Can` only check the logged-in user, so to check the team, pass it to `auth.AuthorizeFor`. It returns the ability's denial, which responds with a `403` and its message, and handles a `nil` subject as a guest. Here is a handler for the route `/teams/{team}/projects`: -->
`auth.Authorize` 및 `auth.Can`은 로그인한 사용자만 확인하므로, 팀을 확인하려면 `auth.AuthorizeFor`에 팀을 전달하세요. 이 함수는 능력의 거부 결과를 반환하며, 이 결과는 `403` 및 해당 메시지로 응답합니다. 또한 `nil`인 주체는 게스트로 처리합니다. 다음은 `/teams/{team}/projects` 라우트의 핸들러입니다:

```go
func Store(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.AuthorizeFor(r, &team, policies.CreateProject()); err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<!-- Call `auth.Allows(r, &team, policies.CreateProject())` if you'd rather get a `bool`. Both also check a user other than the logged-in one, for example each member of a team. -->
`bool`을 반환받고 싶다면 `auth.Allows(r, &team, policies.CreateProject())`을 호출하세요. 두 함수 모두 로그인한 사용자 이외의 사용자도 확인할 수 있습니다. 예를 들어 팀의 각 구성원을 확인할 수 있습니다.

<!-- Code outside a handler checks the user it receives as an argument with `auth.AuthorizeFor` as well. The check then works in a job or a command as well as in a handler: -->
핸들러 외부의 코드에서도 `auth.AuthorizeFor`을 사용하여 인자로 받은 사용자를 확인합니다. 그러면 핸들러뿐 아니라 작업이나 명령에서도 이 확인이 동작합니다:

```go
func Publish(ctx context.Context, author *models.User, post *models.Post) error {
	if err := auth.AuthorizeFor(ctx, author, policies.UpdatePost(post)); err != nil {
		return err
	}

	return model.Update(ctx, post, db.Values{"published_at": date.Now(ctx)})
}
```

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server and pass the results to your views or Inertia pages. -->
편집할 수 없는 사용자에게 **편집** 버튼을 숨기려면 페이지도 권한을 알아야 합니다. 서버에서 검사해 뷰나 Inertia 페이지에 전달하세요.

<a name="sharing-abilities-in-views"></a>
<!-- ### In views -->
### In views

<!-- In a server-rendered [view](views.md), pass the ability to the `can` function where the button is. `cannot` does the opposite. A view can only call the functions you give it, so add your policy functions to `ViewFuncs` in `bootstrap/app.go`, as the templates guide's section on [users and abilities](templates.md#users-and-abilities) shows. Then branch on the ability in your template: -->
서버 [view](views.md)에서는 버튼 위치의 `can`에 능력을 전달하세요. `cannot`은 반대입니다. 뷰는 전달받은 함수만 호출하므로 [users and abilities](templates.md#users-and-abilities)처럼 `bootstrap/app.go`의 `ViewFuncs`에 폴리시 함수를 추가한 뒤 템플릿에서 분기하세요.

```html
{{if can (updatePost .Post)}}
    <a href="{{route "posts.edit" "post" .Post.ID}}">Edit</a>
{{end}}
```

<a name="sharing-abilities-with-inertia"></a>
<!-- ### With Inertia -->
### With Inertia

<!-- To show only the buttons a user may use, pass each ability's `Allowed` method as a [lazy Inertia prop](inertia.md#lazy-deferred-and-other-props). Inertia calls the method only when the page requests the prop, so a partial reload of `post` skips both checks: -->
사용자가 사용할 수 있는 버튼만 표시하려면 각 권한의 `Allowed` 메서드를 [lazy Inertia prop](inertia.md#lazy-deferred-and-other-props)로 전달합니다. Inertia는 페이지에서 해당 프로퍼티를 요청할 때만 메서드를 호출하므로, `post`를 부분 리로드하면 두 검사를 모두 건너뜁니다:

```go
func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{
		"post":       post,
		"can.update": policies.UpdatePost(&post).Allowed,
		"can.delete": policies.DeletePost(&post).Allowed,
	})
}
```

<!-- For abilities that every page needs, such as whether the user may create posts, return them from the [`share`](inertia.md#shared-data) function of your Inertia middleware, in `bootstrap/app.go`. A key with dots adds to the shared `auth` prop, next to `auth.user`: -->
글 생성 여부처럼 모든 페이지에 필요한 능력은 `bootstrap/app.go`의 Inertia 미들웨어의 [`share`](inertia.md#shared-data)에서 반환하세요. 점이 있는 키는 `auth.user` 옆의 공유 `auth` prop에 추가됩니다.

```go
func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":                         config.From(r).App.Name,
		"auth.user":                    models.CurrentUser(r),
		"auth.permissions.post.create": policies.CreatePost().Allowed,
	}, nil
}
```

<!-- A hidden button doesn't protect an endpoint, so the handler for the action must still call `auth.Authorize`. -->
버튼 숨김은 엔드포인트를 보호하지 않으므로 핸들러에서도 `auth.Authorize`를 호출해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`ActingAs`](authentication.md#testing), and check each response. This test expects the `UpdatePost` ability from [policy responses](#denying-with-a-message): -->
인가 테스트에서는 [`ActingAs`](authentication.md#testing)로 여러 사용자로 요청하고 각 응답을 검사하세요. 다음은 [policy responses](#denying-with-a-message)의 `UpdatePost`를 기대합니다.

```go
package feature_test

import (
	"strconv"
	"testing"

	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestOnlyTheAuthorMayUpdateAPost(t *testing.T) {
	client := tests.New(t)
	author := client.Create(factories.User)
	other := client.Create(factories.User)

	post := models.Post{UserID: author.ID, Title: "Hello", Published: true}
	if err := model.Create(client.Context(), &post); err != nil {
		t.Fatal(err)
	}

	path := "/posts/" + strconv.FormatInt(post.ID, 10)

	client.ActingAs(&other).PutJSON(path, map[string]string{"title": "Goodbye"}).
		AssertForbidden().
		AssertJSONPath("message", "You do not own this post.")

	client.ActingAs(&author).PutJSON(path, map[string]string{"title": "Goodbye"}).
		AssertRedirect(path)
}
```

<!-- An ability is an ordinary function, so a unit test may also call it directly with records you build in the test (`policies.UpdatePost(&post)(t.Context(), &user)`). A wrapper like `orAdmin` runs in a direct call too. -->
능력은 일반 함수이므로, 단위 테스트에서도 테스트에서 만든 레코드(`policies.UpdatePost(&post)(t.Context(), &user)`)로 직접 호출할 수 있습니다. `orAdmin`과 같은 래퍼도 직접 호출할 때 실행됩니다.
