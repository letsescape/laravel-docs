<!-- # Responses -->
# Responses

<!--
- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Text and JSON](#text-and-json)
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
-->
- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Text and JSON](#text-and-json)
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

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. In Laravel, every [handler](handlers.md) returns a `*web.Response`, whether it shows a page, answers an API client with JSON, or sends a file. -->
애플리케이션의 모든 라우트와 핸들러는 사용자의 브라우저나 API 클라이언트로 보낼 HTTP 응답을 반환합니다. Laravel에서는 페이지를 표시하든, API 클라이언트에 JSON으로 응답하든, 파일을 보내든 모든 [handler](handlers.md)가 `*web.Response`를 반환합니다.

<!-- The `web` package has a function for each kind of response, such as `web.JSON`, `web.View`, and `web.Redirect`. Each function returns a response that you may keep changing before you return it, such as by setting its status code or attaching a header. -->
`web` 패키지에는 `web.JSON`, `web.View`, `web.Redirect` 등 응답 종류별 함수가 있습니다. 각 함수는 응답을 반환하며, 이 응답을 최종적으로 반환하기 전까지 상태 코드를 설정하거나 헤더를 추가하는 등의 변경을 계속할 수 있습니다.

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="text-and-json"></a>
<!-- ### Text and JSON -->
### Text and JSON

<!-- The most basic response is plain text, which you return with `web.Text`: -->
가장 기본적인 응답은 일반 텍스트이며, `web.Text`로 반환합니다:

```go
return web.Text("Hello World")
```

<!-- When building an API or returning structured data, pass any value to `web.JSON`. Laravel encodes the value as JSON and sets the `Content-Type` header to `application/json`. Structs are encoded by their `json` tags, so a handler usually passes the model it loaded: -->
API를 구축하거나 구조화된 데이터를 반환할 때는 `web.JSON`에 임의의 값을 전달하세요. Laravel은 값을 JSON으로 인코딩하고 `Content-Type` 헤더를 `application/json`로 설정합니다. 구조체는 `json` 태그에 따라 인코딩되므로, 핸들러는 보통 자신이 로드한 모델을 전달합니다:

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- For a small payload where defining a struct would add nothing, you may pass a map instead: -->
구조체를 정의해도 별다른 이점이 없는 작은 페이로드라면 대신 맵을 전달할 수 있습니다:

```go
return web.JSON(map[string]any{"status": "ok", "version": "1.0.0"})
```

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md) with `web.View`. Pass the view's name and the data it renders: -->
서버에서 HTML 페이지를 렌더링하려면 `web.View`로 [view](views.md)를 반환하세요. 뷰의 이름과 뷰에서 렌더링할 데이터를 전달하세요:

```go
return web.View("posts.show", post)
```

<!-- Sometimes you already have HTML that you trust, such as a terms of service page that your build step generates from Markdown. Pass it to `web.HTML` to send it as an HTML page. `web.HTML` sends the string exactly as you give it, so escape any value from your users that you put in it. A view escapes every value for you: -->
빌드 단계에서 Markdown으로부터 생성한 이용 약관 페이지처럼, 신뢰할 수 있는 HTML이 이미 있는 경우도 있습니다. 이를 `web.HTML`에 전달하면 HTML 페이지로 보낼 수 있습니다. `web.HTML`는 전달한 문자열을 그대로 보내므로, 그 안에 넣는 사용자 제공 값은 모두 이스케이프하세요. 뷰는 모든 값을 자동으로 이스케이프합니다:

```go
return web.HTML(terms)
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia.Render`: -->
별도의 API를 구축하고 유지 관리하지 않고 React, Vue 또는 Svelte로 프런트엔드를 구축하려면 서버에서 렌더링한 뷰 대신 [Inertia](inertia.md) 응답을 반환할 수 있습니다. 프런트엔드 페이지 컴포넌트의 이름과 props를 `inertia.Render`에 전달하세요:

