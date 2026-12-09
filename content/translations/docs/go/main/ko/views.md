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
핸들러에서 HTML 페이지 전체를 문자열로 만드는 것은 실용적이지 않습니다. 뷰는 HTML을 `resources/views` 아래의 별도 파일에 두므로, 핸들러는 페이지에 필요한 데이터만 수집하면 됩니다. 뷰는 Go의 [`html/template`](https://pkg.go.dev/html/template)로 작성하며, 이는 각 값이 나타나는 위치가 HTML 텍스트인지, 속성인지, URL인지, 스크립트인지에 따라 값을 이스케이프합니다. 다음은 사용자의 이름으로 인사하는 뷰입니다:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

<!-- New applications build most of their pages in React with [Inertia](inertia.md), which fits interactive applications best. Views are still the right tool when you want pages rendered on the server, such as with [htmx](https://htmx.org), and Inertia itself uses one view, `resources/views/app.html`, as the HTML document around every page. -->
새 애플리케이션은 대화형 애플리케이션에 가장 적합한 [Inertia](inertia.md)를 사용하여 대부분의 페이지를 React로 만듭니다. [htmx](https://htmx.org)를 사용할 때처럼 서버에서 페이지를 렌더링하려는 경우에는 여전히 뷰가 적합한 도구이며, Inertia 자체도 모든 페이지를 감싸는 HTML 문서로 `resources/views/app.html` 뷰 하나를 사용합니다.

<!-- This page covers creating views and giving them data. To learn the template syntax itself, such as loops, layouts, and components, check out the [templates guide](templates.md). To give each page its own title, description, and social tags, check out the [head metadata guide](head.md). -->
이 페이지에서는 뷰를 만들고 데이터를 전달하는 방법을 다룹니다. 반복문, 레이아웃, 컴포넌트와 같은 템플릿 문법 자체를 알아보려면 [templates guide](templates.md)를 확인하세요. 각 페이지에 고유한 제목, 설명, 소셜 태그를 지정하려면 [head metadata guide](head.md)를 확인하세요.

<a name="creating-and-rendering-views"></a>
<!-- ## Creating and rendering views -->
## Creating and rendering views

<!-- To create a view, place a file with the `.html` extension in `resources/views`. Its name is its path without the extension, so `resources/views/greeting.html` is `greeting`. Return it from a handler with `web.View`, and give it its data: -->
뷰를 만들려면 `.html` 확장자를 가진 파일을 `resources/views`에 넣으세요. 뷰의 이름은 확장자를 제외한 경로이므로, `resources/views/greeting.html`의 이름은 `greeting`입니다. 핸들러에서 `web.View`로 뷰를 반환하고 데이터를 전달하세요:

```go
package greetings

import "github.com/laravel/go-framework/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

<!-- The view renders after your handler returns. If the view fails, such as when a link names a route that doesn't exist or the view reads a field its data doesn't have, Laravel responds with a `500`. A view name that doesn't exist also gets a `500`. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed. -->
뷰는 핸들러가 반환된 후에 렌더링됩니다. 링크가 존재하지 않는 라우트를 지정하거나 뷰가 데이터에 없는 필드를 읽는 경우처럼 뷰에서 오류가 발생하면, Laravel은 `500`으로 응답합니다. 존재하지 않는 뷰 이름에도 `500`으로 응답합니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지에 뷰 이름과 오류가 발생한 줄이 표시됩니다.

<!-- Some pages have no logic behind them, such as an about page whose content lives entirely in its view. Writing a handler that only renders the view would add a function with nothing in it, so you may register the route with `route.View` in `routes/web.go` instead. Give it the URI, the view's name, and the view's data: -->
콘텐츠 전체가 뷰에 있는 소개 페이지처럼, 별도의 로직이 없는 페이지도 있습니다. 뷰를 렌더링하기만 하는 핸들러를 작성하면 그 외에는 아무 내용도 없는 함수가 추가되므로, 대신 `routes/web.go`에서 `route.View`로 라우트를 등록할 수 있습니다. URI, 뷰 이름, 뷰 데이터를 전달하세요:

```go
route.View("/about", "about", nil)
```

<a name="generating-views"></a>
<!-- ### Embedding views -->
### Embedding views

<!-- Your views compile into your application's binary, so a deploy ships one file. New applications embed the `resources/views` directory in `resources/resources.go`, and `bootstrap/app.go` gives the embedded files to Laravel as the `Views` option: -->
뷰는 애플리케이션 바이너리에 포함되어 컴파일되므로, 배포할 때는 파일 하나만 전달합니다. 새 애플리케이션은 `resources/resources.go`에서 `resources/views` 디렉터리를 임베드하며, `bootstrap/app.go`는 임베드된 파일을 `Views` 옵션으로 Laravel에 전달합니다:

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
뷰를 생성하거나 컴파일하기 위해 명령을 실행할 필요는 없습니다. Laravel은 애플리케이션이 시작될 때 모든 뷰를 파싱하므로, 구문 오류가 있거나 정의되지 않은 함수를 호출하는 뷰가 있으면 해당 파일 이름을 명시하는 오류와 함께 애플리케이션이 중지됩니다.

<a name="nested-view-directories"></a>
<!-- ### Organizing views -->
### Organizing views

<!-- As your application grows, you may group its views in subdirectories, such as `resources/views/admin`. Name a view in a subdirectory with dots in place of slashes, so `resources/views/admin/dashboard.html` is `admin.dashboard`: -->
애플리케이션이 커지면 `resources/views/admin` 같은 하위 디렉터리에 뷰를 모아 둘 수 있습니다. 하위 디렉터리에 있는 뷰는 슬래시 대신 점을 사용해 이름을 지정하므로, `resources/views/admin/dashboard.html`은 `admin.dashboard`이 됩니다:

```go
return web.View("admin.dashboard", stats)
```

<!-- Views include each other by the same dotted names, as in `{{template "admin.sidebar" .}}`. Because dots stand for directories, keep them out of your file names. -->
뷰는 `{{template "admin.sidebar" .}}`처럼 동일한 점 표기법 이름으로 다른 뷰를 포함합니다. 점은 디렉터리를 나타내므로 파일 이름에는 점을 사용하지 마세요.

<a name="determining-if-a-view-exists"></a>
<!-- ### Determining if a view exists -->
### Determining if a view exists

<!-- Sometimes a page has a view of its own for some records and a shared one for the rest, such as a pricing page with a custom layout for a few plans. To check whether a view exists, call `view.Exists` with the view's name. It finds your own views and those of [packages](#views-from-packages): -->
때로는 일부 요금제에 사용자 지정 레이아웃을 적용한 가격 안내 페이지처럼, 일부 레코드에는 전용 뷰를 사용하고 나머지에는 공용 뷰를 사용하는 페이지가 있습니다. 뷰가 존재하는지 확인하려면 뷰 이름을 인수로 `view.Exists`을 호출하세요. 직접 만든 뷰와 [packages](#views-from-packages)의 뷰를 찾습니다:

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
월간 보고서의 사본을 [file storage](filesystem.md)에 저장할 때처럼, 응답 대신 뷰의 HTML이 필요한 경우가 있습니다. `view.Render`은 뷰를 렌더링하고 해당 HTML을 바이트로 반환합니다. 핸들러에서는 뷰의 헬퍼가 요청을 읽을 수 있도록 `r`을 전달하세요:

```go
html, err := view.Render(r, "reports.summary", report)
if err != nil {
	return web.Fail(err)
}
```

<!-- In a job or a command, pass the `ctx` it received. There is no request there, so the view may build links with `route`, read `config`, and call `vite`, but the helpers that read the request, such as `csrfField`, `auth`, and `head`, fail the render. Your site's layout usually calls `head`, so a page that extends that layout fails too. -->
작업이나 명령에서는 전달받은 `ctx`를 전달하세요. 여기에는 요청이 없으므로 뷰에서 `route`로 링크를 만들고, `config`를 읽고, `vite`를 호출할 수는 있지만, `csrfField`, `auth`, `head`처럼 요청을 읽는 헬퍼를 사용하면 렌더링이 실패합니다. 사이트의 레이아웃은 보통 `head`를 호출하므로, 해당 레이아웃을 확장하는 페이지도 실패합니다.

<!-- For example, to save a copy of a report from a command, put the report in a view of its own, such as `reports.summary`. Your page includes `reports.summary` in its `content` block, and the copy uses a small layout that calls none of the request's helpers: -->
예를 들어, 명령에서 보고서 사본을 저장하려면 보고서를 `reports.summary` 같은 별도의 뷰에 넣으세요. 페이지는 `content` 블록에 `reports.summary`을 포함하고, 사본은 요청의 헬퍼를 전혀 호출하지 않는 작은 레이아웃을 사용합니다:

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
뷰는 핸들러에서 하나의 값을 받으며, 뷰에서는 이 값을 `.`이라고 부릅니다. 대부분의 페이지는 제목과 사용자 목록처럼 여러 항목을 표시하므로, 구조체를 전달하고 뷰에서 필드 이름으로 각 값을 읽도록 하세요. 예를 들어, 다음 핸들러는 사용자를 불러와 제목과 함께 뷰에 전달합니다:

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
뷰는 내보낸 필드와 메서드만 읽을 수 있으므로 이름을 대문자로 시작하세요. 뷰가 구조체에 없는 필드를 읽으면 렌더링이 실패합니다. 맵은 더 유연하게 처리하며, 키가 없으면 아무것도 렌더링하지 않습니다.

<!-- Laravel's [helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, work in every view without data, so you don't pass the CSRF token or the old input yourself. -->
`csrfField` 및 `old` 같은 Laravel의 [helpers](templates.md#laravels-helpers)는 데이터 없이도 모든 뷰에서 작동하므로 CSRF 토큰이나 이전 입력값을 직접 전달할 필요가 없습니다.

<a name="sharing-data-with-all-views"></a>
<!-- ### Sharing data with all views -->
### Sharing data with all views

<!-- Some data belongs on every page, such as the team the user is working in, which your layout's navigation shows. Rather than pass it to each view, put it on the request's context in a [middleware](middleware.md), and give your views a function that reads it. A small package of your own keeps the context key and the function that reads it together: -->
레이아웃의 내비게이션에 표시되는, 사용자가 작업 중인 팀처럼 모든 페이지에 필요한 데이터도 있습니다. 각 뷰에 전달하는 대신 [middleware](middleware.md)에서 요청의 컨텍스트에 저장하고, 이를 읽는 함수를 뷰에 제공하세요. 직접 만든 작은 패키지에 컨텍스트 키와 이를 읽는 함수를 함께 보관할 수 있습니다:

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
`m.Web.Append(web.MiddlewareFunc(shared.ShareTeam))`을 사용하여 `bootstrap/app.go`의 `web` 미들웨어 그룹에 `ShareTeam`을 추가하세요. 뷰는 제공된 함수만 호출할 수 있으므로 `ViewFuncs` 옵션에 `team` 함수를 추가하세요. `ViewFuncs`은 각 렌더링의 컨텍스트를 받으며, 이 컨텍스트에는 `ShareTeam`이 찾은 팀이 들어 있습니다:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{"team": func() *models.Team { return shared.Team(ctx) }}
},
```

<!-- Any view, including your layout, may then show the team: -->
그러면 레이아웃을 포함한 모든 뷰에서 팀을 표시할 수 있습니다:

```html
{{with team}}<span>{{.Name}}</span>{{end}}
```

<!-- You don't need a middleware for the logged-in user. `{{user}}` returns it in any view, or nothing for a guest. For your application's name, URL, and other settings, `config` returns its [configuration](configuration.md), as in `{{config.App.Name}}`. -->
로그인한 사용자를 위한 미들웨어는 필요하지 않습니다. `{{user}}`은 모든 뷰에서 해당 사용자를 반환하며, 게스트인 경우 아무것도 반환하지 않습니다. 애플리케이션 이름, URL 및 기타 설정의 경우 `{{config.App.Name}}`처럼 `config`이 애플리케이션의 [configuration](configuration.md)를 반환합니다.

<a name="passing-markup"></a>
<!-- ### Passing markup -->
### Passing markup

<!-- A view escapes every string it displays, so HTML your handler builds would show up as text. To display markup as it is, such as a post's body rendered from Markdown, pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts the post's body with the Markdown library you choose: -->
뷰는 표시하는 모든 문자열을 이스케이프하므로 핸들러에서 만든 HTML은 텍스트로 표시됩니다. Markdown에서 렌더링한 게시물 본문처럼 마크업을 그대로 표시하려면 `template.HTML`로 뷰에 전달하세요. 여기서 `renderMarkdown`은 선택한 Markdown 라이브러리로 게시물 본문을 변환하는, 직접 작성한 함수입니다:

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
> 사용자가 입력한 텍스트는 먼저 이스케이프하거나 안전하게 정제하지 않고는 절대로 `template.HTML`로 변환하지 마세요. 해당 HTML이 페이지에 그대로 전달되어 사용자의 브라우저에서 스크립트를 실행할 수 있습니다.

<a name="rendering-fragments"></a>
<!-- ## Rendering fragments -->
## Rendering fragments

<!-- A page that updates part of itself, such as with [htmx](https://htmx.org), asks the server for one piece of HTML rather than the whole page. Write that piece as a block of its own in the view: -->
[htmx](https://htmx.org) 등을 사용하여 일부를 업데이트하는 페이지는 전체 페이지 대신 HTML의 한 부분을 서버에 요청합니다. 뷰에서 해당 부분을 별도의 블록으로 작성하세요:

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
해당 블록만 보내려면 블록 이름으로 `Fragment`을 호출하세요. Laravel은 `posts.create`의 `form` 블록을 렌더링하고 레이아웃과 페이지의 나머지 부분은 제외합니다:

```go
return web.View("posts.create", "").Fragment("form")
```

<!-- The full page and the fragment come from one view, so the two always match. Often one handler serves both: a normal visit gets the whole page, and htmx asks for the form alone. htmx sends an `HX-Request` header with its requests, so check for that header before you call `Fragment`: -->
전체 페이지와 프래그먼트는 하나의 뷰에서 나오므로 항상 일치합니다. 보통 하나의 핸들러가 둘 다 처리합니다. 일반적인 방문에는 전체 페이지를 제공하고, htmx는 폼만 요청합니다. htmx는 요청에 `HX-Request` 헤더를 보내므로 `Fragment`을 호출하기 전에 해당 헤더가 있는지 확인하세요:

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

<!-- When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and give it to the view with `WithErrors`. `error` and `errors` then show these errors in place of the ones the session flashed: -->
htmx가 제자리에서 교체하는 폼이 [validation](validation.md)에 실패하면 리디렉션하는 대신 오류와 함께 폼을 다시 보내세요. `errors.AsType`으로 유효성 검사 오류를 잡고, `WithErrors`로 뷰에 전달하세요. 그러면 `error`과 `errors`는 세션에 플래시된 오류 대신 이 오류를 표시합니다:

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
핸들러가 리디렉션하지 않으므로 Laravel은 이전 입력을 플래시하지 않으며, `old`에는 표시할 내용이 없습니다. 이 핸들러가 `form.Title`로 하는 것처럼 사용자가 입력한 내용을 직접 뷰에 전달하면, 뷰는 해당 값을 `old`에 기본값으로 전달합니다. htmx는 [configure it to](https://htmx.org/docs/#response-handling)하는 경우에만 `422` 응답을 페이지에 교체해 넣습니다.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- To show your own page for an error, add a view for its status in `resources/views/errors`, such as `errors/404.html`. For every other status of a class, add `errors/4xx.html` or `errors/5xx.html`. The view receives a `web.ErrorPage` with the `Status`, its `Title`, such as "Not Found", and the `Message` for the visitor: -->
오류에 대해 자체 페이지를 표시하려면 `resources/views/errors`에 `errors/404.html`과 같은 해당 상태의 뷰를 추가하세요. 같은 상태 코드 계열의 나머지 모든 상태에는 `errors/4xx.html` 또는 `errors/5xx.html`을 추가하세요. 뷰는 `Status`, "Not Found"와 같은 해당 상태의 `Title`, 방문자를 위한 `Message`이 담긴 `web.ErrorPage`을 받습니다:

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
상태 자체나 해당 상태 코드 계열에 대한 뷰가 없거나 뷰 렌더링에 실패하면 Laravel은 내장 오류 페이지를 표시합니다. JSON을 기대하는 요청에는 여전히 JSON이 반환됩니다. 디버그 모드에서는 서버 오류가 발생해도 Laravel의 디버그 페이지가 표시되므로 무엇이 잘못되었는지 확인할 수 있습니다.

<!-- If your application uses Inertia, its [error page](inertia.md#error-pages) takes the place of these views on the routes that run `inertia.Middleware`. -->
애플리케이션에서 Inertia를 사용하면 `inertia.Middleware`을 실행하는 라우트에서 Inertia의 [error page](inertia.md#error-pages)이 이러한 뷰를 대신합니다.

<a name="reloading-and-deploying-views"></a>
<!-- ## Reloading and deploying views -->
## Reloading and deploying views

<!-- In debug mode, Laravel reads your views from `resources/views` on disk, and reads them again when one changes. While `npm run dev` runs, saving a view reloads the page in your browser, without restarting the application. An edit to a `.go` file or `.env` restarts the application first. -->
디버그 모드에서 Laravel은 디스크의 `resources/views`에서 뷰를 읽고, 뷰가 변경되면 다시 읽습니다. `npm run dev`이 실행 중일 때 뷰를 저장하면 애플리케이션을 다시 시작하지 않고 브라우저의 페이지를 새로고침합니다. `.go` 파일이나 `.env`을 수정하면 먼저 애플리케이션을 다시 시작합니다.

<!-- Outside debug mode, Laravel uses the views embedded in your binary. Your servers don't need a copy of `resources/views`, and there's no view cache to warm or clear when you deploy. -->
디버그 모드가 아닐 때 Laravel은 바이너리에 내장된 뷰를 사용합니다. 서버에 `resources/views`의 사본이 필요하지 않으며, 배포할 때 미리 채우거나 지울 뷰 캐시도 없습니다.

<a name="views-from-packages"></a>
<!-- ## Views from packages -->
## Views from packages

<!-- A [package](packages.md#views) ships its views in a namespace of its own, and you render a package's view by its namespace and name, as in `web.View("inspire::quote", quote)`. Laravel's own [mail components](mail.md#mail-components) live in the `mail` namespace, too. -->
[package](packages.md#views)는 자체 네임스페이스에 뷰를 포함해 배포하며, `web.View("inspire::quote", quote)`처럼 네임스페이스와 이름으로 패키지의 뷰를 렌더링합니다. Laravel 자체의 [mail components](mail.md#mail-components)도 `mail` 네임스페이스에 있습니다.

<!-- Sometimes you'll want to change how a package's page looks, such as to match your layout. Put your own file with the same name in `resources/views/vendor/<namespace>`, such as `resources/views/vendor/inspire/quote.html`. Your file replaces that view everywhere, and the package's other views stay as they are. To start from the package's copy, run `vendor:publish` with the namespace and the view, and edit the file it writes: -->
레이아웃에 맞추는 등의 이유로 패키지 페이지의 모양을 변경하고 싶을 때가 있습니다. `resources/views/vendor/inspire/quote.html`처럼 `resources/views/vendor/<namespace>`에 같은 이름의 파일을 직접 넣으세요. 이 파일은 모든 곳에서 해당 뷰를 대체하며, 패키지의 다른 뷰는 그대로 유지됩니다. 패키지의 사본을 바탕으로 시작하려면 네임스페이스와 뷰를 지정해 `vendor:publish`를 실행하고, 생성된 파일을 수정하세요:

```shell
go run . vendor:publish inspire quote
```

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- Your views are worth testing like the rest of your application, because a mistake in a view, such as a misspelled field, shows up only when the view renders. In your [HTTP tests](testing.md), request the page and check what it shows with `AssertSee`: -->
뷰도 애플리케이션의 다른 부분처럼 테스트할 가치가 있습니다. 필드 이름의 오타 같은 뷰의 실수는 뷰가 렌더링될 때만 드러나기 때문입니다. [HTTP tests](testing.md)에서 페이지를 요청하고 `AssertSee`로 표시되는 내용을 확인하세요:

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
`AssertSee`는 텍스트를 있는 그대로 작성하든 뷰에서 이스케이프한 형태로 작성하든 찾아내므로, `AssertSee("Tom & Jerry")`은 HTML의 `Tom &amp; Jerry`와 일치합니다.

<!-- To check that a handler rendered the right view with the right data, pass `AssertRenders` the view's name and the data you expect. Laravel renders it with the response's request and session and compares the HTML: -->
핸들러가 올바른 데이터로 올바른 뷰를 렌더링했는지 확인하려면 `AssertRenders`에 뷰 이름과 예상 데이터를 전달하세요. Laravel은 응답의 요청과 세션을 사용해 해당 뷰를 렌더링하고 HTML을 비교합니다:

```go
func TestTheGreetingGreetsJames(t *testing.T) {
	client := tests.New(t)

	client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
}
```

<!-- When the two differ, the failure shows where. A response that rendered a [fragment](#rendering-fragments) is compared with the same fragment of the view you name. -->
둘이 다르면 실패 메시지에 차이가 나는 위치가 표시됩니다. [fragment](#rendering-fragments)를 렌더링한 응답은 지정한 뷰의 동일한 프래그먼트와 비교됩니다.

<!-- To check the view's name and a few values of its data without comparing the whole page, use `AssertViewIs` and `AssertViewHas`. A path names a struct's field, a map's key, or a list's index, separated by dots, as in `Posts.0.Title`. `AssertViewWhere` passes a value to your function, and `AssertViewMissing` checks that the data has no such field: -->
전체 페이지를 비교하지 않고 뷰의 이름과 데이터 값 몇 가지를 확인하려면 `AssertViewIs` 및 `AssertViewHas`을 사용하세요. 경로는 `Posts.0.Title`처럼 점으로 구분하여 구조체의 필드, 맵의 키 또는 리스트의 인덱스를 지정합니다. `AssertViewWhere`은 값을 사용자의 함수에 전달하고, `AssertViewMissing`은 데이터에 해당 필드가 없는지 확인합니다:

```go
client.Get("/posts").AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello").
	AssertViewWhere("Posts", func(posts []models.Post) bool { return len(posts) == 3 }).
	AssertViewMissing("Drafts")
```

<!-- Give each page a test whose data takes each `if` and `range` branch in its view, so a mistake in a branch that rarely runs fails a test rather than a visitor's request. -->
각 페이지에 대해 뷰의 모든 `if` 및 `range` 분기를 실행하는 데이터를 사용하는 테스트를 작성하세요. 그러면 드물게 실행되는 분기의 실수가 방문자의 요청 대신 테스트를 실패하게 합니다.
