<!-- # Notifications -->
# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [On-demand notifications](#on-demand-notifications)
- [Choosing channels for each notifiable](#choosing-channels)
- [Package channels](#package-channels)
    - [Sending through a package channel](#sending-through-a-package-channel)
    - [Writing a channel](#writing-a-channel)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify. -->
고객이 청구서 대금을 결제하면 이메일을 보내고, 문자 메시지를 보내고, 해당 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 해당 이벤트를 한 번 정의하고 채널별 메시지를 생성하며, Laravel은 지정한 모든 사용자나 팀에 이 메시지를 전달합니다.

<!-- Laravel delivers notifications over email, SMS, Slack, and [package channels](#package-channels) like Discord. Email uses [mail](mail.md) and text messages use [SMS](sms.md). Both channels use the configuration and queues from those guides, so configure each channel you plan to use first. -->
Laravel은 이메일, SMS, Slack, 그리고 Discord와 같은 [package channels](#package-channels)을 통해 알림을 전달합니다. 이메일은 [mail](mail.md)을 사용하고 문자 메시지는 [SMS](sms.md)를 사용합니다. 두 채널 모두 해당 가이드의 설정과 큐를 사용하므로, 사용할 각 채널을 먼저 설정하세요.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (like an order receipt), send a [mailable](mail.md) directly. -->
알림은 짧고 정보를 전달하는 내용으로 작성하세요. 자체 레이아웃과 첨부 파일이 있는 이메일 한 통(예: 주문 영수증)을 보내려면 [mailable](mail.md)을 직접 보내세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a type that holds the data its messages need. Its `Messages` method returns a `notification.Messages`, which holds the email in its `Mail` field and the messages for every other channel (a text message, for example) in its `Channels` field. You may keep your notifications in a package like `app/notifications`, one file for each. -->
알림은 메시지에 필요한 데이터를 담는 타입입니다. 알림의 `Messages` 메서드는 `notification.Messages`을 반환하며, 이 값은 `Mail` 필드에 이메일을, `Channels` 필드에 다른 모든 채널의 메시지(예: 문자 메시지)를 담습니다. 알림은 `app/notifications` 같은 패키지에 각각 별도의 파일로 보관할 수 있습니다.

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification alerts a user when their invoice is paid: -->
예를 들어, 애플리케이션에 `Invoice` [model](models.md)과 `InvoicePaidEmail` [mailable](#mail-messages)이 있다고 가정해 보겠습니다. 이 알림은 사용자의 청구서 대금이 결제되면 사용자에게 알립니다:

```go
// notifications/invoice_paid.go
package notifications

import (
	"context"
	"fmt"

	"go.laravel.com/notification"
	"go.laravel.com/sms"

	"app/mails"
	"app/models"
)

type InvoicePaid struct {
	Invoice models.Invoice
}

func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
		Channels: []any{
			sms.Text{Body: fmt.Sprintf("Invoice #%d is paid. Thanks!", n.Invoice.ID)},
		},
	}, nil
}
```

<!-- The method's second argument is the notifiable that receives the messages, here a `*models.User`, and its type decides who the notification can go to. To send the same news to teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-messages) does. -->
메서드의 두 번째 인수는 메시지를 받는 알림 수신 대상이며, 여기서는 `*models.User`입니다. 이 인수의 타입에 따라 알림을 보낼 수 있는 대상이 결정됩니다. 같은 소식을 팀에도 보내려면 [Slack example](#slack-messages)처럼 `Messages` 메서드가 `*models.Team`을 받는 두 번째 알림 타입을 작성합니다.

<!-- Laravel calls `Messages` once for each notifiable, in the handler or job that sends the notification, before it sends anything. Use its `ctx` to build URLs or read your configuration. Load the models you need before you send the notification, and give the notification a field for each one, because a query in `Messages` runs again for every notifiable. If `Messages` returns an error, the send stops before any message goes out. -->
Laravel은 알림을 보내는 핸들러나 잡에서 메시지를 전송하기 전에 알림 수신 대상마다 `Messages`를 한 번씩 호출합니다. URL을 생성하거나 설정을 읽을 때는 해당 `ctx`를 사용합니다. 알림을 보내기 전에 필요한 모델을 로드하고 각 모델에 해당하는 필드를 알림에 추가합니다. `Messages`의 쿼리는 알림 수신 대상마다 다시 실행되기 때문입니다. `Messages`가 오류를 반환하면 메시지가 전송되기 전에 발송이 중단됩니다.

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `Mail` holds the email that one notifiable receives. It may be a [mailable](mail.md#writing-mailables) of your own or a `mail.Message`, which is a mailable too. `InvoicePaidEmail` is a mailable that renders `resources/views/mails/invoice-paid.html` with its `Name` and `InvoiceID`: -->
`Mail`은 수신 대상 하나가 받을 이메일을 담습니다. 직접 만든 [mailable](mail.md#writing-mailables)이나 메일러블이기도 한 `mail.Message`를 사용할 수 있습니다. `InvoicePaidEmail`은 `Name`과 `InvoiceID`로 `resources/views/mails/invoice-paid.html`을 렌더링하는 메일러블입니다.

```go
// mails/invoice_paid.go
package mails

import (
	"context"
	"fmt"

	"go.laravel.com/mail"
)

type InvoicePaidEmail struct {
	Name      string
	InvoiceID int64
}

func (m InvoicePaidEmail) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d is paid", m.InvoiceID),
		View:    "mails.invoice-paid",
		Data:    m,
	}
}
```

<!-- Laravel automatically addresses the email to the notifiable's [mail address](#notifiables), so the mailable doesn't name a recipient. To learn more about views, subjects, and attachments, check out the [mail guide](mail.md#writing-mailables). -->
Laravel은 이메일 수신자를 알림 수신 대상의 [mail address](#notifiables)로 자동 설정하므로 메일러블에서는 수신자를 지정하지 않습니다. 뷰, 제목, 첨부 파일에 대한 자세한 내용은 [mail guide](mail.md#writing-mailables)를 확인하세요.

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- A text message is an `sms.Text` in the notification's `Channels`. Laravel sends its `Body` from your `SMS_FROM` number. To send from another number, set the text's `From`: -->
문자 메시지는 알림의 `Channels`에 넣는 `sms.Text`입니다. Laravel은 `SMS_FROM` 번호에서 `Body`를 보냅니다. 다른 번호에서 보내려면 문자 메시지의 `From`을 설정하세요.

```go
sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID), From: "+15555550199"}
```

<a name="slack-messages"></a>
<!-- ### Slack messages -->
### Slack messages

<!-- A Slack message is a [`slack.Message`](slack.md#writing-messages) in the notification's `Channels`, with blocks like sections and buttons. Slack messages usually go to a team's channel rather than to one user, so they live in a notification whose `Messages` method takes a team. For example, suppose your application has a `Team` model with a `slack_channel_id` column. This notification posts the invoice's amount with a button that links to its page: -->
Slack 메시지는 알림의 `Channels`에 있는 [`slack.Message`](slack.md#writing-messages)이며, 섹션과 버튼 같은 블록을 포함합니다. Slack 메시지는 보통 개별 사용자보다 팀 채널로 전송하므로, `Messages` 메서드가 팀을 받는 알림에 포함합니다. 예를 들어 애플리케이션에 `slack_channel_id` 컬럼이 있는 `Team` 모델이 있다고 가정해 보겠습니다. 다음 알림은 청구서의 금액과 해당 페이지로 연결되는 버튼을 게시합니다:

```go
// notifications/team_invoice_paid.go
package notifications

import (
	"context"

	"go.laravel.com/notification"
	"go.laravel.com/slack"
	"go.laravel.com/urls"

	"app/models"
)

type TeamInvoicePaid struct {
	Invoice models.Invoice
}

func (n TeamInvoicePaid) Messages(ctx context.Context, team *models.Team) (notification.Messages, error) {
	link, err := urls.Route(ctx, "invoices.show", n.Invoice.ID)
	if err != nil {
		return notification.Messages{}, err
	}
	amount := slack.Markdownf("$%.2f", float64(n.Invoice.Total)/100)

	return notification.Messages{
		Channels: []any{slack.Message{
			Text: slack.Markdownf("Invoice #%d is paid", n.Invoice.ID),
			Blocks: []slack.Block{
				slack.Section{
					Text:   "Invoice paid.",
					Fields: []slack.Field{{Label: "Amount", Value: amount}},
				},
				slack.Actions{Elements: []slack.Element{
					slack.Button{Label: "View invoice", URL: link},
				}},
			},
		}},
	}, nil
}
```

<!-- The message goes to the team's [Slack route](#notifiables). To set up your Slack app and handle button clicks, check out the [Slack guide](slack.md). -->
메시지는 팀의 [Slack route](#notifiables)로 전송됩니다. Slack 앱 설정과 버튼 클릭 처리는 [Slack guide](slack.md)를 참고하세요.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. For each channel it supports, a notifiable has a `MailAddress`, `SMSNumber`, or `SlackRoute` method that returns its email address, phone number, or [Slack route](slack.md#routing-notifications). Suppose your users table also has a `phone` column, which holds a number in [E.164 form](sms.md#phone-numbers) or is empty, and your teams table has a `slack_channel_id` column: -->
알림 수신 대상은 `*models.User`나 `*models.Team`처럼 알림을 받는 타입입니다. 지원하는 각 채널에 대해 이메일 주소, 전화번호 또는 [Slack route](slack.md#routing-notifications)를 반환하는 `MailAddress`, `SMSNumber`, `SlackRoute` 메서드를 갖습니다. users 테이블에는 [E.164 form](sms.md#phone-numbers)의 번호를 담거나 비어 있는 `phone` 컬럼이 있고, teams 테이블에는 `slack_channel_id` 컬럼이 있다고 가정하겠습니다.

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

func (u User) SMSNumber() string {
	return u.Phone
}

// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- When one of these methods returns its zero value (like an empty phone number), the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email. -->
이 메서드 중 하나가 제로 값(예: 빈 전화번호)을 반환하면, 전송 시 오류 없이 해당 알림 수신 대상의 해당 채널을 건너뜁니다. 전화번호 없이 가입한 사용자도 이메일은 받습니다.

<!-- A notifiable needs a method for every channel its notifications build. If `User` had no `SMSNumber` method, sending `InvoicePaid`, which builds a text message, would panic and name the interface to implement, here `sms.Notifiable`. -->
알림 수신 대상에는 해당 대상의 알림이 메시지를 생성하는 모든 채널에 대한 메서드가 필요합니다. `User`에 `SMSNumber` 메서드가 없다면, 문자 메시지를 생성하는 `InvoicePaid`을 전송할 때 패닉이 발생하며 구현해야 할 인터페이스의 이름(여기서는 `sms.Notifiable`)이 표시됩니다.

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, pass the request, the notification, and its notifiables to `notification.Queue` or `notification.Send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer: -->
알림을 보내려면 요청, 알림, 수신 대상들을 `notification.Queue` 또는 `notification.Send`에 전달하세요. 대부분의 핸들러에서는 HTTP 응답이 외부 프로바이더를 기다리지 않도록 알림을 [queue](#queueing-notifications)에 등록해야 합니다. 다음 핸들러는 청구서를 결제하고 고객에게 알립니다.

```go
// handlers/invoices/pay.go
package invoices

import (
	"go.laravel.com/model"
	"go.laravel.com/notification"
	"go.laravel.com/web"

	"app/models"
	"app/notifications"
)

func Pay(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r)
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, invoice.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Charge the invoice...

	if err := notification.Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Send` delivers the messages immediately and waits for each provider to accept them. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. Both functions take any number of notifiables, and when you have a slice of models from a query (like `[]models.Team`), pass it directly to `notification.QueueAll` or `notification.SendAll`: -->
`Send`는 메시지를 즉시 전달하고 각 프로바이더가 메시지를 수락할 때까지 기다립니다. [command](console.md), 작업 또는 리스너는 `r` 대신 전달받은 `ctx`를 넘깁니다. 두 함수 모두 알림 수신자를 개수 제한 없이 받으며, 쿼리로 가져온 모델 슬라이스(예: `[]models.Team`)가 있다면 `notification.QueueAll` 또는 `notification.SendAll`에 직접 전달하세요:

```go
err := notification.SendAll(ctx, notifications.WeeklySummary{Report: report}, teams)
```

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `Queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. You may delay the messages and choose the queue their jobs go to by starting with `notification.Delay`, `notification.OnQueue`, or `notification.OnConnection`, and chaining the others before `Queue`: -->
`Queue`는 [queue worker](queues.md#running-the-worker)에서 메시지를 보냅니다. 워커는 프로바이더에 실패가 발생하면 각 메시지를 재시도하므로 알림을 큐에 등록하기 전에 워커를 시작하세요. `notification.Delay`, `notification.OnQueue`, `notification.OnConnection` 중 하나로 시작하고 `Queue` 전에 나머지를 연결하면 메시지를 지연하거나 잡을 보낼 큐를 선택할 수 있습니다.

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

<!-- `Queue` builds and renders every message right away, so a template error queues nothing. Then it dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`Queue`는 모든 메시지를 즉시 구성하고 렌더링하므로 템플릿 오류가 있으면 아무것도 큐에 등록하지 않습니다. 그런 다음 [queued mail](mail.md#queueing-mail)과 [queued SMS](sms.md#queueing-messages)처럼 수신 대상과 채널의 조합마다 잡 하나를 디스패치합니다. 사용자 세 명과 채널 두 개라면 잡 여섯 개가 만들어집니다. 문자 메시지가 실패하면 그 문자 메시지만 재시도하고 이메일은 다시 보내지 않습니다.

<!-- Without `OnConnection` and `OnQueue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail). -->
`OnConnection`과 `OnQueue`를 지정하지 않으면 이메일 잡은 `MAIL_QUEUE_CONNECTION`과 `MAIL_QUEUE`를 사용하고, 문자 메시지 잡은 `SMS_QUEUE_CONNECTION`과 `SMS_QUEUE`를 사용하며, Slack 및 패키지 채널 잡은 기본 연결과 큐를 사용합니다. 이메일 잡은 [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail)도 따릅니다.

<!-- If you queue a notification inside a [database transaction](database.md#transactions), passing the transaction's `ctx`, Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved. `Send` doesn't wait for the commit, so queue the notifications you send inside a transaction. -->
[database transaction](database.md#transactions) 안에서 트랜잭션의 `ctx`를 전달하여 알림을 큐에 등록하면 Laravel은 트랜잭션이 커밋될 때까지 잡 디스패치를 기다립니다. 트랜잭션이 롤백되면 대기 중인 알림을 폐기하여 저장되지 않은 변경 사항을 사용자에게 알리지 않습니다. `Send`는 커밋을 기다리지 않으므로 트랜잭션 안에서 보내는 알림은 큐에 등록하세요.

<a name="on-demand-notifications"></a>
<!-- ### On-demand notifications -->
### On-demand notifications

<!-- Sometimes you need to notify someone who isn't one of your models, such as your operations team's mailbox. `notification.Routes` is a notifiable that maps each channel's name to an address on that channel. For example, a [command](console.md) that imports data could tell operations when the import finishes: -->
운영팀의 메일함처럼 모델이 아닌 대상에게 알림을 보내야 할 때도 있습니다. `notification.Routes`는 각 채널의 이름을 그 채널의 주소에 매핑하는 알림 수신 대상입니다. 예를 들어 데이터를 가져오는 [command](console.md)에서 가져오기가 끝나면 운영팀에 알릴 수 있습니다.

```go
ops := notification.Routes{
	"mail":  mail.Addr("ops@example.com", "Operations"),
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

<!-- Use a `mail.Address` for `"mail"`, a phone number string for `"sms"`, and a `slack.Route` for `"slack"`. Laravel skips each channel that the routes don't name. A notification that you send on demand takes `notification.Routes` as its `Messages` argument: -->
`"mail"`에는 `mail.Address`, `"sms"`에는 전화번호 문자열, `"slack"`에는 `slack.Route`를 사용하세요. Laravel은 라우트에 지정되지 않은 채널을 건너뜁니다. 필요에 따라 보내는 알림은 `Messages`의 인수로 `notification.Routes`를 받습니다.

```go
func (n ImportFinished) Messages(ctx context.Context, ops notification.Routes) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Imported %d rows", n.Rows)},
		Channels: []any{slack.Message{Text: slack.Markdownf("Imported %d rows", n.Rows)}},
	}, nil
}
```

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, a notifiable receives a message on every channel that `Messages` fills in for it. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. Because `Messages` receives the notifiable, it can leave a channel's message out for that recipient. For example, suppose your users table has an `sms_alerts` column configured on a settings page: -->
기본적으로 알림 수신 대상은 `Messages`에서 채운 모든 채널로 메시지를 받습니다. 하지만 사용자가 특정 채널을 선택하거나 해제하도록 하거나, 알림 데이터에 따라 사용할 채널을 결정하고 싶을 수 있습니다. `Messages`는 수신 대상을 받으므로 그 대상에 대한 채널 메시지를 생략할 수 있습니다. 예를 들어 users 테이블에 설정 페이지에서 변경하는 `sms_alerts` 컬럼이 있다고 가정하겠습니다.

```go
func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	messages := notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
	}

	if user.SMSAlerts && n.Invoice.Total >= 10_000 {
		text := sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}
		messages.Channels = append(messages.Channels, text)
	}

	return messages, nil
}
```

<!-- In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more. -->
이 예제에서는 모든 사용자가 이메일을 받습니다. 문자 알림을 켠 사용자만 문자 메시지를 받으며, 청구서 금액이 100달러 이상인 경우에만 받습니다.

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, like Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
사용자는 Discord처럼 Laravel에 채널이 없는 곳에서 알림을 받고 싶어 할 수 있습니다. 패키지로 해당 채널을 추가할 수 있으며, 알림은 이메일 및 문자 메시지와 함께 해당 채널의 메시지를 생성합니다.

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, add the channel's message to your notification's `Channels`. Laravel finds the channel by the message's type. For example, suppose a `github.com/example/discord` package provides a channel that sends a `discord.Message` to a webhook URL: -->
패키지 채널로 보내려면 알림의 `Channels`에 해당 채널의 메시지를 추가하세요. Laravel은 메시지 타입으로 채널을 찾습니다. 예를 들어 `github.com/example/discord` 패키지가 웹훅 URL로 `discord.Message`를 보내는 채널을 제공한다고 가정하겠습니다.

```go
func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
		Channels: []any{
			discord.Message{Content: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)},
		},
	}, nil
}
```

<!-- The notifiable implements the package's `discord.Notifiable` interface, whose `DiscordWebhookURL` method returns the webhook URL. Suppose your users table has a nullable `discord_webhook_url` column: -->
알림 수신 대상은 패키지의 `discord.Notifiable` 인터페이스를 구현합니다. 이 인터페이스의 `DiscordWebhookURL` 메서드는 웹훅 URL을 반환합니다. users 테이블에 null을 허용하는 `discord_webhook_url` 컬럼이 있다고 가정하겠습니다.

```go
// models/user.go
func (u User) DiscordWebhookURL() string {
	if u.DiscordWebhook == nil {
		return ""
	}

	return *u.DiscordWebhook
}
```

<!-- As with built-in channels, a user receives the Discord message whenever `DiscordWebhookURL` returns a URL. To let users [choose their channels](#choosing-channels), leave the Discord message out of `Channels` for users who turned it off. -->
기본 채널과 마찬가지로 `DiscordWebhookURL`이 URL을 반환하면 사용자가 Discord 메시지를 받습니다. 사용자가 [choose their channels](#choosing-channels)에서 채널을 선택할 수 있게 하려면 Discord 알림을 끈 사용자의 `Channels`에서 Discord 메시지를 제외하세요.

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route and returns once the provider accepts the message. `notification.NewChannel` builds a channel from these three parts. This is the Discord channel the package would provide, which posts each message with Laravel's [HTTP client](http-client.md): -->
채널에는 이름, 수신 대상이 목적지를 제공하기 위해 구현하는 메서드, 목적지 하나로 메시지 하나를 보내고 프로바이더가 수락하면 반환하는 함수가 있습니다. `notification.NewChannel`은 이 세 요소로 채널을 만듭니다. 다음은 패키지가 제공할 Discord 채널이며 Laravel의 [HTTP client](http-client.md)로 각 메시지를 POST합니다.

```go
// Package discord sends Laravel notifications to Discord webhooks.
package discord

import (
	"context"
	"errors"

	"go.laravel.com/httpclient"
	"go.laravel.com/notification"
)

// Notifiable receives Discord notifications at a webhook URL.
type Notifiable interface {
	DiscordWebhookURL() string
}

// Message is a Discord message.
type Message struct {
	Content string `json:"content"`
}

// Validate checks the message against Discord's limits.
func (m Message) Validate() error {
	if len([]rune(m.Content)) > 2000 {
		return errors.New("a Discord message holds at most 2,000 characters")
	}

	return nil
}

// Channel sends Discord messages to each notifiable's webhook URL.
var Channel = notification.NewChannel("discord", Notifiable.DiscordWebhookURL, send)

func send(ctx context.Context, webhookURL string, message Message) error {
	_, err := httpclient.RedactURL().JSON(message).EnsureSuccessful().Post(ctx, webhookURL)

	return err
}
```

<!-- The send function's argument types become the channel's route and message types. A queued job stores both as JSON, so they must encode to JSON and decode back, as a string and a struct with `json` tags do. The send function receives the worker's or the sender's `ctx`, so it may read configuration and the application's services (for example, an API token). -->
send 함수의 인수 타입이 채널의 라우트 타입과 메시지 타입이 됩니다. 큐에 등록된 잡은 둘 다 JSON으로 저장하므로, 문자열과 `json` 태그가 있는 구조체처럼 JSON으로 인코딩하고 다시 디코딩할 수 있어야 합니다. send 함수는 워커 또는 발신자의 `ctx`를 전달받으므로 설정과 애플리케이션의 서비스(예: API 토큰)를 읽을 수 있습니다.

<!-- When the message type has a `Validate() error` method, as `Message` does, Laravel calls it on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, like Discord's 2,000 characters. -->
메시지 타입에 `Message`처럼 `Validate() error` 메서드가 있으면, Laravel은 알림이 각 메시지를 생성할 때 해당 메서드를 호출합니다. 그러면 프로바이더가 거부할 메시지는 큐 워커가 아니라 메시지를 전송하는 코드와 테스트에서 실패합니다. Discord의 2,000자 제한처럼 프로바이더가 문서에 명시한 제한에 사용하세요.

<!-- When the send function fails, the queued job tries again, unless the error has a `Permanent() bool` method that returns true. The error that `EnsureSuccessful` returns for a deleted webhook's `404` already has that method, so the Discord channel above stops retrying with no code of its own. -->
전송 함수가 실패하면 큐에 넣은 작업은 재시도합니다. 단, 오류에 true를 반환하는 `Permanent() bool` 메서드가 있으면 재시도하지 않습니다. 삭제된 웹훅의 `404`에 대해 `EnsureSuccessful`가 반환하는 오류에는 이미 해당 메서드가 있으므로, 위의 Discord 채널은 별도의 코드 없이 재시도를 중단합니다.

<!-- When you queue a notification for a package channel, Laravel records the channel's name, here `"discord"`, in the queued job so workers know which channel's send function to call. Keep the name the same once your package is in use, so jobs already sitting in the queue continue to run. -->
패키지 채널의 알림을 큐에 등록하면 Laravel은 워커가 호출할 전송 함수를 알 수 있도록 채널 이름을 잡에 기록합니다. 여기서는 `"discord"`입니다. 이미 큐에 있는 잡이 계속 실행되도록 패키지를 사용하기 시작한 뒤에는 이름을 유지하세요.

<!-- The package registers its channel in its `Register` method, and every application that installs the package may then send through it: -->
패키지는 `Register` 메서드에서 채널을 등록하며, 패키지를 설치한 모든 애플리케이션은 해당 채널로 보낼 수 있습니다.

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(Channel)

	return nil
}
```

<!-- If you write a channel inside your own application instead, list it in your application's options in `bootstrap/app.go` (`NotificationChannels: []notification.Channel{discord.Channel}`). The application fails to start when two channels share a name or a message type. -->
대신 자체 애플리케이션 내에 채널을 작성한다면, `bootstrap/app.go`의 애플리케이션 옵션에 해당 채널을 나열하세요(`NotificationChannels: []notification.Channel{discord.Channel}`). 두 채널의 이름이나 메시지 타입이 같으면 애플리케이션이 시작되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application. The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test: -->
대부분의 테스트는 프로바이더가 전달했는지가 아니라 코드가 알림을 보냈는지 확인해야 합니다. `notificationtest.Fake`는 알림을 보내는 대신 기록합니다. 클라이언트를 만든 뒤 `notificationtest.New`에 전달하면 클라이언트의 애플리케이션에 페이크가 설치됩니다. 페이크도 실제 전송과 동일하게 각 메시지를 구성하고 렌더링하며 유효성을 검증하므로 템플릿 오류나 너무 긴 Discord 메시지는 테스트를 실패시킵니다.

```go
package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/notificationtest"

	"app/models"
	"app/notifications"
	"app/tests"
)

func TestPayingAnInvoiceNotifiesTheCustomer(t *testing.T) {
	client := tests.New(t)
	sent := notificationtest.New(client)

	customer := models.User{Name: "Taylor", Email: "taylor@laravel.com"}
	if err := model.Create(client.Context(), &customer); err != nil {
		t.Fatal(err)
	}

	invoice := models.Invoice{UserID: customer.ID, Total: 120_000}
	if err := model.Create(client.Context(), &invoice); err != nil {
		t.Fatal(err)
	}

	client.Post(fmt.Sprintf("/invoices/%d/pay", invoice.ID), nil).AssertRedirectBack()

	sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
		return paid.Notification.Invoice.ID == invoice.ID && paid.Mail != nil
	})
}
```

<!-- The fake records one `notificationtest.Sent` for each notifiable. Its `Notification` field is the original notification, and its `Queued` field tells you whether it was queued rather than sent. You can also inspect the rendered email in its `Mail` field, and extract the mailable that built the email with `Mailable`: -->
페이크는 수신 대상마다 `notificationtest.Sent` 하나를 기록합니다. `Notification` 필드는 원래 알림이며, `Queued` 필드는 즉시 전송했는지 큐에 등록했는지를 나타냅니다. `Mail` 필드에서 렌더링된 이메일을 확인하고 `Mailable`로 이메일을 구성한 메일러블을 추출할 수도 있습니다.

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	if !paid.Queued || paid.Mail == nil {
		return false
	}
	email, ok := paid.Mailable[mails.InvoicePaidEmail]()

	return ok &&
		paid.Mail.Subject == fmt.Sprintf("Invoice #%d is paid", invoice.ID) &&
		email.Name == customer.Name
})
```

<!-- `Mail` is `nil` when the notifiable received no email. For every other channel, `Message` returns the message the notifiable received, and `false` when the channel was skipped. For example, Taylor above has no phone number, so no text message was sent. For a customer with one, check the text: -->
수신 대상이 이메일을 받지 않았다면 `Mail`은 `nil`입니다. 다른 모든 채널에서는 `Message`가 수신 대상이 받은 메시지를 반환하며 채널을 건너뛰었다면 `false`를 반환합니다. 예를 들어 위의 Taylor는 전화번호가 없으므로 문자 메시지를 보내지 않았습니다. 전화번호가 있는 고객은 다음과 같이 본문을 확인하세요.

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := paid.Message[sms.Text]()

	return ok && strings.Contains(text.Body, "Thanks!")
})
```

<!-- To inspect a Slack or package channel message, call `Message` with that message's type as well: -->
Slack이나 패키지 채널의 메시지를 확인할 때도 해당 메시지 타입으로 `Message`를 호출하세요.

```go
sent.AssertSentTo(&team, func(paid notificationtest.Sent[notifications.TeamInvoicePaid]) bool {
	message, ok := paid.Message[slack.Message]()

	return ok && strings.Contains(string(message.Text), fmt.Sprintf("Invoice #%d", invoice.ID))
})

sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	message, ok := paid.Message[discord.Message]()

	return ok && strings.Contains(message.Content, fmt.Sprintf("Invoice #%d", invoice.ID))
})
```

<!-- The fake's assertions take the notification's type. `AssertSent` and `AssertSentTo` also take optional functions that receive each `notificationtest.Sent`, and when you pass one, Go infers the type from it, as the examples above do. Without one, name the type: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`. The fake has these assertions: -->
페이크의 검증 메서드는 알림의 타입을 받습니다. `AssertSent`와 `AssertSentTo`는 각 `notificationtest.Sent`를 받는 함수도 선택적으로 받으며, 함수를 전달하면 위 예제처럼 Go가 해당 함수에서 타입을 추론합니다. 함수를 전달하지 않으면 타입을 명시하세요: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`. 페이크는 다음 검증 메서드를 제공합니다:

<!--
| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A notification of type `T` was sent or queued at least once, and matches when you pass `match` |
| `AssertSentTo[T](notifiable, match...)` | A notification of type `T` was sent or queued to this notifiable, and matches when you pass `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent or queued |
| `AssertNothingSent()` | No notification was sent or queued |
| `Sent[T]()` | Each `notificationtest.Sent` of type `T` with its notification, in order |
-->
| 메서드 | 검증 또는 반환 내용 |
| --- | --- |
| `AssertSent[T](match...)` | `T` 타입의 알림이 한 번 이상 전송되었거나 큐에 추가되었으며, `match`를 전달하면 해당 조건과 일치함 |
| `AssertSentTo[T](notifiable, match...)` | `T` 타입의 알림이 이 알림 수신 대상에게 전송되었거나 큐에 추가되었으며, `match`를 전달하면 해당 조건과 일치함 |
| `AssertNotSentTo[T](notifiable)` | 이 알림 수신 대상에게 `T` 타입의 알림이 전송되거나 큐에 추가되지 않았음 |
| `AssertSentTimes[T](count)` | `T` 타입의 알림이 정확히 `count`개의 알림 수신 대상에 도달했는지 확인 |
| `AssertNotSent[T]()` | `T` 타입의 알림이 전송되거나 큐에 추가되지 않았는지 확인 |
| `AssertNothingSent()` | 알림이 전송되지도 큐에 추가되지도 않았음 |
| `Sent[T]()` | `T` 타입의 각 `notificationtest.Sent`을 해당 알림과 함께 순서대로 반환 |

<!-- The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. It records a queued notification in place of queueing it, so the test needs no worker, and a notification queued inside a transaction is recorded when the transaction commits. Use the `Queued` field to tell sent and queued notifications apart. -->
페이크는 주소와 목적지로 수신 대상을 구분하므로 테스트의 `customer`는 핸들러가 불러온 사용자와 일치합니다. 알림을 실제 큐에 등록하지 않고 기록하므로 테스트에 워커가 필요하지 않습니다. 트랜잭션 안에서 큐에 등록한 알림은 트랜잭션이 커밋될 때 기록합니다. 즉시 전송한 알림과 큐에 등록한 알림은 `Queued` 필드로 구분하세요.

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](sms.md#testing). Without it, those fakes record notification messages alongside your other email and text messages. -->
알림 페이크가 활성화되어 있는 동안 알림은 [mail fake](mail.md#testing)나 [SMS fake](sms.md#testing)에 도달하지 않습니다. 알림 페이크가 없으면 메일과 SMS 페이크가 다른 이메일 및 문자 메시지와 함께 알림 메시지도 기록합니다.
