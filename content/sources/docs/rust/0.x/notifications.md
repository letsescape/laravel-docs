# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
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

Keep notifications short and informational. To send one email with its own layout and attachments (for example, an order receipt), send a [mailable](mail.md) directly.

<a name="writing-notifications"></a>
## Writing notifications

Each notification is a struct holding the data its messages need, paired with an `impl` block annotated with `#[notification]`. Define a `mail`, `sms`, or `slack` method for each channel the notification supports, typically in a module like `src/notifications.rs`.

For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid:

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

Each method's second argument is the notifiable that receives the message, here a `&User`. Every method in one `impl` takes the same notifiable type. To send the notification to teams too, write a second `#[notification]` impl whose methods take `&Team`, as the [Slack example](#slack-notifications) does.

Channel methods are synchronous, so load any related models or data you need before sending the notification. Because Laravel calls these methods in the handler or job that dispatches the notification, route URLs, configuration, and [context values](context.md) are available directly. If a channel method can fail (for example, when generating a route URL), return a `laravel::Result` instead; any error aborts the send before any messages are delivered.

A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification: `InvoicePaid { invoice: invoice.clone() }`.

<a name="notifiables"></a>
## Notifiables

A notifiable is a type that receives notifications, like `User` or `Team`. For each channel it supports, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to provide its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table has a nullable `phone` column:

```rust
use laravel::mail::Address;
use laravel::notification::{ReceivesMail, ReceivesSms};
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
```

When one of these methods returns `None`, the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email.

A notifiable needs an implementation for every channel its notifications build. Sending `InvoicePaid` to a type without `ReceivesSms` doesn't compile.

<a name="sending-notifications"></a>
## Sending notifications

To send a notification, specify its recipients with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer:

```rust
use laravel::notification;
use laravel::prelude::*;

use crate::models::Invoice;
use crate::notifications::InvoicePaid;

pub async fn pay(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let invoice = Invoice::query()
        .with(Invoice::user)
        .find_or_fail(id)
        .await?;

    // Charge the invoice...

    notification::to(&invoice.user)
        .queue(InvoicePaid { invoice: invoice.clone() })
        .await?;

    Ok(Redirect::back())
}
```

`send` delivers messages immediately and waits for each provider to accept them. `to` accepts a reference to a single notifiable, a slice or `Vec` of notifiables, a `Vec` of references, an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), or a loaded [relationship](model-relationships.md#eager-loading) like `&invoice.user` or `&team.members`. To notify multiple teams at once:

```rust
let teams = Team::all().await?;

notification::to(&teams).send(WeeklySummary { report }).await?;
```

When a single notification implements `#[notification]` for more than one notifiable type, Rust can't infer the target type from `&Vec<T>`, `&Authenticated<T>`, or a loaded relationship wrapper. In that case, pass a slice or dereference the wrapper instead:

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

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

`queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email.

Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail).

If you queue a notification inside a [database transaction](database.md#transactions), Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved.

<a name="choosing-channels"></a>
## Choosing channels for each notifiable

By default, a notification is delivered on every channel defined in its `#[notification]` block. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. To control delivery per recipient, add a `channels` method to your notification. For example, suppose your users table has an `sms_alerts` column configured on a settings page:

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

<a name="mail-notifications"></a>
## Mail notifications

Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `mail` method returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`:

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Invoice #{invoice_id} is paid")]
pub struct InvoicePaidEmail {
    pub name: String,
    pub invoice_id: i64,
}
```

Laravel automatically attaches the notifiable's email address as the recipient, so the mailable does not need to specify `to`. To learn more about views, subjects, and attachments, see [writing mailables](mail.md#writing-mailables).

<a name="sms-notifications"></a>
## SMS notifications

Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development.

A notification's `sms` method returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead:

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters.

<a name="configuring-telnyx"></a>
### Configuring Telnyx

New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS:

```ini
LOG_LEVEL=info,laravel::sms=debug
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

<a name="sending-a-text-without-a-notification"></a>
### Sending a text without a notification

Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms::to`, then call `send` or `queue`:

```rust
use laravel::sms;

sms::to("+15555550123").send("Your sign-in code is 913642.").await?;

sms::to("+15555550123").queue("Your order shipped.").await?;
```

A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key.

To send from a second Telnyx account or messaging profile, register a named sender in `src/app.rs`:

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

A sender's `from` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when unset. Setting a number on the message itself overrides both.

Then name the sender when you send a text. Notifications always use the default sender:

```rust
sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

In your tests, `sms::fake()` records these texts instead of sending them:

```rust
let sms = sms::fake();

app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

sms.assert_sent_where(|message| {
    message.to() == "+15555550123" && message.text().contains("has shipped")
});
```

For texts that you queue, use `assert_queued_where` instead. To check that nothing was sent or queued, use `assert_nothing_sent`.

<a name="slack-notifications"></a>
## Slack notifications

Many teams already monitor Slack for deploys, payments, and operational alerts, making it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that trigger application code directly, such as refunding an invoice from a payment alert.

A notification's `slack` method returns a `slack::Message`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `Team`:

```rust
use laravel::notification;
use laravel::prelude::*;
use laravel::slack::{Button, Message, Section};

#[notification]
impl InvoicePaid {
    fn slack(&self, _team: &Team) -> laravel::Result<Message> {
        let url = route!(invoices::show, &self.invoice)?;
        let amount = format!("${:.2}", self.invoice.total as f64 / 100.0);

        Ok(Message::new(format!("Invoice #{} is paid", self.invoice.id))
            .section(Section::new("Invoice paid.").field("Amount", amount))
            .actions([Button::link("View invoice", url)]))
    }
}
```

Before you send it, [set up a Slack app](#setting-up-a-slack-app) and tell Laravel [which channel each team uses](#routing-slack-notifications).

<a name="setting-up-a-slack-app"></a>
### Setting up a Slack app

The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (alerts for your team, for example):

1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.

To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation.

When your messages include buttons or menus, also configure `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead.

<a name="routing-slack-notifications"></a>
### Routing Slack notifications

A notifiable implements `ReceivesSlack` to say where its Slack messages go. Suppose your teams table has a nullable `slack_channel_id` column:

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
    }
}
```

`Route::channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. Passing a user ID (`U0123ABCDEF`) posts to that user's direct messages with your app once you enable the **Messages Tab** under **App Home** in your Slack app's settings.

