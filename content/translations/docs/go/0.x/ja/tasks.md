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

<!-- Requests often need several independent pieces of data, such as the number of users and the number of orders for a dashboard. If you load them concurrently, the response is only as slow as the slowest query, rather than the sum of them all. Other work, like telling a webhook that an order shipped, doesn't need to hold up the response at all. -->
リクエストでは、ダッシュボードに表示するユーザー数や注文数など、互いに独立した複数のデータが必要になることがよくあります。これらを並行して読み込めば、レスポンスにかかる時間はすべてのクエリの所要時間の合計ではなく、最も遅いクエリの所要時間だけになります。注文が発送されたことを Webhook に通知するような作業では、レスポンスを待たせる必要はまったくありません。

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

<!-- When the set of tasks is decided dynamically (in a loop or behind conditionals, for example), create a group with `task.NewGroup`, start each function with `g.Go`, and wait for all of them with `g.Wait`: -->
実行するタスクの集合が動的に決まる場合（たとえばループ内や条件分岐の中で決まる場合）は、`task.NewGroup` でグループを作成し、`g.Go` で各関数を開始して、`g.Wait` ですべての完了を待ちます:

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

<!-- Sometimes you have a list of things to fetch, like the profile of each organization a user belongs to, and the API you call limits how many requests you may send at once. `task.Map` calls a function for each item, with at most the number of calls you give it running at the same time, and returns the results in the order of the items. For example, this handler fetches each organization's profile, five at a time: -->
ユーザーが所属する各組織のプロフィールなど、取得する項目のリストがあり、呼び出す API が一度に送信できるリクエスト数を制限している場合があります。`task.Map` は各項目に対して関数を呼び出し、同時に実行する呼び出しの数を指定された数以下に抑え、項目の順序で結果を返します。たとえば、このハンドラーは各組織のプロフィールを一度に 5 件ずつ取得します:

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
どのリクエストが最初に完了したかにかかわらず、`responses[0]` は `laravel` に対するレスポンスです。いずれかの呼び出しが失敗すると、`Map` はその呼び出しのエラーを返し、それ以上の呼び出しを開始せず、`task.Run` と同様に、まだ実行中の呼び出しのコンテキストを終了します。

<!-- When you don't need a result from each call, use `task.Each` instead. For example, you may send a welcome [mailable](mail.md) to a list of email addresses, sending up to five messages at a time: -->
各呼び出しの結果が不要な場合は、代わりに `task.Each` を使用します。たとえば、メールアドレスのリストにウェルカム [mailable](mail.md) を送信する際、一度に最大5通のメッセージを送信できます。

