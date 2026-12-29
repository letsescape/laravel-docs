<!-- # Notifications -->
# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [On-demand notifications](#on-demand-notifications)
- [Choosing channels for each notifiable](#choosing-channels)
- [Mail notifications](#mail-notifications)
- [SMS notifications](#sms-notifications)
    - [Configuring Telnyx](#configuring-telnyx)
    - [Sending a text without a notification](#sending-a-text-without-a-notification)
- [Slack notifications](#slack-notifications)
    - [Setting up a Slack app](#setting-up-a-slack-app)
    - [Routing Slack notifications](#routing-slack-notifications)
    - [Writing Slack messages](#writing-slack-messages)
    - [Buttons and menus](#buttons-and-menus)
    - [Posting to your users' workspaces](#posting-to-your-users-workspaces)
- [Package channels](#package-channels)
    - [Sending through a package channel](#sending-through-a-package-channel)
    - [Writing a channel](#writing-a-channel)
- [Testing](#testing)
    - [Mail notifications](#testing-mail-notifications)
    - [SMS notifications](#testing-sms-notifications)
    - [Slack notifications](#testing-slack-notifications)
    - [Package channels](#testing-package-channels)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify. -->
고객이 청구서 대금을 결제하면 이메일을 보내고, 문자 메시지를 보내고, 해당 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 해당 이벤트를 한 번 정의하고 채널별 메시지를 생성하며, Laravel은 지정한 모든 사용자나 팀에 이 메시지를 전달합니다.

<!-- Laravel delivers notifications over [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications), and [package channels](#package-channels) like Discord. The first half of this guide covers what every notification has in common. The sections after it cover each channel's setup and messages, so you may read only the ones you use. -->
Laravel은 [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications) 및 Discord 같은 [package channels](#package-channels)을 통해 알림을 전달합니다. 이 가이드의 전반부에서는 모든 알림의 공통 사항을 다룹니다. 이후 섹션에서는 각 채널의 설정과 메시지를 다루므로 사용하는 채널만 읽어도 됩니다.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (like an order receipt), send a [mailable](mail.md) directly. -->
알림은 짧고 정보를 전달하는 내용으로 작성하세요. 자체 레이아웃과 첨부 파일이 있는 이메일 한 통(예: 주문 영수증)을 보내려면 [mailable](mail.md)을 직접 보내세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a type that holds the data its messages need. Its `Messages` method returns a `notification.Messages`, which holds the email in its `Mail` field and the messages for every other channel (a text message, for example) in its `Channels` field. You may keep your notifications in a package like `app/notifications`, one file for each. -->
알림은 메시지에 필요한 데이터를 담는 타입입니다. 알림의 `Messages` 메서드는 `notification.Messages`을 반환하며, 이 값은 `Mail` 필드에 이메일을, `Channels` 필드에 다른 모든 채널의 메시지(예: 문자 메시지)를 담습니다. 알림은 `app/notifications` 같은 패키지에 각각 별도의 파일로 보관할 수 있습니다.

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid: -->
예를 들어 애플리케이션에 `Invoice` [model](models.md)과 `InvoicePaidEmail` [mailable](#mail-notifications)이 있다고 가정해 보겠습니다. 다음 알림은 사용자의 청구서가 결제되면 사용자에게 알려줍니다:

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

<!-- The method's second argument is the notifiable that receives the messages, here a `*models.User`, and its type decides who the notification can go to. To send the same news to teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-notifications) does. -->
이 메서드의 두 번째 인수는 메시지를 받는 알림 수신 대상이며, 여기서는 `*models.User`입니다. 이 인수의 타입에 따라 알림을 보낼 수 있는 대상이 결정됩니다. 팀에도 같은 소식을 보내려면 [Slack example](#slack-notifications)처럼 `Messages` 메서드가 `*models.Team`을 받는 두 번째 알림 타입을 작성합니다.

<!-- Laravel calls `Messages` once for each notifiable, in the handler or job that sends the notification, before it sends anything. Use its `ctx` to build URLs or read your configuration. Load the models you need before you send the notification, and give the notification a field for each one, because a query in `Messages` runs again for every notifiable. If `Messages` returns an error, the send stops before any message goes out. -->
Laravel은 알림을 보내는 핸들러나 잡에서 메시지를 전송하기 전에 알림 수신 대상마다 `Messages`를 한 번씩 호출합니다. URL을 생성하거나 설정을 읽을 때는 해당 `ctx`를 사용합니다. 알림을 보내기 전에 필요한 모델을 로드하고 각 모델에 해당하는 필드를 알림에 추가합니다. `Messages`의 쿼리는 알림 수신 대상마다 다시 실행되기 때문입니다. `Messages`가 오류를 반환하면 메시지가 전송되기 전에 발송이 중단됩니다.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. For each channel it supports, a notifiable has a `MailAddress`, `SMSNumber`, or `SlackRoute` method that returns its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table also has a `phone` column, which is empty for users without a [phone number](#phone-numbers): -->
알림 수신 대상은 `*models.User`나 `*models.Team`처럼 알림을 받는 타입입니다. 알림 수신 대상에는 지원하는 각 채널에 대해 이메일 주소, 전화번호 또는 [Slack route](#routing-slack-notifications)를 반환하는 `MailAddress`, `SMSNumber` 또는 `SlackRoute` 메서드가 있습니다. 사용자 테이블에 `phone` 컬럼도 있으며, [phone number](#phone-numbers)가 없는 사용자는 이 컬럼이 비어 있다고 가정해 보겠습니다:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

func (u User) SMSNumber() string {
	return u.Phone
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

<!-- `Queue` builds and renders every message right away, so a template error queues nothing. Then it dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`Queue`는 모든 메시지를 즉시 빌드하고 렌더링하므로 템플릿 오류가 발생하면 아무것도 큐에 넣지 않습니다. 그런 다음 [queued mail](mail.md#queueing-mail)처럼 알림 수신 대상과 채널마다 잡을 하나씩 디스패치합니다. 사용자 세 명과 채널 두 개에는 잡 여섯 개가 생성되며, 문자 메시지 전송에 실패하면 해당 문자 메시지만 재시도하고 이메일은 재시도하지 않습니다.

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

<a name="mail-notifications"></a>
<!-- ## Mail notifications -->
## Mail notifications

<!-- Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `Mail` field of `notification.Messages` holds the email that one notifiable receives. It may be a [mailable](mail.md#writing-mailables) of your own or a `mail.Message`, which is a mailable too. `InvoicePaidEmail` is a mailable that renders `resources/views/mails/invoice-paid.html` with its `Name` and `InvoiceID`: -->
알림 이메일은 [Mail](mail.md#configuration) 가이드에서 설정한 메일러를 통해 발송됩니다. `notification.Messages`의 `Mail` 필드에는 알림 수신 대상 한 명이 받는 이메일이 담깁니다. 이 이메일은 직접 만든 [mailable](mail.md#writing-mailables) 또는 마찬가지로 mailable인 `mail.Message`일 수 있습니다. `InvoicePaidEmail`은 자신의 `Name`과 `InvoiceID`로 `resources/views/mails/invoice-paid.html`을 렌더링하는 mailable입니다:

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

<!-- Laravel automatically addresses the email to the notifiable's [mail address](#notifiables), so the mailable doesn't name a recipient. To learn more about views, subjects, and attachments, see [writing mailables](mail.md#writing-mailables). -->
Laravel이 알림 수신 대상의 [mail address](#notifiables)로 이메일을 자동 발송하므로 mailable에는 수신자를 지정하지 않습니다. 뷰, 제목, 첨부 파일에 관한 자세한 내용은 [writing mailables](mail.md#writing-mailables)을 참고하세요.

<a name="sms-notifications"></a>
<!-- ## SMS notifications -->
## SMS notifications

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
문자 메시지는 이메일을 확인하지 않는 사용자에게도 도달하므로 로그인 코드와 긴급 알림에 적합합니다. Laravel은 프로덕션 환경에서는 [Telnyx](https://telnyx.com)를 통해 문자 메시지를 보내고, 개발 환경에서는 로그에 기록합니다.

<!-- A text message is an `sms.Text` in the notification's `Channels`. Laravel sends its `Body` from your `SMS_FROM` number. To send from another number, set the text's `From`: -->
문자 메시지는 알림의 `Channels`에 넣는 `sms.Text`입니다. Laravel은 `SMS_FROM` 번호에서 `Body`를 보냅니다. 다른 번호에서 보내려면 문자 메시지의 `From`을 설정하세요.

```go
sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID), From: "+15555550199"}
```

<!-- Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters. -->
문자 메시지는 짧게 작성하세요. Telnyx는 긴 메시지를 여러 세그먼트로 나누고 각각에 대해 요금을 청구합니다. 한 세그먼트에는 160자를 담을 수 있으며, 이모지나 기타 특수 문자가 포함된 경우에는 70자를 담을 수 있습니다.

<a name="configuring-telnyx"></a>
<!-- ### Configuring Telnyx -->
### Configuring Telnyx

<!-- New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS: -->
새 애플리케이션은 문자 메시지를 로그에 기록하므로 실수로 다른 사람에게 문자를 보낼 수 없습니다. 로그에는 각 수신자가 표시되지만 메시지는 표시되지 않습니다. 개발 중에 메시지를 읽으려면 SMS의 로그 레벨을 높이세요:

```ini
LOG_LEVEL=info,sms=debug
```

<!-- To send real text messages, create an API key in the Telnyx portal, then select the `telnyx` sender: -->
실제 문자 메시지를 보내려면 Telnyx 포털에서 API 키를 생성한 다음 `telnyx` 발신자를 선택하세요:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyx는 메시지를 보내는 번호를 알아야 하므로 `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID` 또는 둘 다 설정하세요. 메시징 프로필만 설정하면 Telnyx가 프로필의 번호 풀에서 번호를 선택합니다.

<!-- A send succeeds once Telnyx accepts the message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the Telnyx portal, not in an error from Laravel. -->
Telnyx가 메시지를 수락하면 전송은 성공한 것이지만, 통신사가 전달을 거부할 수도 있습니다. 예를 들어 미국 통신사들은 10DLC에 등록되지 않은 번호에서 보낸 메시지를 차단합니다. 이러한 실패는 Laravel의 오류가 아니라 Telnyx 포털에서 확인할 수 있습니다.

<a name="phone-numbers"></a>
<!-- #### Phone numbers -->
#### Phone numbers

<!-- When you store your users' phone numbers, be sure to include the `+` and country code, as in `+15555550123`. Without them, Laravel can't tell which country a number belongs to, and the message will fail to send. Don't worry about how the rest of the number is formatted, though. Something like `+1 (555) 555-0123` works just fine. -->
사용자의 전화번호를 저장할 때는 `+15555550123`처럼 `+`와 국가 코드를 반드시 포함하세요. 이들이 없으면 Laravel이 해당 번호가 어느 국가에 속하는지 알 수 없어 메시지 전송에 실패합니다. 다만 나머지 번호의 형식은 신경 쓰지 않아도 됩니다. `+1 (555) 555-0123`와 같은 형식도 잘 작동합니다.

<!-- When a user saves their number, `sms.Normalize` returns it in the format you should store, or an error if it isn't valid. Use the error to tell the user what to fix: -->
사용자가 전화번호를 저장하면 `sms.Normalize`는 저장해야 할 형식으로 번호를 반환하며, 번호가 유효하지 않으면 오류를 반환합니다. 이 오류를 사용해 사용자에게 수정할 부분을 알려 주세요:

```go
phone, err := sms.Normalize(form.Phone)
if err != nil {
	return web.Invalid(
		"phone",
		"Enter your phone number with its country code, such as +1 555 555 0123.",
	)
}
```

<a name="sending-a-text-without-a-notification"></a>
<!-- ### Sending a text without a notification -->
### Sending a text without a notification

<!-- Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms.To`, then call `Send` or `Queue`: -->
항상 하나의 전화번호로만 전송되는 로그인 코드처럼 알림이 필요 없는 문자 메시지도 있습니다. `sms.To`에 번호를 전달한 다음 `Send` 또는 `Queue`를 호출하세요:

```go
err := sms.To("+15555550123").Send(r, "Your sign-in code is 913642.")

err = sms.To("+15555550123").Queue(r, "Your order shipped.")
```

<!-- A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
큐에 추가된 문자 메시지는 애플리케이션 키로 암호화되므로 로그인 코드를 큐에 추가할 수 있습니다. 모든 잡과 마찬가지로 현재 [database transaction](queues.md#jobs-and-database-transactions)이 커밋될 때까지 기다리며, 롤백되면 폐기됩니다. 재시도할 때마다 Telnyx에 동일한 멱등성 키를 전송하므로 고객에게 문자 메시지가 두 번 발송되지 않습니다.

<!-- To send from a second Telnyx account or messaging profile, add a named sender in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
두 번째 Telnyx 계정이나 메시징 프로필에서 전송하려면 `bootstrap/app.go`에 있는 옵션의 [`Configure` function](configuration.md#changing-laravels-configuration)에 이름이 지정된 발신자를 추가합니다:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.SMS.Senders = map[string]config.Telnyx{
		"alerts": {
			Key:                env.String("TELNYX_ALERTS_KEY"),
			MessagingProfileID: "40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61",
			From:               "+15555550150",
		},
	}
}
```

<!-- A sender's `From` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when empty. Setting a number on the message itself overrides both. -->
발신자의 `From` 번호는 해당 발신자의 메시지에서 `SMS_FROM`을 대체하며, 비어 있으면 `SMS_FROM`을 사용합니다. 메시지 자체에 번호를 설정하면 두 설정보다 우선합니다.

<!-- Then name the sender when you send a text. In a notification, set the `Sender` field of its `sms.Text` instead: -->
그런 다음 문자 메시지를 보낼 때 발신자 이름을 지정합니다. 알림에서는 대신 해당 `sms.Text`의 `Sender` 필드를 설정합니다:

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<!-- In your tests, `smstest.New` installs a fake that records these texts instead of sending them: -->
테스트에서 `smstest.New`는 문자 메시지를 전송하는 대신 기록하는 페이크를 설치합니다:

```go
texts := smstest.New(client)

client.Post(fmt.Sprintf("/orders/%d/ship", order.ID), nil).AssertRedirectBack()

texts.AssertSent(func(message sms.Message) bool {
	return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
})
```

<!-- For texts that you queue, use `AssertQueued` instead. To check that nothing was sent or queued, use `AssertNothingSent`. -->
큐에 추가하는 문자 메시지에는 대신 `AssertQueued`를 사용합니다. 전송되거나 큐에 추가된 메시지가 없는지 확인하려면 `AssertNothingSent`를 사용합니다.

<a name="slack-notifications"></a>
<!-- ## Slack notifications -->
## Slack notifications

<!-- Many teams already watch Slack for deploys, payments, and operational alerts, which makes it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that run your application's code when someone clicks them (for example, refunding an invoice from a payment alert). -->
많은 팀이 이미 Slack에서 배포, 결제, 운영 알림을 확인하므로 Slack은 알림을 전달하기에 적합합니다. Laravel은 알림을 섹션, 필드, 이미지와 대화형 버튼이 포함된 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 전송합니다. 이 버튼을 클릭하면 애플리케이션 코드가 실행됩니다. 예를 들어 결제 알림에서 청구서를 환불할 수 있습니다.

<!-- A Slack message is a `slack.Message` in the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `*models.Team`: -->
Slack 메시지는 알림의 `Channels`에 있는 `slack.Message`입니다. Slack 메시지는 보통 한 사용자보다 팀 채널로 전송하므로, 이 예제에서는 `*models.Team`에 알림을 보냅니다:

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

<!-- Before you send it, [set up a Slack app](#setting-up-a-slack-app) and tell Laravel [which channel each team uses](#routing-slack-notifications). -->
보내기 전에 Slack 앱을 설정하고([set up a Slack app](#setting-up-a-slack-app)) 각 팀이 사용하는 채널([which channel each team uses](#routing-slack-notifications))을 Laravel에 알려줍니다.

<a name="setting-up-a-slack-app"></a>
<!-- ### Setting up a Slack app -->
### Setting up a Slack app

<!-- The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (like alerts for your team): -->
Slack 앱은 메시지를 게시하는 봇이며, 해당 토큰은 `SLACK_BOT_TOKEN`에 입력합니다. 자체 워크스페이스에 게시하려면(예: 팀을 위한 알림):

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)를 열고 **Create New App**을 선택한 다음 **From scratch**를 선택합니다. 앱 이름을 지정하고 워크스페이스를 선택합니다.
2. **OAuth & Permissions**를 엽니다. **Bot Token Scopes**에서 `chat:write`를 추가합니다.
3. **Install to Workspace**를 선택한 다음 **Allow**를 선택합니다.
4. `xoxb-`로 시작하는 **Bot User OAuth Token**을 `SLACK_BOT_TOKEN`에 복사합니다.
5. 앱이 게시할 각 채널에서 `/invite @YourApp`를 입력하여 앱을 초대합니다.

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
초대 없이 모든 공개 채널에 게시하려면 `chat:write.public` 스코프도 추가합니다. 비공개 채널에는 항상 초대가 필요합니다.

<!-- When your messages include buttons or menus, also set `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead. -->
메시지에 버튼이나 메뉴가 포함된 경우 상호작용을 수신하려면([receiving interactions](#receiving-interactions)) `SLACK_SIGNING_SECRET`도 설정합니다. 고객의 워크스페이스에만 게시하는 경우에는 `SLACK_BOT_TOKEN`를 설정하지 않고 대신 사용자 워크스페이스에 게시하는 방법([posting to your users' workspaces](#posting-to-your-users-workspaces))을 따릅니다.

<a name="routing-slack-notifications"></a>
<!-- ### Routing Slack notifications -->
### Routing Slack notifications

<!-- A notifiable's `SlackRoute` method returns a `slack.Route`, which says where its Slack messages go. Suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
알림 대상의 `SlackRoute` 메서드는 Slack 메시지의 전송 위치를 지정하는 `slack.Route`를 반환합니다. teams 테이블에 `slack_channel_id` 컬럼이 있으며, 채널을 선택하지 않은 팀의 경우 이 컬럼이 비어 있다고 가정합니다.

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- A route's `Channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID (like `U0123ABCDEF`) posts to that user's direct messages with your app once you turn on the **Messages Tab** under **App Home** in your Slack app's settings. -->
라우트의 `Channel`에는 채널 ID(`C0123ABCDEF`) 또는 이름(`#ops`)을 지정합니다. 채널 이름이 바뀐 후에도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack의 채널 세부 정보 하단에서 확인할 수 있습니다. Slack 앱 설정의 **App Home**에서 **Messages Tab**을 켜면 사용자 ID(예: `U0123ABCDEF`)를 사용하여 해당 사용자와 앱 간의 다이렉트 메시지에 게시합니다.

<!-- If you don't want to manage a bot token, set the route's `Webhook` to the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon. -->
봇 토큰을 관리하고 싶지 않다면 대신 라우트의 `Webhook`을 Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) URL로 설정합니다. 그러면 고객이 알림 설정에 웹훅 URL을 붙여 넣을 수 있습니다. 각 웹훅은 생성할 때 선택한 하나의 채널에 게시하며, 항상 앱의 이름과 아이콘을 사용합니다.

<a name="writing-slack-messages"></a>
<!-- ### Writing Slack messages -->
### Writing Slack messages

<!-- Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks: -->
모든 메시지는 일반 텍스트로 시작합니다. 메시지에 블록도 있으면 Slack은 데스크톱 및 모바일 알림에 이 텍스트를 표시하고 스크린 리더에도 전달하므로, 텍스트는 블록과 같은 내용을 담아야 합니다:

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="blocks"></a>
<!-- #### Blocks -->
#### Blocks

<!-- A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath: -->
간단한 알림에는 텍스트 한 줄이면 충분하지만, 좀 더 구조적인 구성이 필요한 메시지도 있습니다. Slack 메시지는 헤더, 섹션, 이미지, 버튼 행과 같은 요소인 블록으로 구성할 수 있습니다. 예를 들어 결제된 인보이스에 관한 메시지에는 금액과 요금제를 나란히 표시하고 그 아래에 인보이스를 볼 수 있는 버튼을 배치할 수 있습니다:

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- To add blocks to a message, list them in its `Blocks`. Slack displays them from top to bottom, in the order you list them: -->
메시지에 블록을 추가하려면 `Blocks`에 블록을 나열합니다. Slack은 나열된 순서대로 위에서 아래로 블록을 표시합니다:

```go
message := slack.Message{
	Text: "Invoice #42 was paid",
	Blocks: []slack.Block{
		slack.Header{Text: "Invoice paid"},
		slack.Section{
			Text: "Taylor paid invoice *#42*.",
			Fields: []slack.Field{
				{Label: "Amount", Value: "$1,200"},
				{Label: "Plan", Value: "Pro"},
			},
			Accessory: slack.Image{URL: "https://example.com/avatars/taylor.png", AltText: "Taylor"},
		},
		slack.Divider{},
		slack.Image{URL: "https://example.com/charts/revenue.png", AltText: "Revenue this month"},
		slack.Actions{Elements: []slack.Element{
			slack.Button{
				Label: "View invoice",
				URL:   "https://example.com/invoices/42",
				Style: slack.Primary,
			},
			slack.Button{Label: "Billing", URL: "https://example.com/billing"},
		}},
		slack.Context{Elements: []slack.ContextElement{slack.Markdown("Sent by Example")}},
	},
}
```

<!--
| Block | Adds |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten two-column fields, and a single accessory (a button, menu, or image) |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, like a `slack.Image` beside `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks), written as Slack's JSON, for blocks without a type here, like `rich_text` |
-->
| 블록 | 추가하는 내용 |
| --- | --- |
| `slack.Header` | 크고 굵은 일반 텍스트 |
| `slack.Section` | Markdown 텍스트, 두 컬럼으로 구성된 필드 최대 열 개, 액세서리 하나(버튼, 메뉴 또는 이미지) |
| `slack.Divider` | 블록 사이의 구분선 |
| `slack.Image` | 이미지 |
| `slack.Actions` | 나란히 배치된 버튼과 메뉴 |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")` 옆의 `slack.Image`과 같은 작은 텍스트와 이미지 |
| `slack.JSONBlock` | `rich_text`처럼 여기에 타입이 없는 블록을 위한, Slack의 JSON으로 작성된 임의의 [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks) |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs an [interactive action](#writing-actions). Set `Style: slack.Primary` for a green button or `slack.Danger` for a red button, and `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` to require confirmation before the action runs. -->
`URL`이 있는 `slack.Button`은 URL을 열고, `Action`이 있는 버튼은 인터랙티브 액션([interactive action](#writing-actions))을 실행합니다. 초록색 버튼을 만들려면 `Style: slack.Primary`를, 빨간색 버튼을 만들려면 `slack.Danger`를 설정하고, 액션을 실행하기 전에 확인을 요구하려면 `Confirm: &slack.Confirm{Text: "Refund $1,200?"}`를 설정합니다.

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print the link that `message.BuilderURL()` returns, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> 메시지를 디자인하면서 레이아웃을 확인하려면 `message.BuilderURL()`이 반환하는 링크를 출력합니다. 이 링크를 열면 블록이 미리 로드된 Slack의 Block Kit Builder가 열립니다.

<a name="text-and-escaping"></a>
<!-- #### Text and escaping -->
#### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write in your code may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`를 마크업으로 해석합니다. 예를 들어 `<!channel>`은 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. 메시지의 텍스트, 섹션의 텍스트, 섹션의 필드는 `slack.Markdown`이며 Laravel은 이를 그대로 전송하므로, 코드에 작성하는 텍스트에는 `*bold*`, `_italic_`, `` `code` ``과 같은 Slack 서식을 사용할 수 있습니다.

<!-- Text from anywhere else (like a customer's name) must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `slack.Markdown` field, so build the markdown with these functions: -->
그 밖의 모든 곳에서 가져온 텍스트(예: 고객 이름)는 이스케이프해야 합니다. 그래야 이름을 `<!channel>`로 지정한 고객이 채널 전체에 알림을 보낼 수 없습니다. Go에서는 `string` 변수를 `slack.Markdown` 필드에 넣을 수 없으므로 다음 함수로 마크다운을 구성합니다:

<!--
| Function | Returns |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Mention(userID)` | A mention that notifies the user (for example, `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf`처럼 포맷되며, 각 인수가 `slack.Markdown`이 아닌 한 이스케이프하는 Markdown |
| `slack.Escape(text)` | `&`, `<`, `>`를 이스케이프한 텍스트 |
| `slack.Mention(userID)` | 사용자에게 알림을 보내는 멘션(예: `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | 레이블을 이스케이프한 링크 |
| `slack.Date(t)` | 각 독자에게 자신의 시간대로 표시되는 날짜와 시간 |

<!-- Combine them with `Markdownf`, which leaves each one as it is because it's already `slack.Markdown`: -->
`Markdownf`로 조합합니다. 각각 이미 `slack.Markdown`이므로 그대로 유지됩니다:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own like `<!here>`, convert a constant: `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>` 같은 마크업을 직접 전송하려면 상수를 변환합니다: `slack.Markdown("<!here> The deploy failed.")`. 사용자가 작성한 텍스트는 절대 변환하지 마세요.

<a name="message-options"></a>
<!-- #### Message options -->
#### Message options

<!-- Beyond blocks, a message has fields for threading and link previews: set `Thread` to a message's timestamp to reply inside its thread, `ReplyBroadcast` to also show the reply in the channel, and `HideLinkPreviews` or `HideMediaPreviews` to turn off Slack's automatic previews. -->
메시지에는 블록 외에도 스레드와 링크 미리보기를 위한 필드가 있습니다. 스레드 안에 답글을 달려면 `Thread`를 메시지의 타임스탬프로 설정하고, 답글을 채널에도 표시하려면 `ReplyBroadcast`을 설정합니다. Slack의 자동 미리보기를 끄려면 `HideLinkPreviews` 또는 `HideMediaPreviews`를 설정합니다.

<!-- To post under another name or icon (for example, a "Deploy bot" with a rocket), set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them: -->
다른 이름이나 아이콘으로 게시하려면(예: 로켓 아이콘이 있는 "Deploy bot") `Username`와 `IconEmoji` 또는 `IconURL`을 설정합니다. 이 필드에는 `chat:write.customize` 스코프가 필요하며, 웹훅은 이 필드를 무시합니다:

```go
message := slack.Message{
	Text:             "Deploy finished.",
	Thread:           "1700000000.000100",
	HideLinkPreviews: true,
	Username:         "Deploy bot",
	IconEmoji:        ":rocket:",
}
```

<!-- Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too. -->
Slack은 섹션당 블록 50개, 텍스트 3,000자 등 메시지 크기를 제한합니다. Laravel은 메시지를 전송하기 전에 이러한 제한을 확인하므로, 너무 큰 메시지는 테스트에서도 실패합니다.

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel` 같은 Slack 오류와 함께 전송이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ### Buttons and menus -->
### Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
일부 메시지는 **Refund** 버튼이 있는 결제 알림이나 우선순위를 설정하는 메뉴가 있는 사고 알림처럼 응답을 요청합니다. 사용자가 버튼을 클릭하거나 메뉴에서 항목을 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack이 요청에 서명했는지 확인한 다음 버튼의 액션을 실행합니다. 이 액션은 메시지를 업데이트하거나 클릭한 사용자에게 응답할 수 있습니다.

<a name="receiving-interactions"></a>
<!-- #### Receiving interactions -->
#### Receiving interactions

<!-- You only need an interaction endpoint if your messages include buttons with an `Action` or menus. If you only send one-way notifications or buttons with a `URL`, you may skip this setup. -->
메시지에 `Action`이 있는 버튼이나 메뉴가 포함된 경우에만 인터랙션 엔드포인트가 필요합니다. 단방향 알림이나 `URL`이 있는 버튼만 전송한다면 이 설정을 건너뛰어도 됩니다.

<!--
1. Mount `slack.Interactions` in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, for example `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. CSRF 보호를 건너뛰는 라우트가 정의된 `routes/api.go`에 `slack.Interactions`를 마운트합니다:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켭니다. **Request URL**을 라우트의 URL로 설정합니다. 예를 들어 `https://example.com/api/slack/interactions`를 사용합니다. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끕니다. `slack.Interactions`는 HTTP로 요청을 받기 때문입니다.
3. **Basic Information**에서 **Signing Secret**을 복사하여 `SLACK_SIGNING_SECRET`에 넣습니다.

<!-- Slack expects a response within three seconds, so `slack.Interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to run actions during the request. -->
Slack은 3초 이내에 응답을 기대하므로 `slack.Interactions`는 각 액션을 큐에 넣고 즉시 응답합니다. 큐 워커를 실행하거나([Run a queue worker](queues.md#running-the-worker)), 개발 환경에서 `QUEUE_CONNECTION=sync`로 설정하여 요청 중에 액션을 실행합니다.

<a name="writing-actions"></a>
<!-- #### Writing actions -->
#### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. You may define an action beside the notification that renders its button, or group your actions in an `actions` package as your application grows. -->
액션은 필드가 자신의 데이터인 타입입니다. `Handle` 메서드는 `ctx`와 `*slack.Interaction`를 받습니다. 버튼을 렌더링하는 알림 옆에 액션을 정의하거나, 애플리케이션이 커짐에 따라 `actions` 패키지에 액션을 모을 수 있습니다.

<!-- For example, suppose your users table has `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
예를 들어 users 테이블에 `slack_id`와 `is_admin` 컬럼이 있고 invoices 테이블에 nullable `refunded_at` 컬럼이 있다고 가정합니다. 이 액션은 관리자가 버튼을 클릭하면 청구서를 환불합니다:

```go
// actions/refund.go
package actions

import (
	"context"
	"database/sql"
	"errors"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"

	"app/models"
)

type Refund struct {
	InvoiceID int64 `json:"invoice_id"`
}

func (a Refund) Handle(ctx context.Context, interaction *slack.Interaction) error {
	user, err := model.Query[models.User]().WhereEq("slack_id", interaction.UserID).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return interaction.Reply(ctx, slack.Message{
			Text: "Connect your Slack account to refund invoices.",
		})
	}
	if err != nil {
		return err
	}

	if !user.IsAdmin {
		return interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
	}

	_, err = db.Table("invoices").
		WhereEq("id", a.InvoiceID).
		Update(ctx, db.Values{"refunded_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	text := slack.Markdownf("Invoice #%d refunded by %s", a.InvoiceID, slack.Mention(interaction.UserID))

	return interaction.Update(ctx, slack.Message{Text: text})
}
```

<!-- List a value of each action type in your application's options, in `bootstrap/app.go`, so the queue worker can find an action when Slack sends it back. A click on an action type that isn't listed does nothing: -->
Slack이 액션을 다시 보낼 때 큐 워커가 해당 액션을 찾을 수 있도록 `bootstrap/app.go`의 애플리케이션 옵션에 각 액션 타입의 값을 나열합니다. 목록에 없는 액션 타입을 클릭해도 아무 일도 일어나지 않습니다:

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
버튼에 액션을 넣으면 Slack이 클릭할 때마다 해당 액션을 다시 보냅니다:

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- `Handle` returns an `error`, which fails the action's job as an error fails any other job. -->
`Handle`는 `error`를 반환하며, 다른 잡에서와 마찬가지로 오류가 발생하면 액션의 잡이 실패합니다.

<!-- The message stores the action's fields as JSON, so keep them to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지는 액션의 필드를 JSON으로 저장하므로 필드에는 ID만 보관하고 나머지는 `Handle`에서 불러옵니다. Slack이 각 요청에 서명하므로 아무도 필드를 변경할 수 없지만, 메시지를 볼 수 있는 사람은 누구나 버튼을 클릭할 수 있습니다. 위의 `Refund`처럼 `Handle`에서 클릭한 사람이 해당 액션을 수행할 권한이 있는지 항상 확인합니다.

<!-- Because actions run as [queued jobs](queues.md), an action may have the same `JobOptions` method as [other jobs](queues.md#job-options), for example to give it its own queue and a few tries: -->
액션은 [queued jobs](queues.md)으로 실행되므로 [other jobs](queues.md#job-options)와 같은 `JobOptions` 메서드를 가질 수 있습니다. 예를 들어 액션에 전용 큐와 몇 차례의 재시도 횟수를 지정할 수 있습니다:

```go
func (Refund) JobOptions() queue.Options {
	return queue.Options{Queue: "slack", Tries: 3}
}
```

<!-- Slack also sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`, so moving or renaming the type breaks the buttons in messages you've already sent. Before you rename an action, give it an `ActionName` method that returns its old name. For example, if you rename `Refund` to `IssueRefund`: -->
Slack은 클릭할 때마다 액션의 이름도 함께 돌려보냅니다. 기본적으로 이름은 `app/actions.Refund`처럼 타입의 패키지 경로와 이름으로 구성되므로, 타입을 이동하거나 이름을 바꾸면 이미 보낸 메시지의 버튼이 작동하지 않게 됩니다. 액션의 이름을 바꾸기 전에 이전 이름을 반환하는 `ActionName` 메서드를 추가하세요. 예를 들어 `Refund`의 이름을 `IssueRefund`로 바꾸는 경우:

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<!--
> [!NOTE]
> To fill in a user's `slack_id`, most applications either look it up by email with Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method, which needs the `users:read.email` bot scope, and store the ID on the user, or store it when the user connects their Slack account through OAuth.
-->
> [!NOTE]
> 사용자의 `slack_id`를 채우기 위해 대부분의 애플리케이션은 Slack의 [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API 메서드로 이메일을 통해 ID를 조회하여 사용자 정보에 저장하거나, 사용자가 OAuth를 통해 Slack 계정을 연결할 때 ID를 저장합니다. 이 API 메서드에는 `users:read.email` 봇 스코프가 필요합니다.

<a name="replying-to-the-user"></a>
<!-- #### Replying to the user -->
#### Replying to the user

<!-- After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `Reply`, which sends a message only they can see. When the refund goes through, it calls `Update`, which replaces the original message, button included, so the whole channel sees the result. -->
사용자가 버튼을 클릭하면 어떤 일이 일어났는지 알고 싶을 것입니다. 위의 `Refund` 액션은 두 가지 방식으로 이를 알려줍니다. 사용자에게 인보이스를 환불할 권한이 없으면 `Reply`를 호출하여 해당 사용자만 볼 수 있는 메시지를 보냅니다. 환불이 처리되면 `Update`를 호출하여 버튼을 포함한 원래 메시지를 교체하므로 채널 전체가 결과를 볼 수 있습니다.

<!-- `Refund` passes only text to both methods, but the `slack.Message` may have blocks too: -->
`Refund`는 두 메서드에 텍스트만 전달하지만, `slack.Message`에는 블록도 포함할 수 있습니다:

```go
err := interaction.Update(ctx, slack.Message{
	Text:   "Invoice #42 refunded",
	Blocks: []slack.Block{slack.Section{Text: "Invoice *#42* has been refunded."}},
})
```

<!-- To remove the original message instead, call `interaction.Delete(ctx)`. Slack accepts up to five responses to each click, within 30 minutes. After that, send another notification. -->
대신 원래 메시지를 삭제하려면 `interaction.Delete(ctx)`를 호출하세요. Slack은 각 클릭에 대해 30분 이내에 최대 다섯 개의 응답을 허용합니다. 그 이후에는 새 알림을 보내세요.

<a name="menus"></a>
<!-- #### Menus -->
#### Menus

<!-- To offer several choices, add a menu to an `Actions` block or place one beside a section's text as its `Accessory`. A `slack.Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `IncidentID` and a `Level`: -->
여러 선택지를 제공하려면 `Actions` 블록에 메뉴를 추가하거나 섹션의 `Accessory`로 텍스트 옆에 배치하세요. `slack.Select`는 최대 100개의 옵션이 있는 드롭다운을 표시하며, 각 옵션에는 사용자가 선택했을 때 실행할 액션이 들어 있습니다. 예를 들어 애플리케이션에 `IncidentID`와 `Level`을 가진 `SetPriority` 액션이 정의되어 있다고 가정해 보겠습니다:

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}

message := slack.Message{
	Text:   "Incident #7 opened",
	Blocks: []slack.Block{slack.Actions{Elements: []slack.Element{priority}}},
}
```

<!-- Slack has other menus too: -->
Slack에는 다른 메뉴도 있습니다:

<!--
| Menu | Shows |
| --- | --- |
| `slack.Overflow` | A compact "⋯" button with up to five `Options`, written like a `Select`'s |
| `slack.UsersSelect` | The workspace's users. Read the chosen user's ID from `interaction.SelectedUser` in `Handle`. |
| `slack.ConversationsSelect` | The workspace's channels and conversations. Read the chosen one's ID from `interaction.SelectedConversation` in `Handle`. |
-->
| 메뉴 | 표시 내용 |
| --- | --- |
| `slack.Overflow` | `Select`와 같은 방식으로 작성한 `Options`를 최대 다섯 개 포함하는 작은 "⋯" 버튼 |
| `slack.UsersSelect` | 워크스페이스의 사용자. 선택한 사용자의 ID는 `Handle`의 `interaction.SelectedUser`에서 읽습니다. |
| `slack.ConversationsSelect` | 워크스페이스의 채널과 대화. 선택한 항목의 ID는 `Handle`의 `interaction.SelectedConversation`에서 읽습니다. |

<!-- `UsersSelect` and `ConversationsSelect` each take a single `Action`, which runs after the person makes a choice. -->
`UsersSelect`와 `ConversationsSelect`는 각각 하나의 `Action`을 받으며, 사용자가 선택한 후 실행됩니다.

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, posting deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
고객에게 알림을 보내는 플랫폼은 각 고객의 워크스페이스에 앱이 필요합니다. 예를 들어 각 팀의 채널에 배포 메시지를 게시하는 경우가 있습니다. 각 고객이 Slack의 OAuth 흐름을 통해 앱을 추가하면 애플리케이션에 해당 워크스페이스의 봇 토큰이 발급됩니다.

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, like `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. 앱 설정에서 **OAuth & Permissions**를 엽니다. **Redirect URLs**에 `https://example.com/slack/callback`과 같은 콜백 URL을 추가합니다. URL은 HTTPS를 사용해야 합니다.
2. `chat:write`와 `incoming-webhook`처럼 앱에 필요한 봇 토큰 스코프를 추가합니다. `incoming-webhook`을 사용하면 앱을 추가하는 사람이 Slack의 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화합니다. 그러면 Slack Marketplace에 등록하지 않고도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**에서 **Client ID**와 **Client Secret**을 복사하여 `.env` 파일에 추가합니다:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values for you, and the `slack` functions in the next section use them, so your application doesn't pass them around itself. -->
Laravel이 두 값을 모두 읽고 다음 섹션의 `slack` 함수가 이를 사용하므로, 애플리케이션에서 직접 값을 전달할 필요가 없습니다.

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
두 핸들러가 앱을 추가합니다. 하나는 고객을 Slack으로 보내고, 다른 하나는 Slack이 고객을 다시 돌려보내는 대상입니다. 첫 번째 핸들러는 임의의 `state`를 [session](session.md)에 저장하고, 두 번째 핸들러는 이를 확인하므로 다른 사이트가 자신의 워크스페이스를 고객의 팀에 연결할 수 없습니다.

<!-- Suppose each user has a `team_id` column, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
각 사용자에게 `team_id` 컬럼이 있고, 팀 테이블에 `slack_channel_id` 컬럼과 `slack_bot_token`이라는 nullable `text` 컬럼이 있다고 가정합니다. 봇 토큰을 가진 사람은 누구나 고객의 워크스페이스에서 앱으로 게시할 수 있으므로 컬럼을 암호화합니다([encrypt the column](encryption.md#encrypting-model-columns)):

```go
// models/team.go
type Team struct {
	ID             int64                    `json:"id"`
	Name           string                   `json:"name"`
	SlackChannelID string                   `json:"slack_channel_id"`
	SlackBotToken  *crypt.Encrypted[string] `json:"-"`
	CreatedAt      time.Time                `json:"created_at"`
	UpdatedAt      time.Time                `json:"updated_at"`
}
```

<!-- `slack.AuthorizeURL` returns the address of Slack's consent screen, with your client ID, the scopes, and the state. After the customer allows the app, `slack.Install` trades the code that Slack sends back for the workspace's bot token and the channel the customer picked. The callback stores both on the team: -->
`slack.AuthorizeURL`은 클라이언트 ID, 스코프, 상태가 포함된 Slack 동의 화면의 주소를 반환합니다. 고객이 앱을 허용하면 `slack.Install`은 Slack이 반환한 코드를 워크스페이스의 봇 토큰과 고객이 선택한 채널로 교환합니다. 콜백은 둘 다 팀에 저장합니다:

```go
// handlers/slackapp/slackapp.go
package slackapp

import (
	"crypto/rand"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"
	"go.laravel.com/web"

	"app/models"
)

func Connect(r *web.Request) *web.Response {
	state := rand.Text()

	r.Session().Put("slack.state", state)

	return web.Redirect(slack.AuthorizeURL(r, state, "chat:write", "incoming-webhook"))
}

func Callback(r *web.Request) *web.Response {
	var params struct {
		State string `json:"state"`
		Code  string `json:"code"`
	}
	if err := r.QueryInto(&params); err != nil {
		return web.Fail(err)
	}

	state, _ := r.Session().Pull[string]("slack.state")
	if state == "" || state != params.State {
		return web.Abort(http.StatusForbidden)
	}

	if params.Code == "" {
		return web.Abort(http.StatusBadRequest)
	}

	installation, err := slack.Install(r, params.Code)
	if err != nil {
		return web.Fail(err)
	}

	team, err := model.Find[models.Team](r, r.User[models.User]().TeamID)
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &team, db.Values{
		"slack_channel_id": installation.Webhook.ChannelID,
		"slack_bot_token":  installation.BotToken,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings/notifications")
}
```

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 파라미터를 포함하여 고객을 돌려보내므로, 콜백은 `400`으로 응답합니다.

<!-- Register both handlers in `routes/web.go` for authenticated users, so the session middleware is active: -->
세션 미들웨어가 활성화되도록 `routes/web.go`에 인증된 사용자를 위한 두 핸들러를 등록합니다:

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
그런 다음 팀 설정 페이지에 **Add to Slack** 버튼을 만들어 첫 번째 라우트에 연결합니다:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update the team's `SlackRoute` method to post each notification with that team's own bot token rather than `SLACK_BOT_TOKEN`. Because `SlackBotToken` is a `crypt.Encrypted[string]`, Laravel decrypts it when the model loads, so you may pass its `Value` as the route's `Token`: -->
팀이 워크스페이스를 연결하면 각 알림을 `SLACK_BOT_TOKEN` 대신 해당 팀의 봇 토큰으로 전송하도록 팀의 `SlackRoute` 메서드를 수정합니다. `SlackBotToken`는 `crypt.Encrypted[string]`이므로 Laravel이 모델을 로드할 때 복호화합니다. 따라서 해당 `Value`를 라우트의 `Token`으로 전달할 수 있습니다:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil || t.SlackChannelID == "" {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

<!-- A team that hasn't added your app gets an empty route, so the team doesn't receive Slack messages. -->
앱을 추가하지 않은 팀에는 빈 라우트가 반환되므로 해당 팀은 Slack 메시지를 받지 않습니다.

<!-- Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
팀은 나중에 설정 페이지에서 선택한 채널처럼 다른 채널에서 메시지를 받기를 원하는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp`로 앱을 채널에 초대하도록 요청합니다. 앱에 `chat:write.public` 스코프가 있으면 공개 채널에는 초대가 필요하지 않습니다.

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

<!-- The function receives a `notificationtest.Sent`. Its `Notification` field is the original notification, and its `Queued` field tells you whether it was queued or sent right away. Each channel's message is available too, as the sections below show. -->
함수는 `notificationtest.Sent`를 받습니다. `Notification` 필드는 원래 알림이며, `Queued` 필드는 알림이 큐에 추가되었는지 아니면 즉시 전송되었는지를 나타냅니다. 아래 섹션에서 설명하듯이 각 채널의 메시지에도 접근할 수 있습니다.

<!-- The fake's assertions take the notification's type. `AssertSent` and `AssertSentTo` also take optional functions that receive each `notificationtest.Sent`, and when you pass one, Go infers the type from it, as the example above does. Without one, name the type: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`. -->
페이크의 단언 메서드는 알림 타입을 받습니다. `AssertSent`와 `AssertSentTo`는 각각의 `notificationtest.Sent`를 받는 함수도 선택적으로 받으며, 함수를 전달하면 위 예제처럼 Go가 함수에서 타입을 추론합니다. 함수를 전달하지 않는 경우에는 타입을 지정합니다: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`.

<!-- The fake has these assertions, which count both sent and queued notifications: -->
페이크는 다음 단언 메서드를 제공하며, 이 메서드들은 전송된 알림과 큐에 추가된 알림을 모두 집계합니다:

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

<!-- The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. It records a queued notification in place of queueing it, so the test needs no worker, and a notification queued inside a transaction is recorded when the transaction commits. -->
페이크는 주소와 라우트로 알림 수신 대상을 구분하므로, 테스트의 `customer`는 핸들러가 로드한 사용자와 일치합니다. 알림을 큐에 넣는 대신 기록하므로 테스트에 워커가 필요하지 않으며, 트랜잭션 내에서 큐에 넣은 알림은 트랜잭션이 커밋될 때 기록됩니다.

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other email and text messages. -->
알림 페이크가 활성화되어 있는 동안에는 알림이 [mail fake](mail.md#testing)나 [SMS fake](#sending-a-text-without-a-notification)에 전달되지 않습니다. 알림 페이크가 없으면 이 페이크들은 다른 이메일 및 문자 메시지와 함께 알림 메시지도 기록합니다.

<a name="testing-mail-notifications"></a>
<!-- ### Mail notifications -->
### Mail notifications

<!-- To check the email a user receives, read the rendered email from `Mail`, or call `Mailable` for the mailable that built it. `Mail` is `nil` when the user received no email: -->
사용자가 받은 이메일을 확인하려면 `Mail`에서 렌더링된 이메일을 읽거나 `Mailable`을 호출하여 이메일을 생성한 mailable을 가져옵니다. 사용자가 이메일을 받지 않은 경우 `Mail`은 `nil`입니다:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	if paid.Mail == nil {
		return false
	}
	email, ok := paid.Mailable[mails.InvoicePaidEmail]()

	return ok &&
		paid.Mail.Subject == fmt.Sprintf("Invoice #%d is paid", invoice.ID) &&
		email.Name == customer.Name
})
```

<a name="testing-sms-notifications"></a>
<!-- ### SMS notifications -->
### SMS notifications

<!-- To check a text message, call `Message` with the `sms.Text` type. The user needs a phone number in your test, or Laravel skips the text and `Message` returns `false`: -->
문자 메시지를 확인하려면 `sms.Text` 타입으로 `Message`를 호출합니다. 테스트에서 사용자에게 전화번호가 있어야 합니다. 그렇지 않으면 Laravel이 문자 전송을 건너뛰고 `Message`는 `false`를 반환합니다:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := paid.Message[sms.Text]()

	return ok && strings.Contains(text.Body, "Thanks!")
})
```

<a name="testing-slack-notifications"></a>
<!-- ### Slack notifications -->
### Slack notifications

<!-- To check a Slack message, call `Message` with the `slack.Message` type, then read its `Text` or `Blocks`. Here, `team` is a `models.Team` with a `SlackChannelID`: -->
Slack 메시지를 확인하려면 `slack.Message` 타입으로 `Message`를 호출한 다음 `Text` 또는 `Blocks`를 읽습니다. 여기서 `team`은 `SlackChannelID`를 가진 `models.Team`입니다:

```go
sent.AssertSentTo(&team, func(paid notificationtest.Sent[notifications.TeamInvoicePaid]) bool {
	message, ok := paid.Message[slack.Message]()

	return ok && strings.Contains(string(message.Text), fmt.Sprintf("Invoice #%d", invoice.ID))
})
```

<!-- To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the body of the request to `slack.com/api/chat.postMessage`. -->
Slack이 수신하는 JSON을 확인하려면 알림 대신 [HTTP client](http-client.md#testing)를 페이크하고 `slack.com/api/chat.postMessage`로 보내는 요청의 본문을 읽습니다.

<!-- To test an action, you may call its `Handle` method with an `Interaction` of your own. A `slacktest.Fake` records the action's response in place of sending it to Slack, and sets the response's `Response` field to `slack.Replied`, `slack.Updated`, or `slack.Deleted`. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
액션을 테스트하려면 직접 만든 `Interaction`으로 해당 액션의 `Handle` 메서드를 호출할 수 있습니다. `slacktest.Fake`는 액션의 응답을 Slack으로 보내는 대신 기록하고, 응답의 `Response` 필드를 `slack.Replied`, `slack.Updated` 또는 `slack.Deleted`로 설정합니다. 예를 들어 다음 테스트는 [`Refund`](#writing-actions) 액션이 관리자가 아닌 사용자의 요청을 거부하는지 확인합니다:

```go
func TestOnlyAdminsCanRefundInvoices(t *testing.T) {
	client := tests.New(t)
	posts := slacktest.New(client)

	// Create a user who isn't an admin, with the Slack ID U0123ABCDEF...

	interaction := &slack.Interaction{UserID: "U0123ABCDEF", ChannelID: "C0123ABCDEF"}

	err := actions.Refund{InvoiceID: 42}.Handle(client.Context(), interaction)
	if err != nil {
		t.Fatal(err)
	}

	posts.AssertSent(func(post slack.Post) bool {
		return post.Response == slack.Replied && post.Message.Text == "Only admins can refund invoices."
	})
}
```

<a name="testing-package-channels"></a>
<!-- ### Package channels -->
### Package channels

<!-- Package channels work the same way. Call `Message` with the message type that the package defines: -->
패키지 채널도 같은 방식으로 작동합니다. 패키지에서 정의한 메시지 타입으로 `Message`를 호출합니다:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	message, ok := paid.Message[discord.Message]()

	return ok && strings.Contains(message.Content, fmt.Sprintf("Invoice #%d", invoice.ID))
})
```
