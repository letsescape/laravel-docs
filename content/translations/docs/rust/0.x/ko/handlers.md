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
라우트 파일의 클로저에 모든 요청 처리 코드를 작성하는 대신 핸들러로 정리할 수 있습니다. 핸들러는 요청을 처리하는 비동기 함수이며, 관련 핸들러는 한 모듈에 모읍니다. 예를 들어 `posts` 모듈에 블로그 게시물의 목록 조회, 상세 조회, 생성 핸들러를 둘 수 있습니다. 애플리케이션은 이 모듈을 `src/http/handlers` 디렉터리에 보관합니다.

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler asks for what it needs through its arguments, and returns a [response](responses.md). For example, here's a `posts` module in `src/http/handlers/posts.rs`. Its `index` handler lists every post, `show` displays a single post, and `store` creates a post from a submitted form: -->
핸들러는 인수로 필요한 값을 요청하고 [response](responses.md)를 반환합니다. 예를 들어 다음은 `src/http/handlers/posts.rs`의 `posts` 모듈입니다. `index` 핸들러는 모든 게시물을 나열하고, `show`는 게시물 하나를 표시하며, `store`는 제출한 폼으로 게시물을 생성합니다.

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
각 핸들러는 필요한 인자만 받으며, 요청이 들어오면 Laravel이 해당 인자를 제공합니다:

