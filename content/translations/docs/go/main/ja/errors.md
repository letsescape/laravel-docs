<!-- # Error handling -->
# Error handling

<!--
- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Adding context](#adding-context)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
- [HTTP errors](#http-errors)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors](#ignoring-errors)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Debug mode](#debug-mode)
- [Returning errors](#returning-errors)
    - [Adding context](#adding-context)
    - [Errors with their own status](#errors-with-their-own-status)
    - [Errors that build their own response](#errors-that-build-their-own-response)
- [HTTP errors](#http-errors)
    - [Headers](#headers)
- [Invalid input](#invalid-input)
- [Failures and expected outcomes](#failures-and-expected-outcomes)
    - [Reporting and carrying on](#reporting-and-carrying-on)
    - [Panics](#panics)
- [Error pages](#error-pages)
- [Customizing the error handler](#customizing-the-error-handler)
    - [Reporting errors](#reporting-errors)
    - [Ignoring errors](#ignoring-errors)
    - [Rendering errors](#rendering-errors)
    - [Adjusting every error response](#adjusting-every-error-response)
    - [Keeping input out of old input](#keeping-input-out-of-old-input)
- [Testing errors](#testing-errors)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Things go wrong in every application. A database goes away, a visitor asks for a post that doesn't exist, or a form arrives half filled in. When something goes wrong in a handler or a middleware, return `web.Fail(err)`. Laravel turns the error into a response, such as an error page for a browser or JSON for an API client. When the fault is your application's, Laravel also logs the error and keeps its details away from visitors. -->
どのアプリケーションでも問題は発生します。データベースが利用できなくなったり、訪問者が存在しない投稿を要求したり、入力途中のフォームが送信されたりします。ハンドラやミドルウェアで問題が発生したら、`web.Fail(err)` を返してください。Laravel はそのエラーを、ブラウザ向けのエラーページや API クライアント向けの JSON などのレスポンスに変換します。原因がアプリケーションにある場合、Laravel はエラーをログにも記録し、その詳細を訪問者に公開しません。

<!-- The code your handlers call returns errors as ordinary Go code does. Only the handler, which answers the request, turns an error into a response. New applications handle errors this way with no setup. When you need to change how your application reports or renders errors, use the `Errors` option in `bootstrap/app.go`. -->
ハンドラが呼び出すコードは、通常の Go コードと同じようにエラーを返します。エラーをレスポンスに変換するのは、リクエストに応答するハンドラだけです。新しいアプリケーションでは、設定なしでこの方法でエラーを処理します。アプリケーションがエラーを報告または表示する方法を変更する必要がある場合は、`bootstrap/app.go` の `Errors` オプションを使用してください。

<a name="debug-mode"></a>
<!-- ## Debug mode -->
## Debug mode

<!-- The `APP_DEBUG` variable in your `.env` file decides how much an error response tells the visitor. With debug mode on, a server error's response shows the error's message and its Go type, and a panic's response shows its stack. With debug mode off, the response says only "Server Error": -->
`.env` ファイルの `APP_DEBUG` 変数は、エラーレスポンスが訪問者に伝える情報の量を決定します。デバッグモードがオンの場合、サーバーエラーのレスポンスにはエラーメッセージとその Go の型が表示され、パニックのレスポンスにはそのスタックが表示されます。デバッグモードがオフの場合、レスポンスには「Server Error」とだけ表示されます。

```ini
APP_DEBUG=true
```

<!-- Debug mode is off unless you turn it on. Whatever the setting, Laravel [logs](logging.md) the full error. -->
デバッグモードは、有効にしない限りオフです。設定にかかわらず、Laravel はエラーの全内容を [logs](logging.md) します。

<!--
> [!WARNING]
> Always set `APP_DEBUG` to `false` in production. An error's message can reveal a query, a file path, or a credential to your visitors.
-->
> [!WARNING]
> 本番環境では、必ず `APP_DEBUG` を `false` に設定してください。エラーメッセージによって、クエリ、ファイルパス、認証情報が訪問者に公開される可能性があります。

<a name="returning-errors"></a>
<!-- ## Returning errors -->
## Returning errors

<!-- When a handler gets an error back from the code it calls, such as a failed database query, the handler passes the error to `web.Fail`. An error that doesn't choose an HTTP status is a server error, so Laravel answers with a `500` and reports the error: -->
データベースクエリの失敗など、ハンドラが呼び出したコードからエラーが返された場合、ハンドラはそのエラーを `web.Fail` に渡します。HTTP ステータスを指定しないエラーはサーバーエラーとなるため、Laravel は `500` で応答し、エラーを報告します。

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

<!-- Failing with the error is better than building an error response yourself. Laravel answers a browser with a page and an API client with JSON, sends the error to your log and your error tracker, and passes every failure through your application's [error handler](#customizing-the-error-handler). -->
エラーレスポンスを自分で組み立てるよりも、エラーを使って失敗を返すほうが適切です。Laravel はブラウザにはページで、API クライアントには JSON で応答し、エラーをログとエラートラッカーに送り、すべての失敗をアプリケーションの [error handler](#customizing-the-error-handler) に通します。

<a name="adding-context"></a>
<!-- ### Adding context -->
### Adding context

<!-- A bare error such as `connection refused` doesn't say what your application was doing when it happened. To add that context for your logs, wrap the error with `fmt.Errorf` and `%w` before you return it: -->
`connection refused` のようなエラーだけでは、発生時にアプリケーションが何をしていたのかわかりません。ログにそのコンテキストを追加するには、エラーを返す前に `fmt.Errorf` と `%w` を使ってラップします。

```go
users, err := model.Query[models.User]().OrderBy("name").Get(r)
if err != nil {
	return web.Fail(fmt.Errorf("listing users for the directory: %w", err))
}
```

<!-- `errors.Is` and `errors.As` still find the original error inside the wrapped one, and the wrapped error keeps the original error's status. -->
`errors.Is` と `errors.As` はラップされたエラーの中にある元のエラーを引き続き見つけることができ、ラップされたエラーは元のエラーのステータスを保持します。

<!-- Context is for you, not your visitors. Laravel logs the whole message, but a response shows only the message of the error that chose the status. So a wrapped `404` still tells the visitor "Not Found", and your context may safely name IDs and tenants. -->
コンテキストは開発者のためのものであり、訪問者のためのものではありません。Laravel はメッセージ全体をログに記録しますが、レスポンスにはステータスを決定したエラーのメッセージだけが表示されます。そのため、ラップされた `404` でも訪問者には「Not Found」と伝えられ、コンテキストには安全に ID やテナントを記載できます。

<a name="errors-with-their-own-status"></a>
<!-- ### Errors with their own status -->
### Errors with their own status

<!-- When a failure is the visitor's to see, such as a record that doesn't exist, the response should carry a status other than `500`. The [database](database.md#handling-errors) handles the most common case for you. A query that finds no row returns a `*db.NotFoundError`, which responds with a `404`, so a handler that loads a model from its route passes the error on as it is: -->
存在しないレコードなど、訪問者に知らせるべき失敗の場合、レスポンスには `500` 以外のステータスを含める必要があります。[database](database.md#handling-errors) は最も一般的なケースを処理してくれます。行が見つからないクエリは `*db.NotFoundError` を返し、これは `404` で応答するため、ルートからモデルを読み込むハンドラーはエラーをそのまま渡します。

```go
user, err := model.FromRoute[models.User](r, "user")
if err != nil {
	return web.Fail(err) // a 404 when no user has the ID
}
```

<!-- An error of your own chooses its status with a `StatusCode` method. For example, a store's checkout code might return an error for an expired coupon. Give that error a `StatusCode` method, and every handler that passes it to `web.Fail` answers with your status, without translating the error itself: -->
独自のエラーは、`StatusCode` メソッドでステータスを決定します。たとえば、ストアの購入手続きのコードでは、期限切れのクーポンに対してエラーを返すことがあります。そのエラーに `StatusCode` メソッドを追加すると、エラーを `web.Fail` に渡すすべてのハンドラーが、エラー自体を変換することなく、指定したステータスで応答します。

```go
package store

import "net/http"

// ErrCouponExpired means the coupon's end date has passed.
var ErrCouponExpired = couponExpired{}

type couponExpired struct{}

func (couponExpired) Error() string   { return "This coupon has expired." }
func (couponExpired) StatusCode() int { return http.StatusUnprocessableEntity }
```

<!-- A response with a status below `500` shows the message of the error that chose the status, so write that message for the visitor. -->
ステータスが `500` 未満のレスポンスには、ステータスを決定したエラーのメッセージが表示されるため、そのメッセージは訪問者向けに記述してください。

<a name="errors-that-build-their-own-response"></a>
<!-- ### Errors that build their own response -->
### Errors that build their own response

<!-- Some failures always send the visitor to the same place. For example, when a feature requires a subscription, you might send a browser to the plans page and give an API client a `402`. An error may build its whole response by implementing `web.Responder`, so every handler that fails with the error sends the same response: -->
失敗によっては、常に訪問者を同じ場所へ誘導します。たとえば、ある機能にサブスクリプションが必要な場合、ブラウザーをプランのページに誘導し、API クライアントには `402` を返すことがあります。エラーは `web.Responder` を実装することでレスポンス全体を構築できるため、そのエラーで失敗するすべてのハンドラーが同じレスポンスを返します。

```go
package billing

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// ErrSubscriptionRequired sends the visitor to the plans page.
var ErrSubscriptionRequired = subscriptionRequired{}

type subscriptionRequired struct{}

func (subscriptionRequired) Error() string { return "a subscription is required" }

func (subscriptionRequired) Respond(r *web.Request) *web.Response {
	if r.ExpectsJSON() {
		return web.Abort(http.StatusPaymentRequired)
	}

	return web.RedirectRoute("billing.plans")
}
```

<a name="http-errors"></a>
<!-- ## HTTP errors -->
## HTTP errors

<!-- Sometimes a handler needs to stop and answer with a status directly, such as `403 Forbidden`. `web.Abort` returns the error response for a status code. For example, this handler lets only a post's author delete it: -->
ハンドラーが処理を中断し、`403 Forbidden` などのステータスで直接応答する必要がある場合もあります。`web.Abort` はステータスコードに対応するエラーレスポンスを返します。たとえば、次のハンドラーでは投稿の作成者だけがその投稿を削除できます。

```go
package posts

import (
	"net/http"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if post.UserID != r.User[models.User]().ID {
		return web.Abort(http.StatusForbidden)
	}

	// Delete the post...

	return web.RedirectRoute("posts.index")
}
```

<!-- The visitor sees the status's standard text, such as "Forbidden". To show a message of your own instead, use `web.Abortf`, which formats the message as `fmt.Errorf` does: -->
訪問者には「Forbidden」など、そのステータスの標準テキストが表示されます。代わりに独自のメッセージを表示するには、`web.Abortf`を使用します。これは`fmt.Errorf`と同じようにメッセージを整形します。

```go
return web.Abortf(http.StatusForbidden, "Only the author of %q may delete it.", post.Title)
```

<!-- If you pass an error with `%w`, Laravel keeps that error as the cause, so `errors.Is` and your log can find it. -->
`%w`でエラーを渡すと、Laravelはそのエラーを原因として保持するため、`errors.Is`やログでそのエラーを見つけられます。

<!-- `web.Abort` and `web.Abortf` return a response, so only a handler or a middleware can return them. Code below the handler, such as a function in your [business logic](structure.md#business-logic) that a job also calls, returns an `error`. For example, resolving a ticket that's already resolved is a conflict. Return `web.Errorf`, which takes the same status and message as `web.Abortf`: -->
`web.Abort`と`web.Abortf`はレスポンスを返すため、これらを返せるのはハンドラまたはミドルウェアだけです。ジョブからも呼び出される[business logic](structure.md#business-logic)内の関数など、ハンドラより下の層にあるコードは`error`を返します。たとえば、すでに解決済みのチケットを解決しようとすると競合になります。`web.Abortf`と同じステータスとメッセージを受け取る`web.Errorf`を返します。

```go
func Resolve(ctx context.Context, agent *models.User, ticket *models.Ticket) error {
	if ticket.Status == models.StatusResolved {
		return web.Errorf(http.StatusConflict, "Ticket #%d is already resolved.", ticket.ID)
	}

	// Resolve the ticket...

	return nil
}
```

<!-- The handler passes the error to `web.Fail`, as it passes any other error, and the visitor gets a `409` with the message. The error keeps its status when you wrap it with `fmt.Errorf` and `%w`. A job that calls `Resolve` gets an ordinary error, whose text is the message. -->
ハンドラは、ほかのエラーと同じようにそのエラーを`web.Fail`に渡し、訪問者はメッセージとともに`409`を受け取ります。`fmt.Errorf`と`%w`でラップしても、エラーはそのステータスを保持します。`Resolve`を呼び出すジョブは通常のエラーを受け取り、そのテキストはこのメッセージになります。

<!-- An HTTP error is a status you chose, not a fault, so Laravel doesn't report it, even a `503`. When something went wrong behind the status, give the HTTP error its cause with `%w` or with a `web.Error`'s `Err` field, and Laravel reports the server error with its cause. -->
HTTPエラーは選択したステータスであり、障害ではないため、Laravelは`503`であっても報告しません。そのステータスの背後で何か問題が発生している場合は、`%w`または`web.Error`の`Err`フィールドでHTTPエラーに原因を渡すと、Laravelは原因とともにサーバーエラーを報告します。

<!-- The `Err` field also gives a status to an error from a library, which has no `StatusCode` method of its own. For example, this handler answers with a `503` when the search service is down: -->
`Err`フィールドは、独自の`StatusCode`メソッドを持たないライブラリ由来のエラーにもステータスを付与します。たとえば、このハンドラは検索サービスが停止しているときに`503`で応答します。

```go
results, err := store.SearchPosts(r, r.String("q"))
if err != nil {
	return web.Fail(&web.Error{Status: http.StatusServiceUnavailable, Err: err})
}
```

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- When you answer with a `503` during maintenance, you may want to tell clients when to try again with a `Retry-After` header. Chain `WithHeader` onto the error's response, and Laravel sends the header with the error page or JSON: -->
メンテナンス中に`503`で応答する場合、`Retry-After`ヘッダーでクライアントに再試行のタイミングを伝えたいことがあります。エラーのレスポンスに`WithHeader`をチェーンすると、LaravelはエラーページまたはJSONとともにヘッダーを送信します。

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<!-- Code below the handler returns an error rather than a response, so that code puts the header on the error itself. For example, an export function might limit how often a user may export their data. Build a `web.Error` and set its `Header` field, and the handler passes the error to `web.Fail` as usual: -->
ハンドラより下の層にあるコードはレスポンスではなくエラーを返すため、そのコードではエラー自体にヘッダーを設定します。たとえば、エクスポート関数では、ユーザーがデータをエクスポートできる頻度を制限することがあります。`web.Error`を作成して`Header`フィールドを設定すると、ハンドラは通常どおりエラーを`web.Fail`に渡します。

```go
return &web.Error{
	Status:  http.StatusTooManyRequests,
	Message: "You've already exported your data this minute. Try again shortly.",
	Header:  http.Header{"Retry-After": {"60"}},
}
```

<!-- Outside debug mode, a server error's response always says "Server Error", so give a `Message` only to an error with a status below `500`. -->
デバッグモード以外では、サーバーエラーのレスポンスには常に「Server Error」と表示されるため、`Message`を指定するのはステータスが`500`未満のエラーだけにしてください。

<a name="invalid-input"></a>
<!-- ## Invalid input -->
## Invalid input

<!-- When input fails [validation](validation.md), or is the wrong type for [`r.Bind`](requests.md#binding-input-to-a-struct), you get a `web.InputError` that names each field and what is wrong with it. Pass the error to `web.Fail` as you would any other error. -->
入力が[validation](validation.md)に失敗した場合や、[`r.Bind`](requests.md#binding-input-to-a-struct)に対して型が正しくない場合は、各フィールドの名前とその問題を示す`web.InputError`が返されます。他のエラーと同じように、そのエラーを`web.Fail`に渡してください。

<!-- Sometimes your handler finds a problem that rules can't express, such as an email address that's already registered with another team. To reject the field yourself, return `web.Invalid` with the field's name and its message: -->
別のチームですでに登録されているメールアドレスなど、ルールでは表現できない問題がハンドラーで見つかることもあります。フィールドを自分で拒否するには、フィールド名とそのメッセージを指定して`web.Invalid`を返します。

```go
return web.Invalid("email", "That email is already registered.")
```

<!-- A client that expects JSON receives a `422` with the messages by field, in the shape that Laravel's frontend libraries read: -->
JSONを期待するクライアントは、Laravelのフロントエンドライブラリが読み取る形式で、フィールドごとのメッセージを含む`422`を受け取ります。

```json
{
    "message": "That email is already registered.",
    "errors": {
        "email": ["That email is already registered."]
    }
}
```

<!-- A browser form on a route with a session redirects back to the page it came from. Laravel puts the errors and the form's input in the session, so the form can [show the errors and old input](validation.md#errors-and-old-input). To learn more about rejecting input from a handler, check out the validation guide's section on [adding errors after validation](validation.md#adding-errors-after-validation). -->
セッションを持つルート上のブラウザーフォームは、元のページにリダイレクトされます。Laravelはエラーとフォームの入力をセッションに保存するため、フォームは[show the errors and old input](validation.md#errors-and-old-input)ことができます。ハンドラーから入力を拒否する方法について詳しくは、バリデーションガイドの[adding errors after validation](validation.md#adding-errors-after-validation)に関するセクションを参照してください。

<a name="failures-and-expected-outcomes"></a>
<!-- ## Failures and expected outcomes -->
## Failures and expected outcomes

<!-- Return an error only when your application can't answer the request. An outcome your application expects, such as a search with no results or an empty cart, is a normal response, so build that response and return it. -->
アプリケーションがリクエストに応答できない場合にのみ、エラーを返してください。検索結果がない場合やカートが空の場合など、アプリケーションが想定している結果は通常のレスポンスなので、そのレスポンスを作成して返してください。

<!-- Laravel treats errors differently depending on their status: -->
Laravelはステータスに応じてエラーを異なる方法で扱います。

<!--
- An error whose status is `5xx`, such as `500` or `503`, is a failure. Laravel reports the failure, and outside debug mode it hides the failure's message from visitors.
- An error with any other status, usually a `4xx` client status such as `404`, `403`, or `422`, is an expected outcome. Laravel doesn't report the error, and shows its message to the visitor.

<a name="reporting-and-carrying-on"></a>
-->
- ステータスが`5xx`であるエラー（`500`や`503`など）は障害です。Laravelはその障害を報告し、デバッグモード以外では障害のメッセージを訪問者に表示しません。
- それ以外のステータスのエラー（通常は`404`、`403`、`422`などの`4xx`クライアントステータス）は、想定される結果です。Laravelはそのエラーを報告せず、メッセージを訪問者に表示します。

<a name="reporting-and-carrying-on"></a>
<!-- ### Reporting and carrying on -->
### Reporting and carrying on

<!-- Sometimes a failure shouldn't fail the whole request. For example, if the search index can't be updated, the post is still saved, but you want to know that indexing failed. `r.Report` logs the error and passes it to your [report hook](#reporting-errors), and then the handler carries on. `r.Report` reports only the errors that `web.Fail` would report, so reporting a `404` does nothing: -->
失敗が起きても、リクエスト全体を失敗させるべきではない場合があります。たとえば、検索インデックスを更新できなくても投稿は保存されますが、インデックス作成が失敗したことは把握しておきたいでしょう。`r.Report` はエラーをログに記録して [report hook](#reporting-errors) に渡し、その後ハンドラーは処理を続行します。`r.Report` は `web.Fail` が報告するエラーのみを報告するため、`404` を報告しても何も起こりません:

```go
if err := store.IndexPost(r, post); err != nil {
	r.Report(fmt.Errorf("indexing post %d for search: %w", post.ID, err))
}

return web.Created(post)
```

<!-- Code below the handler, such as a job or a function that a handler and a command both call, has a `ctx` rather than a request. That code reports with `laravel.Report`, which works in a request, a job, a command, a listener, or a scheduled task: -->
ジョブや、ハンドラーとコマンドの両方から呼び出される関数など、ハンドラーより下位のコードには、リクエストではなく `ctx` があります。そのコードでは `laravel.Report` を使って報告します。これはリクエスト、ジョブ、コマンド、リスナー、スケジュールされたタスクで機能します:

```go
package store

import (
	"context"
	"fmt"

	laravel "github.com/laravel/go-framework"

	"app/models"
)

func Publish(ctx context.Context, post *models.Post) error {
	// Publish the post...

	if err := IndexPost(ctx, post); err != nil {
		laravel.Report(ctx, fmt.Errorf("indexing post %d for search: %w", post.ID, err))
	}

	return nil
}
```

<a name="panics"></a>
<!-- ### Panics -->
### Panics

<!-- Laravel recovers a panic in a handler or a middleware, answers with a `500`, and reports a `*web.PanicError` that holds the panic's value and its stack. The server keeps serving other requests. -->
Laravel はハンドラーやミドルウェアで発生したパニックをリカバーし、`500` で応答して、パニックの値とそのスタックを保持する `*web.PanicError` を報告します。サーバーは引き続きほかのリクエストを処理します。

<!-- Laravel doesn't recover a panic in a goroutine that you start yourself, so that panic ends the process. Recover in any goroutine whose work may panic, or start the work with [`r.Background`](context.md#background-work). -->
Laravel は自分で起動した goroutine 内のパニックをリカバーしないため、そのパニックによってプロセスが終了します。処理中にパニックが発生する可能性がある goroutine では必ずリカバーするか、[`r.Background`](context.md#background-work) を使って処理を開始してください。

<!-- Even so, panic only for a bug, such as an index that can't be out of range. For anything that can happen while your application runs correctly, return an error. -->
それでも、パニックを発生させるのは、範囲外になるはずのないインデックスなど、バグの場合だけにしてください。アプリケーションが正しく動作している間に起こり得ることについては、エラーを返してください。

<a name="error-pages"></a>
<!-- ## Error pages -->
## Error pages

<!-- Laravel renders each error in the form the client asked for. A request that [expects JSON](requests.md#content-negotiation) receives an object with a `message`: -->
Laravel は各エラーをクライアントが要求した形式でレンダリングします。[expects JSON](requests.md#content-negotiation) リクエストは、`message` を持つオブジェクトを受け取ります:

```json
{
    "message": "Not Found"
}
```

<!-- Every other request receives a small HTML page with the status and the message. For a server error outside debug mode, both forms say "Server Error" and nothing more. -->
それ以外のすべてのリクエストは、ステータスとメッセージを含む小さな HTML ページを受け取ります。デバッグモード以外でサーバーエラーが発生した場合、どちらの形式でも「Server Error」とだけ表示されます。

<!-- To show error pages in your application's own design, add a view for a status in `resources/views/errors`, such as `errors/404.html`, or a view for a whole class of statuses, such as `errors/5xx.html`. To learn more, check out the views guide's section on [error pages](views.md#error-pages). -->
アプリケーション独自のデザインでエラーページを表示するには、`resources/views/errors` に、`errors/404.html` のような特定のステータス用のビュー、または `errors/5xx.html` のようなステータスのクラス全体に対応するビューを追加してください。詳しくは、ビューガイドの [error pages](views.md#error-pages) のセクションを参照してください。

<!-- If your application uses Inertia, you may render errors as a page component instead, by naming the component in the Inertia middleware's `ErrorPage` field. To learn more, check out the Inertia guide's section on [error pages](inertia.md#error-pages). For any other change, [render errors yourself](#rendering-errors). -->
アプリケーションで Inertia を使用している場合は、Inertia ミドルウェアの `ErrorPage` フィールドにコンポーネント名を指定することで、エラーをページコンポーネントとしてレンダリングすることもできます。詳しくは、Inertia ガイドの [error pages](inertia.md#error-pages) のセクションを参照してください。それ以外の変更については、[render errors yourself](#rendering-errors)。

<a name="customizing-the-error-handler"></a>
<!-- ## Customizing the error handler -->
## Customizing the error handler

<!-- To customize how your application reports and renders errors, set the `Errors` option in `bootstrap/app.go`. Each field of `web.Errors` is optional, and you may set only the ones you need. This example sets all four of its functions: -->
アプリケーションでのエラーの報告とレンダリングの方法をカスタマイズするには、`bootstrap/app.go` で `Errors` オプションを設定します。`web.Errors` の各フィールドは省略可能なので、必要なものだけを設定できます。この例では、4 つの関数をすべて設定しています。

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/web"
)

func Options() laravel.Options {
	return laravel.Options{
		Errors: web.Errors{
			Ignore:  ignoreError,
			Report:  reportError,
			Render:  renderError,
			Respond: finishError,
		},

		// ...
	}
}
```

<!-- The sections below define each function in the `bootstrap` package. -->
以下のセクションでは、`bootstrap` パッケージ内で各関数を定義します。

<a name="reporting-errors"></a>
<!-- ### Reporting errors -->
### Reporting errors

<!-- Laravel reports server errors, which are those with a status of `500` or above, and doesn't report client errors such as a `404`. Laravel also skips an [HTTP error](#http-errors) without a cause, because the handler chose that status on purpose, and an error caused by the visitor leaving, such as a query that [stopped with the request](context.md#when-a-request-ends). -->
Laravel は、ステータスが `500` 以上のサーバーエラーを報告し、`404` などのクライアントエラーは報告しません。また、原因を伴わない [HTTP error](#http-errors) は、ハンドラーが意図的にそのステータスを選択したものなので報告しません。[stopped with the request](context.md#when-a-request-ends)クエリなど、訪問者の離脱によって発生したエラーも報告しません。

<!-- To report an error, Laravel logs it at the `error` level, then calls your `Report` function with the error and the context it was reported in. Your `Report` function is where you send the error to an error tracker. During a request, the context is the `*web.Request` itself, so you may read the request's route. An error that `laravel.Report` reports from a job or a command has no request, and neither does the error that a [command](console.md#exit-status) fails with, which Laravel reports too: -->
エラーを報告する際、Laravel はそのエラーを `error` レベルでログに記録してから、エラーとそれが報告されたコンテキストを渡して `Report` 関数を呼び出します。`Report` 関数では、エラーをエラートラッカーに送信します。リクエスト中のコンテキストは `*web.Request` 自体なので、リクエストのルートを読み取ることができます。`laravel.Report` がジョブやコマンドから報告するエラーにはリクエストがありません。[command](console.md#exit-status) が失敗した際のエラーにもリクエストはなく、Laravel はそのエラーも報告します。

```go
func reportError(ctx context.Context, err error) {
	if r, ok := ctx.(*web.Request); ok {
		// Tag the error with r.Route().Name...
	}

	// Send err to your error tracker, tagged with web.RequestID(ctx)...
}
```

<!-- A Go error carries no stack trace. To help you find where a failure happened, Laravel adds a `location` field to the log line, holding the file and line where a handler or middleware called `web.Fail`, `web.Abort`, or `web.Abortf`. A panic's log line has its whole stack instead: -->
Go のエラーにはスタックトレースが含まれていません。障害の発生箇所を見つけやすくするために、Laravel はログ行に `location` フィールドを追加します。このフィールドには、ハンドラーまたはミドルウェアが `web.Fail`、`web.Abort`、または `web.Abortf` を呼び出したファイルと行が格納されます。パニックのログ行には、代わりにスタック全体が含まれます。

```text
level=ERROR msg="charge declined" method=POST path=/orders location=/srv/app/handlers/orders/orders.go:42 request_id=6f1c0a9d2b3e4f5a8c7d9e0f1a2b3c4d
```

<a name="ignoring-errors"></a>
<!-- ### Ignoring errors -->
### Ignoring errors

<!-- Sometimes you may want to keep a server error out of your logs and your error tracker, such as a failure from a search service that you already monitor elsewhere. Return `true` from `Ignore` for each error that Laravel shouldn't report. The visitor still receives the error response: -->
別の場所ですでに監視している検索サービスの障害など、サーバーエラーをログやエラートラッカーに記録したくない場合もあります。Laravel が報告すべきでない各エラーに対して、`Ignore` から `true` を返してください。訪問者には引き続きエラーレスポンスが返されます。

```go
func ignoreError(err error) bool {
	return errors.Is(err, store.ErrSearchUnavailable)
}
```

<a name="rendering-errors"></a>
<!-- ### Rendering errors -->
### Rendering errors

<!-- `Render` returns the response for an error, or `nil` to let Laravel render the error. Laravel calls `Render` for every error, including a `404` for a path that no route matches. For example, say your blog moved to its own domain. This function redirects the old `/blog/` addresses to the new domain and leaves every other error to Laravel: -->
`Render` はエラーに対するレスポンスを返します。または、Laravel にエラーをレンダリングさせるために `nil` を返します。Laravel は、どのルートにも一致しないパスに対する `404` を含め、すべてのエラーに対して `Render` を呼び出します。たとえば、ブログを独自のドメインに移動したとします。この関数は、古い `/blog/` アドレスを新しいドメインにリダイレクトし、それ以外のすべてのエラーは Laravel に任せます。

```go
import (
	"net/http"
	"strings"
)

func renderError(r *web.Request, err error) *web.Response {
	if web.StatusOf(err) == http.StatusNotFound && strings.HasPrefix(r.URL.Path, "/blog/") {
		return web.Redirect("https://blog.example.com" + strings.TrimPrefix(r.URL.Path, "/blog"))
	}

	return nil
}
```

<!-- `web.StatusOf` returns the status an error responds with, such as `404` for a missing record or `500` for a plain error. When `Render` builds a page of its own, show `web.PublicMessage(r, err)` rather than `err.Error()`. Like Laravel's own error page, `web.PublicMessage` leaves out the context you wrapped around the error, and returns "Server Error" for a server error outside debug mode. -->
`web.StatusOf` は、レコードが見つからない場合の `404` や通常のエラーの場合の `500` など、エラーの応答ステータスを返します。`Render` が独自のページを構築する場合は、`err.Error()` ではなく `web.PublicMessage(r, err)` を表示してください。Laravel 自体のエラーページと同様に、`web.PublicMessage` はエラーをラップした際に付加したコンテキストを省き、デバッグモード以外ではサーバーエラーに対して「Server Error」を返します。

<a name="adjusting-every-error-response"></a>
<!-- ### Adjusting every error response -->
### Adjusting every error response

<!-- Laravel calls `Respond` with every error response, whether `Render` built the response or Laravel did, and sends the response that `Respond` returns. Use `Respond` for a change that applies to every error response. For example, this function adds a header that keeps browsers and proxies from caching error pages: -->
Laravel は、`Render` と Laravel のどちらがレスポンスを構築したかにかかわらず、すべてのエラーレスポンスに対して `Respond` を呼び出し、`Respond` が返したレスポンスを送信します。すべてのエラーレスポンスに適用する変更には `Respond` を使用してください。たとえば、次の関数は、ブラウザーやプロキシがエラーページをキャッシュしないようにするヘッダーを追加します。

```go
func finishError(r *web.Request, res *web.Response, err error) *web.Response {
	return res.WithHeader("Cache-Control", "no-store")
}
```

<!-- `Respond` may also return a new response, such as a redirect. If that response fails to finish, such as a redirect to a URL that isn't valid, Laravel sends the error's own response instead. -->
`Respond` は、リダイレクトなどの新しいレスポンスを返すこともできます。無効な URL へのリダイレクトなど、そのレスポンスを完了できない場合、Laravel は代わりにエラー自体のレスポンスを送信します。

<!-- If your application uses Inertia, you may also use `Respond` to send visitors whose page expired back to their form with a message, instead of showing the `419` page. To learn more, check out the Inertia guide's section on [expired pages](inertia.md#expired-pages). -->
アプリケーションで Inertia を使用している場合は、`Respond` を使って、ページの有効期限が切れた訪問者に `419` ページを表示する代わりに、メッセージを添えてフォームに戻すこともできます。詳しくは、Inertia ガイドの [expired pages](inertia.md#expired-pages) のセクションを参照してください。

<a name="keeping-input-out-of-old-input"></a>
<!-- ### Keeping input out of old input -->
### Keeping input out of old input

<!-- When an invalid form redirects back, Laravel flashes the submitted fields to the session as [old input](validation.md#errors-and-old-input). Laravel never flashes `password`, `password_confirmation`, or `current_password`. To keep other sensitive fields out of the session, such as a card number, list them in the `Errors` option's `DontFlash` field. Name a nested field with dots between its levels: -->
無効なフォームから元のページにリダイレクトする際、Laravel は送信されたフィールドを [old input](validation.md#errors-and-old-input) としてセッションにフラッシュ保存します。Laravel は `password`、`password_confirmation`、`current_password` をフラッシュ保存することはありません。カード番号など、ほかの機密フィールドをセッションに保存しないようにするには、`Errors` オプションの `DontFlash` フィールドにそれらを列挙してください。ネストされたフィールドは、各階層をドットで区切った名前で指定します。

```go
Errors: web.Errors{
	DontFlash: []string{"ssn", "card.number", "card.cvc"},
},
```

<!-- When you flash input yourself with `WithInput` on a [redirect](responses.md#redirecting-with-flashed-session-data), Laravel leaves out the same fields. -->
[redirect](responses.md#redirecting-with-flashed-session-data) で `WithInput` を使って入力を自分でフラッシュ保存する場合も、Laravel は同じフィールドを除外します。

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- The [test client](testing.md) returns an error response as it returns any other response, so you may assert on its status and body. The application under test runs in debug mode and logs to the test, so when a request fails with a `500` you didn't expect, the test's output shows the error that caused it: -->
[test client](testing.md) は、ほかのレスポンスと同じようにエラーレスポンスを返すため、そのステータスと本文に対してアサーションを行えます。テスト対象のアプリケーションはデバッグモードで動作し、テストにログを出力するため、リクエストが予期しない `500` で失敗すると、その原因となったエラーがテストの出力に表示されます。

```go
package feature_test

import (
	"net/http"
	"net/url"
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
	"app/store"
	"app/tests"
)

func TestAMissingUserIsNotFound(t *testing.T) {
	client := tests.New(t)

	client.Get("/users/999").AssertNotFound()

	client.GetJSON("/api/users/999").
		AssertNotFound().
		AssertJSON(map[string]any{"message": "Not Found"})
}

func TestARegisteredEmailIsRejected(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/users", map[string]string{"email": "taylor@example.com"}).
		AssertInvalid("email")
}
```

<!-- A test response also keeps the error it was rendered from and the errors its request reported, so you may assert on the error itself rather than on the page's text. For example, say your `/checkout` handler fails with `store.ErrCardDeclined` when a card is declined. `AssertError` checks the response's error with `errors.Is`. `AssertReported` checks that the request reported a matching error, including one passed to `r.Report`, and `AssertNothingReported` checks that the request reported no errors at all: -->
テストレスポンスは、レンダリングの元となったエラーと、そのリクエストが報告したエラーも保持するため、ページのテキストではなくエラー自体に対してアサーションを行えます。たとえば、カードが拒否されたときに `/checkout` ハンドラーが `store.ErrCardDeclined` で失敗するとします。`AssertError` は、`errors.Is` を使ってレスポンスのエラーを検証します。`AssertReported` は、`r.Report` に渡されたエラーも含め、一致するエラーがリクエストによって報告されたことを検証し、`AssertNothingReported` は、リクエストがエラーを一切報告しなかったことを検証します。

```go
func TestADeclinedCardIsAPaymentError(t *testing.T) {
	client := tests.New(t)

	client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
		AssertStatus(http.StatusPaymentRequired).
		AssertError(store.ErrCardDeclined).
		AssertNothingReported()
}
```

<!-- When `laravel.Report` reports an error outside a request, such as from a job that the test runs with `client.Attempt`, no response holds that error. Check for the error on the client instead, which records every error the application reported during the test: -->
テストが `client.Attempt` で実行するジョブなど、リクエストの外部で `laravel.Report` がエラーを報告した場合、そのエラーを保持するレスポンスはありません。代わりに、テスト中にアプリケーションが報告したすべてのエラーを記録するクライアントで、そのエラーを確認します:

```go
client.Attempt(jobs.PublishPost{PostID: post.ID}).AssertSucceeded()
client.AssertReported(search.ErrUnavailable)
```

<!-- To check an error's type and fields, use `AssertErrorWhere`, which finds the error as `errors.AsType` does. For example, if the handler wraps the declined card in a `*store.DeclinedError` with a `Reason` field, this test checks the reason. `AssertNotReported` checks that the request didn't report a matching error, such as an error your application handles as an expected outcome: -->
エラーの型とフィールドを確認するには、`errors.AsType` と同じようにエラーを見つける `AssertErrorWhere` を使用します。たとえば、ハンドラーが拒否されたカードを `Reason` フィールドを持つ `*store.DeclinedError` でラップする場合、このテストはその理由を確認します。`AssertNotReported` は、アプリケーションが想定される結果として処理するエラーなど、一致するエラーをリクエストが報告しなかったことを確認します:

```go
client.Post("/checkout", url.Values{"card": {"4000000000000002"}}).
	AssertErrorWhere(func(err *store.DeclinedError) bool { return err.Reason == "insufficient funds" }).
	AssertNotReported(store.ErrCardDeclined)
```

<!-- `AssertReportedWhere` checks the type and fields of a reported error, as `AssertErrorWhere` does for the response's error. If you'd like to write a check of your own, the response's `Cause` field holds the error it was rendered from, and its `Reported` field holds every error the request reported. -->
`AssertReportedWhere` は、`AssertErrorWhere` がレスポンスのエラーに対して行うのと同じように、報告されたエラーの型とフィールドを確認します。独自のチェックを記述したい場合、レスポンスの `Cause` フィールドにはそのレスポンスのレンダリング元となったエラーが格納され、`Reported` フィールドにはリクエストが報告したすべてのエラーが格納されています。

<!-- To test what visitors see in production, turn debug mode off in the test's [configuration](configuration.md#configuration-in-tests): -->
本番環境で訪問者に表示される内容をテストするには、テストの [configuration](configuration.md#configuration-in-tests) でデバッグモードをオフにします:

```go
func TestServerErrorsHideTheirDetails(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Debug = false

	client := laraveltest.New(t, options)

	client.Get("/reports/broken").
		AssertStatus(500).
		AssertSee("Server Error").
		AssertDontSee("connection refused")
}
```
