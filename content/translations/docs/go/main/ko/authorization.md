<!-- # Authorization -->
# Authorization

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- [Authentication](authentication.md) tells you who the user is, but being logged in doesn't let a user do everything. For example, in a blog, any user may read a published post, while only its author may edit or delete it. Authorization is how your application decides what each user may do. -->
[Authentication](authentication.md)은 사용자가 누구인지 알려주지만, 로그인했다고 해서 사용자가 모든 작업을 할 수 있는 것은 아닙니다. 예를 들어 블로그에서는 모든 사용자가 게시된 글을 읽을 수 있지만, 글을 수정하거나 삭제할 수 있는 사람은 작성자뿐입니다. 인가는 애플리케이션이 각 사용자가 어떤 작업을 할 수 있는지 결정하는 방식입니다.

<!-- Laravel keeps each of these rules in an ability. An ability is a function that takes the user and returns `nil` to allow the action, or a denial. You write a policy as plain functions that build abilities from the records they're about, and check them in your handlers: -->
Laravel은 이러한 규칙을 각각 어빌리티에 담습니다. 어빌리티는 사용자를 받아 작업을 허용하려면 `nil`을, 그렇지 않으면 거부 결과를 반환하는 함수입니다. 정책은 대상 레코드로부터 어빌리티를 만드는 일반 함수로 작성하며, 핸들러에서 이를 확인합니다:

```go
if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
	return web.Fail(err)
}
```

<a name="writing-abilities"></a>
<!-- ## Writing abilities -->
## Writing abilities

<!-- Put your policies in a `policies` package, one file per kind of record. Each function takes the records the decision needs and returns an `auth.Ability`, which receives the logged-in user. -->
정책은 `policies` 패키지에 넣고, 레코드 종류마다 파일을 하나씩 만드세요. 각 함수는 판단에 필요한 레코드를 받아 `auth.Ability`을 반환하며, 반환된 어빌리티는 로그인한 사용자를 받습니다.

<!-- Say each `Post` model has the `UserID` of the user who wrote it. This policy, in `policies/post.go`, lets only the author update or delete a post: -->
각 `Post` 모델에 작성자의 `UserID`가 있다고 가정해 보겠습니다. `policies/post.go`에 있는 이 정책은 작성자만 게시글을 수정하거나 삭제할 수 있도록 합니다:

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

<!-- `auth.Allow` returns `nil` when its argument is true, and otherwise a denial with a `403` and the message "This action is unauthorized." There's nothing to register: you import the `policies` package wherever you check an ability. -->
`auth.Allow`는 인수가 참이면 `nil`을 반환하고, 그렇지 않으면 `403` 및 "This action is unauthorized."라는 메시지가 포함된 거부 결과를 반환합니다. 등록할 것은 없습니다. 어빌리티를 확인하는 곳에서 `policies` 패키지를 가져오기만 하면 됩니다.

<!-- Name each function after the action and the record, such as `ViewPost`, `CreatePost`, `UpdatePost`, and `DeletePost`. -->
각 함수의 이름은 `ViewPost`, `CreatePost`, `UpdatePost`, `DeletePost`처럼 작업과 레코드를 따라 지으세요.

<a name="denying-with-a-message"></a>
<!-- ### Denying with a message -->
### Denying with a message

<!-- A plain "This action is unauthorized." doesn't tell the user what went wrong. To tell them why they can't act, return a denial of your own with `auth.Deny`: -->
단순히 "This action is unauthorized."라고만 하면 사용자는 무엇이 잘못되었는지 알 수 없습니다. 작업을 수행할 수 없는 이유를 알려주려면 `auth.Deny`으로 직접 정의한 거부 결과를 반환하세요:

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

<!-- Each denial function gives the denied user a different response. Choose the function that fits what the user should see: -->
각 거부 함수는 거부된 사용자에게 서로 다른 응답을 제공합니다. 사용자에게 보여 줄 내용에 맞는 함수를 선택하세요:

