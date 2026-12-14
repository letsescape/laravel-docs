<!-- # Error handling -->
# Error handling

<!--
- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Adding context](#adding-context)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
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
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Adding context](#adding-context)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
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
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Things go wrong in every application. A database goes away, a visitor asks for a post that doesn't exist, or a form arrives half filled in. When something goes wrong in a handler or a middleware, return `web.Fail(err)`. Laravel turns the error into a response, such as an error page for a browser or JSON for an API client. When the fault is your application's, Laravel also logs the error and keeps its details away from visitors. -->
모든 애플리케이션에서는 문제가 발생합니다. 데이터베이스가 중단되거나, 방문자가 존재하지 않는 게시물을 요청하거나, 일부만 작성된 폼이 전송될 수 있습니다. 핸들러나 미들웨어에서 문제가 발생하면 `web.Fail(err)`를 반환하세요. Laravel은 오류를 브라우저용 오류 페이지나 API 클라이언트용 JSON과 같은 응답으로 변환합니다. 애플리케이션에 원인이 있는 경우 Laravel은 오류를 로그에 기록하고 방문자에게 세부 정보가 노출되지 않도록 합니다.

<!-- The code your handlers call returns errors as ordinary Go code does. Only the handler, which answers the request, turns an error into a response. New applications handle errors this way with no setup. When you need to change how your application reports or renders errors, use the `Errors` option in `bootstrap/app.go`. -->
핸들러가 호출하는 코드는 일반적인 Go 코드처럼 오류를 반환합니다. 요청에 응답하는 핸들러만 오류를 응답으로 변환합니다. 새 애플리케이션은 별도의 설정 없이 이 방식으로 오류를 처리합니다. 애플리케이션이 오류를 보고하거나 렌더링하는 방식을 변경해야 할 때는 `bootstrap/app.go`의 `Errors` 옵션을 사용하세요.

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- The `APP_DEBUG` variable in your `.env` file decides how much an error response tells the visitor. With debug mode on, a server error's response shows the error's message and its Go type, and a panic's response shows its stack. With debug mode off, the response says only "Server Error": -->
`.env` 파일의 `APP_DEBUG` 변수는 오류 응답이 방문자에게 얼마나 많은 정보를 보여 줄지 결정합니다. 디버그 모드를 켜면 서버 오류 응답에 오류 메시지와 해당 Go 타입이 표시되고, 패닉 응답에는 스택이 표시됩니다. 디버그 모드를 끄면 응답에는 "Server Error"만 표시됩니다:

```ini
APP_DEBUG=true
```

<!-- Debug mode is off unless you turn it on. Whatever the setting, Laravel [logs](logging.md) the full error. -->
디버그 모드는 직접 켜지 않는 한 꺼져 있습니다. 설정에 관계없이 Laravel은 오류 전체를 [logs](logging.md).

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. An error's message can reveal a query, a file path, or a credential to your visitors.
-->
> [!WARNING]
> 프로덕션 환경에서는 항상 `APP_DEBUG`를 `false`로 설정하세요. 오류 메시지를 통해 쿼리, 파일 경로 또는 자격 증명이 방문자에게 노출될 수 있습니다.

<a name="returning-errors"></a>
<!-- ## Returning errors -->
## Returning errors

<!-- When a handler gets an error back from the code it calls, such as a failed database query, the handler passes the error to `web.Fail`. An error that doesn't choose an HTTP status is a server error, so Laravel answers with a `500` and reports the error: -->
핸들러가 호출한 코드에서 데이터베이스 쿼리 실패와 같은 오류를 반환받으면, 핸들러는 해당 오류를 `web.Fail`에 전달합니다. HTTP 상태를 지정하지 않는 오류는 서버 오류이므로, Laravel은 `500`로 응답하고 오류를 보고합니다:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

<!-- Failing with the error is better than building an error response yourself. Laravel answers a browser with a page and an API client with JSON, sends the error to your log and your error tracker, and passes every failure through your application's [error handler](#customizing-the-error-handler). -->
오류 응답을 직접 만드는 것보다 해당 오류로 실패를 처리하는 편이 낫습니다. Laravel은 브라우저에는 페이지로, API 클라이언트에는 JSON으로 응답하고, 오류를 로그와 오류 추적기로 전송하며, 모든 실패가 애플리케이션의 [error handler](#customizing-the-error-handler)를 거치도록 합니다.

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- A bare error such as `connection refused` doesn't say what your application was doing when it happened. To add that context for your logs, wrap the error with `fmt.Errorf` and `%w` before you return it: -->
`connection refused` 같은 오류만으로는 오류가 발생했을 때 애플리케이션이 무엇을 하고 있었는지 알 수 없습니다. 로그에 이러한 맥락을 추가하려면 오류를 반환하기 전에 `fmt.Errorf` 및 `%w`로 감싸세요:

```go
users, err := model.Query[models.User]().OrderBy("name").Get(r)
if err != nil {
	return web.Fail(fmt.Errorf("listing users for the directory: %w", err))
}
```

<!-- `errors.Is` and `errors.As` still find the original error inside the wrapped one, and the wrapped error keeps the original error's status. -->
`errors.Is` 및 `errors.As`는 감싼 오류 안에서도 원래 오류를 찾으며, 감싼 오류는 원래 오류의 상태를 유지합니다.

<!-- Context is for you, not your visitors. Laravel logs the whole message, but a response shows only the message of the error that chose the status. So a wrapped `404` still tells the visitor "Not Found", and your context may safely name IDs and tenants. -->
맥락은 방문자가 아닌 여러분을 위한 것입니다. Laravel은 전체 메시지를 로그에 기록하지만, 응답에는 상태를 결정한 오류의 메시지만 표시됩니다. 따라서 감싼 `404`도 방문자에게는 여전히 "Not Found"라고 알리며, 맥락에는 ID와 테넌트를 안전하게 명시할 수 있습니다.

<a name="errors-with-their-own-status"></a>
<!-- ### Errors with their own status -->
### Errors with their own status

<!-- When a failure is the visitor's to see, such as a record that doesn't exist, the response should carry a status other than `500`. The [database](database.md#handling-errors) handles the most common case for you. A query that finds no row returns a `*db.NotFoundError`, which responds with a `404`, so a handler that loads a model from its route passes the error on as it is: -->
존재하지 않는 레코드처럼 방문자에게 알려야 하는 실패라면 응답에 `500` 이외의 상태를 담아야 합니다. [database](database.md#handling-errors)는 가장 흔한 경우를 대신 처리합니다. 행을 찾지 못한 쿼리는 `*db.NotFoundError`를 반환하고, 이는 `404`로 응답하므로 라우트에서 모델을 로드하는 핸들러는 오류를 그대로 전달합니다:

```go
user, err := model.FromRoute[models.User](r, "user")
if err != nil {
	return web.Fail(err) // a 404 when no user has the ID
}
```

<!-- An error of your own chooses its status with a `StatusCode` method. For example, a store's checkout code might return an error for an expired coupon. Give that error a `StatusCode` method, and every handler that passes it to `web.Fail` answers with your status, without translating the error itself: -->
직접 만든 오류는 `StatusCode` 메서드로 상태를 결정합니다. 예를 들어 상점의 결제 코드는 만료된 쿠폰에 대해 오류를 반환할 수 있습니다. 해당 오류에 `StatusCode` 메서드를 추가하면, 오류를 `web.Fail`에 전달하는 모든 핸들러가 오류 자체를 변환할 필요 없이 지정한 상태로 응답합니다:

```go
package store

import "net/http"

// ErrCouponExpired means the coupon's end date has passed.
var ErrCouponExpired = couponExpired{}

type couponExpired struct{}

func (couponExpired) Error() string   { return "This coupon has expired." }
func (couponExpired) StatusCode() int { return http.StatusUnprocessableEntity }
```

<!-- A response with a status below `500` shows the message of the error that chose the status, so write that message for the visitor. -->
상태가 `500` 미만인 응답에는 상태를 결정한 오류의 메시지가 표시되므로, 방문자를 위한 메시지를 작성하세요.

<a name="errors-that-build-their-own-response"></a>
<!-- ### Errors that build their own response -->
### Errors that build their own response

<!-- Some failures always send the visitor to the same place. For example, when a feature requires a subscription, you might send a browser to the plans page and give an API client a `402`. An error may build its whole response by implementing `web.Responder`, so every handler that fails with the error sends the same response: -->
일부 실패는 항상 방문자를 같은 곳으로 보냅니다. 예를 들어 어떤 기능에 구독이 필요하면 브라우저를 요금제 페이지로 보내고 API 클라이언트에는 `402`를 제공할 수 있습니다. 오류는 `web.Responder`를 구현하여 전체 응답을 직접 구성할 수 있으므로, 해당 오류로 실패하는 모든 핸들러가 같은 응답을 보냅니다:

```go
package billing

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// ErrSubscriptionRequired sends the visitor to the plans page.
var ErrSubscriptionRequired = subscriptionRequired{}

type subscriptionRequired struct{}

func (subscriptionRequired) Error() string { return "a subscription is required" }

func (subscriptionRequired) Respond(r *web.Request) *web.Response {
	if r.ExpectsJSON() {
		return web.Abort(http.StatusPaymentRequired)
	}

	return web.RedirectRoute("billing.plans")
}
```

<a name="http-errors"></a>
<!-- ## HTTP errors -->
## HTTP errors

<!-- Sometimes a handler needs to stop and answer with a status directly, such as `403 Forbidden`. `web.Abort` returns the error response for a status code. For example, this handler lets only a post's author delete it: -->
때로는 핸들러가 처리를 중단하고 `403 Forbidden` 같은 상태로 직접 응답해야 합니다. `web.Abort`는 상태 코드에 해당하는 오류 응답을 반환합니다. 예를 들어 이 핸들러는 게시물 작성자만 해당 게시물을 삭제할 수 있도록 합니다:

```go
package posts

import (
	"net/http"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if post.UserID != r.User[models.User]().ID {
		return web.Abort(http.StatusForbidden)
	}

	// Delete the post...

	return web.RedirectRoute("posts.index")
}
```

<!-- The visitor sees the status's standard text, such as "Forbidden". To show a message of your own instead, use `web.Abortf`, which formats the message as `fmt.Errorf` does: -->
방문자에게는 "Forbidden"과 같은 상태의 표준 문구가 표시됩니다. 대신 원하는 메시지를 표시하려면 `web.Abortf`을 사용하세요. `fmt.Errorf`처럼 메시지의 형식을 지정합니다:

```go
return web.Abortf(http.StatusForbidden, "Only the author of %q may delete it.", post.Title)
```

<!-- If you pass an error with `%w`, Laravel keeps that error as the cause, so `errors.Is` and your log can find it. -->
`%w`로 오류를 전달하면 Laravel은 해당 오류를 원인으로 유지하므로 `errors.Is`와 로그에서 이를 찾을 수 있습니다.

<!-- `web.Abort` and `web.Abortf` return a response, so only a handler or a middleware can return them. Code below the handler, such as a function in your [business logic](structure.md#business-logic) that a job also calls, returns an `error`. For example, resolving a ticket that's already resolved is a conflict. Return `web.Errorf`, which takes the same status and message as `web.Abortf`: -->
`web.Abort`과 `web.Abortf`은 응답을 반환하므로 핸들러나 미들웨어만 이를 반환할 수 있습니다. 작업에서도 호출하는 [business logic](structure.md#business-logic)의 함수처럼 핸들러 하위의 코드는 `error`를 반환합니다. 예를 들어 이미 해결된 티켓을 해결하는 것은 충돌에 해당합니다. `web.Abortf`와 동일한 상태와 메시지를 받는 `web.Errorf`를 반환하세요:

```go
func Resolve(ctx context.Context, agent *models.User, ticket *models.Ticket) error {
	if ticket.Status == models.StatusResolved {
		return web.Errorf(http.StatusConflict, "Ticket #%d is already resolved.", ticket.ID)
	}

	// Resolve the ticket...

	return nil
}
```

<!-- The handler passes the error to `web.Fail`, as it passes any other error, and the visitor gets a `409` with the message. The error keeps its status when you wrap it with `fmt.Errorf` and `%w`. A job that calls `Resolve` gets an ordinary error, whose text is the message. -->
핸들러는 다른 오류와 마찬가지로 이 오류를 `web.Fail`에 전달하며, 방문자는 메시지와 함께 `409`를 받습니다. 오류를 `fmt.Errorf`와 `%w`로 감싸도 상태는 유지됩니다. `Resolve`를 호출하는 작업은 일반적인 오류를 받으며, 그 오류의 텍스트는 해당 메시지입니다.

<!-- An HTTP error is a status you chose, not a fault, so Laravel doesn't report it, even a `503`. When something went wrong behind the status, give the HTTP error its cause with `%w` or with a `web.Error`'s `Err` field, and Laravel reports the server error with its cause. -->
HTTP 오류는 결함이 아니라 선택한 상태이므로 Laravel은 `503`라도 보고하지 않습니다. 해당 상태의 배경에 실제 문제가 있다면 `%w` 또는 `web.Error`의 `Err` 필드로 HTTP 오류에 원인을 지정하세요. 그러면 Laravel이 서버 오류를 원인과 함께 보고합니다.

<!-- The `Err` field also gives a status to an error from a library, which has no `StatusCode` method of its own. For example, this handler answers with a `503` when the search service is down: -->
`Err` 필드는 자체 `StatusCode` 메서드가 없는 라이브러리의 오류에도 상태를 부여합니다. 예를 들어 다음 핸들러는 검색 서비스가 중단되었을 때 `503`로 응답합니다:

```go
results, err := store.SearchPosts(r, r.String("q"))
if err != nil {
	return web.Fail(&web.Error{Status: http.StatusServiceUnavailable, Err: err})
}
```

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- When you answer with a `503` during maintenance, you may want to tell clients when to try again with a `Retry-After` header. Chain `WithHeader` onto the error's response, and Laravel sends the header with the error page or JSON: -->
유지보수 중에 `503`로 응답할 때 `Retry-After` 헤더로 클라이언트에 다시 시도할 시점을 알려주고 싶을 수 있습니다. 오류 응답에 `WithHeader`를 연결하면 Laravel이 오류 페이지나 JSON과 함께 헤더를 전송합니다:

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<!-- Code below the handler returns an error rather than a response, so that code puts the header on the error itself. For example, an export function might limit how often a user may export their data. Build a `web.Error` and set its `Header` field, and the handler passes the error to `web.Fail` as usual: -->
핸들러 하위의 코드는 응답 대신 오류를 반환하므로 오류 자체에 헤더를 설정합니다. 예를 들어 내보내기 함수에서 사용자가 데이터를 내보낼 수 있는 빈도를 제한할 수 있습니다. `web.Error`를 만들고 `Header` 필드를 설정하면 핸들러가 평소처럼 오류를 `web.Fail`에 전달합니다:

```go
return &web.Error{
	Status:  http.StatusTooManyRequests,
	Message: "You've already exported your data this minute. Try again shortly.",
	Header:  http.Header{"Retry-After": {"60"}},
}
```

<!-- Outside debug mode, a server error's response always says "Server Error", so give a `Message` only to an error with a status below `500`. -->
디버그 모드가 아닐 때 서버 오류 응답에는 항상 "Server Error"가 표시되므로, 상태가 `500` 미만인 오류에만 `Message`을 지정하세요.

<a name="invalid-input"></a>
<!-- ## Invalid input -->
## Invalid input

<!-- When input fails [validation](validation.md), or is the wrong type for [`r.Bind`](requests.md#binding-input-to-a-struct), you get a `web.InputError` that names each field and what is wrong with it. Pass the error to `web.Fail` as you would any other error. -->
입력이 [validation](validation.md)을 통과하지 못하거나 [`r.Bind`](requests.md#binding-input-to-a-struct)에 맞지 않는 타입이면, 각 필드의 이름과 문제를 명시하는 `web.InputError`를 받게 됩니다. 다른 오류와 마찬가지로 이 오류를 `web.Fail`에 전달하세요.

<!-- Sometimes your handler finds a problem that rules can't express, such as an email address that's already registered with another team. To reject the field yourself, return `web.Invalid` with the field's name and its message: -->
때로는 핸들러가 다른 팀에 이미 등록된 이메일 주소처럼 규칙으로 표현할 수 없는 문제를 발견합니다. 직접 필드를 거부하려면 필드 이름과 해당 메시지를 담아 `web.Invalid`을 반환하세요:

```go
return web.Invalid("email", "That email is already registered.")
```

<!-- A client that expects JSON receives a `422` with the messages by field, in the shape that Laravel's frontend libraries read: -->
JSON을 기대하는 클라이언트는 Laravel의 프런트엔드 라이브러리가 읽는 형식으로 필드별 메시지가 담긴 `422`을 받습니다:

```json
{
    "message": "That email is already registered.",
    "errors": {
        "email": ["That email is already registered."]
    }
}
```

<!-- A browser form on a route with a session redirects back to the page it came from. Laravel puts the errors and the form's input in the session, so the form can [show the errors and old input](validation.md#errors-and-old-input). To learn more about rejecting input from a handler, check out the validation guide's section on [adding errors after validation](validation.md#adding-errors-after-validation). -->
세션이 있는 라우트의 브라우저 폼은 이전 페이지로 다시 리디렉션됩니다. Laravel은 오류와 폼 입력을 세션에 저장하므로 폼에서 [show the errors and old input](validation.md#errors-and-old-input)할 수 있습니다. 핸들러에서 입력을 거부하는 방법을 자세히 알아보려면 유효성 검사 가이드의 [adding errors after validation](validation.md#adding-errors-after-validation) 섹션을 확인하세요.

<a name="failures-and-expected-outcomes"></a>
<!-- ## Failures and expected outcomes -->
## Failures and expected outcomes

<!-- Return an error only when your application can't answer the request. An outcome your application expects, such as a search with no results or an empty cart, is a normal response, so build that response and return it. -->
애플리케이션이 요청에 응답할 수 없을 때만 오류를 반환하세요. 검색 결과가 없거나 장바구니가 비어 있는 것처럼 애플리케이션이 예상하는 결과는 정상적인 응답이므로, 해당 응답을 구성하여 반환하세요.

<!-- Laravel treats errors differently depending on their status: -->
Laravel은 오류의 상태에 따라 오류를 다르게 처리합니다:

<!--
- An error whose status is `5xx`, such as `500` or `503`, is a failure. Laravel reports the failure, and outside debug mode it hides the failure's message from visitors.
- An error with any other status, usually a `4xx` client status such as `404`, `403`, or `422`, is an expected outcome. Laravel doesn't report the error, and shows its message to the visitor.

<a name="reporting-and-carrying-on"></a>
-->
- `500` 또는 `503`처럼 상태가 `5xx`인 오류는 실패입니다. Laravel은 실패를 보고하며, 디버그 모드가 아닐 때는 방문자에게 실패 메시지를 숨깁니다.
- 그 외의 상태를 가진 오류는 예상된 결과이며, 일반적으로 `404`, `403` 또는 `422` 같은 `4xx` 클라이언트 상태입니다. Laravel은 이 오류를 보고하지 않으며, 방문자에게 해당 메시지를 표시합니다.

<a name="reporting-and-carrying-on"></a>
<!-- ### Reporting and carrying on -->
### Reporting and carrying on

<!-- Sometimes a failure shouldn't fail the whole request. For example, if the search index can't be updated, the post is still saved, but you want to know that indexing failed. `r.Report` logs the error and passes it to your [report hook](#reporting-errors), and then the handler carries on. `r.Report` reports only the errors that `web.Fail` would report, so reporting a `404` does nothing: -->
때로는 어떤 작업이 실패하더라도 요청 전체가 실패해서는 안 됩니다. 예를 들어 검색 인덱스를 업데이트할 수 없어도 게시물은 저장되지만, 인덱싱이 실패했다는 사실은 알아야 합니다. `r.Report`는 오류를 로그에 기록하고 [report hook](#reporting-errors)에 전달하며, 핸들러는 계속 실행됩니다. `r.Report`는 `web.Fail`가 보고할 오류만 보고하므로, `404`를 보고해도 아무 일도 일어나지 않습니다:

```go
if err := store.IndexPost(r, post); err != nil {
	r.Report(fmt.Errorf("indexing post %d for search: %w", post.ID, err))
}

return web.Created(post)
```

<!-- Code below the handler, such as a job or a function that a handler and a command both call, has a `ctx` rather than a request. That code reports with `laravel.Report`, which works in a request, a job, a command, a listener, or a scheduled task: -->
작업이나 핸들러와 명령이 모두 호출하는 함수처럼 핸들러 하위의 코드에는 요청 대신 `ctx`가 있습니다. 이 코드는 `laravel.Report`로 오류를 보고하며, 이는 요청, 작업, 명령, 리스너 또는 예약된 작업에서 사용할 수 있습니다:

```go
package store

import (
	"context"
	"fmt"

	laravel "github.com/laravel/go-framework"

	"app/models"
)

func Publish(ctx context.Context, post *models.Post) error {
	// Publish the post...

	if err := IndexPost(ctx, post); err != nil {
		laravel.Report(ctx, fmt.Errorf("indexing post %d for search: %w", post.ID, err))
	}

	return nil
}
```

<a name="panics"></a>
<!-- ### Panics -->
### Panics

<!-- Laravel recovers a panic in a handler or a middleware, answers with a `500`, and reports a `*web.PanicError` that holds the panic's value and its stack. The server keeps serving other requests. -->
Laravel은 핸들러나 미들웨어에서 발생한 패닉을 복구하고, `500`으로 응답하며, 패닉의 값과 스택을 담은 `*web.PanicError`를 보고합니다. 서버는 다른 요청을 계속 처리합니다.

<!-- Laravel doesn't recover a panic in a goroutine that you start yourself, so that panic ends the process. Recover in any goroutine whose work may panic, or start the work with [`r.Background`](context.md#background-work). -->
Laravel은 직접 시작한 고루틴에서 발생한 패닉을 복구하지 않으므로, 해당 패닉은 프로세스를 종료합니다. 패닉이 발생할 수 있는 작업을 수행하는 고루틴에서는 패닉을 복구하거나, [`r.Background`](context.md#background-work)로 작업을 시작하세요.

<!-- Even so, panic only for a bug, such as an index that can't be out of range. For anything that can happen while your application runs correctly, return an error. -->
그렇더라도 범위를 벗어날 수 없는 인덱스와 같은 버그에 대해서만 패닉을 발생시키세요. 애플리케이션이 정상적으로 실행되는 동안 발생할 수 있는 모든 상황에 대해서는 오류를 반환하세요.

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- Laravel renders each error in the form the client asked for. A request that [expects JSON](requests.md#content-negotiation) receives an object with a `message`: -->
Laravel은 클라이언트가 요청한 형식으로 각 오류를 렌더링합니다. [expects JSON](requests.md#content-negotiation)인 요청은 `message`가 포함된 객체를 받습니다:

```json
{
    "message": "Not Found"
}
```

<!-- Every other request receives a small HTML page with the status and the message. For a server error outside debug mode, both forms say "Server Error" and nothing more. -->
그 외의 모든 요청은 상태와 메시지가 포함된 작은 HTML 페이지를 받습니다. 디버그 모드가 아닐 때 발생하는 서버 오류의 경우, 두 형식 모두 "Server Error"만 표시합니다.

<!-- To show error pages in your application's own design, add a view for a status in `resources/views/errors`, such as `errors/404.html`, or a view for a whole class of statuses, such as `errors/5xx.html`. To learn more, check out the views guide's section on [error pages](views.md#error-pages). -->
애플리케이션 고유의 디자인으로 오류 페이지를 표시하려면 `resources/views/errors`에 `errors/404.html`처럼 특정 상태에 대한 뷰를 추가하거나, `errors/5xx.html`처럼 상태 분류 전체에 대한 뷰를 추가하세요. 자세한 내용은 뷰 가이드의 [error pages](views.md#error-pages) 섹션을 참고하세요.

<!-- If your application uses Inertia, you may render errors as a page component instead, by naming the component in the Inertia middleware's `ErrorPage` field. To learn more, check out the Inertia guide's section on [error pages](inertia.md#error-pages). For any other change, [render errors yourself](#rendering-errors). -->
애플리케이션에서 Inertia를 사용한다면 Inertia 미들웨어의 `ErrorPage` 필드에 컴포넌트 이름을 지정하여 오류를 페이지 컴포넌트로 렌더링할 수도 있습니다. 자세한 내용은 Inertia 가이드의 [error pages](inertia.md#error-pages) 섹션을 참고하세요. 그 밖의 변경 사항은 [render errors yourself](#rendering-errors).

<a name="customizing-the-error-handler"></a>
<!-- ## Customizing the error handler -->
## Customizing the error handler

<!-- To customize how your application reports and renders errors, set the `Errors` option in `bootstrap/app.go`. Each field of `web.Errors` is optional, and you may set only the ones you need. This example sets all four of its functions: -->
애플리케이션이 오류를 보고하고 렌더링하는 방식을 사용자 지정하려면 `bootstrap/app.go`에서 `Errors` 옵션을 설정하세요. `web.Errors`의 각 필드는 선택 사항이므로 필요한 필드만 설정할 수 있습니다. 다음 예제에서는 네 가지 함수를 모두 설정합니다:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/web"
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

<!-- The sections below define each function in the `bootstrap` package. -->
아래 섹션에서는 `bootstrap` 패키지의 각 함수를 정의합니다.

<a name="reporting-errors"></a>
<!-- ### Reporting errors -->
### Reporting errors

<!-- Laravel reports server errors, which are those with a status of `500` or above, and doesn't report client errors such as a `404`. Laravel also skips an [HTTP error](#http-errors) without a cause, because the handler chose that status on purpose, and an error caused by the visitor leaving, such as a query that [stopped with the request](context.md#when-a-request-ends). -->
Laravel은 상태가 `500` 이상인 서버 오류를 보고하며, `404` 같은 클라이언트 오류는 보고하지 않습니다. 또한 핸들러가 의도적으로 해당 상태를 선택한 것이므로 원인이 없는 [HTTP error](#http-errors)도 건너뛰며, [stopped with the request](context.md#when-a-request-ends) 쿼리처럼 방문자가 떠나면서 발생한 오류도 건너뜁니다.

<!-- To report an error, Laravel logs it at the `error` level, then calls your `Report` function with the error and the context it was reported in. Your `Report` function is where you send the error to an error tracker. During a request, the context is the `*web.Request` itself, so you may read the request's route. An error that `laravel.Report` reports from a job or a command has no request, and neither does the error that a [command](console.md#exit-status) fails with, which Laravel reports too: -->
오류를 보고할 때 Laravel은 `error` 수준으로 로그를 기록한 다음, 해당 오류와 오류가 보고된 컨텍스트를 전달하여 `Report` 함수를 호출합니다. `Report` 함수는 오류를 오류 추적 도구로 보내는 곳입니다. 요청 중에는 컨텍스트가 `*web.Request` 자체이므로 요청의 라우트를 읽을 수 있습니다. `laravel.Report`이 작업이나 명령에서 보고하는 오류에는 요청이 없으며, [command](console.md#exit-status)이 실패할 때 발생하는 오류에도 요청이 없습니다. Laravel은 이 오류도 보고합니다:

```go
func reportError(ctx context.Context, err error) {
	if r, ok := ctx.(*web.Request); ok {
		// Tag the error with r.Route().Name...
	}

	// Send err to your error tracker, tagged with web.RequestID(ctx)...
}
```

<!-- A Go error carries no stack trace. To help you find where a failure happened, Laravel adds a `location` field to the log line, holding the file and line where a handler or middleware called `web.Fail`, `web.Abort`, or `web.Abortf`. A panic's log line has its whole stack instead: -->
Go 오류에는 스택 트레이스가 포함되지 않습니다. 실패가 발생한 위치를 찾는 데 도움이 되도록 Laravel은 로그 줄에 `location` 필드를 추가합니다. 이 필드에는 핸들러나 미들웨어가 `web.Fail`, `web.Abort` 또는 `web.Abortf`을 호출한 파일과 줄이 담깁니다. 패닉의 로그 줄에는 대신 전체 스택이 포함됩니다:

```text
level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="ignoring-errors"></a>
<!-- ### Ignoring errors -->
### Ignoring errors

<!-- Sometimes you may want to keep a server error out of your logs and your error tracker, such as a failure from a search service that you already monitor elsewhere. Return `true` from `Ignore` for each error that Laravel shouldn't report. The visitor still receives the error response: -->
다른 곳에서 이미 모니터링하는 검색 서비스의 실패처럼, 서버 오류를 로그와 오류 추적 도구에 남기고 싶지 않을 때가 있습니다. Laravel이 보고하지 않아야 하는 각 오류에 대해 `Ignore`에서 `true`를 반환하세요. 방문자는 여전히 오류 응답을 받습니다:

```go
func ignoreError(err error) bool {
	return errors.Is(err, store.ErrSearchUnavailable)
}
```

<a name="rendering-errors"></a>
<!-- ### Rendering errors -->
### Rendering errors

<!-- `Render` returns the response for an error, or `nil` to let Laravel render the error. Laravel calls `Render` for every error, including a `404` for a path that no route matches. For example, say your blog moved to its own domain. This function redirects the old `/blog/` addresses to the new domain and leaves every other error to Laravel: -->
`Render`는 오류에 대한 응답을 반환하거나, Laravel이 오류를 렌더링하도록 `nil`을 반환합니다. Laravel은 어떤 라우트와도 일치하지 않는 경로의 `404`을 포함하여 모든 오류에 대해 `Render`를 호출합니다. 예를 들어 블로그가 자체 도메인으로 이전했다고 가정해 보겠습니다. 이 함수는 기존 `/blog/` 주소를 새 도메인으로 리디렉션하고 나머지 모든 오류는 Laravel에 맡깁니다:

```go
import (
	"net/http"
	"strings"
)

func renderError(r *web.Request, err error) *web.Response {
	if web.StatusOf(err) == http.StatusNotFound && strings.HasPrefix(r.URL.Path, "/blog/") {
		return web.Redirect("https://blog.example.com" + strings.TrimPrefix(r.URL.Path, "/blog"))
	}

	return nil
}
```

<!-- `web.StatusOf` returns the status an error responds with, such as `404` for a missing record or `500` for a plain error. When `Render` builds a page of its own, show `web.PublicMessage(r, err)` rather than `err.Error()`. Like Laravel's own error page, `web.PublicMessage` leaves out the context you wrapped around the error, and returns "Server Error" for a server error outside debug mode. -->
`web.StatusOf`는 오류 응답의 상태 코드를 반환합니다. 예를 들어 레코드가 없으면 `404`, 일반 오류이면 `500`를 반환합니다. `Render`에서 자체 페이지를 만들 때는 `err.Error()` 대신 `web.PublicMessage(r, err)`를 표시하세요. Laravel 자체 오류 페이지와 마찬가지로 `web.PublicMessage`는 오류를 감싸며 추가한 컨텍스트를 제외하고, 디버그 모드가 아닐 때 서버 오류에 대해 "Server Error"를 반환합니다.

<a name="adjusting-every-error-response"></a>
<!-- ### Adjusting every error response -->
### Adjusting every error response

<!-- Laravel calls `Respond` with every error response, whether `Render` built the response or Laravel did, and sends the response that `Respond` returns. Use `Respond` for a change that applies to every error response. For example, this function adds a header that keeps browsers and proxies from caching error pages: -->
Laravel은 `Render`이 응답을 만들었든 Laravel이 만들었든 모든 오류 응답에 대해 `Respond`를 호출하고, `Respond`가 반환한 응답을 전송합니다. 모든 오류 응답에 적용할 변경에는 `Respond`를 사용하세요. 예를 들어 다음 함수는 브라우저와 프록시가 오류 페이지를 캐시하지 못하도록 하는 헤더를 추가합니다:

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	return res.WithHeader("Cache-Control", "no-store")
}
```

<!-- `Respond` may also return a new response, such as a redirect. If that response fails to finish, such as a redirect to a URL that isn't valid, Laravel sends the error's own response instead. -->
`Respond`는 리디렉션과 같은 새 응답을 반환할 수도 있습니다. 유효하지 않은 URL로 리디렉션하는 경우처럼 해당 응답을 완료하지 못하면 Laravel은 대신 오류 자체의 응답을 전송합니다.

<!-- If your application uses Inertia, you may also use `Respond` to send visitors whose page expired back to their form with a message, instead of showing the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
애플리케이션에서 Inertia를 사용하는 경우 `Respond`를 사용하여 페이지가 만료된 방문자에게 `419` 페이지를 표시하는 대신 메시지와 함께 원래 폼으로 돌려보낼 수도 있습니다. 자세한 내용은 Inertia 가이드의 [expired pages](inertia.md#expired-pages) 섹션을 확인하세요.

<a name="keeping-input-out-of-old-input"></a>
<!-- ### Keeping input out of old input -->
### Keeping input out of old input

<!-- When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To keep other sensitive fields out of the session, such as a card number, list them in the `Errors` option's `DontFlash` field. Name a nested field with dots between its levels: -->
유효하지 않은 폼이 이전 페이지로 리디렉션될 때 Laravel은 제출된 필드를 세션에 [old input](validation.md#errors-and-old-input)로 플래시 저장합니다. Laravel은 `password`, `password_confirmation`, `current_password`를 절대 플래시 저장하지 않습니다. 카드 번호와 같은 다른 민감한 필드가 세션에 저장되지 않도록 하려면 `Errors` 옵션의 `DontFlash` 필드에 나열하세요. 중첩 필드의 이름은 각 계층 사이에 점을 넣어 지정하세요:

```go
Errors: web.Errors{
	DontFlash: []string{"ssn", "card.number", "card.cvc"},
},
```

<!-- When you flash input yourself with `WithInput` on a [redirect](responses.md#redirecting-with-flashed-session-data), Laravel leaves out the same fields. -->
[redirect](responses.md#redirecting-with-flashed-session-data)에서 `WithInput`를 사용하여 직접 입력값을 플래시 저장할 때도 Laravel은 동일한 필드를 제외합니다.

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- The [test client](testing.md) returns an error response as it returns any other response, so you may assert on its status and body. The application under test runs in debug mode and logs to the test, so when a request fails with a `500` you didn't expect, the test's output shows the error that caused it: -->
[test client](testing.md)는 다른 응답과 마찬가지로 오류 응답을 반환하므로 상태 코드와 본문을 검증할 수 있습니다. 테스트 대상 애플리케이션은 디버그 모드로 실행되고 테스트에 로그를 기록하므로, 요청이 예상하지 못한 `500`로 실패하면 테스트 출력에 원인이 된 오류가 표시됩니다:

```go
package feature_test

import (
	"net/http"
	"net/url"
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
	"app/store"
	"app/tests"
)

func TestAMissingUserIsNotFound(t *testing.T) {
	client := tests.New(t)

	client.Get("/users/999").AssertNotFound()

	client.GetJSON("/api/users/999").
		AssertNotFound().
		AssertJSON(map[string]any{"message": "Not Found"})
}

func TestARegisteredEmailIsRejected(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/users", map[string]string{"email": "taylor@example.com"}).
		AssertInvalid("email")
}
```

<!-- A test response also keeps the error it was rendered from and the errors its request reported, so you may assert on the error itself rather than on the page's text. For example, say your `/checkout` handler fails with `store.ErrCardDeclined` when a card is declined. `AssertError` checks the response's error with `errors.Is`. `AssertReported` checks that the request reported a matching error, including one passed to `r.Report`, and `AssertNothingReported` checks that the request reported no errors at all: -->
테스트 응답은 렌더링의 바탕이 된 오류와 해당 요청이 보고한 오류도 보관하므로 페이지의 텍스트 대신 오류 자체를 검증할 수 있습니다. 예를 들어 카드가 거절되었을 때 `/checkout` 핸들러가 `store.ErrCardDeclined` 오류로 실패한다고 가정해 보겠습니다. `AssertError`는 `errors.Is`를 사용하여 응답의 오류를 확인합니다. `AssertReported`는 `r.Report`에 전달된 오류를 포함하여 요청이 일치하는 오류를 보고했는지 확인하고, `AssertNothingReported`는 요청이 오류를 전혀 보고하지 않았는지 확인합니다:

```go
func TestADeclinedCardIsAPaymentError(t *testing.T) {
	client := tests.New(t)

	client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
		AssertStatus(http.StatusPaymentRequired).
		AssertError(store.ErrCardDeclined).
		AssertNothingReported()
}
```

<!-- When `laravel.Report` reports an error outside a request, such as from a job that the test runs with `client.Attempt`, no response holds that error. Check for the error on the client instead, which records every error the application reported during the test: -->
`laravel.Report`가 요청 외부에서 오류를 보고하는 경우(예: 테스트가 `client.Attempt`로 실행하는 작업에서 오류를 보고하는 경우), 해당 오류를 담고 있는 응답은 없습니다. 대신 테스트 중 애플리케이션이 보고한 모든 오류를 기록하는 클라이언트에서 오류를 확인하세요:

```go
client.Attempt(jobs.PublishPost{PostID: post.ID}).AssertSucceeded()
client.AssertReported(search.ErrUnavailable)
```

<!-- To check an error's type and fields, use `AssertErrorWhere`, which finds the error as `errors.AsType` does. For example, if the handler wraps the declined card in a `*store.DeclinedError` with a `Reason` field, this test checks the reason. `AssertNotReported` checks that the request didn't report a matching error, such as an error your application handles as an expected outcome: -->
오류의 타입과 필드를 확인하려면 `AssertErrorWhere`를 사용하세요. 이는 `errors.AsType`와 같은 방식으로 오류를 찾습니다. 예를 들어 핸들러가 거절된 카드를 `Reason` 필드가 있는 `*store.DeclinedError`로 감싸는 경우, 이 테스트는 그 사유를 확인합니다. `AssertNotReported`는 애플리케이션이 예상된 결과로 처리하는 오류와 같은, 일치하는 오류를 요청이 보고하지 않았는지 확인합니다:

```go
client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
	AssertErrorWhere(func(err *store.DeclinedError) bool { return err.Reason == "insufficient funds" }).
	AssertNotReported(store.ErrCardDeclined)
```

<!-- `AssertReportedWhere` checks the type and fields of a reported error, as `AssertErrorWhere` does for the response's error. If you'd like to write a check of your own, the response's `Cause` field holds the error it was rendered from, and its `Reported` field holds every error the request reported. -->
`AssertReportedWhere`는 보고된 오류의 타입과 필드를 확인하며, 이는 `AssertErrorWhere`가 응답의 오류에 대해 수행하는 작업과 같습니다. 직접 확인 로직을 작성하려면, 응답의 `Cause` 필드에 해당 응답을 렌더링하는 데 사용된 오류가 담겨 있고, `Reported` 필드에는 요청이 보고한 모든 오류가 담겨 있다는 점을 참고하세요.

<!-- To test what visitors see in production, turn debug mode off in the test's [configuration](configuration.md#configuration-in-tests): -->
프로덕션에서 방문자에게 표시되는 내용을 테스트하려면 테스트의 [configuration](configuration.md#configuration-in-tests)에서 디버그 모드를 끄세요:

```go
func TestServerErrorsHideTheirDetails(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Debug = false

	client := laraveltest.New(t, options)

	client.Get("/reports/broken").
		AssertStatus(500).
		AssertSee("Server Error").
		AssertDontSee("connection refused")
}
```
