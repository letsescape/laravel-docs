<!-- # Mail -->
# Mail

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
    - [Defining your own mailers](#defining-your-own-mailers)
- [Writing mailables](#writing-mailables)
    - [Building the message yourself](#building-the-message-yourself)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout](#customizing-the-layout)
    - [Customizing the components](#customizing-the-components)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sending transactional email such as order confirmations and password resets should be clean and predictable. With `laravel::mail`, you represent each type of email as a mailable struct whose fields populate an email [view](views.md), and deliver it through Resend, Amazon SES, or a custom transport. -->
주문 확인이나 비밀번호 재설정 같은 트랜잭션 메일은 일관된 방식으로 보낼 수 있어야 합니다. `laravel::mail`에서는 메일 종류마다 mailable 구조체를 정의합니다. 구조체의 필드로 메일 [view](views.md)를 채우고 Resend, Amazon SES 또는 직접 작성한 전송기를 통해 보냅니다.

<!-- Laravel does not bundle an SMTP transport out of the box, though applications and packages may add one by [writing a custom transport](#writing-a-transport). -->
Laravel은 SMTP 전송기를 기본 제공하지 않습니다. 애플리케이션이나 패키지에서 [writing a custom transport](#writing-a-transport) 방식으로 추가할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. To get started, set these variables in `.env`: -->
메일 설정에서 기본 메일러, 발신자, 사용할 메일러를 지정합니다. 먼저 `.env`에 다음 변수를 설정하세요.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't set its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The default queue connection and queue |
| `MAIL_TRIES`, `MAIL_BACKOFF` | How many times a worker tries each [queued email](#queueing-mail), and the seconds between tries, separated by commas | `3` and `10,60` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
-->
| 변수 | 설정 대상 | 기본값 |
| --- | --- | --- |
| `MAIL_MAILER` | 기본 메일러 | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 발신자를 직접 설정하지 않은 모든 이메일의 발신자 | `hello@example.com`, 이름은 `APP_NAME`을 따름 |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail)이 들어갈 위치 | 기본 큐 연결과 큐 |
| `MAIL_TRIES`, `MAIL_BACKOFF` | 워커가 각 [queued email](#queueing-mail)을 시도하는 횟수와 시도 사이의 간격(초). 간격은 쉼표로 구분 | `3` 및 `10,60` |
| `MAIL_LOGO_URL` | [email header](#mail-views)에 표시할 이미지 | 없음. 따라서 헤더에 `APP_NAME`이 표시됨 |

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- Each mailer sends email through a transport: -->
각 메일러는 전송기를 통해 메일을 보냅니다.

<!--
| Transport | Description |
| --- | --- |
| `resend` | Sends through [Resend's API](#resend). |
| `ses` | Sends through [Amazon SES](#amazon-ses). Requires the `ses` feature. |
| `log` | Writes each email to the application log instead of sending. |
| `failover` | Tries mailers in order until one succeeds when [failing over](#failing-over). |
-->
| 전송 방식 | 설명 |
| --- | --- |
| `resend` | [Resend's API](#resend)을 통해 전송합니다. |
| `ses` | [Amazon SES](#amazon-ses)을 통해 전송합니다. `ses` 기능이 필요합니다. |
| `log` | 각 이메일을 전송하는 대신 애플리케이션 로그에 기록합니다. |
| `failover` | [failing over](#failing-over)일 때 하나가 성공할 때까지 메일러를 순서대로 시도합니다. |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, subject, and plain-text body at `info`, and the HTML body at `debug`, so you can read what your application would have sent. -->
`log` 메일러가 기본값이므로 새 애플리케이션은 제공업체를 선택하기 전까지 아무것도 전송하지 않습니다. 로컬 개발에서는 이 메일러를 그대로 사용하세요. 각 이메일의 발신자, 수신자, 제목, 일반 텍스트 본문은 `info` 수준으로, HTML 본문은 `debug` 수준으로 기록하므로 애플리케이션이 전송했을 내용을 읽어 볼 수 있습니다.

<!-- To send one email through a mailer other than the default (like the `ses` mailer), start with `mail::mailer` instead of `mail::to`: -->
기본 메일러가 아닌 다른 메일러(예: `ses` 메일러)를 통해 이메일 한 통을 보내려면 `mail::to` 대신 `mail::mailer`로 시작하세요:

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_API_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)는 API 키만 있으면 되고 Cargo 기능이 필요 없습니다. `log` 메일러에서 실제 발송으로 전환하는 가장 간단한 방법입니다. `RESEND_API_KEY`에 API 키를 지정하고 메일러를 선택하세요.

```ini
MAIL_MAILER=resend
RESEND_API_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads: -->
Resend는 메일 디자인을 호스팅 템플릿으로 저장하고 수신자가 주제별로 구독을 해지하게 할 수 있습니다. `with`는 `resend` 전송기에서만 읽는 옵션을 추가합니다.

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(
        resend::Template::new("welcome")
            .variable("CTA_LINK", "https://acme.test/start"),
    );

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

<!-- A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend 템플릿이 본문을 제공하므로 첫 메시지에는 `view`, `html`, `text`가 없습니다. 다른 전송기는 Resend 옵션을 무시합니다. 따라서 SES로 이 템플릿 메일을 보내면 전송할 본문이 없어 실패합니다.

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send mail through Amazon SES, enable Laravel's `ses` Cargo feature: -->
Amazon SES를 통해 메일을 보내려면 Laravel의 `ses` Cargo 기능을 활성화합니다:

```shell
cargo add laravel-rust --features ses
```

<!-- The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, like a server's IAM role. If you verified your domain in a different region from `AWS_DEFAULT_REGION`, set `SES_REGION` to that region. You may also set `SES_CONFIGURATION_SET` to use a configuration set for every email: -->
`ses` 메일러는 `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`을 읽습니다. 이 값들이 없으면 서버의 IAM 역할과 같은 AWS SDK의 기본값을 사용합니다. `AWS_DEFAULT_REGION`과 다른 리전에서 도메인을 확인했다면 `SES_REGION`을 해당 리전으로 설정합니다. 모든 이메일에 구성 세트를 사용하도록 `SES_CONFIGURATION_SET`을 설정할 수도 있습니다:

```ini
MAIL_MAILER=ses
SES_REGION=eu-west-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The built-in `failover` mailer tries `resend`, then `ses`, and logs a warning when one fails before moving on to the next. To use it, select it as your default mailer: -->
프로바이더에 장애가 나면 장애 조치 메일러가 예비 메일러로 보냅니다. 기본 제공 `failover` 메일러는 `resend`, `ses` 순서로 시도하며, 실패하면 경고를 기록하고 다음 메일러로 넘어갑니다. 사용하려면 기본 메일러로 선택하세요.

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, [define your own](#defining-your-own-mailers) `failover` mailer: -->
다른 순서나 다른 메일러 조합으로 장애 조치를 수행하려면 [define your own](#defining-your-own-mailers) 방법으로 `failover` 메일러를 구성하세요.

```rust
mail.add_mailer("failover", MailerConfig::failover(["ses", "resend"]));
```

<a name="defining-your-own-mailers"></a>
<!-- ### Defining your own mailers -->
### Defining your own mailers

<!-- When you need another mailer beyond the defaults, such as a second Resend account for marketing email, create a `src/config/mail.rs` [configuration file](configuration.md#config-files). Start from `Mail::from_env`, which already includes the mailers above, and add yours: -->
마케팅용 두 번째 Resend 계정처럼 추가 메일러가 필요하면 `src/config/mail.rs`에 [configuration file](configuration.md#config-files)을 만드세요. 앞서 소개한 메일러가 포함된 `Mail::from_env`에서 시작해 메일러를 추가합니다.

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, Resend};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("marketing", Resend::new(env.require::<String>("RESEND_MARKETING_KEY")));

    mail
}
```

<!-- Then add the file to `src/config/mod.rs`: -->
그런 다음 이 파일을 `src/config/mod.rs`에 추가하세요.

```rust
mod mail;
```

<!-- You may then send through the mailer by name: `mail::mailer("marketing")`. -->
그런 다음 이름으로 메일러를 지정하여 전송할 수 있습니다: `mail::mailer("marketing")`.

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a struct representing one kind of email, typically placed in `src/mail.rs`. Derive `Mailable` to expose its fields directly to its email view. For example, suppose your application has an `Order` [model](models.md): -->
mailable은 한 종류의 메일을 나타내는 구조체로, 일반적으로 `src/mail.rs`에 둡니다. `Mailable`을 파생하면 메일 뷰에서 필드를 직접 사용할 수 있습니다. 예를 들어 애플리케이션에 `Order` [model](models.md)이 있다고 가정합니다.

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name (`{{ order.id }}`), so each field's type must implement `Serialize`. -->
이메일의 뷰 이름은 구조체 이름을 케밥 케이스로 변환한 것이므로 `OrderShipped`는 `resources/views/mail/order-shipped.html`를 렌더링합니다. 뷰는 각 필드를 이름으로 읽으므로(`{{ order.id }}`), 각 필드의 타입은 `Serialize`를 구현해야 합니다.

<!-- By default, `#[derive(Mailable)]` renders that view as the email's HTML body and automatically generates a matching [plain-text version](#plain-text-versions) from it, ensuring mail clients and spam filters receive both formats without you having to maintain two separate templates. -->
기본적으로 `#[derive(Mailable)]`는 해당 뷰를 이메일의 HTML 본문으로 렌더링하고, 이를 바탕으로 일치하는 [plain-text version](#plain-text-versions)을 자동으로 생성합니다. 따라서 별도의 템플릿 두 개를 유지 관리하지 않아도 메일 클라이언트와 스팸 필터가 두 형식을 모두 받게 됩니다.

<!-- You can customize the subject, HTML view, and plain-text view using options in `#[mail(..)]`. If you omit `subject`, Laravel converts the struct name into words (`"Order Shipped"`). Subject strings may also interpolate struct fields using `{field}` placeholders, and `view` overrides the default template path: -->
`#[mail(..)]`의 옵션을 사용하여 제목, HTML 뷰, 일반 텍스트 뷰를 사용자 지정할 수 있습니다. `subject`를 생략하면 Laravel은 구조체 이름을 단어로 변환합니다(`"Order Shipped"`). 제목 문자열에는 `{field}` 자리 표시자를 사용하여 구조체 필드 값을 삽입할 수도 있으며, `view`는 기본 템플릿 경로를 재정의합니다:

```rust
#[derive(Mailable)]
#[mail(subject = "Order #{order_id} has shipped", view = "mail.shipped")]
pub struct OrderShipped {
    pub order_id: i64,
    pub url: String,
}
```

<!-- When the subject depends on more than its placeholders, such as a condition or a [plural](localization.md#plurals), write a method and name it as the `subject`: -->
조건이나 [plural](localization.md#plurals)처럼 플레이스홀더 외의 요소에 따라 제목이 달라지는 경우, 메서드를 작성하고 이를 `subject`로 지정합니다:

```rust
use laravel::lang;

#[derive(Mailable)]
#[mail(subject = Self::subject)]
pub struct CartReminder {
    pub name: String,
    pub items: u32,
}

impl CartReminder {
    fn subject(&self) -> String {
        lang::choice!(
            self.items,
            ":name, you left :count item in your cart",
            ":name, you left :count items in your cart",
            name = self.name,
        )
    }
}
```

<!-- If you prefer to write a dedicated plain-text template instead of using the generated text body, pass `text` alongside `view` (or specify `text` on its own to send a plain-text-only email): -->
자동 생성된 텍스트 본문 대신 전용 일반 텍스트 템플릿을 쓰려면 `text`와 `view`를 함께 전달하세요. `text`만 지정하면 일반 텍스트 메일만 보냅니다.

```rust
#[derive(Mailable)]
#[mail(
    subject = "Your order has shipped",
    view = "mail.shipped",
    text = "mail.shipped-text",
)]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- When a mailable needs computed fields (like a route URL or a formatted total), define a constructor on the struct so callers do not have to build those values every time they send the email. Because you construct the mailable inside your handler or job, the constructor has access to `route!`, `laravel::config()`, and the current request context: -->
메일러블에 계산된 필드(예: 라우트 URL 또는 형식이 지정된 합계)가 필요하면 구조체에 생성자를 정의하여 호출자가 이메일을 보낼 때마다 해당 값을 만들 필요가 없도록 하세요. 핸들러나 작업 안에서 메일러블을 생성하므로 생성자는 `route!`, `laravel::config()` 및 현재 요청 컨텍스트에 접근할 수 있습니다:

```rust
use laravel::prelude::*;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = route!(orders::show, &order)?;

        Ok(Self { order, url })
    }
}
```

<!-- You can also annotate struct fields to set recipients and attachments directly on the mailable. `#[mail(to)]`, `#[mail(cc)]`, `#[mail(bcc)]`, and `#[mail(reply_to)]` accept any type that converts into [recipients](#recipients) while keeping the field available in your template, whereas `#[mail(attach)]` attaches an [`Attachment`](#attachments) without passing it to the template: -->
구조체 필드에 속성을 붙여 mailable에 수신자와 첨부 파일을 직접 지정할 수도 있습니다. `#[mail(to)]`, `#[mail(cc)]`, `#[mail(bcc)]`, `#[mail(reply_to)]`는 [recipients](#recipients)로 변환할 수 있는 모든 타입을 받으며 템플릿에서도 해당 필드를 사용할 수 있습니다. `#[mail(attach)]`는 [`Attachment`](#attachments)을 첨부하고 해당 필드를 템플릿에 전달하지 않습니다.

```rust
use laravel::mail::{Attachment, Mailable};

#[derive(Mailable)]
pub struct InvoicePaid {
    #[mail(to)]
    pub user: User,
    pub total: String,
    #[mail(attach)]
    pub pdf: Attachment,
}
```

<a name="building-the-message-yourself"></a>
<!-- ### Building the message yourself -->
### Building the message yourself

<!-- For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send: -->
태그나 헤더가 필요하거나 데이터에 따라 메시지가 달라지면 `Mailable`을 직접 구현하세요. `build` 메서드는 전송할 `Message`를 반환합니다.

```rust
use laravel::mail::{Mailable, Message};
use laravel::prelude::*;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = route!(orders::show, &self.order)?;

        Ok(Message::new()
            .subject(format!("Order #{} has shipped", self.order.id))
            .view(view("mail.order-shipped", data! { order => self.order, url }))
            .tag("category", "shipping"))
    }
}
```

<!-- `Message` is a builder with these methods: -->
`Message`는 다음 메서드를 제공하는 빌더입니다.

<!--
| Method | Sets |
| --- | --- |
| `from` | The sender, instead of `MAIL_FROM_ADDRESS`. |
| `reply_to` | Addresses that replies go to. |
| `to`, `cc`, `bcc` | Recipients, added to the recipients the send names. |
| `subject` | The subject. |
| `view` | The HTML body, and a text body generated from the same view. |
| `html`, `text` | The HTML or plain text body on its own, from a `View` or a string. |
| `attach` | An [attachment](#attachments). |
| `embed` | An [inline image](#inline-images). |
| `header` | A custom header, like `List-Unsubscribe`. |
| `tag` | A name and a value that the provider stores with the email, for filtering and webhooks. |
| `with` | An option for one provider, like a [Resend template](#transport-options). |
-->
| 메서드 | 설정 항목 |
| --- | --- |
| `from` | `MAIL_FROM_ADDRESS` 대신 사용할 발신자. |
| `reply_to` | 답장을 받을 주소. |
| `to`, `cc`, `bcc` | 수신자, 전송에서 지정하는 수신자에 추가됩니다. |
| `subject` | 제목. |
| `view` | HTML 본문과 동일한 뷰에서 생성된 텍스트 본문. |
| `html`, `text` | `View` 또는 문자열로 HTML 본문이나 일반 텍스트 본문만 설정합니다. |
| `attach` | [attachment](#attachments). |
| `embed` | [inline image](#inline-images). |
| `header` | `List-Unsubscribe`와 같은 사용자 정의 헤더. |
| `tag` | 필터링과 웹훅을 위해 제공업체가 이메일과 함께 저장하는 이름과 값. |
| `with` | [Resend template](#transport-options)와 같은 특정 프로바이더용 옵션. |

<!-- `build` borrows `&self` so the [mail fake](#testing) can retain the mailable for assertions in tests. Pass fields by reference (`.to(&self.user)` and `.text(&self.summary)`), and clone owned values when needed (for example, `.attach(self.pdf.clone())`, since `Attachment` shares its underlying bytes cheaply). -->
`build`는 `&self`를 빌려서 [mail fake](#testing)가 테스트의 단언에 사용할 mailable을 보관할 수 있게 합니다. 필드는 참조로 전달하고(`.to(&self.user)` 및 `.text(&self.summary)`), 필요할 때 소유한 값을 복제하세요(예: `.attach(self.pdf.clone())`. `Attachment`는 내부 바이트를 적은 비용으로 공유하기 때문입니다).

<!-- Because `Message` itself implements `Mailable`, you may send quick one-off emails without defining a dedicated struct: -->
`Message` 자체가 `Mailable`를 구현하므로, 전용 구조체를 정의하지 않고도 일회성 이메일을 간단히 보낼 수 있습니다:

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- Mail views are standard [views](views.md) stored in `resources/views`. Extending `laravel::mail.message` wraps your email in Laravel's default responsive layout, complete with a branded header (displaying your logo or `APP_NAME` linked to `APP_URL`) and footer. Place your email's body inside the `content` block: -->
메일 뷰는 [views](views.md)이며 `resources/views`에 저장합니다. `laravel::mail.message`를 확장하면 Laravel의 기본 반응형 레이아웃이 본문을 감쌉니다. 헤더에는 로고 또는 `APP_NAME`가 표시되고 `APP_URL`로 연결되며, 푸터도 포함됩니다. 메일 본문은 `content` 블록 안에 넣으세요.

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>
        Thanks for shopping with us! We've packed up order #{{ order.id }} and handed it
        to the carrier.
    </p>
    <p>
        Use the tracking link below for the latest updates. It may take a few hours for
        the first scan to appear.
    </p>

    {% call mail.panel() %}
        <strong>Estimated delivery</strong><br>
        {{ order.eta }}
    {% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`. -->
메일 뷰는 현재 요청과 독립적으로 렌더링하므로 세션, 검증 오류, `laravel::view::share`로 공유한 데이터를 받지 않습니다.

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
헤더에 로고를 표시하려면 `MAIL_LOGO_URL`에 공개 URL을 지정하세요. Gmail과 Outlook은 SVG 이미지를 표시하지 않으므로 높이 64픽셀, 너비 최대 400픽셀인 PNG를 사용하세요.

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- ![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp) -->
![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp)

<!-- Laravel's built-in mail components give your emails a clean, modern design that looks great out of the box and works well for most applications, saving you from wrestling with email HTML and inline styles. Import the [macro components](templates.md#components-with-macros) from `laravel::mail.components` in each view that uses them, as shown above: -->
Laravel의 기본 메일 컴포넌트를 사용하면 HTML 메일의 인라인 스타일을 일일이 조정하지 않아도 대부분의 애플리케이션에 맞는 디자인을 적용할 수 있습니다. 위 예처럼 사용할 뷰마다 [macro components](templates.md#components-with-macros)를 `laravel::mail.components`에서 가져오세요.

<!--
| Component | Shows |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | A link styled as a button: black, or white with a border when `color` is `"secondary"`. `align` also takes `"center"` and `"right"` |
| `{% call mail.panel() %}..{% endcall %}` | A box that sets content apart |
| `{% call mail.table() %}..{% endcall %}` | A wrapper for an HTML `<table>` |
| `{% call mail.subcopy() %}..{% endcall %}` | Fine print below the body. Put it in the `subcopy` block |
| `mail.header(name, url, logo=none)` | The header row that `laravel::mail.message` shows |
| `{% call mail.footer() %}..{% endcall %}` | The footer row that `laravel::mail.message` shows |
-->
| 컴포넌트 | 표시 내용 |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | 버튼 스타일의 링크: 검은색이며, `color`이 `"secondary"`이면 테두리가 있는 흰색입니다. `align`은 `"center"`와 `"right"`도 받습니다. |
| `{% call mail.panel() %}..{% endcall %}` | 콘텐츠를 구분해 주는 상자 |
| `{% call mail.table() %}..{% endcall %}` | HTML `<table>`용 래퍼 |
| `{% call mail.subcopy() %}..{% endcall %}` | 본문 아래의 작은 글씨. `subcopy` 블록에 넣으세요 |
| `mail.header(name, url, logo=none)` | `laravel::mail.message`이 표시하는 헤더 행 |
| `{% call mail.footer() %}..{% endcall %}` | `laravel::mail.message`이 표시하는 푸터 행 |

<!-- `laravel::mail.message` has these blocks: -->
`laravel::mail.message`에는 다음 블록이 있습니다:

<!--
| Block | Holds | Default |
| --- | --- | --- |
| `content` | The email's body | Empty |
| `subcopy` | Fine print, like the button's URL | Empty |
| `header` | The header row | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | The footer row | `© {{ app_name }}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |
-->
| 블록 | 포함 내용 | 기본값 |
| --- | --- | --- |
| `content` | 이메일 본문 | 비어 있음 |
| `subcopy` | 버튼의 URL과 같은 세부 안내 문구 | 비어 있음 |
| `header` | 헤더 행 | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | 푸터 행 | `© {{ app_name }}. All rights reserved.` |
| `head` | `<head>`의 추가 태그 | 비어 있음 |

<!-- Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`. -->
모든 메일 뷰는 `APP_NAME`, `APP_URL`, `MAIL_LOGO_URL`에서 `app_name`, `app_url`, `mail_logo`를 읽을 수 있습니다.

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email by rendering the template with simplified component markup and converting that HTML into plain text. The order email above becomes: -->
일부 사용자는 일반 텍스트로 메일을 읽습니다. 스팸 필터도 텍스트 본문이 있는 메일을 더 신뢰합니다. `view`는 간소화한 컴포넌트 마크업으로 템플릿을 렌더링한 뒤 HTML을 일반 텍스트로 변환해 모든 메일에 텍스트 본문을 생성합니다. 위 주문 메일은 다음과 같이 표시됩니다.

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42/track

© Acme. All rights reserved.
```

<!-- During the second render, the `mail_text` variable is true, so your own views may leave out markup that has no place in text (`{% if not mail_text %}<img src="..." alt="">{% endif %}`). To write the text body yourself, pass a view or a string to `text`, or set the `text` option on a derived mailable. -->
두 번째 렌더링 중에는 `mail_text` 변수가 true이므로, 직접 만든 뷰에서 텍스트에 적합하지 않은 마크업(`{% if not mail_text %}<img src="..." alt="">{% endif %}`)을 생략할 수 있습니다. 텍스트 본문을 직접 작성하려면 `text`에 뷰나 문자열을 전달하거나, 파생된 mailable에서 `text` 옵션을 설정하세요.

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Extend `laravel::mail.message` and override its blocks: -->
모든 메일에 동일한 푸터, 헤더 또는 추가 CSS를 적용하려면 기본 뷰를 만드세요. `laravel::mail.message`를 확장하고 블록을 재정의합니다.

```html
<!-- resources/views/mail/base.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block footer %}
    {% call mail.footer() %}
        Acme Inc. · <a href="{{ url('/settings/email') }}">Email preferences</a>
    {% endcall %}
{% endblock %}

{% block head %}
    <style>.content h1 { font-size: 20px; }</style>
{% endblock %}
```

<!-- Then extend your base view instead of `laravel::mail.message`: -->
그런 다음 `laravel::mail.message` 대신 직접 만든 기본 뷰를 확장합니다.

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "mail.base" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- The generated text body uses your blocks too. CSS in the `head` block may restyle headings, paragraphs, links, lists, and tables. It can't change the components' colors, because some mail clients ignore `<style>` blocks, so the components set their styles inline. To change those, [copy the components](#customizing-the-components). -->
자동 생성된 텍스트 본문도 이 블록을 사용합니다. `head` 블록의 CSS로 제목, 단락, 링크, 목록, 표의 스타일을 바꿀 수 있습니다. 일부 메일 클라이언트가 `<style>` 블록을 무시하므로 컴포넌트 색상은 인라인 스타일로 지정되며 여기서 변경할 수 없습니다. 색상을 바꾸려면 [copy the components](#customizing-the-components) 절차를 따르세요.

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the frame itself, copy the framework's view from its `resources/views/mail/` directory into `resources/views/vendor/laravel/mail/`, keep the file name, and edit your copy. Laravel uses your copy in place of its own: -->
컴포넌트나 바깥 틀을 바꾸려면 프레임워크 뷰를 `resources/views/mail/`에서 `resources/views/vendor/laravel/mail/`로 같은 파일명으로 복사한 뒤 수정하세요. Laravel은 프레임워크의 원본 대신 이 복사본을 사용합니다.

<!--
| Framework view | Your copy |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |
-->
| 프레임워크 뷰 | 사용자 복사본 |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |

<!-- A copy of `components.html` replaces every component, so keep the ones you don't change. In a component, `{% if mail_text %}` chooses the markup of the text render. -->
`components.html`의 복사본은 모든 컴포넌트를 대체하므로 수정하지 않는 컴포넌트도 유지하세요. 컴포넌트 안에서 `{% if mail_text %}`는 텍스트 렌더링에 사용할 마크업을 선택합니다.

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While designing an email, you can preview it directly in your browser without sending it. Structs deriving `Mailable` implement `IntoResponse` automatically, so a development route can return a mailable directly: -->
메일을 디자인할 때는 발송하지 않고 브라우저에서 미리 볼 수 있습니다. `Mailable`을 파생하는 구조체는 자동으로 `IntoResponse`를 구현하므로 개발용 라우트가 mailable을 바로 반환할 수 있습니다.

```rust
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<OrderShipped> {
    OrderShipped::new(order)
}
```

<!-- `Message` and `Email` also implement `IntoResponse`. For a mailable that implements `Mailable` manually (without `#[derive(Mailable)]`), pass it to `mail::render` and return the rendered `Email`: -->
`Message`와 `Email`도 `IntoResponse`를 구현합니다. `Mailable`을 `#[derive(Mailable)]` 없이 직접 구현한 mailable은 `mail::render`에 전달하고 렌더링된 `Email`을 반환하세요.

```rust
use laravel::mail::{self, Email};
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<Email> {
    mail::render(OrderShipped::new(order)?)
}
```

<!-- Both render the email's HTML body when present, or fall back to its plain-text body for text-only emails. -->
두 방식 모두 HTML 본문이 있으면 HTML을 렌더링하고 텍스트 전용 메일이면 일반 텍스트 본문을 표시합니다.

<a name="sending-mail"></a>
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, specify its recipients with `mail::to` and call `queue`, `send`, or `send_background`. Most handlers should `queue` email so HTTP responses don't wait on the mail provider and queue workers can retry transient failures: -->
mailable을 보내려면 `mail::to`로 수신자를 지정하고 `queue`, `send`, `send_background` 중 하나를 호출하세요. 대부분의 핸들러에서는 `queue`를 사용하면 HTTP 응답이 메일 프로바이더를 기다리지 않고 큐 워커가 일시적 오류를 재시도할 수 있습니다.

```rust
use laravel::mail;
use laravel::prelude::*;

use crate::mail::OrderShipped;
use crate::models::Order;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::query().with(Order::user).find_or_fail(id).await?;

    // Ship the order...

    mail::to(&order.user).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

<!-- Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone (`OrderShipped::new(order.clone())?`). -->
전송 시 mailable의 소유권이 이전됩니다. 전송 후에도 값을 계속 사용하려면 mailable에 복제본을 전달하세요(`OrderShipped::new(order.clone())?`).

<!-- All three delivery methods render and validate the email immediately before returning, so template errors or invalid addresses surface at the call site before anything reaches your mail provider: -->
세 가지 전송 메서드 모두 반환하기 직전에 이메일을 렌더링하고 유효성을 검사하므로, 메일 제공업체에 무엇이든 전달되기 전에 호출 지점에서 템플릿 오류나 잘못된 주소가 드러납니다:

<!--
- **`queue`** pushes the rendered email onto your [queue](#queueing-mail), returning immediately while queue workers deliver it with automatic retries that survive crashes and deploys.
- **`send`** delivers the email synchronously and waits for the provider's response, which is useful inside a console command or a background job that already handles retries:
-->
- **`queue`** 메서드는 렌더링한 메일을 [queue](#queueing-mail)에 넣고 즉시 반환합니다. 큐 워커가 배달을 맡고, 충돌이나 배포가 발생해도 자동으로 재시도합니다.
- **`send`** 메서드는 동기식으로 배달하고 프로바이더의 응답을 기다립니다. 콘솔 명령어나 자체 재시도를 수행하는 백그라운드 잡에서 유용합니다.

```rust
mail::to(&order.user).send(OrderShipped::new(order)?).await?;
```

<!-- - **`send_background`** spawns an in-process task to deliver the email without waiting on the provider or requiring a queue worker, though it will not retry or survive a restart. -->
- **`send_background`** 메서드는 같은 프로세스에 태스크를 만들어 배달합니다. 프로바이더의 응답을 기다리거나 큐 워커를 실행할 필요가 없지만 실패 시 재시도하지 않고 재시작하면 태스크가 사라집니다.

<!-- If a mailable already defines its recipient using `#[mail(to)]`, you can skip `mail::to` altogether and pass the mailable straight to `mail::queue`, `mail::send`, or `mail::send_background`: -->
mailable이 `#[mail(to)]`로 수신자를 지정했다면 `mail::to`를 생략하고 mailable을 `mail::queue`, `mail::send` 또는 `mail::send_background`에 직접 전달할 수 있습니다.

```rust
mail::queue(InvoicePaid { user, total, pdf }).await?;
```

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, for example in `src/models/user.rs`: -->
`to`, `cc`, `bcc`는 `&str`, `String`, `(email, name)` 쌍, `Address` 또는 이들로 구성된 배열, `Vec`, 슬라이스를 받습니다. 사용자에게 직접 전송하려면 `From<&User> for Address`를 한 번 구현하세요. 예를 들어 `src/models/user.rs`에 구현할 수 있습니다:

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Once implemented, you can pass `&User` (as well as loaded relationships like `&order.user` or `&team.members`, plain email strings, `(email, name)` pairs, or collections of them) to `to`, `cc`, and `bcc`: -->
이제 `&User`와 `&order.user` 또는 `&team.members`처럼 불러온 연관 객체, 이메일 주소 문자열, `(email, name)` 쌍 또는 이들의 컬렉션을 `to`, `cc`, `bcc`에 전달할 수 있습니다.

```rust
mail::to(&user);
mail::to(&order.user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

<!-- The same conversion covers [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so handlers can send directly to the signed-in user. For example, suppose your application defines a `Welcome` mailable: -->
같은 변환이 [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)에도 적용되므로 핸들러는 로그인한 사용자에게 직접 보낼 수 있습니다. 예를 들어 애플리케이션에 `Welcome` mailable이 있다고 가정합니다.

```rust
use laravel::auth::Authenticated;

pub async fn resend_welcome(user: Authenticated<User>) -> laravel::Result<&'static str> {
    mail::to(&user).queue(Welcome).await?;

    Ok("We've sent the welcome email again.")
}
```

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `queue` sends the email from a [queue worker](queues.md#running-the-worker), which retries it when the provider fails. Before you await it, you may delay the email and choose where its job goes. In the `ship` handler above: -->
`queue`는 [queue worker](queues.md#running-the-worker)에서 이메일을 전송하며, 프로바이더 측에서 실패하면 재시도합니다. 이를 await하기 전에 이메일 전송을 지연하고 해당 작업이 어디로 전달될지 선택할 수 있습니다. 위의 `ship` 핸들러에서는 다음과 같이 작성합니다:

```rust
use laravel::time::ToSpan;

mail::to(&order.user)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
    .await?;
```

<!-- A worker tries to send each queued email three times. It waits 10 seconds before the second try and a minute before the third. If your mail provider is down for longer than that, the email becomes a [failed job](queues.md#failed-jobs), and the customer doesn't receive it. To keep trying for longer, set `MAIL_TRIES` and `MAIL_BACKOFF` in `.env`. These variables cover all queued email, including the password reset and verification emails that Laravel sends: -->
워커는 큐에 추가된 각 이메일의 발송을 세 번 시도합니다. 두 번째 시도 전에는 10초, 세 번째 시도 전에는 1분을 기다립니다. 메일 프로바이더의 장애가 그보다 오래 지속되면 이메일은 [failed job](queues.md#failed-jobs)이 되고 고객에게 전달되지 않습니다. 더 오래 재시도하려면 `.env`에서 `MAIL_TRIES`와 `MAIL_BACKOFF`를 설정합니다. 이 변수는 Laravel이 보내는 비밀번호 재설정 및 인증 이메일을 포함하여 큐에 추가된 모든 이메일에 적용됩니다:

```ini
MAIL_TRIES=8
MAIL_BACKOFF=10,60,600
```

<!-- With these values, the worker waits 10 seconds, then a minute, then 10 minutes before each remaining try. To choose different values for one email, call `tries` and `backoff` when you queue it: -->
이 값을 사용하면 워커는 10초, 그다음에는 1분, 이후 남은 각 시도 전에는 10분을 기다립니다. 특정 이메일에 다른 값을 사용하려면 큐에 추가할 때 `tries`와 `backoff`를 호출합니다:

```rust
mail::to(&order.user)
    .queue(OrderShipped::new(order)?)
    .tries(5)
    .backoff([30.seconds(), 5.minutes()])
    .await?;
```

<!-- Laravel renders the email when you queue it, and encrypts it with your application key, so password reset links and other secrets are safe in the queue. Like every job, the email waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. -->
Laravel은 큐에 넣을 때 메일을 렌더링하고 애플리케이션 키로 암호화하므로 비밀번호 재설정 링크와 기타 비밀 값이 큐에서도 보호됩니다. 모든 잡과 마찬가지로 현재 [database transaction](queues.md#database-transactions)의 커밋을 기다리며 롤백하면 메일을 폐기합니다.

<!-- The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `send`: -->
이메일 내용은 큐에 넣을 때 확정되므로, 지연된 이메일에는 그 당시의 주문 상태가 표시됩니다. 이메일에 전송 시점의 데이터를 표시해야 한다면, 데이터를 불러와 `send`을 호출하는 자체 [job](queues.md)을 디스패치하세요:

```rust
use laravel::mail;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct SendDeliveryUpdate {
    pub order_id: i64,
}

#[job]
impl SendDeliveryUpdate {
    async fn handle(self) -> laravel::Result<()> {
        let order = Order::query()
            .with(Order::user)
            .find_or_fail(self.order_id)
            .await?;

        mail::to(&order.user).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If you want to send an email without waiting for your mail provider and without running a queue worker, call `send_background`. Unlike `send` and `queue`, `send_background` is synchronous (no `.await` needed) because it renders the email immediately and hands off delivery to an in-process background task: -->
메일 프로바이더를 기다리거나 큐 워커를 실행하지 않고 보내려면 `send_background`를 호출하세요. `send`, `queue`와 달리 `send_background`는 메일을 즉시 렌더링하고 프로세스 내 백그라운드 태스크에 배달을 맡기는 동기 메서드이므로 `.await`가 필요 없습니다.

```rust
mail::to(&order.user).send_background(OrderShipped::new(order)?)?;
```

<!-- If called inside a database transaction, the background send waits until the transaction commits before delivering the email, and any delivery errors are reported automatically. Because background tasks are not persisted, they are not retried on failure and will not survive a process restart or deploy, so use [`queue`](#queueing-mail) for email that must be delivered reliably. -->
데이터베이스 트랜잭션 안에서 호출하면 커밋 후에 백그라운드 발송을 시작하고, 배달 오류는 자동으로 보고합니다. 백그라운드 태스크는 영구 저장되지 않아 실패해도 재시도하지 않고 프로세스를 재시작하거나 배포하면 사라집니다. 안정적인 배달이 필요한 메일에는 [`queue`](#queueing-mail)를 사용하세요.

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach files to a derived mailable, add an `Attachment` field annotated with `#[mail(attach)]` (or chain `.attach(..)` when [building a `Message` manually](#building-the-message-yourself)): -->
파생 mailable에 파일을 첨부하려면 `Attachment` 필드에 `#[mail(attach)]` 속성을 붙이세요. [building a `Message` manually](#building-the-message-yourself) 방식으로 직접 구성할 때는 `.attach(..)`를 연결할 수 있습니다.

```rust
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
#[mail(subject = "Invoice #{number}")]
pub struct InvoicePaid {
    pub number: i64,
    #[mail(attach)]
    pub invoice: Attachment,
    #[mail(attach)]
    pub terms: Attachment,
}

mail::to(&user)
    .queue(InvoicePaid {
        number,
        invoice: Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")),
        terms: Attachment::from_path("resources/terms.pdf"),
    })
    .await?;
```

<!-- An email's attachments may total up to 25 MiB. You can chain `.name(..)` and `.content_type(..)` on any `Attachment` to override the filename and MIME type shown to the recipient (by default, the name comes from the path or URL and the MIME type is inferred from the extension). -->
한 메일의 첨부 파일 총크기는 최대 25 MiB입니다. `.name(..)`와 `.content_type(..)`를 `Attachment`에 연결하면 수신자에게 표시될 파일명과 MIME 유형을 재정의할 수 있습니다. 기본 파일명은 경로 또는 URL에서 가져오고 MIME 유형은 확장자로 추론합니다.

<!-- #### Attaching files from disk or URLs -->
#### Attaching files from disk or URLs

<!-- Use `Attachment::from_path` to attach a file shipped with your application (relative to the application base path), or `Attachment::from_url` to attach a remote file over HTTPS. Both read the file when the email is sent: -->
`Attachment::from_path`는 애플리케이션에 포함된 파일을 기본 경로 기준으로 첨부하고, `Attachment::from_url`는 HTTPS로 원격 파일을 첨부합니다. 두 방식 모두 메일 발송 시점에 파일을 읽습니다.

```rust
let terms = Attachment::from_path("resources/terms.pdf");

let guide = Attachment::from_url("https://acme.test/guides/onboarding.pdf")
    .name("Onboarding.pdf")
    .content_type("application/pdf");
```

<!-- #### Attaching in-memory bytes and uploads -->
#### Attaching in-memory bytes and uploads

<!-- Use `Attachment::from_bytes` when you already have the file's contents in memory (a generated `Vec<u8>` or `String`), or `Attachment::from_upload` to attach an [uploaded file](requests.md#files), such as the `receipt` field of a validated form: -->
파일 내용이 이미 메모리에 있는 경우(생성된 `Vec<u8>` 또는 `String`) `Attachment::from_bytes`를 사용하고, 유효성 검사를 통과한 폼의 `receipt` 필드와 같은 [uploaded file](requests.md#files)를 첨부하려면 `Attachment::from_upload`를 사용하세요:

```rust
let invoice = Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf"));

let receipt = Attachment::from_upload(&form.receipt).await?;
```

<!-- #### Attaching files from storage -->
#### Attaching files from storage

<!-- Use `Attachment::from_storage` (for your default [storage disk](filesystem.md)) or `Attachment::from_storage_disk` to attach a file stored on disk or S3. -->
디스크나 S3에 저장된 파일은 기본 [storage disk](filesystem.md)의 경우 `Attachment::from_storage`로, 다른 디스크는 `Attachment::from_storage_disk`로 첨부하세요.

<!-- Whereas `from_bytes` and `from_upload` serialize the full file bytes into a queued email's job payload, storage attachments store only the file path and read the file when the worker sends the email. For queued emails with large files, store the upload on a shared disk first and attach it with `from_storage_disk`: -->
`from_bytes`와 `from_upload`는 큐 잡의 페이로드에 파일 바이트 전체를 직렬화합니다. 반면 스토리지 첨부는 파일 경로만 저장하고 워커가 메일을 보낼 때 파일을 읽습니다. 큰 파일을 큐에 넣어 보낼 때는 먼저 공유 디스크에 저장하고 `from_storage_disk`로 첨부하세요.

```rust
use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::mail::{self, Attachment, Mailable};
use laravel::prelude::*;

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreContract {
    #[validate(required, mimes("pdf"))]
    contract: UploadedFile,
}

pub async fn store(
    user: Authenticated<User>,
    Valid(form): Valid<StoreContract>,
) -> laravel::Result<Redirect> {
    let path = form.contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path)
                .name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

<!-- Because `store` generates a random filename, chain `.name(..)` so the recipient sees a friendly filename. Make sure the file remains on disk until the email and any retries complete; clean up old attachments with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
`store`가 무작위 파일명을 생성하므로 `.name(..)`를 연결해 수신자에게 알아보기 쉬운 이름을 표시하세요. 발송과 모든 재시도가 끝날 때까지 파일을 디스크에 유지하고, 스토리지 수명 주기 규칙이나 [scheduled task](scheduling.md)로 오래된 첨부 파일을 정리하세요.

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, `embed` it under a content ID. The HTML body, or a mail view, shows it with a `cid:` URL: -->
이미지를 첨부 목록 대신 메일 본문에 보이게 하려면 콘텐츠 ID를 지정해 `embed`하세요. HTML 본문이나 메일 뷰에서는 `cid:` URL로 표시합니다.

```rust
use laravel::mail::{Attachment, Message};

Message::new()
    .subject("Welcome to Acme")
    .embed("logo", Attachment::from_path("resources/images/logo.png"))
    .html(r#"<img src="cid:logo" alt="Acme"><p>Thanks for signing up.</p>"#)
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- Laravel [traces](tracing.md) each email in a `mail.render` span and a `mail.send` span. The spans carry the mailable's type, the mailer, and IDs, but not addresses, subjects, or bodies. A queued email's job continues the trace of the code that queued it. Each successful send also writes a `debug` line under the `laravel::mail` target, as [Framework log lines](logging.md#framework-log-lines) describes. -->
Laravel은 메일마다 [traces](tracing.md)를 기록하며 `mail.render` 스팬과 `mail.send` 스팬을 사용합니다. 스팬에는 mailable의 타입, 메일러, ID가 포함됩니다. 주소, 제목, 본문은 포함되지 않습니다. 큐에 있는 메일 잡은 큐에 넣은 코드의 트레이스를 이어갑니다. 발송에 성공할 때마다 `debug` 레벨의 로그가 `laravel::mail` 대상에 기록됩니다. 자세한 내용은 [Framework log lines](logging.md#framework-log-lines)를 참고하세요.

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To deliver email through another provider, implement the `laravel::mail::Transport` trait. For example, this Postmark transport uses Laravel's [HTTP client](http-client.md) so you can test it cleanly with the HTTP fake: -->
다른 프로바이더로 메일을 보내려면 `laravel::mail::Transport` 트레이트를 구현하세요. 다음 Postmark 전송기는 Laravel의 [HTTP client](http-client.md)를 사용하므로 HTTP 페이크로 테스트할 수 있습니다.

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};
use serde::Deserialize;
use serde_json::json;

pub struct PostmarkTransport {
    pub token: String,
}

#[derive(Deserialize)]
struct Accepted {
    #[serde(rename = "MessageID")]
    id: String,
}

impl Transport for PostmarkTransport {
    async fn send(&self, email: &Email) -> laravel::Result<SentMessage> {
        let to: Vec<String> = email.to().iter().map(ToString::to_string).collect();

        let accepted: Accepted = client::post("https://api.postmarkapp.com/email")
            .header("X-Postmark-Server-Token", &self.token)
            .json(json!({
                "From": email.from().to_string(),
                "To": to.join(","),
                "Subject": email.subject(),
                "HtmlBody": email.html(),
                "TextBody": email.text(),
            }))
            .ensure_successful()
            .await?
            .json()?;

        Ok(SentMessage::new(accepted.id))
    }
}
```

<!-- The transport receives an email that Laravel has already rendered and validated. Return provider errors from `send` so queue workers retry failed deliveries. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email immediately without retrying because repeating the request would receive the same rejection. -->
전송기는 Laravel이 렌더링과 검증을 마친 메일을 받습니다. 큐 워커가 배달 실패를 재시도하도록 `send`에서 프로바이더 오류를 반환하세요. `ensure_successful`가 받은 `4xx` 응답 중 `408`, `409`, `429` 이외의 응답은 다시 보내도 똑같이 거절되므로 재시도 없이 즉시 실패합니다.

<!-- Some providers accept the request with a `200` response, then report in its body that they can't deliver the email, such as when the recipient's address has bounced before. To fail those emails without retrying, return a `laravel::queue::Refused` error. For example, if the provider's response has a `bounced` field, `send` may check it before it returns the message's ID: -->
일부 프로바이더는 `200` 응답으로 요청을 수락한 후, 수신자의 주소로 보낸 이메일이 이전에 반송된 경우처럼 이메일을 전달할 수 없다는 사실을 응답 본문에 표시합니다. 이러한 이메일을 재시도하지 않고 실패 처리하려면 `laravel::queue::Refused` 오류를 반환합니다. 예를 들어 프로바이더의 응답에 `bounced` 필드가 있다면, `send`에서 메시지 ID를 반환하기 전에 이 필드를 확인할 수 있습니다:

```rust
use laravel::queue::Refused;

if accepted.bounced {
    return Err(Refused::new("the recipient's address bounced").into());
}
```

<!-- Register the transport driver and add a mailer for it in `src/app.rs`. The driver factory runs lazily on the mailer's first send (if you are shipping a reusable transport as a crate, register it inside a [service provider](packages.md#service-providers) instead): -->
`src/app.rs`에서 전송 드라이버를 등록하고 해당 드라이버용 메일러를 추가하세요. 드라이버 팩토리는 메일러의 첫 발송 시 지연 실행됩니다. 전송기를 재사용 가능한 크레이트로 배포한다면 [service provider](packages.md#service-providers) 안에서 등록하세요.

```rust
// src/app.rs
use laravel::Application;
use laravel::config::mail::MailerConfig;

pub struct PostmarkConfig {
    pub token: String,
}

Application::configure()
    .with_config(|config, env| {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });

        config
            .mail
            .add_mailer("postmark", MailerConfig::custom("postmark"));
    })
    .with_services(|app| {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    })
```

<!-- Then select the mailer and supply its token in `.env`: -->
그런 다음 `.env`에서 메일러를 선택하고 토큰을 지정하세요.

```ini
MAIL_MAILER=postmark
POSTMARK_TOKEN=pm_123
```

<!-- A custom transport may also define provider-specific options (like Resend's templates and topics) by implementing `TransportOption`: -->
사용자 정의 전송기는 `TransportOption`을 구현해 Resend의 템플릿과 주제처럼 특정 프로바이더 전용 옵션을 정의할 수도 있습니다.

```rust
use laravel::mail::TransportOption;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

<!-- Attach the option when building a `Message` with `with`, then read it inside your transport's `send` method using `email.option`: -->
`Message`를 구성할 때 `with`로 옵션을 추가하고 전송기의 `send` 메서드 안에서 `email.option`로 읽으세요.

```rust
// When building the message...
Message::new()
    .subject("Product updates")
    .view(view("mail.updates", data! {}))
    .with(MessageStream("broadcast".into()));

// Inside PostmarkTransport::send...
let stream = email
    .option::<MessageStream>()?
    .map(|option| option.0)
    .unwrap_or_else(|| "outbound".into());
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views. It also reads each file attached with `from_path` or `from_storage`, so a template error or a missing attachment fails the test, even for an email you queue: -->
메일 발송 코드를 테스트할 때는 프로바이더에 접속하지 않고 어떤 메일을 누구에게 보냈는지 확인하고 싶을 것입니다. `mail::fake()`는 발송 대신 메일을 기록합니다. 페이크는 렌더링한 메일과 mailable을 함께 보관하므로 뷰와 mailable 필드를 모두 검사할 수 있습니다. 또한 `from_path`나 `from_storage`로 첨부한 파일도 읽습니다. 따라서 큐에 넣는 메일이라도 템플릿 오류나 첨부 파일 누락이 있으면 테스트가 실패합니다.

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let order = create!(Order { user_id: user.id, total: 2500 }).await?;

    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_to::<OrderShipped>(&user);

    Ok(())
}
```

<!-- `assert_queued_to` checks the email's `To` recipients. You may pass a user that converts to an `Address` or an email address. If your application sends the email immediately, use `assert_sent_to` instead: -->
`assert_queued_to`는 이메일의 `To` 수신자를 확인합니다. `Address`로 변환되는 사용자 또는 이메일 주소를 전달할 수 있습니다. 애플리케이션에서 이메일을 즉시 발송하는 경우에는 대신 `assert_sent_to`를 사용합니다:

```rust
mail.assert_sent_to::<OrderShipped>("taylor@laravel.com");
```

<!-- If the customer has several orders, you may want to check which order the email was about. Use `assert_queued_where` to check the recipient and the order on the same email. The assertion passes if at least one queued email matches both conditions: -->
고객에게 주문이 여러 개 있다면 이메일이 어떤 주문에 관한 것인지 확인할 수 있습니다. `assert_queued_where`를 사용하면 동일한 이메일의 수신자와 주문을 확인할 수 있습니다. 큐에 들어간 이메일 중 하나 이상이 두 조건을 모두 충족하면 단언이 통과합니다:

```rust
mail.assert_queued_where::<OrderShipped>(|queued| {
    queued.has_to(&user.email) && queued.mailable().order.id == order.id
});
```

<!-- `send` and `send_background` count as sent, and `queue` counts as queued: -->
`send`와 `send_background`는 발송, `queue`는 큐 등록으로 집계합니다.

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | A mailable of type `T` was sent, or queued, at least once |
| `assert_sent_to::<T>(recipient)`, `assert_queued_to::<T>(recipient)` | The recipient appears in `To` on a sent or queued email of type `T` |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | A sent, or queued, email of type `T` matches the predicate |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | A mailable of type `T` was sent, or queued, exactly `count` times |
| `assert_not_sent::<T>()` | No mailable of type `T` was sent or queued |
| `assert_nothing_sent()` | No email was sent or queued |
| `sent::<T>()`, `queued::<T>()` | Each sent, or queued, email of type `T` with its mailable, in order |
-->
| 메서드 | 검증하거나 반환하는 내용 |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | `T` 타입의 mailable이 한 번 이상 전송되었거나 큐에 추가되었는지 검증합니다 |
| `assert_sent_to::<T>(recipient)`, `assert_queued_to::<T>(recipient)` | 전송되었거나 큐에 추가된 `T` 타입 이메일의 `To`에 수신자가 있는지 검증합니다 |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | 전송되었거나 큐에 추가된 `T` 타입 이메일이 조건자와 일치하는지 검증합니다 |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | `T` 타입의 mailable이 정확히 `count`번 전송되었거나 큐에 추가되었는지 검증합니다 |
| `assert_not_sent::<T>()` | `T` 타입의 mailable이 전송되거나 큐에 추가되지 않았는지 검증합니다 |
| `assert_nothing_sent()` | 이메일이 전송되거나 큐에 추가되지 않았는지 검증합니다 |
| `sent::<T>()`, `queued::<T>()` | 전송되었거나 큐에 추가된 `T` 타입의 각 이메일을 해당 mailable과 함께 순서대로 반환합니다 |

<!-- The predicate passed to `assert_sent_where` or `assert_queued_where` receives the recorded email, which provides `subject()`, `html()`, `text()`, `has_to`, `has_cc`, `has_bcc`, and `mailable()` to inspect both the rendered message and the original mailable's fields: -->
`assert_sent_where` 또는 `assert_queued_where`에 전달하는 조건 함수는 기록된 메일을 받습니다. `subject()`, `html()`, `text()`, `has_to`, `has_cc`, `has_bcc`, `mailable()`를 통해 렌더링된 메시지와 원래 mailable 필드를 검사할 수 있습니다.

```rust
mail.assert_sent_where::<OrderShipped>(|sent| {
    sent.has_to("taylor@laravel.com")
        && sent.has_cc("sales@example.com")
        && sent.subject() == "Your order has shipped"
        && sent.html().is_some_and(|html| html.contains("Track your order"))
        && sent.mailable().order.id == order.id
});
```

<!-- For a queued email, the predicate can also verify which queue connection, queue name, and delay were configured via `connection()`, `queue()`, and `delay()`: -->
큐에 등록한 메일은 조건 함수에서 `connection()`, `queue()`, `delay()`로 큐 연결, 큐 이름, 지연 설정도 확인할 수 있습니다.

```rust
mail.assert_queued_where::<OrderShipped>(|queued| {
    queued.connection() == "redis"
        && queued.queue() == "mail"
        && queued.delay() == 10.minutes()
});
```

<!-- To test a mailable on its own without going through a route, render it with `mail::render` and inspect the returned `Email`: -->
라우트를 거치지 않고 mailable만 테스트하려면 `mail::render`로 렌더링한 뒤 반환된 `Email`을 검사하세요.

```rust
let email = mail::render(OrderShipped::new(order)?)?;

assert_eq!(email.subject(), "Your order has shipped");
assert!(email.text().unwrap().contains("Order #42 is on its way."));
```
