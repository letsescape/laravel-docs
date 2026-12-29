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
## Introduction

When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify.

Laravel delivers notifications over [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications), and [package channels](#package-channels) like Discord. The first half of this guide covers what every notification has in common. The sections after it cover each channel's setup and messages, so you may read only the ones you use.

Keep notifications short and informational. To send one email with its own layout and attachments (like an order receipt), send a [mailable](mail.md) directly.

<a name="writing-notifications"></a>
## Writing notifications

A notification is a type that holds the data its messages need. Its `Messages` method returns a `notification.Messages`, which holds the email in its `Mail` field and the messages for every other channel (a text message, for example) in its `Channels` field. You may keep your notifications in a package like `app/notifications`, one file for each.

For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid:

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

The method's second argument is the notifiable that receives the messages, here a `*models.User`, and its type decides who the notification can go to. To send the same news to teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-notifications) does.

Laravel calls `Messages` once for each notifiable, in the handler or job that sends the notification, before it sends anything. Use its `ctx` to build URLs or read your configuration. Load the models you need before you send the notification, and give the notification a field for each one, because a query in `Messages` runs again for every notifiable. If `Messages` returns an error, the send stops before any message goes out.

<a name="notifiables"></a>
## Notifiables

A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. For each channel it supports, a notifiable has a `MailAddress`, `SMSNumber`, or `SlackRoute` method that returns its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table also has a `phone` column, which is empty for users without a [phone number](#phone-numbers):

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

func (u User) SMSNumber() string {
	return u.Phone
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

`Queue` builds and renders every message right away, so a template error queues nothing. Then it dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email.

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

<a name="mail-notifications"></a>
## Mail notifications

Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `Mail` field of `notification.Messages` holds the email that one notifiable receives. It may be a [mailable](mail.md#writing-mailables) of your own or a `mail.Message`, which is a mailable too. `InvoicePaidEmail` is a mailable that renders `resources/views/mails/invoice-paid.html` with its `Name` and `InvoiceID`:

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

Laravel automatically addresses the email to the notifiable's [mail address](#notifiables), so the mailable doesn't name a recipient. To learn more about views, subjects, and attachments, see [writing mailables](mail.md#writing-mailables).

<a name="sms-notifications"></a>
## SMS notifications

Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development.

A text message is an `sms.Text` in the notification's `Channels`. Laravel sends its `Body` from your `SMS_FROM` number. To send from another number, set the text's `From`:

```go
sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID), From: "+15555550199"}
```

Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters.

<a name="configuring-telnyx"></a>
### Configuring Telnyx

New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS:

```ini
LOG_LEVEL=info,sms=debug
```

To send real text messages, create an API key in the Telnyx portal, then select the `telnyx` sender:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool.

A send succeeds once Telnyx accepts the message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the Telnyx portal, not in an error from Laravel.

<a name="phone-numbers"></a>
#### Phone numbers

When you store your users' phone numbers, be sure to include the `+` and country code, as in `+15555550123`. Without them, Laravel can't tell which country a number belongs to, and the message will fail to send. Don't worry about how the rest of the number is formatted, though. Something like `+1 (555) 555-0123` works just fine.

When a user saves their number, `sms.Normalize` returns it in the format you should store, or an error if it isn't valid. Use the error to tell the user what to fix:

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
### Sending a text without a notification

Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms.To`, then call `Send` or `Queue`:

```go
err := sms.To("+15555550123").Send(r, "Your sign-in code is 913642.")

err = sms.To("+15555550123").Queue(r, "Your order shipped.")
```

A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key.

To send from a second Telnyx account or messaging profile, add a named sender in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`:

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

A sender's `From` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when empty. Setting a number on the message itself overrides both.

Then name the sender when you send a text. In a notification, set the `Sender` field of its `sms.Text` instead:

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

In your tests, `smstest.New` installs a fake that records these texts instead of sending them:

```go
texts := smstest.New(client)

client.Post(fmt.Sprintf("/orders/%d/ship", order.ID), nil).AssertRedirectBack()

texts.AssertSent(func(message sms.Message) bool {
	return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
})
```

For texts that you queue, use `AssertQueued` instead. To check that nothing was sent or queued, use `AssertNothingSent`.

<a name="slack-notifications"></a>
## Slack notifications

Many teams already watch Slack for deploys, payments, and operational alerts, which makes it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that run your application's code when someone clicks them (for example, refunding an invoice from a payment alert).

A Slack message is a `slack.Message` in the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `*models.Team`:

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

Before you send it, [set up a Slack app](#setting-up-a-slack-app) and tell Laravel [which channel each team uses](#routing-slack-notifications).

<a name="setting-up-a-slack-app"></a>
### Setting up a Slack app

The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (like alerts for your team):

1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.

To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation.

When your messages include buttons or menus, also set `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead.

<a name="routing-slack-notifications"></a>
### Routing Slack notifications

A notifiable's `SlackRoute` method returns a `slack.Route`, which says where its Slack messages go. Suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

A route's `Channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID (like `U0123ABCDEF`) posts to that user's direct messages with your app once you turn on the **Messages Tab** under **App Home** in your Slack app's settings.

If you don't want to manage a bot token, set the route's `Webhook` to the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon.

<a name="writing-slack-messages"></a>
### Writing Slack messages

Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks:

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="blocks"></a>
#### Blocks

A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath:

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

To add blocks to a message, list them in its `Blocks`. Slack displays them from top to bottom, in the order you list them:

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

| Block | Adds |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten two-column fields, and a single accessory (a button, menu, or image) |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, like a `slack.Image` beside `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks), written as Slack's JSON, for blocks without a type here, like `rich_text` |

A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs an [interactive action](#writing-actions). Set `Style: slack.Primary` for a green button or `slack.Danger` for a red button, and `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` to require confirmation before the action runs.

> [!NOTE]
> To inspect a message's layout while designing it, print the link that `message.BuilderURL()` returns, which opens Slack's Block Kit Builder preloaded with your blocks.

<a name="text-and-escaping"></a>
#### Text and escaping

Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write in your code may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``.

Text from anywhere else (like a customer's name) must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `slack.Markdown` field, so build the markdown with these functions:

| Function | Returns |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Mention(userID)` | A mention that notifies the user (for example, `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |

Combine them with `Markdownf`, which leaves each one as it is because it's already `slack.Markdown`:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

To send markup of your own like `<!here>`, convert a constant: `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote.

<a name="message-options"></a>
#### Message options

Beyond blocks, a message has fields for threading and link previews: set `Thread` to a message's timestamp to reply inside its thread, `ReplyBroadcast` to also show the reply in the channel, and `HideLinkPreviews` or `HideMediaPreviews` to turn off Slack's automatic previews.

To post under another name or icon (for example, a "Deploy bot" with a rocket), set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them:

```go
message := slack.Message{
	Text:             "Deploy finished.",
	Thread:           "1700000000.000100",
	HideLinkPreviews: true,
	Username:         "Deploy bot",
	IconEmoji:        ":rocket:",
}
```

Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too.

When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`.

<a name="buttons-and-menus"></a>
### Buttons and menus

Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked.

<a name="receiving-interactions"></a>
#### Receiving interactions

You only need an interaction endpoint if your messages include buttons with an `Action` or menus. If you only send one-way notifications or buttons with a `URL`, you may skip this setup.

1. Mount `slack.Interactions` in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, for example `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.

Slack expects a response within three seconds, so `slack.Interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to run actions during the request.

<a name="writing-actions"></a>
#### Writing actions

An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. You may define an action beside the notification that renders its button, or group your actions in an `actions` package as your application grows.

For example, suppose your users table has `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button:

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

List a value of each action type in your application's options, in `bootstrap/app.go`, so the queue worker can find an action when Slack sends it back. A click on an action type that isn't listed does nothing:

```go
SlackActions: []slack.Action{actions.Refund{}},
```

Put the action in a button, and Slack sends it back with each click:

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

`Handle` returns an `error`, which fails the action's job as an error fails any other job.

The message stores the action's fields as JSON, so keep them to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above.

Because actions run as [queued jobs](queues.md), an action may have the same `JobOptions` method as [other jobs](queues.md#job-options), for example to give it its own queue and a few tries:

```go
func (Refund) JobOptions() queue.Options {
	return queue.Options{Queue: "slack", Tries: 3}
}
```

Slack also sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`, so moving or renaming the type breaks the buttons in messages you've already sent. Before you rename an action, give it an `ActionName` method that returns its old name. For example, if you rename `Refund` to `IssueRefund`:

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

> [!NOTE]
> To fill in a user's `slack_id`, most applications either look it up by email with Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method, which needs the `users:read.email` bot scope, and store the ID on the user, or store it when the user connects their Slack account through OAuth.

<a name="replying-to-the-user"></a>
#### Replying to the user

After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `Reply`, which sends a message only they can see. When the refund goes through, it calls `Update`, which replaces the original message, button included, so the whole channel sees the result.

`Refund` passes only text to both methods, but the `slack.Message` may have blocks too:

```go
err := interaction.Update(ctx, slack.Message{
	Text:   "Invoice #42 refunded",
	Blocks: []slack.Block{slack.Section{Text: "Invoice *#42* has been refunded."}},
})
```

To remove the original message instead, call `interaction.Delete(ctx)`. Slack accepts up to five responses to each click, within 30 minutes. After that, send another notification.

<a name="menus"></a>
#### Menus

To offer several choices, add a menu to an `Actions` block or place one beside a section's text as its `Accessory`. A `slack.Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `IncidentID` and a `Level`:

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

Slack has other menus too:

| Menu | Shows |
| --- | --- |
| `slack.Overflow` | A compact "⋯" button with up to five `Options`, written like a `Select`'s |
| `slack.UsersSelect` | The workspace's users. Read the chosen user's ID from `interaction.SelectedUser` in `Handle`. |
| `slack.ConversationsSelect` | The workspace's channels and conversations. Read the chosen one's ID from `interaction.SelectedConversation` in `Handle`. |

`UsersSelect` and `ConversationsSelect` each take a single `Action`, which runs after the person makes a choice.

<a name="posting-to-your-users-workspaces"></a>
### Posting to your users' workspaces

A platform that notifies its customers (for example, posting deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace.

<a name="distributing-your-app"></a>
#### Distributing your app

1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, like `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

Laravel reads both values for you, and the `slack` functions in the next section use them, so your application doesn't pass them around itself.

<a name="adding-the-app-to-a-workspace"></a>
#### Adding the app to a workspace

Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team.

Suppose each user has a `team_id` column, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns):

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

`slack.AuthorizeURL` returns the address of Slack's consent screen, with your client ID, the scopes, and the state. After the customer allows the app, `slack.Install` trades the code that Slack sends back for the workspace's bot token and the channel the customer picked. The callback stores both on the team:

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

When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`.

Register both handlers in `routes/web.go` for authenticated users, so the session middleware is active:

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

Then link to the first route with an **Add to Slack** button on your team's settings page:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
#### Routing to an installation

Once a team has connected their workspace, update the team's `SlackRoute` method to post each notification with that team's own bot token rather than `SLACK_BOT_TOKEN`. Because `SlackBotToken` is a `crypt.Encrypted[string]`, Laravel decrypts it when the model loads, so you may pass its `Value` as the route's `Token`:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil || t.SlackChannelID == "" {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

A team that hasn't added your app gets an empty route, so the team doesn't receive Slack messages.

Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope.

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

The function receives a `notificationtest.Sent`. Its `Notification` field is the original notification, and its `Queued` field tells you whether it was queued or sent right away. Each channel's message is available too, as the sections below show.

The fake's assertions take the notification's type. `AssertSent` and `AssertSentTo` also take optional functions that receive each `notificationtest.Sent`, and when you pass one, Go infers the type from it, as the example above does. Without one, name the type: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`.

The fake has these assertions, which count both sent and queued notifications:

| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A notification of type `T` was sent or queued at least once, and matches when you pass `match` |
| `AssertSentTo[T](notifiable, match...)` | A notification of type `T` was sent or queued to this notifiable, and matches when you pass `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent or queued |
| `AssertNothingSent()` | No notification was sent or queued |
| `Sent[T]()` | Each `notificationtest.Sent` of type `T` with its notification, in order |

The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. It records a queued notification in place of queueing it, so the test needs no worker, and a notification queued inside a transaction is recorded when the transaction commits.

While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other email and text messages.

<a name="testing-mail-notifications"></a>
### Mail notifications

To check the email a user receives, read the rendered email from `Mail`, or call `Mailable` for the mailable that built it. `Mail` is `nil` when the user received no email:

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
### SMS notifications

To check a text message, call `Message` with the `sms.Text` type. The user needs a phone number in your test, or Laravel skips the text and `Message` returns `false`:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := paid.Message[sms.Text]()

	return ok && strings.Contains(text.Body, "Thanks!")
})
```

<a name="testing-slack-notifications"></a>
### Slack notifications

To check a Slack message, call `Message` with the `slack.Message` type, then read its `Text` or `Blocks`. Here, `team` is a `models.Team` with a `SlackChannelID`:

```go
sent.AssertSentTo(&team, func(paid notificationtest.Sent[notifications.TeamInvoicePaid]) bool {
	message, ok := paid.Message[slack.Message]()

	return ok && strings.Contains(string(message.Text), fmt.Sprintf("Invoice #%d", invoice.ID))
})
```

To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the body of the request to `slack.com/api/chat.postMessage`.

To test an action, you may call its `Handle` method with an `Interaction` of your own. A `slacktest.Fake` records the action's response in place of sending it to Slack, and sets the response's `Response` field to `slack.Replied`, `slack.Updated`, or `slack.Deleted`. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin:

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
### Package channels

Package channels work the same way. Call `Message` with the message type that the package defines:

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	message, ok := paid.Message[discord.Message]()

	return ok && strings.Contains(message.Content, fmt.Sprintf("Invoice #%d", invoice.ID))
})
```
