<!-- # Mail -->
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
    - [The message](#the-message)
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
<!-- ## Introduction -->
## Introduction

<!-- Most applications email their users: order shipping confirmations, password reset links, and similar notifications. With the `mail` package, you represent each kind of email as a mailable, a type whose `Build` method returns the message to send with an email [view](views.md) as its body. You then deliver it through Resend, Amazon SES, or a [transport you write yourself](#writing-a-transport). -->
ほとんどのアプリケーションは、注文の発送確認、パスワードリセット用のリンク、その他同様の通知をユーザーにメールで送信します。`mail` パッケージでは、各種のメールを mailable として表現します。これは、`Build` メソッドが、メールの [view](views.md) を本文とする送信用メッセージを返す型です。その後、Resend、Amazon SES、または [transport you write yourself](#writing-a-transport) を通じて配信します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. To get started, set these variables in `.env`: -->
メール設定では、デフォルトのメーラー、送信者、および使用するメーラーを指定します。まず`.env`に次の変数を設定します。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't name its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The queue's default connection, and that connection's default queue |
| `MAIL_TRIES`, `MAIL_BACKOFF` | How many times a worker tries each [queued email](#queueing-mail), and the seconds between tries, separated by commas | `3` and `10,60` |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `MAIL_MAILER` | デフォルトのメーラー | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 送信者を個別に指定していないすべてのメールの送信者 | `hello@example.com`、名前は`APP_NAME`に基づく |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail)の送信先 | キューのデフォルト接続と、その接続のデフォルトキュー |
| `MAIL_TRIES`, `MAIL_BACKOFF` | ワーカーが各[queued email](#queueing-mail)を試行する回数と、試行間の秒数（カンマ区切り） | `3`と`10,60` |
| `MAIL_LOGO_URL` | [email header](#mail-views)の画像 | なし。そのため、ヘッダーには`APP_NAME`が表示されます |

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- A mailer is a named way to send email, like Resend or Amazon SES. `MAIL_MAILER` chooses the mailer that every email goes through unless the code that sends it names another. Laravel includes these mailers: -->
メーラーは、Resend や Amazon SES のような、名前付きのメール送信方法です。`MAIL_MAILER` は、送信コードで別のメーラーが指定されない限り、すべてのメールの送信に使用されるメーラーを選択します。Laravel には次のメーラーが含まれています。

<!--
| Mailer | Description |
| --- | --- |
| `resend` | Sends through [Resend's API](#resend). |
| `ses` | Sends through [Amazon SES](#amazon-ses). |
| `log` | Writes each email to the application log instead of sending. |
| `failover` | Tries mailers in order until one succeeds when [failing over](#failing-over). |
-->
| メーラー | 説明 |
| --- | --- |
| `resend` | [Resend's API](#resend) 経由で送信します。 |
| `ses` | [Amazon SES](#amazon-ses) 経由で送信します。 |
| `log` | 各メールを送信せずにアプリケーションログに書き込みます。 |
| `failover` | [failing over](#failing-over)の場合、いずれかが成功するまでメーラーを順番に試します。 |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, subject, and plain-text body at the `info` level, and the HTML body at `debug`, so you can read what your application would have sent. -->
デフォルトのメーラーは`log`なので、新しいアプリケーションはプロバイダーを選ぶまでメールを配信しません。ローカル開発ではこの設定を使います。送信者、宛先、件名、プレーンテキスト本文を`info`レベル、HTML本文を`debug`レベルで記録するので、実際に送る内容を確認できます。

<!-- Sometimes one kind of email should go through a different provider, such as receipts through SES while the rest of your email goes through Resend. To send one email through a mailer other than the default, start with `mail.Use` and the mailer's name instead of `mail.To`: -->
領収書はSES、それ以外はResendというように、特定の種類のメールだけ別のプロバイダーを使えます。1通だけデフォルト以外のメーラーで送るには、`mail.Use`にメーラー名を指定して始めます。通常の開始点は`mail.To`です。

```go
err := mail.Use("ses").To(customer).Send(r, mails.OrderShipped{Order: order})
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key, so it's the shortest path from the `log` mailer to real email. Set `RESEND_API_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)にはAPIキーだけが必要で、`log`メーラーから実際の配信に切り替える最も簡単な方法です。`RESEND_API_KEY`にAPIキーを設定し、メーラーを選択します。

```ini
MAIL_MAILER=resend
RESEND_API_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. The `mail/resend` package holds both as options that only the `resend` transport reads. List them in a message's `Options`: -->
Resendではメールのデザインをホスト型テンプレートに保存し、受信者がトピック別に購読を解除できます。`mail/resend`パッケージはこの2つを`resend`トランスポート専用のオプションとして用意しています。メッセージの`Options`に指定します。

```go
import (
	"go.laravel.com/mail"
	"go.laravel.com/mail/resend"
)

welcome := mail.Message{
	Subject: "Welcome to Acme",
	Options: []mail.TransportOption{
		resend.Template{
			ID:        "welcome",
			Variables: map[string]any{"CTA_LINK": "https://acme.test/start"},
		},
	},
}

changelog := mail.Message{
	Subject: "What's new in October",
	View:    "mails.changelog",
	Data:    "October",
	Options: []mail.TransportOption{resend.Topic{ID: "product-updates"}},
}
```

<!-- A Resend template supplies the body, so the first message has no `View`, `HTML`, or `Text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resendのテンプレートが本文を提供するため、最初のメッセージには`View`、`HTML`、`Text`がありません。他のトランスポートはResendのオプションを無視します。そのためSESでこのテンプレートメールを送信すると、本文がなく失敗します。

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send through Amazon SES, select the `ses` mailer. If you verified your domain in a different region from `AWS_DEFAULT_REGION`, set `SES_REGION` to that region. You may also set `SES_CONFIGURATION_SET` to use a configuration set for every email: -->
Amazon SESを使用して送信するには、`ses`メーラを選択します。`AWS_DEFAULT_REGION`とは異なるリージョンでドメインを検証した場合は、`SES_REGION`にそのリージョンを設定します。また、`SES_CONFIGURATION_SET`を設定して、すべてのメールに設定セットを使用することもできます：

```ini
MAIL_MAILER=ses
SES_REGION=eu-west-1
SES_CONFIGURATION_SET=transactional
```

<!-- The `ses` mailer reads `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it finds credentials as an [S3 disk](filesystem.md#aws-credentials) does, including the profile that `AWS_PROFILE` names, or a server's IAM role on an EC2 instance, an ECS task, or an EKS pod. SES sends only from addresses and domains that you've verified with it. -->
`ses` メーラーは `AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`、`AWS_SESSION_TOKEN` を読み取ります。これらがない場合は、[S3 disk](filesystem.md#aws-credentials) と同じ方法で認証情報を探します。これには、`AWS_PROFILE` が指定するプロファイルや、EC2 インスタンス、ECS タスク、EKS ポッド上のサーバーの IAM ロールが含まれます。SES は、SES で検証済みのアドレスとドメインからのみ送信します。

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The built-in `failover` mailer tries `resend`, then `ses`, and logs a warning when one fails before moving on to the next. To use it, select it as your default mailer: -->
プロバイダーに障害が起きると、フェイルオーバーメーラーが予備のメーラーで送信します。組み込みの`failover`メーラーは`resend`、`ses`の順に試し、失敗すると警告を記録して次に進みます。使うにはデフォルトのメーラーに設定します。

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, list the mailers it tries, in order, in the [`configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
別の順序や別のメーラーの組み合わせでフェイルオーバーするには、オプションの[`configure` function](configuration.md#changing-laravels-configuration)に試行するメーラーを順番に並べます。このオプションは`bootstrap/app.go`にあります。

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Mail.Failover = []string{"ses", "resend"}
}
```

<a name="defining-your-own-mailers"></a>
<!-- ### Defining your own mailers -->
### Defining your own mailers

<!-- When you need another mailer beyond the defaults, like a second Resend account for marketing email, register it in your options' `Register` function in `bootstrap/app.go`, under the name you'll send through. Reading credentials from `app.Env()` respects `.env.testing` and `laraveltest.Env` in tests: -->
マーケティングメール用の 2 つ目の Resend アカウントなど、デフォルト以外のメーラーが必要な場合は、`bootstrap/app.go` にあるオプションの `Register` 関数で、送信時に使用する名前を付けて登録してください。`app.Env()` から認証情報を読み取ると、テストで `.env.testing` と `laraveltest.Env` が尊重されます:

```go
// bootstrap/app.go
func Options() laravel.Options {
	return laravel.Options{
		Register: func(app *laravel.Registrar) error {
			app.Mailer("marketing", &resend.Transport{
				Key: app.Env().String("RESEND_MARKETING_KEY"),
			})

			return nil
		},
		// ...
	}
}
```

<!-- You may then send through the mailer by name: `mail.Use("marketing").To(user).Queue(r, mails.Changelog{})`. To add a mailer for a provider that Laravel doesn't include, [write a transport](#writing-a-transport) of your own. -->
その後、名前を指定してそのメーラー経由で送信できます: `mail.Use("marketing").To(user).Queue(r, mails.Changelog{})`。Laravel に含まれていないプロバイダー用のメーラーを追加するには、独自の [write a transport](#writing-a-transport)。

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a type representing one kind of email, typically placed in your application's `mails` package. Its `Build` method returns the `mail.Message` to send. For example, suppose your application has an `Order` [model](models.md): -->
mailableは1種類のメールを表す型で、通常はアプリケーションの`mails`パッケージに置きます。`Build`メソッドは送信する`mail.Message`を返します。たとえばアプリケーションに`Order`という[model](models.md)があるとします。

```go
// mails/order_shipped.go
package mails

import (
	"context"
	"fmt"

	"go.laravel.com/mail"

	"app/models"
)

type OrderShipped struct {
	Order models.Order
}

func (m OrderShipped) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Order #%d has shipped", m.Order.ID),
		View:    "mails.order-shipped",
		Data:    m,
	}
}
```

<!-- `View` names the email's view, so `mails.order-shipped` renders `resources/views/mails/order-shipped.html`. `Data` is what the view displays. Passing the mailable itself lets the view read each field by its name, like `{{.Order.ID}}`. -->
`View` はメールのビュー名を指定するため、`mails.order-shipped` は `resources/views/mails/order-shipped.html` をレンダリングします。`Data` はビューに表示するデータです。mailable 自体を渡すと、ビューは `{{.Order.ID}}` のように各フィールドを名前で読み取れます。

<!-- Laravel renders that view as the email's HTML body, and automatically generates a matching [plain text version](#plain-text-versions) from it, so mail clients and spam filters receive both formats without you maintaining two templates. -->
Laravel はそのビューをメールの HTML 本文としてレンダリングし、そこから対応する [plain text version](#plain-text-versions) を自動生成するため、2 つのテンプレートを管理しなくても、メールクライアントとスパムフィルターは両方の形式を受け取れます。

<!-- The code that sends the email fills in the mailable's fields, and Laravel calls `Build` when that code calls `Send` or `Queue`. Use the `ctx` that `Build` receives to read your configuration or build a URL. URLs start with your `APP_URL`, as they do in the email's view. -->
メールを送信するコードがMailableのフィールドに値を設定し、そのコードが`Send`または`Queue`を呼び出すと、Laravelは`Build`を呼び出します。設定の読み取りやURLの構築には、`Build`が受け取る`ctx`を使用します。URLは、メールのビューと同様に`APP_URL`で始まります。

<!-- A mailable may also name its own recipients and attachments in its message, for example an invoice email that always goes to the user it's about. `To`, `CC`, `BCC`, and `ReplyTo` take [addresses](#recipients), and `Attachments` takes [attachments](#attachments): -->
mailable は、メッセージ内で自身の宛先や添付ファイルを指定することもできます。たとえば、対象のユーザーに必ず送信される請求書メールなどです。`To`、`CC`、`BCC`、`ReplyTo` は [addresses](#recipients) を受け取り、`Attachments` は [attachments](#attachments) を受け取ります:

```go
type InvoicePaid struct {
	User   models.User
	Number int
	PDF    []byte
}

func (m InvoicePaid) Build(ctx context.Context) mail.Message {
	return mail.Message{
		To:      []mail.Address{m.User.MailAddress()},
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
		},
	}
}
```

<a name="the-message"></a>
<!-- ### The message -->
### The message

<!-- `mail.Message` holds everything about an email, and a mailable sets only the fields its email needs: -->
`mail.Message`はメールのすべての属性を保持します。mailableではそのメールに必要なフィールドだけを設定します。

<!--
| Field | Sets |
| --- | --- |
| `From` | The sender, instead of `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME`. |
| `ReplyTo` | Addresses that replies go to. |
| `To`, `CC`, `BCC` | Recipients, added to the recipients the code that sends names. |
| `Subject` | The subject. |
| `View` | The name of the view that renders the HTML body, and a text body generated from the same view. |
| `Data` | What `View` and `TextView` display. |
| `TextView` | The name of a [`.txt` view](#plain-text-versions) that renders the text body, instead of the generated one. |
| `HTML` | An HTML body you built yourself (for example, with a Markdown renderer) for an email without a `View`. |
| `Text` | The plain text body, instead of the generated one. With `Text` and no `View`, the email has only a text body. |
| `Attachments` | [Files to attach](#attachments). |
| `Inline` | [Inline images](#inline-images), by content ID. |
| `Headers` | Custom headers, like `List-Unsubscribe`. |
| `Tags` | Names and values that the provider stores with the email, for filtering and webhooks. |
| `Options` | Options for one provider, like a [Resend template](#transport-options). |
-->
| フィールド | 設定内容 |
| --- | --- |
| `From` | `MAIL_FROM_ADDRESS` と `MAIL_FROM_NAME` の代わりに使用する送信者。 |
| `ReplyTo` | 返信の送信先アドレス。 |
| `To`, `CC`, `BCC` | 受信者。送信するコードが指定する受信者に追加されます。 |
| `Subject` | 件名。 |
| `View` | HTML 本文をレンダリングするビューの名前と、同じビューから生成されるテキスト本文。 |
| `Data` | `View` と `TextView` が表示する内容。 |
| `TextView` | 自動生成されたテキスト本文の代わりに、テキスト本文をレンダリングする [`.txt` view](#plain-text-versions) の名前。 |
| `HTML` | `View` のないメール用に自分で作成した HTML 本文（たとえば、Markdown レンダラーを使用）。 |
| `Text` | 生成された本文の代わりに使用するプレーンテキストの本文。`Text` があり、`View` がない場合、メールにはテキスト本文のみが含まれます。 |
| `Attachments` | [Files to attach](#attachments)。 |
| `Inline` | コンテンツ ID による [Inline images](#inline-images)。 |
| `Headers` | `List-Unsubscribe` などのカスタムヘッダー。 |
| `Tags` | フィルタリングや Webhook 用に、プロバイダーがメールとともに保存する名前と値。 |
| `Options` | [Resend template](#transport-options) など、特定のプロバイダー向けのオプション。 |

<!-- Because `mail.Message` is a mailable too, you may send quick one-off emails without defining a type, for example a note to your operations team when a nightly import finishes: -->
`mail.Message` も mailable なので、型を定義せずに単発のメールを手軽に送信できます。たとえば、夜間のインポートが完了したときに運用チームへ通知を送る場合です:

```go
err := mail.To(mail.Addr("ops@example.com")).Send(ctx, mail.Message{
	Subject: "Import finished",
	Text:    "The nightly import finished.",
})
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- Mail views are `html/template` files in `resources/views`, like your application's other [views](views.md). Rendering `mail::layout` wraps your email in Laravel's responsive layout, complete with a header that shows your logo or `APP_NAME` linked to `APP_URL`, and a footer. Place your email's body in the layout's `content` block: -->
メールビューは、アプリケーションの他の[views](views.md)と同じように`resources/views`に置く`html/template`ファイルです。`mail::layout`をレンダリングすると、メールはLaravelのレスポンシブレイアウトで表示されます。ヘッダーには`APP_URL`にリンクするロゴまたは`APP_NAME`が表示され、フッターも含まれます。本文はレイアウトの`content`ブロックに記述します。

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mail::layout" .}}

{{define "content"}}
<h1>Your order shipped</h1>
<p>
    Thanks for shopping with us! We've packed up order #{{.Order.ID}} and handed it
    to the carrier.
</p>
<p>
    Use the tracking link below for the latest updates. It may take a few hours for
    the first scan to appear.
</p>

{{template "mail::panel" (render "delivery" .)}}

{{template "mail::button" (dict
    "Label" "Track your order"
    "URL" (route "orders.show" "order" .Order.ID)
)}}
{{end}}

{{define "delivery"}}<strong>Estimated delivery</strong><br>{{.Order.ETA}}{{end}}
```

<!-- Email often goes out from a job or a command, so mail views render without a request, even when a handler sends the email. You may still use `route`, `url`, and `config`, and their URLs start with `APP_URL`. Functions that read the request, such as `old`, `csrfField`, and `session`, fail the render. -->
メールはジョブやコマンドから送信することが多いため、ハンドラーから送るときもメールビューはリクエストなしでレンダリングされます。`route`、`url`、`config`は引き続き使用でき、URLは`APP_URL`で始まります。`old`、`csrfField`、`session`などリクエストを参照する関数を使うとレンダリングに失敗します。

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
ヘッダーにロゴを表示するには、`MAIL_LOGO_URL`に公開URLを設定します。GmailとOutlookはSVG画像を表示しないため、高さ64ピクセル、幅400ピクセル以下のPNGを使用してください。

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- ![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp) -->
![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp)

<!-- Laravel's built-in mail components give your emails a clean, modern design that works well for most applications, and save you from wrestling with email HTML and inline styles. Each component takes one value, so pass a button its settings with `dict`, and pass a component that wraps content a block of your own with `render`, as shown above: -->
Laravelの組み込みメールコンポーネントを使うと、メールのHTMLやインラインスタイルを細かく調整しなくても、多くのアプリケーションに適したデザインを適用できます。各コンポーネントが受け取る値は1つです。上の例のように、ボタンの設定は`dict`で、コンテンツを囲むコンポーネントに渡す独自のブロックは`render`で指定します。

<!--
| Component | Shows |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | A link styled as a button: black, or white with a border when you add `"Secondary" true`. Add `"Align" "center"` or `"Align" "right"` to move it. |
| `{{template "mail::panel" (render "eta" .)}}` | A box that sets content apart. |
| `{{template "mail::table" (render "items" .)}}` | A wrapper for an HTML `<table>`. |
| `{{template "mail::subcopy" (render "link" .)}}` | Fine print below the body. Put it in the `subcopy` block. |
| `{{template "mail::header"}}` | The header row that `mail::layout` shows. |
| `{{template "mail::footer" "Acme Inc."}}` | The footer that `mail::layout` shows. |
-->
| コンポーネント | 表示内容 |
| --- | --- |
| `{{template "mail::button" (dict "Label" "Pay" "URL" .URL)}}` | ボタンのスタイルを適用したリンク。黒色、または `"Secondary" true` を追加すると枠線付きの白色になります。位置を移動するには `"Align" "center"` または `"Align" "right"` を追加します。 |
| `{{template "mail::panel" (render "eta" .)}}` | コンテンツを区別して表示するボックス。 |
| `{{template "mail::table" (render "items" .)}}` | HTML の `<table>` 用のラッパー。 |
| `{{template "mail::subcopy" (render "link" .)}}` | 本文の下に表示される注意書き。`subcopy` ブロック内に配置します。 |
| `{{template "mail::header"}}` | `mail::layout`が表示するヘッダー行。 |
| `{{template "mail::footer" "Acme Inc."}}` | `mail::layout` が表示するフッター。 |

<!-- `render` runs one of the view's own `{{define}}` blocks with the value you pass it, and returns the block's HTML. For example, the block that a table wraps may loop over the order's items: -->
`render`は渡された値でビュー内の`{{define}}`ブロックを1つ実行し、そのHTMLを返します。たとえばテーブルで囲むブロック内で注文の明細を反復処理できます。

```html
{{template "mail::table" (render "items" .)}}

{{define "items"}}
<table>
<tr><th>Item</th><th>Qty</th><th>Amount</th></tr>
{{range .Order.Items}}<tr><td>{{.Name}}</td><td>{{.Qty}}</td><td>{{.Amount}}</td></tr>{{end}}
</table>
{{end}}
```

<!-- `mail::layout` has these blocks: -->
`mail::layout`には次のブロックがあります:

<!--
| Block | Holds | Default |
| --- | --- | --- |
| `content` | The email's body | Empty |
| `subcopy` | Fine print, like the button's URL | Empty |
| `header` | The header row | `{{template "mail::header"}}` |
| `footer` | The footer | `© {{config.App.Name}}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |
-->
| ブロック | 内容 | デフォルト |
| --- | --- | --- |
| `content` | メールの本文 | 空 |
| `subcopy` | ボタンのURLなどの補足情報 | 空 |
| `header` | ヘッダー行 | `{{template "mail::header"}}` |
| `footer` | フッター | `© {{config.App.Name}}. All rights reserved.` |
| `head` | `<head>` 内の追加タグ | 空 |

<!-- The layout reads your application's name, URL, and logo with `config` (for example, `{{config.App.Name}}`), and your own mail views may do the same. -->
レイアウトは、`config`（たとえば `{{config.App.Name}}`）を使ってアプリケーションの名前、URL、ロゴを読み取ります。独自のメールビューでも同じことができます。

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. Laravel generates a text body for every email by rendering the view a second time with simplified component markup, and converting that HTML into plain text. The order email above becomes: -->
メールをプレーンテキストで読む人もいます。また、スパムフィルターはテキスト本文があるメールをより信頼します。Laravelは簡略化したコンポーネントのマークアップでビューをもう一度レンダリングし、そのHTMLをプレーンテキストに変換して各メールのテキスト本文を生成します。上の注文メールは次のようになります。

```text
Acme: https://acme.test

Your order shipped
==================

Thanks for shopping with us! We've packed up order #42 and handed it to the carrier.

Use the tracking link below for the latest updates. It may take a few hours for the first scan to appear.

    Estimated delivery
    November 27–30

Track your order: https://acme.test/orders/42

© Acme. All rights reserved.
```

<!-- During the second render, `isText` is true, so your own views may leave out markup that has no place in text, like `{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}`. -->
2 回目のレンダリングでは `isText` が true になるため、独自のビューでは、`{{if not isText}}<img src="https://acme.test/images/hero.png" alt="">{{end}}` のようなテキストには不要なマークアップを省略できます。

<!-- If you'd rather write the text body yourself, add a `.txt` view with the same name (for example, `resources/views/mails/order-shipped.txt`) and set the message's `TextView` to `mails.order-shipped`. `text/template` renders the file and escapes nothing, so `&` and `<` show as they are: -->
テキスト本文を自分で記述したい場合は、同じ名前の `.txt` ビュー（たとえば `resources/views/mails/order-shipped.txt`）を追加し、メッセージの `TextView` を `mails.order-shipped` に設定します。`text/template` はファイルをレンダリングし、何もエスケープしないため、`&` と `<` はそのまま表示されます:

```text
Your order #{{.Order.ID}} shipped, and arrives {{.Order.ETA}}.

Track it at {{route "orders.show" "order" .Order.ID}}
```

<!-- For a text body that needs no view at all, set the message's `Text`. -->
ビューを使わずテキスト本文を指定するには、メッセージの`Text`を設定します。

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Render `mail::layout` and define the blocks you want to change: -->
すべてのメールでフッター、ヘッダー、追加のCSSを共通にするには、独自のベースビューを作成します。`mail::layout`をレンダリングし、変更したいブロックを定義します。

```html
<!-- resources/views/mails/base.html -->

{{template "mail::layout" .}}

{{define "footer"}}{{template "mail::footer" (render "preferences" .)}}{{end}}

{{define "preferences"}}Acme Inc. · <a href="{{url "/settings/email"}}">Email preferences</a>{{end}}

{{define "head"}}<style>.content h1 { font-size: 20px; }</style>{{end}}
```

<!-- Then render your base view instead of `mail::layout`: -->
次に`mail::layout`の代わりに独自のベースビューをレンダリングします。

```html
<!-- resources/views/mails/order-shipped.html -->

{{template "mails.base" .}}

{{define "content"}}
<h1>Your order shipped</h1>

{{template "mail::button" (dict
    "Label" "Track your order"
    "URL" (route "orders.show" "order" .Order.ID)
)}}
{{end}}
```

<!-- To change a block for a single email, define it in that email's view instead. The generated text body uses your blocks too. CSS in the `head` block may restyle headings, paragraphs, links, lists, and tables. It can't change the components' colors, because some mail clients ignore `<style>` blocks, so the components set their styles inline. To change those, [copy the components](#customizing-the-components). -->
1通のメールだけブロックを変更するには、そのメールのビューで定義します。自動生成されるテキスト本文にも同じブロックが使われます。`head`ブロックのCSSで見出し、段落、リンク、リスト、表のスタイルを変更できます。一部のメールクライアントは`<style>`ブロックを無視するため、コンポーネントの色はインラインで指定されています。色を変更するには[copy the components](#customizing-the-components)の手順に従います。

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the layout itself, copy Laravel's view into `resources/views/vendor/mail/` and edit your copy. The `vendor:publish` command copies one component, like the button: -->
コンポーネントやレイアウト自体を変更するには、Laravel のビューを `resources/views/vendor/mail/` にコピーし、そのコピーを編集します。`vendor:publish` コマンドは、ボタンなどのコンポーネントを 1 つコピーします:

```shell
laravel vendor:publish mail button
```

<!-- Run the command without a component's name to copy every component and the layout. Laravel then renders your copy wherever an email uses that component, including Laravel's own password reset and verification emails, and keeps using its own view for each one you didn't copy: -->
コンポーネント名を省略して実行すると、すべてのコンポーネントとレイアウトをコピーします。以降はそのコンポーネントを使うすべてのメールでコピーがレンダリングされます。Laravel自身のパスワード再設定メールや確認メールも対象です。コピーしなかったものには引き続きLaravelのビューを使います。

<!--
| Laravel's view | Your copy |
| --- | --- |
| `mail::button` | `resources/views/vendor/mail/button.html` |
| `mail::layout` | `resources/views/vendor/mail/layout.html` |
-->
| Laravel のビュー | コピー先 |
| --- | --- |
| `mail::button` | `resources/views/vendor/mail/button.html` |
| `mail::layout` | `resources/views/vendor/mail/layout.html` |

<!-- Each component's view has an `{{if isText}}` branch, which writes the component's markup for the text render (for example, the button's label and URL). Keep that branch when you change the component's HTML. -->
各コンポーネントのビューには `{{if isText}}` 分岐があり、テキストとしてレンダリングするためのコンポーネントのマークアップ（たとえば、ボタンのラベルと URL）を出力します。コンポーネントの HTML を変更する際は、この分岐を残してください。

<a name="outlook"></a>
<!--
&gt; [!NOTE]
&gt; Because `html/template` strips HTML comments, use `{{mso ...}}` to emit Outlook conditional comments (`&lt;!--[if mso]&gt;...&lt;![endif]--&gt;`). `mso` writes unescaped markup, so pass only literal strings written in the view, never user data.
-->
> [!NOTE]
> `html/template` は HTML コメントを削除するため、Outlook の条件付きコメント（`<!--[if mso]>...<![endif]-->`）を出力するには `{{mso ...}}` を使用してください。`mso` はエスケープされていないマークアップを出力するため、ビューに記述された文字列リテラルのみを渡し、ユーザーデータは決して渡さないでください。

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While designing an email, you can preview it in your browser without sending it. `mail.Render` returns the `*mail.Email` that a transport would receive, so a route that you register only in the local environment may return the email's HTML: -->
メールのデザイン中は、送信せずにブラウザーでプレビューできます。`mail.Render`はトランスポートに渡る`*mail.Email`を返すので、ローカル環境でのみ登録するルートからメールのHTMLを返せます。

```go
// handlers/mailpreview/mailpreview.go
package mailpreview

import (
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
	"app/models"
)

func OrderShipped(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r)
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

<!-- To send a mailable, name its recipients with `mail.To` and call `Queue` or `Send`. Most handlers should queue email, so the response doesn't wait on the mail provider and a queue worker can retry a failed send. For example, this handler ships an order and emails the customer: -->
mailableを送るには`mail.To`で宛先を指定し、`Queue`または`Send`を呼び出します。通常のハンドラーではメールをキューに入れると、レスポンスはプロバイダーを待たずに返り、ワーカーが配信失敗を再試行できます。次の例では注文を出荷して顧客にメールを送信します。

```go
package orders

import (
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
	"app/models"
)

func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r)
	if err != nil {
		return web.Fail(err)
	}

	customer, err := model.Find[models.User](r, order.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Ship the order...

	if err := mail.To(customer).Queue(r, mails.OrderShipped{Order: order}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("orders.show", &order)
}
```

<!-- A [queued job](queues.md), a [command](console.md), or a function deeper in your application sends email as this handler does, but passes the `ctx` it received instead of `r`. -->
[queued job](queues.md)や[command](console.md)、あるいはアプリケーション内部の関数からも同じ方法で送信できます。その場合は`r`の代わりに受け取った`ctx`を渡します。

<!-- Both methods render and check the email before they return, so a view that fails to render, an invalid address, or a missing recipient returns an error at the call site before anything reaches your mail provider: -->
どちらのメソッドも戻る前にメールをレンダリングして検査します。そのためビューのレンダリング失敗、不正なアドレス、宛先の欠落は、プロバイダーへの送信前に呼び出し元にエラーとして返ります。

<!--
- **`Queue`** pushes the rendered email onto your [queue](#queueing-mail), and returns right away while a queue worker delivers it, with retries that survive crashes and deploys.
- **`Send`** delivers the email straight away and waits for the provider's answer, returning the provider's error when it refuses the email. Laravel doesn't retry a failed send, so use `Send` in a command, or in a job that retries on its own:
-->
- **`Queue`** はレンダリングしたメールを[queue](#queueing-mail)に投入してすぐに戻ります。キューワーカーが配信し、クラッシュやデプロイをまたいでも再試行できます。
- **`Send`** はただちに配信してプロバイダーの応答を待ち、メールが拒否されるとプロバイダーのエラーを返します。Laravelは送信失敗を再試行しないため、`Send`はコマンドや自身で再試行するジョブ内で使用します。

```go
err := mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
```

<!-- If a mailable already names its recipients in its message, as [`InvoicePaid`](#writing-mailables) does, you may skip `mail.To` and pass the mailable straight to `mail.Queue` or `mail.Send`: -->
[`InvoicePaid`](#writing-mailables)のようにmailableのメッセージ自体が宛先を指定している場合は、`mail.To`を省略してmailableを`mail.Queue`または`mail.Send`に直接渡せます。

```go
err := mail.Queue(r, mails.InvoicePaid{User: user, Number: 42, PDF: pdf})
```

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `To`, `CC`, and `BCC` take any number of values that have a `MailAddress` method, including `mail.Address`. Give your `User` model this method in `models/user.go` so you may pass a user directly: -->
`To`、`CC`、`BCC` は、`mail.Address` を含む、`MailAddress` メソッドを持つ値を任意の数だけ受け取ります。ユーザーを直接渡せるように、`models/user.go` で `User` モデルにこのメソッドを追加してください。

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other model that receives email a `MailAddress` method of its own, for example a team that receives its invoices at a billing address. For literal email addresses, use `mail.Addr(email, name...)`, which builds a `mail.Address`. Each call adds recipients and returns a new mailer, so you may chain the calls, and keep a mailer to send several emails to the same people: -->
請求先アドレスで請求書を受け取るチームなど、メールを受け取るほかのモデルにも、それぞれ独自の `MailAddress` メソッドを追加してください。メールアドレスを直接指定する場合は、`mail.Address` を作成する `mail.Addr(email, name...)` を使用してください。各呼び出しは受信者を追加し、新しいメーラーを返すため、呼び出しをチェーンしたり、メーラーを保持して同じ相手に複数のメールを送信したりできます。

```go
mail.To(user)
mail.To(mail.Addr("taylor@laravel.com", "Taylor Otwell"))
mail.To(
	mail.Addr("taylor@laravel.com"),
	mail.Addr("james@laravel.com"),
)
mail.To(user).
	CC(mail.Addr("sales@example.com")).
	BCC(mail.Addr("audit@example.com"))
```

<!-- The signed-in user is a `*models.User`, which has the same method, so a handler may send straight to them. For example, suppose your application defines a `Welcome` mailable: -->
ログイン中のユーザーは同じメソッドを持つ`*models.User`なので、ハンドラーから直接メールを送信できます。たとえばアプリケーションが`Welcome`というmailableを定義しているとします。

```go
func ResendWelcome(r *web.Request) *web.Response {
	if err := mail.To(models.CurrentUser(r)).Queue(r, mails.Welcome{}); err != nil {
		return web.Fail(err)
	}

	return web.Text("We've sent the welcome email again.")
}
```

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `Queue` sends the email from a [queue worker](queues.md#running-the-worker), which retries it when the provider fails. Queued email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name. Before you call `Queue`, you may delay the email and choose where its job goes. In the `Ship` handler above: -->
`Queue`を呼ぶと[queue worker](queues.md#running-the-worker)がメールを送信し、プロバイダー側で障害が発生すると再試行します。メールは`MAIL_QUEUE_CONNECTION`と`MAIL_QUEUE`で指定した接続とキューに入ります。`Queue`を呼ぶ前に送信を遅らせたり、ジョブの処理先を選んだりできます。先ほどの`Ship`ハンドラーでは次のように記述します。

```go
err := mail.To(customer).
	Delay(10*time.Minute).
	OnConnection("redis").
	OnQueue("mail").
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- A worker tries to send each queued email three times. It waits 10 seconds before the second try and a minute before the third. If your mail provider is down for longer than that, the email becomes a [failed job](queues.md#failed-jobs), and the customer doesn't receive it. To keep trying for longer, set `MAIL_TRIES` and `MAIL_BACKOFF` in `.env`. These variables cover all queued email, including the password reset and verification emails that Laravel sends: -->
ワーカーは、キューに入れられた各メールの送信を3回試みます。2回目の試行前に10秒、3回目の試行前に1分待ちます。メールプロバイダの停止がそれより長く続くと、メールは[failed job](queues.md#failed-jobs)になり、顧客には届きません。より長く試行を続けるには、`.env`で`MAIL_TRIES`と`MAIL_BACKOFF`を設定します。これらの変数は、Laravelが送信するパスワードリセットメールや確認メールを含む、キューに入れられたすべてのメールに適用されます:

```ini
MAIL_TRIES=8
MAIL_BACKOFF=10,60,600
```

<!-- With these values, the worker waits 10 seconds, then a minute, then 10 minutes before each remaining try. To choose different values for one email, call `Tries` and `Backoff` before you queue it: -->
これらの値を設定すると、ワーカーは10秒、次に1分、その後は残りの各試行の前に10分待ちます。特定のメールに異なる値を設定するには、キューに入れる前に`Tries`と`Backoff`を呼び出します:

```go
err := mail.To(customer).
	Tries(5).
	Backoff(30*time.Second, 5*time.Minute).
	Queue(r, mails.OrderShipped{Order: order})
```

<!-- The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `Send`: -->
メールの内容はキュー投入時に確定するので、遅延配信でもその時点の注文状態が表示されます。配信時点のデータが必要なら、独自の[job](queues.md)をディスパッチしてデータを読み込み、`Send`を呼び出します。

```go
// jobs/send_delivery_update.go
package jobs

import (
	"context"

	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/mails"
	"app/models"
)

type SendDeliveryUpdate struct {
	OrderID int64
}

func (j SendDeliveryUpdate) Handle(ctx context.Context) error {
	order, err := model.Find[models.Order](ctx, j.OrderID)
	if err != nil {
		return err
	}

	customer, err := model.Find[models.User](ctx, order.UserID)
	if err != nil {
		return err
	}

	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If you want to send an email without waiting for your mail provider and without running a queue worker, send it as [background work](context.md#background-work). In the `Ship` handler above, the handler then returns without waiting for the provider: -->
キューワーカーを起動せず、メールプロバイダーの応答も待たずに送信するには、メールを[background work](context.md#background-work)として送ります。先ほどの`Ship`ハンドラーは次のように記述すると、プロバイダーの応答を待たずに処理を返します。

```go
r.Background(func(ctx context.Context) error {
	return mail.To(customer).Send(ctx, mails.OrderShipped{Order: order})
})

return web.RedirectRoute("orders.show", &order)
```

<!-- Inside a [transaction](database.md#transactions), the background send starts once the transaction commits, and a rollback discards it. Laravel reports a failed send, and the server waits for background sends to finish when it shuts down. However, background work isn't stored anywhere, so a failed send isn't retried and a crash loses the email. Use [`Queue`](#queueing-mail) for email that must arrive. -->
[transaction](database.md#transactions)内ではコミット後にバックグラウンド送信が始まり、ロールバックすると送信は破棄されます。Laravelは送信の失敗を報告し、サーバーは終了時にバックグラウンド送信の完了を待ちます。ただし、バックグラウンド作業は永続化されません。失敗しても再試行されず、クラッシュするとメールは失われます。確実に届けたいメールには[`Queue`](#queueing-mail)を使います。

<!--
> [!NOTE]
> `Queue` automatically waits for an active [database transaction](database.md#transactions) to commit before dispatching, whereas `Send` delivers immediately. If you call `Send` inside a transaction, wrap it in [`db.AfterCommit`](database.md#after-commit-work).
-->
> [!NOTE]
> `Queue` は、アクティブな [database transaction](database.md#transactions) がコミットされるのを自動的に待ってから送信処理を開始しますが、`Send` は即座に配信します。トランザクション内で `Send` を呼び出す場合は、[`db.AfterCommit`](database.md#after-commit-work) でラップしてください。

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

func (m InvoicePaid) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d", m.Number),
		View:    "mails.invoice-paid",
		Data:    m,
		Attachments: []mail.Attachment{
			mail.AttachData(m.PDF, fmt.Sprintf("Invoice-%d.pdf", m.Number)),
			mail.AttachFile("resources/terms.pdf"),
		},
	}
}
```

<!-- A file may come from memory, from your application's own files, from a storage disk, or from the web. Laravel has a function for each source: -->
ファイルは、メモリ、アプリケーション自体のファイル、ストレージディスク、またはウェブから取得できます。Laravel には、それぞれの取得元に対応する関数があります。

<!--
| Function | Attaches |
| --- | --- |
| `AttachData(data, name)` | Bytes you already have in memory, like a PDF your application generated. |
| `AttachUpload(upload, name)` | A file that the visitor [uploaded](requests.md#files) with the current request. |
| `AttachFile(path)` | A file shipped with your application. A relative path is relative to your application's base path. |
| `AttachDisk(disk, name)` | A file on one of your application's [storage disks](filesystem.md) (like S3) by the disk's name. |
| `AttachFS(fsys, name)` | A file in any `fs.FS`, including embedded files. |
| `AttachURL(url)` | A file at an HTTPS URL. Resend fetches it itself, and other transports download it. |
-->
| 関数 | 添付するもの |
| --- | --- |
| `AttachData(data, name)` | アプリケーションが生成した PDF など、すでにメモリ内にあるバイトデータ。 |
| `AttachUpload(upload, name)` | 訪問者が現在のリクエストで[uploaded](requests.md#files)したファイル。 |
| `AttachFile(path)` | アプリケーションに同梱されているファイル。相対パスは、アプリケーションのベースパスを基準とします。 |
| `AttachDisk(disk, name)` | ディスク名を指定して、アプリケーションの [storage disks](filesystem.md)（S3 など）のいずれかにあるファイル。 |
| `AttachFS(fsys, name)` | 埋め込みファイルを含む、任意の`fs.FS`内のファイル。 |
| `AttachURL(url)` | HTTPS URL にあるファイル。Resend は自ら取得し、他のトランスポートはダウンロードします。 |

<!-- An email's attachments may total up to 25 MiB. You may chain `As` and `WithMime` on any attachment to set the file name and content type that the recipient sees. By default, the name is the last part of the path or URL, and the content type follows the name's extension, like `application/pdf` for `Contract.pdf`: -->
メールの添付ファイルは、合計で最大 25 MiB までにできます。どの添付ファイルでも `As` と `WithMime` をチェーンして、受信者に表示されるファイル名とコンテンツタイプを設定できます。デフォルトでは、名前はパスまたは URL の最後の部分になり、コンテンツタイプは名前の拡張子に応じて決まります。たとえば、`Contract.pdf` の場合は `application/pdf` になります。

```go
mail.AttachURL("https://acme.test/guides/onboarding").
	As("Onboarding.pdf").
	WithMime("application/pdf")
```

<!-- `AttachFile`, `AttachDisk`, `AttachFS`, and `AttachURL` read the file when the email is sent. A queued email's job stores only where each of those files is, so the file must still exist when the worker sends the email, and `Queue` returns an error for an attachment from `AttachFS`, which the job can't store. `AttachData` and `AttachUpload` are the exceptions, because the job holds their bytes. -->
`AttachFile`、`AttachDisk`、`AttachFS`、`AttachURL`はメール送信時にファイルを読み込みます。キューに入れたメールのジョブはファイルの場所だけを保存するので、ワーカーが送信する時点でもファイルが必要です。`Queue`は、ジョブに保存できない`AttachFS`の添付ファイルがあるとエラーを返します。`AttachData`と`AttachUpload`はジョブにバイト列を保存するため例外です。

<!-- Laravel deletes an uploaded file once the response is sent, so `AttachUpload` reads the file when you call `Send` or `Queue`. It detects the content type from the file's contents, rather than trusting what the visitor's browser claims. For example, this handler emails the user a copy of the signed contract they upload: -->
Laravelはレスポンスを送った後にアップロードファイルを削除するため、`AttachUpload`は`Send`または`Queue`を呼んだ時点でファイルを読み込みます。コンテンツタイプはブラウザーが申告した値に頼らず、ファイルの内容から判定します。次のハンドラーはユーザーがアップロードした署名済み契約書の写しを本人にメールで送ります。

```go
func StoreContract(r *web.Request) *web.Response {
	var form struct {
		Contract *web.Upload `json:"contract"`
	}
	if err := r.BindInto(&form); err != nil {
		return web.Fail(err)
	}
	if form.Contract == nil {
		return web.Invalid("contract", "Choose the signed contract to upload.")
	}

	err := mail.To(models.CurrentUser(r)).Queue(r, mail.Message{
		Subject:     "Your signed contract",
		Text:        "Here's a copy of the contract you signed.",
		Attachments: []mail.Attachment{mail.AttachUpload(form.Contract, "Contract.pdf")},
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- The visitor's browser names the file, so give the attachment a name of your own (like `Contract.pdf`) or pass `contract.Name` to keep the visitor's. The job holds the whole file until a worker sends the email, so for a large file, [store the upload](requests.md#keeping-uploaded-files) on a disk your workers can reach and attach it with `AttachDisk` instead. Make sure the file stays on the disk until the email and any retries are sent, and clean up old attachments with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
ファイル名は訪問者のブラウザーが付けるため、添付ファイルには独自の名前（`Contract.pdf` など）を付けるか、`contract.Name` を渡して訪問者側の名前を維持してください。ワーカーがメールを送信するまで、ジョブはファイル全体を保持します。そのため、大きなファイルの場合は、代わりにワーカーがアクセスできるディスク上で [store the upload](requests.md#keeping-uploaded-files) を行い、`AttachDisk` で添付してください。メールの送信とすべての再試行が完了するまでファイルがディスク上に残るようにし、ストレージのライフサイクルルールまたは [scheduled task](scheduling.md) で古い添付ファイルを削除してください。

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, put it in the message's `Inline` under a content ID: -->
メール本文に画像を表示するには、メッセージの`Inline`にコンテンツIDをキーとして画像を追加します。

```go
mail.Message{
	Subject: "Welcome to Acme",
	View:    "mails.welcome",
	Inline:  map[string]mail.Attachment{"logo": mail.AttachFile("resources/images/logo.png")},
}
```

<!-- The view then shows the image with a `cid:` URL and the same content ID: -->
ビューでは`cid:` URLと同じコンテンツIDを使って画像を表示します。

```html
<img src="cid:logo" alt="Acme">
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- When your application [exports traces](tracing.md), Laravel traces each email in a `mail.render` span and a `mail.send` span, inside the span of the request, command, or job that sends it. The spans carry the mailable's type, the mailer, the transport, the email's ID, and how many recipients it has, but never addresses, subjects, or bodies. The Resend and SES mailers use Laravel's [HTTP client](http-client.md), so each `mail.send` span includes a child span for the provider request and the [HTTP client fake](http-client.md#testing) intercepts those requests in tests. Each successful send also writes a `mail sent` line at the `debug` level that names the mailer, the email's ID, and the mailable's type. -->
アプリケーションで[exports traces](tracing.md)を有効にすると、Laravelは送信元のリクエスト、コマンド、ジョブのスパン内に、メールごとの`mail.render`スパンと`mail.send`スパンを記録します。スパンにはメーラブルの型、メーラー、トランスポート、メールID、宛先数が入り、アドレス、件名、本文は含まれません。ResendとSESのメーラーはLaravelの[HTTP client](http-client.md)を使うので、各`mail.send`スパンにはプロバイダーへのリクエストの子スパンが含まれ、テストでは[HTTP client fake](http-client.md#testing)がリクエストを捕捉します。送信に成功するたびに`mail sent`が`debug`レベルで記録され、ログにはメーラー、メールID、メーラブルの型が残ります。

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To deliver email through another provider, such as Postmark, write a transport, which is any type with a `Send(ctx, *mail.Email) error` method. For example, this Postmark transport uses Laravel's [HTTP client](http-client.md), so you can test it with the HTTP client fake: -->
Postmarkなど別のプロバイダーを通じてメールを送るには、`Send(ctx, *mail.Email) error`メソッドを持つ型でトランスポートを実装します。次のPostmarkトランスポートはLaravelの[HTTP client](http-client.md)を使うため、HTTPクライアントのフェイクでテストできます。

```go
// mails/postmark.go
package mails

import (
	"context"
	"strings"

	"go.laravel.com/httpclient"
	"go.laravel.com/mail"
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

<!-- The transport receives an email that Laravel has already rendered and checked. For a provider that takes a raw message, `email.MIME(ctx)` returns the email in MIME form with its attachments. Return provider errors from `Send`, so the code that sent the email receives them and queue workers retry failed deliveries. A `4xx` response from `EnsureSuccessful`, other than `408`, `409`, or `429`, fails a queued email immediately without retrying, because repeating the request would receive the same rejection. -->
トランスポートはLaravelがすでにレンダリングし検査したメールを受け取ります。プロバイダーが生のメッセージを受け付ける場合は、`email.MIME(ctx)`が添付ファイルを含むMIME形式でメールを返します。`Send`からプロバイダーのエラーを返すことで、送信元のコードにエラーが伝わり、キューワーカーが送信を再試行できます。`4xx`応答が`EnsureSuccessful`から返った場合、`408`、`409`、`429`以外では、キューに入れたメールのジョブは再試行せず直ちに失敗します。リクエストを繰り返しても同じ理由で拒否されるためです。

<!-- Register the transport as a mailer in your options' `Register` function in `bootstrap/app.go`, under the name that `MAIL_MAILER` selects. This example reads the API token from a `POSTMARK_TOKEN` variable through `app.Env()`: -->
オプションの`Register`関数を定義する`bootstrap/app.go`で、`MAIL_MAILER`が選択する名前でトランスポートをメーラーとして登録します。次の例では`POSTMARK_TOKEN`変数のAPIトークンを`app.Env()`で読み取ります。

```go
// bootstrap/app.go
func Options() laravel.Options {
	return laravel.Options{
		Register: func(app *laravel.Registrar) error {
			app.Mailer("postmark", mails.Postmark{
				Token: app.Env().String("POSTMARK_TOKEN"),
			})

			return nil
		},
		// ...
	}
}
```

<!-- Then select the mailer and supply its token in `.env`: -->
次に`.env`でメーラーを選んでトークンを指定します。

```ini
MAIL_MAILER=postmark
POSTMARK_TOKEN=pm_123
```

<!-- Registering a mailer with the name of one of Laravel's built-in mailers, like `ses`, replaces Laravel's mailer. If you're shipping a reusable transport in a [package](packages.md), add the mailer from the package's `Register` method with `app.Mailer("postmark", transport)` instead. An application's own mailer with the same name wins. -->
`ses` など、Laravel の組み込みメーラーと同じ名前でメーラーを登録すると、Laravel のメーラーが置き換えられます。再利用可能なトランスポートを [package](packages.md) で配布する場合は、代わりにパッケージの `Register` メソッドから `app.Mailer("postmark", transport)` を使ってメーラーを追加してください。同じ名前のアプリケーション独自のメーラーが優先されます。

<!-- A custom transport may also define provider-specific options, like Resend's templates and topics. An option is a type whose `TransportOption` method returns the option's name. A queued email holds its options as JSON, so the option's type must encode to JSON: -->
カスタムトランスポートでは、Resend のテンプレートやトピックのような、プロバイダー固有のオプションも定義できます。オプションは、`TransportOption` メソッドがオプション名を返す型です。キューに入れられたメールはオプションを JSON として保持するため、オプションの型は JSON にエンコードできる必要があります。

```go
type MessageStream struct {
	ID string `json:"id"`
}

func (MessageStream) TransportOption() string { return "postmark.message_stream" }
```

<!-- List the option in a message's `Options`, then read it inside your transport's `Send` with the email's `Option` method, which also reports whether the email has one: -->
メッセージの`Options`にオプションを列挙し、トランスポートの`Send`内でメールの`Option`メソッドを使って読み取ります。このメソッドではメールにそのオプションがあるかどうかも分かります。

```go
// When building the message...
mail.Message{
	Subject: "Product updates",
	View:    "mails.updates",
	Options: []mail.TransportOption{MessageStream{ID: "broadcast"}},
}

// Inside Postmark's Send...
stream, ok, err := email.Option[MessageStream]()
if err != nil {
	return err
}
if !ok {
	stream.ID = "outbound"
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mailtest.New` gives your test's application a fake mailer that records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views, and a view that fails to render fails the test: -->
メール送信コードのテストでは、実際のプロバイダーに接続せずに何を誰に送ったか確認したいことがあります。`mailtest.New`は、メールを実際に送る代わりに記録するフェイクメーラーをテストのアプリケーションに提供します。各メーラブルとレンダリング結果を一緒に保持するので、ビューとメーラブルのフィールドの両方を検証でき、ビューのレンダリングに失敗するとテストも失敗します。

```go
package feature_test

import (
	"strings"
	"testing"

	"go.laravel.com/mail"
	"go.laravel.com/mailtest"

	"app/mails"
	"app/tests"
)

func TestShippingAnOrderEmailsTheCustomer(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	// Create the user and order 42...

	client.Post("/orders/42/ship", nil).AssertRedirect("/orders/42")

	emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
		return m.Order.ID == 42 && email.HasTo("taylor@laravel.com")
	})
}
```

<!-- `Send` counts as sent, and `Queue` counts as queued. The fake records queued email instead of queueing it, so the test needs no worker. The assertions take the mailable's type, and an optional function that receives the mailable and its email. When you pass the function, Go infers the type from the function's first argument: -->
`Send`は送信、`Queue`はキューへの登録として数えます。フェイクはキューに登録するメールを実際にジョブとして投入せず記録するため、ワーカーは不要です。アサーションにはメーラブルの型と、任意でメーラブルとそのメールを受け取る関数を渡します。関数を渡すと、Goがその最初の引数から型を推論します。

<!--
| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)`, `AssertQueued[T](match...)` | A mailable of type `T` was sent, or queued, and matches when you pass `match` |
| `AssertSentTimes[T](count)`, `AssertQueuedTimes[T](count)` | Exactly `count` mailables of type `T` were sent, or queued |
| `AssertNotSent[T]()` | No mailable of type `T` was sent or queued |
| `AssertNothingSent()` | No email was sent or queued |
| `Sent[T]()`, `Queued[T]()` | Each sent, or queued, mailable of type `T` with its email, in order |
| `Emails()`, `QueuedEmails()` | Every email that was sent, or queued, in order |
-->
| メソッド | アサートする内容または戻り値 |
| --- | --- |
| `AssertSent[T](match...)`, `AssertQueued[T](match...)` | 型 `T` の mailable が送信済み、またはキューに登録済みであり、`match` を渡した場合はその条件に一致する |
| `AssertSentTimes[T](count)`, `AssertQueuedTimes[T](count)` | 型 `T` の mailable がちょうど `count` 件送信された、またはキューに登録された |
| `AssertNotSent[T]()` | 型 `T` の mailable が送信もキューへの追加もされていない |
| `AssertNothingSent()` | メールが送信もキューへの追加もされていない |
| `Sent[T]()`, `Queued[T]()` | 送信済み、またはキューに追加済みの型 `T` の各 mailable とそのメールを順番に |
| `Emails()`, `QueuedEmails()` | 送信済み、またはキューに登録済みのすべてのメール（順序どおり） |

<!-- The email passed to the match function has the fields a transport reads, such as `Subject`, `HTML`, `Text`, and `Attachments`, and its `HasTo`, `HasCC`, and `HasBCC` methods check recipients: -->
照合関数が受け取るメールには、`Subject`、`HTML`、`Text`、`Attachments`などトランスポートが読むフィールドがあります。`HasTo`、`HasCC`、`HasBCC`メソッドで宛先を確認できます。

```go
emails.AssertSent(func(m mails.OrderShipped, email *mail.Email) bool {
	return m.Order.ID == 42 &&
		email.HasTo("taylor@laravel.com") &&
		email.HasCC("sales@example.com") &&
		email.Subject == "Order #42 has shipped" &&
		strings.Contains(email.HTML, "Track your order")
})
```

<!-- For a queued email, the match function of `AssertQueued` receives a `mail.QueuedEmail`, which also holds the `Connection`, `Queue`, and `Delay` the email was queued with. An empty `Connection` or `Queue` means the default: -->
キューに登録したメールの場合、`AssertQueued`の照合関数は`mail.QueuedEmail`を受け取ります。これにはメールをキューに入れた際の`Connection`、`Queue`、`Delay`も含まれます。`Connection`または`Queue`が空なら既定値を表します。

```go
emails.AssertQueued(func(m mails.OrderShipped, email mail.QueuedEmail) bool {
	return email.Connection == "redis" && email.Queue == "mail" && email.Delay == 10*time.Minute
})
```

<!-- To test a mailable on its own without going through a route, render it with `mail.Render` and inspect the returned email: -->
ルートを経由せずメーラブル単体をテストするには、`mail.Render`でレンダリングして返されたメールを調べます。

```go
email, err := mail.Render(client.Context(), mails.OrderShipped{Order: order})
if err != nil {
	t.Fatal(err)
}

if !strings.Contains(email.Text, "We've packed up order #42") {
	t.Errorf("text body = %q", email.Text)
}
```
