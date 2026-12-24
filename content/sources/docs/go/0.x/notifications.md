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
## Introduction

When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify.

Laravel delivers notifications over email, SMS, Slack, and [package channels](#package-channels) like Discord. Email uses [mail](mail.md) and text messages use [SMS](sms.md). Both channels use the configuration and queues from those guides, so configure each channel you plan to use first.

Keep notifications short and informational. To send one email with its own layout and attachments (like an order receipt), send a [mailable](mail.md) directly.

<a name="writing-notifications"></a>
## Writing notifications

A notification is a type that holds the data its messages need. Its `Messages` method returns a `notification.Messages`, which holds the email in its `Mail` field and the messages for every other channel (a text message, for example) in its `Channels` field. You may keep your notifications in a package like `app/notifications`, one file for each.

For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification alerts a user when their invoice is paid:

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

The method's second argument is the notifiable that receives the messages, here a `*models.User`, and its type decides who the notification can go to. To send the same news to teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-messages) does.

Laravel calls `Messages` once for each notifiable, in the handler or job that sends the notification, before it sends anything. Use its `ctx` to build URLs or read your configuration. Load the models you need before you send the notification, and give the notification a field for each one, because a query in `Messages` runs again for every notifiable. If `Messages` returns an error, the send stops before any message goes out.

<a name="mail-messages"></a>
### Mail messages

`Mail` holds the email that one notifiable receives. It may be a [mailable](mail.md#writing-mailables) of your own or a `mail.Message`, which is a mailable too. `InvoicePaidEmail` is a mailable that renders `resources/views/mails/invoice-paid.html` with its `Name` and `InvoiceID`:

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

Laravel automatically addresses the email to the notifiable's [mail address](#notifiables), so the mailable doesn't name a recipient. To learn more about views, subjects, and attachments, check out the [mail guide](mail.md#writing-mailables).

<a name="sms-messages"></a>
### SMS messages

A text message is an `sms.Text` in the notification's `Channels`. Laravel sends its `Body` from your `SMS_FROM` number. To send from another number, set the text's `From`:

```go
sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID), From: "+15555550199"}
```

<a name="slack-messages"></a>
### Slack messages

A Slack message is a [`slack.Message`](slack.md#writing-messages) in the notification's `Channels`, with blocks like sections and buttons. Slack messages usually go to a team's channel rather than to one user, so they live in a notification whose `Messages` method takes a team. For example, suppose your application has a `Team` model with a `slack_channel_id` column. This notification posts the invoice's amount with a button that links to its page:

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

The message goes to the team's [Slack route](#notifiables). To set up your Slack app and handle button clicks, check out the [Slack guide](slack.md).

<a name="notifiables"></a>
## Notifiables

A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. For each channel it supports, a notifiable has a `MailAddress`, `SMSNumber`, or `SlackRoute` method that returns its email address, phone number, or [Slack route](slack.md#routing-notifications). Suppose your users table also has a `phone` column, which holds a number in [E.164 form](sms.md#phone-numbers) or is empty, and your teams table has a `slack_channel_id` column:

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

When one of these methods returns its zero value (like an empty phone number), the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email.

A notifiable needs a method for every channel its notifications build. If `User` had no `SMSNumber` method, sending `InvoicePaid`, which builds a text message, would panic and name the interface to implement, here `sms.Notifiable`.

<a name="sending-notifications"></a>
## Sending notifications

To send a notification, pass the request, the notification, and its notifiables to `notification.Queue` or `notification.Send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer:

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

`Send` delivers the messages immediately and waits for each provider to accept them. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. Both functions take any number of notifiables, and when you have a slice of models from a query (like `[]models.Team`), pass it directly to `notification.QueueAll` or `notification.SendAll`:

```go
err := notification.SendAll(ctx, notifications.WeeklySummary{Report: report}, teams)
```

<a name="queueing-notifications"></a>
### Queueing notifications

`Queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. You may delay the messages and choose the queue their jobs go to by starting with `notification.Delay`, `notification.OnQueue`, or `notification.OnConnection`, and chaining the others before `Queue`:

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

`Queue` builds and renders every message right away, so a template error queues nothing. Then it dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email.

Without `OnConnection` and `OnQueue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail).

If you queue a notification inside a [database transaction](database.md#transactions), passing the transaction's `ctx`, Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved. `Send` doesn't wait for the commit, so queue the notifications you send inside a transaction.

<a name="on-demand-notifications"></a>
### On-demand notifications

Sometimes you need to notify someone who isn't one of your models, such as your operations team's mailbox. `notification.Routes` is a notifiable that maps each channel's name to an address on that channel. For example, a [command](console.md) that imports data could tell operations when the import finishes:

```go
ops := notification.Routes{
	"mail":  mail.Addr("ops@example.com", "Operations"),
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

Use a `mail.Address` for `"mail"`, a phone number string for `"sms"`, and a `slack.Route` for `"slack"`. Laravel skips each channel that the routes don't name. A notification that you send on demand takes `notification.Routes` as its `Messages` argument:

```go
func (n ImportFinished) Messages(ctx context.Context, ops notification.Routes) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Imported %d rows", n.Rows)},
		Channels: []any{slack.Message{Text: slack.Markdownf("Imported %d rows", n.Rows)}},
	}, nil
}
```

<a name="choosing-channels"></a>
## Choosing channels for each notifiable

By default, a notifiable receives a message on every channel that `Messages` fills in for it. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. Because `Messages` receives the notifiable, it can leave a channel's message out for that recipient. For example, suppose your users table has an `sms_alerts` column configured on a settings page:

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

In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more.

<a name="package-channels"></a>
## Package channels

Your users may want notifications where Laravel has no channel, like Discord. A package can add that channel, and your notifications build its messages next to their email and text messages.

<a name="sending-through-a-package-channel"></a>
### Sending through a package channel

To send through a package channel, add the channel's message to your notification's `Channels`. Laravel finds the channel by the message's type. For example, suppose a `github.com/example/discord` package provides a channel that sends a `discord.Message` to a webhook URL:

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

The notifiable implements the package's `discord.Notifiable` interface, whose `DiscordWebhookURL` method returns the webhook URL. Suppose your users table has a nullable `discord_webhook_url` column:

```go
// models/user.go
func (u User) DiscordWebhookURL() string {
	if u.DiscordWebhook == nil {
		return ""
	}

	return *u.DiscordWebhook
}
```

As with built-in channels, a user receives the Discord message whenever `DiscordWebhookURL` returns a URL. To let users [choose their channels](#choosing-channels), leave the Discord message out of `Channels` for users who turned it off.

<a name="writing-a-channel"></a>
### Writing a channel

A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route and returns once the provider accepts the message. `notification.NewChannel` builds a channel from these three parts. This is the Discord channel the package would provide, which posts each message with Laravel's [HTTP client](http-client.md):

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

The send function's argument types become the channel's route and message types. A queued job stores both as JSON, so they must encode to JSON and decode back, as a string and a struct with `json` tags do. The send function receives the worker's or the sender's `ctx`, so it may read configuration and the application's services (for example, an API token).

When the message type has a `Validate() error` method, as `Message` does, Laravel calls it on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, like Discord's 2,000 characters.

When the send function fails, the queued job tries again, unless the error has a `Permanent() bool` method that returns true. The error that `EnsureSuccessful` returns for a deleted webhook's `404` already has that method, so the Discord channel above stops retrying with no code of its own.

When you queue a notification for a package channel, Laravel records the channel's name, here `"discord"`, in the queued job so workers know which channel's send function to call. Keep the name the same once your package is in use, so jobs already sitting in the queue continue to run.

The package registers its channel in its `Register` method, and every application that installs the package may then send through it:

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(Channel)

	return nil
}
```

If you write a channel inside your own application instead, list it in your application's options in `bootstrap/app.go` (`NotificationChannels: []notification.Channel{discord.Channel}`). The application fails to start when two channels share a name or a message type.

<a name="testing"></a>
## Testing

Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application. The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test:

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

The fake records one `notificationtest.Sent` for each notifiable. Its `Notification` field is the original notification, and its `Queued` field tells you whether it was queued rather than sent. You can also inspect the rendered email in its `Mail` field, and extract the mailable that built the email with `Mailable`:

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

`Mail` is `nil` when the notifiable received no email. For every other channel, `Message` returns the message the notifiable received, and `false` when the channel was skipped. For example, Taylor above has no phone number, so no text message was sent. For a customer with one, check the text:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := paid.Message[sms.Text]()

	return ok && strings.Contains(text.Body, "Thanks!")
})
```

To inspect a Slack or package channel message, call `Message` with that message's type as well:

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

The fake's assertions take the notification's type. `AssertSent` and `AssertSentTo` also take optional functions that receive each `notificationtest.Sent`, and when you pass one, Go infers the type from it, as the examples above do. Without one, name the type: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`. The fake has these assertions:

| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A notification of type `T` was sent or queued at least once, and matches when you pass `match` |
| `AssertSentTo[T](notifiable, match...)` | A notification of type `T` was sent or queued to this notifiable, and matches when you pass `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent or queued |
| `AssertNothingSent()` | No notification was sent or queued |
| `Sent[T]()` | Each `notificationtest.Sent` of type `T` with its notification, in order |

The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. It records a queued notification in place of queueing it, so the test needs no worker, and a notification queued inside a transaction is recorded when the transaction commits. Use the `Queued` field to tell sent and queued notifications apart.

While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](sms.md#testing). Without it, those fakes record notification messages alongside your other email and text messages.
