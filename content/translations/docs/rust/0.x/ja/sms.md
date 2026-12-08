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

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `laravel::sms` module sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
SMSはメールを確認していないユーザーにも届くため、サインインコードや緊急通知に適しています。`laravel::sms` モジュールは本番環境では [Telnyx](https://telnyx.com) 経由でSMSを送信し、開発環境ではログに書き込みます。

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

<!-- By default, Laravel uses the `log` sender so new applications never send real text messages until you configure Telnyx. It logs each recipient at `info` and the message body at `debug`. To view message bodies locally, such as sign-in codes during development, raise the log level for SMS: -->
Laravelはデフォルトで `log` 送信者を使用するため、新しいアプリケーションはTelnyxを設定するまで実際のSMSを送信しません。各受信者を `info`、メッセージ本文を `debug` レベルで記録します。開発中のサインインコードなど、ローカルで本文を確認するには、SMSのログレベルを調整してください。

```ini
LOG_LEVEL=info,laravel::sms=debug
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

<!-- `send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `send`. -->
`send` はTelnyxがメッセージを受け付けると戻りますが、通信事業者が配信を拒否する場合もあります。たとえば米国の通信事業者は、10DLCに登録されていない番号からのメッセージをブロックします。これらの失敗は `send` のエラーではなく、Telnyxポータルのメッセージステータスで確認できます。

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- If your application needs a second Telnyx account or messaging profile, such as separating on-call alerts from customer messages, register a named sender in `src/app.rs`: -->
オンコール通知と顧客向けメッセージを分離するなど、2つ目のTelnyxアカウントやメッセージングプロファイルが必要な場合は、`src/app.rs` に名前付き送信者を登録してください。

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

<!-- A sender's `from` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when unset. Setting a number [on the message itself](#sending-messages) overrides both. -->
送信者の `from` 番号は、そのメッセージでは `SMS_FROM` に優先し、未設定なら `SMS_FROM` が使われます。[on the message itself](#sending-messages)に設定した番号は、両方より優先されます。

<!-- To send through the `alerts` sender, name it with `sender`. It works with `send` and `queue`: -->
`alerts` 送信者を使うには、`sender` で名前を指定してください。`send` と `queue` の両方で使えます。

```rust
use laravel::sms;

sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms::to` and the body to `send`. For example, suppose your application has an `Order` [model](models.md) and a nullable `phone` column on `users`: -->
SMSを送信するには、受信者の番号を `sms::to` に、本文を `send` に渡してください。たとえば、アプリケーションに `Order` [model](models.md)と、`users` のnull許容 `phone` カラムがあるとします。

```rust
use laravel::prelude::*;
use laravel::sms;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(id).await?;
    let customer = User::find_or_fail(order.user_id).await?;

    // Ship the order...

    if let Some(phone) = &customer.phone {
        sms::to(phone).send(format!("Order #{} has shipped.", order.id)).await?;
    }

    Ok(Redirect::back())
}
```

<!-- `send` waits for the provider to accept the message. To send from a number other than `SMS_FROM`, pass an `sms::Message`: -->
`send` はプロバイダーがメッセージを受け付けるまで待機します。`SMS_FROM` 以外の番号から送信するには、`sms::Message` を渡してください。

```rust
use laravel::sms::{self, Message};

sms::to("+15555550123")
    .send(Message::new("Your order shipped.").from("+15555550199"))
    .await?;
```

<!-- Laravel validates the recipient and body before calling Telnyx, so an invalid number or empty message fails immediately at the `send` call. Messages are not automatically truncated: Telnyx splits long messages into multiple segments and bills per segment (up to 160 characters for GSM text, or 70 characters when emoji or non-GSM characters are included), so keep alerts and verification codes concise. -->
LaravelはTelnyxを呼び出す前に受信者と本文を検証するため、不正な番号や空のメッセージは `send` 呼び出し時に即座に失敗します。メッセージは自動的に切り詰められません。Telnyxは長いメッセージを複数のセグメントに分割し、セグメント単位で課金します（GSM文字は最大160文字、絵文字や非GSM文字を含む場合は70文字）。そのため、通知や確認コードは簡潔にしてください。

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- Recipient phone numbers must be in E.164 format with a leading `+` and country code, such as `+15555550123`. `sms::to` accepts `&str`, `String`, or `PhoneNumber` and strips formatting characters such as spaces, dashes, dots, and parentheses (so `+1 (555) 555-0123` is valid). -->
受信者の電話番号は、`+15555550123` のように先頭の `+` と国番号を含むE.164形式で指定します。`sms::to` は `&str`、`String`、`PhoneNumber` を受け付け、空白、ハイフン、ドット、括弧などの書式文字を除去します（そのため `+1 (555) 555-0123` も有効です）。

<!-- Numbers without a country code (such as `555-0123`) fail validation because national numbers are ambiguous across countries, so store user phone numbers in E.164 format when collected. -->
国番号のない番号（`555-0123` など）は国ごとに解釈が曖昧になるため、バリデーションに失敗します。ユーザーの電話番号は取得時にE.164形式で保存してください。

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Sending SMS synchronously during a request adds external network latency and ties the request's success to Telnyx availability. Call `queue` instead to deliver messages through a [queue worker](queues.md#running-the-worker) with automatic retries on failure. Before awaiting, you may delay delivery or pick a specific queue: -->
リクエスト中にSMSを同期送信すると、外部ネットワークの遅延が加わり、リクエストの成功がTelnyxの可用性に依存します。`queue` を呼び出すと、失敗時に自動再試行する[queue worker](queues.md#running-the-worker)を通じてメッセージを配信できます。awaitする前に、配信を遅延させたり特定のキューを選択したりできます。

```rust
use laravel::sms;
use laravel::time::ToSpan;

sms::to("+15555550123")
    .queue("Your order shipped.")
    .delay(5.minutes())
    .on_queue("sms")
    .await?;
```

<!-- The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
ジョブはアプリケーションキーで暗号化したメッセージを保持するため、サインインコードもキューに入れられます。他のジョブと同様、現在の[database transaction](queues.md#database-transactions)がコミットされるまで待機し、ロールバックされると破棄されます。各試行で同じ冪等性キーをTelnyxに送るため、再試行によって顧客に二重送信されることはありません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `sms::fake()` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
テストスイートから実際の電話にSMSを送信すべきではありません。`sms::fake()` は送信の代わりにメッセージを記録し、実際の送信と同様に検証するため、不正な番号は引き続きテストを失敗させます。

```rust
use laravel::model::create;
use laravel::sms;
use laravel::testing::prelude::*;

#[laravel::test]
async fn customers_hear_when_their_order_ships(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
        phone: "+15555550123",
    })
    .await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let sms = sms::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    sms.assert_sent_where(|message| {
        message.to() == "+15555550123" && message.text().contains("has shipped")
    });

    Ok(())
}
```

<!-- The fake counts `send` as sent and `queue` as queued, and has assertions for each: -->
fakeは `send` を送信済み、`queue` をキュー登録済みとして数え、それぞれのアサーションを提供します。

| メソッド | 検証内容または戻り値 |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | 送信済みまたはキュー登録済みメッセージが条件に一致する |
| `assert_sent_times(count)`, `assert_queued_times(count)` | 正確に `count` 件のメッセージが送信またはキュー登録された |
| `assert_nothing_sent()` | 送信またはキュー登録されたメッセージがない |
| `sent()`, `queued()` | 送信済みまたはキュー登録済みの各メッセージを順番に返す |

<!-- The predicate receives the message, with `to()`, `from()`, and `text()`. A queued message also has `connection()`, `queue()`, and `delay()`, so you may check where its job would go: -->
条件関数は `to()`、`from()`、`text()` を持つメッセージを受け取ります。キュー登録済みのメッセージには `connection()`、`queue()`、`delay()` もあり、ジョブの送信先を確認できます。

```rust
sms.assert_queued_where(|message| message.queue() == "sms" && message.delay() == 5.minutes());
```
