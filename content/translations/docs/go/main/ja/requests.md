<!-- # Requests -->
# Requests

<!--
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Binding input to a struct](#binding-input-to-a-struct)
    - [The raw body and JSON lists](#the-raw-body)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Typed, validated input](#typed-validated-input)
- [Accessing the request](#accessing-the-request)
- [Request path, host, and method](#request-path-host-and-method)
- [Request headers](#request-headers)
- [Content negotiation](#content-negotiation)
- [Cookies](#cookies)
- [Input](#input)
    - [Retrieving input](#retrieving-input)
    - [Determining if input is present](#determining-if-input-is-present)
    - [Typed input values](#typed-input-values)
    - [Binding input to a struct](#binding-input-to-a-struct)
    - [The raw body and JSON lists](#the-raw-body)
    - [Old input](#old-input)
- [Files](#files)
    - [Retrieving uploaded files](#retrieving-uploaded-files)
    - [File names, types, and extensions](#file-names-types-and-extensions)
    - [Keeping uploaded files](#keeping-uploaded-files)
- [Input in middleware](#input-in-middleware)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `web.Request` lets you work with the HTTP request your application is currently handling. Through it, you may read the request's URL, headers, and cookies, as well as the input and files the client submitted. For example, a sign-up form's handler might read the name and email address the user typed, a search page might read its terms from the query string, and an API endpoint might read the JSON its client sent. -->
Laravelの`web.Request`を使うと、アプリケーションが現在処理しているHTTPリクエストを扱えます。リクエストのURL、ヘッダー、Cookieに加え、クライアントが送信した入力やファイルを読み取れます。たとえば、登録フォームのハンドラーではユーザーが入力した名前とメールアドレスを、検索ページではクエリ文字列から検索語を、APIエンドポイントではクライアントが送信したJSONを読み取ることができます。

<!-- You read every kind of input with the same methods, so `r.String("email")` returns the email address whether it arrived in a form, a query string, or a JSON body. For most forms and API endpoints, you won't read fields one at a time. Instead, you may describe the input you expect as a struct and let Laravel validate it. -->
どの種類の入力も同じメソッドで読み取るため、`r.String("email")`は、フォーム、クエリ文字列、JSONボディのいずれで届いた場合でもメールアドレスを返します。ほとんどのフォームやAPIエンドポイントでは、フィールドを1つずつ読み取ることはありません。代わりに、想定する入力を構造体として定義し、Laravelにバリデーションを任せることができます。

<a name="typed-validated-input"></a>
<!-- ## Typed, validated input -->
## Typed, validated input

<!-- To receive a form's input as a type of your own, describe the fields in a struct with `json` tags, give the struct a `Rules` method, and call `r.Validate` in your handler. For example, this handler receives a new user's name and email address: -->
フォームの入力を独自の型として受け取るには、`json`タグを付けた構造体でフィールドを定義し、その構造体に`Rules`メソッドを持たせ、ハンドラー内で`r.Validate`を呼び出します。たとえば、次のハンドラーは新規ユーザーの名前とメールアドレスを受け取ります。

```go
package users

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type NewUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (NewUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(100)},
		"email": {rule.Required, rule.Email},
	}
}

func Store(r *web.Request) *web.Response {
	var user NewUser
	if err := r.Validate(&user); err != nil {
		return web.Fail(err)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<!-- When the input passes its rules, `Validate` fills the struct and your handler carries on. Otherwise, pass the error to `web.Fail` as it is. Laravel redirects a browser back to the form with the errors and the input the user typed, and gives an API client a `422` JSON response that lists the errors. To learn more about the rules you may use, check out the [validation guide](validation.md). -->
入力がルールを満たすと、`Validate`が構造体に値を設定し、ハンドラーは処理を続行します。そうでなければ、エラーをそのまま`web.Fail`に渡してください。Laravelは、エラーとユーザーが入力した内容を伴ってブラウザーをフォームにリダイレクトし、APIクライアントにはエラーを列挙した`422`のJSONレスポンスを返します。使用できるルールについて詳しくは、[validation guide](validation.md)をご覧ください。

<a name="accessing-the-request"></a>
<!-- ## Accessing the request -->
## Accessing the request

<!-- Sometimes a handler needs more than a form's fields, such as a header, a cookie, or input that no struct describes. Every [handler](handlers.md) and [middleware](middleware.md) receives the current request as its first argument, so you read these values from `r`: -->
ハンドラーでは、フォームのフィールド以外にも、ヘッダー、Cookie、構造体で定義されていない入力などが必要になることがあります。すべての[handler](handlers.md)と[middleware](middleware.md)は、現在のリクエストを第1引数として受け取るため、これらの値は`r`から読み取ります。

```go
package users

import "github.com/laravel/go-framework/web"

func Index(r *web.Request) *web.Response {
	search := r.String("search")

	// ...
}
```

<!-- A `web.Request` embeds Go's `*http.Request`, so the fields and methods you know from `net/http` keep their usual names, such as `r.Method`, `r.URL`, `r.Header`, and `r.PathValue`. If a library takes a standard request, you may pass it `r.Request`. -->
`web.Request`はGoの`*http.Request`を埋め込んでいるため、`net/http`でおなじみのフィールドやメソッドは、`r.Method`、`r.URL`、`r.Header`、`r.PathValue`など、通常どおりの名前で使えます。ライブラリが標準のリクエストを受け取る場合は、`r.Request`を渡すことができます。

<!-- The request is also a `context.Context`. When you run a query, call the cache, or call a function of your own that takes a `ctx`, pass `r` itself. -->
リクエストは`context.Context`でもあります。クエリの実行、キャッシュの呼び出し、または`ctx`を受け取る独自の関数の呼び出しを行う際は、`r`自体を渡してください。

<a name="request-path-host-and-method"></a>
<!-- ## Request path, host, and method -->
## Request path, host, and method

<!-- Your handlers will often need to know where a request was sent. For example, you might highlight the current page in your navigation based on the request's path. The path and the method are fields of the standard request, and `r.Is` checks the path against patterns where `*` matches any text, so `admin/*` matches `/admin/users` and `/admin/users/1`: -->
ハンドラーでは、リクエストの送信先を知る必要がよくあります。たとえば、リクエストのパスに基づいて、ナビゲーション内の現在のページを強調表示する場合があります。パスとメソッドは標準のリクエストのフィールドです。`r.Is` はパスがパターンに一致するかを確認します。パターン内の `*` は任意のテキストに一致するため、`admin/*` は `/admin/users` と `/admin/users/1` に一致します。

```go
import "net/http"

path := r.URL.Path // "/admin/users"

if r.Is("admin/*") {
	// ...
}

if r.Method == http.MethodPost {
	// ...
}
```

<!-- If you'd rather check which named route matched the request, use `r.RouteIs`. To learn more, check out the routing guide's section on [accessing the current route](routing.md#accessing-the-current-route). -->
代わりに、どの名前付きルートがリクエストに一致したかを確認したい場合は、`r.RouteIs` を使用してください。詳しくは、ルーティングガイドの [accessing the current route](routing.md#accessing-the-current-route) に関するセクションを参照してください。

<!-- To build a link from the request's URL, or to check how the client reached your application, the request offers these methods and fields: -->
リクエストの URL からリンクを作成したり、クライアントがアプリケーションにどのようにアクセスしたかを確認したりできるように、リクエストには次のメソッドとフィールドが用意されています。

<!--
| Method or field | Returns |
| --- | --- |
| `r.Root()` | The scheme and host, such as `https://example.com`. |
| `r.FullURL()` | The whole URL, including the query string. |
| `r.Host` | The host, including the port when the URL has one. |
| `r.Hostname()` | The host without its port. |
| `r.IsSecure()` | Whether the request arrived over HTTPS. |
| `r.IP()` | The client's IP address, such as `203.0.113.5`. |
-->
| メソッドまたはフィールド | 戻り値 |
| --- | --- |
| `r.Root()` | `https://example.com` などのスキームとホスト。 |
| `r.FullURL()` | クエリ文字列を含む URL 全体。 |
| `r.Host` | ホスト。URL にポートが含まれている場合は、そのポートも含みます。 |
| `r.Hostname()` | ポートを除いたホスト。 |
| `r.IsSecure()` | リクエストが HTTPS 経由で届いたかどうか。 |
| `r.IP()` | `203.0.113.5` などのクライアントの IP アドレス。 |

<!-- If your application runs behind a load balancer, these methods describe the load balancer's request to your application, not the client's original request. So every request looks like it came from the load balancer over plain HTTP. Once you [trust the load balancer as a proxy](middleware.md#trusting-proxies), Laravel reads the client's scheme, host, and IP address from the load balancer's `X-Forwarded-*` headers. -->
アプリケーションがロードバランサーの背後で動作している場合、これらのメソッドが示すのは、クライアントの元のリクエストではなく、ロードバランサーからアプリケーションへのリクエストです。そのため、すべてのリクエストがロードバランサーから通常の HTTP 経由で届いたように見えます。[trust the load balancer as a proxy](middleware.md#trusting-proxies)すると、Laravel はロードバランサーの `X-Forwarded-*` ヘッダーからクライアントのスキーム、ホスト、IP アドレスを読み取ります。

<!-- Sometimes you'll want to link to the current page with a different query string, such as for sorting a list or moving between pages. Use `r.FullURLWithQuery` to add or replace query parameters, and `r.FullURLWithoutQuery` to remove them. For example, on `https://example.com/users?page=2`: -->
リストの並べ替えやページ間の移動などで、クエリ文字列を変えて現在のページにリンクしたい場合があります。クエリパラメーターを追加または置換するには `r.FullURLWithQuery` を、削除するには `r.FullURLWithoutQuery` を使用します。たとえば、`https://example.com/users?page=2` では次のようになります。

```go
import "net/url"

r.FullURLWithQuery(url.Values{"sort": {"name"}}) // "https://example.com/users?page=2&sort=name"
r.FullURLWithoutQuery("page")                    // "https://example.com/users"
```

<!-- To read a route parameter, such as the `{user}` in `/users/{user}`, use `r.PathValue` or `r.PathInt`. To learn more, check out the routing guide's section on [route parameters](routing.md#route-parameters). -->
`/users/{user}` の `{user}` などのルートパラメーターを読み取るには、`r.PathValue` または `r.PathInt` を使用します。詳しくは、ルーティングガイドの [route parameters](routing.md#route-parameters) のセクションを参照してください。

<a name="request-headers"></a>
<!-- ## Request headers -->
## Request headers

<!-- To read a header the client sent, such as the `User-Agent` of the browser that made the request, use the standard `r.Header.Get`. It returns `""` when the client didn't send the header. If your API authenticates clients with tokens, `r.BearerToken` reads the token from an `Authorization: Bearer` header, and also returns `""` when there is none: -->
リクエストを送信したブラウザーの `User-Agent` など、クライアントが送信したヘッダーを読み取るには、標準の `r.Header.Get` を使用します。クライアントがそのヘッダーを送信していない場合は、`""` を返します。API がトークンでクライアントを認証する場合、`r.BearerToken` は `Authorization: Bearer` ヘッダーからトークンを読み取り、トークンがない場合も `""` を返します。

```go
agent := r.Header.Get("User-Agent")

token := r.BearerToken()
```

<a name="content-negotiation"></a>
<!-- ## Content negotiation -->
## Content negotiation

<!-- Sometimes one URL serves several kinds of clients, such as a browser that wants an HTML page and a script that wants JSON. Each client lists the types of response it can handle in its `Accept` header, and the request offers a few methods for reading that list. -->
HTML ページを求めるブラウザーや JSON を求めるスクリプトなど、1 つの URL が複数の種類のクライアントに対応する場合があります。各クライアントは、処理できるレスポンスの種類を `Accept` ヘッダーに列挙します。リクエストには、そのリストを読み取るためのメソッドがいくつか用意されています。

<!-- To check whether the client accepts a type at all, use `r.Accepts`. For example, before you offer a CSV export of a report, you might check that the client can receive CSV: -->
クライアントがある種類を受け入れるかどうかを確認するには、`r.Accepts` を使用します。たとえば、レポートの CSV エクスポートを提供する前に、クライアントが CSV を受信できるかを確認できます。

```go
if r.Accepts("text/csv") {
	// Offer the CSV export...
}
```

<!-- To respond in whichever format the client prefers, pass the types you offer to `r.Prefers`. It follows the order and quality values in the client's `Accept` header, and returns `""` when the client accepts none of your types. A request without an `Accept` header prefers the first type you list. For example, this handler returns a user as JSON to clients that prefer JSON, and as a page to browsers: -->
クライアントが優先する形式で応答するには、提供する種類を `r.Prefers` に渡します。このメソッドはクライアントの `Accept` ヘッダーの順序と品質値に従い、クライアントが提供された種類をどれも受け入れない場合は `""` を返します。`Accept` ヘッダーのないリクエストでは、最初に列挙した種類が優先されます。たとえば、次のハンドラーは、JSON を優先するクライアントにはユーザーを JSON として返し、ブラウザーにはページとして返します。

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

	if r.Prefers("text/html", "application/json") == "application/json" {
		return web.JSON(user)
	}

	return web.View("users.show", user)
}
```

<!-- If you only need to know whether the client wants JSON, use `r.WantsJSON`. It returns `true` when the type the client prefers most is JSON, such as for an API client that sends `Accept: application/json`: -->
クライアントが JSON を求めているかどうかだけを知りたい場合は、`r.WantsJSON` を使用します。`Accept: application/json` を送信する API クライアントのように、クライアントが最も優先する種類が JSON の場合、`true` を返します。

```go
if r.WantsJSON() {
	return web.JSON(user)
}
```

<!-- You don't need these methods to choose how errors look. When a handler fails, Laravel gives routes in the `api` group and clients that ask for JSON a [JSON error](errors.md), and gives browsers an error page. -->
エラーの表示形式を選ぶために、これらのメソッドを使う必要はありません。ハンドラーが失敗すると、Laravel は `api` グループのルートと JSON を要求するクライアントには [JSON error](errors.md) を返し、ブラウザーにはエラーページを返します。

<!-- Browsers and some frontend libraries, including Inertia, can load a page before the user clicks a link to it, so the page appears instantly when they do. `r.IsPrefetch` returns `true` for these requests. The user may never see a prefetched page, so skip side effects such as counting a page view: -->
ブラウザーや Inertia などの一部のフロントエンドライブラリは、ユーザーがリンクをクリックする前にリンク先のページを読み込めるため、クリックしたときにページが即座に表示されます。`r.IsPrefetch` は、これらのリクエストに対して `true` を返します。ユーザーはプリフェッチされたページを一度も見ない可能性があるため、ページビューのカウントなどの副作用を伴う処理はスキップしてください。

```go
if !r.IsPrefetch() {
	// Count the page view...
}
```

<a name="cookies"></a>
<!-- ## Cookies -->
## Cookies

<!-- To read a cookie the browser sent, such as the color theme a user picked, use `r.Cookie`. Like the standard request's method, it returns `http.ErrNoCookie` when the browser didn't send the cookie: -->
ユーザーが選んだカラーテーマなど、ブラウザーが送信した Cookie を読み取るには、`r.Cookie` を使います。標準のリクエストのメソッドと同様に、ブラウザーがその Cookie を送信しなかった場合は `http.ErrNoCookie` を返します。

```go
theme := "light"
if c, err := r.Cookie("theme"); err == nil {
	theme = c.Value
}
```

<!-- On routes in the `web` middleware group, Laravel encrypts your cookies, so `c.Value` holds the decrypted value. If the browser changed the cookie's value, `r.Cookie` returns `http.ErrNoCookie` as if the browser hadn't sent it. To learn more about setting and deleting cookies, check out the cookies guide's section on [sending cookies](cookies.md#sending-cookies). -->
`web` ミドルウェアグループのルートでは、Laravel が Cookie を暗号化するため、`c.Value` には復号された値が格納されます。ブラウザーが Cookie の値を変更した場合、`r.Cookie` は、ブラウザーがその Cookie を送信しなかった場合と同じように `http.ErrNoCookie` を返します。Cookie の設定と削除について詳しくは、Cookie ガイドの [sending cookies](cookies.md#sending-cookies) のセクションを参照してください。

<a name="input"></a>
<!-- ## Input -->
## Input

<a name="retrieving-input"></a>
<!-- ### Retrieving input -->
### Retrieving input

<!-- A request's input combines the query string with the fields of a JSON, URL-encoded, or `multipart/form-data` body. So you read input with the same methods, whichever HTTP method or content type the client used. Use `r.All` to retrieve every field as a `map[string]any`, or `r.Input` to retrieve one: -->
リクエストの入力は、クエリ文字列と、JSON、URL エンコード、または `multipart/form-data` 形式のボディのフィールドを組み合わせたものです。そのため、クライアントがどの HTTP メソッドやコンテンツタイプを使っていても、同じメソッドで入力を読み取れます。すべてのフィールドを `map[string]any` として取得するには `r.All` を、1 つのフィールドを取得するには `r.Input` を使います。

```go
input := r.All()

name := r.Input("name")
```

<!-- To reach nested input, use "dot" notation. For example, `user.name` reads the `name` field inside a JSON body's `user` object, or a form field named `user[name]`, and `tags.0` reads the first value of a form's `tags[]` fields: -->
ネストされた入力にアクセスするには、「ドット」記法を使います。たとえば、`user.name` は JSON ボディの `user` オブジェクト内にある `name` フィールド、または `user[name]` という名前のフォームフィールドを読み取り、`tags.0` はフォームの `tags[]` フィールド群の最初の値を読み取ります。

```go
name := r.Input("user.name")

firstTag := r.Input("tags.0")
```

<!-- Form fields with numbered keys, such as `items[0][description]` and `items[1][description]`, arrive as a list, the same as a JSON array. So `r.Input("items")` returns the form's rows as a `[]any`: -->
`items[0][description]` や `items[1][description]` のように番号付きのキーを持つフォームフィールドは、JSON 配列と同じようにリストとして受け取られます。そのため、`r.Input("items")` はフォームの行を `[]any` として返します。

```go
items, _ := r.Input("items").([]any)
```

<!-- To retrieve some of the input's top-level fields, use `r.Only` to keep the fields you list, or `r.Except` to drop them. Both return a new map, which you might pass on to a function that stores the data: -->
入力の最上位のフィールドの一部を取得するには、`r.Only` を使って指定したフィールドを残すか、`r.Except` を使ってそれらを除外します。どちらも新しいマップを返し、そのマップをデータ保存用の関数に渡すことができます。

```go
credentials := r.Only("email", "password")

profile := r.Except("_token", "_method")
```

<!-- To read only the query string, ignoring the body, use `r.Query`. It takes "dot" notation too, and returns `""` when the query string doesn't have the key: -->
ボディを無視してクエリ文字列だけを読み取るには、`r.Query`を使用します。「ドット」記法にも対応しており、クエリ文字列にキーがない場合は`""`を返します:

```go
page := r.Query("page")

author := r.Query("filter.author")
```

<!-- Laravel's default middleware trim whitespace from every string of input and turn empty strings into `nil`, so a field the user left blank reads as missing. To learn more about exempting a field, check out the middleware guide's section on [customizing the defaults](middleware.md#customizing-the-defaults). -->
Laravelのデフォルトのミドルウェアは、入力のすべての文字列から前後の空白を取り除き、空文字列を`nil`に変換するため、ユーザーが空欄のままにしたフィールドは存在しないものとして読み取られます。フィールドを対象から除外する方法については、ミドルウェアガイドの[customizing the defaults](middleware.md#customizing-the-defaults)のセクションを参照してください。

<a name="determining-if-input-is-present"></a>
<!-- ### Determining if input is present -->
### Determining if input is present

<!-- To check whether the client sent a field, use `r.Has`. It returns `true` even when the field's value is empty. If you pass several fields, `r.Has` returns `true` only when the client sent all of them: -->
クライアントがフィールドを送信したかどうかを確認するには、`r.Has`を使用します。フィールドの値が空でも`true`を返します。複数のフィールドを渡すと、`r.Has`はクライアントがそのすべてを送信した場合にのみ`true`を返します:

```go
if r.Has("name") {
	// ...
}

if r.Has("name", "email") {
	// ...
}
```

<!-- To also require a value, use `r.Filled`, which returns `false` for a field that's `nil`, blank, or an empty list. To check whether the client sent any of several fields, use `r.HasAny`. To check whether a field is absent, use `r.Missing`: -->
値があることも要求するには、`r.Filled`を使用します。これは、フィールドが`nil`、空欄、または空のリストの場合に`false`を返します。クライアントが複数のフィールドのいずれかを送信したかどうかを確認するには、`r.HasAny`を使用します。フィールドが存在しないことを確認するには、`r.Missing`を使用します:

```go
if r.Filled("coupon") {
	// ...
}

if r.HasAny("phone", "email") {
	// ...
}

if r.Missing("newsletter") {
	// ...
}
```

<a name="typed-input-values"></a>
<!-- ### Typed input values -->
### Typed input values

<!-- `r.Input` returns an `any`, which holds a string for a form or query string field, and the value's JSON type for a field of a JSON body. Most of the time you know the type you want, so the request has a method for each common type. Each method returns the type's zero value when the field is missing or can't be read as that type: -->
`r.Input`は`any`を返します。これは、フォームまたはクエリ文字列のフィールドの場合は文字列を保持し、JSONボディのフィールドの場合はその値のJSON型を保持します。ほとんどの場合、必要な型はわかっているため、リクエストには一般的な型ごとにメソッドが用意されています。各メソッドは、フィールドが存在しない場合、またはその型として読み取れない場合に、その型のゼロ値を返します:

```go
name := r.String("name")
quantity := r.Int("quantity")
price := r.Float("price")
remember := r.Bool("remember")
```

<!-- `r.Int` and `r.Float` parse the text that forms send, so `quantity=3` reads as `3`. -->
`r.Int`と`r.Float`はフォームが送信するテキストを解析するため、`quantity=3`は`3`として読み取られます。

<!-- The `r.Bool` method is especially useful for checkboxes. A checked checkbox usually sends a value such as `"on"`, and an unchecked checkbox sends nothing at all. So `r.Bool` returns `true` for `true`, `1`, `"1"`, `"true"`, `"on"`, and `"yes"`, and `false` for any other value, including a missing field. -->
`r.Bool`メソッドは、特にチェックボックスで便利です。チェックされたチェックボックスは通常、`"on"`などの値を送信し、チェックされていないチェックボックスは何も送信しません。そのため、`r.Bool`は`true`、`1`、`"1"`、`"true"`、`"on"`、`"yes"`に対して`true`を返し、それ以外の値に対しては、フィールドが存在しない場合も含めて`false`を返します。

<!-- If you'd like a default for a missing field, use Go's `cmp.Or`, which returns the first of its arguments that isn't the zero value: -->
フィールドが存在しない場合にデフォルト値を使用したい場合は、Goの`cmp.Or`を使用します。これは、引数のうちゼロ値ではない最初の値を返します:

```go
import "cmp"

perPage := cmp.Or(r.Int("per_page"), 15)
```

<!-- For any other type, such as a date or a list, [bind the input to a struct](#binding-input-to-a-struct). -->
日付やリストなど、その他の型については、[bind the input to a struct](#binding-input-to-a-struct)。

<a name="binding-input-to-a-struct"></a>
<!-- ### Binding input to a struct -->
### Binding input to a struct

<!-- When a handler needs several fields but no validation rules, you may fill a struct of your own with `r.Bind`. It matches fields by their `json` tags and reads the same input as the other methods, so one struct works for a form, a JSON body, and a query string: -->
ハンドラーで複数のフィールドが必要でも、バリデーションルールが不要な場合は、`r.Bind`を使って独自の構造体に値を設定できます。フィールドは`json`タグに基づいて照合され、他のメソッドと同じ入力を読み取るため、1つの構造体をフォーム、JSONボディ、クエリ文字列に使用できます。

```go
package users

import "github.com/laravel/go-framework/web"

type newUser struct {
	Name   string      `json:"name"`
	Email  string      `json:"email"`
	Age    int         `json:"age"`
	Roles  []string    `json:"roles"`
	Avatar *web.Upload `json:"avatar"`
}

func Store(r *web.Request) *web.Response {
	var input newUser
	if err := r.Bind(&input); err != nil {
		return web.Fail(err)
	}

	// Store the user...
}
```

<!-- If the request doesn't send a field, the struct's field keeps its zero value. If a value doesn't fit the field's type, such as `age=abc`, `Bind` returns an error that names the field. Pass the error to `web.Fail` as it is, and Laravel responds as it does to failed validation: it redirects a browser back to the form, and gives other clients a `422` response. -->
リクエストでフィールドが送信されなかった場合、構造体のフィールドはゼロ値のままになります。`age=abc`のように値がフィールドの型に適合しない場合、`Bind`はそのフィールド名を示すエラーを返します。このエラーをそのまま`web.Fail`に渡すと、Laravelはバリデーションに失敗した場合と同じように応答します。ブラウザーはフォームにリダイレクトされ、その他のクライアントには`422`レスポンスが返されます。

<!-- `Bind` only checks types. To check input against rules, such as a required field or a maximum length, use [`r.Validate`](#typed-validated-input) instead. If you'd like to reject input for a reason of your own, return `web.Invalid` with the field and its message, and Laravel responds as it does to failed validation: -->
`Bind`は型のみをチェックします。必須フィールドや最大長などのルールに照らして入力をチェックするには、代わりに[`r.Validate`](#typed-validated-input)を使用してください。独自の理由で入力を拒否したい場合は、フィールドとそのメッセージを指定して`web.Invalid`を返すと、Laravelはバリデーションに失敗した場合と同じように応答します。

```go
if input.Email == "" {
	return web.Invalid("email", "The email field is required.")
}
```

<a name="the-raw-body"></a>
<!-- ### The raw body and JSON lists -->
### The raw body and JSON lists

<!-- Input is always a map of fields. So a JSON body that's a list or a single value, such as `[{"sku": "A-1", "quantity": 2}]`, gives the request no input. To decode the whole body into any type, read `r.Body` with `encoding/json/v2`: -->
入力は常にフィールドのマップです。そのため、JSONボディがリストや`[{"sku": "A-1", "quantity": 2}]`のような単一の値の場合、リクエストには入力がありません。ボディ全体を任意の型にデコードするには、`encoding/json/v2`を使って`r.Body`を読み取ります。

```go
package orders

import (
	"encoding/json/v2"
	"net/http"

	"github.com/laravel/go-framework/web"
)

type item struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func Import(r *web.Request) *web.Response {
	var items []item
	if err := json.UnmarshalRead(r.Body, &items); err != nil {
		return web.Abortf(http.StatusBadRequest, "Send the items as a JSON list.")
	}

	// Import the items...
}
```

<!-- Sometimes you need the exact bytes the client sent, such as to verify the signature on a webhook from Stripe. Laravel reads a form or JSON body before your handler runs, but leaves the body's bytes in place, so you may read `r.Body` as you would in any Go program: -->
StripeからのWebhookの署名を検証する場合など、クライアントが送信した正確なバイト列が必要になることがあります。Laravelはハンドラーが実行される前にフォームまたはJSONボディを読み取りますが、ボディのバイト列はそのまま保持するため、通常のGoプログラムと同じように`r.Body`を読み取れます。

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

<!-- When a form fails validation, Laravel flashes the form's input to the [session](session.md#flash-data), so the form can show the user what they typed. Your views usually read this old input with `old`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
フォームのバリデーションに失敗すると、Laravelはフォームの入力を[session](session.md#flash-data)にフラッシュデータとして保存し、ユーザーが入力した内容をフォームに表示できるようにします。通常、ビューでは`old`を使ってこの以前の入力を読み取ります。詳しくは、テンプレートガイドの[validation errors and old input](templates.md#validation-errors-and-old-input)のセクションを参照してください。

<!-- If you'd like to read old input in a handler instead, use the session's `OldInput` method. It returns the field's value and whether the old input had the field: -->
代わりにハンドラーで以前の入力を読み取りたい場合は、セッションの`OldInput`メソッドを使用してください。このメソッドは、フィールドの値と、以前の入力にそのフィールドが含まれていたかどうかを返します。

```go
email, ok := r.Session().OldInput("email")
```

<!-- To flash input yourself, such as after a check of your own fails, redirect back with the request's input. Laravel never keeps the `password`, `password_confirmation`, and `current_password` fields in old input, so you may flash the whole input: -->
独自のチェックに失敗した場合などに入力を自分でフラッシュするには、リクエストの入力を付けて元のページにリダイレクトします。Laravel は `password`、`password_confirmation`、`current_password` フィールドを以前の入力に保持しないため、入力全体をフラッシュできます:

```go
return web.Back().WithInput(r.All())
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

<!-- When a user uploads an avatar or attaches photos to a post, the files arrive in a `multipart/form-data` body, so the form needs `enctype="multipart/form-data"`. You read the form's other fields as ordinary input. To retrieve an uploaded file, use `r.File`, which returns a `*web.Upload`, or `nil` when the request has no file under that name: -->
ユーザーがアバターをアップロードしたり、投稿に写真を添付したりすると、ファイルは `multipart/form-data` ボディで送られるため、フォームには `enctype="multipart/form-data"` が必要です。フォームのほかのフィールドは通常の入力として読み取ります。アップロードされたファイルを取得するには、`r.File` を使用します。これは `*web.Upload` を返し、リクエストにその名前のファイルがない場合は `nil` を返します:

```go
import "net/http"

avatar := r.File("avatar")
if avatar == nil {
	return web.Abortf(http.StatusUnprocessableEntity, "Choose a photo to upload.")
}
```

<!-- You may also check whether the user uploaded a file with `r.HasFile`. If the user didn't choose a file before submitting the form, `r.HasFile` returns `false`: -->
`r.HasFile` を使用して、ユーザーがファイルをアップロードしたかどうかを確認することもできます。ユーザーがファイルを選択せずにフォームを送信した場合、`r.HasFile` は `false` を返します:

```go
if r.HasFile("avatar") {
	// ...
}
```

<!-- For a field that uploads several files, such as `<input type="file" name="photos[]" multiple>`, use `r.Files` to retrieve all of them at once: -->
`<input type="file" name="photos[]" multiple>` のように複数のファイルをアップロードするフィールドでは、`r.Files` を使用してすべてのファイルを一度に取得します:

```go
for _, photo := range r.Files("photos") {
	// ...
}
```

<!-- To check a file's type and size before you use it, declare it as a `*web.Upload` field of a [validated struct](validation.md#files). -->
ファイルを使用する前にその種類とサイズを確認するには、[validated struct](validation.md#files) の `*web.Upload` 型のフィールドとして宣言します。

<!-- By default, a request may be up to 16 MiB and upload at most 20 files. To learn more about allowing larger uploads on a route, check out the routing guide's section on [request limits](routing.md#request-limits). -->
デフォルトでは、リクエストのサイズは最大 16 MiB で、アップロードできるファイル数は最大 20 個です。ルートでより大きなアップロードを許可する方法については、ルーティングガイドの [request limits](routing.md#request-limits) のセクションを参照してください。

<a name="file-names-types-and-extensions"></a>
<!-- ### File names, types, and extensions -->
### File names, types, and extensions

<!-- A `*web.Upload` tells you about the file the user uploaded, such as its size and type: -->
`*web.Upload` は、ユーザーがアップロードしたファイルのサイズや種類などの情報を提供します:

```go
avatar.Name          // "holiday photo.PNG"
avatar.Size          // 482113, in bytes
avatar.ContentType() // "image/png"
avatar.Extension()   // "png"
```

<!-- Laravel determines `ContentType` and `Extension` by reading the file's own bytes, not by trusting the name the user gave it. So decide what to accept from `ContentType`. -->
Laravel は、ユーザーが付けた名前を信用するのではなく、ファイル自体のバイト列を読み取って `ContentType` と `Extension` を判定します。そのため、何を受け入れるかは `ContentType` に基づいて判断してください。

<!--
> [!WARNING]
> `Name` is the name the user's browser sent, with any directory removed. Never trust it to decide what a file is, and never use it as a path.
-->
> [!WARNING]
> `Name` は、ユーザーのブラウザーが送信した名前からディレクトリ部分をすべて取り除いたものです。ファイルの種類を判断する際にこの名前を決して信用せず、パスとしても決して使用しないでください。

<!-- Sometimes you'll want to read an uploaded file's contents yourself, such as to import the contacts in a CSV file. Laravel saves each upload to a temporary file, and `Path` returns where that file is. For a small file, you may read the whole file with `os.ReadFile`. For a large file, pass the path to a library that reads the file itself, such as a CSV parser: -->
CSV ファイル内の連絡先をインポートする場合など、アップロードされたファイルの内容を自分で読み取りたいこともあります。Laravel は各アップロードを一時ファイルに保存し、`Path` はそのファイルの場所を返します。小さなファイルであれば、`os.ReadFile` でファイル全体を読み取れます。大きなファイルの場合は、CSV パーサーなど、ファイルを自ら読み取るライブラリにパスを渡してください。

```go
import "os"

contents, err := os.ReadFile(avatar.Path())
```

<a name="keeping-uploaded-files"></a>
<!-- ### Keeping uploaded files -->
### Keeping uploaded files

<!-- Laravel deletes each upload's temporary file once the response has been sent. To keep an upload, store it on one of your [storage disks](filesystem.md) with `Store` before your handler returns. Pass the disk and the directory to store the file in, and Laravel gives the file a random name with the right extension. For example, this handler stores a user's new avatar on the `public` disk: -->
Laravel は、レスポンスの送信が完了すると、各アップロードの一時ファイルを削除します。アップロードを保持するには、ハンドラーが処理を返す前に、`Store` を使っていずれかの [storage disks](filesystem.md) に保存してください。ディスクとファイルの保存先ディレクトリを渡すと、Laravel は適切な拡張子を持つランダムな名前をファイルに付けます。たとえば、このハンドラーはユーザーの新しいアバターを `public` ディスクに保存します。

```go
package avatars

import (
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	avatar := r.File("avatar")
	if avatar == nil || avatar.ContentType() != "image/png" {
		return web.Abortf(http.StatusUnprocessableEntity, "Upload a PNG image.")
	}

	path, err := avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	// Save the path on the user...

	return web.Back().With("status", "Photo saved.")
}
```

<!-- `Store` returns the file's path on the disk, which you may save in your database to find the file again later. If you'd like to choose the file's name yourself, use `StoreAs` and pass the name after the directory: -->
`Store` はディスク上のファイルのパスを返します。このパスをデータベースに保存しておけば、後でファイルを再び見つけられます。ファイル名を自分で指定したい場合は、`StoreAs` を使い、ディレクトリの後に名前を渡してください。

```go
path, err := avatar.StoreAs(r, storage.Use("public"), "avatars", "profile.png")
```

<!-- To learn more about storing uploads, check out the file storage guide's section on [file uploads](filesystem.md#file-uploads). -->
アップロードの保存について詳しくは、ファイルストレージガイドの [file uploads](filesystem.md#file-uploads) のセクションを参照してください。

<a name="input-in-middleware"></a>
<!-- ## Input in middleware -->
## Input in middleware

<!-- A [middleware](middleware.md) may change the input that the rest of your application sees, such as to add a field that every handler behind it reads. Use `r.Merge` to add fields, which replaces any fields with the same names, or `r.Replace` to replace all of the input: -->
[middleware](middleware.md) は、後続のすべてのハンドラーが読み取るフィールドを追加するなど、アプリケーションの残りの部分が参照する入力を変更できます。フィールドを追加するには `r.Merge` を使います。同じ名前のフィールドがあれば置き換えられます。入力全体を置き換えるには `r.Replace` を使ってください。

```go
r.Merge(map[string]any{"source": "api"})

r.Replace(map[string]any{"source": "api"})
```

<!-- Sometimes a middleware should change a field's value wherever it appears, such as lowercasing every email address. For that, use `r.Transform`. Laravel calls your function with each value's "dot" notation key and the value, and uses the value your function returns. For example, this middleware lowercases the `email` field before a handler reads it: -->
すべてのメールアドレスを小文字にする場合など、ミドルウェアでフィールドがどこに現れてもその値を変更すべきことがあります。その場合は、`r.Transform` を使ってください。Laravel は各値の「ドット」記法のキーと値を渡して関数を呼び出し、その関数が返す値を使用します。たとえば、このミドルウェアは、ハンドラーが読み取る前に `email` フィールドを小文字にします。

```go
package input

import (
	"strings"

	"github.com/laravel/go-framework/web"
)

func LowercaseEmails(r *web.Request, next web.Next) *web.Response {
	r.Transform(func(key string, value any) any {
		if email, ok := value.(string); ok && key == "email" {
			return strings.ToLower(email)
		}

		return value
	})

	return next(r)
}
```

<!-- `r.Merge`, `r.Replace`, and the methods that read input read the body as soon as you call them, while `r.Transform` waits until something reads the body. A [global middleware](middleware.md#global-middleware) runs before Laravel has read the route's [request limits](routing.md#request-limits), so use `r.Transform` there. -->
`r.Merge`、`r.Replace`、および入力を読み取るメソッドは、呼び出すとすぐにボディを読み取りますが、`r.Transform`は何かがボディを読み取るまで待機します。[global middleware](middleware.md#global-middleware)はLaravelがルートの[request limits](routing.md#request-limits)を読み取る前に実行されるため、そこでは`r.Transform`を使用してください。
