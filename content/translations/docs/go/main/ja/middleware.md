<!-- # Middleware -->
# Middleware

<!--
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware with settings](#middleware-with-settings)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
- [Laravel's default middleware](#laravels-default-middleware)
    - [Customizing the defaults](#customizing-the-defaults)
    - [Trusting proxies](#trusting-proxies)
    - [Trusting hosts](#trusting-hosts)
    - [Security headers](#security-headers)
- [Rate limiting](#rate-limiting)
- [Cache headers](#cache-headers)
- [Standard middleware](#standard-middleware)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Defining middleware](#defining-middleware)
    - [Middleware with settings](#middleware-with-settings)
    - [Middleware and responses](#middleware-and-responses)
- [Registering middleware](#registering-middleware)
    - [Global middleware](#global-middleware)
    - [Assigning middleware to routes](#assigning-middleware-to-routes)
    - [Middleware groups](#middleware-groups)
    - [Excluding middleware](#excluding-middleware)
    - [Ordering](#ordering)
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
ミドルウェアを使うと、アプリケーションに届くHTTPリクエストを検査し、フィルタリングできます。たとえば、Laravelには、ユーザーがログインしているかどうかを確認するミドルウェアが含まれています。ログインしていない場合、ミドルウェアはユーザーをアプリケーションのログインページにリダイレクトします。ログインしている場合は、リクエストをハンドラーに進めます。

<!-- You may write middleware of your own for all kinds of tasks besides authentication. For example, one middleware might check that the user has a paid subscription, and another might add a header to every response. Laravel includes several middleware of its own, such as the ones that start the session and protect your forms from cross-site request forgery. Each request's body size and running time also have limits, which you set on the route rather than with middleware. To learn more, check out the routing guide's sections on [request limits](routing.md#request-limits) and [timeouts](routing.md#timeouts). -->
認証以外にも、さまざまな処理のために独自のミドルウェアを作成できます。たとえば、あるミドルウェアではユーザーが有料サブスクリプションを契約しているかどうかを確認し、別のミドルウェアではすべてのレスポンスにヘッダーを追加するといった使い方ができます。Laravelには、セッションを開始するものや、クロスサイトリクエストフォージェリからフォームを保護するものなど、いくつかのミドルウェアが用意されています。各リクエストのボディサイズと実行時間にも制限があり、これらはミドルウェアではなくルートで設定します。詳しくは、ルーティングガイドの[request limits](routing.md#request-limits)と[timeouts](routing.md#timeouts)のセクションを参照してください。

<a name="defining-middleware"></a>
<!-- ## Defining middleware -->
## Defining middleware

<!-- A middleware is a type with a `Handle` method. `Handle` receives the request and `next`, a function that passes the request on to the rest of your application, and it returns the response. Put each middleware in the package of the feature it belongs to, such as `billing`, so a route reads `billing.Subscribed{}`. For example, this middleware sends users without a subscription to the pricing page: -->
ミドルウェアは、`Handle`メソッドを持つ型です。`Handle`は、リクエストと、リクエストをアプリケーションの後続処理に渡す関数である`next`を受け取り、レスポンスを返します。各ミドルウェアは、`billing`など、そのミドルウェアが属する機能のパッケージに配置し、ルートで`billing.Subscribed{}`と記述できるようにします。たとえば、次のミドルウェアは、サブスクリプションを契約していないユーザーを料金ページに誘導します。

```go
package billing

import (
	"github.com/laravel/go-framework/web"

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
ユーザーがサブスクリプションを契約していない場合、ミドルウェアはリダイレクトで応答し、`next`を呼び出さないため、ハンドラーは実行されません。検索に失敗した場合、`web.Fail(err)`はハンドラー内と同様にエラーを[error response](errors.md)に変換します。それ以外の場合、`next(r)`がリクエストをアプリケーションのさらに奥の処理に渡し、ミドルウェアは返ってきたレスポンスを返します。

<!-- `Subscribed` reads the signed-in user, so it must run on routes behind `auth.Authenticate`. To hand a value to the handler, such as the account that a subdomain names, put the value in the request's context. To learn how, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
`Subscribed`はログイン中のユーザーを読み取るため、`auth.Authenticate`を通過するルートで実行する必要があります。サブドメインが示すアカウントなどの値をハンドラーに渡すには、その値をリクエストのコンテキストに格納します。方法については、コンテキストガイドの[adding values of your own](context.md#adding-values-of-your-own)のセクションを参照してください。

<!-- Some middleware are short enough that a type of their own would be clutter. You may write such a middleware as a function and convert it with `web.MiddlewareFunc`. For example, this middleware asks search engines not to index a preview page: -->
ミドルウェアによっては、専用の型を用意すると冗長になるほど短いものもあります。そのようなミドルウェアは関数として記述し、`web.MiddlewareFunc`で変換できます。たとえば、次のミドルウェアは、プレビューページをインデックスに登録しないよう検索エンジンに要求します。

```go
func noIndex(r *web.Request, next web.Next) *web.Response {
	return next(r).WithHeader("X-Robots-Tag", "noindex")
}

route.Middleware(web.MiddlewareFunc(noIndex)).Get("/preview", preview.Show)
```

<a name="middleware-with-settings"></a>
<!-- ### Middleware with settings -->
### Middleware with settings

<!-- Some middleware need a value from the route that uses them, such as the plan a user must have to see a page. Hold these settings in the middleware's fields. For example, this middleware answers with a `403` unless the signed-in user's plan is the one in its `Name` field: -->
ミドルウェアによっては、ページを閲覧するためにユーザーが契約している必要のあるプランなど、使用するルートから値を受け取る必要があります。これらの設定はミドルウェアのフィールドに保持します。たとえば、次のミドルウェアは、ログイン中のユーザーのプランが`Name`フィールドのプランと一致しない限り、`403`で応答します。

```go
package billing

import (
	"net/http"

	"github.com/laravel/go-framework/web"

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

<!-- The route sets the fields where it uses the middleware. In this example, only users on the team plan may see the team's members. `Plan` reads the signed-in user, so it comes after `auth.Authenticate`: -->
ルートでは、ミドルウェアを使用する箇所でフィールドを設定します。この例では、teamプランのユーザーだけがチームのメンバーを閲覧できます。`Plan`はログイン中のユーザーを読み取るため、`auth.Authenticate`の後に配置します:

```go
import "github.com/laravel/go-framework/auth"

route.Middleware(auth.Authenticate{}, billing.Plan{Name: "team"}).Get("/team/members", members.Index)
```

<a name="middleware-and-responses"></a>
<!-- ### Middleware and responses -->
### Middleware and responses

<!-- Some middleware do their work after the handler, such as adding a header to every response. Code before `next` runs before your handler, and code after it runs once the response is ready. For example, this middleware measures how long the request took, and adds a `Server-Timing` header to the response: -->
すべてのレスポンスにヘッダーを追加するなど、ハンドラーの実行後に処理を行うミドルウェアもあります。`next`より前のコードはハンドラーの実行前に実行され、その後のコードはレスポンスの準備ができてから実行されます。たとえば、このミドルウェアはリクエストにかかった時間を計測し、レスポンスに`Server-Timing`ヘッダーを追加します:

```go
package metrics

import (
	"fmt"
	"time"

	"github.com/laravel/go-framework/web"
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

<!-- `next` always returns a response, even when the handler fails. By then, Laravel has already turned the handler's error into an error page, so your middleware sees a status such as `404` or `500` in `res.Status`, and the headers it adds reach error pages too. -->
`next`は、ハンドラーが失敗した場合でも必ずレスポンスを返します。その時点で、Laravelはすでにハンドラーのエラーをエラーページに変換しているため、ミドルウェアは`res.Status`で`404`や`500`などのステータスを確認でき、ミドルウェアが追加するヘッダーはエラーページにも適用されます。

<!-- To do something after the response has been sent, such as removing a temporary file, register a function with `r.OnFinish`. To learn more, check out the context guide's section on [running work after the response](context.md#running-work-after-the-response). -->
一時ファイルの削除など、レスポンスの送信後に何らかの処理を行うには、`r.OnFinish`で関数を登録します。詳しくは、コンテキストガイドの[running work after the response](context.md#running-work-after-the-response)のセクションを参照してください。

<a name="registering-middleware"></a>
<!-- ## Registering middleware -->
## Registering middleware

<a name="global-middleware"></a>
<!-- ### Global middleware -->
### Global middleware

<!-- To run a middleware on every HTTP request to your application, such as a middleware that adds security headers, append it to the global middleware. Use the `Middleware` option in `bootstrap/app.go`, whose function receives Laravel's default middleware: -->
セキュリティヘッダーを追加するミドルウェアなどを、アプリケーションへのすべてのHTTPリクエストで実行するには、グローバルミドルウェアの末尾に追加します。`bootstrap/app.go`の`Middleware`オプションを使用します。このオプションの関数はLaravelのデフォルトのミドルウェアを受け取ります:

```go
package bootstrap

import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"

	"app/security"
)

func Options() laravel.Options {
	return laravel.Options{
		// ...

		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Global.Append(security.Headers{})
		},
	}
}
```

<!-- `Append` adds the middleware to the end of the global middleware, closest to the handler, and `Prepend` adds it to the beginning. The function's second argument is your application's [configuration](configuration.md), so you may add a middleware only in some environments. -->
`Append`はグローバルミドルウェアの末尾、つまりハンドラーに最も近い位置にミドルウェアを追加し、`Prepend`は先頭に追加します。関数の第2引数はアプリケーションの[configuration](configuration.md)なので、特定の環境でのみミドルウェアを追加することもできます。

<!-- Global middleware run before Laravel chooses a route, so they also run for requests that match no route. That's what you want for a security header. It also means global middleware can't read the [current route](routing.md#accessing-the-current-route) or the session. A middleware that needs either one belongs on your routes or in the `web` group. -->
グローバルミドルウェアはLaravelがルートを選択する前に実行されるため、どのルートにも一致しないリクエストでも実行されます。これはセキュリティヘッダーに求められる動作です。また、グローバルミドルウェアでは[current route](routing.md#accessing-the-current-route)やセッションを読み取れないことも意味します。どちらかを必要とするミドルウェアは、ルートまたは`web`グループに配置します。

<a name="assigning-middleware-to-routes"></a>
<!-- ### Assigning middleware to routes -->
### Assigning middleware to routes

<!-- Most middleware belong on some routes rather than all of them. To assign a middleware to a single route, chain `Middleware` onto the route's definition in your route file: -->
ほとんどのミドルウェアは、すべてのルートではなく一部のルートに配置します。単一のルートにミドルウェアを割り当てるには、ルートファイル内のルート定義に`Middleware`をチェーンします:

```go
import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/profile"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/profile", profile.Show).Middleware(auth.Authenticate{})
}
```

<!-- To assign a middleware to several routes, call `Middleware` on the router. It returns a [route group](routing.md#route-groups) whose routes all run the middleware: -->
複数のルートにミドルウェアを割り当てるには、ルーターで `Middleware` を呼び出します。返される [route group](routing.md#route-groups) のすべてのルートで、そのミドルウェアが実行されます。

```go
account := route.Middleware(auth.Authenticate{})

account.Get("/profile", profile.Show)
account.Get("/invoices", invoices.Index)
```

<a name="middleware-groups"></a>
<!-- ### Middleware groups -->
### Middleware groups

<!-- Laravel has two middleware groups of its own, one for each [route file](routing.md#the-default-route-files). Routes in `routes/web.go` run within the `web` group, and routes in `routes/api.go` run within the `api` group. To add a middleware to either group, append it in the `Middleware` option of `bootstrap/app.go`. Here, every web page reads the visitor's language from the session, and every API request must carry an API key: -->
Laravel には独自のミドルウェアグループが 2 つあり、各 [route file](routing.md#the-default-route-files) に 1 つずつ対応しています。`routes/web.go` のルートは `web` グループ内で実行され、`routes/api.go` のルートは `api` グループ内で実行されます。いずれかのグループにミドルウェアを追加するには、`bootstrap/app.go` の `Middleware` オプションで追加します。ここでは、すべての Web ページで訪問者の言語をセッションから読み取り、すべての API リクエストに API キーを含める必要があります。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Web.Append(locale.FromSession{})
	m.API.Append(apikeys.Required{})
},
```

<!-- When several routes share the same set of middleware, such as reports that need a signed-in, verified subscriber, you may bundle the middleware in a function of your own. A group like this needs no registration. Return the list from the function, and pass it to `Middleware`: -->
ログイン済みで認証済みの購読者を必要とするレポートなど、複数のルートが同じミドルウェアの組み合わせを共有する場合は、独自の関数にミドルウェアをまとめることができます。このようなグループは登録する必要がありません。関数からリストを返し、それを `Middleware` に渡します。

```go
func subscribers() []web.Middleware {
	return []web.Middleware{auth.Authenticate{}, auth.EnsureEmailIsVerified{}, billing.Subscribed{}}
}

route.Prefix("/reports").Middleware(subscribers()...).Group(func(route *routing.Router) {
	// ...
})
```

<a name="excluding-middleware"></a>
<!-- ### Excluding middleware -->
### Excluding middleware

<!-- Sometimes a route shouldn't run one of its group's middleware. For example, a user whose subscription has lapsed still needs to reach the billing page to renew it. Chain `Without` onto that route: -->
ルートで、そのルートが属するグループのミドルウェアの一部を実行すべきでない場合があります。たとえば、サブスクリプションの有効期限が切れたユーザーも、更新のために請求ページにアクセスできる必要があります。そのルートに `Without` をチェーンします。

```go
account := route.Middleware(auth.Authenticate{}, billing.Subscribed{})

account.Get("/invoices", invoices.Index)
account.Get("/billing", subscriptions.Edit).Without(billing.Subscribed{})
```

<!-- If several routes need the same exception, call `Without` on the router instead, and every route you register on the router it returns skips the middleware. `Without` also removes middleware from the `web` and `api` groups. For example, `route.Without(middleware.ValidateCSRFToken{})` gives you routes without [CSRF protection](csrf.md#excluding-uris-from-protection). -->
複数のルートに同じ例外が必要な場合は、代わりにルーターで `Without` を呼び出します。返されたルーターに登録するすべてのルートで、そのミドルウェアがスキップされます。`Without` は、`web` グループと `api` グループからもミドルウェアを削除します。たとえば、`route.Without(middleware.ValidateCSRFToken{})` により、[CSRF protection](csrf.md#excluding-uris-from-protection) のないルートを作成できます。

<!-- `Without` matches middleware by type, so `Without(billing.Plan{})` excludes a `billing.Plan` whatever its `Name` is. -->
`Without` は型でミドルウェアを照合するため、`Without(billing.Plan{})` は `Name` が何であっても `billing.Plan` を除外します。

<!-- `Without` can't exclude a global middleware, because global middleware run before Laravel matches a route. To change a global middleware, [replace or remove](#customizing-the-defaults) it. -->
グローバルミドルウェアは Laravel がルートを照合する前に実行されるため、`Without` では除外できません。グローバルミドルウェアを変更するには、それを [replace or remove](#customizing-the-defaults) してください。

<a name="ordering"></a>
<!-- ### Ordering -->
### Ordering

<!-- When a request reaches a route, its middleware run in this order: -->
リクエストがルートに到達すると、そのミドルウェアは次の順序で実行されます。

<!--
1. The global middleware, which run on every request.
2. The `web` or `api` middleware group, depending on whether the route is defined in `routes/web.go` or `routes/api.go`.
3. Any middleware you assigned to a [route group](routing.md#route-groups) that contains the route. When groups are nested, the outer group's middleware run before the inner group's.
4. Any middleware attached directly to the route's definition, such as `route.Get(...).Middleware(auth.Authenticate{})`.
-->
1. すべてのリクエストで実行されるグローバルミドルウェア。
2. ルートが `routes/web.go` と `routes/api.go` のどちらで定義されているかに応じて、`web` または `api` ミドルウェアグループ。
3. そのルートを含む [route group](routing.md#route-groups) に割り当てたミドルウェア。グループがネストされている場合、外側のグループのミドルウェアが内側のグループのミドルウェアより先に実行されます。
4. `route.Get(...).Middleware(auth.Authenticate{})` など、ルートの定義に直接設定されたミドルウェア。

<!-- Within each step, middleware run in the order you added them. On the way out, they see the response in the reverse order. -->
各ステップ内では、ミドルウェアは追加した順序で実行されます。レスポンスが返される際には、逆の順序でレスポンスを受け取ります。

<!-- A middleware that reads the session or the signed-in user must run after `StartSession` and `auth.Session`. Middleware on your routes always do. If you append a middleware to the `web` group, append it after the lines in `bootstrap/app.go` that add `auth.Session`. -->
セッションやサインイン中のユーザーを読み取るミドルウェアは、`StartSession` と `auth.Session` の後に実行する必要があります。ルートに設定したミドルウェアは、常にその後に実行されます。`web` グループにミドルウェアを追加する場合は、`bootstrap/app.go` 内の `auth.Session` を追加する行の後に追加してください。

<!-- To check the order on your routes, list them with their middleware. Each route's middleware appear under its handler, in the order they run, without the global middleware: -->
ルートでの実行順序を確認するには、ミドルウェアとともにルートを一覧表示します。各ルートのミドルウェアは、そのハンドラーの下に実行順で表示されます。グローバルミドルウェアは含まれません。

```shell
go run . route:list --middleware
```

<a name="laravels-default-middleware"></a>
<!-- ## Laravel's default middleware -->
## Laravel's default middleware

<!-- A new Laravel application comes with several middleware already registered. Some run on every request, such as the ones that trim whitespace from form input and answer cross-origin requests to your API. Others run only for routes in the `web` group, where they start the session, encrypt your cookies, and protect your forms from cross-site request forgery. You don't need to set any of them up yourself, but it helps to know what each one does. They run in the order listed, and each is a type in the `middleware` package: -->
新しい Laravel アプリケーションには、いくつかのミドルウェアがあらかじめ登録されています。フォーム入力の前後の空白を削除するものや、API へのクロスオリジンリクエストに応答するものなど、すべてのリクエストで実行されるミドルウェアもあります。一方、`web` グループ内のルートでのみ実行され、セッションを開始し、Cookie を暗号化し、フォームをクロスサイトリクエストフォージェリから保護するミドルウェアもあります。いずれも自分で設定する必要はありませんが、それぞれの役割を知っておくと役立ちます。これらは記載された順序で実行され、それぞれが `middleware` パッケージ内の型です:

<!--
| Middleware | Where | What it does |
| --- | --- | --- |
| Trusted proxies | Before all others | Removes `X-Forwarded-*` headers unless the request came through a [trusted proxy](#trusting-proxies). |
| `SecurityHeaders` | Global | Adds [security headers](#security-headers) to every response. |
| `TrustHosts` | Global | Rejects requests for [hosts your application doesn't serve](#trusting-hosts). |
| `HandleCORS` | Global | Answers [cross-origin requests](routing.md#cors) to your API. |
| `PreventRequestsDuringMaintenance` | Global | Answers with a `503` while your application is [down for maintenance](deployment.md#maintenance-mode). |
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
| `PreventRequestsDuringMaintenance` | グローバル | アプリケーションが[down for maintenance](deployment.md#maintenance-mode)の間、`503`で応答します。 |
| `SpoofMethods` | グローバル | [HTML forms](routing.md#form-method-spoofing) が `PUT`、`PATCH`、`DELETE` リクエストを送信できるようにします。 |
| `TrimStrings` | グローバル | パスワードを除き、文字列入力の前後の空白を取り除きます。 |
| `ConvertEmptyStrings` | グローバル | 空文字列の入力を `nil` に変換し、空欄のフィールドが未入力として扱われるようにします。 |
| `EncryptCookies` | `web` | 設定した[cookies](cookies.md)を暗号化し、戻ってきたときに復号します。 |
| `StartSession` | `web` | リクエストの前に[session](session.md)を読み込み、リクエストの後に保存します。 |
| `ValidateCSRFToken` | `web` | [CSRF protection](csrf.md)で説明されているように、状態を変更するクロスサイトリクエストを拒否します。 |

<!-- The `api` group is empty. New applications also append two middleware to the `web` group in `bootstrap/app.go`. [`auth.Session`](authentication.md#the-session-middleware) finds the signed-in user, and [`inertia.Middleware`](inertia.md#the-inertia-middleware) renders your Inertia pages. -->
`api`グループは空です。新しいアプリケーションでは、`bootstrap/app.go`の`web`グループに2つのミドルウェアも追加されます。[`auth.Session`](authentication.md#the-session-middleware)はログイン中のユーザーを見つけ、[`inertia.Middleware`](inertia.md#the-inertia-middleware)はInertiaページをレンダリングします。

<a name="customizing-the-defaults"></a>
<!-- ### Customizing the defaults -->
### Customizing the defaults

<!-- Sometimes a default middleware needs a different setting, or isn't needed at all. For example, you may want CSRF protection everywhere except your webhooks, keep a user's bio from being trimmed, or keep empty strings as strings. `m.Replace` swaps in a middleware with other settings, in the original's place, and `m.Remove` takes one out. Both look through the global middleware and the `web` and `api` groups, so you don't need to name the group: -->
デフォルトのミドルウェアに別の設定が必要な場合や、ミドルウェア自体が不要な場合があります。たとえば、Webhook以外のすべてでCSRF保護を有効にしたり、ユーザーの自己紹介の前後の空白を削除しないようにしたり、空文字列を文字列のまま保持したりしたい場合です。`m.Replace`は元のミドルウェアを別の設定のミドルウェアに置き換え、`m.Remove`はミドルウェアを削除します。どちらもグローバルミドルウェアと`web`および`api`グループを検索するため、グループ名を指定する必要はありません。

```go
import (
	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.ValidateCSRFToken{Except: []string{"webhooks/*"}})
	m.Replace(middleware.TrimStrings{Except: []string{"profile.bio"}})

	m.Remove(middleware.ConvertEmptyStrings{})
},
```

<!-- `TrimStrings` and `ConvertEmptyStrings` take the fields to leave alone in `Except`. Name a nested field with dots, so `profile.bio` is the `bio` field inside `profile`. -->
`TrimStrings`と`ConvertEmptyStrings`では、変更せずに残すフィールドを`Except`に指定します。ネストされたフィールドはドットで区切って指定するため、`profile.bio`は`profile`内の`bio`フィールドを指します。

<a name="trusting-proxies"></a>
<!-- ### Trusting proxies -->
### Trusting proxies

<!-- When your application runs behind a load balancer that terminates TLS, the load balancer describes the original request in `X-Forwarded-*` headers: the visitor's IP address, and whether they used HTTPS. Any client can send those headers, so Laravel ignores them unless the request came through a proxy you trust. Without a trusted proxy, `r.IP()` returns your load balancer's address, and the URLs your application generates start with `http://`. -->
アプリケーションがTLSを終端するロードバランサーの背後で動作する場合、ロードバランサーは`X-Forwarded-*`ヘッダーで元のリクエストの情報を伝えます。これには訪問者のIPアドレスと、HTTPSを使用したかどうかが含まれます。これらのヘッダーはどのクライアントでも送信できるため、Laravelは信頼するプロキシを経由したリクエストでない限り、それらを無視します。信頼するプロキシがない場合、`r.IP()`はロードバランサーのアドレスを返し、アプリケーションが生成するURLは`http://`で始まります。

<!-- List your load balancer's IP addresses or networks in the `Middleware` option of `bootstrap/app.go`: -->
`bootstrap/app.go`の`Middleware`オプションに、ロードバランサーのIPアドレスまたはネットワークを列挙します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Proxies = []string{"10.0.0.0/8"}
},
```

<!-- If you don't know your load balancer's address, such as behind a cloud load balancer whose address changes, you may trust every proxy with `"*"`. The visitor's IP address is then the first one in `X-Forwarded-For`. -->
アドレスが変わるクラウドロードバランサーの背後にある場合など、ロードバランサーのアドレスがわからない場合は、`"*"`ですべてのプロキシを信頼できます。その場合、訪問者のIPアドレスは`X-Forwarded-For`の最初のアドレスになります。

<!-- On [Laravel Cloud](https://laravel.com/cloud), you don't need to configure anything. Unless you list proxies yourself, Laravel trusts every proxy there. -->
[Laravel Cloud](https://laravel.com/cloud)では、何も設定する必要はありません。自分でプロキシを列挙しない限り、Laravelはそこでのすべてのプロキシを信頼します。

<!--
> [!WARNING]
> Trust `"*"` only when your load balancer replaces any `X-Forwarded-For` header the visitor sent. Otherwise, the first address is whatever the visitor claims, and the visitor may choose the address that [rate limits](rate-limiting.md) count.
-->
> [!WARNING]
> `"*"`を信頼するのは、ロードバランサーが訪問者の送信した`X-Forwarded-For`ヘッダーをすべて置き換える場合に限ってください。そうしないと、最初のアドレスは訪問者が申告した任意のアドレスとなり、訪問者が[rate limits](rate-limiting.md)のカウント対象となるアドレスを選べてしまいます。

<a name="trusting-hosts"></a>
<!-- ### Trusting hosts -->
### Trusting hosts

<!-- Laravel builds absolute URLs, such as password reset links, from the request's host, so a forged `Host` header could point those links at another site. In production, Laravel answers only requests for the host in your `APP_URL` and its subdomains, and other hosts get a `400 Bad Request`. In the `local` and `testing` environments, Laravel doesn't check hosts, so you may develop on any address. -->
Laravel は、パスワードリセットリンクなどの絶対 URL をリクエストのホストから生成するため、偽造された `Host` ヘッダーによって、それらのリンクが別のサイトを指す可能性があります。本番環境では、Laravel は `APP_URL` のホストとそのサブドメインへのリクエストにのみ応答し、それ以外のホストには `400 Bad Request` を返します。`local` 環境と `testing` 環境では、Laravel はホストをチェックしないため、任意のアドレスで開発できます。

<!-- If your application also serves other hosts, replace `TrustHosts` with one that lists them. The list replaces the default, so include your `APP_URL`'s host too. `*.example.com` means every subdomain of `example.com`, but not `example.com` itself: -->
アプリケーションがほかのホストでもサービスを提供する場合は、`TrustHosts` をそれらのホストを列挙したものに置き換えてください。このリストはデフォルトのリストを置き換えるため、`APP_URL` のホストも含めてください。`*.example.com` は `example.com` のすべてのサブドメインを意味しますが、`example.com` 自体は含みません:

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
Laravel は、訪問者をクリックジャッキングとコンテンツスニッフィングから保護するために、エラーページや `public` ディレクトリ内のファイルを含むすべてのレスポンスに、2 つのセキュリティヘッダーを追加します:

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

<!-- Sometimes one page needs to appear on other sites, such as a widget that your customers embed. `SecurityHeaders` is global middleware, so a route can't skip it with `Without`. Instead, move `SecurityHeaders` into the `web` group in `bootstrap/app.go`: -->
顧客が埋め込むウィジェットなど、あるページを他のサイトに表示する必要がある場合があります。`SecurityHeaders` はグローバルミドルウェアなので、ルートで `Without` を使ってスキップすることはできません。代わりに、`SecurityHeaders` を `bootstrap/app.go` の `web` グループに移動します:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Remove(middleware.SecurityHeaders{})
	m.Web.Prepend(middleware.SecurityHeaders{})
},
```

<!-- Then exclude `SecurityHeaders` from the widget's route in `routes/web.go`: -->
次に、`routes/web.go` でウィジェットのルートから `SecurityHeaders` を除外します:

```go
route.Get("/widget", widget.Show).Without(middleware.SecurityHeaders{})
```

<!-- Once `SecurityHeaders` runs in the `web` group, the files in `public` and the `404` pages for paths that match no route no longer carry these headers. -->
`SecurityHeaders` が `web` グループ内で実行されるようになると、`public` 内のファイルと、どのルートにも一致しないパスの `404` ページには、これらのヘッダーが付かなくなります。

<a name="rate-limiting"></a>
<!-- ## Rate limiting -->
## Rate limiting

<!-- Some routes are easy to abuse, such as a contact form that sends you an email or an API endpoint that does expensive work. To protect them, you may limit how many requests each client can make by adding a `Throttle` middleware to the route. Once a client goes over the limit, Laravel responds with a `429 Too Many Requests` until enough time has passed. For example, this route accepts up to 60 messages a minute from each client: -->
メールを送信するお問い合わせフォームや、負荷の高い処理を行う API エンドポイントなど、悪用されやすいルートもあります。これらを保護するには、ルートに `Throttle` ミドルウェアを追加して、各クライアントが送信できるリクエスト数を制限できます。クライアントが制限を超えると、Laravel は十分な時間が経過するまで `429 Too Many Requests` を返します。たとえば、このルートは各クライアントから毎分最大 60 件のメッセージを受け付けます:

```go
import (
	"github.com/laravel/go-framework/middleware"
	"github.com/laravel/go-framework/rate"
)

route.Post("/messages", messages.Store).Middleware(middleware.Throttle{Limit: rate.PerMinute(60)})
```

<!-- To learn more, including how to limit each user separately and how to set several limits on one route, check out the [rate limiting documentation](rate-limiting.md). -->
ユーザーごとに個別に制限する方法や、1 つのルートに複数の制限を設定する方法など、詳しくは [rate limiting documentation](rate-limiting.md) を参照してください。

<a name="cache-headers"></a>
<!-- ## Cache headers -->
## Cache headers

<!-- Some responses look the same to every visitor, such as the list of plans your pricing page shows. Your application doesn't need to build such a response for each request. To let browsers and CDNs cache a route's responses, add `CacheHeaders` to the route or a group. `CacheHeaders` sets the `Cache-Control` header on successful responses to `GET` and `HEAD` requests, so error pages are never cached. For example, this route in `routes/api.go` lets any cache keep the plans for an hour: -->
料金ページに表示するプラン一覧など、どの訪問者にも同じ内容が表示されるレスポンスもあります。アプリケーションは、リクエストのたびにそのようなレスポンスを生成する必要はありません。ブラウザーや CDN がルートのレスポンスをキャッシュできるようにするには、ルートまたはグループに `CacheHeaders` を追加します。`CacheHeaders` は、`GET` リクエストと `HEAD` リクエストへの成功レスポンスに `Cache-Control` ヘッダーを設定するため、エラーページがキャッシュされることはありません。たとえば、`routes/api.go` 内のこのルートでは、どのキャッシュでもプランを 1 時間保持できます:

```go
import (
	"time"

	"github.com/laravel/go-framework/middleware"
)

route.Get("/plans", plans.Index).Middleware(middleware.CacheHeaders{
	Public: true,
	MaxAge: time.Hour,
	ETag:   true,
})
```

<!-- `Public` lets shared caches such as a CDN store the response, and `Private` lets only the visitor's browser store it. Don't mark a response public when it shows anything about the signed-in user. `MaxAge` is how long the response stays fresh. The other fields, such as `NoStore` and `SharedMaxAge`, set the rest of the `Cache-Control` directives. -->
`Public` は CDN などの共有キャッシュにレスポンスの保存を許可し、`Private` は訪問者のブラウザーにのみ保存を許可します。ログイン中のユーザーに関する情報が少しでも表示されるレスポンスを公開として指定しないでください。`MaxAge` はレスポンスが新鮮な状態を保つ期間です。`NoStore` や `SharedMaxAge` などの他のフィールドは、残りの `Cache-Control` ディレクティブを設定します。

<!-- With `ETag`, a browser that already has the current version of a response gets an empty `304 Not Modified` instead of the body. Your handler still runs, so an ETag saves bandwidth, but not the work of building the response. -->
`ETag`を使用すると、レスポンスの最新バージョンをすでに持っているブラウザには、本文の代わりに空の`304 Not Modified`が返されます。ハンドラは引き続き実行されるため、ETagは帯域幅を節約しますが、レスポンスを構築する処理は省略しません。

<!--
> [!WARNING]
> The `web` group sets cookies, such as the session cookie, on its responses, and shared caches shouldn't keep a response that sets cookies. Use `Public` only on routes outside the `web` group, such as your API's.
-->
> [!WARNING]
> `web`グループは、セッションCookieなどのCookieをレスポンスに設定します。共有キャッシュは、Cookieを設定するレスポンスを保存すべきではありません。`Public`は、APIのルートなど、`web`グループに属さないルートでのみ使用してください。

<a name="standard-middleware"></a>
<!-- ## Standard middleware -->
## Standard middleware

<!-- Much of Go's middleware is written for `net/http`, as a function that takes an `http.Handler` and returns another one. To use one of these functions as a Laravel middleware, wrap it with `web.WrapMiddleware`. You may then use the wrapped middleware anywhere this page uses a middleware. For example, this adds the `unrolled/secure` package's security headers to every response: -->
Goのミドルウェアの多くは、`net/http`向けに、`http.Handler`を受け取って別のものを返す関数として記述されています。これらの関数をLaravelのミドルウェアとして使用するには、`web.WrapMiddleware`でラップします。ラップしたミドルウェアは、このページでミドルウェアを使用しているどの箇所でも使用できます。たとえば、次のコードは`unrolled/secure`パッケージのセキュリティヘッダーをすべてのレスポンスに追加します。

```go
import (
	"github.com/unrolled/secure"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/web"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	headers := secure.New(secure.Options{
		FrameDeny:          true,
		ContentTypeNosniff: true,
	})

	m.Global.Append(web.WrapMiddleware(headers.Handler))
},
```

<!-- Laravel tells wrapped middleware apart by the function you wrapped. To [exclude](#excluding-middleware) or [remove](#customizing-the-defaults) a wrapped middleware, wrap the same function again, as in `Without(web.WrapMiddleware(headers.Handler))`. -->
Laravelは、ラップした関数によって、ラップされたミドルウェアを区別します。ラップされたミドルウェアを[exclude](#excluding-middleware)または[remove](#customizing-the-defaults)するには、`Without(web.WrapMiddleware(headers.Handler))`のように同じ関数を再度ラップします。

<!-- If you'd like to serve a standard `http.Handler` from a route instead, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
代わりにルートから標準の`http.Handler`を提供したい場合は、ハンドラガイドの[standard handlers](handlers.md#standard-handlers)のセクションを参照してください。
