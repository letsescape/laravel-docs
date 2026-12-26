<!-- # Middleware -->
# Middleware

- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Middleware with settings](#middleware-with-settings)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
    - [Security headers](#security-headers)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Standard middleware](#standard-middleware)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Middleware let you inspect and filter the HTTP requests that enter your application. For example, Laravel includes a middleware that checks whether the user is signed in. If they aren't, the middleware redirects them to your application's login page. If they are, the middleware lets the request continue on to your handler. -->
ミドルウェアを使用すると、アプリケーションに入ってくるHTTPリクエストを検査し、フィルタリングできます。たとえば、Laravelにはユーザーがサインインしているかどうかを確認するミドルウェアが含まれています。サインインしていない場合、ミドルウェアはユーザーをアプリケーションのログインページにリダイレクトします。サインインしている場合、ミドルウェアはリクエストをハンドラーへ進めます。

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, one middleware might check that the user has a paid subscription, and another might add a header to every response. Laravel includes several middleware of its own, including the ones that start the session and protect your forms from cross-site request forgery. Your own middleware usually live in the package of the feature they belong to, like a `billing` package for subscription checks. -->
認証以外にも、さまざまな処理のために独自のミドルウェアを作成できます。たとえば、あるミドルウェアではユーザーが有料サブスクリプションを契約しているかを確認し、別のミドルウェアではすべてのレスポンスにヘッダーを追加できます。Laravelには、セッションを開始するものや、クロスサイトリクエストフォージェリからフォームを保護するものなど、いくつかのミドルウェアが組み込まれています。独自のミドルウェアは通常、サブスクリプションの確認用の`billing`パッケージのように、そのミドルウェアが属する機能のパッケージに配置します。

<!-- Laravel also limits how large each request's body may be and how long each request may take. You set these limits on your routes rather than with middleware. To learn more, check out the routing guide's sections on [request limits](routing.md#request-limits) and [timeouts](routing.md#timeouts). -->
Laravelは、各リクエストのボディのサイズと、各リクエストの処理にかかる時間も制限します。これらの制限は、ミドルウェアではなくルートに設定します。詳しくは、ルーティングガイドの[request limits](routing.md#request-limits)と[timeouts](routing.md#timeouts)のセクションを参照してください。

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is a type with a `Handle` method. `Handle` receives the request and `next`, a function that passes the request on to the rest of your application, and it returns the response. Because each middleware lives in its feature's package, a route that uses it reads clearly: `billing.Subscribed{}`. For example, this middleware sends users without a subscription to the pricing page: -->
ミドルウェアは、`Handle`メソッドを持つ型です。`Handle`は、リクエストと、リクエストをアプリケーションの後続の処理に渡す関数である`next`を受け取り、レスポンスを返します。各ミドルウェアはその機能のパッケージに配置されるため、それを使用するルートは`billing.Subscribed{}`のようにわかりやすく記述できます。たとえば、次のミドルウェアは、サブスクリプションを契約していないユーザーを料金ページに送ります。

```go
package billing

import (
	"go.laravel.com/web"

	"app/models"
	"app/store"
)

// Subscribed sends users without an active subscription to the pricing page.
type Subscribed struct{}

func (Subscribed) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()

	subscribed, err := store.HasSubscription(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	if !subscribed {
		return web.Redirect("/pricing")
	}

	return next(r)
}
```

<!-- If the user has no subscription, the middleware answers with a redirect and never calls `next`, so the handler doesn't run. If the lookup fails, `web.Fail(err)` turns the error into an [error response](errors.md), as it does in a handler. Otherwise, `next(r)` passes the request deeper into your application, and the middleware returns the response that comes back. -->
ユーザーがサブスクリプションを契約していない場合、ミドルウェアはリダイレクトで応答し、`next`を呼び出さないため、ハンドラーは実行されません。検索に失敗した場合、`web.Fail(err)`はハンドラー内と同様に、エラーを[error response](errors.md)に変換します。それ以外の場合、`next(r)`がリクエストをアプリケーションのさらに内側の処理に渡し、ミドルウェアはそこから返ってきたレスポンスを返します。

<!-- A middleware reads what it needs from `r`, as a handler does: headers and input, a route parameter with `r.PathValue`, the signed-in user with `r.User`, and your application's [services](services.md) with `services.From(r)`. Keep in mind that `Subscribed` reads the signed-in user, so it must run on routes behind `auth.Authenticate`. To hand a value to the handler (like the account that a subdomain names), put the value in the request's context. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
ミドルウェアはハンドラーと同様に、必要な情報を`r`から読み取ります。ヘッダーや入力のほか、`r.PathValue`でルートパラメーターを、`r.User`でサインインしているユーザーを、`services.From(r)`でアプリケーションの[services](services.md)を取得します。`Subscribed`はサインインしているユーザーを読み取るため、`auth.Authenticate`を通過した後のルートで実行する必要があることに注意してください。ハンドラーに値（サブドメインが示すアカウントなど）を渡すには、その値をリクエストのコンテキストに格納します。方法については、コンテキストガイドの[adding values of your own](context.md#adding-values-of-your-own)のセクションを参照してください。

<!--
> [!NOTE]
> This example only reads the user. Reading body input (for example, with `r.Bind`) reads the request's body, and a global middleware runs before Laravel has read the route's request limits. To learn how to read and transform input safely, check out the requests guide's section on [input in middleware](requests.md#input-in-middleware).
-->
> [!NOTE]
> この例では、ユーザーのみを読み取ります。ボディの入力を読み取ると（たとえば`r.Bind`を使用した場合）、リクエストのボディが読み取られます。また、グローバルミドルウェアは、Laravelがルートのリクエスト制限を読み取る前に実行されます。入力を安全に読み取り、変換する方法については、リクエストガイドの[input in middleware](requests.md#input-in-middleware)のセクションを参照してください。

<!-- Some middleware are short enough that a type of their own would be clutter. You may write such a middleware as a function and convert it with `web.MiddlewareFunc`. For example, this middleware asks search engines not to index a preview page: -->
ミドルウェアの中には、専用の型を用意するとかえって煩雑になるほど短いものもあります。そのようなミドルウェアは関数として記述し、`web.MiddlewareFunc`で変換できます。たとえば、次のミドルウェアは、プレビューページをインデックスに登録しないよう検索エンジンに要求します。

```go
func noIndex(r *web.Request, next web.Next) *web.Response {
	return next(r).WithHeader("X-Robots-Tag", "noindex")
}

route.Get("/preview", preview.Show).Middleware(web.MiddlewareFunc(noIndex))
```

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, like adding a header to every response. Code before `next` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
すべてのレスポンスにヘッダーを追加するなど、ハンドラーの後に処理を行うミドルウェアもあります。`next` より前のコードはハンドラーの前に実行され、その後のコードはレスポンスの準備ができてから実行されます。たとえば、このミドルウェアはリクエストにかかった時間を計測し、レスポンスに `Server-Timing` ヘッダーを追加します。

```go
package metrics

import (
	"fmt"
	"time"

	"go.laravel.com/web"
)

// Timing reports how long the application took in the Server-Timing header.
type Timing struct{}

func (Timing) Handle(r *web.Request, next web.Next) *web.Response {
	start := time.Now()

	res := next(r)
	res.Header.Set("Server-Timing", fmt.Sprintf("app;dur=%d", time.Since(start).Milliseconds()))

	return res
}
```

<!-- `next` always returns a response, even when the handler fails. By then, Laravel has already turned the handler's error into an error page, so your middleware sees a status like `404` or `500` in `res.Status`, and the headers it adds reach error pages too. -->
`next` は、ハンドラーが失敗した場合でも常にレスポンスを返します。その時点で、Laravel はハンドラーのエラーをすでにエラーページに変換しているため、ミドルウェアは `res.Status` で `404` や `500` などのステータスを確認でき、追加したヘッダーはエラーページにも適用されます。

<!-- When a middleware needs to replace a response's body without dropping its status code or headers such as `Retry-After` and `Set-Cookie`, call `WithBody`. It strips stale headers about the old body (such as `Content-Length`, `Content-Type`, and `ETag`) and applies the new body's headers instead: -->
ミドルウェアで、ステータスコードや`Retry-After`、`Set-Cookie`などのヘッダを失わずにレスポンスのボディを置き換える必要がある場合は、`WithBody`を呼び出します。これにより、古いボディに関する不要なヘッダ（`Content-Length`、`Content-Type`、`ETag`など）が削除され、代わりに新しいボディのヘッダが適用されます:

```go
func wrapNotFound(r *web.Request, next web.Next) *web.Response {
	res := next(r)
	if res.Status != http.StatusNotFound {
		return res
	}

	return res.WithBody(web.JSON(map[string]any{"error": "Not found"})).
		WithHeader("Content-Type", "application/problem+json")
}
```

<!-- To inspect or reformat responses produced by Laravel's error handler inside middleware, call `res.Cause()`. To learn more about customizing error responses, check out the [error handling guide](errors.md#formatting-json-error-responses). -->
ミドルウェア内でLaravelのエラーハンドラが生成したレスポンスを検査または再フォーマットするには、`res.Cause()`を呼び出します。エラーレスポンスのカスタマイズについて詳しくは、[error handling guide](errors.md#formatting-json-error-responses)を参照してください。

<!-- To do something after the response has been sent (for example, removing a temporary file), register a function with `r.AfterResponse`. To learn more, check out the context guide's section on [running work after the response](context.md#running-work-after-the-response). -->
レスポンスの送信後に処理を実行するには（一時ファイルの削除など）、`r.AfterResponse`に関数を登録します。詳しくは、コンテキストガイドの[running work after the response](context.md#running-work-after-the-response)のセクションを参照してください。

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, like the `metrics.Timing` middleware above, append it to the global middleware. Use the `Middleware` option in `bootstrap/app.go`, whose function receives Laravel's default middleware: -->
上記の `metrics.Timing` ミドルウェアのように、アプリケーションへのすべての HTTP リクエストでミドルウェアを実行するには、グローバルミドルウェアに追加します。`bootstrap/app.go` の `Middleware` オプションを使用します。このオプションの関数は、Laravel のデフォルトのミドルウェアを受け取ります。

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/metrics"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...

		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Global.Append(metrics.Timing{})
		},
	}
}
```

<!-- `Append` adds the middleware to the end of the global middleware, closest to the handler, and `Prepend` adds it to the beginning. The function's second argument is your application's [configuration](configuration.md), so you may add a middleware only in some environments. For example, this adds the timing header only while debug mode is on: -->
`Append` はグローバルミドルウェアの末尾、つまりハンドラに最も近い位置に追加し、`Prepend` は先頭に追加します。関数の第2引数はアプリケーションの [configuration](configuration.md) なので、特定の環境でだけミドルウェアを追加できます。たとえば、次のコードはデバッグモードが有効な場合だけ計測ヘッダーを追加します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	if cfg.App.Debug {
		m.Global.Append(metrics.Timing{})
	}
},
```

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign a middleware to a single route, chain `Middleware` onto the route's definition in your route file: -->
ほとんどのミドルウェアは、すべてではなく一部のルートに適用します。単一のルートに割り当てるには、ルートファイルのルート定義に `Middleware` を連結します。

```go
import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/profile"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/profile", profile.Show).Middleware(auth.Authenticate{})
}
```

<!-- To assign a middleware to several routes, call `Middleware` on the router. It returns a [route group](routing.md#route-groups) whose routes all run the middleware: -->
複数のルートに割り当てるには、ルーターで `Middleware` を呼び出します。すべてのルートがそのミドルウェアを実行する [route group](routing.md#route-groups) を返します。

```go
account := route.Middleware(auth.Authenticate{})

account.Get("/profile", profile.Show)
account.Get("/invoices", invoices.Index)
```

<!-- To assign several middleware at once, pass them all to `Middleware`. Laravel runs them in the order you list them, so in this example, `auth.Authenticate` makes sure the user is signed in before `auth.RequireVerifiedEmail` checks their email address: -->
複数のミドルウェアを一度に割り当てるには、すべてを `Middleware` に渡します。Laravelは列挙順に実行するため、この例では `auth.Authenticate` がログインを確認してから、`auth.RequireVerifiedEmail` がメールアドレスを確認します。

```go
route.Get("/billing", subscriptions.Edit).Middleware(auth.Authenticate{}, auth.RequireVerifiedEmail{})
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- When several routes share the same set of middleware, such as reports that need a signed-in, verified subscriber, you may bundle the middleware in a function of your own. A group like this needs no registration. Return the list from the function, and pass it to `Middleware`: -->
ログイン済みでメール認証も済んだ購読者向けのレポートなど、複数のルートが同じミドルウェアの組を共有する場合は、独自の関数にまとめられます。このようなグループに登録は不要です。関数からリストを返して `Middleware` に渡します。

```go
func subscribers() []web.Middleware {
	return []web.Middleware{auth.Authenticate{}, auth.RequireVerifiedEmail{}, billing.Subscribed{}}
}

route.Prefix("/reports").Middleware(subscribers()...).Group(func(route *routing.Router) {
	// ...
})
```

<!-- Laravel also has two middleware groups of its own, one for each [route file](routing.md#the-default-route-files). Routes in `routes/web.go` run within the `web` group, and routes in `routes/api.go` run within the `api` group. To add a middleware to either group, append it in the `Middleware` option of `bootstrap/app.go`. Here, every web page gets the timing header, and every API request must carry an API key, which an `apikeys.Required` middleware of your own checks: -->
Laravelには、各 [route file](routing.md#the-default-route-files) に対応する2つのミドルウェアグループもあります。`routes/web.go` のルートは `web` グループ、`routes/api.go` のルートは `api` グループで実行されます。どちらかのグループにミドルウェアを追加するには、`bootstrap/app.go` の `Middleware` オプションで追加します。ここでは、すべてのWebページに計測ヘッダーを付け、すべてのAPIリクエストにAPIキーを要求して、独自の `apikeys.Required` ミドルウェアで確認します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(metrics.Timing{})
	m.API.Append(apikeys.Required{})
},
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, a user whose subscription has lapsed still needs to reach the billing page to renew it. Chain `Without` onto that route: -->
ルートで所属グループの特定のミドルウェアを実行すべきでない場合があります。たとえば、契約が切れたユーザーも更新のために請求ページへアクセスできる必要があります。そのルートに `Without` を連結します。

```go
account := route.Middleware(auth.Authenticate{}, billing.Subscribed{})

account.Get("/invoices", invoices.Index)
account.Get("/billing", subscriptions.Edit).Without(billing.Subscribed{})
```

<!-- `Without` also removes middleware from the `web` and `api` groups. For example, Stripe can't send a CSRF token with its webhook requests, so your webhook routes need to skip the `web` group's [CSRF protection](csrf.md#excluding-uris-from-protection). If several routes need the same exception (like all of your webhooks), call `Without` on the router instead. Every route you register on the router it returns skips the middleware: -->
`Without` は、`web` グループと `api` グループからもミドルウェアを除外します。たとえば、Stripe は Webhook リクエストで CSRF トークンを送信できないため、Webhook ルートでは `web` グループの [CSRF protection](csrf.md#excluding-uris-from-protection) をスキップする必要があります。複数のルートに同じ例外が必要な場合（すべての Webhook など）は、代わりにルーターで `Without` を呼び出します。返されたルーターに登録するすべてのルートで、そのミドルウェアがスキップされます。

```go
import "go.laravel.com/middleware"

hooks := route.Prefix("/webhooks").Without(middleware.ValidateCSRFToken{})

hooks.Post("/stripe", webhooks.Stripe)
hooks.Post("/github", webhooks.GitHub)
```

<!-- `Without` matches middleware by type, so `Without(billing.Plan{})` excludes a [`billing.Plan`](#middleware-with-settings) whatever its `Name` is. To exclude a middleware you wrote as a function, convert the same function again: `Without(web.MiddlewareFunc(noIndex))`. -->
`Without` は型でミドルウェアを照合するため、`Without(billing.Plan{})` は `Name` の値にかかわらず [`billing.Plan`](#middleware-with-settings) を除外します。関数として記述したミドルウェアを除外するには、同じ関数を再度変換します：`Without(web.MiddlewareFunc(noIndex))`。

<!-- `Without` can't exclude a global middleware, because global middleware run before Laravel matches a route. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
グローバルミドルウェアは Laravel がルートを照合する前に実行されるため、`Without` ではグローバルミドルウェアを除外できません。グローバルミドルウェアを変更するには、[replace or remove](#customizing-the-defaults)してください。

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
リクエストがルートに到達すると、そのミドルウェアは次の順序で実行されます。

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `routes/web.go` or `routes/api.go`. [Bare routes](routing.md#the-default-route-files) skip this step.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition, like `route.Get(...).Middleware(auth.Authenticate{})`.
-->
1. すべてのリクエストで実行されるグローバルミドルウェア。
2. ルートが`routes/web.go`と`routes/api.go`のどちらで定義されているかに応じた、`web`または`api`ミドルウェアグループ。[Bare routes](routing.md#the-default-route-files)はこのステップをスキップします。
3. そのルートを含む[route group](routing.md#route-groups)に割り当てたミドルウェア。グループがネストされている場合、外側のグループのミドルウェアが内側のグループのミドルウェアより先に実行されます。
4. `route.Get(...).Middleware(auth.Authenticate{})`のように、ルートの定義に直接付加されたミドルウェア。

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
各ステップ内では、ミドルウェアは追加した順序で実行されます。レスポンスが戻る際には、逆の順序でレスポンスを受け取ります。

<!-- Global middleware run before Laravel matches a route, so they also run for requests that match no route. They also run before the `web` group starts the session, so they can't read the [current route](routing.md#accessing-the-current-route), the session, or the signed-in user. A middleware that needs any of these belongs on your routes, or in the `web` group. Middleware on your routes always run after `StartSession` and `auth.Session`. If you append a middleware to the `web` group, append it after the line in `bootstrap/app.go` that adds `auth.Session`. -->
グローバルミドルウェアはLaravelがルートを照合する前に実行されるため、どのルートにも一致しないリクエストでも実行されます。`web` グループによるセッション開始よりも前なので、[current route](routing.md#accessing-the-current-route)、セッション、ログインユーザーは読み取れません。これらが必要なミドルウェアは、ルートまたは `web` グループに置きます。ルート上のミドルウェアは、常に `StartSession` と `auth.Session` の後に実行されます。`web` グループに追加する場合は、`bootstrap/app.go` で `auth.Session` を追加する行の後に追加します。

<!-- To check the order on your routes, list them with their middleware. Each route's middleware appear under its handler, in the order they run, without the global middleware: -->
ルートの実行順を確認するには、ミドルウェア付きで一覧を表示します。グローバルミドルウェアを除いた各ルートのミドルウェアが、ハンドラの下に実行順で表示されます。

```shell
laravel route:list --middleware
```

<a name="middleware-with-settings"></a>
<!-- ## Middleware with settings -->
## Middleware with settings

<!-- Some middleware need a value from the route that uses them, like the plan a user must have to see a page. Hold these settings in the middleware's fields. For example, this middleware answers with a `403` unless the signed-in user's plan is the one in its `Name` field: -->
ミドルウェアによっては、ページを表示するためにユーザーが加入している必要のあるプランなど、そのミドルウェアを使用するルートからの値が必要です。これらの設定はミドルウェアのフィールドに保持します。たとえば、このミドルウェアは、ログイン中のユーザーのプランが`Name`フィールドの値と一致しない限り、`403`を返します。

```go
package billing

import (
	"net/http"

	"go.laravel.com/web"

	"app/models"
	"app/store"
)

// Plan forbids users whose plan isn't Name.
type Plan struct {
	Name string
}

func (m Plan) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()

	plan, err := store.PlanOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	if plan != m.Name {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}
```

<!-- To use `Plan` on a route, set its `Name` to the plan the route requires, for example `billing.Plan{Name: "team"}`. `Plan` reads the signed-in user, so list it after `auth.Authenticate`. In this example, users on the team plan may see the team's members, but only users on the enterprise plan may see its audit log: -->
ルートで`Plan`を使用するには、その`Name`に、ルートが要求するプラン（たとえば`billing.Plan{Name: "team"}`）を設定します。`Plan`はログイン中のユーザーを読み取るため、`auth.Authenticate`の後に指定してください。この例では、teamプランのユーザーはチームのメンバーを表示できますが、監査ログを表示できるのはenterpriseプランのユーザーだけです。

```go
import "go.laravel.com/auth"

team := route.Middleware(auth.Authenticate{})

team.Get("/team/members", members.Index).Middleware(billing.Plan{Name: "team"})
team.Get("/team/audit-log", auditlog.Index).Middleware(billing.Plan{Name: "enterprise"})
```

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed, and each is a type in the `middleware` package: -->
新しいLaravelアプリケーションには、複数のミドルウェアが登録済みです。フォーム入力の前後の空白を取り除くものや、APIへのクロスオリジンリクエストに応答するものは、すべてのリクエストで実行されます。ほかのものは `web` グループのルートでだけ実行され、セッションの開始、Cookieの暗号化、クロスサイトリクエストフォージェリからのフォームの保護を行います。自分で設定する必要はありませんが、それぞれの役割を知っておくと役立ちます。以下の順に実行され、どれも `middleware` パッケージの型です。

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `SecurityHeaders` | Global | Adds [security headers](#security-headers) to every response. |
| `TrustHosts` | Global | Rejects requests for [hosts your application doesn't serve](#trusting-hosts). |
| `HandleCORS` | Global | Answers [cross-origin requests](routing.md#cors) to your API. |
| `SpoofMethods` | Global | Lets [HTML forms](routing.md#form-method-spoofing) send `PUT`, `PATCH`, and `DELETE` requests. |
| `TrimStrings` | Global | Trims whitespace from string input, except passwords. |
| `ConvertEmptyStrings` | Global | Turns empty string input into `nil`, so a blank field reads as missing. |
| `EncryptCookies` | `web` | Encrypts the [cookies](cookies.md) you set, and decrypts them when they come back. |
| `StartSession` | `web` | Loads the [session](session.md) before the request and saves it after. |
| `ValidateCSRFToken` | `web` | Rejects cross-site requests that change state, as [CSRF protection](csrf.md) explains. |
-->
| ミドルウェア | 実行場所 | 機能 |
| --- | --- | --- |
| 信頼されたプロキシ | 他のすべてのミドルウェアより前 | リクエストが [trusted proxy](#trusting-proxies) を経由していない場合、`X-Forwarded-*` ヘッダーを削除します。 |
| `SecurityHeaders` | グローバル | すべてのレスポンスに [security headers](#security-headers) を追加します。 |
| `TrustHosts` | グローバル | [hosts your application doesn't serve](#trusting-hosts)へのリクエストを拒否します。 |
| `HandleCORS` | グローバル | API への [cross-origin requests](routing.md#cors) に応答します。 |
| `SpoofMethods` | グローバル | [HTML forms](routing.md#form-method-spoofing) が `PUT`、`PATCH`、`DELETE` リクエストを送信できるようにします。 |
| `TrimStrings` | グローバル | パスワードを除き、文字列入力の前後の空白を削除します。 |
| `ConvertEmptyStrings` | グローバル | 空文字列の入力を `nil` に変換し、空欄のフィールドが未入力として扱われるようにします。 |
| `EncryptCookies` | `web` | 設定した[cookies](cookies.md)を暗号化し、返送されてきたときに復号します。 |
| `StartSession` | `web` | リクエストの前に[session](session.md)を読み込み、リクエストの後に保存します。 |
| `ValidateCSRFToken` | `web` | [CSRF protection](csrf.md) で説明されているとおり、状態を変更するクロスサイトリクエストを拒否します。 |

<!-- New applications also append two middleware to the `web` group in `bootstrap/app.go`. [`auth.Session`](authentication.md#the-session-middleware) finds the signed-in user, and [`inertia.Middleware`](inertia.md#the-inertia-middleware) renders your Inertia pages. -->
新しいアプリケーションでは、`bootstrap/app.go`の`web`グループにもミドルウェアを2つ追加します。[`auth.Session`](authentication.md#the-session-middleware)はサインインしているユーザーを特定し、[`inertia.Middleware`](inertia.md#the-inertia-middleware)はInertiaページをレンダリングします。

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a user's bio from being trimmed, or keep empty strings as strings. `m.Replace` swaps in a middleware with other settings, in the original's place, and `m.Remove` takes one out. Both look through the global middleware and the `web` and `api` groups, so you don't need to name the group. If the middleware appears in more than one of them, it's replaced or removed in each: -->
デフォルトのミドルウェアに別の設定が必要な場合や、まったく不要な場合があります。たとえば、Webhook以外すべてにCSRF保護を適用する、ユーザーの自己紹介の空白を残す、空文字列をそのままにする、といった場合です。`m.Replace` は元の位置に別の設定のミドルウェアを入れ、`m.Remove` は取り除きます。どちらもグローバルミドルウェアと `web`、`api` グループを調べるため、グループ名の指定は不要です。複数の場所に存在する場合は、それぞれで置換または削除します。

```go
import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"webhooks/*"}})
	m.Replace(middleware.TrimStrings{Except: []string{"profile.bio"}})

	m.Remove(middleware.ConvertEmptyStrings{})
},
```

<!-- `TrimStrings` and `ConvertEmptyStrings` take the fields to leave alone in `Except`. Name a nested field with dots, so `profile.bio` is the `bio` field inside `profile`. -->
`TrimStrings` と `ConvertEmptyStrings` は、変更しないフィールドを `Except` で受け取ります。ネストしたフィールドはドットで指定するため、`profile.bio` は `profile` 内の `bio` フィールドです。

<!-- Your `Middleware` function runs after every [package](packages.md#middleware) adds its middleware, so you may use `m.Replace` and `m.Remove` on a package's middleware too. -->
`Middleware` 関数は、すべての [package](packages.md#middleware) がミドルウェアを追加した後で実行されるため、パッケージのミドルウェアにも `m.Replace` と `m.Remove` を使えます。

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the visitor's IP address, and whether they used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `r.IP()` returns your load balancer's address, and the URLs your application generates start with `http://`. -->
TLSを終端するロードバランサーの背後でアプリケーションを動かすと、ロードバランサーは訪問者のIPアドレスやHTTPSの使用有無など、元のリクエストの情報を `X-Forwarded-*` ヘッダーに記述します。どのクライアントもこれらのヘッダーを送れるため、Laravelは信頼するプロキシを経由した場合以外は無視します。信頼するプロキシがなければ、`r.IP()` はロードバランサーのアドレスを返し、生成するURLは `http://` で始まります。

<!-- List your load balancer's IP addresses or networks in the `Middleware` option of `bootstrap/app.go`: -->
`bootstrap/app.go` の `Middleware` オプションに、ロードバランサーのIPアドレスまたはネットワークを列挙します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
},
```

<!-- If you don't know your load balancer's address (for example, behind a cloud load balancer whose address changes), you may trust whichever proxy calls your application with `"*"`. The visitor's IP address is then the last one in `X-Forwarded-For` that isn't that proxy's own. Laravel ignores the addresses before it, since the visitor may have sent them. -->
ロードバランサーのアドレスがわからない場合（たとえば、アドレスが変わるクラウドロードバランサーの背後にある場合）、`"*"` を指定すると、アプリケーションを呼び出す任意のプロキシを信頼できます。この場合、訪問者の IP アドレスは、`X-Forwarded-For` 内でそのプロキシ自身のアドレスではない最後のアドレスになります。それより前のアドレスは訪問者が送信した可能性があるため、Laravel は無視します。

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts the proxy that calls your application there, as `"*"` does. -->
[Laravel Cloud](https://laravel.com/cloud) では、何も設定する必要はありません。プロキシを自分で列挙しない限り、Laravel は `"*"` と同様に、そこでアプリケーションを呼び出すプロキシを信頼します。

<!-- By default, Laravel believes every `X-Forwarded-*` header that a trusted proxy sends, including `X-Forwarded-Host`, which replaces the request's host. Some proxies set `X-Forwarded-For` themselves but pass `X-Forwarded-Host` along exactly as the visitor sent it, so a visitor could choose the host in the URLs your application generates. If your proxy does this, list the headers it sets in `m.TrustedHeaders`: -->
デフォルトでは、Laravelは信頼済みプロキシが送信するすべての`X-Forwarded-*`ヘッダを信頼します。これには、リクエストのホストを置き換える`X-Forwarded-Host`も含まれます。一部のプロキシは`X-Forwarded-For`を自分で設定する一方、`X-Forwarded-Host`は訪問者が送信したまま転送するため、訪問者がアプリケーションの生成するURLのホストを選べてしまいます。プロキシがこのように動作する場合は、プロキシが設定するヘッダを`m.TrustedHeaders`に列挙してください。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.TrustedProxies = []string{"10.0.0.0/8"}
	m.TrustedHeaders = []string{"X-Forwarded-For", "X-Forwarded-Proto"}
},
```

<!-- Laravel removes the forwarded headers you leave out from every request. In this example, `r.IP()` still returns the visitor's address, while `r.Host` stays the host your proxy sent in the `Host` header. -->
Laravelは、列挙されていない転送ヘッダをすべてのリクエストから削除します。この例では、`r.IP()`は引き続き訪問者のアドレスを返し、`r.Host`はプロキシが`Host`ヘッダで送信したホストのままになります。

<!--
> [!WARNING]
> If requests pass through more than one proxy, such as a CDN in front of your load balancer, `"*"` reports the CDN's address. List the networks of every proxy instead, so Laravel skips them all and finds the visitor.
-->
> [!WARNING]
> ロードバランサーの前段に CDN がある場合など、リクエストが複数のプロキシを経由すると、`"*"` は CDN のアドレスを返します。代わりにすべてのプロキシのネットワークを列挙してください。そうすることで、Laravel はそれらをすべてスキップして訪問者を特定します。

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs (like password reset links) from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, Laravel doesn't check hosts, so you may develop on any address. -->
Laravel はリクエストのホストから絶対 URL（パスワードリセットリンクなど）を構築するため、偽装された `Host` ヘッダーによって、それらのリンクが別のサイトを指す可能性があります。本番環境では、Laravel は `APP_URL` に指定されたホストとそのサブドメインへのリクエストにのみ応答し、他のホストへのリクエストには `400 Bad Request` を返します。`local` 環境と `testing` 環境では、Laravel はホストをチェックしないため、任意のアドレスで開発できます。

<!-- If your application also serves other hosts, replace `TrustHosts` with one that lists them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
アプリケーションが他のホストにも対応する場合は、`TrustHosts` を、それらを列挙したものに置き換えてください。このリストはデフォルトのリストを置き換えるため、`APP_URL` のホストも含めてください。`*.example.com` は `example.com` のすべてのサブドメインを意味しますが、`example.com` 自体は含みません:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.TrustHosts{
		Hosts: []string{"example.com", "*.example.com", "example.org"},
	})
},
```

<a name="security-headers"></a>
<!-- ### Security headers -->
### Security headers

<!-- Laravel adds two security headers to every response, including error pages and the files in your `public` directory, to protect your visitors against clickjacking and content sniffing: -->
Laravelは、クリックジャッキングやコンテンツスニッフィングから訪問者を保護するため、エラーページと `public` ディレクトリのファイルを含むすべてのレスポンスに2つのセキュリティヘッダーを追加します。

<!--
| Header | What it does |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | Stops other sites from showing your pages in an `<iframe>`, while your own pages still may. |
| `X-Content-Type-Options: nosniff` | Tells browsers to use the `Content-Type` you send instead of guessing a response's type from its content. |
-->
| ヘッダー | 機能 |
| --- | --- |
| `X-Frame-Options: SAMEORIGIN` | 他のサイトがあなたのページを `<iframe>` 内に表示するのを防ぎますが、あなた自身のページでは引き続き表示できます。 |
| `X-Content-Type-Options: nosniff` | レスポンスの内容からその種類を推測する代わりに、送信された `Content-Type` を使用するようブラウザーに指示します。 |

<!-- If a response already sets either header, Laravel keeps your value. If your load balancer or CDN already adds these headers, you may remove the middleware with `m.Remove(middleware.SecurityHeaders{})`. -->
レスポンスですでにいずれかのヘッダーが設定されている場合、Laravel はその値を保持します。ロードバランサーや CDN がすでにこれらのヘッダーを追加している場合は、`m.Remove(middleware.SecurityHeaders{})` でミドルウェアを削除できます。

<!-- Sometimes one page needs to appear on other sites, like a widget that your customers embed. `SecurityHeaders` is global middleware, so a route can't skip it with `Without`. Instead, move `SecurityHeaders` into the `web` group in `bootstrap/app.go`, and into the `api` group too if you'd like your API's responses to keep the headers: -->
顧客が埋め込むウィジェットのように、ページを他のサイトに表示する必要がある場合もあります。`SecurityHeaders` はグローバルミドルウェアなので、ルートで `Without` を使ってスキップすることはできません。代わりに、`SecurityHeaders` を `bootstrap/app.go` 内の `web` グループに移動し、API のレスポンスでもヘッダーを保持したい場合は `api` グループにも追加してください。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Remove(middleware.SecurityHeaders{})

	m.Web.Prepend(middleware.SecurityHeaders{})
	m.API.Prepend(middleware.SecurityHeaders{})
},
```

