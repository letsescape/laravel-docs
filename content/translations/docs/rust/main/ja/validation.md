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
どのフォームやAPIエンドポイントも、信頼できない入力を受け取ります。登録フォームがメールアドレスなしで送信されることもあれば、APIクライアントが商品を`-3`個注文することもあります。Laravelでは、想定する入力をRustの構造体として記述し、そのフィールドにルールを設定して、検証済みの構造体をハンドラーで受け取ることができます。入力が検証に通らない場合、Laravelはエラーとともにフォームに戻すリダイレクトなど、リクエストに合ったレスポンスを返すため、ハンドラーが受け取るのは検証に通った入力だけです。

<!-- Laravel includes rules for text, numbers, dates, formats such as email addresses, files, and database records, and you may write your own. Let's start with a complete example. -->
Laravelには、テキスト、数値、日付、メールアドレスなどの形式、ファイル、データベースレコードに対応するルールが用意されており、独自のルールを書くこともできます。まずは一通り揃った例から始めましょう。

<a name="validation-quickstart"></a>
<!-- ## Validation quickstart -->
## Validation quickstart

<!-- Say your application lets users write blog posts. Your `src/routes/web.rs` file has a route that shows the form and one that stores the post: -->
ユーザーがブログ記事を書けるアプリケーションを例に考えてみましょう。`src/routes/web.rs`ファイルには、フォームを表示するルートと記事を保存するルートがあります。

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
ハンドラーファイルで、フォームの入力を構造体として記述し、`#[laravel::form]`を付けます。これにより、その構造体に`Deserialize`と`Validate`が導出されます。各フィールドのルールを`#[validate(...)]`属性に記述します。続いて、ハンドラーの最後の引数として`Valid<T>`を受け取ります。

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
ハンドラーが実行されるのは、入力がその型に適合し、ルールに通った場合だけです。それ以外の場合、[Validation responses](#validation-responses)で説明しているように、Laravelはエラーとともにユーザーをフォームに戻します。ルールは記述した順序で実行され、すべてのルールは[Available rules](#rules)に記載されています。

<!-- `#[validate(anyone)]` says that anyone who can reach the route may submit the form. Every type you validate from a request says who may submit it, so a handler that validates a type without `anyone`, `authenticated`, or an [`authorize` function](#authorizing-the-request) doesn't compile. The rule examples later on this page leave it out. -->
`#[validate(anyone)]`は、そのルートにアクセスできる人なら誰でもフォームを送信できることを示します。リクエストから検証するすべての型には、誰が送信できるかを指定するため、`anyone`、`authenticated`、[`authorize` function](#authorizing-the-request)のいずれもない型を検証するハンドラーはコンパイルできません。このページの後半にあるルールの例では、この指定を省略しています。

<!-- A `String` field accepts only text, and a number field such as `u32` accepts only numbers that fit it, so you don't need rules for the type. Serde ignores submitted keys that the struct doesn't declare, unless you add `#[serde(deny_unknown_fields)]`. -->
`String`フィールドはテキストのみを受け付け、`u32`などの数値フィールドはその型に収まる数値のみを受け付けるため、型のためのルールは不要です。`#[serde(deny_unknown_fields)]`を追加しない限り、Serdeは送信されたキーのうち、構造体で宣言されていないものを無視します。

<a name="optional-fields"></a>
<!-- ### Optional fields -->
### Optional fields

<!-- Declare a field the user may leave out as an `Option`. The global `TrimStrings` and `ConvertEmptyStringsToNull` [middleware](middleware.md) turn an empty text input into `null` before validation runs, and an `Option` field accepts it. The field's other rules still check a value when there is one: -->
ユーザーが省略できるフィールドは、`Option`として宣言します。グローバルな`TrimStrings`と`ConvertEmptyStringsToNull`の[middleware](middleware.md)は、バリデーションの実行前に空のテキスト入力を`null`に変換し、`Option`フィールドはそれを受け入れます。値がある場合は、フィールドの他のルールによる検証も引き続き行われます:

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
`max_length`や`date`などの通常のルールは、フィールドが存在しない場合、空の場合、または`null`の場合、そのフィールドをスキップします。空の値を検証エラーにするには、`required`を追加します。

<a name="fields-a-request-may-leave-out"></a>
<!-- ### Fields a request may leave out -->
### Fields a request may leave out

<!-- An `Option` field can't tell a field the request left out from one it sent empty. An HTML form sends every field, so that's usually fine. A JSON `PATCH` request, or an Inertia form that sends only what changed, leaves out the fields the user didn't touch. There, a missing field means "keep the current value", and `null` means "clear it". -->
`Option`フィールドでは、リクエストで省略されたフィールドと、空の値として送信されたフィールドを区別できません。HTMLフォームはすべてのフィールドを送信するため、通常は問題ありません。JSONの`PATCH`リクエストや、変更された内容だけを送信するInertiaフォームでは、ユーザーが変更しなかったフィールドは省略されます。この場合、フィールドの省略は「現在の値を保持する」ことを意味し、`null`は「値をクリアする」ことを意味します。

<!-- Declare those fields as `Sometimes<T>`. A field the request leaves out is `Sometimes::Missing`, and validation skips all of its rules, `required` included. A field the request sends is `Sometimes::Present`, and its rules run as usual: -->
これらのフィールドは`Sometimes<T>`として宣言します。リクエストで省略されたフィールドは`Sometimes::Missing`となり、バリデーションでは`required`を含むすべてのルールがスキップされます。リクエストで送信されたフィールドは`Sometimes::Present`となり、ルールが通常どおり実行されます:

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
| リクエスト | `name` | `bio` |
| --- | --- | --- |
| 両方のフィールドを省略する | `Missing` | `Missing` |
| `name` を `"Taylor"` として送信する | `Present("Taylor")` | `Missing` |
| `bio` を `null` または空欄として送信する | `Missing` | `Present(None)` |
| `name` を `null` または空欄で送信する | 失敗: 「name フィールドは必須です。」 | `Missing` |

<!-- So `required` on a `Sometimes` field means "not empty, if sent". A `Sometimes<String>` field that the request sends must hold text, even without `required`. To let a sent field be empty, declare it `Sometimes<Option<String>>`, as `bio` does. -->
つまり、`Sometimes` フィールドの `required` は「送信された場合は空でないこと」を意味します。リクエストで送信される `Sometimes<String>` フィールドには、`required` がなくてもテキストが含まれている必要があります。送信されたフィールドが空であることを許可するには、`bio` と同様に `Sometimes<Option<String>>` として宣言します。

<!-- In the handler, match on the field or use its helpers. `present()` returns the sent value as an `Option`, `is_missing()` says whether the request left the field out, and `is_null()` says whether a `Sometimes<Option<T>>` field was sent empty. To save the input to a model, add `fills = User` to `#[laravel::form]`, which skips every `Missing` field. [Updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) shows the handler. -->
ハンドラーでは、フィールドに対してパターンマッチを行うか、そのヘルパーを使用します。`present()` は送信された値を `Option` として返し、`is_missing()` はリクエストでフィールドが省略されたかどうかを示し、`is_null()` は `Sometimes<Option<T>>` フィールドが空で送信されたかどうかを示します。入力をモデルに保存するには、`#[laravel::form]` に `fills = User` を追加します。これにより、すべての `Missing` フィールドがスキップされます。[Updating only the fields a request sends](models.md#updating-only-the-fields-a-request-sends) にハンドラーが示されています。

<a name="bail"></a>
<!-- ### Stopping on a field's first failure -->
### Stopping on a field's first failure

<!-- Sometimes you want to stop checking a field after its first failure. Add `bail` to its rules. Here, if `title` is too long, the `unique` rule doesn't query the database: -->
フィールドで最初の検証失敗が発生した時点で、そのフィールドのチェックを停止したい場合があります。そのルールに `bail` を追加します。ここでは、`title` が長すぎる場合、`unique` ルールはデータベースにクエリを実行しません。

```rust
#[validate(bail, required, max_length = 255, unique(Post::title))]
title: String,
```

<!-- `bail` stops only its own field. Other fields keep validating, so the user still sees every field that needs fixing. When a [presence rule](#presence-and-acceptance) such as `required` fails, Laravel skips the rest of that field's rules even without `bail`. `prohibited` is the exception. -->
`bail` は、それが指定されたフィールドの検証だけを停止します。他のフィールドの検証は続行されるため、ユーザーは修正が必要なすべてのフィールドを引き続き確認できます。`required` などの [presence rule](#presence-and-acceptance) が失敗すると、Laravel は `bail` がなくても、そのフィールドの残りのルールをスキップします。`prohibited` は例外です。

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
- `web` グループ内のルートにあるブラウザフォームは、前のページにリダイレクトされます。エラーと送信された入力はセッションに格納されるため、フォームで[show them](#errors-and-old-input)ことができます。
- [Inertia](inertia.md#validation-errors) フォームも同じようにリダイレクトされ、ページは `errors` プロパティでエラーを受け取ります。
- JSON を期待するリクエスト、または `api` グループ内のルートには、エラーを JSON として含む `422 Unprocessable Content` が返されます。
- セッションのないルートへのブラウザリクエストでは、リダイレクトを通じてエラーを引き継げないため、`422` エラーページが返されます。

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

<!-- After a failed form redirects back, the next request has the errors and the user's input in the session. Templates read a field's first error with `error`, and its submitted value with `old`, which takes a default: -->
検証に失敗したフォームが元のページにリダイレクトされた後、次のリクエストではセッションにエラーとユーザーの入力が格納されています。テンプレートでは、`error` でフィールドの最初のエラーを読み取り、デフォルト値を受け取る `old` で送信された値を読み取ります。

```html
<!-- resources/views/posts/create.html -->

<label for="title">Title</label>
<input id="title" name="title" value="{{ old('title', '') }}">

{% if error('title') %}
    <p class="error">{{ error('title') }}</p>
{% endif %}
```

<!-- Views also receive every error as `errors`, so `errors.title` holds the title's messages. To list every message above the form, loop over the map: -->
ビューはすべてのエラーを `errors` としても受け取るため、`errors.title` には title のメッセージが格納されます。フォームの上にすべてのメッセージを一覧表示するには、マップをループ処理します。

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
[Forms and CSRF](templates.md#forms-and-csrf) に完全なフォームの例があります。Inertia ページは、各フィールドの最初のメッセージを `errors` プロパティで受け取り、Inertia のフォームヘルパーはそこからメッセージを読み取ります。

<!-- In a handler, [`request.old::<String>("title")`](requests.md#old-input) returns the submitted value as the type you name. It accepts dotted paths, such as `author.name`, and returns `None` when the field wasn't submitted or isn't that type. -->
ハンドラーでは、[`request.old::<String>("title")`](requests.md#old-input) は送信された値を指定した型で返します。`author.name` のようなドット区切りのパスを受け付け、フィールドが送信されなかった場合や、その型ではない場合は `None` を返します。

<!-- Old input never includes passwords or uploaded files, so the user enters those again. Laravel leaves out every [`Password`](hashing.md#password-length) field of the validated type, and any field named `password`, `password_confirmation`, or `current_password`. To keep other fields out of the session, list them with [`dont_flash`](errors.md#keeping-input-out-of-old-input). -->
以前の入力にはパスワードやアップロードされたファイルは一切含まれないため、ユーザーはそれらを再度入力します。Laravel は、検証対象の型のすべての [`Password`](hashing.md#password-length) フィールドと、`password`、`password_confirmation`、`current_password` という名前のフィールドを除外します。他のフィールドもセッションに保存しないようにするには、[`dont_flash`](errors.md#keeping-input-out-of-old-input) でそれらを指定します。

<a name="pages-with-several-forms"></a>
<!-- ### Pages with several forms -->
### Pages with several forms

<!-- When a page has two forms with the same field, such as a login form and a registration form that both have an `email` field, name each form on its input type to keep its errors apart: -->
ログインフォームと登録フォームの両方に `email` フィールドがある場合など、ページ上の 2 つのフォームに同じフィールドがある場合は、エラーを分けて扱うために、それぞれの入力型でフォームに名前を付けます。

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
テンプレートでは、名前付きフォームの名前を `error` に渡してそのメッセージを読み取ります。`errors` にはデフォルトのフォームのエラーだけが格納されます。

```html
{% if error("email", form="login") %}
    <p class="error">{{ error("email", form="login") }}</p>
{% endif %}
```

<!-- Every named form's errors are also in `form_errors`, as in `{% for message in form_errors.login.email %}`. Inertia pages receive a named form's errors under its name, as in `errors.login.email`. JSON responses don't name the form. -->
各名前付きフォームのエラーは、`{% for message in form_errors.login.email %}` のように、`form_errors` にも格納されます。Inertia ページは、`errors.login.email` のように、名前付きフォームのエラーをその名前の下で受け取ります。JSON レスポンスにはフォーム名は付きません。

<!-- When several forms on a page submit the same input type, such as a reply form under each comment, name each form with a hidden `_form` field instead, as in `<input type="hidden" name="_form" value="reply-7">`. When validation redirects back, the submitted name wins over the type's. -->
各コメントの下にある返信フォームのように、ページ上の複数のフォームが同じ入力型を送信する場合は、代わりに `<input type="hidden" name="_form" value="reply-7">` のような非表示の `_form` フィールドで各フォームに名前を付けます。バリデーションによって元のページにリダイレクトされる際は、送信された名前が型に設定された名前より優先されます。

<a name="request-hooks"></a>
<!-- ## Authorization and rules from the request -->
## Authorization and rules from the request

<!-- Most forms need more than rules. An update form should check that the user may change the record, and a rule may depend on who's asking. Implement `ValidatesRequest` on the input type to put that logic next to the rules, rather than in every handler that takes the type. -->
ほとんどのフォームには、ルール以外にも必要なものがあります。更新フォームでは、ユーザーがレコードを変更できるかどうかを確認する必要があり、ルールがリクエストしたユーザーに依存する場合もあります。入力型に `ValidatesRequest` を実装すれば、その型を受け取るすべてのハンドラーにこのロジックを書く代わりに、ルールのそばに配置できます。

<!-- `ValidatesRequest` has two functions. `authorize` decides who may submit the type, and `rules` adds rules that depend on the request. `Valid<T>` runs both before your handler. Say each `User` has an `is_admin` flag and an `is_premium` plan. Only admins may rename their team, and premium teams get longer names: -->
`ValidatesRequest` には2つの関数があります。`authorize` は誰がその型を送信できるかを決め、`rules` はリクエストに依存するルールを追加します。`Valid<T>` はハンドラーの前に両方を実行します。各 `User` に `is_admin` フラグと `is_premium` プランがあるとします。チーム名を変更できるのは管理者だけで、プレミアムチームにはより長い名前を付けられます:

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
`authorize` は必須で、`rules` は任意です。`rules` がない場合、Laravel は宣言されたルールでバリデーションを行います。ネストされた型やリストの項目には、それぞれに宣言されたルールが使われるため、`ValidatesRequest` が必要なのはハンドラーがバリデーションを行う型だけです。

<a name="authorizing-the-request"></a>
<!-- ### Authorizing the request -->
### Authorizing the request

<!-- `authorize` runs before validation. If it returns `false`, the request fails with a `403` and the message "This action is unauthorized.", and Laravel doesn't validate the input. `authorize` may load the user, read the route, or resolve services, and `?` works inside it. -->
`authorize` はバリデーションの前に実行されます。`false` を返すと、リクエストは `403` と「This action is unauthorized.」というメッセージで失敗し、Laravel は入力のバリデーションを行いません。`authorize` では、ユーザーの読み込み、ルートの読み取り、サービスの解決ができ、その内部では `?` も使えます。

<!-- To tell the user why you rejected the request, abort with your own message instead of returning `false`: -->
リクエストを拒否した理由をユーザーに伝えるには、`false` を返す代わりに、独自のメッセージを指定して処理を中止します:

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
最も一般的な2つのケースでは、`authorize` の記述を省略できます:

<!--
- `#[validate(anyone)]` lets anyone submit the form, such as a contact form or a login form.
- `#[validate(authenticated)]` lets any logged-in user submit it, such as a change-password form. A guest gets the same response as from the [`Authenticate`](authentication.md#protecting-routes) middleware: a redirect to the login page, or a `401` for a request that expects JSON.
-->
- `#[validate(anyone)]` は、お問い合わせフォームやログインフォームなどで、誰でもフォームを送信できるようにします。
- `#[validate(authenticated)]` は、パスワード変更フォームなどで、ログイン済みのユーザーなら誰でもフォームを送信できるようにします。ゲストには、[`Authenticate`](authentication.md#protecting-routes) ミドルウェアと同じレスポンスが返されます。ログインページへのリダイレクト、または JSON を期待するリクエストの場合は `401` です。

```rust
#[laravel::form]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, max_length = 255)]
    name: String,
}
```

<!-- A type that also needs a `rules` function implements `ValidatesRequest` itself, with an `authorize` that returns `Ok(true)` or checks the user. -->
`rules` 関数も必要な型は、`ValidatesRequest` を自ら実装し、`Ok(true)` を返すかユーザーを確認する `authorize` を定義します。

<a name="authorizing-with-a-policy"></a>
<!-- #### Authorizing with a policy -->
#### Authorizing with a policy

<!-- When a [policy](authorization.md) decides who may submit a form, name the policy method instead of writing `authorize`. For each record the method takes, pass `route("...")` with the route parameter that names the record: -->
[policy](authorization.md)でフォームを送信できるユーザーを決定する場合は、`authorize`を書く代わりにポリシーメソッドを指定します。メソッドが受け取る各レコードについて、そのレコードを指定するルートパラメータとともに`route("...")`を渡します:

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
`PUT /posts/{post}`のようなルートでは、Laravelは投稿を検索し、現在のユーザーに対して`PostPolicy::update`をチェックします。拒否された場合は、メッセージ付きの`403`など、ポリシーのレスポンスが返されます。ハンドラは、追加のクエリを実行せずに、同じ投稿を`post: Post`として受け取ることができます。レコードを受け取らないメソッドでは、`authorize(PostPolicy::create)`のように引数を省略します。詳細は[Authorizing a form](authorization.md#authorizing-a-form)を参照してください。

<!-- A type with `#[validate(authorize(..))]` can't have a `rules` function. When it needs one, implement `ValidatesRequest` yourself and call `request.authorize(..)` in `authorize`. -->
`#[validate(authorize(..))]`を持つ型には、`rules`関数を定義できません。必要な場合は、`ValidatesRequest`を自分で実装し、`authorize`内で`request.authorize(..)`を呼び出してください。

<a name="adding-rules-from-the-request"></a>
<!-- ### Adding rules from the request -->
### Adding rules from the request

<!-- `rules` receives the request and the type's declared rules, and returns the rules to validate with. `field` adds to a field's declared rules, so in `UpdateTeam`, `required` and `max_length = 255` run before the plan's limit. Build on the `rules` argument rather than on `Rules::new()`, which would drop the declared rules. -->
`rules`はリクエストと型で宣言されたルールを受け取り、バリデーションに使用するルールを返します。`field`はフィールドで宣言されたルールに追加するため、`UpdateTeam`では、プランの制限より先に`required`と`max_length = 255`が実行されます。宣言されたルールが失われる`Rules::new()`ではなく、`rules`引数を基にルールを組み立ててください。

<!-- To read a route parameter in `rules`, use [`route_as`](requests.md#request-path-host-and-method). A parameter that doesn't parse, such as `/teams/omega` for an `i64`, returns a `404`: -->
`rules`内でルートパラメータを読み取るには、[`route_as`](requests.md#request-path-host-and-method)を使用します。`i64`に対する`/teams/omega`のように、パースできないパラメータの場合は`404`が返されます:

```rust
async fn rules(request: &Request, rules: Rules) -> laravel::Result<Rules> {
    let team: i64 = request.route_as("team")?;

    Ok(rules.field("name", [Rule::unique(Team::name).ignore(team)]))
}
```

<!-- For this common case, the attribute `unique(Team::name, ignore = route("team"))` is shorter, as [Ignoring a row](#ignoring-a-row) shows. -->
この一般的なケースでは、[Ignoring a row](#ignoring-a-row)で示すように、属性`unique(Team::name, ignore = route("team"))`を使うと短く書けます。

<a name="reading-the-request-with-the-input"></a>
<!-- ### Reading the request with the input -->
### Reading the request with the input

<!-- `Valid<T>` and `Request` both read the request body, so a handler can't take both. When a handler needs the request too, take `ValidRequest<T>` as the last argument instead. It validates `T` the same way. You may read the input's fields through it, and `request()` returns the request: -->
`Valid<T>`と`Request`はどちらもリクエストボディを読み取るため、ハンドラは両方を受け取ることができません。ハンドラでリクエストも必要な場合は、代わりに最後の引数として`ValidRequest<T>`を受け取ります。これも同じ方法で`T`を検証します。これを通じて入力のフィールドを読み取ることができ、`request()`はリクエストを返します:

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
[Rate limiting](rate-limiting.md#counting-only-some-attempts)はこれを使用して、メールアドレスとIPアドレスごとにログイン失敗回数を制限します。

<!-- To take ownership of the input's fields, split it with `into_parts()`, which returns the input and the request: -->
入力のフィールドの所有権を取得するには、`into_parts()` で分割します。入力とリクエストが返されます。

```rust
let (form, request) = login.into_parts();
```

<a name="validating-in-a-handler"></a>
<!-- ## Validating in a handler -->
## Validating in a handler

<!-- `Valid<T>` covers most handlers. To decide what happens when validation fails, take the `Request` and call `request.validate::<T>()` instead. With `?`, you get the same responses as `Valid<T>`: -->
ほとんどのハンドラーは `Valid<T>` で対応できます。バリデーションが失敗したときの動作を決めるには、代わりに `Request` を受け取り、`request.validate::<T>()` を呼び出します。`?` を使うと、`Valid<T>` と同じレスポンスが得られます。

```rust
use laravel::prelude::*;

pub async fn store(request: Request) -> laravel::Result<Redirect> {
    let form: StorePost = request.validate().await?;

    // Store the post...

    Ok(Redirect::back())
}
```

<!-- To render your own response, match on the `ValidationError`. This handler returns the form's template fragment with the errors and a `422`, for a page that swaps the form in place: -->
独自のレスポンスをレンダリングするには、`ValidationError` に対してパターンマッチを行います。このハンドラーは、ページ内のフォームをその場で差し替えるために、フォームのテンプレートフラグメントをエラーおよび `422` とともに返します。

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
`ValidationError::Invalid` はフィールドのエラーを保持します。`ValidationError::Failed` は、[`unique` rule](#database-records) でのデータベース障害など、バリデーションを中断させたエラーを保持します。例外ハンドラーがそのエラーを報告できるように、`?` で返してください。

<a name="adding-rules-in-the-handler"></a>
<!-- ### Adding rules in the handler -->
### Adding rules in the handler

<!-- Sometimes a rule needs a value that only the handler has, such as the ID of a record the handler loaded. `request.validate_with` runs the type's rules plus the rules you add in its closure. `Valid<T>` validates before your handler runs, so it can't use the handler's values: -->
ハンドラーが読み込んだレコードの ID など、ハンドラーだけが持つ値をルールで必要とする場合があります。`request.validate_with` は、型のルールに加えて、そのクロージャー内で追加したルールを実行します。`Valid<T>` はハンドラーの実行前にバリデーションを行うため、ハンドラーの値は使用できません。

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
クロージャーは型のルールを受け取り、それを返します。`field` はフィールドのルールに追加するため、`required` と `max_length` が先に実行されます。`validate_with` は `authorize` を実行し、`validate` と同じように失敗に応じたレスポンスを返します。

<!-- `Rule::unique` returns a builder, so its rule has a different type from the others. To list it with other rules, use a tuple instead of an array: -->
`Rule::unique` はビルダーを返すため、そのルールの型は他のルールとは異なります。他のルールと一緒に列挙するには、配列の代わりにタプルを使います。

```rust
rules.field("name", (Rule::max_length(100), Rule::unique(Team::name).ignore(team)))
```

<a name="adding-errors-after-validation"></a>
<!-- ### Adding errors after validation -->
### Adding errors after validation

<!-- Some checks need more than the rules can express, such as comparing a date with today. To reject the input from your handler, return errors with `invalid!`. The user gets the same response as a failed validation: a redirect back with the errors and old input, or a `422` for a JSON client: -->
日付を今日と比較するなど、ルールでは表現しきれないチェックもあります。ハンドラー内で入力を拒否するには、`invalid!` でエラーを返します。ユーザーには、バリデーションが失敗した場合と同じレスポンスが返されます。エラーと以前の入力を伴う元のページへのリダイレクト、または JSON クライアントの場合は `422` です。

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
`invalid!` は、`return Err(..)` と同様にハンドラーからリターンします。ネストされたフィールドのパスは引用符で囲み、1 つのフィールドに複数のメッセージを指定するにはリストを使います:

```rust
invalid!(
    password => ["The password is too common.", "The password appeared in a data breach."],
    "items.0.quantity" => "Only 3 are left in stock.",
);
```

<!-- To collect errors before you decide, build an `InvalidInput` with `add` and return it when it isn't empty. To send the user somewhere other than back, flash the errors and input yourself, in a handler that takes the `Request`: -->
判断する前にエラーを集めるには、`add` を使って `InvalidInput` を構築し、空でなければ返します。ユーザーを元のページ以外に移動させるには、`Request` を受け取るハンドラーで、エラーと入力を自分でフラッシュデータとして保存します:

```rust
use laravel::validation::InvalidInput;

let mut errors = InvalidInput::new();
errors.add("coupon", "This coupon has expired.");

return Ok(Redirect::to("/cart").with_errors(errors).with_input(request.all()));
```

<!-- For a page with [several forms](#pages-with-several-forms), name the form with `errors.for_form("login")`. -->
[several forms](#pages-with-several-forms) があるページでは、`errors.for_form("login")` でフォームに名前を付けます。

<a name="lenient-input"></a>
<!-- ## Filters that ignore bad values -->
## Filters that ignore bad values

<!-- A list page often reads its filters from the query string, as in `/issues?priority=high&assignee=7`. Users bookmark and share those URLs, so a filter may arrive with a value that's no longer valid. Redirecting back doesn't help a user who opened a bookmark, because there's no previous page with a form to show the error on. It's better to drop the bad filter and show the list. -->
一覧ページでは、`/issues?priority=high&assignee=7` のように、クエリ文字列からフィルターを読み取ることがよくあります。ユーザーはこれらの URL をブックマークしたり共有したりするため、フィルターに無効になった値が渡されることがあります。ブックマークを開いたユーザーにとって、元のページにリダイレクトしても役に立ちません。エラーを表示するフォームがある前のページが存在しないためです。無効なフィルターを除外して一覧を表示するほうが適切です。

<!-- To do that, add `lenient` to the struct's `#[validate(..)]` attribute. A lenient input leaves out each field that fails its rules or doesn't decode, such as an unknown enum value or `assignee=abc` for an `i64`, and the handler receives the rest: -->
そのためには、構造体の `#[validate(..)]` 属性に `lenient` を追加します。寛容な入力では、未知の列挙値や `i64` に対する `assignee=abc` など、ルールを満たさないフィールドやデコードできないフィールドがそれぞれ除外され、ハンドラーは残りを受け取ります:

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
`/issues?priority=bogus&assignee=7` は、`priority` が `None`、`assignee` が `Some(7)` としてハンドラーに渡されます。寛容な入力のすべてのフィールドは、省略されたときにも値を持つように、`Option` または `Sometimes` であるか、`#[serde(default)]` を持つ必要があります。検証に失敗した `Sometimes` フィールドは `Missing` になります。認可は引き続き実行されるため、`authenticated` と `authorize(..)` は通常どおりリクエストを拒否します。

<a name="rules"></a>
<!-- ## Available rules -->
## Available rules

<!-- Each rule has a `#[validate(...)]` attribute and a `Rule` constructor with the same name, so `max_length = 100` is `Rule::max_length(100)`. An attribute's list of values is an array in the constructor, as in `one_of("draft", "published")` and `Rule::one_of(["draft", "published"])`. The tables below list the attributes, and `Rule`'s Rustdoc lists the few constructors whose names or arguments differ. -->
各ルールには `#[validate(...)]` 属性と同名の `Rule` コンストラクターがあるため、`max_length = 100` は `Rule::max_length(100)` に相当します。属性の値のリストは、`one_of("draft", "published")` と `Rule::one_of(["draft", "published"])` のように、コンストラクターでは配列になります。以下の表には属性を示しています。名前や引数が異なる少数のコンストラクターについては、`Rule` の Rustdoc に記載されています。

<!-- Unless a rule says otherwise, it skips a field that's missing, blank, or `null`. -->
ルールに特に記載がない限り、存在しないフィールド、空白のフィールド、または `null` のフィールドはスキップされます。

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `string` | テキストである。`String` フィールドには、このルールがすでに適用されている |
| `min_length = 3` | 3 文字以上のテキスト |
| `max_length = 255` | 255 文字以下のテキスト |
| `one_of("draft", "published")` | 選択肢のいずれかである |
| `not_one_of("admin", "root")` | どの選択肢にも一致しない |
| `confirmed` | `<name>_confirmation` フィールドと同じである（例: `password_confirmation`） |
| `same("email")` | 別のフィールドと同じ |
| `different("username")` | 別のフィールドと異なる |
| `alpha` | 文字のみ |
| `alpha_num` | 文字と数字 |
| `alpha_dash` | 文字、数字、ダッシュ、アンダースコア |
| `ascii` | ASCII文字のみ |
| `lowercase` | すでに小文字である |
| `uppercase` | すでに大文字になっている |
| `starts_with("+1", "+44")` | いずれかの接頭辞で始まる |
| `ends_with(".jpg", ".png")` | いずれかの接尾辞で終わる |
| `doesnt_start_with("_")` | どのプレフィックスでも始まらない |
| `doesnt_end_with(".exe")` | いずれの接尾辞でも終わらない |
| `digits = 4` | ちょうど4桁の数字 |
| `digits_between(4, 6)` | 桁数が4から6の間 |
| `min_digits = 4` | 4 桁以上 |
| `max_digits = 6` | 6 桁以下 |

<!-- Lengths count characters, not bytes, and limits are inclusive. `alpha`, `alpha_num`, and `alpha_dash` accept letters from any language, so add `ascii` when a username should use only ASCII. To check each item of a list against choices, use `each(one_of(...))`, as [Validating lists](#validating-lists) shows. -->
長さはバイト数ではなく文字数で数え、上限と下限はその値を含みます。`alpha`、`alpha_num`、`alpha_dash`はどの言語の文字も受け入れるため、ユーザー名に ASCII のみを使用する必要がある場合は `ascii` を追加してください。リストの各項目が選択肢に含まれるかを確認するには、[Validating lists](#validating-lists)で示すように `each(one_of(...))` を使用してください。

<!-- Declare `confirmed` on the original field. You don't need to declare the confirmation field on your struct, unless the handler reads it. -->
元のフィールドに `confirmed` を宣言してください。ハンドラーが確認用フィールドを読み取らない限り、構造体にそのフィールドを宣言する必要はありません。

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `min_value = 1` | 1 以上 |
| `max_value = 100` | 100 以下 |
| `between(0.0, 5.0)` | 0 以上 5 以下 |
| `gt("minimum")` | 別のフィールドより大きい |
| `gte("minimum")` | 別のフィールドの値以上である |
| `lt("price")` | 別のフィールドの値より小さい |
| `lte("price")` | 別のフィールドの値以下 |
| `decimal(2)` | 小数点以下の桁数がちょうど 2 桁の数値 |
| `decimal(2, 4)` | 小数点以下の桁数が2から4までの数値 |
| `multiple_of = 12` | 12 の倍数である |

<!-- These rules compare numbers, not text lengths, and they accept numeric text such as `"12.50"`: -->
これらのルールはテキストの長さではなく数値を比較し、`"12.50"` のような数値を表すテキストも受け付けます:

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
`gt`、`gte`、`lt`、`lte` は常に別のフィールドを指定し、数値リテラルを指定することはありません。固定の制限値には `min_value`、`max_value`、または `between` を使用してください。比較先のフィールドが存在しない場合、比較は失敗するため、クライアントがそのフィールドを送信する必要がある場合は、そのフィールドに `required` を追加してください:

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
`decimal` はユーザーが記述した小数点以下の桁数を数えます。`decimal(2)` の場合、`"12.50"` は検証に合格しますが、`"12"`、`"12.5"`、`"12.500"` は失敗します。価格を負の値にできない場合は、`min_value = 0` を追加してください:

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
金額やその他の正確な数量には、`f64` ではなく `laravel::numeric::Decimal` を使用してください。`Valid<T>` はフォームのテキストと JSON の数値を丸めずに `Decimal` にデコードし、[databases](database.md#dates-timestamps-and-decimals) はその値を正確に保存します。`f64` フィールドは近似値を受け取ります。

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `date` | `2024-02-29` などの実在する暦日 |
| `datetime` | `2024-02-29T09:30:00Z` のような UTC オフセットを含むタイムスタンプ |
| `date_format("%d/%m/%Y")` | いずれかの形式のテキスト |
| `timezone` | `America/Chicago` などのタイムゾーン名 |
| `after("starts_on")` | 別のフィールドの日付または時刻より後である |
| `after_or_equal("starts_on")` | 別のフィールドの日付または時刻と同じか、それより後である |
| `before("ends_on")` | 別のフィールドの日付または時刻より前である |
| `before_or_equal("ends_on")` | 別のフィールドの日付または時刻以前である |
| `date_equals("starts_on")` | 別のフィールドの日付または時刻と同じ |

<!-- An HTML `<input type="date">` submits a date such as `2024-02-29`, which `date` checks. Declare the field as a [`laravel::time::civil::Date`](time.md) to receive a typed date: -->
HTML の `<input type="date">` は `2024-02-29` のような日付を送信し、`date` がそれを検証します。型付きの日付を受け取るには、フィールドを [`laravel::time::civil::Date`](time.md) として宣言します:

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
比較ルールでは常に別のフィールドを指定し、`"tomorrow"` のような日付リテラルは指定しません。日付を今日と比較して検証するには、ハンドラー内で比較し、[`invalid!`](#adding-errors-after-validation) でエラーを返します。

<!-- `timezone` accepts a name from the IANA time zone database, such as `America/Chicago` or `UTC`. To get the time zone itself, declare the field as a `String` and pass it to `laravel::time::tz::TimeZone::get(&form.timezone)`. -->
`timezone` は、`America/Chicago` や `UTC` のような IANA タイムゾーンデータベースの名前を受け付けます。タイムゾーン自体を取得するには、フィールドを `String` として宣言し、`laravel::time::tz::TimeZone::get(&form.timezone)` に渡します。

<a name="date-times"></a>
<!-- #### Date-times -->
#### Date-times

<!-- `datetime` requires an RFC 3339 timestamp with seconds and a UTC offset, such as `2024-02-29T09:30:00Z` or `2024-02-29T09:30:00-05:00`. Declare the field as a [`laravel::time::Timestamp`](time.md) to receive the instant. Comparison rules compare timestamps as instants, whatever their offsets: -->
`datetime` には、`2024-02-29T09:30:00Z` や `2024-02-29T09:30:00-05:00` のように、秒と UTC オフセットを含む RFC 3339 のタイムスタンプが必要です。時点を受け取るには、フィールドを [`laravel::time::Timestamp`](time.md) として宣言します。比較ルールは、オフセットにかかわらず、タイムスタンプを時点として比較します:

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
> HTML の `<input type="datetime-local">` はオフセットを含まない時刻を送信するため、`datetime` に合格できません。`date_format("%Y-%m-%dT%H:%M")` で検証し、ハンドラーでタイムゾーンを選択してください。

<a name="date-formats"></a>
<!-- #### Date formats -->
#### Date formats

<!-- `date_format` checks text against one or more [strftime formats](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html), such as `%d/%m/%Y`. The text must be a real date in exactly that format, so `%d/%m/%Y` rejects both `29/02/2023` and `1/02/2024`. -->
`date_format` は、`%d/%m/%Y` のような 1 つ以上の [strftime formats](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) に照らしてテキストを検証します。テキストは、その形式に厳密に一致する実在の日付でなければならないため、`%d/%m/%Y` は `29/02/2023` と `1/02/2024` の両方を拒否します。

<!-- `date_format` doesn't change how the field decodes, so declare it as a `String` and parse it after validation: -->
`date_format` はフィールドのデコード方法を変更しないため、フィールドを `String` として宣言し、検証後にパースします:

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
`date_format` は `date` や `datetime` の代わりに使用し、併用しないでください。日付の比較ルールは `date` または `datetime` の値を想定しているため、他の形式では機能しません。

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
| 属性 | 値が次の条件を満たす場合に検証に合格 |
| --- | --- |
| `email` | メールアドレスである |
| `url` | `http` または `https` の URL |
| `url("https", "wss")` | 指定されたスキームのいずれかを持つURL |
| `uuid` | ハイフン付き形式の UUID |
| `uuid = 7` | バージョン 7 の UUID |
| `ulid` | ULIDである |
| `ip` | IPv4 または IPv6 アドレス |
| `ipv4` | IPv4アドレス |
| `ipv6` | IPv6 アドレスである |
| `mac_address` | MACアドレス |
| `hex_color` | `#1e90ff` などの色 |
| `json` | JSON テキスト |
| `base64` | パディング付きのBase64テキスト |
| `regex = r"\A[A-Z]{3}\z"` | パターンに一致するテキスト |
| `not_regex = r"(?i)admin"` | パターンに一致しないテキスト |

<!-- These rules check text and never change it. `email` and `url` check the format only, without a DNS lookup or a request. Use an [asynchronous rule](#async-rules) when you need one: -->
これらのルールはテキストを検証するだけで、変更することはありません。`email` と `url` は形式のみを検証し、DNS ルックアップやリクエストは行いません。必要な場合は [asynchronous rule](#async-rules) を使用してください:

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
検証済みの値を型付きフィールドにデコードできます。IP アドレスは `std::net::IpAddr`、`Ipv4Addr`、または `Ipv6Addr` にデコードされます。UUID と ULID の場合は、`laravel::str::Uuid` または `laravel::str::Ulid` のフィールドを宣言してください。

<a name="regular-expressions"></a>
<!-- #### Regular expressions -->
#### Regular expressions

<!-- Patterns use [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax), without `/` delimiters. A pattern matches anywhere in the text, so anchor it with `\A` and `\z` to match the whole value: -->
パターンには [Rust regex syntax](https://docs.rs/regex/latest/regex/#syntax) を使用し、`/` の区切り文字は付けません。パターンはテキスト内のどの位置でも一致するため、値全体に一致させるには `\A` と `\z` で位置を固定してください:

```rust
#[laravel::form]
pub struct StoreProduct {
    #[validate(required, regex = r"\A[A-Z]{3}-[0-9]{4}\z")]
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
| 属性 | フィールドが次の条件を満たす場合に検証に合格 |
| --- | --- |
| `required` | 存在し、空でない。`0` と `false` は検証に合格する |
| `filled` | 存在する場合は空でない |
| `present` | 空であっても存在する |
| `missing` | 存在しない。`null` であっても検証に失敗する |
| `prohibited` | 存在しないか空である |
| `accepted` | `"yes"`、`"on"`、`"1"`、`1`、`true`、または`"true"` |
| `declined` | `"no"`、`"off"`、`"0"`、`0`、`false`、または`"false"` |

<!-- An empty value is `null`, blank text, or an empty list. Unlike other rules, these rules check fields that are missing or empty. When one fails, Laravel skips the field's later rules. `prohibited` is the exception, so a prohibited field that's also malformed shows both errors. Rules that apply only when another field has a value, such as `required_if`, are in [Conditional rules](#conditional-rules). -->
空の値とは、`null`、空白のテキスト、または空のリストです。他のルールとは異なり、これらのルールは存在しないフィールドや空のフィールドをチェックします。いずれかのルールで検証に失敗すると、Laravel はそのフィールドの後続のルールをスキップします。`prohibited` は例外で、禁止されたフィールドの形式も不正な場合は、両方のエラーが表示されます。`required_if` のように、別のフィールドに値がある場合にのみ適用されるルールについては、[Conditional rules](#conditional-rules) を参照してください。

<!-- Use `accepted` for a checkbox that the user must tick, such as accepting your terms of service. A browser doesn't submit an unchecked checkbox at all, so give an optional checkbox's `bool` field `#[serde(default)]`. Without it, an unchecked box fails with "The newsletter field is required.": -->
利用規約への同意など、ユーザーが必ずチェックする必要のあるチェックボックスには `accepted` を使用します。ブラウザはチェックされていないチェックボックスをまったく送信しないため、任意のチェックボックスの `bool` フィールドには `#[serde(default)]` を付けてください。これがないと、チェックされていない場合に「The newsletter field is required.」というエラーで検証に失敗します。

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
`unique` は、すでに使用されているメールアドレスなど、送信された値を持つ行がテーブルに存在しないことをチェックします。`exists` は、ユーザーが選択したカテゴリなど、その値を持つ行が存在することをチェックします。モデルのカラムを渡してください。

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
これらのルールは、モデルの [database connection](database.md) でモデルのテーブルにクエリを実行するため、`database-postgres` などのデータベースドライバーのフィーチャーが必要です。フィールドの型はカラムの型と一致する必要があるため、`exists(Category::id)` を指定した `String` フィールドはコンパイルできません。

<!-- For a table without a model, pass the table's name and then the column's name, as in `exists("categories", "id")`. Without a column name, the rule uses the field's Rust name, so `unique("posts")` on `slug` checks `posts.slug`. A table name always queries the default connection. -->
モデルのないテーブルの場合は、`exists("categories", "id")` のように、テーブル名、カラム名の順に渡します。カラム名を省略すると、ルールはフィールドの Rust での名前を使用するため、`slug` に指定した `unique("posts")` は `posts.slug` をチェックします。テーブル名を指定した場合は、常にデフォルトの接続でクエリを実行します。

<!-- Each rule checks one value. To check each ID in a list, use `each(exists(..))`. That runs one query per item, so limit the list with `max_items` and add `bail`, which stops a list that's too long before any queries run. -->
各ルールは 1 つの値をチェックします。リスト内の各 ID をチェックするには、`each(exists(..))` を使用します。これは項目ごとに 1 回クエリを実行するため、`max_items` でリストの長さを制限し、`bail` を追加してください。これにより、リストが長すぎる場合は、クエリが実行される前に処理が停止します。

<!-- The comparison follows the column's collation. A MySQL column with a case-insensitive collation finds `Taylor@example.com` when the row has `taylor@example.com`, while PostgreSQL compares text exactly. -->
比較はカラムの照合順序に従います。大文字と小文字を区別しない照合順序を持つ MySQL のカラムでは、行に `taylor@example.com` が格納されている場合に `Taylor@example.com` が見つかりますが、PostgreSQL はテキストを厳密に比較します。

<a name="ignoring-a-row"></a>
<!-- #### Ignoring a row -->
#### Ignoring a row

<!-- When users update their profile, their current email address is already in the `users` table, so a plain `unique` rule reports it as taken. Add `ignore = user` to skip the logged-in user's row: -->
ユーザーがプロフィールを更新する際、現在のメールアドレスはすでに `users` テーブルに存在するため、単純な `unique` ルールでは使用済みと報告されます。ログインしているユーザーの行をスキップするには、`ignore = user` を追加してください。

```rust
#[laravel::form]
pub struct UpdateProfile {
    #[validate(required, email, unique(User::email, ignore = user))]
    email: String,
}
```

<!-- A page that edits another record has the same problem. On `PUT /teams/{team}`, the team's own row already holds its current name. Add `ignore = route("team")` to skip the team that the URL names: -->
別のレコードを編集するページにも同じ問題があります。`PUT /teams/{team}`では、チーム自身の行にすでに現在の名前が格納されています。`ignore = route("team")`を追加して、URLが指すチームを除外します。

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
このルールは`team: Team`ハンドラー引数と同じ方法でチームを検索するため、スラッグを使うチームのルートでも機能します。テーブル名を指定した場合、ルールは`{team}`がどのモデルを指すか判断できないため、モデルを明示します：`unique("teams", "name", ignore = route::<Team>("team"))`。

<!-- `ignore = user` reads the user from the session, so it needs a route with a session or a [request guard](authentication.md). When the ID comes from somewhere else, add the rule with `Rule::unique(..).ignore(id)` in a [`rules` function](#adding-rules-from-the-request), or with [`validate_with`](#adding-rules-in-the-handler) for a record that the handler loaded. -->
`ignore = user`はセッションからユーザーを読み取るため、セッションを持つルートまたは[request guard](authentication.md)が必要です。IDを別の場所から取得する場合は、[`rules` function](#adding-rules-from-the-request)内で`Rule::unique(..).ignore(id)`を使ってルールを追加するか、ハンドラーが読み込んだレコードに対して[`validate_with`](#adding-rules-in-the-handler)を使って追加します。

<a name="filtering-rows"></a>
<!-- #### Filtering rows -->
#### Filtering rows

<!-- `filter` limits a `unique` or `exists` rule to the rows that meet a [query builder condition](queries.md#conditions). This rule accepts only categories that aren't archived: -->
`filter`は、`unique`または`exists`ルールの対象を、[query builder condition](queries.md#conditions)を満たす行に限定します。このルールは、アーカイブされていないカテゴリーのみを受け入れます。

```rust
use crate::models::Category;

#[laravel::form]
pub struct StorePost {
    #[validate(required, exists(Category::id, filter = Category::archived_at.is_null()))]
    category_id: i64,
}
```

<!-- Combine conditions with `&`, `|`, and `!`, as in `filter = Category::active.eq(true) & !Category::hidden.eq(true)`. With a table name, write the condition with `laravel::db::col`, as in `exists("categories", "id", filter = col("archived_at").is_null())`. -->
`filter = Category::active.eq(true) & !Category::hidden.eq(true)`のように、`&`、`|`、`!`を使って条件を組み合わせます。テーブル名を指定する場合は、`exists("categories", "id", filter = col("archived_at").is_null())`のように`laravel::db::col`を使って条件を記述します。

<!-- On a route that uses [route model binding](models.md#route-model-binding), such as `POST /projects/{project}/issues`, a filter often needs the bound model. Here, an issue's labels must belong to the project in the URL. To compare a column with that project's key, write `route::<Project>("project")` in the condition. The rule finds the project that `{project}` names and compares the column with its key: -->
`POST /projects/{project}/issues`のような[route model binding](models.md#route-model-binding)を使うルートでは、フィルターにバインドされたモデルが必要になることがよくあります。ここでは、課題のラベルはURL内のプロジェクトに属している必要があります。カラムをそのプロジェクトのキーと比較するには、条件内に`route::<Project>("project")`を記述します。ルールは`{project}`が指すプロジェクトを検索し、カラムをそのキーと比較します。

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
別のプロジェクトのラベルは、「The selected label_ids.0 is invalid.」というメッセージで検証に失敗します。

<!-- When a condition needs a value from the handler, or a route parameter that isn't a model, add the rule with `validate_with`. Here, an invitation's email must be unique within the team in the route, not across all teams: -->
条件にハンドラーの値や、モデルではないルートパラメーターが必要な場合は、`validate_with`を使ってルールを追加します。ここでは、招待のメールアドレスは、すべてのチーム全体ではなく、ルート内のチーム内で一意である必要があります。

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
`current_password` は、フィールドがログイン中のユーザーのパスワードと一致することを確認します。ユーザーのパスワードやメールアドレスを変更するフォームで使用してください:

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
パスワードが間違っている場合やゲストの場合、このルールは「The password is incorrect.」というメッセージで失敗します。`ignore = user` と同様に、セッションまたは [request guard](authentication.md) からユーザーを読み取ります。

<a name="files"></a>
<!-- ### Files -->
### Files

<!-- Declare an [uploaded file](requests.md#files) as an `UploadedFile` field, with the file's rules on it. The validated struct holds the file, so the handler may store it: -->
[uploaded file](requests.md#files) を `UploadedFile` フィールドとして宣言し、そのフィールドにファイルのルールを設定します。検証済みの構造体がファイルを保持するため、ハンドラーで保存できます:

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
任意のファイルには `Option<UploadedFile>` を使用します。`photos[]` という名前の `<input type="file" multiple>` には `Vec<UploadedFile>` を使用すると、ルールがすべてのファイルをチェックします。`min_items` と `max_items` は、リストに含まれるファイルの数を制限します。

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
| 属性 | フィールドが検証に合格する条件 |
| --- | --- |
| `file` | アップロードされたファイルである |
| `image` | JPEG、PNG、GIF、BMP、または WebP の画像 |
| `mimes("pdf", "zip")` | 拡張子で指定された形式のいずれかに該当するファイル |
| `mime_types("video/*")` | 指定された MIME タイプのいずれかに該当するファイル。`video/*` はあらゆる動画を受け入れます |
| `extensions("csv")` | ファイル名がこれらの拡張子のいずれかを持つファイル |
| `min_kilobytes = 10` | 10 キロバイト以上のファイル |
| `max_kilobytes = 2048` | 2,048 キロバイト以下のファイル |

<!-- `image`, `mimes`, and `mime_types` check the file's contents, not the name the user gave it, so a renamed text file fails `image`. SVG fails `image`, because an SVG can carry scripts. Formats without a signature, such as CSV, fail these rules, so check them with `extensions`, which trusts the file's name. -->
`image`、`mimes`、`mime_types` は、ユーザーが付けたファイル名ではなくファイルの内容を検査するため、名前を変更したテキストファイルは `image` に合格しません。SVG はスクリプトを含む可能性があるため、`image` に合格しません。CSV などのシグネチャを持たない形式はこれらのルールに合格しないため、ファイル名を信頼する `extensions` で検査してください。

<!-- The [`LimitUploads`](middleware.md#body-size) middleware rejects a form that's too large before validation reads it, so set its limit above your largest `max_kilobytes`. -->
[`LimitUploads`](middleware.md#body-size) ミドルウェアは、バリデーションがフォームを読み込む前に、大きすぎるフォームを拒否するため、その上限を最大の `max_kilobytes` より大きく設定してください。

<a name="conditional-rules"></a>
<!-- ## Conditional rules -->
## Conditional rules

<!-- Some fields matter only when another field has a certain value. A shipping address is required when the customer wants delivery, and pickup instructions make no sense then. Declare such fields as `Option`, so they may be absent when their condition doesn't apply: -->
別のフィールドが特定の値を持つ場合にのみ意味を持つフィールドもあります。顧客が配送を希望する場合は配送先住所が必須となり、その場合、受け取りに関する指示は意味を持ちません。このようなフィールドは `Option` として宣言し、条件が当てはまらない場合には省略できるようにします:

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
| 属性 | フィールドが必須、または空でなければならない |
| --- | --- |
| `required_if("delivery", "ship")` | `delivery` が `ship` の場合に必須 |
| `required_unless("delivery", "pickup")` | `delivery` が `pickup` でない場合は必須 |
| `required_with("phone", "email")` | いずれかのフィールドが空でない場合に必須 |
| `required_with_all("phone", "email")` | どのフィールドも空でない場合に必須 |
| `required_without("phone", "email")` | いずれかのフィールドが空の場合に必須 |
| `required_without_all("phone", "email")` | すべてのフィールドが空の場合に必須 |
| `required_if_accepted("terms")` | フィールドが[accepted](#presence-and-acceptance)の場合に必須 |
| `required_if_declined("terms")` | フィールドが拒否された場合に必須 |
| `prohibited_if("delivery", "pickup")` | `delivery` が `pickup` の場合は空であること |
| `prohibited_unless("delivery", "ship")` | `delivery` が `ship` でない限り、空でなければならない |
| `prohibited_if_accepted("terms")` | フィールドが受け入れられた場合は空であること |
| `prohibited_if_declined("terms")` | フィールドが拒否された場合は空でなければならない |
| `prohibits("phone", "email")` | このフィールドが空でない場合、他のフィールドは空でなければなりません |
| `accepted_if("delivery", "ship")` | `delivery` が `ship` の場合に受け入れられる |
| `declined_if("delivery", "ship")` | `delivery` が `ship` の場合は拒否 |

<!-- Each `required` and `prohibited` rule has `present` and `missing` forms too, which ask whether a field was submitted at all, rather than whether it's empty: `present_if`, `present_unless`, `present_with`, `present_with_all`, `missing_if`, `missing_unless`, `missing_with`, and `missing_with_all`. -->
各 `required` ルールと `prohibited` ルールには、`present` と `missing` の形式もあります。これらは、フィールドが空かどうかではなく、そもそも送信されたかどうかを確認します。`present_if`、`present_unless`、`present_with`、`present_with_all`、`missing_if`、`missing_unless`、`missing_with`、`missing_with_all` が該当します。

<!-- A field name refers to a field of the same struct, so in a list of addresses, `"country"` means the same address's country. Dotted names reach into nested objects, as in `"address.country"`. Use the field's submitted name, after any serde rename. -->
フィールド名は同じ構造体のフィールドを参照するため、住所のリストでは、`"country"` は同じ住所の国を意味します。`"address.country"` のようにドットで区切った名前は、ネストされたオブジェクト内を参照します。serde による名前の変更がある場合は、変更後の、送信時に使われるフィールド名を使用してください。

<!-- Text values must match exactly. A boolean or number value also matches its form spelling, so `required_if("enabled", true)` matches a checkbox's `"on"`, and `required_if("count", 2)` matches `"2"`. -->
テキスト値は完全に一致する必要があります。真偽値や数値はフォームでの表記とも一致するため、`required_if("enabled", true)` はチェックボックスの `"on"` と一致し、`required_if("count", 2)` は `"2"` と一致します。

<!-- A conditional rule doesn't remove a field. A field that isn't an `Option` must still decode when its condition doesn't apply. -->
条件付きルールはフィールドを削除しません。`Option` ではないフィールドは、その条件が適用されない場合でもデコードできる必要があります。

<a name="nested-objects"></a>
<!-- ## Nested objects -->
## Nested objects

<!-- Forms often group related fields, such as the shipping and billing addresses of a checkout form. Declare the group as its own type marked `#[laravel::form]`, and a field of that type applies the type's rules: -->
フォームでは、購入手続きフォームの配送先住所と請求先住所のように、関連するフィールドをグループ化することがよくあります。グループを `#[laravel::form]` が付いた独自の型として宣言すると、その型のフィールドにはその型のルールが適用されます。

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
エラーでは、`shipping.city` や `billing.postal_code` のようなドット区切りのパスを使用します。フォームは、`shipping[city]` のように角括弧を使ってネストされたフィールドを送信します。`billing` に対する `required` など、フィールド自体のルールは子のルールより先に実行されます。誰が送信できるかを指定するのは、最上位の型だけです。

<!-- A field of a generic type, as in `struct Page<T> { item: T }`, needs a bare `#[validate]` to apply `T`'s rules. -->
`struct Page<T> { item: T }` のようなジェネリック型のフィールドで `T` のルールを適用するには、引数なしの `#[validate]` が必要です。

<a name="validating-lists"></a>
<!-- ## Validating lists -->
## Validating lists

<!-- An order has a list of items, and a post has a list of tags. A `Vec` field of a type marked `#[laravel::form]` validates every item with that type's rules. For a list of text or numbers, put the item rules in `each(...)`: -->
注文には商品のリストがあり、投稿にはタグのリストがあります。`#[laravel::form]` が付いた型の `Vec` フィールドは、その型のルールで各要素を検証します。テキストや数値のリストでは、要素のルールを `each(...)` に記述します。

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
`each(...)` の外側のルールはリスト自体に適用されるため、`required` は空のリストを拒否します。エラーでは、`items.2.quantity` や `tags.3` などのパスが使われます。フォームは `tags[]=rust` や `items[0][quantity]=2` のように角括弧を使ってリストを送信し、JSON クライアントは配列を送信します。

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
| 属性 | リストが検証に合格する条件 |
| --- | --- |
| `min_items = 1` | 要素が少なくとも 1 個ある |
| `max_items = 10` | 要素数が 10 個以下である |
| `distinct` | 重複する項目がない |
| `contains("editor")` | 指定された値をすべて含む |
| `doesnt_contain("admin")` | 指定された値をいずれも含まない |
| `list` | キー `0`、`1`、`2` などを順に持つ |

<!-- `Option<Vec<T>>` accepts a missing list, and `Vec<Option<T>>` accepts `null` items. -->
`Option<Vec<T>>` はリストがなくても許容し、`Vec<Option<T>>` は `null` 個の項目を許容します。

<a name="contains-and-distinct"></a>
<!-- ### Contains and distinct -->
### Contains and distinct

<!-- `contains`, `doesnt_contain`, and `distinct` compare items exactly. Text is case-sensitive, and `1` and `"1"` are different, so write `contains("1")` for a form field, where every value is text: -->
`contains`、`doesnt_contain`、`distinct` は項目を厳密に比較します。テキストは大文字と小文字を区別し、`1` と `"1"` は異なるため、すべての値がテキストであるフォームフィールドでは `contains("1")` と記述します。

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
設定のマップでは、`allowed_keys` は想定外のキーを拒否し、`required_keys` は特定のキーが存在することを要求します。

```rust
use std::collections::BTreeMap;

#[laravel::form]
pub struct UpdatePreferences {
    #[validate(required, allowed_keys("theme", "locale"), required_keys("theme"))]
    preferences: BTreeMap<String, String>,
}
```

<!-- `{"preferences": {"theme": "dark"}}` passes. An `admin` key fails `allowed_keys`, and sending only `locale` fails `required_keys`. `required_keys` doesn't require the field itself, so add `required` for that. -->
`{"preferences": {"theme": "dark"}}` は検証に合格します。`admin` キーがあると `allowed_keys` の検証に失敗し、`locale` だけを送信すると `required_keys` の検証に失敗します。`required_keys` はフィールド自体を必須にしないため、必須にするには `required` を追加します。

<a name="custom-messages-and-labels"></a>
<!-- ## Custom messages and labels -->
## Custom messages and labels

<!-- Every built-in rule has an English message with the field's name filled in, such as "The email field is required." Use `label` to give the field a friendlier name, and `messages(...)` to replace a rule's message: -->
すべての組み込みルールには、「The email field is required.」のようにフィールド名が埋め込まれた英語のメッセージがあります。`label` を使ってフィールドにわかりやすい名前を付け、`messages(...)` を使ってルールのメッセージを置き換えます。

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
メールアドレスが未入力の場合は「Please enter your email address.」、無効な場合は「The email address field must be a valid email address.」と表示されるようになります。ラベルが変更するのはメッセージだけで、`errors` 内のフィールドのキーは変わりません。`after("starts_on")` のように別のフィールドを指定するルールでは、そのフィールドのラベルも使用します。

<!-- For a list, put the list's settings on the field and the items' settings inside `each(...)`: -->
リストの場合は、リストの設定をフィールドに、項目の設定を `each(...)` 内に記述します。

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
メッセージでは次のプレースホルダーを使用できます。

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
| `:attribute` | フィールドのラベル。ラベルがない場合は、フィールド名を単語に分けたものになるため、`last_name` は「last name」と表示されます |
| `:Attribute`, `:ATTRIBUTE` | 先頭の文字を大文字にしたラベル、またはすべて大文字にしたラベル |
| `:min`, `:max`, `:digits` | ルールの制限値または桁数 |
| `:other`, `:date` | ルールが比較対象とするフィールドのラベル |
| `:value`, `:values` | ルールの比較対象となる値（単一または複数） |
| `:format` | `date_format` の形式 |
| `:index`, `:position` | 0 から始まるリスト項目のインデックス、または 1 から始まる位置 |

<!-- You may also replace the messages for a field's type, without declaring a rule. `messages(integer = "Enter a whole number.")` replaces the message for a `u32` field that receives `"two"`. The type messages are `integer`, `numeric`, `boolean`, `string`, `array`, and `selected` for an enum choice that doesn't exist. -->
ルールを宣言せずに、フィールドの型に対するメッセージを置き換えることもできます。`messages(integer = "Enter a whole number.")` は、`"two"` を受け取った `u32` フィールドのメッセージを置き換えます。型に対するメッセージは `integer`、`numeric`、`boolean`、`string`、`array` と、列挙型に存在しない選択肢に対する `selected` です。

<!-- When you [write rules by hand](#writing-rules-by-hand), set labels and messages on `Rules`: -->
[write rules by hand](#writing-rules-by-hand)場合は、`Rules` にラベルとメッセージを設定します:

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
組み込みルールで対応できないチェックがある場合は、独自のルールを作成します。`ValidationRule` を実装し、`#[validate(...)]` でそのルールを使用します。どこにも登録する必要はありません:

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
カスタムルールには、`Slug`、`my_package::Slug`、`Slug::new().max_length(50)` など、任意の Rust 式を使用できます。ルールを手動で記述する場合は、`Rule::custom(Slug)` でラップします。

<!-- `Field` gives the rule what it needs to check: -->
`Field` は、チェックに必要な情報をルールに提供します:

<!--
- `value` is the submitted value, or `None` when the field is missing.
- `name` is the field's path, such as `items.7.slug`.
- `get("other")` reads another field of the same struct.
- `input` is the whole request's input.
-->
- `value` は送信された値で、フィールドが存在しない場合は `None` です。
- `name` は、`items.7.slug` などのフィールドのパスです。
- `get("other")` は同じ構造体の別のフィールドを読み取ります。
- `input` はリクエスト全体の入力です。

<!-- Return `Ok(())` to accept the value, or `Err(field.reject(message))` to reject it. The message may use `:attribute` and the other field placeholders. To fill in placeholders of your own, pass a `Message`, as in `Message::new("The :attribute must start with :prefix.").with("prefix", "+44")`. -->
値を受け入れるには `Ok(())` を、拒否するには `Err(field.reject(message))` を返します。メッセージには `:attribute` やその他のフィールドのプレースホルダーを使用できます。独自のプレースホルダーに値を埋め込むには、`Message::new("The :attribute must start with :prefix.").with("prefix", "+44")` のように `Message` を渡します。

<!-- To let users replace your rule's message, give the rule a name. Then `messages(...)` can name it, as for a built-in rule: -->
ユーザーがルールのメッセージを置き換えられるようにするには、ルールに名前を付けます。すると、組み込みルールと同様に、`messages(...)` でその名前を指定できます:

```rust
#[validate(required, slug = Slug, messages(slug = "Choose a valid :attribute."))]
slug: String,
```

<!-- Like the built-in rules, a custom rule skips a field that's missing, blank, or `null`. To check those values too, return `true` from the rule's `implicit` method. -->
組み込みルールと同様に、カスタムルールは、存在しないフィールド、空のフィールド、または値が `null` のフィールドをスキップします。これらの値もチェックするには、ルールの `implicit` メソッドから `true` を返します。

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
処理コストの低いルールを先に配置し、`bail` を追加することで、すでに無効と判定された入力に対してクエリが実行されないようにします。データベースの停止など、`?` で返されたエラーは、フィールドのエラーとして表示されるのではなく、バリデーションを停止して例外ハンドラーに渡されます。値そのものを検索する場合は、代わりに組み込みの [`unique` and `exists`](#database-records) ルールを使用してください。

<a name="writing-rules-by-hand"></a>
<!-- ### Writing rules by hand -->
### Writing rules by hand

<!-- When `#[validate(...)]` attributes can't describe your type, derive only `Deserialize`, and implement `Validate` yourself. `declared_rules` returns the rules for each field, using dots for nested fields, such as `address.city`: -->
`#[validate(...)]` 属性で型を記述できない場合は、`Deserialize` だけを導出し、`Validate` を自分で実装します。`declared_rules` は各フィールドのルールを返します。ネストされたフィールドには、`address.city` のようにドットを使用します。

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
手書きの `Validate` はフィールドの型からルールを推論しないため、`Rule::string()` と `.nullable(..)` を自分で追加してください。その型を使ってリクエストを検証するには、`ValidatesRequest` も実装します。[Available rules](#rules) の各属性には、同じ名前の `Rule` コンストラクターがあります。

<!-- To check a JSON object that didn't come from a request, pass its `serde_json::Map` to `rules.validate(&input).await`. It returns the same `ValidationError` as `request.validate()`. -->
リクエスト由来ではない JSON オブジェクトをチェックするには、その `serde_json::Map` を `rules.validate(&input).await` に渡します。これは `request.validate()` と同じ `ValidationError` を返します。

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
`assert_invalid_messages` は、各フィールドに指定したテキストを含むエラーがあることをチェックします。`assert_valid(&[])` は、エラーがまったくなかったことをチェックします。[several forms](#pages-with-several-forms) を使用するページでは、`assert_invalid_in("login", &["email"])` で名前付きフォームのエラーをチェックしてください。
