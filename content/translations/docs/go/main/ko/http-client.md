<!-- # HTTP client -->
# HTTP client

<!--
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable clients](#base-urls-and-reusable-clients)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Hooks](#hooks)
    - [Transports and redirects](#transports-and-redirects)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable clients](#base-urls-and-reusable-clients)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Hooks](#hooks)
    - [Transports and redirects](#transports-and-redirects)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications call other services' APIs. For example, you may fetch a user's GitHub profile, charge a card through a payment provider, or post to a customer's webhook. Laravel's HTTP client gives every request a timeout, retries a request when you ask it to, and turns failures into errors you can return with `web.Fail`. In your tests, you may fake every response, so your test suite never touches the network. -->
대부분의 애플리케이션은 다른 서비스의 API를 호출합니다. 예를 들어 사용자의 GitHub 프로필을 가져오거나, 결제 제공업체를 통해 카드 결제를 처리하거나, 고객의 웹훅에 데이터를 전송할 수 있습니다. Laravel의 HTTP 클라이언트는 모든 요청에 타임아웃을 적용하고, 지정하면 요청을 재시도하며, 실패를 `web.Fail`로 반환할 수 있는 오류로 변환합니다. 테스트에서는 모든 응답을 가짜로 대체할 수 있으므로 테스트 스위트가 네트워크에 전혀 접근하지 않습니다.

<!-- The client lives in the `httpclient` package and is built on `net/http`. Every request takes a context, which carries your application's client. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each request goes through your application's client, your [settings](#configuring-the-client) and your tests' [fakes](#testing) apply to every request. -->
클라이언트는 `httpclient` 패키지에 있으며 `net/http`를 기반으로 구축되었습니다. 모든 요청은 애플리케이션의 클라이언트를 담고 있는 컨텍스트를 받습니다. 핸들러는 `r`를 전달하고, 작업, 리스너 또는 명령은 전달받은 `ctx`를 전달합니다. 각 요청이 애플리케이션의 클라이언트를 거치므로 [settings](#configuring-the-client) 및 테스트의 [fakes](#testing)가 모든 요청에 적용됩니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, call `Get`, `Post`, `Put`, `Patch`, `Delete`, or `Head` with the context and the URL. You may chain options before the call, as later sections show. For example, this handler fetches a GitHub profile: -->
요청하려면 컨텍스트와 URL을 전달하여 `Get`, `Post`, `Put`, `Patch`, `Delete` 또는 `Head`를 호출하세요. 이후 섹션에서 설명하듯이 호출 전에 옵션을 체이닝할 수 있습니다. 예를 들어 다음 핸들러는 GitHub 프로필을 가져옵니다:

```go
package profiles

import (
	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/web"
)

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Get(r, "https://api.github.com/users/taylorotwell")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- Sending a request reads the whole response. You get the response back whatever its status, so a `404` isn't an error. The error is non-nil only when the request couldn't be sent or never got a response. To treat a failed status as an error, check out the section on [error handling](#error-handling). For any other HTTP method, use `Send(ctx, method, url)`. -->
요청을 보내면 응답 전체를 읽습니다. 상태와 관계없이 응답을 받으므로 `404`는 오류가 아닙니다. 요청을 보낼 수 없었거나 응답을 전혀 받지 못한 경우에만 오류가 nil이 아닌 값을 갖습니다. 실패 상태를 오류로 처리하려면 [error handling](#error-handling) 섹션을 확인하세요. 그 밖의 HTTP 메서드에는 `Send(ctx, method, url)`를 사용하세요.

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A `*httpclient.Response` holds the response's `Status`, `Header`, `Body`, and final `URL` as fields. It also has these methods for inspecting the response: -->
`*httpclient.Response`는 응답의 `Status`, `Header`, `Body` 및 최종 `URL`를 필드로 보유합니다. 또한 응답을 살펴볼 수 있는 다음 메서드를 제공합니다:

<!--
| Method | Returns |
| --- | --- |
| `Successful()` | Whether the status is 2xx |
| `Redirect()` | Whether the status is 3xx |
| `Failed()` | Whether the status is 4xx or 5xx |
| `ClientError()`, `ServerError()` | Whether the status is 4xx, or 5xx |
| `Text()` | The body as a string |
| `JSON(&dst)` | An error when the body isn't JSON that fits `dst` |
| `EnsureSuccessful()` | A `*StatusError` when the status isn't 2xx |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Successful()` | 상태 코드가 2xx인지 여부 |
| `Redirect()` | 상태 코드가 3xx인지 여부 |
| `Failed()` | 상태 코드가 4xx 또는 5xx인지 여부 |
| `ClientError()`, `ServerError()` | 상태가 4xx 또는 5xx인지 여부 |
| `Text()` | 문자열로 된 본문 |
| `JSON(&dst)` | 본문이 `dst`에 맞는 JSON이 아닌 경우 오류 |
| `EnsureSuccessful()` | 상태가 2xx가 아닐 때 `*StatusError` |

<!-- To read a JSON body, decode it into a struct of your own. Give the struct's fields `json` tags, because Laravel decodes JSON with `encoding/json/v2`, which matches names exactly: -->
JSON 본문을 읽으려면 직접 정의한 구조체로 디코딩하세요. Laravel은 이름이 정확히 일치해야 하는 `encoding/json/v2`로 JSON을 디코딩하므로 구조체의 필드에 `json` 태그를 지정하세요:

```go
type GitHubUser struct {
	Login string `json:"login"`
	Name  string `json:"name"`
}

var user GitHubUser
if err := res.JSON(&user); err != nil {
	return web.Fail(err)
}
```

<a name="request-data"></a>
<!-- ### Request data -->
### Request data

<!-- Most APIs take JSON. To send a JSON body, use `JSON`, which takes any value that `encoding/json/v2` can encode: -->
대부분의 API는 JSON을 받습니다. JSON 본문을 보내려면 `JSON`를 사용하세요. `encoding/json/v2`로 인코딩할 수 있는 모든 값을 받습니다:

```go
res, err := httpclient.JSON(map[string]string{"name": "Steve", "role": "Network Administrator"}).
	Post(r, "https://example.com/users")
```

<!-- To add query parameters, pass `Query` a `url.Values`. Each call to `Query` adds its parameters after any parameters already in the URL: -->
쿼리 매개변수를 추가하려면 `Query`에 `url.Values`를 전달하세요. `Query`를 호출할 때마다 URL에 이미 있는 매개변수 뒤에 해당 매개변수가 추가됩니다:

```go
res, err := httpclient.Query(url.Values{"name": {"Taylor"}, "page": {"2"}}).
	Get(r, "https://example.com/users")
```

<!-- To send a form instead of JSON, use `Form`. For a raw body of any content type, use `Body`. To send a file from disk without reading the whole file into memory, use `BodyFile`. `BodyFile` resolves a relative path against your application's base path: -->
JSON 대신 폼을 보내려면 `Form`를 사용하세요. 콘텐츠 유형에 관계없이 원시 본문을 보내려면 `Body`를 사용하세요. 파일 전체를 메모리로 읽어 들이지 않고 디스크의 파일을 보내려면 `BodyFile`를 사용하세요. `BodyFile`는 애플리케이션의 기본 경로를 기준으로 상대 경로를 해석합니다:

```go
res, err := httpclient.Form(url.Values{"name": {"Sara"}, "role": {"Privacy Consultant"}}).Post(r, "https://example.com/users")

res, err = httpclient.Body([]byte("Remember the milk."), "text/plain").Put(r, "https://example.com/notes/1")

res, err = httpclient.BodyFile("storage/app/backup.zip", "application/zip").Put(r, "https://example.com/backups/latest")
```

<a name="attaching-files"></a>
<!-- ### Attaching files -->
### Attaching files

<!-- Some APIs take files, such as a report to store or an image to process. To upload files as a multipart form, give `Attach` the form field's name and an `httpclient.Attachment`. The client sends any `Form` fields alongside the files: -->
일부 API는 저장할 보고서나 처리할 이미지 같은 파일을 받습니다. 파일을 멀티파트 폼으로 업로드하려면 `Attach`에 폼 필드 이름과 `httpclient.Attachment`를 전달하세요. 클라이언트는 모든 `Form` 필드를 파일과 함께 보냅니다:

```go
res, err := httpclient.Attach("report", httpclient.AttachFile("storage/app/reports/q3.pdf")).
	Form(url.Values{"quarter": {"Q3"}}).
	Post(r, "https://example.com/reports")
```

<!-- `httpclient.AttachFile` streams a file from disk, and resolves a relative path against your application's base path. `httpclient.AttachData(data, "avatar.png")` sends bytes you already have in memory under the file name you give. The client guesses each file's content type from its name. To send a different name or content type, use `As` and `WithMime`: -->
`httpclient.AttachFile`는 디스크의 파일을 스트리밍하며, 애플리케이션의 기본 경로를 기준으로 상대 경로를 해석합니다. `httpclient.AttachData(data, "avatar.png")`는 이미 메모리에 있는 바이트를 지정한 파일 이름으로 보냅니다. 클라이언트는 각 파일의 이름으로 콘텐츠 유형을 추정합니다. 다른 이름이나 콘텐츠 유형으로 보내려면 `As`와 `WithMime`를 사용하세요:

```go
httpclient.AttachFile("storage/app/exports/1234.tmp").As("export.csv").WithMime("text/csv")
```

<!-- To forward a file that a user uploaded, attach the upload's `Attachment()`. The attachment keeps the file name the user gave and the content type that the file's bytes show. For example, this handler passes an uploaded photo on to a storage service: -->
사용자가 업로드한 파일을 전달하려면 업로드의 `Attachment()`를 첨부하세요. 첨부 파일은 사용자가 지정한 파일 이름과 파일의 바이트가 나타내는 콘텐츠 유형을 유지합니다. 예를 들어, 다음 핸들러는 업로드된 사진을 스토리지 서비스로 전달합니다:

```go
type PhotoForm struct {
	Photo *web.Upload `json:"photo"`
}

func Store(r *web.Request) *web.Response {
	var form PhotoForm
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	_, err := httpclient.EnsureSuccessful().Attach("photo", form.Photo.Attachment()).Post(r, "https://storage.example.com/photos")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Send the file while you handle the request it came with, not from a job or `r.Background`, because Laravel deletes uploads once the request is done. -->
Laravel은 요청이 완료되면 업로드된 파일을 삭제하므로, 작업이나 `r.Background`에서 파일을 보내지 말고 파일이 포함된 요청을 처리하는 동안 보내세요.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Many APIs ask for headers of their own, such as a tenant or an idempotency key. To add a header, use `Header`. To add several at once, use `Headers`. Each header replaces any earlier header with the same name: -->
많은 API는 테넌트나 멱등성 키와 같은 자체 헤더를 요구합니다. 헤더를 추가하려면 `Header`을 사용하세요. 여러 헤더를 한 번에 추가하려면 `Headers`을 사용하세요. 각 헤더는 이름이 같은 기존 헤더를 대체합니다:

```go
res, err := httpclient.Headers(map[string]string{"X-Tenant": "acme", "X-Locale": "en"}).
	Header("Idempotency-Key", "user-1234").
	JSON(map[string]string{"name": "Taylor"}).
	Post(r, "https://example.com/users")
```

<!-- To say what content type you expect back, use `Accept`, or `AcceptJSON` for JSON: -->
응답으로 받을 콘텐츠 유형을 지정하려면 `Accept`을 사용하고, JSON의 경우 `AcceptJSON`을 사용하세요:

```go
res, err := httpclient.AcceptJSON().Get(r, "https://example.com/users")

res, err = httpclient.Accept("text/csv").Get(r, "https://example.com/reports/monthly")
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- Most APIs ask for a key or a token with each request. Keep the token out of your code. Read it from [a setting of your own](configuration.md#your-own-settings) in `services.New`, and store it on your application's services: -->
대부분의 API는 요청마다 키나 토큰을 요구합니다. 토큰을 코드에 넣지 마세요. `services.New`에서 [a setting of your own](configuration.md#your-own-settings)으로부터 토큰을 읽어 애플리케이션의 서비스에 저장하세요:

```go
// services/services.go
type Services struct {
	GitHubToken string
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{GitHubToken: env.String("GITHUB_TOKEN", "")}
}
```

<!-- A handler reads the GitHub token with [`services.From(r)`](handlers.md#handlers-with-dependencies). To send a bearer token in the `Authorization` header, use `Token`: -->
핸들러는 [`services.From(r)`](handlers.md#handlers-with-dependencies)으로 GitHub 토큰을 읽습니다. `Authorization` 헤더에 베어러 토큰을 담아 보내려면 `Token`을 사용하세요:

```go
package profiles

import (
	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).GitHubToken).Get(r, "https://api.github.com/user")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- If an API uses HTTP basic authentication instead, pass the username and password to `BasicAuth`: -->
API가 대신 HTTP 기본 인증을 사용한다면 사용자 이름과 비밀번호를 `BasicAuth`에 전달하세요:

```go
res, err := httpclient.BasicAuth("taylor@laravel.com", "secret").Get(r, "https://example.com/user")
```

<a name="base-urls-and-reusable-clients"></a>
<!-- ### Base URLs and reusable clients -->
### Base URLs and reusable clients

<!-- When you call the same API from several places, configure the client once. Each option returns a new client and leaves the client you called it on unchanged, so a configured client is a template that every request to the API starts from. A client is safe to share between goroutines, so you may build it once in your [services](structure.md#the-services-directory) and set its base URL, token, and other options there: -->
여러 곳에서 같은 API를 호출한다면 클라이언트를 한 번만 구성하세요. 각 옵션은 새 클라이언트를 반환하고 해당 옵션을 호출한 클라이언트는 변경하지 않으므로, 구성된 클라이언트는 API로 보내는 모든 요청의 출발점이 되는 템플릿입니다. 클라이언트는 고루틴 간에 안전하게 공유할 수 있으므로 [services](structure.md#the-services-directory)에서 한 번 생성하고 그곳에서 기본 URL, 토큰 및 기타 옵션을 설정할 수 있습니다:

```go
// services/services.go
type Services struct {
	GitHub *httpclient.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		GitHub: httpclient.BaseURL("https://api.github.com").
			Token(env.String("GITHUB_TOKEN", "")).
			AcceptJSON().
			EnsureSuccessful(),
	}
}
```

<!-- Start the template from a function of the `httpclient` package, as `BaseURL` is here, rather than from `httpclient.New`. The template's requests then go through the application's client in the context you send them with, so your [tests](#testing) can still fake them. -->
`httpclient.New` 대신, 여기서 사용한 `BaseURL`처럼 `httpclient` 패키지의 함수로 템플릿을 시작하세요. 그러면 템플릿의 요청은 요청을 보낼 때 사용하는 컨텍스트에 있는 애플리케이션의 클라이언트를 거치므로, [tests](#testing)에서 여전히 이러한 요청을 가짜로 처리할 수 있습니다.

<!-- In a handler, send requests from the template. The client resolves relative URLs against the base URL: -->
핸들러에서 템플릿을 사용해 요청을 보내세요. 클라이언트는 기본 URL을 기준으로 상대 URL을 해석합니다:

```go
func Dashboard(r *web.Request) *web.Response {
	github := services.From(r).GitHub

	user, err := github.Get(r, "/user")
	if err != nil {
		return web.Fail(err)
	}

	repos, err := github.Query(url.Values{"per_page": {"100"}}).Get(r, "/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<a name="url-parameters"></a>
<!-- ### URL parameters -->
### URL parameters

<!-- Don't build a URL from user input with `fmt.Sprintf`, because a value such as `../admin` changes the path you request. Instead, write `{name}` placeholders in the URL, and give `URLParameters` each placeholder's name followed by its value. The client encodes each value as a single path segment: -->
`fmt.Sprintf`을 사용해 사용자 입력으로 URL을 만들지 마세요. `../admin` 같은 값이 요청 경로를 바꾸기 때문입니다. 대신 URL에 `{name}` 자리 표시자를 작성하고, `URLParameters`에 각 자리 표시자의 이름과 그에 해당하는 값을 차례로 전달하세요. 클라이언트는 각 값을 단일 경로 세그먼트로 인코딩합니다:

```go
res, err := httpclient.URLParameters("owner", "laravel", "repo", "framework").
	Get(r, "https://api.github.com/repos/{owner}/{repo}")
```

<!-- To insert a value without encoding it, such as a whole base URL, write `{+name}`. For example, `{+api}/users` with `"api", "https://api.example.com/v2"` requests `https://api.example.com/v2/users`. -->
전체 기본 URL처럼 값을 인코딩하지 않고 삽입하려면 `{+name}`을 작성하세요. 예를 들어 `{+api}/users`에 `"api", "https://api.example.com/v2"`을 사용하면 `https://api.example.com/v2/users`을 요청합니다.

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- A slow service shouldn't keep your users waiting forever. By default, a request waits up to 30 seconds for its whole response, and up to 10 seconds to connect. To change the limit for one request, use `Timeout`: -->
서비스가 느리다고 해서 사용자를 무한정 기다리게 해서는 안 됩니다. 기본적으로 요청은 전체 응답을 받기까지 최대 30초, 연결하기까지 최대 10초를 기다립니다. 특정 요청의 제한 시간을 변경하려면 `Timeout`을 사용하세요:

```go
res, err := httpclient.Timeout(3*time.Second).Get(r, "https://example.com")
```

<!-- A request that times out returns a `*httpclient.ConnectionError`, whose `Timeout()` method returns `true`. To change how long the request waits to connect, use `ConnectTimeout`. The request also stops when its context ends, such as when the visitor leaves the page. -->
시간이 초과된 요청은 `*httpclient.ConnectionError`을 반환하며, 이 값의 `Timeout()` 메서드는 `true`을 반환합니다. 요청이 연결을 기다리는 시간을 변경하려면 `ConnectTimeout`을 사용하세요. 방문자가 페이지를 떠나는 경우처럼 요청의 컨텍스트가 종료되어도 요청은 중단됩니다.

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- Services sometimes fail for a moment, such as during a deploy or under heavy load, and the same request succeeds a second later. To try a request again when it can't connect, or when it gets a status outside 2xx, use `Retry`. Give `Retry` the number of attempts to make and how long to wait between them. If you give several waits, the client uses each in turn and then repeats the last one: -->
서비스는 배포 중이거나 부하가 높을 때처럼 일시적으로 실패하기도 하며, 같은 요청이 1초 뒤에는 성공하기도 합니다. 연결할 수 없거나 2xx 범위 밖의 상태 코드를 받았을 때 요청을 다시 시도하려면 `Retry`을 사용하세요. `Retry`에 시도 횟수와 시도 사이의 대기 시간을 전달하세요. 대기 시간을 여러 개 전달하면 클라이언트는 각 대기 시간을 차례로 사용한 뒤 마지막 대기 시간을 반복해서 사용합니다:

```go
res, err := httpclient.JSON(map[string]string{"event": "order.shipped"}).
	Retry(3, 100*time.Millisecond).
	Post(r, "https://example.com/webhooks")

res, err = httpclient.Retry(5, 100*time.Millisecond, 200*time.Millisecond, 400*time.Millisecond, 800*time.Millisecond).
	Get(r, "https://example.com")
```

<!-- When every attempt fails, the request returns the last attempt's error. -->
모든 시도가 실패하면 요청은 마지막 시도의 오류를 반환합니다.

<!-- A rate-limited or overloaded service often says when to come back. When a `429` or `503` response has a `Retry-After` header, the client waits at least that long before the next attempt, whether the header gives a number of seconds or a date. The client only waits when the wait fits within the request's [timeout](#timeouts), or within its `TotalTimeout` if you set one. Otherwise, the client stops retrying and returns the response's error, so you may try again later, such as from a queued job. -->
요청 빈도가 제한되거나 과부하 상태인 서비스는 언제 다시 요청해야 하는지 알려주는 경우가 많습니다. `429` 또는 `503` 응답에 `Retry-After` 헤더가 있으면, 헤더가 초 단위의 시간이든 날짜든 클라이언트는 다음 시도 전에 최소한 그만큼 기다립니다. 클라이언트는 대기 시간이 요청의 [timeout](#timeouts) 이내이거나, `TotalTimeout`을 설정한 경우 그 이내일 때만 기다립니다. 그렇지 않으면 클라이언트는 재시도를 중단하고 응답의 오류를 반환하므로, 큐에 있는 작업 등에서 나중에 다시 시도할 수 있습니다.

<!-- To try again later yourself, read the header with the response's `RetryAfter` method. `RetryAfter` understands both seconds and dates, and compares a date with your application's clock. For example, a [queued job](queues.md#releasing-deleting-and-failing) may release itself for as long as the service asked: -->
나중에 직접 다시 시도하려면 응답의 `RetryAfter` 메서드로 헤더를 읽으세요. `RetryAfter`은 초 단위의 시간과 날짜를 모두 해석하며, 날짜를 애플리케이션의 시계와 비교합니다. 예를 들어 [queued job](queues.md#releasing-deleting-and-failing)은 서비스가 요청한 시간만큼 자신을 큐에 반환하여 실행을 미룰 수 있습니다:

```go
type ReserveStock struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func (j ReserveStock) Handle(ctx context.Context) error {
	_, err := httpclient.JSON(j).Retry(3, time.Second).TotalTimeout(10*time.Second).
		Post(ctx, "https://warehouse.example.com/reservations")
	if status, ok := errors.AsType[*httpclient.StatusError](err); ok {
		if wait, ok := status.Response.RetryAfter(ctx); ok {
			return queue.Release(wait)
		}
	}

	return err
}
```

<!-- `RetryAfter` reports `false` for a status other than `429` or `503`, and for a header that's missing or doesn't parse. -->
`RetryAfter`는 상태가 `429` 또는 `503`이 아닌 경우와 헤더가 없거나 파싱되지 않는 경우에 `false`를 반환합니다.

<!-- Each attempt gets its own [timeout](#timeouts), so five attempts that each take up to 30 seconds, plus the waits between them, can keep a page waiting for minutes. To limit the attempts and the waits together, use `TotalTimeout`. When less time is left than an attempt's timeout, the attempt gets only the time that's left. The client stops retrying when the next wait wouldn't end in time: -->
각 시도에는 개별 [timeout](#timeouts)이 적용되므로, 각각 최대 30초가 걸리는 다섯 번의 시도와 그 사이의 대기 시간을 합하면 페이지가 몇 분 동안 대기할 수 있습니다. 시도 시간과 대기 시간을 함께 제한하려면 `TotalTimeout`을 사용하세요. 남은 시간이 시도의 타임아웃보다 짧으면 해당 시도에는 남은 시간만 주어집니다. 다음 대기가 제한 시간 안에 끝나지 않을 경우 클라이언트는 재시도를 중단합니다:

```go
res, err := httpclient.Timeout(2*time.Second).
	Retry(5, 200*time.Millisecond, 400*time.Millisecond, 800*time.Millisecond).
	TotalTimeout(5*time.Second).
	Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- With a `TotalTimeout` of 5 seconds, the client honors a `Retry-After` of 3 seconds when 3 seconds are left, even though each attempt may take only 2. A `Retry-After` of 24 hours returns the error at once. -->
`TotalTimeout`이 5초인 경우, 각 시도에 허용되는 시간이 2에 불과하더라도 3초가 남아 있으면 클라이언트는 3초의 `Retry-After`를 따릅니다. `Retry-After`가 24시간이면 즉시 오류를 반환합니다.

<!--
> [!WARNING]
> A retry sends the same request again. Retry only requests that are safe to repeat, such as a payment with an idempotency key.
-->
> [!WARNING]
> 재시도는 동일한 요청을 다시 전송합니다. 멱등성 키가 있는 결제처럼 반복해도 안전한 요청만 재시도하세요.

<!-- To choose which failures to retry, use `RetryWhen`. Its function receives the failed attempt's error and the attempt's number, counting from 1. For example, this request retries only when it can't connect: -->
어떤 실패에 대해 재시도할지 선택하려면 `RetryWhen`을 사용하세요. 이 함수는 실패한 시도의 오류와 1부터 시작하는 시도 번호를 받습니다. 예를 들어, 다음 요청은 연결할 수 없을 때만 재시도합니다:

```go
res, err := httpclient.Retry(3, 100*time.Millisecond).
	RetryWhen(func(err error, attempt int) bool {
		_, unreachable := errors.AsType[*httpclient.ConnectionError](err)

		return unreachable
	}).
	Get(r, "https://example.com")
```

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- A 4xx or 5xx response isn't an error by itself. Usually, though, your code can't go on without a successful response. To treat a failed status as an error, call `EnsureSuccessful` on the client. Sending then returns a `*httpclient.StatusError` for any status outside 2xx: -->
4xx 또는 5xx 응답 자체는 오류가 아닙니다. 하지만 일반적으로 성공 응답 없이는 코드를 계속 실행할 수 없습니다. 실패 상태를 오류로 처리하려면 클라이언트에서 `EnsureSuccessful`을 호출하세요. 그러면 요청을 전송할 때 2xx 범위 밖의 모든 상태에 대해 `*httpclient.StatusError`를 반환합니다:

```go
res, err := httpclient.EnsureSuccessful().Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- You may also call `res.EnsureSuccessful()` on a response you already have. The client returns these errors: -->
이미 받은 응답에서도 `res.EnsureSuccessful()`을 호출할 수 있습니다. 클라이언트는 다음 오류를 반환합니다:

<!--
| Error | When |
| --- | --- |
| `*httpclient.ConnectionError` | No response arrived, because the host couldn't be reached, TLS failed, or the request timed out |
| `*httpclient.StatusError` | The status was outside 2xx, with `EnsureSuccessful` or `Retry`. Its `Response` field holds the response |
| `*httpclient.DecodeError` | `JSON` couldn't decode the body into the value you gave it |
| Any other error | The request couldn't be sent, such as for an invalid URL or header |
-->
| 오류 | 발생 조건 |
| --- | --- |
| `*httpclient.ConnectionError` | 호스트에 연결할 수 없거나, TLS가 실패하거나, 요청 시간이 초과되어 응답이 도착하지 않은 경우 |
| `*httpclient.StatusError` | 상태 코드가 2xx 범위 밖이며, `EnsureSuccessful` 또는 `Retry`가 있는 경우. 해당 오류의 `Response` 필드에 응답이 담겨 있습니다 |
| `*httpclient.DecodeError` | `JSON`이 본문을 전달한 값으로 디코딩하지 못한 경우 |
| 기타 모든 오류 | URL이나 헤더가 유효하지 않은 경우 등 요청을 보낼 수 없었을 때 |

<!-- To handle particular failures, such as a timeout or a missing user, match the error with `errors.As`: -->
시간 초과나 사용자를 찾을 수 없는 경우와 같은 특정 실패를 처리하려면 `errors.As`로 오류를 확인하세요:

```go
res, err := httpclient.EnsureSuccessful().Get(r, "https://api.github.com/users/taylorotwell")

var failed *httpclient.ConnectionError
var status *httpclient.StatusError
switch {
case errors.As(err, &failed) && failed.Timeout():
	// ...
case errors.As(err, &status) && status.Response.Status == http.StatusNotFound:
	// ...
case err != nil:
	return web.Fail(err)
}
```

<!-- When a handler returns `web.Fail(err)`, Laravel [reports](errors.md) the error and responds with a `500`. The report names the URL and shows the start of the response's body: -->
핸들러가 `web.Fail(err)`를 반환하면 Laravel은 오류를 [reports](errors.md)하고 `500`로 응답합니다. 보고서에는 URL과 응답 본문의 시작 부분이 표시됩니다:

```text
httpclient: the request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Sometimes you need several responses that don't depend on each other, such as a repository and its latest release. Sending the requests one after another makes your user wait for each in turn. The client is safe to use from several goroutines, so send each request in its own goroutine: -->
저장소와 해당 저장소의 최신 릴리스처럼 서로 의존하지 않는 여러 응답이 필요한 경우가 있습니다. 요청을 하나씩 순서대로 보내면 사용자는 각 요청이 끝날 때까지 차례로 기다려야 합니다. 클라이언트는 여러 고루틴에서 안전하게 사용할 수 있으므로 각 요청을 별도의 고루틴에서 보내세요:

```go
var repo, release *httpclient.Response
var repoErr, releaseErr error
var requests sync.WaitGroup
requests.Go(func() {
	repo, repoErr = httpclient.Get(r, "https://api.github.com/repos/laravel/framework")
})
requests.Go(func() {
	release, releaseErr = httpclient.Get(r, "https://api.github.com/repos/laravel/framework/releases/latest")
})
requests.Wait()

if err := errors.Join(repoErr, releaseErr); err != nil {
	return web.Fail(err)
}
```

<!-- When you send many requests, you may want to limit how many run at once, so you don't flood the API. Give each goroutine a slot in a buffered channel. In this example, at most five requests run at the same time: -->
많은 요청을 보낼 때는 API에 요청이 몰리지 않도록 동시에 실행되는 요청 수를 제한하고 싶을 수 있습니다. 버퍼가 있는 채널에서 각 고루틴에 슬롯을 하나씩 할당하세요. 이 예제에서는 최대 다섯 개의 요청이 동시에 실행됩니다:

```go
orgs := []string{"laravel", "golang", "kubernetes"}
responses := make([]*httpclient.Response, len(orgs))
errs := make([]error, len(orgs))
slots := make(chan struct{}, 5)

var requests sync.WaitGroup
for i, org := range orgs {
	requests.Go(func() {
		slots <- struct{}{}
		defer func() { <-slots }()
		responses[i], errs[i] = httpclient.URLParameters("org", org).Get(r, "https://api.github.com/orgs/{org}")
	})
}
requests.Wait()
```

<a name="streaming-responses"></a>
<!-- ## Streaming responses -->
## Streaming responses

<!-- Sending a request reads the whole body into memory. For a large download, or an API that answers in pieces, such as an AI model that streams its reply, use `Stream` instead. `Stream` takes the HTTP method as well as the URL. It returns the standard `*http.Response` as soon as the headers arrive, so you read the body as it comes in. Close the body once you're done. For example, this writes a large export to your [`local` disk](filesystem.md) without holding the whole export in memory: -->
요청을 보내면 본문 전체를 메모리로 읽어 들입니다. 대용량 다운로드나 응답을 스트리밍하는 AI 모델처럼 응답을 여러 조각으로 나누어 보내는 API에는 대신 `Stream`를 사용하세요. `Stream`는 URL뿐 아니라 HTTP 메서드도 받습니다. 헤더가 도착하는 즉시 표준 `*http.Response`를 반환하므로 본문이 도착하는 대로 읽을 수 있습니다. 작업을 마치면 본문을 닫으세요. 예를 들어, 다음 코드는 대용량 내보내기 데이터 전체를 메모리에 보관하지 않고 [`local` disk](filesystem.md)에 기록합니다:

```go
res, err := httpclient.EnsureSuccessful().Stream(r, http.MethodGet, "https://example.com/exports/orders.csv")
if err != nil {
	return web.Fail(err)
}
defer res.Body.Close()

if err := storage.Use("local").WriteStream(r, "exports/orders.csv", res.Body); err != nil {
	return web.Fail(err)
}
```

<!-- When you stream, the [timeout](#timeouts) limits each wait for more of the body rather than the whole body, so a long stream that keeps sending never times out. If a stream stops sending, its next read fails with a `*httpclient.ConnectionError`. -->
스트리밍할 때 [timeout](#timeouts)는 본문 전체를 기다리는 시간이 아니라 본문의 다음 부분을 기다리는 각각의 시간을 제한하므로, 데이터를 계속 보내는 긴 스트림에는 시간 초과가 발생하지 않습니다. 스트림이 전송을 중단하면 다음 읽기가 `*httpclient.ConnectionError`와 함께 실패합니다.

<!-- To pass a streamed response on to the visitor as it arrives, such as a file that a storage API serves, return it with `web.Proxy`. The visitor receives the other service's status, headers, and body. Laravel never holds the body in memory, and closes it once it's sent: -->
스토리지 API가 제공하는 파일처럼 스트리밍된 응답을 도착하는 대로 방문자에게 전달하려면 `web.Proxy`로 반환하세요. 방문자는 다른 서비스의 상태, 헤더, 본문을 받습니다. Laravel은 본문을 메모리에 보관하지 않으며, 전송이 끝나면 본문을 닫습니다:

```go
func Invoice(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).BillingKey).
		EnsureSuccessful().
		Stream(r, http.MethodGet, "https://billing.example.com/invoices/"+r.PathValue("invoice")+".pdf")
	if err != nil {
		return web.Fail(err)
	}

	return web.Proxy(res).WithHeader("Content-Disposition", `attachment; filename="invoice.pdf"`)
}
```

<!-- `web.Proxy` leaves out the headers that describe one connection, such as `Connection` and `Transfer-Encoding`. It also leaves out `Set-Cookie`, which would set the other service's cookies on your domain. You may change the proxied response as you would any other response, such as to name the download, as this handler does. -->
`web.Proxy`는 `Connection` 및 `Transfer-Encoding`처럼 단일 연결을 설명하는 헤더를 제외합니다. 또한 다른 서비스의 쿠키를 자신의 도메인에 설정하게 되는 `Set-Cookie`도 제외합니다. 이 핸들러에서 다운로드 이름을 지정하는 것처럼, 프록시된 응답도 다른 응답과 마찬가지로 변경할 수 있습니다.

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI APIs stream their replies as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). `httpclient.Events` reads the events from a body and gives you each event once it's complete. Each event holds its `Data`, and its `JSON` method decodes the data. For example, this handler reads a reply from OpenAI. Your services read the API key from `OPENAI_API_KEY`: -->
많은 AI API는 응답을 [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) 형식으로 스트리밍합니다. `httpclient.Events`는 본문에서 이벤트를 읽고 각 이벤트가 완성되면 전달합니다. 각 이벤트는 자신의 `Data`를 담고 있으며, `JSON` 메서드는 데이터를 디코딩합니다. 예를 들어, 이 핸들러는 OpenAI의 응답을 읽습니다. 서비스는 `OPENAI_API_KEY`에서 API 키를 읽습니다:

```go
func Chat(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).OpenAIKey).
		JSON(map[string]any{
			"model":    "gpt-4o-mini",
			"stream":   true,
			"messages": []map[string]string{{"role": "user", "content": "Write a haiku about Go."}},
		}).
		EnsureSuccessful().
		Stream(r, http.MethodPost, "https://api.openai.com/v1/chat/completions")
	if err != nil {
		return web.Fail(err)
	}
	defer res.Body.Close()

	var reply strings.Builder
	for event, err := range httpclient.Events(res.Body) {
		if err != nil {
			return web.Fail(err)
		}
		if event.Data == "[DONE]" {
			break
		}
		var delta struct {
			Choices []struct {
				Delta struct {
					Content string `json:"content"`
				} `json:"delta"`
			} `json:"choices"`
		}
		if err := event.JSON(&delta); err == nil && len(delta.Choices) > 0 {
			reply.WriteString(delta.Choices[0].Delta.Content)
		}
	}

	return web.Text(reply.String())
}
```

<a name="configuring-the-client"></a>
<!-- ## Configuring the client -->
## Configuring the client

<!-- The application's client starts from these defaults, which are fine for most applications: -->
애플리케이션의 클라이언트는 다음 기본값으로 시작하며, 이 값들은 대부분의 애플리케이션에 적합합니다:

<!--
| Setting | Default |
| --- | --- |
| Timeout | 30 seconds |
| Connect timeout | 10 seconds |
| Redirects | Up to 10 |
| `User-Agent` | `Laravel-Go/` and the framework's version |
-->
| 설정 | 기본값 |
| --- | --- |
| 타임아웃 | 30초 |
| 연결 시간 제한 | 10초 |
| 리디렉션 | 최대 10 |
| `User-Agent` | `Laravel-Go/` 및 프레임워크 버전 |

<!-- To change these settings for every request, set `HTTP` in the `laravel.Options` in `bootstrap/app.go`. Your function receives Laravel's client and returns the client your application uses: -->
모든 요청에 대해 이 설정을 변경하려면 `bootstrap/app.go`의 `laravel.Options`에서 `HTTP`를 설정하세요. 이 함수는 Laravel의 클라이언트를 받아 애플리케이션에서 사용할 클라이언트를 반환합니다:

```go
HTTP: func(client *httpclient.Client) *httpclient.Client {
	return client.Timeout(10 * time.Second).UserAgent("Acme/1.0")
},
```

<!-- Build the client you return from the client you receive, not from `httpclient.New`, so your tests can still fake its requests. -->
테스트에서 계속 요청을 가짜로 처리할 수 있도록, `httpclient.New`가 아니라 전달받은 클라이언트를 기반으로 반환할 클라이언트를 구성하세요.

<a name="hooks"></a>
<!-- ### Hooks -->
### Hooks

<!-- Sometimes every request needs the same change, such as a header that names the tenant or a signature. A `BeforeSending` hook may change each request before the client sends it, and a `BeforeSending` hook that returns an error fails the request. An `AfterResponse` hook sees every response, including the response to each retried attempt. To limit a hook to one API, such as a hook that adds credentials, check the request's URL: -->
때로는 테넌트를 지정하는 헤더나 서명처럼 모든 요청에 동일한 변경이 필요합니다. `BeforeSending` 훅은 클라이언트가 각 요청을 보내기 전에 요청을 변경할 수 있으며, `BeforeSending` 훅이 오류를 반환하면 요청이 실패합니다. `AfterResponse` 훅은 각 재시도에 대한 응답을 포함해 모든 응답을 확인합니다. 자격 증명을 추가하는 훅처럼 특정 API에만 훅을 적용하려면 요청의 URL을 확인하세요:

```go
HTTP: func(client *httpclient.Client) *httpclient.Client {
	return client.
		BeforeSending(func(req *http.Request) error {
			if req.URL.Host == "api.example.com" {
				req.Header.Set("X-Tenant", "acme")
			}

			return nil
		}).
		AfterResponse(func(res *httpclient.Response) {
			slog.Debug("API response", "status", res.Status)
		})
},
```

<!-- You may also add hooks to one template, such as a client you keep for one API. If a hook signs the body, read the body with `req.GetBody`, so the request still has its body to send. -->
특정 API용으로 유지하는 클라이언트처럼 하나의 템플릿에만 훅을 추가할 수도 있습니다. 훅이 본문에 서명한다면, 요청에 전송할 본문이 그대로 남아 있도록 `req.GetBody`로 본문을 읽으세요.

<a name="transports-and-redirects"></a>
<!-- ### Transports and redirects -->
### Transports and redirects

<!-- If an API needs connection options, such as a proxy, a private certificate authority, or a client certificate, give `Transport` an `*http.Transport` of your own with those options. `Transport` also takes any `http.RoundTripper` that wraps another, such as one that records metrics. To change how the client follows redirects, give `CheckRedirect` a policy, which works as the `CheckRedirect` field of `http.Client` does: -->
API에 프록시, 사설 인증 기관, 클라이언트 인증서 등의 연결 옵션이 필요하다면, 해당 옵션을 설정한 자체 `*http.Transport`를 `Transport`에 전달하세요. `Transport`는 메트릭을 기록하는 것처럼 다른 구현을 감싸는 모든 `http.RoundTripper`도 받습니다. 클라이언트가 리디렉션을 따르는 방식을 변경하려면 `CheckRedirect`에 정책을 전달하세요. 이 정책은 `http.Client`의 `CheckRedirect` 필드와 같은 방식으로 작동합니다:

```go
transport := http.DefaultTransport.(*http.Transport).Clone()
transport.TLSClientConfig = &tls.Config{RootCAs: pool}

api := httpclient.Transport(transport).CheckRedirect(func(*http.Request, []*http.Request) error {
	return http.ErrUseLastResponse
})
```

<!-- Keep a client with its own transport in your services, rather than making a new client for each request, so its requests reuse their connections. Your tests can still fake its requests. -->
요청마다 새 클라이언트를 만드는 대신, 자체 전송 계층을 갖춘 클라이언트를 서비스에 유지하여 요청에서 연결을 재사용하도록 하세요. 테스트에서는 여전히 요청을 가짜로 처리할 수 있습니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each request logs a `debug` line that shows its method, URL, status, and `duration_ms`, or the error it failed with. To see these lines, set `LOG_LEVEL=debug`. URLs in logs and error messages leave out credentials and the query string, where API keys often appear. -->
각 요청은 메서드, URL, 상태, `duration_ms` 또는 실패 원인이 된 오류를 보여 주는 `debug` 로그 행을 기록합니다. 이 로그 행을 보려면 `LOG_LEVEL=debug`를 설정하세요. 로그와 오류 메시지의 URL에서는 자격 증명과 API 키가 자주 포함되는 쿼리 문자열이 제외됩니다.

<!-- When you [export traces](tracing.md#traces-across-services), each request and its retries form one span. Each attempt sends the W3C `traceparent` header, so the service you call can join the trace. -->
[export traces](tracing.md#traces-across-services)하면 각 요청과 해당 요청의 재시도가 하나의 스팬을 구성합니다. 각 시도는 W3C `traceparent` 헤더를 전송하므로 호출하는 서비스가 트레이스에 참여할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Your tests shouldn't wait on another service or charge a real card. `httpclienttest.New` installs a fake in your test's application. The fake answers your application's requests and records each request for your assertions. By default, every request gets an empty `200`: -->
테스트가 다른 서비스를 기다리거나 실제 카드로 결제해서는 안 됩니다. `httpclienttest.New`는 테스트의 애플리케이션에 페이크를 설치합니다. 페이크는 애플리케이션의 요청에 응답하고, 단언에 사용할 수 있도록 각 요청을 기록합니다. 기본적으로 모든 요청은 빈 `200`을 받습니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/httpclienttest"

	"app/tests"
)

func TestShowsAGitHubProfile(t *testing.T) {
	client := tests.New(t)
	github := httpclienttest.New(client)

	client.Get("/profile").AssertOK()

	github.AssertSentCount(1)
}
```

<!-- Each test's application gets its own fake, so tests that run in parallel never share a fake. An application takes only one fake, and a second call to `httpclienttest.New` for the same test client fails the test. When your test calls several APIs, give that single fake a pattern for each API, as the next example does. The fake also answers requests that your test sends itself with `client.Context()`, such as by calling a job's `Handle` or a function of your own. -->
각 테스트의 애플리케이션에는 고유한 페이크가 있으므로 병렬로 실행되는 테스트끼리 페이크를 공유하는 일은 없습니다. 애플리케이션에는 페이크를 하나만 설정할 수 있으며, 동일한 테스트 클라이언트에 대해 `httpclienttest.New`를 두 번째로 호출하면 테스트가 실패합니다. 테스트에서 여러 API를 호출한다면 다음 예제처럼 하나의 페이크에 각 API에 대한 패턴을 지정하세요. 페이크는 작업의 `Handle`나 직접 작성한 함수를 호출하는 경우처럼 테스트 자체에서 `client.Context()`을 사용해 보내는 요청에도 응답합니다.

<!-- To fake specific URLs, pass URL patterns to `Respond`. A pattern may match anywhere in the URL, and `*` matches anything. Each request gets the answer of the first pattern that matches the request. `httpclienttest.Status`, `Text`, and `JSON` make a response, and `WithStatus`, `WithHeader`, and `WithBody` change the response: -->
특정 URL에 대한 응답을 가짜로 만들려면 `Respond`에 URL 패턴을 전달하세요. 패턴은 URL의 어느 위치에서나 일치할 수 있으며, `*`는 무엇이든 일치시킵니다. 각 요청은 해당 요청과 일치하는 첫 번째 패턴의 응답을 받습니다. `httpclienttest.Status`, `Text`, `JSON`는 응답을 만들고, `WithStatus`, `WithHeader`, `WithBody`는 응답을 변경합니다:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/users/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell", "name": "Taylor Otwell"})).
	Respond("api.stripe.com/*", httpclienttest.JSON(map[string]string{"error": "card_declined"}).WithStatus(402)).
	Respond("example.com/health", httpclienttest.Status(503)).
	Respond("*", httpclienttest.Text("Hello World"))
```

<!-- To test what happens when a host can't be reached, use `httpclienttest.FailedConnection()`. Requests that match its pattern fail with a `*httpclient.ConnectionError`: -->
호스트에 연결할 수 없을 때 어떤 일이 일어나는지 테스트하려면 `httpclienttest.FailedConnection()`를 사용하세요. 해당 패턴과 일치하는 요청은 `*httpclient.ConnectionError`로 실패합니다:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.FailedConnection())
```

<!-- Faked requests go through the client's hooks and retries as real requests do, but they don't wait between retries. A skipped wait still counts toward a [`TotalTimeout`](#retries), so a faked request makes as many attempts as a real request would. -->
가짜 요청은 실제 요청과 마찬가지로 클라이언트의 훅과 재시도를 거치지만, 재시도 사이에 대기하지는 않습니다. 생략된 대기 시간도 [`TotalTimeout`](#retries)에 포함되므로 가짜 요청은 실제 요청과 동일한 횟수만큼 시도합니다.

<!-- To test a `Retry-After` date, build the date from `date.Now(client.Context())`, because the client compares the date with your application's clock. [Freeze the time](testing.md#time-travel) with `FreezeSecond` first, since an HTTP date holds only whole seconds. For example, say your `/api/stock/{sku}` route asks a warehouse for stock with `Retry` and a `TotalTimeout` of a few seconds, and fails when the warehouse doesn't answer. This test checks that the route gives up after one attempt when the warehouse asks it to come back tomorrow: -->
`Retry-After` 날짜를 테스트하려면 `date.Now(client.Context())`을 기준으로 날짜를 만드세요. 클라이언트가 해당 날짜를 애플리케이션의 시계와 비교하기 때문입니다. HTTP 날짜는 정수 단위의 초만 포함하므로 먼저 `FreezeSecond`를 사용해 [Freeze the time](testing.md#time-travel). 예를 들어, `/api/stock/{sku}` 라우트가 `Retry`와 몇 초로 설정한 `TotalTimeout`를 사용해 창고에 재고를 요청하고, 창고가 응답하지 않으면 실패한다고 가정해 보겠습니다. 이 테스트는 창고가 내일 다시 요청하라고 할 때 라우트가 한 번 시도한 후 포기하는지 확인합니다:

```go
func TestStockGivesUpWhenTheWarehouseIsDownForADay(t *testing.T) {
	client := tests.New(t).FreezeSecond()
	warehouse := httpclienttest.New(client)
	tomorrow := date.Now(client.Context()).Add(24 * time.Hour).UTC().Format(http.TimeFormat)
	warehouse.Respond("warehouse.example.com/*", httpclienttest.Status(503).WithHeader("Retry-After", tomorrow))

	client.GetJSON("/api/stock/SKU-001").AssertStatus(500)

	warehouse.AssertSentCount(1)
}
```

<!--
> [!NOTE]
> The fake answers requests sent with Laravel's HTTP client. It doesn't fake libraries that make their own requests, such as an SDK with its own `http.Client`. To learn how to point such a library at a server your test starts with `httptest.NewServer`, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies).
-->
> [!NOTE]
> 페이크는 Laravel의 HTTP 클라이언트로 보낸 요청에 응답합니다. 자체 `http.Client`을 사용하는 SDK처럼 직접 요청을 보내는 라이브러리의 요청은 가짜로 처리하지 않습니다. 이러한 라이브러리가 테스트에서 `httptest.NewServer`로 시작한 서버를 향하도록 설정하는 방법은 테스트 가이드의 [replacing dependencies](testing.md#replacing-dependencies) 섹션을 참고하세요.

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- To test code that retries, you may want a URL to fail a few times and then succeed. `httpclienttest.NewSequence` gives each request the next answer in turn: -->
재시도하는 코드를 테스트할 때는 URL이 몇 번 실패한 후 성공하도록 하고 싶을 수 있습니다. `httpclienttest.NewSequence`는 각 요청에 차례대로 다음 응답을 제공합니다:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.NewSequence(
	httpclienttest.FailedConnection(),
	httpclienttest.Status(503),
	httpclienttest.JSON(map[string]string{"login": "taylorotwell"}),
))
```

<!-- Once a sequence runs out, its requests fail with `httpclient.ErrNotFaked`. To keep answering instead, give `WhenEmpty` the answer for every later request: -->
시퀀스가 소진되면 해당 요청은 `httpclient.ErrNotFaked` 오류로 실패합니다. 대신 계속 응답하려면 이후의 모든 요청에 사용할 응답을 `WhenEmpty`에 지정하세요:

```go
httpclienttest.NewSequence(httpclienttest.Text("Hello World")).WhenEmpty(httpclienttest.Status(404))
```

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- Sometimes the answer depends on the request, such as a status that depends on the token the request sends. Use `httpclienttest.AnswerFunc`, whose function receives the request and returns any answer: -->
요청이 보내는 토큰에 따라 상태가 달라지는 경우처럼, 응답이 요청에 따라 달라질 때가 있습니다. `httpclienttest.AnswerFunc`를 사용하세요. 이 함수는 요청을 받아 원하는 응답을 반환합니다:

```go
api := httpclienttest.New(client).Respond("api.example.com/*", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
	if req.HasHeader("Authorization", "Bearer secret") {
		return httpclienttest.Status(200)
	}

	return httpclienttest.Status(401)
}))
```

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- A fake answers `Stream` as it answers other requests, by sending the whole body at once. To fake a stream of server-sent events, give the response a body in the event stream format. For example, this test fakes OpenAI's reply for the [chat handler](#server-sent-events): -->
페이크는 다른 요청에 응답할 때와 마찬가지로 본문 전체를 한 번에 보내 `Stream`에 응답합니다. 서버 전송 이벤트 스트림을 모의하려면 응답 본문을 이벤트 스트림 형식으로 지정하세요. 예를 들어, 다음 테스트는 [chat handler](#server-sent-events)에 대한 OpenAI의 응답을 모의합니다:

```go
client := tests.New(t)
httpclienttest.New(client).Respond("api.openai.com/*", httpclienttest.Text(
	"data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n"+
		"data: {\"choices\":[{\"delta\":{\"content\":\"lo!\"}}]}\n\n"+
		"data: [DONE]\n\n",
).WithHeader("Content-Type", "text/event-stream"))

client.Get("/chat").AssertOK().AssertSee("Hello!")
```

<!-- To test a stream that stalls or breaks part way, send the request to a server your test starts, and allow it as a [stray request](#stray-requests). -->
중간에 멈추거나 끊어지는 스트림을 테스트하려면 테스트에서 시작한 서버로 요청을 보내고, 이를 [stray request](#stray-requests)로 허용하세요.

<a name="inspecting-requests"></a>
<!-- ### Inspecting requests -->
### Inspecting requests

<!-- The fake records every request your application sends, including each retry, so you may check what your application sent. `AssertSent` takes a function that receives each request, and passes when the function returns `true` for at least one request: -->
페이크는 각 재시도를 포함하여 애플리케이션이 보내는 모든 요청을 기록하므로, 애플리케이션이 무엇을 보냈는지 확인할 수 있습니다. `AssertSent`는 각 요청을 받는 함수를 인수로 받으며, 이 함수가 하나 이상의 요청에 대해 `true`를 반환하면 검증을 통과합니다:

```go
github.AssertSent(func(req *httpclienttest.Request) bool {
	return req.Method == http.MethodPost &&
		req.URL == "https://example.com/users" &&
		req.HasHeader("X-Tenant", "acme") &&
		req.Data()["name"] == "Taylor"
})

github.AssertNotSent(func(req *httpclienttest.Request) bool { return strings.Contains(req.URL, "/posts") })
github.AssertSentCount(5)
github.AssertNothingSent()
```

<!-- A request's `URL` is the full URL, including the base URL and the query string. `Data` returns a JSON object or a form's fields as a map. To decode the body into a type of your own, use `JSON`. To check an attached file, give `HasFile` the field and the file name, or read the request's `Files`: -->
요청의 `URL`는 기본 URL과 쿼리 문자열을 포함한 전체 URL입니다. `Data`는 JSON 객체나 폼 필드를 맵으로 반환합니다. 본문을 직접 정의한 타입으로 디코딩하려면 `JSON`를 사용하세요. 첨부 파일을 확인하려면 `HasFile`에 필드와 파일 이름을 지정하거나 요청의 `Files`를 읽으세요:

```go
github.AssertSent(func(req *httpclienttest.Request) bool { return req.HasFile("report", "q3.pdf") })
```

<!-- For other checks, `Sent()` returns every request. `Recorded()` pairs each request with its fake response, which is nil for a request that got no response: -->
그 밖의 검증을 위해 `Sent()`는 모든 요청을 반환합니다. `Recorded()`는 각 요청을 해당 모의 응답과 짝지으며, 응답을 받지 못한 요청의 모의 응답은 nil입니다:

```go
recorded := github.Recorded()
if recorded[0].Response.Status != 500 {
	t.Errorf("the first request got %d", recorded[0].Response.Status)
}
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- A request that no pattern matches gets an empty `200`. To make sure your test fakes every request it expects, call `PreventStrayRequests`. A request that no pattern matches then fails with `httpclient.ErrNotFaked`, and the error names the request's method and URL: -->
어떤 패턴과도 일치하지 않는 요청은 빈 `200`를 받습니다. 테스트가 예상하는 모든 요청을 모의하도록 하려면 `PreventStrayRequests`를 호출하세요. 그러면 어떤 패턴과도 일치하지 않는 요청은 `httpclient.ErrNotFaked` 오류로 실패하며, 오류에 해당 요청의 메서드와 URL이 명시됩니다:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	PreventStrayRequests()
```

<!-- To let some requests through to the network, such as requests to a server your test starts, allow their URL patterns: -->
테스트에서 시작한 서버로 보내는 요청처럼 일부 요청이 네트워크로 전달되도록 하려면 해당 URL 패턴을 허용하세요:

```go
server := httptest.NewServer(handler)
t.Cleanup(server.Close)

github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	AllowStrayRequests(server.URL + "/*")
```
