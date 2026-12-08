<!-- # Rate limiting -->
# Rate limiting

<!--
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sooner or later, a client asks more of your application than it should. A bot guesses passwords on your login form, or one busy API client slows the site down for everyone else. A rate limit allows each client a number of attempts within a span of time, such as 60 requests a minute, and turns away the attempts over it. -->
언젠가는 클라이언트가 애플리케이션에 과도한 요청을 보내게 됩니다. 봇이 로그인 폼에서 비밀번호를 추측하거나, 요청이 많은 API 클라이언트 하나가 다른 모든 사용자의 사이트 이용 속도를 떨어뜨릴 수 있습니다. 속도 제한은 각 클라이언트에 분당 60개의 요청과 같이 일정 시간 동안 정해진 횟수의 시도를 허용하고, 이를 초과하는 시도는 거부합니다.

<!-- Laravel gives you two ways to apply a limit. The `middleware.Throttle` middleware limits the requests to a route, and the functions in the `rate` package limit any piece of code, such as a handler that posts comments or a job that calls another service's API. -->
Laravel은 제한을 적용하는 두 가지 방법을 제공합니다. `middleware.Throttle` 미들웨어는 라우트로 들어오는 요청을 제한하고, `rate` 패키지의 함수는 댓글을 게시하는 핸들러나 다른 서비스의 API를 호출하는 작업과 같은 임의의 코드에 제한을 적용합니다.

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel counts attempts in your application's [cache](cache.md). The `memory` store keeps counts in one process, so when you run more than one server, use the `database` or `redis` store so that every server shares the counts. The `discard` store keeps no counts, so with the `discard` store, Laravel throttles nothing. -->
Laravel은 애플리케이션의 [cache](cache.md)에서 시도 횟수를 집계합니다. `memory` 저장소는 하나의 프로세스에서 횟수를 유지하므로, 서버를 두 대 이상 실행할 때는 모든 서버가 횟수를 공유하도록 `database` 또는 `redis` 저장소를 사용하세요. `discard` 저장소는 횟수를 유지하지 않으므로, `discard` 저장소를 사용하면 Laravel은 아무것도 제한하지 않습니다.

<a name="defining-limits"></a>
<!-- ## Defining limits -->
## Defining limits

<!-- Every limit is a `rate.Limit`, which allows a number of attempts within a span of time. The `rate` package has a function for each common span, and `rate.Per` takes any span you need: -->
모든 제한은 `rate.Limit`이며, 일정 시간 동안 정해진 횟수의 시도를 허용합니다. `rate` 패키지는 일반적으로 사용하는 각 시간 간격에 해당하는 함수를 제공하며, `rate.Per`에는 필요한 시간 간격을 지정할 수 있습니다:

```go
import (
	"time"

	"github.com/laravel/go-framework/rate"
)

rate.PerSecond(10)
rate.PerMinute(60)
rate.PerHour(1000)
rate.PerDay(10000)
rate.Per(100, 5*time.Minute)
```

