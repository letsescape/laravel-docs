<!-- # Validation -->
# Validation

<!--
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#typed-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
    - [Reading the request with the input](#reading-the-request-with-the-input)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding rules in the handler](#adding-rules-in-the-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Numbers](#numeric-bounds)
    - [Dates and times](#calendar-dates)
    - [Formats](#formats)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Database records](#database-records)
    - [Current password](#current-password)
    - [Files](#files)
- [Conditional rules](#conditional-rules)
- [Nested objects](#nested-objects)
- [Validating lists](#validating-lists)
    - [Contains and distinct](#contains-and-distinct)
    - [Collection keys](#collection-keys)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Asynchronous checks](#async-rules)
    - [Writing rules by hand](#writing-rules-by-hand)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#typed-input)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
    - [Reading the request with the input](#reading-the-request-with-the-input)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding rules in the handler](#adding-rules-in-the-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Numbers](#numeric-bounds)
    - [Dates and times](#calendar-dates)
    - [Formats](#formats)
    - [Presence and acceptance](#presence-and-acceptance)
    - [Database records](#database-records)
    - [Current password](#current-password)
    - [Files](#files)
- [Conditional rules](#conditional-rules)
- [Nested objects](#nested-objects)
- [Validating lists](#validating-lists)
    - [Contains and distinct](#contains-and-distinct)
    - [Collection keys](#collection-keys)
- [Custom messages and labels](#custom-messages-and-labels)
- [Custom rules](#custom-rules)
    - [Asynchronous checks](#async-rules)
    - [Writing rules by hand](#writing-rules-by-hand)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Every form and API endpoint receives input you can't trust. A sign-up form may arrive without an email address, and an API client may order `-3` of a product. Laravel lets you describe the input you expect as a Rust struct, put rules on its fields, and receive the validated struct in your handler. When the input doesn't pass, Laravel sends the response that fits the request, such as a redirect back to the form with the errors, so your handler sees only input that passed. -->
모든 폼과 API 엔드포인트는 신뢰할 수 없는 입력을 받습니다. 회원 가입 폼이 이메일 주소 없이 제출될 수도 있고, API 클라이언트가 상품을 `-3`개 주문할 수도 있습니다. Laravel에서는 예상하는 입력을 Rust 구조체로 정의하고, 각 필드에 규칙을 지정한 다음, 핸들러에서 검증된 구조체를 받을 수 있습니다. 입력이 검증을 통과하지 못하면 Laravel은 오류와 함께 폼으로 다시 리디렉션하는 등 요청에 맞는 응답을 보내므로, 핸들러는 검증을 통과한 입력만 받습니다.

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write your own. Let's start with a complete example. -->
Laravel은 텍스트, 숫자, 날짜, 이메일 주소 같은 형식, 파일, 데이터베이스 레코드에 대한 규칙을 제공하며, 직접 규칙을 작성할 수도 있습니다. 완전한 예제로 시작해 보겠습니다.

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- Say your application lets users write blog posts. Your `src/routes/web.rs` file has a route that shows the form and one that stores the post: -->
애플리케이션에서 사용자가 블로그 게시물을 작성할 수 있다고 가정해 보겠습니다. `src/routes/web.rs` 파일에는 폼을 표시하는 라우트와 게시물을 저장하는 라우트가 있습니다:

```rust
use laravel::prelude::*;

use crate::http::handlers::posts;

pub fn routes(route: &mut Router) {
    route.get("/posts/create", posts::create);
    route.post("/posts", posts::store);
}
```

<a name="typed-input"></a>
<!-- ### Defining the input -->
### Defining the input

<!-- In the handler file, describe the form's input as a struct, and mark it `#[laravel::form]`, which derives `Deserialize` and `Validate` for it. Put each field's rules in a `#[validate(...)]` attribute. Then take `Valid<T>` as the handler's last argument: -->
핸들러 파일에서 폼 입력을 구조체로 정의하고 `#[laravel::form]`를 붙이면, 해당 구조체에 대해 `Deserialize`와 `Validate`가 파생됩니다. 각 필드의 규칙은 `#[validate(...)]` 속성에 지정합니다. 그런 다음 핸들러의 마지막 인자로 `Valid<T>`를 받습니다:

```rust
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::Post;

#[laravel::form]
#[validate(anyone)]
pub struct StorePost {
    #[validate(required, max_length = 255, unique(Post::title))]
    title: String,
    #[validate(required)]
    body: String,
}

pub async fn store(Valid(form): Valid<StorePost>) -> laravel::Result<Redirect> {
    let post = create!(Post { title: &form.title, body: &form.body }).await?;

    Ok(Redirect::route(show, post.id))
}
```

<!-- Your handler runs only when the input fits its type and passes its rules. Otherwise, Laravel sends the user back to the form with the errors, as [Validation responses](#validation-responses) describes. Rules run in the order you write them, and [Available rules](#rules) lists every rule. -->
핸들러는 입력이 해당 타입에 맞고 규칙을 통과한 경우에만 실행됩니다. 그렇지 않으면 [Validation responses](#validation-responses)에서 설명하는 대로 Laravel이 오류와 함께 사용자를 폼으로 돌려보냅니다. 규칙은 작성한 순서대로 실행되며, [Available rules](#rules)에는 모든 규칙이 나열되어 있습니다.

<!-- `#[validate(anyone)]` says that anyone who can reach the route may submit the form. Every type you validate from a request says who may submit it, so a handler that validates a type without `anyone`, `authenticated`, or an [`authorize` function](#authorizing-the-request) doesn't compile. The rule examples later on this page leave it out. -->
`#[validate(anyone)]`는 해당 라우트에 접근할 수 있는 누구나 폼을 제출할 수 있음을 나타냅니다. 요청에서 검증하는 모든 타입은 누가 제출할 수 있는지 명시하므로, `anyone`, `authenticated` 또는 [`authorize` function](#authorizing-the-request)가 없는 타입을 검증하는 핸들러는 컴파일되지 않습니다. 이 페이지 뒷부분의 규칙 예제에서는 이를 생략합니다.

<!-- A `String` field accepts only text, and a number field such as `u32` accepts only numbers that fit it, so you don't need rules for the type. Serde ignores submitted keys that the struct doesn't declare, unless you add `#[serde(deny_unknown_fields)]`. -->
`String` 필드는 텍스트만 허용하고, `u32` 같은 숫자 필드는 해당 타입에 맞는 숫자만 허용하므로 타입에 대한 규칙은 필요하지 않습니다. `#[serde(deny_unknown_fields)]`를 추가하지 않는 한, Serde는 제출된 키 중 구조체에 선언되지 않은 키를 무시합니다.

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- Declare a field the user may leave out as an `Option`. The global `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field accepts it. The field's other rules still check a value when there is one: -->
사용자가 생략할 수 있는 필드는 `Option`으로 선언하세요. 전역 `TrimStrings` 및 `ConvertEmptyStringsToNull` [middleware](middleware.md)은 유효성 검사가 실행되기 전에 빈 텍스트 입력을 `null`으로 변환하며, `Option` 필드는 이 값을 허용합니다. 값이 있으면 필드의 다른 규칙은 여전히 그 값을 검사합니다:

```rust
#[laravel::form]
pub struct StorePost {
    #[validate(required, max_length = 255)]
    title: String,
    #[validate(date)]
    publish_on: Option<laravel::time::civil::Date>,
}
```

<!-- Ordinary rules, such as `max_length` and `date`, skip a field that's missing, blank, or `null`. Add `required` when an empty value should fail. -->
`max_length` 및 `date` 같은 일반 규칙은 누락되었거나 비어 있거나 `null`인 필드를 건너뜁니다. 빈 값이 검사에 실패해야 한다면 `required`를 추가하세요.

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- An `Option` field can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field means "keep the current value", and `null` means "clear it". -->
`Option` 필드는 요청에서 생략한 필드와 빈 값으로 보낸 필드를 구분할 수 없습니다. HTML 폼은 모든 필드를 전송하므로 보통은 문제가 없습니다. JSON `PATCH` 요청이나 변경된 내용만 전송하는 Inertia 폼은 사용자가 건드리지 않은 필드를 생략합니다. 이 경우 필드 누락은 "현재 값 유지"를 의미하고, `null`은 "값 지우기"를 의미합니다.

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and validation skips all of its rules, `required` included. A field the request sends is `Sometimes::Present`, and its rules run as usual: -->
이러한 필드는 `Sometimes<T>`으로 선언하세요. 요청에서 생략한 필드는 `Sometimes::Missing`이며, 유효성 검사는 `required`를 포함한 해당 필드의 모든 규칙을 건너뜁니다. 요청에서 전송한 필드는 `Sometimes::Present`이며, 해당 필드의 규칙은 평소대로 실행됩니다:

```rust
use laravel::validation::Sometimes;

#[laravel::form]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length = 255)]
    pub name: Sometimes<String>,
    #[validate(max_length = 1000)]
    pub bio: Sometimes<Option<String>>,
}
```

<!--
| The request | `name` | `bio` |
| --- | --- | --- |
| Leaves out both fields | `Missing` | `Missing` |
| Sends `name` as `"Taylor"` | `Present("Taylor")` | `Missing` |
| Sends `bio` as `null` or blank | `Missing` | `Present(None)` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | `Missing` |
-->
| 요청 | `name` | `bio` |
| --- | --- | --- |
| 두 필드를 모두 생략함 | `Missing` | `Missing` |
| `name`을(를) `"Taylor"`(으)로 전송 | `Present("Taylor")` | `Missing` |
| `bio`을(를) `null` 또는 빈 값으로 전송 | `Missing` | `Present(None)` |
| `name`을(를) `null` 또는 빈 값으로 전송 | 실패: "name 필드는 필수입니다." | `Missing` |

<!-- So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does. -->
따라서 `Sometimes` 필드의 `required`는 "전송된 경우 비어 있지 않아야 함"을 의미합니다. 요청에서 전송하는 `Sometimes<String>` 필드는 `required`가 없어도 텍스트를 담고 있어야 합니다. 전송된 필드가 비어 있어도 되게 하려면 `bio`처럼 `Sometimes<Option<String>>`로 선언하세요.

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. To save the input to a model, add `fills = User` to `#[laravel::form]`, which skips every `Missing` field. [Updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) shows the handler. -->
핸들러에서는 필드에 대해 패턴 매칭을 하거나 헬퍼를 사용하세요. `present()`는 전송된 값을 `Option`으로 반환하고, `is_missing()`는 요청에서 필드를 생략했는지 알려주며, `is_null()`는 `Sometimes<Option<T>>` 필드가 비어 있는 상태로 전송되었는지 알려줍니다. 입력을 모델에 저장하려면 `#[laravel::form]`에 `fills = User`를 추가하세요. 그러면 모든 `Missing` 필드를 건너뜁니다. 핸들러는 [Updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends)에서 볼 수 있습니다.

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you want to stop checking a field after its first failure. Add `bail` to its rules. Here, if `title` is too long, the `unique` rule doesn't query the database: -->
필드의 검증이 처음 실패한 뒤에는 해당 필드의 검사를 중단하고 싶을 때가 있습니다. 해당 필드의 규칙에 `bail`를 추가하세요. 여기서는 `title`가 너무 길면 `unique` 규칙이 데이터베이스를 조회하지 않습니다:

```rust
#[validate(bail, required, max_length = 255, unique(Post::title))]
title: String,
```

<!-- `bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `required` fails, Laravel skips the rest of that field's rules even without `bail`. `prohibited` is the exception. -->
`bail`는 자신이 적용된 필드의 검증만 중단합니다. 다른 필드는 계속 검증하므로 사용자는 수정이 필요한 모든 필드를 여전히 확인할 수 있습니다. `required`와 같은 [presence rule](#presence-and-acceptance)가 실패하면 Laravel은 `bail`가 없어도 해당 필드의 나머지 규칙을 건너뜁니다. `prohibited`는 예외입니다.

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails, Laravel responds based on the kind of request: -->
유효성 검증에 실패하면 Laravel은 요청 종류에 따라 응답합니다.

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input).
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that expects JSON, or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web` 그룹 라우트의 브라우저 폼은 이전 페이지로 리다이렉트됩니다. 폼에서 [show them](#errors-and-old-input)으로 표시할 수 있도록 오류와 제출 입력을 세션에 저장합니다.
- [Inertia](inertia.md#validation-errors) 폼도 같은 리다이렉트를 받으며 페이지의 `errors` prop으로 오류가 전달됩니다.
- JSON을 기대하는 요청이나 `api` 그룹 라우트는 오류 JSON과 `422 Unprocessable Content`를 받습니다.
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

<!-- After a failed form redirects back, the next request has the errors and the user's input in the session. Templates read a field's first error with `error`, and its submitted value with `old`, which takes a default: -->
검증에 실패한 폼이 이전 페이지로 리디렉션된 후에는 다음 요청의 세션에 오류와 사용자의 입력이 들어 있습니다. 템플릿에서는 `error`로 필드의 첫 번째 오류를 읽고, 기본값을 인수로 받는 `old`로 제출된 값을 읽습니다:

```html
<!-- resources/views/posts/create.html -->

<label for="title">Title</label>
<input id="title" name="title" value="{{ old('title', '') }}">

{% if error('title') %}
    <p class="error">{{ error('title') }}</p>
{% endif %}
```

<!-- Views also receive every error as `errors`, so `errors.title` holds the title's messages. To list every message above the form, loop over the map: -->
뷰는 모든 오류를 `errors`로도 받으므로, `errors.title`에는 제목의 메시지가 담깁니다. 폼 위에 모든 메시지를 나열하려면 맵을 순회하세요:

```html
{% if errors %}
    <ul class="errors">
        {% for field, messages in errors|items %}
            {% for message in messages %}
                <li>{{ message }}</li>
            {% endfor %}
        {% endfor %}
    </ul>
{% endif %}
```

<!-- [Forms and CSRF](templates.md#forms-and-csrf) shows a complete form. Inertia pages receive each field's first message in the `errors` prop, where Inertia's form helpers read them. -->
[Forms and CSRF](templates.md#forms-and-csrf)에서 완전한 폼을 보여 줍니다. Inertia 페이지는 각 필드의 첫 번째 메시지를 `errors` prop으로 받으며, Inertia의 폼 헬퍼는 여기에서 메시지를 읽습니다.

<!-- In a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths, such as `author.name`, and returns `None` when the field wasn't submitted or isn't that type. -->
핸들러에서 [`request.old::<String>("title")`](requests.md#old-input)는 제출된 값을 지정한 타입으로 반환합니다. `author.name`처럼 점으로 구분된 경로를 허용하며, 필드가 제출되지 않았거나 해당 타입이 아니면 `None`를 반환합니다.

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-length) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
이전 입력에는 비밀번호나 업로드된 파일이 절대 포함되지 않으므로 사용자가 다시 입력해야 합니다. Laravel은 검증 대상 타입의 모든 [`Password`](hashing.md#password-length) 필드와 이름이 `password`, `password_confirmation` 또는 `current_password`인 모든 필드를 제외합니다. 다른 필드도 세션에서 제외하려면 [`dont_flash`](errors.md#keeping-input-out-of-old-input)에 나열하세요.

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, name each form on its input type to keep its errors apart: -->
로그인 폼과 회원가입 폼에 모두 `email` 필드가 있는 경우처럼 페이지에 같은 필드를 가진 폼이 두 개 있다면, 오류를 구분할 수 있도록 각 폼의 입력 타입에 폼 이름을 지정하세요:

```rust
use laravel::hash::Password;

#[laravel::form]
#[validate(anyone, form = "login")]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}
```

<!-- Templates read a named form's messages by passing its name to `error`, and `errors` holds only the default form's errors: -->
템플릿은 `error`에 폼 이름을 전달하여 이름이 지정된 폼의 메시지를 읽으며, `errors`에는 기본 폼의 오류만 담깁니다:

```html
{% if error("email", form="login") %}
    <p class="error">{{ error("email", form="login") }}</p>
{% endif %}
```

<!-- Every named form's errors are also in `form_errors`, as in `{% for message in form_errors.login.email %}`. Inertia pages receive a named form's errors under its name, as in `errors.login.email`. JSON responses don't name the form. -->
이름이 지정된 모든 폼의 오류는 `{% for message in form_errors.login.email %}`처럼 `form_errors`에도 들어 있습니다. Inertia 페이지는 `errors.login.email`처럼 폼 이름 아래에서 해당 폼의 오류를 받습니다. JSON 응답에는 폼 이름이 지정되지 않습니다.

<!-- When several forms on a page submit the same input type, such as a reply form under each comment, name each form with a hidden `_form` field instead, as in `<input type="hidden" name="_form" value="reply-7">`. When validation redirects back, the submitted name wins over the type's. -->
각 댓글 아래의 답글 폼처럼 페이지의 여러 폼이 같은 입력 타입을 제출한다면, 대신 `<input type="hidden" name="_form" value="reply-7">`처럼 숨겨진 `_form` 필드로 각 폼의 이름을 지정하세요. 검증 후 이전 페이지로 리디렉션할 때는 제출된 이름이 타입에 지정된 이름보다 우선합니다.

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Most forms need more than rules. An update form should check that the user may change the record, and a rule may depend on who's asking. Implement `ValidatesRequest` on the input type to put that logic next to the rules, rather than in every handler that takes the type. -->
대부분의 폼에는 규칙 외에도 필요한 것이 있습니다. 수정 폼은 사용자가 레코드를 변경할 수 있는지 확인해야 하며, 규칙은 요청하는 사람에 따라 달라질 수 있습니다. 해당 타입을 받는 모든 핸들러에 이 로직을 넣는 대신, 입력 타입에 `ValidatesRequest`를 구현하여 규칙 옆에 두세요.

<!-- `ValidatesRequest` has two functions. `authorize` decides who may submit the type, and `rules` adds rules that depend on the request. `Valid<T>` runs both before your handler. Say each `User` has an `is_admin` flag and an `is_premium` plan. Only admins may rename their team, and premium teams get longer names: -->
`ValidatesRequest`에는 두 가지 함수가 있습니다. `authorize`는 누가 해당 타입을 제출할 수 있는지 결정하고, `rules`는 요청에 따라 달라지는 규칙을 추가합니다. `Valid<T>`는 핸들러 실행 전에 두 함수를 모두 실행합니다. 각 `User`에 `is_admin` 플래그와 `is_premium` 요금제가 있다고 가정해 보겠습니다. 관리자만 자신의 팀 이름을 변경할 수 있으며, 프리미엄 팀은 더 긴 이름을 사용할 수 있습니다:

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, Valid, ValidatesRequest};

#[laravel::form]
pub struct UpdateTeam {
    #[validate(required, max_length = 255)]
    name: String,
}

impl ValidatesRequest for UpdateTeam {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        let user: Option<User> = request.user().await?;

        Ok(user.is_some_and(|user| user.is_admin))
    }

    async fn rules(request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let user: Option<User> = request.user().await?;
        let limit = if user.is_some_and(|user| user.is_premium) { 255 } else { 50 };

        Ok(rules.field("name", [Rule::max_length(limit)]))
    }
}

pub async fn update(Valid(team): Valid<UpdateTeam>) -> laravel::Result<Redirect> {
    // Only admins get here, with a name that fits their plan...

    Ok(Redirect::back())
}
```

<!-- `authorize` is required, and `rules` is optional. Without `rules`, Laravel validates with the declared rules. A nested type or list item uses its declared rules, so only the type the handler validates needs `ValidatesRequest`. -->
`authorize`는 필수이고, `rules`는 선택 사항입니다. `rules`가 없으면 Laravel은 선언된 규칙으로 유효성을 검사합니다. 중첩 타입이나 목록 항목은 자신에게 선언된 규칙을 사용하므로, 핸들러가 유효성을 검사하는 타입에만 `ValidatesRequest`가 필요합니다.

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- `authorize` runs before validation. If it returns `false`, the request fails with a `403` and the message "This action is unauthorized.", and Laravel doesn't validate the input. `authorize` may load the user, read the route, or resolve services, and `?` works inside it. -->
`authorize`는 유효성 검사 전에 실행됩니다. `false`를 반환하면 요청은 `403` 및 "This action is unauthorized."라는 메시지와 함께 실패하며, Laravel은 입력의 유효성을 검사하지 않습니다. `authorize`는 사용자를 불러오거나, 라우트를 읽거나, 서비스를 리졸브할 수 있으며, 그 안에서 `?`도 사용할 수 있습니다.

<!-- To tell the user why you rejected the request, abort with your own message instead of returning `false`: -->
요청을 거부한 이유를 사용자에게 알리려면 `false`를 반환하는 대신 직접 작성한 메시지와 함께 요청을 중단하세요:

```rust
async fn authorize(request: &Request) -> laravel::Result<bool> {
    let user: Option<User> = request.user().await?;

    if !user.is_some_and(|user| user.is_admin) {
        laravel::abort!(403, "Only team admins can rename a team.");
    }

    Ok(true)
}
```

<!-- You may skip writing `authorize` for the two most common answers: -->
가장 흔한 두 가지 경우에는 `authorize` 작성을 생략할 수 있습니다:

<!--
- `#[validate(anyone)]` lets anyone submit the form, such as a contact form or a login form.
- `#[validate(authenticated)]` lets any logged-in user submit it, such as a change-password form. A guest gets the same response as from the [`Authenticate`](authentication.md#protecting-routes) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]`는 문의 폼이나 로그인 폼처럼 누구나 폼을 제출할 수 있게 합니다.
- `#[validate(authenticated)]`는 비밀번호 변경 폼처럼 로그인한 사용자라면 누구나 폼을 제출할 수 있게 합니다. 비로그인 사용자는 [`Authenticate`](authentication.md#protecting-routes) 미들웨어에서와 동일한 응답을 받습니다. 로그인 페이지로 리디렉션되거나, JSON을 기대하는 요청에는 `401`가 반환됩니다.

```rust
#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length = 255)]
    name: String,
}
```

<!-- A type that also needs a `rules` function implements `ValidatesRequest` itself, with an `authorize` that returns `Ok(true)` or checks the user. -->
`rules` 함수도 필요한 타입은 `ValidatesRequest`를 직접 구현하며, `authorize`에서 `Ok(true)`를 반환하거나 사용자를 확인합니다.

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, name the policy method instead of writing `authorize`. For each record the method takes, pass `route("...")` with the route parameter that names the record: -->
[policy](authorization.md)이 폼을 제출할 수 있는 사용자를 결정한다면, `authorize`을 작성하는 대신 정책 메서드를 지정하세요. 메서드가 받는 각 레코드에 대해, 해당 레코드를 식별하는 라우트 매개변수와 함께 `route("...")`를 전달하세요:

```rust
use crate::policies::PostPolicy;

#[laravel::form]
#[validate(authorize(PostPolicy::update, route("post")))]
pub struct UpdatePost {
    #[validate(required, max_length = 255)]
    title: String,
}
```

<!-- On a route such as `PUT /posts/{post}`, Laravel finds the post and checks `PostPolicy::update` for the current user. A denial gets the policy's response, such as a `403` with its message. The handler may take `post: Post` for the same post without another query. For a method without a record, leave out the arguments, as in `authorize(PostPolicy::create)`. [Authorizing a form](authorization.md#authorizing-a-form) has more. -->
`PUT /posts/{post}`과 같은 라우트에서 Laravel은 게시물을 찾고 현재 사용자에 대해 `PostPolicy::update`을 확인합니다. 거부되면 메시지를 포함한 `403` 등의 정책 응답이 반환됩니다. 핸들러는 추가 쿼리 없이 동일한 게시물에 대한 `post: Post`를 받을 수 있습니다. 레코드를 받지 않는 메서드의 경우 `authorize(PostPolicy::create)`처럼 인수를 생략하세요. 자세한 내용은 [Authorizing a form](authorization.md#authorizing-a-form)에서 확인할 수 있습니다.

<!-- A type with `#[validate(authorize(..))]` can't have a `rules` function. When it needs one, implement `ValidatesRequest` yourself and call `request.authorize(..)` in `authorize`. -->
`#[validate(authorize(..))]`이 있는 타입에는 `rules` 함수가 있을 수 없습니다. 이 함수가 필요하다면 `ValidatesRequest`를 직접 구현하고 `authorize`에서 `request.authorize(..)`을 호출하세요.

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- `rules` receives the request and the type's declared rules, and returns the rules to validate with. `field` adds to a field's declared rules, so in `UpdateTeam`, `required` and `max_length = 255` run before the plan's limit. Build on the `rules` argument rather than on `Rules::new()`, which would drop the declared rules. -->
`rules`는 요청과 타입에 선언된 규칙을 받아 유효성 검사에 사용할 규칙을 반환합니다. `field`는 필드에 선언된 규칙에 규칙을 추가하므로, `UpdateTeam`에서는 플랜의 제한을 검사하기 전에 `required` 및 `max_length = 255`가 실행됩니다. 선언된 규칙을 제거하게 되는 `Rules::new()` 대신 `rules` 인수를 기반으로 규칙을 구성하세요.

<!-- To read a route parameter in `rules`, use [`route_as`](requests.md#request-path-host-and-method). A parameter that doesn't parse, such as `/teams/omega` for an `i64`, returns a `404`: -->
`rules`에서 라우트 매개변수를 읽으려면 [`route_as`](requests.md#request-path-host-and-method)를 사용하세요. `i64` 타입에 대한 `/teams/omega`처럼 파싱할 수 없는 매개변수는 `404`를 반환합니다:

```rust
async fn rules(request: &Request, rules: Rules) -> laravel::Result<Rules> {
    let team: i64 = request.route_as("team")?;

    Ok(rules.field("name", [Rule::unique(Team::name).ignore(team)]))
}
```

<!-- For this common case, the attribute `unique(Team::name, ignore = route("team"))` is shorter, as [Ignoring a row](#ignoring-a-row) shows. -->
이러한 일반적인 경우에는 [Ignoring a row](#ignoring-a-row)에서 볼 수 있듯이 `unique(Team::name, ignore = route("team"))` 속성을 사용하는 것이 더 간결합니다.

<a name="reading-the-request-with-the-input"></a>
<!-- ### Reading the request with the input -->
### Reading the request with the input

<!-- `Valid<T>` and `Request` both read the request body, so a handler can't take both. When a handler needs the request too, take `ValidRequest<T>` as the last argument instead. It validates `T` the same way. You may read the input's fields through it, and `request()` returns the request: -->
`Valid<T>`와 `Request`는 모두 요청 본문을 읽으므로 핸들러가 둘 다 받을 수는 없습니다. 핸들러에 요청도 필요하다면 대신 마지막 인수로 `ValidRequest<T>`를 받으세요. 이는 동일한 방식으로 `T`의 유효성을 검사합니다. 이를 통해 입력의 필드를 읽을 수 있으며, `request()`는 요청을 반환합니다:

```rust
use laravel::auth::Auth;
use laravel::prelude::*;
use laravel::validation::ValidRequest;

pub async fn login(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let ip = login.request().ip();

    // Count the attempt for this email address and IP address...

    auth.attempt(&login.email, &login.password).await?;

    Ok(Redirect::route(dashboard::show, ()))
}
```

<!-- [Rate limiting](rate-limiting.md#counting-only-some-attempts) uses this to limit failed logins by email address and IP address. -->
[Rate limiting](rate-limiting.md#counting-only-some-attempts)는 이를 사용하여 이메일 주소와 IP 주소별로 로그인 실패를 제한합니다.

<!-- To take ownership of the input's fields, split it with `into_parts()`, which returns the input and the request: -->
입력 필드의 소유권을 가져오려면 `into_parts()`로 분리하세요. 입력과 요청을 반환합니다:

```rust
let (form, request) = login.into_parts();
```

<a name="validating-in-a-handler"></a>
<!-- ## Validating in a handler -->
## Validating in a handler

<!-- `Valid<T>` covers most handlers. To decide what happens when validation fails, take the `Request` and call `request.validate::<T>()` instead. With `?`, you get the same responses as `Valid<T>`: -->
`Valid<T>`는 대부분의 핸들러에 적합합니다. 유효성 검사에 실패했을 때의 동작을 결정하려면 대신 `Request`를 받아 `request.validate::<T>()`를 호출하세요. `?`를 사용하면 `Valid<T>`와 동일한 응답을 얻습니다:

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let form: StorePost = request.validate().await?;

    // Store the post...

    Ok(Redirect::back())
}
```

<!-- To render your own response, match on the `ValidationError`. This handler returns the form's template fragment with the errors and a `422`, for a page that swaps the form in place: -->
직접 응답을 렌더링하려면 `ValidationError`에 대해 패턴 매칭을 하세요. 이 핸들러는 페이지에서 폼을 제자리에서 교체할 수 있도록, 오류 및 `422`와 함께 폼의 템플릿 프래그먼트를 반환합니다:

```rust
use laravel::prelude::*;
use laravel::validation::ValidationError;

pub async fn store(request: Request) -> laravel::Result<Response> {
    let form = match request.validate::<StorePost>().await {
        Ok(form) => form,
        Err(ValidationError::Invalid(errors)) => {
            return Ok(view("posts.create", data! { title => request.string("title") })
                .with_errors(errors)
                .fragment("form")
                .into_response()
                .with_status(StatusCode::UNPROCESSABLE_ENTITY));
        }
        Err(ValidationError::Failed(error)) => return Err(error),
    };

    // Store the post...

    Ok(Redirect::route(index, ()).into_response())
}
```

<!-- `ValidationError::Invalid` holds the field errors. `ValidationError::Failed` holds an error that stopped validation, such as a database outage in a [`unique` rule](#database-records). Return it with `?` so that your exception handler reports it. -->
`ValidationError::Invalid`에는 필드 오류가 담깁니다. `ValidationError::Failed`에는 [`unique` rule](#database-records)에서 발생한 데이터베이스 장애처럼 유효성 검사를 중단시킨 오류가 담깁니다. 예외 핸들러가 이 오류를 보고할 수 있도록 `?`로 반환하세요.

<a name="adding-rules-in-the-handler"></a>
<!-- ### Adding rules in the handler -->
### Adding rules in the handler

<!-- Sometimes a rule needs a value that only the handler has, such as the ID of a record the handler loaded. `request.validate_with` runs the type's rules plus the rules you add in its closure. `Valid<T>` validates before your handler runs, so it can't use the handler's values: -->
때로는 핸들러가 불러온 레코드의 ID처럼 핸들러만 가진 값이 규칙에 필요합니다. `request.validate_with`는 타입의 규칙에 더해 클로저에서 추가한 규칙도 실행합니다. `Valid<T>`는 핸들러가 실행되기 전에 유효성을 검사하므로 핸들러의 값을 사용할 수 없습니다:

```rust
use laravel::prelude::*;
use laravel::validation::Rule;

use crate::models::Team;

#[laravel::form]
#[validate(anyone)]
pub struct RenameTeam {
    #[validate(required, max_length = 255)]
    name: String,
}

pub async fn rename(Params(team): Params<i64>, request: Request) -> laravel::Result<Redirect> {
    let form: RenameTeam = request
        .validate_with(|rules| rules.field("name", [Rule::unique(Team::name).ignore(team)]))
        .await?;

    // Rename the team...

    Ok(Redirect::back())
}
```

<!-- The closure receives the type's rules and returns them. `field` adds to the field's rules, so `required` and `max_length` run first. `validate_with` runs `authorize` and responds to failures as `validate` does. -->
클로저는 타입의 규칙을 받아 반환합니다. `field`는 필드의 규칙에 규칙을 추가하므로 `required`와 `max_length`가 먼저 실행됩니다. `validate_with`는 `authorize`를 실행하고 `validate`와 같은 방식으로 실패에 응답합니다.

<!-- `Rule::unique` returns a builder, so its rule has a different type from the others. To list it with other rules, use a tuple instead of an array: -->
`Rule::unique`는 빌더를 반환하므로 해당 규칙은 다른 규칙과 타입이 다릅니다. 다른 규칙과 함께 나열하려면 배열 대신 튜플을 사용하세요:

```rust
rules.field("name", (Rule::max_length(100), Rule::unique(Team::name).ignore(team)))
```

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Some checks need more than the rules can express, such as comparing a date with today. To reject the input from your handler, return errors with `invalid!`. The user gets the same response as a failed validation: a redirect back with the errors and old input, or a `422` for a JSON client: -->
날짜를 오늘과 비교하는 것처럼, 일부 검사는 규칙으로 표현할 수 있는 범위를 넘어섭니다. 핸들러에서 입력을 거부하려면 `invalid!`로 오류를 반환하세요. 사용자는 유효성 검사 실패 시와 동일한 응답을 받습니다. 오류와 이전 입력을 포함하여 이전 페이지로 리디렉션되거나, JSON 클라이언트의 경우 `422`를 받습니다:

```rust
use laravel::prelude::*;
use laravel::time::{self, civil::Date};
use laravel::validation::{Valid, invalid};

#[laravel::form]
#[validate(authenticated)]
pub struct StoreBooking {
    #[validate(required, date, label = "arrival date")]
    starts_on: Date,
}

pub async fn store(Valid(form): Valid<StoreBooking>) -> laravel::Result<Redirect> {
    if form.starts_on < time::today() {
        invalid!(starts_on => "The arrival date can't be in the past.");
    }

    // Store the booking...

    Ok(Redirect::route(bookings::index, ()))
}
```

<!-- `invalid!` returns from the handler, as `return Err(..)` does. Quote a nested field's path, and give a field several messages with a list: -->
`invalid!`는 `return Err(..)`처럼 핸들러에서 반환합니다. 중첩된 필드의 경로는 따옴표로 감싸고, 한 필드에 여러 메시지를 지정하려면 목록을 사용하세요:

```rust
invalid!(
    password => ["The password is too common.", "The password appeared in a data breach."],
    "items.0.quantity" => "Only 3 are left in stock.",
);
```

<!-- To collect errors before you decide, build an `InvalidInput` with `add` and return it when it isn't empty. To send the user somewhere other than back, flash the errors and input yourself, in a handler that takes the `Request`: -->
결정하기 전에 오류를 모으려면 `add`로 `InvalidInput`를 만들고, 비어 있지 않을 때 반환하세요. 사용자를 이전 페이지가 아닌 다른 곳으로 보내려면 `Request`를 받는 핸들러에서 오류와 입력을 직접 플래시 세션에 저장하세요:

```rust
use laravel::validation::InvalidInput;

let mut errors = InvalidInput::new();
errors.add("coupon", "This coupon has expired.");

return Ok(Redirect::to("/cart").with_errors(errors).with_input(request.all()));
```

<!-- For a page with [several forms](#pages-with-several-forms), name the form with `errors.for_form("login")`. -->
[several forms](#pages-with-several-forms)가 있는 페이지에서는 `errors.for_form("login")`로 폼의 이름을 지정하세요.

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
목록 페이지는 흔히 `/issues?priority=high&assignee=7`처럼 쿼리 문자열에서 필터를 읽습니다. 사용자가 이러한 URL을 북마크에 저장하고 공유하므로, 더 이상 유효하지 않은 값이 필터로 전달될 수 있습니다. 북마크를 연 사용자에게는 오류를 표시할 폼이 있는 이전 페이지가 없으므로, 이전 페이지로 리디렉션해도 도움이 되지 않습니다. 잘못된 필터를 제외하고 목록을 표시하는 편이 낫습니다.

<!-- To do that, add `lenient` to the struct's `#[validate(..)]` attribute. A lenient input leaves out each field that fails its rules or doesn't decode, such as an unknown enum value or `assignee=abc` for an `i64`, and the handler receives the rest: -->
이렇게 하려면 구조체의 `#[validate(..)]` 속성에 `lenient`를 추가하세요. 관대한 입력은 알 수 없는 열거형 값이나 `i64`에 대한 `assignee=abc`처럼 규칙을 통과하지 못하거나 디코딩되지 않는 필드를 각각 제외하고, 핸들러는 나머지를 받습니다:

```rust
use laravel::inertia::{self, Response, props};
use laravel::validation::Valid;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    High,
}

#[laravel::form]
#[derive(Serialize)]
#[validate(anyone, lenient)]
pub struct IssueFilters {
    priority: Option<Priority>,
    assignee: Option<i64>,
    #[validate(max_length = 100)]
    q: Option<String>,
    #[serde(default)]
    labels: Vec<i64>,
}

pub async fn index(Valid(filters): Valid<IssueFilters>) -> laravel::Result<Response> {
    // Query the issues that match the filters...

    inertia::render("Issues/Index", props! { filters })
}
```

<!-- `/issues?priority=bogus&assignee=7` reaches the handler with `priority` as `None` and `assignee` as `Some(7)`. Every field of a lenient input must be an `Option` or a `Sometimes`, or have `#[serde(default)]`, so it has a value when it's left out. A `Sometimes` field that fails is `Missing`. Authorization still runs, so `authenticated` and `authorize(..)` reject a request as usual. -->
`/issues?priority=bogus&assignee=7`는 `priority`이 `None`이고 `assignee`이 `Some(7)`인 상태로 핸들러에 전달됩니다. 관대한 입력의 모든 필드는 제외되었을 때도 값을 가질 수 있도록 `Option` 또는 `Sometimes`이거나, `#[serde(default)]`가 있어야 합니다. 검증에 실패한 `Sometimes` 필드는 `Missing`가 됩니다. 권한 검사는 여전히 실행되므로 `authenticated`와 `authorize(..)`는 평소처럼 요청을 거부합니다.

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- Each rule has a `#[validate(...)]` attribute and a `Rule` constructor with the same name, so `max_length = 100` is `Rule::max_length(100)`. An attribute's list of values is an array in the constructor, as in `one_of("draft", "published")` and `Rule::one_of(["draft", "published"])`. The tables below list the attributes, and `Rule`'s Rustdoc lists the few constructors whose names or arguments differ. -->
각 규칙에는 `#[validate(...)]` 속성과 같은 이름의 `Rule` 생성자가 있으므로, `max_length = 100`는 `Rule::max_length(100)`에 해당합니다. 속성의 값 목록은 `one_of("draft", "published")`와 `Rule::one_of(["draft", "published"])`에서처럼 생성자에서는 배열이 됩니다. 아래 표에는 속성이 나열되어 있으며, `Rule`의 Rustdoc에는 이름이나 인수가 다른 몇몇 생성자가 나열되어 있습니다.

<!-- Unless a rule says otherwise, it skips a field that's missing, blank, or `null`. -->
규칙에 별도의 명시가 없으면, 누락되었거나 비어 있거나 `null`인 필드는 건너뜁니다.

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `string` | Text. `String` fields have this rule already |
| `min_length = 3` | Text of at least 3 characters |
| `max_length = 255` | Text of at most 255 characters |
| `one_of("draft", "published")` | One of the choices |
| `not_one_of("admin", "root")` | None of the choices |
| `confirmed` | The same as the `<name>_confirmation` field, such as `password_confirmation` |
| `same("email")` | The same as another field |
| `different("username")` | Different from another field |
| `alpha` | Letters only |
| `alpha_num` | Letters and numbers |
| `alpha_dash` | Letters, numbers, dashes, and underscores |
| `ascii` | ASCII characters only |
| `lowercase` | Already lowercase |
| `uppercase` | Already uppercase |
| `starts_with("+1", "+44")` | Starts with one of the prefixes |
| `ends_with(".jpg", ".png")` | Ends with one of the suffixes |
| `doesnt_start_with("_")` | Starts with none of the prefixes |
| `doesnt_end_with(".exe")` | Ends with none of the suffixes |
| `digits = 4` | Exactly 4 digits |
| `digits_between(4, 6)` | Between 4 and 6 digits |
| `min_digits = 4` | At least 4 digits |
| `max_digits = 6` | At most 6 digits |
-->
| 속성 | 값이 다음 조건을 만족하면 통과 |
| --- | --- |
| `string` | 텍스트인 경우. `String` 필드에는 이 규칙이 이미 적용되어 있음 |
| `min_length = 3` | 3자 이상의 텍스트 |
| `max_length = 255` | 최대 255자의 텍스트 |
| `one_of("draft", "published")` | 선택지 중 하나 |
| `not_one_of("admin", "root")` | 선택지 중 어느 것에도 해당하지 않음 |
| `confirmed` | `<name>_confirmation` 필드와 같을 때(예: `password_confirmation`) |
| `same("email")` | 다른 필드와 동일한 경우 |
| `different("username")` | 다른 필드와 다름 |
| `alpha` | 문자로만 구성된 경우 |
| `alpha_num` | 문자와 숫자 |
| `alpha_dash` | 문자, 숫자, 대시, 밑줄 |
| `ascii` | ASCII 문자로만 구성됨 |
| `lowercase` | 이미 소문자인 경우 |
| `uppercase` | 이미 대문자인 경우 |
| `starts_with("+1", "+44")` | 접두사 중 하나로 시작하는 경우 |
| `ends_with(".jpg", ".png")` | 접미사 중 하나로 끝나는 경우 |
| `doesnt_start_with("_")` | 지정된 접두사 중 어느 것으로도 시작하지 않음 |
| `doesnt_end_with(".exe")` | 지정된 접미사 중 어느 것으로도 끝나지 않음 |
| `digits = 4` | 정확히 4자리 숫자 |
| `digits_between(4, 6)` | 4~6자리 숫자 |
| `min_digits = 4` | 최소 4자리의 숫자 |
| `max_digits = 6` | 최대 6자리 숫자 |

<!-- Lengths count characters, not bytes, and limits are inclusive. `alpha`, `alpha_num`, and `alpha_dash` accept letters from any language, so add `ascii` when a username should use only ASCII. To check each item of a list against choices, use `each(one_of(...))`, as [Validating lists](#validating-lists) shows. -->
길이는 바이트가 아닌 문자 수로 계산하며, 경곗값을 포함합니다. `alpha`, `alpha_num`, `alpha_dash`는 모든 언어의 문자를 허용하므로, 사용자 이름에 ASCII만 사용해야 하는 경우 `ascii`를 추가하세요. 목록의 각 항목이 선택지에 해당하는지 검사하려면 [Validating lists](#validating-lists)에서 보여 주는 것처럼 `each(one_of(...))`를 사용하세요.

<!-- Declare `confirmed` on the original field. You don't need to declare the confirmation field on your struct, unless the handler reads it. -->
원래 필드에 `confirmed`를 선언하세요. 핸들러가 확인 필드를 읽지 않는 한, 구조체에 확인 필드를 선언할 필요는 없습니다.

<a name="numeric-bounds"></a>
<!-- ### Numbers -->
### Numbers

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `min_value = 1` | At least 1 |
| `max_value = 100` | At most 100 |
| `between(0.0, 5.0)` | From 0 to 5, inclusive |
| `gt("minimum")` | Greater than another field |
| `gte("minimum")` | Greater than or equal to another field |
| `lt("price")` | Less than another field |
| `lte("price")` | Less than or equal to another field |
| `decimal(2)` | A number with exactly 2 decimal places |
| `decimal(2, 4)` | A number with 2 to 4 decimal places |
| `multiple_of = 12` | A multiple of 12 |
-->
| 속성 | 값이 다음 조건을 만족하면 통과 |
| --- | --- |
| `min_value = 1` | 1 이상 |
| `max_value = 100` | 100 이하 |
| `between(0.0, 5.0)` | 0 이상 5 이하 |
| `gt("minimum")` | 다른 필드의 값보다 큼 |
| `gte("minimum")` | 다른 필드보다 크거나 같음 |
| `lt("price")` | 다른 필드보다 작을 때 |
| `lte("price")` | 다른 필드보다 작거나 같음 |
| `decimal(2)` | 소수 자릿수가 정확히 2인 숫자 |
| `decimal(2, 4)` | 소수 자릿수가 2에서 4 사이인 숫자 |
| `multiple_of = 12` | 12의 배수 |

<!-- These rules compare numbers, not text lengths, and they accept numeric text such as `"12.50"`: -->
이 규칙은 텍스트 길이가 아닌 숫자를 비교하며, `"12.50"` 같은 숫자 텍스트도 허용합니다:

```rust
#[laravel::form]
pub struct StoreOrder {
    #[validate(required, min_value = 1, max_value = 100)]
    quantity: u32,
    #[validate(between(0.0, 5.0))]
    rating: Option<f64>,
}
```

<a name="comparing-numeric-fields"></a>
<!-- `gt`, `gte`, `lt`, and `lte` always name another field, never a literal number. Use `min_value`, `max_value`, or `between` for a fixed limit. A comparison fails when the other field is missing, so add `required` to that field if clients must send it: -->
`gt`, `gte`, `lt`, `lte`는 항상 다른 필드의 이름을 지정하며, 숫자 리터럴을 지정하지는 않습니다. 고정된 제한값에는 `min_value`, `max_value` 또는 `between`를 사용하세요. 다른 필드가 없으면 비교가 실패하므로, 클라이언트가 해당 필드를 반드시 보내야 한다면 그 필드에 `required`를 추가하세요:

```rust
#[laravel::form]
pub struct PriceRange {
    #[validate(required, min_value = 0, label = "minimum price")]
    minimum: u64,
    #[validate(required, gte("minimum"), label = "maximum price")]
    maximum: u64,
}
```

<a name="decimal-places-and-multiples"></a>
<!-- #### Decimal places and multiples -->
#### Decimal places and multiples

<!-- `decimal` counts the decimal places the user wrote. With `decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. Add `min_value = 0` if a price can't be negative: -->
`decimal`는 사용자가 입력한 소수 자릿수를 셉니다. `decimal(2)`를 사용하면 `"12.50"`는 통과하지만, `"12"`, `"12.5"`, `"12.500"`는 실패합니다. 가격이 음수일 수 없다면 `min_value = 0`를 추가하세요:

```rust
use laravel::numeric::Decimal;

#[laravel::form]
pub struct StoreProduct {
    #[validate(required, decimal(2), min_value = 0)]
    price: Decimal,
    #[validate(required, multiple_of = 12)]
    quantity: u32,
}
```

<!-- For money and other exact amounts, use `laravel::numeric::Decimal` rather than `f64`. `Valid<T>` decodes form text and JSON numbers into a `Decimal` without rounding them, and [databases](database.md#dates-timestamps-and-decimals) store it exactly. An `f64` field receives an approximate value. -->
금액이나 그 밖의 정확한 수량에는 `f64` 대신 `laravel::numeric::Decimal`를 사용하세요. `Valid<T>`는 폼 텍스트와 JSON 숫자를 반올림 없이 `Decimal`로 디코딩하며, [databases](database.md#dates-timestamps-and-decimals)는 이를 정확하게 저장합니다. `f64` 필드는 근삿값을 받습니다.

<a name="calendar-dates"></a>
<!-- ### Dates and times -->
### Dates and times

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `date` | A real calendar date, such as `2024-02-29` |
| `datetime` | A timestamp with a UTC offset, such as `2024-02-29T09:30:00Z` |
| `date_format("%d/%m/%Y")` | Text in one of the formats |
| `timezone` | A time zone name, such as `America/Chicago` |
| `after("starts_on")` | After another field's date or time |
| `after_or_equal("starts_on")` | On or after another field's date or time |
| `before("ends_on")` | Before another field's date or time |
| `before_or_equal("ends_on")` | On or before another field's date or time |
| `date_equals("starts_on")` | The same as another field's date or time |
-->
| 속성 | 값이 다음 조건을 충족하면 통과 |
| --- | --- |
| `date` | `2024-02-29`과 같은 실제 달력 날짜 |
| `datetime` | `2024-02-29T09:30:00Z`과 같이 UTC 오프셋이 포함된 타임스탬프 |
| `date_format("%d/%m/%Y")` | 형식 중 하나를 따르는 텍스트 |
| `timezone` | `America/Chicago` 같은 시간대 이름인 경우 |
| `after("starts_on")` | 다른 필드의 날짜 또는 시간보다 이후인 경우 |
| `after_or_equal("starts_on")` | 다른 필드의 날짜 또는 시간과 같거나 그 이후인 경우 |
| `before("ends_on")` | 다른 필드의 날짜 또는 시간보다 이전인 경우 |
| `before_or_equal("ends_on")` | 다른 필드의 날짜 또는 시간과 같거나 그 이전인 경우 |
| `date_equals("starts_on")` | 다른 필드의 날짜 또는 시간과 같음 |

<!-- An HTML `<input type="date">` submits a date such as `2024-02-29`, which `date` checks. Declare the field as a [`laravel::time::civil::Date`](time.md) to receive a typed date: -->
HTML `<input type="date">`은 `2024-02-29`과 같은 날짜를 제출하며, `date`가 이를 검사합니다. 타입이 지정된 날짜를 받으려면 필드를 [`laravel::time::civil::Date`](time.md)로 선언하세요:

```rust
use laravel::time::civil::Date;

#[laravel::form]
pub struct StoreBooking {
    #[validate(required, date, label = "arrival date")]
    starts_on: Date,
    #[validate(required, date, after_or_equal("starts_on"), label = "departure date")]
    ends_on: Date,
}
```

<!-- The comparison rules always name another field, never a literal date such as `"tomorrow"`. To check a date against today, compare it in your handler, and return an error with [`invalid!`](#adding-errors-after-validation). -->
비교 규칙은 항상 다른 필드를 지정하며, `"tomorrow"`과 같은 날짜 리터럴은 지정하지 않습니다. 날짜를 오늘과 비교하려면 핸들러에서 비교하고 [`invalid!`](#adding-errors-after-validation)로 오류를 반환하세요.

<!-- `timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. To get the time zone itself, declare the field as a `String` and pass it to `laravel::time::tz::TimeZone::get(&form.timezone)`. -->
`timezone`은 `America/Chicago`이나 `UTC`와 같은 IANA 시간대 데이터베이스의 이름을 허용합니다. 시간대 자체를 가져오려면 필드를 `String`으로 선언하고 `laravel::time::tz::TimeZone::get(&form.timezone)`에 전달하세요.

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. Declare the field as a [`laravel::time::Timestamp`](time.md) to receive the instant. Comparison rules compare timestamps as instants, whatever their offsets: -->
`datetime`에는 `2024-02-29T09:30:00Z` 또는 `2024-02-29T09:30:00-05:00`과 같이 초와 UTC 오프셋을 포함하는 RFC 3339 타임스탬프가 필요합니다. 시점을 받으려면 필드를 [`laravel::time::Timestamp`](time.md)로 선언하세요. 비교 규칙은 오프셋에 관계없이 타임스탬프를 시점으로 비교합니다:

```rust
use laravel::time::Timestamp;

#[laravel::form]
pub struct StoreAppointment {
    #[validate(required, datetime, label = "start time")]
    starts_at: Timestamp,
    #[validate(bail, required, datetime, after("starts_at"), label = "end time")]
    ends_at: Timestamp,
}
```

<!--
> [!NOTE]
> An HTML `<input type="datetime-local">` submits a time without an offset, so it can't pass `datetime`. Validate it with `date_format("%Y-%m-%dT%H:%M")`, and choose the time zone in your handler.
-->
> [!NOTE]
> HTML `<input type="datetime-local">`은 오프셋 없이 시간을 전송하므로 `datetime`을 통과할 수 없습니다. `date_format("%Y-%m-%dT%H:%M")`으로 유효성을 검사하고 핸들러에서 시간대를 선택하세요.

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- `date_format` checks text against one or more [strftime formats](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html), such as `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date_format`은 `%d/%m/%Y`와 같은 하나 이상의 [strftime formats](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html)에 맞춰 텍스트를 검사합니다. 텍스트는 해당 형식과 정확히 일치하는 실제 날짜여야 하므로, `%d/%m/%Y`은 `29/02/2023`와 `1/02/2024`를 모두 거부합니다.

<!-- `date_format` doesn't change how the field decodes, so declare it as a `String` and parse it after validation: -->
`date_format`은 필드의 디코딩 방식을 변경하지 않으므로, 필드를 `String`으로 선언하고 유효성 검사 후에 파싱하세요:

```rust
use laravel::time::civil::Date;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, date_format("%d/%m/%Y"))]
    birthday: String,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    let birthday = Date::strptime("%d/%m/%Y", &form.birthday)?;

    // Store the birthday...

    Ok(Redirect::back())
}
```

<!-- Use `date_format` instead of `date` or `datetime`, not alongside them. The date comparison rules expect `date` or `datetime` values, so they don't work with other formats. -->
`date`이나 `datetime` 대신 `date_format`을 사용하고, 함께 사용하지 마세요. 날짜 비교 규칙은 `date` 또는 `datetime` 값을 기대하므로 다른 형식에서는 작동하지 않습니다.

<a name="formats"></a>
<!-- ### Formats -->
### Formats

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `email` | An email address |
| `url` | An `http` or `https` URL |
| `url("https", "wss")` | A URL with one of the schemes |
| `uuid` | A UUID in its hyphenated form |
| `uuid = 7` | A UUID of version 7 |
| `ulid` | A ULID |
| `ip` | An IPv4 or IPv6 address |
| `ipv4` | An IPv4 address |
| `ipv6` | An IPv6 address |
| `mac_address` | A MAC address |
| `hex_color` | A color such as `#1e90ff` |
| `json` | JSON text |
| `base64` | Padded Base64 text |
| `regex = r"\A[A-Z]{3}\z"` | Text that matches the pattern |
| `not_regex = r"(?i)admin"` | Text that doesn't match the pattern |
-->
| 속성 | 값이 다음 조건을 만족하면 통과 |
| --- | --- |
| `email` | 이메일 주소 |
| `url` | `http` 또는 `https` URL |
| `url("https", "wss")` | 지정된 스킴 중 하나를 사용하는 URL |
| `uuid` | 하이픈으로 구분된 형식의 UUID |
| `uuid = 7` | 버전 7의 UUID |
| `ulid` | ULID인 경우 |
| `ip` | IPv4 또는 IPv6 주소 |
| `ipv4` | IPv4 주소 |
| `ipv6` | IPv6 주소 |
| `mac_address` | MAC 주소 |
| `hex_color` | `#1e90ff`과 같은 색상 |
| `json` | JSON 텍스트 |
| `base64` | 패딩이 있는 Base64 텍스트 |
| `regex = r"\A[A-Z]{3}\z"` | 패턴과 일치하는 텍스트 |
| `not_regex = r"(?i)admin"` | 패턴과 일치하지 않는 텍스트 |

<!-- These rules check text and never change it. `email` and `url` check the format only, without a DNS lookup or a request. Use an [asynchronous rule](#async-rules) when you need one: -->
이 규칙들은 텍스트를 검사하며 절대 변경하지 않습니다. `email` 및 `url`은 DNS 조회나 요청 없이 형식만 검사합니다. 필요한 경우 [asynchronous rule](#async-rules)을 사용하세요:

```rust
#[laravel::form]
pub struct UpdateContact {
    #[validate(required, email)]
    email: String,
    #[validate(url)]
    website: Option<String>,
    #[validate(url("https"), messages(url = "Please enter an HTTPS callback URL."))]
    callback: Option<String>,
}
```

<!-- You may decode a checked value into a typed field. IP addresses decode into `std::net::IpAddr`, `Ipv4Addr`, or `Ipv6Addr`. For UUIDs and ULIDs, declare a `laravel::str::Uuid` or `laravel::str::Ulid` field. -->
검사한 값을 타입이 지정된 필드로 디코딩할 수 있습니다. IP 주소는 `std::net::IpAddr`, `Ipv4Addr` 또는 `Ipv6Addr`로 디코딩됩니다. UUID와 ULID의 경우 `laravel::str::Uuid` 또는 `laravel::str::Ulid` 필드를 선언하세요.

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value: -->
패턴은 `/` 구분자 없이 [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax)을 사용합니다. 패턴은 텍스트의 어느 위치에서든 일치할 수 있으므로, 전체 값과 일치시키려면 `\A` 및 `\z`으로 시작과 끝을 고정하세요:

```rust
#[laravel::form]
pub struct StoreProduct {
    #[validate(required, regex = r"\A[A-Z]{3}-[0-9]{4}\z")]
    sku: String,
}
```

<!-- Rust's regex syntax doesn't support look-around or backreferences. -->
Rust 정규식 문법은 전후방 탐색이나 역참조를 지원하지 않습니다.

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

<!--
| Attribute | Passes when the field is |
| --- | --- |
| `required` | Present and not empty. `0` and `false` pass |
| `filled` | Not empty, if it's present |
| `present` | Present, even if empty |
| `missing` | Absent. Even a `null` fails |
| `prohibited` | Absent or empty |
| `accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true`, or `"true"` |
| `declined` | `"no"`, `"off"`, `"0"`, `0`, `false`, or `"false"` |
-->
| 속성 | 필드가 다음 조건을 충족하면 통과 |
| --- | --- |
| `required` | 존재하고 비어 있지 않음. `0` 및 `false`는 통과함 |
| `filled` | 존재하는 경우 비어 있지 않음 |
| `present` | 비어 있더라도 존재하는 경우 |
| `missing` | 존재하지 않음. `null`도 실패함 |
| `prohibited` | 없거나 비어 있음 |
| `accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true` 또는 `"true"` |
| `declined` | `"no"`, `"off"`, `"0"`, `0`, `false` 또는 `"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one fails, Laravel skips the field's later rules. `prohibited` is the exception, so a prohibited field that's also malformed shows both errors. Rules that apply only when another field has a value, such as `required_if`, are in [Conditional rules](#conditional-rules). -->
빈 값은 `null`, 빈 텍스트 또는 빈 목록입니다. 다른 규칙과 달리 이 규칙들은 누락되었거나 비어 있는 필드도 검사합니다. 이 규칙 중 하나가 실패하면 Laravel은 해당 필드의 나머지 규칙을 건너뜁니다. `prohibited`은 예외이므로, 금지된 필드의 형식까지 잘못된 경우 두 오류가 모두 표시됩니다. `required_if`처럼 다른 필드에 값이 있을 때만 적용되는 규칙은 [Conditional rules](#conditional-rules)에 있습니다.

<!-- Use `accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
서비스 이용 약관 동의처럼 사용자가 반드시 선택해야 하는 체크박스에는 `accepted`을 사용하세요. 브라우저는 선택하지 않은 체크박스를 아예 제출하지 않으므로, 선택 사항인 체크박스의 `bool` 필드에 `#[serde(default)]`를 지정하세요. 이를 지정하지 않으면 선택하지 않은 체크박스는 "The newsletter field is required."라는 오류와 함께 검증에 실패합니다:

```rust
use laravel::hash::Password;

#[laravel::form]
pub struct Register {
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
    #[validate(accepted)]
    terms: bool,
    #[serde(default)]
    newsletter: bool,
}
```

<a name="database-records"></a>
<!-- ### Database records -->
### Database records

<!-- `unique` checks that no row of a table already has the submitted value, such as an email address that's taken. `exists` checks that a row does, such as a category the user picked. Pass the model's column: -->
`unique`은 이미 사용 중인 이메일 주소처럼 제출된 값을 가진 행이 테이블에 이미 존재하지 않는지 검사합니다. `exists`은 사용자가 선택한 카테고리처럼 해당 값을 가진 행이 존재하는지 검사합니다. 모델의 열을 전달하세요:

```rust
use crate::models::{Category, Post, Tag};

#[laravel::form]
pub struct StorePost {
    #[validate(required, max_length = 255, unique(Post::slug))]
    slug: String,
    #[validate(required, exists(Category::id))]
    category_id: i64,
    #[validate(bail, max_items = 20, each(exists(Tag::id)))]
    tag_ids: Vec<i64>,
}
```

<!-- The rules query the model's table on the model's [database connection](database.md), so they need a database driver feature, such as `database-postgres`. The field's type must match the column's type, so a `String` field with `exists(Category::id)` doesn't compile. -->
이 규칙들은 모델의 [database connection](database.md)에서 모델의 테이블을 쿼리하므로, `database-postgres` 같은 데이터베이스 드라이버 기능이 필요합니다. 필드의 타입은 열의 타입과 일치해야 하므로, `exists(Category::id)`이 지정된 `String` 필드는 컴파일되지 않습니다.

<!-- For a table without a model, pass the table's name and then the column's name, as in `exists("categories", "id")`. Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
모델이 없는 테이블의 경우 `exists("categories", "id")`처럼 테이블 이름 다음에 열 이름을 전달하세요. 열 이름이 없으면 규칙은 필드의 Rust 이름을 사용하므로, `slug`에 지정한 `unique("posts")`은 `posts.slug`을 검사합니다. 테이블 이름을 지정하면 항상 기본 연결에서 쿼리합니다.

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
각 규칙은 값 하나를 검사합니다. 목록의 각 ID를 검사하려면 `each(exists(..))`을 사용하세요. 이 규칙은 항목마다 쿼리를 하나씩 실행하므로, `max_items`로 목록의 크기를 제한하고 `bail`을 추가하세요. 그러면 목록이 너무 길 경우 쿼리가 실행되기 전에 검사를 중단합니다.

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL compares text exactly. -->
비교는 열의 콜레이션을 따릅니다. 대소문자를 구분하지 않는 콜레이션을 사용하는 MySQL 열은 행에 `taylor@example.com`이 있을 때 `Taylor@example.com`을 찾지만, PostgreSQL은 텍스트를 정확히 비교합니다.

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `unique` rule reports it as taken. Add `ignore = user` to skip the logged-in user's row: -->
사용자가 프로필을 업데이트할 때는 현재 이메일 주소가 이미 `users` 테이블에 있으므로, 기본 `unique` 규칙은 해당 주소가 사용 중이라고 보고합니다. 로그인한 사용자의 행을 건너뛰려면 `ignore = user`를 추가하세요:

```rust
#[laravel::form]
pub struct UpdateProfile {
    #[validate(required, email, unique(User::email, ignore = user))]
    email: String,
}
```

<!-- A page that edits another record has the same problem. On `PUT /teams/{team}`, the team's own row already holds its current name. Add `ignore = route("team")` to skip the team that the URL names: -->
다른 레코드를 수정하는 페이지에도 같은 문제가 있습니다. `PUT /teams/{team}`에서는 팀 자체의 행에 이미 현재 이름이 저장되어 있습니다. URL이 가리키는 팀을 제외하려면 `ignore = route("team")`을 추가하세요:

```rust
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::Team;

#[laravel::form(fills = Team)]
#[validate(authenticated)]
pub struct UpdateTeam {
    #[validate(required, unique(Team::name, ignore = route("team")))]
    name: String,
}

// PUT /teams/{team}
pub async fn update(mut team: Team, Valid(input): Valid<UpdateTeam>) -> laravel::Result<Redirect> {
    update!(team { ..input }).await?;

    Ok(Redirect::back())
}
```

<!-- The rule finds the team the same way a `team: Team` handler argument does, so it works for a team route that uses a slug. With a table name, the rule can't tell which model `{team}` names, so name it: `unique("teams", "name", ignore = route::<Team>("team"))`. -->
이 규칙은 `team: Team` 핸들러 인수와 같은 방식으로 팀을 찾으므로 슬러그를 사용하는 팀 라우트에서도 작동합니다. 테이블 이름을 사용하면 규칙이 `{team}`이 어떤 모델을 가리키는지 알 수 없으므로 모델을 명시하세요: `unique("teams", "name", ignore = route::<Team>("team"))`.

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or with [`validate_with`](#adding-rules-in-the-handler) for a record that the handler loaded. -->
`ignore = user`은 세션에서 사용자를 읽으므로 세션이 있는 라우트나 [request guard](authentication.md)가 필요합니다. ID를 다른 곳에서 가져오는 경우에는 [`rules` function](#adding-rules-from-the-request)에서 `Rule::unique(..).ignore(id)`로 규칙을 추가하거나, 핸들러가 로드한 레코드에는 [`validate_with`](#adding-rules-in-the-handler)로 규칙을 추가하세요.

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). This rule accepts only categories that aren't archived: -->
`filter`는 `unique` 또는 `exists` 규칙의 적용 범위를 [query builder condition](queries.md#conditions)을 충족하는 행으로 제한합니다. 이 규칙은 보관 처리되지 않은 카테고리만 허용합니다:

```rust
use crate::models::Category;

#[laravel::form]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, as in `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`, as in `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`filter = Category::active.eq(true) & !Category::hidden.eq(true)`처럼 `&`, `|`, `!`로 조건을 조합하세요. 테이블 이름을 사용하는 경우에는 `exists("categories", "id", filter = col("archived_at").is_null())`처럼 `laravel::db::col`로 조건을 작성하세요.

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues`처럼 [route model binding](models.md#route-model-binding)을 사용하는 라우트에서는 필터에 바인딩된 모델이 필요한 경우가 많습니다. 여기서는 이슈의 레이블이 URL에 있는 프로젝트에 속해야 합니다. 열을 해당 프로젝트의 키와 비교하려면 조건에 `route::<Project>("project")`를 작성하세요. 규칙은 `{project}`이 가리키는 프로젝트를 찾아 열을 해당 프로젝트의 키와 비교합니다:

```rust
use laravel::prelude::*;
use laravel::validation::Valid;

use crate::models::{Label, Project};

#[laravel::form]
#[validate(authenticated)]
pub struct StoreIssue {
    #[validate(required, max_length = 255)]
    title: String,
    #[serde(default)]
    #[validate(max_items = 10, each(exists(Label::id, filter = Label::project_id.eq(route::<Project>("project")))))]
    label_ids: Vec<i64>,
}

// POST /projects/{project}/issues
pub async fn store(project: Project, Valid(input): Valid<StoreIssue>) -> laravel::Result<Redirect> {
    // Create the issue...

    Ok(Redirect::back())
}
```

<!-- A label from another project fails with "The selected label_ids.0 is invalid." -->
다른 프로젝트의 레이블은 "The selected label_ids.0 is invalid."라는 메시지와 함께 유효성 검사에 실패합니다.

<!-- When a condition needs a value from the handler, or a route parameter that isn't a model, add the rule with `validate_with`. Here, an invitation's email must be unique within the team in the route, not across all teams: -->
조건에 핸들러의 값이나 모델이 아닌 라우트 매개변수가 필요한 경우에는 `validate_with`로 규칙을 추가하세요. 여기서 초대의 이메일은 모든 팀에 걸쳐 고유해야 하는 것이 아니라 라우트에 있는 팀 내에서 고유해야 합니다:

```rust
use laravel::prelude::*;
use laravel::validation::Rule;

use crate::models::Member;

#[laravel::form]
#[validate(anyone)]
pub struct StoreInvitation {
    #[validate(required, email)]
    email: String,
}

// POST /teams/{team}/invitations
pub async fn store(Params(team): Params<i64>, request: Request) -> laravel::Result<Redirect> {
    let invitation: StoreInvitation = request
        .validate_with(|rules| {
            rules.field("email", [Rule::unique(Member::email).filter(Member::team_id.eq(team))])
        })
        .await?;

    // Send the invitation...

    Ok(Redirect::back())
}
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `current_password` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`current_password`는 필드가 로그인한 사용자의 비밀번호와 일치하는지 확인합니다. 사용자의 비밀번호나 이메일 주소를 변경하는 폼에 사용하세요:

```rust
use laravel::hash::Password;

#[laravel::form]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, min_length = 8, confirmed)]
    password: Password,
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. Like `ignore = user`, it reads the user from the session or a [request guard](authentication.md). -->
비밀번호가 틀리거나 게스트인 경우 이 규칙은 "The password is incorrect."라는 메시지와 함께 실패합니다. `ignore = user`와 마찬가지로 세션이나 [request guard](authentication.md)에서 사용자를 읽어옵니다.

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- Declare an [uploaded file](requests.md#files) as an `UploadedFile` field, with the file's rules on it. The validated struct holds the file, so the handler may store it: -->
[uploaded file](requests.md#files)를 `UploadedFile` 필드로 선언하고 해당 필드에 파일 규칙을 지정하세요. 검증된 구조체가 파일을 보유하므로 핸들러에서 파일을 저장할 수 있습니다:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length = 255)]
    name: String,
    #[validate(required, image, max_kilobytes = 2048)]
    avatar: UploadedFile,
    #[validate(mimes("pdf"), max_kilobytes = 10240)]
    resume: Option<UploadedFile>,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the avatar's path...

    Ok(Redirect::back())
}
```

<!-- Use `Option<UploadedFile>` for an optional file. For an `<input type="file" multiple>` named `photos[]`, use `Vec<UploadedFile>`, and the rules check every file. `min_items` and `max_items` limit how many files the list holds. -->
선택적 파일에는 `Option<UploadedFile>`를 사용하세요. 이름이 `photos[]`인 `<input type="file" multiple>`에는 `Vec<UploadedFile>`를 사용하면 규칙이 모든 파일을 검사합니다. `min_items`와 `max_items`는 목록에 포함할 수 있는 파일 수를 제한합니다.

<!--
| Attribute | Passes when the field is |
| --- | --- |
| `file` | An uploaded file |
| `image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `mimes("pdf", "zip")` | A file in one of these formats, named by extension |
| `mime_types("video/*")` | A file of one of these MIME types. `video/*` accepts any video |
| `extensions("csv")` | A file whose name has one of these extensions |
| `min_kilobytes = 10` | A file of at least 10 kilobytes |
| `max_kilobytes = 2048` | A file of at most 2,048 kilobytes |
-->
| 속성 | 필드가 통과하는 조건 |
| --- | --- |
| `file` | 업로드된 파일인 경우 |
| `image` | JPEG, PNG, GIF, BMP 또는 WebP 이미지인 경우 |
| `mimes("pdf", "zip")` | 확장자로 지정된 형식 중 하나에 해당하는 파일 |
| `mime_types("video/*")` | 지정된 MIME 유형 중 하나에 해당하는 파일. `video/*`은 모든 동영상을 허용함 |
| `extensions("csv")` | 이름에 지정된 확장자 중 하나가 있는 파일 |
| `min_kilobytes = 10` | 크기가 10킬로바이트 이상인 파일 |
| `max_kilobytes = 2048` | 크기가 2,048킬로바이트 이하인 파일 |

<!-- `image`, `mimes`, and `mime_types` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. Formats without a signature, such as CSV, fail these rules, so check them with `extensions`, which trusts the file's name. -->
`image`, `mimes`, `mime_types`는 사용자가 지정한 파일 이름이 아니라 파일 내용을 검사하므로, 이름을 바꾼 텍스트 파일은 `image` 검사를 통과하지 못합니다. SVG는 스크립트를 포함할 수 있으므로 `image` 검사를 통과하지 못합니다. CSV처럼 시그니처가 없는 형식은 이러한 규칙을 통과하지 못하므로, 파일 이름을 신뢰하는 `extensions`로 검사하세요.

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size) 미들웨어는 유효성 검사에서 폼을 읽기 전에 너무 큰 폼을 거부하므로, 이 미들웨어의 제한을 가장 큰 `max_kilobytes` 값보다 높게 설정하세요.

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
다른 필드가 특정 값일 때만 필요한 필드도 있습니다. 배송을 원하면 배송 주소가 필수이고 이때 픽업 지침은 의미가 없습니다. 조건에 해당하지 않을 때 생략할 수 있도록 이런 필드는 `Option`으로 선언합니다.

```rust
#[laravel::form]
pub struct StoreShipment {
    #[validate(required, one_of("ship", "pickup"))]
    delivery: String,
    #[validate(required_if("delivery", "ship"))]
    address: Option<String>,
    #[validate(prohibited_if("delivery", "ship"))]
    pickup_notes: Option<String>,
}
```

<!--
| Attribute | The field is required, or must be empty |
| --- | --- |
| `required_if("delivery", "ship")` | Required when `delivery` is `ship` |
| `required_unless("delivery", "pickup")` | Required unless `delivery` is `pickup` |
| `required_with("phone", "email")` | Required when any of the fields isn't empty |
| `required_with_all("phone", "email")` | Required when none of the fields is empty |
| `required_without("phone", "email")` | Required when any of the fields is empty |
| `required_without_all("phone", "email")` | Required when all of the fields are empty |
| `required_if_accepted("terms")` | Required when the field is [accepted](#presence-and-acceptance) |
| `required_if_declined("terms")` | Required when the field is declined |
| `prohibited_if("delivery", "pickup")` | Empty when `delivery` is `pickup` |
| `prohibited_unless("delivery", "ship")` | Empty unless `delivery` is `ship` |
| `prohibited_if_accepted("terms")` | Empty when the field is accepted |
| `prohibited_if_declined("terms")` | Empty when the field is declined |
| `prohibits("phone", "email")` | The other fields must be empty when this one isn't |
| `accepted_if("delivery", "ship")` | Accepted when `delivery` is `ship` |
| `declined_if("delivery", "ship")` | Declined when `delivery` is `ship` |
-->
| 속성 | 필드가 필수이거나 비어 있어야 하는 조건 |
| --- | --- |
| `required_if("delivery", "ship")` | `delivery`이 `ship`인 경우 필수 |
| `required_unless("delivery", "pickup")` | `delivery`이 `pickup`이 아니면 필수 |
| `required_with("phone", "email")` | 필드 중 하나라도 비어 있지 않으면 필수 |
| `required_with_all("phone", "email")` | 모든 필드가 비어 있지 않을 때 필수 |
| `required_without("phone", "email")` | 필드 중 하나라도 비어 있으면 필수 |
| `required_without_all("phone", "email")` | 모든 필드가 비어 있을 때 필수 |
| `required_if_accepted("terms")` | 필드가 [accepted](#presence-and-acceptance)인 경우 필수 |
| `required_if_declined("terms")` | 필드가 거부된 경우 필수 |
| `prohibited_if("delivery", "pickup")` | `delivery`이(가) `pickup`일 때 비어 있어야 함 |
| `prohibited_unless("delivery", "ship")` | `delivery`이(가) `ship`이(가) 아니면 비어 있어야 함 |
| `prohibited_if_accepted("terms")` | 해당 필드가 수락되면 비어 있어야 함 |
| `prohibited_if_declined("terms")` | 필드가 거부된 경우 비어 있어야 함 |
| `prohibits("phone", "email")` | 이 필드가 비어 있지 않으면 다른 필드는 비어 있어야 합니다 |
| `accepted_if("delivery", "ship")` | `delivery`이 `ship`일 때 허용됨 |
| `declined_if("delivery", "ship")` | `delivery`이(가) `ship`일 때 거부됨 |

<!-- Each `required` and `prohibited` rule has `present` and `missing` forms too, which ask whether a field was submitted at all, rather than whether it's empty: `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, and `missing_with_all`. -->
각 `required` 및 `prohibited` 규칙에는 `present` 및 `missing` 형태도 있으며, 이들은 필드가 비어 있는지가 아니라 필드가 제출되었는지 자체를 확인합니다: `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, `missing_with_all`.

<!-- A field name refers to a field of the same struct, so in a list of addresses, `"country"` means the same address's country. Dotted names reach into nested objects, as in `"address.country"`. Use the field's submitted name, after any serde rename. -->
필드 이름은 같은 구조체의 필드를 가리키므로, 주소 목록에서 `"country"`는 같은 주소의 국가를 의미합니다. `"address.country"`처럼 점으로 구분된 이름은 중첩된 객체 내부에 접근합니다. serde로 이름을 변경했다면 변경 후 제출되는 필드 이름을 사용하세요.

<!-- Text values must match exactly. A boolean or number value also matches its form spelling, so `required_if("enabled", true)` matches a checkbox's `"on"`, and `required_if("count", 2)` matches `"2"`. -->
텍스트 값은 정확히 일치해야 합니다. 불리언이나 숫자 값은 폼에서 사용하는 표기와도 일치하므로, `required_if("enabled", true)`는 체크박스의 `"on"`과 일치하고, `required_if("count", 2)`는 `"2"`과 일치합니다.

<!-- A conditional rule doesn't remove a field. A field that isn't an `Option` must still decode when its condition doesn't apply. -->
조건부 규칙은 필드를 제거하지 않습니다. `Option`이 아닌 필드는 조건이 적용되지 않을 때도 디코딩되어야 합니다.

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Forms often group related fields, such as the shipping and billing addresses of a checkout form. Declare the group as its own type marked `#[laravel::form]`, and a field of that type applies the type's rules: -->
폼에서는 결제 폼의 배송지 및 청구지 주소처럼 관련 필드를 그룹으로 묶는 경우가 많습니다. 그룹을 `#[laravel::form]`로 표시된 별도의 타입으로 선언하면, 해당 타입의 필드에 그 타입의 규칙이 적용됩니다:

```rust
#[laravel::form]
pub struct StoreOrder {
    shipping: Address,
    #[validate(required)]
    billing: Option<Address>,
}

#[laravel::form]
pub struct Address {
    #[validate(required, max_length = 255)]
    street: String,
    #[validate(required)]
    city: String,
    country: String,
    #[validate(required_if("country", "US"))]
    postal_code: Option<String>,
}
```

<!-- Errors use dotted paths, such as `shipping.city` and `billing.postal_code`. A form submits nested fields with brackets, as in `shipping[city]`. The field's own rules, such as `required` on `billing`, run before the child's rules. Only the top-level type says who may submit it. -->
오류는 `shipping.city` 및 `billing.postal_code`처럼 점으로 구분된 경로를 사용합니다. 폼은 `shipping[city]`처럼 대괄호를 사용하여 중첩된 필드를 제출합니다. `billing`의 `required`처럼 필드 자체의 규칙은 하위 필드의 규칙보다 먼저 실행됩니다. 제출할 수 있는 사람은 최상위 타입에서만 지정합니다.

<!-- A field of a generic type, as in `struct Page<T> { item: T }`, needs a bare `#[validate]` to apply `T`'s rules. -->
`struct Page<T> { item: T }`처럼 제네릭 타입의 필드는 `T`의 규칙을 적용하려면 인자 없는 `#[validate]`이 필요합니다.

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- An order has a list of items, and a post has a list of tags. A `Vec` field of a type marked `#[laravel::form]` validates every item with that type's rules. For a list of text or numbers, put the item rules in `each(...)`: -->
주문에는 항목 목록이 있고, 게시물에는 태그 목록이 있습니다. `#[laravel::form]`로 표시된 타입의 `Vec` 필드는 해당 타입의 규칙으로 모든 항목을 검증합니다. 텍스트나 숫자 목록의 경우 항목 규칙을 `each(...)`에 넣으세요:

```rust
use crate::models::Product;

#[laravel::form]
pub struct StoreOrder {
    #[validate(required, max_items = 50)]
    items: Vec<OrderItem>,
    #[validate(max_items = 10, distinct, each(required, max_length = 50))]
    tags: Vec<String>,
}

#[laravel::form]
pub struct OrderItem {
    #[validate(required, exists(Product::id))]
    product_id: i64,
    #[validate(required, min_value = 1)]
    quantity: u32,
}
```

<!-- Rules outside `each(...)` apply to the list itself, so `required` rejects an empty list. Errors use paths such as `items.2.quantity` and `tags.3`. Forms submit lists with brackets, as in `tags[]=rust` or `items[0][quantity]=2`, and JSON clients send arrays. -->
`each(...)` 밖의 규칙은 목록 자체에 적용되므로 `required`은 빈 목록을 허용하지 않습니다. 오류에는 `items.2.quantity` 및 `tags.3`과 같은 경로가 사용됩니다. 폼은 `tags[]=rust` 또는 `items[0][quantity]=2`처럼 대괄호를 사용하여 목록을 제출하고, JSON 클라이언트는 배열을 전송합니다.

<!--
| Attribute | Passes when the list |
| --- | --- |
| `min_items = 1` | Has at least 1 item |
| `max_items = 10` | Has at most 10 items |
| `distinct` | Has no duplicate items |
| `contains("editor")` | Includes every one of the values |
| `doesnt_contain("admin")` | Includes none of the values |
| `list` | Has keys `0`, `1`, `2`, and so on, in order |
-->
| 속성 | 목록이 검증을 통과하는 조건 |
| --- | --- |
| `min_items = 1` | 항목이 최소 1개 있음 |
| `max_items = 10` | 항목이 최대 10개임 |
| `distinct` | 중복 항목이 없음 |
| `contains("editor")` | 모든 값을 포함할 때 |
| `doesnt_contain("admin")` | 지정된 값 중 어느 것도 포함하지 않을 때 |
| `list` | `0`, `1`, `2` 등의 키가 순서대로 있음 |

<!-- `Option<Vec<T>>` accepts a missing list, and `Vec<Option<T>>` accepts `null` items. -->
`Option<Vec<T>>`는 누락된 목록을, `Vec<Option<T>>`는 `null` 항목을 허용합니다.

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `contains`, `doesnt_contain`, and `distinct` compare items exactly. Text is case-sensitive, and `1` and `"1"` are different, so write `contains("1")` for a form field, where every value is text: -->
`contains`, `doesnt_contain`, `distinct`는 항목을 정확히 비교합니다. 텍스트는 대소문자를 구분하며, `1`와 `"1"`는 서로 다르므로 모든 값이 텍스트인 폼 필드에는 `contains("1")`를 작성하세요:

```rust
#[laravel::form]
pub struct UpdateRoles {
    #[validate(required, contains("member"), doesnt_contain("owner"), distinct)]
    roles: Vec<String>,
}
```

<a name="collection-keys"></a>
<!-- ### Collection keys -->
### Collection keys

<!-- For a map of settings, `allowed_keys` rejects keys you don't expect, and `required_keys` requires some keys to exist: -->
설정 맵에서 `allowed_keys`는 예상하지 않은 키를 거부하고, `required_keys`는 특정 키가 반드시 존재하도록 합니다:

```rust
use std::collections::BTreeMap;

#[laravel::form]
pub struct UpdatePreferences {
    #[validate(required, allowed_keys("theme", "locale"), required_keys("theme"))]
    preferences: BTreeMap<String, String>,
}
```

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `allowed_keys`, and sending only `locale` fails `required_keys`. `required_keys` doesn't require the field itself, so add `required` for that. -->
`{"preferences": {"theme": "dark"}}`는 통과합니다. `admin` 키는 `allowed_keys` 검증에 실패하고, `locale`만 보내면 `required_keys` 검증에 실패합니다. `required_keys`는 필드 자체를 필수로 요구하지 않으므로, 필드를 필수로 지정하려면 `required`를 추가하세요.

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, such as "The email field is required." Use `label` to give the field a friendlier name, and `messages(...)` to replace a rule's message: -->
모든 내장 규칙에는 "The email field is required."와 같이 필드 이름이 삽입된 영어 메시지가 있습니다. `label`를 사용하여 필드에 더 친숙한 이름을 지정하고, `messages(...)`를 사용하여 규칙의 메시지를 바꾸세요:

```rust
#[laravel::form]
pub struct StoreUser {
    #[validate(
        required,
        email,
        label = "email address",
        messages(required = "Please enter your :attribute.")
    )]
    email: String,
}
```

<!-- A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. Rules that name another field, such as `after("starts_on")`, use that field's label too. -->
이제 이메일이 누락되면 "Please enter your email address."가 표시되고, 유효하지 않으면 "The email address field must be a valid email address."가 표시됩니다. 레이블은 메시지만 변경하며, `errors`에 있는 필드의 키는 변경하지 않습니다. `after("starts_on")`처럼 다른 필드를 지정하는 규칙도 해당 필드의 레이블을 사용합니다.

<!-- For a list, put the list's settings on the field and the items' settings inside `each(...)`: -->
목록의 경우 목록 설정은 필드에 지정하고, 항목 설정은 `each(...)` 안에 지정하세요:

```rust
#[laravel::form]
pub struct StoreArticle {
    #[validate(
        max_items = 10,
        messages(max_items = "Choose at most :max tags."),
        each(required, label = "tag", messages(required = "Tag #:position can't be blank."))
    )]
    tags: Vec<String>,
}
```

<!-- Messages may use these placeholders: -->
메시지에는 다음 자리 표시자를 사용할 수 있습니다:

<!--
| Placeholder | Value |
| --- | --- |
| `:attribute` | The field's label. Without one, its name in words, so `last_name` reads "last name" |
| `:Attribute`, `:ATTRIBUTE` | The label with its first letter capitalized, or in capitals |
| `:min`, `:max`, `:digits` | The rule's limits or digit count |
| `:other`, `:date` | The label of the field that a rule compares with |
| `:value`, `:values` | The value or values that a rule compares with |
| `:format` | The formats of `date_format` |
| `:index`, `:position` | The list item's index, from 0, or its position, from 1 |
-->
| 자리 표시자 | 값 |
| --- | --- |
| `:attribute` | 필드의 레이블. 레이블이 없으면 필드 이름을 단어로 풀어 쓰므로, `last_name`은 "last name"으로 표시됩니다 |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자를 대문자로 바꾸거나 전체를 대문자로 바꾼 레이블 |
| `:min`, `:max`, `:digits` | 규칙의 제한값 또는 자릿수 |
| `:other`, `:date` | 규칙이 비교 대상으로 삼는 필드의 레이블 |
| `:value`, `:values` | 규칙이 비교 대상으로 사용하는 값 또는 값들 |
| `:format` | `date_format`의 형식 |
| `:index`, `:position` | 0부터 시작하는 목록 항목의 인덱스 또는 1부터 시작하는 위치 |

<!-- You may also replace the messages for a field's type, without declaring a rule. `messages(integer = "Enter a whole number.")` replaces the message for a `u32` field that receives `"two"`. The type messages are `integer`, `numeric`, `boolean`, `string`, `array`, and `selected` for an enum choice that doesn't exist. -->
규칙을 선언하지 않고도 필드 타입에 대한 메시지를 바꿀 수 있습니다. `messages(integer = "Enter a whole number.")`은 `"two"`를 받는 `u32` 필드의 메시지를 바꿉니다. 타입 메시지에는 `integer`, `numeric`, `boolean`, `string`, `array`이 있으며, 존재하지 않는 열거형 선택지에는 `selected`이 사용됩니다.

<!-- When you [write rules by hand](#writing-rules-by-hand), set labels and messages on `Rules`: -->
[write rules by hand](#writing-rules-by-hand)할 때는 `Rules`에 레이블과 메시지를 설정하세요:

```rust
Rules::new()
    .field("email", [Rule::required(), Rule::string(), Rule::email()])
    .label("email", "email address")
    .message("email", "required", "Please enter your :attribute.")
```

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When the built-in rules don't cover a check, write your own. Implement `ValidationRule` and use the rule in `#[validate(...)]`. You don't register it anywhere: -->
내장 규칙으로 검사할 수 없는 경우에는 직접 규칙을 작성하세요. `ValidationRule`을 구현하고 `#[validate(...)]`에서 해당 규칙을 사용하세요. 별도로 등록할 필요는 없습니다:

```rust
use laravel::validation::{Field, RuleError, ValidationRule};

pub struct Slug;

impl ValidationRule for Slug {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        match field.value.and_then(|value| value.as_str()) {
            Some(value) if value.chars().all(|c| c.is_ascii_lowercase() || c == '-') => Ok(()),
            _ => Err(field.reject("The :attribute field must be a slug.")),
        }
    }
}

#[laravel::form]
pub struct StoreArticle {
    #[validate(required, max_length = 100, Slug)]
    slug: String,
}
```

<!-- A custom rule is any Rust expression, such as `Slug`, `my_package::Slug`, or `Slug::new().max_length(50)`. When you write rules by hand, wrap it with `Rule::custom(Slug)`. -->
사용자 정의 규칙은 `Slug`, `my_package::Slug`, `Slug::new().max_length(50)` 같은 임의의 Rust 표현식입니다. 규칙을 직접 작성할 때는 `Rule::custom(Slug)`으로 감싸세요.

<!-- `Field` gives the rule what it needs to check: -->
`Field`는 규칙이 검사하는 데 필요한 정보를 제공합니다:

<!--
- `value` is the submitted value, or `None` when the field is missing.
- `name` is the field's path, such as `items.7.slug`.
- `get("other")` reads another field of the same struct.
- `input` is the whole request's input.
-->
- `value`는 제출된 값이며, 필드가 없으면 `None`입니다.
- `name`은 `items.7.slug`과 같은 필드의 경로입니다.
- `get("other")`는 같은 구조체의 다른 필드를 읽습니다.
- `input`은 전체 요청의 입력입니다.

<!-- Return `Ok(())` to accept the value, or `Err(field.reject(message))` to reject it. The message may use `:attribute` and the other field placeholders. To fill in placeholders of your own, pass a `Message`, as in `Message::new("The :attribute must start with :prefix.").with("prefix", "+44")`. -->
값을 허용하려면 `Ok(())`를 반환하고, 거부하려면 `Err(field.reject(message))`를 반환하세요. 메시지에는 `:attribute` 및 다른 필드 플레이스홀더를 사용할 수 있습니다. 직접 정의한 플레이스홀더를 채우려면 `Message::new("The :attribute must start with :prefix.").with("prefix", "+44")`처럼 `Message`를 전달하세요.

<!-- To let users replace your rule's message, give the rule a name. Then `messages(...)` can name it, as for a built-in rule: -->
사용자가 규칙의 메시지를 바꿀 수 있도록 하려면 규칙에 이름을 지정하세요. 그러면 내장 규칙과 마찬가지로 `messages(...)`에서 해당 이름을 지정할 수 있습니다:

```rust
#[validate(required, slug = Slug, messages(slug = "Choose a valid :attribute."))]
slug: String,
```

<!-- Like the built-in rules, a custom rule skips a field that's missing, blank, or `null`. To check those values too, return `true` from the rule's `implicit` method. -->
기본 제공 규칙과 마찬가지로 사용자 정의 규칙은 누락되었거나 비어 있거나 `null`인 필드를 건너뜁니다. 이러한 값도 검사하려면 규칙의 `implicit` 메서드에서 `true`을 반환하세요.

<a name="async-rules"></a>
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- Rules are async, so a rule may query the database or send an HTTP request, and return their errors with `?`. Say your application keeps a `BlockedDomain` model of email domains it doesn't accept for sign-ups. A `unique(BlockedDomain::domain)` rule would compare the whole address with the column, so this rule looks up only the part after the `@`: -->
규칙은 비동기이므로 데이터베이스를 쿼리하거나 HTTP 요청을 보내고, `?`를 사용해 해당 오류를 반환할 수 있습니다. 애플리케이션이 가입 시 허용하지 않는 이메일 도메인을 `BlockedDomain` 모델로 관리한다고 가정해 보겠습니다. `unique(BlockedDomain::domain)` 규칙은 전체 주소를 열과 비교하므로, 이 규칙은 `@` 뒤의 부분만 조회합니다:

```rust
use laravel::validation::{Field, RuleError, ValidationRule};

use crate::models::BlockedDomain;

pub struct AllowedEmailDomain;

impl ValidationRule for AllowedEmailDomain {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let Some((_, domain)) = field.value.and_then(|value| value.as_str()?.rsplit_once('@')) else {
            return Ok(());
        };

        let blocked = BlockedDomain::query()
            .filter(BlockedDomain::domain.eq(domain.to_lowercase()))
            .exists()
            .await?;

        if blocked {
            return Err(field.reject("The :attribute uses a domain we don't accept."));
        }

        Ok(())
    }
}

#[laravel::form]
pub struct Register {
    #[validate(bail, required, email, AllowedEmailDomain)]
    email: String,
}
```

<!-- Put cheap rules first and add `bail`, so input that's already invalid never reaches the query. An error returned with `?`, such as a database outage, stops validation and reaches your exception handler, rather than showing up as a field error. When the value itself is what you look up, use the built-in [`unique` and `exists`](#database-records) rules instead. -->
처리 비용이 낮은 규칙을 먼저 배치하고 `bail`을 추가하면 이미 유효하지 않은 입력으로는 쿼리를 실행하지 않습니다. 데이터베이스 장애처럼 `?`로 반환된 오류는 필드 오류로 표시되는 대신 유효성 검사를 중단하고 예외 처리기로 전달됩니다. 값 자체를 조회하는 경우에는 기본 제공 [`unique` and `exists`](#database-records) 규칙을 사용하세요.

<a name="writing-rules-by-hand"></a>
<!-- ### Writing rules by hand -->
### Writing rules by hand

<!-- When `#[validate(...)]` attributes can't describe your type, derive only `Deserialize`, and implement `Validate` yourself. `declared_rules` returns the rules for each field, using dots for nested fields, such as `address.city`: -->
`#[validate(...)]` 속성으로 타입을 표현할 수 없다면 `Deserialize`만 파생하고 `Validate`는 직접 구현하세요. `declared_rules`는 각 필드의 규칙을 반환하며, `address.city`와 같은 중첩 필드에는 점을 사용합니다:

```rust
use laravel::validation::{Rule, Rules, Validate};

impl Validate for StorePost {
    fn declared_rules() -> Rules {
        Rules::new()
            .field("title", [Rule::required(), Rule::string(), Rule::max_length(255)])
            .field("subtitle", [Rule::string(), Rule::max_length(255)])
            .nullable("subtitle")
    }
}
```

<!-- A hand-written `Validate` doesn't infer rules from field types, so add `Rule::string()` and `.nullable(..)` yourself. To validate a request with the type, implement `ValidatesRequest` too. Each attribute in [Available rules](#rules) has a `Rule` constructor of the same name. -->
직접 작성한 `Validate`는 필드 타입에서 규칙을 추론하지 않으므로 `Rule::string()`과 `.nullable(..)`를 직접 추가하세요. 이 타입으로 요청의 유효성을 검사하려면 `ValidatesRequest`도 구현하세요. [Available rules](#rules)의 각 속성에는 같은 이름의 `Rule` 생성자가 있습니다.

<!-- To check a JSON object that didn't come from a request, pass its `serde_json::Map` to `rules.validate(&input).await`. It returns the same `ValidationError` as `request.validate()`. -->
요청에서 가져온 것이 아닌 JSON 객체를 검사하려면 해당 객체의 `serde_json::Map`을 `rules.validate(&input).await`에 전달하세요. 이는 `request.validate()`와 동일한 `ValidationError`를 반환합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The application's [test client](testing.md) has assertions for validation errors. They read the errors from a JSON response or from the session after a redirect: -->
애플리케이션의 [test client](testing.md)는 유효성 검증 오류를 위한 어설션을 제공합니다. JSON 응답이나 리다이렉트 후 세션에서 오류를 읽습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_post_needs_a_title(app: Application) {
    app.post("/posts")
        .json(json!({ "title": "", "body": "Hello, world." }))
        .await
        .assert_status(422)
        .assert_invalid(&["title"])
        .assert_invalid_messages(&[("title", "required")])
        .assert_valid(&["body"]);
}
```

<!-- `assert_invalid_messages` checks that each field has an error containing the text. `assert_valid(&[])` checks that there were no errors at all. For a page with [several forms](#pages-with-several-forms), check a named form's errors with `assert_invalid_in("login", &["email"])`. -->
`assert_invalid_messages`는 각 필드에 해당 텍스트가 포함된 오류가 있는지 확인합니다. `assert_valid(&[])`는 오류가 전혀 없었는지 확인합니다. [several forms](#pages-with-several-forms)가 있는 페이지에서는 `assert_invalid_in("login", &["email"])`로 이름이 지정된 폼의 오류를 확인하세요.
