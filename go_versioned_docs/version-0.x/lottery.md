<!-- # Lottery -->
# Lottery

- [Introduction](#introduction)
- [Drawing](#drawing)
    - [Session cleanup odds](#session-cleanup-odds)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes you want code to run on only a fraction of your requests, such as logging extra diagnostics for 1 request in 100 or showing a feedback survey to 1 visitor in 20. A lottery decides whether an action runs based on the odds you specify. Laravel uses a lottery internally to prune expired [sessions](session.md#the-database-session-table) on 2 out of every 100 requests. -->
100개 요청 중 하나에만 진단 정보를 추가 기록하거나 방문자 20명 중 한 명에게 설문을 보여 주는 등 일부 요청에서만 코드를 실행하고 싶을 때가 있습니다. lottery는 지정한 확률로 실행 여부를 결정합니다. Laravel은 내부적으로 요청 100개 중 2개에서 만료된 [sessions](session.md#the-database-session-table)을 정리할 때 사용합니다.

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- Define a lottery with `lottery.Odds(wins, outOf)` and call `Draw`, which returns `true` when the draw wins. `Draw` takes a context, such as the request `r`, so that a test can decide the draw's result. You may draw anywhere in your application, such as inside a handler or middleware. For example, this dashboard handler shows a survey on 1 visit in 20: -->
`lottery.Odds(wins, outOf)`로 정의하고 당첨 시 `true`를 반환하는 `Draw`를 호출하세요. `Draw`는 요청 `r` 같은 컨텍스트를 받아 테스트에서 결과를 정할 수 있습니다. 핸들러나 미들웨어 등 어디서나 추첨할 수 있습니다. 다음 대시보드 핸들러는 방문 20회 중 한 번 설문을 보여 줍니다.

```go
package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/lottery"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	return inertia.Render("Dashboard", inertia.Props{
		"survey": lottery.Odds(1, 20).Draw(r),
	})
}
```

<!-- Every call to `Draw` is a new draw, so the same user sees the survey on some visits and not on others. When each user should get one draw and keep its result, such as when you roll a new feature out to 1 user in 10, draw inside a [feature flag](feature-flags.md#defining-features) instead. Laravel stores the flag's result for each user. -->
`Draw`를 호출할 때마다 새 추첨이므로 같은 사용자도 방문에 따라 설문이 보이거나 보이지 않습니다. 10명 중 한 명에게 새 기능을 공개하는 것처럼 사용자별로 한 번 추첨한 결과를 유지하려면 [feature flag](feature-flags.md#defining-features) 안에서 추첨하세요. Laravel은 사용자별 결과를 저장합니다.

<a name="session-cleanup-odds"></a>
<!-- ### Session cleanup odds -->
### Session cleanup odds

<!-- The default odds of 2 in 100 suit most applications. If you'd like Laravel to clean up expired sessions more or less often, set `cfg.Session.Lottery` in your application's [`configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
100번 중 2번인 기본 확률은 대부분의 애플리케이션에 적합합니다. 세션 정리 빈도를 바꾸려면 `bootstrap/app.go`의 [`configure` function](configuration.md#changing-laravels-configuration)에서 `cfg.Session.Lottery`를 설정하세요.

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lottery = lottery.Odds(1, 50)
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. Pass `laraveltest.Lottery` when you build the test's client. This test makes every draw win, so the dashboard always asks for feedback: -->
무작위 결과는 테스트를 불안정하게 하므로 테스트의 모든 추첨 결과를 정할 수 있습니다. 클라이언트 생성 시 `laraveltest.Lottery`를 전달하세요. 다음 테스트는 항상 당첨되어 대시보드가 항상 피드백을 요청하게 합니다.

```go
package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/lottery"

	"app/database/factories"
	"app/tests"
)

func TestTheDashboardAsksForFeedback(t *testing.T) {
	client := tests.New(t, laraveltest.Lottery(lottery.AlwaysWin))
	user := client.Create(factories.User)

	client.ActingAs(&user).
		Get("/dashboard").
		AssertInertia("Dashboard").
		AssertProp("survey", true)
}
```

<!-- `laraveltest.Lottery` takes one of these results, which decide every draw in the test's application, including the session cleanup draw and the draws in your feature flags: -->
`laraveltest.Lottery`는 다음 결과 중 하나를 받아 세션 정리와 기능 플래그를 포함한 테스트 애플리케이션의 모든 추첨을 결정합니다.

```go
// Every draw wins, whatever its odds...
laraveltest.Lottery(lottery.AlwaysWin)

// Every draw loses, whatever its odds...
laraveltest.Lottery(lottery.AlwaysLose)

// The next draw wins, then one loses, then draws are random again...
laraveltest.Lottery(lottery.Fix(true, false))
```

<!-- Each test builds its own application, so passing `AlwaysWin` to one test never affects draws in tests running in parallel. -->
각 테스트는 자체 애플리케이션을 만들므로 한 테스트의 `AlwaysWin`은 병렬 실행되는 다른 테스트에 영향을 주지 않습니다.

<!-- `lottery.Fix` supplies predetermined results to draws in the order they occur across the application. In an HTTP test, the session middleware may draw for cleanup before your handler runs, and a `share` function that [shares features with your pages](feature-flags.md#sharing-features-with-pages) may draw as well. To control a handler's draw reliably, use `AlwaysWin` or `AlwaysLose`, or use [`feature.Fake`](feature-flags.md#testing) to pin a specific feature flag. -->
`lottery.Fix`는 애플리케이션 전체에서 추첨이 발생하는 순서대로 정해진 결과를 제공합니다. HTTP 테스트에서는 핸들러 전에 세션 미들웨어가 정리용 추첨을 하고 [shares features with your pages](feature-flags.md#sharing-features-with-pages)를 수행하는 `share` 함수도 추첨할 수 있습니다. 핸들러 추첨을 확실히 제어하려면 `AlwaysWin`이나 `AlwaysLose`, 또는 특정 플래그를 고정하는 [`feature.Fake`](feature-flags.md#testing)를 사용하세요.
