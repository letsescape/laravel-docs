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
문자 메시지는 이메일을 확인하지 않는 사용자에게도 전달되므로 로그인 코드와 긴급 알림에 적합합니다. `laravel::sms` 모듈은 프로덕션 환경에서는 [Telnyx](https://telnyx.com)을 통해 문자 메시지를 보내고, 개발 환경에서는 로그에 기록합니다.

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
동일한 결제 완료 청구서에 대해 이메일과 문자 메시지를 보내는 경우처럼 여러 채널로 사용자에게 연락하려면 대신 [notification](notifications.md#sms-messages)을 보내세요. 알림은 이 페이지의 설정을 사용하여 문자 메시지를 보냅니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads its SMS configuration from these environment variables: -->
Laravel은 다음 환경 변수에서 SMS 설정을 읽습니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) go | The default queue connection and queue |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `SMS_SENDER` | 기본 발신자 | `log` |
| `SMS_FROM` | 메시지를 발신하는 번호, 단축 코드 또는 발신자 ID | 없음 |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages)이(가) 전송되는 위치 | 기본 큐 연결 및 큐 |

<!-- The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at `info` and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, raise the level for SMS: -->
기본 `log` 발신자는 아무것도 전송하지 않으므로, 새 애플리케이션은 Telnyx를 선택하기 전까지 누구에게도 문자 메시지를 보낼 수 없습니다. 각 메시지의 수신자는 `info` 수준으로, 본문은 `debug` 수준으로 기록합니다. 개발 중에 직접 입력해야 하는 로그인 코드 같은 본문을 읽으려면 SMS의 로그 수준을 높이세요:

```ini
LOG_LEVEL=info,laravel::sms=debug
```

<a name="telnyx"></a>
<!-- ### Telnyx -->
### Telnyx

<!-- Create an API key in the Telnyx portal, then select the `telnyx` sender: -->
Telnyx 포털에서 API 키를 만든 다음, `telnyx` 발신자를 선택하세요:

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyx는 메시지가 어느 번호에서 발신되는지 알아야 하므로 `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID` 또는 둘 다 설정하세요. 메시징 프로필만 설정하면 Telnyx가 해당 프로필의 번호 풀에서 번호를 선택합니다.

<!-- `send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `send`. -->
`send`는 Telnyx가 메시지를 수락하면 반환되지만, 통신사가 여전히 메시지 전달을 거부할 수 있습니다. 예를 들어 미국 통신사는 10DLC에 등록되지 않은 번호에서 보내는 메시지를 차단합니다. 이러한 실패는 `send`의 오류가 아니라 Telnyx 포털의 메시지 상태에서 확인할 수 있습니다.

<a name="adding-senders"></a>
<a name="choosing-a-sender"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- Your application may need a second Telnyx account or messaging profile, say to keep on-call alerts apart from customer messages. You may add a named sender for it in `src/app.rs`: -->
예를 들어 온콜 알림과 고객 메시지를 분리하기 위해 애플리케이션에 두 번째 Telnyx 계정이나 메시징 프로필이 필요할 수 있습니다. 이를 위해 `src/app.rs`에서 이름이 지정된 발신자를 추가할 수 있습니다:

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
발신자의 `from`는 해당 발신자의 메시지에서 `SMS_FROM`를 대체합니다. 이 값이 없으면 발신자는 `SMS_FROM`에서 메시지를 보냅니다. [sets its own number](#sending-messages) 메시지는 두 설정보다 우선합니다.

<!-- To send through the `alerts` sender, name it with `sender`. It works with `send` and `queue`: -->
`alerts` 발신자를 통해 전송하려면 `sender`로 해당 이름을 지정하세요. `send` 및 `queue`와 함께 사용할 수 있습니다:

```rust
use laravel::sms;

sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms::to`, then pass the text to `send`. Say your application has an `Order` [model](models.md), and your users table has a nullable `phone` column. This handler texts the customer when their order ships: -->
문자 메시지를 보내려면 수신자의 번호를 `sms::to`에 전달한 다음, 본문을 `send`에 전달하세요. 애플리케이션에 `Order` [model](models.md)가 있고, 사용자 테이블에 null을 허용하는 `phone` 열이 있다고 가정해 보겠습니다. 이 핸들러는 고객의 주문이 발송되면 고객에게 문자 메시지를 보냅니다:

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
`send`는 제공업체가 메시지를 수락할 때까지 기다립니다. `SMS_FROM` 이외의 번호로 발신하려면 `sms::Message`를 전달하세요:

```rust
use laravel::sms::{self, Message};

