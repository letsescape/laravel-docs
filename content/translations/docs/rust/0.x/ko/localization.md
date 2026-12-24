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
> 기본적으로 새 Laravel 애플리케이션에는 `lang` 디렉터리가 포함되어 있지 않습니다. 언어를 추가하거나 Laravel의 기본 제공 메시지를 번역할 준비가 되면 디렉터리를 생성하거나 `laravel lang:publish` 명령어를 실행합니다.

<!-- Laravel's localization features provide a convenient way to retrieve strings in various languages, allowing you to support multiple languages throughout your application, including page text, validation errors, notifications, and emails. -->
Laravel의 현지화 기능은 다양한 언어의 문자열을 편리하게 가져오는 방법을 제공하므로 페이지 텍스트, 유효성 검증 오류, 알림, 이메일 등 애플리케이션 전반에서 여러 언어를 지원할 수 있습니다.

<!-- Translation strings are stored in JSON files within your application's `lang` directory. Each language supported by your application has a corresponding JSON file: -->
번역 문자열은 애플리케이션의 `lang` 디렉터리 안에 있는 JSON 파일에 저장됩니다. 애플리케이션에서 지원하는 각 언어에는 해당하는 JSON 파일이 있습니다:

```text
lang/
    es.json
    fr.json
```

<!-- Each file maps the English text your application shows to its translation. For example, `lang/es.json` defines your Spanish translations: -->
각 파일은 애플리케이션에 표시되는 영어 텍스트를 번역문에 매핑합니다. 예를 들어 `lang/es.json`은 스페인어 번역을 정의합니다:

```json
{
    "Dashboard": "Tablero",
    "Welcome back, :name!": "¡Bienvenido de nuevo, :name!"
}
```

<!-- Then you retrieve translated strings with `lang::get!`. Because the English text is also the key, any string without a translation still reads as written in English: -->
그런 다음 `lang::get!`으로 번역된 문자열을 가져옵니다. 영어 텍스트가 키이기도 하므로 번역이 없는 문자열은 작성된 영어 그대로 표시됩니다:

```rust
use laravel::lang;

let title = lang::get!("Dashboard");
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application's default language is `en`. You may change it, and the language Laravel falls back to when a translation is missing, in your `.env` file: -->
애플리케이션의 기본 언어는 `en`입니다. `.env` 파일에서 기본 언어와 번역이 없을 때 Laravel이 대체 언어로 사용하는 언어를 변경할 수 있습니다:

```ini
APP_LOCALE=en
APP_FALLBACK_LOCALE=en
```

<a name="writing-translations"></a>
<!-- ## Writing translations -->
## Writing translations

<!-- Name each file after its language, such as `es.json`, `fr.json`, or `pt_BR.json` for Brazilian Portuguese. Use the exact English string as the key (including any placeholders and punctuation) and the translated string as the value: -->
각 파일의 이름을 해당 언어에 따라 지정합니다. 예를 들어 `es.json`, `fr.json` 또는 브라질 포르투갈어를 나타내는 `pt_BR.json`를 사용합니다. 정확한 영어 문자열을 플레이스홀더와 문장 부호를 포함하여 키로 사용하고, 번역된 문자열을 값으로 사용합니다:

```json
{
    "Dashboard": "Tablero",
    "Your order has shipped.": "Tu pedido ha sido enviado."
}
```

<!-- When the current language has no translation for a text, or an empty one, Laravel looks in the language without its region, so `pt_BR` reads `pt.json`, and then in `APP_FALLBACK_LOCALE`. When no file translates the text, Laravel uses the English text as written. -->
현재 언어에 해당 텍스트의 번역이 없거나 번역이 비어 있으면 Laravel은 지역이 없는 언어에서 먼저 찾습니다. 따라서 `pt_BR`의 경우 `pt.json`을 읽은 다음 `APP_FALLBACK_LOCALE`에서 찾습니다. 어떤 파일에도 해당 텍스트의 번역이 없으면 Laravel은 작성된 영어 텍스트를 그대로 사용합니다.

<!-- Laravel loads your translation files when the application starts, so restart the server after editing them. If a file isn't valid, startup fails and prints an error naming the file. -->
Laravel은 애플리케이션이 시작될 때 번역 파일을 로드하므로 파일을 수정한 후에는 서버를 다시 시작해야 합니다. 파일이 유효하지 않으면 시작에 실패하고 해당 파일의 이름이 포함된 오류가 출력됩니다.

<!-- Your application reads these files from disk, because they aren't compiled into its binary. When you deploy to your own servers, put the `lang` directory next to the binary. If the directory is missing, your application still starts, but it shows your text in English. To learn more, check out the deployment guide's section on [what goes on the server](deployment.md#what-goes-on-the-server). -->
이 파일들은 바이너리에 컴파일되지 않으므로 애플리케이션이 디스크에서 읽습니다. 자체 서버에 배포할 때는 `lang` 디렉터리를 바이너리 옆에 배치합니다. 디렉터리가 없어도 애플리케이션은 시작되지만 텍스트가 영어로 표시됩니다. 자세한 내용은 배포 가이드의 [what goes on the server](deployment.md#what-goes-on-the-server) 섹션을 참고하세요.

<a name="translating-text"></a>
<!-- ## Translating text -->
## Translating text

<!-- Pass the English text to `lang::get!` to get it in the current language. This handler flashes a translated status message after saving a profile: -->
영어 텍스트를 `lang::get!`에 전달하면 현재 언어로 번역된 텍스트를 가져옵니다. 다음 핸들러는 프로필을 저장한 후 번역된 상태 메시지를 플래시합니다:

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
번역 문자열에서 `:name`처럼 이름 앞에 `:`를 붙여 플레이스홀더를 정의할 수 있습니다. `lang::get!`로 번역을 가져올 때 각 플레이스홀더의 값을 명명된 인수로 전달합니다:

```rust
let greeting = lang::get!("Welcome back, :name!", name = user.name);
```

<!-- A placeholder written with a capital letter, such as `:Name`, capitalizes the value's first letter, and an all-caps placeholder, such as `:NAME`, capitalizes the entire value: -->
`:Name`처럼 첫 글자가 대문자인 플레이스홀더는 값의 첫 글자를 대문자로 바꾸고, `:NAME`처럼 모두 대문자인 플레이스홀더는 값 전체를 대문자로 바꿉니다:

```rust
// "Welcome, Taylor!"
let greeting = lang::get!("Welcome, :Name!", name = "taylor");