```go
package posts

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

<!-- To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md). -->
Inertia 페이지 렌더링, 데이터 공유, 프런트엔드에서의 폼 처리에 대해 자세히 알아보려면 [Inertia guide](inertia.md)를 확인하세요.

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. `web.Created` encodes a value as JSON with a `201` status, and `web.NoContent` sends an empty `204` response: -->
JSON API를 구축할 때는 일반적으로 리소스를 생성한 후 `201 Created`로, 삭제한 후 `204 No Content`로 응답합니다. `web.Created`는 값을 JSON으로 인코딩하여 `201` 상태로 응답하고, `web.NoContent`는 빈 `204` 응답을 보냅니다:

```go
return web.Created(post)

return web.NoContent()
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, such as `202 Accepted` after queuing a background export. To set the status code, chain `WithStatus` onto any response. To attach a header, chain `WithHeader`: -->
때로는 핸들러가 `200 OK` 이외의 상태 코드로 응답해야 합니다. 예를 들어 백그라운드 내보내기 작업을 큐에 넣은 후 `202 Accepted`로 응답할 수 있습니다. 상태 코드를 설정하려면 응답에 `WithStatus`를 체이닝하세요. 헤더를 추가하려면 `WithHeader`를 체이닝하세요:

```go
import "net/http"

return web.JSON(post).
	WithStatus(http.StatusAccepted).
	WithHeader("X-Post-Version", "2")
```

<!-- A header you attach with `WithHeader` replaces any existing header of the same name, including defaults such as a view's `Content-Type`. If you'd like to add a second value instead, use the response's `Header` field, which is a standard `http.Header`, as in `res.Header.Add("Link", next)`. -->
`WithHeader`로 추가한 헤더는 뷰의 `Content-Type` 같은 기본값을 포함하여 이름이 같은 기존 헤더를 대체합니다. 대신 두 번째 값을 추가하려면 `res.Header.Add("Link", next)`처럼 표준 `http.Header`인 응답의 `Header` 필드를 사용하세요.

