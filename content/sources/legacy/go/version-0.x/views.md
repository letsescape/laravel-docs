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
## Introduction

Returning entire HTML documents as strings from your route handlers isn't practical. Views separate your HTML into dedicated files under `resources/views`, leaving your handlers focused on loading the data a page needs.

Laravel's views are [templates](templates.md) written with Go's [`html/template`](https://pkg.go.dev/html/template), which escapes every value for the place it appears, such as HTML text, an attribute, or a URL. For example, a simple greeting view in `resources/views/greeting.html` looks like this:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{.}}</h1>
    </body>
</html>
```

New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [htmx](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md).

> [!NOTE]
> Looking for details on template syntax such as loops, layouts, and helpers? Check out the [templates guide](templates.md).

<a name="creating-and-rendering-views"></a>
## Creating and rendering views

To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with `web.View`:

```go
package greetings

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	return web.View("greeting", "James")
}
```

The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the view, which the view reads as `.`. For a view that needs no data, pass `nil`, as in `web.View("about", nil)`.

The view renders right after your handler returns. If the view doesn't exist, or reads a field that its data doesn't have, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page names the view and the line that failed.

For a static page that needs no handler logic or data of its own, register it directly in `routes/web.go` with [`route.View("/about", "about", nil)`](routing.md#view-and-inertia-routes).

<a name="nested-view-directories"></a>
### Nested view directories

Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`:

```go
return web.View("admin.profile", user)
```

Views include other nested views using the same dot notation, such as `{{template "admin.sidebar" .}}`. Because dots stand for directories, keep them out of your file names.

<a name="determining-if-a-view-exists"></a>
### Determining if a view exists

