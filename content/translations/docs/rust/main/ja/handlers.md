<!-- # Handlers -->
# Handlers

<!--
- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Handler arguments](#handler-arguments)
    - [When a function can't handle requests](#when-a-function-cant-handle-requests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Handler arguments](#handler-arguments)
    - [When a function can't handle requests](#when-a-function-cant-handle-requests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Instead of writing all of your request handling as closures in your route files, you may organize it in handlers. A handler is an async function that handles a request, and related handlers live together in a module. For example, a `users` module might hold the handlers that list, show, and create users. The application skeleton keeps these modules in `src/http/handlers`. -->
リクエスト処理をすべてルートファイル内のクロージャとして記述する代わりに、ハンドラにまとめることができます。ハンドラはリクエストを処理する非同期関数で、関連するハンドラは同じモジュールに配置します。たとえば、`users`モジュールには、ユーザーの一覧表示、詳細表示、作成を行うハンドラを配置できます。アプリケーションのスケルトンでは、これらのモジュールを`src/http/handlers`に配置しています。

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler asks for what it needs through its arguments and returns a [response](responses.md). Here's a `users` module that lists users, shows one user, and creates a user from a form: -->
ハンドラは必要なものを引数で受け取り、[response](responses.md)を返します。以下は、ユーザーの一覧表示、1人のユーザーの表示、フォームからのユーザー作成を行う`users`モジュールです。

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

<!-- `show` takes the [user that the route names](models.md#route-model-binding). When no user has that ID, the request gets a `404` page and `show` never runs. `store` takes the [validated](validation.md) form, creates the user, and redirects to the new user's page. A handler that returns `laravel::Result` may use `?` on any error, and Laravel [renders](errors.md) the error as a response. -->
`show`は[user that the route names](models.md#route-model-binding)を受け取ります。そのIDを持つユーザーが存在しない場合、リクエストには`404`ページが返され、`show`は実行されません。`store`は[validated](validation.md)フォームを受け取り、ユーザーを作成して、新しいユーザーのページにリダイレクトします。`laravel::Result`を返すハンドラでは、どのエラーに対しても`?`を使用でき、Laravelがそのエラーをレスポンスとして[renders](errors.md)。

<!-- Declare each module in `src/http/handlers/mod.rs`, next to the skeleton's `welcome` module: -->
`src/http/handlers/mod.rs`で、スケルトンの`welcome`モジュールと並べて各モジュールを宣言します。

```rust
pub mod users;
pub mod welcome;
```

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file, such as `src/routes/web.rs`: -->
ハンドラを記述したら、`src/routes/web.rs`などのルートファイルでルートをそのハンドラに関連付けます。

```rust
use laravel::prelude::*;

use crate::http::handlers::users;

pub fn routes(route: &mut Router) {
    route.get("/users", users::index);
    route.get("/users/{user}", users::show);
    route.post("/users", users::store);
}
```

<!-- When a request matches a route's URI, Laravel builds the handler's arguments from the request and calls the handler. [Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers), so you link to a route by naming its handler: `laravel::url::route(users::show, &user)` returns the user's URL, such as `http://example.com/users/1`. -->
リクエストがルートのURIに一致すると、Laravelはリクエストからハンドラの引数を構築し、ハンドラを呼び出します。[Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)ため、ルートへのリンクはハンドラを指定して作成します。`laravel::url::route(users::show, &user)`は、`http://example.com/users/1`などのユーザーのURLを返します。

<!-- To run [middleware](middleware.md) before a handler, such as `Authenticate` to keep guests out, attach it to the handler's route: -->
ゲストのアクセスを防ぐための`Authenticate`など、ハンドラの前に[middleware](middleware.md)を実行するには、ハンドラのルートに追加します。

```rust
use laravel::auth::Authenticate;

route.get("/users/{user}", users::show).middleware(Authenticate);
```

<!-- A module with handlers named `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy` is a resource. `resource!(users)` registers a route for each of them, as [Resource routes](routing.md#resource-routes) describes. -->
`index`、`create`、`store`、`show`、`edit`、`update`、`destroy`という名前のハンドラーを持つモジュールはリソースです。`resource!(users)`は、[Resource routes](routing.md#resource-routes)で説明されているとおり、それぞれのルートを登録します。

<a name="handler-arguments"></a>
<!-- ## Handler arguments -->
## Handler arguments

<!-- A handler may take any number of arguments. Each one is an extractor, which Laravel builds from the request before it calls your handler. When it can't build one, it responds without calling the handler, such as with a `404` for a missing user or a redirect back to a form with invalid input. These are the arguments handlers take most often: -->
ハンドラーは任意の数の引数を取ることができます。各引数はエクストラクターであり、Laravelはハンドラーを呼び出す前にリクエストから構築します。構築できない場合は、ハンドラーを呼び出さずに応答します。たとえば、ユーザーが見つからない場合は`404`を返し、入力が無効な場合はフォームにリダイレクトして戻します。ハンドラーが最もよく取る引数は次のとおりです。

<!--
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
-->
| 引数 | 説明 |
| --- | --- |
| `User` などのモデル | そのモデルにちなんで名付けられた [route parameter](models.md#route-model-binding) が見つけるモデル。 |
| `Authenticated<User>` | [logged-in user](authentication.md#retrieving-the-logged-in-user)。ゲストをログインページにリダイレクトします。 |
| `Auth<User>` | ユーザーのログインとログアウト、およびゲストも閲覧するページで使用する [authentication](authentication.md) 状態。 |
| `Valid<T>` | [validated](validation.md)を`T`に入力します。 |
| `Request` | 入力と[session](session.md)を含む[request](requests.md)。 |
| `Json<T>` | `T` にデシリアライズされた JSON ボディ。`T` に適合しない入力には、フィールド名を示す `422` が返されます。 |
| `Session` | `web` グループ内のルートにおける、リクエストの [session](session.md)。 |
| `Params<T>` | [route parameters](routing.md#route-parameters)です。 |
| `Inject<T>` | コンテナから取得した [service](container.md)。 |
| `Section<T>` | 独自の [config section](configuration.md#your-own-config-sections)。 |
| `Inertia` | リクエストの[Inertia](inertia.md)。`inertia::render`以外のページオプションに使用します。 |

<!-- `Valid<T>`, `Request`, and `Json<T>` read the request body, so a handler may take only one of them, and it must be the last argument. This handler takes the logged-in user first and the validated form last: -->
`Valid<T>`、`Request`、`Json<T>` はリクエストボディを読み取るため、ハンドラーが受け取れるのはそのうち1つだけで、最後の引数にする必要があります。このハンドラーは、最初にログイン中のユーザーを、最後にバリデーション済みのフォームを受け取ります。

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

<!-- Any Axum extractor works too, but prefer the arguments above to Axum's `Query` and `Form`. Those reject bad input with a plain-text response that skips your [error handler](errors.md). To read query or form input, take `Valid<T>`, or take `Request` and call `request.parse()` or `request.get(..)`. A form then gets its errors back after a redirect, and a JSON client gets them as JSON. -->
Axum のどのエクストラクターも使えますが、Axum の `Query` と `Form` よりも上記の引数を優先してください。これらは不正な入力を拒否するとき、[error handler](errors.md) を経由せずにプレーンテキストのレスポンスを返します。クエリやフォームの入力を読み取るには、`Valid<T>` を受け取るか、`Request` を受け取って `request.parse()` または `request.get(..)` を呼び出します。そうすると、フォームにはリダイレクト後にエラーが返され、JSON クライアントには JSON としてエラーが返されます。

<a name="when-a-function-cant-handle-requests"></a>
<!-- ### When a function can't handle requests -->
### When a function can't handle requests

<!-- When a function can't handle requests, its route fails to compile with "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, before another argument. To find the argument that's wrong, add `#[debug_handler]` to the handler: -->
関数がリクエストを処理できない場合、そのルートは「this function can't handle requests」というエラーでコンパイルに失敗します。よくある原因は、`Request` などのボディを読み取る引数が、別の引数より前にあることです。問題のある引数を見つけるには、ハンドラーに `#[debug_handler]` を追加します。

```rust
use laravel::prelude::*;
use laravel::routing::debug_handler;

#[debug_handler]
pub async fn update(request: Request, session: Session) -> Redirect {
    // Save the form, then redirect...
    todo!()
}
```

<!-- The compiler then points at `Request` and says it can't come before the last argument. Move `request` after `session` to fix it. You may leave `#[debug_handler]` on, because its checks run only at compile time. -->
するとコンパイラーは `Request` を指し示し、最後の引数より前には置けないと報告します。修正するには、`request` を `session` の後に移動してください。`#[debug_handler]` のチェックはコンパイル時にのみ実行されるため、付けたままにしておいてもかまいません。
