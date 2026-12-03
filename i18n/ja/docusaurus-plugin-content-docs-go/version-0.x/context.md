<!-- # The Context -->
# The Context

- [Introduction](#introduction)
    - [Where each context comes from](#where-each-context-comes-from)
- [Adding to the context](#adding-to-the-context)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Memoizing with Once](#memoizing-with-once)
    - [Keyed values](#keyed-values)
- [When a request ends](#when-a-request-ends)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every request and console command your application handles runs in its own context, a standard Go `context.Context` that holds your application along with the values that belong to that request or command. In a handler, the request `r` is that context. -->
アプリケーションが処理するすべてのリクエストとコンソールコマンドは、それぞれのコンテキストで実行されます。これは、アプリケーションとそのリクエストやコマンドに属する値を保持する標準の Go `context.Context` です。ハンドラではリクエスト `r` がそのコンテキストです。

<!-- Deep inside your application, a function often needs a configuration value, a route's URL, or a service. Instead of passing the application down to every function that might need it, give the function a `ctx context.Context` as its first parameter. Laravel's functions, such as `config.From`, `urls.Route`, and `services.From`, read what they need from that context. -->
アプリケーションの内部では、関数が設定値、ルートの URL、サービスを必要とすることがよくあります。アプリケーションを必要とする可能性があるすべての関数に渡す代わりに、最初のパラメータとして `ctx context.Context` を受け取るようにしてください。`config.From`、`urls.Route`、`services.From` などの Laravel の関数は、そのコンテキストから必要な情報を読み取ります。

<!-- For example, a method on your `User` model in `models/user.go` may build the user's profile URL without taking the application as an argument: -->
たとえば、`models/user.go` の `User` モデルのメソッドは、アプリケーションを引数に取らずにユーザーのプロフィール URL を作成できます。

```go
package models

import (
	"context"

	"go.laravel.com/urls"
)

func (u *User) ProfileURL(ctx context.Context) (string, error) {
	return urls.Route(ctx, "users.show", "user", u.ID)
}
```

<!-- A handler calls `user.ProfileURL(r)`, and code that runs outside a request passes the `ctx` it received. Since `r` is the same context that `r.Context()` returns, you may also pass `r` to any other Go library that takes a context, such as an HTTP client. -->
ハンドラは `user.ProfileURL(r)` を呼び出し、リクエストの外で実行されるコードは受け取った `ctx` を渡します。`r` は `r.Context()` が返すものと同じコンテキストなので、HTTP クライアントなど、コンテキストを受け取る他の Go ライブラリにも `r` を渡せます。

<a name="where-each-context-comes-from"></a>
<!-- ### Where each context comes from -->
### Where each context comes from

<!-- Laravel hands your code a context that carries the application wherever it runs that code. A handler and a [middleware](middleware.md) receive the request, `r`. A [queued job](queues.md), a [listener](events.md), a [command](console.md), and a [scheduled task](scheduling.md) each receive a `ctx` of their own, and so do your [tests](testing.md#calling-your-code-directly), through `client.Context()`. A job, a command, or a scheduled task has no logged-in user, so give a job the user it acts for in a [model field](queues.md#models-in-jobs). -->
Laravel はコードを実行するどの場所でも、アプリケーションを含むコンテキストを渡します。ハンドラと [middleware](middleware.md) はリクエスト `r` を受け取ります。[queued job](queues.md)、[listener](events.md)、[command](console.md)、[scheduled task](scheduling.md) はそれぞれの `ctx` を受け取り、[tests](testing.md#calling-your-code-directly) も `client.Context()` を通じてコンテキストを受け取ります。ジョブ、コマンド、スケジュールされたタスクにはログイン中のユーザーがいないため、ジョブが代理で処理するユーザーを [model field](queues.md#models-in-jobs) で渡してください。

<!-- Declare your own functions' parameter as a `context.Context`, not a `*web.Request`. A function that takes a `*web.Request` can only run during a request, while a function that takes a context also runs from a job, a command, or a test. Everything else about a request stays on the request itself, such as its input, its session, and its route, so read the values you need in the handler and pass them on as arguments. -->
独自の関数のパラメータは `*web.Request` ではなく `context.Context` として宣言してください。`*web.Request` を取る関数はリクエスト中にしか実行できませんが、コンテキストを取る関数はジョブ、コマンド、テストからも実行できます。入力、セッション、ルートなど、リクエストのそれ以外の情報はリクエスト自体に保持されるため、ハンドラで必要な値を読み取り、引数として渡してください。

<!-- If you pass a context that doesn't carry the application, such as `context.Background()` or `t.Context()`, Laravel's functions panic with a message that names the function and says which context to pass instead: -->
`context.Background()` や `t.Context()` のようにアプリケーションを含まないコンテキストを渡すと、Laravel の関数は、関数名と代わりに渡すべきコンテキストを示すメッセージとともにパニックを起こします。

```text
urls.Route needs the application's context, but ctx doesn't carry it: pass the request, the ctx that your job, listener, or command received, or client.Context() in a test, not context.Background() or t.Context()
```

<!-- In code that holds the application but runs outside all of these places, such as a `main` function of your own, `app.Context(ctx)` returns a context that carries the application. -->
独自の `main` 関数など、アプリケーションを保持しながら前述のどの場所にも属さないコードでは、`app.Context(ctx)` がアプリケーションを含むコンテキストを返します。

<a name="adding-to-the-context"></a>
<!-- ## Adding to the context -->
## Adding to the context

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The `log` package adds values like these to the context, and every line you log with that context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
ログを読む際には、どのテナントやユーザーが出力した行かを知りたいことがよくあります。`log` パッケージはこのような値をコンテキストに追加し、そのコンテキストで記録するすべての行に含めるため、あるテナントのリクエストが記録したすべての行を見つけられます。[middleware](middleware.md) はこれらの値を追加するのに適した場所です。

```go
package tenants

import (
	"strings"

	"go.laravel.com/log"
	"go.laravel.com/web"
)

func Identify(r *web.Request, next web.Next) *web.Response {
	// acme.example.com is the acme tenant...
	tenant, _, _ := strings.Cut(r.Host, ".")

	return next(r.WithContext(log.With(r, "tenant", tenant)))
}
```

<!-- Like `context.WithValue`, `log.With` returns a new context rather than changing the one you pass it, so the `Identify` middleware passes the request on with `r.WithContext`. Adding a key again replaces its value. Log with one of `slog`'s context functions, such as `slog.InfoContext`, so the line carries the log values, along with the [request's ID](logging.md#request-ids) that Laravel adds for you: -->
`context.WithValue` と同様に、`log.With` は渡されたコンテキストを変更せずに新しいものを返すため、`Identify` ミドルウェアは `r.WithContext` を使ってリクエストを渡します。同じキーを再度追加すると値が置き換わります。Laravel が追加する [request's ID](logging.md#request-ids) とログの値を行に含めるには、`slog.InfoContext` などの `slog` のコンテキスト関数を使って記録してください。

```go
slog.InfoContext(ctx, "Order placed.", "order", order.ID)
```

<!-- Any code that runs later in the request may read a value back with `log.Value`, which reports whether the context carries the key. You may remove a key with `log.Without`, which returns a new context too: -->
リクエスト内で後から実行されるコードは `log.Value` で値を取得でき、この関数はコンテキストがそのキーを保持するかどうかも返します。`log.Without` でキーを削除でき、この関数も新しいコンテキストを返します。

```go
if tenant, ok := log.Value(ctx, "tenant"); ok {
	slog.InfoContext(ctx, "Tenant found.", "slug", tenant.String())
}
```

<!-- A [queued job](queues.md) starts with the log values of the context that dispatched it, so the job's log lines carry the same tenant as the request. When the request reports a server error, the report carries the log values too, and your [report hook](errors.md#reporting-errors) may read them with `log.Attrs(r)`, such as to tag the error in your error tracker. To see how log values look in your log files, check out the logging guide's section on [adding context](logging.md#adding-context). -->
[queued job](queues.md) はディスパッチ元のコンテキストのログ値を保持して開始するため、ジョブのログ行にもリクエストと同じテナントが含まれます。リクエストがサーバエラーを報告する際にもログ値が含まれ、[report hook](errors.md#reporting-errors) で `log.Attrs(r)` を使って読み取り、エラー追跡ツールでタグを付けるなどの処理ができます。ログファイルでの表示については、ロギングガイドの [adding context](logging.md#adding-context) を参照してください。

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- Sometimes a queued job needs a value that shouldn't appear in your logs, such as the ID of an admin who is acting as another user. Add it with `log.WithHidden`, which the context's jobs carry but its log lines don't show. Read the value back with `log.Hidden`, which returns it as the type you name, and remove it with `log.WithoutHidden`: -->
別のユーザーとして操作している管理者の ID など、キューに入ったジョブには必要でもログに表示すべきでない値があります。`log.WithHidden` で追加すると、コンテキストのジョブには引き継がれますが、ログ行には表示されません。`log.Hidden` で指定した型として読み取り、`log.WithoutHidden` で削除してください。

```go
ctx = log.WithHidden(ctx, "impersonator", admin.ID)

impersonator, ok := log.Hidden[int64](ctx, "impersonator")
```

<!-- A job receives hidden values as JSON, so name a type that the value's JSON decodes into, such as `int64` for an ID. -->
ジョブは隠された値を JSON として受け取るため、ID の `int64` など、その JSON をデコードできる型を指定してください。

<a name="adding-values-of-your-own"></a>
<!-- ### Adding values of your own -->
### Adding values of your own

<!-- For a value that only code in the same request needs, such as the team that a subdomain names, add it to the context with `context.WithValue` instead. Keep the context key private to one package, and give that package a function that reads the value, so no other package can overwrite the value or read it as the wrong type. For example, this `teams` package loads the team in its `Resolve` middleware, and returns it from `FromContext`: -->
サブドメインが示すチームなど、同じリクエスト内のコードだけが必要とする値は、`context.WithValue` でコンテキストに追加してください。コンテキストのキーを1つのパッケージ内で非公開にし、そのパッケージに値を読み取る関数を用意すると、他のパッケージが値を上書きしたり誤った型で読み取ったりできなくなります。たとえば、次の `teams` パッケージは `Resolve` ミドルウェアでチームを取得し、`FromContext` で返します。

```go
package teams

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type contextKey struct{}

func Resolve(r *web.Request, next web.Next) *web.Response {
	team, err := model.Query[models.Team]().
		WhereEq("slug", r.PathValue("team")).
		First(r)
	if err != nil {
		return web.Fail(err)
	}

	ctx := context.WithValue(r.Context(), contextKey{}, team)

	return next(r.WithContext(ctx))
}

func FromContext(ctx context.Context) (models.Team, bool) {
	team, ok := ctx.Value(contextKey{}).(models.Team)

	return team, ok
}
```

<!-- A handler behind the `Resolve` middleware calls `teams.FromContext(r)`, and so does any function the handler passes its context to. Use the context only for values that describe the whole request, such as the team. When only one function needs a value, pass the value as an argument, since a function's signature can't show what the function reads from the context. -->
`Resolve` ミドルウェアの後に実行されるハンドラは `teams.FromContext(r)` を呼び出し、ハンドラからコンテキストを受け取った関数も同様に呼び出せます。コンテキストはチームなど、リクエスト全体を説明する値だけに使ってください。関数のシグネチャからはコンテキストのどの値を読むか分からないため、1つの関数だけが必要とする値は引数として渡してください。

<a name="memoizing-with-once"></a>
<!-- ## Memoizing with Once -->
## Memoizing with Once

<!-- Sometimes several parts of a request need the same value, such as a count of users that both the handler and a shared Inertia prop show. Rather than query it twice, wrap the function that loads the value with `laravel.Once`. The function runs once per request, and later calls in the same request get the first call's result. Declare the wrapped function as a package variable, such as in `models/user.go`, next to your `User` model: -->
ハンドラと共有 Inertia prop の両方が表示するユーザー数など、リクエストの複数箇所で同じ値を必要とすることがあります。2回クエリを実行する代わりに、値を取得する関数を `laravel.Once` で包んでください。関数はリクエストごとに1回実行され、同じリクエスト内の後続の呼び出しは最初の結果を受け取ります。`models/user.go` の `User` モデルの横などに、包んだ関数をパッケージ変数として宣言してください。

```go
package models

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/model"
)

var UserCount = laravel.Once(func(ctx context.Context) (int, error) {
	return model.Query[User]().Count(ctx)
})
```

<!-- A handler calls `models.UserCount(r)`. The function runs once even when several goroutines ask at the same time. The result is only remembered for the current request, so the next request runs the function again, and each job attempt, command, and run of a scheduled task remembers results of its own. `Once` remembers an error like any other result, so a failed query isn't run again until the next request. A call that panics, or that fails because its context ended, isn't remembered. -->
ハンドラは `models.UserCount(r)` を呼び出します。複数の goroutine が同時に呼び出しても関数は1回だけ実行されます。結果を保持するのは現在のリクエスト内だけなので、次のリクエストでは再び関数を実行します。ジョブの各試行、コマンド、スケジュールされたタスクの各実行も、それぞれ独立した結果を保持します。`Once` はエラーも他の結果と同様に保持するため、失敗したクエリは次のリクエストまで再実行されません。パニックを起こした呼び出しや、コンテキストの終了によって失敗した呼び出しは保持されません。

<!-- Every caller gets the same result, so when the function returns a pointer, a slice, or a map, every caller shares what it points to. Don't change that value in one caller, or copy it before you change it. -->
すべての呼び出し元が同じ結果を受け取るため、関数がポインタ、スライス、マップを返す場合は、その参照先を共有します。ある呼び出し元だけで値を変更しないでください。変更する場合は先にコピーしてください。

<a name="keyed-values"></a>
<!-- ### Keyed values -->
### Keyed values

<!-- When the function takes an argument, such as a user's ID, use `laravel.OnceFor`, which remembers a separate result for each argument. Calling `models.FindUser(r, 1)` twice in a request queries the database once, while `models.FindUser(r, 2)` runs its own query and remembers its own result: -->
ユーザーの ID など、関数が引数を取る場合は、引数ごとに結果を保持する `laravel.OnceFor` を使ってください。1つのリクエストで `models.FindUser(r, 1)` を2回呼び出すとデータベースへのクエリは1回だけ実行されますが、`models.FindUser(r, 2)` は独自のクエリを実行して結果を保持します。

```go
var FindUser = laravel.OnceFor(func(ctx context.Context, id int64) (User, error) {
	return model.Find[User](ctx, id)
})
```

<!-- The argument must be a value Go can compare with `==`, such as an `int64` ID or a `string`. For example, pass `user.ID` rather than a whole `User`. -->
引数は `int64` の ID や `string` など、Go で `==` により比較できる値でなければなりません。たとえば、`User` 全体ではなく `user.ID` を渡してください。

<a name="when-a-request-ends"></a>
<!-- ## When a request ends -->
## When a request ends

<!-- A request's context carries one more thing: whether anybody still needs the request's work. Laravel cancels the context when the visitor leaves, such as by closing the page, when the route's [timeout](routing.md#timeouts) passes, when the server is [shutting down](lifecycle.md#shutting-down) and the request is still running at the deadline, and once Laravel has sent the response. For a timeout or a shutdown, Laravel answers the visitor with a `503`. -->
リクエストのコンテキストは、その処理がまだ必要とされているかどうかも保持します。訪問者がページを閉じるなどして離れたとき、ルートの [timeout](routing.md#timeouts) を過ぎたとき、サーバの [shutting down](lifecycle.md#shutting-down) 中に期限を迎えてもリクエストが実行中の場合、そしてレスポンスを送信した後に、Laravel はコンテキストをキャンセルします。タイムアウトやシャットダウンの場合は `503` を返します。

<!-- Go can't stop a running function from outside, so canceling the context doesn't end your handler. Instead, it ends the work that watches the context. A query that received `r` returns an error within moments, your handler fails with that error, and Laravel answers without reporting it, because the handler did nothing wrong. So a handler that passes `r` to every query and HTTP call needs no other code to handle timeouts and shutdown. -->
Go は実行中の関数を外部から停止できないため、コンテキストをキャンセルしてもハンドラは終了しません。代わりに、コンテキストを監視する処理が終了します。`r` を受け取ったクエリはすぐにエラーを返し、ハンドラはそのエラーで失敗します。ハンドラ自体に問題はないため、Laravel はエラーを報告せずに応答します。したがって、すべてのクエリと HTTP 呼び出しに `r` を渡すハンドラには、タイムアウトとシャットダウンを処理する追加コードは必要ありません。

<!-- A loop that only computes, without waiting on a query or a call, never sees the cancellation. If the loop runs long, check the context yourself on each pass: -->
クエリや呼び出しを待たずに計算だけを行うループは、キャンセルを検知しません。長く実行されるループでは、反復ごとにコンテキストを確認してください。

```go
for _, row := range rows {
	if err := r.Err(); err != nil {
		return web.Fail(err)
	}

	total += score(row)
}
```

<a name="running-work-after-the-response"></a>
<!-- ## Running work after the response -->
## Running work after the response

<!-- Some cleanup shouldn't make the visitor wait, such as removing a temporary file that a download sent. Register the cleanup with `r.OnFinish`, and Laravel runs it once the response has been sent, whether the request succeeded or failed: -->
ダウンロードで送信した一時ファイルの削除など、後処理のために訪問者を待たせるべきでない場合があります。`r.OnFinish` に後処理を登録すると、リクエストの成功・失敗にかかわらず、レスポンス送信後に Laravel が実行します。

```go
package reports

import (
	"os"

	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	path, err := build(r, r.PathValue("report"))
	if err != nil {
		return web.Fail(err)
	}

	r.OnFinish(func() { os.Remove(path) })

	return web.Download(path, "report.pdf")
}
```

<!-- Here `build` stands for a function of your own that writes the report and returns its path. The request's context has ended by the time your `OnFinish` functions run, and the connection stays busy until they return, so keep `OnFinish` for quick cleanup like this, and run anything slower as [background work](#background-work). -->
ここでの `build` は、レポートを書き出してパスを返す独自の関数を表します。`OnFinish` の関数が実行される時点ではリクエストのコンテキストは終了していますが、関数が戻るまで接続は使用中のままです。そのため、`OnFinish` はこのような短い後処理に使い、時間がかかる処理は [background work](#background-work) として実行してください。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- A goroutine you start with `go` gets only the context you pass it. If you pass `r`, the goroutine's queries fail as soon as the response is sent, because the request's context has ended by then, and a panic in the goroutine ends your whole application. To run work that doesn't need to hold up the response, such as telling a webhook that an order shipped, start it with `r.Background` instead, and the handler returns without waiting for it: -->
`go` で開始した goroutine は、渡したコンテキストだけを受け取ります。`r` を渡すと、レスポンス送信時にはリクエストのコンテキストが終了しているため、goroutine のクエリは直ちに失敗します。また、goroutine 内のパニックはアプリケーション全体を終了させます。注文の発送を Webhook に通知するなど、レスポンスを待たせる必要がない処理は `r.Background` で開始してください。ハンドラはその完了を待たずに戻ります。

```go
package orders

import (
	"context"

	"go.laravel.com/web"

	"app/store"
	"app/webhooks"
)

func Ship(r *web.Request) *web.Response {
	order, err := store.ShipOrder(r, r.PathValue("order"))
	if err != nil {
		return web.Fail(err)
	}

	r.Background(func(ctx context.Context) error {
		return webhooks.OrderShipped(ctx, order.ID)
	})

	return web.Back()
}
```

<!-- Here `app/store` and `app/webhooks` stand for code of your own. The work's `ctx` carries the application and the values you've [added](#adding-to-the-context), and it shares the request's `Once` results, but it doesn't end when the response is sent, so pass that `ctx` to the work, not `r`. If you start the work inside a [transaction](database.md#transactions), it starts once the transaction commits, and a rollback discards it. Read what the work needs from the request before you start it, as the handler loads `order` here, because Laravel closes the request's body and removes its uploaded files once the handler returns. -->
ここでの `app/store` と `app/webhooks` は独自のコードを表します。処理の `ctx` は、アプリケーションと [added](#adding-to-the-context) した値を保持し、リクエストの `Once` の結果を共有しますが、レスポンス送信時に終了しません。そのため、処理には `r` ではなくその `ctx` を渡してください。[transaction](database.md#transactions) 内で開始した処理はコミット後に実行され、ロールバックすると破棄されます。ハンドラが戻ると Laravel はリクエストボディを閉じ、アップロードされたファイルを削除するため、この例でハンドラが `order` を取得するように、開始前に必要な値をリクエストから読み取ってください。

<!-- When the work returns an error or panics, Laravel [reports](errors.md#reporting-errors) it, as it reports a handler's. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work, up to `SERVER_SHUTDOWN_TIMEOUT`. In your tests, a request returns only once the background work it started has finished, so your assertions see what the work did. -->
処理がエラーを返したりパニックを起こしたりすると、Laravel はハンドラの場合と同様に [reports](errors.md#reporting-errors) します。サーバが [shuts down](lifecycle.md#shutting-down) するときは、`SERVER_SHUTDOWN_TIMEOUT` までバックグラウンド処理の完了を待ちます。テストではリクエストが開始したバックグラウンド処理の完了後にのみリクエストが戻るため、アサーションで処理の結果を確認できます。

<!-- Code that has a `ctx` rather than a request, such as a [command](console.md#background-work), a job, or a scheduled task, starts background work with `laravel.Background`. A command waits for the background work it started before the process exits: -->
[command](console.md#background-work)、ジョブ、スケジュールされたタスクなど、リクエストではなく `ctx` を持つコードは、`laravel.Background` でバックグラウンド処理を開始します。コマンドは開始したバックグラウンド処理の完了を待ってからプロセスを終了します。

```go
laravel.Background(ctx, func(ctx context.Context) error {
	return webhooks.PostPublished(ctx, post.ID)
})
```

<!-- When you need the work's result later in the same handler, or want to run several operations at once, check out the [concurrency and tasks guide](tasks.md). -->
同じハンドラ内で後から処理の結果が必要な場合や、複数の操作を同時に実行する場合は、[concurrency and tasks guide](tasks.md) を参照してください。

> [!WARNING]
> バックグラウンド処理は [queue](queues.md) ではありません。再試行されず、クラッシュやシャットダウンの制限時間を超えるデプロイが発生すると失われます。カードへの課金や領収書の送信など、確実に実行する必要がある処理はキューのジョブとしてディスパッチしてください。
