<!-- # Notifications -->
# Notifications

- [Introduction](#introduction)
- [Writing notifications](#writing-notifications)
    - [Mail messages](#mail-messages)
    - [SMS messages](#sms-messages)
    - [Slack messages](#slack-messages)
- [Notifiables](#notifiables)
- [Sending notifications](#sending-notifications)
    - [Queueing notifications](#queueing-notifications)
- [Choosing channels for each notifiable](#choosing-channels)
- [Package channels](#package-channels)
    - [Sending through a package channel](#sending-through-a-package-channel)
    - [Writing a channel](#writing-a-channel)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- When a customer pays an invoice, you might email them, send a text message, and post the payment to their team's Slack channel. A notification describes that event once and builds a message for each channel, and Laravel delivers those messages to every user or team you specify. -->
顧客が請求書の支払いを済ませたとき、メールやテキストメッセージを送り、顧客のチームの Slack チャンネルに支払いについて投稿することがあります。通知では、そのイベントを一度定義し、チャンネルごとにメッセージを作成します。Laravel は、それらのメッセージを指定したすべてのユーザーやチームに配信します。

<!-- Laravel delivers notifications over email, SMS, Slack, and [custom package channels](#package-channels) like Discord. Email uses [mail](mail.md) and text messages use [SMS](sms.md), inheriting the configuration and queues from those guides, so configure each channel you plan to use first. -->
Laravel は、メール、SMS、Slack、および Discord などの [custom package channels](#package-channels) を通じて通知を配信します。メールには [mail](mail.md)、テキストメッセージには [SMS](sms.md) を使用し、それぞれのガイドの設定とキューを引き継ぐため、使用する各チャンネルを先に設定してください。

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (for example, an order receipt), send a [mailable](mail.md) directly. -->
通知は短く、情報を伝える内容にしてください。独自のレイアウトや添付ファイルを持つメール（注文の領収書など）を1通送る場合は、[mailable](mail.md) を直接送信してください。

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- Each notification is a struct holding the data its messages need, paired with an `impl` block annotated with `#[notification]`. Define a `mail`, `sms`, or `slack` method for each channel the notification supports, typically in a module like `src/notifications.rs`. -->
各通知は、メッセージに必要なデータを保持する構造体と、`#[notification]` アノテーションを付けた `impl` ブロックの組み合わせです。通知が対応するチャンネルごとに、`mail`、`sms`、または `slack` メソッドを定義します。通常は `src/notifications.rs` のようなモジュールに定義します。

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification alerts a user when their invoice is paid: -->
たとえば、アプリケーションに `Invoice` [model](models.md) と `InvoicePaidEmail` [mailable](#mail-messages) があるとします。この通知は、請求書の支払いが完了したときにユーザーに知らせます。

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

<!-- Each method's second argument is the notifiable that receives the message, here a `&User`. Every method in one `impl` takes the same notifiable type. To send the notification to teams too, write a second `#[notification]` impl whose methods take `&Team`, as the [Slack example](#slack-messages) does. -->
各メソッドの第2引数は、メッセージを受け取る通知先で、ここでは `&User` です。1つの `impl` 内のすべてのメソッドは、同じ通知先の型を受け取ります。チームにも通知を送信するには、[Slack example](#slack-messages) と同様に、メソッドが `&Team` を受け取る2つ目の `#[notification]` impl を記述してください。

<!-- Channel methods are synchronous, so load any related models or data you need before sending the notification. Because Laravel calls these methods in the handler or job that dispatches the notification, route URLs, configuration, and [context values](context.md) are available directly. If a channel method can fail (for example, when generating a route URL), return a `laravel::Result` instead; any error aborts the send before any messages are delivered. -->
チャンネルのメソッドは同期的に実行されるため、必要な関連モデルやデータは通知を送信する前に読み込んでください。Laravel は通知を送出するハンドラーやジョブの中でこれらのメソッドを呼び出すため、ルート URL、設定、[context values](context.md) を直接利用できます。チャンネルのメソッドが失敗する可能性がある場合（ルート URL を生成する場合など）は、代わりに `laravel::Result` を返してください。エラーが発生すると、メッセージが1件も配信される前に送信が中止されます。

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification: `InvoicePaid { invoice: invoice.clone() }`. -->
通知は [mailable](mail.md#writing-mailables) と同様に自身のデータを所有するため、[fake](#testing) はテスト用にそのデータを保持できます。送信後も値が必要な場合は、その値をクローンして通知に渡してください：`InvoicePaid { invoice: invoice.clone() }`。

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `mail` returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
`mail` は一つの通知先が受け取るメールを返します。派生 Mailable、[builds its message itself](mail.md#building-the-message-yourself) のように自身でメッセージを構築する Mailable、または `Message` を返せます。`InvoicePaidEmail` は `name` と `invoice_id` を使って `resources/views/mail/invoice-paid-email.html` をレンダリングする派生 Mailable です。

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Invoice #{invoice_id} is paid")]
pub struct InvoicePaidEmail {
    pub name: String,
    pub invoice_id: i64,
}
```

<!-- Laravel automatically attaches the notifiable's email address as the recipient, so the mailable does not need to specify `to`. To learn more about views, subjects, and attachments, check out the [Mail](mail.md#writing-mailables) guide. -->
Laravel は通知先のメールアドレスを宛先に自動設定するため、Mailable で `to` を指定する必要はありません。ビュー、件名、添付ファイルについては [Mail](mail.md#writing-mailables) ガイドを参照してください。

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- `sms` returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead: -->
`sms` は `SMS_FROM` の番号から送るテキストを `String` または `&str` で返します。別の番号から送信するには `sms::Message` を返します。

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

<a name="slack-messages"></a>
<!-- ### Slack messages -->
### Slack messages

<!-- `slack` returns a [`slack::Message`](slack.md#writing-messages), with blocks like sections and buttons. Slack messages usually go to a team's channel rather than to one user. For example, suppose your application has a `Team` model with a `slack_channel_id` column: -->
`slack` は、セクションやボタンなどのブロックを含む [`slack::Message`](slack.md#writing-messages) を返します。Slack メッセージは通常、個々のユーザーではなくチームのチャンネルに送信されます。たとえば、アプリケーションに `slack_channel_id` カラムを持つ `Team` モデルがあるとします。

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

<!-- The message goes to the team's [Slack route](#notifiables). To set up your Slack app and handle button clicks, check out the [Slack guide](slack.md). -->
メッセージはチームの [Slack route](#notifiables) に送られます。Slack アプリの設定とボタンクリックの処理については、[Slack guide](slack.md) を参照してください。

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, like `User` or `Team`. For each channel it supports, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to provide its email address, phone number, or [Slack route](slack.md#routing-notifications). Suppose your users table has a nullable `phone` column: -->
通知先とは、`User` や `Team` のように通知を受け取る型です。対応するチャンネルごとに `ReceivesMail`、`ReceivesSms`、または `ReceivesSlack` を実装し、メールアドレス、電話番号、または [Slack route](slack.md#routing-notifications) を提供します。users テーブルに null 許容の `phone` カラムがあるとします。

```rust
use laravel::mail::Address;
use laravel::notification::{ReceivesMail, ReceivesSlack, ReceivesSms};
use laravel::slack::Route;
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

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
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

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue` は [queued mail](mail.md#queueing-mail) や [queued SMS](sms.md#queueing-messages) と同様に、通知先とチャネルの組み合わせごとに一つのジョブを投入します。ユーザー 3 人とチャネル 2 個ならジョブは 6 個です。SMS が失敗してもその SMS だけを再試行し、メールは再試行しません。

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

<!-- Every `SentNotification` passed to a predicate exposes the original notification via `notification()`, along with `queued()` to check whether it was queued rather than sent synchronously. You can also inspect the rendered email with `mail()` or the mailable struct that built it with `mailable::<M>()`: -->
判定関数に渡される各 `SentNotification` は `notification()` で元の通知を公開し、`queued()` で同期送信ではなくキューに投入したかを確認できます。`mail()` でレンダリング済みメールを、`mailable::<M>()` でその Mailable 構造体も調べられます。

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.queued()
        && sent
            .mail()
            .is_some_and(|email| email.subject() == format!("Invoice #{} is paid", invoice.id))
        && sent.mailable::<InvoicePaidEmail>().is_some_and(|mail| mail.name == user.name)
});
```

<!-- Each channel accessor returns `None` when that channel was skipped for the notifiable (for example, Taylor above has no phone number, so `sent.sms()` is `None`). When an SMS was sent, use `sms()` to inspect the message: -->
その通知先でチャネルがスキップされると、チャネルのアクセサーは `None` を返します。例えば上記の Taylor には電話番号がないため、`sent.sms()` は `None` です。SMS が送信された場合は `sms()` でメッセージを確認します。

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.sms().is_some_and(|sms| sms.text().contains("Thanks!"))
});
```

<!-- For Slack and custom package channels, pass the channel type to `message::<C>()` to inspect the built message: -->
Slack や独自パッケージチャネルでは、`message::<C>()` にチャネルの型を指定して、構築されたメッセージを確認します。

```rust
use discord_notifications::Discord;
use laravel::notification::Slack;

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>()
        .is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});

notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.message::<Discord>()
        .is_some_and(|message| message.content.contains(&format!("Invoice #{}", invoice.id)))
});
```

<!-- The fake has these assertions: -->
fake には次の検証メソッドがあります。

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

<!-- The fake records both sent and queued notifications; use `SentNotification::queued()` to distinguish between them. -->
fake は送信済みとキュー投入済みの両方の通知を記録します。区別するには `SentNotification::queued()` を使います。

<!-- While the notification fake is active, notifications do not reach the [mail fake](mail.md#testing) or [SMS fake](sms.md#testing). Without it, those fakes record notification messages alongside regular emails and text messages. -->
通知の fake が有効な間、通知は [mail fake](mail.md#testing) や [SMS fake](sms.md#testing) には届きません。通知の fake を使わない場合、それらの fake は通常のメールや SMS とともに通知のメッセージも記録します。
