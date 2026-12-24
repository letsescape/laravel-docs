<!-- # Authorization -->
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
<!-- ## Introduction -->
## Introduction

<!-- While [authentication](authentication.md) identifies who the current user is, authorization determines which actions they are permitted to perform. For example, in a blog application, any user may read a published post, while only its author may edit or delete it. -->
[authentication](authentication.md)이 현재 사용자가 누구인지 식별한다면, 인가는 해당 사용자가 어떤 작업을 수행할 수 있는지 결정합니다. 예를 들어 블로그 애플리케이션에서는 모든 사용자가 게시된 글을 읽을 수 있지만, 작성자만 해당 글을 수정하거나 삭제할 수 있습니다.

<!-- Laravel organizes authorization rules into policies. Each policy is a struct whose methods define abilities, like `update` or `delete`, for a specific model or resource. Because you pass the policy method itself when checking an ability, misspelled names or mismatched model types are caught at compile time: -->
Laravel은 인가 규칙을 정책으로 구성합니다. 각 정책은 특정 모델이나 리소스에 대해 `update` 또는 `delete` 같은 권한을 메서드로 정의하는 구조체입니다. 권한을 확인할 때 정책 메서드 자체를 전달하므로, 이름의 오타나 모델 타입 불일치는 컴파일 시점에 발견됩니다:

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- Define a policy by annotating an `impl` block with `#[policy]`, typically on a unit struct named after the model. Each method accepts the user first, followed by the model (if applicable), and returns whether the action is allowed. -->
`impl` 블록에 `#[policy]`를 지정해 폴리시를 정의합니다. 일반적으로 모델 이름을 딴 유닛 구조체에 정의합니다. 각 메서드는 먼저 사용자를 받고 해당하는 경우 모델을 받은 뒤 작업 허용 여부를 반환합니다.

<!-- For example, suppose each `Post` model stores the author's `user_id`. This policy (placed in `src/policies/post.rs`, or directly alongside the model in `src/models/post.rs`) allows only the author to update or delete a post: -->
각 `Post` 모델이 작성자의 `user_id`를 저장한다고 가정합니다. 다음 폴리시는 `src/policies/post.rs` 또는 모델과 같은 `src/models/post.rs`에 작성하며, 작성자만 글을 수정하거나 삭제하도록 허용합니다.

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

<!-- If you define a policy alongside its model in `src/models/post.rs`, re-export it from `src/models/mod.rs`: -->
`src/models/post.rs`에서 모델과 함께 폴리시를 정의했다면 `src/models/mod.rs`에서 다시 내보내세요.

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory, PostPolicy};
pub use user::{User, UserFactory};
```

<!-- If you prefer keeping policies in their own `src/policies` directory, declare the `policies` module in `src/lib.rs` (as [adding your own modules](structure.md#adding-your-own-modules) describes) and re-export each policy from `src/policies/mod.rs`: -->
폴리시를 별도의 `src/policies` 디렉터리에 두려면 [adding your own modules](structure.md#adding-your-own-modules)에 설명된 대로 `src/lib.rs`에 `policies` 모듈을 선언하고 `src/policies/mod.rs`에서 각 폴리시를 다시 내보내세요.

```rust
// src/lib.rs
pub mod policies;

// src/policies/mod.rs
mod post;

pub use post::PostPolicy;
```

<!-- Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs. -->
각 메서드 이름은 허용하는 작업에 맞게 지정합니다. 일반적인 이름은 `view_any`, `view`, `create`, `update`, `delete`, `restore`, `force_delete`이며, 애플리케이션에 필요한 권한을 자유롭게 추가할 수 있습니다.

<!-- Because `#[policy]` treats every function in the block as an ability, place shared helper functions in a separate `impl` block without `#[policy]`: -->
`#[policy]`는 블록 안의 모든 함수를 권한으로 취급하므로 공용 헬퍼 함수는 `#[policy]`가 없는 별도의 `impl` 블록에 둡니다.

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
<!-- ### Policy responses -->
### Policy responses