If you don't want to manage a bot token, use `Route::webhook` with the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon.

<a name="writing-slack-messages"></a>
### Writing Slack messages

Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="blocks"></a>
#### Blocks

A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath:

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

To add blocks to a message, chain their methods on `Message`. Slack displays them from top to bottom, in the order you add them:

```rust
use laravel::slack::{Button, Image, Message, Section};

let message = Message::new("Invoice #42 was paid")
    .header("Invoice paid")
    .section(
        Section::new("Taylor paid invoice *#42*.")
            .field("Amount", "$1,200")
            .field("Plan", "Pro")
            .accessory(Image::new("https://example.com/avatars/taylor.png", "Taylor")),
    )
    .divider()
    .image("https://example.com/charts/revenue.png", "Revenue this month")
    .actions([
        Button::link("View invoice", "https://example.com/invoices/42").primary(),
        Button::link("Billing", "https://example.com/billing"),
    ])
    .context(["Sent by Example"]);
```

| Method | Adds |
| --- | --- |
| `header(text)` | Large, bold, plain text |
| `section(section)` | A `Section`, or text for one |
| `divider()` | A line between blocks |
| `image(url, alt_text)` | An image |
| `actions(elements)` | Buttons and menus side by side |
| `context(elements)` | Small text and images |
| `block(block)` | Any [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks), including a `serde_json::Value` for blocks without a builder (like `rich_text`) |

A `Section` can contain markdown text, up to ten two-column fields, and a single accessory element (a button, menu, or image). `actions` and `context` accept an array of homogeneous elements, or a tuple when mixing element types (for example, `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`).

