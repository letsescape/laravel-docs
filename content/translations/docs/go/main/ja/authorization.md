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
[Authentication](authentication.md)はユーザーが誰であるかを確認するものですが、ログインしているからといって、ユーザーが何でもできるわけではありません。たとえば、ブログでは、公開された投稿はどのユーザーでも読めますが、編集や削除ができるのはその投稿者だけです。認可は、各ユーザーが何を行えるかをアプリケーションが判断する仕組みです。

<!-- Laravel keeps each of these rules in an ability. An ability is a function that takes the user and returns `nil` to allow the action, or a denial. You write a policy as plain functions that build abilities from the records they're about, and check them in your handlers: -->
Laravelでは、これらのルールをそれぞれアビリティとして保持します。アビリティは、ユーザーを受け取り、操作を許可する場合は`nil`を、そうでなければ拒否を返す関数です。ポリシーは、対象のレコードからアビリティを構築する通常の関数として記述し、ハンドラー内でチェックします。

```go
if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
	return web.Fail(err)
}
```

<a name="writing-abilities"></a>
<!-- ## Writing abilities -->
## Writing abilities

<!-- Put your policies in a `policies` package, one file per kind of record. Each function takes the records the decision needs and returns an `auth.Ability`, which receives the logged-in user. -->
ポリシーは`policies`パッケージに配置し、レコードの種類ごとにファイルを分けます。各関数は判断に必要なレコードを受け取り、ログイン中のユーザーを受け取る`auth.Ability`を返します。

<!-- Say each `Post` model has the `UserID` of the user who wrote it. This policy, in `policies/post.go`, lets only the author update or delete a post: -->
各`Post`モデルに、その投稿を書いたユーザーの`UserID`があるとします。`policies/post.go`にあるこのポリシーは、投稿者だけに投稿の更新や削除を許可します。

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
`auth.Allow`は、引数がtrueの場合は`nil`を返し、それ以外の場合は`403`と「This action is unauthorized.」というメッセージを伴う拒否を返します。登録するものはありません。アビリティをチェックする場所で`policies`パッケージをインポートします。

<!-- Name each function after the action and the record, such as `ViewPost`, `CreatePost`, `UpdatePost`, and `DeletePost`. -->
各関数には、`ViewPost`、`CreatePost`、`UpdatePost`、`DeletePost`のように、操作とレコードに基づいた名前を付けます。

<a name="denying-with-a-message"></a>
<!-- ### Denying with a message -->
### Denying with a message

<!-- A plain "This action is unauthorized." doesn't tell the user what went wrong. To tell them why they can't act, return a denial of your own with `auth.Deny`: -->
単に「This action is unauthorized.」と伝えるだけでは、何が問題なのかユーザーにはわかりません。操作できない理由を伝えるには、`auth.Deny`を使って独自の拒否を返します。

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
各拒否関数は、拒否されたユーザーに異なるレスポンスを返します。ユーザーに表示すべき内容に合った関数を選択してください。

<!--
| Function | What a denied user gets |
| --- | --- |
| `auth.Allow(false)` | A `403` with "This action is unauthorized." |
| `auth.Deny("...")` | A `403` with the message. |
| `auth.DenyAsNotFound()` | A `404`, as if the record didn't exist. |
| `auth.DenyWithStatus(401)` | The given status and its standard message, such as "Unauthorized". |
-->
| 関数 | 拒否されたユーザーが受け取るもの |
| --- | --- |
| `auth.Allow(false)` | 「This action is unauthorized.」というメッセージを含む `403` |
| `auth.Deny("...")` | メッセージ付きの `403`。 |
| `auth.DenyAsNotFound()` | レコードが存在しないかのように、`404` が返されます。 |
| `auth.DenyWithStatus(401)` | 指定されたステータスと、「Unauthorized」などの標準メッセージ。 |

