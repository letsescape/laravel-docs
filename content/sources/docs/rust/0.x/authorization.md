# Authorization

- [Introduction](#introduction)
- [Writing policies](#writing-policies)
    - [Policy responses](#denying-with-a-message)
    - [Abilities without a record](#abilities-without-a-record)
    - [Guests](#guests)
    - [Allowing administrators everything](#before)
    - [Asynchronous checks](#asynchronous-checks)
- [Checking abilities](#checking-abilities)
    - [Authorizing via Auth or Request](#checking-the-current-user)
    - [Passing more arguments](#passing-more-arguments)
    - [Authorizing a form](#authorizing-a-form)
    - [Checking types other than users](#checking-types-other-than-users)
- [Sharing abilities with the frontend](#sharing-abilities-with-the-frontend)
    - [In views](#sharing-abilities-in-views)
    - [With Inertia](#sharing-abilities-with-inertia)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

While [authentication](authentication.md) identifies who the current user is, authorization determines which actions they are permitted to perform. For example, in a blog application, any user may read a published post, while only its author may edit or delete it.

Laravel organizes authorization rules into policies. Each policy is a struct whose methods define abilities, like `update` or `delete`, for a specific model or resource. Because you pass the policy method itself when checking an ability, misspelled names or mismatched model types are caught at compile time:

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
## Writing policies

Define a policy by annotating an `impl` block with `#[policy]`, typically on a unit struct named after the model. Each method accepts the user first, followed by the model (if applicable), and returns whether the action is allowed.

For example, suppose each `Post` model stores the author's `user_id`. This policy (placed in `src/policies/post.rs`, or directly alongside the model in `src/models/post.rs`) allows only the author to update or delete a post:

```rust
use laravel::auth::policy;

use crate::models::{Post, User};

pub struct PostPolicy;

#[policy]
impl PostPolicy {
    pub fn update(user: &User, post: &Post) -> bool {
        user.id == post.user_id
    }

    pub fn delete(user: &User, post: &Post) -> bool {
        user.id == post.user_id
    }
}
```

If you define a policy alongside its model in `src/models/post.rs`, re-export it from `src/models/mod.rs`:

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory, PostPolicy};
pub use user::{User, UserFactory};
```

If you prefer keeping policies in their own `src/policies` directory, declare the `policies` module in `src/lib.rs` (as [adding your own modules](structure.md#adding-your-own-modules) describes) and re-export each policy from `src/policies/mod.rs`:

```rust
// src/lib.rs
pub mod policies;

// src/policies/mod.rs
mod post;

pub use post::PostPolicy;
```

Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs.

Because `#[policy]` treats every function in the block as an ability, place shared helper functions in a separate `impl` block without `#[policy]`:

```rust
#[policy]
impl PostPolicy {
    pub fn update(user: &User, post: &Post) -> bool {
        Self::owns(user, post)
    }

    pub fn delete(user: &User, post: &Post) -> bool {
        Self::owns(user, post)
    }
}

impl PostPolicy {
    fn owns(user: &User, post: &Post) -> bool {
        user.id == post.user_id
    }
}
```

<a name="denying-with-a-message"></a>
### Policy responses

A policy method returning `false` denies the action with a `403` status and the default message "This action is unauthorized." To return a custom denial message instead, return an `Access` response using `Access::allow()` and `Access::deny(..)`:

```rust
use laravel::auth::{Access, policy};

#[policy]
impl PostPolicy {
    pub fn update(user: &User, post: &Post) -> Access {
        if user.id == post.user_id {
            Access::allow()
        } else {
            Access::deny("You do not own this post.")
        }
    }
}
```

When you want to hide whether a record exists from unauthorized users (for example, another team's private project), return `Access::deny_as_not_found()`, which responds with a `404` status instead of `403`:

```rust
#[policy]
impl ProjectPolicy {
    pub fn view(user: &User, project: &Project) -> Access {
        if user.team_id == project.team_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}
```

If you need a different HTTP status code altogether, call `Access::deny_with_status(..)`, which responds with that status code and its standard reason phrase:

```rust
Access::deny_with_status(401)
```

<a name="abilities-without-a-record"></a>
### Abilities without a record

Some abilities don't involve a record yet, like creating a post. Their methods take only the user. This one lets users create posts once they've verified their email:

```rust
#[policy]
impl PostPolicy {
    pub fn create(user: &User) -> bool {
        user.email_verified_at.is_some()
    }

    // ...
}
```

Abilities that don't involve a specific model, such as viewing an admin dashboard, go in their own policy. For example, suppose your users have an `is_admin` column:

```rust
use laravel::auth::policy;

use crate::models::User;

pub struct AdminPolicy;

#[policy]
impl AdminPolicy {
    pub fn view_dashboard(user: &User) -> bool {
        user.is_admin
    }
}
```

<a name="guests"></a>
### Guests

By default, a policy method accepting `&User` automatically denies guests without running. To evaluate guests explicitly, accept `Option<&User>`, which receives `None` for unauthenticated visitors. For example, suppose posts have a `published` column so anyone may view published posts while only authors may view drafts:

```rust
#[policy]
impl PostPolicy {
    pub fn view(user: Option<&User>, post: &Post) -> bool {
        post.published || user.is_some_and(|user| user.id == post.user_id)
    }

    // ...
}
```

<a name="before"></a>
### Allowing administrators everything

Sometimes you may have administrators who are permitted to perform every action a policy covers. Rather than check `is_admin` in every method, add a `before` method. It takes the user and returns an `Option<bool>`:

```rust
#[policy]
impl PostPolicy {
    fn before(user: &User) -> Option<bool> {
        user.is_admin.then_some(true)
    }

    // ...
}
```

The `before` method executes automatically before every other method in the policy:

- Returning `Some(true)` immediately grants permission without running the requested ability method.
- Returning `Some(false)` immediately denies permission.
- Returning `None` falls through to the requested ability method (`update`, `delete`, and so on) so it can decide for itself.

Because `before` receives `&User`, it is skipped for unauthenticated guests, allowing guest-accessible methods that accept `Option<&User>` to evaluate guests directly.

If your `before` check needs to know which ability is being evaluated (for example, allowing administrators everything except permanently deleting posts), accept the method's name as a second `&str` parameter:

```rust
#[policy]
impl PostPolicy {
    fn before(user: &User, ability: &str) -> Option<bool> {
        if ability == "force_delete" {
            return None;
        }

        user.is_admin.then_some(true)
    }

    // ...
}
```

<a name="asynchronous-checks"></a>
### Asynchronous checks

When an authorization check needs to query the database, make the policy method `async` and return `laravel::Result`. For example, this policy allows authors to delete a post only while it has no comments:

```rust
use laravel::auth::{Access, policy};

use crate::models::{Comment, Post, User};

#[policy]
impl PostPolicy {
    pub async fn delete(user: &User, post: &Post) -> laravel::Result<Access> {
        if user.id != post.user_id {
            return Ok(Access::deny("You do not own this post."));
        }

        if Comment::query().filter(Comment::post_id.eq(post.id)).exists().await? {
            return Ok(Access::deny("You can't delete a post with comments."));
        }

        Ok(Access::allow())
    }

    // ...
}
```

If an asynchronous policy method returns an `Err` (for example, from a failed database query), Laravel fails the request with a `500` server error rather than treating it as an authorization denial.

<a name="checking-abilities"></a>
## Checking abilities

Once your policy is defined, check abilities in your handlers using `authorize` or `can` on your user type, passing the policy method followed by any additional arguments.

In a handler, extract the signed-in user with `Authenticated<User>` and resolve the target model via [route model binding](models.md#route-model-binding):

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn edit(
    user: Authenticated<User>,
    post: Post,
) -> laravel::Result<Page> {
    user.authorize(PostPolicy::update, &post).await?;

    Ok(inertia::render("Posts/Edit", props! { "post" => &post }))
}

pub async fn show(
    user: Authenticated<User>,
    post: Post,
) -> laravel::Result<Page> {
    let can_delete = user.can(PostPolicy::delete, &post).await?;

    Ok(inertia::render("Posts/Show", props! { "post" => &post, "canDelete" => can_delete }))
}
```

`authorize` returns an error when denied so `?` aborts the handler with the [configured status and message](#denying-with-a-message), while `can` returns a `bool` so you can branch on it yourself.

Both methods come from the `Authorizable` trait imported by the [prelude](prelude.md) and automatically implemented for every `Authenticatable` model.

For abilities that do not take a model or any additional arguments beyond the user, like `PostPolicy::create`, pass `()` as the second argument:

```rust
pub async fn create(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(PostPolicy::create, ()).await?;

    Ok(inertia::render("Posts/Create", props! {}))
}
```

<a name="checking-the-current-user"></a>
### Authorizing via Auth or Request

When a route is accessible to guests as well as signed-in users, call `can` or `authorize` on `Auth<User>` or `Request`:

```rust
use laravel::auth::Auth;
use laravel::inertia::Page;
use laravel::prelude::*;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn show(auth: Auth<User>, post: Post) -> laravel::Result<Page> {
    auth.authorize(PostPolicy::view, &post).await?;

    // ...
}

pub async fn create(request: Request) -> laravel::Result<Page> {
    request.authorize(PostPolicy::create, ()).await?;

    // ...
}
```

Guests receive a `403` from `authorize` and `false` from `can` unless the policy method accepts [`Option<&User>`](#guests).

<a name="passing-more-arguments"></a>
### Passing more arguments

A policy method may accept up to three additional arguments after the user when a decision depends on multiple models. For example, suppose an author may move a post into a `Category` only if that category is unlocked:

```rust
use laravel::auth::policy;

use crate::models::{Category, Post, User};

#[policy]
impl PostPolicy {
    pub fn move_to(user: &User, post: &Post, category: &Category) -> bool {
        user.id == post.user_id && !category.locked
    }

    // ...
}
```

Pass two or three arguments as a tuple, in the method's order:

```rust
user.authorize(PostPolicy::move_to, (&post, &category)).await?;
```

<a name="authorizing-a-form"></a>
### Authorizing a form

A [form type](validation.md#authorizing-the-request) can authorize the incoming request automatically using `#[validate(authorize(..))]`, so your handler does not need to call `authorize` itself. When the policy method expects a model, like `Post` on a `/posts/{post}` route, pass `route("post")` to resolve that route parameter and pass the model to the policy:

```rust
use laravel::prelude::*;

use crate::models::Post;
use crate::policies::post::PostPolicy;

#[laravel::input]
#[validate(authorize(PostPolicy::update, route("post")))]
pub struct UpdatePost {
    #[validate(required, max_length(255))]
    title: String,
}

pub async fn update(post: Post, Valid(input): Valid<UpdatePost>) -> laravel::Result<Redirect> {
    // Only users who may update the post get here, with a valid title...

    Ok(Redirect::back())
}
```

`Valid<UpdatePost>` checks `PostPolicy::update` for the current user before it validates the input. A user who may not update the post gets the denial's response, not validation errors.

If the route parameter matches the model's name in snake case, you may write `route` instead of `route("post")`. Here, Laravel looks for `{post}` because `PostPolicy::update` expects a `Post`:

```rust
#[validate(authorize(PostPolicy::update, route))]
```

To authorize against several records, list them in the method's parameter order. For example, on `/posts/{post}/categories/{destination}`, Laravel can infer `{post}`, but you need to tell it which parameter names the destination category:

```rust
#[validate(authorize(PostPolicy::move_to, route, route("destination")))]
```

For an ability without a record, leave out the arguments: `#[validate(authorize(PostPolicy::create))]`.

<a name="checking-types-other-than-users"></a>
### Checking types other than users

A policy may decide abilities for a type other than your user, such as a team whose plan limits how many projects it has. Implement `Authorizable` for the type with an empty `impl`, and write the policy with the type first:

```rust
use laravel::auth::{Authorizable, policy};

use crate::models::Team;

impl Authorizable for Team {}

pub struct ProjectPolicy;

#[policy]
impl ProjectPolicy {
    pub fn create(team: &Team) -> bool {
        team.projects_count < team.project_limit
    }
}
```

Then check the team as you would a user, for example in a handler for the route `/teams/{team}/projects`:

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each.

<a name="sharing-abilities-with-the-frontend"></a>
## Sharing abilities with the frontend

Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who cannot edit. Check the abilities on the server and pass the results to your views or Inertia pages.

<a name="sharing-abilities-in-views"></a>
### In views

For server-rendered [views](views.md), evaluate the abilities in your handler and pass them through `data!`:

```rust
use laravel::prelude::*;
use laravel::view::View;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn show(user: Authenticated<User>, post: Post) -> laravel::Result<View> {
    let can = data! {
        update => user.can(PostPolicy::update, &post).await?,
        delete => user.can(PostPolicy::delete, &post).await?,
    };

    Ok(view("posts.show", data! { post, can }))
}
```

Then branch on those booleans in your template:

```html
{% if can.update %}
    <a href="/posts/{{ post.id }}/edit">Edit</a>
{% endif %}
```

For abilities that every template needs, share them for the current request with [`laravel::view::share`](views.md#sharing-data-with-all-views) inside a middleware.

<a name="sharing-abilities-with-inertia"></a>
### With Inertia

With [Inertia](inertia.md), pass the checked abilities as props:

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn show(
    user: Authenticated<User>,
    post: Post,
) -> laravel::Result<Page> {
    let can = json!({
        "update": user.can(PostPolicy::update, &post).await?,
        "delete": user.can(PostPolicy::delete, &post).await?,
    });

    Ok(inertia::render("Posts/Show", props! { "post" => &post, "can" => can }))
}
```

For abilities that every page needs, like whether the user may create posts, return them from your Inertia middleware's [`share`](inertia.md#shared-data) method, in `src/http/middleware`:

```rust
use laravel::http::Request;
use laravel::inertia::{self, Props, props};
use serde_json::json;

use crate::models::User;
use crate::policies::post::PostPolicy;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        Ok(props! {
            auth => json!({
                "user": user,
                "permissions": {
                    "post": { "create": request.can(PostPolicy::create, ()).await? },
                },
            }),
        })
    }
}
```

A hidden button does not protect an endpoint, so the handler for the action must still call `authorize`.

<a name="testing"></a>
## Testing

To test a handler's authorization, send requests as different users with [`acting_as`](authentication.md#testing), and check each response:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn only_the_author_may_update_a_post(app: Application) -> laravel::Result<()> {
    let author = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let other = create!(User {
        name: "Abigail",
        email: "abigail@laravel.com",
        password: "password",
    })
    .await?;

    let post = create!(Post { user_id: author.id, title: "Hello", published: true }).await?;

    app.put(format!("/posts/{}", post.id))
        .acting_as(&other)
        .json(json!({ "title": "Goodbye" }))
        .await
        .assert_forbidden()
        .assert_json_path("message", "You do not own this post.");

    app.put(format!("/posts/{}", post.id))
        .acting_as(&author)
        .json(json!({ "title": "Goodbye" }))
        .await
        .assert_redirect();

    Ok(())
}
```

A policy method is an ordinary function, so a unit test may also call it directly with records you build in the test, for example `PostPolicy::update(&user, &post)`. `before` runs in a direct call too.