<!-- Then exclude `SecurityHeaders` from the widget's route in `routes/web.go`: -->
その後、`routes/web.go` のウィジェットのルートから `SecurityHeaders` を除外します。

```go
route.Get("/widget", widget.Show).Without(middleware.SecurityHeaders{})
```

<!-- Keep in mind that once `SecurityHeaders` runs in the `web` and `api` groups, the files in `public` and the `404` pages for paths that match no route no longer carry these headers. -->
`SecurityHeaders` を `web` と `api` グループで実行すると、`public` のファイルと、どのルートにも一致しないパスの `404` ページには、これらのヘッダーが付かなくなる点に注意してください。

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
メールを送る問い合わせフォームや負荷の大きい処理をするAPIエンドポイントなど、悪用されやすいルートがあります。保護するには、ルートに `Throttle` ミドルウェアを追加してクライアントごとのリクエスト数を制限できます。上限を超えると、十分な時間が経過するまでLaravelは `429 Too Many Requests` で応答します。たとえば、このルートは各クライアントから1分間に最大60件のメッセージを受け付けます。

```go
import "go.laravel.com/middleware"

route.Post("/messages", messages.Store).Middleware(middleware.ThrottlePerMinute(60))
```

<!-- To learn more, including how to limit each user separately and how to set several limits on one route, check out the [rate limiting documentation](rate-limiting.md). -->
ユーザーごとの制限や、1つのルートに複数の制限を設定する方法などについては、[rate limiting documentation](rate-limiting.md) を参照してください。

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some responses look the same to every visitor, such as the list of plans your pricing page shows. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. `CacheHeaders` sets the `Cache-Control` header on successful responses to `GET` and `HEAD` requests, so error pages are never cached. For example, this route in `routes/api.go` lets any cache keep the plans for an hour: -->
料金ページのプラン一覧など、すべての訪問者に同じ内容を返すレスポンスがあります。ブラウザやCDNがルートのレスポンスをキャッシュできるようにするには、ルートまたはグループに `CacheHeaders` を追加します。`CacheHeaders` は `GET` と `HEAD` リクエストの成功レスポンスに `Cache-Control` ヘッダーを設定するため、エラーページはキャッシュしません。たとえば、`routes/api.go` のこのルートは、どのキャッシュにもプランを1時間保持することを許可します。

