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
アプリケーション内のほとんどのファイルは、リクエスト、レスポンス、リダイレクト、ルーター、ビューなど、共通する少数のLaravelの型を使います。それぞれをインポートする代わりに、ファイルの先頭でLaravelのpreludeをインポートできます。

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
このドキュメントのほとんどの例は、このインポートを前提としています。

<a name="what-the-prelude-includes"></a>
<!-- ## What the prelude includes -->
## What the prelude includes

<!-- The prelude includes the types most handlers and route files use: -->
preludeには、ほとんどのハンドラーやルートファイルで使用する型が含まれています。

<!--
- `Request`, `Response`, `Redirect`, `Json`, `Query`, and `StatusCode`
- `Router` and `Params` for your routes
- `Session`, `Inject`, and `Application`
- `Valid` for [validated input](validation.md#validation-quickstart), and `Authenticated` for [the logged-in user](authentication.md#retrieving-the-logged-in-user)
- The `route!` and `redirect!` macros for [route URLs](urls.md#urls-for-routes) and [redirects](responses.md#redirecting-to-routes)
- The `view` function and `data!` macro for [views](views.md)
- The `Enum` and `Newtype` derives, for your own enums and single-field structs in [model columns](models.md#enum-columns) and [form fields](validation.md#enum-and-id-fields)
-->
- `Request`、`Response`、`Redirect`、`Json`、`Query`、`StatusCode`
- ルートで使う `Router` と `Params`
- `Session`、`Inject`、`Application`
- [validated input](validation.md#validation-quickstart)用の `Valid` と、[the logged-in user](authentication.md#retrieving-the-logged-in-user)用の `Authenticated`
- [route URLs](urls.md#urls-for-routes)と[redirects](responses.md#redirecting-to-routes)用の `route!` および `redirect!` マクロ
- [views](views.md)用の `view` 関数と `data!` マクロ
- [model columns](models.md#enum-columns)や[form fields](validation.md#enum-and-id-fields)で独自の列挙型や単一フィールド構造体に使う `Enum` と `Newtype` のderive

<!-- It also adds methods to types you already use: -->
すでに使用している型にもメソッドを追加します。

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
- 結果に[adding error context](errors.md#adding-context)を行うための `context` と `with_context`
- オプションの `or_abort`
- [authorization](authorization.md#checking-abilities)用の `can` と `authorize`
- [feature flags](feature-flags.md#checking-features)用の `features`
- [database validation rules](validation.md#database-records)用の `Rule::unique` と `Rule::exists`
- `snake` などの[String helpers](strings.md)と `is_past` などの[date helpers](time.md)
- `5.minutes()` などの時間間隔
- レスポンスの `with_cookie` と `without_cookie`
- [eager loading](model-relationships.md#eager-loading)用の、モデルのリストの `load` とリレーションの `with`

<!-- These methods come from traits, so they only work in files that import the prelude. If the compiler says a method such as `or_abort` doesn't exist, check the file's imports. -->
これらのメソッドはトレイトによって提供されるため、preludeをインポートしたファイルでのみ使えます。コンパイラに `or_abort` などのメソッドが存在しないと言われた場合は、そのファイルのインポートを確認してください。

<a name="importing-everything-else"></a>
<!-- ## Importing everything else -->
## Importing everything else

<!-- Import everything else from its own module, such as `laravel::foundation::ServiceProvider` or `laravel::view::View`. The first example in each section of these docs shows its imports, and the examples after it assume them. -->
それ以外は、`laravel::foundation::ServiceProvider` や `laravel::view::View` のように、それぞれのモジュールからインポートしてください。各節の最初の例にインポートを示しており、以降の例はそれを前提としています。

<!-- The prelude leaves out Laravel's `Result` and `Error` types so they don't replace Rust's own. Write them as `laravel::Result` and `laravel::Error`, as the handler above does. -->
preludeにはLaravelの `Result` と `Error` は含まれません。Rust自身の型を置き換えないためです。上のハンドラーのように、`laravel::Result` と `laravel::Error` と記述してください。

<a name="the-testing-prelude"></a>
<!-- ## The testing prelude -->
## The testing prelude

<!-- In your tests, import the testing prelude instead. It includes everything in the prelude, plus what your tests need to exercise your application: -->
テストでは、テスト用のpreludeをインポートしてください。通常のpreludeのすべてに加え、アプリケーションをテストするために必要なものが含まれています。

<!--
- `get`, `post`, and the other request methods, to send requests to your application
- `command`, to run your console commands
- `assert_database_has` and the other database assertions
- The `json!` macro, for JSON request bodies and assertions
-->
- アプリケーションにリクエストを送る `get`、`post` などのリクエストメソッド
- コンソールコマンドを実行する `command`
- `assert_database_has` などのデータベースアサーション
- JSONのリクエストボディやアサーションで使う `json!` マクロ

<!-- With that one import, a test can send a request and check what your application stored: -->
この一つのインポートだけで、テストからリクエストを送り、アプリケーションが保存した内容を確認できます。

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
自分でテストを書く準備ができたら、[testing guide](testing.md)を参照してください。ログイン済みユーザーとしての実行やデータベースの確認から、HTTPリクエストの偽装や時刻の移動まで、テストクライアントでできることを説明しています。
