<!-- # Error Handling -->
# Error Handling

- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Defining your own errors](#defining-your-own-errors)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
    - [Adding context](#adding-context)
- [HTTP errors](#http-errors)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors](#ignoring-errors)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Formatting JSON error responses](#formatting-json-error-responses)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
    - [Errors from packages](#errors-from-packages)
    - [Inspecting errors](#inspecting-errors)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When you create a new Laravel project, error handling is already configured for you. Whenever a handler fails with an error (for example, when a requested post doesn't exist or a database query fails), Laravel converts the error into an HTTP response: JSON for API clients and an error page for browsers. When an error is a server [failure](#failures-and-expected-outcomes), Laravel also logs it so you can investigate what went wrong. -->
새 Laravel 프로젝트를 생성하면 오류 처리가 이미 구성되어 있습니다. 핸들러가 오류로 실패할 때마다(예: 요청한 게시물이 없거나 데이터베이스 쿼리가 실패한 경우) Laravel은 오류를 HTTP 응답으로 변환합니다. API 클라이언트에는 JSON을, 브라우저에는 오류 페이지를 반환합니다. 오류가 서버 [failure](#failures-and-expected-outcomes)인 경우 Laravel은 문제의 원인을 조사할 수 있도록 로그도 기록합니다.

<!-- Whenever you need to customize how your application reports or renders errors, set the `Errors` option in `bootstrap/app.go`. -->
애플리케이션이 오류를 보고하거나 렌더링하는 방식을 사용자 정의해야 할 때는 `bootstrap/app.go`에서 `Errors` 옵션을 설정하세요.

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- The `APP_DEBUG` environment variable controls how much detail Laravel exposes when a server failure occurs. When `APP_DEBUG=true`, a failure's error page shows the error's message and its Go type, the source around the line that failed or panicked, the errors it wraps, and the request's headers and route, along with the stack for a panic. JSON responses include the type in an `error` key and a panic's stack in a `trace` key. The type is the one beneath any context you added with `fmt.Errorf`, so a `*db.QueryError` wrapped as `loading post 7: %w` is still shown as a `*db.QueryError`. -->
`APP_DEBUG` 환경 변수는 서버 장애가 발생했을 때 Laravel이 노출하는 정보의 상세 수준을 제어합니다. `APP_DEBUG=true`인 경우 장애의 오류 페이지에는 오류 메시지와 Go 타입, 실패하거나 패닉이 발생한 줄 주변의 소스 코드, 래핑된 오류, 요청의 헤더와 라우트가 표시되며, 패닉의 경우 스택도 함께 표시됩니다. JSON 응답에는 `error` 키에 타입이, `trace` 키에 패닉의 스택이 포함됩니다. 이 타입은 `fmt.Errorf`로 추가한 컨텍스트 안쪽의 타입이므로, `loading post 7: %w`로 래핑된 `*db.QueryError`도 여전히 `*db.QueryError`로 표시됩니다.

<!-- When `APP_DEBUG=false`, Laravel replaces failure messages with "Server Error", so internal messages written for your logs never leak to users. The only exception is a failure you raised intentionally for clients with `web.Abort` or `web.Abortf` (like `web.Abortf(http.StatusServiceUnavailable, "We're upgrading. Back in a minute.")`), whose message JSON responses include. Whatever the setting, Laravel [logs](logging.md) the full error. Debug mode is off unless you turn it on, and new applications enable it in `.env` for local development: -->
`APP_DEBUG=false`인 경우 Laravel은 장애 메시지를 "Server Error"로 대체하므로, 로그용으로 작성된 내부 메시지가 사용자에게 유출되지 않습니다. 유일한 예외는 `web.Abort` 또는 `web.Abortf`를 사용하여 클라이언트를 위해 의도적으로 발생시킨 장애(예: `web.Abortf(http.StatusServiceUnavailable, "We're upgrading. Back in a minute.")`)이며, 이 경우 JSON 응답에 해당 메시지가 포함됩니다. 설정과 관계없이 Laravel은 전체 오류를 [logs](logging.md)합니다. 디버그 모드는 직접 켜지 않는 한 꺼져 있으며, 새 애플리케이션에서는 로컬 개발을 위해 `.env`에서 활성화합니다.

```ini
APP_DEBUG=true
```

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. The debug page exposes stack traces and internal error messages, like a query or a file path, to your users.
-->
> [!WARNING]
> 프로덕션에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 디버그 페이지는 스택 트레이스와 쿼리 또는 파일 경로 같은 내부 오류 메시지를 사용자에게 노출합니다.

<a name="returning-errors"></a>
<!-- ## Returning errors -->
## Returning errors

<!-- Handlers and middleware return a `*web.Response`. When a handler gets an error back from the code it calls, it fails with the error by returning `web.Fail(err)`. Unless the error chooses a status code, Laravel responds with `500 Internal Server Error`: -->
핸들러와 미들웨어는 `*web.Response`를 반환합니다. 핸들러가 호출한 코드에서 오류를 받으면 `web.Fail(err)`를 반환하여 해당 오류로 실패합니다. 오류가 상태 코드를 지정하지 않으면 Laravel은 `500 Internal Server Error`로 응답합니다.

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- If the database query fails, `model.FromRoute` returns an error that responds with a `500`. If no user matches the route's ID, it returns a `*db.NotFoundError`, which responds with a `404` because it carries a [status of its own](#errors-with-their-own-status). -->
데이터베이스 쿼리가 실패하면 `model.FromRoute`는 `500`로 응답하는 오류를 반환합니다. 라우트의 ID와 일치하는 사용자가 없으면 `*db.NotFoundError`를 반환하며, 이 오류는 [status of its own](#errors-with-their-own-status)를 가지고 있으므로 `404`로 응답합니다.

<!-- Only the handler turns an error into a response. The code your handlers call (for example, a function in one of [your own packages](structure.md#adding-your-own-packages) that a job also calls) returns an ordinary `error`. When you want to return a one-off error, create one with `errors.New` or `fmt.Errorf`: -->
오류를 응답으로 변환하는 것은 핸들러뿐입니다. 핸들러가 호출하는 코드(예: 작업에서도 호출하는 [your own packages](structure.md#adding-your-own-packages) 중 하나의 함수)는 일반적인 `error`를 반환합니다. 일회성 오류를 반환하려면 `errors.New` 또는 `fmt.Errorf`로 생성하세요:

```go
func headerRow(contents string) (string, error) {
	header, _, _ := strings.Cut(contents, "\n")
	if header == "" {
		return "", errors.New("the import file has no header row")
	}

	return header, nil
}
```

<!-- When a handler fails with this error, Laravel treats it as a `500` failure, logging the message while showing "Server Error" to users outside debug mode. -->
핸들러가 이 오류로 실패하면 Laravel은 `500` 장애로 처리하여 메시지를 로그에 남기고, 디버그 모드가 아닐 때 사용자에게 "Server Error"를 표시합니다.

<a name="defining-your-own-errors"></a>
<!-- ### Defining your own errors -->
### Defining your own errors

<!-- When the code that calls yours needs to tell one failure from another (like a declined card from a database outage), give the failure an error of its own. For a failure that needs no details, declare a sentinel error with `errors.New`. For a failure that carries details, like the reason a card was declined, define a type with an `Error` method: -->
작성한 코드를 호출하는 쪽에서 서로 다른 장애를 구분해야 하는 경우(예: 카드 결제 거절과 데이터베이스 서비스 중단), 각 장애에 고유한 오류를 부여하세요. 세부 정보가 필요 없는 장애에는 `errors.New`로 센티널 오류를 선언하세요. 카드 결제가 거절된 이유처럼 세부 정보를 담는 장애에는 `Error` 메서드가 있는 타입을 정의하세요:

```go
package billing

import "errors"

// ErrBelowMinimum means the amount is too small to charge.
var ErrBelowMinimum = errors.New("The amount is below the minimum.")

// A DeclinedError means the card issuer declined the charge.
type DeclinedError struct {
	Reason string
}

func (e *DeclinedError) Error() string {
	return "The card was declined: " + e.Reason
}
```

<!-- Callers check for a sentinel error with `errors.Is`, and for an error type with `errors.As` or `errors.AsType`. Both look through every error [wrapped](#adding-context) around the error they're looking for: -->
호출자는 `errors.Is`로 센티널 오류를, `errors.As`나 `errors.AsType`으로 오류 타입을 확인합니다. 두 방식 모두 찾는 오류를 [wrapped](#adding-context)한 모든 오류를 탐색합니다.

```go
if declined, ok := errors.AsType[*billing.DeclinedError](err); ok {
	// Show declined.Reason to the customer...
}
```

<a name="errors-with-their-own-status"></a>
<!-- ### Errors with their own status -->
### Errors with their own status

<!-- To associate an HTTP status code with an error, such as `402 Payment Required` for a declined card, give the error a `StatusCode` method. Every handler that fails with the error then responds with that status, without translating the error itself: -->
거절된 카드에 대한 `402 Payment Required`처럼 오류에 HTTP 상태 코드를 연결하려면 `StatusCode` 메서드를 추가하세요. 그러면 해당 오류로 실패하는 모든 핸들러가 직접 오류를 변환하지 않아도 그 상태로 응답합니다.

```go
func (e *DeclinedError) StatusCode() int {
	return http.StatusPaymentRequired
}
```

<!-- A sentinel error from `errors.New` has no methods of its own, so a sentinel that needs a status is a value of an unexported type instead: -->
`errors.New`의 센티널 오류에는 자체 메서드가 없으므로 상태가 필요한 센티널은 대신 비공개 타입의 값으로 만드세요.

```go
// ErrBelowMinimum means the amount is too small to charge.
var ErrBelowMinimum = belowMinimum{}

type belowMinimum struct{}

func (belowMinimum) Error() string   { return "The amount is below the minimum." }
func (belowMinimum) StatusCode() int { return http.StatusUnprocessableEntity }
```

<!-- An error from a library has no `StatusCode` method, and you can't add one. To give such an error a status at the point you return it, wrap it in a `web.Error` with the status and the error as its `Err` field. For example, this handler responds with a `503` when the search service is down: -->
라이브러리의 오류에 `StatusCode` 메서드가 없다면 직접 추가할 수 없습니다. 반환 시점에 상태를 지정하려면 상태 코드와 `Err` 필드에 해당 오류를 넣은 `web.Error`로 감싸세요. 예를 들어 다음 핸들러는 검색 서비스가 중단되면 `503`으로 응답합니다.

```go
results, err := search.Posts(r, filters.Query)
if err != nil {
	return web.Fail(&web.Error{Status: http.StatusServiceUnavailable, Err: err})
}
```

<a name="errors-that-build-their-own-response"></a>
<!-- ### Errors that build their own response -->
### Errors that build their own response

<!-- Some failures always send the user to the same place. For example, when a feature requires a subscription, you might redirect a browser to the plans page and give an API client a `402`. An error may build its whole response by implementing `web.Responder`, so every handler that fails with the error sends the same response: -->
일부 실패는 항상 사용자를 같은 곳으로 보냅니다. 예를 들어 기능에 구독이 필요하다면 브라우저는 요금제 페이지로 리다이렉트하고 API 클라이언트에는 `402`를 반환할 수 있습니다. 오류가 `web.Responder`를 구현하여 전체 응답을 만들면 해당 오류로 실패하는 모든 핸들러가 같은 응답을 보냅니다.

```go
package billing

import (
	"net/http"

	"go.laravel.com/web"
)

// ErrSubscriptionRequired sends the user to the plans page.
var ErrSubscriptionRequired = subscriptionRequired{}

type subscriptionRequired struct{}

func (subscriptionRequired) Error() string { return "A subscription is required." }

func (subscriptionRequired) Respond(r *web.Request) *web.Response {
	if r.ExpectsJSON() {
		return web.Abort(http.StatusPaymentRequired)
	}

	return web.RedirectRoute("billing.plans")
}
```

<!-- If your application uses Inertia, a `Respond` method may also render an error as a page of its own. To learn more, check out the Inertia guide's section on [rendering an error as a page](inertia.md#rendering-an-error-as-a-page). -->
애플리케이션이 Inertia를 사용한다면 `Respond` 메서드에서 오류를 전용 페이지로 렌더링할 수도 있습니다. 자세한 내용은 Inertia 가이드의 [rendering an error as a page](inertia.md#rendering-an-error-as-a-page) 절을 참고하세요.

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- Low-level errors like `connection refused` rarely explain what your application was doing when they happened. To attach context for your logs, wrap the error with `fmt.Errorf` and `%w`: -->
`connection refused` 같은 저수준 오류는 오류가 발생했을 때 애플리케이션이 무엇을 하고 있었는지 거의 설명해 주지 않습니다. 로그에 맥락을 추가하려면 `fmt.Errorf` 및 `%w`로 오류를 감싸세요:

```go
post, err := model.FromRoute[models.Post](r)
if err != nil {
	return web.Fail(fmt.Errorf("loading post %s for editing: %w", r.PathValue("post"), err))
}
```

<!-- The context becomes the start of the message, so your logs read `loading post 42 for editing: ...` followed by the original error's message. The wrapped error keeps the original error's status, so a `404` with context is still a `404`, and `errors.Is` and `errors.As` still find the original error. -->
컨텍스트는 메시지 앞에 붙으므로 로그에는 `loading post 42 for editing: ...` 뒤에 원래 오류 메시지가 표시됩니다. 감싼 오류는 원래 상태를 유지하므로 컨텍스트를 추가한 `404`도 여전히 `404`이며, `errors.Is`와 `errors.As`도 원래 오류를 찾습니다.

<!-- Context is meant for developers, not end users. Laravel logs and reports the whole message, but a response shows only the message of the error that chose the status, so you can safely include IDs or tenant names. A `404` with context still responds with "Not Found". To customize the page users see, customize your [error pages](#error-pages). -->
컨텍스트는 최종 사용자가 아닌 개발자를 위한 것입니다. Laravel은 전체 메시지를 로그에 기록하고 보고하지만, 응답에는 상태를 지정한 오류의 메시지만 표시합니다. 따라서 ID나 테넌트 이름을 안전하게 포함할 수 있습니다. 컨텍스트가 있는 `404`도 "Not Found"로 응답합니다. 사용자에게 보이는 페이지를 바꾸려면 [error pages](#error-pages)를 사용자 정의하세요.

<a name="http-errors"></a>
<!-- ## HTTP errors -->
## HTTP errors

<!-- Sometimes a handler needs to stop and respond with an HTTP status directly, like `404 Not Found` or `403 Forbidden`. `web.Abort` returns the error response for the status code you give it. For example, this handler allows only a post's author to delete it: -->
때로는 핸들러가 처리를 중단하고 `404 Not Found` 또는 `403 Forbidden` 같은 HTTP 상태로 직접 응답해야 합니다. `web.Abort`는 지정한 상태 코드에 해당하는 오류 응답을 반환합니다. 예를 들어, 다음 핸들러는 게시물 작성자만 해당 게시물을 삭제할 수 있도록 합니다:

```go
package posts

import (
	"net/http"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	if post.UserID != models.CurrentUser(r).ID {
		return web.Abort(http.StatusForbidden)
	}

	// Delete the post...

	return web.RedirectRoute("posts.index")
}
```

<!-- The user sees the status's standard text, like "Forbidden". To show a message of your own instead, use `web.Abortf`, which formats the message as `fmt.Errorf` does: -->
사용자에게는 "Forbidden" 같은 해당 상태의 표준 문구가 표시됩니다. 대신 직접 작성한 메시지를 표시하려면 `web.Abortf`를 사용하세요. 이는 `fmt.Errorf`와 같은 방식으로 메시지의 형식을 지정합니다:

```go
return web.Abortf(http.StatusConflict, "The name %q is taken.", user.Name)
```

<!-- `web.Abort` and `web.Abortf` return a response, so only a handler or a middleware can return them. Code below the handler returns an `error` instead. For example, resolving a ticket that's already resolved is a conflict. Return `web.Errorf`, which takes the same status and message as `web.Abortf`: -->
`web.Abort`와 `web.Abortf`는 응답을 반환하므로 핸들러나 미들웨어에서만 반환할 수 있습니다. 핸들러 아래의 코드는 대신 `error`를 반환합니다. 예를 들어 이미 해결된 티켓을 해결하는 것은 충돌입니다. `web.Abortf`와 같은 상태와 메시지를 받는 `web.Errorf`를 반환하세요.

```go
func Resolve(ctx context.Context, ticket *models.Ticket) error {
	if ticket.Status == models.StatusResolved {
		return web.Errorf(http.StatusConflict, "Ticket #%d is already resolved.", ticket.ID)
	}

	// Resolve the ticket...

	return nil
}
```

<!-- The handler passes the error to `web.Fail`, as it would any other error, and the user gets a `409` with the message. A job that calls `Resolve` gets an ordinary error whose text is the message. -->
핸들러는 다른 오류와 마찬가지로 `web.Fail`에 오류를 전달하며, 사용자는 메시지와 함께 `409`를 받습니다. `Resolve`를 호출하는 잡은 해당 메시지를 텍스트로 가진 일반 오류를 받습니다.

<!-- For reusable permission checks across multiple handlers, a [policy](authorization.md) is usually clearer than repeating conditions in each handler. -->
여러 핸들러에서 재사용하는 권한 검사는 각 핸들러에서 조건을 반복하는 것보다 [policy](authorization.md)를 사용하는 편이 보통 더 명확합니다.

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Any error response may carry headers, such as `Retry-After` on a `503 Service Unavailable` response, and Laravel includes them whether the error renders as JSON or HTML. In a handler, chain `WithHeader` onto the response that `web.Abort` returns: -->
`503 Service Unavailable` 응답의 `Retry-After`처럼 모든 오류 응답에는 헤더를 넣을 수 있습니다. Laravel은 오류를 JSON으로 렌더링하든 HTML로 렌더링하든 헤더를 포함합니다. 핸들러에서는 `web.Abort`가 반환한 응답에 `WithHeader`를 연결하세요.

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<!-- Code below the handler returns an error rather than a response, so it puts the header on the error itself. For example, an export function might limit how often a user may export their data. Build a `web.Error` and set its `Header` field, and the handler passes the error to `web.Fail` as usual: -->
핸들러 아래의 코드는 응답 대신 오류를 반환하므로 오류 자체에 헤더를 넣습니다. 예를 들어 내보내기 함수가 사용자의 데이터 내보내기 빈도를 제한할 수 있습니다. `web.Error`를 만들고 `Header` 필드를 설정하세요. 핸들러는 평소처럼 `web.Fail`에 오류를 전달합니다.

```go
return &web.Error{
	Status:  http.StatusTooManyRequests,
	Message: "You've already exported your data this minute. Try again shortly.",
	Header:  http.Header{"Retry-After": {"60"}},
}
```

<a name="invalid-input"></a>
<!-- ## Invalid input -->
## Invalid input

<!-- Validation rules catch most invalid input before your handler acts on it. When your handler discovers a problem that rules can't express, such as an email address that has already been invited, return `web.Invalid` with the field's name and its message: -->
유효성 검증 규칙은 핸들러가 처리하기 전에 대부분의 잘못된 입력을 찾아냅니다. 이미 초대한 이메일 주소처럼 규칙으로 표현할 수 없는 문제를 핸들러에서 발견하면 필드 이름과 메시지로 `web.Invalid`를 반환하세요.

```go
return web.Invalid("email", "That email is already invited.")
```

<!-- Laravel treats this error as a failed [validation](validation.md#adding-errors-after-validation). For browser form submissions, Laravel redirects back to the form with the errors and old input. For API requests, Laravel responds with `422 Unprocessable Content` and a JSON payload listing each field's errors: -->
Laravel은 이 오류를 실패한 [validation](validation.md#adding-errors-after-validation)으로 처리합니다. 브라우저의 폼 제출이라면 오류와 이전 입력을 담아 폼으로 다시 리다이렉트합니다. API 요청이라면 `422 Unprocessable Content`와 각 필드의 오류를 나열한 JSON 페이로드로 응답합니다.

```json
{
    "message": "That email is already invited.",
    "errors": {
        "email": ["That email is already invited."]
    }
}
```

<!-- To learn more about defining validation rules and returning validation errors, check out the [validation guide](validation.md). -->
유효성 검증 규칙 정의와 오류 반환에 관한 자세한 내용은 [validation guide](validation.md)를 참고하세요.

<a name="failures-and-expected-outcomes"></a>
<!-- ## Failures and expected outcomes -->
## Failures and expected outcomes

<!-- Laravel handles errors differently depending on their HTTP status code: -->
Laravel은 HTTP 상태 코드에 따라 오류를 다르게 처리합니다:

<!--
- **Failures** have a `5xx` server status (`500`, `503`, and so on). Laravel reports them by logging the error and passing it to your [report hook](#reporting-errors), and hides their message from users outside debug mode.
- **Expected outcomes** have any other status, usually a `4xx` client status (`404`, `403`, `422`, and so on). Laravel doesn't report them. JSON responses include the error's message, while HTML error pages display its status.
-->
- **실패**는 `5xx` 서버 상태(`500`, `503` 등)를 갖습니다. Laravel은 오류를 로그에 기록하고 [report hook](#reporting-errors)에 전달하여 보고하며, 디버그 모드가 아닐 때는 사용자에게 오류 메시지를 숨깁니다.
- **예상된 결과**는 그 외의 상태를 가지며, 보통 `4xx` 클라이언트 상태(`404`, `403`, `422` 등)입니다. Laravel은 이를 보고하지 않습니다. JSON 응답에는 오류 메시지가 포함되고, HTML 오류 페이지에는 오류의 상태가 표시됩니다.

<!-- A status you chose with `web.Abort`, `web.Abortf`, or a `web.Error` without an `Err` field isn't a fault, so Laravel doesn't report it, even a `503`. When something went wrong behind the status, give the error its cause with `%w` or the `Err` field, and Laravel reports the failure with its cause. -->
`web.Abort`, `web.Abortf` 또는 `Err` 필드가 없는 `web.Error`로 선택한 상태는 장애가 아니므로, `503`라도 Laravel은 이를 보고하지 않습니다. 해당 상태가 실제 문제로 인해 발생했다면 `%w` 또는 `Err` 필드로 오류에 원인을 지정하세요. 그러면 Laravel이 실패를 원인과 함께 보고합니다.

<a name="reporting-and-carrying-on"></a>
<!-- ### Reporting and carrying on -->
### Reporting and carrying on

<!-- Sometimes a failure shouldn't break the entire request. For example, a product page can still render without its recommendations, even though you want to know that the recommendation service is down. Call `r.Report` to log and report the error while your handler continues. -->
일부 장애는 전체 요청을 중단시키지 않아야 합니다. 예를 들어 추천 서비스가 중단된 사실은 알아야 해도 상품 페이지는 추천 없이 렌더링할 수 있습니다. `r.Report`를 호출하면 핸들러를 계속 실행하면서 오류를 로그에 기록하고 보고합니다.

<!-- This handler fetches recommendations with the [HTTP client](http-client.md). If the request fails, it reports the error and renders the page with an empty list: -->
다음 핸들러는 [HTTP client](http-client.md)로 추천을 가져옵니다. 요청이 실패하면 오류를 보고하고 빈 목록으로 페이지를 렌더링합니다.

```go
package products

import (
	"fmt"

	"go.laravel.com/httpclient"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r)
	if err != nil {
		return web.Fail(err)
	}

	var recommendations []map[string]any

	url := fmt.Sprintf("https://recommendations.example.com/products/%d", product.ID)
	res, err := httpclient.EnsureSuccessful().Get(r, url)
	if err == nil {
		recommendations, err = res.JSON[[]map[string]any]()
	}
	if err != nil {
		r.Report(err)
	}

	return web.View("products.show", map[string]any{
		"Product":         product,
		"Recommendations": recommendations,
	})
}
```

<!-- `r.Report` logs the error with the request's [context](logging.md#adding-context) and passes it to your report hook. It skips expected outcomes, so reporting a `404` does nothing. -->
`r.Report`는 요청의 [context](logging.md#adding-context)와 함께 오류를 로그에 기록하고 보고 훅에 전달합니다. 예상된 결과는 건너뛰므로 `404`를 보고해도 아무 일도 일어나지 않습니다.

<!-- Code below the handler (like a job, or a function that a handler and a command both call) has a `ctx` rather than a request. That code reports with `laravel.Report`, which works in a request, a job, a command, a listener, or a scheduled task: -->
핸들러 하위의 코드(예: 작업 또는 핸들러와 명령이 모두 호출하는 함수)에는 요청 대신 `ctx`가 있습니다. 이 코드는 `laravel.Report`로 오류를 보고하며, 이는 요청, 작업, 명령, 리스너 또는 예약된 작업에서 사용할 수 있습니다:

```go
if err := search.Index(ctx, post); err != nil {
	laravel.Report(ctx, fmt.Errorf("indexing post %d for search: %w", post.ID, err))
}
```

<a name="panics"></a>
<!-- ### Panics -->
### Panics

<!-- If a handler or a middleware panics, Laravel recovers the panic, reports a `*web.PanicError` that holds the panic's value and its stack, and renders a `500` response while your application continues serving other requests. Even so, return errors for failures you anticipate and reserve panics for bugs. -->
핸들러나 미들웨어가 패닉을 일으키면 Laravel은 복구한 뒤 패닉 값과 스택을 포함한 `*web.PanicError`를 보고하고 `500` 응답을 렌더링합니다. 애플리케이션은 다른 요청을 계속 처리합니다. 그래도 예상할 수 있는 실패에는 오류를 반환하고, 패닉은 버그에만 사용하세요.

<!--
> [!WARNING]
> Laravel doesn't recover a panic in a goroutine that you start yourself, so that panic ends the whole process. Start the work with [`r.Background`](context.md#background-work), which recovers and reports a panic, or recover in the goroutine yourself.
-->
> [!WARNING]
> Laravel은 직접 시작한 고루틴의 패닉을 복구하지 않으므로, 해당 패닉은 전체 프로세스를 종료합니다. 패닉을 복구하고 보고하는 [`r.Background`](context.md#background-work)로 작업을 시작하거나, 고루틴 안에서 직접 복구하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- Requests that [expect JSON](requests.md#content-negotiation), along with every request to a route in `routes/api.go`, receive errors as JSON, for example `{"message": "Not Found"}`. All other requests receive an HTML error page. -->
[expect JSON](requests.md#content-negotiation) 요청과 `routes/api.go`의 라우트로 보내는 모든 요청은 오류를 JSON으로 받습니다. 예를 들면 `{"message": "Not Found"}`입니다. 그 외의 모든 요청은 HTML 오류 페이지를 받습니다.

<!-- In JSON, the message comes from the error that set the status code, whether passed to `web.Abortf` or `web.Errorf`, or returned by the `Error` method of an error with a [`StatusCode` method](#errors-with-their-own-status): -->
JSON에서 메시지는 상태 코드를 설정한 오류에서 가져옵니다. 이 오류는 `web.Abortf` 또는 `web.Errorf`에 전달된 오류이거나, [`StatusCode` method](#errors-with-their-own-status)가 있는 오류의 `Error` 메서드가 반환한 오류입니다:

```go
return web.Abortf(http.StatusNotFound, "That post doesn't exist.")
```

<!-- For example, failing with a `*billing.DeclinedError` (`402`) produces "The card was declined: insufficient funds", even if you wrapped context around it. `web.Abort` produces the status's reason phrase (like "Not Found" or "Service Unavailable"), and a missing database row produces "Not Found" outside debug mode. Server failures produce "Server Error" unless debug mode is on or you used `web.Abort` or `web.Abortf`. -->
예를 들어 `*billing.DeclinedError`(`402`)으로 실패하면 주위에 컨텍스트를 감싸더라도 "The card was declined: insufficient funds"가 표시됩니다. `web.Abort`는 상태의 사유 구문(예: "Not Found" 또는 "Service Unavailable")을 표시하며, 데이터베이스 행이 없으면 디버그 모드가 아닐 때 "Not Found"가 표시됩니다. 서버 오류가 발생하면 디버그 모드가 켜져 있거나 `web.Abort` 또는 `web.Abortf`를 사용한 경우가 아니라면 "Server Error"가 표시됩니다.

<!-- HTML error pages display the status code and reason phrase (like "404 Not Found" or "503 Service Unavailable"), whether debug mode is on or off. A `403` page displays the error's message instead so a [policy's denial](authorization.md#denying-with-a-message) can explain why access was refused. When debug mode is on, server failures render the debug page instead. -->
HTML 오류 페이지는 디버그 모드의 활성화 여부와 관계없이 상태 코드와 사유 구문(예: "404 Not Found" 또는 "503 Service Unavailable")을 표시합니다. `403` 페이지는 대신 오류 메시지를 표시하므로 [policy's denial](authorization.md#denying-with-a-message)에서 액세스가 거부된 이유를 설명할 수 있습니다. 디버그 모드가 켜져 있으면 서버 오류 발생 시 대신 디버그 페이지를 렌더링합니다.

<!-- To customize your error pages, create a [view](views.md) named after the status code, for example `resources/views/errors/404.html`. You may also create fallback views at `errors/4xx.html` and `errors/5xx.html` for any status without a dedicated view. Each view receives a `web.ErrorPage` with the `Status`, its `Title` (like "Not Found"), and the `Message` the page shows: -->
오류 페이지를 사용자 정의하려면 상태 코드의 이름을 딴 [view](views.md)를 생성합니다. 예를 들어 `resources/views/errors/404.html`을 생성할 수 있습니다. 전용 뷰가 없는 상태에 사용할 대체 뷰를 `errors/4xx.html`과 `errors/5xx.html`에 생성할 수도 있습니다. 각 뷰는 `Status`, 해당 `Title`(예: "Not Found"), 페이지에 표시할 `Message`를 담은 `web.ErrorPage`를 전달받습니다:

```html
{{template "layout" .}}

{{define "content"}}
	<h1>{{.Status}}</h1>
	<p>{{.Message}}</p>
{{end}}
```

<!-- If your application uses [Inertia](inertia.md), you may render errors with a frontend page component instead. Name the component in the `ErrorPage` field of `inertia.Middleware` in `bootstrap/app.go`, as new applications do with `ErrorPage: "Error"`. To learn more, check out the Inertia guide's section on [error pages](inertia.md#error-pages). -->
애플리케이션이 [Inertia](inertia.md)를 사용한다면 프런트엔드 페이지 컴포넌트로 오류를 렌더링할 수 있습니다. 새 애플리케이션의 `ErrorPage: "Error"`처럼 `bootstrap/app.go`의 `inertia.Middleware`에서 `ErrorPage` 필드에 컴포넌트 이름을 지정하세요. 자세한 내용은 Inertia 가이드의 [error pages](inertia.md#error-pages) 절을 참고하세요.

<!-- To learn more about setting titles and other metadata on error pages, check out the head metadata guide's section on [error pages](head.md#error-pages). -->
오류 페이지의 제목과 다른 메타데이터 설정은 head 메타데이터 가이드의 [error pages](head.md#error-pages) 절을 참고하세요.

<a name="customizing-the-error-handler"></a>
<!-- ## Customizing the error handler -->
## Customizing the error handler

<!-- To customize how your application reports and renders errors, set the `Errors` option in `bootstrap/app.go`. Each field of `web.Errors` is optional, so you may set only the ones you need: -->
애플리케이션의 오류 보고와 렌더링 방식을 사용자 정의하려면 `bootstrap/app.go`의 `Errors` 옵션을 설정하세요. `web.Errors`의 모든 필드는 선택 사항이므로 필요한 필드만 설정하면 됩니다.

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/web"
)

func Options() laravel.Options {
	return laravel.Options{
		Errors: web.Errors{
			Ignore:  ignoreError,
			Report:  reportError,
			Render:  renderError,
			Respond: finishError,
		},

		// ...
	}
}
```

<!-- The sections below define each of these functions in the `bootstrap` package. -->
아래 절에서는 각 함수를 `bootstrap` 패키지에 정의합니다.

<a name="reporting-errors"></a>
<!-- ### Reporting errors -->
### Reporting errors

<!-- Laravel logs every server failure automatically, at the `error` level. To also send failures to an external service, set the `Report` function. Laravel calls it with each reported error and the context it was reported in. During a request, the context is the `*web.Request` itself, so you may read the request's route. An error that `laravel.Report` reports from a job or a command has no request, and neither does the error that a [command](console.md#exit-status), a [queued job](queues.md), or a [scheduled task](scheduling.md) fails with, which Laravel reports too: -->
Laravel은 모든 서버 장애를 자동으로 `error` 레벨에 기록합니다. 외부 서비스에도 장애를 전송하려면 `Report` 함수를 설정하세요. Laravel은 보고한 각 오류와 보고 당시의 컨텍스트로 이 함수를 호출합니다. 요청 중에는 컨텍스트가 `*web.Request` 자체이므로 요청의 라우트를 읽을 수 있습니다. 잡이나 명령어에서 `laravel.Report`로 보고한 오류에는 요청이 없습니다. Laravel이 함께 보고하는 [command](console.md#exit-status), [queued job](queues.md), [scheduled task](scheduling.md)의 실패 오류에도 요청이 없습니다.

```go
func reportError(ctx context.Context, err error) {
	if r, ok := ctx.(*web.Request); ok {
		// Tag the error with r.Route().Name...
	}

	// Send the error to your error tracker...
}
```

<!-- To send failures to Sentry, check out the logging guide's section on [Sentry](logging.md#sentry) for a complete `Report` hook example. -->
오류를 Sentry로 보내려면 로깅 가이드의 [Sentry](logging.md#sentry) 섹션에서 완전한 `Report` 훅 예제를 확인하세요.

<!-- Laravel logs each reported error's Go `type`. The `location` field shows the file and line where your handler or middleware called `web.Fail`, `web.Abort`, or `web.Abortf`: -->
Laravel은 보고된 각 오류의 Go `type`을 로그에 기록합니다. `location` 필드에는 핸들러나 미들웨어가 `web.Fail`, `web.Abort` 또는 `web.Abortf`를 호출한 파일과 줄이 표시됩니다:

```text
level=ERROR msg="charge failed: connection refused" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 type=*net.OpError request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<!-- When a database query fails, the `*db.QueryError` carries a stack trace, so both `location` and Sentry point to the line that ran the query. -->
데이터베이스 쿼리가 실패하면 `*db.QueryError`에 스택 트레이스가 포함되므로, `location`과 Sentry가 모두 쿼리를 실행한 줄을 가리킵니다.

<a name="ignoring-errors"></a>
<!-- ### Ignoring errors -->
### Ignoring errors

<!-- To keep expected failures out of your logs and your error tracker, return `true` from `Ignore` for each error that Laravel shouldn't report. For example, an application that already monitors its search service elsewhere might ignore that service's errors: -->
예상한 장애를 로그와 오류 추적기에서 제외하려면 Laravel이 보고하지 않아야 하는 오류에 대해 `Ignore`에서 `true`를 반환하세요. 예를 들어 검색 서비스를 다른 곳에서 이미 모니터링하는 애플리케이션은 해당 서비스의 오류를 무시할 수 있습니다.

```go
func ignoreError(err error) bool {
	return errors.Is(err, search.ErrUnavailable)
}
```

<!-- Ignored errors still render responses as usual. -->
무시한 오류도 평소처럼 응답을 렌더링합니다.

<a name="rendering-errors"></a>
<!-- ### Rendering errors -->
### Rendering errors

<!-- To render some errors your own way, set the `Render` function. It receives the request and the error, and returns the response to send, or `nil` to fall back to Laravel's default rendering. Laravel calls `Render` for every error, including a `404` for a path that no route matches, and before an error's own [`Respond` method](#errors-that-build-their-own-response). -->
일부 오류를 직접 렌더링하려면 `Render` 함수를 설정하세요. 요청과 오류를 받아 전송할 응답을 반환하며, `nil`을 반환하면 Laravel의 기본 렌더링을 사용합니다. Laravel은 어느 라우트와도 일치하지 않는 경로의 `404`를 포함한 모든 오류에서 `Render`를 호출하며, 오류 자체의 [`Respond` method](#errors-that-build-their-own-response)보다 먼저 호출합니다.

<!-- For example, if your blog moved to its own domain, this function redirects the old `/blog/` addresses to the new domain and leaves every other error to Laravel: -->
예를 들어 블로그를 별도 도메인으로 옮겼다면 다음 함수는 이전 `/blog/` 주소를 새 도메인으로 리다이렉트하고 나머지 오류는 Laravel에 맡깁니다.

```go
func renderError(r *web.Request, err error) *web.Response {
	if web.StatusOf(err) == http.StatusNotFound && strings.HasPrefix(r.URL.Path, "/blog/") {
		return web.Redirect("https://blog.example.com" + strings.TrimPrefix(r.URL.Path, "/blog"))
	}

	return nil
}
```

<!-- Laravel sends whatever response `Render` returns, so set its status with `WithStatus` when it shows an error, or the response will be `200 OK`. When `Render` builds a page of its own, show the error with `web.PublicMessage(r, err)` rather than `err.Error()`, so the page leaves out your context and says "Server Error" for a failure outside debug mode. -->
Laravel은 `Render`가 반환하는 응답을 그대로 전송하므로 오류를 표시할 때는 `WithStatus`로 응답 상태를 설정해야 합니다. 그렇지 않으면 응답이 `200 OK`가 됩니다. `Render`가 자체 페이지를 구성할 때는 `err.Error()` 대신 `web.PublicMessage(r, err)`를 사용해 오류를 표시하세요. 그러면 페이지에서 컨텍스트를 제외하고 디버그 모드가 아닐 때 발생한 오류에 대해 "Server Error"를 표시합니다.

<!-- If your application uses Inertia, you may also use `Render` with `middleware.ErrCSRFTokenMismatch` to redirect users back to their form with a message when a CSRF token expires. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
애플리케이션에서 Inertia를 사용하는 경우 `Render`를 `middleware.ErrCSRFTokenMismatch`와 함께 사용하여 CSRF 토큰이 만료되었을 때 메시지와 함께 사용자를 해당 폼으로 다시 리다이렉트할 수도 있습니다. 자세한 내용은 Inertia 가이드의 [expired pages](inertia.md#expired-pages) 섹션을 확인하세요.

<a name="adjusting-every-error-response"></a>
<!-- ### Adjusting every error response -->
### Adjusting every error response

<!-- To modify every rendered error response, set the `Respond` function. It receives the request, the rendered response, and the error, and returns the response to send, whether `Render` built the response or Laravel did. For example, this function prevents browsers and proxies from caching error pages: -->
렌더링된 모든 오류 응답을 수정하려면 `Respond` 함수를 설정하세요. 요청, 렌더링된 응답, 오류를 받아 전송할 응답을 반환합니다. `Render`가 만든 응답과 Laravel이 만든 응답 모두에 적용됩니다. 예를 들어 다음 함수는 브라우저와 프록시가 오류 페이지를 캐시하지 못하게 합니다.

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	return res.WithHeader("Cache-Control", "no-store")
}
```

<a name="formatting-json-error-responses"></a>
<!-- ### Formatting JSON error responses -->
### Formatting JSON error responses

<!-- If your API requires every error to follow a shared schema (such as RFC 7807 Problem Details), use `Respond` with `web.PublicMessage` and `res.WithBody`. Calling `PublicMessage` gives you the client-safe message without developer context or internal failure details outside debug mode, and `WithBody` replaces the body while keeping the status code and headers such as `Retry-After`: -->
API에서 모든 오류가 공통 스키마(RFC 7807 Problem Details 등)를 따라야 한다면 `Respond`을 `web.PublicMessage` 및 `res.WithBody`과 함께 사용합니다. `PublicMessage`를 호출하면 디버그 모드가 아닐 때 개발자 컨텍스트나 내부 실패 세부 정보가 포함되지 않은, 클라이언트에 안전하게 전달할 수 있는 메시지를 반환합니다. `WithBody`는 상태 코드와 `Retry-After` 같은 헤더는 유지하면서 본문을 교체합니다:

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	if !r.ExpectsJSON() {
		return res
	}

	body := map[string]any{
		"type":   "about:blank",
		"title":  http.StatusText(res.Status),
		"status": res.Status,
		"detail": web.PublicMessage(r, err),
	}
	if invalid, ok := errors.AsType[*web.InputError](err); ok {
		body["errors"] = invalid.Fields
	}

	return res.WithBody(web.JSON(body)).WithHeader("Content-Type", "application/problem+json")
}
```

<!-- To inspect or reformat rendered errors only on specific routes, call `res.Cause()` inside a route middleware. It returns the error that produced Laravel's built-in error response, and `nil` for normal responses. Unmatched `404` and `405` requests skip route middleware, so prefer `Errors.Respond` when you want one format across your entire API. -->
특정 라우트에서만 렌더링된 오류를 검사하거나 형식을 변경하려면 라우트 미들웨어에서 `res.Cause()`을 호출합니다. 이 메서드는 Laravel의 기본 오류 응답을 생성한 오류를 반환하며, 정상 응답에는 `nil`을 반환합니다. 일치하는 라우트가 없는 `404` 및 `405` 요청은 라우트 미들웨어를 건너뛰므로, API 전체에 하나의 형식을 적용하려면 `Errors.Respond`를 사용하는 것이 좋습니다.

<a name="keeping-input-out-of-old-input"></a>
<!-- ### Keeping input out of old input -->
### Keeping input out of old input

<!-- When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To exclude additional sensitive fields, list them in the `DontFlash` field, using "dot" notation for nested fields: -->
유효하지 않은 폼을 다시 리다이렉트하면 Laravel은 제출한 필드를 세션에 [old input](validation.md#errors-and-old-input)으로 플래시 저장합니다. `password`, `password_confirmation`, `current_password`는 절대 플래시 저장하지 않습니다. 다른 민감한 필드도 제외하려면 `DontFlash` 필드에 나열하세요. 중첩 필드에는 점 표기법을 사용합니다.

```go
Errors: web.Errors{
	DontFlash: []string{"ssn", "card.number", "card.cvc"},
},
```

<!-- Laravel also leaves out these fields when you flash input yourself with `WithInput` on a [redirect](responses.md#redirecting-with-flashed-session-data). -->
[redirect](responses.md#redirecting-with-flashed-session-data)의 `WithInput`으로 직접 입력을 플래시 저장할 때도 Laravel은 이 필드를 제외합니다.

<a name="errors-from-packages"></a>
<!-- ### Errors from packages -->
### Errors from packages

<!-- Packages configure their own errors by passing a `web.Errors` to `app.Errors` in their package's `Register` method. Your application's `Errors` option applies after every package's, so your `Render` runs before a package's, and your `Respond` sees the response last. To learn more about registering errors in a package, check out the package development guide's section on [errors](packages.md#errors). -->
패키지는 `Register` 메서드에서 `app.Errors`에 `web.Errors`를 전달하여 자체 오류를 설정합니다. 애플리케이션의 `Errors` 옵션은 모든 패키지 다음에 적용됩니다. 따라서 애플리케이션의 `Render`는 패키지보다 먼저 실행되고, 애플리케이션의 `Respond`는 응답을 마지막으로 받습니다. 패키지에서 오류를 등록하는 자세한 방법은 패키지 개발 가이드의 [errors](packages.md#errors) 절을 참고하세요.

<a name="inspecting-errors"></a>
<!-- ### Inspecting errors -->
### Inspecting errors

<!-- Inside your error handler's functions and your tests, you may inspect an error with these functions: -->
오류 핸들러의 함수와 테스트 안에서 다음 함수로 오류를 검사할 수 있습니다:

<!--
| Function | Returns |
| --- | --- |
| `web.StatusOf(err)` | The status the error responds with (like `402`), or `500` for an error that chooses none. |
| `web.PublicMessage(r, err)` | The message the error's response shows the user. |
| `errors.Is(err, billing.ErrBelowMinimum)` | Whether the error is or wraps `billing.ErrBelowMinimum`. |
| `errors.AsType[*billing.DeclinedError](err)` | The underlying `*billing.DeclinedError`, if there is one. |
| `err.Error()` | Its whole message, including any context you wrapped around it. |
-->
| 함수 | 반환값 |
| --- | --- |
| `web.StatusOf(err)` | 오류가 응답하는 상태(예: `402`), 또는 상태를 선택하지 않는 오류의 경우 `500`. |
| `web.PublicMessage(r, err)` | 오류 응답이 사용자에게 표시하는 메시지. |
| `errors.Is(err, billing.ErrBelowMinimum)` | 오류가 `billing.ErrBelowMinimum`이거나 이를 래핑하는지 여부. |
| `errors.AsType[*billing.DeclinedError](err)` | 내부의 `*billing.DeclinedError`(있는 경우). |
| `err.Error()` | 오류를 감싸며 추가한 컨텍스트를 포함한 전체 메시지. |

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- In [HTTP tests](testing.md), each response retains the error it was rendered from, so you may assert directly on errors rather than matching HTML text. Use `AssertError` to check the rendered error with `errors.Is`, `AssertReportedWhere` to check that the request reported an error of a given type (including one passed to `r.Report`), and `AssertNothingReported` to verify that no failures were reported at all: -->
[HTTP tests](testing.md)에서 각 응답은 렌더링의 원인이 된 오류를 보관하므로 HTML 텍스트를 대조하는 대신 오류를 직접 검증할 수 있습니다. `AssertError`는 `errors.Is`로 렌더링된 오류를 확인합니다. `AssertReportedWhere`는 `r.Report`로 전달한 오류를 포함해 요청이 특정 타입의 오류를 보고했는지 확인합니다. `AssertNothingReported`는 보고된 장애가 전혀 없는지 검증합니다.

```go
package feature_test

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/httpclient"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/model"

	"app/billing"
	"app/models"
	"app/tests"
)

func TestASmallChargeIsRejected(t *testing.T) {
	client := tests.New(t)

	client.Post("/checkout", url.Values{"amount": {"10"}}).
		AssertStatus(http.StatusUnprocessableEntity).
		AssertError(billing.ErrBelowMinimum).
		AssertNothingReported()
}

func TestProductsShowWithoutRecommendations(t *testing.T) {
	client := tests.New(t)
	httpclienttest.New(client).
		Respond("recommendations.example.com/*", httpclienttest.FailedConnection())

	product := models.Product{Name: "Desk lamp"}
	if err := model.Create(client.Context(), &product); err != nil {
		t.Fatal(err)
	}

	client.Get(fmt.Sprintf("/products/%d", product.ID)).
		AssertOK().
		AssertReportedWhere(func(err *httpclient.ConnectionError) bool {
			return strings.HasPrefix(err.URL, "https://recommendations.example.com/")
		})
}
```

<!-- `AssertReportedWhere` finds a reported error of the type its function takes, as `errors.AsType` does, and passes when the function returns `true`. To check the type and fields of the error the response was rendered from, use `AssertErrorWhere`. To check a reported error with `errors.Is`, use `AssertReported`, or `AssertNotReported` for an error that shouldn't be reported: -->
`AssertReportedWhere`는 `errors.AsType`처럼 함수가 받는 타입의 보고된 오류를 찾고, 함수가 `true`를 반환하면 통과합니다. 응답을 렌더링한 오류의 타입과 필드를 확인하려면 `AssertErrorWhere`를 사용하세요. 보고된 오류를 `errors.Is`로 확인하려면 `AssertReported`를, 보고되지 않아야 하는 오류에는 `AssertNotReported`를 사용하세요.

```go
client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
	AssertErrorWhere(func(err *billing.DeclinedError) bool {
		return err.Reason == "insufficient funds"
	}).
	AssertNotReported(billing.ErrBelowMinimum)
```

<!-- When `laravel.Report` reports an error outside a request, such as from a job that the test runs with `client.Attempt`, no response holds that error. Call `AssertReported` on the test client instead, which records every error the application reported during the test: -->
테스트가 `client.Attempt`로 실행한 잡처럼 요청 밖에서 `laravel.Report`가 오류를 보고하면 해당 오류를 가진 응답이 없습니다. 대신 테스트 클라이언트의 `AssertReported`를 호출하세요. 클라이언트는 테스트 동안 애플리케이션이 보고한 모든 오류를 기록합니다.

```go
client.Attempt(jobs.PublishPost{PostID: post.ID}).AssertSucceeded()
client.AssertReported(search.ErrUnavailable)
```

<!-- The application under test runs in debug mode and logs to the test, so when a request fails with a `500` you didn't expect, the test's output shows the error that caused it. -->
테스트 대상 애플리케이션은 디버그 모드로 실행되며 테스트에 로그를 기록합니다. 따라서 요청이 예상치 못한 `500`으로 실패하면 테스트 출력에 원인 오류가 표시됩니다.
