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

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `laravel::sms` module sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
テキストメッセージはメールを確認していないユーザーにも届くため、サインインコードや緊急のアラートに適しています。`laravel::sms` モジュールは、本番環境では [Telnyx](https://telnyx.com) を通じてテキストメッセージを送信し、開発環境ではログに書き込みます。

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
支払い済みの同じ請求書についてメールとテキストメッセージを送るなど、複数のチャネルでユーザーに連絡したい場合は、代わりに [notification](notifications.md#sms-messages) を送信してください。通知は、このページの設定を使用してテキストメッセージを送信します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads its SMS configuration from these environment variables: -->
Laravel は、次の環境変数から SMS の設定を読み込みます。

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) go | The default queue connection and queue |
-->
| 変数 | 設定内容 | デフォルト |
| --- | --- | --- |
| `SMS_SENDER` | デフォルトの送信者 | `log` |
| `SMS_FROM` | メッセージの送信元となる電話番号、ショートコード、または送信者ID | なし |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages) の送信先 | デフォルトのキュー接続とキュー |

<!-- The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at `info` and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, raise the level for SMS: -->
デフォルトの `log` センダーは何も送信しないため、Telnyx を選択するまで、新しいアプリケーションは誰にもテキストメッセージを送信できません。各メッセージの宛先を `info` レベルで、本文を `debug` レベルでログに記録します。入力が必要なサインインコードなど、開発中に本文を確認するには、SMS のログレベルを上げます:

```ini
LOG_LEVEL=info,laravel::sms=debug
```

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
Telnyx はメッセージの送信元番号を把握する必要があるため、`SMS_FROM`、`TELNYX_MESSAGING_PROFILE_ID`、またはその両方を設定してください。メッセージングプロファイルのみを設定した場合、Telnyx はそのプロファイルの番号プールから番号を選択します。

<!-- `send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `send`. -->
`send` は Telnyx がメッセージを受け付けると戻りますが、その後も通信事業者が配信を拒否する可能性があります。たとえば、米国の通信事業者は、10DLC に登録されていない番号からのメッセージをブロックします。こうした失敗は、`send` からのエラーではなく、Telnyx ポータルのメッセージステータスで確認できます。

<a name="adding-senders"></a>
<a name="choosing-a-sender"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- Your application may need a second Telnyx account or messaging profile, say to keep on-call alerts apart from customer messages. You may add a named sender for it in `src/app.rs`: -->
たとえばオンコール担当者へのアラートを顧客へのメッセージと分けるために、アプリケーションで 2 つ目の Telnyx アカウントやメッセージングプロファイルが必要になる場合があります。そのための名前付きセンダーを `src/app.rs` に追加できます:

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

<!-- A sender's `from` replaces `SMS_FROM` for its messages. Without one, the sender sends from `SMS_FROM`. A message that [sets its own number](#sending-messages) wins over both. -->
センダーの `from` は、そのセンダーのメッセージで `SMS_FROM` を置き換えます。設定されていない場合、センダーは `SMS_FROM` から送信します。[sets its own number](#sending-messages)メッセージは、その両方より優先されます。

<!-- To send through the `alerts` sender, name it with `sender`. It works with `send` and `queue`: -->
`alerts` センダーを通じて送信するには、`sender` でその名前を指定します。これは `send` と `queue` で使用できます:

```rust
use laravel::sms;

sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms::to`, then pass the text to `send`. Say your application has an `Order` [model](models.md), and your users table has a nullable `phone` column. This handler texts the customer when their order ships: -->
テキストメッセージを送信するには、受信者の番号を `sms::to` に渡し、本文を `send` に渡します。アプリケーションに `Order` [model](models.md) があり、users テーブルに null を許容する `phone` カラムがあるとします。このハンドラーは、注文の発送時に顧客にテキストメッセージを送信します:

```rust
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
`send` は、プロバイダーがメッセージを受け付けるまで待機します。`SMS_FROM` 以外の番号から送信するには、`sms::Message` を渡します:

```rust
use laravel::sms::{self, Message};

sms::to("+15555550123")
    .send(Message::new("Your order shipped.").from("+15555550199"))
    .await?;
```

