# Rate limiting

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
## Introduction

Sooner or later, a client asks more of your application than it should. A bot guesses passwords on your login form, or one busy API client slows the site down for everyone else. A rate limit allows each client a number of attempts within a span of time, such as 60 requests a minute, and turns away the attempts over it.

Laravel gives you two ways to apply a limit. The `middleware.Throttle` middleware limits the requests to a route, and the functions in the `rate` package limit any piece of code, such as a handler that posts comments or a job that calls another service's API.

<a name="cache-configuration"></a>
### Cache configuration

Laravel counts attempts in your application's [cache](cache.md). The `memory` store keeps counts in one process, so when you run more than one server, use the `database` or `redis` store so that every server shares the counts. The `discard` store keeps no counts, so with the `discard` store, Laravel throttles nothing.

<a name="defining-limits"></a>
## Defining limits

Every limit is a `rate.Limit`, which allows a number of attempts within a span of time. The `rate` package has a function for each common span, and `rate.Per` takes any span you need:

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

A limit doesn't reset all at once at the end of each span. Instead, a client may use all of a limit's attempts at once, then gets them back one at a time. For example, a client that makes 60 requests to a `PerMinute(60)` route in a few seconds may make its next request about a second later, and one more each second after that.

<a name="throttling-routes"></a>
## Throttling routes

To limit how often clients may call a route, attach a `middleware.Throttle` to the route in your route file. For example, this route allows each client to post 60 messages a minute:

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

Because `Throttle` is ordinary [middleware](middleware.md), you may also attach it to a group of routes. To limit every route in your API, append a throttle to the `api` middleware group in `bootstrap/app.go`:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.API.Append(middleware.Throttle{Limit: rate.PerMinute(60)})
},
```

Routes with the same limit share each client's count. For example, a client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `PerMinute(60)`. To give a route a count of its own, name a bucket for the route's throttle:

```go
route.Post("/uploads", uploads.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60), Bucket: "uploads"})
```

If a route sits in several groups that each have a throttle, every throttle counts the request. To keep a group's throttle off one route, such as a health check that your monitoring service polls, call [`Without`](middleware.md#excluding-middleware) on the route:

```go
route.Get("/status", status.Show).Without(middleware.Throttle{})
```

<a name="who-a-throttle-counts"></a>
### Who a throttle counts

A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest's requests by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report the address. If your application runs behind a load balancer, add the balancer to your trusted proxies. Otherwise, every guest's requests count as the balancer's.

The logged-in user comes from the session, or from a [request guard](authentication.md#authenticating-requests-without-a-session), such as the `apitokens.User` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `auth.Via`. Otherwise the throttle runs first and counts every request by IP address:

```go
route.Middleware(auth.Via(apitokens.User), middleware.Throttle{Limit: rate.PerMinute(60)}).
	Get("/me", users.Me)
```

<a name="several-limits"></a>
### Several limits

Sometimes one span isn't enough. For example, an export route might allow bursts of 10 exports a minute, but no more than 100 a day. List the other limits in `And`, and a request reaches the handler only when it's within every limit:

```go
route.Prefix("/exports").
	Middleware(middleware.Throttle{Limit: rate.PerMinute(10), And: []rate.Limit{rate.PerDay(100)}}).
	Group(func(route *routing.Router) {
		// ...
	})
```

<a name="one-limit-for-every-client"></a>
### One limit for every client

Sometimes a limit should protect your whole application rather than each client, such as a cap on sign-ups across all of your traffic. To count every client's requests together, set `Global`. Give the throttle a bucket too, so that it doesn't share its count with another route's global throttle. For example, this route allows 1,000 sign-ups a minute in total, whoever makes them:

```go
route.Post("/signups", signups.Store).
	Middleware(middleware.Throttle{Limit: rate.PerMinute(1000), Bucket: "signups", Global: true})
