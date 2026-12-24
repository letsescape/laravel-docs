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
## Introduction

> [!NOTE]
> By default, new Laravel applications do not include a `lang` directory. When you are ready to add a language or translate Laravel's built-in messages, create the directory or run the `laravel lang:publish` command.

Laravel's localization features provide a convenient way to retrieve strings in various languages, allowing you to support multiple languages throughout your application, including page text, validation errors, notifications, and emails.

Translation strings are stored in JSON files within your application's `lang` directory. Each language supported by your application has a corresponding JSON file:

```text
lang/
    es.json
    fr.json
```

Each file maps the English text your application shows to its translation. For example, `lang/es.json` defines your Spanish translations:

```json
{
    "Dashboard": "Tablero",
    "Welcome back, :name!": "¡Bienvenido de nuevo, :name!"
}
```

Then you retrieve translated strings with `lang.Get`. Because the English text is also the key, any string without a translation still reads as written in English:

```go
import "go.laravel.com/lang"

title := lang.Get(r, "Dashboard")
```

<a name="configuration"></a>
## Configuration

Your application's default language is `en`. You may change it, and the language Laravel falls back to when a translation is missing, in your `.env` file:

```ini
APP_LOCALE=en
APP_FALLBACK_LOCALE=en
```

Translations are compiled into your application's binary, like your [views](views.md). Embed the files in `lang/lang.go`, which `lang:publish` creates for you:

```go
// lang/lang.go
package lang

import "embed"

//go:embed *.json
var Files embed.FS
```

Then register them with the `Translations` option in `bootstrap/app.go`:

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
## Writing translations

Name each file after its language, such as `es.json`, `fr.json`, or `pt_BR.json` for Brazilian Portuguese. Use the exact English string as the key (including any placeholders and punctuation) and the translated string as the value:

```json
{
    "Dashboard": "Tablero",
    "Your order has shipped.": "Tu pedido ha sido enviado."
}
```

When the current language has no translation for a text, or an empty one, Laravel looks in the language without its region, so `pt_BR` reads `pt.json`, and then in `APP_FALLBACK_LOCALE`. When no file translates the text, Laravel uses the English text as written.

