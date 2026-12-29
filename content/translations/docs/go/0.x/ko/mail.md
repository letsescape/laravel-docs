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
    - [The message](#the-message)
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

<!-- Most applications email their users: order shipping confirmations, password reset links, and similar notifications. With the `mail` package, you represent each kind of email as a mailable, a type whose `Build` method returns the message to send with an email [view](views.md) as its body. You then deliver it through Resend, Amazon SES, or a [transport you write yourself](#writing-a-transport). -->
대부분의 애플리케이션은 사용자에게 주문 배송 확인, 비밀번호 재설정 링크 및 이와 유사한 알림을 이메일로 보냅니다. `mail` 패키지를 사용하면 각 종류의 이메일을 mailable로 표현합니다. mailable은 `Build` 메서드가 이메일 [view](views.md)을 본문으로 하는 전송할 메시지를 반환하는 타입입니다. 그런 다음 Resend, Amazon SES 또는 [transport you write yourself](#writing-a-transport)을 통해 이를 전송합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. To get started, set these variables in `.env`: -->
메일 설정에서 기본 메일러, 발신자, 사용할 메일러를 지정합니다. 먼저 `.env`에 다음 변수를 설정하세요.

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't name its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The queue's default connection, and that connection's default queue |
| `MAIL_TRIES`, `MAIL_BACKOFF` | How many times a worker tries each [queued email](#queueing-mail), and the seconds between tries, separated by commas | `3` and `10,60` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `MAIL_MAILER` | 기본 메일러 | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 발신자를 따로 지정하지 않은 모든 이메일의 발신자 | `hello@example.com`, 이름은 `APP_NAME`을 따름 |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail)이 전달되는 위치 | 큐의 기본 연결과 해당 연결의 기본 큐 |
| `MAIL_TRIES`, `MAIL_BACKOFF` | 워커가 각 [queued email](#queueing-mail)을 시도하는 횟수와 쉼표로 구분된 시도 간 간격(초) | `3` 및 `10,60` |
| `MAIL_LOGO_URL` | [email header](#mail-views)의 이미지 | 없음. 따라서 헤더에 `APP_NAME`이 표시됨 |

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- A mailer is a named way to send email, like Resend or Amazon SES. `MAIL_MAILER` chooses the mailer that every email goes through unless the code that sends it names another. Laravel includes these mailers: -->
메일러는 Resend나 Amazon SES처럼 이름이 지정된 이메일 전송 방식입니다. `MAIL_MAILER`는 이메일을 보내는 코드에서 다른 메일러를 지정하지 않는 한 모든 이메일 전송에 사용할 메일러를 선택합니다. Laravel에는 다음 메일러가 포함되어 있습니다:

<!--
| Mailer | Description |
| --- | --- |
| `resend` | Sends through [Resend's API](#resend). |
| `ses` | Sends through [Amazon SES](#amazon-ses). |
| `log` | Writes each email to the application log instead of sending. |
| `failover` | Tries mailers in order until one succeeds when [failing over](#failing-over). |
-->
| 메일러 | 설명 |
| --- | --- |
| `resend` | [Resend's API](#resend)을 통해 발송합니다. |
| `ses` | [Amazon SES](#amazon-ses)을 통해 전송합니다. |
| `log` | 각 이메일을 전송하는 대신 애플리케이션 로그에 기록합니다. |
| `failover` | [failing over](#failing-over)일 때 하나가 성공할 때까지 메일러를 순서대로 시도합니다. |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, subject, and plain-text body at the `info` level, and the HTML body at `debug`, so you can read what your application would have sent. -->
기본 메일러는 `log`이므로 새 애플리케이션은 프로바이더를 선택하기 전까지 메일을 발송하지 않습니다. 로컬 개발에는 이 설정을 사용하세요. 메일의 발신자, 수신자, 제목, 일반 텍스트 본문은 `info` 레벨로, HTML 본문은 `debug` 레벨로 기록하므로 실제로 보낼 내용을 확인할 수 있습니다.

<!-- Sometimes one kind of email should go through a different provider, such as receipts through SES while the rest of your email goes through Resend. To send one email through a mailer other than the default, start with `mail.Use` and the mailer's name instead of `mail.To`: -->
영수증은 SES로 보내고 나머지는 Resend로 보내는 것처럼 특정 종류의 메일만 다른 프로바이더를 사용할 수 있습니다. 한 통만 기본 메일러와 다른 메일러로 보내려면 `mail.Use`에 메일러 이름을 지정해 시작하세요. 기본 방식은 `mail.To`입니다.

```go
err := mail.Use("ses").To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key, so it's the shortest path from the `log` mailer to real email. Set `RESEND_API_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)는 API 키만 있으면 되므로 `log` 메일러에서 실제 발송으로 전환하는 가장 간단한 방법입니다. `RESEND_API_KEY`에 API 키를 설정하고 메일러를 선택하세요.

```ini
MAIL_MAILER=resend
RESEND_API_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. The `mail/resend` package holds both as options that only the `resend` transport reads. List them in a message's `Options`: -->
Resend는 메일 디자인을 호스팅 템플릿으로 저장하고 수신자가 주제별로 구독을 해지하도록 할 수 있습니다. `mail/resend` 패키지에는 두 기능이 `resend` 전송기만 읽는 옵션으로 정의되어 있습니다. 메시지의 `Options`에 나열하세요.

```go
import (
	"go.laravel.com/mail"
	"go.laravel.com/mail/resend"
)

welcome := mail.Message{
	Subject: "Welcome to Acme",
	Options: []mail.TransportOption{
		resend.Template{
			ID:        "welcome",
			Variables: map[string]any{"CTA_LINK": "https://acme.test/start"},
		},
	},
}

changelog := mail.Message{
	Subject: "What's new in October",
	View:    "mails.changelog",
	Data:    "October",
	Options: []mail.TransportOption{resend.Topic{ID: "product-updates"}},
}
```

<!-- A Resend template supplies the body, so the first message has no `View`, `HTML`, or `Text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend 템플릿이 본문을 제공하므로 첫 메시지에는 `View`, `HTML`, `Text`가 없습니다. 다른 전송기는 Resend 옵션을 무시합니다. 따라서 SES로 이 템플릿 메일을 보내면 전송할 본문이 없어 실패합니다.

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send through Amazon SES, select the `ses` mailer. If you verified your domain in a different region from `AWS_DEFAULT_REGION`, set `SES_REGION` to that region. You may also set `SES_CONFIGURATION_SET` to use a configuration set for every email: -->
Amazon SES를 통해 메일을 보내려면 `ses` 메일러를 선택합니다. `AWS_DEFAULT_REGION`과 다른 리전에서 도메인을 확인했다면 `SES_REGION`를 해당 리전으로 설정합니다. 모든 이메일에 설정 세트를 사용하도록 `SES_CONFIGURATION_SET`을 설정할 수도 있습니다:

```ini
MAIL_MAILER=ses
SES_REGION=eu-west-1
SES_CONFIGURATION_SET=transactional
```

<!-- The `ses` mailer reads `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it finds credentials as an [S3 disk](filesystem.md#aws-credentials) does, including the profile that `AWS_PROFILE` names, or a server's IAM role on an EC2 instance, an ECS task, or an EKS pod. SES sends only from addresses and domains that you've verified with it. -->
`ses` 메일러는 `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`을 읽습니다. 이 값들이 없으면 [S3 disk](filesystem.md#aws-credentials)와 같은 방식으로 자격 증명을 찾으며, 여기에는 `AWS_PROFILE`에서 지정한 프로필이나 EC2 인스턴스, ECS 태스크 또는 EKS 파드에 있는 서버의 IAM 역할이 포함됩니다. SES는 SES에서 확인을 마친 주소와 도메인에서만 메일을 보냅니다.

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The built-in `failover` mailer tries `resend`, then `ses`, and logs a warning when one fails before moving on to the next. To use it, select it as your default mailer: -->
프로바이더에 장애가 나면 장애 조치 메일러가 예비 메일러로 보냅니다. 기본 제공 `failover` 메일러는 `resend`, `ses` 순서로 시도하며, 실패하면 경고를 기록하고 다음 메일러로 넘어갑니다. 사용하려면 기본 메일러로 선택하세요.

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, list the mailers it tries, in order, in the [`configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
다른 메일러 조합이나 순서로 장애 조치를 수행하려면 시도할 메일러를 옵션의 [`configure` function](configuration.md#changing-laravels-configuration)에 순서대로 나열하세요. 이 옵션은 `bootstrap/app.go`에 있습니다.

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Mail.Failover = []string{"ses", "resend"}
}
```

<a name="defining-your-own-mailers"></a>
<!-- ### Defining your own mailers -->
### Defining your own mailers

<!-- When you need another mailer beyond the defaults, like a second Resend account for marketing email, register it in your options' `Register` function in `bootstrap/app.go`, under the name you'll send through. Reading credentials from `app.Env()` respects `.env.testing` and `laraveltest.Env` in tests: -->
마케팅 이메일용 두 번째 Resend 계정처럼 기본 메일러 외에 다른 메일러가 필요하면, `bootstrap/app.go`에 있는 옵션의 `Register` 함수에서 발송에 사용할 이름으로 등록하세요. `app.Env()`에서 자격 증명을 읽으면 테스트에서 `.env.testing`과 `laraveltest.Env`이 반영됩니다:

```go
// bootstrap/app.go
func Options() laravel.Options {
	return laravel.Options{
		Register: func(app *laravel.Registrar) error {
			app.Mailer("marketing", &resend.Transport{
				Key: app.Env().String("RESEND_MARKETING_KEY"),
			})

			return nil
		},
		// ...
	}
}
```

<!-- You may then send through the mailer by name: `mail.Use("marketing").To(user).Queue(r, mails.Changelog{})`. To add a mailer for a provider that Laravel doesn't include, [write a transport](#writing-a-transport) of your own. -->
그런 다음 이름으로 메일러를 지정하여 발송할 수 있습니다: `mail.Use("marketing").To(user).Queue(r, mails.Changelog{})`. Laravel에 포함되지 않은 제공업체용 메일러를 추가하려면 직접 [write a transport](#writing-a-transport).

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a type representing one kind of email, typically placed in your application's `mails` package. Its `Build` method returns the `mail.Message` to send. For example, suppose your application has an `Order` [model](models.md): -->
mailable은 한 종류의 메일을 나타내는 타입으로, 보통 애플리케이션의 `mails` 패키지에 둡니다. `Build` 메서드는 전송할 `mail.Message`를 반환합니다. 예를 들어 애플리케이션에 `Order` [model](models.md)이 있다고 가정합니다.

```go
// mails/order_shipped.go
package mails

import (
	"context"
	"fmt"

	"go.laravel.com/mail"

	"app/models"
)

type OrderShipped struct {
	Order models.Order
}

func (m OrderShipped) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Order #%d has shipped", m.Order.ID),
		View:    "mails.order-shipped",
		Data:    m,
	}
}
```

<!-- `View` names the email's view, so `mails.order-shipped` renders `resources/views/mails/order-shipped.html`. `Data` is what the view displays. Passing the mailable itself lets the view read each field by its name, like `{{.Order.ID}}`. -->
`View`은 이메일의 뷰 이름을 지정하므로, `mails.order-shipped`은 `resources/views/mails/order-shipped.html`을 렌더링합니다. `Data`는 뷰가 표시할 데이터입니다. mailable 자체를 전달하면 뷰에서 `{{.Order.ID}}`처럼 각 필드를 이름으로 읽을 수 있습니다.

<!-- Laravel renders that view as the email's HTML body, and automatically generates a matching [plain text version](#plain-text-versions) from it, so mail clients and spam filters receive both formats without you maintaining two templates. -->
Laravel은 해당 뷰를 이메일의 HTML 본문으로 렌더링하고, 여기서 일치하는 [plain text version](#plain-text-versions)을 자동으로 생성합니다. 따라서 템플릿 두 개를 관리하지 않아도 메일 클라이언트와 스팸 필터가 두 형식을 모두 받습니다.

<!-- The code that sends the email fills in the mailable's fields, and Laravel calls `Build` when that code calls `Send` or `Queue`. Use the `ctx` that `Build` receives to read your configuration or build a URL. URLs start with your `APP_URL`, as they do in the email's view. -->
이메일을 보내는 코드가 mailable의 필드를 채우고, 해당 코드가 `Send` 또는 `Queue`를 호출하면 Laravel이 `Build`를 호출합니다. 설정을 읽거나 URL을 생성하려면 `Build`가 받는 `ctx`를 사용합니다. 이메일 뷰에서와 마찬가지로 URL은 `APP_URL`로 시작합니다.

<!-- A mailable may also name its own recipients and attachments in its message, for example an invoice email that always goes to the user it's about. `To`, `CC`, `BCC`, and `ReplyTo` take [addresses](#recipients), and `Attachments` takes [attachments](#attachments): -->
mailable은 메시지에 자체 수신자와 첨부 파일을 지정할 수도 있습니다. 예를 들어 항상 해당 사용자에게 보내는 청구서 이메일이 있습니다. `To`, `CC`, `BCC`, `ReplyTo`는 [addresses](#recipients)를 받고, `Attachments`는 [attachments](#attachments)을 받습니다:

```go
type InvoicePaid struct {
	User   models.User
	Number int
	PDF    []byte
}

func (m InvoicePaid) Build(ctx context.Context) mail.Message {
	return mail.Message{
		To:      []mail.Address{m.User.MailAddress()},
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
		},
	}
}
```

<a name="the-message"></a>
<!-- ### The message -->
### The message

<!-- `mail.Message` holds everything about an email, and a mailable sets only the fields its email needs: -->
`mail.Message`에는 메일의 모든 속성이 들어갑니다. mailable에서는 해당 메일에 필요한 필드만 설정하세요.

<!--
| Field | Sets |
| --- | --- |
| `From` | The sender, instead of `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`. |
| `ReplyTo` | Addresses that replies go to. |
| `To`, `CC`, `BCC` | Recipients, added to the recipients the code that sends names. |
| `Subject` | The subject. |
| `View` | The name of the view that renders the HTML body, and a text body generated from the same view. |
| `Data` | What `View` and `TextView` display. |
| `TextView` | The name of a [`.txt` view](#plain-text-versions) that renders the text body, instead of the generated one. |
| `HTML` | An HTML body you built yourself (for example, with a Markdown renderer) for an email without a `View`. |
| `Text` | The plain text body, instead of the generated one. With `Text` and no `View`, the email has only a text body. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | [Inline images](#inline-images), by content ID. |
| `Headers` | Custom headers, like `List-Unsubscribe`. |
| `Tags` | Names and values that the provider stores with the email, for filtering and webhooks. |
| `Options` | Options for one provider, like a [Resend template](#transport-options). |
-->
| 필드 | 설정 내용 |
| --- | --- |
| `From` | `MAIL_FROM_ADDRESS` 및 `MAIL_FROM_NAME` 대신 사용할 발신자. |
| `ReplyTo` | 답장을 받을 주소. |
| `To`, `CC`, `BCC` | 수신자. 발송 코드에서 지정한 수신자에 추가됩니다. |
| `Subject` | 제목. |
| `View` | HTML 본문을 렌더링하는 뷰의 이름과 동일한 뷰에서 생성된 텍스트 본문. |
| `Data` | `View` 및 `TextView`에 표시되는 내용. |
| `TextView` | 자동 생성된 텍스트 본문 대신 텍스트 본문을 렌더링하는 [`.txt` view](#plain-text-versions)의 이름입니다. |
| `HTML` | `View`이 없는 이메일을 위해 직접 만든 HTML 본문(예: Markdown 렌더러 사용). |
| `Text` | 자동 생성된 본문 대신 사용할 일반 텍스트 본문. `Text`이 있고 `View`이 없으면 이메일에는 텍스트 본문만 포함됩니다. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | 콘텐츠 ID로 지정하는 [Inline images](#inline-images). |
| `Headers` | `List-Unsubscribe` 같은 사용자 지정 헤더. |
| `Tags` | 필터링 및 웹훅을 위해 제공업체가 이메일과 함께 저장하는 이름과 값. |
| `Options` | [Resend template](#transport-options)와 같은 특정 제공업체용 옵션. |

<!-- Because `mail.Message` is a mailable too, you may send quick one-off emails without defining a type, for example a note to your operations team when a nightly import finishes: -->
`mail.Message`도 mailable이므로 타입을 정의하지 않고 간단한 일회성 이메일을 보낼 수 있습니다. 예를 들어 야간 가져오기 작업이 완료되면 운영팀에 알림을 보낼 수 있습니다:

```go
err := mail.To(mail.Addr("ops@example.com")).Send(ctx, mail.Message{
	Subject: "Import finished",
	Text:    "The nightly import finished.",
})
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- Mail views are `html/template` files in `resources/views`, like your application's other [views](views.md). Rendering `mail::layout` wraps your email in Laravel's responsive layout, complete with a header that shows your logo or `APP_NAME` linked to `APP_URL`, and a footer. Place your email's body in the layout's `content` block: -->
메일 뷰는 애플리케이션의 다른 [views](views.md)처럼 `resources/views`에 두는 `html/template` 파일입니다. `mail::layout`를 렌더링하면 메일이 Laravel의 반응형 레이아웃으로 표시됩니다. 헤더에는 `APP_URL`로 연결되는 로고나 `APP_NAME`가 표시되고 푸터도 포함됩니다. 메일 본문은 레이아웃의 `content` 블록에 넣으세요.

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mail::layout" .}}

{{define "content"}}
<h1>Your order shipped</h1>
<p>
    Thanks for shopping with us! We've packed up order #{{.Order.ID}} and handed it
    to the carrier.
</p>
<p>
    Use the tracking link below for the latest updates. It may take a few hours for
    the first scan to appear.
</p>

{{template "mail::panel" (render "delivery" .)}}

{{template "mail::button" (dict
    "Label" "Track your order"
    "URL" (route "orders.show" "order" .Order.ID)
)}}
{{end}}

{{define "delivery"}}<strong>Estimated delivery</strong><br>{{.Order.ETA}}{{end}}
```

<!-- Email often goes out from a job or a command, so mail views render without a request, even when a handler sends the email. You may still use `route`, `url`, and `config`, and their URLs start with `APP_URL`. Functions that read the request, such as `old`, `csrfField`, and `session`, fail the render. -->
메일은 잡이나 명령어에서 보내는 경우가 많습니다. 그래서 핸들러에서 발송할 때도 메일 뷰는 요청 없이 렌더링됩니다. `route`, `url`, `config`는 계속 사용할 수 있고 URL은 `APP_URL`로 시작합니다. `old`, `csrfField`, `session`처럼 요청을 읽는 함수를 사용하면 렌더링에 실패합니다.

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
헤더에 로고를 표시하려면 `MAIL_LOGO_URL`에 공개 URL을 지정하세요. Gmail과 Outlook은 SVG 이미지를 표시하지 않으므로 높이 64픽셀, 너비 최대 400픽셀인 PNG를 사용하세요.

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- ![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp) -->
![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp)

<!-- Laravel's built-in mail components give your emails a clean, modern design that works well for most applications, and save you from wrestling with email HTML and inline styles. Each component takes one value, so pass a button its settings with `dict`, and pass a component that wraps content a block of your own with `render`, as shown above: -->
Laravel의 기본 메일 컴포넌트를 사용하면 메일의 HTML과 인라인 스타일을 직접 다루지 않아도 대부분의 애플리케이션에 맞는 디자인을 적용할 수 있습니다. 컴포넌트는 값 하나를 받습니다. 위 예처럼 버튼의 설정은 `dict`로, 내용을 감싸는 컴포넌트에 넣을 블록은 `render`로 전달하세요.

<!--
| Component | Shows |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | A link styled as a button: black, or white with a border when you add `"Secondary" true`. Add `"Align" "center"` or `"Align" "right"` to move it. |
| `{{template "mail::panel" (render "eta" .)}}` | A box that sets content apart. |
| `{{template "mail::table" (render "items" .)}}` | A wrapper for an HTML `<table>`. |
| `{{template "mail::subcopy" (render "link" .)}}` | Fine print below the body. Put it in the `subcopy` block. |
| `{{template "mail::header"}}` | The header row that `mail::layout` shows. |
| `{{template "mail::footer" "Acme Inc."}}` | The footer that `mail::layout` shows. |
-->
| 컴포넌트 | 표시 내용 |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | 버튼 스타일의 링크: 검은색이며, `"Secondary" true`을 추가하면 테두리가 있는 흰색으로 표시됩니다. 위치를 옮기려면 `"Align" "center"` 또는 `"Align" "right"`을 추가하세요. |
| `{{template "mail::panel" (render "eta" .)}}` | 콘텐츠를 구분해 주는 상자. |
| `{{template "mail::table" (render "items" .)}}` | HTML `<table>`의 래퍼. |
| `{{template "mail::subcopy" (render "link" .)}}` | 본문 아래의 작은 글씨로 된 안내 문구. `subcopy` 블록에 넣으세요. |
| `{{template "mail::header"}}` | `mail::layout`이 표시하는 헤더 행. |
| `{{template "mail::footer" "Acme Inc."}}` | `mail::layout`이 표시하는 푸터. |

<!-- `render` runs one of the view's own `{{define}}` blocks with the value you pass it, and returns the block's HTML. For example, the block that a table wraps may loop over the order's items: -->
`render`는 전달받은 값으로 뷰에 정의한 `{{define}}` 블록 하나를 실행하고 그 HTML을 반환합니다. 예를 들어 표가 감싸는 블록 안에서 주문 항목을 반복할 수 있습니다.

```html
{{template "mail::table" (render "items" .)}}

{{define "items"}}
<table>
<tr><th>Item</th><th>Qty</th><th>Amount</th></tr>
{{range .Order.Items}}<tr><td>{{.Name}}</td><td>{{.Qty}}</td><td>{{.Amount}}</td></tr>{{end}}
</table>
{{end}}
```

<!-- `mail::layout` has these blocks: -->
`mail::layout`에는 다음 블록이 있습니다:

<!--
| Block | Holds | Default |
| --- | --- | --- |
| `content` | The email's body | Empty |
| `subcopy` | Fine print, like the button's URL | Empty |
| `header` | The header row | `{{template "mail::header"}}` |
| `footer` | The footer | `© {{config.App.Name}}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |
-->
| 블록 | 포함 내용 | 기본값 |
| --- | --- | --- |
| `content` | 이메일 본문 | 비어 있음 |
| `subcopy` | 버튼의 URL 같은 세부 안내 | 비어 있음 |
| `header` | 헤더 행 | `{{template "mail::header"}}` |
| `footer` | 푸터 | `© {{config.App.Name}}. All rights reserved.` |
| `head` | `<head>` 내 추가 태그 | 비어 있음 |

<!-- The layout reads your application's name, URL, and logo with `config` (for example, `{{config.App.Name}}`), and your own mail views may do the same. -->
레이아웃은 `config`(예: `{{config.App.Name}}`)을 사용하여 애플리케이션의 이름, URL, 로고를 읽으며, 직접 만든 메일 뷰에서도 같은 방식으로 읽을 수 있습니다.

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. Laravel generates a text body for every email by rendering the view a second time with simplified component markup, and converting that HTML into plain text. The order email above becomes: -->
일부 사용자는 일반 텍스트로 메일을 읽습니다. 스팸 필터도 텍스트 본문이 있는 메일을 더 신뢰합니다. Laravel은 간소화된 컴포넌트 마크업으로 뷰를 다시 렌더링한 뒤 그 HTML을 일반 텍스트로 변환해 메일마다 텍스트 본문을 만듭니다. 앞의 주문 메일은 다음과 같습니다.

```text
Acme: https://acme.test

Your order shipped
==================

Thanks for shopping with us! We've packed up order #42 and handed it to the carrier.

Use the tracking link below for the latest updates. It may take a few hours for the first scan to appear.

    Estimated delivery
    November 27–30

Track your order: https://acme.test/orders/42

© Acme. All rights reserved.
```

<!-- During the second render, `isText` is true, so your own views may leave out markup that has no place in text, like `{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}`. -->
두 번째 렌더링에서는 `isText`가 true이므로, 직접 만든 뷰에서 `{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}`처럼 텍스트에 적합하지 않은 마크업을 생략할 수 있습니다.

<!-- If you'd rather write the text body yourself, add a `.txt` view with the same name (for example, `resources/views/mails/order-shipped.txt`) and set the message's `TextView` to `mails.order-shipped`. `text/template` renders the file and escapes nothing, so `&` and `<` show as they are: -->
텍스트 본문을 직접 작성하고 싶다면 이름이 같은 `.txt` 뷰(예: `resources/views/mails/order-shipped.txt`)를 추가하고 메시지의 `TextView`를 `mails.order-shipped`로 설정하세요. `text/template`는 파일을 렌더링할 때 아무것도 이스케이프하지 않으므로 `&`와 `<`가 그대로 표시됩니다:

```text
Your order #{{.Order.ID}} shipped, and arrives {{.Order.ETA}}.

Track it at {{route "orders.show" "order" .Order.ID}}
```

<!-- For a text body that needs no view at all, set the message's `Text`. -->
뷰 없이 텍스트 본문만 보내려면 메시지의 `Text`를 설정하세요.

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Render `mail::layout` and define the blocks you want to change: -->
모든 메일에서 헤더, 푸터, 추가 CSS를 공유하려면 기본 뷰를 직접 작성하세요. `mail::layout`를 렌더링하고 바꿀 블록을 정의합니다.

```html
<!-- resources/views/mails/base.html -->

{{template "mail::layout" .}}

{{define "footer"}}{{template "mail::footer" (render "preferences" .)}}{{end}}

{{define "preferences"}}Acme Inc. · <a href="{{url "/settings/email"}}">Email preferences</a>{{end}}

{{define "head"}}<style>.content h1 { font-size: 20px; }</style>{{end}}
```

<!-- Then render your base view instead of `mail::layout`: -->
그런 다음 `mail::layout` 대신 직접 만든 기본 뷰를 렌더링하세요.

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mails.base" .}}

{{define "content"}}
<h1>Your order shipped</h1>

{{template "mail::button" (dict
    "Label" "Track your order"
    "URL" (route "orders.show" "order" .Order.ID)
)}}
{{end}}
```

<!-- To change a block for a single email, define it in that email's view instead. The generated text body uses your blocks too. CSS in the `head` block may restyle headings, paragraphs, links, lists, and tables. It can't change the components' colors, because some mail clients ignore `<style>` blocks, so the components set their styles inline. To change those, [copy the components](#customizing-the-components). -->
특정 메일에서만 블록을 변경하려면 그 메일의 뷰에 정의하세요. 자동 생성된 텍스트 본문에도 같은 블록이 적용됩니다. `head` 블록의 CSS는 제목, 단락, 링크, 목록, 표의 스타일을 바꿀 수 있습니다. 일부 메일 클라이언트가 `<style>` 블록을 무시하므로 컴포넌트 색상은 인라인으로 지정됩니다. 색상까지 바꾸려면 [copy the components](#customizing-the-components) 절차를 따르세요.

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the layout itself, copy Laravel's view into `resources/views/vendor/mail/` and edit your copy. The `vendor:publish` command copies one component, like the button: -->
컴포넌트나 레이아웃 자체를 변경하려면 Laravel의 뷰를 `resources/views/vendor/mail/`에 복사한 다음 복사본을 수정하세요. `vendor:publish` 명령은 버튼과 같은 컴포넌트 하나를 복사합니다:

```shell
laravel vendor:publish mail button
```

<!-- Run the command without a component's name to copy every component and the layout. Laravel then renders your copy wherever an email uses that component, including Laravel's own password reset and verification emails, and keeps using its own view for each one you didn't copy: -->
컴포넌트 이름 없이 명령어를 실행하면 모든 컴포넌트와 레이아웃을 복사합니다. 이후 Laravel은 해당 컴포넌트를 사용하는 모든 메일에서 복사본을 렌더링합니다. Laravel 자체의 비밀번호 재설정 메일과 인증 메일에도 적용됩니다. 복사하지 않은 컴포넌트는 기존 Laravel 뷰를 사용합니다.

<!--
| Laravel's view | Your copy |
| --- | --- |
| `mail::button` | `resources/views/vendor/mail/button.html` |
| `mail::layout` | `resources/views/vendor/mail/layout.html` |
-->
| Laravel의 뷰 | 복사본 |
| --- | --- |
| `mail::button` | `resources/views/vendor/mail/button.html` |
| `mail::layout` | `resources/views/vendor/mail/layout.html` |

<!-- Each component's view has an `{{if isText}}` branch, which writes the component's markup for the text render (for example, the button's label and URL). Keep that branch when you change the component's HTML. -->
각 컴포넌트의 뷰에는 텍스트 렌더링을 위한 컴포넌트 마크업(예: 버튼의 레이블과 URL)을 작성하는 `{{if isText}}` 분기가 있습니다. 컴포넌트의 HTML을 변경할 때 이 분기를 유지하세요.

<a name="outlook"></a>
<!--
&gt; [!NOTE]
&gt; Because `html/template` strips HTML comments, use `{{mso ...}}` to emit Outlook conditional comments (`&lt;!--[if mso]&gt;...&lt;![endif]--&gt;`). `mso` writes unescaped markup, so pass only literal strings written in the view, never user data.
-->
> [!NOTE]
> `html/template`은 HTML 주석을 제거하므로, Outlook 조건부 주석(`<!--[if mso]>...<![endif]-->`)을 출력하려면 `{{mso ...}}`를 사용하세요. `mso`는 이스케이프되지 않은 마크업을 작성하므로, 뷰에 작성된 리터럴 문자열만 전달하고 사용자 데이터는 절대 전달하지 마세요.

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While designing an email, you can preview it in your browser without sending it. `mail.Render` returns the `*mail.Email` that a transport would receive, so a route that you register only in the local environment may return the email's HTML: -->
메일을 디자인할 때는 발송하지 않고 브라우저에서 미리 볼 수 있습니다. `mail.Render`는 전송기가 받을 `*mail.Email`를 반환합니다. 따라서 로컬 환경에서만 등록한 라우트가 메일의 HTML을 반환하도록 만들 수 있습니다.

```go
// handlers/mailpreview/mailpreview.go
package mailpreview

import (
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
	"app/models"
)

func OrderShipped(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r)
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

<!-- To send a mailable, name its recipients with `mail.To` and call `Queue` or `Send`. Most handlers should queue email, so the response doesn't wait on the mail provider and a queue worker can retry a failed send. For example, this handler ships an order and emails the customer: -->
mailable을 보내려면 `mail.To`로 수신자를 지정하고 `Queue` 또는 `Send`를 호출하세요. 대부분의 핸들러에서는 메일을 큐에 넣으세요. 응답이 메일 프로바이더를 기다리지 않고 워커가 실패한 발송을 재시도할 수 있습니다. 다음 핸들러는 주문을 발송하고 고객에게 메일을 보냅니다.

```go
package orders

import (
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
	"app/models"
)

func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r)
	if err != nil {
		return web.Fail(err)
	}

	customer, err := model.Find[models.User](r, order.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Ship the order...

	if err := mail.To(customer).Queue(r, mails.OrderShipped{Order: order}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("orders.show", &order)
}
```

<!-- A [queued job](queues.md), a [command](console.md), or a function deeper in your application sends email as this handler does, but passes the `ctx` it received instead of `r`. -->
[queued job](queues.md), [command](console.md), 또는 애플리케이션 내부에서 호출하는 함수도 이 핸들러와 같은 방식으로 발송하지만 `r` 대신 전달받은 `ctx`를 사용합니다.

<!-- Both methods render and check the email before they return, so a view that fails to render, an invalid address, or a missing recipient returns an error at the call site before anything reaches your mail provider: -->
두 메서드는 반환 전에 메일을 렌더링하고 검사합니다. 따라서 뷰 렌더링 실패, 잘못된 주소, 수신자 누락은 프로바이더에게 전달하기 전에 호출 위치에서 오류로 반환됩니다.

<!--
- **`Queue`** pushes the rendered email onto your [queue](#queueing-mail), and returns right away while a queue worker delivers it, with retries that survive crashes and deploys.
- **`Send`** delivers the email straight away and waits for the provider's answer, returning the provider's error when it refuses the email. Laravel doesn't retry a failed send, so use `Send` in a command, or in a job that retries on its own:
-->
- **`Queue`** 메서드는 렌더링한 메일을 [queue](#queueing-mail)에 넣고 즉시 반환합니다. 큐 워커가 배달하며, 충돌이나 배포가 발생해도 재시도할 수 있습니다.
- **`Send`** 메서드는 메일을 즉시 보내고 프로바이더의 응답을 기다립니다. 프로바이더가 메일을 거부하면 프로바이더 오류를 반환합니다. Laravel은 발송 실패를 재시도하지 않으므로 `Send`는 명령어나 자체적으로 재시도하는 잡에서 사용하세요.

```go
err := mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
```

<!-- If a mailable already names its recipients in its message, as [`InvoicePaid`](#writing-mailables) does, you may skip `mail.To` and pass the mailable straight to `mail.Queue` or `mail.Send`: -->
[`InvoicePaid`](#writing-mailables)처럼 mailable 메시지에서 수신자를 이미 지정했다면 `mail.To`를 생략하고 mailable을 `mail.Queue`나 `mail.Send`에 직접 전달할 수 있습니다.

```go
err := mail.Queue(r, mails.InvoicePaid{User: user, Number: 42, PDF: pdf})
```

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `To`, `CC`, and `BCC` take any number of values that have a `MailAddress` method, including `mail.Address`. Give your `User` model this method in `models/user.go` so you may pass a user directly: -->
`To`, `CC`, `BCC`는 `mail.Address`를 포함하여 `MailAddress` 메서드가 있는 값을 개수 제한 없이 받습니다. 사용자를 직접 전달할 수 있도록 `models/user.go`에서 `User` 모델에 이 메서드를 추가하세요:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other model that receives email a `MailAddress` method of its own, for example a team that receives its invoices at a billing address. For literal email addresses, use `mail.Addr(email, name...)`, which builds a `mail.Address`. Each call adds recipients and returns a new mailer, so you may chain the calls, and keep a mailer to send several emails to the same people: -->
청구용 주소로 청구서를 받는 팀처럼 이메일을 수신하는 다른 모델에도 자체 `MailAddress` 메서드를 추가하세요. 리터럴 이메일 주소에는 `mail.Address`를 생성하는 `mail.Addr(email, name...)`를 사용하세요. 각 호출은 수신자를 추가하고 새 메일러를 반환하므로, 호출을 연결하고 메일러를 보관하여 같은 사람들에게 여러 이메일을 보낼 수 있습니다:

```go
mail.To(user)
mail.To(mail.Addr("taylor@laravel.com", "Taylor Otwell"))
mail.To(
	mail.Addr("taylor@laravel.com"),
	mail.Addr("james@laravel.com"),
)
mail.To(user).
	CC(mail.Addr("sales@example.com")).
	BCC(mail.Addr("audit@example.com"))
```

<!-- The signed-in user is a `*models.User`, which has the same method, so a handler may send straight to them. For example, suppose your application defines a `Welcome` mailable: -->
로그인한 사용자는 같은 메서드가 있는 `*models.User`이므로 핸들러에서 직접 보낼 수 있습니다. 예를 들어 애플리케이션에 `Welcome` mailable이 있다고 가정합니다.

```go
func ResendWelcome(r *web.Request) *web.Response {
	if err := mail.To(models.CurrentUser(r)).Queue(r, mails.Welcome{}); err != nil {
		return web.Fail(err)
	}

	return web.Text("We've sent the welcome email again.")
}
```

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `Queue` sends the email from a [queue worker](queues.md#running-the-worker), which retries it when the provider fails. Queued email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name. Before you call `Queue`, you may delay the email and choose where its job goes. In the `Ship` handler above: -->
`Queue`를 호출하면 [queue worker](queues.md#running-the-worker)가 메일을 보내고 프로바이더 오류가 발생할 때 재시도합니다. 메일은 `MAIL_QUEUE_CONNECTION`와 `MAIL_QUEUE`에서 지정한 연결과 큐에 들어갑니다. `Queue`를 호출하기 전에 발송을 지연시키거나 잡을 처리할 위치를 선택할 수 있습니다. 앞의 `Ship` 핸들러에서는 다음과 같이 작성합니다.

```go
err := mail.To(customer).
	Delay(10*time.Minute).
	OnConnection("redis").
	OnQueue("mail").
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- A worker tries to send each queued email three times. It waits 10 seconds before the second try and a minute before the third. If your mail provider is down for longer than that, the email becomes a [failed job](queues.md#failed-jobs), and the customer doesn't receive it. To keep trying for longer, set `MAIL_TRIES` and `MAIL_BACKOFF` in `.env`. These variables cover all queued email, including the password reset and verification emails that Laravel sends: -->
워커는 큐에 추가된 각 이메일을 세 번 전송 시도합니다. 두 번째 시도 전에는 10초, 세 번째 시도 전에는 1분을 기다립니다. 메일 프로바이더의 장애가 그보다 오래 지속되면 해당 이메일은 [failed job](queues.md#failed-jobs)이 되어 고객에게 전달되지 않습니다. 더 오래 재시도하려면 `.env`에서 `MAIL_TRIES`와 `MAIL_BACKOFF`를 설정합니다. 이 변수는 Laravel이 보내는 비밀번호 재설정 및 인증 이메일을 포함하여 큐에 추가된 모든 이메일에 적용됩니다:

```ini
MAIL_TRIES=8
MAIL_BACKOFF=10,60,600
```

<!-- With these values, the worker waits 10 seconds, then a minute, then 10 minutes before each remaining try. To choose different values for one email, call `Tries` and `Backoff` before you queue it: -->
이 값을 사용하면 워커는 10초, 그다음 1분을 기다린 후 나머지 각 시도 전에는 10분을 기다립니다. 특정 이메일에 다른 값을 지정하려면 해당 이메일을 큐에 추가하기 전에 `Tries`와 `Backoff`를 호출합니다:

```go
err := mail.To(customer).
	Tries(5).
	Backoff(30*time.Second, 5*time.Minute).
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `Send`: -->
메일 내용은 큐에 넣을 때 확정되므로 지연 발송 메일은 그 시점의 주문 상태를 보여줍니다. 발송 시점의 데이터를 보여줘야 한다면 직접 만든 [job](queues.md)에서 데이터를 불러와 `Send`를 호출하세요.

```go
// jobs/send_delivery_update.go
package jobs

import (
	"context"

	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/mails"
	"app/models"
)

type SendDeliveryUpdate struct {
	OrderID int64
}

func (j SendDeliveryUpdate) Handle(ctx context.Context) error {
	order, err := model.Find[models.Order](ctx, j.OrderID)
	if err != nil {
		return err
	}

	customer, err := model.Find[models.User](ctx, order.UserID)
	if err != nil {
		return err
	}

	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If you want to send an email without waiting for your mail provider and without running a queue worker, send it as [background work](context.md#background-work). In the `Ship` handler above, the handler then returns without waiting for the provider: -->
큐 워커를 실행하지 않고 메일 프로바이더의 응답도 기다리지 않으려면 메일을 [background work](context.md#background-work)으로 보낼 수 있습니다. 앞의 `Ship` 핸들러에서는 다음과 같이 작성하면 프로바이더의 응답을 기다리지 않고 반환합니다.

```go
r.Background(func(ctx context.Context) error {
	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
})

return web.RedirectRoute("orders.show", &order)
```

<!-- Inside a [transaction](database.md#transactions), the background send starts once the transaction commits, and a rollback discards it. Laravel reports a failed send, and the server waits for background sends to finish when it shuts down. However, background work isn't stored anywhere, so a failed send isn't retried and a crash loses the email. Use [`Queue`](#queueing-mail) for email that must arrive. -->
[transaction](database.md#transactions) 안에서는 커밋 후에 백그라운드 발송이 시작되며, 롤백하면 발송이 취소됩니다. Laravel은 발송 실패를 보고하고, 서버는 종료 시 진행 중인 백그라운드 발송이 끝날 때까지 기다립니다. 백그라운드 작업은 저장되지 않으므로 발송이 실패해도 재시도하지 않으며 서버가 비정상 종료되면 메일이 유실됩니다. 반드시 도착해야 하는 메일에는 [`Queue`](#queueing-mail)를 사용하세요.

<!--
> [!NOTE]
> `Queue` automatically waits for an active [database transaction](database.md#transactions) to commit before dispatching, whereas `Send` delivers immediately. If you call `Send` inside a transaction, wrap it in [`db.AfterCommit`](database.md#after-commit-work).
-->
> [!NOTE]
> `Queue`는 발송 전에 활성 [database transaction](database.md#transactions)가 커밋될 때까지 자동으로 기다리는 반면, `Send`는 즉시 전달합니다. 트랜잭션 안에서 `Send`를 호출하는 경우 [`db.AfterCommit`](database.md#after-commit-work)로 감싸세요.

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

func (m InvoicePaid) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
			mail.AttachFile("resources/terms.pdf"),
		},
	}
}
```

<!-- A file may come from memory, from your application's own files, from a storage disk, or from the web. Laravel has a function for each source: -->
파일은 메모리, 애플리케이션 자체 파일, 스토리지 디스크 또는 웹에서 가져올 수 있습니다. Laravel은 각 소스에 맞는 함수를 제공합니다:

<!--
| Function | Attaches |
| --- | --- |
| `AttachData(data, name)` | Bytes you already have in memory, like a PDF your application generated. |
| `AttachUpload(upload, name)` | A file that the visitor [uploaded](requests.md#files) with the current request. |
| `AttachFile(path)` | A file shipped with your application. A relative path is relative to your application's base path. |
| `AttachDisk(disk, name)` | A file on one of your application's [storage disks](filesystem.md) (like S3) by the disk's name. |
| `AttachFS(fsys, name)` | A file in any `fs.FS`, including embedded files. |
| `AttachURL(url)` | A file at an HTTPS URL. Resend fetches it itself, and other transports download it. |
-->
| 함수 | 첨부 대상 |
| --- | --- |
| `AttachData(data, name)` | 애플리케이션에서 생성한 PDF처럼 이미 메모리에 있는 바이트 데이터. |
| `AttachUpload(upload, name)` | 방문자가 현재 요청과 함께 [uploaded](requests.md#files)한 파일. |
| `AttachFile(path)` | 애플리케이션과 함께 배포되는 파일. 상대 경로는 애플리케이션의 기본 경로를 기준으로 합니다. |
| `AttachDisk(disk, name)` | 디스크 이름으로 지정한 애플리케이션의 [storage disks](filesystem.md)(예: S3) 중 하나에 있는 파일. |
| `AttachFS(fsys, name)` | 임베디드 파일을 포함한 모든 `fs.FS` 내의 파일. |
| `AttachURL(url)` | HTTPS URL에 있는 파일. Resend는 직접 파일을 가져오고, 다른 전송 방식은 파일을 다운로드합니다. |

<!-- An email's attachments may total up to 25 MiB. You may chain `As` and `WithMime` on any attachment to set the file name and content type that the recipient sees. By default, the name is the last part of the path or URL, and the content type follows the name's extension, like `application/pdf` for `Contract.pdf`: -->
이메일 첨부 파일의 총크기는 최대 25 MiB입니다. 모든 첨부 파일에 `As` 및 `WithMime`를 체이닝하여 수신자에게 표시되는 파일 이름과 콘텐츠 유형을 설정할 수 있습니다. 기본적으로 이름은 경로나 URL의 마지막 부분이며, 콘텐츠 유형은 `Contract.pdf`의 경우 `application/pdf`처럼 이름의 확장자에 따라 결정됩니다:

```go
mail.AttachURL("https://acme.test/guides/onboarding").
	As("Onboarding.pdf").
	WithMime("application/pdf")
```

<!-- `AttachFile`, `AttachDisk`, `AttachFS`, and `AttachURL` read the file when the email is sent. A queued email's job stores only where each of those files is, so the file must still exist when the worker sends the email, and `Queue` returns an error for an attachment from `AttachFS`, which the job can't store. `AttachData` and `AttachUpload` are the exceptions, because the job holds their bytes. -->
`AttachFile`, `AttachDisk`, `AttachFS`, `AttachURL`는 메일 발송 시점에 파일을 읽습니다. 큐에 넣은 메일 잡은 파일의 위치만 저장하므로 워커가 메일을 보낼 때도 파일이 있어야 합니다. `Queue`는 잡에 저장할 수 없는 `AttachFS` 첨부 파일이 있으면 오류를 반환합니다. `AttachData`와 `AttachUpload`는 잡이 바이트를 저장하므로 예외입니다.

<!-- Laravel deletes an uploaded file once the response is sent, so `AttachUpload` reads the file when you call `Send` or `Queue`. It detects the content type from the file's contents, rather than trusting what the visitor's browser claims. For example, this handler emails the user a copy of the signed contract they upload: -->
Laravel은 응답을 보낸 뒤 업로드 파일을 삭제하므로 `AttachUpload`는 `Send` 또는 `Queue`를 호출할 때 파일을 읽습니다. 콘텐츠 유형은 사용자의 브라우저가 보고한 값 대신 실제 파일 내용으로 판별합니다. 다음 핸들러는 사용자가 업로드한 서명 계약서의 사본을 해당 사용자에게 메일로 보냅니다.

```go
func StoreContract(r *web.Request) *web.Response {
	var form struct {
		Contract *web.Upload `json:"contract"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if form.Contract == nil {
		return web.Invalid("contract", "Choose the signed contract to upload.")
	}

	err := mail.To(models.CurrentUser(r)).Queue(r, mail.Message{
		Subject:     "Your signed contract",
		Text:        "Here's a copy of the contract you signed.",
		Attachments: []mail.Attachment{mail.AttachUpload(form.Contract, "Contract.pdf")},
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- The visitor's browser names the file, so give the attachment a name of your own (like `Contract.pdf`) or pass `contract.Name` to keep the visitor's. The job holds the whole file until a worker sends the email, so for a large file, [store the upload](requests.md#keeping-uploaded-files) on a disk your workers can reach and attach it with `AttachDisk` instead. Make sure the file stays on the disk until the email and any retries are sent, and clean up old attachments with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
파일 이름은 방문자의 브라우저에서 지정하므로 첨부 파일에 직접 정한 이름(예: `Contract.pdf`)을 지정하거나, 방문자의 파일 이름을 유지하려면 `contract.Name`을 전달하세요. 작업은 워커가 이메일을 보낼 때까지 파일 전체를 보관하므로, 대용량 파일은 워커가 접근할 수 있는 디스크에 [store the upload](requests.md#keeping-uploaded-files)한 다음 `AttachDisk`로 첨부하세요. 이메일 전송과 모든 재시도가 끝날 때까지 파일이 디스크에 유지되도록 하고, 스토리지 수명 주기 규칙이나 [scheduled task](scheduling.md)를 사용하여 오래된 첨부 파일을 정리하세요.

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, put it in the message's `Inline` under a content ID: -->
메일 본문 안에 이미지를 표시하려면 메시지의 `Inline`에 콘텐츠 ID를 키로 하여 이미지를 넣으세요.

```go
mail.Message{
	Subject: "Welcome to Acme",
	View:    "mails.welcome",
	Inline:  map[string]mail.Attachment{"logo": mail.AttachFile("resources/images/logo.png")},
}
```

<!-- The view then shows the image with a `cid:` URL and the same content ID: -->
뷰에서는 `cid:` URL과 같은 콘텐츠 ID를 사용해 이미지를 표시합니다.

```html
<img src="cid:logo" alt="Acme">
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- When your application [exports traces](tracing.md), Laravel traces each email in a `mail.render` span and a `mail.send` span, inside the span of the request, command, or job that sends it. The spans carry the mailable's type, the mailer, the transport, the email's ID, and how many recipients it has, but never addresses, subjects, or bodies. The Resend and SES mailers use Laravel's [HTTP client](http-client.md), so each `mail.send` span includes a child span for the provider request and the [HTTP client fake](http-client.md#testing) intercepts those requests in tests. Each successful send also writes a `mail sent` line at the `debug` level that names the mailer, the email's ID, and the mailable's type. -->
애플리케이션에서 [exports traces](tracing.md)를 사용하면 Laravel은 메일을 보내는 요청·명령어·잡의 스팬 안에 메일마다 `mail.render` 스팬과 `mail.send` 스팬을 기록합니다. 스팬에는 메일러블 타입, 메일러, 전송 드라이버, 메일 ID, 수신자 수가 들어갑니다. 주소·제목·본문은 기록하지 않습니다. Resend와 SES 메일러는 Laravel의 [HTTP client](http-client.md)를 사용하므로 각 `mail.send` 스팬에는 프로바이더 요청의 하위 스팬이 포함되며, 테스트에서는 [HTTP client fake](http-client.md#testing)가 이 요청을 가로챕니다. 발송에 성공할 때마다 `mail sent`를 `debug` 레벨로 기록하며 메일러, 메일 ID, 메일러블 타입이 로그에 남습니다.

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To deliver email through another provider, such as Postmark, write a transport, which is any type with a `Send(ctx, *mail.Email) error` method. For example, this Postmark transport uses Laravel's [HTTP client](http-client.md), so you can test it with the HTTP client fake: -->
Postmark 등 다른 프로바이더를 통해 메일을 보내려면 `Send(ctx, *mail.Email) error` 메서드를 가진 타입으로 전송 드라이버를 작성하세요. 다음 Postmark 전송 드라이버는 Laravel의 [HTTP client](http-client.md)를 사용하므로 테스트에서 HTTP 클라이언트 페이크를 쓸 수 있습니다.

```go
// mails/postmark.go
package mails

import (
	"context"
	"strings"

	"go.laravel.com/httpclient"
	"go.laravel.com/mail"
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

<!-- The transport receives an email that Laravel has already rendered and checked. For a provider that takes a raw message, `email.MIME(ctx)` returns the email in MIME form with its attachments. Return provider errors from `Send`, so the code that sent the email receives them and queue workers retry failed deliveries. A `4xx` response from `EnsureSuccessful`, other than `408`, `409`, or `429`, fails a queued email immediately without retrying, because repeating the request would receive the same rejection. -->
전송 드라이버는 Laravel이 이미 렌더링하고 검사한 메일을 받습니다. 프로바이더가 원시 메시지를 받는 경우 `email.MIME(ctx)`는 첨부 파일을 포함한 MIME 형식의 메일을 반환합니다. `Send`에서 프로바이더의 오류를 반환해야 발송 코드가 오류를 전달받고 큐 워커가 실패한 전송을 재시도할 수 있습니다. `4xx` 응답을 `EnsureSuccessful`가 반환하면, 그중 `408`, `409`, `429`를 제외한 응답은 큐에 넣은 메일 잡을 재시도 없이 즉시 실패 처리합니다. 요청을 반복해도 같은 이유로 거부되기 때문입니다.

<!-- Register the transport as a mailer in your options' `Register` function in `bootstrap/app.go`, under the name that `MAIL_MAILER` selects. This example reads the API token from a `POSTMARK_TOKEN` variable through `app.Env()`: -->
옵션의 `Register` 함수를 정의한 `bootstrap/app.go`에서 `MAIL_MAILER`가 선택하는 이름으로 전송 드라이버를 메일러로 등록하세요. 다음 예시는 `POSTMARK_TOKEN` 변수의 API 토큰을 `app.Env()`으로 읽습니다.

```go
// bootstrap/app.go
func Options() laravel.Options {
	return laravel.Options{
		Register: func(app *laravel.Registrar) error {
			app.Mailer("postmark", mails.Postmark{
				Token: app.Env().String("POSTMARK_TOKEN"),
			})

			return nil
		},
		// ...
	}
}
```

<!-- Then select the mailer and supply its token in `.env`: -->
그런 다음 `.env`에서 메일러를 선택하고 토큰을 지정하세요.

```ini
MAIL_MAILER=postmark
POSTMARK_TOKEN=pm_123
```

<!-- Registering a mailer with the name of one of Laravel's built-in mailers, like `ses`, replaces Laravel's mailer. If you're shipping a reusable transport in a [package](packages.md), add the mailer from the package's `Register` method with `app.Mailer("postmark", transport)` instead. An application's own mailer with the same name wins. -->
`ses`처럼 Laravel의 내장 메일러 이름으로 메일러를 등록하면 Laravel의 메일러가 대체됩니다. [package](packages.md)에 재사용 가능한 전송 구현을 포함하여 배포한다면, 대신 패키지의 `Register` 메서드에서 `app.Mailer("postmark", transport)`를 사용하여 메일러를 추가하세요. 같은 이름을 가진 애플리케이션 자체 메일러가 우선합니다.

<!-- A custom transport may also define provider-specific options, like Resend's templates and topics. An option is a type whose `TransportOption` method returns the option's name. A queued email holds its options as JSON, so the option's type must encode to JSON: -->
사용자 정의 전송 구현은 Resend의 템플릿과 토픽 같은 제공업체별 옵션도 정의할 수 있습니다. 옵션은 `TransportOption` 메서드가 옵션 이름을 반환하는 타입입니다. 큐에 들어간 이메일은 옵션을 JSON으로 보관하므로 옵션의 타입은 JSON으로 인코딩할 수 있어야 합니다:

```go
type MessageStream struct {
	ID string `json:"id"`
}

func (MessageStream) TransportOption() string { return "postmark.message_stream" }
```

<!-- List the option in a message's `Options`, then read it inside your transport's `Send` with the email's `Option` method, which also reports whether the email has one: -->
메시지의 `Options`에 옵션을 나열한 뒤 전송 드라이버의 `Send` 안에서 메일의 `Option` 메서드로 읽으세요. 이 메서드는 해당 옵션이 메일에 포함되어 있는지도 알려줍니다.

```go
// When building the message...
mail.Message{
	Subject: "Product updates",
	View:    "mails.updates",
	Options: []mail.TransportOption{MessageStream{ID: "broadcast"}},
}

// Inside Postmark's Send...
stream, ok, err := email.Option[MessageStream]()
if err != nil {
	return err
}
if !ok {
	stream.ID = "outbound"
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mailtest.New` gives your test's application a fake mailer that records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views, and a view that fails to render fails the test: -->
메일 발송 코드를 테스트할 때는 실제 프로바이더에 연결하지 않고도 어떤 메일이 누구에게 발송됐는지 확인할 수 있어야 합니다. `mailtest.New`는 실제 발송 대신 메일을 기록하는 페이크 메일러를 테스트 애플리케이션에 제공합니다. 이 페이크는 각 메일러블과 렌더링된 메일을 함께 보관합니다. 뷰와 메일러블의 필드를 모두 검증할 수 있고 뷰 렌더링에 실패하면 테스트도 실패합니다.

```go
package feature_test

import (
	"strings"
	"testing"

	"go.laravel.com/mail"
	"go.laravel.com/mailtest"

	"app/mails"
	"app/tests"
)

func TestShippingAnOrderEmailsTheCustomer(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	// Create the user and order 42...

	client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

	emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
		return m.Order.ID == 42 && email.HasTo("taylor@laravel.com")
	})
}
```

<!-- `Send` counts as sent, and `Queue` counts as queued. The fake records queued email instead of queueing it, so the test needs no worker. The assertions take the mailable's type, and an optional function that receives the mailable and its email. When you pass the function, Go infers the type from the function's first argument: -->
`Send`는 발송으로, `Queue`는 큐 등록으로 집계됩니다. 페이크는 큐에 등록한 메일을 실제 큐에 넣지 않고 기록하므로 워커가 필요 없습니다. 어설션에는 메일러블 타입을 전달하며, 메일러블과 해당 메일을 인수로 받는 함수를 선택적으로 전달할 수 있습니다. 함수를 전달하면 Go가 함수의 첫 번째 인수에서 타입을 추론합니다.

<!--
| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)`, `AssertQueued[T](match...)` | A mailable of type `T` was sent, or queued, and matches when you pass `match` |
| `AssertSentTimes[T](count)`, `AssertQueuedTimes[T](count)` | Exactly `count` mailables of type `T` were sent, or queued |
| `AssertNotSent[T]()` | No mailable of type `T` was sent or queued |
| `AssertNothingSent()` | No email was sent or queued |
| `Sent[T]()`, `Queued[T]()` | Each sent, or queued, mailable of type `T` with its email, in order |
| `Emails()`, `QueuedEmails()` | Every email that was sent, or queued, in order |
-->
| 메서드 | 검증 내용 또는 반환값 |
| --- | --- |
| `AssertSent[T](match...)`, `AssertQueued[T](match...)` | `T` 타입의 mailable이 발송되었거나 큐에 추가되었으며, `match`을 전달하면 일치 조건을 충족함 |
| `AssertSentTimes[T](count)`, `AssertQueuedTimes[T](count)` | `T` 타입의 mailable이 정확히 `count`개 전송되었거나 큐에 추가되었음 |
| `AssertNotSent[T]()` | `T` 타입의 mailable이 전송되지도 큐에 추가되지도 않았음 |
| `AssertNothingSent()` | 이메일이 전송되지도 큐에 추가되지도 않았음 |
| `Sent[T]()`, `Queued[T]()` | 전송되었거나 큐에 추가된 `T` 타입의 각 mailable과 해당 이메일을 순서대로 반환 |
| `Emails()`, `QueuedEmails()` | 전송되었거나 대기열에 추가된 모든 이메일을 순서대로 반환 |

<!-- The email passed to the match function has the fields a transport reads, such as `Subject`, `HTML`, `Text`, and `Attachments`, and its `HasTo`, `HasCC`, and `HasBCC` methods check recipients: -->
조건 함수가 받는 메일에는 `Subject`, `HTML`, `Text`, `Attachments` 등 전송 드라이버가 읽는 필드가 있습니다. `HasTo`, `HasCC`, `HasBCC` 메서드로는 수신자를 확인합니다.

```go
emails.AssertSent(func(m mails.OrderShipped, email *mail.Email) bool {
	return m.Order.ID == 42 &&
		email.HasTo("taylor@laravel.com") &&
		email.HasCC("sales@example.com") &&
		email.Subject == "Order #42 has shipped" &&
		strings.Contains(email.HTML, "Track your order")
})
```

<!-- For a queued email, the match function of `AssertQueued` receives a `mail.QueuedEmail`, which also holds the `Connection`, `Queue`, and `Delay` the email was queued with. An empty `Connection` or `Queue` means the default: -->
큐에 등록한 메일의 경우 `AssertQueued`의 조건 함수는 `mail.QueuedEmail`를 받습니다. 여기에는 메일을 큐에 넣을 때 사용한 `Connection`, `Queue`, `Delay`도 들어 있습니다. `Connection` 또는 `Queue`가 비어 있으면 기본값을 뜻합니다.

```go
emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
	return email.Connection == "redis" && email.Queue == "mail" && email.Delay == 10*time.Minute
})
```

<!-- To test a mailable on its own without going through a route, render it with `mail.Render` and inspect the returned email: -->
라우트를 거치지 않고 메일러블 자체를 테스트하려면 `mail.Render`로 렌더링하고 반환된 메일을 검사하세요.

```go
email, err := mail.Render(client.Context(), mails.OrderShipped{Order: order})
if err != nil {
	t.Fatal(err)
}

if !strings.Contains(email.Text, "We've packed up order #42") {
	t.Errorf("text body = %q", email.Text)
}
```
