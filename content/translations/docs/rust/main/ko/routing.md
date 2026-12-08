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
애플리케이션이 응답하는 모든 요청은 메서드와 URI를 처리 코드에 연결하는 라우트에서 시작됩니다. 가장 기본적인 라우트는 URI와 클로저를 받습니다.

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/greeting", async || "Hello World");
}
```

<!-- Most routes point at a [handler](handlers.md) in `src/http/handlers` instead. A handler's arguments are extractors, such as the [request](requests.md), a [service](container.md), or [route parameters](#route-parameters), and its return value is a [response](responses.md): -->
대부분의 라우트는 `src/http/handlers`에 있는 [handler](handlers.md)를 가리킵니다. 핸들러는 [request](requests.md), [service](container.md), [route parameters](#route-parameters) 등의 추출기를 인수로 받고 [response](responses.md)를 반환합니다.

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
라우트 파일은 `Router`를 받는 함수입니다. 애플리케이션 기본 골격은 라우트 파일을 `src/routes`에 두고 `src/app.rs`에서 등록합니다.

```rust
Application::configure()
    .with_routing(|routing, _| {
        routing
            .web(routes::web::routes)
            .api(routes::api::routes);
    })
```

<!-- For most applications, you'll start by defining routes in `src/routes/web.rs`. Routes registered with `web` run the `web` [middleware group](middleware.md#middleware-groups), which provides sessions, encrypted cookies, and [CSRF protection](csrf.md). -->
대부분의 애플리케이션에서는 먼저 `src/routes/web.rs`에서 라우트를 정의합니다. `web`으로 등록한 라우트는 세션, 암호화된 쿠키, [CSRF protection](csrf.md)를 제공하는 `web` [middleware group](middleware.md#middleware-groups)을 실행합니다.

<!-- If your application also offers an API, such as one that a mobile app calls, define those routes in `src/routes/api.rs`. Routes registered with `api` are stateless and run the `api` middleware group. Laravel prefixes their URIs with `/api`, so a route for `/users` responds to `/api/users`. You may change the prefix with `api_prefix`: -->
모바일 앱에서 호출하는 API처럼 애플리케이션이 API도 제공한다면 해당 라우트는 `src/routes/api.rs`에 정의하세요. `api`로 등록한 라우트는 상태를 유지하지 않으며 `api` 미들웨어 그룹을 실행합니다. Laravel은 URI에 `/api`를 붙이므로 `/users` 라우트는 `/api/users`에 응답합니다. 접두사는 `api_prefix`로 변경할 수 있습니다.

```rust
routing.api(routes::api::routes).api_prefix("/api/v1");
```

<!-- To register a route file that runs neither group, use `routes`. You may call `web`, `api`, and `routes` more than once, to split your routes across several files. -->
두 그룹 모두 실행하지 않는 라우트 파일을 등록하려면 `routes`를 사용하세요. `web`, `api`, `routes`를 여러 번 호출하면 라우트를 여러 파일로 나눌 수 있습니다.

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

<!-- The destination may use the route's parameters, so an old URL can keep working after you rename it: -->
리디렉션 대상에서도 라우트 매개변수를 사용할 수 있으므로 URL 이름을 바꾼 후에도 이전 URL이 작동하게 할 수 있습니다.

```rust
route.permanent_redirect("/posts/{post}", "/articles/{post}");
route.permanent_redirect("/blog/{*slug}", "https://blog.example.com/{*slug}");
```

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- A route that only renders a [view](views.md) or an [Inertia](inertia.md) page doesn't need a handler. Use `view` with the view's name, or `inertia` with the page component: -->
[view](views.md)나 [Inertia](inertia.md) 페이지를 렌더링만 하는 라우트에는 핸들러가 필요 없습니다. 뷰 이름을 `view`에 전달하거나 페이지 컴포넌트를 `inertia`에 전달하세요.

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
cargo run -- route:list
```

<!-- Add `-v` to see each route's middleware, `--json` for machine-readable output, and `--path=admin` or `--handler=users` to filter the list. -->
각 라우트의 미들웨어를 보려면 `-v`를, 기계가 읽을 수 있는 출력을 원하면 `--json`을 추가하세요. 목록을 필터링하려면 `--path=admin`나 `--handler=users`를 추가하세요.

