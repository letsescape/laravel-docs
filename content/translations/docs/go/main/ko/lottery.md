<!-- # Lottery -->
# Lottery

<!--
- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Drawing](#drawing)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you want code to run on only a share of your requests, such as logging extra detail for 1 request in 100, or asking 1 visitor in 20 to fill in a feedback survey. A lottery decides whether that code runs, with odds that you choose. Laravel draws a lottery itself to clean up expired [database sessions](session.md#the-database-session-table) on 1 request in 50. -->
때로는 요청 중 일부에서만 코드를 실행하고 싶을 수 있습니다. 예를 들어 요청 100건 중 1건에 대해 추가 세부 정보를 기록하거나, 방문자 20명 중 1명에게 피드백 설문 작성을 요청할 수 있습니다. 추첨은 지정한 확률에 따라 해당 코드를 실행할지 결정합니다. Laravel은 요청 50건 중 1건에서 만료된 [database sessions](session.md#the-database-session-table)을 정리하기 위해 자체적으로 추첨을 수행합니다.

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- `lottery.Odds(wins, outOf)` returns the odds, and `Draw` reports whether this draw wins. `Draw` takes a context, as a query does, so that a test can decide the draw's result. You may draw anywhere in your application, such as in a handler, middleware, or a job. For example, this dashboard handler asks for feedback on 1 visit in 20: -->
`lottery.Odds(wins, outOf)`은 확률을 반환하고, `Draw`은 이번 추첨의 당첨 여부를 알려줍니다. `Draw`은 쿼리처럼 컨텍스트를 받아 테스트에서 추첨 결과를 결정할 수 있게 합니다. 핸들러, 미들웨어, 작업 등 애플리케이션 어디서든 추첨할 수 있습니다. 예를 들어 이 대시보드 핸들러는 방문 20회 중 1회에 피드백을 요청합니다:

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

<!-- Every call to `Draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user. -->
`Draw`을 호출할 때마다 새로 추첨하므로, 같은 사용자라도 어떤 방문에서는 설문이 표시되고 다른 방문에서는 표시되지 않습니다. 사용자 10명 중 1명에게 새 기능을 출시할 때처럼 사용자마다 한 번 추첨하고 그 결과를 유지해야 한다면, 대신 [feature flag](feature-flags.md#defining-features) 안에서 추첨하세요. Laravel은 각 사용자의 플래그 결과를 저장합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. Pass `laraveltest.Lottery` when you build the client. This test makes every draw win, so the dashboard always asks for feedback: -->
무작위 결과는 테스트를 불안정하게 만들므로, 테스트에서 모든 추첨의 결과를 결정할 수 있습니다. 클라이언트를 생성할 때 `laraveltest.Lottery`을 전달하세요. 이 테스트는 모든 추첨에서 당첨되도록 하므로 대시보드가 항상 피드백을 요청합니다:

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

<!-- `laraveltest.Lottery` takes one of these results, which decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags: -->
`laraveltest.Lottery`은 다음 결과 중 하나를 받습니다. 이 결과는 세션 정리 추첨과 기능 플래그의 추첨을 포함하여 테스트 애플리케이션의 모든 추첨 결과를 결정합니다:

```go
// Every draw wins, whatever its odds...
laraveltest.Lottery(lottery.AlwaysWin)

// Every draw loses, whatever its odds...
laraveltest.Lottery(lottery.AlwaysLose)

// The next draw wins, then one loses, then draws are random again...
laraveltest.Lottery(lottery.Fix(true, false))
```

<!-- Each test builds its own application, so one test's `AlwaysWin` doesn't change the draws in another test running in parallel. -->
각 테스트는 자체 애플리케이션을 생성하므로, 한 테스트의 `AlwaysWin`은 병렬로 실행 중인 다른 테스트의 추첨에 영향을 주지 않습니다.

<!-- `lottery.Fix` gives its results to the application's draws in order, whichever code makes the draws. In an HTTP test, the session middleware may draw for cleanup before your handler runs. To decide a handler's draw, use `AlwaysWin` or `AlwaysLose`. To pin one feature's value, use [`laraveltest.FakeFeature`](feature-flags.md#testing). -->
`lottery.Fix`은 어떤 코드에서 추첨하든 애플리케이션의 추첨에 순서대로 결과를 제공합니다. HTTP 테스트에서는 핸들러가 실행되기 전에 세션 미들웨어가 정리를 위해 추첨할 수 있습니다. 핸들러의 추첨 결과를 결정하려면 `AlwaysWin` 또는 `AlwaysLose`를 사용하세요. 특정 기능 하나의 값을 고정하려면 [`laraveltest.FakeFeature`](feature-flags.md#testing)을 사용하세요.