<!--
| Function | What a denied user gets |
| --- | --- |
| `auth.Allow(false)` | A `403` with "This action is unauthorized." |
| `auth.Deny("...")` | A `403` with the message. |
| `auth.DenyAsNotFound()` | A `404`, as if the record didn't exist. |
| `auth.DenyWithStatus(401)` | The given status and its standard message, such as "Unauthorized". |
-->
| 함수 | 거부된 사용자에게 표시되는 내용 |
| --- | --- |
| `auth.Allow(false)` | "This action is unauthorized."라는 메시지가 포함된 `403` |
| `auth.Deny("...")` | 메시지가 포함된 `403`. |
| `auth.DenyAsNotFound()` | 레코드가 존재하지 않는 것처럼 `404`을 받습니다. |
| `auth.DenyWithStatus(401)` | 지정된 상태와 해당 상태의 표준 메시지(예: "Unauthorized"). |

<!-- Use `DenyAsNotFound` to hide records from users who shouldn't know they exist, such as another team's projects. -->
다른 팀의 프로젝트처럼 사용자가 존재를 알아서는 안 되는 레코드를 숨기려면 `DenyAsNotFound`를 사용하세요.

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, such as creating a post. Their functions take no arguments. This one lets users create posts once they've verified their email: -->
게시물 생성처럼 아직 레코드와 관련이 없는 능력도 있습니다. 이러한 능력의 함수는 인수를 받지 않습니다. 다음 능력은 사용자가 이메일을 인증한 후에 게시물을 생성할 수 있도록 허용합니다:

```go
func CreatePost() auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.EmailVerifiedAt != nil)
	}
}
```

<!-- An ability that doesn't involve any kind of record, such as viewing the admin dashboard, goes in a file of its own, such as `policies/admin.go`. Say your users have an `IsAdmin` field: -->
관리자 대시보드 조회처럼 어떤 종류의 레코드와도 관련이 없는 능력은 `policies/admin.go`와 같은 별도 파일에 둡니다. 사용자에게 `IsAdmin` 필드가 있다고 가정해 보겠습니다:

```go
func ViewAdminDashboard() auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.IsAdmin)
	}
}
```

<a name="guests"></a>
<!-- ### Guests -->
### Guests

<!-- An `auth.Ability` denies guests without running. To let guests through, return an `auth.GuestAbility` instead, which receives `nil` for a guest. Say posts also have a `Published` field. Anyone may view a published post, but only its author may view a draft: -->
`auth.Ability`는 실행되지 않고 게스트를 거부합니다. 게스트를 허용하려면 대신 `auth.GuestAbility`를 반환하세요. 이는 게스트일 때 `nil`를 받습니다. 게시물에도 `Published` 필드가 있다고 가정해 보겠습니다. 게시된 게시물은 누구나 볼 수 있지만, 초안은 작성자만 볼 수 있습니다:

```go
func ViewPost(post *models.Post) auth.GuestAbility[models.User] {
	return func(user *models.User) error {
		return auth.Allow(post.Published || user != nil && user.ID == post.UserID)
	}
}
```

<a name="allowing-administrators-everything"></a>
<!-- ### Allowing administrators everything -->
### Allowing administrators everything

<!-- You'll often want administrators to perform every action a policy covers. Rather than repeat the check in every ability, write a function that wraps them, in the same file: -->
관리자가 정책에 포함된 모든 작업을 수행할 수 있도록 하고 싶을 때가 많습니다. 모든 능력에서 검사를 반복하는 대신, 같은 파일에 능력을 감싸는 함수를 작성하세요:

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

<!-- The wrapper runs before the ability it wraps. It may return `nil` to allow the action, return a denial to refuse it, such as `auth.Deny("Your account is suspended.")` for a suspended user, or call the ability to let it decide. Laravel denies guests before an `auth.Ability` runs, so `orAdmin` never receives a `nil` user. -->
래퍼는 자신이 감싸는 능력보다 먼저 실행됩니다. `nil`를 반환하여 작업을 허용하거나, 정지된 사용자에 대한 `auth.Deny("Your account is suspended.")`처럼 거부를 반환하여 작업을 거부하거나, 능력을 호출하여 결정하게 할 수 있습니다. Laravel은 `auth.Ability`가 실행되기 전에 게스트를 거부하므로, `orAdmin`는 `nil` 사용자를 받는 일이 없습니다.

