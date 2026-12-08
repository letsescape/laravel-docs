<!-- # The Prelude -->
# The Prelude

<!--
- [Introduction](#introduction)
- [What the prelude imports](#what-the-prelude-imports)
- [Importing everything else](#importing-everything-else)
- [The testing prelude](#the-testing-prelude)
- [What examples assume](#what-examples-assume)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [What the prelude imports](#what-the-prelude-imports)
- [Importing everything else](#importing-everything-else)
- [The testing prelude](#the-testing-prelude)
- [What examples assume](#what-examples-assume)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most examples in these docs assume Laravel's prelude: -->
이 문서의 예제 대부분은 Laravel의 프렐루드를 사용한다고 가정합니다:

```rust
use laravel::prelude::*;
```

<a name="what-the-prelude-imports"></a>
<!-- ## What the prelude imports -->
## What the prelude imports

<!-- The prelude imports two kinds of item: -->
프렐루드는 두 종류의 항목을 가져옵니다:

<!--
- Extension traits, whose methods work only while the trait is in scope: `OrAbort` for `or_abort`, [`Authorizable`](authorization.md#checking-abilities) for `can` and `authorize`, [`HasFeatures`](feature-flags.md#checking-features) for `features`, [`Str`](strings.md) for string helpers, [`Dates`](time.md) and `ToSpan` for dates and spans, and `IntoResponse` for responses.
- The types and helpers most handlers and route files use: `Application`, `Request`, `Response`, `Redirect`, `Json`, `StatusCode`, `Router`, `Params`, `Inject`, `Session`, and the [`view` function and `data!` macro](views.md).

<a name="importing-everything-else"></a>
-->
- 트레이트가 스코프 안에 있을 때만 메서드를 사용할 수 있는 확장 트레이트: `or_abort`을 위한 `OrAbort`, `can` 및 `authorize`를 위한 [`Authorizable`](authorization.md#checking-abilities), `features`을 위한 [`HasFeatures`](feature-flags.md#checking-features), 문자열 헬퍼를 위한 [`Str`](strings.md), 날짜와 시간 범위를 위한 [`Dates`](time.md) 및 `ToSpan`, 응답을 위한 `IntoResponse`.
- 대부분의 핸들러와 라우트 파일에서 사용하는 타입과 헬퍼: `Application`, `Request`, `Response`, `Redirect`, `Json`, `StatusCode`, `Router`, `Params`, `Inject`, `Session` 및 [`view` function and `data!` macro](views.md).

<a name="importing-everything-else"></a>
<!-- ## Importing everything else -->
## Importing everything else

<!-- Import everything else from its module, such as `laravel::foundation::ServiceProvider` or `laravel::view::View`. Each section's first example shows these imports, and the shorter examples after it assume them. The prelude leaves out `Result` and `Error` because they would shadow the standard library's types, so write `laravel::Result` and `laravel::Error`. -->
그 밖의 모든 항목은 `laravel::foundation::ServiceProvider` 또는 `laravel::view::View`처럼 해당 모듈에서 가져오세요. 각 절의 첫 번째 예제는 이러한 가져오기 구문을 보여 주며, 그 뒤에 나오는 짧은 예제들은 이 구문을 사용한다고 가정합니다. `Result`와 `Error`는 표준 라이브러리의 타입을 가리게 되므로 프렐루드에서 제외됩니다. 따라서 `laravel::Result`와 `laravel::Error`로 작성하세요.

<a name="the-testing-prelude"></a>
<!-- ## The testing prelude -->
## The testing prelude

<!-- Tests use `laravel::testing::prelude` instead. It adds the test clients' traits to the prelude, as [Testing](testing.md) describes. -->
테스트에서는 대신 `laravel::testing::prelude`을 사용합니다. 이는 [Testing](testing.md)에서 설명하는 것처럼 테스트 클라이언트의 트레이트를 프렐루드에 추가합니다.

<a name="what-examples-assume"></a>
<!-- ## What examples assume -->
## What examples assume

<!-- Examples also assume your own application's models, such as `User` and `Post`, as [Models](models.md) describes, and import `serde::{Deserialize, Serialize}`, `serde_json::json`, and `tokio` items such as `tokio::fs` where needed. The skeleton depends on all three crates. -->
예제는 또한 [Models](models.md)에서 설명하는 것처럼 `User` 및 `Post`과 같은 애플리케이션 자체의 모델을 사용한다고 가정하며, 필요한 곳에서 `tokio::fs`과 같은 `serde::{Deserialize, Serialize}`, `serde_json::json` 및 `tokio` 항목을 가져옵니다. 스켈레톤은 이 세 크레이트 모두에 의존합니다.
