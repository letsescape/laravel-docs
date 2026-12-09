<!-- # URL Generation -->
# URL Generation

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Models and your own types](#models-and-your-own-types)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Models and your own types](#models-and-your-own-types)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application links to itself all the time: a "View post" link in a template, a `Location` header in an API response, an unsubscribe link in an email, a redirect after a form submission. The `laravel::url` module builds these links as absolute URLs. -->
애플리케이션은 템플릿의 "게시물 보기" 링크, API 응답의 `Location` 헤더, 이메일의 구독 취소 링크, 폼 제출 후 리디렉션 등에서 끊임없이 자기 자신을 가리키는 링크를 사용합니다. `laravel::url` 모듈은 이러한 링크를 절대 URL로 생성합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- During a request, URLs start with the scheme and host the request arrived with. A [queued job](queues.md) or a [console command](console.md) has no request, so its URLs start with `APP_URL` instead. Set it to your application's public URL, or the links in emails that your jobs send point to `http://localhost`: -->
요청을 처리하는 동안 URL은 요청이 들어온 스킴과 호스트로 시작합니다. [queued job](queues.md) 또는 [console command](console.md)에는 요청이 없으므로 URL은 대신 `APP_URL`로 시작합니다. 이를 애플리케이션의 공개 URL로 설정하세요. 그렇지 않으면 작업이 보내는 이메일의 링크가 `http://localhost`을 가리킵니다:

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- Routes in Laravel don't have names. Instead, you generate a route's URL from its handler with `url::route`. When you change the route's URI, every link follows it, and when you rename or remove the handler, every link to it fails to compile. For a route registered as `route.get("/users/{user}", users::show)`, a handler may link to user `1` like this: -->
Laravel의 라우트에는 이름이 없습니다. 대신 `url::route`을 사용하여 핸들러로부터 라우트의 URL을 생성합니다. 라우트의 URI를 변경하면 모든 링크가 그 변경을 따르고, 핸들러의 이름을 바꾸거나 핸들러를 제거하면 해당 핸들러로 연결되는 모든 링크가 컴파일에 실패합니다. `route.get("/users/{user}", users::show)`로 등록된 라우트의 경우, 핸들러에서 다음과 같이 사용자 `1`로 연결되는 링크를 생성할 수 있습니다:

```rust
use laravel::url;

let url = url::route(users::show, 1)?; // "http://example.com/users/1"
```

<!-- `route` returns a `laravel::Result`, because the handler might not handle any route, or a parameter might be missing. In a handler, `?` turns the failure into an [error](errors.md) response. -->
핸들러가 어떤 라우트도 처리하지 않거나 매개변수가 누락될 수 있으므로 `route`은 `laravel::Result`을 반환합니다. 핸들러에서 `?`는 실패를 [error](errors.md) 응답으로 변환합니다.

<!-- Templates can't name a Rust function, so they name the handler's path instead: `{{ route("users::show", user) }}`. See [Templates](templates.md#urls). To redirect to a route, return [`Redirect::route`](responses.md#redirecting-to-routes), which takes the same parameters. -->
템플릿에서는 Rust 함수를 이름으로 지정할 수 없으므로 대신 핸들러의 경로를 지정합니다: `{{ route("users::show", user) }}`. [Templates](templates.md#urls)을 참조하세요. 라우트로 리디렉션하려면 동일한 매개변수를 받는 [`Redirect::route`](responses.md#redirecting-to-routes)를 반환하세요.

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- Parameters fill the route's `{placeholders}` in order. Pass a single value, a tuple of values, or `()` when the route has none. You may also pass parameters by name, and any named parameter that doesn't match a placeholder goes into the query string: -->
매개변수는 라우트의 `{placeholders}`을 순서대로 채웁니다. 단일 값이나 값의 튜플을 전달하고, 라우트에 매개변수가 없으면 `()`을 전달하세요. 매개변수를 이름으로 전달할 수도 있으며, 플레이스홀더와 일치하지 않는 이름의 매개변수는 쿼리 문자열에 들어갑니다:

```rust
url::route(home::show, ())?;                                 // "http://example.com"
url::route(users::show, 1)?;                                 // "http://example.com/users/1"
url::route(comments::show, (1, 2))?;                         // "http://example.com/posts/1/comments/2"
url::route(users::index, [("page", 2)])?;                    // "http://example.com/users?page=2"
url::route(users::show, [("user", "1"), ("tab", "posts")])?; // "http://example.com/users/1?tab=posts"
```

<!-- To leave out trailing [optional parameters](routing.md#optional-parameters), don't pass them. A `None` leaves out its parameter too, so you may pass along the `Option` values your handler received. For a route at `/archive/{year?}/{month?}`: -->
끝부분의 [optional parameters](routing.md#optional-parameters)을 생략하려면 전달하지 마세요. `None`도 해당 매개변수를 생략하므로 핸들러가 받은 `Option` 값을 그대로 전달할 수 있습니다. `/archive/{year?}/{month?}` 경로의 라우트인 경우:

```rust
url::route(archive::show, ())?;                 // "http://example.com/archive"
url::route(archive::show, (2026, 10))?;         // "http://example.com/archive/2026/10"
url::route(archive::show, (2026, None::<u8>))?; // "http://example.com/archive/2026"
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- A route in a [domain group](routing.md#domain-routing) takes the URL's host from its domain. Always pass the domain's parameters, because Laravel never takes them from the current request. Positional parameters fill the domain first, then the path. For a route at `/users/{user}` in a `{account}.example.com` group: -->
[domain group](routing.md#domain-routing)에 있는 라우트는 해당 도메인에서 URL의 호스트를 가져옵니다. Laravel은 현재 요청에서 도메인 매개변수를 가져오지 않으므로 항상 도메인 매개변수를 전달하세요. 위치 기반 매개변수는 도메인을 먼저 채운 다음 경로를 채웁니다. `{account}.example.com` 그룹의 `/users/{user}`에 있는 라우트의 경우:

```rust
url::route(users::show, ("acme", 42))?;                          // "http://acme.example.com/users/42"
url::route(users::show, [("account", "acme"), ("user", "42")])?; // "http://acme.example.com/users/42"
```

<a name="models-and-your-own-types"></a>
<!-- ### Models and your own types -->
### Models and your own types

<!-- You'll often link to a [model](models.md), so you may pass the model itself. It fills the parameter with its key, with the field its `route_key` names, or with the field the placeholder names, such as the slug for `{post:slug}`. This API handler returns a post with a link to its comments: -->
[model](models.md)에 링크하는 경우가 많으므로 모델 자체를 전달할 수도 있습니다. 모델은 자신의 키, 자신의 `route_key`에서 지정한 필드 또는 플레이스홀더가 지정한 필드(예: `{post:slug}`의 슬러그)로 매개변수를 채웁니다. 이 API 핸들러는 댓글 링크가 포함된 게시물을 반환합니다:

```rust
use laravel::prelude::*;
use laravel::url;

pub async fn show(post: Post) -> laravel::Result<Json<serde_json::Value>> {
    Ok(Json(json!({
        "title": post.title,
        "comments_url": url::route(comments::index, &post)?, // "http://example.com/posts/42/comments"
    })))
}
```

<!-- Strings, integers, UUIDs, and ULIDs work as parameters too. To pass another type of your own, implement `RouteParam`: -->
문자열, 정수, UUID, ULID도 매개변수로 사용할 수 있습니다. 직접 정의한 다른 타입을 전달하려면 `RouteParam`를 구현하세요:

```rust
use laravel::url::{self, RouteParam};

pub struct Slug(pub String);

impl RouteParam for Slug {
    fn to_route_param(&self) -> String {
        self.0.clone()
    }
}

let url = url::route(posts::show, &Slug("hello-world".to_owned()))?; // "http://example.com/posts/hello-world"
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- For a page that isn't a route of yours, such as a static file, `url::to` turns a path into an absolute URL. A full URL, such as `https://laravel.com`, comes back unchanged: -->
정적 파일처럼 직접 정의한 라우트가 아닌 페이지의 경우, `url::to`는 경로를 절대 URL로 변환합니다. `https://laravel.com`와 같은 전체 URL은 변경 없이 반환됩니다:

```rust
use laravel::url;

let url = url::to("/about"); // "http://example.com/about"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. `vendor_asset` generates the URL of one of those files, with a hash of the file in the query string. The URL changes whenever the file does, so browsers never use a stale copy: -->
[package](packages.md#assets)는 자체 CSS, JavaScript, 이미지를 제공할 수 있습니다. `vendor_asset`는 쿼리 문자열에 파일의 해시를 포함하여 이러한 파일 중 하나의 URL을 생성합니다. 파일이 변경될 때마다 URL도 변경되므로 브라우저는 오래된 사본을 사용하지 않습니다:

```rust
let url = url::vendor_asset("inspire", "inspire.css"); // "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- The request knows its own URL. A handler may read it with `url` or `full_url`, and the [session](session.md) remembers the last page the user visited: -->
요청은 자신의 URL을 알고 있습니다. 핸들러는 `url` 또는 `full_url`로 URL을 읽을 수 있으며, [session](session.md)는 사용자가 마지막으로 방문한 페이지를 기억합니다:

```rust
use laravel::prelude::*;

pub async fn show(request: Request, session: Session) -> String {
    let current = request.url();            // "http://example.com/users"
    let with_query = request.full_url();    // "http://example.com/users?page=2"
    let previous = session.previous_url();  // Some("http://example.com/dashboard")

    // ...
}
```

<!-- To link to the current page with one query parameter changed, such as a sort order, see [Requests](requests.md#request-path-host-and-method). To redirect the user to the page they came from, return [`Redirect::back()`](responses.md#redirecting-back). -->
정렬 순서와 같은 쿼리 매개변수 하나를 변경하여 현재 페이지에 링크하려면 [Requests](requests.md#request-path-host-and-method)를 참조하세요. 사용자를 이전에 있던 페이지로 리디렉션하려면 [`Redirect::back()`](responses.md#redirecting-back)를 반환하세요.

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Anyone who receives the link may change the user ID in it, so you need to know that the URL is the one you created. A signed URL carries a signature in its query string, and changing any part of the URL breaks the signature. -->
뉴스레터의 구독 취소 링크처럼 일부 링크는 사용자에게 로그인을 요구하지 않고 사용자를 대신하여 작업을 수행합니다. 링크를 받은 사람은 누구나 링크에 있는 사용자 ID를 변경할 수 있으므로, 해당 URL이 자신이 생성한 URL인지 확인해야 합니다. 서명된 URL은 쿼리 문자열에 서명을 포함하며, URL의 어느 부분이든 변경하면 서명이 무효화됩니다.

<!-- To create a signed URL, use `signed_route`. It takes the same parameters as `route`: -->
서명된 URL을 만들려면 `signed_route`을 사용하세요. `route`과 동일한 매개변수를 받습니다:

```rust
use laravel::url;

let url = url::signed_route(newsletter::unsubscribe, 1)?; // "http://example.com/unsubscribe/1?signature=…"
```

<!-- For a link that should stop working after a while, such as an invoice download, use `temporary_signed_route`. Give it a span from now, or the [moment](time.md) when the link expires: -->
청구서 다운로드처럼 일정 시간이 지나면 작동하지 않아야 하는 링크에는 `temporary_signed_route`을 사용하세요. 지금부터의 기간이나 링크가 만료되는 [moment](time.md)을 전달하세요:

```rust
use laravel::prelude::*;
use laravel::url;

let url = url::temporary_signed_route(invoices::download, 30.minutes(), 42)?;
```

<!-- Laravel signs URLs with your application's `APP_KEY`, so signing fails without one. Signed URLs use the `signature` and `expires` query parameters, so don't give your own parameters those names. -->
Laravel은 애플리케이션의 `APP_KEY`으로 URL에 서명하므로, 이것이 없으면 서명에 실패합니다. 서명된 URL은 `signature` 및 `expires` 쿼리 매개변수를 사용하므로, 직접 정의하는 매개변수에는 이 이름을 사용하지 마세요.

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in your route file. It responds with a `403` when the signature is missing, wrong, or expired: -->
유효한 서명이 없는 요청을 거부하려면 라우트 파일에서 해당 라우트에 `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes)를 할당하세요. 서명이 없거나 잘못되었거나 만료된 경우 `403`로 응답합니다:

```rust
use laravel::http::middleware::ValidateSignature;

route.get("/unsubscribe/{user}", newsletter::unsubscribe).middleware(ValidateSignature::new());
```

<!-- You may also check the signature yourself in a handler, with the request's `has_valid_signature` method: -->
요청의 `has_valid_signature` 메서드를 사용하여 핸들러에서 직접 서명을 확인할 수도 있습니다:

```rust
use laravel::prelude::*;

pub async fn unsubscribe(request: Request) -> laravel::Result<Redirect> {
    laravel::abort_unless(request.has_valid_signature(), 403)?;

    // Unsubscribe the user...

    Ok(Redirect::to("/"))
}
```

<!--
> [!WARNING]
> The signature covers the URL, not the request body. A form or JSON field with the same name as a query parameter replaces it in `request.input`, so read signed values from route parameters or with `request.query`.
-->
> [!WARNING]
> 서명은 요청 본문이 아닌 URL에 적용됩니다. 쿼리 매개변수와 이름이 같은 폼 또는 JSON 필드가 있으면 `request.input`에서 해당 쿼리 매개변수를 대체하므로, 서명된 값은 라우트 매개변수에서 읽거나 `request.query`를 사용하여 읽으세요.

<!-- Some email providers add tracking parameters, such as `utm_source`, to every link, which breaks the signature. To let the middleware ignore them on one route, list them with `ignore`: -->
일부 이메일 제공업체는 모든 링크에 `utm_source`과 같은 추적 매개변수를 추가하며, 이로 인해 서명이 무효화됩니다. 특정 라우트에서 미들웨어가 이러한 매개변수를 무시하도록 하려면 `ignore`로 나열하세요:

```rust
ValidateSignature::new().ignore(["utm_source", "utm_campaign"])
```

<!-- To ignore them on every signed URL, list them in `APP_SIGNED_URL_IGNORE` instead. `has_valid_signature` ignores them too: -->
모든 서명된 URL에서 이러한 매개변수를 무시하려면 대신 `APP_SIGNED_URL_IGNORE`에 나열하세요. `has_valid_signature`도 이러한 매개변수를 무시합니다:

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

<!-- Anyone may change an ignored parameter, so don't trust its value. -->
무시되는 매개변수는 누구나 변경할 수 있으므로 그 값을 신뢰하지 마세요.

<!-- If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its check. -->
애플리케이션이 TLS를 종료하는 로드 밸런서 뒤에서 실행된다면 [trust the load balancer](middleware.md#trusting-proxies). 그렇지 않으면 모든 요청이 `http`로 도착하는 것처럼 보이므로, `https`용으로 서명된 URL은 검증에 실패합니다.

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- When someone opens a signed link that has expired or been changed, they see the generic `403` error page. The error is an `InvalidSignature`: `InvalidSignature::Expired` when a temporary link has run out, and `InvalidSignature::Incorrect` otherwise. To offer a fresh link instead, register a [renderer](errors.md#rendering-errors) in `src/app.rs`: -->
누군가 만료되었거나 변경된 서명된 링크를 열면 일반적인 `403` 오류 페이지가 표시됩니다. 이 오류는 `InvalidSignature`이며, 임시 링크가 만료된 경우에는 `InvalidSignature::Expired`이고 그 외에는 `InvalidSignature::Incorrect`입니다. 대신 새 링크를 제공하려면 `src/app.rs`에 [renderer](errors.md#rendering-errors)를 등록하세요:

```rust
use laravel::url::InvalidSignature;

.with_exceptions(|exceptions, _| {
    exceptions.render(|invalid: &InvalidSignature, _request, status| {
        (*invalid == InvalidSignature::Expired).then_some((status, "This link has expired. Please request a new one."))
    });
})
```
