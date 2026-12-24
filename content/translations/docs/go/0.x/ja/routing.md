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

<!-- If other applications, scripts, or services will call your application's API, define those routes in `routes/api.go`. Routes in the `api` middleware group are stateless by default. You may [authenticate API requests](api-authentication.md) with personal access tokens or let your own frontend use its session cookie. -->
他のアプリケーション、スクリプト、またはサービスがアプリケーションの API を呼び出す場合は、それらのルートを `routes/api.go` に定義します。`api` ミドルウェアグループのルートは、デフォルトではステートレスです。パーソナルアクセストークンで API リクエストを認証する方法（[authenticate API requests](api-authentication.md)）と、独自のフロントエンドでセッション Cookie を使用する方法があります。

<!-- Laravel adds `/api` to the start of every path in `routes/api.go`, so a `/users` route defined in that file answers at `/api/users`. The [errors](errors.md) of these routes are always JSON. If your application has no API, leave `API` out of the options. -->
Laravel は `routes/api.go` 内のすべてのパスの先頭に `/api` を追加するため、そのファイルで定義した `/users` ルートは `/api/users` で応答します。これらのルートの[errors](errors.md)は常に JSON です。アプリケーションに API がない場合は、オプションに `API` を含めないでください。

<!-- You may put your API under another prefix, like one with a version number. Set `APIPrefix` beside your route functions in `bootstrap/app.go`: -->
バージョン番号を含むものなど、別のプレフィックスの下に API を配置することもできます。`bootstrap/app.go` 内で、ルート関数と並べて `APIPrefix` を設定します:

```go
Routes: laravel.Routes{
	Web:       routes.Web,
	API:       routes.API,
	APIPrefix: "/api/v1",
},
```