```

<a name="choosing-a-limit-for-each-request"></a>
### Choosing a limit for each request

When the right limit depends on who's calling, such as higher quotas on paid plans, write a [middleware](middleware.md#defining-middleware) that builds a `Throttle` for each request and calls its `Handle` method. For example, say your API clients send a key, and each key's plan allows a number of requests a minute. This middleware counts each key's requests together, from whichever IP address they come, and gives requests without a valid key a lower limit:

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

`apikeys.Throttle` is a plain function, so wrap it in `web.MiddlewareFunc` when you attach it to your routes:

```go
route.Middleware(web.MiddlewareFunc(apikeys.Throttle)).Group(func(route *routing.Router) {
	route.Get("/projects", projects.Index)
	route.Post("/projects", projects.Store)
})
```

<a name="responses"></a>
### Responses

Every response from a throttled route tells the client the route's limit and how many requests the client has left:

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

A request over the limit never reaches your handler. Instead, Laravel responds with `429 Too Many Requests` and a `Retry-After` header, which gives the number of seconds until the client may try again.

The `429` comes from a `*rate.TooManyAttempts` [error](errors.md), so Laravel renders it as JSON for requests that expect JSON, and as an error page otherwise. To show a page of your own, such as one that tells the visitor how long to wait, check for the error in the `Errors.Render` option of `bootstrap/app.go`. Laravel still adds the rate limit headers to your response. This renderer shows an `errors.too-many-attempts` [view](views.md) of your own and gives it the number of seconds:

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
## Limiting your own code

Not every limit belongs on a whole route. You might limit how often a user may post comments inside a handler, or how often a job calls another service's API. For these cases, call the functions in the `rate` package. Each function takes a context, a key, and a `rate.Limit`, and counts in the cache of the application that the context carries. In a handler, pass the request. The key is any string that names what you're limiting, such as `comments:` followed by the user's ID.

`rate.Attempt` counts an attempt. It returns the quota that's left when the attempt is within the limit, or a `*rate.TooManyAttempts` error when it isn't. Pass that error to `web.Fail`, and the client gets the same `429` response that `Throttle` sends.

On a form, a `429` page replaces the page the visitor was on, and they lose what they typed. Answer with an error on the form's field instead, which sends them back to the form with their input. The error's `On` method returns that field error, with `:seconds` in the message replaced by the wait, rounded up to whole seconds. This handler, on a route that requires a logged-in user, lets each user post 5 comments a minute:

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

To require several limits at once, as a throttle's `And` does, pass the other limits after the first:

```go
_, err := rate.Attempt(r, fmt.Sprintf("comments:%d", user.ID), rate.PerMinute(5), rate.PerDay(100))
```

<a name="counting-only-some-attempts"></a>
### Counting only some attempts

Sometimes only some outcomes should count against a limit. On a login form, for example, you want to throttle repeated wrong passwords without counting the logins that succeed. Call `rate.Check` to check the limit without counting an attempt, call `rate.Hit` to count the attempt once it fails, and call `rate.Clear` to forget the key's attempts once the user succeeds.

For example, this login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in:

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
### Outside a request

A [queued job](queues.md) has no client to send a `429` to, so check for the error yourself. The job may put itself back on the queue until the limit allows it to run. For example, this job stays within a mail provider's limit of 14 sends a second, however many workers run it:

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

Because a rate-limited job may be released many times before it runs, give the job a `RetryFor` rather than a number of tries. To learn more, check out the queues guide's section on [limiting errors](queues.md#limiting-errors). When several kinds of job share one limit, put the check in [job middleware](queues.md#job-middleware) instead.

<a name="testing"></a>
## Testing

Each test builds its own application with an empty `memory` cache, so one test's counts never reach another test. To test that a limit recovers as time passes, [travel in time](testing.md#time-travel) rather than wait:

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

Requests from a test come from `192.0.2.1`, the address that `httptest` gives them. To send requests from another guest, call `WithIP`, which returns a client whose requests come from the address you give:

```go
client.WithIP("203.0.113.7").PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
```

To test a limit for a logged-in user, whose requests a throttle counts together, send the requests from `client.ActingAs(&user)`.
