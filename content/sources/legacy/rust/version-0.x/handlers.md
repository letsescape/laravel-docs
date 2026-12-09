# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Handler arguments](#handler-arguments)
    - [When a function can't handle requests](#when-a-function-cant-handle-requests)

<a name="introduction"></a>
## Introduction

Instead of writing all of your request handling as closures in your route files, you may organize it in handlers. A handler is an async function that handles a request, and related handlers live together in a module. For example, a `posts` module might hold the handlers that list, show, and create blog posts. Your application keeps these modules in the `src/http/handlers` directory.

<a name="writing-handlers"></a>
## Writing handlers

<a name="basic-handlers"></a>
### Basic handlers

A handler asks for what it needs through its arguments, and returns a [response](responses.md). For example, here's a `posts` module in `src/http/handlers/posts.rs`. Its `index` handler lists every post, `show` displays a single post, and `store` creates a post from a submitted form:

```rust
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::models::Post;

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn index() -> laravel::Result<Page> {
    let posts = Post::all().await?;

    Ok(inertia::render("Posts/Index", props! { posts }))
}

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}

pub async fn store(Valid(input): Valid<NewPost>) -> laravel::Result<Redirect> {
    let post = create!(Post { ..input }).await?;

    Ok(redirect!(show, &post))
}
```

Each handler takes only the arguments it needs, and Laravel provides them when the request comes in:

- `show` takes the [post that the route's URI names](models.md#route-model-binding), such as post 42 for `/posts/42`. If no post has that ID, Laravel responds with a `404` page, and `show` never runs.
- `store` takes the form's input after it has been [validated](validation.md). If the input is invalid, Laravel sends the user back to the form with the errors. Otherwise, `store` creates the post and redirects to the new post's page.

Each handler returns a `laravel::Result`, so it may use `?` on any error. When a handler returns an error, Laravel [renders](errors.md) the error as a response, such as an error page.

Once you've written a module, declare it in `src/http/handlers/mod.rs`, so your route files can use its handlers:

```rust
pub mod posts;
```

<a name="handlers-and-routes"></a>
### Handlers and routes

Once you've written a handler, point a route at it in a route file, such as `src/routes/web.rs`. When a request matches the route's URI, Laravel builds the handler's arguments from the request and calls the handler:

```rust
use laravel::prelude::*;

use crate::http::handlers::posts;

pub fn routes(route: &mut Router) {
    route.get("/posts", posts::index);
    route.get("/posts/{post}", posts::show);
    route.post("/posts", posts::store);
}
```

Since each route is identified by its handler, you link to a route by naming its handler. For example, `route!(posts::show, &post)?` returns the post's URL, such as `http://example.com/posts/42`. To learn more, check out the routing guide's section on [linking to routes](routing.md#routes-are-identified-by-their-handlers).

Some handlers should only run for certain users, such as a handler that creates posts, which only logged-in users should reach. To check the request before the handler runs, attach a [middleware](middleware.md) to the handler's route. For example, `Authenticate` redirects guests to your login page:

```rust
use laravel::auth::Authenticate;

route.post("/posts", posts::store).middleware(Authenticate);
```

Many modules hold the same set of handlers: `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `resource!(posts)`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes).

<a name="handler-arguments"></a>
## Handler arguments

A handler may take any number of arguments. Each argument is an extractor: a type that Laravel builds from the request before it calls your handler. If Laravel can't build an argument, it responds without calling the handler. For example, it responds with a `404` when a post doesn't exist, and redirects back to the form when the input is invalid.

These are the arguments handlers take most often:

| Argument | What it is |
| --- | --- |
| A model, such as `Post` | The model that the [route parameter](models.md#route-model-binding) named after it finds. |
| `Authenticated<User>` | The [logged-in user](authentication.md#retrieving-the-logged-in-user). It redirects guests to your login page. |
| `Auth<User>` | The [authentication](authentication.md) state, for logging users in and out, and for pages that guests see too. |
| `Valid<T>` | The request's input, [validated](validation.md) into `T`. |
| `Query<T>` | The [query string](requests.md#query-string-input), parsed into a `#[laravel::query]` struct `T`. |
| `Request` | The [request](requests.md), with its input, its [session](session.md) through `request.session()`, and the logged-in user through `request.user()`. |
| `Session` | The request's [session](session.md), on routes in the `web` group. |
| `Params<T>` | The [route parameters](routing.md#route-parameters). |
| `Inject<T>` | A [service](container.md) from the container. |
| `Section<T>` | One of your own [configuration sections](configuration.md#your-own-config-sections). |
| `Inertia` | The request's [Inertia](inertia.md) state, for page options beyond `inertia::render`. |

`Valid<T>` and `Request` both read the request's body, and a body can only be read once. So a handler may take only one of them, and it must be the handler's last argument. For example, this handler updates the logged-in user's profile. It takes the user first and the validated form last:

```rust
use laravel::model::update;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input(fills = User)]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length(255))]
    pub name: String,
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<EditProfile>,
) -> laravel::Result<Redirect> {
    update!(user { ..input }).await?;

    Ok(Redirect::back())
}
```

A handler may also take any Axum extractor. However, prefer Laravel's `Query<T>` and `Valid<T>` to Axum's `Query` and `Form` extractors. When the input is invalid, Axum's `Query` and `Form` respond with plain text and skip your application's [error handling](errors.md), so the user never sees their errors. With Laravel's `Query<T>`, `Valid<T>`, and `Request::parse`, forms get their errors back after a redirect, JSON clients get structured JSON errors, and query structs drop bad optional filters cleanly.

<a name="when-a-function-cant-handle-requests"></a>
### When a function can't handle requests

If a route's handler takes an argument Laravel can't build, or takes its arguments in the wrong order, the route fails to compile with the error "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, placed before another argument. The error doesn't say which argument is wrong, so add `#[debug_handler]` to the handler to find out:

```rust
use laravel::prelude::*;
use laravel::routing::debug_handler;

#[debug_handler]
pub async fn update(request: Request, session: Session) -> Redirect {
    // Save the form, then redirect...
    todo!()
}
```

With `#[debug_handler]`, the compiler points at `Request` and says it can't come before the last argument. To fix the handler, move `request` after `session`. You may leave `#[debug_handler]` in place, because it only adds checks at compile time.
