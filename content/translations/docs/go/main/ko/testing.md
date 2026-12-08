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
애플리케이션에 가하는 모든 변경은 수정하지 않은 페이지를 망가뜨릴 수 있으며, 테스트는 방문자보다 먼저 이를 발견합니다. Laravel 테스트는 서버를 시작하지 않고 애플리케이션 전체를 거쳐 요청을 보낸 다음 응답을 확인합니다. 예를 들어, 환영 페이지가 작동하는지 검증하는 테스트는 세 줄이면 됩니다:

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
`tests.New`는 애플리케이션을 구성하고 해당 애플리케이션의 클라이언트를 반환합니다. `Get`는 `GET` 요청을 보내고, `AssertOK`는 상태 코드가 `200`인지 확인합니다. 요청은 브라우저에서 보낸 요청과 마찬가지로 미들웨어, 라우팅, 오류 처리를 거칩니다. 핸들러가 [background work](context.md#background-work)를 시작하면 작업이 완료된 후 요청이 반환되므로, 테스트에서 수행된 작업을 확인할 수 있습니다. 요청을 보내는 테스트는 라우트, 미들웨어, 핸들러를 함께 확인하므로 대부분의 테스트는 이 예제와 같은 형태여야 합니다.

<a name="writing-tests"></a>
<!-- ## Writing tests -->
## Writing tests

<!-- Laravel tests are ordinary Go tests, so you run them with the tools you already use. A test is a function whose name starts with `Test`, in a file whose name ends in `_test.go`. -->
Laravel 테스트는 일반적인 Go 테스트이므로 이미 사용 중인 도구로 실행할 수 있습니다. 테스트는 이름이 `_test.go`로 끝나는 파일에 있는, 이름이 `Test`로 시작하는 함수입니다.

<!-- Your application's tests live in the `tests/feature` directory, in the `feature_test` package. New applications start with one test file, `tests/feature/welcome_test.go`, which checks the welcome page. Add a file beside it for each part of your application, such as `posts_test.go` for your posts. Each test builds your application with `tests.New`, which `tests/tests.go` defines: -->
애플리케이션의 테스트는 `tests/feature` 디렉터리의 `feature_test` 패키지에 있습니다. 새 애플리케이션은 환영 페이지를 확인하는 테스트 파일인 `tests/feature/welcome_test.go` 하나로 시작합니다. 게시물용 `posts_test.go`처럼 애플리케이션의 각 부분에 해당하는 파일을 그 옆에 추가하세요. 각 테스트는 `tests/tests.go`에 정의된 `tests.New`로 애플리케이션을 구성합니다:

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
`laraveltest.New`는 `main.go`와 마찬가지로 [`bootstrap.Options`](structure.md#the-bootstrap-directory)를 바탕으로 [services](structure.md#the-services-directory)를 포함하여 애플리케이션을 구성합니다. `with`의 각 옵션은 [`laraveltest.FakeDisk`](filesystem.md#testing)처럼 하나의 테스트에 맞게 애플리케이션을 변경합니다. 애플리케이션의 `tests.New`는 [`RefreshDatabase`](#refreshing-the-database)를 추가하므로 모든 테스트에 별도의 데이터베이스가 제공됩니다. 모든 테스트에 필요한 것은 `tests.New`에 두어 각 테스트에서는 변경할 것만 지정하도록 하세요.

<!-- Tests of your jobs, listeners, and commands use `tests.New` too, so they belong in `tests/feature` as well. Only a test that doesn't need the application sits beside the code it tests, as [Testing without the application](#testing-without-the-application) shows. -->
작업, 리스너, 명령어의 테스트도 `tests.New`를 사용하므로 이들 역시 `tests/feature`에 둡니다. [Testing without the application](#testing-without-the-application)에서 보여 주듯이, 애플리케이션이 필요하지 않은 테스트만 테스트 대상 코드 옆에 둡니다.

<!-- Each call to `tests.New` builds a new application. Tests share no sessions, cookies, or configuration, so one test can't change what another sees, and tests may run in parallel with `t.Parallel()`. -->
`tests.New`를 호출할 때마다 새 애플리케이션이 구성됩니다. 테스트는 세션, 쿠키, 설정을 공유하지 않으므로 한 테스트가 다른 테스트에서 보는 것을 변경할 수 없으며, `t.Parallel()`로 테스트를 병렬 실행할 수 있습니다.

<!-- When an assertion fails, it reports the failure on the test, with what it expected and the response it got, and the test carries on. Each assertion returns the response, so you may chain them: -->
어설션이 실패하면 기대한 내용과 실제로 받은 응답을 함께 테스트에 실패로 보고하며, 테스트는 계속 진행됩니다. 각 어설션은 응답을 반환하므로 연이어 호출할 수 있습니다:

```go
client.Get("/").AssertOK().AssertSee("Laravel").AssertHeader("Content-Type", "text/html; charset=utf-8")
```

<!-- For a check that has no assertion, read the response's `Status`, `Header`, and `Body` fields and report with `t.Errorf`, as in any Go test. -->
어설션이 없는 항목을 검사하려면 다른 Go 테스트에서처럼 응답의 `Status`, `Header`, `Body` 필드를 읽고 `t.Errorf`로 결과를 보고하세요.

<a name="running-tests"></a>
<!-- ### Running tests -->
### Running tests

<!-- Run your tests with Go's test runner: -->
Go의 테스트 러너로 테스트를 실행하세요:

```shell
go test ./...
```

<!-- To run one test, name its package and pass a pattern that matches the test's name: -->
테스트 하나를 실행하려면 해당 패키지를 지정하고 테스트 이름과 일치하는 패턴을 전달하세요:

```shell
go test ./tests/feature -run TestTheWelcomePageRenders
```

<!-- The application under test logs to the test, so a failing test shows each request it sent and each error the application reported. Pass `-v` to see the log of passing tests too. -->
테스트 대상 애플리케이션은 테스트에 로그를 기록하므로, 실패한 테스트에는 전송한 각 요청과 애플리케이션이 보고한 각 오류가 표시됩니다. 통과한 테스트의 로그도 보려면 `-v`를 전달하세요.

<!-- Add `-race` on your CI server. It runs your tests with Go's race detector, which finds handlers that share data without a lock. -->
CI 서버에서는 `-race`를 추가하세요. 이 옵션은 잠금 없이 데이터를 공유하는 핸들러를 찾아내는 Go의 경쟁 상태 감지기를 사용하여 테스트를 실행합니다.

<a name="configuring-your-tests"></a>
<!-- ## Configuring your tests -->
## Configuring your tests

<!-- A test shouldn't depend on the machine it runs on, so the application under test ignores your `.env` file and the process's environment. It uses the configuration that `laraveltest.Config()` returns: -->
테스트는 실행되는 머신에 의존해서는 안 되므로, 테스트 대상 애플리케이션은 `.env` 파일과 프로세스의 환경을 무시합니다. 대신 `laraveltest.Config()`이 반환하는 설정을 사용합니다:

<!--
- The [environment](configuration.md#determining-the-current-environment) is `testing`.
- [Debug mode](errors.md#debug-mode) is on, so an error response describes the error.
- The [encryption key](encryption.md#configuration) is a new random one.
- [Sessions](session.md#configuration) and [feature flag](feature-flags.md) values are kept in memory.
- [Passwords](hashing.md) are hashed with bcrypt's fewest rounds, so tests that log users in stay fast.
-->
- [environment](configuration.md#determining-the-current-environment)은 `testing`입니다.
- [Debug mode](errors.md#debug-mode)가 켜져 있으므로 오류 응답에 오류에 대한 설명이 포함됩니다.
- [encryption key](encryption.md#configuration)는 새로 생성된 무작위 값입니다.
- [Sessions](session.md#configuration) 및 [feature flag](feature-flags.md) 값은 메모리에 보관됩니다.
- [Passwords](hashing.md)는 bcrypt의 최소 라운드 수로 해시되므로 사용자를 로그인시키는 테스트도 빠르게 실행됩니다.

<!-- To test with another setting, take that configuration, change it, and pass it in the options. This test checks a page with debug mode off, as production runs: -->
다른 설정으로 테스트하려면 해당 구성을 가져와 수정한 다음 옵션으로 전달하세요. 이 테스트는 프로덕션에서 실행할 때처럼 디버그 모드를 끈 상태로 페이지를 확인합니다:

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
[Packages](packages.md)은 테스트에서 빈 환경으로부터 설정을 읽습니다. 값을 지정하려면 [Testing packages](packages.md#testing-packages)에 나와 있는 것처럼 `laraveltest.Env`을 `tests.New`에 전달하세요.

<!-- Settings of [your own](configuration.md#your-own-settings) come from the same empty environment, so they get their fallbacks. [Replacing dependencies](#replacing-dependencies) shows how to give them values. -->
[your own](configuration.md#your-own-settings)의 설정도 동일한 빈 환경에서 가져오므로 대체 값이 적용됩니다. [Replacing dependencies](#replacing-dependencies)에서는 이러한 설정에 값을 지정하는 방법을 보여 줍니다.

<a name="making-requests"></a>
<!-- ## Making requests -->
## Making requests

<!-- The client has a method for each HTTP method. Each takes a path, which may include a query string, and returns the response: -->
클라이언트에는 각 HTTP 메서드에 대응하는 메서드가 있습니다. 각 메서드는 쿼리 문자열을 포함할 수 있는 경로를 받아 응답을 반환합니다:

```go
client.Get("/users?page=2")
client.Post("/users", url.Values{"name": {"Taylor"}})
client.Put("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Patch("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Delete("/users/1")
```

<!-- `Head` sends a `HEAD` request. For anything else, such as an `OPTIONS` request or a body in another format, build an `*http.Request` with `httptest.NewRequest` and send it with `client.Do`. -->
`Head`은 `HEAD` 요청을 보냅니다. `OPTIONS` 요청이나 다른 형식의 본문 등 그 외의 경우에는 `httptest.NewRequest`로 `*http.Request`을 만들고 `client.Do`로 보내세요.

<a name="customizing-request-headers"></a>
<!-- ### Customizing request headers -->
### Customizing request headers

<!-- `WithHeader` returns a client that sends a header with every request: -->
`WithHeader`은 모든 요청에 헤더를 함께 보내는 클라이언트를 반환합니다:

```go
client := tests.New(t).WithHeader("Authorization", "Bearer test-token")

client.GetJSON("/api/user").AssertOK()
```

<!-- The new client shares its cookies with the client it came from, so you may add a header for a single request without losing the session: -->
새 클라이언트는 자신이 파생된 원래 클라이언트와 쿠키를 공유하므로 세션을 잃지 않고 단일 요청에 헤더를 추가할 수 있습니다:

```go
client.WithHeader("X-Requested-With", "XMLHttpRequest").Get("/notifications").AssertOK()
```

<!-- The client sends `Sec-Fetch-Site: same-origin` with each request, as a browser does for your own pages, so its requests pass [CSRF protection](csrf.md#testing) without a token. -->
클라이언트는 브라우저가 자체 페이지에 요청을 보낼 때처럼 각 요청에 `Sec-Fetch-Site: same-origin`을 함께 보내므로, 요청이 토큰 없이 [CSRF protection](csrf.md#testing)을 통과합니다.

<!-- Requests come from the address `192.0.2.1`. To send them from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `WithIP`: -->
요청은 `192.0.2.1` 주소에서 전송됩니다. [trusted proxies](middleware.md#trusting-proxies) 또는 [rate limits](rate-limiting.md#testing)을 테스트할 때처럼 다른 IP 주소에서 요청을 보내려면 `WithIP`을 사용하세요:

```go
client.WithIP("203.0.113.7").Get("/").AssertOK()
```

<a name="sending-input"></a>
<!-- ### Sending input -->
### Sending input

<!-- `Post`, `Put`, and `Patch` send a form, as a browser submits one. The form is a `url.Values`, the standard library's type for form fields: -->
`Post`, `Put`, `Patch`는 브라우저가 폼을 제출하는 방식으로 폼을 전송합니다. 폼은 표준 라이브러리의 폼 필드용 타입인 `url.Values`입니다:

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
입력을 보내지 않으려면 `nil`을 전달하세요.

<!-- `PostJSON`, `PutJSON`, and `PatchJSON` send a value encoded as JSON, which [Testing JSON APIs](#testing-json-apis) covers. -->
`PostJSON`, `PutJSON`, `PatchJSON`는 JSON으로 인코딩된 값을 전송하며, 이에 대해서는 [Testing JSON APIs](#testing-json-apis)에서 다룹니다.

<!-- `Upload` sends a multipart form in a `POST` request, with any fields and files you give it. A `webtest.File` names the form field, the file, and the file's content: -->
`Upload`는 전달받은 필드와 파일을 포함한 멀티파트 폼을 `POST` 요청으로 전송합니다. `webtest.File`는 폼 필드, 파일, 파일 내용을 지정합니다:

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
직접 준비한 파일 없이 크기 제한이나 이미지 업로드를 테스트하려면 해당 크기의 파일인 `webtest.FakeFile(field, name, kilobytes)` 또는 해당 가로세로 크기의 PNG인 `webtest.FakeImage(field, name, width, height)`을 사용하세요:

```go
client.Upload("/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 640, 480)).
	AssertRedirect("/profile")

client.Upload("/documents", nil, webtest.FakeFile("document", "report.pdf", 6000)).
	AssertInvalid("document")
```

<!-- A fake file holds only zeros, so rules that check what a file contains, such as `rule.Image` and `rule.Mimes`, reject it. -->
가짜 파일에는 0만 들어 있으므로, `rule.Image` 및 `rule.Mimes`처럼 파일 내용을 확인하는 규칙은 이 파일을 거부합니다.

<a name="cookies-and-sessions"></a>
<!-- ### Cookies and sessions -->
### Cookies and sessions

<!-- The client keeps the cookies it receives and sends them with its later requests, as a browser does. One test can follow a visitor across several requests, with the session carried between them: -->
클라이언트는 브라우저처럼 수신한 쿠키를 보관하고 이후 요청에 함께 전송합니다. 하나의 테스트에서 여러 요청에 걸친 방문자의 흐름을 따라갈 수 있으며, 요청 간에 세션이 유지됩니다:

```go
func TestTheCartRemembersItsItems(t *testing.T) {
	client := tests.New(t)

	client.Post("/cart", url.Values{"product": {"42"}}).AssertRedirect("/cart")

	client.Get("/cart").AssertOK().AssertSee("1 item")
}
```

<!-- Every test starts with no session. To test a page that needs something in the session, send the request that puts it there first, as the test above does, or start the session with [`WithSession`](session.md#testing). -->
모든 테스트는 세션 없이 시작합니다. 세션에 특정 데이터가 필요한 페이지를 테스트하려면 위 테스트처럼 먼저 해당 데이터를 세션에 저장하는 요청을 보내거나, [`WithSession`](session.md#testing)로 세션을 시작하세요.

<!-- `AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, including the [flash data](session.md#flash-data) for the next request: -->
`AssertSessionHas`와 `AssertSessionMissing`는 다음 요청을 위한 [flash data](session.md#flash-data)를 포함하여 요청이 끝난 뒤의 세션 상태를 확인합니다:

```go
client.Post("/cart", url.Values{"product": {"42"}}).
	AssertSessionHas("cart.items", []any{"42"}).
	AssertSessionHas("status", "Added to your cart.")
```

<!-- `WithCookie` returns a client that also sends a cookie of your choosing, and shares the session with the client it came from. Give it the plain value, even when the route [encrypts its cookies](cookies.md#cookies-and-encryption). `AssertCookie` checks a cookie's value as your application set it, before encryption: -->
`WithCookie`는 원하는 쿠키도 함께 전송하고 원래 클라이언트와 세션을 공유하는 클라이언트를 반환합니다. 라우트가 [encrypts its cookies](cookies.md#cookies-and-encryption)하더라도 암호화되지 않은 값을 전달하세요. `AssertCookie`는 암호화되기 전, 애플리케이션에서 설정한 그대로의 쿠키 값을 확인합니다:

```go
client.WithCookie("theme", "dark").Get("/settings").AssertSee("Dark mode")

client.Post("/settings", url.Values{"theme": {"light"}}).AssertCookie("theme", "light")
```

<!-- A client acts as one browser. Every client you make from it with `WithHeader`, `From`, or `ActingAs` shares its cookies, and so shares its session. To follow a second visitor, or the same user on a second device, call `NewBrowser`. It returns a client of the same application, with the same database, clock, and fakes, but with a cookie jar of its own. For example, this test checks that changing a password logs the user out on their other devices: -->
클라이언트 하나는 브라우저 하나처럼 동작합니다. 이 클라이언트에서 `WithHeader`, `From` 또는 `ActingAs`로 만든 모든 클라이언트는 쿠키를 공유하므로 세션도 공유합니다. 두 번째 방문자나 다른 기기에서 접속한 동일한 사용자의 동작을 이어서 테스트하려면 `NewBrowser`를 호출하세요. 같은 애플리케이션에서 같은 데이터베이스, 시계, 페이크를 사용하지만 자체 쿠키 저장소를 가진 클라이언트를 반환합니다. 예를 들어 다음 테스트는 비밀번호를 변경하면 사용자의 다른 기기에서 로그아웃되는지 확인합니다:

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
`tests.New`를 두 번째로 호출해도 두 번째 브라우저가 만들어지지는 않습니다. 자체 암호화 키, 데이터베이스 트랜잭션, 시계를 가진 별도의 애플리케이션을 만듭니다.

<a name="acting-as-a-user"></a>
<!-- ### Acting as a user -->
### Acting as a user

<!-- Most pages of an application are for logged-in users, such as a dashboard. To send a request as a user, create one with a [factory](#refreshing-the-database) and pass it to `ActingAs`, which returns a client whose requests are that user's: -->
대시보드처럼 애플리케이션의 대부분 페이지는 로그인한 사용자를 위한 것입니다. 사용자로서 요청을 보내려면 [factory](#refreshing-the-database)로 사용자를 만들고 `ActingAs`에 전달하세요. 그러면 해당 사용자로서 요청을 보내는 클라이언트가 반환됩니다:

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
로그인 폼을 제출한 뒤처럼 요청 후에 누가 로그인되어 있는지 확인하려면 `AssertAuthenticated`, `AssertAuthenticatedAs(&user)` 또는 `AssertGuest`를 사용하세요. 이들은 요청이 끝난 뒤의 세션을 읽으므로, 핸들러에서 사용자를 로그인시키지 않는 한 `ActingAs`로 보낸 요청은 게스트의 요청으로 간주됩니다:

```go
client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
	AssertRedirect("/dashboard").
	AssertAuthenticatedAs(&user)

client.NewBrowser().Post("/login", url.Values{"email": {user.Email}, "password": {"wrong"}}).
	AssertGuest()
```

<!-- To learn more, check out the authentication guide's section on [testing](authentication.md#testing). -->
자세한 내용은 인증 가이드의 [testing](authentication.md#testing) 섹션을 참고하세요.

<a name="following-redirects"></a>
<!-- ### Following redirects -->
### Following redirects

<!-- A form usually answers with a redirect, and the visitor sees the page the redirect leads to. The client follows redirects as a browser does, so one request checks both steps. `AssertRedirect` checks where the request you sent redirected, and the assertions after it check the page the visitor lands on, including its [flash message](session.md#flash-data): -->
폼은 보통 리디렉션으로 응답하며, 방문자는 리디렉션이 연결하는 페이지를 보게 됩니다. 클라이언트는 브라우저처럼 리디렉션을 따라가므로 요청 하나로 두 단계를 모두 확인할 수 있습니다. `AssertRedirect`는 보낸 요청이 어디로 리디렉션되었는지 확인하고, 그 뒤의 어설션은 [flash message](session.md#flash-data)를 포함하여 방문자가 도착한 페이지를 확인합니다:

```go
client.Post("/login", url.Values{"email": {"taylor@laravel.com"}, "password": {"secret"}}).
	AssertRedirect("/dashboard").
	AssertOK().
	AssertSee("Welcome back, Taylor")
```

<!-- `AssertInvalid`, `AssertSessionHas`, and `AssertSessionMissing` read the session as the request you sent left it, before the client followed its redirect, so they still see the errors and data it flashed. The response's `Redirects` field holds each redirect the client followed, in order. -->
`AssertInvalid`, `AssertSessionHas`, `AssertSessionMissing`는 클라이언트가 리디렉션을 따라가기 전, 보낸 요청이 남긴 상태의 세션을 읽으므로 요청이 플래시한 오류와 데이터를 여전히 확인할 수 있습니다. 응답의 `Redirects` 필드에는 클라이언트가 따라간 각 리디렉션이 순서대로 저장됩니다.

<!-- The client follows redirects to paths on your application, and returns a redirect to another site, such as a payment provider's checkout, as it is. To check a redirect's own status or headers, send the request with `WithoutRedirects`: -->
클라이언트는 애플리케이션 내 경로로 향하는 리디렉션을 따라가며, 결제 서비스 제공업체의 결제 페이지처럼 다른 사이트로 향하는 리디렉션은 그대로 반환합니다. 리디렉션 자체의 상태나 헤더를 확인하려면 `WithoutRedirects`를 사용하여 요청을 보내세요:

```go
client.WithoutRedirects().Post("/posts", form).
	AssertFound().
	AssertHeader("Location", "/posts/1")
```

<!-- To check that a redirect goes to a named route, use `AssertRedirectToRoute` with the route's name and parameters, as [`urls.Route`](urls.md) takes them. `AssertRedirectToSignedRoute` also checks that the URL has a valid [signature](urls.md#signed-urls) that hasn't expired: -->
리디렉션이 이름이 지정된 라우트로 향하는지 확인하려면 [`urls.Route`](urls.md)가 받는 것과 같은 방식으로 라우트 이름과 매개변수를 `AssertRedirectToRoute`에 전달하세요. `AssertRedirectToSignedRoute`는 URL에 만료되지 않은 유효한 [signature](urls.md#signed-urls)가 있는지도 확인합니다:

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirectToRoute("posts.show", "post", 1)

client.Post("/invitations", form).AssertRedirectToSignedRoute("invitations.accept", "invitation", 7)
```

<a name="redirecting-back"></a>
<!-- ### Redirecting back -->
### Redirecting back

<!-- A form that fails validation sends the browser back to the page it came from, with the errors and the input it sent. The test client doesn't know which page that was until you tell it, so send the request `From` the page, then check the redirect with `AssertRedirectBackWithErrors`: -->
유효성 검사에 실패한 폼은 오류 및 전송한 입력값과 함께 브라우저를 이전 페이지로 돌려보냅니다. 테스트 클라이언트는 알려주기 전까지 그 페이지가 어디인지 모르므로, `From`로 해당 페이지를 지정하여 요청을 보낸 다음 `AssertRedirectBackWithErrors`로 리디렉션을 확인하세요:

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
`From`는 요청의 `Referer` 헤더를 설정합니다. `AssertRedirectBack`는 리디렉션만 확인하고, `AssertRedirectBackWithoutErrors`는 유효성 검사를 통과했는지도 확인합니다. `AssertSessionHasInput`는 다음 페이지의 폼에 표시되는 [old input](validation.md#errors-and-old-input)를 확인하며, 비밀번호 필드는 절대 플래시되지 않습니다.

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
| 어설션 | 검사 항목 |
| --- | --- |
| `AssertStatus(status)` | 상태 코드. |
| `AssertOK()`, `AssertCreated()`, `AssertAccepted()` | `200`, `201` 또는 `202`. |
| `AssertNoContent()` | 본문이 비어 있는 `204`. |
| `AssertSuccessful()`, `AssertClientError()`, `AssertServerError()` | `2xx`, `4xx` 또는 `5xx` 중 하나. |
| `AssertBadRequest()`, `AssertUnauthorized()`, `AssertPaymentRequired()`, `AssertForbidden()`, `AssertNotFound()` | `400`, `401`, `402`, `403` 또는 `404`. |
| `AssertMethodNotAllowed()`, `AssertNotAcceptable()`, `AssertRequestTimeout()`, `AssertConflict()`, `AssertGone()` | `405`, `406`, `408`, `409` 또는 `410`. |
| `AssertUnsupportedMediaType()`, `AssertUnprocessable()`, `AssertFailedDependency()`, `AssertTooManyRequests()` | `415`, `422`, `424` 또는 `429`. |
| `AssertInternalServerError()`, `AssertServiceUnavailable()` | `500` 또는 `503`. |
| `AssertMovedPermanently()`, `AssertFound()`, `AssertNotModified()`, `AssertTemporaryRedirect()`, `AssertPermanentRedirect()` | [without following redirects](#following-redirects)에서만 볼 수 있는 `301`, `302`, `304`, `307` 또는 `308`. |
| `AssertRedirect(location)`, `AssertRedirectContains(text)` | 보낸 요청이 해당 경로나 URL 또는 해당 텍스트가 포함된 위치로 리디렉션되었는지 확인합니다. |
| `AssertRedirectToRoute(name, params...)`, `AssertRedirectToSignedRoute(name, params...)` | 이름이 지정된 라우트 또는 해당 라우트의 유효한 [signed URL](urls.md#signed-urls)(으)로의 리디렉션. |
| `AssertRedirectBack()`, `AssertRedirectBackWithErrors(fields...)`, `AssertRedirectBackWithoutErrors()` | 요청이 온 [from](#redirecting-back) 페이지로의 리디렉션. |
| `AssertInvalid(fields...)` | 각 필드에 오류가 발생하여 유효성 검사에 실패했는지 확인: `422` 또는 오류를 플래시 데이터로 저장한 리디렉션. |
| `AssertInvalidMessage(field, text)` | 메시지에 해당 텍스트가 포함된 필드의 유효성 검사 오류. |
| `AssertInvalidIn`, `AssertInvalidMessageIn`, `AssertValidIn` | 오류를 [named bag](validation.md#pages-with-several-forms)에 넣는 폼에 대해 동일한 검사를 수행합니다. |
| `AssertValid(fields...)` | 유효성 검사를 통과했거나 어떤 필드에도 오류가 없습니다. |
| `AssertHeader(key, value)`, `AssertHeaderContains(key, text)` | 헤더의 값 또는 그 일부. |
| `AssertHeaderPresent(key)`, `AssertHeaderMissing(key)` | 응답에 해당 헤더가 있는지 또는 없는지 확인합니다. |
| `AssertDownload(name)` | 응답이 해당 이름의 파일을 다운로드하는지 확인합니다. |
| `AssertSee(text)`, `AssertDontSee(text)` | 본문에 원문 그대로의 텍스트 또는 템플릿에서 이스케이프한 텍스트가 포함되어 있는지 또는 포함되어 있지 않은지 확인합니다. |
| `AssertSeeInOrder(texts...)` | 본문에 텍스트가 순서대로 포함되어 있는지 확인합니다. |
| `AssertSeeHTML(markup)`, `AssertDontSeeHTML(markup)` | 본문에 작성된 그대로의 마크업이 포함되어 있는지, 또는 포함되어 있지 않은지 확인합니다. |
| `AssertRenders(name, data)` | 본문이 [Testing views](views.md#testing-views)의 설명대로 해당 데이터를 포함하고 응답의 요청으로 렌더링된 뷰인지 확인합니다. |
| `AssertViewIs(name)`, `AssertViewHas(path, want)` | 응답이 렌더링한 [view](views.md#testing-views) 및 해당 데이터. |
| `AssertViewWhere(path, check)` | 뷰 데이터의 값이 사용자가 지정한 검사를 통과하는지 확인합니다. |
| `AssertViewPresent(path)`, `AssertViewMissing(path)` | 뷰의 데이터에서 해당 경로에 값이 있거나 아무것도 없는지 확인합니다. |
| `AssertJSON(want)` 및 기타 JSON 검증 | [Testing JSON APIs](#testing-json-apis)에 설명된 JSON 본문. |
| `AssertCookie(name, value)` | 응답에서 설정하는 쿠키의 값. |
| `AssertCookiePresent(name)` | 응답이 값에 관계없이 해당 쿠키를 설정하는지 확인합니다. |
| `AssertCookieExpired(name)` | 응답이 브라우저에서 쿠키를 제거하는지 확인합니다. |
| `AssertCookieMissing(name)` | 응답이 쿠키를 설정하지도 삭제하지도 않는지 확인합니다. |
| `AssertSessionHas(key, want)`, `AssertSessionMissing(key)` | 세션의 특정 키에 있는 값 또는 해당 키에 아무것도 없는지 확인합니다. |
| `AssertSessionPresent(key)`, `AssertSessionWhere(key, check)` | 세션의 해당 키에 값이 있거나, 그 값이 지정한 검사를 통과하는지 확인합니다. |
| `AssertSessionHasInput(key, want)`, `AssertSessionMissingInput(key)` | 다음 페이지용으로 플래시된 [old input](#redirecting-back). |
| `AssertAuthenticated()`, `AssertAuthenticatedAs(&user)`, `AssertGuest()` | 세션에 [logged in](authentication.md#testing)이 있는 사람. |
| `AssertError(target)`, `AssertErrorWhere(check)` | 응답을 렌더링하는 데 사용된 [error](#testing-errors). |
| `AssertReported(target)`, `AssertReportedWhere(check)`, `AssertNotReported(target)`, `AssertNothingReported()` | 요청에서 보고한 오류. |

<!-- The assertions with a `check` take a function, and Laravel reads the value as that function's argument type, such as `func(items []int) bool`. -->
`check`가 있는 어설션은 함수를 받으며, Laravel은 `func(items []int) bool`처럼 해당 함수의 인수 타입으로 값을 읽습니다.

<!-- To check an Inertia page, a view's data, or a page's head metadata, use the assertions in [Testing Inertia pages](#testing-inertia-pages), [Testing views](#testing-views), and [Testing head metadata](#testing-head-metadata). -->
Inertia 페이지, 뷰의 데이터 또는 페이지의 head 메타데이터를 확인하려면 [Testing Inertia pages](#testing-inertia-pages), [Testing views](#testing-views), [Testing head metadata](#testing-head-metadata)의 어설션을 사용하세요.

<!-- The response also carries the request as your application saw it, in its `Request` field. Use it to check what no assertion covers, such as which route answered: -->
응답의 `Request` 필드에는 애플리케이션이 받은 요청도 담겨 있습니다. 어떤 라우트가 응답했는지처럼 어설션으로 확인할 수 없는 내용을 확인할 때 사용하세요:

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
`GetJSON`는 JSON 응답을 요청하는 `GET` 요청을 보냅니다. `PostJSON`, `PutJSON`, `PatchJSON`도 같은 방식으로 동작하며, 제공한 값을 JSON 본문으로 보냅니다. 이 값은 구조체나 맵처럼 JSON으로 인코딩할 수 있는 어떤 값이든 가능합니다:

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
`AssertJSON`는 본문에 값이 포함되어 있는지 확인합니다. 본문에는 해당 값에 명시되지 않은 키가 있을 수 있고, 리스트에는 제공한 항목 뒤에 더 많은 항목이 있을 수 있으므로, 타임스탬프 같은 필드가 응답에 추가되어도 검사를 통과합니다. 객체의 키 순서는 중요하지 않습니다:

```go
client.GetJSON("/api/users").AssertOK().AssertJSON(map[string]any{
	"data": []any{map[string]any{"name": "Taylor"}, map[string]any{"name": "Abigail"}},
})
```

<!-- A failure names where the JSON first differs, such as `data.1.name`. To check the whole body, with no other keys or items, use `AssertExactJSON`. `AssertSimilarJSON` is the same, but accepts lists in any order. -->
실패하면 `data.1.name`처럼 JSON에서 처음으로 다른 부분의 위치를 알려 줍니다. 다른 키나 항목 없이 본문 전체를 확인하려면 `AssertExactJSON`를 사용하세요. `AssertSimilarJSON`도 동일하지만 리스트의 순서는 상관하지 않습니다.

<!-- `AssertJSONPath` checks one value and ignores the rest of the body. The path's segments are object keys and list indexes, joined by dots, so `0.name` reads the first item's name from a body that is a list. `AssertJSONCount` counts the items of the list or object at a path, and the path `""` counts the body itself: -->
`AssertJSONPath`는 하나의 값을 확인하고 본문의 나머지는 무시합니다. 경로의 각 부분은 객체 키와 리스트 인덱스이며 점으로 연결됩니다. 따라서 `0.name`는 리스트 형태의 본문에서 첫 번째 항목의 이름을 읽습니다. `AssertJSONCount`는 경로에 있는 리스트나 객체의 항목 수를 세며, 경로가 `""`이면 본문 자체의 항목 수를 셉니다:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPath("data.0.name", "Taylor").
	AssertJSONCount("data", 2)
```

<!-- To check a value with your own code, use `AssertJSONPathWhere`, whose function's argument type is the type to read the value as. To check that a path has no value, use `AssertJSONMissingPath`: -->
직접 작성한 코드로 값을 확인하려면 `AssertJSONPathWhere`를 사용하세요. 이때 함수의 인수 타입이 값을 읽을 타입이 됩니다. 경로에 값이 없는지 확인하려면 `AssertJSONMissingPath`를 사용하세요:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPathWhere("meta.total", func(total int) bool { return total >= 2 }).
	AssertJSONMissingPath("data.0.password")
```

<!-- A key with dots in it can't be part of a path, because the dots split it. The keys of a `422`'s `errors` object are like this, such as `items.0.quantity`. Check those with `AssertInvalidMessage`, described below. For other keys like these, read the object that holds them with `AssertJSONPathWhere`: -->
점이 포함된 키는 점을 기준으로 분리되므로 경로의 일부가 될 수 없습니다. `422`의 `errors` 객체에 있는 키가 이런 형태이며, `items.0.quantity`가 그 예입니다. 이런 키는 아래에서 설명하는 `AssertInvalidMessage`로 확인하세요. 이와 비슷한 다른 키는 `AssertJSONPathWhere`로 해당 키를 담고 있는 객체를 읽으세요:

```go
res.AssertJSONPathWhere("errors", func(errors map[string][]string) bool {
	return slices.Contains(errors["items.0.quantity"], "The items.0.quantity field must be at least 1.")
})
```

<!-- `AssertJSON` matches from the top of the body. To find a value anywhere in it, such as one user in a list, use `AssertJSONFragment`. `AssertJSONMissing` checks that the value appears nowhere: -->
`AssertJSON`는 본문의 최상위부터 일치 여부를 확인합니다. 목록의 사용자 한 명처럼 본문 내 어느 위치에든 있는 값을 찾으려면 `AssertJSONFragment`를 사용하세요. `AssertJSONMissing`는 해당 값이 어디에도 나타나지 않는지 확인합니다:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONFragment(map[string]any{"name": "Taylor", "role": "admin"}).
	AssertJSONMissing(map[string]any{"name": "Jess"})
```

<!-- To check the shape of a response without its values, use `AssertJSONStructure`. A list names keys, a map names keys with the structure of their values, and the key `*` gives the structure of every item in a list: -->
값을 확인하지 않고 응답의 형태를 확인하려면 `AssertJSONStructure`를 사용하세요. 목록은 키를 지정하고, 맵은 키와 해당 값의 구조를 지정하며, `*` 키는 목록의 모든 항목에 대한 구조를 지정합니다:

```go
client.GetJSON("/api/users").AssertOK().AssertJSONStructure(map[string]any{
	"data": map[string]any{"*": []any{"id", "name", map[string]any{"team": []any{"id", "name"}}}},
	"meta": []any{"total"},
})
```

<!-- `AssertExactJSONStructure` also fails when the body has a key the structure doesn't name. -->
`AssertExactJSONStructure`는 본문에 구조에서 지정하지 않은 키가 있는 경우에도 실패합니다.

<!-- To work with the body as your own type, decode it with `JSON`, which fails the test when the body isn't valid JSON for that type. A field matches the key with exactly its name, so give each field a `json` tag: -->
본문을 직접 정의한 타입으로 다루려면 `JSON`로 디코딩하세요. 본문이 해당 타입에 유효한 JSON이 아니면 테스트가 실패합니다. 필드는 이름이 정확히 같은 키와 일치하므로 각 필드에 `json` 태그를 지정하세요:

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
`AssertInvalid`는 애플리케이션이 입력을 거부하고 지정한 각 필드에 대해 오류를 보고했는지 확인합니다. 오류는 `422`의 JSON에서 읽거나, 폼이 되돌아온 경우 세션에서 읽습니다. `AssertInvalidMessage`는 필드의 메시지 중 하나에 특정 텍스트가 포함되어 있는지 확인하고, `AssertValid`는 `AssertInvalid`의 반대 조건을 확인합니다:

```go
client.PostJSON("/api/users", map[string]any{"name": ""}).
	AssertInvalid("name", "email").
	AssertInvalidMessage("email", "The email field is required.")
```

<a name="fluent-json-assertions"></a>
<!-- ### Fluent JSON assertions -->
### Fluent JSON assertions

<!-- An API response often grows a field nobody meant to send, such as a password hash. `AssertJSONMatches` gives a function of yours the body as a `*webtest.JSON`, and fails unless the function checks every key, so a new key fails your test until you check it: -->
API 응답에는 비밀번호 해시처럼 아무도 전송할 의도가 없었던 필드가 추가되는 일이 종종 있습니다. `AssertJSONMatches`는 작성한 함수에 본문을 `*webtest.JSON`로 전달하고, 함수가 모든 키를 확인하지 않으면 실패합니다. 따라서 새 키가 추가되면 그 키를 확인할 때까지 테스트가 실패합니다:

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
`Scope`는 특정 경로의 객체나 목록을 그 위치에서 시작하는 경로로 확인하며, 내부에도 같은 규칙이 적용됩니다. 확인하지 않는 키를 허용하려면 `Etc`를 호출하세요. 목록의 경우 `First`는 첫 번째 항목을 확인하고 `Each`는 모든 항목을 확인합니다:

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
| 메서드 | 확인하는 내용 |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | 경로에 값이 있는지, 경로 중 하나에 값이 있는지, 또는 경로에 값이 없는지 확인합니다. |
| `Equals(path, want)` | 경로에 있는 값. |
| `Where(path, check)` | 경로에 있는 값을 함수의 인수 타입으로 읽었을 때 지정한 검사를 통과하는지 확인합니다. |
| `Contains(path, item)` | 목록이나 객체에 해당 항목이 있는지 확인합니다. |
| `Count(path, n)`, `CountBetween(path, least, most)` | 리스트나 객체에 포함된 항목 수. |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | 경로에 있는 값, 목록의 첫 번째 항목 또는 각 항목을 각각의 함수로 검사합니다. |
| `Etc()` | 아무것도 확인하지 않습니다. 함수가 확인하지 않는 키를 허용합니다. |

<!-- `AssertInertiaMatches` checks an [Inertia page's](inertia.md#testing-pages) props with the same methods. -->
`AssertInertiaMatches`는 동일한 메서드로 [Inertia page's](inertia.md#testing-pages)의 props를 확인합니다.

<a name="testing-inertia-pages"></a>
<!-- ## Testing Inertia pages -->
## Testing Inertia pages

<!-- To test an [Inertia](inertia.md) page, call `AssertInertia` with the page's component, then check its props by their dot paths with `AssertProp` and `AssertPropMissing`: -->
[Inertia](inertia.md) 페이지를 테스트하려면 페이지의 컴포넌트로 `AssertInertia`를 호출한 다음, `AssertProp`와 `AssertPropMissing`를 사용하여 점으로 구분된 경로로 props를 확인하세요:

```go
client.Get(fmt.Sprintf("/users/%d", user.ID)).
	AssertOK().
	AssertInertia("Users/Show").
	AssertProp("user.name", "Taylor").
	AssertPropMissing("user.password")
```

<!-- For deferred props, flash data, partial reloads, and checking every prop with `AssertInertiaMatches`, check out the Inertia guide's section on [testing pages](inertia.md#testing-pages). -->
지연된 props, 플래시 데이터, 부분 새로고침, `AssertInertiaMatches`를 사용한 모든 prop 확인에 대해서는 Inertia 가이드의 [testing pages](inertia.md#testing-pages) 섹션을 참조하세요.

<a name="testing-views"></a>
<!-- ## Testing views -->
## Testing views

<!-- A response that rendered a [view](views.md) keeps the view's name and the data your handler passed it, so you may check them without matching the HTML. `AssertViewIs` checks the name, and `AssertViewHas` checks a value at a dot path, such as `Posts.0.Title`: -->
[view](views.md)를 렌더링한 응답은 뷰의 이름과 핸들러가 뷰에 전달한 데이터를 보관하므로, HTML과 대조하지 않고도 이를 확인할 수 있습니다. `AssertViewIs`는 이름을 확인하고, `AssertViewHas`는 `Posts.0.Title`와 같이 점으로 구분된 경로의 값을 확인합니다:

```go
client.Get("/posts").
	AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello")
```

<!-- To compare the whole page with a view rendered from the data you expect, use `AssertRenders`, which the views guide's section on [testing views](views.md#testing-views) describes. -->
전체 페이지를 예상 데이터로 렌더링한 뷰와 비교하려면 `AssertRenders`를 사용하세요. 이에 대한 설명은 뷰 가이드의 [testing views](views.md#testing-views) 섹션에 있습니다.

<a name="testing-head-metadata"></a>
<!-- ## Testing head metadata -->
## Testing head metadata

<!-- To check a page's [head metadata](head.md), such as its title and social tags, use `AssertTitle`, `AssertMeta`, and `AssertMetaMissing`. They read the `<head>` of an HTML page or the `head` prop of an Inertia page, so one test works for both: -->
제목과 소셜 태그 같은 페이지의 [head metadata](head.md)를 확인하려면 `AssertTitle`, `AssertMeta`, `AssertMetaMissing`를 사용하세요. 이 메서드들은 HTML 페이지의 `<head>` 또는 Inertia 페이지의 `head` prop을 읽으므로, 하나의 테스트를 양쪽 모두에 사용할 수 있습니다:

```go
client.Get("/posts/1").
	AssertOK().
	AssertTitle("Hello World · Laravel").
	AssertMeta("og:title", "Hello World · Laravel").
	AssertMetaMissing("robots")
```

<!-- To learn about checking links, such as a canonical URL, check out the head guide's section on [testing the head](head.md#testing-the-head). -->
표준 URL과 같은 링크를 확인하는 방법은 head 가이드의 [testing the head](head.md#testing-the-head) 섹션을 참조하세요.

<a name="testing-errors"></a>
<!-- ## Testing errors -->
## Testing errors

<!-- To test an error page, assert on the error response's status and body, as you would for any other response: -->
오류 페이지를 테스트하려면 다른 응답과 마찬가지로 오류 응답의 상태와 본문에 대해 어설션을 수행하세요:

```go
client.Get("/users/999").AssertNotFound()

client.GetJSON("/api/users/999").AssertNotFound().AssertJSONPath("message", "Not Found")
```

<!-- Because the application under test runs in debug mode and logs to the test, a `500` you didn't expect explains itself. The failing test's output includes the error that the application reported. -->
테스트 대상 애플리케이션은 디버그 모드로 실행되고 테스트에 로그를 남기므로, 예상치 못한 `500`이 발생해도 그 원인을 알 수 있습니다. 실패한 테스트의 출력에는 애플리케이션이 보고한 오류가 포함됩니다.

<!-- To check which error a response came from, use `AssertError`, which matches it as `errors.Is` does. `AssertReported` and `AssertNothingReported` check the errors the request reported. The client has both too, for every error the application reported during the test, including those that `laravel.Report` reported from a job or a command. The [error handling guide](errors.md#testing-errors) shows them, and how to test an error handler of your own. -->
응답이 어떤 오류에서 비롯되었는지 확인하려면 `AssertError`를 사용하세요. 이는 `errors.Is`와 같은 방식으로 오류의 일치 여부를 확인합니다. `AssertReported`와 `AssertNothingReported`는 요청이 보고한 오류를 확인합니다. 클라이언트에도 이 두 메서드가 있으며, 작업이나 명령에서 `laravel.Report`가 보고한 오류를 포함하여 테스트 중 애플리케이션이 보고한 모든 오류를 확인합니다. [error handling guide](errors.md#testing-errors)에서는 이 메서드들과 직접 만든 오류 핸들러를 테스트하는 방법을 설명합니다.

<a name="testing-the-database"></a>
<!-- ## Testing the database -->
## Testing the database

<!-- A test that signs a user up or publishes a post needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database that your migrations built, and rolls back what the test wrote. -->
사용자를 가입시키거나 게시물을 발행하는 테스트에는 테이블이 있고 이전 테스트에서 남긴 행이 없는 데이터베이스가 필요합니다. Laravel은 각 테스트에 마이그레이션으로 구축한 데이터베이스를 제공하고, 테스트가 기록한 내용을 롤백합니다.

<a name="refreshing-the-database"></a>
<!-- ### Refreshing the database -->
### Refreshing the database

<!-- Your application's `tests.New` passes `laraveltest.RefreshDatabase` to `laraveltest.New`, so every test that it builds has a database: -->
애플리케이션의 `tests.New`는 `laraveltest.New`에 `laraveltest.RefreshDatabase`를 전달하므로, 이를 통해 생성되는 모든 테스트에는 데이터베이스가 있습니다:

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
테스트는 개발 데이터를 변경할 수 있으므로 `DATABASE_URL`에 지정된 데이터베이스에서 실행되지 않습니다. 대신, 그 옆에 번호가 붙은 테스트 데이터베이스를 사용하며, 이 데이터베이스의 이름에는 `_test`와 숫자가 추가됩니다. 예를 들어, `DATABASE_URL`가 `postgres://postgres@127.0.0.1/laravel`이면 테스트는 `laravel_test_1`를 사용합니다. 테스트의 나머지 설정은 `.env` 파일과 프로세스 환경을 무시하지만, `RefreshDatabase`는 이 파일이나 환경에서 `DATABASE_URL`를 읽고 복사본이 없으면 생성합니다.

<!-- On SQLite, each client gets a new database in memory, and your migrations run for each client. -->
SQLite에서는 각 클라이언트에 새로운 인메모리 데이터베이스가 제공되며, 클라이언트마다 마이그레이션이 실행됩니다.

<!-- If your application has no database, remove `laraveltest.RefreshDatabase` from `tests/tests.go`. Without it, your tests don't need a database server running. -->
애플리케이션에 데이터베이스가 없다면 `tests/tests.go`에서 `laraveltest.RefreshDatabase`를 제거하세요. 이것이 없으면 테스트를 위해 데이터베이스 서버를 실행할 필요가 없습니다.

<!-- To use another database, such as on your CI server, set its URL in the test's configuration, and `RefreshDatabase` uses that URL as it is, running only the migrations it hasn't run: -->
CI 서버의 데이터베이스 등 다른 데이터베이스를 사용하려면 테스트 설정에 해당 URL을 지정하세요. 그러면 `RefreshDatabase`는 그 URL을 그대로 사용하고, 아직 실행하지 않은 마이그레이션만 실행합니다:

```go
options := bootstrap.Options()
options.Config = laraveltest.Config()
options.Config.Database.URL = "postgres://postgres@127.0.0.1/blog_ci"

client := laraveltest.New(t, options, laraveltest.RefreshDatabase)
```

<!-- `go test ./...` runs the tests of several packages at once, so each package claims a copy of its own: `laravel_test_1`, `laravel_test_2`, and so on. The copies stay between runs, so your tests don't wait for the migrations every time. Laravel rebuilds a package's copy from all of your [migrations](migrations.md) when your application's code or the package's tests have changed, so a migration you edit applies on the next run. -->
`go test ./...`는 여러 패키지의 테스트를 한 번에 실행하므로 각 패키지는 `laravel_test_1`, `laravel_test_2` 등 자체 복사본을 하나씩 확보합니다. 복사본은 실행 사이에도 유지되므로 테스트가 매번 마이그레이션을 기다릴 필요가 없습니다. 애플리케이션 코드나 패키지의 테스트가 변경되면 Laravel은 모든 [migrations](migrations.md)을 바탕으로 해당 패키지의 복사본을 다시 구축하므로, 수정한 마이그레이션은 다음 실행에 적용됩니다.

<!-- Each client runs in a transaction that's never committed, so its changes disappear when the test ends. The client's requests, its factories, and the code you call with [`client.Context()`](#calling-your-code-directly) all read and write through that transaction, so [the queries](database.md#running-queries) in your handlers see the rows the test created. Keep two differences in mind: -->
각 클라이언트는 절대 커밋되지 않는 트랜잭션에서 실행되므로 테스트가 끝나면 변경 사항이 사라집니다. 클라이언트의 요청, 팩토리, [`client.Context()`](#calling-your-code-directly)로 호출하는 코드는 모두 해당 트랜잭션을 통해 읽고 쓰므로 핸들러의 [the queries](database.md#running-queries)에서 테스트가 생성한 행을 볼 수 있습니다. 다음 두 가지 차이점을 염두에 두세요:

<!--
- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.
-->
- 자동 증가 ID는 롤백해도 초기화되지 않으므로 테스트가 바뀌어도 계속 증가합니다. `1` 같은 고정된 ID가 아니라 애플리케이션이 반환하는 ID를 검증하세요.
- 테이블은 테스트가 아니라 마이그레이션에서 생성하세요. MySQL에서는 `CREATE TABLE` 같은 문이 트랜잭션을 커밋합니다.

<!-- Your application's own transactions run as savepoints of the test's transaction. Work that waits for a commit, such as [`db.AfterCommit`](database.md#after-commit-work) and the listeners of events dispatched in a transaction, runs once your transaction's savepoint is released, as it would after a real commit. -->
애플리케이션 자체의 트랜잭션은 테스트 트랜잭션의 세이브포인트로 실행됩니다. [`db.AfterCommit`](database.md#after-commit-work) 및 트랜잭션 내에서 디스패치된 이벤트의 리스너처럼 커밋을 기다리는 작업은 실제 커밋 이후와 마찬가지로 해당 트랜잭션의 세이브포인트가 해제되면 실행됩니다.

<!-- To give a test the rows it needs, create them with a [model factory](factories.md). The client's `Create` inserts the model through the client's transaction and fails the test when the insert fails: -->
테스트에 필요한 행을 제공하려면 [model factory](factories.md)로 생성하세요. 클라이언트의 `Create`는 클라이언트의 트랜잭션을 통해 모델을 삽입하며, 삽입에 실패하면 테스트를 실패 처리합니다:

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
새 애플리케이션에는 `User`용 팩토리가 포함되어 있습니다. [Model factories](factories.md)에서는 `Post`용 팩토리를 작성하는 방법을 보여 줍니다. 모델의 행이 존재하거나 사라졌는지 확인하려면 [assertions below](#database-assertions)에 나열된 `AssertModelExists` 및 `AssertModelMissing`를 사용하세요. [query builder](queries.md)를 사용하는 등 다른 방식으로 행을 쓰려면 여기에 [`client.Context()`](#calling-your-code-directly)를 전달하세요.

<a name="seeding-the-database"></a>
<!-- ### Seeding the database -->
### Seeding the database

<!-- To give a test the rows that one of your [seeders](seeding.md) writes, call the client's `Seed` with the seeder's name. It runs in the client's transaction, so its rows disappear when the test ends, and with no names, it runs every seeder, as `db:seed` does: -->
[seeders](seeding.md) 중 하나가 작성하는 행을 테스트에 제공하려면 클라이언트의 `Seed`를 시더 이름과 함께 호출하세요. 시더는 클라이언트의 트랜잭션에서 실행되므로 테스트가 끝나면 해당 행이 사라집니다. 이름을 지정하지 않으면 `db:seed`와 마찬가지로 모든 시더를 실행합니다:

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
대부분의 테스트에 역할처럼 동일한 행이 필요하다면, 대신 테스트 데이터베이스의 각 복사본을 한 번씩 시딩하세요. `tests/tests.go`에서 `RefreshDatabase` 옆에 `laraveltest.SeedOnce`를 추가하세요:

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
시더는 마이그레이션이 복사본을 다시 빌드한 직후 실행되며, 시더가 생성한 행은 커밋됩니다. 각 테스트는 자신의 변경 사항만 롤백하므로, 행 수를 세거나 행 목록을 조회하는 테스트를 포함해 모든 테스트가 시딩된 행이 있는 상태에서 시작합니다. 마이그레이션과 마찬가지로 코드나 테스트가 변경되면 시더가 다시 실행됩니다. 시더는 테스트의 페이크 없이 실행됩니다.

<!-- A package's tests share one copy, so every test of a package needs the same `SeedOnce`, which is why `tests.New` is the place for it. A test that passes other seeders fails and says which seeders the copy has. -->
패키지의 테스트는 하나의 복사본을 공유하므로 패키지의 모든 테스트에 동일한 `SeedOnce`이 필요합니다. 따라서 이를 설정할 곳은 `tests.New`입니다. 다른 시더를 전달하는 테스트는 실패하며, 복사본에 어떤 시더가 적용되어 있는지 알려 줍니다.

<!-- `Seed` and `SeedOnce` need `RefreshDatabase`, so a test can't write seed data to your development database. -->
`Seed`과 `SeedOnce`에는 `RefreshDatabase`가 필요하므로 테스트가 개발 데이터베이스에 시드 데이터를 쓸 수 없습니다.

<a name="database-assertions"></a>
<!-- ### Database assertions -->
### Database assertions

<!-- To check what your application wrote, use `AssertDatabaseHas` and the other database assertions on the client. Each one reads the table through the client's transaction: -->
애플리케이션이 기록한 내용을 확인하려면 클라이언트의 `AssertDatabaseHas` 및 기타 데이터베이스 어서션을 사용하세요. 각 어서션은 클라이언트의 트랜잭션을 통해 테이블을 읽습니다:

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
| 검증 메서드 | 검증 내용 |
| --- | --- |
| `AssertDatabaseHas(table, values)` | 주어진 열 값을 모두 가진 행이 있는지 |
| `AssertDatabaseMissing(table, values)` | 주어진 열 값을 모두 가진 행이 없음을 확인 |
| `AssertDatabaseCount(table, count)` | 테이블에 정확히 `count`개의 행이 있는지 확인 |
| `AssertDatabaseEmpty(table)` | 테이블에 행이 없음 |
| `AssertModelExists(&model)` | 모델의 ID로 조회한 행이 존재하는지 |
| `AssertModelMissing(&model)` | 모델의 행이 존재하지 않음 |

<!-- A nil value matches NULL. When `AssertDatabaseHas` fails, it shows the table's first rows, so you can see what the application wrote instead. -->
nil 값은 NULL과 일치합니다. `AssertDatabaseHas` 검증이 실패하면 테이블의 첫 행들을 표시하므로 애플리케이션이 실제로 무엇을 기록했는지 확인할 수 있습니다.

<!-- The assertions read your default database. If your application writes to a [named connection](database.md#using-more-than-one-database), such as audit rows in a `reporting` database, call `OnConnection` with the connection's name first: -->
이 단언들은 기본 데이터베이스를 읽습니다. 애플리케이션이 `reporting` 데이터베이스에 감사 행을 기록하는 경우처럼 [named connection](database.md#using-more-than-one-database)에 데이터를 기록한다면, 먼저 연결 이름을 인수로 전달하여 `OnConnection`을 호출하세요:

```go
client.OnConnection("reporting").AssertDatabaseHas("audits", db.Values{"action": "login"})
```

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- `Command` runs a [console command](console.md) in the client's application, in the client's transaction, and captures what it printed and its exit status: -->
`Command`은 클라이언트의 애플리케이션과 트랜잭션에서 [console command](console.md)을 실행하고, 출력 내용과 종료 상태를 캡처합니다:

```go
client := tests.New(t)

client.Command("posts:prune --days=30").AssertSuccessful().AssertOutputContains("Deleted")
```

<!-- To answer a command's prompts, pass a `laraveltest.Answer` for each one. [Testing commands](console.md#testing-commands) shows the rest. -->
명령의 프롬프트에 응답하려면 각 프롬프트에 대해 `laraveltest.Answer`을 전달하세요. 나머지는 [Testing commands](console.md#testing-commands)에 나와 있습니다.

<a name="calling-your-code-directly"></a>
<!-- ## Calling your code directly -->
## Calling your code directly

<!-- Not everything worth testing sits behind a route. A listener, a model's hook, or a function that ranks posts may deserve a test of its own. Call it as you would any Go function, and where it takes a context, pass `client.Context()`. That context carries the client's application, so your code reaches the same configuration, services, and fakes as the client's requests do, and with `RefreshDatabase`, its queries run in the client's transaction. -->
테스트할 만한 모든 코드가 라우트 뒤에 있는 것은 아닙니다. 리스너, 모델의 훅, 게시물의 순위를 매기는 함수에도 별도의 테스트가 필요할 수 있습니다. 일반적인 Go 함수처럼 호출하고, 컨텍스트를 받는 경우에는 `client.Context()`을 전달하세요. 이 컨텍스트에는 클라이언트의 애플리케이션이 담겨 있으므로 코드에서 클라이언트의 요청과 동일한 설정, 서비스, 페이크에 접근할 수 있으며, `RefreshDatabase`을 사용하면 쿼리가 클라이언트의 트랜잭션에서 실행됩니다.

<!-- Say your application has a `digest` package with a function that returns a user's most-voted posts: -->
애플리케이션에 사용자의 게시물 중 가장 많은 표를 받은 게시물을 반환하는 함수가 있는 `digest` 패키지가 있다고 가정해 보겠습니다:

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
이 테스트는 게시물 두 개를 생성한 다음 클라이언트의 컨텍스트로 함수를 호출합니다:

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
`t.Context()`이나 `context.Background()`가 아닌 `client.Context()`을 전달하세요. 앞의 두 컨텍스트에는 애플리케이션이 담겨 있지 않으므로 Laravel 함수는 패닉을 발생시키고 어떤 컨텍스트를 전달해야 하는지 알려줍니다. 클라이언트의 컨텍스트는 테스트가 끝날 때 종료됩니다.

<!-- The same context writes rows that no factory makes, such as with the [query builder](queries.md): -->
동일한 컨텍스트로 [query builder](queries.md) 등을 사용하여 어떤 팩토리도 만들지 않는 행을 작성할 수 있습니다:

```go
err := db.Table("tags").Insert(client.Context(), db.Values{"name": "laravel"})
```

<!-- For code that reads the logged-in user with `auth.User`, take the context from a client that [acts as the user](authentication.md#testing): `client.ActingAs(&user).Context()`. To run one attempt of a queued job as a worker would, through its middleware, use `client.Attempt`, which [the queues guide](queues.md#testing) covers. -->
`auth.User`로 로그인한 사용자를 읽는 코드에서는 [acts as the user](authentication.md#testing)인 클라이언트에서 컨텍스트를 가져오세요: `client.ActingAs(&user).Context()`. 워커가 실행하는 것처럼 미들웨어를 거쳐 큐에 있는 작업을 한 번 시도하려면 `client.Attempt`를 사용하세요. 이에 대해서는 [the queues guide](queues.md#testing)에서 다룹니다.

<a name="replacing-dependencies"></a>
<!-- ## Replacing dependencies -->
## Replacing dependencies

<!-- Your handlers and jobs get what they depend on, such as a payment provider's client, from your [services](structure.md#the-services-directory). `services.New` builds the services, and `services.From(ctx)` returns them from the application in the context. A test's application builds the same services, from the test's environment. That environment is empty, so each setting that `services.New` reads gets its fallback. Each test builds its own application, so a test changes only what it needs, and has nothing to swap back afterwards. -->
핸들러와 작업은 결제 제공업체의 클라이언트와 같은 의존 대상을 [services](structure.md#the-services-directory)에서 가져옵니다. `services.New`는 서비스를 구성하고, `services.From(ctx)`는 컨텍스트의 애플리케이션에서 해당 서비스들을 반환합니다. 테스트의 애플리케이션은 테스트 환경에서 동일한 서비스들을 구성합니다. 이 환경은 비어 있으므로 `services.New`가 읽는 각 설정에는 대체 값이 적용됩니다. 각 테스트는 자체 애플리케이션을 구성하므로 필요한 것만 변경하며, 이후에 원래대로 되돌릴 것이 없습니다.

<!-- To give a service other settings, pass them with `laraveltest.Env`, and `services.New` reads them as it reads `.env`: -->
서비스에 다른 설정을 지정하려면 `laraveltest.Env`로 전달하세요. 그러면 `services.New`가 `.env`를 읽는 것과 같은 방식으로 해당 설정을 읽습니다:

```go
client := tests.New(t, laraveltest.Env(map[string]string{"BILLING_CURRENCY": "eur"}))
```

<!-- When a service sends its requests with a client that a function of Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients) package started, fake them with `httpclienttest`, as [Laravel's fakes](#laravels-fakes) shows. To replace a service outright, set its field on the services that `services.From(client.Context())` returns. The test's application reads its services from there on every request, so the next request uses the replacement. For a client that makes its own requests, such as a provider's SDK, replace it with one that talks to a server of your own. -->
서비스가 Laravel의 [HTTP client](http-client.md#base-urls-and-reusable-clients) 패키지 함수로 시작한 클라이언트를 통해 요청을 보낸다면, [Laravel's fakes](#laravels-fakes)에 나와 있는 대로 `httpclienttest`로 해당 요청을 가짜로 처리하세요. 서비스를 완전히 교체하려면 `services.From(client.Context())`가 반환하는 서비스들에서 해당 필드를 설정하세요. 테스트의 애플리케이션은 요청마다 그곳에서 서비스를 읽으므로 다음 요청에는 교체된 서비스가 사용됩니다. 제공업체의 SDK처럼 자체적으로 요청을 보내는 클라이언트는 직접 마련한 서버와 통신하는 클라이언트로 교체하세요.

<!-- Say your `billing.Client` calls a provider over HTTP, at the address in its `BaseURL` field. This test starts a fake provider with the standard library's `httptest` package and points the client at it: -->
`billing.Client`가 `BaseURL` 필드의 주소로 HTTP를 통해 제공업체를 호출한다고 가정해 보겠습니다. 이 테스트는 표준 라이브러리의 `httptest` 패키지로 가짜 제공업체를 시작하고 클라이언트가 이를 가리키도록 설정합니다:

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
다른 서비스들은 `services.New`가 구성한 상태로 유지됩니다. 서비스를 사용하는 첫 번째 요청 전에 서비스를 교체하고, 요청이 실행되는 동안에는 변경하지 마세요. 핸들러가 인터페이스에 의존한다면 해당 인터페이스를 구현하는 간단한 자체 타입으로 필드를 설정하세요. 클라이언트를 교체하든 인터페이스를 교체하든 테스트는 전체 애플리케이션을 구성하며, 프로세스 밖으로 나가는 경계 부분만 가짜로 처리됩니다.

<a name="laravels-fakes"></a>
<!-- ### Laravel's fakes -->
### Laravel's fakes

<!-- Laravel has a fake for each service that reaches outside your process, so a test can check what a request sent without sending it. Build the client first, then pass it to each fake's `New`, which installs the fake in that client's application and returns it. Once the request has run, assert with the fake's own methods: -->
Laravel은 프로세스 외부에 접근하는 각 서비스에 가짜 구현을 제공하므로, 테스트에서 실제로 전송하지 않고도 요청이 무엇을 보냈는지 확인할 수 있습니다. 먼저 클라이언트를 만든 다음 각 가짜 구현의 `New`에 전달하세요. 그러면 해당 클라이언트의 애플리케이션에 가짜 구현을 설치하고 이를 반환합니다. 요청이 실행된 후에는 가짜 구현 자체의 메서드로 검증하세요:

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
| 페이크 | 실제로 수행하는 대신 기록하는 작업 | 가이드 |
| --- | --- | --- |
| `mailtest.New(client)` | 각 이메일 | [Mail](mail.md#testing) |
| `notificationtest.New(client)` | 각 알림 | [Notifications](notifications.md#testing) |
| `smstest.New(client)` | 각 문자 메시지 | [SMS](sms.md#testing) |
| `slacktest.New(client)` | 각 Slack 메시지와 Slack 액션의 각 응답 | [Slack](slack.md#testing) |
| `eventtest.New(client)` | 리스너를 실행하는 대신 각 이벤트를 기록 | [Events](events.md#testing-events) |
| `queuetest.New(client)` | 디스패치된 각 작업 | [Queues](queues.md#faking-the-queue) |
| `broadcasttest.New(client)` | 각 브로드캐스트 | [Broadcasting](broadcasting.md#testing) |
| `httpclienttest.New(client)` | 가짜 응답으로 응답하는 각 발신 HTTP 요청 | [HTTP client](http-client.md#testing) |
| `processtest.New(client)` | 애플리케이션이 실행하는 각 프로세스에 가짜 결과로 응답하고 이를 기록 | [Processes](processes.md#testing) |

<!-- An application holds one fake of each kind. A second call to the same package's `New` for one client fails the test, because the first fake would stop recording without telling you. Keep the fake the first call returned, and give an `httpclienttest` fake a pattern for each API it answers. -->
애플리케이션은 종류별로 하나의 페이크를 보유합니다. 한 클라이언트에 대해 같은 패키지의 `New`를 두 번째로 호출하면 테스트가 실패합니다. 첫 번째 페이크가 알림 없이 기록을 중단하게 되기 때문입니다. 첫 번째 호출이 반환한 페이크를 유지하고, `httpclienttest` 페이크에 응답할 각 API의 패턴을 지정하세요.

<!-- Two more options fake what a request reads rather than what it sends. `laraveltest.FakeDisk` replaces [storage disks](filesystem.md#testing) with temporary directories, and `laraveltest.FakeFeature` pins a [feature flag](feature-flags.md#testing) to a value. `laraveltest.Queue("database")` sends jobs to a real queue in place of running them when they're dispatched, for [testing the worker](queues.md#testing-the-worker). -->
요청이 보내는 내용 대신 읽는 내용을 가짜로 대체하는 옵션도 두 가지 있습니다. `laraveltest.FakeDisk`는 [storage disks](filesystem.md#testing)을 임시 디렉터리로 대체하고, `laraveltest.FakeFeature`는 [feature flag](feature-flags.md#testing)를 특정 값으로 고정합니다. `laraveltest.Queue("database")`는 [testing the worker](queues.md#testing-the-worker)을 위해 작업이 디스패치될 때 바로 실행하는 대신 실제 큐로 보냅니다.

<a name="time-travel"></a>
<!-- ## Time travel -->
## Time travel

<!-- To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. Say your invitation links work for a day: -->
초대 만료처럼 나중에 일어나는 일을 테스트하려면 기다리는 대신 애플리케이션의 시간을 앞으로 이동하세요. 초대 링크가 하루 동안 유효하다고 가정해 보겠습니다:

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
`Travel`은 `time.Duration`만큼 시간을 앞으로 이동합니다. 이동 후에는 `TravelBack`을 호출할 때까지 애플리케이션의 시간이 멈춰 있습니다. 각 메서드는 클라이언트를 반환하므로 뒤에 요청을 연결할 수 있습니다. 다음 메서드도 호출할 수 있습니다:

<!--
- `TravelTo(t)` travels to a `time.Time`. For a month or a year, add it to the current time, as in `client.TravelTo(client.Now().AddDate(0, 1, 0))`.
- `Now()` returns the application's current time, which a test uses to build times the application compares with its own, such as a post scheduled two hours from now: `client.Now().Add(2 * time.Hour)`.
- `Freeze()` stops time where it is.
- `FreezeSecond()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `TravelBack()` returns to the present.
-->
- `TravelTo(t)`는 `time.Time`으로 이동합니다. 한 달이나 일 년만큼 이동하려면 `client.TravelTo(client.Now().AddDate(0, 1, 0))`처럼 현재 시간에 더하세요.
- `Now()`는 애플리케이션의 현재 시간을 반환합니다. 테스트에서는 이를 사용해 애플리케이션이 자신의 시간과 비교할 시간을 만듭니다. 예를 들어 지금부터 두 시간 후로 예약된 게시물의 시간은 `client.Now().Add(2 * time.Hour)`입니다.
- `Freeze()`는 현재 시점에서 시간을 멈춥니다.
- `FreezeSecond()`는 현재 초의 시작 시점에서 시간을 멈추므로, 테스트에서 비교하는 시간이 데이터베이스에 초 단위로 저장된 시간과 정확히 일치합니다.
- `TravelBack()`은 현재로 돌아옵니다.

<!-- Laravel reads the moved time wherever it checks a time: sessions, cache values and locks, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), [password reset links](passwords.md), delayed jobs and their [`RetryFor`](queues.md#job-options), model timestamps, and the minute that [`schedule:run`](scheduling.md#testing) runs the tasks of. Each test's application has its own clock, so tests running in parallel don't move each other's time. In your own code, read the time with [`date.Now(ctx)`](time.md#the-current-time), not `time.Now()`, so tests can move it. `date.Today(ctx)` returns the start of the current day, and `date.TodayIn(ctx, loc)` returns the start of the day in a user's location. In a factory's definition, `fake.Now()` reads the same clock: -->
Laravel은 시간을 확인하는 모든 곳에서 이동된 시간을 읽습니다. 여기에는 세션, 캐시 값과 잠금, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), [password reset links](passwords.md), 지연된 작업과 해당 작업의 [`RetryFor`](queues.md#job-options), 모델 타임스탬프, 그리고 [`schedule:run`](scheduling.md#testing)이 작업을 실행할 대상 분이 포함됩니다. 각 테스트의 애플리케이션에는 자체 시계가 있으므로 병렬로 실행되는 테스트가 서로의 시간을 이동시키지 않습니다. 직접 작성하는 코드에서는 테스트가 시간을 이동할 수 있도록 `time.Now()` 대신 [`date.Now(ctx)`](time.md#the-current-time)로 시간을 읽으세요. `date.Today(ctx)`는 오늘의 시작 시점을 반환하고, `date.TodayIn(ctx, loc)`는 사용자 위치에서의 하루 시작 시점을 반환합니다. 팩토리 정의에서는 `fake.Now()`가 같은 시계를 읽습니다:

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
모든 테스트에 요청이 필요한 것은 아닙니다. 주문 가격을 계산하는 함수처럼 값만 계산하는 코드는 일반 Go 코드이므로 같은 패키지에서 일반 Go 테스트로 테스트하세요:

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
클라이언트는 애플리케이션뿐 아니라 모든 `http.Handler`와 함께 작동합니다. `webtest.New`는 핸들러를 받으므로 동일한 요청과 어설션을 사용해 표준 핸들러를 단독으로 테스트할 수 있습니다:

```go
client := webtest.New(t, http.FileServer(http.Dir("testdata")))

client.Get("/robots.txt").AssertOK().AssertSee("User-agent")
```

<!-- The session assertions and the `Request` field need an application, so they aren't available on a client made this way. -->
세션 어설션과 `Request` 필드에는 애플리케이션이 필요하므로, 이 방식으로 만든 클라이언트에서는 사용할 수 없습니다.
