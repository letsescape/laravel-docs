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
고객이 청구 금액을 결제하면 고객에게 이메일과 문자 메시지를 보내고 고객이 속한 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 해당 이벤트를 한 번 정의하고 채널별 메시지를 구성하며, Laravel은 지정한 모든 사용자나 팀에 해당 메시지를 전달합니다.

<!-- Laravel delivers notifications over email, SMS, Slack, and [custom package channels](#package-channels) like Discord. Email uses [mail](mail.md) and text messages use [SMS](sms.md), inheriting the configuration and queues from those guides, so configure each channel you plan to use first. -->
Laravel은 이메일, SMS, Slack 및 Discord와 같은 [custom package channels](#package-channels)을 통해 알림을 전달합니다. 이메일은 [mail](mail.md)을, 문자 메시지는 [SMS](sms.md)를 사용하며 해당 가이드의 설정과 큐를 그대로 사용하므로, 먼저 사용할 각 채널을 설정하세요.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (for example, an order receipt), send a [mailable](mail.md) directly. -->
알림은 짧게 작성하고 정보를 전달하는 데 집중하세요. 고유한 레이아웃과 첨부 파일이 있는 이메일 하나(예: 주문 영수증)를 보내려면 [mailable](mail.md)을 직접 보내세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- Each notification is a struct holding the data its messages need, paired with an `impl` block annotated with `#[notification]`. Define a `mail`, `sms`, or `slack` method for each channel the notification supports, typically in a module like `src/notifications.rs`. -->
각 알림은 메시지에 필요한 데이터를 담는 구조체와 `#[notification]` 어노테이션이 붙은 `impl` 블록으로 구성됩니다. 일반적으로 `src/notifications.rs`와 같은 모듈에 알림이 지원하는 각 채널의 `mail`, `sms` 또는 `slack` 메서드를 정의합니다.

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-messages). This notification alerts a user when their invoice is paid: -->
예를 들어, 애플리케이션에 `Invoice` [model](models.md)과 `InvoicePaidEmail` [mailable](#mail-messages)이 있다고 가정해 보겠습니다. 이 알림은 사용자의 청구 금액이 결제되면 해당 사용자에게 알립니다:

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
각 메서드의 두 번째 인수는 메시지를 받는 알림 수신 대상이며, 여기서는 `&User`입니다. 하나의 `impl`에 있는 모든 메서드는 동일한 알림 수신 대상 타입을 받습니다. 팀에도 알림을 보내려면 [Slack example](#slack-messages)에서처럼 메서드가 `&Team`을 받는 두 번째 `#[notification]` impl을 작성하세요.

<!-- Channel methods are synchronous, so load any related models or data you need before sending the notification. Because Laravel calls these methods in the handler or job that dispatches the notification, route URLs, configuration, and [context values](context.md) are available directly. If a channel method can fail (for example, when generating a route URL), return a `laravel::Result` instead; any error aborts the send before any messages are delivered. -->
채널 메서드는 동기식이므로 알림을 보내기 전에 필요한 관련 모델이나 데이터를 로드하세요. Laravel은 알림을 발송하는 핸들러나 작업에서 이러한 메서드를 호출하므로 라우트 URL, 설정 및 [context values](context.md)을 바로 사용할 수 있습니다. 채널 메서드가 실패할 수 있다면(예: 라우트 URL을 생성할 때) 대신 `laravel::Result`를 반환하세요. 오류가 발생하면 메시지가 하나라도 전달되기 전에 전송이 중단됩니다.

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification: `InvoicePaid { invoice: invoice.clone() }`. -->
알림은 [mailable](mail.md#writing-mailables)처럼 자신의 데이터를 소유하므로, [fake](#testing)이 테스트를 위해 알림을 보관할 수 있습니다. 전송 후에도 값이 필요하다면 해당 값을 복제하여 알림에 넣으세요: `InvoicePaid { invoice: invoice.clone() }`.

<a name="mail-messages"></a>
<!-- ### Mail messages -->
### Mail messages

<!-- `mail` returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
`mail`은 수신 대상 한 명이 받을 이메일을 반환합니다. 파생 Mailable, [builds its message itself](mail.md#building-the-message-yourself) 방식으로 직접 메시지를 구성하는 Mailable, 또는 `Message`를 반환할 수 있습니다. `InvoicePaidEmail`은 `name`과 `invoice_id`로 `resources/views/mail/invoice-paid-email.html`을 렌더링하는 파생 Mailable입니다.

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
Laravel은 수신 대상의 이메일 주소를 수신자로 자동 지정하므로 Mailable에서 `to`를 지정할 필요가 없습니다. 뷰, 제목, 첨부 파일에 관한 자세한 내용은 [Mail](mail.md#writing-mailables) 가이드를 참고하세요.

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

<!-- `slack` returns a [`slack::Message`](slack.md#writing-messages), with blocks like sections and buttons. Slack messages usually go to a team's channel rather than to one user. For example, suppose your application has a `Team` model with a `slack_channel_id` column: -->
`slack`는 섹션과 버튼 같은 블록이 포함된 [`slack::Message`](slack.md#writing-messages)를 반환합니다. Slack 메시지는 보통 개별 사용자가 아닌 팀 채널로 전송됩니다. 예를 들어 애플리케이션에 `slack_channel_id` 열이 있는 `Team` 모델이 있다고 가정해 보겠습니다:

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
메시지는 팀의 [Slack route](#notifiables)로 전송됩니다. Slack 앱 설정과 버튼 클릭 처리는 [Slack guide](slack.md)를 참고하세요.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, like `User` or `Team`. For each channel it supports, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to provide its email address, phone number, or [Slack route](slack.md#routing-notifications). Suppose your users table has a nullable `phone` column: -->
알림 수신 대상은 `User` 또는 `Team`처럼 알림을 받는 타입입니다. 지원하는 각 채널에 대해 `ReceivesMail`, `ReceivesSms` 또는 `ReceivesSlack`를 구현하여 이메일 주소, 전화번호 또는 [Slack route](slack.md#routing-notifications)를 제공합니다. users 테이블에 null을 허용하는 `phone` 열이 있다고 가정해 보겠습니다:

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
이 메서드 중 하나가 `None`을 반환하면 오류 없이 해당 수신 대상의 채널 전송을 건너뜁니다. 전화번호 없이 가입한 사용자도 이메일은 받습니다.

<!-- A notifiable needs an implementation for every channel its notifications build. Sending `InvoicePaid` to a type without `ReceivesSms` doesn't compile. -->
알림 수신 대상은 알림이 구성하는 모든 채널을 구현해야 합니다. `ReceivesSms`가 없는 타입에 `InvoicePaid`를 보내면 컴파일되지 않습니다.

<a name="sending-notifications"></a>
<!-- ## Sending notifications -->
## Sending notifications

<!-- To send a notification, specify its recipients with `notification::to`, then call `queue` or `send`. Most handlers should [queue](#queueing-notifications) notifications so HTTP responses don't wait on external providers. This handler charges an invoice and notifies the customer: -->
알림을 보내려면 `notification::to`로 수신자를 지정한 다음 `queue`나 `send`를 호출하세요. 대부분의 핸들러에서는 HTTP 응답이 외부 프로바이더를 기다리지 않도록 알림을 [queue](#queueing-notifications)에 넣는 것이 좋습니다. 다음 핸들러는 청구서를 결제하고 고객에게 알립니다.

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
`send`는 메시지를 즉시 전달하고 각 프로바이더가 메시지를 수락할 때까지 기다립니다. `to`는 단일 알림 수신 대상에 대한 참조, 알림 수신 대상의 슬라이스 또는 `Vec`, 참조의 `Vec`, [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user) 또는 `&invoice.user`이나 `&team.members`처럼 로드된 [relationship](model-relationships.md#eager-loading)를 받습니다. 여러 팀에 한 번에 알림을 보내려면:

```rust
let teams = Team::all().await?;

notification::to(&teams).send(WeeklySummary { report }).await?;
```

<!-- When a single notification implements `#[notification]` for more than one notifiable type, Rust can't infer the target type from `&Vec<T>`, `&Authenticated<T>`, or a loaded relationship wrapper. In that case, pass a slice or dereference the wrapper instead: -->
하나의 알림이 여러 수신 대상 타입에 `#[notification]`을 구현하면 Rust는 `&Vec<T>`, `&Authenticated<T>` 또는 불러온 연관관계 래퍼에서 대상 타입을 추론하지 못합니다. 이 경우 슬라이스를 전달하거나 래퍼를 역참조하세요.

```rust
let teams = Team::all().await?;

notification::to(teams.as_slice()).send(InvoicePaid { invoice }).await?;
```

<a name="queueing-notifications"></a>
<!-- ### Queueing notifications -->
### Queueing notifications

<!-- `queue` sends the messages from a [queue worker](queues.md#running-the-worker), which retries each message when its provider fails, so start a worker before you queue notifications. Before you await `queue`, you may delay the messages and choose the queue their jobs go to: -->
`queue`는 [queue worker](queues.md#running-the-worker)에서 메시지를 전송하며 프로바이더가 실패하면 각 메시지를 재시도합니다. 따라서 알림을 큐에 넣기 전에 워커를 시작하세요. `queue`를 await하기 전에 메시지를 지연시키고 잡을 보낼 큐를 선택할 수 있습니다.

```rust
use laravel::time::ToSpan;

notification::to(&user)
    .queue(InvoicePaid { invoice })
    .delay(5.minutes())
    .on_queue("notifications")
    .await?;
```

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) and [queued SMS](sms.md#queueing-messages) do. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue`는 [queued mail](mail.md#queueing-mail)과 [queued SMS](sms.md#queueing-messages)처럼 수신 대상과 채널 조합마다 잡 하나를 발송합니다. 사용자 세 명과 채널 두 개면 잡 여섯 개가 생성되며, 문자 메시지가 실패하면 해당 문자만 재시도하고 이메일은 재시도하지 않습니다.

<!-- Without `on_connection` and `on_queue`, email jobs use `MAIL_QUEUE_CONNECTION` and `MAIL_QUEUE`, text message jobs use `SMS_QUEUE_CONNECTION` and `SMS_QUEUE`, and Slack and package channel jobs use the default connection and queue. Email jobs also follow [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail). -->
`on_connection`과 `on_queue`을 지정하지 않으면 이메일 잡은 `MAIL_QUEUE_CONNECTION`과 `MAIL_QUEUE`를 사용하고, 문자 메시지 잡은 `SMS_QUEUE_CONNECTION`과 `SMS_QUEUE`를 사용하며, Slack 및 패키지 채널 잡은 기본 커넥션과 큐를 사용합니다. 이메일 잡은 [`MAIL_TRIES` and `MAIL_BACKOFF`](mail.md#queueing-mail)도 따릅니다.

<!-- If you queue a notification inside a [database transaction](database.md#transactions), Laravel waits to dispatch the jobs until the transaction commits. If the transaction rolls back, the queued notifications are discarded so users are never notified about changes that were not saved. -->
[database transaction](database.md#transactions) 안에서 알림을 큐에 넣으면 Laravel은 트랜잭션이 커밋될 때까지 잡 발송을 기다립니다. 트랜잭션이 롤백되면 큐에 넣은 알림을 버리므로 저장되지 않은 변경 사항을 사용자에게 알리지 않습니다.

<a name="choosing-channels"></a>
<!-- ## Choosing channels for each notifiable -->
## Choosing channels for each notifiable

<!-- By default, a notification is delivered on every channel defined in its `#[notification]` block. However, you may want to let individual users opt in or out of specific channels, or decide which channels to use based on the notification's data. To control delivery per recipient, add a `channels` method to your notification. For example, suppose your users table has an `sms_alerts` column configured on a settings page: -->
기본적으로 알림은 `#[notification]` 블록에 정의된 모든 채널로 전달됩니다. 그러나 사용자가 특정 채널을 선택하거나 거부하게 하거나 알림 데이터에 따라 채널을 결정할 수도 있습니다. 수신자별 전달을 제어하려면 알림에 `channels` 메서드를 추가하세요. 예를 들어 설정 페이지에서 관리하는 `sms_alerts` 컬럼이 사용자 테이블에 있다고 가정하겠습니다.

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
`channels`는 Laravel이 메시지를 구성하기 전에 수신 대상마다 한 번 실행됩니다. 대기하거나 실패할 수 없으므로 데이터베이스를 조회할 수 없습니다. 필요한 데이터는 전송 전에 수신 대상이나 알림에 불러오세요.

<a name="package-channels"></a>
<!-- ## Package channels -->
## Package channels

<!-- Your users may want notifications where Laravel has no channel, such as Discord. A package can add that channel, and your notifications build its messages next to their email and text messages. -->
사용자는 Discord처럼 Laravel에 기본 채널이 없는 곳에서 알림을 받고 싶을 수 있습니다. 패키지로 채널을 추가하면 이메일과 문자 메시지 옆에 해당 채널의 메시지도 구성할 수 있습니다.

<a name="sending-through-a-package-channel"></a>
<!-- ### Sending through a package channel -->
### Sending through a package channel

<!-- To send through a package channel, annotate a method in your `#[notification]` impl with `#[via(..)]` and the channel type. For example, suppose a `discord_notifications` package provides a `Discord` channel sending a `DiscordMessage` to a webhook URL: -->
패키지 채널로 보내려면 `#[notification]` 구현의 메서드에 `#[via(..)]`와 채널 타입을 지정하세요. 예를 들어 `discord_notifications` 패키지가 웹훅 URL에 `DiscordMessage`를 보내는 `Discord` 채널을 제공한다고 가정하겠습니다.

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
수신 대상은 `Receives<Discord>`를 구현하며, 이 트레이트의 `route` 메서드는 패키지가 정의한 목적지 값을 반환합니다. 사용자 테이블에 null을 허용하는 `discord_webhook_url` 컬럼이 있다고 가정하겠습니다.

```rust
impl Receives<Discord> for User {
    fn route(&self) -> Option<String> {
        self.discord_webhook_url.clone()
    }
}
```

<!-- As with built-in channels, a package channel is included by default whenever `Receives<Discord>::route` returns `Some`. If your notification defines a [`channels`](#choosing-channels) method to select channels per recipient, include the package channel by passing its channel type to `channels.add`: -->
내장 채널과 마찬가지로 `Receives<Discord>::route`가 `Some`을 반환하면 패키지 채널도 기본적으로 포함됩니다. 알림에 수신자별 채널을 선택하는 [`channels`](#choosing-channels) 메서드가 있다면 `channels.add`에 채널 타입을 전달하여 패키지 채널을 포함하세요.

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
`channels.add`에 전달하는 채널 타입은 타입 검사를 받습니다. 알림에 `#[via(Discord)]` 메서드가 있고 수신 대상이 `Receives<Discord>`를 구현해야 코드가 컴파일됩니다.

<a name="writing-a-channel"></a>
<!-- ### Writing a channel -->
### Writing a channel

<!-- A channel is a unit struct with `#[notification::channel]` on its `impl`. The `impl` holds an async `send` function that takes a route and a message, and returns once the provider accepts the message. This is the Discord channel the package would provide: -->
채널은 `impl`에 `#[notification::channel]`을 지정한 유닛 구조체입니다. `impl`은 라우트와 메시지를 받아 프로바이더가 메시지를 수락하면 반환하는 비동기 `send` 함수를 포함합니다. 패키지가 제공할 Discord 채널은 다음과 같습니다.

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
`send`의 인수 타입이 채널의 라우트 타입과 메시지 타입이 됩니다. 큐에 등록된 잡에 저장되므로 두 타입 모두 `Serialize`와 `Deserialize`를 구현해야 합니다. `send`은 애플리케이션 컨텍스트에서 실행되므로 설정을 읽고 API 토큰을 보유한 [config section](configuration.md#your-own-config-sections)를 포함한 서비스를 가져올 수 있습니다.

<!-- The optional `check` function runs on each message as the notification builds it. A message the provider would refuse then fails in the code that sends it, and in your tests, rather than on the queue worker. Use it for limits the provider documents, such as Discord's 2,000 characters. -->
선택 사항인 `check` 함수는 알림이 각 메시지를 생성할 때 해당 메시지에 대해 실행됩니다. 따라서 프로바이더가 거부할 메시지는 큐 워커에서가 아니라 메시지를 보내는 코드와 테스트에서 실패합니다. Discord의 2,000자 제한처럼 프로바이더가 문서에 명시한 제한에 사용하세요.

<!-- When `send` returns an error, a queued notification tries again, unless the error came from a `4xx` response other than `408`, `409`, or `429`. The error that `ensure_successful` returns for a deleted webhook's `404` already stops the retries. If your channel sends through a provider's own client crate, or the provider reports failures another way, return a `laravel::queue::Refused` error for a message that can never be delivered. For example, if a chat provider's reply has an `error` field that says the user blocked your bot, `send` may check it before it returns: -->
`send`가 오류를 반환하면 큐에 추가된 알림은 다시 시도됩니다. 단, 오류가 `408`, `409`, `429` 이외의 `4xx` 응답에서 발생한 경우에는 다시 시도하지 않습니다. 삭제된 웹훅의 `404`에 대해 `ensure_successful`가 반환하는 오류는 이미 재시도를 중단합니다. 채널이 프로바이더 자체 클라이언트 크레이트를 통해 전송하거나 프로바이더가 다른 방식으로 실패를 보고하는 경우, 절대 전달될 수 없는 메시지에 대해서는 `laravel::queue::Refused` 오류를 반환합니다. 예를 들어 채팅 프로바이더의 응답에 사용자가 봇을 차단했다고 알리는 `error` 필드가 있다면, `send`가 반환하기 전에 이를 확인할 수 있습니다.

```rust
use laravel::queue::Refused;

if reply.error.as_deref() == Some("bot_blocked") {
    return Err(Refused::new("the user blocked the bot").into());
}
```

<!-- The reason you pass to `Refused::new` appears in your logs and with the failed job, so leave out secrets such as a webhook URL. -->
`Refused::new`에 전달하는 이유는 로그와 실패한 잡에 표시되므로 웹훅 URL과 같은 비밀 정보는 제외합니다.

<!-- When you queue a notification for a custom channel, Laravel records the channel's `name` in the queued job payload so workers know which channel's `send` function to invoke. If you omit `name`, Laravel defaults to the struct's full Rust module path (for example, `discord_notifications::channels::Discord`). -->
사용자 정의 채널의 알림을 큐에 등록하면 Laravel은 워커가 어느 채널의 `send` 함수를 호출해야 하는지 알 수 있도록 큐에 등록된 작업의 페이로드에 채널의 `name`를 기록합니다. `name`를 생략하면 Laravel은 구조체의 전체 Rust 모듈 경로(예: `discord_notifications::channels::Discord`)를 기본값으로 사용합니다.

<!-- Giving your channel an explicit `name` decouples queued jobs from your module layout. That way, if you later move the struct to another module or rename it, jobs already sitting in the queue continue to run without failing: -->
채널에 명시적인 `name`를 지정하면 큐에 등록된 작업이 모듈 구조에 의존하지 않게 됩니다. 따라서 나중에 구조체를 다른 모듈로 옮기거나 이름을 바꾸더라도 이미 큐에 있는 작업은 실패하지 않고 계속 실행됩니다:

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
대부분의 테스트에서는 프로바이더의 전달 여부보다 코드가 알림을 보냈는지 확인하는 것이 좋습니다. `notification::fake()`는 실제 전송 대신 알림을 기록합니다. 실제 전송과 동일하게 각 메시지를 구성하고 렌더링하므로 템플릿 오류나 잘못된 전화번호가 있으면 테스트가 실패합니다.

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
조건 함수에 전달되는 각 `SentNotification`은 `notification()`으로 원래 알림을 제공하고, `queued()`로 동기 전송 대신 큐에 넣었는지 확인할 수 있게 합니다. `mail()`로 렌더링된 이메일을, `mailable::<M>()`으로 이를 구성한 Mailable 구조체를 확인할 수도 있습니다.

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
해당 수신 대상에서 채널을 건너뛰었다면 각 채널 접근자는 `None`을 반환합니다. 예를 들어 위의 Taylor는 전화번호가 없으므로 `sent.sms()`가 `None`입니다. SMS가 전송됐다면 `sms()`로 메시지를 확인하세요.

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.sms().is_some_and(|sms| sms.text().contains("Thanks!"))
});
```

<!-- For Slack and custom package channels, pass the channel type to `message::<C>()` to inspect the built message: -->
Slack과 사용자 지정 패키지 채널은 `message::<C>()`에 채널 타입을 지정하여 구성된 메시지를 확인하세요.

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
fake는 다음 검증 메서드를 제공합니다.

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
| `assert_sent::<T>()` | `T` 유형의 알림이 한 번 이상 전송되었거나 대기열에 추가되었음 |
| `assert_sent_to::<T>(&notifiable)` | `T` 타입의 알림이 이 알림 수신 대상에게 전송되었거나 큐에 추가되었는지 확인 |
| `assert_sent_to_where::<T>(&notifiable, predicate)` | 이 알림 수신 대상에 대한 `T` 유형의 알림이 조건자를 만족함 |
| `assert_not_sent_to::<T>(&notifiable)` | 이 알림 수신 대상에게 `T` 유형의 알림이 전송되거나 대기열에 추가되지 않았음 |
| `assert_sent_where::<T>(predicate)` | 한 알림 수신 대상에 대한 `T` 타입의 알림이 조건자를 만족함 |
| `assert_sent_times::<T>(count)` | `T` 유형의 알림이 정확히 `count`개의 알림 수신 대상에 도달했는지 확인 |
| `assert_not_sent::<T>()` | `T` 유형의 알림이 전송되거나 대기열에 추가되지 않았음 |
| `assert_nothing_sent()` | 전송되거나 대기열에 추가된 알림이 없음 |
| `sent::<T>()` | `T` 타입의 각 `SentNotification`과 해당 알림을 순서대로 반환 |

<!-- The fake records both sent and queued notifications; use `SentNotification::queued()` to distinguish between them. -->
fake는 전송한 알림과 큐에 넣은 알림을 모두 기록합니다. `SentNotification::queued()`로 구분하세요.

<!-- While the notification fake is active, notifications do not reach the [mail fake](mail.md#testing) or [SMS fake](sms.md#testing). Without it, those fakes record notification messages alongside regular emails and text messages. -->
알림 fake가 활성화된 동안 알림은 [mail fake](mail.md#testing)나 [SMS fake](sms.md#testing)에 전달되지 않습니다. 알림 fake가 없으면 이 fake들이 일반 이메일과 문자 메시지뿐 아니라 알림 메시지도 기록합니다.
