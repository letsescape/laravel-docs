<!-- # Routing -->
# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#records-in-route-parameters)
- [Linking to routes](#routes-are-identified-by-their-handlers)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Domain routing](#domain-routing)
    - [Head metadata](#head-metadata)
- [Resource routes](#resource-routes)
    - [Register only some actions](#partial-resources)
    - [Nest a resource in its parent's module](#nested-resources)
    - [Mark a resource as single](#single-resources)
    - [Add middleware to some actions](#resource-middleware)
- [Fallback routes](#fallback-routes)
- [Form method spoofing](#form-method-spoofing)
- [Accessing the current route](#accessing-the-current-route)
- [CORS](#cors)
- [The health route](#the-health-route)

<a name="basic-routing"></a>
<!-- ## Basic routing -->
## Basic routing

<!-- Every request your application answers starts with a route, which pairs a method and URI with the code that handles it. The most basic route accepts a URI and a closure: -->
アプリケーションが応答するすべてのリクエストは、メソッドとURIを処理コードに結び付けるルートから始まります。最も基本的なルートはURIとクロージャーを受け取ります。

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/greeting", async || "Hello World");
}
```

<!-- Most routes point at a [handler](handlers.md) in `src/http/handlers` instead. A handler's arguments are extractors, such as the [request](requests.md), a [service](container.md), or [route parameters](#route-parameters), and its return value is a [response](responses.md): -->
多くのルートは`src/http/handlers`にある[handler](handlers.md)を指定します。ハンドラーの引数は[request](requests.md)、[service](container.md)、[route parameters](#route-parameters)などのエクストラクターで、戻り値は[response](responses.md)です。

```rust
use crate::http::handlers::users;

pub fn routes(route: &mut Router) {
    route.get("/users", users::index);
    route.get("/users/{user}", users::show);
    route.post("/users", users::store);
}
```

<a name="the-default-route-files"></a>
<!-- ### The default route files -->
### The default route files

<!-- A route file is a function that receives a `Router`. The application skeleton keeps its route files in `src/routes` and registers them in `src/app.rs`: -->
ルートファイルは`Router`を受け取る関数です。アプリケーションのスケルトンでは、ルートファイルを`src/routes`に置き、`src/app.rs`で登録します。

```rust
Application::configure()
    .with_routing(|routing, _| {
        routing
            .web(routes::web::routes)
            .api(routes::api::routes);
    })
```

<!-- For most applications, you'll start by defining routes in `src/routes/web.rs`. Routes registered with `web` run the `web` [middleware group](middleware.md#middleware-groups), which provides sessions, encrypted cookies, and [CSRF protection](csrf.md). -->
多くのアプリケーションでは、まず`src/routes/web.rs`でルートを定義します。`web`で登録したルートは`web` [middleware group](middleware.md#middleware-groups)を実行し、セッション、暗号化されたCookie、[CSRF protection](csrf.md)を利用できます。

<!-- If your application also offers an API, such as one that a mobile app calls, define those routes in `src/routes/api.rs`. Routes registered with `api` are stateless and run the `api` middleware group. Laravel prefixes their URIs with `/api`, so a route for `/users` responds to `/api/users`. You may change the prefix with `api_prefix`: -->
モバイルアプリが呼び出すAPIなど、アプリケーションがAPIも提供する場合は、そのルートを`src/routes/api.rs`に定義します。`api`で登録したルートはステートレスで、`api`ミドルウェアグループを実行します。LaravelはURIに`/api`を付けるため、`/users`のルートは`/api/users`に応答します。プレフィックスは`api_prefix`で変更できます。

```rust
routing.api(routes::api::routes).api_prefix("/api/v1");
```

<!-- To register a route file that runs neither group, use `routes`. You may call `web`, `api`, and `routes` more than once, to split your routes across several files. -->
どちらのグループも実行しないルートファイルを登録するには`routes`を使います。`web`、`api`、`routes`を複数回呼び出すと、複数のファイルにルートを分割できます。

<!-- The closure's second argument is your application's configuration, so you may register some routes only in some environments: -->
クロージャーの第2引数はアプリケーションの設定なので、特定の環境でのみ一部のルートを登録できます。

```rust
.with_routing(|routing, config| {
    routing.web(routes::web::routes);

    if config.app.debug {
        routing.web(routes::debug::routes);
    }
})
```

<a name="available-router-methods"></a>
<!-- ### Available router methods -->
### Available router methods

<!-- The router has a method for each HTTP verb: -->
ルーターには各HTTPメソッドに対応するメソッドがあります。

```rust
route.get(uri, handler);
route.post(uri, handler);
route.put(uri, handler);
route.patch(uri, handler);
route.delete(uri, handler);
route.options(uri, handler);
```

<!-- A `GET` route also responds to `HEAD`. To respond to several methods, use `on`. To respond to every method, use `any`: -->
`GET`ルートは`HEAD`にも応答します。複数のメソッドに応答するには`on`を、すべてのメソッドに応答するには`any`を使います。

```rust
use laravel::http::Method;

route.on(&[Method::GET, Method::POST], "/search", search::show);
route.any("/webhooks/stripe", webhooks::stripe);
```

<a name="redirect-routes"></a>
<!-- ### Redirect routes -->
### Redirect routes

<!-- A route that only redirects to another URI doesn't need a handler. Use `redirect` for a `302`, or `permanent_redirect` for a `301`: -->
別のURIにリダイレクトするだけのルートにはハンドラーが不要です。`302`には`redirect`を、`301`には`permanent_redirect`を使います。

```rust
route.redirect("/here", "/there");
route.permanent_redirect("/here", "/there");
```

<!-- The destination may use the route's parameters, so an old URL can keep working after you rename it: -->
転送先ではルートのパラメーターを使えるため、URLを改名した後も以前のURLを機能させられます。

```rust
route.permanent_redirect("/posts/{post}", "/articles/{post}");
route.permanent_redirect("/blog/{*slug}", "https://blog.example.com/{*slug}");
```

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- A route that only renders a [view](views.md) or an [Inertia](inertia.md) page doesn't need a handler. Use `view` with the view's name, or `inertia` with the page component: -->
[view](views.md)または[Inertia](inertia.md)ページをレンダリングするだけのルートにハンドラーは不要です。ビュー名を`view`に、またはページコンポーネントを`inertia`に渡してください。

```rust
route.view("/about", "about");
route.inertia("/pricing", "Pricing");
```

<!-- The view receives only the data [shared with every view](views.md#sharing-data-with-all-views), and the page only your [shared props](inertia.md#shared-data). For more data, write a handler. These routes and redirect routes have no handler to [link to](#routes-are-identified-by-their-handlers), so link to them by their URI. -->
ビューに渡されるのは全ビューの共有データ（[shared with every view](views.md#sharing-data-with-all-views)）だけで、ページには[shared props](inertia.md#shared-data)だけが渡ります。追加データが必要ならハンドラーを書いてください。これらのルートとリダイレクトルートにはリンク先に指定するハンドラー（[link to](#routes-are-identified-by-their-handlers)）がないため、URIでリンクしてください。

<a name="listing-your-routes"></a>
<!-- ### Listing your routes -->
### Listing your routes

<!-- The `route:list` [console command](console.md) gives you an overview of every route your application defines: -->
`route:list` [console command](console.md)で、アプリケーションに定義したすべてのルートを一覧できます。

```shell
cargo run -- route:list
```

<!-- Add `-v` to see each route's middleware, `--json` for machine-readable output, and `--path=admin` or `--handler=users` to filter the list. -->
各ルートのミドルウェアを表示するには`-v`を、機械可読な出力を得るには`--json`を追加します。リストを絞り込むには`--path=admin`または`--handler=users`を追加してください。

<a name="checking-your-routes"></a>
<!-- Laravel checks your routes when the application starts. If two routes share a method and URI, or a route is invalid, the application stops and lists every problem: -->
Laravelは起動時にルートを検査します。2つのルートが同じメソッドとURIを使っていたり、無効なルートがあったりすると、アプリケーションは停止し、見つかった問題をすべて表示します。

```text
the application's routes are invalid:
  - `GET /` is registered twice: by app::http::handlers::welcome::show and by app::http::handlers::home::index
```

<!-- Your tests create the application too, so a mistake in your routes fails your tests. -->
テストでもアプリケーションを生成するため、ルートに誤りがあればテストは失敗します。

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the URI, such as a user's ID, define a route parameter in braces: -->
ユーザーIDなど、URIの1つのセグメントを取り出すには、中括弧内にルートパラメーターを定義します。

```rust
route.get("/users/{user}", users::show);
route.get("/posts/{post}/comments/{comment}", comments::show);
```

<!-- Handlers receive parameters with the `Params` extractor, which parses each one into the type you give it, such as `u64` or `String`. Several parameters arrive as a tuple, in the order the URI names them: -->
ハンドラーは`Params`エクストラクターでパラメーターを受け取ります。各値は`u64`や`String`などの指定した型に解析されます。複数のパラメーターはURIに現れる順にタプルとして渡されます。

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<u64>) -> String {
    format!("User {id}")
}

pub async fn show_comment(Params((post, comment)): Params<(u64, u64)>) -> String {
    format!("Comment {comment} on post {post}")
}
```

<!-- If a parameter doesn't parse into its type, such as `/users/taylor` for a `u64`, the request gets a `404` and your handler never runs. -->
`u64`型に`/users/taylor`が渡された場合など、値を指定の型として解析できないと、リクエストには`404`が返り、ハンドラーは実行されません。

> [!NOTE]
> `Params`を使ってください。Axumの`Path`は省略可能なパラメーターを処理できず、`Path`は無効な値に対して`404`ではなくプレーンテキストの`400`を返します。

<!-- A wildcard parameter, written `{*path}`, captures the rest of the URI, including its slashes: -->
`{*path}`と書くワイルドカードパラメーターは、スラッシュを含むURIの残りすべてを取得します。

```rust
route.get("/files/{*path}", files::show);
```

<!-- When several routes match a URI, the most specific one wins, whatever order you register them in. So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. -->
複数のルートが1つのURIに一致した場合、登録順にかかわらず最も具体的なルートが優先されます。`/users/{user}`を先に登録しても、`/users/create`は`/users/create`ルートに到達します。

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the URI: -->
パラメーター名に`?`を付けると、そのセグメントを省略できます。省略可能なパラメーターはURIの末尾に配置してください。

```rust
route.get("/archive/{year?}/{month?}", archive::show);
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. Receive optional parameters in a struct with `Option` fields, and choose defaults in your handler: -->
このルートは`/archive`、`/archive/2026`、`/archive/2026/10`に一致します。省略可能なパラメーターは`Option`フィールドを持つ構造体で受け取り、ハンドラー内でデフォルト値を決めます。

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
pub struct ArchiveParams {
    year: Option<u16>,
    month: Option<u8>,
}

pub async fn show(Params(params): Params<ArchiveParams>) -> String {
    match params.year {
        Some(year) => format!("Archive for {year}, month {:?}", params.month),
        None => "All archives".to_owned(),
    }
}
```

<!-- Tuples work too, with an `Option` for each optional parameter, so `Params<(u16, Option<u8>)>` fits `/archive/{year}/{month?}`. -->
タプルも使用できます。省略可能なパラメーターごとに`Option`を使うため、`/archive/{year}/{month?}`には`Params<(u16, Option<u8>)>`が適合します。

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter that doesn't parse into its type is a `404`, so the type you choose is also the parameter's constraint. To accept only a fixed set of values, such as the categories of a store, receive the parameter as an enum: -->
指定した型に解析できないパラメーターには`404`が返るため、選んだ型がそのままパラメーターの制約になります。店舗のカテゴリーなど、決まった値だけを受け付ける場合は、列挙型で受け取ります。

```rust
use laravel::prelude::*;

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Category {
    Movies,
    Songs,
    Paintings,
}

pub async fn show(Params(category): Params<Category>) -> &'static str {
    match category {
        Category::Movies => "Movies",
        Category::Songs => "Songs",
        Category::Paintings => "Paintings",
    }
}
```

<!-- With this handler on `/categories/{category}`, `/categories/songs` reaches it and `/categories/podcasts` is a `404`. -->
このハンドラーを`/categories/{category}`に登録すると、`/categories/songs`はハンドラーに到達し、`/categories/podcasts`には`404`が返ります。

<a name="records-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a model's key, such as the post's ID in `/posts/{post}`, take the [model](models.md#route-model-binding) as a handler argument. Laravel finds the post before your handler runs, and responds with a `404` when there's none: -->
`/posts/{post}`の投稿IDのようにパラメーターがモデルのキーを含む場合は、ハンドラーの引数に[model](models.md#route-model-binding)を指定します。Laravelはハンドラーを実行する前に投稿を取得し、見つからなければ`404`を返します。

```rust
use crate::models::Post;

pub async fn show(post: Post) -> String {
    post.title
}
```

<!-- To find the post by another field, name it after a colon, as in `/blog/{post:slug}`. See [Customizing the key](models.md#customizing-the-key). -->
別のフィールドで投稿を探すには、`/blog/{post:slug}`のようにコロンの後にフィールド名を書きます。[Customizing the key](models.md#customizing-the-key)を参照してください。

<!-- To find a model outside a handler's arguments, such as in middleware, call `request.model` with the parameter's name: -->
ミドルウェア内など、ハンドラーの引数以外でモデルを取得するには、パラメーター名を渡して`request.model`を呼び出します。

```rust
let post: Post = request.model("post").await?;
```

<a name="routes-are-identified-by-their-handlers"></a>
<!-- ## Linking to routes -->
## Linking to routes

<!-- Routes don't have names. Instead, you link to a route by its handler, the function you registered it with. In a handler or middleware, pass the handler and its parameters to `url::route` or `Redirect::route`: -->
ルートに名前はありません。登録時に指定した関数、つまりハンドラーを使ってルートにリンクします。ハンドラーやミドルウェアの中では、`url::route`または`Redirect::route`にハンドラーとそのパラメーターを渡します。

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // http://localhost/users/1

let redirect = Redirect::route(users::show, 1);
```

<!-- When a route's URI changes, every link follows. When you rename or remove its handler, every link to it fails to compile. Templates name the handler's path as `route:list` prints it, such as `{{ route("users::show", user) }}`. See [URL generation](urls.md). -->
ルートのURIが変わると、すべてのリンクが新しいURIを指します。ハンドラーを改名または削除すると、それを参照するすべてのリンクがコンパイルエラーになります。テンプレートでは、`{{ route("users::show", user) }}`のように`route:list`の出力と同じ表記でハンドラーパスを指定します。[URL generation](urls.md)を参照してください。

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Route groups let many routes share attributes, such as a prefix or middleware, without repeating them on each route. Groups nest. A nested group adds its prefix to its parent's, and its routes run both groups' middleware. -->
ルートグループを使うと、プレフィックスやミドルウェアなどの属性を各ルートに繰り返し書かずに共有できます。グループは入れ子にできます。内側のグループのプレフィックスは親のプレフィックスに追加され、内側のルートは両グループのミドルウェアを実行します。

<a name="prefixes"></a>
<!-- ### Prefixes -->
### Prefixes

<!-- The `prefix` method adds a URI prefix to each route in the group. For example, you may want every admin route to start with `/admin`: -->
`prefix`メソッドはグループ内の各ルートにURIプレフィックスを付けます。たとえばすべての管理ルートを`/admin`で始めることができます。

```rust
route.prefix("/admin").group(|route| {
    route.get("/users", admin::users::index); // Matches "/admin/users"...
});
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To assign [middleware](middleware.md) to every route in a group, call `middleware` before `group`. You may combine it with other attributes: -->
グループのすべてのルートに[middleware](middleware.md)を適用するには、`group`の前で`middleware`を呼び出します。ほかの属性とも組み合わせられます。

```rust
use laravel::auth::Authenticate;

route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/reports", admin::reports);
});
```

<!-- You may assign middleware to a single route, too: -->
個々のルートにもミドルウェアを指定できます。

```rust
route.get("/profile", profile::show).middleware(Authenticate);
```

<!-- To keep a middleware from running on a group's routes, even one from the `web` or `api` group, call `without_middleware` before `group`, as [Excluding middleware](middleware.md#excluding-middleware) describes. -->
グループのルートから特定のミドルウェアを除外するには、[Excluding middleware](middleware.md#excluding-middleware)の説明に従い、`group`の前に`without_middleware`を呼び出します。`web`や`api`グループのミドルウェアも除外できます。

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application: -->
`domain`を使うとグループを特定のホストに限定できます。マルチテナントアプリケーションの顧客アカウントなど、ホストの一部をドメインのパラメーターとして取得できます。

```rust
route.domain("admin.example.com").group(|route| {
    route.get("/dashboard", admin::dashboard);
});

route.domain("{account}.example.com").group(|route| {
    route.get("/users/{user}", users::show);
});
```

<!-- The second group matches `acme.example.com/users/42`. Domain parameters come before path parameters, so the handler takes `Params<(String, u64)>`, or a struct with fields `account: String` and `user: u64`. -->
2つ目のグループは`acme.example.com/users/42`に一致します。ドメインパラメーターはパスパラメーターより先に渡されるため、ハンドラーは`Params<(String, u64)>`、または`account: String`と`user: u64`をフィールドに持つ構造体を受け取ります。

<!-- Routes with a domain take precedence over routes without one. Among routes with a domain, the first one registered wins, so register specific hosts before patterns such as `{account}.example.com`. -->
ドメイン指定のあるルートは、指定のないルートより優先されます。ドメイン指定のあるルート同士では先に登録したものが優先されるため、`{account}.example.com`のようなパターンより先に個別のホストを登録してください。

> [!WARNING]
> ドメインルーティングは[trusted hosts](middleware.md#trusting-hosts)を変更しません。`APP_URL`とそのサブドメイン以外で配信する場合は、そのドメインも信頼するよう設定してください。

<!-- See [URL generation](urls.md#domain-parameters) for linking to domain routes. -->
ドメインルートへのリンクについては[URL generation](urls.md#domain-parameters)を参照してください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `with_head` gives a route or a group its [head metadata](head.md), such as its title: -->
`with_head`で、タイトルなどルートやグループの[head metadata](head.md)を設定できます。

```rust
use laravel::head::{Head, Robots};

route.get("/", welcome::show).with_head(Head::new().title("Welcome"));

route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
    route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
});
```

<!-- A route's metadata wins over its groups', and a handler's `head::merge` wins over both. -->
ルートのメタデータはグループのメタデータより優先され、ハンドラーの`head::merge`はその両方より優先されます。

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Many models in an application, such as a `Photo`, need the same routes: one to list them, others to create, show, update, and delete one. Instead of registering each route, write a module of [handlers](handlers.md) named after those actions, and register the module with `resource!`: -->
`Photo`など、多くのモデルに共通して一覧、作成、詳細、更新、削除のルートが必要です。個別に登録する代わりに、各アクションの名を持つ[handlers](handlers.md)をモジュールに定義し、`resource!`で登録します。

```rust
use laravel::routing::resource;

use crate::http::handlers::photos;

pub fn routes(route: &mut Router) {
    resource!(photos);
}
```

<!-- Each public function in `photos` that has an action's name gets that action's route: -->
`photos`内の公開関数には、アクション名と一致すれば対応するルートが割り当てられます。

<!-- | Method | URI | Handler | | --- | --- | --- | | `GET` | `/photos` | `photos::index` | | `GET` | `/photos/create` | `photos::create` | | `POST` | `/photos` | `photos::store` | | `GET` | `/photos/{photo}` | `photos::show` | | `GET` | `/photos/{photo}/edit` | `photos::edit` | | `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` | | `DELETE` | `/photos/{photo}` | `photos::destroy` | -->
| メソッド | URI | ハンドラー |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |

<!-- A module without `create` or `edit`, such as an API module, gets only the other routes. `resource!` ignores the module's other functions, so register one such as `publish` yourself with `route.post(..)`. The routes are ordinary routes, so handlers take `Params<u64>` for the photo, and `url::route(photos::show, photo.id)` links to them. -->
APIモジュールのように`create`や`edit`がないモジュールには、残りのルートだけが登録されます。`resource!`はそれ以外の関数を無視するので、`publish`などの関数は`route.post(..)`で個別に登録してください。通常のルートなので、ハンドラーは写真用に`Params<u64>`を受け取り、`url::route(photos::show, photo.id)`でリンクできます。

<!-- `resource!` registers the routes on the variable named `route`, so call it where the router has that name, as it does in route files and group closures. -->
`resource!`は`route`という名前の変数にルートを登録します。ルートファイルやグループクロージャーなど、ルーター変数がその名前を持つ場所で呼び出してください。

<!-- The resource's name comes from the module's name, with underscores written as dashes, so `blog_posts` routes `/blog-posts/{blog_post}`. The parameter is the singular of the name, so `photos` has `{photo}` and `categories` has `{category}`. To choose another parameter, call `parameters`: -->
リソース名にはモジュール名のアンダースコアをハイフンに置き換えたものを使うため、`blog_posts`のルートは`/blog-posts/{blog_post}`になります。パラメーター名は単数形なので、`photos`には`{photo}`、`categories`には`{category}`が使われます。別のパラメーターを使うには`parameters`を呼び出してください。

```rust
resource!(users).parameters([("users", "admin_user")]); // /users/{admin_user}
```

<a name="partial-resources"></a>
<!-- ### Register only some actions -->
### Register only some actions

<!-- To register some of a module's actions, list them like a `use` declaration. To leave a few out, call `except`: -->
モジュールのアクションを一部だけ登録するには、`use`宣言のように列挙してください。一部を除外するには`except`を呼び出します。

```rust
use laravel::routing::{Action, resource};

resource!(invoices::{index, show});
resource!(photos).except([Action::Create, Action::Edit]);
```

<a name="nested-resources"></a>
<!-- ### Nest a resource in its parent's module -->
### Nest a resource in its parent's module

<!-- A resource that belongs to another one, such as a photo's comments, lives in its parent's module, in `src/http/handlers/photos/comments.rs`. Its URIs start with the parent's URI: -->
写真のコメントなど、別のリソースに属するリソースは親モジュール内の`src/http/handlers/photos/comments.rs`に置きます。URIは親のURIで始まります。

```rust
resource!(photos::comments);
// GET /photos/{photo}/comments, GET /photos/{photo}/comments/{comment}, ...
```

<!-- Handlers receive both parameters, as `Params<(u64, u64)>`. If a comment's ID is enough to find the comment, call `shallow`. The routes for one comment then leave out the photo, while listing, creating, and storing keep it: -->
ハンドラーは両方のパラメーターを`Params<(u64, u64)>`で受け取ります。コメントIDだけで取得できる場合は`shallow`を呼び出してください。個別のコメントのルートでは写真を省略し、一覧、作成フォーム、保存のルートでは写真を残します。

```rust
resource!(photos::comments).shallow();
// GET /photos/{photo}/comments, POST /photos/{photo}/comments,
// GET /comments/{comment}, DELETE /comments/{comment}
```

<!-- Each module after `handlers` adds a level of nesting, so `resource!(admin::users)` routes `/admin/{admin}/users`. If a folder such as `admin` only groups handlers, import the module inside it, and add the prefix with a group: -->
`handlers`の後のモジュールごとにネストが1段深くなるので、`resource!(admin::users)`は`/admin/{admin}/users`を登録します。`admin`のようにハンドラーをまとめるだけのフォルダーでは、中のモジュールをインポートし、グループでプレフィックスを追加してください。

```rust
use crate::http::handlers::admin::users;

route.prefix("/admin").group(|route| {
    resource!(users); // /admin/users, /admin/users/{user}, ...
});
```

<a name="single-resources"></a>
<!-- ### Mark a resource as single -->
### Mark a resource as single

<!-- Some resources exist only once, such as the logged-in user's profile, so their URIs don't name one. Call `single` on them. A single resource takes every action except `index`: -->
ログイン中のユーザーのプロフィールなど、1つしか存在しないリソースは、URIで個体を指定しません。このようなリソースでは`single`を呼び出します。単一のリソースは`index`以外のすべてのアクションを利用できます。

```rust
resource!(profile).single();
// GET /profile, GET /profile/edit, PUT and PATCH /profile
```

<a name="resource-middleware"></a>
<!-- ### Add middleware to some actions -->
### Add middleware to some actions

<!-- `resource!` returns the resource's routes. Add [middleware](middleware.md) to all of them with `middleware`, or to some actions with `middleware_for`. To opt some actions out of a group's middleware, call `without_middleware_for`: -->
`resource!`はリソースのルートを返します。`middleware`で全ルートに[middleware](middleware.md)を適用するか、`middleware_for`で特定のアクションにだけ適用します。一部のアクションをグループのミドルウェアから除外するには`without_middleware_for`を呼び出します。

```rust
use laravel::auth::{Authenticate, EnsureEmailIsVerified};
use laravel::routing::{Action, resource};

route.middleware(Authenticate).group(|route| {
    resource!(photos)
        .middleware_for([Action::Store, Action::Update, Action::Destroy], EnsureEmailIsVerified)
        .without_middleware_for::<Authenticate>([Action::Index, Action::Show]);
});
```

<a name="fallback-routes"></a>
<!-- ## Fallback routes -->
## Fallback routes

<!-- Without a fallback, a request that matches no route gets a `404` page. The `fallback` method defines a route that handles those requests instead: -->
フォールバックがない場合、どのルートにも一致しないリクエストには`404`ページが返ります。`fallback`メソッドで、これらのリクエストを処理するルートを定義できます。

```rust
route.fallback(pages::not_found);
```

<!-- The application skeleton's fallback, `async || laravel::abort(404)`, renders unknown pages with its Inertia [error page](errors.md#error-pages). A fallback in your web route file runs the `web` middleware group, like the file's other routes. A fallback handles only URIs under its group's prefix, so your API's fallback handles `/api/..` and your web fallback handles everything else. -->
アプリケーションスケルトンのフォールバック`async || laravel::abort(404)`は、未知のページをInertiaの[error page](errors.md#error-pages)で表示します。Webルートファイル内のフォールバックは同じファイルのほかのルートと同様に`web`ミドルウェアグループを実行します。対象はグループのプレフィックス配下のURIに限られるため、APIのフォールバックは`/api/..`を担当し、残りはWebのフォールバックが担当します。

<a name="static-files"></a>
<!-- Before a request reaches your fallback, Laravel serves a matching file from your `public` directory, if there is one. -->
`public`ディレクトリにリクエストと一致するファイルがあれば、Laravelはフォールバックに渡す前にそのファイルを配信します。

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses its value as the request method, and the form still needs its [CSRF token](csrf.md): -->
HTMLフォームから送信できるのは`GET`と`POST`リクエストだけです。フォームから`PUT`、`PATCH`、`DELETE`ルートを呼び出すには、非表示の`_method`フィールドを追加します。Laravelはその値をリクエストメソッドとして使います。この場合もフォームには[CSRF token](csrf.md)が必要です。

```html
<form action="/posts/1" method="POST">
    <input type="hidden" name="_method" value="DELETE">
    {{ csrf_field() }}
</form>
```

<!-- In a form that uploads files, put `_method` before your file inputs. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`. -->
ファイルアップロード用フォームでは、ファイル入力項目より前に`_method`を置いてください。[Inertia](inertia.md)などのJavaScriptクライアントは実際の`PUT`、`PATCH`、`DELETE`リクエストを送れるため、`_method`は不要です。

<a name="accessing-the-current-route"></a>
<!-- ## Accessing the current route -->
## Accessing the current route

<!-- Sometimes code other than the handler needs to know which route matched, such as [middleware](middleware.md) that only applies to some pages. To read a domain or path parameter from the request, call `request.route("user")`, which returns `None` when the parameter is absent. To parse a parameter as `Params` does, use `request.route_as::<u64>("user")?`. -->
一部のページだけに適用する[middleware](middleware.md)など、ハンドラー以外のコードでも一致したルートを知りたい場合があります。リクエストのドメインまたはパスのパラメーターを読むには`request.route("user")`を呼び出します。値がなければ`None`が返ります。`Params`と同じように値を解析するには`request.route_as::<u64>("user")?`を使います。

<!-- The `current_route` method returns the route that matched the request, and `route_is` tells you whether a given handler handles it: -->
`current_route`メソッドはリクエストに一致したルートを返し、`route_is`は指定したハンドラーがそのリクエストを処理するかどうかを示します。

```rust
if let Some(route) = request.current_route() {
    route.uri();     // "/users/{user}"
    route.handler(); // "app::http::handlers::users::show"
}

if request.route_is(users::show) {
    // ...
}
```

<!-- Global middleware run before routing, so `current_route()` returns `None` there. Route middleware and handlers see the matched route. -->
グローバルミドルウェアはルーティングの前に実行されるため、そこでは`current_route()`が`None`を返します。ルートミドルウェアとハンドラーからは一致したルートを参照できます。

<a name="cors"></a>
<!-- ## CORS -->
## CORS

<!-- When JavaScript on another domain calls your application, such as a single-page app calling your API, browsers first ask whether you allow it. Laravel answers these cross-origin resource sharing (CORS) requests for you, using the `cors` section of your [configuration](configuration.md). By default, any origin may call routes under `api/*`, and no other routes. -->
別のドメインのJavaScriptがアプリケーションを呼び出すとき、たとえばシングルページアプリがAPIを呼ぶとき、ブラウザはまず呼び出しが許可されているかを確認します。Laravelは[configuration](configuration.md)の`cors`セクションに従い、こうしたオリジン間リソース共有（CORS）のリクエストに応答します。デフォルトでは、すべてのオリジンから`api/*`配下のルートだけを呼び出せます。

<!-- To change who may call your application, edit the `cors` section in the skeleton's `src/config/cors.rs` [config file](configuration.md#config-files). This version adds a `webhooks/*` path, allows only `https://app.example.com`, and lets requests carry cookies. The other fields keep the skeleton's values: -->
アプリケーションを呼び出せるオリジンを変更するには、スケルトンの`src/config/cors.rs`の[config file](configuration.md#config-files)にある`cors`セクションを編集します。この例では`webhooks/*`パスを追加し、`https://app.example.com`だけを許可して、リクエストでCookieを送信できるようにします。ほかのフィールドはスケルトンの設定のままです。

```rust
// src/config/cors.rs
use laravel::config;
use laravel::config::cors::{Allowed, Cors};
use laravel::time::ToSpan;

#[config::section]
fn cors() -> Cors {
    Cors {
        paths: vec!["api/*".to_owned(), "webhooks/*".to_owned()],
        methods: Allowed::Any,
        origins: Allowed::only(["https://app.example.com"]),
        origin_patterns: Vec::new(),
        headers: Allowed::Any,
        exposed_headers: Vec::new(),
        max_age: Some(0.seconds().into()),
        credentials: true,
    }
}
```

<!-- | Field | What it allows | Default | | --- | --- | --- | | `paths` | The paths that answer cross-origin requests, where `*` is a wildcard | `api/*` | | `origins` | The origins that may call your application, where `*` is a wildcard: `https://*.example.com` | any | | `origin_patterns` | Regular expressions for other origins: `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | none | | `methods` | The methods they may use | any | | `headers` | The request headers they may send | any | | `exposed_headers` | The response headers their JavaScript may read | none | | `max_age` | How long browsers may cache a preflight's answer | none | | `credentials` | Whether requests may carry cookies | `false` | -->
| フィールド | 許可する内容 | デフォルト |
| --- | --- | --- |
| `paths` | オリジン間リクエストに応答するパス。`*`はワイルドカード | `api/*` |
| `origins` | アプリケーションを呼び出せるオリジン。`*`はワイルドカード。例：`https://*.example.com` | すべて |
| `origin_patterns` | ほかのオリジンを指定する正規表現。例：`OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | なし |
| `methods` | 使用できるメソッド | すべて |
| `headers` | 送信できるリクエストヘッダー | すべて |
| `exposed_headers` | JavaScriptから読み取れるレスポンスヘッダー | なし |
| `max_age` | ブラウザがプリフライトの応答をキャッシュできる期間 | なし |
| `credentials` | リクエストでCookieを送信できるかどうか | `false` |

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- The application skeleton answers health checks from load balancers and uptime monitors at `/up`, set in `src/app.rs`: -->
アプリケーションのスケルトンは、`src/app.rs`で設定した`/up`でロードバランサーや稼働監視サービスからのヘルスチェックに応答します。

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

<!-- It responds with a `200` once your application has booted, and a `503` if it couldn't, such as when a provider's `boot` failed. It runs before any middleware, so probes by IP address work. -->
アプリケーションが起動すると`200`を返し、プロバイダーの`boot`の失敗などで起動できなければ`503`を返します。すべてのミドルウェアより前に実行されるため、IPアドレスによる疎通確認も機能します。

<!-- The health route doesn't check your database. Laravel builds services on first use, so a database that's down fails the requests that need it, not the health check. If your application shouldn't serve requests without its database, query it while booting. A failed query stops the application from starting: -->
ヘルスチェック用のルートはデータベースを確認しません。Laravelはサービスを初回使用時に構築するので、データベースが停止すると、それを必要とするリクエストは失敗しますが、ヘルスチェックには影響しません。データベースなしでアプリケーションがリクエストを処理すべきでない場合は、起動時にデータベースに問い合わせてください。クエリが失敗するとアプリケーションは起動しません。

```rust
use laravel::db;

Application::configure()
    .booted(async |_| {
        db::query!("SELECT 1").statement().await?;

        Ok(())
    })
```