```go
import (
	"time"

	"go.laravel.com/middleware"
)

route.Get("/plans", plans.Index).Middleware(middleware.CacheHeaders{
	Public: true,
	MaxAge: time.Hour,
	ETag:   true,
})
```

<!-- `Public` lets shared caches like a CDN store the response, and `Private` lets only the visitor's browser store it. `MaxAge` is how long the response stays fresh. The other fields (`NoStore`, `SharedMaxAge`, and others) set the rest of the `Cache-Control` directives. -->
`Public` は CDN などの共有キャッシュがレスポンスを保存できるようにし、`Private` は訪問者のブラウザーだけが保存できるようにします。`MaxAge` はレスポンスが新鮮な状態を保つ期間です。その他のフィールド（`NoStore`、`SharedMaxAge` など）は、残りの `Cache-Control` ディレクティブを設定します。

<!-- With `ETag`, a browser that already has the current version of a response gets an empty `304 Not Modified` instead of the body. Your handler still runs, so an ETag saves bandwidth, but not the work of building the response. -->
`ETag` を使うと、レスポンスの現在のバージョンをすでに持っているブラウザーは、本文の代わりに空の `304 Not Modified` を受け取ります。ハンドラーは引き続き実行されるため、ETag は帯域幅を節約しますが、レスポンスを構築する処理は省けません。

