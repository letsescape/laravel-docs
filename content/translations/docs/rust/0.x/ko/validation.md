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
- [Live validation with Precognition](#precognition)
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
`#[validate(anyone)]`는 라우트에 접근할 수 있는 사람이라면 누구나 폼을 제출할 수 있음을 나타냅니다. 요청에서 유효성을 검사하는 모든 타입은 누가 제출할 수 있는지 명시해야 합니다. 따라서 `anyone`, `authenticated` 또는 [`authorize` function](#authorizing-the-request) 없이 타입의 유효성을 검사하는 핸들러는 컴파일되지 않습니다. 규칙에 집중할 수 있도록 이 페이지 뒷부분의 규칙 예제에서는 이 속성을 생략하지만, 직접 작성하는 타입에는 이 속성이 필요합니다.

<!-- A `String` field accepts only text, and a number field like `u32` accepts only numbers that fit it, so you don't need rules for the type. -->
`String` 필드는 텍스트만 허용하고, `u32` 같은 숫자 필드는 해당 타입으로 표현할 수 있는 숫자만 허용하므로 타입에 대한 규칙은 필요하지 않습니다.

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

<!-- If you only need to read the input, you don't need `into_parts`. You may read the input's fields directly on the `ValidRequest` (`input.title`), and its `request` method returns the request. -->
입력을 읽기만 하면 되는 경우에는 `into_parts`가 필요하지 않습니다. `ValidRequest`에서 입력 필드를 직접 읽을 수 있으며(`input.title`), `request` 메서드는 요청을 반환합니다.

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty (like the date a post should be published), declare the field as an `Option`. Laravel's default `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field receives `null` as `None`. If the user does fill in the field, the field's other rules still check the value: -->
사용자가 필드를 비워 둘 수 있는 경우(예: 게시물을 게시할 날짜), 해당 필드를 `Option`로 선언하세요. Laravel의 기본 `TrimStrings` 및 `ConvertEmptyStringsToNull` [middleware](middleware.md)는 유효성 검사가 실행되기 전에 빈 텍스트 입력을 `null`로 변환하며, `Option` 필드는 `null`를 `None`로 받습니다. 사용자가 필드를 채운 경우에는 해당 필드의 다른 규칙이 여전히 값을 검사합니다:

```rust
#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(date)]
    publish_on: Option<laravel::time::civil::Date>,
}
```

<!-- Ordinary rules like `max_length` and `date` skip missing fields and blank strings. They skip `null` only on nullable fields (for example, an `Option`). Add `required` when an empty value should fail. -->
`max_length` 및 `date` 같은 일반 규칙은 누락된 필드와 빈 문자열을 건너뜁니다. null을 허용하는 필드(예: `Option`)에서만 `null`를 건너뜁니다. 빈 값이 유효성 검사에 실패해야 하는 경우 `required`를 추가하세요.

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
따라서 `Sometimes` 필드의 `required`는 전송했다면 비어 있으면 안 된다는 뜻입니다. 전송한 `Sometimes<String>` 필드는 `required`가 없어도 텍스트여야 합니다. 전송한 필드에 빈 값을 허용하려면 `bio`처럼 `Sometimes<Option<String>>`으로 선언합니다.

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. When you save a [fill struct](#saving-the-input-to-a-model) to a model, Laravel skips every `Missing` field, so those columns keep their current values. To learn more, check out the models guide's section on [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends). -->
핸들러에서는 필드를 패턴 매칭하거나 헬퍼를 사용합니다. `present()`는 전송한 값을 `Option`으로 반환하고 `is_missing()`은 생략 여부, `is_null()`은 `Sometimes<Option<T>>`가 빈 값으로 전송됐는지 알려 줍니다. [fill struct](#saving-the-input-to-a-model)를 모델에 저장할 때 Laravel은 모든 `Missing` 필드를 건너뛰어 현재 컬럼 값을 유지합니다. 자세한 내용은 [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends)를 참고하세요.

<a name="enum-and-id-fields"></a>
<!-- ### Enum and ID fields -->
### Enum and ID fields

<!-- A new post may be a draft or published right away, but only existing posts may be archived. Derive `Enum` for the field's type, as you would for an [enum column](models.md#enum-columns). Then pass the variants you allow when creating a post to `one_of`: -->
새 게시물은 초안으로 두거나 바로 게시할 수 있지만, 기존 게시물만 보관할 수 있습니다. [enum column](models.md#enum-columns)과 마찬가지로 필드 타입에 `Enum`을 derive합니다. 그런 다음 게시물을 생성할 때 허용할 variant를 `one_of`에 전달합니다:

```rust
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Visibility {
    Draft,
    Published,
    Archived,
}

#[laravel::input]
pub struct StorePost {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(one_of([Visibility::Draft, Visibility::Published]))]
    visibility: Visibility,
}
```

<!-- Laravel compares variants by their Serde names, so `visibility=published` decodes to `Visibility::Published` and `visibility=archived` fails validation. You may also pass variants to `not_one_of`, `contains`, `doesnt_contain`, and [conditional rules](#conditional-rules). -->
Laravel은 Serde 이름으로 variant를 비교하므로 `visibility=published`는 `Visibility::Published`로 디코딩되고 `visibility=archived`는 유효성 검증에 실패합니다. `not_one_of`, `contains`, `doesnt_contain`, [conditional rules](#conditional-rules)에도 variant를 전달할 수 있습니다.

<!-- Some applications wrap IDs in their own types, so a `CategoryId` can't be passed where a `UserId` belongs. Derive `Newtype` for such a wrapper, and the field accepts and validates the same input as the type it wraps: -->
일부 애플리케이션은 ID를 자체 타입으로 감싸므로, `UserId`이 들어갈 자리에 `CategoryId`를 전달할 수 없습니다. 이러한 래퍼에 `Newtype`를 파생시키면 필드가 감싸진 타입과 동일한 입력을 받아 유효성을 검사합니다:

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

<!-- Sometimes you'll want to normalize a field's casing before you validate or store it: lowercasing email addresses so database unique indexes match regardless of how the user typed them, or uppercasing country and coupon codes. You may add `#[transform(lowercase)]` or `#[transform(uppercase)]` to any string field on an input or query struct: -->
유효성을 검사하거나 저장하기 전에 필드의 대소문자를 정규화하고 싶을 때가 있습니다. 사용자가 입력한 대소문자에 관계없이 데이터베이스의 고유 인덱스에서 일치하도록 이메일 주소를 소문자로 바꾸거나, 국가 코드와 쿠폰 코드를 대문자로 바꾸는 경우가 이에 해당합니다. 입력 또는 쿼리 구조체의 모든 문자열 필드에 `#[transform(lowercase)]` 또는 `#[transform(uppercase)]`를 추가할 수 있습니다:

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

<!-- Sometimes you'll want to stop checking a field after its first failure, for example to skip a database query for a title that's already too long. To do so, add `bail` to the field's rules. In this example, if the title is longer than 255 characters, the `unique` rule never queries the database: -->
필드 검사에서 처음 실패한 뒤에는 검사를 중단하고 싶을 때가 있습니다. 예를 들어 이미 너무 긴 제목에 대해 데이터베이스 쿼리를 건너뛰려는 경우입니다. 이렇게 하려면 필드의 규칙에 `bail`을 추가하세요. 이 예제에서는 제목이 255자를 초과하면 `unique` 규칙이 데이터베이스를 쿼리하지 않습니다:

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
오류를 표시하는 완전한 폼을 보려면 템플릿 가이드의 [validation errors and old input](templates.md#validation-errors-and-old-input) 섹션을 확인하세요.

<!-- If you need old input in a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths (`author.name`) and returns `None` when the field wasn't submitted or isn't that type. -->
핸들러에서 이전 입력이 필요하다면 [`request.old::<String>("title")`](requests.md#old-input)가 제출된 값을 지정한 타입으로 반환합니다. 점으로 구분된 경로(`author.name`)를 허용하며, 필드가 제출되지 않았거나 해당 타입이 아니면 `None`을 반환합니다.

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-fields) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
이전 입력에는 비밀번호나 업로드된 파일이 절대 포함되지 않으므로 사용자가 다시 입력해야 합니다. Laravel은 유효성 검사를 받은 타입의 모든 [`Password`](hashing.md#password-fields) 필드와 이름이 `password`, `password_confirmation` 또는 `current_password`인 모든 필드를 제외합니다. 다른 필드도 세션에서 제외하려면 [`dont_flash`](errors.md#keeping-input-out-of-old-input)로 나열하세요.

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

<!-- Inertia pages receive a named form's errors under its name (for example, `errors.login.email`). Pass `errorBag` to `<Form>` so its `errors` render prop is scoped to that form automatically: -->
Inertia 페이지는 이름이 지정된 폼의 오류를 해당 이름 아래에서 받습니다(예: `errors.login.email`). `<Form>`에 `errorBag`을 전달하면 `errors` 렌더 프롭의 범위가 자동으로 해당 폼으로 제한됩니다:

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

<!-- Errors that your handler returns after validation, including those from [`invalid!`](#adding-errors-after-validation), are automatically scoped to the same named form. For example, because this handler accepts `Valid<Login>`, when `auth.attempt` rejects invalid credentials, the error appears under `errors.login.email` in Inertia pages and `error("email", form="login")` in MiniJinja templates: -->
[`invalid!`](#adding-errors-after-validation)에서 발생한 오류를 포함하여 핸들러가 유효성 검사 후 반환하는 오류는 자동으로 동일한 이름의 폼에 속하게 됩니다. 예를 들어, 이 핸들러는 `Valid<Login>`을 받으므로 `auth.attempt`이 잘못된 자격 증명을 거부하면 Inertia 페이지에서는 `errors.login.email` 아래에, MiniJinja 템플릿에서는 `error("email", form="login")` 아래에 오류가 표시됩니다:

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

<!-- When several forms on a page submit the same input type (like a reply form under each comment), name each form with a hidden `_form` field instead: `<input type="hidden" name="_form" value="reply-7">`. If a request sends a `_form` field for a type that also has a name, Laravel uses the `_form` field's name. -->
페이지의 여러 폼이 동일한 입력 타입을 제출하는 경우(각 댓글 아래의 답글 폼 등), 대신 숨겨진 `_form` 필드로 각 폼의 이름을 지정하세요: `<input type="hidden" name="_form" value="reply-7">`. 이름이 지정된 타입에 대해 요청이 `_form` 필드를 보내면 Laravel은 `_form` 필드의 이름을 사용합니다.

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
가장 일반적인 두 가지 경우에는 `authorize` 작성을 생략할 수 있습니다:

<!--
- `#[validate(anyone)]` lets anyone submit the form (for example, a contact or login form).
- `#[validate(authenticated)]` lets any logged-in user submit it (like a change-password form). A guest gets the same response as from the [`Authenticate`](authentication.md#redirecting-guests) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]`은 누구나 폼을 제출할 수 있게 합니다(예: 문의 폼이나 로그인 폼).
- `#[validate(authenticated)]`은 로그인한 사용자라면 누구나 폼을 제출할 수 있게 합니다(예: 비밀번호 변경 폼). 비로그인 사용자는 [`Authenticate`](authentication.md#redirecting-guests) 미들웨어와 동일한 응답을 받습니다. 즉, 로그인 페이지로 리디렉션되거나 JSON을 기대하는 요청의 경우 `401`을 받습니다.

```rust
#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
}
```

<!-- If you write your own `authorize` method and return `false`, a guest gets a `403` rather than a redirect to your login page. To send guests to log in, attach the [`Authenticate`](authentication.md#protecting-routes) middleware to the form's route. -->
직접 `authorize` 메서드를 작성하고 `false`를 반환하면, 게스트는 로그인 페이지로 리다이렉트되는 대신 `403`을 받습니다. 게스트를 로그인 페이지로 보내려면 폼의 라우트에 [`Authenticate`](authentication.md#protecting-routes) 미들웨어를 연결합니다.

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

<!-- On a route like `PUT /posts/{post}`, Laravel finds the post and checks `PostPolicy::update` for the current user. A denial gets the policy's response, typically a `403` with its message. -->
`PUT /posts/{post}`와 같은 라우트에서 Laravel은 게시물을 찾아 현재 사용자에 대해 `PostPolicy::update`를 확인합니다. 거부되면 폴리시의 응답을 받으며, 일반적으로 메시지가 포함된 `403`입니다.

<!-- You may omit the parameter name when it matches the model's name in snake case. Since `PostPolicy::update` expects a `Post`, Laravel looks for `{post}`: -->
파라미터 이름이 모델 이름의 스네이크 케이스와 일치하면 생략할 수 있습니다. `PostPolicy::update`는 `Post`를 인수로 받으므로 Laravel은 `{post}`를 찾습니다:

```rust
#[validate(authorize(PostPolicy::update, route))]
```

<!-- For a method without a record, leave out the arguments (`authorize(PostPolicy::create)`). To learn how to pass several records, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
레코드가 없는 메서드의 경우 인수를 생략합니다(`authorize(PostPolicy::create)`). 여러 레코드를 전달하는 방법은 인가 가이드의 [authorizing a form](authorization.md#authorizing-a-form) 섹션을 참고하세요.

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`. An order shouldn't ask for more than the product has in stock. -->
규칙에 URL이 지정하는 레코드가 필요한 경우가 있습니다. 예를 들어 고객이 `POST /products/{product}/orders`에서 상품을 주문한다고 가정해 보겠습니다. 주문 수량은 상품의 재고를 초과해서는 안 됩니다.

<!-- To add rules after Laravel authorizes the request, use `rules = Self::rules` alongside `authenticated`, `anyone`, or `authorize(...)`. Laravel passes your method the request and the rules you declared on the fields. Here, `request.model("product")` finds the product so you can limit the quantity to its current stock: -->
Laravel이 요청을 인가한 후 규칙을 추가하려면 `rules = Self::rules`를 `authenticated`, `anyone` 또는 `authorize(...)`와 함께 사용합니다. Laravel은 요청과 필드에 선언한 규칙을 메서드에 전달합니다. 여기서는 `request.model("product")`로 상품을 찾아 수량을 현재 재고로 제한할 수 있습니다:

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules};

use crate::models::Product;

#[laravel::input]
#[validate(authenticated, rules = Self::rules)]
pub struct StoreOrder {
    #[validate(required, min_value(1))]
    quantity: u32,
}

impl StoreOrder {
    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let product: Product = request.model("product").await?;

        Ok(rules.field("quantity", [Rule::max_value(product.stock)]))
    }
}
```

<!-- If no product has the ID in the URL, the request gets a `404`. Laravel finds the product once per request, so your handler may also take a `product: Product` argument without another query. -->
URL의 ID에 해당하는 상품이 없으면 `404`를 받습니다. 요청당 한 번만 상품을 조회하므로 핸들러에서 `product: Product`를 받아도 추가 쿼리가 발생하지 않습니다.

<!-- You may also call [`request.bound()`](routing.md#records-in-route-parameters) here. Laravel takes the model's name in snake case, so asking for a `Product` tells Laravel to look for `{product}`: -->
여기에서 [`request.bound()`](routing.md#records-in-route-parameters)를 호출할 수도 있습니다. Laravel은 모델 이름을 스네이크 케이스로 사용하므로, `Product`를 요청하면 Laravel이 `{product}`를 찾습니다:

```rust
let product: Product = request.bound().await?;
```

<!-- Because Laravel decodes the input into your struct before calling `rules`, you may also inspect fields on `self` when choosing which rules to add. For example, a webhook form might require an HTTPS URL for HTTP webhooks and an identifier for queue webhooks: -->
Laravel은 `rules` 호출 전에 입력을 구조체로 디코딩하므로 추가 규칙을 고를 때 `self` 필드도 확인할 수 있습니다. 예를 들어 웹훅 폼은 HTTP 웹훅에는 HTTPS URL을, 큐 웹훅에는 식별자를 요구할 수 있습니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules};

#[laravel::input]
#[validate(authenticated, rules = Self::rules)]
pub struct StoreWebhook {
    #[validate(required, one_of(["http", "queue"]))]
    kind: String,
    #[validate(required)]
    target: String,
}

impl StoreWebhook {
    async fn rules(&self, _request: &Request, rules: Rules) -> laravel::Result<Rules> {
        if self.kind == "http" {
            Ok(rules.field("target", [Rule::url(["https"])]))
        } else {
            Ok(rules.field("target", [Rule::alpha_dash()]))
        }
    }
}
```

<a name="precognition"></a>
<!-- ## Live validation with Precognition -->
## Live validation with Precognition

<!-- If your application uses [Inertia](inertia.md), Laravel Precognition lets you validate fields on the fly as a user fills out a form. For example, when someone writes a post, you can let them know the title is already taken before they finish writing the body, checking it against the rules on `StorePost` without saving the post. -->
애플리케이션에서 [Inertia](inertia.md)를 사용하는 경우, Laravel Precognition을 사용하면 사용자가 폼을 작성하는 동안 필드의 유효성을 실시간으로 검증할 수 있습니다. 예를 들어 사용자가 게시글을 작성할 때 게시글을 저장하지 않고 `StorePost`의 규칙에 따라 제목을 검사하여, 본문 작성을 마치기 전에 제목이 이미 사용 중임을 알려줄 수 있습니다.

<a name="enabling-precognition-on-a-route"></a>
<!-- #### Enabling Precognition on a route -->
#### Enabling Precognition on a route

<!-- In `src/routes/web.rs`, call `precognitive` on the route that handles the form: -->
`src/routes/web.rs`에서 폼을 처리하는 라우트에 `precognitive`를 호출합니다:

```rust
route.post("/posts", posts::store).precognitive();
```

<!-- You may also call `precognitive` on a [route group](routing.md#route-groups) to enable live validation for every route in the group: -->
[route group](routing.md#route-groups)에 `precognitive`를 호출하여 그룹의 모든 라우트에 실시간 유효성 검증을 활성화할 수도 있습니다:

```rust
route.precognitive().group(|route| {
    route.post("/posts", posts::store);
    route.patch("/posts/{post}", posts::update);
});
```

<!-- When your frontend sends a live validation request (identified by the `Precognition: true` header), Laravel matches the route and runs all of its middleware just like a normal submission. It then resolves your handler's `Valid<T>` input, runs any authorization checks, and evaluates the validation rules for the fields being checked. -->
프런트엔드가 실시간 유효성 검증 요청을 보내면(`Precognition: true` 헤더로 식별), Laravel은 일반 제출과 마찬가지로 라우트를 매칭하고 해당 라우트의 모든 미들웨어를 실행합니다. 그런 다음 핸들러의 `Valid<T>` 입력을 해결하고 인가 검사를 수행한 후, 검사 대상 필드의 유효성 검증 규칙을 평가합니다.

<!-- Once validation finishes, Laravel stops before calling your route handler. If the fields pass, Laravel responds with an empty `204 No Content` response; if they fail, it returns a `422` JSON response containing the error messages so Inertia can display them next to the form inputs. Because the handler itself never executes, your database writes and other side effects stay untouched, and any manual `request.validate()` calls inside the handler won't run during live validation. -->
유효성 검증이 끝나면 Laravel은 라우트 핸들러를 호출하기 전에 중단합니다. 필드가 검증을 통과하면 Laravel은 빈 `204 No Content` 응답을 반환하고, 통과하지 못하면 Inertia가 폼 입력란 옆에 오류 메시지를 표시할 수 있도록 메시지가 포함된 `422` JSON 응답을 반환합니다. 핸들러 자체는 실행되지 않으므로 데이터베이스 쓰기와 그 밖의 부수 효과는 발생하지 않으며, 핸들러 내부에서 수동으로 호출하는 `request.validate()`도 실시간 유효성 검증 중에는 실행되지 않습니다.

<a name="validating-form-fields"></a>
<!-- #### Validating form fields -->
#### Validating form fields

<!-- Inertia's [`useForm`](https://laravel.com/inertia/docs/forms) helper has built-in support for Precognition, so you don't need an extra JavaScript package to validate fields live. Pass the HTTP method and endpoint URL to `useForm`, then call `form.validate` with a field name whenever you want to check that field against your backend rules. For example, you can validate a post's title as soon as the user tabs out of the input: -->
Inertia의 [`useForm`](https://laravel.com/inertia/docs/forms) 헬퍼는 Precognition을 기본 지원하므로 필드의 유효성을 실시간으로 검증하기 위해 추가 JavaScript 패키지가 필요하지 않습니다. `useForm`에 HTTP 메서드와 엔드포인트 URL을 전달한 다음, 백엔드 규칙에 따라 필드를 검사하려는 시점에 필드 이름을 인수로 `form.validate`를 호출합니다. 예를 들어 사용자가 Tab 키로 입력란을 벗어나는 즉시 게시글 제목의 유효성을 검증할 수 있습니다:

```tsx
import { useForm } from "@inertiajs/react";

export default function PostTitle() {
    const form = useForm("post", "/posts", { title: "", body: "" });

    return (
        <label>
            Title
            <input
                value={form.data.title}
                onChange={event => form.setData("title", event.target.value)}
                onBlur={() => form.validate("title")}
            />
            {form.errors.title && <span>{form.errors.title}</span>}
        </label>
    );
}
```

<!-- When `form.validate("title")` runs, Inertia sends the form's current values to `/posts` along with a `Precognition-Validate-Only: title` header. Sending the rest of the form data means rules that depend on other fields (like password confirmation or conditional rules) still work, while the header tells Laravel to only report errors for the field you asked about. -->
`form.validate("title")`를 실행하면 Inertia는 폼의 현재 값을 `Precognition-Validate-Only: title` 헤더와 함께 `/posts`로 보냅니다. 나머지 폼 데이터도 전송하므로 비밀번호 확인이나 조건부 규칙처럼 다른 필드에 의존하는 규칙도 계속 작동하며, 헤더는 Laravel에 요청한 필드의 오류만 보고하도록 알려줍니다.

<!-- When the user eventually submits the form, Laravel validates every field as usual. Make sure the route uses `POST`, `PUT`, or `PATCH`, since `GET` and `DELETE` requests put their data in the query string rather than the request body. -->
사용자가 최종적으로 폼을 제출하면 Laravel은 평소처럼 모든 필드를 검증합니다. `GET` 및 `DELETE` 요청은 요청 본문이 아닌 쿼리 문자열에 데이터를 담으므로, 라우트가 `POST`, `PUT` 또는 `PATCH`를 사용하는지 확인합니다.

<!-- Keep in mind that Laravel still runs your [`rules` function](#adding-rules-from-the-request) during a live check, even when the user has only filled in one field so far. If another field in your input struct is still blank or hasn't finished being typed, `self` may hold a default value for it while your `rules` method runs, such as `0` for an empty integer input. -->
사용자가 아직 한 필드만 입력했더라도 Laravel이 실시간 검증 중에 [`rules` function](#adding-rules-from-the-request)을 실행한다는 점에 유의합니다. 입력 구조체의 다른 필드가 아직 비어 있거나 입력이 완료되지 않았다면, `rules` 메서드가 실행되는 동안 `self`는 해당 필드의 기본값을 가질 수 있습니다. 예를 들어 비어 있는 정수 입력의 경우 `0`이 될 수 있습니다.

<a name="handling-file-uploads"></a>
<!-- #### Handling file uploads -->
#### Handling file uploads

<!-- Inertia omits file inputs from live validation requests by default so large uploads aren't sent every time a user tabs between fields. If your form requires an uploaded file (like a post's cover image), declare the field as `Option<UploadedFile>` and only require it when the form is actually submitted by checking `request.is_precognitive()` in your [`rules` function](#adding-rules-from-the-request): -->
Inertia는 사용자가 필드 사이를 탭으로 이동할 때마다 대용량 파일을 업로드하지 않도록 기본적으로 실시간 유효성 검증 요청에서 파일 입력을 제외합니다. 폼에 업로드된 파일이 필요한 경우(예: 게시물의 커버 이미지), 필드를 `Option<UploadedFile>`로 선언하고 [`rules` function](#adding-rules-from-the-request)에서 `request.is_precognitive()`를 확인하여 폼이 실제로 제출될 때만 해당 필드를 필수로 지정합니다:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::validation::{Rule, Rules};

#[laravel::input]
#[validate(authenticated, rules = Self::rules)]
pub struct StorePost {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(image, max_kilobytes(2048))]
    pub cover: Option<UploadedFile>,
}

impl StorePost {
    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        if request.is_precognitive() {
            return Ok(rules);
        }

        Ok(rules.field("cover", [Rule::required()]))
    }
}
```

<!-- If you do want to validate uploaded files live (for example, to check an image's file type or size before the user submits the form), call `validateFiles` on your Inertia form: -->
업로드된 파일을 실시간으로 검증하려면(예: 사용자가 폼을 제출하기 전에 이미지의 파일 타입이나 크기를 확인하려는 경우), Inertia 폼에서 `validateFiles`를 호출합니다:

```tsx
const form = useForm("post", "/posts", {
    title: "",
    cover: null as File | null,
});

form.validateFiles();
```

<a name="managing-middleware-side-effects"></a>
<!-- #### Managing middleware side effects -->
#### Managing middleware side effects

<!-- Because Precognition runs your route's middleware before stopping, you should check whether any middleware performs side effects that shouldn't happen during live validation, such as recording user activity or incrementing an analytics counter. In route middleware, call `request.is_precognitive()` to skip that work: -->
Precognition은 중단하기 전에 라우트의 미들웨어를 실행하므로, 사용자 활동 기록이나 분석 카운터 증가처럼 실시간 유효성 검증 중에 발생해서는 안 되는 부작용을 수행하는 미들웨어가 있는지 확인해야 합니다. 라우트 미들웨어에서는 `request.is_precognitive()`를 호출하여 해당 작업을 건너뜁니다:

```rust
use laravel::http::{Next, Request, Response, middleware};

#[middleware]
pub async fn record_activity(request: Request, next: Next) -> Response {
    if !request.is_precognitive() {
        // Record the user's activity...
    }

    next.run(request).await
}
```

<!-- Global middleware runs before Laravel matches a route, so `request.is_precognitive()` isn't known yet. In global middleware, call `request.is_attempting_precognition()` instead to check whether the client sent the `Precognition: true` header (though the header alone doesn't guarantee the matched route enables Precognition). -->
전역 미들웨어는 Laravel이 라우트를 매칭하기 전에 실행되므로 아직 `request.is_precognitive()`의 반환값을 알 수 없습니다. 전역 미들웨어에서는 대신 `request.is_attempting_precognition()`을 호출하여 클라이언트가 `Precognition: true` 헤더를 보냈는지 확인합니다. 단, 헤더만으로는 매칭된 라우트에서 Precognition이 활성화되어 있음을 보장할 수 없습니다.

<a name="testing-precognition"></a>
<!-- #### Testing Precognition -->
#### Testing Precognition

<!-- You can test live validation in your [HTTP tests](testing.md) by chaining `.precognitive()` onto a test request. Calling `.precognitive()` attaches the `Precognition: true` and `Accept: application/json` headers, matching what Inertia sends from the browser. -->
테스트 요청에 `.precognitive()`를 체이닝하여 [HTTP tests](testing.md)에서 실시간 유효성 검증을 테스트할 수 있습니다. `.precognitive()`를 호출하면 Inertia가 브라우저에서 보내는 것과 동일하게 `Precognition: true` 및 `Accept: application/json` 헤더가 추가됩니다.

<!-- To verify that a single field passes validation while the rest of the form is still empty, include the `Precognition-Validate-Only` header and call `assert_successful_precognition()`. That assertion confirms Laravel responded with `204 No Content` and the `Precognition: true` and `Precognition-Success: true` headers, meaning the field passed validation and the route handler didn't run: -->
폼의 나머지 필드가 아직 비어 있는 상태에서 단일 필드가 유효성 검증을 통과하는지 확인하려면 `Precognition-Validate-Only` 헤더를 포함하고 `assert_successful_precognition()`을 호출합니다. 이 단언은 Laravel이 `204 No Content`와 `Precognition: true` 및 `Precognition-Success: true` 헤더로 응답했는지 확인합니다. 이는 해당 필드가 유효성 검증을 통과했고 라우트 핸들러가 실행되지 않았음을 의미합니다:

```rust
app.post("/posts")
    .precognitive()
    .header("Precognition-Validate-Only", "title")
    .json(json!({ "title": "A day in Kyoto", "body": "" }))
    .await
    .assert_successful_precognition();
```

<!-- When a checked field fails validation, Laravel returns a `422` response containing only the errors for the requested fields, leaving errors on untouched fields out of the response: -->
검사한 필드의 유효성 검증에 실패하면 Laravel은 요청한 필드의 오류만 포함하고 건드리지 않은 필드의 오류는 제외한 `422` 응답을 반환합니다:

```rust
app.post("/posts")
    .precognitive()
    .header("Precognition-Validate-Only", "title")
    .json(json!({ "title": "", "body": "" }))
    .await
    .assert_status(422)
    .assert_invalid(&["title"])
    .assert_valid(&["body"]);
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

<!-- To add an error to a nested field with `invalid!`, write the field's path in "dot" notation, either as a quoted literal (`"items.0.quantity"`) or a string expression (`format!("items.{index}.quantity")`). To give a field several messages, pass a list: -->
`invalid!`으로 중첩 필드에 오류를 추가하려면 필드 경로를 "점" 표기법으로 작성하세요. 따옴표로 감싼 리터럴(`"items.0.quantity"`)이나 문자열 표현식(`format!("items.{index}.quantity")`)을 사용할 수 있습니다. 필드에 여러 메시지를 지정하려면 목록을 전달하세요:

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

<!-- To send the user somewhere other than back to the form (for example, to their cart), redirect with the errors yourself: -->
사용자를 폼으로 돌려보내는 대신 다른 곳(예: 장바구니)으로 보내려면 오류를 포함하여 직접 리디렉션하세요:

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

<!-- A list page often reads its filters from the query string, like `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
목록 페이지는 흔히 `/issues?priority=high&assignee=7`과 같이 쿼리 문자열에서 필터를 읽습니다. 사용자는 이러한 URL을 북마크에 추가하고 공유하므로, 더 이상 유효하지 않은 값이 필터로 전달될 수 있습니다. 북마크를 연 사용자에게는 오류를 표시할 폼이 있는 이전 페이지가 없으므로, 뒤로 리디렉션해도 도움이 되지 않습니다. 잘못된 필터를 제외하고 목록을 표시하는 편이 낫습니다.

<!-- Mark your filter struct with `#[laravel::query]` and extract it with `Query<T>`. Every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`) is lenient: if a parameter is blank, doesn't decode (for example, an unknown enum value or `assignee=abc` for an `i64`), or fails its `#[validate(..)]` rules, Laravel drops that field and uses its fallback while keeping the rest: -->
필터 구조체에 `#[laravel::query]`를 표시하고 `Query<T>`로 추출합니다. 대체값(`Option<T>`, `#[default]` 또는 `#[default = value]`)이 있는 모든 필드에는 관대한 처리가 적용됩니다. 파라미터가 비어 있거나, 디코딩되지 않거나(예를 들어 알 수 없는 enum 값이나 `i64`에 대한 `assignee=abc`), `#[validate(..)]` 규칙을 통과하지 못하면 Laravel은 해당 필드를 버리고 대체값을 사용하면서 나머지는 유지합니다:

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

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
    #[validate(required, one_of(["draft", "published"]))]
    status: String,
}
```

<!-- When you add rules in code instead (for example, in a [`rules` function](#adding-rules-from-the-request)), each rule has a `Rule` constructor with the same name. A rule that takes several values, such as `one_of`, takes them as an array: -->
대신 코드에서 규칙을 추가하는 경우(예: [`rules` function](#adding-rules-from-the-request)에서), 각 규칙에는 같은 이름의 `Rule` 생성자가 있습니다. `one_of`처럼 여러 값을 받는 규칙은 해당 값들을 배열로 받습니다:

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

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `string` | Text. `String` fields have this rule already |
| `min_length(3)` | Text of at least 3 characters |
| `max_length(255)` | Text of at most 255 characters |
| `one_of(["draft", "published"])` | One of the choices |
| `not_one_of(["admin", "root"])` | None of the choices |
| `confirmed` | The same as the `<name>_confirmation` field (for example, `password_confirmation`) |
| `same(email)` | The same as another field |
| `different(username)` | Different from another field |
| `alpha` | Letters only, from any language (like `José`) |
| `alpha_num` | Letters from any language, and numbers |
| `alpha_dash` | Letters from any language, numbers, dashes, and underscores |
| `ascii` | ASCII characters only. Add it to `alpha_dash` for a username like `jane_doe` |
| `lowercase` | Already lowercase |
| `uppercase` | Already uppercase |
| `starts_with("+1", "+44")` | Starts with one of the prefixes |
| `ends_with(".jpg", ".png")` | Ends with one of the suffixes |
| `doesnt_start_with("_")` | Starts with none of the prefixes |
| `doesnt_end_with(".exe")` | Ends with none of the suffixes |
| `digits(4)` | Exactly 4 digits |
| `digits_between(4, 6)` | Between 4 and 6 digits |
| `min_digits(4)` | At least 4 digits |
| `max_digits(6)` | At most 6 digits |
-->
| 속성 | 값이 다음 조건을 만족하면 통과 |
| --- | --- |
| `string` | 텍스트입니다. `String` 필드에는 이미 이 규칙이 적용되어 있습니다 |
| `min_length(3)` | 최소 3자의 텍스트 |
| `max_length(255)` | 최대 255자의 텍스트 |
| `one_of(["draft", "published"])` | 선택 항목 중 하나 |
| `not_one_of(["admin", "root"])` | 선택 항목에 해당하지 않음 |
| `confirmed` | `<name>_confirmation` 필드와 동일함(예: `password_confirmation`) |
| `same(email)` | 다른 필드와 동일함 |
| `different(username)` | 다른 필드와 다름 |
| `alpha` | 모든 언어의 문자만 허용(예: `José`) |
| `alpha_num` | 모든 언어의 문자와 숫자 |
| `alpha_dash` | 모든 언어의 문자, 숫자, 대시 및 밑줄 |
| `ascii` | ASCII 문자만 허용합니다. `jane_doe` 같은 사용자 이름을 사용하려면 `alpha_dash`에 이 규칙을 추가합니다 |
| `lowercase` | 이미 소문자임 |
| `uppercase` | 이미 대문자임 |
| `starts_with("+1", "+44")` | 접두사 중 하나로 시작함 |
| `ends_with(".jpg", ".png")` | 접미사 중 하나로 끝남 |
| `doesnt_start_with("_")` | 어떤 접두사로도 시작하지 않음 |
| `doesnt_end_with(".exe")` | 어떤 접미사로도 끝나지 않음 |
| `digits(4)` | 정확히 4자리 숫자 |
| `digits_between(4, 6)` | 4자리 이상 6자리 이하의 숫자 |
| `min_digits(4)` | 최소 4자리 숫자 |
| `max_digits(6)` | 최대 6자리 숫자 |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
길이는 바이트가 아닌 문자 수이며 경계값을 포함합니다.

<a name="numeric-bounds"></a>
<!-- ### Numbers -->
### Numbers

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `min_value(1)` | At least 1 |
| `max_value(100)` | At most 100 |
| `between(0.0, 5.0)` | From 0 to 5, inclusive |
| `gt(minimum)` | Greater than another field |
| `gte(minimum)` | Greater than or equal to another field |
| `lt(price)` | Less than another field |
| `lte(price)` | Less than or equal to another field |
| `decimal(2)` | A number with exactly 2 decimal places |
| `decimal(2, 4)` | A number with 2 to 4 decimal places |
| `multiple_of(12)` | A multiple of 12 |
-->
| 속성 | 값이 다음 조건을 충족하면 통과 |
| --- | --- |
| `min_value(1)` | 1 이상 |
| `max_value(100)` | 100 이하 |
| `between(0.0, 5.0)` | 0 이상 5 이하 |
| `gt(minimum)` | 다른 필드보다 클 때 |
| `gte(minimum)` | 다른 필드의 값보다 크거나 같음 |
| `lt(price)` | 다른 필드보다 작음 |
| `lte(price)` | 다른 필드의 값보다 작거나 같음 |
| `decimal(2)` | 소수 자릿수가 정확히 2인 숫자 |
| `decimal(2, 4)` | 소수 자릿수가 2~4인 숫자 |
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

<!--
| Attribute | Passes when the value is |
| --- | --- |
| `date` | A real calendar date (`2024-02-29`) |
| `datetime` | A timestamp with a UTC offset (`2024-02-29T09:30:00Z`) |
| `date_format("%d/%m/%Y")` | Text in one of the formats |
| `timezone` | A time zone name (for example, `America/Chicago`) |
| `after(starts_on)` | After another field's date or time |
| `after_or_equal(starts_on)` | On or after another field's date or time |
| `before(ends_on)` | Before another field's date or time |
| `before_or_equal(ends_on)` | On or before another field's date or time |
| `date_equals(starts_on)` | The same as another field's date or time |
| `after_today` | A date after today |
| `today_or_after` | Today or a later date |
| `before_today` | A date before today |
| `today_or_before` | Today or an earlier date |
-->
| 속성 | 값이 다음 조건을 충족하면 통과 |
| --- | --- |
| `date` | 실제 달력에 존재하는 날짜(`2024-02-29`) |
| `datetime` | UTC 오프셋이 포함된 타임스탬프(`2024-02-29T09:30:00Z`) |
| `date_format("%d/%m/%Y")` | 형식 중 하나에 맞는 텍스트 |
| `timezone` | 시간대 이름(예: `America/Chicago`) |
| `after(starts_on)` | 다른 필드의 날짜 또는 시간보다 이후인 경우 |
| `after_or_equal(starts_on)` | 다른 필드의 날짜 또는 시간과 같거나 그 이후인 경우 |
| `before(ends_on)` | 다른 필드의 날짜 또는 시간보다 이전인 경우 |
| `before_or_equal(ends_on)` | 다른 필드의 날짜 또는 시간과 같거나 그 이전인 경우 |
| `date_equals(starts_on)` | 다른 필드의 날짜 또는 시간과 같음 |
| `after_today` | 오늘보다 뒤인 날짜 |
| `today_or_after` | 오늘 또는 그 이후 날짜 |
| `before_today` | 오늘보다 앞선 날짜 |
| `today_or_before` | 오늘 또는 그 이전 날짜 |

<!-- An HTML `<input type="date">` submits a date like `2024-02-29`. Declare the field as a [`laravel::time::civil::Date`](time.md), and Laravel checks that the value is a real calendar date, as the `date` rule does. Your handler then receives a typed date: -->
HTML `<input type="date">`은 `2024-02-29`과 같은 날짜를 전송합니다. 필드를 [`laravel::time::civil::Date`](time.md)로 선언하면 Laravel은 `date` 규칙과 마찬가지로 값이 실제 달력상의 날짜인지 확인합니다. 그러면 핸들러는 날짜 타입의 값을 받습니다:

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

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset (`2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`). A [`laravel::time::Timestamp`](time.md) field checks this format on its own, as the `datetime` rule does, and your handler receives the moment in time the value describes. When a rule like `after` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`datetime`에는 초와 UTC 오프셋(`2024-02-29T09:30:00Z` 또는 `2024-02-29T09:30:00-05:00`)이 포함된 RFC 3339 타임스탬프가 필요합니다. [`laravel::time::Timestamp`](time.md) 필드는 `datetime` 규칙과 마찬가지로 이 형식을 자체적으로 검사하며, 핸들러는 해당 값이 나타내는 시점을 받습니다. `after`과 같은 규칙이 두 타임스탬프를 비교할 때는 표기된 시각이 아니라 각 타임스탬프가 나타내는 시점을 비교합니다. 예를 들어, 뉴욕의 9:30은 UTC로 14:30이므로 `2024-02-29T09:30:00-05:00`은 `2024-02-29T10:00:00Z`보다 이후입니다:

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

<!--
> [!NOTE]
> An HTML `<input type="datetime-local">` submits a time without an offset, so it can't pass `datetime`. Validate it with `date_format("%Y-%m-%dT%H:%M")`, and choose the time zone in your handler.
-->
> [!NOTE]
> HTML `<input type="datetime-local">`은 오프셋 없이 시간을 전송하므로 `datetime`을 통과할 수 없습니다. `date_format("%Y-%m-%dT%H:%M")`으로 유효성을 검사하고 핸들러에서 시간대를 선택하세요.

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `date` and `datetime` rules accept only the standard formats that a browser's date inputs and most APIs send (like `2024-02-29`). Sometimes dates arrive in another format, for example a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `date_format` instead, with the format you expect, written as a [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) like `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date` 및 `datetime` 규칙은 브라우저의 날짜 입력 요소와 대부분의 API가 전송하는 표준 형식(예: `2024-02-29`)만 허용합니다. 때로는 날짜가 다른 형식으로 전달되기도 합니다. 예를 들어 사용자가 일반 텍스트 입력란에 생일을 `29/02/2024`으로 입력하는 경우입니다. 이러한 필드에는 대신 `date_format`을 사용하고, 예상하는 형식을 `%d/%m/%Y`과 같은 [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html)으로 작성하세요. 텍스트는 정확히 해당 형식으로 된 실제 날짜여야 하므로, `%d/%m/%Y`은 `29/02/2023`과 `1/02/2024`을 모두 거부합니다.

<!-- Since the text isn't in a standard format, declare the field as a `String`, and parse it into a date after validation: -->
텍스트가 표준 형식이 아니므로 필드를 `String`으로 선언하고, 유효성 검사 후 날짜로 파싱하세요:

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

<!-- The date comparison rules (`after`, `today_or_after`, and the rest) read a field in its own `date_format`, so you may compare dates that arrive in another format too: -->
날짜 비교 규칙(`after`, `today_or_after` 및 나머지 규칙)은 각 필드의 `date_format`에 따라 값을 읽으므로, 다른 형식으로 전달되는 날짜도 비교할 수 있습니다:

```rust
#[laravel::input]
pub struct StoreBooking {
    #[validate(required, date_format("%d/%m/%Y"))]
    starts_on: String,
    #[validate(required, date_format("%d/%m/%Y"), after(starts_on))]
    ends_on: String,
}
```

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
| `uuid(7)` | A UUID of version 7 |
| `ulid` | A ULID |
| `ip` | An IPv4 or IPv6 address |
| `ipv4` | An IPv4 address |
| `ipv6` | An IPv6 address |
| `mac_address` | A MAC address |
| `hex_color` | A color like `#1e90ff` |
| `json` | JSON text |
| `base64` | Padded Base64 text |
| `regex(r"\A[A-Z]{3}\z")` | Text that matches the pattern |
| `not_regex(r"(?i)admin")` | Text that doesn't match the pattern |
-->
| 속성 | 값이 다음 조건을 충족하면 통과 |
| --- | --- |
| `email` | 이메일 주소 |
| `url` | `http` 또는 `https` URL |
| `url("https", "wss")` | 지정된 스킴 중 하나를 사용하는 URL |
| `uuid` | 하이픈으로 구분된 형식의 UUID |
| `uuid(7)` | 버전 7의 UUID |
| `ulid` | ULID인 경우 |
| `ip` | IPv4 또는 IPv6 주소 |
| `ipv4` | IPv4 주소 |
| `ipv6` | IPv6 주소 |
| `mac_address` | MAC 주소 |
| `hex_color` | `#1e90ff`와 같은 색상 |
| `json` | JSON 텍스트 |
| `base64` | 패딩이 포함된 Base64 텍스트 |
| `regex(r"\A[A-Z]{3}\z")` | 패턴과 일치하는 텍스트 |
| `not_regex(r"(?i)admin")` | 패턴과 일치하지 않는 텍스트 |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
예를 들어, 이 폼은 연락처의 이메일 주소, 선택 사항인 웹사이트, HTTPS를 사용해야 하는 콜백 URL을 검사합니다:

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

<!-- Use the rules on `String` fields, or to require a UUID version (`uuid(7)`). -->
`String` 필드에 규칙을 사용하거나, 특정 UUID 버전을 요구하는 데 규칙을 사용하세요(`uuid(7)`).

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
| 속성 | 필드가 통과하는 조건 |
| --- | --- |
| `required` | 존재하고 비어 있지 않음. `0` 및 `false`는 통과함 |
| `filled` | 존재하는 경우 비어 있지 않음 |
| `present` | 비어 있더라도 존재함 |
| `missing` | 존재하지 않을 때. `null`조차도 실패 |
| `prohibited` | 없거나 비어 있음 |
| `accepted` | `"yes"`, `"on"`, `"1"`, `1`, `true` 또는 `"true"` |
| `declined` | `"no"`, `"off"`, `"0"`, `0`, `false` 또는 `"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when another field has a certain value, such as `required_if`, check out [conditional rules](#conditional-rules). -->
빈 값은 `null`, 빈 텍스트 또는 빈 목록입니다. 다른 규칙과 달리 이 규칙들은 누락되거나 비어 있는 필드를 검사합니다. 이 중 하나가 실패하면 Laravel은 해당 필드의 후속 규칙을 건너뜁니다. 이렇게 동작하지 않는 유일한 규칙은 `prohibited`입니다. 사용자가 보내지 말았어야 하는 필드의 형식까지 잘못된 경우, 사용자에게 두 오류가 모두 표시됩니다. `required_if`처럼 다른 필드가 특정 값을 가질 때만 적용되는 규칙에 대해 자세히 알아보려면 [conditional rules](#conditional-rules)을 참고하세요.

<!-- Use `accepted` for a checkbox that the user must tick, like accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
서비스 이용 약관 동의처럼 사용자가 반드시 선택해야 하는 체크박스에는 `accepted`를 사용하세요. 브라우저는 선택하지 않은 체크박스를 아예 제출하지 않으므로, 선택 사항인 체크박스의 `bool` 필드에 `#[serde(default)]`를 지정하세요. 이를 지정하지 않으면 선택하지 않은 체크박스는 "The newsletter field is required."라는 오류로 검증에 실패합니다:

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

<!-- `unique` checks that no row of a table already has the submitted value (for example, an email address that's already taken). `exists` checks that some row of a table has the submitted value (like the ID of a category the user picked). Pass each rule the column of the [model](models.md) to check: -->
`unique`는 테이블의 어떤 행에도 제출된 값이 이미 존재하지 않는지 확인합니다(예: 이미 사용 중인 이메일 주소). `exists`는 테이블의 어떤 행에 제출된 값이 존재하는지 확인합니다(예: 사용자가 선택한 카테고리의 ID). 각 규칙에 검사할 [model](models.md)의 열을 전달하세요:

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
이 규칙들은 모델의 [database connection](database.md)에서 모델의 테이블을 조회합니다. 필드 타입은 열 타입과 일치해야 하므로, `exists(Category::id)`가 지정된 `String` 필드는 컴파일되지 않습니다.

<!-- For a table without a model, pass the table's name and then the column's name (`exists("categories", "id")`). Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
모델이 없는 테이블의 경우 테이블 이름과 열 이름을 차례로 전달하세요(`exists("categories", "id")`). 열 이름이 없으면 규칙은 필드의 Rust 이름을 사용하므로, `slug`에 지정한 `unique("posts")`는 `posts.slug`를 검사합니다. 테이블 이름을 사용하면 항상 기본 연결로 조회합니다.

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
각 규칙은 하나의 값을 검사합니다. 목록의 각 ID를 검사하려면 `each(exists(..))`를 사용하세요. 이 경우 항목마다 쿼리를 하나씩 실행하므로, `max_items`로 목록의 길이를 제한하고 `bail`를 추가하세요. 그러면 목록이 너무 길 경우 쿼리를 실행하기 전에 검사를 중단합니다.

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

<!-- The rule finds the team as a `team: Team` handler argument would, so it also works for a team route that uses a slug. If you omit the parameter name, Laravel uses the model's name in snake case. Here, `Team::name` tells Laravel to look for `{team}`: -->
이 규칙은 `team: Team` 핸들러 인수가 팀을 찾는 것과 같은 방식으로 팀을 찾으므로, 슬러그를 사용하는 팀 라우트에서도 동작합니다. 파라미터 이름을 생략하면 Laravel은 모델 이름을 스네이크 케이스로 변환해 사용합니다. 여기서 `Team::name`은 Laravel에 `{team}`을 찾도록 지시합니다:

```rust
#[validate(required, unique(Team::name, ignore = route))]
```

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or check the record in your handler and return an error with [`invalid!`](#adding-errors-after-validation). -->
`ignore = user`는 세션에서 사용자를 읽으므로 세션이 있는 라우트나 [request guard](authentication.md)가 필요합니다. ID를 다른 곳에서 가져오면 [`rules` function](#adding-rules-from-the-request)에서 `Rule::unique(..).ignore(id)`를 추가하거나 핸들러에서 확인한 후 [`invalid!`](#adding-errors-after-validation)로 오류를 반환합니다.

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, like categories that haven't been archived. `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). For example, this rule only accepts categories that aren't archived: -->
보관 처리되지 않은 카테고리처럼 일부 행만 검사 대상에 포함해야 할 때가 있습니다. `filter`는 `unique` 또는 `exists` 규칙의 대상을 [query builder condition](queries.md#conditions)를 충족하는 행으로 제한합니다. 예를 들어, 이 규칙은 보관 처리되지 않은 카테고리만 허용합니다:

```rust
use crate::models::Category;

#[laravel::input]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, for example `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`: `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`&`, `|`, `!`로 조건을 조합하세요. 예를 들면 `filter = Category::active.eq(true) & !Category::hidden.eq(true)`입니다. 테이블 이름을 사용할 때는 `laravel::db::col`로 조건을 작성하세요: `exists("categories", "id", filter = col("archived_at").is_null())`.

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues`처럼 [route model binding](models.md#route-model-binding)을 사용하는 라우트에서는 필터에 바인딩된 모델이 필요한 경우가 많습니다. 여기서는 이슈의 레이블이 URL에 있는 프로젝트에 속해야 합니다. 열을 해당 프로젝트의 키와 비교하려면 조건에 `route::<Project>("project")`를 작성하세요. 이 규칙은 `{project}`가 지정하는 프로젝트를 찾아 열을 해당 프로젝트의 키와 비교합니다:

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
        each(exists(
            Label::id,
            filter = Label::project_id.eq(route::<Project>("project")),
        )),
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

<!-- Since `{project}` matches `Project` in snake case, you may shorten `route::<Project>("project")` to `route::<Project>()`: -->
`{project}`가 스네이크 케이스로 `Project`와 일치하므로, `route::<Project>("project")`를 `route::<Project>()`로 줄일 수 있습니다:

```rust
#[validate(each(exists(
    Label::id,
    filter = Label::project_id.eq(route::<Project>()),
)))]
```

<!-- When a condition needs a route parameter that isn't a model, add the rule in your [`rules` function](#adding-rules-from-the-request). For example, if an invitation's email address must be unique within the team named in the route, read the route parameter and filter `Rule::unique` with it: -->
모델이 아닌 라우트 파라미터가 조건에 필요하면 [`rules` function](#adding-rules-from-the-request)에서 규칙을 추가합니다. 예를 들어 초대 이메일이 라우트가 지정한 팀 안에서 고유해야 한다면 파라미터를 읽어 `Rule::unique`를 필터링합니다.

```rust
use laravel::prelude::*;
use laravel::validation::{Rule, Rules};

use crate::models::Member;

#[laravel::input]
#[validate(authenticated, rules = Self::rules)]
pub struct StoreInvitation {
    #[validate(required, email)]
    email: String,
}

impl StoreInvitation {
    async fn rules(&self, request: &Request, rules: Rules) -> laravel::Result<Rules> {
        let team: i64 = request.route_as("team")?;

        Ok(rules.field(
            "email",
            [Rule::unique(Member::email).filter(Member::team_id.eq(team))],
        ))
    }
}
```

<!-- `Rule::unique` and `Rule::exists` return builders so you may chain options like `ignore` and `filter`. Because a builder has a different type from other rules, combine it with other rules in a tuple rather than an array: -->
`Rule::unique`와 `Rule::exists`은 빌더를 반환하므로 `ignore`와 `filter` 같은 옵션을 체이닝할 수 있습니다. 빌더는 다른 규칙과 타입이 다르므로 배열 대신 튜플에서 다른 규칙과 결합하세요:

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

<!-- When users choose a new password (on your registration and password reset forms, for example), you'll usually want every form to enforce the same complexity requirements. The `password` rule validates a field against your application's default password rules: -->
사용자가 새 비밀번호를 선택할 때(예를 들어 회원 가입 및 비밀번호 재설정 폼에서), 일반적으로 모든 폼에 동일한 복잡도 요구 사항을 적용하고 싶을 것입니다. `password` 규칙은 애플리케이션의 기본 비밀번호 규칙에 따라 필드를 검증합니다:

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

<!--
| Method | Requires |
| --- | --- |
| `PasswordRule::min(8)` | At least 8 characters |
| `max(64)` | At most 64 characters |
| `letters()` | At least one letter |
| `mixed_case()` | At least one uppercase and one lowercase letter |
| `numbers()` | At least one number |
| `symbols()` | At least one symbol, such as punctuation or a space |
-->
| 메서드 | 요구 사항 |
| --- | --- |
| `PasswordRule::min(8)` | 최소 8자 |
| `max(64)` | 최대 64자 |
| `letters()` | 최소 한 개의 영문자 |
| `mixed_case()` | 대문자와 소문자 각각 하나 이상 |
| `numbers()` | 숫자 최소 1개 |
| `symbols()` | 문장 부호나 공백 같은 기호가 하나 이상 포함되어야 함 |

<!-- If a specific form needs different requirements than your application defaults, for example an admin password requiring 12 characters and a symbol, pass those options directly to the `password` rule: -->
특정 폼에 애플리케이션 기본값과 다른 요구 사항이 필요한 경우, 예를 들어 관리자 비밀번호에 12자와 기호가 필요하다면 해당 옵션을 `password` 규칙에 직접 전달하세요:

```rust
#[validate(required, password(min = 12, symbols), confirmed)]
password: Password,
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `current_password` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`current_password`는 필드가 로그인한 사용자의 비밀번호와 일치하는지 확인합니다. 사용자의 비밀번호나 이메일 주소를 변경하는 폼에 사용하세요:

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
선택적 파일에는 `Option<UploadedFile>`를 사용하세요. 이름이 `photos[]`인 `<input type="file" multiple>`에는 `Vec<UploadedFile>`를 사용하면 규칙이 모든 파일을 검사합니다. `min_items`와 `max_items`는 목록에 포함할 수 있는 파일 수를 제한합니다.

<!--
| Attribute | Passes when the field is |
| --- | --- |
| `file` | An uploaded file |
| `image` | A JPEG, PNG, GIF, BMP, or WebP image |
| `mimes("pdf", "video/*")` | A file of one of these types, named by extension (`pdf`) or by MIME type (`video/*` for any video) |
| `extensions("csv")` | A file whose name has one of these extensions |
| `min_kilobytes(10)` | A file of at least 10 kilobytes |
| `max_kilobytes(2048)` | A file of at most 2,048 kilobytes |
-->
| 속성 | 필드가 통과하는 조건 |
| --- | --- |
| `file` | 업로드된 파일인 경우 |
| `image` | JPEG, PNG, GIF, BMP 또는 WebP 이미지인 경우 |
| `mimes("pdf", "video/*")` | 확장자(`pdf`) 또는 MIME 유형(모든 동영상은 `video/*`)으로 지정한 유형 중 하나에 해당하는 파일 |
| `extensions("csv")` | 파일 이름의 확장자가 지정된 확장자 중 하나인 파일 |
| `min_kilobytes(10)` | 크기가 최소 10킬로바이트인 파일 |
| `max_kilobytes(2048)` | 크기가 최대 2,048킬로바이트인 파일 |

<!-- `image` and `mimes` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. -->
`image` 및 `mimes`은 사용자가 지정한 이름이 아니라 파일의 내용을 검사하므로, 이름을 바꾼 텍스트 파일은 `image` 검사를 통과하지 못합니다. SVG는 스크립트를 포함할 수 있으므로 `image` 검사를 통과하지 못합니다.

<!-- A text format such as CSV has nothing in its contents that identifies it, so `mimes("csv")` rejects every CSV file. Check those files with `extensions` instead. It only looks at the end of the file's name (like `.csv`), so it can't tell whether a file named `contacts.csv` really is a CSV. -->
CSV와 같은 텍스트 형식은 내용에 해당 형식을 식별할 수 있는 정보가 없으므로, `mimes("csv")`은 모든 CSV 파일을 거부합니다. 이러한 파일은 대신 `extensions`로 검사하세요. 이는 파일 이름의 끝부분(예: `.csv`)만 확인하므로, 이름이 `contacts.csv`인 파일이 실제로 CSV인지 판단할 수 없습니다.

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size) 미들웨어는 유효성 검사에서 폼을 읽기 전에 너무 큰 폼을 거부하므로, 이 미들웨어의 제한을 가장 큰 `max_kilobytes` 값보다 높게 설정하세요.

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
다른 필드가 특정 값일 때만 필요한 필드도 있습니다. 배송을 원하면 배송 주소가 필수이고 이때 픽업 지침은 의미가 없습니다. 조건에 해당하지 않을 때 생략할 수 있도록 이런 필드는 `Option`으로 선언합니다.

```rust
#[laravel::input]
pub struct StoreShipment {
    #[validate(required, one_of(["ship", "pickup"]))]
    delivery: String,
    #[validate(required_if(delivery, "ship"))]
    address: Option<String>,
    #[validate(prohibited_if(delivery, "ship"))]
    pickup_notes: Option<String>,
}
```

<!--
| Attribute | The field is required, or must be empty |
| --- | --- |
| `required_if(delivery, "ship")` | Required when `delivery` is `ship` |
| `required_unless(delivery, "pickup")` | Required unless `delivery` is `pickup` |
| `required_with(phone, email)` | Required when any of the fields isn't empty |
| `required_with_all(phone, email)` | Required when none of the fields is empty |
| `required_without(phone, email)` | Required when any of the fields is empty |
| `required_without_all(phone, email)` | Required when all of the fields are empty |
| `required_if_accepted(terms)` | Required when the field is [accepted](#presence-and-acceptance) |
| `required_if_declined(terms)` | Required when the field is declined |
| `prohibited_if(delivery, "pickup")` | Empty when `delivery` is `pickup` |
| `prohibited_unless(delivery, "ship")` | Empty unless `delivery` is `ship` |
| `prohibited_if_accepted(terms)` | Empty when the field is accepted |
| `prohibited_if_declined(terms)` | Empty when the field is declined |
| `prohibits(phone, email)` | The other fields must be empty when this one isn't |
| `accepted_if(delivery, "ship")` | Accepted when `delivery` is `ship` |
| `declined_if(delivery, "ship")` | Declined when `delivery` is `ship` |
-->
| 속성 | 필드가 필수이거나 비어 있어야 함 |
| --- | --- |
| `required_if(delivery, "ship")` | `delivery`이 `ship`일 때 필수 |
| `required_unless(delivery, "pickup")` | `delivery`이(가) `pickup`이(가) 아니면 필수 |
| `required_with(phone, email)` | 필드 중 하나라도 비어 있지 않으면 필수 |
| `required_with_all(phone, email)` | 모든 필드가 비어 있지 않을 때 필수 |
| `required_without(phone, email)` | 필드 중 하나라도 비어 있으면 필수 |
| `required_without_all(phone, email)` | 모든 필드가 비어 있을 때 필수 |
| `required_if_accepted(terms)` | 필드가 [accepted](#presence-and-acceptance)인 경우 필수 |
| `required_if_declined(terms)` | 필드가 거부된 경우 필수 |
| `prohibited_if(delivery, "pickup")` | `delivery`이 `pickup`이면 비어 있어야 함 |
| `prohibited_unless(delivery, "ship")` | `delivery`이(가) `ship`이(가) 아니면 비어 있어야 함 |
| `prohibited_if_accepted(terms)` | 필드가 수락되면 비어 있어야 함 |
| `prohibited_if_declined(terms)` | 필드가 거부된 경우 비어 있어야 함 |
| `prohibits(phone, email)` | 이 필드가 비어 있지 않으면 다른 필드는 비어 있어야 합니다 |
| `accepted_if(delivery, "ship")` | `delivery`이 `ship`일 때 허용됨 |
| `declined_if(delivery, "ship")` | `delivery`이 `ship`일 때 거부됨 |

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

<!-- Rules you add in code, for example in a [`rules` function](#adding-rules-from-the-request), work on the request's input directly, so they name fields as the request sends them (like `"phoneNumber"`). -->
코드에서 추가하는 규칙(예: [`rules` function](#adding-rules-from-the-request)에서 추가하는 규칙)은 요청의 입력에 직접 적용되므로, 요청에서 보내는 필드 이름(예: `"phoneNumber"`)을 사용합니다.

<!-- Pass an array to `prohibited_unless` to skip prohibition if the input value matches any value in the array: -->
입력값이 배열의 값 중 하나와 일치하면 금지 규칙을 건너뛰도록 `prohibited_unless`에 배열을 전달합니다:

```rust
#[laravel::input]
pub struct UpdateOrder {
    status: String,
    #[validate(prohibited_unless(status, ["shipped", "delivered"]))]
    tracking_number: Option<String>,
}
```

<!-- The value a rule compares with must match exactly, so `required_if(country, "US")` doesn't apply when the request sends `"us"`. -->
규칙이 비교하는 값은 정확히 일치해야 하므로, 요청에서 `"us"`을 보내면 `required_if(country, "US")`은 적용되지 않습니다.

<!-- Booleans and numbers are more forgiving. HTML forms send every value as text, so a checked checkbox arrives as `"on"` rather than `true`. Laravel accounts for this, so `required_if(enabled, true)` applies whether a JSON client sends `true` or a form sends `"on"`. In the same way, `required_if(count, 2)` matches both `2` and `"2"`. -->
불리언과 숫자는 더 유연합니다. HTML 폼은 모두 텍스트로 보내므로 체크된 체크박스는 `true` 대신 `"on"`으로 옵니다. Laravel은 이를 고려하므로 `required_if(enabled, true)`는 JSON의 `true`와 폼의 `"on"`에 모두 적용됩니다. 마찬가지로 `required_if(count, 2)`는 `2`와 `"2"` 모두에 일치합니다.

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, such as the shipping and billing addresses of a checkout. A JSON client sends each address as an object (`{"shipping": {"city": "Chicago"}}`), and an HTML form names the address's fields with brackets (`<input name="shipping[city]">`). Laravel reads both into the same shape. -->
요청은 때때로 결제 시의 배송 주소와 청구 주소처럼 관련 필드를 객체 안에 중첩합니다. JSON 클라이언트는 각 주소를 객체(`{"shipping": {"city": "Chicago"}}`)로 보내고, HTML 폼은 대괄호를 사용하여 주소의 필드 이름을 지정합니다(`<input name="shipping[city]">`). Laravel은 둘 다 동일한 형태로 읽어 들입니다.

<!-- To validate a nested object, declare it as its own struct marked `#[laravel::input]`, like an `Address` struct. A field of that type (`shipping: Address`) then checks the nested object with the `Address` struct's rules: -->
중첩 객체의 유효성을 검사하려면 `Address` 구조체처럼 `#[laravel::input]`이 지정된 별도의 구조체로 선언하세요. 그러면 해당 타입의 필드(`shipping: Address`)가 `Address` 구조체의 규칙으로 중첩 객체를 검사합니다:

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

<!-- If the shipping address is missing its city, Laravel reports the error under `shipping.city`, so your form can show it next to the right input. The `billing` field is an `Option`, so a customer may leave out the billing address (for example, to be billed at the shipping address). When the request does include a billing address, Laravel checks it with the same `Address` rules. -->
배송 주소에 도시가 누락되면 Laravel은 `shipping.city` 키로 오류를 보고하므로, 폼에서 해당 입력 옆에 오류를 표시할 수 있습니다. `billing` 필드는 `Option`이므로 고객은 청구 주소를 생략할 수 있습니다(예: 배송 주소로 청구받으려는 경우). 요청에 청구 주소가 포함되어 있으면 Laravel은 동일한 `Address` 규칙으로 이를 검사합니다.

<!-- Only `StoreOrder` needs to say who may submit the form (for example, with `#[validate(anyone)]`). The `Address` struct doesn't, because Laravel only checks it as part of an order. -->
폼을 제출할 수 있는 사람은 `StoreOrder`에서만 지정하면 됩니다(예: `#[validate(anyone)]` 사용). Laravel은 `Address` 구조체를 주문의 일부로만 검사하므로, 이 구조체에서는 지정할 필요가 없습니다.

<!-- When you accept a nested object as a map instead of a struct, you may restrict its keys with `allowed_keys` and `required_keys`. For example, you might allow a contact's `name` and `email` while rejecting any other keys, and require that the `email` key is always present (even if its value is `null`): -->
중첩 객체를 구조체 대신 맵으로 받는 경우, `allowed_keys`과 `required_keys`으로 키를 제한할 수 있습니다. 예를 들어 연락처의 `name`과 `email`만 허용하고 다른 키는 모두 거부하면서, `email` 키가 항상 존재하도록 요구할 수 있습니다(값이 `null`인 경우에도):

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

<!-- Laravel reports a value's errors under its key (for example, `titles.fr`). -->
Laravel은 값의 오류를 해당 키(예: `titles.fr`)로 보고합니다.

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

<!-- Rules outside `each(...)` apply to the list itself, so `required` rejects an empty list. Laravel reports an item's errors in "dot" notation, with the item's position in the list: `items.2.quantity` for the quantity of the third item, or `tags.3` for the fourth tag. Forms submit lists with brackets (`tags[]=rust` or `items[0][quantity]=2`), and JSON clients send arrays. -->
`each(...)` 밖의 규칙은 목록 자체에 적용되므로, `required`은 빈 목록을 거부합니다. Laravel은 목록에서 항목의 위치를 포함한 "점" 표기법으로 항목의 오류를 보고합니다. 세 번째 항목의 수량은 `items.2.quantity`로, 네 번째 태그는 `tags.3`로 표시합니다. 폼은 대괄호(`tags[]=rust` 또는 `items[0][quantity]=2`)를 사용하여 목록을 제출하고, JSON 클라이언트는 배열을 전송합니다.

<!--
| Attribute | Passes when the list |
| --- | --- |
| `min_items(1)` | Has at least 1 item |
| `max_items(10)` | Has at most 10 items |
| `distinct` | Has no duplicate items |
| `distinct(email)` | Has no two items with the same `email` |
| `contains(["editor", "reviewer"])` | Includes every one of the listed values |
| `doesnt_contain(["admin", "owner"])` | Includes none of the listed values |
| `list` | Has keys `0`, `1`, `2`, and so on, in order |
-->
| 속성 | 리스트가 통과하는 조건 |
| --- | --- |
| `min_items(1)` | 항목이 1개 이상입니다 |
| `max_items(10)` | 항목이 10개 이하입니다 |
| `distinct` | 중복된 항목이 없습니다 |
| `distinct(email)` | `email`이 같은 항목이 없습니다 |
| `contains(["editor", "reviewer"])` | 나열된 값을 모두 포함합니다 |
| `doesnt_contain(["admin", "owner"])` | 나열된 값을 하나도 포함하지 않습니다 |
| `list` | 키가 `0`, `1`, `2` 등의 순서로 되어 있습니다 |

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
    #[validate(required, contains(["member"]), doesnt_contain(["owner"]), distinct)]
    roles: Vec<String>,
}
```

<!-- Sometimes only one field of each item must be different. For example, when a form invites several people to a team, two invitees may share a name, but each needs their own email address. `distinct` on its own compares whole items, so it wouldn't catch two invitees who share an address but have different names. Name the field inside `distinct` to compare only that field: -->
각 항목에서 특정 필드 하나만 서로 달라야 할 때가 있습니다. 예를 들어 폼을 통해 여러 사람을 팀에 초대할 때, 초대 대상자들의 이름은 같을 수 있지만 각자 고유한 이메일 주소가 필요합니다. `distinct`만 사용하면 항목 전체를 비교하므로 주소는 같지만 이름이 다른 두 초대 대상자를 찾아내지 못합니다. 해당 필드만 비교하려면 `distinct` 안에 필드 이름을 지정합니다:

```rust
#[laravel::input]
pub struct StoreInvites {
    #[validate(required, max_items(50), distinct(email))]
    invitees: Vec<Invitee>,
}

#[laravel::input]
pub struct Invitee {
    #[validate(required, max_length(255))]
    name: String,
    #[validate(required, email)]
    email: String,
}
```

<!-- If the first and third invitees have the same address, Laravel adds an error to both `invitees.0.email` and `invitees.2.email`, so your page can mark each one. `distinct(email)` skips items that leave the field blank. To check a second field on its own, add another rule, as in `distinct(email), distinct(phone)`. -->
첫 번째와 세 번째 초대 대상자의 주소가 같으면 Laravel은 `invitees.0.email`과 `invitees.2.email` 모두에 오류를 추가하므로 페이지에서 각각을 표시할 수 있습니다. `distinct(email)`는 해당 필드가 비어 있는 항목을 건너뜁니다. 두 번째 필드를 별도로 검사하려면 `distinct(email), distinct(phone)`처럼 규칙을 하나 더 추가합니다.

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, like "The email field is required." To show a different name in the messages ("email address" instead of "email", for example), set the field's `label`. To replace a rule's message, chain `.message(...)` directly onto the rule: -->
모든 내장 규칙에는 "The email field is required."와 같이 필드 이름이 포함된 영어 메시지가 있습니다. 메시지에 다른 이름을 표시하려면(예를 들어 "email" 대신 "email address") 필드의 `label`을 설정하세요. 규칙의 메시지를 바꾸려면 규칙에 `.message(...)`을 직접 체이닝하세요:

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

<!-- A missing email now reads "Please enter your email address.", and an invalid one reads "The email address field must be a valid email address." Labels change only the message, not the field's key in `errors`. To show messages and labels in your users' languages, add their translations as the [Localization](localization.md#validation-messages) guide describes. -->
이제 이메일이 누락되면 "Please enter your email address."가 표시되고, 이메일이 유효하지 않으면 "The email address field must be a valid email address."가 표시됩니다. 레이블은 메시지만 변경하며 `errors`의 필드 키는 변경하지 않습니다. 사용자의 언어로 메시지와 레이블을 표시하려면 [Localization](localization.md#validation-messages) 가이드에서 설명하는 대로 번역을 추가합니다.

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `starts_on` has the label "arrival date", and `ends_on` has the label "departure date", the `after(starts_on)` rule on `ends_on` fails with "The departure date field must be a date after arrival date." -->
규칙의 메시지에서 다른 필드를 언급할 때는 해당 필드의 레이블도 사용합니다. 예를 들어 `starts_on`의 레이블이 "arrival date"고 `ends_on`의 레이블이 "departure date"면, `ends_on`의 `after(starts_on)` 규칙은 검증에 실패할 때 "The departure date field must be a date after arrival date."라는 메시지를 표시합니다.

<!-- For a list, put rules that check the whole list (like `distinct`) on the field. Put rules that check one item inside `each(...)`. You may give either kind of rule a custom message, and you may chain `.label(...)` onto `each(...)` to name the items: -->
리스트의 경우, 리스트 전체를 검사하는 규칙(예: `distinct`)은 필드에 지정하세요. 개별 항목을 검사하는 규칙은 `each(...)` 안에 지정하세요. 두 종류의 규칙 모두 사용자 지정 메시지를 설정할 수 있으며, `each(...)`에 `.label(...)`을 체이닝하여 항목의 이름을 지정할 수 있습니다:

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
| 플레이스홀더 | 값 |
| --- | --- |
| `:attribute` | 필드의 레이블. 레이블이 없으면 필드 이름을 단어로 풀어 쓰므로 `last_name`은 "last name"으로 표시됨 |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자를 대문자로 바꾸거나 전체를 대문자로 바꾼 레이블 |
| `:min`, `:max`, `:digits` | 규칙의 제한값 또는 자릿수 |
| `:other`, `:date` | 규칙이 비교 대상으로 사용하는 필드의 레이블 |
| `:value`, `:values` | 규칙이 비교 대상으로 사용하는 값 또는 값들 |
| `:format` | `date_format`의 형식 |
| `:index`, `:position` | 0부터 시작하는 목록 항목의 인덱스 또는 1부터 시작하는 위치 |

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

<!-- The `invalid` message only replaces the message for a value that doesn't fit the field's type. Failures of the rules you declare (`required`, `max_length`, and so on) keep their own messages. -->
`invalid` 메시지는 필드의 타입에 맞지 않는 값에 대한 메시지만 대체합니다. 선언한 규칙(`required`, `max_length` 등)이 실패하면 해당 규칙의 메시지가 그대로 유지됩니다.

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

#[laravel::input]
pub struct StoreArticle {
    #[validate(required, max_length(100), Slug)]
    slug: String,
}
```

<!-- A custom rule is any Rust expression, such as `Slug`, `my_package::Slug`, or `Slug::new().max_length(50)`. To add one in code (for example, in a [`rules` function](#adding-rules-from-the-request)), wrap it with `Rule::custom(Slug)`. -->
사용자 정의 규칙은 `Slug`, `my_package::Slug`, `Slug::new().max_length(50)` 같은 임의의 Rust 표현식입니다. 코드에서 규칙을 추가하려면(예: [`rules` function](#adding-rules-from-the-request)에서) `Rule::custom(Slug)`로 감싸세요.

<!-- `Field` gives the rule what it needs to check: -->
`Field`는 규칙이 검사에 필요한 정보를 제공합니다:

<!--
- `value` is the submitted `InputValue`, or `None` when the field is missing. It holds text, numbers, booleans, arrays, objects, and uploaded files alike, so a custom rule may inspect a file with `value.as_file()` or read text with `value.as_str()`.
- `name` is the field's path (`items.7.slug`, for example).
- `get("other")` reads another field of the same struct, or `None` when the request didn't send it. In a list or map of addresses, `get("country")` reads the same address's country. Use "dot" notation to reach into a nested object (`get("shipping.country")`).
- `input` is the whole request's input, for reading a field outside the current object, like a top-level field from inside a list entry.
-->
- `value`는 제출된 `InputValue`이며, 필드가 없으면 `None`입니다. 텍스트, 숫자, 불리언, 배열, 객체, 업로드된 파일을 모두 담을 수 있으므로, 사용자 정의 규칙에서 `value.as_file()`로 파일을 검사하거나 `value.as_str()`로 텍스트를 읽을 수 있습니다.
- `name`는 필드의 경로입니다(예: `items.7.slug`).
- `get("other")`는 같은 구조체의 다른 필드를 읽으며, 요청에서 해당 필드를 보내지 않았으면 `None`입니다. 주소 목록이나 맵에서 `get("country")`는 같은 주소의 국가를 읽습니다. 중첩된 객체에 접근하려면 "점" 표기법을 사용하세요(`get("shipping.country")`).
- `input`는 요청 전체의 입력이며, 목록 항목 내부에서 최상위 필드를 읽는 경우처럼 현재 객체 외부의 필드를 읽는 데 사용합니다.

<!-- Both `get` and `input` name fields as the request sends them (for example, `"shippingCountry"` for a struct with `#[serde(rename_all = "camelCase")]`), and return `InputValue` values. For example, this rule reads the country of the address it checks: -->
`get`와 `input`는 모두 요청에서 전송된 필드 이름을 사용하며(예: `#[serde(rename_all = "camelCase")]`가 지정된 구조체의 경우 `"shippingCountry"`), `InputValue` 값을 반환합니다. 예를 들어, 다음 규칙은 검사하는 주소의 국가를 읽습니다:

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

<!--
| Placeholder | Value |
| --- | --- |
| `:attribute` | The field's label, or its name in words, so `postal_code` reads "postal code" |
| `:Attribute`, `:ATTRIBUTE` | The same name with its first letter capitalized, or in capitals |
| `:index`, `:position` | For an item in a list, its index from 0, or its position from 1 |
-->
| 플레이스홀더 | 값 |
| --- | --- |
| `:attribute` | 필드의 레이블 또는 필드 이름을 단어로 풀어 쓴 값으로, `postal_code`는 "postal code"로 표시됩니다 |
| `:Attribute`, `:ATTRIBUTE` | 첫 글자를 대문자로 바꾸거나 전체를 대문자로 바꾼 동일한 이름 |
| `:index`, `:position` | 리스트 항목의 경우, 0부터 시작하는 인덱스 또는 1부터 시작하는 위치 |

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

<a name="deserializing-field-values"></a>
<!-- #### Deserializing field values -->
#### Deserializing field values

<!-- If your rule compares several values in an object, you may use `deserialize` to read the object as a struct. For example, a price range may arrive as numbers in JSON or as text from a form. Laravel accepts both when decoding the minimum and maximum as integers: -->
규칙에서 객체의 여러 값을 비교하는 경우, `deserialize`를 사용하여 객체를 구조체로 읽을 수 있습니다. 예를 들어 가격 범위는 JSON의 숫자나 폼의 텍스트로 전달될 수 있습니다. Laravel은 최솟값과 최댓값을 정수로 디코딩할 때 두 형식을 모두 허용합니다:

```rust
#[derive(Deserialize)]
struct Range {
    min: u32,
    max: u32,
}

struct Ordered;

impl ValidationRule for Ordered {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let Some(value) = field.value else {
            return Ok(());
        };

        let range = value.deserialize::<Range>()
            .map_err(|_| field.reject("Enter two whole numbers."))?;

        if range.min > range.max {
            return Err(field.reject("The minimum exceeds the maximum."));
        }

        Ok(())
    }
}
```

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

<!-- Put cheap rules first and add `bail`, so input that's already invalid never reaches the query. An error returned with `?`, like a database outage, stops validation and reaches your error handler, rather than showing up as a field error. -->
처리 비용이 낮은 규칙을 먼저 배치하고 `bail`을 추가하면 이미 유효하지 않은 입력이 쿼리까지 도달하지 않습니다. 데이터베이스 장애처럼 `?`로 반환된 오류는 필드 오류로 표시되는 대신 유효성 검사를 중단하고 오류 핸들러로 전달됩니다.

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
