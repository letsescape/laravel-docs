<!-- # Responses -->
# Responses

- [Introduction](#introduction)
- [Creating responses](#creating-responses)
    - [Text and JSON](#text-and-json)
    - [HTML](#html)
    - [Inertia](#inertia)
    - [Created and no content](#created-and-no-content)
    - [Status codes and headers](#status-codes-and-headers)
    - [Cookies](#cookies)
- [Redirects](#redirects)
    - [Redirecting to routes](#redirecting-to-routes)
    - [Redirecting with flashed session data](#redirecting-with-flashed-session-data)
    - [Redirecting to the intended page](#redirecting-to-the-intended-page)
    - [Redirect status codes](#redirect-status-codes)
- [Files](#files)
    - [File downloads](#file-downloads)
    - [File responses](#file-responses)
    - [Downloads of generated content](#downloads-of-generated-content)
- [Streamed responses](#streamed-responses)
    - [Streamed JSON responses](#streamed-json-responses)
    - [Event streams](#event-streams)
- [Responses of your own](#responses-of-your-own)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. In Laravel, every [handler](handlers.md) returns a `*web.Response`, and the `web` package has a function for each kind of response, such as `web.JSON`, `web.View`, and `web.Redirect`. -->
アプリケーションのすべてのルートとハンドラーは、ユーザーのブラウザや API クライアントに送る HTTP レスポンスを返します。Laravel のすべての [handler](handlers.md) は `*web.Response` を返し、`web` パッケージには `web.JSON`、`web.View`、`web.Redirect` など、レスポンスの種類ごとの関数があります。

<!-- Whether a handler returns plain text, JSON, a rendered view, a redirect, a file download, or a live stream, Laravel takes care of the status code, headers, and body for you. Each function returns a response that you may keep changing before you return it, such as by setting its status code or attaching a header. -->
ハンドラーがプレーンテキスト、JSON、レンダリング済みビュー、リダイレクト、ファイルダウンロード、ライブストリームのどれを返しても、Laravel がステータスコード、ヘッダー、本文を処理します。各関数が返すレスポンスは、ハンドラーから返すまでステータスコードの設定やヘッダーの追加などを続けられます。

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="text-and-json"></a>
<!-- ### Text and JSON -->
### Text and JSON

<!-- The most basic response is plain text, which you return with `web.Text`: -->
最も基本的なレスポンスはプレーンテキストで、`web.Text` で返します。

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", func(r *web.Request) *web.Response {
		return web.Text("Hello World")
	})
}
```

<!-- When building an API or returning structured data, pass any value to `web.JSON`. Laravel encodes the value as JSON and sets the `Content-Type` header to `application/json`. Structs are encoded by their `json` tags: -->
API を作成する場合や構造化データを返す場合は、`web.JSON` に任意の値を渡します。Laravel は値を JSON にエンコードし、`Content-Type` ヘッダーを `application/json` に設定します。構造体は `json` タグに従ってエンコードされます。

```go
package health

import "go.laravel.com/web"

type Health struct {
	Status  string `json:"status"`
	Version string `json:"version"`
}

func Show(r *web.Request) *web.Response {
	return web.JSON(Health{Status: "ok", Version: "1.0.0"})
}
```

<!-- For a small payload where defining a struct would add nothing, you may pass a map instead: -->
構造体を定義する利点のない小さなペイロードなら、代わりにマップを渡せます。

```go
return web.JSON(map[string]any{"status": "ok", "version": "1.0.0"})
```

<!-- Since [models](models.md) are structs with `json` tags, you may also return a model or a slice of models: -->
[models](models.md) は `json` タグを持つ構造体なので、モデルやモデルのスライスも返せます。

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

<!-- Any field tagged `json:"-"` is left out of the JSON. Your application's `User` model tags its `Password` and `RememberToken` fields this way, so they aren't exposed in JSON responses. -->
`json:"-"` タグを付けたフィールドは JSON から除外されます。アプリケーションの `User` モデルは `Password` と `RememberToken` にこのタグを付けているため、JSON レスポンスには公開されません。

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md) with `web.View`. Pass the view's name and the data it renders: -->
サーバーで HTML ページをレンダリングするには、`web.View` で [view](views.md) を返します。ビュー名とレンダリングするデータを渡します。

```go
package pages

import "go.laravel.com/web"

func About(r *web.Request) *web.Response {
	return web.View("about", map[string]any{"Company": "Laravel"})
}
```

<!-- Sometimes you already have HTML that you trust, such as a terms of service page that your build step generates from Markdown. Pass it to `web.HTML` to send it as an HTML page. `web.HTML` sends the string exactly as you give it, without escaping it, so never put a value from your users in it. In this example, the generated `terms.html` sits beside the handler's file, and `//go:embed` builds it into your application: -->
ビルド時に Markdown から生成した利用規約ページなど、信頼できる HTML がすでにある場合もあります。`web.HTML` に渡すと HTML ページとして送信できます。`web.HTML` はエスケープせずに文字列をそのまま送るため、ユーザーからの値を決して含めないでください。この例では、生成済みの `terms.html` がハンドラーファイルと同じ場所にあり、`//go:embed` でアプリケーションに組み込みます。

```go
package legal

import (
	_ "embed"

	"go.laravel.com/web"
)

//go:embed terms.html
var terms string

func Terms(r *web.Request) *web.Response {
	return web.HTML(terms)
}
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia.Render`: -->
別の API を作成・維持せずに React、Vue、Svelte でフロントエンドを構築したい場合は、サーバー側のビューの代わりに [Inertia](inertia.md) レスポンスを返せます。フロントエンドのページコンポーネント名と props を `inertia.Render` に渡します。

```go
package posts

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Posts/Show", inertia.Props{"post": post})
}
```

<!-- To learn more about rendering Inertia pages, sharing data, and handling forms on the frontend, check out the [Inertia guide](inertia.md). -->
Inertia ページのレンダリング、データ共有、フロントエンドでのフォーム処理の詳細は、[Inertia guide](inertia.md) を参照してください。

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. Laravel provides `web.Created` to encode a value as JSON with a `201` status, and `web.NoContent` to send an empty `204` response. -->
JSON API では通常、リソースの作成後に `201 Created`、削除後に `204 No Content` を返します。Laravel は、値を JSON にエンコードして `201` ステータスで送る `web.Created` と、空の `204` レスポンスを送る `web.NoContent` を提供します。

<!-- In this `posts` handler package, `StorePost` is the post's [validated input](validation.md#defining-the-input), `Store` creates the post for the logged-in user, and `Destroy` deletes the post that the route names: -->
次の `posts` ハンドラーパッケージでは、`StorePost` が投稿の [validated input](validation.md#defining-the-input) です。`Store` はログインユーザーの投稿を作成し、`Destroy` はルートで指定した投稿を削除します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Required),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{UserID: models.CurrentUser(r).ID, Title: form.Title, Body: &form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.Created(post)
}

func Destroy(r *web.Request) *web.Response {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
```

<!-- If you'd also like to tell the client where the new post lives, attach a `Location` header with the post's URL. [`urls.Route`](urls.md#models-and-your-own-types) builds the URL from the route's name and the post: -->
新しい投稿の場所もクライアントに伝えるには、投稿 URL を含む `Location` ヘッダーを付けます。[`urls.Route`](urls.md#models-and-your-own-types) はルート名と投稿から URL を生成します。

```go
link, err := urls.Route(r, "posts.show", "post", &post)
if err != nil {
	return web.Fail(err)
}

return web.Created(post).WithHeader("Location", link)
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, such as `202 Accepted` after queuing a background export. To set the status code, chain `WithStatus` onto any response: -->
バックグラウンドのエクスポートをキューに入れた後の `202 Accepted` など、ハンドラーが `200 OK` 以外のステータスを返す場合があります。設定するには、任意のレスポンスに `WithStatus` をつなげます。

```go
package exports

import (
	"net/http"

	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	// Queue the export...

	return web.Text("Your export is being prepared.").WithStatus(http.StatusAccepted)
}
```

<!-- To attach a header to any response, chain `WithHeader`, once for each header. A header you attach replaces any existing header of the same name, including defaults such as a view's `Content-Type`: -->
レスポンスにヘッダーを付けるには、各ヘッダーについて `WithHeader` を 1 回ずつつなげます。付けたヘッダーは、ビューの `Content-Type` などのデフォルト値も含め、同名の既存ヘッダーを置き換えます。

```go
func Feed(r *web.Request) *web.Response {
	return web.View("feed", nil).WithHeader("Content-Type", "application/rss+xml")
}

func Report(r *web.Request) *web.Response {
	return web.View("reports.show", nil).
		WithHeader("Cache-Control", "no-store").
		WithHeader("X-Frame-Options", "DENY")
}
```

<!-- If you'd like to add a second value to a header instead of replacing it, use the response's `Header` field, which is a standard `http.Header`, as in `res.Header.Add("Link", next)`. To set caching headers on a whole route, use the [`CacheHeaders` middleware](middleware.md#cache-headers). -->
ヘッダーを置き換えずに値を追加するには、`res.Header.Add("Link", next)` のように、標準の `http.Header` 型であるレスポンスの `Header` フィールドを使います。ルート全体にキャッシュヘッダーを設定するには、[`CacheHeaders` middleware](middleware.md#cache-headers) を使います。

<!-- Since every kind of response is a `*web.Response`, different branches of a handler may return different kinds of responses. For example, this handler answers an API client with JSON and a browser with a view: -->
すべてのレスポンスは `*web.Response` なので、ハンドラーの分岐ごとに異なる種類を返せます。たとえば次のハンドラーは、API クライアントには JSON、ブラウザにはビューで応答します。

```go
func Show(r *web.Request) *web.Response {
	report := map[string]any{"title": "Q3 Sales", "total": 1200}

	if r.ExpectsJSON() {
		return web.JSON(report)
	}

	return web.View("reports.show", report)
}
```

<!-- To respond with an error status, return `web.Abort` with the status, or `web.Fail` with an error. Laravel renders the [error](errors.md) as a page for browsers and as JSON for API clients, and sends any headers and cookies you chain onto the error response along with it: -->
エラーステータスを返すには、ステータスを渡した `web.Abort` またはエラーを渡した `web.Fail` を返します。Laravel は [error](errors.md) をブラウザにはページ、API クライアントには JSON としてレンダリングし、エラーレスポンスにつなげたヘッダーやクッキーも送信します。

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, such as their preferred color theme. You may attach a cookie to any outgoing response with `WithCookie`, and remove a cookie from the browser with `WithoutCookie`. The `cookie` package builds the cookie, and `cookie.Forever` makes one that the browser keeps for as long as browsers allow: -->
好みのカラーテーマなど、小さな値をユーザーのブラウザに保存したい場合があります。`WithCookie` で送信するレスポンスにクッキーを付け、`WithoutCookie` でブラウザから削除できます。`cookie` パッケージはクッキーを生成し、`cookie.Forever` はブラウザが許容する最大期間保持するクッキーを作ります。

```go
package settings

import (
	"go.laravel.com/cookie"
	"go.laravel.com/web"
)

func UpdateTheme(r *web.Request) *web.Response {
	return web.Back().WithCookie(cookie.Forever("theme", "dark"))
}

func ForgetTheme(r *web.Request) *web.Response {
	return web.Back().WithoutCookie("theme")
}
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
クッキーの有効期間、属性、Laravel による暗号化の詳細は、[cookies guide](cookies.md) を参照してください。

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL, such as a payment provider's checkout page, return `web.Redirect`. To send the user back to the page they came from, return `web.Back`: -->
フォームを保存したり操作を完了したりした後は、通常、直接ページを描画せずにユーザーを別のページへ移動させます。決済プロバイダーの決済ページなど、パスや完全な URL にリダイレクトするには `web.Redirect` を返します。元のページに戻すには `web.Back` を返します。

```go
func Dashboard(r *web.Request) *web.Response {
	return web.Redirect("/home/dashboard")
}

func Update(r *web.Request) *web.Response {
	// Save the user's settings...

	return web.Back()
}
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. When you pass a validation error to `web.Fail`, Laravel redirects the user back to the form with the errors and their input. To learn more, check out the validation guide's section on [validation responses](validation.md#validation-responses). -->
送信されたフォームが無効な場合、自分で元のページに戻す必要はありません。バリデーションエラーを `web.Fail` に渡すと、Laravel はエラーと入力値を伴ってフォームへリダイレクトします。詳細はバリデーションガイドの [validation responses](validation.md#validation-responses) を参照してください。

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's [named routes](routing.md#named-routes), return `web.RedirectRoute` with the route's name. If you change the route's path later, the redirect follows it. Pass the route's parameters after the name, as names and values in pairs. For example, a handler that creates a post may redirect to the new post's page: -->
アプリケーションの [named routes](routing.md#named-routes) にリダイレクトするには、ルート名を渡した `web.RedirectRoute` を返します。後でルートのパスを変更しても、リダイレクト先はそれに従います。名前の後に、ルートパラメーターを名前と値の組で渡します。たとえば投稿作成ハンドラーは、新しい投稿のページへリダイレクトできます。

```go
return web.RedirectRoute("posts.show", "post", &post)
```

<!-- Laravel fills the `post` parameter with the post's ID, or with its slug when the route names the slug, as in `/posts/{post:slug}`. To learn more, check out the URL generation guide's section on [models and your own types](urls.md#models-and-your-own-types). -->
Laravel は `post` パラメーターに投稿 ID を設定し、`/posts/{post:slug}` のようにルートがスラッグを指定していればスラッグを設定します。詳細は URL 生成ガイドの [models and your own types](urls.md#models-and-your-own-types) を参照してください。

<!-- To attach query parameters to a redirect, such as the active tab or a filter, chain `WithQuery` with a `url.Values`. To scroll the user to a specific section of the destination page, such as the comments section of a post, chain `WithFragment`. For example, this redirects to `/posts/42?tab=comments#reply`: -->
選択中のタブやフィルターなどのクエリパラメーターを追加するには、`url.Values` を渡した `WithQuery` をつなげます。投稿のコメント欄など、移動先ページの特定箇所へスクロールするには `WithFragment` をつなげます。たとえば次は `/posts/42?tab=comments#reply` へリダイレクトします。

```go
return web.RedirectRoute("posts.show", "post", &post).
	WithQuery(url.Values{"tab": {"comments"}}).
	WithFragment("reply")
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, such as showing a banner that confirms a form was saved. To flash a value for the next request, chain `With` onto the redirect: -->
フォームの保存完了バナーを表示する場合など、新しいページへのリダイレクトと [flashing data to the session](session.md#flash-data) はよく組み合わせます。次のリクエストに使う値をフラッシュするには、リダイレクトに `With` をつなげます。

```go
func Update(r *web.Request) *web.Response {
	// Update the user's profile...

	return web.Back().With("status", "Profile saved.")
}
```

<!-- The flashed value is available only for the next request. A view may read it with [`session "status"`](templates.md#session-data). If your application uses Inertia, flash the value with [`inertia.Flash`](inertia.md#flash-data) instead, so the next page receives it in its flash data. -->
フラッシュした値は次のリクエストでのみ利用できます。ビューでは [`session "status"`](templates.md#session-data) で読み取れます。Inertia を使う場合は、次のページのフラッシュデータとして受け取れるよう、代わりに [`inertia.Flash`](inertia.md#flash-data) を使います。

<!-- If a check in your handler fails, such as an expired coupon, you may send the user back with an error next to that field. Chain `WithError` onto the redirect with the field name and message, and chain `WithInput` so the form can [fill itself back in](requests.md#old-input): -->
クーポンの期限切れなど、ハンドラー内のチェックに失敗した場合は、対象フィールドの横にエラーを表示するためユーザーを戻せます。フィールド名とメッセージを渡した `WithError` をリダイレクトにつなげ、フォームが [fill itself back in](requests.md#old-input) できるよう `WithInput` もつなげます。

```go
return web.Back().WithError("coupon", "That coupon has expired.").WithInput()
```

<!-- Chain additional `WithError` calls to attach errors to more fields, or pass a `*web.InputError` to `WithErrors` when redirecting after a failed [form validation](validation.md). Because flash data is stored in the session, `With`, `WithInput`, `WithError`, and `WithErrors` on redirects only work on routes in the `web` middleware group. -->
さらに多くのフィールドにエラーを付けるには、`WithError` を追加でつなげます。[form validation](validation.md) の失敗後にリダイレクトする場合は、`WithErrors` に `*web.InputError` を渡すこともできます。フラッシュデータはセッションに保存されるため、リダイレクトの `With`、`WithInput`、`WithError`、`WithErrors` は `web` ミドルウェアグループ内のルートでのみ動作します。

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, the [`Authenticate`](authentication.md#redirecting-guests) middleware stores the page's URL in the session and sends the guest to your login page. After they log in, `auth.RedirectIntended` sends them on to the page they originally requested. If the session holds no such page, it redirects to the path you pass it (or use `auth.RedirectIntendedRoute` to fall back to a named route): -->
ゲストが認証の必要なページを訪れると、[`Authenticate`](authentication.md#redirecting-guests) ミドルウェアは URL をセッションに保存し、ログインページへ移動させます。ログイン後、`auth.RedirectIntended` は元の要求先に移動させます。セッションにそのページがなければ渡したパスへリダイレクトします。名前付きルートを代わりの移動先にするには、`auth.RedirectIntendedRoute` を使います。

```go
package login

import (
	"go.laravel.com/auth"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	// Log the user in...

	return auth.RedirectIntendedRoute("dashboard")
}
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. If you need a different status code, chain `WithStatus` onto the redirect, such as `http.StatusSeeOther` for a `303`, or `http.StatusMovedPermanently` for a page that has moved for good: -->
リダイレクトはデフォルトで `302 Found` を返します。別のコードが必要なら `WithStatus` をつなげます。たとえば `303` には `http.StatusSeeOther`、恒久的に移動したページには `http.StatusMovedPermanently` を使います。

```go
return web.Redirect("/login").WithStatus(http.StatusSeeOther)

return web.Redirect("/pricing").WithStatus(http.StatusMovedPermanently)
```

<!-- If the old address needs no handler of its own, you may register a [redirect route](routing.md#redirect-routes) instead. -->
古いアドレスに専用ハンドラーが不要なら、代わりに [redirect route](routing.md#redirect-routes) を登録できます。

<!-- If your application uses Inertia, Laravel [automatically turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
Inertia を使う場合、Laravel は `PUT`、`PATCH`、`DELETE` リクエスト後に [automatically turns `302` redirects into `303`](inertia.md#redirects) を行うため、自分でステータスを設定する必要はありません。

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler. -->
所有者だけが閲覧する請求書やレポートなど、一部のファイルは公開してはいけません。アクセス権限を確認してから、ハンドラーでディスク上のファイルを返せます。

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `web.Download` with the file's path and the name the browser should save it under. Pass `""` as the name to keep the file's own name: -->
ブラウザにファイルのダウンロードを促すには、パスと保存時の名前を渡した `web.Download` を返します。元のファイル名を使うには、名前として `""` を渡します。

```go
func Report(r *web.Request) *web.Response {
	return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
}
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file directly in the browser instead of downloading it, such as an image or a PDF, return `web.File`. For example, this handler shows the invoice whose ID the route names, as in `/invoices/{invoice}`: -->
画像や PDF をダウンロードさせずにブラウザ内で表示するには、`web.File` を返します。たとえば次のハンドラーは、`/invoices/{invoice}` のようにルートで指定した ID の請求書を表示します。

```go
package invoices

import (
	"fmt"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	id, err := r.PathInt("invoice")
	if err != nil {
		return web.Fail(err)
	}

	return web.File(fmt.Sprintf("storage/invoices/%d.pdf", id))
}
```

<!-- For both `web.Download` and `web.File`, Laravel sets the `Content-Type` header from the file's extension and answers conditional and range requests, so browsers can cache the file and resume interrupted downloads. If the file doesn't exist, Laravel responds with a `404`. Relative paths resolve against your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`web.Download` と `web.File` では、Laravel が拡張子から `Content-Type` を設定し、条件付きリクエストや範囲リクエストに応答するため、ブラウザでキャッシュや中断したダウンロードの再開ができます。ファイルがなければ `404` を返します。相対パスはプロセスの作業ディレクトリではなく、アプリケーションの [base path](configuration.md#the-base-path) を基準に解決します。

> [!WARNING]
> `r.PathValue` からの生のファイル名など、信頼できないユーザー入力から直接パスを作ってはいけません。`..` を含むパスや `/` で始まるパスは、アプリケーションが読める任意のファイルをユーザーに読ませる可能性があります。`r.PathInt` が返す整数 ID を使う、データベースでパスを検索する、または [storage disk](filesystem.md) から配信してください。

<!-- If a file is stored without an extension, set its content type yourself with `WithHeader`: -->
拡張子なしで保存したファイルは、`WithHeader` でコンテンツタイプを設定します。

```go
return web.File(fmt.Sprintf("storage/avatars/%d", id)).WithHeader("Content-Type", "image/png")
```

<!-- If you generated a temporary file on disk only for this response, such as a one-off export, register a function with `r.OnFinish` that removes the file. Laravel calls the function once the response has been sent: -->
一度限りのエクスポートなど、このレスポンスのためだけに一時ファイルを作成した場合は、削除する関数を `r.OnFinish` に登録します。Laravel はレスポンスの送信後にその関数を呼び出します。

```go
path := "storage/exports/tmp-users.csv"

// Write the export...

r.OnFinish(func() { os.Remove(path) })

return web.Download(path, "users.csv")
```

<!-- For a file on one of your [storage disks](filesystem.md), such as an S3 bucket, use `web.DiskFile` and `web.DiskDownload`. Both take the disk and the file's path on the disk, and `storage.From` returns your application's default disk: -->
S3 バケットなどの [storage disks](filesystem.md) にあるファイルには、`web.DiskFile` と `web.DiskDownload` を使います。どちらもディスクとディスク内のパスを受け取り、`storage.From` はアプリケーションのデフォルトディスクを返します。

```go
return web.DiskDownload(storage.From(r), "invoices/2026-11.pdf", "invoice.pdf")
```

> [!NOTE]
> Laravel は `public` ディレクトリのファイルをルートなしで配信します。ハンドラーで配信の可否を判断する非公開ファイルには、`web.File` と `web.Download` を使います。

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, such as a CSV export, without writing a temporary file to disk first. Return `web.Attachment` with the file's name and any `io.Reader`, and Laravel sets the content type from the name: -->
CSV エクスポートなど、生成した内容を一時ファイルに書かずにダウンロードさせたい場合があります。ファイル名と任意の `io.Reader` を渡した `web.Attachment` を返すと、Laravel が名前からコンテンツタイプを設定します。

```go
package users

import (
	"encoding/csv"
	"strings"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	users, err := model.Query[models.User]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	var export strings.Builder

	rows := csv.NewWriter(&export)
	rows.Write([]string{"name", "email"})
	for _, user := range users {
		rows.Write([]string{user.Name, user.Email})
	}
	rows.Flush()

	return web.Attachment("users.csv", strings.NewReader(export.String()))
}
```

<!-- `web.Attachment` sends the content as it reads it, so you may also pass on a download from another service without holding it in memory. For example, this handler sends an invoice PDF that a billing service returns. Laravel closes the billing service's response body once the download has been sent: -->
`web.Attachment` は読み取りながら送るため、他のサービスからのダウンロードをメモリに保持せずに転送できます。たとえば次のハンドラーは、決済サービスが返す請求書 PDF を送ります。Laravel はダウンロード送信後に、そのサービスのレスポンスボディを閉じます。

```go
package invoices

import (
	"net/http"

	"go.laravel.com/httpclient"
	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	invoice, err := httpclient.EnsureSuccessful().
		Stream(r, http.MethodGet, "https://billing.example.com/invoices/7.pdf")
	if err != nil {
		return web.Fail(err)
	}

	return web.Attachment("invoice.pdf", invoice.Body)
}
```

<!-- For a large export, holding the entire file in memory isn't practical. Instead, return a [`web.StreamDownload`](#streamed-responses), which sends each row as your code writes it. -->
大規模なエクスポートでは、ファイル全体をメモリに保持するのは現実的ではありません。代わりに、コードが各行を書き込むたびに送信する [`web.StreamDownload`](#streamed-responses) を返します。

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an AI model's reply that arrives token by token or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each piece to the client as soon as your code writes it. -->
トークン単位で届く AI モデルの回答や、デプロイのリアルタイム出力など、生成に時間のかかるレスポンスがあります。ストリーミングレスポンスは全体の完成を待たず、コードが各部分を書き込むとすぐクライアントへ送ります。

<!-- To stream a response, return `web.Stream` with a function that writes the body. Laravel calls the function once your handler returns, and sends each write to the client right away: -->
レスポンスをストリーミングするには、本文を書く関数を渡した `web.Stream` を返します。Laravel はハンドラーが戻ると関数を呼び出し、各書き込みをすぐクライアントに送信します。

```go
package deploys

import (
	"fmt"
	"io"

	"go.laravel.com/web"
)

func Deploy(r *web.Request) *web.Response {
	return web.Stream(func(w io.Writer) error {
		for _, step := range []string{"Building", "Migrating", "Done"} {
			// Run the step...

			if _, err := fmt.Fprintln(w, step); err != nil {
				return err
			}
		}

		return nil
	})
}
```

<!-- A write fails once the client disconnects, so returning the write's error stops your function. If your function returns any other error, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client can tell the stream was cut short. By the time your function runs, Laravel has already sent the status and headers, so an error can't become an error page. Check what you can, such as whether the user may see the deployment, in the handler before you return the stream. -->
クライアントが切断すると書き込みは失敗するため、そのエラーを返すと関数が止まります。別のエラーを返した場合、Laravel はエラーを [reports](errors.md#reporting-errors) し、レスポンスを途中で終了して、クライアントが中断を認識できるようにします。関数の実行時にはステータスとヘッダーを送信済みなので、エラーページには変えられません。ユーザーにデプロイの閲覧権限があるかなど、確認可能な事項はストリームを返す前にハンドラー内で確認します。

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `WithHeader` onto the response: -->
ストリーミングレスポンスはデフォルトで `text/plain` を使います。別のコンテンツタイプを送るには、レスポンスに `WithHeader` をつなげます。

```go
func Answer(r *web.Request) *web.Response {
	return web.Stream(func(w io.Writer) error {
		_, err := io.WriteString(w, "# Summary\n\nHere is the streamed Markdown reply.")

		return err
	}).WithHeader("Content-Type", "text/markdown")
}
```

<!-- If you'd like the browser to save the stream as a file, return `web.StreamDownload` instead. It takes the file's name and the same kind of function, and sets the content type from the name. For example, this handler streams every post as a CSV row, reading the posts from the database 1,000 at a time with [`LazyByID`](models.md#chunking-and-streaming): -->
ブラウザにストリームをファイルとして保存させるには、代わりに `web.StreamDownload` を返します。ファイル名と同じ形式の関数を受け取り、名前からコンテンツタイプを設定します。たとえば次のハンドラーは、[`LazyByID`](models.md#chunking-and-streaming) で投稿を 1,000 件ずつ読み、すべてを CSV 行としてストリーミングします。

```go
package posts

import (
	"encoding/csv"
	"io"
	"strconv"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	posts := model.Query[models.Post]().LazyByID(r, 1000)

	return web.StreamDownload("posts.csv", func(w io.Writer) error {
		rows := csv.NewWriter(w)
		for post, err := range posts {
			if err != nil {
				return err
			}
			if err := rows.Write([]string{strconv.FormatInt(post.ID, 10), post.Title}); err != nil {
				return err
			}
		}

		rows.Flush()

		return rows.Error()
	})
}
```

<!-- The route's [timeout](routing.md#timeouts) covers the handler but not the stream, so a stream may run for as long as it has something to send. -->
ルートの [timeout](routing.md#timeouts) はハンドラーには適用されますが、ストリームには適用されません。そのため、送る内容がある限り実行を続けられます。

> [!NOTE]
> Laravel はハンドラーが戻った後、本文の送信前にセッションを保存します。[session](session.md) の変更は、ストリームを書く関数内ではなく、ストリームを返す前のハンドラーで行ってください。

<!-- On the frontend, you may consume a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
フロントエンドでは、`@laravel/stream-react` または `@laravel/stream-vue` の `useStream` フックでストリーミングレスポンスを利用できます。使用するフロントエンド向けのパッケージをインストールします。

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.Post` in `routes/web.go`, such as `route.Post("/deploy", deploys.Deploy)`. The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you invoke `send`, the hook automatically appends each incoming chunk to `data`: -->
`useStream` は `POST` リクエストを送るため、`routes/web.go` で `route.Post("/deploy", deploys.Deploy)` のように `route.Post` を使って登録します。フックは `web` グループが設定する `XSRF-TOKEN` クッキーから CSRF トークンを読み取ります。`send` を呼ぶと、受信する各チャンクを自動で `data` に追加します。

```tsx
import { useStream } from "@laravel/stream-react";

export default function Deploy() {
    const { data, isFetching, isStreaming, send } = useStream("/deploy");

    return (
        <div>
            <pre>{data}</pre>
            {isFetching && <p>Connecting...</p>}
            <button onClick={() => send({})} disabled={isStreaming}>
                Deploy
            </button>
        </div>
    );
}
```

<a name="streamed-json-responses"></a>
<!-- ### Streamed JSON responses -->
### Streamed JSON responses

<!-- When you need to return a large list as JSON, such as every user in your database, loading the entire list into memory at once can be slow and expensive. Instead, return `web.StreamJSON`, which encodes and sends each item as it arrives. -->
データベース内の全ユーザーなど、大きな一覧を JSON で返す場合、すべてを一度にメモリへ読み込むと遅くなり、コストもかかります。代わりに、各項目が届くたびにエンコードして送る `web.StreamJSON` を返します。

<!-- Pass `web.StreamJSON` an iterator, such as a model query's [`LazyByID`](models.md#chunking-and-streaming), which reads the rows from the database in batches. Laravel sends the items as a JSON array: -->
モデルクエリの [`LazyByID`](models.md#chunking-and-streaming) のように、データベースの行をバッチで読み取るイテレーターを `web.StreamJSON` に渡します。Laravel は項目を JSON 配列として送信します。

```go
package users

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return web.StreamJSON(model.Query[models.User]().LazyByID(r, 500)) // [{"id":1,...},...]
}
```

<!-- If you'd rather wrap the array in a JSON object under a top-level key, build a `web.JSONStream` with a `Key` and call its `Response` method: -->
配列を JSON オブジェクトの最上位キーの下に包むには、`Key` を持つ `web.JSONStream` を作り、`Response` メソッドを呼び出します。

```go
return web.JSONStream[models.User]{
	Items: model.Query[models.User]().LazyByID(r, 500),
	Key:   "users",
}.Response() // {"users":[{"id":1,...},...]}
```

<!-- If the query fails part way, Laravel [reports](errors.md#reporting-errors) the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. -->
クエリが途中で失敗すると、Laravel はエラーを [reports](errors.md#reporting-errors) し、レスポンスを途中で終了します。そのためクライアントには、完成したように見える一覧ではなく、不完全な JSON が届きます。

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
フロントエンドでは、`@laravel/stream-react` または `@laravel/stream-vue` の `useJsonStream` フックがレスポンスを読み取り、ストリーム終了後に JSON を解析します。

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
    email: string;
};

export default function Users() {
    const { data, send } = useJsonStream<{ users: User[] }>("/users");

    return (
        <div>
            <ul>
                {data?.users.map((user) => (
                    <li key={user.id}>{user.name}</li>
                ))}
            </ul>
            <button onClick={() => send({})}>Load Users</button>
        </div>
    );
}
```

<a name="event-streams"></a>
<!-- ### Event streams -->
### Event streams

<!-- When you want to push updates to a page as things happen on the server, such as a dashboard that shows how many posts there are as writers publish them, send server-sent events (`text/event-stream`) over one long-lived connection. Return `web.StreamEvents` with a function that calls `send` for each `web.Event` and returns any error. An event without a `Name` is sent as an `update` event. For example, this handler sends the number of posts every five seconds: -->
投稿が公開されるたびに件数を示すダッシュボードなど、サーバー上の変化をページへ通知したい場合は、一つの長時間接続でサーバー送信イベント（`text/event-stream`）を送ります。各 `web.Event` に対して `send` を呼び、発生したエラーを返す関数を `web.StreamEvents` に渡して返します。`Name` のないイベントは `update` として送信します。たとえば次のハンドラーは 5 秒ごとに投稿数を送ります。

```go
package posts

import (
	"time"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Count(r *web.Request) *web.Response {
	return web.StreamEvents(func(send func(web.Event) error) error {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		for {
			count, err := model.Query[models.Post]().Count(r)
			if err != nil {
				return err
			}
			if err := send(web.Event{Data: count}); err != nil {
				return err
			}

			select {
			case <-r.Done():
				return nil
			case <-ticker.C:
			}
		}
	})
}
```

<!-- `send` fails once the client disconnects, so returning its error stops the function cleanly. If your function returns any other error, Laravel [reports](errors.md#reporting-errors) it and ends the stream without sending the final `</stream>` event. Make the function stop when the request ends, as the example does with `r.Done()`, or it keeps running after the user leaves the page. If you already have an `iter.Seq[web.Event]` that can't fail, pass it to `web.Events` instead. -->
クライアントが切断すると `send` が失敗するため、そのエラーを返せば関数を正常に停止できます。別のエラーを返すと、Laravel は [reports](errors.md#reporting-errors) し、最後の `</stream>` イベントを送らず終了します。例の `r.Done()` のように、リクエスト終了時に関数も止めてください。そうしなければユーザーがページを離れても動作し続けます。失敗しない `iter.Seq[web.Event]` がすでにある場合は、代わりに `web.Events` へ渡します。

<!-- Laravel sends an event's `Data` as it is when the data is a string or a `[]byte`, and as JSON otherwise. If you'd like to give an event a custom name that the browser can listen for separately, set its `Name`. To send HTML, such as a table row for each post as it's published, pass a `web.Partial` with a view's name and its data, and Laravel renders the view for the event: -->
Laravel はイベントの `Data` が文字列または `[]byte` ならそのまま、その他なら JSON で送ります。ブラウザで個別にリッスンするカスタム名を付けるには、`Name` を設定します。投稿の公開ごとにテーブル行を送るなど、HTML を送信するには、ビュー名とデータを含む `web.Partial` を渡します。Laravel がイベント用にビューをレンダリングします。

```go
if err := send(web.Event{
	Name: "post-published",
	Data: web.Partial{View: "posts.row", Data: post},
}); err != nil {
	return err
}
```

<!-- On the frontend, the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for `update` events and updates `message` as each one arrives: -->
フロントエンドでは、`@laravel/stream-react` または `@laravel/stream-vue` の `useEventStream` フックが `update` イベントをリッスンし、届くたびに `message` を更新します。

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function PostCount() {
    const { message } = useEventStream("/posts/count");

    return <div>{message}</div>;
}
```

<!-- When the iterator runs out of events, Laravel sends a final `update` event containing `</stream>` so the `@laravel/stream` hooks know the stream has finished. If you consume the stream manually with the browser's `EventSource` API, close the connection when `</stream>` arrives so the browser doesn't reconnect automatically: -->
イテレーターのイベントが尽きると、Laravel は `</stream>` を含む最後の `update` イベントを送り、`@laravel/stream` フックに終了を知らせます。ブラウザの `EventSource` API で手動処理する場合は、`</stream>` が届いたら接続を閉じ、自動再接続を防ぎます。

```js
const source = new EventSource("/posts/count");

source.addEventListener("update", (event) => {
    if (event.data === "</stream>") {
        source.close();

        return;
    }

    console.log(event.data);
});
```

<!-- If you'd like to send a different final event, or omit it altogether, build a `web.EventStream` and call its `Response` method: -->
別の終了イベントを送る場合や終了イベント自体を省く場合は、`web.EventStream` を作り、`Response` メソッドを呼び出します。

```go
return web.EventStream{
	Events: events,
	End:    &web.Event{Name: "done", Data: "complete"},
}.Response()

return web.EventStream{
	Events:          events,
	WithoutEndEvent: true,
}.Response()
```

<!-- While no events arrive, Laravel sends a comment every 15 seconds so proxies don't close the connection. -->
イベントが届かない間は、プロキシに接続を閉じられないよう、Laravel が 15 秒ごとにコメントを送ります。

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may give it a function of its own that returns a `*web.Response`. For example, an API that queues background work might define an `Accepted` function that encodes a payload as JSON with a `202 Accepted` status: -->
複数のハンドラーが同じ種類のレスポンスを返す場合、`*web.Response` を返す専用関数を作れます。たとえばバックグラウンド処理をキューに入れる API では、ペイロードを JSON にエンコードして `202 Accepted` ステータスで送る `Accepted` 関数を定義できます。

```go
package responses

import (
	"net/http"

	"go.laravel.com/web"
)

// Accepted answers a request whose work was queued.
func Accepted(value any) *web.Response {
	return web.JSON(value).WithStatus(http.StatusAccepted)
}
```

<!-- Handlers may now return `responses.Accepted(job)`, and because it returns a `*web.Response`, they may chain `WithHeader`, `WithCookie`, and `WithoutCookie` onto it as they would onto any other response. -->
ハンドラーは `responses.Accepted(job)` を返せるようになります。戻り値は `*web.Response` なので、他のレスポンスと同様に `WithHeader`、`WithCookie`、`WithoutCookie` をつなげられます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests with the [test client](testing.md) and chain assertions onto each response. For example, these tests check that `/feed` returns an RSS content type and that saving the profile redirects back with a status message. `From` sets the page the request comes from, and `AssertRedirectBack` checks that the response redirected to that page: -->
ルートのレスポンスをテストするには、[test client](testing.md) でリクエストを送り、各レスポンスにアサーションをつなげます。たとえば次のテストは、`/feed` が RSS のコンテンツタイプを返すことと、プロフィール保存後に状態メッセージ付きで元のページへ戻ることを確認します。`From` はリクエスト元のページを設定し、`AssertRedirectBack` はそこへのリダイレクトを検証します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestTheFeedIsRSS(t *testing.T) {
	tests.New(t).Get("/feed").
		AssertOK().
		AssertHeader("Content-Type", "application/rss+xml")
}

func TestSavingTheProfileRedirectsBack(t *testing.T) {
	tests.New(t).From("/profile").Post("/profile", url.Values{"name": {"Taylor"}}).
		AssertRedirectBack().
		AssertSessionHas("status", "Profile saved.")
}
```

<!-- The test client reads a streamed response to its end before it returns, so `AssertSee` checks the stream's whole body. To learn more about asserting status codes, headers, cookies, redirects, and JSON responses, check out the testing guide's section on [available assertions](testing.md#available-assertions). If you'd like to inspect the page a redirect leads to, check out [following redirects](testing.md#following-redirects). -->
テストクライアントはストリーミングレスポンスを最後まで読み取ってから戻るため、`AssertSee` は本文全体を確認します。ステータス、ヘッダー、クッキー、リダイレクト、JSON レスポンスの検証の詳細は、テストガイドの [available assertions](testing.md#available-assertions) を参照してください。リダイレクト先のページを確認するには、[following redirects](testing.md#following-redirects) を参照してください。
