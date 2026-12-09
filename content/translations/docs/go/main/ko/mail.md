<!-- # Mail -->
# Mail

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [SMTP](#smtp)
    - [Failing over](#failing-over)
- [Writing mailables](#writing-mailables)
    - [The message](#the-message)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Outlook](#outlook)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout and components](#customizing-the-layout)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
    - [Sending after a commit](#sending-after-a-commit)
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
    - [SMTP](#smtp)
    - [Failing over](#failing-over)
- [Writing mailables](#writing-mailables)
    - [The message](#the-message)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Outlook](#outlook)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout and components](#customizing-the-layout)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
    - [Sending after a commit](#sending-after-a-commit)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications email their users, such as a confirmation when an order ships or a link that resets a forgotten password. With the `mail` package, you describe each kind of email as a mailable. A mailable is a type whose `Build` method returns the message to send, and the message's body is a [view](views.md). You then send the mailable through Resend, Amazon SES, an SMTP server, or a transport you write yourself. -->
대부분의 애플리케이션은 주문이 배송될 때 보내는 확인 메일이나 잊어버린 비밀번호를 재설정하는 링크와 같은 이메일을 사용자에게 보냅니다. `mail` 패키지를 사용하면 각 종류의 이메일을 mailable로 정의할 수 있습니다. mailable은 `Build` 메서드가 전송할 메시지를 반환하는 타입이며, 메시지 본문은 [view](views.md)입니다. 그런 다음 Resend, Amazon SES, SMTP 서버 또는 직접 작성한 전송 수단을 통해 mailable을 보냅니다.

<!-- For example, when an order ships, your handler might send the customer an `OrderShipped` email. Laravel renders the mailable's view, generates a plain text version of it, and hands the email to your mailer. You name the recipients with `mail.To`, and pass `Send` the `ctx` you have, which is `r` in a handler: -->
예를 들어, 주문이 배송되면 핸들러에서 고객에게 `OrderShipped` 이메일을 보낼 수 있습니다. Laravel은 mailable의 뷰를 렌더링하고 일반 텍스트 버전을 생성한 다음 이메일을 메일러에 전달합니다. `mail.To`으로 수신자를 지정하고, 현재 가지고 있는 `ctx`을 `Send`에 전달합니다. 핸들러에서는 이것이 `r`입니다:

```go
err := mail.To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application sends email differently on your machine and in production, so Laravel reads its mail settings from environment variables. Most applications only set these variables in `.env`: -->
애플리케이션은 로컬 컴퓨터와 프로덕션 환경에서 이메일을 보내는 방식이 다르므로, Laravel은 환경 변수에서 메일 설정을 읽습니다. 대부분의 애플리케이션은 `.env`에 다음 변수만 설정합니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The mailer that email goes through | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't name its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The queue's default connection, and that connection's default queue |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `MAIL_MAILER` | 이메일 전송에 사용할 메일러 | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 발신자를 별도로 지정하지 않은 모든 이메일의 발신자 | `hello@example.com`, 이름은 `APP_NAME`에서 가져옴 |
| `MAIL_LOGO_URL` | [email header](#mail-views)의 이미지 | 없음, 따라서 헤더에 `APP_NAME` 표시 |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail)이(가) 전달되는 위치 | 큐의 기본 연결 및 해당 연결의 기본 큐 |

<!-- Laravel reads these variables into `cfg.Mail`, which also holds each mailer's settings. -->
Laravel은 이 변수들을 `cfg.Mail`로 읽어 들이며, 여기에는 각 메일러의 설정도 저장됩니다.

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- A mailer is a named way to send email, such as through Resend or an SMTP server. `MAIL_MAILER` chooses the mailer that every email goes through unless the code that sends it names another. Laravel includes these mailers: -->
메일러는 Resend나 SMTP 서버를 통하는 방식처럼 이름이 지정된 이메일 전송 방식입니다. `MAIL_MAILER`는 이메일을 보내는 코드에서 다른 메일러를 지정하지 않는 한 모든 이메일이 거쳐 가는 메일러를 선택합니다. Laravel에는 다음 메일러가 포함되어 있습니다:

<!--
| Mailer | Sends email |
| --- | --- |
| `log` | Nowhere. It writes each email to the log. |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). |
| `smtp` | Through an [SMTP server](#smtp), such as Mailpit on your machine. |
| `failover` | Through the first of several other mailers that accepts the email, as [Failing over](#failing-over) describes. |
-->
| 메일러 | 이메일 전송 |
| --- | --- |
| `log` | 어디에도 보내지 않습니다. 각 이메일을 로그에 기록합니다. |
| `resend` | [Resend's API](#resend)을 통해 전송합니다. |
| `ses` | [Amazon SES](#amazon-ses)을 통해 전송합니다. |
| `smtp` | 로컬 컴퓨터의 Mailpit과 같은 [SMTP server](#smtp)을 통해 전송합니다. |
| `failover` | [Failing over](#failing-over)에서 설명하는 대로, 여러 다른 메일러 중 이메일을 처음으로 수락하는 메일러를 통해 전송합니다. |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at the `info` level, and the bodies at `debug`, so you can read what your application would have sent. -->
`log` 메일러가 기본값이므로 새 애플리케이션은 제공업체를 선택하기 전까지 아무 메일도 보내지 않습니다. 로컬 개발에서는 이 메일러를 유지하세요. 각 이메일의 발신자, 수신자, 제목은 `info` 수준으로, 본문은 `debug` 수준으로 기록하므로 애플리케이션이 보냈을 내용을 확인할 수 있습니다.

<!-- Sometimes one kind of email should go through a different provider, such as receipts through SES while the rest of your email goes through Resend. To send one email through a mailer other than the default, start with `mail.Use` and the mailer's name: -->
영수증은 SES를 통해 보내고 나머지 이메일은 Resend를 통해 보내는 것처럼, 특정 종류의 이메일을 다른 제공업체를 통해 보내야 할 때가 있습니다. 기본 메일러가 아닌 다른 메일러로 이메일 한 통을 보내려면 `mail.Use`와 메일러 이름으로 시작하세요:

```go
err := mail.Use("ses").To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)에는 API 키만 필요하므로 `log` 메일러에서 실제 이메일 발송으로 전환하는 가장 빠른 방법입니다. `RESEND_KEY`를 API 키로 설정하고 메일러를 선택하세요:

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. The `mail/resend` package holds both as options, which you list in a message's `Options`: -->
Resend는 이메일 디자인을 호스팅된 템플릿으로 저장할 수 있으며, 수신자가 주제별로 구독을 취소할 수 있게 해줍니다. `mail/resend` 패키지는 이 두 기능을 옵션으로 제공하며, 메시지의 `Options`에 나열하면 됩니다:

```go
import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/mail/resend"
)

welcome := mail.Message{
	Subject: "Welcome to Acme",
	Options: []mail.TransportOption{
		resend.Template{ID: "welcome", Variables: map[string]any{"CTA_LINK": "https://acme.test/start"}},
	},
}

changelog := mail.Message{
	Subject: "What's new in October",
	View:    "mails.changelog",
	Data:    "October",
	Options: []mail.TransportOption{resend.Topic{ID: "product-updates"}},
}
```

<!-- A Resend template supplies the body, so the first message has no `View` or `Text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend 템플릿이 본문을 제공하므로 첫 번째 메시지에는 `View` 또는 `Text`가 없습니다. 다른 전송 방식은 Resend의 옵션을 무시하므로 템플릿 이메일은 SES에서 실패합니다. 보낼 본문이 없기 때문입니다.

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- The `ses` mailer sends through Amazon SES's API, in the region that `AWS_DEFAULT_REGION` names: -->
`ses` 메일러는 `AWS_DEFAULT_REGION`에 지정된 리전에서 Amazon SES의 API를 통해 이메일을 보냅니다:

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<!-- On a server with an IAM role, such as an EC2 instance, an ECS task, or an EKS pod, the mailer needs nothing more, because Laravel finds the role's credentials as an [S3 disk](filesystem.md#aws-credentials) does. Anywhere else, set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or name a profile with `AWS_PROFILE`. -->
EC2 인스턴스, ECS 태스크, EKS 파드처럼 IAM 역할이 있는 서버에서는 메일러에 추가로 필요한 것이 없습니다. Laravel이 [S3 disk](filesystem.md#aws-credentials)와 같은 방식으로 역할의 자격 증명을 찾기 때문입니다. 그 밖의 환경에서는 `AWS_ACCESS_KEY_ID`와 `AWS_SECRET_ACCESS_KEY`를 설정하거나 `AWS_PROFILE`로 프로필 이름을 지정하세요.

<!-- `SES_CONFIGURATION_SET` is optional, and sends every email with that configuration set. SES sends only from addresses and domains that you've verified with it. -->
`SES_CONFIGURATION_SET`는 선택 사항이며, 설정하면 모든 이메일을 해당 구성 세트로 보냅니다. SES는 SES에서 확인을 마친 주소와 도메인에서만 이메일을 보냅니다.

<a name="smtp"></a>
<!-- ### SMTP -->
### SMTP

<!-- The `smtp` mailer delivers email to an SMTP server. While you develop, you may run a local catcher such as [Mailpit](https://mailpit.axllent.org), which shows every email your application sends in your browser. Mailpit listens on port `1025`: -->
`smtp` 메일러는 SMTP 서버로 이메일을 전송합니다. 개발 중에는 [Mailpit](https://mailpit.axllent.org) 같은 로컬 메일 수신 도구를 실행하여 애플리케이션이 보내는 모든 이메일을 브라우저에서 확인할 수 있습니다. Mailpit은 `1025` 포트에서 수신 대기합니다:

```ini
MAIL_MAILER=smtp
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
```

<!-- For a provider's SMTP relay, also set `MAIL_USERNAME` and `MAIL_PASSWORD`. The mailer upgrades the connection to TLS when the server offers it, and connects over TLS from the start on port `465`. To choose yourself, set `MAIL_SCHEME` to `smtps` or `smtp`. -->
서비스 제공업체의 SMTP 릴레이를 사용하려면 `MAIL_USERNAME` 및 `MAIL_PASSWORD`도 설정하세요. 메일러는 서버가 TLS를 제공하면 연결을 TLS로 업그레이드하며, `465` 포트에서는 처음부터 TLS로 연결합니다. 직접 선택하려면 `MAIL_SCHEME`를 `smtps` 또는 `smtp`로 설정하세요.

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The `failover` mailer tries `resend`, then `ses`, and logs a warning each time a mailer fails before it moves on to the next. To use it, select it as your mailer: -->
서비스 제공업체에 장애가 발생하면 장애 조치 메일러가 백업을 통해 전송합니다. `failover` 메일러는 `resend`, `ses` 순으로 시도하며, 메일러가 실패할 때마다 다음 메일러로 넘어가기 전에 경고를 기록합니다. 이를 사용하려면 메일러로 선택하세요:

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, list the mailers it tries, in order, in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
다른 순서로 또는 다른 메일러 간에 장애 조치를 수행하려면 `bootstrap/app.go`에 있는 옵션의 [`Configure` function](configuration.md#changing-laravels-configuration)에 시도할 메일러를 순서대로 나열하세요:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Mail.Failover = []string{"ses", "smtp"}
}
```

<!-- When every mailer fails, `Send` returns all of their errors together. -->
모든 메일러가 실패하면 `Send`는 모든 메일러의 오류를 함께 반환합니다.

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a type that describes one kind of email. You may keep your mailables in a package such as `app/mails`, and the views they render in `resources/views/mails`. For example, suppose your application has an `Order` [model](models.md). This mailable is the email a customer gets when their order ships: -->
mailable은 한 종류의 이메일을 정의하는 타입입니다. mailable은 `app/mails` 같은 패키지에, mailable이 렌더링하는 뷰는 `resources/views/mails`에 보관할 수 있습니다. 예를 들어 애플리케이션에 `Order` [model](models.md)이 있다고 가정해 보겠습니다. 이 mailable은 주문이 배송될 때 고객이 받는 이메일입니다:

```go
// mails/order_shipped.go
package mails

import (
	"fmt"

	"github.com/laravel/go-framework/mail"

	"app/models"
)

type OrderShipped struct {
	Order models.Order
}

func (m OrderShipped) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Order #%d has shipped", m.Order.ID),
		View:    "mails.order-shipped",
		Data:    m.Order,
	}
}
```

<!-- `View` names the email's view, `resources/views/mails/order-shipped.html`, which you'll write in [Mail views](#mail-views). `Data` is what the view displays, here the order. -->
`View`는 이메일의 뷰인 `resources/views/mails/order-shipped.html`을 지정하며, 이 뷰는 [Mail views](#mail-views)에서 작성합니다. `Data`는 뷰에 표시할 데이터로, 여기서는 주문입니다.

<!-- The code that sends the email fills in the mailable's fields. Laravel calls `Build` when you send, so the email shows the order as it is at that moment, even when you [queue the email](#queueing-mail). -->
이메일을 보내는 코드가 mailable의 필드를 채웁니다. Laravel은 전송 시 `Build`를 호출하므로, [queue the email](#queueing-mail)하는 경우에도 이메일에는 해당 시점의 주문 상태가 표시됩니다.

<a name="the-message"></a>
<!-- ### The message -->
### The message

<!-- `mail.Message` holds everything about an email except where it goes. Set the fields your email needs: -->
`mail.Message`에는 수신 대상을 제외한 이메일의 모든 정보가 담겨 있습니다. 이메일에 필요한 필드를 설정하세요:

<!--
| Field | Sets |
| --- | --- |
| `From` | The sender, in place of `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`. |
| `ReplyTo` | Addresses that replies go to. |
| `To`, `CC`, `BCC` | Recipients, added to those that the code that sends names. |
| `Subject` | The subject. |
| `View` | The name of the view that renders the HTML body, such as `mails.order-shipped`. Laravel generates the text body from this view too. |
| `Data` | What `View` and `TextView` display. |
| `TextView` | The name of a [`.txt` view](#plain-text-versions) that renders the text body, in place of the generated one. |
| `HTML` | An HTML body you built yourself, such as with a Markdown renderer, for an email without a `View`. |
| `Text` | The plain text body, in place of the generated one. With `Text` and no `View`, the email has only a text body. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | [Images that the HTML shows](#inline-images), by content ID. |
| `Headers` | Custom headers, such as `List-Unsubscribe`. |
| `Tags` | Names and values that the provider stores with the email, for filtering and webhooks. |
| `Options` | Options for one transport, such as a [Resend template](#transport-options). |
-->
| 필드 | 설정 내용 |
| --- | --- |
| `From` | `MAIL_FROM_ADDRESS` 및 `MAIL_FROM_NAME`를 대신할 발신자. |
| `ReplyTo` | 답장이 전송될 주소. |
| `To`, `CC`, `BCC` | 전송하는 코드에서 지정한 수신자에 추가되는 수신자. |
| `Subject` | 제목. |
| `View` | HTML 본문을 렌더링하는 뷰의 이름(예: `mails.order-shipped`). Laravel은 이 뷰에서 텍스트 본문도 생성합니다. |
| `Data` | `View` 및 `TextView`에 표시되는 내용. |
| `TextView` | 자동 생성된 텍스트 본문 대신 텍스트 본문을 렌더링하는 [`.txt` view](#plain-text-versions)의 이름입니다. |
| `HTML` | `View`이 없는 이메일에 사용할, Markdown 렌더러 등으로 직접 만든 HTML 본문입니다. |
| `Text` | 생성된 본문을 대신할 일반 텍스트 본문. `Text`이 있고 `View`이 없으면 이메일에는 텍스트 본문만 포함됩니다. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | 콘텐츠 ID로 지정한 [Images that the HTML shows](#inline-images). |
| `Headers` | `List-Unsubscribe` 등의 사용자 지정 헤더. |
| `Tags` | 필터링과 웹훅을 위해 제공업체가 이메일과 함께 저장하는 이름과 값. |
| `Options` | [Resend template](#transport-options)와 같은 특정 전송 방식의 옵션. |

<!-- Some emails don't need a type of their own, such as a note to your operations team when a nightly import finishes. A `mail.Message` is a mailable too, so a command may send one directly: -->
야간 가져오기가 끝났을 때 운영팀에 보내는 알림처럼, 별도의 타입이 필요하지 않은 이메일도 있습니다. `mail.Message`도 mailable이므로 명령에서 직접 보낼 수 있습니다:

```go
err := mail.To(mail.Address{Email: "ops@example.com"}).Send(ctx, mail.Message{
	Subject: "Import finished",
	Text:    "The nightly import finished.",
})
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- A mail view is an `html/template` file in `resources/views`, like any other [view](views.md) in your application. It renders Laravel's email frame with `{{template "mail::layout" .}}`, and fills the frame's `content` block with its body. The frame has a header, which shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. For example, this view is the body of the order email: -->
메일 뷰는 애플리케이션의 다른 [view](views.md)와 마찬가지로 `resources/views`에 있는 `html/template` 파일입니다. `{{template "mail::layout" .}}`로 Laravel의 이메일 프레임을 렌더링하고, 프레임의 `content` 블록을 본문으로 채웁니다. 프레임에는 로고 또는 `APP_NAME`를 표시하고 `APP_URL`로 연결되는 헤더와 푸터가 있습니다. 예를 들어, 이 뷰는 주문 이메일의 본문입니다:

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mail::layout" .}}

{{define "content"}}
<h1>Your order shipped</h1>
<p>Order #{{.ID}} is on its way.</p>
{{template "mail::panel" (render "eta" .)}}
{{template "mail::button" (dict "Label" "Track your order" "URL" (route "orders.show" "order" .ID))}}
{{end}}

{{define "eta"}}Arriving {{.ETA}}{{end}}
```

<!-- The mailable's `Data` is the view's `.`, here the order. -->
mailable의 `Data`는 뷰의 `.`이며, 여기서는 주문입니다.

<!-- Email often goes out from a job or a command, so mail views render without a request. You may still use `route`, `url`, and `config` in them, and their URLs start with `APP_URL` even when a handler sends the email. Functions that read the request, such as `old` and `csrfField`, fail the render. -->
이메일은 작업이나 명령에서 전송되는 경우가 많으므로 메일 뷰는 요청 없이 렌더링됩니다. 메일 뷰에서도 `route`, `url`, `config`를 사용할 수 있으며, 핸들러에서 이메일을 보내더라도 해당 URL은 `APP_URL`로 시작합니다. `old`와 `csrfField`처럼 요청을 읽는 함수는 렌더링을 실패하게 합니다.

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
헤더에 로고를 표시하려면 `MAIL_LOGO_URL`를 공개 URL로 설정하세요. Gmail과 Outlook은 SVG 이미지를 표시하지 않으므로 높이가 64픽셀이고 너비가 최대 400픽셀인 PNG를 사용하세요.

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- Most emails share a few parts, such as a button or a box that sets a delivery date apart. Laravel's mail components draw these parts with markup that mail clients display correctly. Each component takes one value, so pass a button its settings with `dict`, and pass the components that wrap content a block of your own with `render`: -->
대부분의 이메일에는 버튼이나 배송일을 돋보이게 하는 상자처럼 공통으로 쓰이는 요소가 몇 가지 있습니다. Laravel의 메일 컴포넌트는 메일 클라이언트가 올바르게 표시하는 마크업으로 이러한 요소를 그립니다. 각 컴포넌트는 값 하나를 받으므로, 버튼에는 `dict`로 설정을 전달하고 콘텐츠를 감싸는 컴포넌트에는 `render`로 직접 만든 블록을 전달하세요:

<!--
| Component | Shows |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | A link styled as a button. Add `"Secondary" true` for a white button with a border, or `"Align" "center"` or `"right"` to move it. |
| `{{template "mail::panel" (render "eta" .)}}` | A box that sets its content apart. |
| `{{template "mail::table" (render "items" .)}}` | A wrapper for an HTML `<table>`, which the layout styles as a data table. |
| `{{template "mail::subcopy" (render "link" .)}}` | Fine print below the body, for the layout's `subcopy` block. |
| `{{template "mail::header"}}` | The header row that the layout shows. |
| `{{template "mail::footer" "Acme Inc."}}` | The footer that the layout shows. |
-->
| 컴포넌트 | 표시 내용 |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | 버튼 스타일의 링크입니다. 테두리가 있는 흰색 버튼을 만들려면 `"Secondary" true`을 추가하고, 위치를 옮기려면 `"Align" "center"` 또는 `"right"`을 추가하세요. |
| `{{template "mail::panel" (render "eta" .)}}` | 내용을 돋보이게 하는 상자. |
| `{{template "mail::table" (render "items" .)}}` | HTML `<table>`를 감싸는 래퍼로, 레이아웃에서 데이터 테이블 스타일을 적용합니다. |
| `{{template "mail::subcopy" (render "link" .)}}` | 레이아웃의 `subcopy` 블록에 들어가는, 본문 아래의 작은 글씨 안내문. |
| `{{template "mail::header"}}` | 레이아웃에 표시되는 헤더 행입니다. |
| `{{template "mail::footer" "Acme Inc."}}` | 레이아웃에 표시되는 푸터. |

<!-- `render` runs one of the view's own `{{define}}` blocks and returns its HTML. For example, the block that a table wraps may loop over the order's items: -->
`render`는 뷰 자체의 `{{define}}` 블록 중 하나를 실행하고 해당 HTML을 반환합니다. 예를 들어, 테이블로 감싼 블록은 주문 항목을 순회할 수 있습니다:

```html
{{template "mail::table" (render "items" .)}}

{{define "items"}}
<table>
<tr><th>Item</th><th>Qty</th><th>Amount</th></tr>
{{range .Items}}<tr><td>{{.Name}}</td><td>{{.Qty}}</td><td>{{.Amount}}</td></tr>{{end}}
</table>
{{end}}
```

<a name="outlook"></a>
<!-- ### Outlook -->
### Outlook

<!-- Outlook on Windows draws email with Word, so emails often give Outlook markup of its own in conditional comments, such as a fixed-width table. `html/template` drops every comment that a view writes, so write conditional comments with `mso`, which wraps your markup in `&lt;!--[if mso]&gt;` and `&lt;![endif]--&gt;`: -->
Windows용 Outlook은 Word로 이메일을 표시하므로, 이메일은 고정 너비 테이블과 같은 Outlook 전용 마크업을 조건부 주석으로 제공하는 경우가 많습니다. `html/template`는 뷰가 작성하는 모든 주석을 제거하므로, 마크업을 `<!--[if mso]>`와 `<![endif]-->`로 감싸는 `mso`로 조건부 주석을 작성하세요:

```html
{{mso `<table width="560"><tr><td>`}}
<p>Only Outlook sees the table around this paragraph.</p>
{{mso `</td></tr></table>`}}
```

<!-- `mso` writes its markup without escaping it, so give it only text you write in the view, never data. Laravel's layout already sets Outlook's DPI with `mso`. -->
`mso`는 마크업을 이스케이프하지 않고 출력하므로, 데이터는 절대 전달하지 말고 뷰에서 직접 작성한 텍스트만 전달하세요. Laravel의 레이아웃은 이미 `mso`로 Outlook의 DPI를 설정합니다.

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body, so Laravel generates one from every view. For example, the order email above becomes: -->
일부 사람들은 이메일을 일반 텍스트로 읽으며, 스팸 필터는 텍스트 본문이 있는 이메일을 더 신뢰하므로 Laravel은 모든 뷰에서 텍스트 본문을 생성합니다. 예를 들어, 위의 주문 이메일은 다음과 같이 변환됩니다:

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42

© Acme. All rights reserved.
```

<!-- Laravel renders the view a second time to make the text, and `isText` is true during that render. Your own views may use `isText` to leave out markup that has no place in text, such as a decorative image: -->
Laravel은 텍스트를 만들기 위해 뷰를 두 번째로 렌더링하며, 이 렌더링 중에는 `isText`가 true입니다. 직접 작성한 뷰에서는 `isText`를 사용하여 장식용 이미지처럼 텍스트에 적합하지 않은 마크업을 제외할 수 있습니다:

```html
{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}
```

<!-- If you'd rather write the text body yourself, add a `.txt` view with the same name, such as `resources/views/mails/order-shipped.txt`, and set the message's `TextView` to `mails.order-shipped`. `text/template` renders the file and escapes nothing, so `&` and `<` show as they are: -->
텍스트 본문을 직접 작성하려면 `resources/views/mails/order-shipped.txt`처럼 이름이 같은 `.txt` 뷰를 추가하고 메시지의 `TextView`를 `mails.order-shipped`로 설정하세요. `text/template`는 파일을 렌더링하며 아무것도 이스케이프하지 않으므로, `&`와 `<`는 그대로 표시됩니다:

```text
Your order #{{.ID}} shipped, and arrives {{.ETA}}.

Track it at {{route "orders.show" "order" .ID}}
```

<!-- For a text body that needs no view at all, set the message's `Text`. -->
뷰가 전혀 필요 없는 텍스트 본문을 사용하려면 메시지의 `Text`를 설정하세요.

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout and components -->
### Customizing the layout and components

<!-- To change one part of the frame for a single email, define the layout's block of that name in the email's view. Besides `content`, the layout has a `head` block for extra tags such as a `<style>` block, a `header` block, a `subcopy` block for fine print above the footer, and a `footer` block. For example, this footer links to the user's email preferences: -->
단일 이메일의 틀에서 한 부분을 변경하려면 이메일 뷰에서 해당 이름의 레이아웃 블록을 정의하세요. 레이아웃에는 `content` 외에도 `<style>` 블록과 같은 추가 태그를 위한 `head` 블록, `header` 블록, 푸터 위의 작은 글씨를 위한 `subcopy` 블록, `footer` 블록이 있습니다. 예를 들어, 이 푸터는 사용자의 이메일 환경설정으로 연결됩니다:

```html
{{define "footer"}}{{template "mail::footer" (render "preferences" .)}}{{end}}

{{define "preferences"}}Acme Inc. · <a href="{{url "/settings/email"}}">Email preferences</a>{{end}}
```

<!-- To change a part of every email, replace Laravel's view of that part. The `vendor:publish` command copies a component's view into `resources/views/vendor/mail` for you to edit: -->
모든 이메일의 특정 부분을 변경하려면 해당 부분의 Laravel 뷰를 교체하세요. `vendor:publish` 명령은 편집할 수 있도록 컴포넌트의 뷰를 `resources/views/vendor/mail`에 복사합니다:

```shell
go run . vendor:publish mail button
```

<!-- Run the command without a component's name to copy every component. Laravel then renders your copy wherever an email uses that component, including Laravel's own password reset and verification emails, and uses its own view for each component you didn't copy. For example, this `resources/views/vendor/mail/button.html` makes every button a rose-red pill: -->
모든 컴포넌트를 복사하려면 컴포넌트 이름 없이 명령을 실행하세요. 그러면 Laravel은 자체 비밀번호 재설정 및 인증 이메일을 포함하여 이메일에서 해당 컴포넌트를 사용하는 모든 곳에서 복사본을 렌더링하고, 복사하지 않은 각 컴포넌트에는 자체 뷰를 사용합니다. 예를 들어, 다음 `resources/views/vendor/mail/button.html`은 모든 버튼을 장미색 알약 모양으로 만듭니다:

```html
{{if isText}}
<p><a href="{{.URL}}">{{.Label}}</a></p>
{{else}}
<table class="action" align="center" cellpadding="0" cellspacing="0" role="presentation" style="margin: 8px auto 24px;">
<tr>
<td align="center" bgcolor="#e11d48" style="border-radius: 999px; background-color: #e11d48;">
<a href="{{.URL}}" target="_blank" rel="noopener" style="display: inline-block; padding: 14px 28px; border-radius: 999px; color: #ffffff; font-size: 15px; font-weight: 700; text-decoration: none;">{{.Label}} →</a>
</td>
</tr>
</table>
{{end}}
```

<!-- Keep the `isText` branch, so the text version still shows the button's label and URL. To change the frame of every email, copy and edit `layout.html` in the same directory. Set its styles inline, because some mail clients ignore `<style>` blocks. -->
텍스트 버전에서도 버튼의 레이블과 URL이 표시되도록 `isText` 분기를 유지하세요. 모든 이메일의 틀을 변경하려면 같은 디렉터리에 `layout.html`을 복사하고 편집하세요. 일부 메일 클라이언트는 `<style>` 블록을 무시하므로 스타일을 인라인으로 설정하세요.

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail.Render` returns the `*mail.Email` that a transport would receive, without sending it. A route that you register only in the local environment may return the email's HTML: -->
이메일을 디자인할 때는 받은편지함으로 보내지 않고 브라우저에서 확인하고 싶을 것입니다. `mail.Render`은 이메일을 전송하지 않고 전송 계층이 받게 될 `*mail.Email`을 반환합니다. 로컬 환경에서만 등록하는 라우트에서 이메일의 HTML을 반환할 수 있습니다:

```go
// handlers/mailpreview/mailpreview.go
package mailpreview

import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/mails"
	"app/models"
)

func OrderShipped(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r, "order")
	if err != nil {
		return web.Fail(err)
	}

	email, err := mail.Render(r, mails.OrderShipped{Order: order})
	if err != nil {
		return web.Fail(err)
	}

	return web.HTML(email.HTML)
}
```

<a name="sending-mail"></a>
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, name its recipients with `mail.To` and call `Send`. For example, this handler ships an order and emails the customer. The customer is a `models.User`, which can receive email as [Recipients](#recipients) describes: -->
메일러블을 전송하려면 `mail.To`으로 수신자를 지정하고 `Send`을 호출하세요. 예를 들어, 다음 핸들러는 주문을 배송하고 고객에게 이메일을 보냅니다. 고객은 `models.User`이며, [Recipients](#recipients)에 설명된 대로 이메일을 받을 수 있습니다:

```go
package orders

import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/mails"
	"app/models"
)

func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r, "order")
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, order.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Ship the order...

	if err := mail.To(customer).Send(r, mails.OrderShipped{Order: order}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Send` renders and checks the email first, so a view that fails to render, an invalid address, or a missing recipient returns an error before anything reaches the provider. Then `Send` waits for the provider to accept the email, and returns the provider's error when the provider refuses it. Laravel doesn't retry a failed send, so [queue](#queueing-mail) email that must arrive. -->
`Send`은 먼저 이메일을 렌더링하고 검사하므로, 뷰 렌더링 실패, 잘못된 주소 또는 수신자 누락이 있으면 프로바이더에게 아무것도 전달되기 전에 오류를 반환합니다. 그런 다음 `Send`은 프로바이더가 이메일을 수락할 때까지 기다리며, 프로바이더가 거부하면 프로바이더의 오류를 반환합니다. Laravel은 실패한 전송을 재시도하지 않으므로 반드시 도착해야 하는 이메일은 [queue](#queueing-mail)하세요.

<!-- A [queued job](queues.md), a [command](console.md), or a function deeper in your application sends email as the handler does. It passes the `ctx` it received in place of `r`. -->
[queued job](queues.md), [command](console.md) 또는 애플리케이션 내부의 더 깊은 곳에 있는 함수도 핸들러와 같은 방식으로 이메일을 보냅니다. 전달받은 `ctx`을 `r` 대신 전달합니다.

<!-- Some mailables name their own recipients in their message's `To`, `CC`, or `BCC`, such as an invoice email that always goes to the user it's about. To send one of those, call `mail.Send` without `To`: -->
일부 메일러블은 항상 해당 사용자에게 전송되는 청구서 이메일처럼 메시지의 `To`, `CC` 또는 `BCC`에 자체 수신자를 지정합니다. 이러한 메일러블을 전송하려면 `To` 없이 `mail.Send`을 호출하세요:

```go
type InvoiceReceipt struct {
	User   models.User
	Number int
}

func (m InvoiceReceipt) Build() mail.Message {
	return mail.Message{
		To:      []mail.Address{m.User.MailAddress()},
		Subject: fmt.Sprintf("Receipt for invoice #%d", m.Number),
		View:    "mails.invoice-receipt",
		Data:    m,
	}
}
```

```go
err := mail.Send(r, mails.InvoiceReceipt{User: user, Number: 42})
```

<!-- `mail.Queue` [queues](#queueing-mail) such a mailable in the same way. -->
이러한 mailable도 같은 방식으로 `mail.Queue` [queues](#queueing-mail).

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `To`, `CC`, and `BCC` take any value that has a `MailAddress` method, such as a `mail.Address`. New applications give the `User` model this method in `models/user.go`, so you may pass a user directly: -->
`To`, `CC`, `BCC`는 `mail.Address`처럼 `MailAddress` 메서드가 있는 모든 값을 받습니다. 새 애플리케이션에서는 `models/user.go`에서 `User` 모델에 이 메서드를 제공하므로 사용자를 직접 전달할 수 있습니다:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other model that receives email a `MailAddress` method of its own, such as a team that receives its invoices at a billing address. -->
청구용 주소로 청구서를 받는 팀처럼 이메일을 받는 다른 모델에도 자체 `MailAddress` 메서드를 추가하세요.

<!-- Each call adds recipients and returns a new mailer, so you may chain the calls, and keep the mailer to send several emails to the same people. For example, this mailer sends to the user, copies the sales team, and blind-copies an audit mailbox: -->
각 호출은 수신자를 추가하고 새 메일러를 반환하므로 호출을 연결하고, 메일러를 보관하여 같은 사람들에게 여러 이메일을 보낼 수 있습니다. 예를 들어 이 메일러는 사용자에게 이메일을 보내고, 영업팀을 참조에, 감사용 메일함을 숨은 참조에 추가합니다:

```go
mailer := mail.To(user).
	CC(mail.Address{Email: "sales@example.com"}).
	BCC(mail.Address{Email: "audit@example.com"})
```

<!-- A mailable may also name recipients in its message's `To`, `CC`, and `BCC` fields. Laravel sends the email to those recipients as well as the ones the mailer names. -->
mailable은 메시지의 `To`, `CC`, `BCC` 필드에서도 수신자를 지정할 수 있습니다. Laravel은 메일러가 지정한 수신자뿐 아니라 이러한 수신자에게도 이메일을 보냅니다.

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `Send` makes the handler wait for the provider, which usually takes a few hundred milliseconds, and Laravel doesn't retry a failed send. To answer the visitor first and let a [queue worker](queues.md#running-the-worker) send the email, call `Queue` in place of `Send`: -->
`Send`는 핸들러가 프로바이더를 기다리게 하며, 보통 수백 밀리초가 걸립니다. Laravel은 전송에 실패해도 재시도하지 않습니다. 방문자에게 먼저 응답하고 [queue worker](queues.md#running-the-worker)가 이메일을 보내도록 하려면 `Send` 대신 `Queue`를 호출하세요:

```go
if err := mail.To(customer).Queue(r, mails.OrderShipped{Order: order}); err != nil {
	return web.Fail(err)
}
```

<!-- `Queue` renders the email right away, so a view that fails to render or a missing recipient returns an error in the handler, as it does with `Send`. The job holds the rendered email, encrypted with your application key, and a worker sends it through the same mailer. The worker tries three times, ten seconds and then a minute apart. When the provider rejects the email for good, such as for an address that doesn't exist, the job fails without another try, and `go run . queue:failed` lists it. -->
`Queue`는 이메일을 즉시 렌더링하므로 뷰를 렌더링하지 못하거나 수신자가 누락되면 `Send`와 마찬가지로 핸들러에서 오류를 반환합니다. 작업은 렌더링된 이메일을 애플리케이션 키로 암호화하여 보관하고, 워커는 동일한 메일러를 통해 전송합니다. 워커는 처음에는 10초, 그다음에는 1분 간격으로 총 세 번 시도합니다. 존재하지 않는 주소 등의 이유로 프로바이더가 이메일을 영구적으로 거부하면 작업은 다시 시도하지 않고 실패하며, `go run . queue:failed`가 해당 작업을 나열합니다.

<!-- The job stores where each attachment's file is, not the file itself, so the file must still exist when the worker sends the email. `AttachData` is the exception, because the job keeps its bytes. `Queue` returns an error for an attachment from `AttachFS`, which the job can't store, so attach that file with `AttachDisk`, `AttachFile`, or `AttachData` instead. -->
작업은 각 첨부 파일의 파일 자체가 아니라 위치를 저장하므로 워커가 이메일을 보낼 때도 파일이 존재해야 합니다. `AttachData`는 작업이 바이트를 보관하므로 예외입니다. `AttachFS`로 추가한 첨부 파일은 작업이 저장할 수 없어 `Queue`가 오류를 반환하므로, 대신 `AttachDisk`, `AttachFile` 또는 `AttachData`로 해당 파일을 첨부하세요.

<!-- Queued email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name. To change them for one email, call `OnConnection` or `OnQueue` before `Queue`. You may also call `Delay`, which holds the email for a while before a worker may send it. For example, this email goes to the `mail` queue and waits ten minutes: -->
큐에 추가된 이메일은 `MAIL_QUEUE_CONNECTION` 및 `MAIL_QUEUE`에 지정된 연결과 큐로 전송됩니다. 이메일 하나에 대해 이를 변경하려면 `Queue` 전에 `OnConnection` 또는 `OnQueue`을 호출하세요. `Delay`을 호출하여 워커가 이메일을 보낼 수 있을 때까지 일정 시간 동안 보류할 수도 있습니다. 예를 들어, 이 이메일은 `mail` 큐로 이동하여 10분 동안 대기합니다:

```go
err := mail.To(customer).
	OnQueue("mail").
	Delay(10*time.Minute).
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- `Send` ignores all three methods and sends the email right away. -->
`Send`은 세 메서드를 모두 무시하고 이메일을 즉시 보냅니다.

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If your application doesn't run a queue worker, you may still answer the visitor first and send the email as [background work](context.md#background-work). In the `Ship` handler above, the handler then returns without waiting for the provider: -->
애플리케이션에서 큐 워커를 실행하지 않더라도 방문자에게 먼저 응답하고 이메일을 [background work](context.md#background-work) 작업으로 보낼 수 있습니다. 위의 `Ship` 핸들러에서는 프로바이더를 기다리지 않고 반환합니다:

```go
r.Background(func(ctx context.Context) error {
	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
})

return web.Back()
```

<!-- Laravel reports a failed send, and the server waits for background sends to finish when it shuts down. However, Laravel doesn't retry a failed background send, and a crash loses the email. A queued email has neither problem, so use `Queue` for email that must arrive. -->
Laravel은 전송 실패를 보고하며, 서버는 종료할 때 백그라운드 전송이 완료될 때까지 기다립니다. 하지만 Laravel은 실패한 백그라운드 전송을 재시도하지 않으며, 비정상 종료가 발생하면 이메일이 유실됩니다. 큐에 추가된 이메일에는 이 두 문제가 없으므로 반드시 도착해야 하는 이메일에는 `Queue`를 사용하세요.

<a name="sending-after-a-commit"></a>
<!-- ### Sending after a commit -->
### Sending after a commit

<!-- An email about data that you write in a [transaction](database.md#transactions) should only go out once the transaction commits, so a rollback doesn't tell the customer about an order that doesn't exist. `Queue` already waits when you pass it the transaction's `ctx`. The job joins the queue when the transaction commits, and a rollback drops the job. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback: -->
[transaction](database.md#transactions) 내에서 기록하는 데이터에 관한 이메일은 트랜잭션이 커밋된 후에만 전송해야 합니다. 그래야 롤백 시 존재하지 않는 주문에 대해 고객에게 알리는 일을 방지할 수 있습니다. `Queue`은 트랜잭션의 `ctx`를 전달하면 이미 대기하도록 되어 있습니다. 트랜잭션이 커밋되면 작업이 큐에 추가되고, 롤백되면 작업이 삭제됩니다. `Send`은 대기하지 않으므로, 커밋 후에 함수를 실행하고 롤백 시에는 실행을 건너뛰는 `db.AfterCommit`에서 호출하세요:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	if err := model.Create(ctx, &order); err != nil {
		return err
	}

	return db.AfterCommit(ctx, func(ctx context.Context) error {
		return mail.To(customer).Send(ctx, mails.OrderPlaced{Order: order})
	})
})
```

<!-- When the send fails, the order stays saved. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`. -->
전송에 실패해도 주문은 저장된 상태로 유지됩니다. `Transaction`은 보고 훅에 오류를 [reports](errors.md#reporting-and-carrying-on)하고 `nil`를 반환합니다.

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach files to an email, list them in the message's `Attachments`. For example, this mailable attaches an invoice PDF that your application rendered, along with your terms of service: -->
이메일에 파일을 첨부하려면 메시지의 `Attachments`에 파일을 나열하세요. 예를 들어, 이 mailable은 애플리케이션에서 렌더링한 청구서 PDF와 서비스 이용 약관을 첨부합니다:

```go
type InvoicePaid struct {
	Number int
	PDF    []byte
}

func (m InvoicePaid) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m.Number,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
			mail.AttachFile("resources/terms.pdf"),
		},
	}
}
```

<!-- A file may come from memory, from your application's own files, from a storage disk, or from the web. Each source has its own function: -->
파일은 메모리, 애플리케이션 자체 파일, 스토리지 디스크 또는 웹에서 가져올 수 있습니다. 각 소스에는 전용 함수가 있습니다:

<!--
| Function | Attaches | Reads the file |
| --- | --- | --- |
| `AttachData(data, name)` | Bytes you already have | Already in memory |
| `AttachFile(path)` | A file on disk. A relative path is relative to your application's base path. | When the email sends |
| `AttachDisk(disk, name)` | A file on one of your application's [storage disks](filesystem.md), by the disk's name | When the email sends |
| `AttachFS(fsys, name)` | A file in any `fs.FS`, such as files you embed | When the email sends |
| `AttachURL(url)` | A file at an HTTPS URL. Resend fetches it itself, and other transports download it. | When the email sends |
-->
| 함수 | 첨부 대상 | 파일을 읽는 시점 |
| --- | --- | --- |
| `AttachData(data, name)` | 이미 보유한 바이트 | 이미 메모리에 있음 |
| `AttachFile(path)` | 디스크에 있는 파일. 상대 경로는 애플리케이션의 기본 경로를 기준으로 합니다. | 이메일이 전송될 때 |
| `AttachDisk(disk, name)` | 디스크 이름으로 지정한 애플리케이션의 [storage disks](filesystem.md) 중 하나에 있는 파일 | 이메일을 보낼 때 |
| `AttachFS(fsys, name)` | 임베드한 파일 등 모든 `fs.FS` 내의 파일 | 이메일이 전송될 때 |
| `AttachURL(url)` | HTTPS URL에 있는 파일. Resend는 파일을 직접 가져오고, 다른 전송 방식은 파일을 다운로드합니다. | 이메일을 보낼 때 |

<!-- `As` sets the file name that the recipient sees, and `WithMime` sets the content type: -->
`As`는 수신자에게 표시되는 파일 이름을 설정하고, `WithMime`는 콘텐츠 유형을 설정합니다:

```go
mail.AttachDisk("s3", "contracts/8f3a.pdf").As("Contract.pdf")
```

<!-- By default, the name is the last part of the path or URL, and the content type is the one the name suggests, such as `application/pdf` for `Contract.pdf`. An email's attachments may hold up to 25 MiB together. -->
기본적으로 이름은 경로나 URL의 마지막 부분이며, 콘텐츠 유형은 `Contract.pdf`의 경우 `application/pdf`처럼 이름에서 유추되는 유형입니다. 이메일 하나의 첨부 파일은 합계 최대 25 MiB까지 포함할 수 있습니다.

<!-- Laravel deletes an [uploaded file](requests.md) once the response is sent. You may attach an upload with `AttachFile(upload.Path()).As(upload.Name)` when you call `Send` before the handler returns. To queue an email with an upload, store the file on a disk first, and attach it with `AttachDisk`. -->
Laravel은 응답이 전송되면 [uploaded file](requests.md)을 삭제합니다. 핸들러가 반환되기 전에 `Send`를 호출하는 경우 `AttachFile(upload.Path()).As(upload.Name)`로 업로드한 파일을 첨부할 수 있습니다. 업로드한 파일이 포함된 이메일을 큐에 넣으려면 먼저 파일을 디스크에 저장한 다음 `AttachDisk`로 첨부하세요.

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, put it in the message's `Inline` under a content ID: -->
이미지를 첨부 파일이 아닌 이메일 내부에 표시하려면 콘텐츠 ID를 키로 사용하여 메시지의 `Inline`에 넣으세요:

```go
mail.Message{
	Subject: "Welcome to Acme",
	View:    "mails.welcome",
	Inline:  map[string]mail.Attachment{"logo": mail.AttachFile("resources/images/logo.png")},
}
```

<!-- The view then shows the image with a `cid:` URL and the same content ID: -->
그러면 뷰에서 `cid:` URL과 동일한 콘텐츠 ID를 사용하여 이미지를 표시합니다:

```html
<img src="cid:logo" alt="Acme">
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- When your application [exports traces](tracing.md), Laravel traces each email in a `mail.render` span and a `mail.send` span, inside the span of the request, command, or job that sends it. The spans carry the mailable's type, the mailer, the transport, the email's ID, and how many recipients it has, but never addresses, subjects, or bodies. A `mail.send` span that fails holds the transport's error. Each successful send also writes a `debug` line, `Mail sent`, with the mailer, the email's ID, and the mailable's type. -->
애플리케이션이 [exports traces](tracing.md)하면 Laravel은 이메일을 보내는 요청, 명령 또는 작업의 스팬 내부에서 `mail.render` 스팬과 `mail.send` 스팬으로 각 이메일을 추적합니다. 이 스팬에는 mailable의 유형, 메일러, 전송 방식, 이메일 ID, 수신자 수가 포함되지만 주소, 제목, 본문은 절대 포함되지 않습니다. 실패한 `mail.send` 스팬에는 전송 방식의 오류가 담깁니다. 전송이 성공할 때마다 메일러, 이메일 ID, mailable의 유형이 포함된 `debug` 로그 줄인 `Mail sent`도 기록됩니다.

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- Sometimes you'll want to send through a provider that Laravel doesn't include, such as Postmark. To do so, write a transport, which is any type with a `Send(ctx, *mail.Email) error` method. For example, this transport posts each email to Postmark's API with Laravel's [HTTP client](http-client.md), so the HTTP client fake can answer it in your tests: -->
때로는 Postmark처럼 Laravel에 포함되지 않은 제공업체를 통해 이메일을 보내고 싶을 수 있습니다. 그러려면 `Send(ctx, *mail.Email) error` 메서드가 있는 타입으로 전송 방식을 작성하세요. 예를 들어 이 전송 방식은 Laravel의 [HTTP client](http-client.md)를 사용하여 각 이메일을 Postmark의 API에 POST 요청으로 보내므로 테스트에서 HTTP 클라이언트 페이크가 응답할 수 있습니다:

```go
// mails/postmark.go
package mails

import (
	"context"
	"strings"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/mail"
)

type Postmark struct {
	Token string
}

func (p Postmark) Send(ctx context.Context, email *mail.Email) error {
	var to []string
	for _, address := range email.To {
		to = append(to, address.String())
	}

	_, err := httpclient.Header("X-Postmark-Server-Token", p.Token).
		JSON(map[string]any{
			"From":     email.From.String(),
			"To":       strings.Join(to, ","),
			"Subject":  email.Subject,
			"HtmlBody": email.HTML,
			"TextBody": email.Text,
		}).
		EnsureSuccessful().
		Post(ctx, "https://api.postmarkapp.com/email")

	return err
}
```

<!-- The transport receives an email that Laravel has already rendered and checked. For a provider that takes a raw message, `email.MIME(ctx)` returns the email in MIME form and reads its attachments into the message. Return the provider's error from `Send`, so the code that sent the email receives it, and a queue worker retries a queued email. -->
전송 방식은 Laravel이 이미 렌더링하고 검사한 이메일을 받습니다. 원시 메시지를 받는 제공업체의 경우 `email.MIME(ctx)`는 이메일을 MIME 형식으로 반환하고 첨부 파일을 읽어 메시지에 포함합니다. 이메일을 보낸 코드가 제공업체의 오류를 전달받고 큐 워커가 큐에 있는 이메일의 전송을 재시도하도록 `Send`에서 해당 오류를 반환하세요.

<!-- Add the transport as a mailer in your options' `Mailers`, under the name that `MAIL_MAILER` selects. This example reads the API token from a `POSTMARK_TOKEN` variable: -->
옵션의 `Mailers`에 트랜스포트를 메일러로 추가하고, `MAIL_MAILER`에서 선택하는 이름을 사용하세요. 이 예제는 `POSTMARK_TOKEN` 변수에서 API 토큰을 읽습니다:

```go
// bootstrap/app.go
func Options() laravel.Options {
	env := config.ReadEnv(config.Root())

	return laravel.Options{
		Mailers: map[string]mail.Transport{
			"postmark": mails.Postmark{Token: env.String("POSTMARK_TOKEN", "")},
		},
		// ...
	}
}
```

```ini
MAIL_MAILER=postmark
```

<!-- A mailer in `Mailers` with the name of one of Laravel's own, such as `smtp`, replaces Laravel's mailer. A [package](packages.md) may add a mailer from its `Register` method by calling `app.Mailer("postmark", transport)`. If your options' `Mailers` has a mailer with the same name, Laravel uses yours. -->
`Mailers`에 있는 메일러의 이름이 `smtp` 같은 Laravel 자체 메일러의 이름과 같으면 Laravel의 메일러를 대체합니다. [package](packages.md)는 자신의 `Register` 메서드에서 `app.Mailer("postmark", transport)`를 호출하여 메일러를 추가할 수 있습니다. 옵션의 `Mailers`에 같은 이름의 메일러가 있으면 Laravel은 사용자가 지정한 메일러를 사용합니다.

<!-- A transport may also read options that a message sets in `Options`, as the `resend` transport reads its templates. Define an option as a type with a `TransportOption` method that returns the option's name: -->
`resend` 트랜스포트가 템플릿을 읽는 것처럼, 트랜스포트는 메시지가 `Options`에 설정한 옵션도 읽을 수 있습니다. 옵션의 이름을 반환하는 `TransportOption` 메서드가 있는 타입으로 옵션을 정의하세요:

```go
type MessageStream struct {
	ID string `json:"id"`
}

func (MessageStream) TransportOption() string { return "postmark.message_stream" }
```

<!-- An email that waits in a queue holds its options as JSON, so the option's type must encode to JSON. In the transport's `Send`, read the option with `mail.Option`, which also reports whether the email has one: -->
큐에서 대기하는 이메일은 옵션을 JSON으로 보관하므로, 옵션의 타입은 JSON으로 인코딩할 수 있어야 합니다. 트랜스포트의 `Send`에서 `mail.Option`로 옵션을 읽으세요. 이 함수는 이메일에 해당 옵션이 있는지도 알려 줍니다:

```go
stream, ok, err := mail.Option[MessageStream](email)
if err != nil {
	return err
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mailtest.New` installs a fake transport in your test's application, which then sends every email through the fake, and the fake records each one. The fake records the rendered email, so your assertions cover the views, and a view that fails to render fails the test: -->
이메일을 보내는 코드를 테스트할 때는 제공업체에 접속하지 않고도 어떤 이메일을 누구에게 보냈는지 알고 싶을 것입니다. `mailtest.New`는 테스트 애플리케이션에 가짜 트랜스포트를 설치합니다. 그러면 애플리케이션은 모든 이메일을 이 가짜 트랜스포트를 통해 보내고, 가짜 트랜스포트는 각 이메일을 기록합니다. 가짜 트랜스포트는 렌더링된 이메일을 기록하므로 어설션으로 뷰까지 검증할 수 있으며, 뷰 렌더링에 실패하면 테스트도 실패합니다:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/mailtest"

	"app/mails"
	"app/tests"
)

func TestShippingAnOrderEmailsTheCustomer(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	// Create the user and the order...

	client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

	emails.AssertSent(func(m mails.OrderShipped, email *mail.Email) bool {
		return m.Order.ID == 42 && email.HasTo("taylor@laravel.com") && strings.Contains(email.HTML, "Track your order")
	})
}
```

<!-- The fake's assertions take the mailable's type, and an optional function that receives the mailable and its rendered email. When you pass the function, Go infers the type from the function's first argument: -->
가짜 트랜스포트의 어설션은 메일러블의 타입과, 선택적으로 메일러블 및 렌더링된 이메일을 받는 함수를 인자로 받습니다. 함수를 전달하면 Go는 함수의 첫 번째 인자에서 타입을 추론합니다:

<!--
| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A mailable of type `T` was sent, and matches when you pass `match` |
| `AssertSentTimes[T](count)` | Exactly `count` mailables of type `T` were sent |
| `AssertNotSent[T]()` | No mailable of type `T` was sent or queued |
| `AssertQueued[T](match...)` | A mailable of type `T` was queued, and matches when you pass `match` |
| `AssertQueuedTimes[T](count)` | Exactly `count` mailables of type `T` were queued |
| `AssertNothingSent()` | No email was sent or queued |
| `Sent[T]()` | Each sent mailable of type `T` and its email, in order |
| `Queued[T]()` | Each queued mailable of type `T`, its email, and where it went, in order |
| `Emails()`, `QueuedEmails()` | Every email that was sent, or queued, in order |
-->
| 메서드 | 검증 또는 반환 내용 |
| --- | --- |
| `AssertSent[T](match...)` | `T` 타입의 mailable이 전송되었으며, `match`를 전달하면 해당 조건과 일치함 |
| `AssertSentTimes[T](count)` | `T` 타입의 메일러블이 정확히 `count`개 전송되었음 |
| `AssertNotSent[T]()` | `T` 타입의 메일러블이 전송되거나 큐에 추가되지 않았음 |
| `AssertQueued[T](match...)` | `T` 타입의 메일러블이 큐에 추가되었으며, `match`를 전달하면 해당 조건과 일치함 |
| `AssertQueuedTimes[T](count)` | `T` 타입의 mailable이 정확히 `count`개 큐에 추가되었는지 확인 |
| `AssertNothingSent()` | 이메일이 전송되지도 대기열에 추가되지도 않았음 |
| `Sent[T]()` | 전송된 `T` 타입의 각 mailable과 해당 이메일을 순서대로 반환 |
| `Queued[T]()` | 큐에 추가된 `T` 타입의 각 mailable, 해당 이메일 및 전송 대상을 순서대로 반환 |
| `Emails()`, `QueuedEmails()` | 전송되었거나 대기열에 추가된 모든 이메일을 순서대로 반환 |

<!-- The email has the fields a transport reads, such as `Subject`, `HTML`, `Text`, and `Attachments`. Its `HasTo`, `HasCC`, and `HasBCC` methods check recipients. When an assertion fails, the test shows each email that was sent. -->
이메일에는 `Subject`, `HTML`, `Text`, `Attachments` 등 전송 계층이 읽는 필드가 있습니다. `HasTo`, `HasCC`, `HasBCC` 메서드는 수신자를 확인합니다. 단언이 실패하면 테스트는 전송된 각 이메일을 표시합니다.

<!-- The fake records queued email in place of queueing it, so the test needs no worker. Email queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The match function of `AssertQueued` receives a `mail.QueuedEmail`, which is the rendered email with the `Mailer`, `Connection`, `Queue`, and `Delay` it was queued with. An empty `Connection` or `Queue` means the default: -->
페이크는 이메일을 실제로 큐에 넣는 대신 큐에 넣을 이메일을 기록하므로 테스트에 워커가 필요하지 않습니다. 트랜잭션 내에서 큐에 넣은 이메일은 커밋 시 기록되며, 롤백 시에는 큐에서와 마찬가지로 폐기됩니다. `AssertQueued`의 일치 확인 함수는 `mail.QueuedEmail`을 받습니다. 이는 렌더링된 이메일에 큐에 넣을 때 사용한 `Mailer`, `Connection`, `Queue`, `Delay`가 포함된 것입니다. `Connection` 또는 `Queue`이 비어 있으면 기본값을 의미합니다:

```go
emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
	return m.Order.ID == 42 && email.HasTo("taylor@laravel.com") && email.Queue == "mail"
})
```

<!-- To test a mailable on its own, render it with `mail.Render`, as in [Previewing mail](#previewing-mail), and check the email it returns. -->
메일러블을 단독으로 테스트하려면 [Previewing mail](#previewing-mail)처럼 `mail.Render`으로 렌더링하고 반환된 이메일을 확인하세요.