<!-- A limit doesn't reset all at once at the end of each span. Instead, a client may use all of a limit's attempts at once, then gets them back one at a time. For example, a client that makes 60 requests to a `PerMinute(60)` route in a few seconds may make its next request about a second later, and one more each second after that. -->
제한은 각 시간 간격이 끝날 때 한꺼번에 초기화되지 않습니다. 대신 클라이언트는 제한에서 허용하는 시도 횟수를 한꺼번에 모두 사용한 뒤, 한 번씩 돌려받을 수 있습니다. 예를 들어, 몇 초 안에 `PerMinute(60)` 라우트로 60개의 요청을 보낸 클라이언트는 약 1초 후에 다음 요청을 보낼 수 있고, 그 이후에는 매초 하나씩 더 보낼 수 있습니다.

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit how often clients may call a route, attach a `middleware.Throttle` to the route in your route file. For example, this route allows each client to post 60 messages a minute: -->
클라이언트가 라우트를 호출할 수 있는 빈도를 제한하려면 라우트 파일에서 해당 라우트에 `middleware.Throttle`를 연결하세요. 예를 들어, 이 라우트는 각 클라이언트가 분당 60개의 메시지를 게시하도록 허용합니다:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/routing"

	"app/handlers/messages"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Post("/messages", messages.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60)})
}
```

<!-- Because `Throttle` is ordinary [middleware](middleware.md), you may also attach it to a group of routes. To limit every route in your API, append a throttle to the `api` middleware group in `bootstrap/app.go`: -->
`Throttle`는 일반적인 [middleware](middleware.md)이므로 라우트 그룹에도 연결할 수 있습니다. API의 모든 라우트를 제한하려면 `bootstrap/app.go`의 `api` 미들웨어 그룹에 스로틀을 추가하세요:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.API.Append(middleware.Throttle{Limit: rate.PerMinute(60)})
},
```

<!-- Routes with the same limit share each client's count. For example, a client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `PerMinute(60)`. To give a route a count of its own, name a bucket for the route's throttle: -->
제한이 같은 라우트는 각 클라이언트의 요청 횟수를 공유합니다. 예를 들어 위의 `/messages`에 60번 요청한 클라이언트는 `PerMinute(60)`로 제한된 다른 모든 라우트에서도 더 이상 요청할 수 없습니다. 라우트의 요청 횟수를 별도로 집계하려면 해당 라우트의 스로틀에 버킷 이름을 지정하세요:

```go
route.Post("/uploads", uploads.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60), Bucket: "uploads"})
```

