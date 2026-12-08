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
[authentication](authentication.md) が現在のユーザーを識別するのに対し、認可はユーザーに許可する操作を決めます。たとえばブログでは誰でも公開済みの記事を読めますが、編集や削除は投稿者だけに許可できます。

<!-- Laravel organizes authorization rules into policies. Each policy is a struct whose methods define abilities (such as `update` or `delete`) for a specific model or resource. Because you pass the policy method itself when checking an ability, misspelled names or mismatched model types are caught at compile time: -->
Laravel は認可ルールをポリシーにまとめます。各ポリシーは、特定のモデルやリソースの権限（`update` や `delete` など）をメソッドで定義する構造体です。権限の確認時にはポリシーメソッド自体を渡すため、名前の誤記やモデル型の不一致はコンパイル時に検出されます。

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- Define a policy by annotating an `impl` block with `#[policy]`, typically on a unit struct named after the model. Each method accepts the user first, followed by the model (if applicable), and returns whether the action is allowed. -->
`impl` ブロックに `#[policy]` を付けてポリシーを定義します。通常はモデルにちなんだ名前のユニット構造体に定義します。各メソッドは最初にユーザー、該当する場合は続いてモデルを受け取り、操作を許可するかを返します。

<!-- For example, suppose each `Post` model stores the author's `user_id`. This policy (placed in `src/policies/post.rs`, or directly alongside the model in `src/models/post.rs`) allows only the author to update or delete a post: -->
各 `Post` モデルが投稿者の `user_id` を保存しているとします。次のポリシーは `src/policies/post.rs`、またはモデルと同じ `src/models/post.rs` に置き、投稿者だけに記事の更新と削除を許可します。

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
`src/models/post.rs` でモデルとともに定義したポリシーは、`src/models/mod.rs` から再エクスポートしてください。

```rust
// src/models/mod.rs
mod post;
mod user;

pub use post::{Post, PostFactory, PostPolicy};
pub use user::{User, UserFactory};
```

