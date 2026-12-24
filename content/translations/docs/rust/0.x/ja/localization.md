<!-- # Localization -->
# Localization

- [Introduction](#introduction)
- [Configuration](#configuration)
- [Writing translations](#writing-translations)
- [Translating text](#translating-text)
    - [Replacing placeholders](#replacing-placeholders)
    - [Plurals](#plurals)
    - [Translating in templates](#translating-in-templates)
- [Choosing the language of a request](#choosing-the-language-of-a-request)
- [Translating Laravel's messages](#translating-laravels-messages)
- [Validation messages](#validation-messages)
    - [Translating field labels](#translating-field-labels)
- [Queued jobs and emails](#queued-jobs-and-emails)
    - [Writing in the recipient's language](#recipient-languages)
    - [Mail subjects](#mail-subjects)
- [Package translations](#package-translations)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!--
> [!NOTE]
> By default, new Laravel applications do not include a `lang` directory. When you are ready to add a language or translate Laravel's built-in messages, create the directory or run the `laravel lang:publish` command.
-->
> [!NOTE]
> デフォルトでは、新しい Laravel アプリケーションに `lang` ディレクトリは含まれていません。言語を追加したり、Laravel の組み込みメッセージを翻訳したりする準備ができたら、ディレクトリを作成するか、`laravel lang:publish` コマンドを実行してください。

<!-- Laravel's localization features provide a convenient way to retrieve strings in various languages, allowing you to support multiple languages throughout your application, including page text, validation errors, notifications, and emails. -->
Laravel のローカライゼーション機能を使用すると、さまざまな言語の文字列を簡単に取得でき、ページのテキスト、バリデーションエラー、通知、メールなど、アプリケーション全体で複数の言語をサポートできます。

<!-- Translation strings are stored in JSON files within your application's `lang` directory. Each language supported by your application has a corresponding JSON file: -->
翻訳文字列は、アプリケーションの `lang` ディレクトリ内の JSON ファイルに保存されます。アプリケーションがサポートする各言語に対応する JSON ファイルがあります。

```text
lang/
    es.json
    fr.json
```

<!-- Each file maps the English text your application shows to its translation. For example, `lang/es.json` defines your Spanish translations: -->
各ファイルは、アプリケーションが表示する英語のテキストを翻訳に対応付けます。例えば、`lang/es.json` にはスペイン語の翻訳を定義します。

```json
{
    "Dashboard": "Tablero",
    "Welcome back, :name!": "¡Bienvenido de nuevo, :name!"
}
```

<!-- Then you retrieve translated strings with `lang::get!`. Because the English text is also the key, any string without a translation still reads as written in English: -->
翻訳された文字列は `lang::get!` で取得します。英語のテキストがキーでもあるため、翻訳がない文字列は、記述された英語のまま表示されます。

```rust
use laravel::lang;

let title = lang::get!("Dashboard");
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's default language is `en`. You may change it, and the language Laravel falls back to when a translation is missing, in your `.env` file: -->
アプリケーションのデフォルト言語は `en` です。`.env` ファイルで、デフォルト言語と、翻訳がない場合に Laravel が代わりに使用する言語を変更できます。

```ini
APP_LOCALE=en
APP_FALLBACK_LOCALE=en
```

<a name="writing-translations"></a>
<!-- ## Writing translations -->
## Writing translations

<!-- Name each file after its language, such as `es.json`, `fr.json`, or `pt_BR.json` for Brazilian Portuguese. Use the exact English string as the key (including any placeholders and punctuation) and the translated string as the value: -->
各ファイルには、`es.json`、`fr.json`、ブラジルポルトガル語の `pt_BR.json` のように、言語に応じた名前を付けます。英語の文字列をプレースホルダや句読点を含めて正確にキーとして使用し、翻訳された文字列を値として使用します。

```json
{
    "Dashboard": "Tablero",
    "Your order has shipped.": "Tu pedido ha sido enviado."
}
```

<!-- When the current language has no translation for a text, or an empty one, Laravel looks in the language without its region, so `pt_BR` reads `pt.json`, and then in `APP_FALLBACK_LOCALE`. When no file translates the text, Laravel uses the English text as written. -->
現在の言語にテキストの翻訳がない場合や翻訳が空の場合、Laravel は地域を除いた言語を探します。例えば、`pt_BR` の場合は `pt.json` を読み込み、その後 `APP_FALLBACK_LOCALE` を探します。どのファイルにもテキストの翻訳がない場合、Laravel は記述された英語のテキストをそのまま使用します。

<!-- Laravel loads your translation files when the application starts, so restart the server after editing them. If a file isn't valid, startup fails and prints an error naming the file. -->
Laravel はアプリケーションの起動時に翻訳ファイルを読み込むため、編集後はサーバを再起動してください。ファイルが無効な場合、起動に失敗し、ファイル名を示すエラーが出力されます。

<!-- Your application reads these files from disk, because they aren't compiled into its binary. When you deploy to your own servers, put the `lang` directory next to the binary. If the directory is missing, your application still starts, but it shows your text in English. To learn more, check out the deployment guide's section on [what goes on the server](deployment.md#what-goes-on-the-server). -->
これらのファイルはバイナリにコンパイルされないため、アプリケーションはディスクから読み込みます。自分のサーバにデプロイする場合は、`lang` ディレクトリをバイナリの隣に配置してください。ディレクトリがない場合でもアプリケーションは起動しますが、テキストは英語で表示されます。詳しくは、デプロイガイドの [what goes on the server](deployment.md#what-goes-on-the-server) のセクションを参照してください。

<a name="translating-text"></a>
<!-- ## Translating text -->
## Translating text

<!-- Pass the English text to `lang::get!` to get it in the current language. This handler flashes a translated status message after saving a profile: -->
英語のテキストを `lang::get!` に渡すと、現在の言語のテキストを取得できます。このハンドラは、プロフィールを保存した後、翻訳済みのステータスメッセージをフラッシュします。

```rust
use laravel::lang;
use laravel::prelude::*;

pub async fn update(session: Session) -> Redirect {
    // Save the profile...

    session.flash("status", lang::get!("Your profile has been saved."));

    Redirect::to("/profile")
}
```

<a name="replacing-placeholders"></a>
<!-- ### Replacing placeholders -->
### Replacing placeholders

<!-- You may define placeholders in your translation strings by prefixing them with a `:`, such as `:name`. When retrieving the translation with `lang::get!`, pass each placeholder's value as a named argument: -->
翻訳文字列では、`:name` のように、先頭に `:` を付けてプレースホルダを定義できます。`lang::get!` で翻訳を取得する際に、各プレースホルダの値を名前付き引数として渡します。

```rust
let greeting = lang::get!("Welcome back, :name!", name = user.name);
```

<!-- A placeholder written with a capital letter, such as `:Name`, capitalizes the value's first letter, and an all-caps placeholder, such as `:NAME`, capitalizes the entire value: -->
`:Name` のように大文字で始まるプレースホルダは値の先頭を大文字にし、`:NAME` のようにすべて大文字のプレースホルダは値全体を大文字にします。

```rust
// "Welcome, Taylor!"
let greeting = lang::get!("Welcome, :Name!", name = "taylor");

// "Welcome, TAYLOR!"
let shout = lang::get!("Welcome, :NAME!", name = "taylor");
```

<!-- Translations may reorder placeholders wherever the target language needs them: -->
翻訳では、翻訳先の言語に合わせてプレースホルダの順序を変更できます。

```json
{
    ":count items in :folder": "En :folder hay :count elementos"
}
```

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

<!-- Different languages have different rules for pluralizing strings based on a count. To translate a message that depends on a number, pass the count along with the English singular and plural forms to `lang::choice!`. Laravel automatically replaces the `:count` placeholder with the number you provide: -->
文字列の複数形に関するルールは、数に応じて言語ごとに異なります。数に応じて変わるメッセージを翻訳するには、数と英語の単数形および複数形を `lang::choice!` に渡します。Laravel は `:count` プレースホルダを指定した数に自動的に置き換えます。

```rust
// "1 comment" or "5 comments"...
let comments = lang::choice!(count, ":count comment", ":count comments");
```

<!-- You may pass additional named placeholders after the plural text, as with `lang::get!`: -->
`lang::get!` と同様に、複数形のテキストの後に追加の名前付きプレースホルダを渡せます。

```rust
let summary = lang::choice!(
    count,
    ":name left :count comment",
    ":name left :count comments",
    name = user.name,
);
```

<!-- In your language's JSON file, define an entry keyed by the English plural string whose value is an object containing each plural form required by that language. For example, a Czech translation file (`lang/cs.json`) might define separate forms for zero, one, two to four (`few`), and five or more (`other`): -->
各言語の JSON ファイルで、英語の複数形文字列をキーとし、その言語で必要な各複数形を含むオブジェクトを値とするエントリを定義します。たとえば、チェコ語の翻訳ファイル（`lang/cs.json`）では、0、1、2〜4（`few`）、5以上（`other`）にそれぞれ別の形式を定義できます。

```json
{
    ":count comments": {
        "=0": "Žádné komentáře",
        "one": ":count komentář",
        "few": ":count komentáře",
        "other": ":count komentářů"
    }
}
```

<!-- The available keys follow the [Unicode plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html): `zero`, `one`, `two`, `few`, `many`, and `other`. You only need to include the categories your target language uses, such as `one` and `other` for Spanish, though you should always include `other` as the default fallback. -->
使用可能なキーは[Unicode plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)に従います。`zero`、`one`、`two`、`few`、`many`、`other`です。スペイン語の`one`と`other`のように、対象言語で使用するカテゴリだけを含めれば十分ですが、デフォルトのフォールバックとして`other`を常に含める必要があります。

<!-- If you want special wording for an exact number, add a key such as `=0`. This also works for English strings when you define them in `lang/en.json`: -->
特定の数値に対して特別な表現を使用する場合は、`=0`のようなキーを追加します。`lang/en.json`で定義すれば、英語の文字列にも使用できます。

```json
{
    ":count comments": {
        "=0": "No comments yet",
        "one": ":count comment",
        "other": ":count comments"
    }
}
```

<a name="translating-in-templates"></a>
<!-- ### Translating in templates -->
### Translating in templates

<!-- Inside a [template](templates.md), you may retrieve translated strings using the `__` function and pass any placeholder values as named arguments: -->
[template](templates.md)内では、`__`関数を使って翻訳済みの文字列を取得し、プレースホルダの値を名前付き引数として渡せます。

```html
<h1>{{ __("Welcome back, :name!", name=user.name) }}</h1>
```

<!-- To handle [pluralization](#plurals) inside a template, use the `trans_choice` function: -->
テンプレート内で[pluralization](#plurals)を扱うには、`trans_choice`関数を使用します。

```html
<p>{{ trans_choice(count, ":count comment", ":count comments") }}</p>
```

<!-- Like other values in a template, the translated text is escaped, so a user's name can't add HTML to the page. -->
テンプレート内の他の値と同様に、翻訳されたテキストはエスケープされるため、ユーザー名によってページに HTML が追加されることはありません。

<a name="choosing-the-language-of-a-request"></a>
<!-- ## Choosing the language of a request -->
## Choosing the language of a request

<!-- Every incoming request starts in your configured `APP_LOCALE`. To serve a visitor in a different language, call `lang::set_locale` before your handler runs. The locale you set applies only to the current request, so concurrent requests never interfere with one another. -->
受信するすべてのリクエストは、設定された`APP_LOCALE`で開始されます。訪問者に別の言語で応答するには、ハンドラの実行前に`lang::set_locale`を呼び出します。設定したロケールは現在のリクエストにのみ適用されるため、同時に実行されるリクエストが互いに干渉することはありません。

<!-- A common approach is to negotiate the language from the browser's `Accept-Language` header using `request.preferred_locale()`. This method matches the header against `APP_LOCALE` and the translation files in your `lang` directory, so a browser requesting `es-MX` automatically matches `lang/es.json`. You can apply it to every request by creating a middleware in `src/http/middleware/localize.rs`: -->
一般的な方法は、`request.preferred_locale()`を使ってブラウザの`Accept-Language`ヘッダから言語をネゴシエートすることです。このメソッドはヘッダを`APP_LOCALE`および`lang`ディレクトリ内の翻訳ファイルと照合するため、`es-MX`を要求するブラウザは自動的に`lang/es.json`に一致します。`src/http/middleware/localize.rs`にミドルウェアを作成することで、すべてのリクエストに適用できます。

```rust
use laravel::http::{Next, Request, Response, middleware};
use laravel::lang;

#[middleware]
pub async fn localize(request: Request, next: Next) -> Response {
    lang::set_locale(request.preferred_locale());

    next.run(request).await
}
```

<!-- Then append it to the global middleware in `src/app.rs`, so it runs on every request: -->
次に、リクエストごとに実行されるように、`src/app.rs`のグローバルミドルウェアに追加します。

```rust
.with_middleware(|middleware, _| {
    middleware.append(localize);
})
```

<!-- If your users pick a language in their settings, set that language instead, such as from a `locale` column on your `users` table. To read the current language, such as for the `lang` attribute of your page's `<html>` tag, call `lang::locale()`: -->
ユーザーが設定で言語を選択する場合は、`users`テーブルの`locale`カラムなどから、その言語を設定します。ページの`<html>`タグの`lang`属性などに使用する現在の言語を取得するには、`lang::locale()`を呼び出します。

```rust
let locale = lang::locale();
```

<a name="translating-laravels-messages"></a>
<!-- ## Translating Laravel's messages -->
## Translating Laravel's messages

<!-- Laravel includes built-in messages for features like validation errors, failed logins, pagination links, and password reset emails. To publish those strings into a language file for translation, run the `lang:publish` command with the language code: -->
Laravelには、バリデーションエラー、ログインの失敗、ページネーションリンク、パスワードリセットメールなどの機能に組み込みメッセージが用意されています。これらの文字列を翻訳用の言語ファイルに公開するには、言語コードを指定して`lang:publish`コマンドを実行します。

```shell
laravel lang:publish es
```

<!-- The command adds every message to `lang/es.json` with an empty translation for you to fill in, creating the file if you don't have one. Until you translate a message, it appears in your fallback language or in English. -->
このコマンドは、すべてのメッセージを空の翻訳とともに`lang/es.json`に追加します。ファイルが存在しない場合は作成します。メッセージを翻訳するまでは、フォールバック言語または英語で表示されます。

<!-- Run the command again after you upgrade Laravel to add any new messages. It sorts the file alphabetically and never changes the translations you've written. -->
Laravelをアップグレードした後にコマンドを再度実行すると、新しいメッセージが追加されます。ファイルはアルファベット順に並べ替えられ、記述済みの翻訳が変更されることはありません。

<a name="validation-messages"></a>
<!-- ## Validation messages -->
## Validation messages

<!-- [Validation](validation.md) error messages are translated through the same JSON files as the rest of your application. Rather than looking up and typing each built-in message template by hand, run `laravel lang:publish <locale>` to populate every built-in validation template in your language file, then fill in the translations: -->
[Validation](validation.md)エラーメッセージは、アプリケーションの他の部分と同じJSONファイルを通じて翻訳されます。組み込みのメッセージテンプレートを一つずつ調べて手入力する代わりに、`laravel lang:publish <locale>`を実行して、すべての組み込みバリデーションテンプレートを言語ファイルに追加し、翻訳を入力します。

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "The :attribute field must be accepted.": "El campo :attribute debe ser aceptado."
}
```

<!-- Any custom messages you write in English with `.message(...)` or inside a custom rule with `field.reject(...)` are translated by their English text as well, so the [custom messages and labels](validation.md#custom-messages-and-labels) you define in English work in every language: -->
`.message(...)`を使用するか、カスタムルール内で`field.reject(...)`を使用して英語で記述したカスタムメッセージも、その英語のテキストをもとに翻訳されます。そのため、英語で定義したカスタムメッセージとラベル（[custom messages and labels](validation.md#custom-messages-and-labels)）はすべての言語で機能します。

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

```json
{
    "Please enter your :attribute.": "Por favor, ingresa tu :attribute.",
    "email address": "correo electrónico"
}
```

<a name="translating-field-labels"></a>
<!-- ### Translating field labels -->
### Translating field labels

<!-- When a validation rule fails, Laravel replaces the `:attribute` placeholder in the error message with the field's display name. By default, that name is derived from the field's identifier in words, such as `"last name"` for a `last_name` field, or whatever custom label you assigned with `label = "..."` (such as `"email address"`). -->
バリデーションルールが失敗すると、Laravelはエラーメッセージ内の`:attribute`プレースホルダをフィールドの表示名に置き換えます。デフォルトでは、この名前はフィールドの識別子を単語にしたものです。例えば、`last_name`フィールドの場合は`"last name"`になります。または、`label = "..."`で指定したカスタムラベル（`"email address"`など）が使用されます。

<!-- Without a translation for the field name, a Spanish validation error would still contain the English attribute name (such as `"El campo email address es obligatorio."`). To translate field names too, add each English label as its own key in your JSON file: -->
フィールド名の翻訳がない場合、スペイン語のバリデーションエラーには英語の属性名がそのまま含まれます（`"El campo email address es obligatorio."`など）。フィールド名も翻訳するには、JSONファイルに各英語ラベルをそれぞれキーとして追加します。

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "email address": "correo electrónico",
    "last name": "apellido"
}
```

<!-- Laravel translates the message template and the field label separately before filling in `:attribute`, so a missing email field now reads `"El campo correo electrónico es obligatorio."`. -->
Laravelは`:attribute`を埋める前にメッセージテンプレートとフィールドラベルを個別に翻訳するため、メールフィールドがない場合のエラーは`"El campo correo electrónico es obligatorio."`と表示されます。

<a name="queued-jobs-and-emails"></a>
<!-- ## Queued jobs and emails -->
## Queued jobs and emails

<!-- Emails and notifications are translated into the language of the request that sends them, and a job runs in the language that was current when it was dispatched. This includes the emails Laravel sends, such as [password reset](passwords.md) and [email verification](verification.md) links. -->
メールと通知は、それらを送信するリクエストの言語に翻訳され、ジョブはディスパッチされた時点の言語で実行されます。これには、[password reset](passwords.md)や[email verification](verification.md)のリンクなど、Laravelが送信するメールも含まれます。

<a name="recipient-languages"></a>
<!-- ### Writing in the recipient's language -->
### Writing in the recipient's language

<!-- Laravel allows you to send emails and [notifications](notifications.md) in a locale other than the request's current locale, and preserves that locale when the message is queued. Chain the `locale` method when sending to switch into the desired language while the mailable or notification is evaluated, then revert back to the request's locale once it finishes: -->
Laravelでは、リクエストの現在のロケールとは異なるロケールでメールや[notifications](notifications.md)を送信でき、メッセージがキューに入れられた場合もそのロケールが保持されます。送信時に`locale`メソッドをチェーンすると、Mailableまたは通知の評価中は指定した言語に切り替わり、完了するとリクエストのロケールに戻ります。

```rust
use laravel::{mail, notification};

mail::to(&user)
    .locale("es")
    .queue(OrderShipped { order_id: order.id })
    .await?;

notification::to(&user)
    .locale("es")
    .queue(InvoicePaid { invoice })
    .await?;
```

<!-- Because Laravel switches to the recipient's locale only while building the message, translate your text inside the mailable's template, its `build` method, or a notification's channel methods (such as `to_mail` and `to_sms`) rather than in the handler that queues it: -->
Laravelはメッセージの構築中にのみ受信者のロケールに切り替えるため、テキストはキューに入れるハンドラではなく、Mailableのテンプレート、`build`メソッド、または通知のチャネルメソッド（`to_mail`や`to_sms`など）内で翻訳します。

```rust
use laravel::lang;
use laravel::mail::{Mailable, Message};

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        Ok(Message::new()
            .subject(lang::get!("Order #:id has shipped", id = self.order_id))
            .text(lang::get!("Your order is on the way.")))
    }
}
```

<a name="user-preferred-locales"></a>
<!-- #### User preferred locales -->
#### User preferred locales

<!-- Sometimes applications store each user's preferred locale on their account. Attach that locale when converting a user into a mail `Address` so Laravel automatically uses it whenever you send mail to that user: -->
アプリケーションによっては、各ユーザーが希望するロケールをアカウントに保存しています。ユーザーをメールの`Address`に変換するときにそのロケールを設定すると、そのユーザーにメールを送信するたびにLaravelが自動的にそのロケールを使用します。

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email)
            .with_name(&user.name)
            .with_locale(&user.locale)
    }
}
```

<!-- Once `with_locale` is set on the user's `Address`, you no longer need to call `locale` on each send: -->
ユーザーの`Address`に`with_locale`を設定すると、送信のたびに`locale`を呼び出す必要はありません。

```rust
mail::to(&user)
    .queue(OrderShipped { order_id: order.id })
    .await?;
```

<!-- Notifications use the locale from the `Address` returned by `mail_address` for email channels. For other channels such as SMS, implement `preferred_locale` on the channel's recipient trait: -->
通知は、メールチャネルでは`mail_address`が返す`Address`のロケールを使用します。SMSなどの他のチャネルでは、チャネルの受信者トレイトに`preferred_locale`を実装します。

```rust
use laravel::notification::ReceivesSms;
use laravel::sms::PhoneNumber;

impl ReceivesSms for User {
    fn sms_number(&self) -> Option<PhoneNumber> {
        self.phone.as_deref().map(PhoneNumber::new)
    }

    fn preferred_locale(&self) -> Option<String> {
        Some(self.locale.clone())
    }
}
```

<!-- When you notify multiple recipients, each person receives the notification in their own preferred language. When sending a single email to several recipients, Laravel uses their preferred language only if every recipient shares the same locale. -->
複数の受信者に通知する場合、それぞれが自身の優先言語で通知を受け取ります。複数の受信者に単一のメールを送信する場合、すべての受信者のロケールが同じときに限り、Laravel はその優先言語を使用します。

<a name="mail-subjects"></a>
<!-- ### Mail subjects -->
### Mail subjects

<!-- Subjects defined in a mailable's `#[mail(subject = "...")]` attribute are translated automatically. Add the subject string to your JSON file exactly as written, including any braced placeholders: -->
Mailable の `#[mail(subject = "...")]` 属性で定義された件名は自動的に翻訳されます。波括弧で囲まれたプレースホルダを含め、件名の文字列を記述どおりに JSON ファイルに追加してください。

```json
{
    "Order #{order_id} has shipped": "El pedido #{order_id} ha sido enviado"
}
```

<!-- A mailable may also [build its subject in a method](mail.md#writing-mailables), which runs in the email's language, so you can call `lang::get!` and `lang::choice!` there. -->
Mailable はメソッドで件名を構築することもできます（[build its subject in a method](mail.md#writing-mailables)）。このメソッドはメールの言語で実行されるため、そこで `lang::get!` と `lang::choice!` を呼び出せます。

<a name="package-translations"></a>
<!-- ## Package translations -->
## Package translations

<!-- A [package](packages.md) may ship its own translation files. Place the package's JSON files in its `lang` directory and register them in its service provider using `laravel::embed!` so they are bundled into the compiled binary: -->
[package](packages.md) には独自の翻訳ファイルを含めることができます。パッケージの JSON ファイルをその `lang` ディレクトリに配置し、サービスプロバイダで `laravel::embed!` を使用して登録すると、コンパイル済みバイナリに組み込まれます。

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct InspireServiceProvider;

impl ServiceProvider for InspireServiceProvider {
    fn register(&self, app: &mut Registrar) {
        app.translations(laravel::embed!("lang"));
    }
}
```

<!-- When your application's own files translate the same text, your translation wins, so you may change a package's wording without editing the package. -->
アプリケーション独自のファイルで同じテキストを翻訳している場合は、アプリケーションの翻訳が優先されるため、パッケージを編集せずにその文言を変更できます。
