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
- [Reloading and deploying views](#reloading-views)
- [Views from packages](#views-from-packages)
- [Other template engines](#other-template-engines)
- [Testing views](#testing-views)

<a name="introduction"></a>
## Introduction

Returning a whole HTML document from a handler as a string isn't practical. Views put your HTML in its own files, under `resources/views`, so your handlers only gather the data a page needs. Views are [templates](templates.md) written in [Jinja](https://jinja.palletsprojects.com)'s syntax, and every value they display is escaped for HTML. Here's a view that greets a user by name:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{ name }}</h1>
    </body>
</html>
```

This page covers creating views and giving them data. To learn the template syntax itself, such as loops, layouts, and components, see [Templates](templates.md).

New Laravel applications render their pages with [Inertia](inertia.md) and React, and that's the right choice for most new pages. You'll still write views for applications that send HTML from the server, and for the HTML parts of any application, such as Inertia's [root view](inertia.md#the-root-view) and your [emails](mail.md).

<a name="creating-and-rendering-views"></a>
## Creating and rendering views

To create a view, place a file with the `.html` extension in `resources/views`. Then return it from a handler with the `view` function:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn show() -> View {
    view("greeting", data! { name => "James" })
}
```

The first argument is the view's name, which is its path in `resources/views` without the extension. The second is the data the view displays, which [Passing data to views](#passing-data-to-views) describes. For a view that needs no data, pass `()`, as in `view("about", ())`.

If the view doesn't exist, or displays a variable it wasn't given, the response is a `500`. In [debug mode](errors.md#debug-mode), the error page shows the template's file and line.

For a page with no data of its own, you don't need a handler at all. [`route.view("/about", "about")`](routing.md#view-and-inertia-routes) renders the `about` view.

<a name="nested-view-directories"></a>
### Nested view directories

Views may live in subdirectories of `resources/views`. Use "dot" notation to name them, so `resources/views/admin/profile.html` is `admin.profile`:

```rust
view("admin.profile", data! { name => "Taylor" })
```

Templates refer to each other by the same names, as in `{% extends "layouts.app" %}`.

<a name="determining-if-a-view-exists"></a>
### Determining if a view exists

To check whether a view exists, call `laravel::view::exists`. It finds your own views and those of [packages](#views-from-packages):

```rust
if laravel::view::exists("admin.profile") {
    // ...
}
```

<a name="rendering-a-view-to-a-string"></a>
### Rendering a view to a string

Sometimes you need a view's HTML rather than a response, such as to save a monthly report to [storage](filesystem.md). Call `render`, which returns `Html`, and turn it into a `String` with `into_string`:

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    let html = view("reports.summary", data! { month => "October", orders => 42 }).render()?;

    storage::put("reports/october.html", html.into_string()).await?;

    Ok(Redirect::to("/reports"))
}
```

<a name="passing-data-to-views"></a>
## Passing data to views

The `data!` macro builds a view's data. List a variable to pass it under its own name, or write `name => value`. Each name becomes a variable in the view, so this view may loop over `users` and display `{{ title }}`:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", data! { users, title => "Users" }))
}
```

The data may also be any struct that derives `Serialize`, and each field becomes a variable. A struct is worth writing when several handlers render the same view, because the compiler then checks that each one passes every field:

```rust
#[derive(Serialize)]
struct UserList {
    title: &'static str,
    users: Vec<User>,
}

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", UserList { title: "Users", users }))
}
```

<a name="sharing-data-with-all-views"></a>
### Sharing data with all views

Sometimes every view needs the same data, such as your support email address. Share it with `with_views` in `src/app.rs`:

```rust
use laravel::foundation::ApplicationBuilder;
use laravel::prelude::*;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        // ...
        .with_views(|views, config| {
            views.share("support_email", config.mail.from.email());
        })
}
```

A package shares data the same way, through `app.views()` in its service provider's `register` method.

For data that depends on the request, such as the logged-in user, call `laravel::view::share` from a [middleware](middleware.md). Only the views that request renders receive it:

```rust
use laravel::http::{Next, Request, Response, middleware};

use crate::models::User;

#[middleware]
pub async fn share_user(request: Request, next: Next) -> laravel::Result<Response> {
    let user: Option<User> = request.user().await?;

    laravel::view::share("user", user);

    Ok(next.run(request).await)
}
```

When names collide, a view's own data wins over data shared for the request, which wins over data shared with every view.

<a name="passing-markup"></a>
### Passing markup

Templates escape everything they display, so HTML your handler builds would show up as text. To display markup as it is, such as a post's body rendered from Markdown with the [`markdown`](https://docs.rs/markdown) crate, wrap it in `Html::raw` and pass it with `with_html`:

```rust
use laravel::prelude::*;
use laravel::view::{Html, View};

use crate::models::Post;

pub async fn show(post: Post) -> View {
    let body = Html::raw(markdown::to_html(&post.body));

    view("posts.show", data! { post }).with_html("body", body)
}
```

`markdown::to_html` escapes any HTML in the post's body, so this example is safe even though a user wrote the post.

> [!WARNING]
> Never pass text a user typed to `Html::raw` without escaping or sanitizing it first. Its HTML would reach the page as it is and could run scripts in your users' browsers.

<a name="rendering-fragments"></a>
## Rendering fragments

Sometimes a client needs only one part of a page, such as the results of a search that updates as the user types. Instead of writing a second view, you may render one of the page's blocks. Here, the `results` block holds the list:

```html
<!-- resources/views/users/index.html -->

{% extends "layouts.app" %}

{% block content %}
    <form method="GET" action="/users">
        <input type="search" name="q">
        <button type="submit">Search</button>
    </form>

    <ul id="results">
        {% block results %}
            {% for user in users %}
                <li>{{ user.name }}</li>
            {% endfor %}
        {% endblock %}
    </ul>
{% endblock %}
```

`fragment_if` renders only the block when its condition is true:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index(request: Request) -> laravel::Result<View> {
    let search = request.query("q").unwrap_or_default();
    let users = User::query().filter(User::name.contains(&search)).get().await?;

    let partial = request.query("fragment").as_deref() == Some("results");

    Ok(view("users.index", data! { users }).fragment_if(partial, "results"))
}
```

Now `/users?q=Alice` returns the whole page, and `/users?q=Alice&fragment=results` returns only the list, for your JavaScript to swap into `#results`. When a handler always returns the block, use `.fragment("results")`. To return a form with its [validation errors](validation.md), pair a fragment with `with_errors`.

<a name="reloading-views"></a>
## Reloading and deploying views

In [debug mode](configuration.md#debug-mode), Laravel reads each view every time it renders, so your edits show up when you refresh the page. Outside debug mode, it compiles each view the first time it renders and keeps it until the application restarts.

Your application reads its views from `resources/views` while it runs, not from its binary. When you deploy, copy `resources/views` to the server with the binary, under the application's [base path](configuration.md#the-base-path).

<a name="views-from-packages"></a>
## Views from packages

A [package](packages.md) that renders pages or emails ships its own views. It embeds them in its binary with `laravel::embed!`, so a deployed application has them without the package's source. Register them under a namespace through `app.views()` in the package's service provider:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct BillingServiceProvider;

impl ServiceProvider for BillingServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.views().namespace("billing", laravel::embed!("resources/views"));
    }
}
```

A package's view names start with its namespace, so `billing::invoice` is the package's `resources/views/invoice.html`. To customize one of a package's views, put your own version in `resources/views/vendor/billing/invoice.html`. Laravel checks that directory first.

`namespace` also takes a directory, for your own views that live outside `resources/views`, such as `views.namespace("mail", "resources/mail")` in `with_views`.

<a name="other-template-engines"></a>
## Other template engines

Laravel renders `.html` views with [MiniJinja](https://docs.rs/minijinja). A package may add an engine for another extension, such as `.md`, by implementing `laravel::view::Engine`. Register it in the package's service provider:

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;
use laravel::view::{Engine, Html, Template};

pub struct Markdown;

impl Engine for Markdown {
    fn render(&self, template: &Template<'_>) -> laravel::Result<Html> {
        Ok(Html::raw(markdown::to_html(&template.source()?)))
    }
}

pub struct MarkdownServiceProvider;

impl ServiceProvider for MarkdownServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.views().engine("md", Markdown);
    }
}
```

Views with that extension then render through the engine, so `view("about", ())` renders `resources/views/about.md`. The `Engine` Rustdoc describes what an engine receives and which of the framework's helpers it should offer templates.

<a name="testing-views"></a>
## Testing views

In your [HTTP tests](testing.md), you may assert which view a response rendered, and with what data:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_users_page_lists_users(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/users")
        .await
        .assert_view_is("users.index")
        .assert_view_has("users.0.name", "Taylor");

    Ok(())
}
```

`assert_view_has` takes a dot-notation key, such as `users.0.name`, and checks the view's own data, not data [shared](#sharing-data-with-all-views) with every view. `assert_view_missing` checks that the view's own data has no such key. To check the HTML the view rendered, use `assert_see`.
