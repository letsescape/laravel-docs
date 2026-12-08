# Templates

- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Missing data](#missing-data)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Literal braces](#literal-braces)
    - [Comments](#comments)
- [Expressions](#expressions)
    - [Values, fields, and items](#values-fields-and-items)
    - [Operators](#operators)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Checking values](#checking-values)
    - [Loops](#loops)
    - [The loop index](#the-loop-index)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Head metadata](#head-metadata)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Feature flags](#feature-flags)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [Functions of your own](#functions-of-your-own)
- [Whitespace control](#whitespace-control)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
## Introduction

Most pages need more than fixed HTML. For example, an orders page lists the logged-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are written with Go's [`html/template`](https://pkg.go.dev/html/template) package, which gives you conditions, loops, layouts, and components, and escapes every value for the place it appears. Laravel adds functions for the work most pages share, such as linking to routes, protecting forms, and loading assets.

> [!NOTE]
> To learn where view files live and how handlers pass data to them, check out the [views guide](views.md). For the full template language reference, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares.

<a name="displaying-data"></a>
## Displaying data

To display data passed to a view, wrap it in double curly braces. A view receives one value from its handler, which the view calls `.`, and `.Title` reads that value's `Title` field. For example, if a handler returns `web.View("posts.show", post)`, your template may display the post like this:

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

Any [expression](#expressions) works inside the braces, including a value passed to a [formatting function](#formatting-values):

```html
Hello, {{.User.Name | upper}}. You have {{len .Orders}} orders.
```

You may also display values inside HTML attributes, like an image's URL or its alt text. Quote the attribute's value as you would in plain HTML:

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

Every view may also read your application's name, URL, and other settings with `config` (for example, `{{config.App.Name}}`).

<a name="escaping"></a>
### Escaping

Every value is escaped for the place it appears, so user input that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. Booleans display as `true` or `false`: `aria-expanded="{{.Open}}"`.

A slice displays in Go's own format (like `[go web]`). To show a list as readable text, join its items with `join`: `{{.Tags | join ", "}}`.

To display HTML that you trust as it is (for example, the output of your own Markdown renderer), pass it from your handler as a `template.HTML`. To learn more, check out the views guide's section on [passing markup](views.md#passing-markup).

<a name="missing-data"></a>
### Missing data

A view fails to render when it reads a field that its data doesn't have (like a misspelled `{{.Titel}}`). It also fails when it reads a field through a nil pointer (for example, `{{.User.Name}}` on a page for a guest whose `User` is nil). To show something only when a value is there, use `with`. It skips its body when the value is empty or nil, and inside the body, `.` is the value:

```html
{{with .User}}
    Hello, {{.Name}}
{{else}}
    Hello, guest
{{end}}
```

A map is more forgiving, and a key it doesn't have renders nothing. A nil pointer that you display on its own renders as `<nil>`, so give a nullable column a fallback with `default`:

```html
<p>{{.Bio | default "No bio yet."}}</p>
```

<a name="passing-data-to-scripts"></a>
### Passing data to scripts

Sometimes a script on the page needs your handler's data, like the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted:

```html
<script>
    const points = {{.Points}};
</script>
```

For an attribute that holds JavaScript (like Alpine's `x-data`), encode the value as JSON with `json`. Always quote the attribute:

```html
<div x-data="{{json .Chart}}"></div>
```

> [!WARNING]
> Don't use `json` inside a `<script>` element. The view already writes values there as JavaScript, so `json`'s output would arrive as a quoted string rather than an object.

<a name="literal-braces"></a>
### Literal braces

Some frontend libraries, such as Vue, also use `{{ ... }}` in markup. To write those braces into the page rather than have the view read them, output them as a string. A string in backticks keeps everything inside it as it is, so you may write longer markup in it without escaping each brace:

```html
<div id="app">{{`{{ message }} from {{ sender }}`}}</div>
```

<a name="comments"></a>
### Comments

`html/template` removes every HTML comment from a view, so `<!-- ... -->` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead:

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function.

<a name="expressions"></a>
## Expressions

<a name="values-fields-and-items"></a>
### Values, fields, and items

Strings use double quotes, or backticks for a raw string that keeps backslashes as they are. Numbers and the booleans `true` and `false` are written as in Go. Templates have no syntax for lists and maps, so build them with `list` and `dict`:

```html
{{"Hello"}} {{`C:\Reports`}} {{42}} {{3.14}} {{true}}

{{$zones := list "UTC" "America/Chicago"}}
{{$sizes := dict "small" 12 "large" 18}}
```

Read a field, or a map's key, with a dot. When a key isn't a valid name (like `first-name`), or when you want a list's item by its position, use `index`. Positions start at 0, and `last` returns a list's last item. `slice` takes part of a list, and `len` counts its items:

```html
{{.User.Name}}
{{.Settings.theme}}
{{index .Settings "first-name"}}
{{(index .Orders 0).Number}}
{{(last .Orders).Number}}
{{slice .Items 1 3 | join ", "}}
{{len .Orders}}
```

A field may also be a method. A method without arguments reads like a field, and a method with arguments takes them after its name, separated by spaces, as in `{{.CreatedAt.Format "January 2, 2006"}}`. If a method returns a value and an error, the render fails when the error isn't nil.

<a name="operators"></a>
### Operators

Templates have no operators like `==` or `+`. Comparisons and logic are functions, and like every function, they take their arguments after their name:

| Functions | Meaning |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | Comparison: `eq .Status "paid"`. `eq` also takes several values, and passes when the first matches any of the others: `eq .Status "paid" "refunded"`. |
| `and` `or` `not` | Boolean logic. `and` stops at the first empty value, so `and .User .User.Verified` is safe for a guest. |
| `print`, `printf` | Joins values into text: `print "Order #" .ID`, or formats them as `fmt.Sprintf` does: `printf "%.2f" .Average`. |
| `x \| function` | A pipeline, which passes `x` as the function's last argument: `.Name \| upper`. |
| `(...)` | Groups a call inside another call: `len (index .Orders 0).Items`. |

Comparing values of different types (for example, the number `1` with the text `"1"`) fails the render with "incompatible types for comparison". Templates have no arithmetic, so add up values with `sum` from the [list functions](#working-with-lists), or work them out in your handler. For an inline choice between two values, write a short `if`: `{{if .Active}}Active{{else}}Inactive{{end}}`.

<a name="control-structures"></a>
## Control structures

<a name="if-statements"></a>
### If statements

Most pages show something different depending on their data, like a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render:

```html
{{if eq (len .Orders) 1}}
    <p>You have one order.</p>
{{else if .Orders}}
    <p>You have {{len .Orders}} orders.</p>
{{else}}
    <p>You haven't ordered anything yet.</p>
{{end}}
```

Use `not` to negate a condition: `{{if not .User.Verified}}`.

To render something only in one environment (for example, an analytics script in production), compare the application's [environment](configuration.md#determining-the-current-environment) from `config`:

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="checking-values"></a>
### Checking values

A condition passes when its value isn't empty, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Coupon}}` checks whether a `*Coupon` was set. These values count as empty:

| Value | Empty when it's |
| --- | --- |
| A boolean | `false`. |
| A number | `0`. |
| A string | `""`. |
| A slice or map | Without items, or nil. |
| A pointer or interface | nil. |

A struct is never empty, not even a zero `time.Time`. To check whether a time is set, call its `IsZero` method (`{{if not .ShippedAt.IsZero}}`), or store a nullable column as a `*time.Time`, which is nil when the column is `NULL`.

<a name="loops"></a>
### Loops

To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the item, as in `$user`, and add an `else` that renders when there's nothing to loop over:

```html
<ul>
    {{range $user := .Users}}
        <li>{{$user.Name}} of {{$.Team.Name}}</li>
    {{else}}
        <li>No users yet.</li>
    {{end}}
</ul>
```

To loop over a map's keys and values together, name both. A map loops in the order of its keys, so the list comes out the same on every render:

```html
{{range $name, $score := .Scores}}
    {{$name}}: {{$score}}
{{end}}
```

You may skip an item with `{{continue}}`, or stop the loop early with `{{break}}`:

```html
{{range .Users}}
    {{if not .Active}}{{continue}}{{end}}
    {{if gt .Rank 10}}{{break}}{{end}}

    <li>{{.Name}}</li>
{{end}}
```

<a name="the-loop-index"></a>
### The loop index

When you name two variables for a slice, the first is the item's index, starting at 0. The index is empty only for the first item, so `{{if $i}}` writes a separator before every item except the first:

```html
{{range $i, $tag := .Tags}}{{if $i}}, {{end}}{{$tag}}{{end}}
```

To mark the first item, compare its index with `0`: `<li class="{{if eq $i 0}}first{{end}}">`.

<a name="setting-variables"></a>
### Setting variables

When you use a value more than once, like an order total, assign it to a variable with `:=`:

```html
{{$total := sum "Total" .Orders}}
<p>Total: {{$total}}</p>
```

To change a variable later, assign it with `=`. A variable you change inside a loop keeps its new value on the next item and after the loop, so a loop may remember the previous item. For example, this list of orders, sorted by status, shows a heading each time the status changes:

```html
{{$status := ""}}
{{range .Orders}}
    {{if ne .Status $status}}
        <h2>{{title .Status}}</h2>
        {{$status = .Status}}
    {{end}}

    <p>#{{.Number}}</p>
{{end}}
```

`with` sets `.` to one value for its body instead, and skips the body when that value is empty:

```html
{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

For more than a little logic, write a [function of your own](#functions-of-your-own), or work the value out in the handler and pass it in.

<a name="layouts"></a>
## Layouts

Most pages in an application share the same outer structure, such as a header, a navigation bar, and a footer. Define that shared structure once in a layout, and mark each place a page fills with a `block`. The markup inside a block is its default content:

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
        {{block "sidebar" .}}
            <nav><a href="/users">Users</a></nav>
        {{end}}

        <main>
            {{block "content" .}}{{end}}
        </main>
    </body>
</html>
```

Each page then renders the layout with `template`, and fills the blocks it needs with `define`:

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

Any block a page doesn't define keeps the layout's default content (like the sidebar above). Laravel parses each view together with the files it includes, so the `content` that `users.index` defines never shows up in another page. To replace the sidebar on one page, define that block too:

```html
{{define "sidebar"}}<p>Filter users by role.</p>{{end}}
```

A page's block replaces the layout's default content entirely. To keep the default navigation and add to it, move the navigation into a view of its own and [include it](#including-views) from both the layout and the page.

`head` renders the page's `<title>` through your application's title template (for example, `Users · Laravel`), along with the description and social tags that the page's [head metadata](head.md) sets. A page may also set its own title by passing one to `head`: `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own:

```html
{{block "head" .}}{{head}}{{end}}
```

Then a page defines the `head` block, and may build the title from its data:

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. Any block may also be rendered on its own as a [fragment](views.md#rendering-fragments), like a form that htmx swaps in place.

<a name="including-views"></a>
### Including views

Some markup repeats within a page, like a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs:

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

`template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs:

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

`template` takes the view's name as written in the view, not a value from your data. To choose a view at run time (for example, a dedicated page for certain plans), choose the name in your handler. To learn how, check out the views guide's section on [determining if a view exists](views.md#determining-if-a-view-exists).

<a name="components"></a>
## Components

Most applications repeat small pieces of markup, like buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup (for example, a card around its content) takes that markup as one of its values:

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

Reusable components often need to accept extra HTML attributes, like a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default:

```html
<!-- resources/views/components/button.html -->

<button {{merge .Attrs (dict "type" "button" "class" "btn")}}>{{.Label}}</button>
```

```html
{{template "components.button" (dict
    "Label" "Ship order"
    "Attrs" (dict "type" "submit" "class" "mr-2" "data-order" .ID "disabled" (not .CanShip))
)}}
```

```html
<button class="btn mr-2" data-order="42" disabled type="submit">Ship order</button>
```

Boolean attributes like `disabled` render without a value when `true` and are omitted when `false`.

`merge` escapes every attribute value using Go's `html/template` rules for that attribute. If you need to pass a trusted URL, script, or style through `merge`, wrap it in `template.URL`, `template.JS`, or `template.CSS` in your handler:

```go
return web.View("orders.show", map[string]any{
	"PhoneURL": template.URL("tel:+15550100"),
})
```

```html
{{template "components.link" (dict "Label" "Call support" "Attrs" (dict "href" .PhoneURL))}}
```

<a name="laravels-helpers"></a>
## Laravel's helpers

Laravel gives every view functions for the work most pages share, such as loading assets, generating URLs, rendering head metadata, protecting forms, and reading session data. Each helper reads what it needs (like the current request) from the render, so you don't pass the request along yourself.

Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, the helpers that read the request fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. The other helpers still work: `user` returns nothing, `feature` works for application-wide flags or when you pass a scope, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application.

<a name="assets-with-vite"></a>
### Assets with Vite

Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, pointing to Vite's development server while it runs and to your production build otherwise. For React entry points, call `viteReactRefresh` before `vite`. `viteAsset` returns the URL of an image or font that Vite versioned:

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

To learn how to run Vite, list your entry points, and give a script of your own the request's `cspNonce`, check out the [asset bundling guide](vite.md).

<a name="urls"></a>
### URLs

Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string:

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. To learn how to write those tests, check out the views guide's section on [testing views](views.md#testing-views).

For a path that has no route name (like a page that `route.View` registers), `url` builds the full URL: `{{url "/about"}}`. To link to an asset shipped by a [package](packages.md#assets), call `vendorAsset` (`{{vendorAsset "inspire" "inspire.css"}}`). To render a paginator's page links, include Laravel's `pagination::links` view (`{{template "pagination::links" .Posts}}`). To learn more, check out the pagination guide's section on [rendering links in views](pagination.md#rendering-links-in-views).

<a name="head-metadata"></a>
### Head metadata

The `head` function renders the page's title, description, and social tags from its [head metadata](head.md). Call it inside your layout's `<head>` element:

```html
<head>
    <meta charset="utf-8">
    {{head}}
</head>
```

Handlers customize a page's metadata with `head.Merge` before returning the view: `head.Merge(r, head.Head{Title: "Users"})`. To let a page set its title from inside a layout, check out the section on [layouts](#layouts).

<a name="forms-and-csrf"></a>
### Forms and CSRF

Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden `_token` field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects:

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}

    <!-- ... -->
</form>
```

`csrfToken` returns the CSRF token itself, for JavaScript that sends it in an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia).

<a name="validation-errors-and-old-input"></a>
### Validation errors and old input

After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, or `""` when the field has none, and `old` returns what the user typed, so the page can show both:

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

Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list (like a post's tags) matches any of its items:

```html
<select name="rating">
    {{range $rating := seq 5}}
        <option
            value="{{$rating}}"{{if selected "rating" $rating $.Book.Rating}} selected{{end}}
        >{{$rating}}</option>
    {{end}}
</select>

{{range .AllTags}}
    <input type="checkbox" name="tags[]" value="{{.}}"{{if checked "tags" . $.Post.Tags}} checked{{end}}>
{{end}}
```

A single checkbox may take a `bool` as its current value, or `false` on a new form where the box starts unchecked. A browser sends nothing for a box that isn't checked, so put a hidden field with the same name before the box. After a failed submission, the box then stays unchecked if the user unchecked it:

```html
<input type="hidden" name="published" value="0">
<input
    type="checkbox"
    name="published"
    value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}
>
```

To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form:

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last: `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect (for example, for a form that htmx swaps in place), check out the views guide's section on [rendering fragments](views.md#rendering-fragments).

<a name="users-and-abilities"></a>
### Users and abilities

Most layouts show something different to a logged-in user, like their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user:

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

<a name="feature-flags"></a>
### Feature flags

To show or hide part of a page behind a [feature flag](feature-flags.md), call `feature` with the flag's stored name. It checks the flag for the logged-in user (or globally for an application-wide flag), returning its type's zero value (`false` or `""`) when inactive or the flag's value when active. For a flag scoped to another model, like a team, pass the scope as the second argument:

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if feature "billing_v2" .Team}}
	<a href="/billing">Manage billing</a>
{{end}}
```

<a name="session-data"></a>
### Session data

After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body:

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

`shared` reads a value that a middleware shared with every view (for example, the team the user works in): `{{with shared "team"}}{{.Name}}{{end}}`. To learn how to share one, check out the views guide's section on [sharing data with all views](views.md#sharing-data-with-all-views).

`csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing.

<a name="formatting-values"></a>
## Formatting values

Values often need formatting before they reach the page, like a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, and chain pipelines from left to right:

```html
<tr>
    <td>{{title .CustomerName}}</td>
    <td>{{.Status | upper}}</td>
    <td>{{date "Jan 2, 15:04" .PlacedAt}}</td>
    <td>{{forHumans .CreatedAt}}</td>
    <td>{{.Notes | default "No notes"}}</td>
    <td>{{pluck "Email" .Users | join ", "}}</td>
</tr>
```

| Function | Result |
| --- | --- |
| `upper`, `lower` | The value's text in upper or lower case. |
| `title` | Each word capitalized: `{{title "a nice title"}}` is `A Nice Title`. |
| `date` | A `time.Time` in a [layout](https://pkg.go.dev/time#pkg-constants), `January 2, 2006` unless you give another: `{{date "Jan 2, 15:04" .PlacedAt}}`. Give a location after the layout to show it there: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. Leave the location out for a `date` column, which holds a day rather than a moment. |
| `forHumans` | How long ago, or until, a time is: `3 minutes ago`, or `in 2 hours`. |
| `compactForHumans` | How long ago, or until, a time is, with an abbreviated unit: `{{compactForHumans .CreatedAt}}` renders `3m ago` instead of `3 minutes ago`. |
| `now` | The current time on the application's clock, which [time travel](testing.md#time-travel) moves in tests: `{{date "2006" now}}`. |
| `default` | A fallback for an empty value, such as `""`, `0`, `nil`, or a zero `time.Time`: `{{.Bio \| default "No bio yet."}}`. |
| `round` | A number rounded to whole numbers, or to the decimals you give: `{{round 2 .Average}}`. A [`numeric.Decimal`](database.md#dates-times-and-decimals) rounds exactly and keeps those decimals, so `{{round 2 .Price}}` of `19.5` is `19.50`. |

`date`, `forHumans`, and `compactForHumans` also take a [`date.Date`](time.md#calendar-dates). Both relative formats show `today` for today's date. All three render nothing for a nil or zero `time.Time` or `date.Date`, so a nullable column or an empty create-form model doesn't need an `if` around it.

<a name="working-with-lists"></a>
### Working with lists

A page often needs a list in a different shape than your handler loaded it (for example, orders grouped by their status). Laravel adds these list functions to every view:

| Function | Result |
| --- | --- |
| `list` | A list of the values you give, like fixed options: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | The items as text, joined by a separator: `{{.Tags \| join ", "}}`. |
| `first`, `last` | The first or last item, or nothing for an empty list. |
| `sort` | The items in order, or ordered by a field: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | The items in the opposite order, or without repeats. |
| `pluck` | A field of each item: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | The items in groups that share a field, each with its `Key` and its `Items`. |
| `batch` | The items in rows of a size, for a grid: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | The total, smallest, or largest of the numbers, or of a field: `{{sum "Total" .Orders}}`. |
| `seq` | The numbers from 1 to a last one, or from a first to a last: `{{range seq 1 5}}`. |

A field may name a nested field (like `Author.Name`) or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`.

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

<a name="functions-of-your-own"></a>
### Functions of your own

When the built-in functions don't cover what you need (for example, naming an order's status for your customers), add a function of your own to the `ViewFuncs` option in `bootstrap/app.go`. Each function is an ordinary Go function. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"statusLabel": orders.StatusLabel,
		"daysLeft": func(end time.Time) int {
			return int(end.Sub(date.Now(ctx)).Hours() / 24)
		},
	}
},
```

```html
<p>{{statusLabel .Status}}</p>
<p>{{daysLeft .Trial.EndsAt}} days left in your trial.</p>
```

`daysLeft` reads the time from the application's clock with `date.Now(ctx)`, so [time travel](testing.md#time-travel) in a test moves it too.

The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. You may add any of them to `ViewFuncs` as well. A generic function needs its type in brackets (`number.Cents[int64]`):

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

To find the other functions you may add (including `str.Excerpt`, `number.FileSize`, and `date.ForHumans`), check out the [strings and numbers guide](strings.md) and the [dates and time guide](time.md).

A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, and the render stops with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type:

```go
"headline": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

If your function has the same name as one of Laravel's helpers, your views use your function instead. A package may add functions for every view with `app.ViewFuncs`. To learn more, check out the package guide's section on [what a package can add](packages.md#what-a-package-can-add).

<a name="whitespace-control"></a>
## Whitespace control

Adding `-` inside a tag's braces removes the whitespace, including newlines, on that side of the tag. Put a space between the `-` and the rest of the tag, because `{{-3}}` is the number -3:

```html
<ul>
    {{- range .Items}}
    <li>{{.}}</li>
    {{- end}}
</ul>
```

<a name="debugging-templates"></a>
## Debugging templates

Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file.

A misspelled field or view name (`{{.Titel}}`) parses fine and fails only when that line renders. The request then gets a `500` response, and the error names the view and the line. A mistake in a branch that rarely runs (for example, inside `{{if .Refunded}}`) can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches.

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
