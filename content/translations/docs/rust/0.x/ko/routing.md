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
누군가 애플리케이션의 페이지를 방문하거나 폼을 제출하면 Laravel은 요청의 메서드와 URI(예: `GET /greeting`)를 확인하고 일치하는 라우트를 찾습니다. 라우트는 어떤 코드가 요청을 처리해야 하는지 Laravel에 알려줍니다. 가장 간단한 라우트는 URI와 응답을 반환하는 클로저를 연결합니다:

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/greeting", async || "Hello World");
}
```

<!-- A closure may also ask for what it needs through its arguments, and Laravel provides them when the request comes in. For example, a closure that takes a `User` receives the user whose ID is in the URI, so a request to `/users/1` returns the name of user 1. If no user has that ID, Laravel responds with a `404` page instead: -->
클로저는 필요한 값을 인수로 선언할 수도 있습니다. 요청이 들어오면 Laravel이 값을 전달합니다. 예를 들어 `User`를 받는 클로저에는 URI의 ID와 일치하는 사용자가 전달되므로 `/users/1` 요청은 ID가 1인 사용자의 이름을 반환합니다. 해당 ID의 사용자가 없으면 Laravel은 `404` 페이지로 응답합니다.

```rust
use crate::models::User;

pub fn routes(route: &mut Router) {
    route.get("/users/{user}", async |user: User| user.name);
}
```

<!-- Closures are handy for a quick page, but as your application grows, a route file full of them gets hard to read, since every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: an async function in its own module under `src/http/handlers`. The route file stays a short list of URIs, and each handler holds the code for one page. A handler's arguments are extractors, such as the [request](requests.md), a [service](container.md), or [route parameters](#route-parameters), and it returns a [response](responses.md): -->
간단한 페이지에는 클로저가 편리하지만 애플리케이션이 커지면 모든 페이지의 로직이 한 라우트 파일에 모여 읽기 어려워집니다. 그래서 대부분의 라우트는 `src/http/handlers` 아래 고유 모듈에 정의한 비동기 함수인 [handler](handlers.md)를 가리킵니다. 라우트 파일에는 짧은 URI 목록만 남고 각 핸들러에는 한 페이지의 코드가 들어갑니다. 핸들러는 [request](requests.md), [service](container.md), [route parameters](#route-parameters) 등의 추출기를 인수로 받고 [response](responses.md)를 반환합니다.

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
라우트 파일은 `Router`를 받는 함수입니다. 애플리케이션은 라우트 파일을 `src/routes`에 두고 `src/app.rs`에서 등록합니다.

```rust
Application::configure()
    .with_routing(|routing, _| {
        routing
            .web(routes::web::routes)
            .api(routes::api::routes);
    })
```

<!-- For most applications, you'll start by defining routes in `src/routes/web.rs`. Routes registered with `web` run within the `web` [middleware group](middleware.md#middleware-groups), which provides sessions, encrypted cookies, and [CSRF protection](csrf.md). -->
대부분의 애플리케이션에서는 먼저 `src/routes/web.rs`에서 라우트를 정의합니다. `web`으로 등록한 라우트는 세션, 암호화된 쿠키, [CSRF protection](csrf.md)를 제공하는 `web` [middleware group](middleware.md#middleware-groups) 안에서 실행됩니다.

<!-- If other applications, scripts, or services will call your application's API, define those routes in `src/routes/api.rs`. Routes in the `api` middleware group are stateless by default. You may [authenticate API requests](api-authentication.md) with personal access tokens or let your own frontend use its session cookie. -->
다른 애플리케이션, 스크립트 또는 서비스가 애플리케이션의 API를 호출한다면 해당 라우트를 `src/routes/api.rs`에 정의합니다. `api` 미들웨어 그룹의 라우트는 기본적으로 상태를 유지하지 않습니다. 개인 액세스 토큰으로 API 요청을 인증하거나([authenticate API requests](api-authentication.md)) 자체 프런트엔드에서 세션 쿠키를 사용하도록 할 수 있습니다.

<!-- Laravel adds `/api` to the start of every URI in `src/routes/api.rs`, so a `/users` route defined in that file responds to `/api/users`. You may change the prefix with `api_prefix`: -->
Laravel은 `src/routes/api.rs`에 있는 모든 URI의 시작 부분에 `/api`를 추가하므로, 해당 파일에 정의된 `/users` 라우트는 `/api/users`에 응답합니다. `api_prefix`로 접두사를 변경할 수 있습니다:

```rust
routing.api(routes::api::routes).api_prefix("/api/v1");
```

<!-- To register a route file that runs neither group, use `routes`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself: -->
두 그룹 모두 실행하지 않는 라우트 파일을 등록하려면 `routes`를 사용하세요. 이 라우트에는 세션, CSRF 검사, 접두사가 적용되지 않으므로 미들웨어를 직접 선택합니다.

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
`web`, `api`, `routes`를 여러 번 호출하면 라우트를 여러 파일로 나눌 수 있습니다.

<!-- The closure's second argument is your application's configuration, so you may register some routes only in some environments: -->
클로저의 두 번째 인수는 애플리케이션 설정이므로 특정 환경에서만 일부 라우트를 등록할 수 있습니다.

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
라우터에는 각 HTTP 메서드에 대응하는 메서드가 있습니다.

```rust
route.get(uri, handler);
route.post(uri, handler);
route.put(uri, handler);
route.patch(uri, handler);
route.delete(uri, handler);
route.options(uri, handler);
```

<!-- A `GET` route also responds to `HEAD`. To respond to several methods, use `on`. To respond to every method, use `any`: -->
`GET` 라우트는 `HEAD`에도 응답합니다. 여러 메서드에 응답하려면 `on`을, 모든 메서드에 응답하려면 `any`를 사용하세요.

```rust
use laravel::http::Method;

