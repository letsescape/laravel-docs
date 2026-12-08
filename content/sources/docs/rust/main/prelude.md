# The Prelude

- [Introduction](#introduction)
- [What the prelude imports](#what-the-prelude-imports)
- [Importing everything else](#importing-everything-else)
- [The testing prelude](#the-testing-prelude)
- [What examples assume](#what-examples-assume)

<a name="introduction"></a>
## Introduction

Most examples in these docs assume Laravel's prelude:

```rust
use laravel::prelude::*;
```

<a name="what-the-prelude-imports"></a>
## What the prelude imports

The prelude imports two kinds of item:

- Extension traits, whose methods work only while the trait is in scope: `OrAbort` for `or_abort`, [`Authorizable`](authorization.md#checking-abilities) for `can` and `authorize`, [`HasFeatures`](feature-flags.md#checking-features) for `features`, [`Str`](strings.md) for string helpers, [`Dates`](time.md) and `ToSpan` for dates and spans, and `IntoResponse` for responses.
- The types and helpers most handlers and route files use: `Application`, `Request`, `Response`, `Redirect`, `Json`, `StatusCode`, `Router`, `Params`, `Inject`, `Session`, and the [`view` function and `data!` macro](views.md).

<a name="importing-everything-else"></a>
## Importing everything else

Import everything else from its module, such as `laravel::foundation::ServiceProvider` or `laravel::view::View`. Each section's first example shows these imports, and the shorter examples after it assume them. The prelude leaves out `Result` and `Error` because they would shadow the standard library's types, so write `laravel::Result` and `laravel::Error`.

<a name="the-testing-prelude"></a>
## The testing prelude

Tests use `laravel::testing::prelude` instead. It adds the test clients' traits to the prelude, as [Testing](testing.md) describes.

<a name="what-examples-assume"></a>
## What examples assume

Examples also assume your own application's models, such as `User` and `Post`, as [Models](models.md) describes, and import `serde::{Deserialize, Serialize}`, `serde_json::json`, and `tokio` items such as `tokio::fs` where needed. The skeleton depends on all three crates.
