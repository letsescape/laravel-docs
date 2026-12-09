<!-- # The context -->
# The context

<!--
- [Introduction](#introduction)
- [What the context carries](#what-the-context-carries)
    - [The application](#the-application)
    - [The context of each entry point](#the-context-of-each-entry-point)
    - [The request's ID](#the-requests-id)
    - [Values for log lines and jobs](#values-for-log-lines-and-jobs)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Passing the context on](#passing-the-context-on)
- [When a request ends](#when-a-request-ends)
    - [Finding out why](#finding-out-why)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [What the context carries](#what-the-context-carries)
    - [The application](#the-application)
    - [The context of each entry point](#the-context-of-each-entry-point)
    - [The request's ID](#the-requests-id)
    - [Values for log lines and jobs](#values-for-log-lines-and-jobs)
    - [Hidden values](#hidden-values)
    - [Adding values of your own](#adding-values-of-your-own)
- [Passing the context on](#passing-the-context-on)
- [When a request ends](#when-a-request-ends)
    - [Finding out why](#finding-out-why)
- [Running work after the response](#running-work-after-the-response)
- [Background work](#background-work)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- A handler rarely does all of its work itself. It might load a model, call another service, and write a log line, and each of those steps needs your application's database, configuration, or logger. Each step also needs to stop when nobody is waiting for the answer anymore. In Go, a `context.Context` carries this kind of information from one function to the next, so Laravel gives every piece of code it runs a context that carries your application. -->
ハンドラーがすべての処理を自分だけで行うことはほとんどありません。モデルを読み込み、別のサービスを呼び出し、ログを1行書き込むこともあり、それぞれの処理でアプリケーションのデータベース、設定、またはロガーが必要になります。また、応答を待っている人がいなくなったら、各処理を停止する必要もあります。Goでは、`context.Context`がこのような情報を関数から次の関数へと渡すため、Laravelは実行するすべてのコードに、アプリケーションを保持するコンテキストを渡します。

<!-- In a handler, the request is itself a context. For example, this handler passes `r` to `model.FromRoute`, which loads the user from your application's database: -->
ハンドラーでは、リクエスト自体がコンテキストです。たとえば、このハンドラーは`r`を`model.FromRoute`に渡し、アプリケーションのデータベースからユーザーを読み込みます。

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}
```

<!-- Since `r` is a standard `context.Context`, the same one that `r.Context()` returns, you may also pass `r` to any other Go library that takes a context. -->
`r`は標準の`context.Context`であり、`r.Context()`が返すものと同じなので、コンテキストを受け取るほかのGoライブラリにも`r`を渡せます。

<a name="what-the-context-carries"></a>
<!-- ## What the context carries -->
## What the context carries

<a name="the-application"></a>
<!-- ### The application -->
### The application

<!-- Each of Laravel's packages reads what it needs from the `ctx` you pass it, so you never pass your application to a function as an argument of its own. For example: -->
Laravelの各パッケージは、渡された`ctx`から必要なものを読み取るため、アプリケーションを独立した引数として関数に渡すことはありません。たとえば、次のようになります。

<!--
- `config.From(ctx)` returns the [configuration](configuration.md#accessing-configuration-values).
- `services.From(ctx)` returns your application's own [services](structure.md#the-services-directory).
- `model.Find[models.Post](ctx, id)` and the other [model](models.md) and [query](queries.md) functions run on the application's database. Inside [`db.Transaction`](database.md#transactions), they run in the transaction.
- `auth.User[models.User](ctx)` returns the [logged-in user](authentication.md#retrieving-the-logged-in-user), during a request.
- `laravel.Report(ctx, err)` [reports an error](errors.md#reporting-and-carrying-on) to your report hook and carries on, as `r.Report` does in a handler.
- `queue.Dispatch(ctx, job)`, `cache.Remember(ctx, ...)`, and `mail.To(user).Send(ctx, message)` use the application's queue, cache, and mailer. Every other part of the framework reads the application from `ctx` too.
-->
- `config.From(ctx)`は[configuration](configuration.md#accessing-configuration-values)を返します。
- `services.From(ctx)`はアプリケーション独自の[services](structure.md#the-services-directory)を返します。
- `model.Find[models.Post](ctx, id)`と、その他の[model](models.md)関数および[query](queries.md)関数は、アプリケーションのデータベースで実行されます。[`db.Transaction`](database.md#transactions)内では、トランザクション内で実行されます。
- `auth.User[models.User](ctx)`はリクエスト中に[logged-in user](authentication.md#retrieving-the-logged-in-user)を返します。
- `laravel.Report(ctx, err)`は、ハンドラー内の`r.Report`と同様に、レポートフックに[reports an error](errors.md#reporting-and-carrying-on)、処理を続行します。
- `queue.Dispatch(ctx, job)`、`cache.Remember(ctx, ...)`、`mail.To(user).Send(ctx, message)`は、アプリケーションのキュー、キャッシュ、メーラーを使用します。フレームワークのほかのすべての部分も、`ctx`からアプリケーションを読み取ります。

<!-- You may write your own functions to take a `ctx context.Context` first, as Laravel's functions do. For example, this function builds the path where an invoice is stored, under your application's `storage` directory: -->
Laravelの関数と同様に、最初の引数として`ctx context.Context`を受け取る独自の関数を作成できます。たとえば、この関数は、アプリケーションの`storage`ディレクトリ配下にある、請求書の保存先パスを組み立てます。

```go
package invoices

import (
	"context"

	"github.com/laravel/go-framework/config"
)

func Path(ctx context.Context, number string) string {
	return config.From(ctx).App.StoragePath("app", "invoices", number+".pdf")
}
```

<!-- A handler calls `invoices.Path(r, "1234")`, and a job or a command calls `invoices.Path` with the `ctx` it received. When one of your functions runs a query inside [`db.Transaction`](database.md#transactions), the query runs in the transaction, without a parameter for it. -->
ハンドラーは`invoices.Path(r, "1234")`を呼び出し、ジョブやコマンドは受け取った`ctx`を使って`invoices.Path`を呼び出します。独自の関数が[`db.Transaction`](database.md#transactions)内でクエリを実行すると、トランザクション用のパラメーターがなくても、そのクエリはトランザクション内で実行されます。

<a name="the-context-of-each-entry-point"></a>
<!-- ### The context of each entry point -->
### The context of each entry point

<!-- Laravel gives your code a context that carries the application wherever it runs your code. This table lists the context that each kind of code receives: -->
Laravel は、コードを実行する場所にかかわらず、アプリケーションを保持するコンテキストをコードに提供します。次の表は、各種類のコードが受け取るコンテキストを示しています。

<!--
| Your code | Its context |
| --- | --- |
| A handler or a middleware | The request, `r`. |
| [Background work](#background-work) | A copy of the request's context that outlives the response. |
| A [listener](events.md) | The context the event was dispatched with. |
| A [queued job](queues.md), its middleware, and its `Failed` method | The worker's, for one attempt of the job. |
| A [command](console.md) | The command's, which ends when the process is told to stop. |
| Your [schedule](scheduling.md#defining-schedules), its tasks, and a [tick](scheduling.md#ticks) | The scheduler's, or the server's for a tick. |
| A [seeder](seeding.md) | The `db:seed` run's, inside the run's transaction. |
| A model's [hook](models.md#hooks) | The context of the write that runs it. |
| A test | [`client.Context()`](testing.md#calling-your-code-directly). |
-->
| コード | そのコンテキスト |
| --- | --- |
| ハンドラーまたはミドルウェア | リクエスト、`r`。 |
| [Background work](#background-work) | レスポンス後も存続する、リクエストのコンテキストのコピー。 |
| [listener](events.md) | イベントのディスパッチ時に使用されたコンテキスト。 |
| [queued job](queues.md)、そのミドルウェア、およびその `Failed` メソッド | ジョブの1回の試行に対するワーカーのコンテキスト。 |
| [command](console.md) | コマンドのコンテキスト。プロセスに停止が指示されると終了します。 |
| あなたの[schedule](scheduling.md#defining-schedules)、そのタスク、および[tick](scheduling.md#ticks) | スケジューラのコンテキスト、またはティックの場合はサーバーのコンテキスト。 |
| [seeder](seeding.md) | `db:seed` の実行のもの。実行のトランザクション内。 |
| モデルの [hook](models.md#hooks) | それを実行する書き込み処理のコンテキスト。 |
| テスト | [`client.Context()`](testing.md#calling-your-code-directly)。 |

<!-- A queued job, a command, a scheduled task, and a seeder have no logged-in user. If a job's code reads the user or checks an ability, give the job the user in a [model field](queues.md#models-in-jobs), and log the user in with [`auth.WithUser`](authentication.md#retrieving-the-logged-in-user). -->
キューに投入されたジョブ、コマンド、スケジュールされたタスク、シーダーには、ログイン中のユーザーがいません。ジョブのコードがユーザーを読み取ったり、アビリティを確認したりする場合は、[model field](queues.md#models-in-jobs)でジョブにユーザーを渡し、[`auth.WithUser`](authentication.md#retrieving-the-logged-in-user)でそのユーザーをログインさせてください。

<!-- If you pass a context that doesn't carry the application, such as `context.Background()` or `t.Context()`, Laravel's functions panic with a message that says which context to pass instead. In code that holds the application but runs outside all of these places, such as a `main` function of your own, `app.Context(ctx)` returns a context that carries the application. -->
`context.Background()`や`t.Context()`など、アプリケーションを保持していないコンテキストを渡すと、Laravelの関数は、代わりに渡すべきコンテキストを示すメッセージとともにパニックを起こします。独自の`main`関数など、アプリケーションを保持していても、これらの場所のいずれにも属さずに実行されるコードでは、`app.Context(ctx)`がアプリケーションを保持するコンテキストを返します。

<a name="the-requests-id"></a>
<!-- ### The request's ID -->
### The request's ID

<!-- During a request, the context also holds the [request's ID](logging.md#request-ids), which `web.RequestID(ctx)` returns. When you log with one of `slog`'s context functions, such as `slog.InfoContext`, Laravel adds the ID to the log line for you: -->
リクエストの処理中、コンテキストは[request's ID](logging.md#request-ids)も保持しており、`web.RequestID(ctx)`がそれを返します。`slog.InfoContext`など、`slog`のコンテキストを受け取る関数でログを記録すると、Laravelがログ行にIDを自動で追加します。

```go
slog.InfoContext(ctx, "Order placed.", "order", order.ID)
```

<!-- Everything else about a request stays on the request itself, such as its input, its session, its cookies, and its route. When a function that the handler calls needs one of these, read the value in the handler and pass it to the function as an argument. -->
入力、セッション、Cookie、ルートなど、リクエストに関するその他の情報はすべてリクエスト自体に保持されます。ハンドラーが呼び出す関数でこれらのいずれかが必要になった場合は、ハンドラーで値を読み取り、引数としてその関数に渡してください。

<a name="values-for-log-lines-and-jobs"></a>
<!-- ### Values for log lines and jobs -->
### Values for log lines and jobs

<!-- When you're reading logs, you often want to know which tenant or user a line came from. The `log` package adds values like these to the context, and every line logged with that context carries them, so you can find every line a tenant's request logged. A [middleware](middleware.md) is a good place to add them: -->
ログを読むとき、ある行がどのテナントやユーザーに由来するかを知りたいことはよくあります。`log`パッケージはこのような値をコンテキストに追加し、そのコンテキストで記録されるすべてのログ行にそれらの値が含まれるため、あるテナントのリクエストが記録したすべてのログ行を見つけられます。これらの値を追加するには、[middleware](middleware.md)が適しています。

```go
package tenants

import (
	"strings"

	"github.com/laravel/go-framework/log"
	"github.com/laravel/go-framework/web"
)

// Identify adds the tenant that the request's subdomain names to its log lines.
func Identify(r *web.Request, next web.Next) *web.Response {
	// acme.example.com is the acme tenant...
	tenant, _, _ := strings.Cut(r.Host, ".")

	return next(r.WithContext(log.With(r, "tenant", tenant)))
}
```

<!-- `log.With` takes keys and values, or `slog.Attr` values, as `slog.With` does, and adding a key again replaces its value. Like `context.WithValue`, `log.With` returns a new context, so pass the new context on, as the `Identify` middleware does with `r.WithContext`. Code that runs later in the request may read a value back with `log.Value`, and `log.Without` returns a context without the key: -->
`log.With`は、`slog.With`と同様に、キーと値、または`slog.Attr`の値を受け取り、同じキーを再度追加すると、その値が置き換えられます。`context.WithValue`と同様に、`log.With`は新しいコンテキストを返すため、`Identify`ミドルウェアが`r.WithContext`で行っているように、新しいコンテキストを後続の処理に渡してください。リクエスト内で後から実行されるコードは、`log.Value`で値を読み取ることができ、`log.Without`はそのキーを含まないコンテキストを返します。

```go
if tenant, ok := log.Value(ctx, "tenant"); ok {
	slog.InfoContext(ctx, "Tenant found.", "slug", tenant.String())
}
```

<!-- A [queued job](queues.md) starts with the log values of the context that dispatched it, so the job's log lines carry the same tenant as the request. A server error that the request reports carries the log values too. Your [report hook](errors.md#reporting-errors) may read them all with `log.Attrs(r)`, such as to tag the error in your error tracker. To see how log values look in your log lines, check out the logging guide's section on [adding context](logging.md#adding-context). -->
[queued job](queues.md)は、それをディスパッチしたコンテキストのログ値を引き継いで開始するため、ジョブのログ行にはリクエストと同じテナントが含まれます。リクエストが報告するサーバーエラーにも、ログ値が含まれます。[report hook](errors.md#reporting-errors)では、`log.Attrs(r)`ですべてのログ値を読み取り、エラートラッカーでエラーにタグを付けるなどの用途に使えます。ログ値がログ行にどのように表示されるかについては、ログガイドの[adding context](logging.md#adding-context)に関するセクションを参照してください。

<a name="hidden-values"></a>
<!-- ### Hidden values -->
### Hidden values

<!-- Sometimes a queued job needs a value that shouldn't appear in your logs, such as the ID of an admin who is acting as another user. `log.WithHidden` adds a value that the context's queued jobs carry but its log lines don't show. Read the value back with `log.Hidden`, which returns it as the type you name: -->
キューに投入されたジョブで、別のユーザーとして操作している管理者のIDなど、ログに表示すべきでない値が必要になることがあります。`log.WithHidden`は、そのコンテキストのキューに投入されたジョブには引き継がれますが、ログ行には表示されない値を追加します。値を読み取るには`log.Hidden`を使います。指定した型で値が返されます。

```go
ctx = log.WithHidden(ctx, "impersonator", admin.ID)

impersonator, ok := log.Hidden[int64](ctx, "impersonator")
```

<!-- A job receives hidden values as JSON, so give `log.Hidden` a type that the value's JSON decodes into, such as `int64` for an ID. `log.WithoutHidden` removes a hidden value. Use a hidden value only when a job needs it. For a value that only code in the same request reads, add it with a [key of your own](#adding-values-of-your-own) instead. -->
ジョブは隠し値を JSON として受け取るため、`log.Hidden` には、その値の JSON をデコードできる型を指定してください。たとえば、ID には `int64` を指定します。`log.WithoutHidden` は隠し値を削除します。隠し値は、ジョブで必要な場合にのみ使用してください。同じリクエスト内のコードだけが読み取る値は、代わりに [key of your own](#adding-values-of-your-own) を使って追加してください。

<a name="adding-values-of-your-own"></a>
<!-- ### Adding values of your own -->
### Adding values of your own

<!-- Sometimes a [middleware](middleware.md) works out something that the rest of the request needs, such as the team that a subdomain names. That middleware may put the value in the context and pass the request on with `r.WithContext`. -->
[middleware](middleware.md) が、サブドメインが示すチームなど、リクエストの残りの処理で必要になる情報を特定することがあります。そのミドルウェアは、値をコンテキストに格納し、`r.WithContext` でリクエストを次の処理に渡すことができます。

<!-- Keep the context key private to one package, and give that package a function that reads the value. Go packages follow this convention so that no other package can overwrite the value or read it as the wrong type. For example, this `teams` package loads the team in its `Resolve` middleware, and returns it from `FromContext`: -->
コンテキストキーは 1 つのパッケージ内だけに公開し、そのパッケージに値を読み取る関数を用意してください。Go のパッケージは、ほかのパッケージが値を上書きしたり、誤った型として読み取ったりできないように、この慣例に従います。たとえば、この `teams` パッケージは、`Resolve` ミドルウェアでチームを読み込み、`FromContext` から返します。

```go
package teams

import (
	"context"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type contextKey struct{}

// Resolve loads the team that the request's subdomain names.
func Resolve(r *web.Request, next web.Next) *web.Response {
	team, err := model.Query[models.Team]().
		Where("slug", "=", r.PathValue("team")).
		First(r)
	if err != nil {
		return web.Fail(err)
	}

	ctx := context.WithValue(r.Context(), contextKey{}, team)

	return next(r.WithContext(ctx))
}

// FromContext returns the team the request is for.
func FromContext(ctx context.Context) (models.Team, bool) {
	team, ok := ctx.Value(contextKey{}).(models.Team)

	return team, ok
}
```

<!-- A handler behind the `Resolve` middleware calls `teams.FromContext(r)`, and so does any function the handler passes its context to. -->
`Resolve` ミドルウェアの後で実行されるハンドラーは `teams.FromContext(r)` を呼び出します。ハンドラーからコンテキストを渡される関数も同様です。

<!-- Use the context only for values that describe the whole request, such as the team. When only one function needs a value, pass the value as an argument. A function's signature can't show what the function reads from the context, so each value you add there is one more thing a caller has to know about. -->
コンテキストは、チームなど、リクエスト全体を表す値にのみ使用してください。1 つの関数だけが値を必要とする場合は、引数として渡してください。関数のシグネチャでは、その関数がコンテキストから何を読み取るかを示せないため、そこに値を追加するたびに、呼び出し元が把握しておくべきことが 1 つ増えます。

<a name="passing-the-context-on"></a>
<!-- ## Passing the context on -->
## Passing the context on

<!-- Pass the context as the first argument to anything that waits or uses your application, such as a query, an HTTP call, or a function of your own that makes one. Your own functions should take a `ctx context.Context` first, and pass `ctx` to whatever they call. -->
クエリ、HTTP 呼び出し、またはそれらを行う独自の関数など、待機やアプリケーションの使用を伴う処理には、コンテキストを第 1 引数として渡してください。独自の関数は、最初に `ctx context.Context` を受け取り、呼び出す先すべてに `ctx` を渡すようにしてください。

<!-- Declare the parameter as a `context.Context`, not a `*web.Request`. A function that takes a `*web.Request` can only run during a request, while a function that takes a context also runs from a job, a command, or a test. Read what you need from the request in the handler, and pass each value on as an argument. -->
パラメーターは `*web.Request` ではなく、`context.Context` として宣言してください。`*web.Request` を受け取る関数はリクエスト中にしか実行できませんが、コンテキストを受け取る関数は、ジョブ、コマンド、テストからも実行できます。必要な情報はハンドラー内でリクエストから読み取り、それぞれの値を引数として渡してください。

<a name="when-a-request-ends"></a>
<!-- ## When a request ends -->
## When a request ends

<!-- Laravel cancels a request's context when nobody needs the request's work anymore. That happens in these cases: -->
Laravel は、リクエストの処理を誰も必要としなくなったときに、そのリクエストのコンテキストをキャンセルします。これは次の場合に起こります。

<!--
- The visitor leaves, such as by closing the page or losing the connection.
- The route's [timeout](routing.md#timeouts) passes, and Laravel answers the visitor with a `503`.
- The server is [shutting down](lifecycle.md#shutting-down), the request is still running at the deadline, and Laravel answers the visitor with a `503`.
- Laravel has sent the response.
-->
- ページを閉じたり接続が切れたりして、訪問者が離れた場合。
- ルートの[timeout](routing.md#timeouts)が経過し、Laravel が訪問者に `503` を返す場合。
- サーバーが[shutting down](lifecycle.md#shutting-down)で、期限に達してもリクエストがまだ実行中のため、Laravel が訪問者に `503` を返す場合。
- Laravel がレスポンスを送信した場合。

<!-- Go can't stop a running function from outside, so canceling the context doesn't end your handler. Instead, it ends the work that watches the context. For example, a query that received `r` returns an error within moments, your handler fails with that error, and Laravel answers without reporting the error, because the handler did nothing wrong. So a handler that passes `r` to every query and call needs no other code to handle timeouts and shutdown. -->
Go は実行中の関数を外部から停止できないため、コンテキストをキャンセルしてもハンドラーは終了しません。代わりに、コンテキストを監視している処理が終了します。たとえば、`r` を受け取ったクエリはすぐにエラーを返し、ハンドラーはそのエラーで失敗しますが、ハンドラーに問題はなかったため、Laravel はエラーを報告せずにレスポンスを返します。そのため、すべてのクエリと呼び出しに `r` を渡すハンドラーには、タイムアウトやシャットダウンに対処するための追加コードは必要ありません。

<!-- A loop that only computes, without waiting on a query or a call, never sees the cancellation. If the loop runs long, check the context yourself on each pass: -->
クエリや呼び出しを待たずに計算だけを行うループは、キャンセルを検知しません。ループが長時間実行される場合は、反復のたびに自分でコンテキストを確認してください。

```go
for _, row := range rows {
	if err := r.Err(); err != nil {
		return web.Fail(err)
	}

	total += score(row)
}
```

<a name="finding-out-why"></a>
<!-- ### Finding out why -->
### Finding out why

<!-- You rarely need to know why a context ended, since the right response to every reason is to stop. When you do, such as to log an export that the server cut off, `context.Cause` returns the reason. The reason is `web.ErrShutdown` at the shutdown deadline, an error that names the route when the route's timeout passes, and `context.Canceled` when the visitor left: -->
コンテキストが終了した理由を知る必要はめったにありません。どの理由であっても、適切な対応は停止することだからです。サーバーによって中断されたエクスポートをログに記録する場合など、理由が必要なときは、`context.Cause` がその理由を返します。理由は、シャットダウンの期限に達した場合は `web.ErrShutdown`、ルートのタイムアウトが経過した場合はルート名を示すエラー、訪問者が離れた場合は `context.Canceled` です。

```go
import (
	"context"
	"errors"
	"log/slog"

	"github.com/laravel/go-framework/web"
)

if errors.Is(context.Cause(r), web.ErrShutdown) {
	slog.WarnContext(r, "The export stopped because the server shut down.")
}
```

<a name="running-work-after-the-response"></a>
<!-- ## Running work after the response -->
## Running work after the response

<!-- Some cleanup shouldn't make the visitor wait, such as removing a temporary file that a download sent. Register the cleanup with `r.OnFinish`, and Laravel runs it once the response has been sent, whether the request succeeded or failed: -->
ダウンロードで送信した一時ファイルの削除など、訪問者を待たせるべきではない後処理もあります。`r.OnFinish` で後処理を登録すると、リクエストが成功したか失敗したかにかかわらず、レスポンスの送信後に Laravel が実行します。

```go
package reports

import (
	"os"

	"github.com/laravel/go-framework/web"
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

<!-- Here `build` stands for a function of your own that writes the report and returns its path. The request's context has ended by the time your `OnFinish` functions run, and the connection stays busy until they return, so a browser that reuses the connection waits for them before its next request starts. Keep `OnFinish` for quick cleanup like this, and run anything slower as [background work](#background-work). -->
ここで `build` は、レポートを書き込み、そのパスを返す独自の関数を表します。`OnFinish` 関数が実行される時点ではリクエストのコンテキストは終了していますが、これらの関数が戻るまで接続は使用中のままなので、接続を再利用するブラウザーは、次のリクエストを開始する前にこれらの関数の終了を待ちます。`OnFinish` はこのような短時間の後処理に使い、それより時間のかかる処理は [background work](#background-work) として実行してください。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Some work doesn't need to hold up the response at all, such as telling a webhook that an order shipped. Start it with `r.Background`, and the handler returns without waiting for it: -->
注文が発送されたことを Webhook に通知するなど、レスポンスをまったく待たせる必要のない処理もあります。`r.Background` で開始すると、ハンドラーはその処理を待たずに戻ります。

```go
package orders

import (
	"context"

	"github.com/laravel/go-framework/web"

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

<!-- Here `app/webhooks` stands for code of your own that calls another service. The work starts right away, in a goroutine of its own. Its `ctx` carries the application and the request's ID, but not the request's cancellation or an open transaction, so the work keeps running after the response is sent. Pass that `ctx` to the work, not `r`. Read what the work needs from the request before you start it, as the handler loads `order` here, because Laravel closes the request's body and removes its uploaded files once the handler returns. -->
ここで `app/webhooks` は、別のサービスを呼び出す独自のコードを表します。処理は専用の goroutine 内ですぐに開始されます。その `ctx` はアプリケーションとリクエストの ID を引き継ぎますが、リクエストのキャンセルや開始済みのトランザクションは引き継がないため、レスポンスの送信後も処理は継続します。処理には `r` ではなく、その `ctx` を渡してください。Laravel はハンドラーが戻るとリクエストのボディを閉じ、アップロードされたファイルを削除するため、ここでハンドラーが `order` を読み込んでいるように、処理に必要な情報は処理を開始する前にリクエストから読み取ってください。

<!-- When the work returns an error, Laravel [reports](errors.md#reporting-errors) the error, as it reports a handler's. When the work panics, Laravel recovers and reports the panic, which would otherwise end the whole process. When the server [shuts down](lifecycle.md#shutting-down), it waits for background work, up to `SERVER_SHUTDOWN_TIMEOUT`, and cancels the context of any work still running at that deadline. -->
処理がエラーを返すと、Laravel はハンドラーのエラーと同様に、そのエラーを[reports](errors.md#reporting-errors)。処理でパニックが発生すると、Laravel はリカバリしてパニックを報告します。そうしなければ、プロセス全体が終了してしまいます。サーバーが[shuts down](lifecycle.md#shutting-down)と、最大で`SERVER_SHUTDOWN_TIMEOUT`までバックグラウンド処理を待機し、その期限にまだ実行中の処理のコンテキストをキャンセルします。

<!-- Code that has a `ctx` rather than a request, such as a [command](console.md#background-work), a job, or a [scheduled task](scheduling.md), starts background work with `laravel.Background`. Before the process exits, a command waits for the background work it started, up to the same timeout: -->
[command](console.md#background-work)、ジョブ、[scheduled task](scheduling.md)など、リクエストではなく`ctx`を持つコードは、`laravel.Background`でバックグラウンド処理を開始します。プロセスが終了する前に、コマンドは自身が開始したバックグラウンド処理を、同じタイムアウトを上限として待機します。

```go
laravel.Background(ctx, func(ctx context.Context) error {
	return webhooks.PostPublished(ctx, post.ID)
})
```

<!--
> [!WARNING]
> Background work isn't a [queue](queues.md). Nothing retries it, and a crash or a deploy that outlasts the shutdown timeout loses it. For work that must happen, such as charging a card or sending a receipt, dispatch a queued job instead.
-->
> [!WARNING]
> バックグラウンド処理は[queue](queues.md)ではありません。再試行されることはなく、クラッシュや、シャットダウンのタイムアウトを超えるデプロイが発生すると失われます。カードへの請求や領収書の送信など、必ず実行する必要がある処理には、代わりにキューに入れるジョブをディスパッチしてください。

<!-- In your tests, a request returns only once the background work it started has finished, so your assertions see what the work did. -->
テストでは、リクエストは自身が開始したバックグラウンド処理が完了してから戻るため、アサーションでその処理の結果を確認できます。
