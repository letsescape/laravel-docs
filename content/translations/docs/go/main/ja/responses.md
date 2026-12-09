<!-- # Responses -->
# Responses

<!--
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
-->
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

<!-- Every route and handler in your application returns an HTTP response to send back to the user's browser or API client. In Laravel, every [handler](handlers.md) returns a `*web.Response`, whether it shows a page, answers an API client with JSON, or sends a file. -->
アプリケーション内のすべてのルートとハンドラは、ユーザーのブラウザやAPIクライアントに送り返すHTTPレスポンスを返します。Laravelでは、ページを表示する場合も、APIクライアントにJSONで応答する場合も、ファイルを送信する場合も、すべての[handler](handlers.md)が`*web.Response`を返します。

<!-- The `web` package has a function for each kind of response, such as `web.JSON`, `web.View`, and `web.Redirect`. Each function returns a response that you may keep changing before you return it, such as by setting its status code or attaching a header. -->
`web`パッケージには、`web.JSON`、`web.View`、`web.Redirect`など、レスポンスの種類ごとに関数が用意されています。各関数が返すレスポンスは、それを返すまでの間、ステータスコードの設定やヘッダーの追加などの変更を加えられます。

<a name="creating-responses"></a>
<!-- ## Creating responses -->
## Creating responses

<a name="text-and-json"></a>
<!-- ### Text and JSON -->
### Text and JSON

<!-- The most basic response is plain text, which you return with `web.Text`: -->
最も基本的なレスポンスはプレーンテキストで、`web.Text`で返します。

```go
return web.Text("Hello World")
```

<!-- When building an API or returning structured data, pass any value to `web.JSON`. Laravel encodes the value as JSON and sets the `Content-Type` header to `application/json`. Structs are encoded by their `json` tags, so a handler usually passes the model it loaded: -->
APIを構築する場合や構造化データを返す場合は、`web.JSON`に任意の値を渡します。Laravelはその値をJSONにエンコードし、`Content-Type`ヘッダーを`application/json`に設定します。構造体は`json`タグに従ってエンコードされるため、通常、ハンドラは読み込んだモデルを渡します。

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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

<!-- For a small payload where defining a struct would add nothing, you may pass a map instead: -->
構造体を定義しても利点がない小さなペイロードの場合は、代わりにマップを渡せます。

```go
return web.JSON(map[string]any{"status": "ok", "version": "1.0.0"})
```

<a name="html"></a>
<!-- ### HTML -->
### HTML

<!-- When you want to render an HTML page on the server, return a [view](views.md) with `web.View`. Pass the view's name and the data it renders: -->
サーバー上でHTMLページをレンダリングするには、`web.View`で[view](views.md)を返します。ビューの名前と、そのビューがレンダリングするデータを渡します。

```go
return web.View("posts.show", post)
```

<!-- Sometimes you already have HTML that you trust, such as a terms of service page that your build step generates from Markdown. Pass it to `web.HTML` to send it as an HTML page. `web.HTML` sends the string exactly as you give it, so escape any value from your users that you put in it. A view escapes every value for you: -->
ビルド処理でMarkdownから生成した利用規約ページなど、信頼できるHTMLがすでにある場合もあります。それを`web.HTML`に渡すと、HTMLページとして送信できます。`web.HTML`は渡された文字列をそのまま送信するため、その中に含めるユーザー由来の値はすべてエスケープしてください。ビューでは、すべての値が自動的にエスケープされます。

```go
return web.HTML(terms)
```

<a name="inertia"></a>
<!-- ### Inertia -->
### Inertia

<!-- If you'd like to build your frontend in React, Vue, or Svelte without building and maintaining a separate API, you may return an [Inertia](inertia.md) response instead of a server-rendered view. Pass the name of your frontend page component and its props to `inertia.Render`: -->
別個のAPIを構築・保守せずにReact、Vue、Svelteでフロントエンドを構築したい場合は、サーバーでレンダリングするビューの代わりに[Inertia](inertia.md)レスポンスを返すことができます。フロントエンドのページコンポーネント名とそのpropsを`inertia.Render`に渡します:

