<!-- # URL generation -->
# URL generation

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Parameter values](#parameter-values)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [URLs outside a request](#urls-outside-a-request)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
- [URLs for routes](#urls-for-routes)
    - [Route parameters](#route-parameters)
    - [Domain parameters](#domain-parameters)
    - [Parameter values](#parameter-values)
- [URLs for paths](#urls-for-paths)
    - [Package assets](#package-assets)
- [URLs outside a request](#urls-outside-a-request)
- [The current URL](#the-current-url)
- [Signed URLs](#signed-urls)
    - [Validating signed route requests](#validating-signed-route-requests)
    - [Responding to invalid signed routes](#responding-to-invalid-signed-routes)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `urls` package provides functions for generating absolute URLs to your application's routes and paths. For example, when you build an API response that links to a post's comments, or send a customer an email with an unsubscribe link, `urls` builds the full URL with the right scheme and host. -->
`urls` 패키지는 애플리케이션의 라우트와 경로에 대한 절대 URL을 생성하는 함수를 제공합니다. 예를 들어 게시물의 댓글로 연결되는 API 응답을 만들거나 고객에게 구독 취소 링크가 포함된 이메일을 보낼 때, `urls`는 올바른 스킴과 호스트를 사용하여 전체 URL을 생성합니다.

<!-- You may also generate signed URLs that protect route and query parameters from tampering, or that expire after a period of time. Each function takes a `ctx` as its first argument. In a handler, pass `r`. In a job or a command, pass the `ctx` that Laravel gave it. -->
라우트 매개변수와 쿼리 매개변수의 변조를 방지하거나 일정 시간이 지나면 만료되는 서명된 URL을 생성할 수도 있습니다. 각 함수는 첫 번째 인수로 `ctx`를 받습니다. 핸들러에서는 `r`를 전달하세요. 작업이나 명령에서는 Laravel이 해당 작업이나 명령에 제공한 `ctx`를 전달하세요.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- During an HTTP request, generated URLs use the scheme and host that the request arrived with, so a link made while serving `https://example.com` points to `https://example.com`. Outside of a request, such as in a [queued job](queues.md) or a [console command](console.md), Laravel uses the `APP_URL` environment variable instead. Set `APP_URL` to your application's public URL in production, so links sent from background jobs don't point to `http://localhost`: -->
HTTP 요청 중에 생성되는 URL은 요청이 들어올 때 사용된 스킴과 호스트를 사용하므로, `https://example.com`를 처리하는 동안 만들어진 링크는 `https://example.com`를 가리킵니다. [queued job](queues.md) 또는 [console command](console.md)에서처럼 요청 외부에서는 Laravel이 대신 `APP_URL` 환경 변수를 사용합니다. 백그라운드 작업에서 전송한 링크가 `http://localhost`를 가리키지 않도록, 프로덕션에서는 `APP_URL`를 애플리케이션의 공개 URL로 설정하세요:

```ini
APP_URL=https://example.com
```

<!-- If your application runs behind a load balancer, each request arrives from the load balancer over plain HTTP, so your links would start with `http`. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), Laravel uses the scheme and host that the user's browser used. -->
애플리케이션이 로드 밸런서 뒤에서 실행되는 경우, 각 요청이 로드 밸런서로부터 일반 HTTP를 통해 도착하므로 링크가 `http`로 시작하게 됩니다. [trust the load balancer as a proxy](middleware.md#trusting-proxies)하면 Laravel은 사용자의 브라우저가 사용한 스킴과 호스트를 사용합니다.

<a name="urls-for-routes"></a>
<!-- ## URLs for routes -->
## URLs for routes

<!-- You may generate a URL to any of your application's [named routes](routing.md#named-routes) by passing the route's name to `urls.Route`. Because the link names the route rather than repeating its path, every generated URL follows the route if you change its path later. -->
라우트 이름을 `urls.Route`에 전달하면 애플리케이션의 모든 [named routes](routing.md#named-routes)에 대한 URL을 생성할 수 있습니다. 링크는 라우트 경로를 반복해서 명시하는 대신 이름으로 라우트를 지정하므로, 나중에 라우트 경로를 변경하면 생성되는 모든 URL이 해당 라우트를 따릅니다.

<!-- For example, given a route registered as `route.Get("/users/{user}", users.Show).Name("users.show")`, a handler links to user `1` like this: -->
예를 들어 `route.Get("/users/{user}", users.Show).Name("users.show")`로 등록된 라우트가 있을 때, 핸들러는 다음과 같이 사용자 `1`에 대한 링크를 만듭니다:

```go
package users

import (
	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	link, err := urls.Route(r, "users.show", "user", 1)
	if err != nil {
		return web.Fail(err)
	}

	// link is "http://example.com/users/1"

	return web.Created(map[string]string{"url": link})
}
```

<!-- `Route` returns an error when no route has the name or a parameter is missing. Pass the error to `web.Fail`, and Laravel answers with a `500` and [reports it](errors.md). -->
`Route`는 해당 이름을 가진 라우트가 없거나 매개변수가 누락된 경우 오류를 반환합니다. 오류를 `web.Fail`에 전달하면 Laravel은 `500` 및 [reports it](errors.md)로 응답합니다.

<!-- To redirect to a route, return [`web.RedirectRoute`](responses.md#redirecting-to-routes), which takes the same name and parameters. -->
라우트로 리디렉션하려면 동일한 이름과 매개변수를 받는 [`web.RedirectRoute`](responses.md#redirecting-to-routes)을 반환하세요.

<a name="route-parameters"></a>
<!-- ### Route parameters -->
### Route parameters

<!-- Give a route's parameters after its name, as names and values in pairs. A route without parameters takes only its name. A value whose name matches no parameter goes into the query string, and a `nil` value is left out, as if you hadn't passed it: -->
라우트 이름 뒤에 매개변수를 이름과 값의 쌍으로 전달하세요. 매개변수가 없는 라우트에는 이름만 전달하면 됩니다. 이름이 어떤 매개변수와도 일치하지 않는 값은 쿼리 문자열에 들어가며, `nil` 값은 전달하지 않은 것처럼 제외됩니다:

```go
urls.Route(r, "home")                                   // "http://example.com"
urls.Route(r, "users.show", "user", 1)                  // "http://example.com/users/1"
urls.Route(r, "comments.show", "post", 1, "comment", 2) // "http://example.com/posts/1/comments/2"
urls.Route(r, "users.index", "page", 2)                 // "http://example.com/users?page=2"
urls.Route(r, "users.show", "user", 1, "tab", "posts")  // "http://example.com/users/1?tab=posts"
```

<!-- When your code builds the parameters as it runs, such as a filter form's chosen values, pass one `urls.Params`, a map from each name to its value, in place of the pairs: -->
필터 폼에서 선택한 값처럼 코드 실행 중에 매개변수를 구성하는 경우, 이름과 값의 쌍 대신 각 이름을 해당 값에 매핑하는 맵인 `urls.Params` 하나를 전달하세요:

```go
params := urls.Params{"page": 2}
if search != "" {
	params["search"] = search
}

link, err := urls.Route(r, "users.index", params)
```

<!-- To leave out an [optional parameter](routing.md#optional-parameters), don't pass it. For a route at `/archive/{year?}`: -->
[optional parameter](routing.md#optional-parameters)을 생략하려면 전달하지 마세요. `/archive/{year?}`에 있는 라우트의 경우:

```go
urls.Route(r, "archive")               // "http://example.com/archive"
urls.Route(r, "archive", "year", 2026) // "http://example.com/archive/2026"
```

<!-- A [wildcard parameter](routing.md#wildcard-parameters) keeps the slashes in its value. For a route at `/files/{path...}`: -->
[wildcard parameter](routing.md#wildcard-parameters)은 값에 포함된 슬래시를 유지합니다. `/files/{path...}`에 있는 라우트의 경우:

```go
urls.Route(r, "files.show", "path", "reports/2026/q3.pdf") // "http://example.com/files/reports/2026/q3.pdf"
```

<a name="domain-parameters"></a>
<!-- ### Domain parameters -->
### Domain parameters

<!-- When a route has a [domain](routing.md#domain-routing), its URL uses that domain in place of the request's host, and keeps the request's scheme and port. Parameters in the domain take their values from the same pairs. For a route named `users.show` at `/users/{user}` on `{account}.example.com`: -->
라우트에 [domain](routing.md#domain-routing)이 있으면 해당 URL은 요청의 호스트 대신 그 도메인을 사용하고, 요청의 스킴과 포트는 유지합니다. 도메인의 매개변수도 동일한 이름과 값의 쌍에서 값을 가져옵니다. `{account}.example.com` 도메인의 `/users/{user}`에 있는, 이름이 `users.show`인 라우트의 경우:

```go
urls.Route(r, "users.show", "account", "acme", "user", 1) // "http://acme.example.com/users/1"
```

<a name="parameter-values"></a>
<!-- ### Parameter values -->
### Parameter values

<!-- Laravel formats each value as `fmt.Sprint` does, so numbers, strings, and UUIDs need no conversion, and a type of your own decides how it appears with a `String` method. Pass the value the route reads, such as `post.ID`, and not the model itself, which would print all of its fields: -->
Laravel은 `fmt.Sprint`과 같은 방식으로 각 값의 형식을 지정하므로 숫자, 문자열, UUID는 변환할 필요가 없으며, 직접 정의한 타입은 `String` 메서드로 표시 방식을 결정합니다. 모든 필드가 출력되는 모델 자체가 아니라, `post.ID`처럼 라우트가 읽는 값을 전달하세요:

```go
urls.Route(r, "posts.show", "post", post.ID) // "http://example.com/posts/7"
```

<a name="urls-for-paths"></a>
<!-- ## URLs for paths -->
## URLs for paths

<!-- When you have a path and no route name, such as a file in your `public` directory, `To` turns the path into a URL: -->
`public` 디렉터리의 파일처럼 라우트 이름 없이 경로만 있는 경우, `To`은 경로를 URL로 변환합니다:

```go
urls.To(r, "/images/logo.png") // "http://example.com/images/logo.png"
```

<!-- `To` returns a value that is already a URL, such as `https://laravel.com/docs`, unchanged, so you may pass it a link from your data without checking which kind it is. -->
`To`는 `https://laravel.com/docs`처럼 이미 URL인 값을 변경하지 않고 반환하므로, 데이터에 있는 링크가 어떤 종류인지 확인하지 않고 전달할 수 있습니다.

<!-- To build URLs for another host, such as a link from your application to your marketing site, make a generator with that root: -->
애플리케이션에서 마케팅 사이트로 연결하는 링크처럼 다른 호스트의 URL을 만들려면 해당 루트를 사용하는 생성기를 만드세요:

```go
marketing := &urls.Generator{Root: "https://laravel.com"}

marketing.To("/pricing") // "https://laravel.com/pricing"
```

<a name="package-assets"></a>
<!-- ### Package assets -->
### Package assets

<!-- A [package](packages.md#assets) may serve its own CSS, JavaScript, and images. To generate the URL for one of those files, call `view.VendorAsset` with the package's asset namespace and the file's path. Laravel adds a hash of the file to the query string, so browsers fetch a fresh copy whenever the file changes: -->
[package](packages.md#assets)는 자체 CSS, JavaScript, 이미지를 제공할 수 있습니다. 이러한 파일 중 하나의 URL을 생성하려면 패키지의 에셋 네임스페이스와 파일 경로를 인수로 전달하여 `view.VendorAsset`를 호출하세요. Laravel은 파일의 해시를 쿼리 문자열에 추가하므로, 파일이 변경될 때마다 브라우저가 새 복사본을 가져옵니다:

```go
view.VendorAsset(r, "inspire", "inspire.css") // "http://example.com/vendor/inspire/inspire.css?id=34b6aba934cd2bfe"
```

<!-- Outside a request, such as in a mail view, the URL starts at `APP_URL`. -->
메일 뷰처럼 요청 외부에서는 URL이 `APP_URL`에서 시작합니다.

<a name="urls-outside-a-request"></a>
<!-- ## URLs outside a request -->
## URLs outside a request

<!-- Sometimes you'll generate a link where there is no request to take a host from, such as in a [console command](console.md) that prints a link to this month's report for your support team, or a [queued job](queues.md) that emails one. Pass the `ctx` that the command or job received, and the URL starts at `APP_URL`. For example, this command prints a signed link to the current month's report: -->
지원팀을 위해 이번 달 보고서 링크를 출력하는 [console command](console.md)나 링크를 이메일로 보내는 [queued job](queues.md)처럼, 호스트를 가져올 요청이 없는 곳에서 링크를 생성해야 할 때가 있습니다. 명령이나 작업이 받은 `ctx`를 전달하면 URL이 `APP_URL`에서 시작합니다. 예를 들어, 다음 명령은 이번 달 보고서의 서명된 링크를 출력합니다:

```go
package commands

import (
	"context"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/urls"
)

// ReportLink prints a signed link to this month's report.
type ReportLink struct{}

func (ReportLink) Name() string        { return "reports:link" }
func (ReportLink) Description() string { return "Print a link to this month's report" }

func (ReportLink) Run(ctx context.Context, c *console.Console) error {
	link, err := urls.SignedRoute(ctx, "reports.show", "month", date.Now(ctx).Format("2006-01"))
	if err != nil {
		return err
	}

	c.Line(link)

	return nil
}
```

<a name="the-current-url"></a>
<!-- ## The current URL -->
## The current URL

<!-- To read the URL of the incoming request in a handler, call `r.Root` or `r.FullURL`. If you're building a link that changes one thing about the current page, such as a pagination link or a filter, use `r.FullURLWithQuery` to add or replace query parameters and `r.FullURLWithoutQuery` to remove them: -->
핸들러에서 들어오는 요청의 URL을 읽으려면 `r.Root` 또는 `r.FullURL`를 호출하세요. 페이지네이션 링크나 필터처럼 현재 페이지의 한 가지 요소를 변경하는 링크를 만들 때는 `r.FullURLWithQuery`를 사용하여 쿼리 매개변수를 추가하거나 교체하고, `r.FullURLWithoutQuery`를 사용하여 제거하세요:

```go
// For a request to http://example.com/posts?page=2&sort=new

r.Root()    // "http://example.com"
r.FullURL() // "http://example.com/posts?page=2&sort=new"

r.FullURLWithQuery(url.Values{"page": {"3"}}) // "http://example.com/posts?page=3&sort=new"
r.FullURLWithoutQuery("page")                 // "http://example.com/posts?sort=new"
```

<!-- To learn more about reading the request's path, host, and scheme, check out the requests guide's section on [request path, host, and method](requests.md#request-path-host-and-method). -->
요청의 경로, 호스트, 스킴을 읽는 방법에 대해 자세히 알아보려면 요청 가이드의 [request path, host, and method](requests.md#request-path-host-and-method) 섹션을 참고하세요.

<a name="signed-urls"></a>
<!-- ## Signed URLs -->
## Signed URLs

<!-- Some links act on the user's behalf without asking them to log in, such as an unsubscribe link in a newsletter. Because the route is public, you need to know that nobody changed the user ID or other parameters in the URL. A signed URL carries a signature made with your [application key](encryption.md#configuration), so your application can tell whether anyone has changed the URL since your application made it. -->
뉴스레터의 구독 취소 링크처럼, 일부 링크는 사용자에게 로그인을 요청하지 않고 사용자를 대신해 동작합니다. 라우트가 공개되어 있으므로, 아무도 URL의 사용자 ID나 다른 매개변수를 변경하지 않았는지 확인해야 합니다. 서명된 URL에는 [application key](encryption.md#configuration)로 만든 서명이 포함되므로, 애플리케이션은 URL을 생성한 이후 누군가가 이를 변경했는지 알 수 있습니다.

<!-- To create a signed URL to a route, call `urls.SignedRoute`, which takes the same arguments as `urls.Route`: -->
라우트에 대한 서명된 URL을 생성하려면 `urls.SignedRoute`을 호출하세요. 이 함수는 `urls.Route`과 동일한 인수를 받습니다:

```go
link, err := urls.SignedRoute(r, "unsubscribe", "user", 1)

// "http://example.com/unsubscribe/1?signature=6f1e..."
```

<!-- If the link should expire after a period of time, such as a temporary invoice download, use `urls.TemporarySignedRoute` with the link's lifetime. Laravel adds the time the link expires to the URL and signs that time too: -->
임시 청구서 다운로드처럼 일정 시간이 지나면 링크가 만료되어야 하는 경우, 링크의 유효 기간과 함께 `urls.TemporarySignedRoute`을 사용하세요. Laravel은 링크가 만료되는 시각을 URL에 추가하고 해당 시각도 서명합니다:

```go
import "time"

link, err := urls.TemporarySignedRoute(r, "invoices.download", 30*time.Minute, "invoice", 7)

// "http://example.com/invoices/7/download?expires=1794268800&signature=9b3c..."
```

<!-- When the link should stop working at a known time rather than after a lifetime, such as a payment link that expires when the invoice falls due, use `TemporarySignedRouteUntil` with that time: -->
청구서 납부 기한에 만료되는 결제 링크처럼 유효 기간이 지난 후가 아니라 정해진 시각에 링크가 작동을 멈춰야 하는 경우, 해당 시각과 함께 `TemporarySignedRouteUntil`을 사용하세요:

```go
link, err := urls.TemporarySignedRouteUntil(r, "invoices.pay", invoice.DueAt, "invoice", invoice.ID)
```

<!-- To sign a path that has no named route, use `urls.TemporarySignedURL` with the path, a lifetime, and any query parameters, or `urls.TemporarySignedURLUntil` with a time instead of a lifetime. [Storage disks](filesystem.md#temporary-urls) use `TemporarySignedURL` for their temporary URLs. -->
이름이 지정된 라우트가 없는 경로에 서명하려면 경로, 유효 기간, 쿼리 매개변수와 함께 `urls.TemporarySignedURL`을 사용하거나, 유효 기간 대신 시각과 함께 `urls.TemporarySignedURLUntil`을 사용하세요. [Storage disks](filesystem.md#temporary-urls)는 임시 URL에 `TemporarySignedURL`을 사용합니다.

<!-- The signature proves that your application made the link, but anyone who has the link can still read its parameters. So don't put a secret in a signed URL. -->
서명은 애플리케이션이 링크를 만들었다는 사실을 증명하지만, 링크를 가진 사람은 누구나 여전히 매개변수를 읽을 수 있습니다. 따라서 서명된 URL에 비밀 정보를 넣지 마세요.

<!--
> [!NOTE]
> The signature covers the URL's scheme. If your application runs behind a load balancer that terminates TLS, [trust the load balancer](middleware.md#trusting-proxies). Otherwise every request appears to arrive over `http`, and a URL signed for `https` fails its signature check.
-->
> [!NOTE]
> 서명에는 URL의 스킴도 포함됩니다. 애플리케이션이 TLS를 종료하는 로드 밸런서 뒤에서 실행되는 경우, [trust the load balancer](middleware.md#trusting-proxies). 그렇지 않으면 모든 요청이 `http`를 통해 도착한 것으로 나타나며, `https`용으로 서명된 URL은 서명 검증에 실패합니다.

<a name="validating-signed-route-requests"></a>
<!-- ### Validating signed route requests -->
### Validating signed route requests

<!-- To reject requests without a valid signature, add the `ValidateSignature` [middleware](middleware.md) to the route in `routes/web.go`. It responds with a `403` when the signature is missing, doesn't match the URL, or has expired, so your handler only runs for a link your application made: -->
유효한 서명이 없는 요청을 거부하려면 `routes/web.go`의 라우트에 `ValidateSignature` [middleware](middleware.md)를 추가하세요. 서명이 없거나, URL과 일치하지 않거나, 만료된 경우 `403`으로 응답하므로, 애플리케이션이 만든 링크에 대해서만 핸들러가 실행됩니다:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/routing"

	"app/handlers/newsletter"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(middleware.ValidateSignature{}).
		Get("/unsubscribe/{user}", newsletter.Unsubscribe).
		Name("unsubscribe")
}
```

<!-- Some email providers add tracking parameters, such as `utm_source`, to the links in the emails you send, which breaks the signature. To allow specific query parameters on a single route, list them in the middleware's `Ignore` field: -->
일부 이메일 제공업체는 발송하는 이메일의 링크에 `utm_source` 같은 추적 매개변수를 추가하여 서명을 무효화합니다. 단일 라우트에서 특정 쿼리 매개변수를 허용하려면 미들웨어의 `Ignore` 필드에 나열하세요:

```go
route.Middleware(middleware.ValidateSignature{Ignore: []string{"utm_source", "utm_medium"}}).
	Get("/unsubscribe/{user}", newsletter.Unsubscribe).
	Name("unsubscribe")
```

<!-- To ignore tracking parameters on every signed URL across your application, list them in the `APP_SIGNED_URL_IGNORE` environment variable instead: -->
애플리케이션의 모든 서명된 URL에서 추적 매개변수를 무시하려면 대신 `APP_SIGNED_URL_IGNORE` 환경 변수에 나열하세요:

```ini
APP_SIGNED_URL_IGNORE=utm_source,utm_medium,fbclid
```

<!-- Because the signature doesn't cover ignored parameters, anyone can change them, so never trust their values. -->
서명은 무시된 매개변수를 포함하지 않으므로 누구나 이를 변경할 수 있습니다. 따라서 해당 값을 절대 신뢰하지 마세요.

<!-- If you'd rather check the signature inside a handler, such as on a page that shows more to a visitor with a signed link, call `r.HasValidSignature`: -->
서명된 링크로 방문한 사용자에게 더 많은 내용을 보여 주는 페이지처럼 핸들러 내부에서 서명을 확인하려면 `r.HasValidSignature`를 호출하세요:

```go
if !r.HasValidSignature() {
	return web.Abort(http.StatusForbidden)
}
```

<!-- When you [rotate your application key](encryption.md#rotating-your-encryption-key), links signed with a previous key keep working for as long as that key stays in `APP_PREVIOUS_KEYS`. -->
[rotate your application key](encryption.md#rotating-your-encryption-key)하면 이전 키로 서명된 링크는 해당 키가 `APP_PREVIOUS_KEYS`에 남아 있는 동안 계속 작동합니다.

<!--
> [!WARNING]
> The signature covers the URL, not the request body. A form or JSON field with the same name as a query parameter replaces it in `r.Input` and `r.String`, so read signed values from route parameters with `r.PathValue`, or from the query string with `r.Query`.
-->
> [!WARNING]
> 서명은 URL을 포함하며 요청 본문은 포함하지 않습니다. 쿼리 매개변수와 이름이 같은 폼 또는 JSON 필드는 `r.Input` 및 `r.String`에서 해당 매개변수를 대체하므로, 서명된 값은 `r.PathValue`를 사용하여 라우트 매개변수에서 읽거나 `r.Query`를 사용하여 쿼리 문자열에서 읽으세요.

<a name="responding-to-invalid-signed-routes"></a>
<!-- ### Responding to invalid signed routes -->
### Responding to invalid signed routes

<!-- A visitor who follows an expired link sees the `403` page, which says "This link has expired." To show a page of your own, such as one that offers to send a new link, [render the error yourself](errors.md#customizing-the-error-handler). The `ValidateSignature` middleware's error wraps `urls.ErrExpired` or `urls.ErrInvalidSignature`, so `errors.Is` tells the two apart: -->
만료된 링크를 따라간 방문자에게는 "This link has expired."라고 표시된 `403` 페이지가 보입니다. 새 링크 전송을 제안하는 페이지처럼 자체 페이지를 표시하려면 [render the error yourself](errors.md#customizing-the-error-handler). `ValidateSignature` 미들웨어의 오류는 `urls.ErrExpired` 또는 `urls.ErrInvalidSignature`를 래핑하므로 `errors.Is`로 두 오류를 구분할 수 있습니다:

```go
package bootstrap

import (
	"errors"

	"github.com/laravel/go-framework/urls"
	"github.com/laravel/go-framework/web"
)

func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, urls.ErrExpired) {
		return web.RedirectRoute("links.expired")
	}

	return nil
}
```

<!-- Set the function as `Render` in the `web.Errors` that your `bootstrap.Options` returns. Returning `nil` leaves every other error to Laravel. -->
`bootstrap.Options`가 반환하는 `web.Errors`에서 이 함수를 `Render`로 설정하세요. `nil`를 반환하면 다른 모든 오류는 Laravel이 처리합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test makes a signed URL with `client.Context()`, which carries the test's application, so the URL starts at `APP_URL`. Follow the link with the [test client](testing.md), then check that a changed one fails: -->
테스트는 테스트의 애플리케이션을 담고 있는 `client.Context()`로 서명된 URL을 생성하므로 URL은 `APP_URL`에서 시작합니다. [test client](testing.md)로 링크에 접속한 다음, 변경된 링크가 실패하는지 확인하세요:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/urls"

	"app/tests"
)

func TestUnsubscribeLinksAreSigned(t *testing.T) {
	client := tests.New(t)

	link, err := urls.SignedRoute(client.Context(), "unsubscribe", "user", 1)
	if err != nil {
		t.Fatal(err)
	}

	client.Get(link).AssertOK()
	client.Get(strings.Replace(link, "/unsubscribe/1", "/unsubscribe/2", 1)).AssertForbidden()
}
```

<!-- To test that a link from `TemporarySignedRoute` expires, [travel](testing.md#time-travel) past its lifetime, and the next request with the link gets the `403`: -->
`TemporarySignedRoute`에서 생성된 링크가 만료되는지 테스트하려면, 링크의 유효 기간이 지나도록 [travel](testing.md#time-travel)하고 해당 링크를 사용한 다음 요청이 `403`을 받는지 확인하세요:

```go
link, err := urls.TemporarySignedRoute(client.Context(), "invitations.accept", 24*time.Hour, "event", 7)
if err != nil {
	t.Fatal(err)
}

client.Get(link).AssertOK()
client.Travel(25 * time.Hour).Get(link).AssertForbidden()
```
