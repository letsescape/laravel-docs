<!-- # Handlers -->
# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Handler arguments](#handler-arguments)
    - [When a function can't handle requests](#when-a-function-cant-handle-requests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Instead of writing all of your request handling as closures in your route files, you may organize it in handlers. A handler is an async function that handles a request, and related handlers live together in a module. For example, a `posts` module might hold the handlers that list, show, and create blog posts. Your application keeps these modules in the `src/http/handlers` directory. -->
ルートファイルのクロージャにすべてのリクエスト処理を書く代わりに、ハンドラーとして整理できます。ハンドラーはリクエストを処理する非同期関数で、関連するハンドラーは同じモジュールにまとめます。たとえば `posts` モジュールには、ブログ記事の一覧表示、詳細表示、作成を行うハンドラーを置けます。これらのモジュールはアプリケーションの `src/http/handlers` ディレクトリに配置します。

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler asks for what it needs through its arguments, and returns a [response](responses.md). For example, here's a `posts` module in `src/http/handlers/posts.rs`. Its `index` handler lists every post, `show` displays a single post, and `store` creates a post from a submitted form: -->
ハンドラーは引数を通じて必要な値を要求し、[response](responses.md) を返します。たとえば次は `src/http/handlers/posts.rs` の `posts` モジュールです。`index` ハンドラーはすべての記事を一覧表示し、`show` は記事を1件表示し、`store` は送信されたフォームから記事を作成します。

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

<!-- Each handler takes only the arguments it needs, and Laravel provides them when the request comes in: -->
各ハンドラは必要な引数だけを受け取り、リクエストが届くと Laravel がそれらを提供します。

<!--
- `show` takes the [post that the route's URI names](models.md#route-model-binding), for example post 42 for `/posts/42`. If no post has that ID, Laravel responds with a `404` page, and `show` never runs.
- `store` takes the form's input after it has been [validated](validation.md). If the input is invalid, Laravel sends the user back to the form with the errors. Otherwise, `store` creates the post and redirects to the new post's page.
-->
- `show` は [post that the route's URI names](models.md#route-model-binding) を受け取ります。たとえば、`/posts/42` なら投稿 42 です。その ID の投稿が存在しない場合、Laravel は `404` ページで応答し、`show` は実行されません。
- `store` は、[validated](validation.md)されたフォームの入力を受け取ります。入力が無効な場合、Laravel はエラーとともにユーザーをフォームに戻します。それ以外の場合、`store` は投稿を作成し、新しい投稿のページにリダイレクトします。

<!-- Each handler returns a `laravel::Result`, so it may use `?` on any error. When a handler returns an error, Laravel [renders](errors.md) the error as a response, like an error page. -->
各ハンドラは `laravel::Result` を返すため、どのエラーに対しても `?` を使用できます。ハンドラがエラーを返すと、Laravel はそのエラーをエラーページなどのレスポンスとして[renders](errors.md)します。

<!-- Once you've written a module, declare it in `src/http/handlers/mod.rs`, so your route files can use its handlers: -->
モジュールを書いたら、ルートファイルからそのハンドラを使えるように、`src/http/handlers/mod.rs` で宣言します。

```rust
pub mod posts;
```

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file like `src/routes/web.rs`. When a request matches the route's URI, Laravel builds the handler's arguments from the request and calls the handler: -->
ハンドラを書いたら、`src/routes/web.rs` などのルートファイルでルートをそのハンドラに関連付けます。リクエストがルートの URI に一致すると、Laravel はリクエストからハンドラの引数を構築し、ハンドラを呼び出します。

```rust
use laravel::prelude::*;

use crate::http::handlers::posts;

pub fn routes(route: &mut Router) {
    route.get("/posts", posts::index);
    route.get("/posts/{post}", posts::show);
    route.post("/posts", posts::store);
}
```

<!-- Since each route is identified by its handler, you link to a route by naming its handler. For example, `route!(posts::show, &post)?` returns the post's URL (`http://example.com/posts/42`). To learn more, check out the routing guide's section on [linking to routes](routing.md#routes-are-identified-by-their-handlers). -->
各ルートはハンドラによって識別されるため、ハンドラを指定することでルートへのリンクを作成できます。たとえば、`route!(posts::show, &post)?` は投稿の URL（`http://example.com/posts/42`）を返します。詳しくは、ルーティングガイドの [linking to routes](routing.md#routes-are-identified-by-their-handlers) のセクションを参照してください。

<!-- Some handlers should only run for certain users; for example, only logged-in users should be able to create posts. To check the request before the handler runs, attach a [middleware](middleware.md) to the handler's route. For example, `Authenticate` redirects guests to your login page: -->
一部のハンドラは、特定のユーザーに対してのみ実行する必要があります。たとえば、投稿を作成できるのはログイン済みのユーザーだけにする必要があります。ハンドラの実行前にリクエストをチェックするには、ハンドラのルートに [middleware](middleware.md) を追加します。たとえば、`Authenticate` はゲストをログインページにリダイレクトします。

```rust
use laravel::auth::Authenticate;

route.post("/posts", posts::store).middleware(Authenticate);
```

<!-- Many modules hold the same set of handlers: `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `resource!(posts)`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
多くのモジュールには、モデルの一覧表示、作成、表示、変更、削除を行う `index`、`create`、`store`、`show`、`edit`、`update`、`destroy` という共通のハンドラーがあります。それぞれのルートを登録する代わりに、`resource!(posts)` でまとめて登録できます。詳しくはルーティングガイドの [resource routes](routing.md#resource-routes) を参照してください。

<a name="handler-arguments"></a>
<!-- ## Handler arguments -->
## Handler arguments

<!-- A handler may take any number of arguments. Each argument is an extractor: a type that Laravel builds from the request before it calls your handler. If Laravel can't build an argument, it responds without calling the handler. For example, it responds with a `404` when a post doesn't exist, and redirects back to the form when the input is invalid. -->
ハンドラーは任意の数の引数を受け取れます。各引数はエクストラクター、つまりハンドラーの呼び出し前に Laravel がリクエストから構築する型です。引数を構築できなければ、ハンドラーを呼び出さずにレスポンスを返します。たとえば記事が存在しなければ `404` を返し、入力が無効ならフォームへリダイレクトします。

<!-- These are the arguments handlers take most often: -->
ハンドラが最もよく受け取る引数は次のとおりです。

<!--
| Argument | What it is |
| --- | --- |
| A model (like `Post`) | The model that the [route parameter](models.md#route-model-binding) named after it finds. |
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
-->
| 引数 | 説明 |
| --- | --- |
| モデル（`Post` など） | そのモデルにちなんで名付けられた [route parameter](models.md#route-model-binding) が見つけるモデル。 |
| `Authenticated<User>` | [logged-in user](authentication.md#retrieving-the-logged-in-user)。ゲストをログインページにリダイレクトします。 |
| `Auth<User>` | ユーザーのログインとログアウト、およびゲストも閲覧するページに使用する [authentication](authentication.md) 状態。 |
| `Valid<T>` | リクエストの入力。[validated](validation.md)によって`T`に変換されます。 |
| `Query<T>` | `#[laravel::query]` 構造体 `T` にパースされた [query string](requests.md#query-string-input)。 |
| `Request` | [request](requests.md)。その入力、`request.session()` を通じて取得できる [session](session.md)、および `request.user()` を通じて取得できるログイン中のユーザーを含みます。 |
| `Session` | `web` グループ内のルートにおける、リクエストの [session](session.md)。 |
| `Params<T>` | [route parameters](routing.md#route-parameters) です。 |
| `Inject<T>` | コンテナから取得した [service](container.md)。 |
| `Section<T>` | 独自に定義した [configuration sections](configuration.md#your-own-config-sections) のいずれか。 |
| `Inertia` | リクエストの [Inertia](inertia.md) 状態。`inertia::render` 以外のページオプション用。 |

<!-- `Valid<T>` and `Request` both read the request's body, and a body can only be read once. So a handler may take only one of them, and it must be the handler's last argument. For example, this handler updates the logged-in user's profile. It takes the user first and the validated form last: -->
`Valid<T>` と `Request` はどちらもリクエスト本文を読み取り、本文は1度しか読み取れません。そのためハンドラーはどちらか一方だけを受け取ることができ、それは最後の引数である必要があります。たとえば次のハンドラーはログインユーザーのプロフィールを更新します。最初にユーザー、最後に検証済みのフォームを受け取ります。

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

<!-- A handler may also take any Axum extractor. However, prefer Laravel's `Query<T>` and `Valid<T>` to Axum's `Query` and `Form` extractors. When the input is invalid, Axum's `Query` and `Form` respond with plain text and skip your application's [error handling](errors.md), so the user never sees their errors. With Laravel's `Query<T>`, `Valid<T>`, and `Request::parse`, forms get their errors back after a redirect, JSON clients get structured JSON errors, and query structs drop bad optional filters cleanly. -->
ハンドラーは Axum のエクストラクターも受け取れます。ただし、Axum の `Query` と `Form` よりも Laravel の `Query<T>` と `Valid<T>` を優先してください。入力が無効な場合、Axum の `Query` と `Form` はプレーンテキストで応答してアプリケーションの [error handling](errors.md) を省略するため、ユーザーにはエラーが表示されません。Laravel の `Query<T>`、`Valid<T>`、`Request::parse` を使うと、フォームにはリダイレクト後にエラーが返り、JSON クライアントには構造化された JSON エラーが返り、クエリ構造体では無効な任意フィルターが適切に除外されます。

<a name="when-a-function-cant-handle-requests"></a>
<!-- ### When a function can't handle requests -->
### When a function can't handle requests

<!-- If a route's handler takes an argument Laravel can't build, or takes its arguments in the wrong order, the route fails to compile with the error "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, placed before another argument. The error doesn't say which argument is wrong, so add `#[debug_handler]` to the handler to find out: -->
ルートのハンドラーが Laravel で構築できない引数を受け取る場合や、引数の順序が不正な場合、ルートは "this function can't handle requests" というエラーでコンパイルに失敗します。よくある原因は、`Request` のように本文を読む引数を別の引数より前に配置することです。エラーでは問題の引数が示されないため、ハンドラーに `#[debug_handler]` を追加して確認します。

```rust
use laravel::prelude::*;
use laravel::routing::debug_handler;

#[debug_handler]
pub async fn update(request: Request, session: Session) -> Redirect {
    // Save the form, then redirect...
    todo!()
}
```

<!-- With `#[debug_handler]`, the compiler points at `Request` and says it can't come before the last argument. To fix the handler, move `request` after `session`. You may leave `#[debug_handler]` in place, because it only adds checks at compile time. -->
`#[debug_handler]` を付けると、コンパイラは `Request` を指し、最後の引数より前には配置できないことを示します。修正するには `request` を `session` の後ろへ移動します。`#[debug_handler]` はコンパイル時の検査を追加するだけなので、そのまま残せます。