```go
package posts

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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
Inertiaページのレンダリング、データの共有、フロントエンドでのフォーム処理について詳しくは、[Inertia guide](inertia.md)をご覧ください。

<a name="created-and-no-content"></a>
<!-- ### Created and no content -->
### Created and no content

<!-- When building a JSON API, you'll usually respond with `201 Created` after creating a resource and `204 No Content` after deleting one. `web.Created` encodes a value as JSON with a `201` status, and `web.NoContent` sends an empty `204` response: -->
JSON APIを構築する場合、通常はリソースの作成後に`201 Created`を返し、削除後に`204 No Content`を返します。`web.Created`は値をJSONとしてエンコードして`201`ステータスで返し、`web.NoContent`は空の`204`レスポンスを送信します:

```go
return web.Created(post)

return web.NoContent()
```

<a name="status-codes-and-headers"></a>
<!-- ### Status codes and headers -->
### Status codes and headers

<!-- Sometimes a handler needs to respond with a status code other than `200 OK`, such as `202 Accepted` after queuing a background export. To set the status code, chain `WithStatus` onto any response. To attach a header, chain `WithHeader`: -->
バックグラウンドでのエクスポートをキューに追加した後に`202 Accepted`を返す場合など、ハンドラが`200 OK`以外のステータスコードで応答する必要があることがあります。ステータスコードを設定するには、任意のレスポンスに`WithStatus`をチェーンします。ヘッダーを付加するには、`WithHeader`をチェーンします:

```go
import "net/http"

return web.JSON(post).
	WithStatus(http.StatusAccepted).
	WithHeader("X-Post-Version", "2")
```

<!-- A header you attach with `WithHeader` replaces any existing header of the same name, including defaults such as a view's `Content-Type`. If you'd like to add a second value instead, use the response's `Header` field, which is a standard `http.Header`, as in `res.Header.Add("Link", next)`. -->
`WithHeader`で付加したヘッダーは、ビューの`Content-Type`などのデフォルト値を含め、同じ名前の既存のヘッダーを置き換えます。代わりに2つ目の値を追加したい場合は、`res.Header.Add("Link", next)`のように、標準の`http.Header`であるレスポンスの`Header`フィールドを使用します。

<!-- To respond with an error status, return `web.Abort` with the status, or `web.Fail` with an error. Laravel renders the [error](errors.md) as a page for browsers and as JSON for API clients. Headers and cookies you chain onto an error response are sent with its page or JSON: -->
エラーステータスで応答するには、ステータスを指定した`web.Abort`、またはエラーを指定した`web.Fail`を返します。Laravelは[error](errors.md)を、ブラウザ向けにはページとして、APIクライアント向けにはJSONとしてレンダリングします。エラーレスポンスにチェーンしたヘッダーとCookieは、そのページまたはJSONとともに送信されます:

```go
return web.Abort(http.StatusServiceUnavailable).WithHeader("Retry-After", "60")
```

<!-- To set caching headers on a whole route, use the [`CacheHeaders` middleware](middleware.md#cache-headers). -->
ルート全体にキャッシュヘッダーを設定するには、[`CacheHeaders` middleware](middleware.md#cache-headers)を使用します。

<a name="cookies"></a>
<!-- ### Cookies -->
### Cookies

<!-- Sometimes a handler needs to store a small value in the user's browser, such as their preferred color theme. You may attach a cookie to any response with `WithCookie`, and remove a cookie from the browser with `WithoutCookie`: -->
ハンドラが、ユーザーの好みのカラーテーマなどの小さな値をユーザーのブラウザに保存する必要があることがあります。`WithCookie`で任意のレスポンスにCookieを付加し、`WithoutCookie`でブラウザからCookieを削除できます:

```go
import "github.com/laravel/go-framework/cookie"

return web.Back().WithCookie(cookie.Forever("theme", "dark"))

return web.Back().WithoutCookie("theme")
```

<!-- To learn more about cookie lifetimes, attributes, and how Laravel encrypts cookies, check out the [cookies guide](cookies.md). -->
Cookieの有効期間、属性、LaravelによるCookieの暗号化について詳しくは、[cookies guide](cookies.md)を参照してください。

<a name="redirects"></a>
<!-- ## Redirects -->
## Redirects

<!-- After saving a form or completing an action, you'll usually send the user to another page rather than render one directly. To redirect to a path or a full URL, such as a payment provider's checkout page, return `web.Redirect`. To send the user back to the page they came from, return `web.Back`: -->
フォームを保存したり、操作を完了したりした後は、通常、ページを直接レンダリングするのではなく、ユーザーを別のページへ移動させます。パスや、決済プロバイダーの購入手続きページなどの完全なURLにリダイレクトするには、`web.Redirect`を返します。ユーザーを元のページに戻すには、`web.Back`を返します。

```go
return web.Redirect("/dashboard")