Use `Button::link(label, url)` to open a URL and `Button::action(label, action)` to trigger an [interactive action](#writing-actions). Chain `.primary()` for a green button, `.danger()` for a red button, and `.confirm("Refund $1,200?")` to require confirmation before firing the action.

> [!NOTE]
> To inspect a message's layout while designing it, print `message.builder_url()`, which opens Slack's Block Kit Builder preloaded with your blocks.

<a name="text-and-escaping"></a>
#### Text and escaping

Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, including `*bold*`, `_italic_`, and `` `code` ``.

To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is:

| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!` that escapes interpolated arguments unless they are `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user (`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself (for example, `<!here>`) |

Combine them with `markdown!`:

```rust
use laravel::slack;

let text = slack::markdown!(
    "{} deployed {} at {}",
    slack::mention("U0123ABCDEF"),
    slack::link("https://forge.test", "forge.test"),
    slack::date(laravel::now()),
);
```

Never pass text that users wrote to `Markdown::raw`.

<a name="message-options"></a>
#### Message options

Beyond blocks, `Message` supports options for threading and link previews: call `thread(ts)` to reply inside an existing thread, `reply_broadcast()` to also echo the reply to the channel, and `unfurl_links(false)` or `unfurl_media(false)` to disable automatic previews.

To post under another name or icon (a "Deploy bot" with a rocket, for example), call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them:

```rust
use laravel::slack::Message;

Message::new("Deploy finished.")
    .thread(&self.thread_ts)
    .unfurl_links(false)
    .username("Deploy bot")
    .icon_emoji(":rocket:")
```

Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too.

When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`.

<a name="buttons-and-menus"></a>
### Buttons and menus

Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked.

<a name="receiving-interactions"></a>
#### Receiving interactions

You only need to configure an interaction endpoint if your Slack messages include interactive action buttons (`Button::action`) or menus. If you only send one-way notifications or link buttons (`Button::link`), you can skip this setup.

1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL (like `https://example.com/api/slack/interactions`). If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.

Slack expects a response within three seconds, so `slack::interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to execute actions synchronously during the request.

<a name="writing-actions"></a>
#### Writing actions

An action is a serializable struct with `#[slack::action]` on the `impl` defining its async `handle` method. Actions are discovered automatically by Laravel as long as their module is declared in `src/lib.rs`, so you can define an action right alongside the notification that renders its button (for example, in `src/notifications/`), or group them into a dedicated `src/slack/` module as your application grows.

For example, suppose your users table has nullable `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button:

```rust
use laravel::model::update;
use laravel::slack::{self, Interaction};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Refund {
    pub invoice_id: i64,
}

#[slack::action]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        let user = User::first_where(User::slack_id.eq(interaction.user_id())).await?;

        let Some(user) = user else {
            return interaction.reply("Connect your Slack account to refund invoices.").await;
        };

        if !user.is_admin {
            return interaction.reply("Only admins can refund invoices.").await;
        }

        let mut invoice = Invoice::find_or_fail(self.invoice_id).await?;

        update!(invoice { refunded_at: laravel::now() }).await?;

        let message = slack::markdown!(
            "Invoice #{} refunded by {}",
            self.invoice_id,
            slack::mention(interaction.user_id()),
        );

        interaction.update(message).await
    }
}
```

Put the action in a button, and Slack sends it back with each click:

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

`handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`.

The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above.

Because actions run as [queued jobs](queues.md), `#[slack::action]` accepts the same options as [`#[job]`](queues.md#job-options), such as `queue`, `tries`, and a stable `name`:

```rust
#[slack::action(name = "refund", queue = "slack", tries = 3)]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        // ...
    }
}
```

> [!NOTE]
> To populate a user's `slack_id`, most apps either look it up by email using Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method (which requires the `users:read.email` bot scope) and cache the ID on the user, or store it when a user connects their Slack account via OAuth.

<a name="replying-to-the-user"></a>
#### Replying to the user

After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `reply`, which sends a message only they can see. When the refund goes through, it calls `update`, which replaces the original message, button included, so the whole channel sees the result.

`Refund` passes text to both methods, but you may also pass a `slack::Message` with blocks:

```rust
use laravel::slack::{Message, Section};

interaction
    .update(
        Message::new("Invoice #42 refunded")
            .section(Section::new("Invoice *#42* has been refunded.")),
    )
    .await?;
```

To remove the original message instead, call `interaction.delete()`. Slack accepts up to five responses to each click, within 30 minutes. After that, send another notification.

<a name="menus"></a>
#### Menus

To offer several choices, add a menu to `actions` or place one beside a section's text with `Section::accessory`. A `Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `incident_id` and a `Level` enum:

```rust
use laravel::slack::{Message, Select};

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });

Message::new("Incident #7 opened").actions([priority])
```

Slack has other menus too:

| Menu | Shows |
| --- | --- |
| `Overflow::new()` | A compact "⋯" button with up to five options, added like a `Select`'s |
| `UsersSelect::new(label, action)` | The workspace's users. Call `interaction.selected_user()` in `handle` to get the chosen user's ID. |
| `ConversationsSelect::new(label, action)` | The workspace's channels and conversations. Call `interaction.selected_conversation()` in `handle` to get the chosen one's ID. |

<a name="posting-to-your-users-workspaces"></a>
### Posting to your users' workspaces