<!--
- `show` takes the [post that the route's URI names](models.md#route-model-binding), for example post 42 for `/posts/42`. If no post has that ID, Laravel responds with a `404` page, and `show` never runs.
- `store` takes the form's input after it has been [validated](validation.md). If the input is invalid, Laravel sends the user back to the form with the errors. Otherwise, `store` creates the post and redirects to the new post's page.
-->
- `show`는 [post that the route's URI names](models.md#route-model-binding)을 받습니다. 예를 들어 `/posts/42`의 경우 게시물 42를 받습니다. 해당 ID를 가진 게시물이 없으면 Laravel은 `404` 페이지로 응답하며, `show`는 실행되지 않습니다.
- `store`는 [validated](validation.md)된 폼 입력을 받습니다. 입력이 유효하지 않으면 Laravel은 오류와 함께 사용자를 폼으로 돌려보냅니다. 그렇지 않으면 `store`는 게시물을 생성하고 새 게시물 페이지로 리디렉션합니다.

<!-- Each handler returns a `laravel::Result`, so it may use `?` on any error. When a handler returns an error, Laravel [renders](errors.md) the error as a response, like an error page. -->
각 핸들러는 `laravel::Result`를 반환하므로 모든 오류에 `?`를 사용할 수 있습니다. 핸들러가 오류를 반환하면 Laravel은 오류를 오류 페이지와 같은 응답으로 [renders](errors.md)합니다.

<!-- Once you've written a module, declare it in `src/http/handlers/mod.rs`, so your route files can use its handlers: -->
모듈을 작성한 후에는 라우트 파일에서 해당 모듈의 핸들러를 사용할 수 있도록 `src/http/handlers/mod.rs`에 선언하세요:

```rust
pub mod posts;
```

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file like `src/routes/web.rs`. When a request matches the route's URI, Laravel builds the handler's arguments from the request and calls the handler: -->
핸들러를 작성한 후에는 `src/routes/web.rs`와 같은 라우트 파일에서 라우트가 해당 핸들러를 가리키도록 설정하세요. 요청이 라우트의 URI와 일치하면 Laravel은 요청에서 핸들러의 인자를 구성하고 핸들러를 호출합니다:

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
각 라우트는 핸들러로 식별되므로, 핸들러를 지정하여 라우트에 연결되는 링크를 만듭니다. 예를 들어 `route!(posts::show, &post)?`는 게시물의 URL(`http://example.com/posts/42`)을 반환합니다. 자세한 내용은 라우팅 가이드의 [linking to routes](routing.md#routes-are-identified-by-their-handlers) 섹션을 참고하세요.

<!-- Some handlers should only run for certain users; for example, only logged-in users should be able to create posts. To check the request before the handler runs, attach a [middleware](middleware.md) to the handler's route. For example, `Authenticate` redirects guests to your login page: -->
일부 핸들러는 특정 사용자에 대해서만 실행되어야 합니다. 예를 들어 로그인한 사용자만 게시물을 생성할 수 있어야 합니다. 핸들러가 실행되기 전에 요청을 확인하려면 핸들러의 라우트에 [middleware](middleware.md)를 연결하세요. 예를 들어 `Authenticate`는 게스트를 로그인 페이지로 리디렉션합니다:

```rust
use laravel::auth::Authenticate;

route.post("/posts", posts::store).middleware(Authenticate);
```

<!-- Many modules hold the same set of handlers: `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `resource!(posts)`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
많은 모듈에는 모델을 나열하고 생성, 조회, 변경, 삭제하는 `index`, `create`, `store`, `show`, `edit`, `update`, `destroy` 핸들러가 공통으로 있습니다. 각각 라우트를 등록하는 대신 `resource!(posts)`로 한 번에 등록할 수 있습니다. 자세한 내용은 라우팅 가이드의 [resource routes](routing.md#resource-routes) 절을 참고하세요.

<a name="handler-arguments"></a>
<!-- ## Handler arguments -->
## Handler arguments

<!-- A handler may take any number of arguments. Each argument is an extractor: a type that Laravel builds from the request before it calls your handler. If Laravel can't build an argument, it responds without calling the handler. For example, it responds with a `404` when a post doesn't exist, and redirects back to the form when the input is invalid. -->
핸들러는 개수에 제한 없이 인수를 받을 수 있습니다. 각 인수는 추출기이며, Laravel이 핸들러를 호출하기 전에 요청에서 구성하는 타입입니다. 인수를 구성할 수 없으면 Laravel은 핸들러를 호출하지 않고 응답합니다. 예를 들어 게시물이 없으면 `404`로 응답하고 입력이 유효하지 않으면 폼으로 리다이렉트합니다.

<!-- These are the arguments handlers take most often: -->
핸들러가 가장 자주 받는 인자는 다음과 같습니다:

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
| 인자 | 설명 |
| --- | --- |
| 모델(예: `Post`) | 해당 모델의 이름을 딴 [route parameter](models.md#route-model-binding)이 찾는 모델입니다. |
| `Authenticated<User>` | [logged-in user](authentication.md#retrieving-the-logged-in-user)입니다. 비로그인 사용자를 로그인 페이지로 리디렉션합니다. |
| `Auth<User>` | 사용자 로그인 및 로그아웃과 게스트도 볼 수 있는 페이지에 사용하는 [authentication](authentication.md) 상태입니다. |
| `Valid<T>` | `T`로 [validated](validation.md)된 요청 입력. |
| `Query<T>` | `#[laravel::query]` 구조체 `T`로 파싱된 [query string](requests.md#query-string-input). |
| `Request` | 입력, `request.session()`을 통한 [session](session.md), `request.user()`을 통한 로그인한 사용자를 포함하는 [request](requests.md). |
| `Session` | `web` 그룹의 라우트에서 요청의 [session](session.md). |
| `Params<T>` | [route parameters](routing.md#route-parameters)입니다. |
| `Inject<T>` | 컨테이너의 [service](container.md). |
| `Section<T>` | 직접 정의한 [configuration sections](configuration.md#your-own-config-sections) 중 하나. |
| `Inertia` | `inertia::render` 이외의 페이지 옵션을 위한 요청의 [Inertia](inertia.md) 상태입니다. |

<!-- `Valid<T>` and `Request` both read the request's body, and a body can only be read once. So a handler may take only one of them, and it must be the handler's last argument. For example, this handler updates the logged-in user's profile. It takes the user first and the validated form last: -->
`Valid<T>`와 `Request`는 모두 요청 본문을 읽으며 본문은 한 번만 읽을 수 있습니다. 따라서 핸들러는 둘 중 하나만 받을 수 있고 반드시 마지막 인수여야 합니다. 예를 들어 다음 핸들러는 로그인한 사용자의 프로필을 갱신합니다. 사용자를 첫 번째 인수로, 검증한 폼을 마지막 인수로 받습니다.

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
핸들러는 Axum 추출기도 받을 수 있습니다. 다만 Axum의 `Query`와 `Form` 추출기보다 Laravel의 `Query<T>`와 `Valid<T>`를 우선 사용하세요. 입력이 유효하지 않으면 Axum의 `Query`와 `Form`은 일반 텍스트로 응답하고 애플리케이션의 [error handling](errors.md)을 건너뛰므로 사용자에게 오류가 표시되지 않습니다. Laravel의 `Query<T>`, `Valid<T>`, `Request::parse`를 사용하면 리다이렉트 후 폼에 오류가 전달되고 JSON 클라이언트는 구조화된 JSON 오류를 받으며, 쿼리 구조체는 잘못된 선택적 필터를 깔끔하게 제외합니다.

<a name="when-a-function-cant-handle-requests"></a>
<!-- ### When a function can't handle requests -->
### When a function can't handle requests

<!-- If a route's handler takes an argument Laravel can't build, or takes its arguments in the wrong order, the route fails to compile with the error "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, placed before another argument. The error doesn't say which argument is wrong, so add `#[debug_handler]` to the handler to find out: -->
라우트의 핸들러가 Laravel이 구성할 수 없는 인수를 받거나 인수 순서가 잘못되면 "this function can't handle requests" 오류와 함께 라우트 컴파일에 실패합니다. 흔한 원인은 `Request`처럼 본문을 읽는 인수를 다른 인수 앞에 놓는 것입니다. 오류 메시지는 어느 인수가 잘못됐는지 알려주지 않으므로 핸들러에 `#[debug_handler]`를 추가해 확인하세요.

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
`#[debug_handler]`를 사용하면 컴파일러는 `Request`를 가리키며 마지막 인수 앞에 올 수 없다고 알려줍니다. 수정하려면 `request`를 `session` 뒤로 옮기세요. `#[debug_handler]`는 컴파일 시 검사만 추가하므로 그대로 두어도 됩니다.
