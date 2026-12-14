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
[Authentication](authentication.md)はユーザーが誰であるかを確認しますが、ログインしているからといって、ユーザーが何でもできるわけではありません。ブログでは、公開済みの投稿はどのユーザーでも読むことができますが、編集や削除ができるのはその投稿者だけです。アプリケーションがこうした判断を行う仕組みが認可です。

<!-- Laravel keeps these rules in policies. A policy is a type whose methods each decide one ability, such as `update` or `delete`, for one kind of record. You check an ability by passing the policy method itself, so a misspelled ability, or a record of the wrong type, doesn't compile: -->
Laravelでは、こうしたルールをポリシーにまとめます。ポリシーは、各メソッドが1種類のレコードに対して、`update`や`delete`などの1つの操作の可否を判断する型です。操作の可否を確認するときはポリシーのメソッドそのものを渡すため、操作名のスペルを間違えたり、異なる型のレコードを渡したりするとコンパイルできません。

```rust
user.authorize(PostPolicy::update, &post).await?;
```

<a name="writing-policies"></a>
<!-- ## Writing policies -->
## Writing policies

<!-- A policy is an `impl` block marked `#[policy]`, usually on a unit struct named after the record. Each method takes the user first, then the record, and returns whether the user may act. -->
ポリシーは`#[policy]`が付いた`impl`ブロックで、通常はレコードにちなんだ名前のユニット構造体に定義します。各メソッドは最初にユーザー、次にレコードを受け取り、ユーザーが操作できるかどうかを返します。