A platform that notifies its customers (for example, with deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace.

<a name="distributing-your-app"></a>
#### Distributing your app

1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL (for example, `https://example.com/slack/callback`). It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

Laravel reads both values into your `slack` configuration so `slack::authorize_url` and `slack::install` use them automatically.

<a name="adding-the-app-to-a-workspace"></a>
#### Adding the app to a workspace

Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team.

Suppose each user has a `team_id` column and your `Team` model defines a nullable `slack_channel_id` column along with an [encrypted](encryption.md#encrypting-model-columns) `slack_bot_token: Option<Encrypted<String>>` column. `slack::authorize_url` builds Slack's consent screen URL with your client ID, the requested scopes, and the `state`. After the customer approves your app, `slack::install` exchanges the code Slack sends back for the workspace's bot token and the channel the customer picked, and the callback stores both on the team:

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::slack;

pub async fn connect(session: Session) -> laravel::Result<Redirect> {
    let state = laravel::str::random(40);

    session.put("slack_state", &state);

    Ok(Redirect::to(slack::authorize_url(
        &state,
        ["chat:write", "incoming-webhook"],
    )?))
}

#[laravel::query]
pub struct Callback {
    code: String,
    state: String,
}

pub async fn callback(
    user: Authenticated<User>,
    session: Session,
    Query(Callback { code, state: sent }): Query<Callback>,
) -> laravel::Result<Redirect> {
    let state = session.pull::<String>("slack_state");
    laravel::abort_unless(state.as_deref() == Some(sent.as_str()), 403)?;

    let installation = slack::install(&code).await?;

    let mut team = Team::find_or_fail(user.team_id).await?;

    update!(team {
        slack_channel_id: installation.webhook.map(|webhook| webhook.channel_id),
        slack_bot_token: installation.bot_token,
    })
    .await?;

    Ok(Redirect::to("/settings/notifications"))
}
```

When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`.

Register both handlers in `routes::web` for authenticated users so the session middleware is active. Assuming the handlers live in `http::handlers::slack_app`:

```rust
use laravel::auth::Authenticate;

pub fn routes(route: &mut Router) {
    route.middleware(Authenticate).group(|route| {
        route.get("/slack/connect", slack_app::connect);
        route.get("/slack/callback", slack_app::callback);
    });
}
```

Then link to the first route with an **Add to Slack** button on your team's settings page:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
#### Routing to an installation

Once a team has connected their workspace, update your `ReceivesSlack` implementation to authenticate each notification with that team's own bot token rather than the global `SLACK_BOT_TOKEN`. Because `slack_bot_token` is an `Encrypted<String>` column, Laravel decrypts it automatically when the model loads, so you can pass it straight to `.token(...)`:

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        Some(
            Route::channel(self.slack_channel_id.as_deref()?)
                .token(self.slack_bot_token.as_ref()?.as_str()),
        )
    }
}
```

Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope.

<a name="package-channels"></a>
## Package channels

Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages.

<a name="sending-through-a-package-channel"></a>
### Sending through a package channel

To send through a package channel, annotate a method in your `#[notification]` impl with `#[via(..)]` and the channel type. For example, suppose a `discord_notifications` package provides a `Discord` channel sending a `DiscordMessage` to a webhook URL:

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

The notifiable implements `Receives<Discord>`, whose `route` method returns the destination value defined by the package. Suppose your users table has a nullable `discord_webhook_url` column:

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

