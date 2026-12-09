<!-- # Responses -->
# Responses

<!--
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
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

<a name="creating-responses"></a>
-->
- [Creating responses](#creating-responses)
    - [Strings and JSON](#strings-and-json)
    - [HTML](#html)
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

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="strings-and-json"></a>
<!-- ### Strings and JSON -->
### Strings and JSON

<!-- Every route and handler returns a response for the user's browser or API client. You rarely build one by hand, because Laravel turns the value your handler returns into a response. The most basic response is a string, which Laravel sends as plain text: -->
모든 라우트와 핸들러는 사용자의 브라우저나 API 클라이언트에 응답을 반환합니다. Laravel이 핸들러의 반환 값을 응답으로 변환하므로 응답을 직접 구성할 일은 드뭅니다. 가장 기본적인 응답은 문자열이며, Laravel은 이를 일반 텍스트로 전송합니다:

```rust
use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Hello World");
}
```

<!-- To return JSON, wrap any `Serialize` value in `Json`. Models are `Serialize`, so a handler may return them as they are: -->
JSON을 반환하려면 `Serialize` 값을 `Json`으로 감싸세요. 모델은 `Serialize`이므로 핸들러에서 그대로 반환할 수 있습니다:

```rust
use laravel::prelude::*;

use crate::models::User;

pub async fn index() -> laravel::Result<Json<Vec<User>>> {
    let users = User::all().await?;

    Ok(Json(users))
}
```

<!-- Fields marked `#[serde(skip)]` stay out of the JSON. The skeleton's `User` model skips its `password` and `remember_token` this way. -->
`#[serde(skip)]`으로 표시된 필드는 JSON에 포함되지 않습니다. 스켈레톤의 `User` 모델은 이 방식으로 `password` 및 `remember_token`을 제외합니다.

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- To send HTML, render a [view](views.md), which escapes every value you pass it: -->
HTML을 전송하려면 [view](views.md)을 렌더링하세요. 전달하는 모든 값이 이스케이프 처리됩니다:

```rust
use laravel::prelude::*;
use laravel::view::View;

pub async fn about() -> View {
    view("about", data! { company => "Laravel" })
}
```

<!-- To send markup you already have and trust, such as a page your build step renders from Markdown, wrap it with `Html::raw`, which doesn't escape it: -->
빌드 단계에서 Markdown으로부터 렌더링한 페이지처럼 이미 보유하고 있고 신뢰하는 마크업을 전송하려면 `Html::raw`으로 감싸세요. 이 경우 마크업은 이스케이프 처리되지 않습니다:

```rust
use laravel::view::Html;

pub async fn terms() -> Html {
    Html::raw(include_str!("../../../resources/terms.html"))
}
```

<!-- Applications built on the skeleton render most pages with [Inertia](inertia.md) instead. -->
스켈레톤을 기반으로 구축한 애플리케이션은 대신 [Inertia](inertia.md)으로 대부분의 페이지를 렌더링합니다.

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- A JSON API usually answers a new resource with `201 Created` and a deletion with `204 No Content`. `Created` sends its value as JSON with a `201`, and `NoContent` sends an empty `204`. In this `posts` module, `NewPost` is the post's [fill struct](models.md#fill-structs), `store` creates the post for the logged-in user, and `destroy` takes the post that the route names: -->
JSON API는 일반적으로 새 리소스에 대해 `201 Created`으로, 삭제에 대해 `204 No Content`으로 응답합니다. `Created`은 값을 JSON으로 `201`과 함께 전송하고, `NoContent`은 빈 `204`을 전송합니다. 이 `posts` 모듈에서 `NewPost`은 게시물의 [fill struct](models.md#fill-structs)이고, `store`은 로그인한 사용자의 게시물을 생성하며, `destroy`은 라우트가 지정하는 게시물을 받습니다:

```rust
use laravel::auth::Authenticated;
use laravel::http::{Created, NoContent};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

#[laravel::form(fills = Post)]
#[validate(authenticated)]
pub struct NewPost {
    #[validate(required, max_length = 255)]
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

<!-- To tell the client where the new post lives, add a `Location` header with its URL. Adding a header turns the `Created` into a `Response`: -->
새 게시물의 위치를 클라이언트에 알려 주려면 해당 URL을 담은 `Location` 헤더를 추가하세요. 헤더를 추가하면 `Created`이 `Response`로 바뀝니다:

```rust
use laravel::http::header;
use laravel::url;

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Response> {
    let post = create!(Post { user: &user, ..input }).await?;

    let location = url::route(show, &post)?;

    Ok(Created(post).with_header(header::LOCATION, location))
}
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- To give a response another status code or extra headers, return it in a tuple with them: -->
응답에 다른 상태 코드나 추가 헤더를 지정하려면 응답을 이들과 함께 튜플로 반환하세요:

```rust
use laravel::http::header;
use laravel::prelude::*;

pub async fn export() -> (StatusCode, &'static str) {
    // Queue the export...

    (StatusCode::ACCEPTED, "Your export is being prepared.")
}

pub async fn feed() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "application/rss+xml")], view("feed", data! {}))
}
```

<!-- You may also call `with_header` on any response, or `with_headers` to add several at once. A header replaces any header of the same name, including one the response sets itself, such as a file's `Content-Type`: -->
어떤 응답에서든 `with_header`을 호출할 수 있으며, 여러 헤더를 한 번에 추가하려면 `with_headers`을 호출할 수도 있습니다. 헤더는 파일의 `Content-Type`처럼 응답 자체에서 설정하는 헤더를 포함해 이름이 같은 모든 헤더를 대체합니다:

```rust
pub async fn show() -> impl IntoResponse {
    view("reports.show", data! {}).with_header("cache-control", "no-store")
}
```

<!-- To set `Cache-Control` for a group of routes, add the [`CacheHeaders`](middleware.md#cache-headers) middleware instead. -->
라우트 그룹에 `Cache-Control`을 설정하려면 대신 [`CacheHeaders`](middleware.md#cache-headers) 미들웨어를 추가하세요.

<!-- A handler whose branches return different kinds of responses must return one type, so return `Response` and call `.into_response()` on each branch. When the handler also uses `?`, return `laravel::Result<Response>` and wrap each branch in `Ok(..)`: -->
분기마다 서로 다른 종류의 응답을 반환하는 핸들러는 하나의 타입을 반환해야 하므로, `Response`을 반환하고 각 분기에서 `.into_response()`을 호출하세요. 핸들러에서 `?`도 사용하는 경우에는 `laravel::Result<Response>`을 반환하고 각 분기를 `Ok(..)`로 감싸세요:

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> Response {
    let report = json!({ "title": "Q3 Sales", "total": 1_200 });

    if request.expects_json() {
        return Json(report).into_response();
    }

    view("reports.show", data! { report }).into_response()
}
```

<!-- To change the status of a `Response`, call `with_status`, as in `.with_status(StatusCode::GONE)`. -->
`Response`의 상태를 변경하려면 `.with_status(StatusCode::GONE)`처럼 `with_status`을 호출하세요.

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- To set a cookie, call `with_cookie` on the response. To delete one, call `without_cookie`: -->
쿠키를 설정하려면 응답에서 `with_cookie`을 호출하세요. 쿠키를 삭제하려면 `without_cookie`을 호출하세요:

```rust
use laravel::prelude::*;

pub async fn update_theme() -> Redirect {
    Redirect::back().with_cookie(("theme", "dark"))
}

pub async fn forget_theme() -> Redirect {
    Redirect::back().without_cookie("theme")
}
```

<!-- See [Cookies](cookies.md) for lifetimes, attributes, and encryption. -->
유효 기간, 속성 및 암호화에 대해서는 [Cookies](cookies.md)을 참조하세요.

<a name="redirects"></a>
<a name="redirecting-back"></a>
<!-- ## Redirects -->
## Redirects

<!-- After a form saves, you'll usually send the user to another page rather than render one. To redirect to a path or a full URL, such as a payment provider's checkout page, return `Redirect::to`. To send the user back to the page they came from, return `Redirect::back()`: -->
폼이 저장된 후에는 보통 페이지를 렌더링하는 대신 사용자를 다른 페이지로 보냅니다. 경로나 결제 제공업체의 결제 페이지와 같은 전체 URL로 리디렉션하려면 `Redirect::to`을 반환하세요. 사용자를 이전 페이지로 돌려보내려면 `Redirect::back()`을 반환하세요:

```rust
use laravel::prelude::*;

pub async fn dashboard() -> Redirect {
    Redirect::to("/home/dashboard")
}

pub async fn dismiss_banner() -> Redirect {
    // Dismiss the banner...

    Redirect::back()
}
```

<!-- You don't need to redirect back when a form's input is invalid. [Validation](validation.md#validation-responses) does it for you, with the errors and the old input. -->
폼 입력이 유효하지 않을 때 직접 이전 페이지로 리디렉션할 필요는 없습니다. [Validation](validation.md#validation-responses)이 오류와 이전 입력을 포함하여 자동으로 처리합니다.

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's routes, name the route by [its handler](routing.md#routes-are-identified-by-their-handlers). `Redirect::route` takes parameters the same way as [`url::route`](urls.md#route-parameters), so you may pass a model for its ID. This handler stores a post from the [`NewPost`](#created-and-no-content) form, then redirects to the page that shows it: -->
애플리케이션의 라우트 중 하나로 리디렉션하려면 [its handler](routing.md#routes-are-identified-by-their-handlers)으로 라우트를 지정하세요. `Redirect::route`은 [`url::route`](urls.md#route-parameters)와 같은 방식으로 매개변수를 받으므로 ID 대신 모델을 전달할 수 있습니다. 이 핸들러는 [`NewPost`](#created-and-no-content) 폼의 게시물을 저장한 다음 해당 게시물을 보여 주는 페이지로 리디렉션합니다:

```rust
use laravel::auth::Authenticated;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Post, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewPost>,
) -> laravel::Result<Redirect> {
    let post = create!(Post { user: &user, ..input }).await?;

    Ok(Redirect::route(posts::show, &post))
}
```

<!-- To send the user to a section of the page, such as the comment they just posted, add a fragment with `with_fragment`: -->
사용자가 방금 작성한 댓글과 같이 페이지의 특정 부분으로 사용자를 보내려면 `with_fragment`으로 프래그먼트를 추가하세요:

```rust
Redirect::route(posts::show, &post).with_fragment(format!("comment-{}", comment.id))
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- You'll often redirect and [flash data](session.md#flash-data) to the session at the same time, such as a message that confirms the form was saved. Call `with` on the redirect: -->
폼이 저장되었음을 확인하는 메시지처럼, 리디렉션과 동시에 세션에 [flash data](session.md#flash-data)하는 경우가 많습니다. 리디렉션에서 `with`을 호출하세요:

```rust
use laravel::prelude::*;

pub async fn update() -> Redirect {
    // Update the user's profile...

    Redirect::back().with("status", "Profile updated!")
}
```

<!-- The next page reads the message once. A view reads it with [`session("status")`](templates.md#session-data), and an Inertia page receives it in its [flash data](inertia.md#flash-data). Flash data needs a session, so `with` works only on routes in the `web` middleware group. -->
다음 페이지는 메시지를 한 번 읽습니다. 뷰는 [`session("status")`](templates.md#session-data)으로 메시지를 읽고, Inertia 페이지는 [flash data](inertia.md#flash-data)으로 메시지를 받습니다. 플래시 데이터에는 세션이 필요하므로 `with`은 `web` 미들웨어 그룹의 라우트에서만 작동합니다.

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that needs a login, [`Authenticate`](authentication.md#redirecting-guests) sends them to the login page first. After they log in, `Redirect::intended` sends them on to the page they wanted. If there isn't one, it redirects to the route you give it: -->
비로그인 사용자가 로그인이 필요한 페이지를 방문하면 [`Authenticate`](authentication.md#redirecting-guests)이 먼저 로그인 페이지로 보냅니다. 로그인한 후에는 `Redirect::intended`이 원래 방문하려던 페이지로 보냅니다. 해당 페이지가 없으면 지정한 라우트로 리디렉션합니다:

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

<!-- Redirects use `302 Found` by default. To use another status, pass a number or a `StatusCode` to `status`, or call `permanent` for a `301`: -->
리디렉션은 기본적으로 `302 Found`을 사용합니다. 다른 상태를 사용하려면 숫자나 `StatusCode`을 `status`에 전달하거나, `301`을 사용하도록 `permanent`을 호출하세요:

```rust
Redirect::to("/login").status(303);
Redirect::to("/new-home").permanent();
```

<!-- Inertia needs a `303` after a `PUT`, `PATCH`, or `DELETE` request, and Laravel [changes the status for you](inertia.md#redirects). -->
Inertia는 `PUT`, `PATCH` 또는 `DELETE` 요청 후에 `303`이 필요하며, Laravel은 [changes the status for you](inertia.md#redirects).

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be public, such as invoices and reports that only their owner may see. Return them from a handler as a `File`, after any checks the route needs. -->
소유자만 볼 수 있는 청구서나 보고서처럼 일부 파일은 공개하면 안 됩니다. 라우트에 필요한 검사를 수행한 후 핸들러에서 이러한 파일을 `File`로 반환하세요.

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To make the user's browser download a file, return `File::download` with the file's path. The browser saves it under the file's name on disk, unless you give it another with `name`: -->
사용자의 브라우저에서 파일을 다운로드하게 하려면 파일 경로와 함께 `File::download`를 반환하세요. `name`으로 다른 이름을 지정하지 않으면 브라우저는 디스크에 있는 파일의 이름으로 저장합니다:

```rust
use laravel::http::File;

pub async fn report() -> File {
    File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To show a file in the browser instead of downloading it, such as an image or a PDF, return `File::new`: -->
이미지나 PDF 같은 파일을 다운로드하는 대신 브라우저에 표시하려면 `File::new`를 반환하세요:

```rust
use laravel::http::File;
use laravel::prelude::*;

pub async fn invoice(Params(id): Params<u64>) -> File {
    File::new(format!("storage/invoices/{id}.pdf"))
}
```

<!-- For both kinds of file, the content type comes from the file's extension, and browsers may cache the file and resume a download. A missing file is a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path), not the working directory. -->
두 종류의 파일 모두 콘텐츠 유형은 파일 확장자에서 결정되며, 브라우저는 파일을 캐시하고 다운로드를 재개할 수 있습니다. 파일이 없으면 `404`입니다. 상대 경로는 작업 디렉터리가 아닌 애플리케이션의 [base path](configuration.md#the-base-path)을 기준으로 해석됩니다.

<!-- If a file has no extension, give it a content type with `content_type`: -->
파일에 확장자가 없으면 `content_type`으로 콘텐츠 유형을 지정하세요:

```rust
pub async fn avatar(Params(id): Params<u64>) -> File {
    File::new(format!("storage/avatars/{id}")).content_type("image/png")
}
```

<!-- For a file you wrote only for this response, such as a temporary export, call `delete_after_send()`, and Laravel deletes the file once it's sent. -->
임시 내보내기 파일처럼 이 응답만을 위해 작성한 파일에는 `delete_after_send()`를 호출하세요. 그러면 Laravel이 파일 전송을 마친 후 해당 파일을 삭제합니다.

<!--
> [!NOTE]
> Laravel serves the files in your `public` directory without a route. `File` is for files that your routes decide to serve.
-->
> [!NOTE]
> Laravel은 라우트 없이 `public` 디렉터리의 파일을 제공합니다. `File`는 라우트에서 제공하기로 결정한 파일을 위한 것입니다.

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- To offer content your application generates as a download, such as a CSV export, you don't need to write it to disk first. Return a `Download` with a name and the content. The content type comes from the name: -->
CSV 내보내기처럼 애플리케이션이 생성한 콘텐츠를 다운로드로 제공할 때는 먼저 디스크에 쓸 필요가 없습니다. 이름과 콘텐츠를 담은 `Download`을 반환하세요. 콘텐츠 유형은 이름에서 결정됩니다:

```rust
use laravel::http::Download;

pub async fn export() -> laravel::Result<Download> {
    let users = User::all().await?;

    let mut csv = String::from("name,email\n");

    for user in users {
        csv.push_str(&format!("{},{}\n", user.name, user.email));
    }

    Ok(Download::new("users.csv", csv))
}
```

<!-- For a large export, pass `Download::stream` a [stream](#streamed-responses) of chunks. Laravel sends each chunk as it's made, so the whole file never needs to fit in memory. For chunks made from a query that can fail part way, such as rows from a model's `cursor`, use `Download::try_stream`. -->
대용량 데이터를 내보내려면 청크의 [stream](#streamed-responses)을 `Download::stream`에 전달하세요. Laravel은 각 청크가 생성되는 대로 전송하므로 파일 전체를 메모리에 담을 필요가 없습니다. 모델의 `cursor`에서 가져온 행처럼 도중에 실패할 수 있는 쿼리로 생성한 청크에는 `Download::try_stream`을 사용하세요.

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to make, such as an AI model's answer, which arrives token by token. A streamed response sends each chunk as soon as you have it, so the user sees the answer grow instead of waiting for all of it. Return `Streamed::channel` with a producer. The producer starts once the handler returns, and sends chunks with `sender.send`: -->
토큰 단위로 도착하는 AI 모델의 답변처럼 생성하는 데 시간이 걸리는 응답도 있습니다. 스트리밍 응답은 각 청크가 준비되는 즉시 전송하므로 사용자는 전체 답변이 완성될 때까지 기다리는 대신 답변이 점점 늘어나는 모습을 볼 수 있습니다. 생산자를 지정한 `Streamed::channel`을 반환하세요. 생산자는 핸들러가 반환된 후 시작되며, `sender.send`으로 청크를 전송합니다:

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

<!-- `send` fails once the client disconnects, so `?` stops the producer. Laravel [reports](errors.md#reporting-errors) any other error the producer returns, and ends the response abruptly, so the client can tell it was cut short. Streamed responses are `text/plain` unless you set a `content_type`. -->
클라이언트의 연결이 끊기면 `send`이 실패하므로 `?`가 생산자를 중지합니다. Laravel은 생산자가 반환하는 그 밖의 모든 오류를 [reports](errors.md#reporting-errors)하고 응답을 갑자기 종료하므로 클라이언트는 응답이 도중에 끊겼음을 알 수 있습니다. `content_type`을 설정하지 않으면 스트리밍 응답은 `text/plain`입니다.

<!-- Laravel saves the session before it sends the body. Change the [session](session.md) in the handler, before you return the response, not in the producer. -->
Laravel은 본문을 전송하기 전에 세션을 저장합니다. [session](session.md)은 생산자가 아니라 핸들러에서 응답을 반환하기 전에 변경하세요.

<!-- If you already have a stream of chunks, return `Streamed::new(chunks)` instead. The `laravel::stream` module has the stream utilities. Import `StreamExt` for methods such as `map` and `filter`, and call `stream::iter(..)` to make a stream from values you already have. -->
이미 청크 스트림이 있다면 대신 `Streamed::new(chunks)`을 반환하세요. `laravel::stream` 모듈에는 스트림 유틸리티가 있습니다. `map` 및 `filter` 같은 메서드를 사용하려면 `StreamExt`를 가져오고, 이미 가지고 있는 값으로 스트림을 만들려면 `stream::iter(..)`를 호출하세요.

<!-- On the frontend, the `useStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` reads a streamed response as it arrives. Install the package for your frontend: -->
프런트엔드에서는 `@laravel/stream-react` 및 `@laravel/stream-vue`의 `useStream` 훅이 스트리밍 응답을 도착하는 대로 읽습니다. 프런트엔드에 맞는 패키지를 설치하세요:

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.post` in your `web` routes, such as `route.post("/deploy", deploys::deploy)`. The hook sends the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Call `send` to start the request, and `data` grows as each chunk arrives: -->
`useStream`은 `POST` 요청을 보내므로 `route.post("/deploy", deploys::deploy)`와 같은 `web` 라우트에서 `route.post`로 라우트를 등록하세요. 이 훅은 `web` 그룹이 설정하는 `XSRF-TOKEN` 쿠키의 CSRF 토큰을 전송합니다. `send`을 호출하면 요청이 시작되고, 각 청크가 도착할 때마다 `data`가 늘어납니다:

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

<!-- To send a large list as JSON without holding it all in memory, such as every user, return a `JsonStream`. `try_new` takes a stream that can fail, such as a model query's `cursor`, which reads one row at a time. `key` wraps the list in an object: -->
모든 사용자와 같은 대규모 목록을 메모리에 전부 보관하지 않고 JSON으로 보내려면 `JsonStream`을 반환하세요. `try_new`은 모델 쿼리의 `cursor`처럼 실패할 수 있는 스트림을 받으며, 이 스트림은 한 번에 한 행씩 읽습니다. `key`은 목록을 객체로 감쌉니다:

```rust
use laravel::http::JsonStream;

use crate::models::User;

pub async fn users() -> JsonStream {
    JsonStream::try_new(User::query().cursor()).key("users") // {"users":[{"id":1,...},...]}
}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees broken JSON rather than a list that looks complete. For a stream that can't fail, use `JsonStream::new`. -->
쿼리가 도중에 실패하면 Laravel은 오류를 [reports](errors.md#reporting-errors)하고 응답을 갑자기 종료하므로, 클라이언트는 완전해 보이는 목록 대신 깨진 JSON을 받게 됩니다. 실패할 수 없는 스트림에는 `JsonStream::new`을 사용하세요.

<!-- On the frontend, the `useJsonStream` hook reads the response as `useStream` does, and parses the JSON once the stream finishes. -->
프런트엔드에서 `useJsonStream` 훅은 `useStream`과 같은 방식으로 응답을 읽고, 스트림이 끝나면 JSON을 파싱합니다.

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- To update a page as things happen on the server, such as adding each new task to a list, send server-sent events. The browser reads them with its `EventSource` API. Return an `EventStream` with a stream of events. Each event has a name, which the page listens for, and data. The data may be text, `Html`, `Json`, or a view, which Laravel renders as it sends the event: -->
새 작업을 목록에 하나씩 추가하는 것처럼 서버에서 일어나는 일에 따라 페이지를 업데이트하려면 서버 전송 이벤트를 보내세요. 브라우저는 `EventSource` API로 이벤트를 읽습니다. 이벤트 스트림을 담은 `EventStream`을 반환하세요. 각 이벤트에는 페이지에서 수신을 대기하는 이름과 데이터가 있습니다. 데이터는 텍스트, `Html`, `Json` 또는 뷰일 수 있으며, Laravel은 이벤트를 보낼 때 뷰를 렌더링합니다:

```rust
use laravel::http::sse::{Event, EventStream};
use laravel::prelude::*;
use laravel::stream::{self, StreamExt};

pub async fn tasks() -> EventStream {
    let tasks = stream::iter(["Write the docs", "Ship it"]);

    EventStream::new(tasks.map(|task| Event::new("task-added", view("tasks.index", data! { task }).fragment("row"))))
}
```

<!-- Data sent on its own, instead of as an `Event`, becomes an `update` event, which the `useEventStream` hook of `@laravel/stream-react` and `@laravel/stream-vue` listens for: -->
`Event` 형태가 아닌 데이터만 보내면 `update` 이벤트가 되며, `@laravel/stream-react`과 `@laravel/stream-vue`의 `useEventStream` 훅이 이 이벤트의 수신을 대기합니다:

```rust
EventStream::new(stream::iter(1..=3).map(|done| Json(json!({ "done": done }))))
```

<!-- When its events run out, a stream sends an `update` event of `</stream>`, which tells the `@laravel/stream` hooks that it's finished. Use `end_with(..)` to send a different event, or `without_end_event()` to send none. While no events arrive, the stream sends a comment every 15 seconds, so proxies don't close the connection. -->
이벤트가 더 이상 없으면 스트림은 `</stream>`을 담은 `update` 이벤트를 보내 `@laravel/stream` 훅에 스트림이 끝났음을 알립니다. 다른 이벤트를 보내려면 `end_with(..)`을 사용하고, 아무 이벤트도 보내지 않으려면 `without_end_event()`를 사용하세요. 이벤트가 도착하지 않는 동안 스트림은 15초마다 주석을 보내 프록시가 연결을 닫지 않도록 합니다.

<!--
> [!NOTE]
> If you use a plain `EventSource`, close it when the end event arrives. Otherwise, the browser reconnects, as it would after a dropped connection.
-->
> [!NOTE]
> 기본 `EventSource`을 사용한다면 종료 이벤트가 도착할 때 닫으세요. 그렇지 않으면 브라우저는 연결이 끊겼을 때처럼 다시 연결합니다.

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- When several handlers build the same kind of response, you may give it a type of its own by implementing `IntoResponse`. Handlers then return the type: -->
여러 핸들러가 같은 종류의 응답을 구성한다면 `IntoResponse`을 구현하여 해당 응답에 고유한 타입을 부여할 수 있습니다. 그러면 핸들러는 이 타입을 반환합니다:

```rust
use laravel::http::{IntoResponse, Json, Response, StatusCode};

pub struct Accepted<T>(pub T);

impl<T: Serialize> IntoResponse for Accepted<T> {
    fn into_response(self) -> Response {
        (StatusCode::ACCEPTED, Json(self.0)).into_response()
    }
}
```

<!-- The type also gets `with_header`, `with_cookie`, and the other response methods. -->
이 타입에는 `with_header`, `with_cookie` 및 기타 응답 메서드도 제공됩니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test a response, request its route in a test and assert what came back. These tests check the `feed` and `dashboard` handlers from earlier on this page, registered at `/feed` and `/dashboard`: -->
응답을 테스트하려면 테스트에서 해당 라우트에 요청을 보내고 반환된 결과를 검증하세요. 다음 테스트는 이 페이지 앞부분에서 살펴본 `feed` 및 `dashboard` 핸들러를 확인합니다. 이 핸들러들은 `/feed` 및 `/dashboard`에 등록되어 있습니다:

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

<!-- [Available assertions](testing.md#available-assertions) lists the assertions for statuses, headers, cookies, redirects, and JSON. To check the page a redirect leads to, [follow the redirect](testing.md#following-redirects). -->
[Available assertions](testing.md#available-assertions)에는 상태, 헤더, 쿠키, 리디렉션 및 JSON에 대한 검증 메서드가 나열되어 있습니다. 리디렉션으로 이동하는 페이지를 확인하려면 [follow the redirect](testing.md#following-redirects).
