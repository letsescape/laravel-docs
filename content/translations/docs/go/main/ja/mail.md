<!-- # Mail -->
# Mail

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Most applications email their users, such as a confirmation when an order ships or a link that resets a forgotten password. With the `mail` package, you describe each kind of email as a mailable. A mailable is a type whose `Build` method returns the message to send, and the message's body is a [view](views.md). You then send the mailable through Resend, Amazon SES, an SMTP server, or a transport you write yourself. -->
ほとんどのアプリケーションは、注文の発送時の確認メールや、忘れたパスワードをリセットするためのリンクなどをユーザーにメールで送信します。`mail`パッケージでは、メールの種類ごとに mailable として記述します。mailable は、`Build`メソッドが送信するメッセージを返す型で、メッセージの本文は[view](views.md)です。この mailable を、Resend、Amazon SES、SMTP サーバー、または自分で実装したトランスポートを通じて送信します。

<!-- For example, when an order ships, your handler might send the customer an `OrderShipped` email. Laravel renders the mailable's view, generates a plain text version of it, and hands the email to your mailer. You name the recipients with `mail.To`, and pass `Send` the `ctx` you have, which is `r` in a handler: -->
たとえば、注文の発送時に、ハンドラーから顧客に`OrderShipped`メールを送信できます。Laravel は mailable のビューをレンダリングし、そのプレーンテキスト版を生成して、メールをメーラーに渡します。`mail.To`で受信者を指定し、手元の`ctx`（ハンドラーでは`r`）を`Send`に渡します。

```go
err := mail.To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application sends email differently on your machine and in production, so Laravel reads its mail settings from environment variables. Most applications only set these variables in `.env`: -->
アプリケーションはローカルマシンと本番環境でメールの送信方法が異なるため、Laravel は環境変数からメール設定を読み込みます。ほとんどのアプリケーションでは、`.env`で次の変数だけを設定します。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The mailer that email goes through | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't name its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The queue's default connection, and that connection's default queue |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `MAIL_MAILER` | メールの送信に使用するメーラー | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 送信者が個別に指定されていないすべてのメールの送信者 | `hello@example.com`、名前は `APP_NAME` に由来 |
| `MAIL_LOGO_URL` | [email header](#mail-views)内の画像 | なし。そのため、ヘッダーには`APP_NAME`が表示されます |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail) の送信先 | キューのデフォルト接続、およびその接続のデフォルトキュー |

<!-- Laravel reads these variables into `cfg.Mail`, which also holds each mailer's settings. -->
Laravel はこれらの変数を `cfg.Mail` に読み込みます。ここには各メーラーの設定も格納されています。

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- A mailer is a named way to send email, such as through Resend or an SMTP server. `MAIL_MAILER` chooses the mailer that every email goes through unless the code that sends it names another. Laravel includes these mailers: -->
メーラーとは、Resend や SMTP サーバーを経由するなど、名前が付けられたメール送信方法です。`MAIL_MAILER` は、送信コードで別のメーラーが指定されない限り、すべてのメールが経由するメーラーを選択します。Laravel には次のメーラーが含まれています:

<!--
| Mailer | Sends email |
| --- | --- |
| `log` | Nowhere. It writes each email to the log. |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). |
| `smtp` | Through an [SMTP server](#smtp), such as Mailpit on your machine. |
| `failover` | Through the first of several other mailers that accepts the email, as [Failing over](#failing-over) describes. |
-->
| メーラー | メールを送信 |
| --- | --- |
| `log` | どこにも送信しません。各メールをログに書き込みます。 |
| `resend` | [Resend's API](#resend) 経由。 |
| `ses` | [Amazon SES](#amazon-ses) 経由。 |
| `smtp` | マシン上の Mailpit など、[SMTP server](#smtp) を通じて送信します。 |
| `failover` | [Failing over](#failing-over) で説明されているとおり、他の複数のメーラーのうち、最初にメールを受け付けるメーラーを通じて送信します。 |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at the `info` level, and the bodies at `debug`, so you can read what your application would have sent. -->
デフォルトは `log` メーラーなので、新しいアプリケーションはプロバイダーを選択するまで何も送信しません。ローカル開発ではそのまま使用してください。各メールの送信者、受信者、件名を `info` レベルで、本文を `debug` レベルでログに記録するため、アプリケーションが送信するはずだった内容を確認できます。

<!-- Sometimes one kind of email should go through a different provider, such as receipts through SES while the rest of your email goes through Resend. To send one email through a mailer other than the default, start with `mail.Use` and the mailer's name: -->
領収書は SES 経由で、それ以外のメールは Resend 経由で送信するなど、特定の種類のメールを別のプロバイダー経由で送信したい場合があります。1 通のメールをデフォルト以外のメーラーで送信するには、`mail.Use` とメーラー名から始めます:

```go
err := mail.Use("ses").To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com) に必要なのは API キーだけなので、`log` メーラーから実際のメール送信に移行する最短の方法です。`RESEND_KEY` に API キーを設定し、メーラーを選択します:

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. The `mail/resend` package holds both as options, which you list in a message's `Options`: -->
Resend はメールのデザインをホスト型テンプレートとして保存でき、受信者はトピックごとに配信を停止できます。`mail/resend` パッケージでは、どちらもオプションとして用意されており、メッセージの `Options` に列挙します:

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