As with built-in channels, a package channel is included by default whenever `Receives<Discord>::route` returns `Some`. If your notification defines a [`channels`](#choosing-channels) method to select channels per recipient, include the package channel by passing its channel type to `channels.add`:

```rust
use discord_notifications::Discord;
use laravel::notification;
use laravel::notification::{Mail, Selected};

#[notification]
impl InvoicePaid {
    // `mail`, `sms`, and `discord` as before...

    fn channels(&self, user: &User, channels: &mut Selected<Self, User>) {
        channels.add(Mail);

        if user.discord_alerts {
            channels.add(Discord);
        }
    }
}
```

Passing a channel type to `channels.add` is type-checked: the code will only compile if the notification defines a `#[via(Discord)]` method and the notifiable implements `Receives<Discord>`.

<a name="writing-a-channel"></a>
### Writing a channel

A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide:

```rust
use laravel::http::client;
use laravel::notification;
use serde::{Deserialize, Serialize};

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
        client::post(webhook_url)
            .redact_url()
            .json(&message)
            .ensure_successful()
            .await?;

        Ok(())
    }

    fn check(message: &DiscordMessage) -> laravel::Result<()> {
        if message.content.chars().count() > 2000 {
            return Err(laravel::abort_with(
                500,
                "a Discord message holds at most 2,000 characters",
            ));
        }

        Ok(())
    }
}
```

`send`'s argument types become the channel's route and message types. Both must implement `Serialize` and `Deserialize`, because a queued job stores them. `send` runs in the application's context, so it may read configuration and resolve services, including a [config section](configuration.md#your-own-config-sections) that holds an API token.

The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters.

When `send` returns an error, a queued notification tries again, unless the error came from a `4xx` response other than `408`, `409`, or `429`. The error that `ensure_successful` returns for a deleted webhook's `404` already stops the retries. If your channel sends through a provider's own client crate, or the provider reports failures another way, return a `laravel::queue::Refused` error for a message that can never be delivered. For example, if a chat provider's reply has an `error` field that says the user blocked your bot, `send` may check it before it returns:

```rust
use laravel::queue::Refused;

if reply.error.as_deref() == Some("bot_blocked") {
    return Err(Refused::new("the user blocked the bot").into());
}
```

The reason you pass to `Refused::new` appears in your logs and with the failed job, so leave out secrets such as a webhook URL.

When you queue a notification for a custom channel, Laravel records the channel's `name` in the queued job payload so workers know which channel's `send` function to invoke. If you omit `name`, Laravel defaults to the struct's full Rust module path (for example, `discord_notifications::channels::Discord`).

Giving your channel an explicit `name` decouples queued jobs from your module layout. That way, if you later move the struct to another module or rename it, jobs already sitting in the queue continue to run without failing:

```rust
#[notification::channel(name = "discord")]
impl DiscordWebhook {
    async fn send(webhook_url: String, message: DiscordMessage) -> laravel::Result<()> {
        // ...
    }
}
```

<a name="testing"></a>
## Testing

Most tests should check that your code sent a notification, not that a provider delivered it. `notification::fake()` records notifications instead of sending them. The fake still builds and renders each message as a real send would, so a template error or an invalid phone number fails the test:

```rust
use laravel::model::create;
use laravel::notification;
use laravel::testing::prelude::*;

#[laravel::test]
async fn paying_an_invoice_notifies_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let invoice = create!(Invoice { user_id: user.id, total: 120_000 }).await?;

    let notifications = notification::fake();

    app.post(format!("/invoices/{}/pay", invoice.id)).await.assert_redirect();

    notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
        sent.notification().invoice.id == invoice.id && sent.sms().is_none()
    });

    Ok(())
}
```

The predicate receives a `SentNotification`. Call `notification()` to get the original notification, and `queued()` to check whether it was queued or sent right away. Each channel's message is available too, as the sections below show. When a channel was skipped, its message is `None`. Taylor has no phone number in this test, so `sent.sms()` is `None`.

The fake has these assertions, which count both sent and queued notifications:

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

While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other emails and text messages.

<a name="testing-mail-notifications"></a>
### Mail notifications

To check the email a user receives, call `mail()` for the rendered email, or `mailable::<M>()` for the mailable that built it:

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.mail()
        .is_some_and(|email| email.subject() == format!("Invoice #{} is paid", invoice.id))
        && sent.mailable::<InvoicePaidEmail>().is_some_and(|mail| mail.name == user.name)
});
```

<a name="testing-sms-notifications"></a>
### SMS notifications

To check a text message, call `sms()`. The user needs a phone number in your test, or Laravel skips the text:

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.sms().is_some_and(|sms| sms.text().contains("Thanks!"))
});
```

<a name="testing-slack-notifications"></a>
### Slack notifications

To check a Slack message, pass the `Slack` channel to `message`. Its `text()` returns the text you gave `Message::new`, with any `&`, `<`, or `>` escaped. Here, `team` is a `Team` with a `slack_channel_id`:

```rust
use laravel::notification::Slack;

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>()
        .is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

To check a message's blocks, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the JSON in the request to `slack.com/api/chat.postMessage`.

<a name="testing-package-channels"></a>
### Package channels

Package channels work the same way. Pass the package's channel to `message`, and you'll get back the message type it defines:

```rust
use discord_notifications::Discord;

notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.message::<Discord>()
        .is_some_and(|message| message.content.contains(&format!("Invoice #{}", invoice.id)))
});
```
