# Mail

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
    - [Defining your own mailers](#defining-your-own-mailers)
- [Writing mailables](#writing-mailables)
    - [Building the message yourself](#building-the-message-yourself)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout](#customizing-the-layout)
    - [Customizing the components](#customizing-the-components)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Sending transactional email such as order confirmations and password resets should be clean and predictable. With `laravel::mail`, you represent each type of email as a mailable struct whose fields populate an email [view](views.md), and deliver it through Resend, Amazon SES, or a custom transport.

Laravel does not bundle an SMTP transport out of the box, though applications and packages may add one by [writing a custom transport](#writing-a-transport).

<a name="configuration"></a>
## Configuration

The mail configuration names the default mailer, the sender, and the mailers themselves. To get started, set these variables in `.env`:

| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't set its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The default queue connection and queue |
| `MAIL_TRIES`, `MAIL_BACKOFF` | How many times a worker tries each [queued email](#queueing-mail), and the seconds between tries, separated by commas | `3` and `10,60` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |

<a name="mailers"></a>
### Mailers

Each mailer sends email through a transport:

| Transport | Description |
| --- | --- |
| `resend` | Sends through [Resend's API](#resend). |
| `ses` | Sends through [Amazon SES](#amazon-ses). Requires the `ses` feature. |
| `log` | Writes each email to the application log instead of sending. |
| `failover` | Tries mailers in order until one succeeds when [failing over](#failing-over). |

The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, subject, and plain-text body at `info`, and the HTML body at `debug`, so you can read what your application would have sent.

To send one email through a mailer other than the default (like the `ses` mailer), start with `mail::mailer` instead of `mail::to`:

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
### Resend

[Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_API_KEY` to your API key, and select the mailer:

```ini
MAIL_MAILER=resend
RESEND_API_KEY=re_123
```

<a name="transport-options"></a>
#### Templates and topics

Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads:

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(
        resend::Template::new("welcome")
            .variable("CTA_LINK", "https://acme.test/start"),
    );

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send.

<a name="amazon-ses"></a>
### Amazon SES

To send mail through Amazon SES, enable Laravel's `ses` Cargo feature:

```shell
cargo add laravel-rust --features ses
```

The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, like a server's IAM role. If you verified your domain in a different region from `AWS_DEFAULT_REGION`, set `SES_REGION` to that region. You may also set `SES_CONFIGURATION_SET` to use a configuration set for every email:

```ini
MAIL_MAILER=ses
SES_REGION=eu-west-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
### Failing over

When your provider has an outage, a failover mailer sends through a backup. The built-in `failover` mailer tries `resend`, then `ses`, and logs a warning when one fails before moving on to the next. To use it, select it as your default mailer:

```ini
MAIL_MAILER=failover
```

To fail over in a different order, or between other mailers, [define your own](#defining-your-own-mailers) `failover` mailer:

```rust
mail.add_mailer("failover", MailerConfig::failover(["ses", "resend"]));
```

<a name="defining-your-own-mailers"></a>
### Defining your own mailers

When you need another mailer beyond the defaults, such as a second Resend account for marketing email, create a `src/config/mail.rs` [configuration file](configuration.md#config-files). Start from `Mail::from_env`, which already includes the mailers above, and add yours:

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, Resend};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("marketing", Resend::new(env.require::<String>("RESEND_MARKETING_KEY")));

    mail
}
```

Then add the file to `src/config/mod.rs`:

```rust
mod mail;
```

You may then send through the mailer by name: `mail::mailer("marketing")`.

<a name="writing-mailables"></a>
## Writing mailables

A mailable is a struct representing one kind of email, typically placed in `src/mail.rs`. Derive `Mailable` to expose its fields directly to its email view. For example, suppose your application has an `Order` [model](models.md):

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name (`{{ order.id }}`), so each field's type must implement `Serialize`.

By default, `#[derive(Mailable)]` renders that view as the email's HTML body and automatically generates a matching [plain-text version](#plain-text-versions) from it, ensuring mail clients and spam filters receive both formats without you having to maintain two separate templates.

You can customize the subject, HTML view, and plain-text view using options in `#[mail(..)]`. If you omit `subject`, Laravel converts the struct name into words (`"Order Shipped"`). Subject strings may also interpolate struct fields using `{field}` placeholders, and `view` overrides the default template path:

```rust
#[derive(Mailable)]
#[mail(subject = "Order #{order_id} has shipped", view = "mail.shipped")]
pub struct OrderShipped {
    pub order_id: i64,
    pub url: String,
}
```

When the subject depends on more than its placeholders, such as a condition or a [plural](localization.md#plurals), write a method and name it as the `subject`:

```rust
use laravel::lang;

#[derive(Mailable)]
#[mail(subject = Self::subject)]
pub struct CartReminder {
    pub name: String,
    pub items: u32,
}

impl CartReminder {
    fn subject(&self) -> String {
        lang::choice!(
            self.items,
            ":name, you left :count item in your cart",
            ":name, you left :count items in your cart",
            name = self.name,
        )
    }
}
```

If you prefer to write a dedicated plain-text template instead of using the generated text body, pass `text` alongside `view` (or specify `text` on its own to send a plain-text-only email):

```rust
#[derive(Mailable)]
#[mail(
    subject = "Your order has shipped",
    view = "mail.shipped",
    text = "mail.shipped-text",
)]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

When a mailable needs computed fields (like a route URL or a formatted total), define a constructor on the struct so callers do not have to build those values every time they send the email. Because you construct the mailable inside your handler or job, the constructor has access to `route!`, `laravel::config()`, and the current request context:

```rust
use laravel::prelude::*;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = route!(orders::show, &order)?;

        Ok(Self { order, url })
    }
}
```

You can also annotate struct fields to set recipients and attachments directly on the mailable. `#[mail(to)]`, `#[mail(cc)]`, `#[mail(bcc)]`, and `#[mail(reply_to)]` accept any type that converts into [recipients](#recipients) while keeping the field available in your template, whereas `#[mail(attach)]` attaches an [`Attachment`](#attachments) without passing it to the template:

```rust
use laravel::mail::{Attachment, Mailable};

#[derive(Mailable)]
pub struct InvoicePaid {
    #[mail(to)]
    pub user: User,
    pub total: String,
    #[mail(attach)]
    pub pdf: Attachment,
}
```

<a name="building-the-message-yourself"></a>
### Building the message yourself

For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send:

```rust
use laravel::mail::{Mailable, Message};
use laravel::prelude::*;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = route!(orders::show, &self.order)?;

        Ok(Message::new()
            .subject(format!("Order #{} has shipped", self.order.id))
            .view(view("mail.order-shipped", data! { order => self.order, url }))
            .tag("category", "shipping"))
    }
}
```

`Message` is a builder with these methods:

| Method | Sets |
| --- | --- |
| `from` | The sender, instead of `MAIL_FROM_ADDRESS`. |
| `reply_to` | Addresses that replies go to. |
| `to`, `cc`, `bcc` | Recipients, added to the recipients the send names. |
| `subject` | The subject. |
| `view` | The HTML body, and a text body generated from the same view. |
| `html`, `text` | The HTML or plain text body on its own, from a `View` or a string. |
| `attach` | An [attachment](#attachments). |
| `embed` | An [inline image](#inline-images). |
| `header` | A custom header, like `List-Unsubscribe`. |
| `tag` | A name and a value that the provider stores with the email, for filtering and webhooks. |
| `with` | An option for one provider, like a [Resend template](#transport-options). |

`build` borrows `&self` so the [mail fake](#testing) can retain the mailable for assertions in tests. Pass fields by reference (`.to(&self.user)` and `.text(&self.summary)`), and clone owned values when needed (for example, `.attach(self.pdf.clone())`, since `Attachment` shares its underlying bytes cheaply).

Because `Message` itself implements `Mailable`, you may send quick one-off emails without defining a dedicated struct:

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
## Mail views

Mail views are standard [views](views.md) stored in `resources/views`. Extending `laravel::mail.message` wraps your email in Laravel's default responsive layout, complete with a branded header (displaying your logo or `APP_NAME` linked to `APP_URL`) and footer. Place your email's body inside the `content` block:

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>
        Thanks for shopping with us! We've packed up order #{{ order.id }} and handed it
        to the carrier.
    </p>
    <p>
        Use the tracking link below for the latest updates. It may take a few hours for
        the first scan to appear.
    </p>

    {% call mail.panel() %}
        <strong>Estimated delivery</strong><br>
        {{ order.eta }}
    {% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`.

To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images.

<a name="mail-components"></a>
### Mail components

![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp)

Laravel's built-in mail components give your emails a clean, modern design that looks great out of the box and works well for most applications, saving you from wrestling with email HTML and inline styles. Import the [macro components](templates.md#components-with-macros) from `laravel::mail.components` in each view that uses them, as shown above:

| Component | Shows |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | A link styled as a button: black, or white with a border when `color` is `"secondary"`. `align` also takes `"center"` and `"right"` |
| `{% call mail.panel() %}..{% endcall %}` | A box that sets content apart |
| `{% call mail.table() %}..{% endcall %}` | A wrapper for an HTML `<table>` |
| `{% call mail.subcopy() %}..{% endcall %}` | Fine print below the body. Put it in the `subcopy` block |
| `mail.header(name, url, logo=none)` | The header row that `laravel::mail.message` shows |
| `{% call mail.footer() %}..{% endcall %}` | The footer row that `laravel::mail.message` shows |

`laravel::mail.message` has these blocks:

| Block | Holds | Default |
| --- | --- | --- |
| `content` | The email's body | Empty |
| `subcopy` | Fine print, like the button's URL | Empty |
| `header` | The header row | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | The footer row | `© {{ app_name }}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |

Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`.

<a name="plain-text-versions"></a>
### Plain text versions

Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email by rendering the template with simplified component markup and converting that HTML into plain text. The order email above becomes:

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42/track

© Acme. All rights reserved.
```

During the second render, the `mail_text` variable is true, so your own views may leave out markup that has no place in text (`{% if not mail_text %}<img src="..." alt="">{% endif %}`). To write the text body yourself, pass a view or a string to `text`, or set the `text` option on a derived mailable.

<a name="customizing-the-layout"></a>
### Customizing the layout

To give every email the same footer, header, or extra CSS, write your own base view. Extend `laravel::mail.message` and override its blocks:

```html
<!-- resources/views/mail/base.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block footer %}
    {% call mail.footer() %}
        Acme Inc. · <a href="{{ url('/settings/email') }}">Email preferences</a>
    {% endcall %}
{% endblock %}

{% block head %}
    <style>.content h1 { font-size: 20px; }</style>
{% endblock %}
```

Then extend your base view instead of `laravel::mail.message`:

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "mail.base" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

The generated text body uses your blocks too. CSS in the `head` block may restyle headings, paragraphs, links, lists, and tables. It can't change the components' colors, because some mail clients ignore `<style>` blocks, so the components set their styles inline. To change those, [copy the components](#customizing-the-components).

<a name="customizing-the-components"></a>
### Customizing the components

To change the components or the frame itself, copy the framework's view from its `resources/views/mail/` directory into `resources/views/vendor/laravel/mail/`, keep the file name, and edit your copy. Laravel uses your copy in place of its own:

| Framework view | Your copy |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |

A copy of `components.html` replaces every component, so keep the ones you don't change. In a component, `{% if mail_text %}` chooses the markup of the text render.

<a name="previewing-mail"></a>
### Previewing mail

While designing an email, you can preview it directly in your browser without sending it. Structs deriving `Mailable` implement `IntoResponse` automatically, so a development route can return a mailable directly:

```rust
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<OrderShipped> {
    OrderShipped::new(order)
}
```

`Message` and `Email` also implement `IntoResponse`. For a mailable that implements `Mailable` manually (without `#[derive(Mailable)]`), pass it to `mail::render` and return the rendered `Email`:

```rust
use laravel::mail::{self, Email};
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<Email> {
    mail::render(OrderShipped::new(order)?)
}
```

Both render the email's HTML body when present, or fall back to its plain-text body for text-only emails.

<a name="sending-mail"></a>
## Sending mail

To send a mailable, specify its recipients with `mail::to` and call `queue`, `send`, or `send_background`. Most handlers should `queue` email so HTTP responses don't wait on the mail provider and queue workers can retry transient failures:

```rust
use laravel::mail;
use laravel::prelude::*;

use crate::mail::OrderShipped;
use crate::models::Order;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::query().with(Order::user).find_or_fail(id).await?;

    // Ship the order...

    mail::to(&order.user).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone (`OrderShipped::new(order.clone())?`).

All three delivery methods render and validate the email immediately before returning, so template errors or invalid addresses surface at the call site before anything reaches your mail provider:

- **`queue`** pushes the rendered email onto your [queue](#queueing-mail), returning immediately while queue workers deliver it with automatic retries that survive crashes and deploys.
- **`send`** delivers the email synchronously and waits for the provider's response, which is useful inside a console command or a background job that already handles retries:

```rust
mail::to(&order.user).send(OrderShipped::new(order)?).await?;
```

- **`send_background`** spawns an in-process task to deliver the email without waiting on the provider or requiring a queue worker, though it will not retry or survive a restart.

If a mailable already defines its recipient using `#[mail(to)]`, you can skip `mail::to` altogether and pass the mailable straight to `mail::queue`, `mail::send`, or `mail::send_background`:

```rust
mail::queue(InvoicePaid { user, total, pdf }).await?;
```

<a name="recipients"></a>
### Recipients

`to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, for example in `src/models/user.rs`:

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

Once implemented, you can pass `&User` (as well as loaded relationships like `&order.user` or `&team.members`, plain email strings, `(email, name)` pairs, or collections of them) to `to`, `cc`, and `bcc`:

```rust
mail::to(&user);
mail::to(&order.user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

The same conversion covers [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so handlers can send directly to the signed-in user. For example, suppose your application defines a `Welcome` mailable:

```rust
use laravel::auth::Authenticated;

pub async fn resend_welcome(user: Authenticated<User>) -> laravel::Result<&'static str> {
    mail::to(&user).queue(Welcome).await?;

    Ok("We've sent the welcome email again.")
}
```

<a name="queueing-mail"></a>
### Queueing mail

`queue` sends the email from a [queue worker](queues.md#running-the-worker), which retries it when the provider fails. Before you await it, you may delay the email and choose where its job goes. In the `ship` handler above:

```rust
use laravel::time::ToSpan;

mail::to(&order.user)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
    .await?;
```

A worker tries to send each queued email three times. It waits 10 seconds before the second try and a minute before the third. If your mail provider is down for longer than that, the email becomes a [failed job](queues.md#failed-jobs), and the customer doesn't receive it. To keep trying for longer, set `MAIL_TRIES` and `MAIL_BACKOFF` in `.env`. These variables cover all queued email, including the password reset and verification emails that Laravel sends:

```ini
MAIL_TRIES=8
MAIL_BACKOFF=10,60,600
```

With these values, the worker waits 10 seconds, then a minute, then 10 minutes before each remaining try. To choose different values for one email, call `tries` and `backoff` when you queue it:

```rust
mail::to(&order.user)
    .queue(OrderShipped::new(order)?)
    .tries(5)
    .backoff([30.seconds(), 5.minutes()])
    .await?;
```

Laravel renders the email when you queue it, and encrypts it with your application key, so password reset links and other secrets are safe in the queue. Like every job, the email waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it.

The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `send`:

```rust
use laravel::mail;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct SendDeliveryUpdate {
    pub order_id: i64,
}

#[job]
impl SendDeliveryUpdate {
    async fn handle(self) -> laravel::Result<()> {
        let order = Order::query()
            .with(Order::user)
            .find_or_fail(self.order_id)
            .await?;

        mail::to(&order.user).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
### Sending in the background

If you want to send an email without waiting for your mail provider and without running a queue worker, call `send_background`. Unlike `send` and `queue`, `send_background` is synchronous (no `.await` needed) because it renders the email immediately and hands off delivery to an in-process background task:

```rust
mail::to(&order.user).send_background(OrderShipped::new(order)?)?;
```

If called inside a database transaction, the background send waits until the transaction commits before delivering the email, and any delivery errors are reported automatically. Because background tasks are not persisted, they are not retried on failure and will not survive a process restart or deploy, so use [`queue`](#queueing-mail) for email that must be delivered reliably.

<a name="attachments"></a>
## Attachments

To attach files to a derived mailable, add an `Attachment` field annotated with `#[mail(attach)]` (or chain `.attach(..)` when [building a `Message` manually](#building-the-message-yourself)):

```rust
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
#[mail(subject = "Invoice #{number}")]
pub struct InvoicePaid {
    pub number: i64,
    #[mail(attach)]
    pub invoice: Attachment,
    #[mail(attach)]
    pub terms: Attachment,
}

mail::to(&user)
    .queue(InvoicePaid {
        number,
        invoice: Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")),
        terms: Attachment::from_path("resources/terms.pdf"),
    })
    .await?;
```

An email's attachments may total up to 25 MiB. You can chain `.name(..)` and `.content_type(..)` on any `Attachment` to override the filename and MIME type shown to the recipient (by default, the name comes from the path or URL and the MIME type is inferred from the extension).

#### Attaching files from disk or URLs

Use `Attachment::from_path` to attach a file shipped with your application (relative to the application base path), or `Attachment::from_url` to attach a remote file over HTTPS. Both read the file when the email is sent:

```rust
let terms = Attachment::from_path("resources/terms.pdf");

let guide = Attachment::from_url("https://acme.test/guides/onboarding.pdf")
    .name("Onboarding.pdf")
    .content_type("application/pdf");
```

#### Attaching in-memory bytes and uploads

Use `Attachment::from_bytes` when you already have the file's contents in memory (a generated `Vec<u8>` or `String`), or `Attachment::from_upload` to attach an [uploaded file](requests.md#files), such as the `receipt` field of a validated form:

```rust
let invoice = Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf"));

let receipt = Attachment::from_upload(&form.receipt).await?;
```

#### Attaching files from storage

Use `Attachment::from_storage` (for your default [storage disk](filesystem.md)) or `Attachment::from_storage_disk` to attach a file stored on disk or S3.

Whereas `from_bytes` and `from_upload` serialize the full file bytes into a queued email's job payload, storage attachments store only the file path and read the file when the worker sends the email. For queued emails with large files, store the upload on a shared disk first and attach it with `from_storage_disk`:

```rust
use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::mail::{self, Attachment, Mailable};
use laravel::prelude::*;

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreContract {
    #[validate(required, mimes("pdf"))]
    contract: UploadedFile,
}

pub async fn store(
    user: Authenticated<User>,
    Valid(form): Valid<StoreContract>,
) -> laravel::Result<Redirect> {
    let path = form.contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path)
                .name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

Because `store` generates a random filename, chain `.name(..)` so the recipient sees a friendly filename. Make sure the file remains on disk until the email and any retries complete; clean up old attachments with a storage lifecycle rule or a [scheduled task](scheduling.md).

<a name="inline-images"></a>
### Inline images

To show an image inside the email, rather than as an attachment, `embed` it under a content ID. The HTML body, or a mail view, shows it with a `cid:` URL:

```rust
use laravel::mail::{Attachment, Message};

Message::new()
    .subject("Welcome to Acme")
    .embed("logo", Attachment::from_path("resources/images/logo.png"))
    .html(r#"<img src="cid:logo" alt="Acme"><p>Thanks for signing up.</p>"#)
```

<a name="tracing-and-logging"></a>
## Tracing and logging

Laravel [traces](tracing.md) each email in a `mail.render` span and a `mail.send` span. The spans carry the mailable's type, the mailer, and IDs, but not addresses, subjects, or bodies. A queued email's job continues the trace of the code that queued it. Each successful send also writes a `debug` line under the `laravel::mail` target, as [Framework log lines](logging.md#framework-log-lines) describes.

<a name="writing-a-transport"></a>
## Writing a transport

To deliver email through another provider, implement the `laravel::mail::Transport` trait. For example, this Postmark transport uses Laravel's [HTTP client](http-client.md) so you can test it cleanly with the HTTP fake:

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};
use serde::Deserialize;
use serde_json::json;

pub struct PostmarkTransport {
    pub token: String,
}

#[derive(Deserialize)]
struct Accepted {
    #[serde(rename = "MessageID")]
    id: String,
}

impl Transport for PostmarkTransport {
    async fn send(&self, email: &Email) -> laravel::Result<SentMessage> {
        let to: Vec<String> = email.to().iter().map(ToString::to_string).collect();

        let accepted: Accepted = client::post("https://api.postmarkapp.com/email")
            .header("X-Postmark-Server-Token", &self.token)
            .json(json!({
                "From": email.from().to_string(),
                "To": to.join(","),
                "Subject": email.subject(),
                "HtmlBody": email.html(),
                "TextBody": email.text(),
            }))
            .ensure_successful()
            .await?
            .json()?;

        Ok(SentMessage::new(accepted.id))
    }
}
```

The transport receives an email that Laravel has already rendered and validated. Return provider errors from `send` so queue workers retry failed deliveries. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email immediately without retrying because repeating the request would receive the same rejection.

Some providers accept the request with a `200` response, then report in its body that they can't deliver the email, such as when the recipient's address has bounced before. To fail those emails without retrying, return a `laravel::queue::Refused` error. For example, if the provider's response has a `bounced` field, `send` may check it before it returns the message's ID:

```rust
use laravel::queue::Refused;

if accepted.bounced {
    return Err(Refused::new("the recipient's address bounced").into());
}
```

Register the transport driver and add a mailer for it in `src/app.rs`. The driver factory runs lazily on the mailer's first send (if you are shipping a reusable transport as a crate, register it inside a [service provider](packages.md#service-providers) instead):

```rust
// src/app.rs
use laravel::Application;
use laravel::config::mail::MailerConfig;

pub struct PostmarkConfig {
    pub token: String,
}

Application::configure()
    .with_config(|config, env| {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });

        config
            .mail
            .add_mailer("postmark", MailerConfig::custom("postmark"));
    })
    .with_services(|app| {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    })
```

Then select the mailer and supply its token in `.env`:

```ini
MAIL_MAILER=postmark
POSTMARK_TOKEN=pm_123
```

A custom transport may also define provider-specific options (like Resend's templates and topics) by implementing `TransportOption`:

```rust
use laravel::mail::TransportOption;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

Attach the option when building a `Message` with `with`, then read it inside your transport's `send` method using `email.option`:

```rust
// When building the message...
Message::new()
    .subject("Product updates")
    .view(view("mail.updates", data! {}))
    .with(MessageStream("broadcast".into()));

// Inside PostmarkTransport::send...
let stream = email
    .option::<MessageStream>()?
    .map(|option| option.0)
    .unwrap_or_else(|| "outbound".into());
```

<a name="testing"></a>
## Testing

When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views. It also reads each file attached with `from_path` or `from_storage`, so a template error or a missing attachment fails the test, even for an email you queue:

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let order = create!(Order { user_id: user.id, total: 2500 }).await?;

    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_to::<OrderShipped>(&user);

    Ok(())
}
```

`assert_queued_to` checks the email's `To` recipients. You may pass a user that converts to an `Address` or an email address. If your application sends the email immediately, use `assert_sent_to` instead:

```rust
mail.assert_sent_to::<OrderShipped>("taylor@laravel.com");
```

If the customer has several orders, you may want to check which order the email was about. Use `assert_queued_where` to check the recipient and the order on the same email. The assertion passes if at least one queued email matches both conditions:

```rust
mail.assert_queued_where::<OrderShipped>(|queued| {
    queued.has_to(&user.email) && queued.mailable().order.id == order.id
});
```

`send` and `send_background` count as sent, and `queue` counts as queued:

| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | A mailable of type `T` was sent, or queued, at least once |
| `assert_sent_to::<T>(recipient)`, `assert_queued_to::<T>(recipient)` | The recipient appears in `To` on a sent or queued email of type `T` |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | A sent, or queued, email of type `T` matches the predicate |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | A mailable of type `T` was sent, or queued, exactly `count` times |
| `assert_not_sent::<T>()` | No mailable of type `T` was sent or queued |
| `assert_nothing_sent()` | No email was sent or queued |
| `sent::<T>()`, `queued::<T>()` | Each sent, or queued, email of type `T` with its mailable, in order |

The predicate passed to `assert_sent_where` or `assert_queued_where` receives the recorded email, which provides `subject()`, `html()`, `text()`, `has_to`, `has_cc`, `has_bcc`, and `mailable()` to inspect both the rendered message and the original mailable's fields:

```rust
mail.assert_sent_where::<OrderShipped>(|sent| {
    sent.has_to("taylor@laravel.com")
        && sent.has_cc("sales@example.com")
        && sent.subject() == "Your order has shipped"
        && sent.html().is_some_and(|html| html.contains("Track your order"))
        && sent.mailable().order.id == order.id
});
```

For a queued email, the predicate can also verify which queue connection, queue name, and delay were configured via `connection()`, `queue()`, and `delay()`:

```rust
mail.assert_queued_where::<OrderShipped>(|queued| {
    queued.connection() == "redis"
        && queued.queue() == "mail"
        && queued.delay() == 10.minutes()
});
```

To test a mailable on its own without going through a route, render it with `mail::render` and inspect the returned `Email`:

```rust
let email = mail::render(OrderShipped::new(order)?)?;

assert_eq!(email.subject(), "Your order has shipped");
assert!(email.text().unwrap().contains("Order #42 is on its way."));
```
