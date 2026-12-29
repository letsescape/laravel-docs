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
고객이 청구 금액을 결제하면 고객에게 이메일과 문자 메시지를 보내고 고객이 속한 팀의 Slack 채널에 결제 내역을 게시할 수 있습니다. 알림은 해당 이벤트를 한 번 정의하고 채널별 메시지를 구성하며, Laravel은 지정한 모든 사용자나 팀에 해당 메시지를 전달합니다.

<!-- Laravel delivers notifications over [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications), and [package channels](#package-channels) like Discord. The first half of this guide covers what every notification has in common. The sections after it cover each channel's setup and messages, so you may read only the ones you use. -->
Laravel은 [email](#mail-notifications), [SMS](#sms-notifications), [Slack](#slack-notifications) 및 Discord 같은 [package channels](#package-channels)을 통해 알림을 전달합니다. 이 가이드의 전반부에서는 모든 알림의 공통 사항을 다룹니다. 이후 섹션에서는 각 채널의 설정과 메시지를 다루므로 사용하는 채널의 섹션만 읽어도 됩니다.

<!-- Keep notifications short and informational. To send one email with its own layout and attachments (for example, an order receipt), send a [mailable](mail.md) directly. -->
알림은 짧게 작성하고 정보를 전달하는 데 집중하세요. 고유한 레이아웃과 첨부 파일이 있는 이메일 하나(예: 주문 영수증)를 보내려면 [mailable](mail.md)을 직접 보내세요.

<a name="writing-notifications"></a>
<!-- ## Writing notifications -->
## Writing notifications

<!-- Each notification is a struct holding the data its messages need, paired with an `impl` block annotated with `#[notification]`. Define a `mail`, `sms`, or `slack` method for each channel the notification supports, typically in a module like `src/notifications.rs`. -->
각 알림은 메시지에 필요한 데이터를 담는 구조체와 `#[notification]` 어노테이션이 붙은 `impl` 블록으로 구성됩니다. 일반적으로 `src/notifications.rs`와 같은 모듈에 알림이 지원하는 각 채널의 `mail`, `sms` 또는 `slack` 메서드를 정의합니다.

<!-- For example, suppose your application has an `Invoice` [model](models.md) and an `InvoicePaidEmail` [mailable](#mail-notifications). This notification alerts a user when their invoice is paid: -->
예를 들어 애플리케이션에 `Invoice` [model](models.md)과 `InvoicePaidEmail` [mailable](#mail-notifications)이 있다고 가정해 보겠습니다. 다음 알림은 사용자의 청구서가 결제되면 사용자에게 알려줍니다.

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
각 메서드의 두 번째 인수는 메시지를 받는 알림 수신 대상이며, 여기서는 `&User`입니다. 하나의 `impl`에 있는 모든 메서드는 같은 알림 수신 대상 타입을 받습니다. 팀에도 알림을 보내려면 [Slack example](#slack-notifications)에서처럼 메서드가 `&Team`을 받는 두 번째 `#[notification]` impl을 작성합니다.

<!-- Channel methods are synchronous, so load any related models or data you need before sending the notification. Because Laravel calls these methods in the handler or job that dispatches the notification, route URLs, configuration, and [context values](context.md) are available directly. If a channel method can fail (for example, when generating a route URL), return a `laravel::Result` instead; any error aborts the send before any messages are delivered. -->
채널 메서드는 동기식이므로 알림을 보내기 전에 필요한 관련 모델이나 데이터를 로드하세요. Laravel은 알림을 발송하는 핸들러나 작업에서 이러한 메서드를 호출하므로 라우트 URL, 설정 및 [context values](context.md)을 바로 사용할 수 있습니다. 채널 메서드가 실패할 수 있다면(예: 라우트 URL을 생성할 때) 대신 `laravel::Result`를 반환하세요. 오류가 발생하면 메시지가 하나라도 전달되기 전에 전송이 중단됩니다.

<!-- A notification owns its data, as a [mailable](mail.md#writing-mailables) does, so the [fake](#testing) can keep it for your tests. When you still need a value after sending, clone it into the notification: `InvoicePaid { invoice: invoice.clone() }`. -->
알림은 [mailable](mail.md#writing-mailables)처럼 자신의 데이터를 소유하므로, [fake](#testing)이 테스트를 위해 알림을 보관할 수 있습니다. 전송 후에도 값이 필요하다면 해당 값을 복제하여 알림에 넣으세요: `InvoicePaid { invoice: invoice.clone() }`.

<a name="notifiables"></a>
<!-- ## Notifiables -->
## Notifiables

<!-- A notifiable is a type that receives notifications, like `User` or `Team`. For each channel it supports, implement `ReceivesMail`, `ReceivesSms`, or `ReceivesSlack` to provide its email address, phone number, or [Slack route](#routing-slack-notifications). Suppose your users table has a nullable `phone` column: -->
알림 수신 대상은 `User`나 `Team`처럼 알림을 받는 타입입니다. 지원하는 각 채널에 대해 `ReceivesMail`, `ReceivesSms` 또는 `ReceivesSlack`를 구현하여 이메일 주소, 전화번호 또는 [Slack route](#routing-slack-notifications)를 제공합니다. users 테이블에 nullable `phone` 컬럼이 있다고 가정해 보겠습니다.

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

<!-- `queue` dispatches one job for each notifiable and channel, as [queued mail](mail.md#queueing-mail) does. Three users and two channels make six jobs, and a failed text message retries only that text message, never the email. -->
`queue`는 [queued mail](mail.md#queueing-mail)과 마찬가지로 알림 수신 대상과 채널마다 잡을 하나씩 디스패치합니다. 사용자 세 명과 채널 두 개라면 잡이 여섯 개 생성되며, 문자 메시지 전송에 실패하면 해당 문자 메시지만 재시도하고 이메일은 재시도하지 않습니다.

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

<a name="mail-notifications"></a>
<!-- ## Mail notifications -->
## Mail notifications

<!-- Notification emails go out through the mailer you set up in the [Mail](mail.md#configuration) guide. The `mail` method returns the email one notifiable receives. It may be a derived mailable, a mailable that [builds its message itself](mail.md#building-the-message-yourself), or a `Message`. `InvoicePaidEmail` is a derived mailable, which renders `resources/views/mail/invoice-paid-email.html` with its `name` and `invoice_id`: -->
알림 이메일은 [Mail](mail.md#configuration) 가이드에서 설정한 메일러를 통해 전송됩니다. `mail` 메서드는 알림 수신 대상 한 명이 받는 이메일을 반환합니다. 이는 파생 mailable, 메시지를 직접 빌드하는([builds its message itself](mail.md#building-the-message-yourself)) mailable 또는 `Message`일 수 있습니다. `InvoicePaidEmail`은 파생 mailable로, `name`과 `invoice_id`를 사용하여 `resources/views/mail/invoice-paid-email.html`을 렌더링합니다.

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
Laravel은 알림 수신 대상의 이메일 주소를 수신자로 자동 지정하므로 mailable에서 `to`를 지정할 필요가 없습니다. 뷰, 제목, 첨부 파일에 관한 자세한 내용은 [writing mailables](mail.md#writing-mailables)을 참고하세요.

<a name="sms-notifications"></a>
<!-- ## SMS notifications -->
## SMS notifications

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. Laravel sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
문자 메시지는 이메일을 확인하지 않는 사용자에게도 전달되므로 로그인 코드와 긴급 알림에 적합합니다. Laravel은 프로덕션 환경에서 [Telnyx](https://telnyx.com)를 통해 문자 메시지를 전송하고, 개발 환경에서는 로그에 기록합니다.

<!-- A notification's `sms` method returns the text as a `String` or a `&str`, which goes out from your `SMS_FROM` number. To send from another number, return an `sms::Message` instead: -->
알림의 `sms` 메서드는 문자 메시지를 `String` 또는 `&str`로 반환하며, 메시지는 `SMS_FROM` 번호에서 발송됩니다. 다른 번호에서 발송하려면 대신 `sms::Message`를 반환합니다:

```rust
use laravel::sms;

fn sms(&self, _user: &User) -> sms::Message {
    sms::Message::new(format!("Invoice #{} is paid.", self.invoice.id)).from("+15555550199")
}
```

<!-- Keep texts short. Telnyx splits a long message into segments and bills for each one. A segment holds 160 characters, or 70 when the text includes emoji or other special characters. -->
문자 메시지는 짧게 작성하세요. Telnyx는 긴 메시지를 세그먼트로 나누고 각 세그먼트에 대해 요금을 청구합니다. 세그먼트 하나에는 160자를 담을 수 있으며, 이모지나 기타 특수 문자가 포함된 경우에는 70자를 담을 수 있습니다.

<a name="configuring-telnyx"></a>
<!-- ### Configuring Telnyx -->
### Configuring Telnyx

<!-- New applications write text messages to your log, so you can't text anyone by accident. The log shows each recipient, but not the message. To read messages during development, raise the log level for SMS: -->
새 애플리케이션은 문자 메시지를 로그에 기록하므로 실수로 다른 사람에게 문자를 보낼 일이 없습니다. 로그에는 각 수신자가 표시되지만 메시지는 표시되지 않습니다. 개발 중에 메시지를 읽으려면 SMS의 로그 레벨을 높이세요:

```ini
LOG_LEVEL=info,laravel::sms=debug
```

<!-- To send real text messages, create an API key in the Telnyx portal, then select the `telnyx` sender: -->
실제 문자 메시지를 발송하려면 Telnyx 포털에서 API 키를 생성한 다음 `telnyx` 발신자를 선택하세요:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyx가 메시지를 발송할 번호를 알 수 있도록 `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID` 또는 둘 다 설정하세요. 메시징 프로필만 설정하면 Telnyx가 해당 프로필의 번호 풀에서 번호를 선택합니다.

<!-- A send succeeds once Telnyx accepts the message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the Telnyx portal, not in an error from Laravel. -->
Telnyx가 메시지를 수락하면 발송은 성공한 것으로 처리되지만, 이동통신사가 전달을 거부할 수 있습니다. 예를 들어 미국 이동통신사는 10DLC에 등록되지 않은 번호에서 발송된 메시지를 차단합니다. 이러한 실패는 Laravel 오류가 아닌 Telnyx 포털에서 확인할 수 있습니다.

<a name="phone-numbers"></a>
<!-- #### Phone numbers -->
#### Phone numbers

<!-- When you store your users' phone numbers, be sure to include the `+` and country code, as in `+15555550123`. Without them, Laravel can't tell which country a number belongs to, and the message will fail to send. Don't worry about how the rest of the number is formatted, though. Something like `+1 (555) 555-0123` works just fine. -->
사용자의 전화번호를 저장할 때는 `+15555550123`처럼 `+`와 국가 코드를 반드시 포함하세요. 이를 포함하지 않으면 Laravel이 번호가 어느 국가에 속하는지 알 수 없어 메시지 발송에 실패합니다. 다만 나머지 번호의 형식은 걱정하지 않아도 됩니다. `+1 (555) 555-0123`와 같은 형식도 정상적으로 작동합니다.

<a name="sending-a-text-without-a-notification"></a>
<!-- ### Sending a text without a notification -->
### Sending a text without a notification

<!-- Some texts don't need a notification, such as a sign-in code that only ever goes to one phone. Pass the number to `sms::to`, then call `send` or `queue`: -->
한 전화번호로만 전송되는 로그인 코드처럼 일부 문자 메시지에는 알림이 필요하지 않습니다. `sms::to`에 번호를 전달한 다음 `send` 또는 `queue`를 호출하세요:

```rust
use laravel::sms;

sms::to("+15555550123").send("Your sign-in code is 913642.").await?;

sms::to("+15555550123").queue("Your order shipped.").await?;
```

<!-- A queued text is encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
큐에 넣은 문자 메시지는 애플리케이션 키로 암호화되므로 로그인 코드를 큐에 넣을 수 있습니다. 다른 모든 잡과 마찬가지로 현재 [database transaction](queues.md#database-transactions)이 커밋될 때까지 기다리며, 롤백되면 버려집니다. 재시도할 때마다 Telnyx에 동일한 멱등성 키를 전송하므로 고객에게 문자 메시지가 두 번 전송되지 않습니다.

<!-- To send from a second Telnyx account or messaging profile, register a named sender in `src/app.rs`: -->
두 번째 Telnyx 계정이나 메시징 프로필에서 전송하려면 `src/app.rs`에 이름이 지정된 발신자를 등록합니다:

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
발신자의 `from` 번호는 해당 발신자가 보내는 메시지에서 `SMS_FROM`을 대신하며, 설정되지 않은 경우 `SMS_FROM`를 사용합니다. 메시지 자체에 번호를 설정하면 두 설정보다 우선합니다.

<!-- Then name the sender when you send a text. Notifications always use the default sender: -->
그런 다음 문자 메시지를 보낼 때 발신자 이름을 지정합니다. 알림은 항상 기본 발신자를 사용합니다:

```rust
sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<!-- In your tests, `sms::fake()` records these texts instead of sending them: -->
테스트에서 `sms::fake()`는 이 문자 메시지를 전송하는 대신 기록합니다:

```rust
let sms = sms::fake();

app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

sms.assert_sent_where(|message| {
    message.to() == "+15555550123" && message.text().contains("has shipped")
});
```

<!-- For texts that you queue, use `assert_queued_where` instead. To check that nothing was sent or queued, use `assert_nothing_sent`. -->
큐에 넣은 문자 메시지에는 대신 `assert_queued_where`를 사용합니다. 전송되거나 큐에 들어간 메시지가 없는지 확인하려면 `assert_nothing_sent`를 사용합니다.

<a name="slack-notifications"></a>
<!-- ## Slack notifications -->
## Slack notifications

<!-- Many teams already monitor Slack for deploys, payments, and operational alerts, making it a natural place to deliver notifications. Laravel sends them as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that trigger application code directly, such as refunding an invoice from a payment alert. -->
많은 팀이 배포, 결제, 운영 알림을 확인하기 위해 이미 Slack을 모니터링하고 있으므로 Slack은 알림을 전달하기에 자연스러운 곳입니다. Laravel은 섹션, 필드, 이미지와 애플리케이션 코드를 직접 실행하는 대화형 버튼이 포함된 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 알림을 전송합니다. 예를 들어 결제 알림에서 인보이스를 환불할 수 있습니다.

<!-- A notification's `slack` method returns a `slack::Message`. Slack messages usually go to a team's channel rather than to one user, so this example notifies a `Team`: -->
알림의 `slack` 메서드는 `slack::Message`를 반환합니다. Slack 메시지는 일반적으로 한 명의 사용자가 아닌 팀의 채널로 전송되므로, 이 예제에서는 `Team`에 알림을 보냅니다:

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
전송하기 전에 Slack 앱을 설정하고([set up a Slack app](#setting-up-a-slack-app)), 각 팀이 사용하는 채널([which channel each team uses](#routing-slack-notifications))을 Laravel에 알려줍니다.

<a name="setting-up-a-slack-app"></a>
<!-- ### Setting up a Slack app -->
### Setting up a Slack app

<!-- The Slack app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (alerts for your team, for example): -->
Slack 앱은 메시지를 게시하는 봇이며, 해당 토큰은 `SLACK_BOT_TOKEN`에 설정합니다. 자체 워크스페이스에 게시하려면(예: 팀에 알림을 보내려면) 다음을 따릅니다:

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)를 열고 **Create New App**을 선택한 다음 **From scratch**를 선택합니다. 앱 이름을 지정하고 워크스페이스를 선택합니다.
2. **OAuth & Permissions**를 엽니다. **Bot Token Scopes**에서 `chat:write`를 추가합니다.
3. **Install to Workspace**를 선택한 다음 **Allow**를 선택합니다.
4. `xoxb-`로 시작하는 **Bot User OAuth Token**을 `SLACK_BOT_TOKEN`에 복사합니다.
5. 앱이 게시할 각 채널에 `/invite @YourApp`를 입력하여 앱을 초대합니다.

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
초대 없이 모든 공개 채널에 게시하려면 `chat:write.public` 스코프도 추가합니다. 비공개 채널에는 항상 초대가 필요합니다.

<!-- When your messages include buttons or menus, also configure `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). If you only post to your customers' workspaces, leave `SLACK_BOT_TOKEN` unset and follow [posting to your users' workspaces](#posting-to-your-users-workspaces) instead. -->
메시지에 버튼이나 메뉴가 포함된 경우 인터랙션을 수신하도록([receiving interactions](#receiving-interactions)) `SLACK_SIGNING_SECRET`도 설정합니다. 고객의 워크스페이스에만 게시한다면 `SLACK_BOT_TOKEN`를 설정하지 않은 상태로 두고, 대신 사용자 워크스페이스에 게시하는 방법([posting to your users' workspaces](#posting-to-your-users-workspaces))을 따릅니다.

<a name="routing-slack-notifications"></a>
<!-- ### Routing Slack notifications -->
### Routing Slack notifications

<!-- A notifiable implements `ReceivesSlack` to say where its Slack messages go. Suppose your teams table has a nullable `slack_channel_id` column: -->
알림을 받는 대상은 `ReceivesSlack`를 구현하여 Slack 메시지를 보낼 위치를 지정합니다. teams 테이블에 nullable `slack_channel_id` 컬럼이 있다고 가정해 보겠습니다:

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
`Route::channel`은 채널 ID(`C0123ABCDEF`) 또는 이름(`#ops`)을 받습니다. 채널 이름이 변경된 후에도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack에서 해당 채널의 상세 정보 하단에 있습니다. Slack 앱 설정의 **App Home** 아래에서 **Messages Tab**을 활성화한 후 사용자 ID(`U0123ABCDEF`)를 전달하면 해당 사용자가 앱과 주고받는 다이렉트 메시지에 게시됩니다.

<!-- If you don't want to manage a bot token, use `Route::webhook` with the URL of a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead. This lets a customer paste a webhook URL into their notification settings. Each webhook posts to the one channel picked when it was created, and always uses your app's name and icon. -->
봇 토큰을 관리하고 싶지 않다면 대신 Slack 인커밍 웹훅([incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks))의 URL과 함께 `Route::webhook`을 사용합니다. 이렇게 하면 고객이 알림 설정에 웹훅 URL을 붙여 넣을 수 있습니다. 각 웹훅은 생성할 때 선택한 하나의 채널에 게시하며, 항상 앱의 이름과 아이콘을 사용합니다.

<a name="writing-slack-messages"></a>
<!-- ### Writing Slack messages -->
### Writing Slack messages

<!-- Every message starts with plain text. When a message also has blocks, Slack shows this text in desktop and mobile alerts and gives it to screen readers, so it should say the same thing as the blocks: -->
모든 메시지는 일반 텍스트로 시작합니다. 메시지에 블록도 있으면 Slack은 데스크톱과 모바일 알림에 이 텍스트를 표시하고 스크린 리더에 전달하므로, 텍스트는 블록과 같은 내용을 담아야 합니다:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="blocks"></a>
<!-- #### Blocks -->
#### Blocks

<!-- A line of text is enough for a simple alert, but some messages deserve a bit more structure. Slack messages can be built from blocks, which are pieces like headers, sections, images, and rows of buttons. For example, a message about a paid invoice might show the amount and plan side by side, with a button to view the invoice underneath: -->
간단한 알림에는 텍스트 한 줄이면 충분하지만, 일부 메시지에는 좀 더 구조가 필요합니다. Slack 메시지는 헤더, 섹션, 이미지, 버튼 행과 같은 요소인 블록으로 구성할 수 있습니다. 예를 들어 결제된 송장에 관한 메시지에는 금액과 플랜을 나란히 표시하고, 그 아래에 송장을 확인하는 버튼을 둘 수 있습니다:

![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- To add blocks to a message, chain their methods on `Message`. Slack displays them from top to bottom, in the order you add them: -->
메시지에 블록을 추가하려면 `Message`에서 해당 메서드를 체이닝합니다. Slack은 블록을 추가한 순서대로 위에서 아래로 표시합니다:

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
| 메서드 | 추가되는 항목 |
| --- | --- |
| `header(text)` | 크고 굵은 일반 텍스트 |
| `section(section)` | `Section` 또는 이를 위한 텍스트 |
| `divider()` | 블록 사이의 선 |
| `image(url, alt_text)` | 이미지 |
| `actions(elements)` | 나란히 배치된 버튼과 메뉴 |
| `context(elements)` | 작은 텍스트와 이미지 |
| `block(block)` | 빌더가 없는 블록(예: `rich_text`)에 사용하는 `serde_json::Value`를 포함한 모든 [Block Kit block](https://docs.slack.dev/reference/block-kit/blocks) |

<!-- A `Section` can contain markdown text, up to ten two-column fields, and a single accessory element (a button, menu, or image). `actions` and `context` accept an array of homogeneous elements, or a tuple when mixing element types (for example, `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`). -->
`Section`에는 마크다운 텍스트, 최대 10개의 2열 필드, 하나의 보조 요소(버튼, 메뉴 또는 이미지)를 포함할 수 있습니다. `actions`와 `context`는 같은 타입의 요소로 이루어진 배열을 받으며, 요소 타입을 혼합할 때는 튜플을 받습니다(예: `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`).

<!-- Use `Button::link(label, url)` to open a URL and `Button::action(label, action)` to trigger an [interactive action](#writing-actions). Chain `.primary()` for a green button, `.danger()` for a red button, and `.confirm("Refund $1,200?")` to require confirmation before firing the action. -->
`Button::link(label, url)`를 사용해 URL을 열고, `Button::action(label, action)`을 사용해 인터랙티브 액션([interactive action](#writing-actions))을 실행합니다. 초록색 버튼을 사용하려면 `.primary()`를, 빨간색 버튼을 사용하려면 `.danger()`를, 액션 실행 전에 확인을 요구하려면 `.confirm("Refund $1,200?")`를 체이닝합니다.

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print `message.builder_url()`, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> 메시지를 설계하는 동안 레이아웃을 확인하려면 `message.builder_url()`을 출력합니다. 이 URL을 열면 작성한 블록이 미리 로드된 Slack Block Kit Builder가 열립니다.

<a name="text-and-escaping"></a>
<!-- #### Text and escaping -->
#### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, including `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`를 마크업으로 해석합니다. 예를 들어 `<!channel>`은 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. Laravel은 메시지에 전달하는 모든 문자열에서 이 문자들을 이스케이프하므로, 고객이 자신의 이름을 `<!channel>`로 지정하더라도 채널 전체에 알림을 보낼 수 없습니다. `*bold*`, `_italic_`, `` `code` ``을 비롯한 Slack의 다른 서식은 문자열에서 계속 작동합니다.

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
멘션, 링크, 날짜를 보내려면 `slack::Markdown`를 생성합니다. Laravel은 이를 그대로 전송합니다:

<!--
| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!` that escapes interpolated arguments unless they are `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user (`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself (for example, `<!here>`) |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!`처럼 서식을 지정하며, 보간된 인수가 `Markdown`가 아닌 경우 이스케이프하는 Markdown |
| `slack::mention(user_id)` | 사용자에게 알림을 보내는 멘션(`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | 레이블이 이스케이프된 링크 |
| `slack::date(timestamp)` | 각 독자가 자신의 시간대로 보는 날짜와 시간 |
| `Markdown::raw(markup)` | 직접 작성한 마크업(예: `<!here>`) |

<!-- Combine them with `markdown!`: -->
`markdown!`로 이들을 조합합니다:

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
사용자가 작성한 텍스트를 `Markdown::raw`에 절대 전달하지 마세요.

<a name="message-options"></a>
<!-- #### Message options -->
#### Message options

<!-- Beyond blocks, `Message` supports options for threading and link previews: call `thread(ts)` to reply inside an existing thread, `reply_broadcast()` to also echo the reply to the channel, and `unfurl_links(false)` or `unfurl_media(false)` to disable automatic previews. -->
`Message`는 블록 외에도 스레드와 링크 미리보기를 위한 옵션을 지원합니다. 기존 스레드에 답글을 달려면 `thread(ts)`를, 답글을 채널에도 표시하려면 `reply_broadcast()`를 호출합니다. 자동 미리보기를 비활성화하려면 `unfurl_links(false)` 또는 `unfurl_media(false)`를 호출합니다.

<!-- To post under another name or icon (a "Deploy bot" with a rocket, for example), call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them: -->
다른 이름이나 아이콘으로 게시하려면(예를 들어 로켓 아이콘을 사용하는 "Deploy bot") `username(name)`, `icon_emoji(":rocket:")` 또는 `icon_url(url)`를 호출합니다. 이 옵션에는 `chat:write.customize` 스코프가 필요하며, 웹훅에서는 이 옵션을 무시합니다:

```rust
use laravel::slack::Message;

Message::new("Deploy finished.")
    .thread(&self.thread_ts)
    .unfurl_links(false)
    .username("Deploy bot")
    .icon_emoji(":rocket:")
```

<!-- Slack limits the size of a message, such as 50 blocks and 3,000 characters of text in a section. Laravel checks these limits before it sends anything, so a message that's too large fails in your tests too. -->
Slack은 메시지 크기를 제한합니다. 예를 들어 블록은 50개, 섹션의 텍스트는 3,000자로 제한됩니다. Laravel은 전송하기 전에 이러한 제한을 확인하므로, 너무 큰 메시지는 테스트에서도 실패합니다.

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel`과 같은 Slack 오류와 함께 전송이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ### Buttons and menus -->
### Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**Refund** 버튼이 있는 결제 알림이나 우선순위를 설정하는 메뉴가 있는 인시던트처럼 일부 메시지는 응답을 요청합니다. 사용자가 버튼을 클릭하거나 메뉴에서 항목을 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack이 요청에 서명했는지 확인한 다음 버튼의 액션을 실행합니다. 이 액션은 메시지를 업데이트하거나 클릭한 사용자에게 답장할 수 있습니다.

<a name="receiving-interactions"></a>
<!-- #### Receiving interactions -->
#### Receiving interactions

<!-- You only need to configure an interaction endpoint if your Slack messages include interactive action buttons (`Button::action`) or menus. If you only send one-way notifications or link buttons (`Button::link`), you can skip this setup. -->
Slack 메시지에 대화형 액션 버튼(`Button::action`)이나 메뉴가 포함된 경우에만 인터랙션 엔드포인트를 설정하면 됩니다. 단방향 알림이나 링크 버튼(`Button::link`)만 보내는 경우에는 이 설정을 건너뛸 수 있습니다.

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
1. 라우트에서 CSRF 보호를 건너뛰는 `routes::api`에 `slack::interactions` 라우트를 추가합니다:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켭니다. **Request URL**을 라우트의 URL(예: `https://example.com/api/slack/interactions`)로 설정합니다. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끕니다. `slack::interactions`는 HTTP를 통해 요청을 수신하기 때문입니다.
3. **Basic Information**의 **Signing Secret**을 `SLACK_SIGNING_SECRET`에 복사합니다.

<!-- Slack expects a response within three seconds, so `slack::interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to execute actions synchronously during the request. -->
Slack은 3초 이내에 응답을 기대하므로 `slack::interactions`는 각 액션을 큐에 넣고 즉시 응답합니다. 큐 워커를 실행하거나([Run a queue worker](queues.md#running-the-worker)), 개발 환경에서 `QUEUE_CONNECTION=sync`를 설정하여 요청 처리 중에 액션을 동기적으로 실행합니다.

<a name="writing-actions"></a>
<!-- #### Writing actions -->
#### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` defining its async `handle` method. Actions are discovered automatically by Laravel as long as their module is declared in `src/lib.rs`, so you can define an action right alongside the notification that renders its button (for example, in `src/notifications/`), or group them into a dedicated `src/slack/` module as your application grows. -->
액션은 비동기 `handle` 메서드를 정의하는 `impl`에 `#[slack::action]`이 지정된 직렬화 가능한 구조체입니다. 액션의 모듈이 `src/lib.rs`에 선언되어 있으면 Laravel이 액션을 자동으로 검색하므로, 버튼을 렌더링하는 알림 바로 옆에 액션을 정의하거나(예: `src/notifications/`), 애플리케이션이 커짐에 따라 전용 `src/slack/` 모듈에 액션을 모을 수 있습니다.

<!-- For example, suppose your users table has nullable `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
예를 들어 users 테이블에 nullable `slack_id`와 `is_admin` 컬럼이 있고 invoices 테이블에 nullable `refunded_at` 컬럼이 있다고 가정해 보겠습니다. 다음 액션은 관리자가 버튼을 클릭하면 청구서를 환불합니다:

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
버튼에 액션을 넣으면 Slack이 클릭할 때마다 해당 액션을 다시 전송합니다:

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle`는 `self`를 인수로 받으며, 선택적으로 `&Interaction`, `Inject<T>` 서비스, `Section<T>` 설정 섹션을 받을 수 있습니다. 반환값은 `()` 또는 `laravel::Result<()>`입니다.

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지에 액션의 필드가 저장되므로 필드에는 ID만 넣고 나머지는 `handle`에서 불러옵니다. Slack이 각 요청에 서명하므로 아무도 필드를 변경할 수 없지만, 메시지를 볼 수 있는 사람은 누구나 버튼을 클릭할 수 있습니다. 위의 `Refund`에서처럼, 클릭한 사람이 액션이 수행하는 작업을 할 수 있는지 항상 `handle`에서 확인합니다.

<!-- Because actions run as [queued jobs](queues.md), `#[slack::action]` accepts the same options as [`#[job]`](queues.md#job-options), such as `queue`, `tries`, and a stable `name`: -->
액션은 [queued jobs](queues.md)로 실행되므로 `#[slack::action]`은 `queue`, `tries`, 안정적인 `name` 등 [`#[job]`](queues.md#job-options)와 동일한 옵션을 받습니다:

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
> 사용자의 `slack_id`를 채우기 위해 대부분의 애플리케이션은 Slack의 [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API 메서드로 이메일을 사용해 ID를 조회한 다음 사용자에 캐시하거나, 사용자가 OAuth를 통해 Slack 계정을 연결할 때 ID를 저장합니다. 이 메서드에는 `users:read.email` 봇 스코프가 필요합니다.

<a name="replying-to-the-user"></a>
<!-- #### Replying to the user -->
#### Replying to the user

<!-- After someone clicks a button, they'll want to know what happened. The `Refund` action above does this in two ways. When the person isn't allowed to refund the invoice, it calls `reply`, which sends a message only they can see. When the refund goes through, it calls `update`, which replaces the original message, button included, so the whole channel sees the result. -->
사용자는 버튼을 클릭한 후 어떤 일이 일어났는지 알고 싶어 합니다. 위의 `Refund` 액션은 두 가지 방식으로 이를 알려줍니다. 사용자에게 청구서를 환불할 권한이 없으면 `reply`를 호출하여 해당 사용자만 볼 수 있는 메시지를 보냅니다. 환불이 처리되면 `update`를 호출하여 버튼을 포함한 원래 메시지를 대체하므로 채널 전체에서 결과를 볼 수 있습니다.

<!-- `Refund` passes text to both methods, but you may also pass a `slack::Message` with blocks: -->
`Refund`은 두 메서드에 텍스트를 전달하지만, 블록이 포함된 `slack::Message`를 전달할 수도 있습니다.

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
대신 원래 메시지를 삭제하려면 `interaction.delete()`를 호출합니다. Slack은 클릭할 때마다 30분 이내에 최대 다섯 개의 응답을 받습니다. 그 후에는 다른 알림을 보내세요.

<a name="menus"></a>
<!-- #### Menus -->
#### Menus

<!-- To offer several choices, add a menu to `actions` or place one beside a section's text with `Section::accessory`. A `Select` displays a dropdown of up to 100 options, and each option holds the action to run when someone picks it. For example, suppose your application defines a `SetPriority` action with an `incident_id` and a `Level` enum: -->
여러 선택지를 제공하려면 `actions`에 메뉴를 추가하거나 `Section::accessory`로 섹션의 텍스트 옆에 메뉴를 배치합니다. `Select`는 최대 100개의 옵션을 드롭다운으로 표시하며, 각 옵션에는 사용자가 해당 옵션을 선택했을 때 실행할 액션이 들어 있습니다. 예를 들어 애플리케이션에 `incident_id`와 `Level` enum을 가진 `SetPriority` 액션이 정의되어 있다고 가정해 보겠습니다.

```rust
use laravel::slack::{Message, Select};

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });

Message::new("Incident #7 opened").actions([priority])
```

<!-- Slack has other menus too: -->
Slack에는 다른 메뉴도 있습니다.

<!--
| Menu | Shows |
| --- | --- |
| `Overflow::new()` | A compact "⋯" button with up to five options, added like a `Select`'s |
| `UsersSelect::new(label, action)` | The workspace's users. Call `interaction.selected_user()` in `handle` to get the chosen user's ID. |
| `ConversationsSelect::new(label, action)` | The workspace's channels and conversations. Call `interaction.selected_conversation()` in `handle` to get the chosen one's ID. |
-->
| 메뉴 | 표시 내용 |
| --- | --- |
| `Overflow::new()` | `Select`의 옵션처럼 추가하는 최대 다섯 개의 옵션이 있는 간결한 "⋯" 버튼 |
| `UsersSelect::new(label, action)` | 워크스페이스의 사용자. 선택한 사용자의 ID를 가져오려면 `handle`에서 `interaction.selected_user()`을 호출합니다. |
| `ConversationsSelect::new(label, action)` | 워크스페이스의 채널과 대화. 선택한 항목의 ID를 가져오려면 `handle`에서 `interaction.selected_conversation()`을 호출합니다. |

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, with deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
고객에게 알림을 보내는 플랫폼은 각 고객의 워크스페이스에 앱을 설치해야 합니다. 예를 들어 각 팀의 채널에 배포 메시지를 보내는 경우가 있습니다. 각 고객은 Slack의 OAuth 흐름을 통해 앱을 추가하며, 이 과정에서 애플리케이션은 해당 워크스페이스의 봇 토큰을 받습니다.

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL (for example, `https://example.com/slack/callback`). It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. 앱 설정에서 **OAuth & Permissions**를 엽니다. **Redirect URLs** 아래에 콜백 URL을 추가합니다(예: `https://example.com/slack/callback`). URL은 반드시 HTTPS를 사용해야 합니다.
2. `chat:write` 및 `incoming-webhook`와 같이 앱에 필요한 봇 토큰 스코프를 추가합니다. `incoming-webhook`을 사용하면 앱을 추가하는 사람이 Slack 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화합니다. 그러면 Slack Marketplace에 등록하지 않아도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**에서 **Client ID**와 **Client Secret**을 복사하여 `.env` 파일에 추가합니다:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values into your `slack` configuration so `slack::authorize_url` and `slack::install` use them automatically. -->
Laravel은 두 값을 `slack` 설정으로 읽어 들이므로 `slack::authorize_url`과 `slack::install`이 이를 자동으로 사용합니다.

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team. -->
두 핸들러가 앱을 추가합니다. 하나는 고객을 Slack으로 보내고, 다른 하나는 Slack이 고객을 돌려보내는 곳입니다. 첫 번째 핸들러는 무작위 `state`를 세션에 저장하고 두 번째 핸들러는 이를 확인하여, 다른 사이트가 자신의 워크스페이스를 고객의 팀에 연결하지 못하도록 합니다.

<!-- Suppose each user has a `team_id` column and your `Team` model defines a nullable `slack_channel_id` column along with an [encrypted](encryption.md#encrypting-model-columns) `slack_bot_token: Option<Encrypted<String>>` column. `slack::authorize_url` builds Slack's consent screen URL with your client ID, the requested scopes, and the `state`. After the customer approves your app, `slack::install` exchanges the code Slack sends back for the workspace's bot token and the channel the customer picked, and the callback stores both on the team: -->
각 사용자에게 `team_id` 컬럼이 있고 `Team` 모델에 nullable `slack_channel_id` 컬럼과 암호화된([encrypted](encryption.md#encrypting-model-columns)) `slack_bot_token: Option<Encrypted<String>>` 컬럼이 정의되어 있다고 가정합니다. `slack::authorize_url`는 클라이언트 ID, 요청한 스코프, `state`를 사용하여 Slack 동의 화면의 URL을 생성합니다. 고객이 앱을 승인하면 `slack::install`은 Slack이 반환한 코드를 워크스페이스의 봇 토큰과 고객이 선택한 채널로 교환하고, 콜백은 둘 다 팀에 저장합니다:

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
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 파라미터와 함께 고객을 돌려보내므로, 콜백은 `400`으로 응답합니다.

<!-- Register both handlers in `routes::web` for authenticated users so the session middleware is active. Assuming the handlers live in `http::handlers::slack_app`: -->
세션 미들웨어가 활성화되도록 인증된 사용자를 위해 `routes::web`에 두 핸들러를 등록합니다. 핸들러가 `http::handlers::slack_app`에 있다고 가정합니다:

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
그런 다음 팀의 설정 페이지에 있는 **Add to Slack** 버튼으로 첫 번째 라우트에 연결합니다:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update your `ReceivesSlack` implementation to authenticate each notification with that team's own bot token rather than the global `SLACK_BOT_TOKEN`. Because `slack_bot_token` is an `Encrypted<String>` column, Laravel decrypts it automatically when the model loads, so you can pass it straight to `.token(...)`: -->
팀이 워크스페이스를 연결한 후에는 전역 `SLACK_BOT_TOKEN` 대신 해당 팀의 봇 토큰으로 각 알림을 인증하도록 `ReceivesSlack` 구현을 업데이트합니다. `slack_bot_token`은 `Encrypted<String>` 컬럼이므로 Laravel이 모델을 로드할 때 자동으로 복호화합니다. 따라서 이를 `.token(...)`에 바로 전달할 수 있습니다:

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
팀은 나중에 설정 페이지에서 선택한 채널처럼 다른 채널에서 메시지를 받으려는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp`으로 앱을 채널에 초대해 달라고 요청합니다. 앱에 `chat:write.public` 스코프가 있으면 공개 채널에는 초대가 필요하지 않습니다.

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

<!-- The predicate receives a `SentNotification`. Call `notification()` to get the original notification, and `queued()` to check whether it was queued or sent right away. Each channel's message is available too, as the sections below show. When a channel was skipped, its message is `None`. Taylor has no phone number in this test, so `sent.sms()` is `None`. -->
조건자는 `SentNotification`을 받습니다. `notification()`을 호출하면 원래 알림을 가져오고, `queued()`를 호출하면 알림이 큐에 추가되었는지 또는 즉시 전송되었는지 확인할 수 있습니다. 아래 섹션에서 보여 주듯이 각 채널의 메시지도 사용할 수 있습니다. 채널을 건너뛴 경우 해당 메시지는 `None`입니다. 이 테스트에서 Taylor에게는 전화번호가 없으므로 `sent.sms()`는 `None`입니다.

<!-- The fake has these assertions, which count both sent and queued notifications: -->
이 페이크에는 전송된 알림과 큐에 추가된 알림을 모두 집계하는 다음 단언이 있습니다:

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

<!-- While the notification fake is active, notifications don't reach the [mail fake](mail.md#testing) or [SMS fake](#sending-a-text-without-a-notification). Without it, those fakes record notification messages alongside your other emails and text messages. -->
알림 페이크가 활성화된 동안에는 알림이 [mail fake](mail.md#testing)이나 [SMS fake](#sending-a-text-without-a-notification)에 도달하지 않습니다. 알림 페이크가 없으면 해당 페이크는 다른 이메일 및 문자 메시지와 함께 알림 메시지를 기록합니다.

<a name="testing-mail-notifications"></a>
<!-- ### Mail notifications -->
### Mail notifications

<!-- To check the email a user receives, call `mail()` for the rendered email, or `mailable::<M>()` for the mailable that built it: -->
사용자가 받는 이메일을 확인하려면 렌더링된 이메일을 가져오는 `mail()` 또는 해당 이메일을 생성한 mailable을 가져오는 `mailable::<M>()`을 호출합니다:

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
문자 메시지를 확인하려면 `sms()`을 호출합니다. 테스트에서 사용자에게 전화번호가 있어야 하며, 그렇지 않으면 Laravel은 문자 메시지를 건너뜁니다:

```rust
notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.sms().is_some_and(|sms| sms.text().contains("Thanks!"))
});
```

<a name="testing-slack-notifications"></a>
<!-- ### Slack notifications -->
### Slack notifications

<!-- To check a Slack message, pass the `Slack` channel to `message`. Its `text()` returns the text you gave `Message::new`, with any `&`, `<`, or `>` escaped. Here, `team` is a `Team` with a `slack_channel_id`: -->
Slack 메시지를 확인하려면 `Slack` 채널을 `message`에 전달합니다. 해당 메시지의 `text()`는 `Message::new`에 전달한 텍스트를 반환하며, `&`, `<`, `>`가 있으면 이스케이프합니다. 여기서 `team`은 `slack_channel_id`를 가진 `Team`입니다:

```rust
use laravel::notification::Slack;

notifications.assert_sent_to_where::<InvoicePaid>(&team, |sent| {
    sent.message::<Slack>()
        .is_some_and(|message| message.text().contains(&format!("Invoice #{}", invoice.id)))
});
```

<!-- To check a message's blocks, fake the [HTTP client](http-client.md#testing) instead of notifications, and read the JSON in the request to `slack.com/api/chat.postMessage`. -->
메시지의 블록을 확인하려면 알림 대신 [HTTP client](http-client.md#testing)를 페이크 처리하고, `slack.com/api/chat.postMessage`로 보내는 요청의 JSON을 읽습니다.

<a name="testing-package-channels"></a>
<!-- ### Package channels -->
### Package channels

<!-- Package channels work the same way. Pass the package's channel to `message`, and you'll get back the message type it defines: -->
패키지 채널도 같은 방식으로 동작합니다. 패키지의 채널을 `message`에 전달하면 해당 채널이 정의한 메시지 타입을 반환받습니다:

```rust
use discord_notifications::Discord;

notifications.assert_sent_to_where::<InvoicePaid>(&user, |sent| {
    sent.message::<Discord>()
        .is_some_and(|message| message.content.contains(&format!("Invoice #{}", invoice.id)))
});
```
