# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Handler arguments](#handler-arguments)
    - [When a function can't handle requests](#when-a-function-cant-handle-requests)

<a name="introduction"></a>
## Introduction

Instead of writing all of your request handling as closures in your route files, you may organize it in handlers. A handler is an async function that handles a request, and related handlers live together in a module. For example, a `users` module might hold the handlers that list, show, and create users. The application skeleton keeps these modules in `src/http/handlers`.

<a name="writing-handlers"></a>
## Writing handlers

<a name="basic-handlers"></a>
### Basic handlers

A handler asks for what it needs through its arguments and returns a [response](responses.md). Here's a `users` module that lists users, shows one user, and creates a user from a form:

```rust
// src/http/handlers/users.rs
use laravel::inertia::{self, Response, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::User;

#[laravel::form(fills = User)]
#[validate(anyone)]
pub struct NewUser {
    #[validate(required, max_length = 255)]
    pub name: String,
    #[validate(required, email)]
    pub email: String,
    #[validate(required, min_length = 8)]
    pub password: String,
}

pub async fn index() -> laravel::Result<Response> {
    let users = User::all().await?;

    inertia::render("Users/Index", props! { users })
}

pub async fn show(user: User) -> laravel::Result<Response> {
    inertia::render("Users/Show", props! { user })
}

pub async fn store(Valid(input): Valid<NewUser>) -> laravel::Result<Redirect> {
    let user = create!(User { ..input }).await?;

    Ok(Redirect::route(show, &user))
}
```

`show` takes the [user that the route names](models.md#route-model-binding). When no user has that ID, the request gets a `404` page and `show` never runs. `store` takes the [validated](validation.md) form, creates the user, and redirects to the new user's page. A handler that returns `laravel::Result` may use `?` on any error, and Laravel [renders](errors.md) the error as a response.

Declare each module in `src/http/handlers/mod.rs`, next to the skeleton's `welcome` module:

```rust
pub mod users;
pub mod welcome;
```

<a name="handlers-and-routes"></a>
### Handlers and routes

Once you've written a handler, point a route at it in a route file, such as `src/routes/web.rs`:

```rust
use laravel::prelude::*;

use crate::http::handlers::users;

pub fn routes(route: &mut Router) {
    route.get("/users", users::index);
    route.get("/users/{user}", users::show);
    route.post("/users", users::store);
}
```

When a request matches a route's URI, Laravel builds the handler's arguments from the request and calls the handler. [Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers), so you link to a route by naming its handler: `laravel::url::route(users::show, &user)` returns the user's URL, such as `http://example.com/users/1`.

To run [middleware](middleware.md) before a handler, such as `Authenticate` to keep guests out, attach it to the handler's route:

```rust
use laravel::auth::Authenticate;

route.get("/users/{user}", users::show).middleware(Authenticate);
```

A module with handlers named `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy` is a resource. `resource!(users)` registers a route for each of them, as [Resource routes](routing.md#resource-routes) describes.

<a name="handler-arguments"></a>
## Handler arguments

A handler may take any number of arguments. Each one is an extractor, which Laravel builds from the request before it calls your handler. When it can't build one, it responds without calling the handler, such as with a `404` for a missing user or a redirect back to a form with invalid input. These are the arguments handlers take most often:

| Argument | What it is |
| --- | --- |
| A model, such as `User` | The model that the [route parameter](models.md#route-model-binding) named after it finds. |
| `Authenticated<User>` | The [logged-in user](authentication.md#retrieving-the-logged-in-user). It redirects guests to your login page. |
| `Auth<User>` | The [authentication](authentication.md) state, for logging users in and out, and for pages that guests see too. |
| `Valid<T>` | Input [validated](validation.md) into `T`. |
| `Request` | The [request](requests.md), with its input and its [session](session.md). |
| `Json<T>` | A JSON body, deserialized into `T`. Input that doesn't fit `T` gets a `422` that names the field. |
| `Session` | The request's [session](session.md), on routes in the `web` group. |
| `Params<T>` | The [route parameters](routing.md#route-parameters). |
| `Inject<T>` | A [service](container.md) from the container. |
| `Section<T>` | A [config section](configuration.md#your-own-config-sections) of your own. |
| `Inertia` | The request's [Inertia](inertia.md), for page options beyond `inertia::render`. |

`Valid<T>`, `Request`, and `Json<T>` read the request body, so a handler may take only one of them, and it must be the last argument. This handler takes the logged-in user first and the validated form last:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::User;

#[laravel::form(fills = User)]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length = 255)]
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

Any Axum extractor works too, but prefer the arguments above to Axum's `Query` and `Form`. Those reject bad input with a plain-text response that skips your [error handler](errors.md). To read query or form input, take `Valid<T>`, or take `Request` and call `request.parse()` or `request.get(..)`. A form then gets its errors back after a redirect, and a JSON client gets them as JSON.

<a name="when-a-function-cant-handle-requests"></a>
### When a function can't handle requests

When a function can't handle requests, its route fails to compile with "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, before another argument. To find the argument that's wrong, add `#[debug_handler]` to the handler:

```rust
use laravel::prelude::*;
use laravel::routing::debug_handler;

#[debug_handler]
pub async fn update(request: Request, session: Session) -> Redirect {
    // Save the form, then redirect...
    todo!()
}
```

The compiler then points at `Request` and says it can't come before the last argument. Move `request` after `session` to fix it. You may leave `#[debug_handler]` on, because its checks run only at compile time.
