<!-- # SMS -->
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
<!-- ## Introduction -->
## Introduction

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `sms` package sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
SMSはメールを確認していないユーザーにも届くため、サインインコードや緊急のアラートに適しています。`sms` パッケージは、本番環境では [Telnyx](https://telnyx.com) 経由でSMSを送信し、開発環境ではログに記録します。

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
支払い済みの同じ請求書をメールとSMSで知らせるなど、複数のチャネルでユーザーに連絡する場合は、[notification](notifications.md#sms-messages)を送信してください。通知のSMS送信には、このページの設定が使われます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads its SMS configuration from these environment variables: -->
Laravelは次の環境変数からSMS設定を読み取ります。

| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `SMS_SENDER` | デフォルトの送信者 | `log` |
| `SMS_FROM` | メッセージの送信元となる電話番号、ショートコード、送信者ID | なし |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages)の送信先 | デフォルトのキュー接続とキュー |

<!-- By default, Laravel uses the `log` sender so new applications never send real text messages until you configure Telnyx. It logs each recipient at `info` and the message text at `debug`. To view message text locally without turning on debug logs everywhere, raise the `sms` package's log level: -->
Laravelはデフォルトで `log` 送信者を使用するため、Telnyxを設定するまで新しいアプリケーションが実際のSMSを送信することはありません。各宛先は `info`、メッセージ本文は `debug` レベルで記録します。すべてのログでデバッグを有効にせずにローカルで本文を確認するには、`sms` パッケージのログレベルを上げてください。

```ini
LOG_LEVEL=info,sms=debug
```

<a name="telnyx"></a>
<!-- ### Telnyx -->
### Telnyx

<!-- Create an API key in the Telnyx portal, then select the `telnyx` sender: -->
TelnyxポータルでAPIキーを作成し、`telnyx` 送信者を選択してください。

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyxにはメッセージの送信元番号が必要なため、`SMS_FROM`、`TELNYX_MESSAGING_PROFILE_ID`、または両方を設定してください。メッセージングプロファイルのみの場合、Telnyxはそのプロファイルの番号プールから番号を選びます。

<!-- `Send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `Send`. -->
`Send` はTelnyxがメッセージを受け付けると戻りますが、その後も通信事業者が配信を拒否する可能性があります。たとえば米国の通信事業者は、10DLCに登録されていない番号からのメッセージをブロックします。このような失敗は `Send` のエラーではなく、Telnyxポータルのメッセージステータスで確認できます。

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- If your application needs a second Telnyx account or messaging profile, such as separating on-call alerts from customer messages, add a named sender in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
オンコールのアラートと顧客向けメッセージを分けるなど、2つ目のTelnyxアカウントやメッセージングプロファイルが必要な場合は、`bootstrap/app.go` にあるオプションの [`Configure` function](configuration.md#changing-laravels-configuration) に名前付きの送信者を追加してください。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.SMS.Senders = map[string]config.Telnyx{
		"alerts": {
			Key:                env.String("TELNYX_ALERTS_KEY", ""),
			MessagingProfileID: "40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61",
			From:               "+15555550150",
		},
	}
}
```

<!-- A sender's `From` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when empty. Setting a number [on the message itself](#sending-messages) overrides both. -->
送信者の `From` 番号は、その送信者のメッセージで `SMS_FROM` の代わりに使われ、空の場合は `SMS_FROM` が使われます。[on the message itself](#sending-messages) のようにメッセージ自体に番号を設定すると、両方の設定より優先されます。

<!-- To send through the `alerts` sender, name it with `sms.Use`. It works with `Send` and `Queue`: -->
`alerts` 送信者で送信するには、`sms.Use` に名前を指定してください。`Send` と `Queue` の両方で使用できます。

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms.To`, then pass the request and the text to `Send`. For example, suppose your application has an `Order` [model](models.md) and a `phone` column on `users` that may be empty. This handler texts the customer when their order ships: -->
SMSを送信するには、`sms.To` に宛先の番号を渡し、続けて `Send` にリクエストと本文を渡してください。たとえば、アプリケーションに `Order` [model](models.md) があり、`users` に空の場合もある `phone` カラムがあるとします。このハンドラは、注文を発送したときに顧客へSMSを送信します。

```go
package orders

import (
	"fmt"

	"go.laravel.com/model"
	"go.laravel.com/sms"
	"go.laravel.com/web"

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

	if customer.Phone != "" {
		text := fmt.Sprintf("Order #%d has shipped.", order.ID)
		if err := sms.To(customer.Phone).Send(r, text); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- `Send` waits for the provider to accept the message. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. To send from a number other than `SMS_FROM`, call `From` before `Send`: -->
`Send` はプロバイダがメッセージを受け付けるまで待機します。[command](console.md)、ジョブ、リスナでは、`r` の代わりに受け取った `ctx` を渡します。`SMS_FROM` とは異なる番号から送信するには、`Send` の前に `From` を呼び出してください。

```go
err := sms.To("+15555550123").From("+15555550199").Send(r, "Your order shipped.")
```

<!-- Laravel validates the recipient and text before calling Telnyx, so an invalid number or empty message returns an error from `Send` right away. Messages are not automatically truncated: Telnyx splits long messages into multiple segments and bills per segment (up to 160 characters for GSM text, or 70 characters when emoji or non-GSM characters are included), so keep alerts and verification codes concise. -->
LaravelはTelnyxを呼び出す前に宛先と本文をバリデーションするため、無効な番号や空のメッセージでは `Send` がすぐにエラーを返します。メッセージは自動的には切り詰められません。Telnyxは長いメッセージを複数のセグメントに分割し、セグメントごとに課金します（GSMテキストは最大160文字、絵文字やGSM以外の文字を含む場合は最大70文字）。そのため、アラートや確認コードは簡潔にしてください。

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- Recipient phone numbers must be in E.164 format with a leading `+` and country code, such as `+15555550123`. `sms.To` strips formatting characters such as spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` is valid. -->
宛先の電話番号は、`+15555550123` のように先頭の `+` と国番号を含むE.164形式でなければなりません。`sms.To` はスペース、ダッシュ、ピリオド、括弧などの書式文字を除去するため、`+1 (555) 555-0123` も有効です。

<!-- Numbers without a country code, such as `555-0123`, fail validation because national numbers are ambiguous across countries, so store user phone numbers in E.164 format when you collect them. `sms.Normalize` returns a number in that format, or an error, so a handler that saves a user's settings may check the number and tell the user what to fix: -->
`555-0123` のように国番号のない番号は国によって曖昧になるため、バリデーションに失敗します。ユーザーの電話番号は収集時にE.164形式で保存してください。`sms.Normalize` はこの形式の番号、またはエラーを返すため、ユーザー設定を保存するハンドラで番号を確認し、修正が必要な内容をユーザーに伝えることができます。

```go
phone, err := sms.Normalize(form.Phone)
if err != nil {
	return web.Invalid(
		"phone",
		"Enter your phone number with its country code, such as +1 555 555 0123.",
	)
}
```

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Sending SMS synchronously during a request adds external network latency and ties the request's success to Telnyx availability. Call `Queue` instead to deliver messages through a [queue worker](queues.md#running-the-worker) with automatic retries on failure. Before calling `Queue`, you may delay delivery with `Delay`, or pick a specific queue with `OnQueue` and a connection with `OnConnection`: -->
リクエスト中にSMSを同期送信すると、外部ネットワークの遅延が加わり、リクエストの成否がTelnyxの可用性に依存します。代わりに `Queue` を呼び出すと、[queue worker](queues.md#running-the-worker) 経由でメッセージを配信し、失敗時に自動で再試行します。`Queue` を呼び出す前に、`Delay` で配信を遅延させたり、`OnQueue` で特定のキューを、`OnConnection` で接続を選択したりできます。

```go
err := sms.To("+15555550123").
	Delay(5*time.Minute).
	OnQueue("sms").
	Queue(r, "Your order shipped.")
```

<!-- The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
ジョブはアプリケーションキーで暗号化したメッセージを保持するため、サインインコードをキューに入れることができます。すべてのジョブと同様に、現在の [database transaction](queues.md#jobs-and-database-transactions) がコミットされるまで待機し、ロールバックされると破棄されます。すべての試行で同じ冪等性キーをTelnyxに送るため、再試行しても顧客にSMSが二重送信されることはありません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `smstest.New` installs a fake in your test's application that records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
テストスイートから実際の電話にSMSを送りたくはないでしょう。`smstest.New` はテストのアプリケーションにフェイクを設定し、送信する代わりにメッセージを記録します。各メッセージを実際の送信と同じように検査するため、無効な番号ではテストが失敗します。

```go
package feature_test

import (
	"fmt"
	"strings"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/sms"
	"go.laravel.com/smstest"

	"app/models"
	"app/tests"
)

func TestCustomersHearWhenTheirOrderShips(t *testing.T) {
	client := tests.New(t)
	texts := smstest.New(client)

	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Phone: "+15555550123"}
	if err := model.Create(client.Context(), &user); err != nil {
		t.Fatal(err)
	}

	order := models.Order{UserID: user.ID, Total: 2500}
	if err := model.Create(client.Context(), &order); err != nil {
		t.Fatal(err)
	}

	page := fmt.Sprintf("/orders/%d", order.ID)
	client.From(page).Post(page+"/ship", nil).AssertRedirectBack()

	texts.AssertSent(func(message sms.Message) bool {
		return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
	})
}
```

<!-- The fake counts `Send` as sent and `Queue` as queued, and has assertions for each: -->
フェイクは `Send` を送信済み、`Queue` をキュー投入済みとして数え、それぞれに対応するアサーションを提供します。

| メソッド | 検証内容または戻り値 |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | 送信済み、またはキュー投入済みのメッセージが `match` に一致すること |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | 正確に `count` 件のメッセージが送信、またはキュー投入されたこと |
| `AssertNothingSent()` | 送信、またはキュー投入されたメッセージがないこと |
| `Sent()`, `Queued()` | 送信済み、またはキュー投入済みの各メッセージを順番に返す |

<!-- `AssertSent` passes `match` an `sms.Message`, with `To`, `From`, and `Text` fields. `AssertQueued` passes an `sms.QueuedMessage`, which also has `Sender`, `Connection`, `Queue`, and `Delay` fields, so you may check where its job would go: -->
`AssertSent` は、`To`、`From`、`Text` フィールドを持つ `sms.Message` を `match` に渡します。`AssertQueued` は `Sender`、`Connection`、`Queue`、`Delay` フィールドも持つ `sms.QueuedMessage` を渡すため、ジョブの送信先を確認できます。

```go
texts.AssertQueued(func(message sms.QueuedMessage) bool {
	return message.Queue == "sms" && message.Delay == 5*time.Minute
})
```
