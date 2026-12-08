<!-- # Concurrency and Tasks -->
# Concurrency and Tasks

- [Introduction](#introduction)
- [Running work concurrently](#running-work-concurrently)
    - [Taking the first result](#taking-the-first-result)
    - [Limiting how many run at once](#limiting-how-many-run-at-once)
- [Time limits and pauses](#time-limits-and-pauses)
- [Background work](#background-work)
- [Starting a task](#starting-a-task)
- [Tasks in a transaction](#tasks-in-a-transaction)
- [Ticks](#ticks)
    - [Choosing where ticks run](#choosing-where-ticks-run)
    - [Testing ticks](#testing-ticks)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, such as telling a webhook that an order shipped, doesn't need to hold up the response at all. -->
リクエストでは、ダッシュボードのユーザー数と注文数など、互いに独立した複数のデータが必要になることがあります。同時に読み込めば、応答時間はすべてのクエリの合計ではなく、最も遅いクエリの時間で済みます。注文の発送を Webhook に通知するような処理は、レスポンスを待たせる必要さえありません。

<!-- The `task` package runs work concurrently, gives work a time limit, and starts work in a goroutine whose result you collect later. Prefer it to a bare `go` statement. Each function you pass receives a context that carries the caller's application, logged-in user, and trace, so queries, the cache, the HTTP client, and logging work in it as they do in your handler. A panic in the function comes back to you as an error that responds with a `500`, where a panic in a goroutine of your own ends the whole process. -->
`task` パッケージは処理の並行実行、時間制限、後から結果を取得する goroutine での処理開始を提供します。単独の `go` 文より、このパッケージを優先してください。渡した各関数は、呼び出し元のアプリケーション、ログイン中のユーザー、トレースを含むコンテキストを受け取るため、クエリ、キャッシュ、HTTP クライアント、ログはハンドラーと同じように動作します。関数内の panic は `500` を返すエラーとして戻りますが、独自の goroutine 内の panic はプロセス全体を終了させます。

<a name="running-work-concurrently"></a>
<!-- ## Running work concurrently -->
## Running work concurrently

<!-- To run several functions at once and wait for all of them, pass them to `task.Run`. Each function writes its own result, and `Run` returns once every function has returned, so the handler may read the results after it. For example, this dashboard handler counts users and orders concurrently: -->
複数の関数を同時に実行してすべての完了を待つには、`task.Run` に渡してください。各関数が結果を書き込み、すべての関数が戻った後に `Run` が戻るため、その後でハンドラーが結果を読めます。たとえば、このダッシュボードのハンドラーはユーザー数と注文数を同時に集計します:

```go
package dashboard

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/task"
	"go.laravel.com/web"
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
各関数の処理には、`r` ではなく、その関数の `ctx` を渡してください。1つの関数が失敗すると `Run` はそのエラーを返し、他の関数のコンテキストもそのエラーを原因として終了します。そのため、実行中のクエリや HTTP リクエストは、誰も使わない結果のために処理を続けず、早期に停止します。

<!-- When you have two functions that each return a value, `task.Both` runs them concurrently and returns both values without declaring outer variables: -->
それぞれ値を返す関数が2つある場合、`task.Both` は外側の変数を宣言せずに両方を同時実行し、2つの値を返します:

```go
users, orders, err := task.Both(r,
	func(ctx context.Context) (int, error) { return db.Table("users").Count(ctx) },
	func(ctx context.Context) (int, error) { return db.Table("orders").Count(ctx) },
)
```

<!-- When the set of tasks is decided dynamically, such as in a loop or behind conditionals, create a group with `task.NewGroup`, start each function with `g.Go`, and wait for all of them with `g.Wait`: -->
ループや条件分岐などでタスクの集合が動的に決まる場合は、`task.NewGroup` でグループを作り、`g.Go` で各関数を開始し、`g.Wait` ですべての完了を待ってください:

```go
g := task.NewGroup(r)
g.Go(func(ctx context.Context) error { return syncContacts(ctx) })
if includeBilling {
	g.Go(func(ctx context.Context) error { return syncInvoices(ctx) })
}
if err := g.Wait(); err != nil {
	return web.Fail(err)
}
```

<a name="taking-the-first-result"></a>
<!-- ### Taking the first result -->
### Taking the first result

<!-- Sometimes two services can answer the same question, and you only need whichever answers first. To race several functions and continue as soon as one finishes, pass them to `task.First`, which returns the result of the first function to return. For example, this handler queries two exchange-rate providers and responds with whichever answers first: -->
2つのサービスが同じ質問に答えられ、先に返った応答だけが必要な場合があります。複数の関数を競合させ、1つが終了したらすぐ続行するには、`task.First` に渡してください。最初に戻った関数の結果を返します。たとえば、このハンドラーは2つの為替レートプロバイダに問い合わせ、先に得られた応答を返します:

```go
package rates

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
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

<!-- The first function to return wins, even when it returns an error. Once one function wins, `First` ends the other functions' contexts and returns without waiting for them, so their requests are canceled and their results are dropped. Queries and HTTP requests stop when their context ends, but a function of your own should check its `ctx` too, so it doesn't keep running after it has lost. -->
最初に戻った関数が、エラーを返した場合でも採用されます。1つの関数が先に完了すると、`First` は他の関数のコンテキストを終了し、完了を待たずに戻るため、残りのリクエストはキャンセルされ、結果は破棄されます。クエリや HTTP リクエストはコンテキストの終了で停止しますが、独自の関数でも `ctx` を確認し、採用されなかった後に実行を続けないようにしてください。

<a name="limiting-how-many-run-at-once"></a>
<!-- ### Limiting how many run at once -->
### Limiting how many run at once

<!-- Sometimes you have a list of things to fetch, such as the profile of each organization a user belongs to, and the API you call limits how many requests you may send at once. `task.Map` calls a function for each item, with at most the number of calls you give it running at the same time, and returns the results in the order of the items. For example, this handler fetches each organization's profile, five at a time: -->
ユーザーが所属する各組織のプロフィールなど、複数の取得対象があり、呼び出す API が同時リクエスト数を制限する場合があります。`task.Map` は各項目に対して関数を呼び出し、同時実行数を指定した数以下に制限して、項目順に結果を返します。たとえば、このハンドラーは各組織のプロフィールを5件ずつ取得します:

```go
package organizations

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Index(r *web.Request) *web.Response {
	orgs := []string{"laravel", "golang", "kubernetes"}

	responses, err := task.Map(
		r,
		orgs,
		5,
		func(ctx context.Context, org string) (*httpclient.Response, error) {
			return httpclient.URLParameters("org", org).Get(ctx, "https://api.github.com/orgs/{org}")
		},
	)
	if err != nil {
		return web.Fail(err)
	}

	profiles := make([]map[string]any, len(responses))
	for i, res := range responses {
		profile, err := res.JSON[map[string]any]()
		if err != nil {
			return web.Fail(err)
		}
		profiles[i] = profile
	}

	return web.JSON(profiles)
}
```

<!-- `responses[0]` is the response for `laravel`, whichever request finished first. When one call fails, `Map` returns that call's error, starts no more calls, and ends the context of the calls still running, as `task.Run` does. -->
どのリクエストが先に終了しても、`responses[0]` は `laravel` の応答です。1つの呼び出しが失敗すると `Map` はそのエラーを返し、新しい呼び出しを開始せず、`task.Run` と同様に実行中の呼び出しのコンテキストを終了します。

<!-- When the work produces no result slice, such as sending notifications to a list of recipients, use `task.Each` instead: -->
宛先のリストに通知を送る場合など、結果のスライスを生成しない処理には、代わりに `task.Each` を使ってください:

```go
err := task.Each(r, emails, 5, func(ctx context.Context, email string) error {
	return mail.Send(ctx, email, welcome)
})
```

<a name="time-limits-and-pauses"></a>
<!-- ## Time limits and pauses -->
## Time limits and pauses

<!-- An outgoing request waits as long as the remote service takes, which can tie up your handler if the service hangs. To enforce a deadline, pass a limit and a function to `task.Timeout`. The function's context ends at the limit, and `Timeout` returns the function's result, or a `*task.TimeoutError` when the limit passes first: -->
外向きのリクエストはリモートサービスが応答するまで待つため、サービスが停止するとハンドラーを拘束する場合があります。期限を設けるには、制限時間と関数を `task.Timeout` に渡してください。制限時間で関数のコンテキストが終了し、`Timeout` は関数の結果を返すか、先に期限が過ぎた場合は `*task.TimeoutError` を返します:

```go
package rates

import (
	"context"
	"time"

	"go.laravel.com/httpclient"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

func Latest(r *web.Request) *web.Response {
	res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
		return httpclient.Get(ctx, "https://rates.example.com/latest")
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- `Timeout` returns as soon as the limit passes, even if the function ignores its context, and a handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error with `errors.AsType` and use the fallback instead, such as the rates you last stored in the [cache](cache.md): -->
関数がコンテキストを無視していても、`Timeout` は期限が過ぎるとすぐ戻り、`*task.TimeoutError` で失敗したハンドラーは `504 Gateway Timeout` を返します。代替手段がある場合は、`errors.AsType` でエラーを確認し、[cache](cache.md) に最後に保存した為替レートなどを使ってください:

```go
func Latest(r *web.Request) *web.Response {
	res, err := task.Timeout(r, 3*time.Second, func(ctx context.Context) (*httpclient.Response, error) {
		return httpclient.Get(ctx, "https://rates.example.com/latest")
	})
	if _, ok := errors.AsType[*task.TimeoutError](err); ok {
		rates, _, err := cache.Get[string](r, "rates")
		if err != nil {
			return web.Fail(err)
		}

		return web.Text(rates)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- To pause, such as between calls to an API that limits how often you may call it, use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, such as when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs: -->
呼び出し頻度を制限する API へのリクエストの合間などで一時停止するには、`task.Sleep` を使ってください。`time.Sleep` と異なり、訪問者が離れたりサーバーが終了したりしてコンテキストが終わると、エラーを返して早期終了します。そのため、長い待機時間によって不要な処理が続くことを防げます:

```go
if err := task.Sleep(ctx, 500*time.Millisecond); err != nil {
	return err
}
```

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- When the user doesn't need to wait for some work to finish, start it with `r.Background`. The work starts right away in a goroutine of its own while your handler returns its response. For example, this handler marks an order as shipped and tells a webhook in the background: -->
ユーザーが完了を待つ必要のない処理は、`r.Background` で開始してください。ハンドラーがレスポンスを返す間に、専用の goroutine ですぐに処理を開始します。たとえば、このハンドラーは注文を発送済みにし、バックグラウンドで Webhook に通知します:

```go
package orders

import (
	"context"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"
)

func Ship(r *web.Request) *web.Response {
	id, err := r.PathInt("order")
	if err != nil {
		return web.Fail(err)
	}

	// Mark the order as shipped...

	r.Background(func(ctx context.Context) error {
		_, err := httpclient.JSON(map[string]int64{"order_id": id}).
			EnsureSuccessful().
			Post(ctx, "https://example.com/webhooks/shipped")

		return err
	})

	return web.Back()
}
```

<!-- The work's context carries the application, but not the request's cancellation or transaction, so the work carries on once the response has been sent. Read what the work needs from the request before you start it, such as the order's ID above, since the request's body and uploads are gone once the handler returns. Laravel [reports](errors.md#reporting-errors) the work's error or panic as it reports a handler's. Inside a transaction, the work starts once the transaction commits, so a webhook never hears about an order that was rolled back. -->
処理のコンテキストはアプリケーションを保持しますが、リクエストのキャンセルやトランザクションは引き継がないため、応答の送信後も処理は続きます。ハンドラーが戻るとリクエスト本文とアップロードは失われるので、先ほどの注文 ID のように必要な値は処理開始前にリクエストから読み取ってください。Laravel はハンドラーと同様に、処理のエラーや panic を報告([reports](errors.md#reporting-errors))します。トランザクション内ではコミット後に開始するため、ロールバックされた注文を Webhook に通知することはありません。

<!-- During a graceful shutdown, the server waits for background work in progress, up to `SERVER_SHUTDOWN_TIMEOUT`. Commands and jobs start background work by passing their `ctx` to `laravel.Background`, and a command waits for its background work before the process exits. To learn more, check out the console guide's section on [background work](console.md#background-work). -->
グレースフルシャットダウンでは、サーバーは実行中のバックグラウンド処理を `SERVER_SHUTDOWN_TIMEOUT` まで待ちます。コマンドやジョブは、自身の `ctx` を `laravel.Background` に渡してバックグラウンド処理を開始します。コマンドはプロセス終了前にその完了を待ちます。詳しくはコンソールガイドの [background work](console.md#background-work) を参照してください。

> [!WARNING]
> バックグラウンド処理は [queue](queues.md) の代わりにはなりません。失敗しても再試行せず、クラッシュすると未完了の処理は失われます。カードへの請求や領収書の送信など、確実な完了が必要な処理は、代わりにキューへジョブをディスパッチしてください。

<a name="starting-a-task"></a>
<!-- ## Starting a task -->
## Starting a task

<!-- Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once, and the task's `Wait` method waits for the function and returns its result. A method value such as `db.Table("orders").Count` is already a function of a context, so you may pass it directly: -->
処理を開始してから別のことを行い、同じハンドラー内で後から結果を取得したい場合があります。`task.Go` は専用の goroutine で関数を開始し、すぐに `*task.Task` を返します。タスクの `Wait` メソッドは関数の完了を待って結果を返します。`db.Table("orders").Count` のようなメソッド値はすでにコンテキストを受け取る関数なので、そのまま渡せます:

```go
package dashboard

import (
	"go.laravel.com/db"
	"go.laravel.com/task"
	"go.laravel.com/web"
)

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

<!-- `Wait` returns the function's error, or a panic in it as an error. Laravel doesn't report a task's error on its own, so return it from your handler or [report](errors.md#reporting-errors) it yourself. -->
`Wait` は関数のエラーを返し、関数内の panic もエラーとして返します。Laravel はタスクのエラーを自動的には報告しないため、ハンドラーから返すか、自分で報告([report](errors.md#reporting-errors))してください。

<!-- The function's context ends when the request does. If you never call `Wait`, the function still runs, but the server doesn't wait for it when it shuts down. For work that a graceful shutdown should wait for, use [background work](#background-work). -->
関数のコンテキストはリクエストとともに終了します。`Wait` を呼ばなくても関数は実行されますが、サーバーは終了時にその完了を待ちません。グレースフルシャットダウンで待つべき処理には、[background work](#background-work) を使ってください。

<a name="tasks-in-a-transaction"></a>
<!-- ## Tasks in a transaction -->
## Tasks in a transaction

<!-- Inside a transaction, such as inside `db.Transaction` or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database), the functions you pass to the `task` package still run at the same time, and their queries run in the transaction. A transaction runs one query at a time, so the functions' queries take turns on its connection, while their other work, such as HTTP requests, runs at once. This means a handler that loads its data with `task.Run` works the same in your tests as it does in production. To run goroutines of your own inside a transaction, check out the database guide's section on [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction). -->
`db.Transaction` 内や [`RefreshDatabase`](testing.md#refreshing-the-database) を使うテストなど、トランザクション内でも `task` パッケージに渡した関数は同時に実行され、クエリはトランザクション内で動作します。トランザクションは一度に1つのクエリを実行するため、各関数のクエリは同じ接続で順番に処理され、HTTP リクエストなど他の処理は同時に実行されます。つまり、`task.Run` でデータを読み込むハンドラーは、テストでも本番と同じように動作します。トランザクション内で独自の goroutine を実行するには、データベースガイドの [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction) を参照してください。

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Sometimes each process of your application keeps state in memory, such as view counts that you buffer and flush every few seconds, rather than writing to the database on every request. A tick runs a function at an interval inside each running server process and each [queue worker](queues.md#running-the-worker). List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
リクエストごとにデータベースに書く代わりに、閲覧数をバッファに貯めて数秒ごとに保存するなど、アプリケーションの各プロセスがメモリに状態を保持する場合があります。tick は実行中の各サーバープロセスと各 [queue worker](queues.md#running-the-worker) 内で、一定間隔で関数を実行します。`bootstrap/app.go` の `Options.Ticks` に tick を列挙してください:

```go
func Options() laravel.Options {
	return laravel.Options{
		// ...
		Ticks: []laravel.Tick{
			{
				Name:          "flush-view-counts",
				Every:         10 * time.Second,
				When:          func(host laravel.Host) bool { return host.IsServer() },
				Run:           flushViewCounts,
				RunOnShutdown: true,
			},
		},
	}
}

func flushViewCounts(ctx context.Context) error {
	return services.From(ctx).ViewCounts.Flush(ctx)
}
```

<!-- Here `ViewCounts` stands for a service of your own that buffers the counts in memory. A tick's `Run` function receives a context that carries the application, so your services, configuration, queries, and logging work in it as they do in a handler. Laravel [reports](errors.md#reporting-errors) a tick's error or panic, as it reports a handler's, and the next tick runs as usual. A [package](packages.md) adds ticks with `app.Ticks` in its `Register` method. -->
ここで `ViewCounts` は、件数をメモリに貯める独自のサービスを表します。tick の `Run` 関数はアプリケーションを含むコンテキストを受け取るので、サービス、設定、クエリ、ログはハンドラーと同じように動作します。Laravel はハンドラーと同様に tick のエラーや panic を報告([reports](errors.md#reporting-errors))し、次の tick は通常どおり実行します。[package](packages.md) は `Register` メソッドで `app.Ticks` を使って tick を追加します。

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may configure a tick with these fields: -->
間隔は前の tick の完了時点から数えるため、tick が重なって実行されることはありません。次のフィールドで設定できます:

| フィールド | 効果 |
| --- | --- |
| `Name` | ログ行と [tests](#testing-ticks) で使う tick の名前です。各 tick に固有の名前が必要です。 |
| `Immediately` | 1回分の間隔を待たず、プロセスの開始直後に最初の tick を実行します。 |
| `Jitter` | 同時に起動したプロセスの tick が足並みをそろえて実行されないよう、間隔をこの値までランダムに延長または短縮して待ちます。`Every` より短くする必要があります。 |
| `RunOnShutdown` | プロセス停止時に、実行中のリクエスト、ジョブ、バックグラウンド処理が終了してから最後に1回 tick を実行し、それらがバッファに貯めた内容の消失を防ぎます。 |
| `When` | 関数が `true` を返す [hosts](#choosing-where-ticks-run) でだけ tick を実行します。 |

<!-- Ticks run in `serve`, in every [queue worker](queues.md#running-the-worker) (`queue:work`), and in [long-running console commands](console.md#long-running-commands) that implement `WithTicks() bool`. Other commands, the scheduler, and tests don't run them on their own. -->
tick は `serve`、すべての [queue worker](queues.md#running-the-worker)(`queue:work`)、`WithTicks() bool` を実装した [long-running console commands](console.md#long-running-commands) で実行されます。他のコマンド、スケジューラ、テストでは自動的に実行されません。

> [!NOTE]
> 条件に一致するすべてのプロセスが各 tick を独立して実行します。すべてのサーバーを通じて1回だけ、または1日の特定の時刻に実行する処理には、[scheduler](scheduling.md) を使ってください。

<a name="choosing-where-ticks-run"></a>
<!-- ### Choosing where ticks run -->
### Choosing where ticks run

<!-- Some ticks only apply to one kind of process. For example, if only HTTP requests increment your buffered view counts, queue workers have nothing to flush. Set `When` on a tick to inspect the current `laravel.Host` and return `true` when the tick should run (Laravel calls `When` before each tick, so you may also check configuration values): -->
1種類のプロセスだけに適用する tick もあります。たとえば HTTP リクエストだけがバッファ内の閲覧数を増やす場合、キューワーカーには保存する内容がありません。tick の `When` を設定して現在の `laravel.Host` を調べ、実行すべきときに `true` を返してください(Laravel は各 tick の前に `When` を呼ぶため、設定値も確認できます):

```go
Ticks: []laravel.Tick{
	{
		Name:  "flush-view-counts",
		Every: 10 * time.Second,
		When:  func(host laravel.Host) bool { return host.IsServer() },
		Run:   flushViewCounts,
	},
	{
		Name:  "flush-job-metrics",
		Every: 10 * time.Second,
		When:  func(host laravel.Host) bool { return host.IsWorker() },
		Run:   flushJobMetrics,
	},
	{
		Name:  "flush-priority-metrics",
		Every: 10 * time.Second,
		When: func(host laravel.Host) bool {
			return host.IsWorker() && slices.Contains(host.Queues, "high")
		},
		Run: flushPriorityMetrics,
	},
}
```

<!-- `host.IsServer()` matches the HTTP server, `host.IsWorker()` matches `queue:work` (with `host.Connection` and `host.Queues`), and `host.IsCommand()` matches a [long-running command](console.md#long-running-commands) that enables ticks (with `host.Command`). -->
`host.IsServer()` は HTTP サーバー、`host.IsWorker()` は `queue:work`(`host.Connection` と `host.Queues` を伴います)、`host.IsCommand()` は tick を有効にした [long-running command](console.md#long-running-commands)(`host.Command` を伴います)に一致します。

<!-- You may also inspect the current host anywhere in your application, such as inside a job or service, by calling `laravel.CurrentHost(ctx)`. It returns `false` in one-off console commands and tests: -->
ジョブやサービスの内部など、アプリケーションのどこからでも `laravel.CurrentHost(ctx)` を呼び出して現在のホストを調べられます。単発のコンソールコマンドやテストでは `false` を返します:

```go
if host, ok := laravel.CurrentHost(ctx); ok && host.IsWorker() {
	// Running in a queue worker...
}
```

<a name="testing-ticks"></a>
<!-- ### Testing ticks -->
### Testing ticks

<!-- Tests don't run ticks on a timer. To run a tick in a test, call the client's `Tick` method with the tick's name, then assert on what the tick did. With [`RefreshDatabase`](testing.md#refreshing-the-database), the tick's queries run in the client's transaction: -->
テストではタイマーで tick を実行しません。テスト内で実行するには、tick の名前を指定してクライアントの `Tick` メソッドを呼び出し、その処理結果を検証してください。[`RefreshDatabase`](testing.md#refreshing-the-database) を使うと、tick のクエリはクライアントのトランザクション内で実行されます:

```go
func TestFlushingSavesViewCounts(t *testing.T) {
	client := tests.New(t)

	if err := client.Tick("flush-view-counts"); err != nil {
		t.Fatal(err)
	}

	// Assert on what the tick saved...
}
```
