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
## Introduction

Rate limiting lets you cap how often an action can occur within a given time window. For example, you might allow each user to post 60 messages per minute. Once a user exceeds that limit, Laravel rejects their next requests with a `429 Too Many Requests` response.

Rate limits also help protect your application from brute-force login attempts, keep high-volume API clients from slowing your application down for other users, and keep background jobs within the quotas of the third-party APIs they call.

<a name="cache-configuration"></a>
### Cache configuration

Laravel tracks rate limit attempts in your application's default [cache store](cache.md). The `memory`, `database`, and `redis` stores all support rate limiting. Because the `memory` store is local to a single process and resets when the process restarts, use it only for local development and tests. In production, use the `database` or `redis` store, so rate limit counts survive deploys and every application server shares them. The `discard` store keeps no counts at all, so with the `discard` store, Laravel throttles nothing.

<a name="throttling-routes"></a>
## Throttling routes

To limit how often clients can call a route, attach a throttle middleware from the `middleware` package in your route file. For example, this route allows each client to post up to 60 messages per minute:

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

Alongside `middleware.ThrottlePerMinute`, you may use `middleware.ThrottlePerSecond`, `middleware.ThrottlePerHour`, `middleware.ThrottlePerDay`, or `middleware.ThrottlePer` with a span of your own (`middleware.ThrottlePer(100, 5*time.Minute)`). Each returns a `middleware.Throttle` value you may refine with chaining methods.

Limits don't reset all at once at the end of a window. Instead, Laravel uses a [token bucket](https://en.wikipedia.org/wiki/Token_bucket) algorithm: a client may use its whole allowance in a burst, and then gets attempts back steadily over time. With a limit of 60 requests per minute, a client that sends 60 requests in a few seconds may make its next request about one second later, and one more each second after that.

Because `Throttle` is ordinary [middleware](middleware.md), you may also attach it to route groups and middleware groups. To rate limit every route in your API, append a throttle to the `api` middleware group in `bootstrap/app.go`:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.API.Append(middleware.ThrottlePerMinute(60))
},
```

Routes with the same limit share each client's count. For example, a client that sends 60 requests to `/messages` above has also used up its requests on every other route throttled at 60 per minute. To give a route a count of its own, chain `WithBucket` with a bucket name:

```go
route.Post("/uploads", uploads.Store).
	Middleware(middleware.ThrottlePerMinute(60).WithBucket("uploads"))
```

If a route sits inside several groups that each have a throttle, every throttle counts the request. To keep a group's throttle off one route (like a health check that your monitoring service polls), call [`Without`](middleware.md#excluding-middleware) on the route:

```go
route.Get("/status", status.Show).Without(middleware.Throttle{})
```

<a name="how-requests-are-counted"></a>
### How requests are counted

For logged-in users, Laravel counts requests by user ID across devices and IP addresses. For guests, Laravel uses the client address reported by your [trusted proxies](middleware.md#trusting-proxies). Each IPv4 address gets its own limit. IPv6 addresses on the same `/64` network share a limit, so changing addresses within that network doesn't reset the count.

Laravel finds the logged-in user from the session, or from a [request guard](authentication.md#stateless-authentication) like an `apitokens.User` guard that reads API tokens. Because a request guard logs the user in inside `auth.Via`, put the throttle after `auth.Via` so the throttle can identify the user rather than counting them as a guest:

```go
import "go.laravel.com/auth"

route.Middleware(auth.Via(apitokens.User), middleware.ThrottlePerMinute(60)).
	Get("/me", users.Me)
```

<a name="several-limits"></a>
### Several limits

Sometimes a single window isn't enough. For example, an export route might allow bursts of 10 exports per minute while capping total use at 100 per day. Chain `WithLimits` with the extra `rate.Limit` values. A request reaches the handler only when it's within every limit:

```go
route.Prefix("/exports").
	Middleware(middleware.ThrottlePerMinute(10).WithLimits(rate.PerDay(100))).
	Group(func(route *routing.Router) {
		// ...
	})
```

<a name="one-limit-for-every-client"></a>
### One limit for every client

Some limits protect your whole application rather than each user, such as a cap on total sign-ups per minute across all of your traffic. Chain `Globally` to share one count across every client, and give the throttle a bucket name with `WithBucket` so its count doesn't collide with other global throttles:

```go
route.Post("/signups", signups.Store).
	Middleware(middleware.ThrottlePerMinute(1000).WithBucket("signups").Globally())