<!-- Use `DenyAsNotFound` to hide records from users who shouldn't know they exist, such as another team's projects. -->
別のチームのプロジェクトなど、その存在を知られるべきでないユーザーからレコードを隠すには、`DenyAsNotFound` を使用します。

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, such as creating a post. Their functions take no arguments. This one lets users create posts once they've verified their email: -->
投稿の作成など、まだレコードが関係しないアビリティもあります。その関数は引数を取りません。次の例では、メールアドレスの確認が済んだユーザーに投稿の作成を許可します。

```go
func CreatePost() auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.EmailVerifiedAt != nil)
	}
}
```

<!-- An ability that doesn't involve any kind of record, such as viewing the admin dashboard, goes in a file of its own, such as `policies/admin.go`. Say your users have an `IsAdmin` field: -->
管理ダッシュボードの表示など、どの種類のレコードにも関係しないアビリティは、`policies/admin.go` などの専用ファイルに配置します。ユーザーに `IsAdmin` フィールドがあるとします。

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
`auth.Ability` は、実行されることなくゲストを拒否します。ゲストを通すには、代わりに `auth.GuestAbility` を返します。これはゲストの場合に `nil` を受け取ります。投稿に `Published` フィールドもあるとします。公開済みの投稿は誰でも閲覧できますが、下書きはその作成者だけが閲覧できます。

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
管理者には、ポリシーが対象とするすべてのアクションを実行できるようにしたいことがよくあります。各アビリティでチェックを繰り返す代わりに、同じファイルにアビリティをラップする関数を記述します。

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
ラッパーは、ラップするアビリティより先に実行されます。`nil` を返してアクションを許可することも、利用停止中のユーザーに対する `auth.Deny("Your account is suspended.")` などの拒否を返してアクションを拒否することも、アビリティを呼び出して判断を委ねることもできます。Laravel は `auth.Ability` が実行される前にゲストを拒否するため、`orAdmin` が `nil` のユーザーを受け取ることはありません。

<a name="abilities-that-query-the-database"></a>
<!-- ### Abilities that query the database -->
### Abilities that query the database

