# Authorization

- [Introduction](#introduction)
- [Writing policies](#writing-policies)
    - [Policy responses](#denying-with-a-message)
    - [Abilities without a record](#abilities-without-a-record)
    - [Guests](#guests)
    - [Allowing administrators everything](#before)
    - [Asynchronous checks](#asynchronous-checks)
- [Checking abilities](#checking-abilities)
    - [Checking the current user](#checking-the-current-user)
    - [Passing more arguments](#passing-more-arguments)
    - [Authorizing a form](#authorizing-a-form)
    - [Checking types other than users](#checking-types-other-than-users)
- [Sharing abilities with the frontend](#sharing-abilities-with-the-frontend)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

[Authentication](authentication.md) tells you who the user is, but being logged in doesn't let a user do everything. In a blog, any user may read a published post, while only its author may edit or delete it. Authorization is how your application decides.

Laravel keeps these rules in policies. A policy is a type whose methods each decide one ability, such as `update` or `delete`, for one kind of record. You check an ability by passing the policy method itself, so a misspelled ability, or a record of the wrong type, doesn't compile:

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
## Writing policies

A policy is an `impl` block marked `#[policy]`, usually on a unit struct named after the record. Each method takes the user first, then the record, and returns whether the user may act.

Say each `Post` model has the `user_id` of the user who wrote it. This policy, in `src/policies/post.rs`, lets only the author update or delete a post:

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

Declare the `policies` module in `src/lib.rs`, as [adding your own modules](structure.md#adding-your-own-modules) describes. There's nothing to register: you import a policy with `use` wherever you check it.

Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs.

> [!NOTE]
> `#[policy]` treats every function in the block as an ability, so put helper functions in a separate `impl` block.

<a name="denying-with-a-message"></a>
### Policy responses

A method that returns `false` denies the action with a `403` and the message "This action is unauthorized." To tell the user why, return an `Access` instead:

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

The response a denied user gets depends on the constructor:

| Constructor | What a denied user gets |
| --- | --- |
| `Access::allow()` | Nothing. The action is allowed. |
| `Access::deny("...")` | A `403` with the message. |
| `Access::deny_as_not_found()` | A `404`, as if the record didn't exist. |
| `Access::deny_with_status(401)` | The status, with the status's own message. |

Use `deny_as_not_found` to hide records from users who shouldn't know they exist, such as another team's projects.

<a name="abilities-without-a-record"></a>
### Abilities without a record

Some abilities don't involve a record yet, such as creating a post. Their methods take only the user. This one lets users create posts once they've verified their email:

```rust
#[policy]
impl PostPolicy {
    pub fn create(user: &User) -> bool {
        user.email_verified_at.is_some()
    }

    // ...
}
```

An ability that doesn't involve any kind of record, such as viewing the admin dashboard, goes in a policy of its own. Say your users have an `is_admin` column:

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

A method that takes `&User` denies guests without running. To let guests through, take an `Option<&User>`, which is `None` for a guest. Say posts also have a `published` column. Anyone may view a published post, but only its author may view a draft:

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

You'll often want administrators to perform every action a policy covers. Rather than check `is_admin` in every method, add a `before` method. It takes the user and returns an `Option<bool>`:

```rust
#[policy]
impl PostPolicy {
    fn before(user: &User) -> Option<bool> {
        user.is_admin.then_some(true)
    }

    // ...
}
```

`before` runs at the start of every other method of the policy. `Some(true)` allows the action, `Some(false)` denies it, and `None` lets the method decide. It doesn't run for guests.

To decide by ability, take the ability's name as a second argument, as in `fn before(user: &User, ability: &str)`. The name is the method's name, such as `"delete"`.

<a name="asynchronous-checks"></a>
### Asynchronous checks

Some decisions need a query. A policy method may be async and return a `laravel::Result`, so it can read the database with `?`. This one lets authors delete a post only until someone comments on it:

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

An error, such as a database outage, fails the request with a server error rather than denying it.

<a name="checking-abilities"></a>
## Checking abilities

Once you've written a policy, check it in the handler before you act. Your user type has two methods for this: `authorize` and `can`. Pass each one the policy method, then the method's other arguments.

In a handler, take the user as an `Authenticated<User>`, and the post as a `Post`, which [finds the post](models.md#route-model-binding) that the route's `{post}` parameter names:

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn edit(user: Authenticated<User>, post: Post) -> laravel::Result<inertia::Response> {
    user.authorize(PostPolicy::update, &post).await?;

    inertia::render("Posts/Edit", props! { "post" => &post })
}

pub async fn show(user: Authenticated<User>, post: Post) -> laravel::Result<inertia::Response> {
    let can_delete = user.can(PostPolicy::delete, &post).await?;

    inertia::render("Posts/Show", props! { "post" => &post, "canDelete" => can_delete })
}
```

`authorize` returns an error for a denial, so `?` ends the handler with the [denial's response](#denying-with-a-message). `can` returns whether the action is allowed, so you can decide what happens next yourself.

The methods come from the `Authorizable` trait, which the [prelude](prelude.md) imports. Every type that implements `Authenticatable` implements it.

<a name="checking-the-current-user"></a>
### Checking the current user

`Auth<User>` and `Request` also have `can` and `authorize`, for a current user who may be a guest. Pass `()` when the method takes nothing after the user:

```rust
use laravel::auth::Auth;
use laravel::inertia;
use laravel::prelude::*;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn show(auth: Auth<User>, post: Post) -> laravel::Result<inertia::Response> {
    auth.authorize(PostPolicy::view, &post).await?;

    // ...
}

pub async fn create(request: Request) -> laravel::Result<inertia::Response> {
    request.authorize(PostPolicy::create, ()).await?;

    // ...
}
```

A guest gets a `403` from `authorize`, and `false` from `can`, unless the method takes an [`Option<&User>`](#guests).

<a name="passing-more-arguments"></a>
### Passing more arguments

A method may take up to three arguments after the user, when the decision depends on more than one record. Say an author may move their post to a `Category`, unless the category is locked:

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

A [form type](validation.md#authorizing-the-request) may name the policy method that decides who may submit it, so the handler doesn't call `authorize` itself. Give each argument after the user as `route("...")`, the route parameter that names a record:

```rust
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::Post;
use crate::policies::post::PostPolicy;

#[laravel::form]
#[validate(authorize(PostPolicy::update, route("post")))]
pub struct UpdatePost {
    #[validate(required, max_length = 255)]
    title: String,
}

pub async fn update(post: Post, Valid(input): Valid<UpdatePost>) -> laravel::Result<Redirect> {
    // Only users who may update the post get here, with a valid title...

    Ok(Redirect::back())
}
```

`Valid<UpdatePost>` checks `PostPolicy::update` for the current user before it validates the input. A user who may not update the post gets the denial's response, not validation errors.

For an ability without a record, leave out the arguments, as in `#[validate(authorize(PostPolicy::create))]`. List several records in the method's order, as in `authorize(PostPolicy::move_to, route("post"), route("category"))`.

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

Then check the team as you would a user, such as in a handler for the route `/teams/{team}/projects`:

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each.

<a name="sharing-abilities-with-the-frontend"></a>
## Sharing abilities with the frontend

Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server, and send the results to the page. With [Inertia](inertia.md), pass them as props:

```rust
use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Post, User};
use crate::policies::post::PostPolicy;

pub async fn show(user: Authenticated<User>, post: Post) -> laravel::Result<inertia::Response> {
    let can = json!({
        "update": user.can(PostPolicy::update, &post).await?,
        "delete": user.can(PostPolicy::delete, &post).await?,
    });

    inertia::render("Posts/Show", props! { "post" => &post, "can" => can })
}
```

For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's [`share`](inertia.md#shared-data) method, in `src/http/middleware`:

```rust
use laravel::http::Request;
use laravel::inertia::{self, Props, props};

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

A hidden button doesn't protect anything, so the handler for the action must still call `authorize`.

<a name="testing"></a>
## Testing

To test a handler's authorization, send requests as different users with [`acting_as`](authentication.md#testing), and check each response:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn only_the_author_may_update_a_post(app: Application) -> laravel::Result<()> {
    let author = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let other = create!(User { name: "Abigail", email: "abigail@laravel.com", password: "password" }).await?;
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

A policy method is an ordinary function, so a unit test may also call it directly with records you build in the test, as in `PostPolicy::update(&user, &post)`. `before` runs in a direct call too.
