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
100 リクエスト中 1 件だけ追加診断を記録したり、20 人中 1 人にアンケートを表示したりと、一部のリクエストだけでコードを実行したい場合があります。lottery は指定した確率で実行を決めます。Laravel は内部で 100 リクエスト中 2 件の割合で期限切れの [sessions](session.md#the-database-session-table) を削除するために使います。

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- Define a lottery with `lottery.Odds(wins, outOf)` and call `Draw`, which returns `true` when the draw wins. `Draw` takes a context, such as the request `r`, so that a test can decide the draw's result. You may draw anywhere in your application, such as inside a handler or middleware. For example, this dashboard handler shows a survey on 1 visit in 20: -->
`lottery.Odds(wins, outOf)` で定義し、当選時に `true` を返す `Draw` を呼びます。`Draw` はリクエストの `r` などのコンテキストを受け取り、テストで結果を指定できます。ハンドラーやミドルウェアなど、どこでも抽選できます。次の例は 20 回の訪問中 1 回アンケートを表示します。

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
`Draw` は毎回新しく抽選するため、同じユーザーでも訪問によって表示が変わります。10 人中 1 人への機能公開など、ユーザーごとに一度抽選して維持する場合は [feature flag](feature-flags.md#defining-features) 内で行ってください。Laravel がユーザーごとの結果を保存します。

<a name="session-cleanup-odds"></a>
<!-- ### Session cleanup odds -->
### Session cleanup odds

<!-- The default odds of 2 in 100 suit most applications. If you'd like Laravel to clean up expired sessions more or less often, set `cfg.Session.Lottery` in your application's [`configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
既定の確率 100 回中 2 回は多くのアプリに適しています。期限切れセッションの削除頻度を変えるには、`bootstrap/app.go` の [`configure` function](configuration.md#changing-laravels-configuration) で `cfg.Session.Lottery` を設定します。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lottery = lottery.Odds(1, 50)
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. Pass `laraveltest.Lottery` when you build the test's client. This test makes every draw win, so the dashboard always asks for feedback: -->
ランダムな結果はテストを不安定にするため、すべての抽選結果を指定できます。クライアント作成時に `laraveltest.Lottery` を渡します。次のテストは毎回当選させ、常にフィードバックを求めます。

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
`laraveltest.Lottery` は次の結果のいずれかを受け取り、セッション削除や機能フラグも含むテストアプリ内の全抽選を決定します。

```go
// Every draw wins, whatever its odds...
laraveltest.Lottery(lottery.AlwaysWin)

// Every draw loses, whatever its odds...
laraveltest.Lottery(lottery.AlwaysLose)

// The next draw wins, then one loses, then draws are random again...
laraveltest.Lottery(lottery.Fix(true, false))
```

<!-- Each test builds its own application, so passing `AlwaysWin` to one test never affects draws in tests running in parallel. -->
各テストは独自のアプリを作るため、あるテストの `AlwaysWin` は並行実行中の他のテストに影響しません。

<!-- `lottery.Fix` supplies predetermined results to draws in the order they occur across the application. In an HTTP test, the session middleware may draw for cleanup before your handler runs, and a `share` function that [shares features with your pages](feature-flags.md#sharing-features-with-pages) may draw as well. To control a handler's draw reliably, use `AlwaysWin` or `AlwaysLose`, or use [`feature.Fake`](feature-flags.md#testing) to pin a specific feature flag. -->
`lottery.Fix` はアプリ全体の抽選順に固定結果を渡します。HTTP テストではハンドラー前にセッションミドルウェアが削除用の抽選を行い、[shares features with your pages](feature-flags.md#sharing-features-with-pages) を行う `share` 関数でも抽選する場合があります。確実に制御するには `AlwaysWin`、`AlwaysLose`、または特定フラグを固定する [`feature.Fake`](feature-flags.md#testing) を使います。
