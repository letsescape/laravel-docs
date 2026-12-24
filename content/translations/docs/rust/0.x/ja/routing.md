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

<!-- When someone visits a page in your application or submits a form, Laravel looks at the request's method and URI (`GET /greeting`, for example) and finds the route that matches it. The route tells Laravel which code should handle the request. The simplest route pairs a URI with a closure that returns the response: -->
ユーザーがアプリケーションのページにアクセスしたりフォームを送信したりすると、LaravelはリクエストのメソッドとURI（たとえば`GET /greeting`）を確認し、それに一致するルートを見つけます。ルートは、どのコードでリクエストを処理するかをLaravelに伝えます。最もシンプルなルートは、URIとレスポンスを返すクロージャを組み合わせたものです:

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/greeting", async || "Hello World");
}
```

<!-- A closure may also ask for what it needs through its arguments, and Laravel provides them when the request comes in. For example, a closure that takes a `User` receives the user whose ID is in the URI, so a request to `/users/1` returns the name of user 1. If no user has that ID, Laravel responds with a `404` page instead: -->
クロージャーが必要とする値を引数に指定すれば、リクエスト時にLaravelが値を渡します。たとえば`User`を受け取るクロージャーにはURIのIDに一致するユーザーが渡されるため、`/users/1`へのリクエストはユーザー1の名前を返します。そのIDを持つユーザーがいなければ、Laravelは`404`ページを返します。

```rust
use crate::models::User;

pub fn routes(route: &mut Router) {
    route.get("/users/{user}", async |user: User| user.name);
}
```

<!-- Closures are handy for a quick page, but as your application grows, a route file full of them gets hard to read, since every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: an async function in its own module under `src/http/handlers`. The route file stays a short list of URIs, and each handler holds the code for one page. A handler's arguments are extractors, such as the [request](requests.md), a [service](container.md), or [route parameters](#route-parameters), and it returns a [response](responses.md): -->
簡単なページにはクロージャーが便利ですが、アプリケーションが大きくなるとすべてのページのロジックがルートファイルに集まり、読みづらくなります。そこで、多くのルートでは`src/http/handlers`配下の専用モジュールに定義した非同期関数、すなわち[handler](handlers.md)を指定します。ルートファイルには短いURI一覧だけが残り、各ハンドラーには1ページ分のコードが収まります。ハンドラーの引数は[request](requests.md)、[service](container.md)、[route parameters](#route-parameters)などのエクストラクターで、戻り値は[response](responses.md)です。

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

<!-- A route file is a function that receives a `Router`. Your application keeps its route files in `src/routes` and registers them in `src/app.rs`: -->
ルートファイルは`Router`を受け取る関数です。アプリケーションはルートファイルを`src/routes`に置き、`src/app.rs`で登録します。

```rust
Application::configure()
    .with_routing(|routing, _| {
        routing
            .web(routes::web::routes)
            .api(routes::api::routes);
    })
```

<!-- For most applications, you'll start by defining routes in `src/routes/web.rs`. Routes registered with `web` run within the `web` [middleware group](middleware.md#middleware-groups), which provides sessions, encrypted cookies, and [CSRF protection](csrf.md). -->
多くのアプリケーションでは、まず`src/routes/web.rs`でルートを定義します。`web`で登録したルートは`web` [middleware group](middleware.md#middleware-groups)内で実行され、セッション、暗号化されたCookie、[CSRF protection](csrf.md)を利用できます。

<!-- If other applications, scripts, or services will call your application's API, define those routes in `src/routes/api.rs`. Routes in the `api` middleware group are stateless by default. You may [authenticate API requests](api-authentication.md) with personal access tokens or let your own frontend use its session cookie. -->
他のアプリケーション、スクリプト、またはサービスがアプリケーションの API を呼び出す場合は、それらのルートを `src/routes/api.rs` で定義します。`api` ミドルウェアグループのルートは、デフォルトではステートレスです。パーソナルアクセストークンを使用して API リクエストを認証する（[authenticate API requests](api-authentication.md)）か、独自のフロントエンドでセッション Cookie を使用できます。

<!-- Laravel adds `/api` to the start of every URI in `src/routes/api.rs`, so a `/users` route defined in that file responds to `/api/users`. You may change the prefix with `api_prefix`: -->
Laravel は `src/routes/api.rs` 内のすべての URI の先頭に `/api` を追加するため、そのファイルで定義された `/users` ルートは `/api/users` に応答します。プレフィックスは `api_prefix` で変更できます:

```rust
routing.api(routes::api::routes).api_prefix("/api/v1");
```

<!-- To register a route file that runs neither group, use `routes`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself: -->
どちらのグループも実行しないルートファイルを登録するには、`routes`を使います。セッション、CSRFチェック、プレフィックスは適用されないため、ミドルウェアを自分で選択します。

```rust
// src/app.rs
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .routes(routes::webhooks::routes);
})
```

```rust
// src/routes/webhooks.rs
use laravel::prelude::*;

