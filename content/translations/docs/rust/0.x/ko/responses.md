<!-- # Responses -->
# Responses

- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
    - [Inertia](#inertia)
    - [Created and no content](#created-and-no-content)
    - [Status codes and headers](#status-codes-and-headers)
    - [Cookies](#cookies)
- [Redirects](#redirects)
    - [Redirecting to routes](#redirecting-to-routes)
    - [Redirecting with flashed session data](#redirecting-with-flashed-session-data)
    - [Redirecting to the intended page](#redirecting-to-the-intended-page)
    - [Redirect status codes](#redirect-status-codes)
- [Files](#files)
    - [File downloads](#file-downloads)
    - [File responses](#file-responses)
    - [Downloads of generated content](#downloads-of-generated-content)
- [Streamed responses](#streamed-responses)
    - [Streamed JSON responses](#streamed-json-responses)
    - [Event streams](#event-streams)
- [Responses of your own](#responses-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. You rarely need to build an HTTP response by hand, because Laravel converts any value that implements `IntoResponse` into a full response. -->
애플리케이션의 모든 라우트와 핸들러는 사용자의 브라우저나 API 클라이언트에 보낼 HTTP 응답을 반환합니다. Laravel은 `IntoResponse`를 구현하는 값을 완전한 응답으로 변환하므로 HTTP 응답을 직접 구성할 일은 드뭅니다.

<!-- Whether a handler returns plain text, JSON, a rendered view, a redirect, a file download, or a live stream, Laravel takes care of the status code, headers, and body for you. -->
핸들러가 일반 텍스트, JSON, 렌더링된 뷰, 리다이렉트, 파일 다운로드, 실시간 스트림 중 무엇을 반환하든 Laravel이 상태 코드, 헤더와 본문을 처리합니다.

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="strings-and-json"></a>
<!-- ### Strings and JSON -->
### Strings and JSON

<!-- The most basic response is a string, which Laravel sends as plain text: -->
가장 기본적인 응답은 문자열이며 Laravel은 이를 일반 텍스트로 보냅니다.

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Hello World");
}
```

<!-- When building an API or returning structured data, wrap any `Serialize` value in `Json`. Laravel serializes the value and sets the `Content-Type` header to `application/json`: -->
API를 구축하거나 구조화된 데이터를 반환할 때는 `Serialize` 값을 `Json`으로 감쌉니다. Laravel은 값을 직렬화하고 `Content-Type` 헤더를 `application/json`으로 설정합니다:

```rust
use laravel::prelude::*;
use serde::Serialize;

#[derive(Serialize)]
pub struct Health {
    pub status: &'static str,
    pub version: &'static str,
}

pub async fn health() -> Json<Health> {
    Json(Health {
        status: "ok",
        version: "1.0.0",
    })
}
```

<!-- For quick, ad-hoc JSON payloads where defining a struct feels like overkill, you may use `serde_json::json!` instead: -->
구조체를 정의하기에는 과하다고 느껴지는 간단한 임시 JSON 페이로드에는 대신 `serde_json::json!`을 사용할 수 있습니다:

```rust
use laravel::prelude::*;
use serde_json::{Value, json};

pub async fn status() -> Json<Value> {
    Json(json!({
        "status": "ok",
        "version": "1.0.0",
    }))
}
```

<!-- Since [models](models.md) implement `Serialize`, you may also return a model or a list of models wrapped in `Json`: -->
[models](models.md)는 `Serialize`를 구현하므로 모델이나 모델 목록도 `Json`으로 감싸 반환할 수 있습니다.

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users = User::all().await?;

    Ok(Json(users))
}
```

<!-- Any field marked `#[serde(skip)]` is left out of the JSON output. Your application's `User` model skips its `password` and `remember_token` fields this way, so they aren't exposed in JSON responses. -->
`#[serde(skip)]`가 붙은 필드는 JSON 출력에서 제외됩니다. 애플리케이션의 `User` 모델은 이 방식으로 `password`와 `remember_token`을 제외해 JSON 응답에 노출되지 않게 합니다.

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md): -->
서버에서 HTML 페이지를 렌더링하려면 [view](views.md)를 반환합니다.

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn about() -> View {
    view("about", data! { company => "Laravel" })
}
```

<!-- Sometimes you already have HTML that you trust, like a terms of service page that your build step generates from Markdown. Wrap it in `Html::raw` to send it as HTML without escaping it: -->
빌드 단계에서 Markdown으로 생성한 서비스 약관 페이지처럼, 이미 신뢰할 수 있는 HTML이 있는 경우도 있습니다. 이스케이프하지 않고 HTML로 보내려면 `Html::raw`로 감싸세요:

```rust
use laravel::view::Html;

pub async fn terms() -> Html {
    Html::raw(include_str!("../../../resources/terms.html"))
}
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia::render`: -->
별도 API를 만들고 유지하지 않으면서 React, Vue, Svelte로 프런트엔드를 구성하려면 서버 렌더링 뷰 대신 [Inertia](inertia.md) 응답을 반환할 수 있습니다. 프런트엔드 페이지 컴포넌트 이름과 prop을 `inertia::render`에 전달합니다.

```rust
use laravel::inertia::{self, Page, props};

use crate::models::Post;

pub async fn show(post: Post) -> Page {
    inertia::render("Posts/Show", props! { post })
}
```

<!-- To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md). -->
Inertia 페이지 렌더링, 데이터 공유와 프런트엔드 폼 처리는 [Inertia guide](inertia.md)를 참조하세요.

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. Laravel provides `Created` to serialize a value as JSON with a `201` status, and `NoContent` to send an empty `204` response. -->
JSON API에서는 보통 리소스 생성 후 `201 Created`, 삭제 후 `204 No Content`로 응답합니다. Laravel은 값을 JSON으로 직렬화해 `201`로 보내는 `Created`와 빈 `204` 응답을 보내는 `NoContent`를 제공합니다.

<!-- In this `posts` handler module, `NewPost` is the post's [fill struct](models.md#fill-structs), `store` creates the post for the logged-in user, and `destroy` deletes the post that the route names: -->
다음 `posts` 핸들러 모듈에서 `NewPost`는 게시물의 [fill struct](models.md#fill-structs)이고, `store`는 로그인한 사용자의 게시물을 만들며, `destroy`는 라우트가 지정하는 게시물을 삭제합니다.

```rust
use laravel::http::{Created, NoContent};
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

#[laravel::input(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(required)]
    pub body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Created<Post>> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Created(post))
}

pub async fn destroy(post: Post) -> laravel::Result<NoContent> {
    post.delete().await?;

    Ok(NoContent)
}
```

<!-- If you'd also like to tell the client where the new resource lives, attach a `Location` header with its URL. Calling `with_header` on `Created` turns it into a `Response`, so the handler returns `laravel::Result<Response>`: -->
새 리소스 위치도 클라이언트에 알리려면 URL을 담은 `Location` 헤더를 추가합니다. `Created`에서 `with_header`를 호출하면 `Response`로 바뀌므로 핸들러는 `laravel::Result<Response>`를 반환합니다.

```rust
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Response> {
    let post = create!(Post { user: &user, ..input }).await?;

    let location = route!(posts::show, &post)?;

    Ok(Created(post).with_header("location", location))
}
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, like `202 Accepted` after queuing a background export. To set a status code, return it in a tuple with your response body: -->
백그라운드 내보내기를 큐에 추가한 후 `202 Accepted`로 응답하는 경우처럼, 핸들러가 `200 OK` 이외의 상태 코드로 응답해야 할 때도 있습니다. 상태 코드를 설정하려면 응답 본문과 함께 튜플로 반환하세요:

```rust
use laravel::prelude::*;

pub async fn export() -> (StatusCode, &'static str) {
    // Queue the export...

    (StatusCode::ACCEPTED, "Your export is being prepared.")
}
```

<!-- You may also change the status code of any response with `with_status`, passing either a `StatusCode` or a numeric status code. On `View` and `Page`, `with_status` keeps the concrete type: -->
`with_status`에 `StatusCode`나 숫자 상태 코드를 전달해 응답의 상태 코드를 바꿀 수도 있습니다. `View`, `Page`에서는 `with_status`가 구체 타입을 유지합니다.

```rust
pub async fn readiness() -> Response {
    "Database unavailable".with_status(StatusCode::SERVICE_UNAVAILABLE)
}
```

<!-- To attach a header to any response, call `with_header`, or call `with_headers` to attach several headers at once. A header you attach replaces any existing header of the same name, including defaults like a view's `Content-Type`: -->
어떤 응답에든 헤더를 추가하려면 `with_header`를 호출하고, 여러 헤더를 한 번에 추가하려면 `with_headers`를 호출하세요. 추가한 헤더는 뷰의 `Content-Type` 같은 기본값을 포함하여 이름이 같은 기존 헤더를 대체합니다:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn feed() -> View {
    view("feed", data! {}).with_header("content-type", "application/rss+xml")
}

pub async fn show() -> View {
    view("reports.show", data! {}).with_headers([
        ("cache-control", "no-store"),
        ("x-frame-options", "DENY"),
    ])
}
```

<!-- When different branches of a handler return different kinds of responses, Rust requires the handler to return a single type. Return `Response` and call `.into_response()` on each branch. If the handler also uses `?`, return `laravel::Result<Response>` and wrap each branch in `Ok(..)`: -->
핸들러의 분기마다 다른 종류의 응답을 반환해도 Rust에서는 반환 타입이 하나여야 합니다. `Response`를 반환하고 각 분기에서 `.into_response()`를 호출합니다. `?`도 사용한다면 `laravel::Result<Response>`를 반환하며 각 분기를 `Ok(..)`로 감쌉니다.

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let report = json!({ "title": "Q3 Sales", "total": 1_200 });

    if request.wants_json() {
        return Json(report).into_response();
    }

    view("reports.show", data! { report }).into_response()
}
```

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, like their preferred color theme. You may attach a cookie to any outgoing response with `with_cookie`, and expire a cookie early with `without_cookie`: -->
핸들러가 사용자가 선호하는 색상 테마 같은 작은 값을 사용자의 브라우저에 저장해야 할 때도 있습니다. `with_cookie`로 어떤 발신 응답에든 쿠키를 추가할 수 있으며, `without_cookie`로 쿠키를 조기에 만료시킬 수 있습니다:

```rust
use laravel::prelude::*;

pub async fn update_theme() -> Redirect {
    Redirect::back().with_cookie(("theme", "dark"))
}

pub async fn forget_theme() -> Redirect {
    Redirect::back().without_cookie("theme")
}
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
쿠키 수명, 속성과 Laravel의 쿠키 암호화는 [cookies guide](cookies.md)를 참조하세요.

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL (for example, a payment provider's checkout page), return `Redirect::to`. To send the user back to the page they came from, return `Redirect::back()`: -->
폼을 저장하거나 작업을 완료한 후에는 보통 페이지를 직접 렌더링하기보다 사용자를 다른 페이지로 이동시킵니다. 경로나 전체 URL(예: 결제 제공업체의 결제 페이지)로 리디렉션하려면 `Redirect::to`를 반환하세요. 사용자를 이전에 있던 페이지로 돌려보내려면 `Redirect::back()`를 반환하세요:

```rust
use laravel::prelude::*;

pub async fn dashboard() -> Redirect {
    Redirect::to("/home/dashboard")
}

pub async fn update() -> Redirect {
    // Save the user's settings...

    Redirect::back()
}
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. [Validation](validation.md#validation-responses) handles that for you by redirecting the user back to the form with the validation errors and their previous input. -->
제출한 폼이 유효하지 않을 때 직접 되돌리는 코드를 작성할 필요는 없습니다. [Validation](validation.md#validation-responses)이 유효성 검증 오류와 기존 입력을 가지고 폼으로 리다이렉트합니다.

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's routes, pass [its handler](routing.md#routes-are-identified-by-their-handlers) to `redirect!` (available in the [prelude](prelude.md)). Route parameters work as they do in [`route!`](urls.md#route-parameters): pass the handler alone when the route has no parameters, pass positional parameters like a model, or pass named `key = value` pairs. This handler creates a post from the [`NewPost`](#created-and-no-content) form and redirects to the new post's page: -->
애플리케이션의 라우트 중 하나로 리디렉션하려면 [its handler](routing.md#routes-are-identified-by-their-handlers)를 `redirect!`에 전달하세요([prelude](prelude.md)에서 사용 가능). 라우트 매개변수는 [`route!`](urls.md#route-parameters)에서와 동일하게 작동합니다. 라우트에 매개변수가 없으면 핸들러만 전달하고, 모델 같은 위치 매개변수를 전달하거나, 이름이 지정된 `key = value` 쌍을 전달하세요. 이 핸들러는 [`NewPost`](#created-and-no-content) 폼으로 게시물을 만들고 새 게시물의 페이지로 리디렉션합니다:

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- To attach query parameters to a redirect (the active tab or a filter, for example), pass named parameters directly or chain `with_query` with any `Serialize` value (key-value pairs or a struct). To scroll the user to a specific section of the destination page, like the comments section of a post, chain `with_fragment`. For example, this redirects to `/posts/42?tab=comments#reply`: -->
리디렉션에 쿼리 매개변수(예: 활성 탭 또는 필터)를 추가하려면 이름이 지정된 매개변수를 직접 전달하거나, 임의의 `Serialize` 값(키-값 쌍 또는 구조체)을 받는 `with_query`를 체이닝하세요. 게시물의 댓글 섹션처럼 대상 페이지의 특정 섹션으로 사용자를 스크롤하려면 `with_fragment`를 체이닝하세요. 예를 들어, 다음은 `/posts/42?tab=comments#reply`로 리디렉션합니다:

```rust
redirect!(posts::show, &post)
    .with_query([("tab", "comments")])
    .with_fragment("reply")
```

<!-- When you need a function rather than a macro, call `Redirect::route(handler, params)` directly. -->
매크로 대신 함수가 필요하면 `Redirect::route(handler, params)`를 직접 호출합니다.

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, like showing a banner that confirms a form was saved. To flash a value for the next request, chain `with` onto the redirect: -->
폼이 저장되었음을 확인하는 배너를 표시하는 경우처럼, 새 페이지로 리디렉션하는 작업과 [flashing data to the session](session.md#flash-data)는 함께 이루어지는 경우가 많습니다. 다음 요청에 사용할 값을 플래시하려면 리디렉션에 `with`를 체이닝하세요:

```rust
use laravel::prelude::*;

pub async fn update() -> Redirect {
    // Update the user's profile...

    Redirect::back().with("status", "Profile updated!")
}
```

<!-- The flashed value is available only for the next request. A view may read it with [`session("status")`](templates.md#session-data). Because `with` stores the value in the session, it only works on routes in the `web` middleware group. -->
플래시 값은 다음 요청에서만 사용할 수 있습니다. 뷰에서는 [`session("status")`](templates.md#session-data)로 읽습니다. `with`는 세션에 저장하므로 `web` 미들웨어 그룹의 라우트에서만 동작합니다.

<!-- When redirecting from an Inertia handler, use [`inertia::flash`](inertia.md#flash-data) so the destination page receives the message in its `flash` field. An Inertia page can read a value from `Redirect::with` only if you pass it as a prop, for example by [sharing a session key](inertia.md#expired-pages). -->
Inertia 핸들러에서 이동할 때는 [`inertia::flash`](inertia.md#flash-data)를 사용해 목적지 페이지의 `flash` 필드로 메시지를 받게 합니다. Inertia 페이지가 `Redirect::with` 값을 읽으려면 [sharing a session key](inertia.md#expired-pages)처럼 prop으로 전달해야 합니다.

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, [`Authenticate`](authentication.md#redirecting-guests) stores that URL in the session and sends them to your login page. After they log in, `Redirect::intended` sends them on to the page they originally requested. If no intended URL was stored in the session, it falls back to the route you pass it: -->
방문자가 인증이 필요한 페이지에 접근하면 [`Authenticate`](authentication.md#redirecting-guests)는 URL을 세션에 저장하고 로그인 페이지로 보냅니다. 로그인 후 `Redirect::intended`는 원래 요청한 페이지로 이동시킵니다. 세션에 저장된 URL이 없다면 전달한 라우트로 이동합니다.

```rust
use laravel::prelude::*;

pub async fn store() -> Redirect {
    // Log the user in...

    Redirect::intended(dashboard::show, ())
}
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. If you need a different status code, pass a number or a `StatusCode` to `status`, or call `permanent` for a `301 Moved Permanently` redirect: -->
리다이렉트 기본 상태 코드는 `302 Found`입니다. 다른 코드가 필요하면 `status`에 숫자나 `StatusCode`를 전달하고, `301 Moved Permanently`로 보내려면 `permanent`를 호출합니다.

```rust
Redirect::to("/login").status(303);
Redirect::to("/new-home").permanent();
```

<!-- If your application uses Inertia, Laravel [automatically turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
Inertia를 사용하면 Laravel은 `PUT`, `PATCH`, `DELETE` 요청 후 자동으로 302를 303으로 바꾸므로([automatically turns `302` redirects into `303`](inertia.md#redirects)) 직접 설정할 필요가 없습니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler as a `File`. -->
소유자만 볼 수 있는 청구서나 보고서는 공개 접근이 허용되면 안 됩니다. 사용자의 접근 권한을 확인한 뒤 핸들러에서 디스크의 파일을 `File`로 반환할 수 있습니다.

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `File::download` with the file's path. The browser saves the file under its name on disk unless you specify another name with `name`: -->
브라우저가 파일 다운로드를 요청하게 하려면 경로를 지정한 `File::download`를 반환합니다. `name`으로 다른 이름을 지정하지 않으면 디스크의 파일 이름으로 저장합니다.

```rust
use laravel::http::File;

pub async fn report() -> File {
    File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file directly in the browser instead of downloading it (an image or a PDF, for example), return `File::new`: -->
파일을 다운로드하는 대신 브라우저에 직접 표시하려면(예: 이미지나 PDF) `File::new`를 반환하세요:

```rust
use laravel::http::File;
use laravel::prelude::*;

pub async fn invoice(Params(id): Params<u64>) -> File {
    File::new(format!("storage/invoices/{id}.pdf"))
}
```

<!-- For both `File::download` and `File::new`, Laravel sets the `Content-Type` header from the file's extension and supports conditional and range requests, so browsers can cache the file and resume interrupted downloads. If the file doesn't exist on disk, Laravel responds with a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`File::download`와 `File::new` 모두 확장자로 `Content-Type`을 정하며 조건부 요청과 범위 요청을 지원하므로 브라우저가 파일을 캐시하고 중단된 다운로드를 재개할 수 있습니다. 디스크에 파일이 없으면 `404`로 응답합니다. 상대 경로는 프로세스 작업 디렉터리가 아닌 애플리케이션 [base path](configuration.md#the-base-path)를 기준으로 해석합니다.

<!--
> [!WARNING]
> Never build a `File` path directly from untrusted user input, such as a raw filename from the request. A path containing `..` or a leading `/` could allow a user to read arbitrary files on disk. Use a typed ID, look up the path from your database, or serve files through a [filesystem disk](filesystem.md) instead.
-->
> [!WARNING]
> 요청에서 받은 가공되지 않은 파일명처럼 신뢰할 수 없는 사용자 입력으로 `File` 경로를 직접 구성하지 마세요. `..`가 포함되거나 `/`로 시작하는 경로는 사용자가 디스크의 임의 파일을 읽을 수 있게 할 수 있습니다. 대신 타입이 지정된 ID를 사용하거나, 데이터베이스에서 경로를 조회하거나, [filesystem disk](filesystem.md)를 통해 파일을 제공하세요.

<!-- If a file is stored without an extension, specify its content type explicitly with `content_type`: -->
확장자 없이 저장된 파일은 `content_type`으로 콘텐츠 타입을 명시합니다.

```rust
pub async fn avatar(Params(id): Params<u64>) -> File {
    File::new(format!("storage/avatars/{id}")).content_type("image/png")
}
```

<!-- If you generated a temporary file on disk solely for this response (a one-off export, for example), call `delete_after_send` so Laravel removes the file once it's sent: -->
이 응답만을 위해 디스크에 임시 파일을 생성했다면(예: 일회성 내보내기), 파일 전송 후 Laravel이 파일을 삭제하도록 `delete_after_send`를 호출하세요:

```rust
pub async fn export() -> File {
    File::download("storage/exports/tmp-users.csv")
        .name("users.csv")
        .delete_after_send()
}
```

<!--
> [!NOTE]
> Laravel serves static files in your `public` directory without a route. Use `File` for private files that your routes decide whether to serve.
-->
> [!NOTE]
> Laravel은 라우트 없이 `public` 디렉터리의 정적 파일을 제공합니다. 라우트에서 제공 여부를 결정하는 비공개 파일에는 `File`를 사용하세요.

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, like a CSV export, without writing a temporary file to disk first. Return a `Download` with the filename and contents, and Laravel sets the content type from the filename: -->
CSV 내보내기처럼 생성된 콘텐츠를 먼저 디스크에 임시 파일로 쓰지 않고 다운로드로 제공하고 싶을 때가 있습니다. 파일명과 내용을 담은 `Download`를 반환하면 Laravel이 파일명을 기준으로 콘텐츠 타입을 설정합니다:

```rust
use laravel::http::Download;

use crate::models::User;

pub async fn export() -> laravel::Result<Download> {
    let users = User::all().await?;

    let mut csv = String::from("name,email\n");

    for user in users {
        csv.push_str(&format!("{},{}\n", user.name, user.email));
    }

    Ok(Download::new("users.csv", csv))
}
```

<!-- For a large export, holding the entire file in memory isn't practical. Instead, pass a [stream](#streamed-responses) of chunks to `Download::try_stream` when producing chunks can fail (like reading rows with a model's `cursor`). Laravel sends each chunk as it's produced: -->
대용량 데이터를 내보낼 때 파일 전체를 메모리에 유지하는 것은 실용적이지 않습니다. 대신 청크 생성이 실패할 수 있는 경우(예: 모델의 `cursor`로 행을 읽는 경우), 청크로 이루어진 [stream](#streamed-responses)를 `Download::try_stream`에 전달하세요. Laravel은 각 청크가 생성되는 대로 전송합니다:

```rust
use laravel::http::Download;
use laravel::stream::StreamExt;

use crate::models::User;

pub async fn export() -> Download {
    let rows = User::query()
        .cursor()
        .map(|row| row.map(|user| format!("{},{}\n", user.name, user.email)));

    Download::try_stream("users.csv", rows)
}
```

<!-- If your stream of chunks can't fail, use `Download::stream` instead. -->
청크 스트림이 실패하지 않는다면 `Download::stream`을 사용합니다.

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an AI model's reply that arrives token by token or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each chunk to the client as soon as it's available. -->
토큰 단위로 도착하는 AI 모델의 답변이나 배포의 실시간 출력처럼 생성에 시간이 걸리는 응답이 있습니다. 스트리밍 응답은 전체가 준비되기를 기다리지 않고 각 청크가 준비되는 즉시 전송합니다.

<!-- To stream chunks from an async closure, return `Streamed::channel`. The closure starts running once your handler returns, and sends chunks with `sender.send`: -->
비동기 클로저에서 청크를 스트리밍하려면 `Streamed::channel`을 반환합니다. 핸들러가 반환한 뒤 클로저가 실행되며 `sender.send`로 청크를 보냅니다.

```rust
use laravel::http::Streamed;

pub async fn deploy() -> Streamed {
    Streamed::channel(async |sender| {
        for step in ["Building", "Migrating", "Done"] {
            // Run the step...

            sender.send(format!("{step}\n")).await?;
        }

        Ok(())
    })
}
```

<!-- When the client disconnects, Laravel drops the closure at its current `.await` and `sender.send` fails without reporting an error, so `?` stops the closure cleanly. If you need async cleanup to run after a client leaves, move `sender` into `laravel::task::background` and wait on `sender.closed()`. If the closure returns any other error, Laravel [reports](errors.md#reporting-errors) it and closes the response abruptly, so the client can tell the stream was cut short. -->
클라이언트 연결이 끊어지면 Laravel은 현재 `.await`에서 클로저를 드롭하고 `sender.send`은 오류를 보고하지 않고 실패하므로, `?`가 클로저를 정상적으로 중단합니다. 클라이언트 연결이 끊어진 후 비동기 정리 작업을 실행해야 한다면 `sender`를 `laravel::task::background`로 옮기고 `sender.closed()`를 기다립니다. 클로저가 다른 오류를 반환하면 Laravel은 해당 오류를 [reports](errors.md#reporting-errors)하고 응답을 갑자기 닫으므로, 클라이언트는 스트림이 중간에 끊겼음을 알 수 있습니다.

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `content_type` onto the response: -->
스트리밍 응답은 기본적으로 `text/plain`을 사용합니다. 다른 콘텐츠 타입을 보내려면 응답에 `content_type`을 체이닝합니다:

```rust
pub async fn answer() -> Streamed {
    Streamed::channel(async |sender| {
        sender.send("# Summary\n\n").await?;
        sender.send("Here is the streamed Markdown reply.").await?;

        Ok(())
    })
    .content_type("text/markdown")
}
```

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the streamed response, not inside the producer closure.
-->
> [!NOTE]
> Laravel은 핸들러가 반환된 후 응답 본문을 전송하기 전에 세션을 저장합니다. [session](session.md) 변경은 생성자 클로저 내부가 아니라, 스트리밍 응답을 반환하기 전에 핸들러에서 수행하세요.

<!-- If you already have an infallible `Stream` of bytes or strings (or build one with `stream!`), pass it directly to `Streamed::new`. The `laravel::stream` module re-exports the stream utilities you'll need, including `StreamExt` for methods like `map` and `filter` and the `stream!` and `try_stream!` macros for building async streams with `yield`. -->
실패하지 않는 바이트나 문자열 `Stream`이 이미 있거나 `stream!`으로 만든다면 `Streamed::new`에 직접 전달합니다. `laravel::stream` 모듈은 `map`, `filter` 등의 메서드용 `StreamExt`와 `yield`로 비동기 스트림을 구성하는 `stream!`, `try_stream!` 매크로 등 필요한 유틸리티를 재내보내기합니다.

<!-- On the frontend, you may consume a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
프런트엔드에서는 `@laravel/stream-react`나 `@laravel/stream-vue`의 `useStream` 훅으로 응답을 소비할 수 있습니다. 프런트엔드에 맞는 패키지를 설치합니다.

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.post` in `src/routes/web.rs` (`route.post("/deploy", deploys::deploy)`). The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you invoke `send`, the hook automatically appends each incoming chunk to `data`: -->
`useStream`는 `POST` 요청을 보내므로 `src/routes/web.rs`에서 `route.post`로 라우트를 등록하세요(`route.post("/deploy", deploys::deploy)`). 이 훅은 `web` 그룹이 설정하는 `XSRF-TOKEN` 쿠키에서 CSRF 토큰을 읽습니다. `send`를 호출하면 훅이 수신되는 각 청크를 `data`에 자동으로 추가합니다:

```tsx
import { useStream } from "@laravel/stream-react";

export default function Deploy() {
    const { data, isFetching, isStreaming, send } = useStream("/deploy");

    return (
        <div>
            <pre>{data}</pre>
            {isFetching && <p>Connecting...</p>}
            <button onClick={() => send({})} disabled={isStreaming}>
                Deploy
            </button>
        </div>
    );
}
```

<a name="streamed-json-responses"></a>
<!-- ### Streamed JSON responses -->
### Streamed JSON responses

<!-- When you need to return a large list as JSON (every user in your database, for example), loading the entire list into memory at once can be slow and expensive. Instead, return a `JsonStream`, which serializes and sends each item as it arrives. -->
큰 목록을 JSON으로 반환해야 할 때(예: 데이터베이스의 모든 사용자), 전체 목록을 한 번에 메모리에 로드하면 속도가 느리고 비용이 많이 들 수 있습니다. 대신 각 항목이 도착하는 대로 직렬화하여 전송하는 `JsonStream`을 반환하세요.

<!-- Use `JsonStream::try_new` with a stream that can fail, like a model query's `cursor`, which reads one row at a time from the database. By default, `JsonStream` sends the items as a JSON array: -->
데이터베이스에서 한 번에 한 행씩 읽는 모델 쿼리의 `cursor`처럼 실패할 수 있는 스트림에는 `JsonStream::try_new`을 사용하세요. 기본적으로 `JsonStream`은 항목을 JSON 배열로 전송합니다:

```rust
use laravel::http::JsonStream;

use crate::models::User;

pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()) // [{"id":1,...},...]
}
```

<!-- If you'd rather wrap the array in a JSON object under a top-level key, chain `key` onto the stream: -->
최상위 키 아래의 JSON 객체로 배열을 감싸려면 스트림에 `key`를 연결합니다.

```rust
pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()).key("users") // {"users":[{"id":1,...},...]}
}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. If your stream can't fail, use `JsonStream::new` instead. To build a fallible stream yourself instead of using a query cursor, use `try_stream!` from `laravel::stream`, which lets you use `?` inside the stream body and `yield` each item as it becomes ready. -->
쿼리가 도중에 실패하면 오류를 보고하고([reports](errors.md#reporting-errors)) 응답을 갑자기 끝내므로 클라이언트는 완료된 듯한 목록이 아닌 불완전한 JSON을 받습니다. 실패할 수 없는 스트림에는 `JsonStream::new`를 사용합니다. 쿼리 커서 없이 직접 실패 가능한 스트림을 만들려면 `laravel::stream`의 `try_stream!`으로 본문 안에서 `?`를 사용하고 준비된 항목마다 `yield`합니다.

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
프런트엔드의 `@laravel/stream-react`나 `@laravel/stream-vue`에서 제공하는 `useJsonStream` 훅은 응답을 읽고 스트림이 끝나면 JSON을 파싱합니다.

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
    email: string;
};

export default function Users() {
    const { data, send } = useJsonStream<{ users: User[] }>("/users");

    return (
        <div>
            <ul>
                {data?.users.map((user) => (
                    <li key={user.id}>{user.name}</li>
                ))}
            </ul>
            <button onClick={() => send({})}>Load Users</button>
        </div>
    );
}
```

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- When you want to push updates to a page as things happen on the server, such as live job progress or new tasks added to a list, return an `EventStream` to send server-sent events (`text/event-stream`). Pass an async closure to `EventStream::channel`, call `sender.send(...)` for each event, and use `?` for errors. Each value you send may be text, `Json`, `Html`, or a view, and Laravel sends it as an `update` event by default: -->
잡 진행 상황이나 목록에 추가된 태스크처럼 서버의 변경을 즉시 페이지로 보내려면 `EventStream`으로 서버 전송 이벤트(`text/event-stream`)를 보냅니다. `EventStream::channel`에 비동기 클로저를 전달하고 이벤트마다 `sender.send(...)`를 호출하며 오류에는 `?`를 사용합니다. 텍스트, `Json`, `Html`, 뷰를 보낼 수 있으며 기본 이벤트 이름은 `update`입니다.

```rust
use laravel::http::sse::EventStream;
use laravel::prelude::*;
use laravel::task;
use serde_json::json;

use crate::models::Export;

pub async fn progress(mut export: Export) -> EventStream {
    EventStream::channel(async move |sender| {
        loop {
            sender.send(Json(json!({ "percent": export.percent }))).await?;

            if export.percent >= 100 {
                break;
            }

            task::sleep(1.seconds()).await;

            let Some(updated) = Export::find(export.id).await? else {
                break;
            };

            export = updated;
        }

        Ok(())
    })
}
```

<!-- When the client disconnects, Laravel drops the closure at its current `.await` and `sender.send` fails without reporting an error, so `?` stops the closure cleanly. If you need async cleanup to run after a client leaves, move `sender` into `laravel::task::background` and wait on `sender.closed()`. If the closure returns any other error, Laravel [reports](errors.md#reporting-errors) it and ends the stream without sending the final `</stream>` event. -->
클라이언트 연결이 끊어지면 Laravel은 현재 `.await`에서 클로저를 드롭하고 `sender.send`은 오류를 보고하지 않고 실패하므로, `?`가 클로저를 정상적으로 중단합니다. 클라이언트 연결이 끊어진 후 비동기 정리 작업을 실행해야 한다면 `sender`를 `laravel::task::background`로 옮기고 `sender.closed()`를 기다립니다. 클로저가 다른 오류를 반환하면 Laravel은 해당 오류를 [reports](errors.md#reporting-errors)하고 마지막 `</stream>` 이벤트를 보내지 않은 채 스트림을 종료합니다.

<!-- If you'd like to give an event a custom name that the browser can listen for separately, wrap its data in an `Event`: -->
브라우저가 별도로 수신할 수 있도록 이벤트에 사용자 지정 이름을 지정하려면 이벤트 데이터를 `Event`으로 감쌉니다:

```rust
use laravel::http::sse::Event;

sender.send(Event::new("export-progress", Json(json!({ "percent": export.percent })))).await?;
```

<!-- If you already have an infallible `Stream`, like a [Redis subscription](redis.md#pubsub) transformed with `StreamExt::map`, pass it directly to `EventStream::new`. -->
`StreamExt::map`로 변환한 [Redis subscription](redis.md#pubsub)처럼 실패하지 않는 `Stream`이 이미 있다면, 이를 `EventStream::new`에 직접 전달하세요.

<!-- On the frontend, the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for `update` events and updates `message` as each one arrives: -->
프런트엔드에서는 `@laravel/stream-react` 또는 `@laravel/stream-vue`의 `useEventStream` 훅이 `update` 이벤트를 수신하고 각 이벤트가 도착할 때마다 `message`를 업데이트합니다:

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function Progress() {
    const { message } = useEventStream("/progress");

    return <div>{message}</div>;
}
```

<!-- When the stream runs out of events, Laravel sends a final `update` event containing `</stream>` so the `@laravel/stream` hooks know the stream has finished. If you consume the stream manually with the browser's `EventSource` API, close the connection when `</stream>` arrives so the browser doesn't reconnect automatically: -->
이벤트가 끝나면 Laravel은 `</stream>`이 담긴 마지막 `update` 이벤트를 보내 `@laravel/stream` 훅에 종료를 알립니다. 브라우저의 `EventSource` API로 직접 소비한다면 `</stream>`이 왔을 때 연결을 닫아 자동 재연결을 막습니다.

```js
const source = new EventSource("/progress");

source.addEventListener("update", (event) => {
    if (event.data === "</stream>") {
        source.close();

        return;
    }

    console.log(event.data);
});
```

<!-- You may customize the final event with `end_with`, or omit it with `without_end_event`: -->
마지막 이벤트는 `end_with`로 바꾸거나 `without_end_event`로 생략할 수 있습니다.

```rust
EventStream::new(events).end_with(Event::new("done", "complete"));

EventStream::new(events).without_end_event();
```

<!-- While no events arrive, Laravel sends a comment every 15 seconds so proxies don't close the connection. -->
이벤트가 오지 않는 동안은 프록시가 연결을 닫지 않도록 15초마다 주석을 보냅니다.

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may wrap it in a type of your own that implements `IntoResponse`. For example, an API that queues background work might define an `Accepted` type that serializes a payload as JSON with a `202 Accepted` status: -->
애플리케이션의 여러 핸들러가 같은 종류의 응답을 반환한다면, `IntoResponse`을 구현하는 자체 타입으로 응답을 감쌀 수 있습니다. 예를 들어 백그라운드 작업을 큐에 추가하는 API는 페이로드를 JSON으로 직렬화하고 `202 Accepted` 상태로 반환하는 `Accepted` 타입을 정의할 수 있습니다:

```rust
use laravel::prelude::*;
use serde::Serialize;

pub struct Accepted<T>(pub T);

impl<T: Serialize> IntoResponse for Accepted<T> {
    fn into_response(self) -> Response {
        (StatusCode::ACCEPTED, Json(self.0)).into_response()
    }
}
```

<!-- Handlers may now return `Accepted(job)` directly, and because `Accepted` implements `IntoResponse`, it also gains `with_header`, `with_headers`, `with_cookie`, and `without_cookie`. -->
이제 핸들러는 `Accepted(job)`을 직접 반환할 수 있으며, `Accepted`이 `IntoResponse`을 구현하므로 `with_header`, `with_headers`, `with_cookie`, `without_cookie`도 사용할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests through the test `Application` and chain assertions onto the response. For example, these tests verify that `/feed` returns an RSS content type and that `/dashboard` redirects to `/home/dashboard`: -->
라우트 응답을 테스트하려면 테스트 `Application`을 통해 요청을 보내고 응답에 어설션을 연결합니다. 다음은 `/feed`의 RSS 콘텐츠 타입과 `/dashboard`에서 `/home/dashboard`로의 리다이렉트를 검증합니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_feed_is_rss(app: Application) {
    app.get("/feed")
        .await
        .assert_ok()
        .assert_header("content-type", "application/rss+xml");
}

#[laravel::test]
async fn the_old_dashboard_redirects(app: Application) {
    app.get("/dashboard").await.assert_redirect_to("/home/dashboard");
}
```

<!-- To learn more about asserting status codes, headers, cookies, redirects, and JSON responses, check out the testing guide's section on [available assertions](testing.md#available-assertions). If you'd like to inspect the page a redirect leads to, check out [following redirects](testing.md#following-redirects). -->
상태 코드, 헤더, 쿠키, 리다이렉트와 JSON 응답 어설션은 테스트 가이드의 [available assertions](testing.md#available-assertions)를 참조하세요. 이동한 페이지를 검사하려면 [following redirects](testing.md#following-redirects)를 참조하세요.
