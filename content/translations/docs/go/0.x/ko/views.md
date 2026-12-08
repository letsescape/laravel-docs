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
라우트 핸들러에서 HTML 문서 전체를 문자열로 반환하는 방식은 실용적이지 않습니다. 뷰는 HTML을 `resources/views` 아래의 전용 파일로 분리해 핸들러가 페이지에 필요한 데이터를 불러오는 데 집중하도록 합니다.

<!-- Laravel's views are [templates](templates.md) written with Go's [`html/template`](https://pkg.go.dev/html/template), which escapes every value for the place it appears, such as HTML text, an attribute, or a URL. For example, a simple greeting view in `resources/views/greeting.html` looks like this: -->
Laravel의 뷰는 Go의 [`html/template`](https://pkg.go.dev/html/template)로 작성한 [templates](templates.md)입니다. 이 엔진은 HTML 텍스트, 속성, URL 등 값이 사용되는 위치에 맞춰 모든 값을 이스케이프합니다. 예를 들어 `resources/views/greeting.html`의 간단한 인사 뷰는 다음과 같습니다.

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

<!-- New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [htmx](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md). -->
새 Laravel 애플리케이션은 UI 대부분을 [Inertia](inertia.md)와 React로 구축하며, 이는 대화형 웹 애플리케이션에 가장 적합합니다. 뷰는 서버에서 렌더링한 HTML 페이지가 필요할 때([htmx](https://htmx.org) 같은 도구를 사용하는 경우 포함)뿐만 아니라 Inertia의 [root view](inertia.md#the-root-view) 및 HTML [emails](mail.md)에도 여전히 유용합니다.

<!--
> [!NOTE]
> Looking for details on template syntax like loops, layouts, and helpers? Check out the [templates guide](templates.md).
-->
> [!NOTE]
> 반복문, 레이아웃, 헬퍼 같은 템플릿 문법에 관한 자세한 내용을 찾고 계신가요? [templates guide](templates.md)를 확인하세요.

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with `web.View`: -->
뷰를 만들려면 `resources/views`에 확장자가 `.html`인 파일을 배치하고, 핸들러에서 `web.View`로 반환하세요.

```go
package greetings

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

<!-- The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the view, which the view reads as `.`. For a view that needs no data, pass `nil`: `web.View("about", nil)`. -->
첫 번째 인수는 뷰의 이름(`resources/views` 내 경로에서 `.html` 확장자를 제외한 값)이고, 두 번째 인수는 뷰에 전달할 데이터이며, 뷰에서는 이를 `.`으로 읽습니다. 데이터가 필요 없는 뷰에는 `nil`을 전달하세요: `web.View("about", nil)`.

<!-- The view renders right after your handler returns. If the view doesn't exist, or reads a field that its data doesn't have, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed. -->
뷰는 핸들러가 반환된 직후에 렌더링됩니다. 뷰가 존재하지 않거나 데이터에 없는 필드를 읽으면 Laravel은 `500` 오류로 응답합니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지에 뷰 이름과 오류가 발생한 줄이 표시됩니다.

<!-- For a static page that needs no handler logic or data of its own, register it directly in `routes/web.go` with [`route.View("/about", "about", nil)`](routing.md#view-and-inertia-routes). -->
별도의 핸들러 로직이나 데이터가 필요 없는 정적 페이지는 `routes/web.go`에서 [`route.View("/about", "about", nil)`](routing.md#view-and-inertia-routes)로 직접 등록하세요.

<a name="nested-view-directories"></a>
<!-- ### Nested view directories -->
### Nested view directories

<!-- Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`: -->
뷰를 `resources/views` 아래의 하위 디렉터리로 구성할 수 있습니다. 중첩된 뷰를 참조할 때는 점 표기법을 사용하므로 `resources/views/admin/profile.html`은 `admin.profile`로 렌더링합니다.

```go
return web.View("admin.profile", user)
```

<!-- Views include other nested views using the same dot notation (`{{template "admin.sidebar" .}}`). Because dots stand for directories, keep them out of your file names. -->
뷰는 동일한 점 표기법(`{{template "admin.sidebar" .}}`)을 사용하여 다른 중첩 뷰를 포함합니다. 점은 디렉터리를 나타내므로 파일 이름에는 점을 넣지 마세요.

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- Sometimes a page has a view of its own for some records and a shared view for the rest, like a pricing page with a custom layout for a few plans. To check whether a view exists before rendering it, call `view.Exists` with the request and the view's name. It checks both your application's views and views registered by [packages](#views-from-packages): -->
일부 요금제에 맞춤 레이아웃을 사용하는 가격 안내 페이지처럼, 페이지가 일부 레코드에는 전용 뷰를 사용하고 나머지에는 공통 뷰를 사용하는 경우가 있습니다. 렌더링하기 전에 뷰가 존재하는지 확인하려면 요청과 뷰 이름을 전달하여 `view.Exists`를 호출하세요. 이 함수는 애플리케이션의 뷰와 [packages](#views-from-packages)에서 등록한 뷰를 모두 확인합니다:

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
HTTP 응답 대신 뷰에서 렌더링한 HTML이 필요한 경우가 있습니다(예를 들어 생성한 보고서를 [file storage](filesystem.md)에 저장할 때). 요청, 뷰 이름, 데이터를 전달하여 `view.Render`를 호출하면 HTML을 바이트로 반환합니다:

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
[job](queues.md) 또는 [command](console.md)에서는 `r` 대신 전달받은 `ctx`를 전달하세요. 요청이 없어도 뷰는 `route`로 링크를 만들고 `config`을 읽을 수 있지만, 요청을 읽는 헬퍼(`csrfField`, `auth`, `head`)는 렌더링을 실패하게 합니다.

<!--
> [!WARNING]
> Your site's layout usually calls `head`, so a view that extends that layout fails to render from a job or a command. Give such a view a small layout of its own that calls none of the request's helpers.
-->
> [!WARNING]
> 사이트의 레이아웃은 보통 `head`을 호출하므로, 해당 레이아웃을 확장하는 뷰는 작업이나 명령에서 렌더링되지 않습니다. 이런 뷰에는 요청 헬퍼를 전혀 호출하지 않는 작은 전용 레이아웃을 만들어 주세요.

<a name="passing-data-to-views"></a>
<!-- ## Passing data to views -->
## Passing data to views

<!-- A view receives one value from your handler. Most pages show more than one thing (like a title and a list of users), so pass a struct, and each of its fields becomes a value the view reads by name. For example, this handler loads the users and passes them to the view along with a title, so the view below can loop over `.Users` and render `{{.Title}}`: -->
뷰는 핸들러에서 하나의 값을 받습니다. 대부분의 페이지는 제목과 사용자 목록처럼 여러 항목을 표시하므로 구조체를 전달하세요. 그러면 구조체의 각 필드는 뷰에서 이름으로 읽을 수 있는 값이 됩니다. 예를 들어, 이 핸들러는 사용자를 불러와 제목과 함께 뷰에 전달하므로, 아래 뷰는 `.Users`을 순회하고 `{{.Title}}`을 렌더링할 수 있습니다:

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
뷰는 내보낸 필드와 메서드만 읽을 수 있으므로 이름을 대문자로 시작하세요. 여러 핸들러가 같은 뷰를 렌더링할 때는 구조체 정의가 특히 유용합니다. 컴파일러가 모든 핸들러에서 올바른 필드를 제공하는지 확인하기 때문입니다. `map[string]any`를 전달할 수도 있지만, 이 경우 키의 오타는 실패를 일으키지 않고 아무것도 렌더링하지 않습니다.

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing data with all views -->
### Sharing data with all views

<!-- When every view in your application needs the same value, like your support email address, read it from your [configuration](configuration.md) with the `config` helper rather than passing it from each handler: -->
애플리케이션의 모든 뷰에서 지원 이메일 주소처럼 동일한 값이 필요하다면, 각 핸들러에서 전달하는 대신 `config` 헬퍼를 사용해 [configuration](configuration.md)에서 읽으세요:

```html
<a href="mailto:{{config.Mail.FromAddress}}">Contact support</a>
```

<!-- For a value that your configuration doesn't hold, add a function that returns it to the `ViewFuncs` option in `bootstrap/app.go`. To learn how, check out the templates guide's section on [functions of your own](templates.md#functions-of-your-own). -->
설정에 없는 값이라면 해당 값을 반환하는 함수를 `bootstrap/app.go`의 `ViewFuncs` 옵션에 추가하세요. 방법은 템플릿 가이드의 [functions of your own](templates.md#functions-of-your-own) 절을 참고하세요.

<!-- For data that varies per request, such as the team the user is working in, call `view.Share` inside a [middleware](middleware.md). `view.Share` returns a copy of the request that carries the value, so pass that copy on to `next`. Only views rendered during that request receive the shared value: -->
사용자가 작업 중인 팀처럼 요청마다 다른 데이터는 [middleware](middleware.md) 안에서 `view.Share`를 호출하세요. `view.Share`는 해당 값을 담은 요청의 복사본을 반환하므로 그 복사본을 `next`로 전달하세요. 해당 요청 중에 렌더링되는 뷰만 공유 값을 받습니다.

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
`bootstrap/app.go`에서 `m.Web.Append(web.MiddlewareFunc(teams.ShareCurrent))`로 `ShareCurrent`를 `web` 미들웨어 그룹에 추가하세요. 그러면 레이아웃을 포함하여 해당 요청이 렌더링하는 모든 뷰에서 `shared`로 팀을 읽을 수 있습니다. 요청에서 해당 이름을 공유하지 않았다면 아무것도 반환하지 않습니다.

```html
{{with shared "team"}}<span>{{.Name}}</span>{{end}}
```

<!-- When two middleware share a value under the same name, views receive the value from the middleware closer to the handler. You don't need to share the logged-in user, because `{{user}}` returns it in any view, or nothing for a guest. -->
두 미들웨어가 같은 이름으로 값을 공유하면 뷰는 핸들러에 더 가까운 미들웨어의 값을 받습니다. 로그인한 사용자는 따로 공유할 필요가 없습니다. 어느 뷰에서든 `{{user}}`가 사용자를 반환하며 게스트라면 아무것도 반환하지 않습니다.

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- Because views escape every string they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup (like a post body converted from Markdown), pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts Markdown with the library you choose: -->
뷰는 출력하는 모든 문자열을 이스케이프하므로, 핸들러에서 만든 원시 HTML은 일반 텍스트로 표시됩니다. Markdown에서 변환한 게시물 본문처럼 신뢰할 수 있는 HTML 마크업을 렌더링하려면, `template.HTML` 타입으로 뷰에 전달하세요. 여기서 `renderMarkdown`은 선택한 라이브러리를 사용해 Markdown을 변환하도록 직접 만든 함수입니다:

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
그러면 뷰는 `{{.Body}}`를 마크업으로 출력합니다.

<!--
> [!WARNING]
> Never convert untrusted user input to `template.HTML` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.
-->
> [!WARNING]
> 신뢰할 수 없는 사용자 입력은 먼저 이스케이프하거나 정제하지 않은 채 절대로 `template.HTML` 타입으로 변환하지 마세요. 이스케이프되지 않은 HTML은 작성된 그대로 렌더링되며 크로스 사이트 스크립팅(XSS) 공격을 허용할 수 있습니다.

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- Sometimes a request only needs one section of a page, like a form that [htmx](https://htmx.org) swaps in place after a submission. Instead of duplicating markup in a second view, render a single named block from the existing view. For example, this view defines its form as a `form` block: -->
때로는 제출 후 [htmx](https://htmx.org)이 기존 위치에서 교체하는 폼처럼, 요청에 페이지의 한 부분만 필요한 경우가 있습니다. 두 번째 뷰에 마크업을 복제하는 대신, 기존 뷰에서 이름이 지정된 블록 하나를 렌더링하세요. 예를 들어, 이 뷰는 폼을 `form` 블록으로 정의합니다:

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
레이아웃이나 나머지 페이지 없이 `form` 블록만 렌더링하려면 응답의 `Fragment`를 호출하세요.

```go
return web.View("posts.create", "").Fragment("form")
```

<!-- If a single handler serves both full page loads and partial updates, call `Fragment` only when the request asks for a piece of the page. htmx sends an `HX-Request` header with each of its requests: -->
하나의 핸들러가 전체 페이지 로드와 부분 갱신을 모두 처리한다면 요청이 페이지 일부를 요구할 때만 `Fragment`를 호출하세요. htmx는 각 요청에 `HX-Request` 헤더를 전송합니다.

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

<!-- Now a normal visit to `/posts/create` renders the full page, while htmx receives only the `form` block. -->
이제 `/posts/create`에 일반적으로 방문하면 전체 페이지를 렌더링하고, htmx는 `form` 블록만 받습니다.

<!-- When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and pass it to the view with `WithErrors`, so the view's `error` and `errors` helpers show it: -->
htmx가 제자리에서 교체하는 폼의 [validation](validation.md)이 실패하면 리다이렉트하지 말고 오류와 함께 폼을 다시 보내세요. `errors.AsType`으로 유효성 검증 오류를 잡고 `WithErrors`로 뷰에 전달하면 뷰의 `error`와 `errors` 헬퍼가 이를 표시합니다.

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
핸들러가 리다이렉트하지 않으므로 Laravel은 이전 입력을 플래시 저장하지 않습니다. 이 핸들러의 `form.Title`처럼 사용자 입력을 직접 뷰에 전달하세요. 뷰는 이를 `old`의 기본값으로 전달합니다. htmx는 기본적으로 `422` 응답으로 교체하지 않으므로 [configure it to](https://htmx.org/docs/#response-handling)를 참고해 설정하세요.

<a name="reloading-and-deploying-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In [debug mode](configuration.md#debug-mode), Laravel reads your views from `resources/views` on disk and reads them again when one changes, so your edits appear without restarting the application. While `npm run dev` runs, saving a view also reloads the page in your browser. -->
[debug mode](configuration.md#debug-mode)에서 Laravel은 디스크의 `resources/views`에서 뷰를 읽고, 파일이 변경되면 다시 읽습니다. 따라서 애플리케이션을 재시작하지 않아도 수정 사항이 반영됩니다. `npm run dev`가 실행 중이면 뷰 저장 시 브라우저 페이지도 새로고침됩니다.

<!-- Outside debug mode, Laravel uses views compiled into your application's binary. New applications embed the `resources/views` directory in `resources/resources.go` and pass it to Laravel as the `Views` option in `bootstrap/app.go`, so your servers don't need a copy of `resources/views`. Laravel parses every view when the application starts, so a view with a syntax error stops the application with an error that names the file. -->
디버그 모드가 아니면 Laravel은 애플리케이션 바이너리에 컴파일된 뷰를 사용합니다. 새 애플리케이션은 `resources/resources.go`에 `resources/views` 디렉터리를 임베드하고, `bootstrap/app.go`의 `Views` 옵션으로 Laravel에 전달합니다. 따라서 서버에 `resources/views` 사본이 필요하지 않습니다. Laravel은 애플리케이션 시작 시 모든 뷰를 파싱하므로, 문법 오류가 있는 뷰는 파일 이름을 표시하는 오류와 함께 애플리케이션을 중지시킵니다.

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md) that provides pages or emails ships its own views by embedding them in its module, then registering them under a namespace with `app.Views` in its `Register` method: -->
페이지나 이메일을 제공하는 [package](packages.md)는 자체 뷰를 모듈에 임베드하고 `Register` 메서드의 `app.Views`로 네임스페이스 아래에 등록합니다.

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
패키지 뷰는 `namespace::` 접두사로 참조하므로 `inspire::quote`는 패키지의 `views/quote.html`을 가리킵니다. Laravel의 [mail components](mail.md#mail-components)는 `mail` 네임스페이스에 있습니다.

<!-- To override a package's view in your application, place your customized view at `resources/views/vendor/inspire/quote.html`, which Laravel checks before falling back to the package's copy. To start from the package's copy, run `vendor:publish` with the namespace and the view's name, then edit the file it writes: -->
애플리케이션에서 패키지 뷰를 재정의하려면 수정한 뷰를 `resources/views/vendor/inspire/quote.html`에 배치하세요. Laravel은 패키지의 뷰를 사용하기 전에 이 파일을 확인합니다. 패키지의 뷰에서 시작하려면 네임스페이스와 뷰 이름으로 `vendor:publish`를 실행한 뒤 생성된 파일을 수정하세요.

```shell
laravel vendor:publish inspire quote
```

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it: -->
[HTTP tests](testing.md)에서 응답이 어떤 뷰를 렌더링했는지 검증하고 전달된 데이터를 검사할 수 있습니다.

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
`AssertViewHas`, `AssertViewMissing`, `AssertViewPresent`, `AssertViewWhere`는 점으로 구분한 구조체 필드, 맵 키, 목록 인덱스의 경로를 받아 `web.View`에 직접 전달한 데이터를 검사합니다. 미들웨어가 [shared](#sharing-data-with-all-views)한 데이터는 검사하지 않습니다. 렌더링된 HTML 자체를 검증하려면 `AssertSee`를 사용하세요. 뷰의 이스케이프 여부와 관계없이 텍스트를 찾으므로 `AssertSee("Tom & Jerry")`는 `Tom &amp; Jerry`와 일치합니다.

<!-- To check the whole page at once, pass `AssertRenders` the view's name and the data you expect. Laravel renders that view with the response's request and session and compares the HTML, showing where the two differ: -->
페이지 전체를 한 번에 확인하려면 `AssertRenders`에 뷰 이름과 예상 데이터를 전달하세요. Laravel은 응답의 요청과 세션으로 해당 뷰를 렌더링하고 HTML을 비교하여 차이를 표시합니다.

```go
client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
```
