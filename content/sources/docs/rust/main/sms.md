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

Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `laravel::sms` module sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development.

When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page.

<a name="configuration"></a>
## Configuration

Laravel reads its SMS configuration from these environment variables:

| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) go | The default queue connection and queue |

The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at `info` and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, raise the level for SMS:

```ini
LOG_LEVEL=info,laravel::sms=debug
```

<a name="telnyx"></a>
### Telnyx

Create an API key in the Telnyx portal, then select the `telnyx` sender:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool.

`send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `send`.

<a name="adding-senders"></a>
<a name="choosing-a-sender"></a>
### Adding senders

Your application may need a second Telnyx account or messaging profile, say to keep on-call alerts apart from customer messages. You may add a named sender for it in `src/app.rs`:

```rust
use laravel::config::sms::Telnyx;

Application::configure()
    .with_config(|config, env| {
        let key: String = env.get("TELNYX_ALERTS_KEY").unwrap_or_default();

        config.sms.add_sender(
            "alerts",
            Telnyx::new(key)
                .messaging_profile_id("40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61")
                .from("+15555550150"),
        );
    })
```

A sender's `from` replaces `SMS_FROM` for its messages. Without one, the sender sends from `SMS_FROM`. A message that [sets its own number](#sending-messages) wins over both.

To send through the `alerts` sender, name it with `sender`. It works with `send` and `queue`:

```rust
use laravel::sms;

sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<a name="sending-messages"></a>
## Sending messages

To send a text message, pass the recipient's number to `sms::to`, then pass the text to `send`. Say your application has an `Order` [model](models.md), and your users table has a nullable `phone` column. This handler texts the customer when their order ships:

```rust
use laravel::sms;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(id).await?;
    let customer = User::find_or_fail(order.user_id).await?;

    // Ship the order...

    if let Some(phone) = &customer.phone {
        sms::to(phone).send(format!("Order #{} has shipped.", order.id)).await?;
    }

    Ok(Redirect::back())
}
```

`send` waits for the provider to accept the message. To send from a number other than `SMS_FROM`, pass an `sms::Message`:

```rust
use laravel::sms::{self, Message};

sms::to("+15555550123")
    .send(Message::new("Your order shipped.").from("+15555550199"))
    .await?;
```

Laravel checks the message before it sends anything, so an invalid number or an empty text fails at the `send` call, before the request reaches Telnyx. It doesn't shorten or split the text. Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short.

<a name="phone-numbers"></a>
### Phone numbers

A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. `to` accepts a `&str`, a `String`, or a `PhoneNumber`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too.

A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send.

<a name="queueing-messages"></a>
### Queueing messages

Waiting on Telnyx slows down the response, and a send that fails because Telnyx is briefly down fails the request too. `queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries it when the provider fails. Before you await it, you may delay the message and choose where its job goes:

```rust
use laravel::sms;
use laravel::time::ToSpan;

sms::to("+15555550123")
    .queue("Your order shipped.")
    .delay(5.minutes())
    .on_queue("sms")
    .await?;
```

The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key.

<a name="testing"></a>
## Testing

You don't want your test suite texting real phones. `sms::fake()` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test:

```rust
use laravel::model::create;
use laravel::sms;
use laravel::testing::prelude::*;

#[laravel::test]
async fn customers_hear_when_their_order_ships(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password", phone: "+15555550123" }).await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let sms = sms::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    sms.assert_sent_where(|message| message.to() == "+15555550123" && message.text().contains("has shipped"));

    Ok(())
}
```

The fake counts `send` as sent and `queue` as queued, and has assertions for each:

| Method | Asserts or returns |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | A sent, or queued, message matches the predicate |
| `assert_sent_times(count)`, `assert_queued_times(count)` | Exactly `count` messages were sent, or queued |
| `assert_nothing_sent()` | No message was sent or queued |
| `sent()`, `queued()` | Each sent, or queued, message, in order |

The predicate receives the message, with `to()`, `from()`, and `text()`. A queued message also has `connection()`, `queue()`, and `delay()`, so you may check where its job would go:

```rust
sms.assert_queued_where(|message| message.queue() == "sms" && message.delay() == 5.minutes());
```