<!-- If you prefer keeping policies in their own `src/policies` directory, declare the `policies` module in `src/lib.rs` (as [adding your own modules](structure.md#adding-your-own-modules) describes) and re-export each policy from `src/policies/mod.rs`: -->
ポリシーを専用の `src/policies` ディレクトリに置く場合は、[adding your own modules](structure.md#adding-your-own-modules) の説明に従って `src/lib.rs` に `policies` モジュールを宣言し、`src/policies/mod.rs` から各ポリシーを再エクスポートしてください。

```rust
// src/lib.rs
pub mod policies;

// src/policies/mod.rs
mod post;

pub use post::PostPolicy;
```

<!-- Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs. -->
メソッドには許可する操作に合った名前を付けます。一般的には `view_any`、`view`、`create`、`update`、`delete`、`restore`、`force_delete` を使いますが、アプリケーションに必要な権限を追加できます。

<!-- Because `#[policy]` treats every function in the block as an ability, place shared helper functions in a separate `impl` block without `#[policy]`: -->
`#[policy]` はブロック内のすべての関数を権限として扱うため、共通のヘルパー関数は `#[policy]` のない別の `impl` ブロックに置きます。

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
ポリシーメソッドが `false` を返すと、`403` ステータスと既定のメッセージ "This action is unauthorized." で操作を拒否します。独自の拒否メッセージを返すには、`Access::allow()` と `Access::deny(..)` による `Access` レスポンスを返します。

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

<!-- When you want to hide whether a record exists from unauthorized users (such as another team's private project), return `Access::deny_as_not_found()`, which responds with a `404` status instead of `403`: -->
別のチームの非公開プロジェクトなど、権限のないユーザーにレコードの存在を隠すには `Access::deny_as_not_found()` を返します。`403` の代わりに `404` ステータスで応答します。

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
ほかの HTTP ステータスコードが必要なら、`Access::deny_with_status(..)` を呼び出します。指定したステータスコードと標準の理由フレーズで応答します。

```rust
Access::deny_with_status(401)
```

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, such as creating a post. Their methods take only the user. This one lets users create posts once they've verified their email: -->
記事の作成など、まだレコードがない権限もあります。このようなメソッドはユーザーだけを受け取ります。次の例は、メール認証を済ませたユーザーに記事の作成を許可します。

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
管理者ダッシュボードの表示など、特定のモデルに関係しない権限は専用のポリシーに置きます。たとえばユーザーに `is_admin` カラムがあるとします。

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
既定では、`&User` を受け取るポリシーメソッドはゲストに対して実行せず、自動的に拒否します。ゲストを明示的に評価するには `Option<&User>` を受け取り、未認証の訪問者には `None` が渡されます。次は記事に `published` カラムがあり、公開済みの記事は誰でも、下書きは投稿者だけが閲覧できる例です。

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
ポリシーのすべての操作を許可する管理者がいる場合があります。各メソッドで `is_admin` を確認する代わりに、`before` メソッドを追加してください。ユーザーを受け取り `Option<bool>` を返します。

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
`before` メソッドは、ポリシーのほかのすべてのメソッドより先に自動実行されます。

<!--
- Returning `Some(true)` immediately grants permission without running the requested ability method.
- Returning `Some(false)` immediately denies permission.
- Returning `None` falls through to the requested ability method (such as `update` or `delete`) so it can decide for itself.
-->
- `Some(true)` を返すと、要求された権限メソッドを実行せず、直ちに許可します。
- `Some(false)` を返すと、直ちに拒否します。
- `None` を返すと、`update` や `delete` などの要求された権限メソッドに処理が移り、そのメソッドが判断します。

<!-- Because `before` receives `&User`, it is skipped for unauthenticated guests, allowing guest-accessible methods that accept `Option<&User>` to evaluate guests directly. -->
`before` は `&User` を受け取るため、未認証のゲストでは省略されます。そのため `Option<&User>` を受け取るゲスト向けメソッドが、ゲストを直接評価できます。

<!-- If your `before` check needs to know which ability is being evaluated (for example, allowing administrators everything except permanently deleting posts), accept the method's name as a second `&str` parameter: -->
管理者に記事の完全削除以外を許可する場合など、`before` が評価対象の権限を知る必要がある場合は、メソッド名を 2 番目の `&str` パラメーターとして受け取ります。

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
認可の確認でデータベースを問い合わせる必要があれば、ポリシーメソッドを `async` にして `laravel::Result` を返します。次のポリシーは、コメントのない記事だけ投稿者に削除を許可します。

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

<!-- If an asynchronous policy method returns an `Err` (such as from a failed database query), Laravel fails the request with a `500` server error rather than treating it as an authorization denial. -->
非同期ポリシーメソッドがデータベースクエリの失敗などで `Err` を返すと、Laravel は認可拒否ではなく `500` サーバーエラーとしてリクエストを失敗させます。

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once your policy is defined, check abilities in your handlers using `authorize` or `can` on your user type, passing the policy method followed by any additional arguments. -->
ポリシーを定義したら、ハンドラーでユーザー型の `authorize` または `can` に、ポリシーメソッドと追加の引数を順に渡して権限を確認します。

<!-- In a handler, extract the signed-in user with `Authenticated<User>` and resolve the target model via [route model binding](models.md#route-model-binding): -->
ハンドラーでは `Authenticated<User>` でログインユーザーを抽出し、[route model binding](models.md#route-model-binding) で対象モデルを解決します。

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
`authorize` は拒否時にエラーを返すため、`?` によって [configured status and message](#denying-with-a-message) でハンドラーが中断されます。`can` は `bool` を返すので、自分で処理を分岐できます。

<!-- Both methods come from the `Authorizable` trait imported by the [prelude](prelude.md) and automatically implemented for every `Authenticatable` model. -->
両メソッドは [prelude](prelude.md) がインポートする `Authorizable` トレイトのもので、すべての `Authenticatable` モデルに自動実装されます。

<!-- For abilities that do not take a model or any additional arguments beyond the user (such as `PostPolicy::create`), pass `()` as the second argument: -->
`PostPolicy::create` など、ユーザー以外のモデルや追加引数を受け取らない権限には、2 番目の引数として `()` を渡します。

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
ゲストもログインユーザーもアクセスできるルートでは、`Auth<User>` または `Request` の `can` や `authorize` を呼び出します。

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
ポリシーメソッドが [`Option<&User>`](#guests) を受け取らない限り、ゲストには `authorize` が `403`、`can` が `false` を返します。

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A policy method may accept up to three additional arguments after the user when a decision depends on multiple models. For example, suppose an author may move a post into a `Category` only if that category is unlocked: -->
判断が複数のモデルに依存する場合、ポリシーメソッドはユーザーの後に最大 3 つの追加引数を受け取れます。たとえば、投稿者が記事を `Category` に移動できるのは、そのカテゴリーがロックされていない場合だけだとします。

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
2 つまたは 3 つの引数は、メソッドと同じ順序のタプルとして渡します。

```rust
user.authorize(PostPolicy::move_to, (&post, &category)).await?;
```

<a name="authorizing-a-form"></a>
<!-- ### Authorizing a form -->
### Authorizing a form

<!-- A [form type](validation.md#authorizing-the-request) can authorize the incoming request automatically using `#[validate(authorize(..))]`, so your handler does not need to call `authorize` itself. When the policy method expects a model (such as `Post` on a `/posts/{post}` route), pass `route("post")` to resolve that route parameter and pass the model to the policy: -->
[form type](validation.md#authorizing-the-request) は `#[validate(authorize(..))]` で受信リクエストを自動認可できるので、ハンドラー自身が `authorize` を呼ぶ必要はありません。`/posts/{post}` の `Post` など、ポリシーメソッドがモデルを要求する場合は `route("post")` を渡し、そのルートパラメーターを解決してモデルをポリシーに渡します。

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
`Valid<UpdatePost>` は入力のバリデーション前に、現在のユーザーに対して `PostPolicy::update` を確認します。記事を更新できないユーザーには、バリデーションエラーではなく拒否のレスポンスが返されます。

<!-- For an ability without a record, leave out the arguments, as in `#[validate(authorize(PostPolicy::create))]`. List several records in the method's order, as in `authorize(PostPolicy::move_to, route("post"), route("category"))`. -->
レコードを伴わない権限では、`#[validate(authorize(PostPolicy::create))]` のように引数を省略します。複数のレコードは `authorize(PostPolicy::move_to, route("post"), route("category"))` のようにメソッドの順序で列挙します。

<a name="checking-types-other-than-users"></a>
<!-- ### Checking types other than users -->
### Checking types other than users

<!-- A policy may decide abilities for a type other than your user, such as a team whose plan limits how many projects it has. Implement `Authorizable` for the type with an empty `impl`, and write the policy with the type first: -->
プランによってプロジェクト数が制限されるチームなど、ユーザー以外の型にもポリシーで権限を決められます。その型に空の `impl` で `Authorizable` を実装し、ポリシーの最初の引数にその型を使います。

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
続いて、`/teams/{team}/projects` のハンドラーなどで、ユーザーと同様にチームを確認します。

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

<!-- Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each. -->
1 つのポリシー内では、すべてのメソッドが最初に同じ型を受け取ります。ユーザーとチームの両方を確認するには、それぞれのポリシーを作成してください。

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who cannot edit. Check the abilities on the server and pass the results to your views or Inertia pages. -->
ページでは、編集できないユーザーに **Edit** ボタンを表示しないなど、ユーザーに許可された操作を知る必要がよくあります。サーバーで権限を確認して、ビューや Inertia ページに結果を渡してください。

<a name="sharing-abilities-in-views"></a>
<!-- ### In views -->
### In views

<!-- For server-rendered [views](views.md), evaluate the abilities in your handler and pass them through `data!`: -->
サーバーで描画する [views](views.md) では、ハンドラーで権限を評価し、`data!` を通じて渡します。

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
続いてテンプレートでその真偽値を使って分岐します。

```html
{% if can.update %}
    <a href="/posts/{{ post.id }}/edit">Edit</a>
{% endif %}
```

<!-- For abilities that every template needs, share them for the current request with [`laravel::view::share`](views.md#sharing-data-with-all-views) inside a middleware. -->
すべてのテンプレートで必要な権限は、ミドルウェア内の [`laravel::view::share`](views.md#sharing-data-with-all-views) を使って現在のリクエストで共有します。

<a name="sharing-abilities-with-inertia"></a>
<!-- ### With Inertia -->
### With Inertia

<!-- With [Inertia](inertia.md), pass the checked abilities as props: -->
[Inertia](inertia.md) では、確認した権限を props として渡します。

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

<!-- For abilities that every page needs, such as whether the user may create posts, return them from your Inertia middleware's [`share`](inertia.md#shared-data) method, in `src/http/middleware`: -->
ユーザーが記事を作成できるかなど、全ページで必要な権限は、`src/http/middleware` にある Inertia ミドルウェアの [`share`](inertia.md#shared-data) メソッドから返します。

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
ボタンを隠してもエンドポイントは保護されないため、その操作のハンドラーで必ず `authorize` を呼び出してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a handler's authorization, send requests as different users with [`acting_as`](authentication.md#testing), and check each response: -->
ハンドラーの認可をテストするには、[`acting_as`](authentication.md#testing) を使って異なるユーザーとしてリクエストを送信し、それぞれのレスポンスを確認します。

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

<!-- A policy method is an ordinary function, so a unit test may also call it directly with records you build in the test, as in `PostPolicy::update(&user, &post)`. `before` runs in a direct call too. -->
ポリシーメソッドは通常の関数なので、単体テスト内で作ったレコードを使って `PostPolicy::update(&user, &post)` のように直接呼び出せます。直接呼び出した場合も `before` は実行されます。