<!-- A Resend template supplies the body, so the first message has no `View` or `Text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend のテンプレートが本文を提供するため、最初のメッセージには `View` も `Text` もありません。他のトランスポートは Resend のオプションを無視するため、テンプレートを使用したメールは SES では送信する本文がなく、失敗します。

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- The `ses` mailer sends through Amazon SES's API, in the region that `AWS_DEFAULT_REGION` names: -->
`ses` メーラーは、`AWS_DEFAULT_REGION` で指定したリージョンの Amazon SES API 経由で送信します:

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<!-- On a server with an IAM role, such as an EC2 instance, an ECS task, or an EKS pod, the mailer needs nothing more, because Laravel finds the role's credentials as an [S3 disk](filesystem.md#aws-credentials) does. Anywhere else, set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or name a profile with `AWS_PROFILE`. -->
EC2 インスタンス、ECS タスク、EKS ポッドなど、IAM ロールが設定されたサーバーでは、[S3 disk](filesystem.md#aws-credentials) と同じように Laravel がロールの認証情報を見つけるため、メーラーにそれ以上の設定は必要ありません。それ以外の環境では、`AWS_ACCESS_KEY_ID` と `AWS_SECRET_ACCESS_KEY` を設定するか、`AWS_PROFILE` でプロファイル名を指定してください。

<!-- `SES_CONFIGURATION_SET` is optional, and sends every email with that configuration set. SES sends only from addresses and domains that you've verified with it. -->
`SES_CONFIGURATION_SET` は任意で、指定するとすべてのメールがその設定セットを使用して送信されます。SES は、SES で検証済みのアドレスとドメインからのみ送信します。

<a name="smtp"></a>
<!-- ### SMTP -->
### SMTP

<!-- The `smtp` mailer delivers email to an SMTP server. While you develop, you may run a local catcher such as [Mailpit](https://mailpit.axllent.org), which shows every email your application sends in your browser. Mailpit listens on port `1025`: -->
`smtp` メーラーは、SMTP サーバーにメールを配信します。開発中は、[Mailpit](https://mailpit.axllent.org) などのローカルのメールキャッチャーを実行すると、アプリケーションが送信するすべてのメールをブラウザーで確認できます。Mailpit はポート `1025` で待ち受けます:

```ini
MAIL_MAILER=smtp
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
```

<!-- For a provider's SMTP relay, also set `MAIL_USERNAME` and `MAIL_PASSWORD`. The mailer upgrades the connection to TLS when the server offers it, and connects over TLS from the start on port `465`. To choose yourself, set `MAIL_SCHEME` to `smtps` or `smtp`. -->
プロバイダーの SMTP リレーを使用する場合は、`MAIL_USERNAME` と `MAIL_PASSWORD` も設定してください。メーラーは、サーバーが TLS に対応している場合に接続を TLS にアップグレードし、ポート `465` では最初から TLS で接続します。自分で選択するには、`MAIL_SCHEME` を `smtps` または `smtp` に設定してください。

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The `failover` mailer tries `resend`, then `ses`, and logs a warning each time a mailer fails before it moves on to the next. To use it, select it as your mailer: -->
プロバイダーで障害が発生した場合、フェイルオーバーメーラーはバックアップ経由で送信します。`failover` メーラーは `resend`、次に `ses` を試し、メーラーが失敗するたびに警告をログに記録してから次に進みます。使用するには、メーラーとして選択してください:

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, list the mailers it tries, in order, in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
別の順序で、または別のメーラー間でフェイルオーバーするには、`bootstrap/app.go` のオプションの [`Configure` function](configuration.md#changing-laravels-configuration) に、試行するメーラーを順番に列挙してください:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Mail.Failover = []string{"ses", "smtp"}
}
```

<!-- When every mailer fails, `Send` returns all of their errors together. -->
すべてのメーラーが失敗すると、`Send` はそれらのエラーをすべてまとめて返します。

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a type that describes one kind of email. You may keep your mailables in a package such as `app/mails`, and the views they render in `resources/views/mails`. For example, suppose your application has an `Order` [model](models.md). This mailable is the email a customer gets when their order ships: -->
mailable は、ある種類のメールを記述する型です。mailable は `app/mails` などのパッケージに、それらがレンダリングするビューは `resources/views/mails` に配置できます。たとえば、アプリケーションに `Order` [model](models.md) があるとします。この mailable は、注文が発送されたときに顧客が受け取るメールです:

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

