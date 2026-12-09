# Mail

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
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

Most applications email their users, such as an order confirmation when an order ships or a link that resets a forgotten password. With `laravel::mail`, you describe each kind of email as a mailable, a struct whose fields fill in an email [view](views.md). Then you send it through Resend, Amazon SES, or a transport of your own.

Laravel doesn't include an SMTP transport. A package can add one, as [Writing a transport](#writing-a-transport) describes.

<a name="configuration"></a>
## Configuration

The mail configuration names the default mailer, the sender, and the mailers themselves. Most applications only set these variables in `.env`:

| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't set its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The default queue connection and queue |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |

The skeleton defines its mailers in `src/config/mail.rs`, where you may add your own:

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, MailerConfig, Resend, Ses};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("resend", Resend::from_env(env));
    mail.add_mailer("ses", Ses::from_env(env));
    mail.add_mailer("log", MailerConfig::Log);
    mail.add_mailer("failover", MailerConfig::failover(["resend", "ses"]));

    mail
}
```

<a name="mailers"></a>
<a name="choosing-a-mailer"></a>
### Mailers

Each mailer sends email through a transport:

| Transport | Sends email |
| --- | --- |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). Needs the `ses` feature. |
| `log` | Nowhere. It writes each email to the log. |
| `failover` | Through the first of several other mailers that works. See [Failing over](#failing-over). |

The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at `info`, and the bodies at `debug`, so you can read what your application would have sent.

To send one email through a mailer other than the default, such as the `ses` mailer from your configuration, start with `mail::mailer` instead of `mail::to`. With the `OrderShipped` mailable from [Sending mail](#sending-mail):

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
### Resend

[Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer:

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
#### Templates and topics

Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads:

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(resend::Template::new("welcome").variable("CTA_LINK", "https://acme.test/start"));

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send.

<a name="amazon-ses"></a>
### Amazon SES

To send through Amazon SES, enable Laravel's `ses` feature in your `Cargo.toml`:

```toml
laravel-rust = { path = "../rust-framework", features = ["ses"] }
```

The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, such as a server's IAM role. `SES_CONFIGURATION_SET` sends every email with that configuration set:

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
### Failing over

When your provider has an outage, a failover mailer sends through a backup. `MailerConfig::failover(["resend", "ses"])` defines a mailer that tries each mailer in order, logs a warning when one fails, and moves on to the next. To use it, select it as your default mailer:

```ini
MAIL_MAILER=failover
```

<a name="writing-mailables"></a>
## Writing mailables

A mailable is a struct that describes one kind of email. You may keep your mailables in a module such as `src/mail.rs`. Derive `Mailable`, and the struct's fields become the data of its view. Say your application has an `Order` [model](models.md):

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name, as in `{{ order.id }}`, so each field's type must implement `Serialize`. The derive renders the view as the HTML body, and generates a [plain text body](#plain-text-versions) from it.

`#[mail(..)]` on the struct takes these options:

| Option | Sets | Default |
| --- | --- | --- |
| `subject` | The subject. A `{field}` placeholder shows a field of the struct, as in `subject = "Order #{order_id} has shipped"` | The struct's name as words, such as `Order Shipped` |
| `view` | The view, such as `view = "mail.shipped"` | `mail.` and the struct's name in kebab case |
| `text` | A view for the text body, instead of text generated from `view`. With `text` and no `view`, the email has only a text body | Text generated from the view |

Values such as URLs belong in a constructor. Laravel builds the email in the code that sends it, so the constructor has the current request's configuration and context:

```rust
use laravel::url;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = url::route(orders::show, [("order", order.id)])?;

        Ok(Self { order, url })
    }
}
```

