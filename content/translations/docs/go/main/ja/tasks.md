<!-- # Concurrency and tasks -->
# Concurrency and tasks

<!--
- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
- [Time limits and pauses](#time-limits-and-pauses)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Background work](#background-work)
- [Ticks](#ticks)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
- [Time limits and pauses](#time-limits-and-pauses)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Background work](#background-work)
- [Ticks](#ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, such as telling a webhook that an order shipped, doesn't need to hold up the response at all. -->
リクエストでは、ダッシュボードに表示するユーザー数や注文数など、互いに独立した複数のデータが必要になることがよくあります。これらを並行して読み込むと、レスポンスにかかる時間は、すべてのクエリの所要時間の合計ではなく、最も遅いクエリの所要時間だけになります。注文の発送を Webhook に通知するような処理では、レスポンスを待たせる必要はまったくありません。

<!-- The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process. -->
`task` パッケージは、処理を並行して実行し、処理に制限時間を設け、後で結果を受け取る goroutine 内で処理を開始します。単独の `go` 文よりも、このパッケージを優先して使用してください。渡した各関数は、呼び出し元のアプリケーション、ログイン中のユーザー、トレースを保持するコンテキストを受け取るため、その中でもクエリ、キャッシュ、HTTP クライアント、ログ出力がハンドラー内と同じように機能します。関数内で発生したパニックは、`500` を返すエラーとして呼び出し元に戻されますが、自分で作成した goroutine 内でパニックが発生すると、プロセス全体が終了します。

<a name="running-work-concurrently"></a>
<!-- ## Running work concurrently -->
## Running work concurrently

<!-- To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently: -->
複数の関数を同時に実行してすべての完了を待つには、`task.Run` に渡してください。各関数が結果を書き込み、すべての関数が戻った後に `Run` が戻るため、その後でハンドラーが結果を読めます。たとえば、このダッシュボードのハンドラーはユーザー数と注文数を同時に集計します:

```go
package dashboard

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/task"
	"github.com/laravel/go-framework/web"
)

func Show(r *web.Request) *web.Response {
	var users, orders int
	err := task.Run(r,
		func(ctx context.Context) (err error) {
			users, err = db.Table("users").Count(ctx)
			return err
		},
		func(ctx context.Context) (err error) {
			orders, err = db.Table("orders").Count(ctx)
			return err
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]int{"users": users, "orders": orders})
}
```

<!-- Pass each function's `ctx` to its work, not `r`. When one function fails, `Run` returns that function's error, and the other functions' contexts end with it as the cause, so a query or HTTP request still in flight stops early rather than doing work nobody will read. -->
各関数の処理には、`r` ではなく、その関数の `ctx` を渡してください。ある関数が失敗すると、`Run` はその関数のエラーを返し、ほかの関数のコンテキストもそのエラーを原因として終了します。そのため、実行中のクエリや HTTP リクエストは、誰も結果を読み取らない処理を続けずに早期に停止します。

<a name="taking-the-first-result"></a>
<!-- ### Taking the first result -->
### Taking the first result

<!-- Sometimes two services can answer the same question, and you only need whichever answers first, such as two exchange-rate providers. `task.First` runs the functions concurrently and returns the result of the first one to finish. For example, this handler takes the faster of two providers: -->
2 つの為替レートプロバイダーのように、2 つのサービスが同じ問い合わせに応答でき、先に応答したほうの結果だけが必要な場合があります。`task.First` は関数を並行して実行し、最初に完了した関数の結果を返します。たとえば、次のハンドラーは、2 つのプロバイダーのうち速いほうの結果を採用します。

```go
package rates

import (
	"context"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/task"
	"github.com/laravel/go-framework/web"
)

func Latest(r *web.Request) *web.Response {
	res, err := task.First(r,
		func(ctx context.Context) (*httpclient.Response, error) {
			return httpclient.Get(ctx, "https://rates.example.com/latest")
		},
		func(ctx context.Context) (*httpclient.Response, error) {
			return httpclient.Get(ctx, "https://backup-rates.example.com/latest")
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped. -->
最初に戻った関数が、エラーを返した場合でも採用されます。1 つの関数が採用されると、`First` はほかの関数のコンテキストを終了し、それらの完了を待たずに戻るため、それらのリクエストはキャンセルされ、結果は破棄されます。

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which ties up your handler if the service hangs. To give work a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first: -->
外部へのリクエストは、リモートサービスが応答するまで待機するため、サービスがハングするとハンドラーが処理を進められなくなります。処理に期限を設けるには、制限時間と関数を `task.Timeout` に渡します。関数のコンテキストは制限時間に達すると終了し、`Timeout` は関数の結果を返すか、先に制限時間を過ぎた場合は `*task.TimeoutError` を返します。

```go
res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
	return httpclient.Get(ctx, "https://rates.example.com/latest")
})
if err != nil {
	return web.Fail(err)
}
```

<!-- A handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error and use the fallback instead, such as the rates you last stored in the [cache](cache.md): -->
`*task.TimeoutError` で失敗したハンドラーは、`504 Gateway Timeout` を返します。処理にフォールバックがある場合は、エラーを確認し、代わりにフォールバックを使用します。たとえば、[cache](cache.md) に最後に保存したレートを使用します:

```go
if _, ok := errors.AsType[*task.TimeoutError](err); ok {
	// Return the cached rates...
}
```

<!-- `Timeout` returns as soon as the limit passes, even if the function ignores its context. The `*task.TimeoutError` also matches `context.DeadlineExceeded` with `errors.Is`. -->
`Timeout` は、関数がコンテキストを無視していても、制限時間を過ぎるとすぐに戻ります。`*task.TimeoutError` は、`errors.Is` で `context.DeadlineExceeded` とも一致します。

<!-- To pause, such as between calls to an API that limits how often you may call it, use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, such as when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs: -->
呼び出し頻度が制限されている API の呼び出し間などで一時停止するには、`task.Sleep` を使用します。`time.Sleep` とは異なり、訪問者が離脱したときやサーバーがシャットダウンしたときなど、コンテキストが終了するとエラーを返して早期に戻るため、長い一時停止によって誰も必要としていない処理が実行され続けることはありません:

```go
for _, order := range orders {
	if err := shipping.Notify(ctx, order); err != nil {
		return err
	}
	if err := task.Sleep(ctx, 500*time.Millisecond); err != nil {
		return err
	}
}
```

<!-- Here `shipping.Notify` stands for code of your own that calls another service. -->
ここで `shipping.Notify` は、別のサービスを呼び出す独自のコードを表します。

<a name="starting-a-task"></a>
<!-- ## Starting a task -->
## Starting a task

<!-- Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once. Its `Wait` method waits for the function and returns its result. A method value such as `db.Table("orders").Count` is already a function of a context, so you may pass it directly: -->
ある処理を開始し、その間に別の処理を行い、後で同じハンドラー内で最初の処理の結果を取得したい場合があります。`task.Go` は専用の goroutine で関数を開始し、すぐに `*task.Task` を返します。その `Wait` メソッドは関数の完了を待ち、結果を返します。`db.Table("orders").Count` のようなメソッド値は、すでにコンテキストを引数に取る関数なので、そのまま渡せます:

```go
func Show(r *web.Request) *web.Response {
	orders := task.Go(r, db.Table("orders").Count)

	users, err := db.Table("users").Count(r)
	if err != nil {
		return web.Fail(err)
	}
	orderCount, err := orders.Wait()
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]int{"users": users, "orders": orderCount})
}
```

<!-- `Wait` returns the function's error, or a panic in it as an error, and nothing else reports them, so return them from your handler or [report](errors.md#reporting-errors) them yourself. The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that shutdown should wait for, use [background work](#background-work). -->
`Wait` は関数のエラーを返し、関数内で panic が発生した場合もエラーとして返します。これらはほかでは報告されないため、ハンドラーから返すか、自分で [report](errors.md#reporting-errors) してください。関数のコンテキストはリクエストの終了時に終了します。`Wait` を一度も呼び出さなくても関数は実行されますが、サーバーはシャットダウン時にその完了を待ちません。シャットダウン時に完了を待つ必要がある処理には、[background work](#background-work) を使用してください。

<a name="tasks-in-a-transaction"></a>
<!-- ## Tasks in a transaction -->
## Tasks in a transaction

<!-- A transaction runs one query at a time. Inside one, such as inside `db.Transaction` or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database), the functions you pass to the `task` package run one after another in your goroutine, in the order you pass them. `task.Go` runs its function before it returns, and `task.First` returns the first function's result. Your code gets the same results as it does outside a transaction, so a handler that loads its data with `task.Run` works the same in your tests. -->
トランザクションは、一度に 1 つのクエリを実行します。`db.Transaction` 内や [`RefreshDatabase`](testing.md#refreshing-the-database) を使用するテスト内など、トランザクション内では、`task` パッケージに渡した関数は、渡した順序で、呼び出し元の goroutine 内で順次実行されます。`task.Go` は戻る前に関数を実行し、`task.First` は最初の関数の結果を返します。コードはトランザクションの外と同じ結果を得られるため、`task.Run` でデータを読み込むハンドラーはテストでも同じように動作します。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When nobody needs to wait for some work, such as telling a webhook that an order shipped, start it with `r.Background` in a handler, or with `laravel.Background` in a command or a job. The handler returns its response right away, while the work keeps running with a context that carries the application but not the request's cancellation or transaction: -->
注文の発送を webhook に通知する場合など、誰も処理の完了を待つ必要がない場合は、ハンドラーでは `r.Background`、コマンドやジョブでは `laravel.Background` で処理を開始します。ハンドラーはすぐにレスポンスを返し、処理はアプリケーションを引き継ぎつつ、リクエストのキャンセルやトランザクションは引き継がないコンテキストで実行を続けます:

```go
r.Background(func(ctx context.Context) error {
	return webhooks.OrderShipped(ctx, order.ID)
})
```

<!-- Laravel reports the work's error or panic, and the server waits for the work when it shuts down, up to `SERVER_SHUTDOWN_TIMEOUT`. To learn more, check out the context guide's section on [background work](context.md#background-work). -->
Laravel は処理のエラーやパニックを報告し、サーバーはシャットダウン時に最大 `SERVER_SHUTDOWN_TIMEOUT` まで処理の完了を待ちます。詳しくは、コンテキストガイドの [background work](context.md#background-work) のセクションを参照してください。

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> バックグラウンド処理は [queue](queues.md) ではありません。再試行されることはなく、クラッシュすると失われます。カードへの請求や領収書の送信など、必ず実行する必要がある処理には、代わりにキューに登録するジョブをディスパッチしてください。

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts that you buffer so that you don't write to the database on every request. A tick runs a function at an interval inside each server process, so you may flush that state every few seconds. List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
リクエストのたびにデータベースへ書き込まないようにバッファリングする閲覧数など、各サーバーのメモリに保持される状態もあります。tick は各サーバープロセス内で一定の間隔で関数を実行するため、その状態を数秒ごとにフラッシュできます。`bootstrap/app.go` 内の `Options.Ticks` に tick を列挙してください。

```go
Ticks: []laravel.Tick{
	{Name: "flush-view-counts", Every: 10 * time.Second, Run: counts.Flush, RunOnShutdown: true},
},
```

<!-- Only `serve` runs ticks. In a test, run a tick by its name with the client's `Tick` method, then assert on what it did: -->
tick を実行するのは `serve` だけです。テストでは、クライアントの `Tick` メソッドで名前を指定して tick を実行し、その実行結果をアサートします。

```go
if err := client.Tick("flush-view-counts"); err != nil {
	t.Fatal(err)
}
```

<!-- To learn about a tick's other fields, such as `Immediately` and `Jitter`, check out the scheduling guide's section on [ticks](scheduling.md#ticks). -->
`Immediately` や `Jitter` など、tick のその他のフィールドについては、スケジューリングガイドの [ticks](scheduling.md#ticks) のセクションを参照してください。