```

<a name="choosing-a-limit-for-each-request"></a>
### Choosing a limit for each request

When the right limit depends on the caller (for example, higher API quotas on paid plans), write a [middleware](middleware.md#defining-middleware) that builds a `Throttle` for each request and calls its `Handle` method.

For example, suppose each `models.User` belongs to a `models.Team` whose plan sets `APIRequestsPerMinute`. This middleware chains `WithKey` to share one count across every member of a logged-in user's team and sets a lower limit for guests:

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

Whereas `WithBucket` names the feature or group of routes being counted, `WithKey` chooses whose requests the count tracks, in place of the logged-in user or client network, and `Globally` shares one count across all clients. You may combine `WithBucket` and `WithKey` to keep separate counts for each feature with the same key. A bucket also carries a team's usage over when their plan's limit changes, because a throttle with a bucket names its count without its limits.

Then attach `teams.ThrottleAPI` to your routes or route groups in `routes/web.go`:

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
### Responses

Laravel adds two headers to every response from a throttled route, giving the route's limit and the attempts the client has left:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

Requests that exceed the limit never reach your handler. Instead, Laravel responds with `429 Too Many Requests` and a `Retry-After` header, which gives the number of seconds the client should wait before trying again.

Because the `429` response comes from a `*rate.TooManyAttemptsError` [error](errors.md), Laravel renders JSON for requests that expect JSON and an error page otherwise. To render a response of your own, such as an Inertia page that shows the remaining wait, check for the error in the `Render` function of the `Errors` option in `bootstrap/app.go`. Laravel still adds the rate limit headers to your response:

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
## Limiting your own code

Not every rate limit belongs on an entire route. You might limit a user to sending 5 messages per minute inside a broader handler, or throttle calls to a third-party API from a background job. For these cases, call the functions in the `rate` package directly. Each function takes a context first, which in a handler is the request, then a key string that names what you're limiting, like `messages:` followed by the user's ID.

`rate.Attempt` records an attempt and checks whether it's within the limit. It returns the `rate.Quota` that's left when the attempt is allowed, or a `*rate.TooManyAttemptsError` when it's throttled. In a handler, pass the error to `web.Fail`, and a throttled call gets the same `429` response that `Throttle` sends. This handler, on a route that requires a logged-in user, lets each user send 5 messages per minute:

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

To enforce several windows against the same action (like `WithLimits` on route middleware), pass the extra limits after the first. The attempt is allowed only when it's within every limit. Give each limit a different span, because a key keeps one count for each span:

```go
_, err := rate.Attempt(r, fmt.Sprintf("messages:%d", user.ID), rate.PerMinute(5), rate.PerDay(100))
```

<a name="clearing-attempts"></a>
### Clearing attempts

Sometimes a successful action should reset a client's rate limit. For example, [`auth.AttemptThrottled`](authentication.md#throttling-login-attempts) clears the count for the login and client network as soon as the user signs in.

If you'd like to write your own message for users who reach the limit, call `rate.Attempt` before `auth.Attempt` so concurrent requests count while Laravel checks the passwords. Then call `rate.Clear` after login succeeds:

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

On a form, a `429` page would replace the login page, and the user would lose what they typed. So the handler calls the error's `On` method, which turns it into a validation error on the `email` field. Laravel sends the user back to the form with their input and shows the message, with `:seconds` replaced by the wait, rounded up to whole seconds.

<a name="counting-only-some-attempts"></a>
### Counting only some attempts

Other times you only want to count failed attempts without letting a valid request clear previous failures. When redeeming a coupon code, for example, valid codes shouldn't count against the user's limit, and a valid code shouldn't reset their failed guesses. Call `rate.Check` to verify the remaining capacity without counting an attempt, then call `rate.Hit` only when the attempt fails.

This handler allows 5 invalid coupon codes per hour for each user:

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
### Outside a request

Inside a [queued job](queues.md), returning a `*rate.TooManyAttemptsError` from `Handle` puts the job back on the queue until the rate limit allows it to run, instead of failing the job. For example, this job stays within a mail provider's limit of 14 sends per second, however many workers run it:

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

Because a rate-limited job may be released many times before it runs, give the job a `RetryFor` rather than a fixed number of tries. If the next available attempt falls past the job's `RetryFor`, the worker fails the job right away with the `*rate.TooManyAttemptsError` rather than letting it wait. To also cap genuine failures while allowing releases, set `MaxErrors` as described in [limiting errors](queues.md#limiting-errors).

If you want custom behavior when a job hits a rate limit (dropping the newsletter, for example), check for the error with `errors.AsType` instead of returning it. Returning `nil` finishes the job without sending anything:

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
## Testing

Each test builds its own application with an empty `memory` cache, so rate limit counts never leak between tests. To verify that limits recover as time passes, [travel forward in time](testing.md#time-travel) instead of sleeping:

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

Test requests come from `192.0.2.1` by default. Use `WithIP` to simulate several guest clients, or `ActingAs` to test per-user limits:

```go
client.WithIP("203.0.113.7").PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()

client.ActingAs(&user).PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
```
