<!-- # Validation -->
# Validation

<!--
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Rules from the request](#rules-from-the-request)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding errors after validation](#adding-errors-after-validation)
    - [Responding to invalid input yourself](#responding-to-invalid-input-yourself)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Files](#files)
    - [Database records](#database-records)
    - [Current password](#current-password)
- [Conditional rules](#conditional-rules)
- [Nested objects and lists](#nested-objects-and-lists)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Rules from the request](#rules-from-the-request)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding errors after validation](#adding-errors-after-validation)
    - [Responding to invalid input yourself](#responding-to-invalid-input-yourself)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Files](#files)
    - [Database records](#database-records)
    - [Current password](#current-password)
- [Conditional rules](#conditional-rules)
- [Nested objects and lists](#nested-objects-and-lists)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every form and API endpoint receives input you can't trust. A sign-up form may arrive without an email address, and an API client may order `-3` of a product. Laravel lets you describe the input you expect as a Go struct, give the struct's fields rules, and fill the struct from the request in one call. When the input fails its rules, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. The rest of your handler runs only with input that passed. -->
すべてのフォームとAPIエンドポイントは、信頼できない入力を受け取ります。登録フォームがメールアドレスなしで送信されることもあれば、APIクライアントが商品を`-3`個注文することもあります。Laravelでは、想定する入力をGoの構造体として定義し、そのフィールドにルールを設定して、1回の呼び出しでリクエストから構造体に値を格納できます。入力がルールを満たさない場合、Laravelはユーザーをフォームにリダイレクトし、修正が必要な箇所を表示します。APIクライアントには、代わりにエラーを列挙したJSONレスポンスが返されます。ハンドラーの残りの処理は、検証に合格した入力でのみ実行されます。

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, and uploaded files, and you may write your own. Let's start with a complete example. -->
Laravelには、テキスト、数値、日付、メールアドレスなどの形式、アップロードされたファイルに対するルールが用意されており、独自のルールを作成することもできます。まずは一通りの流れを示す例から始めましょう。

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. Your `routes/web.go` file has one route that shows the form for a new post and another that stores the post: -->
たとえば、ユーザーがブログ記事を書けるアプリケーションがあるとします。`routes/web.go`ファイルには、新しい記事のフォームを表示するルートと、記事を保存するルートがあります。

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts/create", posts.Create).Name("posts.create")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

<a name="defining-the-input"></a>
<!-- ### Defining the input -->
### Defining the input

<!-- In the handler's package, describe the form's input as a struct with `json` tags, as you would for [`r.Bind`](requests.md#binding-input-to-a-struct). Give the struct a `Rules` method that returns each field's rules, keyed by the field's `json` name. Then call `r.Validate` in the handler: -->
ハンドラーのパッケージ内で、[`r.Bind`](requests.md#binding-input-to-a-struct)の場合と同じように、フォームの入力を`json`タグ付きの構造体として定義します。構造体に`Rules`メソッドを定義し、各フィールドの`json`名をキーとして、そのフィールドのルールを返すようにします。次に、ハンドラー内で`r.Validate`を呼び出します。

```go
package posts

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/store"
)

type StorePost struct {
	Title  string `json:"title"`
	Body   string `json:"body"`
	Status string `json:"status"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":  {rule.Required, rule.Max(255)},
		"body":   {rule.Required, rule.Min(10)},
		"status": {rule.Required, rule.In("draft", "published")},
	}
}

func Store(r *web.Request) *web.Response {
	var form StorePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	post, err := store.CreatePost(r, form.Title, form.Body, form.Status)
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- `Validate` fills the struct and checks the input against the rules. When the input fails, `Validate` returns an error that you pass to `web.Fail` as it is, and Laravel sends one of the [validation responses](#validation-responses). Each field's rules run in the order you write them. To see every rule Laravel includes, check out [Available rules](#rules). -->
`Validate`は構造体に値を格納し、入力がルールを満たしているかを検証します。入力が検証に失敗すると、`Validate`はエラーを返します。そのエラーをそのまま`web.Fail`に渡すと、Laravelが[validation responses](#validation-responses)のいずれかを送信します。各フィールドのルールは、記述した順序で実行されます。Laravelに用意されているすべてのルールについては、[Available rules](#rules)を参照してください。

<!-- You don't need a rule for a field's Go type, because Laravel checks the type for you. A `string` field accepts only text, and an `int` field accepts only whole numbers. For example, `age=abc` fails with "The age field must be an integer.", and the field's other rules don't run. To change that message, give the form a [custom message](#custom-messages-and-labels) for `age.integer`. -->
Laravelが型をチェックするため、フィールドのGoの型に対するルールは必要ありません。`string`フィールドはテキストのみを受け付け、`int`フィールドは整数のみを受け付けます。たとえば、`age=abc`は「The age field must be an integer.」というメッセージで検証に失敗し、そのフィールドの他のルールは実行されません。このメッセージを変更するには、フォームに`age.integer`用の[custom message](#custom-messages-and-labels)を設定します。

<!-- If a rule's key names no field of the struct, such as a misspelled `"tilte"`, `Validate` panics the first time it validates the form, so your tests catch the typo before a visitor does. -->
スペルミスのある`"tilte"`のように、ルールのキーが構造体のどのフィールド名にも一致しない場合、`Validate`はフォームを初めて検証するときにパニックを起こすため、訪問者が気づく前にテストでタイプミスを検出できます。

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- Many forms have fields the user may leave empty, such as a post's excerpt. Rules other than the [presence rules](#presence-and-acceptance) skip a field that's missing, `null`, or blank. So a field without `rule.Required` is optional, and its other rules check the field only when the request sends a value: -->
多くのフォームには、投稿の抜粋など、ユーザーが空のままにできるフィールドがあります。[presence rules](#presence-and-acceptance) 以外のルールは、フィールドが存在しない場合、`null` の場合、または空白の場合、そのフィールドをスキップします。そのため、`rule.Required` がないフィールドは任意であり、他のルールはリクエストが値を送信した場合にのみそのフィールドを検証します。

```go
type StorePost struct {
	Title   string  `json:"title"`
	Excerpt *string `json:"excerpt"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":   {rule.Required, rule.Max(255)},
		"excerpt": {rule.Max(500)},
	}
}
```

<!-- Laravel's `ConvertEmptyStrings` [middleware](middleware.md) turns an empty text input into `null` before validation runs. If your handler needs to tell a field the user left empty from an empty string, declare the field as a pointer, as `Excerpt` is. The pointer is `nil` when the user left the field empty. -->
Laravel の `ConvertEmptyStrings` [middleware](middleware.md) は、バリデーションの実行前に空のテキスト入力を `null` に変換します。ハンドラーで、ユーザーが空のままにしたフィールドと空文字列を区別する必要がある場合は、`Excerpt` のようにフィールドをポインターとして宣言します。ユーザーがフィールドを空のままにした場合、ポインターは `nil` になります。

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- A pointer can't tell a field the request left out from a field it sent empty. An HTML form sends every field, so the difference rarely matters for a form. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. For those requests, a missing field means "keep the current value", and `null` means "clear the value". -->
ポインターでは、リクエストが省略したフィールドと、空の値として送信したフィールドを区別できません。HTML フォームはすべてのフィールドを送信するため、フォームではこの違いが問題になることはほとんどありません。JSON の `PATCH` リクエストや、変更された内容のみを送信する Inertia フォームは、ユーザーが変更しなかったフィールドを省略します。これらのリクエストでは、フィールドが存在しないことは「現在の値を保持する」を意味し、`null` は「値をクリアする」を意味します。

<!-- Declare those fields as `validation.Sometimes[T]`. When the request leaves a field out, its `Present` is `false`, and validation skips all of its rules, `rule.Required` included. When the request sends it, `Present` is `true`, `Value` holds what it sent, and its rules run as usual: -->
これらのフィールドを `validation.Sometimes[T]` として宣言します。リクエストがフィールドを省略した場合、その `Present` は `false` になり、バリデーションは `rule.Required` を含むそのフィールドのすべてのルールをスキップします。リクエストがフィールドを送信した場合、`Present` は `true` になり、`Value` は送信された値を保持し、そのフィールドのルールは通常どおり実行されます。

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (EditProfile) Rules() validation.Rules {
	return validation.Rules{
		"name": {rule.Required, rule.Max(255)},
		"bio":  {rule.Max(1000)},
	}
}

func Update(r *web.Request) *web.Response {
	var form EditProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	changes := map[string]any{}
	if name, ok := form.Name.Get(); ok {
		changes["name"] = name
	}
	if bio, ok := form.Bio.Get(); ok {
		changes["bio"] = bio
	}

	// Save the changes...

	return web.Back()
}
```

<!--
| The request | `Name` | `Bio` |
| --- | --- | --- |
| Leaves out both fields | Not present | Not present |
| Sends `name` as `"Taylor"` | Present, `"Taylor"` | Not present |
| Sends `bio` as `null` or blank | Not present | Present, `nil` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | Not present |
-->
| リクエスト | `Name` | `Bio` |
| --- | --- | --- |
| 両方のフィールドを省略 | 存在しない | 存在しない |
| `name` を `"Taylor"` として送信 | 存在する、`"Taylor"` | 存在しない |
| `bio` を `null` または空欄で送信 | 存在しない | 存在する、`nil` |
| `name` を `null` または空白として送信 | 失敗: 「The name field is required.」 | 存在しない |

<!-- So `rule.Required` on a `Sometimes` field means "not empty, if sent". When a `Sometimes` field holds a struct, a missing field also skips the rules of the fields inside the struct, so `"address.city": {rule.Required}` applies only when the request sends an `address`. -->
つまり、`Sometimes`フィールドの`rule.Required`は「送信された場合は空であってはならない」という意味です。`Sometimes`フィールドが構造体を保持している場合、そのフィールドが省略されると、構造体内のフィールドのルールもスキップされるため、`"address.city": {rule.Required}`はリクエストが`address`を送信した場合にのみ適用されます。

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- A field reports every rule it fails, so a username that's too short and has a space in it gets two messages. If you'd rather show one message at a time, put `rule.Bail` first in the field's rules, and Laravel stops checking that field after its first failure: -->
フィールドは違反したすべてのルールを報告するため、ユーザー名が短すぎるうえにスペースを含んでいると、2つのメッセージが表示されます。一度に1つのメッセージを表示したい場合は、フィールドのルールの先頭に`rule.Bail`を指定してください。Laravelは、そのフィールドで最初の検証が失敗した時点でチェックを停止します。

```go
"username": {rule.Bail, rule.Required, rule.Min(3), rule.AlphaDash},
```

<!-- `Bail` stops only its own field, so the user still sees every field that needs fixing. When `rule.Required` or another presence rule fails, Laravel skips the rest of that field's rules even without `Bail`. -->
`Bail`がチェックを停止するのはそのフィールドだけなので、ユーザーには修正が必要なすべてのフィールドが引き続き表示されます。`rule.Required`やその他の存在に関するルールの検証に失敗すると、Laravelは`Bail`がなくても、そのフィールドの残りのルールをスキップします。

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails, you don't build the response yourself. Laravel picks the response from the kind of request and the route it came in on: -->
バリデーションに失敗した場合、レスポンスを自分で作成する必要はありません。Laravelは、リクエストの種類と、そのリクエストを受け取ったルートに応じてレスポンスを選択します。

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input). Password fields and uploaded files are never kept.
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that [expects JSON](requests.md#content-negotiation), or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web`グループのルートにあるブラウザのフォームは、前のページにリダイレクトされます。エラーと送信された入力はセッションに保存されるため、フォームで[show them](#errors-and-old-input)ことができます。パスワードフィールドとアップロードされたファイルは決して保持されません。
- [Inertia](inertia.md#validation-errors)フォームも同じようにリダイレクトされ、ページは`errors` propでエラーを受け取ります。
- [expects JSON](requests.md#content-negotiation)リクエスト、または`api`グループのルートは、エラーをJSONとして含む`422 Unprocessable Content`を受け取ります。
- セッションのないルートへのブラウザリクエストでは、リダイレクトを通じてエラーを引き継げないため、`422`エラーページが返されます。

<!-- The JSON response's `message` holds the first error and a count of the others. Its `errors` object holds each field's messages, and the key of a nested field has dots between its levels: -->
JSONレスポンスの`message`には、最初のエラーと、それ以外のエラーの件数が格納されます。`errors`オブジェクトには各フィールドのメッセージが格納され、ネストされたフィールドのキーでは各階層がドットで区切られます。

```json
{
    "message": "The title field is required. (and 1 more error)",
    "errors": {
        "title": ["The title field is required."],
        "author.name": ["The author.name field is required."]
    }
}
```

<a name="errors-and-old-input"></a>
<!-- ## Displaying errors and old input -->
## Displaying errors and old input

<!-- After a failed form redirects back, the next request has the errors and the user's input in the session. In a [view](views.md), `old` returns a field's submitted value and takes an optional default. `error` returns the field's first error message: -->
検証に失敗したフォームが元のページにリダイレクトされた後、次のリクエストでは、セッションにエラーとユーザーの入力が格納されています。[view](views.md)では、`old`はフィールドの送信された値を返し、省略可能なデフォルト値を受け取ります。`error`は、そのフィールドの最初のエラーメッセージを返します。

```html
<!-- resources/views/posts/create.html -->

<form method="POST" action="{{route "posts.store"}}">
    {{csrfField}}

    <label for="title">Title</label>
    <input id="title" name="title" value="{{old "title"}}">

    {{with error "title"}}<p class="error">{{.}}</p>{{end}}

    <button>Publish</button>
</form>
```

<!-- Views read the errors and old input from the session, so the handler that shows the form doesn't pass them to the view: -->
ビューはセッションからエラーと以前の入力を読み取るため、フォームを表示するハンドラーはそれらをビューに渡しません。

```go
func Create(r *web.Request) *web.Response {
	return web.View("posts.create", nil)
}
```

<!-- Laravel flashes the errors and old input, so the session removes them after the request that shows the form. To show every field's messages in a list above the form, use `errors`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). Outside a view, `r.Session().Errors("")` returns the errors and `r.Session().OldInput("title")` returns a field's old input. -->
Laravel はエラーと以前の入力値をフラッシュデータとして保存するため、フォームを表示するリクエストの後に、セッションからそれらが削除されます。すべてのフィールドのメッセージをフォームの上に一覧表示するには、`errors` を使用します。詳しくは、テンプレートガイドの [validation errors and old input](templates.md#validation-errors-and-old-input) のセクションを参照してください。ビューの外では、`r.Session().Errors("")` がエラーを返し、`r.Session().OldInput("title")` がフィールドの以前の入力値を返します。

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field names, such as a login form and a sign-up form that both have `email`, give each form's errors a bag of their own, so an error from one form doesn't show under the other. Validate with `r.ValidateIn` and the bag's name, then pass the same name to `error` in your view: -->
ログインフォームと登録フォームの両方に `email` がある場合など、同じフィールド名を持つフォームがページに 2 つある場合は、各フォームのエラーに専用のバッグを割り当てます。これにより、一方のフォームのエラーがもう一方のフォームの下に表示されなくなります。`r.ValidateIn` とバッグ名を使って検証し、ビュー内の `error` に同じ名前を渡します。

```go
var form Login
if err := r.ValidateIn("login", &form); err != nil {
	return web.Fail(err)
}
```

```html
{{with error "email" "login"}}<p class="error">{{.}}</p>{{end}}
```

<!-- `r.Validate` puts its errors in the default bag, which `error` and `errors` read when you don't name a bag. -->
`r.Validate` はエラーをデフォルトのバッグに格納します。バッグ名を指定しない場合、`error` と `errors` はこのバッグを読み取ります。

<a name="rules-from-the-request"></a>
<!-- ## Rules from the request -->
## Rules from the request

<!-- Sometimes a field's rules depend on more than the field itself, such as a choice that only some users may pick, or a field whose format depends on another field. For these forms, give the `Rules` method a `*web.Request` parameter. `Validate` calls the method after it binds the input, so `Rules` can read the form's fields, the logged-in user, and [feature flags](feature-flags.md). When `Rules` can't build the rules, such as when a feature check fails, it returns the error, and `Validate` returns that error too. -->
一部のユーザーしか選べない選択肢や、別のフィールドによって形式が決まるフィールドなど、フィールドのルールがそのフィールド自体以外にも依存することがあります。このようなフォームでは、`Rules` メソッドに `*web.Request` パラメーターを追加します。`Validate` は入力をバインドした後にこのメソッドを呼び出すため、`Rules` はフォームのフィールド、ログイン中のユーザー、および [feature flags](feature-flags.md) を読み取れます。機能のチェックに失敗した場合など、`Rules` がルールを構築できない場合はエラーを返し、`Validate` もそのエラーを返します。

<!-- For example, this uptime monitor checks a URL or a host name depending on the monitor's kind, and only users with the `PingMonitors` feature may create ping monitors: -->
たとえば、この稼働監視モニターは、モニターの種類に応じて URL またはホスト名をチェックし、`PingMonitors` 機能を持つユーザーだけが ping モニターを作成できます。

```go
package monitors

import (
	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/features"
	"app/models"
)

type StoreMonitor struct {
	Kind   string `json:"kind"`
	Target string `json:"target"`
}

func (form StoreMonitor) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()
	pings, err := feature.For(user).Active(r, features.PingMonitors)
	if err != nil {
		return nil, err
	}

	kinds := []string{"http"}
	if pings {
		kinds = append(kinds, "ping")
	}

	target := rule.Regex(`^[A-Za-z0-9.-]+$`)
	if form.Kind == "http" {
		target = rule.URL
	}

	return validation.Rules{
		"kind":   {rule.Required, rule.In(kinds...)},
		"target": {rule.Required, target},
	}, nil
}

func Store(r *web.Request) *web.Response {
	var form StoreMonitor
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Create the monitor...

	return web.Back()
}
```

<!-- A form has one `Rules` method, which takes the request or takes nothing. -->
フォームには `Rules` メソッドが 1 つあり、リクエストを受け取るか、何も受け取りません。

<!-- When a rule needs a value the handler already has, such as a team the handler loaded from the URL, give the form an unexported field for the value, and set the field before you call `Validate`. Binding the input leaves unexported fields alone, so `Rules` can read the value you set: -->
ハンドラーが URL から読み込んだチームなど、ハンドラーがすでに持っている値をルールで必要とする場合は、その値を格納する非公開フィールドをフォームに追加し、`Validate` を呼び出す前にそのフィールドを設定します。入力のバインドでは非公開フィールドは変更されないため、`Rules` は設定した値を読み取れます。

```go
package teams

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateTeam struct {
	Name string `json:"name"`
	team models.Team
}

func (form UpdateTeam) Rules() validation.Rules {
	limit := 50
	if form.team.Premium {
		limit = 255
	}

	return validation.Rules{
		"name": {rule.Required, rule.Max(limit)},
	}
}

func Update(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateTeam{team: team}
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Rename the team...

	return web.Back()
}
```

<!-- An `if` in `Rules` works as a conditional rule, so you may use an `if` for any rule that applies only sometimes. You may also build a rule from a value in the request, such as the row that [`Unique`](#ignoring-a-row) should ignore. -->
`Rules` 内の `if` は条件付きルールとして機能するため、特定の場合にのみ適用するルールには `if` を使用できます。また、[`Unique`](#ignoring-a-row) が無視すべき行など、リクエスト内の値からルールを構築することもできます。

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- An update form should check that the user may change the record before it checks the input, so a stranger who submits the form sees a `403` rather than validation errors. Give the form type an `Authorize` method, and `Validate` calls that method first. When `Authorize` returns an error, `Validate` returns the error without validating the input. For example, this form lets only a team's owner rename the team: -->
更新フォームでは、入力を検証する前に、そのユーザーがレコードを変更できるかを確認する必要があります。これにより、無関係な人がフォームを送信した場合には、バリデーションエラーではなく`403`が表示されます。フォームの型に`Authorize`メソッドを定義すると、`Validate`は最初にそのメソッドを呼び出します。`Authorize`がエラーを返すと、`Validate`は入力を検証せずにそのエラーを返します。たとえば、次のフォームでは、チームの所有者だけがチーム名を変更できます:

```go
package teams

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type RenameTeam struct {
	Name string `json:"name"`
}

func (RenameTeam) Authorize(r *web.Request) error {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return err
	}

	user := r.User[models.User]()
	if user == nil || user.ID != team.OwnerID {
		return auth.Deny("Only the team's owner can rename it.")
	}

	return nil
}

func (RenameTeam) Rules() validation.Rules {
	return validation.Rules{"name": {rule.Required, rule.Max(255)}}
}
```

<!-- Laravel has functions for the two most common checks, which you may return from `Authorize`. For example, any logged-in user may comment on a post. `auth.Authenticated(r)` lets any logged-in user submit the form. It sends a guest to the login page, or gives a `401` to a request that expects JSON: -->
Laravelには、最も一般的な2つのチェックを行う関数があり、その結果を`Authorize`から返すことができます。たとえば、ログイン済みのユーザーなら誰でも投稿にコメントできるものとします。`auth.Authenticated(r)`は、ログイン済みのユーザーなら誰でもフォームを送信できるようにします。ゲストはログインページに移動させ、JSONを期待するリクエストには`401`を返します:

```go
func (StoreComment) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}
```

<!-- To check one of your policy's abilities instead, such as whether the user may update a post, return `auth.Authorize(r, ability)`. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
代わりに、ユーザーが投稿を更新できるかどうかなど、ポリシーの能力のいずれかを確認するには、`auth.Authorize(r, ability)`を返します。詳しくは、認可ガイドの[authorizing a form](authorization.md#authorizing-a-form)のセクションを参照してください。

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Sometimes your handler finds a problem after validation passes, such as a booking whose arrival date is already in the past. To reject the input from your handler, return `web.Invalid` with the field and its message. Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors: -->
バリデーションに通った後で、到着日がすでに過去になっている予約などの問題がハンドラーで見つかることがあります。ハンドラーから入力を拒否するには、フィールドとそのメッセージを指定して`web.Invalid`を返します。Laravelは、ブラウザーをエラーとユーザーの入力とともにフォームへリダイレクトし、APIクライアントにはエラーの一覧を含む`422`のJSONレスポンスを返します:

```go
package bookings

import (
	"time"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreBooking struct {
	StartsOn string `json:"starts_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.DateFormat(time.DateOnly)},
	}
}

func Store(r *web.Request) *web.Response {
	var form StoreBooking
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	startsOn, _ := time.ParseInLocation(time.DateOnly, form.StartsOn, time.Local)
	if startsOn.Before(date.Today(r)) {
		return web.Invalid("starts_on", "The arrival date can't be in the past.")
	}

	// Store the booking...

	return web.RedirectRoute("bookings.index")
}
```

<!-- To reject a nested field, name the field by its path, such as `items.0.quantity`. If you need to reject several fields at once, or to put the errors in a form's bag on a page with [several forms](#pages-with-several-forms), fail with a `web.InputError` of your own: -->
ネストされたフィールドを拒否するには、`items.0.quantity`のようにパスでフィールドを指定します。複数のフィールドを一度に拒否する必要がある場合や、[several forms](#pages-with-several-forms)があるページでフォームのバッグにエラーを格納する必要がある場合は、独自の`web.InputError`を使って失敗を返します:

```go
return web.Fail(&web.InputError{
	Bag: "booking",
	Fields: validation.Errors{
		{Field: "starts_on", Messages: []string{"The arrival date can't be in the past."}},
		{Field: "guests", Messages: []string{"Only 4 guests fit in this room."}},
	},
})
```

<a name="responding-to-invalid-input-yourself"></a>
<!-- ### Responding to invalid input yourself -->
### Responding to invalid input yourself

<!-- Most handlers pass a validation error to `web.Fail`. If you'd like to decide what happens when validation fails, look for a `*web.InputError` with `errors.AsType`. For example, a coupon form in a page's sidebar might send the shopper to the cart rather than back to the previous page. This handler flashes the errors and the input, then redirects to `/cart`: -->
ほとんどのハンドラーは、バリデーションエラーを`web.Fail`に渡します。バリデーションが失敗したときの動作を自分で決めたい場合は、`errors.AsType`を使って`*web.InputError`を探します。たとえば、ページのサイドバーにあるクーポンフォームでは、買い物客を前のページに戻すのではなく、カートに移動させる場合があります。このハンドラーは、エラーと入力をフラッシュデータとして保存してから、`/cart`にリダイレクトします:

```go
var form ApplyCoupon
err := r.Validate(&form)

if invalid, ok := errors.AsType[*web.InputError](err); ok {
	r.Session().FlashErrors(invalid.Bag, invalid.Fields)

	return web.Redirect("/cart").WithInput(r.All())
}
if err != nil {
	return web.Fail(err)
}
```

<!-- Any other error means validation couldn't finish, such as a database outage during a [`Unique` rule](#database-records). Pass that error to `web.Fail`, so Laravel reports it. -->
それ以外のエラーは、[`Unique` rule](#database-records)の実行中にデータベースが停止するなど、バリデーションを完了できなかったことを意味します。そのエラーを`web.Fail`に渡すと、Laravelが報告します。

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
一覧ページでは、`/issues?priority=high&assignee=7`のようにクエリ文字列からフィルターを読み取ることがよくあります。ユーザーはこれらのURLをブックマークしたり共有したりするため、フィルターにすでに無効になった値が渡されることがあります。ブックマークから開いたユーザーにとって、前のページへのリダイレクトは役に立ちません。エラーを表示するフォームのある前のページが存在しないためです。無効なフィルターを取り除いて一覧を表示するほうが適切です。

<!-- To drop the bad filters, call `r.ValidateLenient` instead of `r.Validate`. `ValidateLenient` binds every field that passes. It leaves each field that fails its rules or doesn't fit its type at its zero value, such as an unknown priority or `assignee=abc` for an `int64`: -->
不正なフィルターを除外するには、`r.Validate` の代わりに `r.ValidateLenient` を呼び出します。`ValidateLenient` は、検証に合格したすべてのフィールドをバインドします。不明な優先度や、`int64` に対する `assignee=abc` など、ルールに違反するか型に適合しないフィールドは、それぞれのゼロ値のままにします:

```go
package issues

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type IssueFilters struct {
	Priority string                       `json:"priority"`
	Assignee int64                        `json:"assignee"`
	Search   validation.Sometimes[string] `json:"q,omitzero"`
	Labels   []int64                      `json:"labels"`
}

func (IssueFilters) Rules() validation.Rules {
	return validation.Rules{
		"priority": {rule.In("low", "high")},
		"q":        {rule.Max(100)},
	}
}

func Index(r *web.Request) *web.Response {
	var filters IssueFilters
	if err := r.ValidateLenient(&filters); err != nil {
		return web.Fail(err)
	}

	// Query the issues that match the filters...

	return inertia.Render("Issues/Index", inertia.Props{"filters": filters})
}
```

<!-- `/issues?priority=bogus&assignee=7` reaches the rest of the handler with `Priority` empty and `Assignee` set to `7`. A field fails as a whole, so `labels[]=1&labels[]=urgent` leaves `Labels` empty. `ValidateLenient` returns an error only when validation couldn't run, such as a [`Unique` rule](#database-records) whose query failed. -->
`/issues?priority=bogus&assignee=7` は、`Priority` が空で、`Assignee` が `7` に設定された状態で、ハンドラーの残りの処理に進みます。フィールドは全体として検証に失敗するため、`labels[]=1&labels[]=urgent` では `Labels` が空のままになります。`ValidateLenient` がエラーを返すのは、クエリが失敗した [`Unique` rule](#database-records) など、検証を実行できなかった場合のみです。

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The rules are in the `github.com/laravel/go-framework/validation/rule` package. You call a rule that takes settings as a function, such as `rule.Max(255)`, and use a rule without settings as a value, such as `rule.Required`: -->
ルールは `github.com/laravel/go-framework/validation/rule` パッケージにあります。設定を受け取るルールは `rule.Max(255)` のように関数として呼び出し、設定のないルールは `rule.Required` のように値として使用します:

```go
"title": {rule.Required, rule.Max(255)},
```

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

<!-- Most rules skip a field that's missing or empty. These rules check whether the field is there at all, so Laravel runs them even when the field is missing or empty: -->
ほとんどのルールは、存在しないフィールドや空のフィールドをスキップします。以下のルールはフィールド自体が存在するかどうかを確認するため、Laravel はフィールドが存在しない場合や空の場合でもこれらを実行します:

<!--
| Rule | Passes |
| --- | --- |
| `Required` | Present and not empty. `0` and `false` pass |
| `Filled` | Not empty, if it's present |
| `Present` | Present, even if empty |
| `Missing` | Absent. Even a `null` fails |
| `Prohibited` | Absent or empty |
| `Accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"`, as a checked box sends |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |
-->
| ルール | 合格条件 |
| --- | --- |
| `Required` | 存在し、空でないこと。`0` と `false` は合格 |
| `Filled` | 存在する場合、空でない |
| `Present` | 空であっても存在する |
| `Missing` | 存在しない。`null` であっても失敗する |
| `Prohibited` | 存在しないか空である |
| `Accepted` | チェック済みのチェックボックスが送信するような、`"yes"`、`"on"`、`"1"`、`1`、`true`、または`"true"` |
| `Declined` | `"no"`、`"off"`、`"0"`、`0`、`false`、または`"false"` |

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

<!--
| Rule | Passes |
| --- | --- |
| `In("draft", "published")` | One of the choices. A list passes when every item is one |
| `NotIn("admin", "root")` | None of the choices |
| `Confirmed` | The same as the `<name>_confirmation` field, such as `password_confirmation` |
| `Same("email")` | The same as another field |
| `Different("username")` | Different from another field |
| `Alpha` | Letters only |
| `AlphaNum` | Letters and numbers |
| `AlphaDash` | Letters, numbers, dashes, and underscores |
| `ASCII` | ASCII characters only |
| `Lowercase`, `Uppercase` | Text that is already lowercase, or uppercase |
| `StartsWith("+1", "+44")`, `EndsWith(".jpg")` | Starts or ends with one of the given strings |
| `DoesntStartWith("_")`, `DoesntEndWith(".exe")` | Starts or ends with none of the given strings |
| `Digits(4)`, `DigitsBetween(4, 6)` | Exactly 4 digits, or 4 to 6 |
| `MinDigits(4)`, `MaxDigits(6)` | At least 4 digits, or at most 6 |
| `String` | Text, for a field of type `any` |
-->
| ルール | 合格条件 |
| --- | --- |
| `In("draft", "published")` | 選択肢のいずれかである。リストの場合、すべての項目が選択肢のいずれかであれば合格 |
| `NotIn("admin", "root")` | どの選択肢にも一致しない |
| `Confirmed` | `<name>_confirmation` フィールドと同じ値（例：`password_confirmation`） |
| `Same("email")` | 別のフィールドと同じである |
| `Different("username")` | 別のフィールドと異なる |
| `Alpha` | 文字のみ |
| `AlphaNum` | 文字と数字 |
| `AlphaDash` | 文字、数字、ダッシュ、アンダースコア |
| `ASCII` | ASCII文字のみ |
| `Lowercase`, `Uppercase` | すでに小文字、または大文字になっているテキスト |
| `StartsWith("+1", "+44")`, `EndsWith(".jpg")` | 指定された文字列のいずれかで始まる、または終わる |
| `DoesntStartWith("_")`, `DoesntEndWith(".exe")` | 指定された文字列のいずれでも始まらない、または終わらない |
| `Digits(4)`, `DigitsBetween(4, 6)` | ちょうど4桁、または4桁から6桁 |
| `MinDigits(4)`, `MaxDigits(6)` | 4 桁以上、または 6 桁以下 |
| `String` | `any` 型のフィールドのテキスト |

<!-- `In` and `NotIn` also take the constants of an enum type, such as `rule.In(StatusDraft, StatusPublished)`. The rules compare each constant as a request would send it, so an `int` enum without a `MarshalText` method accepts `0` and `1`. If your choices are in a `[]string`, spread the slice into `In`, as in `rule.In(kinds...)`. -->
`In` と `NotIn` は、`rule.In(StatusDraft, StatusPublished)` のような列挙型の定数も受け取ります。これらのルールは、各定数をリクエストで送信される形式で比較するため、`MarshalText` メソッドを持たない `int` の列挙型は `0` と `1` を受け付けます。選択肢が `[]string` に格納されている場合は、`rule.In(kinds...)` のようにスライスを展開して `In` に渡します。

<a name="sizes-and-numbers"></a>
<!-- ### Sizes and numbers -->
### Sizes and numbers

<!-- Size rules measure a field by its Go type: characters for a `string`, the value for a number, items for a slice or map, and kilobytes for an upload. So `rule.Max(255)` on a title allows 255 characters, and on an `int` it allows up to 255: -->
サイズのルールは、フィールドの Go の型に応じて測定します。`string` では文字数、数値では値、スライスやマップでは要素数、アップロードではキロバイト数を使用します。したがって、タイトルに `rule.Max(255)` を適用すると 255 文字が許容され、`int` に適用すると最大 255 まで許容されます:

<!--
| Rule | Passes |
| --- | --- |
| `Min(1)`, `Max(100)` | A size of at least 1, or at most 100 |
| `Between(1, 99)` | A size from 1 to 99, inclusive |
| `Size(2)` | A size of exactly 2 |
| `GT("minimum")`, `GTE("minimum")` | Greater than another field, or greater than or equal |
| `LT("price")`, `LTE("price")` | Less than another field, or less than or equal |
| `Decimal(2)` | A number with exactly 2 decimal places |
| `DecimalBetween(2, 4)` | A number with 2 to 4 decimal places |
| `MultipleOf(5)` | A multiple of 5 |
| `Numeric`, `Integer`, `Boolean` | A number, a whole number, or a boolean, for a field of type `any` or `string` |
| `List` | A list whose keys run 0, 1, 2, and so on |
| `Distinct` | A list item that no other item repeats, as in `"tags.*": {rule.Distinct}` |
| `Contains("editor")` | A list that includes every one of the given items. Items compare exactly, so `Contains("1")` doesn't pass the JSON number `1` |
| `DoesntContain("admin")` | A list that includes none of the given items |
| `AllowedKeys("theme", "locale")` | A map or object whose keys are all among these |
| `RequiredKeys("theme")` | A map or object that has every one of these keys |
-->
| ルール | 合格条件 |
| --- | --- |
| `Min(1)`, `Max(100)` | サイズが 1 以上、または 100 以下 |
| `Between(1, 99)` | 1 以上 99 以下のサイズ |
| `Size(2)` | サイズがちょうど 2 |
| `GT("minimum")`, `GTE("minimum")` | 別のフィールドより大きい、または別のフィールド以上 |
| `LT("price")`, `LTE("price")` | 別のフィールドより小さい、または以下 |
| `Decimal(2)` | 小数点以下の桁数がちょうど 2 桁の数値 |
| `DecimalBetween(2, 4)` | 小数点以下の桁数が2から4の数値 |
| `MultipleOf(5)` | 5 の倍数 |
| `Numeric`, `Integer`, `Boolean` | 型が `any` または `string` のフィールドで、数値、整数、または真偽値であること |
| `List` | キーが 0、1、2、… と続くリスト |
| `Distinct` | `"tags.*": {rule.Distinct}` のように、他の項目と重複しないリスト項目 |
| `Contains("editor")` | 指定されたすべての項目を含むリスト。項目は厳密に比較されるため、`Contains("1")` は JSON の数値 `1` に対しては検証を通過しません |
| `DoesntContain("admin")` | 指定された項目を一つも含まないリスト |
| `AllowedKeys("theme", "locale")` | すべてのキーが指定されたキーのいずれかであるマップまたはオブジェクト |
| `RequiredKeys("theme")` | これらのキーをすべて持つマップまたはオブジェクト |

<!-- For example, a user's preferences might arrive as a map of settings. You don't want to store keys your application doesn't know about, and every user needs a theme. `AllowedKeys` rejects keys you don't expect, and `RequiredKeys` requires some keys to exist: -->
たとえば、ユーザーの設定が設定項目のマップとして送信される場合があります。アプリケーションが認識しないキーは保存したくありませんし、すべてのユーザーにテーマが必要です。`AllowedKeys` は想定していないキーを拒否し、`RequiredKeys` は特定のキーが存在することを必須にします:

```go
type UpdatePreferences struct {
	Preferences map[string]string `json:"preferences"`
}

func (UpdatePreferences) Rules() validation.Rules {
	return validation.Rules{
		"preferences": {
			rule.Required,
			rule.AllowedKeys("theme", "locale"),
			rule.RequiredKeys("theme"),
		},
	}
}
```

<!-- `Decimal` counts the decimal places the user wrote. With `rule.Decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. `MultipleOf` divides exactly, without a float's rounding, so `rule.MultipleOf(0.01)` passes `"19.99"`. For example, this form accepts a price in whole cents that can't be negative, and a quantity sold by the dozen: -->
`Decimal` はユーザーが記述した小数点以下の桁数を数えます。`rule.Decimal(2)` では、`"12.50"` は検証に通りますが、`"12"`、`"12.5"`、`"12.500"` は検証に失敗します。`MultipleOf` は浮動小数点数の丸めを伴わずに正確に除算するため、`rule.MultipleOf(0.01)` は `"19.99"` の検証に通ります。たとえば、このフォームでは、負の値にはできないセント単位の整数で表す価格と、ダース単位で販売する数量を受け付けます:

```go
type StoreProduct struct {
	Price    numeric.Decimal `json:"price"`
	Quantity int             `json:"quantity"`
}

func (StoreProduct) Rules() validation.Rules {
	return validation.Rules{
		"price":    {rule.Required, rule.Decimal(2), rule.Min(0)},
		"quantity": {rule.Required, rule.MultipleOf(12)},
	}
}
```

<!-- For money and other exact amounts, declare the field as a `numeric.Decimal` from `github.com/laravel/go-framework/numeric` rather than a `float64`. A `float64` field receives an approximate value. -->
金額などの正確な値には、フィールドを `float64` ではなく、`github.com/laravel/go-framework/numeric` の `numeric.Decimal` として宣言してください。`float64` フィールドは近似値を受け取ります。

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `AllowedKeys`, and sending only `locale` fails `RequiredKeys`. A custom message for `allowed_keys` may name the keys it rejected with `:unexpected`. -->
`{"preferences": {"theme": "dark"}}` は検証に通ります。`admin` キーがあると `AllowedKeys` の検証に失敗し、`locale` だけを送信すると `RequiredKeys` の検証に失敗します。`allowed_keys` のカスタムメッセージでは、`:unexpected` を使って拒否されたキーの名前を示すことができます。

<a name="dates-and-times"></a>
<!-- ### Dates and times -->
### Dates and times

<!-- When a form asks for a date, such as a booking's arrival and departure, you'll want to check that the text is a real date and that the dates are in the right order. The date rules compare one field with another by the field's name: -->
予約の到着日と出発日など、フォームで日付の入力を求める場合は、テキストが実在する日付を表していることと、日付が正しい順序になっていることを確認したいでしょう。日付ルールは、フィールド名を使ってフィールド同士を比較します:

<!--
| Rule | Passes |
| --- | --- |
| `Date` | A real calendar date, such as `2026-02-28` |
| `DateTime` | A timestamp with seconds and a UTC offset, such as `2026-02-28T09:30:00Z`, which a `time.Time` field reads |
| `DateFormat("02/01/2006")` | Text in exactly one of the layouts, written as for `time.Parse` |
| `Timezone` | A time zone name, such as `America/Chicago` |
| `After("starts_on")`, `AfterOrEqual("starts_on")` | After another field's date or time, or on or after it |
| `Before("ends_on")`, `BeforeOrEqual("ends_on")` | Before another field's date or time, or on or before it |
| `DateEquals("starts_on")` | The same as another field's date or time |
| `AfterToday`, `TodayOrAfter` | A date after today, or today or later |
| `BeforeToday`, `TodayOrBefore` | A date before today, or today or earlier |
-->
| ルール | 合格条件 |
| --- | --- |
| `Date` | `2026-02-28` など、実在する暦上の日付 |
| `DateTime` | `time.Time` フィールドが読み取る、`2026-02-28T09:30:00Z` のような秒と UTC オフセットを含むタイムスタンプ |
| `DateFormat("02/01/2006")` | `time.Parse` と同じ形式で記述されたレイアウトのうち、いずれか1つに完全に一致するテキスト |
| `Timezone` | `America/Chicago` などのタイムゾーン名 |
| `After("starts_on")`, `AfterOrEqual("starts_on")` | 別のフィールドの日付または時刻より後、またはそれと同じか後 |
| `Before("ends_on")`, `BeforeOrEqual("ends_on")` | 別のフィールドの日付または時刻より前、またはそれ以前 |
| `DateEquals("starts_on")` | 別のフィールドの日付または時刻と同じ |
| `AfterToday`, `TodayOrAfter` | 今日より後の日付、または今日以降の日付 |
| `BeforeToday`, `TodayOrBefore` | 今日より前の日付、または今日以前の日付 |

<!-- For example, a guest may book a stay that starts today or later, and ends on or after the day it starts: -->
たとえば、ゲストは今日以降に始まり、開始日以降に終わる滞在を予約できます。

```go
type StoreBooking struct {
	StartsOn string `json:"starts_on"`
	EndsOn   string `json:"ends_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.Date, rule.TodayOrAfter},
		"ends_on":   {rule.Required, rule.Date, rule.AfterOrEqual("starts_on")},
	}
}
```

<!-- Laravel compares dates with today's date in UTC, from the application's clock, so a test may move today with the test client's `TravelTo`. For a user in another part of the world, today may already be tomorrow. -->
Laravel は、アプリケーションの時計から取得した UTC での今日の日付と日付を比較するため、テストではテストクライアントの `TravelTo` を使って今日の日付を変更できます。世界の別の地域にいるユーザーにとっては、今日はすでに明日になっているかもしれません。

<!-- A comparison such as `After` compares two dates, or two timestamps. When both fields hold timestamps, the rule compares the moments they describe, not the clock times as written, so `2026-02-28T09:30:00-05:00` is after `2026-02-28T10:00:00Z`. A field that isn't a date or a timestamp fails with "The ends on field must be a valid date.", and a comparison of a date with a timestamp fails, as does a comparison with a field that's missing. -->
`After` などの比較は、2 つの日付、または 2 つのタイムスタンプを比較します。両方のフィールドにタイムスタンプが格納されている場合、ルールは記載された時計上の時刻ではなく、それらが表す瞬間を比較するため、`2026-02-28T09:30:00-05:00` は `2026-02-28T10:00:00Z` より後になります。日付でもタイムスタンプでもないフィールドは「The ends on field must be a valid date.」というメッセージで検証に失敗します。また、日付とタイムスタンプの比較や、存在しないフィールドとの比較も失敗します。

<!-- A browser's `datetime-local` input sends local time without a UTC offset, such as `2026-02-28T09:30`, which a `time.Time` field can't read. Declare that field as a `string` with `rule.DateFormat("2006-01-02T15:04")`, and parse the text in the handler with `time.ParseInLocation`. -->
ブラウザーの `datetime-local` 入力は、`2026-02-28T09:30` のように UTC オフセットのないローカル時刻を送信するため、`time.Time` フィールドでは読み取れません。そのフィールドを `rule.DateFormat("2006-01-02T15:04")` を指定した `string` として宣言し、ハンドラー内で `time.ParseInLocation` を使ってテキストを解析してください。

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- Many fields hold text in a well-known format, such as a contact's email address or a webhook's URL. These rules check that the text has that format: -->
多くのフィールドには、連絡先のメールアドレスや Webhook の URL など、よく知られた形式のテキストが格納されています。これらのルールは、テキストがその形式になっていることを確認します。

<!--
| Rule | Passes |
| --- | --- |
| `Email` | An email address |
| `URL` | An `http` or `https` URL |
| `URLSchemes("https", "wss")` | A URL with one of the schemes |
| `UUID`, `UUIDVersion(7)` | A UUID in its hyphenated form, or one of version 7 |
| `ULID` | A ULID |
| `IP`, `IPv4`, `IPv6` | An IP address |
| `MACAddress` | A MAC address |
| `HexColor` | A color such as `#1e90ff` |
| `JSON` | JSON text |
| `Base64` | Padded Base64 text |
| `Regex("^[A-Z]{3}$")` | Text that matches the pattern |
| `NotRegex("(?i)admin")` | Text that doesn't match the pattern |
-->
| ルール | 合格条件 |
| --- | --- |
| `Email` | メールアドレス |
| `URL` | `http` または `https` の URL |
| `URLSchemes("https", "wss")` | 指定されたスキームのいずれかを持つURL |
| `UUID`, `UUIDVersion(7)` | ハイフン区切り形式の UUID、またはバージョン 7 の UUID |
| `ULID` | ULID 形式の値 |
| `IP`, `IPv4`, `IPv6` | IPアドレス |
| `MACAddress` | MACアドレス |
| `HexColor` | `#1e90ff` などの色 |
| `JSON` | JSON テキスト |
| `Base64` | パディング付きのBase64テキスト |
| `Regex("^[A-Z]{3}$")` | パターンに一致するテキスト |
| `NotRegex("(?i)admin")` | パターンに一致しないテキスト |

<!-- `Email` accepts one address, with letters from any language in its name and its domain, such as `josé@exämple.com`. It rejects a display name such as `Taylor <taylor@example.com>`, a comment, and a domain in brackets such as `user@[127.0.0.1]`. `URL` requires a scheme and a host, as in `https://example.com`, and rejects text that a browser would have to repair first, such as a space in the path or a port past 65535. -->
`Email` は、`josé@exämple.com` のように、名前とドメインに任意の言語の文字を含む単一のアドレスを受け入れます。`Taylor <taylor@example.com>` のような表示名、コメント、および `user@[127.0.0.1]` のような角括弧で囲まれたドメインは拒否します。`URL` は、`https://example.com` のようにスキームとホストを必須とし、パス内の空白や 65535 を超えるポート番号など、ブラウザが先に修正しなければならないテキストを拒否します。

<!-- `Regex` and `NotRegex` patterns use Go's `regexp` syntax, which has no lookarounds or backreferences. -->
`Regex` と `NotRegex` のパターンは Go の `regexp` 構文を使用します。この構文には先読み・後読みや後方参照はありません。

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- When a form accepts a file, such as a user's avatar, declare the upload as a `*web.Upload` field. The file rules check a file's contents, not the type the browser claims for it, so a renamed executable doesn't pass `Image`: -->
フォームでユーザーのアバターなどのファイルを受け付ける場合は、アップロードを `*web.Upload` フィールドとして宣言します。ファイルルールは、ブラウザが申告する種類ではなく、ファイルの内容を検査するため、名前を変更した実行可能ファイルは `Image` に合格しません:

<!--
| Rule | Passes |
| --- | --- |
| `File` | An uploaded file |
| `Image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `Mimes("pdf", "zip")` | A file in one of these formats, named by extension |
| `MIMETypes("video/*")` | A file of one of these MIME types. `video/*` passes any video |
| `Extensions("csv")` | A file whose name has one of these extensions |
| `Max(2048)` | A file of at most 2,048 kilobytes |
-->
| ルール | 合格条件 |
| --- | --- |
| `File` | アップロードされたファイル |
| `Image` | JPEG、PNG、GIF、BMP、または WebP 形式の画像 |
| `Mimes("pdf", "zip")` | 拡張子で指定されたこれらの形式のいずれかに該当するファイル |
| `MIMETypes("video/*")` | これらの MIME タイプのいずれかに該当するファイル。`video/*` はすべての動画を許可します |
| `Extensions("csv")` | ファイル名がこれらの拡張子のいずれかを持つファイル |
| `Max(2048)` | 2,048 キロバイト以下のファイル |

<!-- For example, this form accepts an image of up to 2 MB as the user's avatar: -->
たとえば、このフォームはユーザーのアバターとして最大 2 MB の画像を受け付けます。

```go
type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (UpdateAvatar) Rules() validation.Rules {
	return validation.Rules{
		"avatar": {rule.Required, rule.Image, rule.Max(2048)},
	}
}
```

<!-- `Extensions` only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. Pair `Extensions` with `Mimes`, which checks the file's contents. -->
`Extensions` は `.csv` のようなファイル名の末尾だけを見るため、`contacts.csv` という名前のファイルが本当に CSV かどうかは判断できません。`Extensions` は、ファイルの内容を検査する `Mimes` と組み合わせてください。

<a name="database-records"></a>
<!-- ### Database records -->
### Database records

<!-- Some fields must match your database. A sign-up form shouldn't accept an email address that's already taken, and a form that picks a team should only accept a team that exists. `Unique` checks that no row of a table already has the submitted value, and `Exists` checks that some row of a table has the submitted value. Pass each rule the table's name, then the column's name: -->
一部のフィールドはデータベースと照合する必要があります。登録フォームではすでに使われているメールアドレスを受け付けるべきではなく、チームを選択するフォームでは存在するチームだけを受け付けるべきです。`Unique` は、送信された値を持つ行がテーブルにまだ存在しないことを確認し、`Exists` は、送信された値を持つ行がテーブルに存在することを確認します。各ルールにはテーブル名、次にカラム名を渡します。

```go
type StoreMember struct {
	Email  string  `json:"email"`
	TeamID int64   `json:"team_id"`
	TagIDs []int64 `json:"tag_ids"`
}

func (StoreMember) Rules() validation.Rules {
	return validation.Rules{
		"email":     {rule.Required, rule.Email, rule.Unique("users", "email")},
		"team_id":   {rule.Required, rule.Exists("teams", "id")},
		"tag_ids":   {rule.Max(20)},
		"tag_ids.*": {rule.Exists("tags", "id")},
	}
}
```

<!-- Both rules query the request's [database](database.md). When they fail, the user sees messages such as "The email has already been taken." and "The selected team id is invalid." To check each ID in a list, give the rule to the list's items, as `tag_ids.*` does in this example. -->
どちらのルールもリクエストの [database](database.md) にクエリを実行します。検証に失敗すると、「The email has already been taken.」や「The selected team id is invalid.」などのメッセージがユーザーに表示されます。リスト内の各 ID を検証するには、この例の `tag_ids.*` のように、リストの各要素にルールを指定します。

<!-- PostgreSQL and SQLite compare text exactly, so `Unique` lets `Taylor@example.com` sign up when `taylor@example.com` already has an account. Lowercase email addresses with `strings.ToLower` before you validate and store them. -->
PostgreSQL と SQLite はテキストを厳密に比較するため、`taylor@example.com` のアカウントがすでに存在していても、`Unique` は `Taylor@example.com` での登録を許可します。メールアドレスは、検証して保存する前に `strings.ToLower` で小文字に変換してください。

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `Unique` rule reports the address as taken. Build the rules from the request, where you know whose row it is, and skip that row with `Ignore`. This handler runs behind the [`auth` middleware](authentication.md), so `r.User` always returns a user: -->
ユーザーがプロフィールを更新する際、現在のメールアドレスはすでに `users` テーブルに存在するため、通常の `Unique` ルールでは、そのアドレスが使用済みと報告されます。誰の行かを特定できるリクエストからルールを構築し、`Ignore` でその行を除外してください。このハンドラーは [`auth` middleware](authentication.md) を経由して実行されるため、`r.User` は常にユーザーを返します。

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateProfile struct {
	Email string `json:"email"`
}

func (UpdateProfile) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("users", "email").Ignore(user.ID)},
	}, nil
}

func Update(r *web.Request) *web.Response {
	var form UpdateProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Save the email address...

	return web.Back()
}
```

<!-- `Ignore` skips the row whose `id` column holds the ID you pass. When a page edits another record, such as a team on `PUT /teams/{team}`, pass the ID from its URL instead, such as `r.PathValue("team")`. -->
`Ignore` は、`id` カラムに渡された ID が格納されている行を除外します。`PUT /teams/{team}` でチームを編集する場合など、ページで別のレコードを編集する際は、代わりに `r.PathValue("team")` のようにその URL から取得した ID を渡してください。

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows of a table should count, such as the categories that haven't been archived. `Where` limits a `Unique` or `Exists` rule to the rows that match a [query's conditions](queries.md). For example, this rule accepts only categories that aren't archived: -->
アーカイブされていないカテゴリーなど、テーブルの一部の行だけを対象にする必要がある場合があります。`Where` は、`Unique` または `Exists` ルールの対象を、[query's conditions](queries.md) に一致する行に限定します。たとえば、このルールはアーカイブされていないカテゴリーだけを受け付けます。

```go
"category_id": {
	rule.Required,
	rule.Exists("categories", "id").Where(func(q *db.Query) *db.Query {
		return q.WhereNull("archived_at")
	}),
},
```

<!-- When the condition needs a value from the request, build the rules from the request. For example, an invitation's email address must be unique within the team in the URL, not across all teams: -->
条件にリクエストの値が必要な場合は、リクエストからルールを組み立てます。たとえば、招待のメールアドレスは、すべてのチームを通じてではなく、URL で指定されたチーム内で一意である必要があります。

```go
package invitations

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreInvitation struct {
	Email string `json:"email"`
}

func (StoreInvitation) Rules(r *web.Request) (validation.Rules, error) {
	team, err := r.PathInt("team")
	if err != nil {
		return nil, err
	}

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("members", "email").Where(func(q *db.Query) *db.Query {
			return q.Where("team_id", "=", team)
		})},
	}, nil
}

// POST /teams/{team}/invitations
func Store(r *web.Request) *web.Response {
	var form StoreInvitation
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Send the invitation...

	return web.Back().With("status", "Invitation sent.")
}
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- Before a user changes their password or email address, you'll want to confirm that the person at the keyboard knows the current password. `auth.CurrentPassword` checks that the field matches the logged-in user's password: -->
ユーザーがパスワードやメールアドレスを変更する前に、操作している本人が現在のパスワードを知っていることを確認したい場合があります。`auth.CurrentPassword` は、フィールドがログイン中のユーザーのパスワードと一致するかを確認します。

```go
type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Rules() validation.Rules {
	return validation.Rules{
		"current_password": {rule.Required, auth.CurrentPassword},
		"password":         {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. It reads the user from the session or a [request guard](authentication.md#authenticating-requests-without-a-session), so it works on routes that run either. -->
パスワードが間違っている場合も、ゲストの場合も、このルールは「The password is incorrect.」というメッセージで失敗します。セッションまたは [request guard](authentication.md#authenticating-requests-without-a-session) からユーザーを読み取るため、どちらを実行するルートでも動作します。

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. For example, a checkout form needs a shipping address only when the customer chooses delivery. These rules make a field required, or prohibited, depending on another field: -->
別のフィールドが特定の値を持つ場合にのみ必要となるフィールドもあります。たとえば、購入手続きフォームでは、顧客が配送を選択した場合にのみ配送先住所が必要です。これらのルールは、別のフィールドに応じて、フィールドを必須または禁止にします。

<!--
| Rule | Passes |
| --- | --- |
| `RequiredIf("delivery", "ship")` | Required when `delivery` is `ship` |
| `RequiredUnless("delivery", "pickup")` | Required unless `delivery` is `pickup` |
| `RequiredWith("phone", "email")` | Required when any of the fields isn't empty |
| `RequiredWithAll("phone", "email")` | Required when none of the fields is empty |
| `RequiredWithout("phone", "email")` | Required when any of the fields is empty |
| `RequiredWithoutAll("phone", "email")` | Required when all of the fields are empty |
| `RequiredIfAccepted("terms")`, `RequiredIfDeclined("terms")` | Required when the field is accepted, or declined |
| `ProhibitedIf("delivery", "pickup")` | Empty when `delivery` is `pickup` |
| `ProhibitedUnless("delivery", "ship")` | Empty unless `delivery` is `ship` |
| `ProhibitedIfAccepted("terms")`, `ProhibitedIfDeclined("terms")` | Empty when the field is accepted, or declined |
| `Prohibits("phone", "email")` | The other fields must be empty when this one isn't |
| `AcceptedIf("delivery", "ship")`, `DeclinedIf("delivery", "ship")` | Accepted, or declined, when `delivery` is `ship` |
-->
| ルール | 合格条件 |
| --- | --- |
| `RequiredIf("delivery", "ship")` | `delivery` が `ship` の場合に必須 |
| `RequiredUnless("delivery", "pickup")` | `delivery` が `pickup` でない限り必須 |
| `RequiredWith("phone", "email")` | いずれかのフィールドが空でない場合に必須 |
| `RequiredWithAll("phone", "email")` | どのフィールドも空でない場合に必須 |
| `RequiredWithout("phone", "email")` | いずれかのフィールドが空の場合に必須 |
| `RequiredWithoutAll("phone", "email")` | すべてのフィールドが空の場合に必須 |
| `RequiredIfAccepted("terms")`, `RequiredIfDeclined("terms")` | フィールドが承認、または拒否されている場合に必須 |
| `ProhibitedIf("delivery", "pickup")` | `delivery` が `pickup` の場合に空である |
| `ProhibitedUnless("delivery", "ship")` | `delivery` が `ship` でない場合は空である |
| `ProhibitedIfAccepted("terms")`, `ProhibitedIfDeclined("terms")` | フィールドが承認または拒否されている場合に空である |
| `Prohibits("phone", "email")` | このフィールドが空でない場合、他のフィールドは空でなければならない |
| `AcceptedIf("delivery", "ship")`, `DeclinedIf("delivery", "ship")` | `delivery` が `ship` の場合に、承諾または拒否されている |

<!-- For example, this form requires an address only when the customer chooses shipping: -->
たとえば、このフォームでは、顧客が配送を選択した場合にのみ住所が必須になります:

```go
"address": {rule.RequiredIf("delivery", "ship")},
```

<!-- Laravel also has `Present` and `Missing` forms of these rules: `PresentIf`, `PresentUnless`, `PresentWith`, `PresentWithAll`, `MissingIf`, `MissingUnless`, `MissingWith`, and `MissingWithAll`. They check whether the request sent the field at all, rather than whether the field is empty. -->
Laravel には、これらのルールの `Present` 形式と `Missing` 形式もあります: `PresentIf`、`PresentUnless`、`PresentWith`、`PresentWithAll`、`MissingIf`、`MissingUnless`、`MissingWith`、`MissingWithAll`。これらは、フィールドが空かどうかではなく、そもそもリクエストでそのフィールドが送信されたかどうかをチェックします。

<!-- For a condition these rules don't cover, add the rule with an `if` in your `Rules` method. To learn more, check out [Rules from the request](#rules-from-the-request). -->
これらのルールで対応できない条件については、`Rules` メソッド内で `if` を使ってルールを追加してください。詳しくは、[Rules from the request](#rules-from-the-request) を参照してください。

<a name="nested-objects-and-lists"></a>
<!-- ## Nested objects and lists -->
## Nested objects and lists

<!-- An order form might send a shipping address as an object and its items as a list. To give rules to the fields inside them, write each rule's key as a path through the input, with a dot between levels. A `*` stands for every item of a list: -->
注文フォームでは、配送先住所をオブジェクトとして、注文商品をリストとして送信することがあります。それらの内部のフィールドにルールを設定するには、各ルールのキーを入力内のパスとして記述し、階層間をドットで区切ります。`*` はリストのすべての要素を表します:

```go
type StoreOrder struct {
	Email   string      `json:"email"`
	Address Address     `json:"address"`
	Items   []OrderItem `json:"items"`
}

type Address struct {
	Street  string `json:"street"`
	Country string `json:"country"`
}

type OrderItem struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func (StoreOrder) Rules() validation.Rules {
	return validation.Rules{
		"email":            {rule.Required, rule.Email},
		"address.street":   {rule.Required},
		"address.country":  {rule.Required, rule.Size(2)},
		"items":            {rule.Required, rule.Min(1)},
		"items.*.sku":      {rule.Required, rule.Distinct},
		"items.*.quantity": {rule.Required, rule.Between(1, 99)},
	}
}
```

<!-- Laravel keys each error by the path the request sent, such as `items.2.quantity`, and the message names the same path: "The items.2.quantity field must be between 1 and 99." To show a friendlier name in the message, give the field a [label](#custom-messages-and-labels). -->
Laravel は、`items.2.quantity` のようなリクエストで送信されたパスを各エラーのキーにし、メッセージにも同じパスを表示します: "The items.2.quantity field must be between 1 and 99." メッセージにわかりやすい名前を表示するには、フィールドに [label](#custom-messages-and-labels) を設定してください。

<!-- When a rule compares an item's field with another field of the same item, use a `*` in the other field's path too. Laravel matches the two `*`s to the same item, so `"items.*.price": {rule.GT("items.*.cost")}` compares each item's price with that item's own cost. -->
ルールである要素のフィールドを同じ要素の別のフィールドと比較する場合は、比較先のフィールドのパスにも `*` を使ってください。Laravel は 2 つの `*` を同じ要素に対応付けるため、`"items.*.price": {rule.GT("items.*.cost")}` は各要素の価格をその要素自身の原価と比較します。

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- By default, a message names a field by its path in lowercase words, so `last_name` and `lastName` both read "last name". Sometimes you'll want a clearer name, such as "post body" for `body`, or a message in your application's own voice. To name fields yourself, give the struct a `Labels` method. To replace a rule's message, give the struct a `Messages` method: -->
デフォルトでは、メッセージ内のフィールド名には、そのパスを小文字の単語にしたものが使われるため、`last_name` と `lastName` はどちらも "last name" と表示されます。`body` に対する「投稿本文」のような、よりわかりやすい名前や、アプリケーション独自の語り口のメッセージを使いたい場合もあるでしょう。フィールド名を自分で指定するには、構造体に `Labels` メソッドを定義してください。ルールのメッセージを置き換えるには、構造体に `Messages` メソッドを定義してください:

```go
func (StorePost) Labels() validation.Labels {
	return validation.Labels{"body": "post body"}
}

func (StorePost) Messages() validation.Messages {
	return validation.Messages{
		"title.required":  "Every post needs a title.",
		"tags.*.distinct": "Tag #:position is listed twice.",
	}
}
```

<!-- A message key is the field's path and the rule's name in snake case, such as `max` for `rule.Max` and `required_if` for `rule.RequiredIf`. A rule's name alone, such as `required`, replaces its message for every field. Messages may use these placeholders: -->
メッセージのキーは、フィールドのパスとスネークケースのルール名を組み合わせたもので、たとえば `rule.Max` には `max`、`rule.RequiredIf` には `required_if` を使います。`required` のようにルール名だけを指定すると、すべてのフィールドでそのルールのメッセージが置き換えられます。メッセージでは、次のプレースホルダーを使用できます:

<!--
| Placeholder | Replaced with |
| --- | --- |
| `:attribute` | The field's label. `:Attribute` and `:ATTRIBUTE` capitalize it |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | The rule's limit |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:format` | The layout of `DateFormat` |
| `:values` | The values a rule compares with |
| `:index`, `:position` | The index, from 0, or position, from 1, of the item that the key's first `*` stands for |
-->
| プレースホルダー | 置換後の内容 |
| --- | --- |
| `:attribute` | フィールドのラベル。`:Attribute` と `:ATTRIBUTE` はその先頭文字を大文字にします |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | ルールの制限値 |
| `:other`, `:date` | ルールが比較対象とするフィールドのラベル |
| `:format` | `DateFormat`のレイアウト |
| `:values` | ルールが比較対象とする値 |
| `:index`, `:position` | キーの最初の `*` が表す項目の、0 から始まるインデックス、または 1 から始まる位置 |

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When none of the built-in rules fits, you may write your own. A rule is any type with a `Validate(ctx context.Context, field validation.Field) error` method. Return `nil` when the field passes, and `field.Fail` with a message when the field fails. Any other error, such as a failed query, means the rule couldn't decide, so validation stops and the request gets a `500`. -->
組み込みルールのどれも適さない場合は、独自のルールを作成できます。ルールは、`Validate(ctx context.Context, field validation.Field) error` メソッドを持つ任意の型です。フィールドが検証に合格した場合は `nil` を返し、不合格の場合はメッセージを指定して `field.Fail` を返します。クエリの失敗など、それ以外のエラーはルールが判定できなかったことを意味するため、検証が停止し、リクエストには `500` が返されます。

<!-- For example, this rule passes a coupon code that exists and hasn't expired: -->
たとえば、次のルールは、存在し、かつ有効期限が切れていないクーポンコードを合格とします。

```go
package rules

import (
	"context"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
)

type ValidCoupon struct{}

func (ValidCoupon) Validate(ctx context.Context, field validation.Field) error {
	exists, err := db.Table("coupons").
		Where("code", "=", field.String()).
		Where("expires_at", ">", date.Now(ctx)).
		Exists(ctx)
	if err != nil {
		return err
	}
	if !exists {
		return field.Fail("The :attribute isn't a valid coupon.")
	}

	return nil
}
```

<!-- `ctx` is the request's context, so `db.Table` queries the request's database, inside the request's transaction when it has one. Add your rule to a form's rules as you would a built-in rule: -->
`ctx` はリクエストのコンテキストなので、`db.Table` はリクエストのデータベースにクエリを実行し、リクエストにトランザクションがある場合はその中で実行します。組み込みルールと同じように、独自のルールをフォームのルールに追加します。

```go
"coupon": {rule.Required, rules.ValidCoupon{}},
```

<!-- For a check that only one form needs, you may write the check inline instead. `rule.Func` turns a function into a rule: -->
1 つのフォームだけで必要なチェックは、代わりにインラインで記述できます。`rule.Func` は関数をルールに変換します。

```go
"username": {rule.Func(func(ctx context.Context, field validation.Field) error {
	if field.String() == "admin" {
		return field.Fail("The :attribute is reserved.")
	}

	return nil
})},
```

<!-- Like the built-in rules, a custom rule doesn't run on a field that's missing or empty. To check missing and empty fields too, give the rule an `Implicit() bool` method that returns `true`. -->
組み込みルールと同様に、カスタムルールは存在しないフィールドや空のフィールドには実行されません。存在しないフィールドや空のフィールドもチェックするには、`true` を返す `Implicit() bool` メソッドをルールに追加します。

<!-- A number from an HTML form arrives as text, so read the field's value with `field.String`, `field.Number`, or `field.File` rather than by its Go type. To read another field of the same form, such as a start date, call `field.Other("starts_on")`. -->
HTML フォームから送られる数値はテキストとして届くため、フィールドの値は Go の型に基づいて読み取るのではなく、`field.String`、`field.Number`、または `field.File` で読み取ります。開始日など、同じフォームの別のフィールドを読み取るには、`field.Other("starts_on")` を呼び出します。

<!-- If you'd like forms to be able to replace your rule's message, return a `*validation.Failure` with the rule's name in `Rule`. A form's `Messages` method then finds the message by that name, as it does for a built-in rule, such as `"coupon.coupon"` or `"coupon"`. `Replace` fills in placeholders of your own: -->
フォーム側でルールのメッセージを置き換えられるようにするには、`Rule` にルール名を設定した `*validation.Failure` を返します。すると、フォームの `Messages` メソッドは、組み込みルールの場合と同様に、`"coupon.coupon"` や `"coupon"` などの名前でメッセージを検索します。`Replace` は独自のプレースホルダーに値を埋め込みます。

```go
return &validation.Failure{
	Rule:    "coupon",
	Message: "The :attribute must start with :prefix.",
	Replace: map[string]string{"prefix": "SAVE"},
}
```

<a name="validating-data-without-a-request"></a>
<!-- ### Validating data without a request -->
### Validating data without a request

<!-- Sometimes you'll need to check input that didn't come from a request, such as each row of a CSV file that a console command imports. Build a `validation.Validator` with the rules, and pass it the data. Set `Type` to the struct the data binds to, so Laravel checks the rules' keys against the struct's fields. `Unique` and `Exists` query the database that `ctx` carries: -->
コンソールコマンドでインポートする CSV ファイルの各行など、リクエスト以外からの入力をチェックする必要がある場合もあります。ルールを指定して `validation.Validator` を作成し、データを渡します。Laravel がルールのキーを構造体のフィールドと照合できるように、`Type` にはデータのバインド先となる構造体を設定します。`Unique` と `Exists` は、`ctx` が保持するデータベースにクエリを実行します。

```go
package imports

import (
	"context"
	"reflect"

	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
)

type ImportedUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (ImportedUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(255)},
		"email": {rule.Required, rule.Email, rule.Unique("users", "email")},
	}
}

func checkRow(ctx context.Context, row []string) (validation.Errors, error) {
	validator := validation.Validator{Rules: ImportedUser{}.Rules()}

	return validator.Validate(ctx, validation.Input{
		Data: map[string]any{"name": row[0], "email": row[1]},
		Type: reflect.TypeFor[ImportedUser](),
	})
}
```

<!-- `Validate` returns the fields that failed, in the order the struct declares them, and an empty list when the row passes. Each `validation.FieldError` holds a field's path and messages. `Validate` doesn't fill the struct, so build the struct from the data once the row passes. -->
`Validate` は、検証に失敗したフィールドを構造体で宣言された順序で返し、行が検証に合格した場合は空のリストを返します。各 `validation.FieldError` は、フィールドのパスとメッセージを保持します。`Validate` は構造体に値を設定しないため、行が検証に合格したら、そのデータから構造体を作成してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test a form, you'll want to check which fields failed rather than match the page's HTML. The test response has assertions for validation: -->
フォームをテストする際は、ページの HTML と照合するよりも、どのフィールドが検証に失敗したかを確認するとよいでしょう。テストレスポンスには、検証用のアサーションが用意されています。

<!--
- `AssertInvalid` checks that validation failed for each of the fields you name, whether the response is a `422` or a redirect back to a form.
- `AssertInvalidMessage` checks that one of a field's messages contains the text you pass.
- `AssertValid` checks that validation passed for each of the fields you name.
-->
- `AssertInvalid` は、レスポンスが `422` であるか、フォームへのリダイレクトであるかにかかわらず、指定した各フィールドの検証が失敗したことを確認します。
- `AssertInvalidMessage` は、フィールドのメッセージのいずれかに、渡したテキストが含まれていることを確認します。
- `AssertValid` は、指定した各フィールドの検証が成功したことを確認します。

<!-- For example, this test checks that a post without a title fails, both from a browser form and from an API client: -->
たとえば、このテストでは、ブラウザーのフォームと API クライアントのどちらからでも、タイトルのない投稿が失敗することを確認します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPostsNeedATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"body": {"A post about Go."}}).
		AssertInvalid("title").
		AssertInvalidMessage("title", "is required").
		AssertValid("body")

	client.PostJSON("/posts", map[string]any{"title": ""}).
		AssertStatus(422).
		AssertJSONPath("errors.title", []string{"The title field is required."})
}
```

<!-- `AssertInvalid`, `AssertInvalidMessage`, and `AssertValid` read only the default bag. For a form that puts its errors in a [named bag](#pages-with-several-forms), use `AssertInvalidIn`, `AssertInvalidMessageIn`, and `AssertValidIn` with the bag's name: -->
`AssertInvalid`、`AssertInvalidMessage`、`AssertValid` は、デフォルトのバッグのみを読み取ります。エラーを [named bag](#pages-with-several-forms) に格納するフォームでは、バッグ名を指定して `AssertInvalidIn`、`AssertInvalidMessageIn`、`AssertValidIn` を使用してください。

```go
client.Post("/login", url.Values{"email": {""}}).
	AssertInvalidIn("login", "email")
```