```go
err := task.Each(r, emails, 5, func(ctx context.Context, email string) error {
	return mail.To(mail.Addr(email)).Send(ctx, welcome)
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

<!-- `Timeout` returns as soon as the limit passes, even if the function ignores its context, and a handler that fails with a `*task.TimeoutError` responds with a `504 Gateway Timeout`. When the work has a fallback, check for the error with `errors.AsType` and use the fallback instead (like the rates you last stored in the [cache](cache.md)): -->
`Timeout` は、関数がコンテキストを無視していても制限時間を過ぎるとすぐに戻り、`*task.TimeoutError` で失敗したハンドラーは `504 Gateway Timeout` を返します。処理にフォールバックがある場合は、`errors.AsType` でエラーを確認し、代わりにフォールバック（[cache](cache.md) に最後に保存したレートなど）を使用します:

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

<!-- To pause (for instance, between calls to a rate-limited API), use `task.Sleep`. Unlike `time.Sleep`, it returns early with an error when its context ends, like when the visitor leaves or the server shuts down, so a long pause doesn't keep work running that nobody needs: -->
一時停止するには（たとえばレート制限のある API の呼び出しの合間など）、`task.Sleep` を使用します。`time.Sleep` とは異なり、訪問者が離脱したときやサーバーがシャットダウンしたときなど、コンテキストが終了するとエラーを返して早期に戻るため、長い一時停止によって誰も必要としない処理が実行され続けることはありません:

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

<!-- The work's context carries the application, but not the request's cancellation or transaction, so the work carries on once the response has been sent. Read what the work needs from the request before you start it (like the order's ID above), since the request's body and uploads are gone once the handler returns. Laravel [reports](errors.md#reporting-errors) the work's error or panic as it reports a handler's. Inside a transaction, the work starts once the transaction commits, so a webhook never hears about an order that was rolled back. -->
処理のコンテキストはアプリケーションを引き継ぎますが、リクエストのキャンセルやトランザクションは引き継がないため、レスポンスが送信された後も処理は続行されます。ハンドラーが戻るとリクエストの本文とアップロードはなくなるため、処理に必要な情報（上記の注文IDなど）は、処理を開始する前にリクエストから読み取ってください。Laravelは、ハンドラーの場合と同様に、処理のエラーやパニックを[reports](errors.md#reporting-errors)します。トランザクション内では、トランザクションがコミットされると処理が開始されるため、ロールバックされた注文がWebhookに通知されることはありません。

<!-- During a graceful shutdown, the server waits for background work in progress, up to `SERVER_SHUTDOWN_TIMEOUT`. Commands and jobs start background work by passing their `ctx` to `laravel.Background`, and a command waits for its background work before the process exits. To learn more, check out the console guide's section on [background work](console.md#background-work). -->
グレースフルシャットダウン中、サーバーは進行中のバックグラウンド処理を最大`SERVER_SHUTDOWN_TIMEOUT`まで待機します。コマンドとジョブは、それぞれの`ctx`を`laravel.Background`に渡してバックグラウンド処理を開始します。コマンドは、プロセスが終了する前に自身のバックグラウンド処理を待機します。詳しくは、コンソールガイドの[background work](console.md#background-work)のセクションを参照してください。

<!--
> [!WARNING]
> Background work isn't a replacement for a [queue](queues.md). Nothing retries it when it fails, and a crash loses the work that hasn't finished. For work that must succeed, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> バックグラウンド処理は[queue](queues.md)の代わりにはなりません。失敗しても再試行されず、クラッシュすると未完了の処理は失われます。カードへの課金や領収書の送信など、必ず成功させる必要がある処理には、代わりにキューに入れるジョブをディスパッチしてください。

<a name="starting-a-task"></a>
<!-- ## Starting a task -->
## Starting a task

<!-- Sometimes you want to start some work, do something else in the meantime, and collect the work's result later in the same handler. `task.Go` starts a function in a goroutine of its own and returns a `*task.Task` at once, and the task's `Wait` method waits for the function and returns its result. A method value like `db.Table("orders").Count` is already a function of a context, so you may pass it directly: -->
ある処理を開始し、その間に別のことを行い、後で同じハンドラー内で処理結果を取得したい場合があります。`task.Go`は専用のgoroutineで関数を開始して直ちに`*task.Task`を返し、タスクの`Wait`メソッドは関数の完了を待ってその結果を返します。`db.Table("orders").Count`のようなメソッド値は、すでにコンテキストを引数に取る関数なので、そのまま渡せます。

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

<!-- Inside a transaction (inside `db.Transaction`, or in a test that uses [`RefreshDatabase`](testing.md#refreshing-the-database)), the functions you pass to the `task` package still run at the same time, and their queries run in the transaction. A transaction runs one query at a time, so the functions' queries take turns on its connection, while their other work, like HTTP requests, runs at once. This means a handler that loads its data with `task.Run` works the same in your tests as it does in production. To run goroutines of your own inside a transaction, check out the database guide's section on [concurrent work in a transaction](database.md#concurrent-work-in-a-transaction). -->
トランザクション内（`db.Transaction`内、または[`RefreshDatabase`](testing.md#refreshing-the-database)を使用するテスト内）でも、`task`パッケージに渡した関数は同時に実行され、それらのクエリはトランザクション内で実行されます。トランザクションは一度に1つのクエリを実行するため、各関数のクエリはその接続上で順番に実行されますが、HTTPリクエストなどの他の処理は同時に実行されます。つまり、`task.Run`でデータを読み込むハンドラーは、テストでも本番環境と同じように動作します。トランザクション内で独自のgoroutineを実行するには、データベースガイドの[concurrent work in a transaction](database.md#concurrent-work-in-a-transaction)のセクションを参照してください。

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

<!--
| Field | Effect |
| --- | --- |
| `Name` | Names the tick in its log lines and in [tests](#testing-ticks). Every tick needs a name of its own. |
| `Immediately` | Runs the first tick as soon as the process starts, rather than one interval later. |
| `Jitter` | Waits up to this much longer or shorter than the interval, at random, so processes started together don't tick in lockstep. It must be shorter than `Every`. |
| `RunOnShutdown` | Runs the tick one final time when the process stops, after the requests, jobs, and background work in progress finish, so what they buffered isn't lost. |
| `When` | Runs the tick only in the [hosts](#choosing-where-ticks-run) for which the function returns `true`. |
-->
| フィールド | 効果 |
| --- | --- |
| `Name` | ログ行と[tests](#testing-ticks)で使われるティックの名前を指定します。各ティックには固有の名前が必要です。 |
| `Immediately` | 1 間隔経過後ではなく、プロセスの起動直後に最初のティックを実行します。 |
| `Jitter` | 同時に起動したプロセスが同じタイミングでティックを実行しないように、待機時間を間隔よりもランダムに長く、または短くします。その増減幅の上限がこの値です。`Every` より短くする必要があります。 |
| `RunOnShutdown` | プロセスの停止時に、処理中のリクエスト、ジョブ、バックグラウンド処理が完了した後、ティックを最後にもう一度実行し、それらがバッファリングした内容が失われないようにします。 |
| `When` | 関数が `true` を返す [hosts](#choosing-where-ticks-run) でのみティックを実行します。 |

<!-- Ticks run in `serve`, in every [queue worker](queues.md#running-the-worker) (`queue:work`), and in [long-running console commands](console.md#long-running-commands) that implement `WithTicks() bool`. Other commands, the scheduler, and tests don't run them on their own. -->
tick は `serve`、すべての [queue worker](queues.md#running-the-worker)(`queue:work`)、`WithTicks() bool` を実装した [long-running console commands](console.md#long-running-commands) で実行されます。他のコマンド、スケジューラ、テストでは自動的に実行されません。

<!--
> [!NOTE]
> Every matching process runs every tick independently. For work that should run once across all your servers, or at a time of day, use the [scheduler](scheduling.md) instead.
-->
> [!NOTE]
> 条件に一致する各プロセスは、すべての tick をそれぞれ独立して実行します。すべてのサーバーを通じて一度だけ実行すべき処理や、特定の時刻に実行すべき処理には、代わりに [scheduler](scheduling.md) を使用してください。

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
`host.IsServer()` は HTTP サーバーに一致し、`host.IsWorker()` は `queue:work` に一致し（`host.Connection` と `host.Queues` を伴います）、`host.IsCommand()` は tick を有効にする [long-running command](console.md#long-running-commands) に一致します（`host.Command` を伴います）。

<!-- You may also inspect the current host anywhere in your application (inside a job or service, for example) by calling `laravel.CurrentHost(ctx)`. It returns `false` in one-off console commands and tests: -->
`laravel.CurrentHost(ctx)` を呼び出すことで、アプリケーション内のどこからでも（たとえば、ジョブやサービス内で）現在のホストを調べることもできます。単発のコンソールコマンドやテストでは、`false` を返します:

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
