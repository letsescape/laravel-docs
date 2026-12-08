<!-- # Routing -->
# Routing

- [Basic routing](#basic-routing)
    - [The default route files](#the-default-route-files)
    - [Available router methods](#available-router-methods)
    - [Redirect routes](#redirect-routes)
    - [View and Inertia routes](#view-and-inertia-routes)
    - [Listing your routes](#listing-your-routes)
- [Route parameters](#route-parameters)
    - [Optional parameters](#optional-parameters)
    - [Restricting parameter values](#restricting-parameter-values)
    - [Models in route parameters](#models-in-route-parameters)
- [Named routes](#named-routes)
- [Route groups](#route-groups)
    - [Prefixes](#prefixes)
    - [Middleware](#middleware)
    - [Route name prefixes](#route-name-prefixes)
    - [Domain routing](#domain-routing)
    - [Head metadata](#head-metadata)
- [Resource routes](#resource-routes)
    - [Nested resources](#nested-resources)
    - [Singleton resources](#singleton-resources)
    - [Middleware on some actions](#resource-middleware)
- [Fallback routes](#fallback-routes)
- [Form method spoofing](#form-method-spoofing)
- [Accessing the current route](#accessing-the-current-route)
- [Request limits](#request-limits)
- [Timeouts](#timeouts)
- [CORS](#cors)
- [The health route](#the-health-route)

<a name="basic-routing"></a>
<!-- ## Basic routing -->
## Basic routing

<!-- When someone visits a page in your application or submits a form, Laravel looks at the request's method and path, such as `GET /greeting`, and finds the route that matches it. The route tells Laravel which function should answer the request. The most basic route pairs a path with a function literal that returns the response: -->
利用者がページを開いたりフォームを送信したりすると、Laravel は `GET /greeting` のようにメソッドとパスを照合し、一致するルートを探します。ルートはリクエストに応答する関数を指定します。最も単純なルートは、パスとレスポンスを返す関数リテラルの組み合わせです。

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/greeting", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

<!-- Function literals are handy for a quick page, but as your application grows, a route file full of them gets hard to read, because every page's logic sits in one place. So most routes point at a [handler](handlers.md) instead: a named function in a package under `handlers/`. The route file stays a short list of paths, and each handler holds the code for one page. A handler receives the [request](requests.md), which holds the route's [parameters](#route-parameters), and returns a [response](responses.md): -->
簡単なページには関数リテラルが便利ですが、アプリケーションが大きくなると、全ページのロジックを集めたルートファイルは読みにくくなります。そこで、多くのルートでは [handler](handlers.md) を指定します。これは `handlers/` 配下のパッケージに定義した名前付き関数です。ルートファイルにはパスの短い一覧が残り、各ハンドラが 1 ページ分のコードを受け持ちます。ハンドラはルートの [parameters](#route-parameters) を含む [request](requests.md) を受け取り、[response](responses.md) を返します。

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/users"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/users", users.Index)
	route.Get("/users/{user}", users.Show)
	route.Post("/users", users.Store)
}
```

<a name="the-default-route-files"></a>
<!-- ### The default route files -->
### The default route files

<!-- Your routes live in two functions in the `routes` package, `Web` and `API`. Your application passes both functions to Laravel in `bootstrap/app.go`: -->
ルートは `routes` パッケージの `Web` 関数と `API` 関数に定義します。アプリケーションは `bootstrap/app.go` で両方の関数を Laravel に渡します。

```go
package bootstrap

import (
	laravel "go.laravel.com"

	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			API:    routes.API,
			Health: "/up",
		},
	}
}
```

<!-- For most applications, you'll start by defining routes in `routes/web.go`. These are the pages that browsers visit, and they run within the `web` [middleware group](middleware.md#middleware-groups), which gives them encrypted cookies, a [session](session.md), and [CSRF protection](csrf.md). -->
多くのアプリケーションでは、まず `routes/web.go` にルートを定義します。ブラウザがアクセスするこれらのページは `web` の [middleware group](middleware.md#middleware-groups) 内で実行され、暗号化された Cookie、[session](session.md)、[CSRF protection](csrf.md) を利用できます。

<!-- If other applications, scripts, or services will call your application's API, define those routes in `routes/api.go`. These routes are stateless, and they run within the `api` middleware group, which is empty by default. Laravel adds `/api` to the start of every path in `routes/api.go`, so a `/users` route defined in that file answers at `/api/users`. The [errors](errors.md) of these routes are always JSON. If your application has no API, leave `API` out of the options. -->
他のアプリケーションやスクリプト、サービスから呼び出す API のルートは `routes/api.go` に定義します。これらのルートはステートレスで、初期状態では空の `api` ミドルウェアグループ内で実行されます。Laravel は `routes/api.go` の全パスの先頭に `/api` を付けるため、このファイルに定義した `/users` ルートは `/api/users` で応答します。これらのルートの [errors](errors.md) レスポンスは常に JSON です。API がない場合は、オプションから `API` を省略してください。

<!-- You may put your API under another prefix, such as one with a version number. Set `APIPrefix` beside your route functions in `bootstrap/app.go`: -->
バージョン番号を含むプレフィックスなど、別のプレフィックスの下に API を配置することもできます。`bootstrap/app.go` でルート関数とともに `APIPrefix` を設定してください。

```go
Routes: laravel.Routes{
	Web:       routes.Web,
	API:       routes.API,
	APIPrefix: "/api/v1",
},
```

<!-- By default, [CORS](#cors) only lets other origins call paths under `/api`. If your prefix starts somewhere else, such as `/v1`, add its paths to the CORS middleware's `Paths` too. -->
デフォルトの [CORS](#cors) 設定では、他のオリジンから呼び出せるパスは `/api` 配下だけです。プレフィックスが `/v1` など別のパスで始まる場合は、CORS ミドルウェアの `Paths` にもそのパスを追加してください。

<!-- Sometimes you need routes that belong in neither file, such as a payment provider's webhooks. Webhooks don't come from a browser, so they need no session or CSRF check, and the provider expects them at a path you choose, such as `/webhooks/stripe`, rather than under `/api`. Register these routes in a function of their own, and pass it to Laravel as `Bare`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself: -->
決済サービスの Webhook など、どちらのファイルにも適さないルートもあります。Webhook はブラウザから届くものではないため、セッションや CSRF チェックは不要です。また、サービス側は `/api` 配下ではなく、`/webhooks/stripe` など指定したパスを呼び出します。こうしたルートは独立した関数に登録し、Laravel に `Bare` として渡してください。セッション、CSRF チェック、プレフィックスは付かないため、必要なミドルウェアを自分で選べます。

```go
// bootstrap/app.go
Routes: laravel.Routes{
	Web:    routes.Web,
	API:    routes.API,
	Bare:   routes.Webhooks,
	Health: "/up",
},
```

```go
// routes/webhooks.go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/webhooks"
	"app/stripe"
)

func Webhooks(route *routing.Router, cfg *config.Config) {
	route.Middleware(stripe.VerifySignature{}).Post("/webhooks/stripe", webhooks.Stripe)
}
```

<!-- Each route function receives your application's [configuration](configuration.md), so you may register some routes only in some environments. For example, a page that previews your emails is useful while you work on them, but it shouldn't exist in production: -->
各ルート関数にはアプリケーションの [configuration](configuration.md) が渡されるので、特定の環境でだけルートを登録できます。たとえばメールのプレビューページは開発中には便利ですが、本番環境には公開すべきではありません。

```go
// routes/web.go
func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", welcome.Show)

	if cfg.App.Env == config.Local {
		route.Get("/previews/welcome-email", previews.WelcomeEmail)
	}
}
```

<a name="available-router-methods"></a>
<!-- ### Available router methods -->
### Available router methods

<!-- The router has a method for each HTTP method: -->
ルータには HTTP メソッドごとに対応するメソッドがあります。

```go
route.Get(uri, handler)
route.Post(uri, handler)
route.Put(uri, handler)
route.Patch(uri, handler)
route.Delete(uri, handler)
route.Options(uri, handler)
```

<!-- A `Get` route also answers `HEAD` requests. To answer several methods, use `Match`. To answer every method, use `Any`: -->
`Get` ルートは `HEAD` リクエストにも応答します。複数のメソッドには `Match` を、すべてのメソッドには `Any` を使用します。

```go
import "net/http"

route.Match([]string{http.MethodGet, http.MethodPost}, "/search", search.Show)

route.Any("/webhooks/stripe", webhooks.Stripe)
```

<!-- Some libraries give you a standard `http.Handler`, such as a metrics endpoint, rather than a Laravel handler. To learn how to mount one with `route.Handle`, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
ライブラリによっては、メトリクスのエンドポイントなどに Laravel ハンドラの代わりに標準の `http.Handler` を提供します。`route.Handle` で登録する方法は、ハンドラガイドの [standard handlers](handlers.md#standard-handlers) を参照してください。

<a name="redirect-routes"></a>
<!-- ### Redirect routes -->
### Redirect routes

<!-- A route that only redirects to another URI doesn't need a handler. Use `Redirect` for a `302`, or `PermanentRedirect` for a `301`: -->
別の URI にリダイレクトするだけのルートにハンドラは不要です。`302` を返すには `Redirect` を、`301` を返すには `PermanentRedirect` を使用します。

```go
route.Redirect("/here", "/there")

route.PermanentRedirect("/here", "/there")
```

<!-- Redirects are especially handy when you rename part of your site. Say your blog's posts moved from `/posts` to `/articles`. Visitors and search engines still have the old links, so redirect them to the new ones. The destination may use the same parameters as the old URI: -->
リダイレクトはサイト内の名前を変更するときに特に便利です。ブログの記事が `/posts` から `/articles` に移ったとします。訪問者や検索エンジンは以前のリンクを使い続けるので、新しいパスへリダイレクトします。転送先には元の URI と同じパラメータを使えます。

```go
route.PermanentRedirect("/posts/{post}", "/articles/{post}")

route.PermanentRedirect("/blog/{slug...}", "https://blog.example.com/{slug...}")
```

<!-- The second redirect uses a [wildcard parameter](#wildcard-parameters), `{slug...}`, which captures the rest of the path, slashes and all. So `/blog/2026/hello-world` redirects to `https://blog.example.com/2026/hello-world`, which is handy when you move a whole section of your site to another domain. -->
2 番目のリダイレクトでは [wildcard parameter](#wildcard-parameters) の `{slug...}` が、スラッシュを含めてパスの残り全体を取り込みます。そのため `/blog/2026/hello-world` は `https://blog.example.com/2026/hello-world` に転送されます。サイトの一部をまとめて別のドメインに移すときに便利です。

<a name="view-and-inertia-routes"></a>
<!-- ### View and Inertia routes -->
### View and Inertia routes

<!-- Some pages have no logic behind them, such as an about page or a pricing page whose content lives entirely in its template. A handler that only renders the page would be a function with nothing in it, so the route may render a [view](views.md) or an [Inertia page component](inertia.md) itself. Use `View` with the view's name and its data, or `Inertia` with the name of the page component: -->
紹介ページやテンプレートだけで内容が完結する料金ページなど、独自のロジックを持たないページもあります。描画するだけのハンドラには処理がないので、ルートから直接 [view](views.md) や [Inertia page component](inertia.md) を描画できます。`View` にはビュー名とデータを、`Inertia` にはページコンポーネント名を渡します。

```go
route.View("/about", "about", nil)

route.Inertia("/pricing", "Pricing")
```

<!-- The view receives the data you pass, here `nil`, along with the data [shared with every view](views.md#sharing-data-with-all-views). The page component receives only your [shared props](inertia.md#shared-data). When a page needs data from the database or the request, write a handler. -->
ビューは [shared with every view](views.md#sharing-data-with-all-views) のデータに加えて、呼び出し側から渡したデータ（ここでは `nil`）を受け取ります。ページコンポーネントが受け取るのは [shared props](inertia.md#shared-data) だけです。データベースやリクエストからデータを取り出す必要があるページにはハンドラを用意します。

<a name="listing-your-routes"></a>
<!-- ### Listing your routes -->
### Listing your routes

<!-- The `route:list` [console command](console.md) gives you an overview of every route your application defines. It lists each route's method, URI, handler, and [name](#named-routes): -->
`route:list` という [console command](console.md) で、アプリケーションに定義したすべてのルートを確認できます。一覧には各ルートのメソッド、URI、ハンドラ、[name](#named-routes) が表示されます。

```shell
laravel route:list
```

<!-- You may also add a few options to the command. `--middleware` (or `-v`) shows each route's middleware, and `--json` prints the list as JSON for scripts and other tools. To see only some of your routes, filter the list by URI with `--path=admin`, by name with `--name=users`, by handler with `--handler=photos`, or by method with `--method=POST`. -->
コマンドにはオプションも指定できます。`--middleware`（または `-v`）は各ルートのミドルウェアを表示し、`--json` はスクリプトなどで利用できるように一覧を JSON で出力します。一覧を絞るには、URI に `--path=admin`、名前に `--name=users`、ハンドラに `--handler=photos`、メソッドに `--method=POST` を指定します。

<a name="route-parameters"></a>
<!-- ## Route parameters -->
## Route parameters

<!-- To capture a segment of the path, such as a user's ID, define a route parameter in braces. Each parameter fills a whole segment, so `/users/user-{id}` isn't a valid path: -->
ユーザー ID などパスの一部分を取り出すには、ルートパラメータを波括弧で囲みます。各パラメータはセグメント全体を占めるため、`/users/user-{id}` は有効なパスではありません。

```go
route.Get("/users/{user}", users.Show)
route.Get("/posts/{post}/comments/{comment}", comments.Show)
```

<!-- Handlers read each parameter by its name with `r.PathValue`, which returns the segment as a string. When you need the parameter as a number, call `r.PathInt` instead, which returns an `int64`. If the segment isn't an integer, such as `/users/taylor`, `PathInt` returns an error, and passing that error to `web.Fail` responds with a `404`: -->
ハンドラは `r.PathValue` にパラメータ名を指定して、そのセグメントを文字列として読み取ります。数値が必要なら `r.PathInt` を呼び出すと `int64` を取得できます。`/users/taylor` のように整数でない値では `PathInt` がエラーを返し、そのエラーを `web.Fail` に渡すと `404` が返ります。

```go
package comments

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	post, err := r.PathInt("post")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(fmt.Sprintf("Comment %s on post %d", r.PathValue("comment"), post))
}
```

<a name="wildcard-parameters"></a>
<!-- A wildcard parameter, written with `...` after its name, captures the rest of the path, including its slashes. The wildcard must be the path's last segment. For example, a request for `/files/reports/2026/summary.pdf` reaches this route, and `r.PathValue("path")` returns `reports/2026/summary.pdf`: -->
名前の後ろに `...` を付けたワイルドカードパラメータは、スラッシュを含めてパスの残り全体を取り込みます。ワイルドカードは最後のセグメントに置きます。たとえば `/files/reports/2026/summary.pdf` へのリクエストは次のルートに届き、`r.PathValue("path")` は `reports/2026/summary.pdf` を返します。

```go
route.Get("/files/{path...}", files.Show)
```

<!-- When several routes match a path, Laravel chooses the most specific route, not the first one you registered. A fixed segment such as `create` is more specific than a parameter such as `{user}`, and a parameter is more specific than a wildcard such as `{path...}`. So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. If neither of two routes is more specific, such as `/teams/{team}/new` and `/teams/all/{view}`, which both match `/teams/all/new`, your application refuses to start, and Laravel names the file and line that registered each route. -->
複数のルートが一致すると、Laravel は登録順にかかわらず最も具体的なルートを選びます。`create` などの固定セグメントは `{user}` のようなパラメータより具体的で、パラメータは `{path...}` のようなワイルドカードより具体的です。そのため、`/users/{user}` を先に登録していても `/users/create` へのリクエストは `/users/create` ルートに届きます。`/teams/all/new` に一致する `/teams/{team}/new` と `/teams/all/{view}` のように優先度が決まらない場合、アプリケーションは起動せず、Laravel は各ルートを登録したファイルと行を示します。

> [!WARNING]
> ワイルドカードには上のディレクトリへ移動する `..` が含まれる場合があります。ワイルドカードが指定したファイルを開くときは、指定ディレクトリの外のパスを拒否する `os.OpenInRoot` を使ってください。

<a name="optional-parameters"></a>
<!-- ### Optional parameters -->
### Optional parameters

<!-- Add `?` to a parameter's name to make its segment optional. Optional parameters must come at the end of the path: -->
パラメータ名に `?` を付けると、そのセグメントを省略できます。省略可能なパラメータはパスの末尾に置いてください。

```go
route.Get("/archive/{year?}/{month?}", archive.Show)
```

<!-- This route matches `/archive`, `/archive/2026`, and `/archive/2026/10`. When the request leaves a parameter out, `PathValue` returns `""`, so your handler chooses what a missing parameter means: -->
このルートは `/archive`、`/archive/2026`、`/archive/2026/10` に一致します。パラメータが省略されると `PathValue` は `""` を返すので、その場合の扱いをハンドラで決めます。

```go
func Show(r *web.Request) *web.Response {
	year := r.PathValue("year")
	if year == "" {
		return web.Text("All archives")
	}

	return web.Text("Archive for " + year + ", month " + r.PathValue("month"))
}
```

<a name="restricting-parameter-values"></a>
<!-- ### Restricting parameter values -->
### Restricting parameter values

<!-- A parameter matches any text in its segment, but many routes only make sense for some values. For example, a user's ID is a number, so `/users/taylor` should be a `404` rather than reach your handler. Chain `Where` onto the route with the parameter's name and a constraint from the `routing` package: -->
パラメータはセグメント内の任意の文字列に一致しますが、多くのルートでは特定の値だけを受け付けます。たとえばユーザー ID が数値なら、`/users/taylor` はハンドラに届く前に `404` になるべきです。ルートに `Where` をチェーンし、パラメータ名と `routing` パッケージの制約を渡します。

```go
import "go.laravel.com/routing"

route.Get("/users/{user}", users.Show).Where("user", routing.Number)
```

<!-- A request whose parameter doesn't fit gets a `404`, before the route's middleware and handler run. An optional parameter that the request leaves out isn't checked. These are the constraints the `routing` package provides: -->
パラメータが制約に合わない場合はルートのミドルウェアやハンドラを実行する前に `404` を返します。省略された任意パラメータは検査しません。`routing` パッケージには次の制約があります。

| 制約 | 受け付ける値 |
| --- | --- |
| `routing.Number` | `42` などの数字 |
| `routing.Alpha` | `taylor` などの英字 |
| `routing.AlphaNumeric` | `abc123` などの英数字 |
| `routing.UUID` | `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` などの UUID |
| `routing.ULID` | `01ARZ3NDEKTSV4RRFFQ69G5FAV` などの ULID |
| `routing.In(values...)` | 列挙した値のみ |
| `routing.Matches(pattern)` | 文字列全体が正規表現に一致する値 |

<!-- For example, a store may sell only movies, songs, and paintings, and its posts may have slugs of lowercase letters, digits, and dashes: -->
たとえば、ストアの商品カテゴリを映画、音楽、絵画に限定し、記事のスラッグには小文字、数字、ハイフンだけを許すとします。

```go
route.Get("/categories/{category}", categories.Show).
	Where("category", routing.In("movies", "songs", "paintings"))

route.Get("/posts/{slug}", posts.Show).Where("slug", routing.Matches(`[a-z0-9-]+`))
```

<!-- With these routes, `/categories/songs` reaches the store's songs and `/categories/podcasts` is a `404`. A constraint is a `func(string) bool`, so you may also pass a function of your own. -->
これらのルートでは `/categories/songs` でストアの音楽一覧が開き、`/categories/podcasts` は `404` になります。制約は `func(string) bool` なので、自作の関数も渡せます。

<!-- If many routes share a parameter, such as an `id` in every admin route, call `Where` on the router instead. The routes you register on the router it returns restrict the parameter, and routes without the parameter are unaffected. A route's own `Where` replaces the router's for the same parameter: -->
すべての管理ルートの `id` など、複数のルートがパラメータを共有する場合は、ルータに対して `Where` を呼び出します。返されたルータに登録したルートでは、そのパラメータに制約が付きます。パラメータを持たないルートに影響はありません。同じパラメータにルート自身の `Where` があれば、ルータの制約を上書きします。

```go
admin := route.Prefix("/admin").Where("id", routing.Number)

admin.Get("/users/{id}", adminusers.Show)
admin.Get("/teams/{id}", adminteams.Show)
```

<!-- `Where` restricts a [domain](#domain-routing) parameter too, such as the `{account}` in `{account}.example.com`. -->
`Where` は `{account}.example.com` の `{account}` など、[domain](#domain-routing) のパラメータにも制約を適用します。

<a name="models-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a [model](models.md)'s ID, such as the post's ID in `/posts/{post}`, call `model.FromRoute` in your handler to find the model. If no post has that ID, or the value isn't an ID at all, `FromRoute` returns an error that responds with a `404`: -->
`/posts/{post}` の投稿 ID のようにパラメータが [model](models.md) の ID を保持する場合は、ハンドラで `model.FromRoute` を呼び出してモデルを取得します。その ID の投稿が存在しない場合や、そもそも値が ID ではない場合、`FromRoute` は `404` レスポンスとなるエラーを返します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- To find the post by another column, such as its slug, name the column after a colon, as in `/blog/{post:slug}`, and `model.FromRoute` looks the post up by that column. `FromRoute` works in [middleware](middleware.md) too, because it only needs the request. In a nested route such as `/users/{user}/posts/{post}`, find the post through its user, so one user's post never shows under another user's URL. To learn more, check out the models guide's section on [finding a model from a route](models.md#finding-a-model-from-a-route). -->
スラッグなど別の列で投稿を検索するには、`/blog/{post:slug}` のようにコロンの後ろに列名を指定します。すると `model.FromRoute` がその列で検索します。`FromRoute` に必要なのはリクエストだけなので、[middleware](middleware.md) 内でも利用できます。`/users/{user}/posts/{post}` のような入れ子のルートでは、あるユーザーの投稿が別のユーザーの URL に現れないよう、そのユーザーを通じて投稿を取得してください。詳しくはモデルガイドの [finding a model from a route](models.md#finding-a-model-from-a-route) を参照してください。

<a name="named-routes"></a>
<!-- ## Named routes -->
## Named routes

<!-- A name lets the rest of your application link to a route without repeating its path. To name a route, chain `Name` onto its definition: -->
ルートに名前を付けると、他の場所からパスを繰り返し書かずにリンクできます。定義に `Name` をチェーンしてルートに名前を付けます。

```go
route.Get("/users/{user}", users.Show).Name("users.show")
```

<!-- In a handler or middleware, pass the name and the route's parameters to `urls.Route` to generate the route's URL, or to `web.RedirectRoute` to redirect to it: -->
ハンドラやミドルウェアで名前とパラメータを `urls.Route` に渡すと URL を生成できます。`web.RedirectRoute` に渡すとそのルートにリダイレクトできます。

```go
import (
	"go.laravel.com/urls"
	"go.laravel.com/web"
)

link, err := urls.Route(r, "users.show", "user", 7) // http://localhost/users/7

return web.RedirectRoute("users.show", "user", 7)
```

<!-- You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless the model sets another column with [`RouteKeyName`](models.md#finding-a-model-from-a-route), or with the column that the route names, such as the slug for `/blog/{post:slug}`: -->
ID の代わりにモデルを渡せます。Laravel はモデルのルートキーでパラメータを埋めます。通常は ID ですが、モデルが [`RouteKeyName`](models.md#finding-a-model-from-a-route) で別の列を指定した場合はその列を使います。ルートに列を指定した場合は、`/blog/{post:slug}` のスラッグなど、ルートで指定した列を使います。

```go
link, err := urls.Route(r, "posts.show", "post", &post) // http://localhost/posts/42

return web.RedirectRoute("blog.show", "post", &post) // http://localhost/blog/hello-world
```

<!-- For a route with several parameters, pass each name and value in turn. Models work here too: -->
パラメータが複数ある場合は、それぞれの名前と値を順に渡します。ここでもモデルを使えます。

```go
// http://localhost/posts/42/comments/7
link, err := urls.Route(r, "comments.show", "post", &post, "comment", &comment)
```

<!-- Because your links name the route rather than its path, you may change the route's path later without touching any code that links to it. -->
リンクはパスではなくルート名を参照するため、後でパスを変更しても、リンクを生成するコードを修正する必要はありません。

<!-- If you need to link to a route in a [view](templates.md#urls), pass `route` the route's name, followed by its parameters as names and values: -->
[view](templates.md#urls) でルートへのリンクを作るには、`route` にルート名を渡し、続けてパラメータの名前と値を渡します。

```html
<a href="{{route "posts.show" "post" .Post.ID}}">{{.Post.Title}}</a>
```

<!-- To learn more about generating URLs, including adding query strings and creating signed URLs, check out the [URL generation guide](urls.md). -->
クエリ文字列の追加や署名付き URL の作成など、URL の生成について詳しくは [URL generation guide](urls.md) を参照してください。

<a name="route-groups"></a>
<!-- ## Route groups -->
## Route groups

<!-- Routes often share a prefix, middleware, or a domain. For example, every route in an admin area may start with `/admin` and need a signed-in user. Rather than repeat those settings on each route, ask the router for another router that has them. `Prefix`, `Name`, `Middleware`, and `Domain` each return a new router that registers routes into the same application, so you may keep a group of routes in a variable. Here, [`auth.Authenticate`](authentication.md#protecting-routes) sends visitors who haven't signed in to the login page: -->
複数のルートでプレフィックスやミドルウェア、ドメインを共有することはよくあります。たとえば管理用のルートはすべて `/admin` で始まり、ログインを必要とするかもしれません。ルートごとに設定を繰り返す代わりに、その設定を持つルータを取得します。`Prefix`、`Name`、`Middleware`、`Domain` はそれぞれ、同じアプリケーションにルートを登録する新しいルータを返すので、変数に保持してグループを扱えます。ここで [`auth.Authenticate`](authentication.md#protecting-routes) は未ログインの訪問者をログインページに送ります。

```go
import "go.laravel.com/auth"

admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/users", adminusers.Index)
```

<!-- The original router doesn't change, so the routes you register on `route` afterward have neither the prefix nor the middleware. -->
元のルータは変わらないため、その後 `route` に登録するルートにはプレフィックスもミドルウェアも付きません。

<!-- If you'd like the group's routes indented under their settings, call `Group` with a function that receives the new router. This example registers the same routes as the previous example: -->
グループの設定の下にルートをインデントしてまとめるには、新しいルータを受け取る関数を `Group` に渡します。この例では先ほどの例と同じルートを登録します。

```go
route.Prefix("/admin").Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/", dashboard.Show)
	route.Get("/users", adminusers.Index)
})
```

<!-- You may also place a group inside another group. The inner group's prefix is added after the outer group's, and the inner group's routes run the middleware from both groups. -->
グループの中に別のグループを置くこともできます。内側のプレフィックスは外側のプレフィックスの後ろに付き、内側のルートでは両グループのミドルウェアが実行されます。

<a name="prefixes"></a>
<!-- ### Prefixes -->
### Prefixes

<!-- The `Prefix` method adds a path to the start of every route in the group. For example, you may want every admin route to start with `/admin`: -->
`Prefix` メソッドはグループ内の全ルートのパスの先頭に指定したパスを追加します。たとえば、すべての管理ルートを `/admin` で始められます。

```go
admin := route.Prefix("/admin")

admin.Get("/users", adminusers.Index) // Answers /admin/users.
```

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- To run [middleware](middleware.md) on every route in a group, call `Middleware`. You may combine it with other settings, such as a prefix. Laravel runs the middleware in the order you list them: -->
グループ内の全ルートで [middleware](middleware.md) を実行するには `Middleware` を呼び出します。プレフィックスなどの設定と組み合わせられます。Laravel は指定した順序でミドルウェアを実行します。

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/reports", reports.Index)
```

<!-- You may also assign middleware to a single route. Inside a group, the route runs its own middleware after the group's middleware. Here, every admin page requires a signed-in user, and the billing page also requires a verified email address: -->
個別のルートにもミドルウェアを指定できます。グループ内ではグループのミドルウェアの後にルート固有のミドルウェアを実行します。この例ではすべての管理ページにログインが必要で、請求ページにはメールアドレスの確認も必要です。

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/billing", billing.Show).Middleware(auth.RequireVerifiedEmail{})
```

<!-- Sometimes one route in a group shouldn't run one of the group's middleware. Call `Without` on that route. This status page lives under `/admin`, but anyone may see it: -->
グループ内の特定のルートだけでグループのミドルウェアを除外したい場合は、そのルートで `Without` を呼び出します。次のステータスページは `/admin` 配下にありますが、誰でも閲覧できます。

```go
admin := route.Prefix("/admin").Middleware(auth.Authenticate{})

admin.Get("/", dashboard.Show)
admin.Get("/status", status.Show).Without(auth.Authenticate{})
```

<!-- `Without` also works on middleware from the `web` and `api` groups, such as CSRF protection, and on a whole group when you call it on a router, as in `route.Without(middleware.ValidateCSRFToken{})`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware). -->
`Without` は CSRF 保護など `web` や `api` グループ由来のミドルウェアにも使えます。`route.Without(middleware.ValidateCSRFToken{})` のようにルータで呼び出すとグループ全体に適用されます。詳しくはミドルウェアガイドの [excluding middleware](middleware.md#excluding-middleware) を参照してください。

<a name="route-name-prefixes"></a>
<!-- ### Route name prefixes -->
### Route name prefixes

<!-- An admin area often has routes that mirror your public ones, such as a list of users in each, and their names would collide. The `Name` method adds a prefix to the name of every route in the group. Laravel adds the prefix exactly as you write it, so end the prefix with a `.`: -->
管理画面と公開画面の両方にユーザー一覧がある場合など、似た構成のルートでは名前が衝突します。`Name` メソッドはグループ内の全ルート名にプレフィックスを付けます。Laravel は指定した文字列をそのまま連結するので、プレフィックスの末尾に `.` を付けてください。

```go
admin := route.Prefix("/admin").Name("admin.")

admin.Get("/users", adminusers.Index).Name("users.index") // Named admin.users.index.
```

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `Domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, such as each customer's account in a multi-tenant application: -->
グループを特定のホストに限定するには `Domain` を使用します。たとえばマルチテナントアプリケーションで顧客のアカウントを識別する場合、ホストの一部をドメインのパラメータとして取得できます。

```go
route.Domain("admin.example.com").Group(func(route *routing.Router) {
	route.Get("/dashboard", admin.Dashboard)
})

route.Domain("{account}.example.com").Group(func(route *routing.Router) {
	route.Get("/users/{user}", users.Show)
})
```

<!-- The second group matches `acme.example.com/users/42`. Its handler reads the account from the domain with `r.PathValue`, the same method that reads the user from the path: -->
2 番目のグループは `acme.example.com/users/42` に一致します。ハンドラはパスからユーザーを読み取るときと同じ `r.PathValue` メソッドで、ドメインからアカウントを読み取ります。

```go
func Show(r *web.Request) *web.Response {
	account, user := r.PathValue("account"), r.PathValue("user")

	return web.Text("User " + user + " on the " + account + " account")
}
```

<!-- A domain parameter matches one part of the host, so `{account}.example.com` matches `acme.example.com` but not `eu.acme.example.com`. Routes with a domain take precedence over routes without one, and a domain with fewer parameters takes precedence over one with more, so `admin.example.com` reaches its own routes whichever group you register first. -->
ドメインパラメータはホストの一部分に一致するため、`{account}.example.com` は `acme.example.com` に一致し、`eu.acme.example.com` には一致しません。ドメイン指定のあるルートは指定のないルートより優先され、パラメータの少ないドメインは多いドメインより優先されます。そのためグループの登録順にかかわらず、`admin.example.com` へのリクエストは専用のルートに届きます。

> [!WARNING]
> 本番環境では、Laravel は `APP_URL` に設定したホストとそのサブドメインへのリクエストにだけ応答します。`APP_URL` が `https://example.com` で、ドメインルートが `example.org` など別のホストを使用する場合は、そのホストを [trusted hosts](middleware.md#trusting-hosts) に追加してください。追加しなければ Laravel は `400` を返してリクエストを拒否します。

<!-- When you link to a route on one of these domains, pass the domain's parameters along with the path's: -->
これらのドメインのルートにリンクするときは、パスのパラメータと併せてドメインのパラメータも渡します。

```go
// http://acme.example.com/users/42
link, err := urls.Route(r, "users.show", "account", "acme", "user", 42)
```

<!-- To learn more, check out the URL generation guide's section on [domain parameters](urls.md#domain-parameters). -->
詳しくは URL 生成ガイドの [domain parameters](urls.md#domain-parameters) を参照してください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- `WithHead` gives a route or a group its [head metadata](head.md#metadata-for-routes), such as a page title or a robots rule. For example, search engines shouldn't index an admin area, and its dashboard needs a title: -->
`WithHead` を使うと、ページタイトルや検索ロボット向けのルールなどの [head metadata](head.md#metadata-for-routes) をルートやグループに設定できます。たとえば管理画面は検索エンジンに登録させず、ダッシュボードにはタイトルを付けたい場合があります。

```go
import "go.laravel.com/head"

admin := route.Prefix("/admin").WithHead(head.Head{Robots: "noindex, nofollow"})

admin.Get("/dashboard", dashboard.Show).WithHead(head.Head{Title: "Dashboard"})
```

<!-- When a route and its group both set the same tag, such as the title, Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head.Merge`](head.md#metadata-for-a-page). -->
タイトルなど同じタグをルートとグループの両方に設定した場合、Laravel はルートの値を使用します。ハンドラは [`head.Merge`](head.md#metadata-for-a-page) を呼び出して、自分のページの任意のタグを変更できます。

<a name="resource-routes"></a>
<!-- ## Resource routes -->
## Resource routes

<!-- Most applications have models that need the same set of create, read, update, and delete (CRUD) routes. A photo gallery, for example, needs a page that lists your photos, a form to upload a new one, a page that shows a single photo, and routes to edit and delete it. Registering those seven routes for every model gets repetitive, so Laravel can register them all at once. Pass `Resource` the resource's name and the [handlers](handlers.md) for its actions: -->
多くのアプリケーションには、作成・取得・更新・削除（CRUD）の同じルート一式を必要とするモデルがあります。たとえばフォトギャラリーには写真の一覧、新規アップロード用フォーム、1 枚を表示するページ、編集・削除用のルートが必要です。モデルごとに 7 つのルートを繰り返し登録する手間を省くため、Laravel ではまとめて登録できます。`Resource` にリソース名と各アクションの [handlers](handlers.md) を渡してください。

```go
import (
	"go.laravel.com/routing"

	"app/handlers/photos"
)

route.Resource("photos", routing.Resource{
	Index:   photos.Index,
	Create:  photos.Create,
	Store:   photos.Store,
	Show:    photos.Show,
	Edit:    photos.Edit,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

<!-- Each field you set gets its action's route and name: -->
設定したフィールドごとに、そのアクションのルートと名前が登録されます。

| フィールド | メソッド | URI | ルート名 |
| --- | --- | --- | --- |
| `Index` | `GET` | `/photos` | `photos.index` |
| `Create` | `GET` | `/photos/create` | `photos.create` |
| `Store` | `POST` | `/photos` | `photos.store` |
| `Show` | `GET` | `/photos/{photo}` | `photos.show` |
| `Edit` | `GET` | `/photos/{photo}/edit` | `photos.edit` |
| `Update` | `PUT` または `PATCH` | `/photos/{photo}` | `photos.update` |
| `Destroy` | `DELETE` | `/photos/{photo}` | `photos.destroy` |

<!-- A field that you leave out gets no route. For example, an API that only lists and shows photos sets `Index` and `Show`. -->
省略したフィールドにはルートが作られません。たとえば写真の一覧と詳細を返すだけの API なら、`Index` と `Show` を設定します。

<!-- The routes are ordinary routes, so their handlers may find the photo as a [model](#models-in-route-parameters). `model.FromRoute` finds the photo by the `{photo}` parameter, or returns an error that responds with a `404`, and you may link to the route with the model itself: -->
通常のルートなので、ハンドラは写真を [model](#models-in-route-parameters) として検索できます。`model.FromRoute` は `{photo}` パラメータを使って写真を取得し、見つからなければ `404` レスポンスになるエラーを返します。モデル自体を使ってルートへのリンクを作ることもできます。

```go
// handlers/photos/photos.go
func Show(r *web.Request) *web.Response {
	photo, err := model.FromRoute[models.Photo](r, "photo")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(photo.Title)
}
```

```go
link, err := urls.Route(r, "photos.show", "photo", &photo) // http://localhost/photos/42
```

<!-- The parameter is the singular of the resource's name, with dashes written as underscores. So `photos` has `{photo}`, and `blog-posts` has `{blog_post}`, which a handler reads with `r.PathValue("blog_post")`. If you'd like another name, set the `Parameter` field: -->
パラメータ名にはリソース名の単数形を使い、ハイフンはアンダースコアに置き換えます。したがって `photos` では `{photo}`、`blog-posts` では `{blog_post}` となり、ハンドラは `r.PathValue("blog_post")` で値を取得できます。別の名前にするには `Parameter` フィールドを設定してください。

```go
route.Resource("categories", routing.Resource{
	Show:      categories.Show,
	Parameter: "slug",
})
```

<!-- To give a resource a prefix or middleware, register the resource on a [group](#route-groups). -->
リソースにプレフィックスやミドルウェアを適用するには [group](#route-groups) に登録します。

<a name="nested-resources"></a>
<!-- ### Nested resources -->
### Nested resources

<!-- Some resources only make sense inside another one. For example, every comment in a photo gallery is posted on a photo. You'd list the comments on photo 42 at `/photos/42/comments`, and show a single comment at `/photos/42/comments/7`. To nest a resource like this, register it on a group with the parent's path as its prefix and a [name prefix](#route-name-prefixes). The comment handlers then read both the `photo` and `comment` parameters: -->
他のリソースに属して初めて意味を持つリソースもあります。たとえばギャラリーのコメントは必ず写真に付きます。写真 42 のコメント一覧は `/photos/42/comments` に、個別のコメントは `/photos/42/comments/7` に表示できます。リソースをこのようにネストするには、親のパスをプレフィックスとし、[name prefix](#route-name-prefixes) を設定したグループに登録します。コメントのハンドラは `photo` と `comment` の両方のパラメータを読み取れます。

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments, named photos.comments.index.
	Store: comments.Store,
	Show:  comments.Show, // GET /photos/{photo}/comments/{comment}, named photos.comments.show.
})
```

<!-- Once a comment exists, its own ID is often enough to find it, without the photo's ID in front. If you'd like shorter URIs in that case, register the actions on a single comment as a resource of their own. The routes for listing and storing comments stay under the photo, because they need to know which photo the comments belong to: -->
作成済みのコメントは、多くの場合、写真の ID がなくても自身の ID だけで検索できます。その場合に URI を短くするには、個別コメントに対するアクションを独立したリソースとして登録します。一覧取得と保存には対象の写真が必要なので、これらのルートは写真の配下に残します。

```go
route.Prefix("/photos/{photo}").Name("photos.").Resource("comments", routing.Resource{
	Index: comments.Index, // GET /photos/{photo}/comments
	Store: comments.Store, // POST /photos/{photo}/comments
})

route.Resource("comments", routing.Resource{
	Show:    comments.Show,    // GET /comments/{comment}
	Update:  comments.Update,  // PUT /comments/{comment}
	Destroy: comments.Destroy, // DELETE /comments/{comment}
})
```

<a name="singleton-resources"></a>
<!-- ### Singleton resources -->
### Singleton resources

<!-- Some resources aren't a list of things. Each user has exactly one profile, so there's no need for an ID in its URIs: `/profile` shows the signed-in user's profile, and `/profile/edit` shows the form to change it. To register a resource like this, call `Singleton`. A singleton may have any action except `Index`, because there's only one of it to list: -->
一覧を持たないリソースもあります。ユーザーごとにプロフィールは 1 つだけなので、URI に ID は不要です。`/profile` はログイン中のユーザーのプロフィールを、`/profile/edit` は編集フォームを表示します。このようなリソースは `Singleton` で登録します。対象が 1 つしかないので、シングルトンには `Index` 以外のアクションを指定できます。

```go
route.Singleton("profile", routing.Singleton{
	Show:   profile.Show,   // GET /profile, named profile.show.
	Edit:   profile.Edit,   // GET /profile/edit
	Update: profile.Update, // PUT or PATCH /profile
})
```

<!-- A singleton may also belong to another resource. For example, each user has one avatar at `/users/{user}/avatar`: -->
シングルトンを別のリソースに属させることもできます。たとえば各ユーザーのアバターを `/users/{user}/avatar` に 1 つだけ持たせられます。

```go
route.Prefix("/users/{user}").Name("users.").Singleton("avatar", routing.Singleton{
	Show:   avatars.Show, // GET /users/{user}/avatar, named users.avatar.show.
	Update: avatars.Update,
})
```

<a name="resource-middleware"></a>
<!-- ### Middleware on some actions -->
### Middleware on some actions

<!-- Sometimes only some of a resource's actions need a middleware. Each action is an ordinary route, so you may register some actions through one router and the rest through another. In this example, any signed-in user may list and show photos, but only a user who has [verified their email address](verification.md#requiring-a-verified-email) may store, change, or delete one: -->
リソースの一部のアクションだけにミドルウェアが必要な場合があります。各アクションは通常のルートなので、一部をあるルータに、残りを別のルータに登録できます。この例ではログイン済みなら誰でも写真の一覧と詳細を閲覧できますが、保存・変更・削除にはメールアドレスの確認（[verified their email address](verification.md#requiring-a-verified-email)）が必要です。

```go
signedIn := route.Middleware(auth.Authenticate{})

signedIn.Resource("photos", routing.Resource{
	Index: photos.Index,
	Show:  photos.Show,
})

signedIn.Middleware(auth.RequireVerifiedEmail{}).Resource("photos", routing.Resource{
	Store:   photos.Store,
	Update:  photos.Update,
	Destroy: photos.Destroy,
})
```

<!-- Every route keeps its conventional path and name, such as `photos.store`. To keep some actions from running one of the group's middleware, register those actions on a router from `Without`. -->
各ルートは `photos.store` など規約どおりのパスと名前を保ちます。グループのミドルウェアを一部のアクションで除外するには、`Without` から得たルータに該当アクションを登録します。

<a name="fallback-routes"></a>
<!-- ## Fallback routes -->
## Fallback routes

<!-- Without a fallback, a request that matches no route gets a `404` page. The `Fallback` method defines a route that handles those requests instead: -->
フォールバックがない場合、一致するルートがないリクエストには `404` ページを返します。`Fallback` メソッドでそうしたリクエスト用のルートを定義できます。

```go
route.Fallback(pages.NotFound)
```

<!-- New applications end `routes/web.go` with a fallback that returns `web.Abort(http.StatusNotFound)`. A fallback in `routes/web.go` runs the `web` middleware group like the file's other routes, so unknown pages render as your Inertia [error page](inertia.md#error-pages). A fallback handles only paths under its group's prefix. For example, a fallback registered on `route.Prefix("/v2")` handles unknown paths under `/v2`, and the fallback at the end of `routes/web.go` handles everything else. -->
新規アプリケーションでは `routes/web.go` の末尾に `web.Abort(http.StatusNotFound)` を返すフォールバックがあります。`routes/web.go` のフォールバックも同じファイルの他のルートと同じ `web` ミドルウェアグループで動くため、未知のページには Inertia の [error page](inertia.md#error-pages) が表示されます。フォールバックは自身のグループのプレフィックス配下だけを処理します。たとえば `route.Prefix("/v2")` に登録したフォールバックは `/v2` 以下の未知のパスを処理し、残りは `routes/web.go` 末尾のフォールバックが処理します。

<!-- Before a request reaches your fallback, Laravel serves a matching file from your application's `public` directory, if there is one. For example, a request for `/robots.txt` gets `public/robots.txt`. -->
リクエストがフォールバックに届く前に、Laravel はアプリケーションの `public` ディレクトリに一致するファイルがあればそれを返します。たとえば `/robots.txt` のリクエストには `public/robots.txt` を返します。

<a name="form-method-spoofing"></a>
<!-- ## Form method spoofing -->
## Form method spoofing

<!-- HTML forms can only send `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route from a form, add a hidden `_method` field. Laravel uses the field's value as the request's method. In a view, `methodField` writes the field for you: -->
HTML フォームが送信できるのは `GET` と `POST` だけです。フォームから `PUT`、`PATCH`、`DELETE` のルートを呼ぶには、非表示の `_method` フィールドを追加します。Laravel はその値をリクエストのメソッドとして使用します。ビューでは `methodField` がこのフィールドを出力します。

```html
<form action="/photos/7" method="POST">
    {{methodField "DELETE"}}
    {{csrfField}}

    <button>Delete photo</button>
</form>
```

<!-- In a form that uploads files, put the `_method` field before your file inputs, because Laravel only looks for the field at the start of the body. [Inertia](inertia.md) and other JavaScript clients send real `PUT`, `PATCH`, and `DELETE` requests, so they don't need `_method`. -->
ファイルをアップロードするフォームでは、Laravel が本文の先頭部分だけで `_method` を探すため、ファイル入力より前に配置してください。[Inertia](inertia.md) などの JavaScript クライアントは実際の `PUT`、`PATCH`、`DELETE` リクエストを送れるので `_method` は不要です。

<a name="accessing-the-current-route"></a>
<!-- ## Accessing the current route -->
## Accessing the current route

<!-- Sometimes code other than the handler needs to know which route matched, such as a [middleware](middleware.md) that only applies to some pages. A route middleware reads a domain or path parameter with `r.PathValue`, as a handler does, and gets `""` when the route has no such parameter: -->
一部のページだけに適用する [middleware](middleware.md) など、ハンドラ以外でも一致したルートを知る必要があります。ルートミドルウェアはハンドラと同様に `r.PathValue` でドメインやパスのパラメータを読み取り、該当するパラメータがなければ `""` を受け取ります。

```go
if account := r.PathValue("account"); account != "" {
	slog.InfoContext(r, "Serving an account page", "account", account)
}
```

<!-- `r.Route()` returns the route that matched the request. Its fields hold the route's name, URI, domain, methods, and handler: -->
`r.Route()` はリクエストに一致したルートを返します。そのフィールドからルート名、URI、ドメイン、メソッド、ハンドラを参照できます。

```go
current := r.Route()

current.Name    // "users.show"
current.URI     // "/users/{user}"
current.Handler // "app/handlers/users.Show"
```

<!-- To check the route's name against one or more patterns, call `r.RouteIs`. A `*` in a pattern stands for any text: -->
ルート名を 1 つ以上のパターンと照合するには `r.RouteIs` を呼び出します。パターン内の `*` は任意の文字列を表します。

```go
if r.RouteIs("admin.*") {
	// ...
}
```

<!-- [Global middleware](middleware.md#global-middleware) runs before routing, so `r.Route()` returns an empty route there. Route middleware and handlers see the route that matched. -->
[Global middleware](middleware.md#global-middleware) はルーティングの前に動くので、その中で `r.Route()` を呼ぶと空のルートが返ります。ルートミドルウェアとハンドラからは、一致したルートを参照できます。

<a name="request-limits"></a>
<!-- ## Request limits -->
## Request limits

<!-- A server that accepts request bodies of any size lets one client fill its memory or disk. So Laravel limits every request body, and responds with a `413 Content Too Large` when a request goes over a limit: -->
サーバーがリクエストボディの大きさを制限しないと、1 つのクライアントがメモリやディスクを使い切る可能性があります。Laravel はすべてのリクエストボディに上限を適用し、超過すると `413 Content Too Large` を返します。

| 制限 | 既定値 | 制限対象 |
| --- | --- | --- |
| `Body` | 2 MiB | JSON またはフォームのボディサイズ |
| `Uploads` | 16 MiB | ファイルを含むマルチパートボディのサイズ |
| `Fields` | 1000 | JSON ボディ、フォームボディ、クエリ文字列のフィールド数 |
| `Files` | 20 | ボディに含まれるファイル数 |

<!-- The defaults suit most routes, but some routes need more room, such as a video upload. Call `Limits` on that route to raise its limit, and the rest of your application keeps the defaults. Pass `web.NoLimit` to remove a limit on a route that streams its own request body: -->
多くのルートには既定値で十分ですが、動画アップロードなどには大きな上限が必要です。そのルートで `Limits` を呼び出すと、他のルートの既定値を変えずに上限を引き上げられます。リクエストボディを自前でストリーム処理するルートの上限を外すには `web.NoLimit` を渡します。

```go
import "go.laravel.com/web"

route.Post("/videos", videos.Store).Limits(web.Limits{Uploads: 512 << 20})
route.Post("/streams", streams.Ingest).Limits(web.Limits{Body: web.NoLimit})
```

<!-- You may also call `Limits` on a router, such as `route.Prefix("/imports").Limits(...)`, to change the limits of every route in the group. A field that you leave at zero keeps the limit the route already had. To change the default number of fields and files for your whole application, set `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` in your `.env` file. -->
`route.Prefix("/imports").Limits(...)` のようにルータで `Limits` を呼び出すと、グループ内の全ルートの上限を変更できます。値をゼロのままにしたフィールドでは既存の上限が維持されます。アプリケーション全体のフィールド数とファイル数の既定値は、`.env` ファイルの `SERVER_MAX_INPUT_VARS` と `SERVER_MAX_FILE_UPLOADS` で設定します。

<a name="timeouts"></a>
<!-- ## Timeouts -->
## Timeouts

<!-- A handler that waits forever on a slow query holds a connection open, and enough of them leave no room for other visitors. So each route has 30 seconds to answer. If a route takes longer, the visitor gets a `503 Service Unavailable`, and Laravel reports an error that names the route. -->
遅いクエリをいつまでも待つハンドラは接続を占有します。そうした接続が増えると、他の訪問者が接続できなくなります。そのため各ルートの応答時間は 30 秒に制限されています。超過すると訪問者には `503 Service Unavailable` が返り、Laravel はルート名を含むエラーを報告します。

<!-- Some routes need more time, such as one that builds a large report. Call `Timeout` on a route or a group to change its timeout. A timeout of zero lets the route take as long as it needs: -->
大きなレポートを生成する場合など、より長い時間が必要なルートもあります。ルートまたはグループで `Timeout` を呼び出して制限時間を変更します。ゼロを指定すれば時間制限はなくなります。

```go
import "time"

route.Post("/reports", reports.Store).Timeout(2 * time.Minute)

exports := route.Prefix("/exports").Timeout(5 * time.Minute)
```

<!-- The timeout covers the route's middleware and handler, but not sending the response, so a [streamed response](responses.md#streamed-responses) or a large download may keep going past it. -->
タイムアウトの対象はルートミドルウェアとハンドラです。レスポンス送信は対象外なので、[streamed response](responses.md#streamed-responses) や大きなファイルのダウンロードは期限を過ぎても続けられます。

> [!WARNING]
> 期限に達すると Laravel は訪問者に応答して [request's context](context.md#when-a-request-ends) をキャンセルしますが、ハンドラ自体を強制停止することはできません。各クエリや HTTP 呼び出しに `r` を渡し、それらの処理も停止するようにしてください。

<a name="cors"></a>
<!-- ## CORS -->
## CORS

<!-- When JavaScript on another origin calls your application, such as a single-page app on `app.example.com` calling your API, the browser first asks whether you allow it. Laravel's `HandleCORS` middleware answers these cross-origin resource sharing (CORS) requests for you. By default, any origin may call the paths under `/api`, and no other paths. -->
`app.example.com` のシングルページアプリから API を呼ぶ場合のように、別オリジンの JavaScript がアプリケーションにアクセスすると、ブラウザはまず許可されているかを確認します。Laravel の `HandleCORS` ミドルウェアは、こうしたオリジン間リソース共有（CORS）のリクエストに応答します。デフォルトではどのオリジンからでも `/api` 配下のパスだけを呼び出せます。

<!-- To change who may call your application, replace the middleware in the `Middleware` option of `bootstrap/app.go`. This example allows only `https://app.example.com`, lets its requests carry cookies, and lets browsers remember the answer for an hour: -->
呼び出しを許可する相手を変えるには、`bootstrap/app.go` の `Middleware` オプションでミドルウェアを置き換えます。この例では `https://app.example.com` だけを許可し、そのオリジンのリクエストには Cookie を含められるようにします。ブラウザは応答を 1 時間記憶できます。

```go
import (
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
)

Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Replace(middleware.HandleCORS{
		Paths:            []string{"api/*"},
		AllowedOrigins:   []string{"https://app.example.com"},
		AllowCredentials: true,
		MaxAge:           time.Hour,
	})
},
```

<!-- These are the settings `HandleCORS` takes: -->
`HandleCORS` には次の項目を設定できます。

| フィールド | 許可する内容 | 空の場合 |
| --- | --- | --- |
| `Paths` | 他のオリジンに応答するパス。`*` は任意の文字列を表します。 | `api/*` |
| `AllowedOrigins` | `https://*.example.com` など、アプリケーションを呼び出せるオリジン | `AllowedOriginPatterns` を設定しなければすべてのオリジン |
| `AllowedOriginPatterns` | 呼び出しを許可する追加のオリジンを表す正規表現 | なし |
| `AllowedMethods` | 他のオリジンが使用できるメソッド | すべてのメソッド |
| `AllowedHeaders` | 他のオリジンが送信できるリクエストヘッダー | すべてのヘッダー |
| `ExposedHeaders` | 他のオリジンの JavaScript が読み取れるレスポンスヘッダー | なし |
| `MaxAge` | ブラウザがプリフライトの応答を記憶できる時間 | ブラウザの既定値 |
| `AllowCredentials` | 訪問者の Cookie をリクエストに含められるかどうか | `false` |

<!-- When you need to allow origins that follow a pattern a `*` can't express, such as a preview deployment for each pull request at `https://pr-42.preview.example.com`, list a regular expression for them in `AllowedOriginPatterns`. Laravel allows an origin when the expression matches any part of it, so start the expression with `^` and end it with `$` to match the whole origin: -->
プルリクエストごとに `https://pr-42.preview.example.com` のようなプレビュー環境を用意する場合など、`*` で表現できないパターンのオリジンを許可するには、`AllowedOriginPatterns` に正規表現を列挙します。Laravel はオリジンの一部に一致すれば許可するため、全体を照合するには式の先頭に `^`、末尾に `$` を付けます。

```go
m.Replace(middleware.HandleCORS{
	AllowedOrigins: []string{"https://app.example.com"},
	AllowedOriginPatterns: []*regexp.Regexp{
		regexp.MustCompile(`^https://pr-\d+\.preview\.example\.com$`),
	},
})
```

<!-- If you set `AllowCredentials`, also list the origins you trust in `AllowedOrigins` or `AllowedOriginPatterns`. Otherwise, any site may call your application as the signed-in visitor. -->
`AllowCredentials` を設定する場合は、信頼するオリジンを `AllowedOrigins` または `AllowedOriginPatterns` にも列挙してください。指定しないと、どのサイトでもログイン中の訪問者としてアプリケーションを呼び出せてしまいます。

<a name="the-health-route"></a>
<!-- ## The health route -->
## The health route

<!-- Load balancers, container platforms, and uptime monitors ask your application whether it's up before they send it traffic. New applications answer them at `/up`, which the `Health` option sets in `bootstrap/app.go`: -->
ロードバランサーやコンテナプラットフォーム、稼働監視サービスは、トラフィックを送る前にアプリケーションの稼働状態を確認します。新規アプリケーションは `/up` で応答し、このパスは `bootstrap/app.go` の `Health` オプションで設定します。

```go
Routes: laravel.Routes{
	Web:    routes.Web,
	Health: "/up",
},
```

<!-- The health route answers `GET` requests with a `200` before any middleware runs, so a check needs no session and works on any host. If you'd rather have no health route, leave `Health` empty. -->
ヘルスチェック用ルートはミドルウェアの実行前に `GET` リクエストへ `200` を返します。セッションは不要で、どのホストでも確認できます。ヘルスチェック用ルートを使わない場合は `Health` を空にしてください。
