<!-- # HTTP client -->
# HTTP client

<!--
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable clients](#base-urls-and-reusable-clients)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Hooks](#hooks)
    - [Transports and redirects](#transports-and-redirects)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Making requests](#making-requests)
    - [Responses](#responses)
    - [Request data](#request-data)
    - [Attaching files](#attaching-files)
    - [Headers](#headers)
    - [Authentication](#authentication)
    - [Base URLs and reusable clients](#base-urls-and-reusable-clients)
    - [URL parameters](#url-parameters)
    - [Timeouts](#timeouts)
    - [Retries](#retries)
    - [Error handling](#error-handling)
- [Concurrent requests](#concurrent-requests)
- [Streaming responses](#streaming-responses)
    - [Server-sent events](#server-sent-events)
- [Configuring the client](#configuring-the-client)
    - [Hooks](#hooks)
    - [Transports and redirects](#transports-and-redirects)
- [Logging](#logging)
- [Testing](#testing)
    - [Faking responses](#faking-responses)
    - [Response sequences](#response-sequences)
    - [Fake callbacks](#fake-callbacks)
    - [Faking streamed responses](#faking-streamed-responses)
    - [Inspecting requests](#inspecting-requests)
    - [Stray requests](#stray-requests)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications call other services' APIs. For example, you may fetch a user's GitHub profile, charge a card through a payment provider, or post to a customer's webhook. Laravel's HTTP client gives every request a timeout, retries a request when you ask it to, and turns failures into errors you can return with `web.Fail`. In your tests, you may fake every response, so your test suite never touches the network. -->
ほとんどのアプリケーションは、ほかのサービスのAPIを呼び出します。たとえば、ユーザーのGitHubプロフィールを取得したり、決済プロバイダーを通じてカードに請求したり、顧客のWebhookに投稿したりします。LaravelのHTTPクライアントは、すべてのリクエストにタイムアウトを設定し、指定に応じてリクエストを再試行し、失敗を`web.Fail`で返せるエラーに変換します。テストではすべてのレスポンスを偽装できるため、テストスイートがネットワークにアクセスすることはありません。

<!-- The client lives in the `httpclient` package and is built on `net/http`. Every request takes a context, which carries your application's client. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each request goes through your application's client, your [settings](#configuring-the-client) and your tests' [fakes](#testing) apply to every request. -->
クライアントは`httpclient`パッケージにあり、`net/http`を基盤に構築されています。すべてのリクエストは、アプリケーションのクライアントを保持するコンテキストを受け取ります。ハンドラーは`r`を渡し、ジョブ、リスナー、コマンドは受け取った`ctx`を渡します。各リクエストはアプリケーションのクライアントを経由するため、[settings](#configuring-the-client)とテストの[fakes](#testing)がすべてのリクエストに適用されます。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- To make a request, call `Get`, `Post`, `Put`, `Patch`, `Delete`, or `Head` with the context and the URL. You may chain options before the call, as later sections show. For example, this handler fetches a GitHub profile: -->
リクエストを送信するには、コンテキストとURLを指定して、`Get`、`Post`、`Put`、`Patch`、`Delete`、または`Head`を呼び出します。後のセクションで示すように、呼び出しの前にオプションをチェーンできます。たとえば、次のハンドラーはGitHubプロフィールを取得します。

```go
package profiles

import (
	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/web"
)

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Get(r, "https://api.github.com/users/taylorotwell")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- Sending a request reads the whole response. You get the response back whatever its status, so a `404` isn't an error. The error is non-nil only when the request couldn't be sent or never got a response. To treat a failed status as an error, check out the section on [error handling](#error-handling). For any other HTTP method, use `Send(ctx, method, url)`. -->
リクエストを送信すると、レスポンス全体が読み込まれます。ステータスにかかわらずレスポンスが返されるため、`404`はエラーではありません。エラーが非nilになるのは、リクエストを送信できなかった場合、またはレスポンスを受信できなかった場合だけです。失敗を示すステータスをエラーとして扱うには、[error handling](#error-handling)のセクションを参照してください。それ以外のHTTPメソッドには、`Send(ctx, method, url)`を使用します。

<a name="responses"></a>
<!-- ### Responses -->
### Responses

<!-- A `*httpclient.Response` holds the response's `Status`, `Header`, `Body`, and final `URL` as fields. It also has these methods for inspecting the response: -->
`*httpclient.Response`は、レスポンスの`Status`、`Header`、`Body`、および最終的な`URL`をフィールドとして保持します。また、レスポンスを調べるための次のメソッドも備えています。

<!--
| Method | Returns |
| --- | --- |
| `Successful()` | Whether the status is 2xx |
| `Redirect()` | Whether the status is 3xx |
| `Failed()` | Whether the status is 4xx or 5xx |
| `ClientError()`, `ServerError()` | Whether the status is 4xx, or 5xx |
| `Text()` | The body as a string |
| `JSON(&dst)` | An error when the body isn't JSON that fits `dst` |
| `EnsureSuccessful()` | A `*StatusError` when the status isn't 2xx |
-->
| メソッド | 戻り値 |
| --- | --- |
| `Successful()` | ステータスが 2xx かどうか |
| `Redirect()` | ステータスが3xxかどうか |
| `Failed()` | ステータスが4xxまたは5xxかどうか |
| `ClientError()`, `ServerError()` | ステータスが4xxまたは5xxかどうか |
| `Text()` | 文字列としてのボディ |
| `JSON(&dst)` | ボディが `dst` に適合する JSON でない場合はエラー |
| `EnsureSuccessful()` | ステータスが 2xx でない場合は `*StatusError` |

<!-- To read a JSON body, decode it into a struct of your own. Give the struct's fields `json` tags, because Laravel decodes JSON with `encoding/json/v2`, which matches names exactly: -->
JSONボディを読み取るには、独自の構造体にデコードします。Laravelは名前を完全一致で照合する`encoding/json/v2`でJSONをデコードするため、構造体のフィールドに`json`タグを付けてください:

```go
type GitHubUser struct {
	Login string `json:"login"`
	Name  string `json:"name"`
}

var user GitHubUser
if err := res.JSON(&user); err != nil {
	return web.Fail(err)
}
```

<a name="request-data"></a>
<!-- ### Request data -->
### Request data

<!-- Most APIs take JSON. To send a JSON body, use `JSON`, which takes any value that `encoding/json/v2` can encode: -->
ほとんどのAPIはJSONを受け取ります。JSONボディを送信するには、`JSON`を使用します。これは、`encoding/json/v2`でエンコードできる任意の値を受け取ります:

```go
res, err := httpclient.JSON(map[string]string{"name": "Steve", "role": "Network Administrator"}).
	Post(r, "https://example.com/users")
```

<!-- To add query parameters, pass `Query` a `url.Values`. Each call to `Query` adds its parameters after any parameters already in the URL: -->
クエリパラメータを追加するには、`Query`に`url.Values`を渡します。`Query`を呼び出すたびに、URLにすでにあるパラメータの後にパラメータが追加されます:

```go
res, err := httpclient.Query(url.Values{"name": {"Taylor"}, "page": {"2"}}).
	Get(r, "https://example.com/users")
```

<!-- To send a form instead of JSON, use `Form`. For a raw body of any content type, use `Body`. To send a file from disk without reading the whole file into memory, use `BodyFile`. `BodyFile` resolves a relative path against your application's base path: -->
JSONの代わりにフォームを送信するには、`Form`を使用します。任意のコンテンツタイプの生のボディには、`Body`を使用します。ファイル全体をメモリに読み込まずにディスクからファイルを送信するには、`BodyFile`を使用します。`BodyFile`は、アプリケーションのベースパスを基準に相対パスを解決します:

```go
res, err := httpclient.Form(url.Values{"name": {"Sara"}, "role": {"Privacy Consultant"}}).Post(r, "https://example.com/users")

res, err = httpclient.Body([]byte("Remember the milk."), "text/plain").Put(r, "https://example.com/notes/1")

res, err = httpclient.BodyFile("storage/app/backup.zip", "application/zip").Put(r, "https://example.com/backups/latest")
```

<a name="attaching-files"></a>
<!-- ### Attaching files -->
### Attaching files

<!-- Some APIs take files, such as a report to store or an image to process. To upload files as a multipart form, give `Attach` the form field's name and an `httpclient.Attachment`. The client sends any `Form` fields alongside the files: -->
APIによっては、保存するレポートや処理する画像などのファイルを受け取ります。ファイルをマルチパートフォームとしてアップロードするには、`Attach`にフォームフィールドの名前と`httpclient.Attachment`を渡します。クライアントは、`Form`の各フィールドをファイルと一緒に送信します:

```go
res, err := httpclient.Attach("report", httpclient.AttachFile("storage/app/reports/q3.pdf")).
	Form(url.Values{"quarter": {"Q3"}}).
	Post(r, "https://example.com/reports")
```

<!-- `httpclient.AttachFile` streams a file from disk, and resolves a relative path against your application's base path. `httpclient.AttachData(data, "avatar.png")` sends bytes you already have in memory under the file name you give. The client guesses each file's content type from its name. To send a different name or content type, use `As` and `WithMime`: -->
`httpclient.AttachFile`はディスクからファイルをストリーミングし、アプリケーションのベースパスを基準に相対パスを解決します。`httpclient.AttachData(data, "avatar.png")`は、すでにメモリにあるバイト列を、指定したファイル名で送信します。クライアントは各ファイルの名前からコンテンツタイプを推測します。別の名前やコンテンツタイプで送信するには、`As`と`WithMime`を使用します:

```go
httpclient.AttachFile("storage/app/exports/1234.tmp").As("export.csv").WithMime("text/csv")
```

<!-- To forward a file that a user uploaded, attach the upload's `Attachment()`. The attachment keeps the file name the user gave and the content type that the file's bytes show. For example, this handler passes an uploaded photo on to a storage service: -->
ユーザーがアップロードしたファイルを転送するには、そのアップロードの`Attachment()`を添付します。添付ファイルは、ユーザーが指定したファイル名と、ファイルのバイト列が示すコンテンツタイプを保持します。たとえば、このハンドラはアップロードされた写真をストレージサービスに渡します:

```go
type PhotoForm struct {
	Photo *web.Upload `json:"photo"`
}

func Store(r *web.Request) *web.Response {
	var form PhotoForm
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	_, err := httpclient.EnsureSuccessful().Attach("photo", form.Photo.Attachment()).Post(r, "https://storage.example.com/photos")
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Send the file while you handle the request it came with, not from a job or `r.Background`, because Laravel deletes uploads once the request is done. -->
Laravelはリクエストが完了するとアップロードを削除するため、ジョブや`r.Background`からではなく、ファイルが送られてきたリクエストを処理している間にファイルを送信してください。

<a name="headers"></a>
<!-- ### Headers -->
### Headers

<!-- Many APIs ask for headers of their own, such as a tenant or an idempotency key. To add a header, use `Header`. To add several at once, use `Headers`. Each header replaces any earlier header with the same name: -->
多くの API は、テナントや冪等性キーなど、独自のヘッダーを要求します。ヘッダーを追加するには、`Header` を使用します。一度に複数追加するには、`Headers` を使用します。各ヘッダーは、同じ名前の既存のヘッダーを置き換えます。

```go
res, err := httpclient.Headers(map[string]string{"X-Tenant": "acme", "X-Locale": "en"}).
	Header("Idempotency-Key", "user-1234").
	JSON(map[string]string{"name": "Taylor"}).
	Post(r, "https://example.com/users")
```

<!-- To say what content type you expect back, use `Accept`, or `AcceptJSON` for JSON: -->
レスポンスに期待するコンテンツタイプを指定するには、`Accept` を使用します。JSON の場合は `AcceptJSON` を使用します。

```go
res, err := httpclient.AcceptJSON().Get(r, "https://example.com/users")

res, err = httpclient.Accept("text/csv").Get(r, "https://example.com/reports/monthly")
```

<a name="authentication"></a>
<!-- ### Authentication -->
### Authentication

<!-- Most APIs ask for a key or a token with each request. Keep the token out of your code. Read it from [a setting of your own](configuration.md#your-own-settings) in `services.New`, and store it on your application's services: -->
ほとんどの API は、リクエストごとにキーまたはトークンを要求します。トークンはコードに直接記述しないでください。`services.New` で [a setting of your own](configuration.md#your-own-settings) から読み取り、アプリケーションのサービスに保存します。

```go
// services/services.go
type Services struct {
	GitHubToken string
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{GitHubToken: env.String("GITHUB_TOKEN", "")}
}
```

<!-- A handler reads the GitHub token with [`services.From(r)`](handlers.md#handlers-with-dependencies). To send a bearer token in the `Authorization` header, use `Token`: -->
ハンドラーは [`services.From(r)`](handlers.md#handlers-with-dependencies) で GitHub トークンを読み取ります。`Authorization` ヘッダーで Bearer トークンを送信するには、`Token` を使用します。

```go
package profiles

import (
	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/web"

	"app/services"
)

func Show(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).GitHubToken).Get(r, "https://api.github.com/user")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Text())
}
```

<!-- If an API uses HTTP basic authentication instead, pass the username and password to `BasicAuth`: -->
API が代わりに HTTP Basic 認証を使用する場合は、ユーザー名とパスワードを `BasicAuth` に渡します。

```go
res, err := httpclient.BasicAuth("taylor@laravel.com", "secret").Get(r, "https://example.com/user")
```

<a name="base-urls-and-reusable-clients"></a>
<!-- ### Base URLs and reusable clients -->
### Base URLs and reusable clients

<!-- When you call the same API from several places, configure the client once. Each option returns a new client and leaves the client you called it on unchanged, so a configured client is a template that every request to the API starts from. A client is safe to share between goroutines, so you may build it once in your [services](structure.md#the-services-directory) and set its base URL, token, and other options there: -->
複数の場所から同じ API を呼び出す場合は、クライアントを一度だけ設定します。各オプションは新しいクライアントを返し、呼び出し元のクライアントは変更しないため、設定済みのクライアントは、その API へのすべてのリクエストの出発点となるテンプレートになります。クライアントは goroutine 間で安全に共有できるため、[services](structure.md#the-services-directory) で一度だけ作成し、そこでベース URL、トークン、その他のオプションを設定できます。

```go
// services/services.go
type Services struct {
	GitHub *httpclient.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		GitHub: httpclient.BaseURL("https://api.github.com").
			Token(env.String("GITHUB_TOKEN", "")).
			AcceptJSON().
			EnsureSuccessful(),
	}
}
```

<!-- Start the template from a function of the `httpclient` package, as `BaseURL` is here, rather than from `httpclient.New`. The template's requests then go through the application's client in the context you send them with, so your [tests](#testing) can still fake them. -->
テンプレートは `httpclient.New` からではなく、ここでの `BaseURL` のように、`httpclient` パッケージの関数から作成します。これにより、テンプレートからのリクエストは、送信時に渡すコンテキスト内のアプリケーションのクライアントを経由するため、[tests](#testing) で引き続きリクエストを偽装できます。

<!-- In a handler, send requests from the template. The client resolves relative URLs against the base URL: -->
ハンドラーでは、テンプレートからリクエストを送信します。クライアントはベース URL を基準に相対 URL を解決します。

```go
func Dashboard(r *web.Request) *web.Response {
	github := services.From(r).GitHub

	user, err := github.Get(r, "/user")
	if err != nil {
		return web.Fail(err)
	}

	repos, err := github.Query(url.Values{"per_page": {"100"}}).Get(r, "/user/repos")
	if err != nil {
		return web.Fail(err)
	}

	// ...
}
```

<a name="url-parameters"></a>
<!-- ### URL parameters -->
### URL parameters

<!-- Don't build a URL from user input with `fmt.Sprintf`, because a value such as `../admin` changes the path you request. Instead, write `{name}` placeholders in the URL, and give `URLParameters` each placeholder's name followed by its value. The client encodes each value as a single path segment: -->
`fmt.Sprintf` を使ってユーザー入力から URL を組み立てないでください。`../admin` のような値によって、リクエスト先のパスが変わってしまうためです。代わりに、URL に `{name}` プレースホルダーを記述し、`URLParameters` に各プレースホルダーの名前とその値を順に渡してください。クライアントは各値を単一のパスセグメントとしてエンコードします:

```go
res, err := httpclient.URLParameters("owner", "laravel", "repo", "framework").
	Get(r, "https://api.github.com/repos/{owner}/{repo}")
```

<!-- To insert a value without encoding it, such as a whole base URL, write `{+name}`. For example, `{+api}/users` with `"api", "https://api.example.com/v2"` requests `https://api.example.com/v2/users`. -->
ベース URL 全体など、値をエンコードせずに挿入するには、`{+name}` と記述します。たとえば、`{+api}/users` に `"api", "https://api.example.com/v2"` を指定すると、`https://api.example.com/v2/users` にリクエストを送信します。

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- A slow service shouldn't keep your users waiting forever. By default, a request waits up to 30 seconds for its whole response, and up to 10 seconds to connect. To change the limit for one request, use `Timeout`: -->
応答の遅いサービスのために、ユーザーをいつまでも待たせるべきではありません。デフォルトでは、リクエストはレスポンス全体を受信するまで最大 30 秒、接続するまで最大 10 秒待機します。個別のリクエストの制限時間を変更するには、`Timeout` を使います:

```go
res, err := httpclient.Timeout(3*time.Second).Get(r, "https://example.com")
```

<!-- A request that times out returns a `*httpclient.ConnectionError`, whose `Timeout()` method returns `true`. To change how long the request waits to connect, use `ConnectTimeout`. The request also stops when its context ends, such as when the visitor leaves the page. -->
タイムアウトしたリクエストは `*httpclient.ConnectionError` を返し、その `Timeout()` メソッドは `true` を返します。リクエストが接続を待機する時間を変更するには、`ConnectTimeout` を使います。また、訪問者がページを離れたときなど、コンテキストが終了した場合にもリクエストは停止します。

<a name="retries"></a>
<!-- ### Retries -->
### Retries

<!-- Services sometimes fail for a moment, such as during a deploy or under heavy load, and the same request succeeds a second later. To try a request again when it can't connect, or when it gets a status outside 2xx, use `Retry`. Give `Retry` the number of attempts to make and how long to wait between them. If you give several waits, the client uses each in turn and then repeats the last one: -->
サービスは、デプロイ中や高負荷時などに一時的に失敗し、同じリクエストが 1 秒後には成功することがあります。接続できない場合や、2xx 以外のステータスを受信した場合にリクエストを再試行するには、`Retry` を使います。`Retry` に試行回数と試行間の待機時間を渡してください。待機時間を複数指定すると、クライアントはそれぞれを順番に使い、その後は最後の待機時間を繰り返し使います:

```go
res, err := httpclient.JSON(map[string]string{"event": "order.shipped"}).
	Retry(3, 100*time.Millisecond).
	Post(r, "https://example.com/webhooks")

res, err = httpclient.Retry(5, 100*time.Millisecond, 200*time.Millisecond, 400*time.Millisecond, 800*time.Millisecond).
	Get(r, "https://example.com")
```

<!-- When every attempt fails, the request returns the last attempt's error. -->
すべての試行が失敗すると、リクエストは最後の試行のエラーを返します。

<!-- A rate-limited or overloaded service often says when to come back. When a `429` or `503` response has a `Retry-After` header, the client waits at least that long before the next attempt, whether the header gives a number of seconds or a date. The client only waits when the wait fits within the request's [timeout](#timeouts), or within its `TotalTimeout` if you set one. Otherwise, the client stops retrying and returns the response's error, so you may try again later, such as from a queued job. -->
レート制限中や過負荷状態のサービスは、再試行すべきタイミングを知らせることがよくあります。`429` または `503` のレスポンスに `Retry-After` ヘッダーがある場合、ヘッダーの値が秒数でも日時でも、クライアントは次の試行まで少なくともその時間だけ待機します。クライアントが待機するのは、その待機時間がリクエストの [timeout](#timeouts) 内、または `TotalTimeout` を設定している場合はその時間内に収まるときだけです。それ以外の場合、クライアントは再試行を停止してレスポンスのエラーを返すため、キューに入れたジョブから実行するなどして、後で再試行できます。

<!-- To try again later yourself, read the header with the response's `RetryAfter` method. `RetryAfter` understands both seconds and dates, and compares a date with your application's clock. For example, a [queued job](queues.md#releasing-deleting-and-failing) may release itself for as long as the service asked: -->
後で自分で再試行するには、レスポンスの `RetryAfter` メソッドでヘッダーを読み取ります。`RetryAfter` は秒数と日時の両方を解釈し、日時をアプリケーションの時計と比較します。たとえば、[queued job](queues.md#releasing-deleting-and-failing) は、サービスが要求した時間だけ待機するよう、自身をキューに戻すことができます:

```go
type ReserveStock struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func (j ReserveStock) Handle(ctx context.Context) error {
	_, err := httpclient.JSON(j).Retry(3, time.Second).TotalTimeout(10*time.Second).
		Post(ctx, "https://warehouse.example.com/reservations")
	if status, ok := errors.AsType[*httpclient.StatusError](err); ok {
		if wait, ok := status.Response.RetryAfter(ctx); ok {
			return queue.Release(wait)
		}
	}

	return err
}
```

<!-- `RetryAfter` reports `false` for a status other than `429` or `503`, and for a header that's missing or doesn't parse. -->
`RetryAfter` は、ステータスが `429` または `503` 以外の場合、およびヘッダーが存在しないか解析できない場合に `false` を返します。

<!-- Each attempt gets its own [timeout](#timeouts), so five attempts that each take up to 30 seconds, plus the waits between them, can keep a page waiting for minutes. To limit the attempts and the waits together, use `TotalTimeout`. When less time is left than an attempt's timeout, the attempt gets only the time that's left. The client stops retrying when the next wait wouldn't end in time: -->
各試行には個別の [timeout](#timeouts) が適用されるため、それぞれ最大 30 秒かかる試行を5回行うと、試行間の待機時間も加わり、ページを数分間待たせることがあります。試行と待機を合わせた時間を制限するには、`TotalTimeout` を使用します。残り時間が試行のタイムアウトより短い場合、その試行には残り時間だけが割り当てられます。次の待機が制限時間内に終わらない場合、クライアントは再試行を停止します:

```go
res, err := httpclient.Timeout(2*time.Second).
	Retry(5, 200*time.Millisecond, 400*time.Millisecond, 800*time.Millisecond).
	TotalTimeout(5*time.Second).
	Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- With a `TotalTimeout` of 5 seconds, the client honors a `Retry-After` of 3 seconds when 3 seconds are left, even though each attempt may take only 2. A `Retry-After` of 24 hours returns the error at once. -->
`TotalTimeout` が 5 秒の場合、各試行に使える時間が 2 だけであっても、残り時間が 3 秒あれば、クライアントは 3 秒の `Retry-After` に従います。`Retry-After` が 24 時間の場合は、即座にエラーを返します。

<!--
> [!WARNING]
> A retry sends the same request again. Retry only requests that are safe to repeat, such as a payment with an idempotency key.
-->
> [!WARNING]
> 再試行では同じリクエストを再度送信します。冪等性キーを持つ支払いなど、繰り返しても安全なリクエストだけを再試行してください。

<!-- To choose which failures to retry, use `RetryWhen`. Its function receives the failed attempt's error and the attempt's number, counting from 1. For example, this request retries only when it can't connect: -->
どの失敗を再試行するかを選ぶには、`RetryWhen` を使用します。その関数は、失敗した試行のエラーと、1 から数えた試行番号を受け取ります。たとえば、このリクエストは接続できない場合にのみ再試行します:

```go
res, err := httpclient.Retry(3, 100*time.Millisecond).
	RetryWhen(func(err error, attempt int) bool {
		_, unreachable := errors.AsType[*httpclient.ConnectionError](err)

		return unreachable
	}).
	Get(r, "https://example.com")
```

<a name="error-handling"></a>
<!-- ### Error handling -->
### Error handling

<!-- A 4xx or 5xx response isn't an error by itself. Usually, though, your code can't go on without a successful response. To treat a failed status as an error, call `EnsureSuccessful` on the client. Sending then returns a `*httpclient.StatusError` for any status outside 2xx: -->
4xx または 5xx のレスポンスは、それ自体ではエラーではありません。ただし通常、成功したレスポンスがなければコードの処理を続行できません。失敗を示すステータスをエラーとして扱うには、クライアントで `EnsureSuccessful` を呼び出します。すると、送信時に 2xx 以外のすべてのステータスに対して `*httpclient.StatusError` が返されます:

```go
res, err := httpclient.EnsureSuccessful().Get(r, "https://api.github.com/users/taylorotwell")
```

<!-- You may also call `res.EnsureSuccessful()` on a response you already have. The client returns these errors: -->
すでに取得したレスポンスで `res.EnsureSuccessful()` を呼び出すこともできます。クライアントは以下のエラーを返します:

<!--
| Error | When |
| --- | --- |
| `*httpclient.ConnectionError` | No response arrived, because the host couldn't be reached, TLS failed, or the request timed out |
| `*httpclient.StatusError` | The status was outside 2xx, with `EnsureSuccessful` or `Retry`. Its `Response` field holds the response |
| `*httpclient.DecodeError` | `JSON` couldn't decode the body into the value you gave it |
| Any other error | The request couldn't be sent, such as for an invalid URL or header |
-->
| エラー | 発生条件 |
| --- | --- |
| `*httpclient.ConnectionError` | ホストに到達できなかった、TLS が失敗した、またはリクエストがタイムアウトしたため、レスポンスが届かなかった場合 |
| `*httpclient.StatusError` | ステータスが2xxの範囲外で、`EnsureSuccessful`または`Retry`の場合。その`Response`フィールドにレスポンスが格納されます |
| `*httpclient.DecodeError` | `JSON` がボディを指定された値にデコードできなかった場合 |
| その他のエラー | URL またはヘッダーが無効であるなどの理由で、リクエストを送信できなかった場合 |

<!-- To handle particular failures, such as a timeout or a missing user, match the error with `errors.As`: -->
タイムアウトやユーザーが見つからない場合など、特定の失敗を処理するには、`errors.As`でエラーを照合します:

```go
res, err := httpclient.EnsureSuccessful().Get(r, "https://api.github.com/users/taylorotwell")

var failed *httpclient.ConnectionError
var status *httpclient.StatusError
switch {
case errors.As(err, &failed) && failed.Timeout():
	// ...
case errors.As(err, &status) && status.Response.Status == http.StatusNotFound:
	// ...
case err != nil:
	return web.Fail(err)
}
```

<!-- When a handler returns `web.Fail(err)`, Laravel [reports](errors.md) the error and responds with a `500`. The report names the URL and shows the start of the response's body: -->
ハンドラーが`web.Fail(err)`を返すと、Laravelはエラーを[reports](errors.md)し、`500`で応答します。レポートにはURLとレスポンスボディの先頭部分が表示されます:

```text
httpclient: the request to https://api.example.com/users returned 404 Not Found: {"message":"Not found"}
```

<a name="concurrent-requests"></a>
<!-- ## Concurrent requests -->
## Concurrent requests

<!-- Sometimes you need several responses that don't depend on each other, such as a repository and its latest release. Sending the requests one after another makes your user wait for each in turn. The client is safe to use from several goroutines, so send each request in its own goroutine: -->
リポジトリとその最新リリースなど、互いに依存しない複数のレスポンスが必要になることがあります。リクエストを順番に送信すると、ユーザーはそれぞれの完了を順に待つことになります。クライアントは複数のgoroutineから安全に使用できるため、各リクエストをそれぞれ別のgoroutineで送信します:

```go
var repo, release *httpclient.Response
var repoErr, releaseErr error
var requests sync.WaitGroup
requests.Go(func() {
	repo, repoErr = httpclient.Get(r, "https://api.github.com/repos/laravel/framework")
})
requests.Go(func() {
	release, releaseErr = httpclient.Get(r, "https://api.github.com/repos/laravel/framework/releases/latest")
})
requests.Wait()

if err := errors.Join(repoErr, releaseErr); err != nil {
	return web.Fail(err)
}
```

<!-- When you send many requests, you may want to limit how many run at once, so you don't flood the API. Give each goroutine a slot in a buffered channel. In this example, at most five requests run at the same time: -->
多数のリクエストを送信する場合は、APIにリクエストが殺到しないよう、同時に実行する数を制限するとよいでしょう。バッファ付きチャネルで各goroutineにスロットを割り当てます。この例では、同時に実行されるリクエストは最大5件です:

```go
orgs := []string{"laravel", "golang", "kubernetes"}
responses := make([]*httpclient.Response, len(orgs))
errs := make([]error, len(orgs))
slots := make(chan struct{}, 5)

var requests sync.WaitGroup
for i, org := range orgs {
	requests.Go(func() {
		slots <- struct{}{}
		defer func() { <-slots }()
		responses[i], errs[i] = httpclient.URLParameters("org", org).Get(r, "https://api.github.com/orgs/{org}")
	})
}
requests.Wait()
```

<a name="streaming-responses"></a>
<!-- ## Streaming responses -->
## Streaming responses

<!-- Sending a request reads the whole body into memory. For a large download, or an API that answers in pieces, such as an AI model that streams its reply, use `Stream` instead. `Stream` takes the HTTP method as well as the URL. It returns the standard `*http.Response` as soon as the headers arrive, so you read the body as it comes in. Close the body once you're done. For example, this writes a large export to your [`local` disk](filesystem.md) without holding the whole export in memory: -->
リクエストを送信すると、ボディ全体がメモリに読み込まれます。大容量のダウンロードや、応答をストリーミングするAIモデルのように分割して応答するAPIでは、代わりに`Stream`を使用します。`Stream`はURLに加えてHTTPメソッドも受け取ります。ヘッダーが届くとすぐに標準の`*http.Response`を返すため、ボディを受信しながら読み取れます。処理が終わったらボディを閉じてください。たとえば、次のコードはエクスポート全体をメモリに保持せずに、大容量のエクスポートを[`local` disk](filesystem.md)に書き込みます:

```go
res, err := httpclient.EnsureSuccessful().Stream(r, http.MethodGet, "https://example.com/exports/orders.csv")
if err != nil {
	return web.Fail(err)
}
defer res.Body.Close()

if err := storage.Use("local").WriteStream(r, "exports/orders.csv", res.Body); err != nil {
	return web.Fail(err)
}
```

<!-- When you stream, the [timeout](#timeouts) limits each wait for more of the body rather than the whole body, so a long stream that keeps sending never times out. If a stream stops sending, its next read fails with a `*httpclient.ConnectionError`. -->
ストリーミング時の[timeout](#timeouts)は、ボディ全体ではなく、ボディの続きが届くまでの各待機時間を制限します。そのため、送信が続いている限り、長時間のストリームでもタイムアウトしません。ストリームの送信が停止すると、次の読み取りは`*httpclient.ConnectionError`で失敗します。

<!-- To pass a streamed response on to the visitor as it arrives, such as a file that a storage API serves, return it with `web.Proxy`. The visitor receives the other service's status, headers, and body. Laravel never holds the body in memory, and closes it once it's sent: -->
ストレージAPIが提供するファイルなど、ストリーミングされるレスポンスを届き次第そのまま訪問者に渡すには、`web.Proxy`で返します。訪問者は、相手のサービスのステータス、ヘッダー、ボディを受け取ります。Laravelはボディをメモリに保持せず、送信が完了すると閉じます:

```go
func Invoice(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).BillingKey).
		EnsureSuccessful().
		Stream(r, http.MethodGet, "https://billing.example.com/invoices/"+r.PathValue("invoice")+".pdf")
	if err != nil {
		return web.Fail(err)
	}

	return web.Proxy(res).WithHeader("Content-Disposition", `attachment; filename="invoice.pdf"`)
}
```

<!-- `web.Proxy` leaves out the headers that describe one connection, such as `Connection` and `Transfer-Encoding`. It also leaves out `Set-Cookie`, which would set the other service's cookies on your domain. You may change the proxied response as you would any other response, such as to name the download, as this handler does. -->
`web.Proxy`は、`Connection`や`Transfer-Encoding`など、単一の接続に関するヘッダーを除外します。また、相手のサービスのCookieを自分のドメインに設定してしまう`Set-Cookie`も除外します。このハンドラーでダウンロードに名前を付けているように、プロキシ経由のレスポンスも他のレスポンスと同じように変更できます。

<a name="server-sent-events"></a>
<!-- ### Server-sent events -->
### Server-sent events

<!-- Many AI APIs stream their replies as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). `httpclient.Events` reads the events from a body and gives you each event once it's complete. Each event holds its `Data`, and its `JSON` method decodes the data. For example, this handler reads a reply from OpenAI. Your services read the API key from `OPENAI_API_KEY`: -->
多くの AI API は、応答を [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) としてストリーミングします。`httpclient.Events` はボディからイベントを読み取り、各イベントが完全に読み取られると、そのイベントを返します。各イベントは `Data` を保持し、`JSON` メソッドでデータをデコードします。たとえば、このハンドラーは OpenAI からの応答を読み取ります。サービスは `OPENAI_API_KEY` から API キーを読み取ります:

```go
func Chat(r *web.Request) *web.Response {
	res, err := httpclient.Token(services.From(r).OpenAIKey).
		JSON(map[string]any{
			"model":    "gpt-4o-mini",
			"stream":   true,
			"messages": []map[string]string{{"role": "user", "content": "Write a haiku about Go."}},
		}).
		EnsureSuccessful().
		Stream(r, http.MethodPost, "https://api.openai.com/v1/chat/completions")
	if err != nil {
		return web.Fail(err)
	}
	defer res.Body.Close()

	var reply strings.Builder
	for event, err := range httpclient.Events(res.Body) {
		if err != nil {
			return web.Fail(err)
		}
		if event.Data == "[DONE]" {
			break
		}
		var delta struct {
			Choices []struct {
				Delta struct {
					Content string `json:"content"`
				} `json:"delta"`
			} `json:"choices"`
		}
		if err := event.JSON(&delta); err == nil && len(delta.Choices) > 0 {
			reply.WriteString(delta.Choices[0].Delta.Content)
		}
	}

	return web.Text(reply.String())
}
```

<a name="configuring-the-client"></a>
<!-- ## Configuring the client -->
## Configuring the client

<!-- The application's client starts from these defaults, which are fine for most applications: -->
アプリケーションのクライアントは、以下のデフォルト設定で開始します。これらの設定は、ほとんどのアプリケーションに適しています:

<!--
| Setting | Default |
| --- | --- |
| Timeout | 30 seconds |
| Connect timeout | 10 seconds |
| Redirects | Up to 10 |
| `User-Agent` | `Laravel-Go/` and the framework's version |
-->
| 設定 | デフォルト |
| --- | --- |
| タイムアウト | 30 秒 |
| 接続タイムアウト | 10 秒 |
| リダイレクト | 最大 10 |
| `User-Agent` | `Laravel-Go/` とフレームワークのバージョン |

<!-- To change these settings for every request, set `HTTP` in the `laravel.Options` in `bootstrap/app.go`. Your function receives Laravel's client and returns the client your application uses: -->
すべてのリクエストでこれらの設定を変更するには、`bootstrap/app.go` の `laravel.Options` で `HTTP` を設定します。この関数は Laravel のクライアントを受け取り、アプリケーションで使用するクライアントを返します:

```go
HTTP: func(client *httpclient.Client) *httpclient.Client {
	return client.Timeout(10 * time.Second).UserAgent("Acme/1.0")
},
```

<!-- Build the client you return from the client you receive, not from `httpclient.New`, so your tests can still fake its requests. -->
テストで引き続きリクエストをフェイクできるように、返すクライアントは `httpclient.New` からではなく、受け取ったクライアントから構築してください。

<a name="hooks"></a>
<!-- ### Hooks -->
### Hooks

<!-- Sometimes every request needs the same change, such as a header that names the tenant or a signature. A `BeforeSending` hook may change each request before the client sends it, and a `BeforeSending` hook that returns an error fails the request. An `AfterResponse` hook sees every response, including the response to each retried attempt. To limit a hook to one API, such as a hook that adds credentials, check the request's URL: -->
テナント名を指定するヘッダーや署名など、すべてのリクエストに同じ変更が必要になることがあります。`BeforeSending` フックは、クライアントが送信する前に各リクエストを変更できます。また、`BeforeSending` フックがエラーを返すと、リクエストは失敗します。`AfterResponse` フックは、再試行の各試行に対するレスポンスを含む、すべてのレスポンスを参照できます。認証情報を追加するフックなど、フックの適用先を 1 つの API に限定するには、リクエストの URL を確認してください:

```go
HTTP: func(client *httpclient.Client) *httpclient.Client {
	return client.
		BeforeSending(func(req *http.Request) error {
			if req.URL.Host == "api.example.com" {
				req.Header.Set("X-Tenant", "acme")
			}

			return nil
		}).
		AfterResponse(func(res *httpclient.Response) {
			slog.Debug("API response", "status", res.Status)
		})
},
```

<!-- You may also add hooks to one template, such as a client you keep for one API. If a hook signs the body, read the body with `req.GetBody`, so the request still has its body to send. -->
特定の API 用に保持するクライアントなど、1 つのテンプレートにフックを追加することもできます。フックがボディに署名する場合は、リクエストに送信用のボディが残るように、`req.GetBody` でボディを読み取ってください。

<a name="transports-and-redirects"></a>
<!-- ### Transports and redirects -->
### Transports and redirects

<!-- If an API needs connection options, such as a proxy, a private certificate authority, or a client certificate, give `Transport` an `*http.Transport` of your own with those options. `Transport` also takes any `http.RoundTripper` that wraps another, such as one that records metrics. To change how the client follows redirects, give `CheckRedirect` a policy, which works as the `CheckRedirect` field of `http.Client` does: -->
API にプロキシ、プライベート認証局、クライアント証明書などの接続オプションが必要な場合は、それらのオプションを設定した独自の `*http.Transport` を `Transport` に渡してください。`Transport` は、メトリクスを記録するものなど、別のものをラップする任意の `http.RoundTripper` も受け付けます。クライアントがリダイレクトをたどる方法を変更するには、`CheckRedirect` にポリシーを渡してください。これは `http.Client` の `CheckRedirect` フィールドと同じように動作します:

```go
transport := http.DefaultTransport.(*http.Transport).Clone()
transport.TLSClientConfig = &tls.Config{RootCAs: pool}

api := httpclient.Transport(transport).CheckRedirect(func(*http.Request, []*http.Request) error {
	return http.ErrUseLastResponse
})
```

<!-- Keep a client with its own transport in your services, rather than making a new client for each request, so its requests reuse their connections. Your tests can still fake its requests. -->
リクエスト間で接続を再利用できるように、リクエストごとに新しいクライアントを作成するのではなく、独自のトランスポートを持つクライアントをサービス内で保持してください。テストでは引き続きそのリクエストをフェイクできます。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each request logs a `debug` line that shows its method, URL, status, and `duration_ms`, or the error it failed with. To see these lines, set `LOG_LEVEL=debug`. URLs in logs and error messages leave out credentials and the query string, where API keys often appear. -->
各リクエストは、メソッド、URL、ステータス、`duration_ms`、または失敗の原因となったエラーを示す `debug` 行をログに記録します。これらの行を表示するには、`LOG_LEVEL=debug` を設定してください。ログとエラーメッセージ内の URL では、認証情報と、API キーが含まれることの多いクエリ文字列が省略されます。

<!-- When you [export traces](tracing.md#traces-across-services), each request and its retries form one span. Each attempt sends the W3C `traceparent` header, so the service you call can join the trace. -->
[export traces](tracing.md#traces-across-services) と、各リクエストとその再試行が 1 つのスパンを形成します。各試行では W3C の `traceparent` ヘッダーが送信されるため、呼び出し先のサービスがトレースに参加できます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="faking-responses"></a>
<!-- ### Faking responses -->
### Faking responses

<!-- Your tests shouldn't wait on another service or charge a real card. `httpclienttest.New` installs a fake in your test's application. The fake answers your application's requests and records each request for your assertions. By default, every request gets an empty `200`: -->
テストで別のサービスの応答を待ったり、実際のカードに課金したりするべきではありません。`httpclienttest.New` は、テストのアプリケーションにフェイクを設定します。フェイクはアプリケーションのリクエストに応答し、アサーションで確認できるように各リクエストを記録します。デフォルトでは、すべてのリクエストに空の `200` が返されます:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/httpclienttest"

	"app/tests"
)

func TestShowsAGitHubProfile(t *testing.T) {
	client := tests.New(t)
	github := httpclienttest.New(client)

	client.Get("/profile").AssertOK()

	github.AssertSentCount(1)
}
```

<!-- Each test's application gets its own fake, so tests that run in parallel never share a fake. An application takes only one fake, and a second call to `httpclienttest.New` for the same test client fails the test. When your test calls several APIs, give that single fake a pattern for each API, as the next example does. The fake also answers requests that your test sends itself with `client.Context()`, such as by calling a job's `Handle` or a function of your own. -->
各テストのアプリケーションには専用のフェイクが設定されるため、並列で実行されるテストがフェイクを共有することはありません。1つのアプリケーションに設定できるフェイクは1つだけで、同じテストクライアントに対して `httpclienttest.New` を2回呼び出すと、テストが失敗します。テストで複数のAPIを呼び出す場合は、次の例のように、その1つのフェイクに各APIのパターンを設定してください。フェイクは、ジョブの `Handle` や独自の関数を呼び出す場合など、テスト自体が `client.Context()` を使って送信するリクエストにも応答します。

<!-- To fake specific URLs, pass URL patterns to `Respond`. A pattern may match anywhere in the URL, and `*` matches anything. Each request gets the answer of the first pattern that matches the request. `httpclienttest.Status`, `Text`, and `JSON` make a response, and `WithStatus`, `WithHeader`, and `WithBody` change the response: -->
特定のURLに対する応答を偽装するには、`Respond` にURLパターンを渡します。パターンはURL内のどの位置にも一致でき、`*` はあらゆる文字列に一致します。各リクエストには、そのリクエストに最初に一致したパターンの応答が返されます。`httpclienttest.Status`、`Text`、`JSON` はレスポンスを作成し、`WithStatus`、`WithHeader`、`WithBody` はレスポンスを変更します:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/users/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell", "name": "Taylor Otwell"})).
	Respond("api.stripe.com/*", httpclienttest.JSON(map[string]string{"error": "card_declined"}).WithStatus(402)).
	Respond("example.com/health", httpclienttest.Status(503)).
	Respond("*", httpclienttest.Text("Hello World"))
```

<!-- To test what happens when a host can't be reached, use `httpclienttest.FailedConnection()`. Requests that match its pattern fail with a `*httpclient.ConnectionError`: -->
ホストに接続できない場合の動作をテストするには、`httpclienttest.FailedConnection()` を使います。そのパターンに一致するリクエストは、`*httpclient.ConnectionError` で失敗します:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.FailedConnection())
```

<!-- Faked requests go through the client's hooks and retries as real requests do, but they don't wait between retries. A skipped wait still counts toward a [`TotalTimeout`](#retries), so a faked request makes as many attempts as a real request would. -->
偽装されたリクエストは、実際のリクエストと同じようにクライアントのフックとリトライを経由しますが、リトライの間に待機しません。省略された待機時間も [`TotalTimeout`](#retries) に算入されるため、偽装されたリクエストの試行回数は実際のリクエストと同じになります。

<!-- To test a `Retry-After` date, build the date from `date.Now(client.Context())`, because the client compares the date with your application's clock. [Freeze the time](testing.md#time-travel) with `FreezeSecond` first, since an HTTP date holds only whole seconds. For example, say your `/api/stock/{sku}` route asks a warehouse for stock with `Retry` and a `TotalTimeout` of a few seconds, and fails when the warehouse doesn't answer. This test checks that the route gives up after one attempt when the warehouse asks it to come back tomorrow: -->
`Retry-After` の日時をテストするには、`date.Now(client.Context())` から日時を作成してください。クライアントはその日時をアプリケーションの時計と比較するためです。HTTPの日時は秒単位の精度しか持たないため、まず `FreezeSecond` を使って [Freeze the time](testing.md#time-travel)。たとえば、`/api/stock/{sku}` ルートが `Retry` と数秒の `TotalTimeout` を使って倉庫に在庫を問い合わせ、倉庫が応答しない場合に失敗するとします。このテストは、倉庫が翌日に再度問い合わせるよう求めた場合に、ルートが1回の試行で断念することを確認します:

```go
func TestStockGivesUpWhenTheWarehouseIsDownForADay(t *testing.T) {
	client := tests.New(t).FreezeSecond()
	warehouse := httpclienttest.New(client)
	tomorrow := date.Now(client.Context()).Add(24 * time.Hour).UTC().Format(http.TimeFormat)
	warehouse.Respond("warehouse.example.com/*", httpclienttest.Status(503).WithHeader("Retry-After", tomorrow))

	client.GetJSON("/api/stock/SKU-001").AssertStatus(500)

	warehouse.AssertSentCount(1)
}
```

<!--
> [!NOTE]
> The fake answers requests sent with Laravel's HTTP client. It doesn't fake libraries that make their own requests, such as an SDK with its own `http.Client`. To learn how to point such a library at a server your test starts with `httptest.NewServer`, check out the testing guide's section on [replacing dependencies](testing.md#replacing-dependencies).
-->
> [!NOTE]
> フェイクは、LaravelのHTTPクライアントで送信されたリクエストに応答します。独自の `http.Client` を持つSDKなど、自らリクエストを送信するライブラリのリクエストは偽装しません。そのようなライブラリの接続先を、テストが `httptest.NewServer` で起動するサーバーに向ける方法については、テストガイドの [replacing dependencies](testing.md#replacing-dependencies) のセクションを参照してください。

<a name="response-sequences"></a>
<!-- ### Response sequences -->
### Response sequences

<!-- To test code that retries, you may want a URL to fail a few times and then succeed. `httpclienttest.NewSequence` gives each request the next answer in turn: -->
リトライするコードをテストする際は、あるURLへのリクエストを数回失敗させてから成功させたい場合があります。`httpclienttest.NewSequence` は、各リクエストに次の応答を順番に返します:

```go
github := httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.NewSequence(
	httpclienttest.FailedConnection(),
	httpclienttest.Status(503),
	httpclienttest.JSON(map[string]string{"login": "taylorotwell"}),
))
```

<!-- Once a sequence runs out, its requests fail with `httpclient.ErrNotFaked`. To keep answering instead, give `WhenEmpty` the answer for every later request: -->
シーケンスを使い切ると、それ以降のリクエストは `httpclient.ErrNotFaked` で失敗します。その後も応答を続けるには、以降のすべてのリクエストに対する応答を `WhenEmpty` に指定します:

```go
httpclienttest.NewSequence(httpclienttest.Text("Hello World")).WhenEmpty(httpclienttest.Status(404))
```

<a name="fake-callbacks"></a>
<!-- ### Fake callbacks -->
### Fake callbacks

<!-- Sometimes the answer depends on the request, such as a status that depends on the token the request sends. Use `httpclienttest.AnswerFunc`, whose function receives the request and returns any answer: -->
リクエストで送信されるトークンによってステータスが変わるなど、応答がリクエストに依存する場合があります。リクエストを受け取り、任意の応答を返す関数を指定できる `httpclienttest.AnswerFunc` を使用します:

```go
api := httpclienttest.New(client).Respond("api.example.com/*", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
	if req.HasHeader("Authorization", "Bearer secret") {
		return httpclienttest.Status(200)
	}

	return httpclienttest.Status(401)
}))
```

<a name="faking-streamed-responses"></a>
<!-- ### Faking streamed responses -->
### Faking streamed responses

<!-- A fake answers `Stream` as it answers other requests, by sending the whole body at once. To fake a stream of server-sent events, give the response a body in the event stream format. For example, this test fakes OpenAI's reply for the [chat handler](#server-sent-events): -->
フェイクは、ほかのリクエストと同様に、ボディ全体を一度に送信して `Stream` に応答します。Server-Sent Events のストリームを模擬するには、イベントストリーム形式のボディをレスポンスに設定します。たとえば、次のテストでは、[chat handler](#server-sent-events) に対する OpenAI の応答を模擬しています:

```go
client := tests.New(t)
httpclienttest.New(client).Respond("api.openai.com/*", httpclienttest.Text(
	"data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n"+
		"data: {\"choices\":[{\"delta\":{\"content\":\"lo!\"}}]}\n\n"+
		"data: [DONE]\n\n",
).WithHeader("Content-Type", "text/event-stream"))

client.Get("/chat").AssertOK().AssertSee("Hello!")
```

<!-- To test a stream that stalls or breaks part way, send the request to a server your test starts, and allow it as a [stray request](#stray-requests). -->
途中で停止したり途切れたりするストリームをテストするには、テストで起動したサーバーにリクエストを送信し、[stray request](#stray-requests) として許可します。

<a name="inspecting-requests"></a>
<!-- ### Inspecting requests -->
### Inspecting requests

<!-- The fake records every request your application sends, including each retry, so you may check what your application sent. `AssertSent` takes a function that receives each request, and passes when the function returns `true` for at least one request: -->
フェイクは、各リトライを含め、アプリケーションが送信するすべてのリクエストを記録するため、アプリケーションが送信した内容を確認できます。`AssertSent` は各リクエストを受け取る関数を引数に取り、少なくとも1つのリクエストに対してその関数が `true` を返すと成功します:

```go
github.AssertSent(func(req *httpclienttest.Request) bool {
	return req.Method == http.MethodPost &&
		req.URL == "https://example.com/users" &&
		req.HasHeader("X-Tenant", "acme") &&
		req.Data()["name"] == "Taylor"
})

github.AssertNotSent(func(req *httpclienttest.Request) bool { return strings.Contains(req.URL, "/posts") })
github.AssertSentCount(5)
github.AssertNothingSent()
```

<!-- A request's `URL` is the full URL, including the base URL and the query string. `Data` returns a JSON object or a form's fields as a map. To decode the body into a type of your own, use `JSON`. To check an attached file, give `HasFile` the field and the file name, or read the request's `Files`: -->
リクエストの `URL` は、ベース URL とクエリ文字列を含む完全な URL です。`Data` は、JSON オブジェクトまたはフォームのフィールドをマップとして返します。ボディを独自の型にデコードするには、`JSON` を使用します。添付ファイルを確認するには、`HasFile` にフィールドとファイル名を指定するか、リクエストの `Files` を読み取ります:

```go
github.AssertSent(func(req *httpclienttest.Request) bool { return req.HasFile("report", "q3.pdf") })
```

<!-- For other checks, `Sent()` returns every request. `Recorded()` pairs each request with its fake response, which is nil for a request that got no response: -->
その他の確認のために、`Sent()` はすべてのリクエストを返します。`Recorded()` は各リクエストとそのフェイクレスポンスをペアにします。レスポンスを受け取らなかったリクエストでは、レスポンスは nil になります:

```go
recorded := github.Recorded()
if recorded[0].Response.Status != 500 {
	t.Errorf("the first request got %d", recorded[0].Response.Status)
}
```

<a name="stray-requests"></a>
<!-- ### Stray requests -->
### Stray requests

<!-- A request that no pattern matches gets an empty `200`. To make sure your test fakes every request it expects, call `PreventStrayRequests`. A request that no pattern matches then fails with `httpclient.ErrNotFaked`, and the error names the request's method and URL: -->
どのパターンにも一致しないリクエストには、空の `200` が返されます。テストで想定するすべてのリクエストが確実に模擬されるようにするには、`PreventStrayRequests` を呼び出します。すると、どのパターンにも一致しないリクエストは `httpclient.ErrNotFaked` で失敗し、エラーにはそのリクエストのメソッドと URL が示されます:

```go
github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	PreventStrayRequests()
```

<!-- To let some requests through to the network, such as requests to a server your test starts, allow their URL patterns: -->
テストで起動したサーバーへのリクエストなど、一部のリクエストをネットワークに通すには、その URL パターンを許可します。

```go
server := httptest.NewServer(handler)
t.Cleanup(server.Close)

github := httpclienttest.New(client).
	Respond("api.github.com/*", httpclienttest.JSON(map[string]string{"login": "taylorotwell"})).
	AllowStrayRequests(server.URL + "/*")
```