Sometimes a page has a view of its own for some records and a shared view for the rest, such as a pricing page with a custom layout for a few plans. To check whether a view exists before rendering it, call `view.Exists` with the request and the view's name. It checks both your application's views and views registered by [packages](#views-from-packages):

```go
name := "plans." + plan.Slug
if !view.Exists(r, name) {
	name = "plans.default"
}

return web.View(name, plan)
```

<a name="rendering-a-view-to-a-string"></a>
### Rendering a view to a string

Sometimes you need a view's rendered HTML rather than an HTTP response, such as when saving a generated report to [file storage](filesystem.md). Call `view.Render` with the request, the view's name, and its data, and it returns the HTML as bytes:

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

In a [job](queues.md) or a [command](console.md), pass the `ctx` it received instead of `r`. Without a request, the view may still build links with `route` and read `config`, but the helpers that read the request, such as `csrfField`, `auth`, and `head`, fail the render.

> [!WARNING]
> Your site's layout usually calls `head`, so a view that extends that layout fails to render from a job or a command. Give such a view a small layout of its own that calls none of the request's helpers.

<a name="passing-data-to-views"></a>
## Passing data to views

A view receives one value from your handler. Most pages show more than one thing, such as a title and a list of users, so pass a struct, and each of its fields becomes a value the view reads by name. For example, this handler loads the users and passes them to the view along with a title, so the view below can loop over `.Users` and render `{{.Title}}`:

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

A view can read only exported fields and methods, so name them with a capital letter. Defining a struct is especially helpful when multiple handlers render the same view, because the compiler checks that every handler supplies the right fields. You may also pass a `map[string]any`, but a misspelled key then renders nothing rather than failing.

<a name="sharing-data-with-all-views"></a>
### Sharing data with all views

When every view in your application needs the same value, such as your support email address, read it from your [configuration](configuration.md) with the `config` helper rather than passing it from each handler:

```html
<a href="mailto:{{config.Mail.FromAddress}}">Contact support</a>
```

For a value that your configuration doesn't hold, add a function that returns it to the `ViewFuncs` option in `bootstrap/app.go`. To learn how, check out the templates guide's section on [functions of your own](templates.md#functions-of-your-own).

For data that varies per request, such as the team the user is working in, call `view.Share` inside a [middleware](middleware.md). `view.Share` returns a copy of the request that carries the value, so pass that copy on to `next`. Only views rendered during that request receive the shared value:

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

Add `ShareCurrent` to the `web` middleware group in `bootstrap/app.go` with `m.Web.Append(web.MiddlewareFunc(teams.ShareCurrent))`. Every view the request renders, including your layout, may then read the team with `shared`, which returns nothing when the request didn't share that name:

```html
{{with shared "team"}}<span>{{.Name}}</span>{{end}}
```

When two middleware share a value under the same name, views receive the value from the middleware closer to the handler. You don't need to share the logged-in user, because `{{user}}` returns it in any view, or nothing for a guest.

<a name="passing-markup"></a>
### Passing markup

Because views escape every string they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup, such as a post body converted from Markdown, pass it to the view as a `template.HTML`. Here, `renderMarkdown` is your own function that converts Markdown with the library you choose:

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

The view then outputs `{{.Body}}` as markup.

> [!WARNING]
> Never convert untrusted user input to `template.HTML` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.

<a name="rendering-fragments"></a>
## Rendering fragments

Sometimes a request only needs one section of a page, such as a form that [htmx](https://htmx.org) swaps in place after a submission. Instead of duplicating markup in a second view, render a single named block from the existing view. For example, this view defines its form as a `form` block:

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

Call `Fragment` on the response to render only the `form` block, without the layout or the rest of the page:

```go
return web.View("posts.create", "").Fragment("form")
```

If a single handler serves both full page loads and partial updates, call `Fragment` only when the request asks for a piece of the page. htmx sends an `HX-Request` header with each of its requests:

```go
res := web.View("posts.create", "")
if r.Header.Get("HX-Request") != "" {
	res = res.Fragment("form")
}

return res
```

Now a normal visit to `/posts/create` renders the full page, while htmx receives only the `form` block.

When a form that htmx swaps in place fails [validation](validation.md), send the form back with its errors instead of redirecting. Catch the validation error with `errors.AsType`, and pass it to the view with `WithErrors`, so the view's `error` and `errors` helpers show it:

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

Because the handler doesn't redirect, Laravel flashes no old input. Pass what the user typed to the view yourself, as this handler does with `form.Title`, and the view gives it to `old` as the default value. By default, htmx doesn't swap in a `422` response, so [configure it to](https://htmx.org/docs/#response-handling).

<a name="reloading-and-deploying-views"></a>
## Reloading and deploying views

In [debug mode](configuration.md#debug-mode), Laravel reads your views from `resources/views` on disk and reads them again when one changes, so your edits appear without restarting the application. While `npm run dev` runs, saving a view also reloads the page in your browser.

Outside debug mode, Laravel uses views compiled into your application's binary. New applications embed the `resources/views` directory in `resources/resources.go` and pass it to Laravel as the `Views` option in `bootstrap/app.go`, so your servers don't need a copy of `resources/views`. Laravel parses every view when the application starts, so a view with a syntax error stops the application with an error that names the file.

<a name="views-from-packages"></a>
## Views from packages

A [package](packages.md) that provides pages or emails ships its own views by embedding them in its module, then registering them under a namespace with `app.Views` in its `Register` method:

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

Package views are referenced with a `namespace::` prefix, so `inspire::quote` resolves to the package's `views/quote.html`. Laravel's own [mail components](mail.md#mail-components) live in the `mail` namespace.

To override a package's view in your application, place your customized view at `resources/views/vendor/inspire/quote.html`, which Laravel checks before falling back to the package's copy. To start from the package's copy, run `vendor:publish` with the namespace and the view's name, then edit the file it writes:

```shell
laravel vendor:publish inspire quote
```

<a name="testing-views"></a>
## Testing views

In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it:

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

`AssertViewHas`, `AssertViewMissing`, `AssertViewPresent`, and `AssertViewWhere` take a path of struct fields, map keys, and list indexes separated by dots, and inspect the data passed directly to `web.View` (not data [shared](#sharing-data-with-all-views) by a middleware). To assert on the rendered HTML output itself, use `AssertSee`, which matches text whether or not the view escaped it, so `AssertSee("Tom & Jerry")` matches `Tom &amp; Jerry`.

To check the whole page at once, pass `AssertRenders` the view's name and the data you expect. Laravel renders that view with the response's request and session and compares the HTML, showing where the two differ:

```go
client.Get("/greeting").AssertOK().AssertRenders("greeting", "James")
```
