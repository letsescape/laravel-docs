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
バリデーションでは、アプリケーションが受け取った入力を使う前に確認できます。たとえば、登録フォームにはメールアドレスが必要で、APIクライアントが商品を `-3` 個注文できてはいけません。Laravelでは想定する入力をRustの構造体で表し、フィールドにルールを付けます。すべてのルールを通過した場合だけ、ハンドラーが構造体を受け取ります。失敗するとフォームへ戻し、修正が必要な内容を表示します。APIクライアントにはエラー一覧のJSONレスポンスを返します。

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write rules of your own. To see how the pieces fit together, let's look at a complete example of validating a form. -->
Laravelにはテキスト、数値、日付、メールアドレスなどの形式、ファイル、データベースレコード用のルールがあり、独自のルールも書けます。各要素の関係を理解するため、フォームのバリデーションの完全な例を見てみましょう。

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- For example, say your application lets users write blog posts. In `src/routes/web.rs`, one route shows the form for a new post, and another stores the post once the user submits the form: -->
ユーザーがブログ記事を投稿できるアプリケーションを例にします。`src/routes/web.rs` の一方のルートが新規投稿フォームを表示し、もう一方が送信された投稿を保存します。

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
続いて投稿ハンドラーのモジュールで、フォーム入力を構造体として記述します。`#[laravel::input(fills = Post)]` を付けると `Deserialize` と `Validate` が導出され、`Post` に保存できます。各フィールドのルールは `#[validate(...)]` 属性で指定します。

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
Laravelは記述した順序で各フィールドのルールを検査します。使用できるルールは [available rules](#rules) を参照してください。

<!-- `#[validate(anyone)]` says that anyone who can reach the route may submit the form. Every type you validate from a request must say who may submit it. So a handler that validates a type without `anyone`, `authenticated`, or an [`authorize` function](#authorizing-the-request) doesn't compile. To keep the focus on the rules, the rule examples later on this page leave this attribute out, but your own types need it. -->
`#[validate(anyone)]` は、そのルートに到達できる誰でもフォームを送信できることを示します。リクエストから検証するすべての型は、送信できる人を指定する必要があります。`anyone`、`authenticated`、[`authorize` function](#authorizing-the-request) のない型を検証するハンドラーはコンパイルできません。このページの後半の例ではルールに集中するため属性を省いていますが、実際の型には必要です。

<!-- A `String` field accepts only text, and a number field such as `u32` accepts only numbers that fit it, so you don't need rules for the type. -->
`String` フィールドはテキストだけを受け取り、`u32` などの数値フィールドは型に収まる数値だけを受け取るため、型を検査するルールは不要です。

<a name="handling-the-request"></a>
<!-- ### Handling the request -->
### Handling the request

<!-- Now take a `Valid<T>` argument in your `store` handler. It must be the handler's last argument, because it reads the request's body: -->
次に `store` ハンドラーで `Valid<T>` 引数を受け取ります。リクエスト本文を読むため、最後の引数にする必要があります。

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
`store` ハンドラーは、入力が構造体に適合し、すべてのルールを通過した場合だけ実行されます。失敗するとLaravelがエラー付きでフォームへ戻し、ハンドラーは実行されません。

<a name="saving-the-input-to-a-model"></a>
<!-- `fills = Post` makes `StorePost` a fill struct for the `Post` model. Each of its fields fills the `Post` column of the same name, and `..form` at the end of `create!` copies the fields into the new post. A fill struct also lists the only columns a request may write. Laravel ignores any submitted field that the struct doesn't declare, so a user can't add `is_admin=1` to the form and change a column you never showed them. To learn more, check out the models guide's section on [fill structs](models.md#fill-structs). -->
`fills = Post` は `StorePost` を `Post` モデルのfill構造体にします。各フィールドが同名の `Post` カラムを埋め、`create!` の末尾の `..form` が新しい投稿へフィールドをコピーします。fill構造体は、リクエストが書き込めるカラムだけを列挙する役割もあります。Laravelは構造体にない送信フィールドを無視するため、ユーザーは `is_admin=1` を追加して公開されていないカラムを変更できません。詳細はモデルガイドの [fill structs](models.md#fill-structs) を参照してください。

<a name="reading-the-request-with-the-input"></a>
<!-- `Valid<T>` and `Request` both read the request's body, so a handler can't take both. If your handler needs the request too, take a `ValidRequest<T>` as its last argument instead. It validates `T` as `Valid<T>` does, and its `into_parts` method returns the input and the request. For example, if your `posts` table has an `ip_address` column for moderating spam, this handler records the address each post came from: -->
`Valid<T>` と `Request` はどちらもリクエスト本文を読むため、同じハンドラーで両方は受け取れません。リクエストも必要な場合、最後の引数を `ValidRequest<T>` にします。`Valid<T>` と同様に `T` を検証し、`into_parts` で入力とリクエストを返します。たとえば、スパム管理用に `posts` テーブルに `ip_address` カラムがある場合、次のハンドラーは投稿元のアドレスを記録します。

```rust
use laravel::validation::ValidRequest;

pub async fn store(input: ValidRequest<StorePost>) -> laravel::Result<Redirect> {
    let (form, request) = input.into_parts();

    let post = create!(Post { ip_address: request.ip().to_string(), ..form }).await?;

    Ok(redirect!(show, post.id))
}
```

<!-- If you only need to read the input, you don't need `into_parts`. You may read the input's fields through the `ValidRequest` itself, as in `input.title`, and its `request` method returns the request. -->
入力を読むだけなら `into_parts` は不要です。`input.title` のように `ValidRequest` 自体からフィールドを読めて、`request` メソッドはリクエストを返します。

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty, such as the date a post should be published, declare the field as an `Option`. Laravel's default `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field receives `null` as `None`. If the user does fill in the field, the field's other rules still check the value: -->
投稿の公開日など、ユーザーが空にできるフィールドは `Option` で宣言します。Laravelの標準の `TrimStrings` と `ConvertEmptyStringsToNull` [middleware](middleware.md) はバリデーション前に空のテキストを `null` に変換し、`Option` フィールドは `null` を `None` として受け取ります。値が入力されていれば、そのフィールドのほかのルールも検査します。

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
`max_length` や `date` など通常のルールは、欠落フィールドと空文字列をスキップします。`null` は `Option` などnullableなフィールドでだけスキップします。空の値を失敗させるには `required` を追加します。

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- An `Option` field can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field typically means "keep the current value", and `null` means "clear it". -->
`Option` フィールドでは、リクエストで省略されたフィールドと空で送信されたフィールドを区別できません。HTMLフォームは全フィールドを送るため、通常は問題ありません。JSONの `PATCH` や変更分だけを送るInertiaフォームは、未変更のフィールドを省略します。この場合、欠落は通常「現在値を保持」、`null` は「値を消去」を意味します。

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and validation skips all of its rules, `required` included. A field the request sends is `Sometimes::Present`, and its rules run as usual: -->
そのようなフィールドは `Sometimes<T>` で宣言します。省略されたフィールドは `Sometimes::Missing` となり、`required` を含む全ルールをスキップします。送信されたフィールドは `Sometimes::Present` となり、通常どおり検証します。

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

| リクエスト | `name` | `bio` |
| --- | --- | --- |
| 両方のフィールドを省略 | `Missing` | `Missing` |
| `name` を `"Taylor"` で送信 | `Present("Taylor")` | `Missing` |
| `bio` を `null` または空で送信 | `Missing` | `Present(None)` |
| `name` を `null` または空で送信 | 失敗: "The name field is required." | `Missing` |

<!-- So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does. -->
そのため、`Sometimes` フィールドの `required` は「送信された場合は空でない」という意味です。送信された `Sometimes<String>` は `required` がなくてもテキストが必要です。送信した値を空にできるようにするには、`bio` のように `Sometimes<Option<String>>` で宣言します。

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. When you save a [fill struct](#saving-the-input-to-a-model) to a model, Laravel skips every `Missing` field, so those columns keep their current values. To learn more, check out the models guide's section on [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends). -->
ハンドラーではフィールドをパターンマッチするかヘルパーを使います。`present()` は送信値を `Option` で返し、`is_missing()` は省略されたか、`is_null()` は `Sometimes<Option<T>>` が空で送られたかを示します。[fill struct](#saving-the-input-to-a-model) をモデルへ保存するとき、Laravelはすべての `Missing` フィールドをスキップして現在のカラム値を保持します。詳細は [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) を参照してください。

<a name="enum-and-id-fields"></a>
<!-- ### Enum and ID fields -->
### Enum and ID fields

<!-- A form often offers a fixed set of choices, such as whether a new post is a draft or published right away. To accept one of those choices, declare the field as your own enum and derive `Enum` for it, as you would for an [enum column](models.md#enum-columns). The field then accepts only the variants' Serde names, so with `#[serde(rename_all = "snake_case")]`, `visibility=published` decodes to `Visibility::Published` and `visibility=archived` fails validation: -->
フォームでは、新規投稿を下書きにするか即時公開するかなど、固定の選択肢を提供することがよくあります。受け取るには独自の列挙型でフィールドを宣言し、[enum column](models.md#enum-columns) と同様に `Enum` を導出します。フィールドはバリアントのSerde名だけを受け付けるため、`#[serde(rename_all = "snake_case")]` なら `visibility=published` は `Visibility::Published` になり、`visibility=archived` はバリデーションに失敗します。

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
`one_of` や `distinct` などのルールはSerde名でバリアントを比較するため、Rustの名前ではなく `one_of("draft")` と記述します。

<!-- Some applications wrap IDs in their own types, so a `CategoryId` can't be passed where a `UserId` belongs. Derive `Newtype` for such a wrapper, and the field accepts and validates the same input as the type it wraps: -->
IDを独自の型で包み、`UserId` の位置に `CategoryId` を渡せないようにするアプリケーションもあります。そのラッパーに `Newtype` を導出すると、内部の型と同じ入力を受け取り、検証します。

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
検証や保存前にフィールドの大文字小文字を正規化したい場合があります。メールを小文字にして入力形式にかかわらずデータベースの一意インデックスで一致させたり、国やクーポンのコードを大文字にしたりする場合です。入力やクエリ構造体の文字列フィールドに `#[transform(lowercase)]` または `#[transform(uppercase)]` を付けられます。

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
Laravelはリクエストが構造体にバインドされるとすぐに `#[transform(..)]` を実行し、バリデーションルール、動的な `rules` フック、ハンドラーは変換後の値を使います。`Taylor@Example.com` が送られると、`unique` は `taylor@example.com` で検索し、ハンドラーも `taylor@example.com` を受け取ります。ブラウザーフォームのバリデーションに失敗した場合、以前の入力には元の入力値を保持します。

<!-- `#[transform(..)]` works on `String` fields, `Newtype` wrappers around `String`, and `Option`, `Sometimes`, `Box`, `Vec`, set, and map fields that hold strings. It applies across `Valid<T>`, `ValidRequest<T>`, `request.parse()`, `request.json()`, and `Query<T>`. To transform a field across every request regardless of which struct binds it, use a middleware with [`transform_input`](requests.md#transforming-input) instead. -->
`#[transform(..)]` は `String`、`String` を包む `Newtype`、文字列を保持する `Option`、`Sometimes`、`Box`、`Vec`、集合、マップのフィールドで動作します。`Valid<T>`、`ValidRequest<T>`、`request.parse()`、`request.json()`、`Query<T>` に適用されます。バインドする構造体にかかわらずすべてのリクエストで変換するには、[`transform_input`](requests.md#transforming-input) を使うミドルウェアを利用してください。

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you'll want to stop checking a field after its first failure, such as to skip a database query for a title that's already too long. To do so, add `bail` to the field's rules. In this example, if the title is longer than 255 characters, the `unique` rule never queries the database: -->
すでに長すぎるタイトルでデータベース照会を省くなど、最初の失敗後にフィールドの検査を止めたい場合があります。ルールに `bail` を追加します。次の例ではタイトルが255文字を超えると、`unique` はデータベースを照会しません。

```rust
#[validate(bail, required, max_length(255), unique(Post::title))]
title: String,
```

<!-- `bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `required` fails, Laravel skips the rest of that field's rules even without `bail`. -->
`bail` が止めるのは自身のフィールドだけです。他は引き続き検証されるので、ユーザーは修正が必要な全フィールドを確認できます。`required` などの [presence rule](#presence-and-acceptance) が失敗した場合、`bail` がなくてもそのフィールドの残りのルールをスキップします。

<a name="validation-responses"></a>
<!-- ### Validation responses -->
### Validation responses

<!-- When validation fails, Laravel responds based on the kind of request: -->
バリデーションに失敗すると、Laravelはリクエストの種類に応じて応答します。

<!--
- A browser form on a route in the `web` group gets a redirect back to the previous page. The errors and the submitted input go in the session, so the form can [show them](#errors-and-old-input).
- An [Inertia](inertia.md#validation-errors) form gets the same redirect, and the page receives the errors in its `errors` prop.
- A request that expects JSON, or a route in the `api` group, gets a `422 Unprocessable Content` with the errors as JSON.
- A browser request to a route without a session can't carry errors through a redirect, so it gets the `422` error page.
-->
- `web` グループのブラウザーフォームは前のページにリダイレクトされます。フォームで表示できるよう、エラーと入力をセッションへ保存します。[show them](#errors-and-old-input) を参照してください。
- [Inertia](inertia.md#validation-errors) フォームも同じリダイレクトを受け、ページの `errors` propにエラーが渡ります。
- JSONを期待するリクエストや `api` グループのルートには、エラーのJSONと `422 Unprocessable Content` を返します。
- セッションのないルートへのブラウザーリクエストでは、リダイレクトでエラーを渡せないため、`422` エラーページを返します。

<!-- The JSON response has a `message` with the first error and a count of the rest, and an `errors` object with each field's messages. Nested fields use dots in their keys: -->
JSONレスポンスの `message` は最初のエラーと残りの件数を含み、`errors` オブジェクトには各フィールドのメッセージが入ります。入れ子フィールドのキーにはドットを使います。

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
Webルートでバリデーションが失敗すると、Laravelはエラー付きでユーザーを戻すため、ページの各フィールド横やフォーム上の要約に表示できます。

<!-- #### Inertia -->
#### Inertia

<!-- If your application uses [Inertia](inertia.md#validation-errors), Laravel populates the page's `errors` prop automatically while keeping the user's input intact. Inertia's `<Form>` component exposes `errors` through its render prop, so you can show an individual field's message or loop through every error on the form: -->
[Inertia](inertia.md#validation-errors) を使うと、Laravelは入力を保持しつつページの `errors` propを自動で設定します。Inertiaの `<Form>` はrender propで `errors` を公開するため、個別フィールドのメッセージ表示や全エラーのループができます。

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
MiniJinjaでサーバー側テンプレートを描画すると、Laravelは次のリクエスト用にエラーと入力をセッションへフラッシュ保存します。`error` で最初のフィールドエラーを読み、`old` で入力値を戻します。初回表示のデフォルト値は第2引数に渡します。

```html
<!-- resources/views/posts/create.html -->

<label for="title">Title</label>
<input id="title" name="title" value="{{ old('title', '') }}">

{% if error('title') %}
    <p class="error">{{ error('title') }}</p>
{% endif %}
```

<!-- Your views also receive every error in an `errors` map, keyed by field, so `errors.title` holds all of the title's messages. To list every message above the form, loop over the map: -->
ビューはフィールドをキーとする `errors` マップも受け取るため、`errors.title` にタイトルの全メッセージが入ります。フォーム上に一覧表示するにはマップをループします。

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
エラー表示を含む完全なフォームは、テンプレートガイドの [validation errors and old input](templates.md#validation-errors-and-old-input) を参照してください。

<!-- If you need old input in a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths, such as `author.name`, and returns `None` when the field wasn't submitted or isn't that type. -->
ハンドラーで以前の入力が必要なら、[`request.old::<String>("title")`](requests.md#old-input) が指定型で送信値を返します。`author.name` などのドットパスを受け付け、未送信または型が違う場合は `None` を返します。

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-fields) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
以前の入力にはパスワードとアップロードファイルを含めないため、ユーザーは再入力が必要です。Laravelは検証型の全 [`Password`](hashing.md#password-fields) フィールドと、`password`、`password_confirmation`、`current_password` という名前のフィールドを除外します。ほかもセッションから除外するには、[`dont_flash`](errors.md#keeping-input-out-of-old-input) に列挙します。

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, name each form on its input type to keep its errors apart: -->
ログインと登録フォームがどちらも `email` を持つなど、同じページの2つのフォームに同名フィールドがある場合、入力型で各フォームに名前を付け、エラーを分けます。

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
Inertiaページは `errors.login.email` などフォーム名の下にエラーを受け取ります。`<Form>` に `errorBag` を渡すと、`errors` render propが自動でそのフォームの範囲になります。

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
MiniJinjaテンプレートでは `error` にフォーム名を渡してメッセージを取得します。`errors` マップは名前のないフォームのエラーだけを持ちます。

```html
{% if error("email", form="login") %}
    <p class="error">{{ error("email", form="login") }}</p>
{% endif %}
```

<!-- Every named form's errors are also in `form_errors`, keyed by form name. Use `form_errors.login` to list all errors for the `login` form, or `form_errors.login.email` to list one field's messages: -->
名前付きフォームの全エラーは、フォーム名をキーとする `form_errors` にもあります。`form_errors.login` で `login` フォームの全エラー、`form_errors.login.email` で1フィールドのメッセージを列挙できます。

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
[`invalid!`](#adding-errors-after-validation) など、バリデーション後にハンドラーが返すエラーも同じ名前付きフォームに自動で属します。次のハンドラーは `Valid<Login>` を受け取るため、`auth.attempt` が不正な認証情報を拒否すると、Inertiaでは `errors.login.email`、MiniJinjaでは `error("email", form="login")` に表示されます。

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
コメントごとの返信フォームなど、ページ内の複数フォームが同じ入力型を使う場合、`<input type="hidden" name="_form" value="reply-7">` のような隠し `_form` フィールドで命名します。型にも名前があるリクエストで `_form` が送られた場合、Laravelは `_form` の名前を使います。

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Sometimes a form needs more than rules. For example, a form that renames a team should check that the user may rename it, and a rule might depend on who's asking. To keep that logic next to the form's rules, rather than in every handler that takes the form, implement `ValidatesRequest` on the input type. -->
フォームにはルール以外の処理が必要なこともあります。チーム名変更では変更権限の確認が必要で、ルールが要求者に依存する場合もあります。各ハンドラーではなくフォームのルールの近くに置くには、入力型に `ValidatesRequest` を実装します。

<!-- `ValidatesRequest` has two functions. `authorize` decides who may submit the type, and `rules` adds rules that depend on the request. `Valid<T>` runs both before your handler. Say each `User` has an `is_admin` flag and an `is_premium` plan. Only admins may rename their team, and premium teams get longer names: -->
`ValidatesRequest` には2つの関数があります。`authorize` は送信できる人を決め、`rules` はリクエスト依存のルールを追加します。`Valid<T>` は両方をハンドラーの前に実行します。各 `User` に `is_admin` フラグと `is_premium` プランがあり、管理者だけがチーム名を変えられ、プレミアムチームは長い名前を使えるとします。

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
`authorize` は必須で `rules` は任意です。`rules` を省くと構造体のフィールドに宣言したルールで検証します。`rules` を書く場合、引数 `rules` には既存の宣言が入っています。`rules.field("name", ..)` は置換せず `name` にルールを追加します。この例では、名前は構造体の `required` と `max_length(255)`、続いてユーザープランの制限も通過する必要があります。

<!-- Only the struct your handler validates needs `ValidatesRequest`. A [nested struct](#nested-objects) or [list item](#validating-lists) always uses the rules declared on its own fields. For example, if the team form also takes the team's billing address, only `UpdateTeam` implements `ValidatesRequest`. Laravel checks `billing_address` with the rules on `Address`'s fields: -->
`ValidatesRequest` が必要なのはハンドラーが検証する構造体だけです。[nested struct](#nested-objects) や [list item](#validating-lists) は常に自身のフィールドのルールを使います。チームの請求先住所も受け取る場合、`UpdateTeam` だけが `ValidatesRequest` を実装します。Laravelは `Address` のルールで `billing_address` を検査します。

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
`authorize` はバリデーション前に実行されます。`false` を返すと、リクエストは `403` と "This action is unauthorized." で失敗し、入力は検証されません。

<!-- To tell the user why you rejected the request, abort with your own message instead of returning `false`: -->
拒否理由を伝えるには、`false` を返す代わりに独自のメッセージで中断します。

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
最も一般的な2つの場合には、`authorize` の実装を省けます。

<!--
- `#[validate(anyone)]` lets anyone submit the form, such as a contact form or a login form.
- `#[validate(authenticated)]` lets any logged-in user submit it, such as a change-password form. A guest gets the same response as from the [`Authenticate`](authentication.md#redirecting-guests) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]` は問い合わせやログインフォームなど、誰でも送信できるようにします。
- `#[validate(authenticated)]` はパスワード変更など、ログイン済みのユーザーに送信を許可します。ゲストには [`Authenticate`](authentication.md#redirecting-guests) ミドルウェアと同じ応答となり、ログインページへのリダイレクト、JSONを期待する場合は `401` を返します。

```rust
#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
}
```

<!-- If a type needs a `rules` function too, implement `ValidatesRequest` yourself instead of using these attributes. For a form that any logged-in user may submit, have `authorize` return `request.authenticated()`: -->
型に `rules` も必要なら、これらの属性ではなく `ValidatesRequest` を実装します。ログイン済みなら送信できるフォームでは、`authorize` から `request.authenticated()` を返します。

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
`authorize` が `false` を返すと、ゲストにはログインページへのリダイレクトではなく `403` を返します。ログインに誘導する場合は、フォームのルートに [`Authenticate`](authentication.md#protecting-routes) ミドルウェアを付けます。

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, name the policy method instead of writing `authorize`. For each record the method takes, pass `route("...")` with the route parameter that names the record: -->
[policy](authorization.md) が送信権限を決める場合、`authorize` を書く代わりにポリシーメソッドを指定します。メソッドの各レコード引数には、そのレコードのルートパラメータを `route("...")` で渡します。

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
`PUT /posts/{post}` などのルートでは、Laravelが投稿を取得して現在のユーザーに対する `PostPolicy::update` を確認します。拒否時にはメッセージ付きの `403` などポリシーのレスポンスを返します。レコードのないメソッドは `authorize(PostPolicy::create)` のように引数を省きます。詳細は [authorizing a form](authorization.md#authorizing-a-form) を参照してください。

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`, and each `Product` has a `stock` column. An order shouldn't ask for more than the product has in stock. To find the product in your `rules` function, call `request.model` with the route parameter's name: -->
ルールでURLが指定するレコードを必要とすることがあります。顧客が `POST /products/{product}/orders` で注文し、各 `Product` に `stock` カラムがあるとします。注文は在庫数を超えてはいけません。`rules` で商品を取得するには、ルートパラメータ名を指定して `request.model` を呼び出します。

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
URLのIDの商品がなければ `404` を返します。商品はリクエストごとに一度だけ取得するため、ハンドラーが `product: Product` 引数を受け取っても追加クエリは発生しません。

<!-- Because Laravel decodes the input into your struct before calling `rules`, you may also inspect fields on `self` when choosing which rules to add. For example, a webhook form might require an HTTPS URL for HTTP webhooks and an identifier for queue webhooks: -->
Laravelは `rules` の前に入力を構造体へデコードするため、追加ルールを選ぶ際に `self` のフィールドも確認できます。たとえば、WebhookフォームでHTTP WebhookにはHTTPS URL、キューWebhookには識別子を要求できます。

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
多くのハンドラーは `Valid<T>` を受け取ります。失敗時の処理を決めるには、`Request` を受け取り `request.validate::<T>()` を呼び出します。結果に `?` を使うと、ブラウザーはエラーと入力付きでフォームへ戻り、APIクライアントはエラー一覧の `422` JSONレスポンスを受け取ります。

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let form: StorePost = request.validate().await?;

    // Store the post...

    Ok(Redirect::back())
}
```

<!-- To send your own response instead, match on the `ValidationError`. For example, on a page that swaps the form in place without reloading, this handler returns only the form's template fragment. The fragment shows the errors and keeps what the user typed through `with_input`, and the response has a `422` status: -->
独自のレスポンスを送るには `ValidationError` をマッチします。再読み込みせずフォームを置換するページでは、次のようにフォームのテンプレート断片だけを返せます。断片はエラーを表示し、`with_input` で入力を保持し、レスポンスのステータスは `422` になります。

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
`ValidationError::Invalid` はフィールドエラーを持ちます。`ValidationError::Failed` は [`unique` rule](#database-records) のデータベース停止など、バリデーションを中断させたエラーを持ちます。エラーハンドラーが報告できるよう `?` で返してください。

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Rules check one field at a time, so they can't express every piece of your application's business logic. For example, whether a hotel room is free depends on both of the dates a guest picked and on the bookings already in your database. -->
ルールは一度に1フィールドを検査するため、すべての業務ロジックは表せません。たとえばホテルの空室状況は、選択した2つの日付とデータベース内の予約の両方に依存します。

<!-- For checks like that, validate what the rules can, then do the rest in your handler. If the input fails your check, return an error for the field with `invalid!`. The user gets the same response as a failed validation: a redirect back to the form with the errors and the user's input, or a `422` JSON response for an API client: -->
その場合、ルールで可能な部分を検証し、残りをハンドラーで行います。失敗したら `invalid!` でフィールドエラーを返します。通常のバリデーション失敗と同様、エラーと入力付きでフォームへ戻すか、APIクライアントに `422` JSONレスポンスを返します。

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
`invalid!` で入れ子フィールドにエラーを追加するには、`"items.0.quantity"` のようなリテラルや `format!("items.{index}.quantity")` のような文字列表現でドットパスを指定します。複数メッセージにはリストを渡します。

```rust
invalid!(
    password => ["The password is too common.", "The password appeared in a data breach."],
    "items.0.quantity" => "Only 3 are left in stock.",
    format!("members.{index}.user_id") => "This user is already a member.",
);
```

<!-- If you'd like to collect errors as you go, build an `InvalidInput` and call `add` with a field's name and a message for each problem you find. When you return the errors from a handler, Laravel redirects the user back to the form with every error you added, or gives an API client a `422` JSON response that lists them. -->
検査しながらエラーを集めるには、`InvalidInput` を作り、問題ごとにフィールド名とメッセージで `add` を呼び出します。ハンドラーから返すと、全エラー付きでフォームへ戻すか、APIクライアントに一覧を持つ `422` JSONレスポンスを返します。

<!-- For example, this handler checks each item of an order against the stock of its product: -->
たとえば、次のハンドラーは注文の各項目を商品の在庫と照合します。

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
フォームではなくカートなど別の場所へ戻すには、エラー付きで自分でリダイレクトします。

```rust
return Ok(redirect!(cart::show).with_errors(errors));
```

<!-- On a page with [several forms](#pages-with-several-forms), errors you add are automatically scoped to the same form as validation errors. Laravel uses the submitted `_form` name when present, or falls back to the type's `#[validate(form = "...")]` name. This applies whether you return the errors directly or attach them to a redirect or view. To target a different form instead, call `errors.for_form("register")`. -->
[several forms](#pages-with-several-forms) のあるページでは、追加エラーもバリデーションエラーと同じフォームに自動で属します。送信された `_form` 名があれば使い、なければ型の `#[validate(form = "...")]` を使います。直接返す場合もリダイレクトやビューに付ける場合も同じです。別のフォームを対象にするには `errors.for_form("register")` を呼び出します。

<a name="validating-outside-a-request"></a>
<!-- ## Validating outside a request -->
## Validating outside a request

<!-- Sometimes you'll need to check data that didn't come from a request, such as each row of a CSV file that a console command imports. Derive `Validate` on a struct to declare the row's rules, build the struct, and call `validate`: -->
コンソールコマンドが取り込むCSVの各行など、リクエスト由来でないデータを検査する場合もあります。構造体で `Validate` を導出しルールを宣言してから、構造体を作り `validate` を呼び出します。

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
`validate` はほかの `Validate` 構造体と同じようにフィールドを検査します。`laravel::Result` を返すハンドラーでは `post.validate().await?` を `?` で直接伝播でき、Laravelは `ValidationError::Invalid` をAPI向けの `422` JSON、ブラウザー向けのエラー付きリダイレクトに変換します。検証済み構造体を直接 `create!` や `update!` に渡すには、`Validate` とともに `Fill` を導出し `#[fills(Post)]` を指定します。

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
`Fill` 構造体の詳細は、モデルガイドの [fill structs](models.md#fill-structs) を参照してください。

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
一覧ページは `/issues?priority=high&assignee=7` のようにクエリ文字列からフィルターを読むことがよくあります。URLは保存、共有されるため、無効になった値が届くこともあります。ブックマークから開くとエラー表示用の前のフォームがないので、戻すリダイレクトは役立ちません。不正なフィルターを除いて一覧を表示するほうが適切です。

<!-- Mark your filter struct with `#[laravel::query]` and extract it with `Query<T>`. Every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`) is lenient: if a parameter is blank, doesn't decode (such as an unknown enum value or `assignee=abc` for an `i64`), or fails its `#[validate(..)]` rules, Laravel drops that field and uses its fallback while keeping the rest: -->
フィルター構造体に `#[laravel::query]` を付けて `Query<T>` で取得します。フォールバック（`Option<T>`、`#[default]`、`#[default = value]`）のあるフィールドは寛容です。空、デコード不能（不明な列挙値や `i64` に対する `assignee=abc`）、`#[validate(..)]` の失敗では、そのフィールドを捨ててフォールバックを使い、ほかは保持します。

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
`/issues?priority=bogus&assignee=7&page=0` は `priority` が `None`、`assignee` が `Some(7)`、`page` が `1` としてハンドラーに届きます。`Option` や `#[default]` のないフィールドは必須で、欠落や不正時は `400 Bad Request` を返します。詳細は [query string input](requests.md#query-string-input) を参照してください。

<!-- The handler passes the filters back to the page, so the page can show which ones are applied. Inertia sends props to the browser as JSON, so `IssueFilters` and `Priority` also derive `Serialize`. -->
ハンドラーは適用中のフィルターを表示できるようページへ返します。InertiaはpropsをJSONでブラウザーへ送るため、`IssueFilters` と `Priority` も `Serialize` を導出します。

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- The sections below list every rule Laravel includes, grouped by the kind of value each rule checks. Each section's table shows the rules as you'd write them in a field's `#[validate(...)]` attribute, which is where you'll usually put them: -->
以下では、検査する値の種類ごとにLaravelの全ルールを列挙します。各表は、通常の記述場所であるフィールドの `#[validate(...)]` 属性に書く形を示します。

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
[`rules` function](#adding-rules-from-the-request) などコードで追加する場合、各ルールには同名の `Rule` コンストラクターがあります。`one_of` など複数の値を受け取るルールには配列を渡します。

```rust
rules
    .field("title", [Rule::required(), Rule::max_length(100)])
    .field("status", [Rule::required(), Rule::one_of(["draft", "published"])])
```

<!-- Most rules skip missing fields and blank strings. Add `required` to a field that must have a value. -->
多くのルールは欠落フィールドと空文字列をスキップします。値が必須のフィールドには `required` を追加してください。

<a name="text-and-choices"></a>
<!-- ### Text and choices -->
### Text and choices

| 属性 | 通過する値 |
| --- | --- |
| `string` | テキスト。`String` フィールドにはすでにこのルールがあります |
| `min_length(3)` | 3文字以上のテキスト |
| `max_length(255)` | 255文字以下のテキスト |
| `one_of("draft", "published")` | 選択肢のいずれか |
| `not_one_of("admin", "root")` | どの選択肢にも該当しない |
| `confirmed` | `password_confirmation` などの `<name>_confirmation` フィールドと一致 |
| `same(email)` | 別のフィールドと一致 |
| `different(username)` | 別のフィールドと異なる |
| `alpha` | `José` など、任意の言語の文字のみ |
| `alpha_num` | 任意の言語の文字と数字 |
| `alpha_dash` | 任意の言語の文字、数字、ダッシュ、アンダースコア |
| `ascii` | ASCII文字のみ。`jane_doe` などのユーザー名には `alpha_dash` と併用 |
| `lowercase` | すでに小文字 |
| `uppercase` | すでに大文字 |
| `starts_with("+1", "+44")` | いずれかの接頭辞で始まる |
| `ends_with(".jpg", ".png")` | いずれかの接尾辞で終わる |
| `doesnt_start_with("_")` | どの接頭辞でも始まらない |
| `doesnt_end_with(".exe")` | どの接尾辞でも終わらない |
| `digits(4)` | ちょうど4桁の数字 |
| `digits_between(4, 6)` | 4〜6桁の数字 |
| `min_digits(4)` | 4桁以上の数字 |
| `max_digits(6)` | 6桁以下の数字 |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
長さはバイトではなく文字数で数え、境界値を含みます。

<a name="numeric-bounds"></a>
<!-- ### Numbers -->
### Numbers

| 属性 | 通過する値 |
| --- | --- |
| `min_value(1)` | 1以上 |
| `max_value(100)` | 100以下 |
| `between(0.0, 5.0)` | 0以上5以下 |
| `gt(minimum)` | 別のフィールドより大きい |
| `gte(minimum)` | 別のフィールド以上 |
| `lt(price)` | 別のフィールドより小さい |
| `lte(price)` | 別のフィールド以下 |
| `decimal(2)` | 小数点以下がちょうど2桁 |
| `decimal(2, 4)` | 小数点以下が2〜4桁 |
| `multiple_of(12)` | 12の倍数 |

<!-- These rules compare numbers, not text lengths, and they accept numbers sent as text, such as a form's `"12.50"`. For example, this form accepts an order of 1 to 100 items, and an optional rating from 0 to 5: -->
これらはテキストの長さではなく数値を比較し、フォームの `"12.50"` など文字列で送信された数値も受け付けます。次のフォームは1〜100個の注文と、任意の0〜5の評価を受け付けます。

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
`gt`、`gte`、`lt`、`lte` は常に別のフィールドを指定し、数値リテラルは使えません。固定の制限には `min_value`、`max_value`、`between` を使います。相手のフィールドがないと比較は失敗するため、必須ならそのフィールドに `required` を付けてください。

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
`decimal` は入力された小数桁数を数えます。`decimal(2)` では `"12.50"` は通過し、`"12"`、`"12.5"`、`"12.500"` は失敗します。価格を負にできない場合は `min_value(0)` を追加します。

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
金額など正確な量には、`f64` ではなく `laravel::numeric::Decimal` を使います。`Valid<T>` はフォーム文字列とJSON数値を丸めずに `Decimal` にデコードし、[databases](database.md#decimals) は正確に保存します。`f64` フィールドは近似値を受け取ります。

<a name="calendar-dates"></a>
<!-- ### Dates and times -->
### Dates and times

| 属性 | 通過する値 |
| --- | --- |
| `date` | `2024-02-29` など実在する日付 |
| `datetime` | `2024-02-29T09:30:00Z` などUTCオフセットを含むタイムスタンプ |
| `date_format("%d/%m/%Y")` | いずれかの形式に合うテキスト |
| `timezone` | `America/Chicago` などのタイムゾーン名 |
| `after(starts_on)` | 別のフィールドの日時より後 |
| `after_or_equal(starts_on)` | 別のフィールドの日時以降 |
| `before(ends_on)` | 別のフィールドの日時より前 |
| `before_or_equal(ends_on)` | 別のフィールドの日時以前 |
| `date_equals(starts_on)` | 別のフィールドの日時と一致 |
| `after_today` | 今日より後の日付 |
| `today_or_after` | 今日または後の日付 |
| `before_today` | 今日より前の日付 |
| `today_or_before` | 今日または前の日付 |

<!-- An HTML `<input type="date">` submits a date such as `2024-02-29`. Declare the field as a [`laravel::time::civil::Date`](time.md), and Laravel checks that the value is a real calendar date, as the `date` rule does. Your handler then receives a typed date: -->
HTMLの `<input type="date">` は `2024-02-29` などの日付を送ります。フィールドを [`laravel::time::civil::Date`](time.md) にすると、`date` と同様に実在する日付か検査し、ハンドラーは型付き日付を受け取ります。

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
この例では今日以降に始まり、開始日以降に終わる宿泊を予約できます。Laravelは時計のタイムゾーンであるUTCの今日と比較するため、別の地域のユーザーにとっては「今日」がすでに翌日になることがあります。

<!-- `timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. Declare the field as a `String`, and pass it to `in_tz` when you'd like to show a time in the user's time zone. For example, `laravel::now().in_tz(&form.timezone)?` returns the current time in that zone, as a `ZonedDateTime`. To learn more, check out the dates and time guide's section on [timezones](time.md#timezones). -->
`timezone` は `America/Chicago` や `UTC` などIANAタイムゾーンデータベースの名前を受け付けます。`String` として宣言し、ユーザーの時間帯で表示するときに `in_tz` に渡します。`laravel::now().in_tz(&form.timezone)?` はその時間帯の現在時刻を `ZonedDateTime` で返します。詳細は [timezones](time.md#timezones) を参照してください。

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. A [`laravel::time::Timestamp`](time.md) field checks this format on its own, as the `datetime` rule does, and your handler receives the moment in time the value describes. When a rule such as `after` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`datetime` は `2024-02-29T09:30:00Z` や `2024-02-29T09:30:00-05:00` のように秒とUTCオフセットを持つRFC 3339形式を要求します。[`laravel::time::Timestamp`](time.md) フィールドは `datetime` と同じ検査を行い、ハンドラーは値が表す時点を受け取ります。`after` などは表記上の時刻ではなく実際の時点を比較します。ニューヨークの9:30はUTCの14:30なので、`2024-02-29T09:30:00-05:00` は `2024-02-29T10:00:00Z` より後です。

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
> HTMLの `<input type="datetime-local">` はオフセットなしの時刻を送るため、`datetime` を通過しません。`date_format("%Y-%m-%dT%H:%M")` で検証し、ハンドラーでタイムゾーンを選択してください。

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `date` and `datetime` rules accept only the standard formats that a browser's date inputs and most APIs send, such as `2024-02-29`. Sometimes dates arrive in another format, such as a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `date_format` instead, with the format you expect, written as a [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) such as `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date` と `datetime` は、ブラウザーの日付入力や多くのAPIが送る `2024-02-29` などの標準形式だけを受け付けます。誕生日をテキスト欄に `29/02/2024` と入力する場合などは、`date_format` に `%d/%m/%Y` のような [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) を指定します。その形式と完全一致する実在の日付が必要なので、`%d/%m/%Y` は `29/02/2023` と `1/02/2024` の両方を拒否します。

<!-- Since the text isn't in a standard format, declare the field as a `String`, and parse it into a date after validation: -->
標準形式ではないため、`String` として宣言し、バリデーション後に日付へパースします。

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
`after` や `today_or_after` などの日付比較ルールは標準形式だけに対応します。別形式で届く日付はハンドラーでパースし、そこで比較してください。

<a name="formats"></a>
<!-- ### Formats -->
### Formats

| 属性 | 通過する値 |
| --- | --- |
| `email` | メールアドレス |
| `url` | `http` または `https` のURL |
| `url("https", "wss")` | いずれかのスキームのURL |
| `uuid` | ハイフン形式のUUID |
| `uuid(7)` | バージョン7のUUID |
| `ulid` | ULID |
| `ip` | IPv4またはIPv6アドレス |
| `ipv4` | IPv4アドレス |
| `ipv6` | IPv6アドレス |
| `mac_address` | MACアドレス |
| `hex_color` | `#1e90ff` などの色 |
| `json` | JSONテキスト |
| `base64` | パディング付きBase64テキスト |
| `regex(r"\A[A-Z]{3}\z")` | パターンに一致するテキスト |
| `not_regex(r"(?i)admin")` | パターンに一致しないテキスト |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
たとえば次のフォームは、連絡先メール、任意のWebサイト、HTTPSが必須のコールバックURLを検査します。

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
通常 `ip`、`uuid`、`ulid` のルールは不要です。IPなら `std::net::IpAddr`、`Ipv4Addr`、`Ipv6Addr`、IDなら `laravel::str::Uuid`、`laravel::str::Ulid` で宣言します。Laravelは対応ルールと同様に形式を確認し、不正ならそのルールのエラーを表示します。ハンドラーはパース済みの値を受け取ります。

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
ルールは `String` フィールドや、`uuid(7)` のようにUUIDのバージョンを要求するときに使います。

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value: -->
パターンは `/` 区切りなしの [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax) を使います。テキストのどこでも一致するため、値全体と照合するには `\A` と `\z` で囲みます。

```rust
#[laravel::input]
pub struct StoreProduct {
    #[validate(required, regex(r"\A[A-Z]{3}-[0-9]{4}\z"))]
    sku: String,
}
```

<!-- Rust's regex syntax doesn't support look-around or backreferences. -->
Rustの正規表現構文は先読み・後読みや後方参照をサポートしません。

<a name="presence-and-acceptance"></a>
<!-- ### Presence and acceptance -->
### Presence and acceptance

| 属性 | 通過する値 |
| --- | --- |
| `required` | 存在して空でない。`0` と `false` は通過 |
| `filled` | 存在する場合は空でない |
| `present` | 空でも存在する |
| `missing` | 存在しない。`null` でも失敗 |
| `prohibited` | 存在しないか空 |
| `accepted` | `"yes"`、`"on"`、`"1"`、`1`、`true`、または `"true"` |
| `declined` | `"no"`、`"off"`、`"0"`、`0`、`false`、または `"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when another field has a certain value, such as `required_if`, check out [conditional rules](#conditional-rules). -->
空の値とは `null`、空テキスト、空リストです。通常のルールと異なり、欠落や空のフィールドも検査し、失敗すると後続ルールをスキップします。例外は `prohibited` で、送信禁止のフィールドの形式も不正なら両方のエラーを表示します。`required_if` など別フィールドの値に依存するルールは [conditional rules](#conditional-rules) を参照してください。

<!-- Use `accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
利用規約への同意など、必須チェックボックスには `accepted` を使います。ブラウザーは未選択項目を送信しないため、任意チェックボックスの `bool` フィールドに `#[serde(default)]` を付けます。なければ未選択時に "The newsletter field is required." で失敗します。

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
`unique` は使用済みメールなど、送信値を持つ行がテーブルにないことを検査します。`exists` は選択したカテゴリIDなど、その値を持つ行があることを検査します。各ルールに検査対象の [model](models.md) カラムを渡します。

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
ルールはモデルの [database connection](database.md) でテーブルを照会します。フィールドとカラムの型は一致が必要で、`String` フィールドの `exists(Category::id)` はコンパイルできません。

<!-- For a table without a model, pass the table's name and then the column's name, as in `exists("categories", "id")`. Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
モデルのないテーブルには `exists("categories", "id")` のようにテーブル名、カラム名を渡します。カラム名を省くとRustフィールド名を使うため、`slug` の `unique("posts")` は `posts.slug` を検査します。テーブル名を使う場合は常にデフォルト接続を照会します。

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
各ルールは1つの値を検査します。リスト内の各IDには `each(exists(..))` を使います。項目ごとにクエリを実行するため、`max_items` と `bail` で、長すぎるリストを照会前に止めてください。

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL and SQLite compare text exactly. For fields like email addresses, add `#[transform(lowercase)]` to normalize the value before validation and storage, as [Transforming input fields](#transforming-input-fields) describes. -->
比較はカラムの照合順序に従います。大文字小文字を区別しないMySQLカラムでは `taylor@example.com` の行が `Taylor@example.com` に一致しますが、PostgreSQLとSQLiteは厳密に比較します。メールなどには [Transforming input fields](#transforming-input-fields) のように `#[transform(lowercase)]` を付け、バリデーション・保存前に正規化します。

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `unique` rule reports it as taken. Add `ignore = user` to skip the logged-in user's row: -->
プロフィール更新では現在のメールがすでに `users` にあるため、単純な `unique` は使用済みと判断します。`ignore = user` を付け、ログイン中のユーザー行を除外します。

```rust
#[laravel::input]
pub struct UpdateProfile {
    #[validate(required, email, unique(User::email, ignore = user))]
    email: String,
}
```

<!-- A page that edits another record has the same problem. On `PUT /teams/{team}`, the team's own row already holds its current name. Add `ignore = route("team")` to skip the team that the URL names: -->
ほかのレコードの編集も同じです。`PUT /teams/{team}` ではチーム行が現在の名前をすでに持つため、`ignore = route("team")` でURLが示すチームを除外します。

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
ルールはハンドラーの `team: Team` 引数と同じように取得するため、スラッグを使うルートでも動作します。

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or check the record in your handler and return an error with [`invalid!`](#adding-errors-after-validation). -->
`ignore = user` はセッションからユーザーを読むため、セッション付きルートか [request guard](authentication.md) が必要です。IDが別の場所から来る場合は、[`rules` function](#adding-rules-from-the-request) で `Rule::unique(..).ignore(id)` を追加するか、ハンドラーで確認し [`invalid!`](#adding-errors-after-validation) でエラーを返します。

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, such as categories that haven't been archived. `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). For example, this rule only accepts categories that aren't archived: -->
アーカイブされていないカテゴリなど、一部の行だけを対象にする場合があります。`filter` は `unique` や `exists` を [query builder condition](queries.md#conditions) に合う行に制限します。次の例は未アーカイブのカテゴリだけを受け付けます。

```rust
use crate::models::Category;

#[laravel::input]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, as in `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`, as in `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`filter = Category::active.eq(true) & !Category::hidden.eq(true)` のように `&`、`|`、`!` で条件を組み合わせます。テーブル名の場合は、`exists("categories", "id", filter = col("archived_at").is_null())` のように `laravel::db::col` で条件を記述します。

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues` など [route model binding](models.md#route-model-binding) を使うルートでは、フィルターがバインド済みモデルを必要とすることがあります。ここではイシューのラベルがURLのプロジェクトに属する必要があります。カラムをプロジェクトのキーと比較するには条件に `route::<Project>("project")` を書きます。ルールは `{project}` のプロジェクトを取得してキーとカラムを比較します。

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
別のプロジェクトのラベルは "The selected label_ids.0 is invalid."で失敗します。

<!-- When a condition needs a route parameter that isn't a model, add the rule in your [`rules` function](#adding-rules-from-the-request). For example, if an invitation's email address must be unique within the team named in the route, read the route parameter and filter `Rule::unique` with it: -->
モデルではないルートパラメータが必要なら、[`rules` function](#adding-rules-from-the-request) でルールを追加します。招待メールがルートのチーム内で一意である必要がある場合、パラメータを読み、`Rule::unique` をフィルタリングします。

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
`Rule::unique` と `Rule::exists` はビルダを返し、`ignore` や `filter` を連結できます。ビルダは他のルールと型が異なるため、配列ではなくタプルで組み合わせます。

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
登録やパスワード再設定などでは、通常すべてのフォームで同じ複雑さを要求します。`password` ルールはアプリケーションのデフォルトパスワードルールでフィールドを検証します。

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
デフォルトの `password` は8文字以上を要求します。要件を一か所で設定するには、`src/app.rs` の `with_services` に `PasswordRule` を登録します。

```rust
use laravel::validation::PasswordRule;

Application::configure()
    .with_services(|app| {
        app.instance(PasswordRule::min(8).letters().mixed_case().numbers());
    })
```

| メソッド | 要件 |
| --- | --- |
| `PasswordRule::min(8)` | 8文字以上 |
| `max(64)` | 64文字以下 |
| `letters()` | 文字を1つ以上 |
| `mixed_case()` | 大文字と小文字をそれぞれ1つ以上 |
| `numbers()` | 数字を1つ以上 |
| `symbols()` | 句読点や空白など記号を1つ以上 |

<!-- If a specific form needs different requirements than your application defaults, such as an admin password requiring 12 characters and a symbol, pass those options directly to the `password` rule: -->
管理者用に12文字と記号を要求するなど、特定のフォームで要件を変えるには、`password` ルールへ直接オプションを渡します。

```rust
#[validate(required, password(min = 12, symbols), confirmed)]
password: Password,
```

<a name="current-password"></a>
<!-- ### Current password -->
### Current password

<!-- `current_password` checks that the field matches the logged-in user's password. Use it on forms that change a user's password or email address: -->
`current_password` はログイン中のユーザーのパスワードと一致するか確認します。パスワードやメール変更フォームで使います。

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
パスワードが間違っている場合やゲストには "The password is incorrect." で失敗します。`ignore = user` と同様、セッションや [request guard](authentication.md) からユーザーを読みます。

<!-- Declare password fields as `laravel::hash::Password` rather than `String`, as this form does. A `Password` keeps the plain-text password out of your logs, and Laravel never flashes it to the session as old input. To learn more, check out the hashing guide's section on [password fields](hashing.md#password-fields). -->
このフォームのように、パスワードは `String` ではなく `laravel::hash::Password` で宣言します。`Password` は平文をログから除外し、以前の入力としてセッションにも保存されません。詳細は [password fields](hashing.md#password-fields) を参照してください。

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- To validate an [uploaded file](requests.md#files), declare it as an `UploadedFile` field and put the file's rules on the field. Your handler then receives the file in the validated struct, so it may store the file: -->
[uploaded file](requests.md#files) を検証するには、`UploadedFile` フィールドとして宣言してルールを付けます。ハンドラーは検証済み構造体からファイルを受け取り、保存できます。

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
任意のファイルには `Option<UploadedFile>` を使います。`photos[]` という名前の `<input type="file" multiple>` には `Vec<UploadedFile>` を使い、各ファイルを検査します。`min_items` と `max_items` はファイル数を制限します。

| 属性 | 通過するフィールド |
| --- | --- |
| `file` | アップロードファイル |
| `image` | JPEG、PNG、GIF、BMP、WebPの画像 |
| `mimes("pdf", "video/*")` | `pdf` のような拡張子か、全動画を示す `video/*` のようなMIMEタイプで指定した種類のファイル |
| `extensions("csv")` | 名前がいずれかの拡張子で終わるファイル |
| `min_kilobytes(10)` | 10キロバイト以上のファイル |
| `max_kilobytes(2048)` | 2,048キロバイト以下のファイル |

<!-- `image` and `mimes` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. -->
`image` と `mimes` は名前ではなく内容を検査するため、名前を変えただけのテキストは `image` に失敗します。SVGもスクリプトを含められるため `image` に失敗します。

<!-- A text format such as CSV has nothing in its contents that identifies it, so `mimes("csv")` rejects every CSV file. Check those files with `extensions` instead. It only looks at the end of the file's name, such as `.csv`, so it can't tell whether a file named `contacts.csv` really is a CSV. -->
CSVなどのテキスト形式は内容に識別情報がないため、`mimes("csv")` はすべてのCSVを拒否します。代わりに `extensions` を使ってください。ただし `.csv` など名前の末尾しか確認せず、`contacts.csv` が本当にCSVかは判別できません。

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size) はバリデーション前に大きすぎるフォームを拒否するため、上限を最大の `max_kilobytes` より大きくしてください。

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
別のフィールドが特定の値のときだけ必要なフィールドがあります。配送を選ぶなら住所が必須で、その場合受け取り指示は不要です。条件に合わなければ省略できるよう、`Option` で宣言します。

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

| 属性 | 必須または空である条件 |
| --- | --- |
| `required_if(delivery, "ship")` | `delivery` が `ship` なら必須 |
| `required_unless(delivery, "pickup")` | `delivery` が `pickup` でなければ必須 |
| `required_with(phone, email)` | いずれかのフィールドが空でなければ必須 |
| `required_with_all(phone, email)` | すべてのフィールドが空でなければ必須 |
| `required_without(phone, email)` | いずれかのフィールドが空なら必須 |
| `required_without_all(phone, email)` | すべてのフィールドが空なら必須 |
| `required_if_accepted(terms)` | フィールドが [accepted](#presence-and-acceptance) なら必須 |
| `required_if_declined(terms)` | フィールドが拒否なら必須 |
| `prohibited_if(delivery, "pickup")` | `delivery` が `pickup` なら空 |
| `prohibited_unless(delivery, "ship")` | `delivery` が `ship` でなければ空 |
| `prohibited_if_accepted(terms)` | フィールドが承諾なら空 |
| `prohibited_if_declined(terms)` | フィールドが拒否なら空 |
| `prohibits(phone, email)` | このフィールドが空でなければ他は空であること |
| `accepted_if(delivery, "ship")` | `delivery` が `ship` なら承諾 |
| `declined_if(delivery, "ship")` | `delivery` が `ship` なら拒否 |

<!-- To check whether a field was submitted regardless of its value, use `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, or `missing_with_all`. -->
値にかかわらず送信の有無を調べるには、`present_if`、`present_unless`、`present_with`、`present_with_all`、`missing_if`、`missing_unless`、`missing_with`、`missing_with_all` を使います。

<!-- The field a conditional rule names belongs to the same struct as the rule. So when a form sends a list of addresses, each address checks its own country. In this example, an address in the US must have a state, while an address in Canada doesn't need one: -->
条件付きルールが指すフィールドは、ルールと同じ構造体に属します。住所一覧では各住所が自身の国を調べます。次の例では米国の住所は州が必須で、カナダには不要です。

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
入れ子構造体内を検査するには、フィールドパスで参照します。次の注文は配送先が米国なら電話番号を要求します。

```rust
#[laravel::input]
pub struct StoreOrder {
    shipping: Address,
    #[validate(required_if(shipping.country, "US"))]
    phone: Option<String>,
}
```

<!-- A conditional rule references the other field by its Rust name, even when the request sends it under another name. For example, a JavaScript client might send `shippingCountry` and `phoneNumber`, which `#[serde(rename_all = "camelCase")]` maps to the struct's `shipping_country` and `phone_number` fields. The rule still writes `shipping_country`, and every segment of a field path is checked at compile time, so a misspelled field won't compile: -->
リクエストで別名を使っても、条件付きルールはRustのフィールド名を参照します。JavaScriptの `shippingCountry`、`phoneNumber` は、`#[serde(rename_all = "camelCase")]` により `shipping_country`、`phone_number` に対応します。ルールは `shipping_country` と記述し、パスの各部分はコンパイル時に検査されるため、誤記はコンパイルできません。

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
[`rules` function](#adding-rules-from-the-request) などコードで追加するルールは入力を直接扱うため、`"phoneNumber"` など送信時の名前を使います。

<!-- The value a rule compares with must match exactly, so `required_if(country, "US")` doesn't apply when the request sends `"us"`. -->
比較値は完全一致が必要なので、`required_if(country, "US")` は `"us"` に適用されません。

<!-- Booleans and numbers are more forgiving. HTML forms send every value as text, so a checked checkbox arrives as `"on"` rather than `true`. Laravel accounts for this, so `required_if(enabled, true)` applies whether a JSON client sends `true` or a form sends `"on"`. In the same way, `required_if(count, 2)` matches both `2` and `"2"`. -->
真偽値と数値は柔軟です。HTMLフォームはすべてテキストで送り、選択済みチェックボックスは `true` ではなく `"on"` になります。Laravelはそれを考慮するので、`required_if(enabled, true)` はJSONの `true` とフォームの `"on"` の両方に適用されます。同様に `required_if(count, 2)` は `2` と `"2"` に一致します。

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, such as the shipping and billing addresses of a checkout. A JSON client sends each address as an object, as in `{"shipping": {"city": "Chicago"}}`, and an HTML form names the address's fields with brackets, as in `<input name="shipping[city]">`. Laravel reads both into the same shape. -->
購入時の配送先と請求先など、関連フィールドをオブジェクトに入れ子にすることがあります。JSONは `{"shipping": {"city": "Chicago"}}` のようなオブジェクト、HTMLは `<input name="shipping[city]">` のような角括弧の名前で送ります。Laravelは両方を同じ形に読み込みます。

<!-- To validate a nested object, declare it as its own struct marked `#[laravel::input]`, such as an `Address` struct. A field of that type, such as `shipping: Address`, then checks the nested object with the `Address` struct's rules: -->
入れ子オブジェクトは `Address` など `#[laravel::input]` 付きの独立した構造体で宣言します。`shipping: Address` は `Address` のルールで中のオブジェクトを検証します。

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
配送先の都市がないと `shipping.city` にエラーを返し、適切な入力欄の横に表示できます。`billing` は `Option` なので、配送先へ請求する場合などに省略できます。送信されれば同じ `Address` ルールで検査します。

<!-- Only `StoreOrder` needs to say who may submit the form, such as with `#[validate(anyone)]`. The `Address` struct doesn't, because Laravel only checks it as part of an order. -->
送信者の指定である `#[validate(anyone)]` などは `StoreOrder` だけに必要です。`Address` は注文の一部としてのみ検査するので不要です。

<!-- When you accept a nested object as a map instead of a struct, you may restrict its keys with `allowed_keys` and `required_keys`. For example, you might allow a contact's `name` and `email` while rejecting any other keys, and require that the `email` key is always present (even if its value is `null`): -->
構造体の代わりにマップで受け取る場合、`allowed_keys` と `required_keys` でキーを制限できます。連絡先の `name` と `email` だけを許可し、ほかは拒否し、`email` は値が `null` でも必ず存在するよう要求できます。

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
マップ値もリスト同様、要素ごとのバリデーションに対応します。値が `#[laravel::input]` 構造体の `HashMap` や `BTreeMap` は各項目を構造体のルールで検査し、文字列・数値・ファイルのマップは `each(...)` を各値へ適用できます。言語別タイトル（`titles[en]`、`titles[fr]`）を送るフォームでは各タイトルの長さを制限できます。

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
Laravelは `titles.fr` などのキーの下に値のエラーを報告します。

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- Many forms send lists, such as the items in an order or the tags on a post. A `Vec` field of a struct marked `#[laravel::input]` validates every item with that struct's rules. For a list of text or numbers, put the rules for each item in `each(...)`: -->
注文項目や投稿タグなど、多くのフォームがリストを送ります。`#[laravel::input]` 構造体の `Vec` フィールドは各項目をそのルールで検証します。テキストや数値のリストでは、各項目のルールを `each(...)` に書きます。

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
`each(...)` 外のルールはリスト自体に適用され、`required` は空リストを拒否します。エラーは3番目の数量の `items.2.quantity`、4番目のタグの `tags.3` など、位置を含むドット記法で報告します。フォームは `tags[]=rust` や `items[0][quantity]=2` の角括弧、JSONは配列で送信します。

| 属性 | 通過するリスト |
| --- | --- |
| `min_items(1)` | 項目が1つ以上 |
| `max_items(10)` | 項目が10個以下 |
| `distinct` | 重複項目がない |
| `contains("editor")` | 列挙した値をすべて含む |
| `doesnt_contain("admin")` | 列挙した値をいずれも含まない |
| `list` | キーが `0`、`1`、`2` の順 |

<!-- `Option<Vec<T>>` accepts a missing list, and `Vec<Option<T>>` accepts `null` items. -->
`Option<Vec<T>>` は欠落リスト、`Vec<Option<T>>` は `null` 項目を受け付けます。

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `contains`, `doesnt_contain`, and `distinct` compare text case-sensitively and untyped JSON values strictly. On numeric or boolean collections such as `Vec<u64>` or `Vec<bool>`, they compare the decoded numeric or boolean values so `"1"` and `1` match: -->
`contains`、`doesnt_contain`、`distinct` は文字列の大小文字を区別し、型なしJSON値を厳密に比較します。`Vec<u64>` や `Vec<bool>` ではデコード済みの数値や真偽値を比較するため、`"1"` と `1` は一致します。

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
全組み込みルールには "The email field is required." のようにフィールド名を入れた英語メッセージがあります。"email" を "email address" にするなど表示名を変えるには `label` を指定します。メッセージの置換にはルールへ `.message(...)` を直接連結します。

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
これでメール未入力時は "Please enter your email address.", 不正時は "The email address field must be a valid email address." になります。ラベルはメッセージだけを変え、`errors` のキーは変えません。

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `starts_on` has the label "arrival date", and `ends_on` has the label "departure date", the `after(starts_on)` rule on `ends_on` fails with "The departure date field must be a date after arrival date." -->
他のフィールドを示すメッセージもそのラベルを使います。`starts_on` が "arrival date"、`ends_on` が "departure date" なら、`ends_on` の `after(starts_on)` は "The departure date field must be a date after arrival date." で失敗します。

<!-- For a list, put rules that check the whole list, such as `distinct`, on the field. Put rules that check one item inside `each(...)`. You may give either kind of rule a custom message, and you may chain `.label(...)` onto `each(...)` to name the items: -->
`distinct` など全体のルールはフィールドに、単一項目のルールは `each(...)` に置きます。どちらも独自メッセージを設定でき、`each(...)` へ `.label(...)` を連結すると項目名を指定できます。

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
メッセージでは次のプレースホルダーを使えます。

| プレースホルダー | 値 |
| --- | --- |
| `:attribute` | フィールドのラベル。なければ名前を単語にし、`last_name` は "last name" |
| `:Attribute`, `:ATTRIBUTE` | 先頭または全体を大文字にしたラベル |
| `:min`, `:max`, `:digits` | ルールの制限値や桁数 |
| `:other`, `:date` | 比較先フィールドのラベル |
| `:value`, `:values` | 比較する1つまたは複数の値 |
| `:format` | `date_format` の形式 |
| `:index`, `:position` | 0始まりのリスト項目インデックス、または1始まりの位置 |

<!-- A field's type checks its value too, even without a rule. For example, a `u32` field rejects `"two"`, and a `Uuid` field rejects text that isn't a UUID. To replace the message for that check, set `invalid` on the field (or chain `.invalid(...)` onto `each(...)` for list items): -->
ルールがなくても型が値を検査します。`u32` は `"two"`、`Uuid` はUUIDでないテキストを拒否します。そのメッセージを変えるにはフィールドに `invalid` を指定し、リスト項目では `each(...)` に `.invalid(...)` を連結します。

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
`invalid` は型に合わない値のメッセージだけを置き換えます。`required` や `max_length` など宣言したルールは自身のメッセージを保持します。

<a name="custom-rules"></a>
<!-- ## Custom rules -->
## Custom rules

<!-- When the built-in rules don't cover a check, write your own. Implement `ValidationRule` and use the rule in `#[validate(...)]`. You don't register it anywhere: -->
組み込みルールで検査できない場合は `ValidationRule` を実装し、`#[validate(...)]` で使います。別途登録は不要です。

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
カスタムルールは `Slug`、`my_package::Slug`、`Slug::new().max_length(50)` などのRust式です。[`rules` function](#adding-rules-from-the-request) などコードで追加するときは `Rule::custom(Slug)` で包みます。

<!-- `Field` gives the rule what it needs to check: -->
`Field` はルールに必要な検査情報を渡します。

<!--
- `value` is the submitted `InputValue`, or `None` when the field is missing. It holds text, numbers, booleans, arrays, objects, and uploaded files alike, so a custom rule may inspect a file with `value.as_file()` or read text with `value.as_str()`.
- `name` is the field's path, such as `items.7.slug`.
- `get("other")` reads another field of the same struct, or `None` when the request didn't send it. In a list or map of addresses, `get("country")` reads the same address's country. Use "dot" notation to reach into a nested object, as in `get("shipping.country")`.
- `input` is the whole request's input, for reading a field outside the current object, such as a top-level field from inside a list entry.
-->
- `value` は送信された `InputValue`、欠落時は `None` です。テキスト、数値、真偽値、配列、オブジェクト、アップロードファイルを保持するので、`value.as_file()` でファイルを検査し、`value.as_str()` でテキストを読めます。
- `name` は `items.7.slug` などのフィールドパスです。
- `get("other")` は同じ構造体の別フィールドを読み、未送信なら `None` です。住所一覧やマップの `get("country")` は同じ住所の国を読みます。入れ子には `get("shipping.country")` のドット記法を使います。
- `input` はリクエスト全体の入力で、リスト項目内から最上位フィールドを読むなど現在のオブジェクト外を参照します。

<!-- Both `get` and `input` name fields as the request sends them, such as `"shippingCountry"` for a struct with `#[serde(rename_all = "camelCase")]`, and return `InputValue` values. For example, this rule reads the country of the address it checks: -->
`get` と `input` は `#[serde(rename_all = "camelCase")]` の `"shippingCountry"` など送信時の名前を使い、`InputValue` を返します。次のルールは対象住所の国を読みます。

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
許可するには `Ok(())`、拒否するには `Err(field.reject(message))` を返します。Laravelはメッセージ内の次のプレースホルダーを埋めます。

| プレースホルダー | 値 |
| --- | --- |
| `:attribute` | フィールドラベル、または単語にした名前。`postal_code` は "postal code" |
| `:Attribute`, `:ATTRIBUTE` | 同じ名前の先頭または全体を大文字にしたもの |
| `:index`, `:position` | リスト項目の0始まりのインデックス、または1始まりの位置 |

<!-- To add placeholders of your own, build a `Message` and give each placeholder a value with `with`. For example, the `PostalCode` rule might name the country whose format the postal code doesn't match: -->
独自のプレースホルダーには `Message` を作り、`with` で値を設定します。`PostalCode` は郵便番号の形式が合わない国を示せます。

```rust
use laravel::validation::Message;

return Err(field.reject(
    Message::new("The :attribute doesn't match the format for :country.")
        .with("country", country),
));
```

<!-- To replace a custom rule's message for one field, chain `.message(...)` onto the rule, just as you would for a built-in rule. The replacement may use your rule's placeholders too: -->
特定フィールドのカスタムルールのメッセージを変えるには、組み込み同様に `.message(...)` を連結します。置換メッセージでもルールのプレースホルダーを使えます。

```rust
#[validate(required, Slug.message("Choose a valid :attribute."))]
slug: String,
```

<!-- Like most built-in rules, a custom rule skips missing fields, blank strings, and `null` on nullable fields. To check those values too, return `true` from the rule's `implicit` method. -->
カスタムルールも通常のルール同様、欠落、空文字列、nullableフィールドの `null` をスキップします。それらも検査するには `implicit` から `true` を返します。

<a name="async-rules"></a>
<!-- ### Asynchronous checks -->
### Asynchronous checks

<!-- Rules are async, so a rule may query the database or send an HTTP request, and return their errors with `?`. Say your application keeps a `BlockedDomain` model of email domains it doesn't accept for sign-ups. A `unique(BlockedDomain::domain)` rule would compare the whole address with the column, so this rule looks up only the part after the `@`: -->
ルールは非同期なので、データベース照会やHTTPリクエストを行い、`?` でエラーを返せます。登録不可のメールドメインを `BlockedDomain` に保持する場合、`unique(BlockedDomain::domain)` はアドレス全体を比較するので、次のルールは `@` より後だけを検索します。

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
軽いルールを先に置き `bail` を付けると、すでに不正な入力でクエリを実行せずに済みます。データベース停止など `?` のエラーはバリデーションを止め、フィールドエラーではなくエラーハンドラーに届きます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The application's [test client](testing.md) has assertions for validation errors. They read the errors from a JSON response or from the session after a redirect: -->
アプリケーションの [test client](testing.md) にはバリデーションエラー用のアサーションがあります。JSONレスポンスまたはリダイレクト後のセッションからエラーを読みます。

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
`assert_invalid_messages` は各フィールドに指定テキストを含むエラーがあるか確認します。`assert_valid(&[])` はエラーが一切ないことを確認します。[several forms](#pages-with-several-forms) の名前付きフォームには `assert_invalid_in("login", &["email"])` を使います。

<!-- A browser form that fails validation goes back to the page it came from. So to test a form, send the request `from` that page, then check the redirect, the errors, and the input Laravel flashed to the session: -->
バリデーションに失敗したブラウザーフォームは元のページへ戻ります。テストではそのページを `from` にして送信し、リダイレクト、エラー、セッションに保存された入力を確認してください。

```rust
app.post("/posts")
    .from("/posts/create")
    .form([("title", ""), ("body", "Hello, world.")])
    .await
    .assert_redirect_back_with_errors(&["title"])
    .assert_session_has_input("body", "Hello, world.");
```

<!-- To learn more, check out the testing guide's section on [redirecting back](testing.md#redirecting-back). -->
詳細はテストガイドの [redirecting back](testing.md#redirecting-back) を参照してください。