<a name="abilities-that-query-the-database"></a>
<!-- ### Abilities that query the database -->
### Abilities that query the database

<!-- Sometimes an ability needs to look something up before it decides. For example, you may want authors to delete a post only until someone comments on it. Take the context as the policy function's first argument, and run the query with it: -->
능력이 결정을 내리기 전에 무언가를 조회해야 할 때도 있습니다. 예를 들어, 누군가 댓글을 달기 전까지만 작성자가 게시물을 삭제할 수 있도록 하고 싶을 수 있습니다. 정책 함수의 첫 번째 인수로 컨텍스트를 받고, 이를 사용하여 쿼리를 실행하세요:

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

<!-- A handler passes `r`, as in `policies.DeletePost(r, &post)`. An error that isn't a denial, such as a database outage, fails the request with a server error rather than denying it. -->
핸들러는 `policies.DeletePost(r, &post)`에서처럼 `r`를 전달합니다. 데이터베이스 장애처럼 거부가 아닌 오류는 요청을 거부하는 대신 서버 오류로 요청을 실패하게 합니다.

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once you've written a policy, check its abilities in your handlers before they act. `auth.Authorize` returns `nil` when the logged-in user may act, and the denial otherwise. `auth.Can` returns a `bool` saying whether the user may act, so you can decide what happens next yourself. In this example, only a user who may update the post sees its edit page, and the post's page tells the frontend whether to show a **Delete** button: -->
정책을 작성한 후에는 핸들러가 작업을 수행하기 전에 해당 정책의 권한을 확인하세요. `auth.Authorize`은 로그인한 사용자가 작업을 수행할 수 있으면 `nil`을 반환하고, 그렇지 않으면 거부를 반환합니다. `auth.Can`는 사용자가 작업을 수행할 수 있는지를 나타내는 `bool`을 반환하므로, 이후 동작을 직접 결정할 수 있습니다. 이 예제에서는 게시물을 수정할 수 있는 사용자만 편집 페이지를 볼 수 있으며, 게시물 페이지는 **삭제** 버튼을 표시할지 여부를 프런트엔드에 알려 줍니다:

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

