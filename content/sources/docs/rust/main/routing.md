# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#records-in-route-parameters)
- [Linking to routes](#routes-are-identified-by-their-handlers)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Domain routing](#domain-routing)
    - [Head metadata](#head-metadata)
- [Resource routes](#resource-routes)
    - [Register only some actions](#partial-resources)
    - [Nest a resource in its parent's module](#nested-resources)
    - [Mark a resource as single](#single-resources)
    - [Add middleware to some actions](#resource-middleware)
- [Fallback routes](#fallback-routes)
- [Form method spoofing](#form-method-spoofing)
- [Accessing the current route](#accessing-the-current-route)
- [CORS](#cors)
- [The health route](#the-health-route)

<a name="basic-routing"></a>
## Basic routing

Every request your application answers starts with a route, which pairs a method and URI with the code that handles it. The most basic route accepts a URI and a closure:

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/greeting", async || "Hello World");
}
```

Most routes point at a [handler](handlers.md) in `src/http/handlers` instead. A handler's arguments are extractors, such as the [request](requests.md), a [service](container.md), or [route parameters](#route-parameters), and its return value is a [response](responses.md):

```rust
use crate::http::handlers::users;

pub fn routes(route: &mut Router) {
    route.get("/users", users::index);
    route.get("/users/{user}", users::show);
    route.post("/users", users::store);
}
```

<a name="the-default-route-files"></a>
### The default route files

A route file is a function that receives a `Router`. The application skeleton keeps its route files in `src/routes` and registers them in `src/app.rs`:

```rust
Application::configure()
    .with_routing(|routing, _| {
        routing
            .web(routes::web::routes)
            .api(routes::api::routes);
    })
```

For most applications, you'll start by defining routes in `src/routes/web.rs`. Routes registered with `web` run the `web` [middleware group](middleware.md#middleware-groups), which provides sessions, encrypted cookies, and [CSRF protection](csrf.md).

If your application also offers an API, such as one that a mobile app calls, define those routes in `src/routes/api.rs`. Routes registered with `api` are stateless and run the `api` middleware group. Laravel prefixes their URIs with `/api`, so a route for `/users` responds to `/api/users`. You may change the prefix with `api_prefix`:

```rust
routing.api(routes::api::routes).api_prefix("/api/v1");
```

To register a route file that runs neither group, use `routes`. You may call `web`, `api`, and `routes` more than once, to split your routes across several files.

The closure's second argument is your application's configuration, so you may register some routes only in some environments:

```rust
.with_routing(|routing, config| {
    routing.web(routes::web::routes);

    if config.app.debug {
        routing.web(routes::debug::routes);
    }
})
```

<a name="available-router-methods"></a>
### Available router methods

The router has a method for each HTTP verb:

```rust
route.get(uri, handler);
route.post(uri, handler);
route.put(uri, handler);
route.patch(uri, handler);
route.delete(uri, handler);
route.options(uri, handler);
```

A `GET` route also responds to `HEAD`. To respond to several methods, use `on`. To respond to every method, use `any`:

```rust
use laravel::http::Method;

route.on(&[Method::GET, Method::POST], "/search", search::show);
route.any("/webhooks/stripe", webhooks::stripe);
```

<a name="redirect-routes"></a>
### Redirect routes

A route that only redirects to another URI doesn't need a handler. Use `redirect` for a `302`, or `permanent_redirect` for a `301`:

```rust
route.redirect("/here", "/there");
route.permanent_redirect("/here", "/there");
```

The destination may use the route's parameters, so an old URL can keep working after you rename it:

```rust
route.permanent_redirect("/posts/{post}", "/articles/{post}");
route.permanent_redirect("/blog/{*slug}", "https://blog.example.com/{*slug}");
```

<a name="view-and-inertia-routes"></a>
### View and Inertia routes

A route that only renders a [view](views.md) or an [Inertia](inertia.md) page doesn't need a handler. Use `view` with the view's name, or `inertia` with the page component:

```rust
route.view("/about", "about");
route.inertia("/pricing", "Pricing");
```

The view receives only the data [shared with every view](views.md#sharing-data-with-all-views), and the page only your [shared props](inertia.md#shared-data). For more data, write a handler. These routes and redirect routes have no handler to [link to](#routes-are-identified-by-their-handlers), so link to them by their URI.

<a name="listing-your-routes"></a>
### Listing your routes

The `route:list` [console command](console.md) gives you an overview of every route your application defines:

```shell
cargo run -- route:list
```

Add `-v` to see each route's middleware, `--json` for machine-readable output, and `--path=admin` or `--handler=users` to filter the list.

<a name="checking-your-routes"></a>
Laravel checks your routes when the application starts. If two routes share a method and URI, or a route is invalid, the application stops and lists every problem:

```text
the application's routes are invalid:
  - `GET /` is registered twice: by app::http::handlers::welcome::show and by app::http::handlers::home::index
```

Your tests create the application too, so a mistake in your routes fails your tests.

<a name="route-parameters"></a>
## Route parameters

To capture a segment of the URI, such as a user's ID, define a route parameter in braces:

```rust
route.get("/users/{user}", users::show);
route.get("/posts/{post}/comments/{comment}", comments::show);
```

Handlers receive parameters with the `Params` extractor, which parses each one into the type you give it, such as `u64` or `String`. Several parameters arrive as a tuple, in the order the URI names them:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<u64>) -> String {
    format!("User {id}")
}

pub async fn show_comment(Params((post, comment)): Params<(u64, u64)>) -> String {
    format!("Comment {comment} on post {post}")
}
```

If a parameter doesn't parse into its type, such as `/users/taylor` for a `u64`, the request gets a `404` and your handler never runs.

> [!NOTE]
> Use `Params`, not Axum's `Path`. `Path` doesn't understand optional parameters, and rejects invalid values with a plain-text `400` instead of a `404`.

A wildcard parameter, written `{*path}`, captures the rest of the URI, including its slashes:

```rust
route.get("/files/{*path}", files::show);
```

When several routes match a URI, the most specific one wins, whatever order you register them in. So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first.

<a name="optional-parameters"></a>
### Optional parameters

Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the URI:

```rust
route.get("/archive/{year?}/{month?}", archive::show);
```

This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. Receive optional parameters in a struct with `Option` fields, and choose defaults in your handler:

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
pub struct ArchiveParams {
    year: Option<u16>,
    month: Option<u8>,
}

pub async fn show(Params(params): Params<ArchiveParams>) -> String {
    match params.year {
        Some(year) => format!("Archive for {year}, month {:?}", params.month),
        None => "All archives".to_owned(),
    }
}
```

Tuples work too, with an `Option` for each optional parameter, so `Params<(u16, Option<u8>)>` fits `/archive/{year}/{month?}`.

<a name="restricting-parameter-values"></a>
### Restricting parameter values

A parameter that doesn't parse into its type is a `404`, so the type you choose is also the parameter's constraint. To accept only a fixed set of values, such as the categories of a store, receive the parameter as an enum:

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Category {
    Movies,
    Songs,
    Paintings,
}

pub async fn show(Params(category): Params<Category>) -> &'static str {
    match category {
        Category::Movies => "Movies",
        Category::Songs => "Songs",
        Category::Paintings => "Paintings",
    }
}
```

With this handler on `/categories/{category}`, `/categories/songs` reaches it and `/categories/podcasts` is a `404`.

<a name="records-in-route-parameters"></a>
### Models in route parameters

When a parameter holds a model's key, such as the post's ID in `/posts/{post}`, take the [model](models.md#route-model-binding) as a handler argument. Laravel finds the post before your handler runs, and responds with a `404` when there's none:

```rust
use crate::models::Post;

pub async fn show(post: Post) -> String {
    post.title
}
```

To find the post by another field, name it after a colon, as in `/blog/{post:slug}`. See [Customizing the key](models.md#customizing-the-key).

To find a model outside a handler's arguments, such as in middleware, call `request.model` with the parameter's name:

```rust
let post: Post = request.model("post").await?;
```

<a name="routes-are-identified-by-their-handlers"></a>
## Linking to routes

Routes don't have names. Instead, you link to a route by its handler, the function you registered it with. In a handler or middleware, pass the handler and its parameters to `url::route` or `Redirect::route`:

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // http://localhost/users/1

let redirect = Redirect::route(users::show, 1);
```

When a route's URI changes, every link follows. When you rename or remove its handler, every link to it fails to compile. Templates name the handler's path as `route:list` prints it, such as `{{ route("users::show", user) }}`. See [URL generation](urls.md).

<a name="route-groups"></a>
## Route groups

Route groups let many routes share attributes, such as a prefix or middleware, without repeating them on each route. Groups nest. A nested group adds its prefix to its parent's, and its routes run both groups' middleware.

<a name="prefixes"></a>
### Prefixes

The `prefix` method adds a URI prefix to each route in the group. For example, you may want every admin route to start with `/admin`:

```rust
route.prefix("/admin").group(|route| {
    route.get("/users", admin::users::index); // Matches "/admin/users"...
});
```

<a name="middleware"></a>
### Middleware

To assign [middleware](middleware.md) to every route in a group, call `middleware` before `group`. You may combine it with other attributes:

```rust
use laravel::auth::Authenticate;

route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/reports", admin::reports);
});
```

You may assign middleware to a single route, too:

```rust
route.get("/profile", profile::show).middleware(Authenticate);
```

To keep a middleware from running on a group's routes, even one from the `web` or `api` group, call `without_middleware` before `group`, as [Excluding middleware](middleware.md#excluding-middleware) describes.

<a name="domain-routing"></a>
### Domain routing

Use `domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application:

```rust
route.domain("admin.example.com").group(|route| {
    route.get("/dashboard", admin::dashboard);
});

route.domain("{account}.example.com").group(|route| {
    route.get("/users/{user}", users::show);
});
```

The second group matches `acme.example.com/users/42`. Domain parameters come before path parameters, so the handler takes `Params<(String, u64)>`, or a struct with fields `account: String` and `user: u64`.

Routes with a domain take precedence over routes without one. Among routes with a domain, the first one registered wins, so register specific hosts before patterns such as `{account}.example.com`.

> [!WARNING]
> Domain routing doesn't change your [trusted hosts](middleware.md#trusting-hosts). When you serve domains outside your `APP_URL` and its subdomains, trust them too.

See [URL generation](urls.md#domain-parameters) for linking to domain routes.

<a name="head-metadata"></a>
### Head metadata

`with_head` gives a route or a group its [head metadata](head.md), such as its title:

```rust
use laravel::head::{Head, Robots};

route.get("/", welcome::show).with_head(Head::new().title("Welcome"));

route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
    route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
});
```

A route's metadata wins over its groups', and a handler's `head::merge` wins over both.

<a name="resource-routes"></a>
## Resource routes

Many models in an application, such as a `Photo`, need the same routes: one to list them, others to create, show, update, and delete one. Instead of registering each route, write a module of [handlers](handlers.md) named after those actions, and register the module with `resource!`:

```rust
use laravel::routing::resource;

use crate::http::handlers::photos;

pub fn routes(route: &mut Router) {
    resource!(photos);
}
```

Each public function in `photos` that has an action's name gets that action's route:

| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |

A module without `create` or `edit`, such as an API module, gets only the other routes. `resource!` ignores the module's other functions, so register one such as `publish` yourself with `route.post(..)`. The routes are ordinary routes, so handlers take `Params<u64>` for the photo, and `url::route(photos::show, photo.id)` links to them.

`resource!` registers the routes on the variable named `route`, so call it where the router has that name, as it does in route files and group closures.

The resource's name comes from the module's name, with underscores written as dashes, so `blog_posts` routes `/blog-posts/{blog_post}`. The parameter is the singular of the name, so `photos` has `{photo}` and `categories` has `{category}`. To choose another parameter, call `parameters`:

```rust
resource!(users).parameters([("users", "admin_user")]); // /users/{admin_user}
```

<a name="partial-resources"></a>
### Register only some actions

To register some of a module's actions, list them like a `use` declaration. To leave a few out, call `except`:

```rust
use laravel::routing::{Action, resource};

resource!(invoices::{index, show});
resource!(photos).except([Action::Create, Action::Edit]);
```

<a name="nested-resources"></a>
### Nest a resource in its parent's module

A resource that belongs to another one, such as a photo's comments, lives in its parent's module, in `src/http/handlers/photos/comments.rs`. Its URIs start with the parent's URI:

```rust
resource!(photos::comments);
// GET /photos/{photo}/comments, GET /photos/{photo}/comments/{comment}, ...
```

Handlers receive both parameters, as `Params<(u64, u64)>`. If a comment's ID is enough to find the comment, call `shallow`. The routes for one comment then leave out the photo, while listing, creating, and storing keep it:

```rust
resource!(photos::comments).shallow();
// GET /photos/{photo}/comments, POST /photos/{photo}/comments,
// GET /comments/{comment}, DELETE /comments/{comment}
```

Each module after `handlers` adds a level of nesting, so `resource!(admin::users)` routes `/admin/{admin}/users`. If a folder such as `admin` only groups handlers, import the module inside it, and add the prefix with a group:

```rust
use crate::http::handlers::admin::users;

route.prefix("/admin").group(|route| {
    resource!(users); // /admin/users, /admin/users/{user}, ...
});
```

<a name="single-resources"></a>
### Mark a resource as single

Some resources exist only once, such as the logged-in user's profile, so their URIs don't name one. Call `single` on them. A single resource takes every action except `index`:

```rust
resource!(profile).single();
// GET /profile, GET /profile/edit, PUT and PATCH /profile
```

<a name="resource-middleware"></a>
### Add middleware to some actions

`resource!` returns the resource's routes. Add [middleware](middleware.md) to all of them with `middleware`, or to some actions with `middleware_for`. To opt some actions out of a group's middleware, call `without_middleware_for`:

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};
use laravel::routing::{Action, resource};

route.middleware(Authenticate).group(|route| {
    resource!(photos)
        .middleware_for([Action::Store, Action::Update, Action::Destroy], EnsureEmailIsVerified)
        .without_middleware_for::<Authenticate>([Action::Index, Action::Show]);
});
```

<a name="fallback-routes"></a>
## Fallback routes

Without a fallback, a request that matches no route gets a `404` page. The `fallback` method defines a route that handles those requests instead:

```rust
route.fallback(pages::not_found);
```

The application skeleton's fallback, `async || laravel::abort(404)`, renders unknown pages with its Inertia [error page](errors.md#error-pages). A fallback in your web route file runs the `web` middleware group, like the file's other routes. A fallback handles only URIs under its group's prefix, so your API's fallback handles `/api/..` and your web fallback handles everything else.

<a name="static-files"></a>
Before a request reaches your fallback, Laravel serves a matching file from your `public` directory, if there is one.

<a name="form-method-spoofing"></a>
## Form method spoofing

HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses its value as the request method, and the form still needs its [CSRF token](csrf.md):

```html
<form action="/posts/1" method="POST">
    <input type="hidden" name="_method" value="DELETE">
    {{ csrf_field() }}
</form>
```

In a form that uploads files, put `_method` before your file inputs. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`.

<a name="accessing-the-current-route"></a>
## Accessing the current route

Sometimes code other than the handler needs to know which route matched, such as [middleware](middleware.md) that only applies to some pages. To read a domain or path parameter from the request, call `request.route("user")`, which returns `None` when the parameter is absent. To parse a parameter as `Params` does, use `request.route_as::<u64>("user")?`.

The `current_route` method returns the route that matched the request, and `route_is` tells you whether a given handler handles it:

```rust
if let Some(route) = request.current_route() {
    route.uri();     // "/users/{user}"
    route.handler(); // "app::http::handlers::users::show"
}

if request.route_is(users::show) {
    // ...
}
```

Global middleware run before routing, so `current_route()` returns `None` there. Route middleware and handlers see the matched route.

<a name="cors"></a>
## CORS

When JavaScript on another domain calls your application, such as a single-page app calling your API, browsers first ask whether you allow it. Laravel answers these cross-origin resource sharing (CORS) requests for you, using the `cors` section of your [configuration](configuration.md). By default, any origin may call routes under `api/*`, and no other routes.

To change who may call your application, edit the `cors` section in the skeleton's `src/config/cors.rs` [config file](configuration.md#config-files). This version adds a `webhooks/*` path, allows only `https://app.example.com`, and lets requests carry cookies. The other fields keep the skeleton's values:

```rust
// src/config/cors.rs
use laravel::config;
use laravel::config::cors::{Allowed, Cors};
use laravel::time::ToSpan;

#[config::section]
fn cors() -> Cors {
    Cors {
        paths: vec!["api/*".to_owned(), "webhooks/*".to_owned()],
        methods: Allowed::Any,
        origins: Allowed::only(["https://app.example.com"]),
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: Some(0.seconds().into()),
        credentials: true,
    }
}
```

| Field | What it allows | Default |
| --- | --- | --- |
| `paths` | The paths that answer cross-origin requests, where `*` is a wildcard | `api/*` |
| `origins` | The origins that may call your application, where `*` is a wildcard: `https://*.example.com` | any |
| `origin_patterns` | Regular expressions for other origins: `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | none |
| `methods` | The methods they may use | any |
| `headers` | The request headers they may send | any |
| `exposed_headers` | The response headers their JavaScript may read | none |
| `max_age` | How long browsers may cache a preflight's answer | none |
| `credentials` | Whether requests may carry cookies | `false` |

<a name="the-health-route"></a>
## The health route

The application skeleton answers health checks from load balancers and uptime monitors at `/up`, set in `src/app.rs`:

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

It responds with a `200` once your application has booted, and a `503` if it couldn't, such as when a provider's `boot` failed. It runs before any middleware, so probes by IP address work.

The health route doesn't check your database. Laravel builds services on first use, so a database that's down fails the requests that need it, not the health check. If your application shouldn't serve requests without its database, query it while booting. A failed query stops the application from starting:

```rust
use laravel::db;

Application::configure()
    .booted(async |_| {
        db::query!("SELECT 1").statement().await?;

        Ok(())
    })
```