return web.Back()
```

<!-- You don't need to redirect back yourself when a submitted form is invalid. When you pass a validation error to `web.Fail`, Laravel redirects the user back to the form with the errors and their input. To learn more, check out the validation guide's section on [validation responses](validation.md#validation-responses). -->
送信されたフォームが無効な場合、自分で元のページへリダイレクトする必要はありません。バリデーションエラーを`web.Fail`に渡すと、Laravelはエラーと入力内容を伴ってユーザーをフォームにリダイレクトします。詳しくは、バリデーションガイドの[validation responses](validation.md#validation-responses)のセクションを参照してください。

<a name="redirecting-to-routes"></a>
<!-- ### Redirecting to routes -->
### Redirecting to routes

<!-- To redirect to one of your application's [named routes](routing.md#named-routes), return `web.RedirectRoute` with the route's name. If you change the route's path later, the redirect follows it. Pass the route's parameters after the name, as names and values in pairs. For example, this redirects to the page of the post a handler created: -->
アプリケーションの[named routes](routing.md#named-routes)のいずれかにリダイレクトするには、ルート名を指定して`web.RedirectRoute`を返します。後でルートのパスを変更しても、リダイレクトはその変更に追従します。ルートのパラメータは、ルート名の後に名前と値のペアで渡します。たとえば、次の例では、ハンドラが作成した投稿のページにリダイレクトします。

```go
return web.RedirectRoute("posts.show", "post", post.ID)
```

<!-- To scroll the user to a specific section of the destination page, such as the comments on a post, chain `WithFragment` onto the redirect. For example, this redirects to `/posts/42#comments`: -->
投稿のコメントなど、リダイレクト先ページの特定のセクションまでスクロールさせるには、リダイレクトに`WithFragment`をチェーンします。たとえば、次の例では`/posts/42#comments`にリダイレクトします。

```go
return web.RedirectRoute("posts.show", "post", post.ID).WithFragment("comments")
```

<a name="redirecting-with-flashed-session-data"></a>
<!-- ### Redirecting with flashed session data -->
### Redirecting with flashed session data

