<!-- # Rate Limiting -->
# Rate Limiting

- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Throttling routes](#throttling-routes)
    - [How requests are counted](#how-requests-are-counted)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Clearing attempts](#clearing-attempts)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Rate limiting lets you cap how often an action can occur within a given time window. For example, you might allow each user to post 60 messages per minute. Once a user exceeds that limit, Laravel rejects their next requests with a `429 Too Many Requests` response. -->
속도 제한은 일정 시간 안에 동작을 수행할 수 있는 횟수를 제한합니다. 예를 들어 사용자마다 분당 메시지 60개를 게시하게 할 수 있습니다. 한도를 초과하면 Laravel은 이후 요청에 `429 Too Many Requests`를 반환합니다.

<!-- Rate limits also help protect your application from brute-force login attempts, keep high-volume API clients from slowing your application down for other users, and keep background jobs within the quotas of the third-party APIs they call. -->
속도 제한은 무차별 로그인 시도로부터 애플리케이션을 보호하고, 대량 요청을 보내는 API 클라이언트가 다른 사용자의 응답 속도를 떨어뜨리지 않게 하며, 백그라운드 잡이 호출하는 외부 API의 할당량을 지키는 데도 도움이 됩니다.

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel tracks rate limit attempts in your application's default [cache store](cache.md). The `memory`, `database`, and `redis` stores all support rate limiting. Because the `memory` store is local to a single process and resets when the process restarts, use it only for local development and tests. In production, use the `database` or `redis` store, so rate limit counts survive deploys and every application server shares them. The `discard` store keeps no counts at all, so with the `discard` store, Laravel throttles nothing. -->
Laravel은 기본 [cache store](cache.md)에 속도 제한 시도를 기록합니다. `memory`, `database`, `redis` 모두 지원합니다. `memory`는 프로세스 하나에 한정되고 재시작 시 초기화되므로 로컬 개발과 테스트에만 사용하세요. 운영에서는 배포 후에도 횟수가 유지되고 모든 서버가 공유하도록 `database`나 `redis`를 사용합니다. `discard`는 횟수를 전혀 저장하지 않으므로 `discard` 저장소를 사용하면 아무것도 제한하지 않습니다.

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit how often clients can call a route, attach a throttle middleware from the `middleware` package in your route file. For example, this route allows each client to post up to 60 messages per minute: -->
라우트 호출 빈도를 제한하려면 라우트 파일에서 `middleware` 패키지의 제한 미들웨어를 추가하세요. 다음 라우트는 각 클라이언트가 분당 최대 메시지 60개를 게시하게 합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/handlers/messages"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Post("/messages", messages.Store).
		Middleware(middleware.ThrottlePerMinute(60))
}
```

<!-- Alongside `middleware.ThrottlePerMinute`, you may use `middleware.ThrottlePerSecond`, `middleware.ThrottlePerHour`, `middleware.ThrottlePerDay`, or `middleware.ThrottlePer` with a span of your own (`middleware.ThrottlePer(100, 5*time.Minute)`). Each returns a `middleware.Throttle` value you may refine with chaining methods. -->
`middleware.ThrottlePerMinute` 외에도 `middleware.ThrottlePerSecond`, `middleware.ThrottlePerHour`, `middleware.ThrottlePerDay` 또는 직접 지정한 시간 간격을 사용하는 `middleware.ThrottlePer`(`middleware.ThrottlePer(100, 5*time.Minute)`)를 사용할 수 있습니다. 각각은 메서드 체이닝으로 세부 설정을 조정할 수 있는 `middleware.Throttle` 값을 반환합니다.

<!-- Limits don't reset all at once at the end of a window. Instead, Laravel uses a [token bucket](https://en.wikipedia.org/wiki/Token_bucket) algorithm: a client may use its whole allowance in a burst, and then gets attempts back steadily over time. With a limit of 60 requests per minute, a client that sends 60 requests in a few seconds may make its next request about one second later, and one more each second after that. -->
제한은 시간 구간이 끝날 때 한꺼번에 초기화되지 않습니다. 대신 Laravel은 [token bucket](https://en.wikipedia.org/wiki/Token_bucket) 알고리즘을 사용합니다. 클라이언트는 허용량 전체를 한 번에 몰아서 사용할 수 있으며, 이후 시간이 지남에 따라 시도 가능 횟수가 꾸준히 회복됩니다. 분당 요청 60회로 제한된 경우, 몇 초 안에 요청을 60회 보낸 클라이언트는 약 1초 후에 다음 요청을 보낼 수 있고, 그 이후에는 매초 하나씩 더 보낼 수 있습니다.

<!-- Because `Throttle` is ordinary [middleware](middleware.md), you may also attach it to route groups and middleware groups. To rate limit every route in your API, append a throttle to the `api` middleware group in `bootstrap/app.go`: -->
`Throttle`은 일반 [middleware](middleware.md)이므로 라우트 그룹과 미들웨어 그룹에도 추가할 수 있습니다. 모든 API 라우트에 적용하려면 `bootstrap/app.go`의 `api` 미들웨어 그룹에 추가하세요.

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.API.Append(middleware.ThrottlePerMinute(60))
},
```

<!-- Routes with the same limit share each client's count. For example, a client that sends 60 requests to `/messages` above has also used up its requests on every other route throttled at 60 per minute. To give a route a count of its own, chain `WithBucket` with a bucket name: -->
같은 한도를 가진 라우트는 클라이언트별 횟수를 공유합니다. 위의 `/messages`에 60번 요청했다면 분당 60회로 제한된 다른 모든 라우트의 요청 가능 횟수도 소진됩니다. 라우트별로 횟수를 관리하려면 버킷 이름과 함께 `WithBucket`을 연결하세요.

```go
route.Post("/uploads", uploads.Store).
	Middleware(middleware.ThrottlePerMinute(60).WithBucket("uploads"))
```

<!-- If a route sits inside several groups that each have a throttle, every throttle counts the request. To keep a group's throttle off one route (like a health check that your monitoring service polls), call [`Without`](middleware.md#excluding-middleware) on the route: -->
각각 요청 제한이 적용된 여러 그룹에 라우트가 속해 있으면, 모든 요청 제한이 해당 요청을 집계합니다. 특정 라우트(예: 모니터링 서비스가 주기적으로 조회하는 상태 확인 라우트)에 그룹의 요청 제한이 적용되지 않도록 하려면 해당 라우트에서 [`Without`](middleware.md#excluding-middleware)를 호출하세요:

```go
route.Get("/status", status.Show).Without(middleware.Throttle{})
```

<a name="how-requests-are-counted"></a>
<!-- ### How requests are counted -->
### How requests are counted

<!-- For logged-in users, Laravel counts requests by user ID across devices and IP addresses. For guests, Laravel uses the client address reported by your [trusted proxies](middleware.md#trusting-proxies). Each IPv4 address gets its own limit. IPv6 addresses on the same `/64` network share a limit, so changing addresses within that network doesn't reset the count. -->
로그인한 사용자의 요청은 기기와 IP 주소에 관계없이 사용자 ID별로 집계합니다. 게스트의 경우 Laravel은 [trusted proxies](middleware.md#trusting-proxies)가 보고하는 클라이언트 주소를 사용합니다. 각 IPv4 주소에는 별도의 제한이 적용됩니다. 같은 `/64` 네트워크의 IPv6 주소는 제한을 공유하므로, 해당 네트워크 내에서 주소를 변경해도 집계가 초기화되지 않습니다.

<!-- Laravel finds the logged-in user from the session, or from a [request guard](authentication.md#stateless-authentication) like an `apitokens.User` guard that reads API tokens. Because a request guard logs the user in inside `auth.Via`, put the throttle after `auth.Via` so the throttle can identify the user rather than counting them as a guest: -->
Laravel은 세션 또는 API 토큰을 읽는 `apitokens.User` 가드와 같은 [request guard](authentication.md#stateless-authentication)에서 로그인한 사용자를 찾습니다. 요청 가드는 `auth.Via` 내부에서 사용자를 로그인시키므로, 스로틀이 사용자를 게스트로 집계하지 않고 식별할 수 있도록 `auth.Via` 뒤에 스로틀을 배치합니다:

```go
import "go.laravel.com/auth"

route.Middleware(auth.Via(apitokens.User), middleware.ThrottlePerMinute(60)).
	Get("/me", users.Me)
```

<a name="several-limits"></a>
<!-- ### Several limits -->
### Several limits

<!-- Sometimes a single window isn't enough. For example, an export route might allow bursts of 10 exports per minute while capping total use at 100 per day. Chain `WithLimits` with the extra `rate.Limit` values. A request reaches the handler only when it's within every limit: -->
기간 하나만으로 부족할 때도 있습니다. 예를 들어 내보내기는 분당 10번의 집중 호출을 허용하면서 하루 100번으로 제한할 수 있습니다. 추가 `rate.Limit` 값을 `WithLimits`로 연결하세요. 모든 한도 안에 있을 때만 핸들러에 도달합니다.

```go
route.Prefix("/exports").
	Middleware(middleware.ThrottlePerMinute(10).WithLimits(rate.PerDay(100))).
	Group(func(route *routing.Router) {
		// ...
	})
```

<a name="one-limit-for-every-client"></a>
<!-- ### One limit for every client -->
### One limit for every client

<!-- Some limits protect your whole application rather than each user, such as a cap on total sign-ups per minute across all of your traffic. Chain `Globally` to share one count across every client, and give the throttle a bucket name with `WithBucket` so its count doesn't collide with other global throttles: -->
전체 트래픽의 분당 가입 수처럼 사용자별이 아닌 애플리케이션 전체를 보호하는 한도도 있습니다. `Globally`를 연결해 모든 클라이언트가 한 횟수를 공유하게 하고, 다른 전역 제한과 충돌하지 않도록 `WithBucket`으로 버킷 이름을 지정하세요.

```go
route.Post("/signups", signups.Store).
	Middleware(middleware.ThrottlePerMinute(1000).WithBucket("signups").Globally())
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- When the right limit depends on the caller (for example, higher API quotas on paid plans), write a [middleware](middleware.md#defining-middleware) that builds a `Throttle` for each request and calls its `Handle` method. -->
적절한 제한이 호출자에 따라 달라지는 경우(예: 유료 요금제의 더 높은 API 할당량), 요청마다 `Throttle`를 생성하고 해당 `Handle` 메서드를 호출하는 [middleware](middleware.md#defining-middleware)를 작성하세요.

<!-- For example, suppose each `models.User` belongs to a `models.Team` whose plan sets `APIRequestsPerMinute`. This middleware chains `WithKey` to share one count across every member of a logged-in user's team and sets a lower limit for guests: -->
예를 들어 각 `models.User`가 `APIRequestsPerMinute`를 설정하는 요금제를 가진 `models.Team`에 속한다고 가정해 보겠습니다. 이 미들웨어는 `WithKey`를 체이닝하여 로그인한 사용자가 속한 팀의 모든 구성원이 하나의 집계를 공유하게 하고, 게스트에게는 더 낮은 제한을 설정합니다:

```go
package teams

import (
	"fmt"

	"go.laravel.com/auth"
	"go.laravel.com/middleware"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// ThrottleAPI limits each team's API requests to its plan's limit.
type ThrottleAPI struct{}

func (ThrottleAPI) Handle(r *web.Request, next web.Next) *web.Response {
	if !auth.Check(r) {
		return middleware.ThrottlePerMinute(10).Handle(r, next)
	}

	user := r.User[models.User]()

	team, err := model.Find[models.Team](r, user.TeamID)
	if err != nil {
		return web.Fail(err)
	}

	return middleware.ThrottlePerMinute(team.APIRequestsPerMinute).
		WithKey(fmt.Sprintf("team:%d", team.ID)).
		Handle(r, next)
}
```

<!-- Whereas `WithBucket` names the feature or group of routes being counted, `WithKey` chooses whose requests the count tracks, in place of the logged-in user or client network, and `Globally` shares one count across all clients. You may combine `WithBucket` and `WithKey` to keep separate counts for each feature with the same key. A bucket also carries a team's usage over when their plan's limit changes, because a throttle with a bucket names its count without its limits. -->
`WithBucket`는 집계 대상인 기능 또는 라우트 그룹의 이름을 지정하는 반면, `WithKey`는 로그인한 사용자나 클라이언트 네트워크 대신 누구의 요청을 집계할지 선택하고, `Globally`는 모든 클라이언트가 하나의 집계를 공유하게 합니다. `WithBucket`와 `WithKey`를 조합하면 같은 키를 사용하면서 기능별로 별도의 집계를 유지할 수 있습니다. 또한 버킷을 사용하면 팀의 요금제 제한이 변경되어도 사용량이 유지됩니다. 버킷이 있는 스로틀은 제한값을 포함하지 않고 집계의 이름을 지정하기 때문입니다.

<!-- Then attach `teams.ThrottleAPI` to your routes or route groups in `routes/web.go`: -->
그다음 `routes/web.go`의 라우트나 그룹에 `teams.ThrottleAPI`를 추가하세요.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/projects"
	"app/teams"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Prefix("/api").
		Middleware(teams.ThrottleAPI{}).
		Group(func(route *routing.Router) {
			route.Get("/projects", projects.Index)
			route.Post("/projects", projects.Store)
		})
}
```

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- Laravel adds two headers to every response from a throttled route, giving the route's limit and the attempts the client has left: -->
Laravel은 제한된 라우트의 모든 응답에 헤더 두 개를 추가해 한도와 남은 시도 횟수를 알려 줍니다.

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- Requests that exceed the limit never reach your handler. Instead, Laravel responds with `429 Too Many Requests` and a `Retry-After` header, which gives the number of seconds the client should wait before trying again. -->
한도를 초과한 요청은 핸들러에 도달하지 않습니다. Laravel은 `429 Too Many Requests`와 함께 다시 시도하기까지 기다릴 초를 나타내는 `Retry-After` 헤더를 반환합니다.

<!-- Because the `429` response comes from a `*rate.TooManyAttemptsError` [error](errors.md), Laravel renders JSON for requests that expect JSON and an error page otherwise. To render a response of your own, such as an Inertia page that shows the remaining wait, check for the error in the `Render` function of the `Errors` option in `bootstrap/app.go`. Laravel still adds the rate limit headers to your response: -->
`429` 응답은 `*rate.TooManyAttemptsError` [error](errors.md)에서 발생하므로, Laravel은 JSON을 기대하는 요청에는 JSON을, 나머지는 오류 페이지를 렌더링합니다. 남은 대기 시간을 보여 주는 Inertia 페이지 등 사용자 지정 응답은 `bootstrap/app.go`의 `Errors` 옵션에 있는 `Render` 함수에서 오류를 확인해 처리하세요. 이 응답에도 속도 제한 헤더가 추가됩니다.

```go
import (
	"errors"
	"math"

	"go.laravel.com/inertia"
	"go.laravel.com/rate"
	"go.laravel.com/web"
)

Errors: web.Errors{
	Render: func(r *web.Request, err error) *web.Response {
		tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err)
		if !ok || r.ExpectsJSON() {
			return nil
		}

		seconds := max(int(math.Ceil(tooMany.RetryAfter.Seconds())), 1)

		return inertia.Render("Errors/TooManyAttempts", inertia.Props{"seconds": seconds}).
			WithStatus(429)
	},
},
```

<a name="limiting-your-own-code"></a>
<!-- ## Limiting your own code -->
## Limiting your own code

<!-- Not every rate limit belongs on an entire route. You might limit a user to sending 5 messages per minute inside a broader handler, or throttle calls to a third-party API from a background job. For these cases, call the functions in the `rate` package directly. Each function takes a context first, which in a handler is the request, then a key string that names what you're limiting, like `messages:` followed by the user's ID. -->
모든 요청 제한을 라우트 전체에 적용해야 하는 것은 아닙니다. 더 많은 기능을 수행하는 핸들러 안에서 사용자가 분당 메시지를 5개까지만 보내도록 제한하거나, 백그라운드 작업에서 서드 파티 API 호출을 제한할 수도 있습니다. 이런 경우에는 `rate` 패키지의 함수를 직접 호출하세요. 각 함수는 첫 번째 인수로 컨텍스트를 받으며, 핸들러에서는 요청이 이 컨텍스트에 해당합니다. 그다음에는 `messages:` 뒤에 사용자 ID를 붙인 값처럼 제한 대상을 식별하는 키 문자열을 받습니다.

<!-- `rate.Attempt` records an attempt and checks whether it's within the limit. It returns the `rate.Quota` that's left when the attempt is allowed, or a `*rate.TooManyAttemptsError` when it's throttled. In a handler, pass the error to `web.Fail`, and a throttled call gets the same `429` response that `Throttle` sends. This handler, on a route that requires a logged-in user, lets each user send 5 messages per minute: -->
`rate.Attempt`는 시도를 기록하고 제한 범위 내에 있는지 확인합니다. 시도가 허용되면 남은 `rate.Quota`를 반환하고, 제한되면 `*rate.TooManyAttemptsError`를 반환합니다. 핸들러에서 오류를 `web.Fail`에 전달하면 제한된 호출은 `Throttle`가 보내는 것과 동일한 `429` 응답을 받습니다. 로그인이 필요한 라우트의 이 핸들러는 각 사용자가 분당 5개의 메시지를 보낼 수 있도록 합니다:

```go
package messages

import (
	"fmt"

	"go.laravel.com/rate"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	user := r.User[models.User]()

	if _, err := rate.Attempt(r, fmt.Sprintf("messages:%d", user.ID), rate.PerMinute(5)); err != nil {
		return web.Fail(err)
	}

	// Send the message...

	return web.Back()
}
```

<!-- To enforce several windows against the same action (like `WithLimits` on route middleware), pass the extra limits after the first. The attempt is allowed only when it's within every limit. Give each limit a different span, because a key keeps one count for each span: -->
라우트 미들웨어의 `WithLimits`처럼 한 동작에 여러 기간을 적용하려면 첫 한도 뒤에 나머지를 전달하세요. 모든 한도 안일 때만 허용됩니다. 키는 기간별로 횟수를 보관하므로 각 한도에 서로 다른 기간을 지정하세요.

```go
_, err := rate.Attempt(r, fmt.Sprintf("messages:%d", user.ID), rate.PerMinute(5), rate.PerDay(100))
```

<a name="clearing-attempts"></a>
<!-- ### Clearing attempts -->
### Clearing attempts

<!-- Sometimes a successful action should reset a client's rate limit. For example, [`auth.AttemptThrottled`](authentication.md#throttling-login-attempts) clears the count for the login and client network as soon as the user signs in. -->
성공한 작업이 클라이언트의 요청 제한을 초기화해야 할 때가 있습니다. 예를 들어 [`auth.AttemptThrottled`](authentication.md#throttling-login-attempts)는 사용자가 로그인하는 즉시 해당 로그인 및 클라이언트 네트워크의 집계를 초기화합니다.

<!-- If you'd like to write your own message for users who reach the limit, call `rate.Attempt` before `auth.Attempt` so concurrent requests count while Laravel checks the passwords. Then call `rate.Clear` after login succeeds: -->
제한에 도달한 사용자에게 표시할 메시지를 직접 작성하려면 `auth.Attempt`보다 먼저 `rate.Attempt`를 호출하여 Laravel이 비밀번호를 확인하는 동안 동시 요청이 집계되도록 합니다. 그런 다음 로그인이 성공하면 `rate.Clear`를 호출합니다:

```go
package sessions

import (
	"errors"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/rate"
	"go.laravel.com/str"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type Login struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}

	limit := rate.PerMinute(5)

	key := "login:" + strings.ToLower(str.ASCII(strings.TrimSpace(form.Email))) + "|" + r.IPNetwork()

	if _, err := rate.Attempt(r, key, limit); err != nil {
		if tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
			return web.Fail(tooMany.On(
				"email",
				"Please wait :seconds seconds before signing in again.",
			))
		}

		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, false); err != nil {
		return web.Fail(err)
	}

	if err := rate.Clear(r, key); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<!-- On a form, a `429` page would replace the login page, and the user would lose what they typed. So the handler calls the error's `On` method, which turns it into a validation error on the `email` field. Laravel sends the user back to the form with their input and shows the message, with `:seconds` replaced by the wait, rounded up to whole seconds. -->
폼에서 `429` 페이지를 표시하면 로그인 페이지가 대체되어 입력값을 잃습니다. 따라서 핸들러는 오류의 `On` 메서드를 호출해 `email` 필드의 유효성 검증 오류로 바꿉니다. Laravel은 입력값과 함께 폼으로 돌려보내고, `:seconds`를 초 단위로 올림한 대기 시간으로 바꾼 메시지를 표시합니다.

<a name="counting-only-some-attempts"></a>
<!-- ### Counting only some attempts -->
### Counting only some attempts

<!-- Other times you only want to count failed attempts without letting a valid request clear previous failures. When redeeming a coupon code, for example, valid codes shouldn't count against the user's limit, and a valid code shouldn't reset their failed guesses. Call `rate.Check` to verify the remaining capacity without counting an attempt, then call `rate.Hit` only when the attempt fails. -->
반면 유효한 요청이 이전 실패 기록을 초기화하지 않도록 하면서 실패한 시도만 집계하려는 경우도 있습니다. 예를 들어 쿠폰 코드를 사용할 때 유효한 코드는 사용자의 제한에 포함되지 않아야 하며, 유효한 코드가 실패한 입력 기록을 초기화해서도 안 됩니다. `rate.Check`를 호출하여 시도를 집계하지 않고 남은 허용량을 확인한 다음, 시도가 실패한 경우에만 `rate.Hit`를 호출합니다.

<!-- This handler allows 5 invalid coupon codes per hour for each user: -->
이 핸들러는 사용자마다 시간당 유효하지 않은 쿠폰 코드 5개를 허용합니다:

```go
package coupons

import (
	"errors"
	"fmt"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type RedeemCoupon struct {
	Code string `json:"code"`
}

func (f *RedeemCoupon) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Code, rule.Required, rule.Max(64)),
	)
}

func Store(r *web.Request) *web.Response {
	user := r.User[models.User]()

	form, err := r.Validate[RedeemCoupon]()
	if err != nil {
		return web.Fail(err)
	}

	limit := rate.PerHour(5)
	key := fmt.Sprintf("coupon-failures:%d", user.ID)

	if _, err := rate.Check(r, key, limit); err != nil {
		return web.Fail(err)
	}

	coupon, err := model.Query[models.Coupon]().
		WhereEq("code", form.Code).
		First(r)
	if _, missing := errors.AsType[*db.NotFoundError](err); missing {
		if hitErr := rate.Hit(r, key, limit); hitErr != nil {
			return web.Fail(hitErr)
		}

		return web.Invalid("code", "That coupon code is invalid.")
	}
	if err != nil {
		return web.Fail(err)
	}

	// Apply coupon...

	return web.Back()
}
```

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- Inside a [queued job](queues.md), returning a `*rate.TooManyAttemptsError` from `Handle` puts the job back on the queue until the rate limit allows it to run, instead of failing the job. For example, this job stays within a mail provider's limit of 14 sends per second, however many workers run it: -->
[queued job](queues.md)의 `Handle`에서 `*rate.TooManyAttemptsError`를 반환하면 실패 처리 대신 한도가 허용할 때까지 잡을 큐로 돌려보냅니다. 다음 잡은 워커 수에 관계없이 메일 프로바이더의 초당 14회 전송 한도를 지킵니다.

```go
package jobs

import (
	"context"
	"time"

	"go.laravel.com/queue"
	"go.laravel.com/rate"
)

type SendNewsletter struct {
	UserID int64
}

func (SendNewsletter) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour}
}

func (j SendNewsletter) Handle(ctx context.Context) error {
	if _, err := rate.Attempt(ctx, "newsletter", rate.PerSecond(14)); err != nil {
		return err
	}

	// Send the newsletter...

	return nil
}
```

<!-- Because a rate-limited job may be released many times before it runs, give the job a `RetryFor` rather than a fixed number of tries. If the next available attempt falls past the job's `RetryFor`, the worker fails the job right away with the `*rate.TooManyAttemptsError` rather than letting it wait. To also cap genuine failures while allowing releases, set `MaxErrors` as described in [limiting errors](queues.md#limiting-errors). -->
속도 제한이 적용된 작업은 실행되기 전에 여러 번 큐로 반환될 수 있으므로, 작업에 고정된 시도 횟수 대신 `RetryFor`를 지정하세요. 다음 시도 가능 시점이 작업의 `RetryFor`를 넘으면 워커는 작업을 대기시키는 대신 `*rate.TooManyAttemptsError`와 함께 즉시 실패 처리합니다. 큐로 반환하는 것은 허용하면서 실제 실패 횟수도 제한하려면 [limiting errors](queues.md#limiting-errors)에 설명된 대로 `MaxErrors`를 설정하세요.

<!-- If you want custom behavior when a job hits a rate limit (dropping the newsletter, for example), check for the error with `errors.AsType` instead of returning it. Returning `nil` finishes the job without sending anything: -->
작업이 속도 제한에 도달했을 때 사용자 지정 동작(예: 뉴스레터 발송 취소)을 수행하려면 오류를 반환하는 대신 `errors.AsType`로 해당 오류인지 확인하세요. `nil`를 반환하면 아무것도 보내지 않고 작업을 완료합니다:

```go
_, err := rate.Attempt(ctx, "newsletter", rate.PerSecond(14))
if _, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
	return nil
}
if err != nil {
	return err
}

// Send the newsletter...
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test builds its own application with an empty `memory` cache, so rate limit counts never leak between tests. To verify that limits recover as time passes, [travel forward in time](testing.md#time-travel) instead of sleeping: -->
각 테스트는 빈 `memory` 캐시로 자체 애플리케이션을 구성하므로 속도 제한 횟수가 테스트 사이에 섞이지 않습니다. 시간 경과에 따른 회복을 검증하려면 실제로 기다리지 말고 [travel forward in time](testing.md#time-travel)으로 시간을 이동하세요.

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

<!-- Test requests come from `192.0.2.1` by default. Use `WithIP` to simulate several guest clients, or `ActingAs` to test per-user limits: -->
테스트 요청은 기본적으로 `192.0.2.1`에서 옵니다. 여러 게스트는 `WithIP`, 사용자별 제한은 `ActingAs`로 테스트하세요.

```go
client.WithIP("203.0.113.7").PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()

client.ActingAs(&user).PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
```
