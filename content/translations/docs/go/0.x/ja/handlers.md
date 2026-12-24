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
	posts, err := model.Query[models.Post]().Latest().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Index", inertia.Props{"posts": posts})
}

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r)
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

	return web.RedirectRoute("posts.show", &post)
}
```

<!-- Each handler reads only what it needs from the request: -->
各ハンドラは、リクエストから必要なものだけを読み取ります。

<!--
- `Show` finds the [post that the route's path names](models.md#finding-a-model-from-a-route) (like post 42 for `/posts/42`). If the route uses `{article}` instead of `{post}`, pass the name explicitly: `model.FromRoute[models.Post](r, "article")`. If no post has that ID, `web.Fail` responds with a `404` page.
- `Store` [validates](validation.md) the form's input into a `NewPost`. If the input is invalid, `web.Fail` sends the user back to the form with the errors. Otherwise, `Store` creates the post and redirects to the new post's page.
-->
- `Show`は[post that the route's path names](models.md#finding-a-model-from-a-route)を検索します（`/posts/42`の場合は投稿42など）。ルートが`{post}`ではなく`{article}`を使用する場合は、名前を明示的に渡します：`model.FromRoute[models.Post](r, "article")`。そのIDの投稿が存在しない場合、`web.Fail`は`404`ページを返します。
- `Store`はフォームの入力を`NewPost`に[validates](validation.md)します。入力が無効な場合、`web.Fail`はエラーとともにユーザーをフォームに戻します。それ以外の場合、`Store`は投稿を作成し、新しい投稿のページにリダイレクトします。

<!-- When a handler gets an error back (from a failed database query, for example), it returns `web.Fail(err)`. Laravel [renders](errors.md) the error as a response (like an error page) and reports it when it's a server error. If a handler needs to answer with a status of its own, like a `403` for a user who may not see a post, it returns `web.Abort(http.StatusForbidden)`. To learn more, check out the error handling guide's section on [HTTP errors](errors.md#http-errors). -->
ハンドラがエラーを受け取ると（データベースクエリの失敗など）、`web.Fail(err)`を返します。Laravelはエラーをレスポンス（エラーページなど）として[renders](errors.md)し、サーバーエラーの場合は報告します。投稿の閲覧が許可されていないユーザーに対する`403`など、ハンドラが独自のステータスで応答する必要がある場合は、`web.Abort(http.StatusForbidden)`を返します。詳しくは、エラー処理ガイドの[HTTP errors](errors.md#http-errors)のセクションを参照してください。

<a name="handlers-and-routes"></a>
<!-- ### Handlers and routes -->
### Handlers and routes

<!-- Once you've written a handler, point a route at it in a route file like `routes/web.go`. When a request matches the route's path, Laravel reads the request's body and calls the handler: -->
ハンドラを作成したら、`routes/web.go`などのルートファイルで、そのハンドラをルートに指定します。リクエストがルートのパスに一致すると、Laravelはリクエストボディを読み取り、ハンドラを呼び出します。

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

<!-- A route's name lets the rest of your application link to it without repeating its path. For example, `urls.Route(r, "posts.show", &post)` returns the post's URL (`http://example.com/posts/42`). -->
ルートに名前を付けると、アプリケーションの他の部分からパスを繰り返し指定せずにリンクできます。例えば、`urls.Route(r, "posts.show", &post)`は投稿のURL（`http://example.com/posts/42`）を返します。

<!-- Since `posts.show` has only one parameter, you may omit the parameter name. To name it explicitly, use `urls.Route(r, "posts.show", "post", &post)` or `web.RedirectRoute("posts.show", "post", &post)`. -->
`posts.show`にはパラメータが1つしかないため、パラメータ名を省略できます。名前を明示的に指定するには、`urls.Route(r, "posts.show", "post", &post)`または`web.RedirectRoute("posts.show", "post", &post)`を使用します。