Fields may also add recipients and attachments. `#[mail(to)]`, `cc`, `bcc`, and `reply_to` take a field that converts into [recipients](#recipients), and the view still receives it. `#[mail(attach)]` takes an [`Attachment`](#attachments), which the view doesn't receive:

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

A mailable needs no registration and no Serde derives. Even a [queued](#queueing-mail) email renders in the code that sends it, and the queue holds the rendered email.

<a name="building-the-message-yourself"></a>
### Building the message yourself

For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send:

```rust
use laravel::mail::{Mailable, Message};
use laravel::url;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = url::route(orders::show, [("order", self.order.id)])?;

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
| `header` | A custom header, such as `List-Unsubscribe`. |
| `tag` | A name and a value that the provider stores with the email, for filtering and webhooks. |
| `with` | An option for one provider, such as a [Resend template](#transport-options). |

`build` borrows the mailable, so the [mail fake](#testing) can keep it for your tests. Pass fields by reference, as in `.to(&self.user)` and `.text(&self.summary)`, and clone a field you hand to the message, as in `.attach(self.pdf.clone())`. Keep file contents in an `Attachment` field, which shares its bytes when cloned.

`Message` is a mailable too, so an email that needs no struct of its own can be a message:

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
## Mail views

A mail view is an ordinary [view](views.md) in `resources/views`. Extend `laravel::mail.message` to give it Laravel's email frame: a header that shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. Put the email's body in the `content` block:

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>Order #{{ order.id }} is on its way.</p>

    {% call mail.panel() %}Arriving {{ order.eta }}{% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`. Data that `with_views` [shares with every view](views.md#sharing-data-with-all-views) still applies.

To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images.

<a name="mail-components"></a>
### Mail components

`laravel::mail.components` holds [macro components](templates.md#components-with-macros) for the parts most emails share. Import them in each view that uses them, as above:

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
| `subcopy` | Fine print, such as the button's URL | Empty |
| `header` | The header row | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | The footer row | `© {{ app_name }}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |

Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`.

<a name="plain-text-versions"></a>
### Plain text versions

Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email. It renders the view a second time with simpler markup for each component, then converts the result to text. The order email above becomes:

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42/track

© Acme. All rights reserved.
```

During the second render, the `mail_text` variable is true, so your own views may leave out markup that has no place in text, as in `{% if not mail_text %}<img src="..." alt="">{% endif %}`. To write the text body yourself, pass a view or a string to `text`, or set the `text` option on a derived mailable.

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

While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail::render` returns the `Email` that a transport would receive, without sending it, so a development route can return its HTML:

```rust
use laravel::mail;
use laravel::view::Html;

pub async fn preview(Params(id): Params<i64>) -> laravel::Result<Html> {
    let order = Order::find_or_fail(id).await?;
    let email = mail::render(OrderShipped::new(order)?)?;

    Ok(Html::raw(email.html().unwrap_or_default()))
}
```

<a name="sending-mail"></a>
## Sending mail

To send a mailable, name its recipients with `mail::to` and choose how to send it. Most handlers should `queue` their email, so the request doesn't wait for the provider and a worker retries the email if the provider fails:

```rust
use laravel::mail;

use crate::mail::OrderShipped;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(id).await?;
    let customer = User::find_or_fail(order.user_id).await?;

    // Ship the order...

    mail::to(&customer).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone, as in `OrderShipped::new(order.clone())?`.

There are three ways to send:

| Method | The caller waits for | Retries | Survives a crash |
| --- | --- | --- | --- |
| `send` | The provider | No | No |
| `send_background` | Nothing | No | No |
| `queue` | The queue | Yes | Yes |

Each of them renders the email before it returns, so a view that fails to render or an invalid address fails in the code that sends, and nothing reaches the provider. A mailable that sets its own recipients, with `#[mail(to)]`, may skip `to`, as in `mail::queue(invoice_paid)`.

<a name="recipients"></a>
### Recipients

`to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, such as in `src/models/user.rs`:

```rust
use laravel::mail::{self, Address};

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

Then you may pass a `&User`, as in any of these:

```rust
mail::to(&user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

The same conversion covers an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so a handler can send to the logged-in user. Say your application has a `Welcome` mailable:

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

mail::to(&customer)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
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
        let order = Order::find_or_fail(self.order_id).await?;
        let customer = User::find_or_fail(order.user_id).await?;

        mail::to(&customer).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
### Sending in the background

`send_background` sends the email without a queue, and without making the caller wait for the provider. In the `ship` handler, there's no `.await`:

```rust
mail::to(&customer).send_background(OrderShipped::new(order)?)?;
```

The email sends from a background task in the same process, and Laravel reports its errors. Inside a database transaction, it waits for the commit. A background send isn't retried and doesn't survive a crash or a deploy, so use `queue` for email that must arrive.

<a name="attachments"></a>
## Attachments

To attach a file, pass an `Attachment` to the message's `attach` method, or to a derived mailable's `#[mail(attach)]` field. This function builds an invoice email from a PDF your application has rendered:

```rust
use laravel::mail::{Attachment, Message};

pub fn invoice_email(number: i64, pdf: Vec<u8>) -> Message {
    Message::new()
        .subject(format!("Invoice #{number}"))
        .attach(Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")))
        .attach(Attachment::from_path("resources/terms.pdf"))
}
```

These constructors cover the places a file comes from:

| Constructor | Attaches | Reads the file |
| --- | --- | --- |
| `from_bytes(contents, name)` | Bytes you already have, such as a `Vec<u8>` or a `String` | Already in memory |
| `from_upload(&file)` | An [uploaded file](requests.md) | When you await it |
| `from_storage(path)`, `from_storage_disk(disk, path)` | A file on a [storage disk](filesystem.md) | When the email sends |
| `from_path(path)` | A file that ships with your application, relative to its base path | When the email sends |
| `from_url(url)` | A file at an HTTPS URL | When the email sends |

`name` and `content_type` set the file name and content type that the recipient sees. The name defaults to the last segment of the path or URL, and the content type to a guess from the name. An email's attachments may hold up to 25 MiB together.

A queued email's job holds bytes and uploads in full, but holds only the path of a storage file. For a queued email with a large file, store the file on a disk that your workers can reach, and attach it with `from_storage_disk`. This handler emails a signed contract that the user uploads:

```rust
use laravel::auth::Authenticated;
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

pub async fn store(user: Authenticated<User>, request: Request) -> laravel::Result<Redirect> {
    let contract = request.file("contract").or_abort(422)?;
    let path = contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path).name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

`store` generates a file name, so set `name` to the name the recipient sees. The file must still exist when the email sends, including retries a minute or more later. Laravel doesn't delete it, so remove old files with a storage lifecycle rule or a [scheduled task](scheduling.md).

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

To send through another provider, write a transport. A transport implements `laravel::mail::Transport`, which has one async method. This Postmark transport uses Laravel's [HTTP client](http-client.md), so the HTTP fake can test it:

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};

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

The transport receives an email that Laravel has already rendered and checked. Return the provider's errors from `send`, and a queue worker retries a queued email. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email without a retry, because sending it again would fail the same way.

Register the transport as a driver from a [service provider](providers.md). The provider reads the token into a config section, and the driver's factory builds the transport on the mailer's first send:

```rust
use laravel::config::{Config, Env};
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct PostmarkConfig {
    pub token: String,
}

pub struct PostmarkProvider;

impl ServiceProvider for PostmarkProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });
    }

    fn register(&self, app: &mut Registrar) {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    }
}
```

Then define a mailer that uses the driver in `src/config/mail.rs`, and select it:

```rust
mail.add_mailer("postmark", MailerConfig::custom("postmark"));
```

```ini
MAIL_MAILER=postmark
```

A transport may also read options that a message sets with `with`, as the `resend` transport reads its templates. Define one by implementing `TransportOption`, and read it in `send` with `email.option::<MessageStream>()?`:

```rust
use laravel::mail::TransportOption;

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