// "Welcome, TAYLOR!"
let shout = lang::get!("Welcome, :NAME!", name = "taylor");
```

<!-- Translations may reorder placeholders wherever the target language needs them: -->
번역에서는 대상 언어에 필요한 위치로 플레이스홀더의 순서를 바꿀 수 있습니다:

```json
{
    ":count items in :folder": "En :folder hay :count elementos"
}
```

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

<!-- Different languages have different rules for pluralizing strings based on a count. To translate a message that depends on a number, pass the count along with the English singular and plural forms to `lang::choice!`. Laravel automatically replaces the `:count` placeholder with the number you provide: -->
수량에 따라 문자열을 복수형으로 만드는 규칙은 언어마다 다릅니다. 숫자에 따라 달라지는 메시지를 번역하려면 수량과 영어 단수형 및 복수형을 `lang::choice!`에 전달합니다. Laravel은 `:count` 플레이스홀더를 전달한 숫자로 자동으로 바꿉니다:

```rust
// "1 comment" or "5 comments"...
let comments = lang::choice!(count, ":count comment", ":count comments");
```

<!-- You may pass additional named placeholders after the plural text, as with `lang::get!`: -->
`lang::get!`에서와 마찬가지로 복수형 텍스트 뒤에 추가 명명된 플레이스홀더를 전달할 수 있습니다:

```rust
let summary = lang::choice!(
    count,
    ":name left :count comment",
    ":name left :count comments",
    name = user.name,
);
```

<!-- In your language's JSON file, define an entry keyed by the English plural string whose value is an object containing each plural form required by that language. For example, a Czech translation file (`lang/cs.json`) might define separate forms for zero, one, two to four (`few`), and five or more (`other`): -->
해당 언어의 JSON 파일에 영어 복수형 문자열을 키로 하고, 해당 언어에 필요한 각 복수형을 포함하는 객체를 값으로 하는 항목을 정의합니다. 예를 들어 체코어 번역 파일(`lang/cs.json`)에서는 0개, 1개, 2~4개(`few`), 5개 이상(`other`)에 대해 각각 별도의 형태를 정의할 수 있습니다:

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
사용 가능한 키는 [Unicode plural categories](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)에 따릅니다: `zero`, `one`, `two`, `few`, `many`, `other`. 스페인어의 `one`과 `other`처럼 대상 언어에서 사용하는 범주만 포함하면 되지만, 기본 대체값인 `other`는 항상 포함해야 합니다.

<!-- If you want special wording for an exact number, add a key such as `=0`. This also works for English strings when you define them in `lang/en.json`: -->
정확히 일치하는 숫자에 대해 특별한 표현을 사용하려면 `=0`과 같은 키를 추가합니다. `lang/en.json`에 정의하면 영어 문자열에도 이 방식이 적용됩니다:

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
템플릿([template](templates.md)) 안에서는 `__` 함수를 사용해 번역된 문자열을 가져오고 플레이스홀더 값을 명명된 인수로 전달할 수 있습니다:

```html
<h1>{{ __("Welcome back, :name!", name=user.name) }}</h1>
```

<!-- To handle [pluralization](#plurals) inside a template, use the `trans_choice` function: -->
템플릿 안에서 복수형 처리([pluralization](#plurals))를 하려면 `trans_choice` 함수를 사용합니다:

```html
<p>{{ trans_choice(count, ":count comment", ":count comments") }}</p>
```

<!-- Like other values in a template, the translated text is escaped, so a user's name can't add HTML to the page. -->
템플릿의 다른 값과 마찬가지로 번역된 텍스트도 이스케이프되므로, 사용자 이름을 통해 페이지에 HTML이 추가될 수 없습니다.

<a name="choosing-the-language-of-a-request"></a>
<!-- ## Choosing the language of a request -->
## Choosing the language of a request

<!-- Every incoming request starts in your configured `APP_LOCALE`. To serve a visitor in a different language, call `lang::set_locale` before your handler runs. The locale you set applies only to the current request, so concurrent requests never interfere with one another. -->
들어오는 모든 요청은 설정된 `APP_LOCALE`에서 시작합니다. 방문자에게 다른 언어로 응답하려면 핸들러가 실행되기 전에 `lang::set_locale`을 호출합니다. 설정한 로캘은 현재 요청에만 적용되므로 동시에 처리되는 요청끼리 서로 영향을 주지 않습니다.

<!-- A common approach is to negotiate the language from the browser's `Accept-Language` header using `request.preferred_locale()`. This method matches the header against `APP_LOCALE` and the translation files in your `lang` directory, so a browser requesting `es-MX` automatically matches `lang/es.json`. You can apply it to every request by creating a middleware in `src/http/middleware/localize.rs`: -->
일반적으로 `request.preferred_locale()`을 사용해 브라우저의 `Accept-Language` 헤더에서 언어를 협상합니다. 이 메서드는 헤더를 `APP_LOCALE` 및 `lang` 디렉터리의 번역 파일과 대조하므로, `es-MX`를 요청하는 브라우저는 자동으로 `lang/es.json`와 일치합니다. `src/http/middleware/localize.rs`에 미들웨어를 생성하여 모든 요청에 적용할 수 있습니다:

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
그런 다음 `src/app.rs`의 전역 미들웨어에 추가하여 모든 요청에서 실행되도록 합니다:

```rust
.with_middleware(|middleware, _| {
    middleware.append(localize);
})
```

<!-- If your users pick a language in their settings, set that language instead, such as from a `locale` column on your `users` table. To read the current language, such as for the `lang` attribute of your page's `<html>` tag, call `lang::locale()`: -->
사용자가 설정에서 언어를 선택한다면 `users` 테이블의 `locale` 컬럼 등에서 해당 언어를 가져와 설정합니다. 페이지의 `<html>` 태그에 있는 `lang` 속성 등에 사용할 현재 언어를 읽으려면 `lang::locale()`를 호출합니다:

```rust
let locale = lang::locale();
```

<a name="translating-laravels-messages"></a>
<!-- ## Translating Laravel's messages -->
## Translating Laravel's messages

<!-- Laravel includes built-in messages for features like validation errors, failed logins, pagination links, and password reset emails. To publish those strings into a language file for translation, run the `lang:publish` command with the language code: -->
Laravel에는 유효성 검증 오류, 로그인 실패, 페이지네이션 링크, 비밀번호 재설정 이메일 등의 기능에 사용할 메시지가 내장되어 있습니다. 번역할 수 있도록 이러한 문자열을 언어 파일에 게시하려면 언어 코드와 함께 `lang:publish` 명령어를 실행합니다:

```shell
laravel lang:publish es
```

<!-- The command adds every message to `lang/es.json` with an empty translation for you to fill in, creating the file if you don't have one. Until you translate a message, it appears in your fallback language or in English. -->
이 명령어는 모든 메시지를 `lang/es.json`에 추가하고 직접 채울 수 있도록 번역을 비워 둡니다. 파일이 없으면 새로 생성합니다. 메시지를 번역하기 전까지는 대체 언어나 영어로 표시됩니다.

<!-- Run the command again after you upgrade Laravel to add any new messages. It sorts the file alphabetically and never changes the translations you've written. -->
Laravel을 업그레이드한 후 명령어를 다시 실행하면 새로 추가된 메시지를 가져옵니다. 이 명령어는 파일을 알파벳순으로 정렬하며 작성한 번역은 변경하지 않습니다.

<a name="validation-messages"></a>
<!-- ## Validation messages -->
## Validation messages

<!-- [Validation](validation.md) error messages are translated through the same JSON files as the rest of your application. Rather than looking up and typing each built-in message template by hand, run `laravel lang:publish <locale>` to populate every built-in validation template in your language file, then fill in the translations: -->
[Validation](validation.md) 오류 메시지는 애플리케이션의 나머지 부분과 동일한 JSON 파일을 통해 번역합니다. 내장 메시지 템플릿을 일일이 찾아서 입력하는 대신 `laravel lang:publish <locale>`을 실행하여 언어 파일에 모든 내장 유효성 검증 템플릿을 채운 다음 번역을 입력합니다:

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "The :attribute field must be accepted.": "El campo :attribute debe ser aceptado."
}
```