<a name="checking-your-routes"></a>
<!-- Laravel checks your routes when the application starts. If two routes share a method and URI, or a route is invalid, the application stops and lists every problem: -->
Laravel은 애플리케이션이 시작할 때 라우트를 검사합니다. 두 라우트가 같은 메서드와 URI를 사용하거나 잘못된 라우트가 있으면 애플리케이션을 중단하고 모든 문제를 나열합니다.

```text
the application's routes are invalid:
  - `GET /` is registered twice: by app::http::handlers::welcome::show and by app::http::handlers::home::index
```

<!-- Your tests create the application too, so a mistake in your routes fails your tests. -->
테스트도 애플리케이션을 생성하므로 라우트에 오류가 있으면 테스트가 실패합니다.

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the URI, such as a user's ID, define a route parameter in braces: -->
사용자 ID처럼 URI의 한 세그먼트를 가져오려면 중괄호 안에 라우트 매개변수를 정의하세요.

```rust
route.get("/users/{user}", users::show);
route.get("/posts/{post}/comments/{comment}", comments::show);
```

<!-- Handlers receive parameters with the `Params` extractor, which parses each one into the type you give it, such as `u64` or `String`. Several parameters arrive as a tuple, in the order the URI names them: -->
핸들러는 `Params` 추출기로 매개변수를 받습니다. 추출기는 각 매개변수를 `u64`나 `String`처럼 지정한 타입으로 파싱합니다. 매개변수가 여러 개면 URI에 나오는 순서대로 튜플로 전달됩니다.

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
`u64` 타입에 `/users/taylor`가 들어오는 경우처럼 값이 해당 타입으로 파싱되지 않으면 요청에 `404`로 응답하며 핸들러는 실행되지 않습니다.

> [!NOTE]
> `Params`를 사용하세요. Axum의 `Path`는 선택적 매개변수를 처리하지 못하며, `Path`는 잘못된 값에 대해 `404` 대신 일반 텍스트 `400`으로 응답합니다.

<!-- A wildcard parameter, written `{*path}`, captures the rest of the URI, including its slashes: -->
`{*path}`로 표기하는 와일드카드 매개변수는 슬래시를 포함한 나머지 URI 전체를 가져옵니다.

```rust
route.get("/files/{*path}", files::show);
```

<!-- When several routes match a URI, the most specific one wins, whatever order you register them in. So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. -->
여러 라우트가 URI에 일치하면 등록 순서와 무관하게 가장 구체적인 라우트가 우선합니다. 따라서 `/users/{user}`를 먼저 등록했더라도 `/users/create` 요청은 `/users/create` 라우트로 연결됩니다.

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the URI: -->
매개변수 이름에 `?`를 붙이면 해당 세그먼트를 생략할 수 있습니다. 선택적 매개변수는 URI 끝에 와야 합니다.

```rust
route.get("/archive/{year?}/{month?}", archive::show);
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. Receive optional parameters in a struct with `Option` fields, and choose defaults in your handler: -->
이 라우트는 `/archive`, `/archive/2026`, `/archive/2026/10`와 일치합니다. 선택적 매개변수를 `Option` 필드가 있는 구조체로 받고 핸들러에서 기본값을 정하세요.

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
튜플을 사용해도 됩니다. 각 선택적 매개변수를 `Option`으로 지정하면 되므로 `/archive/{year}/{month?}`에는 `Params<(u16, Option<u8>)>`가 맞습니다.

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter that doesn't parse into its type is a `404`, so the type you choose is also the parameter's constraint. To accept only a fixed set of values, such as the categories of a store, receive the parameter as an enum: -->
지정한 타입으로 파싱할 수 없는 매개변수에는 `404`로 응답하므로 타입 자체가 매개변수의 제약 조건이 됩니다. 상점의 카테고리처럼 정해진 값만 허용하려면 매개변수를 열거형으로 받으세요.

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
이 핸들러를 `/categories/{category}`에 등록하면 `/categories/songs`는 핸들러로 연결되고 `/categories/podcasts`에는 `404`로 응답합니다.

<a name="records-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a model's key, such as the post's ID in `/posts/{post}`, take the [model](models.md#route-model-binding) as a handler argument. Laravel finds the post before your handler runs, and responds with a `404` when there's none: -->
`/posts/{post}`의 게시물 ID처럼 매개변수에 모델 키가 들어 있다면 핸들러 인수로 [model](models.md#route-model-binding)을 받으세요. Laravel은 핸들러 실행 전에 게시물을 조회하고, 없으면 `404`로 응답합니다.

```rust
use crate::models::Post;