<!-- By default, [CORS](#cors) only lets other origins call paths under `/api`. If your prefix starts somewhere else (like `/v1`), add its paths to the CORS middleware's `Paths` too. -->
デフォルトでは、[CORS](#cors) は他のオリジンから `/api` 配下のパスへの呼び出しのみを許可します。プレフィックスが別の場所から始まる場合（`/v1` など）は、そのパスを CORS ミドルウェアの `Paths` にも追加してください。

<!-- Sometimes you need routes that belong in neither file, such as a payment provider's webhooks. Webhooks don't come from a browser, so they need no session or CSRF check, and the provider expects them at a path you choose (for example, `/webhooks/stripe`), rather than under `/api`. Register these routes in a function of their own, and pass it to Laravel as `Bare`. Its routes get no session, no CSRF check, and no prefix, so you choose their middleware yourself: -->
決済プロバイダーの Webhook など、どちらのファイルにも属さないルートが必要になることがあります。Webhook はブラウザから送信されないため、セッションや CSRF チェックは不要です。また、プロバイダーは `/api` 配下ではなく、指定したパス（たとえば `/webhooks/stripe`）で Webhook を受け付けることを想定しています。これらのルートを専用の関数に登録し、`Bare` として Laravel に渡してください。そのルートにはセッションも CSRF チェックもプレフィックスも適用されないため、ミドルウェアは自分で選択します:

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

<!-- Some libraries give you a standard `http.Handler` (like a metrics endpoint), rather than a Laravel handler. To learn how to mount one with `route.Handle`, check out the handlers guide's section on [standard handlers](handlers.md#standard-handlers). -->
ライブラリによっては、Laravel のハンドラーではなく、標準の `http.Handler`（メトリクスエンドポイントなど）を提供するものがあります。`route.Handle` を使ってマウントする方法については、ハンドラーガイドの [standard handlers](handlers.md#standard-handlers) のセクションを参照してください。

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

<!-- To capture a segment of the path (like a user's ID), define a route parameter in braces. Each parameter fills a whole segment, so `/users/user-{id}` isn't a valid path: -->
パスのセグメント（ユーザーの ID など）を取得するには、波括弧で囲んだルートパラメーターを定義します。各パラメーターはセグメント全体を占めるため、`/users/user-{id}` は有効なパスではありません:

```go
route.Get("/users/{user}", users.Show)
route.Get("/posts/{post}/comments/{comment}", comments.Show)
```

<!-- Handlers read each parameter by its name with `r.PathValue`, which returns the segment as a string. When you need the parameter as a number, call `r.PathInt` instead, which returns an `int64`. If the segment isn't an integer (for example, `/users/taylor`), `PathInt` returns an error, and passing that error to `web.Fail` responds with a `404`: -->
ハンドラーは `r.PathValue` を使い、名前を指定して各パラメーターを読み取ります。これはセグメントを文字列として返します。パラメーターを数値として使う必要がある場合は、代わりに `r.PathInt` を呼び出すと、`int64` が返されます。セグメントが整数でない場合（たとえば `/users/taylor`）、`PathInt` はエラーを返し、そのエラーを `web.Fail` に渡すと `404` で応答します:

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

<!-- When several routes match a path, Laravel chooses the most specific route, not the first one you registered. A fixed segment (`create`) is more specific than a parameter (`{user}`), and a parameter is more specific than a wildcard (`{path...}`). So `/users/create` reaches a `/users/create` route even if you registered `/users/{user}` first. If neither of two routes is more specific (for example, `/teams/{team}/new` and `/teams/all/{view}`, which both match `/teams/all/new`), your application refuses to start, and Laravel names the file and line that registered each route. -->
複数のルートがパスに一致する場合、Laravel は最初に登録されたルートではなく、最も具体的なルートを選択します。固定セグメント（`create`）はパラメーター（`{user}`）より具体的で、パラメーターはワイルドカード（`{path...}`）より具体的です。そのため、`/users/{user}` を先に登録していても、`/users/create` は `/users/create` ルートに到達します。2 つのルートのどちらも他方より具体的でない場合（たとえば、どちらも `/teams/all/new` に一致する `/teams/{team}/new` と `/teams/all/{view}`）、アプリケーションは起動を拒否し、Laravel は各ルートが登録されたファイルと行を示します。

<!--
> [!WARNING]
> A wildcard may hold `..`, which climbs out of a directory. If you open a file that a wildcard names, open it with `os.OpenInRoot`, which refuses a path outside its directory.
-->
> [!WARNING]
> ワイルドカードには、ディレクトリの外に移動する `..` が含まれる場合があります。ワイルドカードが指定するファイルを開く場合は、そのディレクトリの外にあるパスを拒否する `os.OpenInRoot` を使って開いてください。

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
パラメータが制約に合わないリクエストには、ルートのミドルウェアとハンドラが実行される前に `404` が返されます。リクエストで省略された省略可能なパラメータはチェックされません。`routing` パッケージが提供する制約は次のとおりです:

<!--
| Constraint | Accepts |
| --- | --- |
| `routing.Number` | Digits (`42`) |
| `routing.Alpha` | Letters (`taylor`) |
| `routing.AlphaNumeric` | Letters and digits (`abc123`) |
| `routing.UUID` | A UUID (`9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`) |
| `routing.ULID` | A ULID (`01ARZ3NDEKTSV4RRFFQ69G5FAV`) |
| `routing.In(values...)` | Only the values you list |
| `routing.Matches(pattern)` | Text that the regular expression matches as a whole |
-->
| 制約 | 許容される値 |
| --- | --- |
| `routing.Number` | 数字（`42`） |
| `routing.Alpha` | 英字（`taylor`） |
| `routing.AlphaNumeric` | 英字と数字（`abc123`） |
| `routing.UUID` | UUID（`9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d`）の値 |
| `routing.ULID` | ULID（`01ARZ3NDEKTSV4RRFFQ69G5FAV`）形式の値 |
| `routing.In(values...)` | 指定した値のみ |
| `routing.Matches(pattern)` | 正規表現が全体に一致するテキスト |

<!-- For example, a store may sell only movies, songs, and paintings, and its posts may have slugs of lowercase letters, digits, and dashes: -->
たとえば、あるストアでは映画、楽曲、絵画のみを販売し、その投稿のスラッグには小文字の英字、数字、ダッシュを使用するとします。

```go
route.Get("/categories/{category}", categories.Show).
	Where("category", routing.In("movies", "songs", "paintings"))

route.Get("/posts/{slug}", posts.Show).Where("slug", routing.Matches(`[a-z0-9-]+`))
```

<!-- With these routes, `/categories/songs` reaches the store's songs and `/categories/podcasts` is a `404`. A constraint is a `func(string) bool`, so you may also pass a function of your own. -->
これらのルートでは、`/categories/songs` はストアの楽曲にアクセスし、`/categories/podcasts` は `404` になります。制約は `func(string) bool` なので、独自の関数を渡すこともできます。

<!-- If many routes share a parameter (for example, an `id` in every admin route), call `Where` on the router instead. The routes you register on the router it returns restrict the parameter, and routes without the parameter are unaffected. A route's own `Where` replaces the router's for the same parameter: -->
多くのルートでパラメータを共有する場合（たとえば、すべての管理ルートにある `id`）、代わりにルーターで `Where` を呼び出します。返されたルーターに登録するルートではそのパラメータが制限され、そのパラメータを持たないルートには影響しません。同じパラメータに対してルート独自の `Where` を指定すると、ルーターの制約が置き換えられます。

```go
admin := route.Prefix("/admin").Where("id", routing.Number)

admin.Get("/users/{id}", adminusers.Show)
admin.Get("/teams/{id}", adminteams.Show)
```

<!-- `Where` restricts a [domain](#domain-routing) parameter too, like the `{account}` in `{account}.example.com`. -->
`Where` は、`{account}.example.com` の `{account}` のような [domain](#domain-routing) パラメータも制限します。

<a name="models-in-route-parameters"></a>
<!-- ### Models in route parameters -->
### Models in route parameters

<!-- When a parameter holds a [model](models.md)'s ID (like the post's ID in `/posts/{post}`), call `model.FromRoute` in your handler to find the model. If no post has that ID, or the value isn't an ID at all, `FromRoute` returns an error that responds with a `404`: -->
パラメータに [model](models.md) の ID が含まれている場合（`/posts/{post}` の投稿 ID など）、ハンドラー内で `model.FromRoute` を呼び出してモデルを検索します。その ID を持つ投稿が存在しない場合や、値がそもそも ID ではない場合、`FromRoute` は `404` で応答するエラーを返します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(post)
}
```

<!-- `FromRoute` looks for the snake-case name of the model type, so `Post` reads `{post}` and `BlogPost` reads `{blog_post}`. If your route uses another name, such as `/articles/{article}`, pass it explicitly: -->
`FromRoute`はモデル型のスネークケースの名前を探すため、`Post`は`{post}`を読み取り、`BlogPost`は`{blog_post}`を読み取ります。ルートで`/articles/{article}`のような別の名前を使用している場合は、その名前を明示的に渡してください:

```go
post, err := model.FromRoute[models.Post](r, "article")
```

<!-- To find the post by another column (like its slug), name the column after a colon, as in `/blog/{post:slug}`, and `model.FromRoute` looks the post up by that column. `FromRoute` works in [middleware](middleware.md) too, because it only needs the request. In a nested route like `/users/{user}/posts/{post}`, find the post through its user, so one user's post never shows under another user's URL. To learn more, check out the models guide's section on [finding a model from a route](models.md#finding-a-model-from-a-route). -->
別のカラム（スラッグなど）で投稿を検索するには、`/blog/{post:slug}` のようにコロンの後にカラム名を指定すると、`model.FromRoute` がそのカラムで投稿を検索します。`FromRoute` はリクエストだけを必要とするため、[middleware](middleware.md) でも動作します。`/users/{user}/posts/{post}` のようなネストされたルートでは、あるユーザーの投稿が別のユーザーの URL に表示されることがないように、その投稿のユーザーを通じて投稿を検索します。詳しくは、モデルガイドの [finding a model from a route](models.md#finding-a-model-from-a-route) に関するセクションを参照してください。

<a name="named-routes"></a>
<!-- ## Named routes -->
## Named routes

<!-- A name lets the rest of your application link to a route without repeating its path. To name a route, chain `Name` onto its definition: -->
ルートに名前を付けると、他の場所からパスを繰り返し書かずにリンクできます。定義に `Name` をチェーンしてルートに名前を付けます。

```go
route.Get("/users/{user}", users.Show).Name("users.show")
```

<!-- In a handler or middleware, pass the route's name to `urls.Route` to build its URL or to `web.RedirectRoute` to redirect to it. If the route has one parameter, pass its value after the name: -->
ハンドラまたはミドルウェアで、ルートのURLを生成するには`urls.Route`に、ルートにリダイレクトするには`web.RedirectRoute`にルート名を渡します。ルートにパラメータが1つある場合は、その値を名前の後に渡してください:

```go
import (
	"go.laravel.com/urls"
	"go.laravel.com/web"
)

link, err := urls.Route(r, "users.show", 7) // http://localhost/users/7

return web.RedirectRoute("users.show", 7)
```

<!-- You may also name the parameter explicitly. Both forms generate the same URL for `/users/{user}`: -->
パラメータ名を明示的に指定することもできます。どちらの形式でも、`/users/{user}`に対して同じURLが生成されます:

```go
link, err := urls.Route(r, "users.show", "user", 7)

return web.RedirectRoute("users.show", "user", 7)
```

<!-- You may pass a model in place of its ID. Laravel fills the parameter with the model's route key, which is its ID unless the model sets another column with [`RouteKeyName`](models.md#finding-a-model-from-a-route), or with the column that the route names, such as the slug for `/blog/{post:slug}`: -->
ID の代わりにモデルを渡せます。Laravel はモデルのルートキーでパラメータを埋めます。通常は ID ですが、モデルが [`RouteKeyName`](models.md#finding-a-model-from-a-route) で別の列を指定した場合はその列を使います。ルートに列を指定した場合は、`/blog/{post:slug}` のスラッグなど、ルートで指定した列を使います。

```go
link, err := urls.Route(r, "posts.show", &post) // http://localhost/posts/42

return web.RedirectRoute("blog.show", &post) // http://localhost/blog/hello-world
```

<!-- For a nested route like `/posts/{post}/comments/{comment}`, you may pass both models directly. Laravel matches each model to the parameter with its snake-case name, just as [`model.FromRoute`](models.md#finding-a-model-from-a-route) does. For example, `Post` matches `{post}` and `Comment` matches `{comment}`, so the order doesn't matter: -->
`/posts/{post}/comments/{comment}`のようなネストされたルートでは、両方のモデルを直接渡すことができます。Laravelは[`model.FromRoute`](models.md#finding-a-model-from-a-route)と同様に、各モデルをそのスネークケースの名前を持つパラメータに対応付けます。例えば、`Post`は`{post}`に、`Comment`は`{comment}`に対応するため、順序は問いません:

```go
// http://localhost/posts/42/comments/7
link, err := urls.Route(r, "comments.show", &post, &comment)

return web.RedirectRoute("comments.show", &post, &comment)
```

<!-- You may also name each parameter explicitly. Pass the names and values in pairs or use a `urls.Params` map. Both calls generate the same URL: -->
各パラメータ名を明示的に指定することもできます。名前と値をペアで渡すか、`urls.Params`マップを使用してください。どちらの呼び出しでも同じURLが生成されます:

```go
link, err := urls.Route(r, "comments.show", "post", &post, "comment", &comment)

link, err = urls.Route(r, "comments.show", urls.Params{
	"post":    &post,
	"comment": &comment,
})
```

<!-- Use explicit names when you pass IDs, when the parameter names differ from the model names, or when two parameters take the same model type. For example, Laravel can't tell which `User` is the sender and which is the recipient: -->
IDを渡す場合、パラメータ名がモデル名と異なる場合、または2つのパラメータが同じモデル型を受け取る場合は、名前を明示的に指定してください。例えば、Laravelはどちらの`User`が送信者で、どちらが受信者かを判断できません:

```go
return web.RedirectRoute("messages.show", "sender", &sender, "recipient", &recipient)
```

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

<!-- To run [middleware](middleware.md) on every route in a group, call `Middleware`. You may combine it with other settings, like a prefix. Laravel runs the middleware in the order you list them: -->
グループ内のすべてのルートで [middleware](middleware.md) を実行するには、`Middleware` を呼び出します。プレフィックスなどの他の設定と組み合わせることもできます。Laravel は、指定した順序でミドルウェアを実行します。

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

<!-- `Without` also works on middleware from the `web` and `api` groups, such as CSRF protection, and on a whole group when you call it on a router with `route.Without(middleware.ValidateCSRFToken{})`. To learn more, check out the middleware guide's section on [excluding middleware](middleware.md#excluding-middleware). -->
`Without` は、CSRF 保護などの `web` グループと `api` グループのミドルウェアにも適用されます。また、`route.Without(middleware.ValidateCSRFToken{})` を使用してルーターで呼び出すと、グループ全体にも適用されます。詳しくは、ミドルウェアガイドの [excluding middleware](middleware.md#excluding-middleware) に関するセクションを参照してください。

<a name="route-name-prefixes"></a>
<!-- ### Route name prefixes -->
### Route name prefixes

<!-- An admin area often has routes that mirror your public ones (like a list of users in each), and their names would collide. The `Name` method adds a prefix to the name of every route in the group. Laravel adds the prefix exactly as you write it, so end the prefix with a `.`: -->
管理エリアには、公開エリアと同様のルート（それぞれのユーザー一覧など）があることが多く、その名前が衝突してしまいます。`Name` メソッドは、グループ内のすべてのルート名にプレフィックスを追加します。Laravel は記述されたとおりにプレフィックスを追加するため、プレフィックスの末尾を `.` にしてください。

```go
admin := route.Prefix("/admin").Name("admin.")

admin.Get("/users", adminusers.Index).Name("users.index") // Named admin.users.index.
```

<a name="domain-routing"></a>
<!-- ### Domain routing -->
### Domain routing

<!-- Use `Domain` to restrict a group to a host. A domain may capture a part of the host as a parameter, like each customer's account in a multi-tenant application: -->
`Domain` を使用すると、グループを特定のホストに制限できます。ドメインでは、マルチテナントアプリケーションの各顧客のアカウントのように、ホストの一部をパラメータとして取得できます。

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
ドメインパラメータはホストの一部分に一致するため、`{account}.example.com` は `acme.example.com` に一致しますが、`eu.acme.example.com` には一致しません。ドメインを持つルートは持たないルートより優先され、パラメータの少ないドメインは多いドメインより優先されるため、どちらのグループを先に登録しても、`admin.example.com` は自身のルートに到達します。

<!--
> [!WARNING]
> In production, Laravel only answers requests for the host in your `APP_URL` and its subdomains. If a domain route uses another host (for example, `example.org` when your `APP_URL` is `https://example.com`), add that host to your [trusted hosts](middleware.md#trusting-hosts). Otherwise, Laravel rejects its requests with a `400`.
-->
> [!WARNING]
> 本番環境では、Laravel は `APP_URL` に指定されたホストとそのサブドメインへのリクエストにのみ応答します。ドメインルートが別のホストを使用する場合（たとえば、`APP_URL` が `https://example.com` のときに `example.org` を使用する場合）、そのホストを [trusted hosts](middleware.md#trusting-hosts) に追加してください。そうしないと、Laravel はそのホストへのリクエストを `400` で拒否します。

<!-- When you link to a route on one of these domains, pass the domain's parameters along with the path's: -->
これらのドメイン上のルートにリンクする場合は、パスのパラメータとともにドメインのパラメータも渡してください。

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

<!-- When a route and its group both set the same tag (like the title), Laravel uses the route's value. A handler can still change any tag for its own page by calling [`head.Merge`](head.md#metadata-for-a-page). -->
ルートとそのグループの両方で同じタグ（タイトルなど）を設定した場合、Laravel はルートの値を使用します。ハンドラは引き続き、[`head.Merge`](head.md#metadata-for-a-page) を呼び出すことで、自身のページの任意のタグを変更できます。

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

<!--
| Field | Method | URI | Route name |
| --- | --- | --- | --- |
| `Index` | `GET` | `/photos` | `photos.index` |
| `Create` | `GET` | `/photos/create` | `photos.create` |
| `Store` | `POST` | `/photos` | `photos.store` |
| `Show` | `GET` | `/photos/{photo}` | `photos.show` |
| `Edit` | `GET` | `/photos/{photo}/edit` | `photos.edit` |
| `Update` | `PUT` or `PATCH` | `/photos/{photo}` | `photos.update` |
| `Destroy` | `DELETE` | `/photos/{photo}` | `photos.destroy` |
-->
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
	photo, err := model.FromRoute[models.Photo](r)
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(photo.Title)
}
```

```go
link, err := urls.Route(r, "photos.show", &photo) // http://localhost/photos/42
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

<!-- Every route keeps its conventional path and name (`photos.store`, for example). To keep some actions from running one of the group's middleware, register those actions on a router from `Without`. -->
すべてのルートは、規約に従ったパスと名前（たとえば `photos.store`）を維持します。一部のアクションでグループのミドルウェアのいずれかが実行されないようにするには、`Without` から取得したルーターにそれらのアクションを登録します。

<a name="fallback-routes"></a>
<!-- ## Fallback routes -->
## Fallback routes

<!-- Without a fallback, a request that matches no route gets a `404` page. The `Fallback` method defines a route that handles those requests instead: -->
フォールバックがない場合、一致するルートがないリクエストには `404` ページを返します。`Fallback` メソッドでそうしたリクエスト用のルートを定義できます。

```go
route.Fallback(pages.NotFound)
```

<!-- New applications end `routes/web.go` with a fallback that returns `web.Abort(http.StatusNotFound)`. A fallback in `routes/web.go` runs the `web` middleware group like the file's other routes, so unknown pages render as your Inertia [error page](inertia.md#error-pages). A fallback handles only paths under its group's prefix. For example, a fallback registered on `route.Prefix("/v2")` handles unknown paths under `/v2`, and the fallback at the end of `routes/web.go` handles everything else. You don't need to write an API fallback yourself: Laravel already answers unknown paths under `/api` with a JSON `404`. -->
新しいアプリケーションでは、`routes/web.go`の末尾に`web.Abort(http.StatusNotFound)`を返すフォールバックがあります。`routes/web.go`のフォールバックは、同じファイル内の他のルートと同様に`web`ミドルウェアグループを実行するため、存在しないページにはInertiaの[error page](inertia.md#error-pages)が表示されます。フォールバックが処理するのは、そのグループのプレフィックス配下のパスのみです。たとえば、`route.Prefix("/v2")`に登録されたフォールバックは`/v2`配下の存在しないパスを処理し、`routes/web.go`の末尾にあるフォールバックはそれ以外をすべて処理します。APIのフォールバックを自分で記述する必要はありません。Laravelは`/api`配下の存在しないパスに対して、すでにJSONの`404`を返します。

<!-- A fallback handles `GET` and `HEAD` requests. Any other request to an unknown path, such as a form posted to a page that doesn't exist, gets a `404` without running the fallback or its middleware. That way, a `POST` to a missing page gets a `404` rather than a `403` from CSRF protection. Under `/api`, that `404` is JSON too. -->
フォールバックは`GET`と`HEAD`のリクエストを処理します。存在しないページへのフォームの送信など、それ以外の存在しないパスへのリクエストには、フォールバックやそのミドルウェアを実行せずに`404`が返されます。これにより、存在しないページへの`POST`には、CSRF保護による`403`ではなく`404`が返されます。`/api`配下では、その`404`もJSON形式になります。

<!-- Before a request reaches your fallback, Laravel serves a matching file from your application's `public` directory, if there is one. For example, a request for `/robots.txt` gets `public/robots.txt`. -->
リクエストがフォールバックに到達する前に、Laravelはアプリケーションの`public`ディレクトリに一致するファイルがあれば、それを返します。たとえば、`/robots.txt`へのリクエストには`public/robots.txt`が返されます。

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
任意のサイズのリクエストボディを受け入れるサーバーでは、1 つのクライアントがメモリやディスクを使い切ることができます。そのため、Laravel はすべてのリクエストボディに制限を設け、リクエストが制限を超えると `413 Content Too Large` を返します:

<!--
| Limit | Default | What it limits |
| --- | --- | --- |
| `Body` | 2 MiB | The size of a JSON or form body, plus a cumulative JSON key budget of ten times `Body` (20 MiB by default). |
| `Uploads` | 16 MiB | The size of a multipart body, including its files. |
| `Fields` | 1000 | The number of fields in a JSON body, form body, or query string. |
| `Files` | 20 | The number of files in a body. |
-->
| 制限 | デフォルト値 | 制限の対象 |
| --- | --- | --- |
| `Body` | 2 MiB | JSON またはフォームのボディのサイズに加え、JSON キーの累積サイズの上限は `Body` の 10 倍（デフォルトでは 20 MiB）。 |
| `Uploads` | 16 MiB | ファイルを含むマルチパートボディのサイズ。 |
| `Fields` | 1000 | JSON ボディ、フォームボディ、またはクエリ文字列内のフィールド数。 |
| `Files` | 20 | ボディ内のファイル数。 |

<!-- The defaults suit most routes, but some routes need more room, like a video upload. Call `Limits` on that route to raise its limit, and the rest of your application keeps the defaults. Pass `web.NoLimit` to remove a limit on a route that streams its own request body: -->
デフォルト値はほとんどのルートに適していますが、動画のアップロードなど、より大きな上限が必要なルートもあります。そのルートで `Limits` を呼び出すと上限を引き上げられ、アプリケーションの他の部分ではデフォルト値が維持されます。リクエストボディを自らストリーミング処理するルートの制限を解除するには、`web.NoLimit` を渡します:

```go
import "go.laravel.com/web"

route.Post("/videos", videos.Store).Limits(web.Limits{Uploads: 512 << 20})
route.Post("/streams", streams.Ingest).Limits(web.Limits{Body: web.NoLimit})
```

<!-- You may also call `Limits` on a router (`route.Prefix("/imports").Limits(...)`) to change the limits of every route in the group. A field that you leave at zero keeps the limit the route already had. To change the default number of fields and files for your whole application, set `SERVER_MAX_INPUT_VARS` and `SERVER_MAX_FILE_UPLOADS` in your `.env` file. -->
ルーター（`route.Prefix("/imports").Limits(...)`）で `Limits` を呼び出して、グループ内のすべてのルートの制限を変更することもできます。ゼロのままにしたフィールドでは、そのルートにすでに設定されていた制限が維持されます。アプリケーション全体のフィールド数とファイル数のデフォルト値を変更するには、`.env` ファイルで `SERVER_MAX_INPUT_VARS` と `SERVER_MAX_FILE_UPLOADS` を設定します。

<a name="timeouts"></a>
<!-- ## Timeouts -->
## Timeouts

<!-- A handler that waits forever on a slow query holds a connection open, and enough of them leave no room for other visitors. So each route has 30 seconds to answer. If a route takes longer, the visitor gets a `503 Service Unavailable`, and Laravel reports an error that names the route. -->
遅いクエリをいつまでも待ち続けるハンドラーは接続を開いたままにし、そのようなハンドラーが増えると、他の訪問者を受け入れる余裕がなくなります。そのため、各ルートが応答するまでの時間は 30 秒に制限されています。ルートがそれより長くかかると、訪問者には `503 Service Unavailable` が返され、Laravel はそのルート名を含むエラーを報告します。

<!-- Some routes need more time, like one that builds a large report. Call `Timeout` on a route or a group to change its timeout. A timeout of zero lets the route take as long as it needs: -->
大きなレポートを作成するルートなど、より長い時間が必要なルートもあります。ルートまたはグループで `Timeout` を呼び出すと、タイムアウトを変更できます。タイムアウトをゼロにすると、そのルートは必要なだけ時間をかけられます:

```go
import "time"

route.Post("/reports", reports.Store).Timeout(2 * time.Minute)

exports := route.Prefix("/exports").Timeout(5 * time.Minute)
```

<!-- The timeout covers the route's middleware and handler, but not sending the response, so a [streamed response](responses.md#streamed-responses) or a large download may keep going past it. -->
タイムアウトの対象はルートミドルウェアとハンドラです。レスポンス送信は対象外なので、[streamed response](responses.md#streamed-responses) や大きなファイルのダウンロードは期限を過ぎても続けられます。

<!--
> [!WARNING]
> At the deadline, Laravel answers the visitor and cancels the [request's context](context.md#when-a-request-ends), but it can't stop your handler. Pass `r` to every query and HTTP call, so their work stops too.
-->
> [!WARNING]
> 制限時間に達すると、Laravel は訪問者に応答して [request's context](context.md#when-a-request-ends) をキャンセルしますが、ハンドラーを停止することはできません。すべてのクエリと HTTP 呼び出しに `r` を渡して、それらの処理も停止するようにしてください。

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
`HandleCORS` が受け付ける設定は次のとおりです:

<!--
| Field | What it allows | When empty |
| --- | --- | --- |
| `Paths` | The paths that answer other origins, where `*` stands for any text | `api/*` |
| `AllowedOrigins` | The origins that may call your application (for example, `https://*.example.com`) | Every origin, unless you set `AllowedOriginPatterns` |
| `AllowedOriginPatterns` | Regular expressions for other origins that may call your application | None |
| `AllowedMethods` | The methods other origins may use | Every method |
| `AllowedHeaders` | The request headers other origins may send | Every header |
| `ExposedHeaders` | The response headers their JavaScript may read | None |
| `MaxAge` | How long a browser may remember a preflight's answer | The browser's default |
| `AllowCredentials` | Whether requests may carry the visitor's cookies | `false` |
-->
| フィールド | 許可する内容 | 空の場合 |
| --- | --- | --- |
| `Paths` | 他のオリジンに応答するパス。`*` は任意のテキストを表します | `api/*` |
| `AllowedOrigins` | アプリケーションを呼び出せるオリジン（例：`https://*.example.com`） | `AllowedOriginPatterns` を設定しない限り、すべてのオリジン |
| `AllowedOriginPatterns` | アプリケーションを呼び出せるその他のオリジンを指定する正規表現 | なし |
| `AllowedMethods` | 他のオリジンが使用できるメソッド | すべてのメソッド |
| `AllowedHeaders` | 他のオリジンが送信できるリクエストヘッダー | すべてのヘッダー |
| `ExposedHeaders` | それらの JavaScript が読み取れるレスポンスヘッダー | なし |
| `MaxAge` | ブラウザーがプリフライトの応答を記憶できる期間 | ブラウザーのデフォルト |
| `AllowCredentials` | リクエストに訪問者の Cookie を含めることを許可するかどうか | `false` |

<!-- When you need to allow origins that follow a pattern a `*` can't express (like a preview deployment for each pull request at `https://pr-42.preview.example.com`), list a regular expression for them in `AllowedOriginPatterns`. Laravel allows an origin when the expression matches any part of it, so start the expression with `^` and end it with `$` to match the whole origin: -->
`*` では表現できないパターンに従うオリジン（`https://pr-42.preview.example.com` にあるプルリクエストごとのプレビューデプロイなど）を許可する必要がある場合は、それらに対応する正規表現を `AllowedOriginPatterns` に列挙します。Laravel は、正規表現がオリジンのいずれかの部分に一致すると、そのオリジンを許可します。そのため、オリジン全体に一致させるには、正規表現を `^` で始め、`$` で終えてください:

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