<!-- Redirecting to a new page and [flashing data to the session](session.md#flash-data) often go together, such as showing a banner that confirms a form was saved. To flash a value for the next request, chain `With` onto the redirect: -->
新しいページへのリダイレクトと[flashing data to the session](session.md#flash-data)は、フォームが保存されたことを確認するバナーの表示などで、よく組み合わせて使われます。次のリクエスト用に値をフラッシュするには、リダイレクトに`With`をチェーンします。

```go
return web.RedirectRoute("profile.edit").With("status", "Profile saved.")
```

<!-- The flashed value is available only for the next request. A view may read it from the session, and a handler may read it with `session.Value`: -->
フラッシュされた値は、次のリクエストでのみ利用できます。ビューではセッションから読み取ることができ、ハンドラでは`session.Value`を使って読み取ることができます。

```go
import "github.com/laravel/go-framework/session"

status, _ := session.Value[string](r.Session(), "status")
```

<!-- If a check of your own fails and you send the user back to the form, chain `WithInput` with the request's input, so the form can [fill itself back in](requests.md#old-input) with what the user typed: -->
独自のチェックが失敗してユーザーをフォームに戻す場合は、リクエストの入力内容を指定して`WithInput`をチェーンします。これにより、ユーザーが入力した内容でフォームを[fill itself back in](requests.md#old-input)できるようになります。

```go
return web.Back().WithInput(r.All()).With("error", "That email is taken.")
```

<!-- Because flash data is stored in the session, `With` and `WithInput` only work on routes in the `web` middleware group. -->
フラッシュデータはセッションに保存されるため、`With` と `WithInput` は `web` ミドルウェアグループ内のルートでのみ機能します。

<a name="redirecting-to-the-intended-page"></a>
<!-- ### Redirecting to the intended page -->
### Redirecting to the intended page

<!-- When a guest visits a page that requires authentication, the [`Authenticate`](authentication.md#redirecting-guests) middleware stores the page's URL in the session and sends the guest to your login page. After they log in, `auth.RedirectIntended` sends them on to the page they originally requested. If the session holds no such page, it redirects to the path you pass it: -->
ゲストが認証を必要とするページにアクセスすると、[`Authenticate`](authentication.md#redirecting-guests) ミドルウェアはそのページの URL をセッションに保存し、ゲストをログインページに移動させます。ログイン後、`auth.RedirectIntended` はゲストを最初にリクエストしたページに移動させます。セッションにそのようなページが保存されていない場合は、渡されたパスにリダイレクトします:

```go
import "github.com/laravel/go-framework/auth"

// Log the user in...

return auth.RedirectIntended("/dashboard")
```

<a name="redirect-status-codes"></a>
<!-- ### Redirect status codes -->
### Redirect status codes

<!-- By default, redirects respond with a `302 Found` status code. For a page that has moved for good, set a `301 Moved Permanently` status with `WithStatus`: -->
デフォルトでは、リダイレクトは `302 Found` ステータスコードで応答します。恒久的に移動したページには、`WithStatus` を使用して `301 Moved Permanently` ステータスを設定します:

```go
return web.Redirect("/pricing").WithStatus(http.StatusMovedPermanently)
```

<!-- If the old address needs no handler of its own, you may register a [redirect route](routing.md#redirect-routes) instead. -->
古いアドレスに専用のハンドラーが不要な場合は、代わりに [redirect route](routing.md#redirect-routes) を登録できます。

<!-- If your application uses Inertia, Laravel [turns `302` redirects into `303`](inertia.md#redirects) after `PUT`, `PATCH`, and `DELETE` requests, so you don't need to set the status yourself. -->
アプリケーションで Inertia を使用している場合、Laravel は `PUT`、`PATCH`、`DELETE` リクエストの後に [turns `302` redirects into `303`](inertia.md#redirects) ため、自分でステータスを設定する必要はありません。

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- Some files shouldn't be publicly accessible, such as invoices and reports that only their owner should see. After checking that the user has access, you may return a file on disk from your handler. -->
所有者だけが閲覧すべき請求書やレポートなど、公開すべきでないファイルもあります。ユーザーにアクセス権があることを確認した後、ハンドラーからディスク上のファイルを返すことができます。

<a name="file-downloads"></a>
<!-- ### File downloads -->
### File downloads

<!-- To prompt the user's browser to download a file, return `web.Download` with the file's path and the name the browser should save it under. Pass `""` as the name to keep the file's own name: -->
ユーザーのブラウザーにファイルのダウンロードを促すには、ファイルのパスとブラウザーで保存する際の名前を指定して `web.Download` を返します。ファイル自体の名前を維持するには、名前として `""` を渡します:

```go
return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
```

<a name="file-responses"></a>
<!-- ### File responses -->
### File responses

<!-- To display a file in the browser instead of downloading it, such as an image or a PDF, return `web.File`: -->
画像や PDF などのファイルをダウンロードする代わりにブラウザーで表示するには、`web.File` を返します:

```go
return web.File("storage/reports/summary.pdf")
```

<!-- For both `web.Download` and `web.File`, Laravel sets the `Content-Type` header from the file's extension and answers range requests, so a browser can seek within a video and resume an interrupted download. If the file doesn't exist, Laravel responds with a `404`. Relative paths start at your application's [base path](configuration.md#the-base-path) rather than the process's working directory. -->
`web.Download` と `web.File` のどちらでも、Laravel はファイルの拡張子から `Content-Type` ヘッダーを設定し、範囲リクエストに応答するため、ブラウザーは動画内のシークや中断されたダウンロードの再開ができます。ファイルが存在しない場合、Laravel は `404` を返します。相対パスは、プロセスの作業ディレクトリではなく、アプリケーションの [base path](configuration.md#the-base-path) を起点とします。

<!-- If a file is stored without an extension, set its content type yourself with `WithHeader`: -->
ファイルが拡張子なしで保存されている場合は、`WithHeader` を使ってコンテンツタイプを自分で設定してください。

```go
return web.File(fmt.Sprintf("storage/avatars/%d", user.ID)).WithHeader("Content-Type", "image/png")
```

<!-- If you generated a temporary file only for this response, such as a one-off export, register a function with `r.OnFinish` that removes the file. Laravel calls the function once the response has been sent: -->
一度限りのエクスポートなど、このレスポンスのためだけに一時ファイルを生成した場合は、ファイルを削除する関数を `r.OnFinish` に登録してください。Laravel はレスポンスの送信が完了すると、その関数を呼び出します。

```go
r.OnFinish(func() { os.Remove(path) })

return web.Download(path, "export.zip")
```

<!-- For a file on one of your [storage disks](filesystem.md), such as an S3 bucket, use `web.DiskFile` and `web.DiskDownload`. Both take the disk and the file's path on the disk: -->
S3 バケットなど、[storage disks](filesystem.md) のいずれかにあるファイルには、`web.DiskFile` と `web.DiskDownload` を使ってください。どちらもディスクと、そのディスク上のファイルのパスを受け取ります。

```go
return web.DiskDownload(storage.From(r), "invoices/2026-11.pdf", "invoice.pdf")
```

<!--
> [!NOTE]
> Laravel serves the files in your `public` directory without a route. Use `web.File` and `web.Download` for private files that your handlers decide whether to serve.
-->
> [!NOTE]
> Laravel は、`public` ディレクトリ内のファイルをルートなしで配信します。配信するかどうかをハンドラーで判断する非公開ファイルには、`web.File` と `web.Download` を使ってください。

<!--
> [!WARNING]
> Never build a file's path from the request's input without checking it. A path made from `r.PathValue("name")` can name any file your application can read. Look the path up in your database by an ID instead, or serve the file from a [storage disk](filesystem.md).
-->
> [!WARNING]
> リクエストの入力を検証せずに、そこからファイルのパスを組み立ててはいけません。`r.PathValue("name")` から作成したパスは、アプリケーションが読み取れる任意のファイルを指す可能性があります。代わりに、ID を使ってデータベースからパスを検索するか、[storage disk](filesystem.md) からファイルを配信してください。

<a name="downloads-of-generated-content"></a>
<!-- ### Downloads of generated content -->
### Downloads of generated content

<!-- Sometimes you want to offer generated content as a download, such as a CSV export, without writing a temporary file to disk first. Return `web.Attachment` with the file's name and any `io.Reader`, and Laravel sets the content type from the name: -->
CSV エクスポートなど、生成したコンテンツを、先に一時ファイルとしてディスクに書き込まずにダウンロードできるようにしたい場合があります。ファイル名と任意の `io.Reader` を指定して `web.Attachment` を返すと、Laravel はその名前からコンテンツタイプを設定します。

```go
return web.Attachment("users.csv", strings.NewReader(csv))
```

<!-- `web.Attachment` sends the content as it reads it, so you may also pass on a download from another service without holding it in memory. For example, this handler sends an invoice PDF that a billing service returns. Laravel closes the billing service's response body once the download has been sent: -->
`web.Attachment` はコンテンツを読み取りながら送信するため、別のサービスからのダウンロードをメモリに保持せずに、そのまま転送することもできます。たとえば、このハンドラーは請求サービスが返す請求書 PDF を送信します。Laravel はダウンロードの送信が完了すると、請求サービスのレスポンスボディを閉じます。

```go
package invoices

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

func Download(r *web.Request) *web.Response {
	request, err := http.NewRequestWithContext(r, http.MethodGet, "https://billing.example.com/invoices/7.pdf", nil)
	if err != nil {
		return web.Fail(err)
	}

	invoice, err := http.DefaultClient.Do(request)
	if err != nil {
		return web.Fail(err)
	}

	return web.Attachment("invoice.pdf", invoice.Body)
}
```

<!-- For a large export that your application writes row by row, use [`web.StreamDownload`](#streamed-responses), which sends each row as your code writes it. -->
アプリケーションが行ごとに書き出す大規模なエクスポートには、[`web.StreamDownload`](#streamed-responses)を使用してください。コードが各行を書き出すたびに、その行を送信します。

<a name="streamed-responses"></a>
<!-- ## Streamed responses -->
## Streamed responses

<!-- Some responses take a while to produce, such as an export of every post or the live output of a deployment. Instead of waiting until the entire response is ready, a streamed response sends each piece to the client as soon as your code writes it. -->
すべての投稿のエクスポートやデプロイのリアルタイム出力など、生成に時間がかかるレスポンスもあります。ストリーミングレスポンスは、レスポンス全体の準備が整うまで待つ代わりに、コードが各部分を書き出すとすぐにクライアントに送信します。

<!-- To stream a response, return `web.Stream` with a function that writes the body. Laravel calls the function once your handler returns. For example, this handler streams every post as a CSV row, reading the posts from the database 1,000 at a time: -->
レスポンスをストリーミングするには、本文を書き出す関数を指定して`web.Stream`を返します。Laravelはハンドラーがリターンすると、その関数を呼び出します。たとえば、次のハンドラーはデータベースから投稿を一度に1,000ずつ読み取り、すべての投稿をCSVの行としてストリーミングします。

```go
package posts

import (
	"encoding/csv"
	"io"
	"strconv"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Export(r *web.Request) *web.Response {
	posts := model.Query[models.Post]().LazyByID(r, 1000)

	return web.Stream(func(w io.Writer) error {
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
	}).WithHeader("Content-Type", "text/csv")
}
```

<!-- A write fails once the client disconnects, so returning the write's error stops your function. If your function returns any other error, Laravel [reports](errors.md) the error and ends the response abruptly, so the client can tell the stream was cut short. By the time your function runs, Laravel has already sent the status and headers, so an error can't become an error page. Check what you can, such as whether the user may see the posts, in the handler before you return the stream. -->
クライアントが切断すると書き込みが失敗するため、その書き込みエラーを返すことで関数が停止します。関数がそれ以外のエラーを返した場合、Laravelはそのエラーを[reports](errors.md)し、レスポンスを突然終了するため、クライアントはストリームが途中で途切れたことを認識できます。関数が実行される時点では、Laravelはすでにステータスとヘッダーを送信しているため、エラーをエラーページにすることはできません。ユーザーが投稿を閲覧できるかどうかなど、確認できることはストリームを返す前にハンドラー内で確認してください。

<!-- Streamed responses use `text/plain` by default. To send another content type, chain `WithHeader` onto the response, as the example does. -->
ストリーミングレスポンスはデフォルトで`text/plain`を使用します。別のコンテンツタイプで送信するには、例のようにレスポンスに`WithHeader`をチェーンします。

<!-- If you'd like the browser to save the stream as a file, such as `posts.csv`, return `web.StreamDownload` instead. It takes the file's name and the same kind of function, and sets the content type from the name: -->
ブラウザーにストリームを`posts.csv`などのファイルとして保存させたい場合は、代わりに`web.StreamDownload`を返します。これはファイル名と同じ種類の関数を受け取り、名前からコンテンツタイプを設定します。

```go
return web.StreamDownload("posts.csv", func(w io.Writer) error {
	// Write the rows...

	return nil
})
```

<!-- The route's [timeout](routing.md#timeouts) covers the handler but not the stream, so a stream may run for as long as it has something to send. -->
ルートの[timeout](routing.md#timeouts)はハンドラーに適用されますが、ストリームには適用されないため、ストリームは送信するものがある限り実行を続けられます。

<!--
> [!NOTE]
> Laravel saves the session after your handler returns and before it sends the response body. Make any [session](session.md) changes in the handler before returning the stream, not inside the function that writes it.
-->
> [!NOTE]
> Laravelは、ハンドラーがリターンした後、レスポンス本文を送信する前にセッションを保存します。[session](session.md)の変更は、ストリームを書き出す関数内ではなく、ストリームを返す前にハンドラー内で行ってください。

<!-- On the frontend, you may read a streamed response with the `useStream` hook from `@laravel/stream-react` or `@laravel/stream-vue`. Install the package for your frontend: -->
フロントエンドでは、`@laravel/stream-react` または `@laravel/stream-vue` の `useStream` フックでストリーミングレスポンスを読み取れます。フロントエンド用のパッケージをインストールしてください:

```shell
npm install @laravel/stream-react
```

<!-- `useStream` sends a `POST` request, so register the route with `route.Post` in `routes/web.go`, such as `route.Post("/deploy", deploys.Deploy)`. The hook reads the CSRF token from the `XSRF-TOKEN` cookie that the `web` group sets. Once you call `send`, the hook appends each incoming chunk to `data`: -->
`useStream` は `POST` リクエストを送信するため、`route.Post("/deploy", deploys.Deploy)` のように、`routes/web.go` 内で `route.Post` を使ってルートを登録してください。このフックは、`web` グループが設定する `XSRF-TOKEN` CookieからCSRFトークンを読み取ります。`send` を呼び出すと、フックは受信した各チャンクを `data` に追加します:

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

<!-- When you need to return a large list as JSON, such as every user in your database, loading the entire list into memory at once can be slow and expensive. Instead, return `web.StreamJSON` with an iterator, such as a model query's [`LazyByID`](models.md#chunking-and-streaming), which reads the rows in batches. Laravel sends the items as a JSON array, one item at a time: -->
データベース内のすべてのユーザーなど、大量のリストをJSONとして返す必要がある場合、リスト全体を一度にメモリへ読み込むと、時間がかかり、多くのリソースを消費することがあります。代わりに、行をバッチ単位で読み取るモデルクエリの [`LazyByID`](models.md#chunking-and-streaming) などのイテレーターを使って、`web.StreamJSON` を返してください。Laravelは項目をJSON配列として、1項目ずつ送信します:

```go
package users

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return web.StreamJSON(model.Query[models.User]().LazyByID(r, 500)) // [{"id":1,...},...]
}
```

<!-- If the query fails part way, Laravel reports the error and ends the response abruptly, so the client sees incomplete JSON rather than a list that looks finished. -->
クエリが途中で失敗すると、Laravelはエラーを報告してレスポンスを突然終了するため、クライアントには、完了したように見えるリストではなく、不完全なJSONが届きます。

<!-- If you'd rather wrap the array in a JSON object under a top-level key, build a `web.JSONStream` with a `Key` and call its `Response` method: -->
配列をJSONオブジェクトのトップレベルキーの下にラップしたい場合は、`Key` を指定して `web.JSONStream` を作成し、その `Response` メソッドを呼び出してください:

```go
return web.JSONStream[models.User]{
	Items: model.Query[models.User]().LazyByID(r, 500),
	Key:   "users",
}.Response() // {"users":[{"id":1,...},...]}
```

<!-- On the frontend, the `useJsonStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` reads the streamed response and parses the JSON once the stream finishes: -->
フロントエンドでは、`@laravel/stream-react` または `@laravel/stream-vue` の `useJsonStream` フックがストリーミングレスポンスを読み取り、ストリームの終了後にJSONを解析します:

```tsx
import { useJsonStream } from "@laravel/stream-react";

type User = {
    id: number;
    name: string;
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

<!-- When you want to push updates to a page as things happen on the server, such as a dashboard that shows how many posts there are as writers publish them, send server-sent events over one long-lived connection. Return `web.Events` with an iterator that yields each `web.Event`. For example, this handler sends the number of posts every five seconds: -->
投稿者が投稿を公開するたびに投稿数を表示するダッシュボードなど、サーバーで何かが起きるたびにページへ更新をプッシュしたい場合は、長時間維持する1つの接続を介してサーバー送信イベントを送信します。各 `web.Event` を生成するイテレーターを使って、`web.Events` を返してください。たとえば、このハンドラーは5秒ごとに投稿数を送信します:

```go
package posts

import (
	"time"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Count(r *web.Request) *web.Response {
	return web.Events(func(yield func(web.Event) bool) {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()

		for {
			count, err := model.Query[models.Post]().Count(r)
			if err != nil || !yield(web.Event{Name: "count", Data: count}) {
				return
			}

			select {
			case <-r.Done():
				return
			case <-ticker.C:
			}
		}
	})
}
```

<!-- The stream ends when your iterator returns. Make the iterator stop when the request ends, as the example does with `r.Done()`, or it keeps running after the user leaves the page. -->
イテレーターがリターンすると、ストリームは終了します。この例で `r.Done()` を使っているように、リクエストが終了したらイテレーターを停止するようにしてください。そうしないと、ユーザーがページを離れた後も実行され続けます。

<!-- Laravel sends an event's `Data` as it is when the data is a string or a `[]byte`, and as JSON otherwise. If you'd like to send HTML, such as a table row for each post as it's published, pass a `web.Partial` with a view's name and its data. Laravel renders the view for each event: -->
Laravel は、データが文字列または `[]byte` の場合はイベントの `Data` をそのまま送信し、それ以外の場合は JSON として送信します。投稿が公開されるたびにその投稿のテーブル行を送信するなど、HTML を送信したい場合は、ビュー名とそのデータを指定した `web.Partial` を渡します。Laravel はイベントごとにビューをレンダリングします。

```go
yield(web.Event{Name: "post-published", Data: web.Partial{View: "posts.row", Data: post}})
```

<!-- An event without a `Name` is an `update` event, which the `useEventStream` hook from `@laravel/stream-react` or `@laravel/stream-vue` listens for. The hook updates `message` as each event arrives: -->
`Name` のないイベントは `update` イベントであり、`@laravel/stream-react` または `@laravel/stream-vue` の `useEventStream` フックがこれをリッスンします。このフックはイベントが到着するたびに `message` を更新します。

```tsx
import { useEventStream } from "@laravel/stream-react";

export default function Progress() {
    const { message } = useEventStream("/progress");

    return <div>{message}</div>;
}
```

<a name="responses-of-your-own"></a>
<!-- ## Responses of your own -->
## Responses of your own

<!-- If several handlers in your application return the same kind of response, you may give it a function of its own that returns a `*web.Response`. For example, an API that queues background work might define an `Accepted` function that encodes a payload as JSON with a `202 Accepted` status: -->
アプリケーション内の複数のハンドラーが同じ種類のレスポンスを返す場合は、`*web.Response` を返す専用の関数を用意できます。たとえば、バックグラウンド処理をキューに入れる API では、ペイロードを JSON にエンコードし、`202 Accepted` ステータスを付ける `Accepted` 関数を定義できます。

```go
package responses

import (
	"net/http"

	"github.com/laravel/go-framework/web"
)

// Accepted answers a request whose work was queued.
func Accepted(value any) *web.Response {
	return web.JSON(value).WithStatus(http.StatusAccepted)
}
```

<!-- Handlers may now return `responses.Accepted(job)`, and chain `WithHeader` or `WithCookie` onto it as they would onto any other `*web.Response`. -->
これでハンドラーは `responses.Accepted(job)` を返し、ほかの `*web.Response` と同様に、`WithHeader` や `WithCookie` をチェーンできるようになります。

<!-- If your response needs the request, such as to read the session, finish the response with `Then`. Laravel calls the function you pass to `Then` with the request and the response once the handler returns. -->
セッションを読み取る場合など、レスポンスにリクエストが必要な場合は、`Then` でレスポンスを仕上げます。Laravel はハンドラーから処理が戻ると、`Then` に渡した関数を、リクエストとレスポンスを引数として呼び出します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test the responses your routes return, send requests with the [test client](testing.md) and chain assertions onto each response. For example, this test checks that saving the profile redirects back with a status message, and that the API returns the user as JSON: -->
ルートが返すレスポンスをテストするには、[test client](testing.md) でリクエストを送信し、各レスポンスにアサーションをチェーンします。たとえば、このテストでは、プロフィールを保存するとステータスメッセージ付きで元のページにリダイレクトされることと、API がユーザーを JSON として返すことを確認します。

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestSavingTheProfileRedirectsBack(t *testing.T) {
	client := tests.New(t)

	client.Post("/profile", url.Values{"name": {"Taylor"}}).
		AssertRedirect("/profile").
		AssertSessionHas("status", "Profile saved.")

	client.Get("/api/users/1").
		AssertOK().
		AssertHeader("Content-Type", "application/json").
		AssertJSONPath("name", "Taylor")
}
```

<!-- The test client reads a streamed response to its end before it returns, so `AssertSee` checks the stream's whole body. To learn more about asserting status codes, headers, cookies, redirects, and JSON, check out the testing guide's section on [available assertions](testing.md#available-assertions). -->
テストクライアントは、ストリーミングレスポンスを最後まで読み取ってから処理を返すため、`AssertSee` はストリームの本文全体をチェックします。ステータスコード、ヘッダー、Cookie、リダイレクト、JSON のアサーションについて詳しくは、テストガイドの [available assertions](testing.md#available-assertions) のセクションを参照してください。
