<!-- # Testing -->
# Testing

<!--
- [Introduction](#introduction)
- [Writing tests](#writing-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
    - [Redirecting back](#redirecting-back)
- [Available assertions](#available-assertions)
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
- [Testing commands](#testing-commands)
- [Calling your code directly](#calling-your-code-directly)
- [Replacing dependencies](#replacing-dependencies)
    - [Laravel's fakes](#laravels-fakes)
- [Time travel](#time-travel)
- [Testing without the application](#testing-without-the-application)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing tests](#writing-tests)
    - [Running tests](#running-tests)
- [Configuring your tests](#configuring-your-tests)
- [Making requests](#making-requests)
    - [Customizing request headers](#customizing-request-headers)
    - [Sending input](#sending-input)
    - [Cookies and sessions](#cookies-and-sessions)
    - [Acting as a user](#acting-as-a-user)
    - [Following redirects](#following-redirects)
    - [Redirecting back](#redirecting-back)
- [Available assertions](#available-assertions)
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
- [Testing commands](#testing-commands)
- [Calling your code directly](#calling-your-code-directly)
- [Replacing dependencies](#replacing-dependencies)
    - [Laravel's fakes](#laravels-fakes)
- [Time travel](#time-travel)
- [Testing without the application](#testing-without-the-application)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every change you make to an application can break a page you didn't touch, and tests catch that before your visitors do. A Laravel test sends requests through your whole application without starting a server, then checks the responses. For example, a test that proves your welcome page works takes three lines: -->
アプリケーションに変更を加えると、手を加えていないページが動かなくなる可能性があります。テストは、訪問者が気づく前にそれを検出します。Laravelのテストは、サーバーを起動せずにアプリケーション全体を通してリクエストを送り、レスポンスを検証します。たとえば、ウェルカムページが動作することを確認するテストは、3行で書けます。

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

<!-- `tests.New` builds your application and returns a client for it. `Get` sends a `GET` request, and `AssertOK` checks for a `200` status code. The request goes through middleware, routing, and error handling, as a request from a browser does. When a handler starts [background work](context.md#background-work), the request returns once the work has finished, so the test may check what it did. Most of your tests should look like this one, because a test that sends a request checks your routes, middleware, and handlers together. -->
`tests.New`はアプリケーションを構築し、そのクライアントを返します。`Get`は`GET`リクエストを送り、`AssertOK`はステータスコードが`200`であることを検証します。リクエストは、ブラウザーからのリクエストと同じように、ミドルウェア、ルーティング、エラー処理を通過します。ハンドラーが[background work](context.md#background-work)を開始すると、その処理が完了してからリクエストが返るため、テストで処理結果を検証できます。リクエストを送るテストは、ルート、ミドルウェア、ハンドラーをまとめて検証するため、ほとんどのテストはこのような形にするべきです。

<a name="writing-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Laravel tests are ordinary Go tests, so you run them with the tools you already use. A test is a function whose name starts with `Test`, in a file whose name ends in `_test.go`. -->
Laravelのテストは通常のGoのテストなので、普段使っているツールで実行できます。テストは、名前が`_test.go`で終わるファイル内にある、名前が`Test`で始まる関数です。

<!-- Your application's tests live in the `tests/feature` directory, in the `feature_test` package. New applications start with one test file, `tests/feature/welcome_test.go`, which checks the welcome page. Add a file beside it for each part of your application, such as `posts_test.go` for your posts. Each test builds your application with `tests.New`, which `tests/tests.go` defines: -->
アプリケーションのテストは、`tests/feature`ディレクトリ内の`feature_test`パッケージに配置します。新しいアプリケーションには、ウェルカムページを検証するテストファイル`tests/feature/welcome_test.go`が1つ用意されています。投稿用の`posts_test.go`など、アプリケーションの各部分に対応するファイルを同じ場所に追加します。各テストは、`tests/tests.go`で定義されている`tests.New`を使ってアプリケーションを構築します。

```go
package tests

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
)

func New(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	with = append([]laraveltest.Option{laraveltest.RefreshDatabase}, with...)

	return laraveltest.New(t, bootstrap.Options(), with...)
}
```

<!-- `laraveltest.New` builds the application as `main.go` does, from [`bootstrap.Options`](structure.md#the-bootstrap-directory), including your [services](structure.md#the-services-directory). Each option in `with` changes the application for one test, such as [`laraveltest.FakeDisk`](filesystem.md#testing). Your application's `tests.New` adds [`RefreshDatabase`](#refreshing-the-database), so every test gets a database of its own. Keep what every test needs in `tests.New`, so each test only names what it changes. -->
`laraveltest.New`は、`main.go`と同じように、[`bootstrap.Options`](structure.md#the-bootstrap-directory)から[services](structure.md#the-services-directory)を含むアプリケーションを構築します。[`laraveltest.FakeDisk`](filesystem.md#testing)など、`with`の各オプションは、1つのテスト用にアプリケーションを変更します。アプリケーションの`tests.New`は[`RefreshDatabase`](#refreshing-the-database)を追加するため、各テストに専用のデータベースが用意されます。すべてのテストで必要なものは`tests.New`にまとめ、各テストでは変更するものだけを指定するようにします。

<!-- Tests of your jobs, listeners, and commands use `tests.New` too, so they belong in `tests/feature` as well. Only a test that doesn't need the application sits beside the code it tests, as [Testing without the application](#testing-without-the-application) shows. -->
ジョブ、リスナー、コマンドのテストも`tests.New`を使うため、`tests/feature`に配置します。[Testing without the application](#testing-without-the-application)で示すように、アプリケーションを必要としないテストだけを、テスト対象のコードと同じ場所に配置します。

<!-- Each call to `tests.New` builds a new application. Tests share no sessions, cookies, or configuration, so one test can't change what another sees, and tests may run in parallel with `t.Parallel()`. -->
`tests.New`を呼び出すたびに、新しいアプリケーションが構築されます。テスト間でセッション、Cookie、設定を共有しないため、あるテストが別のテストから見える状態を変更することはなく、`t.Parallel()`でテストを並列に実行できます。

<!-- When an assertion fails, it reports the failure on the test, with what it expected and the response it got, and the test carries on. Each assertion returns the response, so you may chain them: -->
アサーションが失敗すると、期待した内容と実際に受け取ったレスポンスとともに、そのテストの失敗として報告され、テストは続行されます。各アサーションはレスポンスを返すため、チェーンできます。

```go
client.Get("/").AssertOK().AssertSee("Laravel").AssertHeader("Content-Type", "text/html; charset=utf-8")
```

<!-- For a check that has no assertion, read the response's `Status`, `Header`, and `Body` fields and report with `t.Errorf`, as in any Go test. -->
対応するアサーションがない検証では、通常のGoのテストと同様に、レスポンスの`Status`、`Header`、`Body`フィールドを読み取り、`t.Errorf`で報告します。

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Go's test runner: -->
Goのテストランナーでテストを実行します。

```shell
go test ./...
```

<!-- To run one test, name its package and pass a pattern that matches the test's name: -->
1つのテストを実行するには、そのパッケージを指定し、テスト名に一致するパターンを渡します。

```shell
go test ./tests/feature -run TestTheWelcomePageRenders
```

<!-- The application under test logs to the test, so a failing test shows each request it sent and each error the application reported. Pass `-v` to see the log of passing tests too. -->
テスト対象のアプリケーションはテストにログを出力するため、失敗したテストには、送信した各リクエストとアプリケーションが報告した各エラーが表示されます。成功したテストのログも表示するには、`-v`を渡します。

<!-- Add `-race` on your CI server. It runs your tests with Go's race detector, which finds handlers that share data without a lock. -->
CIサーバーでは`-race`を追加します。これにより、ロックなしでデータを共有するハンドラーを検出するGoの競合検出器を使用してテストが実行されます。

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- A test shouldn't depend on the machine it runs on, so the application under test ignores your `.env` file and the process's environment. It uses the configuration that `laraveltest.Config()` returns: -->
テストは実行されるマシンに依存すべきではないため、テスト対象のアプリケーションは`.env`ファイルとプロセスの環境を無視します。`laraveltest.Config()`が返す設定を使用します。

<!--
- The [environment](configuration.md#determining-the-current-environment) is `testing`.
- [Debug mode](errors.md#debug-mode) is on, so an error response describes the error.
- The [encryption key](encryption.md#configuration) is a new random one.
- [Sessions](session.md#configuration) and [feature flag](feature-flags.md) values are kept in memory.
- [Passwords](hashing.md) are hashed with bcrypt's fewest rounds, so tests that log users in stay fast.
-->
- [environment](configuration.md#determining-the-current-environment)は`testing`です。
- [Debug mode](errors.md#debug-mode)が有効になっているため、エラーレスポンスにはエラーの説明が含まれます。
- [encryption key](encryption.md#configuration)は新しくランダムに生成されたものです。
- [Sessions](session.md#configuration)と[feature flag](feature-flags.md)の値はメモリに保持されます。
- [Passwords](hashing.md)はbcryptの最小ラウンド数でハッシュ化されるため、ユーザーをログインさせるテストも高速に実行できます。

<!-- To test with another setting, take that configuration, change it, and pass it in the options. This test checks a page with debug mode off, as production runs: -->
別の設定でテストするには、その設定を取得して変更し、オプションに渡します。このテストでは、本番環境と同じようにデバッグモードをオフにしてページを確認します:

```go
func TestErrorsHideTheirDetailsInProduction(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Debug = false

	client := laraveltest.New(t, options)

	client.Get("/reports/broken").AssertStatus(500).AssertDontSee("connection refused")
}
```

<!-- [Packages](packages.md) read their settings from an empty environment in tests. To give them values, pass `laraveltest.Env` to `tests.New`, as [Testing packages](packages.md#testing-packages) shows. -->
[Packages](packages.md)は、テストでは空の環境から設定を読み込みます。値を指定するには、[Testing packages](packages.md#testing-packages)で示すように、`laraveltest.Env`を`tests.New`に渡します。

<!-- Settings of [your own](configuration.md#your-own-settings) come from the same empty environment, so they get their fallbacks. [Replacing dependencies](#replacing-dependencies) shows how to give them values. -->
[your own](configuration.md#your-own-settings)の設定も同じ空の環境から読み込まれるため、フォールバック値が使われます。値を指定する方法は[Replacing dependencies](#replacing-dependencies)で説明しています。

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- The client has a method for each HTTP method. Each takes a path, which may include a query string, and returns the response: -->
クライアントには、各HTTPメソッドに対応するメソッドがあります。それぞれのメソッドは、クエリ文字列を含めることができるパスを受け取り、レスポンスを返します:

```go
client.Get("/users?page=2")
client.Post("/users", url.Values{"name": {"Taylor"}})
client.Put("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Patch("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Delete("/users/1")
```

<!-- `Head` sends a `HEAD` request. For anything else, such as an `OPTIONS` request or a body in another format, build an `*http.Request` with `httptest.NewRequest` and send it with `client.Do`. -->
`Head`は`HEAD`リクエストを送信します。`OPTIONS`リクエストや別の形式のボディなど、それ以外の場合は、`httptest.NewRequest`で`*http.Request`を作成し、`client.Do`で送信します。

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- `WithHeader` returns a client that sends a header with every request: -->
`WithHeader`は、すべてのリクエストでヘッダーを送信するクライアントを返します:

```go
client := tests.New(t).WithHeader("Authorization", "Bearer test-token")

client.GetJSON("/api/user").AssertOK()
```

<!-- The new client shares its cookies with the client it came from, so you may add a header for a single request without losing the session: -->
新しいクライアントは元のクライアントとCookieを共有するため、セッションを失うことなく、単一のリクエストにヘッダーを追加できます:

```go
client.WithHeader("X-Requested-With", "XMLHttpRequest").Get("/notifications").AssertOK()
```

<!-- The client sends `Sec-Fetch-Site: same-origin` with each request, as a browser does for your own pages, so its requests pass [CSRF protection](csrf.md#testing) without a token. -->
クライアントは、ブラウザーが自分のページに対して行うのと同じように、各リクエストで`Sec-Fetch-Site: same-origin`を送信するため、そのリクエストはトークンなしで[CSRF protection](csrf.md#testing)を通過します。

<!-- Requests come from the address `192.0.2.1`. To send them from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `WithIP`: -->
リクエストの送信元アドレスは `192.0.2.1` です。[trusted proxies](middleware.md#trusting-proxies) や [rate limits](rate-limiting.md#testing) のテストなどで、別の IP アドレスから送信するには、`WithIP` を使用します:

```go
client.WithIP("203.0.113.7").Get("/").AssertOK()
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- `Post`, `Put`, and `Patch` send a form, as a browser submits one. The form is a `url.Values`, the standard library's type for form fields: -->
`Post`、`Put`、`Patch` は、ブラウザーがフォームを送信するのと同じようにフォームを送信します。フォームには、フォームフィールドを扱う標準ライブラリの型である `url.Values` を使用します:

```go
func TestAUserCanBeCreated(t *testing.T) {
	client := tests.New(t)

	form := url.Values{
		"name":  {"Taylor"},
		"email": {"taylor@laravel.com"},
		"roles": {"admin", "editor"},
	}

	client.Post("/users", form).AssertRedirect("/users")
}
```

<!-- Pass `nil` to send no input. -->
入力を送信しない場合は、`nil` を渡します。

<!-- `PostJSON`, `PutJSON`, and `PatchJSON` send a value encoded as JSON, which [Testing JSON APIs](#testing-json-apis) covers. -->
`PostJSON`、`PutJSON`、`PatchJSON` は、JSON としてエンコードされた値を送信します。これについては [Testing JSON APIs](#testing-json-apis) で説明します。

<!-- `Upload` sends a multipart form in a `POST` request, with any fields and files you give it. A `webtest.File` names the form field, the file, and the file's content: -->
`Upload` は、指定されたフィールドとファイルを含むマルチパートフォームを `POST` リクエストで送信します。`webtest.File` では、フォームフィールド、ファイル、およびファイルの内容を指定します:

```go
import "github.com/laravel/go-framework/webtest"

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

<!-- To test a size limit or an image upload without a file of your own, use `webtest.FakeFile(field, name, kilobytes)`, a file of that size, or `webtest.FakeImage(field, name, width, height)`, a PNG of those dimensions: -->
独自のファイルを用意せずにサイズ制限や画像のアップロードをテストするには、指定したサイズのファイルである `webtest.FakeFile(field, name, kilobytes)`、または指定した寸法の PNG である `webtest.FakeImage(field, name, width, height)` を使用します:

```go
client.Upload("/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 640, 480)).
	AssertRedirect("/profile")

client.Upload("/documents", nil, webtest.FakeFile("document", "report.pdf", 6000)).
	AssertInvalid("document")
```

<!-- A fake file holds only zeros, so rules that check what a file contains, such as `rule.Image` and `rule.Mimes`, reject it. -->
フェイクファイルにはゼロのみが格納されているため、`rule.Image` や `rule.Mimes` など、ファイルの内容を検査するルールでは拒否されます。

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- The client keeps the cookies it receives and sends them with its later requests, as a browser does. One test can follow a visitor across several requests, with the session carried between them: -->
クライアントは、ブラウザーと同じように、受信した Cookie を保持し、後続のリクエストで送信します。1 つのテストで、リクエスト間でセッションを引き継ぎながら、複数のリクエストにわたって訪問者の操作を追うことができます:

```go
func TestTheCartRemembersItsItems(t *testing.T) {
	client := tests.New(t)

	client.Post("/cart", url.Values{"product": {"42"}}).AssertRedirect("/cart")

	client.Get("/cart").AssertOK().AssertSee("1 item")
}
```

<!-- Every test starts with no session. To test a page that needs something in the session, send the request that puts it there first, as the test above does, or start the session with [`WithSession`](session.md#testing). -->
各テストはセッションがない状態で始まります。セッション内に何らかのデータを必要とするページをテストするには、上のテストのように、まずそのデータをセッションに格納するリクエストを送信するか、[`WithSession`](session.md#testing)でセッションを開始します。

<!-- `AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, including the [flash data](session.md#flash-data) for the next request: -->
`AssertSessionHas`と`AssertSessionMissing`は、次のリクエスト用の[flash data](session.md#flash-data)を含め、リクエスト終了時のセッションの状態を確認します:

```go
client.Post("/cart", url.Values{"product": {"42"}}).
	AssertSessionHas("cart.items", []any{"42"}).
	AssertSessionHas("status", "Added to your cart.")
```

<!-- `WithCookie` returns a client that also sends a cookie of your choosing, and shares the session with the client it came from. Give it the plain value, even when the route [encrypts its cookies](cookies.md#cookies-and-encryption). `AssertCookie` checks a cookie's value as your application set it, before encryption: -->
`WithCookie`は、指定したCookieも送信し、元のクライアントとセッションを共有するクライアントを返します。ルートが[encrypts its cookies](cookies.md#cookies-and-encryption)場合でも、暗号化されていない値を渡してください。`AssertCookie`は、アプリケーションが設定したCookieの値を暗号化前の状態で確認します:

```go
client.WithCookie("theme", "dark").Get("/settings").AssertSee("Dark mode")

client.Post("/settings", url.Values{"theme": {"light"}}).AssertCookie("theme", "light")
```

<!-- A client acts as one browser. Every client you make from it with `WithHeader`, `From`, or `ActingAs` shares its cookies, and so shares its session. To follow a second visitor, or the same user on a second device, call `NewBrowser`. It returns a client of the same application, with the same database, clock, and fakes, but with a cookie jar of its own. For example, this test checks that changing a password logs the user out on their other devices: -->
1つのクライアントは1つのブラウザーとして動作します。そこから`WithHeader`、`From`、または`ActingAs`で作成したクライアントはすべてCookieを共有するため、セッションも共有します。別の訪問者、または別のデバイス上の同じユーザーの操作を追うには、`NewBrowser`を呼び出します。同じアプリケーションのクライアントが返され、データベース、クロック、フェイクは同じものを使用しますが、Cookie jarは独自のものを持ちます。たとえば、このテストでは、パスワードを変更するとユーザーがほかのデバイスでログアウトされることを確認します:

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

<!-- Calling `tests.New` a second time doesn't give you a second browser. It builds a separate application, with its own encryption key, database transaction, and clock. -->
`tests.New`をもう一度呼び出しても、2つ目のブラウザーは得られません。独自の暗号化キー、データベーストランザクション、クロックを持つ別のアプリケーションが構築されます。

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- Most pages of an application are for logged-in users, such as a dashboard. To send a request as a user, create one with a [factory](#refreshing-the-database) and pass it to `ActingAs`, which returns a client whose requests are that user's: -->
ダッシュボードなど、アプリケーションのほとんどのページはログイン済みユーザー向けです。ユーザーとしてリクエストを送信するには、[factory](#refreshing-the-database)でユーザーを作成し、`ActingAs`に渡します。これにより、そのユーザーとしてリクエストを送信するクライアントが返されます:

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

<!-- To check who is logged in after a request, such as after your login form, use `AssertAuthenticated`, `AssertAuthenticatedAs(&user)`, or `AssertGuest`. They read the session that the request left, so a request sent with `ActingAs` counts as a guest's unless your handler logs the user in: -->
ログインフォームの送信後など、リクエスト後に誰がログインしているかを確認するには、`AssertAuthenticated`、`AssertAuthenticatedAs(&user)`、または`AssertGuest`を使用します。これらはリクエスト終了時のセッションを読み取るため、`ActingAs`で送信されたリクエストは、ハンドラーがユーザーをログインさせない限り、ゲストのリクエストとして扱われます:

```go
client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
	AssertRedirect("/dashboard").
	AssertAuthenticatedAs(&user)

client.NewBrowser().Post("/login", url.Values{"email": {user.Email}, "password": {"wrong"}}).
	AssertGuest()
```

<!-- To learn more, check out the authentication guide's section on [testing](authentication.md#testing). -->
詳しくは、認証ガイドの[testing](authentication.md#testing)に関するセクションを参照してください。

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- A form usually answers with a redirect, and the visitor sees the page the redirect leads to. The client follows redirects as a browser does, so one request checks both steps. `AssertRedirect` checks where the request you sent redirected, and the assertions after it check the page the visitor lands on, including its [flash message](session.md#flash-data): -->
フォームは通常、リダイレクトで応答し、訪問者にはリダイレクト先のページが表示されます。クライアントはブラウザと同じようにリダイレクトをたどるため、1回のリクエストで両方のステップを確認できます。`AssertRedirect` は送信したリクエストのリダイレクト先を確認し、その後のアサーションは、[flash message](session.md#flash-data) を含め、訪問者が到達するページを確認します:

```go
client.Post("/login", url.Values{"email": {"taylor@laravel.com"}, "password": {"secret"}}).
	AssertRedirect("/dashboard").
	AssertOK().
	AssertSee("Welcome back, Taylor")
```

<!-- `AssertInvalid`, `AssertSessionHas`, and `AssertSessionMissing` read the session as the request you sent left it, before the client followed its redirect, so they still see the errors and data it flashed. The response's `Redirects` field holds each redirect the client followed, in order. -->
`AssertInvalid`、`AssertSessionHas`、`AssertSessionMissing` は、クライアントがリダイレクトをたどる前の、送信したリクエストの処理直後の状態でセッションを読み取るため、そのリクエストでフラッシュ保存されたエラーやデータを引き続き参照できます。レスポンスの `Redirects` フィールドには、クライアントがたどった各リダイレクトが順番に格納されます。

<!-- The client follows redirects to paths on your application, and returns a redirect to another site, such as a payment provider's checkout, as it is. To check a redirect's own status or headers, send the request with `WithoutRedirects`: -->
クライアントはアプリケーション内のパスへのリダイレクトをたどり、決済プロバイダーのチェックアウトなど、別のサイトへのリダイレクトはそのまま返します。リダイレクト自体のステータスやヘッダーを確認するには、`WithoutRedirects` を使ってリクエストを送信します:

```go
client.WithoutRedirects().Post("/posts", form).
	AssertFound().
	AssertHeader("Location", "/posts/1")
```

<!-- To check that a redirect goes to a named route, use `AssertRedirectToRoute` with the route's name and parameters, as [`urls.Route`](urls.md) takes them. `AssertRedirectToSignedRoute` also checks that the URL has a valid [signature](urls.md#signed-urls) that hasn't expired: -->
リダイレクト先が名前付きルートであることを確認するには、[`urls.Route`](urls.md) に渡すのと同じように、ルート名とパラメーターを `AssertRedirectToRoute` に渡します。`AssertRedirectToSignedRoute` は、URL に有効期限が切れていない有効な [signature](urls.md#signed-urls) が含まれていることも確認します:

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirectToRoute("posts.show", "post", 1)

client.Post("/invitations", form).AssertRedirectToSignedRoute("invitations.accept", "invitation", 7)
```

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation sends the browser back to the page it came from, with the errors and the input it sent. The test client doesn't know which page that was until you tell it, so send the request `From` the page, then check the redirect with `AssertRedirectBackWithErrors`: -->
バリデーションに失敗したフォームは、エラーと送信された入力内容を伴って、ブラウザを元のページに戻します。テストクライアントは、指定されるまで元のページがどこかを認識できないため、`From` でそのページを指定してリクエストを送信し、`AssertRedirectBackWithErrors` でリダイレクトを確認します:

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
`From` はリクエストの `Referer` ヘッダーを設定します。`AssertRedirectBack` はリダイレクトのみを確認し、`AssertRedirectBackWithoutErrors` はバリデーションに成功したことも確認します。`AssertSessionHasInput` は次のページのフォームに表示される [old input](validation.md#errors-and-old-input) を確認します。パスワードフィールドがフラッシュ保存されることはありません。

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!--
| Assertion | What it checks |
| --- | --- |
| `AssertStatus(status)` | The status code. |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()` | A `200`, `201`, or `202`. |
| `AssertNoContent()` | A `204` with an empty body. |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | Any `2xx`, `4xx`, or `5xx`. |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | A `400`, `401`, `402`, `403`, or `404`. |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | A `405`, `406`, `408`, `409`, or `410`. |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | A `415`, `422`, `424`, or `429`. |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | A `500` or `503`. |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | A `301`, `302`, `304`, `307`, or `308`, which you see only [without following redirects](#following-redirects). |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | That the request you sent redirected to the path or URL, or to a location that contains the text. |
| `AssertRedirectToRoute(name, params...)`, `AssertRedirectToSignedRoute(name, params...)` | A redirect to the named route, or to a valid [signed URL](urls.md#signed-urls) of it. |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | A redirect to the page the request came [from](#redirecting-back). |
| `AssertInvalid(fields...)` | Validation failed with an error for each field: a `422`, or a redirect that flashed the errors. |
| `AssertInvalidMessage(field, text)` | A validation error for the field whose message contains the text. |
| `AssertInvalidIn`, `AssertInvalidMessageIn`, `AssertValidIn` | The same checks, for a form that puts its errors in a [named bag](validation.md#pages-with-several-forms). |
| `AssertValid(fields...)` | Validation passed, or none of the fields has an error. |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | A header's value, or part of it. |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | That the response has the header, or doesn't. |
| `AssertDownload(name)` | That the response downloads a file with the name. |
| `AssertSee(text)`, `AssertDontSee(text)` | That the body contains the text, or doesn't, as written or as a template escapes it. |
| `AssertSeeInOrder(texts...)` | That the body contains the texts in order. |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | That the body contains the markup exactly as written, or doesn't. |
| `AssertRenders(name, data)` | That the body is the view with that data, rendered with the response's request, as [Testing views](views.md#testing-views) describes. |
| `AssertViewIs(name)`, `AssertViewHas(path, want)` | The [view](views.md#testing-views) the response rendered, and its data. |
| `AssertViewWhere(path, check)` | That a value of the view's data passes your check. |
| `AssertViewPresent(path)`, `AssertViewMissing(path)` | That the view's data has a value at the path, or has nothing there. |
| `AssertJSON(want)` and the other JSON assertions | The JSON body, as [Testing JSON APIs](#testing-json-apis) describes. |
| `AssertCookie(name, value)` | The value of a cookie that the response sets. |
| `AssertCookiePresent(name)` | That the response sets the cookie, with any value. |
| `AssertCookieExpired(name)` | That the response removes the cookie from the browser. |
| `AssertCookieMissing(name)` | That the response neither sets nor removes the cookie. |
| `AssertSessionHas(key, want)`, `AssertSessionMissing(key)` | The value at a key in the session, or that it has nothing there. |
| `AssertSessionPresent(key)`, `AssertSessionWhere(key, check)` | That the session has a value at the key, or one that passes your check. |
| `AssertSessionHasInput(key, want)`, `AssertSessionMissingInput(key)` | The [old input](#redirecting-back) flashed for the next page. |
| `AssertAuthenticated()`, `AssertAuthenticatedAs(&user)`, `AssertGuest()` | Who the session has [logged in](authentication.md#testing). |
| `AssertError(target)`, `AssertErrorWhere(check)` | The [error](#testing-errors) the response was rendered from. |
| `AssertReported(target)`, `AssertReportedWhere(check)`, `AssertNotReported(target)`, `AssertNothingReported()` | The errors the request reported. |
-->
| アサーション | 検証内容 |
| --- | --- |
| `AssertStatus(status)` | ステータスコード。 |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()` | `200`、`201`、または`202`。 |
| `AssertNoContent()` | ボディが空の `204`。 |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | `2xx`、`4xx`、または`5xx`のいずれか。 |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | `400`、`401`、`402`、`403`、または`404`。 |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | `405`、`406`、`408`、`409`、または`410`。 |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | `415`、`422`、`424`、または`429`。 |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | `500` または `503`。 |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | [without following redirects](#following-redirects)でのみ見られる`301`、`302`、`304`、`307`、または`308`。 |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | 送信したリクエストが、指定されたパスまたはURL、あるいは指定されたテキストを含む場所にリダイレクトされたこと。 |
| `AssertRedirectToRoute(name, params...)`, `AssertRedirectToSignedRoute(name, params...)` | 名前付きルート、またはその有効な[signed URL](urls.md#signed-urls)へのリダイレクト。 |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | リクエストの送信元ページへのリダイレクト[from](#redirecting-back)。 |
| `AssertInvalid(fields...)` | 各フィールドにエラーがあり、バリデーションが失敗したこと：`422`、またはエラーをフラッシュデータとして保存したリダイレクト。 |
| `AssertInvalidMessage(field, text)` | メッセージに指定のテキストが含まれる、そのフィールドのバリデーションエラー。 |
| `AssertInvalidIn`, `AssertInvalidMessageIn`, `AssertValidIn` | エラーを [named bag](validation.md#pages-with-several-forms) に格納するフォームに対する、同じチェック。 |
| `AssertValid(fields...)` | バリデーションに成功した、またはどのフィールドにもエラーがないこと。 |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | ヘッダーの値、またはその一部。 |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | レスポンスにそのヘッダーが含まれていること、または含まれていないこと。 |
| `AssertDownload(name)` | レスポンスが指定された名前のファイルをダウンロードすること。 |
| `AssertSee(text)`, `AssertDontSee(text)` | 本文に、指定されたとおりのテキスト、またはテンプレートでエスケープされたテキストが含まれているか、含まれていないか。 |
| `AssertSeeInOrder(texts...)` | 本文にテキストが順番どおりに含まれていること。 |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | 本文に記述どおりのマークアップが含まれていること、または含まれていないこと。 |
| `AssertRenders(name, data)` | ボディが、[Testing views](views.md#testing-views) の説明どおりに、指定されたデータを使い、レスポンスのリクエストでレンダリングされたビューであること。 |
| `AssertViewIs(name)`, `AssertViewHas(path, want)` | レスポンスがレンダリングした[view](views.md#testing-views)とそのデータ。 |
| `AssertViewWhere(path, check)` | ビューのデータの値が指定したチェックに合格すること。 |
| `AssertViewPresent(path)`, `AssertViewMissing(path)` | ビューのデータの指定されたパスに値があること、または何もないこと。 |
| `AssertJSON(want)` およびその他の JSON アサーション | [Testing JSON APIs](#testing-json-apis) で説明されている JSON ボディ。 |
| `AssertCookie(name, value)` | レスポンスが設定する Cookie の値。 |
| `AssertCookiePresent(name)` | レスポンスが任意の値で Cookie を設定すること。 |
| `AssertCookieExpired(name)` | レスポンスがブラウザから Cookie を削除すること。 |
| `AssertCookieMissing(name)` | レスポンスが Cookie を設定も削除もしないこと。 |
| `AssertSessionHas(key, want)`, `AssertSessionMissing(key)` | セッション内のキーにある値、またはそこに何もないこと。 |
| `AssertSessionPresent(key)`, `AssertSessionWhere(key, check)` | セッションの指定されたキーに値があること、またはその値が指定したチェックに合格すること。 |
| `AssertSessionHasInput(key, want)`, `AssertSessionMissingInput(key)` | 次のページ用にフラッシュされた[old input](#redirecting-back)。 |
| `AssertAuthenticated()`, `AssertAuthenticatedAs(&user)`, `AssertGuest()` | セッションが[logged in](authentication.md#testing)を持っているのは誰か。 |
| `AssertError(target)`, `AssertErrorWhere(check)` | レスポンスのレンダリング元となった[error](#testing-errors)。 |
| `AssertReported(target)`, `AssertReportedWhere(check)`, `AssertNotReported(target)`, `AssertNothingReported()` | リクエストが報告したエラー。 |

<!-- The assertions with a `check` take a function, and Laravel reads the value as that function's argument type, such as `func(items []int) bool`. -->
`check` を持つアサーションは関数を受け取り、Laravel は値をその関数の引数の型として読み取ります。例えば、`func(items []int) bool` のように指定します。

<!-- To check an Inertia page, a view's data, or a page's head metadata, use the assertions in [Testing Inertia pages](#testing-inertia-pages), [Testing views](#testing-views), and [Testing head metadata](#testing-head-metadata). -->
Inertia ページ、ビューのデータ、またはページの head メタデータを検証するには、[Testing Inertia pages](#testing-inertia-pages)、[Testing views](#testing-views)、[Testing head metadata](#testing-head-metadata) のアサーションを使用します。

<!-- The response also carries the request as your application saw it, in its `Request` field. Use it to check what no assertion covers, such as which route answered: -->
レスポンスの `Request` フィールドには、アプリケーションが受け取った状態のリクエストも格納されています。どのルートが応答したかなど、アサーションで対応していない内容を検証するには、このフィールドを使用します。

```go
res := client.Get("/users/7").AssertOK()

if name := res.Request.Route().Name; name != "users.show" {
	t.Errorf("the route was %q", name)
}
```

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `GetJSON` sends a `GET` request that asks for JSON back. `PostJSON`, `PutJSON`, and `PatchJSON` do the same and send a value of yours as the JSON body. The value may be anything that encodes to JSON, such as a struct or a map: -->
`GetJSON` は、JSON での応答を要求する `GET` リクエストを送信します。`PostJSON`、`PutJSON`、`PatchJSON` も同様に動作し、指定した値を JSON ボディとして送信します。値には、構造体やマップなど、JSON にエンコードできるものを指定できます。

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestAUserCanBeCreatedThroughTheAPI(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/users", map[string]any{"name": "Taylor", "email": "taylor@laravel.com"}).
		AssertCreated().
		AssertJSONPath("data.name", "Taylor")
}
```

<!-- `AssertJSON` checks that the body contains a value. The body may have keys the value doesn't mention, and a list may have more items after the ones you give, so a response that gains a field, such as a timestamp, still passes. The order of an object's keys doesn't matter: -->
`AssertJSON` は、ボディに値が含まれていることを検証します。ボディには指定した値にないキーが含まれていてもよく、リストには指定した項目の後にさらに項目があってもよいため、タイムスタンプなどのフィールドがレスポンスに追加されても検証は成功します。オブジェクトのキーの順序は問いません。

```go
client.GetJSON("/api/users").AssertOK().AssertJSON(map[string]any{
	"data": []any{map[string]any{"name": "Taylor"}, map[string]any{"name": "Abigail"}},
})
```

<!-- A failure names where the JSON first differs, such as `data.1.name`. To check the whole body, with no other keys or items, use `AssertExactJSON`. `AssertSimilarJSON` is the same, but accepts lists in any order. -->
検証が失敗すると、`data.1.name` のように、JSON で最初に相違が見つかった箇所が示されます。他のキーや項目がないことも含めてボディ全体を検証するには、`AssertExactJSON` を使用します。`AssertSimilarJSON` も同様ですが、リストの順序は問いません。

<!-- `AssertJSONPath` checks one value and ignores the rest of the body. The path's segments are object keys and list indexes, joined by dots, so `0.name` reads the first item's name from a body that is a list. `AssertJSONCount` counts the items of the list or object at a path, and the path `""` counts the body itself: -->
`AssertJSONPath` は 1 つの値を検証し、ボディの残りの部分は無視します。パスの各セグメントはオブジェクトのキーやリストのインデックスで、ドットで連結されます。そのため、`0.name` はリスト形式のボディから最初の項目の名前を読み取ります。`AssertJSONCount` は指定したパスにあるリストまたはオブジェクトの項目数を数え、パスに `""` を指定するとボディ自体の項目数を数えます。

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPath("data.0.name", "Taylor").
	AssertJSONCount("data", 2)
```

<!-- To check a value with your own code, use `AssertJSONPathWhere`, whose function's argument type is the type to read the value as. To check that a path has no value, use `AssertJSONMissingPath`: -->
独自のコードで値を検証するには、`AssertJSONPathWhere` を使用します。その関数の引数の型が、値を読み取る際の型になります。パスに値が存在しないことを検証するには、`AssertJSONMissingPath` を使用します。

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPathWhere("meta.total", func(total int) bool { return total >= 2 }).
	AssertJSONMissingPath("data.0.password")
```

<!-- A key with dots in it can't be part of a path, because the dots split it. The keys of a `422`'s `errors` object are like this, such as `items.0.quantity`. Check those with `AssertInvalidMessage`, described below. For other keys like these, read the object that holds them with `AssertJSONPathWhere`: -->
ドットを含むキーは、ドットで分割されるため、パスの一部にはできません。`422` の `errors` オブジェクトのキーはこの形式で、たとえば `items.0.quantity` があります。これらは、後述する `AssertInvalidMessage` で確認してください。同様の形式のほかのキーについては、それらを含むオブジェクトを `AssertJSONPathWhere` で読み取ってください:

```go
res.AssertJSONPathWhere("errors", func(errors map[string][]string) bool {
	return slices.Contains(errors["items.0.quantity"], "The items.0.quantity field must be at least 1.")
})
```

<!-- `AssertJSON` matches from the top of the body. To find a value anywhere in it, such as one user in a list, use `AssertJSONFragment`. `AssertJSONMissing` checks that the value appears nowhere: -->
`AssertJSON` はボディの最上位から照合します。リスト内のユーザーのように、ボディ内の任意の場所にある値を探すには、`AssertJSONFragment` を使用します。`AssertJSONMissing` は、その値がどこにも現れないことを確認します:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONFragment(map[string]any{"name": "Taylor", "role": "admin"}).
	AssertJSONMissing(map[string]any{"name": "Jess"})
```

<!-- To check the shape of a response without its values, use `AssertJSONStructure`. A list names keys, a map names keys with the structure of their values, and the key `*` gives the structure of every item in a list: -->
値を確認せずにレスポンスの構造を確認するには、`AssertJSONStructure` を使用します。リストではキーを指定し、マップではキーとその値の構造を指定します。また、キー `*` はリスト内のすべての要素の構造を指定します:

```go
client.GetJSON("/api/users").AssertOK().AssertJSONStructure(map[string]any{
	"data": map[string]any{"*": []any{"id", "name", map[string]any{"team": []any{"id", "name"}}}},
	"meta": []any{"total"},
})
```

<!-- `AssertExactJSONStructure` also fails when the body has a key the structure doesn't name. -->
`AssertExactJSONStructure` は、構造に指定されていないキーがボディに含まれている場合にも失敗します。

<!-- To work with the body as your own type, decode it with `JSON`, which fails the test when the body isn't valid JSON for that type. A field matches the key with exactly its name, so give each field a `json` tag: -->
ボディを独自の型として扱うには、`JSON` でデコードします。ボディがその型に対して有効な JSON でない場合、テストは失敗します。フィールドはその名前と完全に一致するキーに対応するため、各フィールドに `json` タグを付けてください:

```go
var body struct {
	Data []struct {
		Name string `json:"name"`
	} `json:"data"`
}
client.GetJSON("/api/users").AssertOK().JSON(&body)

if len(body.Data) != 2 {
	t.Errorf("got %d users, want 2", len(body.Data))
}
```

<!-- `AssertInvalid` checks that the application rejected the input and reported an error for each field you name. It reads the errors from a `422`'s JSON, or from the session when a form was sent back. `AssertInvalidMessage` checks that one of a field's messages contains some text, and `AssertValid` checks the opposite of `AssertInvalid`: -->
`AssertInvalid` は、アプリケーションが入力を拒否し、指定した各フィールドについてエラーを報告したことを確認します。エラーは `422` の JSON から読み取り、フォームが差し戻された場合はセッションから読み取ります。`AssertInvalidMessage` は、フィールドのメッセージのいずれかに特定のテキストが含まれることを確認し、`AssertValid` は `AssertInvalid` の反対を確認します:

```go
client.PostJSON("/api/users", map[string]any{"name": ""}).
	AssertInvalid("name", "email").
	AssertInvalidMessage("email", "The email field is required.")
```

<a name="fluent-json-assertions"></a>
<!-- ### Fluent JSON assertions -->
### Fluent JSON assertions

<!-- An API response often grows a field nobody meant to send, such as a password hash. `AssertJSONMatches` gives a function of yours the body as a `*webtest.JSON`, and fails unless the function checks every key, so a new key fails your test until you check it: -->
API レスポンスには、パスワードハッシュなど、誰も送信するつもりのなかったフィールドが追加されてしまうことがよくあります。`AssertJSONMatches` は、作成した関数にボディを `*webtest.JSON` として渡し、その関数がすべてのキーを確認しない限り失敗します。そのため、新しいキーが追加されると、そのキーを確認するまでテストは失敗します:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/webtest"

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

<!-- `Scope` checks the object or list at a path, with paths that start there, and the same rule applies inside it. Call `Etc` to allow the keys you don't check. For a list, `First` checks its first item and `Each` checks every item: -->
`Scope` は、指定したパスにあるオブジェクトまたはリストを、そこを起点とするパスで確認します。その内部でも同じルールが適用されます。確認しないキーを許可するには、`Etc` を呼び出します。リストの場合、`First` は最初の要素を確認し、`Each` はすべての要素を確認します:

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
| Method | What it checks |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | That a path has a value, that one of the paths does, or that it has none. |
| `Equals(path, want)` | The value at a path. |
| `Where(path, check)` | That the value at a path passes your check, read as the function's argument type. |
| `Contains(path, item)` | That a list or object has the item. |
| `Count(path, n)`, `CountBetween(path, least, most)` | How many items a list or object has. |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | The value at a path, a list's first item, or each item, with a function of its own. |
| `Etc()` | Nothing. It allows the keys the function doesn't check. |
-->
| メソッド | 検証内容 |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | パスに値があること、いずれかのパスに値があること、またはパスに値がないこと。 |
| `Equals(path, want)` | 指定したパスの値。 |
| `Where(path, check)` | パスにある値が関数の引数の型として読み取られ、指定したチェックに合格すること。 |
| `Contains(path, item)` | リストまたはオブジェクトにその項目が含まれていること。 |
| `Count(path, n)`, `CountBetween(path, least, most)` | リストまたはオブジェクトに含まれる項目の数。 |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | パスにある値、リストの最初の項目、または各項目を、それぞれ専用の関数で検証します。 |
| `Etc()` | 何もチェックしません。関数がチェックしないキーを許可します。 |

<!-- `AssertInertiaMatches` checks an [Inertia page's](inertia.md#testing-pages) props with the same methods. -->
`AssertInertiaMatches` は、同じメソッドで [Inertia page's](inertia.md#testing-pages) の props を検証します。

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `AssertInertia` with the page's component, then check its props by their dot paths with `AssertProp` and `AssertPropMissing`: -->
[Inertia](inertia.md) ページをテストするには、ページのコンポーネントを指定して `AssertInertia` を呼び出し、`AssertProp` と `AssertPropMissing` を使ってドット区切りのパスで props を検証します。

```go
client.Get(fmt.Sprintf("/users/%d", user.ID)).
	AssertOK().
	AssertInertia("Users/Show").
	AssertProp("user.name", "Taylor").
	AssertPropMissing("user.password")
```

<!-- For deferred props, flash data, partial reloads, and checking every prop with `AssertInertiaMatches`, check out the Inertia guide's section on [testing pages](inertia.md#testing-pages). -->
遅延 props、フラッシュデータ、部分リロード、および `AssertInertiaMatches` によるすべての props の検証については、Inertia ガイドの [testing pages](inertia.md#testing-pages) のセクションを参照してください。

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) keeps the view's name and the data your handler passed it, so you may check them without matching the HTML. `AssertViewIs` checks the name, and `AssertViewHas` checks a value at a dot path, such as `Posts.0.Title`: -->
[view](views.md) をレンダリングしたレスポンスは、ビューの名前とハンドラーがビューに渡したデータを保持するため、HTML と照合せずにそれらを検証できます。`AssertViewIs` は名前を検証し、`AssertViewHas` は `Posts.0.Title` などのドット区切りのパスにある値を検証します。

```go
client.Get("/posts").
	AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello")
```

<!-- To compare the whole page with a view rendered from the data you expect, use `AssertRenders`, which the views guide's section on [testing views](views.md#testing-views) describes. -->
ページ全体を、期待するデータからレンダリングしたビューと比較するには、`AssertRenders` を使用します。これについては、ビューガイドの [testing views](views.md#testing-views) のセクションで説明しています。

<a name="testing-head-metadata"></a>
<!-- ## Testing head metadata -->
## Testing head metadata

<!-- To check a page's [head metadata](head.md), such as its title and social tags, use `AssertTitle`, `AssertMeta`, and `AssertMetaMissing`. They read the `<head>` of an HTML page or the `head` prop of an Inertia page, so one test works for both: -->
タイトルやソーシャルタグなど、ページの [head metadata](head.md) を検証するには、`AssertTitle`、`AssertMeta`、`AssertMetaMissing` を使用します。これらは HTML ページの `<head>` または Inertia ページの `head` prop を読み取るため、1 つのテストで両方に対応できます。

```go
client.Get("/posts/1").
	AssertOK().
	AssertTitle("Hello World · Laravel").
	AssertMeta("og:title", "Hello World · Laravel").
	AssertMetaMissing("robots")
```

<!-- To learn about checking links, such as a canonical URL, check out the head guide's section on [testing the head](head.md#testing-the-head). -->
正規 URL などのリンクの検証については、head ガイドの [testing the head](head.md#testing-the-head) のセクションを参照してください。

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- To test an error page, assert on the error response's status and body, as you would for any other response: -->
エラーページをテストするには、ほかのレスポンスと同様に、エラーレスポンスのステータスと本文に対してアサーションを行います。

```go
client.Get("/users/999").AssertNotFound()

client.GetJSON("/api/users/999").AssertNotFound().AssertJSONPath("message", "Not Found")
```

<!-- Because the application under test runs in debug mode and logs to the test, a `500` you didn't expect explains itself. The failing test's output includes the error that the application reported. -->
テスト対象のアプリケーションはデバッグモードで実行され、ログをテストに出力するため、予期しない `500` が発生しても、その原因がわかります。失敗したテストの出力には、アプリケーションが報告したエラーが含まれます。

<!-- To check which error a response came from, use `AssertError`, which matches it as `errors.Is` does. `AssertReported` and `AssertNothingReported` check the errors the request reported. The client has both too, for every error the application reported during the test, including those that `laravel.Report` reported from a job or a command. The [error handling guide](errors.md#testing-errors) shows them, and how to test an error handler of your own. -->
レスポンスがどのエラーに起因するかを確認するには、`AssertError` を使用します。これは `errors.Is` と同じ方法でエラーを照合します。`AssertReported` と `AssertNothingReported` は、リクエストが報告したエラーを確認します。クライアントにもこの両方があり、ジョブやコマンドから `laravel.Report` が報告したエラーを含め、テスト中にアプリケーションが報告したすべてのエラーを対象にできます。[error handling guide](errors.md#testing-errors) では、これらの使い方と、独自のエラーハンドラーをテストする方法を説明しています。

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or publishes a post needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database that your migrations built, and rolls back what the test wrote. -->
ユーザー登録や投稿の公開を行うテストには、必要なテーブルがあり、それ以前のテストの行が残っていないデータベースが必要です。Laravel は各テストに、マイグレーションで構築したデータベースを用意し、テストが書き込んだ内容をロールバックします。

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- Your application's `tests.New` passes `laraveltest.RefreshDatabase` to `laraveltest.New`, so every test that it builds has a database: -->
アプリケーションの `tests.New` は `laraveltest.RefreshDatabase` を `laraveltest.New` に渡すため、これによって構築されるすべてのテストにデータベースが用意されます:

```go
package feature_test

import (
	"net/url"
	"testing"

	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestPublishingAPostSavesIt(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirect("/posts")

	client.AssertDatabaseHas("posts", db.Values{"title": "Hello"})
}
```

<!-- Tests don't run against the database that `DATABASE_URL` names, because they would change your development data. Instead, they use a numbered test database beside it, whose name adds `_test` and a number. For example, when `DATABASE_URL` is `postgres://postgres@127.0.0.1/laravel`, tests use `laravel_test_1`. `RefreshDatabase` reads `DATABASE_URL` from your `.env` file or the process's environment, even though the rest of the test's configuration ignores them, and creates the copies when they're missing. -->
テストは、`DATABASE_URL` で指定されたデータベースに対しては実行されません。開発用のデータを変更してしまうためです。代わりに、そのデータベースと並んで存在する、名前に `_test` と番号を付けたテスト用データベースを使用します。たとえば、`DATABASE_URL` が `postgres://postgres@127.0.0.1/laravel` の場合、テストは `laravel_test_1` を使用します。テストのその他の設定では `.env` ファイルやプロセスの環境を無視しますが、`RefreshDatabase` はそこから `DATABASE_URL` を読み取り、コピーが存在しなければ作成します。

<!-- On SQLite, each client gets a new database in memory, and your migrations run for each client. -->
SQLite では、各クライアントに新しいインメモリデータベースが用意され、クライアントごとにマイグレーションが実行されます。

<!-- If your application has no database, remove `laraveltest.RefreshDatabase` from `tests/tests.go`. Without it, your tests don't need a database server running. -->
アプリケーションにデータベースがない場合は、`tests/tests.go` から `laraveltest.RefreshDatabase` を削除してください。これがなければ、テストのためにデータベースサーバーを起動しておく必要はありません。

<!-- To use another database, such as on your CI server, set its URL in the test's configuration, and `RefreshDatabase` uses that URL as it is, running only the migrations it hasn't run: -->
CI サーバー上のデータベースなど、別のデータベースを使用するには、テストの設定にその URL を設定します。`RefreshDatabase` はその URL をそのまま使用し、まだ実行していないマイグレーションのみを実行します:

```go
options := bootstrap.Options()
options.Config = laraveltest.Config()
options.Config.Database.URL = "postgres://postgres@127.0.0.1/blog_ci"

client := laraveltest.New(t, options, laraveltest.RefreshDatabase)
```

<!-- `go test ./...` runs the tests of several packages at once, so each package claims a copy of its own: `laravel_test_1`, `laravel_test_2`, and so on. The copies stay between runs, so your tests don't wait for the migrations every time. Laravel rebuilds a package's copy from all of your [migrations](migrations.md) when your application's code or the package's tests have changed, so a migration you edit applies on the next run. -->
`go test ./...` は複数のパッケージのテストを同時に実行するため、各パッケージは専用のコピーを確保します。`laravel_test_1`、`laravel_test_2` のようになります。コピーは実行の合間も保持されるため、テストのたびにマイグレーションを待つ必要はありません。アプリケーションのコードまたはパッケージのテストが変更されると、Laravel はすべての [migrations](migrations.md) からそのパッケージのコピーを再構築するため、編集したマイグレーションは次回の実行時に適用されます。

<!-- Each client runs in a transaction that's never committed, so its changes disappear when the test ends. The client's requests, its factories, and the code you call with [`client.Context()`](#calling-your-code-directly) all read and write through that transaction, so [the queries](database.md#running-queries) in your handlers see the rows the test created. Keep two differences in mind: -->
各クライアントは、コミットされることのないトランザクション内で動作するため、その変更はテストの終了時に消えます。クライアントのリクエスト、ファクトリ、[`client.Context()`](#calling-your-code-directly) を使って呼び出すコードは、すべてそのトランザクションを通じて読み書きするため、ハンドラ内の [the queries](database.md#running-queries) はテストが作成した行を参照できます。次の2つの違いに注意してください。

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
-->
- 自動インクリメントの ID は、ロールバックしてもリセットされないため、次のテストでも続きから採番されます。`1` のような固定値ではなく、アプリケーションが返す ID をアサートしてください。
- テーブルはテスト内ではなく、マイグレーション内で作成してください。MySQL では、`CREATE TABLE` のような文はトランザクションをコミットします。

<!-- Your application's own transactions run as savepoints of the test's transaction. Work that waits for a commit, such as [`db.AfterCommit`](database.md#after-commit-work) and the listeners of events dispatched in a transaction, runs once your transaction's savepoint is released, as it would after a real commit. -->
アプリケーション自体のトランザクションは、テストのトランザクション内のセーブポイントとして実行されます。[`db.AfterCommit`](database.md#after-commit-work) やトランザクション内でディスパッチされたイベントのリスナーなど、コミットを待つ処理は、トランザクションのセーブポイントが解放されると、実際のコミット後と同じように実行されます。

<!-- To give a test the rows it needs, create them with a [model factory](factories.md). The client's `Create` inserts the model through the client's transaction and fails the test when the insert fails: -->
テストに必要な行を用意するには、[model factory](factories.md) を使って作成します。クライアントの `Create` は、クライアントのトランザクションを通じてモデルを挿入し、挿入に失敗するとテストを失敗させます。

```go
package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestThePostPageShowsThePost(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	post := client.Create(factories.Post.For("user", user), func(p *models.Post) { p.Title = "Hello" })

	client.Get(fmt.Sprintf("/posts/%d", post.ID)).AssertOK().AssertSee("Hello")
}
```

<!-- New applications include a factory for `User`. [Model factories](factories.md) shows how to write one for `Post`. To check that a model's row exists or is gone, use `AssertModelExists` and `AssertModelMissing`, which the [assertions below](#database-assertions) list. To write rows another way, such as with the [query builder](queries.md), pass it [`client.Context()`](#calling-your-code-directly). -->
新しいアプリケーションには、`User` 用のファクトリが含まれています。[Model factories](factories.md) では、`Post` 用のファクトリの書き方を説明しています。モデルの行が存在するか、削除されているかを確認するには、[assertions below](#database-assertions) に記載されている `AssertModelExists` と `AssertModelMissing` を使います。[query builder](queries.md) を使うなど、別の方法で行を書き込むには、それに [`client.Context()`](#calling-your-code-directly) を渡してください。

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- To give a test the rows that one of your [seeders](seeding.md) writes, call the client's `Seed` with the seeder's name. It runs in the client's transaction, so its rows disappear when the test ends, and with no names, it runs every seeder, as `db:seed` does: -->
[seeders](seeding.md) のいずれかが書き込む行をテストに用意するには、シーダー名を指定してクライアントの `Seed` を呼び出します。シーダーはクライアントのトランザクション内で実行されるため、その行はテストの終了時に消えます。名前を指定しない場合は、`db:seed` と同様にすべてのシーダーが実行されます。

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheArchiveListsEveryPost(t *testing.T) {
	client := tests.New(t)

	client.Seed("posts").Get("/archive").AssertOK().AssertSee("Archive")
}
```

<!-- When most of your tests need the same rows, such as your roles, seed each copy of the test database once instead. Add `laraveltest.SeedOnce` beside `RefreshDatabase` in `tests/tests.go`: -->
ほとんどのテストでロールなどの同じ行が必要な場合は、代わりにテストデータベースの各コピーに一度だけシードを実行します。`tests/tests.go` 内で、`RefreshDatabase` と並べて `laraveltest.SeedOnce` を追加してください。

```go
// tests/tests.go
package tests

import (
	"testing"

	"github.com/laravel/go-framework/laraveltest"

	"app/bootstrap"
)

func New(t testing.TB, with ...laraveltest.Option) *laraveltest.Client {
	with = append([]laraveltest.Option{laraveltest.RefreshDatabase, laraveltest.SeedOnce("roles")}, with...)

	return laraveltest.New(t, bootstrap.Options(), with...)
}
```

<!-- The seeders run right after the migrations rebuild a copy, and their rows are committed. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeders run again when your code or tests change. They run without the test's fakes. -->
シーダーは、マイグレーションによってコピーが再構築された直後に実行され、挿入した行はコミットされます。各テストは自身の変更だけをロールバックするため、行を数えたり一覧表示したりするテストも含め、すべてのテストはシード済みの行がある状態で開始されます。マイグレーションと同様に、コードやテストが変更されるとシーダーが再実行されます。シーダーはテストのフェイクを使用せずに実行されます。

<!-- A package's tests share one copy, so every test of a package needs the same `SeedOnce`, which is why `tests.New` is the place for it. A test that passes other seeders fails and says which seeders the copy has. -->
パッケージ内のテストは1つのコピーを共有するため、パッケージ内のすべてのテストに同じ`SeedOnce`が必要です。そのため、`tests.New`がその指定場所になります。別のシーダーを渡したテストは失敗し、そのコピーにどのシーダーが適用されているかを示します。

<!-- `Seed` and `SeedOnce` need `RefreshDatabase`, so a test can't write seed data to your development database. -->
`Seed`と`SeedOnce`には`RefreshDatabase`が必要なため、テストが開発用データベースにシードデータを書き込むことはできません。

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `AssertDatabaseHas` and the other database assertions on the client. Each one reads the table through the client's transaction: -->
アプリケーションが書き込んだ内容を確認するには、クライアントの`AssertDatabaseHas`やその他のデータベースアサーションを使用します。各アサーションは、クライアントのトランザクションを通じてテーブルを読み取ります:

```go
client.Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

client.AssertDatabaseMissing("posts", db.Values{"id": post.ID})
client.AssertDatabaseHas("posts", db.Values{"title": "Draft", "published_at": nil})
client.AssertDatabaseCount("posts", 1)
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
| `AssertDatabaseHas(table, values)` | 指定されたすべてのカラムの値を持つ行が存在すること |
| `AssertDatabaseMissing(table, values)` | 指定されたすべてのカラム値を持つ行が存在しないこと |
| `AssertDatabaseCount(table, count)` | テーブルにちょうど `count` 行あること |
| `AssertDatabaseEmpty(table)` | テーブルに行が存在しないこと |
| `AssertModelExists(&model)` | モデルの行がその ID で検索され、存在すること |
| `AssertModelMissing(&model)` | モデルの行が存在しないこと |

<!-- A nil value matches NULL. When `AssertDatabaseHas` fails, it shows the table's first rows, so you can see what the application wrote instead. -->
nil 値は NULL に一致します。`AssertDatabaseHas` が失敗すると、テーブルの先頭の数行が表示されるため、アプリケーションが代わりに何を書き込んだかを確認できます。

<!-- The assertions read your default database. If your application writes to a [named connection](database.md#using-more-than-one-database), such as audit rows in a `reporting` database, call `OnConnection` with the connection's name first: -->
アサーションはデフォルトのデータベースを読み取ります。アプリケーションが [named connection](database.md#using-more-than-one-database) に書き込む場合、たとえば `reporting` データベースに監査行を書き込む場合は、まず接続名を指定して `OnConnection` を呼び出してください:

```go
client.OnConnection("reporting").AssertDatabaseHas("audits", db.Values{"action": "login"})
```

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- `Command` runs a [console command](console.md) in the client's application, in the client's transaction, and captures what it printed and its exit status: -->
`Command` は、クライアントのアプリケーション内で、クライアントのトランザクション内で [console command](console.md) を実行し、その出力と終了ステータスを取得します:

```go
client := tests.New(t)

client.Command("posts:prune --days=30").AssertSuccessful().AssertOutputContains("Deleted")
```

<!-- To answer a command's prompts, pass a `laraveltest.Answer` for each one. [Testing commands](console.md#testing-commands) shows the rest. -->
コマンドのプロンプトに回答するには、それぞれに `laraveltest.Answer` を渡してください。その他の詳細は [Testing commands](console.md#testing-commands) に示されています。

<a name="calling-your-code-directly"></a>
<!-- ## Calling your code directly -->
## Calling your code directly

<!-- Not everything worth testing sits behind a route. A listener, a model's hook, or a function that ranks posts may deserve a test of its own. Call it as you would any Go function, and where it takes a context, pass `client.Context()`. That context carries the client's application, so your code reaches the same configuration, services, and fakes as the client's requests do, and with `RefreshDatabase`, its queries run in the client's transaction. -->
テストする価値のあるものすべてがルートの背後にあるわけではありません。リスナー、モデルのフック、投稿を順位付けする関数などは、それ自体をテストする価値があるかもしれません。通常の Go 関数と同じように呼び出し、コンテキストを受け取る場合は `client.Context()` を渡してください。このコンテキストはクライアントのアプリケーションを保持するため、コードはクライアントのリクエストと同じ設定、サービス、フェイクにアクセスでき、`RefreshDatabase` を使用すると、そのクエリはクライアントのトランザクション内で実行されます。

<!-- Say your application has a `digest` package with a function that returns a user's most-voted posts: -->
アプリケーションに、ユーザーの投稿のうち得票数が最も多いものを返す関数を持つ `digest` パッケージがあるとします:

```go
package digest

import (
	"context"

	"github.com/laravel/go-framework/model"

	"app/models"
)

func PopularPosts(ctx context.Context, user models.User) ([]models.Post, error) {
	return model.Query[models.Post]().Where("user_id", "=", user.ID).OrderByDesc("votes").Limit(5).Get(ctx)
}
```

<!-- This test creates two posts, then calls the function with the client's context: -->
このテストでは 2 件の投稿を作成してから、クライアントのコンテキストを渡して関数を呼び出します:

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
	client.Create(factories.Post.For("user", user), func(p *models.Post) { p.Votes = 10 })
	popular := client.Create(factories.Post.For("user", user), func(p *models.Post) { p.Votes = 150 })

	posts, err := digest.PopularPosts(client.Context(), user)
	if err != nil {
		t.Fatal(err)
	}

	if len(posts) != 2 || posts[0].ID != popular.ID {
		t.Errorf("got %v, want the post with 150 votes first", posts)
	}
}
```

<!-- Pass `client.Context()`, not `t.Context()` or `context.Background()`. Those don't carry an application, so Laravel's functions panic and tell you which context to pass. The client's context ends when the test does. -->
`t.Context()` や `context.Background()` ではなく、`client.Context()` を渡してください。それらはアプリケーションを保持しないため、Laravel の関数はパニックを起こし、どのコンテキストを渡すべきかを知らせます。クライアントのコンテキストは、テストが終了すると終了します。

<!-- The same context writes rows that no factory makes, such as with the [query builder](queries.md): -->
同じコンテキストを使って、[query builder](queries.md)などで、どのファクトリでも作成されない行を書き込めます。

```go
err := db.Table("tags").Insert(client.Context(), db.Values{"name": "laravel"})
```

<!-- For code that reads the logged-in user with `auth.User`, take the context from a client that [acts as the user](authentication.md#testing): `client.ActingAs(&user).Context()`. To run one attempt of a queued job as a worker would, through its middleware, use `client.Attempt`, which [the queues guide](queues.md#testing) covers. -->
`auth.User`でログイン中のユーザーを読み取るコードでは、[acts as the user](authentication.md#testing)クライアントからコンテキストを取得します：`client.ActingAs(&user).Context()`。ワーカーと同じようにミドルウェアを通してキュー内のジョブを1回実行するには、[the queues guide](queues.md#testing)で説明している`client.Attempt`を使います。

<a name="replacing-dependencies"></a>
<!-- ## Replacing dependencies -->
## Replacing dependencies

<!-- Your handlers and jobs get what they depend on, such as a payment provider's client, from your [services](structure.md#the-services-directory). `services.New` builds the services, and `services.From(ctx)` returns them from the application in the context. A test's application builds the same services, from the test's environment. That environment is empty, so each setting that `services.New` reads gets its fallback. Each test builds its own application, so a test changes only what it needs, and has nothing to swap back afterwards. -->
ハンドラやジョブは、決済プロバイダのクライアントなどの依存先を[services](structure.md#the-services-directory)から取得します。`services.New`がサービスを構築し、`services.From(ctx)`がコンテキスト内のアプリケーションからそれらを返します。テストのアプリケーションも、テスト環境から同じサービスを構築します。その環境は空なので、`services.New`が読み取る各設定にはフォールバック値が使われます。各テストは独自のアプリケーションを構築するため、必要なものだけを変更でき、後で元に戻すものはありません。

<!-- To give a service other settings, pass them with `laraveltest.Env`, and `services.New` reads them as it reads `.env`: -->
サービスに別の設定を与えるには、`laraveltest.Env`で設定を渡します。`services.New`は`.env`を読み取るのと同じように、その設定を読み取ります。

```go
client := tests.New(t, laraveltest.Env(map[string]string{"BILLING_CURRENCY": "eur"}))
```

<!-- When a service sends its requests with a client that a function of Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients) package started, fake them with `httpclienttest`, as [Laravel's fakes](#laravels-fakes) shows. To replace a service outright, set its field on the services that `services.From(client.Context())` returns. The test's application reads its services from there on every request, so the next request uses the replacement. For a client that makes its own requests, such as a provider's SDK, replace it with one that talks to a server of your own. -->
サービスが、Laravelの[HTTP client](http-client.md#base-urls-and-reusable-clients)パッケージの関数で開始したクライアントを使ってリクエストを送信する場合は、[Laravel's fakes](#laravels-fakes)に示すように`httpclienttest`でリクエストをフェイクにします。サービスを丸ごと置き換えるには、`services.From(client.Context())`が返すサービス群の該当フィールドを設定します。テストのアプリケーションはリクエストごとにそこからサービスを読み取るため、次のリクエストでは置き換えたものが使われます。プロバイダのSDKのように独自にリクエストを送信するクライアントは、自分で用意したサーバーと通信するものに置き換えます。

<!-- Say your `billing.Client` calls a provider over HTTP, at the address in its `BaseURL` field. This test starts a fake provider with the standard library's `httptest` package and points the client at it: -->
`billing.Client`が、`BaseURL`フィールドのアドレスにあるプロバイダをHTTP経由で呼び出すとします。このテストでは、標準ライブラリの`httptest`パッケージで偽のプロバイダを起動し、クライアントの接続先をそこに向けます。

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

<!-- The other services stay as `services.New` built them. Replace a service before the first request that uses it, and don't change it while a request is running. When a handler depends on an interface, set its field to a small type of your own that implements it. Whether you replace a client or an interface, the test builds the whole application, and only the edge of it that leaves your process is fake. -->
ほかのサービスは、`services.New`が構築したままです。サービスは、それを使う最初のリクエストの前に置き換え、リクエストの実行中には変更しないでください。ハンドラがインターフェースに依存している場合は、そのフィールドに、そのインターフェースを実装する自作の小さな型を設定します。クライアントとインターフェースのどちらを置き換える場合でも、テストはアプリケーション全体を構築し、プロセスの外に出る境界部分だけがフェイクになります。

<a name="laravels-fakes"></a>
<!-- ### Laravel's fakes -->
### Laravel's fakes

<!-- Laravel has a fake for each service that reaches outside your process, so a test can check what a request sent without sending it. Build the client first, then pass it to each fake's `New`, which installs the fake in that client's application and returns it. Once the request has run, assert with the fake's own methods: -->
Laravelには、プロセスの外部にアクセスする各サービスのフェイクが用意されているため、テストでは実際に送信せずにリクエストが何を送信したかを確認できます。まずクライアントを構築してから、各フェイクの`New`に渡します。これにより、そのクライアントのアプリケーションにフェイクが組み込まれ、そのフェイクが返されます。リクエストを実行したら、フェイク自体のメソッドでアサーションを行います。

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

<!--
| Fake | Records, in place of doing it | Guide |
| --- | --- | --- |
| `mailtest.New(client)` | Each email | [Mail](mail.md#testing) |
| `notificationtest.New(client)` | Each notification | [Notifications](notifications.md#testing) |
| `smstest.New(client)` | Each text message | [SMS](sms.md#testing) |
| `slacktest.New(client)` | Each Slack message, and each response of a Slack action | [Slack](slack.md#testing) |
| `eventtest.New(client)` | Each event, in place of running its listeners | [Events](events.md#testing-events) |
| `queuetest.New(client)` | Each dispatched job | [Queues](queues.md#faking-the-queue) |
| `broadcasttest.New(client)` | Each broadcast | [Broadcasting](broadcasting.md#testing) |
| `httpclienttest.New(client)` | Each outgoing HTTP request, which it answers with a fake response | [HTTP client](http-client.md#testing) |
| `processtest.New(client)` | Each process the application runs, which it answers with a fake result | [Processes](processes.md#testing) |
-->
| フェイク | 実行する代わりに記録するもの | ガイド |
| --- | --- | --- |
| `mailtest.New(client)` | 各メール | [Mail](mail.md#testing) |
| `notificationtest.New(client)` | 各通知 | [Notifications](notifications.md#testing) |
| `smstest.New(client)` | 各テキストメッセージ | [SMS](sms.md#testing) |
| `slacktest.New(client)` | 各 Slack メッセージと、Slack アクションの各レスポンス | [Slack](slack.md#testing) |
| `eventtest.New(client)` | リスナーを実行する代わりに、各イベントを記録 | [Events](events.md#testing-events) |
| `queuetest.New(client)` | ディスパッチされた各ジョブ | [Queues](queues.md#faking-the-queue) |
| `broadcasttest.New(client)` | 各ブロードキャスト | [Broadcasting](broadcasting.md#testing) |
| `httpclienttest.New(client)` | 各送信 HTTP リクエストを記録し、フェイクのレスポンスを返す | [HTTP client](http-client.md#testing) |
| `processtest.New(client)` | アプリケーションが実行する各プロセス。フェイクの結果を返します | [Processes](processes.md#testing) |

<!-- An application holds one fake of each kind. A second call to the same package's `New` for one client fails the test, because the first fake would stop recording without telling you. Keep the fake the first call returned, and give an `httpclienttest` fake a pattern for each API it answers. -->
アプリケーションは、種類ごとに1つのフェイクを保持します。1つのクライアントに対して同じパッケージの `New` を2回呼び出すと、テストは失敗します。最初のフェイクが通知なしに記録を停止してしまうためです。最初の呼び出しが返したフェイクを保持し、`httpclienttest` のフェイクには、応答するAPIごとにパターンを指定してください。

<!-- Two more options fake what a request reads rather than what it sends. `laraveltest.FakeDisk` replaces [storage disks](filesystem.md#testing) with temporary directories, and `laraveltest.FakeFeature` pins a [feature flag](feature-flags.md#testing) to a value. `laraveltest.Queue("database")` sends jobs to a real queue in place of running them when they're dispatched, for [testing the worker](queues.md#testing-the-worker). -->
ほかにも、リクエストが送信するものではなく、読み取るものをフェイクに置き換えるオプションが2つあります。`laraveltest.FakeDisk` は [storage disks](filesystem.md#testing) を一時ディレクトリに置き換え、`laraveltest.FakeFeature` は [feature flag](feature-flags.md#testing) を特定の値に固定します。`laraveltest.Queue("database")` は、[testing the worker](queues.md#testing-the-worker) のために、ジョブをディスパッチ時に実行する代わりに実際のキューに送信します。

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. Say your invitation links work for a day: -->
招待の有効期限切れなど、後で起こることをテストするには、待つ代わりにアプリケーションの時刻を進めます。招待リンクが1日間有効だとします。

```go
package feature_test

import (
	"testing"
	"time"

	"app/tests"
)

func TestInvitationsExpireAfterADay(t *testing.T) {
	client := tests.New(t)

	var invitation struct {
		Link string `json:"link"`
	}
	client.PostJSON("/invitations", nil).AssertCreated().JSON(&invitation)

	client.Travel(25 * time.Hour)

	client.Get(invitation.Link).AssertForbidden()
}
```

<!-- `Travel` moves the time forward by a `time.Duration`. After it travels, the application's time stands still until you call `TravelBack`. Each method returns the client, so you may chain a request after it. You may also call these methods: -->
`Travel` は、`time.Duration` の分だけ時刻を進めます。移動後、アプリケーションの時刻は `TravelBack` を呼び出すまで停止したままになります。各メソッドはクライアントを返すため、その後にリクエストをチェーンできます。次のメソッドも呼び出せます。

<!--
- `TravelTo(t)` travels to a `time.Time`. For a month or a year, add it to the current time, as in `client.TravelTo(client.Now().AddDate(0, 1, 0))`.
- `Now()` returns the application's current time, which a test uses to build times the application compares with its own, such as a post scheduled two hours from now: `client.Now().Add(2 * time.Hour)`.
- `Freeze()` stops time where it is.
- `FreezeSecond()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `TravelBack()` returns to the present.
-->
- `TravelTo(t)` は、`time.Time` に移動します。1か月や1年進めるには、`client.TravelTo(client.Now().AddDate(0, 1, 0))` のように現在の時刻に加算します。
- `Now()` は、アプリケーションの現在の時刻を返します。テストではこれを使い、アプリケーションが自身の時刻と比較する時刻を作成します。たとえば、今から2時間後に予約された投稿なら、`client.Now().Add(2 * time.Hour)` です。
- `Freeze()` は、その時点で時刻を停止します。
- `FreezeSecond()` は、現在の秒の開始時点で時刻を停止するため、テストで比較する時刻が、データベースに秒単位で保存された時刻と完全に一致します。
- `TravelBack()` は、現在に戻ります。

<!-- Laravel reads the moved time wherever it checks a time: sessions, cache values and locks, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), [password reset links](passwords.md), delayed jobs and their [`RetryFor`](queues.md#job-options), model timestamps, and the minute that [`schedule:run`](scheduling.md#testing) runs the tasks of. Each test's application has its own clock, so tests running in parallel don't move each other's time. In your own code, read the time with [`date.Now(ctx)`](time.md#the-current-time), not `time.Now()`, so tests can move it. `date.Today(ctx)` returns the start of the current day, and `date.TodayIn(ctx, loc)` returns the start of the day in a user's location. In a factory's definition, `fake.Now()` reads the same clock: -->
Laravelは、時刻を確認するすべての箇所で移動後の時刻を読み取ります。対象は、セッション、キャッシュの値とロック、[signed URLs](urls.md#signed-urls)、[rate limits](rate-limiting.md)、[password reset links](passwords.md)、遅延ジョブとその [`RetryFor`](queues.md#job-options)、モデルのタイムスタンプ、そして [`schedule:run`](scheduling.md#testing) が実行するタスクの対象となる分です。各テストのアプリケーションは独自の時計を持つため、並列に実行されるテストが互いの時刻を動かすことはありません。独自のコードでは、テストで時刻を動かせるよう、`time.Now()` ではなく [`date.Now(ctx)`](time.md#the-current-time) で時刻を読み取ってください。`date.Today(ctx)` は当日の開始時刻を返し、`date.TodayIn(ctx, loc)` はユーザーの所在地におけるその日の開始時刻を返します。ファクトリの定義では、`fake.Now()` が同じ時計を読み取ります。

```go
import "github.com/laravel/go-framework/date"

if invitation.ExpiresAt.Before(date.Now(r)) {
	return web.Abort(http.StatusForbidden)
}
```

<a name="testing-without-the-application"></a>
<!-- ## Testing without the application -->
## Testing without the application

<!-- Not every test needs a request. Code that only computes a value, such as a function that prices an order, is plain Go, so test it with a plain Go test in the same package: -->
すべてのテストにリクエストが必要なわけではありません。注文金額を計算する関数のように、値を計算するだけのコードは通常のGoコードなので、同じパッケージ内の通常のGoテストでテストします。

```go
package orders

import "testing"

func TestShippingIsFreeOverFiftyDollars(t *testing.T) {
	if got := Shipping(Order{Subtotal: 6000}); got != 0 {
		t.Errorf("shipping was %d, want 0", got)
	}
}
```

<!-- The client works with any `http.Handler`, not only with your application. `webtest.New` takes the handler, so you may test a standard handler on its own with the same requests and assertions: -->
クライアントは、アプリケーションだけでなく、任意の `http.Handler` で動作します。`webtest.New` はハンドラを受け取るため、同じリクエストとアサーションを使って、標準のハンドラを単独でテストできます。

```go
client := webtest.New(t, http.FileServer(http.Dir("testdata")))

client.Get("/robots.txt").AssertOK().AssertSee("User-agent")
```

<!-- The session assertions and the `Request` field need an application, so they aren't available on a client made this way. -->
セッションのアサーションと `Request` フィールドにはアプリケーションが必要なため、この方法で作成したクライアントでは使用できません。