<!-- Any custom messages you write in English with `.message(...)` or inside a custom rule with `field.reject(...)` are translated by their English text as well, so the [custom messages and labels](validation.md#custom-messages-and-labels) you define in English work in every language: -->
`.message(...)` 또는 사용자 정의 규칙 내에서 `field.reject(...)`로 영어로 작성한 사용자 정의 메시지도 영어 텍스트를 기준으로 번역되므로, 영어로 정의한 [custom messages and labels](validation.md#custom-messages-and-labels)이 모든 언어에서 작동합니다:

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
유효성 검증 규칙이 실패하면 Laravel은 오류 메시지의 `:attribute` 플레이스홀더를 필드의 표시 이름으로 바꿉니다. 기본적으로 이 이름은 `last_name` 필드에 대한 `"last name"`처럼 필드 식별자를 단어로 풀어 만든 이름이거나, `label = "..."`로 지정한 사용자 정의 레이블(예: `"email address"`)입니다.

<!-- Without a translation for the field name, a Spanish validation error would still contain the English attribute name (such as `"El campo email address es obligatorio."`). To translate field names too, add each English label as its own key in your JSON file: -->
필드 이름의 번역이 없으면 스페인어 유효성 검증 오류에도 영어 속성 이름이 그대로 포함됩니다(예: `"El campo email address es obligatorio."`). 필드 이름도 번역하려면 JSON 파일에 각 영어 레이블을 별도의 키로 추가합니다:

```json
{
    "The :attribute field is required.": "El campo :attribute es obligatorio.",
    "email address": "correo electrónico",
    "last name": "apellido"
}
```

<!-- Laravel translates the message template and the field label separately before filling in `:attribute`, so a missing email field now reads `"El campo correo electrónico es obligatorio."`. -->
Laravel은 `:attribute`를 채우기 전에 메시지 템플릿과 필드 레이블을 각각 번역하므로, 이제 email 필드가 누락되면 `"El campo correo electrónico es obligatorio."`로 표시됩니다.

<a name="queued-jobs-and-emails"></a>
<!-- ## Queued jobs and emails -->
## Queued jobs and emails

<!-- Emails and notifications are translated into the language of the request that sends them, and a job runs in the language that was current when it was dispatched. This includes the emails Laravel sends, such as [password reset](passwords.md) and [email verification](verification.md) links. -->
이메일과 알림은 이를 보내는 요청의 언어로 번역되며, 잡은 디스패치될 당시의 언어로 실행됩니다. 여기에는 [password reset](passwords.md) 및 [email verification](verification.md) 링크처럼 Laravel이 보내는 이메일도 포함됩니다.

<a name="recipient-languages"></a>
<!-- ### Writing in the recipient's language -->
### Writing in the recipient's language

<!-- Laravel allows you to send emails and [notifications](notifications.md) in a locale other than the request's current locale, and preserves that locale when the message is queued. Chain the `locale` method when sending to switch into the desired language while the mailable or notification is evaluated, then revert back to the request's locale once it finishes: -->
Laravel에서는 요청의 현재 로케일과 다른 로케일로 이메일과 [notifications](notifications.md)을 보낼 수 있으며, 메시지가 큐에 들어가도 해당 로케일이 유지됩니다. 전송할 때 `locale` 메서드를 체이닝하면 메일 또는 알림을 평가하는 동안 원하는 언어로 전환하고, 완료되면 요청의 로케일로 되돌립니다:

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
Laravel은 메시지를 생성하는 동안에만 수신자의 로케일로 전환하므로, 메시지를 큐에 넣는 핸들러가 아니라 메일의 템플릿이나 `build` 메서드 또는 알림의 채널 메서드(예: `to_mail` 및 `to_sms`) 안에서 텍스트를 번역합니다:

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
애플리케이션에서 각 사용자가 선호하는 로케일을 계정에 저장하는 경우가 있습니다. 사용자를 메일 `Address`로 변환할 때 해당 로케일을 지정하면, Laravel이 그 사용자에게 메일을 보낼 때마다 자동으로 해당 로케일을 사용합니다:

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
사용자의 `Address`에 `with_locale`을 설정하면 더 이상 전송할 때마다 `locale`을 호출할 필요가 없습니다:

```rust
mail::to(&user)
    .queue(OrderShipped { order_id: order.id })
    .await?;
```

<!-- Notifications use the locale from the `Address` returned by `mail_address` for email channels. For other channels such as SMS, implement `preferred_locale` on the channel's recipient trait: -->
알림은 이메일 채널에서 `mail_address`가 반환하는 `Address`의 로케일을 사용합니다. SMS와 같은 다른 채널에서는 해당 채널의 수신자 트레이트에 `preferred_locale`을 구현합니다:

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
여러 수신자에게 알림을 보내면 각 수신자는 자신이 선호하는 언어로 알림을 받습니다. 여러 수신자에게 이메일 한 통을 보낼 때는 모든 수신자의 로캘이 같은 경우에만 Laravel이 해당 언어를 사용합니다.

<a name="mail-subjects"></a>
<!-- ### Mail subjects -->
### Mail subjects

<!-- Subjects defined in a mailable's `#[mail(subject = "...")]` attribute are translated automatically. Add the subject string to your JSON file exactly as written, including any braced placeholders: -->
Mailable의 `#[mail(subject = "...")]` 속성에 정의된 제목은 자동으로 번역됩니다. 중괄호로 묶인 플레이스홀더를 포함하여 제목 문자열을 작성된 그대로 JSON 파일에 추가합니다:

```json
{
    "Order #{order_id} has shipped": "El pedido #{order_id} ha sido enviado"
}
```

<!-- A mailable may also [build its subject in a method](mail.md#writing-mailables), which runs in the email's language, so you can call `lang::get!` and `lang::choice!` there. -->
Mailable은 메서드에서 제목을 생성할 수도 있습니다([build its subject in a method](mail.md#writing-mailables)). 이 메서드는 이메일의 언어로 실행되므로 여기에서 `lang::get!`과 `lang::choice!`를 호출할 수 있습니다.

<a name="package-translations"></a>
<!-- ## Package translations -->
## Package translations

<!-- A [package](packages.md) may ship its own translation files. Place the package's JSON files in its `lang` directory and register them in its service provider using `laravel::embed!` so they are bundled into the compiled binary: -->
[package](packages.md)에는 자체 번역 파일이 포함될 수 있습니다. 패키지의 JSON 파일을 `lang` 디렉터리에 배치하고 서비스 프로바이더에서 `laravel::embed!`를 사용해 등록하면 컴파일된 바이너리에 함께 포함됩니다:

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
애플리케이션 자체 파일에서 같은 텍스트를 번역하면 해당 번역이 우선하므로, 패키지를 수정하지 않고도 패키지의 문구를 변경할 수 있습니다.
