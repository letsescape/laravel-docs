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
このドキュメントのほとんどの例は、Laravelのpreludeを前提としています。

```rust
use laravel::prelude::*;
```

<a name="what-the-prelude-imports"></a>
<!-- ## What the prelude imports -->
## What the prelude imports

<!-- The prelude imports two kinds of item: -->
preludeは2種類のアイテムをインポートします。

<!--
- Extension traits, whose methods work only while the trait is in scope: `OrAbort` for `or_abort`, [`Authorizable`](authorization.md#checking-abilities) for `can` and `authorize`, [`HasFeatures`](feature-flags.md#checking-features) for `features`, [`Str`](strings.md) for string helpers, [`Dates`](time.md) and `ToSpan` for dates and spans, and `IntoResponse` for responses.
- The types and helpers most handlers and route files use: `Application`, `Request`, `Response`, `Redirect`, `Json`, `StatusCode`, `Router`, `Params`, `Inject`, `Session`, and the [`view` function and `data!` macro](views.md).

<a name="importing-everything-else"></a>
-->
- トレイトがスコープ内にある場合にのみメソッドを使用できる拡張トレイト：`or_abort`用の`OrAbort`、`can`と`authorize`用の[`Authorizable`](authorization.md#checking-abilities)、`features`用の[`HasFeatures`](feature-flags.md#checking-features)、文字列ヘルパー用の[`Str`](strings.md)、日付と期間用の[`Dates`](time.md)と`ToSpan`、レスポンス用の`IntoResponse`。
- ほとんどのハンドラーやルートファイルで使用する型とヘルパー：`Application`、`Request`、`Response`、`Redirect`、`Json`、`StatusCode`、`Router`、`Params`、`Inject`、`Session`、[`view` function and `data!` macro](views.md)。

<a name="importing-everything-else"></a>
<!-- ## Importing everything else -->
## Importing everything else

<!-- Import everything else from its module, such as `laravel::foundation::ServiceProvider` or `laravel::view::View`. Each section's first example shows these imports, and the shorter examples after it assume them. The prelude leaves out `Result` and `Error` because they would shadow the standard library's types, so write `laravel::Result` and `laravel::Error`. -->
それ以外はすべて、`laravel::foundation::ServiceProvider`や`laravel::view::View`など、それぞれのモジュールからインポートしてください。各セクションの最初の例にこれらのインポートを示しており、それ以降の短い例では、それらがインポート済みであることを前提としています。`Result`と`Error`は標準ライブラリの型をシャドーイングしてしまうため、preludeには含まれていません。そのため、`laravel::Result`と`laravel::Error`と記述してください。

<a name="the-testing-prelude"></a>
<!-- ## The testing prelude -->
## The testing prelude

<!-- Tests use `laravel::testing::prelude` instead. It adds the test clients' traits to the prelude, as [Testing](testing.md) describes. -->
テストでは代わりに`laravel::testing::prelude`を使用します。[Testing](testing.md)で説明しているように、これはテストクライアントのトレイトをpreludeに追加します。

<a name="what-examples-assume"></a>
<!-- ## What examples assume -->
## What examples assume

<!-- Examples also assume your own application's models, such as `User` and `Post`, as [Models](models.md) describes, and import `serde::{Deserialize, Serialize}`, `serde_json::json`, and `tokio` items such as `tokio::fs` where needed. The skeleton depends on all three crates. -->
例では、[Models](models.md)で説明しているように、`User`や`Post`など、独自のアプリケーションのモデルも前提としています。また、必要に応じて、`tokio::fs`などのアイテムを`serde::{Deserialize, Serialize}`、`serde_json::json`、`tokio`からインポートします。スケルトンは、この3つのクレートすべてに依存しています。