<!--
> [!WARNING]
> The `web` group sets cookies (like the session cookie) on its responses, and shared caches shouldn't keep a response that sets cookies. Use `Public` only on routes outside the `web` group, such as your API's, and never on a response that shows anything about the signed-in user.
-->
> [!WARNING]
> `web` グループはレスポンスに Cookie（セッション Cookie など）を設定しますが、共有キャッシュは Cookie を設定するレスポンスを保持すべきではありません。`Public` は API のルートなど、`web` グループの外にあるルートでのみ使用し、サインインしているユーザーに関する情報を少しでも表示するレスポンスでは決して使用しないでください。

<a name="standard-middleware"></a>
<!-- ## Standard middleware -->
## Standard middleware

<!-- Much of Go's middleware is written for `net/http`, as a function that takes an `http.Handler` and returns another one. To use one of these functions as a Laravel middleware, wrap it with `web.WrapMiddleware`. You may then use the wrapped middleware anywhere this page uses a middleware. For example, this uses the `unrolled/secure` package to add `Referrer-Policy` and `Permissions-Policy` headers to every response: -->
Goの多くのミドルウェアは、`http.Handler` を受け取り別のハンドラを返す、`net/http` 向けの関数として書かれています。Laravelのミドルウェアとして使うには、`web.WrapMiddleware` で包みます。包んだミドルウェアは、このページでミドルウェアを使うどの場所でも使用できます。たとえば、次のコードは `unrolled/secure` パッケージで、すべてのレスポンスに `Referrer-Policy` と `Permissions-Policy` ヘッダーを追加します。

