<!-- # Notifications -->
# Notifications

<!--
- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
    - [Choosing channels for each notifiable](#choosing-channels)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [Sending after the commit](#sending-after-the-commit)
    - [Sending in the background](#sending-in-the-background)
    - [On-demand notifications](#on-demand-notifications)
- [Channels of your own](#channels-of-your-own)
    - [Writing a channel](#writing-a-channel)
    - [Sending through your channel](#sending-through-your-channel)
    - [Channels in packages](#channels-in-packages)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
    - [Choosing channels for each notifiable](#choosing-channels)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [Sending after the commit](#sending-after-the-commit)
    - [Sending in the background](#sending-in-the-background)
    - [On-demand notifications](#on-demand-notifications)
- [Channels of your own](#channels-of-your-own)
    - [Writing a channel](#writing-a-channel)
    - [Sending through your channel](#sending-through-your-channel)
    - [Channels in packages](#channels-in-packages)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application often needs to tell users that something happened. When a customer pays an invoice, you might email them, send them a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds one message for each channel. Laravel then delivers each message to every user or team you name. -->
애플리케이션에서는 어떤 일이 발생했음을 사용자에게 알려야 할 때가 많습니다. 고객이 청구서 대금을 결제하면 이메일과 문자 메시지를 보내고 고객이 속한 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 해당 이벤트를 한 번 정의하고 채널별로 메시지를 하나씩 만듭니다. 그러면 Laravel이 지정한 모든 사용자나 팀에 각 메시지를 전달합니다.

<!-- Laravel sends notifications by email, [text message](#sms-messages), and [Slack](#slack-messages), and through [channels you write](#channels-of-your-own) or that packages add, such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md). Both channels use the configuration and queues that those guides describe, so set up each channel you plan to use first. Laravel has no database or broadcast channel, so it doesn't keep notifications for your users to read later. -->
Laravel은 이메일, [text message](#sms-messages), [Slack](#slack-messages)을 통해 알림을 보내며, [channels you write](#channels-of-your-own) 또는 Discord처럼 패키지가 추가하는 채널을 통해서도 알림을 보냅니다. 이메일은 [mail](mail.md)을 통해, 문자 메시지는 [SMS](sms.md)를 통해 전송됩니다. 두 채널 모두 해당 가이드에 설명된 설정과 큐를 사용하므로, 사용하려는 각 채널을 먼저 설정하세요. Laravel에는 데이터베이스 채널이나 브로드캐스트 채널이 없으므로, 사용자가 나중에 읽을 수 있도록 알림을 보관하지 않습니다.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly. -->
알림은 짧고 정보를 전달하는 내용으로 작성하세요. 주문 영수증처럼 자체 레이아웃과 첨부 파일이 있는 이메일 한 통을 보내려면 [mailable](mail.md)을 직접 보내세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a type that holds the data its messages need. Its `Messages` method builds the messages that one notifiable receives. You may keep your notifications in a package such as `app/notifications`, one file for each. -->
알림은 메시지에 필요한 데이터를 담는 타입입니다. 알림의 `Messages` 메서드는 하나의 알림 수신 대상이 받을 메시지를 만듭니다. 알림은 `app/notifications` 같은 패키지에 각각 별도의 파일로 보관할 수 있습니다.

<!-- For example, suppose your application has an `Invoice` [model](models.md). This notification tells a user that their invoice is paid: -->
예를 들어, 애플리케이션에 `Invoice` [model](models.md)이 있다고 가정해 보겠습니다. 이 알림은 사용자에게 청구서 대금이 결제되었음을 알려 줍니다:

```go
// notifications/invoice_paid.go
package notifications

import (
	"fmt"

	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/notification"

	"app/models"
)

type InvoicePaid struct {
	Invoice models.Invoice
}

func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mail.Message{
			Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID),
			Text:    fmt.Sprintf("Hi %s, thanks for paying invoice #%d.", user.Name, n.Invoice.ID),
		},
	}, nil
}
```

<!-- The method's argument is the notifiable that receives the messages, here a `*models.User`. Its type decides who the notification can go to. To tell teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-messages) does. -->
이 메서드의 인수는 메시지를 받을 알림 수신 대상이며, 여기서는 `*models.User`입니다. 이 인수의 타입에 따라 알림을 받을 수 있는 대상이 결정됩니다. 팀에도 알리려면 [Slack example](#slack-messages)처럼 `Messages` 메서드가 `*models.Team`를 받는 두 번째 알림 타입을 작성하세요.

<!-- Laravel calls `Messages` once for each notifiable, before it sends anything. The method receives no `ctx`, so it can't query the database. Load what the messages need before you send the notification. An error that `Messages` returns stops the send before any message goes out. -->
Laravel은 아무것도 보내기 전에 각 알림 수신 대상에 대해 `Messages`를 한 번씩 호출합니다. 이 메서드는 `ctx`를 받지 않으므로 데이터베이스를 조회할 수 없습니다. 알림을 보내기 전에 메시지에 필요한 데이터를 로드하세요. `Messages`가 오류를 반환하면 메시지가 하나라도 전송되기 전에 전송이 중단됩니다.

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `Mail` holds the email that one notifiable receives. It may be a `mail.Message` or any [mailable](mail.md#writing-mailables) of your own. Laravel addresses the email to the notifiable's [mail address](#notifiables), so the message doesn't name a recipient. -->
`Mail`에는 알림 수신 대상 하나가 받는 이메일이 담깁니다. `mail.Message` 또는 직접 작성한 [mailable](mail.md#writing-mailables)일 수 있습니다. Laravel은 알림 수신 대상의 [mail address](#notifiables)로 이메일을 보내므로 메시지에서 수신자를 지정하지 않습니다.

<!-- A `mail.Message` with a subject and text is enough for a short notice. For an email with a view, such as one that uses Laravel's mail layout and a button, write a mailable: -->
짧은 알림에는 제목과 텍스트가 있는 `mail.Message`이면 충분합니다. Laravel의 메일 레이아웃과 버튼을 사용하는 이메일처럼 뷰가 포함된 이메일을 보내려면 mailable을 작성하세요:

```go
// mails/invoice_paid.go
package mails

import (
	"fmt"

	"github.com/laravel/go-framework/mail"
)

type InvoicePaidEmail struct {
	Name      string
	InvoiceID int64
}

func (m InvoicePaidEmail) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d is paid", m.InvoiceID),
		View:    "mails.invoice-paid",
		Data:    m,
	}
}
```

<!-- `mails.invoice-paid` is the view `resources/views/mails/invoice-paid.html`, which reads the mailable's fields, as in `{{.Name}}`. The notification then returns the mailable as its `Mail`: -->
`mails.invoice-paid`는 뷰 `resources/views/mails/invoice-paid.html`이며, `{{.Name}}`에서처럼 mailable의 필드를 읽습니다. 그런 다음 알림은 이 mailable을 자신의 `Mail`로 반환합니다:

```go
return notification.Messages{
	Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
}, nil
```

<!-- To learn more about views, subjects, and attachments, check out the [mail guide](mail.md#mail-views). -->
뷰, 제목, 첨부 파일에 대해 자세히 알아보려면 [mail guide](mail.md#mail-views)를 확인하세요.

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- To text a notifiable too, add an `sms.Text` to the notification's `Channels`. Laravel sends the text through the default [SMS sender](sms.md#configuration), to the number that the notifiable's `SMSNumber` method returns: -->
알림 수신 대상에게 문자 메시지도 보내려면 알림의 `Channels`에 `sms.Text`를 추가하세요. Laravel은 기본 [SMS sender](sms.md#configuration)를 통해 알림 수신 대상의 `SMSNumber` 메서드가 반환하는 번호로 문자 메시지를 보냅니다:

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

<!-- For example, suppose your users table has a `phone` column, which holds a number in [E.164 form](sms.md#phone-numbers) or is empty. The `User` model returns the number from `SMSNumber`: -->
예를 들어 users 테이블에 [E.164 form](sms.md#phone-numbers) 형식의 번호가 저장되거나 비어 있는 `phone` 열이 있다고 가정해 보겠습니다. `User` 모델은 `SMSNumber`에서 번호를 반환합니다:

```go
// models/user.go
func (u User) SMSNumber() string {
	return u.Phone
}
```

<!-- A notifiable whose `SMSNumber` returns an empty string doesn't receive the text, so a user who signed up without a phone number still gets the email. A text with an empty `Body` fails the send before anything goes out. -->
`SMSNumber`가 빈 문자열을 반환하는 알림 수신 대상은 문자 메시지를 받지 않으므로 전화번호 없이 가입한 사용자도 이메일은 받습니다. `Body`가 비어 있는 문자 메시지는 아무것도 발송되기 전에 전송에 실패합니다.

<!-- The text comes from your `SMS_FROM` number unless you set the text's `From`. To send through a [sender of your own](sms.md#adding-senders), such as an `alerts` sender that you keep for on-call pages, set the text's `Sender`: -->
문자 메시지의 `From`을 설정하지 않으면 `SMS_FROM` 번호에서 문자 메시지가 발송됩니다. 온콜 호출용으로 사용하는 `alerts` 발신자와 같은 [sender of your own](sms.md#adding-senders)를 통해 보내려면 문자 메시지의 `Sender`를 설정하세요:

```go
Channels: []any{sms.Text{Body: body, Sender: "alerts"}},
```

<a name="slack-messages"></a>
<!-- ### Slack messages -->
### Slack messages

<!-- To post to Slack, add a `slack.Message` to the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so they often live in a notification whose `Messages` method takes a team. For example, suppose your application has a `Team` model: -->
Slack에 게시하려면 알림의 `Channels`에 `slack.Message`를 추가하세요. Slack 메시지는 보통 개별 사용자가 아닌 팀 채널로 전송되므로, `Messages` 메서드가 팀을 인수로 받는 알림에 정의되는 경우가 많습니다. 예를 들어 애플리케이션에 `Team` 모델이 있다고 가정해 보겠습니다:

```go
type TeamInvoicePaid struct {
	Invoice models.Invoice
}

func (n TeamInvoicePaid) Messages(team *models.Team) (notification.Messages, error) {
	return notification.Messages{
		Channels: []any{slack.Message{Text: slack.Markdownf("Invoice #%d was paid", n.Invoice.ID)}},
	}, nil
}
```

<!-- Laravel posts the message to the route that the team's `SlackRoute` method returns, such as the team's channel. To learn how to set up a Slack app, give teams a route, lay out messages with Block Kit blocks, and escape text that your users wrote, check out the [Slack guide](slack.md). -->
Laravel은 팀의 `SlackRoute` 메서드가 반환하는 경로(예: 팀 채널)에 메시지를 게시합니다. Slack 앱을 설정하고, 팀에 경로를 지정하고, Block Kit 블록으로 메시지를 구성하고, 사용자가 작성한 텍스트를 이스케이프하는 방법은 [Slack guide](slack.md)를 참고하세요.

<a name="choosing-channels"></a>
<!-- ### Choosing channels for each notifiable -->
### Choosing channels for each notifiable

<!-- A notifiable receives a message on each channel that `Messages` fills in for it. Some users would rather not get a text message for every invoice. To let them choose, leave the text out for those users. For example, suppose your users table has an `sms_alerts` column that users set on their settings page: -->
알림 수신 대상은 `Messages`가 해당 대상에 대해 채워 넣은 각 채널에서 메시지를 받습니다. 일부 사용자는 모든 청구서에 대해 문자 메시지를 받고 싶어 하지 않습니다. 사용자가 선택할 수 있도록 하려면 해당 사용자에 대해서는 문자 메시지를 제외하세요. 예를 들어 users 테이블에 사용자가 설정 페이지에서 값을 지정하는 `sms_alerts` 열이 있다고 가정해 보겠습니다:

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	messages := notification.Messages{
		Mail: mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
	}
	if user.SMSAlerts && n.Invoice.Total >= 10_000 {
		text := sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}
		messages.Channels = append(messages.Channels, text)
	}

	return messages, nil
}
```

<!-- In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more. -->
이 예제에서는 모든 사용자가 이메일을 받으며, 문자 알림을 켠 사용자만 $100 이상의 청구서에 대해서만 문자 메시지를 받습니다.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. To receive email, a notifiable has the same `MailAddress` method that [mail recipients](mail.md#recipients) have. New applications give the `User` model this method in `models/user.go`, so users receive notification email with no more code: -->
알림 수신 대상은 `*models.User` 또는 `*models.Team`처럼 알림을 받는 타입입니다. 이메일을 받으려면 알림 수신 대상에 [mail recipients](mail.md#recipients)에 있는 것과 동일한 `MailAddress` 메서드가 있어야 합니다. 새 애플리케이션에서는 `models/user.go`의 `User` 모델에 이 메서드가 제공되므로, 코드를 추가하지 않아도 사용자가 알림 이메일을 받을 수 있습니다:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other notifiable a `MailAddress` method of its own, such as a team that receives its invoices at a billing address. When `MailAddress` returns the zero `mail.Address`, the send skips email for that notifiable. -->
청구서를 청구용 주소로 받는 팀과 같은 다른 알림 수신 대상에도 자체 `MailAddress` 메서드를 추가하세요. `MailAddress`가 `mail.Address`의 제로 값을 반환하면 전송 시 해당 알림 수신 대상의 이메일은 건너뜁니다.

<!-- Other channels ask for other methods. A notifiable receives [text messages](#sms-messages) at the number its `SMSNumber` method returns, and [Slack messages](#slack-messages) at the route its `SlackRoute` method returns. A [channel of your own](#channels-of-your-own) also names a method that its notifiables implement. If a notifiable lacks the method for a message that its notification builds, such as `MailAddress` for an email, `Send` panics and names the method to add. -->
다른 채널에는 다른 메서드가 필요합니다. 알림 수신 대상은 `SMSNumber` 메서드가 반환하는 번호로 [text messages](#sms-messages)를 받고, `SlackRoute` 메서드가 반환하는 경로로 [Slack messages](#slack-messages)를 받습니다. [channel of your own](#channels-of-your-own)도 해당 채널의 알림 수신 대상이 구현할 메서드의 이름을 지정합니다. 알림이 생성하는 메시지에 필요한 메서드(예: 이메일에 필요한 `MailAddress`)가 알림 수신 대상에 없으면, `Send`가 패닉을 발생시키고 추가해야 할 메서드의 이름을 알려 줍니다.

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, pass the request, the notification, and its notifiables to `notification.Send`. For example, this handler charges an invoice and tells the customer: -->
알림을 보내려면 요청, 알림, 그리고 알림 수신 대상들을 `notification.Send`에 전달하세요. 예를 들어 다음 핸들러는 청구서의 결제를 처리하고 고객에게 알립니다:

```go
// handlers/invoices/pay.go
package invoices

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/notification"
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/notifications"
)

func Pay(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, invoice.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Charge the invoice...

	if err := notification.Send(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/invoices")
}
```

<!-- `Send` takes any number of notifiables, so to tell a list of users, spread the slice, as in `notification.Send(r, n, users...)`. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. -->
`Send`는 알림 대상을 개수 제한 없이 받으므로, 사용자 목록에 알리려면 `notification.Send(r, n, users...)`처럼 슬라이스를 펼쳐 전달하세요. [command](console.md), 작업 또는 리스너는 `r` 대신 전달받은 `ctx`를 전달합니다.

<!-- `Send` builds every message for every notifiable before it sends any, so a template error sends nothing. Then `Send` waits for each provider to accept each message. If a provider fails, `Send` returns the provider's error, and the messages that went out before the failure stay sent. Most handlers should [queue](#queueing-notifications) notifications instead, so the response doesn't wait on the providers. -->
`Send`는 메시지를 하나라도 보내기 전에 모든 알림 대상의 모든 메시지를 생성하므로, 템플릿 오류가 발생하면 아무것도 보내지 않습니다. 그런 다음 `Send`는 각 프로바이더가 각 메시지를 수락할 때까지 기다립니다. 프로바이더에서 오류가 발생하면 `Send`는 해당 프로바이더의 오류를 반환하며, 오류가 발생하기 전에 발송된 메시지는 발송된 상태로 남습니다. 대부분의 핸들러에서는 응답이 프로바이더를 기다리지 않도록 대신 알림을 [queue](#queueing-notifications)해야 합니다.

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- To answer the visitor first and let a [queue worker](queues.md#running-the-worker) deliver the notification, call `notification.Queue` in place of `notification.Send`: -->
방문자에게 먼저 응답하고 [queue worker](queues.md#running-the-worker)가 알림을 전달하게 하려면 `notification.Send` 대신 `notification.Queue`를 호출하세요:

```go
if err := notification.Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
	return web.Fail(err)
}
```

<!-- `Queue` builds and renders every message right away, as `Send` does, so a template error queues nothing. Then `Queue` queues one job for each notifiable and channel, and the worker delivers each message on its own. If Discord is down, the email still goes out, and only the Discord message retries. Each job tries three times, ten seconds and then a minute apart. -->
`Queue`는 `Send`와 마찬가지로 모든 메시지를 즉시 생성하고 렌더링하므로, 템플릿 오류가 발생하면 아무것도 큐에 넣지 않습니다. 그런 다음 `Queue`는 각 알림 대상과 채널별로 작업 하나를 큐에 넣고, 워커는 각 메시지를 개별적으로 전달합니다. Discord가 중단되어도 이메일은 발송되며, Discord 메시지만 재시도합니다. 각 작업은 총 세 번 시도하며, 재시도 간격은 처음에는 10초, 그다음에는 1분입니다.

<!-- A notification's email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name, as [queued mail](mail.md#queueing-mail) does. Its text message goes to the ones that `SMS_QUEUE_CONNECTION` and `SMS_QUEUE` name. A message on Slack or a [channel of your own](#channels-of-your-own) goes to the queue's default connection and queue, unless the channel [names its own](#queueing-your-channels-messages). -->
알림의 이메일은 [queued mail](mail.md#queueing-mail)와 마찬가지로 `MAIL_QUEUE_CONNECTION`와 `MAIL_QUEUE`이 지정하는 연결과 큐로 전달됩니다. 문자 메시지는 `SMS_QUEUE_CONNECTION`와 `SMS_QUEUE`가 지정하는 연결과 큐로 전달됩니다. Slack 또는 [channel of your own](#channels-of-your-own)의 메시지는 채널이 [names its own](#queueing-your-channels-messages)하지 않는 한 큐의 기본 연결과 큐로 전달됩니다.

<!-- To send every message of one notification somewhere else, start with `notification.OnConnection`, `notification.OnQueue`, or `notification.Delay`, and chain the others before `Queue`. For example, this notification goes to the `notifications` queue and waits five minutes: -->
한 알림의 모든 메시지를 다른 곳으로 보내려면 `notification.OnConnection`, `notification.OnQueue` 또는 `notification.Delay`로 시작하고 `Queue` 앞에 나머지를 체이닝하세요. 예를 들어, 이 알림은 `notifications` 큐로 전달되어 5분 동안 기다립니다:

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

<a name="sending-after-the-commit"></a>
<!-- ### Sending after the commit -->
### Sending after the commit

<!-- When you mark the invoice paid inside a [transaction](database.md#transactions), the email shouldn't go out until the transaction commits. Otherwise a rollback leaves the customer with an email about a payment that didn't happen. `notification.Queue` already waits when you pass it the transaction's `ctx`. Its jobs join the queue when the transaction commits, and a rollback drops them. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback: -->
[transaction](database.md#transactions) 안에서 청구서를 결제 완료로 표시할 때는 트랜잭션이 커밋될 때까지 이메일이 발송되지 않아야 합니다. 그렇지 않으면 롤백 시 고객은 실제로 이루어지지 않은 결제에 관한 이메일을 받게 됩니다. `notification.Queue`는 트랜잭션의 `ctx`를 전달하면 이미 기다리도록 되어 있습니다. 해당 작업들은 트랜잭션이 커밋되면 큐에 들어가며, 롤백되면 삭제됩니다. `Send`는 기다리지 않으므로 `db.AfterCommit`에서 호출하세요. 이는 커밋 후에 함수를 실행하고 롤백 시에는 실행을 건너뜁니다:

```go
err = db.Transaction(r, func(ctx context.Context) error {
	_, err := db.Table("invoices").Where("id", "=", invoice.ID).Update(ctx, db.Values{"paid": true})
	if err != nil {
		return err
	}

	return db.AfterCommit(ctx, func(ctx context.Context) error {
		return notification.Send(ctx, notifications.InvoicePaid{Invoice: invoice}, &customer)
	})
})
```

<!-- If the send fails, the invoice stays paid. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`. -->
발송에 실패해도 청구서는 결제 완료 상태로 유지됩니다. `Transaction`는 오류를 보고 훅에 [reports](errors.md#reporting-and-carrying-on)하고 `nil`를 반환합니다.

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If your application doesn't run a queue worker, you may still answer the visitor first and send the notification as [background work](context.md#background-work): -->
애플리케이션에서 큐 워커를 실행하지 않더라도 방문자에게 먼저 응답하고 알림을 [background work](context.md#background-work)로 보낼 수 있습니다:

```go
r.Background(func(ctx context.Context) error {
	return notification.Send(ctx, notifications.InvoicePaid{Invoice: invoice}, &customer)
})
```

<!-- Laravel reports a failed send. However, Laravel doesn't retry a notification sent in the background, and a crash loses it. A [queued notification](#queueing-notifications) has neither problem. -->
Laravel은 전송 실패를 보고합니다. 하지만 백그라운드에서 보낸 알림은 재시도하지 않으며, 충돌이 발생하면 알림이 손실됩니다. [queued notification](#queueing-notifications)에는 이 두 문제가 모두 없습니다.

<a name="on-demand-notifications"></a>
<!-- ### On-demand notifications -->
### On-demand notifications

<!-- Sometimes a notification goes to someone who isn't one of your models, such as your operations mailbox. `notification.Routes` is a notifiable that names an address for each channel. For example, a [command](console.md) that imports data could tell operations when the import finishes: -->
운영팀 메일함처럼 모델에 해당하지 않는 대상에게 알림을 보내야 할 때도 있습니다. `notification.Routes`는 각 채널의 주소를 지정하는 알림 수신 대상입니다. 예를 들어 데이터를 가져오는 [command](console.md)는 가져오기가 완료되면 운영팀에 알릴 수 있습니다:

```go
ops := notification.Routes{"mail": mail.Address{Name: "Operations", Email: "ops@example.com"}}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

<!-- A notification that you send on demand takes `notification.Routes` as its `Messages` argument: -->
필요에 따라 보내는 알림은 `Messages` 인수로 `notification.Routes`를 받습니다:

```go
type ImportFinished struct {
	Rows int
}

func (n ImportFinished) Messages(ops notification.Routes) (notification.Messages, error) {
	return notification.Messages{
		Mail: mail.Message{Subject: fmt.Sprintf("Imported %d rows", n.Rows)},
	}, nil
}
```

<!-- Each key in the routes is a channel's name, and its value has the channel's route type. Use a `mail.Address` for `"mail"`, a phone number for `"sms"`, and a `slack.Route` for `"slack"`: -->
라우트의 각 키는 채널 이름이며, 값은 해당 채널의 라우트 타입입니다. `"mail"`에는 `mail.Address`를, `"sms"`에는 전화번호를, `"slack"`에는 `slack.Route`를 사용하세요:

```go
notification.Routes{
	"mail":  mail.Address{Email: "ops@example.com"},
	"sms":   "+15555550123",
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}
```

<!-- Laravel skips each channel that the routes don't name. -->
Laravel은 라우트에 지정되지 않은 각 채널을 건너뜁니다.

<a name="channels-of-your-own"></a>
<!-- ## Channels of your own -->
## Channels of your own

<!-- Your users may want notifications where Laravel has no channel, such as Discord. You may write that channel once, and your notifications then build its messages next to their email. -->
사용자는 Discord처럼 Laravel이 채널을 제공하지 않는 곳에서 알림을 받고 싶어 할 수 있습니다. 해당 채널을 한 번 작성하면 알림에서 이메일과 함께 해당 채널의 메시지도 구성할 수 있습니다.

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route. `notification.NewChannel` builds a channel from these three parts. For example, this channel posts messages to a Discord webhook with Laravel's [HTTP client](http-client.md): -->
채널에는 이름, 알림 수신 대상이 자신의 라우트를 제공하기 위해 구현하는 메서드, 그리고 하나의 라우트로 하나의 메시지를 보내는 함수가 있습니다. `notification.NewChannel`는 이 세 부분으로 채널을 구성합니다. 예를 들어 이 채널은 Laravel의 [HTTP client](http-client.md)를 사용해 Discord 웹훅으로 메시지를 게시합니다:

```go
// notifications/discord/discord.go
package discord

import (
	"context"
	"errors"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/notification"
)

// Notifiable receives Discord notifications at a webhook URL.
type Notifiable interface {
	DiscordWebhookURL() string
}

type Message struct {
	Content string `json:"content"`
}

func (m Message) Validate() error {
	if len([]rune(m.Content)) > 2000 {
		return errors.New("a Discord message holds at most 2,000 characters")
	}

	return nil
}

var Channel = notification.NewChannel("discord", Notifiable.DiscordWebhookURL, send)

func send(ctx context.Context, webhookURL string, message Message) error {
	_, err := httpclient.JSON(message).EnsureSuccessful().Post(ctx, webhookURL)

	return err
}
```

<!-- The send function's argument types are the channel's route and message types. A notifiable whose method returns the zero route, such as an empty URL, doesn't receive the channel. -->
send 함수의 인수 타입은 채널의 라우트 타입과 메시지 타입입니다. 메서드가 빈 URL과 같은 라우트의 제로 값을 반환하는 알림 수신 대상은 해당 채널을 통해 알림을 받지 않습니다.

<!-- When the message type has a `Validate() error` method, as `Message` does, Laravel validates each message as the notification builds it. A message that the provider would refuse then fails in the code that sends it, and in your tests, before anything goes out. Use `Validate` for limits that the provider documents, such as Discord's 2,000 characters. -->
`Message`처럼 메시지 타입에 `Validate() error` 메서드가 있으면 Laravel은 알림이 각 메시지를 생성할 때 메시지를 검증합니다. 그러면 프로바이더가 거부할 메시지는 실제로 전송되기 전에 메시지를 보내는 코드와 테스트에서 실패합니다. Discord의 2,000자 제한처럼 프로바이더가 문서에 명시한 제한에는 `Validate`를 사용하세요.

<!-- A [queued notification](#queueing-notifications) stores each route and message as JSON until a worker sends it, so both types must encode to JSON and decode back, as a string and a struct with `json` tags do. When the send function fails, the job tries again, unless the error has a `Permanent() bool` method that returns true, such as for a webhook that no longer exists. -->
[queued notification](#queueing-notifications)은 워커가 전송할 때까지 각 라우트와 메시지를 JSON으로 저장하므로, 두 타입 모두 문자열이나 `json` 태그가 있는 구조체처럼 JSON으로 인코딩하고 다시 디코딩할 수 있어야 합니다. send 함수가 실패하면 작업을 재시도합니다. 단, 더 이상 존재하지 않는 웹훅의 경우처럼 오류에 true를 반환하는 `Permanent() bool` 메서드가 있으면 재시도하지 않습니다.

<!-- List the channel in your application's options, in `bootstrap/app.go`: -->
`bootstrap/app.go`에 있는 애플리케이션 옵션에 채널을 추가하세요:

```go
NotificationChannels: []notification.Channel{discord.Channel},
```

<a name="queueing-your-channels-messages"></a>
<!-- You may send the channel's [queued messages](#queueing-notifications) through a queue of their own, such as one that a separate worker serves. Name the queue with the channel's `OnQueue` method, and the connection with `OnConnection`. A notification that names a queue with `notification.OnQueue` still sends its messages to that queue: -->
채널의 [queued messages](#queueing-notifications)을 별도의 워커가 처리하는 큐와 같은 전용 큐를 통해 전송할 수 있습니다. 채널의 `OnQueue` 메서드로 큐 이름을 지정하고, `OnConnection`로 연결을 지정하세요. `notification.OnQueue`로 큐를 지정하는 알림은 여전히 해당 큐로 메시지를 보냅니다:

```go
NotificationChannels: []notification.Channel{discord.Channel.OnQueue("discord")},
```

<a name="sending-through-your-channel"></a>
<!-- ### Sending through your channel -->
### Sending through your channel

<!-- A notification sends through your channel by adding the channel's message to `Channels`. Laravel finds the channel by the message's type: -->
알림은 채널의 메시지를 `Channels`에 추가하여 해당 채널을 통해 전송합니다. Laravel은 메시지 타입으로 채널을 찾습니다:

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{discord.Message{Content: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

<!-- The notifiable implements the channel's `Notifiable` interface. For example, suppose your users table has a nullable `discord_webhook_url` column: -->
알림 수신 대상은 채널의 `Notifiable` 인터페이스를 구현합니다. 예를 들어 users 테이블에 null을 허용하는 `discord_webhook_url` 열이 있다고 가정해 보겠습니다:

```go
// models/user.go
func (u User) DiscordWebhookURL() string {
	if u.DiscordWebhook == nil {
		return ""
	}

	return *u.DiscordWebhook
}
```

<a name="channels-in-packages"></a>
<!-- ### Channels in packages -->
### Channels in packages

<!-- A [package](packages.md) adds its channels in its `Register` method, and every application that installs the package may then send through them: -->
[package](packages.md)은 자신의 `Register` 메서드에서 채널을 추가하며, 이후 해당 패키지를 설치하는 모든 애플리케이션은 이 채널들을 통해 전송할 수 있습니다:

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(discord.Channel)

	return nil
}
```

<!-- The application fails to start when two channels share a name or a message type. -->
두 채널이 같은 이름이나 메시지 타입을 사용하면 애플리케이션이 시작되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application: -->
대부분의 테스트는 프로바이더가 알림을 전달했는지가 아니라 코드가 알림을 보냈는지를 확인해야 합니다. `notificationtest.Fake`는 알림을 보내는 대신 기록합니다. 클라이언트를 생성한 다음 `notificationtest.New`에 전달하면 클라이언트의 애플리케이션에 페이크가 설치됩니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/notificationtest"

	"app/models"
	"app/notifications"
	"app/tests"
)

func TestPayingAnInvoiceNotifiesTheCustomer(t *testing.T) {
	client := tests.New(t)
	sent := notificationtest.New(client)
	customer := &models.User{Name: "Taylor", Email: "taylor@laravel.com"}

	// Create the customer and their invoice...

	client.Post("/invoices/1/pay", nil).AssertRedirect("/invoices")

	sent.AssertSentTo[notifications.InvoicePaid](customer)
	sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
		return paid.Mail.Subject == "Invoice #1 is paid"
	})
}
```

<!-- The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test. The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. -->
페이크도 실제 전송과 마찬가지로 각 메시지를 생성하고 렌더링하며 검증하므로, 템플릿 오류가 있거나 Discord 메시지가 너무 길면 테스트가 실패합니다. 페이크는 주소와 라우트를 기준으로 알림 수신 대상을 구분하므로, 테스트 자체의 `customer`가 핸들러에서 불러온 사용자와 일치합니다.

<!-- The fake records one `notificationtest.Sent` for each notifiable. Its `Notification` field is the notification, and its `Mail` field is the rendered email, or `nil` when the notifiable received no email. The email's `Mailable` field holds the mailable that built it, so you may check its fields, as in `paid.Mail.Mailable.(mails.InvoicePaidEmail)`. For any other channel, `notificationtest.Message` returns the message the notifiable received, and `false` when it received none. For example, this assertion checks the text message from the [SMS example](#sms-messages): -->
페이크는 알림 수신 대상마다 `notificationtest.Sent` 하나를 기록합니다. 이 객체의 `Notification` 필드는 알림이고, `Mail` 필드는 렌더링된 이메일이며, 알림 수신 대상이 이메일을 받지 않았다면 `nil`입니다. 이메일의 `Mailable` 필드에는 해당 이메일을 생성한 mailable이 들어 있으므로, `paid.Mail.Mailable.(mails.InvoicePaidEmail)`처럼 해당 필드를 확인할 수 있습니다. 다른 채널의 경우, `notificationtest.Message`는 알림 수신 대상이 받은 메시지를 반환하며, 받은 메시지가 없으면 `false`를 반환합니다. 예를 들어, 다음 어설션은 [SMS example](#sms-messages)의 문자 메시지를 확인합니다:

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := notificationtest.Message[sms.Text](paid)

	return ok && text.Body == "Invoice #1 is paid."
})
```

<!-- The fake has these assertions: -->
페이크는 다음 어설션을 제공합니다:

<!--
| Method | Checks |
| --- | --- |
| `AssertSent[T]()` | A notification of type `T` was sent at least once |
| `AssertSentTo[T](notifiable)` | A notification of type `T` was sent to this notifiable |
| `AssertSentToWhere(notifiable, match)` | A notification sent to this notifiable matches `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent to this notifiable |
| `AssertSentWhere(match)` | A notification, for one notifiable, matches `match` |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent |
| `AssertNothingSent()` | No notification was sent |
-->
| 메서드 | 확인 사항 |
| --- | --- |
| `AssertSent[T]()` | `T` 타입의 알림이 한 번 이상 전송되었는지 확인 |
| `AssertSentTo[T](notifiable)` | `T` 타입의 알림이 이 알림 수신 대상에 전송되었는지 |
| `AssertSentToWhere(notifiable, match)` | 이 알림 수신 대상에게 전송된 알림이 `match`과 일치하는지 확인 |
| `AssertNotSentTo[T](notifiable)` | 이 알림 수신 대상에게 `T` 타입의 알림이 전송되지 않았음 |
| `AssertSentWhere(match)` | 알림 수신 대상 하나에 대한 알림이 `match`와 일치하는지 확인 |
| `AssertSentTimes[T](count)` | `T` 유형의 알림이 정확히 `count`개의 알림 수신 대상에 도달했는지 확인 |
| `AssertNotSent[T]()` | `T` 유형의 알림이 전송되지 않았음 |
| `AssertNothingSent()` | 알림이 전송되지 않았음 |

<!-- The fake's `Sent[T]()` returns each recorded notification of type `T`, in order, for checks of your own. A failing assertion lists every notification the fake recorded. -->
페이크의 `Sent[T]()`는 직접 검증할 수 있도록 기록된 `T` 타입의 각 알림을 순서대로 반환합니다. 단언이 실패하면 페이크가 기록한 모든 알림이 나열됩니다.

<!-- The fake records a [queued notification](#queueing-notifications) in place of queueing it, so the test needs no worker. A notification queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The assertions cover queued notifications too, and the `Queued` field tells the two apart: -->
페이크는 [queued notification](#queueing-notifications)을 큐에 넣는 대신 기록하므로 테스트에 워커가 필요하지 않습니다. 트랜잭션 내에서 큐에 추가된 알림은 커밋 시 기록되며, 롤백 시에는 큐에서와 마찬가지로 삭제됩니다. 단언은 큐에 추가된 알림도 검사하며, `Queued` 필드로 두 경우를 구분할 수 있습니다:

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	return paid.Queued
})
```
