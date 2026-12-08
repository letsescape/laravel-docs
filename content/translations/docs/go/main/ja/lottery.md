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
リクエストの一部でのみコードを実行したい場合があります。たとえば、100件のリクエストのうち1件で詳細なログを記録したり、20人の訪問者のうち1人にフィードバックアンケートへの回答を依頼したりする場合です。抽選は、指定した確率でそのコードを実行するかどうかを決定します。Laravel自体も、50件のリクエストのうち1件で期限切れの[database sessions](session.md#the-database-session-table)を削除するために抽選を行います。

<a name="drawing"></a>
<!-- ## Drawing -->
## Drawing

<!-- `lottery.Odds(wins, outOf)` returns the odds, and `Draw` reports whether this draw wins. `Draw` takes a context, as a query does, so that a test can decide the draw's result. You may draw anywhere in your application, such as in a handler, middleware, or a job. For example, this dashboard handler asks for feedback on 1 visit in 20: -->
`lottery.Odds(wins, outOf)`は確率を返し、`Draw`は今回の抽選が当たりかどうかを返します。`Draw`はクエリと同様にコンテキストを受け取るため、テストで抽選結果を指定できます。ハンドラー、ミドルウェア、ジョブなど、アプリケーション内のどこでも抽選を行えます。たとえば、次のダッシュボードハンドラーは、20回の訪問のうち1回でフィードバックを求めます。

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
`Draw`を呼び出すたびに新たな抽選が行われるため、同じユーザーでも、訪問時にアンケートが表示されることもあれば、表示されないこともあります。10人のユーザーのうち1人に新機能を公開する場合など、ユーザーごとに一度だけ抽選し、その結果を保持する必要がある場合は、代わりに[feature flag](feature-flags.md#defining-features)内で抽選を行ってください。Laravelはユーザーごとにフラグの結果を保存します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A random result makes a test flaky, so you may decide the result of every draw in a test. Pass `laraveltest.Lottery` when you build the client. This test makes every draw win, so the dashboard always asks for feedback: -->
結果がランダムだとテストが不安定になるため、テスト内のすべての抽選結果を指定できます。クライアントを構築するときに`laraveltest.Lottery`を渡してください。このテストではすべての抽選を当たりにするため、ダッシュボードは常にフィードバックを求めます。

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
`laraveltest.Lottery`は次の結果のいずれかを受け取ります。これらの結果によって、セッションのクリーンアップの抽選やフィーチャーフラグ内の抽選を含め、テストのアプリケーション内のすべての抽選結果が決まります。

```go
// Every draw wins, whatever its odds...
laraveltest.Lottery(lottery.AlwaysWin)

// Every draw loses, whatever its odds...
laraveltest.Lottery(lottery.AlwaysLose)

// The next draw wins, then one loses, then draws are random again...
laraveltest.Lottery(lottery.Fix(true, false))
```

<!-- Each test builds its own application, so one test's `AlwaysWin` doesn't change the draws in another test running in parallel. -->
各テストは独自のアプリケーションを構築するため、あるテストの`AlwaysWin`が、並列で実行されている別のテストの抽選に影響することはありません。

<!-- `lottery.Fix` gives its results to the application's draws in order, whichever code makes the draws. In an HTTP test, the session middleware may draw for cleanup before your handler runs. To decide a handler's draw, use `AlwaysWin` or `AlwaysLose`. To pin one feature's value, use [`laraveltest.FakeFeature`](feature-flags.md#testing). -->
`lottery.Fix`は、どのコードが抽選を行うかにかかわらず、アプリケーションの抽選に順番に結果を渡します。HTTPテストでは、ハンドラーが実行される前に、セッションミドルウェアがクリーンアップのための抽選を行うことがあります。ハンドラーの抽選結果を指定するには、`AlwaysWin`または`AlwaysLose`を使用してください。特定の機能の値を固定するには、[`laraveltest.FakeFeature`](feature-flags.md#testing)を使用してください。
