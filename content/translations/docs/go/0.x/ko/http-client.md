<!-- # HTTP Client -->
# HTTP Client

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
    - [Transport options](#transport-options)
    - [Dedicated clients](#dedicated-clients)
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
대부분의 애플리케이션은 다른 서비스의 API를 호출합니다. 예를 들어 사용자의 GitHub 프로필을 가져오거나, 결제 프로바이더로 카드를 결제하거나, 고객의 웹훅에 데이터를 전송할 수 있습니다. Laravel의 HTTP 클라이언트는 모든 요청에 타임아웃을 적용하고, 지정하면 요청을 재시도하며, 실패를 `web.Fail`로 반환할 수 있는 오류로 바꿉니다. 테스트에서는 모든 응답을 페이크로 대체하여 테스트 모음이 네트워크에 전혀 접근하지 않게 할 수 있습니다.

<!-- The client lives in the `httpclient` package and is built on `net/http`. -->
클라이언트는 `httpclient` 패키지에 있으며 `net/http`를 기반으로 합니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, call `Get`, `Post`, `Put`, `Patch`, `Delete`, or `Head` with a context and the URL. For example, this handler fetches a GitHub profile: -->
요청을 보내려면 컨텍스트와 URL을 전달하여 `Get`, `Post`, `Put`, `Patch`, `Delete`, `Head`를 호출하세요. 예를 들어 다음 핸들러는 GitHub 프로필을 가져옵니다:

```go
package profiles

import (
	"go.laravel.com/httpclient"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Get(r, "https://api.github.com/users/taylorotwell")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- Sending a request reads the whole response body. You get the response back whatever its status, so a `404` or a `500` isn't an error. The error is non-nil only when the request couldn't be sent or never got a response. To treat a failed status as an error, check out the section on [error handling](#error-handling). For any other HTTP method, use `Send(ctx, method, url)`. -->
요청을 보내면 응답 본문 전체를 읽습니다. 상태에 관계없이 응답을 받으므로 `404`나 `500`은 오류가 아닙니다. 요청을 보내지 못했거나 응답을 전혀 받지 못했을 때만 오류가 nil이 아닙니다. 실패 상태를 오류로 처리하려면 [error handling](#error-handling) 절을 참고하세요. 그 외의 HTTP 메서드에는 `Send(ctx, method, url)`을 사용하세요.

<!-- You may send requests from handlers, console commands, queued jobs, and listeners. The context carries your application's client, so your [settings](#configuring-the-client) and your tests' [fakes](#testing) apply to every request. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. When you run work in goroutines of your own, use [`task.Run`](tasks.md#running-work-concurrently) and send each request with the `ctx` it gives you. -->
핸들러, 콘솔 명령어, 큐에 들어간 잡, 리스너에서 요청을 보낼 수 있습니다. 컨텍스트가 애플리케이션의 클라이언트를 전달하므로 [settings](#configuring-the-client)와 테스트의 [fakes](#testing)가 모든 요청에 적용됩니다. 핸들러는 `r`을 전달하고 잡, 리스너, 명령어는 받은 `ctx`를 전달합니다. 직접 만든 고루틴에서 작업을 실행할 때는 [`task.Run`](tasks.md#running-work-concurrently)을 사용하고 이 함수가 제공한 `ctx`로 각 요청을 보내세요.

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A `*httpclient.Response` holds the response's `Status`, `Header`, `Body`, and final `URL` as fields. It also has these methods for inspecting the response: -->
`*httpclient.Response`는 응답의 `Status`, `Header`, `Body`, 최종 `URL`을 필드로 보관합니다. 응답을 살펴보는 다음 메서드도 제공합니다:

<!--
| Method | Returns |
| --- | --- |
| `Successful()` | Whether the status is 2xx |
| `Redirect()` | Whether the status is 3xx |
| `Failed()` | Whether the status is 4xx or 5xx |
| `ClientError()`, `ServerError()` | Whether the status is 4xx, or 5xx |
| `Text()` | The body as a string |
| `JSON[T]()` | The decoded value, or an error when the body isn't JSON that fits `T` |
| `EnsureSuccessful()` | A `*StatusError` when the status isn't 2xx |
-->
| 메서드 | 반환값 |
| --- | --- |
| `Successful()` | 상태 코드가 2xx인지 여부 |
| `Redirect()` | 상태 코드가 3xx인지 여부 |
| `Failed()` | 상태 코드가 4xx 또는 5xx인지 여부 |
| `ClientError()`, `ServerError()` | 상태 코드가 4xx 또는 5xx인지 여부 |
| `Text()` | 문자열로 된 본문 |
| `JSON[T]()` | 디코딩된 값, 또는 본문이 `T`에 맞는 JSON이 아닌 경우 오류 |
| `EnsureSuccessful()` | 상태 코드가 2xx가 아닐 때 `*StatusError` |

<!-- To read a JSON body, decode it into a struct of your own. Give the struct's fields `json` tags, because Laravel decodes JSON with `encoding/json/v2`, which matches names exactly. When you only need a field or two, you may decode into a `map[string]any` instead: -->
JSON 본문을 읽으려면 자체 구조체로 디코딩하세요. Laravel은 이름이 정확히 일치해야 하는 `encoding/json/v2`로 JSON을 디코딩하므로, 구조체 필드에 `json` 태그를 지정하세요. 필드 한두 개만 필요하다면 대신 `map[string]any`로 디코딩할 수 있습니다:

```go
type GitHubUser struct {
	Login string `json:"login"`
	Name  string `json:"name"`
}

user, err := res.JSON[GitHubUser]()
if err != nil {
	return web.Fail(err)
}

raw, err := res.JSON[map[string]any]()
if err != nil {
	return web.Fail(err)
}

name := raw["name"]
```

<!-- When you expect a 2xx JSON response and don't need to inspect headers or status codes yourself, call `GetJSON`, `PostJSON`, `PutJSON`, `PatchJSON`, or `DeleteJSON`. Each method fails with a `*StatusError` on a non-2xx status and decodes the body into the target type: -->
2xx JSON 응답을 기대하며 헤더나 상태 코드를 직접 확인할 필요가 없다면 `GetJSON`, `PostJSON`, `PutJSON`, `PatchJSON`, `DeleteJSON`을 호출하세요. 각 메서드는 2xx가 아닌 상태에서 `*StatusError`로 실패하며, 본문을 대상 타입으로 디코딩합니다:

```go
user, err := httpclient.Token(token).
	GetJSON[GitHubUser](r, "https://api.github.com/user")
```

<a name="request-data"></a>
<!-- ### Request data -->
### Request data

<!-- Most APIs take JSON. To send a JSON body, use `JSON`, which takes any value that `encoding/json/v2` can encode: -->
대부분의 API는 JSON을 받습니다. JSON 본문을 보내려면 `encoding/json/v2`가 인코딩할 수 있는 모든 값을 받는 `JSON`을 사용하세요:

```go
res, err := httpclient.JSON(map[string]string{"name": "Steve", "role": "Network Administrator"}).
	Post(r, "https://example.com/users")
```

<!-- To add query parameters, chain `QueryParam` for individual parameters, or pass `Query` a `url.Values`. Each call adds its parameters after any parameters already in the URL: -->
쿼리 파라미터를 추가하려면 개별 파라미터에 대해 `QueryParam`을 연결하거나, `Query`에 `url.Values`를 전달하세요. 각 호출은 URL에 이미 있는 파라미터 뒤에 파라미터를 추가합니다:

```go
res, err := httpclient.QueryParam("name", "Taylor").
	QueryParam("page", "2").
	Get(r, "https://example.com/users")
```

<!-- To send a form instead of JSON, use `Form`. For a raw body of any content type, use `Body`. To send a file from disk without reading the whole file into memory, use `BodyFile`, which resolves a relative path against your application's base path: -->
JSON 대신 폼을 보내려면 `Form`을 사용하세요. 임의의 콘텐츠 타입으로 원시 본문을 보내려면 `Body`를 사용하세요. 파일 전체를 메모리에 읽지 않고 디스크에서 보내려면 `BodyFile`을 사용하세요. 이 메서드는 상대 경로를 애플리케이션의 기본 경로를 기준으로 해석합니다:

```go
res, err := httpclient.Form(url.Values{"name": {"Sara"}, "role": {"Privacy Consultant"}}).
	Post(r, "https://example.com/users")

res, err = httpclient.Body([]byte("Remember the milk."), "text/plain").
	Put(r, "https://example.com/notes/1")

res, err = httpclient.BodyFile("storage/app/backup.zip", "application/zip").
	Put(r, "https://example.com/backups/latest")
```

<a name="attaching-files"></a>
<!-- ### Attaching files -->
### Attaching files

<!-- Some APIs take files, like a report to store or an image to process. To upload files as a multipart form, give `Attach` the form field's name and an `httpclient.Attachment`. The client sends any `Form` fields alongside the files: -->
일부 API는 저장할 보고서나 처리할 이미지 같은 파일을 받습니다. 파일을 멀티파트 폼으로 업로드하려면 `Attach`에 폼 필드 이름과 `httpclient.Attachment`을 전달하세요. 클라이언트는 `Form` 필드도 파일과 함께 전송합니다:

```go
res, err := httpclient.Attach("report", httpclient.AttachFile("storage/app/reports/q3.pdf")).
	Form(url.Values{"quarter": {"Q3"}}).
	Post(r, "https://example.com/reports")
```

<!-- `httpclient.AttachFile` streams a file from disk, and resolves a relative path against your application's base path. `httpclient.AttachData(data, "avatar.png")` sends bytes you already have in memory under the file name you give. The client guesses each file's content type from its name. To send a different name or content type, use `As` and `WithMime`: -->
`httpclient.AttachFile`은 디스크의 파일을 스트리밍하며, 상대 경로를 애플리케이션의 기본 경로를 기준으로 해석합니다. `httpclient.AttachData(data, "avatar.png")`는 이미 메모리에 있는 바이트를 지정한 파일 이름으로 보냅니다. 클라이언트는 각 파일의 이름으로 콘텐츠 타입을 추론합니다. 다른 이름이나 콘텐츠 타입으로 보내려면 `As`와 `WithMime`을 사용하세요:

```go
httpclient.AttachFile("storage/app/exports/1234.tmp").As("export.csv").WithMime("text/csv")
```

<!-- To forward a file that a user uploaded, attach the upload's `Attachment()`. The attachment keeps the file name the user gave and the content type that the file's bytes show. For example, this handler passes an uploaded photo on to a storage service: -->
사용자가 업로드한 파일을 전달하려면 업로드의 `Attachment()`를 첨부하세요. 이 첨부 파일은 사용자가 지정한 파일 이름과 파일 바이트에서 확인한 콘텐츠 타입을 유지합니다. 예를 들어 다음 핸들러는 업로드된 사진을 스토리지 서비스로 전달합니다:

```go
type PhotoForm struct {
	Photo *web.Upload `json:"photo"`
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[PhotoForm]()
	if err != nil {
		return web.Fail(err)
	}

	_, err := httpclient.EnsureSuccessful().
		Attach("photo", form.Photo.Attachment()).
		Post(r, "https://storage.example.com/photos")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Forward uploaded files inside the handler itself rather than in a queued job or `r.Background`, because Laravel [deletes uploads](requests.md#keeping-uploaded-files) once the response has been sent. -->
Laravel은 응답 전송이 끝나면 [deletes uploads](requests.md#keeping-uploaded-files)를 수행하므로, 업로드 파일은 큐에 들어간 잡이나 `r.Background`가 아닌 핸들러 자체에서 전달하세요.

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
응답으로 기대하는 콘텐츠 타입을 지정하려면 `Accept`를 사용하고, JSON이라면 `AcceptJSON`을 사용하세요:

```go
res, err := httpclient.AcceptJSON().Get(r, "https://example.com/users")

res, err = httpclient.Accept("text/csv").Get(r, "https://example.com/reports/monthly")
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- Most APIs ask for a key or a token with each request. To send a bearer token in the `Authorization` header (`Authorization: Bearer <token>`), use `Token`: -->
대부분의 API는 요청마다 키나 토큰을 요구합니다. `Authorization` 헤더(`Authorization: Bearer <token>`)로 베어러 토큰을 보내려면 `Token`을 사용하세요:

```go
res, err := httpclient.Token("your-token").Get(r, "https://api.github.com/user")
```

<!-- If an API uses HTTP basic authentication instead, pass the username and password to `BasicAuth`: -->
API가 HTTP 기본 인증을 사용한다면 사용자 이름과 비밀번호를 `BasicAuth`에 전달하세요:

```go
res, err := httpclient.BasicAuth("taylor@laravel.com", "secret").Get(r, "https://example.com/user")
```

<!-- For an API that expects a key in a header of its own, send the header with `Header`: -->
자체 헤더로 키를 받는 API라면 `Header`로 해당 헤더를 보내세요:

```go
res, err := httpclient.Header("X-Api-Key", "your-api-key").Get(r, "https://api.example.com/events")
```

<!-- Some services put a secret directly in the URL path, such as Discord or Slack incoming webhooks. Call `RedactURL` so traces, debug logs, and error messages keep only the URL's scheme and host (such as `https://discord.com`) instead of recording the path: -->
Discord 또는 Slack 수신 웹훅처럼 일부 서비스는 URL 경로에 비밀값을 직접 넣습니다. 트레이스, 디버그 로그, 오류 메시지에 경로를 기록하는 대신 URL의 스킴과 호스트(예: `https://discord.com`)만 남기려면 `RedactURL`를 호출합니다:

```go
_, err := httpclient.RedactURL().JSON(message).EnsureSuccessful().Post(r, webhookURL)
```

<!-- In production applications, keep keys and tokens out of your source code. Read each one from [a setting of your own](configuration.md#your-own-settings) in `services.New`, and store it on your application's services: -->
운영 애플리케이션에서는 키와 토큰을 소스 코드에 넣지 마세요. 각각을 `services.New`의 [a setting of your own](configuration.md#your-own-settings)에서 읽어 애플리케이션의 서비스에 저장합니다:

```go
// services/services.go
type Services struct {
	GitHubToken string
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{GitHubToken: env.String("GITHUB_TOKEN", "")}
}
```

<!-- A handler then reads the token with [`services.From(r)`](handlers.md#handlers-with-dependencies): -->
그런 다음 핸들러는 [`services.From(r)`](handlers.md#handlers-with-dependencies)로 토큰을 읽습니다:

```go
package profiles

import (
	"go.laravel.com/httpclient"
	"go.laravel.com/web"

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

<a name="base-urls-and-reusable-clients"></a>
<!-- ### Base URLs and reusable clients -->
### Base URLs and reusable clients

<!-- When you call the same API from several places, configure the client once. Each option returns a new client and leaves the client you called it on unchanged, so a configured client is a template that every request to the API starts from. A client is safe to share between goroutines, so you may build it once in your [services](services.md) with its base URL, token, and error handling: -->
여러 곳에서 같은 API를 호출한다면 클라이언트를 한 번 설정하세요. 각 옵션은 새 클라이언트를 반환하고 호출 대상 클라이언트는 변경하지 않습니다. 따라서 설정된 클라이언트는 해당 API에 대한 모든 요청의 출발점이 되는 템플릿입니다. 클라이언트는 고루틴 간에 안전하게 공유할 수 있으므로, [services](services.md)에서 기본 URL, 토큰, 오류 처리를 설정하여 한 번만 만들 수 있습니다:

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

<!-- Start the template from a function of the `httpclient` package, as `BaseURL` is here, rather than from `httpclient.New`. The template's requests then go through your application's client in the context you send them with, so your [tests](#testing) can still fake them. -->
템플릿은 `httpclient.New` 대신 이 예제의 `BaseURL`처럼 `httpclient` 패키지의 함수에서 시작하세요. 그러면 템플릿의 요청이 전송에 사용한 컨텍스트 안의 애플리케이션 클라이언트를 거치므로, [tests](#testing)에서 여전히 페이크로 대체할 수 있습니다.

<!-- In a handler, send requests from the template with relative URLs, which the client resolves against the base URL: -->
핸들러에서 템플릿을 사용해 상대 URL로 요청을 보내면, 클라이언트가 기본 URL을 기준으로 이를 해석합니다:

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

<!-- Don't build a URL from user input with `fmt.Sprintf`, because a value like `../admin` changes the path you request. Instead, write `{name}` placeholders in the URL, and give `URLParameters` each placeholder's name followed by its value. The client encodes each value as a single path segment: -->
`fmt.Sprintf`으로 사용자 입력에서 URL을 만들지 마세요. `../admin` 같은 값이 요청 경로를 바꾸기 때문입니다. 대신 URL에 `{name}` 플레이스홀더를 작성하고, `URLParameters`에 각 플레이스홀더의 이름과 그 값을 차례로 전달하세요. 클라이언트는 각 값을 하나의 경로 세그먼트로 인코딩합니다:

```go
res, err := httpclient.URLParameters("owner", "laravel", "repo", "framework").
	Get(r, "https://api.github.com/repos/{owner}/{repo}")
```

<!-- To insert a value without encoding it (like a whole base URL), write `{+name}`. For example, `{+api}/users` with `"api", "https://api.example.com/v2"` requests `https://api.example.com/v2/users`. -->
인코딩하지 않고 값(예: 기본 URL 전체)을 삽입하려면 `{+name}`을 작성하세요. 예를 들어 `{+api}/users`에 `"api", "https://api.example.com/v2"`을 사용하면 `https://api.example.com/v2/users`을 요청합니다.

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- A slow service shouldn't keep your users waiting forever. By default, a request waits up to 30 seconds for its whole response, and up to 10 seconds to connect. To change the limit for one request, use `Timeout`: -->
서비스가 느려도 사용자를 끝없이 기다리게 해서는 안 됩니다. 기본적으로 요청은 전체 응답을 최대 30초, 연결을 최대 10초 기다립니다. 한 요청의 제한을 바꾸려면 `Timeout`을 사용하세요:

```go
res, err := httpclient.Timeout(3*time.Second).Get(r, "https://example.com")
```

<!-- A request that times out returns a `*httpclient.ConnectionError`, whose `Timeout()` method returns `true`. To change how long the request waits to connect, use `ConnectTimeout`. The request also stops when its context ends, for example when the visitor leaves the page. To change the defaults for every request, [configure the client](#configuring-the-client). -->
시간이 초과된 요청은 `*httpclient.ConnectionError`을 반환하며, 이 값의 `Timeout()` 메서드는 `true`을 반환합니다. 요청이 연결을 기다리는 시간을 변경하려면 `ConnectTimeout`을 사용하세요. 방문자가 페이지를 떠나는 경우처럼 요청의 컨텍스트가 종료될 때도 요청이 중단됩니다. 모든 요청의 기본값을 변경하려면 [configure the client](#configuring-the-client).

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- Services sometimes fail for a moment (during a deploy or under heavy load, for example), and the same request succeeds a second later. To try a request again when it can't connect, or when it gets a status outside 2xx, use `Retry`. Give `Retry` the number of attempts to make and how long to wait between them. If you give several waits, the client uses each in turn and then repeats the last one: -->
서비스는 때때로 잠깐 실패하지만(예: 배포 중이거나 부하가 심할 때), 1초 후에는 같은 요청이 성공하기도 합니다. 연결할 수 없거나 2xx 범위를 벗어난 상태를 받았을 때 요청을 다시 시도하려면 `Retry`을 사용하세요. `Retry`에 시도 횟수와 시도 사이의 대기 시간을 전달하세요. 대기 시간을 여러 개 전달하면 클라이언트는 각 시간을 순서대로 사용한 다음 마지막 시간을 반복해서 사용합니다:

```go
res, err := httpclient.JSON(map[string]string{"event": "order.shipped"}).
	Retry(3, 100*time.Millisecond).
	Post(r, "https://example.com/webhooks")

res, err = httpclient.Retry(
	5,
	100*time.Millisecond,
	200*time.Millisecond,
	400*time.Millisecond,
	800*time.Millisecond,
).Get(r, "https://example.com")
```

<!-- When every attempt fails, the request returns the last attempt's error. -->
모든 시도가 실패하면 요청은 마지막 시도의 오류를 반환합니다.

<!-- A rate-limited or overloaded service often says when to come back. When a `429` or `503` response has a `Retry-After` header, in seconds or as a date, the client waits at least that long before the next attempt, as long as the wait fits within the request's [timeout](#timeouts) or `TotalTimeout`. Otherwise, the client stops retrying and returns the response's error, so you may handle it or try again later. -->
요청 횟수가 제한되거나 과부하 상태인 서비스는 재시도할 시점을 알려 주는 경우가 많습니다. `429` 또는 `503` 응답의 `Retry-After` 헤더에 초 단위 시간이나 날짜가 있으면, 클라이언트는 다음 시도 전 최소한 그 시간만큼 기다립니다. 단, 대기 시간이 요청의 [timeout](#timeouts) 또는 `TotalTimeout` 안에 들어가야 합니다. 그렇지 않으면 재시도를 중단하고 응답의 오류를 반환하므로 직접 처리하거나 나중에 다시 시도할 수 있습니다.

<!-- Each attempt gets its own [timeout](#timeouts), so several retries can keep a page waiting far longer than you'd like. To limit the attempts and the waits between them together, use `TotalTimeout`: -->
각 시도에 별도의 [timeout](#timeouts)이 적용되므로 여러 번 재시도하면 페이지의 대기 시간이 예상보다 훨씬 길어질 수 있습니다. 시도와 시도 사이의 대기 시간을 합쳐 제한하려면 `TotalTimeout`을 사용하세요:

```go
res, err := httpclient.Timeout(2*time.Second).
	Retry(5, 200*time.Millisecond, 400*time.Millisecond, 800*time.Millisecond).
	TotalTimeout(5*time.Second).
	Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- With a `TotalTimeout` of 5 seconds, the client honors a `Retry-After` of 3 seconds when 3 seconds are left, even though each attempt may take only 2. A `Retry-After` of 24 hours returns the error at once. -->
`TotalTimeout`이 5초이고 3초가 남았다면, 각 시도에 허용된 시간이 2초뿐이어도 클라이언트는 3초의 `Retry-After`를 따릅니다. `Retry-After`가 24시간이면 즉시 오류를 반환합니다.

<!-- To retry only some failures, use `RetryWhen`. Its function receives the failed attempt's error and the attempt's number, counting from 1. For example, this request retries only when it can't connect: -->
특정 실패에만 재시도하려면 `RetryWhen`을 사용하세요. 이 함수는 실패한 시도의 오류와 1부터 시작하는 시도 번호를 받습니다. 예를 들어 다음 요청은 연결할 수 없을 때만 다시 시도합니다:

```go
res, err := httpclient.Retry(3, 100*time.Millisecond).
	RetryWhen(func(err error, attempt int) bool {
		_, unreachable := errors.AsType[*httpclient.ConnectionError](err)

		return unreachable
	}).
	Get(r, "https://example.com")
```

<!--
> [!WARNING]
> A retry sends the same request again. Retry only requests that are safe to repeat, such as a read or a payment with an idempotency key.
-->
> [!WARNING]
> 재시도는 같은 요청을 다시 전송합니다. 읽기 요청이나 멱등성 키가 있는 결제 요청처럼 반복해도 안전한 요청만 재시도하세요.

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- A 4xx or 5xx response isn't an error by itself. Usually, though, your code can't go on without a successful response. To treat a failed status as an error, call `EnsureSuccessful` on the client. Sending then returns a `*httpclient.StatusError` for any status outside 2xx: -->
4xx나 5xx 응답 자체는 오류가 아닙니다. 하지만 보통 성공 응답 없이는 코드를 계속 실행할 수 없습니다. 실패 상태를 오류로 처리하려면 클라이언트에서 `EnsureSuccessful`을 호출하세요. 그러면 요청 전송 시 2xx 이외의 모든 상태에 대해 `*httpclient.StatusError`를 반환합니다:

```go
res, err := httpclient.EnsureSuccessful().Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- You may also call `res.EnsureSuccessful()` on a response you've already inspected. The client returns these errors: -->
이미 확인한 응답에서 `res.EnsureSuccessful()`을 호출할 수도 있습니다. 클라이언트는 다음 오류를 반환합니다:

<!--
| Error | When |
| --- | --- |
| `*httpclient.ConnectionError` | No response arrived, because the host couldn't be reached, TLS failed, or the request timed out |
| `*httpclient.StatusError` | The status was outside 2xx, with `EnsureSuccessful` or `Retry`. Its `Response` field holds the response |
| `*httpclient.DecodeError` | `JSON` couldn't decode the body into the value you gave it |
| Any other error | The request couldn't be sent (for example, an invalid URL or header) |
-->
| 오류 | 발생 조건 |
| --- | --- |
| `*httpclient.ConnectionError` | 호스트에 연결할 수 없거나, TLS가 실패하거나, 요청 시간이 초과되어 응답이 도착하지 않은 경우 |
| `*httpclient.StatusError` | 상태 코드가 2xx 범위를 벗어났으며, `EnsureSuccessful` 또는 `Retry`인 경우. `Response` 필드에 응답이 저장됨 |
| `*httpclient.DecodeError` | `JSON`이 본문을 전달한 값으로 디코딩하지 못한 경우 |
| 그 밖의 모든 오류 | 요청을 전송할 수 없는 경우(예: 잘못된 URL 또는 헤더) |

<!-- To handle particular failures, like a timeout or a missing user, match the error with `errors.As`: -->
시간 초과나 사용자 없음과 같은 특정 실패를 처리하려면 `errors.As`로 오류가 일치하는지 확인하세요:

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
핸들러가 `web.Fail(err)`를 반환하면 Laravel은 오류를 [reports](errors.md)하고 `500`으로 응답합니다. 보고 내용에는 URL과 응답 본문의 시작 부분이 표시됩니다:

```text
httpclient: the request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Sometimes you need several responses that don't depend on each other, like a repository and its latest release. Sending the requests one after another makes your user wait for each in turn. Instead, pass a function for each request to [`task.Run`](tasks.md#running-work-concurrently), which runs the functions at once and returns when they've all returned. Each function sends its request with the `ctx` it receives: -->
저장소와 해당 저장소의 최신 릴리스처럼 서로 의존하지 않는 여러 응답이 필요할 때가 있습니다. 요청을 하나씩 순서대로 보내면 사용자는 각 요청이 끝날 때까지 차례로 기다려야 합니다. 대신 각 요청에 대한 함수를 [`task.Run`](tasks.md#running-work-concurrently)에 전달하세요. 이 함수는 전달받은 함수들을 동시에 실행하고 모든 함수가 반환되면 반환합니다. 각 함수는 전달받은 `ctx`로 요청을 보냅니다:

```go
package releases

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	var repo, release *httpclient.Response
	err := task.Run(r,
		func(ctx context.Context) (err error) {
			repo, err = httpclient.EnsureSuccessful().
				Get(ctx, "https://api.github.com/repos/laravel/framework")
			return err
		},
		func(ctx context.Context) (err error) {
			release, err = httpclient.EnsureSuccessful().
				Get(ctx, "https://api.github.com/repos/laravel/framework/releases/latest")
			return err
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<!-- When one request fails, `task.Run` ends the other function's context, so a request that's still waiting stops early, and `task.Run` returns the failed request's error. -->
요청 하나가 실패하면 `task.Run`은 다른 함수의 컨텍스트를 종료합니다. 따라서 아직 대기 중인 요청은 일찍 중단되고 `task.Run`은 실패한 요청의 오류를 반환합니다.

<!-- When you send many requests, you may want to limit how many run at once, so you don't flood the API. [`task.Map`](tasks.md#limiting-how-many-run-at-once) calls a function for each item, with at most the number you give it running at the same time, and returns the results in the order of the items: -->
많은 요청을 보낼 때는 API에 과부하를 주지 않도록 동시 실행 수를 제한하고 싶을 수 있습니다. [`task.Map`](tasks.md#limiting-how-many-run-at-once)은 각 항목에 대해 함수를 호출하되 동시에 실행하는 수를 지정한 최대 개수로 제한하며, 항목 순서대로 결과를 반환합니다:

```go
orgs := []string{"laravel", "golang", "kubernetes"}
responses, err := task.Map(
	r,
	orgs,
	5,
	func(ctx context.Context, org string) (*httpclient.Response, error) {
		return httpclient.URLParameters("org", org).Get(ctx, "https://api.github.com/orgs/{org}")
	},
)
if err != nil {
	return web.Fail(err)
}
```

<a name="streaming-responses"></a>
<!-- ## Streaming responses -->
## Streaming responses

<!-- Sending a request reads the whole body into memory. For a large download, or an API that answers in pieces (like an AI model streaming its reply), use `Stream` instead. `Stream` takes the HTTP method as well as the URL, and returns the standard `*http.Response` as soon as the headers arrive, so you read the body as it comes in. Close the body once you're done. -->
요청을 보내면 본문 전체를 메모리로 읽어 들입니다. 대용량 다운로드나 응답을 나누어 보내는 API(예: 답변을 스트리밍하는 AI 모델)에는 대신 `Stream`을 사용하세요. `Stream`은 URL과 함께 HTTP 메서드를 받고, 헤더가 도착하는 즉시 표준 `*http.Response`를 반환하므로 본문이 도착하는 대로 읽을 수 있습니다. 작업을 마치면 본문을 닫으세요.

<!-- For example, this handler writes a large export to your [`local` disk](filesystem.md#streaming-large-files) without holding the whole export in memory: -->
예를 들어, 이 핸들러는 내보내기 데이터 전체를 메모리에 보관하지 않고 대용량 내보내기 데이터를 [`local` disk](filesystem.md#streaming-large-files)에 씁니다:

```go
res, err := httpclient.EnsureSuccessful().
	Stream(r, http.MethodGet, "https://example.com/exports/orders.csv")
if err != nil {
	return web.Fail(err)
}
defer res.Body.Close()

if err := storage.Use("local").WriteStream(r, "exports/orders.csv", res.Body); err != nil {
	return web.Fail(err)
}
```

<!-- When you stream, the [timeout](#timeouts) limits each wait for more of the body rather than the whole body, so a long stream that keeps sending never times out. If a stream stops sending, its next read fails with a `*httpclient.ConnectionError`. -->
스트리밍할 때 [timeout](#timeouts)은 본문 전체가 아니라 다음 본문 데이터를 기다리는 각 대기 시간에 적용됩니다. 따라서 계속 데이터를 보내는 긴 스트림은 시간이 초과되지 않습니다. 스트림이 전송을 멈추면 다음 읽기에서 `*httpclient.ConnectionError`로 실패합니다.

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI and realtime APIs stream their replies as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), so a chat page can show each word as the model writes it. `httpclient.Events` reads the events from a body and gives you each event once it's complete. Each event holds its `Data`, and its `JSON` method decodes the data. -->
많은 AI 및 실시간 API는 [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)로 응답을 스트리밍하므로, 채팅 페이지에서 모델이 작성하는 단어를 바로 표시할 수 있습니다. `httpclient.Events`는 본문에서 이벤트를 읽고 각 이벤트가 완성되면 제공합니다. 각 이벤트에는 `Data`가 있으며 `JSON` 메서드로 데이터를 디코딩합니다.

<!-- For example, this handler asks OpenAI for a haiku and passes each piece of the reply on to the browser as an [event stream](responses.md#event-streams) of its own. The handler returns before the events are sent, so the function it gives `web.StreamEvents` closes OpenAI's body once the reply is done: -->
예를 들어 다음 핸들러는 OpenAI에 하이쿠를 요청하고 응답의 각 부분을 자체 [event stream](responses.md#event-streams)으로 브라우저에 전달합니다. 핸들러는 이벤트를 보내기 전에 반환하므로, `web.StreamEvents`에 전달한 함수가 응답을 모두 처리한 후 OpenAI의 본문을 닫습니다:

```go
package chat

import (
	"net/http"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"

	"app/services"
)

type completionChunk struct {
	Choices []struct {
		Delta struct {
			Content string `json:"content"`
		} `json:"delta"`
	} `json:"choices"`
}

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).OpenAIKey).
		JSON(map[string]any{
			"model":    "gpt-6.2-sol",
			"stream":   true,
			"messages": []map[string]string{{"role": "user", "content": "Write a haiku about Go."}},
		}).
		EnsureSuccessful().
		Stream(r, http.MethodPost, "https://api.openai.com/v1/chat/completions")
	if err != nil {
		return web.Fail(err)
	}

	return web.StreamEvents(func(send func(web.Event) error) error {
		defer res.Body.Close()

		for event, err := range httpclient.Events(res.Body) {
			if err != nil {
				return err
			}
			if event.Data == "[DONE]" {
				return nil
			}

			chunk, err := event.JSON[completionChunk]()
			if err != nil || len(chunk.Choices) == 0 {
				continue
			}

			if err := send(web.Event{Data: chunk.Choices[0].Delta.Content}); err != nil {
				return err
			}
		}

		return nil
	})
}
```

<a name="configuring-the-client"></a>
<!-- ## Configuring the client -->
## Configuring the client

<!-- Every request your application sends, whether it starts from `httpclient.Get` or from a template in your services, goes through your application's client. Sharing one client lets requests across your application reuse their connections, default timeouts, and hooks. The client starts from these defaults, which are fine for most applications: -->
`httpclient.Get`에서 시작하든 서비스의 템플릿에서 시작하든, 애플리케이션이 보내는 모든 요청은 애플리케이션의 클라이언트를 거칩니다. 하나의 클라이언트를 공유하면 애플리케이션 전반의 요청이 커넥션, 기본 타임아웃, 훅을 재사용할 수 있습니다. 클라이언트는 대부분의 애플리케이션에 적합한 다음 기본값으로 시작합니다:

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
| 연결 시간 초과 | 10초 |
| 리디렉션 | 최대 10 |
| `User-Agent` | `Laravel-Go/` 및 프레임워크 버전 |

<!-- To change these settings for every request, set `HTTP` in the `laravel.Options` in `bootstrap/app.go`. Your function receives Laravel's client and returns the client your application uses: -->
모든 요청에 대해 이 설정을 바꾸려면 `bootstrap/app.go`의 `laravel.Options`에서 `HTTP`를 설정하세요. 이 함수는 Laravel의 클라이언트를 받고 애플리케이션이 사용할 클라이언트를 반환합니다:

```go
HTTP: func(client *httpclient.Client) *httpclient.Client {
	return client.
		Timeout(10 * time.Second).
		ConnectTimeout(5 * time.Second).
		UserAgent("Acme/1.0").
		BeforeSending(func(req *http.Request) error {
			req.Header.Set("X-Tenant", "acme")

			return nil
		}).
		AfterResponse(func(res *httpclient.Response) {
			slog.Debug("API response", "status", res.Status)
		})
},
```

<!-- Build the client you return from the client you receive, not from `httpclient.New`, so your tests can still fake its requests. -->
테스트에서 여전히 요청을 페이크로 대체할 수 있도록, 반환할 클라이언트는 `httpclient.New`가 아닌 받은 클라이언트에서 만드세요.

<!-- Hooks let you inspect or change every request and response that passes through a client. `BeforeSending` hooks run in the order you added them, before each attempt is sent, and a hook that returns an error fails the request. `AfterResponse` hooks see every response that comes back, including the response to each retried attempt and faked responses in tests. If a hook signs the body, read the body with `req.GetBody`, so the request still has its body to send. -->
훅을 사용하면 클라이언트를 통과하는 모든 요청과 응답을 검사하거나 변경할 수 있습니다. `BeforeSending` 훅은 각 시도가 전송되기 전에 추가한 순서대로 실행되며, 훅이 오류를 반환하면 요청이 실패합니다. `AfterResponse` 훅은 재시도할 때마다 돌아오는 응답과 테스트의 가짜 응답을 포함해 반환되는 모든 응답을 확인합니다. 훅이 본문에 서명하는 경우, 요청에 전송할 본문이 그대로 남아 있도록 `req.GetBody`로 본문을 읽으세요.

<!-- If a `BeforeSending` hook should only apply to one API (like one that adds credentials), check the request's URL before you change the request: -->
`BeforeSending` 훅을 하나의 API에만 적용해야 한다면(예: 자격 증명을 추가하는 훅), 요청을 변경하기 전에 요청의 URL을 확인하세요:

```go
client.BeforeSending(func(req *http.Request) error {
	if req.URL.Host == "api.example.com" {
		req.Header.Set("Authorization", "Bearer secret")
	}

	return nil
})
```

<a name="transport-options"></a>
<!-- ### Transport options -->
### Transport options

<!-- When an API needs connection options, such as a proxy, a private certificate authority, or a client certificate, give `Transport` an `*http.Transport` of your own with those options. `Transport` also takes any `http.RoundTripper` that wraps another, like one that records metrics. To change how the client follows redirects, give `CheckRedirect` a policy, which works as the `CheckRedirect` field of `http.Client` does. To follow no redirects, return `http.ErrUseLastResponse`: -->
API에 프록시, 사설 인증 기관, 클라이언트 인증서 등의 연결 옵션이 필요한 경우, 해당 옵션을 설정한 자체 `*http.Transport`을 `Transport`에 전달하세요. `Transport`에는 메트릭을 기록하는 것처럼 다른 구현을 감싸는 `http.RoundTripper`도 전달할 수 있습니다. 클라이언트가 리디렉션을 따르는 방식을 변경하려면 `CheckRedirect`에 정책을 전달하세요. 이 정책은 `http.Client`의 `CheckRedirect` 필드와 같은 방식으로 동작합니다. 리디렉션을 전혀 따르지 않으려면 `http.ErrUseLastResponse`을 반환하세요:

```go
transport := http.DefaultTransport.(*http.Transport).Clone()
transport.TLSClientConfig = &tls.Config{RootCAs: pool}

api := httpclient.Transport(transport).CheckRedirect(func(*http.Request, []*http.Request) error {
	return http.ErrUseLastResponse
})
```

<!-- A client with a transport of its own keeps its own connections, apart from the rest of your application's requests. -->
자체 전송 계층이 있는 클라이언트는 애플리케이션의 다른 요청과 별도로 자체 커넥션을 유지합니다.

<a name="dedicated-clients"></a>
<!-- ### Dedicated clients -->
### Dedicated clients

<!-- Sometimes a single integration needs its own `User-Agent`, a longer timeout, private certificates, or a redirect policy that you don't want on every request. In those cases, build a dedicated client from a function of the `httpclient` package, and send that integration's requests from it. -->
하나의 연동에만 자체 `User-Agent`, 더 긴 타임아웃, 사설 인증서, 또는 모든 요청에는 적용하고 싶지 않은 리다이렉트 정책이 필요할 수 있습니다. 이때는 `httpclient` 패키지의 함수로 전용 클라이언트를 만들고 해당 연동의 요청을 그 클라이언트에서 보내세요.

<!-- Because a client with its own transport keeps its own connections, don't build one inside each handler. Instead, build it once in your [services](services.md), and read it wherever you need it: -->
자체 전송 계층을 가진 클라이언트는 자체 커넥션을 유지하므로 핸들러마다 새로 만들지 마세요. 대신 [services](services.md)에서 한 번 만들고 필요한 곳에서 가져와 사용하세요:

```go
// services/services.go
type Services struct {
	Reports *httpclient.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Reports: httpclient.BaseURL("https://reports.example.com").
			Timeout(60 * time.Second).
			UserAgent("Acme Reports/1.0").
			EnsureSuccessful(),
	}
}
```

```go
func Monthly(r *web.Request) *web.Response {
	res, err := services.From(r).Reports.Get(r, "/monthly")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- Even when requests go through a dedicated client, your [tests](#testing) still fake them. -->
전용 클라이언트를 거치는 요청도 [tests](#testing)에서 여전히 페이크로 대체됩니다.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each request logs a `debug` line that shows its method, URL, status, and `duration_ms`, or the error it failed with. To see these lines, set `LOG_LEVEL=debug`. URLs in logs and error messages leave out credentials and the query string, where API keys often appear. -->
각 요청은 메서드, URL, 상태, `duration_ms` 또는 실패한 오류를 보여 주는 `debug` 로그 한 줄을 남깁니다. 이 로그를 보려면 `LOG_LEVEL=debug`를 설정하세요. 로그와 오류 메시지의 URL에서는 자격 증명과 API 키가 자주 포함되는 쿼리 문자열을 제외합니다.

<!-- When you [export traces](tracing.md#traces-across-services), each request and its retries form one span. Each attempt sends the W3C `traceparent` header, so the service you call can join the trace. -->
[export traces](tracing.md#traces-across-services)를 사용하면 각 요청과 재시도가 하나의 스팬을 구성합니다. 각 시도는 W3C `traceparent` 헤더를 보내므로 호출 대상 서비스가 트레이스에 참여할 수 있습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Your tests shouldn't wait on another service or charge a real card. `httpclienttest.New` installs a fake in your test's application. The fake answers your application's requests without touching the network, and records each request for your assertions. By default, every request gets an empty `200`: -->
테스트가 다른 서비스를 기다리거나 실제 카드에 결제해서는 안 됩니다. `httpclienttest.New`는 테스트의 애플리케이션에 페이크를 설치합니다. 페이크는 네트워크에 접근하지 않고 애플리케이션의 요청에 응답하며, 단언에 사용할 각 요청을 기록합니다. 기본적으로 모든 요청에는 빈 `200` 응답이 반환됩니다:

```go
package feature_test

import (
	"testing"

	"go.laravel.com/httpclienttest"

	"app/tests"
)

func TestShowsAGitHubProfile(t *testing.T) {
	client := tests.New(t)
	github := httpclienttest.New(client)

	client.Get("/profile").AssertOK()

	github.AssertSentCount(1)
}
```

<!-- Each test's application gets its own fake, so tests that run in parallel never share a fake. An application takes only one fake, and a second call to `httpclienttest.New` for the same test client fails the test, so give that single fake a pattern for each API your test calls. The fake also answers requests that your test sends itself with `client.Context()` (for example, by calling a job's `Handle`). -->
각 테스트의 애플리케이션에는 자체 가짜 구현이 제공되므로, 병렬로 실행되는 테스트끼리는 가짜 구현을 공유하지 않습니다. 애플리케이션은 가짜 구현을 하나만 사용할 수 있으며, 같은 테스트 클라이언트에 대해 `httpclienttest.New`을 두 번째로 호출하면 테스트가 실패합니다. 따라서 테스트에서 호출하는 각 API의 패턴을 그 하나의 가짜 구현에 지정하세요. 가짜 구현은 테스트 자체에서 `client.Context()`을 사용해 보내는 요청에도 응답합니다(예: 작업의 `Handle`를 호출하는 경우).

<!-- To fake specific URLs, pass URL patterns to `Respond`. A pattern may match anywhere in the URL, and `*` matches anything. Each request gets the answer of the first pattern that matches it. `httpclienttest.Status`, `Text`, and `JSON` make a response, and `WithStatus`, `WithHeader`, and `WithBody` change the response: -->
특정 URL에 가짜 응답을 제공하려면 `Respond`에 URL 패턴을 전달하세요. 패턴은 URL의 어느 부분에서든 일치할 수 있으며, `*`는 무엇이든 일치합니다. 각 요청에는 처음으로 일치하는 패턴의 응답이 제공됩니다. `httpclienttest.Status`, `Text`, `JSON`는 응답을 만들고, `WithStatus`, `WithHeader`, `WithBody`는 응답을 변경합니다:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/users/*", httpclienttest.JSON(map[string]string{
		"login": "taylorotwell",
		"name":  "Taylor Otwell",
	})).
	Respond("api.stripe.com/*", httpclienttest.JSON(map[string]string{
		"error": "card_declined",
	}).WithStatus(402)).
	Respond("example.com/health", httpclienttest.Status(503)).
	Respond("*", httpclienttest.Text("Hello World"))
```

<!-- To test what happens when a host can't be reached, use `httpclienttest.FailedConnection()`. Requests that match its pattern fail with a `*httpclient.ConnectionError`: -->
호스트에 연결할 수 없을 때의 동작을 테스트하려면 `httpclienttest.FailedConnection()`을 사용하세요. 패턴과 일치하는 요청은 `*httpclient.ConnectionError`로 실패합니다:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.FailedConnection())
```

<!-- Faked requests go through the client's hooks and retries as real requests do, but they don't wait between retries. -->
가짜로 처리되는 요청은 실제 요청과 마찬가지로 클라이언트의 훅과 재시도를 거치지만, 재시도 사이에 대기하지 않습니다.

<!--
> [!NOTE]
> The fake answers requests sent with Laravel's HTTP client. It doesn't fake libraries that make their own requests, like an SDK with its own `http.Client`. To learn how to point such a library at a server your test starts, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies).
-->
> [!NOTE]
> 가짜 구현은 Laravel의 HTTP 클라이언트로 전송한 요청에 응답합니다. 자체 `http.Client`을 사용하는 SDK처럼 직접 요청을 보내는 라이브러리는 가짜로 처리하지 않습니다. 이러한 라이브러리가 테스트에서 시작한 서버를 사용하도록 설정하는 방법은 테스트 가이드의 [replacing dependencies](testing.md#replacing-dependencies) 섹션을 확인하세요.

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- To test code that retries, you may want a URL to fail a few times and then succeed. `httpclienttest.NewSequence` gives each request the next answer in turn: -->
재시도하는 코드를 테스트하려면 URL이 몇 번 실패한 후 성공하도록 해야 할 수 있습니다. `httpclienttest.NewSequence`는 각 요청에 다음 응답을 순서대로 제공합니다:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.NewSequence(
	httpclienttest.FailedConnection(),
	httpclienttest.Status(503),
	httpclienttest.JSON(map[string]string{"login": "taylorotwell"}),
))
```

<!-- Once a sequence runs out, its requests fail with `httpclient.ErrNotFaked`. To keep answering instead, give `WhenEmpty` the answer for every later request. `WhenEmpty` takes any answer, including a response, `FailedConnection()`, or an [`AnswerFunc`](#fake-callbacks): -->
시퀀스가 소진되면 해당 요청은 `httpclient.ErrNotFaked` 오류로 실패합니다. 계속 응답하려면 이후의 모든 요청에 사용할 응답을 `WhenEmpty`에 전달하세요. `WhenEmpty`에는 응답, `FailedConnection()`, [`AnswerFunc`](#fake-callbacks) 등 어떤 응답이든 전달할 수 있습니다:

```go
httpclienttest.NewSequence(httpclienttest.Text("Hello World")).
	WhenEmpty(httpclienttest.JSON(map[string]string{"error": "not_found"}).WithStatus(404))
```

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- Sometimes the answer depends on the request, like a status that depends on the token the request sends. Use `httpclienttest.AnswerFunc`, whose function receives the request and returns any answer: -->
요청에서 보내는 토큰에 따라 상태가 달라지는 경우처럼, 응답이 요청에 따라 달라질 때가 있습니다. 요청을 받아 임의의 응답을 반환하는 함수를 사용하는 `httpclienttest.AnswerFunc`을 사용하세요:

```go
api := httpclienttest.New(client).Respond(
	"api.example.com/*",
	httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
		if req.HasHeader("Authorization", "Bearer secret") {
			return httpclienttest.Status(200)
		}

		return httpclienttest.Status(401)
	}),
)
```

<!-- The function may inspect any part of the request, with the same [`Request` fields and methods](#inspecting-requests) that assertions use. -->
이 함수는 단언에서 사용하는 것과 같은 [`Request` fields and methods](#inspecting-requests)로 요청의 어느 부분이든 살펴볼 수 있습니다.

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- A fake answers `Stream` as it answers other requests. To fake a stream of server-sent events, give the response a body in the event stream format. For example, this test fakes OpenAI's reply for the [chat handler](#server-sent-events). The handler sends each piece of the reply to the browser as an event of its own, so the test looks for each event's `data:` line: -->
페이크는 다른 요청과 같은 방식으로 `Stream`에 응답합니다. 서버 전송 이벤트 스트림을 페이크로 대체하려면 이벤트 스트림 형식의 본문을 응답에 지정하세요. 예를 들어 다음 테스트는 [chat handler](#server-sent-events)에 대한 OpenAI의 응답을 페이크로 대체합니다. 핸들러는 응답의 각 부분을 개별 이벤트로 브라우저에 보내므로, 테스트에서는 각 이벤트의 `data:` 줄을 확인합니다:

```go
func TestChatRepliesStream(t *testing.T) {
	client := tests.New(t)
	httpclienttest.New(client).Respond("api.openai.com/*", httpclienttest.Text(
		"data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n"+
			"data: {\"choices\":[{\"delta\":{\"content\":\"lo!\"}}]}\n\n"+
			"data: [DONE]\n\n",
	).WithHeader("Content-Type", "text/event-stream"))

	client.Get("/chat").AssertOK().AssertSee("data: Hel").AssertSee("data: lo!")
}
```

<a name="inspecting-requests"></a>
<!-- ### Inspecting requests -->
### Inspecting requests

<!-- The fake records every request your application sends, including each retry. `AssertSent` takes a function that receives each request, and passes when the function returns `true` for at least one request: -->
페이크는 각 재시도를 포함하여 애플리케이션이 보내는 모든 요청을 기록합니다. `AssertSent`는 각 요청을 받는 함수를 인수로 받으며, 하나 이상의 요청에 대해 함수가 `true`를 반환하면 통과합니다:

```go
github.AssertSent(func(req *httpclienttest.Request) bool {
	return req.Method == http.MethodPost &&
		req.URL == "https://example.com/users" &&
		req.HasHeader("X-Tenant", "acme") &&
		req.Data()["name"] == "Taylor"
})

github.AssertNotSent(func(req *httpclienttest.Request) bool {
	return strings.Contains(req.URL, "/posts")
})
github.AssertSentCount(5)
github.AssertNothingSent()
```

<!-- An `*httpclienttest.Request` holds the whole request, in both `AssertSent` functions and [fake callbacks](#fake-callbacks): -->
`*httpclienttest.Request`은 `AssertSent` 함수와 [fake callbacks](#fake-callbacks) 모두에서 전체 요청을 담습니다:

<!--
| Field or method | Description |
| --- | --- |
| `Method` | The HTTP method (for example, `GET`) |
| `URL` | The full URL, including the base URL and the query string |
| `Header` | Every header, as an `http.Header` |
| `HasHeader(name, value)` | Whether the header was sent with exactly this value |
| `Body` | The raw body, as `[]byte` |
| `Data()` | A JSON object body or a form's fields, as a `map[string]any` |
| `JSON[T]()` | Decodes a JSON body into a type of your own |
| `Files` | The files attached to a multipart form |
| `HasFile(field, name)` | Whether a file was attached under this form field with this file name |
-->
| 필드 또는 메서드 | 설명 |
| --- | --- |
| `Method` | HTTP 메서드(예: `GET`) |
| `URL` | 기본 URL과 쿼리 문자열을 포함한 전체 URL |
| `Header` | `http.Header` 형식의 모든 헤더 |
| `HasHeader(name, value)` | 헤더가 정확히 이 값으로 전송되었는지 여부 |
| `Body` | `[]byte` 형식의 원시 본문 |
| `Data()` | `map[string]any` 형식의 JSON 객체 본문 또는 폼 필드 |
| `JSON[T]()` | JSON 본문을 사용자 정의 타입으로 디코딩합니다 |
| `Files` | 멀티파트 폼에 첨부된 파일 |
| `HasFile(field, name)` | 이 폼 필드에 이 파일 이름으로 파일이 첨부되었는지 여부 |

<!-- For example, check a multipart upload with `HasFile`: -->
예를 들어 `HasFile`로 멀티파트 업로드를 확인하세요:

```go
github.AssertSent(func(req *httpclienttest.Request) bool { return req.HasFile("report", "q3.pdf") })
```

<!-- For other checks, `Sent()` returns every request. `Recorded()` pairs each request with its fake response, which is nil for a request that got no response: -->
그 외의 검사를 위해 `Sent()`는 모든 요청을 반환합니다. `Recorded()`는 각 요청과 페이크 응답을 쌍으로 묶습니다. 응답을 받지 못한 요청의 응답은 nil입니다:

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
어떤 패턴과도 일치하지 않는 요청은 빈 `200` 응답을 받습니다. 테스트가 예상하는 모든 요청을 페이크로 대체하는지 확인하려면 `PreventStrayRequests`를 호출하세요. 그러면 일치하는 패턴이 없는 요청은 `httpclient.ErrNotFaked`로 실패하며, 오류에 요청의 메서드와 URL이 표시됩니다:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	PreventStrayRequests()
```

<!-- To let some requests through to the network, such as requests to a server your test starts, allow their URL patterns with `AllowStrayRequests`. This is also how you test a stream that stalls or breaks part way: -->
테스트가 시작한 서버에 보내는 요청처럼 일부 요청이 네트워크로 나가도록 허용하려면 `AllowStrayRequests`로 해당 URL 패턴을 허용하세요. 중간에 멈추거나 끊기는 스트림도 이 방법으로 테스트합니다:

```go
server := httptest.NewServer(handler)
t.Cleanup(server.Close)

github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	AllowStrayRequests(server.URL + "/*")
```
