# Testing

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
## Introduction

Every change you make to an application can break a page you didn't touch, and tests catch that before your visitors do. A Laravel test sends requests through your whole application without starting a server, then checks the responses. For example, a test that proves your welcome page works takes three lines:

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

`tests.New` builds your application and returns a client for it. `Get` sends a `GET` request, and `AssertOK` checks for a `200` status code. The request goes through middleware, routing, and error handling, as a request from a browser does. When a handler starts [background work](context.md#background-work), the request returns once the work has finished, so the test may check what it did. Most of your tests should look like this one, because a test that sends a request checks your routes, middleware, and handlers together.

<a name="writing-tests"></a>
## Writing tests

Laravel tests are ordinary Go tests, so you run them with the tools you already use. A test is a function whose name starts with `Test`, in a file whose name ends in `_test.go`.

Your application's tests live in the `tests/feature` directory, in the `feature_test` package. New applications start with one test file, `tests/feature/welcome_test.go`, which checks the welcome page. Add a file beside it for each part of your application, such as `posts_test.go` for your posts. Each test builds your application with `tests.New`, which `tests/tests.go` defines:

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

`laraveltest.New` builds the application as `main.go` does, from [`bootstrap.Options`](structure.md#the-bootstrap-directory), including your [services](structure.md#the-services-directory). Each option in `with` changes the application for one test, such as [`laraveltest.FakeDisk`](filesystem.md#testing). Your application's `tests.New` adds [`RefreshDatabase`](#refreshing-the-database), so every test gets a database of its own. Keep what every test needs in `tests.New`, so each test only names what it changes.

Tests of your jobs, listeners, and commands use `tests.New` too, so they belong in `tests/feature` as well. Only a test that doesn't need the application sits beside the code it tests, as [Testing without the application](#testing-without-the-application) shows.

Each call to `tests.New` builds a new application. Tests share no sessions, cookies, or configuration, so one test can't change what another sees, and tests may run in parallel with `t.Parallel()`.

When an assertion fails, it reports the failure on the test, with what it expected and the response it got, and the test carries on. Each assertion returns the response, so you may chain them:

```go
client.Get("/").AssertOK().AssertSee("Laravel").AssertHeader("Content-Type", "text/html; charset=utf-8")
```

For a check that has no assertion, read the response's `Status`, `Header`, and `Body` fields and report with `t.Errorf`, as in any Go test.

<a name="running-tests"></a>
### Running tests

Run your tests with Go's test runner:

```shell
go test ./...
```

To run one test, name its package and pass a pattern that matches the test's name:

```shell
go test ./tests/feature -run TestTheWelcomePageRenders
```

The application under test logs to the test, so a failing test shows each request it sent and each error the application reported. Pass `-v` to see the log of passing tests too.

Add `-race` on your CI server. It runs your tests with Go's race detector, which finds handlers that share data without a lock.

<a name="configuring-your-tests"></a>
## Configuring your tests

A test shouldn't depend on the machine it runs on, so the application under test ignores your `.env` file and the process's environment. It uses the configuration that `laraveltest.Config()` returns:

- The [environment](configuration.md#determining-the-current-environment) is `testing`.
- [Debug mode](errors.md#debug-mode) is on, so an error response describes the error.
- The [encryption key](encryption.md#configuration) is a new random one.
- [Sessions](session.md#configuration) and [feature flag](feature-flags.md) values are kept in memory.
- [Passwords](hashing.md) are hashed with bcrypt's fewest rounds, so tests that log users in stay fast.

To test with another setting, take that configuration, change it, and pass it in the options. This test checks a page with debug mode off, as production runs:

```go
func TestErrorsHideTheirDetailsInProduction(t *testing.T) {
	options := bootstrap.Options()
	options.Config = laraveltest.Config()
	options.Config.App.Debug = false

	client := laraveltest.New(t, options)

	client.Get("/reports/broken").AssertStatus(500).AssertDontSee("connection refused")
}
```

[Packages](packages.md) read their settings from an empty environment in tests. To give them values, pass `laraveltest.Env` to `tests.New`, as [Testing packages](packages.md#testing-packages) shows.

Settings of [your own](configuration.md#your-own-settings) come from the same empty environment, so they get their fallbacks. [Replacing dependencies](#replacing-dependencies) shows how to give them values.

<a name="making-requests"></a>
## Making requests

The client has a method for each HTTP method. Each takes a path, which may include a query string, and returns the response:

```go
client.Get("/users?page=2")
client.Post("/users", url.Values{"name": {"Taylor"}})
client.Put("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Patch("/users/1", url.Values{"name": {"Taylor Otwell"}})
client.Delete("/users/1")
```

`Head` sends a `HEAD` request. For anything else, such as an `OPTIONS` request or a body in another format, build an `*http.Request` with `httptest.NewRequest` and send it with `client.Do`.

<a name="customizing-request-headers"></a>
### Customizing request headers

`WithHeader` returns a client that sends a header with every request:

```go
client := tests.New(t).WithHeader("Authorization", "Bearer test-token")

client.GetJSON("/api/user").AssertOK()
```

The new client shares its cookies with the client it came from, so you may add a header for a single request without losing the session:

```go
client.WithHeader("X-Requested-With", "XMLHttpRequest").Get("/notifications").AssertOK()
```

The client sends `Sec-Fetch-Site: same-origin` with each request, as a browser does for your own pages, so its requests pass [CSRF protection](csrf.md#testing) without a token.

Requests come from the address `192.0.2.1`. To send them from another IP address, such as when you test [trusted proxies](middleware.md#trusting-proxies) or [rate limits](rate-limiting.md#testing), use `WithIP`:

```go
client.WithIP("203.0.113.7").Get("/").AssertOK()
```

<a name="sending-input"></a>
### Sending input

`Post`, `Put`, and `Patch` send a form, as a browser submits one. The form is a `url.Values`, the standard library's type for form fields:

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

Pass `nil` to send no input.

`PostJSON`, `PutJSON`, and `PatchJSON` send a value encoded as JSON, which [Testing JSON APIs](#testing-json-apis) covers.

`Upload` sends a multipart form in a `POST` request, with any fields and files you give it. A `webtest.File` names the form field, the file, and the file's content:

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

To test a size limit or an image upload without a file of your own, use `webtest.FakeFile(field, name, kilobytes)`, a file of that size, or `webtest.FakeImage(field, name, width, height)`, a PNG of those dimensions:

```go
client.Upload("/profile/avatar", nil, webtest.FakeImage("avatar", "avatar.png", 640, 480)).
	AssertRedirect("/profile")

client.Upload("/documents", nil, webtest.FakeFile("document", "report.pdf", 6000)).
	AssertInvalid("document")
```

A fake file holds only zeros, so rules that check what a file contains, such as `rule.Image` and `rule.Mimes`, reject it.

<a name="cookies-and-sessions"></a>
### Cookies and sessions

The client keeps the cookies it receives and sends them with its later requests, as a browser does. One test can follow a visitor across several requests, with the session carried between them:

```go
func TestTheCartRemembersItsItems(t *testing.T) {
	client := tests.New(t)

	client.Post("/cart", url.Values{"product": {"42"}}).AssertRedirect("/cart")

	client.Get("/cart").AssertOK().AssertSee("1 item")
}
```

Every test starts with no session. To test a page that needs something in the session, send the request that puts it there first, as the test above does, or start the session with [`WithSession`](session.md#testing).

`AssertSessionHas` and `AssertSessionMissing` check the session as the request left it, including the [flash data](session.md#flash-data) for the next request:

```go
client.Post("/cart", url.Values{"product": {"42"}}).
	AssertSessionHas("cart.items", []any{"42"}).
	AssertSessionHas("status", "Added to your cart.")
```

`WithCookie` returns a client that also sends a cookie of your choosing, and shares the session with the client it came from. Give it the plain value, even when the route [encrypts its cookies](cookies.md#cookies-and-encryption). `AssertCookie` checks a cookie's value as your application set it, before encryption:

```go
client.WithCookie("theme", "dark").Get("/settings").AssertSee("Dark mode")

client.Post("/settings", url.Values{"theme": {"light"}}).AssertCookie("theme", "light")
```

A client acts as one browser. Every client you make from it with `WithHeader`, `From`, or `ActingAs` shares its cookies, and so shares its session. To follow a second visitor, or the same user on a second device, call `NewBrowser`. It returns a client of the same application, with the same database, clock, and fakes, but with a cookie jar of its own. For example, this test checks that changing a password logs the user out on their other devices:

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

Calling `tests.New` a second time doesn't give you a second browser. It builds a separate application, with its own encryption key, database transaction, and clock.

<a name="acting-as-a-user"></a>
### Acting as a user

Most pages of an application are for logged-in users, such as a dashboard. To send a request as a user, create one with a [factory](#refreshing-the-database) and pass it to `ActingAs`, which returns a client whose requests are that user's:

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

To check who is logged in after a request, such as after your login form, use `AssertAuthenticated`, `AssertAuthenticatedAs(&user)`, or `AssertGuest`. They read the session that the request left, so a request sent with `ActingAs` counts as a guest's unless your handler logs the user in:

```go
client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
	AssertRedirect("/dashboard").
	AssertAuthenticatedAs(&user)

client.NewBrowser().Post("/login", url.Values{"email": {user.Email}, "password": {"wrong"}}).
	AssertGuest()
```

To learn more, check out the authentication guide's section on [testing](authentication.md#testing).

<a name="following-redirects"></a>
### Following redirects

A form usually answers with a redirect, and the visitor sees the page the redirect leads to. The client follows redirects as a browser does, so one request checks both steps. `AssertRedirect` checks where the request you sent redirected, and the assertions after it check the page the visitor lands on, including its [flash message](session.md#flash-data):

```go
client.Post("/login", url.Values{"email": {"taylor@laravel.com"}, "password": {"secret"}}).
	AssertRedirect("/dashboard").
	AssertOK().
	AssertSee("Welcome back, Taylor")
```

`AssertInvalid`, `AssertSessionHas`, and `AssertSessionMissing` read the session as the request you sent left it, before the client followed its redirect, so they still see the errors and data it flashed. The response's `Redirects` field holds each redirect the client followed, in order.

The client follows redirects to paths on your application, and returns a redirect to another site, such as a payment provider's checkout, as it is. To check a redirect's own status or headers, send the request with `WithoutRedirects`:

```go
client.WithoutRedirects().Post("/posts", form).
	AssertFound().
	AssertHeader("Location", "/posts/1")
```

To check that a redirect goes to a named route, use `AssertRedirectToRoute` with the route's name and parameters, as [`urls.Route`](urls.md) takes them. `AssertRedirectToSignedRoute` also checks that the URL has a valid [signature](urls.md#signed-urls) that hasn't expired:

```go
client.Post("/posts", url.Values{"title": {"Hello"}}).AssertRedirectToRoute("posts.show", "post", 1)

client.Post("/invitations", form).AssertRedirectToSignedRoute("invitations.accept", "invitation", 7)
```

<a name="redirecting-back"></a>
### Redirecting back

A form that fails validation sends the browser back to the page it came from, with the errors and the input it sent. The test client doesn't know which page that was until you tell it, so send the request `From` the page, then check the redirect with `AssertRedirectBackWithErrors`:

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

`From` sets the request's `Referer` header. `AssertRedirectBack` checks only the redirect, and `AssertRedirectBackWithoutErrors` also checks that validation passed. `AssertSessionHasInput` checks the [old input](validation.md#errors-and-old-input) that the next page's form shows, and password fields are never flashed.

<a name="available-assertions"></a>
## Available assertions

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

The assertions with a `check` take a function, and Laravel reads the value as that function's argument type, such as `func(items []int) bool`.

To check an Inertia page, a view's data, or a page's head metadata, use the assertions in [Testing Inertia pages](#testing-inertia-pages), [Testing views](#testing-views), and [Testing head metadata](#testing-head-metadata).

The response also carries the request as your application saw it, in its `Request` field. Use it to check what no assertion covers, such as which route answered:

```go
res := client.Get("/users/7").AssertOK()

if name := res.Request.Route().Name; name != "users.show" {
	t.Errorf("the route was %q", name)
}
```

<a name="testing-json-apis"></a>
## Testing JSON APIs

`GetJSON` sends a `GET` request that asks for JSON back. `PostJSON`, `PutJSON`, and `PatchJSON` do the same and send a value of yours as the JSON body. The value may be anything that encodes to JSON, such as a struct or a map:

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

`AssertJSON` checks that the body contains a value. The body may have keys the value doesn't mention, and a list may have more items after the ones you give, so a response that gains a field, such as a timestamp, still passes. The order of an object's keys doesn't matter:

```go
client.GetJSON("/api/users").AssertOK().AssertJSON(map[string]any{
	"data": []any{map[string]any{"name": "Taylor"}, map[string]any{"name": "Abigail"}},
})
```

A failure names where the JSON first differs, such as `data.1.name`. To check the whole body, with no other keys or items, use `AssertExactJSON`. `AssertSimilarJSON` is the same, but accepts lists in any order.

`AssertJSONPath` checks one value and ignores the rest of the body. The path's segments are object keys and list indexes, joined by dots, so `0.name` reads the first item's name from a body that is a list. `AssertJSONCount` counts the items of the list or object at a path, and the path `""` counts the body itself:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPath("data.0.name", "Taylor").
	AssertJSONCount("data", 2)
```

To check a value with your own code, use `AssertJSONPathWhere`, whose function's argument type is the type to read the value as. To check that a path has no value, use `AssertJSONMissingPath`:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONPathWhere("meta.total", func(total int) bool { return total >= 2 }).
	AssertJSONMissingPath("data.0.password")
```

A key with dots in it can't be part of a path, because the dots split it. The keys of a `422`'s `errors` object are like this, such as `items.0.quantity`. Check those with `AssertInvalidMessage`, described below. For other keys like these, read the object that holds them with `AssertJSONPathWhere`:

```go
res.AssertJSONPathWhere("errors", func(errors map[string][]string) bool {
	return slices.Contains(errors["items.0.quantity"], "The items.0.quantity field must be at least 1.")
})
```

`AssertJSON` matches from the top of the body. To find a value anywhere in it, such as one user in a list, use `AssertJSONFragment`. `AssertJSONMissing` checks that the value appears nowhere:

```go
client.GetJSON("/api/users").AssertOK().
	AssertJSONFragment(map[string]any{"name": "Taylor", "role": "admin"}).
	AssertJSONMissing(map[string]any{"name": "Jess"})
```

To check the shape of a response without its values, use `AssertJSONStructure`. A list names keys, a map names keys with the structure of their values, and the key `*` gives the structure of every item in a list:

```go
client.GetJSON("/api/users").AssertOK().AssertJSONStructure(map[string]any{
	"data": map[string]any{"*": []any{"id", "name", map[string]any{"team": []any{"id", "name"}}}},
	"meta": []any{"total"},
})
```

`AssertExactJSONStructure` also fails when the body has a key the structure doesn't name.

To work with the body as your own type, decode it with `JSON`, which fails the test when the body isn't valid JSON for that type. A field matches the key with exactly its name, so give each field a `json` tag:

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

`AssertInvalid` checks that the application rejected the input and reported an error for each field you name. It reads the errors from a `422`'s JSON, or from the session when a form was sent back. `AssertInvalidMessage` checks that one of a field's messages contains some text, and `AssertValid` checks the opposite of `AssertInvalid`:

```go
client.PostJSON("/api/users", map[string]any{"name": ""}).
	AssertInvalid("name", "email").
	AssertInvalidMessage("email", "The email field is required.")
```

<a name="fluent-json-assertions"></a>
### Fluent JSON assertions

An API response often grows a field nobody meant to send, such as a password hash. `AssertJSONMatches` gives a function of yours the body as a `*webtest.JSON`, and fails unless the function checks every key, so a new key fails your test until you check it:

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

`Scope` checks the object or list at a path, with paths that start there, and the same rule applies inside it. Call `Etc` to allow the keys you don't check. For a list, `First` checks its first item and `Each` checks every item:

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

| Method | What it checks |
| --- | --- |
| `Has(path)`, `HasAny(paths...)`, `Missing(path)` | That a path has a value, that one of the paths does, or that it has none. |
| `Equals(path, want)` | The value at a path. |
| `Where(path, check)` | That the value at a path passes your check, read as the function's argument type. |
| `Contains(path, item)` | That a list or object has the item. |
| `Count(path, n)`, `CountBetween(path, least, most)` | How many items a list or object has. |
| `Scope(path, check)`, `First(path, check)`, `Each(path, check)` | The value at a path, a list's first item, or each item, with a function of its own. |
| `Etc()` | Nothing. It allows the keys the function doesn't check. |

`AssertInertiaMatches` checks an [Inertia page's](inertia.md#testing-pages) props with the same methods.

<a name="testing-inertia-pages"></a>
## Testing Inertia pages

To test an [Inertia](inertia.md) page, call `AssertInertia` with the page's component, then check its props by their dot paths with `AssertProp` and `AssertPropMissing`:

```go
client.Get(fmt.Sprintf("/users/%d", user.ID)).
	AssertOK().
	AssertInertia("Users/Show").
	AssertProp("user.name", "Taylor").
	AssertPropMissing("user.password")
```

For deferred props, flash data, partial reloads, and checking every prop with `AssertInertiaMatches`, check out the Inertia guide's section on [testing pages](inertia.md#testing-pages).

<a name="testing-views"></a>
## Testing views

A response that rendered a [view](views.md) keeps the view's name and the data your handler passed it, so you may check them without matching the HTML. `AssertViewIs` checks the name, and `AssertViewHas` checks a value at a dot path, such as `Posts.0.Title`:

```go
client.Get("/posts").
	AssertOK().
	AssertViewIs("posts.index").
	AssertViewHas("Posts.0.Title", "Hello")
```

To compare the whole page with a view rendered from the data you expect, use `AssertRenders`, which the views guide's section on [testing views](views.md#testing-views) describes.

<a name="testing-head-metadata"></a>
## Testing head metadata

To check a page's [head metadata](head.md), such as its title and social tags, use `AssertTitle`, `AssertMeta`, and `AssertMetaMissing`. They read the `<head>` of an HTML page or the `head` prop of an Inertia page, so one test works for both:

```go
client.Get("/posts/1").
	AssertOK().
	AssertTitle("Hello World · Laravel").
	AssertMeta("og:title", "Hello World · Laravel").
	AssertMetaMissing("robots")
```

To learn about checking links, such as a canonical URL, check out the head guide's section on [testing the head](head.md#testing-the-head).

<a name="testing-errors"></a>
## Testing errors

To test an error page, assert on the error response's status and body, as you would for any other response:

```go
client.Get("/users/999").AssertNotFound()

client.GetJSON("/api/users/999").AssertNotFound().AssertJSONPath("message", "Not Found")
```

Because the application under test runs in debug mode and logs to the test, a `500` you didn't expect explains itself. The failing test's output includes the error that the application reported.

To check which error a response came from, use `AssertError`, which matches it as `errors.Is` does. `AssertReported` and `AssertNothingReported` check the errors the request reported. The client has both too, for every error the application reported during the test, including those that `laravel.Report` reported from a job or a command. The [error handling guide](errors.md#testing-errors) shows them, and how to test an error handler of your own.

<a name="testing-the-database"></a>
## Testing the database

A test that signs a user up or publishes a post needs a database with your tables in it, and with no rows left over from the tests before it. Laravel gives each test a database that your migrations built, and rolls back what the test wrote.

<a name="refreshing-the-database"></a>
### Refreshing the database

Your application's `tests.New` passes `laraveltest.RefreshDatabase` to `laraveltest.New`, so every test that it builds has a database:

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

Tests don't run against the database that `DATABASE_URL` names, because they would change your development data. Instead, they use a numbered test database beside it, whose name adds `_test` and a number. For example, when `DATABASE_URL` is `postgres://postgres@127.0.0.1/laravel`, tests use `laravel_test_1`. `RefreshDatabase` reads `DATABASE_URL` from your `.env` file or the process's environment, even though the rest of the test's configuration ignores them, and creates the copies when they're missing.

On SQLite, each client gets a new database in memory, and your migrations run for each client.

If your application has no database, remove `laraveltest.RefreshDatabase` from `tests/tests.go`. Without it, your tests don't need a database server running.

To use another database, such as on your CI server, set its URL in the test's configuration, and `RefreshDatabase` uses that URL as it is, running only the migrations it hasn't run:

```go
options := bootstrap.Options()
options.Config = laraveltest.Config()
options.Config.Database.URL = "postgres://postgres@127.0.0.1/blog_ci"

client := laraveltest.New(t, options, laraveltest.RefreshDatabase)
```

`go test ./...` runs the tests of several packages at once, so each package claims a copy of its own: `laravel_test_1`, `laravel_test_2`, and so on. The copies stay between runs, so your tests don't wait for the migrations every time. Laravel rebuilds a package's copy from all of your [migrations](migrations.md) when your application's code or the package's tests have changed, so a migration you edit applies on the next run.

Each client runs in a transaction that's never committed, so its changes disappear when the test ends. The client's requests, its factories, and the code you call with [`client.Context()`](#calling-your-code-directly) all read and write through that transaction, so [the queries](database.md#running-queries) in your handlers see the rows the test created. Keep two differences in mind:

- Auto-increment IDs keep counting from one test to the next, because a rollback doesn't reset them. Assert the IDs that your application returns, not fixed ones such as `1`.
- Create tables in migrations, not in tests. On MySQL, a statement such as `CREATE TABLE` commits the transaction.

Your application's own transactions run as savepoints of the test's transaction. Work that waits for a commit, such as [`db.AfterCommit`](database.md#after-commit-work) and the listeners of events dispatched in a transaction, runs once your transaction's savepoint is released, as it would after a real commit.

To give a test the rows it needs, create them with a [model factory](factories.md). The client's `Create` inserts the model through the client's transaction and fails the test when the insert fails:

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

New applications include a factory for `User`. [Model factories](factories.md) shows how to write one for `Post`. To check that a model's row exists or is gone, use `AssertModelExists` and `AssertModelMissing`, which the [assertions below](#database-assertions) list. To write rows another way, such as with the [query builder](queries.md), pass it [`client.Context()`](#calling-your-code-directly).

<a name="seeding-the-database"></a>
### Seeding the database

To give a test the rows that one of your [seeders](seeding.md) writes, call the client's `Seed` with the seeder's name. It runs in the client's transaction, so its rows disappear when the test ends, and with no names, it runs every seeder, as `db:seed` does:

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

When most of your tests need the same rows, such as your roles, seed each copy of the test database once instead. Add `laraveltest.SeedOnce` beside `RefreshDatabase` in `tests/tests.go`:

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

The seeders run right after the migrations rebuild a copy, and their rows are committed. Each test rolls back only its own changes, so every test starts with the seeded rows, including tests that count or list rows. Like the migrations, the seeders run again when your code or tests change. They run without the test's fakes.

A package's tests share one copy, so every test of a package needs the same `SeedOnce`, which is why `tests.New` is the place for it. A test that passes other seeders fails and says which seeders the copy has.

`Seed` and `SeedOnce` need `RefreshDatabase`, so a test can't write seed data to your development database.

<a name="database-assertions"></a>
### Database assertions

To check what your application wrote, use `AssertDatabaseHas` and the other database assertions on the client. Each one reads the table through the client's transaction:

```go
client.Delete(fmt.Sprintf("/posts/%d", post.ID)).AssertRedirect("/posts")

client.AssertDatabaseMissing("posts", db.Values{"id": post.ID})
client.AssertDatabaseHas("posts", db.Values{"title": "Draft", "published_at": nil})
client.AssertDatabaseCount("posts", 1)
```

| Assertion | Asserts |
| --- | --- |
| `AssertDatabaseHas(table, values)` | That a row has all the given column values |
| `AssertDatabaseMissing(table, values)` | That no row has all the given column values |
| `AssertDatabaseCount(table, count)` | That the table has exactly `count` rows |
| `AssertDatabaseEmpty(table)` | That the table has no rows |
| `AssertModelExists(&model)` | That the model's row exists, found by its ID |
| `AssertModelMissing(&model)` | That the model's row doesn't exist |

A nil value matches NULL. When `AssertDatabaseHas` fails, it shows the table's first rows, so you can see what the application wrote instead.

The assertions read your default database. If your application writes to a [named connection](database.md#using-more-than-one-database), such as audit rows in a `reporting` database, call `OnConnection` with the connection's name first:

```go
client.OnConnection("reporting").AssertDatabaseHas("audits", db.Values{"action": "login"})
```

<a name="testing-commands"></a>
## Testing commands

`Command` runs a [console command](console.md) in the client's application, in the client's transaction, and captures what it printed and its exit status:

```go
client := tests.New(t)

client.Command("posts:prune --days=30").AssertSuccessful().AssertOutputContains("Deleted")
```

To answer a command's prompts, pass a `laraveltest.Answer` for each one. [Testing commands](console.md#testing-commands) shows the rest.

<a name="calling-your-code-directly"></a>
## Calling your code directly

Not everything worth testing sits behind a route. A listener, a model's hook, or a function that ranks posts may deserve a test of its own. Call it as you would any Go function, and where it takes a context, pass `client.Context()`. That context carries the client's application, so your code reaches the same configuration, services, and fakes as the client's requests do, and with `RefreshDatabase`, its queries run in the client's transaction.

Say your application has a `digest` package with a function that returns a user's most-voted posts:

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

This test creates two posts, then calls the function with the client's context:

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

Pass `client.Context()`, not `t.Context()` or `context.Background()`. Those don't carry an application, so Laravel's functions panic and tell you which context to pass. The client's context ends when the test does.

The same context writes rows that no factory makes, such as with the [query builder](queries.md):

```go
err := db.Table("tags").Insert(client.Context(), db.Values{"name": "laravel"})
```

For code that reads the logged-in user with `auth.User`, take the context from a client that [acts as the user](authentication.md#testing): `client.ActingAs(&user).Context()`. To run one attempt of a queued job as a worker would, through its middleware, use `client.Attempt`, which [the queues guide](queues.md#testing) covers.

<a name="replacing-dependencies"></a>
## Replacing dependencies

Your handlers and jobs get what they depend on, such as a payment provider's client, from your [services](structure.md#the-services-directory). `services.New` builds the services, and `services.From(ctx)` returns them from the application in the context. A test's application builds the same services, from the test's environment. That environment is empty, so each setting that `services.New` reads gets its fallback. Each test builds its own application, so a test changes only what it needs, and has nothing to swap back afterwards.

To give a service other settings, pass them with `laraveltest.Env`, and `services.New` reads them as it reads `.env`:

```go
client := tests.New(t, laraveltest.Env(map[string]string{"BILLING_CURRENCY": "eur"}))
```

When a service sends its requests with a client that a function of Laravel's [HTTP client](http-client.md#base-urls-and-reusable-clients) package started, fake them with `httpclienttest`, as [Laravel's fakes](#laravels-fakes) shows. To replace a service outright, set its field on the services that `services.From(client.Context())` returns. The test's application reads its services from there on every request, so the next request uses the replacement. For a client that makes its own requests, such as a provider's SDK, replace it with one that talks to a server of your own.

Say your `billing.Client` calls a provider over HTTP, at the address in its `BaseURL` field. This test starts a fake provider with the standard library's `httptest` package and points the client at it:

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

The other services stay as `services.New` built them. Replace a service before the first request that uses it, and don't change it while a request is running. When a handler depends on an interface, set its field to a small type of your own that implements it. Whether you replace a client or an interface, the test builds the whole application, and only the edge of it that leaves your process is fake.

<a name="laravels-fakes"></a>
### Laravel's fakes

Laravel has a fake for each service that reaches outside your process, so a test can check what a request sent without sending it. Build the client first, then pass it to each fake's `New`, which installs the fake in that client's application and returns it. Once the request has run, assert with the fake's own methods:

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

An application holds one fake of each kind. A second call to the same package's `New` for one client fails the test, because the first fake would stop recording without telling you. Keep the fake the first call returned, and give an `httpclienttest` fake a pattern for each API it answers.

Two more options fake what a request reads rather than what it sends. `laraveltest.FakeDisk` replaces [storage disks](filesystem.md#testing) with temporary directories, and `laraveltest.FakeFeature` pins a [feature flag](feature-flags.md#testing) to a value. `laraveltest.Queue("database")` sends jobs to a real queue in place of running them when they're dispatched, for [testing the worker](queues.md#testing-the-worker).

<a name="time-travel"></a>
## Time travel

To test what happens later, such as an invitation expiring, move your application's time forward instead of waiting. Say your invitation links work for a day:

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

`Travel` moves the time forward by a `time.Duration`. After it travels, the application's time stands still until you call `TravelBack`. Each method returns the client, so you may chain a request after it. You may also call these methods:

- `TravelTo(t)` travels to a `time.Time`. For a month or a year, add it to the current time, as in `client.TravelTo(client.Now().AddDate(0, 1, 0))`.
- `Now()` returns the application's current time, which a test uses to build times the application compares with its own, such as a post scheduled two hours from now: `client.Now().Add(2 * time.Hour)`.
- `Freeze()` stops time where it is.
- `FreezeSecond()` stops time at the start of the current second, so a time your test compares with one the database stored to the second matches exactly.
- `TravelBack()` returns to the present.

Laravel reads the moved time wherever it checks a time: sessions, cache values and locks, [signed URLs](urls.md#signed-urls), [rate limits](rate-limiting.md), [password reset links](passwords.md), delayed jobs and their [`RetryFor`](queues.md#job-options), model timestamps, and the minute that [`schedule:run`](scheduling.md#testing) runs the tasks of. Each test's application has its own clock, so tests running in parallel don't move each other's time. In your own code, read the time with [`date.Now(ctx)`](time.md#the-current-time), not `time.Now()`, so tests can move it. `date.Today(ctx)` returns the start of the current day, and `date.TodayIn(ctx, loc)` returns the start of the day in a user's location. In a factory's definition, `fake.Now()` reads the same clock:

```go
import "github.com/laravel/go-framework/date"

if invitation.ExpiresAt.Before(date.Now(r)) {
	return web.Abort(http.StatusForbidden)
}
```

<a name="testing-without-the-application"></a>
## Testing without the application

Not every test needs a request. Code that only computes a value, such as a function that prices an order, is plain Go, so test it with a plain Go test in the same package:

```go
package orders

import "testing"

func TestShippingIsFreeOverFiftyDollars(t *testing.T) {
	if got := Shipping(Order{Subtotal: 6000}); got != 0 {
		t.Errorf("shipping was %d, want 0", got)
	}
}
```

The client works with any `http.Handler`, not only with your application. `webtest.New` takes the handler, so you may test a standard handler on its own with the same requests and assertions:

```go
client := webtest.New(t, http.FileServer(http.Dir("testdata")))

client.Get("/robots.txt").AssertOK().AssertSee("User-agent")
```

The session assertions and the `Request` field need an application, so they aren't available on a client made this way.
