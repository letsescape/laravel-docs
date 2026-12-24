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
`#[validate(anyone)]` は、ルートにアクセスできる人なら誰でもフォームを送信できることを示します。リクエストからバリデーションするすべての型では、誰が送信できるかを指定する必要があります。そのため、`anyone`、`authenticated`、[`authorize` function](#authorizing-the-request) のいずれもない型をバリデーションするハンドラーはコンパイルできません。ルールに焦点を当てるため、このページの後半にあるルールの例ではこの属性を省略していますが、自分で定義する型には必要です。

<!-- A `String` field accepts only text, and a number field like `u32` accepts only numbers that fit it, so you don't need rules for the type. -->
`String` フィールドはテキストのみを受け付け、`u32` のような数値フィールドはその型で表現できる数値のみを受け付けるため、型に関するルールは必要ありません。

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

<!-- If you only need to read the input, you don't need `into_parts`. You may read the input's fields directly on the `ValidRequest` (`input.title`), and its `request` method returns the request. -->
入力を読み取るだけであれば、`into_parts` は必要ありません。`ValidRequest` 上で入力のフィールドを直接読み取ることができ（`input.title`）、その `request` メソッドはリクエストを返します。

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- If the user may leave a field empty (like the date a post should be published), declare the field as an `Option`. Laravel's default `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field receives `null` as `None`. If the user does fill in the field, the field's other rules still check the value: -->
ユーザーがフィールドを空にしてもよい場合（投稿の公開日など）は、そのフィールドを `Option` として宣言します。Laravel のデフォルトの `TrimStrings` と `ConvertEmptyStringsToNull` の [middleware](middleware.md) は、バリデーションの実行前に空のテキスト入力を `null` に変換し、`Option` フィールドは `null` を `None` として受け取ります。ユーザーがフィールドに入力した場合は、そのフィールドの他のルールが引き続き値をチェックします。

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
`max_length` や `date` のような通常のルールは、欠落しているフィールドと空白文字列をスキップします。`null` をスキップするのは、null を許容するフィールド（たとえば `Option`）の場合のみです。空の値を不合格にする必要がある場合は、`required` を追加してください。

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

<!--
| The request | `name` | `bio` |
| --- | --- | --- |
| Leaves out both fields | `Missing` | `Missing` |
| Sends `name` as `"Taylor"` | `Present("Taylor")` | `Missing` |
| Sends `bio` as `null` or blank | `Missing` | `Present(None)` |
| Sends `name` as `null` or blank | Fails: "The name field is required." | `Missing` |
-->
| リクエスト | `name` | `bio` |
| --- | --- | --- |
| 両方のフィールドを省略する | `Missing` | `Missing` |
| `name` を `"Taylor"` として送信 | `Present("Taylor")` | `Missing` |
| `bio` を `null` または空欄として送信 | `Missing` | `Present(None)` |
| `name` を `null` または空欄で送信 | 失敗: 「name フィールドは必須です。」 | `Missing` |

<!-- So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does. -->
そのため、`Sometimes` フィールドの `required` は「送信された場合は空でない」という意味です。送信された `Sometimes<String>` は `required` がなくてもテキストが必要です。送信した値を空にできるようにするには、`bio` のように `Sometimes<Option<String>>` で宣言します。

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. When you save a [fill struct](#saving-the-input-to-a-model) to a model, Laravel skips every `Missing` field, so those columns keep their current values. To learn more, check out the models guide's section on [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends). -->
ハンドラーではフィールドをパターンマッチするかヘルパーを使います。`present()` は送信値を `Option` で返し、`is_missing()` は省略されたか、`is_null()` は `Sometimes<Option<T>>` が空で送られたかを示します。[fill struct](#saving-the-input-to-a-model) をモデルへ保存するとき、Laravelはすべての `Missing` フィールドをスキップして現在のカラム値を保持します。詳細は [updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) を参照してください。

<a name="enum-and-id-fields"></a>
<!-- ### Enum and ID fields -->
### Enum and ID fields

<!-- A new post may be a draft or published right away, but only existing posts may be archived. Derive `Enum` for the field's type, as you would for an [enum column](models.md#enum-columns). Then pass the variants you allow when creating a post to `one_of`: -->
新しい投稿は下書きにすることも、すぐに公開することもできますが、アーカイブできるのは既存の投稿だけです。[enum column](models.md#enum-columns)の場合と同様に、フィールドの型に`Enum`をderiveします。次に、投稿の作成時に許可するバリアントを`one_of`に渡します。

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
LaravelはSerde名でバリアントを比較するため、`visibility=published`は`Visibility::Published`にデコードされ、`visibility=archived`はバリデーションに失敗します。バリアントは`not_one_of`、`contains`、`doesnt_contain`、[conditional rules](#conditional-rules)にも渡せます。

<!-- Some applications wrap IDs in their own types, so a `CategoryId` can't be passed where a `UserId` belongs. Derive `Newtype` for such a wrapper, and the field accepts and validates the same input as the type it wraps: -->
アプリケーションによっては、ID を独自の型でラップし、`UserId` が必要な箇所に `CategoryId` を渡せないようにしています。このようなラッパーに `Newtype` を derive すると、そのフィールドはラップしている型と同じ入力を受け付け、検証します:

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
検証や保存の前に、フィールドの大文字と小文字を正規化したい場合があります。たとえば、ユーザーがどのように入力してもデータベースの一意インデックスで一致するようにメールアドレスを小文字にしたり、国コードやクーポンコードを大文字にしたりする場合です。入力構造体やクエリ構造体の任意の文字列フィールドに、`#[transform(lowercase)]` または `#[transform(uppercase)]` を追加できます:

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

<!-- Sometimes you'll want to stop checking a field after its first failure, for example to skip a database query for a title that's already too long. To do so, add `bail` to the field's rules. In this example, if the title is longer than 255 characters, the `unique` rule never queries the database: -->
最初の失敗でフィールドのチェックを停止したい場合があります。たとえば、すでに長すぎるタイトルに対するデータベースクエリを省略する場合です。これを行うには、フィールドのルールに `bail` を追加します。この例では、タイトルが 255 文字より長い場合、`unique` ルールはデータベースへのクエリを実行しません:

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
エラーを表示するフォームの完全な例については、テンプレートガイドの [validation errors and old input](templates.md#validation-errors-and-old-input) のセクションを参照してください。

<!-- If you need old input in a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths (`author.name`) and returns `None` when the field wasn't submitted or isn't that type. -->
ハンドラー内で以前の入力が必要な場合、[`request.old::<String>("title")`](requests.md#old-input) は送信された値を指定した型で返します。ドット区切りのパス（`author.name`）を受け付け、フィールドが送信されていない場合や、その型ではない場合は `None` を返します。

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-fields) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
以前の入力にはパスワードやアップロードされたファイルが含まれることはないため、ユーザーはそれらを再入力します。Laravel は、検証対象の型のすべての [`Password`](hashing.md#password-fields) フィールドと、`password`、`password_confirmation`、`current_password` という名前のフィールドを除外します。他のフィールドもセッションに保存しないようにするには、[`dont_flash`](errors.md#keeping-input-out-of-old-input) でそれらを列挙してください。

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

<!-- Inertia pages receive a named form's errors under its name (for example, `errors.login.email`). Pass `errorBag` to `<Form>` so its `errors` render prop is scoped to that form automatically: -->
Inertia ページは、名前付きフォームのエラーをその名前の下で受け取ります（例: `errors.login.email`）。`<Form>` に `errorBag` を渡すと、その `errors` レンダープロップのスコープが自動的にそのフォームに限定されます:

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

<!-- Errors that your handler returns after validation, including those from [`invalid!`](#adding-errors-after-validation), are automatically scoped to the same named form. For example, because this handler accepts `Valid<Login>`, when `auth.attempt` rejects invalid credentials, the error appears under `errors.login.email` in Inertia pages and `error("email", form="login")` in MiniJinja templates: -->
[`invalid!`](#adding-errors-after-validation)からのエラーを含め、バリデーション後にハンドラーが返すエラーは、同じ名前付きフォームに自動的にスコープされます。たとえば、このハンドラーは`Valid<Login>`を受け取るため、`auth.attempt`が無効な認証情報を拒否すると、エラーはInertiaページでは`errors.login.email`の下に、MiniJinjaテンプレートでは`error("email", form="login")`の下に表示されます。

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
ページ内の複数のフォームが同じ入力型を送信する場合（各コメントの下にある返信フォームなど）は、代わりに非表示の`_form`フィールドで各フォームに名前を付けます：`<input type="hidden" name="_form" value="reply-7">`。名前が付いている型に対して、リクエストが`_form`フィールドも送信した場合、Laravelは`_form`フィールドの名前を使用します。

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
最も一般的な次の2つのケースでは、`authorize`の記述を省略できます。

<!--
- `#[validate(anyone)]` lets anyone submit the form (for example, a contact or login form).
- `#[validate(authenticated)]` lets any logged-in user submit it (like a change-password form). A guest gets the same response as from the [`Authenticate`](authentication.md#redirecting-guests) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]`は、誰でもフォームを送信できるようにします（問い合わせフォームやログインフォームなど）。
- `#[validate(authenticated)]`は、ログイン済みのユーザーなら誰でも送信できるようにします（パスワード変更フォームなど）。ゲストには、[`Authenticate`](authentication.md#redirecting-guests)ミドルウェアと同じレスポンスが返されます。ログインページへのリダイレクト、またはJSONを期待するリクエストには`401`が返されます。

```rust
#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length(255))]
    name: String,
}
```

<!-- If you write your own `authorize` method and return `false`, a guest gets a `403` rather than a redirect to your login page. To send guests to log in, attach the [`Authenticate`](authentication.md#protecting-routes) middleware to the form's route. -->
独自の`authorize`メソッドを作成して`false`を返す場合、ゲストはログインページにリダイレクトされるのではなく、`403`を受け取ります。ゲストをログインページに移動させるには、フォームのルートに[`Authenticate`](authentication.md#protecting-routes)ミドルウェアを適用します。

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

<!-- On a route like `PUT /posts/{post}`, Laravel finds the post and checks `PostPolicy::update` for the current user. A denial gets the policy's response, typically a `403` with its message. -->
`PUT /posts/{post}`のようなルートでは、Laravelは投稿を検索し、現在のユーザーに対して`PostPolicy::update`を確認します。拒否された場合はポリシーのレスポンスが返されます。通常はメッセージを伴う`403`です。

<!-- You may omit the parameter name when it matches the model's name in snake case. Since `PostPolicy::update` expects a `Post`, Laravel looks for `{post}`: -->
パラメータ名がモデル名のスネークケース表記と一致する場合は、省略できます。`PostPolicy::update`は`Post`を期待するため、Laravelは`{post}`を探します。

```rust
#[validate(authorize(PostPolicy::update, route))]
```

<!-- For a method without a record, leave out the arguments (`authorize(PostPolicy::create)`). To learn how to pass several records, check out the authorization guide's section on [authorizing a form](authorization.md#authorizing-a-form). -->
レコードを必要としないメソッドでは、引数を省略します（`authorize(PostPolicy::create)`）。複数のレコードを渡す方法については、認可ガイドの[authorizing a form](authorization.md#authorizing-a-form)のセクションを参照してください。

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- Sometimes a rule needs a record that the URL names. For example, say customers order a product at `POST /products/{product}/orders`. An order shouldn't ask for more than the product has in stock. -->
ルールにURLで指定されたレコードが必要になる場合があります。たとえば、顧客が`POST /products/{product}/orders`で商品を注文するとします。注文数量は商品の在庫数を超えないようにする必要があります。

<!-- To add rules after Laravel authorizes the request, use `rules = Self::rules` alongside `authenticated`, `anyone`, or `authorize(...)`. Laravel passes your method the request and the rules you declared on the fields. Here, `request.model("product")` finds the product so you can limit the quantity to its current stock: -->
Laravelがリクエストを認可した後にルールを追加するには、`authenticated`、`anyone`、または`authorize(...)`とともに`rules = Self::rules`を使用します。Laravelはリクエストとフィールドに宣言したルールをメソッドに渡します。ここでは、`request.model("product")`で商品を検索し、数量を現在の在庫数以下に制限できるようにしています。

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
URLのIDの商品がなければ `404` を返します。商品はリクエストごとに一度だけ取得するため、ハンドラーが `product: Product` 引数を受け取っても追加クエリは発生しません。

<!-- You may also call [`request.bound()`](routing.md#records-in-route-parameters) here. Laravel takes the model's name in snake case, so asking for a `Product` tells Laravel to look for `{product}`: -->
ここで[`request.bound()`](routing.md#records-in-route-parameters)を呼び出すこともできます。Laravelはモデル名をスネークケースに変換するため、`Product`を要求すると、Laravelは`{product}`を探します。

```rust
let product: Product = request.bound().await?;
```

<!-- Because Laravel decodes the input into your struct before calling `rules`, you may also inspect fields on `self` when choosing which rules to add. For example, a webhook form might require an HTTPS URL for HTTP webhooks and an identifier for queue webhooks: -->
Laravelは `rules` の前に入力を構造体へデコードするため、追加ルールを選ぶ際に `self` のフィールドも確認できます。たとえば、WebhookフォームでHTTP WebhookにはHTTPS URL、キューWebhookには識別子を要求できます。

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
アプリケーションで[Inertia](inertia.md)を使用している場合、Laravel Precognitionを使うと、ユーザーがフォームに入力する際にフィールドをリアルタイムでバリデーションできます。たとえば、投稿を書く際に、投稿を保存せずに`StorePost`のルールに照らして確認し、本文を書き終える前にタイトルがすでに使われていることをユーザーに知らせることができます。

<a name="enabling-precognition-on-a-route"></a>
<!-- #### Enabling Precognition on a route -->
#### Enabling Precognition on a route

<!-- In `src/routes/web.rs`, call `precognitive` on the route that handles the form: -->
`src/routes/web.rs`で、フォームを処理するルートに対して`precognitive`を呼び出します。

```rust
route.post("/posts", posts::store).precognitive();
```

<!-- You may also call `precognitive` on a [route group](routing.md#route-groups) to enable live validation for every route in the group: -->
[route group](routing.md#route-groups)に対して`precognitive`を呼び出し、グループ内のすべてのルートでライブバリデーションを有効にすることもできます。

```rust
route.precognitive().group(|route| {
    route.post("/posts", posts::store);
    route.patch("/posts/{post}", posts::update);
});
```

<!-- When your frontend sends a live validation request (identified by the `Precognition: true` header), Laravel matches the route and runs all of its middleware just like a normal submission. It then resolves your handler's `Valid<T>` input, runs any authorization checks, and evaluates the validation rules for the fields being checked. -->
フロントエンドがライブバリデーションのリクエストを送信すると（`Precognition: true`ヘッダで識別されます）、Laravelはルートを照合し、通常の送信と同様にそのすべてのミドルウェアを実行します。その後、ハンドラの`Valid<T>`入力を解決し、認可チェックを実行して、確認対象のフィールドのバリデーションルールを評価します。

<!-- Once validation finishes, Laravel stops before calling your route handler. If the fields pass, Laravel responds with an empty `204 No Content` response; if they fail, it returns a `422` JSON response containing the error messages so Inertia can display them next to the form inputs. Because the handler itself never executes, your database writes and other side effects stay untouched, and any manual `request.validate()` calls inside the handler won't run during live validation. -->
バリデーションが完了すると、Laravelはルートハンドラを呼び出す前に処理を停止します。フィールドがバリデーションに通過した場合、Laravelは空の`204 No Content`レスポンスを返します。通過しなかった場合は、Inertiaがフォームの入力欄の横に表示できるよう、エラーメッセージを含む`422` JSONレスポンスを返します。ハンドラ自体は実行されないため、データベースへの書き込みやその他の副作用は発生せず、ハンドラ内で手動で呼び出している`request.validate()`もライブバリデーション中は実行されません。

<a name="validating-form-fields"></a>
<!-- #### Validating form fields -->
#### Validating form fields

<!-- Inertia's [`useForm`](https://laravel.com/inertia/docs/forms) helper has built-in support for Precognition, so you don't need an extra JavaScript package to validate fields live. Pass the HTTP method and endpoint URL to `useForm`, then call `form.validate` with a field name whenever you want to check that field against your backend rules. For example, you can validate a post's title as soon as the user tabs out of the input: -->
Inertiaの[`useForm`](https://laravel.com/inertia/docs/forms)ヘルパはPrecognitionを標準でサポートしているため、フィールドをリアルタイムでバリデーションするために追加のJavaScriptパッケージは必要ありません。HTTPメソッドとエンドポイントのURLを`useForm`に渡し、バックエンドのルールに照らしてフィールドを確認したいときに、フィールド名を指定して`form.validate`を呼び出します。たとえば、ユーザーがタブキーで入力欄からフォーカスを外すとすぐに、投稿のタイトルをバリデーションできます。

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
`form.validate("title")`が実行されると、Inertiaはフォームの現在の値を`Precognition-Validate-Only: title`ヘッダとともに`/posts`に送信します。フォームの残りのデータも送信することで、他のフィールドに依存するルール（パスワードの確認や条件付きルールなど）も引き続き機能します。一方、ヘッダによって、Laravelは確認を要求されたフィールドのエラーのみを返します。

<!-- When the user eventually submits the form, Laravel validates every field as usual. Make sure the route uses `POST`, `PUT`, or `PATCH`, since `GET` and `DELETE` requests put their data in the query string rather than the request body. -->
ユーザーが最終的にフォームを送信すると、Laravelは通常どおりすべてのフィールドをバリデーションします。`GET`および`DELETE`リクエストはデータをリクエストボディではなくクエリ文字列に含めるため、ルートには必ず`POST`、`PUT`、または`PATCH`を使用してください。

<!-- Keep in mind that Laravel still runs your [`rules` function](#adding-rules-from-the-request) during a live check, even when the user has only filled in one field so far. If another field in your input struct is still blank or hasn't finished being typed, `self` may hold a default value for it while your `rules` method runs, such as `0` for an empty integer input. -->
ユーザーがまだ1つのフィールドしか入力していない場合でも、Laravelはライブチェック中に[`rules` function](#adding-rules-from-the-request)を実行することに注意してください。入力構造体内の別のフィールドが空欄のままか、まだ入力途中の場合、`rules`メソッドの実行中、`self`はそのフィールドのデフォルト値を保持している可能性があります。例えば、整数入力が空の場合は`0`になります。

<a name="handling-file-uploads"></a>
<!-- #### Handling file uploads -->
#### Handling file uploads

<!-- Inertia omits file inputs from live validation requests by default so large uploads aren't sent every time a user tabs between fields. If your form requires an uploaded file (like a post's cover image), declare the field as `Option<UploadedFile>` and only require it when the form is actually submitted by checking `request.is_precognitive()` in your [`rules` function](#adding-rules-from-the-request): -->
Inertiaはデフォルトでライブバリデーションリクエストからファイル入力を除外します。これにより、ユーザーがタブキーでフィールド間を移動するたびに大きなファイルがアップロードされるのを防ぎます。フォームでアップロードされたファイル（投稿のカバー画像など）が必須の場合は、フィールドを`Option<UploadedFile>`として宣言し、[`rules` function](#adding-rules-from-the-request)で`request.is_precognitive()`を確認することで、フォームが実際に送信されたときにのみ必須にします。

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
アップロードされたファイルをライブでバリデーションしたい場合（例えば、ユーザーがフォームを送信する前に画像のファイル形式やサイズを確認する場合）は、Inertiaフォームで`validateFiles`を呼び出します。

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
Precognitionは処理を停止する前にルートのミドルウェアを実行するため、ユーザーのアクティビティの記録や分析用カウンタの増加など、ライブバリデーション中に発生すべきでない副作用をミドルウェアが実行していないか確認してください。ルートミドルウェアでは、`request.is_precognitive()`を呼び出してその処理をスキップします。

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
グローバルミドルウェアはLaravelがルートを照合する前に実行されるため、この時点では`request.is_precognitive()`の戻り値はまだ確定していません。グローバルミドルウェアでは、代わりに`request.is_attempting_precognition()`を呼び出して、クライアントが`Precognition: true`ヘッダを送信したかどうかを確認します（ただし、ヘッダだけでは、マッチしたルートでPrecognitionが有効になっていることは保証されません）。

<a name="testing-precognition"></a>
<!-- #### Testing Precognition -->
#### Testing Precognition

<!-- You can test live validation in your [HTTP tests](testing.md) by chaining `.precognitive()` onto a test request. Calling `.precognitive()` attaches the `Precognition: true` and `Accept: application/json` headers, matching what Inertia sends from the browser. -->
テストリクエストに`.precognitive()`をチェーンすることで、[HTTP tests](testing.md)でライブバリデーションをテストできます。`.precognitive()`を呼び出すと、`Precognition: true`と`Accept: application/json`のヘッダが付加され、Inertiaがブラウザから送信する内容と一致します。

<!-- To verify that a single field passes validation while the rest of the form is still empty, include the `Precognition-Validate-Only` header and call `assert_successful_precognition()`. That assertion confirms Laravel responded with `204 No Content` and the `Precognition: true` and `Precognition-Success: true` headers, meaning the field passed validation and the route handler didn't run: -->
フォームの残りの部分がまだ空の状態で、1つのフィールドがバリデーションに通ることを確認するには、`Precognition-Validate-Only`ヘッダを含めて`assert_successful_precognition()`を呼び出します。このアサーションは、Laravelが`204 No Content`と`Precognition: true`および`Precognition-Success: true`ヘッダを返したことを確認します。これは、そのフィールドがバリデーションに通り、ルートハンドラが実行されなかったことを意味します。

```rust
app.post("/posts")
    .precognitive()
    .header("Precognition-Validate-Only", "title")
    .json(json!({ "title": "A day in Kyoto", "body": "" }))
    .await
    .assert_successful_precognition();
```

<!-- When a checked field fails validation, Laravel returns a `422` response containing only the errors for the requested fields, leaving errors on untouched fields out of the response: -->
チェックされたフィールドのバリデーションが失敗すると、Laravelは要求されたフィールドのエラーのみを含む`422`レスポンスを返し、変更されていないフィールドのエラーはレスポンスに含めません:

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

<!-- To add an error to a nested field with `invalid!`, write the field's path in "dot" notation, either as a quoted literal (`"items.0.quantity"`) or a string expression (`format!("items.{index}.quantity")`). To give a field several messages, pass a list: -->
`invalid!`でネストされたフィールドにエラーを追加するには、フィールドのパスを「ドット」記法で、引用符で囲んだリテラル（`"items.0.quantity"`）または文字列式（`format!("items.{index}.quantity")`）として記述します。フィールドに複数のメッセージを設定するには、リストを渡します。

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

<!-- To send the user somewhere other than back to the form (for example, to their cart), redirect with the errors yourself: -->
ユーザーをフォームに戻すのではなく別の場所（たとえばカート）に移動させるには、自分でエラーを伴うリダイレクトを行います。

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

<!-- A list page often reads its filters from the query string, like `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
一覧ページでは、`/issues?priority=high&assignee=7`のようにクエリ文字列からフィルターを読み取ることがよくあります。ユーザーはそれらのURLをブックマークしたり共有したりするため、フィルターに、すでに無効になった値が渡されることがあります。ブックマークを開いたユーザーには、エラーを表示するフォームのある前のページがないため、元のページにリダイレクトしても役に立ちません。無効なフィルターを除外して一覧を表示するほうが適切です。

<!-- Mark your filter struct with `#[laravel::query]` and extract it with `Query<T>`. Every field with a fallback (`Option<T>`, `#[default]`, or `#[default = value]`) is lenient: if a parameter is blank, doesn't decode (for example, an unknown enum value or `assignee=abc` for an `i64`), or fails its `#[validate(..)]` rules, Laravel drops that field and uses its fallback while keeping the rest: -->
フィルタの構造体に`#[laravel::query]`を指定し、`Query<T>`で抽出します。フォールバック（`Option<T>`、`#[default]`、または`#[default = value]`）を持つフィールドはすべて寛容に扱われます。パラメータが空欄である、デコードできない（たとえば、不明なenum値や`i64`に対する`assignee=abc`）、または`#[validate(..)]`ルールに失敗した場合、Laravelはそのフィールドを破棄してフォールバックを使用し、残りのフィールドは保持します:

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
    #[validate(required, one_of(["draft", "published"]))]
    status: String,
}
```

<!-- When you add rules in code instead (for example, in a [`rules` function](#adding-rules-from-the-request)), each rule has a `Rule` constructor with the same name. A rule that takes several values, such as `one_of`, takes them as an array: -->
代わりにコード内（たとえば [`rules` function](#adding-rules-from-the-request) 内）でルールを追加する場合、各ルールには同じ名前の `Rule` コンストラクターがあります。`one_of` のように複数の値を受け取るルールには、値を配列として渡します。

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
| 属性 | 値が次の条件を満たす場合に合格 |
| --- | --- |
| `string` | テキスト。`String`フィールドにはこのルールがすでに適用されています |
| `min_length(3)` | 3文字以上のテキスト |
| `max_length(255)` | 255文字以下のテキスト |
| `one_of(["draft", "published"])` | 選択肢のいずれか |
| `not_one_of(["admin", "root"])` | 選択肢のいずれでもない |
| `confirmed` | `<name>_confirmation`フィールドと同じ値（例：`password_confirmation`） |
| `same(email)` | 別のフィールドと同じ値 |
| `different(username)` | 別のフィールドと異なる値 |
| `alpha` | 任意の言語の文字のみ（`José`など） |
| `alpha_num` | 任意の言語の文字と数字 |
| `alpha_dash` | 任意の言語の文字、数字、ダッシュ、アンダースコア |
| `ascii` | ASCII文字のみ。`jane_doe`のようなユーザー名にするには、`alpha_dash`に追加します |
| `lowercase` | すでに小文字になっている |
| `uppercase` | すでに大文字になっている |
| `starts_with("+1", "+44")` | いずれかのプレフィックスで始まる |
| `ends_with(".jpg", ".png")` | いずれかのサフィックスで終わる |
| `doesnt_start_with("_")` | どのプレフィックスでも始まらない |
| `doesnt_end_with(".exe")` | どのサフィックスでも終わらない |
| `digits(4)` | ちょうど4桁 |
| `digits_between(4, 6)` | 4桁以上6桁以下 |
| `min_digits(4)` | 4桁以上 |
| `max_digits(6)` | 6桁以下 |

<!-- Lengths count characters, not bytes, and limits are inclusive. -->
長さはバイトではなく文字数で数え、境界値を含みます。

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `min_value(1)` | 1 以上 |
| `max_value(100)` | 100 以下 |
| `between(0.0, 5.0)` | 0 以上 5 以下 |
| `gt(minimum)` | 別のフィールドの値より大きい |
| `gte(minimum)` | 別のフィールド以上 |
| `lt(price)` | 別のフィールドの値より小さい |
| `lte(price)` | 別のフィールドの値以下 |
| `decimal(2)` | 小数点以下の桁数がちょうど2桁の数値 |
| `decimal(2, 4)` | 小数点以下の桁数が2から4の数値 |
| `multiple_of(12)` | 12 の倍数 |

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `date` | 実在する暦日（`2024-02-29`） |
| `datetime` | UTC オフセット付きのタイムスタンプ（`2024-02-29T09:30:00Z`） |
| `date_format("%d/%m/%Y")` | いずれかの形式のテキスト |
| `timezone` | タイムゾーン名（例：`America/Chicago`） |
| `after(starts_on)` | 別のフィールドの日付または時刻より後である |
| `after_or_equal(starts_on)` | 別のフィールドの日付または時刻以降である |
| `before(ends_on)` | 別のフィールドの日付または時刻より前である |
| `before_or_equal(ends_on)` | 別のフィールドの日付または時刻以前である |
| `date_equals(starts_on)` | 別のフィールドの日付または時刻と同じである |
| `after_today` | 今日より後の日付 |
| `today_or_after` | 今日以降の日付 |
| `before_today` | 今日より前の日付 |
| `today_or_before` | 今日またはそれ以前の日付 |

<!-- An HTML `<input type="date">` submits a date like `2024-02-29`. Declare the field as a [`laravel::time::civil::Date`](time.md), and Laravel checks that the value is a real calendar date, as the `date` rule does. Your handler then receives a typed date: -->
HTML の `<input type="date">` は、`2024-02-29` のような日付を送信します。フィールドを [`laravel::time::civil::Date`](time.md) として宣言すると、Laravel は `date` ルールと同様に、値が暦上の実在する日付であることを確認します。これにより、ハンドラーは型付きの日付を受け取ります:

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

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset (`2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`). A [`laravel::time::Timestamp`](time.md) field checks this format on its own, as the `datetime` rule does, and your handler receives the moment in time the value describes. When a rule like `after` compares two timestamps, it compares the moments they describe, not the clock times as written. For example, `2024-02-29T09:30:00-05:00` is after `2024-02-29T10:00:00Z`, because 9:30 in New York is 14:30 in UTC: -->
`datetime` には、秒と UTC オフセット（`2024-02-29T09:30:00Z` または `2024-02-29T09:30:00-05:00`）を含む RFC 3339 タイムスタンプが必要です。[`laravel::time::Timestamp`](time.md) フィールドは、`datetime` ルールと同様にこの形式を自動的に検証し、ハンドラーはその値が表す時点を受け取ります。`after` のようなルールが 2 つのタイムスタンプを比較する際は、記述された時計上の時刻ではなく、それらが表す時点を比較します。たとえば、ニューヨークの 9:30 は UTC では 14:30 なので、`2024-02-29T09:30:00-05:00` は `2024-02-29T10:00:00Z` より後になります:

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
> HTML の `<input type="datetime-local">` はオフセットを含まない時刻を送信するため、`datetime` に合格できません。`date_format("%Y-%m-%dT%H:%M")` で検証し、ハンドラーでタイムゾーンを選択してください。

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- The `date` and `datetime` rules accept only the standard formats that a browser's date inputs and most APIs send (like `2024-02-29`). Sometimes dates arrive in another format, for example a birthday that users type as `29/02/2024` into a plain text input. For those fields, use `date_format` instead, with the format you expect, written as a [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) like `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date` ルールと `datetime` ルールは、ブラウザーの日付入力やほとんどの API が送信する標準形式（`2024-02-29` など）のみを受け付けます。日付が別の形式で届くこともあります。たとえば、ユーザーが通常のテキスト入力欄に `29/02/2024` と入力する誕生日などです。そのようなフィールドには、代わりに `date_format` を使用し、想定する形式を `%d/%m/%Y` のような [strftime format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) で指定してください。テキストは、その形式に厳密に従った実在する日付である必要があるため、`%d/%m/%Y` は `29/02/2023` と `1/02/2024` の両方を拒否します。

<!-- Since the text isn't in a standard format, declare the field as a `String`, and parse it into a date after validation: -->
テキストが標準形式ではないため、フィールドを `String` として宣言し、検証後に日付として解析してください:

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
日付比較ルール（`after`、`today_or_after`など）は、各フィールドをそのフィールド固有の`date_format`で読み取るため、別の形式で届く日付も比較できます。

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
| 属性 | 検証に合格する値の条件 |
| --- | --- |
| `email` | メールアドレス |
| `url` | `http` または `https` の URL |
| `url("https", "wss")` | いずれかのスキームを持つ URL |
| `uuid` | ハイフン付き形式の UUID |
| `uuid(7)` | バージョン 7 の UUID |
| `ulid` | ULID である |
| `ip` | IPv4 または IPv6 アドレス |
| `ipv4` | IPv4 アドレスである |
| `ipv6` | IPv6 アドレスである |
| `mac_address` | MAC アドレスである場合 |
| `hex_color` | `#1e90ff` のような色 |
| `json` | JSON テキスト |
| `base64` | パディング付きのBase64テキスト |
| `regex(r"\A[A-Z]{3}\z")` | パターンに一致するテキスト |
| `not_regex(r"(?i)admin")` | パターンに一致しないテキスト |

<!-- For example, this form checks a contact's email address, an optional website, and a callback URL that must use HTTPS: -->
たとえば、このフォームでは、連絡先のメールアドレス、任意のウェブサイト、および HTTPS を使用する必要があるコールバック URL を検証します。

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

<!-- Use the rules on `String` fields, or to require a UUID version (`uuid(7)`). -->
`String` フィールドにルールを使用するか、UUID のバージョンを指定するために使用します（`uuid(7)`）。

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value: -->
パターンには [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax) を使用し、`/` の区切り文字は付けません。パターンはテキスト内のどの位置でも一致するため、値全体に一致させるには `\A` と `\z` で位置を固定してください:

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
| 属性 | フィールドが次の条件を満たす場合に合格 |
| --- | --- |
| `required` | 存在し、空でない場合。`0` と `false` は検証に合格します |
| `filled` | 存在する場合は空でない |
| `present` | 空であっても存在する |
| `missing` | 存在しない。`null` であっても検証に失敗する |
| `prohibited` | 存在しない、または空である |
| `accepted` | `"yes"`、`"on"`、`"1"`、`1`、`true`、または`"true"` |
| `declined` | `"no"`、`"off"`、`"0"`、`0`、`false`、または`"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one of them fails, Laravel skips the field's later rules. The one rule that doesn't do this is `prohibited`. If a field the user shouldn't have sent is also malformed, the user sees both errors. To learn more about rules that only apply when another field has a certain value, such as `required_if`, check out [conditional rules](#conditional-rules). -->
空の値とは、`null`、空白のテキスト、または空のリストです。他のルールとは異なり、これらのルールは存在しないフィールドや空のフィールドもチェックします。いずれかのルールで検証に失敗すると、Laravelはそのフィールドの後続のルールをスキップします。唯一の例外は`prohibited`です。ユーザーが送信すべきでないフィールドの形式も不正な場合、ユーザーには両方のエラーが表示されます。`required_if`のように、別のフィールドが特定の値を持つ場合にのみ適用されるルールについては、[conditional rules](#conditional-rules)を参照してください。

<!-- Use `accepted` for a checkbox that the user must tick, like accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
利用規約への同意など、ユーザーが必ずチェックを入れる必要があるチェックボックスには`accepted`を使用します。ブラウザはチェックされていないチェックボックスをまったく送信しないため、任意のチェックボックスの`bool`フィールドには`#[serde(default)]`を指定してください。これがないと、チェックされていない場合に「The newsletter field is required.」というエラーで検証に失敗します。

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
`unique`は、送信された値を持つ行がテーブルにまだ存在しないことをチェックします（たとえば、すでに使用されているメールアドレス）。`exists`は、送信された値を持つ行がテーブルに存在することをチェックします（ユーザーが選択したカテゴリのIDなど）。各ルールには、チェック対象となる[model](models.md)のカラムを渡します。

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
これらのルールは、モデルの[database connection](database.md)でモデルのテーブルにクエリを実行します。フィールドの型はカラムの型と一致する必要があるため、`exists(Category::id)`を指定した`String`フィールドはコンパイルできません。

<!-- For a table without a model, pass the table's name and then the column's name (`exists("categories", "id")`). Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
モデルのないテーブルでは、テーブル名、カラム名の順に渡します（`exists("categories", "id")`）。カラム名がない場合、ルールはフィールドのRustでの名前を使用するため、`slug`に指定した`unique("posts")`は`posts.slug`をチェックします。テーブル名を指定すると、常にデフォルトの接続でクエリが実行されます。

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
各ルールは1つの値をチェックします。リスト内の各IDをチェックするには、`each(exists(..))`を使用します。これは項目ごとに1回のクエリを実行するため、`max_items`でリストを制限し、`bail`を追加してください。これにより、長すぎるリストはクエリが実行される前に処理が停止します。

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

<!-- The rule finds the team as a `team: Team` handler argument would, so it also works for a team route that uses a slug. If you omit the parameter name, Laravel uses the model's name in snake case. Here, `Team::name` tells Laravel to look for `{team}`: -->
このルールは、`team: Team` ハンドラの引数と同じ方法で team を検索するため、スラッグを使用する team ルートでも機能します。パラメータ名を省略すると、Laravel はモデル名をスネークケースにしたものを使用します。ここでは、`Team::name` によって Laravel は `{team}` を探します:

```rust
#[validate(required, unique(Team::name, ignore = route))]
```

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or check the record in your handler and return an error with [`invalid!`](#adding-errors-after-validation). -->
`ignore = user` はセッションからユーザーを読むため、セッション付きルートか [request guard](authentication.md) が必要です。IDが別の場所から来る場合は、[`rules` function](#adding-rules-from-the-request) で `Rule::unique(..).ignore(id)` を追加するか、ハンドラーで確認し [`invalid!`](#adding-errors-after-validation) でエラーを返します。

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- Sometimes only some rows should count, like categories that haven't been archived. `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). For example, this rule only accepts categories that aren't archived: -->
アーカイブされていないカテゴリなど、一部の行だけを対象にする必要がある場合があります。`filter`は、`unique`または`exists`ルールの対象を、[query builder condition](queries.md#conditions)を満たす行に限定します。たとえば、このルールはアーカイブされていないカテゴリのみを受け入れます。

```rust
use crate::models::Category;

#[laravel::input]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, for example `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`: `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`&`、`|`、`!`を使用して条件を組み合わせます。例：`filter = Category::active.eq(true) & !Category::hidden.eq(true)`。テーブル名を指定する場合は、`laravel::db::col`を使用して条件を記述します：`exists("categories", "id", filter = col("archived_at").is_null())`。

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues` など、[route model binding](models.md#route-model-binding) を使用するルートでは、フィルターにバインドされたモデルが必要になることがよくあります。ここでは、イシューのラベルは URL 内のプロジェクトに属している必要があります。カラムをそのプロジェクトのキーと比較するには、条件に `route::<Project>("project")` を記述します。このルールは、`{project}` が指定するプロジェクトを見つけ、そのキーとカラムを比較します。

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
別のプロジェクトのラベルは "The selected label_ids.0 is invalid."で失敗します。

<!-- Since `{project}` matches `Project` in snake case, you may shorten `route::<Project>("project")` to `route::<Project>()`: -->
`{project}` は `Project` をスネークケースにしたものと一致するため、`route::<Project>("project")` を `route::<Project>()` と短く記述できます:

```rust
#[validate(each(exists(
    Label::id,
    filter = Label::project_id.eq(route::<Project>()),
)))]
```

<!-- When a condition needs a route parameter that isn't a model, add the rule in your [`rules` function](#adding-rules-from-the-request). For example, if an invitation's email address must be unique within the team named in the route, read the route parameter and filter `Rule::unique` with it: -->
モデルではないルートパラメータが必要なら、[`rules` function](#adding-rules-from-the-request) でルールを追加します。招待メールがルートのチーム内で一意である必要がある場合、パラメータを読み、`Rule::unique` をフィルタリングします。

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
`Rule::unique` と `Rule::exists` はビルダーを返すため、`ignore` や `filter` などのオプションをチェーンできます。ビルダーは他のルールとは型が異なるため、他のルールと組み合わせる際は、配列ではなくタプルを使用します。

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
ユーザーが新しいパスワードを選ぶ際（たとえば、登録フォームやパスワードリセットフォーム）、通常はどのフォームでも同じ複雑さの要件を適用したいでしょう。`password` ルールは、アプリケーションのデフォルトのパスワードルールに照らしてフィールドを検証します。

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
| メソッド | 要件 |
| --- | --- |
| `PasswordRule::min(8)` | 8文字以上 |
| `max(64)` | 最大64文字 |
| `letters()` | 少なくとも1文字の英字 |
| `mixed_case()` | 大文字と小文字をそれぞれ少なくとも1文字 |
| `numbers()` | 少なくとも1つの数字 |
| `symbols()` | 句読点やスペースなどの記号を少なくとも1つ |

<!-- If a specific form needs different requirements than your application defaults, for example an admin password requiring 12 characters and a symbol, pass those options directly to the `password` rule: -->
特定のフォームでアプリケーションのデフォルトとは異なる要件が必要な場合、たとえば管理者パスワードに 12 文字と記号を要求する場合は、それらのオプションを `password` ルールに直接渡します。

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
任意のファイルには `Option<UploadedFile>` を使用します。`photos[]` という名前の `<input type="file" multiple>` には `Vec<UploadedFile>` を使用すると、ルールがすべてのファイルをチェックします。`min_items` と `max_items` は、リストに含めるファイル数を制限します。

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
| 属性 | フィールドが次の条件を満たす場合に合格 |
| --- | --- |
| `file` | アップロードされたファイルである |
| `image` | JPEG、PNG、GIF、BMP、または WebP の画像 |
| `mimes("pdf", "video/*")` | 拡張子（`pdf`）または MIME タイプ（任意の動画には `video/*`）で指定された、いずれかの種類のファイルである |
| `extensions("csv")` | ファイル名がこれらの拡張子のいずれかを持つファイル |
| `min_kilobytes(10)` | 10 キロバイト以上のファイル |
| `max_kilobytes(2048)` | 2,048 キロバイト以下のファイル |

<!-- `image` and `mimes` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. -->
`image` と `mimes` は、ユーザーが付けた名前ではなくファイルの内容をチェックするため、名前を変更したテキストファイルは `image` に合格しません。SVG にはスクリプトを含められるため、SVG は `image` に合格しません。

<!-- A text format such as CSV has nothing in its contents that identifies it, so `mimes("csv")` rejects every CSV file. Check those files with `extensions` instead. It only looks at the end of the file's name (like `.csv`), so it can't tell whether a file named `contacts.csv` really is a CSV. -->
CSV のようなテキスト形式には、その形式を識別できるものが内容に含まれていないため、`mimes("csv")` はすべての CSV ファイルを拒否します。これらのファイルは、代わりに `extensions` でチェックしてください。これはファイル名の末尾（`.csv` など）しか確認しないため、`contacts.csv` という名前のファイルが本当に CSV かどうかは判別できません。

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size) ミドルウェアは、バリデーションがフォームを読み込む前に、大きすぎるフォームを拒否するため、その上限を最大の `max_kilobytes` より大きく設定してください。

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
別のフィールドが特定の値のときだけ必要なフィールドがあります。配送を選ぶなら住所が必須で、その場合受け取り指示は不要です。条件に合わなければ省略できるよう、`Option` で宣言します。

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
| 属性 | フィールドが必須、または空である必要がある |
| --- | --- |
| `required_if(delivery, "ship")` | `delivery` が `ship` の場合は必須 |
| `required_unless(delivery, "pickup")` | `delivery` が `pickup` でない場合は必須 |
| `required_with(phone, email)` | いずれかのフィールドが空でない場合に必須 |
| `required_with_all(phone, email)` | どのフィールドも空でない場合に必須 |
| `required_without(phone, email)` | いずれかのフィールドが空の場合は必須 |
| `required_without_all(phone, email)` | すべてのフィールドが空の場合に必須 |
| `required_if_accepted(terms)` | フィールドが[accepted](#presence-and-acceptance)の場合に必須 |
| `required_if_declined(terms)` | フィールドが拒否された場合に必須 |
| `prohibited_if(delivery, "pickup")` | `delivery` が `pickup` の場合は空であること |
| `prohibited_unless(delivery, "ship")` | `delivery` が `ship` でない場合は空でなければならない |
| `prohibited_if_accepted(terms)` | フィールドが承認された場合は空でなければならない |
| `prohibited_if_declined(terms)` | フィールドが拒否された場合は空である必要がある |
| `prohibits(phone, email)` | このフィールドが空でない場合、他のフィールドは空でなければなりません |
| `accepted_if(delivery, "ship")` | `delivery` が `ship` の場合に受け入れられる |
| `declined_if(delivery, "ship")` | `delivery` が `ship` の場合は拒否 |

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

<!-- Rules you add in code, for example in a [`rules` function](#adding-rules-from-the-request), work on the request's input directly, so they name fields as the request sends them (like `"phoneNumber"`). -->
コード内で追加するルール（たとえば、[`rules` function](#adding-rules-from-the-request)内のルール）は、リクエストの入力を直接処理するため、リクエストで送信されるとおりのフィールド名（`"phoneNumber"`など）を使用します。

<!-- Pass an array to `prohibited_unless` to skip prohibition if the input value matches any value in the array: -->
入力値が配列内のいずれかの値と一致する場合に禁止を適用しないようにするには、`prohibited_unless` に配列を渡します:

```rust
#[laravel::input]
pub struct UpdateOrder {
    status: String,
    #[validate(prohibited_unless(status, ["shipped", "delivered"]))]
    tracking_number: Option<String>,
}
```

<!-- The value a rule compares with must match exactly, so `required_if(country, "US")` doesn't apply when the request sends `"us"`. -->
ルールの比較対象の値は完全に一致する必要があるため、リクエストで`"us"`が送信された場合、`required_if(country, "US")`は適用されません。

<!-- Booleans and numbers are more forgiving. HTML forms send every value as text, so a checked checkbox arrives as `"on"` rather than `true`. Laravel accounts for this, so `required_if(enabled, true)` applies whether a JSON client sends `true` or a form sends `"on"`. In the same way, `required_if(count, 2)` matches both `2` and `"2"`. -->
真偽値と数値は柔軟です。HTMLフォームはすべてテキストで送り、選択済みチェックボックスは `true` ではなく `"on"` になります。Laravelはそれを考慮するので、`required_if(enabled, true)` はJSONの `true` とフォームの `"on"` の両方に適用されます。同様に `required_if(count, 2)` は `2` と `"2"` に一致します。

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Sometimes a request nests related fields inside an object, such as the shipping and billing addresses of a checkout. A JSON client sends each address as an object (`{"shipping": {"city": "Chicago"}}`), and an HTML form names the address's fields with brackets (`<input name="shipping[city]">`). Laravel reads both into the same shape. -->
リクエストでは、関連するフィールドをオブジェクト内にネストすることがあります。たとえば、購入手続きにおける配送先住所と請求先住所などです。JSONクライアントは各住所をオブジェクト（`{"shipping": {"city": "Chicago"}}`）として送信し、HTMLフォームは角括弧を使って住所のフィールドに名前を付けます（`<input name="shipping[city]">`）。Laravelはどちらも同じ形式に読み込みます。

<!-- To validate a nested object, declare it as its own struct marked `#[laravel::input]`, like an `Address` struct. A field of that type (`shipping: Address`) then checks the nested object with the `Address` struct's rules: -->
ネストされたオブジェクトを検証するには、`Address`構造体のように、`#[laravel::input]`を付けた独立した構造体として宣言します。その型のフィールド（`shipping: Address`）は、`Address`構造体のルールを使ってネストされたオブジェクトを検証します。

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
配送先住所に市区町村がない場合、Laravelは`shipping.city`にエラーを報告するため、フォームで該当する入力欄の横にエラーを表示できます。`billing`フィールドは`Option`なので、顧客は請求先住所を省略できます（たとえば、配送先住所を請求先にする場合）。リクエストに請求先住所が含まれている場合、Laravelは同じ`Address`のルールで検証します。

<!-- Only `StoreOrder` needs to say who may submit the form (for example, with `#[validate(anyone)]`). The `Address` struct doesn't, because Laravel only checks it as part of an order. -->
フォームを送信できるユーザーを指定する必要があるのは、`StoreOrder`だけです（たとえば、`#[validate(anyone)]`を使用します）。`Address`構造体では必要ありません。Laravelは注文の一部としてのみこの構造体を検証するためです。

<!-- When you accept a nested object as a map instead of a struct, you may restrict its keys with `allowed_keys` and `required_keys`. For example, you might allow a contact's `name` and `email` while rejecting any other keys, and require that the `email` key is always present (even if its value is `null`): -->
ネストされたオブジェクトを構造体ではなくマップとして受け取る場合、`allowed_keys`と`required_keys`でキーを制限できます。たとえば、連絡先の`name`と`email`を許可し、それ以外のキーを拒否するとともに、`email`キーが常に存在することを必須にできます（値が`null`であっても）。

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

<!-- Laravel reports a value's errors under its key (for example, `titles.fr`). -->
Laravelは、値のエラーをそのキー（たとえば、`titles.fr`）に報告します。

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

<!-- Rules outside `each(...)` apply to the list itself, so `required` rejects an empty list. Laravel reports an item's errors in "dot" notation, with the item's position in the list: `items.2.quantity` for the quantity of the third item, or `tags.3` for the fourth tag. Forms submit lists with brackets (`tags[]=rust` or `items[0][quantity]=2`), and JSON clients send arrays. -->
`each(...)` の外側のルールはリスト自体に適用されるため、`required` は空のリストを拒否します。Laravel は、リスト内の項目の位置を含む「ドット」記法で項目のエラーを報告します。3 番目の項目の数量なら `items.2.quantity`、4 番目のタグなら `tags.3` となります。フォームは角括弧（`tags[]=rust` または `items[0][quantity]=2`）を使ってリストを送信し、JSON クライアントは配列を送信します。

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
| 属性 | リストが次の条件を満たす場合にパス |
| --- | --- |
| `min_items(1)` | 項目が1個以上ある |
| `max_items(10)` | 項目が10個以下である |
| `distinct` | 重複する項目がない |
| `distinct(email)` | 同じ`email`を持つ項目がない |
| `contains(["editor", "reviewer"])` | 列挙された値をすべて含む |
| `doesnt_contain(["admin", "owner"])` | 列挙された値をいずれも含まない |
| `list` | キーが`0`、`1`、`2`、...の順に並んでいる |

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
    #[validate(required, contains(["member"]), doesnt_contain(["owner"]), distinct)]
    roles: Vec<String>,
}
```

<!-- Sometimes only one field of each item must be different. For example, when a form invites several people to a team, two invitees may share a name, but each needs their own email address. `distinct` on its own compares whole items, so it wouldn't catch two invitees who share an address but have different names. Name the field inside `distinct` to compare only that field: -->
各項目の特定のフィールドだけが異なっている必要がある場合もあります。たとえば、フォームから複数の人をチームに招待する場合、招待する人の名前は同じでも、それぞれ固有のメールアドレスが必要です。`distinct`だけでは項目全体を比較するため、アドレスが同じで名前が異なる招待者を検出できません。そのフィールドだけを比較するには、`distinct`内でフィールド名を指定します。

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
最初と3番目の招待者のアドレスが同じ場合、Laravelは`invitees.0.email`と`invitees.2.email`の両方にエラーを追加するため、ページでそれぞれにエラーを表示できます。`distinct(email)`は、フィールドが空の項目をスキップします。別のフィールドも個別にチェックするには、`distinct(email), distinct(phone)`のように別のルールを追加します。

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, like "The email field is required." To show a different name in the messages ("email address" instead of "email", for example), set the field's `label`. To replace a rule's message, chain `.message(...)` directly onto the rule: -->
すべての組み込みルールには、「The email field is required.」のように、フィールド名が埋め込まれた英語のメッセージがあります。メッセージに別の名前を表示するには（たとえば「email」の代わりに「email address」）、フィールドの`label`を設定します。ルールのメッセージを置き換えるには、ルールに直接`.message(...)`をチェーンします。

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
メールアドレスがない場合は「Please enter your email address.」と表示され、無効な場合は「The email address field must be a valid email address.」と表示されます。ラベルによって変わるのはメッセージだけで、`errors`内のフィールドのキーは変わりません。ユーザーの言語でメッセージとラベルを表示するには、[Localization](localization.md#validation-messages)ガイドの説明に従って翻訳を追加します。

<!-- When a rule's message mentions another field, it uses that field's label too. For example, if `starts_on` has the label "arrival date", and `ends_on` has the label "departure date", the `after(starts_on)` rule on `ends_on` fails with "The departure date field must be a date after arrival date." -->
ルールのメッセージで別のフィールドに言及する場合、そのフィールドのラベルも使用されます。たとえば、`starts_on`のラベルが「arrival date」で、`ends_on`のラベルが「departure date」の場合、`ends_on`の`after(starts_on)`ルールに違反すると、「The departure date field must be a date after arrival date.」というメッセージが表示されます。

<!-- For a list, put rules that check the whole list (like `distinct`) on the field. Put rules that check one item inside `each(...)`. You may give either kind of rule a custom message, and you may chain `.label(...)` onto `each(...)` to name the items: -->
リストの場合、リスト全体をチェックするルール（`distinct`など）はフィールドに指定します。個々の項目をチェックするルールは`each(...)`内に指定します。どちらの種類のルールにもカスタムメッセージを設定でき、`each(...)`に`.label(...)`をチェーンして項目に名前を付けることもできます。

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
| プレースホルダー | 値 |
| --- | --- |
| `:attribute` | フィールドのラベル。ラベルがない場合は、フィールド名を単語に分けたもの。したがって、`last_name` は「last name」と表示されます |
| `:Attribute`, `:ATTRIBUTE` | 先頭の文字を大文字にしたラベル、またはすべて大文字にしたラベル |
| `:min`, `:max`, `:digits` | ルールの制限値または桁数 |
| `:other`, `:date` | ルールが比較対象とするフィールドのラベル |
| `:value`, `:values` | ルールが比較対象とする値（単一または複数） |
| `:format` | `date_format` の形式 |
| `:index`, `:position` | 0 から始まるリスト項目のインデックス、または 1 から始まる位置 |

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

<!-- The `invalid` message only replaces the message for a value that doesn't fit the field's type. Failures of the rules you declare (`required`, `max_length`, and so on) keep their own messages. -->
`invalid` メッセージは、フィールドの型に適合しない値に対するメッセージのみを置き換えます。宣言したルール（`required`、`max_length` など）に違反した場合は、それぞれ固有のメッセージが維持されます。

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

<!-- A custom rule is any Rust expression, such as `Slug`, `my_package::Slug`, or `Slug::new().max_length(50)`. To add one in code (for example, in a [`rules` function](#adding-rules-from-the-request)), wrap it with `Rule::custom(Slug)`. -->
カスタムルールには、`Slug`、`my_package::Slug`、`Slug::new().max_length(50)` など、任意の Rust 式を使用できます。コード内（たとえば [`rules` function](#adding-rules-from-the-request) 内）で追加するには、`Rule::custom(Slug)` でラップします。

<!-- `Field` gives the rule what it needs to check: -->
`Field` は、チェックに必要な情報をルールに提供します。

<!--
- `value` is the submitted `InputValue`, or `None` when the field is missing. It holds text, numbers, booleans, arrays, objects, and uploaded files alike, so a custom rule may inspect a file with `value.as_file()` or read text with `value.as_str()`.
- `name` is the field's path (`items.7.slug`, for example).
- `get("other")` reads another field of the same struct, or `None` when the request didn't send it. In a list or map of addresses, `get("country")` reads the same address's country. Use "dot" notation to reach into a nested object (`get("shipping.country")`).
- `input` is the whole request's input, for reading a field outside the current object, like a top-level field from inside a list entry.
-->
- `value` は送信された `InputValue` で、フィールドが存在しない場合は `None` です。テキスト、数値、ブール値、配列、オブジェクト、アップロードされたファイルをいずれも保持するため、カスタムルールでは `value.as_file()` でファイルを調べたり、`value.as_str()` でテキストを読み取ったりできます。
- `name` はフィールドのパスです（たとえば `items.7.slug`）。
- `get("other")` は同じ構造体の別のフィールドを読み取り、リクエストでそのフィールドが送信されなかった場合は `None` を返します。住所のリストやマップでは、`get("country")` は同じ住所の国を読み取ります。ネストされたオブジェクト内にアクセスするには、「ドット」記法を使用します（`get("shipping.country")`）。
- `input` はリクエスト全体の入力で、リストの要素内からトップレベルのフィールドを読み取るなど、現在のオブジェクトの外にあるフィールドを読み取るために使用します。

<!-- Both `get` and `input` name fields as the request sends them (for example, `"shippingCountry"` for a struct with `#[serde(rename_all = "camelCase")]`), and return `InputValue` values. For example, this rule reads the country of the address it checks: -->
`get` と `input` はどちらも、リクエストで送信される名前でフィールドを指定し（たとえば、`#[serde(rename_all = "camelCase")]` を持つ構造体では `"shippingCountry"`）、`InputValue` の値を返します。たとえば、次のルールはチェック対象の住所の国を読み取ります。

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

<!--
| Placeholder | Value |
| --- | --- |
| `:attribute` | The field's label, or its name in words, so `postal_code` reads "postal code" |
| `:Attribute`, `:ATTRIBUTE` | The same name with its first letter capitalized, or in capitals |
| `:index`, `:position` | For an item in a list, its index from 0, or its position from 1 |
-->
| プレースホルダー | 値 |
| --- | --- |
| `:attribute` | フィールドのラベル、またはフィールド名を単語で表したもの。たとえば、`postal_code` は「postal code」となります |
| `:Attribute`, `:ATTRIBUTE` | 同じ名前の先頭の文字を大文字にしたもの、またはすべて大文字にしたもの |
| `:index`, `:position` | リスト内の項目の場合、0から始まるインデックス、または1から始まる位置 |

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

<a name="deserializing-field-values"></a>
<!-- #### Deserializing field values -->
#### Deserializing field values

<!-- If your rule compares several values in an object, you may use `deserialize` to read the object as a struct. For example, a price range may arrive as numbers in JSON or as text from a form. Laravel accepts both when decoding the minimum and maximum as integers: -->
ルールでオブジェクト内の複数の値を比較する場合、`deserialize`を使用してオブジェクトを構造体として読み取ることができます。たとえば、価格範囲はJSONの数値として、またはフォームからのテキストとして送られる場合があります。Laravelは最小値と最大値を整数としてデコードする際、どちらも受け付けます。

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
ルールは非同期なので、データベースへのクエリや HTTP リクエストの送信を行い、それらのエラーを `?` で返すことができます。アプリケーションが、ユーザー登録で受け付けないメールドメインを `BlockedDomain` モデルで管理しているとします。`unique(BlockedDomain::domain)` ルールではアドレス全体をカラムと比較するため、このルールでは `@` より後の部分だけを検索します。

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
処理コストの低いルールを先に配置し、`bail`を追加することで、すでに無効な入力がクエリに到達しないようにします。データベースの停止など、`?`で返されるエラーは、フィールドエラーとして表示されるのではなく、バリデーションを停止してエラーハンドラーに渡されます。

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
