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
- [Package translations](#package-translations)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!--
> [!NOTE]
> By default, new Laravel applications do not include a `lang` directory. When you are ready to add a language or translate Laravel's built-in messages, create the directory or run the `laravel lang:publish` command.
-->
> [!NOTE]
> デフォルトでは、新しい Laravel アプリケーションに `lang` ディレクトリは含まれていません。言語を追加するか、Laravel の組み込みメッセージを翻訳する準備ができたら、ディレクトリを作成するか、`laravel lang:publish` コマンドを実行してください。

<!-- Laravel's localization features provide a convenient way to retrieve strings in various languages, allowing you to support multiple languages throughout your application, including page text, validation errors, notifications, and emails. -->
Laravel のローカライゼーション機能を使うと、さまざまな言語の文字列を簡単に取得できます。これにより、ページのテキスト、バリデーションエラー、通知、メールなど、アプリケーション全体で複数の言語をサポートできます。

<!-- Translation strings are stored in JSON files within your application's `lang` directory. Each language supported by your application has a corresponding JSON file: -->
翻訳文字列は、アプリケーションの `lang` ディレクトリ内の JSON ファイルに保存されます。アプリケーションがサポートする各言語には、それぞれ対応する JSON ファイルがあります。

```text
lang/
    es.json
    fr.json
```

<!-- Each file maps the English text your application shows to its translation. For example, `lang/es.json` defines your Spanish translations: -->
各ファイルは、アプリケーションに表示される英語のテキストを翻訳に対応付けます。たとえば、`lang/es.json` にはスペイン語の翻訳を定義します。

```json
{
    "Dashboard": "Tablero",
    "Welcome back, :name!": "¡Bienvenido de nuevo, :name!"
}
```

<!-- Then you retrieve translated strings with `lang.Get`. Because the English text is also the key, any string without a translation still reads as written in English: -->
その後、`lang.Get` を使って翻訳された文字列を取得します。英語のテキストがキーにもなるため、翻訳がない文字列は英語で記述されたまま表示されます。

```go
import "go.laravel.com/lang"

title := lang.Get(r, "Dashboard")
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's default language is `en`. You may change it, and the language Laravel falls back to when a translation is missing, in your `.env` file: -->
アプリケーションのデフォルト言語は `en` です。この言語と、翻訳がない場合に Laravel がフォールバックする言語は、`.env` ファイルで変更できます。

```ini
APP_LOCALE=en
APP_FALLBACK_LOCALE=en
```

<!-- Translations are compiled into your application's binary, like your [views](views.md). Embed the files in `lang/lang.go`, which `lang:publish` creates for you: -->
翻訳は、[views](views.md) と同様にアプリケーションのバイナリにコンパイルされます。`lang:publish` によって作成される `lang/lang.go` にファイルを埋め込みます。

```go
// lang/lang.go
package lang

import "embed"

//go:embed *.json
var Files embed.FS
```

<!-- Then register them with the `Translations` option in `bootstrap/app.go`: -->
その後、`bootstrap/app.go` の `Translations` オプションに登録します。

```go
import "app/lang"

func Options() laravel.Options {
	return laravel.Options{
		// ...

		Translations: lang.Files,
	}
}
```

<a name="writing-translations"></a>
<!-- ## Writing translations -->
## Writing translations

<!-- Name each file after its language, such as `es.json`, `fr.json`, or `pt_BR.json` for Brazilian Portuguese. Use the exact English string as the key (including any placeholders and punctuation) and the translated string as the value: -->
各ファイルには、`es.json`、`fr.json`、ブラジルポルトガル語の場合は`pt_BR.json`のように、言語に合わせて名前を付けます。キーには英語の文字列をそのまま使用し（プレースホルダや句読点も含む）、値には翻訳された文字列を使用します。

```json
{
    "Dashboard": "Tablero",
    "Your order has shipped.": "Tu pedido ha sido enviado."
}
```

<!-- When the current language has no translation for a text, or an empty one, Laravel looks in the language without its region, so `pt_BR` reads `pt.json`, and then in `APP_FALLBACK_LOCALE`. When no file translates the text, Laravel uses the English text as written. -->
現在の言語にテキストの翻訳がない場合、または翻訳が空の場合、Laravelはまず地域を除いた言語を参照します。たとえば、`pt_BR`の場合は`pt.json`を読み込み、その後`APP_FALLBACK_LOCALE`を参照します。どのファイルにもテキストの翻訳がない場合、Laravelは記述された英語のテキストをそのまま使用します。

<!-- Laravel loads your translation files when the application starts. While [debug mode](configuration.md#debug-mode) is on, Laravel reads them again when you edit them, so you don't need to restart the server. If a file isn't valid, startup fails and prints an error naming the file. -->
Laravelはアプリケーションの起動時に翻訳ファイルを読み込みます。[debug mode](configuration.md#debug-mode)がオンの場合、ファイルを編集するとLaravelが再度読み込むため、サーバを再起動する必要はありません。ファイルが無効な場合、起動に失敗し、ファイル名を示すエラーが出力されます。

<a name="translating-text"></a>
<!-- ## Translating text -->
## Translating text

<!-- Pass the [context](context.md) and the English text to `lang.Get` to get it in the current language. In a handler, the context is the request, `r`. In a job, a command, or a mailable, it's the `ctx` that Laravel gives you. This handler flashes a translated status message after saving a profile: -->
現在の言語でテキストを取得するには、[context](context.md)と英語のテキストを`lang.Get`に渡します。ハンドラでは、コンテキストはリクエスト`r`です。ジョブ、コマンド、またはMailableでは、Laravelから渡される`ctx`です。このハンドラは、プロフィールを保存した後、翻訳されたステータスメッセージをフラッシュデータとして保存します。

```go
import (
	"go.laravel.com/lang"
	"go.laravel.com/web"
)

func Update(r *web.Request) *web.Response {
	// Save the profile...

	r.Session().Flash("status", lang.Get(r, "Your profile has been saved."))

	return web.Redirect("/profile")
}
```

<a name="replacing-placeholders"></a>
<!-- ### Replacing placeholders -->
### Replacing placeholders

<!-- You may define placeholders in your translation strings by prefixing them with a `:`, such as `:name`. When retrieving the translation with `lang.Get`, pass each placeholder's name and value after the text: -->
翻訳文字列には、`:name`のように`:`を接頭辞として付けることで、プレースホルダを定義できます。`lang.Get`で翻訳を取得するときは、テキストの後に各プレースホルダの名前と値を渡します。

```go
greeting := lang.Get(r, "Welcome back, :name!", "name", user.Name)
```

<!-- A placeholder written with a capital letter, such as `:Name`, capitalizes the value's first letter, and an all-caps placeholder, such as `:NAME`, capitalizes the entire value: -->
`:Name`のように先頭が大文字のプレースホルダは値の先頭文字を大文字にし、`:NAME`のようにすべて大文字のプレースホルダは値全体を大文字にします。

```go
// "Welcome, Taylor!"
greeting := lang.Get(r, "Welcome, :Name!", "name", "taylor")

// "Welcome, TAYLOR!"
shout := lang.Get(r, "Welcome, :NAME!", "name", "taylor")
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

<!-- Different languages have different rules for pluralizing strings based on a count. To translate a message that depends on a number, pass the count along with the English singular and plural forms to `lang.Choice`. Laravel automatically replaces the `:count` placeholder with the number you provide: -->
数に基づいて文字列を複数形にする規則は、言語によって異なります。数に応じて変わるメッセージを翻訳するには、数と英語の単数形および複数形を`lang.Choice`に渡します。Laravelは`:count`プレースホルダを指定された数に自動的に置き換えます。

```go
// "1 comment" or "5 comments"...
comments := lang.Choice(r, count, ":count comment", ":count comments")
```

<!-- You may pass additional placeholders after the plural text, as with `lang.Get`: -->
`lang.Get`と同様に、複数形のテキストの後に追加のプレースホルダを渡すことができます。

```go
summary := lang.Choice(
	r,
	count,
	":name left :count comment",
	":name left :count comments",
	"name", user.Name,
)
```

<!-- In your language's JSON file, define an entry keyed by the English plural string whose value is an object containing each plural form required by that language. For example, a Czech translation file (`lang/cs.json`) might define separate forms for zero, one, two to four (`few`), and five or more (`other`): -->
言語のJSONファイルで、英語の複数形の文字列をキーとし、その言語に必要な各複数形を含むオブジェクトを値とするエントリを定義します。たとえば、チェコ語の翻訳ファイル（`lang/cs.json`）では、0、1、2から4（`few`）、5以上（`other`）に対して、それぞれ別の形式を定義できます。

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
使用できるキーは[Unicode plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)に従います。`zero`、`one`、`two`、`few`、`many`、`other`です。スペイン語の`one`と`other`のように、対象言語で使用するカテゴリだけを含めれば十分ですが、デフォルトのフォールバックとして`other`を常に含めるべきです。

<!-- If you want special wording for an exact number, add a key such as `=0`. This also works for English strings when you define them in `lang/en.json`: -->
特定の数に対して特別な表現を使いたい場合は、`=0`のようなキーを追加します。`lang/en.json`で定義すれば、英語の文字列でも同様に動作します。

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

<!-- Inside a [template](templates.md), you may retrieve translated strings using the `__` function and pass each placeholder's name and value after the text: -->
[template](templates.md)内では、`__`関数を使って翻訳済みの文字列を取得し、テキストの後に各プレースホルダの名前と値を渡すことができます。

```html
<h1>{{__ "Welcome back, :name!" "name" .User.Name}}</h1>
```

<!-- To handle [pluralization](#plurals) inside a template, use the `transChoice` function: -->
テンプレート内で[pluralization](#plurals)を扱うには、`transChoice`関数を使います。

```html
<p>{{transChoice .Count ":count comment" ":count comments"}}</p>
```

<!-- Like other values in a template, the translated text is escaped, so a user's name can't add HTML to the page. -->
テンプレート内の他の値と同様に、翻訳されたテキストはエスケープされるため、ユーザーの名前によってHTMLがページに追加されることはありません。

<!-- To set the `lang` attribute of your page's `<html>` tag, use the `htmlLang` function, which returns the current language in the form HTML expects, such as `pt-BR` for `pt_BR`: -->
ページの`<html>`タグの`lang`属性を設定するには、`htmlLang`関数を使います。この関数は、`pt_BR`に対する`pt-BR`のように、現在の言語をHTMLで想定される形式で返します。

```html
<html lang="{{htmlLang}}">
```

<a name="choosing-the-language-of-a-request"></a>
<!-- ## Choosing the language of a request -->
## Choosing the language of a request

<!-- Every incoming request starts in your configured `APP_LOCALE`. To serve a visitor in a different language, call `lang.WithLocale` before your handler runs, and pass on the context it returns. The locale you choose applies only to the current request, so concurrent requests never interfere with one another. -->
受信するリクエストはすべて、設定された`APP_LOCALE`で開始されます。訪問者に別の言語で応答するには、ハンドラの実行前に`lang.WithLocale`を呼び出し、返されたコンテキストを引き渡します。選択したロケールは現在のリクエストにのみ適用されるため、同時実行されるリクエストが互いに干渉することはありません。

<!-- A common approach is to negotiate the language from the browser's `Accept-Language` header using `r.PreferredLocale()`. This method matches the header against `APP_LOCALE` and the translation files in your `lang` directory, so a browser requesting `es-MX` automatically matches `lang/es.json`. You can apply it to every request by creating a middleware in `locales/locales.go`: -->
一般的な方法は、`r.PreferredLocale()`を使ってブラウザの`Accept-Language`ヘッダから言語をネゴシエートすることです。このメソッドはヘッダを`APP_LOCALE`および`lang`ディレクトリ内の翻訳ファイルと照合するため、`es-MX`を要求するブラウザは自動的に`lang/es.json`に一致します。`locales/locales.go`にミドルウェアを作成することで、これをすべてのリクエストに適用できます。

```go
package locales

import (
	"go.laravel.com/lang"
	"go.laravel.com/web"
)

func Negotiate(r *web.Request, next web.Next) *web.Response {
	return next(r.WithContext(lang.WithLocale(r, r.PreferredLocale())))
}
```

<!-- Then append it to the global middleware in `bootstrap/app.go`, so it runs on every request: -->
次に、すべてのリクエストで実行されるように、`bootstrap/app.go`のグローバルミドルウェアに追加します。

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Global.Append(web.MiddlewareFunc(locales.Negotiate))
},
```

<!-- If your users pick a language in their settings, set that language instead, such as from a `locale` column on your `users` table. A middleware that reads the logged-in user belongs in `m.Web`, after `auth.Session` and before `inertia.Middleware`, instead of in `m.Global`. To read the current language, call `lang.Locale`: -->
ユーザーが設定で言語を選択する場合は、代わりにその言語を設定します。たとえば、`users`テーブルの`locale`カラムから取得できます。ログイン済みユーザーを読み取るミドルウェアは、`m.Global`ではなく、`m.Web`の`auth.Session`の後、`inertia.Middleware`の前に配置します。現在の言語を読み取るには、`lang.Locale`を呼び出します。

```go
locale := lang.Locale(r)
```

<a name="translating-laravels-messages"></a>
<!-- ## Translating Laravel's messages -->
## Translating Laravel's messages

<!-- Laravel includes built-in messages for features like validation errors, failed logins, pagination links, and password reset emails. To publish those strings into a language file for translation, run the `lang:publish` command with the language code: -->
Laravelには、バリデーションエラー、ログイン失敗、ページネーションリンク、パスワードリセットメールなどの機能向けのメッセージが組み込まれています。これらの文字列を翻訳用の言語ファイルに書き出すには、言語コードを指定して`lang:publish`コマンドを実行します。

```shell
laravel lang:publish es
```

<!-- The command adds every message to `lang/es.json` with an empty translation for you to fill in, creating the file if you don't have one. The first time, it also creates `lang/lang.go` and reminds you to [register your translations](#configuration). Until you translate a message, it appears in your fallback language or in English. -->
このコマンドは、すべてのメッセージを空の翻訳とともに`lang/es.json`に追加します。ファイルが存在しない場合は作成します。初回は`lang/lang.go`も作成し、翻訳を登録するように案内します（[register your translations](#configuration)）。メッセージを翻訳するまでは、フォールバック言語または英語で表示されます。

<!-- Run the command again after you upgrade Laravel to add any new messages. It sorts the file alphabetically and never changes the translations you've written. -->
Laravelのアップグレード後にコマンドを再実行すると、新しいメッセージが追加されます。このコマンドはファイルをアルファベット順に並べ替えますが、記入済みの翻訳を変更することはありません。

<a name="validation-messages"></a>
<!-- ## Validation messages -->
## Validation messages

<!-- [Validation](validation.md) error messages are translated through the same JSON files as the rest of your application. Rather than looking up and typing each built-in message template by hand, run `laravel lang:publish <locale>` to populate every built-in validation template in your language file, then fill in the translations: -->
[Validation](validation.md)のエラーメッセージは、アプリケーションの他の部分と同じJSONファイルを通じて翻訳されます。組み込みのメッセージテンプレートを一つずつ調べて手入力する代わりに、`laravel lang:publish <locale>`を実行してすべての組み込みバリデーションテンプレートを言語ファイルに追加し、翻訳を記入します。

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "The :attribute field must be accepted.": "El campo :attribute debe ser aceptado."
}
```

<!-- Any custom messages you write in English with `.Message(...)` or inside a custom rule with `field.Fail(...)` are translated by their English text as well, so the [custom messages and labels](validation.md#custom-messages-and-labels) you define in English work in every language: -->
`.Message(...)`を使用して英語で記述したカスタムメッセージや、カスタムルール内で`field.Fail(...)`を使用して英語で記述したカスタムメッセージも、その英語のテキストに基づいて翻訳されます。そのため、英語で定義した[custom messages and labels](validation.md#custom-messages-and-labels)はどの言語でも機能します。

```go
type StoreUser struct {
	Email string `json:"email"`
}

func (f *StoreUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required.Message("Please enter your :attribute."),
			rule.Email,
		).Label("email address"),
	)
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

<!-- When a validation rule fails, Laravel replaces the `:attribute` placeholder in the error message with the field's display name. By default, that name is derived from the field's identifier in words, such as `"last name"` for a `last_name` field, or whatever custom label you assigned with `.Label("...")` (such as `"email address"`). -->
バリデーションルールが失敗すると、Laravelはエラーメッセージ内の`:attribute`プレースホルダをフィールドの表示名に置き換えます。デフォルトでは、この表示名には、`last_name`フィールドの`"last name"`のようにフィールドの識別子を単語に変換したものか、`.Label("...")`で指定したカスタムラベル（`"email address"`など）が使用されます。

<!-- Without a translation for the field name, a Spanish validation error would still contain the English attribute name (such as `"El campo email address es obligatorio."`). To translate field names too, add each English label as its own key in your JSON file: -->
フィールド名の翻訳がない場合、スペイン語のバリデーションエラーにも英語の属性名が含まれたままになります（`"El campo email address es obligatorio."`など）。フィールド名も翻訳するには、JSONファイルに各英語ラベルをそれぞれキーとして追加します。

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "email address": "correo electrónico",
    "last name": "apellido"
}
```

<!-- Laravel translates the message template and the field label separately before filling in `:attribute`, so a missing email field now reads `"El campo correo electrónico es obligatorio."`. -->
Laravelは`:attribute`を置き換える前に、メッセージテンプレートとフィールドラベルを個別に翻訳します。そのため、emailフィールドが入力されていない場合は、`"El campo correo electrónico es obligatorio."`と表示されるようになります。

<a name="queued-jobs-and-emails"></a>
<!-- ## Queued jobs and emails -->
## Queued jobs and emails

<!-- Emails and notifications are translated into the language of the request that sends them, and a job runs in the language that was current when it was dispatched. This includes the emails Laravel sends, such as [password reset](passwords.md) and [email verification](verification.md) links. -->
メールと通知は送信元のリクエストの言語に翻訳され、ジョブはディスパッチ時に使用されていた言語で実行されます。これには、[password reset](passwords.md)や[email verification](verification.md)のリンクなど、Laravelが送信するメールも含まれます。

<a name="recipient-languages"></a>
<!-- ### Writing in the recipient's language -->
### Writing in the recipient's language

<!-- Laravel allows you to send emails and [notifications](notifications.md) in a locale other than the request's current locale, and preserves that locale when the message is queued. Call `Locale` when sending to switch into the desired language while the mailable or notification is evaluated, then revert back to the request's locale once it finishes: -->
Laravelでは、リクエストの現在のロケールとは異なるロケールでメールや[notifications](notifications.md)を送信できます。また、メッセージをキューに投入した際にもそのロケールは保持されます。送信時に`Locale`を呼び出すと、Mailableまたは通知の評価中は指定した言語に切り替わり、終了後はリクエストのロケールに戻ります。

```go
err := mail.To(&user).
	Locale("es").
	Queue(r, mails.OrderShipped{OrderID: order.ID})

err = notification.Locale("es").
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &user)
```

<!-- Because Laravel switches to the recipient's locale only while building the message, translate your text inside the mailable's template, its `Build` method, or a notification's `Messages` method rather than in the handler that queues it: -->
Laravelが受信者のロケールに切り替えるのはメッセージの作成中のみなので、テキストはキューに投入するハンドラではなく、Mailableのテンプレート、`Build`メソッド、または通知の`Messages`メソッド内で翻訳してください。

```go
import (
	"context"

	"go.laravel.com/lang"
	"go.laravel.com/mail"
)

type OrderShipped struct {
	OrderID int64
}

func (m OrderShipped) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: lang.Get(ctx, "Order #:id has shipped", "id", m.OrderID),
		Text:    lang.Get(ctx, "Your order is on the way."),
	}
}
```

<a name="user-preferred-locales"></a>
<!-- #### User preferred locales -->
#### User preferred locales

<!-- Sometimes applications store each user's preferred locale on their account. Give your `User` model a `PreferredLocale` method so Laravel automatically uses that locale whenever you send mail or a notification to that user: -->
アプリケーションによっては、各ユーザーの優先ロケールをアカウントに保存することがあります。`User`モデルに`PreferredLocale`メソッドを追加すると、そのユーザーにメールや通知を送信する際に、Laravelがそのロケールを自動的に使用するようになります。

```go
// models/user.go
func (u User) PreferredLocale() string {
	return u.Locale
}
```

<!-- Once your model has this method, you no longer need to call `Locale` on each send: -->
モデルにこのメソッドを追加すると、送信のたびに`Locale`を呼び出す必要はなくなります。

```go
err := mail.To(&user).Queue(r, mails.OrderShipped{OrderID: order.ID})
```

<!-- When the method returns an empty string, Laravel uses the locale of the request or job that sends the message. -->
このメソッドが空の文字列を返す場合、Laravelはメッセージを送信するリクエストまたはジョブのロケールを使用します。

<!-- When you notify multiple recipients, each person receives the notification in their own preferred language. When sending a single email to several recipients, Laravel uses their preferred language only if every recipient shares the same locale. -->
複数の受信者に通知する場合、それぞれの受信者に優先言語で通知が届きます。複数の受信者に単一のメールを送信する場合、Laravelはすべての受信者のロケールが同じ場合にのみ、その優先言語を使用します。

<a name="package-translations"></a>
<!-- ## Package translations -->
## Package translations

<!-- A [package](packages.md) may ship its own translation files. Place the package's JSON files in its `lang` directory and register them in its `Register` method, embedded so they are bundled into the compiled binary: -->
[package](packages.md)には独自の翻訳ファイルを同梱できます。パッケージのJSONファイルを`lang`ディレクトリに配置し、コンパイル済みのバイナリに含まれるように埋め込んで、`Register`メソッドで登録します。

```go
//go:embed lang/*.json
var translations embed.FS

func (q *Quotes) Register(app *laravel.Registrar) error {
	files, err := fs.Sub(translations, "lang")
	if err != nil {
		return err
	}
	app.Translations(files)

	return nil
}
```

<!-- When your application's own files translate the same text, your translation wins, so you may change a package's wording without editing the package. -->
アプリケーション独自のファイルで同じテキストを翻訳している場合は、そちらの翻訳が優先されます。そのため、パッケージを編集せずにその文言を変更できます。
