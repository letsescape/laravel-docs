<!-- # Rate limiting -->
# Rate limiting

<!--
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
    - [Cache configuration](#cache-configuration)
- [Defining limits](#defining-limits)
- [Throttling routes](#throttling-routes)
    - [Who a throttle counts](#who-a-throttle-counts)
    - [Several limits](#several-limits)
    - [One limit for every client](#one-limit-for-every-client)
    - [Choosing a limit for each request](#choosing-a-limit-for-each-request)
    - [Responses](#responses)
- [Limiting your own code](#limiting-your-own-code)
    - [Counting only some attempts](#counting-only-some-attempts)
    - [Outside a request](#outside-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sooner or later, a client asks more of your application than it should. A bot guesses passwords on your login form, or one busy API client slows the site down for everyone else. A rate limit allows each client a number of attempts within a span of time, such as 60 requests a minute, and turns away the attempts over it. -->
いずれ、クライアントがアプリケーションに過剰な要求を送ることがあります。ボットがログインフォームでパスワードを推測したり、大量のリクエストを送るAPIクライアントが1つあるだけで、ほかのすべての利用者にとってサイトが遅くなったりします。レート制限は、1分間に60リクエストなど、一定の時間内に各クライアントが試行できる回数を定め、それを超える試行を拒否します。

<!-- Laravel gives you two ways to apply a limit. The `middleware.Throttle` middleware limits the requests to a route, and the functions in the `rate` package limit any piece of code, such as a handler that posts comments or a job that calls another service's API. -->
Laravelには、制限を適用する方法が2つあります。`middleware.Throttle`ミドルウェアはルートへのリクエストを制限し、`rate`パッケージの関数は、コメントを投稿するハンドラーや別のサービスのAPIを呼び出すジョブなど、任意のコードの実行を制限します。

<a name="cache-configuration"></a>
<!-- ### Cache configuration -->
### Cache configuration

<!-- Laravel counts attempts in your application's [cache](cache.md). The `memory` store keeps counts in one process, so when you run more than one server, use the `database` or `redis` store so that every server shares the counts. The `discard` store keeps no counts, so with the `discard` store, Laravel throttles nothing. -->
Laravelは、アプリケーションの[cache](cache.md)で試行回数をカウントします。`memory`ストアは1つのプロセス内でカウントを保持するため、複数のサーバーを実行する場合は、すべてのサーバーがカウントを共有できるように`database`ストアまたは`redis`ストアを使用してください。`discard`ストアはカウントを保持しないため、`discard`ストアを使用すると、Laravelは何も制限しません。

<a name="defining-limits"></a>
<!-- ## Defining limits -->
## Defining limits

<!-- Every limit is a `rate.Limit`, which allows a number of attempts within a span of time. The `rate` package has a function for each common span, and `rate.Per` takes any span you need: -->
すべての制限は`rate.Limit`であり、一定の時間内に所定の回数の試行を許可します。`rate`パッケージには一般的な時間枠ごとに関数が用意されており、`rate.Per`には必要な任意の時間枠を指定できます。

```go
import (
	"time"

	"github.com/laravel/go-framework/rate"
)

rate.PerSecond(10)
rate.PerMinute(60)
rate.PerHour(1000)
rate.PerDay(10000)
rate.Per(100, 5*time.Minute)
```

<!-- A limit doesn't reset all at once at the end of each span. Instead, a client may use all of a limit's attempts at once, then gets them back one at a time. For example, a client that makes 60 requests to a `PerMinute(60)` route in a few seconds may make its next request about a second later, and one more each second after that. -->
制限は、各時間枠の終わりに一度にリセットされるわけではありません。クライアントは制限で許可された試行回数を一度に使い切ることができ、その後、試行可能な回数が1回ずつ回復します。たとえば、`PerMinute(60)`のルートに数秒間で60リクエストを送信したクライアントは、約1秒後に次のリクエストを送信でき、その後は毎秒1回ずつ送信できます。

<a name="throttling-routes"></a>
<!-- ## Throttling routes -->
## Throttling routes

<!-- To limit how often clients may call a route, attach a `middleware.Throttle` to the route in your route file. For example, this route allows each client to post 60 messages a minute: -->
クライアントがルートを呼び出せる頻度を制限するには、ルートファイル内で、そのルートに`middleware.Throttle`を適用します。たとえば、このルートでは、各クライアントが1分間に60件のメッセージを投稿できます。

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/routing"

	"app/handlers/messages"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Post("/messages", messages.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60)})
}
```

<!-- Because `Throttle` is ordinary [middleware](middleware.md), you may also attach it to a group of routes. To limit every route in your API, append a throttle to the `api` middleware group in `bootstrap/app.go`: -->
`Throttle`は通常の[middleware](middleware.md)なので、ルートのグループにも適用できます。API内のすべてのルートを制限するには、`bootstrap/app.go`内の`api`ミドルウェアグループにスロットルを追加します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.API.Append(middleware.Throttle{Limit: rate.PerMinute(60)})
},
```

<!-- Routes with the same limit share each client's count. For example, a client that makes 60 requests to `/messages` above is also out of requests on every other route throttled at `PerMinute(60)`. To give a route a count of its own, name a bucket for the route's throttle: -->
同じ制限を持つルートは、クライアントごとのカウントを共有します。たとえば、上記の `/messages` に 60 回のリクエストを送信したクライアントは、`PerMinute(60)` の制限が適用されているほかのすべてのルートでもリクエストできなくなります。ルートに独自のカウントを持たせるには、そのルートのスロットルにバケット名を指定します:

```go
route.Post("/uploads", uploads.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60), Bucket: "uploads"})
```

<!-- If a route sits in several groups that each have a throttle, every throttle counts the request. To keep a group's throttle off one route, such as a health check that your monitoring service polls, call [`Without`](middleware.md#excluding-middleware) on the route: -->
ルートがそれぞれスロットルを持つ複数のグループに属している場合、すべてのスロットルがそのリクエストをカウントします。監視サービスがポーリングするヘルスチェックなど、特定のルートにグループのスロットルを適用しないようにするには、そのルートで [`Without`](middleware.md#excluding-middleware) を呼び出します:

```go
route.Get("/status", status.Show).Without(middleware.Throttle{})
```

<a name="who-a-throttle-counts"></a>
<!-- ### Who a throttle counts -->
### Who a throttle counts

<!-- A throttle counts each logged-in user's requests together, from any device or IP address. It counts each guest's requests by IP address, as your [trusted proxies](middleware.md#trusting-proxies) report the address. If your application runs behind a load balancer, add the balancer to your trusted proxies. Otherwise, every guest's requests count as the balancer's. -->
スロットルは、ログイン済みユーザーごとに、どのデバイスや IP アドレスからのリクエストもまとめてカウントします。ゲストのリクエストは、[trusted proxies](middleware.md#trusting-proxies) が報告する IP アドレスごとにカウントします。アプリケーションがロードバランサーの背後で動作している場合は、そのロードバランサーを信頼するプロキシに追加してください。そうしないと、すべてのゲストのリクエストがロードバランサーからのリクエストとしてカウントされます。

<!-- The logged-in user comes from the session, or from a [request guard](authentication.md#authenticating-requests-without-a-session), such as the `apitokens.User` guard that reads API tokens. A request guard authenticates the user in its own middleware, so put the throttle after `auth.Via`. Otherwise the throttle runs first and counts every request by IP address: -->
ログイン済みユーザーは、セッション、または API トークンを読み取る `apitokens.User` ガードなどの [request guard](authentication.md#authenticating-requests-without-a-session) から取得されます。リクエストガードは自身のミドルウェアでユーザーを認証するため、スロットルは `auth.Via` の後に配置してください。そうしないと、スロットルが先に実行され、すべてのリクエストを IP アドレスごとにカウントします:

```go
route.Middleware(auth.Via(apitokens.User), middleware.Throttle{Limit: rate.PerMinute(60)}).
	Get("/me", users.Me)
```

<a name="several-limits"></a>
<!-- ### Several limits -->
### Several limits

<!-- Sometimes one span isn't enough. For example, an export route might allow bursts of 10 exports a minute, but no more than 100 a day. List the other limits in `And`, and a request reaches the handler only when it's within every limit: -->
1 つの期間だけでは不十分な場合があります。たとえば、エクスポート用ルートでは、1 分間に 10 回のエクスポートが集中することを許可しつつ、1 日あたり 100 回を超えないようにする場合があります。追加の制限を `And` に列挙すると、リクエストがすべての制限内に収まっている場合にのみハンドラーに到達します:

```go
route.Prefix("/exports").
	Middleware(middleware.Throttle{Limit: rate.PerMinute(10), And: []rate.Limit{rate.PerDay(100)}}).
	Group(func(route *routing.Router) {
		// ...
	})
```

<a name="one-limit-for-every-client"></a>
<!-- ### One limit for every client -->
### One limit for every client

<!-- Sometimes a limit should protect your whole application rather than each client, such as a cap on sign-ups across all of your traffic. To count every client's requests together, set `Global`. Give the throttle a bucket too, so that it doesn't share its count with another route's global throttle. For example, this route allows 1,000 sign-ups a minute in total, whoever makes them: -->
すべてのトラフィックを通じたユーザー登録数の上限など、クライアントごとではなくアプリケーション全体を保護するために制限を設ける場合があります。すべてのクライアントのリクエストをまとめてカウントするには、`Global` を設定します。また、別のルートのグローバルスロットルとカウントを共有しないように、スロットルにバケットも指定してください。たとえば、このルートでは、誰が登録するかにかかわらず、1 分間に合計 1,000 件のユーザー登録を許可します:

```go
route.Post("/signups", signups.Store).
	Middleware(middleware.Throttle{Limit: rate.PerMinute(1000), Bucket: "signups", Global: true})
```

<a name="choosing-a-limit-for-each-request"></a>
<!-- ### Choosing a limit for each request -->
### Choosing a limit for each request

<!-- When the right limit depends on who's calling, such as higher quotas on paid plans, write a [middleware](middleware.md#defining-middleware) that builds a `Throttle` for each request and calls its `Handle` method. For example, say your API clients send a key, and each key's plan allows a number of requests a minute. This middleware counts each key's requests together, from whichever IP address they come, and gives requests without a valid key a lower limit: -->
有料プランでは上限を高くするなど、適切な制限が呼び出し元によって異なる場合は、リクエストごとに `Throttle` を構築し、その `Handle` メソッドを呼び出す [middleware](middleware.md#defining-middleware) を記述します。たとえば、API クライアントがキーを送信し、各キーのプランで 1 分あたりのリクエスト数が定められているとします。このミドルウェアは、どの IP アドレスから送信されたかにかかわらず、キーごとのリクエストをまとめてカウントし、有効なキーのないリクエストにはより低い上限を適用します:

```go
package apikeys

import (
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/web"

	"app/store"
)

func Throttle(r *web.Request, next web.Next) *web.Response {
	key, err := store.FindAPIKey(r, r.BearerToken())
	if err != nil {
		return middleware.Throttle{Limit: rate.PerMinute(10)}.Handle(r, next)
	}

	throttle := middleware.Throttle{
		Limit:  rate.PerMinute(key.RequestsPerMinute),
		Bucket: "api-key:" + key.ID,
		Global: true,
	}

	return throttle.Handle(r, next)
}
```

<!-- `apikeys.Throttle` is a plain function, so wrap it in `web.MiddlewareFunc` when you attach it to your routes: -->
`apikeys.Throttle` は通常の関数なので、ルートに追加する際は `web.MiddlewareFunc` でラップします:

```go
route.Middleware(web.MiddlewareFunc(apikeys.Throttle)).Group(func(route *routing.Router) {
	route.Get("/projects", projects.Index)
	route.Post("/projects", projects.Store)
})
```

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- Every response from a throttled route tells the client the route's limit and how many requests the client has left: -->
スロットリングが適用されたルートからのすべてのレスポンスは、そのルートの制限と、クライアントがあと何回リクエストできるかをクライアントに伝えます。

```text
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
```

<!-- A request over the limit never reaches your handler. Instead, Laravel responds with `429 Too Many Requests` and a `Retry-After` header, which gives the number of seconds until the client may try again. -->
制限を超えたリクエストがハンドラーに到達することはありません。代わりに、Laravel は `429 Too Many Requests` と `Retry-After` ヘッダーを返します。このヘッダーは、クライアントが再試行できるようになるまでの秒数を示します。

<!-- The `429` comes from a `*rate.TooManyAttempts` [error](errors.md), so Laravel renders it as JSON for requests that expect JSON, and as an error page otherwise. To show a page of your own, such as one that tells the visitor how long to wait, check for the error in the `Errors.Render` option of `bootstrap/app.go`. Laravel still adds the rate limit headers to your response. This renderer shows an `errors.too-many-attempts` [view](views.md) of your own and gives it the number of seconds: -->
`429` は `*rate.TooManyAttempts` [error](errors.md) によって発生するため、Laravel は JSON を期待するリクエストには JSON として、それ以外にはエラーページとしてレンダリングします。待機時間を訪問者に伝えるページなど、独自のページを表示するには、`bootstrap/app.go` の `Errors.Render` オプションでこのエラーを確認してください。この場合も、Laravel はレスポンスにレート制限ヘッダーを追加します。このレンダラーは、独自の `errors.too-many-attempts` [view](views.md) を表示し、秒数を渡します。

```go
Errors: web.Errors{
	Render: func(r *web.Request, err error) *web.Response {
		tooMany, ok := errors.AsType[*rate.TooManyAttempts](err)
		if !ok || r.ExpectsJSON() {
			return nil
		}

		seconds := int(tooMany.RetryAfter.Round(time.Second) / time.Second)

		return web.View("errors.too-many-attempts", max(seconds, 1)).WithStatus(429)
	},
},
```

<a name="limiting-your-own-code"></a>
<!-- ## Limiting your own code -->
## Limiting your own code

<!-- Not every limit belongs on a whole route. You might limit how often a user may post comments inside a handler, or how often a job calls another service's API. For these cases, call the functions in the `rate` package. Each function takes a context, a key, and a `rate.Limit`, and counts in the cache of the application that the context carries. In a handler, pass the request. The key is any string that names what you're limiting, such as `comments:` followed by the user's ID. -->
すべての制限をルート全体に適用する必要があるわけではありません。ハンドラー内でユーザーがコメントを投稿できる頻度や、ジョブが別のサービスの API を呼び出す頻度を制限したい場合もあります。このような場合は、`rate` パッケージの関数を呼び出してください。各関数はコンテキスト、キー、`rate.Limit` を受け取り、そのコンテキストが保持するアプリケーションのキャッシュで回数をカウントします。ハンドラー内ではリクエストを渡してください。キーは、`comments:` にユーザーの ID を続けたものなど、制限の対象を表す任意の文字列です。

<!-- `rate.Attempt` counts an attempt. It returns the quota that's left when the attempt is within the limit, or a `*rate.TooManyAttempts` error when it isn't. Pass that error to `web.Fail`, and the client gets the same `429` response that `Throttle` sends. -->
`rate.Attempt` は試行を 1 回カウントします。試行が制限内であれば残りの割り当てを返し、制限内でなければ `*rate.TooManyAttempts` エラーを返します。そのエラーを `web.Fail` に渡すと、クライアントは `Throttle` が送信するものと同じ `429` レスポンスを受け取ります。

<!-- On a form, a `429` page replaces the page the visitor was on, and they lose what they typed. Answer with an error on the form's field instead, which sends them back to the form with their input. The error's `On` method returns that field error, with `:seconds` in the message replaced by the wait, rounded up to whole seconds. This handler, on a route that requires a logged-in user, lets each user post 5 comments a minute: -->
フォームでは、訪問者が表示していたページが `429` ページに置き換わり、入力内容が失われます。代わりにフォームのフィールドに対するエラーを返すと、入力内容を保持したままフォームに戻せます。エラーの `On` メソッドはそのフィールドエラーを返し、メッセージ内の `:seconds` を、秒単位で切り上げた待機時間に置き換えます。ログイン済みのユーザーを必要とするルートにあるこのハンドラーでは、各ユーザーが 1 分間に 5 件のコメントを投稿できます。

```go
package comments

import (
	"errors"
	"fmt"

	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	user := r.User[models.User]()

	_, err := rate.Attempt(r, fmt.Sprintf("comments:%d", user.ID), rate.PerMinute(5))
	if tooMany, ok := errors.AsType[*rate.TooManyAttempts](err); ok {
		return web.Fail(tooMany.On("body", "You're commenting too often. Try again in :seconds seconds."))
	}
	if err != nil {
		return web.Fail(err)
	}

	// Store the comment...

	return web.Back()
}
```

<!-- To require several limits at once, as a throttle's `And` does, pass the other limits after the first: -->
スロットリングの `And` と同様に、複数の制限を同時に満たすことを要求するには、最初の制限の後にほかの制限を渡します。

```go
_, err := rate.Attempt(r, fmt.Sprintf("comments:%d", user.ID), rate.PerMinute(5), rate.PerDay(100))
```

<a name="counting-only-some-attempts"></a>
<!-- ### Counting only some attempts -->
### Counting only some attempts

<!-- Sometimes only some outcomes should count against a limit. On a login form, for example, you want to throttle repeated wrong passwords without counting the logins that succeed. Call `rate.Check` to check the limit without counting an attempt, call `rate.Hit` to count the attempt once it fails, and call `rate.Clear` to forget the key's attempts once the user succeeds. -->
特定の結果だけを制限の対象としてカウントしたい場合があります。たとえばログインフォームでは、成功したログインはカウントせず、パスワードを繰り返し間違える試行をスロットリングしたいでしょう。`rate.Check` を呼び出して試行をカウントせずに制限を確認し、失敗した時点で `rate.Hit` を呼び出して試行をカウントし、ユーザーが成功した時点で `rate.Clear` を呼び出してそのキーの試行記録を消去します。

<!-- For example, this login handler allows 5 failed attempts a minute for each email address and IP address, and forgets the failures once the user logs in: -->
例えば、このログインハンドラーは、メールアドレスと IP アドレスごとに 1 分間に 5 回の失敗を許容し、ユーザーがログインすると失敗の記録を消去します。

```go
package sessions

import (
	"errors"
	"strings"

	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/rate"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

var failedLogins = rate.PerMinute(5)

type Login struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (Login) Rules() validation.Rules {
	return validation.Rules{
		"email":    {rule.Required, rule.Email},
		"password": {rule.Required},
	}
}

func Store(r *web.Request) *web.Response {
	var form Login
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	key := "login:" + strings.ToLower(form.Email) + "|" + r.IP()
	if _, err := rate.Check(r, key, failedLogins); err != nil {
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, false); err != nil {
		if _, failed := errors.AsType[*web.InputError](err); failed {
			if hitErr := rate.Hit(r, key, failedLogins); hitErr != nil {
				return web.Fail(hitErr)
			}
		}

		return web.Fail(err)
	}

	if err := rate.Clear(r, key, failedLogins); err != nil {
		return web.Fail(err)
	}

	return auth.RedirectIntended("/dashboard")
}
```

<a name="outside-a-request"></a>
<!-- ### Outside a request -->
### Outside a request

<!-- A [queued job](queues.md) has no client to send a `429` to, so check for the error yourself. The job may put itself back on the queue until the limit allows it to run. For example, this job stays within a mail provider's limit of 14 sends a second, however many workers run it: -->
[queued job](queues.md) には `429` を送信するクライアントがないため、自分でエラーを確認してください。ジョブは、制限によって実行が許可されるまで、自身をキューに戻すことができます。例えば、このジョブは、実行するワーカーの数にかかわらず、メールプロバイダーの 1 秒あたり 14 件という送信制限を守ります。

```go
// jobs/send_newsletter.go
package jobs

import (
	"context"
	"errors"
	"time"

	"github.com/laravel/go-framework/queue"
	"github.com/laravel/go-framework/rate"
)

type SendNewsletter struct {
	UserID int64
}

func (SendNewsletter) JobOptions() queue.Options {
	return queue.Options{RetryFor: time.Hour}
}

func (j SendNewsletter) Handle(ctx context.Context) error {
	_, err := rate.Attempt(ctx, "newsletter", rate.PerSecond(14))
	if tooMany, ok := errors.AsType[*rate.TooManyAttempts](err); ok {
		return queue.Release(tooMany.RetryAfter)
	}
	if err != nil {
		return err
	}

	// Send the newsletter...

	return nil
}
```

<!-- Because a rate-limited job may be released many times before it runs, give the job a `RetryFor` rather than a number of tries. To learn more, check out the queues guide's section on [limiting errors](queues.md#limiting-errors). When several kinds of job share one limit, put the check in [job middleware](queues.md#job-middleware) instead. -->
レート制限されたジョブは、実行されるまでに何度もキューに戻される可能性があるため、試行回数ではなく `RetryFor` を指定してください。詳しくは、キューガイドの [limiting errors](queues.md#limiting-errors) に関するセクションを参照してください。複数の種類のジョブが 1 つの制限を共有する場合は、代わりに [job middleware](queues.md#job-middleware) にチェックを配置してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Each test builds its own application with an empty `memory` cache, so one test's counts never reach another test. To test that a limit recovers as time passes, [travel in time](testing.md#time-travel) rather than wait: -->
各テストは、空の `memory` キャッシュを持つ独自のアプリケーションを構築するため、あるテストのカウントが別のテストに引き継がれることはありません。時間の経過に伴って制限が回復することをテストするには、待つ代わりに [travel in time](testing.md#time-travel) を使用してください。

```go
package feature_test

import (
	"testing"
	"time"

	"app/tests"
)

func TestMessagesAreThrottled(t *testing.T) {
	client := tests.New(t)

	for range 60 {
		client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
	}

	client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).
		AssertTooManyRequests().
		AssertHeader("X-RateLimit-Remaining", "0")

	client.Travel(2 * time.Minute)
	client.PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
}
```

<!-- Requests from a test come from `192.0.2.1`, the address that `httptest` gives them. To send requests from another guest, call `WithIP`, which returns a client whose requests come from the address you give: -->
テストからのリクエストの送信元は、`httptest` によって割り当てられるアドレス `192.0.2.1` です。別のゲストからリクエストを送信するには、`WithIP` を呼び出してください。指定したアドレスを送信元とするリクエストを送るクライアントが返されます。

```go
client.WithIP("203.0.113.7").PostJSON("/api/messages", map[string]any{"body": "Hello"}).AssertOK()
```

<!-- To test a limit for a logged-in user, whose requests a throttle counts together, send the requests from `client.ActingAs(&user)`. -->
スロットルがリクエストをまとめてカウントするログイン済みユーザーの制限をテストするには、`client.ActingAs(&user)` からリクエストを送信してください。
