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
애플리케이션에서는 어떤 일이 발생했음을 사용자에게 알려야 할 때가 많습니다. 고객이 청구서 대금을 결제하면 이메일과 짧은 문자 메시지를 보내고, 고객이 속한 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 채널별 메시지를 하나씩 포함하여 해당 이벤트를 한 번 정의하며, Laravel은 지정한 각 사용자나 팀에 각 메시지를 전달합니다.

<!-- Laravel sends notifications by email, by text message, to Slack, and through [channels that packages add](#package-channels), such as Discord. Email goes through [mail](mail.md) and text messages through [SMS](sms.md), with the configuration and queues those pages describe, so set up the channels you use there first. Laravel has no database or broadcast channels. -->
Laravel은 이메일, 문자 메시지, Slack, 그리고 Discord 같은 [channels that packages add](#package-channels)을 통해 알림을 보냅니다. 이메일은 [mail](mail.md)을 통해, 문자 메시지는 [SMS](sms.md)를 통해 전송되며, 해당 페이지에 설명된 설정과 큐를 사용하므로 사용할 채널을 먼저 해당 페이지에서 설정하세요. Laravel에는 데이터베이스 채널이나 브로드캐스트 채널이 없습니다.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments, such as an order receipt, send a [mailable](mail.md) directly. -->
알림은 짧게 작성하고 정보를 전달하는 데 집중하세요. 주문 영수증처럼 고유한 레이아웃과 첨부 파일이 있는 이메일 한 통을 보내려면 [mailable](mail.md)을 직접 전송하세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- A notification is a struct that holds the data its messages need, with `#[notification]` on the `impl` that builds them. A `mail` method builds the email, an `sms` method builds the text message, and a notification may have either or both. You may keep your notifications in a module such as `src/notifications.rs`. -->
알림은 메시지에 필요한 데이터를 담는 구조체이며, 메시지를 생성하는 `impl`에 `#[notification]`을 붙입니다. `mail` 메서드는 이메일을 생성하고, `sms` 메서드는 문자 메시지를 생성하며, 알림에는 둘 중 하나 또는 둘 다 있을 수 있습니다. 알림은 `src/notifications.rs` 같은 모듈에 둘 수 있습니다.

<!-- Say your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification tells a user that their invoice is paid: -->
애플리케이션에 `Invoice` [model](models.md)과 `InvoicePaidEmail` [mailable](#mail-messages)이 있다고 가정해 보겠습니다. 다음 알림은 사용자에게 청구서 대금이 결제되었음을 알려줍니다:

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
각 메서드의 두 번째 인수는 메시지를 받는 알림 수신 대상이며, 여기서는 `&User`입니다. 하나의 `impl` 안에 있는 모든 메서드는 동일한 알림 수신 대상 타입을 받습니다. 팀에도 알림을 보내려면 [Slack example](#slack-messages)처럼 메서드가 `&Team`을 받는 두 번째 `#[notification]` impl을 작성하세요.

<!-- Laravel calls these methods once for each notifiable, in the code that sends the notification, even when you queue it. URLs, configuration, and [context values](context.md) come from that code. The methods can't be `async`, so load what they need before you send. A method that can fail, such as one that builds a route URL, may return a `laravel::Result` of its message instead. An error fails the send before any message goes out. -->
Laravel은 알림을 큐에 넣는 경우에도 알림을 보내는 코드에서 각 알림 수신 대상마다 이 메서드들을 한 번씩 호출합니다. URL, 설정, [context values](context.md)은 해당 코드에서 가져옵니다. 이 메서드들은 `async`일 수 없으므로 전송하기 전에 필요한 데이터를 불러오세요. 라우트 URL을 생성하는 메서드처럼 실패할 수 있는 메서드는 대신 메시지를 담은 `laravel::Result`를 반환할 수 있습니다. 오류가 발생하면 어떤 메시지도 발송되기 전에 전송이 실패합니다.

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification, as in `InvoicePaid { invoice: invoice.clone() }`. -->
알림은 [mailable](mail.md#writing-mailables)처럼 자신의 데이터를 소유하므로, [fake](#testing)가 테스트를 위해 이를 보관할 수 있습니다. 전송 후에도 값이 필요하다면 `InvoicePaid { invoice: invoice.clone() }`에서처럼 값을 복제하여 알림에 넣으세요.

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `mail` returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
`mail`는 알림 수신 대상 하나가 받을 이메일을 반환합니다. 이는 derive로 생성한 mailable, [builds its message itself](mail.md#building-the-message-yourself)하는 mailable 또는 `Message`일 수 있습니다. `InvoicePaidEmail`는 derive로 생성한 mailable이며, 자신의 `name` 및 `invoice_id`를 사용하여 `resources/views/mail/invoice-paid-email.html`를 렌더링합니다:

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
Laravel은 알림 수신 대상의 주소를 이메일 수신자에 추가하므로, mailable에서는 수신자를 지정하지 않습니다. [Mail](mail.md#writing-mailables)에서는 뷰, 제목 및 첨부 파일을 다룹니다.

<a name="sms-messages"></a>
<!-- ### SMS messages -->
### SMS messages

<!-- `sms` returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead: -->
`sms`는 텍스트를 `String` 또는 `&str`로 반환하며, 이 텍스트는 `SMS_FROM` 번호에서 발송됩니다. 다른 번호에서 보내려면 대신 `sms::Message`를 반환하세요:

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
`slack`는 섹션과 버튼 같은 블록이 포함된 [`slack::Message`](slack.md#writing-messages)를 반환합니다. Slack 메시지는 일반적으로 사용자 한 명이 아닌 팀의 채널로 전송됩니다. 애플리케이션에 `slack_channel_id` 열이 있는 `Team` 모델이 있다고 가정해 보겠습니다. 이 두 번째 impl은 팀에 `InvoicePaid`를 전송합니다:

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
메시지는 팀의 [Slack route](#notifiables)로 전송됩니다. Slack 앱을 설정하고 누군가 버튼을 클릭할 때 코드를 실행하려면 [Slack](slack.md)를 참고하세요.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, such as `User` or `Team`. For each channel it receives, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to give its email address, phone number, or [Slack route](slack.md#routing-notifications). Say your users table has a nullable `phone` column: -->
알림 수신 대상은 `User` 또는 `Team`처럼 알림을 받는 타입입니다. 알림을 받는 각 채널에 대해 `ReceivesMail`, `ReceivesSms` 또는 `ReceivesSlack`를 구현하여 이메일 주소, 전화번호 또는 [Slack route](slack.md#routing-notifications)를 제공하세요. users 테이블에 null을 허용하는 `phone` 열이 있다고 가정해 보겠습니다:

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
이 메서드 중 하나가 `None`를 반환하면, 전송 시 오류 없이 해당 알림 수신 대상의 해당 채널을 건너뜁니다. 전화번호 없이 가입한 사용자도 이메일은 받습니다.

<!-- A notifiable needs an implementation for every channel its notifications build. Sending `InvoicePaid` to a type without `ReceivesSms` doesn't compile. -->
알림 수신 대상에는 알림이 생성하는 모든 채널에 대한 구현이 필요합니다. `ReceivesSms`이 없는 타입에 `InvoicePaid`을 보내면 컴파일되지 않습니다.

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, name its notifiables with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) their notifications, as they queue email, so the response doesn't wait for each provider. This handler charges an invoice and tells the customer: -->
알림을 보내려면 `notification::to`으로 알림 수신 대상을 지정한 다음 `queue` 또는 `send`를 호출하세요. 대부분의 핸들러에서는 이메일을 큐에 넣듯이 알림에도 [queue](#queueing-notifications)을 사용하여 응답이 각 프로바이더를 기다리지 않도록 해야 합니다. 다음 핸들러는 청구서의 요금을 청구하고 고객에게 알립니다:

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
`send`는 메시지를 즉시 보내고 각 프로바이더가 수락할 때까지 기다립니다. `to`은 단일 알림 수신 대상에 대한 참조, 알림 수신 대상의 슬라이스 또는 `Vec`, 참조의 `Vec`, 또는 [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)을 받습니다. 모든 팀에 한 번에 알리려면:

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

<!-- When a notification has impls for more than one notifiable type, as `InvoicePaid` does for users and teams, Rust can't infer the notifiable type from `&teams` or from an `Authenticated<User>`. Pass a slice, as above, or the user inside the `Authenticated`, as in `notification::to(&*user)`. A notification with one notifiable type accepts `&teams` and `&user` directly. -->
`InvoicePaid`에 사용자와 팀에 대한 구현이 있는 것처럼 알림에 둘 이상의 알림 수신 대상 타입에 대한 구현이 있으면, Rust는 `&teams`이나 `Authenticated<User>`에서 알림 수신 대상 타입을 추론할 수 없습니다. 위와 같이 슬라이스를 전달하거나, `notification::to(&*user)`처럼 `Authenticated` 안의 사용자를 전달하세요. 알림 수신 대상 타입이 하나인 알림은 `&teams`와 `&user`을 직접 받습니다.

<!-- Both `queue` and `send` build every message for every notifiable before they send any, so a template error or an invalid phone number sends nothing. Email goes through the default mailer, and text messages through the default SMS sender. If a provider rejects a message during `send`, the send stops and returns its error, and the messages before it stay sent. -->
`queue`과 `send` 모두 모든 알림 수신 대상의 모든 메시지를 생성한 후에 전송을 시작하므로, 템플릿 오류가 있거나 전화번호가 유효하지 않으면 아무것도 전송하지 않습니다. 이메일은 기본 메일러를 통해, 문자 메시지는 기본 SMS 발신기를 통해 전송됩니다. `send` 도중 프로바이더가 메시지를 거부하면 전송이 중단되고 해당 오류가 반환되며, 그 전에 전송된 메시지는 전송된 상태로 남습니다.

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. Before you await `queue`, you may delay the messages and choose the queue their jobs go to: -->
`queue`는 [queue worker](queues.md#running-the-worker)에서 메시지를 전송하며, 프로바이더에 오류가 발생하면 각 메시지를 재시도하므로 알림을 큐에 넣기 전에 워커를 시작하세요. `queue`를 await하기 전에 메시지 전송을 지연시키고 해당 작업을 넣을 큐를 선택할 수 있습니다:

```rust
use laravel::time::ToSpan;

notification::to(&user)
    .queue(InvoicePaid { invoice })
    .delay(5.minutes())
    .on_queue("notifications")
    .await?;
```

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue`는 [queued mail](mail.md#queueing-mail) 및 [queued SMS](sms.md#queueing-messages)와 마찬가지로 알림 수신 대상과 채널의 각 조합마다 작업 하나를 디스패치합니다. 사용자 3명과 채널 2개이면 작업 6개가 생성되며, 문자 메시지 전송에 실패하면 해당 문자 메시지만 재시도하고 이메일은 절대 재시도하지 않습니다.

<!-- Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Inside a database transaction, the jobs wait for the commit, and a rollback discards them. -->
`on_connection`과 `on_queue`이 없으면 이메일 작업은 `MAIL_QUEUE_CONNECTION`와 `MAIL_QUEUE`을, 문자 메시지 작업은 `SMS_QUEUE_CONNECTION`와 `SMS_QUEUE`를 사용하며, Slack 및 패키지 채널 작업은 기본 연결과 큐를 사용합니다. 데이터베이스 트랜잭션 안에서는 작업이 커밋을 기다리며, 롤백되면 폐기됩니다.

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, every notifiable receives every channel the notification has. Some users would rather not get a text message for every invoice. To let them choose, add a `channels` method that picks the channels each notifiable receives. Say your users table has an `sms_alerts` column that users set on their settings page: -->
기본적으로 모든 알림 수신 대상은 알림에 있는 모든 채널로 알림을 받습니다. 일부 사용자는 청구서마다 문자 메시지를 받고 싶지 않을 수 있습니다. 사용자가 선택할 수 있도록 각 알림 수신 대상이 알림을 받을 채널을 고르는 `channels` 메서드를 추가하세요. users 테이블에 사용자가 설정 페이지에서 설정하는 `sms_alerts` 열이 있다고 가정해 보겠습니다:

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
`channels`는 Laravel이 메시지를 만들기 전에 각 알림 수신 대상에 대해 한 번씩 실행됩니다. 대기하거나 실패할 수 없으므로 데이터베이스를 쿼리할 수 없습니다. 전송하기 전에 필요한 데이터를 알림 수신 대상이나 알림에 로드하세요.

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
사용자는 Discord처럼 Laravel이 채널을 제공하지 않는 곳에서 알림을 받고 싶어 할 수 있습니다. 패키지로 해당 채널을 추가할 수 있으며, 알림은 이메일 및 문자 메시지와 함께 해당 채널의 메시지를 만듭니다.

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, mark a method in your `#[notification]` impl with `#[via(..)]` and the channel's type. Say a `discord_notifications` package provides a `Discord` channel, which sends a `DiscordMessage` to a webhook URL: -->
패키지 채널을 통해 전송하려면 `#[notification]` impl의 메서드에 `#[via(..)]`와 채널 타입을 지정하세요. `discord_notifications` 패키지가 웹훅 URL로 `DiscordMessage`를 전송하는 `Discord` 채널을 제공한다고 가정해 보겠습니다:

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
알림 수신 대상은 `Receives<Discord>`를 구현하며, 이 트레이트의 `route` 메서드는 해당 채널의 알림을 받는 위치를 반환합니다. 라우트의 타입은 패키지가 결정합니다. users 테이블에 null을 허용하는 `discord_webhook_url` 열이 있다고 가정해 보겠습니다:

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

<!-- A `channels` method adds a package channel like any other, as in `channels.add(Discord)`. -->
`channels` 메서드는 `channels.add(Discord)`에서처럼 다른 채널과 동일한 방식으로 패키지 채널을 추가합니다.

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide: -->
채널은 `impl`에 `#[notification::channel]`가 지정된 유닛 구조체입니다. `impl`에는 라우트와 메시지를 받아 프로바이더가 메시지를 수락하면 반환하는 비동기 `send` 함수가 있습니다. 다음은 패키지가 제공할 Discord 채널입니다:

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
`send`의 인자 타입은 채널의 라우트 및 메시지 타입이 됩니다. 큐에 등록된 작업이 이들을 저장하므로 두 타입 모두 `Serialize`와 `Deserialize`를 구현해야 합니다. `send`는 애플리케이션 컨텍스트에서 실행되므로 설정을 읽고 API 토큰을 보유한 [config section](configuration.md#your-own-config-sections) 같은 서비스를 resolve할 수 있습니다.

<!-- The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters. -->
선택 사항인 `check` 함수는 알림이 각 메시지를 생성할 때 실행됩니다. 그러면 프로바이더가 거부할 메시지는 큐 워커가 아니라 메시지를 보내는 코드와 테스트에서 실패합니다. Discord의 2,000자 제한처럼 프로바이더가 문서에 명시한 제한에 사용하세요.

<!-- The queue stores the channel's jobs under its `name`, so pick a name that stays the same when you move or rename the type. -->
큐는 채널의 작업을 해당 채널의 `name` 아래에 저장하므로, 타입을 이동하거나 이름을 바꿔도 유지되는 이름을 선택하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests should check that your code sent a notification, not that a provider delivered it. `notification::fake()` records notifications instead of sending them. The fake still builds and renders each message as a real send would, so a template error or an invalid phone number fails the test: -->
대부분의 테스트는 프로바이더가 알림을 전달했는지가 아니라 코드가 알림을 보냈는지를 확인해야 합니다. `notification::fake()`는 알림을 보내는 대신 기록합니다. 이 페이크도 실제 전송과 마찬가지로 각 메시지를 생성하고 렌더링하므로, 템플릿 오류나 유효하지 않은 전화번호가 있으면 테스트가 실패합니다:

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
페이크는 각 알림을 생성된 메시지와 함께 보관하며, 알림 수신 대상마다 하나의 `SentNotification`를 유지하고 이를 조건식에 전달합니다. `notification()`는 보낸 알림을 반환하므로, 해당 필드를 테스트 데이터와 비교할 수 있습니다. `mail()`는 렌더링된 이메일을, `mailable::<InvoicePaidEmail>()`는 해당 이메일을 생성한 mailable을, `sms()`는 문자 메시지를, `message::<Slack>()` 또는 `message::<Discord>()`는 해당 채널의 메시지를 반환합니다. 위에서 전화번호가 없는 Taylor가 문자 메시지를 받지 못한 것처럼, 알림 수신 대상이 해당 채널로 알림을 받지 않았다면 각각 `None`를 반환합니다.

<!-- If your handler also tells the customer's team, create the team in the test and check its Slack message: -->
핸들러가 고객의 팀에도 알린다면, 테스트에서 팀을 생성하고 해당 팀의 Slack 메시지를 확인하세요:

```rust
use laravel::notification::Slack;

let team = create!(Team { slack_channel_id: "C0123ABCDEF" }).await?;

// Pay the invoice...

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>().is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

<!-- The fake has these assertions: -->
페이크는 다음 어설션을 제공합니다:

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
| 메서드 | 검증 또는 반환 내용 |
| --- | --- |
| `assert_sent::<T>()` | `T` 타입의 알림이 한 번 이상 전송되었거나 큐에 추가되었음 |
| `assert_sent_to::<T>(&notifiable)` | `T` 유형의 알림이 이 알림 수신 대상에게 전송되었거나 대기열에 추가되었음 |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | 이 알림 수신 대상에 대한 `T` 타입의 알림이 조건식을 만족함 |
| `assert_not_sent_to::<T>(&notifiable)` | 이 알림 수신 대상에게 `T` 유형의 알림이 전송되거나 대기열에 추가되지 않았음 |
| `assert_sent_where::<T>(predicate)` | 알림 대상 하나에 대한 `T` 타입의 알림이 조건식을 만족함 |
| `assert_sent_times::<T>(count)` | `T` 유형의 알림이 정확히 `count`개의 알림 수신 대상에 도달했는지 확인 |
| `assert_not_sent::<T>()` | `T` 유형의 알림이 전송되지도 큐에 추가되지도 않았음 |
| `assert_nothing_sent()` | 전송되거나 큐에 추가된 알림이 없음 |
| `sent::<T>()` | `T` 타입의 각 `SentNotification`과 해당 알림을 순서대로 반환 |

<!-- The fake records sent and queued notifications alike. `SentNotification::queued()` tells them apart. -->
페이크는 전송된 알림과 대기열에 추가된 알림을 모두 기록합니다. `SentNotification::queued()`로 둘을 구분할 수 있습니다.

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or the [SMS fake](sms.md#testing). Without it, those fakes record each notification's messages like any other email or text message. -->
알림 페이크가 활성화되어 있는 동안에는 알림이 [mail fake](mail.md#testing) 또는 [SMS fake](sms.md#testing)에 도달하지 않습니다. 알림 페이크가 없으면 해당 페이크들은 다른 이메일이나 문자 메시지와 마찬가지로 각 알림의 메시지를 기록합니다.