<!-- Pass `Authorize`'s error to `web.Fail`, which responds with the [denial's response](#denying-with-a-message). `Can` returns an error only for a failure, never for a denial. -->
`Authorize`의 오류를 `web.Fail`에 전달하면 [denial's response](#denying-with-a-message)으로 응답합니다. `Can`는 실패한 경우에만 오류를 반환하며, 거부된 경우에는 오류를 반환하지 않습니다.

<!-- Both read the user from the context, as [`auth.User`](authentication.md#retrieving-the-logged-in-user) does, so a function your handler calls may check an ability with the `ctx` it receives, as in `auth.Authorize(ctx, policies.UpdatePost(&post))`. -->
둘 다 [`auth.User`](authentication.md#retrieving-the-logged-in-user)처럼 컨텍스트에서 사용자를 읽으므로, 핸들러가 호출하는 함수는 `auth.Authorize(ctx, policies.UpdatePost(&post))`처럼 전달받은 `ctx`로 권한을 확인할 수 있습니다.

<!-- A guest gets a `403` from `Authorize`, and `false` from `Can`, unless the ability is a [`GuestAbility`](#guests). -->
권한이 [`GuestAbility`](#guests)인 경우를 제외하면, 게스트는 `Authorize`에서 `403`을, `Can`에서 `false`를 받습니다.

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A form type may decide who may submit it, so every handler that validates it checks the same ability. Give it an `Authorize` method, as [Validation](validation.md#authorizing-the-request) describes. `r.Validate` calls it before it validates the input: -->
폼 타입은 누가 해당 폼을 제출할 수 있는지 결정할 수 있으므로, 이를 검증하는 모든 핸들러가 동일한 권한을 확인합니다. [Validation](validation.md#authorizing-the-request)의 설명에 따라 `Authorize` 메서드를 추가하세요. `r.Validate`는 입력을 검증하기 전에 이 메서드를 호출합니다:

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

<!-- A user who may not update the post gets the denial's response, not validation errors. -->
게시물을 수정할 수 없는 사용자는 검증 오류 대신 거부 응답을 받습니다.

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- An ability may decide for a type other than your user, such as a team whose plan limits how many projects it has. Write it with the type in place of the user, and check it with `auth.Allows`, which takes the value to check: -->
권한은 요금제에 따라 보유할 수 있는 프로젝트 수가 제한된 팀처럼, 사용자 이외의 타입에 대해서도 허용 여부를 결정할 수 있습니다. 사용자 대신 해당 타입으로 작성하고, 확인할 값을 받는 `auth.Allows`으로 확인하세요:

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

<!-- `Allows` also checks a user other than the logged-in one, such as each member of a team. Since an ability is a function, you may also call it yourself, as in `policies.CreateProject()(&team)`, and get its denial, which responds with a `403` and its message. Your [business logic](structure.md#business-logic) checks the user it receives as an argument this way, so the check works the same in a job or a command as in a handler: -->
`Allows`은 팀의 각 구성원처럼 로그인한 사용자 이외의 사용자도 확인합니다. 권한은 함수이므로 `policies.CreateProject()(&team)`처럼 직접 호출하여 거부를 받을 수도 있으며, 이 거부는 `403`와 해당 메시지로 응답합니다. [business logic](structure.md#business-logic)는 이 방식으로 인수로 받은 사용자를 확인하므로, 작업이나 명령에서도 핸들러에서와 동일하게 확인이 이루어집니다:

```go
func Publish(ctx context.Context, author *models.User, post *models.Post) error {
	if err := policies.UpdatePost(post)(author); err != nil {
		return err
	}

	return model.Update(ctx, post, db.Values{"published_at": date.Now(ctx)})
}
```

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server, and send the results to the page. With [Inertia](inertia.md), pass them as props, as the `Show` handler [above](#checking-abilities) does. -->
페이지에서는 사용자가 무엇을 할 수 있는지 알아야 하는 경우가 많습니다. 그래야 편집할 수 없는 사용자에게 **편집** 버튼을 숨길 수 있습니다. 서버에서 권한을 확인하고 그 결과를 페이지로 보내세요. [Inertia](inertia.md)를 사용할 때는 [above](#checking-abilities)의 `Show` 핸들러처럼 결과를 props로 전달하세요.

<!-- In a [view](templates.md), check the ability where the button is, with `can`. `cannot` does the opposite. Give your views the policy as a function in `ViewFuncs`, as [Users and abilities](templates.md#users-and-abilities) shows: -->
[view](templates.md)에서 버튼이 있는 위치에 `can`을 사용하여 권한을 확인하세요. `cannot`는 그 반대로 동작합니다. [Users and abilities](templates.md#users-and-abilities)에서 보여 주는 것처럼 `ViewFuncs`에 정책을 함수로 넣어 뷰에 제공하세요:

```html
{{if can (updatePost .Post)}}<a href="{{route "posts.edit" "post" .Post.ID}}">Edit</a>{{end}}
```

<!-- For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's `Share` function, in `bootstrap/app.go`: -->
사용자의 게시물 작성 가능 여부처럼 모든 페이지에 필요한 권한은 Inertia 미들웨어의 `Share` 함수에서 `bootstrap/app.go`에 담아 반환하세요:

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

<!-- A hidden button doesn't protect anything, so the handler for the action must still call `Authorize`. -->
버튼을 숨기는 것만으로는 아무것도 보호되지 않으므로, 해당 작업의 핸들러는 여전히 `Authorize`를 호출해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`ActingAs`](authentication.md#testing), and check each response. This test expects the `UpdatePost` ability from [Denying with a message](#denying-with-a-message): -->
핸들러의 권한 부여를 테스트하려면 [`ActingAs`](authentication.md#testing)를 사용하여 서로 다른 사용자로 요청을 보내고 각 응답을 확인하세요. 이 테스트는 [Denying with a message](#denying-with-a-message)의 `UpdatePost` 권한을 기대합니다:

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

<!-- An ability is an ordinary function, so a unit test may also call it with records you build in the test, as in `policies.UpdatePost(&post)(&user)`. -->
권한은 일반 함수이므로, `policies.UpdatePost(&post)(&user)`처럼 단위 테스트에서도 테스트 내에서 만든 레코드로 호출할 수 있습니다.
