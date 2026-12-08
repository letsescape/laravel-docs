# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
- [Choosing channels for each notifiable](#choosing-channels)
- [Package channels](#package-channels)
    - [Sending through a package channel](#sending-through-a-package-channel)
    - [Writing a channel](#writing-a-channel)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Your application often needs to tell users that something happened. When a customer pays an invoice, you might email them, send them a short text message, and post the payment to their team's Slack channel. A notification describes that event once, with one message for each channel, and Laravel delivers each message to each user or team you name.

Laravel sends notifications by email, by text message, to Slack, and through [channels that packages add](#package-channels), such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md), with the configuration and queues those pages describe, so set up the channels you use there first. Laravel has no database or broadcast channels.

Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly.

<a name="writing-notifications"></a>
## Writing notifications

A notification is a struct that holds the data its messages need, with `#[notification]` on the `impl` that builds them. A `mail` method builds the email, an `sms` method builds the text message, and a notification may have either or both. You may keep your notifications in a module such as `src/notifications.rs`.

Say your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification tells a user that their invoice is paid:

```rust
use laravel::mail::Mailable;
use laravel::notification;

use crate::mail::InvoicePaidEmail;

pub struct InvoicePaid {
    pub invoice: Invoice,
}

#[notification]
impl InvoicePaid {
    fn mail(&self, user: &User) -> impl Mailable {
        InvoicePaidEmail { name: user.name.clone(), invoice_id: self.invoice.id }
    }

    fn sms(&self, _user: &User) -> String {
        format!("Invoice #{} is paid. Thanks!", self.invoice.id)
    }
}
```

Each method's second argument is the notifiable that receives the message, here a `&User`. Every method in one `impl` takes the same notifiable type. To send the notification to teams too, write a second `#[notification]` impl whose methods take `&Team`, as the [Slack example](#slack-messages) does.

Laravel calls these methods once for each notifiable, in the code that sends the notification, even when you queue it. URLs, configuration, and [context values](context.md) come from that code. The methods can't be `async`, so load what they need before you send. A method that can fail, such as one that builds a route URL, may return a `laravel::Result` of its message instead. An error fails the send before any message goes out.

A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification, as in `InvoicePaid { invoice: invoice.clone() }`.

<a name="mail-messages"></a>
### Mail messages

`mail` returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`:

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Invoice #{invoice_id} is paid")]
pub struct InvoicePaidEmail {
    pub name: String,
    pub invoice_id: i64,
}
```

Laravel adds the notifiable's address to the email's recipients, so the mailable doesn't name a recipient. [Mail](mail.md#writing-mailables) covers views, subjects, and attachments.

<a name="sms-messages"></a>
### SMS messages

`sms` returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead:

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

<a name="slack-messages"></a>
### Slack messages

`slack` returns a [`slack::Message`](slack.md#writing-messages), with blocks such as sections and buttons. Slack messages usually go to a team's channel rather than to one user. Say your application has a `Team` model with a `slack_channel_id` column. This second impl sends `InvoicePaid` to teams:

```rust
use laravel::notification;
use laravel::slack::{Button, Message, Section};
use laravel::url;

#[notification]
impl InvoicePaid {
    fn slack(&self, _team: &Team) -> laravel::Result<Message> {
        let url = url::route(invoices::show, [("invoice", self.invoice.id)])?;
        let amount = format!("${:.2}", self.invoice.total as f64 / 100.0);

        Ok(Message::new(format!("Invoice #{} is paid", self.invoice.id))
            .section(Section::new("Invoice paid.").field("Amount", amount))
            .actions([Button::link("View invoice", url)]))
    }
}
```

The message goes to the team's [Slack route](#notifiables). See [Slack](slack.md) to set up your Slack app and to run your code when someone clicks a button.

<a name="notifiables"></a>
## Notifiables

A notifiable is a type that receives notifications, such as `User` or `Team`. For each channel it receives, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to give its email address, phone number, or [Slack route](slack.md#routing-notifications). Say your users table has a nullable `phone` column:

```rust
use laravel::mail::Address;
use laravel::notification::{ReceivesMail, ReceivesSlack, ReceivesSms};
use laravel::slack::Route;
use laravel::sms::PhoneNumber;

impl ReceivesMail for User {
    fn mail_address(&self) -> Option<Address> {
        Some(Address::new(&self.email).with_name(&self.name))
    }
}

impl ReceivesSms for User {
    fn sms_number(&self) -> Option<PhoneNumber> {
        self.phone.as_deref().map(PhoneNumber::new)
    }
}

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
    }
}
```

When one of these methods returns `None`, the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email.

A notifiable needs an implementation for every channel its notifications build. Sending `InvoicePaid` to a type without `ReceivesSms` doesn't compile.

<a name="sending-notifications"></a>
## Sending notifications

To send a notification, name its notifiables with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) their notifications, as they queue email, so the response doesn't wait for each provider. This handler charges an invoice and tells the customer:

```rust
use laravel::notification;
use laravel::prelude::*;

use crate::notifications::InvoicePaid;

pub async fn pay(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let invoice = Invoice::find_or_fail(id).await?;
    let customer = User::find_or_fail(invoice.user_id).await?;

    // Charge the invoice...

    notification::to(&customer).queue(InvoicePaid { invoice }).await?;

    Ok(Redirect::back())
}
```

`send` sends the messages now and waits for each provider to accept them. `to` accepts a reference to one notifiable, a slice or `Vec` of notifiables, a `Vec` of references, or an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user). To tell every team at once:

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

When a notification has impls for more than one notifiable type, as `InvoicePaid` does for users and teams, Rust can't infer the notifiable type from `&teams` or from an `Authenticated<User>`. Pass a slice, as above, or the user inside the `Authenticated`, as in `notification::to(&*user)`. A notification with one notifiable type accepts `&teams` and `&user` directly.

Both `queue` and `send` build every message for every notifiable before they send any, so a template error or an invalid phone number sends nothing. Email goes through the default mailer, and text messages through the default SMS sender. If a provider rejects a message during `send`, the send stops and returns its error, and the messages before it stay sent.

<a name="queueing-notifications"></a>
### Queueing notifications

`queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. Before you await `queue`, you may delay the messages and choose the queue their jobs go to:

```rust
use laravel::time::ToSpan;

notification::to(&user)
    .queue(InvoicePaid { invoice })
    .delay(5.minutes())
    .on_queue("notifications")
    .await?;
```

`queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email.

Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Inside a database transaction, the jobs wait for the commit, and a rollback discards them.

<a name="choosing-channels"></a>
## Choosing channels for each notifiable

By default, every notifiable receives every channel the notification has. Some users would rather not get a text message for every invoice. To let them choose, add a `channels` method that picks the channels each notifiable receives. Say your users table has an `sms_alerts` column that users set on their settings page:

```rust
use laravel::notification;
use laravel::notification::{Mail, Selected, Sms};

#[notification]
impl InvoicePaid {
    // `mail` and `sms` as before...

    fn channels(&self, user: &User, channels: &mut Selected<Self, User>) {
        channels.add(Mail);

        if user.sms_alerts && self.invoice.total >= 10_000 {
            channels.add(Sms);
        }
    }
}
```

`channels` runs once for each notifiable, before Laravel builds any message. It can't wait or fail, so it can't query the database. Load what it needs onto the notifiable or the notification before you send.

<a name="package-channels"></a>
## Package channels

Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages.

<a name="sending-through-a-package-channel"></a>
### Sending through a package channel

To send through a package channel, mark a method in your `#[notification]` impl with `#[via(..)]` and the channel's type. Say a `discord_notifications` package provides a `Discord` channel, which sends a `DiscordMessage` to a webhook URL:

```rust
use discord_notifications::{Discord, DiscordMessage};
use laravel::notification;
use laravel::notification::Receives;

#[notification]
impl InvoicePaid {
    // `mail` and `sms` as before...

    #[via(Discord)]
    fn discord(&self, _user: &User) -> DiscordMessage {
        DiscordMessage::new(format!("Invoice #{} is paid.", self.invoice.id))
    }
}
```

The notifiable implements `Receives<Discord>`, whose `route` method returns where it receives the channel. The package decides the route's type. Say your users table has a nullable `discord_webhook_url` column:

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

A `channels` method adds a package channel like any other, as in `channels.add(Discord)`.

<a name="writing-a-channel"></a>
### Writing a channel

A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide:

```rust
use laravel::http::client;
use laravel::notification;

#[derive(Clone, Copy)]
pub struct Discord;

#[derive(Serialize, Deserialize)]
pub struct DiscordMessage {
    pub content: String,
}

impl DiscordMessage {
    pub fn new(content: impl Into<String>) -> Self {
        Self { content: content.into() }
    }
}

#[notification::channel(name = "discord")]
impl Discord {
    async fn send(webhook_url: String, message: DiscordMessage) -> laravel::Result<()> {
        client::post(webhook_url).json(&message).ensure_successful().await?;

        Ok(())
    }

    fn check(message: &DiscordMessage) -> laravel::Result<()> {
        if message.content.chars().count() > 2000 {
            return Err(laravel::abort_with(500, "a Discord message holds at most 2,000 characters"));
        }

        Ok(())
    }
}
```

`send`'s argument types become the channel's route and message types. Both must implement `Serialize` and `Deserialize`, because a queued job stores them. `send` runs in the application's context, so it may read configuration and resolve services, such as a [config section](configuration.md#your-own-config-sections) that holds an API token.

The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters.

The queue stores the channel's jobs under its `name`, so pick a name that stays the same when you move or rename the type.

<a name="testing"></a>
## Testing

Most tests should check that your code sent a notification, not that a provider delivered it. `notification::fake()` records notifications instead of sending them. The fake still builds and renders each message as a real send would, so a template error or an invalid phone number fails the test:

```rust
use laravel::model::create;
use laravel::notification;
use laravel::testing::prelude::*;

#[laravel::test]
async fn paying_an_invoice_notifies_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let invoice = create!(Invoice { user_id: user.id, total: 120_000 }).await?;
    let notifications = notification::fake();

    app.post(format!("/invoices/{}/pay", invoice.id)).await.assert_redirect();

    notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
        sent.notification().invoice.id == invoice.id && sent.sms().is_none()
    });

    Ok(())
}
```

The fake keeps each notification with the messages it built, one `SentNotification` for each notifiable, and passes it to predicates. `notification()` returns the notification you sent, so you may compare its fields with your test's data. `mail()` returns the rendered email, `mailable::<InvoicePaidEmail>()` the mailable that built it, `sms()` the text message, and `message::<Slack>()` or `message::<Discord>()` the message on that channel. Each of those returns `None` when the notifiable didn't receive the channel, as Taylor, with no phone number, didn't receive the text message above.

If your handler also tells the customer's team, create the team in the test and check its Slack message:

```rust
use laravel::notification::Slack;

let team = create!(Team { slack_channel_id: "C0123ABCDEF" }).await?;

// Pay the invoice...

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>().is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

The fake has these assertions:

| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()` | A notification of type `T` was sent or queued at least once |
| `assert_sent_to::<T>(&notifiable)` | A notification of type `T` was sent or queued to this notifiable |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | A notification of type `T` to this notifiable matches the predicate |
| `assert_not_sent_to::<T>(&notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `assert_sent_where::<T>(predicate)` | A notification of type `T`, for one notifiable, matches the predicate |
| `assert_sent_times::<T>(count)` | Notifications of type `T` reached exactly `count` notifiables |
| `assert_not_sent::<T>()` | No notification of type `T` was sent or queued |
| `assert_nothing_sent()` | No notification was sent or queued |
| `sent::<T>()` | Each `SentNotification` of type `T` with its notification, in order |

The fake records sent and queued notifications alike. `SentNotification::queued()` tells them apart.

While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or the [SMS fake](sms.md#testing). Without it, those fakes record each notification's messages like any other email or text message.
