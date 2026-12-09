# Templates

- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Comments](#comments)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Loops](#loops)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Named slots](#named-slots)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [More formatting functions](#more-formatting-functions)
- [Functions of your own](#functions-of-your-own)
- [Catching mistakes](#catching-mistakes)
    - [Dumping values](#dumping-values)
- [What isn't supported](#what-isnt-supported)

<a name="introduction"></a>
## Introduction

Most pages need more than fixed HTML. For example, an orders page lists the logged-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are written with Go's own [`html/template`](https://pkg.go.dev/html/template) package, which escapes every value for the place it appears. The package gives you layouts, named blocks, conditions, and loops, and Laravel adds functions for the work most pages share, such as links, forms, and assets.

This page covers what you'll use day to day. For the rest of the syntax, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares.

A view is an `.html` file in `resources/views`. Its name is its path without the extension, with dots for slashes, so `resources/views/posts/show.html` is `posts.show`. The handler gives it one value, which the view calls `.`:

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

```go
return web.View("posts.show", post)
```

<a name="displaying-data"></a>
## Displaying data

To display a value, write it between double braces. `.` is the data the handler passed, and `.Name` reads a field or calls a method without arguments:

```html
<h1>Hello, {{.User.Name}}</h1>
<p>You have {{len .Orders}} orders, placed since {{.User.CreatedAt.Format "January 2, 2006"}}.</p>
```

A function takes its arguments after its name, separated by spaces, and parentheses group a call inside another call, as in `{{len (index .Orders 0).Items}}`. If a method returns a value and an error, the render fails when the error isn't nil.

You may also display values inside HTML attributes, such as an image's URL or its alt text. Quote the attribute's value as you would in plain HTML:

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<a name="escaping"></a>
### Escaping

Every value is escaped for the place it appears. For example, a comment that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing.

To display HTML that you trust as it is, such as the output of your own Markdown renderer, check out the views guide's section on [passing markup](views.md#passing-markup).

<a name="passing-data-to-scripts"></a>
### Passing data to scripts

Sometimes a script on the page needs your handler's data, such as the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted:

```html
<script>
    const points = {{.Points}};
</script>
```

For an attribute that holds JavaScript, such as Alpine's `x-data`, encode the value as JSON with `json`:

```html
<div x-data="{{json .Chart}}"></div>
```

<a name="comments"></a>
### Comments

`html/template` removes every HTML comment from a view, so `<!-- ... -->` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead:

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function.

<a name="control-structures"></a>
## Control structures

<a name="if-statements"></a>
### If statements

Most pages show something different depending on their data, such as a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render. Comparisons are functions, so write `eq`, `ne`, `lt`, `le`, `gt`, or `ge` before the two values, and combine conditions with `and`, `or`, and `not`:

```html
{{if eq (len .Orders) 1}}
    <p>You have one order.</p>
{{else if gt (len .Orders) 1}}
    <p>You have {{len .Orders}} orders.</p>
{{else}}
    <p>You haven't ordered anything yet.</p>
{{end}}
```

An empty value counts as false, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Notes}}` checks whether the notes aren't empty.

To render something only in one environment, such as an analytics script in production, compare the application's [environment](configuration.md) from `config`:

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="loops"></a>
### Loops

To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the index and the item, as in `$i, $user`, and add an `else` that renders when there's nothing to loop over:

```html
<ul>
    {{range $i, $user := .Users}}
        <li class="{{if eq $i 0}}first{{end}}">{{$user.Name}} of {{$.Team.Name}}</li>
    {{else}}
        <li>No users yet.</li>
    {{end}}
</ul>
```

<a name="setting-variables"></a>
### Setting variables

When you use a value more than once, such as an order total, assign it to a variable with `:=`. `with` sets `.` to one value for its body instead, and skips the body when that value is empty:

```html
{{$total := orderTotal .Orders}}
<p>Total: {{$total}}</p>

{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

`orderTotal` is a [function of your own](#functions-of-your-own). For more than a little logic, write a function, or work the value out in the handler and pass it in.

<a name="layouts"></a>
## Layouts

Most pages share the same structure, such as a header, a navigation bar, and a footer. Repeating that markup in every view would mean editing every view to change it. Instead, write the structure once as a layout, and mark where each page's content goes with a `block`:

```html
<!-- resources/views/layout.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{head}}
        {{vite "resources/css/app.css"}}
    </head>
    <body>
        <nav><a href="/users">Users</a></nav>
        <main>
            {{block "content" .}}{{end}}
        </main>
    </body>
</html>
```

Each page then renders the layout with `template`, and fills the layout's `content` block with `define`:

```html
<!-- resources/views/users/index.html -->

{{template "layout" .}}

{{define "content"}}
<ul>
    {{range .Users}}
        <li>{{.Name}}</li>
    {{end}}
</ul>
{{end}}
```

Laravel parses each view together with the files it includes, so the `content` that `users.index` defines never shows up in another page. If a page doesn't define a block, the page keeps the layout's default content for that block.

`head` renders the page's `<title>` through your application's title template, as in `Users · Laravel`, along with the description and social tags that the page's [head metadata](head.md) sets. The handler sets the title with `head.Merge(r, head.Head{Title: "Users"})`.

A page may also set its own title by passing one to `head`, as in `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own:

```html
{{block "head" .}}{{head}}{{end}}
```

Then a page defines the `head` block, and may build the title from its data:

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block.

<a name="named-slots"></a>
### Named slots

Sometimes you'll want a page to fill more than one place in a layout, such as a sidebar beside the content. Give each place its own `block`, and put the default content inside the block:

```html
<aside>
    {{block "sidebar" .}}<nav><a href="/users">Users</a></nav>{{end}}
</aside>
<main>
    {{block "content" .}}{{end}}
</main>
```

A page defines only the blocks it needs to change, and the layout's defaults fill the others:

```html
{{template "layout" .}}

{{define "sidebar"}}<p>Filter users by role.</p>{{end}}

{{define "content"}}...{{end}}
```

<a name="including-views"></a>
### Including views

Some markup repeats within a page, such as a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs:

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

`template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs:

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<a name="components"></a>
## Components

Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup, such as a card around its content, takes that markup as one of its values:

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example:

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

`render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again.

<a name="component-attributes"></a>
### Component attributes

A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default:

```html
<!-- resources/views/components/button.html -->

<button {{merge .Attrs (dict "type" "button" "class" "btn")}}>{{.Label}}</button>
```

```html
{{template "components.button" (dict "Label" "Ship order" "Attrs" (dict "type" "submit" "class" "mr-2" "data-order" .ID "disabled" (not .CanShip)))}}
```

```html
<button class="btn mr-2" data-order="42" disabled type="submit">Ship order</button>
```

A value of `true` writes the bare name, as in `disabled`, and `false` leaves the attribute out. `merge` escapes each attribute's value, as `{{...}}` does.

<a name="laravels-helpers"></a>
## Laravel's helpers

Laravel gives every view functions for the work most pages share, such as loading assets, linking to routes, and protecting forms. Each helper reads what it needs, such as the current request, from the render, so you don't pass the request along yourself:

| Helper | What it returns |
| --- | --- |
| `{{route "posts.show" "post" 7}}` | The URL to a named route, with its parameters as names and values |
| `{{url "/about"}}` | The URL to a path |
| `{{config.App.Name}}` | A value from the application's [configuration](configuration.md) |
| `{{vendorAsset "inspire" "inspire.css"}}` | The URL of a [package's asset](packages.md#assets) |
| `{{csrfField}}` | The hidden `_token` field for a form |
| `{{csrfToken}}` | The CSRF token itself |
| `{{methodField "PUT"}}` | The hidden `_method` field that makes a form's POST act as `PUT` |
| `{{old "title"}}`, `{{old "title" .Post.Title}}` | The value the user submitted before a failed validation, or a default |
| `{{selected "rating" 3 .Book.Rating}}` | Whether an option is the field's choice, from old input or the current value |
| `{{checked "tags" "go" .Post.Tags}}` | Whether a checkbox or radio button is checked, from old input or the current value |
| `{{error "title"}}` | The field's first validation error, or `""` |
| `{{errors}}` | Every field's validation errors, in the order the form declares its fields |
| `{{session "status"}}` | A value from the session, or nothing |
| `{{user}}` | The [logged-in user](authentication.md#retrieving-the-logged-in-user), or nothing for a guest |
| `{{if auth}}`, `{{if guest}}` | Whether there's a logged-in user, or a guest |
| `{{if can (updatePost .)}}`, `{{if cannot ...}}` | Whether the user may, or may not, do what an [ability](authorization.md) decides |
| `{{template "pagination::links" .Posts}}` | A paginator's [page links](pagination.md#rendering-links-in-views) |
| `{{head}}` | The page's title, description, and social tags, from its [head metadata](head.md) |
| `{{vite "resources/js/app.tsx"}}` | The tags that load Vite entry points |
| `{{viteReactRefresh}}` | React Fast Refresh, while Vite's development server runs |
| `{{viteAsset "resources/images/logo.png"}}` | The URL of a file that [Vite](vite.md#in-views) versioned |
| `{{dict "Title" "Orders"}}`, `{{render "orders" .}}`, `{{merge ...}}` | A map, a block's HTML, and a component's attributes, for [components](#components) |
| `{{json .Chart}}` | The value as JSON |

Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, these helpers fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`.

The other helpers still work without a request. `user` returns nothing, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application.

<a name="assets-with-vite"></a>
### Assets with Vite

Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, and `viteAsset` returns the URL of an image or font that Vite versioned:

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

To learn how to run Vite, list your entry points, and choose the files `viteAsset` can find, check out the [asset bundling guide](vite.md).

<a name="urls"></a>
### URLs

Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string:

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site.

For a path that has no route name, such as a page that `route.View` registers, `url` builds the full URL, as in `{{url "/about"}}`.

<a name="forms-and-csrf"></a>
### Forms and CSRF

Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects:

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}
    ...
</form>
```

<a name="validation-errors-and-old-input"></a>
### Validation errors and old input

After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, and `old` returns what the user typed, so the page can show both:

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields.

An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty:

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list, such as a post's tags, matches any of its items:

```html
<select name="rating">
    {{range $rating := 6}}
        <option value="{{$rating}}"{{if selected "rating" $rating $.Book.Rating}} selected{{end}}>{{$rating}}</option>
    {{end}}
</select>

{{range .AllTags}}
    <input type="checkbox" name="tags[]" value="{{.}}"{{if checked "tags" . $.Post.Tags}} checked{{end}}>
{{end}}
```

A single checkbox may take a `bool` as its current value. A browser sends nothing for a box that isn't checked, so put a hidden field with the same name before the box. After a failed submission, the box then stays unchecked if the user unchecked it:

```html
<input type="hidden" name="published" value="0">
<input type="checkbox" name="published" value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}>
```

To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form:

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last, as in `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect, such as for a form that htmx swaps in place, check out the views guide's section on [rendering fragments](views.md#rendering-fragments).

<a name="users-and-abilities"></a>
### Users and abilities

Most layouts show something different to a logged-in user, such as their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user:

```html
<nav>
    {{with user}}
        <span>{{.Name}}</span>
    {{else}}
        <a href="{{route "login"}}">Log in</a>
    {{end}}
</nav>
```

Some links make sense only to users who may follow them, such as **Edit** on a post that its author is reading. To show a link only to those users, pass an [ability](authorization.md) to `can`, and `cannot` does the opposite. A view can only call the functions you give it, so add your policies to `ViewFuncs` in `bootstrap/app.go`, as the section on [functions of your own](#functions-of-your-own) shows. A view's values aren't pointers, so take the post as a value and pass its address to the policy:

```go
"updatePost": func(post models.Post) auth.Ability[models.User] { return policies.UpdatePost(&post) },
```

```html
{{range .Posts}}
    <article>
        <h2>{{.Title}}</h2>
        {{if can (updatePost .)}}<a href="{{route "posts.edit" "post" .ID}}">Edit</a>{{end}}
    </article>
{{end}}
```

`can` checks the ability as `auth.Can` does in a handler, so your handler doesn't need to work out which posts the user may edit.

> [!WARNING]
> Hiding a link doesn't protect the action behind it. The handler for the action must still call [`auth.Authorize`](authorization.md#checking-abilities).

<a name="session-data"></a>
### Session data

After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body:

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

`csrfField`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing.

<a name="formatting-values"></a>
## Formatting values

Values often need formatting before they reach the page, such as a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, as in `{{.Price | round 2}}`:

```html
<tr>
    <td>{{title .CustomerName}}</td>
    <td>{{.Status | upper}}</td>
    <td>{{date "Jan 2, 15:04" .PlacedAt}}</td>
    <td>{{forHumans .CreatedAt}}</td>
    <td>{{.Notes | default "No notes"}}</td>
</tr>
```

| Function | Result |
| --- | --- |
| `upper`, `lower` | The value's text in upper or lower case. |
| `title` | Each word capitalized: `{{title "a nice title"}}` is `A Nice Title`. |
| `date` | A `time.Time` in a [layout](https://pkg.go.dev/time#pkg-constants), `January 2, 2006` unless you give another: `{{date "Jan 2, 15:04" .PlacedAt}}`. Give a location after the layout to show it there: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. Leave the location out for a `date` column, which holds a day rather than a moment. |
| `forHumans` | How long ago, or until, a time is: `3 minutes ago`, or `in 2 hours`. |
| `now` | The current time on the application's clock, which [time travel](testing.md#time-travel) moves in tests: `{{date "2006" now}}`. |
| `default` | A fallback for an empty value, such as `""`, `0`, `nil`, or a zero `time.Time`: `{{.Bio \| default "No bio yet."}}`. |
| `round` | A number rounded to whole numbers, or to the decimals you give: `{{round 2 .Average}}`. A [`numeric.Decimal`](database.md#dates-times-and-decimals) rounds exactly and keeps those decimals, so `{{round 2 .Price}}` of `19.5` is `19.50`. |

`date` and `forHumans` render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it.

<a name="working-with-lists"></a>
### Working with lists

A page often needs a list in a different shape than your handler loaded it, such as orders grouped by their status. `len`, `index`, and `slice` come with `html/template`, and Laravel adds these list functions to every view:

| Function | Result |
| --- | --- |
| `list` | A list of the values you give, such as fixed options: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | The items as text, joined by a separator: `{{.Tags \| join ", "}}`. |
| `first`, `last` | The first or last item, or nothing for an empty list. |
| `sort` | The items in order, or ordered by a field: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | The items in the opposite order, or without repeats. |
| `pluck` | A field of each item: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | The items in groups that share a field, each with its `Key` and its `Items`. |
| `batch` | The items in rows of a size, for a grid: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | The total, smallest, or largest of the numbers, or of a field: `{{sum "Total" .Orders}}`. |
| `seq` | The numbers from 1 to a last one, or from a first to a last: `{{range seq 1 5}}`. |

A field may name a nested field, such as `Author.Name`, or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`.

For example, this orders page groups the orders by their status and shows each group's total:

```html
{{range groupBy "Status" .Orders}}
    <h2>{{title .Key}} ({{len .Items}})</h2>
    <p>Total: {{sum "Total" .Items | round 2}}</p>
    <ul>
        {{range .Items}}<li>#{{.Number}}</li>{{end}}
    </ul>
{{end}}
```

<a name="more-formatting-functions"></a>
### More formatting functions

The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. To use one in your views, add it to `ViewFuncs` in `bootstrap/app.go`. A generic function needs its type in brackets, as in `number.Cents[int64]`:

```go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"limit":  str.Limit,
		"plural": str.Plural,
		"cents":  number.Cents[int64],
	}
},
```

```html
<td>{{limit .Description 60}}</td>
<td>{{len .Items}} {{plural "item" (len .Items)}}</td>
<td>{{cents .TotalCents "USD"}}</td>
```

To find the other functions you may add, such as `str.Excerpt`, `number.FileSize`, and `date.ForHumans`, check out the [strings and numbers guide](strings.md) and the [dates and time guide](time.md).

<a name="functions-of-your-own"></a>
## Functions of your own

Sometimes your views need a helper that only your application has, such as one that names an order's status for your customers. A helper is an ordinary Go function that you add to the `ViewFuncs` option in `bootstrap/app.go`. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do. Data that a [middleware put on the context](views.md#sharing-data-with-all-views) is in `ctx`, too:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"statusLabel": orders.StatusLabel,
		"team":        func() *models.Team { return shared.Team(ctx) },
	}
},
```

```html
<p>{{statusLabel .Status}}</p>
{{with team}}<span>{{.Name}}</span>{{end}}
```

If your function has the same name as one of Laravel's helpers, your views use your function instead.

A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type:

```go
"title": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<a name="catching-mistakes"></a>
## Catching mistakes

Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file.

A misspelled field or view name, such as `{{.Titel}}`, parses fine and fails only when that line renders, with a `500` that names the view and the line. A mistake in a branch that rarely runs, such as inside `{{if .Refunded}}`, can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches.

<a name="dumping-values"></a>
### Dumping values

When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields:

```html
{{dump .Invoice.LineItems}}
```

```text
[]models.LineItem{
  models.LineItem{
    ID: 8,
    Description: "Design sprint",
    Notes: &"Workshop with the founders",
    Quantity: numeric.MustParse("1.50"),
  },
}
```

`dump` renders only in [debug mode](errors.md#debug-mode), so a `dump` call that you forget in a view never shows in production.

<a name="what-isnt-supported"></a>
## What isn't supported

A few features that you might look for in a template language aren't available in views:

- **Inline content for components.** A component can't wrap markup written in place. Write the content as a block, and pass it with `render`, as [Components](#components) shows.
- **Views chosen at run time.** `template` takes a name written in the view, not a value, so a view can't pick a component from its data.
- **Stacks and rendering once.** A view can't push content into a stack that a layout displays elsewhere, or render a script only the first time a component appears. Give the layout a [named slot](#named-slots) instead.
- **Translations.** Laravel has no translation helper for views.