Laravel loads your translation files when the application starts. While [debug mode](configuration.md#debug-mode) is on, Laravel reads them again when you edit them, so you don't need to restart the server. If a file isn't valid, startup fails and prints an error naming the file.

<a name="translating-text"></a>
## Translating text

Pass the [context](context.md) and the English text to `lang.Get` to get it in the current language. In a handler, the context is the request, `r`. In a job, a command, or a mailable, it's the `ctx` that Laravel gives you. This handler flashes a translated status message after saving a profile:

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
### Replacing placeholders

You may define placeholders in your translation strings by prefixing them with a `:`, such as `:name`. When retrieving the translation with `lang.Get`, pass each placeholder's name and value after the text:

```go
greeting := lang.Get(r, "Welcome back, :name!", "name", user.Name)
```

A placeholder written with a capital letter, such as `:Name`, capitalizes the value's first letter, and an all-caps placeholder, such as `:NAME`, capitalizes the entire value:

```go
// "Welcome, Taylor!"
greeting := lang.Get(r, "Welcome, :Name!", "name", "taylor")

// "Welcome, TAYLOR!"
shout := lang.Get(r, "Welcome, :NAME!", "name", "taylor")
```

Translations may reorder placeholders wherever the target language needs them:

```json
{
    ":count items in :folder": "En :folder hay :count elementos"
}
```

<a name="plurals"></a>
### Plurals

Different languages have different rules for pluralizing strings based on a count. To translate a message that depends on a number, pass the count along with the English singular and plural forms to `lang.Choice`. Laravel automatically replaces the `:count` placeholder with the number you provide:

```go
// "1 comment" or "5 comments"...
comments := lang.Choice(r, count, ":count comment", ":count comments")
```

You may pass additional placeholders after the plural text, as with `lang.Get`:

```go
summary := lang.Choice(
	r,
	count,
	":name left :count comment",
	":name left :count comments",
	"name", user.Name,
)
```

In your language's JSON file, define an entry keyed by the English plural string whose value is an object containing each plural form required by that language. For example, a Czech translation file (`lang/cs.json`) might define separate forms for zero, one, two to four (`few`), and five or more (`other`):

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

The available keys follow the [Unicode plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html): `zero`, `one`, `two`, `few`, `many`, and `other`. You only need to include the categories your target language uses, such as `one` and `other` for Spanish, though you should always include `other` as the default fallback.

If you want special wording for an exact number, add a key such as `=0`. This also works for English strings when you define them in `lang/en.json`:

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
### Translating in templates

Inside a [template](templates.md), you may retrieve translated strings using the `__` function and pass each placeholder's name and value after the text:

```html
<h1>{{__ "Welcome back, :name!" "name" .User.Name}}</h1>
```

To handle [pluralization](#plurals) inside a template, use the `transChoice` function:

```html
<p>{{transChoice .Count ":count comment" ":count comments"}}</p>
```

Like other values in a template, the translated text is escaped, so a user's name can't add HTML to the page.

To set the `lang` attribute of your page's `<html>` tag, use the `htmlLang` function, which returns the current language in the form HTML expects, such as `pt-BR` for `pt_BR`:

```html
<html lang="{{htmlLang}}">
```

<a name="choosing-the-language-of-a-request"></a>
## Choosing the language of a request

Every incoming request starts in your configured `APP_LOCALE`. To serve a visitor in a different language, call `lang.WithLocale` before your handler runs, and pass on the context it returns. The locale you choose applies only to the current request, so concurrent requests never interfere with one another.

A common approach is to negotiate the language from the browser's `Accept-Language` header using `r.PreferredLocale()`. This method matches the header against `APP_LOCALE` and the translation files in your `lang` directory, so a browser requesting `es-MX` automatically matches `lang/es.json`. You can apply it to every request by creating a middleware in `locales/locales.go`:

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

Then append it to the global middleware in `bootstrap/app.go`, so it runs on every request:

```go
Middleware: func(m *laravel.Middleware, cfg *config.Config) {
	m.Global.Append(web.MiddlewareFunc(locales.Negotiate))
},
```

If your users pick a language in their settings, set that language instead, such as from a `locale` column on your `users` table. A middleware that reads the logged-in user belongs in `m.Web`, after `auth.Session` and before `inertia.Middleware`, instead of in `m.Global`. To read the current language, call `lang.Locale`:

```go
locale := lang.Locale(r)
```

<a name="translating-laravels-messages"></a>
## Translating Laravel's messages

Laravel includes built-in messages for features like validation errors, failed logins, pagination links, and password reset emails. To publish those strings into a language file for translation, run the `lang:publish` command with the language code:

```shell
laravel lang:publish es
```

The command adds every message to `lang/es.json` with an empty translation for you to fill in, creating the file if you don't have one. The first time, it also creates `lang/lang.go` and reminds you to [register your translations](#configuration). Until you translate a message, it appears in your fallback language or in English.

Run the command again after you upgrade Laravel to add any new messages. It sorts the file alphabetically and never changes the translations you've written.

<a name="validation-messages"></a>
## Validation messages

[Validation](validation.md) error messages are translated through the same JSON files as the rest of your application. Rather than looking up and typing each built-in message template by hand, run `laravel lang:publish <locale>` to populate every built-in validation template in your language file, then fill in the translations:

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "The :attribute field must be accepted.": "El campo :attribute debe ser aceptado."
}
```

Any custom messages you write in English with `.Message(...)` or inside a custom rule with `field.Fail(...)` are translated by their English text as well, so the [custom messages and labels](validation.md#custom-messages-and-labels) you define in English work in every language:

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
### Translating field labels

When a validation rule fails, Laravel replaces the `:attribute` placeholder in the error message with the field's display name. By default, that name is derived from the field's identifier in words, such as `"last name"` for a `last_name` field, or whatever custom label you assigned with `.Label("...")` (such as `"email address"`).

Without a translation for the field name, a Spanish validation error would still contain the English attribute name (such as `"El campo email address es obligatorio."`). To translate field names too, add each English label as its own key in your JSON file:

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "email address": "correo electrónico",
    "last name": "apellido"
}
```

Laravel translates the message template and the field label separately before filling in `:attribute`, so a missing email field now reads `"El campo correo electrónico es obligatorio."`.

<a name="queued-jobs-and-emails"></a>
## Queued jobs and emails

Emails and notifications are translated into the language of the request that sends them, and a job runs in the language that was current when it was dispatched. This includes the emails Laravel sends, such as [password reset](passwords.md) and [email verification](verification.md) links.

<a name="recipient-languages"></a>
### Writing in the recipient's language

Laravel allows you to send emails and [notifications](notifications.md) in a locale other than the request's current locale, and preserves that locale when the message is queued. Call `Locale` when sending to switch into the desired language while the mailable or notification is evaluated, then revert back to the request's locale once it finishes:

```go
err := mail.To(&user).
	Locale("es").
	Queue(r, mails.OrderShipped{OrderID: order.ID})

err = notification.Locale("es").
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &user)
```

Because Laravel switches to the recipient's locale only while building the message, translate your text inside the mailable's template, its `Build` method, or a notification's `Messages` method rather than in the handler that queues it:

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
#### User preferred locales

Sometimes applications store each user's preferred locale on their account. Give your `User` model a `PreferredLocale` method so Laravel automatically uses that locale whenever you send mail or a notification to that user:

```go
// models/user.go
func (u User) PreferredLocale() string {
	return u.Locale
}
```

Once your model has this method, you no longer need to call `Locale` on each send:

```go
err := mail.To(&user).Queue(r, mails.OrderShipped{OrderID: order.ID})
```

When the method returns an empty string, Laravel uses the locale of the request or job that sends the message.

When you notify multiple recipients, each person receives the notification in their own preferred language. When sending a single email to several recipients, Laravel uses their preferred language only if every recipient shares the same locale.

<a name="package-translations"></a>
## Package translations

A [package](packages.md) may ship its own translation files. Place the package's JSON files in its `lang` directory and register them in its `Register` method, embedded so they are bundled into the compiled binary:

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

When your application's own files translate the same text, your translation wins, so you may change a package's wording without editing the package.