sms::to("+15555550123")
    .send(Message::new("Your order shipped.").from("+15555550199"))
    .await?;
```

<!-- Laravel checks the message before it sends anything, so an invalid number or an empty text fails at the `send` call, before the request reaches Telnyx. It doesn't shorten or split the text. Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short. -->
Laravel은 전송하기 전에 메시지를 검사하므로, 번호가 유효하지 않거나 텍스트가 비어 있으면 요청이 Telnyx에 도달하기 전인 `send` 호출 시점에 실패합니다. 텍스트를 줄이거나 나누지는 않습니다. Telnyx는 긴 메시지를 여러 부분으로 나누고 각 부분에 요금을 부과합니다. 메시지는 최대 160자까지 한 부분에 들어가며, 이모지나 GSM 문자 집합에 없는 다른 문자가 포함되면 최대 70자까지 들어가므로 로그인 코드와 알림은 짧게 작성하세요.

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. `to` accepts a `&str`, a `String`, or a `PhoneNumber`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too. -->
수신자는 `+15555550123`처럼 맨 앞의 `+`와 국가 코드를 포함한 E.164 형식의 전화번호입니다. `to`는 `&str`, `String` 또는 `PhoneNumber`를 받습니다. Laravel은 공백, 대시, 마침표, 괄호를 제거하므로 `+1 (555) 555-0123`도 사용할 수 있습니다.

<!-- A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send. -->
`555-0123`처럼 국가 코드가 없는 번호는 전송에 실패합니다. 동일한 국내 전화번호가 여러 국가에 존재하기 때문입니다. 전송할 때 번호를 수정하는 대신, 사용자가 입력할 때 E.164 형식으로 저장하세요.

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Waiting on Telnyx slows down the response, and a send that fails because Telnyx is briefly down fails the request too. `queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries it when the provider fails. Before you await it, you may delay the message and choose where its job goes: -->
Telnyx를 기다리면 응답이 느려지며, Telnyx의 일시적인 서비스 중단으로 전송이 실패하면 요청도 실패합니다. `queue`는 대신 [queue worker](queues.md#running-the-worker)에서 메시지를 전송하며, 제공업체에 장애가 발생하면 재시도합니다. 이를 await하기 전에 메시지 전송을 지연시키고 작업을 보낼 곳을 선택할 수 있습니다:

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
작업은 애플리케이션 키로 암호화된 메시지를 보관하므로 로그인 코드를 큐에 넣어도 됩니다. 모든 작업과 마찬가지로 현재 [database transaction](queues.md#database-transactions)가 커밋될 때까지 기다리며, 롤백되면 폐기됩니다. 매번 시도할 때마다 Telnyx에 동일한 멱등성 키를 보내므로, 재시도해도 고객에게 문자가 두 번 전송되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `sms::fake()` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
테스트 스위트가 실제 전화로 문자를 보내는 것은 원치 않을 것입니다. `sms::fake()`는 메시지를 전송하는 대신 기록하며, 실제 전송 시와 동일하게 각 메시지를 검사하므로 번호가 유효하지 않으면 여전히 테스트가 실패합니다:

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
페이크는 `send`를 전송된 것으로, `queue`를 큐에 추가된 것으로 집계하며, 각각에 대한 어설션을 제공합니다:

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | A sent, or queued, message matches the predicate |
| `assert_sent_times(count)`, `assert_queued_times(count)` | Exactly `count` messages were sent, or queued |
| `assert_nothing_sent()` | No message was sent or queued |
| `sent()`, `queued()` | Each sent, or queued, message, in order |
-->
| 메서드 | 검증 내용 또는 반환값 |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | 전송되었거나 큐에 추가된 메시지가 조건자와 일치함 |
| `assert_sent_times(count)`, `assert_queued_times(count)` | 정확히 `count`개의 메시지가 전송되었거나 큐에 추가되었음 |
| `assert_nothing_sent()` | 전송되거나 대기열에 추가된 메시지가 없음 |
| `sent()`, `queued()` | 전송되었거나 큐에 추가된 각 메시지(순서대로) |

<!-- The predicate receives the message, with `to()`, `from()`, and `text()`. A queued message also has `connection()`, `queue()`, and `delay()`, so you may check where its job would go: -->
조건자는 `to()`, `from()`, `text()`가 있는 메시지를 받습니다. 큐에 추가된 메시지에는 `connection()`, `queue()`, `delay()`도 있으므로 해당 작업이 어디로 전달될지 확인할 수 있습니다:

```rust
sms.assert_queued_where(|message| message.queue() == "sms" && message.delay() == 5.minutes());
```
