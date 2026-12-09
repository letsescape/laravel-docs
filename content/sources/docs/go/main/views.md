# Views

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
## Introduction

Building a whole HTML page as a string in a handler isn't practical. Views put your HTML in its own files, under `resources/views`, so your handlers only gather the data a page needs. Views are written with Go's [`html/template`](https://pkg.go.dev/html/template), which escapes each value for the place it appears, such as HTML text, an attribute, a URL, or a script. Here's a view that greets a user by name:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

New applications build most of their pages in React with [Inertia](inertia.md), which fits interactive applications best. Views are still the right tool when you want pages rendered on the server, such as with [htmx](https://htmx.org), and Inertia itself uses one view, `resources/views/app.html`, as the HTML document around every page.

This page covers creating views and giving them data. To learn the template syntax itself, such as loops, layouts, and components, check out the [templates guide](templates.md). To give each page its own title, description, and social tags, check out the [head metadata guide](head.md).

<a name="creating-and-rendering-views"></a>
## Creating and rendering views

To create a view, place a file with the `.html` extension in `resources/views`. Its name is its path without the extension, so `resources/views/greeting.html` is `greeting`. Return it from a handler with `web.View`, and give it its data:

```go
package greetings

import "github.com/laravel/go-framework/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

The view renders after your handler returns. If the view fails, such as when a link names a route that doesn't exist or the view reads a field its data doesn't have, Laravel responds with a `500`. A view name that doesn't exist also gets a `500`. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed.

Some pages have no logic behind them, such as an about page whose content lives entirely in its view. Writing a handler that only renders the view would add a function with nothing in it, so you may register the route with `route.View` in `routes/web.go` instead. Give it the URI, the view's name, and the view's data:

```go
route.View("/about", "about", nil)
```

<a name="generating-views"></a>
### Embedding views

Your views compile into your application's binary, so a deploy ships one file. New applications embed the `resources/views` directory in `resources/resources.go`, and `bootstrap/app.go` gives the embedded files to Laravel as the `Views` option:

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

You don't need to run a command to generate or compile views. Laravel parses every view when the application starts, so a view with a syntax error, or one that calls a function no one defined, stops the application with an error that names the file.

<a name="nested-view-directories"></a>
### Organizing views

As your application grows, you may group its views in subdirectories, such as `resources/views/admin`. Name a view in a subdirectory with dots in place of slashes, so `resources/views/admin/dashboard.html` is `admin.dashboard`:

```go
return web.View("admin.dashboard", stats)
```

Views include each other by the same dotted names, as in `{{template "admin.sidebar" .}}`. Because dots stand for directories, keep them out of your file names.

<a name="determining-if-a-view-exists"></a>
### Determining if a view exists

Sometimes a page has a view of its own for some records and a shared one for the rest, such as a pricing page with a custom layout for a few plans. To check whether a view exists, call `view.Exists` with the view's name. It finds your own views and those of [packages](#views-from-packages):

```go
name := "plans." + plan.Slug
if !view.Exists(r, name) {
	name = "plans.default"
}

return web.View(name, plan)
```

<a name="rendering-a-view-to-a-string"></a>
### Rendering a view to a string

Sometimes you need a view's HTML rather than a response, such as when you save a copy of a monthly report to [file storage](filesystem.md). `view.Render` renders a view and returns its HTML as bytes. In a handler, pass `r`, so the view's helpers can read the request:

```go
html, err := view.Render(r, "reports.summary", report)
if err != nil {
	return web.Fail(err)
}
```

In a job or a command, pass the `ctx` it received. There is no request there, so the view may build links with `route`, read `config`, and call `vite`, but the helpers that read the request, such as `csrfField`, `auth`, and `head`, fail the render. Your site's layout usually calls `head`, so a page that extends that layout fails too.

For example, to save a copy of a report from a command, put the report in a view of its own, such as `reports.summary`. Your page includes `reports.summary` in its `content` block, and the copy uses a small layout that calls none of the request's helpers:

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
## Passing data to views

A view takes one value from your handler, which the view calls `.`. Most pages show more than one thing, such as a title and a list of users, so pass a struct and let the view read each value by its field's name. For example, this handler loads the users and passes them to the view with a title:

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

A view can read only exported fields and methods, so name them with a capital letter. If the view reads a field that the struct doesn't have, the render fails. A map is more forgiving, and a missing key renders nothing.

Laravel's [helpers](templates.md#laravels-helpers), such as `csrfField` and `old`, work in every view without data, so you don't pass the CSRF token or the old input yourself.

<a name="sharing-data-with-all-views"></a>
### Sharing data with all views

Some data belongs on every page, such as the team the user is working in, which your layout's navigation shows. Rather than pass it to each view, put it on the request's context in a [middleware](middleware.md), and give your views a function that reads it. A small package of your own keeps the context key and the function that reads it together:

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

Add `ShareTeam` to the `web` middleware group in `bootstrap/app.go` with `m.Web.Append(web.MiddlewareFunc(shared.ShareTeam))`. Your views can only call the functions you give them, so add a `team` function to the `ViewFuncs` option. `ViewFuncs` receives the context of each render, which holds the team that `ShareTeam` found:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{"team": func() *models.Team { return shared.Team(ctx) }}
},
```

Any view, including your layout, may then show the team:

```html
{{with team}}<span>{{.Name}}</span>{{end}}
```

You don't need a middleware for the logged-in user. `{{user}}` returns it in any view, or nothing for a guest. For your application's name, URL, and other settings, `config` returns its [configuration](configuration.md), as in `{{config.App.Name}}`.

<a name="passing-markup"></a>
### Passing markup

A view escapes every string it displays, so HTML your handler builds would show up as text. To display markup as it is, such as a post's body rendered from Markdown, pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts the post's body with the Markdown library you choose:

```go
return web.View("posts.show", ShowPage{Post: post, Body: template.HTML(renderMarkdown(post))})
```

```html
<h1>{{.Post.Title}}</h1>
<article>
    {{.Body}}
</article>
```

> [!WARNING]
> Never convert text a user typed to `template.HTML` without escaping or sanitizing it first. Its HTML would reach the page as it is and could run scripts in your users' browsers.

<a name="rendering-fragments"></a>
## Rendering fragments

A page that updates part of itself, such as with [htmx](https://htmx.org), asks the server for one piece of HTML rather than the whole page. Write that piece as a block of its own in the view:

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

To send only that block, call `Fragment` with the block's name. Laravel renders the `form` block of `posts.create` and leaves out the layout and the rest of the page:

```go
return web.View("posts.create", "").Fragment("form")
```

The full page and the fragment come from one view, so the two always match. Often one handler serves both: a normal visit gets the whole page, and htmx asks for the form alone. htmx sends an `HX-Request` header with its requests, so check for that header before you call `Fragment`:

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and give it to the view with `WithErrors`. `error` and `errors` then show these errors in place of the ones the session flashed:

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

Because the handler doesn't redirect, Laravel flashes no old input, and `old` has nothing to show. Pass what the user typed to the view yourself, as this handler does with `form.Title`, and the view gives that value to `old` as the default. htmx swaps a `422` response into the page only when you [configure it to](https://htmx.org/docs/#response-handling).

<a name="error-pages"></a>
## Error pages

To show your own page for an error, add a view for its status in `resources/views/errors`, such as `errors/404.html`. For every other status of a class, add `errors/4xx.html` or `errors/5xx.html`. The view receives a `web.ErrorPage` with the `Status`, its `Title`, such as "Not Found", and the `Message` for the visitor:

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

If a status has no view of its own or of its class, or its view fails to render, Laravel shows its built-in error page. A request that expects JSON still receives JSON. In debug mode, a server error still shows Laravel's debug page, so you can see what went wrong.

If your application uses Inertia, its [error page](inertia.md#error-pages) takes the place of these views on the routes that run `inertia.Middleware`.

<a name="reloading-and-deploying-views"></a>
## Reloading and deploying views

In debug mode, Laravel reads your views from `resources/views` on disk, and reads them again when one changes. While `npm run dev` runs, saving a view reloads the page in your browser, without restarting the application. An edit to a `.go` file or `.env` restarts the application first.

Outside debug mode, Laravel uses the views embedded in your binary. Your servers don't need a copy of `resources/views`, and there's no view cache to warm or clear when you deploy.

<a name="views-from-packages"></a>
## Views from packages

A [package](packages.md#views) ships its views in a namespace of its own, and you render a package's view by its namespace and name, as in `web.View("inspire::quote", quote)`. Laravel's own [mail components](mail.md#mail-components) live in the `mail` namespace, too.

Sometimes you'll want to change how a package's page looks, such as to match your layout. Put your own file with the same name in `resources/views/vendor/<namespace>`, such as `resources/views/vendor/inspire/quote.html`. Your file replaces that view everywhere, and the package's other views stay as they are. To start from the package's copy, run `vendor:publish` with the namespace and the view, and edit the file it writes:

```shell
go run . vendor:publish inspire quote
```

<a name="testing-views"></a>
## Testing views

Your views are worth testing like the rest of your application, because a mistake in a view, such as a misspelled field, shows up only when the view renders. In your [HTTP tests](testing.md), request the page and check what it shows with `AssertSee`:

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

`AssertSee` finds text whether you write it as it is or as the view escapes it, so `AssertSee("Tom & Jerry")` matches `Tom &amp; Jerry` in the HTML.

To check that a handler rendered the right view with the right data, pass `AssertRenders` the view's name and the data you expect. Laravel renders it with the response's request and session and compares the HTML:

```go
func TestTheGreetingGreetsJames(t *testing.T) {
	client := tests.New(t)

	client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
}
```

When the two differ, the failure shows where. A response that rendered a [fragment](#rendering-fragments) is compared with the same fragment of the view you name.

To check the view's name and a few values of its data without comparing the whole page, use `AssertViewIs` and `AssertViewHas`. A path names a struct's field, a map's key, or a list's index, separated by dots, as in `Posts.0.Title`. `AssertViewWhere` passes a value to your function, and `AssertViewMissing` checks that the data has no such field:

```go
client.Get("/posts").AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello").
	AssertViewWhere("Posts", func(posts []models.Post) bool { return len(posts) == 3 }).
	AssertViewMissing("Drafts")
```

Give each page a test whose data takes each `if` and `range` branch in its view, so a mistake in a branch that rarely runs fails a test rather than a visitor's request.
