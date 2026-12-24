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
[authentication](authentication.md)が現在のユーザーが誰であるかを識別するのに対し、認可はそのユーザーにどの操作が許可されているかを決定します。たとえば、ブログアプリケーションでは、公開された投稿はどのユーザーでも読むことができますが、編集や削除ができるのはその投稿者だけです。

<!-- Laravel organizes authorization rules into policies. A policy is a set of functions, one for each ability (updating or deleting a post, for example), and each function returns an `auth.Ability` that decides for a given user. Because you call the policy function itself when you check an ability, a misspelled name or a record of the wrong type is caught when your application compiles: -->
Laravelは認可ルールをポリシーにまとめます。ポリシーは、能力（たとえば投稿の更新や削除）ごとに1つの関数を持つ関数群であり、各関数は、指定されたユーザーに対して判断を行う`auth.Ability`を返します。能力をチェックするときにはポリシー関数そのものを呼び出すため、名前のスペルミスや型の異なるレコードは、アプリケーションのコンパイル時に検出されます。

```go
if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
	return web.Fail(err)
}
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- Put your policies in a `policies` package, and give each model a file of its own. Each function takes the records the decision needs and returns an `auth.Ability`. The ability is a function that receives the context and the logged-in user and returns `nil` to allow the action, or a denial to refuse it. -->
ポリシーは`policies`パッケージに配置し、モデルごとに専用のファイルを用意します。各関数は、判断に必要なレコードを受け取り、`auth.Ability`を返します。能力は、コンテキストとログイン中のユーザーを受け取り、操作を許可する場合は`nil`を、拒否する場合は拒否を表す値を返す関数です。

<!-- For example, suppose each `Post` model stores the `UserID` of its author. This policy, in `policies/post.go`, allows only the author to update or delete a post: -->
たとえば、各`Post`モデルに投稿者の`UserID`が保存されているとします。`policies/post.go`にあるこのポリシーは、投稿者にのみ投稿の更新や削除を許可します。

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
`auth.Allow`は、引数がtrueの場合は`nil`を返し、それ以外の場合は拒否を表す値を返します。登録するものはありません。能力をチェックする場所で`policies`パッケージをインポートします。

<!-- Name each function after the action it allows and the model it's about. The usual names are `ViewAnyPost`, `ViewPost`, `CreatePost`, `UpdatePost`, `DeletePost`, `RestorePost`, and `ForceDeletePost`, but you may add any ability your application needs. -->
関数名は操作とモデルに合わせます。通常は `ViewAnyPost`、`ViewPost`、`CreatePost`、`UpdatePost`、`DeletePost`、`RestorePost`、`ForceDeletePost` で、必要な能力を追加できます。

<!-- Because a policy is a set of ordinary functions, abilities that make the same check may share an unexported helper in the same file: -->
ポリシーは通常の関数群なので、同じチェックを行う能力は、同じファイル内のエクスポートされていないヘルパーを共有できます。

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
`auth.Allow`が操作を拒否すると、ユーザーには`403`ステータスとデフォルトのメッセージ「This action is unauthorized.」が返されます。代わりに独自の拒否メッセージを返すには、メッセージを指定して`auth.Deny`を返します。操作を許可するには`nil`を返します。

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
権限のないユーザーにレコードの存在を隠したい場合（別のチームの非公開プロジェクトなど）は、`auth.DenyAsNotFound()`を返します。これにより、`403`の代わりに`404`ステータスで応答します。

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
まったく別のHTTPステータスコードが必要な場合は、`auth.DenyWithStatus`を呼び出してください。指定したステータスコードとその標準テキスト（`401`の場合は「Unauthorized」など）で応答します。

```go
return auth.DenyWithStatus(401)
```

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, like creating a post. Their functions take no arguments. This one lets users create posts once they've verified their email address: -->
投稿の作成など、まだレコードが関係しないアビリティもあります。その関数は引数を取りません。次の例では、メールアドレスを確認済みのユーザーが投稿を作成できるようにします。

```go
func CreatePost() auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.EmailVerifiedAt != nil)
	}
}
```

<!-- Abilities that don't involve a specific model, like viewing an admin dashboard, go in a file of their own (for example, `policies/admin.go`). For example, suppose your users have an `IsAdmin` field: -->
管理ダッシュボードの表示など、特定のモデルに関係しないアビリティは、専用のファイル（たとえば、`policies/admin.go`）に配置します。たとえば、ユーザーに`IsAdmin`フィールドがあるとします。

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
デフォルトでは、Laravelはゲストに対して`auth.Ability`を実行せずに拒否するため、アビリティは常にユーザーを受け取ります。ゲストに対する判断を自分で行うには、代わりに`auth.GuestAbility`を返します。これは、ログインしていない訪問者の場合に`nil`を受け取ります。たとえば、投稿に`Published`フィールドがあり、公開済みの投稿は誰でも閲覧でき、下書きは作成者だけが閲覧できるとします。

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
ポリシーが対象とするすべての操作を実行できる管理者がいる場合もあります。各アビリティで`IsAdmin`をチェックする代わりに、同じファイル内に、そのチェックでアビリティをラップする関数を記述し、管理者が常に実行できる各アビリティをラップします。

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
ラッパーは、ラップするアビリティより先に実行され、次の3つの方法のいずれかで判断します。

<!--
- Returning `nil` immediately grants permission without running the wrapped ability.
- Returning a denial (like `auth.Deny("Your account is suspended.")` for a suspended user) immediately denies permission.
- Calling the wrapped ability lets it decide for itself.
-->
- `nil`を返すと、ラップされたアビリティを実行せずに、直ちに許可します。
- 拒否（利用停止中のユーザーに対する`auth.Deny("Your account is suspended.")`など）を返すと、直ちに拒否します。
- ラップされたアビリティを呼び出すと、そのアビリティ自体に判断を委ねます。

<!-- Because Laravel denies guests before an `auth.Ability` runs, `orAdmin` never receives a `nil` user. An `auth.GuestAbility` needs a wrapper of its own that checks for `nil` first. -->
Laravelは`auth.Ability`を実行する前にゲストを拒否するため、`orAdmin`が`nil`のユーザーを受け取ることはありません。`auth.GuestAbility`には、最初に`nil`をチェックする専用のラッパーが必要です。

<!-- If administrators may do everything except a few actions, such as permanently deleting posts, leave `orAdmin` off those abilities: -->
管理者が投稿の完全削除などの一部の操作を除いてすべてを実行できる場合は、それらのアビリティには `orAdmin` を付けないでください:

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
すべてのアビリティはリクエストの `context.Context` を受け取るため、ポリシーはコンストラクタのシグネチャを変更せずに、データベースへのクエリ、現在時刻の取得、アプリケーションのサービスの呼び出しを行えます。たとえば、このポリシーは投稿にコメントがない間だけ、投稿者による削除を許可します:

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
呼び出し側は、他のポリシーと同じように `auth.Authorize(r, policies.DeletePost(&post))` でチェックします。アビリティがデータベースクエリの失敗など、拒否以外のエラーを返した場合、Laravel はそれを認可の拒否として扱うのではなく、`500` サーバーエラーでリクエストを失敗させます。

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once your policy is written, check its abilities in your handlers with `auth.Authorize` or `auth.Can`, passing the request and the ability your policy function returns. -->
ポリシーの作成後は、ハンドラーでリクエストとポリシー関数が返す能力を `auth.Authorize` または `auth.Can` に渡して確認します。

<!-- In this example, the handlers find the post with [`model.FromRoute`](models.md#finding-a-model-from-a-route). Only a user who may update the post sees its edit page, and the post's page tells the frontend whether to show a **Delete** button: -->
次のハンドラーは [`model.FromRoute`](models.md#finding-a-model-from-a-route) で投稿を探します。更新できるユーザーだけが編集ページを見られ、投稿ページは**削除**ボタンを表示するかをフロントエンドへ伝えます。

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
`auth.Authorize` はユーザーが操作を実行できる場合は `nil` を、それ以外の場合は拒否を返すため、そのエラーを `web.Fail` に渡すと、[denial's status and message](#denying-with-a-message) で応答します。`auth.Can` は `bool` を返すので、呼び出し側で分岐処理を行えます。また、エラーを返すのは予期しない失敗（クエリの失敗など）が発生した場合だけで、拒否の場合には決してエラーを返しません。

<!-- For abilities that don't take a record, like `CreatePost`, call the policy function without arguments: -->
`CreatePost` のようにレコードを受け取らないアビリティでは、引数なしでポリシー関数を呼び出します:

```go
func Create(r *web.Request) *web.Response {
	if err := auth.Authorize(r, policies.CreatePost()); err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Create")
}
```

<!-- Both functions read the user from the context, as [`auth.User`](authentication.md#retrieving-the-logged-in-user) does, so they work the same on routes that guests may visit. A guest gets a `403` from `auth.Authorize` and `false` from `auth.Can`, unless the ability is a [`GuestAbility`](#guests). A function your handler calls may also check an ability with the `ctx` it receives: `auth.Authorize(ctx, policies.UpdatePost(&post))`. -->
どちらの関数も [`auth.User`](authentication.md#retrieving-the-logged-in-user) と同じようにコンテキストからユーザーを読み取るため、ゲストがアクセスできるルートでも同じように動作します。アビリティが [`GuestAbility`](#guests) でない限り、ゲストは `auth.Authorize` から `403` を、`auth.Can` から `false` を受け取ります。ハンドラーが呼び出す関数でも、受け取った `ctx` を使ってアビリティをチェックできます: `auth.Authorize(ctx, policies.UpdatePost(&post))`。

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A policy function may take as many records as a decision needs. For example, suppose an author may move a post into a `Category` only if that category is unlocked: -->
ポリシー関数は、判断に必要な数だけレコードを受け取れます。たとえば、投稿者が投稿を `Category` に移動できるのは、そのカテゴリがロックされていない場合だけだとします:

```go
func MovePost(post *models.Post, category *models.Category) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID && !category.Locked)
	}
}
```

<!-- Pass the records in the function's order when you check the ability: -->
アビリティをチェックする際は、関数の引数の順序でレコードを渡してください:

```go
if err := auth.Authorize(r, policies.MovePost(&post, &category)); err != nil {
	return web.Fail(err)
}
```

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A [form type](validation.md#authorizing-the-request) can authorize the incoming request itself, so every handler that validates the form checks the same ability and doesn't need to call `auth.Authorize`. Give the form type an `Authorize` method. When the ability needs a model, such as the post on a `/posts/{post}` route, find the model from the route and return `auth.Authorize`'s result: -->
[form type](validation.md#authorizing-the-request) 自体でリクエストを認可すれば、そのフォームを検証するすべてのハンドラーが同じ能力を検査するため、各ハンドラーで `auth.Authorize` を呼ぶ必要はありません。型に `Authorize` メソッドを追加します。`/posts/{post}` ルートの投稿など、能力の検査にモデルが必要なら、ルートからモデルを取得し、`auth.Authorize` の結果を返します。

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
`r.Validate` は入力バリデーション前に現在のユーザーの `Authorize` を呼びます。更新権限がなければバリデーションエラーではなく拒否応答になります。

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- An ability may decide for a type other than your user, like a team whose plan limits how many projects it has. Write the ability with the type in place of the user: -->
アビリティは、プランによってプロジェクト数が制限されるチームなど、ユーザー以外の型に対して判定することもできます。ユーザーの代わりにその型を使ってアビリティを記述します:

```go
func CreateProject() auth.Ability[models.Team] {
	return func(_ context.Context, team *models.Team) error {
		return auth.Allow(team.ProjectsCount < team.ProjectLimit)
	}
}
```

<!-- `auth.Authorize` and `auth.Can` only check the logged-in user, so to check the team, pass it to `auth.AuthorizeFor`. It returns the ability's denial, which responds with a `403` and its message, and handles a `nil` subject as a guest. Here is a handler for the route `/teams/{team}/projects`: -->
`auth.Authorize` と `auth.Can` はログイン中のユーザーのみをチェックするため、チームをチェックするには、それを `auth.AuthorizeFor` に渡します。この関数はアビリティの拒否を返し、その拒否によって `403` とメッセージがレスポンスとして返されます。また、`nil` の対象はゲストとして扱われます。ルート `/teams/{team}/projects` のハンドラーを以下に示します:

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
`bool` を取得したい場合は、`auth.Allows(r, &team, policies.CreateProject())` を呼び出します。どちらも、チームの各メンバーなど、ログイン中のユーザー以外のユーザーをチェックすることもできます。

<!-- Code outside a handler checks the user it receives as an argument with `auth.AuthorizeFor` as well. The check then works in a job or a command as well as in a handler: -->
ハンドラー外のコードでも、`auth.AuthorizeFor` を使って引数として受け取ったユーザーをチェックします。これにより、ハンドラーだけでなく、ジョブやコマンドでもチェックが機能します:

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
編集できないユーザーに対して**編集**ボタンを非表示にするには、ページでもユーザーの権限を把握する必要があります。サーバーで権限を確認し、その結果をビューや Inertia ページに渡します。

<a name="sharing-abilities-in-views"></a>
<!-- ### In views -->
### In views

<!-- In a server-rendered [view](views.md), pass the ability to the `can` function where the button is. `cannot` does the opposite. A view can only call the functions you give it, so add your policy functions to `ViewFuncs` in `bootstrap/app.go`, as the templates guide's section on [users and abilities](templates.md#users-and-abilities) shows. Then branch on the ability in your template: -->
サーバーの [view](views.md) ではボタン位置の `can` に能力を渡します。`cannot` は逆です。渡した関数だけを呼べるため、[users and abilities](templates.md#users-and-abilities) のように `bootstrap/app.go` の `ViewFuncs` にポリシー関数を追加し、テンプレート内で権限に応じて分岐します。

```html
{{if can (updatePost .Post)}}
    <a href="{{route "posts.edit" "post" .Post.ID}}">Edit</a>
{{end}}
```

<a name="sharing-abilities-with-inertia"></a>
<!-- ### With Inertia -->
### With Inertia

<!-- To show only the buttons a user may use, pass each ability's `Allowed` method as a [lazy Inertia prop](inertia.md#lazy-deferred-and-other-props). Inertia calls the method only when the page requests the prop, so a partial reload of `post` skips both checks: -->
ユーザーが使用できるボタンだけを表示するには、各権限の`Allowed`メソッドを[lazy Inertia prop](inertia.md#lazy-deferred-and-other-props)として渡します。Inertiaはページがpropを要求したときにのみメソッドを呼び出すため、`post`の部分リロードでは両方のチェックがスキップされます。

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
投稿作成可否など共通の能力は `bootstrap/app.go` の Inertia ミドルウェアの [`share`](inertia.md#shared-data) で返します。ドット付きキーは共有 `auth` prop の `auth.user` の隣に追加します。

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
ボタンを隠してもエンドポイントは守れないため、ハンドラーでも `auth.Authorize` が必要です。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`ActingAs`](authentication.md#testing), and check each response. This test expects the `UpdatePost` ability from [policy responses](#denying-with-a-message): -->
認可テストは [`ActingAs`](authentication.md#testing) で異なるユーザーとして送り、応答を確認します。次は [policy responses](#denying-with-a-message) の `UpdatePost` を想定します。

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
アビリティは通常の関数なので、ユニットテストでも、テスト内で作成したレコード（`policies.UpdatePost(&post)(t.Context(), &user)`）を使って直接呼び出すことができます。`orAdmin` のようなラッパーも、直接呼び出した場合に実行されます。
