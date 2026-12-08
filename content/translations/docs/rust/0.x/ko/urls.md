<!-- # URL Generation -->
# URL Generation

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

<!-- The `laravel::url` module provides helpers for generating absolute URLs to your application's routes, paths, and package assets. For example, when you build an API response that links to a post's comments, or send a customer an email with an unsubscribe link, `laravel::url` builds the full URL using the right scheme and host. -->
`laravel::url` 모듈은 애플리케이션의 라우트, 경로, 패키지 자산에 대한 절대 URL을 생성하는 헬퍼를 제공합니다. 예를 들어 게시물의 댓글 링크를 포함한 API 응답을 만들거나 구독 해지 링크가 담긴 이메일을 고객에게 보낼 때 `laravel::url`은 올바른 스킴과 호스트로 전체 URL을 생성합니다.

<!-- You may also generate signed URLs that protect route and query parameters from tampering, or expire automatically after a period of time. -->
라우트 및 쿼리 파라미터의 변조를 방지하거나 일정 시간 후 자동으로 만료되는 서명된 URL도 생성할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- During an HTTP request, generated URLs use the scheme and host that the request arrived with. Outside of a request (for example, in a [queued job](queues.md) or a [console command](console.md)), Laravel uses the `APP_URL` environment variable instead. Make sure to set `APP_URL` to your application's public URL in production so links sent from background jobs don't point to `http://localhost`: -->
HTTP 요청 중에 생성되는 URL은 요청이 들어올 때 사용된 스킴과 호스트를 사용합니다. 요청 외부(예: [queued job](queues.md) 또는 [console command](console.md))에서는 Laravel이 대신 `APP_URL` 환경 변수를 사용합니다. 백그라운드 작업에서 전송한 링크가 `http://localhost`을 가리키지 않도록 프로덕션 환경에서는 반드시 `APP_URL`을 애플리케이션의 공개 URL로 설정하세요:

```ini
APP_URL=https://example.com
```

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- You may generate a URL to any of your application's routes by passing its handler function to `route!` (available in the [prelude](prelude.md)). Because links reference the handler directly, every generated URL updates automatically if you change the route's URI, and renaming or removing a handler produces a compile-time error instead of a broken link. -->
핸들러 함수를 [prelude](prelude.md)에서 제공하는 `route!`에 전달하면 애플리케이션의 모든 라우트에 대한 URL을 생성할 수 있습니다. 링크가 핸들러를 직접 참조하므로 라우트 URI를 바꾸면 생성된 URL이 모두 자동으로 갱신됩니다. 핸들러 이름을 바꾸거나 삭제하면 깨진 링크 대신 컴파일 오류가 발생합니다.

<!-- For example, given a route registered as `route.get("/users/{user}", users::show)`, you may generate the URL for user `1` like this: -->
예를 들어 `route.get("/users/{user}", users::show)`로 등록한 라우트가 있다면 사용자 `1`의 URL을 다음과 같이 생성할 수 있습니다.

```rust
use laravel::prelude::*;

let url = route!(users::show, 1)?; // "http://example.com/users/1"
```

<!-- `route!` returns a `laravel::Result` because the handler might not be registered on a route, or a required parameter might be missing. In a handler, `?` turns that failure into an [error](errors.md) response. When you need a function rather than a macro, like inside generic code, call `url::route(handler, params)` directly. -->
핸들러가 라우트에 등록되어 있지 않거나 필수 매개변수가 누락되었을 수 있으므로 `route!`는 `laravel::Result`를 반환합니다. 핸들러에서 `?`는 이러한 실패를 [error](errors.md) 응답으로 변환합니다. 제네릭 코드 내부처럼 매크로 대신 함수가 필요한 경우에는 `url::route(handler, params)`를 직접 호출하세요.