<!-- Sometimes an ability needs to look something up before it decides. For example, you may want authors to delete a post only until someone comments on it. Take the context as the policy function's first argument, and run the query with it: -->
アビリティが判断を下す前に、何かを調べる必要がある場合もあります。たとえば、誰かがコメントするまでの間だけ、作成者が投稿を削除できるようにしたい場合です。ポリシー関数の最初の引数でコンテキストを受け取り、それを使ってクエリを実行します。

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
ハンドラーは、`policies.DeletePost(r, &post)` のように `r` を渡します。データベースの停止など、拒否ではないエラーが発生した場合は、リクエストを拒否するのではなく、サーバーエラーで失敗させます。

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once you've written a policy, check its abilities in your handlers before they act. `auth.Authorize` returns `nil` when the logged-in user may act, and the denial otherwise. `auth.Can` returns a `bool` saying whether the user may act, so you can decide what happens next yourself. In this example, only a user who may update the post sees its edit page, and the post's page tells the frontend whether to show a **Delete** button: -->
ポリシーを作成したら、ハンドラーで処理を実行する前にそのアビリティをチェックします。`auth.Authorize` は、ログイン中のユーザーが操作を許可されている場合は `nil` を返し、それ以外の場合は拒否を返します。`auth.Can` は、ユーザーが操作を許可されているかどうかを示す `bool` を返すため、その後の処理を自分で決められます。この例では、投稿を更新できるユーザーだけが編集ページを表示でき、投稿ページは **Delete** ボタンを表示するかどうかをフロントエンドに伝えます。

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
`Authorize` のエラーを `web.Fail` に渡すと、[denial's response](#denying-with-a-message) で応答します。`Can` がエラーを返すのは処理に失敗した場合だけで、拒否された場合には返しません。

<!-- Both read the user from the context, as [`auth.User`](authentication.md#retrieving-the-logged-in-user) does, so a function your handler calls may check an ability with the `ctx` it receives, as in `auth.Authorize(ctx, policies.UpdatePost(&post))`. -->
どちらも [`auth.User`](authentication.md#retrieving-the-logged-in-user) と同様にコンテキストからユーザーを読み取るため、ハンドラーが呼び出す関数でも、`auth.Authorize(ctx, policies.UpdatePost(&post))` のように、受け取った `ctx` を使ってアビリティをチェックできます。

<!-- A guest gets a `403` from `Authorize`, and `false` from `Can`, unless the ability is a [`GuestAbility`](#guests). -->
アビリティが [`GuestAbility`](#guests) でない限り、ゲストには `Authorize` から `403` が、`Can` から `false` が返されます。

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A form type may decide who may submit it, so every handler that validates it checks the same ability. Give it an `Authorize` method, as [Validation](validation.md#authorizing-the-request) describes. `r.Validate` calls it before it validates the input: -->
フォームの型で送信を許可するユーザーを決めることで、そのフォームを検証するすべてのハンドラーが同じアビリティをチェックするようにできます。[Validation](validation.md#authorizing-the-request) の説明に従って、`Authorize` メソッドを追加します。`r.Validate` は入力を検証する前にこのメソッドを呼び出します。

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
投稿の更新を許可されていないユーザーには、バリデーションエラーではなく、拒否のレスポンスが返されます。

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- An ability may decide for a type other than your user, such as a team whose plan limits how many projects it has. Write it with the type in place of the user, and check it with `auth.Allows`, which takes the value to check: -->
アビリティでは、プランによってプロジェクト数が制限されるチームなど、ユーザー以外の型についても許可を判定できます。ユーザーの代わりにその型を使って記述し、チェック対象の値を受け取る `auth.Allows` でチェックします。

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
`Allows` は、チームの各メンバーなど、ログイン中のユーザー以外のユーザーもチェックできます。アビリティは関数なので、`policies.CreateProject()(&team)` のように自分で呼び出して拒否を受け取ることもでき、その拒否は `403` とそのメッセージで応答します。[business logic](structure.md#business-logic) はこの方法で引数として受け取ったユーザーをチェックするため、ジョブやコマンドでもハンドラーと同じようにチェックが機能します。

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
ページでは、編集できないユーザーに対して**編集**ボタンを非表示にするために、ユーザーが何をできるかを知る必要がよくあります。サーバー上で権限をチェックし、その結果をページに送信します。[Inertia](inertia.md)では、[above](#checking-abilities)の`Show`ハンドラーと同様に、結果をpropsとして渡します。

<!-- In a [view](templates.md), check the ability where the button is, with `can`. `cannot` does the opposite. Give your views the policy as a function in `ViewFuncs`, as [Users and abilities](templates.md#users-and-abilities) shows: -->
[view](templates.md)では、ボタンがある場所で`can`を使って権限をチェックします。`cannot`はその逆を行います。[Users and abilities](templates.md#users-and-abilities)で示すように、`ViewFuncs`内の関数としてポリシーをビューに渡します。

```html
{{if can (updatePost .Post)}}<a href="{{route "posts.edit" "post" .Post.ID}}">Edit</a>{{end}}
```

<!-- For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's `Share` function, in `bootstrap/app.go`: -->
ユーザーが投稿を作成できるかどうかなど、すべてのページで必要な権限については、Inertiaミドルウェアの`Share`関数から、`bootstrap/app.go`に含めて返します。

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
ボタンを非表示にしても何も保護されないため、そのアクションのハンドラーでは引き続き`Authorize`を呼び出す必要があります。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`ActingAs`](authentication.md#testing), and check each response. This test expects the `UpdatePost` ability from [Denying with a message](#denying-with-a-message): -->
ハンドラーの認可をテストするには、[`ActingAs`](authentication.md#testing)を使って異なるユーザーとしてリクエストを送信し、それぞれのレスポンスを確認します。このテストでは、[Denying with a message](#denying-with-a-message)の`UpdatePost`権限を想定しています。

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
権限は通常の関数なので、`policies.UpdatePost(&post)(&user)`のように、ユニットテスト内で作成したレコードを使って呼び出すこともできます。
