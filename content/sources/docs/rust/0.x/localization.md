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

Then you retrieve translated strings with `lang::get!`. Because the English text is also the key, any string without a translation still reads as written in English:

```rust
use laravel::lang;

let title = lang::get!("Dashboard");
```

<a name="configuration"></a>
## Configuration

Your application's default language is `en`. You may change it, and the language Laravel falls back to when a translation is missing, in your `.env` file:

```ini
APP_LOCALE=en
APP_FALLBACK_LOCALE=en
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

Laravel loads your translation files when the application starts, so restart the server after editing them. If a file isn't valid, startup fails and prints an error naming the file.

Your application reads these files from disk, because they aren't compiled into its binary. When you deploy to your own servers, put the `lang` directory next to the binary. If the directory is missing, your application still starts, but it shows your text in English. To learn more, check out the deployment guide's section on [what goes on the server](deployment.md#what-goes-on-the-server).

<a name="translating-text"></a>
## Translating text

Pass the English text to `lang::get!` to get it in the current language. This handler flashes a translated status message after saving a profile:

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
### Replacing placeholders

You may define placeholders in your translation strings by prefixing them with a `:`, such as `:name`. When retrieving the translation with `lang::get!`, pass each placeholder's value as a named argument:

```rust
let greeting = lang::get!("Welcome back, :name!", name = user.name);
```

A placeholder written with a capital letter, such as `:Name`, capitalizes the value's first letter, and an all-caps placeholder, such as `:NAME`, capitalizes the entire value:

```rust
// "Welcome, Taylor!"
let greeting = lang::get!("Welcome, :Name!", name = "taylor");

// "Welcome, TAYLOR!"
let shout = lang::get!("Welcome, :NAME!", name = "taylor");
```

Translations may reorder placeholders wherever the target language needs them:

```json
{
    ":count items in :folder": "En :folder hay :count elementos"
}
```

<a name="plurals"></a>
### Plurals

Different languages have different rules for pluralizing strings based on a count. To translate a message that depends on a number, pass the count along with the English singular and plural forms to `lang::choice!`. Laravel automatically replaces the `:count` placeholder with the number you provide:

```rust
// "1 comment" or "5 comments"...
let comments = lang::choice!(count, ":count comment", ":count comments");
```

You may pass additional named placeholders after the plural text, as with `lang::get!`:

```rust
let summary = lang::choice!(
    count,
    ":name left :count comment",
    ":name left :count comments",
    name = user.name,
);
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

Inside a [template](templates.md), you may retrieve translated strings using the `__` function and pass any placeholder values as named arguments:

```html
<h1>{{ __("Welcome back, :name!", name=user.name) }}</h1>
```

To handle [pluralization](#plurals) inside a template, use the `trans_choice` function:

```html
<p>{{ trans_choice(count, ":count comment", ":count comments") }}</p>
```

Like other values in a template, the translated text is escaped, so a user's name can't add HTML to the page.

<a name="choosing-the-language-of-a-request"></a>
## Choosing the language of a request

Every incoming request starts in your configured `APP_LOCALE`. To serve a visitor in a different language, call `lang::set_locale` before your handler runs. The locale you set applies only to the current request, so concurrent requests never interfere with one another.

A common approach is to negotiate the language from the browser's `Accept-Language` header using `request.preferred_locale()`. This method matches the header against `APP_LOCALE` and the translation files in your `lang` directory, so a browser requesting `es-MX` automatically matches `lang/es.json`. You can apply it to every request by creating a middleware in `src/http/middleware/localize.rs`:

```rust
use laravel::http::{Next, Request, Response, middleware};
use laravel::lang;

#[middleware]
pub async fn localize(request: Request, next: Next) -> Response {
    lang::set_locale(request.preferred_locale());

    next.run(request).await
}
```

Then append it to the global middleware in `src/app.rs`, so it runs on every request:

```rust
.with_middleware(|middleware, _| {
    middleware.append(localize);
})
```

If your users pick a language in their settings, set that language instead, such as from a `locale` column on your `users` table. To read the current language, such as for the `lang` attribute of your page's `<html>` tag, call `lang::locale()`:

```rust
let locale = lang::locale();
```

<a name="translating-laravels-messages"></a>
## Translating Laravel's messages

Laravel includes built-in messages for features like validation errors, failed logins, pagination links, and password reset emails. To publish those strings into a language file for translation, run the `lang:publish` command with the language code:

```shell
laravel lang:publish es
```

The command adds every message to `lang/es.json` with an empty translation for you to fill in, creating the file if you don't have one. Until you translate a message, it appears in your fallback language or in English.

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

Any custom messages you write in English with `.message(...)` or inside a custom rule with `field.reject(...)` are translated by their English text as well, so the [custom messages and labels](validation.md#custom-messages-and-labels) you define in English work in every language:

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
### Translating field labels

When a validation rule fails, Laravel replaces the `:attribute` placeholder in the error message with the field's display name. By default, that name is derived from the field's identifier in words, such as `"last name"` for a `last_name` field, or whatever custom label you assigned with `label = "..."` (such as `"email address"`).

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

Laravel allows you to send emails and [notifications](notifications.md) in a locale other than the request's current locale, and preserves that locale when the message is queued. Chain the `locale` method when sending to switch into the desired language while the mailable or notification is evaluated, then revert back to the request's locale once it finishes:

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

Because Laravel switches to the recipient's locale only while building the message, translate your text inside the mailable's template, its `build` method, or a notification's channel methods (such as `to_mail` and `to_sms`) rather than in the handler that queues it:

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
#### User preferred locales

Sometimes applications store each user's preferred locale on their account. Attach that locale when converting a user into a mail `Address` so Laravel automatically uses it whenever you send mail to that user:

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

Once `with_locale` is set on the user's `Address`, you no longer need to call `locale` on each send:

```rust
mail::to(&user)
    .queue(OrderShipped { order_id: order.id })
    .await?;
```

Notifications use the locale from the `Address` returned by `mail_address` for email channels. For other channels such as SMS, implement `preferred_locale` on the channel's recipient trait:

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

When you notify multiple recipients, each person receives the notification in their own preferred language. When sending a single email to several recipients, Laravel uses their preferred language only if every recipient shares the same locale.

<a name="mail-subjects"></a>
### Mail subjects

Subjects defined in a mailable's `#[mail(subject = "...")]` attribute are translated automatically. Add the subject string to your JSON file exactly as written, including any braced placeholders:

```json
{
    "Order #{order_id} has shipped": "El pedido #{order_id} ha sido enviado"
}
```

A mailable may also [build its subject in a method](mail.md#writing-mailables), which runs in the email's language, so you can call `lang::get!` and `lang::choice!` there.

<a name="package-translations"></a>
## Package translations

A [package](packages.md) may ship its own translation files. Place the package's JSON files in its `lang` directory and register them in its service provider using `laravel::embed!` so they are bundled into the compiled binary:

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

When your application's own files translate the same text, your translation wins, so you may change a package's wording without editing the package.