<!-- In a template, pass the handler's path as a string instead: `{{ route("users::show", user) }}`. To learn more about generating links in views, check out the templates guide's section on [URLs](templates.md#urls). If you'd like to redirect the user to a route from a handler, return [`redirect!`](responses.md#redirecting-to-routes), which accepts the same parameters. -->
템플릿에서는 대신 핸들러의 경로를 문자열로 전달하세요: `{{ route("users::show", user) }}`. 뷰에서 링크를 생성하는 방법을 자세히 알아보려면 템플릿 가이드의 [URLs](templates.md#urls) 섹션을 확인하세요. 핸들러에서 사용자를 특정 라우트로 리디렉션하려면 동일한 매개변수를 받는 [`redirect!`](responses.md#redirecting-to-routes)를 반환하세요.

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- When a route has no parameters, pass its handler alone. For routes with `{placeholders}`, pass positional arguments in order: -->
라우트에 파라미터가 없으면 핸들러만 전달합니다. `{placeholders}`가 있는 라우트에는 위치 인수를 순서대로 전달하세요.

```rust
route!(home::show)?;           // "http://example.com"
route!(users::show, 1)?;       // "http://example.com/users/1"
route!(comments::show, 1, 2)?; // "http://example.com/posts/1/comments/2"
```

<!-- You may also pass parameters by name with `key = value`. Named parameters may mix models, numbers, and strings in the same call, and any named parameter that doesn't match a route placeholder is appended to the URL's query string: -->
`key = value`로 이름을 지정해 파라미터를 전달할 수도 있습니다. 이름 있는 파라미터는 한 번의 호출에서 모델, 숫자, 문자열을 섞어 사용할 수 있습니다. 라우트 플레이스홀더와 일치하지 않는 이름 있는 파라미터는 URL의 쿼리 문자열에 추가됩니다.

```rust
// "http://example.com/users?page=2"
route!(users::index, page = 2)?;

// "http://example.com/users/1?tab=posts"
route!(users::show, user = 1, tab = "posts")?;
```

<!-- For query parameter names that aren't Rust identifiers, quote the key: `route!(users::index, "utm-source" = "newsletter")?`. -->
쿼리 매개변수 이름이 Rust 식별자가 아닌 경우에는 키를 따옴표로 감싸세요: `route!(users::index, "utm-source" = "newsletter")?`.

<!-- To omit trailing [optional parameters](routing.md#optional-parameters), leave them out or pass `None`. Passing `None` lets you forward `Option` values that your handler received directly to `route!`. For a route at `/archive/{year?}/{month?}`: -->
끝에 있는 [optional parameters](routing.md#optional-parameters)를 생략하려면 해당 매개변수를 전달하지 않거나 `None`을 전달하세요. `None`을 전달하면 핸들러가 받은 `Option` 값을 `route!`에 직접 전달할 수 있습니다. `/archive/{year?}/{month?}` 경로의 라우트에서는:

```rust
route!(archive::show)?;                 // "http://example.com/archive"
route!(archive::show, 2026, 10)?;       // "http://example.com/archive/2026/10"
route!(archive::show, 2026, None::<u8>)?; // "http://example.com/archive/2026"
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- When a route is defined inside a [domain group](routing.md#domain-routing), `route!` builds the URL's host from that domain. You must always pass the domain's parameters explicitly, because Laravel never infers them from the current request. Positional parameters fill the domain placeholders first, followed by the path placeholders. -->
[domain group](routing.md#domain-routing) 안에서 정의한 라우트는 `route!`가 해당 도메인으로 URL 호스트를 생성합니다. Laravel은 현재 요청에서 도메인 파라미터를 추론하지 않으므로 항상 명시적으로 전달해야 합니다. 위치 파라미터는 도메인 플레이스홀더를 먼저 채우고 경로 플레이스홀더를 채웁니다.

<!-- For example, given a route at `/users/{user}` inside a `{account}.example.com` group: -->
예를 들어 `{account}.example.com` 그룹에 `/users/{user}` 라우트가 있다면 다음과 같습니다.

```rust
// "http://acme.example.com/users/42"
route!(users::show, "acme", 42)?;

// "http://acme.example.com/users/42"
route!(users::show, account = "acme", user = 42)?;
```

<a name="models-and-your-own-types"></a>
<!-- ### Models and your own types -->
### Models and your own types

<!-- Since you'll often generate links for a [model](models.md), you may pass a reference to the model itself as a route parameter. Laravel automatically extracts the model's primary key, its custom `route_key`, or the specific column named in the route's placeholder (like `slug` for `{post:slug}`). -->
[model](models.md)에 대한 링크를 자주 생성하게 되므로 모델 자체에 대한 참조를 라우트 매개변수로 전달할 수 있습니다. Laravel은 모델의 기본 키, 사용자 정의 `route_key` 또는 라우트의 플레이스홀더에 명시된 특정 열(예: `{post:slug}`의 `slug`)을 자동으로 추출합니다.

<!-- For example, this API handler returns a post along with the URL to its comments: -->
예를 들어, 이 API 핸들러는 게시물과 함께 해당 게시물의 댓글 URL을 반환합니다:

```rust
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::Post;

pub async fn show(post: Post) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({
        "title": post.title,
        // "http://example.com/posts/42/comments"
        "comments_url": route!(comments::index, &post)?,
    })))
}
```

<!-- Strings, integers, UUIDs, and ULIDs all work as route parameters out of the box. If you'd like to pass a custom type of your own, like an enum, implement the `RouteParam` trait: -->
문자열, 정수, UUID, ULID는 모두 별도의 설정 없이 라우트 매개변수로 사용할 수 있습니다. 열거형과 같은 사용자 정의 타입을 전달하려면 `RouteParam` 트레이트를 구현하세요:

```rust
use laravel::prelude::*;
use laravel::url::RouteParam;

pub enum Category {
    Engineering,
    Design,
    Product,
}

impl RouteParam for Category {
    fn to_route_param(&self) -> String {
        match self {
            Self::Engineering => "engineering",
            Self::Design => "design",
            Self::Product => "product",
        }
        .to_owned()
    }
}

// "http://example.com/articles/engineering"
let url = route!(articles::by_category, Category::Engineering)?;
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- Sometimes you need an absolute URL for a path that isn't backed by a route handler, such as a static file in your `public` directory. Pass the path to `url::to`, and Laravel prepends your application's scheme and host. If you pass a full URL like `https://laravel.com`, `url::to` returns it unchanged: -->
때로는 `public` 디렉터리의 정적 파일처럼 라우트 핸들러에 연결되지 않은 경로의 절대 URL이 필요합니다. 경로를 `url::to`에 전달하면 Laravel이 애플리케이션의 스킴과 호스트를 앞에 붙입니다. `https://laravel.com`처럼 전체 URL을 전달하면 `url::to`는 이를 변경 없이 반환합니다:

```rust
use laravel::url;

let url = url::to("/about"); // "http://example.com/about"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. To generate the URL for one of those files, call `url::vendor_asset` with the package's asset namespace and the file's path. Laravel appends a hash of the file to the query string so browsers automatically fetch a fresh copy whenever the file changes: -->
[package](packages.md#assets)는 자체 CSS, JavaScript, 이미지를 제공할 수 있습니다. 이러한 파일의 URL을 생성하려면 패키지의 자산 네임스페이스와 파일 경로로 `url::vendor_asset`을 호출하세요. Laravel은 파일의 해시를 쿼리 문자열에 추가하므로 파일이 변경될 때마다 브라우저가 새 복사본을 자동으로 가져옵니다.

```rust
// "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
let url = url::vendor_asset("inspire", "inspire.css");
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- To read the URL of the incoming request in a handler, call `url` or `full_url` on the `Request`. To read the last page the user visited, call `previous_url` on the [session](session.md): -->
핸들러에서 수신 요청의 URL을 읽으려면 `Request`의 `url` 또는 `full_url`을 호출합니다. 사용자가 마지막으로 방문한 페이지를 읽으려면 [session](session.md)의 `previous_url`을 호출하세요.

```rust
use laravel::prelude::*;

pub async fn show(request: Request) -> laravel::Result<String> {
    let current = request.url();                       // "http://example.com/users"
    let with_query = request.full_url();               // "http://example.com/users?page=2"
    let previous = request.session()?.previous_url();  // Some("http://example.com/dashboard")

    // ...
}
```

<!-- To learn more about building a link to the current page with query parameters added or removed, check out the requests guide's section on [request path, host, and method](requests.md#request-path-host-and-method). -->
현재 페이지 링크에 쿼리 파라미터를 추가하거나 제거하는 자세한 방법은 요청 가이드의 [request path, host, and method](requests.md#request-path-host-and-method) 절을 확인하세요.

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Because the route is publicly accessible, you need to verify that nobody tampered with the user ID or other parameters in the URL. A signed URL appends a cryptographic `signature` hash to the query string so Laravel can detect if any part of the URL has been modified. -->
뉴스레터의 구독 해지 링크처럼 일부 링크는 로그인 없이 사용자 대신 작업을 수행합니다. 이 라우트는 공개적으로 접근할 수 있으므로 URL의 사용자 ID나 다른 파라미터가 변조되지 않았는지 검증해야 합니다. 서명된 URL은 쿼리 문자열에 암호학적 `signature` 해시를 추가하여 Laravel이 URL의 어느 부분이라도 수정되었는지 감지할 수 있도록 합니다.

<!-- To create a signed URL to a route, call `url::signed_route`, which accepts the same parameters as `url::route`: -->
라우트의 서명된 URL을 생성하려면 `url::route`와 같은 파라미터를 받는 `url::signed_route`를 호출하세요.

```rust
use laravel::url;

// "http://example.com/unsubscribe/1?signature=…"
let url = url::signed_route(newsletter::unsubscribe, 1)?;
```

<!-- If the link should expire after a period of time (for example, a temporary invoice download), use `url::temporary_signed_route`. Pass a duration from now (like `30.minutes()`) or a specific [moment](time.md) when the link should stop working: -->
일정 시간이 지나면 링크가 만료되어야 하는 경우(예: 임시 청구서 다운로드) `url::temporary_signed_route`를 사용하세요. 현재 시점부터의 기간(예: `30.minutes()`)이나 링크가 작동을 중단해야 하는 특정 [moment](time.md)를 전달하세요:

```rust
use laravel::prelude::*;
use laravel::url;

let url = url::temporary_signed_route(invoices::download, 30.minutes(), 42)?;
```

<!-- Laravel signs URLs using your application's `APP_KEY`, so signing fails if `APP_KEY` isn't set. Signed URLs also reserve the `signature` and `expires` query parameters, so avoid using those names for your own route or query parameters. -->
Laravel은 애플리케이션의 `APP_KEY`로 URL에 서명하므로 `APP_KEY`를 설정하지 않으면 서명에 실패합니다. 서명된 URL은 `signature`와 `expires` 쿼리 파라미터를 예약하므로 자체 라우트나 쿼리 파라미터에 이 이름을 사용하지 마세요.

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, assign the `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes) to the route in your route file. It responds with a `403` when the signature is missing, invalid, or expired: -->
유효한 서명이 없는 요청을 거부하려면 라우트 파일에서 해당 라우트에 `ValidateSignature` [middleware](middleware.md#assigning-middleware-to-routes)를 지정합니다. 서명이 없거나 유효하지 않거나 만료되면 `403`으로 응답합니다.

```rust
use laravel::http::middleware::ValidateSignature;

route
    .get("/unsubscribe/{user}", newsletter::unsubscribe)
    .middleware(ValidateSignature);
```

<!-- If you'd rather verify the signature manually inside a handler, call `has_valid_signature` on the `Request`: -->
핸들러 안에서 서명을 직접 검증하려면 `Request`의 `has_valid_signature`를 호출하세요.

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
> The signature covers the URL, not the request body. Read signed values from route parameters, or from the query string with [`Query<T>`](requests.md#query-string-input) or `request.query()`, never from `Valid<T>` or `request.parse()`.
-->
> [!WARNING]
> 서명은 요청 본문이 아닌 URL에 적용됩니다. 서명된 값은 라우트 매개변수에서 읽거나 [`Query<T>`](requests.md#query-string-input) 또는 `request.query()`를 사용하여 쿼리 문자열에서 읽으세요. `Valid<T>` 또는 `request.parse()`에서는 절대 읽지 마세요.

<!-- Some email providers automatically append tracking parameters like `utm_source` to links in outgoing emails, which invalidates the signature. To allow specific query parameters on a single route, pass them to `ValidateSignature::ignore(...)`: -->
일부 이메일 제공업체는 발신 이메일의 링크에 `utm_source` 같은 추적 매개변수를 자동으로 추가하며, 이로 인해 서명이 무효화됩니다. 단일 라우트에서 특정 쿼리 매개변수를 허용하려면 해당 매개변수를 `ValidateSignature::ignore(...)`에 전달하세요:

```rust
route
    .get("/unsubscribe/{user}", newsletter::unsubscribe)
    .middleware(ValidateSignature::ignore(["utm_source", "utm_campaign"]));
```

<!-- To ignore tracking parameters on every signed URL across your application, list them in the `APP_SIGNED_URL_IGNORE` environment variable instead. `request.has_valid_signature()` ignores these parameters as well: -->
애플리케이션 전체의 모든 서명된 URL에서 추적 파라미터를 무시하려면 `APP_SIGNED_URL_IGNORE` 환경 변수에 나열하세요. `request.has_valid_signature()`도 이 파라미터를 무시합니다.

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_campaign,fbclid
```

<!-- Because ignored parameters aren't covered by the signature, anyone can modify them, so never trust their values. -->
무시한 파라미터는 서명으로 보호하지 않아 누구나 변경할 수 있으므로 그 값을 신뢰해서는 안 됩니다.

<!-- If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its signature check. -->
TLS를 종료하는 로드 밸런서 뒤에서 애플리케이션을 실행한다면 [trust the load balancer](middleware.md#trusting-proxies) 설정으로 해당 로드 밸런서를 신뢰하세요. 그렇지 않으면 모든 요청이 `http`로 수신된 것처럼 보여 `https`로 서명한 URL의 서명 검사에 실패합니다.

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- When someone opens a signed link that has expired or been modified, Laravel responds with a generic `403` error page. The underlying error is an `InvalidSignature`, which distinguishes between `InvalidSignature::Expired` for a temporary link that has run out and `InvalidSignature::Incorrect` for a missing or invalid signature. -->
누군가 만료되거나 수정된 서명된 링크를 열면 Laravel은 일반적인 `403` 오류 페이지로 응답합니다. 이때 발생하는 오류는 `InvalidSignature`이며, 유효 기간이 지난 임시 링크에 대한 `InvalidSignature::Expired`와 서명이 없거나 유효하지 않은 경우에 대한 `InvalidSignature::Incorrect`를 구분합니다.

<!-- To render a custom response (for instance, offering to send a fresh link when one expires), register an error [renderer](errors.md#rendering-errors) in `src/app.rs`: -->
사용자 지정 응답을 렌더링하려면(예: 링크가 만료되었을 때 새 링크를 보내겠다고 제안하는 응답) `src/app.rs`에 오류 [renderer](errors.md#rendering-errors)를 등록하세요:

```rust
use laravel::url::InvalidSignature;

.with_errors(|errors, _| {
    errors.render(|invalid: &InvalidSignature, _request, status| {
        if *invalid == InvalidSignature::Expired {
            return Some((status, "This link has expired. Please request a new one."));
        }

        None
    });
})
```
