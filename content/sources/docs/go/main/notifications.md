# Notifications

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
## Introduction

Your application often needs to tell users that something happened. When a customer pays an invoice, you might email them, send them a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds one message for each channel. Laravel then delivers each message to every user or team you name.

Laravel sends notifications by email, [text message](#sms-messages), and [Slack](#slack-messages), and through [channels you write](#channels-of-your-own) or that packages add, such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md). Both channels use the configuration and queues that those guides describe, so set up each channel you plan to use first. Laravel has no database or broadcast channel, so it doesn't keep notifications for your users to read later.

Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly.

<a name="writing-notifications"></a>
## Writing notifications

A notification is a type that holds the data its messages need. Its `Messages` method builds the messages that one notifiable receives. You may keep your notifications in a package such as `app/notifications`, one file for each.

For example, suppose your application has an `Invoice` [model](models.md). This notification tells a user that their invoice is paid:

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

The method's argument is the notifiable that receives the messages, here a `*models.User`. Its type decides who the notification can go to. To tell teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-messages) does.

Laravel calls `Messages` once for each notifiable, before it sends anything. The method receives no `ctx`, so it can't query the database. Load what the messages need before you send the notification. An error that `Messages` returns stops the send before any message goes out.

<a name="mail-messages"></a>
### Mail messages

`Mail` holds the email that one notifiable receives. It may be a `mail.Message` or any [mailable](mail.md#writing-mailables) of your own. Laravel addresses the email to the notifiable's [mail address](#notifiables), so the message doesn't name a recipient.

A `mail.Message` with a subject and text is enough for a short notice. For an email with a view, such as one that uses Laravel's mail layout and a button, write a mailable:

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

`mails.invoice-paid` is the view `resources/views/mails/invoice-paid.html`, which reads the mailable's fields, as in `{{.Name}}`. The notification then returns the mailable as its `Mail`:

```go
return notification.Messages{
	Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
}, nil
```

To learn more about views, subjects, and attachments, check out the [mail guide](mail.md#mail-views).

<a name="sms-messages"></a>
### SMS messages

To text a notifiable too, add an `sms.Text` to the notification's `Channels`. Laravel sends the text through the default [SMS sender](sms.md#configuration), to the number that the notifiable's `SMSNumber` method returns:

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

For example, suppose your users table has a `phone` column, which holds a number in [E.164 form](sms.md#phone-numbers) or is empty. The `User` model returns the number from `SMSNumber`:

```go
// models/user.go
func (u User) SMSNumber() string {
	return u.Phone
}
```

A notifiable whose `SMSNumber` returns an empty string doesn't receive the text, so a user who signed up without a phone number still gets the email. A text with an empty `Body` fails the send before anything goes out.

The text comes from your `SMS_FROM` number unless you set the text's `From`. To send through a [sender of your own](sms.md#adding-senders), such as an `alerts` sender that you keep for on-call pages, set the text's `Sender`:

```go
Channels: []any{sms.Text{Body: body, Sender: "alerts"}},
```

<a name="slack-messages"></a>
### Slack messages

To post to Slack, add a `slack.Message` to the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so they often live in a notification whose `Messages` method takes a team. For example, suppose your application has a `Team` model:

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

Laravel posts the message to the route that the team's `SlackRoute` method returns, such as the team's channel. To learn how to set up a Slack app, give teams a route, lay out messages with Block Kit blocks, and escape text that your users wrote, check out the [Slack guide](slack.md).

<a name="choosing-channels"></a>
### Choosing channels for each notifiable

A notifiable receives a message on each channel that `Messages` fills in for it. Some users would rather not get a text message for every invoice. To let them choose, leave the text out for those users. For example, suppose your users table has an `sms_alerts` column that users set on their settings page:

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

In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more.

<a name="notifiables"></a>
## Notifiables

A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. To receive email, a notifiable has the same `MailAddress` method that [mail recipients](mail.md#recipients) have. New applications give the `User` model this method in `models/user.go`, so users receive notification email with no more code:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

Give any other notifiable a `MailAddress` method of its own, such as a team that receives its invoices at a billing address. When `MailAddress` returns the zero `mail.Address`, the send skips email for that notifiable.

Other channels ask for other methods. A notifiable receives [text messages](#sms-messages) at the number its `SMSNumber` method returns, and [Slack messages](#slack-messages) at the route its `SlackRoute` method returns. A [channel of your own](#channels-of-your-own) also names a method that its notifiables implement. If a notifiable lacks the method for a message that its notification builds, such as `MailAddress` for an email, `Send` panics and names the method to add.

<a name="sending-notifications"></a>
## Sending notifications

To send a notification, pass the request, the notification, and its notifiables to `notification.Send`. For example, this handler charges an invoice and tells the customer:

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

`Send` takes any number of notifiables, so to tell a list of users, spread the slice, as in `notification.Send(r, n, users...)`. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`.

`Send` builds every message for every notifiable before it sends any, so a template error sends nothing. Then `Send` waits for each provider to accept each message. If a provider fails, `Send` returns the provider's error, and the messages that went out before the failure stay sent. Most handlers should [queue](#queueing-notifications) notifications instead, so the response doesn't wait on the providers.

<a name="queueing-notifications"></a>
### Queueing notifications

To answer the visitor first and let a [queue worker](queues.md#running-the-worker) deliver the notification, call `notification.Queue` in place of `notification.Send`:

```go
if err := notification.Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
	return web.Fail(err)
}
```

`Queue` builds and renders every message right away, as `Send` does, so a template error queues nothing. Then `Queue` queues one job for each notifiable and channel, and the worker delivers each message on its own. If Discord is down, the email still goes out, and only the Discord message retries. Each job tries three times, ten seconds and then a minute apart.

A notification's email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name, as [queued mail](mail.md#queueing-mail) does. Its text message goes to the ones that `SMS_QUEUE_CONNECTION` and `SMS_QUEUE` name. A message on Slack or a [channel of your own](#channels-of-your-own) goes to the queue's default connection and queue, unless the channel [names its own](#queueing-your-channels-messages).

To send every message of one notification somewhere else, start with `notification.OnConnection`, `notification.OnQueue`, or `notification.Delay`, and chain the others before `Queue`. For example, this notification goes to the `notifications` queue and waits five minutes:

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

<a name="sending-after-the-commit"></a>
### Sending after the commit

When you mark the invoice paid inside a [transaction](database.md#transactions), the email shouldn't go out until the transaction commits. Otherwise a rollback leaves the customer with an email about a payment that didn't happen. `notification.Queue` already waits when you pass it the transaction's `ctx`. Its jobs join the queue when the transaction commits, and a rollback drops them. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback:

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

If the send fails, the invoice stays paid. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`.

<a name="sending-in-the-background"></a>
### Sending in the background

If your application doesn't run a queue worker, you may still answer the visitor first and send the notification as [background work](context.md#background-work):

```go
r.Background(func(ctx context.Context) error {
	return notification.Send(ctx, notifications.InvoicePaid{Invoice: invoice}, &customer)
})
```

Laravel reports a failed send. However, Laravel doesn't retry a notification sent in the background, and a crash loses it. A [queued notification](#queueing-notifications) has neither problem.

<a name="on-demand-notifications"></a>
### On-demand notifications

Sometimes a notification goes to someone who isn't one of your models, such as your operations mailbox. `notification.Routes` is a notifiable that names an address for each channel. For example, a [command](console.md) that imports data could tell operations when the import finishes:

```go
ops := notification.Routes{"mail": mail.Address{Name: "Operations", Email: "ops@example.com"}}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

A notification that you send on demand takes `notification.Routes` as its `Messages` argument:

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

Each key in the routes is a channel's name, and its value has the channel's route type. Use a `mail.Address` for `"mail"`, a phone number for `"sms"`, and a `slack.Route` for `"slack"`:

```go
notification.Routes{
	"mail":  mail.Address{Email: "ops@example.com"},
	"sms":   "+15555550123",
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}
```

Laravel skips each channel that the routes don't name.

<a name="channels-of-your-own"></a>
## Channels of your own

Your users may want notifications where Laravel has no channel, such as Discord. You may write that channel once, and your notifications then build its messages next to their email.

<a name="writing-a-channel"></a>
### Writing a channel

A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route. `notification.NewChannel` builds a channel from these three parts. For example, this channel posts messages to a Discord webhook with Laravel's [HTTP client](http-client.md):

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

The send function's argument types are the channel's route and message types. A notifiable whose method returns the zero route, such as an empty URL, doesn't receive the channel.

When the message type has a `Validate() error` method, as `Message` does, Laravel validates each message as the notification builds it. A message that the provider would refuse then fails in the code that sends it, and in your tests, before anything goes out. Use `Validate` for limits that the provider documents, such as Discord's 2,000 characters.

A [queued notification](#queueing-notifications) stores each route and message as JSON until a worker sends it, so both types must encode to JSON and decode back, as a string and a struct with `json` tags do. When the send function fails, the job tries again, unless the error has a `Permanent() bool` method that returns true, such as for a webhook that no longer exists.

List the channel in your application's options, in `bootstrap/app.go`:

```go
NotificationChannels: []notification.Channel{discord.Channel},
```

<a name="queueing-your-channels-messages"></a>
You may send the channel's [queued messages](#queueing-notifications) through a queue of their own, such as one that a separate worker serves. Name the queue with the channel's `OnQueue` method, and the connection with `OnConnection`. A notification that names a queue with `notification.OnQueue` still sends its messages to that queue:

```go
NotificationChannels: []notification.Channel{discord.Channel.OnQueue("discord")},
```

<a name="sending-through-your-channel"></a>
### Sending through your channel

A notification sends through your channel by adding the channel's message to `Channels`. Laravel finds the channel by the message's type:

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{discord.Message{Content: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

The notifiable implements the channel's `Notifiable` interface. For example, suppose your users table has a nullable `discord_webhook_url` column:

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
### Channels in packages

A [package](packages.md) adds its channels in its `Register` method, and every application that installs the package may then send through them:

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(discord.Channel)

	return nil
}
```

The application fails to start when two channels share a name or a message type.

<a name="testing"></a>
## Testing

Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application:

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

The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test. The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded.

The fake records one `notificationtest.Sent` for each notifiable. Its `Notification` field is the notification, and its `Mail` field is the rendered email, or `nil` when the notifiable received no email. The email's `Mailable` field holds the mailable that built it, so you may check its fields, as in `paid.Mail.Mailable.(mails.InvoicePaidEmail)`. For any other channel, `notificationtest.Message` returns the message the notifiable received, and `false` when it received none. For example, this assertion checks the text message from the [SMS example](#sms-messages):

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := notificationtest.Message[sms.Text](paid)

	return ok && text.Body == "Invoice #1 is paid."
})
```

The fake has these assertions:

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

The fake's `Sent[T]()` returns each recorded notification of type `T`, in order, for checks of your own. A failing assertion lists every notification the fake recorded.

The fake records a [queued notification](#queueing-notifications) in place of queueing it, so the test needs no worker. A notification queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The assertions cover queued notifications too, and the `Queued` field tells the two apart:

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	return paid.Queued
})
```
