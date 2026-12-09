<!-- # Notifications -->
# Notifications

<!--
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
-->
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

<!-- Your application often needs to tell users that something happened. When a customer pays an invoice, you might email them, send them a short text message, and post the payment to their team's Slack channel. A notification describes that event once, with one message for each channel, and Laravel delivers each message to each user or team you name. -->
アプリケーションでは、何かが起きたことをユーザーに伝える必要がよくあります。顧客が請求書の支払いを済ませたときに、メールや短いテキストメッセージを送信し、その顧客のチームのSlackチャンネルに支払いについて投稿することが考えられます。通知では、そのイベントを一度定義し、チャンネルごとにメッセージを用意します。Laravelは、指定した各ユーザーやチームにそれぞれのメッセージを配信します。

<!-- Laravel sends notifications by email, by text message, to Slack, and through [channels that packages add](#package-channels), such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md), with the configuration and queues those pages describe, so set up the channels you use there first. Laravel has no database or broadcast channels. -->
Laravelは、メール、テキストメッセージ、Slack、およびDiscordなどの[channels that packages add](#package-channels)を通じて通知を送信します。メールは[mail](mail.md)、テキストメッセージは[SMS](sms.md)を通じて送信され、それぞれのページで説明されている設定とキューを使用するため、まずそれらのページで使用するチャンネルを設定してください。Laravelにはデータベースチャンネルもブロードキャストチャンネルもありません。

<!-- Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly. -->
通知は短く、情報を伝える内容にしてください。注文の領収書など、独自のレイアウトと添付ファイルを持つメールを1通送信するには、[mailable](mail.md)を直接送信してください。

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a struct that holds the data its messages need, with `#[notification]` on the `impl` that builds them. A `mail` method builds the email, an `sms` method builds the text message, and a notification may have either or both. You may keep your notifications in a module such as `src/notifications.rs`. -->
通知は、メッセージに必要なデータを保持する構造体で、メッセージを構築する`impl`に`#[notification]`を付けます。`mail`メソッドはメールを構築し、`sms`メソッドはテキストメッセージを構築します。通知には、どちらか一方または両方を持たせることができます。通知は`src/notifications.rs`などのモジュールにまとめておくことができます。

<!-- Say your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification tells a user that their invoice is paid: -->
アプリケーションに`Invoice`という[model](models.md)と、`InvoicePaidEmail`という[mailable](#mail-messages)があるとします。この通知は、請求書の支払いが完了したことをユーザーに伝えます。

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
各メソッドの第2引数は、メッセージを受け取る通知対象で、ここでは`&User`です。1つの`impl`内のすべてのメソッドは、同じ通知対象の型を受け取ります。チームにも通知を送信するには、[Slack example](#slack-messages)と同様に、各メソッドが`&Team`を受け取る2つ目の`#[notification]` implを記述してください。

<!-- Laravel calls these methods once for each notifiable, in the code that sends the notification, even when you queue it. URLs, configuration, and [context values](context.md) come from that code. The methods can't be `async`, so load what they need before you send. A method that can fail, such as one that builds a route URL, may return a `laravel::Result` of its message instead. An error fails the send before any message goes out. -->
Laravelは、通知をキューに入れる場合でも、通知を送信するコード内で、通知対象ごとにこれらのメソッドを1回ずつ呼び出します。URL、設定、[context values](context.md)は、そのコードから取得されます。これらのメソッドは`async`にできないため、送信する前に必要なものを読み込んでください。ルートURLを構築するメソッドなど、失敗する可能性があるメソッドは、代わりにメッセージを`laravel::Result`で返すことができます。エラーが発生すると、メッセージが1つも送信される前に送信処理が失敗します。

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification, as in `InvoicePaid { invoice: invoice.clone() }`. -->
通知は[mailable](mail.md#writing-mailables)と同様に自身のデータを所有するため、[fake](#testing)はテスト用にそのデータを保持できます。送信後も値が必要な場合は、`InvoicePaid { invoice: invoice.clone() }`のように、その値をクローンして通知に渡してください。

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `mail` returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
`mail`は、1つの通知先が受け取るメールを返します。これは、derive で生成した mailable、[builds its message itself](mail.md#building-the-message-yourself)する mailable、または`Message`にできます。`InvoicePaidEmail`は derive で生成した mailable で、その`name`と`invoice_id`を使って`resources/views/mail/invoice-paid-email.html`をレンダリングします。

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Invoice #{invoice_id} is paid")]
pub struct InvoicePaidEmail {
    pub name: String,
    pub invoice_id: i64,
}
```

<!-- Laravel adds the notifiable's address to the email's recipients, so the mailable doesn't name a recipient. [Mail](mail.md#writing-mailables) covers views, subjects, and attachments. -->
Laravel は通知先のアドレスをメールの宛先に追加するため、mailable では宛先を指定しません。[Mail](mail.md#writing-mailables)では、ビュー、件名、添付ファイルについて説明しています。

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- `sms` returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead: -->
`sms`はテキストを`String`または`&str`として返し、それが`SMS_FROM`の番号から送信されます。別の番号から送信するには、代わりに`sms::Message`を返してください。

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

<a name="slack-messages"></a>
<!-- ### Slack messages -->
### Slack messages

<!-- `slack` returns a [`slack::Message`](slack.md#writing-messages), with blocks such as sections and buttons. Slack messages usually go to a team's channel rather than to one user. Say your application has a `Team` model with a `slack_channel_id` column. This second impl sends `InvoicePaid` to teams: -->
`slack`は、セクションやボタンなどのブロックを含む[`slack::Message`](slack.md#writing-messages)を返します。Slack メッセージは通常、1人のユーザーではなくチームのチャンネルに送信されます。アプリケーションに`slack_channel_id`カラムを持つ`Team`モデルがあるとします。この2つ目の impl は、チームに`InvoicePaid`を送信します。

```rust
use laravel::notification;
use laravel::slack::{Button, Message, Section};
use laravel::url;

#[notification]
impl InvoicePaid {
    fn slack(&self, _team: &Team) -> laravel::Result<Message> {
        let url = url::route(invoices::show, [("invoice", self.invoice.id)])?;
        let amount = format!("${:.2}", self.invoice.total as f64 / 100.0);

        Ok(Message::new(format!("Invoice #{} is paid", self.invoice.id))
            .section(Section::new("Invoice paid.").field("Amount", amount))
            .actions([Button::link("View invoice", url)]))
    }
}
```

<!-- The message goes to the team's [Slack route](#notifiables). See [Slack](slack.md) to set up your Slack app and to run your code when someone clicks a button. -->
メッセージはチームの[Slack route](#notifiables)に送信されます。Slack アプリの設定方法と、誰かがボタンをクリックしたときにコードを実行する方法については、[Slack](slack.md)を参照してください。

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `User` or `Team`. For each channel it receives, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to give its email address, phone number, or [Slack route](slack.md#routing-notifications). Say your users table has a nullable `phone` column: -->
通知先とは、`User`や`Team`など、通知を受け取る型です。通知を受け取る各チャンネルについて、`ReceivesMail`、`ReceivesSms`、または`ReceivesSlack`を実装し、メールアドレス、電話番号、または[Slack route](slack.md#routing-notifications)を提供します。users テーブルに NULL を許容する`phone`カラムがあるとします。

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
通知対象には、その通知が構築するすべてのチャネルの実装が必要です。`ReceivesSms`を持たない型に`InvoicePaid`を送信するコードはコンパイルできません。

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, name its notifiables with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) their notifications, as they queue email, so the response doesn't wait for each provider. This handler charges an invoice and tells the customer: -->
通知を送信するには、`notification::to`で通知対象を指定し、`queue`または`send`を呼び出します。ほとんどのハンドラーでは、メールをキューに入れるのと同じように通知を[queue](#queueing-notifications)し、レスポンスが各プロバイダーを待たないようにするべきです。このハンドラーは請求書の決済を行い、顧客に通知します。

```rust
use laravel::notification;
use laravel::prelude::*;

use crate::notifications::InvoicePaid;

pub async fn pay(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let invoice = Invoice::find_or_fail(id).await?;
    let customer = User::find_or_fail(invoice.user_id).await?;

    // Charge the invoice...

    notification::to(&customer).queue(InvoicePaid { invoice }).await?;

    Ok(Redirect::back())
}
```

<!-- `send` sends the messages now and waits for each provider to accept them. `to` accepts a reference to one notifiable, a slice or `Vec` of notifiables, a `Vec` of references, or an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user). To tell every team at once: -->
`send`はメッセージを即座に送信し、各プロバイダーが受け付けるまで待機します。`to`は、単一の通知対象への参照、通知対象のスライスまたは`Vec`、参照の`Vec`、または[`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)を受け付けます。すべてのチームに一度に通知するには、次のようにします。

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

<!-- When a notification has impls for more than one notifiable type, as `InvoicePaid` does for users and teams, Rust can't infer the notifiable type from `&teams` or from an `Authenticated<User>`. Pass a slice, as above, or the user inside the `Authenticated`, as in `notification::to(&*user)`. A notification with one notifiable type accepts `&teams` and `&user` directly. -->
ユーザーとチームに対する`InvoicePaid`のように、通知に複数の通知対象型の実装がある場合、Rustは`&teams`や`Authenticated<User>`から通知対象の型を推論できません。上記のようにスライスを渡すか、`notification::to(&*user)`のように`Authenticated`内のユーザーを渡してください。通知対象の型が1つの通知は、`&teams`と`&user`を直接受け付けます。

<!-- Both `queue` and `send` build every message for every notifiable before they send any, so a template error or an invalid phone number sends nothing. Email goes through the default mailer, and text messages through the default SMS sender. If a provider rejects a message during `send`, the send stops and returns its error, and the messages before it stay sent. -->
`queue`と`send`はどちらも、送信を開始する前にすべての通知対象のすべてのメッセージを構築するため、テンプレートエラーや無効な電話番号がある場合は何も送信されません。メールはデフォルトのメーラーを通じて、テキストメッセージはデフォルトのSMS送信機能を通じて送信されます。`send`の実行中にプロバイダーがメッセージを拒否すると、送信は停止してそのエラーを返し、それ以前のメッセージは送信済みのままになります。

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. Before you await `queue`, you may delay the messages and choose the queue their jobs go to: -->
`queue`は[queue worker](queues.md#running-the-worker)からメッセージを送信し、プロバイダーで障害が発生した場合は各メッセージを再試行するため、通知をキューに入れる前にワーカーを起動してください。`queue`をawaitする前に、メッセージを遅延させ、そのジョブを入れるキューを選択できます。

```rust
use laravel::time::ToSpan;

notification::to(&user)
    .queue(InvoicePaid { invoice })
    .delay(5.minutes())
    .on_queue("notifications")
    .await?;
```

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue`は、[queued mail](mail.md#queueing-mail)や[queued SMS](sms.md#queueing-messages)と同様に、通知対象とチャネルの組み合わせごとに1つのジョブをディスパッチします。ユーザーが3人、チャネルが2つの場合は6つのジョブになり、テキストメッセージの送信に失敗した場合はそのテキストメッセージだけが再試行され、メールは決して再試行されません。

<!-- Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Inside a database transaction, the jobs wait for the commit, and a rollback discards them. -->
`on_connection`と`on_queue`を指定しない場合、メールのジョブは`MAIL_QUEUE_CONNECTION`と`MAIL_QUEUE`を、テキストメッセージのジョブは`SMS_QUEUE_CONNECTION`と`SMS_QUEUE`を使用し、Slackとパッケージのチャネルのジョブはデフォルトの接続とキューを使用します。データベーストランザクション内では、ジョブはコミットを待機し、ロールバックされると破棄されます。

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, every notifiable receives every channel the notification has. Some users would rather not get a text message for every invoice. To let them choose, add a `channels` method that picks the channels each notifiable receives. Say your users table has an `sms_alerts` column that users set on their settings page: -->
デフォルトでは、すべての通知対象が、通知に含まれるすべてのチャネルで通知を受け取ります。請求書ごとにテキストメッセージを受け取りたくないユーザーもいます。ユーザーが選択できるようにするには、各通知対象が受け取るチャネルを選ぶ `channels` メソッドを追加します。users テーブルに、ユーザーが設定ページで設定する `sms_alerts` カラムがあるとします。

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
`channels` は、Laravel がメッセージを構築する前に、通知対象ごとに1回実行されます。待機も失敗もできないため、データベースへのクエリは実行できません。必要なデータは、送信前に通知対象または通知に読み込んでおいてください。

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
ユーザーは、Discord など、Laravel にチャネルがない場所で通知を受け取りたい場合があります。パッケージでそのチャネルを追加すれば、通知はメールやテキストメッセージと並べて、そのチャネルのメッセージを構築できます。

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, mark a method in your `#[notification]` impl with `#[via(..)]` and the channel's type. Say a `discord_notifications` package provides a `Discord` channel, which sends a `DiscordMessage` to a webhook URL: -->
パッケージのチャネルで送信するには、`#[notification]` の impl 内のメソッドに、`#[via(..)]` とチャネルの型を指定します。`discord_notifications` パッケージが、Webhook URL に `DiscordMessage` を送信する `Discord` チャネルを提供するとします。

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

<!-- The notifiable implements `Receives<Discord>`, whose `route` method returns where it receives the channel. The package decides the route's type. Say your users table has a nullable `discord_webhook_url` column: -->
通知対象は `Receives<Discord>` を実装し、その `route` メソッドで、そのチャネルの通知を受け取る宛先を返します。ルートの型はパッケージが決めます。users テーブルに、NULL を許容する `discord_webhook_url` カラムがあるとします。

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

<!-- A `channels` method adds a package channel like any other, as in `channels.add(Discord)`. -->
`channels` メソッドでは、`channels.add(Discord)` のように、ほかのチャネルと同じ方法でパッケージのチャネルを追加します。

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide: -->
チャネルは、`impl` に `#[notification::channel]` を付けたユニット構造体です。`impl` には、ルートとメッセージを受け取り、プロバイダーがメッセージを受け入れると戻る非同期の `send` 関数を定義します。パッケージが提供する Discord チャネルは次のようになります。

```rust
use laravel::http::client;
use laravel::notification;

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
        client::post(webhook_url).json(&message).ensure_successful().await?;

        Ok(())
    }

    fn check(message: &DiscordMessage) -> laravel::Result<()> {
        if message.content.chars().count() > 2000 {
            return Err(laravel::abort_with(500, "a Discord message holds at most 2,000 characters"));
        }

        Ok(())
    }
}
```

<!-- `send`'s argument types become the channel's route and message types. Both must implement `Serialize` and `Deserialize`, because a queued job stores them. `send` runs in the application's context, so it may read configuration and resolve services, such as a [config section](configuration.md#your-own-config-sections) that holds an API token. -->
`send` の引数の型が、チャネルのルートとメッセージの型になります。キューに入れたジョブがこれらを保存するため、どちらも `Serialize` と `Deserialize` を実装する必要があります。`send` はアプリケーションのコンテキストで実行されるため、設定の読み取りや、API トークンを保持する [config section](configuration.md#your-own-config-sections) などのサービスの解決が可能です。

<!-- The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters. -->
省略可能な `check` 関数は、通知が各メッセージを構築する際に、そのメッセージに対して実行されます。これにより、プロバイダーが拒否するようなメッセージは、キューワーカーではなく、送信元のコードやテストで失敗します。Discord の 2,000 文字制限など、プロバイダーが文書化している制限に使用してください。

<!-- The queue stores the channel's jobs under its `name`, so pick a name that stays the same when you move or rename the type. -->
キューはチャネルのジョブをその `name` の下に保存するため、型を移動したり名前を変更したりしても変わらない名前を選んでください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. `notification::fake()` records notifications instead of sending them. The fake still builds and renders each message as a real send would, so a template error or an invalid phone number fails the test: -->
ほとんどのテストでは、プロバイダーが通知を配信したことではなく、コードが通知を送信したことを確認すべきです。`notification::fake()` は通知を送信せずに記録します。フェイクでも、実際の送信と同じように各メッセージを構築してレンダリングするため、テンプレートのエラーや無効な電話番号があるとテストは失敗します。

```rust
use laravel::model::create;
use laravel::notification;
use laravel::testing::prelude::*;

#[laravel::test]
async fn paying_an_invoice_notifies_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let invoice = create!(Invoice { user_id: user.id, total: 120_000 }).await?;
    let notifications = notification::fake();

    app.post(format!("/invoices/{}/pay", invoice.id)).await.assert_redirect();

    notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
        sent.notification().invoice.id == invoice.id && sent.sms().is_none()
    });

    Ok(())
}
```

<!-- The fake keeps each notification with the messages it built, one `SentNotification` for each notifiable, and passes it to predicates. `notification()` returns the notification you sent, so you may compare its fields with your test's data. `mail()` returns the rendered email, `mailable::<InvoicePaidEmail>()` the mailable that built it, `sms()` the text message, and `message::<Slack>()` or `message::<Discord>()` the message on that channel. Each of those returns `None` when the notifiable didn't receive the channel, as Taylor, with no phone number, didn't receive the text message above. -->
フェイクは各通知を、それが構築したメッセージとともに、通知先ごとに1つの `SentNotification` として保持し、述語に渡します。`notification()` は送信した通知を返すため、そのフィールドをテストのデータと比較できます。`mail()` はレンダリング済みのメールを、`mailable::<InvoicePaidEmail>()` はそのメールを構築した mailable を、`sms()` はテキストメッセージを、`message::<Slack>()` または `message::<Discord>()` はそのチャネルのメッセージを返します。電話番号のない Taylor が上記のテキストメッセージを受信しなかったように、通知先がそのチャネルで受信しなかった場合、これらはそれぞれ `None` を返します。

<!-- If your handler also tells the customer's team, create the team in the test and check its Slack message: -->
ハンドラーが顧客のチームにも通知する場合は、テスト内でチームを作成し、その Slack メッセージを確認してください。

```rust
use laravel::notification::Slack;

let team = create!(Team { slack_channel_id: "C0123ABCDEF" }).await?;

// Pay the invoice...

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>().is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

<!-- The fake has these assertions: -->
フェイクには次のアサーションがあります。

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
| メソッド | 検証内容または戻り値 |
| --- | --- |
| `assert_sent::<T>()` | 型 `T` の通知が少なくとも1回送信されたか、キューに追加された |
| `assert_sent_to::<T>(&notifiable)` | 型 `T` の通知がこの通知対象に送信されたか、キューに登録された |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | この通知対象への `T` 型の通知が述語に一致する |
| `assert_not_sent_to::<T>(&notifiable)` | 型 `T` の通知がこの通知対象に送信されておらず、キューにも登録されていない |
| `assert_sent_where::<T>(predicate)` | 1つの通知対象に対する型 `T` の通知が述語に一致する |
| `assert_sent_times::<T>(count)` | 型 `T` の通知がちょうど `count` 件の通知先に届いた |
| `assert_not_sent::<T>()` | 型 `T` の通知が送信もキューへの追加もされなかった |
| `assert_nothing_sent()` | 通知が送信もキューへの追加もされなかった |
| `sent::<T>()` | 型 `T` の各 `SentNotification` とその通知を順番に返す |

<!-- The fake records sent and queued notifications alike. `SentNotification::queued()` tells them apart. -->
フェイクは、送信された通知とキューに追加された通知を同様に記録します。`SentNotification::queued()` で両者を区別できます。

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or the [SMS fake](sms.md#testing). Without it, those fakes record each notification's messages like any other email or text message. -->
通知フェイクが有効な間、通知は [mail fake](mail.md#testing) にも [SMS fake](sms.md#testing) にも届きません。通知フェイクを使用しない場合、これらのフェイクは、他のメールやテキストメッセージと同じように、各通知のメッセージを記録します。
