# SMS

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Telnyx](#telnyx)
    - [Adding senders](#adding-senders)
- [Sending messages](#sending-messages)
    - [Phone numbers](#phone-numbers)
    - [Queueing messages](#queueing-messages)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `sms` package sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development.

When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page.

<a name="configuration"></a>
## Configuration

Your application should text real phones in production but not on your machine, so Laravel reads its SMS settings from environment variables. Set these variables in `.env`, and Laravel reads them into `cfg.SMS`:

| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) and [notifications' texts](notifications.md#queueing-notifications) go | The queue's default connection, and that connection's default queue |

The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at the `info` level and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, set `LOG_LEVEL=debug`.

<a name="telnyx"></a>
### Telnyx

Create an API key in the Telnyx portal, then select the `telnyx` sender:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool.

`Send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `Send`.

<a name="adding-senders"></a>
### Adding senders

Your application may need a second Telnyx account or messaging profile, such as one that keeps on-call alerts apart from customer messages. You may add a named sender for it in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.SMS.Senders = map[string]config.Telnyx{
		"alerts": {
			Key:                env.String("TELNYX_ALERTS_KEY", ""),
			MessagingProfileID: "40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61",
			From:               "+15555550150",
		},
	}
}
```

A sender's `From` replaces `SMS_FROM` for its messages. A sender without a `From` sends from `SMS_FROM`. When a message [sets its own number](#sending-messages), Laravel uses that number instead of either one.

To send through the `alerts` sender, name it with `sms.Use`, which works with both `Send` and `Queue`:

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

A [notification's](notifications.md#sms-messages) text names the sender in its `Sender` field, as in `sms.Text{Body: body, Sender: "alerts"}`. Naming a sender that doesn't exist panics, because a misspelled name is a mistake in your code rather than in the request.

<a name="sending-messages"></a>
## Sending messages

To send a text message, pass the recipient's number to `sms.To`, then pass the request and the text to `Send`. For example, suppose your application has an `Order` [model](models.md), and your users table has a `phone` column that may be empty. This handler texts the customer when their order ships:

```go
package orders

import (
	"fmt"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/web"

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

	if customer.Phone != "" {
		if err := sms.To(customer.Phone).Send(r, fmt.Sprintf("Order #%d has shipped.", order.ID)); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

`Send` waits for the provider to accept the message. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. To send from a number other than `SMS_FROM`, call `From` first:

```go
err := sms.To("+15555550123").From("+15555550199").Send(r, "Your order shipped.")
```

Laravel checks the message before it sends anything, so an invalid number or an empty text returns an error from `Send` before the request reaches Telnyx. Laravel doesn't shorten or split the text. Instead, Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 characters when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short.

When your application [exports traces](tracing.md), each send is an `sms.send` span inside the span of the request, command, or job that sends it. The span names the sender and the message's ID, but never the number or the text, so sign-in codes stay out of your traces.

<a name="phone-numbers"></a>
### Phone numbers

A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too.

A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send. `sms.Normalize` returns a number in that form, or an error, so a handler that saves a user's settings may check the number and show the user what to fix:

```go
phone, err := sms.Normalize(r.String("phone"))
if err != nil {
	return web.Invalid("phone", "Enter your phone number with its country code, such as +1 555 555 0123.")
}
```

<a name="queueing-messages"></a>
### Queueing messages

Waiting on Telnyx slows down the response, and when Telnyx is briefly down, the request fails too. `Queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries the message when the provider fails. Before you call `Queue`, you may delay the message with `Delay`, and choose where its job goes with `OnConnection` and `OnQueue`:

```go
err := sms.To("+15555550123").
	Delay(5*time.Minute).
	OnQueue("sms").
	Queue(r, "Your order shipped.")
```

The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. The job tries three times, ten seconds and then a minute apart. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. When Telnyx refuses the message for good, such as for a number it can't text, the job fails without another try.

<a name="testing"></a>
## Testing

You don't want your test suite texting real phones. An `smstest.Fake` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test. Build the client, then pass it to `smstest.New`, which installs the fake in the client's application:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/smstest"

	"app/tests"
)

func TestCustomersHearWhenTheirOrderShips(t *testing.T) {
	client := tests.New(t)
	texts := smstest.New(client)

	// Create the customer and their order...

	client.Post("/orders/1/ship", nil).AssertRedirect("/orders")

	texts.AssertSent(func(message sms.Message) bool {
		return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
	})
}
```

The fake counts `Send` as sent and `Queue` as queued, and has assertions for each:

| Method | Checks or returns |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | A sent, or queued, message matches `match` |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | Exactly `count` messages were sent, or queued |
| `AssertNothingSent()` | No message was sent or queued |
| `Sent()`, `Queued()` | Each sent, or queued, message, in order |

An `sms.Message` has `To`, `From`, and `Text` fields. A queued message is an `sms.QueuedMessage`, which also has `Sender`, `Connection`, `Queue`, and `Delay` fields, so you may check where its job would go. A message queued inside a transaction is recorded once the transaction commits:

```go
texts.AssertQueued(func(message sms.QueuedMessage) bool {
	return message.Queue == "sms" && message.Delay == 5*time.Minute
})
```

A [queued notification](notifications.md#queueing-notifications)'s text counts as sent, because tests run the notification's job on the `sync` queue. To check that a notification was queued, use the [notification fake](notifications.md#testing).