<!-- For a route with several parameters, Laravel can match each model to its parameter by name. For example, you may link to `/users/{user}/posts/{post}` with `urls.Route(r, "users.posts.show", &user, &post)`. To learn how to name multiple parameters explicitly, check out the routing guide's section on [named routes](routing.md#named-routes). -->
複数のパラメータを持つルートでは、Laravelは各モデルを名前でパラメータに対応付けることができます。例えば、`urls.Route(r, "users.posts.show", &user, &post)`を使用して`/users/{user}/posts/{post}`にリンクできます。複数のパラメータの名前を明示的に指定する方法については、ルーティングガイドの[named routes](routing.md#named-routes)のセクションを参照してください。

<!-- Some handlers should only run for certain users, like a handler that creates posts and should only be reachable when logged in. To check the request before the handler runs, attach a [middleware](middleware.md#assigning-middleware-to-routes) to the handler's route. For example, `auth.Authenticate` redirects guests to your login page: -->
投稿を作成するハンドラで、ログイン時にのみアクセスできるようにする場合など、特定のユーザーに対してのみ実行すべきハンドラもあります。ハンドラの実行前にリクエストを確認するには、ハンドラのルートに[middleware](middleware.md#assigning-middleware-to-routes)を付けます。たとえば、`auth.Authenticate`はゲストをログインページにリダイレクトします。

```go
import "go.laravel.com/auth"

route.Post("/posts", posts.Store).Name("posts.store").Middleware(auth.Authenticate{})
```

<!-- Many packages hold the same set of handlers: `Index`, `Create`, `Store`, `Show`, `Edit`, `Update`, and `Destroy`, which list, create, show, change, and delete a model. Rather than register a route for each of them, you may register them all at once with `route.Resource`. To learn more, check out the routing guide's section on [resource routes](routing.md#resource-routes). -->
多くのパッケージはモデルの一覧、作成、表示、変更、削除を行う `Index`、`Create`、`Store`、`Show`、`Edit`、`Update`、`Destroy` を持ちます。個別にルートを登録せず、`route.Resource` でまとめて登録できます。詳しくは [resource routes](routing.md#resource-routes) を参照してください。

<a name="reading-the-request"></a>
<!-- ## Reading the request -->
## Reading the request

<!-- Every handler has the same signature, `func(r *web.Request) *web.Response`, and reads what it needs from `r`. The request embeds Go's `*http.Request`, so `r.Header`, `r.URL`, and `r.PathValue` are the standard ones you already know. The request is also a [context](context.md), so pass `r` to anything that waits, like a database query. Then the query stops [when the request ends](context.md#when-a-request-ends), for example when the visitor closes the page. -->
すべてのハンドラは同じシグネチャ`func(r *web.Request) *web.Response`を持ち、`r`から必要なものを読み取ります。リクエストにはGoの`*http.Request`が埋め込まれているため、`r.Header`、`r.URL`、`r.PathValue`は、すでにおなじみの標準のものです。リクエストは[context](context.md)でもあるため、データベースクエリなど、待機を伴う処理には`r`を渡してください。そうすると、たとえば訪問者がページを閉じたときなど、[when the request ends](context.md#when-a-request-ends)にクエリが停止します。

<!-- These are the calls handlers make most often: -->
ハンドラで最もよく使われる呼び出しは次のとおりです。

<!--
| Call | What it returns |
| --- | --- |
| `model.FromRoute[models.Post](r)` | The model that the [route parameter](models.md#finding-a-model-from-a-route) names, or an error that responds with a `404`. |
| `r.User[models.User]()` | The [logged-in user](authentication.md#retrieving-the-logged-in-user), or nil for a guest. |
| `r.Validate[NewPost]()` | The request's body input, [validated](validation.md) into your struct. |
| `r.Query[PostFilters]()` | The request's [query string](requests.md#query-string-input), parsed into your struct. |
| `r.PathValue("post")` | A [route parameter](routing.md#route-parameters), as a string. |
| `r.Session()` | The request's [session](session.md), on routes in the `web` group. |
| `services.From(r)` | Your application's [services](#handlers-with-dependencies). |
-->
| 呼び出し | 戻り値 |
| --- | --- |
| `model.FromRoute[models.Post](r)` | [route parameter](models.md#finding-a-model-from-a-route)が指定するモデル、または`404`で応答するエラー。 |
| `r.User[models.User]()` | [logged-in user](authentication.md#retrieving-the-logged-in-user)、ゲストの場合はnil。 |
| `r.Validate[NewPost]()` | リクエストのボディ入力を構造体に[validated](validation.md)したもの。 |
| `r.Query[PostFilters]()` | リクエストの[query string](requests.md#query-string-input)を解析して構造体に格納したもの。 |
| `r.PathValue("post")` | 文字列としての[route parameter](routing.md#route-parameters)。 |
| `r.Session()` | `web`グループのルートにおけるリクエストの[session](session.md)。 |
| `services.From(r)` | アプリケーションの[services](#handlers-with-dependencies)。 |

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

<!-- Because the request embeds `*http.Request`, you may also call its standard methods like `r.FormValue`. However, prefer `r.Validate` and the input methods above to `r.FormValue` and to decoding `r.Body` yourself. The standard methods return an empty value or an error your handler must turn into a response, so a user with invalid input never sees what went wrong. With `r.Validate`, a form gets its errors back after a redirect, and a JSON client gets them as JSON. -->
リクエストには `*http.Request` が埋め込まれているため、`r.FormValue` などの標準メソッドも呼び出せます。ただし、`r.FormValue` の使用や `r.Body` の手動デコードよりも、`r.Validate` と上記の入力メソッドを優先してください。標準メソッドは空の値、またはハンドラでレスポンスに変換する必要のあるエラーを返すため、不正な入力を行ったユーザーには何が問題だったのかが表示されません。`r.Validate` を使うと、フォームにはリダイレクト後にエラーが返され、JSON クライアントには JSON としてエラーが返されます。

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

<!-- Middleware call `services.From(r)` too, on the request they receive. Functions below your handlers take a `ctx context.Context` and call `services.From(ctx)`, so they work from a job or a command too. A package's services come from the package instead (`inspire.From(r)`, for example). To learn more, check out the packages guide's section on [services](packages.md#services). -->
ミドルウェアも、受け取ったリクエストに対して `services.From(r)` を呼び出します。ハンドラから呼び出される下位の関数は `ctx context.Context` を受け取り、`services.From(ctx)` を呼び出すため、ジョブやコマンドからも動作します。一方、パッケージのサービスは、そのパッケージから取得します（たとえば `inspire.From(r)`）。詳しくは、パッケージガイドの [services](packages.md#services) のセクションを参照してください。

<!-- In a test, you may replace one service with a fake, like a billing client that never charges a card. Each application your tests build has its own services, so you have nothing to swap back afterward. To learn how, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies). -->
テストでは、カードへの請求を一切行わない請求クライアントなどのフェイクに、サービスを置き換えることができます。テストで構築する各アプリケーションはそれぞれ独自のサービスを持つため、後で元に戻す必要はありません。方法については、テストガイドの [replacing dependencies](testing.md#replacing-dependencies) のセクションを参照してください。

<!-- A value that belongs to a single request (like the logged-in user) isn't a service. The request's context carries it instead. If you'd like a middleware to add a value of your own, such as the team that a subdomain names, check out the context guide's section on [adding values of your own](context.md#adding-values-of-your-own). -->
単一のリクエストに属する値（ログイン中のユーザーなど）はサービスではありません。その値はリクエストのコンテキストが保持します。サブドメインが指し示すチームなど、独自の値をミドルウェアで追加したい場合は、コンテキストガイドの [adding values of your own](context.md#adding-values-of-your-own) のセクションを参照してください。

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
ルートのミドルウェアは引き続き実行されるため、`auth.Authenticate` の後に標準ハンドラーを配置できます。Laravelはリクエストボディを読み取らずに残すため、標準ハンドラーが自分でボディを読み取れます。

<!-- To mount a standard handler for one method, start the pattern with the method, as you would for an `http.ServeMux`. For example, a payment provider's library might give you a `webhook` handler for its `POST` requests: -->
一つのメソッド用にマウントするには、`http.ServeMux` と同様にパターンの先頭へメソッドを付けます。例えば決済ライブラリが `POST` 用の `webhook` ハンドラーを提供する場合があります。

```go
route.Handle("POST /webhooks/stripe", webhook)
```

<!-- Use `route.Handle` rather than `route.Post` for a standard handler, because a `route.Post` route reads a form's body before its handler runs. If you'd like to use standard middleware too, check out the middleware guide's section on [standard middleware](middleware.md#standard-middleware). -->
`route.Post` はハンドラー前にフォーム本文を読むため、標準ハンドラーには `route.Post` でなく `route.Handle` を使います。標準ミドルウェアについては [standard middleware](middleware.md#standard-middleware) を参照してください。

<!-- Your application is itself an `http.Handler`. So you may serve the value that `laravel.New` returns with your own `http.Server`, or mount your application inside a larger program. -->
アプリケーション自体も `http.Handler` です。そのため、`laravel.New` の戻り値を独自の `http.Server` で提供したり、大きなプログラム内へマウントしたりできます。