use crate::http::handlers::webhooks;
use crate::http::middleware::verify_stripe_signature;

pub fn routes(route: &mut Router) {
    route.middleware(verify_stripe_signature).group(|route| {
        route.post("/webhooks/stripe", webhooks::stripe);
    });
}
```

<!-- You may call `web`, `api`, and `routes` more than once, to split your routes across several files. -->
`web`、`api`、`routes`を複数回呼び出すと、ルートを複数のファイルに分割できます。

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

<!-- Redirects are especially handy when you rename part of your site. Say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the same parameters as the old URI: -->
リダイレクトはサイトの一部を改名するときに特に便利です。たとえばブログ記事を`/posts`から`/articles`に移した場合、訪問者や検索エンジンは以前のリンクを持っているため、新しいリンクにリダイレクトします。転送先では元のURIと同じパラメーターを使用できます。

```rust
route.permanent_redirect("/posts/{post}", "/articles/{post}");
route.permanent_redirect("/blog/{*slug}", "https://blog.example.com/{*slug}");
```

<!-- The second redirect uses a wildcard parameter, `{*slug}`, which captures the rest of the path, slashes and all. So `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`, which is handy when you move a whole section of your site to another domain. -->
2つ目のリダイレクトのワイルドカードパラメーター`{*slug}`は、スラッシュを含む残りのパス全体を取得します。`/blog/2026/hello-world`は`https://blog.example.com/2026/hello-world`にリダイレクトされます。サイトのセクションを丸ごと別のドメインに移すときに便利です。

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- Some pages have no logic behind them, such as an about page or a pricing page whose content lives entirely in its template. Writing a handler that only renders the page would add a function with nothing in it, so the route may render a [view](views.md) or an [Inertia](inertia.md) page itself. Use `view` with the view's name, or `inertia` with the name of the page component: -->
紹介ページや、内容をすべてテンプレートに記述した料金ページなど、ロジックのないページもあります。表示するだけのハンドラーを設けると実質的に中身のない関数が増えるため、ルートから直接[view](views.md)または[Inertia](inertia.md)ページをレンダリングできます。ビュー名を`view`に、またはページコンポーネント名を`inertia`に渡してください。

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
laravel route:list
```

<!-- You may also add a few options to the command. `-v` shows each route's middleware, and `--json` prints the list as JSON for scripts and other tools. To see only some of your routes, filter the list by URI with `--path=admin`, or by handler with `--handler=users`. -->
コマンドにはオプションも指定できます。`-v`は各ルートのミドルウェアを表示し、`--json`はスクリプトなどのツール向けに一覧をJSONで出力します。一部のルートだけを表示するには、`--path=admin`でURIを、または`--handler=users`でハンドラーを絞り込んでください。

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the URI (like a user's ID), define a route parameter in braces: -->
URIのセグメント（ユーザーIDなど）を取得するには、波括弧でルートパラメータを定義します:

```rust
route.get("/users/{user}", users::show);
route.get("/posts/{post}/comments/{comment}", comments::show);
```

<!-- Handlers receive parameters with the `Params` extractor, which parses each one into the type you give it (`u64` or `String`, for example). Several parameters arrive as a tuple, in the order the URI names them: -->
ハンドラは`Params`エクストラクタでパラメータを受け取ります。このエクストラクタは、各パラメータを指定された型（たとえば`u64`や`String`）にパースします。複数のパラメータは、URIに記述された順序でタプルとして渡されます:

```rust
use laravel::prelude::*;

pub async fn show(Params(id): Params<u64>) -> String {
    format!("User {id}")
}

pub async fn show_comment(Params((post, comment)): Params<(u64, u64)>) -> String {
    format!("Comment {comment} on post {post}")
}
```

<!-- If a parameter doesn't parse into its type (like `/users/taylor` for a `u64`), the request gets a `404` and your handler never runs. -->
パラメータをその型にパースできない場合（`u64`に対して`/users/taylor`が指定された場合など）、リクエストには`404`が返され、ハンドラは実行されません。

<!-- A wildcard parameter, written as `{*path}`, captures the rest of the URI, including its slashes: -->
`{*path}`と記述するワイルドカードパラメータは、スラッシュを含むURIの残りの部分を取得します:

```rust
route.get("/files/{*path}", files::show);
```

<!-- When several routes match a URI, Laravel compares them one segment at a time. A fixed segment (`create`) beats a parameter (`{user}`), and a parameter beats a wildcard (`{*path}`). So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. -->
複数のルートがURIに一致する場合、Laravelはセグメントごとに比較します。固定セグメント（`create`）はパラメータ（`{user}`）より優先され、パラメータはワイルドカード（`{*path}`）より優先されます。そのため、`/users/{user}`を先に登録していても、`/users/create`は`/users/create`ルートに到達します。

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the URI: -->
パラメーター名に`?`を付けると、そのセグメントを省略できます。省略可能なパラメーターはURIの末尾に配置してください。

```rust
route.get("/archive/{year?}/{month?}", archive::show);
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. Give each optional parameter an `Option` type, and choose defaults in your handler. This handler receives the parameters in a struct, which keeps them named and organized, so `params.year` can't be mixed up with `params.month`: -->
このルートは`/archive`、`/archive/2026`、`/archive/2026/10`に一致します。各オプションパラメータに`Option`型を指定し、ハンドラでデフォルト値を決めます。このハンドラはパラメータを構造体で受け取ります。構造体ではパラメータに名前が付き、整理されるため、`params.year`と`params.month`を取り違えることがありません。

