<!-- # Validation -->
# Validation

<!--
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Rules from the request](#rules-from-the-request)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding errors after validation](#adding-errors-after-validation)
    - [Responding to invalid input yourself](#responding-to-invalid-input-yourself)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Files](#files)
    - [Database records](#database-records)
    - [Current password](#current-password)
- [Conditional rules](#conditional-rules)
- [Nested objects and lists](#nested-objects-and-lists)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Rules from the request](#rules-from-the-request)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding errors after validation](#adding-errors-after-validation)
    - [Responding to invalid input yourself](#responding-to-invalid-input-yourself)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Files](#files)
    - [Database records](#database-records)
    - [Current password](#current-password)
- [Conditional rules](#conditional-rules)
- [Nested objects and lists](#nested-objects-and-lists)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every form and API endpoint receives input you can't trust. A sign-up form may arrive without an email address, and an API client may order `-3` of a product. Laravel lets you describe the input you expect as a Go struct, give the struct's fields rules, and fill the struct from the request in one call. When the input fails its rules, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. The rest of your handler runs only with input that passed. -->
모든 폼과 API 엔드포인트는 신뢰할 수 없는 입력을 받습니다. 가입 폼에 이메일 주소가 빠진 채로 전송될 수도 있고, API 클라이언트가 상품을 `-3`개 주문할 수도 있습니다. Laravel을 사용하면 예상하는 입력을 Go 구조체로 정의하고, 구조체의 필드에 규칙을 지정하고, 한 번의 호출로 요청에서 구조체를 채울 수 있습니다. 입력이 규칙을 충족하지 못하면 Laravel은 사용자를 폼으로 다시 리디렉션하고 수정해야 할 내용을 보여 줍니다. API 클라이언트는 대신 오류 목록이 담긴 JSON 응답을 받습니다. 핸들러의 나머지 부분은 검증을 통과한 입력으로만 실행됩니다.

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, and uploaded files, and you may write your own. Let's start with a complete example. -->
Laravel은 텍스트, 숫자, 날짜, 이메일 주소 같은 형식, 업로드된 파일에 대한 규칙을 제공하며, 직접 규칙을 작성할 수도 있습니다. 완전한 예제로 시작해 보겠습니다.

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. Your `routes/web.go` file has one route that shows the form for a new post and another that stores the post: -->
예를 들어, 사용자가 블로그 게시물을 작성할 수 있는 애플리케이션이 있다고 가정해 보겠습니다. `routes/web.go` 파일에는 새 게시물 작성 폼을 보여 주는 라우트와 게시물을 저장하는 라우트가 있습니다:

```go
package routes

import (
	"github.com/laravel/go-framework/config"
	"github.com/laravel/go-framework/routing"

	"app/handlers/posts"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/posts/create", posts.Create).Name("posts.create")
	route.Post("/posts", posts.Store).Name("posts.store")
}
```

<a name="defining-the-input"></a>
<!-- ### Defining the input -->
### Defining the input

<!-- In the handler's package, describe the form's input as a struct with `json` tags, as you would for [`r.Bind`](requests.md#binding-input-to-a-struct). Give the struct a `Rules` method that returns each field's rules, keyed by the field's `json` name. Then call `r.Validate` in the handler: -->
핸들러의 패키지에서 [`r.Bind`](requests.md#binding-input-to-a-struct)에 사용할 때와 마찬가지로, `json` 태그가 있는 구조체로 폼 입력을 정의합니다. 각 필드의 `json` 이름을 키로 사용하여 필드별 규칙을 반환하는 `Rules` 메서드를 구조체에 정의합니다. 그런 다음 핸들러에서 `r.Validate`를 호출합니다:

```go
package posts

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/store"
)

type StorePost struct {
	Title  string `json:"title"`
	Body   string `json:"body"`
	Status string `json:"status"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":  {rule.Required, rule.Max(255)},
		"body":   {rule.Required, rule.Min(10)},
		"status": {rule.Required, rule.In("draft", "published")},
	}
}

func Store(r *web.Request) *web.Response {
	var form StorePost
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	post, err := store.CreatePost(r, form.Title, form.Body, form.Status)
	if err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- `Validate` fills the struct and checks the input against the rules. When the input fails, `Validate` returns an error that you pass to `web.Fail` as it is, and Laravel sends one of the [validation responses](#validation-responses). Each field's rules run in the order you write them. To see every rule Laravel includes, check out [Available rules](#rules). -->
`Validate`는 구조체를 채우고 입력이 규칙을 충족하는지 확인합니다. 입력이 검증에 실패하면 `Validate`는 오류를 반환하며, 이 오류를 `web.Fail`에 그대로 전달하면 Laravel이 [validation responses](#validation-responses) 중 하나를 보냅니다. 각 필드의 규칙은 작성한 순서대로 실행됩니다. Laravel이 제공하는 모든 규칙을 보려면 [Available rules](#rules)를 확인하세요.

<!-- You don't need a rule for a field's Go type, because Laravel checks the type for you. A `string` field accepts only text, and an `int` field accepts only whole numbers. For example, `age=abc` fails with "The age field must be an integer.", and the field's other rules don't run. To change that message, give the form a [custom message](#custom-messages-and-labels) for `age.integer`. -->
Laravel이 타입을 검사하므로 필드의 Go 타입에 대한 규칙은 필요하지 않습니다. `string` 필드는 텍스트만 허용하고, `int` 필드는 정수만 허용합니다. 예를 들어, `age=abc`는 "The age field must be an integer."라는 메시지와 함께 검증에 실패하며, 해당 필드의 다른 규칙은 실행되지 않습니다. 이 메시지를 변경하려면 폼에 `age.integer`에 대한 [custom message](#custom-messages-and-labels)를 지정하세요.

<!-- If a rule's key names no field of the struct, such as a misspelled `"tilte"`, `Validate` panics the first time it validates the form, so your tests catch the typo before a visitor does. -->
오타가 있는 `"tilte"`처럼 규칙의 키가 구조체의 어떤 필드와도 일치하지 않으면, `Validate`는 폼을 처음 검증할 때 패닉을 발생시킵니다. 따라서 방문자가 오타를 발견하기 전에 테스트에서 잡아낼 수 있습니다.

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- Many forms have fields the user may leave empty, such as a post's excerpt. Rules other than the [presence rules](#presence-and-acceptance) skip a field that's missing, `null`, or blank. So a field without `rule.Required` is optional, and its other rules check the field only when the request sends a value: -->
많은 폼에는 게시물의 요약처럼 사용자가 비워 둘 수 있는 필드가 있습니다. [presence rules](#presence-and-acceptance) 이외의 규칙은 필드가 누락되었거나, `null`이거나, 비어 있으면 해당 필드를 건너뜁니다. 따라서 `rule.Required`이 없는 필드는 선택 사항이며, 다른 규칙은 요청에서 값을 보낼 때만 해당 필드를 검사합니다:

```go
type StorePost struct {
	Title   string  `json:"title"`
	Excerpt *string `json:"excerpt"`
}

func (StorePost) Rules() validation.Rules {
	return validation.Rules{
		"title":   {rule.Required, rule.Max(255)},
		"excerpt": {rule.Max(500)},
	}
}
```

<!-- Laravel's `ConvertEmptyStrings` [middleware](middleware.md) turns an empty text input into `null` before validation runs. If your handler needs to tell a field the user left empty from an empty string, declare the field as a pointer, as `Excerpt` is. The pointer is `nil` when the user left the field empty. -->
Laravel의 `ConvertEmptyStrings` [middleware](middleware.md)은 유효성 검사가 실행되기 전에 빈 텍스트 입력을 `null`로 변환합니다. 핸들러에서 사용자가 비워 둔 필드와 빈 문자열을 구분해야 한다면, `Excerpt`처럼 필드를 포인터로 선언하세요. 사용자가 필드를 비워 두면 포인터는 `nil`입니다.

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- A pointer can't tell a field the request left out from a field it sent empty. An HTML form sends every field, so the difference rarely matters for a form. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. For those requests, a missing field means "keep the current value", and `null` means "clear the value". -->
포인터는 요청에서 누락한 필드와 빈 값으로 보낸 필드를 구분할 수 없습니다. HTML 폼은 모든 필드를 보내므로 폼에서는 이 차이가 문제가 되는 경우가 드뭅니다. JSON `PATCH` 요청이나 변경된 내용만 보내는 Inertia 폼은 사용자가 건드리지 않은 필드를 누락합니다. 이러한 요청에서 누락된 필드는 "현재 값 유지"를 의미하고, `null`은 "값 지우기"를 의미합니다.

<!-- Declare those fields as `validation.Sometimes[T]`. When the request leaves a field out, its `Present` is `false`, and validation skips all of its rules, `rule.Required` included. When the request sends it, `Present` is `true`, `Value` holds what it sent, and its rules run as usual: -->
이러한 필드를 `validation.Sometimes[T]`로 선언하세요. 요청에서 필드를 누락하면 해당 필드의 `Present`는 `false`이며, 유효성 검사는 `rule.Required`을 포함한 해당 필드의 모든 규칙을 건너뜁니다. 요청에서 필드를 보내면 `Present`는 `true`이고, `Value`에는 보낸 값이 저장되며, 해당 필드의 규칙은 평소처럼 실행됩니다:

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (EditProfile) Rules() validation.Rules {
	return validation.Rules{
		"name": {rule.Required, rule.Max(255)},
		"bio":  {rule.Max(1000)},
	}
}

func Update(r *web.Request) *web.Response {
	var form EditProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	changes := map[string]any{}
	if name, ok := form.Name.Get(); ok {
		changes["name"] = name
	}
	if bio, ok := form.Bio.Get(); ok {
		changes["bio"] = bio
	}

	// Save the changes...

	return web.Back()
}
```

<!--
| The request | `Name` | `Bio` |
| --- | --- | --- |
| Leaves out both fields | Not present | Not present |
| Sends `name` as `"Taylor"` | Present, `"Taylor"` | Not present |
| Sends `bio` as `null` or blank | Not present | Present, `nil` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | Not present |
-->
| 요청 | `Name` | `Bio` |
| --- | --- | --- |
| 두 필드 모두 생략 | 존재하지 않음 | 존재하지 않음 |
| `name`을 `"Taylor"`로 전송 | 있음, `"Taylor"` | 없음 |
| `bio`을 `null` 또는 빈 값으로 전송 | 없음 | 있음, `nil` |
| `name`을 `null` 또는 빈 값으로 전송 | 실패: "The name field is required." | 없음 |

<!-- So `rule.Required` on a `Sometimes` field means "not empty, if sent". When a `Sometimes` field holds a struct, a missing field also skips the rules of the fields inside the struct, so `"address.city": {rule.Required}` applies only when the request sends an `address`. -->
따라서 `Sometimes` 필드의 `rule.Required`는 "전송된 경우 비어 있지 않아야 함"을 의미합니다. `Sometimes` 필드가 구조체를 담고 있을 때 해당 필드가 누락되면 구조체 내부 필드의 규칙도 건너뛰므로, `"address.city": {rule.Required}`는 요청에서 `address`를 전송할 때만 적용됩니다.

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- A field reports every rule it fails, so a username that's too short and has a space in it gets two messages. If you'd rather show one message at a time, put `rule.Bail` first in the field's rules, and Laravel stops checking that field after its first failure: -->
필드는 통과하지 못한 모든 규칙을 보고하므로, 사용자 이름이 너무 짧고 공백도 포함하면 두 개의 메시지가 표시됩니다. 한 번에 하나의 메시지만 표시하려면 필드의 규칙 맨 앞에 `rule.Bail`를 넣으세요. 그러면 Laravel은 해당 필드에서 첫 번째 실패가 발생한 후 검사를 중단합니다:

```go
"username": {rule.Bail, rule.Required, rule.Min(3), rule.AlphaDash},
```

<!-- `Bail` stops only its own field, so the user still sees every field that needs fixing. When `rule.Required` or another presence rule fails, Laravel skips the rest of that field's rules even without `Bail`. -->
`Bail`는 해당 필드의 검사만 중단하므로, 사용자는 수정이 필요한 모든 필드를 계속 확인할 수 있습니다. `rule.Required` 또는 다른 존재 여부 규칙을 통과하지 못하면, Laravel은 `Bail`가 없어도 해당 필드의 나머지 규칙을 건너뜁니다.

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails, you don't build the response yourself. Laravel picks the response from the kind of request and the route it came in on: -->
유효성 검사에 실패했을 때 직접 응답을 만들 필요는 없습니다. Laravel은 요청 유형과 요청이 들어온 라우트에 따라 응답을 선택합니다:

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input). Password fields and uploaded files are never kept.
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that [expects JSON](requests.md#content-negotiation), or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web` 그룹의 라우트에 있는 브라우저 폼은 이전 페이지로 리디렉션됩니다. 오류와 제출된 입력은 세션에 저장되므로 폼에서 [show them](#errors-and-old-input) 수 있습니다. 비밀번호 필드와 업로드된 파일은 절대 보관되지 않습니다.
- [Inertia](inertia.md#validation-errors) 폼도 동일하게 리디렉션되며, 페이지는 `errors` prop으로 오류를 받습니다.
- [expects JSON](requests.md#content-negotiation) 요청이나 `api` 그룹의 라우트는 오류가 JSON으로 담긴 `422 Unprocessable Content` 응답을 받습니다.
- 세션이 없는 라우트로 보내는 브라우저 요청은 리디렉션을 통해 오류를 전달할 수 없으므로 `422` 오류 페이지를 받습니다.

<!-- The JSON response's `message` holds the first error and a count of the others. Its `errors` object holds each field's messages, and the key of a nested field has dots between its levels: -->
JSON 응답의 `message`에는 첫 번째 오류와 나머지 오류의 개수가 담깁니다. `errors` 객체에는 각 필드의 메시지가 담기며, 중첩된 필드의 키는 각 수준 사이에 점이 들어갑니다:

```json
{
    "message": "The title field is required. (and 1 more error)",
    "errors": {
        "title": ["The title field is required."],
        "author.name": ["The author.name field is required."]
    }
}
```

<a name="errors-and-old-input"></a>
<!-- ## Displaying errors and old input -->
## Displaying errors and old input

<!-- After a failed form redirects back, the next request has the errors and the user's input in the session. In a [view](views.md), `old` returns a field's submitted value and takes an optional default. `error` returns the field's first error message: -->
유효성 검사에 실패한 폼이 이전 페이지로 리디렉션된 후, 다음 요청의 세션에는 오류와 사용자의 입력이 담겨 있습니다. [view](views.md)에서 `old`는 필드에 제출된 값을 반환하며 선택적으로 기본값을 받습니다. `error`는 해당 필드의 첫 번째 오류 메시지를 반환합니다:

```html
<!-- resources/views/posts/create.html -->

<form method="POST" action="{{route "posts.store"}}">
    {{csrfField}}

    <label for="title">Title</label>
    <input id="title" name="title" value="{{old "title"}}">

    {{with error "title"}}<p class="error">{{.}}</p>{{end}}

    <button>Publish</button>
</form>
```

<!-- Views read the errors and old input from the session, so the handler that shows the form doesn't pass them to the view: -->
뷰는 세션에서 오류와 이전 입력을 읽으므로, 폼을 표시하는 핸들러는 이를 뷰에 전달하지 않습니다:

```go
func Create(r *web.Request) *web.Response {
	return web.View("posts.create", nil)
}
```

<!-- Laravel flashes the errors and old input, so the session removes them after the request that shows the form. To show every field's messages in a list above the form, use `errors`. To learn more, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). Outside a view, `r.Session().Errors("")` returns the errors and `r.Session().OldInput("title")` returns a field's old input. -->
Laravel은 오류와 이전 입력을 플래시 데이터로 저장하므로, 폼을 표시하는 요청이 끝나면 세션에서 제거됩니다. 폼 위에 모든 필드의 메시지를 목록으로 표시하려면 `errors`을 사용하세요. 자세한 내용은 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input) 섹션을 참고하세요. 뷰 외부에서는 `r.Session().Errors("")`이 오류를 반환하고 `r.Session().OldInput("title")`이 필드의 이전 입력을 반환합니다.

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field names, such as a login form and a sign-up form that both have `email`, give each form's errors a bag of their own, so an error from one form doesn't show under the other. Validate with `r.ValidateIn` and the bag's name, then pass the same name to `error` in your view: -->
로그인 폼과 회원 가입 폼이 모두 `email`을 포함하는 경우처럼, 페이지에 필드 이름이 같은 폼이 두 개 있다면 각 폼의 오류를 별도의 오류 백에 넣으세요. 그러면 한 폼의 오류가 다른 폼 아래에 표시되지 않습니다. `r.ValidateIn`과 오류 백 이름으로 유효성을 검사한 다음, 뷰에서 `error`에 같은 이름을 전달하세요:

```go
var form Login
if err := r.ValidateIn("login", &form); err != nil {
	return web.Fail(err)
}
```

```html
{{with error "email" "login"}}<p class="error">{{.}}</p>{{end}}
```

<!-- `r.Validate` puts its errors in the default bag, which `error` and `errors` read when you don't name a bag. -->
`r.Validate`은 오류를 기본 오류 백에 넣으며, 오류 백 이름을 지정하지 않으면 `error`과 `errors`이 이 백을 읽습니다.

<a name="rules-from-the-request"></a>
<!-- ## Rules from the request -->
## Rules from the request

<!-- Sometimes a field's rules depend on more than the field itself, such as a choice that only some users may pick, or a field whose format depends on another field. For these forms, give the `Rules` method a `*web.Request` parameter. `Validate` calls the method after it binds the input, so `Rules` can read the form's fields, the logged-in user, and [feature flags](feature-flags.md). When `Rules` can't build the rules, such as when a feature check fails, it returns the error, and `Validate` returns that error too. -->
일부 사용자만 선택할 수 있는 항목이나 형식이 다른 필드에 따라 달라지는 필드처럼, 필드의 규칙이 필드 자체 외의 요소에 의존하는 경우가 있습니다. 이런 폼에서는 `Rules` 메서드에 `*web.Request` 매개변수를 추가하세요. `Validate`는 입력을 바인딩한 후 이 메서드를 호출하므로, `Rules`은 폼의 필드, 로그인한 사용자, [feature flags](feature-flags.md)을 읽을 수 있습니다. 기능 확인에 실패하는 등의 이유로 `Rules`이 규칙을 구성할 수 없으면 오류를 반환하며, `Validate`도 해당 오류를 반환합니다.

<!-- For example, this uptime monitor checks a URL or a host name depending on the monitor's kind, and only users with the `PingMonitors` feature may create ping monitors: -->
예를 들어, 이 가동 시간 모니터는 모니터 종류에 따라 URL 또는 호스트 이름을 검사하며, `PingMonitors` 기능이 있는 사용자만 ping 모니터를 생성할 수 있습니다:

```go
package monitors

import (
	"github.com/laravel/go-framework/feature"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/features"
	"app/models"
)

type StoreMonitor struct {
	Kind   string `json:"kind"`
	Target string `json:"target"`
}

func (form StoreMonitor) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()
	pings, err := feature.For(user).Active(r, features.PingMonitors)
	if err != nil {
		return nil, err
	}

	kinds := []string{"http"}
	if pings {
		kinds = append(kinds, "ping")
	}

	target := rule.Regex(`^[A-Za-z0-9.-]+$`)
	if form.Kind == "http" {
		target = rule.URL
	}

	return validation.Rules{
		"kind":   {rule.Required, rule.In(kinds...)},
		"target": {rule.Required, target},
	}, nil
}

func Store(r *web.Request) *web.Response {
	var form StoreMonitor
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Create the monitor...

	return web.Back()
}
```

<!-- A form has one `Rules` method, which takes the request or takes nothing. -->
폼에는 `Rules` 메서드가 하나 있으며, 이 메서드는 요청을 받거나 아무것도 받지 않습니다.

<!-- When a rule needs a value the handler already has, such as a team the handler loaded from the URL, give the form an unexported field for the value, and set the field before you call `Validate`. Binding the input leaves unexported fields alone, so `Rules` can read the value you set: -->
핸들러가 URL에서 불러온 팀처럼 규칙에 필요한 값을 핸들러가 이미 가지고 있다면, 폼에 해당 값을 저장할 비공개 필드를 추가하고 `Validate`을 호출하기 전에 필드 값을 설정하세요. 입력을 바인딩할 때 비공개 필드는 그대로 유지되므로, `Rules`은 설정한 값을 읽을 수 있습니다:

```go
package teams

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateTeam struct {
	Name string `json:"name"`
	team models.Team
}

func (form UpdateTeam) Rules() validation.Rules {
	limit := 50
	if form.team.Premium {
		limit = 255
	}

	return validation.Rules{
		"name": {rule.Required, rule.Max(limit)},
	}
}

func Update(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateTeam{team: team}
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Rename the team...

	return web.Back()
}
```

<!-- An `if` in `Rules` works as a conditional rule, so you may use an `if` for any rule that applies only sometimes. You may also build a rule from a value in the request, such as the row that [`Unique`](#ignoring-a-row) should ignore. -->
`Rules`의 `if`은 조건부 규칙으로 작동하므로, 특정 경우에만 적용되는 모든 규칙에 `if`을 사용할 수 있습니다. 또한 [`Unique`](#ignoring-a-row)이 무시해야 하는 행처럼 요청에 포함된 값으로 규칙을 구성할 수도 있습니다.

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- An update form should check that the user may change the record before it checks the input, so a stranger who submits the form sees a `403` rather than validation errors. Give the form type an `Authorize` method, and `Validate` calls that method first. When `Authorize` returns an error, `Validate` returns the error without validating the input. For example, this form lets only a team's owner rename the team: -->
수정 폼은 입력을 검사하기 전에 사용자가 해당 레코드를 변경할 권한이 있는지 확인해야 합니다. 그러면 권한이 없는 사람이 폼을 제출했을 때 유효성 검사 오류 대신 `403`을 보게 됩니다. 폼 타입에 `Authorize` 메서드를 정의하면 `Validate`가 이 메서드를 먼저 호출합니다. `Authorize`가 오류를 반환하면 `Validate`는 입력을 검증하지 않고 해당 오류를 반환합니다. 예를 들어, 이 폼은 팀 소유자만 팀 이름을 변경할 수 있게 합니다:

```go
package teams

import (
	"github.com/laravel/go-framework/auth"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type RenameTeam struct {
	Name string `json:"name"`
}

func (RenameTeam) Authorize(r *web.Request) error {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return err
	}

	user := r.User[models.User]()
	if user == nil || user.ID != team.OwnerID {
		return auth.Deny("Only the team's owner can rename it.")
	}

	return nil
}

func (RenameTeam) Rules() validation.Rules {
	return validation.Rules{"name": {rule.Required, rule.Max(255)}}
}
```

<!-- Laravel has functions for the two most common checks, which you may return from `Authorize`. For example, any logged-in user may comment on a post. `auth.Authenticated(r)` lets any logged-in user submit the form. It sends a guest to the login page, or gives a `401` to a request that expects JSON: -->
Laravel은 가장 일반적인 두 가지 검사를 위한 함수를 제공하며, `Authorize`에서 이 함수의 결과를 반환할 수 있습니다. 예를 들어, 로그인한 사용자라면 누구나 게시물에 댓글을 달 수 있습니다. `auth.Authenticated(r)`는 로그인한 모든 사용자가 폼을 제출할 수 있게 합니다. 비로그인 사용자는 로그인 페이지로 보내고, JSON을 기대하는 요청에는 `401`를 반환합니다:

```go
func (StoreComment) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}
```

<!-- To check one of your policy's abilities instead, such as whether the user may update a post, return `auth.Authorize(r, ability)`. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
대신 사용자가 게시물을 수정할 수 있는지와 같은 정책의 권한 중 하나를 확인하려면 `auth.Authorize(r, ability)`를 반환하세요. 자세한 내용은 권한 부여 가이드의 [authorizing a form](authorization.md#authorizing-a-form) 섹션을 참고하세요.

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Sometimes your handler finds a problem after validation passes, such as a booking whose arrival date is already in the past. To reject the input from your handler, return `web.Invalid` with the field and its message. Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors: -->
유효성 검사를 통과한 후에 핸들러가 문제를 발견하는 경우도 있습니다. 예를 들어, 예약의 도착 날짜가 이미 과거인 경우입니다. 핸들러에서 입력을 거부하려면 필드와 해당 메시지를 담아 `web.Invalid`를 반환하세요. Laravel은 브라우저를 오류 및 사용자 입력과 함께 폼으로 다시 리디렉션하고, API 클라이언트에는 오류 목록이 담긴 `422` JSON 응답을 반환합니다:

```go
package bookings

import (
	"time"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreBooking struct {
	StartsOn string `json:"starts_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.DateFormat(time.DateOnly)},
	}
}

func Store(r *web.Request) *web.Response {
	var form StoreBooking
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	startsOn, _ := time.ParseInLocation(time.DateOnly, form.StartsOn, time.Local)
	if startsOn.Before(date.Today(r)) {
		return web.Invalid("starts_on", "The arrival date can't be in the past.")
	}

	// Store the booking...

	return web.RedirectRoute("bookings.index")
}
```

<!-- To reject a nested field, name the field by its path, such as `items.0.quantity`. If you need to reject several fields at once, or to put the errors in a form's bag on a page with [several forms](#pages-with-several-forms), fail with a `web.InputError` of your own: -->
중첩된 필드를 거부하려면 `items.0.quantity`처럼 필드의 경로를 지정하세요. 여러 필드를 한 번에 거부하거나, [several forms](#pages-with-several-forms)가 있는 페이지에서 오류를 특정 폼의 오류 백에 넣어야 한다면, 직접 만든 `web.InputError`로 실패를 처리하세요:

```go
return web.Fail(&web.InputError{
	Bag: "booking",
	Fields: validation.Errors{
		{Field: "starts_on", Messages: []string{"The arrival date can't be in the past."}},
		{Field: "guests", Messages: []string{"Only 4 guests fit in this room."}},
	},
})
```

<a name="responding-to-invalid-input-yourself"></a>
<!-- ### Responding to invalid input yourself -->
### Responding to invalid input yourself

<!-- Most handlers pass a validation error to `web.Fail`. If you'd like to decide what happens when validation fails, look for a `*web.InputError` with `errors.AsType`. For example, a coupon form in a page's sidebar might send the shopper to the cart rather than back to the previous page. This handler flashes the errors and the input, then redirects to `/cart`: -->
대부분의 핸들러는 유효성 검사 오류를 `web.Fail`에 전달합니다. 유효성 검사에 실패했을 때의 동작을 직접 결정하려면 `errors.AsType`로 `*web.InputError`를 확인하세요. 예를 들어, 페이지 사이드바의 쿠폰 폼은 구매자를 이전 페이지 대신 장바구니로 보낼 수 있습니다. 이 핸들러는 오류와 입력을 플래시 데이터로 저장한 다음 `/cart`로 리디렉션합니다:

```go
var form ApplyCoupon
err := r.Validate(&form)

if invalid, ok := errors.AsType[*web.InputError](err); ok {
	r.Session().FlashErrors(invalid.Bag, invalid.Fields)

	return web.Redirect("/cart").WithInput(r.All())
}
if err != nil {
	return web.Fail(err)
}
```

<!-- Any other error means validation couldn't finish, such as a database outage during a [`Unique` rule](#database-records). Pass that error to `web.Fail`, so Laravel reports it. -->
그 밖의 오류는 유효성 검사를 끝내지 못했다는 뜻입니다. 예를 들어, [`Unique` rule](#database-records) 중에 데이터베이스 장애가 발생한 경우입니다. Laravel이 해당 오류를 보고할 수 있도록 `web.Fail`에 전달하세요.

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
목록 페이지는 `/issues?priority=high&assignee=7`처럼 쿼리 문자열에서 필터를 읽는 경우가 많습니다. 사용자는 이러한 URL을 북마크에 저장하고 공유하므로, 더 이상 유효하지 않은 값이 필터로 전달될 수 있습니다. 북마크를 열어 접속한 사용자에게는 오류를 표시할 폼이 있는 이전 페이지가 없으므로, 뒤로 리디렉션해도 도움이 되지 않습니다. 잘못된 필터를 제외하고 목록을 보여주는 편이 낫습니다.

<!-- To drop the bad filters, call `r.ValidateLenient` instead of `r.Validate`. `ValidateLenient` binds every field that passes. It leaves each field that fails its rules or doesn't fit its type at its zero value, such as an unknown priority or `assignee=abc` for an `int64`: -->
잘못된 필터를 제외하려면 `r.Validate` 대신 `r.ValidateLenient`을 호출하세요. `ValidateLenient`은 통과한 모든 필드를 바인딩합니다. 알 수 없는 우선순위나 `int64`에 대한 `assignee=abc`처럼 규칙을 통과하지 못하거나 타입에 맞지 않는 필드는 각각 제로 값으로 남겨 둡니다:

```go
package issues

import (
	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type IssueFilters struct {
	Priority string                       `json:"priority"`
	Assignee int64                        `json:"assignee"`
	Search   validation.Sometimes[string] `json:"q,omitzero"`
	Labels   []int64                      `json:"labels"`
}

func (IssueFilters) Rules() validation.Rules {
	return validation.Rules{
		"priority": {rule.In("low", "high")},
		"q":        {rule.Max(100)},
	}
}

func Index(r *web.Request) *web.Response {
	var filters IssueFilters
	if err := r.ValidateLenient(&filters); err != nil {
		return web.Fail(err)
	}

	// Query the issues that match the filters...

	return inertia.Render("Issues/Index", inertia.Props{"filters": filters})
}
```

<!-- `/issues?priority=bogus&assignee=7` reaches the rest of the handler with `Priority` empty and `Assignee` set to `7`. A field fails as a whole, so `labels[]=1&labels[]=urgent` leaves `Labels` empty. `ValidateLenient` returns an error only when validation couldn't run, such as a [`Unique` rule](#database-records) whose query failed. -->
`/issues?priority=bogus&assignee=7`은 `Priority`이 비어 있고 `Assignee`가 `7`으로 설정된 상태로 핸들러의 나머지 부분에 도달합니다. 필드는 전체가 실패한 것으로 처리되므로 `labels[]=1&labels[]=urgent`는 `Labels`를 비워 둡니다. `ValidateLenient`은 쿼리가 실패한 [`Unique` rule](#database-records)처럼 유효성 검사를 실행할 수 없었던 경우에만 오류를 반환합니다.

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The rules are in the `github.com/laravel/go-framework/validation/rule` package. You call a rule that takes settings as a function, such as `rule.Max(255)`, and use a rule without settings as a value, such as `rule.Required`: -->
규칙은 `github.com/laravel/go-framework/validation/rule` 패키지에 있습니다. 설정을 받는 규칙은 `rule.Max(255)`처럼 함수로 호출하고, 설정이 없는 규칙은 `rule.Required`처럼 값으로 사용합니다:

```go
"title": {rule.Required, rule.Max(255)},
```

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

<!-- Most rules skip a field that's missing or empty. These rules check whether the field is there at all, so Laravel runs them even when the field is missing or empty: -->
대부분의 규칙은 누락되거나 비어 있는 필드를 건너뜁니다. 다음 규칙은 필드가 존재하는지 자체를 확인하므로, Laravel은 필드가 누락되거나 비어 있어도 이 규칙들을 실행합니다:

<!--
| Rule | Passes |
| --- | --- |
| `Required` | Present and not empty. `0` and `false` pass |
| `Filled` | Not empty, if it's present |
| `Present` | Present, even if empty |
| `Missing` | Absent. Even a `null` fails |
| `Prohibited` | Absent or empty |
| `Accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"`, as a checked box sends |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `Required` | 존재하고 비어 있지 않음. `0` 및 `false`는 통과 |
| `Filled` | 존재하는 경우 비어 있지 않음 |
| `Present` | 비어 있더라도 존재함 |
| `Missing` | 존재하지 않아야 합니다. `null`도 통과하지 못합니다 |
| `Prohibited` | 없거나 비어 있음 |
| `Accepted` | 체크된 체크박스가 전송하는 `"yes"`, `"on"`, `"1"`, `1`, `true` 또는 `"true"` |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false` 또는 `"false"` |

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

<!--
| Rule | Passes |
| --- | --- |
| `In("draft", "published")` | One of the choices. A list passes when every item is one |
| `NotIn("admin", "root")` | None of the choices |
| `Confirmed` | The same as the `<name>_confirmation` field, such as `password_confirmation` |
| `Same("email")` | The same as another field |
| `Different("username")` | Different from another field |
| `Alpha` | Letters only |
| `AlphaNum` | Letters and numbers |
| `AlphaDash` | Letters, numbers, dashes, and underscores |
| `ASCII` | ASCII characters only |
| `Lowercase`, `Uppercase` | Text that is already lowercase, or uppercase |
| `StartsWith("+1", "+44")`, `EndsWith(".jpg")` | Starts or ends with one of the given strings |
| `DoesntStartWith("_")`, `DoesntEndWith(".exe")` | Starts or ends with none of the given strings |
| `Digits(4)`, `DigitsBetween(4, 6)` | Exactly 4 digits, or 4 to 6 |
| `MinDigits(4)`, `MaxDigits(6)` | At least 4 digits, or at most 6 |
| `String` | Text, for a field of type `any` |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `In("draft", "published")` | 선택지 중 하나인 경우. 목록은 모든 항목이 선택지 중 하나일 때 통과 |
| `NotIn("admin", "root")` | 어떤 선택지와도 일치하지 않음 |
| `Confirmed` | `<name>_confirmation` 필드와 같음. 예: `password_confirmation` |
| `Same("email")` | 다른 필드와 같음 |
| `Different("username")` | 다른 필드와 다름 |
| `Alpha` | 문자만 허용 |
| `AlphaNum` | 문자와 숫자 |
| `AlphaDash` | 문자, 숫자, 대시 및 밑줄 |
| `ASCII` | ASCII 문자만 포함 |
| `Lowercase`, `Uppercase` | 이미 소문자 또는 대문자로 되어 있는 텍스트 |
| `StartsWith("+1", "+44")`, `EndsWith(".jpg")` | 주어진 문자열 중 하나로 시작하거나 끝남 |
| `DoesntStartWith("_")`, `DoesntEndWith(".exe")` | 주어진 문자열 중 어느 것으로도 시작하거나 끝나지 않음 |
| `Digits(4)`, `DigitsBetween(4, 6)` | 정확히 4자리 숫자 또는 4~6자리 숫자 |
| `MinDigits(4)`, `MaxDigits(6)` | 최소 4자리 또는 최대 6자리 |
| `String` | `any` 타입의 필드에 대한 텍스트 |

<!-- `In` and `NotIn` also take the constants of an enum type, such as `rule.In(StatusDraft, StatusPublished)`. The rules compare each constant as a request would send it, so an `int` enum without a `MarshalText` method accepts `0` and `1`. If your choices are in a `[]string`, spread the slice into `In`, as in `rule.In(kinds...)`. -->
`In`와 `NotIn`는 `rule.In(StatusDraft, StatusPublished)`와 같은 열거형 타입의 상수도 받습니다. 이 규칙들은 각 상수를 요청에서 전송되는 형태로 비교하므로, `MarshalText` 메서드가 없는 `int` 열거형은 `0`와 `1`를 허용합니다. 선택 항목이 `[]string`에 있다면, `rule.In(kinds...)`처럼 슬라이스를 펼쳐서 `In`에 전달하세요.

<a name="sizes-and-numbers"></a>
<!-- ### Sizes and numbers -->
### Sizes and numbers

<!-- Size rules measure a field by its Go type: characters for a `string`, the value for a number, items for a slice or map, and kilobytes for an upload. So `rule.Max(255)` on a title allows 255 characters, and on an `int` it allows up to 255: -->
크기 규칙은 필드의 Go 타입에 따라 크기를 측정합니다. `string`는 문자 수, 숫자는 값, 슬라이스나 맵은 항목 수, 업로드는 킬로바이트 단위로 측정합니다. 따라서 제목에 `rule.Max(255)`를 적용하면 255자를 허용하고, `int`에 적용하면 최대 255까지 허용합니다:

<!--
| Rule | Passes |
| --- | --- |
| `Min(1)`, `Max(100)` | A size of at least 1, or at most 100 |
| `Between(1, 99)` | A size from 1 to 99, inclusive |
| `Size(2)` | A size of exactly 2 |
| `GT("minimum")`, `GTE("minimum")` | Greater than another field, or greater than or equal |
| `LT("price")`, `LTE("price")` | Less than another field, or less than or equal |
| `Decimal(2)` | A number with exactly 2 decimal places |
| `DecimalBetween(2, 4)` | A number with 2 to 4 decimal places |
| `MultipleOf(5)` | A multiple of 5 |
| `Numeric`, `Integer`, `Boolean` | A number, a whole number, or a boolean, for a field of type `any` or `string` |
| `List` | A list whose keys run 0, 1, 2, and so on |
| `Distinct` | A list item that no other item repeats, as in `"tags.*": {rule.Distinct}` |
| `Contains("editor")` | A list that includes every one of the given items. Items compare exactly, so `Contains("1")` doesn't pass the JSON number `1` |
| `DoesntContain("admin")` | A list that includes none of the given items |
| `AllowedKeys("theme", "locale")` | A map or object whose keys are all among these |
| `RequiredKeys("theme")` | A map or object that has every one of these keys |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `Min(1)`, `Max(100)` | 크기가 최소 1 이상이거나 최대 100 이하 |
| `Between(1, 99)` | 1 이상 99 이하의 크기 |
| `Size(2)` | 크기가 정확히 2인 경우 |
| `GT("minimum")`, `GTE("minimum")` | 다른 필드보다 크거나, 크거나 같음 |
| `LT("price")`, `LTE("price")` | 다른 필드보다 작거나, 작거나 같음 |
| `Decimal(2)` | 소수점 이하 자릿수가 정확히 2인 숫자 |
| `DecimalBetween(2, 4)` | 소수 자릿수가 2~4인 숫자 |
| `MultipleOf(5)` | 5의 배수 |
| `Numeric`, `Integer`, `Boolean` | `any` 또는 `string` 타입의 필드에 대해 숫자, 정수 또는 불리언인 경우 |
| `List` | 키가 0, 1, 2 등으로 이어지는 목록 |
| `Distinct` | `"tags.*": {rule.Distinct}`처럼 다른 항목과 중복되지 않는 목록 항목 |
| `Contains("editor")` | 주어진 항목을 모두 포함하는 목록. 항목은 정확히 일치해야 하므로 `Contains("1")`은 JSON 숫자 `1`에 대해 통과하지 못합니다 |
| `DoesntContain("admin")` | 주어진 항목을 하나도 포함하지 않는 목록 |
| `AllowedKeys("theme", "locale")` | 모든 키가 지정된 키에 포함되는 맵 또는 객체 |
| `RequiredKeys("theme")` | 지정된 키가 모두 있는 맵 또는 객체 |

<!-- For example, a user's preferences might arrive as a map of settings. You don't want to store keys your application doesn't know about, and every user needs a theme. `AllowedKeys` rejects keys you don't expect, and `RequiredKeys` requires some keys to exist: -->
예를 들어, 사용자의 환경설정은 설정 맵으로 전달될 수 있습니다. 애플리케이션이 알지 못하는 키는 저장하지 않아야 하며, 모든 사용자에게는 테마가 필요합니다. `AllowedKeys`은 예상하지 않은 키를 거부하고, `RequiredKeys`은 특정 키가 반드시 존재하도록 요구합니다:

```go
type UpdatePreferences struct {
	Preferences map[string]string `json:"preferences"`
}

func (UpdatePreferences) Rules() validation.Rules {
	return validation.Rules{
		"preferences": {
			rule.Required,
			rule.AllowedKeys("theme", "locale"),
			rule.RequiredKeys("theme"),
		},
	}
}
```

<!-- `Decimal` counts the decimal places the user wrote. With `rule.Decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. `MultipleOf` divides exactly, without a float's rounding, so `rule.MultipleOf(0.01)` passes `"19.99"`. For example, this form accepts a price in whole cents that can't be negative, and a quantity sold by the dozen: -->
`Decimal`은 사용자가 입력한 소수 자릿수를 셉니다. `rule.Decimal(2)`을 사용하면 `"12.50"`는 통과하지만, `"12"`, `"12.5"`, `"12.500"`는 실패합니다. `MultipleOf`은 부동 소수점 반올림 없이 정확하게 나누므로, `rule.MultipleOf(0.01)`은 `"19.99"`을 통과합니다. 예를 들어, 이 폼은 음수가 될 수 없는 정수 센트 단위의 가격과 12개 단위로 판매되는 수량을 허용합니다:

```go
type StoreProduct struct {
	Price    numeric.Decimal `json:"price"`
	Quantity int             `json:"quantity"`
}

func (StoreProduct) Rules() validation.Rules {
	return validation.Rules{
		"price":    {rule.Required, rule.Decimal(2), rule.Min(0)},
		"quantity": {rule.Required, rule.MultipleOf(12)},
	}
}
```

<!-- For money and other exact amounts, declare the field as a `numeric.Decimal` from `github.com/laravel/go-framework/numeric` rather than a `float64`. A `float64` field receives an approximate value. -->
금액이나 그 밖의 정확한 수량을 다룰 때는 필드를 `float64` 대신 `github.com/laravel/go-framework/numeric`의 `numeric.Decimal`으로 선언하세요. `float64` 필드는 근삿값을 받습니다.

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `AllowedKeys`, and sending only `locale` fails `RequiredKeys`. A custom message for `allowed_keys` may name the keys it rejected with `:unexpected`. -->
`{"preferences": {"theme": "dark"}}`은 통과합니다. `admin` 키는 `AllowedKeys` 검증에 실패하고, `locale`만 보내면 `RequiredKeys` 검증에 실패합니다. `allowed_keys`의 사용자 지정 메시지에서는 `:unexpected`을 사용하여 거부된 키의 이름을 표시할 수 있습니다.

<a name="dates-and-times"></a>
<!-- ### Dates and times -->
### Dates and times

<!-- When a form asks for a date, such as a booking's arrival and departure, you'll want to check that the text is a real date and that the dates are in the right order. The date rules compare one field with another by the field's name: -->
폼에서 예약의 도착일과 출발일 같은 날짜를 요청할 때는 텍스트가 실제로 유효한 날짜인지, 날짜 순서가 올바른지 확인해야 합니다. 날짜 규칙은 필드 이름을 사용하여 한 필드를 다른 필드와 비교합니다:

<!--
| Rule | Passes |
| --- | --- |
| `Date` | A real calendar date, such as `2026-02-28` |
| `DateTime` | A timestamp with seconds and a UTC offset, such as `2026-02-28T09:30:00Z`, which a `time.Time` field reads |
| `DateFormat("02/01/2006")` | Text in exactly one of the layouts, written as for `time.Parse` |
| `Timezone` | A time zone name, such as `America/Chicago` |
| `After("starts_on")`, `AfterOrEqual("starts_on")` | After another field's date or time, or on or after it |
| `Before("ends_on")`, `BeforeOrEqual("ends_on")` | Before another field's date or time, or on or before it |
| `DateEquals("starts_on")` | The same as another field's date or time |
| `AfterToday`, `TodayOrAfter` | A date after today, or today or later |
| `BeforeToday`, `TodayOrBefore` | A date before today, or today or earlier |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `Date` | `2026-02-28`과 같은 실제 달력 날짜 |
| `DateTime` | `time.Time` 필드가 읽는 `2026-02-28T09:30:00Z`과 같은, 초와 UTC 오프셋이 포함된 타임스탬프 |
| `DateFormat("02/01/2006")` | `time.Parse`과 같은 방식으로 작성된 레이아웃 중 정확히 하나와 일치하는 텍스트 |
| `Timezone` | `America/Chicago`과 같은 시간대 이름 |
| `After("starts_on")`, `AfterOrEqual("starts_on")` | 다른 필드의 날짜 또는 시간보다 이후이거나, 같거나 이후인 경우 |
| `Before("ends_on")`, `BeforeOrEqual("ends_on")` | 다른 필드의 날짜 또는 시간보다 이전이거나, 같거나 이전인 경우 |
| `DateEquals("starts_on")` | 다른 필드의 날짜 또는 시간과 같음 |
| `AfterToday`, `TodayOrAfter` | 각각 오늘보다 뒤인 날짜, 오늘 또는 그 이후 날짜 |
| `BeforeToday`, `TodayOrBefore` | 각각 오늘보다 앞선 날짜, 오늘 또는 그 이전 날짜 |

<!-- For example, a guest may book a stay that starts today or later, and ends on or after the day it starts: -->
예를 들어, 투숙객은 오늘 이후에 시작하고 시작일 당일 또는 그 이후에 끝나는 숙박을 예약할 수 있습니다:

```go
type StoreBooking struct {
	StartsOn string `json:"starts_on"`
	EndsOn   string `json:"ends_on"`
}

func (StoreBooking) Rules() validation.Rules {
	return validation.Rules{
		"starts_on": {rule.Required, rule.Date, rule.TodayOrAfter},
		"ends_on":   {rule.Required, rule.Date, rule.AfterOrEqual("starts_on")},
	}
}
```

<!-- Laravel compares dates with today's date in UTC, from the application's clock, so a test may move today with the test client's `TravelTo`. For a user in another part of the world, today may already be tomorrow. -->
Laravel은 애플리케이션의 시계에서 가져온 UTC 기준 오늘 날짜와 날짜를 비교하므로, 테스트에서는 테스트 클라이언트의 `TravelTo`를 사용해 오늘 날짜를 바꿀 수 있습니다. 세계의 다른 지역에 있는 사용자에게는 오늘이 이미 내일일 수 있습니다.

<!-- A comparison such as `After` compares two dates, or two timestamps. When both fields hold timestamps, the rule compares the moments they describe, not the clock times as written, so `2026-02-28T09:30:00-05:00` is after `2026-02-28T10:00:00Z`. A field that isn't a date or a timestamp fails with "The ends on field must be a valid date.", and a comparison of a date with a timestamp fails, as does a comparison with a field that's missing. -->
`After` 같은 비교는 두 날짜 또는 두 타임스탬프를 비교합니다. 두 필드 모두 타임스탬프를 담고 있으면, 규칙은 표기된 시각이 아니라 해당 타임스탬프가 나타내는 실제 시점을 비교하므로 `2026-02-28T09:30:00-05:00`는 `2026-02-28T10:00:00Z`보다 이후입니다. 날짜도 타임스탬프도 아닌 필드는 "The ends on field must be a valid date."라는 메시지와 함께 검증에 실패하며, 날짜와 타임스탬프를 비교하는 경우나 누락된 필드와 비교하는 경우에도 검증에 실패합니다.

<!-- A browser's `datetime-local` input sends local time without a UTC offset, such as `2026-02-28T09:30`, which a `time.Time` field can't read. Declare that field as a `string` with `rule.DateFormat("2006-01-02T15:04")`, and parse the text in the handler with `time.ParseInLocation`. -->
브라우저의 `datetime-local` 입력은 `2026-02-28T09:30`처럼 UTC 오프셋이 없는 현지 시각을 전송하며, `time.Time` 필드는 이를 읽을 수 없습니다. 해당 필드를 `string`으로 선언하고 `rule.DateFormat("2006-01-02T15:04")`를 적용한 다음, 핸들러에서 `time.ParseInLocation`를 사용해 텍스트를 파싱하세요.

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!-- Many fields hold text in a well-known format, such as a contact's email address or a webhook's URL. These rules check that the text has that format: -->
많은 필드는 연락처의 이메일 주소나 웹훅의 URL처럼 잘 알려진 형식의 텍스트를 담습니다. 다음 규칙은 텍스트가 해당 형식인지 확인합니다:

<!--
| Rule | Passes |
| --- | --- |
| `Email` | An email address |
| `URL` | An `http` or `https` URL |
| `URLSchemes("https", "wss")` | A URL with one of the schemes |
| `UUID`, `UUIDVersion(7)` | A UUID in its hyphenated form, or one of version 7 |
| `ULID` | A ULID |
| `IP`, `IPv4`, `IPv6` | An IP address |
| `MACAddress` | A MAC address |
| `HexColor` | A color such as `#1e90ff` |
| `JSON` | JSON text |
| `Base64` | Padded Base64 text |
| `Regex("^[A-Z]{3}$")` | Text that matches the pattern |
| `NotRegex("(?i)admin")` | Text that doesn't match the pattern |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `Email` | 이메일 주소 |
| `URL` | `http` 또는 `https` URL |
| `URLSchemes("https", "wss")` | 스킴 중 하나를 사용하는 URL |
| `UUID`, `UUIDVersion(7)` | 하이픈으로 구분된 형식의 UUID 또는 버전 7의 UUID |
| `ULID` | ULID 값 |
| `IP`, `IPv4`, `IPv6` | IP 주소 |
| `MACAddress` | MAC 주소 |
| `HexColor` | `#1e90ff` 같은 색상 |
| `JSON` | JSON 텍스트 |
| `Base64` | 패딩이 있는 Base64 텍스트 |
| `Regex("^[A-Z]{3}$")` | 패턴과 일치하는 텍스트 |
| `NotRegex("(?i)admin")` | 패턴과 일치하지 않는 텍스트 |

<!-- `Email` accepts one address, with letters from any language in its name and its domain, such as `josé@exämple.com`. It rejects a display name such as `Taylor <taylor@example.com>`, a comment, and a domain in brackets such as `user@[127.0.0.1]`. `URL` requires a scheme and a host, as in `https://example.com`, and rejects text that a browser would have to repair first, such as a space in the path or a port past 65535. -->
`Email`는 `josé@exämple.com`처럼 이름과 도메인에 모든 언어의 문자가 포함될 수 있는 단일 주소를 허용합니다. `Taylor <taylor@example.com>`와 같은 표시 이름, 주석, `user@[127.0.0.1]`와 같이 대괄호로 둘러싸인 도메인은 허용하지 않습니다. `URL`는 `https://example.com`처럼 스킴과 호스트가 있어야 하며, 경로의 공백이나 65535을 초과하는 포트 번호처럼 브라우저가 먼저 수정해야 하는 텍스트는 허용하지 않습니다.

<!-- `Regex` and `NotRegex` patterns use Go's `regexp` syntax, which has no lookarounds or backreferences. -->
`Regex` 및 `NotRegex` 패턴은 Go의 `regexp` 구문을 사용하며, 이 구문은 전후방 탐색이나 역참조를 지원하지 않습니다.

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- When a form accepts a file, such as a user's avatar, declare the upload as a `*web.Upload` field. The file rules check a file's contents, not the type the browser claims for it, so a renamed executable doesn't pass `Image`: -->
폼에서 사용자의 아바타와 같은 파일을 받는 경우, 업로드를 `*web.Upload` 필드로 선언하세요. 파일 규칙은 브라우저가 알려 주는 파일 유형이 아니라 파일의 내용을 검사하므로, 이름을 바꾼 실행 파일은 `Image` 검사를 통과하지 못합니다:

<!--
| Rule | Passes |
| --- | --- |
| `File` | An uploaded file |
| `Image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `Mimes("pdf", "zip")` | A file in one of these formats, named by extension |
| `MIMETypes("video/*")` | A file of one of these MIME types. `video/*` passes any video |
| `Extensions("csv")` | A file whose name has one of these extensions |
| `Max(2048)` | A file of at most 2,048 kilobytes |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `File` | 업로드된 파일 |
| `Image` | JPEG, PNG, GIF, BMP 또는 WebP 이미지 |
| `Mimes("pdf", "zip")` | 확장자로 지정된 형식 중 하나에 해당하는 파일 |
| `MIMETypes("video/*")` | 지정된 MIME 유형 중 하나에 해당하는 파일. `video/*`는 모든 동영상을 허용 |
| `Extensions("csv")` | 파일 이름에 지정된 확장자 중 하나가 있는 파일 |
| `Max(2048)` | 크기가 최대 2,048킬로바이트인 파일 |

<!-- For example, this form accepts an image of up to 2 MB as the user's avatar: -->
예를 들어, 이 폼은 최대 2 MB 크기의 이미지를 사용자의 아바타로 허용합니다:

```go
type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (UpdateAvatar) Rules() validation.Rules {
	return validation.Rules{
		"avatar": {rule.Required, rule.Image, rule.Max(2048)},
	}
}
```

<!-- `Extensions` only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. Pair `Extensions` with `Mimes`, which checks the file's contents. -->
`Extensions`은 `.csv`처럼 파일 이름의 끝부분만 확인하므로, 이름이 `contacts.csv`인 파일이 실제로 CSV인지 판별할 수 없습니다. `Extensions`을 파일 내용을 확인하는 `Mimes`와 함께 사용하세요.

<a name="database-records"></a>
<!-- ### Database records -->
### Database records

<!-- Some fields must match your database. A sign-up form shouldn't accept an email address that's already taken, and a form that picks a team should only accept a team that exists. `Unique` checks that no row of a table already has the submitted value, and `Exists` checks that some row of a table has the submitted value. Pass each rule the table's name, then the column's name: -->
일부 필드는 데이터베이스와 일치해야 합니다. 가입 폼은 이미 사용 중인 이메일 주소를 허용해서는 안 되며, 팀을 선택하는 폼은 존재하는 팀만 허용해야 합니다. `Unique`은 제출된 값을 이미 가진 행이 테이블에 없는지 확인하고, `Exists`은 제출된 값을 가진 행이 테이블에 있는지 확인합니다. 각 규칙에 테이블 이름을 전달한 다음 열 이름을 전달하세요:

```go
type StoreMember struct {
	Email  string  `json:"email"`
	TeamID int64   `json:"team_id"`
	TagIDs []int64 `json:"tag_ids"`
}

func (StoreMember) Rules() validation.Rules {
	return validation.Rules{
		"email":     {rule.Required, rule.Email, rule.Unique("users", "email")},
		"team_id":   {rule.Required, rule.Exists("teams", "id")},
		"tag_ids":   {rule.Max(20)},
		"tag_ids.*": {rule.Exists("tags", "id")},
	}
}
```

<!-- Both rules query the request's [database](database.md). When they fail, the user sees messages such as "The email has already been taken." and "The selected team id is invalid." To check each ID in a list, give the rule to the list's items, as `tag_ids.*` does in this example. -->
두 규칙 모두 요청의 [database](database.md)을 쿼리합니다. 검증에 실패하면 사용자에게 "The email has already been taken." 또는 "The selected team id is invalid." 같은 메시지가 표시됩니다. 목록의 각 ID를 확인하려면 이 예제의 `tag_ids.*`처럼 목록의 항목에 규칙을 지정하세요.

<!-- PostgreSQL and SQLite compare text exactly, so `Unique` lets `Taylor@example.com` sign up when `taylor@example.com` already has an account. Lowercase email addresses with `strings.ToLower` before you validate and store them. -->
PostgreSQL과 SQLite는 텍스트를 정확히 비교하므로, `Unique`은 `taylor@example.com`에 이미 계정이 있어도 `Taylor@example.com`의 가입을 허용합니다. 이메일 주소를 검증하고 저장하기 전에 `strings.ToLower`를 사용하여 소문자로 변환하세요.

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `Unique` rule reports the address as taken. Build the rules from the request, where you know whose row it is, and skip that row with `Ignore`. This handler runs behind the [`auth` middleware](authentication.md), so `r.User` always returns a user: -->
사용자가 프로필을 업데이트할 때는 현재 이메일 주소가 이미 `users` 테이블에 있으므로, 기본 `Unique` 규칙은 해당 주소가 사용 중이라고 보고합니다. 누구의 행인지 알 수 있는 요청에서 규칙을 구성하고, `Ignore`로 해당 행을 건너뛰세요. 이 핸들러는 [`auth` middleware](authentication.md)를 거친 뒤 실행되므로, `r.User`는 항상 사용자를 반환합니다:

```go
package profile

import (
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateProfile struct {
	Email string `json:"email"`
}

func (UpdateProfile) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("users", "email").Ignore(user.ID)},
	}, nil
}

func Update(r *web.Request) *web.Response {
	var form UpdateProfile
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Save the email address...

	return web.Back()
}
```

<!-- `Ignore` skips the row whose `id` column holds the ID you pass. When a page edits another record, such as a team on `PUT /teams/{team}`, pass the ID from its URL instead, such as `r.PathValue("team")`. -->
`Ignore`은 `id` 열에 전달한 ID가 들어 있는 행을 건너뜁니다. 페이지에서 `PUT /teams/{team}`의 팀과 같은 다른 레코드를 편집할 때는 `r.PathValue("team")`처럼 해당 URL의 ID를 대신 전달하세요.

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows of a table should count, such as the categories that haven't been archived. `Where` limits a `Unique` or `Exists` rule to the rows that match a [query's conditions](queries.md). For example, this rule accepts only categories that aren't archived: -->
보관 처리되지 않은 카테고리처럼 테이블의 일부 행만 고려해야 할 때가 있습니다. `Where`은 `Unique` 또는 `Exists` 규칙을 [query's conditions](queries.md)와 일치하는 행으로 제한합니다. 예를 들어, 다음 규칙은 보관 처리되지 않은 카테고리만 허용합니다:

```go
"category_id": {
	rule.Required,
	rule.Exists("categories", "id").Where(func(q *db.Query) *db.Query {
		return q.WhereNull("archived_at")
	}),
},
```

<!-- When the condition needs a value from the request, build the rules from the request. For example, an invitation's email address must be unique within the team in the URL, not across all teams: -->
조건에 요청의 값이 필요하면 요청을 바탕으로 규칙을 구성하세요. 예를 들어, 초대에 사용되는 이메일 주소는 모든 팀에서가 아니라 URL에 지정된 팀 내에서 고유해야 합니다:

```go
package invitations

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"
)

type StoreInvitation struct {
	Email string `json:"email"`
}

func (StoreInvitation) Rules(r *web.Request) (validation.Rules, error) {
	team, err := r.PathInt("team")
	if err != nil {
		return nil, err
	}

	return validation.Rules{
		"email": {rule.Required, rule.Email, rule.Unique("members", "email").Where(func(q *db.Query) *db.Query {
			return q.Where("team_id", "=", team)
		})},
	}, nil
}

// POST /teams/{team}/invitations
func Store(r *web.Request) *web.Response {
	var form StoreInvitation
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	// Send the invitation...

	return web.Back().With("status", "Invitation sent.")
}
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- Before a user changes their password or email address, you'll want to confirm that the person at the keyboard knows the current password. `auth.CurrentPassword` checks that the field matches the logged-in user's password: -->
사용자가 비밀번호나 이메일 주소를 변경하기 전에, 키보드를 사용하는 사람이 현재 비밀번호를 알고 있는지 확인해야 합니다. `auth.CurrentPassword`는 필드가 로그인한 사용자의 비밀번호와 일치하는지 확인합니다:

```go
type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (UpdatePassword) Rules() validation.Rules {
	return validation.Rules{
		"current_password": {rule.Required, auth.CurrentPassword},
		"password":         {rule.Required, rule.Min(8), rule.Max(72), rule.Confirmed},
	}
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. It reads the user from the session or a [request guard](authentication.md#authenticating-requests-without-a-session), so it works on routes that run either. -->
비밀번호가 틀리거나 게스트인 경우 이 규칙은 "The password is incorrect."라는 메시지와 함께 실패합니다. 세션이나 [request guard](authentication.md#authenticating-requests-without-a-session)에서 사용자를 읽어 오므로, 둘 중 어느 것을 실행하는 라우트에서도 작동합니다.

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. For example, a checkout form needs a shipping address only when the customer chooses delivery. These rules make a field required, or prohibited, depending on another field: -->
일부 필드는 다른 필드가 특정 값을 가질 때만 중요합니다. 예를 들어, 결제 양식에는 고객이 배송을 선택할 때만 배송 주소가 필요합니다. 다음 규칙은 다른 필드에 따라 필드를 필수로 지정하거나 금지합니다:

<!--
| Rule | Passes |
| --- | --- |
| `RequiredIf("delivery", "ship")` | Required when `delivery` is `ship` |
| `RequiredUnless("delivery", "pickup")` | Required unless `delivery` is `pickup` |
| `RequiredWith("phone", "email")` | Required when any of the fields isn't empty |
| `RequiredWithAll("phone", "email")` | Required when none of the fields is empty |
| `RequiredWithout("phone", "email")` | Required when any of the fields is empty |
| `RequiredWithoutAll("phone", "email")` | Required when all of the fields are empty |
| `RequiredIfAccepted("terms")`, `RequiredIfDeclined("terms")` | Required when the field is accepted, or declined |
| `ProhibitedIf("delivery", "pickup")` | Empty when `delivery` is `pickup` |
| `ProhibitedUnless("delivery", "ship")` | Empty unless `delivery` is `ship` |
| `ProhibitedIfAccepted("terms")`, `ProhibitedIfDeclined("terms")` | Empty when the field is accepted, or declined |
| `Prohibits("phone", "email")` | The other fields must be empty when this one isn't |
| `AcceptedIf("delivery", "ship")`, `DeclinedIf("delivery", "ship")` | Accepted, or declined, when `delivery` is `ship` |
-->
| 규칙 | 통과 조건 |
| --- | --- |
| `RequiredIf("delivery", "ship")` | `delivery`이 `ship`일 때 필수 |
| `RequiredUnless("delivery", "pickup")` | `delivery`이(가) `pickup`이(가) 아니면 필수 |
| `RequiredWith("phone", "email")` | 필드 중 하나라도 비어 있지 않으면 필수 |
| `RequiredWithAll("phone", "email")` | 모든 필드가 비어 있지 않을 때 필수 |
| `RequiredWithout("phone", "email")` | 필드 중 하나라도 비어 있으면 필수 |
| `RequiredWithoutAll("phone", "email")` | 모든 필드가 비어 있을 때 필수 |
| `RequiredIfAccepted("terms")`, `RequiredIfDeclined("terms")` | 해당 필드가 수락되거나 거부된 경우 필수 |
| `ProhibitedIf("delivery", "pickup")` | `delivery`이(가) `pickup`일 때 비어 있음 |
| `ProhibitedUnless("delivery", "ship")` | `delivery`이 `ship`가 아니면 비어 있음 |
| `ProhibitedIfAccepted("terms")`, `ProhibitedIfDeclined("terms")` | 해당 필드가 수락되거나 거부되었을 때 비어 있음 |
| `Prohibits("phone", "email")` | 이 필드가 비어 있지 않으면 다른 필드는 비어 있어야 함 |
| `AcceptedIf("delivery", "ship")`, `DeclinedIf("delivery", "ship")` | `delivery`이(가) `ship`일 때 수락 또는 거절됨 |

<!-- For example, this form requires an address only when the customer chooses shipping: -->
예를 들어, 이 폼은 고객이 배송을 선택한 경우에만 주소를 필수로 요구합니다:

```go
"address": {rule.RequiredIf("delivery", "ship")},
```

<!-- Laravel also has `Present` and `Missing` forms of these rules: `PresentIf`, `PresentUnless`, `PresentWith`, `PresentWithAll`, `MissingIf`, `MissingUnless`, `MissingWith`, and `MissingWithAll`. They check whether the request sent the field at all, rather than whether the field is empty. -->
Laravel에는 이러한 규칙의 `Present` 및 `Missing` 형태도 있습니다: `PresentIf`, `PresentUnless`, `PresentWith`, `PresentWithAll`, `MissingIf`, `MissingUnless`, `MissingWith`, `MissingWithAll`. 이 규칙들은 필드가 비어 있는지가 아니라 요청에서 해당 필드를 보냈는지 자체를 확인합니다.

<!-- For a condition these rules don't cover, add the rule with an `if` in your `Rules` method. To learn more, check out [Rules from the request](#rules-from-the-request). -->
이 규칙들이 다루지 않는 조건은 `Rules` 메서드에서 `if`를 사용하여 규칙을 추가하세요. 자세한 내용은 [Rules from the request](#rules-from-the-request)을 참고하세요.

<a name="nested-objects-and-lists"></a>
<!-- ## Nested objects and lists -->
## Nested objects and lists

<!-- An order form might send a shipping address as an object and its items as a list. To give rules to the fields inside them, write each rule's key as a path through the input, with a dot between levels. A `*` stands for every item of a list: -->
주문 폼은 배송 주소를 객체로, 주문 항목을 리스트로 보낼 수 있습니다. 그 안의 필드에 규칙을 지정하려면 각 규칙의 키를 입력 내 경로로 작성하고, 각 단계 사이를 점으로 구분하세요. `*`는 리스트의 모든 항목을 나타냅니다:

```go
type StoreOrder struct {
	Email   string      `json:"email"`
	Address Address     `json:"address"`
	Items   []OrderItem `json:"items"`
}

type Address struct {
	Street  string `json:"street"`
	Country string `json:"country"`
}

type OrderItem struct {
	SKU      string `json:"sku"`
	Quantity int    `json:"quantity"`
}

func (StoreOrder) Rules() validation.Rules {
	return validation.Rules{
		"email":            {rule.Required, rule.Email},
		"address.street":   {rule.Required},
		"address.country":  {rule.Required, rule.Size(2)},
		"items":            {rule.Required, rule.Min(1)},
		"items.*.sku":      {rule.Required, rule.Distinct},
		"items.*.quantity": {rule.Required, rule.Between(1, 99)},
	}
}
```

<!-- Laravel keys each error by the path the request sent, such as `items.2.quantity`, and the message names the same path: "The items.2.quantity field must be between 1 and 99." To show a friendlier name in the message, give the field a [label](#custom-messages-and-labels). -->
Laravel은 `items.2.quantity`처럼 요청에서 보낸 경로를 각 오류의 키로 사용하며, 메시지에도 같은 경로를 표시합니다: "The items.2.quantity field must be between 1 and 99." 메시지에 더 이해하기 쉬운 이름을 표시하려면 필드에 [label](#custom-messages-and-labels)을 지정하세요.

<!-- When a rule compares an item's field with another field of the same item, use a `*` in the other field's path too. Laravel matches the two `*`s to the same item, so `"items.*.price": {rule.GT("items.*.cost")}` compares each item's price with that item's own cost. -->
규칙이 항목의 필드를 같은 항목의 다른 필드와 비교하는 경우, 다른 필드의 경로에도 `*`를 사용하세요. Laravel은 두 `*`를 같은 항목에 대응시키므로, `"items.*.price": {rule.GT("items.*.cost")}`는 각 항목의 가격을 해당 항목 자체의 원가와 비교합니다.

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- By default, a message names a field by its path in lowercase words, so `last_name` and `lastName` both read "last name". Sometimes you'll want a clearer name, such as "post body" for `body`, or a message in your application's own voice. To name fields yourself, give the struct a `Labels` method. To replace a rule's message, give the struct a `Messages` method: -->
기본적으로 메시지는 필드 경로를 소문자 단어로 바꾸어 필드 이름으로 표시하므로, `last_name`와 `lastName`는 모두 "last name"으로 표시됩니다. 때로는 `body`에 "post body"처럼 더 명확한 이름을 지정하거나, 애플리케이션 고유의 어조로 메시지를 작성하고 싶을 수 있습니다. 필드 이름을 직접 지정하려면 구조체에 `Labels` 메서드를 추가하세요. 규칙의 메시지를 바꾸려면 구조체에 `Messages` 메서드를 추가하세요:

```go
func (StorePost) Labels() validation.Labels {
	return validation.Labels{"body": "post body"}
}

func (StorePost) Messages() validation.Messages {
	return validation.Messages{
		"title.required":  "Every post needs a title.",
		"tags.*.distinct": "Tag #:position is listed twice.",
	}
}
```

<!-- A message key is the field's path and the rule's name in snake case, such as `max` for `rule.Max` and `required_if` for `rule.RequiredIf`. A rule's name alone, such as `required`, replaces its message for every field. Messages may use these placeholders: -->
메시지 키는 필드 경로와 스네이크 케이스로 작성한 규칙 이름으로 구성됩니다. 예를 들어 `rule.Max`에는 `max`를, `rule.RequiredIf`에는 `required_if`를 사용합니다. `required`처럼 규칙 이름만 사용하면 모든 필드에서 해당 규칙의 메시지가 바뀝니다. 메시지에는 다음 플레이스홀더를 사용할 수 있습니다:

<!--
| Placeholder | Replaced with |
| --- | --- |
| `:attribute` | The field's label. `:Attribute` and `:ATTRIBUTE` capitalize it |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | The rule's limit |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:format` | The layout of `DateFormat` |
| `:values` | The values a rule compares with |
| `:index`, `:position` | The index, from 0, or position, from 1, of the item that the key's first `*` stands for |
-->
| 자리 표시자 | 대체되는 내용 |
| --- | --- |
| `:attribute` | 필드의 레이블. `:Attribute` 및 `:ATTRIBUTE`는 레이블의 첫 글자를 대문자로 변환합니다 |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | 규칙의 제한값 |
| `:other`, `:date` | 규칙이 비교 대상으로 삼는 필드의 레이블 |
| `:format` | `DateFormat`의 레이아웃 |
| `:values` | 규칙이 비교하는 대상 값 |
| `:index`, `:position` | 키의 첫 번째 `*`가 나타내는 항목의 인덱스(0부터 시작) 또는 위치(1부터 시작) |

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When none of the built-in rules fits, you may write your own. A rule is any type with a `Validate(ctx context.Context, field validation.Field) error` method. Return `nil` when the field passes, and `field.Fail` with a message when the field fails. Any other error, such as a failed query, means the rule couldn't decide, so validation stops and the request gets a `500`. -->
적합한 내장 규칙이 없으면 직접 규칙을 작성할 수 있습니다. `Validate(ctx context.Context, field validation.Field) error` 메서드가 있는 타입은 모두 규칙이 될 수 있습니다. 필드가 검증을 통과하면 `nil`을 반환하고, 실패하면 메시지와 함께 `field.Fail`을 반환하세요. 쿼리 실패와 같은 다른 오류는 규칙이 판단을 내릴 수 없었다는 뜻이므로, 검증이 중단되고 요청은 `500` 응답을 받습니다.

<!-- For example, this rule passes a coupon code that exists and hasn't expired: -->
예를 들어, 이 규칙은 존재하며 만료되지 않은 쿠폰 코드를 통과시킵니다:

```go
package rules

import (
	"context"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/validation"
)

type ValidCoupon struct{}

func (ValidCoupon) Validate(ctx context.Context, field validation.Field) error {
	exists, err := db.Table("coupons").
		Where("code", "=", field.String()).
		Where("expires_at", ">", date.Now(ctx)).
		Exists(ctx)
	if err != nil {
		return err
	}
	if !exists {
		return field.Fail("The :attribute isn't a valid coupon.")
	}

	return nil
}
```

<!-- `ctx` is the request's context, so `db.Table` queries the request's database, inside the request's transaction when it has one. Add your rule to a form's rules as you would a built-in rule: -->
`ctx`는 요청의 컨텍스트이므로, `db.Table`는 요청의 데이터베이스를 쿼리하며 요청에 트랜잭션이 있으면 해당 트랜잭션 안에서 실행됩니다. 내장 규칙과 같은 방식으로 폼의 규칙에 직접 작성한 규칙을 추가하세요:

```go
"coupon": {rule.Required, rules.ValidCoupon{}},
```

<!-- For a check that only one form needs, you may write the check inline instead. `rule.Func` turns a function into a rule: -->
하나의 폼에서만 필요한 검사는 인라인으로 작성할 수도 있습니다. `rule.Func`는 함수를 규칙으로 변환합니다:

```go
"username": {rule.Func(func(ctx context.Context, field validation.Field) error {
	if field.String() == "admin" {
		return field.Fail("The :attribute is reserved.")
	}

	return nil
})},
```

<!-- Like the built-in rules, a custom rule doesn't run on a field that's missing or empty. To check missing and empty fields too, give the rule an `Implicit() bool` method that returns `true`. -->
내장 규칙과 마찬가지로 사용자 정의 규칙은 누락되거나 비어 있는 필드에서는 실행되지 않습니다. 누락되거나 비어 있는 필드도 검사하려면 규칙에 `true`를 반환하는 `Implicit() bool` 메서드를 추가하세요.

<!-- A number from an HTML form arrives as text, so read the field's value with `field.String`, `field.Number`, or `field.File` rather than by its Go type. To read another field of the same form, such as a start date, call `field.Other("starts_on")`. -->
HTML 폼의 숫자는 텍스트로 전달되므로, Go 타입을 기준으로 읽는 대신 `field.String`, `field.Number` 또는 `field.File`로 필드 값을 읽으세요. 시작 날짜와 같이 같은 폼의 다른 필드를 읽으려면 `field.Other("starts_on")`을 호출하세요.

<!-- If you'd like forms to be able to replace your rule's message, return a `*validation.Failure` with the rule's name in `Rule`. A form's `Messages` method then finds the message by that name, as it does for a built-in rule, such as `"coupon.coupon"` or `"coupon"`. `Replace` fills in placeholders of your own: -->
폼에서 규칙의 메시지를 바꿀 수 있도록 하려면 `Rule`에 규칙 이름을 넣은 `*validation.Failure`을 반환하세요. 그러면 폼의 `Messages` 메서드는 내장 규칙에서와 마찬가지로 `"coupon.coupon"` 또는 `"coupon"`와 같은 이름으로 메시지를 찾습니다. `Replace`는 직접 정의한 플레이스홀더를 채웁니다:

```go
return &validation.Failure{
	Rule:    "coupon",
	Message: "The :attribute must start with :prefix.",
	Replace: map[string]string{"prefix": "SAVE"},
}
```

<a name="validating-data-without-a-request"></a>
<!-- ### Validating data without a request -->
### Validating data without a request

<!-- Sometimes you'll need to check input that didn't come from a request, such as each row of a CSV file that a console command imports. Build a `validation.Validator` with the rules, and pass it the data. Set `Type` to the struct the data binds to, so Laravel checks the rules' keys against the struct's fields. `Unique` and `Exists` query the database that `ctx` carries: -->
콘솔 명령이 가져오는 CSV 파일의 각 행처럼 요청에서 비롯되지 않은 입력을 검사해야 할 때도 있습니다. 규칙으로 `validation.Validator`를 구성하고 데이터를 전달하세요. Laravel이 규칙의 키를 구조체의 필드와 대조하여 검사하도록 `Type`을 데이터가 바인딩되는 구조체로 설정하세요. `Unique`와 `Exists`는 `ctx`에 담긴 데이터베이스를 쿼리합니다:

```go
package imports

import (
	"context"
	"reflect"

	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
)

type ImportedUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (ImportedUser) Rules() validation.Rules {
	return validation.Rules{
		"name":  {rule.Required, rule.Max(255)},
		"email": {rule.Required, rule.Email, rule.Unique("users", "email")},
	}
}

func checkRow(ctx context.Context, row []string) (validation.Errors, error) {
	validator := validation.Validator{Rules: ImportedUser{}.Rules()}

	return validator.Validate(ctx, validation.Input{
		Data: map[string]any{"name": row[0], "email": row[1]},
		Type: reflect.TypeFor[ImportedUser](),
	})
}
```

<!-- `Validate` returns the fields that failed, in the order the struct declares them, and an empty list when the row passes. Each `validation.FieldError` holds a field's path and messages. `Validate` doesn't fill the struct, so build the struct from the data once the row passes. -->
`Validate`는 유효성 검사에 실패한 필드를 구조체에 선언된 순서대로 반환하며, 행이 검사를 통과하면 빈 목록을 반환합니다. 각 `validation.FieldError`에는 필드의 경로와 메시지가 들어 있습니다. `Validate`는 구조체를 채우지 않으므로, 행이 검사를 통과하면 해당 데이터로 구조체를 만드세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test a form, you'll want to check which fields failed rather than match the page's HTML. The test response has assertions for validation: -->
폼을 테스트할 때는 페이지의 HTML을 비교하기보다 어떤 필드가 유효성 검사에 실패했는지 확인하는 것이 좋습니다. 테스트 응답은 유효성 검사를 위한 단언 메서드를 제공합니다:

<!--
- `AssertInvalid` checks that validation failed for each of the fields you name, whether the response is a `422` or a redirect back to a form.
- `AssertInvalidMessage` checks that one of a field's messages contains the text you pass.
- `AssertValid` checks that validation passed for each of the fields you name.
-->
- `AssertInvalid`는 응답이 `422`이든 폼으로 돌아가는 리디렉션이든, 지정한 각 필드가 유효성 검사에 실패했는지 확인합니다.
- `AssertInvalidMessage`는 필드의 메시지 중 하나에 전달한 텍스트가 포함되어 있는지 확인합니다.
- `AssertValid`는 지정한 각 필드가 유효성 검사를 통과했는지 확인합니다.

<!-- For example, this test checks that a post without a title fails, both from a browser form and from an API client: -->
예를 들어, 다음 테스트는 브라우저 폼과 API 클라이언트 양쪽에서 제목 없는 게시물이 유효성 검사에 실패하는지 확인합니다:

```go
package feature_test

import (
	"net/url"
	"testing"

	"app/tests"
)

func TestPostsNeedATitle(t *testing.T) {
	client := tests.New(t)

	client.Post("/posts", url.Values{"body": {"A post about Go."}}).
		AssertInvalid("title").
		AssertInvalidMessage("title", "is required").
		AssertValid("body")

	client.PostJSON("/posts", map[string]any{"title": ""}).
		AssertStatus(422).
		AssertJSONPath("errors.title", []string{"The title field is required."})
}
```

<!-- `AssertInvalid`, `AssertInvalidMessage`, and `AssertValid` read only the default bag. For a form that puts its errors in a [named bag](#pages-with-several-forms), use `AssertInvalidIn`, `AssertInvalidMessageIn`, and `AssertValidIn` with the bag's name: -->
`AssertInvalid`, `AssertInvalidMessage`, `AssertValid`는 기본 오류 백만 읽습니다. 오류를 [named bag](#pages-with-several-forms)에 넣는 폼에서는 백의 이름과 함께 `AssertInvalidIn`, `AssertInvalidMessageIn`, `AssertValidIn`를 사용하세요:

```go
client.Post("/login", url.Values{"email": {""}}).
	AssertInvalidIn("login", "email")
```
