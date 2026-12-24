<!-- # Validation -->
# Validation

- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Handling the request](#handling-the-request)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Transforming input fields](#transforming-input-fields)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
- [Live validation with Precognition](#precognition)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding rules in the handler](#adding-rules-in-the-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Database records](#database-records)
    - [Passwords](#passwords)
    - [Current password](#current-password)
    - [Files](#files)
- [Conditional rules](#conditional-rules)
- [Nested objects](#nested-objects)
- [Validating lists](#validating-lists)
    - [Contains and distinct](#contains-and-distinct)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Querying the database](#querying-the-database)
- [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Validation lets you check the input your application receives before you use it. For example, a sign-up form should arrive with an email address, and an API client shouldn't be able to order `-3` of a product. With Laravel, you describe the input you expect as a Go struct and give its fields rules. Your handler fills the struct from the request in one call, and only carries on once the input passes every rule. If it doesn't, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. -->
バリデーションは、アプリケーションが受け取った入力を使用する前に確認する処理です。たとえば、登録フォームにはメールアドレスが必要で、APIクライアントが商品を `-3` 個注文できてはいけません。Laravelでは、想定する入力をGoの構造体で定義し、フィールドにルールを指定します。ハンドラは1回の呼び出しでリクエストから構造体を埋め、入力がすべてのルールを満たした場合だけ処理を続けます。満たさない場合、Laravelはユーザーをフォームにリダイレクトして修正箇所を表示します。APIクライアントには、エラーの一覧を含むJSONレスポンスを返します。

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write rules of your own. To see how the pieces fit together, let's look at a complete example of validating a form. -->
Laravelにはテキスト、数値、日付、メールアドレスなどの形式、ファイル、データベースレコード用のルールがあり、独自のルールも書けます。各要素の関係を理解するため、フォームのバリデーションの完全な例を見てみましょう。

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. In `routes/web.go`, one route shows the form for a new post, and another stores the post once the user submits the form: -->
たとえば、ユーザーがブログ記事を書くアプリケーションを考えます。`routes/web.go` では、1つのルートが新規記事のフォームを表示し、もう1つのルートがフォームの送信後に記事を保存します。

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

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

<!-- Next, in the package that holds your post handlers, describe the form's input as a struct with `json` tags, as you would for [`r.Bind`](requests.md#retrieving-input). Then give the struct a `Rules` method that attaches rules to its fields with `validation.For` and `rule.Field`: -->
次に、記事のハンドラがあるパッケージで、[`r.Bind`](requests.md#retrieving-input) を使うときと同様に `json` タグ付きの構造体でフォームの入力を定義します。その構造体に `Rules` メソッドを追加し、`validation.For` と `rule.Field` でフィールドにルールを関連付けます。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255), model.Unique[models.Post]()),
		rule.Field(&f.Body, rule.Required),
	)
}
```

<!-- Laravel checks each field's rules in the order you write them, and matches each field pointer to its `json` tag name when reading input and reporting errors. Because each field is referenced by its struct pointer (`&f.Title`), misspelled field names fail to compile. To learn more about the rules you may use, check out the [available rules](#rules). -->
Laravelは記述した順に各フィールドのルールを確認し、入力の読み取りやエラーの報告時に各フィールドのポインタをその `json` タグ名と対応付けます。各フィールドは構造体のポインタ（`&f.Title`）で参照するため、フィールド名を誤記するとコンパイルに失敗します。使用できるルールについては、[available rules](#rules) を参照してください。

<!-- You don't need a rule for a field's Go type, because Laravel checks the type for you. A `string` field accepts only text, and an `int` field accepts only whole numbers. For example, `age=abc` fails with "The age field must be an integer.", and the field's other rules don't run. -->
Laravelが型を確認するため、フィールドのGoの型を確認するルールは不要です。`string` フィールドはテキストだけを、`int` フィールドは整数だけを受け付けます。たとえば、`age=abc` は "The age field must be an integer."というエラーで失敗し、そのフィールドのほかのルールは実行されません。

<a name="handling-the-request"></a>
<!-- ### Handling the request -->
### Handling the request

<!-- Now call `r.Validate` with the struct's type in your `Store` handler. `Validate` fills the struct from the request and checks the input against the rules. If the input fails, `Validate` returns an error that you pass to `web.Fail` as it is: -->
次に、`Store` ハンドラで構造体の型を指定して `r.Validate` を呼び出します。`Validate` はリクエストから構造体を埋め、ルールに照らして入力を確認します。入力が失敗すると `Validate` がエラーを返すので、そのまま `web.Fail` に渡します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", &post)
}
```

<!-- The rest of your `Store` handler only runs when the input fits the struct and passes every rule. If it doesn't, `web.Fail` sends the user back to the form with the errors, and your handler never creates the post. -->
入力が構造体に適合し、すべてのルールを満たした場合だけ、`Store` ハンドラの残りの処理が実行されます。そうでなければ、`web.Fail` がエラーとともにユーザーをフォームに戻し、ハンドラは記事を作成しません。

<!-- Copy each field you allow into the model yourself, as this handler does with `Title` and `Body`. The struct literal you write lists the only columns a request may set, so a user can't add `is_admin=1` to the form and change a column you never showed them. Don't validate input into the model struct itself, because then the request may set every field of the model. To learn more, check out the models guide's section on [taking values from a form](models.md#taking-values-from-a-form). -->
このハンドラの `Title` と `Body` のように、許可するフィールドを自分でモデルにコピーしてください。記述した構造体リテラルには、リクエストで設定できるカラムだけを列挙するため、ユーザーがフォームに `is_admin=1` を追加して、提示されていないカラムを変更することはできません。モデルの構造体へ直接入力してバリデーションすると、リクエストがモデルのすべてのフィールドを設定できるので、避けてください。詳しくは、モデルガイドの [taking values from a form](models.md#taking-values-from-a-form) を参照してください。

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty (like a post's excerpt), leave out `rule.Required`. Laravel's default `TrimStrings` and `ConvertEmptyStrings` [middleware](middleware.md#laravels-default-middleware) turn an empty text input into `null` before validation runs. If the user does fill in the field, the field's other rules still check the value: -->
ユーザーがフィールドを空のままにできる場合（投稿の抜粋など）は、`rule.Required` を省略します。Laravel のデフォルトの `TrimStrings` と `ConvertEmptyStrings` の [middleware](middleware.md#laravels-default-middleware) は、バリデーションの実行前に空のテキスト入力を `null` に変換します。ユーザーがフィールドに入力した場合は、そのフィールドの他のルールで値が引き続きチェックされます。

```go
type StorePost struct {
	Title   string  `json:"title"`
	Excerpt *string `json:"excerpt"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Excerpt, rule.Max(500)),
	)
}
```

<!-- Ordinary rules like `Max` and `Date` skip a field that's missing, blank, or `null`. Add `rule.Required` when an empty value should fail. If your handler needs to tell a field the user left empty from an empty string, declare the field as a pointer, as `Excerpt` is. The pointer is `nil` when the user left the field empty. -->
`Max` や `Date` などの通常のルールは、フィールドが存在しない場合、空白の場合、または `null` の場合、そのフィールドをスキップします。空の値を不合格にするには、`rule.Required` を追加します。ハンドラーで、ユーザーが空のままにしたフィールドと空文字列を区別する必要がある場合は、`Excerpt` のようにフィールドをポインターとして宣言します。ユーザーがフィールドを空のままにした場合、ポインターは `nil` になります。

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- A pointer can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field typically means "keep the current value", and `null` means "clear it". -->
ポインタでは、リクエストが省略したフィールドと、空で送信したフィールドを区別できません。HTMLフォームはすべてのフィールドを送るため、通常は問題ありません。JSONの `PATCH` リクエストや変更分だけを送信するInertiaフォームは、ユーザーが触れていないフィールドを省略します。その場合、欠落したフィールドは通常「現在の値を維持」、`null` は「値を消去」を意味します。

<!-- Declare those fields as `validation.Sometimes[T]`. When the request leaves a field out, its `Present` is `false`, and validation skips all of its rules, `rule.Required` included. When the request sends the field, `Present` is `true`, `Value` holds what it sent, and its rules run as usual: -->
これらのフィールドは `validation.Sometimes[T]` として宣言します。リクエストがフィールドを省略すると、`Present` が `false` になり、`rule.Required` を含むすべてのルールをスキップします。リクエストがフィールドを送信すると、`Present` が `true` になり、`Value` に送信値が入り、ルールは通常どおり実行されます。

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Bio, rule.Max(1000)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"name": form.Name,
		"bio":  form.Bio,
	}); err != nil {
		return web.Fail(err)
	}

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
| `bio` を `null` または空白として送信 | 存在しない | 存在する、`nil` |
| `name` を `null` または空欄で送信 | 失敗: 「The name field is required.」 | 存在しない |

<!-- So `rule.Required` on a `Sometimes` field means "not empty, if sent". A field that can't hold `null` (for example, a `Sometimes[int]` quantity) fails as required when the request sends `null`, because the rules would otherwise skip the `null` and your handler would write a `0` that `Min` never checked. If `null` should clear the field, declare it as a pointer, as `Bio` is. You may pass `Sometimes` fields directly into [`db.Values`](models.md#updating-only-the-fields-a-request-sends): Laravel writes the fields the request sent and leaves out the ones it didn't. When you need to inspect a field yourself, `Get` returns its value and whether the request sent it. When a `Sometimes` field holds a struct, a missing field also skips that struct's rules, so an `Address`'s rules apply only when the request sends an `address`. -->
つまり、`Sometimes`フィールドの`rule.Required`は「送信された場合は空であってはならない」という意味です。`null`を保持できないフィールド（たとえば、`Sometimes[int]`の数量）は、リクエストが`null`を送信すると必須チェックに失敗します。そうしないと、ルールが`null`をスキップし、ハンドラーが`Min`で一度もチェックされていない`0`を書き込んでしまうためです。`null`でフィールドをクリアする必要がある場合は、`Bio`のようにポインターとして宣言してください。`Sometimes`フィールドは[`db.Values`](models.md#updating-only-the-fields-a-request-sends)に直接渡せます。Laravelはリクエストが送信したフィールドを書き込み、送信しなかったフィールドを除外します。フィールドを自分で確認する必要がある場合、`Get`はその値と、リクエストがそのフィールドを送信したかどうかを返します。`Sometimes`フィールドが構造体を保持している場合、フィールドが省略されると、その構造体のルールもスキップされます。そのため、`Address`のルールは、リクエストが`address`を送信した場合にのみ適用されます。

<a name="transforming-input-fields"></a>
<!-- ### Transforming input fields -->
### Transforming input fields

<!-- Sometimes you'll want to normalize a field's casing before you validate or store it: lowercasing email addresses so database unique indexes match regardless of how the user typed them, or uppercasing country and coupon codes. You may add a `transform:"lowercase"` or `transform:"uppercase"` tag to any string field on an input struct: -->
バリデーションや保存の前に、フィールドの大文字・小文字を正規化したい場合があります。たとえば、ユーザーがどのように入力してもデータベースの一意インデックスで一致するようにメールアドレスを小文字にしたり、国コードやクーポンコードを大文字にしたりする場合です。入力構造体の任意の文字列フィールドに、`transform:"lowercase"`または`transform:"uppercase"`タグを追加できます。

```go
package auth

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type RegisterUser struct {
	Name    string `json:"name"`
	Email   string `json:"email" transform:"lowercase"`
	Country string `json:"country" transform:"uppercase"`
}

func (f *RegisterUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Country, rule.Required, rule.Size(2)),
	)
}
```

<!-- Laravel runs the `transform` tag while binding the request into the struct, before `Rules`, validation rules, and your handler see the value. If a user submits `Taylor@Example.com`, `model.Unique` queries the database for `taylor@example.com`, and your handler receives `taylor@example.com`. When a browser form fails validation, old input keeps what the user originally typed. -->
Laravelはリクエストを構造体にバインドする際に `transform` タグを実行するため、`Rules`、バリデーションルール、ハンドラは変換後の値を受け取ります。ユーザーが `Taylor@Example.com` を送信すると、`model.Unique` はデータベースで `taylor@example.com` を検索し、ハンドラも `taylor@example.com` を受け取ります。ブラウザのフォームでバリデーションが失敗した場合、以前の入力にはユーザーが最初に入力した値が残ります。

<!-- The `transform` tag supports `string` fields (and defined string types), as well as pointers, `validation.Sometimes`, slices, arrays, and maps of strings. It applies across `r.Validate`, `r.Bind`, `r.Query`, and their `*Into` variants. To transform a field across every request regardless of which struct binds it, use a middleware with [`r.Transform`](requests.md#transforming-input) instead. -->
`transform` タグは `string` フィールドと定義された文字列型に加え、文字列のポインタ、`validation.Sometimes`、スライス、配列、マップをサポートします。`r.Validate`、`r.Bind`、`r.Query` と、それぞれの `*Into` 版に適用されます。バインド先の構造体によらず、すべてのリクエストでフィールドを変換するには、[`r.Transform`](requests.md#transforming-input) を使うミドルウェアを使用してください。

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you'll want to stop checking a field after its first failure, to skip a database query for a title that's already too long. To do so, put `rule.Bail` first in the field's rules. In this example, if the title is longer than 255 characters, the `Unique` rule never queries the database: -->
すでに長すぎるタイトルに対するデータベースクエリを省くために、フィールドの最初の失敗でチェックを停止したい場合があります。その場合は、フィールドのルールの先頭に`rule.Bail`を置きます。この例では、タイトルが255文字を超えると、`Unique`ルールはデータベースへのクエリを実行しません。

```go
rule.Field(&f.Title,
	rule.Bail,
	rule.Required,
	rule.Max(255),
	model.Unique[models.Post](),
)
```

<!-- `Bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `rule.Required` fails, Laravel skips the rest of that field's rules even without `Bail`. -->
`Bail` が止めるのは自身のフィールドだけです。ほかのフィールドのバリデーションは続くため、ユーザーは修正が必要なすべてのフィールドを確認できます。`rule.Required` などの [presence rule](#presence-and-acceptance) が失敗すると、`Bail` がなくてもLaravelはそのフィールドの残りのルールをスキップします。

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails and you pass the error to `web.Fail`, Laravel responds based on the kind of request: -->
バリデーションが失敗してエラーを `web.Fail` に渡すと、Laravelはリクエストの種類に応じて応答します。

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input).
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that [expects JSON](requests.md#content-negotiation), or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web` グループのブラウザーフォームは前のページにリダイレクトされます。フォームで表示できるよう、エラーと入力をセッションへ保存します。[show them](#errors-and-old-input) を参照してください。
- [Inertia](inertia.md#validation-errors) フォームも同じリダイレクトを受け、ページの `errors` propにエラーが渡ります。
- [expects JSON](requests.md#content-negotiation) に該当するリクエスト、または `api` グループのルートには、エラーをJSONとして含む `422 Unprocessable Content` を返します。
- セッションのないルートへのブラウザーリクエストでは、リダイレクトでエラーを渡せないため、`422` エラーページを返します。

<!-- The JSON response has a `message` with the first error and a count of the rest, and an `errors` object with each field's messages. Nested fields use dots in their keys: -->
JSONレスポンスの `message` は最初のエラーと残りの件数を含み、`errors` オブジェクトには各フィールドのメッセージが入ります。入れ子フィールドのキーにはドットを使います。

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

<!-- When validation fails on a web route, Laravel redirects the user back with the validation errors so your page can display them next to each field or in a summary above the form. -->
Webルートでバリデーションが失敗すると、Laravelはエラー付きでユーザーを戻すため、ページの各フィールド横やフォーム上の要約に表示できます。

<!-- #### Inertia -->
#### Inertia

<!-- If your application uses [Inertia](inertia.md#validation-errors), Laravel populates the page's `errors` prop automatically while keeping the user's input intact. Inertia's `<Form>` component exposes `errors` through its render prop, so you can show an individual field's message or loop through every error on the form: -->
[Inertia](inertia.md#validation-errors) を使うと、Laravelは入力を保持しつつページの `errors` propを自動で設定します。Inertiaの `<Form>` はrender propで `errors` を公開するため、個別フィールドのメッセージ表示や全エラーのループができます。

```tsx
import { Form } from "@inertiajs/react";

export default function CreatePost() {
    return (
        <Form action="/posts" method="post">
            {({ errors }) => (
                <>
                    {Object.keys(errors).length > 0 && (
                        <ul className="errors">
                            {Object.entries(errors).map(([field, message]) => (
                                <li key={field}>{message}</li>
                            ))}
                        </ul>
                    )}

                    <label htmlFor="title">Title</label>
                    <input id="title" name="title" />
                    {errors.title && <p className="error">{errors.title}</p>}
                </>
            )}
        </Form>
    );
}
```

<!-- #### Templates -->
#### Templates

<!-- When rendering server-side [views](views.md), Laravel flashes the errors and the submitted input to the session for the next request. Use `error` to read a field's first error and `old` to fill the field back in with what the user typed: -->
サーバー側の [views](views.md) をレンダリングする際、Laravelは次のリクエストに備え、エラーと送信された入力をセッションにフラッシュします。`error` でフィールドの最初のエラーを読み取り、`old` でユーザーが入力した値をフィールドに戻します。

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
ビューはセッションからエラーと以前の入力を読み取るため、フォームを表示するハンドラでそれらをビューに渡す必要はありません。

```go
func Create(r *web.Request) *web.Response {
	return web.View("posts.create", nil)
}
```

<!-- `old` takes a default value as its second argument, which an edit form uses for the record's current value, as in `{{old "title" .Post.Title}}`. The field shows that value until the user submits the form, and what the user typed after a failed submission. -->
`old` は第2引数にデフォルト値を受け取り、編集フォームでは `{{old "title" .Post.Title}}` のようにレコードの現在値を使います。フィールドはフォームの送信前にはその値を表示し、送信に失敗した後はユーザーが入力した値を表示します。

<!-- Your views may also read every error with `errors`, in the order your form's struct declares the fields. To list every message above the form, loop over the fields and their messages: -->
ビューでは `errors` ですべてのエラーを取得することもでき、フォームの構造体でフィールドを宣言した順に並びます。フォームの上にすべてのメッセージを表示するには、フィールドとそのメッセージを反復処理します。

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- To see a complete form that shows its errors, including select menus and checkboxes, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
選択メニューとチェックボックスを含め、エラーを表示する完全なフォームについては、テンプレートガイドの [validation errors and old input](templates.md#validation-errors-and-old-input) を参照してください。

<!-- If you need the errors or old input in a handler, `r.Session().Errors("")` returns the errors, and `r.Session().OldInput("title")` returns a field's submitted value and whether the request sent it. -->
ハンドラーでエラーや以前の入力が必要な場合、`r.Session().Errors("")`はエラーを返し、`r.Session().OldInput("title")`はフィールドの送信された値と、リクエストがそのフィールドを送信したかどうかを返します。

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session (like a card number), list them in [`DontFlash`](errors.md#keeping-input-out-of-old-input). -->
以前の入力にはパスワードやアップロードされたファイルは一切含まれないため、ユーザーはそれらを再入力します。Laravelは、`password`、`password_confirmation`、`current_password`という名前のフィールドをすべて除外します。カード番号など、ほかのフィールドもセッションに保存しないようにするには、[`DontFlash`](errors.md#keeping-input-out-of-old-input)に列挙してください。

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field (for example, a login form and a registration form that both have an `email` field), give each form's errors a bag of their own to keep them apart. Validate with `r.ValidateIn` and the bag's name: -->
ページに同じフィールドを持つフォームが2つある場合（たとえば、どちらも`email`フィールドを持つログインフォームと登録フォーム）、それぞれのフォームのエラーに専用のバッグを割り当てて区別します。`r.ValidateIn`とバッグ名を使ってバリデーションを実行します。

```go
form, err := r.ValidateIn[Login]("login")
if err != nil {
	return web.Fail(err)
}
```

<!-- #### Inertia -->
#### Inertia

<!-- Inertia pages receive a named bag's errors under its name (`errors.login.email`, for example). Pass `errorBag` to `<Form>` so its `errors` render prop is scoped to that form automatically: -->
Inertiaページは、名前付きバッグのエラーをその名前の下で受け取ります（たとえば`errors.login.email`）。`<Form>`に`errorBag`を渡すと、その`errors`レンダープロップのスコープが自動的にそのフォームに限定されます。

```tsx
import { Form } from "@inertiajs/react";

export default function LoginForm() {
    return (
        <Form action="/login" method="post" errorBag="login">
            {({ errors }) => (
                <>
                    {Object.keys(errors).length > 0 && (
                        <ul className="errors">
                            {Object.entries(errors).map(([field, message]) => (
                                <li key={field}>{message}</li>
                            ))}
                        </ul>
                    )}

                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" />
                    {errors.email && <p className="error">{errors.email}</p>}
                </>
            )}
        </Form>
    );
}
```

<!-- #### Templates -->
#### Templates

<!-- In a template, pass the bag's name to `error` or `errors` to read that form's messages. Without a name, they read the default bag, where `r.Validate` puts its errors: -->
テンプレートでは、`error` または `errors` にバッグ名を渡して、そのフォームのメッセージを読み取ります。名前を省略すると、`r.Validate` がエラーを格納するデフォルトのバッグを読み取ります。

```html
{{with error "email" "login"}}<p class="error">{{.}}</p>{{end}}
```

<!-- To list every message for a named form, pass the bag's name to `errors`: -->
名前付きフォームのすべてのメッセージを列挙するには、`errors` にバッグ名を渡します。

```html
{{with errors "login"}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- Error bags separate messages, not old input, so use distinct field names when two forms on the same page both restore their values with `old`. -->
エラーバッグが分けるのはメッセージであり、以前の入力ではないため、同じページの2つのフォームがどちらも `old` で値を復元する場合は、別々のフィールド名を使ってください。

<!-- #### Scoping handler errors -->
#### Scoping handler errors

<!-- Additional errors that the handler reports after `r.ValidateIn` go in the same bag. For example, when `auth.Attempt` rejects the login form's password, or a [rate limit](rate-limiting.md)'s `On` method turns too many attempts into an error, the message lands in the `login` bag next to the form's other errors. -->
`r.ValidateIn` の後にハンドラが報告する追加のエラーも、同じバッグに入ります。たとえば、`auth.Attempt` がログインフォームのパスワードを拒否した場合や、[rate limit](rate-limiting.md) の `On` メソッドが試行回数の超過をエラーにした場合、そのメッセージはフォームのほかのエラーとともに `login` バッグに入ります。

<!-- #### Dynamic form names -->
#### Dynamic form names

<!-- When a page repeats one form per item (for example, an inline edit form for each comment), include a hidden `_form` input with a unique name like `comment-42`. `r.Validate` automatically uses `_form` as the error bag and leaves it out of old input. JSON responses don't name the bag. -->
ページで項目ごとに同じフォームを繰り返し表示する場合（たとえば、各コメントのインライン編集フォーム）、`comment-42`のような一意の名前を持つ非表示の`_form`入力を含めてください。`r.Validate`は自動的に`_form`をエラーバッグとして使用し、以前の入力からは除外します。JSONレスポンスではバッグに名前を付けません。

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Sometimes a form needs more than fixed rules. For example, a form that renames a team should check that the user may rename it, and a rule might depend on who's asking. To keep that logic next to the form's rules, rather than in every handler that validates the form, give the form type an `Authorize` method, a `Rules` method that takes the request, or both. -->
固定のルールだけでは足りないフォームもあります。たとえば、チーム名を変更するフォームでは、ユーザーに変更権限があるかを確認する必要があり、リクエストした人に応じてルールが変わる場合もあります。このロジックを、フォームを検証する各ハンドラではなくフォームのルールのそばに置くには、フォームの型に `Authorize` メソッド、リクエストを受け取る `Rules` メソッド、または両方を定義します。

<!-- `Validate` calls `Authorize` first, before it binds the input, and calls `Rules` once the input is bound. Say each `User` has an `IsAdmin` flag and an `IsPremium` plan. Only admins may rename their team, and premium teams get longer names: -->
`Validate` は入力のバインド前に `Authorize` を呼び出し、バインド後に `Rules` を呼び出します。各 `User` に `IsAdmin` フラグと `IsPremium` プランがあるとします。チーム名を変更できるのは管理者だけで、プレミアムのチームはより長い名前を使えます。

```go
package teams

import (
	"go.laravel.com/auth"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateTeam struct {
	Name string `json:"name"`
}

func (UpdateTeam) Authorize(r *web.Request) error {
	user := r.User[models.User]()

	return auth.Allow(user != nil && user.IsAdmin)
}

func (f *UpdateTeam) Rules(r *web.Request) (validation.Rules, error) {
	limit := 50
	if user := r.User[models.User](); user != nil && user.IsPremium {
		limit = 255
	}

	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(limit)),
	), nil
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateTeam]()
	if err != nil {
		return web.Fail(err)
	}

	// Only admins get here, with a name that fits their plan...

	return web.Back()
}
```

<!-- Both methods are optional, and a form has one `Rules` method, which takes the request or takes nothing. When `Rules` can't build the rules (for example, when a query fails), it returns the error, and `Validate` returns that error too. -->
どちらのメソッドも省略可能で、フォームにはリクエストを受け取るか、引数を取らない `Rules` メソッドが1つあります。`Rules` がルールを構築できない場合（たとえば、クエリが失敗した場合）、そのエラーを返し、`Validate` も同じエラーを返します。

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- `Authorize` runs before validation. If it returns an error, `Validate` returns that error without validating the input, so a stranger who submits the form sees a `403` rather than validation errors. `auth.Allow(false)` fails with a `403` and the message "This action is unauthorized." -->
`Authorize` はバリデーションの前に実行されます。エラーを返すと `Validate` は入力を検証せずにそのエラーを返すため、権限のない人がフォームを送信すると、バリデーションエラーではなく `403` を受け取ります。`auth.Allow(false)` は `403` と "This action is unauthorized."というメッセージで失敗します。

<!-- To tell the user why you rejected the request, return `auth.Deny` with your own message. For example, this form lets only a team's owner rename the team, finding the team from the route's `{team}` parameter: -->
リクエストを拒否した理由をユーザーに伝えるには、独自のメッセージを指定して `auth.Deny` を返します。たとえば、このフォームはルートの `{team}` パラメータからチームを取得し、その所有者だけにチーム名の変更を許可します。

```go
func (RenameTeam) Authorize(r *web.Request) error {
	team, err := model.FromRoute[models.Team](r)
	if err != nil {
		return err
	}

	user := r.User[models.User]()
	if user == nil || user.ID != team.OwnerID {
		return auth.Deny("Only the team's owner can rename it.")
	}

	return nil
}
```

<!-- If any logged-in user may submit a form (like a comment form), return `auth.Authenticated(r)`. A guest gets the same response as from the [`auth.Authenticate` middleware](authentication.md#redirecting-guests): a redirect to the login page, or a `401` for a request that expects JSON: -->
ログイン済みのユーザーなら誰でもフォームを送信できる場合（コメントフォームなど）は、`auth.Authenticated(r)` を返します。ゲストには [`auth.Authenticate` middleware](authentication.md#redirecting-guests) と同じレスポンスが返されます。ログインページへのリダイレクト、または JSON を期待するリクエストに対する `401` です。

```go
func (StoreComment) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}
```

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, return `auth.Authorize` with the policy's ability from `Authorize`. On a route like `PUT /posts/{post}`, find the post, then check whether the current user may update it: -->
[policy](authorization.md) がフォームを送信できるユーザーを決定する場合は、`Authorize` からポリシーの能力を指定して `auth.Authorize` を返します。`PUT /posts/{post}` のようなルートでは、投稿を検索してから、現在のユーザーがその投稿を更新できるかどうかを確認します。

```go
func (UpdatePost) Authorize(r *web.Request) error {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return err
	}

	return auth.Authorize(r, policies.UpdatePost(&post))
}
```

<!-- A denial gets the policy's response, such as a `403` with its message. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
拒否された場合は、メッセージを含む `403` など、ポリシーの応答を受け取ります。詳しくは、認可ガイドの [authorizing a form](authorization.md#authorizing-a-form) を参照してください。

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`, and each `Product` has a `Stock` field. An order shouldn't ask for more than the product has in stock. To find the product in your `Rules` method, call `model.FromRoute` with the route parameter's name: -->
URLが示すレコードをルールで必要とする場合があります。たとえば、顧客が `POST /products/{product}/orders` で商品を注文し、各 `Product` に `Stock` フィールドがあるとします。注文数が商品の在庫数を超えてはいけません。`Rules` メソッドで商品を取得するには、ルートパラメータの名前を指定して `model.FromRoute` を呼び出します。

```go
package orders

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreOrder struct {
	Quantity int `json:"quantity"`
}

func (f *StoreOrder) Rules(r *web.Request) (validation.Rules, error) {
	product, err := model.FromRoute[models.Product](r)
	if err != nil {
		return validation.Rules{}, err
	}

	return validation.For(f,
		rule.Field(&f.Quantity, rule.Required, rule.Min(1), rule.Max(product.Stock)),
	), nil
}
```

<!-- If no product has the ID in the URL, the request gets a `404`. -->
URLのIDに該当する商品がなければ、リクエストは `404` を受け取ります。

<!-- `Rules` may also read the form's own fields, because `Validate` binds the input before it calls `Rules`. For example, an uptime monitor checks its target as a URL for an HTTP monitor, and as a host name for a ping monitor: -->
`Validate` は `Rules` を呼び出す前に入力をバインドするため、`Rules` はフォーム自身のフィールドも読み取れます。たとえば、稼働監視では、HTTP監視なら対象をURLとして、ping監視ならホスト名として確認します。

```go
type StoreMonitor struct {
	Kind   string `json:"kind"`
	Target string `json:"target"`
}

func (f *StoreMonitor) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Kind, rule.Required, rule.In("http", "ping")),
		rule.Field(&f.Target,
			rule.Required,
			rule.When(f.Kind == "http", rule.URL),
			rule.When(f.Kind != "http", rule.Regex(`^[A-Za-z0-9.-]+$`)),
		),
	)
}
```

<a name="precognition"></a>
<!-- ## Live validation with Precognition -->
## Live validation with Precognition

<!-- If your application uses [Inertia](inertia.md), Laravel Precognition lets you validate fields on the fly as a user fills out a form. For example, when someone writes a post, you can let them know the title is already taken before they finish writing the body, checking it against the rules on `StorePost` without saving the post. -->
アプリケーションで [Inertia](inertia.md) を使用している場合、Laravel Precognition を使うと、ユーザーがフォームに入力する際にフィールドをリアルタイムでバリデーションできます。たとえば、ユーザーが投稿を作成する際、投稿を保存せずに `StorePost` のルールに照らしてタイトルを確認し、本文を書き終える前にそのタイトルがすでに使われていることを知らせることができます。

<a name="enabling-precognition-on-a-route"></a>
<!-- #### Enabling Precognition on a route -->
#### Enabling Precognition on a route

<!-- In `routes/web.go`, call `Precognitive` on the route that handles the form: -->
`routes/web.go` で、フォームを処理するルートに対して `Precognitive` を呼び出します。

```go
route.Post("/posts", posts.Store).Precognitive()
```

<!-- You may also call `Precognitive` on a [route group](routing.md#route-groups) to enable live validation for every route in the group: -->
[route group](routing.md#route-groups) で `Precognitive` を呼び出して、グループ内のすべてのルートでリアルタイムバリデーションを有効にすることもできます。

```go
route.Precognitive().Group(func(route *routing.Router) {
	route.Post("/posts", posts.Store)
	route.Patch("/posts/{post}", posts.Update)
})
```

<!-- When your frontend sends a live validation request (identified by the `Precognition: true` header), Laravel matches the route, runs its middleware, and enters your handler just like a normal submission. Inside the handler, `r.Validate` runs any authorization checks and evaluates the validation rules for the fields being checked. -->
フロントエンドがリアルタイムバリデーションリクエスト（`Precognition: true` ヘッダで識別されます）を送信すると、Laravel は通常の送信と同様にルートを照合し、そのミドルウェアを実行してハンドラに入ります。ハンドラ内では、`r.Validate` が認可チェックを実行し、チェック対象のフィールドのバリデーションルールを評価します。

<!-- Even when those fields pass, `r.Validate` returns a non-nil sentinel error during a live check so your handler stops before saving anything to the database. Passing that error to `web.Fail(err)` turns a passing check into an empty `204 No Content` response and a failing check into a `422` JSON response containing the error messages so Inertia can display them next to the form inputs: -->
これらのフィールドがバリデーションに合格した場合でも、リアルタイムチェック中は `r.Validate` が nil ではないセンチネルエラーを返すため、ハンドラはデータベースに何かを保存する前に停止します。このエラーを `web.Fail(err)` に渡すと、チェックに合格した場合は空の `204 No Content` レスポンスに、失敗した場合はエラーメッセージを含む `422` JSON レスポンスに変換され、Inertia がフォームの入力欄の横にエラーを表示できるようになります。

```go
form, err := r.Validate[StorePost]()
if err != nil {
	return web.Fail(err)
}

// Store the post using form.Title and form.Body...
```

<!--
> [!WARNING]
> Code before `r.Validate` or `r.ValidateInto` runs on every live check. Keep database writes and other side effects after the error check, and only call `Precognitive` on a [route group](routing.md#route-groups) when every handler in the group follows this pattern.
-->
> [!WARNING]
> `r.Validate` または `r.ValidateInto` より前のコードは、リアルタイムチェックのたびに実行されます。データベースへの書き込みやその他の副作用はエラーチェックの後に置き、グループ内のすべてのハンドラがこのパターンに従っている場合にのみ、[route group](routing.md#route-groups) で `Precognitive` を呼び出してください。

<a name="validating-form-fields"></a>
<!-- #### Validating form fields -->
#### Validating form fields

<!-- Inertia's [`useForm`](https://laravel.com/inertia/docs/forms) helper has built-in support for Precognition, so you don't need an extra JavaScript package to validate fields live. Pass the HTTP method and endpoint URL to `useForm`, then call `form.validate` with a field name whenever you want to check that field against your backend rules. For example, you can validate a post's title as soon as the user tabs out of the input: -->
Inertia の [`useForm`](https://laravel.com/inertia/docs/forms) ヘルパは Precognition を標準でサポートしているため、フィールドをリアルタイムでバリデーションするために追加の JavaScript パッケージは必要ありません。`useForm` に HTTP メソッドとエンドポイントの URL を渡し、フィールドをバックエンドのルールに照らしてチェックしたいときに、フィールド名を指定して `form.validate` を呼び出します。たとえば、ユーザーがタブキーで入力欄から移動した直後に投稿のタイトルをバリデーションできます。

```tsx
import { useForm } from "@inertiajs/react";

export default function PostTitle() {
	const form = useForm("post", "/posts", { title: "", body: "" });

	return (
		<label>
			Title
			<input
				value={form.data.title}
				onChange={event => form.setData("title", event.target.value)}
				onBlur={() => form.validate("title")}
			/>
			{form.errors.title && <span>{form.errors.title}</span>}
		</label>
	);
}
```

<!-- When `form.validate("title")` runs, Inertia sends the form's current values to `/posts` along with a `Precognition-Validate-Only: title` header. Sending the rest of the form data means rules that depend on other fields (like password confirmation or conditional rules) still work, while the header tells Laravel to only report errors for the field you asked about. You can pass nested paths like `items.*.sku` too, and when the user eventually submits the form, Laravel validates every field as usual. Make sure the route uses `POST`, `PUT`, or `PATCH`, since `GET` and `DELETE` requests put their data in the query string rather than the request body. -->
`form.validate("title")` が実行されると、Inertia はフォームの現在の値を `Precognition-Validate-Only: title` ヘッダとともに `/posts` に送信します。フォームの残りのデータも送信することで、他のフィールドに依存するルール（パスワードの確認や条件付きルールなど）も引き続き機能します。一方、ヘッダは指定されたフィールドのエラーのみを報告するよう Laravel に指示します。`items.*.sku` のようなネストされたパスも渡すことができます。また、ユーザーが最終的にフォームを送信すると、Laravel は通常どおりすべてのフィールドをバリデーションします。`GET` および `DELETE` リクエストはデータをリクエストボディではなくクエリ文字列に格納するため、ルートが `POST`、`PUT`、または `PATCH` を使用するようにしてください。

<!-- Keep in mind that Laravel still runs your [`Rules` method](#adding-rules-from-the-request) during a live check, even when the user has only filled in one field so far. If another field on your form struct is still blank or hasn't finished being typed, that field may hold its zero value while your `Rules` method runs, such as `0` for an empty integer input. -->
ユーザーがまだ1つのフィールドしか入力していない場合でも、Laravel はライブチェック中に [`Rules` method](#adding-rules-from-the-request) を実行することに注意してください。フォーム構造体の別のフィールドがまだ空であるか、入力の途中である場合、`Rules` メソッドの実行中、そのフィールドにはゼロ値が入っていることがあります。たとえば、整数入力が空の場合は `0` です。

<a name="handling-file-uploads"></a>
<!-- #### Handling file uploads -->
#### Handling file uploads

<!-- Inertia omits file inputs from live validation requests by default so large uploads aren't sent every time a user tabs between fields. If your form requires an uploaded file (like a post's cover image), use `r.IsPrecognitive()` in your [`Rules` method](#adding-rules-from-the-request) so the file is only required when the form is actually submitted: -->
Inertia はデフォルトでライブバリデーションリクエストからファイル入力を除外するため、ユーザーがフィールド間をタブで移動するたびに大きなファイルがアップロードされることはありません。フォームでアップロードされたファイル（投稿のカバー画像など）が必須の場合は、[`Rules` method](#adding-rules-from-the-request) で `r.IsPrecognitive()` を使用し、フォームが実際に送信されたときにのみファイルを必須にします：

```go
package posts

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type StorePost struct {
	Title string      `json:"title"`
	Cover *web.Upload `json:"cover"`
}

func (f *StorePost) Rules(r *web.Request) (validation.Rules, error) {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Cover,
			rule.When(!r.IsPrecognitive(), rule.Required),
			rule.Image,
			rule.Max(2048),
		),
	), nil
}
```

<!-- If you do want to validate uploaded files live (for example, to check an image's file type or size before the user submits the form), call `validateFiles` on your Inertia form: -->
アップロードされたファイルをライブでバリデーションする場合（たとえば、ユーザーがフォームを送信する前に画像のファイル形式やサイズを確認する場合）は、Inertia フォームで `validateFiles` を呼び出します：

```tsx
const form = useForm("post", "/posts", {
	title: "",
	cover: null as File | null,
});

form.validateFiles();
```

<a name="managing-middleware-side-effects"></a>
<!-- #### Managing middleware side effects -->
#### Managing middleware side effects

<!-- Because Precognition runs your route's middleware before stopping, you should check whether any middleware performs side effects that shouldn't happen during live validation, such as recording user activity or incrementing an analytics counter. In route middleware, call `r.IsPrecognitive()` to skip that work: -->
Precognition は処理を停止する前にルートのミドルウェアを実行するため、ユーザーアクティビティの記録や分析カウンタのインクリメントなど、ライブバリデーション中に発生すべきでない副作用をミドルウェアが実行していないか確認してください。ルートミドルウェアでは、`r.IsPrecognitive()` を呼び出してその処理をスキップします：

```go
package activity

import "go.laravel.com/web"

type RecordActivity struct{}

func (RecordActivity) Handle(r *web.Request, next web.Next) *web.Response {
	if !r.IsPrecognitive() {
		// Record the user's activity...
	}

	return next(r)
}
```

<!-- Global middleware runs before Laravel matches a route, so `r.IsPrecognitive()` isn't known yet. In global middleware, call `r.IsAttemptingPrecognition()` instead to check whether the client sent the `Precognition: true` header (though the header alone doesn't guarantee the matched route enables Precognition). -->
グローバルミドルウェアは Laravel がルートを照合する前に実行されるため、`r.IsPrecognitive()` はまだ分かりません。グローバルミドルウェアでは、代わりに `r.IsAttemptingPrecognition()` を呼び出して、クライアントが `Precognition: true` ヘッダを送信したかどうかを確認します。ただし、ヘッダだけでは、照合されたルートで Precognition が有効になっていることは保証されません。

<a name="testing-precognition"></a>
<!-- #### Testing Precognition -->
#### Testing Precognition

<!-- You can test live validation in your [HTTP tests](testing.md) by calling `WithPrecognition` on your test client. Calling `WithPrecognition` attaches the `Precognition: true` and `Accept: application/json` headers, matching what Inertia sends from the browser. -->
テストクライアントで `WithPrecognition` を呼び出すことで、[HTTP tests](testing.md) 内でライブバリデーションをテストできます。`WithPrecognition` を呼び出すと、Inertia がブラウザから送信するものと同じ `Precognition: true` および `Accept: application/json` ヘッダが付加されます。

<!-- To verify that a single field passes validation while the rest of the form is still empty, include the `Precognition-Validate-Only` header and call `AssertSuccessfulPrecognition()`. That assertion confirms Laravel responded with `204 No Content` and the `Precognition: true` and `Precognition-Success: true` headers, meaning the field passed validation and the rest of the handler didn't run: -->
フォームの残りが空の状態で、1つのフィールドがバリデーションに合格することを検証するには、`Precognition-Validate-Only` ヘッダを含めて `AssertSuccessfulPrecognition()` を呼び出します。このアサーションは、Laravel が `204 No Content` と `Precognition: true` および `Precognition-Success: true` ヘッダを返したことを確認します。これは、フィールドがバリデーションに合格し、ハンドラの残りの処理が実行されなかったことを意味します：

```go
client.WithPrecognition().
	WithHeader("Precognition-Validate-Only", "title").
	PostJSON("/posts", map[string]string{"title": "A day in Kyoto", "body": ""}).
	AssertSuccessfulPrecognition()
```

<!-- When a checked field fails validation, Laravel returns a `422` response containing only the errors for the requested fields, leaving errors on untouched fields out of the response: -->
チェック対象のフィールドがバリデーションに失敗すると、Laravel はリクエストされたフィールドのエラーのみを含む `422` レスポンスを返し、未操作のフィールドのエラーはレスポンスに含めません：

```go
client.WithPrecognition().
	WithHeader("Precognition-Validate-Only", "title").
	PostJSON("/posts", map[string]string{"title": "", "body": ""}).
	AssertStatus(422).
	AssertInvalid("title").
	AssertValid("body")
```

<a name="validating-in-a-handler"></a>
<!-- ## Validating in a handler -->
## Validating in a handler

<!-- Most handlers pass a validation error to `web.Fail`. If you'd like to decide what happens when validation fails, look for a `*web.InputError` with `errors.AsType`. For example, a coupon form in a page's sidebar might send the shopper to their cart rather than back to the previous page. This handler flashes the errors and the input, then redirects to `/cart`: -->
ほとんどのハンドラは、バリデーションエラーを `web.Fail` に渡します。失敗時の動作を自分で決めるには、`errors.AsType` で `*web.InputError` を確認します。たとえば、ページのサイドバーにあるクーポンフォームは、買い物客を前のページではなくカートへ戻す場合があります。このハンドラはエラーと入力をフラッシュし、`/cart` にリダイレクトします。

```go
package coupons

import (
	"errors"

	"go.laravel.com/web"
)

func Apply(r *web.Request) *web.Response {
	form, err := r.Validate[ApplyCoupon]()

	if invalid, ok := errors.AsType[*web.InputError](err); ok {
		return web.Redirect("/cart").WithErrors(invalid).WithInput()
	}
	if err != nil {
		return web.Fail(err)
	}

	// Apply the coupon using form...

	return web.Redirect("/cart")
}
```

<!-- An `InputError`'s `Fields` holds the field errors, and its `Bag` names the form's [bag](#pages-with-several-forms). Chaining `WithErrors` onto a redirect flashes those errors to the session for the next request. Any other error means validation couldn't finish (for example, a database outage during a [`Unique` rule](#database-records)). Pass that error to `web.Fail`, so that Laravel reports it. -->
`InputError` の `Fields` にはフィールドのエラーが格納され、`Bag` はフォームの [bag](#pages-with-several-forms) の名前を示します。リダイレクトに `WithErrors` をチェーンすると、それらのエラーが次のリクエスト用のフラッシュデータとしてセッションに保存されます。それ以外のエラーは、バリデーションを完了できなかったことを意味します（たとえば、[`Unique` rule](#database-records) 中にデータベースが停止した場合）。Laravel がそのエラーを報告できるよう、`web.Fail` に渡してください。

<a name="adding-rules-in-the-handler"></a>
<!-- ### Adding rules in the handler -->
### Adding rules in the handler

<!-- Sometimes a rule needs a value that only the handler has, like the team the handler loaded, or a small endpoint doesn't need a package-level form struct. Pass `rule.Field` arguments directly to `r.ValidateInto` to validate an inline struct with rules that capture the handler's values. For example, this handler ignores the team's own row when checking that the new name is unique: -->
ルールに、ハンドラーが読み込んだチームなど、ハンドラーだけが持つ値が必要になる場合や、小さなエンドポイントではパッケージレベルのフォーム構造体が不要な場合があります。`rule.Field` 引数を `r.ValidateInto` に直接渡すと、ハンドラーの値を取り込むルールでインライン構造体をバリデーションできます。たとえば、このハンドラーは、新しい名前が一意であることを確認する際に、チーム自身の行を無視します。

```go
package teams

import (
	"go.laravel.com/model"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

func Rename(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r)
	if err != nil {
		return web.Fail(err)
	}

	var form struct {
		Name string `json:"name"`
	}
	err = r.ValidateInto(&form,
		rule.Field(&form.Name,
			rule.Required,
			rule.Max(255),
			model.Unique[models.Team]().Ignore(team),
		),
	)
	if err != nil {
		return web.Fail(err)
	}

	// Rename the team...

	return web.Back()
}
```

<!-- When you prefer a named form struct with its own `Rules` and `Authorize` methods, add an unexported field for the loaded value, set it on the struct, and call `r.ValidateInto(&form)` with no extra arguments. Binding leaves unexported fields alone, so `Authorize` and `Rules` read what you set. (`ValidateIntoBag` takes a bag name before the pointer for [named error bags](#pages-with-several-forms), and `r.QueryInto` accepts inline `rule.Field` arguments the same way.) -->
独自の`Rules`メソッドと`Authorize`メソッドを持つ名前付きフォーム構造体を使いたい場合は、読み込んだ値を格納する非エクスポートフィールドを追加し、構造体にその値を設定して、追加の引数なしで`r.ValidateInto(&form)`を呼び出します。バインディングは非エクスポートフィールドを変更しないため、`Authorize`と`Rules`は設定した値を読み取ります。（`ValidateIntoBag`は[named error bags](#pages-with-several-forms)のポインタの前にバッグ名を受け取り、`r.QueryInto`は同様にインラインの`rule.Field`引数を受け取ります。）

<!-- If validation fails, Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors. -->
バリデーションが失敗すると、Laravel はエラーとユーザーの入力を伴ってブラウザーをフォームにリダイレクトし、API クライアントにはエラーを列挙した `422` JSON レスポンスを返します。

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Rules check one field at a time, so they can't express every piece of your application's business logic. For example, whether a hotel room is free depends on both of the dates a guest picked and on the bookings already in your database. -->
ルールは一度に1フィールドを検査するため、すべての業務ロジックは表せません。たとえばホテルの空室状況は、選択した2つの日付とデータベース内の予約の両方に依存します。

<!-- For checks like that, validate what the rules can, then do the rest in your handler. If the input fails your check, return `web.Invalid` with the field and its message. The user gets the same response as a failed validation: a redirect back to the form with the errors and the user's input, or a `422` JSON response for an API client: -->
そのような検査では、ルールで確認できる部分を検証してから、残りをハンドラで処理します。入力が独自の検査に失敗したら、フィールドとメッセージを指定して `web.Invalid` を返します。ユーザーには通常のバリデーション失敗と同じ応答、つまりエラーと入力を伴うフォームへのリダイレクト、またはAPIクライアントへの `422` のJSONレスポンスを返します。

```go
package bookings

import (
	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreBooking struct {
	RoomID   int64     `json:"room_id"`
	StartsOn date.Date `json:"starts_on"`
	EndsOn   date.Date `json:"ends_on"`
}

func (f *StoreBooking) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.RoomID, rule.Required, model.Exists[models.Room]()),
		rule.Field(&f.StartsOn, rule.Required),
		rule.Field(&f.EndsOn, rule.Required, rule.After(&f.StartsOn)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreBooking]()
	if err != nil {
		return web.Fail(err)
	}

	taken, err := model.Query[models.Booking]().
		WhereEq("room_id", form.RoomID).
		WhereLt("starts_on", form.EndsOn).
		WhereGt("ends_on", form.StartsOn).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}

	if taken {
		return web.Invalid("starts_on", "The room is already booked for some of those dates.")
	}

	// Store the booking...

	return web.RedirectRoute("bookings.index")
}
```

<!-- To add an error to a nested field, name the field by its dot-separated path (for example, `items.0.quantity`). -->
ネストされたフィールドにエラーを追加するには、ドット区切りのパス（たとえば、`items.0.quantity`）でフィールドを指定します。

<!-- If you'd like to collect errors as you go, declare a `validation.Errors` and call `Add` with a field's path and a message for each problem you find. A field may get several messages. Pass the collected errors to `web.InvalidErrors`, and Laravel redirects the user back to the form with every error you added, or gives an API client a `422` JSON response that lists them. -->
処理を進めながらエラーを収集するには、`validation.Errors`を宣言し、問題が見つかるたびにフィールドのパスとメッセージを指定して`Add`を呼び出します。1つのフィールドに複数のメッセージを追加できます。収集したエラーを`web.InvalidErrors`に渡すと、Laravelは追加したすべてのエラーとともにユーザーをフォームにリダイレクトするか、APIクライアントにそれらを一覧表示する`422` JSONレスポンスを返します。

<!-- For example, this handler checks each item of an order against the stock of its product: -->
たとえば、次のハンドラーは注文の各項目を商品の在庫と照合します。

```go
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreOrder]()
	if err != nil {
		return web.Fail(err)
	}

	var invalid validation.Errors
	for i, item := range form.Items {
		product, err := model.Find[models.Product](r, item.ProductID)
		if err != nil {
			return web.Fail(err)
		}

		if item.Quantity > product.Stock {
			invalid.Add(
				fmt.Sprintf("items.%d.quantity", i),
				fmt.Sprintf("Only %d are left in stock.", product.Stock),
			)
		}
	}

	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	// Store the order...

	return web.RedirectRoute("orders.index")
}
```

<!-- If the page has [several forms](#pages-with-several-forms), set the error's `Bag` to the form's bag: `&web.InputError{Bag: "booking", Fields: invalid}`. -->
ページに[several forms](#pages-with-several-forms)がある場合は、エラーの`Bag`をそのフォームのバッグに設定します：`&web.InputError{Bag: "booking", Fields: invalid}`。

<!-- To validate query string parameters (like search filters that drop bad values, or required OAuth callback parameters), use [`r.Query`](requests.md#query-string-input). -->
クエリ文字列パラメータ（不正な値を除外する検索フィルターや、必須のOAuthコールバックパラメータなど）を検証するには、[`r.Query`](requests.md#query-string-input)を使用します。

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The sections below list every rule Laravel includes, grouped by the kind of value each rule checks. The rules are in the `go.laravel.com/validation/rule` package. You call a rule that takes settings as a function (`rule.Max(100)`), and use a rule without settings as a value (`rule.Required`): -->
以下のセクションでは、Laravelに含まれるすべてのルールを、各ルールが検証する値の種類ごとに分類して示します。ルールは`go.laravel.com/validation/rule`パッケージに含まれています。設定を受け取るルールは関数として呼び出し（`rule.Max(100)`）、設定のないルールは値として使用します（`rule.Required`）：

```go
func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(100)),
		rule.Field(&f.Status, rule.Required, rule.In("draft", "published")),
	)
}
```

<!-- Most rules skip a field that's missing, blank, or `null`, so add `rule.Required` to a field that must have a value. -->
ほとんどのルールは、欠落、空、または `null` のフィールドをスキップするため、値が必須のフィールドには `rule.Required` を追加します。

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

<!--
| Rule | Passes when the value is |
| --- | --- |
| `Min(3)` | Text of at least 3 characters, for a `string` field |
| `Max(255)` | Text of at most 255 characters, for a `string` field |
| `In("draft", "published")` | One of the choices. A list passes when every item is one |
| `NotIn("admin", "root")` | None of the choices |
| `Confirmed` | The same as the `<name>_confirmation` field (for example, `password_confirmation`) |
| `Same(&f.Email)` | The same as another field |
| `Different(&f.Username)` | Different from another field |
| `Alpha` | Letters only, from any language (for example, `José`) |
| `AlphaNum` | Letters from any language, and numbers |
| `AlphaDash` | Letters from any language, numbers, dashes, and underscores |
| `ASCII` | ASCII characters only. Add it to `AlphaDash` for a username like `jane_doe` |
| `Lowercase` | Already lowercase |
| `Uppercase` | Already uppercase |
| `StartsWith("+1", "+44")` | Starts with one of the prefixes |
| `EndsWith(".jpg", ".png")` | Ends with one of the suffixes |
| `DoesntStartWith("_")` | Starts with none of the prefixes |
| `DoesntEndWith(".exe")` | Ends with none of the suffixes |
| `Digits(4)` | Exactly 4 digits |
| `DigitsBetween(4, 6)` | Between 4 and 6 digits |
| `MinDigits(4)` | At least 4 digits |
| `MaxDigits(6)` | At most 6 digits |
| `String` | Text, for a field of type `any`. `string` fields have this rule already |
-->
| ルール | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `Min(3)` | `string` フィールドの場合、3 文字以上のテキスト |
| `Max(255)` | `string` フィールドの場合、255 文字以下のテキスト |
| `In("draft", "published")` | 選択肢のいずれかである。リストの場合は、すべての項目が選択肢のいずれかであれば検証に合格する |
| `NotIn("admin", "root")` | いずれの選択肢にも該当しない |
| `Confirmed` | `<name>_confirmation` フィールドと同じ（例：`password_confirmation`） |
| `Same(&f.Email)` | 別のフィールドと同じ |
| `Different(&f.Username)` | 別のフィールドと異なる |
| `Alpha` | 任意の言語の文字のみ（例：`José`） |
| `AlphaNum` | 任意の言語の文字、および数字 |
| `AlphaDash` | 任意の言語の文字、数字、ダッシュ、アンダースコア |
| `ASCII` | ASCII 文字のみ。`jane_doe` のようなユーザー名には、`AlphaDash` に追加します |
| `Lowercase` | すでに小文字になっている |
| `Uppercase` | すでに大文字である |
| `StartsWith("+1", "+44")` | いずれかのプレフィックスで始まる |
| `EndsWith(".jpg", ".png")` | いずれかの接尾辞で終わる |
| `DoesntStartWith("_")` | いずれのプレフィックスでも始まらない |
| `DoesntEndWith(".exe")` | いずれの接尾辞でも終わらない |
| `Digits(4)` | ちょうど4桁の数字 |
| `DigitsBetween(4, 6)` | 桁数が4から6の間 |
| `MinDigits(4)` | 4 桁以上 |
| `MaxDigits(6)` | 最大 6 桁 |
| `String` | 型が `any` のフィールドで、値がテキストである場合。`string` フィールドには、このルールがすでに適用されています |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
長さはバイト数ではなく文字数で数え、上限と下限の値を含みます。

<!-- `In` and `NotIn` also take the constants of an enum type: `rule.In(StatusDraft, StatusPublished)`. The rules compare each constant as a request would send it, so an `int` enum without a `MarshalText` method accepts `0` and `1`. If your choices are in a `[]string`, spread the slice into `In` with `rule.In(kinds...)`. -->
`In` と `NotIn` は列挙型の定数も受け取ります: `rule.In(StatusDraft, StatusPublished)`。これらのルールは、各定数をリクエストで送信される形式で比較するため、`MarshalText` メソッドを持たない `int` 列挙型は `0` と `1` を受け入れます。選択肢が `[]string` に格納されている場合は、`rule.In(kinds...)` を使ってスライスを展開し、`In` に渡します。

<a name="sizes-and-numbers"></a>
<!-- ### Sizes and numbers -->
### Sizes and numbers

<!--
| Rule | Passes when the value is |
| --- | --- |
| `Min(1)` | At least 1 |
| `Max(100)` | At most 100 |
| `Between(1, 99)` | From 1 to 99, inclusive |
| `Size(12)` | Exactly 12 |
| `GT(&f.Minimum)` | Greater than another field |
| `GTE(&f.Minimum)` | Greater than or equal to another field |
| `LT(&f.Price)` | Less than another field |
| `LTE(&f.Price)` | Less than or equal to another field |
| `Decimal(2)` | A number with exactly 2 decimal places |
| `DecimalBetween(2, 4)` | A number with 2 to 4 decimal places |
| `MultipleOf(12)` | A multiple of 12 |
| `Numeric`, `Integer`, `Boolean` | A number, a whole number, or a boolean, for a field of type `any` or `string` |
-->
| ルール | 値が検証に合格する条件 |
| --- | --- |
| `Min(1)` | 1 以上 |
| `Max(100)` | 100 以下 |
| `Between(1, 99)` | 1 以上 99 以下 |
| `Size(12)` | ちょうど 12 |
| `GT(&f.Minimum)` | 別のフィールドの値より大きい |
| `GTE(&f.Minimum)` | 別のフィールドの値以上である |
| `LT(&f.Price)` | 別のフィールドの値より小さい |
| `LTE(&f.Price)` | 別のフィールドの値以下 |
| `Decimal(2)` | 小数点以下の桁数がちょうど2桁の数値 |
| `DecimalBetween(2, 4)` | 小数点以下の桁数が2から4までの数値 |
| `MultipleOf(12)` | 12 の倍数である |
| `Numeric`, `Integer`, `Boolean` | 型が `any` または `string` のフィールドで、数値、整数、または真偽値である |

<!-- The size rules, `Min`, `Max`, `Between`, `Size`, and the comparisons, measure a field by its Go type: characters for a `string`, the value for a number, items for a slice or map, and kilobytes for an upload. So `rule.Max(100)` on a title allows 100 characters, and on an `int` it allows up to 100. They accept numbers sent as text, such as a form's `"12"`. For example, this form accepts an order of 1 to 100 items, and an optional rating from 0 to 5: -->
サイズルールの `Min`、`Max`、`Between`、`Size` と比較ルールは、フィールドのGoの型に応じて測定します。`string` は文字数、数値は値、スライスやマップは項目数、アップロードはキロバイトで測ります。そのため、タイトルへの `rule.Max(100)` は100文字まで、`int` への指定は100までを許可します。フォームの `"12"` のようにテキストで送信した数値も受け付けます。たとえば、このフォームは1〜100個の注文と、任意の0〜5の評価を受け付けます。

```go
type StoreOrder struct {
	Quantity int      `json:"quantity"`
	Rating   *float64 `json:"rating"`
}

func (f *StoreOrder) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Quantity, rule.Required, rule.Min(1), rule.Max(100)),
		rule.Field(&f.Rating, rule.Between(0, 5)),
	)
}
```

<a name="comparing-numeric-fields"></a>
<!-- `GT`, `GTE`, `LT`, and `LTE` always take a pointer to another field, never a literal number. Use `Min`, `Max`, or `Between` for a fixed limit. A comparison fails when the other field is missing, so add `rule.Required` to that field if clients must send it: -->
`GT`、`GTE`、`LT`、`LTE` は常に別のフィールドへのポインタを受け取り、数値リテラルは受け取りません。固定の制限には `Min`、`Max`、`Between` を使います。相手のフィールドが欠落すると比較は失敗するため、クライアントが必ず送信すべきフィールドには `rule.Required` を追加します。

```go
type PriceRange struct {
	Minimum int `json:"minimum"`
	Maximum int `json:"maximum"`
}

func (f *PriceRange) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Minimum, rule.Required, rule.Min(0)),
		rule.Field(&f.Maximum, rule.Required, rule.GTE(&f.Minimum)),
	)
}
```

<a name="decimal-places-and-multiples"></a>
<!-- #### Decimal places and multiples -->
#### Decimal places and multiples

<!-- `Decimal` counts the decimal places the user wrote. With `rule.Decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. `MultipleOf` divides exactly, without a float's rounding, so `rule.MultipleOf(0.01)` passes `"19.99"`. Add `rule.Min(0)` if a price can't be negative: -->
`Decimal` はユーザーが記述した小数桁数を数えます。`rule.Decimal(2)` では `"12.50"` が合格し、`"12"`、`"12.5"`、`"12.500"` は失敗します。`MultipleOf` は浮動小数点数の丸めを行わずに正確に割るため、`rule.MultipleOf(0.01)` は `"19.99"` を合格にします。価格を負にできない場合は、`rule.Min(0)` を追加します。

```go
package products

import (
	"go.laravel.com/numeric"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type StoreProduct struct {
	Price    numeric.Decimal `json:"price"`
	Quantity int             `json:"quantity"`
}

func (f *StoreProduct) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Price, rule.Required, rule.Decimal(2), rule.Min(0)),
		rule.Field(&f.Quantity, rule.Required, rule.MultipleOf(12)),
	)
}
```

<!-- For money and other exact amounts, declare the field as a `numeric.Decimal` rather than a `float64`. `Validate` reads form text and JSON numbers into a `numeric.Decimal` without rounding them, and a `float64` field receives an approximate value. -->
金額などの正確な数量には、フィールドを `float64` ではなく `numeric.Decimal` として宣言します。`Validate` はフォームのテキストやJSONの数値を丸めずに `numeric.Decimal` として読み取り、`float64` のフィールドは近似値を受け取ります。

<a name="dates-and-times"></a>
<!-- ### Dates and times -->
### Dates and times

<!--
| Rule | Passes when the value is |
| --- | --- |
| `Date` | A real calendar date (for example, `2024-02-29`) |
| `DateTime` | A timestamp with seconds and a UTC offset (for example, `2024-02-29T09:30:00Z`) |
| `DateFormat("02/01/2006")` | Text in one of the layouts |
| `Timezone` | A time zone name (for example, `America/Chicago`) |
| `After(&f.StartsOn)` | After another field's date or time, or after a fixed `date.Date` or `time.Time` |
| `AfterOrEqual(&f.StartsOn)` | On or after another field's date or time, or a fixed `date.Date` or `time.Time` |
| `Before(&f.EndsOn)` | Before another field's date or time, or before a fixed `date.Date` or `time.Time` |
| `BeforeOrEqual(&f.EndsOn)` | On or before another field's date or time, or a fixed `date.Date` or `time.Time` |
| `DateEquals(&f.StartsOn)` | The same as another field's date or time, or a fixed `date.Date` or `time.Time` |
| `AfterToday` | A date after today |
| `TodayOrAfter` | Today or a later date |
| `BeforeToday` | A date before today |
| `TodayOrBefore` | Today or an earlier date |
-->
| ルール | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `Date` | 実在する暦日（例：`2024-02-29`） |
| `DateTime` | 秒と UTC オフセットを含むタイムスタンプ（例：`2024-02-29T09:30:00Z`） |
| `DateFormat("02/01/2006")` | いずれかのレイアウトに従ったテキスト |
| `Timezone` | タイムゾーン名（例：`America/Chicago`） |
| `After(&f.StartsOn)` | 別のフィールドの日付または時刻より後、または固定の `date.Date` または `time.Time` より後である |
| `AfterOrEqual(&f.StartsOn)` | 別のフィールドの日付または時刻、あるいは固定の `date.Date` または `time.Time` と同じか、それより後である |
| `Before(&f.EndsOn)` | 別のフィールドの日付または時刻より前、または固定の `date.Date` または `time.Time` より前である |
| `BeforeOrEqual(&f.EndsOn)` | 別のフィールドの日付または時刻、あるいは固定の `date.Date` または `time.Time` 以前である |
| `DateEquals(&f.StartsOn)` | 別のフィールドの日付または時刻、あるいは固定の `date.Date` または `time.Time` と同じである |
| `AfterToday` | 今日より後の日付 |
| `TodayOrAfter` | 今日以降の日付 |
| `BeforeToday` | 今日より前の日付 |
| `TodayOrBefore` | 今日またはそれ以前の日付 |

<!-- An HTML `<input type="date">` submits a date like `2024-02-29`. Declare the field as a [`date.Date`](time.md#calendar-dates) from `go.laravel.com/date`, and Laravel checks that the value is a real calendar date, as the `Date` rule does. Your handler then receives a typed date: -->
HTML の `<input type="date">` は、`2024-02-29` のような日付を送信します。フィールドを `go.laravel.com/date` の [`date.Date`](time.md#calendar-dates) として宣言すると、Laravel は `Date` ルールと同様に、値が実在する暦日であることを確認します。ハンドラーは型付きの日付を受け取ります:

```go
package bookings

import (
	"go.laravel.com/date"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type StoreBooking struct {
	StartsOn date.Date `json:"starts_on"`
	EndsOn   date.Date `json:"ends_on"`
}

func (f *StoreBooking) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.StartsOn, rule.Required, rule.TodayOrAfter),
		rule.Field(&f.EndsOn, rule.Required, rule.AfterOrEqual(&f.StartsOn)),
	)
}
```

<!-- In this example, a guest may book a stay that starts today or later, and ends on or after the day it starts. Laravel compares dates with today's date in UTC, from the application's clock, so today may already be tomorrow for a user in another part of the world. A test may move today with the test client's [`TravelTo`](testing.md#time-travel). -->
この例では、ゲストは今日以降に始まり、開始日以降に終わる滞在を予約できます。Laravelはアプリケーションの時計によるUTCの今日の日付で比較するため、世界の別の地域のユーザーにとっては今日がすでに明日である場合があります。テストでは、テストクライアントの [`TravelTo`](testing.md#time-travel) で今日の日付を変更できます。

<!-- `Timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. Declare the field as a `string`, and pass it to `time.LoadLocation` when you'd like to show a time in the user's time zone. For example, `date.TodayIn(r, loc)` returns the current date in that zone. To learn more, check out the dates and time guide's section on [timezones](time.md#timezones). -->
`Timezone` は `America/Chicago` や `UTC` など、IANAタイムゾーンデータベースの名前を受け付けます。フィールドを `string` として宣言し、ユーザーのタイムゾーンで時刻を表示する際に `time.LoadLocation` に渡します。たとえば、`date.TodayIn(r, loc)` はそのタイムゾーンの現在の日付を返します。詳しくは、日付と時刻ガイドの [timezones](time.md#timezones) を参照してください。

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `DateTime` requires an RFC 3339 timestamp with seconds and a UTC offset (`2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`). A `time.Time` field checks this format on its own, as the `DateTime` rule does, and your handler receives the moment in time the value describes. When a rule like `After` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`DateTime` には、秒と UTC オフセット（`2024-02-29T09:30:00Z` または `2024-02-29T09:30:00-05:00`）を含む RFC 3339 のタイムスタンプが必要です。`time.Time` フィールドは、`DateTime` ルールと同様に、この形式を自動的に検証し、ハンドラーはその値が表す時点を受け取ります。`After` のようなルールで 2 つのタイムスタンプを比較する場合、記述された時計上の時刻ではなく、それぞれが表す時点を比較します。たとえば、ニューヨークの 9:30 は UTC の 14:30 なので、`2024-02-29T09:30:00-05:00` は `2024-02-29T10:00:00Z` より後になります:

```go
type StoreAppointment struct {
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
}

func (f *StoreAppointment) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required, rule.After(&f.StartsAt)),
	)
}
```

<!--
> [!NOTE]
> An HTML `<input type="datetime-local">` submits a time without an offset (like `2024-02-29T09:30`), so a `time.Time` field can't read it. Declare the field as a `string` with `rule.DateFormat("2006-01-02T15:04")`, and parse it in your handler with `time.ParseInLocation` and the time zone you choose.
-->
> [!NOTE]
> HTML の `<input type="datetime-local">` はオフセットのない時刻（`2024-02-29T09:30` など）を送信するため、`time.Time` フィールドでは読み取れません。フィールドを `string` として宣言して `rule.DateFormat("2006-01-02T15:04")` を指定し、ハンドラー内で `time.ParseInLocation` と選択したタイムゾーンを使って解析してください。

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `Date` and `DateTime` rules accept only the standard formats that a browser's date inputs and most APIs send (`2024-02-29`). Sometimes dates arrive in another format, like a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `DateFormat` instead, with the layout you expect, written for [`time.Parse`](https://pkg.go.dev/time#pkg-constants) (for example, `02/01/2006`). The text must be a real date in exactly that layout, so `02/01/2006` rejects both `29/02/2023` and `1/02/2024`. -->
`Date` ルールと `DateTime` ルールは、ブラウザーの日付入力やほとんどの API が送信する標準形式（`2024-02-29`）のみを受け付けます。ユーザーが通常のテキスト入力に `29/02/2024` と入力する誕生日のように、日付が別の形式で届くこともあります。そのようなフィールドには、代わりに `DateFormat` を使い、想定するレイアウトを [`time.Parse`](https://pkg.go.dev/time#pkg-constants) 用の形式（たとえば `02/01/2006`）で指定してください。テキストはそのレイアウトに厳密に従った実在する日付でなければならないため、`02/01/2006` は `29/02/2023` と `1/02/2024` の両方を拒否します。

<!-- Since the text isn't in a standard format, declare the field as a `string`, and parse it into a date after validation: -->
テキストが標準形式ではないため、フィールドを `string` として宣言し、バリデーション後に日付に解析してください:

```go
package profile

import (
	"time"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdateProfile struct {
	Birthday string `json:"birthday"`
}

func (f *UpdateProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Birthday, rule.Required, rule.DateFormat("02/01/2006")),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateProfile]()
	if err != nil {
		return web.Fail(err)
	}

	birthday, err := time.Parse("02/01/2006", form.Birthday)
	if err != nil {
		return web.Fail(err)
	}

	// Store the birthday...

	return web.Back()
}
```

<!-- The date comparison rules, including `After` and `TodayOrAfter`, read a field in its own `DateFormat`, so you may compare dates that arrive in another format too: -->
`After`や`TodayOrAfter`などの日付比較ルールは、各フィールドをそれぞれの`DateFormat`で読み取るため、別の形式で渡された日付も比較できます。

```go
type StoreBooking struct {
	StartsOn string `json:"starts_on"`
	EndsOn   string `json:"ends_on"`
}

func (f *StoreBooking) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.StartsOn, rule.Required, rule.DateFormat("02/01/2006")),
		rule.Field(&f.EndsOn, rule.Required, rule.DateFormat("02/01/2006"), rule.After(&f.StartsOn)),
	)
}
```

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!--
| Rule | Passes when the value is |
| --- | --- |
| `Email` | An email address |
| `URL` | An `http` or `https` URL |
| `URLSchemes("https", "wss")` | A URL with one of the schemes |
| `UUID` | A UUID in its hyphenated form |
| `UUIDVersion(7)` | A UUID of version 7 |
| `ULID` | A ULID |
| `IP` | An IPv4 or IPv6 address |
| `IPv4` | An IPv4 address |
| `IPv6` | An IPv6 address |
| `MACAddress` | A MAC address |
| `HexColor` | A color like `#1e90ff` |
| `JSON` | JSON text |
| `Base64` | Padded Base64 text |
| `Regex("^[A-Z]{3}$")` | Text that matches the pattern |
| `NotRegex("(?i)admin")` | Text that doesn't match the pattern |
-->
| ルール | 値が次の場合に検証に合格 |
| --- | --- |
| `Email` | メールアドレスである場合 |
| `URL` | `http` または `https` の URL |
| `URLSchemes("https", "wss")` | 指定されたスキームのいずれかを使用する URL |
| `UUID` | ハイフン付き形式の UUID |
| `UUIDVersion(7)` | バージョン 7 の UUID |
| `ULID` | ULIDである |
| `IP` | IPv4またはIPv6アドレス |
| `IPv4` | IPv4 アドレス |
| `IPv6` | IPv6アドレス |
| `MACAddress` | MACアドレス |
| `HexColor` | `#1e90ff` のような色 |
| `JSON` | JSONテキスト |
| `Base64` | パディング付きのBase64テキスト |
| `Regex("^[A-Z]{3}$")` | パターンに一致するテキスト |
| `NotRegex("(?i)admin")` | パターンに一致しないテキスト |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
たとえば、このフォームでは、連絡先のメールアドレス、任意のウェブサイト、および HTTPS を使用する必要があるコールバック URL を検証します。

```go
type UpdateContact struct {
	Email    string `json:"email"`
	Website  string `json:"website"`
	Callback string `json:"callback"`
}

func (f *UpdateContact) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Website, rule.URL),
		rule.Field(&f.Callback, rule.URLSchemes("https")),
	)
}
```

<!-- For an IP address, you may declare the field as a `netip.Addr` instead of using the `IP` rule. Laravel checks the value's format as the rule would, and shows the rule's error message when the format is wrong. Your handler then receives the parsed address. -->
IPアドレスには、`IP` ルールの代わりにフィールドを `netip.Addr` として宣言できます。Laravelはルールと同じように値の形式を確認し、不正な形式ならそのルールのエラーメッセージを表示します。ハンドラは解析済みのアドレスを受け取ります。

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use Go's [`regexp` syntax](https://pkg.go.dev/regexp/syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `^` and `$` to match the whole value: -->
パターンには、`/` 区切り文字なしでGoの [`regexp` syntax](https://pkg.go.dev/regexp/syntax) を使います。テキスト内のどの位置でも一致するため、値全体を一致させるには `^` と `$` で固定します。

```go
rule.Field(&f.SKU, rule.Required, rule.Regex(`^[A-Z]{3}-[0-9]{4}$`))
```

<!-- Go's `regexp` syntax doesn't support look-around or backreferences. -->
Goの `regexp` 構文は、先読み・後読みや後方参照をサポートしません。

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

<!--
| Rule | Passes when the field is |
| --- | --- |
| `Required` | Present and not empty. `0` and `false` pass |
| `Filled` | Not empty, if it's present |
| `Present` | Present, even if empty |
| `Missing` | Absent. Even a `null` fails |
| `Prohibited` | Absent or empty |
| `Accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"` |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |
-->
| ルール | フィールドが次の条件を満たす場合に合格 |
| --- | --- |
| `Required` | 存在し、空でない。`0` と `false` は検証に合格する |
| `Filled` | 存在する場合は、空ではない |
| `Present` | 空であっても存在する |
| `Missing` | 存在しない。`null`であっても検証に失敗する |
| `Prohibited` | 存在しない、または空である |
| `Accepted` | `"yes"`、`"on"`、`"1"`、`1`、`true`、または`"true"` |
| `Declined` | `"no"`、`"off"`、`"0"`、`0`、`false`、または`"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `Prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when a condition holds, check out [conditional rules](#conditional-rules). -->
空の値とは、`null`、空のテキスト、または空のリストです。他のルールとは異なり、これらのルールは存在しないフィールドや空のフィールドもチェックします。いずれかのルールで検証に失敗すると、Laravel はそのフィールドの後続のルールをスキップします。この動作をしない唯一のルールは `Prohibited` です。ユーザーが送信すべきでないフィールドの形式も不正な場合、ユーザーには両方のエラーが表示されます。条件を満たす場合にのみ適用されるルールについて詳しくは、[conditional rules](#conditional-rules) を参照してください。

<!-- Use `Accepted` for a checkbox that the user must tick, like accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so an optional checkbox needs no rule: its `bool` field is `false` when the box isn't checked: -->
利用規約への同意など、ユーザーが必ずチェックする必要のあるチェックボックスには `Accepted` を使用します。ブラウザーはチェックされていないチェックボックスを一切送信しないため、任意のチェックボックスにルールは不要です。チェックされていない場合、その `bool` フィールドは `false` になります。

```go
package auth

import (
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type Register struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	Terms      bool   `json:"terms"`
	Newsletter bool   `json:"newsletter"`
}

func (f *Register) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
		rule.Field(&f.Terms, rule.Accepted),
	)
}
```

<a name="database-records"></a>
<!-- ### Database records -->
### Database records

<!-- `model.Unique` checks that no row of a [model's](models.md) table already has the submitted value (for example, a slug or email address that's already taken). `model.Exists` checks that some row of a model's table has the submitted value (like the ID of a category the user picked): -->
`model.Unique` は、[model's](models.md) テーブルのどの行にも送信された値がまだ存在しないことをチェックします（たとえば、すでに使用されているスラッグやメールアドレス）。`model.Exists` は、モデルのテーブルのいずれかの行に送信された値が存在することをチェックします（ユーザーが選択したカテゴリーの ID など）。

```go
type StorePost struct {
	Slug       string  `json:"slug"`
	CategoryID int64   `json:"category_id"`
	TagIDs     []int64 `json:"tag_ids"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Slug, rule.Required, rule.Max(255), model.Unique[models.Post]()),
		rule.Field(&f.CategoryID, rule.Required, model.Exists[models.Category]()),
		rule.Field(&f.TagIDs, rule.Max(20), rule.Each(model.Exists[models.Tag]())),
	)
}
```

<!-- When you omit the column name, `model.Unique` checks the column matching the validated field's name (`slug` for `Slug`), and `model.Exists` checks the model's `ID` column (`id`). If the form field and column have different names, pass the column name explicitly: -->
カラム名を省略すると、`model.Unique` は検証するフィールド名に対応するカラム（`Slug` なら `slug`）を、`model.Exists` はモデルの `ID` カラム（`id`）を確認します。フォームのフィールドとカラムの名前が異なる場合は、カラム名を明示的に渡します。

```go
rule.Field(&f.NewEmail, rule.Required, rule.Email, model.Unique[models.User]("email")),
rule.Field(&f.CategorySlug, rule.Required, model.Exists[models.Category]("slug")),
```

<!-- Both rules check column names against the model's struct fields, so a misspelled column panics right away. -->
どちらのルールもカラム名をモデルの構造体フィールドと照合するため、カラム名を誤記するとすぐにパニックになります。

<!-- For a table without a model, pass the table name and column name to `rule.Unique` or `rule.Exists`: -->
モデルのないテーブルでは、`rule.Unique` または `rule.Exists` にテーブル名とカラム名を渡します。

```go
rule.Field(&f.Slug, rule.Required, rule.Max(255), rule.Unique("posts", "slug")),
rule.Field(&f.CategoryID, rule.Required, rule.Exists("categories", "id")),
```

<!-- Both pairs of rules query the request's [database](database.md), inside the request's transaction when it has one. When they fail, the user sees messages such as "The slug has already been taken." and "The selected category id is invalid." -->
どちらの組のルールもリクエストの [database](database.md) を問い合わせ、トランザクションがある場合はその中で実行します。失敗すると、"The slug has already been taken."や "The selected category id is invalid."などのメッセージをユーザーに表示します。

<!-- Each rule checks one value. To check each ID in a list, put `model.Exists` inside `rule.Each`, as `TagIDs` does in this example. That runs one query per item, so limit how many items the list may hold with `rule.Max`. -->
各ルールは 1 つの値をチェックします。リスト内の各 ID をチェックするには、この例の `TagIDs` のように、`model.Exists` を `rule.Each` の中に配置します。これにより項目ごとに 1 回のクエリが実行されるため、`rule.Max` でリストに含められる項目数を制限してください。

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL and SQLite compare text exactly. For fields whose casing you want to normalize before validation and storage (like email addresses), add `transform:"lowercase"` as [Transforming input fields](#transforming-input-fields) describes. When you want to keep the user's original casing (for example, a username or display name) while still rejecting case-insensitive duplicates across every database, call `IgnoreCase()` on `model.Unique` or `rule.Unique`: -->
比較はカラムの照合順序に従います。大文字と小文字を区別しない照合順序を持つ MySQL のカラムでは、行に `taylor@example.com` が含まれている場合に `Taylor@example.com` が見つかりますが、PostgreSQL と SQLite はテキストを完全一致で比較します。メールアドレスなど、検証と保存の前に大文字と小文字を正規化したいフィールドには、[Transforming input fields](#transforming-input-fields) の説明に従って `transform:"lowercase"` を追加してください。ユーザーが入力した元の大文字と小文字を保持しながら（ユーザー名や表示名など）、すべてのデータベースで大文字と小文字を区別せずに重複を拒否したい場合は、`model.Unique` または `rule.Unique` で `IgnoreCase()` を呼び出します。

```go
rule.Field(&f.Username, rule.Required, model.Unique[models.User]().IgnoreCase())
```

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `Unique` rule reports it as taken. Use `Ignore` to skip a given model or ID from the check. In this example, the route runs behind the [`auth.Authenticate` middleware](authentication.md#protecting-routes), so `Rules` reads the logged-in user from the request and ignores their row: -->
ユーザーがプロフィールを更新するとき、現在のメールアドレスはすでに `users` テーブルにあるため、通常の `Unique` ルールは使用済みと判断します。`Ignore` で指定したモデルまたはIDを検査から除外します。この例のルートは [`auth.Authenticate` middleware](authentication.md#protecting-routes) を通るため、`Rules` はリクエストからログインユーザーを読み取り、その行を除外します。

```go
package profile

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateEmail struct {
	Email string `json:"email"`
}

func (f *UpdateEmail) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()

	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.User]().Ignore(user),
		),
	), nil
}
```

<!-- `model.Unique`'s `Ignore` accepts either the model (value or pointer) or its raw ID, and skips the row matching the model's ID column. On `rule.Unique`, `Ignore` takes the ID and skips the row whose `id` column matches. A page that edits another record has the same problem: on `PUT /teams/{team}`, the team's own row already holds its current name, so pass the team instead, as the [`RenameTeam` form](#adding-rules-in-the-handler) does. -->
`model.Unique` の `Ignore` は、モデルの値やポインタ、または生のIDを受け取り、モデルのIDカラムが一致する行を除外します。`rule.Unique` の `Ignore` はIDを受け取り、`id` カラムが一致する行を除外します。別のレコードを編集するページも同様で、`PUT /teams/{team}` ではチーム自身の行に現在の名前があるため、[`RenameTeam` form](#adding-rules-in-the-handler) のようにチームを渡します。

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, like categories that haven't been archived. `Where` limits a `Unique` or `Exists` rule to the rows whose column holds a value, or is null when the value is `nil`. For example, this rule only accepts categories that aren't archived: -->
アーカイブされていないカテゴリーなど、一部の行だけを対象にすべき場合があります。`Where` は、`Unique` または `Exists` ルールの対象を、カラムに指定した値が含まれる行、または値が `nil` の場合はカラムが null の行に制限します。たとえば、次のルールはアーカイブされていないカテゴリーのみを受け入れます。

```go
rule.Field(&f.CategoryID,
	rule.Required,
	model.Exists[models.Category]().Where("archived_at", nil),
)
```

<!-- For conditions that `Where` can't express, `WhereGroup` takes a function that adds them to a [model query](models.md#filtering-models) (or a `*db.Query` on `rule.Unique` and `rule.Exists`). Laravel puts the conditions in parentheses, so an `OrWhere` stays inside them. For example, in a `Rules` method that takes the request, this rule accepts a public category or one the user owns: -->
`Where` で表せない条件には、[model query](models.md#filtering-models)（`rule.Unique` と `rule.Exists` では `*db.Query`）に条件を追加する関数を `WhereGroup` に渡します。Laravelは条件を括弧で囲むため、`OrWhere` もその中にとどまります。たとえば、リクエストを受け取る `Rules` メソッドで、次のルールは公開カテゴリまたはユーザー所有のカテゴリを受け付けます。

```go
user := r.User[models.User]()

categories := model.Exists[models.Category]().WhereGroup(
	func(q *model.Builder[models.Category]) *model.Builder[models.Category] {
		return q.WhereEq("visibility", "public").OrWhereEq("owner_id", user.ID)
	},
)
```

<!-- When a condition needs a route parameter, build the rules from the request. Here, an invitation's email must be unique within the team in the route, not across all teams: -->
条件にルートパラメータが必要な場合は、リクエストからルールを構成します。ここでは、招待先メールアドレスは全チームではなく、ルートが示すチーム内で一意である必要があります。

```go
package invitations

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreInvitation struct {
	Email string `json:"email"`
}

func (f *StoreInvitation) Rules(r *web.Request) (validation.Rules, error) {
	team, err := r.PathInt("team")
	if err != nil {
		return validation.Rules{}, err
	}

	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.Member]().Where("team_id", team),
		),
	), nil
}

// POST /teams/{team}/invitations
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreInvitation]()
	if err != nil {
		return web.Fail(err)
	}

	// Send the invitation to form.Email...

	return web.Back()
}
```

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- Use `rule.Password` on forms that accept a new password, such as registration or password reset: -->
登録やパスワードリセットなど、新しいパスワードを受け付けるフォームには `rule.Password` を使います。

```go
package auth

import (
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type Register struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *Register) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Password, hash.Password, rule.Confirmed),
	)
}
```

<!-- By default, `rule.Password` requires at least 8 characters. To configure your application's password requirements in one place, set `Password` on `laravel.Options` in `bootstrap/app.go`: -->
デフォルトでは、`rule.Password` は8文字以上を要求します。アプリケーションのパスワード要件を1か所で設定するには、`bootstrap/app.go` の `laravel.Options` で `Password` を設定します。

```go
return laravel.Options{
	// ...
	Password: rule.Password.Min(8).Letters().MixedCase().Numbers(),
}
```

<!--
| Method | Requires |
| --- | --- |
| `Min(8)` | At least 8 characters |
| `Max(64)` | At most 64 characters |
| `Letters()` | At least one letter |
| `MixedCase()` | At least one uppercase and one lowercase letter |
| `Numbers()` | At least one number |
| `Symbols()` | At least one symbol, punctuation character, or space |
-->
| メソッド | 要件 |
| --- | --- |
| `Min(8)` | 8 文字以上 |
| `Max(64)` | 最大64文字 |
| `Letters()` | 少なくとも1文字の英字 |
| `MixedCase()` | 大文字と小文字をそれぞれ1文字以上 |
| `Numbers()` | 少なくとも1つの数字 |
| `Symbols()` | 記号、句読点、またはスペースを少なくとも1文字 |

<!-- If a specific form needs different requirements than your application defaults (for example, an admin password requiring 12 characters and a symbol), chain those methods directly onto `rule.Password` on that field: -->
特定のフォームでアプリケーションのデフォルトとは異なる要件が必要な場合（たとえば、12文字と記号を必要とする管理者パスワード）、そのフィールドの`rule.Password`にこれらのメソッドを直接チェーンします：

```go
rule.Field(&f.Password, rule.Required, rule.Password.Min(12).Symbols(), hash.Password, rule.Confirmed)
```

<!-- A password that misses more than one requirement reports a message for each one. Call `Message` to replace them with a single message. -->
パスワードが複数の要件を満たさない場合は、要件ごとにメッセージを報告します。1つのメッセージに置き換えるには、`Message` を呼び出します。

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `auth.CurrentPassword` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`auth.CurrentPassword` は、フィールドがログインユーザーのパスワードと一致するかを確認します。ユーザーのパスワードやメールアドレスを変更するフォームに使います。

```go
package profile

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (f *UpdatePassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required, auth.CurrentPassword),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. It reads the user from the session or a [request guard](authentication.md#stateless-authentication). -->
このルールは、パスワードが誤っている場合もゲストの場合も "The password is incorrect."で失敗します。ユーザーはセッションまたは [request guard](authentication.md#stateless-authentication) から読み取ります。

<!-- Give every new password the [`hash.Password`](hashing.md#password-length) rule, as this form does. It keeps the password within the 72 bytes that bcrypt hashes. -->
このフォームのように、すべての新しいパスワードに [`hash.Password`](hashing.md#password-length) ルールを指定します。これにより、パスワードをbcryptがハッシュする72バイト以内に収めます。

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- To validate an [uploaded file](requests.md#files), declare it as a `*web.Upload` field and give the field the file's rules. Your handler then receives the file in the validated struct, so it may store the file. For example, say your `User` model has an `avatar_path` column: -->
[uploaded file](requests.md#files) を検証するには、`*web.Upload` フィールドとして宣言してファイルのルールを指定します。ハンドラは検証済みの構造体でファイルを受け取り、保存できます。たとえば、`User` モデルに `avatar_path` カラムがあるとします。

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateProfile struct {
	Name   string      `json:"name"`
	Avatar *web.Upload `json:"avatar"`
	Resume *web.Upload `json:"resume"`
}

func (f *UpdateProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
		rule.Field(&f.Resume, rule.Mimes("pdf"), rule.Max(10240)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateProfile]()
	if err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"avatar_path": path}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- A `*web.Upload` field is `nil` when the request sends no file, so the optional `Resume` field needs no extra rule. For an `<input type="file" name="photos[]" multiple>`, declare the field as a `[]*web.Upload`. Rules outside `rule.Each` count the files, and rules inside `rule.Each` check each file: `rule.Field(&f.Photos, rule.Max(5), rule.Each(rule.Image, rule.Max(5120)))`. -->
`*web.Upload`フィールドは、リクエストでファイルが送信されない場合に`nil`になるため、省略可能な`Resume`フィールドには追加のルールは必要ありません。`<input type="file" name="photos[]" multiple>`の場合は、フィールドを`[]*web.Upload`として宣言します。`rule.Each`の外側のルールはファイル数を数え、`rule.Each`の内側のルールは各ファイルをチェックします：`rule.Field(&f.Photos, rule.Max(5), rule.Each(rule.Image, rule.Max(5120)))`。

<!--
| Rule | Passes when the field is |
| --- | --- |
| `File` | An uploaded file |
| `Image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `Mimes("pdf", "video/*")` | A file of one of these types, named by extension (`pdf`) or by MIME type (`video/*` for any video) |
| `Extensions("csv")` | A file whose name has one of these extensions |
| `Min(10)` | A file of at least 10 kilobytes |
| `Max(2048)` | A file of at most 2,048 kilobytes |
-->
| ルール | フィールドが次の条件を満たす場合に検証に合格 |
| --- | --- |
| `File` | アップロードされたファイル |
| `Image` | JPEG、PNG、GIF、BMP、または WebP 形式の画像 |
| `Mimes("pdf", "video/*")` | 拡張子（`pdf`）または MIME タイプ（任意の動画には `video/*`）で指定された、いずれかの種類のファイルである |
| `Extensions("csv")` | ファイル名の拡張子が指定された拡張子のいずれかであるファイル |
| `Min(10)` | 10 キロバイト以上のファイル |
| `Max(2048)` | 2,048 キロバイト以下のファイル |

<!-- `Image` and `Mimes` check the file's contents, not the name the user gave it or the type the browser claims, so a renamed executable fails `Image`. SVG fails `Image`, because an SVG can carry scripts. -->
`Image` と `Mimes` は、ユーザーが付けた名前やブラウザーが申告する種類ではなく、ファイルの内容を確認するため、名前を変更した実行可能ファイルは `Image` に合格しません。SVG にはスクリプトを含められるため、SVG は `Image` に合格しません。

<!-- `Extensions` only looks at the end of the file's name (`.csv`), so it can't tell whether a file named `contacts.csv` really is a CSV. Pair `Extensions` with `Mimes` when the format matters. -->
`Extensions` はファイル名の末尾 (`.csv`) だけを見るため、`contacts.csv` という名前のファイルが実際に CSV かどうかは判断できません。形式が重要な場合は、`Extensions` と `Mimes` を組み合わせてください。

<!-- By default, a request may be up to 16 MiB and upload at most 20 files, and Laravel rejects a larger form before validation reads it. To accept larger files on a route, check out the routing guide's section on [request limits](routing.md#request-limits). -->
デフォルトでは、リクエストのサイズは最大 16 MiB、アップロードできるファイル数は最大 20 個で、Laravel はこれを超えるフォームをバリデーションで読み込む前に拒否します。ルートでより大きなファイルを受け付けるには、ルーティングガイドの [request limits](routing.md#request-limits) のセクションを参照してください。

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Because `Validate` binds the request into your struct before calling `Rules`, pass any Go condition to `rule.When`: -->
別のフィールドが特定の値のときだけ意味を持つフィールドがあります。顧客が配送を希望する場合は配送先住所が必須で、その場合に受け取りの指示は意味を持ちません。`Validate` は `Rules` を呼ぶ前にリクエストを構造体にバインドするため、`rule.When` に任意のGoの条件を渡せます。

```go
type StoreShipment struct {
	Delivery    string `json:"delivery"`
	Address     string `json:"address"`
	PickupNotes string `json:"pickup_notes"`
}

func (f *StoreShipment) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Delivery, rule.Required, rule.In("ship", "pickup")),
		rule.Field(&f.Address, rule.When(f.Delivery == "ship", rule.Required)),
		rule.Field(&f.PickupNotes, rule.When(f.Delivery == "ship", rule.Prohibited)),
	)
}
```

<!-- `rule.When` applies its rules only when the condition is `true`, and skips them when it's `false`. You may pass several rules to `rule.When`, including `rule.Bail` or `rule.Each`, and write any Go expression for the condition. -->
`rule.When` は条件が `true` の場合にのみルールを適用し、`false` の場合はスキップします。`rule.When` には `rule.Bail` や `rule.Each` を含む複数のルールを渡すことができ、条件には任意の Go 式を記述できます。

<!-- Because `r.Bind` decodes form checkboxes (`"on"`, `"yes"`, `"1"`) and JSON booleans into `bool` fields, you may check a checkbox field directly with `rule.When(f.Gift, rule.Required)`. To check whether a field was sent at all, declare it as [`validation.Sometimes`](#fields-a-request-may-leave-out) and check `f.Email.Present`. To check a field inside an optional nested struct pointer, guard against `nil` first: -->
`r.Bind` はフォームのチェックボックス (`"on"`、`"yes"`、`"1"`) と JSON の真偽値を `bool` フィールドにデコードするため、`rule.When(f.Gift, rule.Required)` でチェックボックスのフィールドを直接確認できます。フィールドがそもそも送信されたかどうかを確認するには、[`validation.Sometimes`](#fields-a-request-may-leave-out) として宣言し、`f.Email.Present` を確認してください。省略可能なネストした構造体へのポインターの内部にあるフィールドを確認するには、まず `nil` でないことを確認してください:

```go
rule.Field(&f.Phone,
	rule.When(f.Billing != nil && f.Billing.Country == "US", rule.Required),
)
```

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, like the shipping and billing addresses of a checkout. A JSON client sends each address as an object (`{"shipping": {"city": "Chicago"}}`), and an HTML form names the address's fields with brackets (`<input name="shipping[city]">`). Laravel reads both into the same struct. -->
購入手続きの配送先住所と請求先住所のように、リクエストが関連するフィールドをオブジェクト内にネストする場合があります。JSON クライアントは各住所をオブジェクト (`{"shipping": {"city": "Chicago"}}`) として送信し、HTML フォームは角括弧を使って住所のフィールドに名前を付けます (`<input name="shipping[city]">`)。Laravel はどちらも同じ構造体に読み込みます。

<!-- To validate a nested object, declare it as its own struct and give that struct a `Rules` method of its own. Laravel checks every `Address` inside a validated form with those rules alongside the form's own `Rules` method: -->
ネストしたオブジェクトを検証するには、独立した構造体として宣言し、その構造体に専用の `Rules` メソッドを定義してください。Laravel は、フォーム自体の `Rules` メソッドに加えて、これらのルールで検証対象のフォーム内のすべての `Address` を確認します:

```go
type Checkout struct {
	Email    string   `json:"email"`
	Shipping Address  `json:"shipping"`
	Billing  *Address `json:"billing"`
}

func (c *Checkout) Rules() validation.Rules {
	return validation.For(c,
		rule.Field(&c.Email, rule.Required, rule.Email),
	)
}

type Address struct {
	Street  string `json:"street"`
	City    string `json:"city"`
	Country string `json:"country"`
	State   string `json:"state"`
}

func (a *Address) Rules() validation.Rules {
	return validation.For(a,
		rule.Field(&a.Street, rule.Required, rule.Max(255)),
		rule.Field(&a.City, rule.Required),
		rule.Field(&a.Country, rule.Required, rule.Size(2)),
		rule.Field(&a.State, rule.When(a.Country == "US", rule.Required)),
	)
}
```

<!-- If the shipping address is missing its city, Laravel reports the error under `shipping.city`, so your form can show it next to the right input. Laravel runs `Address`'s `Rules` method on each bound address, so `a.Country == "US"` checks that address's own country. `Billing` is a pointer, so a customer may leave out the billing address to be billed at the shipping address. When the request does include a billing address, Laravel checks it with the same `Address` rules. -->
配送先住所に市区町村がない場合、Laravel は `shipping.city` にエラーを報告するため、フォームで対応する入力欄の横にエラーを表示できます。Laravel はバインドされた各住所に対して `Address` の `Rules` メソッドを実行するため、`a.Country == "US"` はその住所自体の国を確認します。`Billing` はポインターなので、顧客は請求先住所を省略して配送先住所で請求を受けることができます。リクエストに請求先住所が含まれている場合、Laravel は同じ `Address` のルールでその住所を確認します。

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- Many forms send lists, such as the items in an order or the tags on a post. A slice of a struct with its own `Rules` method (like `[]OrderItem`) validates every item with those rules. For a list of text, numbers, or other single values, put the rules for each item inside `rule.Each`: -->
多くのフォームは、注文の商品や投稿のタグなどのリストを送信します。独自の `Rules` メソッドを持つ構造体のスライス（`[]OrderItem` など）では、そのルールで各項目を検証します。テキスト、数値、その他の単一の値のリストでは、各項目のルールを `rule.Each` 内に記述します。

```go
type StoreOrder struct {
	Items []OrderItem `json:"items"`
	Tags  []string    `json:"tags"`
}

func (f *StoreOrder) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Items, rule.Required, rule.Max(50)),
		rule.Field(&f.Tags,
			rule.Max(10),
			rule.Each(rule.Required, rule.Max(50), rule.Distinct),
		),
	)
}

type OrderItem struct {
	ProductID int64   `json:"product_id"`
	Quantity  int     `json:"quantity"`
	Price     float64 `json:"price"`
	Cost      float64 `json:"cost"`
}

func (i *OrderItem) Rules() validation.Rules {
	return validation.For(i,
		rule.Field(&i.ProductID, rule.Required, model.Exists[models.Product]()),
		rule.Field(&i.Quantity, rule.Required, rule.Between(1, 99)),
		rule.Field(&i.Price, rule.GT(&i.Cost)),
	)
}
```

<!-- Rules outside `rule.Each` apply to the list itself, so `rule.Max(10)` limits how many tags it holds, and `rule.Required` would reject an empty list. Laravel reports an item's errors in "dot" notation, with the item's position in the list (`items.2.quantity` for the quantity of the third item, or `tags.3` for the fourth tag). Forms submit lists with brackets (`tags[]=go` or `items[0][quantity]=2`), and JSON clients send arrays. -->
`rule.Each` の外側のルールはリスト自体に適用されるため、`rule.Max(10)` はリストに含められるタグの数を制限し、`rule.Required` は空のリストを拒否します。Laravel は、リスト内の項目の位置を使った「ドット」記法で項目のエラーを報告します（3 番目の項目の数量は `items.2.quantity`、4 番目のタグは `tags.3`）。フォームは角括弧を使ってリストを送信し（`tags[]=go` または `items[0][quantity]=2`）、JSON クライアントは配列を送信します。

<!-- `GT(&i.Cost)` in `OrderItem`'s rules compares each item's price with that item's own cost. -->
`OrderItem` のルール内の `GT(&i.Cost)` は、各項目の価格をその項目自身の原価と比較します。

<!--
| Rule | Passes when the list |
| --- | --- |
| `Min(1)` | Has at least 1 item |
| `Max(10)` | Has at most 10 items |
| `Distinct` | Has no duplicate items, when used inside `rule.Each` |
| `Contains("editor")` | Includes every one of the listed values |
| `DoesntContain("admin")` | Includes none of the listed values |
| `List` | Has keys `0`, `1`, `2`, and so on, in order |
| `AllowedKeys("theme", "locale")` | Is a map whose keys are all among these |
| `RequiredKeys("theme")` | Is a map that has every one of these keys |
-->
| ルール | リストが検証を通過する条件 |
| --- | --- |
| `Min(1)` | 少なくとも1個の項目を含む |
| `Max(10)` | 要素数が 10 個以下である |
| `Distinct` | `rule.Each` 内で使用した場合に、重複する項目がない |
| `Contains("editor")` | 指定されたすべての値を含む |
| `DoesntContain("admin")` | 指定された値をいずれも含まない |
| `List` | キー `0`、`1`、`2` などをこの順序で持つ |
| `AllowedKeys("theme", "locale")` | マップであり、そのすべてのキーが指定されたキーに含まれる |
| `RequiredKeys("theme")` | 指定されたキーをすべて持つマップである |

<!-- For example, a user's preferences might arrive as a map of settings. You don't want to store keys your application doesn't know about, and every user needs a theme. `AllowedKeys` rejects keys you don't expect, and `RequiredKeys` requires some keys to exist: -->
たとえば、ユーザーの環境設定を設定値のマップとして受け取る場合があります。アプリケーションが知らないキーは保存したくなく、すべてのユーザーにはテーマが必要です。`AllowedKeys` は想定外のキーを拒否し、`RequiredKeys` は特定のキーの存在を要求します。

```go
type UpdatePreferences struct {
	Preferences map[string]string `json:"preferences"`
}

func (f *UpdatePreferences) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Preferences,
			rule.Required,
			rule.AllowedKeys("theme", "locale"),
			rule.RequiredKeys("theme"),
		),
	)
}
```

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `AllowedKeys`, and sending only `locale` fails `RequiredKeys`. To validate each value in a map, use `rule.Each` on the map field, as you would for a slice. -->
`{"preferences": {"theme": "dark"}}` は合格します。`admin` キーは `AllowedKeys` に失敗し、`locale` だけを送信すると `RequiredKeys` に失敗します。マップの各値を検証するには、スライスの場合と同様にマップのフィールドに `rule.Each` を使います。

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `Contains`, `DoesntContain`, and `Distinct` compare items exactly. Text is case-sensitive, and `1` and `"1"` are different, so `rule.Contains("1")` doesn't pass the JSON number `1`. `Distinct` reports every item that repeats another, so `["member", "owner", "member"]` gets an error under `roles.0` and `roles.2`: -->
`Contains`、`DoesntContain`、`Distinct` は項目を厳密に比較します。テキストは大文字・小文字を区別し、`1` と `"1"` は異なるため、`rule.Contains("1")` はJSONの数値 `1` を合格にしません。`Distinct` は別の項目と重複するすべての項目を報告するため、`["member", "owner", "member"]` には `roles.0` と `roles.2` にエラーが発生します。

```go
type UpdateRoles struct {
	Roles []string `json:"roles"`
}

func (f *UpdateRoles) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Roles,
			rule.Required,
			rule.Contains("member"),
			rule.DoesntContain("owner"),
			rule.Each(rule.Distinct),
		),
	)
}
```

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, such as "The email field is required." To show a different name in the messages ("email address" instead of "email"), chain `Label` onto `rule.Field`. To replace a rule's message, chain `Message` onto the rule itself: -->
すべての組み込みルールには、「The email field is required.」のように、フィールド名が埋め込まれた英語のメッセージがあります。メッセージ内に別の名前（「email」の代わりに「email address」）を表示するには、`rule.Field` に `Label` をチェーンします。ルールのメッセージを置き換えるには、ルール自体に `Message` をチェーンします。

```go
type StoreUser struct {
	Email string `json:"email"`
}

func (f *StoreUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required.Message("Please enter your :attribute."),
			rule.Email,
		).Label("email address"),
	)
}
```

<!-- A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. To show messages and labels in your users' languages, add their translations as the [Localization](localization.md#validation-messages) guide describes. -->
メールアドレスが入力されていない場合は「Please enter your email address.」、無効な場合は「The email address field must be a valid email address.」と表示されます。ラベルはメッセージだけを変更し、`errors`内のフィールドのキーは変更しません。ユーザーの言語でメッセージとラベルを表示するには、[Localization](localization.md#validation-messages)ガイドの説明に従って翻訳を追加してください。

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `StartsOn` has `Label("arrival date")` and `EndsOn` has `Label("departure date")`, the `After(&f.StartsOn)` rule on `EndsOn` fails with "The departure date field must be a date after arrival date." -->
ルールのメッセージが別のフィールドに言及するときは、そのフィールドのラベルも使います。たとえば、`StartsOn` に `Label("arrival date")`、`EndsOn` に `Label("departure date")` がある場合、`EndsOn` の `After(&f.StartsOn)` ルールは "The departure date field must be a date after arrival date."で失敗します。

<!-- For a list validated with `rule.Each`, chain `Label` onto `rule.Each` and `Message` onto each item's rules: -->
`rule.Each` で検証するリストでは、`rule.Each` に `Label` を、各項目のルールに `Message` を連結します。

```go
type StoreArticle struct {
	Tags []string `json:"tags"`
}

func (f *StoreArticle) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Tags,
			rule.Max(10).Message("Choose at most :max tags."),
			rule.Each(
				rule.Required.Message("Tag #:position can't be blank."),
				rule.Distinct.Message("Tag #:position is listed twice."),
			).Label("tag"),
		),
	)
}
```

<!-- Messages may use these placeholders: -->
メッセージでは次のプレースホルダーを使えます。

<!--
| Placeholder | Value |
| --- | --- |
| `:attribute` | The field's label |
| `:Attribute`, `:ATTRIBUTE` | The label with its first letter capitalized, or in capitals |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | The rule's limit |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:values` | The values that a rule compares with |
| `:format` | The layout of `DateFormat` |
| `:unexpected` | The keys that `AllowedKeys` rejected |
| `:index`, `:position` | The list item's index, from 0, or its position, from 1 |
-->
| プレースホルダー | 値 |
| --- | --- |
| `:attribute` | フィールドのラベル |
| `:Attribute`, `:ATTRIBUTE` | 先頭の文字を大文字にしたラベル、またはすべて大文字にしたラベル |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | ルールの制限値 |
| `:other`, `:date` | ルールが比較対象とするフィールドのラベル |
| `:values` | ルールの比較対象となる値 |
| `:format` | `DateFormat` のレイアウト |
| `:unexpected` | `AllowedKeys` が拒否したキー |
| `:index`, `:position` | 0から始まるリスト項目のインデックス、または1から始まる位置 |

<!-- A field's type checks its value too, even without a rule. For example, an `int` field rejects `"two"` and a `date.Date` field rejects text that isn't a valid date. To replace the message for that check, chain `Invalid` onto `rule.Field` (or `rule.Each` for list items): -->
ルールがなくても、フィールドの型が値を確認します。たとえば、`int` フィールドは `"two"` を拒否し、`date.Date` フィールドは有効な日付でないテキストを拒否します。この検査のメッセージを置き換えるには、`rule.Field`（リストの項目なら `rule.Each`）に `Invalid` を連結します。

```go
type StoreTickets struct {
	Quantity int `json:"quantity"`
}

func (f *StoreTickets) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Quantity).Invalid("Enter a whole number of tickets."),
	)
}
```

<!-- `Invalid` only replaces the message for a value that doesn't fit the field's type. Failures of the rules you give the field, like `Required` or `Max`, keep their own messages. -->
`Invalid` は、フィールドの型に適合しない値のメッセージだけを置き換えます。`Required` や `Max` など、フィールドに指定したルールの検証失敗には、それぞれのメッセージが引き続き使われます。

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When the built-in rules don't cover a check, write your own. A rule is any type with a `Validate(ctx context.Context, field validation.Field) error` method. Return `nil` to accept the value, or `field.Fail` with a message to reject it. Then add the rule to a form's rules as you would a built-in rule. You don't register it anywhere: -->
組み込みルールで対応できない検査には、独自のルールを書きます。`Validate(ctx context.Context, field validation.Field) error` メソッドを持つ型は、どれでもルールになります。値を受け付ける場合は `nil` を、拒否する場合はメッセージ付きの `field.Fail` を返します。組み込みルールと同じようにフォームのルールに追加します。別途登録する必要はありません。

```go
package rules

import (
	"context"
	"strings"

	"go.laravel.com/validation"
)

type Slug struct{}

func (Slug) Validate(ctx context.Context, field validation.Field) error {
	slug := field.String()
	if slug == "" || strings.Trim(slug, "abcdefghijklmnopqrstuvwxyz0123456789-") != "" {
		return field.Fail("The :attribute field must be a slug.")
	}

	return nil
}
```

```go
rule.Field(&f.Slug, rule.Required, rule.Max(100), rules.Slug{})
```

<!-- For a check that only one form needs, you may write the check inline instead. `rule.Func` turns a function into a rule: -->
1つのフォームだけで必要な検査は、インラインで書くこともできます。`rule.Func` は関数をルールに変換します。

```go
rule.Field(&f.Username, rule.Func(func(ctx context.Context, field validation.Field) error {
	if field.String() == "admin" {
		return field.Fail("The :attribute is reserved.")
	}

	return nil
}))
```

<!-- A `validation.Field` gives the rule what it needs to check: -->
`validation.Field` は、ルールが検証に必要とする情報を提供します。

<!--
- `Value` is the bound Go value on the struct, a `validation.File` for an upload, or `nil` when the field is missing or `null`. You may also read it with `String`, `Number`, or `File` when writing a rule that handles several field types.
- `Path` is the field's path (for example, `items.7.slug`).
- `Other("country")` returns another field of the same struct. In a [nested struct's rules](#nested-objects), `Other("country")` reads the same address's country. Use "dot" notation to reach into a nested object, as in `Other("shipping.country")`.
- `Rules()` returns the rules declared for the field.
- `Input()` returns the whole request's input, for reading a field outside the current struct (like a top-level `currency` from inside an order item's rules).
-->
- `Value`は、構造体にバインドされたGoの値、アップロードの場合は`validation.File`、フィールドが存在しないか`null`の場合は`nil`です。複数のフィールド型を扱うルールを作成する際は、`String`、`Number`、`File`を使って値を読み取ることもできます。
- `Path`はフィールドのパスです（例：`items.7.slug`）。
- `Other("country")`は同じ構造体の別のフィールドを返します。[nested struct's rules](#nested-objects)では、`Other("country")`は同じ住所の国を読み取ります。`Other("shipping.country")`のようにドット記法を使うと、ネストされたオブジェクト内のフィールドにアクセスできます。
- `Rules()`はフィールドに宣言されたルールを返します。
- `Input()`はリクエスト全体の入力を返し、現在の構造体の外にあるフィールドを読み取るために使用します（たとえば、注文項目のルール内からトップレベルの`currency`を読み取る場合）。

<!-- `Fail`'s message may use `:attribute` for the field's label, and `:index` and `:position` for an item in a list. To replace a custom rule's message on a particular field, wrap the rule with `rule.Message(rules.Slug{}, "Choose a valid :attribute.")`. To add placeholders of your own, return a `*validation.Failure` whose `Replace` fills them in: -->
`Fail` のメッセージでは、フィールドのラベルに `:attribute` を、リスト内の項目に `:index` と `:position` を使えます。特定のフィールドでカスタムルールのメッセージを置き換えるには、ルールを `rule.Message(rules.Slug{}, "Choose a valid :attribute.")` でラップします。独自のプレースホルダーを追加するには、`Replace` でそれらを埋める `*validation.Failure` を返します。

```go
return &validation.Failure{
	Rule:    "slug",
	Message: "The :attribute may only hold :allowed.",
	Replace: map[string]string{"allowed": "lowercase letters, numbers, and dashes"},
}
```

<!-- Like the built-in rules, a custom rule skips a field that's missing, blank, or `null`. To check those values too, give the rule an `Implicit() bool` method that returns `true`. -->
独自ルールも組み込みルールと同様に、欠落、空、または `null` のフィールドをスキップします。これらも検査するには、`true` を返す `Implicit() bool` メソッドをルールに定義します。

<a name="querying-the-database"></a>
<!-- ### Querying the database -->
### Querying the database

<!-- A rule receives the request's context, so it may query the database or call another service. For example, this rule passes a coupon code that exists and hasn't expired: -->
ルールはリクエストのコンテキストを受け取るため、データベースへの問い合わせや別のサービスの呼び出しができます。たとえば、このルールは存在していて期限切れでないクーポンコードを合格にします。

```go
package rules

import (
	"context"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/validation"
)

type ValidCoupon struct{}

func (ValidCoupon) Validate(ctx context.Context, field validation.Field) error {
	exists, err := db.Table("coupons").
		WhereEq("code", field.String()).
		WhereGt("expires_at", date.Now(ctx)).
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

<!-- `db.Table` queries the request's database, inside the request's transaction when it has one. Put cheap rules first and add `rule.Bail`, so input that's already invalid never reaches the query. Return any error other than `field.Fail`'s (for example, a failed query) as it is. It stops validation and reaches your error handler, rather than showing up as a field error. -->
`db.Table` はリクエストのデータベースにクエリを実行し、リクエストにトランザクションがある場合はその中で実行します。処理コストの低いルールを先に配置し、`rule.Bail` を追加して、すでに無効と判定された入力に対してクエリが実行されないようにします。`field.Fail` のエラー以外のエラー（クエリの失敗など）は、そのまま返してください。そのエラーは検証を停止させ、フィールドエラーとして表示されるのではなく、エラーハンドラーに渡されます。

<a name="validating-data-without-a-request"></a>
<!-- ## Validating data without a request -->
## Validating data without a request

<!-- To validate data that didn't come from an HTTP request, such as each row of a CSV file imported by a console command, fill your struct and pass a pointer to it to `validation.Validate`. It reads the struct's fields directly and runs its `Rules` method, as `r.Validate` does for a form. `Unique` and `Exists` query the database that `ctx` carries: -->
コンソールコマンドでインポートしたCSVの各行など、HTTPリクエスト以外のデータを検証するには、構造体を埋め、そのポインタを `validation.Validate` に渡します。フォームの `r.Validate` と同様に、構造体のフィールドを直接読み取り、`Rules` メソッドを実行します。`Unique` と `Exists` は `ctx` に含まれるデータベースに問い合わせます。

```go
package imports

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type ImportedUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (f *ImportedUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
	)
}

func checkRow(ctx context.Context, row []string) (ImportedUser, validation.Errors, error) {
	user := ImportedUser{
		Name:  row[0],
		Email: row[1],
	}

	failed, err := validation.Validate(ctx, &user)

	return user, failed, err
}
```

<!-- If a struct doesn't define a `Rules` method, or you want to check it with one-off rules instead, pass `rule.Field` arguments directly to `validation.Validate`: -->
構造体に `Rules` メソッドがない場合や、その場限りのルールで検査したい場合は、`validation.Validate` に `rule.Field` の引数を直接渡します。

```go
failed, err := validation.Validate(ctx, &user,
	rule.Field(&user.Name, rule.Required, rule.Max(255)),
	rule.Field(&user.Email, rule.Required, rule.Email, model.Unique[models.User]()),
)
```

<!-- `Validate` returns the fields that failed, in the order the struct declares them, and an empty list when the row passes. A non-nil `err` means a rule couldn't complete (like a failed database query), rather than invalid data. Without request data, zero values such as an empty string, a `nil` pointer or slice, or a zero `time.Time` count as missing for `rule.Required`. -->
`Validate` は、検証に失敗したフィールドを構造体で宣言された順序で返し、行が検証に通ると空のリストを返します。`err` が nil でない場合は、データが無効なのではなく、ルールを完了できなかったことを意味します（データベースクエリの失敗など）。リクエストデータがない場合、空文字列、`nil` のポインターやスライス、ゼロ値の `time.Time` などのゼロ値は、`rule.Required` では欠落として扱われます。

<!-- To inspect the failures in a command or background job, loop over `failed.All` to visit each field and its messages in order, or call `failed.Messages` to read the messages for a single field: -->
コマンドやバックグラウンドジョブで検証の失敗を調べるには、`failed.All` をループして各フィールドとそのメッセージに順番にアクセスするか、`failed.Messages` を呼び出して単一のフィールドのメッセージを読み取ります。

```go
if err != nil {
	return err
}

for field, messages := range failed.All() {
	for _, message := range messages {
		fmt.Printf("%s: %s\n", field, message)
	}
}

emailErrors := failed.Messages("email")
```

<!-- If you call `validation.Validate` inside an HTTP handler, pass `r` as the context and return any failures with `web.InvalidErrors`. Laravel redirects a browser back to the form with the errors, or gives an API client a `422` JSON response that lists them: -->
HTTPハンドラ内で `validation.Validate` を呼び出す場合は、コンテキストに `r` を渡し、失敗を `web.InvalidErrors` で返します。Laravelはエラーとともにブラウザをフォームにリダイレクトするか、APIクライアントにエラー一覧を含む `422` のJSONレスポンスを返します。

```go
func Import(r *web.Request) *web.Response {
	user := ImportedUser{
		Name:  "Taylor",
		Email: "not-an-email",
	}

	failed, err := validation.Validate(r, &user)
	if err != nil {
		return web.Fail(err)
	}

	if len(failed) > 0 {
		return web.InvalidErrors(failed)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The test client's responses have assertions for validation errors. They read the errors from a JSON response or from the session after a redirect: -->
テストクライアントのレスポンスには、バリデーションエラーのアサーションがあります。JSONレスポンス、またはリダイレクト後のセッションからエラーを読み取ります。

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestAPostNeedsATitle(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/posts", map[string]any{"title": "", "body": "Hello, world."}).
		AssertStatus(422).
		AssertInvalid("title").
		AssertInvalidMessage("title", "is required").
		AssertValid("body")
}
```

<!-- `AssertInvalidMessage` checks that one of the field's messages contains the text. `AssertValid()` with no fields checks that there were no errors at all. For a page with [several forms](#pages-with-several-forms), check a named bag's errors with `AssertInvalidIn("login", "email")`, `AssertInvalidMessageIn`, and `AssertValidIn`. -->
`AssertInvalidMessage` は、フィールドのメッセージのいずれかに指定したテキストが含まれるかを確認します。フィールドを指定しない `AssertValid()` は、エラーがまったくないことを確認します。[several forms](#pages-with-several-forms) があるページでは、`AssertInvalidIn("login", "email")`、`AssertInvalidMessageIn`、`AssertValidIn` で名前付きバッグのエラーを確認します。

<!-- A browser form that fails validation goes back to the page it came from. So to test a form, send the request `From` that page, then check the redirect, the errors, and the input Laravel flashed to the session: -->
ブラウザのフォームはバリデーションに失敗すると元のページに戻ります。そのため、フォームをテストするには、そのページを `From` に指定してリクエストを送り、リダイレクト、エラー、Laravelがセッションにフラッシュした入力を確認します。

```go
import "net/url"

client.From("/posts/create").
	Post("/posts", url.Values{"title": {""}, "body": {"Hello, world."}}).
	AssertRedirectBackWithErrors("title").
	AssertSessionHasInput("body", "Hello, world.")
```

<!-- To learn more, check out the testing guide's section on [redirecting back](testing.md#redirecting-back). -->
詳細はテストガイドの [redirecting back](testing.md#redirecting-back) を参照してください。
