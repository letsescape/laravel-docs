# Views

- [Introduction](#introduction)
- [Creating and rendering views](#creating-and-rendering-views)
    - [Nested view directories](#nested-view-directories)
    - [Determining if a view exists](#determining-if-a-view-exists)
    - [Rendering a view to a string](#rendering-a-view-to-a-string)
- [Passing data to views](#passing-data-to-views)
    - [Sharing data with all views](#sharing-data-with-all-views)
    - [Passing markup](#passing-markup)
    - [Passing MiniJinja values](#passing-minijinja-values)
- [Rendering fragments](#rendering-fragments)
- [Reloading and deploying views](#reloading-views)
- [Views from packages](#views-from-packages)
- [Other template engines](#other-template-engines)
- [Testing views](#testing-views)

<a name="introduction"></a>
## Introduction

Returning entire HTML documents as strings from your route handlers isn't practical. Views separate your HTML into dedicated files under `resources/views`, leaving your handlers focused on loading the data a page needs.

Laravel's views are [templates](templates.md) written in [Jinja](https://jinja.palletsprojects.com) syntax, and every value they render is HTML-escaped automatically. For example, a simple greeting view in `resources/views/greeting.html` looks like this:

```html
<!-- resources/views/greeting.html -->

<html>
    <body>
        <h1>Hello, {{ name }}</h1>
    </body>
</html>
```

New Laravel applications build most of their UI with [Inertia](inertia.md) and React, which is the best fit for interactive web applications. Views are still useful whenever you want server-rendered HTML pages (including with tools like [HTMX](https://htmx.org)), as well as for Inertia's [root view](inertia.md#the-root-view) and HTML [emails](mail.md).

> [!NOTE]
> Looking for details on template syntax like loops, layouts, filters, and components? Check out the [templates guide](templates.md).

<a name="creating-and-rendering-views"></a>
## Creating and rendering views

To create a view, place a file with the `.html` extension in `resources/views`, then return it from a handler with the `view` function:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn show() -> View {
    view("greeting", data! { name => "James" })
}
```

The first argument is the view's name (its path inside `resources/views` without the `.html` extension), and the second argument is the data to pass to the template. For a view that needs no data, pass `()`: `view("about", ())`.

If a view doesn't exist or references a variable that wasn't passed to it, Laravel responds with a `500` error. In [debug mode](errors.md#debug-mode), the error page points directly to the template's file and line.

For a static page that needs no handler logic or data of its own, register it directly with [`route.view("/about", "about")`](routing.md#view-and-inertia-routes).

<a name="nested-view-directories"></a>
### Nested view directories

Views may be organized into subdirectories under `resources/views`. Use "dot" notation to reference nested views, so `resources/views/admin/profile.html` is rendered as `admin.profile`:

```rust
view("admin.profile", data! { name => "Taylor" })
```

Templates reference other nested views using the same dot notation, for example `{% extends "layouts.app" %}`.

<a name="determining-if-a-view-exists"></a>
### Determining if a view exists

To check whether a view exists before rendering it, call `laravel::view::exists`. It checks both your application's views and views registered by [packages](#views-from-packages):

```rust
if laravel::view::exists("admin.profile") {
    // ...
}
```

<a name="rendering-a-view-to-a-string"></a>
### Rendering a view to a string

Sometimes you need a view's rendered HTML as a string rather than an HTTP response, such as when saving a generated report to [file storage](filesystem.md). Call `render()` to produce an `Html` value, then convert it to a `String` with `into_string()`:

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

Use the `data!` macro to pass variables to a view. List a local variable to pass it under its own name, or use `name => value` to give it a custom key. Each entry becomes a template variable, so the view below can loop over `users` and render `{{ title }}`:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

pub async fn index() -> laravel::Result<View> {
    let users = User::all().await?;

    Ok(view("users.index", data! { users, title => "Users" }))
}
```

You may also pass any struct that derives `Serialize`, and each struct field becomes a variable in the template. Defining a struct is especially helpful when multiple handlers render the same view, because the compiler verifies that every handler supplies all required fields:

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

When every view in your application needs the same value, like your support email address, share it globally inside `with_views` in `src/app.rs`:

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

A package may share data with all views by calling `app.views().share(...)` inside its service provider's `register` method.

For data that varies per request (for example, the logged-in user), call `laravel::view::share` inside a [middleware](middleware.md). Only views rendered during that request receive the shared value:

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

When the same variable name is defined in more than one place, Laravel uses the data passed directly to `view(...)` first, then data shared for the current request, and finally data shared globally with all views.

<a name="passing-markup"></a>
### Passing markup

Because templates escape every value they output, raw HTML built in your handler would appear as literal text. When you want to render trusted HTML markup, such as a post body converted from Markdown with the [`markdown`](https://docs.rs/markdown) crate, wrap it in `Html::raw` and pass it with `with_html`:

```rust
use laravel::prelude::*;
use laravel::view::{Html, View};

use crate::models::Post;

pub async fn show(post: Post) -> View {
    let body = Html::raw(markdown::to_html(&post.body));

    view("posts.show", data! { post }).with_html("body", body)
}
```

`markdown::to_html` escapes any raw HTML inside the Markdown input, so this example is safe even for user-authored posts.

> [!WARNING]
> Never pass untrusted user input directly to `Html::raw` without escaping or sanitizing it first. Unescaped HTML is rendered as written and can allow cross-site scripting (XSS) attacks.

<a name="passing-minijinja-values"></a>
### Passing MiniJinja values

Normally, Laravel serializes view data to JSON so templates see plain maps, lists, and primitives. When you want a template to interact with a dynamic MiniJinja [`Object`](https://docs.rs/minijinja/latest/minijinja/value/trait.Object.html) (for example, a struct that computes properties or exposes methods on demand), you can pass a [`minijinja::Value`](https://docs.rs/minijinja/latest/minijinja/value/struct.Value.html) directly with `with_value`:

```rust
use std::sync::Arc;

use laravel::prelude::*;
use laravel::view::View;
use laravel::view::minijinja::value::{Object, Value, from_args};
use laravel::view::minijinja::{Error, ErrorKind, State};

#[derive(Debug)]
struct Entry {
    slug: String,
}

impl Object for Entry {
    fn call_method(
        self: &Arc<Self>,
        _state: &State<'_, '_>,
        method: &str,
        args: &[Value],
    ) -> Result<Value, Error> {
        match method {
            "url" => {
                let (section,): (&str,) = from_args(args)?;

                Ok(Value::from(format!("/{section}/{}", self.slug)))
            }
            _ => Err(Error::from(ErrorKind::UnknownMethod)),
        }
    }
}

pub async fn show() -> View {
    let entry = Entry { slug: "hello".into() };

    view("entries.show", ()).with_value("entry", Value::from_object(entry))
}
```

Your template (along with its layout and includes) can then invoke the method directly:

```html
<!-- resources/views/entries/show.html -->

<a href="{{ entry.url('blog') }}">Read post</a>
```

Values passed with `with_value` take precedence over regular data or markup with the same name. Because these values are specific to MiniJinja, they aren't serialized into view data and won't be visible to assertions like `assert_view_has`.

<a name="rendering-fragments"></a>
## Rendering fragments

Sometimes a request only needs one section of a page, like updating a search results list as the user types. Instead of duplicating markup in a second template, render a single named block from the existing view. For example, this view wraps its list in a `results` block:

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

Call `fragment` on the `View` to render only the `results` block:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::User;

#[laravel::query]
pub struct Search {
    #[default]
    q: String,
    fragment: Option<String>,
}

pub async fn results(Query(search): Query<Search>) -> laravel::Result<View> {
    let users = User::query().filter(User::name.contains(&search.q)).get().await?;

    Ok(view("users.index", data! { users }).fragment("results"))
}
```

If a single handler serves both full page loads and partial updates, call `fragment_if` to render only the block when a condition is true:

```rust
pub async fn index(Query(search): Query<Search>) -> laravel::Result<View> {
    let users = User::query().filter(User::name.contains(&search.q)).get().await?;

    let partial = search.fragment.as_deref() == Some("results");

    Ok(view("users.index", data! { users }).fragment_if(partial, "results"))
}
```

Now `/users?q=Alice` renders the full page, while `/users?q=Alice&fragment=results` renders only the `results` block for your JavaScript to swap into `#results`.

<a name="reloading-views"></a>
## Reloading and deploying views

In [debug mode](configuration.md#debug-mode), Laravel reloads templates from disk on every render so your edits appear immediately when you refresh the browser. Outside debug mode, Laravel compiles each view the first time it is rendered and caches it until the application restarts.

Because your application reads views from `resources/views` at runtime rather than baking them into the binary, include `resources/views` alongside your compiled binary under your application's [base path](configuration.md#the-base-path) when deploying to your own servers. If you deploy to [Laravel Cloud](https://laravel.com/cloud), this is handled for you automatically.

<a name="views-from-packages"></a>
## Views from packages

A [package](packages.md) that provides pages or emails ships its own templates by embedding them in the binary with `laravel::embed!`, then registering them under a namespace via `app.views()` in its service provider:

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

Package views are referenced with a `namespace::` prefix, so `billing::invoice` resolves to the package's `resources/views/invoice.html`. To override a package's view in your application, place your customized template at `resources/views/vendor/billing/invoice.html`, which Laravel checks before falling back to the package's embedded copy.

`namespace` also accepts a directory path if you want to keep some of your application's own views outside `resources/views` (for example, `views.namespace("mail", "resources/mail")` inside `with_views`).

<a name="other-template-engines"></a>
## Other template engines

Laravel renders `.html` templates with [MiniJinja](https://docs.rs/minijinja). To support another file extension like `.md`, implement `laravel::view::Engine` and register it in a service provider:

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

Any view with that extension is then rendered by your engine, so `view("about", ())` renders `resources/views/about.md`.

<a name="testing-views"></a>
## Testing views

In your [HTTP tests](testing.md), you may assert which view a response rendered and inspect the data passed to it:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use crate::models::User;

#[laravel::test]
async fn the_users_page_lists_users(app: Application) -> laravel::Result<()> {
    create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.get("/users")
        .await
        .assert_view_is("users.index")
        .assert_view_has("users.0.name", "Taylor")
        .assert_view_where("users", |users: Vec<User>| users.len() == 1);

    Ok(())
}
```

`assert_view_has`, `assert_view_missing`, `assert_view_present`, and `assert_view_where` support "dot" notation and inspect the data passed directly to `view(...)` (not data [shared](#sharing-data-with-all-views) globally). To assert on the rendered HTML output itself, use `assert_see`.