pub async fn show(post: Post) -> String {
    post.title
}
```

<!-- To find the post by another field, name it after a colon, as in `/blog/{post:slug}`. See [Customizing the key](models.md#customizing-the-key). -->
다른 필드로 게시물을 찾으려면 `/blog/{post:slug}`처럼 콜론 뒤에 필드 이름을 적으세요. [Customizing the key](models.md#customizing-the-key)를 참고하세요.

<!-- To find a model outside a handler's arguments, such as in middleware, call `request.model` with the parameter's name: -->
미들웨어처럼 핸들러 인수 외부에서 모델을 찾으려면 매개변수 이름을 전달해 `request.model`을 호출하세요.

```rust
let post: Post = request.model("post").await?;
```

<a name="routes-are-identified-by-their-handlers"></a>
<!-- ## Linking to routes -->
## Linking to routes

<!-- Routes don't have names. Instead, you link to a route by its handler, the function you registered it with. In a handler or middleware, pass the handler and its parameters to `url::route` or `Redirect::route`: -->
라우트에는 이름이 없습니다. 라우트를 등록할 때 지정한 함수, 즉 핸들러를 통해 링크합니다. 핸들러나 미들웨어에서 `url::route` 또는 `Redirect::route`에 핸들러와 매개변수를 전달하세요.

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // http://localhost/users/1

let redirect = Redirect::route(users::show, 1);
```

<!-- When a route's URI changes, every link follows. When you rename or remove its handler, every link to it fails to compile. Templates name the handler's path as `route:list` prints it, such as `{{ route("users::show", user) }}`. See [URL generation](urls.md). -->
라우트의 URI를 바꾸면 모든 링크가 새 URI를 따릅니다. 핸들러 이름을 바꾸거나 삭제하면 그 핸들러를 가리키는 모든 링크에서 컴파일 오류가 발생합니다. 템플릿에서는 `{{ route("users::show", user) }}`처럼 `route:list`의 출력 표기대로 핸들러 경로를 지정합니다. [URL generation](urls.md)을 참고하세요.

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Route groups let many routes share attributes, such as a prefix or middleware, without repeating them on each route. Groups nest. A nested group adds its prefix to its parent's, and its routes run both groups' middleware. -->
라우트 그룹을 사용하면 접두사나 미들웨어 같은 속성을 각 라우트에 반복하지 않고 공유할 수 있습니다. 그룹은 중첩할 수 있습니다. 내부 그룹의 접두사는 부모 그룹의 접두사 뒤에 붙고 그 안의 라우트는 두 그룹의 미들웨어를 모두 실행합니다.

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

<!-- You may assign middleware to a single route, too: -->
개별 라우트에도 미들웨어를 지정할 수 있습니다.

```rust
route.get("/profile", profile::show).middleware(Authenticate);
```