<!-- A policy method returning `false` denies the action with a `403` status and the default message "This action is unauthorized." To return a custom denial message instead, return an `Access` response using `Access::allow()` and `Access::deny(..)`: -->
폴리시 메서드가 `false`를 반환하면 `403` 상태와 기본 메시지 "This action is unauthorized."로 작업을 거부합니다. 사용자 지정 거부 메시지를 반환하려면 `Access::allow()`와 `Access::deny(..)`를 사용해 `Access` 응답을 반환합니다.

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

<!-- When you want to hide whether a record exists from unauthorized users (for example, another team's private project), return `Access::deny_as_not_found()`, which responds with a `404` status instead of `403`: -->
권한이 없는 사용자에게 레코드의 존재 여부를 숨기려면(예: 다른 팀의 비공개 프로젝트), `Access::deny_as_not_found()`을 반환하세요. 그러면 `403` 대신 `404` 상태로 응답합니다:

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

<!-- If you need a different HTTP status code altogether, call `Access::deny_with_status(..)`, which responds with that status code and its standard reason phrase: -->
다른 HTTP 상태 코드가 필요하다면 `Access::deny_with_status(..)`를 호출합니다. 지정한 상태 코드와 표준 사유 문구로 응답합니다.

```rust
Access::deny_with_status(401)
```

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, like creating a post. Their methods take only the user. This one lets users create posts once they've verified their email: -->
게시글 생성처럼 아직 레코드가 관련되지 않은 권한도 있습니다. 이러한 권한의 메서드는 사용자만 인자로 받습니다. 다음 메서드는 이메일 인증을 마친 사용자가 게시글을 생성할 수 있도록 합니다:

```rust
#[policy]
impl PostPolicy {
    pub fn create(user: &User) -> bool {
        user.email_verified_at.is_some()
    }

    // ...
}
```

<!-- Abilities that don't involve a specific model, such as viewing an admin dashboard, go in their own policy. For example, suppose your users have an `is_admin` column: -->
관리자 대시보드 보기처럼 특정 모델과 관련 없는 권한은 별도 폴리시에 둡니다. 예를 들어 사용자에 `is_admin` 컬럼이 있다고 가정합니다.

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

<!-- By default, a policy method accepting `&User` automatically denies guests without running. To evaluate guests explicitly, accept `Option<&User>`, which receives `None` for unauthenticated visitors. For example, suppose posts have a `published` column so anyone may view published posts while only authors may view drafts: -->
기본적으로 `&User`를 받는 폴리시 메서드는 게스트에 대해 실행되지 않고 자동으로 거부합니다. 게스트를 명시적으로 평가하려면 `Option<&User>`를 받아야 하며, 인증하지 않은 방문자에게는 `None`이 전달됩니다. 다음은 글에 `published` 컬럼이 있어 게시된 글은 누구나 보고 초안은 작성자만 볼 수 있는 예입니다.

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

<!-- Sometimes you may have administrators who are permitted to perform every action a policy covers. Rather than check `is_admin` in every method, add a `before` method. It takes the user and returns an `Option<bool>`: -->
폴리시가 다루는 모든 작업을 수행할 수 있는 관리자가 있을 수 있습니다. 모든 메서드에서 `is_admin`을 검사하는 대신 `before` 메서드를 추가하세요. 사용자를 받아 `Option<bool>`을 반환합니다.

```rust
#[policy]
impl PostPolicy {
    fn before(user: &User) -> Option<bool> {
        user.is_admin.then_some(true)
    }

    // ...
}
```

<!-- The `before` method executes automatically before every other method in the policy: -->
`before` 메서드는 정책의 다른 모든 메서드보다 먼저 자동으로 실행됩니다:

<!--
- Returning `Some(true)` immediately grants permission without running the requested ability method.
- Returning `Some(false)` immediately denies permission.
- Returning `None` falls through to the requested ability method (`update`, `delete`, and so on) so it can decide for itself.
-->
- `Some(true)`을 반환하면 요청된 권한 메서드를 실행하지 않고 즉시 권한을 부여합니다.
- `Some(false)`을 반환하면 즉시 권한을 거부합니다.
- `None`을 반환하면 요청된 권한 메서드(`update`, `delete` 등)로 실행을 넘겨 해당 메서드가 직접 판단하도록 합니다.

<!-- Because `before` receives `&User`, it is skipped for unauthenticated guests, allowing guest-accessible methods that accept `Option<&User>` to evaluate guests directly. -->
`before`은 `&User`을 받으므로 인증되지 않은 게스트에 대해서는 실행을 건너뜁니다. 따라서 `Option<&User>`을 받는 게스트 접근 가능 메서드가 게스트를 직접 평가할 수 있습니다.

<!-- If your `before` check needs to know which ability is being evaluated (for example, allowing administrators everything except permanently deleting posts), accept the method's name as a second `&str` parameter: -->
관리자에게 글 영구 삭제를 제외한 모든 작업을 허용하는 경우처럼 `before`에서 검사할 권한을 알아야 한다면, 메서드 이름을 두 번째 `&str` 파라미터로 받습니다.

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
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- When an authorization check needs to query the database, make the policy method `async` and return `laravel::Result`. For example, this policy allows authors to delete a post only while it has no comments: -->
인가 검사에 데이터베이스 조회가 필요하면 폴리시 메서드를 `async`로 만들고 `laravel::Result`를 반환합니다. 다음 폴리시는 댓글이 없는 글만 작성자가 삭제하도록 허용합니다.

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

<!-- If an asynchronous policy method returns an `Err` (for example, from a failed database query), Laravel fails the request with a `500` server error rather than treating it as an authorization denial. -->
비동기 정책 메서드가 `Err`을 반환하면(예: 데이터베이스 쿼리 실패로 인해), Laravel은 이를 인가 거부로 처리하는 대신 `500` 서버 오류로 요청을 실패 처리합니다.

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once your policy is defined, check abilities in your handlers using `authorize` or `can` on your user type, passing the policy method followed by any additional arguments. -->
폴리시를 정의한 뒤에는 핸들러에서 사용자 타입의 `authorize`나 `can`에 폴리시 메서드와 필요한 추가 인수를 순서대로 전달해 권한을 검사합니다.

<!-- In a handler, extract the signed-in user with `Authenticated<User>` and resolve the target model via [route model binding](models.md#route-model-binding): -->
핸들러에서는 `Authenticated<User>`로 로그인한 사용자를 추출하고 [route model binding](models.md#route-model-binding)으로 대상 모델을 확인합니다.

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

<!-- `authorize` returns an error when denied so `?` aborts the handler with the [configured status and message](#denying-with-a-message), while `can` returns a `bool` so you can branch on it yourself. -->
`authorize`는 거부되면 오류를 반환하므로 `?`가 [configured status and message](#denying-with-a-message)로 핸들러를 중단합니다. `can`은 `bool`을 반환하므로 직접 분기할 수 있습니다.

<!-- Both methods come from the `Authorizable` trait imported by the [prelude](prelude.md) and automatically implemented for every `Authenticatable` model. -->
두 메서드는 모두 [prelude](prelude.md)에서 가져오는 `Authorizable` 트레이트에서 제공되며, 이 트레이트는 모든 `Authenticatable` 모델에 자동으로 구현됩니다.

<!-- For abilities that do not take a model or any additional arguments beyond the user, like `PostPolicy::create`, pass `()` as the second argument: -->
`PostPolicy::create`처럼 사용자 외에 모델이나 추가 인수를 받지 않는 권한에는 두 번째 인수로 `()`를 전달하세요:

```rust
pub async fn create(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(PostPolicy::create, ()).await?;

    Ok(inertia::render("Posts/Create", props! {}))
}
```

<a name="checking-the-current-user"></a>
<!-- ### Authorizing via Auth or Request -->
### Authorizing via Auth or Request

<!-- When a route is accessible to guests as well as signed-in users, call `can` or `authorize` on `Auth<User>` or `Request`: -->
로그인한 사용자뿐 아니라 게스트도 접근할 수 있는 라우트에서는 `Auth<User>`나 `Request`의 `can` 또는 `authorize`를 호출합니다.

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

<!-- Guests receive a `403` from `authorize` and `false` from `can` unless the policy method accepts [`Option<&User>`](#guests). -->
폴리시 메서드가 [`Option<&User>`](#guests)를 받지 않으면 게스트는 `authorize`에서 `403`을, `can`에서 `false`를 받습니다.

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A policy method may accept up to three additional arguments after the user when a decision depends on multiple models. For example, suppose an author may move a post into a `Category` only if that category is unlocked: -->
판단이 여러 모델에 의존하면 폴리시 메서드는 사용자 뒤에 최대 3개의 추가 인수를 받을 수 있습니다. 예를 들어 작성자가 글을 `Category`로 옮기되 카테고리가 잠겨 있지 않아야 한다고 가정합니다.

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
2개 또는 3개의 인수는 메서드 순서대로 튜플에 넣어 전달합니다.

```rust
user.authorize(PostPolicy::move_to, (&post, &category)).await?;
```

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A [form type](validation.md#authorizing-the-request) can authorize the incoming request automatically using `#[validate(authorize(..))]`, so your handler does not need to call `authorize` itself. When the policy method expects a model, like `Post` on a `/posts/{post}` route, pass `route("post")` to resolve that route parameter and pass the model to the policy: -->
[form type](validation.md#authorizing-the-request)는 `#[validate(authorize(..))]`를 사용하여 들어오는 요청의 권한을 자동으로 검사할 수 있으므로, 핸들러에서 직접 `authorize`를 호출할 필요가 없습니다. `/posts/{post}` 라우트의 `Post`처럼 정책 메서드가 모델을 요구하는 경우, `route("post")`를 전달하여 해당 라우트 매개변수를 해석하고 모델을 정책에 전달하세요:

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

<!-- `Valid<UpdatePost>` checks `PostPolicy::update` for the current user before it validates the input. A user who may not update the post gets the denial's response, not validation errors. -->
`Valid<UpdatePost>`는 입력의 유효성을 검사하기 전에 현재 사용자에 대해 `PostPolicy::update`를 확인합니다. 게시물을 수정할 권한이 없는 사용자는 유효성 검사 오류 대신 거부 응답을 받습니다.

<!-- If the route parameter matches the model's name in snake case, you may write `route` instead of `route("post")`. Here, Laravel looks for `{post}` because `PostPolicy::update` expects a `Post`: -->
라우트 파라미터가 모델의 이름을 스네이크 케이스로 변환한 이름과 일치하면 `route("post")` 대신 `route`를 작성할 수 있습니다. 여기서는 `PostPolicy::update`가 `Post`를 요구하므로 Laravel이 `{post}`를 찾습니다:

```rust
#[validate(authorize(PostPolicy::update, route))]
```

<!-- To authorize against several records, list them in the method's parameter order. For example, on `/posts/{post}/categories/{destination}`, Laravel can infer `{post}`, but you need to tell it which parameter names the destination category: -->
여러 레코드에 대해 인가하려면 메서드의 파라미터 순서대로 레코드를 나열합니다. 예를 들어 `/posts/{post}/categories/{destination}`에서 Laravel은 `{post}`를 추론할 수 있지만, 어느 파라미터가 대상 카테고리를 나타내는지는 지정해야 합니다:

```rust
#[validate(authorize(PostPolicy::move_to, route, route("destination")))]
```

<!-- For an ability without a record, leave out the arguments: `#[validate(authorize(PostPolicy::create))]`. -->
특정 레코드와 관련 없는 권한의 경우 인수를 생략합니다: `#[validate(authorize(PostPolicy::create))]`.

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- A policy may decide abilities for a type other than your user, such as a team whose plan limits how many projects it has. Implement `Authorizable` for the type with an empty `impl`, and write the policy with the type first: -->
프로젝트 수를 요금제로 제한하는 팀처럼 사용자 이외의 타입에도 폴리시로 권한을 결정할 수 있습니다. 빈 `impl`로 해당 타입에 `Authorizable`을 구현하고 폴리시의 첫 인수에 그 타입을 사용합니다.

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

<!-- Then check the team as you would a user, for example in a handler for the route `/teams/{team}/projects`: -->
그런 다음 사용자를 검사할 때와 같은 방식으로 팀을 검사하세요. 예를 들어 `/teams/{team}/projects` 라우트의 핸들러에서 검사할 수 있습니다:

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

<!-- Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each. -->
한 폴리시의 모든 메서드는 첫 인수로 같은 타입을 받습니다. 사용자와 팀의 권한을 모두 검사하려면 각각 폴리시를 작성하세요.

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who cannot edit. Check the abilities on the server and pass the results to your views or Inertia pages. -->
페이지에서 수정 권한이 없는 사용자에게 **Edit** 버튼을 숨기는 등 사용자가 무엇을 할 수 있는지 알아야 하는 경우가 많습니다. 서버에서 권한을 검사하고 결과를 뷰나 Inertia 페이지에 전달하세요.

<a name="sharing-abilities-in-views"></a>
<!-- ### In views -->
### In views

<!-- For server-rendered [views](views.md), evaluate the abilities in your handler and pass them through `data!`: -->
서버 렌더링 [views](views.md)에서는 핸들러에서 권한을 평가하고 `data!`로 전달합니다.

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

<!-- Then branch on those booleans in your template: -->
그다음 템플릿에서 해당 불리언 값으로 분기합니다.

```html
{% if can.update %}
    <a href="/posts/{{ post.id }}/edit">Edit</a>
{% endif %}
```

<!-- For abilities that every template needs, share them for the current request with [`laravel::view::share`](views.md#sharing-data-with-all-views) inside a middleware. -->
모든 템플릿에서 필요한 권한은 미들웨어 안의 [`laravel::view::share`](views.md#sharing-data-with-all-views)로 현재 요청에 공유합니다.

<a name="sharing-abilities-with-inertia"></a>
<!-- ### With Inertia -->
### With Inertia

<!-- With [Inertia](inertia.md), pass the checked abilities as props: -->
[Inertia](inertia.md)에서는 검사한 권한을 props로 전달합니다.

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

<!-- For abilities that every page needs, like whether the user may create posts, return them from your Inertia middleware's [`share`](inertia.md#shared-data) method, in `src/http/middleware`: -->
사용자가 게시물을 작성할 수 있는지 여부처럼 모든 페이지에 필요한 권한은 `src/http/middleware`에 있는 Inertia 미들웨어의 [`share`](inertia.md#shared-data) 메서드에서 반환하세요:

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

<!-- A hidden button does not protect an endpoint, so the handler for the action must still call `authorize`. -->
버튼을 숨겨도 엔드포인트가 보호되는 것은 아니므로 해당 작업의 핸들러에서 여전히 `authorize`를 호출해야 합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`acting_as`](authentication.md#testing), and check each response: -->
핸들러의 인가를 테스트하려면 [`acting_as`](authentication.md#testing)로 서로 다른 사용자로 요청을 보내고 각 응답을 검사합니다.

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

<!-- A policy method is an ordinary function, so a unit test may also call it directly with records you build in the test, for example `PostPolicy::update(&user, &post)`. `before` runs in a direct call too. -->
정책 메서드는 일반 함수이므로, 단위 테스트에서도 테스트 안에서 만든 레코드를 사용해 직접 호출할 수 있습니다. 예를 들면 `PostPolicy::update(&user, &post)`와 같습니다. 직접 호출할 때도 `before`가 실행됩니다.
