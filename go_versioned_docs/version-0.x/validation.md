<!-- # Validation -->
# Validation

- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#defining-the-input)
    - [Handling the request](#handling-the-request)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Transforming input fields](#transforming-input-fields)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding rules in the handler](#adding-rules-in-the-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Sizes and numbers](#sizes-and-numbers)
    - [Dates and times](#dates-and-times)
    - [Formats](#formats)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Database records](#database-records)
    - [Passwords](#passwords)
    - [Current password](#current-password)
    - [Files](#files)
- [Conditional rules](#conditional-rules)
- [Nested objects](#nested-objects)
- [Validating lists](#validating-lists)
    - [Contains and distinct](#contains-and-distinct)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Querying the database](#querying-the-database)
- [Validating data without a request](#validating-data-without-a-request)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Validation lets you check the input your application receives before you use it. For example, a sign-up form should arrive with an email address, and an API client shouldn't be able to order `-3` of a product. With Laravel, you describe the input you expect as a Go struct and give its fields rules. Your handler fills the struct from the request in one call, and only carries on once the input passes every rule. If it doesn't, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. -->
유효성 검증은 애플리케이션이 받은 입력을 사용하기 전에 확인하는 과정입니다. 예를 들어 가입 폼에는 이메일 주소가 있어야 하며 API 클라이언트가 상품을 `-3`개 주문할 수 없어야 합니다. Laravel에서는 예상하는 입력을 Go 구조체로 정의하고 필드에 규칙을 지정합니다. 핸들러는 한 번의 호출로 요청에서 구조체를 채우고 입력이 모든 규칙을 통과해야 처리를 계속합니다. 통과하지 못하면 Laravel은 사용자를 폼으로 리다이렉트하고 수정할 항목을 보여줍니다. API 클라이언트에는 오류 목록이 담긴 JSON 응답을 반환합니다.

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write rules of your own. To see how the pieces fit together, let's look at a complete example of validating a form. -->
Laravel은 텍스트, 숫자, 날짜, 이메일 주소 같은 형식, 파일, 데이터베이스 레코드를 위한 규칙을 제공하며 직접 규칙을 작성할 수도 있습니다. 각 요소의 관계를 이해하기 위해 폼 유효성 검증의 전체 예제를 살펴보겠습니다.

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. In `routes/web.go`, one route shows the form for a new post, and another stores the post once the user submits the form: -->
예를 들어 사용자가 블로그 글을 작성하는 애플리케이션을 생각해 보겠습니다. `routes/web.go`에서 한 라우트는 새 글 작성 폼을 표시하고 다른 라우트는 사용자가 폼을 제출하면 글을 저장합니다.

```go
package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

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

<!-- Next, in the package that holds your post handlers, describe the form's input as a struct with `json` tags, as you would for [`r.Bind`](requests.md#retrieving-input). Then give the struct a `Rules` method that attaches rules to its fields with `validation.For` and `rule.Field`: -->
다음으로 글 핸들러가 있는 패키지에서 [`r.Bind`](requests.md#retrieving-input)를 사용할 때처럼 `json` 태그가 있는 구조체로 폼 입력을 정의합니다. 그런 다음 구조체에 `Rules` 메서드를 추가하고 `validation.For`와 `rule.Field`로 필드에 규칙을 연결합니다.

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type StorePost struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255), model.Unique[models.Post]()),
		rule.Field(&f.Body, rule.Required),
	)
}
```

<!-- Laravel checks each field's rules in the order you write them, and matches each field pointer to its `json` tag name when reading input and reporting errors. Because each field is referenced by its struct pointer (`&f.Title`), misspelled field names fail to compile. To learn more about the rules you may use, check out the [available rules](#rules). -->
Laravel은 작성한 순서대로 각 필드의 규칙을 확인합니다. 입력을 읽고 오류를 보고할 때는 각 필드 포인터를 해당 `json` 태그 이름과 연결합니다. 각 필드를 구조체 포인터(`&f.Title`)로 참조하므로 필드 이름에 오타가 있으면 컴파일에 실패합니다. 사용할 수 있는 규칙은 [available rules](#rules)를 참고하세요.

<!-- You don't need a rule for a field's Go type, because Laravel checks the type for you. A `string` field accepts only text, and an `int` field accepts only whole numbers. For example, `age=abc` fails with "The age field must be an integer.", and the field's other rules don't run. -->
Laravel이 타입을 확인하므로 필드의 Go 타입을 검사하는 규칙은 필요하지 않습니다. `string` 필드는 텍스트만 허용하고 `int` 필드는 정수만 허용합니다. 예를 들어 `age=abc`는 "The age field must be an integer."라는 오류로 실패하며 해당 필드의 나머지 규칙은 실행되지 않습니다.

<a name="handling-the-request"></a>
<!-- ### Handling the request -->
### Handling the request

<!-- Now call `r.Validate` with the struct's type in your `Store` handler. `Validate` fills the struct from the request and checks the input against the rules. If the input fails, `Validate` returns an error that you pass to `web.Fail` as it is: -->
이제 `Store` 핸들러에서 구조체 타입을 지정해 `r.Validate`를 호출합니다. `Validate`는 요청에서 구조체를 채우고 입력을 규칙과 비교합니다. 입력이 규칙을 통과하지 못하면 `Validate`가 반환한 오류를 그대로 `web.Fail`에 전달합니다.

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StorePost]()
	if err != nil {
		return web.Fail(err)
	}

	post := models.Post{Title: form.Title, Body: form.Body}
	if err := model.Create(r, &post); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("posts.show", "post", post.ID)
}
```

<!-- The rest of your `Store` handler only runs when the input fits the struct and passes every rule. If it doesn't, `web.Fail` sends the user back to the form with the errors, and your handler never creates the post. -->
입력이 구조체에 맞고 모든 규칙을 통과해야 `Store` 핸들러의 나머지 부분이 실행됩니다. 그렇지 않으면 `web.Fail`이 오류와 함께 사용자를 폼으로 돌려보내며 핸들러는 글을 생성하지 않습니다.

<!-- Copy each field you allow into the model yourself, as this handler does with `Title` and `Body`. The struct literal you write lists the only columns a request may set, so a user can't add `is_admin=1` to the form and change a column you never showed them. Don't validate input into the model struct itself, because then the request may set every field of the model. To learn more, check out the models guide's section on [taking values from a form](models.md#taking-values-from-a-form). -->
이 핸들러에서 `Title`과 `Body`를 복사하는 것처럼 허용하는 필드를 직접 모델에 복사하세요. 작성한 구조체 리터럴에는 요청으로 설정할 수 있는 컬럼만 나열되므로 사용자가 폼에 `is_admin=1`을 추가해 제공하지 않은 컬럼을 바꿀 수 없습니다. 모델 구조체에 직접 입력을 받아 유효성을 검증하면 요청이 모델의 모든 필드를 설정할 수 있으므로 그렇게 하지 마세요. 자세한 내용은 모델 가이드의 [taking values from a form](models.md#taking-values-from-a-form)을 참고하세요.

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty, such as a post's excerpt, leave out `rule.Required`. Laravel's default `TrimStrings` and `ConvertEmptyStrings` [middleware](middleware.md#laravels-default-middleware) turn an empty text input into `null` before validation runs. If the user does fill in the field, the field's other rules still check the value: -->
글 요약처럼 사용자가 비워 둘 수 있는 필드에는 `rule.Required`를 지정하지 않습니다. Laravel의 기본 `TrimStrings`와 `ConvertEmptyStrings` [middleware](middleware.md#laravels-default-middleware)는 유효성 검증 전에 빈 텍스트 입력을 `null`로 변환합니다. 사용자가 필드를 입력하면 해당 필드의 다른 규칙이 값을 검사합니다.

```go
type StorePost struct {
	Title   string  `json:"title"`
	Excerpt *string `json:"excerpt"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Excerpt, rule.Max(500)),
	)
}
```

<!-- Ordinary rules, such as `Max` and `Date`, skip a field that's missing, blank, or `null`. Add `rule.Required` when an empty value should fail. If your handler needs to tell a field the user left empty from an empty string, declare the field as a pointer, as `Excerpt` is. The pointer is `nil` when the user left the field empty. -->
`Max`나 `Date` 같은 일반 규칙은 누락되었거나 비어 있거나 `null`인 필드를 건너뜁니다. 빈 값을 실패로 처리해야 한다면 `rule.Required`를 추가합니다. 핸들러에서 사용자가 비워 둔 필드와 빈 문자열을 구분해야 한다면 `Excerpt`처럼 필드를 포인터로 선언합니다. 사용자가 필드를 비워 두면 포인터는 `nil`입니다.

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- A pointer can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field typically means "keep the current value", and `null` means "clear it". -->
포인터로는 요청에서 생략한 필드와 빈 값으로 보낸 필드를 구분할 수 없습니다. HTML 폼은 모든 필드를 보내므로 보통은 문제가 없습니다. JSON `PATCH` 요청이나 변경한 값만 보내는 Inertia 폼은 사용자가 건드리지 않은 필드를 생략합니다. 이때 누락된 필드는 대개 "현재 값 유지"를, `null`은 "값 지우기"를 뜻합니다.

<!-- Declare those fields as `validation.Sometimes[T]`. When the request leaves a field out, its `Present` is `false`, and validation skips all of its rules, `rule.Required` included. When the request sends the field, `Present` is `true`, `Value` holds what it sent, and its rules run as usual: -->
이러한 필드는 `validation.Sometimes[T]`로 선언합니다. 요청에서 필드를 생략하면 `Present`는 `false`가 되고 `rule.Required`를 포함해 해당 필드의 모든 규칙을 건너뜁니다. 요청에 필드가 있으면 `Present`는 `true`가 되고 `Value`에 전송된 값이 담기며 규칙은 평소대로 실행됩니다.

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type EditProfile struct {
	Name validation.Sometimes[string]  `json:"name"`
	Bio  validation.Sometimes[*string] `json:"bio"`
}

func (f *EditProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Bio, rule.Max(1000)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[EditProfile]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{
		"name": form.Name,
		"bio":  form.Bio,
	}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

| 요청 | `Name` | `Bio` |
| --- | --- | --- |
| 두 필드 모두 생략 | 없음 | 없음 |
| `name`을 `"Taylor"`로 전송 | 있음, `"Taylor"` | 없음 |
| `bio`를 `null` 또는 빈 값으로 전송 | 없음 | 있음, `nil` |
| `name`을 `null` 또는 빈 값으로 전송 | 실패: "The name field is required." | 없음 |

<!-- So `rule.Required` on a `Sometimes` field means "not empty, if sent". A field that can't hold `null`, such as a `Sometimes[int]` quantity, fails as required when the request sends `null`, because the rules would otherwise skip the `null` and your handler would write a `0` that `Min` never checked. If `null` should clear the field, declare it as a pointer, as `Bio` is. You may pass `Sometimes` fields directly into [`db.Values`](models.md#updating-only-the-fields-a-request-sends): Laravel writes the fields the request sent and leaves out the ones it didn't. When you need to inspect a field yourself, `Get` returns its value and whether the request sent it. When a `Sometimes` field holds a struct, a missing field also skips that struct's rules, so an `Address`'s rules apply only when the request sends an `address`. -->
따라서 `Sometimes` 필드의 `rule.Required`는 "보냈다면 비어 있으면 안 됨"을 의미합니다. `Sometimes[int]` 수량처럼 `null`을 담을 수 없는 필드에 요청이 `null`을 보내면 필수 값 오류가 발생합니다. 그렇지 않으면 규칙이 `null`을 건너뛰고 핸들러가 `Min`에서 확인하지 않은 `0`을 기록하기 때문입니다. `null`로 필드를 지워야 한다면 `Bio`처럼 포인터로 선언합니다. `Sometimes` 필드를 [`db.Values`](models.md#updating-only-the-fields-a-request-sends)에 직접 전달할 수 있습니다. Laravel은 요청이 보낸 필드만 기록하고 보내지 않은 필드는 제외합니다. 직접 필드를 확인해야 할 때는 `Get`으로 값과 요청에 포함되었는지를 확인할 수 있습니다. `Sometimes` 필드가 구조체를 담는 경우 필드가 누락되면 해당 구조체의 규칙도 건너뛰므로 `Address`의 규칙은 요청에 `address`가 있을 때만 적용됩니다.

<a name="transforming-input-fields"></a>
<!-- ### Transforming input fields -->
### Transforming input fields

<!-- Sometimes you'll want to normalize a field's casing before you validate or store it, such as lowercasing email addresses so database unique indexes match regardless of how the user typed them, or uppercasing country and coupon codes. You may add a `transform:"lowercase"` or `transform:"uppercase"` tag to any string field on an input struct: -->
데이터베이스 고유 인덱스가 사용자의 대소문자 입력에 관계없이 일치하도록 이메일 주소를 소문자로 바꾸거나 국가 코드와 쿠폰 코드를 대문자로 바꾸는 등, 유효성 검증이나 저장 전에 대소문자를 정규화해야 할 때가 있습니다. 입력 구조체의 문자열 필드에 `transform:"lowercase"` 또는 `transform:"uppercase"` 태그를 추가할 수 있습니다.

```go
package auth

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type RegisterUser struct {
	Name    string `json:"name"`
	Email   string `json:"email" transform:"lowercase"`
	Country string `json:"country" transform:"uppercase"`
}

func (f *RegisterUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Country, rule.Required, rule.Size(2)),
	)
}
```

<!-- Laravel runs the `transform` tag while binding the request into the struct, before `Rules`, validation rules, and your handler see the value. If a user submits `Taylor@Example.com`, `model.Unique` queries the database for `taylor@example.com`, and your handler receives `taylor@example.com`. When a browser form fails validation, old input keeps what the user originally typed. -->
Laravel은 요청을 구조체에 바인딩할 때 `transform` 태그를 실행하므로 `Rules`, 유효성 검증 규칙, 핸들러는 변환된 값을 받습니다. 사용자가 `Taylor@Example.com`을 제출하면 `model.Unique`는 데이터베이스에서 `taylor@example.com`을 조회하고 핸들러도 `taylor@example.com`을 받습니다. 브라우저 폼의 유효성 검증이 실패하면 이전 입력에는 사용자가 원래 입력한 값이 유지됩니다.

<!-- The `transform` tag supports `string` fields (and defined string types), as well as pointers, `validation.Sometimes`, slices, arrays, and maps of strings. It applies across `r.Validate`, `r.Bind`, `r.Query`, and their `*Into` variants. To transform a field across every request regardless of which struct binds it, use a middleware with [`r.Transform`](requests.md#transforming-input) instead. -->
`transform` 태그는 `string` 필드와 정의된 문자열 타입뿐 아니라 문자열의 포인터, `validation.Sometimes`, 슬라이스, 배열, 맵도 지원합니다. `r.Validate`, `r.Bind`, `r.Query`와 각각의 `*Into` 변형에 적용됩니다. 어떤 구조체에 바인딩하는지에 관계없이 모든 요청에서 필드를 변환하려면 [`r.Transform`](requests.md#transforming-input)을 사용하는 미들웨어를 사용하세요.

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you'll want to stop checking a field after its first failure, such as to skip a database query for a title that's already too long. To do so, put `rule.Bail` first in the field's rules. In this example, if the title is longer than 255 characters, the `Unique` rule never queries the database: -->
이미 너무 긴 제목에 대한 데이터베이스 조회를 생략하는 등, 필드에서 첫 실패가 발생한 뒤 검사를 중단하고 싶을 때가 있습니다. 이때 필드 규칙의 맨 앞에 `rule.Bail`을 배치합니다. 다음 예제에서는 제목이 255자를 넘으면 `Unique` 규칙이 데이터베이스를 조회하지 않습니다.

```go
rule.Field(&f.Title,
	rule.Bail,
	rule.Required,
	rule.Max(255),
	model.Unique[models.Post](),
)
```

<!-- `Bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `rule.Required` fails, Laravel skips the rest of that field's rules even without `Bail`. -->
`Bail`은 해당 필드의 검사만 중단합니다. 다른 필드는 계속 검증하므로 사용자는 수정해야 할 모든 필드를 볼 수 있습니다. `rule.Required` 같은 [presence rule](#presence-and-acceptance)이 실패하면 `Bail`이 없어도 Laravel은 해당 필드의 나머지 규칙을 건너뜁니다.

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails and you pass the error to `web.Fail`, Laravel responds based on the kind of request: -->
유효성 검증이 실패해 오류를 `web.Fail`에 전달하면 Laravel은 요청 유형에 따라 응답합니다.

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input).
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that [expects JSON](requests.md#content-negotiation), or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web` 그룹 라우트의 브라우저 폼은 이전 페이지로 리다이렉트됩니다. 폼에서 [show them](#errors-and-old-input)으로 표시할 수 있도록 오류와 제출 입력을 세션에 저장합니다.
- [Inertia](inertia.md#validation-errors) 폼도 같은 리다이렉트를 받으며 페이지의 `errors` prop으로 오류가 전달됩니다.
- [expects JSON](requests.md#content-negotiation)에 해당하는 요청이나 `api` 그룹의 라우트에는 오류를 JSON으로 담은 `422 Unprocessable Content`를 반환합니다.
- 세션이 없는 라우트의 브라우저 요청은 리다이렉트로 오류를 전달할 수 없으므로 `422` 오류 페이지를 받습니다.

<!-- The JSON response has a `message` with the first error and a count of the rest, and an `errors` object with each field's messages. Nested fields use dots in their keys: -->
JSON 응답의 `message`에는 첫 오류와 나머지 오류 수가, `errors` 객체에는 각 필드 메시지가 들어갑니다. 중첩 필드는 키에 점을 사용합니다.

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

<!-- When validation fails on a web route, Laravel redirects the user back with the validation errors so your page can display them next to each field or in a summary above the form. -->
웹 라우트에서 검증이 실패하면 Laravel은 오류와 함께 사용자를 돌려보내므로 페이지에서 각 필드 옆이나 폼 위의 요약에 표시할 수 있습니다.

<!-- #### Inertia -->
#### Inertia

<!-- If your application uses [Inertia](inertia.md#validation-errors), Laravel populates the page's `errors` prop automatically while keeping the user's input intact. Inertia's `<Form>` component exposes `errors` through its render prop, so you can show an individual field's message or loop through every error on the form: -->
[Inertia](inertia.md#validation-errors)를 사용하면 Laravel이 사용자 입력을 유지하며 페이지의 `errors` prop을 자동으로 채웁니다. Inertia의 `<Form>`은 render prop으로 `errors`를 노출하므로 개별 필드 메시지를 표시하거나 폼의 모든 오류를 순회할 수 있습니다.

```tsx
import { Form } from "@inertiajs/react";

export default function CreatePost() {
    return (
        <Form action="/posts" method="post">
            {({ errors }) => (
                <>
                    {Object.keys(errors).length > 0 && (
                        <ul className="errors">
                            {Object.entries(errors).map(([field, message]) => (
                                <li key={field}>{message}</li>
                            ))}
                        </ul>
                    )}

                    <label htmlFor="title">Title</label>
                    <input id="title" name="title" />
                    {errors.title && <p className="error">{errors.title}</p>}
                </>
            )}
        </Form>
    );
}
```

<!-- #### Templates -->
#### Templates

<!-- When rendering server-side [views](views.md), Laravel flashes the errors and the submitted input to the session for the next request. Use `error` to read a field's first error and `old` to fill the field back in with what the user typed: -->
서버 측 [views](views.md)를 렌더링할 때 Laravel은 다음 요청을 위해 오류와 제출한 입력을 세션에 플래시합니다. `error`로 필드의 첫 오류를 읽고 `old`로 사용자가 입력한 값을 필드에 다시 채웁니다.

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
뷰는 세션에서 오류와 이전 입력을 읽으므로 폼을 표시하는 핸들러에서 뷰에 이를 전달하지 않습니다.

```go
func Create(r *web.Request) *web.Response {
	return web.View("posts.create", nil)
}
```

<!-- `old` takes a default value as its second argument, which an edit form uses for the record's current value, as in `{{old "title" .Post.Title}}`. The field shows that value until the user submits the form, and what the user typed after a failed submission. -->
`old`는 두 번째 인수로 기본값을 받습니다. 수정 폼에서는 `{{old "title" .Post.Title}}`처럼 레코드의 현재 값을 기본값으로 사용합니다. 사용자가 폼을 제출하기 전에는 해당 값을 표시하고 제출이 실패한 후에는 사용자가 입력한 값을 표시합니다.

<!-- Your views may also read every error with `errors`, in the order your form's struct declares the fields. To list every message above the form, loop over the fields and their messages: -->
뷰에서는 `errors`로 모든 오류를 읽을 수도 있습니다. 오류는 폼 구조체의 필드 선언 순서로 제공됩니다. 폼 위에 모든 메시지를 표시하려면 필드와 각 메시지를 순회합니다.

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- To see a complete form that shows its errors, including select menus and checkboxes, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
선택 메뉴와 체크박스를 포함해 오류를 표시하는 완전한 폼은 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input)을 참고하세요.

<!-- If you need the errors or old input in a handler, `r.Session().Errors("")` returns the errors, and `r.Session().OldInput("title")` returns a field's submitted value and whether the request sent it. -->
핸들러에서 오류나 이전 입력이 필요하면 `r.Session().Errors("")`로 오류를 가져옵니다. `r.Session().OldInput("title")`는 필드에 제출된 값과 요청에 해당 필드가 포함되었는지를 반환합니다.

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, such as a card number, list them in [`DontFlash`](errors.md#keeping-input-out-of-old-input). -->
이전 입력에는 비밀번호와 업로드 파일이 포함되지 않으므로 사용자가 다시 입력해야 합니다. Laravel은 이름이 `password`, `password_confirmation`, `current_password`인 필드를 제외합니다. 카드 번호처럼 다른 필드도 세션에서 제외하려면 [`DontFlash`](errors.md#keeping-input-out-of-old-input)에 나열합니다.

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, give each form's errors a bag of their own to keep them apart. Validate with `r.ValidateIn` and the bag's name: -->
로그인 폼과 가입 폼에 모두 `email` 필드가 있는 것처럼 한 페이지의 두 폼이 같은 필드를 사용한다면 각 폼의 오류에 별도의 백을 지정해 구분합니다. `r.ValidateIn`에 백 이름을 전달해 유효성을 검증합니다.

```go
form, err := r.ValidateIn[Login]("login")
if err != nil {
	return web.Fail(err)
}
```

<!-- #### Inertia -->
#### Inertia

<!-- Inertia pages receive a named bag's errors under its name, such as `errors.login.email`. Pass `errorBag` to `<Form>` so its `errors` render prop is scoped to that form automatically: -->
Inertia 페이지는 이름 있는 백의 오류를 `errors.login.email`처럼 백 이름 아래에서 받습니다. `<Form>`에 `errorBag`을 전달하면 `errors` 렌더 프롭이 자동으로 해당 폼 범위로 제한됩니다.

```tsx
import { Form } from "@inertiajs/react";

export default function LoginForm() {
    return (
        <Form action="/login" method="post" errorBag="login">
            {({ errors }) => (
                <>
                    {Object.keys(errors).length > 0 && (
                        <ul className="errors">
                            {Object.entries(errors).map(([field, message]) => (
                                <li key={field}>{message}</li>
                            ))}
                        </ul>
                    )}

                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" />
                    {errors.email && <p className="error">{errors.email}</p>}
                </>
            )}
        </Form>
    );
}
```

<!-- #### Templates -->
#### Templates

<!-- In a template, pass the bag's name to `error` or `errors` to read that form's messages. Without a name, they read the default bag, where `r.Validate` puts its errors: -->
템플릿에서는 `error`나 `errors`에 백 이름을 전달해 해당 폼의 메시지를 읽습니다. 이름을 생략하면 `r.Validate`가 오류를 넣는 기본 백을 읽습니다.

```html
{{with error "email" "login"}}<p class="error">{{.}}</p>{{end}}
```

<!-- To list every message for a named form, pass the bag's name to `errors`: -->
이름을 지정한 폼의 모든 메시지를 나열하려면 `errors`에 백 이름을 전달합니다.

```html
{{with errors "login"}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- Error bags separate messages, not old input, so use distinct field names when two forms on the same page both restore their values with `old`. -->
오류 백은 메시지를 분리하지만 이전 입력은 분리하지 않습니다. 같은 페이지의 두 폼에서 모두 `old`로 값을 복원한다면 서로 다른 필드 이름을 사용하세요.

<!-- #### Scoping handler errors -->
#### Scoping handler errors

<!-- Additional errors that the handler reports after `r.ValidateIn` go in the same bag. For example, when `auth.Attempt` rejects the login form's password, or a [rate limit](rate-limiting.md)'s `On` method turns too many attempts into an error, the message lands in the `login` bag next to the form's other errors. -->
`r.ValidateIn` 이후 핸들러가 보고하는 추가 오류도 같은 백에 들어갑니다. 예를 들어 `auth.Attempt`가 로그인 폼의 비밀번호를 거부하거나 [rate limit](rate-limiting.md)의 `On` 메서드가 시도 횟수 초과를 오류로 처리하면 해당 메시지는 폼의 다른 오류와 함께 `login` 백에 들어갑니다.

<!-- #### Dynamic form names -->
#### Dynamic form names

<!-- When a page repeats one form per item, such as an inline edit form for each comment, include a hidden `_form` input with a unique name like `comment-42`. `r.Validate` automatically uses `_form` as the error bag and leaves it out of old input. JSON responses don't name the bag. -->
댓글별 인라인 수정 폼처럼 페이지에서 항목마다 같은 폼을 반복한다면 `comment-42`처럼 고유한 이름을 값으로 갖는 숨겨진 `_form` 입력을 포함합니다. `r.Validate`는 자동으로 `_form`을 오류 백으로 사용하며 이전 입력에서는 제외합니다. JSON 응답에는 백 이름이 붙지 않습니다.

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Sometimes a form needs more than fixed rules. For example, a form that renames a team should check that the user may rename it, and a rule might depend on who's asking. To keep that logic next to the form's rules, rather than in every handler that validates the form, give the form type an `Authorize` method, a `Rules` method that takes the request, or both. -->
고정된 규칙만으로 부족한 폼도 있습니다. 예를 들어 팀 이름을 바꾸는 폼은 사용자에게 변경 권한이 있는지 확인해야 하며, 요청자에 따라 규칙이 달라질 수도 있습니다. 이러한 로직을 폼을 검증하는 모든 핸들러 대신 폼 규칙 옆에 두려면 폼 타입에 `Authorize` 메서드, 요청을 받는 `Rules` 메서드 또는 둘 다 정의합니다.

<!-- `Validate` calls `Authorize` first, before it binds the input, and calls `Rules` once the input is bound. Say each `User` has an `IsAdmin` flag and an `IsPremium` plan. Only admins may rename their team, and premium teams get longer names: -->
`Validate`는 입력을 바인딩하기 전에 `Authorize`를 먼저 호출하고 입력을 바인딩한 뒤 `Rules`를 호출합니다. 각 `User`에 `IsAdmin` 플래그와 `IsPremium` 요금제 여부가 있다고 가정해 보겠습니다. 관리자만 팀 이름을 바꿀 수 있으며 프리미엄 팀은 더 긴 이름을 사용할 수 있습니다.

```go
package teams

import (
	"go.laravel.com/auth"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateTeam struct {
	Name string `json:"name"`
}

func (UpdateTeam) Authorize(r *web.Request) error {
	user := r.User[models.User]()

	return auth.Allow(user != nil && user.IsAdmin)
}

func (f *UpdateTeam) Rules(r *web.Request) (validation.Rules, error) {
	limit := 50
	if user := r.User[models.User](); user != nil && user.IsPremium {
		limit = 255
	}

	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(limit)),
	), nil
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateTeam]()
	if err != nil {
		return web.Fail(err)
	}

	// Only admins get here, with a name that fits their plan...

	return web.Back()
}
```

<!-- Both methods are optional, and a form has one `Rules` method, which takes the request or takes nothing. When `Rules` can't build the rules, such as when a query fails, it returns the error, and `Validate` returns that error too. -->
두 메서드는 모두 선택 사항입니다. 폼에는 요청을 받거나 인자를 받지 않는 `Rules` 메서드를 하나만 정의합니다. 쿼리 실패 등으로 `Rules`가 규칙을 구성할 수 없으면 오류를 반환하고 `Validate`도 같은 오류를 반환합니다.

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- `Authorize` runs before validation. If it returns an error, `Validate` returns that error without validating the input, so a stranger who submits the form sees a `403` rather than validation errors. `auth.Allow(false)` fails with a `403` and the message "This action is unauthorized." -->
`Authorize`는 유효성 검증 전에 실행됩니다. 오류를 반환하면 `Validate`는 입력을 검증하지 않고 해당 오류를 반환하므로 권한 없는 사람이 폼을 제출하면 유효성 검증 오류 대신 `403`을 받습니다. `auth.Allow(false)`는 `403`과 "This action is unauthorized." 메시지로 실패합니다.

<!-- To tell the user why you rejected the request, return `auth.Deny` with your own message. For example, this form lets only a team's owner rename the team, finding the team from the route's `{team}` parameter: -->
요청을 거부한 이유를 사용자에게 알리려면 직접 작성한 메시지와 함께 `auth.Deny`를 반환합니다. 다음 폼은 라우트의 `{team}` 파라미터로 팀을 찾고 팀 소유자만 이름을 바꾸도록 허용합니다.

```go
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
```

<!-- If any logged-in user may submit a form, such as a comment form, return `auth.Authenticated(r)`. A guest gets the same response as from the [`auth.Authenticate` middleware](authentication.md#redirecting-guests): a redirect to the login page, or a `401` for a request that expects JSON: -->
댓글 폼처럼 로그인한 사용자라면 누구나 제출할 수 있는 폼에서는 `auth.Authenticated(r)`을 반환합니다. 게스트는 [`auth.Authenticate` middleware](authentication.md#redirecting-guests)와 같은 응답을 받습니다. 로그인 페이지로 리다이렉트하거나 JSON을 기대하는 요청에는 `401`을 반환합니다.

```go
func (StoreComment) Authorize(r *web.Request) error {
	return auth.Authenticated(r)
}
```

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, return `auth.Authorize` with the policy's ability from `Authorize`. On a route such as `PUT /posts/{post}`, find the post, then check whether the current user may update it: -->
[policy](authorization.md)가 폼 제출 권한을 결정한다면 `Authorize`에서 폴리시의 권한을 지정해 `auth.Authorize`를 반환합니다. `PUT /posts/{post}` 같은 라우트에서는 글을 찾고 현재 사용자가 수정할 수 있는지 확인합니다.

```go
func (UpdatePost) Authorize(r *web.Request) error {
	post, err := model.FromRoute[models.Post](r, "post")
	if err != nil {
		return err
	}

	return auth.Authorize(r, policies.UpdatePost(&post))
}
```

<!-- A denial gets the policy's response, such as a `403` with its message. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
거부되면 메시지가 담긴 `403`처럼 폴리시에서 지정한 응답을 받습니다. 자세한 내용은 인가 가이드의 [authorizing a form](authorization.md#authorizing-a-form)을 참고하세요.

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`, and each `Product` has a `Stock` field. An order shouldn't ask for more than the product has in stock. To find the product in your `Rules` method, call `model.FromRoute` with the route parameter's name: -->
URL이 가리키는 레코드가 규칙에 필요한 경우가 있습니다. 예를 들어 고객이 `POST /products/{product}/orders`로 상품을 주문하며 각 `Product`에 `Stock` 필드가 있다고 가정합니다. 주문 수량은 상품 재고를 넘으면 안 됩니다. `Rules` 메서드에서 상품을 찾으려면 라우트 파라미터 이름을 지정해 `model.FromRoute`를 호출합니다.

```go
package orders

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreOrder struct {
	Quantity int `json:"quantity"`
}

func (f *StoreOrder) Rules(r *web.Request) (validation.Rules, error) {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return validation.Rules{}, err
	}

	return validation.For(f,
		rule.Field(&f.Quantity, rule.Required, rule.Min(1), rule.Max(product.Stock)),
	), nil
}
```

<!-- If no product has the ID in the URL, the request gets a `404`. -->
URL의 ID에 해당하는 상품이 없으면 요청은 `404`를 받습니다.

<!-- `Rules` may also read the form's own fields, because `Validate` binds the input before it calls `Rules`. For example, an uptime monitor checks its target as a URL for an HTTP monitor, and as a host name for a ping monitor: -->
`Validate`가 `Rules` 호출 전에 입력을 바인딩하므로 `Rules`는 폼 자체의 필드도 읽을 수 있습니다. 예를 들어 가동 시간 모니터는 HTTP 모니터일 때 대상을 URL로, ping 모니터일 때 호스트 이름으로 검사합니다.

```go
type StoreMonitor struct {
	Kind   string `json:"kind"`
	Target string `json:"target"`
}

func (f *StoreMonitor) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Kind, rule.Required, rule.In("http", "ping")),
		rule.Field(&f.Target,
			rule.Required,
			rule.When(f.Kind == "http", rule.URL),
			rule.When(f.Kind != "http", rule.Regex(`^[A-Za-z0-9.-]+$`)),
		),
	)
}
```

<a name="validating-in-a-handler"></a>
<!-- ## Validating in a handler -->
## Validating in a handler

<!-- Most handlers pass a validation error to `web.Fail`. If you'd like to decide what happens when validation fails, look for a `*web.InputError` with `errors.AsType`. For example, a coupon form in a page's sidebar might send the shopper to their cart rather than back to the previous page. This handler flashes the errors and the input, then redirects to `/cart`: -->
대부분의 핸들러는 유효성 검증 오류를 `web.Fail`에 전달합니다. 검증 실패 시 동작을 직접 결정하려면 `errors.AsType`으로 `*web.InputError`를 확인합니다. 예를 들어 페이지 사이드바의 쿠폰 폼은 구매자를 이전 페이지 대신 장바구니로 보낼 수 있습니다. 다음 핸들러는 오류와 입력을 플래시하고 `/cart`로 리다이렉트합니다.

```go
package coupons

import (
	"errors"

	"go.laravel.com/web"
)

func Apply(r *web.Request) *web.Response {
	form, err := r.Validate[ApplyCoupon]()

	if invalid, ok := errors.AsType[*web.InputError](err); ok {
		return web.Redirect("/cart").WithErrors(invalid).WithInput()
	}
	if err != nil {
		return web.Fail(err)
	}

	// Apply the coupon using form...

	return web.Redirect("/cart")
}
```

<!-- An `InputError`'s `Fields` holds the field errors, and its `Bag` names the form's [bag](#pages-with-several-forms). Chaining `WithErrors` onto a redirect flashes those errors to the session for the next request. Any other error means validation couldn't finish, such as a database outage during a [`Unique` rule](#database-records). Pass that error to `web.Fail`, so that Laravel reports it. -->
`InputError`의 `Fields`에는 필드 오류가 있고 `Bag`에는 폼의 [bag](#pages-with-several-forms) 이름이 있습니다. 리다이렉트에 `WithErrors`를 연결하면 다음 요청을 위해 오류를 세션에 플래시합니다. 다른 오류는 [`Unique` rule](#database-records) 실행 중 데이터베이스 장애가 발생하는 등 유효성 검증을 완료하지 못했음을 뜻합니다. Laravel이 해당 오류를 보고하도록 `web.Fail`에 전달하세요.

<a name="adding-rules-in-the-handler"></a>
<!-- ### Adding rules in the handler -->
### Adding rules in the handler

<!-- Sometimes a rule needs a value that only the handler has, such as the team the handler loaded. Give the form an unexported field for the value, set the field on a struct value, and pass its pointer to `r.ValidateInto`. Binding the input leaves unexported fields alone, so `Rules` reads the value you set. For example, this form ignores the team's own row when it checks that the name is unique: -->
핸들러에서 불러온 팀처럼 핸들러에만 있는 값이 규칙에 필요할 수 있습니다. 폼에 외부로 노출하지 않는 필드를 추가하고 구조체 값에 해당 값을 설정한 뒤 포인터를 `r.ValidateInto`에 전달합니다. 입력 바인딩은 비공개 필드를 변경하지 않으므로 `Rules`는 직접 설정한 값을 읽습니다. 예를 들어 다음 폼은 이름의 고유성을 검사할 때 팀 자신의 행을 제외합니다.

```go
package teams

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type RenameTeam struct {
	Name string `json:"name"`
	team models.Team
}

func (f *RenameTeam) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name,
			rule.Required,
			rule.Max(255),
			model.Unique[models.Team]().Ignore(f.team),
		),
	)
}

func Rename(r *web.Request) *web.Response {
	team, err := model.FromRoute[models.Team](r, "team")
	if err != nil {
		return web.Fail(err)
	}

	form := RenameTeam{team: team}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	// Rename the team...

	return web.Back()
}
```

<!-- `ValidateInto` still runs the form's `Authorize` method first. If validation fails, Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors. (`ValidateInInto` offers the same pointer form for named bags.) -->
`ValidateInto`도 폼의 `Authorize` 메서드를 먼저 실행합니다. 유효성 검증에 실패하면 브라우저는 오류와 사용자 입력과 함께 폼으로 리다이렉트하고 API 클라이언트에는 오류 목록을 담은 `422` JSON 응답을 반환합니다. (`ValidateInInto`는 이름 있는 백에 대해 같은 포인터 방식을 제공합니다.)

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Rules check one field at a time, so they can't express every piece of your application's business logic. For example, whether a hotel room is free depends on both of the dates a guest picked and on the bookings already in your database. -->
규칙은 한 번에 한 필드를 검사하므로 모든 비즈니스 로직을 표현할 수는 없습니다. 예를 들어 호텔 객실의 가용 여부는 손님이 고른 두 날짜와 데이터베이스의 기존 예약에 모두 의존합니다.

<!-- For checks like that, validate what the rules can, then do the rest in your handler. If the input fails your check, return `web.Invalid` with the field and its message. The user gets the same response as a failed validation: a redirect back to the form with the errors and the user's input, or a `422` JSON response for an API client: -->
이러한 검사는 먼저 규칙으로 가능한 부분을 검증한 뒤 핸들러에서 나머지를 처리합니다. 입력이 자체 검사를 통과하지 못하면 필드와 메시지를 지정해 `web.Invalid`를 반환합니다. 사용자는 일반 유효성 검증 실패와 같은 응답을 받습니다. 오류 및 사용자 입력과 함께 폼으로 리다이렉트하거나 API 클라이언트에는 `422` JSON 응답을 반환합니다.

```go
package bookings

import (
	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreBooking struct {
	RoomID   int64     `json:"room_id"`
	StartsOn date.Date `json:"starts_on"`
	EndsOn   date.Date `json:"ends_on"`
}

func (f *StoreBooking) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.RoomID, rule.Required, model.Exists[models.Room]()),
		rule.Field(&f.StartsOn, rule.Required),
		rule.Field(&f.EndsOn, rule.Required, rule.After(&f.StartsOn)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreBooking]()
	if err != nil {
		return web.Fail(err)
	}

	taken, err := model.Query[models.Booking]().
		WhereEq("room_id", form.RoomID).
		WhereLt("starts_on", form.EndsOn).
		WhereGt("ends_on", form.StartsOn).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}

	if taken {
		return web.Invalid("starts_on", "The room is already booked for some of those dates.")
	}

	// Store the booking...

	return web.RedirectRoute("bookings.index")
}
```

<!-- To add an error to a nested field, name the field by its path, with dots between its levels, such as `items.0.quantity`. -->
중첩 필드에 오류를 추가하려면 `items.0.quantity`처럼 계층 사이를 점으로 구분한 경로로 필드를 지정합니다.

<!-- If you'd like to collect errors as you go, declare a `validation.Errors` and call `Add` with a field's path and a message for each problem you find. A field may get several messages. Pass the collected errors to `web.InvalidErrors`, and Laravel redirects the user back to the form with every error you added, or gives an API client a `422` JSON response that lists them. -->
검사하면서 오류를 모으려면 `validation.Errors`를 선언하고 문제를 찾을 때마다 필드 경로와 메시지로 `Add`를 호출합니다. 한 필드에 여러 메시지를 추가할 수 있습니다. 모은 오류를 `web.InvalidErrors`에 전달하면 Laravel은 추가한 모든 오류와 함께 사용자를 폼으로 리다이렉트하거나 API 클라이언트에 오류 목록을 담은 `422` JSON 응답을 반환합니다.

<!-- For example, this handler checks each item of an order against the stock of its product: -->
예를 들어 다음 핸들러는 주문의 각 항목을 해당 상품 재고와 비교합니다.

```go
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreOrder]()
	if err != nil {
		return web.Fail(err)
	}

	var invalid validation.Errors
	for i, item := range form.Items {
		product, err := model.Find[models.Product](r, item.ProductID)
		if err != nil {
			return web.Fail(err)
		}

		if item.Quantity > product.Stock {
			invalid.Add(
				fmt.Sprintf("items.%d.quantity", i),
				fmt.Sprintf("Only %d are left in stock.", product.Stock),
			)
		}
	}

	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	// Store the order...

	return web.RedirectRoute("orders.index")
}
```

<!-- If the page has [several forms](#pages-with-several-forms), set the error's `Bag` to the form's bag, as in `&web.InputError{Bag: "booking", Fields: invalid}`. -->
페이지에 [several forms](#pages-with-several-forms)가 있다면 `&web.InputError{Bag: "booking", Fields: invalid}`처럼 오류의 `Bag`를 해당 폼의 백으로 설정합니다.

<!-- To validate query string parameters (such as search filters that drop bad values, or required OAuth callback parameters), use [`r.Query`](requests.md#query-string-input). -->
잘못된 값을 버리는 검색 필터나 필수 OAuth 콜백 파라미터처럼 쿼리 문자열 파라미터를 검증하려면 [`r.Query`](requests.md#query-string-input)를 사용합니다.

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The sections below list every rule Laravel includes, grouped by the kind of value each rule checks. The rules are in the `go.laravel.com/validation/rule` package. You call a rule that takes settings as a function, such as `rule.Max(100)`, and use a rule without settings as a value, such as `rule.Required`: -->
다음 절에서는 Laravel의 모든 규칙을 검사하는 값의 종류별로 나열합니다. 규칙은 `go.laravel.com/validation/rule` 패키지에 있습니다. 설정을 받는 규칙은 `rule.Max(100)`처럼 함수로 호출하고 설정이 없는 규칙은 `rule.Required`처럼 값으로 사용합니다.

```go
func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(100)),
		rule.Field(&f.Status, rule.Required, rule.In("draft", "published")),
	)
}
```

<!-- Most rules skip a field that's missing, blank, or `null`, so add `rule.Required` to a field that must have a value. -->
대부분의 규칙은 누락되었거나 비어 있거나 `null`인 필드를 건너뛰므로 값이 반드시 있어야 하는 필드에는 `rule.Required`를 추가합니다.

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

| 규칙 | 통과하는 값 |
| --- | --- |
| `Min(3)` | `string` 필드에서 3자 이상인 텍스트 |
| `Max(255)` | `string` 필드에서 255자 이하인 텍스트 |
| `In("draft", "published")` | 선택지 중 하나. 목록은 모든 항목이 선택지에 있어야 통과 |
| `NotIn("admin", "root")` | 어느 선택지에도 해당하지 않음 |
| `Confirmed` | `password_confirmation`처럼 `<name>_confirmation` 필드와 같은 값 |
| `Same(&f.Email)` | 다른 필드와 같은 값 |
| `Different(&f.Username)` | 다른 필드와 다른 값 |
| `Alpha` | `José`처럼 언어에 관계없이 문자만 허용 |
| `AlphaNum` | 모든 언어의 문자와 숫자 |
| `AlphaDash` | 모든 언어의 문자, 숫자, 대시, 밑줄 |
| `ASCII` | ASCII 문자만 허용. `jane_doe` 같은 사용자 이름에는 `AlphaDash`에 이 규칙을 추가 |
| `Lowercase` | 이미 소문자인 값 |
| `Uppercase` | 이미 대문자인 값 |
| `StartsWith("+1", "+44")` | 지정한 접두사 중 하나로 시작 |
| `EndsWith(".jpg", ".png")` | 지정한 접미사 중 하나로 끝남 |
| `DoesntStartWith("_")` | 지정한 접두사 중 어느 것으로도 시작하지 않음 |
| `DoesntEndWith(".exe")` | 지정한 접미사 중 어느 것으로도 끝나지 않음 |
| `Digits(4)` | 정확히 4자리 숫자 |
| `DigitsBetween(4, 6)` | 4자리 이상 6자리 이하 숫자 |
| `MinDigits(4)` | 4자리 이상 숫자 |
| `MaxDigits(6)` | 6자리 이하 숫자 |
| `String` | `any` 타입 필드에서 텍스트. `string` 필드는 이미 이 규칙을 적용 |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
길이는 바이트가 아닌 문자 수이며 경계값을 포함합니다.

<!-- `In` and `NotIn` also take the constants of an enum type, such as `rule.In(StatusDraft, StatusPublished)`. The rules compare each constant as a request would send it, so an `int` enum without a `MarshalText` method accepts `0` and `1`. If your choices are in a `[]string`, spread the slice into `In`, as in `rule.In(kinds...)`. -->
`In`과 `NotIn`은 `rule.In(StatusDraft, StatusPublished)`처럼 열거형 타입의 상수도 받습니다. 각 상수를 요청으로 전송되는 형태로 비교하므로 `MarshalText` 메서드가 없는 `int` 열거형은 `0`과 `1`을 허용합니다. 선택지가 `[]string`에 있다면 `rule.In(kinds...)`처럼 슬라이스를 펼쳐 `In`에 전달합니다.

<a name="sizes-and-numbers"></a>
<!-- ### Sizes and numbers -->
### Sizes and numbers

| 규칙 | 통과하는 값 |
| --- | --- |
| `Min(1)` | 1 이상 |
| `Max(100)` | 100 이하 |
| `Between(1, 99)` | 1 이상 99 이하 |
| `Size(12)` | 정확히 12 |
| `GT(&f.Minimum)` | 다른 필드보다 큼 |
| `GTE(&f.Minimum)` | 다른 필드 이상 |
| `LT(&f.Price)` | 다른 필드보다 작음 |
| `LTE(&f.Price)` | 다른 필드 이하 |
| `Decimal(2)` | 소수점 이하가 정확히 2자리인 숫자 |
| `DecimalBetween(2, 4)` | 소수점 이하가 2자리 이상 4자리 이하인 숫자 |
| `MultipleOf(12)` | 12의 배수 |
| `Numeric`, `Integer`, `Boolean` | `any` 또는 `string` 타입 필드에서 숫자, 정수 또는 불리언 |

<!-- The size rules, `Min`, `Max`, `Between`, `Size`, and the comparisons, measure a field by its Go type: characters for a `string`, the value for a number, items for a slice or map, and kilobytes for an upload. So `rule.Max(100)` on a title allows 100 characters, and on an `int` it allows up to 100. They accept numbers sent as text, such as a form's `"12"`. For example, this form accepts an order of 1 to 100 items, and an optional rating from 0 to 5: -->
크기 규칙인 `Min`, `Max`, `Between`, `Size`와 비교 규칙은 필드의 Go 타입에 따라 측정합니다. `string`은 글자 수, 숫자는 값, 슬라이스와 맵은 항목 수, 업로드는 킬로바이트를 사용합니다. 따라서 제목에 `rule.Max(100)`을 적용하면 100자를 허용하고 `int`에 적용하면 100까지 허용합니다. 폼의 `"12"`처럼 텍스트로 보낸 숫자도 허용합니다. 예를 들어 다음 폼은 1개부터 100개까지의 주문과 선택 사항인 0~5점의 평점을 받습니다.

```go
type StoreOrder struct {
	Quantity int      `json:"quantity"`
	Rating   *float64 `json:"rating"`
}

func (f *StoreOrder) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Quantity, rule.Required, rule.Min(1), rule.Max(100)),
		rule.Field(&f.Rating, rule.Between(0, 5)),
	)
}
```

<a name="comparing-numeric-fields"></a>
<!-- `GT`, `GTE`, `LT`, and `LTE` always take a pointer to another field, never a literal number. Use `Min`, `Max`, or `Between` for a fixed limit. A comparison fails when the other field is missing, so add `rule.Required` to that field if clients must send it: -->
`GT`, `GTE`, `LT`, `LTE`는 항상 다른 필드의 포인터를 받으며 숫자 리터럴은 받지 않습니다. 고정된 제한에는 `Min`, `Max`, `Between`을 사용합니다. 비교 대상 필드가 없으면 실패하므로 클라이언트가 반드시 보내야 하는 필드에는 `rule.Required`를 추가합니다.

```go
type PriceRange struct {
	Minimum int `json:"minimum"`
	Maximum int `json:"maximum"`
}

func (f *PriceRange) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Minimum, rule.Required, rule.Min(0)),
		rule.Field(&f.Maximum, rule.Required, rule.GTE(&f.Minimum)),
	)
}
```

<a name="decimal-places-and-multiples"></a>
<!-- #### Decimal places and multiples -->
#### Decimal places and multiples

<!-- `Decimal` counts the decimal places the user wrote. With `rule.Decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. `MultipleOf` divides exactly, without a float's rounding, so `rule.MultipleOf(0.01)` passes `"19.99"`. Add `rule.Min(0)` if a price can't be negative: -->
`Decimal`은 사용자가 작성한 소수 자릿수를 셉니다. `rule.Decimal(2)`에서는 `"12.50"`은 통과하고 `"12"`, `"12.5"`, `"12.500"`은 실패합니다. `MultipleOf`는 부동 소수점 반올림 없이 정확히 나누므로 `rule.MultipleOf(0.01)`은 `"19.99"`를 통과시킵니다. 가격이 음수일 수 없다면 `rule.Min(0)`을 추가합니다.

```go
package products

import (
	"go.laravel.com/numeric"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type StoreProduct struct {
	Price    numeric.Decimal `json:"price"`
	Quantity int             `json:"quantity"`
}

func (f *StoreProduct) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Price, rule.Required, rule.Decimal(2), rule.Min(0)),
		rule.Field(&f.Quantity, rule.Required, rule.MultipleOf(12)),
	)
}
```

<!-- For money and other exact amounts, declare the field as a `numeric.Decimal` rather than a `float64`. `Validate` reads form text and JSON numbers into a `numeric.Decimal` without rounding them, and a `float64` field receives an approximate value. -->
금액 등 정확한 수량은 필드를 `float64` 대신 `numeric.Decimal`로 선언합니다. `Validate`는 폼 텍스트와 JSON 숫자를 반올림 없이 `numeric.Decimal`로 읽고 `float64` 필드는 근삿값을 받습니다.

<a name="dates-and-times"></a>
<!-- ### Dates and times -->
### Dates and times

| 규칙 | 통과하는 값 |
| --- | --- |
| `Date` | `2024-02-29`처럼 실제 존재하는 날짜 |
| `DateTime` | `2024-02-29T09:30:00Z`처럼 초와 UTC 오프셋이 있는 타임스탬프 |
| `DateFormat("02/01/2006")` | 지정한 레이아웃 중 하나에 맞는 텍스트 |
| `Timezone` | `America/Chicago` 같은 시간대 이름 |
| `After(&f.StartsOn)` | 다른 필드의 날짜·시간 또는 고정된 `date.Date`나 `time.Time`보다 이후 |
| `AfterOrEqual(&f.StartsOn)` | 다른 필드의 날짜·시간 또는 고정된 `date.Date`나 `time.Time`과 같거나 이후 |
| `Before(&f.EndsOn)` | 다른 필드의 날짜·시간 또는 고정된 `date.Date`나 `time.Time`보다 이전 |
| `BeforeOrEqual(&f.EndsOn)` | 다른 필드의 날짜·시간 또는 고정된 `date.Date`나 `time.Time`과 같거나 이전 |
| `DateEquals(&f.StartsOn)` | 다른 필드의 날짜·시간 또는 고정된 `date.Date`나 `time.Time`과 같음 |
| `AfterToday` | 오늘 이후의 날짜 |
| `TodayOrAfter` | 오늘 또는 이후의 날짜 |
| `BeforeToday` | 오늘 이전의 날짜 |
| `TodayOrBefore` | 오늘 또는 이전의 날짜 |

<!-- An HTML `<input type="date">` submits a date such as `2024-02-29`. Declare the field as a [`date.Date`](time.md#calendar-dates) from `go.laravel.com/date`, and Laravel checks that the value is a real calendar date, as the `Date` rule does. Your handler then receives a typed date: -->
HTML의 `<input type="date">`는 `2024-02-29` 같은 날짜를 제출합니다. `go.laravel.com/date`의 [`date.Date`](time.md#calendar-dates)로 필드를 선언하면 Laravel이 `Date` 규칙처럼 실제 존재하는 날짜인지 확인합니다. 그러면 핸들러는 타입이 지정된 날짜를 받습니다.

```go
package bookings

import (
	"go.laravel.com/date"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type StoreBooking struct {
	StartsOn date.Date `json:"starts_on"`
	EndsOn   date.Date `json:"ends_on"`
}

func (f *StoreBooking) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.StartsOn, rule.Required, rule.TodayOrAfter),
		rule.Field(&f.EndsOn, rule.Required, rule.AfterOrEqual(&f.StartsOn)),
	)
}
```

<!-- In this example, a guest may book a stay that starts today or later, and ends on or after the day it starts. Laravel compares dates with today's date in UTC, from the application's clock, so today may already be tomorrow for a user in another part of the world. A test may move today with the test client's [`TravelTo`](testing.md#time-travel). -->
이 예제에서 게스트는 오늘 또는 이후에 시작하고 시작일 또는 이후에 끝나는 숙박을 예약할 수 있습니다. Laravel은 애플리케이션 시계의 UTC 기준 오늘 날짜로 비교하므로 세계 다른 지역의 사용자에게는 오늘이 이미 내일일 수 있습니다. 테스트에서는 테스트 클라이언트의 [`TravelTo`](testing.md#time-travel)로 오늘 날짜를 바꿀 수 있습니다.

<!-- `Timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. Declare the field as a `string`, and pass it to `time.LoadLocation` when you'd like to show a time in the user's time zone. For example, `date.TodayIn(r, loc)` returns the current date in that zone. To learn more, check out the dates and time guide's section on [timezones](time.md#timezones). -->
`Timezone`은 `America/Chicago`나 `UTC` 같은 IANA 시간대 데이터베이스의 이름을 허용합니다. 필드를 `string`으로 선언하고 사용자 시간대로 시각을 표시할 때 `time.LoadLocation`에 전달합니다. 예를 들어 `date.TodayIn(r, loc)`은 해당 시간대의 현재 날짜를 반환합니다. 자세한 내용은 날짜와 시간 가이드의 [timezones](time.md#timezones)를 참고하세요.

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `DateTime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. A `time.Time` field checks this format on its own, as the `DateTime` rule does, and your handler receives the moment in time the value describes. When a rule such as `After` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`DateTime`에는 `2024-02-29T09:30:00Z`나 `2024-02-29T09:30:00-05:00`처럼 초와 UTC 오프셋이 있는 RFC 3339 타임스탬프가 필요합니다. `time.Time` 필드는 `DateTime` 규칙처럼 자체적으로 이 형식을 검사하며 핸들러는 해당 값이 나타내는 시점을 받습니다. `After` 같은 규칙이 두 타임스탬프를 비교할 때는 표기된 시계 시각이 아니라 실제 시점을 비교합니다. 예를 들어 뉴욕의 9:30은 UTC의 14:30이므로 `2024-02-29T09:30:00-05:00`은 `2024-02-29T10:00:00Z`보다 이후입니다.

```go
type StoreAppointment struct {
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
}

func (f *StoreAppointment) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required, rule.After(&f.StartsAt)),
	)
}
```

> [!NOTE]
> HTML의 `<input type="datetime-local">`은 `2024-02-29T09:30`처럼 오프셋 없는 시각을 제출하므로 `time.Time` 필드에서 읽을 수 없습니다. `rule.DateFormat("2006-01-02T15:04")`를 지정한 `string`으로 필드를 선언하고 핸들러에서 `time.ParseInLocation`과 선택한 시간대로 파싱하세요.

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `Date` and `DateTime` rules accept only the standard formats that a browser's date inputs and most APIs send, such as `2024-02-29`. Sometimes dates arrive in another format, such as a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `DateFormat` instead, with the layout you expect, written as for [`time.Parse`](https://pkg.go.dev/time#pkg-constants), such as `02/01/2006`. The text must be a real date in exactly that layout, so `02/01/2006` rejects both `29/02/2023` and `1/02/2024`. -->
`Date`와 `DateTime` 규칙은 `2024-02-29`처럼 브라우저 날짜 입력과 대부분의 API가 보내는 표준 형식만 허용합니다. 사용자가 일반 텍스트 입력에 생일을 `29/02/2024`로 작성하는 등 다른 형식으로 날짜를 받을 수도 있습니다. 이러한 필드에는 `DateFormat`을 사용하고 `02/01/2006`처럼 [`time.Parse`](https://pkg.go.dev/time#pkg-constants) 형식의 예상 레이아웃을 지정합니다. 텍스트는 정확히 해당 레이아웃에 맞는 실제 날짜여야 하므로 `02/01/2006`은 `29/02/2023`과 `1/02/2024`를 모두 거부합니다.

<!-- Since the text isn't in a standard format, declare the field as a `string`, and parse it into a date after validation: -->
표준 형식이 아닌 텍스트이므로 필드를 `string`으로 선언하고 유효성 검증 후 날짜로 파싱합니다.

```go
package profile

import (
	"time"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdateProfile struct {
	Birthday string `json:"birthday"`
}

func (f *UpdateProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Birthday, rule.Required, rule.DateFormat("02/01/2006")),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateProfile]()
	if err != nil {
		return web.Fail(err)
	}

	birthday, err := time.Parse("02/01/2006", form.Birthday)
	if err != nil {
		return web.Fail(err)
	}

	// Store the birthday...

	return web.Back()
}
```

<!-- The date comparison rules, such as `After` and `TodayOrAfter`, only understand the standard formats. So to compare a date that arrives in another format, parse it in your handler and compare it there. -->
`After`나 `TodayOrAfter` 같은 날짜 비교 규칙은 표준 형식만 이해합니다. 다른 형식으로 받은 날짜를 비교하려면 핸들러에서 파싱하고 비교합니다.

<a name="formats"></a>
<!-- ### Formats -->
### Formats

| 규칙 | 통과하는 값 |
| --- | --- |
| `Email` | 이메일 주소 |
| `URL` | `http` 또는 `https` URL |
| `URLSchemes("https", "wss")` | 지정한 스킴 중 하나를 사용하는 URL |
| `UUID` | 하이픈 형식의 UUID |
| `UUIDVersion(7)` | 버전 7 UUID |
| `ULID` | ULID |
| `IP` | IPv4 또는 IPv6 주소 |
| `IPv4` | IPv4 주소 |
| `IPv6` | IPv6 주소 |
| `MACAddress` | MAC 주소 |
| `HexColor` | `#1e90ff` 같은 색상 |
| `JSON` | JSON 텍스트 |
| `Base64` | 패딩이 있는 Base64 텍스트 |
| `Regex("^[A-Z]{3}$")` | 패턴에 일치하는 텍스트 |
| `NotRegex("(?i)admin")` | 패턴에 일치하지 않는 텍스트 |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
예를 들어 다음 폼은 연락처 이메일, 선택적 웹사이트, HTTPS가 필수인 콜백 URL을 검사합니다.

```go
type UpdateContact struct {
	Email    string `json:"email"`
	Website  string `json:"website"`
	Callback string `json:"callback"`
}

func (f *UpdateContact) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Website, rule.URL),
		rule.Field(&f.Callback, rule.URLSchemes("https")),
	)
}
```

<!-- For an IP address, you may declare the field as a `netip.Addr` instead of using the `IP` rule. Laravel checks the value's format as the rule would, and shows the rule's error message when the format is wrong. Your handler then receives the parsed address. -->
IP 주소에는 `IP` 규칙 대신 `netip.Addr`로 필드를 선언할 수 있습니다. Laravel은 규칙과 같은 방식으로 형식을 검사하고 올바르지 않으면 해당 규칙의 오류 메시지를 표시합니다. 핸들러는 파싱된 주소를 받습니다.

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use Go's [`regexp` syntax](https://pkg.go.dev/regexp/syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `^` and `$` to match the whole value: -->
패턴은 `/` 구분자 없이 Go의 [`regexp` syntax](https://pkg.go.dev/regexp/syntax)를 사용합니다. 패턴은 텍스트 어디서든 일치할 수 있으므로 전체 값과 일치시키려면 `^`와 `$`로 경계를 지정합니다.

```go
rule.Field(&f.SKU, rule.Required, rule.Regex(`^[A-Z]{3}-[0-9]{4}$`))
```

<!-- Go's `regexp` syntax doesn't support look-around or backreferences. -->
Go의 `regexp` 문법은 전후방 탐색이나 역참조를 지원하지 않습니다.

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

| 규칙 | 통과하는 필드 상태 |
| --- | --- |
| `Required` | 존재하며 비어 있지 않음. `0`과 `false`는 통과 |
| `Filled` | 존재한다면 비어 있지 않음 |
| `Present` | 비어 있어도 존재함 |
| `Missing` | 없음. `null`도 실패 |
| `Prohibited` | 없거나 비어 있음 |
| `Accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true` 또는 `"true"` |
| `Declined` | `"no"`, `"off"`, `"0"`, `0`, `false` 또는 `"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `Prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when a condition holds, check out [conditional rules](#conditional-rules). -->
빈 값은 `null`, 빈 텍스트, 빈 목록입니다. 다른 규칙과 달리 이 규칙들은 없거나 비어 있는 필드도 확인합니다. 이 중 하나가 실패하면 Laravel은 해당 필드의 뒤쪽 규칙을 건너뜁니다. 유일한 예외는 `Prohibited`입니다. 사용자가 보내면 안 되는 필드의 형식도 잘못되었다면 두 오류를 모두 표시합니다. 조건이 충족될 때만 적용되는 규칙은 [conditional rules](#conditional-rules)를 참고하세요.

<!-- Use `Accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so an optional checkbox needs no rule: its `bool` field is `false` when the box isn't checked: -->
이용약관 동의처럼 반드시 선택해야 하는 체크박스에는 `Accepted`를 사용합니다. 브라우저는 선택하지 않은 체크박스를 아예 제출하지 않으므로 선택 사항인 체크박스에는 규칙이 필요하지 않습니다. 선택하지 않으면 `bool` 필드가 `false`가 됩니다.

```go
package auth

import (
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type Register struct {
	Email      string `json:"email"`
	Password   string `json:"password"`
	Terms      bool   `json:"terms"`
	Newsletter bool   `json:"newsletter"`
}

func (f *Register) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
		rule.Field(&f.Terms, rule.Accepted),
	)
}
```

<a name="database-records"></a>
<!-- ### Database records -->
### Database records

<!-- `model.Unique` checks that no row of a [model's](models.md) table already has the submitted value, such as a slug or email address that's already taken. `model.Exists` checks that some row of a model's table has the submitted value, such as the ID of a category the user picked: -->
`model.Unique`는 이미 사용 중인 슬러그나 이메일 주소처럼 제출된 값이 [model's](models.md) 테이블의 어떤 행에도 없는지 확인합니다. `model.Exists`는 사용자가 고른 카테고리 ID처럼 제출된 값이 모델 테이블의 어떤 행에 있는지 확인합니다.

```go
type StorePost struct {
	Slug       string  `json:"slug"`
	CategoryID int64   `json:"category_id"`
	TagIDs     []int64 `json:"tag_ids"`
}

func (f *StorePost) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Slug, rule.Required, rule.Max(255), model.Unique[models.Post]()),
		rule.Field(&f.CategoryID, rule.Required, model.Exists[models.Category]()),
		rule.Field(&f.TagIDs, rule.Max(20), rule.Each(model.Exists[models.Tag]())),
	)
}
```

<!-- When you omit the column name, `model.Unique` checks the column matching the validated field's name (`slug` for `Slug`), and `model.Exists` checks the model's `ID` column (`id`). If the form field and column have different names, pass the column name explicitly: -->
컬럼 이름을 생략하면 `model.Unique`는 검증할 필드의 이름에 해당하는 컬럼(`Slug`의 경우 `slug`)을 검사하고 `model.Exists`는 모델의 `ID` 컬럼(`id`)을 검사합니다. 폼 필드와 컬럼 이름이 다르면 컬럼 이름을 명시적으로 전달합니다.

```go
rule.Field(&f.NewEmail, rule.Required, rule.Email, model.Unique[models.User]("email")),
rule.Field(&f.CategorySlug, rule.Required, model.Exists[models.Category]("slug")),
```

<!-- Both rules check column names against the model's struct fields, so a misspelled column panics right away. -->
두 규칙 모두 컬럼 이름을 모델 구조체의 필드와 대조하므로 컬럼 이름에 오타가 있으면 즉시 패닉이 발생합니다.

<!-- For a table without a model, pass the table name and column name to `rule.Unique` or `rule.Exists`: -->
모델이 없는 테이블은 `rule.Unique`나 `rule.Exists`에 테이블 이름과 컬럼 이름을 전달합니다.

```go
rule.Field(&f.Slug, rule.Required, rule.Max(255), rule.Unique("posts", "slug")),
rule.Field(&f.CategoryID, rule.Required, rule.Exists("categories", "id")),
```

<!-- Both pairs of rules query the request's [database](database.md), inside the request's transaction when it has one. When they fail, the user sees messages such as "The slug has already been taken." and "The selected category id is invalid." -->
두 쌍의 규칙은 모두 요청의 [database](database.md)를 조회하며 요청에 트랜잭션이 있으면 그 안에서 실행됩니다. 실패하면 사용자에게 "The slug has already been taken."과 "The selected category id is invalid." 같은 메시지를 표시합니다.

<!-- Each rule checks one value. To check each ID in a list, put `model.Exists` inside `rule.Each`, as `TagIDs` does in this example. That runs one query per item, so limit how many items the list may hold with `rule.Max`. -->
각 규칙은 값 하나를 검사합니다. 목록의 각 ID를 검사하려면 다음 예제의 `TagIDs`처럼 `rule.Each` 안에 `model.Exists`를 넣습니다. 항목마다 쿼리를 하나씩 실행하므로 `rule.Max`로 목록의 최대 항목 수를 제한하세요.

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL and SQLite compare text exactly. For fields whose casing you want to normalize before validation and storage, such as email addresses, add `transform:"lowercase"` as [Transforming input fields](#transforming-input-fields) describes. When you want to keep the user's original casing (such as a username or display name) while still rejecting case-insensitive duplicates across every database, call `IgnoreCase()` on `model.Unique` or `rule.Unique`: -->
비교는 컬럼의 콜레이션을 따릅니다. 대소문자를 구분하지 않는 MySQL 컬럼은 행에 `taylor@example.com`이 있어도 `Taylor@example.com`을 찾지만 PostgreSQL과 SQLite는 텍스트를 정확히 비교합니다. 이메일 주소처럼 검증과 저장 전에 대소문자를 정규화하려면 [Transforming input fields](#transforming-input-fields)의 설명대로 `transform:"lowercase"`를 추가합니다. 사용자 이름이나 표시 이름처럼 사용자가 입력한 대소문자를 유지하면서 모든 데이터베이스에서 대소문자를 무시한 중복을 거부하려면 `model.Unique` 또는 `rule.Unique`에 `IgnoreCase()`를 호출합니다.

```go
rule.Field(&f.Username, rule.Required, model.Unique[models.User]().IgnoreCase())
```

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `Unique` rule reports it as taken. Use `Ignore` to skip a given model or ID from the check. In this example, the route runs behind the [`auth.Authenticate` middleware](authentication.md#protecting-routes), so `Rules` reads the logged-in user from the request and ignores their row: -->
사용자가 프로필을 수정할 때 현재 이메일 주소는 이미 `users` 테이블에 있으므로 일반 `Unique` 규칙은 사용 중인 값으로 보고합니다. `Ignore`로 지정한 모델이나 ID를 검사에서 제외합니다. 다음 예제는 [`auth.Authenticate` middleware](authentication.md#protecting-routes)를 거치는 라우트이므로 `Rules`가 요청에서 로그인한 사용자를 읽고 해당 행을 제외합니다.

```go
package profile

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateEmail struct {
	Email string `json:"email"`
}

func (f *UpdateEmail) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()

	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.User]().Ignore(user),
		),
	), nil
}
```

<!-- `model.Unique`'s `Ignore` accepts either the model (value or pointer) or its raw ID, and skips the row matching the model's ID column. On `rule.Unique`, `Ignore` takes the ID and skips the row whose `id` column matches. A page that edits another record has the same problem: on `PUT /teams/{team}`, the team's own row already holds its current name, so pass the team instead, as the [`RenameTeam` form](#adding-rules-in-the-handler) does. -->
`model.Unique`의 `Ignore`는 모델 값, 포인터 또는 원시 ID를 받아 모델의 ID 컬럼과 일치하는 행을 제외합니다. `rule.Unique`의 `Ignore`는 ID를 받아 `id` 컬럼이 일치하는 행을 제외합니다. 다른 레코드를 수정하는 페이지도 같은 문제가 있습니다. `PUT /teams/{team}`에서는 팀 자신의 행에 현재 이름이 있으므로 [`RenameTeam` form](#adding-rules-in-the-handler)처럼 해당 팀을 전달합니다.

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, such as categories that haven't been archived. `Where` limits a `Unique` or `Exists` rule to the rows whose column holds a value, or is null when the value is `nil`. For example, this rule only accepts categories that aren't archived: -->
보관 처리하지 않은 카테고리처럼 일부 행만 검사해야 할 때가 있습니다. `Where`는 컬럼이 지정한 값을 갖는 행으로 `Unique` 또는 `Exists` 규칙을 제한하며 값이 `nil`이면 null인 행으로 제한합니다. 다음 규칙은 보관 처리하지 않은 카테고리만 허용합니다.

```go
rule.Field(&f.CategoryID,
	rule.Required,
	model.Exists[models.Category]().Where("archived_at", nil),
)
```

<!-- For conditions that `Where` can't express, `WhereGroup` takes a function that adds them to a [model query](models.md#filtering-models) (or a `*db.Query` on `rule.Unique` and `rule.Exists`). Laravel puts the conditions in parentheses, so an `OrWhere` stays inside them. For example, in a `Rules` method that takes the request, this rule accepts a public category or one the user owns: -->
`Where`로 표현할 수 없는 조건은 `WhereGroup`에 함수를 전달해 [model query](models.md#filtering-models)에 추가합니다. `rule.Unique`와 `rule.Exists`에서는 `*db.Query`에 추가합니다. Laravel은 조건을 괄호로 묶으므로 `OrWhere`도 그 안에 유지됩니다. 예를 들어 요청을 받는 `Rules` 메서드에서 다음 규칙은 공개 카테고리 또는 사용자 소유 카테고리를 허용합니다.

```go
user := r.User[models.User]()

categories := model.Exists[models.Category]().WhereGroup(
	func(q *model.Builder[models.Category]) *model.Builder[models.Category] {
		return q.WhereEq("visibility", "public").OrWhereEq("owner_id", user.ID)
	},
)
```

<!-- When a condition needs a route parameter, build the rules from the request. Here, an invitation's email must be unique within the team in the route, not across all teams: -->
조건에 라우트 파라미터가 필요하면 요청을 바탕으로 규칙을 구성합니다. 다음 예제에서 초대 이메일은 전체 팀이 아니라 라우트가 가리키는 팀 안에서 고유해야 합니다.

```go
package invitations

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreInvitation struct {
	Email string `json:"email"`
}

func (f *StoreInvitation) Rules(r *web.Request) (validation.Rules, error) {
	team, err := r.PathInt("team")
	if err != nil {
		return validation.Rules{}, err
	}

	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			model.Unique[models.Member]().Where("team_id", team),
		),
	), nil
}

// POST /teams/{team}/invitations
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreInvitation]()
	if err != nil {
		return web.Fail(err)
	}

	// Send the invitation to form.Email...

	return web.Back()
}
```

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- Use `rule.Password` on forms that accept a new password, such as registration or password reset: -->
가입이나 비밀번호 재설정처럼 새 비밀번호를 받는 폼에는 `rule.Password`를 사용합니다.

```go
package auth

import (
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type Register struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *Register) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Password, hash.Password, rule.Confirmed),
	)
}
```

<!-- By default, `rule.Password` requires at least 8 characters. To configure your application's password requirements in one place, set `Password` on `laravel.Options` in `bootstrap/app.go`: -->
기본적으로 `rule.Password`는 8자 이상을 요구합니다. 애플리케이션의 비밀번호 요구 사항을 한곳에서 설정하려면 `bootstrap/app.go`의 `laravel.Options`에서 `Password`를 설정합니다.

```go
return laravel.Options{
	// ...
	Password: rule.Password.Min(8).Letters().MixedCase().Numbers(),
}
```

| 메서드 | 요구 사항 |
| --- | --- |
| `Min(8)` | 8자 이상 |
| `Max(64)` | 64자 이하 |
| `Letters()` | 문자 1개 이상 |
| `MixedCase()` | 대문자와 소문자 각각 1개 이상 |
| `Numbers()` | 숫자 1개 이상 |
| `Symbols()` | 기호, 문장 부호 또는 공백 1개 이상 |

<!-- If a specific form needs different requirements than your application defaults, such as an admin password requiring 12 characters and a symbol, chain those methods directly onto `rule.Password` on that field: -->
관리자 비밀번호에 12자와 기호를 요구하는 등 특정 폼에서 애플리케이션 기본값과 다른 조건이 필요하면 해당 필드의 `rule.Password`에 메서드를 직접 연결합니다.

```go
rule.Field(&f.Password, rule.Required, rule.Password.Min(12).Symbols(), hash.Password, rule.Confirmed)
```

<!-- A password that misses more than one requirement reports a message for each one. Call `Message` to replace them with a single message. -->
비밀번호가 여러 요구 사항을 충족하지 못하면 각각에 대한 메시지를 보고합니다. 하나의 메시지로 바꾸려면 `Message`를 호출합니다.

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `auth.CurrentPassword` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`auth.CurrentPassword`는 필드가 로그인한 사용자의 비밀번호와 일치하는지 확인합니다. 사용자 비밀번호나 이메일 주소를 변경하는 폼에 사용합니다.

```go
package profile

import (
	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

type UpdatePassword struct {
	CurrentPassword string `json:"current_password"`
	Password        string `json:"password"`
}

func (f *UpdatePassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required, auth.CurrentPassword),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. It reads the user from the session or a [request guard](authentication.md#stateless-authentication). -->
비밀번호가 틀렸거나 게스트인 경우 이 규칙은 "The password is incorrect."로 실패합니다. 사용자는 세션이나 [request guard](authentication.md#stateless-authentication)에서 읽습니다.

<!-- Give every new password the [`hash.Password`](hashing.md#password-length) rule, as this form does. It keeps the password within the 72 bytes that bcrypt hashes. -->
이 폼처럼 모든 새 비밀번호에 [`hash.Password`](hashing.md#password-length) 규칙을 적용합니다. 이 규칙은 비밀번호를 bcrypt가 해시하는 72바이트 이내로 유지합니다.

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- To validate an [uploaded file](requests.md#files), declare it as a `*web.Upload` field and give the field the file's rules. Your handler then receives the file in the validated struct, so it may store the file. For example, say your `User` model has an `avatar_path` column: -->
[uploaded file](requests.md#files)을 검증하려면 `*web.Upload` 필드로 선언하고 파일 규칙을 지정합니다. 그러면 핸들러가 검증된 구조체에서 파일을 받아 저장할 수 있습니다. 예를 들어 `User` 모델에 `avatar_path` 컬럼이 있다고 가정해 보겠습니다.

```go
package profile

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateProfile struct {
	Name   string      `json:"name"`
	Avatar *web.Upload `json:"avatar"`
	Resume *web.Upload `json:"resume"`
}

func (f *UpdateProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
		rule.Field(&f.Resume, rule.Mimes("pdf"), rule.Max(10240)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateProfile]()
	if err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"avatar_path": path}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- A `*web.Upload` field is `nil` when the request sends no file, so the optional `Resume` field needs no extra rule. For an `<input type="file" name="photos[]" multiple>`, declare the field as a `[]*web.Upload`. Rules outside `rule.Each` count the files, and rules inside `rule.Each` check each file, as in `rule.Field(&f.Photos, rule.Max(5), rule.Each(rule.Image, rule.Max(5120)))`. -->
요청에 파일이 없으면 `*web.Upload` 필드는 `nil`이므로 선택 사항인 `Resume`에는 추가 규칙이 필요하지 않습니다. `<input type="file" name="photos[]" multiple>`에는 필드를 `[]*web.Upload`로 선언합니다. `rule.Field(&f.Photos, rule.Max(5), rule.Each(rule.Image, rule.Max(5120)))`처럼 `rule.Each` 바깥의 규칙은 파일 수를 세고 `rule.Each` 안의 규칙은 각 파일을 검사합니다.

| 규칙 | 통과하는 필드 |
| --- | --- |
| `File` | 업로드한 파일 |
| `Image` | JPEG, PNG, GIF, BMP, WebP 이미지 |
| `Mimes("pdf", "video/*")` | 지정한 형식 중 하나인 파일. `pdf` 같은 확장자 또는 모든 동영상을 뜻하는 `video/*` 같은 MIME 타입으로 지정 |
| `Extensions("csv")` | 이름에 지정한 확장자 중 하나가 있는 파일 |
| `Min(10)` | 10킬로바이트 이상인 파일 |
| `Max(2048)` | 2,048킬로바이트 이하인 파일 |

<!-- `Image` and `Mimes` check the file's contents, not the name the user gave it or the type the browser claims, so a renamed executable fails `Image`. SVG fails `Image`, because an SVG can carry scripts. -->
`Image`와 `Mimes`는 사용자가 붙인 이름이나 브라우저가 주장하는 타입이 아닌 파일 내용을 검사하므로 이름을 바꾼 실행 파일은 `Image`를 통과하지 못합니다. SVG에는 스크립트가 포함될 수 있으므로 SVG도 `Image`를 통과하지 못합니다.

<!-- `Extensions` only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. Pair `Extensions` with `Mimes` when the format matters. -->
`Extensions`는 `.csv`처럼 파일 이름의 끝부분만 보므로 `contacts.csv`라는 파일이 실제 CSV인지 판단할 수 없습니다. 형식이 중요하면 `Extensions`와 `Mimes`를 함께 사용합니다.

<!-- By default, a request may be up to 16 MiB and upload at most 20 files, and Laravel rejects a larger form before validation reads it. To accept larger files on a route, check out the routing guide's section on [request limits](routing.md#request-limits). -->
기본적으로 요청 크기는 최대 16MiB이고 업로드 파일 수는 최대 20개입니다. Laravel은 더 큰 폼을 유효성 검증에서 읽기 전에 거부합니다. 특정 라우트에서 더 큰 파일을 허용하려면 라우팅 가이드의 [request limits](routing.md#request-limits)를 참고하세요.

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Because `Validate` binds the request into your struct before calling `Rules`, pass any Go condition to `rule.When`: -->
다른 필드가 특정 값일 때만 의미가 있는 필드도 있습니다. 고객이 배송을 원하면 배송 주소가 필수이며 이때 픽업 안내는 필요하지 않습니다. `Validate`는 `Rules`를 호출하기 전에 요청을 구조체에 바인딩하므로 `rule.When`에 Go 조건식을 전달할 수 있습니다.

```go
type StoreShipment struct {
	Delivery    string `json:"delivery"`
	Address     string `json:"address"`
	PickupNotes string `json:"pickup_notes"`
}

func (f *StoreShipment) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Delivery, rule.Required, rule.In("ship", "pickup")),
		rule.Field(&f.Address, rule.When(f.Delivery == "ship", rule.Required)),
		rule.Field(&f.PickupNotes, rule.When(f.Delivery == "ship", rule.Prohibited)),
	)
}
```

<!-- `rule.When` applies its rules only when the condition is `true`, and skips them when it's `false`. You may pass several rules to `rule.When`, including `rule.Bail` or `rule.Each`, and write any Go expression for the condition. -->
`rule.When`은 조건이 `true`일 때만 규칙을 적용하고 `false`이면 건너뜁니다. `rule.Bail`이나 `rule.Each`를 포함해 여러 규칙을 `rule.When`에 전달할 수 있으며 조건에는 어떤 Go 표현식이든 사용할 수 있습니다.

<!-- Because `r.Bind` decodes form checkboxes (`"on"`, `"yes"`, `"1"`) and JSON booleans into `bool` fields, you may check a checkbox field directly, as in `rule.When(f.Gift, rule.Required)`. To check whether a field was sent at all, declare it as [`validation.Sometimes`](#fields-a-request-may-leave-out) and check `f.Email.Present`. To check a field inside an optional nested struct pointer, guard against `nil` first: -->
`r.Bind`는 폼 체크박스(`"on"`, `"yes"`, `"1"`)와 JSON 불리언을 `bool` 필드로 디코딩하므로 `rule.When(f.Gift, rule.Required)`처럼 체크박스 필드를 직접 확인할 수 있습니다. 필드가 전송되었는지 확인하려면 [`validation.Sometimes`](#fields-a-request-may-leave-out)로 선언하고 `f.Email.Present`를 확인합니다. 선택 사항인 중첩 구조체 포인터 안의 필드를 확인하려면 먼저 `nil`인지 확인합니다.

```go
rule.Field(&f.Phone,
	rule.When(f.Billing != nil && f.Billing.Country == "US", rule.Required),
)
```

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, such as the shipping and billing addresses of a checkout. A JSON client sends each address as an object, as in `{"shipping": {"city": "Chicago"}}`, and an HTML form names the address's fields with brackets, as in `<input name="shipping[city]">`. Laravel reads both into the same struct. -->
결제 시 배송지와 청구지처럼 요청이 관련 필드를 객체 안에 중첩하기도 합니다. JSON 클라이언트는 `{"shipping": {"city": "Chicago"}}`처럼 주소를 객체로 보내고 HTML 폼은 `<input name="shipping[city]">`처럼 대괄호로 주소 필드의 이름을 지정합니다. Laravel은 두 형식 모두 같은 구조체로 읽습니다.

<!-- To validate a nested object, declare it as its own struct and give that struct a `Rules` method of its own. Laravel checks every `Address` inside a validated form with those rules alongside the form's own `Rules` method: -->
중첩 객체를 검증하려면 별도의 구조체로 선언하고 자체 `Rules` 메서드를 정의합니다. Laravel은 폼 자체의 `Rules` 메서드와 함께 해당 규칙으로 폼 안의 모든 `Address`를 검사합니다.

```go
type Checkout struct {
	Email    string   `json:"email"`
	Shipping Address  `json:"shipping"`
	Billing  *Address `json:"billing"`
}

func (c *Checkout) Rules() validation.Rules {
	return validation.For(c,
		rule.Field(&c.Email, rule.Required, rule.Email),
	)
}

type Address struct {
	Street  string `json:"street"`
	City    string `json:"city"`
	Country string `json:"country"`
	State   string `json:"state"`
}

func (a *Address) Rules() validation.Rules {
	return validation.For(a,
		rule.Field(&a.Street, rule.Required, rule.Max(255)),
		rule.Field(&a.City, rule.Required),
		rule.Field(&a.Country, rule.Required, rule.Size(2)),
		rule.Field(&a.State, rule.When(a.Country == "US", rule.Required)),
	)
}
```

<!-- If the shipping address is missing its city, Laravel reports the error under `shipping.city`, so your form can show it next to the right input. Laravel runs `Address`'s `Rules` method on each bound address, so `a.Country == "US"` checks that address's own country. `Billing` is a pointer, so a customer may leave out the billing address, such as to be billed at the shipping address. When the request does include a billing address, Laravel checks it with the same `Address` rules. -->
배송지의 도시가 없으면 Laravel은 `shipping.city`에 오류를 보고하므로 폼에서 올바른 입력 옆에 표시할 수 있습니다. 바인딩된 각 주소에서 `Address`의 `Rules` 메서드를 실행하므로 `a.Country == "US"`는 해당 주소의 국가를 검사합니다. `Billing`은 포인터이므로 배송지로 청구하는 경우처럼 고객이 청구지를 생략할 수 있습니다. 요청에 청구지가 있으면 같은 `Address` 규칙으로 검사합니다.

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- Many forms send lists, such as the items in an order or the tags on a post. A slice of a struct with its own `Rules` method, such as `[]OrderItem`, validates every item with those rules. For a list of text, numbers, or other single values, put the rules for each item inside `rule.Each`: -->
주문 항목이나 글의 태그처럼 많은 폼이 목록을 전송합니다. `[]OrderItem`처럼 자체 `Rules` 메서드가 있는 구조체의 슬라이스는 해당 규칙으로 모든 항목을 검증합니다. 텍스트, 숫자 등 단일 값의 목록은 `rule.Each` 안에 각 항목의 규칙을 넣습니다.

```go
type StoreOrder struct {
	Items []OrderItem `json:"items"`
	Tags  []string    `json:"tags"`
}

func (f *StoreOrder) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Items, rule.Required, rule.Max(50)),
		rule.Field(&f.Tags,
			rule.Max(10),
			rule.Each(rule.Required, rule.Max(50), rule.Distinct),
		),
	)
}

type OrderItem struct {
	ProductID int64   `json:"product_id"`
	Quantity  int     `json:"quantity"`
	Price     float64 `json:"price"`
	Cost      float64 `json:"cost"`
}

func (i *OrderItem) Rules() validation.Rules {
	return validation.For(i,
		rule.Field(&i.ProductID, rule.Required, model.Exists[models.Product]()),
		rule.Field(&i.Quantity, rule.Required, rule.Between(1, 99)),
		rule.Field(&i.Price, rule.GT(&i.Cost)),
	)
}
```

<!-- Rules outside `rule.Each` apply to the list itself, so `rule.Max(10)` limits how many tags it holds, and `rule.Required` would reject an empty list. Laravel reports an item's errors in "dot" notation, with the item's position in the list, such as `items.2.quantity` for the quantity of the third item, or `tags.3` for the fourth tag. Forms submit lists with brackets, as in `tags[]=go` or `items[0][quantity]=2`, and JSON clients send arrays. -->
`rule.Each` 바깥의 규칙은 목록 자체에 적용되므로 `rule.Max(10)`은 태그 수를 제한하고 `rule.Required`는 빈 목록을 거부합니다. Laravel은 목록 내 위치를 포함한 점 표기법으로 항목의 오류를 보고합니다. 예를 들어 세 번째 항목의 수량은 `items.2.quantity`, 네 번째 태그는 `tags.3`입니다. 폼은 `tags[]=go` 또는 `items[0][quantity]=2`처럼 대괄호로 목록을 제출하고 JSON 클라이언트는 배열을 보냅니다.

<!-- `GT(&i.Cost)` in `OrderItem`'s rules compares each item's price with that item's own cost. -->
`OrderItem` 규칙의 `GT(&i.Cost)`는 각 항목의 가격을 같은 항목의 원가와 비교합니다.

| 규칙 | 통과하는 목록 |
| --- | --- |
| `Min(1)` | 항목이 1개 이상 |
| `Max(10)` | 항목이 10개 이하 |
| `Distinct` | `rule.Each` 안에서 사용할 때 중복 항목이 없음 |
| `Contains("editor")` | 나열된 모든 값을 포함 |
| `DoesntContain("admin")` | 나열된 값을 하나도 포함하지 않음 |
| `List` | 키가 `0`, `1`, `2` 등의 순서로 존재 |
| `AllowedKeys("theme", "locale")` | 모든 키가 지정한 키에 포함되는 맵 |
| `RequiredKeys("theme")` | 지정한 모든 키가 있는 맵 |

<!-- For example, a user's preferences might arrive as a map of settings. You don't want to store keys your application doesn't know about, and every user needs a theme. `AllowedKeys` rejects keys you don't expect, and `RequiredKeys` requires some keys to exist: -->
예를 들어 사용자 환경 설정을 설정값의 맵으로 받을 수 있습니다. 애플리케이션이 모르는 키는 저장하지 않아야 하며 모든 사용자에게 테마가 필요합니다. `AllowedKeys`는 예상하지 않은 키를 거부하고 `RequiredKeys`는 특정 키가 존재하도록 요구합니다.

```go
type UpdatePreferences struct {
	Preferences map[string]string `json:"preferences"`
}

func (f *UpdatePreferences) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Preferences,
			rule.Required,
			rule.AllowedKeys("theme", "locale"),
			rule.RequiredKeys("theme"),
		),
	)
}
```

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `AllowedKeys`, and sending only `locale` fails `RequiredKeys`. To validate each value in a map, use `rule.Each` on the map field, as you would for a slice. -->
`{"preferences": {"theme": "dark"}}`는 통과합니다. `admin` 키는 `AllowedKeys`에서 실패하고 `locale`만 보내면 `RequiredKeys`에서 실패합니다. 맵의 각 값을 검증하려면 슬라이스처럼 맵 필드에 `rule.Each`를 사용합니다.

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `Contains`, `DoesntContain`, and `Distinct` compare items exactly. Text is case-sensitive, and `1` and `"1"` are different, so `rule.Contains("1")` doesn't pass the JSON number `1`. `Distinct` reports every item that repeats another, so `["member", "owner", "member"]` gets an error under `roles.0` and `roles.2`: -->
`Contains`, `DoesntContain`, `Distinct`는 항목을 정확히 비교합니다. 텍스트는 대소문자를 구분하고 `1`과 `"1"`은 서로 다르므로 `rule.Contains("1")`은 JSON 숫자 `1`을 통과시키지 않습니다. `Distinct`는 다른 항목과 중복되는 모든 항목을 보고하므로 `["member", "owner", "member"]`는 `roles.0`과 `roles.2`에 오류가 발생합니다.

```go
type UpdateRoles struct {
	Roles []string `json:"roles"`
}

func (f *UpdateRoles) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Roles,
			rule.Required,
			rule.Contains("member"),
			rule.DoesntContain("owner"),
			rule.Each(rule.Distinct),
		),
	)
}
```

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, such as "The email field is required." To show a different name in the messages, such as "email address" instead of "email", chain `Label` onto `rule.Field`. To replace a rule's message, chain `Message` onto the rule itself: -->
모든 내장 규칙에는 "The email field is required."처럼 필드 이름이 들어간 영어 메시지가 있습니다. "email" 대신 "email address"처럼 메시지에 다른 이름을 표시하려면 `rule.Field`에 `Label`을 연결합니다. 규칙 메시지를 바꾸려면 규칙 자체에 `Message`를 연결합니다.

```go
type StoreUser struct {
	Email string `json:"email"`
}

func (f *StoreUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required.Message("Please enter your :attribute."),
			rule.Email,
		).Label("email address"),
	)
}
```

<!-- A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. -->
이제 이메일이 없으면 "Please enter your email address.", 잘못되면 "The email address field must be a valid email address."로 표시됩니다. 레이블은 메시지만 바꾸며 `errors`의 필드 키는 바꾸지 않습니다.

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `StartsOn` has `Label("arrival date")` and `EndsOn` has `Label("departure date")`, the `After(&f.StartsOn)` rule on `EndsOn` fails with "The departure date field must be a date after arrival date." -->
규칙 메시지에서 다른 필드를 언급할 때도 해당 필드의 레이블을 사용합니다. 예를 들어 `StartsOn`에 `Label("arrival date")`, `EndsOn`에 `Label("departure date")`가 있으면 `EndsOn`의 `After(&f.StartsOn)` 규칙은 "The departure date field must be a date after arrival date."로 실패합니다.

<!-- For a list validated with `rule.Each`, chain `Label` onto `rule.Each` and `Message` onto each item's rules: -->
`rule.Each`로 검증하는 목록에서는 `rule.Each`에 `Label`을 연결하고 각 항목의 규칙에 `Message`를 연결합니다.

```go
type StoreArticle struct {
	Tags []string `json:"tags"`
}

func (f *StoreArticle) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Tags,
			rule.Max(10).Message("Choose at most :max tags."),
			rule.Each(
				rule.Required.Message("Tag #:position can't be blank."),
				rule.Distinct.Message("Tag #:position is listed twice."),
			).Label("tag"),
		),
	)
}
```

<!-- Messages may use these placeholders: -->
메시지에서는 다음 플레이스홀더를 사용할 수 있습니다.

| 플레이스홀더 | 값 |
| --- | --- |
| `:attribute` | 필드 레이블 |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자를 대문자로 또는 전체를 대문자로 쓴 레이블 |
| `:min`, `:max`, `:size`, `:value`, `:digits`, `:decimal` | 규칙의 제한값 |
| `:other`, `:date` | 비교 대상 필드의 레이블 |
| `:values` | 규칙이 비교하는 값 |
| `:format` | `DateFormat`의 레이아웃 |
| `:unexpected` | `AllowedKeys`가 거부한 키 |
| `:index`, `:position` | 0부터 시작하는 목록 인덱스 또는 1부터 시작하는 위치 |

<!-- A field's type checks its value too, even without a rule. For example, an `int` field rejects `"two"` and a `date.Date` field rejects text that isn't a valid date. To replace the message for that check, chain `Invalid` onto `rule.Field` (or `rule.Each` for list items): -->
규칙이 없어도 필드 타입이 값을 검사합니다. 예를 들어 `int` 필드는 `"two"`를 거부하고 `date.Date` 필드는 올바른 날짜가 아닌 텍스트를 거부합니다. 이 검사 메시지를 바꾸려면 `rule.Field`에 `Invalid`를 연결합니다. 목록 항목은 `rule.Each`에 연결합니다.

```go
type StoreTickets struct {
	Quantity int `json:"quantity"`
}

func (f *StoreTickets) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Quantity).Invalid("Enter a whole number of tickets."),
	)
}
```

<!-- `Invalid` only replaces the message for a value that doesn't fit the field's type. Failures of the rules you give the field, such as `Required` or `Max`, keep their own messages. -->
`Invalid`는 값이 필드 타입에 맞지 않을 때의 메시지만 바꿉니다. 필드에 지정한 `Required`나 `Max` 같은 규칙의 실패 메시지는 그대로 유지됩니다.

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When the built-in rules don't cover a check, write your own. A rule is any type with a `Validate(ctx context.Context, field validation.Field) error` method. Return `nil` to accept the value, or `field.Fail` with a message to reject it. Then add the rule to a form's rules as you would a built-in rule. You don't register it anywhere: -->
내장 규칙으로 검사할 수 없는 경우 직접 규칙을 작성합니다. `Validate(ctx context.Context, field validation.Field) error` 메서드가 있는 타입은 모두 규칙이 될 수 있습니다. 값을 허용하면 `nil`을, 거부하면 메시지를 지정한 `field.Fail`을 반환합니다. 내장 규칙처럼 폼의 규칙에 추가하면 됩니다. 별도로 등록할 필요는 없습니다.

```go
package rules

import (
	"context"
	"strings"

	"go.laravel.com/validation"
)

type Slug struct{}

func (Slug) Validate(ctx context.Context, field validation.Field) error {
	slug := field.String()
	if slug == "" || strings.Trim(slug, "abcdefghijklmnopqrstuvwxyz0123456789-") != "" {
		return field.Fail("The :attribute field must be a slug.")
	}

	return nil
}
```

```go
rule.Field(&f.Slug, rule.Required, rule.Max(100), rules.Slug{})
```

<!-- For a check that only one form needs, you may write the check inline instead. `rule.Func` turns a function into a rule: -->
한 폼에서만 필요한 검사는 인라인으로 작성할 수 있습니다. `rule.Func`는 함수를 규칙으로 바꿉니다.

```go
rule.Field(&f.Username, rule.Func(func(ctx context.Context, field validation.Field) error {
	if field.String() == "admin" {
		return field.Fail("The :attribute is reserved.")
	}

	return nil
}))
```

<!-- A `validation.Field` gives the rule what it needs to check: -->
`validation.Field`는 검사에 필요한 정보를 규칙에 제공합니다.

<!--
- `Value` is the bound Go value on the struct, a `validation.File` for an upload, or `nil` when the field is missing or `null`. You may also read it with `String`, `Number`, or `File` when writing a rule that handles several field types.
- `Path` is the field's path, such as `items.7.slug`.
- `Other("country")` returns another field of the same struct. In a [nested struct's rules](#nested-objects), `Other("country")` reads the same address's country. Use "dot" notation to reach into a nested object, as in `Other("shipping.country")`.
- `Input()` returns the whole request's input, for reading a field outside the current struct, such as a top-level `currency` from inside an order item's rules.
-->
- `Value`는 구조체에 바인딩된 Go 값이며 업로드는 `validation.File`, 필드가 없거나 `null`이면 `nil`입니다. 여러 필드 타입을 처리하는 규칙에서는 `String`, `Number`, `File`로 읽을 수도 있습니다.
- `Path`는 `items.7.slug` 같은 필드 경로입니다.
- `Other("country")`는 같은 구조체의 다른 필드를 반환합니다. [nested struct's rules](#nested-objects)에서 `Other("country")`는 같은 주소의 국가를 읽습니다. 중첩 객체에 접근하려면 `Other("shipping.country")`처럼 점 표기법을 사용합니다.
- `Input()`은 요청의 전체 입력을 반환합니다. 주문 항목 규칙 안에서 최상위 `currency`를 읽는 등 현재 구조체 밖의 필드를 읽을 때 사용합니다.

<!-- `Fail`'s message may use `:attribute` for the field's label, and `:index` and `:position` for an item in a list. To replace a custom rule's message on a particular field, wrap the rule with `rule.Message(rules.Slug{}, "Choose a valid :attribute.")`. To add placeholders of your own, return a `*validation.Failure` whose `Replace` fills them in: -->
`Fail` 메시지에서 필드 레이블은 `:attribute`, 목록 항목은 `:index`와 `:position`을 사용할 수 있습니다. 특정 필드에서 사용자 정의 규칙의 메시지를 바꾸려면 `rule.Message(rules.Slug{}, "Choose a valid :attribute.")`로 규칙을 감쌉니다. 직접 만든 플레이스홀더를 추가하려면 `Replace`에서 값을 채우는 `*validation.Failure`를 반환합니다.

```go
return &validation.Failure{
	Rule:    "slug",
	Message: "The :attribute may only hold :allowed.",
	Replace: map[string]string{"allowed": "lowercase letters, numbers, and dashes"},
}
```

<!-- Like the built-in rules, a custom rule skips a field that's missing, blank, or `null`. To check those values too, give the rule an `Implicit() bool` method that returns `true`. -->
사용자 정의 규칙도 내장 규칙처럼 누락되었거나 비어 있거나 `null`인 필드를 건너뜁니다. 이 값들도 검사하려면 규칙에 `true`를 반환하는 `Implicit() bool` 메서드를 정의합니다.

<a name="querying-the-database"></a>
<!-- ### Querying the database -->
### Querying the database

<!-- A rule receives the request's context, so it may query the database or call another service. For example, this rule passes a coupon code that exists and hasn't expired: -->
규칙은 요청의 컨텍스트를 받으므로 데이터베이스를 조회하거나 다른 서비스를 호출할 수 있습니다. 예를 들어 다음 규칙은 존재하며 만료되지 않은 쿠폰 코드를 통과시킵니다.

```go
package rules

import (
	"context"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/validation"
)

type ValidCoupon struct{}

func (ValidCoupon) Validate(ctx context.Context, field validation.Field) error {
	exists, err := db.Table("coupons").
		WhereEq("code", field.String()).
		WhereGt("expires_at", date.Now(ctx)).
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

<!-- `db.Table` queries the request's database, inside the request's transaction when it has one. Put cheap rules first and add `rule.Bail`, so input that's already invalid never reaches the query. Return any error other than `field.Fail`'s, such as a failed query, as it is. It stops validation and reaches your error handler, rather than showing up as a field error. -->
`db.Table`은 요청의 데이터베이스를 조회하며 트랜잭션이 있으면 그 안에서 실행합니다. 간단한 규칙을 먼저 배치하고 `rule.Bail`을 추가해 이미 잘못된 입력이 쿼리에 도달하지 않도록 합니다. 쿼리 실패처럼 `field.Fail`이 아닌 오류는 그대로 반환하세요. 필드 오류로 표시하는 대신 유효성 검증을 중단하고 오류 핸들러로 전달합니다.

<a name="validating-data-without-a-request"></a>
<!-- ## Validating data without a request -->
## Validating data without a request

<!-- To validate data that didn't come from an HTTP request, such as each row of a CSV file imported by a console command, fill your struct and pass a pointer to it to `validation.Validate`. It reads the struct's fields directly and runs its `Rules` method, as `r.Validate` does for a form. `Unique` and `Exists` query the database that `ctx` carries: -->
콘솔 명령어로 가져온 CSV의 각 행처럼 HTTP 요청에서 오지 않은 데이터를 검증하려면 구조체를 채우고 포인터를 `validation.Validate`에 전달합니다. 폼의 `r.Validate`처럼 구조체 필드를 직접 읽고 `Rules` 메서드를 실행합니다. `Unique`와 `Exists`는 `ctx`가 담고 있는 데이터베이스를 조회합니다.

```go
package imports

import (
	"context"

	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"

	"app/models"
)

type ImportedUser struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (f *ImportedUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
	)
}

func checkRow(ctx context.Context, row []string) (ImportedUser, validation.Errors, error) {
	user := ImportedUser{
		Name:  row[0],
		Email: row[1],
	}

	failed, err := validation.Validate(ctx, &user)

	return user, failed, err
}
```

<!-- If a struct doesn't define a `Rules` method, or you want to check it with one-off rules instead, pass `rule.Field` arguments directly to `validation.Validate`: -->
구조체에 `Rules` 메서드가 없거나 일회성 규칙으로 검사하려면 `validation.Validate`에 `rule.Field` 인수를 직접 전달합니다.

```go
failed, err := validation.Validate(ctx, &user,
	rule.Field(&user.Name, rule.Required, rule.Max(255)),
	rule.Field(&user.Email, rule.Required, rule.Email, model.Unique[models.User]()),
)
```

<!-- `Validate` returns the fields that failed, in the order the struct declares them, and an empty list when the row passes. A non-nil `err` means a rule couldn't complete, such as a failed database query, rather than invalid data. Without request data, zero values such as an empty string, a `nil` pointer or slice, or a zero `time.Time` count as missing for `rule.Required`. -->
`Validate`는 실패한 필드를 구조체 선언 순서로 반환하고 행이 통과하면 빈 목록을 반환합니다. `err`이 nil이 아니면 데이터가 잘못된 것이 아니라 데이터베이스 쿼리 실패 등으로 규칙을 완료하지 못했다는 뜻입니다. 요청 데이터가 없으면 빈 문자열, `nil` 포인터나 슬라이스, 제로 값인 `time.Time` 같은 제로 값을 `rule.Required`에서 누락된 것으로 취급합니다.

<!-- To inspect the failures in a command or background job, loop over `failed.All` to visit each field and its messages in order, or call `failed.Messages` to read the messages for a single field: -->
명령어나 백그라운드 잡에서 실패를 확인하려면 `failed.All`을 순회해 각 필드와 메시지를 순서대로 읽거나 `failed.Messages`로 한 필드의 메시지를 읽습니다.

```go
if err != nil {
	return err
}

for field, messages := range failed.All() {
	for _, message := range messages {
		fmt.Printf("%s: %s\n", field, message)
	}
}

emailErrors := failed.Messages("email")
```

<!-- If you call `validation.Validate` inside an HTTP handler, pass `r` as the context and return any failures with `web.InvalidErrors`. Laravel redirects a browser back to the form with the errors, or gives an API client a `422` JSON response that lists them: -->
HTTP 핸들러 안에서 `validation.Validate`를 호출하면 컨텍스트로 `r`을 전달하고 실패 항목을 `web.InvalidErrors`로 반환합니다. Laravel은 오류와 함께 브라우저를 폼으로 리다이렉트하거나 API 클라이언트에 오류 목록이 담긴 `422` JSON 응답을 반환합니다.

```go
func Import(r *web.Request) *web.Response {
	user := ImportedUser{
		Name:  "Taylor",
		Email: "not-an-email",
	}

	failed, err := validation.Validate(r, &user)
	if err != nil {
		return web.Fail(err)
	}

	if len(failed) > 0 {
		return web.InvalidErrors(failed)
	}

	// Store the user...

	return web.RedirectRoute("users.index")
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The test client's responses have assertions for validation errors. They read the errors from a JSON response or from the session after a redirect: -->
테스트 클라이언트의 응답에는 유효성 검증 오류를 확인하는 어설션이 있습니다. JSON 응답이나 리다이렉트 이후의 세션에서 오류를 읽습니다.

```go
package feature_test

import (
	"testing"

	"app/tests"
)

func TestAPostNeedsATitle(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/posts", map[string]any{"title": "", "body": "Hello, world."}).
		AssertStatus(422).
		AssertInvalid("title").
		AssertInvalidMessage("title", "is required").
		AssertValid("body")
}
```

<!-- `AssertInvalidMessage` checks that one of the field's messages contains the text. `AssertValid()` with no fields checks that there were no errors at all. For a page with [several forms](#pages-with-several-forms), check a named bag's errors with `AssertInvalidIn("login", "email")`, `AssertInvalidMessageIn`, and `AssertValidIn`. -->
`AssertInvalidMessage`는 필드 메시지 중 하나에 지정한 텍스트가 포함되어 있는지 확인합니다. 필드 없이 호출한 `AssertValid()`는 오류가 전혀 없는지 확인합니다. [several forms](#pages-with-several-forms)가 있는 페이지에서는 `AssertInvalidIn("login", "email")`, `AssertInvalidMessageIn`, `AssertValidIn`으로 이름 있는 백의 오류를 검사합니다.

<!-- A browser form that fails validation goes back to the page it came from. So to test a form, send the request `From` that page, then check the redirect, the errors, and the input Laravel flashed to the session: -->
브라우저 폼의 유효성 검증이 실패하면 원래 페이지로 돌아갑니다. 폼을 테스트하려면 해당 페이지를 `From`으로 지정해 요청을 보내고 리다이렉트, 오류, Laravel이 세션에 플래시한 입력을 확인합니다.

```go
import "net/url"

client.From("/posts/create").
	Post("/posts", url.Values{"title": {""}, "body": {"Hello, world."}}).
	AssertRedirectBackWithErrors("title").
	AssertSessionHasInput("body", "Hello, world.")
```

<!-- To learn more, check out the testing guide's section on [redirecting back](testing.md#redirecting-back). -->
자세한 내용은 테스트 가이드의 [redirecting back](testing.md#redirecting-back)을 참고하세요.
