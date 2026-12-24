<!-- # Testing -->
# Testing

- [Introduction](#introduction)
- [Writing tests](#writing-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Named routes](#named-routes)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Uploading files](#uploading-files)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
    - [Redirecting back](#redirecting-back)
- [Available assertions](#available-assertions)
    - [Status assertions](#status-assertions)
    - [Redirect assertions](#redirect-assertions)
    - [Header and download assertions](#header-and-download-assertions)
    - [Content assertions](#content-assertions)
    - [Validation assertions](#validation-assertions)
    - [Inspecting responses directly](#inspecting-responses-directly)
- [Testing JSON APIs](#testing-json-apis)
    - [Fluent JSON assertions](#fluent-json-assertions)
- [Testing Inertia pages](#testing-inertia-pages)
- [Testing views](#testing-views)
- [Testing head metadata](#testing-head-metadata)
- [Testing errors](#testing-errors)
- [Testing the database](#testing-the-database)
    - [Refreshing the database](#refreshing-the-database)
    - [Seeding the database](#seeding-the-database)
    - [Database assertions](#database-assertions)
- [Fakes](#fakes)
- [Replacing dependencies](#replacing-dependencies)
- [Time travel](#time-travel)
- [Calling your code directly](#calling-your-code-directly)
- [Testing console commands](#testing-console-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel is built with testing in mind. You can send HTTP requests through your application's middleware, routing, and handlers without starting a server, then check the responses in a few lines of code: -->
Laravelはテストを考慮して設計されています。サーバーを起動せずにアプリケーションのミドルウェア、ルーティング、ハンドラーへHTTPリクエストを送り、数行のコードで応答を確認できます。

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheWelcomePageRenders(t *testing.T) {
	client := tests.New(t)

	client.Get("/").AssertOK()
}
```

<!-- In this test, `tests.New` builds your application and returns a client for it. `Get` sends a `GET` request through your middleware, routing, and error handling, as a request from a browser goes, and `AssertOK` checks for a `200` status code. Most of your tests should look like this one, because a test that sends a request checks your routes, middleware, and handlers together. -->
このテストでは、`tests.New` がアプリケーションを構築してクライアントを返します。`Get` はブラウザと同様、ミドルウェア、ルーティング、エラー処理を通る `GET` リクエストを送り、`AssertOK` が `200` ステータスを確認します。リクエストを送るテストはルート、ミドルウェア、ハンドラーをまとめて検査するため、多くのテストはこの形式にするとよいでしょう。

<!-- When a handler starts [background work](context.md#background-work), the request returns once the work has finished, so the test may check what the work did. -->
ハンドラーが [background work](context.md#background-work) を開始した場合、完了後にリクエストが戻るため、テストで作業結果を確認できます。

<a name="writing-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Laravel tests are ordinary Go tests, so you run them with the tools you already use. A test is a function whose name starts with `Test`, in a file whose name ends in `_test.go`. -->
Laravelのテストは通常のGoのテストなので、使い慣れたツールで実行できます。テストは、名前が`_test.go`で終わるファイル内にある、名前が`Test`で始まる関数です。

<!-- Your application's tests live in the `tests/feature` directory, in the `feature_test` package. New applications start with `tests/feature/welcome_test.go`, which checks the welcome page. Add a file beside it for each part of your application (like `posts_test.go` for your posts). Each test builds your application with `tests.New`, which `tests/tests.go` defines: -->
アプリケーションのテストは、`tests/feature`ディレクトリの`feature_test`パッケージに配置します。新しいアプリケーションには、ウェルカムページを確認する`tests/feature/welcome_test.go`が用意されています。アプリケーションの各部分に対応するファイルを、その隣に追加してください（投稿用の`posts_test.go`など）。各テストは、`tests/tests.go`で定義されている`tests.New`を使ってアプリケーションを構築します。

```go
package tests

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/bootstrap"
)

func New(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	with = append([]laraveltest.Option{
		laraveltest.Env(map[string]string{
			"APP_ENV":              "testing",
			"APP_DEBUG":            "true",
			"BCRYPT_ROUNDS":        "4",
			"BROADCAST_CONNECTION": "discard",
			"CACHE_STORE":          "memory",
			"FEATURE_STORE":        "memory",
			"INERTIA_SSR":          "false",
			"MAIL_MAILER":          "log",
			"OTEL_SDK_DISABLED":    "true",
			"QUEUE_CONNECTION":     "sync",
			"SESSION_DRIVER":       "memory",
			"SMS_SENDER":           "log",
			"WORKFLOW_STORE":       "memory",
		}),
		laraveltest.RefreshDatabase,
	}, with...)

	return laraveltest.New(t, bootstrap.Options(), with...)
}
```

<!-- `laraveltest.New` builds the application as `main.go` does, from [`bootstrap.Options`](structure.md#configuring-your-application), including your [services](services.md). Each option in `with` changes the application for one test (for example, [`laraveltest.FakeDisk("public")`](filesystem.md#testing)). Your application's `tests.New` adds [`RefreshDatabase`](#refreshing-the-database), so every test gets a database of its own. Keep what every test needs in `tests.New`, so each test only names what it changes. Tests of your jobs, listeners, and commands use `tests.New` too, so they belong in `tests/feature` as well. -->
`laraveltest.New`は、`main.go`と同様に、[`bootstrap.Options`](structure.md#configuring-your-application)から[services](services.md)を含むアプリケーションを構築します。`with`の各オプションは、1つのテスト用にアプリケーションを変更します（[`laraveltest.FakeDisk("public")`](filesystem.md#testing)など）。アプリケーションの`tests.New`は[`RefreshDatabase`](#refreshing-the-database)を追加するため、各テストには専用のデータベースが用意されます。すべてのテストに必要なものは`tests.New`にまとめ、各テストでは変更するものだけを指定するようにしてください。ジョブ、リスナー、コマンドのテストでも`tests.New`を使うため、それらも`tests/feature`に配置します。

<!-- Code that only computes a value, such as a function that prices an order, doesn't need the application. Test it with a plain Go test beside the code, in the same package: -->
注文金額を計算する関数など、値を計算するだけのコードにはアプリケーションは必要ありません。同じパッケージ内でコードの隣に通常のGoのテストを配置してテストしてください。

```go
package orders

import "testing"

func TestShippingIsFreeOverFiftyDollars(t *testing.T) {
	if got := Shipping(Order{Subtotal: 6000}); got != 0 {
		t.Errorf("shipping was %d, want 0", got)
	}
}
```

<!-- When an assertion fails, it reports the failure on the test, with what it expected and the response it got, and the test carries on. Each assertion returns the response, so you may chain them: -->
アサーションが失敗すると、期待値と実際の応答をテストに報告し、テストを続行します。各アサーションは応答を返すため、チェーンできます。

```go
client.Get("/").AssertOK().AssertSee("Laravel").AssertHeader("Content-Type", "text/html; charset=utf-8")
```

<!-- Each call to `tests.New` builds a new application that has its own services, clock, sessions, and configuration, so one test can't change what another sees, and tests may run in parallel with `t.Parallel()`. -->
`tests.New` の呼び出しごとに、独自のサービス、時計、セッション、設定を持つアプリケーションが作られます。テスト同士が影響しないため、`t.Parallel()` で並列実行できます。

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Go's test runner. To run only some of them, name the package and pass a pattern that matches part of their names: -->
Goのテストランナーで実行します。一部だけを実行するには、パッケージとテスト名の一部に一致するパターンを指定します。

```shell
go test ./...

go test ./tests/feature -run Invitations
```

<!-- The application under test logs to the test, so a failing test shows each request it sent and each error the application reported. Pass `-v` to see the log of passing tests too. On your CI server, add `-race` to run your tests with Go's race detector, which finds handlers that share data without a lock. -->
テスト対象はテストへログを記録するため、失敗時には各リクエストと報告されたエラーを確認できます。成功したテストのログも見るには `-v` を渡します。CIでは `-race` を追加し、ロックなしでデータを共有するハンドラーを検出するGoの競合検出器で実行してください。

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- `laraveltest.New` reads your `.env` file (with variables set in your shell taking precedence), sets `APP_ENV` to `testing`, and applies the overrides passed with `laraveltest.Env` in `tests/tests.go`. Any variable in `.env` that `tests/tests.go` doesn't override, including `DATABASE_URL` or your application's own API keys, takes effect as usual. -->
`laraveltest.New`は`.env`ファイルを読み込み（シェルで設定された変数が優先されます）、`APP_ENV`を`testing`に設定し、`tests/tests.go`内の`laraveltest.Env`で渡された上書き設定を適用します。`.env`内の変数のうち、`tests/tests.go`で上書きされないものは、`DATABASE_URL`やアプリケーション独自のAPIキーも含め、通常どおり有効になります。

<!-- If a variable in `.env` is missing or empty (for example, `APP_KEY` in CI without a `.env` file), `laraveltest.New` fills in a fresh `APP_KEY` and the same fast, in-memory fallbacks that `tests/tests.go` sets so your tests still run. -->
`.env`内の変数が存在しないか空の場合（`.env`ファイルのないCIでの`APP_KEY`など）、`laraveltest.New`は新しい`APP_KEY`と、`tests/tests.go`が設定するものと同じ高速なインメモリのフォールバックを補い、テストを引き続き実行できるようにします。

<!-- To change a variable for every test, add or edit an entry in `laraveltest.Env` inside `tests/tests.go`. To let a `.env` value take effect instead of an override in `tests/tests.go` (for example, testing against a Redis cache configured in `.env`), remove that entry from `tests/tests.go`. -->
すべてのテストで変数を変更するには、`tests/tests.go`内の`laraveltest.Env`にエントリを追加するか、既存のエントリを編集してください。`tests/tests.go`の上書き設定の代わりに`.env`の値を有効にするには（`.env`で設定したRedisキャッシュを使ってテストする場合など）、`tests/tests.go`からそのエントリを削除してください。

<!-- You may also create a `.env.testing` file in your project root. When `.env.testing` exists, `laraveltest.New` reads it instead of `.env`, and the overrides in `tests/tests.go` still apply on top of it. -->
プロジェクトのルートに`.env.testing`ファイルを作成することもできます。`.env.testing`が存在する場合、`laraveltest.New`は`.env`の代わりにそのファイルを読み込み、`tests/tests.go`の上書き設定は引き続きその上に適用されます。

<!-- To override a variable for one test, pass `laraveltest.Env` to `tests.New`. Later `laraveltest.Env` options layer on top of earlier ones, and they configure both Laravel's settings and the settings your [services](services.md) and [packages](packages.md#testing-packages) read. For example, this test checks a page with debug mode off, as production runs: -->
1つのテストで変数を上書きするには、`tests.New` に `laraveltest.Env` を渡します。後の `laraveltest.Env` は前の設定に重なり、Laravelと [services](services.md)、[packages](packages.md#testing-packages) が読む設定の両方に適用されます。次のテストは本番と同じくデバッグモードを無効にしてページを確認します。

```go
func TestErrorsHideTheirDetailsInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_DEBUG": "false",
	}))

	client.Get("/reports/broken").AssertStatus(500).AssertDontSee("connection refused")
}
```

<!-- The same option sets variables your own services read from `env` in `services.New`: -->
同じオプションで、独自のサービスが `services.New` の `env` から読む変数も設定できます。

```go
func TestPricesAreShownInEuros(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"BILLING_CURRENCY": "eur",
	}))

	client.Get("/pricing").AssertSee("€")
}
```

<!-- Pass an empty string (`"STRIPE_KEY": ""`) to clear a variable inherited from `.env` for a single test. -->
空文字列（`"STRIPE_KEY": ""`）を渡すと、単一のテストで `.env` から継承した変数をクリアできます。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- The client has a method for each HTTP method. Each takes a path, which may include a query string, and returns a `*webtest.Response` for chaining [assertions](#available-assertions): -->
クライアントには各HTTPメソッドに対応するメソッドがあります。クエリ文字列を含められるパスを受け取り、[assertions](#available-assertions) をチェーンできる `*webtest.Response` を返します。

```go
func TestPostsAreListed(t *testing.T) {
	client := tests.New(t)

	client.Get("/posts?page=2").AssertOK().AssertSee("Posts")
}
```

<!-- `Post`, `Put`, and `Patch` take the form to send, and `Delete` and `Head` take only the path. The client sends `Sec-Fetch-Site: same-origin` with each request, as a browser does for your own pages, so its requests pass [CSRF protection](csrf.md) without a token. -->
`Post`、`Put`、`Patch` は送信するフォームを受け取り、`Delete`、`Head` はパスのみを受け取ります。クライアントはブラウザが同一サイトへ送るように各リクエストへ `Sec-Fetch-Site: same-origin` を付けるため、トークンなしで [CSRF protection](csrf.md) を通過します。

<a name="named-routes"></a>
<!-- ### Named routes -->
### Named routes

<!-- Use `client.GetRoute` to visit a named route. For a route with one parameter, pass the model or its key. If you need the URL itself, use `client.Route`, `client.SignedRoute`, or `client.TemporarySignedRoute`. Each fails the test if the route name or parameters are invalid: -->
名前付きルートにアクセスするには、`client.GetRoute`を使用します。パラメータが1つのルートには、モデルまたはそのキーを渡します。URL自体が必要な場合は、`client.Route`、`client.SignedRoute`、または`client.TemporarySignedRoute`を使用します。いずれも、ルート名またはパラメータが無効な場合はテストが失敗します:

```go
post := client.Create(factories.Post)

client.GetRoute("posts.show", &post).AssertOK()

link := client.TemporarySignedRoute("invitations.accept", time.Hour, &invitation)
client.Get(link).AssertOK()
```

<!-- You may also pass the parameter name explicitly, as in `client.GetRoute("posts.show", "post", &post)` or `client.Route("posts.show", "post", &post)`. The client accepts the same [route parameters](urls.md#route-parameters) as `urls.Route`, including multiple models. For example, to visit `/posts/{post}/comments/{comment}` with a `Post` and a `Comment`: -->
`client.GetRoute("posts.show", "post", &post)`や`client.Route("posts.show", "post", &post)`のように、パラメータ名を明示的に渡すこともできます。クライアントは、複数のモデルを含め、`urls.Route`と同じ[route parameters](urls.md#route-parameters)を受け付けます。例えば、`Post`と`Comment`を使って`/posts/{post}/comments/{comment}`にアクセスするには、次のようにします:

```go
client.GetRoute("comments.show", &post, &comment).AssertOK()
```

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- `WithHeader` returns a client that sends a header with every request: -->
`WithHeader` は、各リクエストにヘッダーを送るクライアントを返します。

```go
client.WithHeader("Accept-Language", "fr").Get("/").AssertSee("Bienvenue")
```

<!-- To authenticate an API request with a bearer token, call `WithToken`, which sets the `Authorization` header: -->
BearerトークンでAPIリクエストを認証するには、`Authorization` ヘッダーを設定する `WithToken` を呼び出します。

```go
client.WithToken("test-token").GetJSON("/api/user").AssertOK()
```

<!-- The client that `WithHeader` or `WithToken` returns shares its cookies with the client it came from, so you may add a header for a single request without losing the session. -->
`WithHeader` または `WithToken` が返すクライアントは元とクッキーを共有するため、セッションを失わずに1つのリクエストへヘッダーを追加できます。

<!-- Requests come from the address `192.0.2.1`. To send them from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `WithIP`: -->
リクエストの送信元は `192.0.2.1` です。[trusted proxies](middleware.md#trusting-proxies) や [rate limits](rate-limiting.md#testing) のテストなど、別のIPアドレスを使うには `WithIP` を呼び出します。

```go
client.WithIP("203.0.113.7").Post("/login", nil).AssertRedirect("/login")
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- `Post`, `Put`, and `Patch` send a form, as a browser submits one, so a form that fails validation redirects back with its errors. The form is a `url.Values`, the standard library's type for form fields, and `nil` sends no input. To send JSON to an API instead, use `PostJSON`, `PutJSON`, or `PatchJSON`, which [Testing JSON APIs](#testing-json-apis) covers: -->
`Post`、`Put`、`Patch` はブラウザのようにフォームを送るため、バリデーション失敗時はエラーとともに元のページへリダイレクトします。フォームは標準ライブラリの `url.Values` で、`nil` なら入力を送りません。APIへJSONを送るには、[Testing JSON APIs](#testing-json-apis) で説明する `PostJSON`、`PutJSON`、`PatchJSON` を使います。

```go
func TestUsersCanSignUp(t *testing.T) {
	client := tests.New(t)

	client.Post("/sign-up", url.Values{
		"name":                  {"Taylor"},
		"email":                 {"taylor@laravel.com"},
		"password":              {"secret123"},
		"password_confirmation": {"secret123"},
	}).AssertRedirect("/dashboard")

	client.PostJSON("/api/users", map[string]any{"name": "Abigail", "email": "abigail@laravel.com"}).
		AssertCreated()
}
```

<!-- To send a raw body exactly as you wrote it (like a signed webhook payload), use `PostBody`, `PutBody`, or `PatchBody` with the content type and bytes: -->
記述したとおりの生のボディ（署名付きの Webhook ペイロードなど）を送信するには、コンテンツタイプとバイト列を指定して `PostBody`、`PutBody`、または `PatchBody` を使用します。

```go
client.WithHeader("Stripe-Signature", signature).
	PostBody("/webhooks/stripe", "application/json", []byte(`{"type": "invoice.paid"}`)).
	AssertOK()
```

<!-- For any other HTTP method or custom request setup, build an `*http.Request` with `httptest.NewRequest` and send it with `Do`: -->
他のHTTPメソッドや独自の設定には、`httptest.NewRequest` で `*http.Request` を作り、`Do` で送ります。

```go
request := httptest.NewRequest("POST", "/webhooks/stripe", strings.NewReader(`{"type": "invoice.paid"}`))
request.Header.Set("Content-Type", "application/json")

client.Do(request).AssertOK()
```

<a name="uploading-files"></a>
<!-- ### Uploading files -->
### Uploading files

<!-- To test a file upload, call `Upload`, which sends a multipart form in a `POST` request with the fields and files you give it. A `webtest.File` names the form field, the file, and the file's content, which you may read from a fixture in your `testdata` directory: -->
ファイルアップロードのテストには `Upload` を呼び出します。指定したフィールドとファイルをmultipartフォームの `POST` リクエストで送ります。`webtest.File` はフォームフィールド名、ファイル名、内容を指定し、内容は `testdata` ディレクトリのfixtureから読み取れます。

```go
png, err := os.ReadFile("testdata/avatar.png")
if err != nil {
	t.Fatal(err)
}

client.Upload("/profile/avatar", url.Values{"caption": {"Me"}}, webtest.File{
	Field:   "avatar",
	Name:    "avatar.png",
	Content: png,
}).AssertRedirect("/profile")
```

<!-- To test a size limit or an image upload without keeping a fixture file in your repository, use `webtest.FakeFile(field, name, kilobytes)`, which makes a file of that size, or `webtest.FakeImage(field, name, width, height)`, which makes a valid PNG of those dimensions: -->
リポジトリにfixtureファイルを置かずにサイズ制限や画像アップロードをテストするには、指定サイズのファイルを作る `webtest.FakeFile(field, name, kilobytes)`、または指定寸法の有効なPNGを作る `webtest.FakeImage(field, name, width, height)` を使います。

```go
client.Upload("/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 640, 480)).
	AssertRedirect("/profile")

client.Upload("/documents", nil, webtest.FakeFile("document", "report.pdf", 6000)).
	AssertInvalid("document")
```

<!-- Because `FakeFile` fills the file with zeros, validation rules that check what a file contains (`rule.Image` and `rule.Mimes`) reject it. -->
`FakeFile` はファイルをゼロで埋めるため、ファイルの内容を検査するバリデーションルール（`rule.Image` と `rule.Mimes`）では拒否されます。

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- The client keeps the cookies it receives and sends them with its later requests, as a browser does. So one test can follow a visitor across several requests, and the session carries over from each request to the next: -->
クライアントはブラウザ同様、受け取ったクッキーを保持して後続リクエストへ送ります。1つのテストで訪問者の複数リクエストを追い、セッションを引き継げます。

```go
func TestTheCartRemembersItsItems(t *testing.T) {
	client := tests.New(t)

	client.Post("/cart", url.Values{"product": {"42"}}).AssertRedirect("/cart")

	client.Get("/cart").AssertOK().AssertSee("1 item")
}
```

<!-- Every test starts with no session. To start one with data already in it (like a coupon that an earlier page stored), call `WithSession`. Then use `AssertSessionHas` and `AssertSessionMissing` to check what the handler stored or [flashed](session.md#flash-data): -->
各テストはセッションがない状態で開始します。データ（前のページで保存したクーポンなど）がすでに入ったセッションを開始するには、`WithSession` を呼び出します。その後、`AssertSessionHas` と `AssertSessionMissing` を使用して、ハンドラーが保存した内容または [flashed](session.md#flash-data) を確認します。

```go
client.WithSession(map[string]any{"coupon": "WELCOME10"}).
	Post("/checkout", nil).
	AssertRedirect("/orders").
	AssertSessionHas("status", "Order placed!").
	AssertSessionMissing("coupon")
```

<!-- Session keys may use dot notation (`settings.theme`). Use `AssertSessionPresent` to check only that a key has a value, or `AssertSessionWhere` to check the value with a function of your own, whose argument type is the type to read the value as: -->
セッションキーにはドット記法（`settings.theme`）を使用できます。キーに値があることだけを確認するには `AssertSessionPresent` を使用し、独自の関数で値を確認するには `AssertSessionWhere` を使用します。この関数の引数の型には、値を読み取る際の型を指定します。

```go
client.Post("/cart", url.Values{"product": {"7"}}).
	AssertSessionPresent("cart").
	AssertSessionWhere("cart", func(cart []int) bool { return slices.Contains(cart, 7) })
```

<!-- The session assertions work only on routes that run the session middleware, like the routes in `routes/web.go`. -->
セッションのアサーションは、`routes/web.go` 内のルートのように、セッションミドルウェアを実行するルートでのみ機能します。

<!-- To send a cookie of your own, call `WithCookie` with its plain value, even when the route [encrypts its cookies](cookies.md#cookies-and-encryption). On the response, `AssertCookie` checks a cookie's value as your application set it, before encryption, and `AssertCookieExpired` checks that the response removes a cookie. `AssertCookiePresent` and `AssertCookieMissing` check whether the response sets a cookie at all: -->
独自の Cookie を送信するには、ルートが [encrypts its cookies](cookies.md#cookies-and-encryption) 場合でも、暗号化されていない値を指定して `WithCookie` を呼び出します。レスポンスでは、`AssertCookie` はアプリケーションが設定した暗号化前の Cookie の値を確認し、`AssertCookieExpired` はレスポンスが Cookie を削除することを確認します。`AssertCookiePresent` と `AssertCookieMissing` は、レスポンスが Cookie を設定するかどうかを確認します。

```go
client.WithCookie("theme", "dark").Get("/").AssertSee("dark")

client.Post("/theme", url.Values{"theme": {"dark"}}).AssertCookie("theme", "dark")

client.Post("/tour/dismiss", nil).AssertCookieExpired("tour")
```

<!-- A client acts as one browser. Every client you make from it with `WithHeader`, `WithCookie`, `From`, or `ActingAs` shares its cookies, and so shares its session. To follow a second visitor, or the same user on a second device, call `NewBrowser`. It returns a client of the same application, with the same database, clock, and fakes, but with a cookie jar of its own. For example, this test checks that changing a password logs the user out on their other devices: -->
1つのクライアントは1つのブラウザとして動作します。`WithHeader`、`WithCookie`、`From`、`ActingAs` で派生したクライアントは、クッキーとセッションを共有します。別の訪問者や同じユーザーの別端末には `NewBrowser` を呼び出します。同じアプリケーション、データベース、時計、フェイクを使い、独自のクッキー保存領域を持つクライアントを返します。次のテストは、パスワード変更で他の端末からログアウトするかを確認します。

```go
func TestChangingThePasswordLogsOutOtherDevices(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.User, func(u *models.User) { u.Email = "taylor@laravel.com" })
	login := url.Values{"email": {"taylor@laravel.com"}, "password": {"password"}}

	laptop := client
	laptop.Post("/login", login).AssertAuthenticated()
	phone := client.NewBrowser()
	phone.Post("/login", login).AssertAuthenticated()

	laptop.Put("/settings/password", url.Values{
		"current_password":      {"password"},
		"password":              {"new-password"},
		"password_confirmation": {"new-password"},
	}).AssertValid()

	laptop.Get("/dashboard").AssertOK()
	phone.Get("/dashboard").AssertRedirect("/login")
}
```

<!-- Calling `tests.New` a second time doesn't give you a second browser. It builds a separate application that has its own encryption key, database transaction, and clock. -->
`tests.New` の再呼び出しは2つ目のブラウザを作るのではなく、独自の暗号化キー、データベーストランザクション、時計を持つ別のアプリケーションを構築します。

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- Most pages of an application are for logged-in users, like a dashboard. To send a request as a user, create one with a [factory](factories.md) and pass it to `ActingAs`, which returns a client whose requests are that user's: -->
アプリケーションのほとんどのページは、ダッシュボードのように、ログイン済みのユーザー向けです。ユーザーとしてリクエストを送信するには、[factory](factories.md) でユーザーを作成し、`ActingAs` に渡します。これにより、そのユーザーとしてリクエストを送信するクライアントが返されます。

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestUsersSeeTheirDashboard(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Get("/dashboard").AssertOK()
}
```

<!-- To check who is logged in after a login, registration, or logout request, use `AssertAuthenticated`, `AssertAuthenticatedAs(&user)`, or `AssertGuest`. They read the session that the request left, so a request sent with `ActingAs` counts as a guest's unless your handler logs the user in. A user from your factory has the password `password`: -->
ログイン、登録、ログアウトの後に誰がログインしているかを確認するには、`AssertAuthenticated`、`AssertAuthenticatedAs(&user)`、`AssertGuest` を使います。リクエスト後のセッションを読むため、`ActingAs` で送ってもハンドラーがログインさせなければゲストとして扱います。ファクトリのユーザーのパスワードは `password` です。

```go
client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
	AssertRedirect("/dashboard").
	AssertAuthenticatedAs(&user)

client.NewBrowser().Post("/login", url.Values{"email": {user.Email}, "password": {"wrong"}}).
	AssertGuest()
```

<!-- To learn more, check out the authentication guide's section on [testing](authentication.md#testing). -->
詳細は認証ガイドの [testing](authentication.md#testing) を参照してください。

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- A form usually answers with a redirect, and the visitor sees the page the redirect leads to. The client follows each redirect as a browser does: it sends a `GET` request with the cookies it received, so one request checks both steps. `AssertRedirect` checks where the request you sent redirected, and the assertions after it check the page the visitor lands on, including its [flash message](session.md#flash-data): -->
フォームは通常リダイレクトで応答し、訪問者は移動先を見ます。クライアントは受信したクッキーで `GET` リクエストを送り、ブラウザ同様に追跡するため、1回で両段階を検査できます。`AssertRedirect` は元のリクエストの移動先を、後続のアサーションは [flash message](session.md#flash-data) を含む到着ページを検査します。

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).
	AssertRedirect("/posts").
	AssertOK().
	AssertSee("Post created!")
```

<!-- The validation and session assertions read the session as the request you sent left it, before the client followed its redirect, so they still see the errors and data it flashed. -->
バリデーションとセッションのアサーションは、リダイレクト追跡前の元のリクエストが残したセッションを読むため、フラッシュされたエラーやデータを確認できます。

<!-- The client stops at a redirect to another site, such as a payment provider's checkout, and returns that redirect for you to check with `AssertRedirect`. To check a redirect's own status or headers, send the request with `WithoutRedirects`: -->
決済プロバイダのチェックアウトなど別サイトへのリダイレクトでは停止し、その応答を返すため `AssertRedirect` で検査できます。リダイレクト自体のステータスやヘッダーには、`WithoutRedirects` でリクエストします。

```go
client.WithoutRedirects().Post("/posts", url.Values{"title": {"Hello"}}).
	AssertFound().
	AssertHeader("Location", "/posts")
```

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation sends the browser back to the page it came from and flashes the errors and the input it sent. Tell the test client which page the request came from with `From`, then check the redirect with `AssertRedirectBackWithErrors`: -->
バリデーションに失敗したフォームは、エラーと入力をフラッシュして元のページへ戻します。`From` で送信元のページを指定し、`AssertRedirectBackWithErrors` でリダイレクトを確認します。

```go
func TestSignUpsNeedAValidEmail(t *testing.T) {
	client := tests.New(t)

	form := url.Values{"name": {"Taylor"}, "email": {"taylor"}, "password": {"secret123"}}

	client.From("/sign-up").Post("/sign-up", form).
		AssertRedirectBackWithErrors("email").
		AssertSessionHasInput("email", "taylor").
		AssertSessionMissingInput("password")
}
```

<!-- `From` sets the request's `Referer` header. `AssertRedirectBack` checks only the redirect, and `AssertRedirectBackWithoutErrors` also checks that validation passed. `AssertSessionHasInput` checks the [old input](validation.md#errors-and-old-input) that the next page's form shows, and password fields are never flashed. -->
`From` は `Referer` ヘッダーを設定します。`AssertRedirectBack` はリダイレクトのみ、`AssertRedirectBackWithoutErrors` はバリデーションの成功も検査します。`AssertSessionHasInput` は次のフォームに表示される [old input](validation.md#errors-and-old-input) を確認し、パスワードフィールドはフラッシュされません。

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- Every assertion on a response returns the response, so you can chain several checks together. Besides the assertions below, dedicated sections cover [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), and [errors](#testing-errors). -->
応答のすべてのアサーションは応答を返すため、複数の検査をチェーンできます。以下のほか、[cookies and sessions](#cookies-and-sessions)、[authentication](#acting-as-a-user)、[JSON](#testing-json-apis)、[Inertia](#testing-inertia-pages)、[views](#testing-views)、[head metadata](#testing-head-metadata)、[errors](#testing-errors) は専用の節で説明します。

<a name="status-assertions"></a>
<!-- ### Status assertions -->
### Status assertions

<!-- Use `AssertStatus` with a status code, or call one of the named assertions for common HTTP statuses: -->
ステータスコードを指定して `AssertStatus` を使うか、一般的なHTTPステータスに対応する名前付きアサーションを呼び出します。

```go
client.Get("/posts").AssertOK()
client.PostJSON("/api/posts", map[string]any{"title": "Hello"}).AssertCreated()
client.Delete("/api/posts/1").AssertNoContent()
client.Get("/missing").AssertNotFound()
client.Get("/custom").AssertStatus(http.StatusTeapot)
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertStatus(status)` | The exact status code |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()`, `AssertNoContent()` | A `200`, `201`, `202`, or `204` with an empty body |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | Any `2xx`, `4xx`, or `5xx` status |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | A `400`, `401`, `402`, `403`, or `404` |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | A `405`, `406`, `408`, `409`, or `410` |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | A `415`, `422`, `424`, or `429` |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | A `500` or `503` |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertStatus(status)` | 正確なステータスコード |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()`, `AssertNoContent()` | ボディが空の `200`、`201`、`202`、または `204` |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | `2xx`、`4xx`、または`5xx`のいずれかのステータス |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | `400`、`401`、`402`、`403`、または`404`であること |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | `405`、`406`、`408`、`409`、または`410` |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | `415`、`422`、`424`、または`429`であること |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | `500` または `503` |

<a name="redirect-assertions"></a>
<!-- ### Redirect assertions -->
### Redirect assertions

<!-- To check where a request redirected, pass the path or URL to `AssertRedirect`. To check that it redirected to a named route, use `AssertRedirectToRoute` with the route's name and parameters, as [`urls.Route`](urls.md) takes them. `AssertRedirectToSignedRoute` also checks that the URL has a valid [signature](urls.md#signed-urls) that hasn't expired: -->
リダイレクト先を確認するには、`AssertRedirect` にパスかURLを渡します。名前付きルートへの移動は、[`urls.Route`](urls.md) と同様に名前とパラメータを `AssertRedirectToRoute` に渡して確認します。`AssertRedirectToSignedRoute` は、URLに期限切れでない有効な [signature](urls.md#signed-urls) があるかも確認します。

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirect("/posts")

client.Post("/orders", url.Values{"plan": {"pro"}}).AssertRedirectToRoute("orders.show", "order", 1)

client.Post("/invitations", url.Values{"email": {"abigail@laravel.com"}}).
	AssertRedirectToSignedRoute("invitations.accept", "invitation", 7)
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | That the request you sent redirected to the path or URL, or to a location that contains the text |
| `AssertRedirectToRoute(name, params...)` | A redirect to the named route |
| `AssertRedirectToSignedRoute(name, params...)` | A redirect to a valid [signed URL](urls.md#signed-urls) of the named route |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | A redirect back to the page the request came [from](#redirecting-back) |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | A `301`, `302`, `304`, `307`, or `308`, which you see only [without following redirects](#following-redirects) |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | 送信したリクエストが、指定したパスまたはURL、あるいは指定したテキストを含む場所にリダイレクトされたこと |
| `AssertRedirectToRoute(name, params...)` | 名前付きルートへのリダイレクト |
| `AssertRedirectToSignedRoute(name, params...)` | 名前付きルートの有効な [signed URL](urls.md#signed-urls) へのリダイレクト |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | リクエストの送信元ページへのリダイレクト [from](#redirecting-back) |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | [without following redirects](#following-redirects)でのみ見られる、`301`、`302`、`304`、`307`、または`308` |

<a name="header-and-download-assertions"></a>
<!-- ### Header and download assertions -->
### Header and download assertions

<!-- To check a response's headers, or that a response downloads a file, use the header and download assertions: -->
応答ヘッダーやファイルのダウンロードを確認するには、ヘッダーとダウンロードのアサーションを使います。

```go
client.Get("/api/posts").
	AssertHeader("X-Request-Id", "req_123").
	AssertHeaderContains("Cache-Control", "no-store").
	AssertHeaderPresent("ETag").
	AssertHeaderMissing("X-Powered-By")

client.Get("/invoices/1/download").AssertOK().AssertDownload("invoice-1.pdf")
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | A header's exact value, or part of it |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | That the response has the header, or doesn't |
| `AssertDownload(name)` | That the response downloads a file with the name |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | ヘッダーの値の完全一致、または部分一致 |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | レスポンスにヘッダーが含まれていること、または含まれていないこと |
| `AssertDownload(name)` | レスポンスが指定された名前のファイルをダウンロードすること |

<a name="content-assertions"></a>
<!-- ### Content assertions -->
### Content assertions

<!-- To check the text or HTML in a response's body, use the content assertions: -->
応答本文のテキストやHTMLを確認するには、コンテンツのアサーションを使います。

```go
client.Get("/posts").
	AssertOK().
	AssertSee("Taylor's Post").
	AssertDontSee("Draft Post").
	AssertSeeInOrder("First Post", "Second Post").
	AssertSeeHTML("<h1>Posts</h1>")
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertSee(text)`, `AssertDontSee(text)` | That the body contains the text, or doesn't, as written or as a template escapes it |
| `AssertSeeInOrder(texts...)` | That the body contains the texts in order |
| `AssertSeeText(text)`, `AssertDontSeeText(text)` | That the body's text contains the text (or doesn't), ignoring tags, decoding character references, and collapsing whitespace. Because tags are removed first, use `AssertDontSeeHTML` to assert that markup is absent |
| `AssertSeeTextInOrder(texts...)` | That the body's text contains each string in order |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | That the body contains the markup exactly as written, or doesn't |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertSee(text)`, `AssertDontSee(text)` | ボディにテキストが記述どおり、またはテンプレートによってエスケープされた形で含まれること、または含まれないこと |
| `AssertSeeInOrder(texts...)` | ボディにテキストが順番どおりに含まれること |
| `AssertSeeText(text)`, `AssertDontSeeText(text)` | タグを無視し、文字参照をデコードして空白をまとめたうえで、ボディのテキストに指定したテキストが含まれること、または含まれないこと。タグは最初に削除されるため、マークアップが存在しないことを検証するには `AssertDontSeeHTML` を使用します |
| `AssertSeeTextInOrder(texts...)` | ボディのテキストに各文字列が順番どおりに含まれること |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | ボディにマークアップが記述どおりに含まれること、または含まれないこと |

<a name="validation-assertions"></a>
<!-- ### Validation assertions -->
### Validation assertions

<!-- To check which fields failed or passed validation, use the validation assertions. They read the errors from a `422` JSON response, or from the session when a form was sent back: -->
バリデーションに成功または失敗したフィールドは、バリデーションのアサーションで確認します。`422` のJSON応答、またはフォームが戻された際のセッションからエラーを読みます。

```go
client.Post("/sign-up", url.Values{"name": {"Taylor"}, "email": {"not-an-email"}}).
	AssertInvalid("email", "password").
	AssertValid("name").
	AssertInvalidMessage("email", "valid email")

client.Post("/settings/password", url.Values{"password": {"short"}}).
	AssertInvalidIn("password", "password")
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertInvalid(fields...)` | That validation failed with an error for each field |
| `AssertValid(fields...)` | That none of the fields has an error, or with no fields, that validation passed |
| `AssertInvalidMessage(field, text)` | That one of the field's error messages contains the text |
| `AssertInvalidIn(bag, fields...)`, `AssertInvalidMessageIn(bag, field, text)`, `AssertValidIn(bag, fields...)` | The same checks, for a form that puts its errors in a [named bag](validation.md#pages-with-several-forms) |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertInvalid(fields...)` | 各フィールドでエラーが発生し、バリデーションに失敗したこと |
| `AssertValid(fields...)` | 指定したどのフィールドにもエラーがないこと、またはフィールドを指定しない場合はバリデーションに成功したこと |
| `AssertInvalidMessage(field, text)` | フィールドのエラーメッセージのいずれかに指定のテキストが含まれていること |
| `AssertInvalidIn(bag, fields...)`, `AssertInvalidMessageIn(bag, field, text)`, `AssertValidIn(bag, fields...)` | エラーを [named bag](validation.md#pages-with-several-forms) に格納するフォームに対して、同じチェックを行います |

<a name="inspecting-responses-directly"></a>
<!-- ### Inspecting responses directly -->
### Inspecting responses directly

<!-- For a check that no assertion covers, read the response's `Status`, `Header`, and `Body` fields, and report with `t.Errorf`, as in any Go test. `Cookie(name)` returns a cookie that the response set, holding its decrypted value, and `JSON[T]()` decodes the body into a value of type `T`. The `Request` field holds the request as your application saw it, including which route answered: -->
どのアサーションでも対応できないチェックには、レスポンスの `Status`、`Header`、`Body` フィールドを読み取り、通常の Go テストと同様に `t.Errorf` で報告します。`Cookie(name)` は、レスポンスが設定した Cookie を、復号された値を保持した状態で返し、`JSON[T]()` はボディを `T` 型の値にデコードします。`Request` フィールドには、どのルートが応答したかも含め、アプリケーションが受け取った状態のリクエストが格納されています:

```go
res := client.Get("/users/7").AssertOK()

if name := res.Request.Route().Name; name != "users.show" {
	t.Errorf("the route was %q", name)
}

t.Log(res.Body)
```

<!-- Go shows what a test logs only when the test fails, or when you pass `-v` to `go test`. -->
Goがテストのログを表示するのは、失敗した場合か `go test` に `-v` を渡した場合だけです。

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `GetJSON` sends a `GET` request that asks for JSON back. `PostJSON`, `PutJSON`, and `PatchJSON` do the same and send a value of yours (like a struct or a map) as the JSON body. `DeleteJSON` sends a `DELETE` request that asks for JSON back, with an optional JSON body. -->
`GetJSON` は、JSON での応答を要求する `GET` リクエストを送信します。`PostJSON`、`PutJSON`、`PatchJSON` も同様に動作し、指定した値（構造体やマップなど）を JSON ボディとして送信します。`DeleteJSON` は、JSON での応答を要求する `DELETE` リクエストを送信し、必要に応じて JSON ボディを付けることができます。

<!-- `AssertJSON` checks that the body contains a value. Mirror the structure down to the fields you care about, and Laravel ignores the keys of an object that you don't mention (`id`, `email`, or `meta`), and the items of a list after the ones you give. A list's items are compared in order, starting from the first. For example, if `/api/users` returns: -->
`AssertJSON` は、ボディに値が含まれていることを確認します。確認したいフィールドまで構造を再現すると、Laravel は指定されていないオブジェクトのキー（`id`、`email`、`meta` など）と、指定した項目より後にあるリストの項目を無視します。リストの項目は、先頭から順番に比較されます。たとえば、`/api/users` が次の内容を返す場合:

```json
{
	"data": [
		{ "id": 1, "name": "Taylor", "email": "taylor@laravel.com" },
		{ "id": 2, "name": "Abigail", "email": "abigail@laravel.com" }
	],
	"meta": { "total": 2 }
}
```

<!-- You only need to give the keys you want to check: -->
確認するキーだけを指定すれば十分です。

```go
func TestUsersAreListed(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/users").AssertOK().AssertJSON(map[string]any{
		"data": []any{
			map[string]any{"name": "Taylor"},
			map[string]any{"name": "Abigail"},
		},
	})
}
```

<!-- When the assertion fails, the failure names where the JSON first differs (for example, `data.1.name`). -->
アサーションが失敗すると、失敗メッセージに JSON が最初に異なる箇所（たとえば `data.1.name`）が示されます。

<!-- To check one value by its dot path, call `AssertJSONPath`. A path's segments are object keys and list indexes, so `data.0.name` reads the first user's name. To count the items of a list or object, use `AssertJSONCount`, where the path `""` counts the body itself: -->
ドット区切りのパスで単一の値を確認するには、`AssertJSONPath` を呼び出します。パスの各セグメントはオブジェクトのキーまたはリストのインデックスなので、`data.0.name` は最初のユーザーの名前を読み取ります。リストやオブジェクトの項目数を数えるには、`AssertJSONCount` を使用します。パスに `""` を指定すると、ボディ自体の項目数を数えます:

```go
client.GetJSON("/api/users").
	AssertJSONPath("data.0.name", "Taylor").
	AssertJSONCount("data", 2)
```

<!-- To check a value with your own code, pass a function to `AssertJSONPathWhere`, whose argument type is the type to read the value as. To check that a path has no value, use `AssertJSONMissingPath`: -->
独自のコードで値を検査するには、`AssertJSONPathWhere` に関数を渡します。引数型が値を読み取る型になります。パスに値がないことを確認するには `AssertJSONMissingPath` を使います。

```go
client.GetJSON("/api/users").
	AssertJSONPathWhere("meta.total", func(total int) bool { return total >= 2 }).
	AssertJSONMissingPath("data.0.password")
```

<!-- To match the whole body, with no other keys or items, use `AssertExactJSON`, or `AssertSimilarJSON` to accept lists in any order. -->
他のキーや項目を含めずにボディ全体を照合するには、`AssertExactJSON` を使用します。リストの順序を問わずに照合するには、`AssertSimilarJSON` を使用します。

<!-- Whereas `AssertJSON` matches from the top of the body, `AssertJSONFragment` checks that an object appears anywhere in it (like one user in a list), and `AssertJSONMissing` checks that it appears nowhere: -->
`AssertJSON` がボディの最上位から照合するのに対し、`AssertJSONFragment` はオブジェクトがボディ内のどこかに存在すること（リスト内の 1 人のユーザーなど）を確認し、`AssertJSONMissing` はそのオブジェクトがどこにも存在しないことを確認します:

```go
client.GetJSON("/api/users").
	AssertJSONFragment(map[string]any{"name": "Taylor", "role": "admin"}).
	AssertJSONMissing(map[string]any{"name": "Jess"})
```

<!-- To check the keys and nesting of a body without pinning down its values, use `AssertJSONStructure`. A list names required keys, a map gives the structure of each key's value, and the key `*` gives the structure of every item in a list: -->
値を固定せずキーと入れ子構造を確認するには `AssertJSONStructure` を使います。リストは必須キー、マップは各キーの値の構造、`*` キーはリストの全要素の構造を指定します。

```go
client.GetJSON("/api/users").AssertJSONStructure(map[string]any{
	"data": map[string]any{"*": []any{"id", "name", map[string]any{"team": []any{"id", "name"}}}},
	"meta": []any{"total"},
})
```

<!-- Use `AssertExactJSONStructure` if a key that the structure doesn't name should also fail the test. -->
構造に指定していないキーがあっても失敗させるには、`AssertExactJSONStructure` を使います。

<!-- To work with the body as your own type, decode it with `JSON[T]()`, which fails the test when the body isn't valid JSON for that type. A field matches only the key with exactly its name, so give each field a `json` tag: -->
独自の型として扱うには `JSON[T]()` でデコードします。その型に対して有効なJSONでなければテストが失敗します。フィールドは名前が完全に一致するキーだけに対応するため、`json` タグを付けてください。

```go
type usersResponse struct {
	Data []struct {
		Name string `json:"name"`
	} `json:"data"`
}

body := client.GetJSON("/api/users").AssertOK().JSON[usersResponse]()
```

<a name="fluent-json-assertions"></a>
<!-- ### Fluent JSON assertions -->
### Fluent JSON assertions

<!-- An API response can start sending a field nobody meant to send, such as a sensitive column added to a model. `AssertJSONMatches` passes the body to a function of yours as a `*webtest.JSON`, and fails if any key in the body is left unchecked, unless you allow the rest with `Etc`: -->
モデルに追加した機密カラムなど、意図しないフィールドがAPI応答に含まれることがあります。`AssertJSONMatches` は本文を `*webtest.JSON` として関数に渡し、`Etc` で残りを許可しない限り、未検査のキーがあれば失敗します。

```go
package feature_test

import (
	"testing"

	"go.laravel.com/webtest"

	"app/tests"
)

func TestUsersAreShownWithoutTheirPassword(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/users/1").AssertJSONMatches(func(j *webtest.JSON) {
		j.Equals("id", 1).
			Equals("name", "Taylor").
			Missing("password").
			Scope("team", func(team *webtest.JSON) { team.Has("id").Etc() })
	})
}
```

<!-- Use `Scope` to check the object or list at a path, with paths inside the function that start there, `First` to check a list's first item, `Each` to check every item, and `Etc` to allow the keys you don't check: -->
`Scope` は指定パスのオブジェクトやリストを検査し、関数内のパスはそこを起点とします。`First` はリストの最初、`Each` は全要素を検査し、`Etc` は未検査のキーを許可します。

```go
client.GetJSON("/api/users").AssertJSONMatches(func(j *webtest.JSON) {
	j.Count("data", 2).
		First("data", func(user *webtest.JSON) { user.Equals("name", "Taylor").Etc() }).
		Each("data", func(user *webtest.JSON) {
			user.Where("id", func(id int) bool { return id > 0 }).Missing("password").Etc()
		}).
		Etc()
})
```

<!--
| Method | Asserts |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | That a path has a value, that one of the paths does, or that it has none |
| `Equals(path, want)` | The value at a path |
| `Where(path, check)` | That the value at a path passes your check, read as the function's argument type |
| `Contains(path, item)` | That a list or object has the item |
| `Count(path, n)`, `CountBetween(path, least, most)` | How many items a list or object has |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | The value at a path, a list's first item, or each item, with a function of its own |
| `Etc()` | Nothing: it allows the keys the function doesn't check |
-->
| メソッド | 検証内容 |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | パスに値があること、いずれかのパスに値があること、またはパスに値がないこと |
| `Equals(path, want)` | パスにある値 |
| `Where(path, check)` | パスにある値を関数の引数の型として読み取り、指定したチェックに合格すること |
| `Contains(path, item)` | リストまたはオブジェクトにその項目が含まれていること |
| `Count(path, n)`, `CountBetween(path, least, most)` | リストまたはオブジェクトに含まれる項目数 |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | パスにある値、リストの最初の項目、または各項目を、それぞれ専用の関数で検証 |
| `Etc()` | 何も検証しません。関数がチェックしないキーを許可します |

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `AssertInertia` with the page's component, then check its props by their dot paths with `AssertProp` and `AssertPropMissing`: -->
[Inertia](inertia.md) ページをテストするには、ページのコンポーネントで `AssertInertia` を呼び出し、`AssertProp` と `AssertPropMissing` にドットパスを指定してpropsを確認します。

```go
client.Get("/users/1").
	AssertOK().
	AssertInertia("Users/Show").
	AssertProp("user.name", "Taylor").
	AssertPropMissing("user.password")
```

<!-- Use `AssertPropCount` to count items in a prop. For example, if the page receives a list of users, you may check its size before inspecting the first user: -->
`AssertPropCount`を使用して、prop内の項目数を数えます。たとえば、ページがユーザーのリストを受け取る場合、最初のユーザーを調べる前にリストのサイズを確認できます。

```go
client.Get("/users").
	AssertPropCount("users", 3).
	AssertProp("users.0.name", "Taylor")
```

<!-- For deferred props, flash data, partial reloads, and checking every prop with `AssertInertiaMatches`, check out the Inertia guide's section on [testing pages](inertia.md#testing-pages). -->
遅延props、フラッシュデータ、部分リロード、`AssertInertiaMatches` による全propの確認は、Inertiaガイドの [testing pages](inertia.md#testing-pages) を参照してください。

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) keeps the view's name and the data your handler passed it, so you may check them without matching the HTML. `AssertViewIs` checks the name, and `AssertViewHas` checks a value at a dot path across map keys, exported struct fields, zero-argument exported methods (like a paginator's `Items`), and slice indexes (`Users.0.Name` or `Posts.Items.0.Title`): -->
[view](views.md)をレンダリングしたレスポンスは、ビューの名前とハンドラーが渡したデータを保持するため、HTMLを照合せずにそれらを確認できます。`AssertViewIs`は名前を確認し、`AssertViewHas`はマップのキー、エクスポートされた構造体フィールド、引数を取らないエクスポートされたメソッド（ページネーターの`Items`など）、スライスのインデックス（`Users.0.Name`または`Posts.Items.0.Title`）をたどるドット区切りのパスで値を確認します。

```go
func TestTheUserListShowsEachUser(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.User, func(u *models.User) { u.Name = "Taylor" })

	client.Get("/users").
		AssertOK().
		AssertViewIs("users.index").
		AssertViewHas("Users.0.Name", "Taylor")
}
```

<!-- To compare the whole page with a view rendered from the data you expect, use `AssertRenders`, which the views guide's section on [testing views](views.md#testing-views) describes. -->
期待するデータで描画したビューとページ全体を比較するには、ビューガイドの [testing views](views.md#testing-views) で説明する `AssertRenders` を使います。

<a name="testing-head-metadata"></a>
<!-- ## Testing head metadata -->
## Testing head metadata

<!-- To check a page's [head metadata](head.md) (like its title and social tags), use `AssertTitle`, `AssertMeta`, and `AssertMetaMissing`. They read the `<head>` of an HTML page or the `head` prop of an Inertia page, so one test works for both: -->
ページの[head metadata](head.md)（タイトルやソーシャルタグなど）を確認するには、`AssertTitle`、`AssertMeta`、`AssertMetaMissing`を使用します。これらはHTMLページの`<head>`またはInertiaページの`head`プロパティを読み取るため、1つのテストで両方に対応できます。

```go
client.Get("/posts/1").
	AssertOK().
	AssertTitle("Hello World · Laravel").
	AssertMeta("og:title", "Hello World · Laravel").
	AssertMetaMissing("robots")
```

<!-- For structured data, links like a canonical URL, and the rest of the head assertions, check out the head guide's section on [testing the head](head.md#testing-the-head). -->
構造化データ、正規URLなどのリンク、その他のheadアサーションについては、headガイドの[testing the head](head.md#testing-the-head)に関するセクションを参照してください。

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) keeps the error it came from, so you can check the error itself instead of matching the page's text. For example, say your checkout handler fails with `store.ErrCardDeclined` when a card is declined. `AssertError` checks the response's error as `errors.Is` does, and `AssertErrorWhere` finds an error of a type, as `errors.As` does, and checks its fields: -->
[error](errors.md) の応答は元のエラーを保持するため、ページの文面ではなくエラー自体を確認できます。決済ハンドラーがカード拒否時に `store.ErrCardDeclined` を返すとします。`AssertError` は `errors.Is` のように応答のエラーを検査し、`AssertErrorWhere` は `errors.As` のように型でエラーを探してフィールドを検査します。

```go
client.Post("/checkout", nil).AssertPaymentRequired().AssertError(store.ErrCardDeclined)

client.Post("/checkout", nil).AssertErrorWhere(func(err *store.DeclinedError) bool {
	return err.Reason == "insufficient funds"
})
```

<!-- `AssertReported` checks that the request [reported](errors.md) a matching error, either because the request failed with it or because your code passed it to `r.Report`. `AssertNotReported` checks that the request reported no matching error, and `AssertNothingReported` checks that it reported no errors at all. -->
`AssertReported` は、リクエストの失敗または `r.Report` への受け渡しで、一致するエラーが [reported](errors.md) されたかを確認します。`AssertNotReported` は一致する報告がないこと、`AssertNothingReported` は一切報告されていないことを確認します。

<!-- When `laravel.Report` reports an error outside a request, such as from a job, no response holds that error. Call `AssertReported` on the client instead, which checks every error the application reported during the test. To learn more, check out the error handling guide's section on [testing errors](errors.md#testing-errors). -->
ジョブなどリクエスト外で `laravel.Report` が報告したエラーには、それを持つ応答がありません。クライアントで `AssertReported` を呼ぶと、テスト中に報告された全エラーを検査できます。詳細はエラー処理ガイドの [testing errors](errors.md#testing-errors) を参照してください。

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or places an order needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database that your migrations built, and rolls back what the test wrote when the test ends. -->
ユーザー登録や注文のテストには、テーブルがあり、前のテストの行が残っていないデータベースが必要です。Laravelはマイグレーションで構築したデータベースを各テストに提供し、終了時に書き込みをロールバックします。

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- Your application's `tests.New` passes `laraveltest.RefreshDatabase` to `laraveltest.New`, so every test it builds has a database: -->
アプリケーションの `tests.New` は `laraveltest.New` に `laraveltest.RefreshDatabase` を渡すため、各テストにデータベースが提供されます。

```go
package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/db"

	"app/tests"
)

func TestPublishingAPostSavesIt(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirect("/posts")

	client.AssertDatabaseHas("posts", db.Values{"title": "Hello"})
}
```

<!-- Tests don't run against the database that `DATABASE_URL` names, because they would change your development data. Instead, each test package borrows a numbered copy of a test database beside it, which no other running package uses, so `go test ./...` can run your packages at once. For example, when `DATABASE_URL` is `postgres://postgres@127.0.0.1/laravel`, tests use `laravel_test_1`, `laravel_test_2`, and so on. `RefreshDatabase` uses `DATABASE_URL` from your `.env` or `.env.testing` file, your shell's environment, or `laraveltest.Env`. It creates the copies on PostgreSQL and MySQL, so the database user needs permission to create databases. On SQLite, each client gets a new database in memory instead. -->
開発データを変更しないよう、テストは `DATABASE_URL` が指すデータベースでは実行しません。各テストパッケージは、その隣にある番号付きのテスト用コピーを借ります。他の実行中のパッケージと共有しないため、`go test ./...` で同時実行できます。たとえば `DATABASE_URL` が `postgres://postgres@127.0.0.1/laravel` なら、`laravel_test_1`、`laravel_test_2` などを使います。`RefreshDatabase` は `.env`、`.env.testing`、シェルの環境変数、`laraveltest.Env` の `DATABASE_URL` を使います。PostgreSQLとMySQLではコピーを作るため、データベース作成権限が必要です。SQLiteでは各クライアントに新しいインメモリデータベースを与えます。

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When your application's code or the package's tests change, including a migration, Laravel rebuilds the package's copy from all of your [migrations](migrations.md). If you've [squashed your migrations](migrations.md#squashing-migrations) into a schema file, Laravel loads that file first and then runs only the migrations you've added since, which builds a test database much faster when you have hundreds of migrations. Changing the schema file rebuilds the copy too. -->
コピーは実行間も残るため、毎回マイグレーションを待つ必要はありません。マイグレーションを含むアプリケーションコードやパッケージのテストが変わると、全 [migrations](migrations.md) から再構築します。[squashed your migrations](migrations.md#squashing-migrations) によってスキーマファイルがある場合は、先にそれを読み、その後のマイグレーションだけを実行します。数百ある場合でも高速に構築できます。スキーマファイルの変更でもコピーを再構築します。

<!-- If your application has no database, remove `laraveltest.RefreshDatabase` from `tests/tests.go`, and your tests won't need a database server. -->
データベースを使わないアプリケーションでは、`tests/tests.go` から `laraveltest.RefreshDatabase` を削除すれば、テストにデータベースサーバーが不要になります。

<!-- Each client runs in a transaction that's never committed, so its changes disappear when the test ends. The client's requests, its factories, and the code you call with [`client.Context()`](#calling-your-code-directly) all use that transaction, and your application's own transactions run as savepoints inside it. Keep these differences in mind: -->
各クライアントはコミットされることのないトランザクション内で実行されるため、テストが終了すると変更は消えます。クライアントのリクエスト、ファクトリー、[`client.Context()`](#calling-your-code-directly)で呼び出すコードはすべてそのトランザクションを使用し、アプリケーション自体のトランザクションはその内部でセーブポイントとして実行されます。次の違いに注意してください。

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones like `1`.
- Create tables in migrations, not in tests. On MySQL, a statement like `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other connections (for example, a queue worker you started yourself).
-->
- 自動インクリメントIDはロールバックしてもリセットされないため、次のテストでもカウントが続きます。`1`のような固定値ではなく、アプリケーションが返すIDを検証してください。
- テーブルはテストではなくマイグレーションで作成してください。MySQLでは、`CREATE TABLE`のような文はトランザクションをコミットします。
- テストが書き込んだ行は、他の接続（たとえば、自分で起動したキューワーカー）からは見えません。

<!-- To give a test the rows it needs, create them with the client's `Create` and a [model factory](factories.md), like in [Acting as a user](#acting-as-a-user). `Create` inserts the model through the client's transaction and fails the test when the insert fails. -->
テストに必要な行を用意するには、[Acting as a user](#acting-as-a-user)と同様に、クライアントの`Create`と[model factory](factories.md)を使って作成します。`Create`はクライアントのトランザクションを通じてモデルを挿入し、挿入に失敗するとテストを失敗させます。

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- If a test only needs one or two records, prefer [model factories](factories.md) over a seeder, so each test shows the data it relies on: -->
1、2件だけ必要な場合は、シーダより [model factories](factories.md) を使ってください。各テストが依存するデータを明確に示せます。

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For(user))
```

<!-- When a test needs a larger set of rows, call the client's `Seed` with the name of one of your [seeders](seeding.md). It runs in the client's transaction, so its rows disappear when the test ends. With no names, it runs every seeder, as `db:seed` does: -->
多くの行が必要なら、クライアントの `Seed` に [seeders](seeding.md) の名前を渡します。クライアントのトランザクションで実行し、終了時に行は消えます。名前を省略すると `db:seed` と同じく全シーダを実行します。

```go
func TestTheArchiveListsEveryPost(t *testing.T) {
	client := tests.New(t)

	client.Seed("posts").Get("/archive").AssertOK().AssertSee("Archive")
}
```

<!-- When most of your tests need the same rows (like your roles), seed each copy of the test database once instead. Add `laraveltest.SeedOnce` beside `RefreshDatabase` in `tests/tests.go`: -->
ほとんどのテストで同じ行（ロールなど）が必要な場合は、代わりにテストデータベースの各コピーに一度だけシードを投入します。`tests/tests.go`内の`RefreshDatabase`の隣に`laraveltest.SeedOnce`を追加してください。

```go
func New(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	with = append([]laraveltest.Option{
		laraveltest.RefreshDatabase,
		laraveltest.SeedOnce("roles"),
	}, with...)

	return laraveltest.New(t, bootstrap.Options(), with...)
}
```

<!-- The seeders run right after the migrations rebuild a copy, and their rows are committed. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeders run again when your code or tests change, and they run without the test's fakes. -->
コピーの再構築直後にシーダを実行し、行をコミットします。各テストは自身の変更のみをロールバックするため、件数や一覧のテストを含め、すべてシード済みの行で始まります。マイグレーション同様、コードやテストの変更時に再実行し、テストのフェイクは使いません。

<!-- The tests of a package share one copy, so every test of a package needs the same `SeedOnce`, which is why `tests.New` is the place for it. A test that passes other seeders fails and says which seeders the copy has. -->
パッケージのテストは1つのコピーを共有するため、同じ `SeedOnce` が必要です。そのため `tests.New` に置きます。別のシーダを渡すテストは失敗し、コピーに適用されているシーダを表示します。

<!-- Both `Seed` and `SeedOnce` need `RefreshDatabase`, so a test can't write seed data to your development database. -->
`Seed` と `SeedOnce` はどちらも `RefreshDatabase` が必要で、開発データベースへシードデータを書き込めません。

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `AssertDatabaseHas` and the other database assertions on the client. Each one reads the table through the client's transaction: -->
書き込まれた内容を確認するには、クライアントの `AssertDatabaseHas` などのデータベースアサーションを使います。どれもクライアントのトランザクションでテーブルを読みます。

```go
func TestCancellingAnImportFailsIt(t *testing.T) {
	client := tests.New(t)

	client.Post("/imports/7/cancel", nil).AssertRedirect("/imports")

	client.AssertDatabaseHas("imports", db.Values{"id": 7, "status": "failed"})
	client.AssertDatabaseMissing("imports", db.Values{"id": 7, "failed_at": nil})
	client.AssertDatabaseEmpty("import_chunks")
}
```

<!--
| Assertion | Asserts |
| --- | --- |
| `AssertDatabaseHas(table, values)` | That a row has all the given column values |
| `AssertDatabaseMissing(table, values)` | That no row has all the given column values |
| `AssertDatabaseCount(table, count)` | That the table has exactly `count` rows |
| `AssertDatabaseEmpty(table)` | That the table has no rows |
| `AssertModelExists(&model)` | That the model's row exists, found by its ID |
| `AssertModelMissing(&model)` | That the model's row doesn't exist |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertDatabaseHas(table, values)` | 指定されたすべてのカラム値を持つ行が存在すること |
| `AssertDatabaseMissing(table, values)` | 指定されたカラムの値をすべて持つ行が存在しないこと |
| `AssertDatabaseCount(table, count)` | テーブルにちょうど`count`行あること |
| `AssertDatabaseEmpty(table)` | テーブルに行が存在しないこと |
| `AssertModelExists(&model)` | ID で検索したモデルの行が存在すること |
| `AssertModelMissing(&model)` | モデルの行が存在しないこと |

<!-- A `nil` value matches NULL. When `AssertDatabaseHas` fails, it shows the table's first rows, so you can see what your application wrote instead. -->
`nil` 値は NULL に一致します。`AssertDatabaseHas` が失敗すると、テーブルの先頭の行が表示されるため、アプリケーションが代わりに何を書き込んだかを確認できます。

<!-- The assertions read your default database. If your application writes to a [named connection](database.md#using-more-than-one-database) (for example, audit rows in a `reporting` database), call `OnConnection` with the connection's name first: -->
アサーションはデフォルトのデータベースを読み取ります。アプリケーションが [named connection](database.md#using-more-than-one-database) に書き込む場合（たとえば、`reporting` データベースの監査行）、まず接続名を指定して `OnConnection` を呼び出してください。

```go
client.OnConnection("reporting").AssertDatabaseCount("audits", 1)
```

<!-- To check a date or a computed value, use `client.Find` to load the model by its primary key. If you already have the model, `client.Refresh` reloads it in place after a request. Both fail the test if the lookup fails: -->
日付や計算値を確認するには、`client.Find`を使用して主キーでモデルを読み込みます。すでにモデルがある場合、`client.Refresh`はリクエスト後にそのモデルをその場で再読み込みします。どちらも、検索に失敗するとテストを失敗させます。

```go
imported := client.Find[models.Import](importID)
client.Post(client.Route("imports.cancel", &imported), nil).AssertRedirect("/imports")
client.Refresh(&imported)

if imported.FailedAt == nil {
	t.Error("the import has no failed_at time")
}
```

<!-- When a request deletes a model, check that the row is gone with `client.AssertModelMissing(&post)` instead of reloading it. -->
リクエストがモデルを削除する場合は、モデルを再読み込みする代わりに、`client.AssertModelMissing(&post)`で行が削除されたことを確認します。

<a name="fakes"></a>
<!-- ## Fakes -->
## Fakes

<!-- Instead of calling external APIs, sending real emails, or running external processes in your tests, Laravel provides fakes that record what your application sent so you can check it. Build the client first, then pass it to each fake's `New`, which installs the fake in that client's application and returns it. Once the request has run, check what it sent with the fake's own assertions: -->
Laravelは、外部APIの呼び出し、実際のメール送信、外部プロセスの実行の代わりに、送信内容を記録するフェイクを提供します。先にクライアントを作り、各フェイクの `New` へ渡すと、そのアプリケーションにインストールして返します。リクエスト後はフェイク独自のアサーションで送信内容を確認します。

```go
func TestPlacingAnOrder(t *testing.T) {
	client := tests.New(t)
	dispatched := eventtest.New(client)
	emails := mailtest.New(client)

	client.Post("/orders", url.Values{"total": {"2500"}}).AssertRedirect("/orders")

	emails.AssertSent[mails.OrderConfirmed]()
	dispatched.AssertDispatched[events.OrderPlaced]()
}
```

<!-- Each subsystem's guide covers its fake and assertions: -->
各サブシステムのガイドでフェイクとアサーションを説明しています。

<!--
- [Broadcasting](broadcasting.md#testing) (`broadcasttest.New`)
- [Events](events.md#testing-events) (`eventtest.New`)
- [HTTP client](http-client.md#testing) (`httpclienttest.New`)
- [Mail](mail.md#testing) (`mailtest.New`)
- [Notifications](notifications.md#testing) (`notificationtest.New`)
- [Processes](processes.md#testing) (`processtest.New`)
- [Queues](queues.md#faking-the-queue) (`queuetest.New`)
- [Slack](slack.md#testing) (`slacktest.New`)
- [SMS](sms.md#testing) (`smstest.New`)
-->
- [Broadcasting](broadcasting.md#testing) (`broadcasttest.New`)
- [Events](events.md#testing-events) (`eventtest.New`)
- [HTTP client](http-client.md#testing) (`httpclienttest.New`)
- [Mail](mail.md#testing) (`mailtest.New`)
- [Notifications](notifications.md#testing) (`notificationtest.New`)
- [Processes](processes.md#testing) (`processtest.New`)
- [Queues](queues.md#faking-the-queue) (`queuetest.New`)
- [Slack](slack.md#testing) (`slacktest.New`)
- [SMS](sms.md#testing) (`smstest.New`)

<!-- A few fakes change what a request reads rather than what it sends. The `laraveltest.FakeDisk("public")` option replaces [storage disks](filesystem.md#testing) with temporary directories, and `feature.Fake(client.Context(), features.NewAPI, true)` pins a [feature flag](feature-flags.md#testing) to a value. -->
一部のフェイクは送信内容ではなく、リクエストが読む内容を変更します。`laraveltest.FakeDisk("public")` は [storage disks](filesystem.md#testing) を一時ディレクトリに置き換え、`feature.Fake(client.Context(), features.NewAPI, true)` は [feature flag](feature-flags.md#testing) を値に固定します。

<!--
> [!NOTE]
> An application holds one fake of each kind, so a second call to the same package's `New` for one client fails the test. Keep the fake that the first call returned.
-->
> [!NOTE]
> アプリケーションは種類ごとに1つのフェイクを保持するため、1つのクライアントに対して同じパッケージの `New` を2回呼び出すと、テストが失敗します。最初の呼び出しで返されたフェイクを保持してください。

<a name="replacing-dependencies"></a>
<!-- ## Replacing dependencies -->
## Replacing dependencies

<!-- To test code that talks to an external system, such as a payment provider, replace the service your application uses with one that doesn't leave your process. Your handlers and jobs get their services from `services.From(ctx)`, which returns the services that `services.New` built for the application. Each test builds its own application, so a test may replace a service and has nothing to swap back afterwards. -->
決済プロバイダーなどの外部システムと通信するコードをテストするには、アプリケーションが使用するサービスを、プロセス内で完結するものに置き換えます。ハンドラーとジョブは `services.From(ctx)` からサービスを取得します。これは、`services.New` がアプリケーション用に構築したサービスを返します。各テストは独自のアプリケーションを構築するため、テストでサービスを置き換えても、後で元に戻す必要はありません。

<!-- If the service sends its requests with Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients), fake them with `httpclienttest`, as [Fakes](#fakes) shows. For a client that makes its own requests (like a provider's SDK), point it at a server your test starts. For example, say your `billing.Client` calls a provider at the address in its `BaseURL` field. This test starts a fake provider with the standard library's `httptest` package, and sets the `Billing` field of the services that `services.From(client.Context())` returns: -->
サービスが Laravel の [HTTP client](http-client.md#base-urls-and-reusable-clients) でリクエストを送信する場合は、[Fakes](#fakes) で示すように、`httpclienttest` でリクエストをフェイクにします。独自にリクエストを行うクライアント（プロバイダーの SDK など）の場合は、テストで起動するサーバーを接続先に指定します。たとえば、`billing.Client` が自身の `BaseURL` フィールドにあるアドレスでプロバイダーを呼び出すとします。このテストでは、標準ライブラリの `httptest` パッケージを使ってフェイクのプロバイダーを起動し、`services.From(client.Context())` が返すサービスの `Billing` フィールドを設定します。

```go
package feature_test

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"app/billing"
	"app/services"
	"app/tests"
)

func TestInvoicesAreListed(t *testing.T) {
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `[{"id": 1, "total": 4200}]`)
	}))
	t.Cleanup(provider.Close)

	billingClient := billing.NewClient("sk_test_key", "usd")
	billingClient.BaseURL = provider.URL

	client := tests.New(t)
	services.From(client.Context()).Billing = billingClient

	client.Get("/invoices").AssertOK().AssertSee("4200")
}
```

<!-- The application reads its services on every request, so the next request uses the replacement, and the other services stay as `services.New` built them. -->
アプリケーションはリクエストごとにサービスを読み取るため、次のリクエストでは置き換えたサービスが使用され、ほかのサービスは `services.New` が構築したまま維持されます。

<!-- When a service is an interface (like a `Geocoder` that finds the coordinates of an address), your fake can be a small type of its own that implements the interface. This fake returns fixed coordinates and records each address it's asked about, so the test never calls the real geocoding service: -->
サービスがインターフェースの場合（住所の座標を検索する `Geocoder` など）、そのインターフェースを実装する小さな独自の型をフェイクとして使用できます。このフェイクは固定の座標を返し、問い合わせを受けた各住所を記録するため、テストが実際のジオコーディングサービスを呼び出すことはありません。

```go
package feature_test

import (
	"context"
	"slices"
	"testing"

	"app/geo"
	"app/services"
	"app/tests"
)

type fakeGeocoder struct {
	addresses []string
}

func (g *fakeGeocoder) Locate(ctx context.Context, address string) (geo.Coordinates, error) {
	g.addresses = append(g.addresses, address)

	return geo.Coordinates{Latitude: 41.8781, Longitude: -87.6298}, nil
}

func TestStoresAreFoundNearTheAddress(t *testing.T) {
	client := tests.New(t)
	geocoder := &fakeGeocoder{}
	services.From(client.Context()).Geocoder = geocoder

	client.Get("/stores?address=Chicago").AssertOK()

	if !slices.Equal(geocoder.addresses, []string{"Chicago"}) {
		t.Errorf("geocoded %v, want [Chicago]", geocoder.addresses)
	}
}
```

<!--
> [!WARNING]
> Replace a service before the first request that uses it, and don't change it while a request is running.
-->
> [!WARNING]
> サービスは、それを使用する最初のリクエストの前に置き換え、リクエストの実行中は変更しないでください。

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test what happens later (for example, an invitation expiring), move your application's time forward instead of waiting. For example, say your invitation links work for a day: -->
後で起こること（たとえば、招待の有効期限切れ）をテストするには、待つ代わりにアプリケーションの時刻を進めます。たとえば、招待リンクが1日間有効だとします。

```go
package feature_test

import (
	"testing"
	"time"

	"app/tests"
)

func TestInvitationsExpireAfterADay(t *testing.T) {
	client := tests.New(t)

	type invitationResponse struct {
		Link string `json:"link"`
	}
	invitation := client.PostJSON("/invitations", nil).AssertCreated().JSON[invitationResponse]()

	client.Travel(25 * time.Hour)

	client.Get(invitation.Link).AssertForbidden()
}
```

<!-- `Travel` moves the time forward by a `time.Duration`. After it travels, the application's time stands still until you call `TravelBack`. Each method returns the client, so you may chain a request after it. You may also call these methods: -->
`Travel` は、`time.Duration` だけ時刻を進めます。移動後、アプリケーションの時刻は `TravelBack` を呼び出すまで止まったままになります。各メソッドはクライアントを返すので、その後にリクエストをチェーンできます。次のメソッドも呼び出せます。

<!--
- `TravelTo(t)` travels to a `time.Time`. For a month or a year, add it to the current time: `client.TravelTo(client.Now().AddDate(0, 1, 0))`.
- `Now()` returns the application's current time, for building times that your application compares with its own (for example, a post scheduled two hours from now: `client.Now().Add(2 * time.Hour)`).
- `Freeze()` stops time where it is.
- `FreezeSecond()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `TravelBack()` returns to the present.
-->
- `TravelTo(t)` は、`time.Time` に移動します。1か月や1年の場合は、現在の時刻に加算します：`client.TravelTo(client.Now().AddDate(0, 1, 0))`。
- `Now()` はアプリケーションの現在の時刻を返します。アプリケーションが自身の時刻と比較する時刻を作成するために使います（たとえば、今から2時間後に予定された投稿：`client.Now().Add(2 * time.Hour)`）。
- `Freeze()` は、その時点で時刻を停止します。
- `FreezeSecond()` は、現在の秒の開始時点で時刻を停止します。これにより、テストで比較する時刻が、データベースに秒単位で保存された時刻と完全に一致します。
- `TravelBack()` は、現在に戻ります。

<!-- Laravel reads the moved time wherever it checks a time, such as for sessions, cache values, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), delayed jobs, and model timestamps. Each test's application has its own clock, so tests running in parallel don't move each other's time. In your own code, read the time with [`date.Now(ctx)`](time.md#the-current-time) rather than `time.Now()`, so tests can move it. -->
Laravel は、セッション、キャッシュ値、[signed URLs](urls.md#signed-urls)、[rate limits](rate-limiting.md)、遅延ジョブ、モデルのタイムスタンプなど、時刻を確認するあらゆる箇所で移動後の時刻を読み取ります。各テストのアプリケーションは独自の時計を持つため、並列で実行されるテストが互いの時刻を動かすことはありません。自分のコードでは、テストで時刻を動かせるように、`time.Now()` ではなく [`date.Now(ctx)`](time.md#the-current-time) で時刻を読み取ってください。

<a name="calling-your-code-directly"></a>
<!-- ## Calling your code directly -->
## Calling your code directly

<!-- Some code is easier to test by calling it directly than through a request, such as a listener, a model's hook, or a function that ranks posts. Call it as you would any Go function, and where it takes a context, pass `client.Context()`. That context carries the client's application, so your code reaches the same configuration, services, and fakes as the client's requests do, and its queries run in the client's transaction. -->
リスナ、モデルのフック、投稿の順位付け関数などは、直接呼ぶ方がテストしやすい場合があります。通常のGo関数として呼び、コンテキストが必要なら `client.Context()` を渡します。クライアントのアプリケーションを持つため、リクエストと同じ設定、サービス、フェイクにアクセスし、クエリもそのトランザクションで実行します。

<!-- For example, say your application has a `digest` package with a function that returns a user's most-voted posts: -->
たとえば `digest` パッケージに、あるユーザーの最多得票の投稿を返す関数があるとします。

```go
package digest

import (
	"context"

	"go.laravel.com/model"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	return model.Query[models.Post]().WhereEq("user_id", user.ID).OrderByDesc("votes").Limit(5).Get(ctx)
}
```

<!-- This test creates two posts, then calls the function with the client's context: -->
次のテストは2件の投稿を作り、クライアントのコンテキストで関数を呼び出します。

```go
package feature_test

import (
	"testing"

	"app/database/factories"
	"app/digest"
	"app/models"
	"app/tests"
)

func TestPopularPostsStartWithTheMostVoted(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.Post.For(user), func(p *models.Post) { p.Votes = 10 })
	popular := client.Create(factories.Post.For(user), func(p *models.Post) { p.Votes = 150 })

	posts, err := digest.PopularPosts(client.Context(), user)
	if err != nil {
		t.Fatal(err)
	}

	if len(posts) != 2 || posts[0].ID != popular.ID {
		t.Errorf("got %v, want the post with 150 votes first", posts)
	}
}
```

<!-- For code that reads the logged-in user with `auth.User`, take the context from a client that acts as the user: `client.ActingAs(&user).Context()`. To run one attempt of a queued job as a worker would, through its middleware, use `client.Attempt`, which the queues guide's section on [testing a job](queues.md#testing-a-job) covers. -->
`auth.User` でログインユーザーを読むコードには、`client.ActingAs(&user).Context()` のように、そのユーザーとして動くクライアントのコンテキストを使います。キュージョブをミドルウェア経由でワーカーと同じく1回試行するには `client.Attempt` を使います。キューガイドの [testing a job](queues.md#testing-a-job) で説明しています。

<!--
> [!NOTE]
> Pass `client.Context()`, not `t.Context()` or `context.Background()`. Those don't carry an application, so Laravel's functions panic and tell you which context to pass.
-->
> [!NOTE]
> `t.Context()` や `context.Background()` ではなく、`client.Context()` を渡してください。それらはアプリケーションを保持していないため、Laravel の関数はパニックを起こし、どのコンテキストを渡すべきかを知らせます。

<a name="testing-console-commands"></a>
<!-- ## Testing console commands -->
## Testing console commands

<!-- To run a [console command](console.md) in a test, call the client's `Command` with the command line as you'd type it after `laravel`. The command runs in the client's application and transaction, and Laravel captures its output and exit status for you to check: -->
[console command](console.md) を実行するには、`laravel` の後に入力するコマンドラインをクライアントの `Command` へ渡します。同じアプリケーションとトランザクションで実行し、Laravelが出力と終了ステータスを取得して検査できるようにします。

```go
func TestStaleDraftsArePruned(t *testing.T) {
	client := tests.New(t)

	client.Command("posts:prune --days=30").
		AssertSuccessful().
		AssertErrorOutputContains("Deleted 2 drafts.")
}
```

<!-- Results from `Line` and `Table` go to standard output, so check them with `AssertOutputContains`. Messages from `Info`, `Success`, `Warn`, and `Error`, and the error that `Run` returns, go to standard error, so check them with `AssertErrorOutputContains`. You may also check that output is absent with `AssertOutputMissing`, `AssertErrorOutputMissing`, and `AssertNoOutput`. -->
`Line` と `Table` の結果は標準出力なので `AssertOutputContains` で確認します。`Info`、`Success`、`Warn`、`Error` のメッセージと `Run` のエラーは標準エラーなので `AssertErrorOutputContains` で確認します。`AssertOutputMissing`、`AssertErrorOutputMissing`、`AssertNoOutput` で出力がないことも確認できます。

<!-- To answer a command's prompts, pass a `laraveltest.Answer` for each one, in the order the command asks: -->
コマンドのプロンプトに応答するには、質問の順に `laraveltest.Answer` を渡します。

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- To learn more, check out the console guide's section on [testing commands](console.md#testing-commands). -->
詳細はコンソールガイドの [testing commands](console.md#testing-commands) を参照してください。
