<!-- # Authorization -->
# Authorization

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- [Authentication](authentication.md) tells you who the user is, but being logged in doesn't let a user do everything. In a blog, any user may read a published post, while only its author may edit or delete it. Authorization is how your application decides. -->
[Authentication](authentication.md)은 사용자가 누구인지 알려 주지만, 로그인했다고 해서 사용자가 모든 작업을 할 수 있는 것은 아닙니다. 블로그에서는 누구나 게시된 글을 읽을 수 있지만, 글을 수정하거나 삭제할 수 있는 사람은 작성자뿐입니다. 인가는 애플리케이션이 이를 결정하는 방식입니다.

<!-- Laravel keeps these rules in policies. A policy is a type whose methods each decide one ability, such as `update` or `delete`, for one kind of record. You check an ability by passing the policy method itself, so a misspelled ability, or a record of the wrong type, doesn't compile: -->
Laravel은 이러한 규칙을 정책에 보관합니다. 정책은 각 메서드가 한 종류의 레코드에 대해 `update` 또는 `delete` 같은 작업 하나의 권한을 판단하는 타입입니다. 정책 메서드 자체를 전달하여 권한을 확인하므로, 권한 이름의 철자가 틀리거나 레코드의 타입이 잘못되면 컴파일되지 않습니다:

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- A policy is an `impl` block marked `#[policy]`, usually on a unit struct named after the record. Each method takes the user first, then the record, and returns whether the user may act. -->
정책은 `#[policy]`이 표시된 `impl` 블록으로, 보통 레코드의 이름을 딴 유닛 구조체에 정의합니다. 각 메서드는 사용자를 첫 번째 인수로, 레코드를 그다음 인수로 받고, 사용자가 작업을 수행할 수 있는지 여부를 반환합니다.

<!-- Say each `Post` model has the `user_id` of the user who wrote it. This policy, in `src/policies/post.rs`, lets only the author update or delete a post: -->
각 `Post` 모델에 작성한 사용자의 `user_id`가 있다고 가정해 보겠습니다. `src/policies/post.rs`에 있는 이 정책은 작성자만 글을 수정하거나 삭제할 수 있도록 합니다:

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