```rust
use laravel::prelude::*;
use serde::Deserialize;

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

<!-- A tuple works too, and is shorter when you have one or two parameters. For example, `Params<(u16, Option<u8>)>` fits `/archive/{year}/{month?}`. -->
タプルも使用でき、パラメータが1つか2つの場合はより簡潔です。例えば、`Params<(u16, Option<u8>)>`は`/archive/{year}/{month?}`に適しています。

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter that doesn't parse into its type is a `404`, so the type you choose is also the parameter's constraint. To accept only a fixed set of values (for example, the categories of a store), receive the parameter as an enum: -->
パラメータをその型にパースできない場合は`404`となるため、選択した型がパラメータの制約にもなります。固定された値の集合（例えば、店舗のカテゴリ）だけを受け付けるには、パラメータを列挙型として受け取ります。

```rust
use laravel::prelude::*;
use serde::Deserialize;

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

<!-- With this handler on `/categories/{category}`, `/categories/songs` reaches the handler and `/categories/podcasts` is a `404`. -->
このハンドラを`/categories/{category}`に設定すると、`/categories/songs`はハンドラに到達し、`/categories/podcasts`は`404`になります。

<a name="records-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a model's key (like the post's ID in `/posts/{post}`), take the [model](models.md#route-model-binding) as a handler argument. Before your handler runs, Laravel automatically retrieves the post with that ID from your database and passes it in. If no post has that ID, Laravel responds with a `404`, and your handler never runs: -->
パラメータがモデルのキー（`/posts/{post}`内の投稿IDなど）を保持している場合は、[model](models.md#route-model-binding)をハンドラの引数として受け取ります。ハンドラが実行される前に、LaravelはそのIDを持つ投稿をデータベースから自動的に取得し、引数として渡します。そのIDを持つ投稿が存在しない場合、Laravelは`404`を返し、ハンドラは実行されません:

```rust
use crate::models::Post;

pub async fn show(post: Post) -> String {
    post.title
}
```

<!-- To find the post by another field (like its slug), name the field after a colon (`/blog/{post:slug}`). To learn more about finding models by something other than their ID, check out the models guide's section on [customizing the key](models.md#customizing-the-key). -->
別のフィールド（スラッグなど）で投稿を検索するには、コロンの後にフィールド名を指定します（`/blog/{post:slug}`）。ID以外でモデルを検索する方法について詳しくは、モデルガイドの[customizing the key](models.md#customizing-the-key)のセクションを参照してください。

<!-- To find a model outside a handler's arguments (for example, in middleware), call `request.model` with the parameter's name: -->
ハンドラーの引数以外の場所（ミドルウェア内など）でモデルを検索するには、パラメーター名を指定して`request.model`を呼び出します。

```rust
let post: Post = request.model("post").await?;
```

<!-- You may also call `request.bound()` without naming the parameter. Laravel uses the model's name in snake case: `{post}` for `Post` or `{blog_post}` for `BlogPost`. For example, on `/posts/{post}`, this retrieves the same post as `request.model("post")`: -->
パラメータ名を指定せずに`request.bound()`を呼び出すこともできます。Laravelはモデル名をスネークケースで使用します。`Post`には`{post}`、`BlogPost`には`{blog_post}`を使用します。たとえば、`/posts/{post}`では、これは`request.model("post")`と同じ投稿を取得します:

```rust
let post: Post = request.bound().await?;
```

<!-- On `/posts/{post}/compare/{other}`, `request.bound()` still uses `{post}`. To retrieve the post named by `{other}`, pass `"other"` to `request.model`: -->
`/posts/{post}/compare/{other}`では、`request.bound()`は引き続き`{post}`を使用します。`{other}`で指定された投稿を取得するには、`"other"`を`request.model`に渡します:

```rust
let other: Post = request.model("other").await?;
```

<!-- A handler may take a model and other route parameters together. Take the model as its own argument, and the other parameters with `Params`. A struct works best here, because it only names the parameters you want and leaves out the model's. For example, for a route on `/posts/{post}/comments/{sort}`: -->
ハンドラはモデルと他のルートパラメータを一緒に受け取ることができます。モデルは独立した引数として受け取り、他のパラメータは`Params`で受け取ります。この場合、構造体には必要なパラメータだけを指定し、モデルのパラメータを含めずに済むため、構造体が最適です。例えば、`/posts/{post}/comments/{sort}`のルートでは次のようになります。

```rust
use laravel::prelude::*;
use serde::Deserialize;

use crate::models::Post;

#[derive(Deserialize)]
pub struct CommentParams {
    sort: String,
}

pub async fn index(post: Post, Params(params): Params<CommentParams>) -> String {
    format!("Comments on {}, sorted by {}", post.title, params.sort)
}
```

<a name="routes-are-identified-by-their-handlers"></a>
<!-- ## Linking to routes -->
## Linking to routes

<!-- You link to a route by its handler, the function you registered it with. In a handler or middleware, pass the handler and any parameters to `route!` or `redirect!` (both are in the [prelude](prelude.md)): -->
ルートへのリンクには、登録時に指定した関数、つまりハンドラーを使います。ハンドラーやミドルウェア内では、`route!`または`redirect!`にハンドラーと必要なパラメーターを渡してください。どちらも[prelude](prelude.md)にあります。

```rust
let url = route!(users::show, 1)?; // http://localhost/users/1

let response = redirect!(users::show, 1);
```

<!-- You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless you've [customized the key](models.md#customizing-the-key): -->
IDの代わりにモデルを渡せます。Laravelはモデルのルートキーをパラメーターに入れます。[customized the key](models.md#customizing-the-key)に従ってキーを変更していない限り、モデルのIDが使われます。

```rust
let url = route!(posts::show, &post)?; // http://localhost/posts/42

let response = redirect!(posts::show, &post);
```

<!-- For a route with several parameters, pass them in the order the URI names them, or pass them by name with `key = value`: -->
複数のパラメーターを持つルートには、URIに現れる順に渡すか、`key = value`で名前を指定して渡します。

```rust
// http://localhost/posts/42/comments/7
let url = route!(comments::show, &post, &comment)?;
```

<!-- Because your links point at handlers rather than URIs, you may change a route's URI without touching any code that links to it. If you rename or remove a handler, the compiler shows you every `route!` and `redirect!` call that still uses it. -->
リンク先はハンドラーなので、ルートのURIを変更してもリンク元のコードを変更する必要はありません。ハンドラーを改名または削除すると、それを使い続けているすべての`route!`と`redirect!`の呼び出し箇所をコンパイラーが示します。

<!-- If you need to generate a URL in a [template](templates.md#urls), pass `route` the handler's path, written the way `route:list` prints it, followed by the route's parameters: -->
[template](templates.md#urls)でURLを生成するには、`route`に`route:list`の出力と同じ表記のハンドラーパスを渡し、続けてルートパラメーターを渡します。

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- To learn more about generating URLs, including adding query strings and creating signed URLs, check out the [URL generation documentation](urls.md). -->
クエリ文字列の追加や署名付きURLの作成など、URL生成の詳細は[URL generation documentation](urls.md)を参照してください。

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Route groups let many routes share attributes, such as a prefix or middleware, without repeating them on each route. You may also place a group inside another group. The inner group's prefix is added after the outer group's, and the inner group's routes run the middleware from both groups. -->
ルートグループを使うと、プレフィックスやミドルウェアなどの属性を各ルートに繰り返し書かずに共有できます。グループの中に別のグループを置くこともできます。内側のグループのプレフィックスは外側のプレフィックスの後に付き、内側のルートは両グループのミドルウェアを実行します。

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

<!-- You may also assign middleware to a single route. Inside a group, the route runs its own middleware after the group's middleware. Here, every admin page requires a logged-in user, and the billing page also requires a verified email address: -->
個々のルートにもミドルウェアを指定できます。グループ内では、グループのミドルウェアの後でルート独自のミドルウェアを実行します。ここでは、すべての管理ページでログインが必要になり、請求ページではさらにメールアドレスの認証が必要になります。

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/billing", admin::billing).middleware(RequireVerifiedEmail);
});
```

<!-- Sometimes one route in a group shouldn't run one of the group's middleware. Call `without_middleware` on that route. This status page lives under `/admin`, but anyone may see it: -->
グループ内の特定のルートでグループのミドルウェアの一部を実行したくないときは、そのルートで`without_middleware`を呼び出します。次のステータスページは`/admin`の下にありますが、誰でも閲覧できます。

```rust
route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/status", admin::status).without_middleware::<Authenticate>();
});
```

<!-- `without_middleware` also works on middleware from the `web` and `api` groups (like CSRF protection), and on a whole group when you call it before `group`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware). -->
`without_middleware`は、`web`グループと`api`グループのミドルウェア（CSRF保護など）にも適用され、`group`の前に呼び出すとグループ全体にも適用されます。詳しくは、ミドルウェアガイドの[excluding middleware](middleware.md#excluding-middleware)のセクションを参照してください。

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

<!-- The second group matches `acme.example.com/users/42`. Its handler receives the account from the domain along with the user from the path. Domain parameters come first: -->
2つ目のグループは`acme.example.com/users/42`に一致します。ハンドラーはドメインのアカウントとパスのユーザーを一緒に受け取ります。ドメインパラメーターが先に渡されます。

```rust
use laravel::prelude::*;

pub async fn show(Params((account, user)): Params<(String, u64)>) -> String {
    format!("User {user} on the {account} account")
}
```

<!-- Routes with a domain take precedence over routes without one. Among routes with a domain, the first one registered wins, so register specific hosts before patterns like `{account}.example.com`. -->
ドメインが指定されたルートは、指定されていないルートよりも優先されます。ドメインが指定されたルートの中では、最初に登録されたものが優先されるため、`{account}.example.com`のようなパターンよりも先に特定のホストを登録してください。

<!--
> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another domain (for example, `example.org` when your `APP_URL` is `https://example.com`), add that domain to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.
-->
> [!WARNING]
> 本番環境では、Laravelは`APP_URL`で指定されたホストとそのサブドメインへのリクエストにのみ応答します。ドメインルートで別のドメインを使用する場合（たとえば、`APP_URL`が`https://example.com`の場合に`example.org`を使用する場合）、そのドメインを[trusted hosts](middleware.md#trusting-hosts)に追加してください。そうしないと、Laravelはそのドメインへのリクエストを`400`で拒否します。

<!-- When you link to a route on one of these domains, pass the domain's parameters first, then the path's: -->
これらのドメインのいずれかにあるルートへのリンクを作成する場合は、最初にドメインのパラメーターを渡し、次にパスのパラメーターを渡します。

```rust
let url = route!(users::show, "acme", 42)?; // http://acme.example.com/users/42
```

<!-- To learn more, check out the URL generation guide's section on [domain parameters](urls.md#domain-parameters). -->
詳しくはURL生成ガイドの[domain parameters](urls.md#domain-parameters)を参照してください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `with_head` gives a route or a group its [head metadata](head.md), like its title: -->
`with_head`は、ルートまたはグループにタイトルなどの[head metadata](head.md)を設定します。

```rust
use laravel::head::{Head, Robots};

route.get("/", welcome::show).with_head(Head::new().title("Welcome"));

route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
    route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
});
```

<!-- When a route and its group both set the same tag (like the title), Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head::merge`](head.md). -->
ルートとそのグループの両方で同じタグ（タイトルなど）を設定した場合、Laravelはルートの値を使用します。ハンドラーは、[`head::merge`](head.md)を呼び出すことで、自身のページの任意のタグを引き続き変更できます。

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Write a module of [handlers](handlers.md) named after the actions, and register the module with `resource!`: -->
多くのアプリケーションでは、複数のモデルが作成・参照・更新・削除（CRUD）用の共通のルート構成を必要とします。たとえば写真ギャラリーには一覧ページ、アップロードフォーム、1枚の写真を表示するページ、編集・削除用ルートが必要です。モデルごとに7つのルートを繰り返し登録せずに済むよう、Laravelはまとめて登録できます。各アクションの名前を持つ[handlers](handlers.md)をモジュールに定義し、そのモジュールを`resource!`で登録してください。

```rust
use laravel::routing::resource;

use crate::http::handlers::photos;

pub fn routes(route: &mut Router) {
    resource!(photos);
}
```

<!-- Each public function in `photos` that has an action's name gets that action's route: -->
`photos`内の公開関数には、アクション名と一致すれば対応するルートが割り当てられます。

<!--
| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |
-->
| メソッド | URI | ハンドラー |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |

<!-- A module without `create` or `edit` (for example, an API module) gets only the other routes. -->
`create` または `edit` がないモジュール（たとえば API モジュール）には、それ以外のルートのみが設定されます。

<!-- The routes are ordinary routes, so their handlers may take the photo as a [model](#records-in-route-parameters). Laravel finds the photo by the `{photo}` parameter, or responds with a `404`, and you may link to the route with the model itself: -->
これらのルートは通常のルートなので、ハンドラーは写真を [model](#records-in-route-parameters) として受け取ることができます。Laravel は `{photo}` パラメーターで写真を検索するか、`404` を返します。また、モデル自体を使ってルートへのリンクを作成できます。

```rust
// src/http/handlers/photos.rs
use crate::models::Photo;

pub async fn show(photo: Photo) -> String {
    photo.title
}
```

```rust
let url = route!(photos::show, &photo)?; // http://localhost/photos/42
```

<!-- The resource's name comes from the module's name, with underscores written as dashes, so `blog_posts` routes `/blog-posts/{blog_post}`. The parameter is the singular of the name, so `photos` has `{photo}` and `categories` has `{category}`. -->
リソース名にはモジュール名のアンダースコアをハイフンに置き換えたものを使うため、`blog_posts`のルートは`/blog-posts/{blog_post}`になります。パラメーター名は単数形なので、`photos`には`{photo}`、`categories`には`{category}`が使われます。

<a name="partial-resources"></a>
<!-- ### Register only some actions -->
### Register only some actions

<!-- Sometimes you only want some of the resource's routes. Invoices, for example, may be listed and viewed but never edited, so you may list the actions you want, the same way you'd write a `use` declaration. When you want most of the actions, it's shorter to name the ones to leave out with `except`. Here, photos get every route except the `create` and `edit` forms: -->
リソースの一部のルートだけが必要な場合もあります。たとえば請求書は一覧と詳細を閲覧できても編集できない場合があります。`use`宣言と同じように、必要なアクションを列挙してください。大半のアクションが必要なら、`except`で不要なものだけを指定するほうが簡潔です。ここでは`create`と`edit`のフォームを除くすべての写真ルートを登録します。

```rust
use laravel::routing::{Action, resource};

resource!(invoices::{index, show});
resource!(photos).except([Action::Create, Action::Edit]);
```

<a name="nested-resources"></a>
<!-- ### Nest a resource in its parent's module -->
### Nest a resource in its parent's module

<!-- Some resources only make sense inside another one. For example, every comment in a photo gallery is posted on a photo. You'd list the comments on photo 42 at `/photos/42/comments`, and show a single comment at `/photos/42/comments/7`. To nest a resource like this, put its handlers in a module inside the parent's module. The comment handlers live in `src/http/handlers/photos/comments.rs`, declared from the photos module: -->
別のリソースの中でのみ意味を持つリソースもあります。たとえば写真ギャラリーのコメントは必ずいずれかの写真に付きます。写真42のコメント一覧は`/photos/42/comments`、個々のコメントは`/photos/42/comments/7`で表示します。このような入れ子のリソースは、親モジュール内のモジュールにハンドラーを置きます。コメントのハンドラーは`src/http/handlers/photos/comments.rs`に置き、写真モジュールから宣言します。

```rust
// src/http/handlers/photos.rs
pub mod comments;
```

<!-- Then register the nested module. Laravel builds each URI from both modules: -->
次に入れ子のモジュールを登録します。Laravelは両方のモジュールから各URIを組み立てます。

```rust
resource!(photos::comments);
```

<!--
| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/photos/{photo}/comments/{comment}` | `photos::comments::show` |
| `GET` | `/photos/{photo}/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/photos/{photo}/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/photos/{photo}/comments/{comment}` | `photos::comments::destroy` |
-->
| メソッド | URI | ハンドラー |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/photos/{photo}/comments/{comment}` | `photos::comments::show` |
| `GET` | `/photos/{photo}/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/photos/{photo}/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/photos/{photo}/comments/{comment}` | `photos::comments::destroy` |

<!-- Your handlers may take both the photo and the comment as models. Laravel looks up the photo from `{photo}` and the comment from `{comment}`: -->
ハンドラーは写真とコメントの両方をモデルとして受け取れます。Laravelは`{photo}`から写真を、`{comment}`からコメントを取得します。

```rust
// src/http/handlers/photos/comments.rs
use crate::models::{Comment, Photo};

pub async fn show(photo: Photo, comment: Comment) -> String {
    format!("{} on {}", comment.body, photo.title)
}
```

<!-- Once a comment exists, its own ID is often enough to find it, without the photo's ID in front. If you'd like shorter URIs in that case, call `shallow`. The routes for a single comment then leave the photo out, while the routes for listing and creating comments keep it, since they need to know which photo the comments belong to: -->
コメント作成後は、多くの場合、写真IDを前に付けずにコメント自身のIDだけで取得できます。その場合にURIを短くするには`shallow`を呼び出します。個々のコメントのルートでは写真を省略しますが、一覧と作成のルートではどの写真のコメントかを知る必要があるため、写真を残します。

```rust
resource!(photos::comments).shallow();
```

<!--
| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/comments/{comment}` | `photos::comments::show` |
| `GET` | `/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/comments/{comment}` | `photos::comments::destroy` |
-->
| メソッド | URI | ハンドラー |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/comments/{comment}` | `photos::comments::show` |
| `GET` | `/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/comments/{comment}` | `photos::comments::destroy` |

<!-- Not every folder of handlers is a parent resource. For example, if you keep your admin pages in `src/http/handlers/admin/`, `resource!(admin::users)` would treat `admin` as a parent and route `/admin/{admin}/users`. In this situation, since `admin` isn't an actual resource, import the module and add the `/admin` prefix with a [group](#prefixes): -->
ハンドラーのフォルダーが必ずしも親リソースを表すとは限りません。たとえば管理ページが`src/http/handlers/admin/`にある場合、`resource!(admin::users)`は`admin`を親として扱い、`/admin/{admin}/users`を登録します。`admin`は実際のリソースではないので、モジュールをインポートし、[group](#prefixes)で`/admin`プレフィックスを追加してください。

```rust
use crate::http::handlers::admin::users;

route.prefix("/admin").group(|route| {
    resource!(users); // /admin/users, /admin/users/{user}, ...
});
```

<a name="single-resources"></a>
<!-- ### Mark a resource as single -->
### Mark a resource as single

<!-- Some resources aren't a list of things. Each user has exactly one profile, so there's no need for an ID in its URIs: `/profile` shows the logged-in user's profile, and `/profile/edit` shows the form to change it. To register a resource like this without an ID in its URIs, call `single`: -->
複数の項目の集合ではないリソースもあります。ユーザーのプロフィールは1つだけなので、URIにIDは不要です。`/profile`でログイン中のユーザーのプロフィールを、`/profile/edit`でその編集フォームを表示します。このようにURIにIDのないリソースを登録するには、`single`を呼び出します。

```rust
resource!(profile).single();
```

<!-- With `show`, `edit`, and `update` handlers in the `profile` module, these routes will be registered: -->
`profile`モジュールに`show`、`edit`、`update`のハンドラーがあれば、次のルートが登録されます。

<!--
| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/profile` | `profile::show` |
| `GET` | `/profile/edit` | `profile::edit` |
| `PUT`, `PATCH` | `/profile` | `profile::update` |
-->
| メソッド | URI | ハンドラー |
| --- | --- | --- |
| `GET` | `/profile` | `profile::show` |
| `GET` | `/profile/edit` | `profile::edit` |
| `PUT`, `PATCH` | `/profile` | `profile::update` |

<!-- A single resource may have any action except `index`, since there's only one of it to list. -->
単一のリソースは一覧にする項目が1つしかないため、`index`以外のアクションを利用できます。

<a name="resource-middleware"></a>
<!-- ### Add middleware to some actions -->
### Add middleware to some actions

<!-- `resource!` returns the resource's routes, so you may add [middleware](middleware.md) to all of them with `middleware`, or to only some of their actions with `middleware_for`. To keep some actions from running one of the group's middleware, call `without_middleware_for`. In this example, anyone may browse the photos, but only a logged-in user with a verified email address may upload, change, or delete one: -->
`resource!`はリソースのルートを返すので、`middleware`で全ルートに[middleware](middleware.md)を適用したり、`middleware_for`で特定のアクションにだけ適用したりできます。一部のアクションをグループの特定のミドルウェアから除外するには`without_middleware_for`を呼び出します。この例では誰でも写真を閲覧できますが、アップロード、編集、削除はメールアドレスを認証したログイン中のユーザーだけに許可されます。

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};
use laravel::routing::{Action, resource};

route.middleware(Authenticate).group(|route| {
    resource!(photos)
        .middleware_for(
            [Action::Store, Action::Update, Action::Destroy],
            RequireVerifiedEmail,
        )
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

<!-- Your application's fallback, `async || laravel::abort(404)`, renders unknown pages with its Inertia [error page](errors.md#error-pages). A fallback in `src/routes/web.rs` runs the `web` middleware group, like the file's other routes. A fallback handles only URIs under its group's prefix, so, for example, a fallback in `src/routes/api.rs` handles `/api/..` and your web fallback handles everything else. You don't need to write an API fallback yourself: Laravel already answers unknown URIs under `/api` with a JSON `404`. -->
アプリケーションのフォールバックである`async || laravel::abort(404)`は、不明なページに対してInertiaの[error page](errors.md#error-pages)を表示します。`src/routes/web.rs`のフォールバックは、そのファイル内の他のルートと同様に、`web`ミドルウェアグループを実行します。フォールバックは所属するグループのプレフィックス配下のURIだけを処理します。例えば、`src/routes/api.rs`のフォールバックは`/api/..`を処理し、Webのフォールバックはそれ以外のすべてを処理します。APIのフォールバックを自分で記述する必要はありません。Laravelは`/api`配下の不明なURIに対して、すでにJSONの`404`を返します。

<!-- A fallback handles `GET` and `HEAD` requests. Any other request to an unknown URI, such as a form posted to a page that doesn't exist, gets a `404` without running the fallback or its middleware. That way, a `POST` to a missing page gets a `404` rather than a `403` from CSRF protection. Under `/api`, that `404` is JSON too. -->
フォールバックは`GET`および`HEAD`リクエストを処理します。存在しないページへのフォーム送信など、不明なURIに対するそれ以外のリクエストには、フォールバックやそのミドルウェアを実行せずに`404`を返します。これにより、存在しないページへの`POST`には、CSRF保護による`403`ではなく`404`が返されます。`/api`配下では、その`404`もJSONです。

<a name="static-files"></a>
<!-- Before a request reaches your fallback, Laravel serves a matching file from your `public` directory, if there is one. -->
リクエストがフォールバックに到達する前に、Laravelは`public`ディレクトリ内に一致するファイルがあれば、そのファイルを返します。

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses its value as the request method: -->
HTMLフォームから送信できるのは`GET`と`POST`リクエストだけです。フォームから`PUT`、`PATCH`、`DELETE`ルートを呼び出すには、非表示の`_method`フィールドを追加します。Laravelはその値をリクエストメソッドとして使います。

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

<!-- Sometimes code other than the handler needs to know which route matched, for example [middleware](middleware.md) that only applies to some pages. To read a domain or path parameter from the request, call `request.route`. It gives you the parameter as a string, or `None` when the route has no such parameter: -->
ハンドラー以外のコードでも、どのルートに一致したかを知る必要がある場合があります。たとえば、一部のページにのみ適用される [middleware](middleware.md) などです。リクエストからドメインパラメーターやパスパラメーターを読み取るには、`request.route` を呼び出します。パラメーターが文字列として返されます。ルートにそのパラメーターがない場合は、`None` が返されます:

```rust
if let Some(account) = request.route("account") {
    tracing::info!(account, "Serving an account page");
}
```

<!-- If you need the parameter as another type (like a number), use `route_as` with that type instead. Like a handler's `Params`, it responds with a `404` when the value doesn't fit the type: -->
パラメーターを別の型（数値など）として取得する必要がある場合は、代わりにその型を指定して `route_as` を使用します。ハンドラーの `Params` と同様に、値がその型に適合しない場合は、`404` で応答します:

```rust
let user_id: u64 = request.route_as("user")?;
```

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

<!-- When JavaScript on another domain calls your application, such as a single-page app calling your API, browsers first ask whether you allow it. Laravel answers these cross-origin resource sharing (CORS) requests for you, using the `cors` section of your [configuration](configuration.md). By default, any origin may call routes under `api/*`. -->
別のドメインのJavaScriptがアプリケーションを呼び出すとき、たとえばシングルページアプリがAPIを呼ぶとき、ブラウザはまず呼び出しが許可されているかを確認します。Laravelは[configuration](configuration.md)の`cors`セクションに従い、こうしたオリジン間リソース共有（CORS）のリクエストに応答します。デフォルトでは、すべてのオリジンから`api/*`配下のルートを呼び出せます。

<!-- To change who may call your application, edit your application's `src/config/cors.rs` [configuration file](configuration.md#config-files). This example adds a `webhooks/*` path, allows only `https://app.example.com`, and lets requests carry cookies: -->
アプリケーションを呼び出せるオリジンを変更するには、`src/config/cors.rs`の[configuration file](configuration.md#config-files)を編集します。この例では`webhooks/*`パスを追加し、`https://app.example.com`だけを許可して、リクエストでCookieを送信できるようにします。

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

<!--
| Field | What it allows | Default |
| --- | --- | --- |
| `paths` | The paths that answer cross-origin requests, where `*` is a wildcard | `api/*` |
| `origins` | The origins that may call your application, where `*` is a wildcard: `https://*.example.com` | any |
| `origin_patterns` | Regular expressions for other origins: `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | none |
| `methods` | The methods they may use | any |
| `headers` | The request headers they may send | any |
| `exposed_headers` | The response headers their JavaScript may read | none |
| `max_age` | How long browsers may cache a preflight's answer | none |
| `credentials` | Whether requests may carry cookies | `false` |
-->
| フィールド | 許可する内容 | デフォルト |
| --- | --- | --- |
| `paths` | クロスオリジンリクエストに応答するパス。`*` はワイルドカード | `api/*` |
| `origins` | アプリケーションを呼び出せるオリジン。`*` はワイルドカードです: `https://*.example.com` | 任意 |
| `origin_patterns` | その他のオリジンを指定する正規表現: `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | なし |
| `methods` | 使用できるメソッド | すべて |
| `headers` | 送信を許可するリクエストヘッダー | すべて |
| `exposed_headers` | その JavaScript が読み取れるレスポンスヘッダー | なし |
| `max_age` | ブラウザがプリフライトの応答をキャッシュできる期間 | なし |
| `credentials` | リクエストに Cookie を含めることを許可するかどうか | `false` |

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- Your application answers health checks from load balancers and uptime monitors at `/up`, set in `src/app.rs`: -->
アプリケーションは`src/app.rs`で設定した`/up`で、ロードバランサーや稼働監視サービスからのヘルスチェックに応答します。

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

<!-- It responds with a `200` once your application has booted, and a `503` if it couldn't (for example, when a package's boot check failed). It runs before any middleware, so probes by IP address work. -->
アプリケーションの起動が完了すると `200` を返し、起動できなかった場合（たとえば、パッケージの起動チェックが失敗した場合）は `503` を返します。どのミドルウェアよりも前に実行されるため、IP アドレスによるプローブも機能します。

<!-- The health route doesn't check your database. If your application shouldn't serve requests while its database is down, query the database in a `booted` callback in `src/app.rs`. If the query fails, the application doesn't start: -->
ヘルスルートはデータベースをチェックしません。データベースがダウンしている間、アプリケーションがリクエストを処理すべきでない場合は、`src/app.rs` 内の `booted` コールバックでデータベースにクエリを実行してください。クエリが失敗すると、アプリケーションは起動しません:

```rust
use laravel::db;

Application::configure()
    .booted(async |_| {
        db::query!("SELECT 1").statement().await?;

        Ok(())
    })
```
