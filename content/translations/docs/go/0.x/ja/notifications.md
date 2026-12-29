<!-- # Notifications -->
# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
    - [On-demand notifications](#on-demand-notifications)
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
<!-- ## Introduction -->
## Introduction

<!-- When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify. -->
顧客が請求書の支払いを済ませたら、メールやテキストメッセージを送信し、その顧客のチームの Slack チャンネルに支払いについて投稿することがあります。通知はそのイベントを一度記述し、各チャネル向けのメッセージを構築します。Laravel はそれらのメッセージを、指定したすべてのユーザーやチームに配信します。

<!-- Laravel delivers notifications over [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications), and [package channels](#package-channels) like Discord. The first half of this guide covers what every notification has in common. The sections after it cover each channel's setup and messages, so you may read only the ones you use. -->
Laravelは、[email](#mail-notifications)、[SMS](#sms-notifications)、[Slack](#slack-notifications)、Discordなどの[package channels](#package-channels)を通じて通知を配信します。このガイドの前半では、すべての通知に共通する内容を説明します。その後のセクションでは各チャネルの設定とメッセージを説明しているので、使用するチャネルのセクションだけを読むことができます。

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (like an order receipt), send a [mailable](mail.md) directly. -->
通知は短く、情報を伝える内容にしてください。独自のレイアウトと添付ファイルを持つメール（注文の領収書など）を1通送信するには、[mailable](mail.md) を直接送信してください。

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a type that holds the data its messages need. Its `Messages` method returns a `notification.Messages`, which holds the email in its `Mail` field and the messages for every other channel (a text message, for example) in its `Channels` field. You may keep your notifications in a package like `app/notifications`, one file for each. -->
通知は、メッセージに必要なデータを保持する型です。その `Messages` メソッドは `notification.Messages` を返します。これは、`Mail` フィールドにメールを、`Channels` フィールドにその他すべてのチャネル向けのメッセージ（テキストメッセージなど）を保持します。通知は、`app/notifications` のようなパッケージに、通知ごとに1つのファイルとして配置できます。

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid: -->
たとえば、アプリケーションに`Invoice` [model](models.md)と`InvoicePaidEmail` [mailable](#mail-notifications)があるとします。この通知は、請求書が支払われたときにユーザーに知らせます。

```go
// notifications/invoice_paid.go
package notifications

import (
	"context"
	"fmt"

	"go.laravel.com/notification"
	"go.laravel.com/sms"

	"app/mails"
	"app/models"
)

type InvoicePaid struct {
	Invoice models.Invoice
}

func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
		Channels: []any{
			sms.Text{Body: fmt.Sprintf("Invoice #%d is paid. Thanks!", n.Invoice.ID)},
		},
	}, nil
}
```

<!-- The method's second argument is the notifiable that receives the messages, here a `*models.User`, and its type decides who the notification can go to. To send the same news to teams too, write a second notification type whose `Messages` method takes a `*models.Team`, as the [Slack example](#slack-notifications) does. -->
メソッドの第2引数はメッセージを受け取る通知先で、ここでは`*models.User`です。その型によって、通知を送信できる相手が決まります。同じ内容をチームにも送信するには、[Slack example](#slack-notifications)のように、`Messages`メソッドが`*models.Team`を受け取る2つ目の通知型を作成します。

<!-- Laravel calls `Messages` once for each notifiable, in the handler or job that sends the notification, before it sends anything. Use its `ctx` to build URLs or read your configuration. Load the models you need before you send the notification, and give the notification a field for each one, because a query in `Messages` runs again for every notifiable. If `Messages` returns an error, the send stops before any message goes out. -->
Laravel は、通知を送信するハンドラまたはジョブ内で、何かを送信する前に、通知対象ごとに `Messages` を1回呼び出します。その `ctx` を使用して URL を生成したり、設定を読み取ったりできます。`Messages` 内のクエリは通知対象ごとに再実行されるため、通知を送信する前に必要なモデルを読み込み、それぞれに対応するフィールドを通知に用意します。`Messages` がエラーを返した場合、メッセージが送信される前に送信処理が停止します。

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `*models.User` or `*models.Team`. For each channel it supports, a notifiable has a `MailAddress`, `SMSNumber`, or `SlackRoute` method that returns its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table also has a `phone` column, which is empty for users without a [phone number](#phone-numbers): -->
通知先は、`*models.User`や`*models.Team`のように通知を受け取る型です。通知先には、対応するチャネルごとに、メールアドレス、電話番号、または[Slack route](#routing-slack-notifications)を返す`MailAddress`、`SMSNumber`、または`SlackRoute`メソッドがあります。usersテーブルに`phone`カラムもあり、[phone number](#phone-numbers)を持たないユーザーでは空になっているとします。

```go
// models/user.go
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

func (u User) SMSNumber() string {
	return u.Phone
}
```

<!-- When one of these methods returns its zero value (like an empty phone number), the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email. -->
これらのメソッドのいずれかがゼロ値（空の電話番号など）を返すと、送信時には、その通知先のそのチャネルがエラーなしでスキップされます。電話番号を登録せずにサインアップしたユーザーにも、メールは届きます。

<!-- A notifiable needs a method for every channel its notifications build. If `User` had no `SMSNumber` method, sending `InvoicePaid`, which builds a text message, would panic and name the interface to implement, here `sms.Notifiable`. -->
通知先には、その通知がメッセージを構築するすべてのチャネルに対応するメソッドが必要です。`User` に `SMSNumber` メソッドがない場合、テキストメッセージを構築する `InvoicePaid` を送信するとパニックが発生し、実装すべきインターフェース（ここでは `sms.Notifiable`）の名前が示されます。

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, pass the request, the notification, and its notifiables to `notification.Queue` or `notification.Send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer: -->
通知を送るには、リクエスト、通知、通知対象を `notification.Queue` または `notification.Send` に渡してください。ほとんどのハンドラでは、HTTPレスポンスが外部プロバイダを待たないように通知を [queue](#queueing-notifications) に入れるべきです。このハンドラは請求書の支払いを処理し、顧客に通知します。

```go
// handlers/invoices/pay.go
package invoices

import (
	"go.laravel.com/model"
	"go.laravel.com/notification"
	"go.laravel.com/web"

	"app/models"
	"app/notifications"
)

func Pay(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r)
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, invoice.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Charge the invoice...

	if err := notification.Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Send` delivers the messages immediately and waits for each provider to accept them. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. Both functions take any number of notifiables, and when you have a slice of models from a query (like `[]models.Team`), pass it directly to `notification.QueueAll` or `notification.SendAll`: -->
`Send` はメッセージを即座に配信し、各プロバイダーが受け入れるまで待機します。[command](console.md)、ジョブ、リスナーは、受け取った `ctx` を `r` の代わりに渡します。どちらの関数も任意の数の通知対象を受け取ります。クエリから取得したモデルのスライス（`[]models.Team` など）がある場合は、`notification.QueueAll` または `notification.SendAll` に直接渡してください。

```go
err := notification.SendAll(ctx, notifications.WeeklySummary{Report: report}, teams)
```

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `Queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. You may delay the messages and choose the queue their jobs go to by starting with `notification.Delay`, `notification.OnQueue`, or `notification.OnConnection`, and chaining the others before `Queue`: -->
`Queue` は [queue worker](queues.md#running-the-worker) からメッセージを送信し、プロバイダで失敗するとメッセージごとに再試行します。そのため、通知をキューに入れる前にワーカーを起動してください。`notification.Delay`、`notification.OnQueue`、`notification.OnConnection` のいずれかで始め、`Queue` の前にほかのメソッドをチェーンすることで、メッセージを遅延させ、ジョブの送信先キューを選択できます。

```go
err := notification.OnQueue("notifications").
	Delay(5*time.Minute).
	Queue(r, notifications.InvoicePaid{Invoice: invoice}, &customer)
```

<!-- `Queue` builds and renders every message right away, so a template error queues nothing. Then it dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`Queue`はすべてのメッセージを直ちに構築してレンダリングするため、テンプレートエラーが発生した場合は何もキューに追加されません。その後、[queued mail](mail.md#queueing-mail)と同様に、通知先とチャネルの組み合わせごとに1つのジョブをディスパッチします。ユーザーが3人、チャネルが2つの場合は6つのジョブになり、テキストメッセージの送信に失敗した場合はそのテキストメッセージだけが再試行され、メールが再試行されることはありません。

<!-- Without `OnConnection` and `OnQueue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail). -->
`OnConnection`と`OnQueue`を指定しない場合、メールジョブは`MAIL_QUEUE_CONNECTION`と`MAIL_QUEUE`を使用し、テキストメッセージジョブは`SMS_QUEUE_CONNECTION`と`SMS_QUEUE`を使用します。Slackとパッケージのチャネルのジョブは、デフォルトの接続とキューを使用します。メールジョブは[`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail)にも従います。

<!-- If you queue a notification inside a [database transaction](database.md#transactions), passing the transaction's `ctx`, Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved. `Send` doesn't wait for the commit, so queue the notifications you send inside a transaction. -->
[database transaction](database.md#transactions) 内でトランザクションの `ctx` を渡して通知をキューに入れると、Laravelはコミットまでジョブのディスパッチを待ちます。ロールバック時にはキューに入れた通知を破棄するため、保存されなかった変更をユーザーに通知することはありません。`Send` はコミットを待たないため、トランザクション内で送る通知はキューに入れてください。

<a name="on-demand-notifications"></a>
<!-- ### On-demand notifications -->
### On-demand notifications

<!-- Sometimes you need to notify someone who isn't one of your models, such as your operations team's mailbox. `notification.Routes` is a notifiable that maps each channel's name to an address on that channel. For example, a [command](console.md) that imports data could tell operations when the import finishes: -->
運用チームのメールボックスなど、モデルではない相手に通知する必要がある場合もあります。`notification.Routes` は、各チャネル名をそのチャネル上の宛先に対応付ける通知対象です。たとえば、データをインポートする [command](console.md) から、完了時に運用チームへ通知できます。

```go
ops := notification.Routes{
	"mail":  mail.Addr("ops@example.com", "Operations"),
	"slack": slack.Route{Channel: "C0123ABCDEF"},
}

err := notification.Send(ctx, notifications.ImportFinished{Rows: count}, ops)
```

<!-- Use a `mail.Address` for `"mail"`, a phone number string for `"sms"`, and a `slack.Route` for `"slack"`. Laravel skips each channel that the routes don't name. A notification that you send on demand takes `notification.Routes` as its `Messages` argument: -->
`"mail"` には `mail.Address`、`"sms"` には電話番号の文字列、`"slack"` には `slack.Route` を使ってください。Laravelはルートに指定されていないチャネルをスキップします。オンデマンドで送る通知は、`Messages` の引数に `notification.Routes` を受け取ります。

```go
func (n ImportFinished) Messages(ctx context.Context, ops notification.Routes) (notification.Messages, error) {
	return notification.Messages{
		Mail:     mail.Message{Subject: fmt.Sprintf("Imported %d rows", n.Rows)},
		Channels: []any{slack.Message{Text: slack.Markdownf("Imported %d rows", n.Rows)}},
	}, nil
}
```

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, a notifiable receives a message on every channel that `Messages` fills in for it. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. Because `Messages` receives the notifiable, it can leave a channel's message out for that recipient. For example, suppose your users table has an `sms_alerts` column configured on a settings page: -->
通知対象はデフォルトで、`Messages` が設定したすべてのチャネルでメッセージを受け取ります。ただし、ユーザーごとに特定チャネルの受信を選択させたり、通知のデータに基づいてチャネルを決めたりしたい場合があります。`Messages` は通知対象を受け取るため、その対象向けのチャネルメッセージを省略できます。たとえば、usersテーブルに設定ページで変更する `sms_alerts` カラムがあるとします。

```go
func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	messages := notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
	}

	if user.SMSAlerts && n.Invoice.Total >= 10_000 {
		text := sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)}
		messages.Channels = append(messages.Channels, text)
	}

	return messages, nil
}
```

<!-- In this example, every user gets the email, and only users who turned on text alerts get a text, and only for invoices of $100 or more. -->
この例では全ユーザーがメールを受け取ります。SMSを受け取るのはテキストアラートを有効にしたユーザーだけで、請求額が100ドル以上の場合に限られます。

<a name="mail-notifications"></a>
<!-- ## Mail notifications -->
## Mail notifications

<!-- Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `Mail` field of `notification.Messages` holds the email that one notifiable receives. It may be a [mailable](mail.md#writing-mailables) of your own or a `mail.Message`, which is a mailable too. `InvoicePaidEmail` is a mailable that renders `resources/views/mails/invoice-paid.html` with its `Name` and `InvoiceID`: -->
通知メールは、[Mail](mail.md#configuration)ガイドで設定したメーラを通じて送信されます。`notification.Messages`の`Mail`フィールドには、1つの通知先が受け取るメールが入ります。これは独自の[mailable](mail.md#writing-mailables)でも、同じくMailableである`mail.Message`でもかまいません。`InvoicePaidEmail`は、`Name`と`InvoiceID`を使って`resources/views/mails/invoice-paid.html`をレンダリングするMailableです。

```go
// mails/invoice_paid.go
package mails

import (
	"context"
	"fmt"

	"go.laravel.com/mail"
)

type InvoicePaidEmail struct {
	Name      string
	InvoiceID int64
}

func (m InvoicePaidEmail) Build(ctx context.Context) mail.Message {
	return mail.Message{
		Subject: fmt.Sprintf("Invoice #%d is paid", m.InvoiceID),
		View:    "mails.invoice-paid",
		Data:    m,
	}
}
```

<!-- Laravel automatically addresses the email to the notifiable's [mail address](#notifiables), so the mailable doesn't name a recipient. To learn more about views, subjects, and attachments, see [writing mailables](mail.md#writing-mailables). -->
Laravelは通知先の[mail address](#notifiables)をメールの宛先に自動的に設定するため、Mailableで受信者を指定する必要はありません。ビュー、件名、添付ファイルの詳細については、参照してください（[writing mailables](mail.md#writing-mailables)）。

<a name="sms-notifications"></a>
<!-- ## SMS notifications -->
## SMS notifications

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
テキストメッセージはメールを確認していないユーザーにも届くため、サインインコードや緊急の警告に適しています。Laravelは本番環境では[Telnyx](https://telnyx.com)を通じてテキストメッセージを送信し、開発環境ではログに書き込みます。

<!-- A text message is an `sms.Text` in the notification's `Channels`. Laravel sends its `Body` from your `SMS_FROM` number. To send from another number, set the text's `From`: -->
SMSは通知の `Channels` に入れる `sms.Text` です。Laravelは `SMS_FROM` の番号から `Body` を送信します。別の番号から送るには、SMSの `From` を設定してください。

```go
sms.Text{Body: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID), From: "+15555550199"}
```

<!-- Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters. -->
テキストメッセージは短くしてください。Telnyxは長いメッセージをセグメントに分割し、それぞれに対して課金します。1つのセグメントには160文字、テキストに絵文字やその他の特殊文字が含まれる場合は70文字を格納できます。

<a name="configuring-telnyx"></a>
<!-- ### Configuring Telnyx -->
### Configuring Telnyx

<!-- New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS: -->
新しいアプリケーションではテキストメッセージがログに書き込まれるため、誤って誰かに送信することはありません。ログには各受信者が表示されますが、メッセージは表示されません。開発中にメッセージを読むには、SMSのログレベルを上げてください。

```ini
LOG_LEVEL=info,sms=debug
```

<!-- To send real text messages, create an API key in the Telnyx portal, then select the `telnyx` sender: -->
実際にテキストメッセージを送信するには、TelnyxポータルでAPIキーを作成し、`telnyx`送信元を選択します。

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyxはメッセージの送信元の番号を把握する必要があるため、`SMS_FROM`、`TELNYX_MESSAGING_PROFILE_ID`、またはその両方を設定してください。メッセージングプロファイルのみを設定した場合、Telnyxはそのプロファイルの番号プールから番号を選択します。

<!-- A send succeeds once Telnyx accepts the message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the Telnyx portal, not in an error from Laravel. -->
Telnyxがメッセージを受け付けると送信は成功しますが、通信事業者が配信を拒否する場合もあります。たとえば米国の通信事業者は、10DLCに登録されていない番号からのメッセージをブロックします。こうした失敗はLaravelのエラーではなく、Telnyxポータルで確認できます。

<a name="phone-numbers"></a>
<!-- #### Phone numbers -->
#### Phone numbers

<!-- When you store your users' phone numbers, be sure to include the `+` and country code, as in `+15555550123`. Without them, Laravel can't tell which country a number belongs to, and the message will fail to send. Don't worry about how the rest of the number is formatted, though. Something like `+1 (555) 555-0123` works just fine. -->
ユーザーの電話番号を保存する際は、`+15555550123`のように、必ず`+`と国番号を含めてください。これらがないと、Laravelは番号がどの国に属するかを判別できず、メッセージの送信に失敗します。ただし、番号の残りの部分の書式を気にする必要はありません。`+1 (555) 555-0123`のような形式でも問題なく動作します。

<!-- When a user saves their number, `sms.Normalize` returns it in the format you should store, or an error if it isn't valid. Use the error to tell the user what to fix: -->
ユーザーが電話番号を保存すると、`sms.Normalize`は保存すべき形式の番号を返します。番号が無効な場合はエラーを返します。このエラーを使って、ユーザーに修正箇所を伝えてください。

```go
phone, err := sms.Normalize(form.Phone)
if err != nil {
	return web.Invalid(
		"phone",
		"Enter your phone number with its country code, such as +1 555 555 0123.",
	)
}
```

<a name="sending-a-text-without-a-notification"></a>
<!-- ### Sending a text without a notification -->
### Sending a text without a notification

<!-- Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms.To`, then call `Send` or `Queue`: -->
常に1台の電話にしか送信されないサインインコードなど、通知を必要としないテキストメッセージもあります。番号を`sms.To`に渡し、`Send`または`Queue`を呼び出してください。

```go
err := sms.To("+15555550123").Send(r, "Your sign-in code is 913642.")

err = sms.To("+15555550123").Queue(r, "Your order shipped.")
```

<!-- A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
キューに登録されたテキストはアプリケーションキーで暗号化されるため、サインインコードをキューに登録できます。他のジョブと同様に、現在の[database transaction](queues.md#jobs-and-database-transactions)がコミットされるまで待機し、ロールバックされると破棄されます。再試行のたびに同じ冪等性キーがTelnyxに送信されるため、顧客にテキストが二重に送信されることはありません。

<!-- To send from a second Telnyx account or messaging profile, add a named sender in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
2つ目のTelnyxアカウントまたはメッセージングプロファイルから送信するには、`bootstrap/app.go`にあるオプションの[`Configure` function](configuration.md#changing-laravels-configuration)で名前付き送信元を追加します。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.SMS.Senders = map[string]config.Telnyx{
		"alerts": {
			Key:                env.String("TELNYX_ALERTS_KEY"),
			MessagingProfileID: "40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61",
			From:               "+15555550150",
		},
	}
}
```

<!-- A sender's `From` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when empty. Setting a number on the message itself overrides both. -->
送信元のメッセージには、`SMS_FROM`の代わりにその送信元の`From`番号が使用されます。空の場合は`SMS_FROM`にフォールバックします。メッセージ自体に番号を設定すると、どちらよりも優先されます。

<!-- Then name the sender when you send a text. In a notification, set the `Sender` field of its `sms.Text` instead: -->
次に、テキストの送信時に送信元を指定します。通知では、代わりにその`sms.Text`の`Sender`フィールドを設定します。

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<!-- In your tests, `smstest.New` installs a fake that records these texts instead of sending them: -->
テストでは、`smstest.New`がこれらのテキストを送信する代わりに記録するフェイクを設定します。

```go
texts := smstest.New(client)

client.Post(fmt.Sprintf("/orders/%d/ship", order.ID), nil).AssertRedirectBack()

texts.AssertSent(func(message sms.Message) bool {
	return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
})
```

<!-- For texts that you queue, use `AssertQueued` instead. To check that nothing was sent or queued, use `AssertNothingSent`. -->
キューに登録するテキストには、代わりに`AssertQueued`を使用します。何も送信またはキューに登録されていないことを確認するには、`AssertNothingSent`を使用します。

<a name="slack-notifications"></a>
<!-- ## Slack notifications -->
## Slack notifications

<!-- Many teams already watch Slack for deploys, payments, and operational alerts, which makes it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that run your application's code when someone clicks them (for example, refunding an invoice from a payment alert). -->
多くのチームは、デプロイ、決済、運用上のアラートを確認するためにすでにSlackを利用しているため、通知の配信先として自然です。Laravelは通知を、セクション、フィールド、画像、クリック時にアプリケーションのコードを実行するインタラクティブなボタンを備えた[Block Kit](https://docs.slack.dev/block-kit)メッセージとして送信します（たとえば、決済アラートから請求書の返金を行います）。

<!-- A Slack message is a `slack.Message` in the notification's `Channels`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `*models.Team`: -->
Slackメッセージは、通知の`Channels`に含まれる`slack.Message`です。Slackメッセージは通常、単一のユーザーではなくチームのチャネルに送信されるため、この例では`*models.Team`に通知します。

```go
// notifications/team_invoice_paid.go
package notifications

import (
	"context"

	"go.laravel.com/notification"
	"go.laravel.com/slack"
	"go.laravel.com/urls"

	"app/models"
)

type TeamInvoicePaid struct {
	Invoice models.Invoice
}

func (n TeamInvoicePaid) Messages(ctx context.Context, team *models.Team) (notification.Messages, error) {
	link, err := urls.Route(ctx, "invoices.show", n.Invoice.ID)
	if err != nil {
		return notification.Messages{}, err
	}
	amount := slack.Markdownf("$%.2f", float64(n.Invoice.Total)/100)

	return notification.Messages{
		Channels: []any{slack.Message{
			Text: slack.Markdownf("Invoice #%d is paid", n.Invoice.ID),
			Blocks: []slack.Block{
				slack.Section{
					Text:   "Invoice paid.",
					Fields: []slack.Field{{Label: "Amount", Value: amount}},
				},
				slack.Actions{Elements: []slack.Element{
					slack.Button{Label: "View invoice", URL: link},
				}},
			},
		}},
	}, nil
}
```

<!-- Before you send it, [set up a Slack app](#setting-up-a-slack-app) and tell Laravel [which channel each team uses](#routing-slack-notifications). -->
送信する前に、Slackアプリを設定し（[set up a Slack app](#setting-up-a-slack-app)）、各チームが使用するチャネル（[which channel each team uses](#routing-slack-notifications)）をLaravelに指定します。

<a name="setting-up-a-slack-app"></a>
<!-- ### Setting up a Slack app -->
### Setting up a Slack app

<!-- The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (like alerts for your team): -->
Slackアプリはメッセージを投稿するボットで、そのトークンを`SLACK_BOT_TOKEN`に設定します。自分のワークスペースに投稿する場合（チームへのアラートなど）は、次の手順に従います。

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)を開き、**Create New App**、**From scratch**の順に選択します。アプリに名前を付け、ワークスペースを選択します。
2. **OAuth & Permissions**を開きます。**Bot Token Scopes**で`chat:write`を追加します。
3. **Install to Workspace**、**Allow**の順に選択します。
4. `xoxb-`で始まる**Bot User OAuth Token**を`SLACK_BOT_TOKEN`にコピーします。
5. 投稿先の各チャネルで`/invite @YourApp`と入力し、アプリを招待します。

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
招待なしで任意のパブリックチャネルに投稿するには、`chat:write.public`スコープも追加します。プライベートチャネルには常に招待が必要です。

<!-- When your messages include buttons or menus, also set `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead. -->
メッセージにボタンやメニューが含まれる場合は、インタラクションを受信する（[receiving interactions](#receiving-interactions)）ために`SLACK_SIGNING_SECRET`も設定します。顧客のワークスペースにのみ投稿する場合は、`SLACK_BOT_TOKEN`を設定せず、代わりにユーザーのワークスペースへの投稿（[posting to your users' workspaces](#posting-to-your-users-workspaces)）の手順に従います。

<a name="routing-slack-notifications"></a>
<!-- ### Routing Slack notifications -->
### Routing Slack notifications

<!-- A notifiable's `SlackRoute` method returns a `slack.Route`, which says where its Slack messages go. Suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
通知対象の`SlackRoute`メソッドは、Slackメッセージの送信先を示す`slack.Route`を返します。teamsテーブルに`slack_channel_id`カラムがあり、チャネルを選択していないチームでは空になっているとします。

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- A route's `Channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID (like `U0123ABCDEF`) posts to that user's direct messages with your app once you turn on the **Messages Tab** under **App Home** in your Slack app's settings. -->
ルートの`Channel`には、チャネルID（`C0123ABCDEF`）または名前（`#ops`）を指定します。チャネル名が変更された後も使えるため、IDを優先してください。チャネルのIDは、Slackのチャネル詳細の下部に表示されます。Slackアプリの設定で**App Home**の下にある**Messages Tab**を有効にすると、ユーザーID（`U0123ABCDEF`など）を指定して、アプリとのダイレクトメッセージに投稿できます。

<!-- If you don't want to manage a bot token, set the route's `Webhook` to the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon. -->
ボットトークンを管理したくない場合は、代わりにルートの`Webhook`にSlackの受信Webhook（[incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)）のURLを設定します。これにより、顧客は通知設定にWebhook URLを貼り付けられます。各Webhookは作成時に選択された1つのチャネルに投稿し、常にアプリの名前とアイコンを使用します。

<a name="writing-slack-messages"></a>
<!-- ### Writing Slack messages -->
### Writing Slack messages

<!-- Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks: -->
すべてのメッセージはプレーンテキストから始まります。メッセージにブロックも含まれる場合、Slackはこのテキストをデスクトップとモバイルの通知に表示し、スクリーンリーダーにも渡すため、ブロックと同じ内容にする必要があります。

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="blocks"></a>
<!-- #### Blocks -->
#### Blocks

<!-- A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath: -->
単純な通知であれば1行のテキストで十分ですが、もう少し構造を持たせたほうがよいメッセージもあります。Slackメッセージは、ヘッダ、セクション、画像、ボタンの行などのブロックを組み合わせて作成できます。たとえば、請求書の支払いに関するメッセージでは、金額とプランを並べて表示し、その下に請求書を表示するボタンを配置できます。

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- To add blocks to a message, list them in its `Blocks`. Slack displays them from top to bottom, in the order you list them: -->
メッセージにブロックを追加するには、`Blocks`にブロックを列挙します。Slackは列挙された順に上から下へ表示します。

```go
message := slack.Message{
	Text: "Invoice #42 was paid",
	Blocks: []slack.Block{
		slack.Header{Text: "Invoice paid"},
		slack.Section{
			Text: "Taylor paid invoice *#42*.",
			Fields: []slack.Field{
				{Label: "Amount", Value: "$1,200"},
				{Label: "Plan", Value: "Pro"},
			},
			Accessory: slack.Image{URL: "https://example.com/avatars/taylor.png", AltText: "Taylor"},
		},
		slack.Divider{},
		slack.Image{URL: "https://example.com/charts/revenue.png", AltText: "Revenue this month"},
		slack.Actions{Elements: []slack.Element{
			slack.Button{
				Label: "View invoice",
				URL:   "https://example.com/invoices/42",
				Style: slack.Primary,
			},
			slack.Button{Label: "Billing", URL: "https://example.com/billing"},
		}},
		slack.Context{Elements: []slack.ContextElement{slack.Markdown("Sent by Example")}},
	},
}
```

<!--
| Block | Adds |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten two-column fields, and a single accessory (a button, menu, or image) |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, like a `slack.Image` beside `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks), written as Slack's JSON, for blocks without a type here, like `rich_text` |
-->
| ブロック | 追加される内容 |
| --- | --- |
| `slack.Header` | 大きな太字のプレーンテキスト |
| `slack.Section` | Markdownテキスト、最大10個の2カラムのフィールド、1つのアクセサリ（ボタン、メニュー、または画像） |
| `slack.Divider` | ブロック間の区切り線 |
| `slack.Image` | 画像 |
| `slack.Actions` | 横に並んだボタンとメニュー |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")`の横に配置された`slack.Image`のような、小さなテキストと画像 |
| `slack.JSONBlock` | `rich_text`のように、ここで型が用意されていないブロックのために、SlackのJSONとして記述する任意の[Block Kit block](https://docs.slack.dev/reference/block-kit/blocks) |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs an [interactive action](#writing-actions). Set `Style: slack.Primary` for a green button or `slack.Danger` for a red button, and `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` to require confirmation before the action runs. -->
`URL`を持つ`slack.Button`はURLを開き、`Action`を持つものは[interactive action](#writing-actions)を実行します。緑色のボタンには`Style: slack.Primary`を、赤色のボタンには`slack.Danger`を設定します。また、アクションの実行前に確認を必須にするには`Confirm: &slack.Confirm{Text: "Refund $1,200?"}`を設定します。

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print the link that `message.BuilderURL()` returns, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> メッセージの設計中にレイアウトを確認するには、`message.BuilderURL()`が返すリンクを出力します。このリンクを開くと、ブロックが読み込まれた状態のSlack Block Kit Builderが表示されます。

<a name="text-and-escaping"></a>
<!-- #### Text and escaping -->
#### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write in your code may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slackは`&`、`<`、`>`をマークアップとして解釈します。たとえば、`<!channel>`はチャネル全体に通知し、`<https://example.com|click>`はリンクになります。メッセージのテキスト、セクションのテキスト、およびセクションのフィールドは`slack.Markdown`で、Laravelはこれをそのまま送信します。そのため、コードに記述するテキストには、`*bold*`、`_italic_`、`` `code` ``などのSlackの書式を使用できます。

<!-- Text from anywhere else (like a customer's name) must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `slack.Markdown` field, so build the markdown with these functions: -->
それ以外の場所から取得したテキスト（顧客名など）は、`<!channel>`という名前を付けた顧客がチャネル全体に通知できないように、エスケープする必要があります。Goでは`string`変数を`slack.Markdown`フィールドに入れることができないため、次の関数でMarkdownを組み立てます。

<!--
| Function | Returns |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Mention(userID)` | A mention that notifies the user (for example, `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |
-->
| 関数 | 戻り値 |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf`のようにフォーマットされた Markdown。各引数が`slack.Markdown`でない限りエスケープします |
| `slack.Escape(text)` | `&`、`<`、`>`をエスケープしたテキスト |
| `slack.Mention(userID)` | ユーザーに通知するメンション（例：`<@U0123ABCDEF>`） |
| `slack.Link(url, label)` | ラベルがエスケープされたリンク |
| `slack.Date(t)` | 各閲覧者のタイムゾーンで表示される日時 |

<!-- Combine them with `Markdownf`, which leaves each one as it is because it's already `slack.Markdown`: -->
これらを`Markdownf`で組み合わせます。各値はすでに`slack.Markdown`なので、そのまま維持されます。

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own like `<!here>`, convert a constant: `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>`のような独自のマークアップを送信するには、定数を変換します: `slack.Markdown("<!here> The deploy failed.")`。ユーザーが入力したテキストは決して変換しないでください。

<a name="message-options"></a>
<!-- #### Message options -->
#### Message options

<!-- Beyond blocks, a message has fields for threading and link previews: set `Thread` to a message's timestamp to reply inside its thread, `ReplyBroadcast` to also show the reply in the channel, and `HideLinkPreviews` or `HideMediaPreviews` to turn off Slack's automatic previews. -->
メッセージにはブロックのほかに、スレッドとリンクプレビュー用のフィールドがあります。スレッド内で返信するには`Thread`にメッセージのタイムスタンプを設定し、返信をチャネルにも表示するには`ReplyBroadcast`を設定します。Slackの自動プレビューを無効にするには`HideLinkPreviews`または`HideMediaPreviews`を設定します。

<!-- To post under another name or icon (for example, a "Deploy bot" with a rocket), set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them: -->
別の名前やアイコンで投稿するには（たとえば、ロケットのアイコンを付けた「Deploy bot」）、`Username`と、`IconEmoji`または`IconURL`を設定します。これらのフィールドには`chat:write.customize`スコープが必要で、Webhookでは無視されます。

```go
message := slack.Message{
	Text:             "Deploy finished.",
	Thread:           "1700000000.000100",
	HideLinkPreviews: true,
	Username:         "Deploy bot",
	IconEmoji:        ":rocket:",
}
```

<!-- Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too. -->
Slackはメッセージのサイズを制限しています。たとえば、ブロックは50個、セクション内のテキストは3,000文字に制限されています。Laravelは送信前にこれらの制限をチェックするため、大きすぎるメッセージはテストでも失敗します。

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slackが別の理由でメッセージを拒否した場合、送信は`channel_not_found`や`not_in_channel`などのSlackのエラーによって失敗します。

<a name="buttons-and-menus"></a>
<!-- ### Buttons and menus -->
### Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**Refund**ボタンを備えた支払いアラートや、優先度を設定するメニューを備えたインシデントなど、応答を求めるメッセージもあります。誰かがボタンをクリックしたりメニューから選択したりすると、Slackはアプリケーションにリクエストを送信します。LaravelはSlackがリクエストに署名したことを確認してからボタンのアクションを実行します。このアクションは、メッセージを更新したり、クリックした人に返信したりできます。

<a name="receiving-interactions"></a>
<!-- #### Receiving interactions -->
#### Receiving interactions

<!-- You only need an interaction endpoint if your messages include buttons with an `Action` or menus. If you only send one-way notifications or buttons with a `URL`, you may skip this setup. -->
インタラクションエンドポイントが必要なのは、メッセージに`Action`を持つボタンまたはメニューが含まれる場合だけです。一方向の通知または`URL`を持つボタンのみを送信する場合は、この設定を省略できます。

<!--
1. Mount `slack.Interactions` in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, for example `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. ルートで CSRF 保護がスキップされる `routes/api.go` に `slack.Interactions` をマウントします。

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. アプリの設定で **Interactivity & Shortcuts** を開き、**Interactivity** をオンにします。**Request URL** にルートの URL を設定します。例えば、`https://example.com/api/slack/interactions` を指定します。**Socket Mode** が有効な場合は、`slack.Interactions` が HTTP でリクエストを受信するため、まず **Settings** でオフにします。
3. **Basic Information** から **Signing Secret** を `SLACK_SIGNING_SECRET` にコピーします。

<!-- Slack expects a response within three seconds, so `slack.Interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to run actions during the request. -->
Slack は 3 秒以内のレスポンスを期待するため、`slack.Interactions` は各アクションをキューに投入してすぐにレスポンスを返します。キューワーカーを実行するか（[Run a queue worker](queues.md#running-the-worker)）、開発時には `QUEUE_CONNECTION=sync` を設定してリクエスト中にアクションを実行します。

<a name="writing-actions"></a>
<!-- #### Writing actions -->
#### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. You may define an action beside the notification that renders its button, or group your actions in an `actions` package as your application grows. -->
アクションは、フィールドがそのデータとなる型です。その `Handle` メソッドは `ctx` と `*slack.Interaction` を受け取ります。アクションは、そのボタンを表示する通知のそばに定義することも、アプリケーションの成長に合わせて `actions` パッケージにまとめることもできます。

<!-- For example, suppose your users table has `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
例えば、users テーブルに `slack_id` と `is_admin` カラムがあり、invoices テーブルに null を許容する `refunded_at` カラムがあるとします。このアクションは、管理者がボタンをクリックすると請求書を返金します。

```go
// actions/refund.go
package actions

import (
	"context"
	"database/sql"
	"errors"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"

	"app/models"
)

type Refund struct {
	InvoiceID int64 `json:"invoice_id"`
}

func (a Refund) Handle(ctx context.Context, interaction *slack.Interaction) error {
	user, err := model.Query[models.User]().WhereEq("slack_id", interaction.UserID).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return interaction.Reply(ctx, slack.Message{
			Text: "Connect your Slack account to refund invoices.",
		})
	}
	if err != nil {
		return err
	}

	if !user.IsAdmin {
		return interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
	}

	_, err = db.Table("invoices").
		WhereEq("id", a.InvoiceID).
		Update(ctx, db.Values{"refunded_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	text := slack.Markdownf("Invoice #%d refunded by %s", a.InvoiceID, slack.Mention(interaction.UserID))

	return interaction.Update(ctx, slack.Message{Text: text})
}
```

<!-- List a value of each action type in your application's options, in `bootstrap/app.go`, so the queue worker can find an action when Slack sends it back. A click on an action type that isn't listed does nothing: -->
Slack からアクションが送り返されたときにキューワーカーがそれを見つけられるよう、`bootstrap/app.go` にあるアプリケーションのオプションに、各アクション型の値を列挙します。列挙されていないアクション型をクリックしても何も起こりません。

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
アクションをボタンに設定すると、クリックされるたびに Slack がそのアクションを送り返します。

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- `Handle` returns an `error`, which fails the action's job as an error fails any other job. -->
`Handle` は `error` を返します。これにより、他のジョブと同様に、エラーによってアクションのジョブが失敗します。

<!-- The message stores the action's fields as JSON, so keep them to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージにはアクションのフィールドが JSON として保存されるため、フィールドは ID のみにして、残りは `Handle` で読み込みます。Slack が各リクエストに署名するため、フィールドを変更できる人はいませんが、メッセージを見られる人なら誰でもボタンをクリックできます。上の `Refund` と同様に、クリックした人がアクションの実行内容を行う権限を持っていることを、`Handle` で必ず確認してください。

<!-- Because actions run as [queued jobs](queues.md), an action may have the same `JobOptions` method as [other jobs](queues.md#job-options), for example to give it its own queue and a few tries: -->
アクションはキューに入れられたジョブ（[queued jobs](queues.md)）として実行されるため、ほかのジョブ（[other jobs](queues.md#job-options)）と同じ`JobOptions`メソッドを持つことができます。たとえば、専用のキューと複数回の試行を設定できます。

```go
func (Refund) JobOptions() queue.Options {
	return queue.Options{Queue: "slack", Tries: 3}
}
```

<!-- Slack also sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`, so moving or renaming the type breaks the buttons in messages you've already sent. Before you rename an action, give it an `ActionName` method that returns its old name. For example, if you rename `Refund` to `IssueRefund`: -->
Slackはクリックされるたびに、アクションの名前も送り返します。デフォルトでは、名前は`app/actions.Refund`のように型のパッケージパスと名前で構成されるため、型を移動したり名前を変更したりすると、送信済みのメッセージのボタンが機能しなくなります。アクションの名前を変更する前に、古い名前を返す`ActionName`メソッドを追加してください。たとえば、`Refund`を`IssueRefund`に変更する場合は、次のようにします。

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<!--
> [!NOTE]
> To fill in a user's `slack_id`, most applications either look it up by email with Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method, which needs the `users:read.email` bot scope, and store the ID on the user, or store it when the user connects their Slack account through OAuth.
-->
> [!NOTE]
> ユーザーの`slack_id`を設定するために、多くのアプリケーションでは、Slackの[`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web APIメソッドを使ってメールアドレスからIDを検索し、ユーザーに保存するか、ユーザーがOAuth経由でSlackアカウントを接続したときにIDを保存します。このメソッドには`users:read.email`ボットスコープが必要です。

<a name="replying-to-the-user"></a>
<!-- #### Replying to the user -->
#### Replying to the user

<!-- After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `Reply`, which sends a message only they can see. When the refund goes through, it calls `Update`, which replaces the original message, button included, so the whole channel sees the result. -->
ボタンをクリックしたユーザーは、その結果を知りたいはずです。上記の`Refund`アクションは、これを2つの方法で実現します。ユーザーに請求書を返金する権限がない場合は、`Reply`を呼び出し、そのユーザーだけが見られるメッセージを送信します。返金が完了した場合は、`Update`を呼び出してボタンを含む元のメッセージを置き換え、チャネル全体に結果を表示します。

<!-- `Refund` passes only text to both methods, but the `slack.Message` may have blocks too: -->
`Refund`は両方のメソッドにテキストのみを渡しますが、`slack.Message`にはブロックも含めることができます。

```go
err := interaction.Update(ctx, slack.Message{
	Text:   "Invoice #42 refunded",
	Blocks: []slack.Block{slack.Section{Text: "Invoice *#42* has been refunded."}},
})
```

<!-- To remove the original message instead, call `interaction.Delete(ctx)`. Slack accepts up to five responses to each click, within 30 minutes. After that, send another notification. -->
代わりに元のメッセージを削除するには、`interaction.Delete(ctx)`を呼び出します。Slackは各クリックに対して、30分以内に最大5件の応答を受け付けます。その後は、別の通知を送信してください。

<a name="menus"></a>
<!-- #### Menus -->
#### Menus

<!-- To offer several choices, add a menu to an `Actions` block or place one beside a section's text as its `Accessory`. A `slack.Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `IncidentID` and a `Level`: -->
複数の選択肢を提示するには、`Actions`ブロックにメニューを追加するか、セクションの`Accessory`としてテキストの横に配置します。`slack.Select`は最大100個の選択肢をドロップダウンに表示し、各選択肢には、選択されたときに実行するアクションを設定します。たとえば、アプリケーションで`IncidentID`と`Level`を持つ`SetPriority`アクションが定義されているとします。

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}

message := slack.Message{
	Text:   "Incident #7 opened",
	Blocks: []slack.Block{slack.Actions{Elements: []slack.Element{priority}}},
}
```

<!-- Slack has other menus too: -->
Slackにはほかにもメニューがあります。

<!--
| Menu | Shows |
| --- | --- |
| `slack.Overflow` | A compact "⋯" button with up to five `Options`, written like a `Select`'s |
| `slack.UsersSelect` | The workspace's users. Read the chosen user's ID from `interaction.SelectedUser` in `Handle`. |
| `slack.ConversationsSelect` | The workspace's channels and conversations. Read the chosen one's ID from `interaction.SelectedConversation` in `Handle`. |
-->
| メニュー | 表示内容 |
| --- | --- |
| `slack.Overflow` | 最大5つの`Options`を持つコンパクトな「⋯」ボタン。`Select`の場合と同じように記述します。 |
| `slack.UsersSelect` | ワークスペースのユーザー。`Handle`内の`interaction.SelectedUser`から選択されたユーザーのIDを取得します。 |
| `slack.ConversationsSelect` | ワークスペースのチャネルと会話。`Handle`内の`interaction.SelectedConversation`から選択されたもののIDを取得します。 |

<!-- `UsersSelect` and `ConversationsSelect` each take a single `Action`, which runs after the person makes a choice. -->
`UsersSelect`と`ConversationsSelect`はそれぞれ`Action`を1つ受け取り、ユーザーが選択した後に実行します。

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, posting deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
顧客に通知するプラットフォーム（たとえば、各チームのチャネルにデプロイメッセージを投稿する場合）では、各顧客のワークスペースにアプリを追加する必要があります。各顧客はSlackのOAuthフローを通じてアプリを追加します。このフローにより、アプリケーションはその顧客のワークスペースのbotトークンを取得します。

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, like `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. アプリの設定で**OAuth & Permissions**を開きます。**Redirect URLs**に、`https://example.com/slack/callback`のようにコールバックURLを追加します。HTTPSを使用する必要があります。
2. `chat:write`や`incoming-webhook`など、アプリに必要なbotトークンのスコープを追加します。`incoming-webhook`を使用すると、アプリを追加するユーザーがSlackの同意画面でチャネルを選択します。
3. **Manage Distribution**を開き、公開配布を有効にします。これにより、Slack Marketplaceに掲載しなくても、他のワークスペースがアプリを追加できるようになります。
4. **Basic Information**から**Client ID**と**Client Secret**をコピーし、`.env`ファイルに追加します。

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values for you, and the `slack` functions in the next section use them, so your application doesn't pass them around itself. -->
Laravelが両方の値を読み取り、次のセクションの`slack`関数がそれらを使用するため、アプリケーションが自ら値を渡す必要はありません。

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には2つのハンドラを使用します。1つは顧客をSlackに送り、もう1つはSlackから顧客が戻される先です。最初のハンドラはランダムな`state`をセッション（[session](session.md)）に保存し、2つ目のハンドラがそれを確認することで、別のサイトが自身のワークスペースを顧客のチームに接続できないようにします。

<!-- Suppose each user has a `team_id` column, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
各ユーザーに`team_id`カラムがあり、teamsテーブルに`slack_channel_id`カラムと`slack_bot_token`という名前のnullを許容する`text`カラムがあるとします。botトークンを持つ人は誰でも顧客のワークスペースでアプリとして投稿できるため、カラムを暗号化します（[encrypt the column](encryption.md#encrypting-model-columns)）。

```go
// models/team.go
type Team struct {
	ID             int64                    `json:"id"`
	Name           string                   `json:"name"`
	SlackChannelID string                   `json:"slack_channel_id"`
	SlackBotToken  *crypt.Encrypted[string] `json:"-"`
	CreatedAt      time.Time                `json:"created_at"`
	UpdatedAt      time.Time                `json:"updated_at"`
}
```

<!-- `slack.AuthorizeURL` returns the address of Slack's consent screen, with your client ID, the scopes, and the state. After the customer allows the app, `slack.Install` trades the code that Slack sends back for the workspace's bot token and the channel the customer picked. The callback stores both on the team: -->
`slack.AuthorizeURL`は、クライアントID、スコープ、stateを含むSlackの同意画面のアドレスを返します。顧客がアプリを許可すると、`slack.Install`はSlackから返されたコードをワークスペースのbotトークンと顧客が選択したチャネルに交換します。コールバックは両方をチームに保存します。

```go
// handlers/slackapp/slackapp.go
package slackapp

import (
	"crypto/rand"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"
	"go.laravel.com/web"

	"app/models"
)

func Connect(r *web.Request) *web.Response {
	state := rand.Text()

	r.Session().Put("slack.state", state)

	return web.Redirect(slack.AuthorizeURL(r, state, "chat:write", "incoming-webhook"))
}

func Callback(r *web.Request) *web.Response {
	var params struct {
		State string `json:"state"`
		Code  string `json:"code"`
	}
	if err := r.QueryInto(&params); err != nil {
		return web.Fail(err)
	}

	state, _ := r.Session().Pull[string]("slack.state")
	if state == "" || state != params.State {
		return web.Abort(http.StatusForbidden)
	}

	if params.Code == "" {
		return web.Abort(http.StatusBadRequest)
	}

	installation, err := slack.Install(r, params.Code)
	if err != nil {
		return web.Fail(err)
	}

	team, err := model.Find[models.Team](r, r.User[models.User]().TeamID)
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &team, db.Values{
		"slack_channel_id": installation.Webhook.ChannelID,
		"slack_bot_token":  installation.BotToken,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings/notifications")
}
```

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
顧客がキャンセルすると、Slackは`code`の代わりに`error`クエリパラメータを付けて顧客を戻すため、コールバックは`400`を返します。

<!-- Register both handlers in `routes/web.go` for authenticated users, so the session middleware is active: -->
セッションミドルウェアが有効になるよう、`routes/web.go`で認証済みユーザー向けに両方のハンドラを登録します。

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
次に、チームの設定ページにある**Add to Slack**ボタンから、最初のルートにリンクします。

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update the team's `SlackRoute` method to post each notification with that team's own bot token rather than `SLACK_BOT_TOKEN`. Because `SlackBotToken` is a `crypt.Encrypted[string]`, Laravel decrypts it when the model loads, so you may pass its `Value` as the route's `Token`: -->
チームがワークスペースを接続したら、`SLACK_BOT_TOKEN`ではなく、そのチーム固有のボットトークンを使って各通知を投稿するように、チームの`SlackRoute`メソッドを更新します。`SlackBotToken`は`crypt.Encrypted[string]`であるため、モデルの読み込み時にLaravelが復号します。そのため、その`Value`をルートの`Token`として渡すことができます。

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil || t.SlackChannelID == "" {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

<!-- A team that hasn't added your app gets an empty route, so the team doesn't receive Slack messages. -->
アプリを追加していないチームには空のルートが返されるため、そのチームはSlackメッセージを受信しません。

<!-- Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
チームは後から、設定ページで選択したチャネルなど、別のチャネルでメッセージを受け取りたいと考えることがよくあります。その場合は、代わりにそのチャネルのIDを`slack_channel_id`に保存し、`/invite @YourApp`を使ってアプリをチャネルに招待するようチームに依頼します。アプリに`chat:write.public`スコープがある場合、公開チャネルへの招待は不要です。

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, like Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
ユーザーは、Discord など、Laravel にチャネルがないサービスでの通知を望むかもしれません。パッケージでそのチャネルを追加でき、通知ではメールやテキストメッセージと並べて、そのチャネルのメッセージを構築できます。

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, add the channel's message to your notification's `Channels`. Laravel finds the channel by the message's type. For example, suppose a `github.com/example/discord` package provides a channel that sends a `discord.Message` to a webhook URL: -->
パッケージチャネルで送信するには、通知の `Channels` にそのチャネルのメッセージを追加してください。Laravelはメッセージの型からチャネルを見つけます。たとえば、`github.com/example/discord` パッケージが、Webhook URLへ `discord.Message` を送るチャネルを提供するとします。

```go
func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error) {
	return notification.Messages{
		Mail: mails.InvoicePaidEmail{Name: user.Name, InvoiceID: n.Invoice.ID},
		Channels: []any{
			discord.Message{Content: fmt.Sprintf("Invoice #%d is paid.", n.Invoice.ID)},
		},
	}, nil
}
```

<!-- The notifiable implements the package's `discord.Notifiable` interface, whose `DiscordWebhookURL` method returns the webhook URL. Suppose your users table has a nullable `discord_webhook_url` column: -->
通知対象はパッケージの `discord.Notifiable` インターフェースを実装します。その `DiscordWebhookURL` メソッドはWebhook URLを返します。usersテーブルにnull許容の `discord_webhook_url` カラムがあるとします。

```go
// models/user.go
func (u User) DiscordWebhookURL() string {
	if u.DiscordWebhook == nil {
		return ""
	}

	return *u.DiscordWebhook
}
```

<!-- As with built-in channels, a user receives the Discord message whenever `DiscordWebhookURL` returns a URL. To let users [choose their channels](#choosing-channels), leave the Discord message out of `Channels` for users who turned it off. -->
組み込みチャネルと同様に、`DiscordWebhookURL` がURLを返すとユーザーはDiscordメッセージを受け取ります。[choose their channels](#choosing-channels) のようにユーザーがチャネルを選べるようにするには、Discordを無効にしたユーザーの `Channels` からDiscordメッセージを除いてください。

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel has a name, a method that its notifiables implement to give their route, and a function that sends one message to one route and returns once the provider accepts the message. `notification.NewChannel` builds a channel from these three parts. This is the Discord channel the package would provide, which posts each message with Laravel's [HTTP client](http-client.md): -->
チャネルには、名前、通知対象が送信先を示すために実装するメソッド、1つの送信先へ1件のメッセージを送り、プロバイダが受け付けると戻る関数があります。`notification.NewChannel` はこの3つからチャネルを作成します。次はパッケージが提供するDiscordチャネルで、Laravelの [HTTP client](http-client.md) を使って各メッセージをPOSTします。

```go
// Package discord sends Laravel notifications to Discord webhooks.
package discord

import (
	"context"
	"errors"

	"go.laravel.com/httpclient"
	"go.laravel.com/notification"
)

// Notifiable receives Discord notifications at a webhook URL.
type Notifiable interface {
	DiscordWebhookURL() string
}

// Message is a Discord message.
type Message struct {
	Content string `json:"content"`
}

// Validate checks the message against Discord's limits.
func (m Message) Validate() error {
	if len([]rune(m.Content)) > 2000 {
		return errors.New("a Discord message holds at most 2,000 characters")
	}

	return nil
}

// Channel sends Discord messages to each notifiable's webhook URL.
var Channel = notification.NewChannel("discord", Notifiable.DiscordWebhookURL, send)

func send(ctx context.Context, webhookURL string, message Message) error {
	_, err := httpclient.RedactURL().JSON(message).EnsureSuccessful().Post(ctx, webhookURL)

	return err
}
```

<!-- The send function's argument types become the channel's route and message types. A queued job stores both as JSON, so they must encode to JSON and decode back, as a string and a struct with `json` tags do. The send function receives the worker's or the sender's `ctx`, so it may read configuration and the application's services (for example, an API token). -->
send関数の引数の型は、チャネルのルートとメッセージの型になります。キューに登録されたジョブは両方をJSONとして保存するため、文字列や`json`タグを持つ構造体のように、JSONにエンコードして元にデコードできる必要があります。send関数はワーカーまたは送信側の`ctx`を受け取るため、設定やアプリケーションのサービス（APIトークンなど）を読み取ることができます。

<!-- When the message type has a `Validate() error` method, as `Message` does, Laravel calls it on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, like Discord's 2,000 characters. -->
メッセージの型に、`Message` のように `Validate() error` メソッドがある場合、Laravel は通知が各メッセージを構築するときにそのメソッドを呼び出します。これにより、プロバイダーが拒否するようなメッセージは、キューワーカー上ではなく、送信するコード内やテストで失敗します。Discord の 2,000 文字制限など、プロバイダーが文書化している制限に使用してください。

<!-- When the send function fails, the queued job tries again, unless the error has a `Permanent() bool` method that returns true. The error that `EnsureSuccessful` returns for a deleted webhook's `404` already has that method, so the Discord channel above stops retrying with no code of its own. -->
送信関数が失敗すると、エラーに true を返す `Permanent() bool` メソッドがない限り、キューに入れられたジョブは再試行します。削除された Webhook の `404` に対して `EnsureSuccessful` が返すエラーには、すでにそのメソッドがあるため、上記の Discord チャネルは独自のコードを追加せずに再試行を停止します。

<!-- When you queue a notification for a package channel, Laravel records the channel's name, here `"discord"`, in the queued job so workers know which channel's send function to call. Keep the name the same once your package is in use, so jobs already sitting in the queue continue to run. -->
パッケージチャネルの通知をキューに入れると、Laravelはワーカーがどのチャネルの送信関数を呼ぶか分かるように、チャネル名、この例では `"discord"` をジョブに記録します。すでにキューにあるジョブが実行できるよう、パッケージの利用開始後は名前を変えないでください。

<!-- The package registers its channel in its `Register` method, and every application that installs the package may then send through it: -->
パッケージは `Register` メソッドでチャネルを登録します。その後、パッケージをインストールしたすべてのアプリケーションが、そのチャネルで送信できます。

```go
func (p *Package) Register(app *laravel.Registrar) error {
	app.NotificationChannels(Channel)

	return nil
}
```

<!-- If you write a channel inside your own application instead, list it in your application's options in `bootstrap/app.go` (`NotificationChannels: []notification.Channel{discord.Channel}`). The application fails to start when two channels share a name or a message type. -->
代わりに独自のアプリケーション内でチャネルを作成する場合は、`bootstrap/app.go` のアプリケーションオプションに登録してください（`NotificationChannels: []notification.Channel{discord.Channel}`）。2 つのチャネルが同じ名前またはメッセージの型を共有していると、アプリケーションの起動は失敗します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. A `notificationtest.Fake` records notifications instead of sending them. Build the client, then pass it to `notificationtest.New`, which installs the fake in the client's application. The fake still builds, renders, and validates each message as a real send would, so a template error or a Discord message that's too long fails the test: -->
ほとんどのテストでは、プロバイダの配信ではなく、コードが通知を送ったことを確認するべきです。`notificationtest.Fake` は通知を送信せず記録します。クライアントを作成して `notificationtest.New` に渡すと、クライアントのアプリケーションにフェイクを設定します。フェイクも実際の送信と同じように各メッセージを作成、レンダリング、バリデーションするため、テンプレートエラーや長すぎるDiscordメッセージではテストが失敗します。

```go
package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/notificationtest"

	"app/models"
	"app/notifications"
	"app/tests"
)

func TestPayingAnInvoiceNotifiesTheCustomer(t *testing.T) {
	client := tests.New(t)
	sent := notificationtest.New(client)

	customer := models.User{Name: "Taylor", Email: "taylor@laravel.com"}
	if err := model.Create(client.Context(), &customer); err != nil {
		t.Fatal(err)
	}

	invoice := models.Invoice{UserID: customer.ID, Total: 120_000}
	if err := model.Create(client.Context(), &invoice); err != nil {
		t.Fatal(err)
	}

	client.Post(fmt.Sprintf("/invoices/%d/pay", invoice.ID), nil).AssertRedirectBack()

	sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
		return paid.Notification.Invoice.ID == invoice.ID && paid.Mail != nil
	})
}
```

<!-- The function receives a `notificationtest.Sent`. Its `Notification` field is the original notification, and its `Queued` field tells you whether it was queued or sent right away. Each channel's message is available too, as the sections below show. -->
この関数は`notificationtest.Sent`を受け取ります。その`Notification`フィールドは元の通知であり、`Queued`フィールドは通知がキューに入れられたか、すぐに送信されたかを示します。以下のセクションで示すように、各チャネルのメッセージにもアクセスできます。

<!-- The fake's assertions take the notification's type. `AssertSent` and `AssertSentTo` also take optional functions that receive each `notificationtest.Sent`, and when you pass one, Go infers the type from it, as the example above does. Without one, name the type: `sent.AssertSentTo[notifications.InvoicePaid](&customer)`. -->
フェイクのアサーションは通知の型を受け取ります。`AssertSent`と`AssertSentTo`は、各`notificationtest.Sent`を受け取る省略可能な関数も受け付けます。上の例のように関数を渡すと、Goはその関数から型を推論します。関数を渡さない場合は、型を指定します。`sent.AssertSentTo[notifications.InvoicePaid](&customer)`。

<!-- The fake has these assertions, which count both sent and queued notifications: -->
フェイクには次のアサーションがあり、送信済みの通知とキューに入れられた通知の両方を数えます。

<!--
| Method | Asserts or returns |
| --- | --- |
| `AssertSent[T](match...)` | A notification of type `T` was sent or queued at least once, and matches when you pass `match` |
| `AssertSentTo[T](notifiable, match...)` | A notification of type `T` was sent or queued to this notifiable, and matches when you pass `match` |
| `AssertNotSentTo[T](notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `AssertSentTimes[T](count)` | Notifications of type `T` reached exactly `count` notifiables |
| `AssertNotSent[T]()` | No notification of type `T` was sent or queued |
| `AssertNothingSent()` | No notification was sent or queued |
| `Sent[T]()` | Each `notificationtest.Sent` of type `T` with its notification, in order |
-->
| メソッド | アサート内容または戻り値 |
| --- | --- |
| `AssertSent[T](match...)` | 型 `T` の通知が少なくとも1回送信またはキューに追加され、`match` を渡した場合はそれに一致する |
| `AssertSentTo[T](notifiable, match...)` | 型 `T` の通知がこの通知先に送信されたか、送信待ちのキューに追加され、`match` を渡した場合はその条件に一致する |
| `AssertNotSentTo[T](notifiable)` | 型 `T` の通知がこの通知対象に送信されておらず、キューにも登録されていない |
| `AssertSentTimes[T](count)` | 型 `T` の通知が正確に `count` 件の通知対象に届いたこと |
| `AssertNotSent[T]()` | 型 `T` の通知が送信もキューへの追加もされなかったこと |
| `AssertNothingSent()` | 通知が送信もキューへの追加もされていない |
| `Sent[T]()` | 型 `T` の各 `notificationtest.Sent` とその通知を順番に返す |

<!-- The fake tells notifiables apart by their address and routes, so the test's own `customer` matches the user that the handler loaded. It records a queued notification in place of queueing it, so the test needs no worker, and a notification queued inside a transaction is recorded when the transaction commits. -->
フェイクはアドレスとルートによって通知先を区別するため、テスト内の`customer`はハンドラが読み込んだユーザーと一致します。キューに入れられた通知は実際にキューに入れる代わりに記録されるため、テストにワーカーは不要です。また、トランザクション内でキューに入れられた通知は、トランザクションのコミット時に記録されます。

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other email and text messages. -->
通知のフェイクが有効な間、通知は[mail fake](mail.md#testing)や[SMS fake](#sending-a-text-without-a-notification)には届きません。通知のフェイクがない場合、それらのフェイクは通知メッセージを他のメールやテキストメッセージとともに記録します。

<a name="testing-mail-notifications"></a>
<!-- ### Mail notifications -->
### Mail notifications

<!-- To check the email a user receives, read the rendered email from `Mail`, or call `Mailable` for the mailable that built it. `Mail` is `nil` when the user received no email: -->
ユーザーが受信するメールを確認するには、`Mail`からレンダリング済みのメールを読み取るか、`Mailable`を呼び出してメールを生成したMailableを取得します。ユーザーがメールを受信していない場合、`Mail`は`nil`になります。

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	if paid.Mail == nil {
		return false
	}
	email, ok := paid.Mailable[mails.InvoicePaidEmail]()

	return ok &&
		paid.Mail.Subject == fmt.Sprintf("Invoice #%d is paid", invoice.ID) &&
		email.Name == customer.Name
})
```

<a name="testing-sms-notifications"></a>
<!-- ### SMS notifications -->
### SMS notifications

<!-- To check a text message, call `Message` with the `sms.Text` type. The user needs a phone number in your test, or Laravel skips the text and `Message` returns `false`: -->
テキストメッセージを確認するには、`sms.Text`型を指定して`Message`を呼び出します。テストではユーザーに電話番号が必要です。電話番号がない場合、Laravelはテキストメッセージをスキップし、`Message`は`false`を返します。

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	text, ok := paid.Message[sms.Text]()

	return ok && strings.Contains(text.Body, "Thanks!")
})
```

<a name="testing-slack-notifications"></a>
<!-- ### Slack notifications -->
### Slack notifications

<!-- To check a Slack message, call `Message` with the `slack.Message` type, then read its `Text` or `Blocks`. Here, `team` is a `models.Team` with a `SlackChannelID`: -->
Slackメッセージを確認するには、`slack.Message`型を指定して`Message`を呼び出し、`Text`または`Blocks`を読み取ります。ここでは、`team`は`SlackChannelID`を持つ`models.Team`です。

```go
sent.AssertSentTo(&team, func(paid notificationtest.Sent[notifications.TeamInvoicePaid]) bool {
	message, ok := paid.Message[slack.Message]()

	return ok && strings.Contains(string(message.Text), fmt.Sprintf("Invoice #%d", invoice.ID))
})
```

<!-- To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the body of the request to `slack.com/api/chat.postMessage`. -->
Slackが受信するJSONを確認するには、通知の代わりに[HTTP client](http-client.md#testing)をフェイクに置き換え、`slack.com/api/chat.postMessage`へのリクエストの本文を読み取ります。

<!-- To test an action, you may call its `Handle` method with an `Interaction` of your own. A `slacktest.Fake` records the action's response in place of sending it to Slack, and sets the response's `Response` field to `slack.Replied`, `slack.Updated`, or `slack.Deleted`. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
アクションをテストするには、独自の`Interaction`を指定して`Handle`メソッドを呼び出せます。`slacktest.Fake`はアクションのレスポンスをSlackに送信する代わりに記録し、レスポンスの`Response`フィールドに`slack.Replied`、`slack.Updated`、または`slack.Deleted`を設定します。例えば、このテストは[`Refund`](#writing-actions)アクションが管理者でないユーザーを拒否することを確認します。

```go
func TestOnlyAdminsCanRefundInvoices(t *testing.T) {
	client := tests.New(t)
	posts := slacktest.New(client)

	// Create a user who isn't an admin, with the Slack ID U0123ABCDEF...

	interaction := &slack.Interaction{UserID: "U0123ABCDEF", ChannelID: "C0123ABCDEF"}

	err := actions.Refund{InvoiceID: 42}.Handle(client.Context(), interaction)
	if err != nil {
		t.Fatal(err)
	}

	posts.AssertSent(func(post slack.Post) bool {
		return post.Response == slack.Replied && post.Message.Text == "Only admins can refund invoices."
	})
}
```

<a name="testing-package-channels"></a>
<!-- ### Package channels -->
### Package channels

<!-- Package channels work the same way. Call `Message` with the message type that the package defines: -->
パッケージのチャネルも同じように動作します。パッケージが定義するメッセージ型を指定して`Message`を呼び出します。

```go
sent.AssertSentTo(&customer, func(paid notificationtest.Sent[notifications.InvoicePaid]) bool {
	message, ok := paid.Message[discord.Message]()

	return ok && strings.Contains(message.Content, fmt.Sprintf("Invoice #%d", invoice.ID))
})
```
