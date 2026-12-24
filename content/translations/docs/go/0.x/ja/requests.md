<!-- # Requests -->
# Requests

- [Introduction](#introduction)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Query string input](#query-string-input)
    - [The raw body and JSON](#the-raw-body-and-json)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Typed, validated input](#typed-validated-input)
- [Input in middleware](#input-in-middleware)
    - [Transforming input](#transforming-input)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `web.Request` lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, and an API endpoint might read the JSON its client sent. -->
Laravel の `web.Request` を使うと、アプリケーションが現在処理している HTTP リクエストを扱えます。リクエストの URL、ヘッダー、Cookie に加え、クライアントが送信した入力やファイルを読み取れます。たとえば、登録フォームのハンドラーはユーザーが入力した名前とメールアドレスを読み取り、API エンドポイントはクライアントが送信した JSON を読み取れます。

<!-- For most forms and API endpoints, you won't need to read fields one at a time. Instead, you may describe the input you expect as a struct, and Laravel fills the struct and validates the input for you. -->
ほとんどのフォームや API エンドポイントでは、フィールドを一つずつ読み取る必要はありません。期待する入力を構造体で定義すれば、Laravel が構造体に値を設定し、入力をバリデーションします。

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Every [handler](handlers.md) and [middleware](middleware.md) receives the current request as its first argument, so you read headers, cookies, route parameters, and input from `r`: -->
すべての [handler](handlers.md) と [middleware](middleware.md) は第 1 引数に現在のリクエストを受け取るため、`r` からヘッダー、Cookie、ルートパラメーター、入力を読み取ります。

```go
package users

import (
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	id := r.PathValue("user")
	agent := r.Header.Get("User-Agent")

	// ...
	return web.Text(id + " (" + agent + ")")
}
```

<!-- Laravel reads the request's body before your handler runs, so JSON and form input are ready to use. A `web.Request` embeds Go's `*http.Request`, so the fields and methods you know from `net/http` keep their usual names, including `r.Method`, `r.URL`, `r.Header`, and `r.PathValue`. If a library takes a standard request, you may pass it `r.Request`. -->
Laravelはハンドラーが実行される前にリクエストのボディを読み取るため、JSONやフォームの入力をすぐに利用できます。`web.Request`にはGoの`*http.Request`が埋め込まれているため、`net/http`でおなじみのフィールドやメソッドは、`r.Method`、`r.URL`、`r.Header`、`r.PathValue`を含め、通常どおりの名前で利用できます。ライブラリが標準のリクエストを受け取る場合は、`r.Request`を渡せます。

<!-- The request is also a `context.Context`. When you run a query, call the cache, or call a function of your own that takes a `ctx`, pass `r` itself. -->
リクエストは`context.Context`でもあります。クエリの実行、キャッシュの呼び出し、または`ctx`を受け取る自作の関数の呼び出しでは、`r`自体を渡してください。

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path, or build a link from its full URL. The path and the method are fields of the standard request, and the request provides several methods for reading its URL and host: -->
ハンドラーでは、リクエストの送信先を知る必要がよくあります。たとえば、リクエストのパスに基づいてナビゲーションで現在のページを強調表示したり、完全な URL からリンクを作成したりできます。パスとメソッドは標準のリクエストのフィールドであり、リクエストには URL やホストを読み取るメソッドもいくつかあります。

```go
import "net/http"

r.URL.Path     // "/users/1"
r.FullURL()    // "https://example.com/users/1?tab=posts"
r.Root()       // "https://example.com"
r.Host         // "example.com", with the port when the URL has one
r.Hostname()   // "example.com", without the port
r.IsSecure()   // Whether it was made over HTTPS
r.IP()         // The client's IP address, such as "203.0.113.5"
r.IPNetwork()  // The IPv4 address or IPv6 network, such as "2001:db8::/64"

if r.Method == http.MethodPost {
	// ...
}
```

<!-- To check whether the path matches a pattern, use `r.Is`. A `*` matches any part of the path, so `admin/*` matches `/admin/users` and `/admin/users/1`. If you pass several patterns, `r.Is` returns `true` when the path matches any of them: -->
パスがパターンに一致するかを確認するには、`r.Is` を使います。`*` はパスの任意の部分に一致するため、`admin/*` は `/admin/users` や `/admin/users/1` に一致します。複数のパターンを渡すと、いずれかにパスが一致した場合に `r.Is` が `true` を返します。

```go
if r.Is("admin/*") {
	// ...
}
```

<!-- If your application runs behind a load balancer, `r.IP`, `r.Host`, and `r.IsSecure` describe the load balancer's request to your application, not the client's original request. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), they describe the client's request instead. -->
アプリケーションがロードバランサーの背後で動作している場合、`r.IP`、`r.Host`、`r.IsSecure`は、クライアントの元のリクエストではなく、ロードバランサーからアプリケーションへのリクエストを表します。[trust the load balancer as a proxy](middleware.md#trusting-proxies)と、これらは代わりにクライアントのリクエストを表すようになります。

<!-- Sometimes you'll want to link to the current page with a different query string, for example when sorting a list or moving between pages. Use `r.FullURLWithQuery` to add or replace query parameters, and `r.FullURLWithoutQuery` to remove them. For example, on `https://example.com/users?page=2`: -->
リストの並べ替えやページ間の移動などで、クエリ文字列を変更して現在のページへのリンクを作成したい場合があります。クエリパラメーターの追加や置き換えには`r.FullURLWithQuery`を、削除には`r.FullURLWithoutQuery`を使用してください。たとえば、`https://example.com/users?page=2`では次のようになります。

```go
import "net/url"

r.FullURLWithQuery(url.Values{"sort": {"name"}}) // "https://example.com/users?page=2&sort=name"
r.FullURLWithoutQuery("page")                    // "https://example.com/users"
```

<!-- To read a route parameter like `{user}` in `/users/{user}`, use `r.PathValue` or `r.PathInt`. To learn more about route parameters, or about checking which route matched the request with `r.RouteIs`, check out the routing guide's sections on [route parameters](routing.md#route-parameters) and [accessing the current route](routing.md#accessing-the-current-route). -->
`/users/{user}`内の`{user}`のようなルートパラメーターを読み取るには、`r.PathValue`または`r.PathInt`を使用してください。ルートパラメーターや、`r.RouteIs`を使ってリクエストに一致したルートを確認する方法について詳しくは、ルーティングガイドの[route parameters](routing.md#route-parameters)と[accessing the current route](routing.md#accessing-the-current-route)のセクションを参照してください。

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent, like the browser's `User-Agent`, use the standard `r.Header.Get`. It returns `""` when the client didn't send the header. If your API authenticates clients with tokens, `r.BearerToken` reads the token from an `Authorization: Bearer` header, and also returns `""` when there is none: -->
ブラウザーの`User-Agent`など、クライアントが送信したヘッダーを読み取るには、標準の`r.Header.Get`を使用してください。クライアントがそのヘッダーを送信していない場合は、`""`を返します。APIがトークンでクライアントを認証する場合、`r.BearerToken`は`Authorization: Bearer`ヘッダーからトークンを読み取り、トークンがない場合も`""`を返します。

```go
agent := r.Header.Get("User-Agent")

token := r.BearerToken()
```

<!-- Sometimes you'll need every header the client sent, such as to log what a webhook provider sends you while you set up its integration. `r.Header` is a standard `http.Header`, a map from each header's name to its values, so you may loop over it: -->
Webhook 連携を設定する際にプロバイダーから送られる内容を記録するなど、クライアントが送信したすべてのヘッダーが必要になることがあります。`r.Header` は、各ヘッダー名をその値に対応付けるマップである標準の `http.Header` なので、ループで走査できます。

```go
import "log/slog"

for name, values := range r.Header {
	slog.InfoContext(r, "Webhook header.", "header", name, "values", values)
}
```

<!-- A client may send several values for one header name, like an `Accept` header sent more than once. `r.Header.Get` returns only the first value. To read all of them, use `r.Header.Values`: -->
`Accept`ヘッダーを複数回送信する場合など、クライアントは1つのヘッダー名に対して複数の値を送信することがあります。`r.Header.Get`は最初の値だけを返します。すべての値を読み取るには、`r.Header.Values`を使用してください。

```go
for _, value := range r.Header.Values("Accept") {
	// ...
}
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
1つのURLで、HTMLを求めるブラウザーやJSONを求めるスクリプトなど複数種のクライアントに対応する場合があります。各クライアントは処理可能なレスポンス型を `Accept` ヘッダーに列挙し、リクエストにはその一覧を読むメソッドがあります。

<!-- To check whether the client accepts a type at all, use `r.Accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
クライアントが特定の型を受け入れるかを確認するには、`r.Accepts` を使います。たとえば、レポートの CSV エクスポートを提供する前に、クライアントが CSV を受信できるか確認できます。

```go
if r.Accepts("text/csv") {
	// Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `r.Prefers`. It follows the order and quality values in the client's `Accept` header, and returns `""` when the client accepts none of your types. A request without an `Accept` header prefers the first type you list. For example, this handler serves a documentation page as Markdown to AI agents that ask for Markdown, and as HTML to browsers: -->
クライアントが優先する形式で応答するには、提供する型を `r.Prefers` に渡します。このメソッドはクライアントの `Accept` ヘッダーの順序と品質値に従い、提供する型がどれも受け入れられない場合は `""` を返します。`Accept` ヘッダーのないリクエストでは、最初に指定した型が優先されます。たとえば、次のハンドラーは、Markdown を要求する AI エージェントにはドキュメントページを Markdown で、ブラウザーには HTML で提供します。

```go
package docs

import "go.laravel.com/web"

func Show(r *web.Request) *web.Response {
	markdown := "# Installation\n\nRun `laravel new example-app`."

	if r.Prefers("text/html", "text/markdown") == "text/markdown" {
		return web.Text(markdown).WithHeader("Content-Type", "text/markdown")
	}

	return web.View("docs.page", map[string]any{"markdown": markdown})
}
```

<!-- If you only need to know whether to answer with JSON, use `r.ExpectsJSON`. It returns `true` for every request to a route in `routes/api.go`, even when an API client like `curl` sends no `Accept` header, and for any request whose `Accept` header prefers JSON. Laravel makes the same check when it decides whether to render an error as JSON, so use `ExpectsJSON` for a handler that you register in both `routes/web.go` and `routes/api.go`. For example, this handler returns the posts as JSON to API clients, and as a page to everyone else: -->
JSONで応答するかどうかだけを知りたい場合は、`r.ExpectsJSON`を使用してください。`routes/api.go`内のルートへのすべてのリクエストに対して、`curl`のようなAPIクライアントが`Accept`ヘッダーを送信しない場合でも、`true`を返します。また、`Accept`ヘッダーでJSONを優先するすべてのリクエストに対しても同じ値を返します。LaravelはエラーをJSONとして表示するかどうかを判断する際にも同じ確認を行うため、`routes/web.go`と`routes/api.go`の両方に登録するハンドラーでは`ExpectsJSON`を使用してください。たとえば、次のハンドラーは、APIクライアントには投稿をJSONとして返し、それ以外にはページとして返します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	if r.ExpectsJSON() {
		return web.JSON(posts)
	}

	return web.View("posts.index", posts)
}
```

<!-- Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. These requests carry a `Sec-Purpose: prefetch` or `Purpose: prefetch` header, and `r.IsPrefetch` returns `true` for them. The user may never see a prefetched page, so skip side effects like counting a page view: -->
ブラウザや、Inertiaを含む一部のフロントエンドライブラリは、ユーザーがリンクをクリックする前にページを読み込むことができるため、クリックするとすぐにページが表示されます。これらのリクエストには`Sec-Purpose: prefetch`または`Purpose: prefetch`ヘッダーが含まれ、`r.IsPrefetch`はこれらに対して`true`を返します。ユーザーがプリフェッチされたページを一度も見ない場合もあるため、ページビューのカウントなどの副作用はスキップしてください:

```go
if !r.IsPrefetch() {
	// Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie's value (for example, the color theme a user picked), use `r.CookieValue`. It returns `""` when the browser didn't send the cookie, so you may pair it with `cmp.Or` for a default: -->
Cookieの値（たとえば、ユーザーが選択したカラーテーマ）を読み取るには、`r.CookieValue`を使用します。ブラウザがCookieを送信しなかった場合は`""`を返すため、`cmp.Or`と組み合わせてデフォルト値を指定できます:

```go
theme := cmp.Or(r.CookieValue("theme"), "light")
```

<!-- To inspect the `*http.Cookie` itself or tell an empty cookie from a missing one, use `r.Cookie`, which returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
`*http.Cookie` 自体を調べたり、空の Cookie と存在しない Cookie を区別したりするには、`r.Cookie` を使います。ブラウザーが Cookie を送信していない場合は `http.ErrNoCookie` を返します。

```go
if c, err := r.Cookie("theme"); err == nil {
	// ...
}
```

<!-- On routes in the `web` middleware group, Laravel encrypts your cookies, so `r.CookieValue` and `c.Value` hold the decrypted value. If the browser changed the cookie's value, `r.CookieValue` returns `""` and `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
`web` ミドルウェアグループのルートでは Laravel が Cookie を暗号化するため、`r.CookieValue` と `c.Value` には復号された値が入ります。ブラウザーが Cookie の値を変更した場合、送信されなかった場合と同様に、`r.CookieValue` は `""`、`r.Cookie` は `http.ErrNoCookie` を返します。Cookie の設定と削除については、Cookie ガイドの [sending cookies](cookies.md#sending-cookies) を参照してください。

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- A request's body input comes from a JSON object, a URL-encoded form, or a `multipart/form-data` body. You read body input by defining a struct with `json` tags for the fields you expect, so your handler only sees what it asks for and query string parameters can't bleed into form or JSON bodies. When those fields need validation rules such as a maximum length, use [`r.Validate`](#typed-validated-input). When you don't need validation rules, decode the body directly with `r.Bind`: -->
リクエストボディの入力は、JSON オブジェクト、URL エンコードされたフォーム、または `multipart/form-data` ボディから取得します。期待するフィールドに `json` タグを付けた構造体を定義して、ボディの入力を読み取ります。そのため、ハンドラーは指定したフィールドだけを参照し、クエリ文字列のパラメーターがフォームや JSON ボディに混入することはありません。最大長などのバリデーションルールが必要な場合は、[`r.Validate`](#typed-validated-input) を使います。ルールが不要な場合は、`r.Bind` でボディを直接デコードしてください。

```go
package users

import "go.laravel.com/web"

type newUser struct {
	Name      string   `json:"name"`
	Email     string   `json:"email"`
	Roles     []string `json:"roles"`
	Subscribe bool     `json:"subscribe"`
}

func Store(r *web.Request) *web.Response {
	input, err := r.Bind[newUser]()
	if err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- `r.Bind` reads form text as whatever type the field asks for. For example, `age=42` fills an `int`, and a checked checkbox's `on` fills a `bool` with `true`. Nested form fields fill nested structs and slices, so `address[city]` fills the `City` field of an `Address` struct, and `items[0][sku]` fills the `SKU` of the first item in an `Items` slice. If the request doesn't send a field, the struct's field keeps its zero value. If you need to bind into an already-populated struct, call `r.BindInto(&input)`. -->
`r.Bind`は、フォームのテキストをフィールドが要求する型として読み取ります。たとえば、`age=42`は`int`に値を設定し、チェックされたチェックボックスの`on`は`bool`に`true`を設定します。ネストされたフォームフィールドは、ネストされた構造体やスライスに値を設定するため、`address[city]`は`Address`構造体の`City`フィールドに値を設定し、`items[0][sku]`は`Items`スライスの最初の要素の`SKU`に値を設定します。リクエストでフィールドが送信されない場合、構造体のフィールドはゼロ値を保持します。すでに値が設定された構造体にバインドする必要がある場合は、`r.BindInto(&input)`を呼び出してください。

<!-- If a value doesn't fit the field's type (like `age=abc`), `r.Bind` returns an [invalid input](errors.md#invalid-input) error that names every wrong field with a message like "The age field must be an integer." Pass the error to `web.Fail` as it is, and Laravel responds as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. To change a message or give a field a friendlier name, use [`r.Validate`](#typed-validated-input) instead. -->
値がフィールドの型に合わない場合（`age=abc`など）、`r.Bind`は「The age field must be an integer.」のようなメッセージで、不正なフィールドをすべて示す[invalid input](errors.md#invalid-input)エラーを返します。このエラーをそのまま`web.Fail`に渡すと、Laravelはバリデーション失敗時と同様に応答します。ブラウザをフォームにリダイレクトし、その他のクライアントには`422`レスポンスを返します。メッセージを変更したり、フィールドにわかりやすい名前を付けたりするには、代わりに[`r.Validate`](#typed-validated-input)を使用してください。

<!-- Laravel's default middleware trim whitespace from every string of input except passwords, and turn empty strings into `nil`, so a field the user left blank reads as missing. They do this for the query string and the body alike. To learn more about turning either one off or exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravelのデフォルトのミドルウェアは、パスワードを除くすべての入力文字列の前後の空白を削除し、空文字列を`nil`に変換するため、ユーザーが空欄にしたフィールドは未指定として読み取られます。クエリ文字列とボディの両方に対して、この処理が行われます。どちらかの処理を無効にする方法や、フィールドを対象から除外する方法については、ミドルウェアガイドの[customizing the defaults](middleware.md#customizing-the-defaults)のセクションを参照してください。

<a name="query-string-input"></a>
<!-- ### Query string input -->
### Query string input

<!-- A search or listing page usually reads its filters from the query string, like `/products?status=archived&max_price=50`. Describe the parameters as a struct with `json` tags and call `r.Query` or `r.QueryInto`. They read only the query string, ignoring any body the request has, and parse text into dates, numbers, slices, and other typed fields: -->
検索ページや一覧ページは通常、`/products?status=archived&max_price=50`のようなクエリ文字列からフィルターを読み取ります。`json`タグを付けた構造体としてパラメーターを定義し、`r.Query`または`r.QueryInto`を呼び出してください。これらはクエリ文字列のみを読み取り、リクエストのボディは無視して、テキストを日付、数値、スライス、その他の型付きフィールドに解析します:

```go
package products

import (
	"fmt"

	"go.laravel.com/date"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type ProductFilters struct {
	Q        string     `json:"q"`
	Page     int        `json:"page"`
	Status   string     `json:"status"`
	MaxPrice *float64   `json:"max_price"`
	Since    *date.Date `json:"since"`
}

func (f *ProductFilters) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Page, rule.Min(1)),
		rule.Field(&f.Status, rule.In("active", "archived")),
	)
}

func Index(r *web.Request) *web.Response {
	filters := ProductFilters{Page: 1}
	if err := r.QueryInto(&filters); err != nil {
		return web.Fail(err)
	}

	// List the products...

	return web.Text(fmt.Sprintf("Page %d for %q", filters.Page, filters.Q))
}
```

<!-- `r.Query` and `r.QueryInto` are lenient for optional fields. When a visitor submits a blank search form (`?q=&page=`) or opens a stale bookmark (`?status=deleted&page=abc&page=0`), Laravel drops the bad parameter and keeps the field's zero value (or its starting value in `r.QueryInto`, like `Page: 1` above) instead of failing the page. -->
`r.Query`と`r.QueryInto`は、省略可能なフィールドを寛容に扱います。訪問者が空の検索フォーム（`?q=&page=`）を送信したり、古いブックマーク（`?status=deleted&page=abc&page=0`）を開いたりすると、Laravelはページをエラーにする代わりに、不正なパラメーターを破棄し、フィールドのゼロ値（または、上記の`Page: 1`のように、`r.QueryInto`での初期値）を保持します。

<!-- When a query parameter is required (like `code` and `state` on an OAuth callback), add `rule.Required` in `Rules()`. If a required parameter is missing, blank, or invalid, `r.Query` returns a `400 Bad Request` error wrapping `*web.InputError`: API clients receive a `400` JSON response listing each field's errors, and browsers receive a `400` error page rather than a redirect: -->
クエリパラメーターが必須の場合（OAuthコールバックの`code`や`state`など）、`Rules()`に`rule.Required`を追加してください。必須パラメーターが未指定、空、または不正な場合、`r.Query`は`*web.InputError`をラップした`400 Bad Request`エラーを返します。APIクライアントは各フィールドのエラーを列挙した`400`のJSONレスポンスを受け取り、ブラウザはリダイレクトではなく`400`のエラーページを受け取ります:

```go
type OAuthCallback struct {
	Code  string `json:"code"`
	State string `json:"state"`
}

func (f *OAuthCallback) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Code, rule.Required),
		rule.Field(&f.State, rule.Required),
	)
}

func Callback(r *web.Request) *web.Response {
	params, err := r.Query[OAuthCallback]()
	if err != nil {
		return web.Fail(err)
	}

	// Exchange params.Code and verify params.State...
	return web.Redirect("/")
}
```

<a name="the-raw-body-and-json"></a>
<!-- ### The raw body and JSON -->
### The raw body and JSON

<!-- `r.Validate` and `r.Bind` only read named fields, so they can't read a JSON body whose top level is an array or a single value, for example `[{"sku": "A-1", "quantity": 2}]`. To decode the JSON body directly into any type, call `r.JSON[T]()`, which returns a `400` error for empty or malformed JSON and leaves `r.Body` readable again (use `r.JSONInto(&dst)` to decode into an existing value): -->
`r.Validate` と `r.Bind` は名前付きフィールドのみを読み取るため、`[{"sku": "A-1", "quantity": 2}]` のようにトップレベルが配列や単一の値である JSON ボディは読み取れません。JSON ボディを任意の型に直接デコードするには、`r.JSON[T]()` を呼び出します。JSON が空または不正な形式の場合は `400` エラーを返し、`r.Body` を再び読み取れる状態にします（既存の値にデコードするには `r.JSONInto(&dst)` を使用します）。

```go
package orders

import (
	"fmt"

	"go.laravel.com/web"
)

type item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func Import(r *web.Request) *web.Response {
	items, err := r.JSON[[]item]()
	if err != nil {
		return web.Fail(err)
	}

	// Import the items...

	return web.Text(fmt.Sprintf("Imported %d items", len(items)))
}
```

<!-- Sometimes you need the exact bytes the client sent, for example to verify the signature on a webhook from Stripe. Laravel reads a form or JSON body before your handler runs, but leaves the body's bytes in place, so you may read `r.Body` as you would in any Go program. It holds the body exactly as the client sent it, before Laravel trims any whitespace. For a JSON body, that's the JSON text (`{"name":"  Taylor  "}`). For a URL-encoded form, it's the encoded text (`name=++Taylor++`). For a `multipart/form-data` body, `r.Body` is empty, because Laravel saves uploaded files to disk as it reads the body rather than keeping the body in memory: -->
Stripe からの Webhook の署名を検証する場合など、クライアントが送信した正確なバイト列が必要になることがあります。Laravel はハンドラーの実行前にフォームまたは JSON ボディを読み取りますが、ボディのバイト列は保持するため、通常の Go プログラムと同じように `r.Body` を読み取れます。そこには、Laravel が空白を除去する前の、クライアントが送信したとおりのボディが保持されています。JSON ボディの場合は JSON テキスト（`{"name":"  Taylor  "}`）、URL エンコードされたフォームの場合はエンコードされたテキスト（`name=++Taylor++`）です。`multipart/form-data` ボディの場合、Laravel はボディをメモリに保持せず、読み取りながらアップロードされたファイルをディスクに保存するため、`r.Body` は空になります。

```go
import "io"

payload, err := io.ReadAll(r.Body)
if err != nil {
	return web.Fail(err)
}

signature := r.Header.Get("Stripe-Signature")

// Verify the signature against the payload...
```

<a name="old-input"></a>
<!-- ### Old input -->
### Old input

<!-- When a form fails validation, Laravel flashes the form's input to the [session](session.md#flash-data), so you can fill the form back in with what the user typed. Your views usually read this old input with `old`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
フォームのバリデーションが失敗すると、Laravel はフォームの入力を [session](session.md#flash-data) にフラッシュデータとして保存し、ユーザーが入力した値でフォームを再入力できるようにします。ビューでは通常、`old` でこの以前の入力を読み取ります。詳しくは、テンプレートガイドの [validation errors and old input](templates.md#validation-errors-and-old-input) を参照してください。

<!-- If you'd like to read old input in a handler instead, use the session's `OldInput` method. It returns the field's value and whether the old input had the field: -->
ハンドラーで以前の入力を読み取るには、セッションの `OldInput` メソッドを使います。フィールドの値と、以前の入力にそのフィールドが存在したかどうかを返します。

```go
email, ok := r.Session().OldInput("email")
```

<!-- To flash input yourself (for example, after a check of your own fails), redirect back with the request's input. Laravel never keeps the `password`, `password_confirmation`, and `current_password` fields in old input: -->
入力を自分でフラッシュデータとして保存するには（たとえば、独自のチェックに失敗した場合）、リクエストの入力を伴って元のページにリダイレクトします。Laravel は、`password`、`password_confirmation`、`current_password` フィールドを以前の入力に保持することはありません。

```go
return web.Back().WithInput()
```

<!--
> [!NOTE]
> If your application uses [Inertia](inertia.md), you don't need old input. Inertia forms keep the user's input in the browser.
-->
> [!NOTE]
> アプリケーションで [Inertia](inertia.md) を使用している場合、以前の入力は必要ありません。Inertia のフォームはユーザーの入力をブラウザー内に保持します。

<a name="files"></a>
<!-- ## Files -->
## Files

<a name="retrieving-uploaded-files"></a>
<!-- ### Retrieving uploaded files -->
### Retrieving uploaded files

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, so the form needs `enctype="multipart/form-data"`. Declare each upload as a `*web.Upload` field (or `[]*web.Upload` for a multi-file input like `<input type="file" name="photos[]" multiple>`) on your input struct and read it with `r.Validate` or `r.Bind`. A `*web.Upload` field is `nil` when the user didn't choose a file: -->
ユーザーがアバターをアップロードしたり、投稿に写真を添付したりすると、ファイルは `multipart/form-data` ボディで届くため、フォームには `enctype="multipart/form-data"` が必要です。入力構造体で各アップロードを `*web.Upload` フィールド（`<input type="file" name="photos[]" multiple>` のような複数ファイルの入力には `[]*web.Upload`）として宣言し、`r.Validate` または `r.Bind` で読み取ります。ユーザーがファイルを選択しなかった場合、`*web.Upload` フィールドは `nil` になります。

```go
package avatars

import "go.laravel.com/web"

type UpdateAvatar struct {
	Avatar *web.Upload   `json:"avatar"`
	Photos []*web.Upload `json:"photos"`
}

func Update(r *web.Request) *web.Response {
	form, err := r.Bind[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	if form.Avatar != nil {
		// ...
	}

	for _, photo := range form.Photos {
		// ...
	}

	return web.Back()
}
```

<!-- To check a file's type and size before you use it, add file rules in `Rules()` and call `r.Validate`. To learn more, check out the validation guide's section on [validating files](validation.md#files). -->
ファイルを使用する前に種類とサイズを確認するには、`Rules()` にファイルのルールを追加し、`r.Validate` を呼び出します。詳しくは、バリデーションガイドの [validating files](validation.md#files) のセクションを参照してください。

<!-- By default, a form with uploads may be up to 16 MiB, and may upload at most 20 files. If a route accepts larger files, raise its limit with `Limits`, for example `.Limits(web.Limits{Uploads: 100 << 20})` for 100 MiB. To allow more files, set the `SERVER_MAX_FILE_UPLOADS` environment variable. A form over either limit gets a `413` response before your handler runs. To learn more, check out the routing guide's section on [request limits](routing.md#request-limits). -->
デフォルトでは、アップロードを含むフォームのサイズは最大 16 MiB、アップロードできるファイル数は最大 20 個です。ルートでより大きなファイルを受け付ける場合は、`Limits` で制限を引き上げます。たとえば、100 MiB にするには `.Limits(web.Limits{Uploads: 100 << 20})` を指定します。より多くのファイルを許可するには、環境変数 `SERVER_MAX_FILE_UPLOADS` を設定します。いずれかの制限を超えたフォームには、ハンドラーが実行される前に `413` レスポンスが返されます。詳しくは、ルーティングガイドの [request limits](routing.md#request-limits) のセクションを参照してください。

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- A `*web.Upload` tells you about the file the user uploaded, including its size and type: -->
`*web.Upload` は、サイズや種類など、ユーザーがアップロードしたファイルについての情報を提供します。

```go
avatar.Name          // "Taylor's photo.PNG"
avatar.Size          // In bytes
avatar.ContentType() // "image/png"
avatar.Extension()   // "png"
```

<!-- Laravel determines `ContentType` and `Extension` by reading the file's own bytes, not by trusting the name the user gave it. So decide what to accept from `ContentType`. When Laravel can't recognize a file's type, `ContentType` returns `application/octet-stream` and `Extension` returns `""`. -->
Laravel はユーザーが付けた名前を信用せず、ファイル自体のバイト列を読んで `ContentType` と `Extension` を決定します。そのため、受け入れるファイルは `ContentType` で判断してください。ファイルの型を認識できない場合、`ContentType` は `application/octet-stream`、`Extension` は `""` を返します。

<!--
> [!WARNING]
> `Name` is the name the user's browser sent, with any directory removed. Never trust it to decide what a file is, and never use it as a path.
-->
> [!WARNING]
> `Name` は、ユーザーのブラウザーが送信した名前からディレクトリ部分を取り除いたものです。ファイルの種類を判断するためにこの名前を決して信用せず、パスとしても決して使用しないでください。

<!-- Sometimes you'll want to read an uploaded file's contents yourself, such as to import the contacts in a CSV file. Laravel saves each upload to a temporary file, and `Open` opens that file for reading. For example, this handler reads an uploaded CSV file one row at a time, so even a large file never sits in memory all at once, and adds each row to a `contacts` table: -->
CSV ファイルから連絡先をインポートする場合など、アップロードしたファイルの内容を自分で読むことがあります。Laravel は各アップロードを一時ファイルに保存し、`Open` はそのファイルを読み取り用に開きます。たとえば、次のハンドラーはアップロードされた CSV ファイルを 1 行ずつ読み、各行を `contacts` テーブルに追加します。そのため、大きなファイルでも全体を一度にメモリに保持しません。

```go
package contacts

import (
	"encoding/csv"
	"errors"
	"io"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/web"
)

func Import(r *web.Request) *web.Response {
	var form struct {
		Contacts *web.Upload `json:"contacts"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if form.Contacts == nil {
		return web.Abortf(http.StatusUnprocessableEntity, "Choose a CSV file to import.")
	}

	file, err := form.Contacts.Open()
	if err != nil {
		return web.Fail(err)
	}
	defer file.Close()

	rows := csv.NewReader(file)
	rows.FieldsPerRecord = 2

	for {
		row, err := rows.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return web.Abortf(
				http.StatusUnprocessableEntity,
				"Each row needs a name and an email address.",
			)
		}

		contact := db.Values{"name": row[0], "email": row[1]}
		if err := db.Table("contacts").Insert(r, contact); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- If a library reads the file itself, such as an image processor that takes a file name, pass it `Path`, which returns where the temporary file is: -->
ファイル名を受け取る画像処理ライブラリなど、ライブラリがファイルを直接読む場合は、一時ファイルの場所を返す `Path` を渡してください。

```go
path := upload.Path()
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel saves each upload in a temporary file, and deletes it once the response has been sent. To keep an upload, store it on one of your [storage disks](filesystem.md) with `Store` before your handler returns. Pass the request, the disk, and the directory to store the file in, and Laravel gives the file a unique, randomly generated name with the right extension: -->
Laravel は各アップロードを一時ファイルに保存し、レスポンスの送信後に削除します。アップロードを保持するには、ハンドラーが戻る前に `Store` で [storage disks](filesystem.md) のいずれかに保存してください。リクエスト、ディスク、保存先ディレクトリを渡すと、Laravel は適切な拡張子を持つ一意のランダムな名前をファイルに付けます。

```go
import "go.laravel.com/storage"

path, err := avatar.Store(r, storage.Use("public"), "avatars")
```

<!-- `Store` returns the file's path on the disk, which you may save in your database to find the file again later. -->
`Store` はディスク上のファイルのパスを返します。このパスをデータベースに保存すれば、後でファイルを再び見つけられます。

<!-- If you'd like to choose the file's name yourself, use `StoreAs` and pass the name after the directory: -->
ファイル名を自分で決めるには、`StoreAs` を使い、ディレクトリの後に名前を渡します。

```go
path, err := avatar.StoreAs(r, storage.Use("public"), "avatars", "profile.png")
```

<!-- To learn more about storing uploads, including validating an upload first, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
アップロードしたファイルを先に検証する方法など、アップロードしたファイルの保存について詳しくは、ファイルストレージガイドの [file uploads](filesystem.md#file-uploads) のセクションを参照してください。

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's input as a type of your own, describe the fields in a struct with `json` tags, give the struct a `Rules` method, and call `r.Validate` in your handler. For example, this handler receives a new user's name and email address: -->
フォームの入力を独自の型で受け取るには、`json` タグ付きの構造体でフィールドを定義し、構造体に `Rules` メソッドを追加して、ハンドラーで `r.Validate` を呼び出します。たとえば、次のハンドラーは新しいユーザーの名前とメールアドレスを受け取ります。

```go
package users

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type NewUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (f *NewUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(100)),
		rule.Field(&f.Email, rule.Required, rule.Email),
	)
}

func Store(r *web.Request) *web.Response {
	user, err := r.Validate[NewUser]()
	if err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- When the input passes its rules, `Validate` fills the struct and your handler carries on. Otherwise, pass the error to `web.Fail` as it is. Laravel redirects a browser back to the form with the errors and the input the user typed, and gives an API client a `422` JSON response that lists the errors. To learn more about the rules you may use, check out the [validation guide](validation.md). -->
入力がルールを満たすと、`Validate` が構造体に値を設定し、ハンドラーは処理を続けます。満たさない場合は、エラーをそのまま `web.Fail` に渡してください。Laravel はエラーとユーザーが入力した値とともにブラウザーをフォームへリダイレクトし、API クライアントにはエラー一覧を含む `422` JSON レスポンスを返します。使用できるルールについては、[validation guide](validation.md) を参照してください。

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- [Middleware](middleware.md) receive the request too, and read input with the same methods as handlers. The first call to `r.Bind` or `r.Validate` reads the body, so a route middleware sees the fields of a form or JSON body as a handler does. For example, this middleware logs the email address of every login attempt: -->
[Middleware](middleware.md) もリクエストを受け取り、ハンドラーと同じメソッドで入力を読み取ります。`r.Bind` または `r.Validate` の最初の呼び出しでボディを読み込むため、ルートミドルウェアもハンドラーと同様にフォームや JSON ボディのフィールドを参照できます。たとえば、次のミドルウェアはすべてのログイン試行のメールアドレスを記録します。

```go
package auth

import (
	"log/slog"

	"go.laravel.com/web"
)

type LogLoginAttempts struct{}

func (LogLoginAttempts) Handle(r *web.Request, next web.Next) *web.Response {
	var form struct {
		Email string `json:"email"`
	}
	if err := r.BindInto(&form); err == nil && form.Email != "" {
		slog.InfoContext(r, "Login attempt.", "email", form.Email)
	}

	return next(r)
}
```

<!-- Read body input only in middleware you attach to routes or groups. A [global middleware](middleware.md#global-middleware) runs before Laravel applies the route's [request limits](routing.md#request-limits), so reading body input there would hold every route to the default limits. To normalize input in a global middleware without forcing the body to load, use [`r.Transform`](#transforming-input). -->
ボディの入力は、ルートやグループに接続したミドルウェアでのみ読み取ってください。[global middleware](middleware.md#global-middleware) は Laravel がルートの [request limits](routing.md#request-limits) を適用する前に実行されるため、そこでボディを読み取ると、すべてのルートがデフォルトの上限に制限されます。グローバルミドルウェアでボディの読み込みを強制せずに入力を正規化するには、[`r.Transform`](#transforming-input) を使います。

<a name="transforming-input"></a>
<!-- ### Transforming input -->
### Transforming input

<!-- Sometimes a middleware should change a field whenever it's read across every route, without forcing the body to load. For that, use `r.Transform`. Laravel calls your function with each value's "dot" notation key and the value, and uses the value your function returns. It runs your function on the input the request has so far, and again on the body's fields once the request reads them. Laravel's own `TrimStrings` and `ConvertEmptyStrings` middleware work this way. For example, this middleware lowercases the `email` field: -->
ミドルウェアで、ボディの読み込みを強制せずに、すべてのルートでフィールドが読み取られるたびに値を変更したい場合があります。その場合は `r.Transform` を使います。Laravel は各値のドット記法のキーと値を関数に渡し、関数が返した値を使用します。現在リクエストにある入力に対して関数を実行し、ボディのフィールドが読み取られた時点で、それらにも再度実行します。Laravel 自身の `TrimStrings` と `ConvertEmptyStrings` ミドルウェアもこの方法で動作します。たとえば、次のミドルウェアは `email` フィールドを小文字に変換します。

```go
package input

import (
	"strings"

	"go.laravel.com/web"
)

type LowercaseEmails struct{}

func (LowercaseEmails) Handle(r *web.Request, next web.Next) *web.Response {
	r.Transform(func(key string, value any) any {
		if email, ok := value.(string); ok && key == "email" {
			return strings.ToLower(email)
		}

		return value
	})

	return next(r)
}
```

<!-- If you only need to lowercase or uppercase specific fields on an input struct, you may tag those fields directly with `transform:"lowercase"` or `transform:"uppercase"` instead of writing a middleware. To learn more, check out the validation guide's section on [transforming input fields](validation.md#transforming-input-fields). -->
入力構造体の特定のフィールドだけを小文字または大文字に変換するには、ミドルウェアを書く代わりに、そのフィールドに `transform:"lowercase"` または `transform:"uppercase"` タグを直接付けられます。詳しくは、バリデーションガイドの [transforming input fields](validation.md#transforming-input-fields) を参照してください。