<!-- Say each `Post` model has the `user_id` of the user who wrote it. This policy, in `src/policies/post.rs`, lets only the author update or delete a post: -->
各`Post`モデルが、その投稿を書いたユーザーの`user_id`を持っているとします。`src/policies/post.rs`にあるこのポリシーでは、投稿者だけが投稿を更新または削除できます。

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
[adding your own modules](structure.md#adding-your-own-modules)の説明に従って、`src/lib.rs`で`policies`モジュールを宣言します。登録するものはありません。ポリシーを使って確認する場所で、`use`を使ってそのポリシーをインポートします。

<!-- Name each method after the action it allows. The usual names are `view_any`, `view`, `create`, `update`, `delete`, `restore`, and `force_delete`, but you may add any ability your application needs. -->
各メソッドには、そのメソッドが許可する操作にちなんだ名前を付けます。一般的な名前は`view_any`、`view`、`create`、`update`、`delete`、`restore`、`force_delete`ですが、アプリケーションに必要な操作を自由に追加できます。

<!--
> [!NOTE]
> `#[policy]` treats every function in the block as an ability, so put helper functions in a separate `impl` block.
-->
> [!NOTE]
> `#[policy]`はブロック内のすべての関数を認可の対象となる操作として扱うため、ヘルパー関数は別の`impl`ブロックに配置してください。

<a name="denying-with-a-message"></a>
<!-- ### Policy responses -->
### Policy responses

<!-- A method that returns `false` denies the action with a `403` and the message "This action is unauthorized." To tell the user why, return an `Access` instead: -->
`false`を返すメソッドは、`403`と「This action is unauthorized.」というメッセージで操作を拒否します。ユーザーに理由を伝えるには、代わりに`Access`を返します。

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
拒否されたユーザーが受け取るレスポンスは、コンストラクターによって異なります。

<!--
| Constructor | What a denied user gets |
| --- | --- |
| `Access::allow()` | Nothing. The action is allowed. |
| `Access::deny("...")` | A `403` with the message. |
| `Access::deny_as_not_found()` | A `404`, as if the record didn't exist. |
| `Access::deny_with_status(401)` | The status, with the status's own message. |
-->
| コンストラクタ | 拒否されたユーザーが受け取るもの |
| --- | --- |
| `Access::allow()` | 何も返されません。アクションは許可されます。 |
| `Access::deny("...")` | メッセージを含む `403`。 |
| `Access::deny_as_not_found()` | レコードが存在しない場合と同様に、`404` が返されます。 |
| `Access::deny_with_status(401)` | ステータスと、そのステータス固有のメッセージ。 |

<!-- Use `deny_as_not_found` to hide records from users who shouldn't know they exist, such as another team's projects. -->
別のチームのプロジェクトなど、その存在を知られるべきではないユーザーからレコードを隠すには、`deny_as_not_found` を使います。

<a name="abilities-without-a-record"></a>
<!-- ### Abilities without a record -->
### Abilities without a record

<!-- Some abilities don't involve a record yet, such as creating a post. Their methods take only the user. This one lets users create posts once they've verified their email: -->
投稿の作成など、まだレコードが関わらないアビリティもあります。そのメソッドはユーザーだけを受け取ります。次の例では、メールアドレスの確認を済ませたユーザーが投稿を作成できるようにしています。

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
管理ダッシュボードの表示など、どの種類のレコードにも関わらないアビリティは、専用のポリシーに定義します。ユーザーに `is_admin` カラムがあるとします。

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
`&User` を受け取るメソッドは、実行されることなくゲストを拒否します。ゲストを受け入れるには、`Option<&User>` を受け取るようにします。ゲストの場合、その値は `None` です。投稿には `published` カラムもあるとします。公開済みの投稿は誰でも閲覧できますが、下書きを閲覧できるのはその作成者だけです。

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
管理者には、ポリシーが対象とするすべての操作を許可したいことがよくあります。各メソッドで `is_admin` を確認する代わりに、`before` メソッドを追加します。このメソッドはユーザーを受け取り、`Option<bool>` を返します。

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
`before` は、ポリシー内のほかのすべてのメソッドの開始時に実行されます。`Some(true)` は操作を許可し、`Some(false)` は拒否し、`None` は判断をそのメソッドに委ねます。ゲストに対しては実行されません。

<!-- To decide by ability, take the ability's name as a second argument, as in `fn before(user: &User, ability: &str)`. The name is the method's name, such as `"delete"`. -->
アビリティに応じて判断するには、`fn before(user: &User, ability: &str)` のように、アビリティ名を第2引数として受け取ります。この名前は、`"delete"` などのメソッド名です。

<a name="asynchronous-checks"></a>
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- Some decisions need a query. A policy method may be async and return a `laravel::Result`, so it can read the database with `?`. This one lets authors delete a post only until someone comments on it: -->
判断によってはクエリが必要です。ポリシーメソッドは非同期にして `laravel::Result` を返すことができるため、`?` でデータベースを読み取れます。次の例では、誰かがコメントするまでの間だけ、作成者が投稿を削除できるようにしています。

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
データベースの停止などのエラーが発生すると、リクエストは拒否されるのではなく、サーバーエラーで失敗します。

<a name="checking-abilities"></a>
<!-- ## Checking abilities -->
## Checking abilities

<!-- Once you've written a policy, check it in the handler before you act. Your user type has two methods for this: `authorize` and `can`. Pass each one the policy method, then the method's other arguments. -->
ポリシーを記述したら、処理を実行する前にハンドラーでチェックします。ユーザー型には、このためのメソッドとして `authorize` と `can` の2つがあります。それぞれにポリシーメソッドを渡し、その後にそのメソッドの残りの引数を渡します。

<!-- In a handler, take the user as an `Authenticated<User>`, and the post as a `Post`, which [finds the post](models.md#route-model-binding) that the route's `{post}` parameter names: -->
ハンドラーでは、ユーザーを `Authenticated<User>` として、投稿を `Post` として受け取ります。これにより、ルートの `{post}` パラメーターが指定する[finds the post](models.md#route-model-binding)。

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
`authorize` は拒否時にエラーを返すため、`?` は[denial's response](#denying-with-a-message)でハンドラーを終了します。`can` はアクションが許可されているかどうかを返すため、その後の処理を自分で決められます。

<!-- The methods come from the `Authorizable` trait, which the [prelude](prelude.md) imports. Every type that implements `Authenticatable` implements it. -->
これらのメソッドは、[prelude](prelude.md) がインポートする `Authorizable` トレイトで提供されます。`Authenticatable` を実装するすべての型が、このトレイトを実装しています。

<a name="checking-the-current-user"></a>
<!-- ### Checking the current user -->
### Checking the current user

<!-- `Auth<User>` and `Request` also have `can` and `authorize`, for a current user who may be a guest. Pass `()` when the method takes nothing after the user: -->
`Auth<User>` と `Request` にも、ゲストである可能性のある現在のユーザー向けに、`can` と `authorize` が用意されています。メソッドがユーザーの後に引数を取らない場合は、`()` を渡します。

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
メソッドが [`Option<&User>`](#guests) を受け取る場合を除き、ゲストには `authorize` から `403` が、`can` から `false` が返されます。

<a name="passing-more-arguments"></a>
<!-- ### Passing more arguments -->
### Passing more arguments

<!-- A method may take up to three arguments after the user, when the decision depends on more than one record. Say an author may move their post to a `Category`, unless the category is locked: -->
判断が複数のレコードに依存する場合、メソッドはユーザーの後に最大3つの引数を取ることができます。たとえば、カテゴリーがロックされていない限り、投稿者が自分の投稿を `Category` に移動できるとします。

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

<!-- A [form type](validation.md#authorizing-the-request) may name the policy method that decides who may submit it, so the handler doesn't call `authorize` itself. Give each argument after the user as `route("...")`, the route parameter that names a record: -->
[form type](validation.md#authorizing-the-request)では、誰が送信できるかを決定するポリシーメソッドを指定できるため、ハンドラー自体で`authorize`を呼び出す必要はありません。ユーザーの後に続く各引数は、レコードを指定するルートパラメーターである`route("...")`として渡します。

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
`Valid<UpdatePost>`は、入力を検証する前に、現在のユーザーに対して`PostPolicy::update`をチェックします。投稿を更新する権限のないユーザーには、バリデーションエラーではなく、拒否時のレスポンスが返されます。

<!-- For an ability without a record, leave out the arguments, as in `#[validate(authorize(PostPolicy::create))]`. List several records in the method's order, as in `authorize(PostPolicy::move_to, route("post"), route("category"))`. -->
レコードを伴わないアビリティでは、`#[validate(authorize(PostPolicy::create))]`のように引数を省略します。複数のレコードは、`authorize(PostPolicy::move_to, route("post"), route("category"))`のようにメソッドの順序に従って列挙します。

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
次に、ルート`/teams/{team}/projects`のハンドラー内などで、ユーザーと同じようにチームをチェックします。

```rust
pub async fn store(team: Team) -> laravel::Result<Redirect> {
    team.authorize(ProjectPolicy::create, ()).await?;

    // ...
}
```

<!-- Every method of a policy takes the same type first. To check abilities for both users and teams, write a policy for each. -->
ポリシーのすべてのメソッドは、最初の引数に同じ型を取ります。ユーザーとチームの両方のアビリティをチェックするには、それぞれにポリシーを記述します。

<a name="sharing-abilities-with-the-frontend"></a>
<!-- ## Sharing abilities with the frontend -->
## Sharing abilities with the frontend

<!-- Your pages often need to know what the user may do, so they can hide an **Edit** button from someone who can't edit. Check the abilities on the server, and send the results to the page. With [Inertia](inertia.md), pass them as props: -->
ページでは、編集できないユーザーに対して**編集**ボタンを非表示にできるよう、ユーザーが何をできるかを知る必要がよくあります。サーバーでアビリティをチェックし、その結果をページに送信します。[Inertia](inertia.md)では、結果をpropsとして渡します。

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
ユーザーが投稿を作成できるかどうかなど、すべてのページで必要な権限は、`src/http/middleware` 内の Inertia ミドルウェアの [`share`](inertia.md#shared-data) メソッドから返します。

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
ボタンを非表示にしても何も保護されないため、アクションのハンドラーでは引き続き `authorize` を呼び出す必要があります。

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
ポリシーメソッドは通常の関数なので、`PostPolicy::update(&user, &post)` のように、テスト内で作成したレコードを使ってユニットテストから直接呼び出すこともできます。直接呼び出した場合も `before` は実行されます。