<!-- To keep a middleware from running on a group's routes, even one from the `web` or `api` group, call `without_middleware` before `group`, as [Excluding middleware](middleware.md#excluding-middleware) describes. -->
그룹의 라우트에서 특정 미들웨어를 제외하려면 [Excluding middleware](middleware.md#excluding-middleware)의 설명대로 `group` 전에 `without_middleware`를 호출하세요. `web` 또는 `api` 그룹에서 제공하는 미들웨어도 제외할 수 있습니다.

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application: -->
`domain`을 사용하면 그룹을 특정 호스트로 제한할 수 있습니다. 멀티테넌트 애플리케이션의 고객별 계정처럼 호스트의 일부를 도메인 매개변수로 받을 수 있습니다.

```rust
route.domain("admin.example.com").group(|route| {
    route.get("/dashboard", admin::dashboard);
});

route.domain("{account}.example.com").group(|route| {
    route.get("/users/{user}", users::show);
});
```

<!-- The second group matches `acme.example.com/users/42`. Domain parameters come before path parameters, so the handler takes `Params<(String, u64)>`, or a struct with fields `account: String` and `user: u64`. -->
두 번째 그룹은 `acme.example.com/users/42`와 일치합니다. 도메인 매개변수가 경로 매개변수보다 먼저 오므로 핸들러는 `Params<(String, u64)>` 또는 `account: String`와 `user: u64` 필드가 있는 구조체를 받습니다.

<!-- Routes with a domain take precedence over routes without one. Among routes with a domain, the first one registered wins, so register specific hosts before patterns such as `{account}.example.com`. -->
도메인이 지정된 라우트가 도메인이 없는 라우트보다 우선합니다. 도메인이 지정된 라우트끼리는 먼저 등록한 라우트가 우선하므로 `{account}.example.com` 같은 패턴보다 특정 호스트를 먼저 등록하세요.

> [!WARNING]
> 도메인 라우팅으로 [trusted hosts](middleware.md#trusting-hosts)가 변경되지는 않습니다. `APP_URL`와 그 하위 도메인 외의 도메인에서 서비스할 경우 해당 도메인도 신뢰하도록 설정하세요.

<!-- See [URL generation](urls.md#domain-parameters) for linking to domain routes. -->
도메인 라우트로 링크하는 방법은 [URL generation](urls.md#domain-parameters)을 참고하세요.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `with_head` gives a route or a group its [head metadata](head.md), such as its title: -->
`with_head`로 제목 등 라우트나 그룹의 [head metadata](head.md)를 설정할 수 있습니다.

```rust
use laravel::head::{Head, Robots};

route.get("/", welcome::show).with_head(Head::new().title("Welcome"));

route.with_head(Head::new().robots(Robots::None)).prefix("/admin").group(|route| {
    route.get("/dashboard", admin::dashboard).with_head(Head::new().title("Dashboard"));
});
```

<!-- A route's metadata wins over its groups', and a handler's `head::merge` wins over both. -->
라우트의 메타데이터는 그룹의 메타데이터보다 우선하고, 핸들러에서 지정한 `head::merge`는 둘 모두보다 우선합니다.

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Many models in an application, such as a `Photo`, need the same routes: one to list them, others to create, show, update, and delete one. Instead of registering each route, write a module of [handlers](handlers.md) named after those actions, and register the module with `resource!`: -->
`Photo`처럼 목록 조회, 생성, 상세 조회, 수정, 삭제에 같은 라우트 구성이 필요한 모델이 많습니다. 각 라우트를 개별 등록하는 대신 액션의 이름을 딴 [handlers](handlers.md)를 모듈에 작성하고 `resource!`로 등록하세요.

```rust
use laravel::routing::resource;

use crate::http::handlers::photos;

pub fn routes(route: &mut Router) {
    resource!(photos);
}
```

<!-- Each public function in `photos` that has an action's name gets that action's route: -->
`photos` 안에서 액션 이름을 가진 각 공개 함수에 그 액션의 라우트가 할당됩니다.

<!-- | Method | URI | Handler | | --- | --- | --- | | `GET` | `/photos` | `photos::index` | | `GET` | `/photos/create` | `photos::create` | | `POST` | `/photos` | `photos::store` | | `GET` | `/photos/{photo}` | `photos::show` | | `GET` | `/photos/{photo}/edit` | `photos::edit` | | `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` | | `DELETE` | `/photos/{photo}` | `photos::destroy` | -->
| 메서드 | URI | 핸들러 |
| --- | --- | --- |
| `GET` | `/photos` | `photos::index` |
| `GET` | `/photos/create` | `photos::create` |
| `POST` | `/photos` | `photos::store` |
| `GET` | `/photos/{photo}` | `photos::show` |
| `GET` | `/photos/{photo}/edit` | `photos::edit` |
| `PUT`, `PATCH` | `/photos/{photo}` | `photos::update` |
| `DELETE` | `/photos/{photo}` | `photos::destroy` |

<!-- A module without `create` or `edit`, such as an API module, gets only the other routes. `resource!` ignores the module's other functions, so register one such as `publish` yourself with `route.post(..)`. The routes are ordinary routes, so handlers take `Params<u64>` for the photo, and `url::route(photos::show, photo.id)` links to them. -->
API 모듈처럼 `create`나 `edit`이 없는 모듈에는 나머지 라우트만 등록됩니다. `resource!`는 모듈 안의 다른 함수를 무시하므로 `publish` 같은 함수는 `route.post(..)`로 직접 등록하세요. 이 라우트도 일반 라우트이므로 핸들러는 사진에 대해 `Params<u64>`를 받고 `url::route(photos::show, photo.id)`로 링크할 수 있습니다.

<!-- `resource!` registers the routes on the variable named `route`, so call it where the router has that name, as it does in route files and group closures. -->
`resource!`는 이름이 `route`인 변수에 라우트를 등록합니다. 따라서 라우트 파일이나 그룹 클로저처럼 라우터 변수의 이름이 그와 같은 곳에서 호출하세요.

<!-- The resource's name comes from the module's name, with underscores written as dashes, so `blog_posts` routes `/blog-posts/{blog_post}`. The parameter is the singular of the name, so `photos` has `{photo}` and `categories` has `{category}`. To choose another parameter, call `parameters`: -->
리소스 이름은 모듈 이름의 밑줄을 하이픈으로 바꿔 만듭니다. 따라서 `blog_posts`는 `/blog-posts/{blog_post}`에 해당합니다. 매개변수 이름은 리소스 이름의 단수형이므로 `photos`에는 `{photo}`가, `categories`에는 `{category}`가 사용됩니다. 다른 매개변수를 지정하려면 `parameters`를 호출하세요.

```rust
resource!(users).parameters([("users", "admin_user")]); // /users/{admin_user}
```

<a name="partial-resources"></a>
<!-- ### Register only some actions -->
### Register only some actions

<!-- To register some of a module's actions, list them like a `use` declaration. To leave a few out, call `except`: -->
모듈의 일부 액션만 등록하려면 `use` 선언처럼 나열하세요. 몇몇 액션을 제외하려면 `except`를 호출하세요.

```rust
use laravel::routing::{Action, resource};

resource!(invoices::{index, show});
resource!(photos).except([Action::Create, Action::Edit]);
```

<a name="nested-resources"></a>
<!-- ### Nest a resource in its parent's module -->
### Nest a resource in its parent's module

<!-- A resource that belongs to another one, such as a photo's comments, lives in its parent's module, in `src/http/handlers/photos/comments.rs`. Its URIs start with the parent's URI: -->
사진의 댓글처럼 다른 리소스에 속하는 리소스는 부모 모듈 안의 `src/http/handlers/photos/comments.rs`에 둡니다. 해당 URI는 부모의 URI로 시작합니다.

```rust
resource!(photos::comments);
// GET /photos/{photo}/comments, GET /photos/{photo}/comments/{comment}, ...
```

<!-- Handlers receive both parameters, as `Params<(u64, u64)>`. If a comment's ID is enough to find the comment, call `shallow`. The routes for one comment then leave out the photo, while listing, creating, and storing keep it: -->
핸들러는 두 매개변수를 `Params<(u64, u64)>`로 받습니다. 댓글 ID만으로 댓글을 찾을 수 있다면 `shallow`를 호출하세요. 그러면 개별 댓글의 라우트에서는 사진을 생략하고 목록, 생성 폼, 저장 라우트에는 유지합니다.

```rust
resource!(photos::comments).shallow();
// GET /photos/{photo}/comments, POST /photos/{photo}/comments,
// GET /comments/{comment}, DELETE /comments/{comment}
```

<!-- Each module after `handlers` adds a level of nesting, so `resource!(admin::users)` routes `/admin/{admin}/users`. If a folder such as `admin` only groups handlers, import the module inside it, and add the prefix with a group: -->
`handlers` 다음의 모듈마다 중첩 단계가 하나씩 추가되므로 `resource!(admin::users)`는 `/admin/{admin}/users`를 등록합니다. `admin`처럼 단순히 핸들러를 묶는 폴더라면 그 안의 모듈을 가져오고 그룹으로 접두사를 추가하세요.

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
로그인한 사용자의 프로필처럼 한 개만 존재하는 리소스는 URI에서 개별 항목을 지정하지 않습니다. 이 리소스에서 `single`을 호출하세요. 단일 리소스는 `index`를 제외한 모든 액션을 지원합니다.

```rust
resource!(profile).single();
// GET /profile, GET /profile/edit, PUT and PATCH /profile
```

<a name="resource-middleware"></a>
<!-- ### Add middleware to some actions -->
### Add middleware to some actions

<!-- `resource!` returns the resource's routes. Add [middleware](middleware.md) to all of them with `middleware`, or to some actions with `middleware_for`. To opt some actions out of a group's middleware, call `without_middleware_for`: -->
`resource!`는 리소스의 라우트를 반환합니다. `middleware`로 모든 라우트에 [middleware](middleware.md)를 적용하거나 `middleware_for`로 일부 액션에만 적용하세요. 일부 액션에서 그룹의 미들웨어를 제외하려면 `without_middleware_for`를 호출하세요.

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
대체 라우트가 없으면 어떤 라우트와도 일치하지 않는 요청에는 `404` 페이지를 반환합니다. `fallback` 메서드로 이 요청을 처리할 라우트를 정의할 수 있습니다.

```rust
route.fallback(pages::not_found);
```

<!-- The application skeleton's fallback, `async || laravel::abort(404)`, renders unknown pages with its Inertia [error page](errors.md#error-pages). A fallback in your web route file runs the `web` middleware group, like the file's other routes. A fallback handles only URIs under its group's prefix, so your API's fallback handles `/api/..` and your web fallback handles everything else. -->
애플리케이션 기본 골격의 대체 라우트 `async || laravel::abort(404)`는 알 수 없는 페이지를 Inertia의 [error page](errors.md#error-pages)로 렌더링합니다. 웹 라우트 파일의 대체 라우트는 같은 파일의 다른 라우트처럼 `web` 미들웨어 그룹을 실행합니다. 대체 라우트는 소속 그룹의 접두사 아래에 있는 URI만 처리하므로 API 대체 라우트는 `/api/..`를, 웹 대체 라우트는 그 밖의 요청을 처리합니다.

<a name="static-files"></a>
<!-- Before a request reaches your fallback, Laravel serves a matching file from your `public` directory, if there is one. -->
`public` 디렉터리에 요청과 일치하는 파일이 있으면 Laravel은 대체 라우트에 요청을 전달하기 전에 해당 파일을 제공합니다.

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses its value as the request method, and the form still needs its [CSRF token](csrf.md): -->
HTML 폼은 `GET`과 `POST` 요청만 보낼 수 있습니다. 폼에서 `PUT`, `PATCH`, `DELETE` 라우트를 호출하려면 숨겨진 `_method` 필드를 추가하세요. Laravel은 이 값을 요청 메서드로 사용합니다. 이때도 폼에는 [CSRF token](csrf.md)이 필요합니다.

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

<!-- Sometimes code other than the handler needs to know which route matched, such as [middleware](middleware.md) that only applies to some pages. To read a domain or path parameter from the request, call `request.route("user")`, which returns `None` when the parameter is absent. To parse a parameter as `Params` does, use `request.route_as::<u64>("user")?`. -->
일부 페이지에만 적용하는 [middleware](middleware.md)처럼 핸들러 외부의 코드에서 일치한 라우트를 알아야 할 때가 있습니다. 요청에서 도메인 또는 경로 매개변수를 읽으려면 `request.route("user")`를 호출하세요. 해당 매개변수가 없으면 `None`을 반환합니다. `Params`처럼 매개변수를 파싱하려면 `request.route_as::<u64>("user")?`를 사용하세요.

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

<!-- When JavaScript on another domain calls your application, such as a single-page app calling your API, browsers first ask whether you allow it. Laravel answers these cross-origin resource sharing (CORS) requests for you, using the `cors` section of your [configuration](configuration.md). By default, any origin may call routes under `api/*`, and no other routes. -->
다른 도메인의 JavaScript가 애플리케이션을 호출할 때, 예를 들어 단일 페이지 앱이 API를 호출할 때 브라우저는 먼저 호출을 허용하는지 확인합니다. Laravel은 [configuration](configuration.md)의 `cors` 항목을 사용해 이러한 교차 출처 리소스 공유(CORS) 요청에 응답합니다. 기본적으로 모든 출처에서 `api/*` 아래의 라우트만 호출할 수 있습니다.

<!-- To change who may call your application, edit the `cors` section in the skeleton's `src/config/cors.rs` [config file](configuration.md#config-files). This version adds a `webhooks/*` path, allows only `https://app.example.com`, and lets requests carry cookies. The other fields keep the skeleton's values: -->
애플리케이션을 호출할 수 있는 출처를 변경하려면 기본 골격의 `src/config/cors.rs` [config file](configuration.md#config-files)에 있는 `cors` 항목을 수정하세요. 다음 예는 `webhooks/*` 경로를 추가하고 `https://app.example.com`만 허용하며, 요청에 쿠키를 실을 수 있게 합니다. 나머지 필드는 기본 골격의 값을 유지합니다.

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
| 필드 | 허용 범위 | 기본값 |
| --- | --- | --- |
| `paths` | 교차 출처 요청에 응답할 경로. `*`는 와일드카드 | `api/*` |
| `origins` | 애플리케이션을 호출할 수 있는 출처. `*`는 와일드카드이며, 예를 들면 `https://*.example.com` | 모두 |
| `origin_patterns` | 다른 출처를 지정하는 정규 표현식. 예를 들면 `OriginPattern::new(r"https://pr-\d+\.preview\.dev")` | 없음 |
| `methods` | 사용할 수 있는 메서드 | 모두 |
| `headers` | 보낼 수 있는 요청 헤더 | 모두 |
| `exposed_headers` | JavaScript에서 읽을 수 있는 응답 헤더 | 없음 |
| `max_age` | 브라우저가 사전 요청(preflight) 응답을 캐시할 수 있는 기간 | 없음 |
| `credentials` | 요청에 쿠키를 포함할 수 있는지 여부 | `false` |

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- The application skeleton answers health checks from load balancers and uptime monitors at `/up`, set in `src/app.rs`: -->
애플리케이션 기본 골격은 `src/app.rs`에서 설정한 `/up`로 로드 밸런서와 가동 시간 모니터의 상태 확인 요청에 응답합니다.

```rust
.with_routing(|routing, _| {
    routing
        .web(routes::web::routes)
        .api(routes::api::routes)
        .health("/up");
})
```

<!-- It responds with a `200` once your application has booted, and a `503` if it couldn't, such as when a provider's `boot` failed. It runs before any middleware, so probes by IP address work. -->
애플리케이션이 부팅되면 `200`으로 응답하고 프로바이더의 `boot` 실패 등으로 부팅할 수 없으면 `503`으로 응답합니다. 모든 미들웨어보다 먼저 실행되므로 IP 주소로 상태를 확인할 수도 있습니다.

<!-- The health route doesn't check your database. Laravel builds services on first use, so a database that's down fails the requests that need it, not the health check. If your application shouldn't serve requests without its database, query it while booting. A failed query stops the application from starting: -->
상태 확인 라우트는 데이터베이스를 검사하지 않습니다. Laravel은 서비스를 처음 사용할 때 생성하므로 데이터베이스가 중단되면 데이터베이스가 필요한 요청은 실패하지만 상태 확인은 계속 성공할 수 있습니다. 데이터베이스가 없을 때 애플리케이션이 요청을 처리하지 않아야 한다면 부팅 중에 데이터베이스에 쿼리를 실행하세요. 쿼리가 실패하면 애플리케이션이 시작되지 않습니다.

```rust
use laravel::db;

Application::configure()
    .booted(async |_| {
        db::query!("SELECT 1").statement().await?;

        Ok(())
    })
```