<!-- If a route sits in several groups that each have a throttle, every throttle counts the request. To keep a group's throttle off one route, such as a health check that your monitoring service polls, call [`Without`](middleware.md#excluding-middleware) on the route: -->
라우트가 각각 스로틀이 있는 여러 그룹에 속해 있으면 모든 스로틀이 해당 요청을 집계합니다. 모니터링 서비스가 주기적으로 조회하는 상태 확인 라우트처럼 특정 라우트에 그룹의 스로틀을 적용하지 않으려면 해당 라우트에서 [`Without`](middleware.md#excluding-middleware)를 호출하세요:

```go
route.Get("/status", status.Show).Without(middleware.Throttle{})
```

<a name="who-a-throttle-counts"></a>
<!-- ### Who a throttle counts -->
### Who a throttle counts

<!-- A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest's requests by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report the address. If your application runs behind a load balancer, add the balancer to your trusted proxies. Otherwise, every guest's requests count as the balancer's. -->
스로틀은 기기나 IP 주소에 관계없이 로그인한 각 사용자의 요청을 합산합니다. 게스트의 요청은 [trusted proxies](middleware.md#trusting-proxies)가 보고하는 IP 주소별로 집계합니다. 애플리케이션이 로드 밸런서 뒤에서 실행된다면 해당 로드 밸런서를 신뢰할 수 있는 프록시에 추가하세요. 그렇지 않으면 모든 게스트의 요청이 로드 밸런서의 요청으로 집계됩니다.

<!-- The logged-in user comes from the session, or from a [request guard](authentication.md#authenticating-requests-without-a-session), such as the `apitokens.User` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `auth.Via`. Otherwise the throttle runs first and counts every request by IP address: -->
로그인한 사용자는 세션에서 가져오거나, API 토큰을 읽는 `apitokens.User` 가드와 같은 [request guard](authentication.md#authenticating-requests-without-a-session)에서 가져옵니다. 요청 가드는 자체 미들웨어에서 사용자를 인증하므로 스로틀을 `auth.Via` 뒤에 배치하세요. 그렇지 않으면 스로틀이 먼저 실행되어 모든 요청을 IP 주소별로 집계합니다:

```go
route.Middleware(auth.Via(apitokens.User), middleware.Throttle{Limit: rate.PerMinute(60)}).
	Get("/me", users.Me)
```

<a name="several-limits"></a>
<!-- ### Several limits -->
### Several limits

<!-- Sometimes one span isn't enough. For example, an export route might allow bursts of 10 exports a minute, but no more than 100 a day. List the other limits in `And`, and a request reaches the handler only when it's within every limit: -->
때로는 하나의 시간 구간만으로는 충분하지 않습니다. 예를 들어 내보내기 라우트는 분당 10회의 내보내기가 몰리는 것은 허용하되, 하루에 100회를 초과하지 않도록 할 수 있습니다. 추가 제한을 `And`에 나열하면 요청이 모든 제한 이내에 있을 때만 핸들러에 도달합니다:

```go
route.Prefix("/exports").
	Middleware(middleware.Throttle{Limit: rate.PerMinute(10), And: []rate.Limit{rate.PerDay(100)}}).
	Group(func(route *routing.Router) {
		// ...
	})
```

<a name="one-limit-for-every-client"></a>
<!-- ### One limit for every client -->
### One limit for every client

<!-- Sometimes a limit should protect your whole application rather than each client, such as a cap on sign-ups across all of your traffic. To count every client's requests together, set `Global`. Give the throttle a bucket too, so that it doesn't share its count with another route's global throttle. For example, this route allows 1,000 sign-ups a minute in total, whoever makes them: -->
때로는 전체 트래픽의 가입 횟수 상한처럼 각 클라이언트가 아닌 애플리케이션 전체를 보호하는 제한이 필요합니다. 모든 클라이언트의 요청을 합산하려면 `Global`를 설정하세요. 다른 라우트의 전역 스로틀과 요청 횟수를 공유하지 않도록 스로틀에 버킷도 지정하세요. 예를 들어 이 라우트는 누가 가입하든 분당 총 1,000회의 가입을 허용합니다:

```go
route.Post("/signups", signups.Store).
	Middleware(middleware.Throttle{Limit: rate.PerMinute(1000), Bucket: "signups", Global: true})
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- When the right limit depends on who's calling, such as higher quotas on paid plans, write a [middleware](middleware.md#defining-middleware) that builds a `Throttle` for each request and calls its `Handle` method. For example, say your API clients send a key, and each key's plan allows a number of requests a minute. This middleware counts each key's requests together, from whichever IP address they come, and gives requests without a valid key a lower limit: -->
유료 요금제에 더 높은 할당량을 제공하는 경우처럼 호출자에 따라 적절한 제한이 달라진다면, 요청마다 `Throttle`를 만들고 해당 객체의 `Handle` 메서드를 호출하는 [middleware](middleware.md#defining-middleware)를 작성하세요. 예를 들어 API 클라이언트가 키를 보내고 각 키의 요금제에 따라 분당 일정 횟수의 요청이 허용된다고 가정해 보겠습니다. 이 미들웨어는 요청이 어떤 IP 주소에서 오든 각 키의 요청을 합산하며, 유효한 키가 없는 요청에는 더 낮은 제한을 적용합니다:

```go
package apikeys

import (
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/web"

	"app/store"
)

func Throttle(r *web.Request, next web.Next) *web.Response {
	key, err := store.FindAPIKey(r, r.BearerToken())
	if err != nil {
		return middleware.Throttle{Limit: rate.PerMinute(10)}.Handle(r, next)
	}

	throttle := middleware.Throttle{
		Limit:  rate.PerMinute(key.RequestsPerMinute),
		Bucket: "api-key:" + key.ID,
		Global: true,
	}

	return throttle.Handle(r, next)
}
```

<!-- `apikeys.Throttle` is a plain function, so wrap it in `web.MiddlewareFunc` when you attach it to your routes: -->
`apikeys.Throttle`는 일반 함수이므로 라우트에 연결할 때 `web.MiddlewareFunc`로 감싸세요:

```go
route.Middleware(web.MiddlewareFunc(apikeys.Throttle)).Group(func(route *routing.Router) {
	route.Get("/projects", projects.Index)
	route.Post("/projects", projects.Store)
})
```

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- Every response from a throttled route tells the client the route's limit and how many requests the client has left: -->
요청 빈도가 제한된 라우트의 모든 응답은 클라이언트에게 해당 라우트의 제한과 남은 요청 수를 알려줍니다:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- A request over the limit never reaches your handler. Instead, Laravel responds with `429 Too Many Requests` and a `Retry-After` header, which gives the number of seconds until the client may try again. -->
제한을 초과한 요청은 핸들러에 도달하지 않습니다. 대신 Laravel은 `429 Too Many Requests`과 `Retry-After` 헤더로 응답하며, 이 헤더는 클라이언트가 다시 시도할 수 있을 때까지 남은 초 수를 알려줍니다.

<!-- The `429` comes from a `*rate.TooManyAttempts` [error](errors.md), so Laravel renders it as JSON for requests that expect JSON, and as an error page otherwise. To show a page of your own, such as one that tells the visitor how long to wait, check for the error in the `Errors.Render` option of `bootstrap/app.go`. Laravel still adds the rate limit headers to your response. This renderer shows an `errors.too-many-attempts` [view](views.md) of your own and gives it the number of seconds: -->
`429`은 `*rate.TooManyAttempts` [error](errors.md)에서 발생하므로, Laravel은 JSON을 기대하는 요청에는 JSON으로, 그 외에는 오류 페이지로 렌더링합니다. 방문자에게 대기 시간을 알려주는 페이지처럼 직접 만든 페이지를 표시하려면 `bootstrap/app.go`의 `Errors.Render` 옵션에서 해당 오류를 확인하세요. Laravel은 이 경우에도 응답에 요청 빈도 제한 헤더를 추가합니다. 이 렌더러는 직접 만든 `errors.too-many-attempts` [view](views.md)를 표시하고 초 수를 전달합니다:

```go
Errors: web.Errors{
	Render: func(r *web.Request, err error) *web.Response {
		tooMany, ok := errors.AsType[*rate.TooManyAttempts](err)
		if !ok || r.ExpectsJSON() {
			return nil
		}

		seconds := int(tooMany.RetryAfter.Round(time.Second) / time.Second)

		return web.View("errors.too-many-attempts", max(seconds, 1)).WithStatus(429)
	},
},
```

<a name="limiting-your-own-code"></a>
<!-- ## Limiting your own code -->
## Limiting your own code

<!-- Not every limit belongs on a whole route. You might limit how often a user may post comments inside a handler, or how often a job calls another service's API. For these cases, call the functions in the `rate` package. Each function takes a context, a key, and a `rate.Limit`, and counts in the cache of the application that the context carries. In a handler, pass the request. The key is any string that names what you're limiting, such as `comments:` followed by the user's ID. -->
모든 제한을 라우트 전체에 적용해야 하는 것은 아닙니다. 핸들러 안에서 사용자의 댓글 작성 빈도를 제한하거나 작업이 다른 서비스의 API를 호출하는 빈도를 제한할 수도 있습니다. 이런 경우에는 `rate` 패키지의 함수를 호출하세요. 각 함수는 컨텍스트, 키, `rate.Limit`를 인수로 받고, 해당 컨텍스트에 담긴 애플리케이션의 캐시에서 횟수를 셉니다. 핸들러에서는 요청을 전달하세요. 키는 제한할 대상을 나타내는 임의의 문자열로, 예를 들어 `comments:` 뒤에 사용자 ID를 붙일 수 있습니다.

<!-- `rate.Attempt` counts an attempt. It returns the quota that's left when the attempt is within the limit, or a `*rate.TooManyAttempts` error when it isn't. Pass that error to `web.Fail`, and the client gets the same `429` response that `Throttle` sends. -->
`rate.Attempt`는 시도 횟수를 셉니다. 시도가 제한 이내이면 남은 할당량을 반환하고, 그렇지 않으면 `*rate.TooManyAttempts` 오류를 반환합니다. 이 오류를 `web.Fail`에 전달하면 클라이언트는 `Throttle`가 보내는 것과 동일한 `429` 응답을 받습니다.

<!-- On a form, a `429` page replaces the page the visitor was on, and they lose what they typed. Answer with an error on the form's field instead, which sends them back to the form with their input. The error's `On` method returns that field error, with `:seconds` in the message replaced by the wait, rounded up to whole seconds. This handler, on a route that requires a logged-in user, lets each user post 5 comments a minute: -->
폼에서는 `429` 페이지가 방문자가 있던 페이지를 대체하므로 입력한 내용이 사라집니다. 대신 폼 필드의 오류로 응답하면 입력 내용을 유지한 채 폼으로 돌아가게 됩니다. 오류의 `On` 메서드는 메시지의 `:seconds`를 초 단위로 올림한 대기 시간으로 바꾼 필드 오류를 반환합니다. 로그인한 사용자가 필요한 라우트에 있는 이 핸들러는 각 사용자가 1분에 댓글을 5개 작성할 수 있게 합니다:

```go
package comments

import (
	"errors"
	"fmt"

	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	user := r.User[models.User]()

	_, err := rate.Attempt(r, fmt.Sprintf("comments:%d", user.ID), rate.PerMinute(5))
	if tooMany, ok := errors.AsType[*rate.TooManyAttempts](err); ok {
		return web.Fail(tooMany.On("body", "You're commenting too often. Try again in :seconds seconds."))
	}
	if err != nil {
		return web.Fail(err)
	}

	// Store the comment...

	return web.Back()
}
```

<!-- To require several limits at once, as a throttle's `And` does, pass the other limits after the first: -->
스로틀의 `And`처럼 여러 제한을 동시에 적용하려면 첫 번째 제한 뒤에 나머지 제한을 전달하세요:

```go
_, err := rate.Attempt(r, fmt.Sprintf("comments:%d", user.ID), rate.PerMinute(5), rate.PerDay(100))
```

<a name="counting-only-some-attempts"></a>
<!-- ### Counting only some attempts -->
### Counting only some attempts

<!-- Sometimes only some outcomes should count against a limit. On a login form, for example, you want to throttle repeated wrong passwords without counting the logins that succeed. Call `rate.Check` to check the limit without counting an attempt, call `rate.Hit` to count the attempt once it fails, and call `rate.Clear` to forget the key's attempts once the user succeeds. -->
때로는 일부 결과만 제한 횟수에 포함해야 합니다. 예를 들어 로그인 폼에서는 성공한 로그인은 횟수에 포함하지 않고 반복되는 잘못된 비밀번호 입력을 제한하려고 합니다. 시도 횟수를 세지 않고 제한을 확인하려면 `rate.Check`을 호출하고, 시도가 실패했을 때 횟수에 포함하려면 `rate.Hit`를 호출하고, 사용자가 성공했을 때 해당 키의 시도 기록을 지우려면 `rate.Clear`를 호출하세요.

<!-- For example, this login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in: -->
예를 들어, 이 로그인 핸들러는 각 이메일 주소와 IP 주소에 대해 분당 5회의 실패한 시도를 허용하며, 사용자가 로그인하면 실패 기록을 지웁니다:

```go
package sessions

import (
	"errors"
	"strings"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

var failedLogins = rate.PerMinute(5)

type Login struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (Login) Rules() validation.Rules {
	return validation.Rules{
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required},
	}
}

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	key := "login:" + strings.ToLower(form.Email) + "|" + r.IP()
	if _, err := rate.Check(r, key, failedLogins); err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, false); err != nil {
		if _, failed := errors.AsType[*web.InputError](err); failed {
			if hitErr := rate.Hit(r, key, failedLogins); hitErr != nil {
				return web.Fail(hitErr)
			}
		}

		return web.Fail(err)
	}

	if err := rate.Clear(r, key, failedLogins); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- A [queued job](queues.md) has no client to send a `429` to, so check for the error yourself. The job may put itself back on the queue until the limit allows it to run. For example, this job stays within a mail provider's limit of 14 sends a second, however many workers run it: -->
[queued job](queues.md)에는 `429`을 보낼 클라이언트가 없으므로 직접 오류를 확인하세요. 작업은 제한이 실행을 허용할 때까지 자신을 큐에 다시 넣을 수 있습니다. 예를 들어, 이 작업은 실행하는 워커 수에 관계없이 메일 제공업체의 초당 14회 발송 제한을 준수합니다:

```go
// jobs/send_newsletter.go
package jobs

import (
	"context"
	"errors"
	"time"

	"github.com/laravel/go-framework/queue"
	"github.com/laravel/go-framework/rate"
)

type SendNewsletter struct {
	UserID int64
}

func (SendNewsletter) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour}
}

func (j SendNewsletter) Handle(ctx context.Context) error {
	_, err := rate.Attempt(ctx, "newsletter", rate.PerSecond(14))
	if tooMany, ok := errors.AsType[*rate.TooManyAttempts](err); ok {
		return queue.Release(tooMany.RetryAfter)
	}
	if err != nil {
		return err
	}

	// Send the newsletter...

	return nil
}
```

<!-- Because a rate-limited job may be released many times before it runs, give the job a `RetryFor` rather than a number of tries. To learn more, check out the queues guide's section on [limiting errors](queues.md#limiting-errors). When several kinds of job share one limit, put the check in [job middleware](queues.md#job-middleware) instead. -->
호출 제한이 적용된 작업은 실행되기 전에 여러 번 큐로 반환될 수 있으므로, 작업에 시도 횟수 대신 `RetryFor`을 지정하세요. 자세한 내용은 큐 가이드의 [limiting errors](queues.md#limiting-errors) 섹션을 확인하세요. 여러 종류의 작업이 하나의 제한을 공유한다면, 대신 [job middleware](queues.md#job-middleware)에서 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test builds its own application with an empty `memory` cache, so one test's counts never reach another test. To test that a limit recovers as time passes, [travel in time](testing.md#time-travel) rather than wait: -->
각 테스트는 비어 있는 `memory` 캐시로 자체 애플리케이션을 구성하므로, 한 테스트의 횟수가 다른 테스트에 영향을 주는 일은 없습니다. 시간이 지나면서 제한이 풀리는지 테스트하려면 기다리는 대신 [travel in time](testing.md#time-travel):

```go
package feature_test

import (
	"testing"
	"time"

	"app/tests"
)

func TestMessagesAreThrottled(t *testing.T) {
	client := tests.New(t)

	for range 60 {
		client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
	}

	client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).
		AssertTooManyRequests().
		AssertHeader("X-RateLimit-Remaining", "0")

	client.Travel(2 * time.Minute)
	client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
}
```

<!-- Requests from a test come from `192.0.2.1`, the address that `httptest` gives them. To send requests from another guest, call `WithIP`, which returns a client whose requests come from the address you give: -->
테스트의 요청은 `httptest`이 지정하는 주소인 `192.0.2.1`에서 전송됩니다. 다른 게스트의 요청을 보내려면 `WithIP`를 호출하세요. 지정한 주소에서 요청을 보내는 클라이언트를 반환합니다:

```go
client.WithIP("203.0.113.7").PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
```

<!-- To test a limit for a logged-in user, whose requests a throttle counts together, send the requests from `client.ActingAs(&user)`. -->
스로틀이 요청 횟수를 합산하는 로그인한 사용자의 제한을 테스트하려면 `client.ActingAs(&user)`에서 요청을 보내세요.
