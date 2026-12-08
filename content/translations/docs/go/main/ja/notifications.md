<!-- # Notifications -->
# Notifications

<!--
- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
    - [Choosing channels for each notifiable](#choosing-channels)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [Sending after the commit](#sending-after-the-commit)
    - [Sending in the background](#sending-in-the-background)
    - [On-demand notifications](#on-demand-notifications)
- [Channels of your own](#channels-of-your-own)
    - [Writing a channel](#writing-a-channel)
    - [Sending through your channel](#sending-through-your-channel)
    - [Channels in packages](#channels-in-packages)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
    - [Choosing channels for each notifiable](#choosing-channels)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [Sending after the commit](#sending-after-the-commit)
    - [Sending in the background](#sending-in-the-background)
    - [On-demand notifications](#on-demand-notifications)
- [Channels of your own](#channels-of-your-own)
    - [Writing a channel](#writing-a-channel)
    - [Sending through your channel](#sending-through-your-channel)
    - [Channels in packages](#channels-in-packages)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your application often needs to tell users that something happened. When a customer pays an invoice, you might email them, send them a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds one message for each channel. Laravel then delivers each message to every user or team you name. -->
アプリケーションでは、何かが起きたことをユーザーに知らせる必要がよくあります。顧客が請求書の支払いを済ませたときに、メールやテキストメッセージを送信し、その顧客のチームの Slack チャンネルに支払いについて投稿することもあるでしょう。通知では、そのイベントを一度記述し、チャンネルごとに1つのメッセージを作成します。その後、Laravel が指定されたすべてのユーザーやチームに各メッセージを配信します。

<!-- Laravel sends notifications by email, [text message](#sms-messages), and [Slack](#slack-messages), and through [channels you write](#channels-of-your-own) or that packages add, such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md). Both channels use the configuration and queues that those guides describe, so set up each channel you plan to use first. Laravel has no database or broadcast channel, so it doesn't keep notifications for your users to read later. -->
Laravel は、メール、[text message](#sms-messages)、[Slack](#slack-messages)に加え、[channels you write](#channels-of-your-own)や Discord などのパッケージによって追加されるチャンネルを通じて通知を送信します。メールには[mail](mail.md)を、テキストメッセージには[SMS](sms.md)を使用します。どちらのチャンネルも、それぞれのガイドで説明されている設定とキューを使用するため、使用する予定の各チャンネルを先に設定してください。Laravel にはデータベースチャンネルやブロードキャストチャンネルがないため、ユーザーが後で読めるように通知を保存することはありません。

<!-- Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly. -->
通知は短く、情報を伝える内容にしてください。注文の領収書など、独自のレイアウトと添付ファイルを持つメールを1通送信するには、[mailable](mail.md)を直接送信してください。

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a type that holds the data its messages need. Its `Messages` method builds the messages that one notifiable receives. You may keep your notifications in a package such as `app/notifications`, one file for each. -->
通知は、メッセージに必要なデータを保持する型です。その`Messages`メソッドは、1つの通知対象が受け取るメッセージを作成します。通知は、`app/notifications`などのパッケージ内に、それぞれ1つのファイルとして配置できます。

<!-- For example, suppose your application has an `Invoice` [model](models.md). This notification tells a user that their invoice is paid: -->
たとえば、アプリケーションに`Invoice` [model](models.md)があるとします。この通知は、請求書の支払いが済んだことをユーザーに知らせます。

```go
// notifications/invoice_paid.go
package notifications

import (
	"fmt"

	"github.com/laravel/go-framework/mail"
	"github.com/laravel/go-framework/notification"

	"app/models"
)

type InvoicePaid struct {
	Invoice models.Invoice
}

func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mail.Message{
			Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID),
			Text:    fmt.Sprintf("Hi %s, thanks for paying invoice #%d.", user.Name, n.Invoice.ID),
		},
	}, nil
}
```

<!-- The method's argument is the notifiable that receives the messages, here a `*models.User`. Its type decides who the notification can go to. To tell teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-messages) does. -->
メソッドの引数は、メッセージを受け取る通知対象であり、ここでは`*models.User`です。その型によって、通知の送信先にできる対象が決まります。チームにも知らせるには、[Slack example](#slack-messages)と同様に、`Messages`メソッドが`*models.Team`を受け取る2つ目の通知型を作成してください。

<!-- Laravel calls `Messages` once for each notifiable, before it sends anything. The method receives no `ctx`, so it can't query the database. Load what the messages need before you send the notification. An error that `Messages` returns stops the send before any message goes out. -->
Laravel は、何かを送信する前に、通知対象ごとに`Messages`を1回呼び出します。このメソッドは`ctx`を受け取らないため、データベースにクエリを実行できません。通知を送信する前に、メッセージに必要なものを読み込んでください。`Messages`がエラーを返すと、どのメッセージも送信される前に送信処理が停止します。

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `Mail` holds the email that one notifiable receives. It may be a `mail.Message` or any [mailable](mail.md#writing-mailables) of your own. Laravel addresses the email to the notifiable's [mail address](#notifiables), so the message doesn't name a recipient. -->
`Mail` は、1 つの通知対象が受け取るメールを保持します。`mail.Message` または独自の [mailable](mail.md#writing-mailables) を指定できます。Laravel は通知対象の [mail address](#notifiables) 宛てにメールを送信するため、メッセージには受信者を指定しません。

<!-- A `mail.Message` with a subject and text is enough for a short notice. For an email with a view, such as one that uses Laravel's mail layout and a button, write a mailable: -->
短い通知には、件名と本文を持つ `mail.Message` で十分です。Laravel のメールレイアウトとボタンを使用するメールなど、ビューを持つメールには、mailable を作成します。

```go
// mails/invoice_paid.go
package mails

import (
	"fmt"

	"github.com/laravel/go-framework/mail"
)

type InvoicePaidEmail struct {
	Name      string
	InvoiceID int64
}

func (m InvoicePaidEmail) Build() mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d is paid", m.InvoiceID),
		View:    "mails.invoice-paid",
		Data:    m,
	}
}
```

<!-- `mails.invoice-paid` is the view `resources/views/mails/invoice-paid.html`, which reads the mailable's fields, as in `{{.Name}}`. The notification then returns the mailable as its `Mail`: -->
`mails.invoice-paid` はビュー `resources/views/mails/invoice-paid.html` であり、`{{.Name}}` のように mailable のフィールドを読み取ります。通知は、この mailable を自身の `Mail` として返します。

```go
return notification.Messages{
	Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
}, nil
```

<!-- To learn more about views, subjects, and attachments, check out the [mail guide](mail.md#mail-views). -->
ビュー、件名、添付ファイルについて詳しくは、[mail guide](mail.md#mail-views) を参照してください。

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- To text a notifiable too, add an `sms.Text` to the notification's `Channels`. Laravel sends the text through the default [SMS sender](sms.md#configuration), to the number that the notifiable's `SMSNumber` method returns: -->
通知対象に SMS も送信するには、通知の `Channels` に `sms.Text` を追加します。Laravel は、デフォルトの [SMS sender](sms.md#configuration) を通じて、通知対象の `SMSNumber` メソッドが返す番号に SMS を送信します。

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

<!-- For example, suppose your users table has a `phone` column, which holds a number in [E.164 form](sms.md#phone-numbers) or is empty. The `User` model returns the number from `SMSNumber`: -->
たとえば、ユーザーテーブルに `phone` カラムがあり、[E.164 form](sms.md#phone-numbers) 形式の番号を保持するか、空になっているとします。`User` モデルは `SMSNumber` からその番号を返します。

```go
// models/user.go
func (u User) SMSNumber() string {
	return u.Phone
}
```

<!-- A notifiable whose `SMSNumber` returns an empty string doesn't receive the text, so a user who signed up without a phone number still gets the email. A text with an empty `Body` fails the send before anything goes out. -->
`SMSNumber` が空文字列を返す通知対象は SMS を受信しないため、電話番号なしで登録したユーザーにもメールは届きます。`Body` が空の SMS は、何かが送信される前に送信処理が失敗します。

<!-- The text comes from your `SMS_FROM` number unless you set the text's `From`. To send through a [sender of your own](sms.md#adding-senders), such as an `alerts` sender that you keep for on-call pages, set the text's `Sender`: -->
SMS の `From` を設定しない限り、SMS は `SMS_FROM` の番号から送信されます。オンコールの呼び出し用に用意した `alerts` センダーなど、[sender of your own](sms.md#adding-senders) を通じて送信するには、SMS の `Sender` を設定します。

```go
Channels: []any{sms.Text{Body: body, Sender: "alerts"}},
```

<a name="slack-messages"></a>
<!-- ### Slack messages -->
### Slack messages

<!-- To post to Slack, add a `slack.Message` to the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so they often live in a notification whose `Messages` method takes a team. For example, suppose your application has a `Team` model: -->
Slackに投稿するには、通知の`Channels`に`slack.Message`を追加します。Slackメッセージは通常、個々のユーザーではなくチームのチャンネルに送信されるため、`Messages`メソッドがチームを受け取る通知で定義されることがよくあります。たとえば、アプリケーションに`Team`モデルがあるとします。

```go
type TeamInvoicePaid struct {
	Invoice models.Invoice
}

func (n TeamInvoicePaid) Messages(team *models.Team) (notification.Messages, error) {
	return notification.Messages{
		Channels: []any{slack.Message{Text: slack.Markdownf("Invoice #%d was paid", n.Invoice.ID)}},
	}, nil
}
```

<!-- Laravel posts the message to the route that the team's `SlackRoute` method returns, such as the team's channel. To learn how to set up a Slack app, give teams a route, lay out messages with Block Kit blocks, and escape text that your users wrote, check out the [Slack guide](slack.md). -->
Laravelは、チームの`SlackRoute`メソッドが返す送信先（チームのチャンネルなど）にメッセージを投稿します。Slackアプリの設定、チームへの送信先の指定、Block Kitブロックを使ったメッセージのレイアウト、ユーザーが書いたテキストのエスケープについては、[Slack guide](slack.md)を参照してください。

<a name="choosing-channels"></a>
<!-- ### Choosing channels for each notifiable -->
### Choosing channels for each notifiable

<!-- A notifiable receives a message on each channel that `Messages` fills in for it. Some users would rather not get a text message for every invoice. To let them choose, leave the text out for those users. For example, suppose your users table has an `sms_alerts` column that users set on their settings page: -->
通知対象は、`Messages`がその対象向けに設定した各チャンネルでメッセージを受信します。請求書ごとにテキストメッセージを受け取りたくないユーザーもいます。ユーザーが選択できるようにするには、そのようなユーザー向けのテキストメッセージを省略します。たとえば、usersテーブルに、ユーザーが設定ページで設定する`sms_alerts`カラムがあるとします。

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	messages := notification.Messages{
		Mail: mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
	}
	if user.SMSAlerts && n.Invoice.Total >= 10_000 {
		text := sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}
		messages.Channels = append(messages.Channels, text)
	}

	return messages, nil
}
```

<!-- In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more. -->
この例では、すべてのユーザーがメールを受信します。テキストメッセージを受信するのはテキスト通知を有効にしたユーザーだけで、請求額が$100以上の場合に限られます。

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. To receive email, a notifiable has the same `MailAddress` method that [mail recipients](mail.md#recipients) have. New applications give the `User` model this method in `models/user.go`, so users receive notification email with no more code: -->
通知対象とは、`*models.User`や`*models.Team`など、通知を受信する型です。メールを受信するために、通知対象は[mail recipients](mail.md#recipients)と同じ`MailAddress`メソッドを持ちます。新しいアプリケーションでは、`models/user.go`内の`User`モデルにこのメソッドが用意されているため、コードを追加せずにユーザーが通知メールを受信できます。

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}
```

<!-- Give any other notifiable a `MailAddress` method of its own, such as a team that receives its invoices at a billing address. When `MailAddress` returns the zero `mail.Address`, the send skips email for that notifiable. -->
請求先アドレスで請求書を受け取るチームなど、ほかの通知対象にも独自の`MailAddress`メソッドを定義してください。`MailAddress`が`mail.Address`のゼロ値を返す場合、その通知対象へのメール送信はスキップされます。

<!-- Other channels ask for other methods. A notifiable receives [text messages](#sms-messages) at the number its `SMSNumber` method returns, and [Slack messages](#slack-messages) at the route its `SlackRoute` method returns. A [channel of your own](#channels-of-your-own) also names a method that its notifiables implement. If a notifiable lacks the method for a message that its notification builds, such as `MailAddress` for an email, `Send` panics and names the method to add. -->
ほかのチャンネルでは、別のメソッドが必要です。通知対象は、`SMSNumber`メソッドが返す番号で[text messages](#sms-messages)を受信し、`SlackRoute`メソッドが返す送信先で[Slack messages](#slack-messages)を受信します。[channel of your own](#channels-of-your-own)も、通知対象が実装するメソッドを指定します。通知が構築するメッセージに必要なメソッド（メールの場合は`MailAddress`など）が通知対象にない場合、`Send`はパニックを起こし、追加すべきメソッド名を示します。

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, pass the request, the notification, and its notifiables to `notification.Send`. For example, this handler charges an invoice and tells the customer: -->
通知を送信するには、リクエスト、通知、その通知対象を`notification.Send`に渡します。たとえば、次のハンドラーは請求書の代金を決済し、顧客に知らせます。

```go
// handlers/invoices/pay.go
package invoices

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/notification"
	"github.com/laravel/go-framework/web"

	"app/models"
	"app/notifications"
)

func Pay(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, invoice.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Charge the invoice...

	if err := notification.Send(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/invoices")
}
```

<!-- `Send` takes any number of notifiables, so to tell a list of users, spread the slice, as in `notification.Send(r, n, users...)`. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. -->
`Send` は任意の数の通知対象を受け取るため、ユーザーのリストに通知するには、`notification.Send(r, n, users...)` のようにスライスを展開します。[command](console.md)、ジョブ、リスナーでは、`r` の代わりに受け取った `ctx` を渡します。

<!-- `Send` builds every message for every notifiable before it sends any, so a template error sends nothing. Then `Send` waits for each provider to accept each message. If a provider fails, `Send` returns the provider's error, and the messages that went out before the failure stay sent. Most handlers should [queue](#queueing-notifications) notifications instead, so the response doesn't wait on the providers. -->
`Send` は、送信を開始する前にすべての通知対象のすべてのメッセージを構築するため、テンプレートエラーが発生すると何も送信されません。その後、`Send` は各プロバイダーが各メッセージを受け付けるまで待機します。プロバイダーで障害が発生すると、`Send` はそのプロバイダーのエラーを返します。障害が発生する前に送信されたメッセージは、送信済みのままです。ほとんどのハンドラーでは、レスポンスがプロバイダーを待たずに済むよう、代わりに通知を [queue](#queueing-notifications) するべきです。

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- To answer the visitor first and let a [queue worker](queues.md#running-the-worker) deliver the notification, call `notification.Queue` in place of `notification.Send`: -->
訪問者に先に応答し、[queue worker](queues.md#running-the-worker) に通知を配信させるには、`notification.Send` の代わりに `notification.Queue` を呼び出します。

```go
if err := notification.Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
	return web.Fail(err)
}
```

<!-- `Queue` builds and renders every message right away, as `Send` does, so a template error queues nothing. Then `Queue` queues one job for each notifiable and channel, and the worker delivers each message on its own. If Discord is down, the email still goes out, and only the Discord message retries. Each job tries three times, ten seconds and then a minute apart. -->
`Queue` は `Send` と同様に、すべてのメッセージを即座に構築してレンダリングするため、テンプレートエラーが発生すると何もキューに登録されません。その後、`Queue` は通知対象とチャネルの組み合わせごとに1つのジョブをキューに登録し、ワーカーが各メッセージを個別に配信します。Discord がダウンしていてもメールは送信され、Discord のメッセージだけが再試行されます。各ジョブは、最初は10秒、次は1分の間隔を空けて、計3回試行します。

<!-- A notification's email goes to the connection and queue that `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE` name, as [queued mail](mail.md#queueing-mail) does. Its text message goes to the ones that `SMS_QUEUE_CONNECTION` and `SMS_QUEUE` name. A message on Slack or a [channel of your own](#channels-of-your-own) goes to the queue's default connection and queue, unless the channel [names its own](#queueing-your-channels-messages). -->
通知のメールは、[queued mail](mail.md#queueing-mail) と同様に、`MAIL_QUEUE_CONNECTION` と `MAIL_QUEUE` が指定する接続とキューに送られます。テキストメッセージは、`SMS_QUEUE_CONNECTION` と `SMS_QUEUE` が指定する接続とキューに送られます。Slack または [channel of your own](#channels-of-your-own) のメッセージは、チャネルが [names its own](#queueing-your-channels-messages) 場合を除き、キューのデフォルトの接続とキューに送られます。

<!-- To send every message of one notification somewhere else, start with `notification.OnConnection`, `notification.OnQueue`, or `notification.Delay`, and chain the others before `Queue`. For example, this notification goes to the `notifications` queue and waits five minutes: -->
1つの通知のすべてのメッセージを別の場所に送るには、`notification.OnConnection`、`notification.OnQueue`、または `notification.Delay` から始め、`Queue` の前にほかのメソッドをチェーンします。たとえば、次の通知は `notifications` キューに送られ、5分間待機します。

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

<a name="sending-after-the-commit"></a>
<!-- ### Sending after the commit -->
### Sending after the commit

<!-- When you mark the invoice paid inside a [transaction](database.md#transactions), the email shouldn't go out until the transaction commits. Otherwise a rollback leaves the customer with an email about a payment that didn't happen. `notification.Queue` already waits when you pass it the transaction's `ctx`. Its jobs join the queue when the transaction commits, and a rollback drops them. `Send` doesn't wait, so call it from `db.AfterCommit`, which runs the function after the commit and skips it on a rollback: -->
[transaction](database.md#transactions) 内で請求書を支払い済みにする場合、トランザクションがコミットされるまでメールを送信するべきではありません。そうしないと、ロールバックされた場合に、実際には行われなかった支払いについてのメールが顧客に届いてしまいます。`notification.Queue` は、トランザクションの `ctx` を渡すと、それだけで待機します。そのジョブはトランザクションのコミット時にキューに登録され、ロールバック時には破棄されます。`Send` は待機しないため、コミット後に関数を実行し、ロールバック時には実行をスキップする `db.AfterCommit` から呼び出してください。

```go
err = db.Transaction(r, func(ctx context.Context) error {
	_, err := db.Table("invoices").Where("id", "=", invoice.ID).Update(ctx, db.Values{"paid": true})
	if err != nil {
		return err
	}

	return db.AfterCommit(ctx, func(ctx context.Context) error {
		return notification.Send(ctx, notifications.InvoicePaid{Invoice: invoice}, &customer)
	})
})
```

<!-- If the send fails, the invoice stays paid. `Transaction` [reports](errors.md#reporting-and-carrying-on) the error to your report hook and returns `nil`. -->
送信に失敗しても、請求書は支払い済みのままです。`Transaction` はレポートフックにエラーを [reports](errors.md#reporting-and-carrying-on) し、`nil` を返します。

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If your application doesn't run a queue worker, you may still answer the visitor first and send the notification as [background work](context.md#background-work): -->
アプリケーションでキューワーカーを実行していなくても、先に訪問者に応答し、[background work](context.md#background-work)として通知を送信できます:

```go
r.Background(func(ctx context.Context) error {
	return notification.Send(ctx, notifications.InvoicePaid{Invoice: invoice}, &customer)
})
```

<!-- Laravel reports a failed send. However, Laravel doesn't retry a notification sent in the background, and a crash loses it. A [queued notification](#queueing-notifications) has neither problem. -->
Laravel は送信の失敗を報告します。ただし、バックグラウンドで送信した通知を再試行せず、クラッシュすると通知は失われます。[queued notification](#queueing-notifications)には、どちらの問題もありません。

<a name="on-demand-notifications"></a>
<!-- ### On-demand notifications -->
### On-demand notifications

<!-- Sometimes a notification goes to someone who isn't one of your models, such as your operations mailbox. `notification.Routes` is a notifiable that names an address for each channel. For example, a [command](console.md) that imports data could tell operations when the import finishes: -->
運用チームのメールボックスなど、モデルではない相手に通知を送る場合もあります。`notification.Routes`は、チャネルごとにアドレスを指定する通知先です。たとえば、データをインポートする[command](console.md)は、インポートが完了したときに運用チームに知らせることができます:

```go
ops := notification.Routes{"mail": mail.Address{Name: "Operations", Email: "ops@example.com"}}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

<!-- A notification that you send on demand takes `notification.Routes` as its `Messages` argument: -->
オンデマンドで送信する通知は、`Messages`引数として`notification.Routes`を受け取ります:

```go
type ImportFinished struct {
	Rows int
}

func (n ImportFinished) Messages(ops notification.Routes) (notification.Messages, error) {
	return notification.Messages{
		Mail: mail.Message{Subject: fmt.Sprintf("Imported %d rows", n.Rows)},
	}, nil
}
```

<!-- Each key in the routes is a channel's name, and its value has the channel's route type. Use a `mail.Address` for `"mail"`, a phone number for `"sms"`, and a `slack.Route` for `"slack"`: -->
ルートの各キーはチャネル名であり、その値はチャネルのルート型です。`"mail"`には`mail.Address`を、`"sms"`には電話番号を、`"slack"`には`slack.Route`を使用します:

```go
notification.Routes{
	"mail":  mail.Address{Email: "ops@example.com"},
	"sms":   "+15555550123",
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}
```

<!-- Laravel skips each channel that the routes don't name. -->
Laravel は、ルートで指定されていない各チャネルをスキップします。

<a name="channels-of-your-own"></a>
<!-- ## Channels of your own -->
## Channels of your own

<!-- Your users may want notifications where Laravel has no channel, such as Discord. You may write that channel once, and your notifications then build its messages next to their email. -->
ユーザーは、Discord など、Laravel にチャネルが用意されていない場所で通知を受け取りたい場合があります。そのチャネルを一度作成すれば、通知でメールとともにそのチャネルのメッセージも組み立てられます。

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route. `notification.NewChannel` builds a channel from these three parts. For example, this channel posts messages to a Discord webhook with Laravel's [HTTP client](http-client.md): -->
チャネルには、名前、通知先がルートを提供するために実装するメソッド、1 つのルートに 1 件のメッセージを送信する関数があります。`notification.NewChannel`は、この 3 つの要素からチャネルを構築します。たとえば、このチャネルは Laravel の[HTTP client](http-client.md)を使用して Discord の Webhook にメッセージを投稿します:

```go
// notifications/discord/discord.go
package discord

import (
	"context"
	"errors"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/notification"
)

// Notifiable receives Discord notifications at a webhook URL.
type Notifiable interface {
	DiscordWebhookURL() string
}

type Message struct {
	Content string `json:"content"`
}

func (m Message) Validate() error {
	if len([]rune(m.Content)) > 2000 {
		return errors.New("a Discord message holds at most 2,000 characters")
	}

	return nil
}

var Channel = notification.NewChannel("discord", Notifiable.DiscordWebhookURL, send)

func send(ctx context.Context, webhookURL string, message Message) error {
	_, err := httpclient.JSON(message).EnsureSuccessful().Post(ctx, webhookURL)

	return err
}
```

<!-- The send function's argument types are the channel's route and message types. A notifiable whose method returns the zero route, such as an empty URL, doesn't receive the channel. -->
送信関数の引数の型は、チャネルのルートとメッセージの型です。メソッドが空のURLなどのゼロ値のルートを返す通知対象は、そのチャネルでの通知を受け取りません。

<!-- When the message type has a `Validate() error` method, as `Message` does, Laravel validates each message as the notification builds it. A message that the provider would refuse then fails in the code that sends it, and in your tests, before anything goes out. Use `Validate` for limits that the provider documents, such as Discord's 2,000 characters. -->
`Message`のように、メッセージ型に`Validate() error`メソッドがある場合、Laravelは通知が各メッセージを構築する際に検証します。これにより、プロバイダーが拒否するようなメッセージは、何かが送信される前に、送信コード内およびテストで失敗します。Discordの2,000文字など、プロバイダーが文書化している制限には`Validate`を使用してください。

<!-- A [queued notification](#queueing-notifications) stores each route and message as JSON until a worker sends it, so both types must encode to JSON and decode back, as a string and a struct with `json` tags do. When the send function fails, the job tries again, unless the error has a `Permanent() bool` method that returns true, such as for a webhook that no longer exists. -->
[queued notification](#queueing-notifications)は、ワーカーが送信するまで各ルートとメッセージをJSONとして保存するため、両方の型は、文字列や`json`タグ付きの構造体と同様に、JSONにエンコードし、元にデコードできる必要があります。送信関数が失敗すると、ジョブは再試行します。ただし、存在しなくなったWebhookの場合など、エラーにtrueを返す`Permanent() bool`メソッドがある場合は再試行しません。

<!-- List the channel in your application's options, in `bootstrap/app.go`: -->
`bootstrap/app.go`内のアプリケーションのオプションにチャネルを追加してください。

```go
NotificationChannels: []notification.Channel{discord.Channel},
```

<a name="queueing-your-channels-messages"></a>
<!-- You may send the channel's [queued messages](#queueing-notifications) through a queue of their own, such as one that a separate worker serves. Name the queue with the channel's `OnQueue` method, and the connection with `OnConnection`. A notification that names a queue with `notification.OnQueue` still sends its messages to that queue: -->
チャネルの[queued messages](#queueing-notifications)は、別のワーカーが処理するキューなど、専用のキューを通じて送信できます。チャネルの`OnQueue`メソッドでキュー名を、`OnConnection`で接続名を指定してください。`notification.OnQueue`でキュー名を指定した通知は、引き続きそのキューにメッセージを送信します。

```go
NotificationChannels: []notification.Channel{discord.Channel.OnQueue("discord")},
```

<a name="sending-through-your-channel"></a>
<!-- ### Sending through your channel -->
### Sending through your channel

<!-- A notification sends through your channel by adding the channel's message to `Channels`. Laravel finds the channel by the message's type: -->
通知は、チャネルのメッセージを`Channels`に追加することで、そのチャネルを通じて送信します。Laravelはメッセージの型からチャネルを見つけます。

```go
func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Invoice #%d is paid", n.Invoice.ID)},
		Channels: []any{discord.Message{Content: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}},
	}, nil
}
```

<!-- The notifiable implements the channel's `Notifiable` interface. For example, suppose your users table has a nullable `discord_webhook_url` column: -->
通知対象は、チャネルの`Notifiable`インターフェースを実装します。たとえば、usersテーブルにNULLを許容する`discord_webhook_url`カラムがあるとします。

```go
// models/user.go
func (u User) DiscordWebhookURL() string {
	if u.DiscordWebhook == nil {
		return ""
	}

	return *u.DiscordWebhook
}
```

<a name="channels-in-packages"></a>
<!-- ### Channels in packages -->
### Channels in packages

<!-- A [package](packages.md) adds its channels in its `Register` method, and every application that installs the package may then send through them: -->
[package](packages.md)は、その`Register`メソッドでチャネルを追加します。すると、そのパッケージをインストールしたすべてのアプリケーションが、それらのチャネルを通じて送信できるようになります。

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(discord.Channel)

	return nil
}
```

<!-- The application fails to start when two channels share a name or a message type. -->
2つのチャネルが同じ名前またはメッセージ型を共有している場合、アプリケーションは起動に失敗します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application: -->
ほとんどのテストでは、プロバイダーが通知を配信したことではなく、コードが通知を送信したことを確認すべきです。`notificationtest.Fake`は通知を送信せずに記録します。クライアントを作成し、それを`notificationtest.New`に渡すと、クライアントのアプリケーションにフェイクが組み込まれます。

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/notificationtest"

	"app/models"
	"app/notifications"
	"app/tests"
)

func TestPayingAnInvoiceNotifiesTheCustomer(t *testing.T) {
	client := tests.New(t)
	sent := notificationtest.New(client)
	customer := &models.User{Name: "Taylor", Email: "taylor@laravel.com"}

	// Create the customer and their invoice...

	client.Post("/invoices/1/pay", nil).AssertRedirect("/invoices")

	sent.AssertSentTo[notifications.InvoicePaid](customer)
	sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
		return paid.Mail.Subject == "Invoice #1 is paid"
	})
}
```

<!-- The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test. The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. -->
フェイクも実際の送信と同様に各メッセージを構築、レンダリング、検証するため、テンプレートエラーや長すぎるDiscordメッセージがあるとテストは失敗します。フェイクはアドレスとルートによって通知対象を区別するため、テスト内の`customer`はハンドラーが読み込んだユーザーと一致します。

<!-- The fake records one `notificationtest.Sent` for each notifiable. Its `Notification` field is the notification, and its `Mail` field is the rendered email, or `nil` when the notifiable received no email. The email's `Mailable` field holds the mailable that built it, so you may check its fields, as in `paid.Mail.Mailable.(mails.InvoicePaidEmail)`. For any other channel, `notificationtest.Message` returns the message the notifiable received, and `false` when it received none. For example, this assertion checks the text message from the [SMS example](#sms-messages): -->
フェイクは通知対象ごとに1つの`notificationtest.Sent`を記録します。その`Notification`フィールドは通知で、`Mail`フィールドはレンダリングされたメールです。通知対象がメールを受信しなかった場合は`nil`になります。メールの`Mailable`フィールドには、そのメールを構築したmailableが格納されているため、`paid.Mail.Mailable.(mails.InvoicePaidEmail)`のようにそのフィールドを確認できます。他のチャネルでは、`notificationtest.Message`は通知対象が受信したメッセージを返し、何も受信しなかった場合は`false`を返します。たとえば、次のアサーションは[SMS example](#sms-messages)からのテキストメッセージを確認します。

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := notificationtest.Message[sms.Text](paid)

	return ok && text.Body == "Invoice #1 is paid."
})
```

<!-- The fake has these assertions: -->
フェイクには次のアサーションが用意されています。

<!--
| Method | Checks |
| --- | --- |
| `AssertSent[T]()` | A notification of type `T` was sent at least once |
| `AssertSentTo[T](notifiable)` | A notification of type `T` was sent to this notifiable |
| `AssertSentToWhere(notifiable, match)` | A notification sent to this notifiable matches `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent to this notifiable |
| `AssertSentWhere(match)` | A notification, for one notifiable, matches `match` |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent |
| `AssertNothingSent()` | No notification was sent |
-->
| メソッド | 検証内容 |
| --- | --- |
| `AssertSent[T]()` | 型 `T` の通知が少なくとも1回送信された |
| `AssertSentTo[T](notifiable)` | 型 `T` の通知がこの通知対象に送信された |
| `AssertSentToWhere(notifiable, match)` | この通知対象に送信された通知が `match` に一致する |
| `AssertNotSentTo[T](notifiable)` | 型 `T` の通知がこの通知対象に送信されていないこと |
| `AssertSentWhere(match)` | 1つの通知対象への通知が `match` に一致する |
| `AssertSentTimes[T](count)` | 型 `T` の通知が、ちょうど `count` 件の通知対象に届いたこと |
| `AssertNotSent[T]()` | 型 `T` の通知が送信されていないこと |
| `AssertNothingSent()` | 通知が送信されていないこと |

<!-- The fake's `Sent[T]()` returns each recorded notification of type `T`, in order, for checks of your own. A failing assertion lists every notification the fake recorded. -->
フェイクの `Sent[T]()` は、独自の検証を行えるよう、記録された型 `T` の各通知を順番に返します。アサーションが失敗すると、フェイクが記録したすべての通知が一覧表示されます。

<!-- The fake records a [queued notification](#queueing-notifications) in place of queueing it, so the test needs no worker. A notification queued inside a transaction is recorded at the commit, and a rollback drops it, as the queue would. The assertions cover queued notifications too, and the `Queued` field tells the two apart: -->
フェイクは [queued notification](#queueing-notifications) をキューに入れる代わりに記録するため、テストにワーカーは必要ありません。トランザクション内でキューに入れられた通知は、実際のキューと同様に、コミット時に記録され、ロールバック時には破棄されます。アサーションはキューに入れられた通知も対象とし、`Queued` フィールドで両者を区別できます。

```go
sent.AssertSentToWhere(customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	return paid.Queued
})
```
