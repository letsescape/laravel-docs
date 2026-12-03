<!-- # Validation -->
# Validation

- [Introduction](#introduction)
- [Validation quickstart](#validation-quickstart)
    - [Defining the input](#typed-input)
    - [Handling the request](#handling-the-request)
    - [Optional fields](#optional-fields)
    - [Fields a request may leave out](#fields-a-request-may-leave-out)
    - [Enum and ID fields](#enum-and-id-fields)
    - [Transforming input fields](#transforming-input-fields)
    - [Stopping on a field's first failure](#bail)
    - [Validation responses](#validation-responses)
- [Displaying errors and old input](#errors-and-old-input)
    - [Pages with several forms](#pages-with-several-forms)
- [Authorization and rules from the request](#request-hooks)
    - [Authorizing the request](#authorizing-the-request)
    - [Adding rules from the request](#adding-rules-from-the-request)
- [Validating in a handler](#validating-in-a-handler)
    - [Adding errors after validation](#adding-errors-after-validation)
- [Validating outside a request](#validating-outside-a-request)
- [Filters that ignore bad values](#lenient-input)
- [Available rules](#rules)
    - [Text and choices](#text-and-choices)
    - [Numbers](#numeric-bounds)
    - [Dates and times](#calendar-dates)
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
    - [Asynchronous checks](#async-rules)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Validation lets you check the input your application receives before you use it. For example, a sign-up form should arrive with an email address, and an API client shouldn't be able to order `-3` of a product. With Laravel, you describe the input you expect as a Rust struct and put rules on its fields. Your handler only receives the struct once the input passes every rule. If it doesn't, Laravel redirects the user back to the form and shows them what needs fixing. An API client gets a JSON response that lists the errors instead. -->
유효성 검증으로 애플리케이션이 받은 입력을 사용하기 전에 확인할 수 있습니다. 예를 들어 가입 폼에는 이메일 주소가 있어야 하며 API 클라이언트가 상품 `-3`개를 주문할 수 있어서는 안 됩니다. Laravel에서는 예상 입력을 Rust 구조체로 정의하고 필드에 규칙을 지정합니다. 모든 규칙을 통과한 경우에만 핸들러가 구조체를 받습니다. 통과하지 못하면 사용자를 폼으로 되돌려 보내 수정할 내용을 보여 줍니다. API 클라이언트에는 오류 목록을 담은 JSON 응답을 보냅니다.

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write rules of your own. To see how the pieces fit together, let's look at a complete example of validating a form. -->
Laravel은 텍스트, 숫자, 날짜, 이메일 주소 같은 형식, 파일, 데이터베이스 레코드를 위한 규칙을 제공하며 직접 규칙을 작성할 수도 있습니다. 각 요소의 관계를 이해하기 위해 폼 유효성 검증의 전체 예제를 살펴보겠습니다.

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. In `src/routes/web.rs`, one route shows the form for a new post, and another stores the post once the user submits the form: -->
사용자가 블로그 게시물을 작성하는 애플리케이션을 예로 들어 보겠습니다. `src/routes/web.rs`에서 하나의 라우트는 새 게시물 폼을 보여 주고 다른 라우트는 사용자가 제출한 게시물을 저장합니다.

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

<!-- Next, in the module that holds your post handlers, describe the form's input as a struct. Mark the struct with `#[laravel::input(fills = Post)]`, which derives `Deserialize` and `Validate` for it and lets you save it to a `Post`. Then put each field's rules in a `#[validate(...)]` attribute: -->
이어서 게시물 핸들러 모듈에서 폼 입력을 구조체로 정의합니다. `#[laravel::input(fills = Post)]`를 붙이면 `Deserialize`와 `Validate`가 파생되며 `Post`에 저장할 수 있습니다. 각 필드의 규칙은 `#[validate(...)]` 속성에 지정합니다.

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::input(fills = Post)]
#[validate(anyone)]
pub struct StorePost {
    #[validate(required, max_length(255), unique(Post::title))]
    title: String,
    #[validate(required)]
    body: String,
}
```

<!-- Laravel checks each field's rules in the order you write them. To learn more about the rules you may use, check out the [available rules](#rules). -->
Laravel은 작성한 순서대로 각 필드의 규칙을 검사합니다. 사용할 수 있는 규칙은 [available rules](#rules)를 참고하세요.

<!-- `#[validate(anyone)]` says that anyone who can reach the route may submit the form. Every type you validate from a request must say who may submit it. So a handler that validates a type without `anyone`, `authenticated`, or an [`authorize` function](#authorizing-the-request) doesn't compile. To keep the focus on the rules, the rule examples later on this page leave this attribute out, but your own types need it. -->
`#[validate(anyone)]`은 라우트에 접근할 수 있는 누구나 폼을 제출할 수 있다는 뜻입니다. 요청에서 검증하는 모든 타입은 제출 가능한 사용자를 지정해야 합니다. 따라서 `anyone`, `authenticated`, [`authorize` function](#authorizing-the-request)이 없는 타입을 검증하는 핸들러는 컴파일되지 않습니다. 아래 규칙 예제는 규칙에 집중하도록 이 속성을 생략했지만 실제 타입에는 필요합니다.

<!-- A `String` field accepts only text, and a number field such as `u32` accepts only numbers that fit it, so you don't need rules for the type. -->
`String` 필드는 텍스트만 받고 `u32` 같은 숫자 필드는 해당 타입에 들어가는 숫자만 받으므로 타입을 검사하는 규칙은 필요 없습니다.

<a name="handling-the-request"></a>
<!-- ### Handling the request -->
### Handling the request

<!-- Now take a `Valid<T>` argument in your `store` handler. It must be the handler's last argument, because it reads the request's body: -->
이제 `store` 핸들러에서 `Valid<T>` 인수를 받습니다. 요청 본문을 읽으므로 마지막 인수여야 합니다.

```rust
use laravel::model::create;
use laravel::prelude::*;

use crate::models::Post;

pub async fn store(Valid(form): Valid<StorePost>) -> laravel::Result<Redirect> {
    let post = create!(Post { ..form }).await?;

    Ok(redirect!(show, post.id))
}
```

<!-- Your `store` handler only runs when the input fits the struct and passes every rule. If it doesn't, Laravel sends the user back to the form with the errors, and your handler never runs. -->
`store` 핸들러는 입력이 구조체에 맞고 모든 규칙을 통과해야 실행됩니다. 그렇지 않으면 Laravel이 오류와 함께 사용자를 폼으로 돌려보내고 핸들러는 실행하지 않습니다.

<a name="saving-the-input-to-a-model"></a>
<!-- `fills = Post` makes `StorePost` a fill struct for the `Post` model. Each of its fields fills the `Post` column of the same name, and `..form` at the end of `create!` copies the fields into the new post. A fill struct also lists the only columns a request may write. Laravel ignores any submitted field that the struct doesn't declare, so a user can't add `is_admin=1` to the form and change a column you never showed them. To learn more, check out the models guide's section on [fill structs](models.md#fill-structs). -->
`fills = Post`는 `StorePost`를 `Post` 모델의 fill 구조체로 만듭니다. 각 필드는 이름이 같은 `Post` 컬럼을 채우며 `create!` 끝의 `..form`은 새 게시물로 필드를 복사합니다. fill 구조체는 요청이 쓸 수 있는 컬럼만 나열하는 역할도 합니다. Laravel은 구조체에 선언되지 않은 제출 필드를 무시하므로 사용자가 폼에 `is_admin=1`을 추가해 노출하지 않은 컬럼을 바꿀 수 없습니다. 자세한 내용은 모델 가이드의 [fill structs](models.md#fill-structs)를 참고하세요.

<a name="reading-the-request-with-the-input"></a>
<!-- `Valid<T>` and `Request` both read the request's body, so a handler can't take both. If your handler needs the request too, take a `ValidRequest<T>` as its last argument instead. It validates `T` as `Valid<T>` does, and its `into_parts` method returns the input and the request. For example, if your `posts` table has an `ip_address` column for moderating spam, this handler records the address each post came from: -->
`Valid<T>`와 `Request`는 모두 요청 본문을 읽으므로 한 핸들러에서 함께 받을 수 없습니다. 요청도 필요하면 마지막 인수로 `ValidRequest<T>`를 받으세요. `Valid<T>`처럼 `T`를 검증하며 `into_parts`는 입력과 요청을 반환합니다. 예를 들어 스팸 관리를 위해 `posts` 테이블에 `ip_address` 컬럼이 있다면 다음 핸들러는 각 게시물을 보낸 주소를 기록합니다.

```rust
use laravel::validation::ValidRequest;

pub async fn store(input: ValidRequest<StorePost>) -> laravel::Result<Redirect> {
    let (form, request) = input.into_parts();

    let post = create!(Post { ip_address: request.ip().to_string(), ..form }).await?;

    Ok(redirect!(show, post.id))
}
```

<!-- If you only need to read the input, you don't need `into_parts`. You may read the input's fields through the `ValidRequest` itself, as in `input.title`, and its `request` method returns the request. -->
입력을 읽기만 한다면 `into_parts`가 필요 없습니다. `input.title`처럼 `ValidRequest` 자체에서 입력 필드를 읽을 수 있고 `request` 메서드는 요청을 반환합니다.

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty, such as the date a post should be published, declare the field as an `Option`. Laravel's default `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field receives `null` as `None`. If the user does fill in the field, the field's other rules still check the value: -->
게시물 발행일처럼 사용자가 비워 둘 수 있는 필드는 `Option`으로 선언합니다. Laravel의 기본 `TrimStrings`, `ConvertEmptyStringsToNull` [middleware](middleware.md)는 유효성 검증 전에 빈 텍스트를 `null`로 바꾸며, `Option` 필드는 `null`을 `None`으로 받습니다. 사용자가 값을 입력하면 해당 필드의 다른 규칙은 여전히 값을 검사합니다.

```rust
#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(date)]
    publish_on: Option<laravel::time::civil::Date>,
}
```

<!-- Ordinary rules, such as `max_length` and `date`, skip missing fields and blank strings. They skip `null` only on nullable fields, such as an `Option`. Add `required` when an empty value should fail. -->
`max_length`, `date` 같은 일반 규칙은 누락된 필드와 빈 문자열을 건너뜁니다. `null`은 `Option`처럼 nullable 필드에서만 건너뜁니다. 빈 값이 실패해야 한다면 `required`를 추가합니다.

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- An `Option` field can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field typically means "keep the current value", and `null` means "clear it". -->
`Option` 필드는 요청에서 생략한 필드와 빈 값으로 보낸 필드를 구분하지 못합니다. HTML 폼은 모든 필드를 보내므로 보통 문제가 없습니다. JSON `PATCH` 요청이나 변경분만 보내는 Inertia 폼은 수정하지 않은 필드를 생략합니다. 이 경우 누락은 보통 현재 값 유지, `null`은 값 지우기를 뜻합니다.

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and validation skips all of its rules, `required` included. A field the request sends is `Sometimes::Present`, and its rules run as usual: -->
그런 필드는 `Sometimes<T>`로 선언합니다. 요청에서 생략한 필드는 `Sometimes::Missing`이며 `required`를 포함한 모든 규칙을 건너뜁니다. 전송한 필드는 `Sometimes::Present`이며 평소처럼 규칙을 실행합니다.

```rust
use laravel::validation::Sometimes;

#[laravel::input]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required, max_length(255))]
    pub name: Sometimes<String>,
    #[validate(max_length(1000))]
    pub bio: Sometimes<Option<String>>,
}
```

| 요청 | `name` | `bio` |
| --- | --- | --- |
| 두 필드 모두 생략 | `Missing` | `Missing` |
| `name`을 `"Taylor"`로 전송 | `Present("Taylor")` | `Missing` |
| `bio`를 `null` 또는 빈 값으로 전송 | `Missing` | `Present(None)` |
| `name`을 `null` 또는 빈 값으로 전송 | 실패: "The name field is required." | `Missing` |

<!-- So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does. -->
따라서 `Sometimes` 필드의 `required`는 전송했다면 비어 있으면 안 된다는 뜻입니다. 전송한 `Sometimes<String>` 필드는 `required`가 없어도 텍스트여야 합니다. 전송한 필드에 빈 값을 허용하려면 `bio`처럼 `Sometimes<Option<String>>`으로 선언합니다.

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. When you save a [fill struct](#saving-the-input-to-a-model) to a model, Laravel skips every `Missing` field, so those columns keep their current values. To learn more, check out the models guide's section on [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends). -->
핸들러에서는 필드를 패턴 매칭하거나 헬퍼를 사용합니다. `present()`는 전송한 값을 `Option`으로 반환하고 `is_missing()`은 생략 여부, `is_null()`은 `Sometimes<Option<T>>`가 빈 값으로 전송됐는지 알려 줍니다. [fill struct](#saving-the-input-to-a-model)를 모델에 저장할 때 Laravel은 모든 `Missing` 필드를 건너뛰어 현재 컬럼 값을 유지합니다. 자세한 내용은 [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends)를 참고하세요.

<a name="enum-and-id-fields"></a>
<!-- ### Enum and ID fields -->
### Enum and ID fields

<!-- A form often offers a fixed set of choices, such as whether a new post is a draft or published right away. To accept one of those choices, declare the field as your own enum and derive `Enum` for it, as you would for an [enum column](models.md#enum-columns). The field then accepts only the variants' Serde names, so with `#[serde(rename_all = "snake_case")]`, `visibility=published` decodes to `Visibility::Published` and `visibility=archived` fails validation: -->
폼은 새 게시물을 초안으로 둘지 바로 발행할지처럼 고정된 선택지를 제공하는 경우가 많습니다. 이를 받으려면 필드를 직접 만든 열거형으로 선언하고 [enum column](models.md#enum-columns)처럼 `Enum`을 파생합니다. 필드는 변형의 Serde 이름만 받으므로 `#[serde(rename_all = "snake_case")]`이면 `visibility=published`는 `Visibility::Published`로 디코딩되고 `visibility=archived`는 검증에 실패합니다.

```rust
use laravel::prelude::*;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Visibility {
    Draft,
    Published,
}

#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255))]
    title: String,
    visibility: Visibility,
}
```

<!-- Rules such as `one_of` and `distinct` compare a variant by its Serde name, so write `one_of("draft")` rather than the variant's Rust name. -->
`one_of`, `distinct` 같은 규칙은 Serde 이름으로 변형을 비교하므로 Rust의 변형 이름 대신 `one_of("draft")`로 작성합니다.

<!-- Some applications wrap IDs in their own types, so a `CategoryId` can't be passed where a `UserId` belongs. Derive `Newtype` for such a wrapper, and the field accepts and validates the same input as the type it wraps: -->
일부 애플리케이션은 ID를 별도 타입으로 감싸 `UserId` 자리에 `CategoryId`를 전달하지 못하게 합니다. 이런 래퍼에 `Newtype`을 파생하면 필드는 내부 타입과 같은 입력을 받고 검증합니다.

```rust
#[derive(Clone, Copy, Debug, Deserialize, Newtype)]
pub struct CategoryId(i64);

#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(min_value(1))]
    category_id: CategoryId,
}
```

<a name="transforming-input-fields"></a>
<!-- ### Transforming input fields -->
### Transforming input fields

<!-- Sometimes you'll want to normalize a field's casing before you validate or store it, such as lowercasing email addresses so database unique indexes match regardless of how the user typed them, or uppercasing country and coupon codes. You may add `#[transform(lowercase)]` or `#[transform(uppercase)]` to any string field on an input or query struct: -->
검증하거나 저장하기 전에 필드의 대소문자를 정규화하고 싶을 때가 있습니다. 이메일 주소를 소문자로 바꿔 사용자 입력 방식에 관계없이 데이터베이스 고유 인덱스가 일치하게 하거나 국가·쿠폰 코드를 대문자로 바꾸는 경우입니다. 입력 또는 쿼리 구조체의 문자열 필드에 `#[transform(lowercase)]`나 `#[transform(uppercase)]`를 추가할 수 있습니다.

```rust
use laravel::prelude::*;

use crate::models::User;

#[laravel::input(fills = User)]
#[validate(anyone)]
pub struct RegisterUser {
    #[validate(required, max_length(255))]
    name: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email))]
    email: String,
    #[transform(uppercase)]
    #[validate(required, min_length(2), max_length(2))]
    country: String,
}
```

<!-- Laravel runs `#[transform(..)]` as soon as the request binds into the struct, before validation rules, dynamic `rules` hooks, and your handler see the value. If a user submits `Taylor@Example.com`, the `unique` rule queries the database for `taylor@example.com`, and your handler receives `taylor@example.com`. When a browser form fails validation, old input keeps what the user originally typed. -->
Laravel은 요청이 구조체에 바인딩되자마자 `#[transform(..)]`을 실행하므로 유효성 검증 규칙, 동적 `rules` 훅, 핸들러는 변환된 값을 봅니다. `Taylor@Example.com`을 제출하면 `unique` 규칙은 `taylor@example.com`으로 조회하며 핸들러도 `taylor@example.com`을 받습니다. 브라우저 폼 검증이 실패하면 이전 입력에는 사용자가 처음 입력한 값을 유지합니다.

<!-- `#[transform(..)]` works on `String` fields, `Newtype` wrappers around `String`, and `Option`, `Sometimes`, `Box`, `Vec`, set, and map fields that hold strings. It applies across `Valid<T>`, `ValidRequest<T>`, `request.parse()`, `request.json()`, and `Query<T>`. To transform a field across every request regardless of which struct binds it, use a middleware with [`transform_input`](requests.md#transforming-input) instead. -->
`#[transform(..)]`은 `String`, `String`을 감싼 `Newtype`, 문자열을 담는 `Option`, `Sometimes`, `Box`, `Vec`, 집합, 맵 필드에서 동작합니다. `Valid<T>`, `ValidRequest<T>`, `request.parse()`, `request.json()`, `Query<T>`에 모두 적용됩니다. 바인딩하는 구조체와 관계없이 모든 요청에서 필드를 변환하려면 [`transform_input`](requests.md#transforming-input)을 사용하는 미들웨어를 쓰세요.

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you'll want to stop checking a field after its first failure, such as to skip a database query for a title that's already too long. To do so, add `bail` to the field's rules. In this example, if the title is longer than 255 characters, the `unique` rule never queries the database: -->
이미 너무 긴 제목에 대해 데이터베이스 쿼리를 생략하는 것처럼 필드의 첫 실패 후 검사를 중단하고 싶을 수 있습니다. 필드 규칙에 `bail`을 추가하세요. 다음 예제에서 제목이 255자를 초과하면 `unique` 규칙은 데이터베이스를 조회하지 않습니다.

```rust
#[validate(bail, required, max_length(255), unique(Post::title))]
title: String,
```

<!-- `bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `required` fails, Laravel skips the rest of that field's rules even without `bail`. -->
`bail`은 해당 필드만 중단합니다. 다른 필드는 계속 검증하므로 사용자는 수정이 필요한 모든 필드를 볼 수 있습니다. `required` 같은 [presence rule](#presence-and-acceptance)이 실패하면 `bail`이 없어도 그 필드의 나머지 규칙을 건너뜁니다.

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

<!-- #### MiniJinja -->
#### MiniJinja

<!-- When rendering server-side templates with MiniJinja, Laravel flashes the errors and the submitted input to the session for the next request. Use `error` to read a field's first error and `old` to fill the field back in with what the user typed, passing a default value as the second argument for the initial render: -->
MiniJinja로 서버 측 템플릿을 렌더링하면 Laravel이 다음 요청을 위해 오류와 제출 입력을 세션에 플래시 저장합니다. `error`로 필드의 첫 오류를 읽고 `old`로 사용자가 입력한 값을 채웁니다. 첫 렌더링의 기본값은 두 번째 인수로 전달합니다.

```html
<!-- resources/views/posts/create.html -->

<label for="title">Title</label>
<input id="title" name="title" value="{{ old('title', '') }}">

{% if error('title') %}
    <p class="error">{{ error('title') }}</p>
{% endif %}
```

<!-- Your views also receive every error in an `errors` map, keyed by field, so `errors.title` holds all of the title's messages. To list every message above the form, loop over the map: -->
뷰는 필드별 `errors` 맵으로 모든 오류도 받으므로 `errors.title`에는 제목의 모든 메시지가 있습니다. 폼 위에 전체 메시지를 나열하려면 맵을 순회합니다.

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

<!-- To see a complete form that shows its errors, check out the templates guide's section on [validation errors and old input](templates.md#validation-errors-and-old-input). -->
오류를 표시하는 전체 폼 예제는 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input)을 참고하세요.

<!-- If you need old input in a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths, such as `author.name`, and returns `None` when the field wasn't submitted or isn't that type. -->
핸들러에서 이전 입력이 필요하면 [`request.old::<String>("title")`](requests.md#old-input)로 지정한 타입의 제출 값을 받을 수 있습니다. `author.name` 같은 점 경로를 지원하며 필드가 제출되지 않았거나 해당 타입이 아니면 `None`을 반환합니다.

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-fields) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
이전 입력에는 비밀번호나 업로드 파일이 포함되지 않으므로 사용자가 다시 입력해야 합니다. Laravel은 검증된 타입의 모든 [`Password`](hashing.md#password-fields) 필드와 이름이 `password`, `password_confirmation`, `current_password`인 필드를 제외합니다. 다른 필드도 세션에서 제외하려면 [`dont_flash`](errors.md#keeping-input-out-of-old-input)로 나열합니다.

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, name each form on its input type to keep its errors apart: -->
로그인 폼과 가입 폼에 모두 `email`이 있는 경우처럼 한 페이지의 두 폼이 같은 필드를 쓰면 입력 타입에서 각 폼에 이름을 붙여 오류를 구분합니다.

```rust
use laravel::hash::Password;

#[laravel::input]
#[validate(anyone, form = "login")]
pub struct Login {
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    password: Password,
}
```

<!-- #### Inertia -->
#### Inertia

<!-- Inertia pages receive a named form's errors under its name, such as `errors.login.email`. Pass `errorBag` to `<Form>` so its `errors` render prop is scoped to that form automatically: -->
Inertia 페이지는 `errors.login.email`처럼 폼 이름 아래에서 오류를 받습니다. `<Form>`에 `errorBag`을 전달하면 `errors` render prop이 자동으로 해당 폼 범위로 제한됩니다.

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

<!-- #### MiniJinja -->
#### MiniJinja

<!-- In a MiniJinja template, pass the form's name to `error` to read that form's messages. The `errors` map only holds the errors of forms without a name: -->
MiniJinja 템플릿에서는 `error`에 폼 이름을 전달해 해당 폼의 메시지를 읽습니다. `errors` 맵에는 이름이 없는 폼의 오류만 있습니다.

```html
{% if error("email", form="login") %}
    <p class="error">{{ error("email", form="login") }}</p>
{% endif %}
```

<!-- Every named form's errors are also in `form_errors`, keyed by form name. Use `form_errors.login` to list all errors for the `login` form, or `form_errors.login.email` to list one field's messages: -->
이름이 있는 모든 폼의 오류는 폼 이름을 키로 하는 `form_errors`에도 있습니다. `form_errors.login`으로 `login` 폼 전체 오류를, `form_errors.login.email`로 한 필드의 메시지를 나열합니다.

```html
{% if form_errors.login %}
    <ul class="errors">
        {% for field, messages in form_errors.login|items %}
            {% for message in messages %}
                <li>{{ message }}</li>
            {% endfor %}
        {% endfor %}
    </ul>
{% endif %}
```

<!-- #### Scoping handler errors -->
#### Scoping handler errors

<!-- Errors that your handler returns after validation, such as with [`invalid!`](#adding-errors-after-validation), are automatically scoped to the same named form. For example, because this handler accepts `Valid<Login>`, when `auth.attempt` rejects invalid credentials, the error appears under `errors.login.email` in Inertia pages and `error("email", form="login")` in MiniJinja templates: -->
[`invalid!`](#adding-errors-after-validation)처럼 검증 후 핸들러가 반환하는 오류도 자동으로 같은 이름의 폼에 속합니다. 예를 들어 다음 핸들러는 `Valid<Login>`을 받으므로 `auth.attempt`가 잘못된 자격 증명을 거부하면 Inertia에서는 `errors.login.email`, MiniJinja에서는 `error("email", form="login")`에 오류가 나타납니다.

```rust
use laravel::auth::Auth;
use laravel::prelude::*;

pub async fn login(
    auth: Auth<User>,
    Valid(form): Valid<Login>,
) -> laravel::Result<Redirect> {
    auth.attempt(&form.email, &form.password).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}
```

<!-- When several forms on a page submit the same input type, such as a reply form under each comment, name each form with a hidden `_form` field instead, as in `<input type="hidden" name="_form" value="reply-7">`. If a request sends a `_form` field for a type that also has a name, Laravel uses the `_form` field's name. -->
댓글마다 있는 답글 폼처럼 같은 입력 타입을 사용하는 여러 폼이 있다면 `<input type="hidden" name="_form" value="reply-7">`처럼 숨겨진 `_form` 필드로 이름을 지정합니다. 타입에도 이름이 있고 요청이 `_form`을 보내면 Laravel은 `_form`의 이름을 사용합니다.

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Sometimes a form needs more than rules. For example, a form that renames a team should check that the user may rename it, and a rule might depend on who's asking. To keep that logic next to the form's rules, rather than in every handler that takes the form, implement `ValidatesRequest` on the input type. -->
폼에는 규칙 외의 로직이 필요할 때도 있습니다. 팀 이름 변경 폼은 사용자의 변경 권한을 확인해야 하며 규칙이 요청자에 따라 달라질 수도 있습니다. 이 로직을 모든 핸들러가 아닌 폼 규칙 옆에 두려면 입력 타입에 `ValidatesRequest`를 구현합니다.

<!-- `ValidatesRequest` has two functions. `authorize` decides who may submit the type, and `rules` adds rules that depend on the request. `Valid<T>` runs both before your handler. Say each `User` has an `is_admin` flag and an `is_premium` plan. Only admins may rename their team, and premium teams get longer names: -->
`ValidatesRequest`에는 두 함수가 있습니다. `authorize`는 제출 권한을 결정하고 `rules`는 요청에 따라 달라지는 규칙을 추가합니다. `Valid<T>`는 핸들러보다 먼저 두 함수를 실행합니다. 각 `User`에 `is_admin` 플래그와 `is_premium` 요금제가 있다고 가정하면 관리자만 팀 이름을 바꿀 수 있고 프리미엄 팀에는 더 긴 이름을 허용합니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

#[laravel::input]
pub struct UpdateTeam {
    #[validate(required, max_length(255))]
    name: String,
}

impl ValidatesRequest for UpdateTeam {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        let admin = request
            .user::<User>()
            .await?
            .is_some_and(|user| user.is_admin);

        Ok(admin)
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let premium = request
            .user::<User>()
            .await?
            .is_some_and(|user| user.is_premium);

        Ok(rules.field("name", [Rule::max_length(if premium { 255 } else { 50 })]))
    }
}

pub async fn update(Valid(team): Valid<UpdateTeam>) -> laravel::Result<Redirect> {
    // Only admins get here, with a name that fits their plan...

    Ok(Redirect::back())
}
```

<!-- `authorize` is required, and `rules` is optional. If you leave out `rules`, Laravel validates with the rules declared on the struct's fields. When you do write `rules`, its `rules` argument already holds the rules declared on the struct. Calling `rules.field("name", ..)` adds more rules to the `name` field rather than replacing the ones it has. So in this example, a team's name must still pass `required` and `max_length(255)` from the struct, and then the limit for the user's plan. -->
`authorize`는 필수이고 `rules`는 선택 사항입니다. `rules`를 생략하면 구조체 필드에 선언한 규칙으로 검증합니다. `rules`를 작성하면 `rules` 인수에 구조체의 규칙이 이미 들어 있습니다. `rules.field("name", ..)`은 기존 규칙을 대체하지 않고 `name` 필드에 추가합니다. 따라서 이 예제의 팀 이름은 구조체의 `required`, `max_length(255)`와 사용자 요금제 제한을 모두 통과해야 합니다.

<!-- Only the struct your handler validates needs `ValidatesRequest`. A [nested struct](#nested-objects) or [list item](#validating-lists) always uses the rules declared on its own fields. For example, if the team form also takes the team's billing address, only `UpdateTeam` implements `ValidatesRequest`. Laravel checks `billing_address` with the rules on `Address`'s fields: -->
`ValidatesRequest`는 핸들러가 검증하는 구조체에만 필요합니다. [nested struct](#nested-objects)나 [list item](#validating-lists)은 자신의 필드 규칙을 항상 사용합니다. 예를 들어 팀 폼이 청구 주소도 받으면 `UpdateTeam`만 `ValidatesRequest`를 구현합니다. Laravel은 `Address` 필드 규칙으로 `billing_address`를 검사합니다.

```rust
#[laravel::input]
pub struct UpdateTeam {
    #[validate(required, max_length(255))]
    name: String,
    billing_address: Address,
}

#[laravel::input]
pub struct Address {
    #[validate(required, max_length(255))]
    street: String,
    #[validate(required)]
    city: String,
}
```

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- `authorize` runs before validation. If it returns `false`, the request fails with a `403` and the message "This action is unauthorized.", and Laravel doesn't validate the input. -->
`authorize`는 검증보다 먼저 실행됩니다. `false`를 반환하면 요청은 `403`과 "This action is unauthorized." 메시지로 실패하며 입력을 검증하지 않습니다.

<!-- To tell the user why you rejected the request, abort with your own message instead of returning `false`: -->
거부 이유를 사용자에게 알리려면 `false` 대신 직접 작성한 메시지로 중단합니다.

```rust
async fn authorize(request: &Request) -> laravel::Result<bool> {
    let admin = request
        .user::<User>()
        .await?
        .is_some_and(|user| user.is_admin);

    if !admin {
        laravel::abort!(403, "Only team admins can rename a team.");
    }

    Ok(true)
}
```

<!-- You may skip writing `authorize` for the two most common answers: -->
가장 흔한 두 가지 경우에는 `authorize`를 직접 작성하지 않아도 됩니다.

<!--
- `#[validate(anyone)]` lets anyone submit the form, such as a contact form or a login form.
- `#[validate(authenticated)]` lets any logged-in user submit it, such as a change-password form. A guest gets the same response as from the [`Authenticate`](authentication.md#redirecting-guests) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]`은 문의 폼이나 로그인 폼처럼 누구나 제출하도록 허용합니다.
- `#[validate(authenticated)]`는 비밀번호 변경 폼처럼 로그인한 사용자 누구나 제출하도록 허용합니다. 게스트는 [`Authenticate`](authentication.md#redirecting-guests) 미들웨어와 같은 응답을 받으며 로그인 페이지로 리다이렉트되거나 JSON 요청에서는 `401`을 받습니다.

```rust
#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
}
```

<!-- If a type needs a `rules` function too, implement `ValidatesRequest` yourself instead of using these attributes. For a form that any logged-in user may submit, have `authorize` return `request.authenticated()`: -->
타입에 `rules`도 필요하면 이러한 속성 대신 `ValidatesRequest`를 직접 구현합니다. 로그인한 사용자가 제출할 수 있는 폼에서는 `authorize`가 `request.authenticated()`를 반환하도록 합니다.

```rust
impl ValidatesRequest for UpdateProfile {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        Ok(request.authenticated().await?)
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        // Add rules that depend on the request...

        Ok(rules)
    }
}
```

<!-- When `authorize` returns `false`, a guest gets a `403` rather than a redirect to your login page. If guests should be sent to log in, attach the [`Authenticate`](authentication.md#protecting-routes) middleware to the form's route. -->
`authorize`가 `false`를 반환하면 게스트는 로그인 페이지 리다이렉트가 아닌 `403`을 받습니다. 로그인으로 보내려면 폼 라우트에 [`Authenticate`](authentication.md#protecting-routes) 미들웨어를 붙입니다.

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, name the policy method instead of writing `authorize`. For each record the method takes, pass `route("...")` with the route parameter that names the record: -->
[policy](authorization.md)가 폼 제출 권한을 결정하면 `authorize`를 작성하는 대신 폴리시 메서드를 지정합니다. 메서드가 받는 각 레코드에 대해 레코드를 가리키는 라우트 파라미터를 `route("...")`로 전달합니다.

```rust
use crate::policies::PostPolicy;

#[laravel::input]
#[validate(authorize(PostPolicy::update, route("post")))]
pub struct UpdatePost {
    #[validate(required, max_length(255))]
    title: String,
}
```

<!-- On a route such as `PUT /posts/{post}`, Laravel finds the post and checks `PostPolicy::update` for the current user. A denial gets the policy's response, such as a `403` with its message. For a method without a record, leave out the arguments, as in `authorize(PostPolicy::create)`. To learn more, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
`PUT /posts/{post}` 같은 라우트에서 Laravel은 게시물을 찾아 현재 사용자에 대해 `PostPolicy::update`를 확인합니다. 거부 시 메시지가 있는 `403` 같은 폴리시 응답을 받습니다. 레코드가 없는 메서드는 `authorize(PostPolicy::create)`처럼 인수를 생략합니다. 자세한 내용은 [authorizing a form](authorization.md#authorizing-a-form)을 참고하세요.

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`, and each `Product` has a `stock` column. An order shouldn't ask for more than the product has in stock. To find the product in your `rules` function, call `request.model` with the route parameter's name: -->
규칙이 URL의 레코드를 필요로 할 때도 있습니다. 고객이 `POST /products/{product}/orders`로 주문하고 각 `Product`에 `stock` 컬럼이 있다고 가정해 보겠습니다. 주문량은 재고를 초과해서는 안 됩니다. `rules`에서 상품을 찾으려면 라우트 파라미터 이름으로 `request.model`을 호출합니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

use crate::models::Product;

#[laravel::input]
pub struct StoreOrder {
    #[validate(required, min_value(1))]
    quantity: u32,
}

impl ValidatesRequest for StoreOrder {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        Ok(request.authenticated().await?)
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let product: Product = request.model("product").await?;

        Ok(rules.field("quantity", [Rule::max_value(product.stock)]))
    }
}
```

<!-- If no product has the ID in the URL, the request gets a `404`. Laravel finds the product once per request, so your handler may also take a `product: Product` argument without another query. -->
URL의 ID에 해당하는 상품이 없으면 `404`를 받습니다. 요청당 한 번만 상품을 조회하므로 핸들러에서 `product: Product`를 받아도 추가 쿼리가 발생하지 않습니다.

<!-- Because Laravel decodes the input into your struct before calling `rules`, you may also inspect fields on `self` when choosing which rules to add. For example, a webhook form might require an HTTPS URL for HTTP webhooks and an identifier for queue webhooks: -->
Laravel은 `rules` 호출 전에 입력을 구조체로 디코딩하므로 추가 규칙을 고를 때 `self` 필드도 확인할 수 있습니다. 예를 들어 웹훅 폼은 HTTP 웹훅에는 HTTPS URL을, 큐 웹훅에는 식별자를 요구할 수 있습니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

#[laravel::input]
pub struct StoreWebhook {
    #[validate(required, one_of("http", "queue"))]
    kind: String,
    #[validate(required)]
    target: String,
}

impl ValidatesRequest for StoreWebhook {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        Ok(request.authenticated().await?)
    }

    async fn rules(&self, _request: &Request, rules: Rules) -> laravel::Result<Rules> {
        if self.kind == "http" {
            Ok(rules.field("target", [Rule::url(["https"])]))
        } else {
            Ok(rules.field("target", [Rule::alpha_dash()]))
        }
    }
}
```

<a name="validating-in-a-handler"></a>
<!-- ## Validating in a handler -->
## Validating in a handler

<!-- Most handlers take `Valid<T>`. If you'd like to decide what happens when validation fails, take the `Request` instead and call `request.validate::<T>()`. If you use `?` on its result, Laravel redirects a browser back to the form with the errors and the user's input, and gives an API client a `422` JSON response that lists the errors: -->
대부분의 핸들러는 `Valid<T>`를 받습니다. 검증 실패 시 동작을 직접 정하려면 `Request`를 받아 `request.validate::<T>()`를 호출합니다. 결과에 `?`를 사용하면 브라우저는 오류와 입력을 담아 폼으로 돌아가며 API 클라이언트는 오류 목록의 `422` JSON 응답을 받습니다.

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let form: StorePost = request.validate().await?;

    // Store the post...

    Ok(Redirect::back())
}
```

<!-- To send your own response instead, match on the `ValidationError`. For example, on a page that swaps the form in place without reloading, this handler returns only the form's template fragment. The fragment shows the errors and keeps what the user typed through `with_input`, and the response has a `422` status: -->
직접 응답을 보내려면 `ValidationError`를 매칭합니다. 예를 들어 새로고침 없이 폼을 교체하는 페이지에서는 다음 핸들러처럼 폼 템플릿 조각만 반환할 수 있습니다. 조각은 오류를 표시하고 `with_input`으로 입력을 유지하며 응답 상태는 `422`입니다.

```rust
use laravel::prelude::*;
use laravel::validation::ValidationError;

pub async fn store(request: Request) -> laravel::Result<Response> {
    let form = match request.validate::<StorePost>().await {
        Ok(form) => form,
        Err(ValidationError::Invalid(errors)) => {
            return Ok(view("posts.create", data! {})
                .with_errors(errors)
                .with_input(&request)
                .fragment("form")
                .with_status(StatusCode::UNPROCESSABLE_ENTITY)
                .into_response());
        }
        Err(ValidationError::Failed(error)) => return Err(error),
    };

    // Store the post...

    Ok(redirect!(index).into_response())
}
```

<!-- `ValidationError::Invalid` holds the field errors. `ValidationError::Failed` holds an error that stopped validation, such as a database outage in a [`unique` rule](#database-records). Return it with `?` so that your error handler reports it. -->
`ValidationError::Invalid`에는 필드 오류가 들어갑니다. `ValidationError::Failed`에는 [`unique` rule](#database-records)의 데이터베이스 중단 같은 검증을 멈춘 오류가 들어갑니다. 오류 핸들러가 보고하도록 `?`로 반환하세요.

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Rules check one field at a time, so they can't express every piece of your application's business logic. For example, whether a hotel room is free depends on both of the dates a guest picked and on the bookings already in your database. -->
규칙은 한 번에 한 필드를 검사하므로 모든 비즈니스 로직을 표현할 수는 없습니다. 예를 들어 호텔 객실의 가용 여부는 손님이 고른 두 날짜와 데이터베이스의 기존 예약에 모두 의존합니다.

<!-- For checks like that, validate what the rules can, then do the rest in your handler. If the input fails your check, return an error for the field with `invalid!`. The user gets the same response as a failed validation: a redirect back to the form with the errors and the user's input, or a `422` JSON response for an API client: -->
그런 검사는 규칙으로 할 수 있는 부분을 먼저 검증한 뒤 나머지를 핸들러에서 처리합니다. 검사에 실패하면 `invalid!`로 필드 오류를 반환합니다. 검증 실패와 마찬가지로 오류와 입력을 담아 폼으로 돌아가거나 API 클라이언트에는 `422` JSON 응답을 보냅니다.

```rust
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;

use crate::models::{Booking, Room};

#[laravel::input]
#[validate(authenticated)]
pub struct StoreBooking {
    #[validate(required, exists(Room::id))]
    room_id: i64,
    #[validate(required, label = "arrival date")]
    starts_on: Date,
    #[validate(required, after(starts_on), label = "departure date")]
    ends_on: Date,
}

pub async fn store(Valid(form): Valid<StoreBooking>) -> laravel::Result<Redirect> {
    let taken = Booking::query()
        .filter(Booking::room_id.eq(form.room_id))
        .filter(Booking::starts_on.lt(form.ends_on))
        .filter(Booking::ends_on.gt(form.starts_on))
        .exists()
        .await?;

    if taken {
        invalid!(starts_on => "The room is already booked for some of those dates.");
    }

    // Store the booking...

    Ok(redirect!(bookings::index))
}
```

<!-- To add an error to a nested field with `invalid!`, write the field's path in "dot" notation, either as a quoted literal such as `"items.0.quantity"` or a string expression such as `format!("items.{index}.quantity")`. To give a field several messages, pass a list: -->
`invalid!`로 중첩 필드 오류를 추가하려면 `"items.0.quantity"` 같은 문자열 리터럴이나 `format!("items.{index}.quantity")` 같은 문자열 표현식으로 점 경로를 작성합니다. 필드에 여러 메시지를 지정하려면 목록을 전달합니다.

```rust
invalid!(
    password => ["The password is too common.", "The password appeared in a data breach."],
    "items.0.quantity" => "Only 3 are left in stock.",
    format!("members.{index}.user_id") => "This user is already a member.",
);
```

<!-- If you'd like to collect errors as you go, build an `InvalidInput` and call `add` with a field's name and a message for each problem you find. When you return the errors from a handler, Laravel redirects the user back to the form with every error you added, or gives an API client a `422` JSON response that lists them. -->
검사하며 오류를 모으려면 `InvalidInput`을 만들어 발견한 문제마다 필드 이름과 메시지로 `add`를 호출합니다. 핸들러가 오류를 반환하면 모든 오류를 담아 폼으로 돌려보내거나 API 클라이언트에 오류 목록의 `422` JSON 응답을 보냅니다.

<!-- For example, this handler checks each item of an order against the stock of its product: -->
예를 들어 다음 핸들러는 주문의 각 항목을 해당 상품 재고와 비교합니다.

```rust
use laravel::validation::InvalidInput;

use crate::models::Product;

pub async fn store(Valid(order): Valid<StoreOrder>) -> laravel::Result<Redirect> {
    let mut errors = InvalidInput::new();

    for (index, item) in order.items.iter().enumerate() {
        let product = Product::find_or_fail(item.product_id).await?;

        if i64::from(item.quantity) > product.stock {
            errors.add(
                format!("items.{index}.quantity"),
                format!("Only {} are left in stock.", product.stock),
            );
        }
    }

    if !errors.is_empty() {
        return Err(errors.into());
    }

    // Store the order...

    Ok(redirect!(orders::index))
}
```

<!-- To send the user somewhere other than back to the form, such as to their cart, redirect with the errors yourself: -->
폼 대신 장바구니 같은 다른 곳으로 보내려면 오류를 담아 직접 리다이렉트합니다.

```rust
return Ok(redirect!(cart::show).with_errors(errors));
```

<!-- On a page with [several forms](#pages-with-several-forms), errors you add are automatically scoped to the same form as validation errors. Laravel uses the submitted `_form` name when present, or falls back to the type's `#[validate(form = "...")]` name. This applies whether you return the errors directly or attach them to a redirect or view. To target a different form instead, call `errors.for_form("register")`. -->
[several forms](#pages-with-several-forms)가 있는 페이지에서 추가한 오류는 검증 오류와 같은 폼 범위에 자동으로 속합니다. 제출된 `_form` 이름이 있으면 사용하고 없으면 타입의 `#[validate(form = "...")]` 이름을 사용합니다. 오류를 직접 반환하거나 리다이렉트·뷰에 붙이는 경우 모두 적용됩니다. 다른 폼을 대상으로 하려면 `errors.for_form("register")`를 호출합니다.

<a name="validating-outside-a-request"></a>
<!-- ## Validating outside a request -->
## Validating outside a request

<!-- Sometimes you'll need to check data that didn't come from a request, such as each row of a CSV file that a console command imports. Derive `Validate` on a struct to declare the row's rules, build the struct, and call `validate`: -->
콘솔 명령어가 가져오는 CSV의 각 행처럼 요청 외부의 데이터를 검사해야 할 수도 있습니다. 구조체에 `Validate`를 파생해 행 규칙을 선언한 뒤 구조체를 만들고 `validate`를 호출합니다.

```rust
use laravel::validation::{Validate, ValidationError};

#[derive(Validate)]
struct ImportedPost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(required)]
    body: String,
}

pub async fn import_row(row: &[String]) -> laravel::Result<()> {
    let post = ImportedPost {
        title: row[0].clone(),
        body: row[1].clone(),
    };

    match post.validate().await {
        Ok(()) => {
            // Store the post...
        }
        Err(ValidationError::Invalid(errors)) => {
            for (field, messages) in errors.errors() {
                for message in messages {
                    println!("{field}: {message}");
                }
            }
        }
        Err(ValidationError::Failed(error)) => return Err(error),
    }

    Ok(())
}
```

<!-- `validate` checks the struct's fields as any other `Validate` struct does. Inside a handler returning `laravel::Result`, you may propagate `post.validate().await?` directly with `?`, and Laravel turns `ValidationError::Invalid` into a `422` JSON response for API requests or a redirect back with the errors for browser requests. Derive `Fill` alongside `Validate` with `#[fills(Post)]` to pass the validated struct straight to `create!` or `update!`: -->
`validate`는 다른 `Validate` 구조체처럼 필드를 검사합니다. `laravel::Result` 핸들러에서는 `post.validate().await?`를 `?`로 바로 전파할 수 있습니다. Laravel은 `ValidationError::Invalid`를 API 요청에는 `422` JSON, 브라우저 요청에는 오류를 담은 리다이렉트로 변환합니다. 검증한 구조체를 `create!`나 `update!`에 바로 전달하려면 `Validate`와 함께 `Fill`을 파생하고 `#[fills(Post)]`를 지정합니다.

```rust
use laravel::model::{Fill, create};
use laravel::prelude::*;
use laravel::validation::Validate;

use crate::models::{Post, User};

#[derive(Validate, Fill)]
#[fills(Post)]
struct ImportedPost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(required)]
    body: String,
}

pub async fn import(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let input = ImportedPost {
        title: "Imported post".into(),
        body: "Post contents...".into(),
    };

    input.validate().await?;

    let post = create!(Post { user: &user, ..input }).await?;

    Ok(redirect!(posts::show, &post))
}
```

<!-- To learn more about `Fill` structs, check out the models guide's section on [fill structs](models.md#fill-structs). -->
`Fill` 구조체의 자세한 내용은 모델 가이드의 [fill structs](models.md#fill-structs)를 참고하세요.

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
목록 페이지는 `/issues?priority=high&assignee=7`처럼 쿼리 문자열에서 필터를 읽는 경우가 많습니다. 사용자가 URL을 북마크하고 공유하므로 더는 유효하지 않은 필터 값이 들어올 수 있습니다. 북마크로 열면 오류를 표시할 이전 폼 페이지가 없어 뒤로 리다이렉트해도 도움이 되지 않습니다. 잘못된 필터를 빼고 목록을 보여 주는 편이 낫습니다.

<!-- Mark your filter struct with `#[laravel::query]` and extract it with `Query<T>`. Every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`) is lenient: if a parameter is blank, doesn't decode (such as an unknown enum value or `assignee=abc` for an `i64`), or fails its `#[validate(..)]` rules, Laravel drops that field and uses its fallback while keeping the rest: -->
필터 구조체에 `#[laravel::query]`를 붙이고 `Query<T>`로 추출합니다. 대체값(`Option<T>`, `#[default]`, `#[default = value]`)이 있는 필드는 관대하게 처리합니다. 파라미터가 비거나 디코딩되지 않거나(알 수 없는 열거형 값 또는 `i64`의 `assignee=abc`) `#[validate(..)]` 규칙을 실패하면 해당 필드만 버리고 대체값을 쓰며 나머지는 유지합니다.

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

#[derive(Deserialize, Serialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    High,
}

#[laravel::query]
#[derive(Serialize)]
pub struct IssueFilters {
    priority: Option<Priority>,
    assignee: Option<i64>,
    #[default]
    #[validate(max_length(100))]
    q: String,
    #[default = 1]
    #[validate(min_value(1))]
    page: u32,
    #[default]
    labels: Vec<i64>,
}

pub async fn index(Query(filters): Query<IssueFilters>) -> Page {
    // Query the issues that match the filters...

    inertia::render("Issues/Index", props! { filters })
}
```

<!-- `/issues?priority=bogus&assignee=7&page=0` reaches the handler with `priority` as `None`, `assignee` as `Some(7)`, and `page` as `1`. Fields without `Option` or `#[default]` stay required and respond with `400 Bad Request` when missing or invalid. To learn more, check out [query string input](requests.md#query-string-input). -->
`/issues?priority=bogus&assignee=7&page=0`은 `priority`가 `None`, `assignee`가 `Some(7)`, `page`가 `1`인 상태로 핸들러에 도달합니다. `Option`이나 `#[default]`가 없는 필드는 필수이며 누락되거나 잘못되면 `400 Bad Request`로 응답합니다. [query string input](requests.md#query-string-input)을 참고하세요.

<!-- The handler passes the filters back to the page, so the page can show which ones are applied. Inertia sends props to the browser as JSON, so `IssueFilters` and `Priority` also derive `Serialize`. -->
핸들러는 적용 중인 필터를 페이지에서 표시하도록 다시 전달합니다. Inertia는 props를 JSON으로 브라우저에 보내므로 `IssueFilters`와 `Priority`도 `Serialize`를 파생합니다.

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The sections below list every rule Laravel includes, grouped by the kind of value each rule checks. Each section's table shows the rules as you'd write them in a field's `#[validate(...)]` attribute, which is where you'll usually put them: -->
다음 절은 각 규칙이 검사하는 값 종류별로 Laravel의 모든 규칙을 나열합니다. 각 표는 일반적으로 규칙을 두는 위치인 필드의 `#[validate(...)]` 속성에 작성할 형태를 보여 줍니다.

```rust
#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(100))]
    title: String,
    #[validate(required, one_of("draft", "published"))]
    status: String,
}
```

<!-- When you add rules in code instead, such as in a [`rules` function](#adding-rules-from-the-request), each rule has a `Rule` constructor with the same name. A rule that takes several values, such as `one_of`, takes them as an array: -->
[`rules` function](#adding-rules-from-the-request)처럼 코드에서 규칙을 추가할 때는 같은 이름의 `Rule` 생성자를 사용합니다. `one_of`처럼 여러 값을 받는 규칙에는 배열로 전달합니다.

```rust
rules
    .field("title", [Rule::required(), Rule::max_length(100)])
    .field("status", [Rule::required(), Rule::one_of(["draft", "published"])])
```

<!-- Most rules skip missing fields and blank strings. Add `required` to a field that must have a value. -->
대부분의 규칙은 누락된 필드와 빈 문자열을 건너뜁니다. 값이 필수인 필드에는 `required`를 추가하세요.

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

| 속성 | 통과하는 값 |
| --- | --- |
| `string` | 텍스트. `String` 필드는 이미 이 규칙을 갖습니다 |
| `min_length(3)` | 3자 이상의 텍스트 |
| `max_length(255)` | 255자 이하의 텍스트 |
| `one_of("draft", "published")` | 선택지 중 하나 |
| `not_one_of("admin", "root")` | 어느 선택지에도 해당하지 않음 |
| `confirmed` | `password_confirmation` 같은 `<name>_confirmation` 필드와 같음 |
| `same(email)` | 다른 필드와 같음 |
| `different(username)` | 다른 필드와 다름 |
| `alpha` | `José`처럼 모든 언어의 문자만 포함 |
| `alpha_num` | 모든 언어의 문자와 숫자 |
| `alpha_dash` | 모든 언어의 문자, 숫자, 대시, 밑줄 |
| `ascii` | ASCII 문자만 포함. `jane_doe` 같은 사용자 이름에는 `alpha_dash`와 함께 사용 |
| `lowercase` | 이미 소문자 |
| `uppercase` | 이미 대문자 |
| `starts_with("+1", "+44")` | 접두사 중 하나로 시작 |
| `ends_with(".jpg", ".png")` | 접미사 중 하나로 끝남 |
| `doesnt_start_with("_")` | 어느 접두사로도 시작하지 않음 |
| `doesnt_end_with(".exe")` | 어느 접미사로도 끝나지 않음 |
| `digits(4)` | 정확히 4자리 숫자 |
| `digits_between(4, 6)` | 4~6자리 숫자 |
| `min_digits(4)` | 4자리 이상 숫자 |
| `max_digits(6)` | 6자리 이하 숫자 |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
길이는 바이트가 아닌 문자 수이며 경계값을 포함합니다.

<a name="numeric-bounds"></a>
<!-- ### Numbers -->
### Numbers

| 속성 | 통과하는 값 |
| --- | --- |
| `min_value(1)` | 1 이상 |
| `max_value(100)` | 100 이하 |
| `between(0.0, 5.0)` | 0 이상 5 이하 |
| `gt(minimum)` | 다른 필드보다 큼 |
| `gte(minimum)` | 다른 필드 이상 |
| `lt(price)` | 다른 필드보다 작음 |
| `lte(price)` | 다른 필드 이하 |
| `decimal(2)` | 정확히 소수 2자리 숫자 |
| `decimal(2, 4)` | 소수 2~4자리 숫자 |
| `multiple_of(12)` | 12의 배수 |

<!-- These rules compare numbers, not text lengths, and they accept numbers sent as text, such as a form's `"12.50"`. For example, this form accepts an order of 1 to 100 items, and an optional rating from 0 to 5: -->
이 규칙은 문자열 길이가 아닌 숫자를 비교하며 폼의 `"12.50"`처럼 텍스트로 전송된 숫자도 받습니다. 예를 들어 다음 폼은 1~100개 항목의 주문과 선택적 0~5 평점을 받습니다.

```rust
#[laravel::input]
pub struct StoreOrder {
    #[validate(required, min_value(1), max_value(100))]
    quantity: u32,
    #[validate(between(0.0, 5.0))]
    rating: Option<f64>,
}
```

<a name="comparing-numeric-fields"></a>
<!-- `gt`, `gte`, `lt`, and `lte` always name another field, never a literal number. Use `min_value`, `max_value`, or `between` for a fixed limit. A comparison fails when the other field is missing, so add `required` to that field if clients must send it: -->
`gt`, `gte`, `lt`, `lte`는 항상 다른 필드 이름을 지정하며 숫자 리터럴을 받지 않습니다. 고정 제한에는 `min_value`, `max_value`, `between`을 사용합니다. 비교할 필드가 없으면 실패하므로 클라이언트가 반드시 보내야 한다면 해당 필드에 `required`를 추가하세요.

```rust
#[laravel::input]
pub struct PriceRange {
    #[validate(required, min_value(0), label = "minimum price")]
    minimum: u64,
    #[validate(required, gte(minimum), label = "maximum price")]
    maximum: u64,
}
```

<a name="decimal-places-and-multiples"></a>
<!-- #### Decimal places and multiples -->
#### Decimal places and multiples

<!-- `decimal` counts the decimal places the user wrote. With `decimal(2)`, `"12.50"` passes, while `"12"`, `"12.5"`, and `"12.500"` fail. Add `min_value(0)` if a price can't be negative: -->
`decimal`은 사용자가 작성한 소수 자릿수를 셉니다. `decimal(2)`에서는 `"12.50"`은 통과하고 `"12"`, `"12.5"`, `"12.500"`은 실패합니다. 가격이 음수일 수 없으면 `min_value(0)`을 추가합니다.

```rust
use laravel::numeric::Decimal;

#[laravel::input]
pub struct StoreProduct {
    #[validate(required, decimal(2), min_value(0))]
    price: Decimal,
    #[validate(required, multiple_of(12))]
    quantity: u32,
}
```

<!-- For money and other exact amounts, use `laravel::numeric::Decimal` rather than `f64`. `Valid<T>` decodes form text and JSON numbers into a `Decimal` without rounding them, and [databases](database.md#decimals) store it exactly. An `f64` field receives an approximate value. -->
금액 등 정확한 수량에는 `f64` 대신 `laravel::numeric::Decimal`을 사용합니다. `Valid<T>`는 폼 텍스트와 JSON 숫자를 반올림하지 않고 `Decimal`로 디코딩하며 [databases](database.md#decimals)는 정확하게 저장합니다. `f64` 필드는 근삿값을 받습니다.

<a name="calendar-dates"></a>
<!-- ### Dates and times -->
### Dates and times

| 속성 | 통과하는 값 |
| --- | --- |
| `date` | `2024-02-29` 같은 실제 달력 날짜 |
| `datetime` | `2024-02-29T09:30:00Z` 같은 UTC 오프셋 포함 타임스탬프 |
| `date_format("%d/%m/%Y")` | 형식 중 하나에 맞는 텍스트 |
| `timezone` | `America/Chicago` 같은 시간대 이름 |
| `after(starts_on)` | 다른 필드의 날짜나 시간 이후 |
| `after_or_equal(starts_on)` | 다른 필드의 날짜나 시간과 같거나 이후 |
| `before(ends_on)` | 다른 필드의 날짜나 시간 이전 |
| `before_or_equal(ends_on)` | 다른 필드의 날짜나 시간과 같거나 이전 |
| `date_equals(starts_on)` | 다른 필드의 날짜나 시간과 같음 |
| `after_today` | 오늘 이후 날짜 |
| `today_or_after` | 오늘 또는 이후 날짜 |
| `before_today` | 오늘 이전 날짜 |
| `today_or_before` | 오늘 또는 이전 날짜 |

<!-- An HTML `<input type="date">` submits a date such as `2024-02-29`. Declare the field as a [`laravel::time::civil::Date`](time.md), and Laravel checks that the value is a real calendar date, as the `date` rule does. Your handler then receives a typed date: -->
HTML `<input type="date">`는 `2024-02-29` 같은 날짜를 제출합니다. 필드를 [`laravel::time::civil::Date`](time.md)로 선언하면 `date` 규칙처럼 실제 달력 날짜인지 검사하며 핸들러는 타입이 있는 날짜를 받습니다.

```rust
use laravel::time::civil::Date;

#[laravel::input]
pub struct StoreBooking {
    #[validate(required, today_or_after, label = "arrival date")]
    starts_on: Date,
    #[validate(required, after_or_equal(starts_on), label = "departure date")]
    ends_on: Date,
}
```

<!-- In this example, a guest may book a stay that starts today or later, and ends on or after the day it starts. Laravel compares dates with today's date in UTC, the time zone its clock uses, so today may already be tomorrow for a user in another part of the world. -->
이 예제에서 손님은 오늘 이후에 시작하고 시작일 당일 또는 이후에 끝나는 숙박을 예약할 수 있습니다. Laravel은 자체 시계의 시간대인 UTC의 오늘 날짜와 비교하므로 다른 지역 사용자에게는 오늘이 이미 내일일 수 있습니다.

<!-- `timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. Declare the field as a `String`, and pass it to `in_tz` when you'd like to show a time in the user's time zone. For example, `laravel::now().in_tz(&form.timezone)?` returns the current time in that zone, as a `ZonedDateTime`. To learn more, check out the dates and time guide's section on [timezones](time.md#timezones). -->
`timezone`은 `America/Chicago`, `UTC` 같은 IANA 시간대 데이터베이스 이름을 받습니다. `String`으로 선언한 필드를 사용자 시간대로 표시할 때 `in_tz`에 전달합니다. 예를 들어 `laravel::now().in_tz(&form.timezone)?`는 그 지역의 현재 시간을 `ZonedDateTime`으로 반환합니다. 자세한 내용은 [timezones](time.md#timezones)를 참고하세요.

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. A [`laravel::time::Timestamp`](time.md) field checks this format on its own, as the `datetime` rule does, and your handler receives the moment in time the value describes. When a rule such as `after` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`datetime`은 `2024-02-29T09:30:00Z`나 `2024-02-29T09:30:00-05:00`처럼 초와 UTC 오프셋이 있는 RFC 3339 타임스탬프를 요구합니다. [`laravel::time::Timestamp`](time.md) 필드는 `datetime`처럼 이 형식을 직접 검사하며 핸들러에는 해당 시점을 전달합니다. `after` 같은 규칙은 적힌 시계 시간이 아닌 실제 시점을 비교합니다. 뉴욕의 9:30은 UTC의 14:30이므로 `2024-02-29T09:30:00-05:00`은 `2024-02-29T10:00:00Z`보다 뒤입니다.

```rust
use laravel::time::Timestamp;

#[laravel::input]
pub struct StoreAppointment {
    #[validate(required, label = "start time")]
    starts_at: Timestamp,
    #[validate(required, after(starts_at), label = "end time")]
    ends_at: Timestamp,
}
```

> [!NOTE]
> HTML `<input type="datetime-local">`은 오프셋 없는 시간을 보내므로 `datetime`을 통과할 수 없습니다. `date_format("%Y-%m-%dT%H:%M")`으로 검증하고 핸들러에서 시간대를 선택하세요.

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `date` and `datetime` rules accept only the standard formats that a browser's date inputs and most APIs send, such as `2024-02-29`. Sometimes dates arrive in another format, such as a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `date_format` instead, with the format you expect, written as a [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) such as `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date`와 `datetime`은 브라우저 날짜 입력과 대부분의 API가 보내는 `2024-02-29` 같은 표준 형식만 받습니다. 텍스트 입력에 생일을 `29/02/2024`로 쓰는 등 다른 형식에는 `date_format`에 `%d/%m/%Y` 같은 [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html)을 지정합니다. 정확히 그 형식의 실제 날짜여야 하므로 `%d/%m/%Y`는 `29/02/2023`과 `1/02/2024`를 모두 거부합니다.

<!-- Since the text isn't in a standard format, declare the field as a `String`, and parse it into a date after validation: -->
표준 형식의 텍스트가 아니므로 필드를 `String`으로 선언하고 검증 후 날짜로 파싱합니다.

```rust
use laravel::time::civil::Date;
use laravel::validation::Valid;

#[laravel::input]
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

<!-- The date comparison rules, such as `after` and `today_or_after`, only understand the standard formats. So to compare a date that arrives in another format, parse it in your handler and compare it there. -->
`after`, `today_or_after` 같은 날짜 비교 규칙은 표준 형식만 이해합니다. 다른 형식으로 들어온 날짜는 핸들러에서 파싱한 후 직접 비교하세요.

<a name="formats"></a>
<!-- ### Formats -->
### Formats

| 속성 | 통과하는 값 |
| --- | --- |
| `email` | 이메일 주소 |
| `url` | `http` 또는 `https` URL |
| `url("https", "wss")` | 지정한 스킴 중 하나의 URL |
| `uuid` | 하이픈으로 구분한 UUID |
| `uuid(7)` | 버전 7 UUID |
| `ulid` | ULID |
| `ip` | IPv4 또는 IPv6 주소 |
| `ipv4` | IPv4 주소 |
| `ipv6` | IPv6 주소 |
| `mac_address` | MAC 주소 |
| `hex_color` | `#1e90ff` 같은 색상 |
| `json` | JSON 텍스트 |
| `base64` | 패딩이 있는 Base64 텍스트 |
| `regex(r"\A[A-Z]{3}\z")` | 패턴과 일치하는 텍스트 |
| `not_regex(r"(?i)admin")` | 패턴과 일치하지 않는 텍스트 |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
예를 들어 다음 폼은 연락처 이메일, 선택적 웹사이트, HTTPS가 필수인 콜백 URL을 검사합니다.

```rust
#[laravel::input]
pub struct UpdateContact {
    #[validate(required, email)]
    email: String,
    #[validate(url)]
    website: Option<String>,
    #[validate(url("https").message("Please enter an HTTPS callback URL."))]
    callback: Option<String>,
}
```

<!-- Most of the time, you don't need the `ip`, `uuid`, or `ulid` rules. Declare the field with the type it holds instead, such as `std::net::IpAddr`, `Ipv4Addr`, or `Ipv6Addr` for an IP address, or `laravel::str::Uuid` or `laravel::str::Ulid` for an ID. Laravel checks the value's format as the matching rule would, and shows the rule's error message when the format is wrong. Your handler then receives the parsed value: -->
대부분 `ip`, `uuid`, `ulid` 규칙은 필요 없습니다. IP에는 `std::net::IpAddr`, `Ipv4Addr`, `Ipv6Addr`, ID에는 `laravel::str::Uuid`, `laravel::str::Ulid`처럼 해당 타입으로 필드를 선언하세요. Laravel은 대응 규칙처럼 형식을 검사하고 잘못되면 그 규칙의 오류 메시지를 보여 줍니다. 핸들러에는 파싱된 값을 전달합니다.

```rust
use std::net::IpAddr;

use laravel::str::Uuid;

#[laravel::input]
pub struct StoreDevice {
    device_id: Uuid,
    address: IpAddr,
}
```

<!-- Use the rules on `String` fields, or to require a UUID version, as in `uuid(7)`. -->
규칙은 `String` 필드나 `uuid(7)`처럼 UUID 버전을 제한할 때 사용합니다.

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value: -->
패턴은 `/` 구분자 없이 [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax)를 사용합니다. 텍스트 어디에서든 일치하므로 전체 값에 맞추려면 `\A`와 `\z` 앵커를 사용합니다.

```rust
#[laravel::input]
pub struct StoreProduct {
    #[validate(required, regex(r"\A[A-Z]{3}-[0-9]{4}\z"))]
    sku: String,
}
```

<!-- Rust's regex syntax doesn't support look-around or backreferences. -->
Rust 정규식 문법은 전후방 탐색이나 역참조를 지원하지 않습니다.

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

| 속성 | 통과하는 값 |
| --- | --- |
| `required` | 존재하고 비어 있지 않음. `0`, `false`는 통과 |
| `filled` | 존재한다면 비어 있지 않음 |
| `present` | 비어 있어도 존재 |
| `missing` | 존재하지 않음. `null`도 실패 |
| `prohibited` | 존재하지 않거나 비어 있음 |
| `accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true` 또는 `"true"` |
| `declined` | `"no"`, `"off"`, `"0"`, `0`, `false` 또는 `"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when another field has a certain value, such as `required_if`, check out [conditional rules](#conditional-rules). -->
빈 값은 `null`, 빈 텍스트, 빈 목록입니다. 다른 규칙과 달리 이 규칙은 누락되거나 빈 필드도 검사하며 실패하면 이후 규칙을 건너뜁니다. 예외는 `prohibited`로, 전송하면 안 되는 필드의 형식도 잘못됐다면 두 오류를 모두 표시합니다. `required_if`처럼 다른 필드 값에 따라 적용되는 규칙은 [conditional rules](#conditional-rules)를 참고하세요.

<!-- Use `accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
약관 동의처럼 반드시 체크해야 하는 체크박스에는 `accepted`를 사용합니다. 브라우저는 체크하지 않은 항목을 보내지 않으므로 선택적 체크박스의 `bool` 필드에는 `#[serde(default)]`를 지정합니다. 없으면 체크하지 않은 항목이 "The newsletter field is required."로 실패합니다.

```rust
use laravel::hash::Password;

#[laravel::input]
pub struct Register {
    #[validate(required, email)]
    email: String,
    #[validate(required, password, confirmed)]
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

<!-- `unique` checks that no row of a table already has the submitted value, such as an email address that's already taken. `exists` checks that some row of a table has the submitted value, such as the ID of a category the user picked. Pass each rule the column of the [model](models.md) to check: -->
`unique`는 이미 사용 중인 이메일처럼 제출한 값이 테이블에 없는지 검사합니다. `exists`는 선택한 카테고리 ID처럼 해당 값이 어떤 행에 존재하는지 검사합니다. 각 규칙에는 검사할 [model](models.md) 컬럼을 전달합니다.

```rust
use crate::models::{Category, Post, Tag};

#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255), unique(Post::slug))]
    slug: String,
    #[validate(required, exists(Category::id))]
    category_id: i64,
    #[validate(bail, max_items(20), each(exists(Tag::id)))]
    tag_ids: Vec<i64>,
}
```

<!-- The rules query the model's table on the model's [database connection](database.md). The field's type must match the column's type, so a `String` field with `exists(Category::id)` doesn't compile. -->
규칙은 모델의 [database connection](database.md)에서 테이블을 조회합니다. 필드와 컬럼의 타입은 같아야 하므로 `String` 필드의 `exists(Category::id)`는 컴파일되지 않습니다.

<!-- For a table without a model, pass the table's name and then the column's name, as in `exists("categories", "id")`. Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
모델이 없는 테이블에는 `exists("categories", "id")`처럼 테이블 이름 다음에 컬럼 이름을 전달합니다. 컬럼을 생략하면 Rust 필드 이름을 쓰므로 `slug`의 `unique("posts")`는 `posts.slug`를 검사합니다. 테이블 이름을 사용하면 항상 기본 연결을 조회합니다.

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
각 규칙은 값 하나를 검사합니다. 목록의 각 ID를 검사하려면 `each(exists(..))`를 사용합니다. 항목마다 쿼리 하나를 실행하므로 `max_items`로 길이를 제한하고 쿼리 전에 너무 긴 목록을 중단하도록 `bail`을 추가하세요.

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL and SQLite compare text exactly. For fields like email addresses, add `#[transform(lowercase)]` to normalize the value before validation and storage, as [Transforming input fields](#transforming-input-fields) describes. -->
비교는 컬럼의 정렬 규칙을 따릅니다. 대소문자를 구분하지 않는 MySQL 컬럼은 `taylor@example.com` 행에서 `Taylor@example.com`을 찾지만 PostgreSQL과 SQLite는 텍스트를 정확히 비교합니다. 이메일 같은 필드에는 [Transforming input fields](#transforming-input-fields)처럼 `#[transform(lowercase)]`를 추가해 검증·저장 전에 정규화합니다.

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `unique` rule reports it as taken. Add `ignore = user` to skip the logged-in user's row: -->
프로필을 수정할 때 현재 이메일은 이미 `users`에 있으므로 단순 `unique`는 사용 중이라고 보고합니다. `ignore = user`를 추가해 로그인한 사용자 행을 건너뜁니다.

```rust
#[laravel::input]
pub struct UpdateProfile {
    #[validate(required, email, unique(User::email, ignore = user))]
    email: String,
}
```

<!-- A page that edits another record has the same problem. On `PUT /teams/{team}`, the team's own row already holds its current name. Add `ignore = route("team")` to skip the team that the URL names: -->
다른 레코드를 수정하는 페이지도 같습니다. `PUT /teams/{team}`에서는 팀 행에 현재 이름이 이미 있습니다. `ignore = route("team")`으로 URL이 지정한 팀을 건너뜁니다.

```rust
use laravel::model::update;
use laravel::prelude::*;

use crate::models::Team;

#[laravel::input(fills = Team)]
#[validate(authenticated)]
pub struct UpdateTeam {
    #[validate(required, unique(Team::name, ignore = route("team")))]
    name: String,
}

// PUT /teams/{team}
pub async fn update(
    mut team: Team,
    Valid(input): Valid<UpdateTeam>,
) -> laravel::Result<Redirect> {
    update!(team { ..input }).await?;

    Ok(Redirect::back())
}
```

<!-- The rule finds the team as a `team: Team` handler argument would, so it also works for a team route that uses a slug. -->
이 규칙은 핸들러의 `team: Team` 인수처럼 팀을 찾으므로 슬러그를 사용하는 팀 라우트에서도 동작합니다.

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or check the record in your handler and return an error with [`invalid!`](#adding-errors-after-validation). -->
`ignore = user`는 세션에서 사용자를 읽으므로 세션이 있는 라우트나 [request guard](authentication.md)가 필요합니다. ID를 다른 곳에서 가져오면 [`rules` function](#adding-rules-from-the-request)에서 `Rule::unique(..).ignore(id)`를 추가하거나 핸들러에서 확인한 후 [`invalid!`](#adding-errors-after-validation)로 오류를 반환합니다.

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, such as categories that haven't been archived. `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). For example, this rule only accepts categories that aren't archived: -->
보관 처리되지 않은 카테고리처럼 일부 행만 고려해야 할 때가 있습니다. `filter`는 `unique`나 `exists`를 [query builder condition](queries.md#conditions)에 맞는 행으로 제한합니다. 예를 들어 다음 규칙은 보관되지 않은 카테고리만 받습니다.

```rust
use crate::models::Category;

#[laravel::input]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, as in `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`, as in `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`filter = Category::active.eq(true) & !Category::hidden.eq(true)`처럼 `&`, `|`, `!`로 조건을 결합합니다. 테이블 이름을 사용할 때는 `exists("categories", "id", filter = col("archived_at").is_null())`처럼 `laravel::db::col`로 조건을 작성합니다.

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues`처럼 [route model binding](models.md#route-model-binding)을 사용하는 라우트에서는 필터가 바인딩된 모델을 필요로 하는 경우가 많습니다. 여기서는 이슈 레이블이 URL의 프로젝트에 속해야 합니다. 컬럼을 프로젝트 키와 비교하려면 조건에 `route::<Project>("project")`를 작성합니다. 규칙은 `{project}`가 가리키는 프로젝트를 찾아 그 키와 컬럼을 비교합니다.

```rust
use laravel::prelude::*;

use crate::models::{Label, Project};

#[laravel::input]
#[validate(authenticated)]
pub struct StoreIssue {
    #[validate(required, max_length(255))]
    title: String,
    #[serde(default)]
    #[validate(
        max_items(10),
        each(exists(Label::id, filter = Label::project_id.eq(route::<Project>("project")))),
    )]
    label_ids: Vec<i64>,
}

// POST /projects/{project}/issues
pub async fn store(
    project: Project,
    Valid(input): Valid<StoreIssue>,
) -> laravel::Result<Redirect> {
    // Create the issue...

    Ok(Redirect::back())
}
```

<!-- A label from another project fails with "The selected label_ids.0 is invalid." -->
다른 프로젝트의 레이블은 "The selected label_ids.0 is invalid."로 실패합니다.

<!-- When a condition needs a route parameter that isn't a model, add the rule in your [`rules` function](#adding-rules-from-the-request). For example, if an invitation's email address must be unique within the team named in the route, read the route parameter and filter `Rule::unique` with it: -->
모델이 아닌 라우트 파라미터가 조건에 필요하면 [`rules` function](#adding-rules-from-the-request)에서 규칙을 추가합니다. 예를 들어 초대 이메일이 라우트가 지정한 팀 안에서 고유해야 한다면 파라미터를 읽어 `Rule::unique`를 필터링합니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules, ValidatesRequest};

use crate::models::Member;

#[laravel::input]
pub struct StoreInvitation {
    #[validate(required, email)]
    email: String,
}

impl ValidatesRequest for StoreInvitation {
    async fn authorize(request: &Request) -> laravel::Result<bool> {
        Ok(request.authenticated().await?)
    }

    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let team: i64 = request
            .route("team")
            .and_then(|id| id.parse().ok())
            .or_abort(404)?;

        Ok(rules.field(
            "email",
            [Rule::unique(Member::email).filter(Member::team_id.eq(team))],
        ))
    }
}
```

<!-- `Rule::unique` and `Rule::exists` return builders so you may chain options such as `ignore` and `filter`. Because a builder has a different type from other rules, combine it with other rules in a tuple rather than an array: -->
`Rule::unique`와 `Rule::exists`는 빌더를 반환하므로 `ignore`, `filter` 같은 옵션을 연결할 수 있습니다. 빌더는 다른 규칙과 타입이 다르므로 배열 대신 튜플로 결합합니다.

```rust
rules.field(
    "email",
    (
        Rule::max_length(255),
        Rule::unique(Member::email).filter(Member::team_id.eq(team)),
    ),
)
```

<a name="passwords"></a>
<!-- ### Passwords -->
### Passwords

<!-- When users choose a new password, such as on your registration and password reset forms, you'll usually want every form to enforce the same complexity requirements. The `password` rule validates a field against your application's default password rules: -->
가입·비밀번호 재설정처럼 새 비밀번호를 고르는 폼에는 보통 같은 복잡도 조건을 적용합니다. `password` 규칙은 애플리케이션의 기본 비밀번호 규칙으로 필드를 검증합니다.

```rust
use laravel::hash::Password;

#[laravel::input]
pub struct ResetPassword {
    #[validate(required, email)]
    email: String,
    #[validate(required, password, confirmed)]
    password: Password,
}
```

<!-- By default, the `password` rule requires at least 8 characters. To customize your application's password requirements in one place, register a `PasswordRule` inside `with_services` in `src/app.rs`: -->
기본 `password` 규칙은 8자 이상을 요구합니다. 비밀번호 요구 사항을 한곳에서 바꾸려면 `src/app.rs`의 `with_services` 안에 `PasswordRule`을 등록합니다.

```rust
use laravel::validation::PasswordRule;

Application::configure()
    .with_services(|app| {
        app.instance(PasswordRule::min(8).letters().mixed_case().numbers());
    })
```

| 메서드 | 요구 사항 |
| --- | --- |
| `PasswordRule::min(8)` | 8자 이상 |
| `max(64)` | 64자 이하 |
| `letters()` | 문자 하나 이상 |
| `mixed_case()` | 대문자와 소문자 각각 하나 이상 |
| `numbers()` | 숫자 하나 이상 |
| `symbols()` | 문장 부호나 공백 같은 기호 하나 이상 |

<!-- If a specific form needs different requirements than your application defaults, such as an admin password requiring 12 characters and a symbol, pass those options directly to the `password` rule: -->
관리자 비밀번호에 12자와 기호를 요구하는 등 특정 폼의 조건이 기본값과 달라야 한다면 `password` 규칙에 옵션을 직접 전달합니다.

```rust
#[validate(required, password(min = 12, symbols), confirmed)]
password: Password,
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `current_password` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`current_password`는 로그인한 사용자의 비밀번호와 일치하는지 확인합니다. 비밀번호나 이메일 주소를 바꾸는 폼에서 사용합니다.

```rust
use laravel::hash::Password;

#[laravel::input]
pub struct UpdatePassword {
    #[validate(required, current_password)]
    current_password: Password,
    #[validate(required, password, confirmed)]
    password: Password,
}
```

<!-- The rule fails with "The password is incorrect." for a wrong password and for a guest. Like `ignore = user`, it reads the user from the session or a [request guard](authentication.md). -->
비밀번호가 잘못됐거나 게스트이면 "The password is incorrect."로 실패합니다. `ignore = user`처럼 세션이나 [request guard](authentication.md)에서 사용자를 읽습니다.

<!-- Declare password fields as `laravel::hash::Password` rather than `String`, as this form does. A `Password` keeps the plain-text password out of your logs, and Laravel never flashes it to the session as old input. To learn more, check out the hashing guide's section on [password fields](hashing.md#password-fields). -->
이 폼처럼 비밀번호 필드는 `String` 대신 `laravel::hash::Password`로 선언합니다. `Password`는 평문 비밀번호가 로그에 남지 않게 하며 이전 입력으로 세션에 플래시 저장하지 않습니다. [password fields](hashing.md#password-fields)를 참고하세요.

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- To validate an [uploaded file](requests.md#files), declare it as an `UploadedFile` field and put the file's rules on the field. Your handler then receives the file in the validated struct, so it may store the file: -->
[uploaded file](requests.md#files)을 검증하려면 `UploadedFile` 필드로 선언하고 파일 규칙을 붙입니다. 핸들러는 검증된 구조체에서 파일을 받아 저장할 수 있습니다.

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(required, image, max_kilobytes(2048))]
    avatar: UploadedFile,
    #[validate(mimes("pdf"), max_kilobytes(10240))]
    resume: Option<UploadedFile>,
}

pub async fn update(Valid(form): Valid<UpdateProfile>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the avatar's path...

    Ok(Redirect::back())
}
```

<!-- Use `Option<UploadedFile>` for an optional file. For an `<input type="file" multiple>` named `photos[]`, use `Vec<UploadedFile>`, and the rules check every file. `min_items` and `max_items` limit how many files the list holds. -->
선택적 파일에는 `Option<UploadedFile>`을 사용합니다. 이름이 `photos[]`인 `<input type="file" multiple>`에는 `Vec<UploadedFile>`을 사용하면 각 파일을 검증합니다. `min_items`, `max_items`는 파일 수를 제한합니다.

| 속성 | 통과하는 필드 |
| --- | --- |
| `file` | 업로드한 파일 |
| `image` | JPEG, PNG, GIF, BMP 또는 WebP 이미지 |
| `mimes("pdf", "video/*")` | `pdf` 같은 확장자 또는 모든 비디오를 나타내는 `video/*` 같은 MIME 타입으로 지정한 형식의 파일 |
| `extensions("csv")` | 파일 이름이 지정한 확장자 중 하나로 끝남 |
| `min_kilobytes(10)` | 10킬로바이트 이상 파일 |
| `max_kilobytes(2048)` | 2,048킬로바이트 이하 파일 |

<!-- `image` and `mimes` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. -->
`image`와 `mimes`는 사용자 지정 이름이 아닌 파일 내용을 검사하므로 이름만 바꾼 텍스트 파일은 `image`에 실패합니다. SVG는 스크립트를 포함할 수 있어 `image`에 실패합니다.

<!-- A text format such as CSV has nothing in its contents that identifies it, so `mimes("csv")` rejects every CSV file. Check those files with `extensions` instead. It only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. -->
CSV 같은 텍스트 형식은 내용만으로 식별할 표식이 없어 `mimes("csv")`는 모든 CSV를 거부합니다. 대신 `extensions`를 사용하세요. 다만 `.csv` 같은 파일명 끝부분만 확인하므로 `contacts.csv`가 실제 CSV인지는 알 수 없습니다.

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size)는 검증 단계가 읽기 전에 너무 큰 폼을 거부하므로 제한값을 가장 큰 `max_kilobytes`보다 높게 설정하세요.

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
다른 필드가 특정 값일 때만 필요한 필드도 있습니다. 배송을 원하면 배송 주소가 필수이고 이때 픽업 지침은 의미가 없습니다. 조건에 해당하지 않을 때 생략할 수 있도록 이런 필드는 `Option`으로 선언합니다.

```rust
#[laravel::input]
pub struct StoreShipment {
    #[validate(required, one_of("ship", "pickup"))]
    delivery: String,
    #[validate(required_if(delivery, "ship"))]
    address: Option<String>,
    #[validate(prohibited_if(delivery, "ship"))]
    pickup_notes: Option<String>,
}
```

| 속성 | 필수이거나 비어 있어야 하는 조건 |
| --- | --- |
| `required_if(delivery, "ship")` | `delivery`가 `ship`이면 필수 |
| `required_unless(delivery, "pickup")` | `delivery`가 `pickup`이 아니면 필수 |
| `required_with(phone, email)` | 필드 중 하나라도 비어 있지 않으면 필수 |
| `required_with_all(phone, email)` | 모든 필드가 비어 있지 않으면 필수 |
| `required_without(phone, email)` | 필드 중 하나라도 비어 있으면 필수 |
| `required_without_all(phone, email)` | 모든 필드가 비어 있으면 필수 |
| `required_if_accepted(terms)` | 필드가 [accepted](#presence-and-acceptance)이면 필수 |
| `required_if_declined(terms)` | 필드가 거절되면 필수 |
| `prohibited_if(delivery, "pickup")` | `delivery`가 `pickup`이면 비어 있어야 함 |
| `prohibited_unless(delivery, "ship")` | `delivery`가 `ship`이 아니면 비어 있어야 함 |
| `prohibited_if_accepted(terms)` | 필드가 수락되면 비어 있어야 함 |
| `prohibited_if_declined(terms)` | 필드가 거절되면 비어 있어야 함 |
| `prohibits(phone, email)` | 이 필드가 비어 있지 않으면 다른 필드는 비어 있어야 함 |
| `accepted_if(delivery, "ship")` | `delivery`가 `ship`이면 수락되어야 함 |
| `declined_if(delivery, "ship")` | `delivery`가 `ship`이면 거절되어야 함 |

<!-- To check whether a field was submitted regardless of its value, use `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, or `missing_with_all`. -->
값과 관계없이 제출 여부를 확인하려면 `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, `missing_with_all`을 사용합니다.

<!-- The field a conditional rule names belongs to the same struct as the rule. So when a form sends a list of addresses, each address checks its own country. In this example, an address in the US must have a state, while an address in Canada doesn't need one: -->
조건부 규칙이 지정하는 필드는 규칙과 같은 구조체에 속합니다. 따라서 주소 목록에서는 각 주소가 자신의 국가를 검사합니다. 다음 예제는 미국 주소에는 주가 필요하고 캐나다 주소에는 필요하지 않습니다.

```rust
#[laravel::input]
pub struct StoreShipments {
    #[validate(required)]
    addresses: Vec<Address>,
}

#[laravel::input]
pub struct Address {
    #[validate(required)]
    country: String,
    #[validate(required_if(country, "US"))]
    state: Option<String>,
}
```

<!-- To check a field inside a nested struct, reference it through the struct's field path. For example, this order requires a phone number when its shipping address is in the US: -->
중첩 구조체의 필드를 확인하려면 구조체 필드 경로로 참조합니다. 다음 주문은 배송지가 미국이면 전화번호를 요구합니다.

```rust
#[laravel::input]
pub struct StoreOrder {
    shipping: Address,
    #[validate(required_if(shipping.country, "US"))]
    phone: Option<String>,
}
```

<!-- A conditional rule references the other field by its Rust name, even when the request sends it under another name. For example, a JavaScript client might send `shippingCountry` and `phoneNumber`, which `#[serde(rename_all = "camelCase")]` maps to the struct's `shipping_country` and `phone_number` fields. The rule still writes `shipping_country`, and every segment of a field path is checked at compile time, so a misspelled field won't compile: -->
요청에서 다른 이름으로 보내도 조건부 규칙은 Rust 필드 이름을 참조합니다. JavaScript 클라이언트가 `shippingCountry`, `phoneNumber`를 보내면 `#[serde(rename_all = "camelCase")]`가 `shipping_country`, `phone_number`로 매핑합니다. 규칙에는 여전히 `shipping_country`를 쓰며 경로의 모든 부분은 컴파일 시 검사되므로 오타가 있으면 컴파일되지 않습니다.

```rust
#[laravel::input]
#[serde(rename_all = "camelCase")]
pub struct StoreOrder {
    shipping_country: String,
    #[validate(required_if(shipping_country, "US"))]
    phone_number: Option<String>,
}
```

<!-- Rules you add in code, such as in a [`rules` function](#adding-rules-from-the-request), work on the request's input directly, so they name fields as the request sends them, such as `"phoneNumber"`. -->
[`rules` function](#adding-rules-from-the-request)처럼 코드로 추가한 규칙은 요청 입력에 직접 적용되므로 `"phoneNumber"` 같은 전송된 필드 이름을 사용합니다.

<!-- The value a rule compares with must match exactly, so `required_if(country, "US")` doesn't apply when the request sends `"us"`. -->
비교하는 값은 정확히 같아야 하므로 `required_if(country, "US")`는 `"us"`에 적용되지 않습니다.

<!-- Booleans and numbers are more forgiving. HTML forms send every value as text, so a checked checkbox arrives as `"on"` rather than `true`. Laravel accounts for this, so `required_if(enabled, true)` applies whether a JSON client sends `true` or a form sends `"on"`. In the same way, `required_if(count, 2)` matches both `2` and `"2"`. -->
불리언과 숫자는 더 유연합니다. HTML 폼은 모두 텍스트로 보내므로 체크된 체크박스는 `true` 대신 `"on"`으로 옵니다. Laravel은 이를 고려하므로 `required_if(enabled, true)`는 JSON의 `true`와 폼의 `"on"`에 모두 적용됩니다. 마찬가지로 `required_if(count, 2)`는 `2`와 `"2"` 모두에 일치합니다.

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, such as the shipping and billing addresses of a checkout. A JSON client sends each address as an object, as in `{"shipping": {"city": "Chicago"}}`, and an HTML form names the address's fields with brackets, as in `<input name="shipping[city]">`. Laravel reads both into the same shape. -->
결제의 배송·청구 주소처럼 요청이 관련 필드를 객체로 중첩할 수도 있습니다. JSON은 `{"shipping": {"city": "Chicago"}}`처럼 주소를 객체로 보내고 HTML 폼은 `<input name="shipping[city]">`처럼 대괄호로 지정합니다. Laravel은 둘을 같은 형태로 읽습니다.

<!-- To validate a nested object, declare it as its own struct marked `#[laravel::input]`, such as an `Address` struct. A field of that type, such as `shipping: Address`, then checks the nested object with the `Address` struct's rules: -->
중첩 객체는 `Address`처럼 `#[laravel::input]`이 붙은 별도 구조체로 선언합니다. `shipping: Address` 같은 필드는 `Address`의 규칙으로 중첩 객체를 검증합니다.

```rust
#[laravel::input]
pub struct StoreOrder {
    shipping: Address,
    billing: Option<Address>,
}

#[laravel::input]
pub struct Address {
    #[validate(required, max_length(255))]
    street: String,
    #[validate(required)]
    city: String,
    country: String,
    #[validate(required_if(country, "US"))]
    postal_code: Option<String>,
}
```

<!-- If the shipping address is missing its city, Laravel reports the error under `shipping.city`, so your form can show it next to the right input. The `billing` field is an `Option`, so a customer may leave out the billing address, such as to be billed at the shipping address. When the request does include a billing address, Laravel checks it with the same `Address` rules. -->
배송 주소의 도시가 없으면 `shipping.city`에 오류를 보고하므로 올바른 입력 옆에 표시할 수 있습니다. `billing`은 `Option`이라 배송지로 청구하는 경우 등 청구 주소를 생략할 수 있습니다. 청구 주소를 보내면 같은 `Address` 규칙으로 검사합니다.

<!-- Only `StoreOrder` needs to say who may submit the form, such as with `#[validate(anyone)]`. The `Address` struct doesn't, because Laravel only checks it as part of an order. -->
`#[validate(anyone)]` 같은 제출 권한 선언은 `StoreOrder`에만 필요합니다. `Address`는 주문의 일부로만 검사하므로 필요 없습니다.

<!-- When you accept a nested object as a map instead of a struct, you may restrict its keys with `allowed_keys` and `required_keys`. For example, you might allow a contact's `name` and `email` while rejecting any other keys, and require that the `email` key is always present (even if its value is `null`): -->
중첩 객체를 구조체 대신 맵으로 받으면 `allowed_keys`, `required_keys`로 키를 제한할 수 있습니다. 예를 들어 연락처의 `name`, `email`만 허용하고 다른 키는 거부하며, `email` 키는 값이 `null`이어도 반드시 존재하도록 할 수 있습니다.

```rust
use std::collections::HashMap;

#[laravel::input]
#[validate(anyone)]
pub struct UpdateContact {
    #[validate(allowed_keys("name", "email"), required_keys("email"))]
    contact: HashMap<String, Option<String>>,
}
```

<!-- Map values support the same per-entry validation as lists. A `HashMap` or `BTreeMap` whose values are a `#[laravel::input]` struct validates every entry with that struct's rules, and `each(...)` applies rules to each value in a map of strings, numbers, or files. For example, a form that submits a translated title per language (`titles[en]`, `titles[fr]`) might cap every title's length: -->
맵 값도 목록처럼 항목별 검증을 지원합니다. `#[laravel::input]` 구조체를 값으로 갖는 `HashMap`이나 `BTreeMap`은 각 항목에 구조체 규칙을 적용하고, 문자열·숫자·파일 맵에는 `each(...)`로 각 값을 검증합니다. 예를 들어 언어별 제목(`titles[en]`, `titles[fr]`)을 보내는 폼은 각 제목의 길이를 제한할 수 있습니다.

```rust
use std::collections::HashMap;

#[laravel::input]
#[validate(anyone)]
pub struct StorePost {
    #[validate(required, each(required, max_length(255)))]
    titles: HashMap<String, String>,
}
```

<!-- Laravel reports a value's errors under its key, such as `titles.fr`. -->
Laravel은 `titles.fr`처럼 해당 키 아래에 값의 오류를 보고합니다.

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- Many forms send lists, such as the items in an order or the tags on a post. A `Vec` field of a struct marked `#[laravel::input]` validates every item with that struct's rules. For a list of text or numbers, put the rules for each item in `each(...)`: -->
주문 항목이나 게시물 태그처럼 목록을 보내는 폼이 많습니다. `#[laravel::input]` 구조체의 `Vec` 필드는 각 항목을 그 구조체 규칙으로 검증합니다. 텍스트나 숫자 목록에는 `each(...)` 안에 항목별 규칙을 넣습니다.

```rust
use crate::models::Product;

#[laravel::input]
pub struct StoreOrder {
    #[validate(required, max_items(50))]
    items: Vec<OrderItem>,
    #[validate(max_items(10), distinct, each(required, max_length(50)))]
    tags: Vec<String>,
}

#[laravel::input]
pub struct OrderItem {
    #[validate(required, exists(Product::id))]
    product_id: i64,
    #[validate(required, min_value(1))]
    quantity: u32,
}
```

<!-- Rules outside `each(...)` apply to the list itself, so `required` rejects an empty list. Laravel reports an item's errors in "dot" notation, with the item's position in the list, such as `items.2.quantity` for the quantity of the third item, or `tags.3` for the fourth tag. Forms submit lists with brackets, as in `tags[]=rust` or `items[0][quantity]=2`, and JSON clients send arrays. -->
`each(...)` 밖의 규칙은 목록 자체에 적용되므로 `required`는 빈 목록을 거부합니다. 오류는 세 번째 항목 수량의 `items.2.quantity`, 네 번째 태그의 `tags.3`처럼 위치가 포함된 점 표기법으로 보고합니다. 폼은 `tags[]=rust`, `items[0][quantity]=2`처럼 대괄호를, JSON은 배열을 사용합니다.

| 속성 | 통과하는 목록 |
| --- | --- |
| `min_items(1)` | 항목 1개 이상 |
| `max_items(10)` | 항목 10개 이하 |
| `distinct` | 중복 항목 없음 |
| `contains("editor")` | 나열한 모든 값을 포함 |
| `doesnt_contain("admin")` | 나열한 값을 하나도 포함하지 않음 |
| `list` | 키가 `0`, `1`, `2` 등의 순서 |

<!-- `Option<Vec<T>>` accepts a missing list, and `Vec<Option<T>>` accepts `null` items. -->
`Option<Vec<T>>`는 누락된 목록을, `Vec<Option<T>>`는 `null` 항목을 허용합니다.

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `contains`, `doesnt_contain`, and `distinct` compare text case-sensitively and untyped JSON values strictly. On numeric or boolean collections such as `Vec<u64>` or `Vec<bool>`, they compare the decoded numeric or boolean values so `"1"` and `1` match: -->
`contains`, `doesnt_contain`, `distinct`는 텍스트의 대소문자를 구분하고 타입 없는 JSON 값은 엄격히 비교합니다. `Vec<u64>`, `Vec<bool>` 같은 컬렉션은 디코딩된 숫자·불리언을 비교하므로 `"1"`과 `1`이 일치합니다.

```rust
#[laravel::input]
pub struct UpdateRoles {
    #[validate(required, contains("member"), doesnt_contain("owner"), distinct)]
    roles: Vec<String>,
}
```

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, such as "The email field is required." To show a different name in the messages, such as "email address" instead of "email", set the field's `label`. To replace a rule's message, chain `.message(...)` directly onto the rule: -->
모든 내장 규칙에는 "The email field is required."처럼 필드 이름을 채운 영어 메시지가 있습니다. "email" 대신 "email address"처럼 표시 이름을 바꾸려면 필드의 `label`을 설정합니다. 규칙 메시지를 바꾸려면 규칙에 `.message(...)`를 바로 연결합니다.

```rust
#[laravel::input]
pub struct StoreUser {
    #[validate(
        required.message("Please enter your :attribute."),
        email,
        label = "email address",
    )]
    email: String,
}
```

<!-- A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. -->
이제 이메일이 없으면 "Please enter your email address.", 잘못되면 "The email address field must be a valid email address."로 표시됩니다. 레이블은 메시지만 바꾸며 `errors`의 필드 키는 바꾸지 않습니다.

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `starts_on` has the label "arrival date", and `ends_on` has the label "departure date", the `after(starts_on)` rule on `ends_on` fails with "The departure date field must be a date after arrival date." -->
규칙 메시지가 다른 필드를 언급할 때도 그 필드 레이블을 사용합니다. `starts_on`이 "arrival date", `ends_on`이 "departure date"이면 `ends_on`의 `after(starts_on)` 실패 메시지는 "The departure date field must be a date after arrival date."입니다.

<!-- For a list, put rules that check the whole list, such as `distinct`, on the field. Put rules that check one item inside `each(...)`. You may give either kind of rule a custom message, and you may chain `.label(...)` onto `each(...)` to name the items: -->
목록 전체를 검사하는 `distinct` 같은 규칙은 필드에, 항목 하나를 검사하는 규칙은 `each(...)`에 둡니다. 둘 다 사용자 지정 메시지를 쓸 수 있고 `each(...)`에 `.label(...)`을 연결해 항목 이름을 지정할 수 있습니다.

```rust
#[laravel::input]
pub struct StoreArticle {
    #[validate(
        max_items(10).message("Choose at most :max tags."),
        distinct.message("Choose a different name for each tag."),
        each(
            required.message("Tag #:position can't be blank."),
            max_length(50).message(":Attribute #:position must be at most :max characters."),
        )
        .label("tag"),
    )]
    tags: Vec<String>,
}
```

<!-- Messages may use these placeholders: -->
메시지에서는 다음 플레이스홀더를 사용할 수 있습니다.

| 플레이스홀더 | 값 |
| --- | --- |
| `:attribute` | 필드 레이블. 없으면 이름을 단어로 풀어 `last_name`은 "last name" |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자를 대문자로 또는 전체를 대문자로 쓴 레이블 |
| `:min`, `:max`, `:digits` | 규칙의 제한값이나 숫자 자릿수 |
| `:other`, `:date` | 비교 대상 필드의 레이블 |
| `:value`, `:values` | 비교할 값 하나 또는 여러 값 |
| `:format` | `date_format`의 형식 |
| `:index`, `:position` | 0부터 시작하는 목록 인덱스 또는 1부터 시작하는 위치 |

<!-- A field's type checks its value too, even without a rule. For example, a `u32` field rejects `"two"`, and a `Uuid` field rejects text that isn't a UUID. To replace the message for that check, set `invalid` on the field (or chain `.invalid(...)` onto `each(...)` for list items): -->
규칙이 없어도 타입이 값을 검사합니다. 예를 들어 `u32`는 `"two"`를, `Uuid`는 UUID가 아닌 텍스트를 거부합니다. 이 검사 메시지를 바꾸려면 필드에 `invalid`를 지정합니다(목록 항목에는 `each(...)`에 `.invalid(...)`를 연결).

```rust
use laravel::str::Uuid;

#[laravel::input]
pub struct StoreTickets {
    #[validate(invalid = "Enter a whole number of tickets.")]
    quantity: u32,
    #[validate(invalid = "That event ID isn't valid.")]
    event_id: Uuid,
}
```

<!-- The `invalid` message only replaces the message for a value that doesn't fit the field's type. Failures of the rules you declare, such as `required` or `max_length`, keep their own messages. -->
`invalid`는 필드 타입에 맞지 않는 값의 메시지만 대체합니다. `required`, `max_length` 같은 선언 규칙은 자신의 메시지를 유지합니다.

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When the built-in rules don't cover a check, write your own. Implement `ValidationRule` and use the rule in `#[validate(...)]`. You don't register it anywhere: -->
내장 규칙으로 검사할 수 없다면 `ValidationRule`을 구현해 `#[validate(...)]`에서 사용합니다. 별도로 등록할 필요는 없습니다.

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

#[laravel::input]
pub struct StoreArticle {
    #[validate(required, max_length(100), Slug)]
    slug: String,
}
```

<!-- A custom rule is any Rust expression, such as `Slug`, `my_package::Slug`, or `Slug::new().max_length(50)`. To add one in code, such as in a [`rules` function](#adding-rules-from-the-request), wrap it with `Rule::custom(Slug)`. -->
사용자 지정 규칙에는 `Slug`, `my_package::Slug`, `Slug::new().max_length(50)` 같은 Rust 표현식을 쓸 수 있습니다. [`rules` function](#adding-rules-from-the-request) 등 코드에서 추가하려면 `Rule::custom(Slug)`로 감쌉니다.

<!-- `Field` gives the rule what it needs to check: -->
`Field`는 규칙이 검사할 정보를 제공합니다.

<!--
- `value` is the submitted `InputValue`, or `None` when the field is missing. It holds text, numbers, booleans, arrays, objects, and uploaded files alike, so a custom rule may inspect a file with `value.as_file()` or read text with `value.as_str()`.
- `name` is the field's path, such as `items.7.slug`.
- `get("other")` reads another field of the same struct, or `None` when the request didn't send it. In a list or map of addresses, `get("country")` reads the same address's country. Use "dot" notation to reach into a nested object, as in `get("shipping.country")`.
- `input` is the whole request's input, for reading a field outside the current object, such as a top-level field from inside a list entry.
-->
- `value`는 제출된 `InputValue`이며 누락되면 `None`입니다. 텍스트, 숫자, 불리언, 배열, 객체, 업로드 파일을 모두 담으므로 `value.as_file()`로 파일을 검사하거나 `value.as_str()`로 텍스트를 읽을 수 있습니다.
- `name`은 `items.7.slug` 같은 필드 경로입니다.
- `get("other")`는 같은 구조체의 다른 필드를 읽으며 미전송 시 `None`입니다. 주소 목록이나 맵의 `get("country")`는 같은 주소의 국가를 읽습니다. 중첩 객체에는 `get("shipping.country")`처럼 점 표기법을 사용합니다.
- `input`은 전체 요청 입력으로, 목록 항목 안에서 최상위 필드를 읽는 등 현재 객체 외부를 참조하는 데 사용합니다.

<!-- Both `get` and `input` name fields as the request sends them, such as `"shippingCountry"` for a struct with `#[serde(rename_all = "camelCase")]`, and return `InputValue` values. For example, this rule reads the country of the address it checks: -->
`get`과 `input`은 `#[serde(rename_all = "camelCase")]` 구조체의 `"shippingCountry"`처럼 전송된 필드 이름을 사용하고 `InputValue`를 반환합니다. 다음 규칙은 검사할 주소의 국가를 읽습니다.

```rust
impl ValidationRule for PostalCode {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let country = field.get("country").and_then(|value| value.as_str());

        // Check the postal code's format for the country...

        Ok(())
    }
}
```

<!-- Return `Ok(())` to accept the value, or `Err(field.reject(message))` to reject it. Laravel fills in these placeholders in your rule's message: -->
값을 허용하려면 `Ok(())`, 거부하려면 `Err(field.reject(message))`를 반환합니다. Laravel이 규칙 메시지의 다음 플레이스홀더를 채웁니다.

| 플레이스홀더 | 값 |
| --- | --- |
| `:attribute` | 필드 레이블 또는 단어로 푼 이름. `postal_code`는 "postal code" |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자 또는 전체를 대문자로 쓴 같은 이름 |
| `:index`, `:position` | 목록 항목의 0부터 시작하는 인덱스 또는 1부터 시작하는 위치 |

<!-- To add placeholders of your own, build a `Message` and give each placeholder a value with `with`. For example, the `PostalCode` rule might name the country whose format the postal code doesn't match: -->
직접 플레이스홀더를 추가하려면 `Message`를 만들고 `with`로 각 값을 지정합니다. 예를 들어 `PostalCode`는 우편번호 형식이 맞지 않는 국가를 명시할 수 있습니다.

```rust
use laravel::validation::Message;

return Err(field.reject(
    Message::new("The :attribute doesn't match the format for :country.")
        .with("country", country),
));
```

<!-- To replace a custom rule's message for one field, chain `.message(...)` onto the rule, just as you would for a built-in rule. The replacement may use your rule's placeholders too: -->
한 필드에서 사용자 지정 규칙 메시지를 바꾸려면 내장 규칙과 같이 `.message(...)`를 연결합니다. 대체 메시지에도 규칙의 플레이스홀더를 사용할 수 있습니다.

```rust
#[validate(required, Slug.message("Choose a valid :attribute."))]
slug: String,
```

<!-- Like most built-in rules, a custom rule skips missing fields, blank strings, and `null` on nullable fields. To check those values too, return `true` from the rule's `implicit` method. -->
사용자 지정 규칙도 대부분의 내장 규칙처럼 누락된 필드, 빈 문자열, nullable 필드의 `null`을 건너뜁니다. 이 값도 검사하려면 `implicit` 메서드에서 `true`를 반환합니다.

<a name="async-rules"></a>
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- Rules are async, so a rule may query the database or send an HTTP request, and return their errors with `?`. Say your application keeps a `BlockedDomain` model of email domains it doesn't accept for sign-ups. A `unique(BlockedDomain::domain)` rule would compare the whole address with the column, so this rule looks up only the part after the `@`: -->
규칙은 비동기이므로 데이터베이스 조회나 HTTP 요청을 수행하고 `?`로 오류를 반환할 수 있습니다. 가입을 허용하지 않는 이메일 도메인을 `BlockedDomain` 모델로 보관한다면 `unique(BlockedDomain::domain)`은 주소 전체를 비교하므로 다음 규칙은 `@` 뒤만 조회합니다.

```rust
use laravel::validation::{Field, RuleError, ValidationRule};

use crate::models::BlockedDomain;

pub struct AllowedEmailDomain;

impl ValidationRule for AllowedEmailDomain {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let Some((_, domain)) = field
            .value
            .and_then(|value| value.as_str()?.rsplit_once('@'))
        else {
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

#[laravel::input]
pub struct Register {
    #[validate(bail, required, email, AllowedEmailDomain)]
    email: String,
}
```

<!-- Put cheap rules first and add `bail`, so input that's already invalid never reaches the query. An error returned with `?`, such as a database outage, stops validation and reaches your error handler, rather than showing up as a field error. -->
비용이 적은 규칙을 먼저 배치하고 `bail`을 추가해 이미 잘못된 입력이 쿼리까지 도달하지 않도록 합니다. 데이터베이스 중단 등 `?`로 반환한 오류는 검증을 중단하고 필드 오류 대신 오류 핸들러로 전달됩니다.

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
`assert_invalid_messages`는 각 필드에 해당 텍스트가 포함된 오류가 있는지 검사합니다. `assert_valid(&[])`는 오류가 전혀 없는지 검사합니다. [several forms](#pages-with-several-forms) 페이지의 이름 있는 폼은 `assert_invalid_in("login", &["email"])`로 확인합니다.

<!-- A browser form that fails validation goes back to the page it came from. So to test a form, send the request `from` that page, then check the redirect, the errors, and the input Laravel flashed to the session: -->
검증에 실패한 브라우저 폼은 원래 페이지로 돌아갑니다. 테스트에서는 그 페이지에서 `from`으로 요청을 보내고 리다이렉트, 오류, 세션에 플래시 저장된 입력을 확인하세요.

```rust
app.post("/posts")
    .from("/posts/create")
    .form([("title", ""), ("body", "Hello, world.")])
    .await
    .assert_redirect_back_with_errors(&["title"])
    .assert_session_has_input("body", "Hello, world.");
```

<!-- To learn more, check out the testing guide's section on [redirecting back](testing.md#redirecting-back). -->
자세한 내용은 테스트 가이드의 [redirecting back](testing.md#redirecting-back)을 참고하세요.
