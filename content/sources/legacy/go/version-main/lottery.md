# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Sometimes you want code to run on only a share of your requests, such as logging extra detail for 1 request in 100, or asking 1 visitor in 20 to fill in a feedback survey. A lottery decides whether that code runs, with odds that you choose. Laravel draws a lottery itself to clean up expired [database sessions](session.md#the-database-session-table) on 1 request in 50.

<a name="drawing"></a>
## Drawing

`lottery.Odds(wins, outOf)` returns the odds, and `Draw` reports whether this draw wins. `Draw` takes a context, as a query does, so that a test can decide the draw's result. You may draw anywhere in your application, such as in a handler, middleware, or a job. For example, this dashboard handler asks for feedback on 1 visit in 20:

```go
package dashboard

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/lottery"
	"github.com/laravel/go-framework/web"
)

func Show(r *web.Request) *web.Response {
	return inertia.Render("Dashboard", inertia.Props{
		"survey": lottery.Odds(1, 20).Draw(r),
	})
}
```

Every call to `Draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user.

<a name="testing"></a>
## Testing

A random result makes a test flaky, so you may decide the result of every draw in a test. Pass `laraveltest.Lottery` when you build the client. This test makes every draw win, so the dashboard always asks for feedback:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"
	"github.com/laravel/go-framework/lottery"

	"app/tests"
)

func TestTheDashboardAsksForFeedback(t *testing.T) {
	client := tests.New(t, laraveltest.Lottery(lottery.AlwaysWin))

	client.Get("/dashboard").AssertInertia("Dashboard").AssertProp("survey", true)
}
```

`laraveltest.Lottery` takes one of these results, which decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags:

```go
// Every draw wins, whatever its odds...
laraveltest.Lottery(lottery.AlwaysWin)

// Every draw loses, whatever its odds...
laraveltest.Lottery(lottery.AlwaysLose)

// The next draw wins, then one loses, then draws are random again...
laraveltest.Lottery(lottery.Fix(true, false))
```

Each test builds its own application, so one test's `AlwaysWin` doesn't change the draws in another test running in parallel.

`lottery.Fix` gives its results to the application's draws in order, whichever code makes the draws. In an HTTP test, the session middleware may draw for cleanup before your handler runs. To decide a handler's draw, use `AlwaysWin` or `AlwaysLose`. To pin one feature's value, use [`laraveltest.FakeFeature`](feature-flags.md#testing).