<!-- To respond with an error status, return `web.Abort` with the status, or `web.Fail` with an error. Laravel renders the [error](errors.md) as a page for browsers and as JSON for API clients. Headers and cookies you chain onto an error response are sent with its page or JSON: -->
오류 상태로 응답하려면 상태를 전달한 `web.Abort` 또는 오류를 전달한 `web.Fail`를 반환하세요. Laravel은 [error](errors.md)를 브라우저에는 페이지로, API 클라이언트에는 JSON으로 렌더링합니다. 오류 응답에 체이닝한 헤더와 쿠키는 해당 페이지 또는 JSON과 함께 전송됩니다:

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<!-- To set caching headers on a whole route, use the [`CacheHeaders` middleware](middleware.md#cache-headers). -->
라우트 전체에 캐싱 헤더를 설정하려면 [`CacheHeaders` middleware](middleware.md#cache-headers)를 사용하세요.

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, such as their preferred color theme. You may attach a cookie to any response with `WithCookie`, and remove a cookie from the browser with `WithoutCookie`: -->
때로는 핸들러가 사용자가 선호하는 색상 테마 같은 작은 값을 사용자의 브라우저에 저장해야 합니다. `WithCookie`로 응답에 쿠키를 추가하고, `WithoutCookie`로 브라우저에서 쿠키를 제거할 수 있습니다:

```go
import "github.com/laravel/go-framework/cookie"

return web.Back().WithCookie(cookie.Forever("theme", "dark"))

return web.Back().WithoutCookie("theme")
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
쿠키의 수명, 속성, Laravel이 쿠키를 암호화하는 방식에 대해 자세히 알아보려면 [cookies guide](cookies.md)을 참고하세요.

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL, such as a payment provider's checkout page, return `web.Redirect`. To send the user back to the page they came from, return `web.Back`: -->
폼을 저장하거나 작업을 완료한 후에는 보통 페이지를 직접 렌더링하는 대신 사용자를 다른 페이지로 이동시킵니다. 경로나 결제 서비스 제공업체의 결제 페이지 같은 전체 URL로 리디렉션하려면 `web.Redirect`을 반환하세요. 사용자를 이전 페이지로 돌려보내려면 `web.Back`을 반환하세요:

```go
return web.Redirect("/dashboard")

return web.Back()
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. When you pass a validation error to `web.Fail`, Laravel redirects the user back to the form with the errors and their input. To learn more, check out the validation guide's section on [validation responses](validation.md#validation-responses). -->
제출된 폼이 유효하지 않을 때 직접 이전 페이지로 리디렉션할 필요는 없습니다. `web.Fail`에 유효성 검사 오류를 전달하면 Laravel이 오류 및 사용자의 입력과 함께 사용자를 폼으로 다시 리디렉션합니다. 자세히 알아보려면 유효성 검사 가이드의 [validation responses](validation.md#validation-responses) 섹션을 참고하세요.

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's [named routes](routing.md#named-routes), return `web.RedirectRoute` with the route's name. If you change the route's path later, the redirect follows it. Pass the route's parameters after the name, as names and values in pairs. For example, this redirects to the page of the post a handler created: -->
애플리케이션의 [named routes](routing.md#named-routes) 중 하나로 리디렉션하려면 라우트 이름과 함께 `web.RedirectRoute`을 반환하세요. 나중에 라우트 경로를 변경하면 리디렉션도 변경된 경로를 따릅니다. 라우트 매개변수는 이름 뒤에 이름과 값을 쌍으로 전달하세요. 예를 들어, 다음은 핸들러가 생성한 게시물의 페이지로 리디렉션합니다:

```go
return web.RedirectRoute("posts.show", "post", post.ID)
```

<!-- To scroll the user to a specific section of the destination page, such as the comments on a post, chain `WithFragment` onto the redirect. For example, this redirects to `/posts/42#comments`: -->
게시물의 댓글처럼 대상 페이지의 특정 섹션으로 사용자의 화면을 스크롤하려면 리디렉션에 `WithFragment`을 체이닝하세요. 예를 들어, 다음은 `/posts/42#comments`으로 리디렉션합니다:

```go
return web.RedirectRoute("posts.show", "post", post.ID).WithFragment("comments")
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, such as showing a banner that confirms a form was saved. To flash a value for the next request, chain `With` onto the redirect: -->
폼이 저장되었음을 확인하는 배너를 표시하는 경우처럼, 새 페이지로 리디렉션하는 작업과 [flashing data to the session](session.md#flash-data)은 함께 이루어지는 경우가 많습니다. 다음 요청을 위해 값을 플래시하려면 리디렉션에 `With`을 체이닝하세요:

```go
return web.RedirectRoute("profile.edit").With("status", "Profile saved.")
```

<!-- The flashed value is available only for the next request. A view may read it from the session, and a handler may read it with `session.Value`: -->
플래시된 값은 다음 요청에서만 사용할 수 있습니다. 뷰에서는 세션에서 이 값을 읽을 수 있고, 핸들러에서는 `session.Value`으로 읽을 수 있습니다:

```go
import "github.com/laravel/go-framework/session"

status, _ := session.Value[string](r.Session(), "status")
```

<!-- If a check of your own fails and you send the user back to the form, chain `WithInput` with the request's input, so the form can [fill itself back in](requests.md#old-input) with what the user typed: -->
직접 수행한 검사가 실패하여 사용자를 폼으로 돌려보내는 경우, 요청의 입력과 함께 `WithInput`을 체이닝하여 폼이 사용자가 입력한 내용으로 [fill itself back in](requests.md#old-input)할 수 있도록 하세요:

```go
return web.Back().WithInput(r.All()).With("error", "That email is taken.")
```

<!-- Because flash data is stored in the session, `With` and `WithInput` only work on routes in the `web` middleware group. -->
플래시 데이터는 세션에 저장되므로 `With`와 `WithInput`는 `web` 미들웨어 그룹의 라우트에서만 작동합니다.

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, the [`Authenticate`](authentication.md#redirecting-guests) middleware stores the page's URL in the session and sends the guest to your login page. After they log in, `auth.RedirectIntended` sends them on to the page they originally requested. If the session holds no such page, it redirects to the path you pass it: -->
게스트가 인증이 필요한 페이지를 방문하면 [`Authenticate`](authentication.md#redirecting-guests) 미들웨어가 해당 페이지의 URL을 세션에 저장하고 게스트를 로그인 페이지로 보냅니다. 로그인한 후에는 `auth.RedirectIntended`가 원래 요청했던 페이지로 보냅니다. 세션에 해당 페이지가 없으면 전달한 경로로 리디렉션합니다:

```go
import "github.com/laravel/go-framework/auth"

// Log the user in...

return auth.RedirectIntended("/dashboard")
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. For a page that has moved for good, set a `301 Moved Permanently` status with `WithStatus`: -->
기본적으로 리디렉션은 `302 Found` 상태 코드로 응답합니다. 영구적으로 이동한 페이지의 경우 `WithStatus`로 `301 Moved Permanently` 상태를 설정하세요:

```go
return web.Redirect("/pricing").WithStatus(http.StatusMovedPermanently)
```

<!-- If the old address needs no handler of its own, you may register a [redirect route](routing.md#redirect-routes) instead. -->
이전 주소에 별도의 핸들러가 필요하지 않으면 대신 [redirect route](routing.md#redirect-routes)를 등록할 수 있습니다.

<!-- If your application uses Inertia, Laravel [turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
애플리케이션에서 Inertia를 사용하는 경우 Laravel은 `PUT`, `PATCH`, `DELETE` 요청 후 [turns `302` redirects into `303`](inertia.md#redirects) 처리하므로 상태를 직접 설정할 필요가 없습니다.

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler. -->
소유자만 볼 수 있어야 하는 청구서나 보고서처럼 공개적으로 접근할 수 없어야 하는 파일도 있습니다. 사용자에게 접근 권한이 있는지 확인한 후 핸들러에서 디스크에 있는 파일을 반환할 수 있습니다.

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `web.Download` with the file's path and the name the browser should save it under. Pass `""` as the name to keep the file's own name: -->
사용자의 브라우저에서 파일을 다운로드하도록 하려면 파일 경로와 브라우저에서 저장할 때 사용할 이름을 지정하여 `web.Download`를 반환하세요. 파일의 원래 이름을 유지하려면 이름으로 `""`을 전달하세요:

```go
return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file in the browser instead of downloading it, such as an image or a PDF, return `web.File`: -->
이미지나 PDF 같은 파일을 다운로드하는 대신 브라우저에 표시하려면 `web.File`를 반환하세요:

```go
return web.File("storage/reports/summary.pdf")
```

<!-- For both `web.Download` and `web.File`, Laravel sets the `Content-Type` header from the file's extension and answers range requests, so a browser can seek within a video and resume an interrupted download. If the file doesn't exist, Laravel responds with a `404`. Relative paths start at your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`web.Download`와 `web.File` 모두에서 Laravel은 파일 확장자를 기준으로 `Content-Type` 헤더를 설정하고 범위 요청에 응답하므로, 브라우저는 동영상 내에서 원하는 위치로 이동하거나 중단된 다운로드를 재개할 수 있습니다. 파일이 없으면 Laravel은 `404`으로 응답합니다. 상대 경로는 프로세스의 작업 디렉터리가 아닌 애플리케이션의 [base path](configuration.md#the-base-path)을 기준으로 시작합니다.

<!-- If a file is stored without an extension, set its content type yourself with `WithHeader`: -->
파일이 확장자 없이 저장되어 있다면 `WithHeader`를 사용하여 콘텐츠 유형을 직접 설정하세요:

```go
return web.File(fmt.Sprintf("storage/avatars/%d", user.ID)).WithHeader("Content-Type", "image/png")
```

<!-- If you generated a temporary file only for this response, such as a one-off export, register a function with `r.OnFinish` that removes the file. Laravel calls the function once the response has been sent: -->
일회성 내보내기처럼 이 응답만을 위해 임시 파일을 생성했다면, 파일을 삭제하는 함수를 `r.OnFinish`에 등록하세요. Laravel은 응답 전송이 완료되면 이 함수를 호출합니다:

```go
r.OnFinish(func() { os.Remove(path) })

return web.Download(path, "export.zip")
```

<!-- For a file on one of your [storage disks](filesystem.md), such as an S3 bucket, use `web.DiskFile` and `web.DiskDownload`. Both take the disk and the file's path on the disk: -->
S3 버킷과 같은 [storage disks](filesystem.md) 중 하나에 있는 파일에는 `web.DiskFile`와 `web.DiskDownload`를 사용하세요. 둘 다 디스크와 해당 디스크 내 파일 경로를 인수로 받습니다:

```go
return web.DiskDownload(storage.From(r), "invoices/2026-11.pdf", "invoice.pdf")
```

<!--
> [!NOTE]
> Laravel serves the files in your `public` directory without a route. Use `web.File` and `web.Download` for private files that your handlers decide whether to serve.
-->
> [!NOTE]
> Laravel은 라우트 없이 `public` 디렉터리의 파일을 제공합니다. 핸들러가 제공 여부를 결정하는 비공개 파일에는 `web.File`과 `web.Download`를 사용하세요.

<!--
> [!WARNING]
> Never build a file's path from the request's input without checking it. A path made from `r.PathValue("name")` can name any file your application can read. Look the path up in your database by an ID instead, or serve the file from a [storage disk](filesystem.md).
-->
> [!WARNING]
> 요청 입력을 검증하지 않은 채 파일 경로를 구성하는 데 절대 사용하지 마세요. `r.PathValue("name")`로 만든 경로는 애플리케이션이 읽을 수 있는 모든 파일을 가리킬 수 있습니다. 대신 ID로 데이터베이스에서 경로를 조회하거나 [storage disk](filesystem.md)에서 파일을 제공하세요.

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, such as a CSV export, without writing a temporary file to disk first. Return `web.Attachment` with the file's name and any `io.Reader`, and Laravel sets the content type from the name: -->
때로는 먼저 디스크에 임시 파일을 쓰지 않고 CSV 내보내기와 같은 생성된 콘텐츠를 다운로드로 제공하고 싶을 수 있습니다. 파일 이름과 임의의 `io.Reader`를 전달하여 `web.Attachment`를 반환하면 Laravel이 이름을 기준으로 콘텐츠 유형을 설정합니다:

```go
return web.Attachment("users.csv", strings.NewReader(csv))
```

<!-- `web.Attachment` sends the content as it reads it, so you may also pass on a download from another service without holding it in memory. For example, this handler sends an invoice PDF that a billing service returns. Laravel closes the billing service's response body once the download has been sent: -->
`web.Attachment`는 콘텐츠를 읽는 대로 전송하므로, 다른 서비스의 다운로드를 메모리에 보관하지 않고 전달할 수도 있습니다. 예를 들어, 이 핸들러는 청구 서비스가 반환하는 청구서 PDF를 전송합니다. Laravel은 다운로드 전송이 완료되면 청구 서비스의 응답 본문을 닫습니다:

```go
package invoices

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

func Download(r *web.Request) *web.Response {
	request, err := http.NewRequestWithContext(r, http.MethodGet, "https://billing.example.com/invoices/7.pdf", nil)
	if err != nil {
		return web.Fail(err)
	}

	invoice, err := http.DefaultClient.Do(request)
	if err != nil {
		return web.Fail(err)
	}

	return web.Attachment("invoice.pdf", invoice.Body)
}
```

<!-- For a large export that your application writes row by row, use [`web.StreamDownload`](#streamed-responses), which sends each row as your code writes it. -->
애플리케이션에서 행 단위로 작성하는 대용량 내보내기에는 [`web.StreamDownload`](#streamed-responses)를 사용하세요. 코드가 각 행을 작성하는 즉시 해당 행을 전송합니다.

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an export of every post or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each piece to the client as soon as your code writes it. -->
모든 게시물 내보내기나 배포의 실시간 출력처럼 생성하는 데 시간이 걸리는 응답도 있습니다. 스트리밍 응답은 전체 응답이 준비될 때까지 기다리는 대신, 코드가 각 부분을 작성하는 즉시 클라이언트에 전송합니다.

<!-- To stream a response, return `web.Stream` with a function that writes the body. Laravel calls the function once your handler returns. For example, this handler streams every post as a CSV row, reading the posts from the database 1,000 at a time: -->
응답을 스트리밍하려면 본문을 작성하는 함수와 함께 `web.Stream`를 반환하세요. Laravel은 핸들러가 반환된 후 이 함수를 호출합니다. 예를 들어, 다음 핸들러는 데이터베이스에서 게시물을 한 번에 1,000개씩 읽어 각 게시물을 CSV 행으로 스트리밍합니다:

```go
package posts

import (
	"encoding/csv"
	"io"
	"strconv"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	posts := model.Query[models.Post]().LazyByID(r, 1000)

	return web.Stream(func(w io.Writer) error {
		rows := csv.NewWriter(w)
		for post, err := range posts {
			if err != nil {
				return err
			}
			if err := rows.Write([]string{strconv.FormatInt(post.ID, 10), post.Title}); err != nil {
				return err
			}
		}

		rows.Flush()

		return rows.Error()
	}).WithHeader("Content-Type", "text/csv")
}
```

<!-- A write fails once the client disconnects, so returning the write's error stops your function. If your function returns any other error, Laravel [reports](errors.md) the error and ends the response abruptly, so the client can tell the stream was cut short. By the time your function runs, Laravel has already sent the status and headers, so an error can't become an error page. Check what you can, such as whether the user may see the posts, in the handler before you return the stream. -->
클라이언트의 연결이 끊어지면 쓰기가 실패하므로, 쓰기 오류를 반환하면 함수가 중지됩니다. 함수가 다른 오류를 반환하면 Laravel은 해당 오류를 [reports](errors.md)하고 응답을 갑자기 종료하므로, 클라이언트는 스트림이 도중에 끊겼음을 알 수 있습니다. 함수가 실행될 때는 Laravel이 이미 상태와 헤더를 전송한 뒤이므로 오류를 오류 페이지로 전환할 수 없습니다. 스트림을 반환하기 전에 핸들러에서 사용자가 게시물을 볼 수 있는지 등 확인 가능한 사항을 확인하세요.

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `WithHeader` onto the response, as the example does. -->
스트리밍 응답은 기본적으로 `text/plain`을 사용합니다. 다른 콘텐츠 유형을 전송하려면 예제처럼 응답에 `WithHeader`를 체이닝하세요.

<!-- If you'd like the browser to save the stream as a file, such as `posts.csv`, return `web.StreamDownload` instead. It takes the file's name and the same kind of function, and sets the content type from the name: -->
브라우저가 스트림을 `posts.csv` 같은 파일로 저장하게 하려면 대신 `web.StreamDownload`를 반환하세요. 파일 이름과 같은 종류의 함수를 인수로 받으며, 이름을 기준으로 콘텐츠 유형을 설정합니다:

```go
return web.StreamDownload("posts.csv", func(w io.Writer) error {
	// Write the rows...

	return nil
})
```

<!-- The route's [timeout](routing.md#timeouts) covers the handler but not the stream, so a stream may run for as long as it has something to send. -->
라우트의 [timeout](routing.md#timeouts)은 핸들러에 적용되지만 스트림에는 적용되지 않으므로, 스트림은 전송할 내용이 있는 동안 계속 실행될 수 있습니다.

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the stream, not inside the function that writes it.
-->
> [!NOTE]
> Laravel은 핸들러가 반환된 후, 응답 본문을 전송하기 전에 세션을 저장합니다. [session](session.md) 변경은 스트림을 작성하는 함수 내부가 아니라, 스트림을 반환하기 전에 핸들러에서 수행하세요.

<!-- On the frontend, you may read a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
프런트엔드에서는 `@laravel/stream-react` 또는 `@laravel/stream-vue`의 `useStream` 훅으로 스트리밍 응답을 읽을 수 있습니다. 프런트엔드에 맞는 패키지를 설치하세요:

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.Post` in `routes/web.go`, such as `route.Post("/deploy", deploys.Deploy)`. The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you call `send`, the hook appends each incoming chunk to `data`: -->
`useStream`는 `POST` 요청을 보내므로, `route.Post("/deploy", deploys.Deploy)`와 같이 `routes/web.go`에서 `route.Post`로 라우트를 등록하세요. 이 훅은 `web` 그룹이 설정하는 `XSRF-TOKEN` 쿠키에서 CSRF 토큰을 읽습니다. `send`를 호출하면 훅이 수신되는 각 청크를 `data`에 추가합니다:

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

<!-- When you need to return a large list as JSON, such as every user in your database, loading the entire list into memory at once can be slow and expensive. Instead, return `web.StreamJSON` with an iterator, such as a model query's [`LazyByID`](models.md#chunking-and-streaming), which reads the rows in batches. Laravel sends the items as a JSON array, one item at a time: -->
데이터베이스의 모든 사용자처럼 큰 목록을 JSON으로 반환해야 할 때, 전체 목록을 한 번에 메모리에 로드하면 속도가 느리고 비용이 많이 들 수 있습니다. 대신, 행을 배치 단위로 읽는 모델 쿼리의 [`LazyByID`](models.md#chunking-and-streaming) 같은 이터레이터와 함께 `web.StreamJSON`를 반환하세요. Laravel은 항목을 하나씩 JSON 배열로 전송합니다:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return web.StreamJSON(model.Query[models.User]().LazyByID(r, 500)) // [{"id":1,...},...]
}
```

<!-- If the query fails part way, Laravel reports the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. -->
쿼리가 도중에 실패하면 Laravel은 오류를 보고하고 응답을 갑자기 종료하므로, 클라이언트는 완성된 것처럼 보이는 목록 대신 불완전한 JSON을 받게 됩니다.

<!-- If you'd rather wrap the array in a JSON object under a top-level key, build a `web.JSONStream` with a `Key` and call its `Response` method: -->
배열을 JSON 객체의 최상위 키 아래에 감싸려면, `Key`가 포함된 `web.JSONStream`을 만들고 `Response` 메서드를 호출하세요:

```go
return web.JSONStream[models.User]{
	Items: model.Query[models.User]().LazyByID(r, 500),
	Key:   "users",
}.Response() // {"users":[{"id":1,...},...]}
```

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
프런트엔드에서는 `@laravel/stream-react` 또는 `@laravel/stream-vue`의 `useJsonStream` 훅이 스트리밍 응답을 읽고 스트림이 끝나면 JSON을 파싱합니다:

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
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

<!-- When you want to push updates to a page as things happen on the server, such as a dashboard that shows how many posts there are as writers publish them, send server-sent events over one long-lived connection. Return `web.Events` with an iterator that yields each `web.Event`. For example, this handler sends the number of posts every five seconds: -->
작성자가 게시물을 발행할 때마다 게시물 수를 보여 주는 대시보드처럼, 서버에서 일이 일어날 때 페이지에 업데이트를 푸시하려면 오래 유지되는 하나의 연결로 서버 전송 이벤트를 보내세요. 각 `web.Event`를 산출하는 이터레이터와 함께 `web.Events`를 반환하세요. 예를 들어, 이 핸들러는 5초마다 게시물 수를 전송합니다:

```go
package posts

import (
	"time"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Count(r *web.Request) *web.Response {
	return web.Events(func(yield func(web.Event) bool) {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		for {
			count, err := model.Query[models.Post]().Count(r)
			if err != nil || !yield(web.Event{Name: "count", Data: count}) {
				return
			}

			select {
			case <-r.Done():
				return
			case <-ticker.C:
			}
		}
	})
}
```

<!-- The stream ends when your iterator returns. Make the iterator stop when the request ends, as the example does with `r.Done()`, or it keeps running after the user leaves the page. -->
이터레이터가 반환되면 스트림이 끝납니다. 예제에서 `r.Done()`로 처리한 것처럼 요청이 끝나면 이터레이터도 중지되도록 하세요. 그렇지 않으면 사용자가 페이지를 떠난 후에도 계속 실행됩니다.

<!-- Laravel sends an event's `Data` as it is when the data is a string or a `[]byte`, and as JSON otherwise. If you'd like to send HTML, such as a table row for each post as it's published, pass a `web.Partial` with a view's name and its data. Laravel renders the view for each event: -->
Laravel은 데이터가 문자열이나 `[]byte`이면 이벤트의 `Data`를 그대로 전송하고, 그 외에는 JSON으로 전송합니다. 게시물이 게시될 때마다 해당 게시물의 테이블 행과 같은 HTML을 전송하려면 뷰 이름과 데이터를 담은 `web.Partial`를 전달하세요. Laravel은 이벤트마다 뷰를 렌더링합니다:

```go
yield(web.Event{Name: "post-published", Data: web.Partial{View: "posts.row", Data: post}})
```

<!-- An event without a `Name` is an `update` event, which the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for. The hook updates `message` as each event arrives: -->
`Name`이 없는 이벤트는 `update` 이벤트이며, `@laravel/stream-react` 또는 `@laravel/stream-vue`의 `useEventStream` 훅이 이 이벤트를 수신합니다. 이 훅은 이벤트가 도착할 때마다 `message`를 업데이트합니다:

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function Progress() {
    const { message } = useEventStream("/progress");

    return <div>{message}</div>;
}
```

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may give it a function of its own that returns a `*web.Response`. For example, an API that queues background work might define an `Accepted` function that encodes a payload as JSON with a `202 Accepted` status: -->
애플리케이션의 여러 핸들러가 같은 종류의 응답을 반환한다면, `*web.Response`를 반환하는 별도의 함수를 만들 수 있습니다. 예를 들어 백그라운드 작업을 큐에 넣는 API에서는 페이로드를 JSON으로 인코딩하고 `202 Accepted` 상태를 지정하는 `Accepted` 함수를 정의할 수 있습니다:

```go
package responses

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// Accepted answers a request whose work was queued.
func Accepted(value any) *web.Response {
	return web.JSON(value).WithStatus(http.StatusAccepted)
}
```

<!-- Handlers may now return `responses.Accepted(job)`, and chain `WithHeader` or `WithCookie` onto it as they would onto any other `*web.Response`. -->
이제 핸들러는 `responses.Accepted(job)`를 반환하고, 다른 `*web.Response`에서와 마찬가지로 여기에 `WithHeader` 또는 `WithCookie`를 체이닝할 수 있습니다.

<!-- If your response needs the request, such as to read the session, finish the response with `Then`. Laravel calls the function you pass to `Then` with the request and the response once the handler returns. -->
세션을 읽는 경우처럼 응답에 요청이 필요하다면 `Then`로 응답을 마무리하세요. Laravel은 핸들러가 반환된 후 `Then`에 전달한 함수를 요청과 응답을 인수로 호출합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests with the [test client](testing.md) and chain assertions onto each response. For example, this test checks that saving the profile redirects back with a status message, and that the API returns the user as JSON: -->
라우트가 반환하는 응답을 테스트하려면 [test client](testing.md)로 요청을 보내고 각 응답에 단언문을 체이닝하세요. 예를 들어 다음 테스트는 프로필을 저장하면 상태 메시지와 함께 이전 위치로 리디렉션되는지, API가 사용자를 JSON으로 반환하는지 확인합니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestSavingTheProfileRedirectsBack(t *testing.T) {
	client := tests.New(t)

	client.Post("/profile", url.Values{"name": {"Taylor"}}).
		AssertRedirect("/profile").
		AssertSessionHas("status", "Profile saved.")

	client.Get("/api/users/1").
		AssertOK().
		AssertHeader("Content-Type", "application/json").
		AssertJSONPath("name", "Taylor")
}
```

<!-- The test client reads a streamed response to its end before it returns, so `AssertSee` checks the stream's whole body. To learn more about asserting status codes, headers, cookies, redirects, and JSON, check out the testing guide's section on [available assertions](testing.md#available-assertions). -->
테스트 클라이언트는 반환하기 전에 스트리밍 응답을 끝까지 읽으므로, `AssertSee`는 스트림의 전체 본문을 검사합니다. 상태 코드, 헤더, 쿠키, 리디렉션, JSON에 대한 단언 방법을 자세히 알아보려면 테스트 가이드의 [available assertions](testing.md#available-assertions) 섹션을 확인하세요.