<!-- Laravel checks the message before it sends anything, so an invalid number or an empty text fails at the `send` call, before the request reaches Telnyx. It doesn't shorten or split the text. Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short. -->
Laravel は送信前にメッセージを検証するため、番号が無効な場合やテキストが空の場合は、リクエストが Telnyx に届く前に `send` の呼び出しで失敗します。テキストの短縮や分割は行いません。Telnyx は長いメッセージを複数のパートに分割し、パートごとに課金します。メッセージは最大 160 文字まで、絵文字や GSM アルファベット以外の文字を含む場合は最大 70 文字までが 1 パートに収まるため、サインインコードやアラートは短くしてください。

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. `to` accepts a `&str`, a `String`, or a `PhoneNumber`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too. -->
宛先は、`+15555550123` のように先頭の `+` と国番号を含む E.164 形式の電話番号です。`to` は `&str`、`String`、または `PhoneNumber` を受け付けます。Laravel はスペース、ハイフン、ドット、括弧を取り除くため、`+1 (555) 555-0123` も使用できます。

<!-- A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send. -->
`555-0123` のように国番号がない番号は、同じ国内番号が多くの国に存在するため、送信に失敗します。送信時に番号を修正するのではなく、ユーザーが入力した時点で E.164 形式で保存してください。

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Waiting on Telnyx slows down the response, and a send that fails because Telnyx is briefly down fails the request too. `queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries it when the provider fails. Before you await it, you may delay the message and choose where its job goes: -->
Telnyx の応答を待つとレスポンスが遅くなり、Telnyx の一時的な停止で送信に失敗すると、リクエストも失敗します。`queue` は代わりに [queue worker](queues.md#running-the-worker) からメッセージを送信し、プロバイダーで障害が発生した場合は再試行します。await する前に、メッセージの送信を遅延させ、ジョブの送信先を選択できます:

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
ジョブはアプリケーションキーで暗号化されたメッセージを保持するため、サインインコードをキューに入れることができます。他のすべてのジョブと同様に、現在の [database transaction](queues.md#database-transactions) がコミットされるまで待機し、ロールバックされると破棄されます。毎回の試行で同じ冪等性キーを Telnyx に送信するため、再試行しても顧客に SMS が二重に送信されることはありません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `sms::fake()` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
テストスイートから実際の電話に SMS を送信することは避けたいものです。`sms::fake()` はメッセージを送信する代わりに記録し、実際の送信時と同じように各メッセージを検証するため、無効な番号であればテストは引き続き失敗します:

```rust
use laravel::model::create;
use laravel::sms;
use laravel::testing::prelude::*;

#[laravel::test]
async fn customers_hear_when_their_order_ships(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password", phone: "+15555550123" }).await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let sms = sms::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    sms.assert_sent_where(|message| message.to() == "+15555550123" && message.text().contains("has shipped"));

    Ok(())
}
```

<!-- The fake counts `send` as sent and `queue` as queued, and has assertions for each: -->
フェイクは `send` を送信済み、`queue` をキューに追加済みとして数え、それぞれに対応するアサーションを提供します:

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | A sent, or queued, message matches the predicate |
| `assert_sent_times(count)`, `assert_queued_times(count)` | Exactly `count` messages were sent, or queued |
| `assert_nothing_sent()` | No message was sent or queued |
| `sent()`, `queued()` | Each sent, or queued, message, in order |
-->
| メソッド | アサート内容または戻り値 |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | 送信済み、またはキューに登録済みのメッセージが述語に一致する |
| `assert_sent_times(count)`, `assert_queued_times(count)` | 送信された、またはキューに追加されたメッセージがちょうど`count`件である |
| `assert_nothing_sent()` | メッセージが送信もキューへの追加もされていない |
| `sent()`, `queued()` | 送信済み、またはキューに追加済みの各メッセージ（順番どおり） |

<!-- The predicate receives the message, with `to()`, `from()`, and `text()`. A queued message also has `connection()`, `queue()`, and `delay()`, so you may check where its job would go: -->
述語は、`to()`、`from()`、`text()`を持つメッセージを受け取ります。キューに入れられたメッセージには`connection()`、`queue()`、`delay()`もあるため、そのジョブの送信先を確認できます:

```rust
sms.assert_queued_where(|message| message.queue() == "sms" && message.delay() == 5.minutes());
```
