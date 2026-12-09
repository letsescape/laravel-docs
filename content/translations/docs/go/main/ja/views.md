<!-- # Views -->
# Views

<!--
- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Embedding views](#generating-views)
    - [Organizing views](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
- [Rendering fragments](#rendering-fragments)
- [Error pages](#error-pages)
- [Reloading and deploying views](#reloading-and-deploying-views)
- [Views from packages](#views-from-packages)
- [Testing views](#testing-views)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Embedding views](#generating-views)
    - [Organizing views](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
- [Rendering fragments](#rendering-fragments)
- [Error pages](#error-pages)
- [Reloading and deploying views](#reloading-and-deploying-views)
- [Views from packages](#views-from-packages)
- [Testing views](#testing-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Building a whole HTML page as a string in a handler isn't practical. Views put your HTML in its own files, under `resources/views`, so your handlers only gather the data a page needs. Views are written with Go's [`html/template`](https://pkg.go.dev/html/template), which escapes each value for the place it appears, such as HTML text, an attribute, a URL, or a script. Here's a view that greets a user by name: -->
ハンドラー内でHTMLページ全体を文字列として組み立てるのは現実的ではありません。ビューでは、HTMLを`resources/views`配下の専用ファイルに配置するため、ハンドラーはページに必要なデータを集めるだけで済みます。ビューはGoの[`html/template`](https://pkg.go.dev/html/template)を使って記述します。これは、HTMLテキスト、属性、URL、スクリプトなど、各値が出力される場所に応じてエスケープします。次は、ユーザーの名前を使って挨拶するビューです:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

<!-- New applications build most of their pages in React with [Inertia](inertia.md), which fits interactive applications best. Views are still the right tool when you want pages rendered on the server, such as with [htmx](https://htmx.org), and Inertia itself uses one view, `resources/views/app.html`, as the HTML document around every page. -->
新しいアプリケーションでは、インタラクティブなアプリケーションに最も適した[Inertia](inertia.md)を使い、ほとんどのページをReactで構築します。[htmx](https://htmx.org)を使う場合など、ページをサーバーでレンダリングしたいときには、引き続きビューが適しています。また、Inertia自体も、各ページを囲むHTMLドキュメントとして、`resources/views/app.html`という1つのビューを使用します。

<!-- This page covers creating views and giving them data. To learn the template syntax itself, such as loops, layouts, and components, check out the [templates guide](templates.md). To give each page its own title, description, and social tags, check out the [head metadata guide](head.md). -->
このページでは、ビューの作成と、ビューへのデータの受け渡しについて説明します。ループ、レイアウト、コンポーネントなど、テンプレート構文自体については、[templates guide](templates.md)を参照してください。各ページに固有のタイトル、説明、ソーシャルタグを設定するには、[head metadata guide](head.md)を参照してください。

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`. Its name is its path without the extension, so `resources/views/greeting.html` is `greeting`. Return it from a handler with `web.View`, and give it its data: -->
ビューを作成するには、拡張子が`.html`のファイルを`resources/views`に配置します。ビュー名は拡張子を除いたパスになるため、`resources/views/greeting.html`は`greeting`になります。ハンドラーから`web.View`でビューを返し、データを渡します:

```go
package greetings

import "github.com/laravel/go-framework/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

<!-- The view renders after your handler returns. If the view fails, such as when a link names a route that doesn't exist or the view reads a field its data doesn't have, Laravel responds with a `500`. A view name that doesn't exist also gets a `500`. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed. -->
ビューはハンドラーが戻った後にレンダリングされます。リンクが存在しないルートを指定している場合や、ビューがデータに存在しないフィールドを読み取る場合など、ビューでエラーが発生すると、Laravelは`500`を返します。存在しないビュー名を指定した場合も`500`が返されます。[debug mode](errors.md#debug-mode)では、エラーページにビュー名とエラーが発生した行が表示されます。

<!-- Some pages have no logic behind them, such as an about page whose content lives entirely in its view. Writing a handler that only renders the view would add a function with nothing in it, so you may register the route with `route.View` in `routes/web.go` instead. Give it the URI, the view's name, and the view's data: -->
コンテンツがすべてビュー内にある概要ページなど、背後にロジックを持たないページもあります。ビューをレンダリングするだけのハンドラーを書くと、中身のない関数を追加することになるため、代わりに`routes/web.go`で`route.View`を使ってルートを登録できます。URI、ビュー名、ビューのデータを渡します:

```go
route.View("/about", "about", nil)
```

<a name="generating-views"></a>
<!-- ### Embedding views -->
### Embedding views

<!-- Your views compile into your application's binary, so a deploy ships one file. New applications embed the `resources/views` directory in `resources/resources.go`, and `bootstrap/app.go` gives the embedded files to Laravel as the `Views` option: -->
ビューはアプリケーションのバイナリにコンパイルされるため、デプロイ時に配布するファイルは1つです。新しいアプリケーションでは、`resources/resources.go`で`resources/views`ディレクトリを埋め込み、`bootstrap/app.go`が埋め込まれたファイルを`Views`オプションとしてLaravelに渡します:

```go
// resources/resources.go
package resources

import (
	"embed"
	"io/fs"
)

//go:embed views
var files embed.FS

var Views, _ = fs.Sub(files, "views")
```

```go
// bootstrap/app.go
Views: resources.Views,
```

<!-- You don't need to run a command to generate or compile views. Laravel parses every view when the application starts, so a view with a syntax error, or one that calls a function no one defined, stops the application with an error that names the file. -->
ビューを生成またはコンパイルするためにコマンドを実行する必要はありません。Laravelはアプリケーションの起動時にすべてのビューを解析するため、構文エラーのあるビューや、誰も定義していない関数を呼び出すビューがあると、ファイル名を示すエラーでアプリケーションが停止します。

<a name="nested-view-directories"></a>
<!-- ### Organizing views -->
### Organizing views

<!-- As your application grows, you may group its views in subdirectories, such as `resources/views/admin`. Name a view in a subdirectory with dots in place of slashes, so `resources/views/admin/dashboard.html` is `admin.dashboard`: -->
アプリケーションが大きくなるにつれて、`resources/views/admin`のようなサブディレクトリにビューをまとめることができます。サブディレクトリ内のビューは、スラッシュの代わりにドットを使って指定します。そのため、`resources/views/admin/dashboard.html`は`admin.dashboard`になります。

```go
return web.View("admin.dashboard", stats)
```

<!-- Views include each other by the same dotted names, as in `{{template "admin.sidebar" .}}`. Because dots stand for directories, keep them out of your file names. -->
ビュー同士をインクルードするときも、`{{template "admin.sidebar" .}}`のように同じドット区切りの名前を使います。ドットはディレクトリを表すため、ファイル名には含めないでください。

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- Sometimes a page has a view of its own for some records and a shared one for the rest, such as a pricing page with a custom layout for a few plans. To check whether a view exists, call `view.Exists` with the view's name. It finds your own views and those of [packages](#views-from-packages): -->
一部のプランに専用のレイアウトを使う料金ページのように、特定のレコードには専用のビューを使い、残りには共通のビューを使うページもあります。ビューが存在するかどうかを確認するには、ビュー名を指定して`view.Exists`を呼び出します。これは、独自のビューと[packages](#views-from-packages)のビューを検索します。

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

<!-- Sometimes you need a view's HTML rather than a response, such as when you save a copy of a monthly report to [file storage](filesystem.md). `view.Render` renders a view and returns its HTML as bytes. In a handler, pass `r`, so the view's helpers can read the request: -->
月次レポートのコピーを[file storage](filesystem.md)に保存する場合など、レスポンスではなくビューのHTMLが必要になることがあります。`view.Render`はビューをレンダリングし、そのHTMLをバイト列として返します。ハンドラーでは、ビューのヘルパーがリクエストを読み取れるように`r`を渡します。

```go
html, err := view.Render(r, "reports.summary", report)
if err != nil {
	return web.Fail(err)
}
```

<!-- In a job or a command, pass the `ctx` it received. There is no request there, so the view may build links with `route`, read `config`, and call `vite`, but the helpers that read the request, such as `csrfField`, `auth`, and `head`, fail the render. Your site's layout usually calls `head`, so a page that extends that layout fails too. -->
ジョブやコマンドでは、受け取った`ctx`を渡します。そこにはリクエストがないため、ビューで`route`を使ってリンクを作成したり、`config`を読み取ったり、`vite`を呼び出したりすることはできますが、`csrfField`、`auth`、`head`などのリクエストを読み取るヘルパーを使うと、レンダリングが失敗します。サイトのレイアウトは通常`head`を呼び出すため、そのレイアウトを継承するページも失敗します。

<!-- For example, to save a copy of a report from a command, put the report in a view of its own, such as `reports.summary`. Your page includes `reports.summary` in its `content` block, and the copy uses a small layout that calls none of the request's helpers: -->
たとえば、コマンドからレポートのコピーを保存するには、`reports.summary`のような専用のビューにレポートを配置します。ページでは`content`ブロック内に`reports.summary`をインクルードし、コピーにはリクエストのヘルパーを一切呼び出さない小さなレイアウトを使います。

```html
<!-- resources/views/reports/print.html -->

<!DOCTYPE html>
<html lang="en">
    <head><title>{{.Title}}</title></head>
    <body>{{template "reports.summary" .}}</body>
</html>
```

```go
html, err := view.Render(ctx, "reports.print", report)
```

<a name="passing-data-to-views"></a>
<!-- ## Passing data to views -->
## Passing data to views

<!-- A view takes one value from your handler, which the view calls `.`. Most pages show more than one thing, such as a title and a list of users, so pass a struct and let the view read each value by its field's name. For example, this handler loads the users and passes them to the view with a title: -->
ビューはハンドラーから1つの値を受け取り、ビュー内ではその値を`.`と呼びます。ほとんどのページは、タイトルとユーザー一覧のように複数のものを表示するため、構造体を渡し、ビューで各値をフィールド名で読み取るようにします。たとえば、このハンドラーはユーザーを読み込み、タイトルとともにビューに渡します。

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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

<!-- A view can read only exported fields and methods, so name them with a capital letter. If the view reads a field that the struct doesn't have, the render fails. A map is more forgiving, and a missing key renders nothing. -->
ビューが読み取れるのはエクスポートされたフィールドとメソッドだけなので、名前は大文字で始めてください。ビューが構造体に存在しないフィールドを読み取ると、レンダリングは失敗します。マップはより寛容で、キーが存在しない場合は何も表示されません。

<!-- Laravel's [helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, work in every view without data, so you don't pass the CSRF token or the old input yourself. -->
`csrfField`や`old`などのLaravelの[helpers](templates.md#laravels-helpers)は、データを渡さなくてもすべてのビューで使えるので、CSRFトークンや以前の入力を自分で渡す必要はありません。

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing data with all views -->
### Sharing data with all views

<!-- Some data belongs on every page, such as the team the user is working in, which your layout's navigation shows. Rather than pass it to each view, put it on the request's context in a [middleware](middleware.md), and give your views a function that reads it. A small package of your own keeps the context key and the function that reads it together: -->
レイアウトのナビゲーションに表示する、ユーザーが作業しているチームなど、すべてのページで必要になるデータもあります。各ビューに渡す代わりに、[middleware](middleware.md)でリクエストのコンテキストに格納し、それを読み取る関数をビューに提供します。独自の小さなパッケージを用意すると、コンテキストキーとそれを読み取る関数をまとめて管理できます。

```go
package shared

import (
	"context"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/session"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type teamKey struct{}

// Team returns the team that ShareTeam found, or nil.
func Team(ctx context.Context) *models.Team {
	team, _ := ctx.Value(teamKey{}).(*models.Team)

	return team
}

// ShareTeam makes the team whose ID the session holds available to every
// view.
func ShareTeam(r *web.Request, next web.Next) *web.Response {
	id, ok := session.Value[int64](r.Session(), "team_id")
	if !ok {
		return next(r)
	}

	team, err := model.Find[models.Team](r, id)
	if err != nil {
		return web.Fail(err)
	}

	return next(r.WithContext(context.WithValue(r.Context(), teamKey{}, &team)))
}
```

<!-- Add `ShareTeam` to the `web` middleware group in `bootstrap/app.go` with `m.Web.Append(web.MiddlewareFunc(shared.ShareTeam))`. Your views can only call the functions you give them, so add a `team` function to the `ViewFuncs` option. `ViewFuncs` receives the context of each render, which holds the team that `ShareTeam` found: -->
`m.Web.Append(web.MiddlewareFunc(shared.ShareTeam))`を使って、`bootstrap/app.go`の`web`ミドルウェアグループに`ShareTeam`を追加してください。ビューが呼び出せるのは提供された関数だけなので、`ViewFuncs`オプションに`team`関数を追加します。`ViewFuncs`は各レンダリングのコンテキストを受け取ります。このコンテキストには、`ShareTeam`が見つけたチームが格納されています。

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{"team": func() *models.Team { return shared.Team(ctx) }}
},
```

<!-- Any view, including your layout, may then show the team: -->
これで、レイアウトを含むどのビューでもチームを表示できます。

```html
{{with team}}<span>{{.Name}}</span>{{end}}
```

<!-- You don't need a middleware for the logged-in user. `{{user}}` returns it in any view, or nothing for a guest. For your application's name, URL, and other settings, `config` returns its [configuration](configuration.md), as in `{{config.App.Name}}`. -->
ログイン中のユーザーのためにミドルウェアを用意する必要はありません。`{{user}}`はどのビューでもそのユーザーを返し、ゲストの場合は何も返しません。アプリケーションの名前、URL、その他の設定については、`{{config.App.Name}}`のように、`config`がその[configuration](configuration.md)を返します。

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- A view escapes every string it displays, so HTML your handler builds would show up as text. To display markup as it is, such as a post's body rendered from Markdown, pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts the post's body with the Markdown library you choose: -->
ビューは表示するすべての文字列をエスケープするため、ハンドラーで組み立てたHTMLはテキストとして表示されます。Markdownからレンダリングした投稿本文などのマークアップをそのまま表示するには、`template.HTML`としてビューに渡してください。ここで、`renderMarkdown`は、選択したMarkdownライブラリを使って投稿本文を変換する独自の関数です。

```go
return web.View("posts.show", ShowPage{Post: post, Body: template.HTML(renderMarkdown(post))})
```

```html
<h1>{{.Post.Title}}</h1>
<article>
    {{.Body}}
</article>
```

<!--
> [!WARNING]
> Never convert text a user typed to `template.HTML` without escaping or sanitizing it first. Its HTML would reach the page as it is and could run scripts in your users' browsers.
-->
> [!WARNING]
> ユーザーが入力したテキストを、事前にエスケープまたはサニタイズせずに`template.HTML`に変換することは絶対に避けてください。そのHTMLがそのままページに出力され、ユーザーのブラウザーでスクリプトが実行されるおそれがあります。

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- A page that updates part of itself, such as with [htmx](https://htmx.org), asks the server for one piece of HTML rather than the whole page. Write that piece as a block of its own in the view: -->
[htmx](https://htmx.org)を使う場合のように、ページの一部を更新するページは、ページ全体ではなくHTMLの一部分をサーバーに要求します。その部分をビュー内の独立したブロックとして記述します:

```html
<!-- resources/views/posts/create.html -->

{{template "layout" .}}

{{define "content"}}{{template "form" .}}{{end}}

{{define "form"}}
<form method="POST" action="/posts" hx-post="/posts" hx-swap="outerHTML">
    {{csrfField}}
    <input name="title" value="{{old "title" .}}">
    {{with error "title"}}<p class="error">{{.}}</p>{{end}}
    ...
</form>
{{end}}
```

<!-- To send only that block, call `Fragment` with the block's name. Laravel renders the `form` block of `posts.create` and leaves out the layout and the rest of the page: -->
そのブロックだけを送信するには、ブロック名を指定して`Fragment`を呼び出します。Laravelは`posts.create`の`form`ブロックをレンダリングし、レイアウトとページの残りの部分を省きます:

```go
return web.View("posts.create", "").Fragment("form")
```

<!-- The full page and the fragment come from one view, so the two always match. Often one handler serves both: a normal visit gets the whole page, and htmx asks for the form alone. htmx sends an `HX-Request` header with its requests, so check for that header before you call `Fragment`: -->
ページ全体とフラグメントは1つのビューから生成されるため、両者は常に一致します。多くの場合、1つのハンドラーが両方を処理します。通常のアクセスにはページ全体を返し、htmxはフォームだけを要求します。htmxはリクエストに`HX-Request`ヘッダーを付けて送信するため、`Fragment`を呼び出す前にそのヘッダーを確認します:

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

<!-- When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and give it to the view with `WithErrors`. `error` and `errors` then show these errors in place of the ones the session flashed: -->
htmxがその場で差し替えるフォームが[validation](validation.md)に失敗した場合は、リダイレクトせずに、エラーを付けてフォームを返します。`errors.AsType`でバリデーションエラーを捕捉し、`WithErrors`でビューに渡します。すると、`error`と`errors`は、セッションにフラッシュされたエラーの代わりに、これらのエラーを表示します:

```go
package posts

import (
	"errors"
	"net/http"

	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StorePost struct {
	Title string `json:"title"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{"title": {rule.Required, rule.Max(255)}}
}

func Store(r *web.Request) *web.Response {
	var form StorePost
	if err := r.Validate(&form); err != nil {
		invalid, ok := errors.AsType[*web.InputError](err)
		if !ok {
			return web.Fail(err)
		}

		return web.View("posts.create", form.Title).Fragment("form").WithErrors(invalid).
			WithStatus(http.StatusUnprocessableEntity)
	}

	// Store the post...

	return web.Redirect("/posts")
}
```

<!-- Because the handler doesn't redirect, Laravel flashes no old input, and `old` has nothing to show. Pass what the user typed to the view yourself, as this handler does with `form.Title`, and the view gives that value to `old` as the default. htmx swaps a `422` response into the page only when you [configure it to](https://htmx.org/docs/#response-handling). -->
ハンドラーがリダイレクトしないため、Laravelは以前の入力をフラッシュせず、`old`には表示するものがありません。このハンドラーが`form.Title`で行っているように、ユーザーが入力した内容を自分でビューに渡すと、ビューはその値をデフォルトとして`old`に渡します。htmxが`422`レスポンスをページ内に差し込むのは、[configure it to](https://htmx.org/docs/#response-handling)場合だけです。

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- To show your own page for an error, add a view for its status in `resources/views/errors`, such as `errors/404.html`. For every other status of a class, add `errors/4xx.html` or `errors/5xx.html`. The view receives a `web.ErrorPage` with the `Status`, its `Title`, such as "Not Found", and the `Message` for the visitor: -->
エラーに対して独自のページを表示するには、`errors/404.html`のように、そのステータス用のビューを`resources/views/errors`に追加します。同じクラスのそれ以外のすべてのステータスには、`errors/4xx.html`または`errors/5xx.html`を追加します。ビューは、`Status`、「Not Found」などの`Title`、訪問者向けの`Message`を含む`web.ErrorPage`を受け取ります:

```html
<!-- resources/views/errors/404.html -->

{{template "layout" .}}

{{define "content"}}<h1>Sorry, we couldn't find that page.</h1>{{end}}
```

```html
<!-- resources/views/errors/4xx.html -->

{{template "layout" .}}

{{define "content"}}<h1>{{.Status}}: {{.Message}}</h1>{{end}}
```

<!-- If a status has no view of its own or of its class, or its view fails to render, Laravel shows its built-in error page. A request that expects JSON still receives JSON. In debug mode, a server error still shows Laravel's debug page, so you can see what went wrong. -->
ステータス自体にもそのクラスにもビューがない場合、またはそのビューのレンダリングに失敗した場合、Laravelは組み込みのエラーページを表示します。JSONを期待するリクエストには、引き続きJSONが返されます。デバッグモードでは、サーバーエラー時に引き続きLaravelのデバッグページが表示されるため、何が問題だったのかを確認できます。

<!-- If your application uses Inertia, its [error page](inertia.md#error-pages) takes the place of these views on the routes that run `inertia.Middleware`. -->
アプリケーションでInertiaを使用している場合、`inertia.Middleware`を実行するルートでは、これらのビューの代わりにInertiaの[error page](inertia.md#error-pages)が使用されます。

<a name="reloading-and-deploying-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In debug mode, Laravel reads your views from `resources/views` on disk, and reads them again when one changes. While `npm run dev` runs, saving a view reloads the page in your browser, without restarting the application. An edit to a `.go` file or `.env` restarts the application first. -->
デバッグモードでは、Laravel はディスク上の `resources/views` からビューを読み込み、いずれかが変更されると再度読み込みます。`npm run dev` の実行中は、ビューを保存すると、アプリケーションを再起動せずにブラウザのページが再読み込みされます。`.go` ファイルまたは `.env` を編集した場合は、先にアプリケーションが再起動します。

<!-- Outside debug mode, Laravel uses the views embedded in your binary. Your servers don't need a copy of `resources/views`, and there's no view cache to warm or clear when you deploy. -->
デバッグモード以外では、Laravel はバイナリに埋め込まれたビューを使用します。サーバーに `resources/views` のコピーは必要なく、デプロイ時に事前生成やクリアが必要なビューキャッシュもありません。

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md#views) ships its views in a namespace of its own, and you render a package's view by its namespace and name, as in `web.View("inspire::quote", quote)`. Laravel's own [mail components](mail.md#mail-components) live in the `mail` namespace, too. -->
[package](packages.md#views) は独自の名前空間でビューを提供します。パッケージのビューは、`web.View("inspire::quote", quote)` のように名前空間と名前を指定してレンダリングします。Laravel 自体の [mail components](mail.md#mail-components) も、`mail` 名前空間にあります。

<!-- Sometimes you'll want to change how a package's page looks, such as to match your layout. Put your own file with the same name in `resources/views/vendor/<namespace>`, such as `resources/views/vendor/inspire/quote.html`. Your file replaces that view everywhere, and the package's other views stay as they are. To start from the package's copy, run `vendor:publish` with the namespace and the view, and edit the file it writes: -->
レイアウトに合わせるなど、パッケージのページの見た目を変更したい場合があります。`resources/views/vendor/inspire/quote.html` のように、同じ名前の独自のファイルを `resources/views/vendor/<namespace>` に配置してください。そのビューはすべての場所で独自のファイルに置き換えられ、パッケージのほかのビューはそのまま維持されます。パッケージのコピーを元に編集するには、名前空間とビューを指定して `vendor:publish` を実行し、書き出されたファイルを編集します:

```shell
go run . vendor:publish inspire quote
```

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- Your views are worth testing like the rest of your application, because a mistake in a view, such as a misspelled field, shows up only when the view renders. In your [HTTP tests](testing.md), request the page and check what it shows with `AssertSee`: -->
フィールド名のスペルミスなど、ビュー内の間違いはビューがレンダリングされるまで表面化しないため、アプリケーションのほかの部分と同様にビューもテストする価値があります。[HTTP tests](testing.md) でページをリクエストし、`AssertSee` で表示内容を確認します:

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheGreetingShowsTheName(t *testing.T) {
	client := tests.New(t)

	client.Get("/greeting").AssertOK().AssertSee("Hello, James")
}
```

<!-- `AssertSee` finds text whether you write it as it is or as the view escapes it, so `AssertSee("Tom & Jerry")` matches `Tom &amp; Jerry` in the HTML. -->
`AssertSee` は、テキストをそのまま記述しても、ビューがエスケープする形式で記述しても検索できるため、`AssertSee("Tom & Jerry")` は HTML 内の `Tom &amp; Jerry` に一致します。

<!-- To check that a handler rendered the right view with the right data, pass `AssertRenders` the view's name and the data you expect. Laravel renders it with the response's request and session and compares the HTML: -->
ハンドラが正しいデータで正しいビューをレンダリングしたことを確認するには、`AssertRenders` にビューの名前と期待するデータを渡します。Laravel はレスポンスのリクエストとセッションを使ってそのビューをレンダリングし、HTML を比較します:

```go
func TestTheGreetingGreetsJames(t *testing.T) {
	client := tests.New(t)

	client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
}
```

<!-- When the two differ, the failure shows where. A response that rendered a [fragment](#rendering-fragments) is compared with the same fragment of the view you name. -->
両者が異なる場合、テストの失敗時にその箇所が表示されます。[fragment](#rendering-fragments) をレンダリングしたレスポンスは、指定したビューの同じフラグメントと比較されます。

<!-- To check the view's name and a few values of its data without comparing the whole page, use `AssertViewIs` and `AssertViewHas`. A path names a struct's field, a map's key, or a list's index, separated by dots, as in `Posts.0.Title`. `AssertViewWhere` passes a value to your function, and `AssertViewMissing` checks that the data has no such field: -->
ページ全体を比較せずにビューの名前とデータのいくつかの値を確認するには、`AssertViewIs` と `AssertViewHas` を使います。パスは、`Posts.0.Title` のように、構造体のフィールド、マップのキー、またはリストのインデックスをドットで区切って指定します。`AssertViewWhere` は関数に値を渡し、`AssertViewMissing` はデータにそのフィールドがないことを確認します。

```go
client.Get("/posts").AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello").
	AssertViewWhere("Posts", func(posts []models.Post) bool { return len(posts) == 3 }).
	AssertViewMissing("Drafts")
```

<!-- Give each page a test whose data takes each `if` and `range` branch in its view, so a mistake in a branch that rarely runs fails a test rather than a visitor's request. -->
各ページに、そのビュー内の `if` と `range` の各分岐を通るデータを使ったテストを用意します。これにより、めったに実行されない分岐に誤りがあっても、訪問者のリクエストではなくテストが失敗するようになります。