<a name="testing"></a>
## Testing

When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views, and a template error fails the test:

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_where::<OrderShipped>(|queued| {
        queued.mailable().order.id == order.id && queued.has_to("taylor@laravel.com")
    });

    Ok(())
}
```

`send` and `send_background` count as sent, and `queue` counts as queued:

| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | A mailable of type `T` was sent, or queued, at least once |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | A sent, or queued, email of type `T` matches the predicate |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | A mailable of type `T` was sent, or queued, exactly `count` times |
| `assert_not_sent::<T>()` | No mailable of type `T` was sent or queued |
| `assert_nothing_sent()` | No email was sent or queued |
| `sent::<T>()`, `queued::<T>()` | Each sent, or queued, email of type `T` with its mailable, in order |

The predicate receives the email, with accessors such as `subject()`, `html()`, and `text()`, and `has_to`, `has_cc`, and `has_bcc` to check recipients. `mailable()` returns the mailable you sent, so you may compare its fields with your test's data. For a queued email, the predicate can also check where the job would go, with `connection()`, `queue()`, and `delay()`:

```rust
mail.assert_queued_where::<OrderShipped>(|queued| queued.queue() == "mail" && queued.delay() == 10.minutes());
```

To test a mailable on its own, render it with `mail::render`, as in [Previewing mail](#previewing-mail), and check the `Email` it returns.
