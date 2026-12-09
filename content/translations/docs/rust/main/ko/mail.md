<!-- # Mail -->
# Mail

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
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
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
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

<!-- Most applications email their users, such as an order confirmation when an order ships or a link that resets a forgotten password. With `laravel::mail`, you describe each kind of email as a mailable, a struct whose fields fill in an email [view](views.md). Then you send it through Resend, Amazon SES, or a transport of your own. -->
대부분의 애플리케이션은 주문이 배송될 때 보내는 주문 확인이나 잊어버린 비밀번호를 재설정하는 링크와 같은 이메일을 사용자에게 보냅니다. `laravel::mail`에서는 각 종류의 이메일을 mailable로 정의합니다. mailable은 필드로 이메일 [view](views.md)를 채우는 구조체입니다. 그런 다음 Resend, Amazon SES 또는 직접 만든 전송 수단을 통해 이메일을 보냅니다.

<!-- Laravel doesn't include an SMTP transport. A package can add one, as [Writing a transport](#writing-a-transport) describes. -->
Laravel에는 SMTP 전송 수단이 포함되어 있지 않습니다. [Writing a transport](#writing-a-transport)에서 설명하는 대로 패키지를 통해 추가할 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. Most applications only set these variables in `.env`: -->
메일 설정에서는 기본 메일러, 발신자, 메일러 자체를 지정합니다. 대부분의 애플리케이션에서는 `.env`에서 다음 변수만 설정합니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't set its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The default queue connection and queue |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `MAIL_MAILER` | 기본 메일러 | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 발신자를 별도로 지정하지 않은 모든 이메일의 발신자 | `hello@example.com`, 이름은 `APP_NAME`에서 따옴 |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail)이(가) 전송되는 위치 | 기본 큐 연결 및 큐 |
| `MAIL_LOGO_URL` | [email header](#mail-views)의 이미지 | 없음. 따라서 헤더에 `APP_NAME` 표시 |

<!-- The skeleton defines its mailers in `src/config/mail.rs`, where you may add your own: -->
스켈레톤은 `src/config/mail.rs`에서 메일러를 정의하며, 여기에 직접 메일러를 추가할 수 있습니다:

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, MailerConfig, Resend, Ses};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("resend", Resend::from_env(env));
    mail.add_mailer("ses", Ses::from_env(env));
    mail.add_mailer("log", MailerConfig::Log);
    mail.add_mailer("failover", MailerConfig::failover(["resend", "ses"]));

    mail
}
```

<a name="mailers"></a>
<a name="choosing-a-mailer"></a>
<!-- ### Mailers -->
### Mailers

<!-- Each mailer sends email through a transport: -->
각 메일러는 전송 방식을 통해 이메일을 보냅니다:

<!--
| Transport | Sends email |
| --- | --- |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). Needs the `ses` feature. |
| `log` | Nowhere. It writes each email to the log. |
| `failover` | Through the first of several other mailers that works. See [Failing over](#failing-over). |
-->
| 전송 방식 | 이메일 전송 여부 |
| --- | --- |
| `resend` | [Resend's API](#resend)을 통해 전송. |
| `ses` | [Amazon SES](#amazon-ses)을 통해 전송합니다. `ses` 기능이 필요합니다. |
| `log` | 어디에도 보내지 않습니다. 각 이메일을 로그에 기록합니다. |
| `failover` | 여러 다른 메일러 중 처음으로 작동하는 메일러를 통해 전송합니다. [Failing over](#failing-over)을 참조하세요. |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at `info`, and the bodies at `debug`, so you can read what your application would have sent. -->
`log` 메일러가 기본값이므로 새 애플리케이션은 제공업체를 선택하기 전까지 아무것도 보내지 않습니다. 로컬 개발에서는 이 메일러를 유지하세요. 각 이메일의 발신자, 수신자, 제목은 `info` 수준으로, 본문은 `debug` 수준으로 기록하므로 애플리케이션이 어떤 이메일을 보냈을지 확인할 수 있습니다.

<!-- To send one email through a mailer other than the default, such as the `ses` mailer from your configuration, start with `mail::mailer` instead of `mail::to`. With the `OrderShipped` mailable from [Sending mail](#sending-mail): -->
설정에 있는 `ses` 메일러처럼 기본값이 아닌 메일러를 통해 이메일 한 통을 보내려면 `mail::to` 대신 `mail::mailer`로 시작하세요. [Sending mail](#sending-mail)의 `OrderShipped` mailable을 사용하면 다음과 같습니다:

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)에는 API 키만 필요하고 Cargo 기능은 필요하지 않으므로, `log` 메일러에서 실제 이메일 전송으로 전환하는 가장 빠른 방법입니다. `RESEND_KEY`를 API 키로 설정하고 메일러를 선택하세요:

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads: -->
Resend는 이메일 디자인을 호스팅된 템플릿으로 저장할 수 있으며, 수신자가 주제별로 구독을 취소할 수 있게 해 줍니다. `with`는 `resend` 전송 방식만 읽는 옵션을 추가합니다:

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(resend::Template::new("welcome").variable("CTA_LINK", "https://acme.test/start"));

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

<!-- A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend 템플릿이 본문을 제공하므로 첫 번째 메시지에는 `view`, `html` 또는 `text`가 없습니다. 다른 전송 방식은 Resend의 옵션을 무시하므로, SES에서는 보낼 본문이 없어 템플릿 이메일 전송이 실패합니다.

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send through Amazon SES, enable Laravel's `ses` feature in your `Cargo.toml`: -->
Amazon SES를 통해 보내려면 `Cargo.toml`에서 Laravel의 `ses` 기능을 활성화하세요:

```toml
laravel-rust = { path = "../rust-framework", features = ["ses"] }
```

<!-- The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, such as a server's IAM role. `SES_CONFIGURATION_SET` sends every email with that configuration set: -->
`ses` 메일러는 `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` 및 `AWS_SESSION_TOKEN`를 읽습니다. 이 값들이 없으면 서버의 IAM 역할과 같은 AWS SDK의 기본값을 사용합니다. `SES_CONFIGURATION_SET`는 해당 구성 세트를 사용하여 모든 이메일을 보냅니다:

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. `MailerConfig::failover(["resend", "ses"])` defines a mailer that tries each mailer in order, logs a warning when one fails, and moves on to the next. To use it, select it as your default mailer: -->
제공업체에 장애가 발생하면 장애 조치 메일러가 예비 메일러를 통해 전송합니다. `MailerConfig::failover(["resend", "ses"])`는 각 메일러를 순서대로 시도하고, 하나가 실패하면 경고를 기록한 뒤 다음 메일러로 넘어가는 메일러를 정의합니다. 이를 사용하려면 기본 메일러로 선택하세요:

```ini
MAIL_MAILER=failover
```

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a struct that describes one kind of email. You may keep your mailables in a module such as `src/mail.rs`. Derive `Mailable`, and the struct's fields become the data of its view. Say your application has an `Order` [model](models.md): -->
mailable은 한 종류의 이메일을 설명하는 구조체입니다. mailable은 `src/mail.rs` 같은 모듈에 보관할 수 있습니다. `Mailable`을 derive하면 구조체의 필드가 해당 뷰의 데이터가 됩니다. 애플리케이션에 `Order` [model](models.md)이 있다고 가정해 보겠습니다:

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name, as in `{{ order.id }}`, so each field's type must implement `Serialize`. The derive renders the view as the HTML body, and generates a [plain text body](#plain-text-versions) from it. -->
이메일의 뷰 이름은 구조체 이름을 케밥 케이스로 변환한 것이므로, `OrderShipped`은 `resources/views/mail/order-shipped.html`을 렌더링합니다. 뷰는 `{{ order.id }}`처럼 각 필드를 이름으로 읽으므로, 각 필드의 타입은 `Serialize`을 구현해야 합니다. derive는 뷰를 HTML 본문으로 렌더링하고, 이를 바탕으로 [plain text body](#plain-text-versions)을 생성합니다.

<!-- `#[mail(..)]` on the struct takes these options: -->
구조체의 `#[mail(..)]`은 다음 옵션을 받습니다:

