<!-- # The Prelude -->
# The Prelude

- [Introduction](#introduction)
- [What the prelude includes](#what-the-prelude-includes)
- [Importing everything else](#importing-everything-else)
- [The testing prelude](#the-testing-prelude)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most files in your application use the same handful of Laravel types: requests, responses, redirects, the router, and views. Instead of importing each one, you may import Laravel's prelude at the top of the file: -->
애플리케이션의 대부분 파일은 요청, 응답, 리다이렉트, 라우터, 뷰 등 같은 몇 가지 Laravel 타입을 사용합니다. 각각 가져오는 대신 파일 상단에서 Laravel의 prelude를 가져올 수 있습니다.

```rust
use laravel::prelude::*;

#[laravel::input]
pub struct Rename {
    name: Option<String>,
}

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let name = request.parse::<Rename>()?.name.or_abort(422)?;

    // ...

    Ok(Redirect::back())
}
```

<!-- Most examples in these docs assume this import. -->
이 문서의 대부분 예제는 이 가져오기 구문이 있다고 가정합니다.

<a name="what-the-prelude-includes"></a>
<!-- ## What the prelude includes -->
## What the prelude includes

<!-- The prelude includes the types most handlers and route files use: -->
prelude에는 대부분의 핸들러와 라우트 파일에서 사용하는 타입이 포함됩니다.

<!--
- `Request`, `Response`, `Redirect`, `Json`, `Query`, and `StatusCode`
- `Router` and `Params` for your routes
- `Session`, `Inject`, and `Application`
- `Valid` for [validated input](validation.md#validation-quickstart), and `Authenticated` for [the logged-in user](authentication.md#retrieving-the-logged-in-user)
- The `route!` and `redirect!` macros for [route URLs](urls.md#urls-for-routes) and [redirects](responses.md#redirecting-to-routes)
- The `view` function and `data!` macro for [views](views.md)
- The `Enum` and `Newtype` derives, for your own enums and single-field structs in [model columns](models.md#enum-columns) and [form fields](validation.md#enum-and-id-fields)
-->
- `Request`, `Response`, `Redirect`, `Json`, `Query`, `StatusCode`
- 라우트에 사용하는 `Router`와 `Params`
- `Session`, `Inject`, `Application`
- [validated input](validation.md#validation-quickstart)에 사용하는 `Valid`와 [the logged-in user](authentication.md#retrieving-the-logged-in-user)에 사용하는 `Authenticated`
- [route URLs](urls.md#urls-for-routes)와 [redirects](responses.md#redirecting-to-routes)에 사용하는 `route!`와 `redirect!` 매크로
- [views](views.md)에 사용하는 `view` 함수와 `data!` 매크로
- [model columns](models.md#enum-columns)와 [form fields](validation.md#enum-and-id-fields)에서 사용자 정의 열거형과 단일 필드 구조체에 사용하는 `Enum`과 `Newtype` derive

<!-- It also adds methods to types you already use: -->
이미 사용하는 타입에도 메서드를 추가합니다.

<!--
- `context` and `with_context` on results, for [adding error context](errors.md#adding-context)
- `or_abort` on options
- `can` and `authorize` for [authorization](authorization.md#checking-abilities)
- `features` for [feature flags](feature-flags.md#checking-features)
- `Rule::unique` and `Rule::exists` for [database validation rules](validation.md#database-records)
- [String helpers](strings.md) such as `snake`, and [date helpers](time.md) such as `is_past`
- Spans such as `5.minutes()`
- `with_cookie` and `without_cookie` on responses
- `load` on a list of models and `with` on a relation, for [eager loading](model-relationships.md#eager-loading)
-->
- 결과에 [adding error context](errors.md#adding-context)를 위한 `context`와 `with_context`
- 옵션의 `or_abort`
- [authorization](authorization.md#checking-abilities)을 위한 `can`과 `authorize`
- [feature flags](feature-flags.md#checking-features)를 위한 `features`
- [database validation rules](validation.md#database-records)를 위한 `Rule::unique`와 `Rule::exists`
- `snake` 같은 [String helpers](strings.md)와 `is_past` 같은 [date helpers](time.md)
- `5.minutes()` 같은 시간 간격
- 응답의 `with_cookie`와 `without_cookie`
- [eager loading](model-relationships.md#eager-loading)을 위한 모델 목록의 `load`와 연관관계의 `with`

<!-- These methods come from traits, so they only work in files that import the prelude. If the compiler says a method such as `or_abort` doesn't exist, check the file's imports. -->
이 메서드는 트레이트에서 제공하므로 prelude를 가져온 파일에서만 동작합니다. 컴파일러가 `or_abort` 같은 메서드가 없다고 하면 해당 파일의 가져오기 구문을 확인하세요.

<a name="importing-everything-else"></a>
<!-- ## Importing everything else -->
## Importing everything else

<!-- Import everything else from its own module, such as `laravel::foundation::ServiceProvider` or `laravel::view::View`. The first example in each section of these docs shows its imports, and the examples after it assume them. -->
나머지는 `laravel::foundation::ServiceProvider`나 `laravel::view::View`처럼 해당 모듈에서 가져오세요. 이 문서의 각 절 첫 예제에는 가져오기 구문이 있으며, 이후 예제는 해당 구문이 있다고 가정합니다.

<!-- The prelude leaves out Laravel's `Result` and `Error` types so they don't replace Rust's own. Write them as `laravel::Result` and `laravel::Error`, as the handler above does. -->
prelude는 Rust 자체 타입을 대체하지 않도록 Laravel의 `Result`와 `Error` 타입을 제외합니다. 위 핸들러처럼 `laravel::Result`와 `laravel::Error`로 작성하세요.

<a name="the-testing-prelude"></a>
<!-- ## The testing prelude -->
## The testing prelude

<!-- In your tests, import the testing prelude instead. It includes everything in the prelude, plus what your tests need to exercise your application: -->
테스트에서는 테스트용 prelude를 가져오세요. 일반 prelude의 모든 항목과 함께 애플리케이션을 테스트하는 데 필요한 항목이 포함됩니다.

<!--
- `get`, `post`, and the other request methods, to send requests to your application
- `command`, to run your console commands
- `assert_database_has` and the other database assertions
- The `json!` macro, for JSON request bodies and assertions
-->
- 애플리케이션에 요청을 보내는 `get`, `post`와 그 밖의 요청 메서드
- 콘솔 명령어를 실행하는 `command`
- `assert_database_has`와 그 밖의 데이터베이스 단언
- JSON 요청 본문과 단언에 사용하는 `json!` 매크로

<!-- With that one import, a test can send a request and check what your application stored: -->
이 가져오기 구문 하나만으로 테스트에서 요청을 보내고 애플리케이션이 저장한 내용을 확인할 수 있습니다.

```rust
use laravel::testing::prelude::*;

#[laravel::test]
async fn messages_can_be_posted(app: Application) {
    app.post("/messages")
        .json(json!({ "body": "Hello!" }))
        .await
        .assert_redirect();

    app.assert_database_has("messages", json!({ "body": "Hello!" })).await;
}
```

<!-- When you're ready to write tests of your own, the [testing guide](testing.md) walks you through everything the test client can do, from acting as a logged-in user and checking your database to faking HTTP requests and traveling through time. -->
직접 테스트를 작성할 준비가 됐다면 [testing guide](testing.md)를 읽어보세요. 로그인한 사용자로 동작하거나 데이터베이스를 확인하는 방법부터 HTTP 요청을 가짜로 처리하고 시간을 이동하는 방법까지 테스트 클라이언트의 모든 기능을 안내합니다.
