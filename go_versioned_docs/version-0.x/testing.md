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
Laravel은 테스트를 고려하여 설계되었습니다. 서버를 시작하지 않고 애플리케이션의 미들웨어, 라우팅, 핸들러로 HTTP 요청을 보낸 다음 몇 줄의 코드로 응답을 확인할 수 있습니다.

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
이 테스트에서 `tests.New`는 애플리케이션을 구성하고 클라이언트를 반환합니다. `Get`은 브라우저 요청과 같이 미들웨어, 라우팅, 오류 처리를 거치는 `GET` 요청을 보내고 `AssertOK`는 `200` 상태 코드를 검사합니다. 요청을 보내는 테스트는 라우트, 미들웨어, 핸들러를 함께 검사하므로 대부분의 테스트를 이와 같이 작성하는 것이 좋습니다.

<!-- When a handler starts [background work](context.md#background-work), the request returns once the work has finished, so the test may check what the work did. -->
핸들러가 [background work](context.md#background-work)를 시작하면 작업이 끝난 뒤 요청이 반환되므로 테스트에서 작업 결과를 확인할 수 있습니다.

<a name="writing-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Laravel tests are ordinary Go tests, so you run them with the tools you already use. A test is a function whose name starts with `Test`, in a file whose name ends in `_test.go`. -->
Laravel 테스트는 일반 Go 테스트이므로 기존 도구로 실행합니다. 테스트는 이름이 `Test`로 시작하는 함수이며 `_test.go`로 끝나는 파일에 작성합니다.

<!-- Your application's tests live in the `tests/feature` directory, in the `feature_test` package. New applications start with `tests/feature/welcome_test.go`, which checks the welcome page. Add a file beside it for each part of your application, such as `posts_test.go` for your posts. Each test builds your application with `tests.New`, which `tests/tests.go` defines: -->
애플리케이션 테스트는 `tests/feature` 디렉터리의 `feature_test` 패키지에 둡니다. 새 애플리케이션에는 환영 페이지를 확인하는 `tests/feature/welcome_test.go`가 있습니다. 게시글의 `posts_test.go`처럼 애플리케이션 각 부분의 파일을 옆에 추가합니다. 각 테스트는 `tests/tests.go`에 정의한 `tests.New`로 애플리케이션을 구성합니다.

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

<!-- `laraveltest.New` builds the application as `main.go` does, from [`bootstrap.Options`](structure.md#configuring-your-application), including your [services](services.md). Each option in `with` changes the application for one test, such as [`laraveltest.FakeDisk("public")`](filesystem.md#testing). Your application's `tests.New` adds [`RefreshDatabase`](#refreshing-the-database), so every test gets a database of its own. Keep what every test needs in `tests.New`, so each test only names what it changes. Tests of your jobs, listeners, and commands use `tests.New` too, so they belong in `tests/feature` as well. -->
`laraveltest.New`는 `main.go`처럼 [`bootstrap.Options`](structure.md#configuring-your-application)로 [services](services.md)를 포함한 애플리케이션을 구성합니다. `with`의 각 옵션은 [`laraveltest.FakeDisk("public")`](filesystem.md#testing)처럼 테스트 하나에 적용할 변경입니다. 애플리케이션의 `tests.New`는 [`RefreshDatabase`](#refreshing-the-database)를 추가하므로 각 테스트에 자체 데이터베이스가 제공됩니다. 공통으로 필요한 것은 `tests.New`에 두고 개별 테스트에는 차이만 지정하세요. 잡, 리스너, 명령어 테스트도 `tests.New`를 사용하므로 `tests/feature`에 둡니다.

<!-- Code that only computes a value, such as a function that prices an order, doesn't need the application. Test it with a plain Go test beside the code, in the same package: -->
주문 가격을 계산하는 함수처럼 값만 계산하는 코드에는 애플리케이션이 필요하지 않습니다. 같은 패키지의 코드 옆에 일반 Go 테스트를 작성하세요.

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
단언이 실패하면 기대값과 실제 응답을 테스트에 보고하고 테스트를 계속합니다. 각 단언은 응답을 반환하므로 연결할 수 있습니다.

```go
client.Get("/").AssertOK().AssertSee("Laravel").AssertHeader("Content-Type", "text/html; charset=utf-8")
```

<!-- Each call to `tests.New` builds a new application that has its own services, clock, sessions, and configuration, so one test can't change what another sees, and tests may run in parallel with `t.Parallel()`. -->
`tests.New` 호출마다 서비스, 시계, 세션, 설정을 자체적으로 가진 새 애플리케이션을 만듭니다. 따라서 테스트가 서로 영향을 주지 않으며 `t.Parallel()`로 병렬 실행할 수 있습니다.

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Go's test runner. To run only some of them, name the package and pass a pattern that matches part of their names: -->
Go 테스트 러너로 테스트를 실행합니다. 일부만 실행하려면 패키지와 테스트 이름 일부에 일치하는 패턴을 지정합니다.

```shell
go test ./...

go test ./tests/feature -run Invitations
```

<!-- The application under test logs to the test, so a failing test shows each request it sent and each error the application reported. Pass `-v` to see the log of passing tests too. On your CI server, add `-race` to run your tests with Go's race detector, which finds handlers that share data without a lock. -->
테스트 대상 애플리케이션은 테스트에 로그를 남기므로 실패한 테스트에서 각 요청과 보고된 오류를 볼 수 있습니다. 통과한 테스트의 로그도 보려면 `-v`를 전달합니다. CI 서버에서는 `-race`를 추가하여 잠금 없이 데이터를 공유하는 핸들러를 찾는 Go 경쟁 상태 감지기로 테스트하세요.

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- `laraveltest.New` reads your `.env` file (with variables set in your shell taking precedence), sets `APP_ENV` to `testing`, and applies the overrides passed with `laraveltest.Env` in `tests/tests.go`. Any variable in `.env` that `tests/tests.go` doesn't override, such as `DATABASE_URL` or your application's own API keys, takes effect as usual. -->
`laraveltest.New`는 `.env`를 읽되 셸의 환경 변수를 우선하며, `APP_ENV`를 `testing`으로 설정하고 `tests/tests.go`의 `laraveltest.Env` 재정의를 적용합니다. `DATABASE_URL`이나 자체 API 키처럼 `tests/tests.go`에서 덮어쓰지 않은 `.env` 변수는 평소처럼 적용됩니다.

<!-- If a variable in `.env` is missing or empty, such as `APP_KEY` in CI without a `.env` file, `laraveltest.New` fills in a fresh `APP_KEY` and the same fast, in-memory fallbacks that `tests/tests.go` sets so your tests still run. -->
`.env` 파일이 없는 CI의 `APP_KEY`처럼 `.env` 변수가 없거나 비어 있으면 `laraveltest.New`가 새 `APP_KEY`와 `tests/tests.go`에서 설정하는 것과 같은 빠른 인메모리 대체값을 채워 테스트를 실행할 수 있게 합니다.

<!-- To change a variable for every test, add or edit an entry in `laraveltest.Env` inside `tests/tests.go`. To let a `.env` value take effect instead of an override in `tests/tests.go`, such as testing against a Redis cache configured in `.env`, remove that entry from `tests/tests.go`. -->
모든 테스트의 변수를 바꾸려면 `tests/tests.go` 안의 `laraveltest.Env` 항목을 추가하거나 수정합니다. `.env`에 설정한 Redis 캐시 테스트처럼 `tests/tests.go`의 재정의 대신 `.env` 값을 적용하려면 `tests/tests.go`에서 해당 항목을 제거합니다.

<!-- You may also create a `.env.testing` file in your project root. When `.env.testing` exists, `laraveltest.New` reads it instead of `.env`, and the overrides in `tests/tests.go` still apply on top of it. -->
프로젝트 루트에 `.env.testing`을 만들 수도 있습니다. `.env.testing`이 있으면 `laraveltest.New`는 `.env` 대신 이 파일을 읽고, 그 위에 `tests/tests.go`의 재정의를 적용합니다.

<!-- To override a variable for one test, pass `laraveltest.Env` to `tests.New`. Later `laraveltest.Env` options layer on top of earlier ones, and they configure both Laravel's settings and the settings your [services](services.md) and [packages](packages.md#testing-packages) read. For example, this test checks a page with debug mode off, as production runs: -->
한 테스트의 변수를 재정의하려면 `tests.New`에 `laraveltest.Env`를 전달합니다. 뒤의 `laraveltest.Env` 옵션은 앞의 옵션을 덮어쓰며, Laravel 설정과 [services](services.md) 및 [packages](packages.md#testing-packages)가 읽는 설정에 모두 적용됩니다. 다음 테스트는 운영 환경처럼 디버그 모드를 끄고 페이지를 검사합니다.

```go
func TestErrorsHideTheirDetailsInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_DEBUG": "false",
	}))

	client.Get("/reports/broken").AssertStatus(500).AssertDontSee("connection refused")
}
```

<!-- The same option sets variables your own services read from `env` in `services.New`: -->
같은 옵션으로 자체 서비스가 `services.New`의 `env`에서 읽는 변수도 설정합니다.

```go
func TestPricesAreShownInEuros(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"BILLING_CURRENCY": "eur",
	}))

	client.Get("/pricing").AssertSee("€")
}
```

<!-- Pass an empty string, such as `"STRIPE_KEY": ""`, to clear a variable inherited from `.env` for a single test. -->
한 테스트에서 `.env`로부터 상속한 변수를 비우려면 `"STRIPE_KEY": ""`처럼 빈 문자열을 전달합니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- The client has a method for each HTTP method. Each takes a path, which may include a query string, and returns a `*webtest.Response` for chaining [assertions](#available-assertions): -->
클라이언트에는 각 HTTP 메서드에 해당하는 메서드가 있습니다. 쿼리 문자열을 포함할 수 있는 경로를 받고 [assertions](#available-assertions)를 연결할 `*webtest.Response`를 반환합니다.

```go
func TestPostsAreListed(t *testing.T) {
	client := tests.New(t)

	client.Get("/posts?page=2").AssertOK().AssertSee("Posts")
}
```

<!-- `Post`, `Put`, and `Patch` take the form to send, and `Delete` and `Head` take only the path. The client sends `Sec-Fetch-Site: same-origin` with each request, as a browser does for your own pages, so its requests pass [CSRF protection](csrf.md) without a token. -->
`Post`, `Put`, `Patch`는 보낼 폼을 받고 `Delete`, `Head`는 경로만 받습니다. 클라이언트는 브라우저가 자체 페이지에 보내는 것처럼 모든 요청에 `Sec-Fetch-Site: same-origin`을 넣으므로 토큰 없이 [CSRF protection](csrf.md)을 통과합니다.

<a name="named-routes"></a>
<!-- ### Named routes -->
### Named routes

<!-- To avoid hardcoding paths that your router already names, build URLs with `client.Route`, `client.SignedRoute`, and `client.TemporarySignedRoute`. Each fails the test if the route name or parameters are invalid: -->
라우터가 이름을 지정한 경로를 하드코딩하지 않으려면 `client.Route`, `client.SignedRoute`, `client.TemporarySignedRoute`로 URL을 만듭니다. 라우트 이름이나 파라미터가 잘못되면 테스트가 실패합니다.

```go
post := client.Create(factories.Post)

client.Get(client.Route("posts.show", "post", &post)).AssertOK()

link := client.TemporarySignedRoute("invitations.accept", time.Hour, "invitation", invitation.ID)
client.Get(link).AssertOK()
```

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- `WithHeader` returns a client that sends a header with every request: -->
`WithHeader`는 모든 요청에 헤더를 보내는 클라이언트를 반환합니다.

```go
client.WithHeader("Accept-Language", "fr").Get("/").AssertSee("Bienvenue")
```

<!-- To authenticate an API request with a bearer token, call `WithToken`, which sets the `Authorization` header: -->
bearer 토큰으로 API 요청을 인증하려면 `Authorization` 헤더를 설정하는 `WithToken`을 호출합니다.

```go
client.WithToken("test-token").GetJSON("/api/user").AssertOK()
```

<!-- The client that `WithHeader` or `WithToken` returns shares its cookies with the client it came from, so you may add a header for a single request without losing the session. -->
`WithHeader`나 `WithToken`이 반환한 클라이언트는 원래 클라이언트와 쿠키를 공유하므로 세션을 잃지 않고 요청 하나에 헤더를 추가할 수 있습니다.

<!-- Requests come from the address `192.0.2.1`. To send them from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `WithIP`: -->
요청은 `192.0.2.1` 주소에서 옵니다. [trusted proxies](middleware.md#trusting-proxies)나 [rate limits](rate-limiting.md#testing) 테스트처럼 다른 IP 주소를 사용하려면 `WithIP`를 호출합니다.

```go
client.WithIP("203.0.113.7").Post("/login", nil).AssertRedirect("/login")
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- `Post`, `Put`, and `Patch` send a form, as a browser submits one, so a form that fails validation redirects back with its errors. The form is a `url.Values`, the standard library's type for form fields, and `nil` sends no input. To send JSON to an API instead, use `PostJSON`, `PutJSON`, or `PatchJSON`, which [Testing JSON APIs](#testing-json-apis) covers: -->
`Post`, `Put`, `Patch`는 브라우저처럼 폼을 보내므로 유효성 검증에 실패하면 오류와 함께 이전 페이지로 리다이렉트됩니다. 폼은 표준 라이브러리의 폼 필드 타입인 `url.Values`이며 `nil`은 입력을 보내지 않습니다. API에 JSON을 보내려면 [Testing JSON APIs](#testing-json-apis)에서 설명하는 `PostJSON`, `PutJSON`, `PatchJSON`을 사용합니다.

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

<!-- To send a raw body exactly as you wrote it, such as a signed webhook payload, use `PostBody`, `PutBody`, or `PatchBody` with the content type and bytes: -->
서명된 웹훅 페이로드처럼 작성한 원시 본문을 그대로 보내려면 콘텐츠 타입과 바이트를 지정하여 `PostBody`, `PutBody`, `PatchBody`를 사용합니다.

```go
client.WithHeader("Stripe-Signature", signature).
	PostBody("/webhooks/stripe", "application/json", []byte(`{"type": "invoice.paid"}`)).
	AssertOK()
```

<!-- For any other HTTP method or custom request setup, build an `*http.Request` with `httptest.NewRequest` and send it with `Do`: -->
다른 HTTP 메서드나 사용자 지정 요청에는 `httptest.NewRequest`로 `*http.Request`를 만들고 `Do`로 보냅니다.

```go
request := httptest.NewRequest("POST", "/webhooks/stripe", strings.NewReader(`{"type": "invoice.paid"}`))
request.Header.Set("Content-Type", "application/json")

client.Do(request).AssertOK()
```

<a name="uploading-files"></a>
<!-- ### Uploading files -->
### Uploading files

<!-- To test a file upload, call `Upload`, which sends a multipart form in a `POST` request with the fields and files you give it. A `webtest.File` names the form field, the file, and the file's content, which you may read from a fixture in your `testdata` directory: -->
파일 업로드를 테스트하려면 `Upload`를 호출합니다. 지정한 필드와 파일을 multipart 폼으로 `POST` 요청에 보냅니다. `webtest.File`은 폼 필드 이름, 파일 이름, 내용을 지정하며, 내용은 `testdata` 디렉터리의 fixture에서 읽을 수 있습니다.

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
저장소에 fixture 파일을 두지 않고 크기 제한이나 이미지 업로드를 테스트하려면, 지정한 크기의 파일을 만드는 `webtest.FakeFile(field, name, kilobytes)` 또는 지정한 너비와 높이의 유효한 PNG를 만드는 `webtest.FakeImage(field, name, width, height)`를 사용합니다.

```go
client.Upload("/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 640, 480)).
	AssertRedirect("/profile")

client.Upload("/documents", nil, webtest.FakeFile("document", "report.pdf", 6000)).
	AssertInvalid("document")
```

<!-- Because `FakeFile` fills the file with zeros, validation rules that check what a file contains, such as `rule.Image` and `rule.Mimes`, reject it. -->
`FakeFile`은 파일을 0으로 채우므로 `rule.Image`, `rule.Mimes`처럼 내용을 검사하는 유효성 검증 규칙은 이 파일을 거부합니다.

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- The client keeps the cookies it receives and sends them with its later requests, as a browser does. So one test can follow a visitor across several requests, and the session carries over from each request to the next: -->
클라이언트는 브라우저처럼 받은 쿠키를 보관하고 후속 요청에 보냅니다. 따라서 테스트 하나에서 방문자의 여러 요청을 따라갈 수 있고 세션도 다음 요청으로 이어집니다.

```go
func TestTheCartRemembersItsItems(t *testing.T) {
	client := tests.New(t)

	client.Post("/cart", url.Values{"product": {"42"}}).AssertRedirect("/cart")

	client.Get("/cart").AssertOK().AssertSee("1 item")
}
```

<!-- Every test starts with no session. To start one with data already in it, such as a coupon that an earlier page stored, call `WithSession`. Then use `AssertSessionHas` and `AssertSessionMissing` to check what the handler stored or [flashed](session.md#flash-data): -->
각 테스트는 세션 없이 시작합니다. 이전 페이지에서 저장한 쿠폰처럼 데이터가 있는 세션으로 시작하려면 `WithSession`을 호출합니다. `AssertSessionHas`와 `AssertSessionMissing`으로 핸들러가 저장하거나 [flashed](session.md#flash-data)한 값을 확인합니다.

```go
client.WithSession(map[string]any{"coupon": "WELCOME10"}).
	Post("/checkout", nil).
	AssertRedirect("/orders").
	AssertSessionHas("status", "Order placed!").
	AssertSessionMissing("coupon")
```

<!-- Session keys may use dot notation, such as `settings.theme`. Use `AssertSessionPresent` to check only that a key has a value, or `AssertSessionWhere` to check the value with a function of your own, whose argument type is the type to read the value as: -->
세션 키는 `settings.theme`처럼 점 표기법을 사용할 수 있습니다. 키에 값이 있는지만 확인하려면 `AssertSessionPresent`를, 직접 작성한 함수로 값을 검사하려면 `AssertSessionWhere`를 사용합니다. 함수 인수 타입이 값을 읽을 타입이 됩니다.

```go
client.Post("/cart", url.Values{"product": {"7"}}).
	AssertSessionPresent("cart").
	AssertSessionWhere("cart", func(cart []int) bool { return slices.Contains(cart, 7) })
```

<!-- The session assertions work only on routes that run the session middleware, such as the routes in `routes/web.go`. -->
세션 단언은 `routes/web.go`의 라우트처럼 세션 미들웨어를 실행하는 라우트에서만 동작합니다.

<!-- To send a cookie of your own, call `WithCookie` with its plain value, even when the route [encrypts its cookies](cookies.md#cookies-and-encryption). On the response, `AssertCookie` checks a cookie's value as your application set it, before encryption, and `AssertCookieExpired` checks that the response removes a cookie. `AssertCookiePresent` and `AssertCookieMissing` check whether the response sets a cookie at all: -->
직접 쿠키를 보내려면 라우트가 [encrypts its cookies](cookies.md#cookies-and-encryption)하더라도 평문 값으로 `WithCookie`를 호출합니다. 응답의 `AssertCookie`는 애플리케이션이 설정한 암호화 전 값을 검사하고 `AssertCookieExpired`는 쿠키를 제거하는지 검사합니다. `AssertCookiePresent`와 `AssertCookieMissing`은 응답에서 쿠키를 설정하는지 확인합니다.

```go
client.WithCookie("theme", "dark").Get("/").AssertSee("dark")

client.Post("/theme", url.Values{"theme": {"dark"}}).AssertCookie("theme", "dark")

client.Post("/tour/dismiss", nil).AssertCookieExpired("tour")
```

<!-- A client acts as one browser. Every client you make from it with `WithHeader`, `WithCookie`, `From`, or `ActingAs` shares its cookies, and so shares its session. To follow a second visitor, or the same user on a second device, call `NewBrowser`. It returns a client of the same application, with the same database, clock, and fakes, but with a cookie jar of its own. For example, this test checks that changing a password logs the user out on their other devices: -->
클라이언트 하나는 브라우저 하나처럼 동작합니다. `WithHeader`, `WithCookie`, `From`, `ActingAs`로 파생한 모든 클라이언트는 쿠키와 세션을 공유합니다. 다른 방문자나 같은 사용자의 다른 기기를 따라가려면 `NewBrowser`를 호출합니다. 같은 애플리케이션, 데이터베이스, 시계, 가짜 구현을 사용하면서 별도의 쿠키 저장소를 가진 클라이언트를 반환합니다. 다음 테스트는 비밀번호 변경 시 다른 기기에서 로그아웃되는지 확인합니다.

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
`tests.New`를 다시 호출해도 두 번째 브라우저가 생기는 것은 아닙니다. 별도의 암호화 키, 데이터베이스 트랜잭션, 시계를 가진 애플리케이션을 구성합니다.

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- Most pages of an application are for logged-in users, such as a dashboard. To send a request as a user, create one with a [factory](factories.md) and pass it to `ActingAs`, which returns a client whose requests are that user's: -->
대시보드처럼 애플리케이션의 많은 페이지는 로그인한 사용자용입니다. 특정 사용자로 요청하려면 [factory](factories.md)로 사용자를 만들고 `ActingAs`에 전달합니다. 해당 사용자의 요청을 보내는 클라이언트를 반환합니다.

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
로그인, 가입, 로그아웃 요청 후 로그인한 사용자를 확인하려면 `AssertAuthenticated`, `AssertAuthenticatedAs(&user)`, `AssertGuest`를 사용합니다. 요청이 남긴 세션을 읽으므로 `ActingAs`로 요청했더라도 핸들러가 로그인시키지 않으면 게스트로 간주합니다. 팩토리 사용자의 비밀번호는 `password`입니다.

```go
client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
	AssertRedirect("/dashboard").
	AssertAuthenticatedAs(&user)

client.NewBrowser().Post("/login", url.Values{"email": {user.Email}, "password": {"wrong"}}).
	AssertGuest()
```

<!-- To learn more, check out the authentication guide's section on [testing](authentication.md#testing). -->
자세한 내용은 인증 가이드의 [testing](authentication.md#testing) 절을 참고하세요.

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- A form usually answers with a redirect, and the visitor sees the page the redirect leads to. The client follows each redirect as a browser does: it sends a `GET` request with the cookies it received, so one request checks both steps. `AssertRedirect` checks where the request you sent redirected, and the assertions after it check the page the visitor lands on, including its [flash message](session.md#flash-data): -->
폼은 보통 리다이렉트로 응답하고 방문자는 이동한 페이지를 봅니다. 클라이언트는 받은 쿠키와 함께 `GET` 요청을 보내 브라우저처럼 리다이렉트를 따라가므로 요청 하나로 두 단계를 검사합니다. `AssertRedirect`는 처음 요청의 리다이렉트 목적지를, 이후 단언은 [flash message](session.md#flash-data)를 포함한 도착 페이지를 검사합니다.

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).
	AssertRedirect("/posts").
	AssertOK().
	AssertSee("Post created!")
```

<!-- The validation and session assertions read the session as the request you sent left it, before the client followed its redirect, so they still see the errors and data it flashed. -->
유효성 검증과 세션 단언은 리다이렉트를 따라가기 전, 처음 요청이 남긴 세션을 읽으므로 플래시한 오류와 데이터를 확인할 수 있습니다.

<!-- The client stops at a redirect to another site, such as a payment provider's checkout, and returns that redirect for you to check with `AssertRedirect`. To check a redirect's own status or headers, send the request with `WithoutRedirects`: -->
결제 프로바이더 체크아웃처럼 다른 사이트로 이동하면 클라이언트는 멈추고 해당 리다이렉트를 반환하므로 `AssertRedirect`로 검사할 수 있습니다. 리다이렉트 자체의 상태나 헤더를 확인하려면 `WithoutRedirects`로 요청합니다.

```go
client.WithoutRedirects().Post("/posts", url.Values{"title": {"Hello"}}).
	AssertFound().
	AssertHeader("Location", "/posts")
```

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation sends the browser back to the page it came from and flashes the errors and the input it sent. Tell the test client which page the request came from with `From`, then check the redirect with `AssertRedirectBackWithErrors`: -->
유효성 검증에 실패한 폼은 오류와 입력을 플래시하고 원래 페이지로 브라우저를 돌려보냅니다. `From`으로 요청을 보낸 페이지를 지정한 뒤 `AssertRedirectBackWithErrors`로 리다이렉트를 검사합니다.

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
`From`은 요청의 `Referer` 헤더를 설정합니다. `AssertRedirectBack`은 리다이렉트만, `AssertRedirectBackWithoutErrors`는 유효성 검증 통과 여부도 검사합니다. `AssertSessionHasInput`은 다음 페이지의 폼에 표시할 [old input](validation.md#errors-and-old-input)을 검사하며 비밀번호 필드는 플래시하지 않습니다.

<a name="available-assertions"></a>
<!-- ## Available assertions -->
## Available assertions

<!-- Every assertion on a response returns the response, so you can chain several checks together. Besides the assertions below, dedicated sections cover [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), and [errors](#testing-errors). -->
응답의 모든 단언은 응답을 반환하므로 여러 검사를 연결할 수 있습니다. 아래 단언 외에도 [cookies and sessions](#cookies-and-sessions), [authentication](#acting-as-a-user), [JSON](#testing-json-apis), [Inertia](#testing-inertia-pages), [views](#testing-views), [head metadata](#testing-head-metadata), [errors](#testing-errors)는 각 절에서 다룹니다.

<a name="status-assertions"></a>
<!-- ### Status assertions -->
### Status assertions

<!-- Use `AssertStatus` with a status code, or call one of the named assertions for common HTTP statuses: -->
상태 코드를 지정하여 `AssertStatus`를 사용하거나 일반적인 HTTP 상태에 이름이 붙은 단언을 호출합니다.

```go
client.Get("/posts").AssertOK()
client.PostJSON("/api/posts", map[string]any{"title": "Hello"}).AssertCreated()
client.Delete("/api/posts/1").AssertNoContent()
client.Get("/missing").AssertNotFound()
client.Get("/custom").AssertStatus(http.StatusTeapot)
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertStatus(status)` | 정확한 상태 코드 |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()`, `AssertNoContent()` | `200`, `201`, `202` 또는 본문이 비어 있는 `204` |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | 모든 `2xx`, `4xx`, `5xx` 상태 |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | `400`, `401`, `402`, `403`, `404` |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | `405`, `406`, `408`, `409`, `410` |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | `415`, `422`, `424`, `429` |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | `500` 또는 `503` |

<a name="redirect-assertions"></a>
<!-- ### Redirect assertions -->
### Redirect assertions

<!-- To check where a request redirected, pass the path or URL to `AssertRedirect`. To check that it redirected to a named route, use `AssertRedirectToRoute` with the route's name and parameters, as [`urls.Route`](urls.md) takes them. `AssertRedirectToSignedRoute` also checks that the URL has a valid [signature](urls.md#signed-urls) that hasn't expired: -->
리다이렉트 목적지를 확인하려면 `AssertRedirect`에 경로나 URL을 전달합니다. 이름 있는 라우트로 이동하는지 확인하려면 [`urls.Route`](urls.md)와 같이 라우트 이름과 파라미터를 `AssertRedirectToRoute`에 전달합니다. `AssertRedirectToSignedRoute`는 URL에 만료되지 않은 유효한 [signature](urls.md#signed-urls)가 있는지도 확인합니다.

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirect("/posts")

client.Post("/orders", url.Values{"plan": {"pro"}}).AssertRedirectToRoute("orders.show", "order", 1)

client.Post("/invitations", url.Values{"email": {"abigail@laravel.com"}}).
	AssertRedirectToSignedRoute("invitations.accept", "invitation", 7)
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | 보낸 요청이 지정한 경로·URL 또는 해당 텍스트를 포함한 위치로 리다이렉트되었는지 여부 |
| `AssertRedirectToRoute(name, params...)` | 이름 있는 라우트로 리다이렉트되었는지 여부 |
| `AssertRedirectToSignedRoute(name, params...)` | 이름 있는 라우트의 유효한 [signed URL](urls.md#signed-urls)로 리다이렉트되었는지 여부 |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | 요청을 보낸 [from](#redirecting-back) 페이지로 돌아가는 리다이렉트 |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | [without following redirects](#following-redirects)일 때만 볼 수 있는 `301`, `302`, `304`, `307`, `308` |

<a name="header-and-download-assertions"></a>
<!-- ### Header and download assertions -->
### Header and download assertions

<!-- To check a response's headers, or that a response downloads a file, use the header and download assertions: -->
응답 헤더나 파일 다운로드 여부를 확인하려면 헤더 및 다운로드 단언을 사용합니다.

```go
client.Get("/api/posts").
	AssertHeader("X-Request-Id", "req_123").
	AssertHeaderContains("Cache-Control", "no-store").
	AssertHeaderPresent("ETag").
	AssertHeaderMissing("X-Powered-By")

client.Get("/invoices/1/download").AssertOK().AssertDownload("invoice-1.pdf")
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | 헤더의 정확한 값 또는 일부 |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | 응답에 해당 헤더가 있는지 또는 없는지 여부 |
| `AssertDownload(name)` | 응답이 지정한 이름의 파일을 다운로드하는지 여부 |

<a name="content-assertions"></a>
<!-- ### Content assertions -->
### Content assertions

<!-- To check the text or HTML in a response's body, use the content assertions: -->
응답 본문의 텍스트나 HTML을 확인하려면 콘텐츠 단언을 사용합니다.

```go
client.Get("/posts").
	AssertOK().
	AssertSee("Taylor's Post").
	AssertDontSee("Draft Post").
	AssertSeeInOrder("First Post", "Second Post").
	AssertSeeHTML("<h1>Posts</h1>")
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertSee(text)`, `AssertDontSee(text)` | 본문에 원문 또는 템플릿에서 이스케이프한 텍스트가 있는지 또는 없는지 여부 |
| `AssertSeeInOrder(texts...)` | 본문에 텍스트가 지정한 순서대로 있는지 여부 |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | 본문에 작성한 마크업이 정확히 있는지 또는 없는지 여부 |

<a name="validation-assertions"></a>
<!-- ### Validation assertions -->
### Validation assertions

<!-- To check which fields failed or passed validation, use the validation assertions. They read the errors from a `422` JSON response, or from the session when a form was sent back: -->
어떤 필드가 유효성 검증에 통과하거나 실패했는지는 유효성 검증 단언으로 확인합니다. `422` JSON 응답이나 폼이 돌아온 세션에서 오류를 읽습니다.

```go
client.Post("/sign-up", url.Values{"name": {"Taylor"}, "email": {"not-an-email"}}).
	AssertInvalid("email", "password").
	AssertValid("name").
	AssertInvalidMessage("email", "valid email")

client.Post("/settings/password", url.Values{"password": {"short"}}).
	AssertInvalidIn("password", "password")
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertInvalid(fields...)` | 각 필드의 오류와 함께 유효성 검증이 실패했는지 여부 |
| `AssertValid(fields...)` | 지정 필드에 오류가 없는지 여부. 필드가 없으면 유효성 검증 전체의 통과 여부 |
| `AssertInvalidMessage(field, text)` | 필드 오류 메시지 중 하나가 해당 텍스트를 포함하는지 여부 |
| `AssertInvalidIn(bag, fields...)`, `AssertInvalidMessageIn(bag, field, text)`, `AssertValidIn(bag, fields...)` | 오류를 [named bag](validation.md#pages-with-several-forms)에 넣는 폼에 대한 같은 검사 |

<a name="inspecting-responses-directly"></a>
<!-- ### Inspecting responses directly -->
### Inspecting responses directly

<!-- For a check that no assertion covers, read the response's `Status`, `Header`, and `Body` fields, and report with `t.Errorf`, as in any Go test. `Cookie(name)` returns a cookie that the response set, holding its decrypted value, and `JSON[T]()` decodes the body into a value of type `T`. The `Request` field holds the request as your application saw it, such as which route answered: -->
제공된 단언으로 확인할 수 없는 경우 응답의 `Status`, `Header`, `Body`를 읽고 일반 Go 테스트처럼 `t.Errorf`로 보고합니다. `Cookie(name)`은 응답에 설정된 쿠키의 복호화 값을 반환하며, `JSON[T]()`는 본문을 `T` 타입으로 디코딩합니다. `Request`에는 어느 라우트가 응답했는지 등 애플리케이션이 받은 요청 정보가 있습니다.

```go
res := client.Get("/users/7").AssertOK()

if name := res.Request.Route().Name; name != "users.show" {
	t.Errorf("the route was %q", name)
}

t.Log(res.Body)
```

<!-- Go shows what a test logs only when the test fails, or when you pass `-v` to `go test`. -->
Go는 테스트가 실패하거나 `go test`에 `-v`를 전달한 경우에만 테스트 로그를 표시합니다.

<a name="testing-json-apis"></a>
<!-- ## Testing JSON APIs -->
## Testing JSON APIs

<!-- `GetJSON` sends a `GET` request that asks for JSON back. `PostJSON`, `PutJSON`, and `PatchJSON` do the same and send a value of yours as the JSON body, such as a struct or a map. `DeleteJSON` sends a `DELETE` request that asks for JSON back, with an optional JSON body. -->
`GetJSON`은 JSON 응답을 요청하는 `GET` 요청을 보냅니다. `PostJSON`, `PutJSON`, `PatchJSON`도 같은 방식으로 동작하며 구조체나 맵 같은 값을 JSON 본문으로 보냅니다. `DeleteJSON`은 JSON 응답을 요청하는 `DELETE` 요청을 보내며 JSON 본문을 선택적으로 지정할 수 있습니다.

<!-- `AssertJSON` checks that the body contains a value. Mirror the structure down to the fields you care about, and Laravel ignores the keys of an object that you don't mention, such as `id`, `email`, or `meta`, and the items of a list after the ones you give. A list's items are compared in order, starting from the first. For example, if `/api/users` returns: -->
`AssertJSON`은 본문에 값이 포함되었는지 검사합니다. 관심 있는 필드까지 구조를 그대로 지정하면 `id`, `email`, `meta`처럼 지정하지 않은 객체 키와 지정한 항목 뒤의 목록 항목은 무시합니다. 목록 항목은 처음부터 순서대로 비교합니다. 예를 들어 `/api/users`가 다음을 반환한다면:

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
확인할 키만 지정하면 됩니다.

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

<!-- When the assertion fails, the failure names where the JSON first differs, such as `data.1.name`. -->
단언이 실패하면 `data.1.name`처럼 JSON이 처음 달라진 위치를 표시합니다.

<!-- To check one value by its dot path, call `AssertJSONPath`. A path's segments are object keys and list indexes, so `data.0.name` reads the first user's name. To count the items of a list or object, use `AssertJSONCount`, where the path `""` counts the body itself: -->
점으로 구분한 경로의 값을 확인하려면 `AssertJSONPath`를 호출합니다. 경로의 각 부분은 객체 키나 목록 인덱스이므로 `data.0.name`은 첫 사용자 이름을 읽습니다. 목록이나 객체의 항목 수는 `AssertJSONCount`로 검사하며, `""` 경로는 본문 자체의 개수를 셉니다.

```go
client.GetJSON("/api/users").
	AssertJSONPath("data.0.name", "Taylor").
	AssertJSONCount("data", 2)
```

<!-- To check a value with your own code, pass a function to `AssertJSONPathWhere`, whose argument type is the type to read the value as. To check that a path has no value, use `AssertJSONMissingPath`: -->
직접 작성한 코드로 값을 검사하려면 `AssertJSONPathWhere`에 함수를 전달합니다. 함수 인수 타입이 값을 읽을 타입입니다. 경로에 값이 없는지 확인하려면 `AssertJSONMissingPath`를 사용합니다.

```go
client.GetJSON("/api/users").
	AssertJSONPathWhere("meta.total", func(total int) bool { return total >= 2 }).
	AssertJSONMissingPath("data.0.password")
```

<!-- To match the whole body, with no other keys or items, use `AssertExactJSON`, or `AssertSimilarJSON` to accept lists in any order. -->
다른 키나 항목 없이 전체 본문이 일치하는지 확인하려면 `AssertExactJSON`을 사용합니다. 목록 순서를 무시하려면 `AssertSimilarJSON`을 사용합니다.

<!-- Whereas `AssertJSON` matches from the top of the body, `AssertJSONFragment` checks that an object appears anywhere in it, such as one user in a list, and `AssertJSONMissing` checks that it appears nowhere: -->
`AssertJSON`은 본문의 최상위부터 비교하지만 `AssertJSONFragment`는 목록의 사용자 하나처럼 객체가 본문 어디에든 나타나는지 검사합니다. `AssertJSONMissing`은 어디에도 나타나지 않는지 검사합니다.

```go
client.GetJSON("/api/users").
	AssertJSONFragment(map[string]any{"name": "Taylor", "role": "admin"}).
	AssertJSONMissing(map[string]any{"name": "Jess"})
```

<!-- To check the keys and nesting of a body without pinning down its values, use `AssertJSONStructure`. A list names required keys, a map gives the structure of each key's value, and the key `*` gives the structure of every item in a list: -->
값을 고정하지 않고 본문의 키와 중첩 구조를 확인하려면 `AssertJSONStructure`를 사용합니다. 목록은 필수 키를 지정하고 맵은 각 키의 값 구조를 지정합니다. `*` 키는 목록의 모든 항목에 적용할 구조입니다.

```go
client.GetJSON("/api/users").AssertJSONStructure(map[string]any{
	"data": map[string]any{"*": []any{"id", "name", map[string]any{"team": []any{"id", "name"}}}},
	"meta": []any{"total"},
})
```

<!-- Use `AssertExactJSONStructure` if a key that the structure doesn't name should also fail the test. -->
구조에 지정하지 않은 키가 있어도 테스트를 실패시키려면 `AssertExactJSONStructure`를 사용합니다.

<!-- To work with the body as your own type, decode it with `JSON[T]()`, which fails the test when the body isn't valid JSON for that type. A field matches only the key with exactly its name, so give each field a `json` tag: -->
자체 타입으로 본문을 다루려면 `JSON[T]()`로 디코딩합니다. 해당 타입에 유효한 JSON이 아니면 테스트가 실패합니다. 각 필드는 이름이 정확히 일치하는 키만 읽으므로 `json` 태그를 지정하세요.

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
모델에 추가한 민감한 컬럼처럼 의도하지 않은 필드가 API 응답에 포함될 수 있습니다. `AssertJSONMatches`는 본문을 `*webtest.JSON`으로 함수에 전달하며, `Etc`로 나머지를 허용하지 않는 한 검사하지 않은 키가 하나라도 있으면 실패합니다.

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
`Scope`는 지정 경로의 객체나 목록을 검사하며 내부 함수의 경로는 해당 위치에서 시작합니다. `First`는 목록의 첫 항목, `Each`는 모든 항목을 검사하고 `Etc`는 검사하지 않은 키를 허용합니다.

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

| 메서드 | 검사 내용 |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | 경로에 값이 있는지, 경로 중 하나에 값이 있는지, 또는 값이 없는지 여부 |
| `Equals(path, want)` | 경로의 값 |
| `Where(path, check)` | 함수 인수 타입으로 읽은 경로의 값이 사용자 지정 검사를 통과하는지 여부 |
| `Contains(path, item)` | 목록이나 객체에 해당 항목이 있는지 여부 |
| `Count(path, n)`, `CountBetween(path, least, most)` | 목록이나 객체의 항목 수 |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | 각각의 함수로 경로의 값, 목록의 첫 항목 또는 모든 항목을 검사 |
| `Etc()` | 검사하지 않음. 함수가 검사하지 않은 키를 허용 |

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `AssertInertia` with the page's component, then check its props by their dot paths with `AssertProp` and `AssertPropMissing`: -->
[Inertia](inertia.md) 페이지를 테스트하려면 페이지 컴포넌트로 `AssertInertia`를 호출한 뒤 `AssertProp`, `AssertPropMissing`에 점 경로를 지정해 props를 검사합니다.

```go
client.Get("/users/1").
	AssertOK().
	AssertInertia("Users/Show").
	AssertProp("user.name", "Taylor").
	AssertPropMissing("user.password")
```

<!-- For deferred props, flash data, partial reloads, and checking every prop with `AssertInertiaMatches`, check out the Inertia guide's section on [testing pages](inertia.md#testing-pages). -->
지연 props, 플래시 데이터, 부분 새로고침, `AssertInertiaMatches`를 통한 모든 prop 검사는 Inertia 가이드의 [testing pages](inertia.md#testing-pages) 절을 참고하세요.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) keeps the view's name and the data your handler passed it, so you may check them without matching the HTML. `AssertViewIs` checks the name, and `AssertViewHas` checks a value at a dot path across map keys, exported struct fields, zero-argument exported methods (such as a paginator's `Items`), and slice indexes, such as `Users.0.Name` or `Posts.Items.0.Title`: -->
[view](views.md)를 렌더링한 응답은 뷰 이름과 핸들러가 전달한 데이터를 보관하므로 HTML을 비교하지 않아도 됩니다. `AssertViewIs`는 이름을, `AssertViewHas`는 맵 키, 공개 구조체 필드, 인수가 없는 공개 메서드(페이지네이터의 `Items` 등), 슬라이스 인덱스를 지나는 점 경로의 값을 검사합니다. 예를 들면 `Users.0.Name`이나 `Posts.Items.0.Title`입니다.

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
기대한 데이터로 렌더링한 뷰와 전체 페이지를 비교하려면 뷰 가이드의 [testing views](views.md#testing-views)에서 설명하는 `AssertRenders`를 사용합니다.

<a name="testing-head-metadata"></a>
<!-- ## Testing head metadata -->
## Testing head metadata

<!-- To check a page's [head metadata](head.md), such as its title and social tags, use `AssertTitle`, `AssertMeta`, and `AssertMetaMissing`. They read the `<head>` of an HTML page or the `head` prop of an Inertia page, so one test works for both: -->
제목과 소셜 태그 등 페이지의 [head metadata](head.md)는 `AssertTitle`, `AssertMeta`, `AssertMetaMissing`으로 검사합니다. HTML 페이지의 `<head>` 또는 Inertia 페이지의 `head` prop을 읽으므로 같은 테스트를 양쪽에 사용할 수 있습니다.

```go
client.Get("/posts/1").
	AssertOK().
	AssertTitle("Hello World · Laravel").
	AssertMeta("og:title", "Hello World · Laravel").
	AssertMetaMissing("robots")
```

<!-- For structured data, links such as a canonical URL, and the rest of the head assertions, check out the head guide's section on [testing the head](head.md#testing-the-head). -->
구조화 데이터, canonical URL 같은 링크, 나머지 head 단언은 head 가이드의 [testing the head](head.md#testing-the-head) 절을 참고하세요.

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- A response rendered for an [error](errors.md) keeps the error it came from, so you can check the error itself instead of matching the page's text. For example, say your checkout handler fails with `store.ErrCardDeclined` when a card is declined. `AssertError` checks the response's error as `errors.Is` does, and `AssertErrorWhere` finds an error of a type, as `errors.As` does, and checks its fields: -->
[error](errors.md) 응답은 원래 오류를 보관하므로 페이지 텍스트 대신 오류 자체를 검사할 수 있습니다. 결제 핸들러가 카드 거절 시 `store.ErrCardDeclined`를 반환한다고 가정해 보겠습니다. `AssertError`는 `errors.Is`처럼 응답 오류를 검사하고, `AssertErrorWhere`는 `errors.As`처럼 특정 타입의 오류를 찾아 필드를 검사합니다.

```go
client.Post("/checkout", nil).AssertPaymentRequired().AssertError(store.ErrCardDeclined)

client.Post("/checkout", nil).AssertErrorWhere(func(err *store.DeclinedError) bool {
	return err.Reason == "insufficient funds"
})
```

<!-- `AssertReported` checks that the request [reported](errors.md) a matching error, either because the request failed with it or because your code passed it to `r.Report`. `AssertNotReported` checks that the request reported no matching error, and `AssertNothingReported` checks that it reported no errors at all. -->
`AssertReported`는 요청 실패나 코드의 `r.Report` 호출로 인해 일치하는 오류가 [reported](errors.md)되었는지 확인합니다. `AssertNotReported`는 일치하는 오류가 보고되지 않았는지, `AssertNothingReported`는 어떤 오류도 보고되지 않았는지 확인합니다.

<!-- When `laravel.Report` reports an error outside a request, such as from a job, no response holds that error. Call `AssertReported` on the client instead, which checks every error the application reported during the test. To learn more, check out the error handling guide's section on [testing errors](errors.md#testing-errors). -->
잡처럼 요청 밖에서 `laravel.Report`가 오류를 보고하면 이를 담는 응답이 없습니다. 대신 클라이언트에서 `AssertReported`를 호출하면 테스트 중 애플리케이션이 보고한 모든 오류를 검사합니다. 자세한 내용은 오류 처리 가이드의 [testing errors](errors.md#testing-errors) 절을 참고하세요.

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or places an order needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database that your migrations built, and rolls back what the test wrote when the test ends. -->
사용자 가입이나 주문 테스트에는 테이블이 있고 이전 테스트의 행은 남아 있지 않은 데이터베이스가 필요합니다. Laravel은 각 테스트에 마이그레이션으로 구성한 데이터베이스를 제공하고 테스트 종료 시 작성한 내용을 롤백합니다.

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- Your application's `tests.New` passes `laraveltest.RefreshDatabase` to `laraveltest.New`, so every test it builds has a database: -->
애플리케이션의 `tests.New`는 `laraveltest.New`에 `laraveltest.RefreshDatabase`를 전달하므로 모든 테스트에 데이터베이스가 제공됩니다.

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
테스트는 개발 데이터를 변경하지 않도록 `DATABASE_URL`이 가리키는 데이터베이스에서 실행하지 않습니다. 대신 테스트 패키지마다 옆에 있는 테스트 데이터베이스의 번호가 붙은 사본을 빌립니다. 다른 실행 중인 패키지와 공유하지 않으므로 `go test ./...`로 패키지를 동시에 실행할 수 있습니다. 예를 들어 `DATABASE_URL`이 `postgres://postgres@127.0.0.1/laravel`이면 `laravel_test_1`, `laravel_test_2` 등을 사용합니다. `RefreshDatabase`는 `.env`, `.env.testing`, 셸 환경 변수, `laraveltest.Env`의 `DATABASE_URL`을 사용합니다. PostgreSQL과 MySQL에서는 사본을 생성하므로 데이터베이스 사용자에게 데이터베이스 생성 권한이 필요합니다. SQLite에서는 각 클라이언트에 새 인메모리 데이터베이스를 제공합니다.

<!-- The copies stay between test runs, so your tests don't wait for the migrations every time. When your application's code or the package's tests change, including a migration, Laravel rebuilds the package's copy from all of your [migrations](migrations.md). If you've [squashed your migrations](migrations.md#squashing-migrations) into a schema file, Laravel loads that file first and then runs only the migrations you've added since, which builds a test database much faster when you have hundreds of migrations. Changing the schema file rebuilds the copy too. -->
사본은 테스트 실행 사이에도 남으므로 매번 마이그레이션을 기다릴 필요가 없습니다. 마이그레이션을 포함해 애플리케이션 코드나 패키지 테스트가 변경되면 모든 [migrations](migrations.md)로 사본을 다시 구성합니다. [squashed your migrations](migrations.md#squashing-migrations)로 스키마 파일을 만들었다면 먼저 파일을 불러오고 그 뒤에 추가한 마이그레이션만 실행합니다. 마이그레이션이 수백 개일 때 테스트 데이터베이스를 훨씬 빠르게 구성할 수 있습니다. 스키마 파일을 변경해도 사본을 다시 구성합니다.

<!-- If your application has no database, remove `laraveltest.RefreshDatabase` from `tests/tests.go`, and your tests won't need a database server. -->
데이터베이스를 사용하지 않는 애플리케이션이라면 `tests/tests.go`에서 `laraveltest.RefreshDatabase`를 제거하세요. 테스트에 데이터베이스 서버가 필요하지 않게 됩니다.

<!-- Each client runs in a transaction that's never committed, so its changes disappear when the test ends. The client's requests, its factories, and the code you call with [`client.Context()`](#calling-your-code-directly) all use that transaction, and your application's own transactions run as savepoints inside it. Keep these differences in mind: -->
각 클라이언트는 커밋하지 않는 트랜잭션에서 실행하므로 테스트 종료 시 변경이 사라집니다. 클라이언트 요청, 팩토리, [`client.Context()`](#calling-your-code-directly)로 호출한 코드가 모두 이 트랜잭션을 사용하며, 애플리케이션 자체 트랜잭션은 내부 세이브포인트로 실행됩니다. 다음 차이에 유의하세요.

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
- Rows that a test writes aren't visible to other connections, such as a queue worker you started yourself.
-->
- 자동 증가 ID는 롤백으로 초기화되지 않으므로 다음 테스트에서도 이어집니다. `1` 같은 고정값 대신 애플리케이션이 반환한 ID를 단언하세요.
- 테이블은 테스트 대신 마이그레이션에서 만드세요. MySQL의 `CREATE TABLE` 같은 명령문은 트랜잭션을 커밋합니다.
- 테스트가 작성한 행은 직접 시작한 큐 워커 같은 다른 연결에서 보이지 않습니다.

<!-- To give a test the rows it needs, create them with the client's `Create` and a [model factory](factories.md), as in [Acting as a user](#acting-as-a-user). `Create` inserts the model through the client's transaction and fails the test when the insert fails. -->
필요한 행은 [Acting as a user](#acting-as-a-user)처럼 클라이언트의 `Create`와 [model factory](factories.md)로 만듭니다. `Create`는 클라이언트 트랜잭션으로 모델을 삽입하며 삽입 실패 시 테스트를 실패시킵니다.

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- If a test only needs one or two records, prefer [model factories](factories.md) over a seeder, so each test shows the data it relies on: -->
레코드가 한두 개만 필요하면 시더보다 [model factories](factories.md)를 사용하세요. 각 테스트가 의존하는 데이터를 명확히 보여줍니다.

```go
user := client.Create(factories.User)

posts := client.CreateMany(3, factories.Post.For("user", user))
```

<!-- When a test needs a larger set of rows, call the client's `Seed` with the name of one of your [seeders](seeding.md). It runs in the client's transaction, so its rows disappear when the test ends. With no names, it runs every seeder, as `db:seed` does: -->
더 많은 행이 필요하면 클라이언트의 `Seed`에 [seeders](seeding.md)의 이름을 전달합니다. 클라이언트 트랜잭션에서 실행하므로 종료 시 행이 사라집니다. 이름이 없으면 `db:seed`처럼 모든 시더를 실행합니다.

```go
func TestTheArchiveListsEveryPost(t *testing.T) {
	client := tests.New(t)

	client.Seed("posts").Get("/archive").AssertOK().AssertSee("Archive")
}
```

<!-- When most of your tests need the same rows, such as your roles, seed each copy of the test database once instead. Add `laraveltest.SeedOnce` beside `RefreshDatabase` in `tests/tests.go`: -->
역할처럼 대부분의 테스트에 같은 행이 필요하면 테스트 데이터베이스 사본마다 한 번씩 시딩하세요. `tests/tests.go`에서 `RefreshDatabase` 옆에 `laraveltest.SeedOnce`를 추가합니다.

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
마이그레이션이 사본을 다시 구성한 직후 시더를 실행하고 행을 커밋합니다. 각 테스트는 자체 변경만 롤백하므로 행 수를 세거나 목록을 조회하는 테스트를 포함해 모든 테스트가 시딩한 행으로 시작합니다. 마이그레이션처럼 코드나 테스트가 변경되면 다시 실행하며, 테스트의 가짜 구현 없이 동작합니다.

<!-- The tests of a package share one copy, so every test of a package needs the same `SeedOnce`, which is why `tests.New` is the place for it. A test that passes other seeders fails and says which seeders the copy has. -->
패키지의 테스트는 사본 하나를 공유하므로 모두 같은 `SeedOnce`가 필요합니다. 따라서 `tests.New`에 두어야 합니다. 다른 시더를 전달한 테스트는 실패하며 사본에 적용된 시더를 알려줍니다.

<!-- Both `Seed` and `SeedOnce` need `RefreshDatabase`, so a test can't write seed data to your development database. -->
`Seed`와 `SeedOnce` 모두 `RefreshDatabase`가 필요하므로 테스트가 개발 데이터베이스에 시드 데이터를 쓸 수 없습니다.

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `AssertDatabaseHas` and the other database assertions on the client. Each one reads the table through the client's transaction: -->
애플리케이션이 작성한 내용을 확인하려면 클라이언트의 `AssertDatabaseHas`와 다른 데이터베이스 단언을 사용합니다. 각각 클라이언트의 트랜잭션으로 테이블을 읽습니다.

```go
func TestCancellingAnImportFailsIt(t *testing.T) {
	client := tests.New(t)

	client.Post("/imports/7/cancel", nil).AssertRedirect("/imports")

	client.AssertDatabaseHas("imports", db.Values{"id": 7, "status": "failed"})
	client.AssertDatabaseMissing("imports", db.Values{"id": 7, "failed_at": nil})
	client.AssertDatabaseEmpty("import_chunks")
}
```

| 단언 | 검사 내용 |
| --- | --- |
| `AssertDatabaseHas(table, values)` | 지정한 모든 컬럼 값을 가진 행이 있는지 여부 |
| `AssertDatabaseMissing(table, values)` | 지정한 모든 컬럼 값을 가진 행이 없는지 여부 |
| `AssertDatabaseCount(table, count)` | 테이블에 정확히 `count`개의 행이 있는지 여부 |
| `AssertDatabaseEmpty(table)` | 테이블에 행이 없는지 여부 |
| `AssertModelExists(&model)` | ID로 찾은 모델의 행이 있는지 여부 |
| `AssertModelMissing(&model)` | 모델의 행이 없는지 여부 |

<!-- A `nil` value matches NULL. When `AssertDatabaseHas` fails, it shows the table's first rows, so you can see what your application wrote instead. -->
`nil`은 NULL과 일치합니다. `AssertDatabaseHas`가 실패하면 테이블의 첫 행들을 보여주므로 실제로 작성된 내용을 확인할 수 있습니다.

<!-- The assertions read your default database. If your application writes to a [named connection](database.md#using-more-than-one-database), such as audit rows in a `reporting` database, call `OnConnection` with the connection's name first: -->
단언은 기본 데이터베이스를 읽습니다. `reporting` 데이터베이스의 감사 행처럼 [named connection](database.md#using-more-than-one-database)에 기록한다면 먼저 연결 이름으로 `OnConnection`을 호출합니다.

```go
client.OnConnection("reporting").AssertDatabaseCount("audits", 1)
```

<!-- You may also load a model with `client.Context()` and check its fields yourself, which is often clearer for dates and computed values: -->
`client.Context()`로 모델을 로드하고 필드를 직접 확인할 수도 있습니다. 날짜나 계산한 값에는 이 방식이 더 명확할 때가 많습니다.

```go
imported, err := model.Find[models.Import](client.Context(), importID)
if err != nil {
	t.Fatal(err)
}

if imported.FailedAt == nil {
	t.Error("the import has no failed_at time")
}
```

<a name="fakes"></a>
<!-- ## Fakes -->
## Fakes

<!-- Instead of calling external APIs, sending real emails, or running external processes in your tests, Laravel provides fakes that record what your application sent so you can check it. Build the client first, then pass it to each fake's `New`, which installs the fake in that client's application and returns it. Once the request has run, check what it sent with the fake's own assertions: -->
Laravel은 테스트에서 실제 외부 API 호출, 이메일 전송, 외부 프로세스 실행 대신 애플리케이션이 보낸 내용을 기록하는 가짜 구현을 제공합니다. 먼저 클라이언트를 만들고 각 가짜 구현의 `New`에 전달합니다. 해당 애플리케이션에 가짜 구현을 설치하고 반환합니다. 요청 후에는 가짜 구현의 단언으로 전송 내용을 검사합니다.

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
각 하위 시스템 가이드에서 가짜 구현과 단언을 설명합니다.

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
일부 가짜 구현은 요청이 보내는 내용 대신 읽는 내용을 변경합니다. `laraveltest.FakeDisk("public")` 옵션은 [storage disks](filesystem.md#testing)를 임시 디렉터리로 바꾸고, `feature.Fake(client.Context(), features.NewAPI, true)`는 [feature flag](feature-flags.md#testing)를 지정한 값으로 고정합니다.

> [!NOTE]
> 애플리케이션은 종류마다 가짜 구현 하나만 보유하므로 같은 클라이언트에 같은 패키지의 `New`를 두 번 호출하면 테스트가 실패합니다. 첫 호출의 반환값을 보관하세요.

<a name="replacing-dependencies"></a>
<!-- ## Replacing dependencies -->
## Replacing dependencies

<!-- To test code that talks to an external system, such as a payment provider, replace the service your application uses with one that doesn't leave your process. Your handlers and jobs get their services from `services.From(ctx)`, which returns the services that `services.New` built for the application. Each test builds its own application, so a test may replace a service and has nothing to swap back afterwards. -->
결제 프로바이더 같은 외부 시스템과 통신하는 코드를 테스트하려면 애플리케이션 서비스를 프로세스 밖으로 나가지 않는 구현으로 바꿉니다. 핸들러와 잡은 `services.From(ctx)`로 서비스를 가져오며, 이는 `services.New`가 구성한 서비스를 반환합니다. 테스트마다 자체 애플리케이션을 만들므로 서비스를 바꾼 뒤 원복할 필요가 없습니다.

<!-- If the service sends its requests with Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients), fake them with `httpclienttest`, as [Fakes](#fakes) shows. For a client that makes its own requests, such as a provider's SDK, point it at a server your test starts. For example, say your `billing.Client` calls a provider at the address in its `BaseURL` field. This test starts a fake provider with the standard library's `httptest` package, and sets the `Billing` field of the services that `services.From(client.Context())` returns: -->
서비스가 Laravel의 [HTTP client](http-client.md#base-urls-and-reusable-clients)를 사용하면 [Fakes](#fakes)처럼 `httpclienttest`로 요청을 대체합니다. 프로바이더 SDK처럼 자체 요청을 보내는 클라이언트는 테스트에서 시작한 서버로 연결하세요. `billing.Client`가 `BaseURL`의 프로바이더 주소를 호출한다고 가정해 보겠습니다. 다음 테스트는 표준 라이브러리의 `httptest`로 가짜 프로바이더를 시작하고 `services.From(client.Context())`가 반환한 서비스의 `Billing` 필드를 설정합니다.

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
애플리케이션은 요청마다 서비스를 읽으므로 다음 요청에서 대체 구현을 사용합니다. 다른 서비스는 `services.New`가 구성한 상태를 유지합니다.

<!-- When a service is an interface, such as a `Geocoder` that finds the coordinates of an address, your fake can be a small type of its own that implements the interface. This fake returns fixed coordinates and records each address it's asked about, so the test never calls the real geocoding service: -->
주소 좌표를 찾는 `Geocoder`처럼 서비스가 인터페이스라면 이를 구현하는 작은 타입을 가짜 구현으로 만들 수 있습니다. 다음 가짜 구현은 고정 좌표를 반환하고 요청한 주소를 기록하므로 테스트에서 실제 지오코딩 서비스를 호출하지 않습니다.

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

> [!WARNING]
> 서비스를 사용하는 첫 요청 전에 대체하고, 요청 실행 중에는 변경하지 마세요.

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. For example, say your invitation links work for a day: -->
초대 만료처럼 나중에 일어날 일을 테스트하려면 기다리는 대신 애플리케이션 시간을 앞으로 이동합니다. 예를 들어 초대 링크가 하루 동안 유효하다고 가정해 보겠습니다.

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
`Travel`은 `time.Duration`만큼 시간을 앞으로 이동합니다. 이동 후에는 `TravelBack`을 호출할 때까지 시간이 멈춥니다. 각 메서드는 클라이언트를 반환하므로 뒤에 요청을 연결할 수 있습니다. 다음 메서드도 사용할 수 있습니다.

<!--
- `TravelTo(t)` travels to a `time.Time`. For a month or a year, add it to the current time, as in `client.TravelTo(client.Now().AddDate(0, 1, 0))`.
- `Now()` returns the application's current time, for building times that your application compares with its own, such as a post scheduled two hours from now: `client.Now().Add(2 * time.Hour)`.
- `Freeze()` stops time where it is.
- `FreezeSecond()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `TravelBack()` returns to the present.
-->
- `TravelTo(t)`는 지정한 `time.Time`으로 이동합니다. 한 달이나 1년을 더하려면 `client.TravelTo(client.Now().AddDate(0, 1, 0))`처럼 현재 시각에 더합니다.
- `Now()`는 애플리케이션의 현재 시각을 반환합니다. 두 시간 뒤에 게시할 글의 `client.Now().Add(2 * time.Hour)`처럼 애플리케이션이 자체 시각과 비교할 값을 만들 때 사용합니다.
- `Freeze()`는 현재 시각에서 시간을 멈춥니다.
- `FreezeSecond()`는 현재 초의 시작에서 멈춥니다. 데이터베이스가 초 단위로 저장한 시각과 테스트에서 정확히 비교할 수 있습니다.
- `TravelBack()`은 현재로 돌아옵니다.

<!-- Laravel reads the moved time wherever it checks a time, such as for sessions, cache values, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), delayed jobs, and model timestamps. Each test's application has its own clock, so tests running in parallel don't move each other's time. In your own code, read the time with [`date.Now(ctx)`](time.md#the-current-time) rather than `time.Now()`, so tests can move it. -->
Laravel은 세션, 캐시 값, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), 지연된 잡, 모델 타임스탬프 등 시간을 확인하는 모든 곳에서 이동한 시간을 읽습니다. 테스트마다 자체 시계가 있으므로 병렬 테스트가 서로의 시간을 바꾸지 않습니다. 자체 코드에서도 테스트로 시간을 이동할 수 있도록 `time.Now()` 대신 [`date.Now(ctx)`](time.md#the-current-time)를 사용하세요.

<a name="calling-your-code-directly"></a>
<!-- ## Calling your code directly -->
## Calling your code directly

<!-- Some code is easier to test by calling it directly than through a request, such as a listener, a model's hook, or a function that ranks posts. Call it as you would any Go function, and where it takes a context, pass `client.Context()`. That context carries the client's application, so your code reaches the same configuration, services, and fakes as the client's requests do, and its queries run in the client's transaction. -->
리스너, 모델 훅, 게시글 순위 함수 같은 코드는 요청보다 직접 호출로 테스트하는 편이 쉽습니다. 일반 Go 함수처럼 호출하고 컨텍스트가 필요하면 `client.Context()`를 전달합니다. 이 컨텍스트는 클라이언트의 애플리케이션을 담으므로 요청과 같은 설정, 서비스, 가짜 구현에 접근하며 쿼리도 클라이언트 트랜잭션에서 실행합니다.

<!-- For example, say your application has a `digest` package with a function that returns a user's most-voted posts: -->
예를 들어 `digest` 패키지에 특정 사용자의 최다 득표 게시글을 반환하는 함수가 있다고 가정해 보겠습니다.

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
다음 테스트는 게시글 두 개를 만든 뒤 클라이언트 컨텍스트로 함수를 호출합니다.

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

<!-- For code that reads the logged-in user with `auth.User`, take the context from a client that acts as the user: `client.ActingAs(&user).Context()`. To run one attempt of a queued job as a worker would, through its middleware, use `client.Attempt`, which the queues guide's section on [testing a job](queues.md#testing-a-job) covers. -->
`auth.User`로 로그인한 사용자를 읽는 코드에는 `client.ActingAs(&user).Context()`처럼 사용자로 동작하는 클라이언트의 컨텍스트를 사용합니다. 큐 잡을 미들웨어를 거쳐 워커처럼 한 번 실행하려면 `client.Attempt`를 사용하세요. 큐 가이드의 [testing a job](queues.md#testing-a-job)에서 설명합니다.

> [!NOTE]
> `t.Context()`나 `context.Background()` 대신 `client.Context()`를 전달하세요. 앞의 두 컨텍스트는 애플리케이션을 담지 않으므로 Laravel 함수가 패닉을 일으키며 전달할 컨텍스트를 알려줍니다.

<a name="testing-console-commands"></a>
<!-- ## Testing console commands -->
## Testing console commands

<!-- To run a [console command](console.md) in a test, call the client's `Command` with the command line as you'd type it after `laravel`. The command runs in the client's application and transaction, and Laravel captures its output and exit status for you to check: -->
테스트에서 [console command](console.md)를 실행하려면 `laravel` 뒤에 입력할 명령줄을 클라이언트의 `Command`에 전달합니다. 명령어는 클라이언트 애플리케이션과 트랜잭션에서 실행하며, 출력과 종료 상태를 Laravel이 캡처하여 확인할 수 있습니다.

```go
func TestStaleDraftsArePruned(t *testing.T) {
	client := tests.New(t)

	client.Command("posts:prune --days=30").
		AssertSuccessful().
		AssertErrorOutputContains("Deleted 2 drafts.")
}
```

<!-- Results from `Line` and `Table` go to standard output, so check them with `AssertOutputContains`. Messages from `Info`, `Success`, `Warn`, and `Error`, and the error that `Run` returns, go to standard error, so check them with `AssertErrorOutputContains`. You may also check that output is absent with `AssertOutputMissing`, `AssertErrorOutputMissing`, and `AssertNoOutput`. -->
`Line`과 `Table`의 결과는 표준 출력으로 보내므로 `AssertOutputContains`로 확인합니다. `Info`, `Success`, `Warn`, `Error` 메시지와 `Run`이 반환한 오류는 표준 오류로 보내므로 `AssertErrorOutputContains`로 확인합니다. `AssertOutputMissing`, `AssertErrorOutputMissing`, `AssertNoOutput`으로 출력이 없는지도 검사할 수 있습니다.

<!-- To answer a command's prompts, pass a `laraveltest.Answer` for each one, in the order the command asks: -->
명령어 프롬프트에 응답하려면 질문 순서대로 `laraveltest.Answer`를 하나씩 전달합니다.

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- To learn more, check out the console guide's section on [testing commands](console.md#testing-commands). -->
자세한 내용은 콘솔 가이드의 [testing commands](console.md#testing-commands) 절을 참고하세요.
