<!-- # Views -->
# Views

- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Nested view directories](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
- [Rendering fragments](#rendering-fragments)
- [Reloading and deploying views](#reloading-and-deploying-views)
- [Views from packages](#views-from-packages)
- [Testing views](#testing-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Returning entire HTML documents as strings from your route handlers isn't practical. Views separate your HTML into dedicated files under `resources/views`, leaving your handlers focused on loading the data a page needs. -->
ルートハンドラーからHTMLドキュメント全体を文字列として返すのは実用的ではありません。ビューはHTMLを `resources/views` 配下の専用ファイルに分離し、ハンドラーがページに必要なデータの取得に集中できるようにします。

<!-- Laravel's views are [templates](templates.md) written with Go's [`html/template`](https://pkg.go.dev/html/template), which escapes every value for the place it appears, such as HTML text, an attribute, or a URL. For example, a simple greeting view in `resources/views/greeting.html` looks like this: -->
Laravelのビューは、Goの[`html/template`](https://pkg.go.dev/html/template)で記述する[templates](templates.md)です。このエンジンは、HTMLテキスト、属性、URLなど、値が現れる場所に応じてすべての値をエスケープします。たとえば、`resources/views/greeting.html`の簡単な挨拶ビューは次のようになります。

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

<!-- New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [htmx](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md). -->
新しい Laravel アプリケーションは、UI の大部分を [Inertia](inertia.md) と React で構築します。これは、インタラクティブな Web アプリケーションに最適です。ビューは、サーバーでレンダリングされる HTML ページが必要な場合（[htmx](https://htmx.org) のようなツールを使う場合も含む）や、Inertia の [root view](inertia.md#the-root-view)、HTML [emails](mail.md) にも引き続き役立ちます。

<!--
> [!NOTE]
> Looking for details on template syntax like loops, layouts, and helpers? Check out the [templates guide](templates.md).
-->
> [!NOTE]
> ループ、レイアウト、ヘルパーなどのテンプレート構文について詳しく知りたい場合は、[templates guide](templates.md) を参照してください。

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with `web.View`: -->
ビューを作成するには、`resources/views`に拡張子が`.html`のファイルを配置し、ハンドラーから`web.View`で返してください。

```go
package greetings

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

<!-- The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the view, which the view reads as `.`. For a view that needs no data, pass `nil`: `web.View("about", nil)`. -->
第1引数はビューの名前（`resources/views` 内のパスから拡張子 `.html` を除いたもの）で、第2引数はビューに渡すデータです。ビューはこのデータを `.` として読み取ります。データが不要なビューには、`nil` を渡してください：`web.View("about", nil)`。

<!-- The view renders right after your handler returns. If the view doesn't exist, or reads a field that its data doesn't have, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed. -->
ビューは、ハンドラーが戻った直後にレンダリングされます。ビューが存在しない場合、またはデータにないフィールドを読み取ろうとした場合、Laravel は `500` エラーを返します。[debug mode](errors.md#debug-mode) では、エラーページにビュー名とエラーが発生した行が表示されます。

<!-- For a static page that needs no handler logic or data of its own, register it directly in `routes/web.go` with [`route.View("/about", "about", nil)`](routing.md#view-and-inertia-routes). -->
独自のハンドラーロジックやデータが不要な静的ページは、`routes/web.go`で[`route.View("/about", "about", nil)`](routing.md#view-and-inertia-routes)を使って直接登録してください。

<a name="nested-view-directories"></a>
<!-- ### Nested view directories -->
### Nested view directories

<!-- Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`: -->
ビューは `resources/views` 配下のサブディレクトリに整理できます。入れ子になったビューを参照するときはドット記法を使うため、`resources/views/admin/profile.html` は `admin.profile` としてレンダリングします。

```go
return web.View("admin.profile", user)
```

<!-- Views include other nested views using the same dot notation (`{{template "admin.sidebar" .}}`). Because dots stand for directories, keep them out of your file names. -->
ビューは、同じドット記法（`{{template "admin.sidebar" .}}`）を使って、ネストされた他のビューをインクルードします。ドットはディレクトリを表すため、ファイル名には含めないでください。

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- Sometimes a page has a view of its own for some records and a shared view for the rest, like a pricing page with a custom layout for a few plans. To check whether a view exists before rendering it, call `view.Exists` with the request and the view's name. It checks both your application's views and views registered by [packages](#views-from-packages): -->
一部のプランに独自のレイアウトを用意した料金ページのように、一部のレコードには専用のビューを、それ以外には共通のビューを使うページもあります。レンダリング前にビューが存在するかどうかを確認するには、リクエストとビュー名を渡して `view.Exists` を呼び出します。アプリケーションのビューと、[packages](#views-from-packages) によって登録されたビューの両方が確認されます：

```go
name := "plans." + plan.Slug
if !view.Exists(r, name) {
	name = "plans.default"
}

return web.View(name, plan)
```

<a name="rendering-a-view-to-a-string"></a>
<!-- ### Rendering a view to a string -->
### Rendering a view to a string

<!-- Sometimes you need a view's rendered HTML rather than an HTTP response (for example, when saving a generated report to [file storage](filesystem.md)). Call `view.Render` with the request, the view's name, and its data, and it returns the HTML as bytes: -->
HTTP レスポンスではなく、ビューをレンダリングした HTML が必要な場合もあります（たとえば、生成したレポートを [file storage](filesystem.md) に保存する場合）。リクエスト、ビュー名、そのデータを渡して `view.Render` を呼び出すと、HTML がバイト列として返されます：

```go
package reports

import (
	"go.laravel.com/storage"
	"go.laravel.com/view"
	"go.laravel.com/web"
)

type Summary struct {
	Month  string
	Orders int
}

func Store(r *web.Request) *web.Response {
	html, err := view.Render(r, "reports.summary", Summary{Month: "October", Orders: 42})
	if err != nil {
		return web.Fail(err)
	}

	if err := storage.From(r).Put(r, "reports/october.html", html); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/reports")
}
```

<!-- In a [job](queues.md) or a [command](console.md), pass the `ctx` it received instead of `r`. Without a request, the view may still build links with `route` and read `config`, but the helpers that read the request (`csrfField`, `auth`, and `head`) fail the render. -->
[job](queues.md) または [command](console.md) では、`r` の代わりに、受け取った `ctx` を渡してください。リクエストがなくても、ビューは `route` でリンクを生成し、`config` を読み取ることはできますが、リクエストを読み取るヘルパー（`csrfField`、`auth`、`head`）を使うとレンダリングが失敗します。

<!--
> [!WARNING]
> Your site's layout usually calls `head`, so a view that extends that layout fails to render from a job or a command. Give such a view a small layout of its own that calls none of the request's helpers.
-->
> [!WARNING]
> サイトのレイアウトは通常 `head` を呼び出すため、そのレイアウトを継承するビューはジョブやコマンドからレンダリングできません。そのようなビューには、リクエストのヘルパーを一切呼び出さない専用の小さなレイアウトを用意してください。

<a name="passing-data-to-views"></a>
<!-- ## Passing data to views -->
## Passing data to views

<!-- A view receives one value from your handler. Most pages show more than one thing (like a title and a list of users), so pass a struct, and each of its fields becomes a value the view reads by name. For example, this handler loads the users and passes them to the view along with a title, so the view below can loop over `.Users` and render `{{.Title}}`: -->
ビューはハンドラーから1つの値を受け取ります。ほとんどのページでは、タイトルとユーザー一覧のように複数のものを表示するため、構造体を渡します。その各フィールドは、ビューが名前で読み取れる値になります。たとえば、このハンドラーはユーザーを読み込み、タイトルとともにビューに渡すので、下のビューでは `.Users` をループ処理し、`{{.Title}}` をレンダリングできます。

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type IndexPage struct {
	Title string
	Users []models.User
}

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.View("users.index", IndexPage{Title: "Users", Users: users})
}
```

```html
<!-- resources/views/users/index.html -->

<h1>{{.Title}}</h1>

<ul>
    {{range .Users}}
        <li>{{.Name}}</li>
    {{end}}
</ul>
```

<!-- A view can read only exported fields and methods, so name them with a capital letter. Defining a struct is especially helpful when multiple handlers render the same view, because the compiler checks that every handler supplies the right fields. You may also pass a `map[string]any`, but a misspelled key then renders nothing rather than failing. -->
ビューはエクスポートされたフィールドとメソッドだけを読み取れるため、名前は大文字で始めてください。複数のハンドラーが同じビューをレンダリングする場合、構造体の定義は特に有用です。コンパイラが、すべてのハンドラーで正しいフィールドを渡しているか確認するためです。`map[string]any`を渡すこともできますが、その場合、キーのスペルミスは失敗せず、何もレンダリングしません。

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing data with all views -->
### Sharing data with all views

<!-- When every view in your application needs the same value, like your support email address, read it from your [configuration](configuration.md) with the `config` helper rather than passing it from each handler: -->
サポート用メールアドレスのように、アプリケーション内のすべてのビューで同じ値が必要な場合は、各ハンドラーから渡すのではなく、`config` ヘルパーを使って [configuration](configuration.md) から読み取ります。

```html
<a href="mailto:{{config.Mail.FromAddress}}">Contact support</a>
```

<!-- For a value that your configuration doesn't hold, add a function that returns it to the `ViewFuncs` option in `bootstrap/app.go`. To learn how, check out the templates guide's section on [functions of your own](templates.md#functions-of-your-own). -->
設定にない値の場合は、それを返す関数を`bootstrap/app.go`の`ViewFuncs`オプションに追加してください。方法は、テンプレートガイドの[functions of your own](templates.md#functions-of-your-own)を参照してください。

<!-- For data that varies per request, such as the team the user is working in, call `view.Share` inside a [middleware](middleware.md). `view.Share` returns a copy of the request that carries the value, so pass that copy on to `next`. Only views rendered during that request receive the shared value: -->
ユーザーが作業中のチームなど、リクエストごとに異なるデータには、[middleware](middleware.md)内で`view.Share`を呼び出してください。`view.Share`は値を保持するリクエストのコピーを返すため、そのコピーを`next`に渡してください。そのリクエスト中にレンダリングされるビューだけが、共有値を受け取ります。

```go
package teams

import (
	"go.laravel.com/model"
	"go.laravel.com/view"
	"go.laravel.com/web"

	"app/models"
)

func ShareCurrent(r *web.Request, next web.Next) *web.Response {
	id, ok := r.Session().Value[int64]("team_id")
	if !ok {
		return next(r)
	}

	team, err := model.Find[models.Team](r, id)
	if err != nil {
		return web.Fail(err)
	}

	return next(view.Share(r, "team", team))
}
```

<!-- Add `ShareCurrent` to the `web` middleware group in `bootstrap/app.go` with `m.Web.Append(web.MiddlewareFunc(teams.ShareCurrent))`. Every view the request renders, including your layout, may then read the team with `shared`, which returns nothing when the request didn't share that name: -->
`bootstrap/app.go`で、`m.Web.Append(web.MiddlewareFunc(teams.ShareCurrent))`により`ShareCurrent`を`web`ミドルウェアグループに追加してください。すると、レイアウトを含め、そのリクエストがレンダリングするすべてのビューで、`shared`を使ってチームを読み取れます。リクエストがその名前を共有していない場合は、何も返しません。

```html
{{with shared "team"}}<span>{{.Name}}</span>{{end}}
```

<!-- When two middleware share a value under the same name, views receive the value from the middleware closer to the handler. You don't need to share the logged-in user, because `{{user}}` returns it in any view, or nothing for a guest. -->
2つのミドルウェアが同じ名前で値を共有する場合、ビューはハンドラーに近いミドルウェアの値を受け取ります。ログイン中のユーザーを共有する必要はありません。どのビューでも`{{user}}`がユーザーを返し、ゲストの場合は何も返さないためです。

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- Because views escape every string they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup (like a post body converted from Markdown), pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts Markdown with the library you choose: -->
ビューは出力するすべての文字列をエスケープするため、ハンドラーで組み立てた生のHTMLは、そのままのテキストとして表示されます。Markdownから変換した投稿本文のような信頼できるHTMLマークアップをレンダリングしたい場合は、`template.HTML` としてビューに渡してください。ここで、`renderMarkdown` は、選択したライブラリを使ってMarkdownを変換する独自の関数です。

```go
package posts

import (
	"html/template"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type ShowPage struct {
	Post models.Post
	Body template.HTML
}

func Show(r *web.Request) *web.Response {
	post, err := model.Find[models.Post](r, r.PathValue("post"))
	if err != nil {
		return web.Fail(err)
	}

	return web.View("posts.show", ShowPage{Post: post, Body: template.HTML(renderMarkdown(post.Body))})
}
```

<!-- The view then outputs `{{.Body}}` as markup. -->
すると、ビューは`{{.Body}}`をマークアップとして出力します。

<!--
> [!WARNING]
> Never convert untrusted user input to `template.HTML` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.
-->
> [!WARNING]
> 信頼できないユーザー入力は、事前にエスケープまたはサニタイズせずに `template.HTML` に変換しないでください。エスケープされていないHTMLは記述どおりにレンダリングされ、クロスサイトスクリプティング（XSS）攻撃を許す可能性があります。

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- Sometimes a request only needs one section of a page, like a form that [htmx](https://htmx.org) swaps in place after a submission. Instead of duplicating markup in a second view, render a single named block from the existing view. For example, this view defines its form as a `form` block: -->
リクエストによっては、送信後に [htmx](https://htmx.org) がその場で差し替えるフォームのように、ページの一部分だけが必要な場合があります。別のビューにマークアップを複製する代わりに、既存のビューから名前付きブロックを1つだけレンダリングします。たとえば、このビューではフォームを `form` ブロックとして定義しています。

```html
<!-- resources/views/posts/create.html -->

{{template "layout" .}}

{{define "content"}}{{template "form" .}}{{end}}

{{define "form"}}
<form method="POST" action="/posts" hx-post="/posts" hx-swap="outerHTML">
    {{csrfField}}
    <input name="title" value="{{old "title" .}}">
    {{with error "title"}}<p class="error">{{.}}</p>{{end}}
</form>
{{end}}
```

<!-- Call `Fragment` on the response to render only the `form` block, without the layout or the rest of the page: -->
レイアウトやページの他の部分を含めずに`form`ブロックだけをレンダリングするには、レスポンスの`Fragment`を呼び出してください。

```go
return web.View("posts.create", "").Fragment("form")
```

<!-- If a single handler serves both full page loads and partial updates, call `Fragment` only when the request asks for a piece of the page. htmx sends an `HX-Request` header with each of its requests: -->
1つのハンドラーでページ全体の読み込みと部分更新の両方を処理する場合は、リクエストがページの一部を求めたときだけ`Fragment`を呼び出してください。htmxは各リクエストに`HX-Request`ヘッダーを送信します。

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

<!-- Now a normal visit to `/posts/create` renders the full page, while htmx receives only the `form` block. -->
これで、通常の`/posts/create`へのアクセスではページ全体がレンダリングされ、htmxは`form`ブロックだけを受け取ります。

<!-- When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and pass it to the view with `WithErrors`, so the view's `error` and `errors` helpers show it: -->
htmxがその場で置き換えるフォームで[validation](validation.md)が失敗したら、リダイレクトせず、エラーとともにフォームを返してください。`errors.AsType`でバリデーションエラーを捕捉し、`WithErrors`でビューに渡すと、ビューの`error`と`errors`ヘルパーが表示します。

```go
package posts

import (
	"errors"
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type StorePost struct {
	Title string `json:"title"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Required, rule.Max(255)))
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		invalid, ok := errors.AsType[*web.InputError](err)
		if !ok {
			return web.Fail(err)
		}

		return web.View("posts.create", form.Title).
			Fragment("form").
			WithErrors(invalid).
			WithStatus(http.StatusUnprocessableEntity)
	}

	// Store the post...

	return web.Redirect("/posts")
}
```

<!-- Because the handler doesn't redirect, Laravel flashes no old input. Pass what the user typed to the view yourself, as this handler does with `form.Title`, and the view gives it to `old` as the default value. By default, htmx doesn't swap in a `422` response, so [configure it to](https://htmx.org/docs/#response-handling). -->
ハンドラーがリダイレクトしないため、Laravelは以前の入力をフラッシュ保存しません。このハンドラーの`form.Title`のように、ユーザーの入力を自分でビューに渡してください。ビューはそれを`old`のデフォルト値として渡します。デフォルトでは、htmxは`422`レスポンスで置き換えないため、[configure it to](https://htmx.org/docs/#response-handling)を参照して設定してください。

<a name="reloading-and-deploying-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In [debug mode](configuration.md#debug-mode), Laravel reads your views from `resources/views` on disk and reads them again when one changes, so your edits appear without restarting the application. While `npm run dev` runs, saving a view also reloads the page in your browser. -->
[debug mode](configuration.md#debug-mode)では、Laravelはディスク上の`resources/views`からビューを読み取り、変更があると再度読み取るため、アプリケーションを再起動せずに編集が反映されます。`npm run dev`の実行中は、ビューの保存によりブラウザのページも再読み込みされます。

<!-- Outside debug mode, Laravel uses views compiled into your application's binary. New applications embed the `resources/views` directory in `resources/resources.go` and pass it to Laravel as the `Views` option in `bootstrap/app.go`, so your servers don't need a copy of `resources/views`. Laravel parses every view when the application starts, so a view with a syntax error stops the application with an error that names the file. -->
デバッグモード以外では、Laravelはアプリケーションのバイナリにコンパイルされたビューを使用します。新しいアプリケーションは、`resources/resources.go`に`resources/views`ディレクトリを埋め込み、`bootstrap/app.go`の`Views`オプションとしてLaravelに渡すため、サーバーに`resources/views`のコピーは不要です。Laravelは起動時にすべてのビューをパースするため、構文エラーがあるビューは、ファイル名を示すエラーとともにアプリケーションを停止させます。

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md) that provides pages or emails ships its own views by embedding them in its module, then registering them under a namespace with `app.Views` in its `Register` method: -->
ページやメールを提供する[package](packages.md)は、自身のビューをモジュールに埋め込み、`Register`メソッド内の`app.Views`で名前空間の下に登録します。

```go
//go:embed views
var views embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(views, "views")
	if err != nil {
		return err
	}
	app.Views("inspire", files)

	return nil
}
```

<!-- Package views are referenced with a `namespace::` prefix, so `inspire::quote` resolves to the package's `views/quote.html`. Laravel's own [mail components](mail.md#mail-components) live in the `mail` namespace. -->
パッケージのビューは`namespace::`プレフィックスで参照するため、`inspire::quote`はパッケージの`views/quote.html`に解決されます。Laravelの[mail components](mail.md#mail-components)は`mail`名前空間にあります。

<!-- To override a package's view in your application, place your customized view at `resources/views/vendor/inspire/quote.html`, which Laravel checks before falling back to the package's copy. To start from the package's copy, run `vendor:publish` with the namespace and the view's name, then edit the file it writes: -->
アプリケーションでパッケージのビューを上書きするには、カスタマイズしたビューを`resources/views/vendor/inspire/quote.html`に配置してください。Laravelはパッケージのビューにフォールバックする前に、このファイルを確認します。パッケージのビューから始めるには、名前空間とビュー名を指定して`vendor:publish`を実行し、書き出されたファイルを編集してください。

```shell
laravel vendor:publish inspire quote
```

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it: -->
[HTTP tests](testing.md) では、レスポンスがどのビューをレンダリングしたかを検証し、渡されたデータを調べることができます。

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTheUsersPageListsUsers(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.Get("/users").
		AssertOK().
		AssertViewIs("users.index").
		AssertViewHas("Users.0.Name", "Taylor").
		AssertViewWhere("Users", func(users []models.User) bool { return len(users) == 1 })
}
```

<!-- `AssertViewHas`, `AssertViewMissing`, `AssertViewPresent`, and `AssertViewWhere` take a path of struct fields, map keys, and list indexes separated by dots, and inspect the data passed directly to `web.View` (not data [shared](#sharing-data-with-all-views) by a middleware). To assert on the rendered HTML output itself, use `AssertSee`, which matches text whether or not the view escaped it, so `AssertSee("Tom & Jerry")` matches `Tom &amp; Jerry`. -->
`AssertViewHas`、`AssertViewMissing`、`AssertViewPresent`、`AssertViewWhere`は、構造体のフィールド、マップのキー、リストのインデックスをドットで区切ったパスを受け取り、`web.View`に直接渡されたデータを調べます。ミドルウェアが[shared](#sharing-data-with-all-views)したデータは対象ではありません。レンダリングされたHTML自体を検証するには、`AssertSee`を使用してください。ビューによるエスケープの有無にかかわらずテキストを照合するため、`AssertSee("Tom & Jerry")`は`Tom &amp; Jerry`に一致します。

<!-- To check the whole page at once, pass `AssertRenders` the view's name and the data you expect. Laravel renders that view with the response's request and session and compares the HTML, showing where the two differ: -->
ページ全体を一度に確認するには、`AssertRenders`にビュー名と期待するデータを渡してください。Laravelはレスポンスのリクエストとセッションを使ってそのビューをレンダリングし、HTMLを比較して差分を表示します。

```go
client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
```