<!--
| Option | Sets | Default |
| --- | --- | --- |
| `subject` | The subject. A `{field}` placeholder shows a field of the struct, as in `subject = "Order #{order_id} has shipped"` | The struct's name as words, such as `Order Shipped` |
| `view` | The view, such as `view = "mail.shipped"` | `mail.` and the struct's name in kebab case |
| `text` | A view for the text body, instead of text generated from `view`. With `text` and no `view`, the email has only a text body | Text generated from the view |
-->
| 옵션 | 설정 대상 | 기본값 |
| --- | --- | --- |
| `subject` | 제목. `{field}` 자리표시자는 `subject = "Order #{order_id} has shipped"`에서처럼 구조체의 필드를 표시합니다 | `Order Shipped`처럼 구조체 이름을 단어로 풀어 쓴 값 |
| `view` | `view = "mail.shipped"` 등의 뷰 | `mail.` 및 케밥 케이스로 표기한 구조체 이름 |
| `text` | `view`에서 생성된 텍스트 대신 텍스트 본문에 사용할 뷰. `text`가 있고 `view`가 없으면 이메일에는 텍스트 본문만 포함됩니다 | 뷰에서 생성된 텍스트 |

<!-- Values such as URLs belong in a constructor. Laravel builds the email in the code that sends it, so the constructor has the current request's configuration and context: -->
URL 같은 값은 생성자에 넣어야 합니다. Laravel은 이메일을 보내는 코드에서 이메일을 구성하므로 생성자에는 현재 요청의 설정과 컨텍스트가 있습니다:

