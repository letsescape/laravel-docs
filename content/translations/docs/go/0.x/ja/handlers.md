<!-- # Handlers -->
# Handlers

- [Introduction](#introduction)
- [Writing handlers](#writing-handlers)
    - [Basic handlers](#basic-handlers)
    - [Handlers and routes](#handlers-and-routes)
- [Reading the request](#reading-the-request)
- [Handlers with dependencies](#handlers-with-dependencies)
- [Standard handlers](#standard-handlers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Instead of writing all of your request handling as function literals in your route files, you may organize it in handlers. A handler is a function that takes a request and returns a response, and related handlers live together in a package. For example, a `posts` package might hold the handlers that list, show, and create blog posts. Your application keeps these packages in the `handlers` directory. -->
ルートファイルにすべての処理を関数リテラルで書く代わりに、ハンドラーへ整理できます。ハンドラーはリクエストを受け取りレスポンスを返す関数で、関連するものを同じパッケージにまとめます。例えば `posts` パッケージに投稿の一覧、表示、作成のハンドラーを置きます。これらのパッケージは `handlers` ディレクトリに配置します。

<a name="writing-handlers"></a>
<!-- ## Writing handlers -->
## Writing handlers

<a name="basic-handlers"></a>
<!-- ### Basic handlers -->
### Basic handlers

<!-- A handler reads what it needs from the [request](requests.md) and returns a [response](responses.md). For example, here's a `posts` package in `handlers/posts/posts.go`. Its `Index` handler lists every post, `Show` displays a single post, and `Store` creates a post from a submitted form: -->
ハンドラーは [request](requests.md) から必要な情報を読み、[response](responses.md) を返します。以下は `handlers/posts/posts.go` の `posts` パッケージです。`Index` が全投稿を一覧し、`Show` が一件を表示し、`Store` が送信されたフォームから投稿を作成します。

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *NewPost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Latest("created_at").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewPost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", &post)
}
```

<!-- Each handler reads only what it needs from the request: -->
各ハンドラーはリクエストから必要な情報だけを読み取ります。

<!--
- `Show` finds the [post that the route's path names](models.md#finding-a-model-from-a-route), such as post 42 for `/posts/42`. If no post has that ID, `model.FromRoute` returns an error, and `web.Fail` responds with a `404` page.
- `Store` [validates](validation.md) the form's input into a `NewPost`. If the input is invalid, `web.Fail` sends the user back to the form with the errors. Otherwise, `Store` creates the post and redirects to the new post's page.
-->
- `Show` は `/posts/42` の投稿 42 のように [post that the route's path names](models.md#finding-a-model-from-a-route) を探します。その ID がなければ `model.FromRoute` がエラーを返し、`web.Fail` が `404` ページで応答します。
- `Store` はフォーム入力を `NewPost` として [validates](validation.md) します。無効なら `web.Fail` がエラーとともにフォームへ戻します。有効なら `Store` が投稿を作成し、新しい投稿ページへリダイレクトします。

<!-- When a handler gets an error back, such as from a failed database query, it returns `web.Fail(err)`. Laravel [renders](errors.md) the error as a response, such as an error page, and reports it when it's a server error. If a handler needs to answer with a status of its own, such as a `403` for a user who may not see a post, it returns `web.Abort(http.StatusForbidden)`. To learn more, check out the error handling guide's section on [HTTP errors](errors.md#http-errors). -->
クエリ失敗などのエラーを受け取ると、ハンドラーは `web.Fail(err)` を返します。Laravel はエラーをページなどのレスポンスへ [renders](errors.md) し、サーバーエラーなら報告します。閲覧権限のないユーザーへの `403` など独自のステータスには `web.Abort(http.StatusForbidden)` を返します。詳しくは [HTTP errors](errors.md#http-errors) を参照してください。

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file, such as `routes/web.go`. When a request matches the route's path, Laravel reads the request's body and calls the handler: -->
ハンドラーを書いたら `routes/web.go` などでルートから参照します。リクエストがパスに一致すると、Laravel は本文を読み込んでハンドラーを呼び出します。

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts", posts.Index).Name("posts.index")
	route.Get("/posts/{post}", posts.Show).Name("posts.show")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

<!-- A route's name lets the rest of your application link to it without repeating its path. For example, `urls.Route(r, "posts.show", "post", &post)` returns the post's URL, such as `http://example.com/posts/42`. To learn more, check out the routing guide's section on [named routes](routing.md#named-routes). -->
ルート名があれば、パスを繰り返さずに他の場所からリンクできます。例えば `urls.Route(r, "posts.show", "post", &post)` は `http://example.com/posts/42` のような URL を返します。詳しくは [named routes](routing.md#named-routes) を参照してください。

<!-- Some handlers should only run for certain users, such as a handler that creates posts, which only logged-in users should reach. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page: -->
投稿の作成など、一部のハンドラーはログイン済みユーザーなど特定のユーザーにだけ許可すべきです。実行前に検査するにはルートへ [middleware](middleware.md#assigning-middleware-to-routes) を付けます。例えば `auth.Authenticate` はゲストをログインページへ送ります。

```go
import "go.laravel.com/auth"

route.Post("/posts", posts.Store).Name("posts.store").Middleware(auth.Authenticate{})
```

<!-- Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
多くのパッケージはモデルの一覧、作成、表示、変更、削除を行う `Index`、`Create`、`Store`、`Show`、`Edit`、`Update`、`Destroy` を持ちます。個別にルートを登録せず、`route.Resource` でまとめて登録できます。詳しくは [resource routes](routing.md#resource-routes) を参照してください。

<a name="reading-the-request"></a>
<!-- ## Reading the request -->
## Reading the request

<!-- Every handler has the same signature, `func(r *web.Request) *web.Response`, and reads what it needs from `r`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, such as a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), such as when the visitor closes the page. -->
すべてのハンドラーは `func(r *web.Request) *web.Response` という署名を持ち、`r` から情報を読みます。Go の `*http.Request` を埋め込むため、`r.Header`、`r.URL`、`r.PathValue` は標準のものです。また [context](context.md) でもあるので、クエリなど待機する処理には `r` を渡してください。訪問者がページを閉じるなど、[when the request ends](context.md#when-a-request-ends) に該当するとクエリが止まります。

<!-- These are the calls handlers make most often: -->
ハンドラーでよく使う呼び出しは次のとおりです。

| 呼び出し | 戻り値 |
| --- | --- |
| `model.FromRoute[models.Post](r, "post")` | [route parameter](models.md#finding-a-model-from-a-route) が指すモデル、または `404` で応答するエラー。 |
| `r.User[models.User]()` | [logged-in user](authentication.md#retrieving-the-logged-in-user)、またはゲストなら nil。 |
| `r.Validate[NewPost]()` | 構造体へ [validated](validation.md) したリクエスト本文の入力。 |
| `r.Query[PostFilters]()` | 構造体へ解析した [query string](requests.md#query-string-input)。 |
| `r.PathValue("post")` | 文字列の [route parameter](routing.md#route-parameters)。 |
| `r.Session()` | `web` グループのリクエストの [session](session.md)。 |
| `services.From(r)` | アプリケーションの [services](#handlers-with-dependencies)。 |

<!-- Laravel reads the request's body before your handler runs, so a body that's malformed or too large fails before your code sees it. A handler may then read the user, the route's model, and the input in any order, and as often as it likes. For example, this handler, on a route behind `auth.Authenticate`, updates the logged-in user's profile from a validated form, then sends them back to the page they came from: -->
Laravel はハンドラー実行前に本文を読むため、不正な形式や大きすぎる本文はコードに届く前に失敗します。その後はユーザー、ルートのモデル、入力を任意の順序で何度でも取得できます。例えば次の `auth.Authenticate` 配下のハンドラーは、検証したフォームでユーザーのプロフィールを更新し、元のページへ戻します。

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name string `json:"name"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

func Update(r *web.Request) *web.Response {
	user := r.User[models.User]()

	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, user, db.Values{"name": form.Name}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Because the request embeds `*http.Request`, you may also call its standard methods, such as `r.FormValue`. However, prefer `r.Validate` and the input methods above to `r.FormValue` and to decoding `r.Body` yourself. The standard methods return an empty value or an error your handler must turn into a response, so a user with invalid input never sees what went wrong. With `r.Validate`, a form gets its errors back after a redirect, and a JSON client gets them as JSON. -->
`*http.Request` を埋め込むため `r.FormValue` などの標準メソッドも呼べます。ただし `r.FormValue` や `r.Body` の直接デコードより、`r.Validate` と上記の入力メソッドを推奨します。標準メソッドは空の値や、ハンドラーで応答に変換すべきエラーを返すため、ユーザーは入力の問題を確認できません。`r.Validate` ならリダイレクト後のフォームや JSON クライアントへエラーが返ります。

<a name="handlers-with-dependencies"></a>
<!-- ## Handlers with dependencies -->
## Handlers with dependencies

<!-- Many handlers need something that lives longer than a request, such as a payment provider's client or a search index. These are your application's [services](services.md). Laravel builds them from [your settings](configuration.md#your-own-settings) when your application starts, and a handler reaches them with `services.From(r)`. For example, this handler lists the user's invoices from your billing service: -->
多くのハンドラーは決済クライアントや検索インデックスなど、リクエストより長く生きる要素を必要とします。これが [services](services.md) です。Laravel は起動時に [your settings](configuration.md#your-own-settings) から作成し、ハンドラーは `services.From(r)` で取得します。次の例は請求サービスからユーザーの請求書を一覧します。

```go
package invoices

import (
	"go.laravel.com/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	invoices, err := services.From(r).Billing.Invoices(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invoices)
}
```

<!-- Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too. A package's services come from the package instead, such as `inspire.From(r)`. To learn more, check out the packages guide's section on [services](packages.md#services). -->
ミドルウェアも受け取ったリクエストで `services.From(r)` を呼びます。ハンドラー以下の関数は `ctx context.Context` を受け取り `services.From(ctx)` を使うため、ジョブやコマンドからも動作します。パッケージのサービスは `inspire.From(r)` など、そのパッケージから取得します。詳しくは [services](packages.md#services) を参照してください。

<!-- In a test, you may replace one service with a fake, such as a billing client that never charges a card. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies). -->
テストでは、課金しない決済クライアントなどの fake にサービスを置き換えられます。テストが作るアプリケーションごとに独立したサービスを持つため、後で戻す必要はありません。[replacing dependencies](testing.md#replacing-dependencies) を参照してください。

<!-- A value that belongs to a single request, such as the logged-in user, isn't a service. The request's context carries it instead. If you'd like a middleware to add a value of your own, such as the team that a subdomain names, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
ログインユーザーなど一つのリクエストに属する値はサービスではなく、リクエストのコンテキストに保持します。サブドメインが指すチームなど独自の値をミドルウェアで追加するには、[adding values of your own](context.md#adding-values-of-your-own) を参照してください。

<a name="standard-handlers"></a>
<!-- ## Standard handlers -->
## Standard handlers

<!-- Much of Go's ecosystem is written for `net/http`, and many libraries give you an `http.Handler`, such as a Prometheus metrics endpoint or a reverse proxy. To serve one from your application, mount it with `route.Handle`. The handler then answers every method on its path: -->
Go の多くのライブラリは `net/http` 向けで、Prometheus メトリクスやリバースプロキシなどの `http.Handler` を提供します。アプリケーションで提供するには `route.Handle` でマウントします。そのパスのすべてのメソッドへ応答します。

```go
import (
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"go.laravel.com/config"
	"go.laravel.com/routing"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Handle("/metrics", promhttp.Handler())
}
```

<!-- The route still runs its middleware, so you may put a standard handler behind `auth.Authenticate`. Laravel leaves the request's body unread, so the standard handler can read the body itself. -->
ルートのミドルウェアは実行されるため、標準ハンドラーにも `auth.Authenticate` を適用できます。Laravel は本文を読まず、標準ハンドラーが直接読み込めるようにします。

<!-- To mount a standard handler for one method, start the pattern with the method, as you would for an `http.ServeMux`. For example, a payment provider's library might give you a `webhook` handler for its `POST` requests: -->
一つのメソッド用にマウントするには、`http.ServeMux` と同様にパターンの先頭へメソッドを付けます。例えば決済ライブラリが `POST` 用の `webhook` ハンドラーを提供する場合があります。

```go
route.Handle("POST /webhooks/stripe", webhook)
```

<!-- Use `route.Handle` rather than `route.Post` for a standard handler, because a `route.Post` route reads a form's body before its handler runs. If you'd like to use standard middleware too, check out the middleware guide's section on [standard middleware](middleware.md#standard-middleware). -->
`route.Post` はハンドラー前にフォーム本文を読むため、標準ハンドラーには `route.Post` でなく `route.Handle` を使います。標準ミドルウェアについては [standard middleware](middleware.md#standard-middleware) を参照してください。

<!-- Your application is itself an `http.Handler`. So you may serve the value that `laravel.New` returns with your own `http.Server`, or mount your application inside a larger program. -->
アプリケーション自体も `http.Handler` です。そのため、`laravel.New` の戻り値を独自の `http.Server` で提供したり、大きなプログラム内へマウントしたりできます。
