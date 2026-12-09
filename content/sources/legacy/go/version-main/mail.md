# Mail

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [SMTP](#smtp)
    - [Failing over](#failing-over)
- [Writing mailables](#writing-mailables)
    - [The message](#the-message)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Outlook](#outlook)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout and components](#customizing-the-layout)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
    - [Sending after a commit](#sending-after-a-commit)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Most applications email their users, such as a confirmation when an order ships or a link that resets a forgotten password. With the `mail` package, you describe each kind of email as a mailable. A mailable is a type whose `Build` method returns the message to send, and the message's body is a [view](views.md). You then send the mailable through Resend, Amazon SES, an SMTP server, or a transport you write yourself.

For example, when an order ships, your handler might send the customer an `OrderShipped` email. Laravel renders the mailable's view, generates a plain text version of it, and hands the email to your mailer. You name the recipients with `mail.To`, and pass `Send` the `ctx` you have, which is `r` in a handler:

```go
err := mail.To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="configuration"></a>
## Configuration

Your application sends email differently on your machine and in production, so Laravel reads its mail settings from environment variables. Most applications only set these variables in `.env`:

| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The mailer that email goes through | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't name its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The queue's default connection, and that connection's default queue |

Laravel reads these variables into `cfg.Mail`, which also holds each mailer's settings.

<a name="mailers"></a>
### Mailers

A mailer is a named way to send email, such as through Resend or an SMTP server. `MAIL_MAILER` chooses the mailer that every email goes through unless the code that sends it names another. Laravel includes these mailers:

| Mailer | Sends email |
| --- | --- |
| `log` | Nowhere. It writes each email to the log. |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). |
| `smtp` | Through an [SMTP server](#smtp), such as Mailpit on your machine. |
| `failover` | Through the first of several other mailers that accepts the email, as [Failing over](#failing-over) describes. |

The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at the `info` level, and the bodies at `debug`, so you can read what your application would have sent.

Sometimes one kind of email should go through a different provider, such as receipts through SES while the rest of your email goes through Resend. To send one email through a mailer other than the default, start with `mail.Use` and the mailer's name:

```go
err := mail.Use("ses").To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="resend"></a>
### Resend

[Resend](https://resend.com) needs only an API key, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer:

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
#### Templates and topics

Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. The `mail/resend` package holds both as options, which you list in a message's `Options`:

```go
import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/mail/resend"
)

welcome := mail.Message{
	Subject: "Welcome to Acme",
	Options: []mail.TransportOption{
		resend.Template{ID: "welcome", Variables: map[string]any{"CTA_LINK": "https://acme.test/start"}},
	},
}

changelog := mail.Message{
	Subject: "What's new in October",
	View:    "mails.changelog",
	Data:    "October",
	Options: []mail.TransportOption{resend.Topic{ID: "product-updates"}},
}
```

A Resend template supplies the body, so the first message has no `View` or `Text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send.

<a name="amazon-ses"></a>
### Amazon SES

The `ses` mailer sends through Amazon SES's API, in the region that `AWS_DEFAULT_REGION` names:

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

On a server with an IAM role, such as an EC2 instance, an ECS task, or an EKS pod, the mailer needs nothing more, because Laravel finds the role's credentials as an [S3 disk](filesystem.md#aws-credentials) does. Anywhere else, set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or name a profile with `AWS_PROFILE`.

`SES_CONFIGURATION_SET` is optional, and sends every email with that configuration set. SES sends only from addresses and domains that you've verified with it.

<a name="smtp"></a>
### SMTP

The `smtp` mailer delivers email to an SMTP server. While you develop, you may run a local catcher such as [Mailpit](https://mailpit.axllent.org), which shows every email your application sends in your browser. Mailpit listens on port `1025`:

```ini
MAIL_MAILER=smtp
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
```

For a provider's SMTP relay, also set `MAIL_USERNAME` and `MAIL_PASSWORD`. The mailer upgrades the connection to TLS when the server offers it, and connects over TLS from the start on port `465`. To choose yourself, set `MAIL_SCHEME` to `smtps` or `smtp`.

<a name="failing-over"></a>
### Failing over

When your provider has an outage, a failover mailer sends through a backup. The `failover` mailer tries `resend`, then `ses`, and logs a warning each time a mailer fails before it moves on to the next. To use it, select it as your mailer:

```ini
MAIL_MAILER=failover
```

To fail over in a different order, or between other mailers, list the mailers it tries, in order, in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Mail.Failover = []string{"ses", "smtp"}
}
```

When every mailer fails, `Send` returns all of their errors together.

<a name="writing-mailables"></a>
## Writing mailables

A mailable is a type that describes one kind of email. You may keep your mailables in a package such as `app/mails`, and the views they render in `resources/views/mails`. For example, suppose your application has an `Order` [model](models.md). This mailable is the email a customer gets when their order ships:

```go
// mails/order_shipped.go
package mails

import (
	"fmt"

	"github.com/laravel/go-framework/mail"

	"app/models"
)

type OrderShipped struct {
	Order models.Order
}

func (m OrderShipped) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Order #%d has shipped", m.Order.ID),
		View:    "mails.order-shipped",
		Data:    m.Order,
	}
}
```

`View` names the email's view, `resources/views/mails/order-shipped.html`, which you'll write in [Mail views](#mail-views). `Data` is what the view displays, here the order.

The code that sends the email fills in the mailable's fields. Laravel calls `Build` when you send, so the email shows the order as it is at that moment, even when you [queue the email](#queueing-mail).

<a name="the-message"></a>
### The message

`mail.Message` holds everything about an email except where it goes. Set the fields your email needs:

| Field | Sets |
| --- | --- |
| `From` | The sender, in place of `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`. |
| `ReplyTo` | Addresses that replies go to. |
| `To`, `CC`, `BCC` | Recipients, added to those that the code that sends names. |
| `Subject` | The subject. |
| `View` | The name of the view that renders the HTML body, such as `mails.order-shipped`. Laravel generates the text body from this view too. |
| `Data` | What `View` and `TextView` display. |
| `TextView` | The name of a [`.txt` view](#plain-text-versions) that renders the text body, in place of the generated one. |
| `HTML` | An HTML body you built yourself, such as with a Markdown renderer, for an email without a `View`. |
| `Text` | The plain text body, in place of the generated one. With `Text` and no `View`, the email has only a text body. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | [Images that the HTML shows](#inline-images), by content ID. |
| `Headers` | Custom headers, such as `List-Unsubscribe`. |
| `Tags` | Names and values that the provider stores with the email, for filtering and webhooks. |
| `Options` | Options for one transport, such as a [Resend template](#transport-options). |

Some emails don't need a type of their own, such as a note to your operations team when a nightly import finishes. A `mail.Message` is a mailable too, so a command may send one directly:

```go
err := mail.To(mail.Address{Email: "ops@example.com"}).Send(ctx, mail.Message{
	Subject: "Import finished",
	Text:    "The nightly import finished.",
})
```

<a name="mail-views"></a>
## Mail views

A mail view is an `html/template` file in `resources/views`, like any other [view](views.md) in your application. It renders Laravel's email frame with `{{template "mail::layout" .}}`, and fills the frame's `content` block with its body. The frame has a header, which shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. For example, this view is the body of the order email:

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mail::layout" .}}

{{define "content"}}
<h1>Your order shipped</h1>
<p>Order #{{.ID}} is on its way.</p>
{{template "mail::panel" (render "eta" .)}}
{{template "mail::button" (dict "Label" "Track your order" "URL" (route "orders.show" "order" .ID))}}
{{end}}

{{define "eta"}}Arriving {{.ETA}}{{end}}
```

The mailable's `Data` is the view's `.`, here the order.

Email often goes out from a job or a command, so mail views render without a request. You may still use `route`, `url`, and `config` in them, and their URLs start with `APP_URL` even when a handler sends the email. Functions that read the request, such as `old` and `csrfField`, fail the render.

To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images.

<a name="mail-components"></a>
### Mail components

Most emails share a few parts, such as a button or a box that sets a delivery date apart. Laravel's mail components draw these parts with markup that mail clients display correctly. Each component takes one value, so pass a button its settings with `dict`, and pass the components that wrap content a block of your own with `render`:

| Component | Shows |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | A link styled as a button. Add `"Secondary" true` for a white button with a border, or `"Align" "center"` or `"right"` to move it. |
| `{{template "mail::panel" (render "eta" .)}}` | A box that sets its content apart. |
| `{{template "mail::table" (render "items" .)}}` | A wrapper for an HTML `<table>`, which the layout styles as a data table. |
| `{{template "mail::subcopy" (render "link" .)}}` | Fine print below the body, for the layout's `subcopy` block. |
| `{{template "mail::header"}}` | The header row that the layout shows. |
| `{{template "mail::footer" "Acme Inc."}}` | The footer that the layout shows. |

`render` runs one of the view's own `{{define}}` blocks and returns its HTML. For example, the block that a table wraps may loop over the order's items:

```html
{{template "mail::table" (render "items" .)}}

{{define "items"}}
<table>
<tr><th>Item</th><th>Qty</th><th>Amount</th></tr>
{{range .Items}}<tr><td>{{.Name}}</td><td>{{.Qty}}</td><td>{{.Amount}}</td></tr>{{end}}
</table>
{{end}}
```

<a name="outlook"></a>
### Outlook

Outlook on Windows draws email with Word, so emails often give Outlook markup of its own in conditional comments, such as a fixed-width table. `html/template` drops every comment that a view writes, so write conditional comments with `mso`, which wraps your markup in `<!--[if mso]>` and `<![endif]-->`:

```html
{{mso `<table width="560"><tr><td>`}}
<p>Only Outlook sees the table around this paragraph.</p>
{{mso `</td></tr></table>`}}
```

`mso` writes its markup without escaping it, so give it only text you write in the view, never data. Laravel's layout already sets Outlook's DPI with `mso`.

<a name="plain-text-versions"></a>
### Plain text versions

Some people read email as plain text, and spam filters trust an email more when it has a text body, so Laravel generates one from every view. For example, the order email above becomes:

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42

© Acme. All rights reserved.
```

Laravel renders the view a second time to make the text, and `isText` is true during that render. Your own views may use `isText` to leave out markup that has no place in text, such as a decorative image:

```html
{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}
```

If you'd rather write the text body yourself, add a `.txt` view with the same name, such as `resources/views/mails/order-shipped.txt`, and set the message's `TextView` to `mails.order-shipped`. `text/template` renders the file and escapes nothing, so `&` and `<` show as they are:

```text
Your order #{{.ID}} shipped, and arrives {{.ETA}}.

Track it at {{route "orders.show" "order" .ID}}
```

For a text body that needs no view at all, set the message's `Text`.

<a name="customizing-the-layout"></a>
### Customizing the layout and components

To change one part of the frame for a single email, define the layout's block of that name in the email's view. Besides `content`, the layout has a `head` block for extra tags such as a `<style>` block, a `header` block, a `subcopy` block for fine print above the footer, and a `footer` block. For example, this footer links to the user's email preferences:

```html
{{define "footer"}}{{template "mail::footer" (render "preferences" .)}}{{end}}

{{define "preferences"}}Acme Inc. · <a href="{{url "/settings/email"}}">Email preferences</a>{{end}}
```

To change a part of every email, replace Laravel's view of that part. The `vendor:publish` command copies a component's view into `resources/views/vendor/mail` for you to edit:

```shell
go run . vendor:publish mail button
```

Run the command without a component's name to copy every component. Laravel then renders your copy wherever an email uses that component, including Laravel's own password reset and verification emails, and uses its own view for each component you didn't copy. For example, this `resources/views/vendor/mail/button.html` makes every button a rose-red pill:

```html
{{if isText}}
<p><a href="{{.URL}}">{{.Label}}</a></p>
{{else}}
<table class="action" align="center" cellpadding="0" cellspacing="0" role="presentation" style="margin: 8px auto 24px;">
<tr>
<td align="center" bgcolor="#e11d48" style="border-radius: 999px; background-color: #e11d48;">
<a href="{{.URL}}" target="_blank" rel="noopener" style="display: inline-block; padding: 14px 28px; border-radius: 999px; color: #ffffff; font-size: 15px; font-weight: 700; text-decoration: none;">{{.Label}} →</a>
</td>
</tr>
</table>
{{end}}
```

Keep the `isText` branch, so the text version still shows the button's label and URL. To change the frame of every email, copy and edit `layout.html` in the same directory. Set its styles inline, because some mail clients ignore `<style>` blocks.

<a name="previewing-mail"></a>
### Previewing mail

While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail.Render` returns the `*mail.Email` that a transport would receive, without sending it. A route that you register only in the local environment may return the email's HTML:

```go
// handlers/mailpreview/mailpreview.go
package mailpreview

import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/mails"
	"app/models"
)

func OrderShipped(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r, "order")
	if err != nil {
		return web.Fail(err)
	}

	email, err := mail.Render(r, mails.OrderShipped{Order: order})
	if err != nil {
		return web.Fail(err)
	}

	return web.HTML(email.HTML)
}
```

<a name="sending-mail"></a>
## Sending mail

To send a mailable, name its recipients with `mail.To` and call `Send`. For example, this handler ships an order and emails the customer. The customer is a `models.User`, which can receive email as [Recipients](#recipients) describes:

```go
package orders

import (
	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

	"app/mails"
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

	if err := mail.To(customer).Send(r, mails.OrderShipped{Order: order}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

`Send` renders and checks the email first, so a view that fails to render, an invalid address, or a missing recipient returns an error before anything reaches the provider. Then `Send` waits for the provider to accept the email, and returns the provider's error when the provider refuses it. Laravel doesn't retry a failed send, so [queue](#queueing-mail) email that must arrive.

A [queued job](queues.md), a [command](console.md), or a function deeper in your application sends email as the handler does. It passes the `ctx` it received in place of `r`.

Some mailables name their own recipients in their message's `To`, `CC`, or `BCC`, such as an invoice email that always goes to the user it's about. To send one of those, call `mail.Send` without `To`:

```go
type InvoiceReceipt struct {
	User   models.User
	Number int
}

func (m InvoiceReceipt) Build() mail.Message {
	return mail.Message{
		To:      []mail.Address{m.User.MailAddress()},
		Subject: fmt.Sprintf("Receipt for invoice #%d", m.Number),
		View:    "mails.invoice-receipt",
		Data:    m,
	}
}
```

```go
err := mail.Send(r, mails.InvoiceReceipt{User: user, Number: 42})
```

`mail.Queue` [queues](#queueing-mail) such a mailable in the same way.

<a name="recipients"></a>
### Recipients

`To`, `CC`, and `BCC` take any value that has a `MailAddress` method, such as a `mail.Address`. New applications give the `User` model this method in `models/user.go`, so you may pass a user directly:

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

Give any other model that receives email a `MailAddress` method of its own, such as a team that receives its invoices at a billing address.

Each call adds recipients and returns a new mailer, so you may chain the calls, and keep the mailer to send several emails to the same people. For example, this mailer sends to the user, copies the sales team, and blind-copies an audit mailbox:

```go
mailer := mail.To(user).
	CC(mail.Address{Email: "sales@example.com"}).
	BCC(mail.Address{Email: "audit@example.com"})
```

A mailable may also name recipients in its message's `To`, `CC`, and `BCC` fields. Laravel sends the email to those recipients as well as the ones the mailer names.

<a name="queueing-mail"></a>
### Queueing mail

`Send` makes the handler wait for the provider, which usually takes a few hundred milliseconds, and Laravel doesn't retry a failed send. To answer the visitor first and let a [queue worker](queues.md#running-the-worker) send the email, call `Queue` in place of `Send`:

```go
if err := mail.To(customer).Queue(r, mails.OrderShipped{Order: order}); err != nil {
	return web.Fail(err)
}
```

`Queue` renders the email right away, so a view that fails to render or a missing recipient returns an error in the handler, as it does with `Send`. The job holds the rendered email, encrypted with your application key, and a worker sends it through the same mailer. The worker tries three times, ten seconds and then a minute apart. When the provider rejects the email for good, such as for an address that doesn't exist, the job fails without another try, and `go run . queue:failed` lists it.

The job stores where each attachment's file is, not the file itself, so the file must still exist when the worker sends the email. `AttachData` is the exception, because the job keeps its bytes. `Queue` returns an error for an attachment from `AttachFS`, which the job can't store, so attach that file with `AttachDisk`, `AttachFile`, or `AttachData` instead.

Queued email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name. To change them for one email, call `OnConnection` or `OnQueue` before `Queue`. You may also call `Delay`, which holds the email for a while before a worker may send it. For example, this email goes to the `mail` queue and waits ten minutes:

```go
err := mail.To(customer).
	OnQueue("mail").
	Delay(10*time.Minute).
	Queue(r, mails.OrderShipped{Order: order})
```

`Send` ignores all three methods and sends the email right away.

<a name="sending-in-the-background"></a>
### Sending in the background

If your application doesn't run a queue worker, you may still answer the visitor first and send the email as [background work](context.md#background-work). In the `Ship` handler above, the handler then returns without waiting for the provider:

```go
r.Background(func(ctx context.Context) error {
	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
})

return web.Back()
```

Laravel reports a failed send, and the server waits for background sends to finish when it shuts down. However, Laravel doesn't retry a failed background send, and a crash loses the email. A queued email has neither problem, so use `Queue` for email that must arrive.

<a name="sending-after-a-commit"></a>
### Sending after a commit

An email about data that you write in a [transaction](database.md#transactions) should only go out once the transaction commits, so a rollback doesn't tell the customer about an order that doesn't exist. `Queue` already waits when you pass it the transaction's `ctx`. The job joins the queue when the transaction commits, and a rollback drops the job. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback:

```go
err := db.Transaction(r, func(ctx context.Context) error {
	if err := model.Create(ctx, &order); err != nil {
		return err
	}

	return db.AfterCommit(ctx, func(ctx context.Context) error {
		return mail.To(customer).Send(ctx, mails.OrderPlaced{Order: order})
	})
})
```

When the send fails, the order stays saved. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`.

<a name="attachments"></a>
## Attachments

To attach files to an email, list them in the message's `Attachments`. For example, this mailable attaches an invoice PDF that your application rendered, along with your terms of service:

```go
type InvoicePaid struct {
	Number int
	PDF    []byte
}

func (m InvoicePaid) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m.Number,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
			mail.AttachFile("resources/terms.pdf"),
		},
	}
}
```

A file may come from memory, from your application's own files, from a storage disk, or from the web. Each source has its own function:

| Function | Attaches | Reads the file |
| --- | --- | --- |
| `AttachData(data, name)` | Bytes you already have | Already in memory |
| `AttachFile(path)` | A file on disk. A relative path is relative to your application's base path. | When the email sends |
| `AttachDisk(disk, name)` | A file on one of your application's [storage disks](filesystem.md), by the disk's name | When the email sends |
| `AttachFS(fsys, name)` | A file in any `fs.FS`, such as files you embed | When the email sends |
| `AttachURL(url)` | A file at an HTTPS URL. Resend fetches it itself, and other transports download it. | When the email sends |

`As` sets the file name that the recipient sees, and `WithMime` sets the content type:

```go
mail.AttachDisk("s3", "contracts/8f3a.pdf").As("Contract.pdf")
```

By default, the name is the last part of the path or URL, and the content type is the one the name suggests, such as `application/pdf` for `Contract.pdf`. An email's attachments may hold up to 25 MiB together.

Laravel deletes an [uploaded file](requests.md) once the response is sent. You may attach an upload with `AttachFile(upload.Path()).As(upload.Name)` when you call `Send` before the handler returns. To queue an email with an upload, store the file on a disk first, and attach it with `AttachDisk`.

<a name="inline-images"></a>
### Inline images

To show an image inside the email, rather than as an attachment, put it in the message's `Inline` under a content ID:

```go
mail.Message{
	Subject: "Welcome to Acme",
	View:    "mails.welcome",
	Inline:  map[string]mail.Attachment{"logo": mail.AttachFile("resources/images/logo.png")},
}
```

The view then shows the image with a `cid:` URL and the same content ID:

```html
<img src="cid:logo" alt="Acme">
```

<a name="tracing-and-logging"></a>
## Tracing and logging

When your application [exports traces](tracing.md), Laravel traces each email in a `mail.render` span and a `mail.send` span, inside the span of the request, command, or job that sends it. The spans carry the mailable's type, the mailer, the transport, the email's ID, and how many recipients it has, but never addresses, subjects, or bodies. A `mail.send` span that fails holds the transport's error. Each successful send also writes a `debug` line, `Mail sent`, with the mailer, the email's ID, and the mailable's type.

<a name="writing-a-transport"></a>
## Writing a transport

Sometimes you'll want to send through a provider that Laravel doesn't include, such as Postmark. To do so, write a transport, which is any type with a `Send(ctx, *mail.Email) error` method. For example, this transport posts each email to Postmark's API with Laravel's [HTTP client](http-client.md), so the HTTP client fake can answer it in your tests:

```go
// mails/postmark.go
package mails

import (
	"context"
	"strings"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/mail"
)

type Postmark struct {
	Token string
}

func (p Postmark) Send(ctx context.Context, email *mail.Email) error {
	var to []string
	for _, address := range email.To {
		to = append(to, address.String())
	}

	_, err := httpclient.Header("X-Postmark-Server-Token", p.Token).
		JSON(map[string]any{
			"From":     email.From.String(),
			"To":       strings.Join(to, ","),
			"Subject":  email.Subject,
			"HtmlBody": email.HTML,
			"TextBody": email.Text,
		}).
		EnsureSuccessful().
		Post(ctx, "https://api.postmarkapp.com/email")

	return err
}
```

The transport receives an email that Laravel has already rendered and checked. For a provider that takes a raw message, `email.MIME(ctx)` returns the email in MIME form and reads its attachments into the message. Return the provider's error from `Send`, so the code that sent the email receives it, and a queue worker retries a queued email.

Add the transport as a mailer in your options' `Mailers`, under the name that `MAIL_MAILER` selects. This example reads the API token from a `POSTMARK_TOKEN` variable:

```go
// bootstrap/app.go
func Options() laravel.Options {
	env := config.ReadEnv(config.Root())

	return laravel.Options{
		Mailers: map[string]mail.Transport{
			"postmark": mails.Postmark{Token: env.String("POSTMARK_TOKEN", "")},
		},
		// ...
	}
}
```

```ini
MAIL_MAILER=postmark
```

A mailer in `Mailers` with the name of one of Laravel's own, such as `smtp`, replaces Laravel's mailer. A [package](packages.md) may add a mailer from its `Register` method by calling `app.Mailer("postmark", transport)`. If your options' `Mailers` has a mailer with the same name, Laravel uses yours.

A transport may also read options that a message sets in `Options`, as the `resend` transport reads its templates. Define an option as a type with a `TransportOption` method that returns the option's name:

```go
type MessageStream struct {
	ID string `json:"id"`
}

func (MessageStream) TransportOption() string { return "postmark.message_stream" }
```

An email that waits in a queue holds its options as JSON, so the option's type must encode to JSON. In the transport's `Send`, read the option with `mail.Option`, which also reports whether the email has one:

```go
stream, ok, err := mail.Option[MessageStream](email)
if err != nil {
	return err
}
```

<a name="testing"></a>
## Testing

When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mailtest.New` installs a fake transport in your test's application, which then sends every email through the fake, and the fake records each one. The fake records the rendered email, so your assertions cover the views, and a view that fails to render fails the test:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/mailtest"

	"app/mails"
	"app/tests"
)

func TestShippingAnOrderEmailsTheCustomer(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	// Create the user and the order...

	client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

	emails.AssertSent(func(m mails.OrderShipped, email *mail.Email) bool {
		return m.Order.ID == 42 && email.HasTo("taylor@laravel.com") && strings.Contains(email.HTML, "Track your order")
	})
}
```

The fake's assertions take the mailable's type, and an optional function that receives the mailable and its rendered email. When you pass the function, Go infers the type from the function's first argument:

| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A mailable of type `T` was sent, and matches when you pass `match` |
| `AssertSentTimes[T](count)` | Exactly `count` mailables of type `T` were sent |
| `AssertNotSent[T]()` | No mailable of type `T` was sent or queued |
| `AssertQueued[T](match...)` | A mailable of type `T` was queued, and matches when you pass `match` |
| `AssertQueuedTimes[T](count)` | Exactly `count` mailables of type `T` were queued |
| `AssertNothingSent()` | No email was sent or queued |
| `Sent[T]()` | Each sent mailable of type `T` and its email, in order |
| `Queued[T]()` | Each queued mailable of type `T`, its email, and where it went, in order |
| `Emails()`, `QueuedEmails()` | Every email that was sent, or queued, in order |

The email has the fields a transport reads, such as `Subject`, `HTML`, `Text`, and `Attachments`. Its `HasTo`, `HasCC`, and `HasBCC` methods check recipients. When an assertion fails, the test shows each email that was sent.

The fake records queued email in place of queueing it, so the test needs no worker. Email queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The match function of `AssertQueued` receives a `mail.QueuedEmail`, which is the rendered email with the `Mailer`, `Connection`, `Queue`, and `Delay` it was queued with. An empty `Connection` or `Queue` means the default:

```go
emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
	return m.Order.ID == 42 && email.HasTo("taylor@laravel.com") && email.Queue == "mail"
})
```

To test a mailable on its own, render it with `mail.Render`, as in [Previewing mail](#previewing-mail), and check the email it returns.
