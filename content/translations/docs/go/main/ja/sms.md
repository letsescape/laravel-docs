<!-- # SMS -->
# SMS

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Telnyx](#telnyx)
    - [Adding senders](#adding-senders)
- [Sending messages](#sending-messages)
    - [Phone numbers](#phone-numbers)
    - [Queueing messages](#queueing-messages)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
テキストメッセージはメールを確認していないユーザーにも届くため、サインインコードや緊急のアラートに適しています。`sms`パッケージは、本番環境では[Telnyx](https://telnyx.com)を通じてテキストメッセージを送信し、開発環境ではログに書き込みます。

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
支払い済みの同じ請求書についてメールとテキストメッセージを送る場合など、複数のチャネルでユーザーに連絡したいときは、代わりに[notification](notifications.md#sms-messages)を送信してください。通知のテキストメッセージは、このページの設定を使用して送信されます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application should text real phones in production but not on your machine, so Laravel reads its SMS settings from environment variables. Set these variables in `.env`, and Laravel reads them into `cfg.SMS`: -->
アプリケーションは本番環境では実際の電話にテキストメッセージを送信し、手元のマシンでは送信しないようにする必要があるため、LaravelはSMSの設定を環境変数から読み込みます。`.env`でこれらの変数を設定すると、Laravelがそれらを`cfg.SMS`に読み込みます：

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) and [notifications' texts](notifications.md#queueing-notifications) go | The queue's default connection, and that connection's default queue |
-->
| 変数 | 設定項目 | デフォルト |
| --- | --- | --- |
| `SMS_SENDER` | デフォルトの送信元 | `log` |
| `SMS_FROM` | メッセージの送信元となる電話番号、ショートコード、または送信者ID | なし |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages) と [notifications' texts](notifications.md#queueing-notifications) の送信先 | キューのデフォルト接続、およびその接続のデフォルトキュー |

<!-- The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at the `info` level and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, set `LOG_LEVEL=debug`. -->
デフォルトの `log` センダーは何も送信しないため、新しいアプリケーションでは Telnyx を選択するまで誰にもテキストメッセージを送信できません。各メッセージの宛先を `info` レベルで、本文を `debug` レベルでログに記録します。開発中に、入力が必要なサインインコードなどの本文を読むには、`LOG_LEVEL=debug` を設定してください。

<a name="telnyx"></a>
<!-- ### Telnyx -->
### Telnyx

<!-- Create an API key in the Telnyx portal, then select the `telnyx` sender: -->
Telnyx ポータルで API キーを作成し、`telnyx` センダーを選択します:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyx はメッセージの送信元番号を把握する必要があるため、`SMS_FROM`、`TELNYX_MESSAGING_PROFILE_ID`、またはその両方を設定してください。メッセージングプロファイルのみを指定した場合、Telnyx はそのプロファイルの番号プールから番号を選択します。

<!-- `Send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `Send`. -->
`Send` は Telnyx がメッセージを受け付けると戻りますが、その後も通信事業者が配信を拒否する可能性があります。たとえば、米国の通信事業者は、10DLC に登録されていない番号からのメッセージをブロックします。こうした失敗は、`Send` からのエラーではなく、Telnyx ポータルのメッセージのステータスで確認できます。

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- Your application may need a second Telnyx account or messaging profile, such as one that keeps on-call alerts apart from customer messages. You may add a named sender for it in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
アプリケーションでは、オンコールアラートを顧客向けメッセージと分ける場合などに、2 つ目の Telnyx アカウントやメッセージングプロファイルが必要になることがあります。そのための名前付きセンダーを、`bootstrap/app.go` にあるオプションの [`Configure` function](configuration.md#changing-laravels-configuration) に追加できます:

```go
// bootstrap/app.go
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

<!-- A sender's `From` replaces `SMS_FROM` for its messages. A sender without a `From` sends from `SMS_FROM`. When a message [sets its own number](#sending-messages), Laravel uses that number instead of either one. -->
センダーの `From` は、そのセンダーのメッセージで `SMS_FROM` の代わりに使用されます。`From` がないセンダーは、`SMS_FROM` から送信します。メッセージが [sets its own number](#sending-messages) 場合、Laravel はそのどちらでもなく、メッセージの番号を使用します。

<!-- To send through the `alerts` sender, name it with `sms.Use`, which works with both `Send` and `Queue`: -->
`alerts` センダーを通じて送信するには、`sms.Use` でその名前を指定します。これは `Send` と `Queue` の両方で使用できます:

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<!-- A [notification's](notifications.md#sms-messages) text names the sender in its `Sender` field, as in `sms.Text{Body: body, Sender: "alerts"}`. Naming a sender that doesn't exist panics, because a misspelled name is a mistake in your code rather than in the request. -->
[notification's](notifications.md#sms-messages) のテキストメッセージでは、`sms.Text{Body: body, Sender: "alerts"}` のように `Sender` フィールドでセンダーの名前を指定します。存在しないセンダーの名前を指定するとパニックが発生します。名前のスペルミスは、リクエストではなくコードの誤りだからです。

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms.To`, then pass the request and the text to `Send`. For example, suppose your application has an `Order` [model](models.md), and your users table has a `phone` column that may be empty. This handler texts the customer when their order ships: -->
テキストメッセージを送信するには、受信者の番号を`sms.To`に渡し、続いてリクエストと本文を`Send`に渡します。たとえば、アプリケーションに`Order` [model](models.md)があり、usersテーブルに空の場合もある`phone`カラムがあるとします。このハンドラーは、注文が発送されたときに顧客にテキストメッセージを送信します。

```go
package orders

import (
	"fmt"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/web"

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
		if err := sms.To(customer.Phone).Send(r, fmt.Sprintf("Order #%d has shipped.", order.ID)); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- `Send` waits for the provider to accept the message. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. To send from a number other than `SMS_FROM`, call `From` first: -->
`Send`は、プロバイダーがメッセージを受け付けるまで待機します。[command](console.md)、ジョブ、リスナーは、受け取った`ctx`を`r`の代わりに渡します。`SMS_FROM`以外の番号から送信するには、先に`From`を呼び出します。

```go
err := sms.To("+15555550123").From("+15555550199").Send(r, "Your order shipped.")
```

<!-- Laravel checks the message before it sends anything, so an invalid number or an empty text returns an error from `Send` before the request reaches Telnyx. Laravel doesn't shorten or split the text. Instead, Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 characters when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short. -->
Laravelは送信前にメッセージをチェックするため、番号が無効な場合や本文が空の場合は、リクエストがTelnyxに届く前に`Send`がエラーを返します。Laravelは本文を短縮したり分割したりしません。代わりに、Telnyxが長いメッセージを複数のパートに分割し、パートごとに課金します。メッセージは最大160文字まで、絵文字やGSMアルファベットに含まれない文字がある場合は最大70文字までが1つのパートに収まるので、サインインコードやアラートは短くしてください。

<!-- When your application [exports traces](tracing.md), each send is an `sms.send` span inside the span of the request, command, or job that sends it. The span names the sender and the message's ID, but never the number or the text, so sign-in codes stay out of your traces. -->
アプリケーションが[exports traces](tracing.md)場合、各送信は、その送信を行うリクエスト、コマンド、ジョブのスパン内の`sms.send`スパンになります。このスパンには送信者とメッセージIDが記録されますが、番号や本文は一切記録されないため、サインインコードがトレースに含まれることはありません。

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too. -->
受信者には、`+15555550123`のように、先頭の`+`と国番号を含むE.164形式の電話番号を指定します。Laravelはスペース、ハイフン、ドット、丸括弧を取り除くため、`+1 (555) 555-0123`も使用できます。

<!-- A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send. `sms.Normalize` returns a number in that form, or an error, so a handler that saves a user's settings may check the number and show the user what to fix: -->
`555-0123`のように国番号のない番号では、同じ国内番号が多くの国に存在するため、送信に失敗します。送信時に番号を修正するのではなく、ユーザーが入力した時点でE.164形式で保存してください。`sms.Normalize`はその形式の番号、またはエラーを返すため、ユーザー設定を保存するハンドラーで番号をチェックし、修正が必要な箇所をユーザーに示すことができます。

```go
phone, err := sms.Normalize(r.String("phone"))
if err != nil {
	return web.Invalid("phone", "Enter your phone number with its country code, such as +1 555 555 0123.")
}
```

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Waiting on Telnyx slows down the response, and when Telnyx is briefly down, the request fails too. `Queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries the message when the provider fails. Before you call `Queue`, you may delay the message with `Delay`, and choose where its job goes with `OnConnection` and `OnQueue`: -->
Telnyxからの応答を待つとレスポンスが遅くなり、Telnyxが一時的に停止している場合はリクエストも失敗します。`Queue`は代わりに[queue worker](queues.md#running-the-worker)からメッセージを送信し、プロバイダーで障害が発生した場合は送信を再試行します。`Queue`を呼び出す前に、`Delay`でメッセージの送信を遅延させ、`OnConnection`と`OnQueue`でジョブの送信先を選択できます。

```go
err := sms.To("+15555550123").
	Delay(5*time.Minute).
	OnQueue("sms").
	Queue(r, "Your order shipped.")
```

<!-- The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. The job tries three times, ten seconds and then a minute apart. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. When Telnyx refuses the message for good, such as for a number it can't text, the job fails without another try. -->
ジョブはアプリケーションキーで暗号化したメッセージを保持するため、サインインコードをキューに入れることができます。他のすべてのジョブと同様に、現在の[database transaction](queues.md#jobs-and-database-transactions)がコミットされるまで待機し、ロールバックされた場合は破棄されます。ジョブは、最初は10秒、次は1分の間隔を空けて、3回試行します。どの試行でも同じ冪等性キーをTelnyxに送信するため、再試行によって顧客にテキストメッセージが二重に送られることはありません。テキストメッセージを送信できない番号などの理由でTelnyxがメッセージを恒久的に拒否した場合、ジョブは再試行せずに失敗します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. An `smstest.Fake` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test. Build the client, then pass it to `smstest.New`, which installs the fake in the client's application: -->
テストスイートから実際の電話に SMS を送信したくはないでしょう。`smstest.Fake` はメッセージを送信せずに記録し、実際に送信する場合と同じように各メッセージを検証するため、無効な番号を指定するとテストは失敗します。クライアントを作成してから `smstest.New` に渡すと、クライアントのアプリケーションにフェイクが組み込まれます:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/smstest"

	"app/tests"
)

func TestCustomersHearWhenTheirOrderShips(t *testing.T) {
	client := tests.New(t)
	texts := smstest.New(client)

	// Create the customer and their order...

	client.Post("/orders/1/ship", nil).AssertRedirect("/orders")

	texts.AssertSent(func(message sms.Message) bool {
		return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
	})
}
```

<!-- The fake counts `Send` as sent and `Queue` as queued, and has assertions for each: -->
フェイクは `Send` を送信済み、`Queue` をキュー登録済みとしてカウントし、それぞれに対応するアサーションを提供します:

<!--
| Method | Checks or returns |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | A sent, or queued, message matches `match` |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | Exactly `count` messages were sent, or queued |
| `AssertNothingSent()` | No message was sent or queued |
| `Sent()`, `Queued()` | Each sent, or queued, message, in order |
-->
| メソッド | 確認内容または戻り値 |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | 送信済み、またはキューに入れられたメッセージが `match` に一致する |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | 送信された、またはキューに追加されたメッセージがちょうど `count` 件である |
| `AssertNothingSent()` | メッセージが送信されておらず、キューにも追加されていない |
| `Sent()`, `Queued()` | 送信済み、またはキューに登録済みの各メッセージを順番に |

<!-- An `sms.Message` has `To`, `From`, and `Text` fields. A queued message is an `sms.QueuedMessage`, which also has `Sender`, `Connection`, `Queue`, and `Delay` fields, so you may check where its job would go. A message queued inside a transaction is recorded once the transaction commits: -->
`sms.Message`には`To`、`From`、`Text`フィールドがあります。キューに入れられたメッセージは`sms.QueuedMessage`であり、`Sender`、`Connection`、`Queue`、`Delay`フィールドもあるため、そのジョブの送信先を確認できます。トランザクション内でキューに入れられたメッセージは、トランザクションがコミットされると記録されます:

```go
texts.AssertQueued(func(message sms.QueuedMessage) bool {
	return message.Queue == "sms" && message.Delay == 5*time.Minute
})
```

<!-- A [queued notification](notifications.md#queueing-notifications)'s text counts as sent, because tests run the notification's job on the `sync` queue. To check that a notification was queued, use the [notification fake](notifications.md#testing). -->
テストでは通知のジョブが`sync`キューで実行されるため、[queued notification](notifications.md#queueing-notifications)のテキストは送信済みとして扱われます。通知がキューに入れられたことを確認するには、[notification fake](notifications.md#testing)を使用します。