```rust
use laravel::url;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = url::route(orders::show, [("order", order.id)])?;

        Ok(Self { order, url })
    }
}
```

<!-- Fields may also add recipients and attachments. `#[mail(to)]`, `cc`, `bcc`, and `reply_to` take a field that converts into [recipients](#recipients), and the view still receives it. `#[mail(attach)]` takes an [`Attachment`](#attachments), which the view doesn't receive: -->
필드로 수신자와 첨부 파일을 추가할 수도 있습니다. `#[mail(to)]`, `cc`, `bcc`, `reply_to`는 [recipients](#recipients)로 변환되는 필드를 받으며, 해당 필드는 뷰에도 계속 전달됩니다. `#[mail(attach)]`는 [`Attachment`](#attachments)를 받으며, 이는 뷰에 전달되지 않습니다:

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

<!-- A mailable needs no registration and no Serde derives. Even a [queued](#queueing-mail) email renders in the code that sends it, and the queue holds the rendered email. -->
mailable은 등록할 필요도 없고 Serde derive도 필요하지 않습니다. [queued](#queueing-mail) 이메일도 이를 보내는 코드에서 렌더링되며, 큐에는 렌더링된 이메일이 저장됩니다.

<a name="building-the-message-yourself"></a>
<!-- ### Building the message yourself -->
### Building the message yourself

<!-- For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send: -->
태그, 헤더 또는 데이터에 따라 달라지는 메시지가 필요하다면 `Mailable`를 직접 구현하세요. 이 트레이트의 `build` 메서드는 전송할 `Message`를 반환합니다:

```rust
use laravel::mail::{Mailable, Message};
use laravel::url;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = url::route(orders::show, [("order", self.order.id)])?;

        Ok(Message::new()
            .subject(format!("Order #{} has shipped", self.order.id))
            .view(view("mail.order-shipped", data! { order => self.order, url }))
            .tag("category", "shipping"))
    }
}
```

<!-- `Message` is a builder with these methods: -->
`Message`는 다음 메서드를 제공하는 빌더입니다:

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
| `header` | A custom header, such as `List-Unsubscribe`. |
| `tag` | A name and a value that the provider stores with the email, for filtering and webhooks. |
| `with` | An option for one provider, such as a [Resend template](#transport-options). |
-->
| 메서드 | 설정 항목 |
| --- | --- |
| `from` | `MAIL_FROM_ADDRESS` 대신 사용할 발신자. |
| `reply_to` | 답장을 받을 주소. |
| `to`, `cc`, `bcc` | send가 지정하는 수신자에 추가되는 수신자. |
| `subject` | 제목. |
| `view` | HTML 본문과 동일한 뷰에서 생성된 텍스트 본문. |
| `html`, `text` | `View` 또는 문자열로 HTML 본문이나 일반 텍스트 본문만 설정합니다. |
| `attach` | [attachment](#attachments). |
| `embed` | [inline image](#inline-images). |
| `header` | `List-Unsubscribe`와 같은 사용자 정의 헤더. |
| `tag` | 필터링 및 웹훅을 위해 제공업체가 이메일과 함께 저장하는 이름과 값. |
| `with` | [Resend template](#transport-options)와 같은 특정 프로바이더용 옵션. |

<!-- `build` borrows the mailable, so the [mail fake](#testing) can keep it for your tests. Pass fields by reference, as in `.to(&self.user)` and `.text(&self.summary)`, and clone a field you hand to the message, as in `.attach(self.pdf.clone())`. Keep file contents in an `Attachment` field, which shares its bytes when cloned. -->
`build`는 메일러블을 빌리므로 [mail fake](#testing)가 테스트를 위해 이를 보관할 수 있습니다. `.to(&self.user)`와 `.text(&self.summary)`처럼 필드를 참조로 전달하고, 메시지에 넘기는 필드는 `.attach(self.pdf.clone())`처럼 복제하세요. 파일 내용은 `Attachment` 필드에 보관하세요. 이 필드는 복제될 때 바이트를 공유합니다.

<!-- `Message` is a mailable too, so an email that needs no struct of its own can be a message: -->
`Message`도 메일러블이므로 별도의 구조체가 필요 없는 이메일은 메시지로 만들 수 있습니다:

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- A mail view is an ordinary [view](views.md) in `resources/views`. Extend `laravel::mail.message` to give it Laravel's email frame: a header that shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. Put the email's body in the `content` block: -->
메일 뷰는 `resources/views`에 있는 일반적인 [view](views.md)입니다. `laravel::mail.message`를 확장하면 Laravel의 이메일 틀이 적용됩니다. 이 틀은 로고 또는 `APP_NAME`를 표시하고 `APP_URL`로 연결되는 헤더와 푸터로 구성됩니다. 이메일 본문은 `content` 블록에 넣으세요:

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>Order #{{ order.id }} is on its way.</p>

    {% call mail.panel() %}Arriving {{ order.eta }}{% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`. Data that `with_views` [shares with every view](views.md#sharing-data-with-all-views) still applies. -->
메일 뷰는 현재 요청 없이 렌더링되므로 세션, 유효성 검사 오류 또는 `laravel::view::share`로 공유한 데이터를 받지 않습니다. `with_views`가 [shares with every view](views.md#sharing-data-with-all-views) 데이터는 여전히 적용됩니다.

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
헤더에 로고를 표시하려면 `MAIL_LOGO_URL`를 공개 URL로 설정하세요. Gmail과 Outlook은 SVG 이미지를 표시하지 않으므로 높이가 64픽셀이고 너비가 최대 400픽셀인 PNG를 사용하세요.

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- `laravel::mail.components` holds [macro components](templates.md#components-with-macros) for the parts most emails share. Import them in each view that uses them, as above: -->
`laravel::mail.components`에는 대부분의 이메일에 공통으로 쓰이는 부분을 위한 [macro components](templates.md#components-with-macros)가 있습니다. 위와 같이 이를 사용하는 각 뷰에서 가져오세요:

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
| `mail.button(label, url, color="primary", align="left")` | 버튼 스타일의 링크: 검은색이며, `color`이 `"secondary"`이면 테두리가 있는 흰색입니다. `align`은 `"center"`와 `"right"`도 받습니다 |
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
| `subcopy` | Fine print, such as the button's URL | Empty |
| `header` | The header row | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | The footer row | `© {{ app_name }}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |
-->
| 블록 | 포함 내용 | 기본값 |
| --- | --- | --- |
| `content` | 이메일 본문 | 비어 있음 |
| `subcopy` | 버튼의 URL과 같은 작은 글씨의 안내 문구 | 비어 있음 |
| `header` | 헤더 행 | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | 푸터 행 | `© {{ app_name }}. All rights reserved.` |
| `head` | `<head>`의 추가 태그 | 비어 있음 |

<!-- Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`. -->
모든 메일 뷰는 `APP_NAME`, `APP_URL`, `MAIL_LOGO_URL`에서 각각 `app_name`, `app_url`, `mail_logo`를 읽을 수 있습니다.

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email. It renders the view a second time with simpler markup for each component, then converts the result to text. The order email above becomes: -->
일부 사람들은 이메일을 일반 텍스트로 읽으며, 스팸 필터는 텍스트 본문이 있는 이메일을 더 신뢰합니다. `view`는 모든 이메일에 텍스트 본문을 생성합니다. 각 컴포넌트에 더 간단한 마크업을 사용해 뷰를 두 번째로 렌더링한 다음, 결과를 텍스트로 변환합니다. 위의 주문 이메일은 다음과 같이 바뀝니다:

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42/track

© Acme. All rights reserved.
```

<!-- During the second render, the `mail_text` variable is true, so your own views may leave out markup that has no place in text, as in `{% if not mail_text %}<img src="..." alt="">{% endif %}`. To write the text body yourself, pass a view or a string to `text`, or set the `text` option on a derived mailable. -->
두 번째 렌더링에서는 `mail_text` 변수가 true이므로, 직접 작성한 뷰에서 `{% if not mail_text %}<img src="..." alt="">{% endif %}`처럼 텍스트에 적합하지 않은 마크업을 생략할 수 있습니다. 텍스트 본문을 직접 작성하려면 `text`에 뷰나 문자열을 전달하거나, 파생된 mailable에 `text` 옵션을 설정하세요.

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Extend `laravel::mail.message` and override its blocks: -->
모든 이메일에 동일한 푸터, 헤더 또는 추가 CSS를 적용하려면 기본 뷰를 직접 작성하세요. `laravel::mail.message`를 확장하고 해당 블록을 재정의하세요:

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
그런 다음 `laravel::mail.message` 대신 직접 작성한 기본 뷰를 확장하세요:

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
생성된 텍스트 본문에도 직접 작성한 블록이 사용됩니다. `head` 블록의 CSS로 제목, 단락, 링크, 목록, 표의 스타일을 변경할 수 있습니다. 컴포넌트의 색상은 변경할 수 없습니다. 일부 메일 클라이언트가 `<style>` 블록을 무시하기 때문에 컴포넌트는 스타일을 인라인으로 설정합니다. 이를 변경하려면 [copy the components](#customizing-the-components).

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the frame itself, copy the framework's view from its `resources/views/mail/` directory into `resources/views/vendor/laravel/mail/`, keep the file name, and edit your copy. Laravel uses your copy in place of its own: -->
컴포넌트나 프레임 자체를 변경하려면 프레임워크의 `resources/views/mail/` 디렉터리에서 뷰를 `resources/views/vendor/laravel/mail/`로 복사하고, 파일 이름을 유지한 채 복사본을 수정하세요. Laravel은 자체 뷰 대신 이 복사본을 사용합니다:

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
`components.html`의 사본은 모든 컴포넌트를 대체하므로, 변경하지 않는 컴포넌트도 유지하세요. 컴포넌트에서 `{% if mail_text %}`은 텍스트 렌더링의 마크업을 선택합니다.

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail::render` returns the `Email` that a transport would receive, without sending it, so a development route can return its HTML: -->
이메일을 디자인하는 동안에는 받은편지함으로 보내지 않고 브라우저에서 확인하고 싶을 것입니다. `mail::render`은 전송하지 않고 전송 계층이 받게 될 `Email`을 반환하므로, 개발용 라우트에서 해당 HTML을 반환할 수 있습니다:

```rust
use laravel::mail;
use laravel::view::Html;

pub async fn preview(Params(id): Params<i64>) -> laravel::Result<Html> {
    let order = Order::find_or_fail(id).await?;
    let email = mail::render(OrderShipped::new(order)?)?;

    Ok(Html::raw(email.html().unwrap_or_default()))
}
```

<a name="sending-mail"></a>
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, name its recipients with `mail::to` and choose how to send it. Most handlers should `queue` their email, so the request doesn't wait for the provider and a worker retries the email if the provider fails: -->
메일러블을 보내려면 `mail::to`으로 수신자를 지정하고 전송 방법을 선택하세요. 대부분의 핸들러에서는 이메일을 `queue`해야 합니다. 그러면 요청이 프로바이더를 기다리지 않고, 프로바이더에 장애가 발생하면 워커가 이메일 전송을 재시도합니다:

```rust
use laravel::mail;

use crate::mail::OrderShipped;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(id).await?;
    let customer = User::find_or_fail(order.user_id).await?;

    // Ship the order...

    mail::to(&customer).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

<!-- Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone, as in `OrderShipped::new(order.clone())?`. -->
전송 시 메일러블의 소유권을 가져갑니다. 전송 후에도 값을 계속 사용하려면 `OrderShipped::new(order.clone())?`처럼 메일러블에 복제본을 전달하세요.

<!-- There are three ways to send: -->
전송 방법은 세 가지입니다:

<!--
| Method | The caller waits for | Retries | Survives a crash |
| --- | --- | --- | --- |
| `send` | The provider | No | No |
| `send_background` | Nothing | No | No |
| `queue` | The queue | Yes | Yes |
-->
| 메서드 | 호출자가 기다리는 대상 | 재시도 | 비정상 종료 후에도 유지 |
| --- | --- | --- | --- |
| `send` | 제공업체 | 아니요 | 아니요 |
| `send_background` | 없음 | 아니요 | 아니요 |
| `queue` | 큐 | 예 | 예 |

<!-- Each of them renders the email before it returns, so a view that fails to render or an invalid address fails in the code that sends, and nothing reaches the provider. A mailable that sets its own recipients, with `#[mail(to)]`, may skip `to`, as in `mail::queue(invoice_paid)`. -->
각 메서드는 반환하기 전에 이메일을 렌더링하므로, 뷰 렌더링에 실패하거나 주소가 유효하지 않으면 전송하는 코드에서 실패하며 프로바이더에게는 아무것도 전달되지 않습니다. `#[mail(to)]`으로 수신자를 직접 설정하는 mailable은 `mail::queue(invoice_paid)`처럼 `to`을 생략할 수 있습니다.

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, such as in `src/models/user.rs`: -->
`to`, `cc`, `bcc`는 `&str`, `String`, `(email, name)` 쌍, `Address` 또는 이들로 구성된 배열, `Vec`, 슬라이스를 받습니다. 사용자에게 직접 전송하려면 `src/models/user.rs`에서처럼 `From<&User> for Address`을 한 번 구현하세요:

```rust
use laravel::mail::{self, Address};

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Then you may pass a `&User`, as in any of these: -->
그러면 다음 예시들처럼 `&User`을 전달할 수 있습니다:

```rust
mail::to(&user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

<!-- The same conversion covers an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so a handler can send to the logged-in user. Say your application has a `Welcome` mailable: -->
같은 변환이 [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)에도 적용되므로 핸들러에서 로그인한 사용자에게 전송할 수 있습니다. 애플리케이션에 `Welcome` mailable이 있다고 가정해 보겠습니다:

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

mail::to(&customer)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
    .await?;
```

<!-- Laravel renders the email when you queue it, and encrypts it with your application key, so password reset links and other secrets are safe in the queue. Like every job, the email waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. -->
Laravel은 이메일을 큐에 넣을 때 렌더링하고 애플리케이션 키로 암호화하므로, 비밀번호 재설정 링크와 기타 비밀 정보가 큐에서 안전하게 보호됩니다. 모든 작업과 마찬가지로 이메일은 현재 [database transaction](queues.md#database-transactions)이 커밋될 때까지 기다리며, 롤백되면 폐기됩니다.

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
        let order = Order::find_or_fail(self.order_id).await?;
        let customer = User::find_or_fail(order.user_id).await?;

        mail::to(&customer).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- `send_background` sends the email without a queue, and without making the caller wait for the provider. In the `ship` handler, there's no `.await`: -->
`send_background`는 큐 없이 이메일을 전송하며, 호출자가 프로바이더를 기다리게 하지 않습니다. `ship` 핸들러에는 `.await`이 없습니다:

```rust
mail::to(&customer).send_background(OrderShipped::new(order)?)?;
```

<!-- The email sends from a background task in the same process, and Laravel reports its errors. Inside a database transaction, it waits for the commit. A background send isn't retried and doesn't survive a crash or a deploy, so use `queue` for email that must arrive. -->
이메일은 같은 프로세스의 백그라운드 작업에서 전송되며, Laravel이 해당 작업의 오류를 보고합니다. 데이터베이스 트랜잭션 내에서는 커밋을 기다립니다. 백그라운드 전송은 재시도되지 않으며 프로세스가 비정상 종료되거나 배포가 이루어지면 유지되지 않으므로, 반드시 도착해야 하는 이메일에는 `queue`을 사용하세요.

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach a file, pass an `Attachment` to the message's `attach` method, or to a derived mailable's `#[mail(attach)]` field. This function builds an invoice email from a PDF your application has rendered: -->
파일을 첨부하려면 메시지의 `attach` 메서드 또는 파생된 mailable의 `#[mail(attach)]` 필드에 `Attachment`을 전달하세요. 이 함수는 애플리케이션이 렌더링한 PDF로 청구서 이메일을 만듭니다:

```rust
use laravel::mail::{Attachment, Message};

pub fn invoice_email(number: i64, pdf: Vec<u8>) -> Message {
    Message::new()
        .subject(format!("Invoice #{number}"))
        .attach(Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")))
        .attach(Attachment::from_path("resources/terms.pdf"))
}
```

<!-- These constructors cover the places a file comes from: -->
다음 생성자들은 파일을 가져오는 위치에 따라 사용할 수 있습니다:

<!--
| Constructor | Attaches | Reads the file |
| --- | --- | --- |
| `from_bytes(contents, name)` | Bytes you already have, such as a `Vec<u8>` or a `String` | Already in memory |
| `from_upload(&file)` | An [uploaded file](requests.md) | When you await it |
| `from_storage(path)`, `from_storage_disk(disk, path)` | A file on a [storage disk](filesystem.md) | When the email sends |
| `from_path(path)` | A file that ships with your application, relative to its base path | When the email sends |
| `from_url(url)` | A file at an HTTPS URL | When the email sends |
-->
| 생성자 | 첨부 대상 | 파일을 읽는 시점 |
| --- | --- | --- |
| `from_bytes(contents, name)` | `Vec<u8>` 또는 `String` 등 이미 보유한 바이트 | 이미 메모리에 있음 |
| `from_upload(&file)` | [uploaded file](requests.md) | await할 때 |
| `from_storage(path)`, `from_storage_disk(disk, path)` | [storage disk](filesystem.md)에 있는 파일 | 이메일을 보낼 때 |
| `from_path(path)` | 애플리케이션의 기본 경로를 기준으로 한 상대 경로에 있는, 애플리케이션과 함께 배포되는 파일 | 이메일이 전송될 때 |
| `from_url(url)` | HTTPS URL에 있는 파일 | 이메일을 보낼 때 |

<!-- `name` and `content_type` set the file name and content type that the recipient sees. The name defaults to the last segment of the path or URL, and the content type to a guess from the name. An email's attachments may hold up to 25 MiB together. -->
`name`과 `content_type`은 수신자에게 표시되는 파일 이름과 콘텐츠 유형을 설정합니다. 이름의 기본값은 경로나 URL의 마지막 부분이며, 콘텐츠 유형의 기본값은 이름에서 추정한 값입니다. 이메일 하나에 첨부할 수 있는 파일의 총 크기는 최대 25 MiB입니다.

<!-- A queued email's job holds bytes and uploads in full, but holds only the path of a storage file. For a queued email with a large file, store the file on a disk that your workers can reach, and attach it with `from_storage_disk`. This handler emails a signed contract that the user uploads: -->
대기열에 추가된 이메일의 작업은 바이트와 업로드 파일을 통째로 보관하지만, 스토리지 파일은 경로만 보관합니다. 큰 파일이 포함된 이메일을 대기열에 추가할 때는 워커가 접근할 수 있는 디스크에 파일을 저장하고 `from_storage_disk`으로 첨부하세요. 다음 핸들러는 사용자가 업로드한 서명된 계약서를 이메일로 보냅니다:

```rust
use laravel::auth::Authenticated;
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

pub async fn store(user: Authenticated<User>, request: Request) -> laravel::Result<Redirect> {
    let contract = request.file("contract").or_abort(422)?;
    let path = contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path).name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

<!-- `store` generates a file name, so set `name` to the name the recipient sees. The file must still exist when the email sends, including retries a minute or more later. Laravel doesn't delete it, so remove old files with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
`store`은 파일 이름을 생성하므로, `name`을 수신자에게 표시할 이름으로 설정하세요. 1분 이상 지난 후 재시도하는 경우를 포함해, 이메일을 보낼 때 파일이 여전히 존재해야 합니다. Laravel은 파일을 삭제하지 않으므로 스토리지 수명 주기 규칙이나 [scheduled task](scheduling.md)을 사용해 오래된 파일을 제거하세요.

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, `embed` it under a content ID. The HTML body, or a mail view, shows it with a `cid:` URL: -->
이미지를 첨부 파일 대신 이메일 안에 표시하려면 콘텐츠 ID를 지정하여 `embed`하세요. HTML 본문이나 메일 뷰에서는 `cid:` URL로 이미지를 표시합니다:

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
Laravel은 각 이메일을 `mail.render` 스팬과 `mail.send` 스팬에서 [traces](tracing.md)합니다. 스팬에는 mailable의 타입, 메일러, ID가 포함되지만 주소, 제목, 본문은 포함되지 않습니다. 대기열에 추가된 이메일의 작업은 해당 이메일을 대기열에 추가한 코드의 트레이스를 이어갑니다. 전송이 성공할 때마다 [Framework log lines](logging.md#framework-log-lines)에 설명된 대로 `laravel::mail` 타깃 아래에 `debug` 로그 한 줄도 기록합니다.

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To send through another provider, write a transport. A transport implements `laravel::mail::Transport`, which has one async method. This Postmark transport uses Laravel's [HTTP client](http-client.md), so the HTTP fake can test it: -->
다른 제공업체를 통해 보내려면 전송기를 작성하세요. 전송기는 비동기 메서드 하나가 있는 `laravel::mail::Transport`을 구현합니다. 다음 Postmark 전송기는 Laravel의 [HTTP client](http-client.md)을 사용하므로 HTTP 페이크로 테스트할 수 있습니다:

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};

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

<!-- The transport receives an email that Laravel has already rendered and checked. Return the provider's errors from `send`, and a queue worker retries a queued email. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email without a retry, because sending it again would fail the same way. -->
전송기는 Laravel이 이미 렌더링하고 검사한 이메일을 받습니다. `send`에서 제공업체의 오류를 반환하면 큐 워커가 대기열에 추가된 이메일의 전송을 재시도합니다. `ensure_successful`에서 반환된 `4xx` 응답 중 `408`, `409`, `429`를 제외한 응답은 재시도 없이 이메일 전송을 실패 처리합니다. 다시 보내도 같은 방식으로 실패하기 때문입니다.

<!-- Register the transport as a driver from a [service provider](providers.md). The provider reads the token into a config section, and the driver's factory builds the transport on the mailer's first send: -->
[service provider](providers.md)에서 전송기를 드라이버로 등록하세요. 프로바이더는 토큰을 읽어 설정 섹션에 넣고, 드라이버의 팩터리는 메일러가 처음 전송할 때 전송기를 생성합니다:

```rust
use laravel::config::{Config, Env};
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct PostmarkConfig {
    pub token: String,
}

pub struct PostmarkProvider;

impl ServiceProvider for PostmarkProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });
    }

    fn register(&self, app: &mut Registrar) {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    }
}
```

<!-- Then define a mailer that uses the driver in `src/config/mail.rs`, and select it: -->
그런 다음 `src/config/mail.rs`에서 해당 드라이버를 사용하는 메일러를 정의하고 선택하세요:

```rust
mail.add_mailer("postmark", MailerConfig::custom("postmark"));
```

```ini
MAIL_MAILER=postmark
```

<!-- A transport may also read options that a message sets with `with`, as the `resend` transport reads its templates. Define one by implementing `TransportOption`, and read it in `send` with `email.option::<MessageStream>()?`: -->
트랜스포트는 `resend` 트랜스포트가 템플릿을 읽는 것처럼 메시지가 `with`으로 설정한 옵션을 읽을 수도 있습니다. `TransportOption`를 구현하여 옵션을 정의하고, `send`에서 `email.option::<MessageStream>()?`로 읽으세요:

```rust
use laravel::mail::TransportOption;

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views, and a template error fails the test: -->
이메일을 보내는 코드를 테스트할 때는 프로바이더에 접속하지 않고도 어떤 이메일을 누구에게 보냈는지 확인하고 싶을 것입니다. `mail::fake()`는 이메일을 보내는 대신 기록합니다. 이 페이크는 각 mailable을 렌더링된 이메일과 함께 보관하므로, 어설션으로 뷰뿐만 아니라 mailable의 필드도 확인할 수 있으며 템플릿 오류가 있으면 테스트가 실패합니다:

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_where::<OrderShipped>(|queued| {
        queued.mailable().order.id == order.id && queued.has_to("taylor@laravel.com")
    });

    Ok(())
}
```

<!-- `send` and `send_background` count as sent, and `queue` counts as queued: -->
`send`와 `send_background`는 전송된 것으로 집계되고, `queue`는 큐에 추가된 것으로 집계됩니다:

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | A mailable of type `T` was sent, or queued, at least once |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | A sent, or queued, email of type `T` matches the predicate |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | A mailable of type `T` was sent, or queued, exactly `count` times |
| `assert_not_sent::<T>()` | No mailable of type `T` was sent or queued |
| `assert_nothing_sent()` | No email was sent or queued |
| `sent::<T>()`, `queued::<T>()` | Each sent, or queued, email of type `T` with its mailable, in order |
-->
| 메서드 | 검증하거나 반환하는 내용 |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | `T` 타입의 mailable이 한 번 이상 전송되었거나 큐에 추가되었음 |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | 전송되었거나 큐에 추가된 `T` 타입의 이메일이 조건자를 만족함 |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | `T` 타입의 mailable이 정확히 `count`번 전송되었거나 큐에 추가되었음 |
| `assert_not_sent::<T>()` | `T` 타입의 mailable이 전송되지도, 큐에 추가되지도 않았음 |
| `assert_nothing_sent()` | 이메일이 전송되지도 큐에 추가되지도 않았음 |
| `sent::<T>()`, `queued::<T>()` | 전송되거나 큐에 추가된 `T` 타입의 각 이메일과 해당 mailable을 순서대로 반환 |

<!-- The predicate receives the email, with accessors such as `subject()`, `html()`, and `text()`, and `has_to`, `has_cc`, and `has_bcc` to check recipients. `mailable()` returns the mailable you sent, so you may compare its fields with your test's data. For a queued email, the predicate can also check where the job would go, with `connection()`, `queue()`, and `delay()`: -->
조건자는 이메일을 받으며, `subject()`, `html()`, `text()` 같은 접근자와 수신자를 확인하기 위한 `has_to`, `has_cc`, `has_bcc`를 사용할 수 있습니다. `mailable()`는 전송한 mailable을 반환하므로, 해당 필드를 테스트 데이터와 비교할 수 있습니다. 대기열에 추가된 이메일의 경우, 조건자는 `connection()`, `queue()`, `delay()`를 사용하여 작업이 어디로 전달될지도 확인할 수 있습니다:

```rust
mail.assert_queued_where::<OrderShipped>(|queued| queued.queue() == "mail" && queued.delay() == 10.minutes());
```

<!-- To test a mailable on its own, render it with `mail::render`, as in [Previewing mail](#previewing-mail), and check the `Email` it returns. -->
mailable을 단독으로 테스트하려면 [Previewing mail](#previewing-mail)에서처럼 `mail::render`로 렌더링하고, 반환되는 `Email`를 확인하세요.
