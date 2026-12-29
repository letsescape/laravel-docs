<!-- # Notifications -->
# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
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
顧客が請求書の支払いを済ませたとき、メールやテキストメッセージを送り、顧客のチームの Slack チャンネルに支払いについて投稿することがあります。通知では、そのイベントを一度定義し、チャンネルごとにメッセージを作成します。Laravel は、それらのメッセージを指定したすべてのユーザーやチームに配信します。

<!-- Laravel delivers notifications over [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications), and [package channels](#package-channels) like Discord. The first half of this guide covers what every notification has in common. The sections after it cover each channel's setup and messages, so you may read only the ones you use. -->
Laravelは、[email](#mail-notifications)、[SMS](#sms-notifications)、[Slack](#slack-notifications)、およびDiscordなどの[package channels](#package-channels)を通じて通知を配信します。このガイドの前半では、すべての通知に共通する内容を説明します。その後のセクションでは、各チャネルの設定とメッセージについて説明するため、使用するチャネルのセクションだけを読むことができます。

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (for example, an order receipt), send a [mailable](mail.md) directly. -->
通知は短く、情報を伝える内容にしてください。独自のレイアウトや添付ファイルを持つメール（注文の領収書など）を1通送る場合は、[mailable](mail.md) を直接送信してください。

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- Each notification is a struct holding the data its messages need, paired with an `impl` block annotated with `#[notification]`. Define a `mail`, `sms`, or `slack` method for each channel the notification supports, typically in a module like `src/notifications.rs`. -->
各通知は、メッセージに必要なデータを保持する構造体と、`#[notification]` アノテーションを付けた `impl` ブロックの組み合わせです。通知が対応するチャンネルごとに、`mail`、`sms`、または `slack` メソッドを定義します。通常は `src/notifications.rs` のようなモジュールに定義します。

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid: -->
たとえば、アプリケーションに`Invoice`の[model](models.md)と`InvoicePaidEmail`の[mailable](#mail-notifications)があるとします。次の通知は、請求書が支払われたときにユーザーに知らせます。

```rust
use laravel::mail::Mailable;
use laravel::notification;

use crate::mail::InvoicePaidEmail;

pub struct InvoicePaid {
    pub invoice: Invoice,
}

#[notification]
impl InvoicePaid {
    fn mail(&self, user: &User) -> impl Mailable {
        InvoicePaidEmail { name: user.name.clone(), invoice_id: self.invoice.id }
    }

    fn sms(&self, _user: &User) -> String {
        format!("Invoice #{} is paid. Thanks!", self.invoice.id)
    }
}
```

<!-- Each method's second argument is the notifiable that receives the message, here a `&User`. Every method in one `impl` takes the same notifiable type. To send the notification to teams too, write a second `#[notification]` impl whose methods take `&Team`, as the [Slack example](#slack-notifications) does. -->
各メソッドの第2引数は、メッセージを受け取る通知先です。ここでは`&User`です。1つの`impl`内のすべてのメソッドは、同じ通知先の型を受け取ります。チームにも通知を送るには、[Slack example](#slack-notifications)と同様に、`&Team`を受け取るメソッドを持つ2つ目の`#[notification]` implを記述します。

<!-- Channel methods are synchronous, so load any related models or data you need before sending the notification. Because Laravel calls these methods in the handler or job that dispatches the notification, route URLs, configuration, and [context values](context.md) are available directly. If a channel method can fail (for example, when generating a route URL), return a `laravel::Result` instead; any error aborts the send before any messages are delivered. -->
チャンネルのメソッドは同期的に実行されるため、必要な関連モデルやデータは通知を送信する前に読み込んでください。Laravel は通知を送出するハンドラーやジョブの中でこれらのメソッドを呼び出すため、ルート URL、設定、[context values](context.md) を直接利用できます。チャンネルのメソッドが失敗する可能性がある場合（ルート URL を生成する場合など）は、代わりに `laravel::Result` を返してください。エラーが発生すると、メッセージが1件も配信される前に送信が中止されます。

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification: `InvoicePaid { invoice: invoice.clone() }`. -->
通知は [mailable](mail.md#writing-mailables) と同様に自身のデータを所有するため、[fake](#testing) はテスト用にそのデータを保持できます。送信後も値が必要な場合は、その値をクローンして通知に渡してください：`InvoicePaid { invoice: invoice.clone() }`。

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, like `User` or `Team`. For each channel it supports, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to provide its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table has a nullable `phone` column: -->
通知先は、`User`や`Team`のように通知を受け取る型です。対応するチャネルごとに`ReceivesMail`、`ReceivesSms`、または`ReceivesSlack`を実装して、メールアドレス、電話番号、または[Slack route](#routing-slack-notifications)を提供します。usersテーブルにnullを許容する`phone`カラムがあるとします。

```rust
use laravel::mail::Address;
use laravel::notification::{ReceivesMail, ReceivesSms};
use laravel::sms::PhoneNumber;

impl ReceivesMail for User {
    fn mail_address(&self) -> Option<Address> {
        Some(Address::new(&self.email).with_name(&self.name))
    }
}

impl ReceivesSms for User {
    fn sms_number(&self) -> Option<PhoneNumber> {
        self.phone.as_deref().map(PhoneNumber::new)
    }
}
```

<!-- When one of these methods returns `None`, the send skips that channel for that notifiable without an error. A user who signed up without a phone number still gets the email. -->
これらのメソッドのいずれかが`None`を返すと、送信処理はエラーを出さずに、その通知先の該当チャンネルをスキップします。電話番号を登録せずにサインアップしたユーザーにも、メールは届きます。

<!-- A notifiable needs an implementation for every channel its notifications build. Sending `InvoicePaid` to a type without `ReceivesSms` doesn't compile. -->
通知先は、通知がメッセージを作るすべてのチャネルを実装する必要があります。`ReceivesSms` のない型へ `InvoicePaid` を送信するコードはコンパイルできません。

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, specify its recipients with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer: -->
通知を送信するには、`notification::to` で宛先を指定し、`queue` または `send` を呼び出します。ほとんどのハンドラーでは、HTTP レスポンスが外部プロバイダを待たないよう [queue](#queueing-notifications) を使うことを推奨します。次のハンドラーは請求書を決済し、顧客へ通知します。

```rust
use laravel::notification;
use laravel::prelude::*;

use crate::models::Invoice;
use crate::notifications::InvoicePaid;

pub async fn pay(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let invoice = Invoice::query()
        .with(Invoice::user)
        .find_or_fail(id)
        .await?;

    // Charge the invoice...

    notification::to(&invoice.user)
        .queue(InvoicePaid { invoice: invoice.clone() })
        .await?;

    Ok(Redirect::back())
}
```

<!-- `send` delivers messages immediately and waits for each provider to accept them. `to` accepts a reference to a single notifiable, a slice or `Vec` of notifiables, a `Vec` of references, an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), or a loaded [relationship](model-relationships.md#eager-loading) like `&invoice.user` or `&team.members`. To notify multiple teams at once: -->
`send` はメッセージを即座に配信し、各プロバイダーが受け付けるまで待機します。`to` は、単一の通知先への参照、通知先のスライスまたは `Vec`、参照の `Vec`、[`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)、あるいは `&invoice.user` や `&team.members` のような読み込み済みの [relationship](model-relationships.md#eager-loading) を受け取ります。複数のチームに一度に通知するには、次のようにします。

```rust
let teams = Team::all().await?;

notification::to(&teams).send(WeeklySummary { report }).await?;
```

<!-- When a single notification implements `#[notification]` for more than one notifiable type, Rust can't infer the target type from `&Vec<T>`, `&Authenticated<T>`, or a loaded relationship wrapper. In that case, pass a slice or dereference the wrapper instead: -->
一つの通知が複数の通知先の型に `#[notification]` を実装すると、Rust は `&Vec<T>`、`&Authenticated<T>`、読み込み済みリレーションのラッパーから対象の型を推論できません。その場合はスライスを渡すか、ラッパーを逆参照してください。

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. Before you await `queue`, you may delay the messages and choose the queue their jobs go to: -->
`queue` は [queue worker](queues.md#running-the-worker) からメッセージを送信し、プロバイダが失敗すると各メッセージを再試行します。通知をキューに入れる前にワーカーを起動してください。`queue` を await する前に、送信を遅らせたりジョブのキューを指定したりできます。

```rust
use laravel::time::ToSpan;

notification::to(&user)
    .queue(InvoicePaid { invoice })
    .delay(5.minutes())
    .on_queue("notifications")
    .await?;
```

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue`は、[queued mail](mail.md#queueing-mail)と同様に、通知先とチャネルの組み合わせごとに1つのジョブをディスパッチします。ユーザーが3人でチャネルが2つの場合、ジョブは6つになり、テキストメッセージの送信に失敗した場合はそのメッセージだけが再試行され、メールは再試行されません。

<!-- Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail). -->
`on_connection`と`on_queue`がない場合、メールジョブは`MAIL_QUEUE_CONNECTION`と`MAIL_QUEUE`を使用し、テキストメッセージジョブは`SMS_QUEUE_CONNECTION`と`SMS_QUEUE`を使用します。Slackとパッケージチャネルのジョブはデフォルトの接続とキューを使用します。メールジョブは[`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail)にも従います。

<!-- If you queue a notification inside a [database transaction](database.md#transactions), Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved. -->
[database transaction](database.md#transactions) 内で通知をキューに入れた場合、Laravel はコミットまでジョブの投入を待ちます。ロールバックされた場合は通知を破棄するため、保存されていない変更をユーザーへ知らせることはありません。

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, a notification is delivered on every channel defined in its `#[notification]` block. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. To control delivery per recipient, add a `channels` method to your notification. For example, suppose your users table has an `sms_alerts` column configured on a settings page: -->
デフォルトでは、`#[notification]` ブロックに定義されたすべてのチャネルへ配信します。ただし、ユーザーに特定チャネルの受信を選択させたり、通知データに応じてチャネルを決めたりする場合もあります。宛先ごとに配信を制御するには、通知に `channels` メソッドを追加します。例えば、設定ページで変更できる `sms_alerts` カラムがユーザーテーブルにあるとします。

```rust
use laravel::notification;
use laravel::notification::{Mail, Selected, Sms};

#[notification]
impl InvoicePaid {
    // `mail` and `sms` as before...

    fn channels(&self, user: &User, channels: &mut Selected<Self, User>) {
        channels.add(Mail);

        if user.sms_alerts && self.invoice.total >= 10_000 {
            channels.add(Sms);
        }
    }
}
```

<!-- `channels` runs once for each notifiable, before Laravel builds any message. It can't wait or fail, so it can't query the database. Load what it needs onto the notifiable or the notification before you send. -->
`channels` は Laravel がメッセージを作る前に、通知先ごとに一度実行されます。待機や失敗ができないため、データベースへの問い合わせもできません。必要なデータは送信前に通知先や通知へ読み込んでください。

<a name="mail-notifications"></a>
<!-- ## Mail notifications -->
## Mail notifications

<!-- Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `mail` method returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
通知メールは、[Mail](mail.md#configuration)ガイドで設定したメーラーを通じて送信されます。`mail`メソッドは、1つの通知先が受け取るメールを返します。これは派生Mailable、メッセージを自分で構築するMailable（[builds its message itself](mail.md#building-the-message-yourself)）、または`Message`のいずれかです。`InvoicePaidEmail`は派生Mailableで、`name`と`invoice_id`を使って`resources/views/mail/invoice-paid-email.html`をレンダリングします。

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Invoice #{invoice_id} is paid")]
pub struct InvoicePaidEmail {
    pub name: String,
    pub invoice_id: i64,
}
```

<!-- Laravel automatically attaches the notifiable's email address as the recipient, so the mailable does not need to specify `to`. To learn more about views, subjects, and attachments, see [writing mailables](mail.md#writing-mailables). -->
Laravelは通知先のメールアドレスを宛先として自動的に追加するため、Mailableで`to`を指定する必要はありません。ビュー、件名、添付ファイルの詳細については、[writing mailables](mail.md#writing-mailables)を参照してください。

<a name="sms-notifications"></a>
<!-- ## SMS notifications -->
## SMS notifications

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
テキストメッセージはメールを確認していないユーザーにも届くため、サインインコードや緊急のアラートに適しています。Laravelは本番環境では[Telnyx](https://telnyx.com)を通じてテキストメッセージを送信し、開発環境ではログに書き込みます。

<!-- A notification's `sms` method returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead: -->
通知の`sms`メソッドは、テキストを`String`または`&str`として返します。このテキストは`SMS_FROM`の番号から送信されます。別の番号から送信するには、代わりに`sms::Message`を返します。

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

<!-- Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters. -->
テキストは短く保ってください。Telnyxは長いメッセージをセグメントに分割し、それぞれに課金します。1セグメントには160文字、絵文字やその他の特殊文字を含む場合は70文字を格納できます。

<a name="configuring-telnyx"></a>
<!-- ### Configuring Telnyx -->
### Configuring Telnyx

<!-- New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS: -->
新しいアプリケーションではテキストメッセージがログに書き込まれるため、誤って誰かに送信することはありません。ログには各受信者が表示されますが、メッセージは表示されません。開発中にメッセージを読むには、SMSのログレベルを上げます。

```ini
LOG_LEVEL=info,laravel::sms=debug
```

<!-- To send real text messages, create an API key in the Telnyx portal, then select the `telnyx` sender: -->
実際にテキストメッセージを送信するには、TelnyxポータルでAPIキーを作成し、`telnyx`送信ドライバを選択します。

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyxはメッセージの送信元の番号を知る必要があるため、`SMS_FROM`、`TELNYX_MESSAGING_PROFILE_ID`、またはその両方を設定します。メッセージングプロファイルのみを設定した場合、Telnyxはプロファイルの番号プールから番号を選択します。

<!-- A send succeeds once Telnyx accepts the message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the Telnyx portal, not in an error from Laravel. -->
Telnyxがメッセージを受け付けると送信は成功しますが、その後も通信事業者が配信を拒否する場合があります。たとえば米国の通信事業者は、10DLCに登録されていない番号からのメッセージをブロックします。こうした失敗はLaravelのエラーではなく、Telnyxポータルで確認できます。

<a name="phone-numbers"></a>
<!-- #### Phone numbers -->
#### Phone numbers

<!-- When you store your users' phone numbers, be sure to include the `+` and country code, as in `+15555550123`. Without them, Laravel can't tell which country a number belongs to, and the message will fail to send. Don't worry about how the rest of the number is formatted, though. Something like `+1 (555) 555-0123` works just fine. -->
ユーザーの電話番号を保存する際は、`+15555550123`のように`+`と国番号を必ず含めてください。これらがないと、Laravelは番号がどの国のものかを判別できず、メッセージの送信に失敗します。ただし、番号の残りの部分の形式を気にする必要はありません。`+1 (555) 555-0123`のような形式でも問題なく動作します。

<a name="sending-a-text-without-a-notification"></a>
<!-- ### Sending a text without a notification -->
### Sending a text without a notification

<!-- Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms::to`, then call `send` or `queue`: -->
常に1台の電話にしか送信されないサインインコードなど、通知を必要としないテキストメッセージもあります。番号を`sms::to`に渡し、`send`または`queue`を呼び出します。

```rust
use laravel::sms;

sms::to("+15555550123").send("Your sign-in code is 913642.").await?;

sms::to("+15555550123").queue("Your order shipped.").await?;
```

<!-- A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
キューに入れられたテキストメッセージはアプリケーションキーで暗号化されるため、サインインコードをキューに入れることができます。他のすべてのジョブと同様に、現在の[database transaction](queues.md#database-transactions)がコミットされるまで待機し、ロールバックされた場合は破棄されます。再試行する際は毎回同じ冪等性キーがTelnyxに送信されるため、顧客にテキストメッセージが二重に送られることはありません。

<!-- To send from a second Telnyx account or messaging profile, register a named sender in `src/app.rs`: -->
別のTelnyxアカウントまたはメッセージングプロファイルから送信するには、`src/app.rs`に名前付きの送信者を登録します。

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

<!-- A sender's `from` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when unset. Setting a number on the message itself overrides both. -->
送信者の`from`番号は、その送信者のメッセージでは`SMS_FROM`の代わりに使用され、未設定の場合は`SMS_FROM`が使用されます。メッセージ自体に番号を設定すると、どちらよりも優先されます。

<!-- Then name the sender when you send a text. Notifications always use the default sender: -->
その後、テキストメッセージを送信するときに送信者を指定します。通知には常にデフォルトの送信者が使用されます。

```rust
sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<!-- In your tests, `sms::fake()` records these texts instead of sending them: -->
テストでは、`sms::fake()`がこれらのテキストメッセージを送信せずに記録します。

```rust
let sms = sms::fake();

app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

sms.assert_sent_where(|message| {
    message.to() == "+15555550123" && message.text().contains("has shipped")
});
```

<!-- For texts that you queue, use `assert_queued_where` instead. To check that nothing was sent or queued, use `assert_nothing_sent`. -->
キューに入れるテキストメッセージには、代わりに`assert_queued_where`を使用します。何も送信またはキューへの追加が行われていないことを確認するには、`assert_nothing_sent`を使用します。

<a name="slack-notifications"></a>
<!-- ## Slack notifications -->
## Slack notifications

<!-- Many teams already monitor Slack for deploys, payments, and operational alerts, making it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that trigger application code directly, such as refunding an invoice from a payment alert. -->
多くのチームはすでにデプロイ、支払い、運用上のアラートをSlackで監視しているため、Slackは通知の配信先として自然な選択肢です。Laravelは通知を、セクション、フィールド、画像、支払いアラートから請求書を返金するなどのアプリケーションコードを直接実行するインタラクティブなボタンを含む[Block Kit](https://docs.slack.dev/block-kit)メッセージとして送信します。

<!-- A notification's `slack` method returns a `slack::Message`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `Team`: -->
通知の`slack`メソッドは`slack::Message`を返します。Slackメッセージは通常、個々のユーザーではなくチームのチャネルに送信されるため、この例では`Team`に通知します。

```rust
use laravel::notification;
use laravel::prelude::*;
use laravel::slack::{Button, Message, Section};

#[notification]
impl InvoicePaid {
    fn slack(&self, _team: &Team) -> laravel::Result<Message> {
        let url = route!(invoices::show, &self.invoice)?;
        let amount = format!("${:.2}", self.invoice.total as f64 / 100.0);

        Ok(Message::new(format!("Invoice #{} is paid", self.invoice.id))
            .section(Section::new("Invoice paid.").field("Amount", amount))
            .actions([Button::link("View invoice", url)]))
    }
}
```

<!-- Before you send it, [set up a Slack app](#setting-up-a-slack-app) and tell Laravel [which channel each team uses](#routing-slack-notifications). -->
送信する前に、Slackアプリを設定し（[set up a Slack app](#setting-up-a-slack-app)）、各チームが使用するチャネルをLaravelに伝えます（[which channel each team uses](#routing-slack-notifications)）。

<a name="setting-up-a-slack-app"></a>
<!-- ### Setting up a Slack app -->
### Setting up a Slack app

<!-- The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (alerts for your team, for example): -->
Slackアプリはメッセージを投稿するボットで、そのトークンは`SLACK_BOT_TOKEN`に設定します。自分のワークスペースに投稿するには（たとえばチームへのアラートを投稿する場合）、次の手順に従います。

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
招待なしですべてのパブリックチャネルに投稿するには、`chat:write.public`スコープも追加します。プライベートチャネルには常に招待が必要です。

<!-- When your messages include buttons or menus, also configure `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead. -->
メッセージにボタンやメニューが含まれる場合は、[receiving interactions](#receiving-interactions)のために`SLACK_SIGNING_SECRET`も設定します。顧客のワークスペースにのみ投稿する場合は、`SLACK_BOT_TOKEN`を設定せず、代わりに[posting to your users' workspaces](#posting-to-your-users-workspaces)の手順に従います。

<a name="routing-slack-notifications"></a>
<!-- ### Routing Slack notifications -->
### Routing Slack notifications

<!-- A notifiable implements `ReceivesSlack` to say where its Slack messages go. Suppose your teams table has a nullable `slack_channel_id` column: -->
通知対象は`ReceivesSlack`を実装して、Slackメッセージの送信先を指定します。teamsテーブルにnullを許容する`slack_channel_id`カラムがあるとします。

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
    }
}
```

<!-- `Route::channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. Passing a user ID (`U0123ABCDEF`) posts to that user's direct messages with your app once you enable the **Messages Tab** under **App Home** in your Slack app's settings. -->
`Route::channel`はチャネルID（`C0123ABCDEF`）または名前（`#ops`）を受け取ります。チャネル名が変更された後も使えるため、IDを優先してください。チャネルのIDは、Slackのチャネル詳細の下部に表示されます。Slackアプリの設定で**App Home**の**Messages Tab**を有効にすると、ユーザーID（`U0123ABCDEF`）を渡すことで、そのユーザーとアプリのダイレクトメッセージに投稿できます。

<!-- If you don't want to manage a bot token, use `Route::webhook` with the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon. -->
ボットトークンを管理したくない場合は、代わりにSlackの[incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)のURLを`Route::webhook`に渡します。これにより、顧客は通知設定にWebhookのURLを貼り付けることができます。各Webhookは作成時に選択した1つのチャネルに投稿し、常にアプリの名前とアイコンを使用します。

<a name="writing-slack-messages"></a>
<!-- ### Writing Slack messages -->
### Writing Slack messages

<!-- Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks: -->
すべてのメッセージはプレーンテキストから始まります。メッセージにブロックも含まれる場合、Slackはこのテキストをデスクトップとモバイルの通知に表示し、スクリーンリーダーにも渡すため、ブロックと同じ内容にする必要があります:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="blocks"></a>
<!-- #### Blocks -->
#### Blocks

<!-- A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath: -->
シンプルな通知には1行のテキストで十分ですが、もう少し構造化したほうがよいメッセージもあります。Slackのメッセージは、ヘッダー、セクション、画像、ボタンの行などの要素であるブロックから構築できます。たとえば、支払い済みの請求書に関するメッセージでは、金額とプランを並べて表示し、その下に請求書を表示するボタンを配置できます:

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- To add blocks to a message, chain their methods on `Message`. Slack displays them from top to bottom, in the order you add them: -->
メッセージにブロックを追加するには、`Message`にそれぞれのメソッドをチェーンします。Slackは、追加した順に上から下へブロックを表示します:

```rust
use laravel::slack::{Button, Image, Message, Section};

let message = Message::new("Invoice #42 was paid")
    .header("Invoice paid")
    .section(
        Section::new("Taylor paid invoice *#42*.")
            .field("Amount", "$1,200")
            .field("Plan", "Pro")
            .accessory(Image::new("https://example.com/avatars/taylor.png", "Taylor")),
    )
    .divider()
    .image("https://example.com/charts/revenue.png", "Revenue this month")
    .actions([
        Button::link("View invoice", "https://example.com/invoices/42").primary(),
        Button::link("Billing", "https://example.com/billing"),
    ])
    .context(["Sent by Example"]);
```

<!--
| Method | Adds |
| --- | --- |
| `header(text)` | Large, bold, plain text |
| `section(section)` | A `Section`, or text for one |
| `divider()` | A line between blocks |
| `image(url, alt_text)` | An image |
| `actions(elements)` | Buttons and menus side by side |
| `context(elements)` | Small text and images |
| `block(block)` | Any [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks), including a `serde_json::Value` for blocks without a builder (like `rich_text`) |
-->
| メソッド | 追加するもの |
| --- | --- |
| `header(text)` | 大きな太字のプレーンテキスト |
| `section(section)` | `Section`、またはそのためのテキスト |
| `divider()` | ブロック間の線 |
| `image(url, alt_text)` | 画像 |
| `actions(elements)` | 横に並んだボタンとメニュー |
| `context(elements)` | 小さなテキストと画像 |
| `block(block)` | 任意の[Block Kit block](https://docs.slack.dev/reference/block-kit/blocks)。ビルダのないブロック（`rich_text`など）用の`serde_json::Value`を含みます |

<!-- A `Section` can contain markdown text, up to ten two-column fields, and a single accessory element (a button, menu, or image). `actions` and `context` accept an array of homogeneous elements, or a tuple when mixing element types (for example, `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`). -->
`Section`には、Markdownテキスト、最大10個の2列フィールド、および1つのアクセサリ要素（ボタン、メニュー、または画像）を含めることができます。`actions`と`context`には、同じ型の要素の配列、または異なる型の要素を混在させる場合はタプルを渡せます（例：`.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`）。

<!-- Use `Button::link(label, url)` to open a URL and `Button::action(label, action)` to trigger an [interactive action](#writing-actions). Chain `.primary()` for a green button, `.danger()` for a red button, and `.confirm("Refund $1,200?")` to require confirmation before firing the action. -->
URLを開くには`Button::link(label, url)`を使用し、[interactive action](#writing-actions)を実行するには`Button::action(label, action)`を使用します。緑色のボタンには`.primary()`、赤色のボタンには`.danger()`をチェーンします。また、アクションを実行する前に確認を求めるには`.confirm("Refund $1,200?")`をチェーンします。

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print `message.builder_url()`, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> メッセージの設計中にレイアウトを確認するには、`message.builder_url()`を出力します。これにより、ブロックが読み込まれた状態のSlack Block Kit Builderが開きます。

<a name="text-and-escaping"></a>
<!-- #### Text and escaping -->
#### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, including `*bold*`, `_italic_`, and `` `code` ``. -->
Slackは`&`、`<`、`>`をマークアップとして解釈します。たとえば、`<!channel>`はチャネル全体に通知し、`<https://example.com|click>`はリンクです。Laravelはメッセージに渡すすべての文字列でこれらの文字をエスケープするため、自分の名前を`<!channel>`にした顧客がチャネル全体に通知することはできません。`*bold*`、`_italic_`、`` `code` ``など、Slackのその他の書式設定は文字列内でも引き続き機能します。

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
メンション、リンク、日付を送信するには、`slack::Markdown`を構築します。Laravelはこれをそのまま送信します：

<!--
| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!` that escapes interpolated arguments unless they are `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user (`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself (for example, `<!here>`) |
-->
| 関数 | 戻り値 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!`のようにフォーマットされ、補間された引数が`Markdown`でない限りエスケープされるMarkdown |
| `slack::mention(user_id)` | ユーザーに通知するメンション（`<@U0123ABCDEF>`） |
| `slack::link(url, label)` | ラベルがエスケープされたリンク |
| `slack::date(timestamp)` | 各閲覧者に自身のタイムゾーンで表示される日時 |
| `Markdown::raw(markup)` | 自分で記述するマークアップ（例えば、`<!here>`） |

<!-- Combine them with `markdown!`: -->
これらを`markdown!`と組み合わせます。

```rust
use laravel::slack;

let text = slack::markdown!(
    "{} deployed {} at {}",
    slack::mention("U0123ABCDEF"),
    slack::link("https://forge.test", "forge.test"),
    slack::date(laravel::now()),
);
```

<!-- Never pass text that users wrote to `Markdown::raw`. -->
ユーザーが入力したテキストを`Markdown::raw`に渡してはいけません。

<a name="message-options"></a>
<!-- #### Message options -->
#### Message options

<!-- Beyond blocks, `Message` supports options for threading and link previews: call `thread(ts)` to reply inside an existing thread, `reply_broadcast()` to also echo the reply to the channel, and `unfurl_links(false)` or `unfurl_media(false)` to disable automatic previews. -->
`Message`はブロックのほかに、スレッドとリンクプレビューのオプションをサポートしています。既存のスレッド内で返信するには`thread(ts)`、返信をチャネルにも表示するには`reply_broadcast()`、自動プレビューを無効にするには`unfurl_links(false)`または`unfurl_media(false)`を呼び出します。

<!-- To post under another name or icon (a "Deploy bot" with a rocket, for example), call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them: -->
別の名前やアイコンで投稿するには（たとえば、ロケットのアイコンを使った「Deploy bot」）、`username(name)`、`icon_emoji(":rocket:")`、または`icon_url(url)`を呼び出します。これらには`chat:write.customize`スコープが必要で、Webhookでは無視されます。

```rust
use laravel::slack::Message;

Message::new("Deploy finished.")
    .thread(&self.thread_ts)
    .unfurl_links(false)
    .username("Deploy bot")
    .icon_emoji(":rocket:")
```

<!-- Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too. -->
Slackはメッセージのサイズを制限しています。たとえば、50ブロックや、セクション内のテキスト3,000文字といった制限があります。Laravelは送信前にこれらの制限を確認するため、大きすぎるメッセージはテストでも失敗します。

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slackが別の理由でメッセージを拒否した場合、`channel_not_found`や`not_in_channel`などのSlackのエラーにより送信が失敗します。

<a name="buttons-and-menus"></a>
<!-- ### Buttons and menus -->
### Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**返金**ボタンのある支払いアラートや、優先度を設定するメニューのあるインシデントなど、応答を求めるメッセージもあります。誰かがボタンをクリックするかメニューから選択すると、Slackはアプリケーションにリクエストを送信します。LaravelはリクエストにSlackが署名したことを確認し、ボタンのアクションを実行します。このアクションはメッセージを更新したり、クリックした人に返信したりする場合があります。

<a name="receiving-interactions"></a>
<!-- #### Receiving interactions -->
#### Receiving interactions

<!-- You only need to configure an interaction endpoint if your Slack messages include interactive action buttons (`Button::action`) or menus. If you only send one-way notifications or link buttons (`Button::link`), you can skip this setup. -->
インタラクションエンドポイントの設定が必要なのは、Slackメッセージにインタラクティブなアクションボタン（`Button::action`）またはメニューが含まれる場合だけです。一方向の通知またはリンクボタン（`Button::link`）のみを送信する場合は、この設定を省略できます。

<!--
1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL (like `https://example.com/api/slack/interactions`). If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. CSRF保護が適用されない`routes::api`に、`slack::interactions`のルートを追加します。

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. アプリの設定で**Interactivity & Shortcuts**を開き、**Interactivity**をオンにします。**Request URL**にルートのURL（`https://example.com/api/slack/interactions`など）を設定します。**Socket Mode**が有効な場合は、`slack::interactions`がHTTP経由でリクエストを受信するため、先に**Settings**でオフにします。
3. **Basic Information**から**Signing Secret**を`SLACK_SIGNING_SECRET`にコピーします。

<!-- Slack expects a response within three seconds, so `slack::interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to execute actions synchronously during the request. -->
Slackは3秒以内のレスポンスを期待するため、`slack::interactions`は各アクションをキューに入れ、すぐにレスポンスを返します。キューワーカーを実行する（[Run a queue worker](queues.md#running-the-worker)）か、開発環境で`QUEUE_CONNECTION=sync`を設定して、リクエスト中にアクションを同期的に実行します。

<a name="writing-actions"></a>
<!-- #### Writing actions -->
#### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` defining its async `handle` method. Actions are discovered automatically by Laravel as long as their module is declared in `src/lib.rs`, so you can define an action right alongside the notification that renders its button (for example, in `src/notifications/`), or group them into a dedicated `src/slack/` module as your application grows. -->
アクションはシリアライズ可能な構造体で、非同期の`handle`メソッドを定義する`impl`に`#[slack::action]`を付けます。アクションのモジュールが`src/lib.rs`で宣言されていれば、Laravelがアクションを自動的に検出します。そのため、アクションはボタンを表示する通知のすぐ隣（例えば`src/notifications/`）に定義することも、アプリケーションの成長に合わせて専用の`src/slack/`モジュールにまとめることもできます。

<!-- For example, suppose your users table has nullable `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
例えば、usersテーブルにnullを許容する`slack_id`と`is_admin`カラムがあり、invoicesテーブルにnullを許容する`refunded_at`カラムがあるとします。このアクションは、管理者がボタンをクリックすると請求書を返金します。

```rust
use laravel::model::update;
use laravel::slack::{self, Interaction};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Refund {
    pub invoice_id: i64,
}

#[slack::action]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        let user = User::first_where(User::slack_id.eq(interaction.user_id())).await?;

        let Some(user) = user else {
            return interaction.reply("Connect your Slack account to refund invoices.").await;
        };

        if !user.is_admin {
            return interaction.reply("Only admins can refund invoices.").await;
        }

        let mut invoice = Invoice::find_or_fail(self.invoice_id).await?;

        update!(invoice { refunded_at: laravel::now() }).await?;

        let message = slack::markdown!(
            "Invoice #{} refunded by {}",
            self.invoice_id,
            slack::mention(interaction.user_id()),
        );

        interaction.update(message).await
    }
}
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
アクションをボタンに設定すると、Slackはクリックのたびにそのアクションを送り返します。

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle`は`self`を受け取り、必要に応じて`&Interaction`、`Inject<T>`サービス、`Section<T>`設定セクションも受け取ります。戻り値は`()`または`laravel::Result<()>`です。

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージにはアクションのフィールドが保存されるため、フィールドはIDにとどめ、残りは`handle`で読み込みます。Slackが各リクエストに署名するため、フィールドを変更できる人はいませんが、メッセージを見られる人なら誰でもボタンをクリックできます。上記の`Refund`のように、クリックした人がアクションの実行を許可されているかを、必ず`handle`で確認してください。

<!-- Because actions run as [queued jobs](queues.md), `#[slack::action]` accepts the same options as [`#[job]`](queues.md#job-options), such as `queue`, `tries`, and a stable `name`: -->
アクションは[queued jobs](queues.md)として実行されるため、`#[slack::action]`は[`#[job]`](queues.md#job-options)と同じオプションを受け付けます。例えば、`queue`、`tries`、安定した`name`を指定できます。

```rust
#[slack::action(name = "refund", queue = "slack", tries = 3)]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        // ...
    }
}
```

<!--
> [!NOTE]
> To populate a user's `slack_id`, most apps either look it up by email using Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method (which requires the `users:read.email` bot scope) and cache the ID on the user, or store it when a user connects their Slack account via OAuth.
-->
> [!NOTE]
> ユーザーの`slack_id`を設定するには、ほとんどのアプリケーションは、Slackの[`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web APIメソッドを使ってメールアドレスから検索し（`users:read.email` botスコープが必要です）、IDをユーザーにキャッシュするか、ユーザーがOAuth経由でSlackアカウントを接続したときにIDを保存します。

<a name="replying-to-the-user"></a>
<!-- #### Replying to the user -->
#### Replying to the user

<!-- After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `reply`, which sends a message only they can see. When the refund goes through, it calls `update`, which replaces the original message, button included, so the whole channel sees the result. -->
ユーザーがボタンをクリックした後は、何が起きたかを知らせる必要があります。上記の`Refund`アクションは、これを2つの方法で行います。ユーザーに請求書の返金が許可されていない場合は、`reply`を呼び出し、そのユーザーだけが見られるメッセージを送信します。返金が完了した場合は、`update`を呼び出し、ボタンを含む元のメッセージを置き換えることで、チャネル全体に結果を知らせます。

<!-- `Refund` passes text to both methods, but you may also pass a `slack::Message` with blocks: -->
`Refund`は両方のメソッドにテキストを渡していますが、ブロックを含む`slack::Message`を渡すこともできます。

```rust
use laravel::slack::{Message, Section};

interaction
    .update(
        Message::new("Invoice #42 refunded")
            .section(Section::new("Invoice *#42* has been refunded.")),
    )
    .await?;
```

<!-- To remove the original message instead, call `interaction.delete()`. Slack accepts up to five responses to each click, within 30 minutes. After that, send another notification. -->
代わりに元のメッセージを削除するには、`interaction.delete()`を呼び出します。Slackは、各クリックに対して30分以内に最大5件の応答を受け付けます。その後は、別の通知を送信してください。

<a name="menus"></a>
<!-- #### Menus -->
#### Menus

<!-- To offer several choices, add a menu to `actions` or place one beside a section's text with `Section::accessory`. A `Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `incident_id` and a `Level` enum: -->
複数の選択肢を提示するには、`actions`にメニューを追加するか、`Section::accessory`を使ってセクションのテキストの横にメニューを配置します。`Select`は最大100件の選択肢をドロップダウンに表示し、各選択肢は選択時に実行するアクションを保持します。例えば、アプリケーションが`incident_id`と`Level` enumを持つ`SetPriority`アクションを定義しているとします。

```rust
use laravel::slack::{Message, Select};

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });

Message::new("Incident #7 opened").actions([priority])
```

<!-- Slack has other menus too: -->
Slackには他にもメニューがあります。

<!--
| Menu | Shows |
| --- | --- |
| `Overflow::new()` | A compact "⋯" button with up to five options, added like a `Select`'s |
| `UsersSelect::new(label, action)` | The workspace's users. Call `interaction.selected_user()` in `handle` to get the chosen user's ID. |
| `ConversationsSelect::new(label, action)` | The workspace's channels and conversations. Call `interaction.selected_conversation()` in `handle` to get the chosen one's ID. |
-->
| メニュー | 表示内容 |
| --- | --- |
| `Overflow::new()` | 最大5つの選択肢を持つコンパクトな「⋯」ボタン。`Select`と同様に追加されます。 |
| `UsersSelect::new(label, action)` | ワークスペースのユーザー。選択されたユーザーの ID を取得するには、`handle`で`interaction.selected_user()`を呼び出します。 |
| `ConversationsSelect::new(label, action)` | ワークスペースのチャネルと会話。選択された項目の ID を取得するには、`handle`で`interaction.selected_conversation()`を呼び出します。 |

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, with deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
顧客に通知を送るプラットフォーム（たとえば、各チームのチャネルにデプロイメッセージを送るプラットフォーム）では、各顧客のワークスペースにアプリが必要です。各顧客は Slack の OAuth フローを通じてアプリを追加し、アプリケーションはそのワークスペースの bot トークンを取得します。

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL (for example, `https://example.com/slack/callback`). It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. アプリの設定で **OAuth & Permissions** を開きます。**Redirect URLs** にコールバック URL（たとえば、`https://example.com/slack/callback`）を追加します。URL は HTTPS を使用する必要があります。
2. `chat:write` や `incoming-webhook` など、アプリに必要な bot トークンスコープを追加します。`incoming-webhook` を使用すると、アプリを追加する人が Slack の同意画面でチャネルを選択します。
3. **Manage Distribution** を開き、公開配布を有効にします。これにより、Slack Marketplace に掲載しなくても、他のワークスペースがアプリを追加できるようになります。
4. **Basic Information** から **Client ID** と **Client Secret** をコピーし、`.env` ファイルに追加します。

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values into your `slack` configuration so `slack::authorize_url` and `slack::install` use them automatically. -->
Laravel は両方の値を `slack` 設定に読み込むため、`slack::authorize_url` と `slack::install` はそれらを自動的に使用します。

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には、顧客を Slack に送るハンドラと、Slack が顧客を送り返す先となるハンドラの2つを使用します。前者はランダムな `state` をセッションに保存し、後者はそれを確認します。これにより、別のサイトが自分のワークスペースを顧客のチームに接続することを防ぎます。

<!-- Suppose each user has a `team_id` column and your `Team` model defines a nullable `slack_channel_id` column along with an [encrypted](encryption.md#encrypting-model-columns) `slack_bot_token: Option<Encrypted<String>>` column. `slack::authorize_url` builds Slack's consent screen URL with your client ID, the requested scopes, and the `state`. After the customer approves your app, `slack::install` exchanges the code Slack sends back for the workspace's bot token and the channel the customer picked, and the callback stores both on the team: -->
各ユーザーが `team_id` カラムを持ち、`Team` モデルが null を許容する `slack_channel_id` カラムと、暗号化された（[encrypted](encryption.md#encrypting-model-columns)）`slack_bot_token: Option<Encrypted<String>>` カラムを定義しているとします。`slack::authorize_url` は、クライアント ID、要求されたスコープ、`state` を使って Slack の同意画面の URL を構築します。顧客がアプリを承認すると、`slack::install` は Slack が返すコードをワークスペースの bot トークンと顧客が選択したチャネルに交換し、コールバックが両方をチームに保存します。

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::slack;

pub async fn connect(session: Session) -> laravel::Result<Redirect> {
    let state = laravel::str::random(40);

    session.put("slack_state", &state);

    Ok(Redirect::to(slack::authorize_url(
        &state,
        ["chat:write", "incoming-webhook"],
    )?))
}

#[laravel::query]
pub struct Callback {
    code: String,
    state: String,
}

pub async fn callback(
    user: Authenticated<User>,
    session: Session,
    Query(Callback { code, state: sent }): Query<Callback>,
) -> laravel::Result<Redirect> {
    let state = session.pull::<String>("slack_state");
    laravel::abort_unless(state.as_deref() == Some(sent.as_str()), 403)?;

    let installation = slack::install(&code).await?;

    let mut team = Team::find_or_fail(user.team_id).await?;

    update!(team {
        slack_channel_id: installation.webhook.map(|webhook| webhook.channel_id),
        slack_bot_token: installation.bot_token,
    })
    .await?;

    Ok(Redirect::to("/settings/notifications"))
}
```

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
顧客がキャンセルすると、Slack は `code` の代わりに `error` クエリパラメータを付けて顧客を送り返すため、コールバックは `400` を返します。

<!-- Register both handlers in `routes::web` for authenticated users so the session middleware is active. Assuming the handlers live in `http::handlers::slack_app`: -->
セッションミドルウェアが有効になるよう、認証済みユーザー向けに両方のハンドラを `routes::web` に登録します。ハンドラが `http::handlers::slack_app` にあるとします。

```rust
use laravel::auth::Authenticate;

pub fn routes(route: &mut Router) {
    route.middleware(Authenticate).group(|route| {
        route.get("/slack/connect", slack_app::connect);
        route.get("/slack/callback", slack_app::callback);
    });
}
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
次に、チームの設定ページに **Add to Slack** ボタンを配置し、最初のルートへのリンクを設定します。

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update your `ReceivesSlack` implementation to authenticate each notification with that team's own bot token rather than the global `SLACK_BOT_TOKEN`. Because `slack_bot_token` is an `Encrypted<String>` column, Laravel decrypts it automatically when the model loads, so you can pass it straight to `.token(...)`: -->
チームがワークスペースを接続したら、`ReceivesSlack`の実装を更新し、各通知の認証にグローバルな`SLACK_BOT_TOKEN`ではなく、そのチーム固有のボットトークンを使用します。`slack_bot_token`は`Encrypted<String>`カラムであるため、モデルの読み込み時にLaravelが自動的に復号します。そのため、`.token(...)`にそのまま渡せます。

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        Some(
            Route::channel(self.slack_channel_id.as_deref()?)
                .token(self.slack_bot_token.as_ref()?.as_str()),
        )
    }
}
```

<!-- Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
チームは後から、設定ページで選択したチャネルなど、別のチャネルにメッセージを送信したい場合があります。その場合は、代わりにそのチャネルのIDを`slack_channel_id`に保存し、`/invite @YourApp`でアプリをチャネルに招待するようチームに依頼します。アプリに`chat:write.public`スコープがある場合、公開チャネルへの招待は不要です。

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
ユーザーが Discord など Laravel に標準チャネルがない場所での通知を望むことがあります。パッケージでチャネルを追加すると、メールや SMS と一緒にそのメッセージも作成できます。

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, annotate a method in your `#[notification]` impl with `#[via(..)]` and the channel type. For example, suppose a `discord_notifications` package provides a `Discord` channel sending a `DiscordMessage` to a webhook URL: -->
パッケージチャネルで送信するには、`#[notification]` 実装のメソッドに `#[via(..)]` とチャネルの型を指定します。例えば `discord_notifications` パッケージが Webhook URL へ `DiscordMessage` を送る `Discord` チャネルを提供するとします。

```rust
use discord_notifications::{Discord, DiscordMessage};
use laravel::notification;
use laravel::notification::Receives;

#[notification]
impl InvoicePaid {
    // `mail` and `sms` as before...

    #[via(Discord)]
    fn discord(&self, _user: &User) -> DiscordMessage {
        DiscordMessage::new(format!("Invoice #{} is paid.", self.invoice.id))
    }
}
```

<!-- The notifiable implements `Receives<Discord>`, whose `route` method returns the destination value defined by the package. Suppose your users table has a nullable `discord_webhook_url` column: -->
通知先は `Receives<Discord>` を実装し、その `route` メソッドがパッケージで定義された送信先の値を返します。ユーザーテーブルに null を許容する `discord_webhook_url` カラムがあるとします。

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

<!-- As with built-in channels, a package channel is included by default whenever `Receives<Discord>::route` returns `Some`. If your notification defines a [`channels`](#choosing-channels) method to select channels per recipient, include the package channel by passing its channel type to `channels.add`: -->
組み込みチャネルと同様に、`Receives<Discord>::route` が `Some` を返すとパッケージチャネルもデフォルトで含まれます。宛先ごとのチャネルを選ぶ [`channels`](#choosing-channels) メソッドを定義した場合は、チャネルの型を `channels.add` に渡して追加します。

```rust
use discord_notifications::Discord;
use laravel::notification;
use laravel::notification::{Mail, Selected};

#[notification]
impl InvoicePaid {
    // `mail`, `sms`, and `discord` as before...

    fn channels(&self, user: &User, channels: &mut Selected<Self, User>) {
        channels.add(Mail);

        if user.discord_alerts {
            channels.add(Discord);
        }
    }
}
```

<!-- Passing a channel type to `channels.add` is type-checked: the code will only compile if the notification defines a `#[via(Discord)]` method and the notifiable implements `Receives<Discord>`. -->
`channels.add` に渡すチャネルの型は型検査されます。通知に `#[via(Discord)]` メソッドがあり、通知先が `Receives<Discord>` を実装している場合にのみコンパイルできます。

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide: -->
チャネルは `impl` に `#[notification::channel]` を付けたユニット構造体です。`impl` にはルートとメッセージを受け取り、プロバイダが受け付けると戻る非同期 `send` 関数を定義します。パッケージで提供する Discord チャネルの例です。

```rust
use laravel::http::client;
use laravel::notification;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy)]
pub struct Discord;

#[derive(Serialize, Deserialize)]
pub struct DiscordMessage {
    pub content: String,
}

impl DiscordMessage {
    pub fn new(content: impl Into<String>) -> Self {
        Self { content: content.into() }
    }
}

#[notification::channel(name = "discord")]
impl Discord {
    async fn send(webhook_url: String, message: DiscordMessage) -> laravel::Result<()> {
        client::post(webhook_url)
            .redact_url()
            .json(&message)
            .ensure_successful()
            .await?;

        Ok(())
    }

    fn check(message: &DiscordMessage) -> laravel::Result<()> {
        if message.content.chars().count() > 2000 {
            return Err(laravel::abort_with(
                500,
                "a Discord message holds at most 2,000 characters",
            ));
        }

        Ok(())
    }
}
```

<!-- `send`'s argument types become the channel's route and message types. Both must implement `Serialize` and `Deserialize`, because a queued job stores them. `send` runs in the application's context, so it may read configuration and resolve services, including a [config section](configuration.md#your-own-config-sections) that holds an API token. -->
`send`の引数の型は、チャネルのルートとメッセージの型になります。キューに入れられたジョブが両方を保存するため、どちらも`Serialize`と`Deserialize`を実装する必要があります。`send`はアプリケーションのコンテキストで実行されるため、設定の読み取りや、APIトークンを保持する[config section](configuration.md#your-own-config-sections)を含むサービスの解決が可能です。

<!-- The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters. -->
省略可能な `check` 関数は、通知が各メッセージを構築する際に、そのメッセージに対して実行されます。これにより、プロバイダーが拒否するようなメッセージは、キューワーカー上ではなく、送信するコード内やテストで失敗します。Discord の 2,000 文字という制限など、プロバイダーが文書化している制限に使用してください。

<!-- When `send` returns an error, a queued notification tries again, unless the error came from a `4xx` response other than `408`, `409`, or `429`. The error that `ensure_successful` returns for a deleted webhook's `404` already stops the retries. If your channel sends through a provider's own client crate, or the provider reports failures another way, return a `laravel::queue::Refused` error for a message that can never be delivered. For example, if a chat provider's reply has an `error` field that says the user blocked your bot, `send` may check it before it returns: -->
`send`がエラーを返すと、キューに入れられた通知は再試行されます。ただし、エラーが`408`、`409`、`429`以外の`4xx`レスポンスによるものである場合を除きます。削除されたWebhookの`404`に対して`ensure_successful`が返すエラーでは、再試行はすでに停止されます。チャネルがプロバイダ独自のクライアントクレートを通じて送信する場合や、プロバイダが別の方法で失敗を報告する場合は、配信不可能なメッセージに対して`laravel::queue::Refused`エラーを返します。例えば、チャットプロバイダの応答に、ユーザーがボットをブロックしたことを示す`error`フィールドがある場合、`send`は処理を返す前にそれを確認できます。

```rust
use laravel::queue::Refused;

if reply.error.as_deref() == Some("bot_blocked") {
    return Err(Refused::new("the user blocked the bot").into());
}
```

<!-- The reason you pass to `Refused::new` appears in your logs and with the failed job, so leave out secrets such as a webhook URL. -->
`Refused::new`に渡す理由はログと失敗したジョブに表示されるため、Webhook URLなどの秘密情報は含めないでください。

<!-- When you queue a notification for a custom channel, Laravel records the channel's `name` in the queued job payload so workers know which channel's `send` function to invoke. If you omit `name`, Laravel defaults to the struct's full Rust module path (for example, `discord_notifications::channels::Discord`). -->
カスタムチャンネルへの通知をキューに入れると、Laravel はそのチャンネルの `name` をキュー内のジョブのペイロードに記録し、ワーカーがどのチャンネルの `send` 関数を呼び出すべきか判断できるようにします。`name` を省略すると、Laravel はデフォルトで構造体の完全な Rust モジュールパス（たとえば `discord_notifications::channels::Discord`）を使用します。

<!-- Giving your channel an explicit `name` decouples queued jobs from your module layout. That way, if you later move the struct to another module or rename it, jobs already sitting in the queue continue to run without failing: -->
チャンネルに明示的な `name` を指定すると、キュー内のジョブがモジュール構成に依存しなくなります。そのため、後で構造体を別のモジュールに移動したり名前を変更したりしても、すでにキューに入っているジョブは失敗せずに実行され続けます。

```rust
#[notification::channel(name = "discord")]
impl DiscordWebhook {
    async fn send(webhook_url: String, message: DiscordMessage) -> laravel::Result<()> {
        // ...
    }
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. `notification::fake()` records notifications instead of sending them. The fake still builds and renders each message as a real send would, so a template error or an invalid phone number fails the test: -->
多くのテストでは、プロバイダによる配信ではなく、コードが通知を送ったことを検証します。`notification::fake()` は実際に送信せず通知を記録します。ただし実際の送信と同じように各メッセージを構築してレンダリングするため、テンプレートのエラーや無効な電話番号ではテストが失敗します。

```rust
use laravel::model::create;
use laravel::notification;
use laravel::testing::prelude::*;

#[laravel::test]
async fn paying_an_invoice_notifies_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let invoice = create!(Invoice { user_id: user.id, total: 120_000 }).await?;

    let notifications = notification::fake();

    app.post(format!("/invoices/{}/pay", invoice.id)).await.assert_redirect();

    notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
        sent.notification().invoice.id == invoice.id && sent.sms().is_none()
    });

    Ok(())
}
```

<!-- The predicate receives a `SentNotification`. Call `notification()` to get the original notification, and `queued()` to check whether it was queued or sent right away. Each channel's message is available too, as the sections below show. When a channel was skipped, its message is `None`. Taylor has no phone number in this test, so `sent.sms()` is `None`. -->
述語は`SentNotification`を受け取ります。元の通知を取得するには`notification()`を呼び出し、通知がキューに登録されたか、すぐに送信されたかを確認するには`queued()`を呼び出します。以下のセクションで示すように、各チャネルのメッセージも取得できます。チャネルがスキップされた場合、そのメッセージは`None`です。このテストではTaylorに電話番号がないため、`sent.sms()`は`None`です。

<!-- The fake has these assertions, which count both sent and queued notifications: -->
このフェイクには次のアサーションがあり、送信済みとキュー登録済みの両方の通知をカウントします。

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()` | A notification of type `T` was sent or queued at least once |
| `assert_sent_to::<T>(&notifiable)` | A notification of type `T` was sent or queued to this notifiable |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | A notification of type `T` to this notifiable matches the predicate |
| `assert_not_sent_to::<T>(&notifiable)` | No notification of type `T` was sent or queued to this notifiable |
| `assert_sent_where::<T>(predicate)` | A notification of type `T`, for one notifiable, matches the predicate |
| `assert_sent_times::<T>(count)` | Notifications of type `T` reached exactly `count` notifiables |
| `assert_not_sent::<T>()` | No notification of type `T` was sent or queued |
| `assert_nothing_sent()` | No notification was sent or queued |
| `sent::<T>()` | Each `SentNotification` of type `T` with its notification, in order |
-->
| メソッド | アサート内容または戻り値 |
| --- | --- |
| `assert_sent::<T>()` | 型 `T` の通知が少なくとも1回送信されたか、キューに追加された |
| `assert_sent_to::<T>(&notifiable)` | 型 `T` の通知がこの通知対象に送信されたか、キューに追加された |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | この通知対象への `T` 型の通知が述語に一致する |
| `assert_not_sent_to::<T>(&notifiable)` | 型 `T` の通知がこの通知対象に送信されておらず、キューにも登録されていない |
| `assert_sent_where::<T>(predicate)` | 1つの通知対象に対する型 `T` の通知が述語に一致する |
| `assert_sent_times::<T>(count)` | 型 `T` の通知が正確に `count` 個の通知対象に届いた |
| `assert_not_sent::<T>()` | 型 `T` の通知が送信もキューへの追加もされていない |
| `assert_nothing_sent()` | 通知が送信もキューへの追加もされていない |
| `sent::<T>()` | 型 `T` の各 `SentNotification` とその通知を順に返す |

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other emails and text messages. -->
通知のフェイクが有効な間、通知は[mail fake](mail.md#testing)や[SMS fake](#sending-a-text-without-a-notification)には届きません。通知のフェイクがなければ、これらのフェイクは他のメールやテキストメッセージとともに通知メッセージを記録します。

<a name="testing-mail-notifications"></a>
<!-- ### Mail notifications -->
### Mail notifications

<!-- To check the email a user receives, call `mail()` for the rendered email, or `mailable::<M>()` for the mailable that built it: -->
ユーザーが受信するメールを確認するには、レンダリング済みのメールを取得する`mail()`、またはそのメールを構築したMailableを取得する`mailable::<M>()`を呼び出します。

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.mail()
        .is_some_and(|email| email.subject() == format!("Invoice #{} is paid", invoice.id))
        && sent.mailable::<InvoicePaidEmail>().is_some_and(|mail| mail.name == user.name)
});
```

<a name="testing-sms-notifications"></a>
<!-- ### SMS notifications -->
### SMS notifications

<!-- To check a text message, call `sms()`. The user needs a phone number in your test, or Laravel skips the text: -->
テキストメッセージを確認するには、`sms()`を呼び出します。テストではユーザーに電話番号が必要です。電話番号がない場合、Laravelはテキストメッセージをスキップします。

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.sms().is_some_and(|sms| sms.text().contains("Thanks!"))
});
```

<a name="testing-slack-notifications"></a>
<!-- ### Slack notifications -->
### Slack notifications

<!-- To check a Slack message, pass the `Slack` channel to `message`. Its `text()` returns the text you gave `Message::new`, with any `&`, `<`, or `>` escaped. Here, `team` is a `Team` with a `slack_channel_id`: -->
Slackメッセージを確認するには、`message`に`Slack`チャネルを渡します。その`text()`は、`Message::new`に渡したテキストを返します。テキスト内の`&`、`<`、`>`はエスケープされます。ここで、`team`は`slack_channel_id`を持つ`Team`です。

```rust
use laravel::notification::Slack;

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>()
        .is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

<!-- To check a message's blocks, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the JSON in the request to `slack.com/api/chat.postMessage`. -->
メッセージのブロックを確認するには、通知ではなく[HTTP client](http-client.md#testing)をフェイクにし、`slack.com/api/chat.postMessage`へのリクエスト内の JSON を読み取ります。

<a name="testing-package-channels"></a>
<!-- ### Package channels -->
### Package channels

<!-- Package channels work the same way. Pass the package's channel to `message`, and you'll get back the message type it defines: -->
パッケージのチャネルも同じように動作します。パッケージのチャネルを`message`に渡すと、そのパッケージが定義するメッセージ型が返されます。

```rust
use discord_notifications::Discord;

notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.message::<Discord>()
        .is_some_and(|message| message.content.contains(&format!("Invoice #{}", invoice.id)))
});
```
