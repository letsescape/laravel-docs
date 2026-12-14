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
모든 요청 처리 코드를 라우트 파일에 클로저로 작성하는 대신 핸들러로 구성할 수 있습니다. 핸들러는 요청을 처리하는 비동기 함수이며, 관련 핸들러들은 하나의 모듈에 함께 둡니다. 예를 들어 `users` 모듈에는 사용자 목록 조회, 개별 사용자 조회, 사용자 생성을 담당하는 핸들러를 둘 수 있습니다. 애플리케이션 스켈레톤은 이러한 모듈을 `src/http/handlers`에 둡니다.

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler asks for what it needs through its arguments and returns a [response](responses.md). Here's a `users` module that lists users, shows one user, and creates a user from a form: -->
핸들러는 인수를 통해 필요한 것을 요청하고 [response](responses.md)를 반환합니다. 다음은 사용자 목록을 조회하고, 개별 사용자를 조회하고, 폼에서 사용자를 생성하는 `users` 모듈입니다:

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
`show`는 [user that the route names](models.md#route-model-binding)를 받습니다. 해당 ID를 가진 사용자가 없으면 요청에 대해 `404` 페이지가 반환되며 `show`는 실행되지 않습니다. `store`는 [validated](validation.md) 폼을 받아 사용자를 생성하고 새 사용자의 페이지로 리디렉션합니다. `laravel::Result`를 반환하는 핸들러는 모든 오류에 `?`를 사용할 수 있으며, Laravel은 오류를 응답으로 [renders](errors.md)합니다.

<!-- Declare each module in `src/http/handlers/mod.rs`, next to the skeleton's `welcome` module: -->
`src/http/handlers/mod.rs`에서 스켈레톤의 `welcome` 모듈 옆에 각 모듈을 선언하세요:

```rust
pub mod users;
pub mod welcome;
```

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file, such as `src/routes/web.rs`: -->
핸들러를 작성한 후에는 `src/routes/web.rs`와 같은 라우트 파일에서 라우트가 해당 핸들러를 가리키도록 설정하세요:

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
요청이 라우트의 URI와 일치하면 Laravel은 요청에서 핸들러의 인수를 구성하고 핸들러를 호출합니다. [Routes are identified by their handlers](routing.md#routes-are-identified-by-their-handlers)이므로 핸들러를 지정하여 라우트에 연결합니다. `laravel::url::route(users::show, &user)`는 `http://example.com/users/1`와 같은 사용자의 URL을 반환합니다.

<!-- To run [middleware](middleware.md) before a handler, such as `Authenticate` to keep guests out, attach it to the handler's route: -->
게스트의 접근을 막는 `Authenticate`처럼 핸들러보다 먼저 [middleware](middleware.md)를 실행하려면 핸들러의 라우트에 연결하세요:

```rust
use laravel::auth::Authenticate;

route.get("/users/{user}", users::show).middleware(Authenticate);
```

<!-- A module with handlers named `index`, `create`, `store`, `show`, `edit`, `update`, and `destroy` is a resource. `resource!(users)` registers a route for each of them, as [Resource routes](routing.md#resource-routes) describes. -->
`index`, `create`, `store`, `show`, `edit`, `update`, `destroy`이라는 이름의 핸들러가 있는 모듈은 리소스입니다. `resource!(users)`는 [Resource routes](routing.md#resource-routes)의 설명대로 각 핸들러에 대한 라우트를 등록합니다.

<a name="handler-arguments"></a>
<!-- ## Handler arguments -->
## Handler arguments

<!-- A handler may take any number of arguments. Each one is an extractor, which Laravel builds from the request before it calls your handler. When it can't build one, it responds without calling the handler, such as with a `404` for a missing user or a redirect back to a form with invalid input. These are the arguments handlers take most often: -->
핸들러는 개수 제한 없이 인자를 받을 수 있습니다. 각 인자는 추출기이며, Laravel은 핸들러를 호출하기 전에 요청으로부터 각 추출기를 구성합니다. 추출기를 구성할 수 없으면 핸들러를 호출하지 않고 응답합니다. 예를 들어 사용자가 없으면 `404`로 응답하고, 입력이 유효하지 않으면 폼으로 다시 리디렉션합니다. 핸들러에서 가장 자주 받는 인자는 다음과 같습니다:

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
| 인자 | 설명 |
| --- | --- |
| `User` 등의 모델 | 해당 모델의 이름을 딴 [route parameter](models.md#route-model-binding)이 찾는 모델입니다. |
| `Authenticated<User>` | [logged-in user](authentication.md#retrieving-the-logged-in-user)입니다. 비로그인 사용자를 로그인 페이지로 리디렉션합니다. |
| `Auth<User>` | 사용자 로그인과 로그아웃, 그리고 비로그인 사용자도 볼 수 있는 페이지에 사용하는 [authentication](authentication.md) 상태. |
| `Valid<T>` | [validated](validation.md)을 `T`에 입력합니다. |
| `Request` | 입력과 [session](session.md)을 포함한 [request](requests.md). |
| `Json<T>` | `T`로 역직렬화된 JSON 본문. `T`에 맞지 않는 입력에는 해당 필드를 명시하는 `422`이 반환됩니다. |
| `Session` | `web` 그룹의 라우트에서 요청의 [session](session.md). |
| `Params<T>` | [route parameters](routing.md#route-parameters)입니다. |
| `Inject<T>` | 컨테이너의 [service](container.md). |
| `Section<T>` | 직접 정의한 [config section](configuration.md#your-own-config-sections). |
| `Inertia` | `inertia::render` 이외의 페이지 옵션에 사용하는 요청의 [Inertia](inertia.md). |

<!-- `Valid<T>`, `Request`, and `Json<T>` read the request body, so a handler may take only one of them, and it must be the last argument. This handler takes the logged-in user first and the validated form last: -->
`Valid<T>`, `Request`, `Json<T>`는 요청 본문을 읽으므로 핸들러는 이 중 하나만 받을 수 있으며, 반드시 마지막 인수여야 합니다. 이 핸들러는 로그인한 사용자를 첫 번째 인수로, 검증된 폼을 마지막 인수로 받습니다:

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
모든 Axum 추출기도 사용할 수 있지만, Axum의 `Query`와 `Form`보다는 위의 인수를 사용하는 것이 좋습니다. 이 두 추출기는 [error handler](errors.md)를 거치지 않는 일반 텍스트 응답으로 잘못된 입력을 거부합니다. 쿼리나 폼 입력을 읽으려면 `Valid<T>`를 받거나, `Request`를 받아 `request.parse()` 또는 `request.get(..)`를 호출하세요. 그러면 폼은 리디렉션 후 오류를 돌려받고, JSON 클라이언트는 오류를 JSON으로 받습니다.

<a name="when-a-function-cant-handle-requests"></a>
<!-- ### When a function can't handle requests -->
### When a function can't handle requests

<!-- When a function can't handle requests, its route fails to compile with "this function can't handle requests". The usual cause is an argument that reads the body, such as `Request`, before another argument. To find the argument that's wrong, add `#[debug_handler]` to the handler: -->
함수가 요청을 처리할 수 없으면 해당 라우트는 "this function can't handle requests"라는 메시지와 함께 컴파일에 실패합니다. 일반적인 원인은 `Request`처럼 본문을 읽는 인수가 다른 인수보다 앞에 있는 것입니다. 잘못된 인수를 찾으려면 핸들러에 `#[debug_handler]`를 추가하세요:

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
그러면 컴파일러가 `Request`를 가리키며 마지막 인수 앞에 올 수 없다고 알려 줍니다. 이를 해결하려면 `request`를 `session` 뒤로 옮기세요. `#[debug_handler]`의 검사는 컴파일 시에만 실행되므로 그대로 두어도 됩니다.