<!-- Declare the `policies` module in `src/lib.rs`, as [adding your own modules](structure.md#adding-your-own-modules) describes. There's nothing to register: you import a policy with `use` wherever you check it. -->
[adding your own modules](structure.md#adding-your-own-modules)에서 설명하는 대로 `src/lib.rs`에 `policies` 모듈을 선언하세요. 등록할 것은 없습니다. 정책을 확인하는 곳마다 `use`로 정책을 가져오면 됩니다.

<!-- Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs. -->
각 메서드의 이름은 해당 메서드가 허용하는 작업에 맞게 지으세요. 일반적으로 사용하는 이름은 `view_any`, `view`, `create`, `update`, `delete`, `restore`, `force_delete`이지만, 애플리케이션에 필요한 어떤 권한이든 추가할 수 있습니다.

<!--
> [!NOTE]
> `#[policy]` treats every function in the block as an ability, so put helper functions in a separate `impl` block.
-->
> [!NOTE]
> `#[policy]`은 블록 안의 모든 함수를 권한으로 취급하므로, 헬퍼 함수는 별도의 `impl` 블록에 두세요.

<a name="denying-with-a-message"></a>
<!-- ### Policy responses -->
### Policy responses

<!-- A method that returns `false` denies the action with a `403` and the message "This action is unauthorized." To tell the user why, return an `Access` instead: -->
`false`를 반환하는 메서드는 `403` 및 "이 작업은 허가되지 않았습니다."라는 메시지와 함께 작업을 거부합니다. 사용자에게 이유를 알려주려면 대신 `Access`를 반환하세요:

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

<!-- The response a denied user gets depends on the constructor: -->
거부된 사용자가 받는 응답은 생성자에 따라 달라집니다:

<!--
| Constructor | What a denied user gets |
| --- | --- |
| `Access::allow()` | Nothing. The action is allowed. |
| `Access::deny("...")` | A `403` with the message. |
| `Access::deny_as_not_found()` | A `404`, as if the record didn't exist. |
| `Access::deny_with_status(401)` | The status, with the status's own message. |
-->
| 생성자 | 접근이 거부된 사용자가 받는 응답 |
| --- | --- |
| `Access::allow()` | 아무것도 받지 않습니다. 작업이 허용됩니다. |
| `Access::deny("...")` | 메시지가 포함된 `403`. |
| `Access::deny_as_not_found()` | 레코드가 존재하지 않는 것처럼 `404`을 받습니다. |
| `Access::deny_with_status(401)` | 상태와 해당 상태의 자체 메시지. |

<!-- Use `deny_as_not_found` to hide records from users who shouldn't know they exist, such as another team's projects. -->
다른 팀의 프로젝트처럼 존재 자체를 알아서는 안 되는 사용자에게 레코드를 숨기려면 `deny_as_not_found`를 사용하세요.

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, such as creating a post. Their methods take only the user. This one lets users create posts once they've verified their email: -->
게시물 생성처럼 아직 레코드가 관련되지 않는 권한도 있습니다. 이런 권한의 메서드는 사용자만 받습니다. 다음 메서드는 사용자가 이메일을 인증한 후에 게시물을 생성할 수 있도록 합니다:

```rust
#[policy]
impl PostPolicy {
    pub fn create(user: &User) -> bool {
        user.email_verified_at.is_some()
    }

    // ...
}
```

<!-- An ability that doesn't involve any kind of record, such as viewing the admin dashboard, goes in a policy of its own. Say your users have an `is_admin` column: -->
관리자 대시보드 조회처럼 어떤 종류의 레코드와도 관련되지 않는 권한은 별도의 정책에 정의합니다. 사용자에 `is_admin` 열이 있다고 가정해 보겠습니다:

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
<!-- ### Guests -->
### Guests

<!-- A method that takes `&User` denies guests without running. To let guests through, take an `Option<&User>`, which is `None` for a guest. Say posts also have a `published` column. Anyone may view a published post, but only its author may view a draft: -->
`&User`를 받는 메서드는 실행되지 않고 게스트를 거부합니다. 게스트를 허용하려면 `Option<&User>`를 받으세요. 게스트의 경우 이 값은 `None`입니다. 게시물에도 `published` 열이 있다고 가정해 보겠습니다. 게시된 게시물은 누구나 볼 수 있지만, 초안은 작성자만 볼 수 있습니다:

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
<!-- ### Allowing administrators everything -->
### Allowing administrators everything

<!-- You'll often want administrators to perform every action a policy covers. Rather than check `is_admin` in every method, add a `before` method. It takes the user and returns an `Option<bool>`: -->
관리자가 정책에서 다루는 모든 작업을 수행할 수 있도록 해야 하는 경우가 많습니다. 모든 메서드에서 `is_admin`를 확인하는 대신 `before` 메서드를 추가하세요. 이 메서드는 사용자를 받아 `Option<bool>`를 반환합니다:

```rust
#[policy]
impl PostPolicy {
    fn before(user: &User) -> Option<bool> {
        user.is_admin.then_some(true)
    }

    // ...
}
```

<!-- `before` runs at the start of every other method of the policy. `Some(true)` allows the action, `Some(false)` denies it, and `None` lets the method decide. It doesn't run for guests. -->
`before`는 정책의 다른 모든 메서드가 시작될 때 실행됩니다. `Some(true)`는 작업을 허용하고, `Some(false)`는 거부하며, `None`는 해당 메서드가 결정하도록 합니다. 게스트에 대해서는 실행되지 않습니다.

<!-- To decide by ability, take the ability's name as a second argument, as in `fn before(user: &User, ability: &str)`. The name is the method's name, such as `"delete"`. -->
권한에 따라 결정하려면 `fn before(user: &User, ability: &str)`처럼 권한 이름을 두 번째 인자로 받으세요. 이 이름은 `"delete"`와 같은 메서드 이름입니다.

<a name="asynchronous-checks"></a>
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- Some decisions need a query. A policy method may be async and return a `laravel::Result`, so it can read the database with `?`. This one lets authors delete a post only until someone comments on it: -->
일부 결정에는 쿼리가 필요합니다. 정책 메서드는 비동기 메서드일 수 있고 `laravel::Result`를 반환할 수 있으므로, `?`로 데이터베이스를 읽을 수 있습니다. 다음 메서드는 누군가 댓글을 달기 전까지만 작성자가 게시물을 삭제할 수 있도록 합니다:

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

<!-- An error, such as a database outage, fails the request with a server error rather than denying it. -->
데이터베이스 장애와 같은 오류가 발생하면 요청을 거부하는 대신 서버 오류로 요청이 실패합니다.

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once you've written a policy, check it in the handler before you act. Your user type has two methods for this: `authorize` and `can`. Pass each one the policy method, then the method's other arguments. -->
정책을 작성했으면 작업을 수행하기 전에 핸들러에서 확인하세요. 사용자 타입에는 이를 위한 두 가지 메서드인 `authorize` 및 `can`이 있습니다. 각 메서드에 정책 메서드를 전달한 다음, 해당 정책 메서드의 나머지 인수를 전달하세요.

<!-- In a handler, take the user as an `Authenticated<User>`, and the post as a `Post`, which [finds the post](models.md#route-model-binding) that the route's `{post}` parameter names: -->
핸들러에서 사용자는 `Authenticated<User>` 타입으로, 게시물은 `Post` 타입으로 받으세요. 그러면 라우트의 `{post}` 매개변수가 가리키는 [finds the post](models.md#route-model-binding):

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

<!-- `authorize` returns an error for a denial, so `?` ends the handler with the [denial's response](#denying-with-a-message). `can` returns whether the action is allowed, so you can decide what happens next yourself. -->
`authorize`은 거부 시 오류를 반환하므로, `?`는 [denial's response](#denying-with-a-message)으로 핸들러를 종료합니다. `can`은 작업의 허용 여부를 반환하므로, 다음에 수행할 작업을 직접 결정할 수 있습니다.

<!-- The methods come from the `Authorizable` trait, which the [prelude](prelude.md) imports. Every type that implements `Authenticatable` implements it. -->
이 메서드들은 [prelude](prelude.md)에서 가져오는 `Authorizable` 트레이트에서 제공됩니다. `Authenticatable`을 구현하는 모든 타입은 이 트레이트도 구현합니다.

<a name="checking-the-current-user"></a>
<!-- ### Checking the current user -->
### Checking the current user

<!-- `Auth<User>` and `Request` also have `can` and `authorize`, for a current user who may be a guest. Pass `()` when the method takes nothing after the user: -->
`Auth<User>` 및 `Request`에도 게스트일 수 있는 현재 사용자를 위한 `can` 및 `authorize`이 있습니다. 메서드가 사용자 뒤에 아무 인수도 받지 않으면 `()`을 전달하세요:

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

<!-- A guest gets a `403` from `authorize`, and `false` from `can`, unless the method takes an [`Option<&User>`](#guests). -->
메서드가 [`Option<&User>`](#guests)을 받지 않는 한, 게스트는 `authorize`에서 `403`을, `can`에서 `false`를 받습니다.

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A method may take up to three arguments after the user, when the decision depends on more than one record. Say an author may move their post to a `Category`, unless the category is locked: -->
판단이 둘 이상의 레코드에 따라 달라지는 경우, 메서드는 사용자 뒤에 최대 세 개의 인수를 받을 수 있습니다. 카테고리가 잠겨 있지 않으면 작성자가 자신의 게시물을 `Category`로 옮길 수 있다고 가정해 보겠습니다:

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

<!-- Pass two or three arguments as a tuple, in the method's order: -->
인수 두 개 또는 세 개를 메서드의 순서에 맞춰 튜플로 전달하세요:

```rust
user.authorize(PostPolicy::move_to, (&post, &category)).await?;
```

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A [form type](validation.md#authorizing-the-request) may name the policy method that decides who may submit it, so the handler doesn't call `authorize` itself. Give each argument after the user as `route("...")`, the route parameter that names a record: -->
[form type](validation.md#authorizing-the-request)에 제출 권한을 결정하는 정책 메서드를 지정하면 핸들러에서 직접 `authorize`을 호출하지 않아도 됩니다. 사용자 다음에 오는 각 인수는 레코드를 지정하는 라우트 매개변수인 `route("...")`로 전달하세요:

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

<!-- `Valid<UpdatePost>` checks `PostPolicy::update` for the current user before it validates the input. A user who may not update the post gets the denial's response, not validation errors. -->
`Valid<UpdatePost>`는 입력을 검증하기 전에 현재 사용자에 대해 `PostPolicy::update`을 확인합니다. 게시물을 수정할 권한이 없는 사용자는 유효성 검사 오류가 아닌 거부 응답을 받습니다.

<!-- For an ability without a record, leave out the arguments, as in `#[validate(authorize(PostPolicy::create))]`. List several records in the method's order, as in `authorize(PostPolicy::move_to, route("post"), route("category"))`. -->
레코드가 없는 권한의 경우 `#[validate(authorize(PostPolicy::create))]`처럼 인수를 생략하세요. 레코드가 여러 개라면 `authorize(PostPolicy::move_to, route("post"), route("category"))`처럼 메서드의 순서에 맞춰 나열하세요.

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- A policy may decide abilities for a type other than your user, such as a team whose plan limits how many projects it has. Implement `Authorizable` for the type with an empty `impl`, and write the policy with the type first: -->
정책은 요금제에 따라 프로젝트 수가 제한되는 팀처럼 사용자 이외의 타입에 대한 권한을 결정할 수도 있습니다. 빈 `impl`로 해당 타입에 대해 `Authorizable`를 구현하고, 해당 타입을 첫 번째 인수로 받도록 정책을 작성하세요:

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

<!-- Then check the team as you would a user, such as in a handler for the route `/teams/{team}/projects`: -->
그런 다음 `/teams/{team}/projects` 라우트의 핸들러 등에서 사용자를 확인할 때와 같은 방식으로 팀을 확인하세요:

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

<!-- Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each. -->
정책의 모든 메서드는 동일한 타입을 첫 번째 인수로 받습니다. 사용자와 팀 모두의 권한을 확인하려면 각각의 정책을 작성하세요.

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server, and send the results to the page. With [Inertia](inertia.md), pass them as props: -->
페이지에서는 수정 권한이 없는 사용자에게 **수정** 버튼을 숨길 수 있도록 사용자가 무엇을 할 수 있는지 알아야 하는 경우가 많습니다. 서버에서 권한을 확인하고 결과를 페이지에 전달하세요. [Inertia](inertia.md)를 사용한다면 props로 전달하세요:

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

<!-- For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's [`share`](inertia.md#shared-data) method, in `src/http/middleware`: -->
사용자의 게시물 생성 가능 여부처럼 모든 페이지에 필요한 권한은 `src/http/middleware`에 있는 Inertia 미들웨어의 [`share`](inertia.md#shared-data) 메서드에서 반환하세요:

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

<!-- A hidden button doesn't protect anything, so the handler for the action must still call `authorize`. -->
버튼을 숨기는 것만으로는 아무것도 보호되지 않으므로, 해당 작업의 핸들러는 여전히 `authorize`을 호출해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`acting_as`](authentication.md#testing), and check each response: -->
핸들러의 인가를 테스트하려면 [`acting_as`](authentication.md#testing)을 사용해 서로 다른 사용자로 요청을 보내고 각 응답을 확인하세요:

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

<!-- A policy method is an ordinary function, so a unit test may also call it directly with records you build in the test, as in `PostPolicy::update(&user, &post)`. `before` runs in a direct call too. -->
정책 메서드는 일반 함수이므로, `PostPolicy::update(&user, &post)`에서처럼 단위 테스트에서 만든 레코드로 직접 호출할 수도 있습니다. 직접 호출할 때도 `before`이 실행됩니다.