<!-- `View` names the email's view, `resources/views/mails/order-shipped.html`, which you'll write in [Mail views](#mail-views). `Data` is what the view displays, here the order. -->
`View` はメールのビューである `resources/views/mails/order-shipped.html` を指定します。このビューは [Mail views](#mail-views) で作成します。`Data` はビューが表示するもので、ここでは注文です。

<!-- The code that sends the email fills in the mailable's fields. Laravel calls `Build` when you send, so the email shows the order as it is at that moment, even when you [queue the email](#queueing-mail). -->
メールを送信するコードが mailable のフィールドに値を設定します。Laravel は送信時に `Build` を呼び出すため、[queue the email](#queueing-mail) 場合でも、メールにはその時点の注文の状態が表示されます。

<a name="the-message"></a>
<!-- ### The message -->
### The message

<!-- `mail.Message` holds everything about an email except where it goes. Set the fields your email needs: -->
`mail.Message` は、送信先を除くメールに関するすべての情報を保持します。メールに必要なフィールドを設定してください:

<!--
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
-->
| フィールド | 設定内容 |
| --- | --- |
| `From` | `MAIL_FROM_ADDRESS` と `MAIL_FROM_NAME` に代わる送信者。 |
| `ReplyTo` | 返信の送信先アドレス。 |
| `To`, `CC`, `BCC` | 受信者。送信を行うコードが指定する受信者に追加されます。 |
| `Subject` | 件名。 |
| `View` | HTML 本文をレンダリングするビューの名前（`mails.order-shipped` など）。Laravel はこのビューからテキスト本文も生成します。 |
| `Data` | `View` と `TextView` が表示する内容。 |
| `TextView` | 自動生成されるテキスト本文の代わりに、テキスト本文をレンダリングする [`.txt` view](#plain-text-versions) の名前。 |
| `HTML` | `View` のないメール用に、Markdown レンダラーなどを使って自分で作成した HTML 本文。 |
| `Text` | 生成された本文の代わりに使用するプレーンテキストの本文。`Text` があり、`View` がない場合、メールにはテキストの本文のみが含まれます。 |
| `Attachments` | [Files to attach](#attachments)。 |
| `Inline` | コンテンツ ID による [Images that the HTML shows](#inline-images)。 |
| `Headers` | `List-Unsubscribe` などのカスタムヘッダー。 |
| `Tags` | フィルタリングや Webhook のために、プロバイダーがメールとともに保存する名前と値。 |
| `Options` | [Resend template](#transport-options) など、1 つのトランスポート用のオプション。 |

<!-- Some emails don't need a type of their own, such as a note to your operations team when a nightly import finishes. A `mail.Message` is a mailable too, so a command may send one directly: -->
夜間のインポートが完了したときに運用チームに送る通知など、専用の型を必要としないメールもあります。`mail.Message` も mailable なので、コマンドから直接送信できます:

```go
err := mail.To(mail.Address{Email: "ops@example.com"}).Send(ctx, mail.Message{
	Subject: "Import finished",
	Text:    "The nightly import finished.",
})
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- A mail view is an `html/template` file in `resources/views`, like any other [view](views.md) in your application. It renders Laravel's email frame with `{{template "mail::layout" .}}`, and fills the frame's `content` block with its body. The frame has a header, which shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. For example, this view is the body of the order email: -->
メールビューは、アプリケーション内のほかの [view](views.md) と同様に、`resources/views` にある `html/template` ファイルです。`{{template "mail::layout" .}}` で Laravel のメール用フレームをレンダリングし、フレームの `content` ブロックに本文を入れます。フレームには、ロゴまたは `APP_NAME` を表示して `APP_URL` にリンクするヘッダーと、フッターがあります。たとえば、次のビューは注文メールの本文です:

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

<!-- The mailable's `Data` is the view's `.`, here the order. -->
mailable の `Data` がビューの `.` であり、ここでは注文を表します。

<!-- Email often goes out from a job or a command, so mail views render without a request. You may still use `route`, `url`, and `config` in them, and their URLs start with `APP_URL` even when a handler sends the email. Functions that read the request, such as `old` and `csrfField`, fail the render. -->
メールはジョブやコマンドから送信されることが多いため、メールビューはリクエストなしでレンダリングされます。その中でも `route`、`url`、`config` は使用でき、ハンドラーからメールを送信する場合でも、それらの URL は `APP_URL` で始まります。`old` や `csrfField` など、リクエストを読み取る関数を使うと、レンダリングが失敗します。

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
ヘッダーにロゴを表示するには、`MAIL_LOGO_URL` に公開 URL を設定します。Gmail と Outlook は SVG 画像を表示しないため、高さ 64 ピクセル、幅が最大 400 ピクセルの PNG を使用してください。

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- Most emails share a few parts, such as a button or a box that sets a delivery date apart. Laravel's mail components draw these parts with markup that mail clients display correctly. Each component takes one value, so pass a button its settings with `dict`, and pass the components that wrap content a block of your own with `render`: -->
ほとんどのメールには、ボタンや配達日を目立たせるボックスなど、いくつかの共通するパーツがあります。Laravel のメールコンポーネントは、メールクライアントが正しく表示できるマークアップでこれらのパーツを描画します。各コンポーネントは値を 1 つ受け取るため、ボタンには `dict` で設定を渡し、コンテンツを囲むコンポーネントには `render` で独自のブロックを渡します:

<!--
| Component | Shows |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | A link styled as a button. Add `"Secondary" true` for a white button with a border, or `"Align" "center"` or `"right"` to move it. |
| `{{template "mail::panel" (render "eta" .)}}` | A box that sets its content apart. |
| `{{template "mail::table" (render "items" .)}}` | A wrapper for an HTML `<table>`, which the layout styles as a data table. |
| `{{template "mail::subcopy" (render "link" .)}}` | Fine print below the body, for the layout's `subcopy` block. |
| `{{template "mail::header"}}` | The header row that the layout shows. |
| `{{template "mail::footer" "Acme Inc."}}` | The footer that the layout shows. |
-->
| コンポーネント | 表示内容 |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | ボタンのスタイルを適用したリンク。枠線付きの白いボタンにするには `"Secondary" true` を追加し、位置を移動するには `"Align" "center"` または `"right"` を追加します。 |
| `{{template "mail::panel" (render "eta" .)}}` | 内容を際立たせるボックス。 |
| `{{template "mail::table" (render "items" .)}}` | HTML の `<table>` を囲むラッパー。レイアウトによってデータテーブルとしてスタイルが適用されます。 |
| `{{template "mail::subcopy" (render "link" .)}}` | レイアウトの `subcopy` ブロック用の、本文の下に表示される細則。 |
| `{{template "mail::header"}}` | レイアウトに表示されるヘッダー行。 |
| `{{template "mail::footer" "Acme Inc."}}` | レイアウトに表示されるフッター。 |

<!-- `render` runs one of the view's own `{{define}}` blocks and returns its HTML. For example, the block that a table wraps may loop over the order's items: -->
`render` はビュー自身の `{{define}}` ブロックのいずれかを実行し、その HTML を返します。たとえば、テーブルで囲むブロックでは、注文の商品をループ処理できます。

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
<!-- ### Outlook -->
### Outlook

<!-- Outlook on Windows draws email with Word, so emails often give Outlook markup of its own in conditional comments, such as a fixed-width table. `html/template` drops every comment that a view writes, so write conditional comments with `mso`, which wraps your markup in `&lt;!--[if mso]&gt;` and `&lt;![endif]--&gt;`: -->
Windows 版の Outlook は Word でメールを描画するため、メールでは固定幅のテーブルなど、Outlook 専用のマークアップを条件付きコメントで指定することがよくあります。`html/template` はビューが出力するすべてのコメントを削除するため、条件付きコメントは `mso` で記述してください。これはマークアップを `<!--[if mso]>` と `<![endif]-->` で囲みます。

```html
{{mso `<table width="560"><tr><td>`}}
<p>Only Outlook sees the table around this paragraph.</p>
{{mso `</td></tr></table>`}}
```

<!-- `mso` writes its markup without escaping it, so give it only text you write in the view, never data. Laravel's layout already sets Outlook's DPI with `mso`. -->
`mso` はマークアップをエスケープせずに出力するため、ビュー内で記述したテキストだけを渡し、データは決して渡さないでください。Laravel のレイアウトでは、すでに `mso` で Outlook の DPI を設定しています。

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body, so Laravel generates one from every view. For example, the order email above becomes: -->
メールをプレーンテキストで読む人もおり、スパムフィルターもテキスト本文のあるメールをより信頼するため、Laravel はすべてのビューからテキスト本文を生成します。たとえば、上記の注文メールは次のようになります。

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42

© Acme. All rights reserved.
```

<!-- Laravel renders the view a second time to make the text, and `isText` is true during that render. Your own views may use `isText` to leave out markup that has no place in text, such as a decorative image: -->
Laravel はテキストを生成するためにビューをもう一度レンダリングし、そのレンダリング中は `isText` が true になります。独自のビューでは、`isText` を使って、装飾用の画像など、テキストには不要なマークアップを省略できます。

```html
{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}
```

<!-- If you'd rather write the text body yourself, add a `.txt` view with the same name, such as `resources/views/mails/order-shipped.txt`, and set the message's `TextView` to `mails.order-shipped`. `text/template` renders the file and escapes nothing, so `&` and `<` show as they are: -->
テキスト本文を自分で記述したい場合は、`resources/views/mails/order-shipped.txt` など、同じ名前の `.txt` ビューを追加し、メッセージの `TextView` を `mails.order-shipped` に設定してください。`text/template` はファイルをレンダリングし、何もエスケープしないため、`&` と `<` はそのまま表示されます。

```text
Your order #{{.ID}} shipped, and arrives {{.ETA}}.

Track it at {{route "orders.show" "order" .ID}}
```

<!-- For a text body that needs no view at all, set the message's `Text`. -->
ビューがまったく不要なテキスト本文には、メッセージの `Text` を設定してください。

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout and components -->
### Customizing the layout and components

<!-- To change one part of the frame for a single email, define the layout's block of that name in the email's view. Besides `content`, the layout has a `head` block for extra tags such as a `<style>` block, a `header` block, a `subcopy` block for fine print above the footer, and a `footer` block. For example, this footer links to the user's email preferences: -->
単一のメールで枠組みの一部を変更するには、メールのビューで、レイアウトの該当する名前のブロックを定義してください。レイアウトには `content` のほかに、`<style>` ブロックなどの追加タグ用の `head` ブロック、`header` ブロック、フッターの上に小さな文字の注記を表示するための `subcopy` ブロック、`footer` ブロックがあります。たとえば、次のフッターはユーザーのメール設定にリンクします。

```html
{{define "footer"}}{{template "mail::footer" (render "preferences" .)}}{{end}}

{{define "preferences"}}Acme Inc. · <a href="{{url "/settings/email"}}">Email preferences</a>{{end}}
```

<!-- To change a part of every email, replace Laravel's view of that part. The `vendor:publish` command copies a component's view into `resources/views/vendor/mail` for you to edit: -->
すべてのメールの一部を変更するには、その部分の Laravel のビューを置き換えます。`vendor:publish` コマンドは、編集できるようにコンポーネントのビューを `resources/views/vendor/mail` にコピーします:

```shell
go run . vendor:publish mail button
```

<!-- Run the command without a component's name to copy every component. Laravel then renders your copy wherever an email uses that component, including Laravel's own password reset and verification emails, and uses its own view for each component you didn't copy. For example, this `resources/views/vendor/mail/button.html` makes every button a rose-red pill: -->
コンポーネント名を指定せずにコマンドを実行すると、すべてのコンポーネントがコピーされます。その後、Laravel は、Laravel 自体のパスワードリセットメールや認証メールを含め、メールでそのコンポーネントが使われるすべての箇所でコピーしたビューをレンダリングし、コピーしなかった各コンポーネントには Laravel 自体のビューを使用します。たとえば、この `resources/views/vendor/mail/button.html` はすべてのボタンをローズレッドのピル型にします:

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

<!-- Keep the `isText` branch, so the text version still shows the button's label and URL. To change the frame of every email, copy and edit `layout.html` in the same directory. Set its styles inline, because some mail clients ignore `<style>` blocks. -->
テキスト版でもボタンのラベルと URL が表示されるように、`isText` 分岐は残してください。すべてのメールの外枠を変更するには、同じディレクトリに `layout.html` をコピーして編集します。一部のメールクライアントは `<style>` ブロックを無視するため、スタイルはインラインで設定してください。

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail.Render` returns the `*mail.Email` that a transport would receive, without sending it. A route that you register only in the local environment may return the email's HTML: -->
メールをデザインしている間は、受信トレイに送信せずにブラウザーで確認したくなるでしょう。`mail.Render` は、トランスポートが受け取る `*mail.Email` を、送信せずに返します。ローカル環境でのみ登録するルートから、メールの HTML を返すことができます:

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
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, name its recipients with `mail.To` and call `Send`. For example, this handler ships an order and emails the customer. The customer is a `models.User`, which can receive email as [Recipients](#recipients) describes: -->
mailable を送信するには、`mail.To` で受信者を指定し、`Send` を呼び出します。たとえば、このハンドラーは注文を発送し、顧客にメールを送信します。顧客は `models.User` であり、[Recipients](#recipients) の説明に従ってメールを受信できます:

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

<!-- `Send` renders and checks the email first, so a view that fails to render, an invalid address, or a missing recipient returns an error before anything reaches the provider. Then `Send` waits for the provider to accept the email, and returns the provider's error when the provider refuses it. Laravel doesn't retry a failed send, so [queue](#queueing-mail) email that must arrive. -->
`Send` は最初にメールをレンダリングしてチェックするため、ビューのレンダリングに失敗した場合、アドレスが無効な場合、または受信者が指定されていない場合は、プロバイダーに何かが送られる前にエラーを返します。その後、`Send` はプロバイダーがメールを受け付けるのを待ち、プロバイダーが拒否した場合はプロバイダーのエラーを返します。Laravel は失敗した送信を再試行しないため、必ず届く必要があるメールは [queue](#queueing-mail) してください。

<!-- A [queued job](queues.md), a [command](console.md), or a function deeper in your application sends email as the handler does. It passes the `ctx` it received in place of `r`. -->
[queued job](queues.md)、[command](console.md)、またはアプリケーションのより深い階層にある関数も、ハンドラーと同じようにメールを送信します。`r` の代わりに、受け取った `ctx` を渡します。

<!-- Some mailables name their own recipients in their message's `To`, `CC`, or `BCC`, such as an invoice email that always goes to the user it's about. To send one of those, call `mail.Send` without `To`: -->
対象のユーザーに必ず送信される請求書メールなど、一部の mailable は、メッセージの `To`、`CC`、または `BCC` で受信者を自ら指定します。そのような mailable を送信するには、`To` を付けずに `mail.Send` を呼び出します:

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

<!-- `mail.Queue` [queues](#queueing-mail) such a mailable in the same way. -->
`mail.Queue` [queues](#queueing-mail) このような mailable も同じ方法で扱います。

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `To`, `CC`, and `BCC` take any value that has a `MailAddress` method, such as a `mail.Address`. New applications give the `User` model this method in `models/user.go`, so you may pass a user directly: -->
`To`、`CC`、`BCC` は、`mail.Address` など、`MailAddress` メソッドを持つ任意の値を受け取ります。新しいアプリケーションでは、`models/user.go` の `User` モデルにこのメソッドが用意されているため、ユーザーを直接渡せます。

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other model that receives email a `MailAddress` method of its own, such as a team that receives its invoices at a billing address. -->
請求先アドレスで請求書を受け取るチームなど、メールを受け取るほかのモデルにも、それぞれ専用の `MailAddress` メソッドを定義してください。

<!-- Each call adds recipients and returns a new mailer, so you may chain the calls, and keep the mailer to send several emails to the same people. For example, this mailer sends to the user, copies the sales team, and blind-copies an audit mailbox: -->
呼び出すたびに受信者が追加され、新しいメーラーが返されるため、呼び出しをチェーンしたり、メーラーを保持して同じ相手に複数のメールを送信したりできます。たとえば、次のメーラーはユーザーに送信し、営業チームを CC に、監査用メールボックスを BCC に指定します。

```go
mailer := mail.To(user).
	CC(mail.Address{Email: "sales@example.com"}).
	BCC(mail.Address{Email: "audit@example.com"})
```

<!-- A mailable may also name recipients in its message's `To`, `CC`, and `BCC` fields. Laravel sends the email to those recipients as well as the ones the mailer names. -->
mailable は、メッセージの `To`、`CC`、`BCC` フィールドでも受信者を指定できます。Laravel は、メーラーで指定された受信者に加えて、これらの受信者にもメールを送信します。

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `Send` makes the handler wait for the provider, which usually takes a few hundred milliseconds, and Laravel doesn't retry a failed send. To answer the visitor first and let a [queue worker](queues.md#running-the-worker) send the email, call `Queue` in place of `Send`: -->
`Send` はハンドラーをプロバイダーの応答まで待機させます。これには通常数百ミリ秒かかり、Laravel は送信に失敗しても再試行しません。訪問者に先に応答し、[queue worker](queues.md#running-the-worker) にメールを送信させるには、`Send` の代わりに `Queue` を呼び出します。

```go
if err := mail.To(customer).Queue(r, mails.OrderShipped{Order: order}); err != nil {
	return web.Fail(err)
}
```

<!-- `Queue` renders the email right away, so a view that fails to render or a missing recipient returns an error in the handler, as it does with `Send`. The job holds the rendered email, encrypted with your application key, and a worker sends it through the same mailer. The worker tries three times, ten seconds and then a minute apart. When the provider rejects the email for good, such as for an address that doesn't exist, the job fails without another try, and `go run . queue:failed` lists it. -->
`Queue` はメールをすぐにレンダリングするため、ビューのレンダリングに失敗した場合や受信者が指定されていない場合は、`Send` と同様にハンドラーでエラーが返されます。ジョブは、アプリケーションキーで暗号化されたレンダリング済みのメールを保持し、ワーカーが同じメーラーを通じて送信します。ワーカーは、最初は10秒、次は1分の間隔を空けて、合計3回試行します。存在しないアドレスなどの理由でプロバイダーがメールを恒久的に拒否した場合、ジョブは再試行せずに失敗し、`go run . queue:failed` で一覧に表示されます。

<!-- The job stores where each attachment's file is, not the file itself, so the file must still exist when the worker sends the email. `AttachData` is the exception, because the job keeps its bytes. `Queue` returns an error for an attachment from `AttachFS`, which the job can't store, so attach that file with `AttachDisk`, `AttachFile`, or `AttachData` instead. -->
ジョブは各添付ファイルの保存場所を保存し、ファイル自体は保存しないため、ワーカーがメールを送信するときにもファイルが存在している必要があります。`AttachData` は例外で、ジョブがそのバイト列を保持します。`AttachFS` による添付ファイルはジョブで保存できないため、`Queue` はエラーを返します。そのファイルは代わりに `AttachDisk`、`AttachFile`、または `AttachData` で添付してください。

<!-- Queued email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name. To change them for one email, call `OnConnection` or `OnQueue` before `Queue`. You may also call `Delay`, which holds the email for a while before a worker may send it. For example, this email goes to the `mail` queue and waits ten minutes: -->
キューに入れられたメールは、`MAIL_QUEUE_CONNECTION` と `MAIL_QUEUE` が指定する接続とキューに送られます。メールごとにこれらを変更するには、`Queue` の前に `OnConnection` または `OnQueue` を呼び出します。`Delay` を呼び出して、ワーカーが送信できるようになるまでメールを一定時間保留することもできます。たとえば、次のメールは `mail` キューに入り、10分間待機します。

```go
err := mail.To(customer).
	OnQueue("mail").
	Delay(10*time.Minute).
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- `Send` ignores all three methods and sends the email right away. -->
`Send` はこれら3つのメソッドをすべて無視し、メールをすぐに送信します。

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If your application doesn't run a queue worker, you may still answer the visitor first and send the email as [background work](context.md#background-work). In the `Ship` handler above, the handler then returns without waiting for the provider: -->
アプリケーションでキューワーカーを実行していなくても、先に訪問者に応答し、メールを [background work](context.md#background-work) として送信できます。上記の `Ship` ハンドラーでは、プロバイダーを待たずにハンドラーから戻ります。

```go
r.Background(func(ctx context.Context) error {
	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
})

return web.Back()
```

<!-- Laravel reports a failed send, and the server waits for background sends to finish when it shuts down. However, Laravel doesn't retry a failed background send, and a crash loses the email. A queued email has neither problem, so use `Queue` for email that must arrive. -->
Laravel は送信の失敗を報告し、サーバーはシャットダウン時にバックグラウンド送信の完了を待ちます。ただし、Laravel は失敗したバックグラウンド送信を再試行せず、クラッシュするとメールが失われます。キューに入れられたメールにはどちらの問題もないため、必ず届く必要があるメールには `Queue` を使用してください。

<a name="sending-after-a-commit"></a>
<!-- ### Sending after a commit -->
### Sending after a commit

<!-- An email about data that you write in a [transaction](database.md#transactions) should only go out once the transaction commits, so a rollback doesn't tell the customer about an order that doesn't exist. `Queue` already waits when you pass it the transaction's `ctx`. The job joins the queue when the transaction commits, and a rollback drops the job. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback: -->
[transaction](database.md#transactions) 内で書き込むデータに関するメールは、トランザクションがコミットされてから送信する必要があります。これにより、ロールバックした場合に、存在しない注文について顧客に通知することを防げます。`Queue` は、トランザクションの `ctx` を渡すと、すでに待機するようになっています。トランザクションがコミットされるとジョブがキューに追加され、ロールバックするとジョブが破棄されます。`Send` は待機しないため、`db.AfterCommit` から呼び出してください。これはコミット後に関数を実行し、ロールバック時には実行をスキップします。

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

<!-- When the send fails, the order stays saved. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`. -->
送信が失敗しても、注文は保存されたままです。`Transaction` はエラーをレポートフックに [reports](errors.md#reporting-and-carrying-on) し、`nil` を返します。

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach files to an email, list them in the message's `Attachments`. For example, this mailable attaches an invoice PDF that your application rendered, along with your terms of service: -->
メールにファイルを添付するには、メッセージの `Attachments` にファイルを列挙します。たとえば、次の mailable は、アプリケーションがレンダリングした請求書の PDF と利用規約を添付します。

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

<!-- A file may come from memory, from your application's own files, from a storage disk, or from the web. Each source has its own function: -->
ファイルの取得元には、メモリ、アプリケーション自体のファイル、ストレージディスク、Web があります。取得元ごとに専用の関数があります。

<!--
| Function | Attaches | Reads the file |
| --- | --- | --- |
| `AttachData(data, name)` | Bytes you already have | Already in memory |
| `AttachFile(path)` | A file on disk. A relative path is relative to your application's base path. | When the email sends |
| `AttachDisk(disk, name)` | A file on one of your application's [storage disks](filesystem.md), by the disk's name | When the email sends |
| `AttachFS(fsys, name)` | A file in any `fs.FS`, such as files you embed | When the email sends |
| `AttachURL(url)` | A file at an HTTPS URL. Resend fetches it itself, and other transports download it. | When the email sends |
-->
| 関数 | 添付対象 | ファイルの読み取り |
| --- | --- | --- |
| `AttachData(data, name)` | すでに手元にあるバイト列 | すでにメモリ内に存在 |
| `AttachFile(path)` | ディスク上のファイル。相対パスは、アプリケーションのベースパスを基準とします。 | メールの送信時 |
| `AttachDisk(disk, name)` | ディスク名で指定した、アプリケーションのいずれかの[storage disks](filesystem.md)上のファイル | メール送信時 |
| `AttachFS(fsys, name)` | 埋め込んだファイルなど、任意の`fs.FS`内のファイル | メールの送信時 |
| `AttachURL(url)` | HTTPS URL にあるファイル。Resend は自身で取得し、他のトランスポートはダウンロードします。 | メール送信時 |

<!-- `As` sets the file name that the recipient sees, and `WithMime` sets the content type: -->
`As` は受信者に表示されるファイル名を設定し、`WithMime` はコンテンツタイプを設定します:

```go
mail.AttachDisk("s3", "contracts/8f3a.pdf").As("Contract.pdf")
```

<!-- By default, the name is the last part of the path or URL, and the content type is the one the name suggests, such as `application/pdf` for `Contract.pdf`. An email's attachments may hold up to 25 MiB together. -->
デフォルトでは、名前はパスまたは URL の最後の部分になり、コンテンツタイプはその名前から推定されるものになります。たとえば、`Contract.pdf` なら `application/pdf` です。メールの添付ファイルは、合計で最大 25 MiB まで含めることができます。

<!-- Laravel deletes an [uploaded file](requests.md) once the response is sent. You may attach an upload with `AttachFile(upload.Path()).As(upload.Name)` when you call `Send` before the handler returns. To queue an email with an upload, store the file on a disk first, and attach it with `AttachDisk`. -->
Laravel はレスポンスの送信後に [uploaded file](requests.md) を削除します。ハンドラーが戻る前に `Send` を呼び出す場合は、`AttachFile(upload.Path()).As(upload.Name)` でアップロードされたファイルを添付できます。アップロードされたファイルを含むメールをキューに入れるには、まずファイルをディスクに保存し、`AttachDisk` で添付してください。

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, put it in the message's `Inline` under a content ID: -->
画像を添付ファイルとしてではなくメール内に表示するには、コンテンツ ID をキーとしてメッセージの `Inline` に追加します:

```go
mail.Message{
	Subject: "Welcome to Acme",
	View:    "mails.welcome",
	Inline:  map[string]mail.Attachment{"logo": mail.AttachFile("resources/images/logo.png")},
}
```

<!-- The view then shows the image with a `cid:` URL and the same content ID: -->
ビューでは、`cid:` URL と同じコンテンツ ID を使って画像を表示します:

```html
<img src="cid:logo" alt="Acme">
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- When your application [exports traces](tracing.md), Laravel traces each email in a `mail.render` span and a `mail.send` span, inside the span of the request, command, or job that sends it. The spans carry the mailable's type, the mailer, the transport, the email's ID, and how many recipients it has, but never addresses, subjects, or bodies. A `mail.send` span that fails holds the transport's error. Each successful send also writes a `debug` line, `Mail sent`, with the mailer, the email's ID, and the mailable's type. -->
アプリケーションが [exports traces](tracing.md) 場合、Laravel は各メールを `mail.render` スパンと `mail.send` スパンでトレースします。これらのスパンは、メールを送信するリクエスト、コマンド、またはジョブのスパン内に作成されます。スパンには、mailable の型、メーラー、トランスポート、メールの ID、受信者数が含まれますが、アドレス、件名、本文は一切含まれません。失敗した `mail.send` スパンには、トランスポートのエラーが含まれます。また、送信が成功するたびに、メーラー、メールの ID、mailable の型を含む `debug` 行 `Mail sent` が書き込まれます。

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- Sometimes you'll want to send through a provider that Laravel doesn't include, such as Postmark. To do so, write a transport, which is any type with a `Send(ctx, *mail.Email) error` method. For example, this transport posts each email to Postmark's API with Laravel's [HTTP client](http-client.md), so the HTTP client fake can answer it in your tests: -->
Postmark など、Laravel に含まれていないプロバイダーを通じて送信したい場合もあるでしょう。その場合は、`Send(ctx, *mail.Email) error` メソッドを持つ任意の型としてトランスポートを作成します。たとえば、次のトランスポートは Laravel の [HTTP client](http-client.md) を使って各メールを Postmark の API に POST するため、テストでは HTTP クライアントのフェイクで応答できます:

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

<!-- The transport receives an email that Laravel has already rendered and checked. For a provider that takes a raw message, `email.MIME(ctx)` returns the email in MIME form and reads its attachments into the message. Return the provider's error from `Send`, so the code that sent the email receives it, and a queue worker retries a queued email. -->
トランスポートは、Laravel がすでにレンダリングと検証を済ませたメールを受け取ります。生のメッセージを受け取るプロバイダーの場合、`email.MIME(ctx)` はメールを MIME 形式で返し、添付ファイルをメッセージに読み込みます。`Send` からプロバイダーのエラーを返すことで、メールを送信したコードがそのエラーを受け取り、キューワーカーがキュー内のメールの送信を再試行できるようにします。

<!-- Add the transport as a mailer in your options' `Mailers`, under the name that `MAIL_MAILER` selects. This example reads the API token from a `POSTMARK_TOKEN` variable: -->
オプションの `Mailers` に、`MAIL_MAILER` が選択する名前でトランスポートをメーラーとして追加します。この例では、`POSTMARK_TOKEN` 変数から API トークンを読み取ります。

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

<!-- A mailer in `Mailers` with the name of one of Laravel's own, such as `smtp`, replaces Laravel's mailer. A [package](packages.md) may add a mailer from its `Register` method by calling `app.Mailer("postmark", transport)`. If your options' `Mailers` has a mailer with the same name, Laravel uses yours. -->
`Mailers` にあるメーラーが `smtp` などの Laravel 標準のメーラーと同じ名前を持つ場合、Laravel のメーラーを置き換えます。[package](packages.md) は、その `Register` メソッドから `app.Mailer("postmark", transport)` を呼び出してメーラーを追加できます。オプションの `Mailers` に同じ名前のメーラーがある場合、Laravel はそちらを使用します。

<!-- A transport may also read options that a message sets in `Options`, as the `resend` transport reads its templates. Define an option as a type with a `TransportOption` method that returns the option's name: -->
`resend` トランスポートがテンプレートを読み取るように、トランスポートはメッセージが `Options` に設定したオプションを読み取ることもできます。オプション名を返す `TransportOption` メソッドを持つ型として、オプションを定義します。

```go
type MessageStream struct {
	ID string `json:"id"`
}

func (MessageStream) TransportOption() string { return "postmark.message_stream" }
```

<!-- An email that waits in a queue holds its options as JSON, so the option's type must encode to JSON. In the transport's `Send`, read the option with `mail.Option`, which also reports whether the email has one: -->
キューで待機中のメールはオプションを JSON として保持するため、オプションの型は JSON にエンコードできる必要があります。トランスポートの `Send` で、`mail.Option` を使ってオプションを読み取ります。これは、そのオプションがメールに含まれているかどうかも返します。

```go
stream, ok, err := mail.Option[MessageStream](email)
if err != nil {
	return err
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mailtest.New` installs a fake transport in your test's application, which then sends every email through the fake, and the fake records each one. The fake records the rendered email, so your assertions cover the views, and a view that fails to render fails the test: -->
メールを送信するコードをテストするときは、プロバイダーにアクセスせずに、どのメールが誰に送信されたかを確認したいものです。`mailtest.New` はテストのアプリケーションにフェイクのトランスポートを組み込みます。以降、すべてのメールはこのフェイクを通じて送信され、フェイクが各メールを記録します。フェイクはレンダリング済みのメールを記録するため、アサーションでビューも検証でき、ビューのレンダリングに失敗するとテストも失敗します。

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

<!-- The fake's assertions take the mailable's type, and an optional function that receives the mailable and its rendered email. When you pass the function, Go infers the type from the function's first argument: -->
フェイクのアサーションは、mailable の型と、任意で mailable およびそのレンダリング済みメールを受け取る関数を引数に取ります。この関数を渡すと、Go は関数の最初の引数から型を推論します。

<!--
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
-->
| メソッド | アサート内容または戻り値 |
| --- | --- |
| `AssertSent[T](match...)` | 型 `T` の mailable が送信され、`match` を渡した場合はそれに一致する |
| `AssertSentTimes[T](count)` | 型 `T` の mailable がちょうど `count` 件送信された |
| `AssertNotSent[T]()` | 型 `T` の mailable が送信もキューへの追加もされなかった |
| `AssertQueued[T](match...)` | 型 `T` の mailable がキューに追加され、`match` を渡した場合はその条件に一致する |
| `AssertQueuedTimes[T](count)` | 型 `T` の mailable がちょうど `count` 件キューに追加された |
| `AssertNothingSent()` | メールが送信もキューへの追加もされなかった |
| `Sent[T]()` | 送信された型 `T` の各 mailable とそのメールを順番に返す |
| `Queued[T]()` | キューに登録された型 `T` の各 mailable、そのメール、および送信先を順番に返します |
| `Emails()`, `QueuedEmails()` | 送信された、またはキューに追加されたすべてのメールを順番に返す |

<!-- The email has the fields a transport reads, such as `Subject`, `HTML`, `Text`, and `Attachments`. Its `HasTo`, `HasCC`, and `HasBCC` methods check recipients. When an assertion fails, the test shows each email that was sent. -->
メールには、`Subject`、`HTML`、`Text`、`Attachments`など、トランスポートが読み取るフィールドがあります。`HasTo`、`HasCC`、`HasBCC`メソッドは受信者を確認します。アサーションが失敗すると、テストは送信された各メールを表示します。

<!-- The fake records queued email in place of queueing it, so the test needs no worker. Email queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The match function of `AssertQueued` receives a `mail.QueuedEmail`, which is the rendered email with the `Mailer`, `Connection`, `Queue`, and `Delay` it was queued with. An empty `Connection` or `Queue` means the default: -->
フェイクはメールをキューに入れる代わりに記録するため、テストにワーカーは必要ありません。トランザクション内でキューに入れられたメールはコミット時に記録され、ロールバックするとキューの場合と同様に破棄されます。`AssertQueued`のマッチ関数は`mail.QueuedEmail`を受け取ります。これは、レンダリングされたメールに、キューに入れた際の`Mailer`、`Connection`、`Queue`、`Delay`を付加したものです。`Connection`または`Queue`が空の場合は、デフォルトを意味します。

```go
emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
	return m.Order.ID == 42 && email.HasTo("taylor@laravel.com") && email.Queue == "mail"
})
```

<!-- To test a mailable on its own, render it with `mail.Render`, as in [Previewing mail](#previewing-mail), and check the email it returns. -->
mailableを単体でテストするには、[Previewing mail](#previewing-mail)のように`mail.Render`でレンダリングし、返されたメールを確認します。