route.on(&[Method::GET, Method::POST], "/search", search::show);
route.any("/webhooks/stripe", webhooks::stripe);
```

<a name="redirect-routes"></a>
<!-- ### Redirect routes -->
### Redirect routes

<!-- A route that only redirects to another URI doesn't need a handler. Use `redirect` for a `302`, or `permanent_redirect` for a `301`: -->
다른 URI로 리디렉션만 하는 라우트에는 핸들러가 필요 없습니다. `302` 응답에는 `redirect`를, `301` 응답에는 `permanent_redirect`를 사용하세요.

```rust
route.redirect("/here", "/there");
route.permanent_redirect("/here", "/there");
```

<!-- Redirects are especially handy when you rename part of your site. Say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the same parameters as the old URI: -->
사이트 일부의 이름을 변경할 때 리디렉션이 특히 유용합니다. 블로그 게시물 경로를 `/posts`에서 `/articles`로 옮겼다고 가정해 보세요. 방문자와 검색 엔진에는 이전 링크가 남아 있으므로 새 링크로 리디렉션하세요. 대상 URI에는 이전 URI와 같은 파라미터를 사용할 수 있습니다.

```rust
route.permanent_redirect("/posts/{post}", "/articles/{post}");
route.permanent_redirect("/blog/{*slug}", "https://blog.example.com/{*slug}");
```

<!-- The second redirect uses a wildcard parameter, `{*slug}`, which captures the rest of the path, slashes and all. So `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`, which is handy when you move a whole section of your site to another domain. -->
두 번째 리디렉션의 와일드카드 파라미터 `{*slug}`는 슬래시를 포함해 나머지 경로 전체를 가져옵니다. 따라서 `/blog/2026/hello-world`는 `https://blog.example.com/2026/hello-world`로 리디렉션됩니다. 사이트의 한 섹션 전체를 다른 도메인으로 옮길 때 유용합니다.

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- Some pages have no logic behind them, such as an about page or a pricing page whose content lives entirely in its template. Writing a handler that only renders the page would add a function with nothing in it, so the route may render a [view](views.md) or an [Inertia](inertia.md) page itself. Use `view` with the view's name, or `inertia` with the name of the page component: -->
소개 페이지나 모든 콘텐츠가 템플릿에 있는 요금 안내 페이지처럼 별도의 로직이 없는 페이지도 있습니다. 렌더링만 하는 핸들러를 작성하면 별다른 내용이 없는 함수가 생기므로 라우트 자체에서 [view](views.md) 또는 [Inertia](inertia.md) 페이지를 렌더링할 수 있습니다. 뷰 이름은 `view`에, 페이지 컴포넌트 이름은 `inertia`에 전달하세요.

```rust
route.view("/about", "about");
route.inertia("/pricing", "Pricing");
```