```go
import (
	"github.com/unrolled/secure"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/web"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	headers := secure.New(secure.Options{
		ReferrerPolicy:    "strict-origin-when-cross-origin",
		PermissionsPolicy: "camera=(), microphone=(), geolocation=()",
	})

	m.Global.Append(web.WrapMiddleware(headers.Handler))
},
```

<!-- Laravel tells wrapped middleware apart by the function you wrapped. To [exclude](#excluding-middleware) or [remove](#customizing-the-defaults) a wrapped middleware, wrap the same function again: `Without(web.WrapMiddleware(headers.Handler))`. -->
Laravel は、ラップした関数によってラップ済みのミドルウェアを区別します。ラップ済みのミドルウェアを [exclude](#excluding-middleware) または [remove](#customizing-the-defaults) するには、同じ関数をもう一度ラップしてください：`Without(web.WrapMiddleware(headers.Handler))`。

<!--
> [!NOTE]
> A wrapped middleware can change the body of a response that your handler builds in memory, and it can change the headers of a file or streamed response.
-->
> [!NOTE]
> ラップ済みのミドルウェアは、ハンドラーがメモリ内で構築するレスポンスの本文を変更でき、ファイルやストリーミングレスポンスのヘッダーも変更できます。

<!-- If you'd like to serve a standard `http.Handler` from a route instead, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
ルートから標準の `http.Handler` を提供したい場合は、ハンドラガイドの [standard handlers](handlers.md#standard-handlers) を参照してください。