<!-- The view receives only the data [shared with every view](views.md#sharing-data-with-all-views), and the page only your [shared props](inertia.md#shared-data). For more data, write a handler. These routes and redirect routes have no handler to [link to](#routes-are-identified-by-their-handlers), so link to them by their URI. -->
뷰에는 모든 뷰에서 공유하는 데이터([shared with every view](views.md#sharing-data-with-all-views))만 전달되고 페이지에는 [shared props](inertia.md#shared-data)만 전달됩니다. 추가 데이터가 필요하면 핸들러를 작성하세요. 이러한 라우트와 리디렉션 라우트에는 링크 대상으로 지정할 핸들러([link to](#routes-are-identified-by-their-handlers))가 없으므로 URI로 링크하세요.

<a name="listing-your-routes"></a>
<!-- ### Listing your routes -->
### Listing your routes

<!-- The `route:list` [console command](console.md) gives you an overview of every route your application defines: -->
`route:list` [console command](console.md)로 애플리케이션에 정의한 모든 라우트를 한눈에 확인할 수 있습니다.

```shell
laravel route:list
```

<!-- You may also add a few options to the command. `-v` shows each route's middleware, and `--json` prints the list as JSON for scripts and other tools. To see only some of your routes, filter the list by URI with `--path=admin`, or by handler with `--handler=users`. -->
명령어에 옵션을 추가할 수도 있습니다. `-v`는 각 라우트의 미들웨어를 표시하고 `--json`은 스크립트나 도구에서 사용할 수 있게 목록을 JSON으로 출력합니다. 일부 라우트만 보려면 `--path=admin`로 URI를 필터링하거나 `--handler=users`로 핸들러를 필터링하세요.

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the URI (like a user's ID), define a route parameter in braces: -->
URI의 세그먼트(예: 사용자 ID)를 캡처하려면 중괄호 안에 라우트 매개변수를 정의하세요:

```rust
route.get("/users/{user}", users::show);
route.get("/posts/{post}/comments/{comment}", comments::show);
```

<!-- Handlers receive parameters with the `Params` extractor, which parses each one into the type you give it (`u64` or `String`, for example). Several parameters arrive as a tuple, in the order the URI names them: -->
핸들러는 `Params` 추출기로 매개변수를 받으며, 이 추출기는 각 매개변수를 지정한 타입(예: `u64` 또는 `String`)으로 파싱합니다. 매개변수가 여러 개라면 URI에 명시된 순서대로 튜플로 전달됩니다:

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
매개변수를 해당 타입으로 파싱할 수 없으면(예: `u64` 타입에 대해 `/users/taylor`이 주어진 경우), 요청에 `404` 응답이 반환되고 핸들러는 실행되지 않습니다.

<!-- A wildcard parameter, written as `{*path}`, captures the rest of the URI, including its slashes: -->
`{*path}`으로 표기하는 와일드카드 매개변수는 슬래시를 포함한 URI의 나머지 부분을 캡처합니다:

```rust
route.get("/files/{*path}", files::show);
```

<!-- When several routes match a URI, Laravel compares them one segment at a time. A fixed segment (`create`) beats a parameter (`{user}`), and a parameter beats a wildcard (`{*path}`). So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. -->
여러 라우트가 URI와 일치하면 Laravel은 세그먼트를 하나씩 비교합니다. 고정 세그먼트(`create`)는 매개변수(`{user}`)보다 우선하고, 매개변수는 와일드카드(`{*path}`)보다 우선합니다. 따라서 `/users/{user}`을 먼저 등록했더라도 `/users/create`은 `/users/create` 라우트로 연결됩니다.

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the URI: -->
파라미터 이름에 `?`를 붙이면 해당 세그먼트를 생략할 수 있습니다. 선택적 파라미터는 URI 끝에 와야 합니다.

```rust
route.get("/archive/{year?}/{month?}", archive::show);
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. Give each optional parameter an `Option` type, and choose defaults in your handler. This handler receives the parameters in a struct, which keeps them named and organized, so `params.year` can't be mixed up with `params.month`: -->
이 라우트는 `/archive`, `/archive/2026`, `/archive/2026/10`와 일치합니다. 각 선택적 파라미터에 `Option` 타입을 지정하고 핸들러에서 기본값을 선택합니다. 이 핸들러는 파라미터를 구조체로 받아 이름을 지정하고 정리하므로, `params.year`와 `params.month`를 혼동할 수 없습니다:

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
튜플도 사용할 수 있으며, 파라미터가 한두 개일 때는 더 간결합니다. 예를 들어 `Params<(u16, Option<u8>)>`은 `/archive/{year}/{month?}`에 적합합니다.

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter that doesn't parse into its type is a `404`, so the type you choose is also the parameter's constraint. To accept only a fixed set of values (for example, the categories of a store), receive the parameter as an enum: -->
파라미터를 해당 타입으로 파싱할 수 없으면 `404`이므로, 선택한 타입이 파라미터의 제약 조건이기도 합니다. 정해진 값 집합만 허용하려면(예: 상점의 카테고리) 파라미터를 열거형으로 받습니다:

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
`/categories/{category}`에 이 핸들러를 사용하면 `/categories/songs`은 핸들러에 도달하고 `/categories/podcasts`은 `404`이 됩니다.

<a name="records-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a model's key (like the post's ID in `/posts/{post}`), take the [model](models.md#route-model-binding) as a handler argument. Before your handler runs, Laravel automatically retrieves the post with that ID from your database and passes it in. If no post has that ID, Laravel responds with a `404`, and your handler never runs: -->
매개변수에 모델의 키(예: `/posts/{post}`의 게시물 ID)가 들어 있다면 [model](models.md#route-model-binding)을 핸들러 인자로 받으세요. 핸들러가 실행되기 전에 Laravel은 데이터베이스에서 해당 ID의 게시물을 자동으로 조회하여 전달합니다. 해당 ID를 가진 게시물이 없으면 Laravel은 `404` 응답을 반환하고 핸들러는 실행되지 않습니다:

```rust
use crate::models::Post;

pub async fn show(post: Post) -> String {
    post.title
}
```

<!-- To find the post by another field (like its slug), name the field after a colon (`/blog/{post:slug}`). To learn more about finding models by something other than their ID, check out the models guide's section on [customizing the key](models.md#customizing-the-key). -->
다른 필드(예: 슬러그)로 게시물을 찾으려면 콜론 뒤에 필드 이름을 지정하세요(`/blog/{post:slug}`). ID 이외의 값으로 모델을 찾는 방법에 대해 자세히 알아보려면 모델 가이드의 [customizing the key](models.md#customizing-the-key) 섹션을 참고하세요.

<!-- To find a model outside a handler's arguments (for example, in middleware), call `request.model` with the parameter's name: -->
핸들러의 인자 외부(예: 미들웨어)에서 모델을 찾으려면 매개변수 이름으로 `request.model`를 호출하세요:

```rust
let post: Post = request.model("post").await?;
```

<!-- You may also call `request.bound()` without naming the parameter. Laravel uses the model's name in snake case: `{post}` for `Post` or `{blog_post}` for `BlogPost`. For example, on `/posts/{post}`, this retrieves the same post as `request.model("post")`: -->
파라미터 이름을 지정하지 않고 `request.bound()`를 호출할 수도 있습니다. Laravel은 모델 이름을 스네이크 케이스로 사용합니다. 즉, `Post`에는 `{post}`를, `BlogPost`에는 `{blog_post}`를 사용합니다. 예를 들어 `/posts/{post}`에서 다음 코드는 `request.model("post")`를 호출했을 때와 동일한 게시물을 가져옵니다:

```rust
let post: Post = request.bound().await?;
```

<!-- On `/posts/{post}/compare/{other}`, `request.bound()` still uses `{post}`. To retrieve the post named by `{other}`, pass `"other"` to `request.model`: -->
`/posts/{post}/compare/{other}`에서 `request.bound()`는 여전히 `{post}`를 사용합니다. `{other}`로 지정된 게시물을 가져오려면 `"other"`를 `request.model`에 전달합니다:

```rust
let other: Post = request.model("other").await?;
```

<!-- A handler may take a model and other route parameters together. Take the model as its own argument, and the other parameters with `Params`. A struct works best here, because it only names the parameters you want and leaves out the model's. For example, for a route on `/posts/{post}/comments/{sort}`: -->
핸들러는 모델과 다른 라우트 파라미터를 함께 받을 수 있습니다. 모델은 별도의 인수로 받고, 나머지 파라미터는 `Params`으로 받습니다. 구조체는 원하는 파라미터의 이름만 지정하고 모델의 파라미터는 제외하므로 이 경우에 가장 적합합니다. 예를 들어 `/posts/{post}/comments/{sort}`의 라우트에서는 다음과 같습니다:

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
라우트를 등록할 때 지정한 함수, 즉 핸들러를 통해 해당 라우트로 링크합니다. 핸들러나 미들웨어에서 `route!` 또는 `redirect!`에 핸들러와 필요한 파라미터를 전달하세요. 두 매크로 모두 [prelude](prelude.md)에 있습니다.

```rust
let url = route!(users::show, 1)?; // http://localhost/users/1

let response = redirect!(users::show, 1);
```

<!-- You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless you've [customized the key](models.md#customizing-the-key): -->
ID 대신 모델을 전달할 수 있습니다. Laravel은 모델의 라우트 키로 파라미터를 채웁니다. [customized the key](models.md#customizing-the-key)에 따라 키를 변경하지 않았다면 모델의 ID를 사용합니다.

```rust
let url = route!(posts::show, &post)?; // http://localhost/posts/42

let response = redirect!(posts::show, &post);
```

<!-- For a route with several parameters, pass them in the order the URI names them, or pass them by name with `key = value`: -->
파라미터가 여러 개인 라우트에는 URI에 나오는 순서대로 전달하거나 `key = value`로 이름을 지정해 전달하세요.

```rust
// http://localhost/posts/42/comments/7
let url = route!(comments::show, &post, &comment)?;
```

<!-- Because your links point at handlers rather than URIs, you may change a route's URI without touching any code that links to it. If you rename or remove a handler, the compiler shows you every `route!` and `redirect!` call that still uses it. -->
링크는 핸들러를 가리키므로 라우트 URI를 바꿔도 그 라우트로 링크하는 코드는 수정할 필요가 없습니다. 핸들러 이름을 바꾸거나 삭제하면 컴파일러가 여전히 그 핸들러를 사용하는 모든 `route!`와 `redirect!` 호출을 알려 줍니다.

<!-- If you need to generate a URL in a [template](templates.md#urls), pass `route` the handler's path, written the way `route:list` prints it, followed by the route's parameters: -->
[template](templates.md#urls)에서 URL을 생성하려면 `route`에 `route:list` 출력에 나오는 표기대로 핸들러 경로를 전달하고 이어서 라우트 파라미터를 전달하세요.

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- To learn more about generating URLs, including adding query strings and creating signed URLs, check out the [URL generation documentation](urls.md). -->
쿼리 문자열 추가, 서명된 URL 생성 등 URL 생성 방법은 [URL generation documentation](urls.md)를 참고하세요.

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Route groups let many routes share attributes, such as a prefix or middleware, without repeating them on each route. You may also place a group inside another group. The inner group's prefix is added after the outer group's, and the inner group's routes run the middleware from both groups. -->
라우트 그룹을 사용하면 접두사나 미들웨어 같은 속성을 각 라우트에 반복하지 않고 여러 라우트에서 공유할 수 있습니다. 그룹 안에 다른 그룹을 둘 수도 있습니다. 내부 그룹의 접두사는 외부 그룹의 접두사 뒤에 붙으며, 내부 라우트는 두 그룹의 미들웨어를 모두 실행합니다.

<a name="prefixes"></a>
<!-- ### Prefixes -->
### Prefixes

<!-- The `prefix` method adds a URI prefix to each route in the group. For example, you may want every admin route to start with `/admin`: -->
`prefix` 메서드는 그룹의 각 라우트에 URI 접두사를 붙입니다. 예를 들어 모든 관리 라우트를 `/admin`으로 시작하게 할 수 있습니다.

```rust
route.prefix("/admin").group(|route| {
    route.get("/users", admin::users::index); // Matches "/admin/users"...
});
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To assign [middleware](middleware.md) to every route in a group, call `middleware` before `group`. You may combine it with other attributes: -->
그룹의 모든 라우트에 [middleware](middleware.md)를 적용하려면 `group` 앞에서 `middleware`를 호출하세요. 다른 속성과 조합할 수도 있습니다.

```rust
use laravel::auth::Authenticate;

route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/reports", admin::reports);
});
```

<!-- You may also assign middleware to a single route. Inside a group, the route runs its own middleware after the group's middleware. Here, every admin page requires a logged-in user, and the billing page also requires a verified email address: -->
개별 라우트에도 미들웨어를 지정할 수 있습니다. 그룹 안에서는 그룹의 미들웨어를 실행한 후 라우트 자체의 미들웨어를 실행합니다. 다음 예에서 모든 관리 페이지는 로그인이 필요하고 결제 페이지는 이메일 주소 인증도 필요합니다.

```rust
use laravel::auth::{Authenticate, RequireVerifiedEmail};

route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/billing", admin::billing).middleware(RequireVerifiedEmail);
});
```

<!-- Sometimes one route in a group shouldn't run one of the group's middleware. Call `without_middleware` on that route. This status page lives under `/admin`, but anyone may see it: -->
그룹 안의 한 라우트에서 그룹의 특정 미들웨어를 실행하지 않아야 할 때는 해당 라우트에서 `without_middleware`를 호출하세요. 다음 상태 페이지는 `/admin` 아래에 있지만 누구나 볼 수 있습니다.

```rust
route.prefix("/admin").middleware(Authenticate).group(|route| {
    route.get("/", admin::dashboard);
    route.get("/status", admin::status).without_middleware::<Authenticate>();
});
```

<!-- `without_middleware` also works on middleware from the `web` and `api` groups (like CSRF protection), and on a whole group when you call it before `group`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware). -->
`without_middleware`는 `web` 및 `api` 그룹의 미들웨어(예: CSRF 보호)에도 적용되며, `group` 전에 호출하면 그룹 전체에도 적용됩니다. 자세히 알아보려면 미들웨어 가이드의 [excluding middleware](middleware.md#excluding-middleware) 섹션을 참고하세요.

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application: -->
`domain`을 사용하면 그룹을 특정 호스트로 제한할 수 있습니다. 멀티테넌트 애플리케이션의 고객별 계정처럼 호스트의 일부를 도메인 파라미터로 받을 수 있습니다.

```rust
route.domain("admin.example.com").group(|route| {
    route.get("/dashboard", admin::dashboard);
});

route.domain("{account}.example.com").group(|route| {
    route.get("/users/{user}", users::show);
});
```

<!-- The second group matches `acme.example.com/users/42`. Its handler receives the account from the domain along with the user from the path. Domain parameters come first: -->
두 번째 그룹은 `acme.example.com/users/42`와 일치합니다. 핸들러는 도메인의 계정 값과 경로의 사용자 값을 함께 받습니다. 도메인 파라미터가 먼저 전달됩니다.

```rust
use laravel::prelude::*;

pub async fn show(Params((account, user)): Params<(String, u64)>) -> String {
    format!("User {user} on the {account} account")
}
```

<!-- Routes with a domain take precedence over routes without one. Among routes with a domain, the first one registered wins, so register specific hosts before patterns like `{account}.example.com`. -->
도메인이 있는 라우트는 도메인이 없는 라우트보다 우선합니다. 도메인이 있는 라우트 중에서는 먼저 등록된 라우트가 우선하므로, `{account}.example.com` 같은 패턴보다 구체적인 호스트를 먼저 등록하세요.

<!--
> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another domain (for example, `example.org` when your `APP_URL` is `https://example.com`), add that domain to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.
-->
> [!WARNING]
> 프로덕션 환경에서 Laravel은 `APP_URL`에 지정된 호스트와 그 하위 도메인에 대한 요청에만 응답합니다. 도메인 라우트가 다른 도메인을 사용한다면(예: `APP_URL`가 `https://example.com`일 때 `example.org`를 사용하는 경우), 해당 도메인을 [trusted hosts](middleware.md#trusting-hosts)에 추가하세요. 그렇지 않으면 Laravel은 해당 도메인에 대한 요청을 `400`으로 거부합니다.

<!-- When you link to a route on one of these domains, pass the domain's parameters first, then the path's: -->
이러한 도메인 중 하나에 있는 라우트로 연결되는 링크를 만들 때는 도메인의 매개변수를 먼저 전달한 다음 경로의 매개변수를 전달하세요:

```rust
let url = route!(users::show, "acme", 42)?; // http://acme.example.com/users/42
```

<!-- To learn more, check out the URL generation guide's section on [domain parameters](urls.md#domain-parameters). -->
자세한 내용은 URL 생성 가이드의 [domain parameters](urls.md#domain-parameters)를 참고하세요.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `with_head` gives a route or a group its [head metadata](head.md), like its title: -->
`with_head`는 라우트나 그룹에 제목과 같은 [head metadata](head.md)를 지정합니다:

```rust
use laravel::head::{Head, Robots};

route.get("/", welcome::show).with_head(Head::new().title("Welcome"));

route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
    route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
});
```

<!-- When a route and its group both set the same tag (like the title), Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head::merge`](head.md). -->
라우트와 해당 그룹이 모두 동일한 태그(예: 제목)를 설정하면 Laravel은 라우트의 값을 사용합니다. 핸들러는 여전히 [`head::merge`](head.md)를 호출하여 자신의 페이지에 대한 모든 태그를 변경할 수 있습니다.

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Write a module of [handlers](handlers.md) named after the actions, and register the module with `resource!`: -->
대부분의 애플리케이션에는 생성·조회·수정·삭제(CRUD)를 위한 같은 라우트 구성이 필요한 모델이 있습니다. 사진 갤러리를 예로 들면 사진 목록 페이지, 새 사진 업로드 폼, 사진 한 장을 보여 주는 페이지, 수정·삭제 라우트가 필요합니다. 모델마다 일곱 라우트를 등록하는 작업이 반복되므로 Laravel은 이를 한 번에 등록할 수 있게 합니다. 각 액션의 이름을 딴 [handlers](handlers.md) 모듈을 작성하고 `resource!`로 모듈을 등록하세요.

```rust
use laravel::routing::resource;

use crate::http::handlers::photos;

pub fn routes(route: &mut Router) {
    resource!(photos);
}
```

<!-- Each public function in `photos` that has an action's name gets that action's route: -->
`photos` 안에서 액션 이름을 가진 각 공개 함수에 그 액션의 라우트가 할당됩니다.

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
| 메서드 | URI | 핸들러 |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |

<!-- A module without `create` or `edit` (for example, an API module) gets only the other routes. -->
`create` 또는 `edit`이 없는 모듈(예: API 모듈)에는 나머지 라우트만 생성됩니다.

<!-- The routes are ordinary routes, so their handlers may take the photo as a [model](#records-in-route-parameters). Laravel finds the photo by the `{photo}` parameter, or responds with a `404`, and you may link to the route with the model itself: -->
이 라우트들은 일반 라우트이므로 핸들러에서 사진을 [model](#records-in-route-parameters)로 받을 수 있습니다. Laravel은 `{photo}` 매개변수로 사진을 찾거나 `404`로 응답하며, 모델 자체를 사용하여 해당 라우트로 연결되는 링크를 만들 수 있습니다:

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
리소스 이름은 모듈 이름의 밑줄을 하이픈으로 바꿔 만듭니다. 따라서 `blog_posts`는 `/blog-posts/{blog_post}`에 해당합니다. 파라미터 이름은 리소스 이름의 단수형이므로 `photos`에는 `{photo}`가, `categories`에는 `{category}`가 사용됩니다.

<a name="partial-resources"></a>
<!-- ### Register only some actions -->
### Register only some actions

<!-- Sometimes you only want some of the resource's routes. Invoices, for example, may be listed and viewed but never edited, so you may list the actions you want, the same way you'd write a `use` declaration. When you want most of the actions, it's shorter to name the ones to leave out with `except`. Here, photos get every route except the `create` and `edit` forms: -->
리소스의 일부 라우트만 필요할 때도 있습니다. 예를 들어 청구서는 목록과 상세 조회만 허용하고 수정은 허용하지 않을 수 있습니다. 이때 `use` 선언처럼 원하는 액션을 나열하세요. 대부분의 액션을 사용한다면 `except`로 제외할 액션만 지정하는 편이 간결합니다. 다음 예에서는 `create`와 `edit` 폼을 제외한 모든 사진 라우트를 등록합니다.

```rust
use laravel::routing::{Action, resource};

resource!(invoices::{index, show});
resource!(photos).except([Action::Create, Action::Edit]);
```

<a name="nested-resources"></a>
<!-- ### Nest a resource in its parent's module -->
### Nest a resource in its parent's module

<!-- Some resources only make sense inside another one. For example, every comment in a photo gallery is posted on a photo. You'd list the comments on photo 42 at `/photos/42/comments`, and show a single comment at `/photos/42/comments/7`. To nest a resource like this, put its handlers in a module inside the parent's module. The comment handlers live in `src/http/handlers/photos/comments.rs`, declared from the photos module: -->
다른 리소스 안에서만 의미가 있는 리소스도 있습니다. 예를 들어 사진 갤러리의 모든 댓글은 특정 사진에 달립니다. 사진 42의 댓글 목록은 `/photos/42/comments`에서, 개별 댓글은 `/photos/42/comments/7`에서 보여 줍니다. 이를 중첩 리소스로 만들려면 부모 모듈 안의 모듈에 핸들러를 두세요. 댓글 핸들러는 사진 모듈에서 선언하는 `src/http/handlers/photos/comments.rs`에 둡니다.

```rust
// src/http/handlers/photos.rs
pub mod comments;
```

<!-- Then register the nested module. Laravel builds each URI from both modules: -->
그런 다음 중첩 모듈을 등록하세요. Laravel은 두 모듈을 사용해 각 URI를 구성합니다.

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
| 메서드 | URI | 핸들러 |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/photos/{photo}/comments/{comment}` | `photos::comments::show` |
| `GET` | `/photos/{photo}/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/photos/{photo}/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/photos/{photo}/comments/{comment}` | `photos::comments::destroy` |

<!-- Your handlers may take both the photo and the comment as models. Laravel looks up the photo from `{photo}` and the comment from `{comment}`: -->
핸들러는 사진과 댓글을 모두 모델로 받을 수 있습니다. Laravel은 `{photo}`로 사진을, `{comment}`로 댓글을 조회합니다.

```rust
// src/http/handlers/photos/comments.rs
use crate::models::{Comment, Photo};

pub async fn show(photo: Photo, comment: Comment) -> String {
    format!("{} on {}", comment.body, photo.title)
}
```

<!-- Once a comment exists, its own ID is often enough to find it, without the photo's ID in front. If you'd like shorter URIs in that case, call `shallow`. The routes for a single comment then leave the photo out, while the routes for listing and creating comments keep it, since they need to know which photo the comments belong to: -->
댓글이 생성된 후에는 앞에 사진 ID가 없어도 댓글 ID만으로 찾을 수 있는 경우가 많습니다. 이때 더 짧은 URI를 원하면 `shallow`를 호출하세요. 개별 댓글 라우트에서는 사진을 생략합니다. 댓글 목록과 생성 라우트에는 어느 사진의 댓글인지 알아야 하므로 사진을 유지합니다.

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
| 메서드 | URI | 핸들러 |
| --- | --- | --- |
| `GET` | `/photos/{photo}/comments` | `photos::comments::index` |
| `GET` | `/photos/{photo}/comments/create` | `photos::comments::create` |
| `POST` | `/photos/{photo}/comments` | `photos::comments::store` |
| `GET` | `/comments/{comment}` | `photos::comments::show` |
| `GET` | `/comments/{comment}/edit` | `photos::comments::edit` |
| `PUT`, `PATCH` | `/comments/{comment}` | `photos::comments::update` |
| `DELETE` | `/comments/{comment}` | `photos::comments::destroy` |

<!-- Not every folder of handlers is a parent resource. For example, if you keep your admin pages in `src/http/handlers/admin/`, `resource!(admin::users)` would treat `admin` as a parent and route `/admin/{admin}/users`. In this situation, since `admin` isn't an actual resource, import the module and add the `/admin` prefix with a [group](#prefixes): -->
모든 핸들러 폴더가 부모 리소스인 것은 아닙니다. 예를 들어 관리 페이지를 `src/http/handlers/admin/`에 두면 `resource!(admin::users)`는 `admin`을 부모로 인식해 `/admin/{admin}/users` 라우트를 만듭니다. 이때 `admin`은 실제 리소스가 아니므로 모듈을 가져온 뒤 [group](#prefixes)으로 `/admin` 접두사를 추가하세요.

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
목록을 이루지 않는 리소스도 있습니다. 사용자는 프로필을 하나씩만 갖기 때문에 URI에 ID가 필요 없습니다. `/profile`은 로그인한 사용자의 프로필을, `/profile/edit`은 수정 폼을 보여 줍니다. URI에 ID가 없는 리소스를 등록하려면 `single`을 호출하세요.

```rust
resource!(profile).single();
```

<!-- With `show`, `edit`, and `update` handlers in the `profile` module, these routes will be registered: -->
`profile` 모듈에 `show`, `edit`, `update` 핸들러가 있으면 다음 라우트가 등록됩니다.

<!--
| Method | URI | Handler |
| --- | --- | --- |
| `GET` | `/profile` | `profile::show` |
| `GET` | `/profile/edit` | `profile::edit` |
| `PUT`, `PATCH` | `/profile` | `profile::update` |
-->
| 메서드 | URI | 핸들러 |
| --- | --- | --- |
| `GET` | `/profile` | `profile::show` |
| `GET` | `/profile/edit` | `profile::edit` |
| `PUT`, `PATCH` | `/profile` | `profile::update` |

<!-- A single resource may have any action except `index`, since there's only one of it to list. -->
단일 리소스는 목록에 표시할 항목이 하나뿐이므로 `index`를 제외한 모든 액션을 사용할 수 있습니다.

<a name="resource-middleware"></a>
<!-- ### Add middleware to some actions -->
### Add middleware to some actions

<!-- `resource!` returns the resource's routes, so you may add [middleware](middleware.md) to all of them with `middleware`, or to only some of their actions with `middleware_for`. To keep some actions from running one of the group's middleware, call `without_middleware_for`. In this example, anyone may browse the photos, but only a logged-in user with a verified email address may upload, change, or delete one: -->
`resource!`는 리소스의 라우트를 반환하므로 `middleware`로 모든 라우트에 [middleware](middleware.md)를 적용하거나 `middleware_for`로 특정 액션에만 적용할 수 있습니다. 일부 액션에서 그룹의 특정 미들웨어를 제외하려면 `without_middleware_for`를 호출하세요. 다음 예에서 사진은 누구나 볼 수 있지만 업로드, 수정, 삭제는 이메일 인증을 마치고 로그인한 사용자만 할 수 있습니다.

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
대체 라우트가 없으면 어떤 라우트와도 일치하지 않는 요청에는 `404` 페이지를 반환합니다. `fallback` 메서드로 이 요청을 처리할 라우트를 정의할 수 있습니다.

```rust
route.fallback(pages::not_found);
```

<!-- Your application's fallback, `async || laravel::abort(404)`, renders unknown pages with its Inertia [error page](errors.md#error-pages). A fallback in `src/routes/web.rs` runs the `web` middleware group, like the file's other routes. A fallback handles only URIs under its group's prefix, so, for example, a fallback in `src/routes/api.rs` handles `/api/..` and your web fallback handles everything else. You don't need to write an API fallback yourself: Laravel already answers unknown URIs under `/api` with a JSON `404`. -->
애플리케이션의 폴백인 `async || laravel::abort(404)`은 Inertia [error page](errors.md#error-pages)을 사용하여 알 수 없는 페이지를 렌더링합니다. `src/routes/web.rs`의 폴백은 해당 파일의 다른 라우트처럼 `web` 미들웨어 그룹을 실행합니다. 폴백은 해당 그룹의 접두사 아래에 있는 URI만 처리하므로, 예를 들어 `src/routes/api.rs`의 폴백은 `/api/..`를 처리하고 웹 폴백은 나머지를 모두 처리합니다. API 폴백은 직접 작성할 필요가 없습니다. Laravel이 이미 `/api` 아래의 알 수 없는 URI에 JSON `404`로 응답합니다.

<!-- A fallback handles `GET` and `HEAD` requests. Any other request to an unknown URI, such as a form posted to a page that doesn't exist, gets a `404` without running the fallback or its middleware. That way, a `POST` to a missing page gets a `404` rather than a `403` from CSRF protection. Under `/api`, that `404` is JSON too. -->
폴백은 `GET` 및 `HEAD` 요청을 처리합니다. 존재하지 않는 페이지에 폼을 제출하는 경우처럼 알 수 없는 URI에 대한 그 밖의 요청은 폴백이나 해당 미들웨어를 실행하지 않고 `404`를 반환합니다. 따라서 존재하지 않는 페이지에 대한 `POST` 요청은 CSRF 보호로 인한 `403` 대신 `404`를 반환합니다. `/api` 아래에서는 이 `404`도 JSON으로 반환됩니다.

<a name="static-files"></a>
<!-- Before a request reaches your fallback, Laravel serves a matching file from your `public` directory, if there is one. -->
요청이 폴백에 도달하기 전에 Laravel은 `public` 디렉터리에 일치하는 파일이 있으면 해당 파일을 제공합니다.

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses its value as the request method: -->
HTML 폼은 `GET`과 `POST` 요청만 보낼 수 있습니다. 폼에서 `PUT`, `PATCH`, `DELETE` 라우트를 호출하려면 숨겨진 `_method` 필드를 추가하세요. Laravel은 이 값을 요청 메서드로 사용합니다.

```html
<form action="/posts/1" method="POST">
    <input type="hidden" name="_method" value="DELETE">
    {{ csrf_field() }}
</form>
```

<!-- In a form that uploads files, put `_method` before your file inputs. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`. -->
파일을 업로드하는 폼에서는 파일 입력 필드 앞에 `_method`를 두세요. [Inertia](inertia.md)와 다른 JavaScript 클라이언트는 실제 `PUT`, `PATCH`, `DELETE` 요청을 보내므로 `_method`가 필요 없습니다.

<a name="accessing-the-current-route"></a>
<!-- ## Accessing the current route -->
## Accessing the current route

<!-- Sometimes code other than the handler needs to know which route matched, for example [middleware](middleware.md) that only applies to some pages. To read a domain or path parameter from the request, call `request.route`. It gives you the parameter as a string, or `None` when the route has no such parameter: -->
일부 페이지에만 적용되는 [middleware](middleware.md)처럼, 핸들러 이외의 코드에서 어떤 라우트가 매칭되었는지 알아야 할 때가 있습니다. 요청에서 도메인 또는 경로 매개변수를 읽으려면 `request.route`을 호출하세요. 매개변수를 문자열로 반환하며, 라우트에 해당 매개변수가 없으면 `None`을 반환합니다:

```rust
if let Some(account) = request.route("account") {
    tracing::info!(account, "Serving an account page");
}
```

<!-- If you need the parameter as another type (like a number), use `route_as` with that type instead. Like a handler's `Params`, it responds with a `404` when the value doesn't fit the type: -->
매개변수가 다른 타입(예: 숫자)으로 필요하다면, 대신 해당 타입과 함께 `route_as`을 사용하세요. 핸들러의 `Params`처럼, 값이 타입에 맞지 않으면 `404`으로 응답합니다:

```rust
let user_id: u64 = request.route_as("user")?;
```

<!-- The `current_route` method returns the route that matched the request, and `route_is` tells you whether a given handler handles it: -->
`current_route` 메서드는 요청과 일치한 라우트를 반환하고 `route_is`는 지정한 핸들러가 이 요청을 처리하는지 알려 줍니다.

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
전역 미들웨어는 라우팅 전에 실행되므로 그 안에서 `current_route()`는 `None`을 반환합니다. 라우트 미들웨어와 핸들러에서는 일치한 라우트에 접근할 수 있습니다.

<a name="cors"></a>
<!-- ## CORS -->
## CORS

<!-- When JavaScript on another domain calls your application, such as a single-page app calling your API, browsers first ask whether you allow it. Laravel answers these cross-origin resource sharing (CORS) requests for you, using the `cors` section of your [configuration](configuration.md). By default, any origin may call routes under `api/*`. -->
다른 도메인의 JavaScript가 애플리케이션을 호출할 때, 예를 들어 단일 페이지 앱이 API를 호출할 때 브라우저는 먼저 호출을 허용하는지 확인합니다. Laravel은 [configuration](configuration.md)의 `cors` 항목을 사용해 이러한 교차 출처 리소스 공유(CORS) 요청에 응답합니다. 기본적으로 모든 출처에서 `api/*` 아래의 라우트를 호출할 수 있습니다.

<!-- To change who may call your application, edit your application's `src/config/cors.rs` [configuration file](configuration.md#config-files). This example adds a `webhooks/*` path, allows only `https://app.example.com`, and lets requests carry cookies: -->
애플리케이션을 호출할 수 있는 출처를 변경하려면 `src/config/cors.rs` [configuration file](configuration.md#config-files)을 편집하세요. 다음 예는 `webhooks/*` 경로를 추가하고 `https://app.example.com`만 허용하며, 요청에 쿠키를 실을 수 있게 합니다.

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
| 필드 | 허용하는 항목 | 기본값 |
| --- | --- | --- |
| `paths` | 교차 출처 요청에 응답하는 경로. 여기서 `*`는 와일드카드입니다 | `api/*` |
| `origins` | 애플리케이션을 호출할 수 있는 출처. 여기서 `*`는 와일드카드입니다: `https://*.example.com` | 모두 |
| `origin_patterns` | 다른 출처에 대한 정규 표현식: `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | 없음 |
| `methods` | 사용할 수 있는 메서드 | 모두 |
| `headers` | 전송할 수 있는 요청 헤더 | 모두 허용 |
| `exposed_headers` | 해당 JavaScript가 읽을 수 있는 응답 헤더 | 없음 |
| `max_age` | 브라우저가 프리플라이트 응답을 캐시할 수 있는 기간 | 없음 |
| `credentials` | 요청에 쿠키를 포함할 수 있는지 여부 | `false` |

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- Your application answers health checks from load balancers and uptime monitors at `/up`, set in `src/app.rs`: -->
애플리케이션은 `src/app.rs`에서 설정한 `/up`로 로드 밸런서와 가동 시간 모니터의 상태 확인 요청에 응답합니다.

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

<!-- It responds with a `200` once your application has booted, and a `503` if it couldn't (for example, when a package's boot check failed). It runs before any middleware, so probes by IP address work. -->
애플리케이션이 부팅되면 `200`으로 응답하고, 부팅하지 못하면(예를 들어 패키지의 부팅 검사에 실패한 경우) `503`으로 응답합니다. 모든 미들웨어보다 먼저 실행되므로 IP 주소를 통한 상태 확인도 작동합니다.

<!-- The health route doesn't check your database. If your application shouldn't serve requests while its database is down, query the database in a `booted` callback in `src/app.rs`. If the query fails, the application doesn't start: -->
상태 확인 라우트는 데이터베이스를 검사하지 않습니다. 데이터베이스가 중단된 동안 애플리케이션이 요청을 처리해서는 안 된다면, `src/app.rs`의 `booted` 콜백에서 데이터베이스를 쿼리하세요. 쿼리가 실패하면 애플리케이션이 시작되지 않습니다:

```rust
use laravel::db;

Application::configure()
    .booted(async |_| {
        db::query!("SELECT 1").statement().await?;

        Ok(())
    })
```
