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
문자 메시지는 이메일을 확인하고 있지 않은 사용자에게도 전달되므로 로그인 코드와 긴급 알림에 적합합니다. `laravel::sms` 모듈은 프로덕션에서 [Telnyx](https://telnyx.com)를 통해 문자 메시지를 보내고, 개발 환경에서는 로그에 기록합니다.

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
결제된 동일 청구서를 이메일과 문자 메시지로 알리는 등 여러 채널로 사용자에게 연락하려면 [notification](notifications.md#sms-messages)을 보내세요. 알림은 이 페이지의 설정으로 문자 메시지를 보냅니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel reads its SMS configuration from these environment variables: -->
Laravel은 다음 환경 변수에서 SMS 설정을 읽습니다.

| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `SMS_SENDER` | 기본 발신자 | `log` |
| `SMS_FROM` | 메시지를 발신하는 전화번호, 단축 번호 또는 발신자 ID | 없음 |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages)의 대상 | 기본 큐 연결과 큐 |

<!-- By default, Laravel uses the `log` sender so new applications never send real text messages until you configure Telnyx. It logs each recipient at `info` and the message body at `debug`. To view message bodies locally, such as sign-in codes during development, raise the log level for SMS: -->
Laravel은 기본적으로 `log` 발신자를 사용하므로, 새 애플리케이션에서는 Telnyx를 설정할 때까지 실제 문자 메시지를 보내지 않습니다. 각 수신자는 `info`, 메시지 본문은 `debug` 수준으로 기록합니다. 개발 중 로그인 코드처럼 로컬에서 메시지 본문을 확인하려면 SMS 로그 수준을 조정하세요.

```ini
LOG_LEVEL=info,laravel::sms=debug
```

<a name="telnyx"></a>
<!-- ### Telnyx -->
### Telnyx

<!-- Create an API key in the Telnyx portal, then select the `telnyx` sender: -->
Telnyx 포털에서 API 키를 만든 다음 `telnyx` 발신자를 선택하세요.

```ini
SMS_SENDER=telnyx
SMS_FROM=+15555550100
TELNYX_KEY=KEY0123
```

<!-- Telnyx needs to know which number a message comes from, so set `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID`, or both. With only a messaging profile, Telnyx picks a number from the profile's number pool. -->
Telnyx는 메시지의 발신 번호를 알아야 하므로 `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID` 또는 둘 다 설정하세요. 메시징 프로필만 설정하면 Telnyx가 프로필의 번호 풀에서 번호를 선택합니다.

<!-- `send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `send`. -->
`send`는 Telnyx가 메시지를 수락하면 반환하지만, 통신사가 전달을 거부할 수도 있습니다. 예를 들어 미국 통신사는 10DLC에 등록하지 않은 번호의 메시지를 차단합니다. 이러한 실패는 `send` 오류가 아닌 Telnyx 포털의 메시지 상태에서 확인할 수 있습니다.

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- If your application needs a second Telnyx account or messaging profile, such as separating on-call alerts from customer messages, register a named sender in `src/app.rs`: -->
당직 알림과 고객 메시지를 분리하는 등 두 번째 Telnyx 계정이나 메시징 프로필이 필요하면 `src/app.rs`에 이름이 있는 발신자를 등록하세요.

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
발신자의 `from` 번호는 해당 메시지에서 `SMS_FROM`보다 우선하며, 설정하지 않으면 `SMS_FROM`을 사용합니다. [on the message itself](#sending-messages)에 번호를 설정하면 두 설정보다 우선합니다.

<!-- To send through the `alerts` sender, name it with `sender`. It works with `send` and `queue`: -->
`alerts` 발신자를 사용하려면 `sender`로 이름을 지정하세요. `send`와 `queue` 모두에서 사용할 수 있습니다.

```rust
use laravel::sms;

sms::to("+15555550123").sender("alerts").send("The deploy finished.").await?;
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms::to` and the body to `send`. For example, suppose your application has an `Order` [model](models.md) and a nullable `phone` column on `users`: -->
문자 메시지를 보내려면 수신자 번호를 `sms::to`에, 본문을 `send`에 전달하세요. 예를 들어 애플리케이션에 `Order` [model](models.md)과 `users`의 nullable `phone` 컬럼이 있다고 가정해 보겠습니다.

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
`send`는 프로바이더가 메시지를 수락할 때까지 기다립니다. `SMS_FROM` 이외의 번호로 발신하려면 `sms::Message`를 전달하세요.

```rust
use laravel::sms::{self, Message};

sms::to("+15555550123")
    .send(Message::new("Your order shipped.").from("+15555550199"))
    .await?;
```

<!-- Laravel validates the recipient and body before calling Telnyx, so an invalid number or empty message fails immediately at the `send` call. Messages are not automatically truncated: Telnyx splits long messages into multiple segments and bills per segment (up to 160 characters for GSM text, or 70 characters when emoji or non-GSM characters are included), so keep alerts and verification codes concise. -->
Laravel은 Telnyx를 호출하기 전에 수신자와 본문을 검증하므로, 잘못된 번호나 빈 메시지는 `send` 호출 시 즉시 실패합니다. 메시지는 자동으로 잘리지 않습니다. Telnyx는 긴 메시지를 여러 세그먼트로 분할하고 세그먼트당 요금을 부과합니다(GSM 문자는 최대 160자, 이모지나 비GSM 문자가 포함되면 70자). 따라서 알림과 인증 코드는 간결하게 작성하세요.

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- Recipient phone numbers must be in E.164 format with a leading `+` and country code, such as `+15555550123`. `sms::to` accepts `&str`, `String`, or `PhoneNumber` and strips formatting characters such as spaces, dashes, dots, and parentheses (so `+1 (555) 555-0123` is valid). -->
수신자 전화번호는 `+15555550123`처럼 앞에 `+`와 국가 코드가 있는 E.164 형식이어야 합니다. `sms::to`는 `&str`, `String`, `PhoneNumber`를 받고 공백, 하이픈, 점, 괄호 같은 서식 문자를 제거합니다(따라서 `+1 (555) 555-0123`도 유효합니다).

<!-- Numbers without a country code (such as `555-0123`) fail validation because national numbers are ambiguous across countries, so store user phone numbers in E.164 format when collected. -->
국가 코드가 없는 번호(예를 들어 `555-0123`)는 국가마다 의미가 달라 검증에 실패하므로 사용자 전화번호는 수집할 때 E.164 형식으로 저장하세요.

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Sending SMS synchronously during a request adds external network latency and ties the request's success to Telnyx availability. Call `queue` instead to deliver messages through a [queue worker](queues.md#running-the-worker) with automatic retries on failure. Before awaiting, you may delay delivery or pick a specific queue: -->
요청 중 SMS를 동기적으로 전송하면 외부 네트워크 지연이 추가되고 요청 성공 여부가 Telnyx의 가용성에 좌우됩니다. `queue`를 호출하면 실패 시 자동 재시도하는 [queue worker](queues.md#running-the-worker)를 통해 메시지를 전달할 수 있습니다. await하기 전에 전송을 지연하거나 특정 큐를 선택할 수 있습니다.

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
잡은 애플리케이션 키로 암호화한 메시지를 보관하므로 로그인 코드를 큐에 넣어도 됩니다. 모든 잡과 마찬가지로 현재 [database transaction](queues.md#database-transactions)이 커밋될 때까지 기다리고, 롤백되면 폐기됩니다. 매 시도마다 Telnyx에 같은 멱등성 키를 전송하므로 재시도로 고객에게 문자가 두 번 발송되지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `sms::fake()` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
테스트 스위트가 실제 전화번호로 문자를 보내면 안 됩니다. `sms::fake()`는 메시지를 보내는 대신 기록하며 실제 전송처럼 각 메시지를 검사하므로, 잘못된 번호는 여전히 테스트를 실패시킵니다.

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
fake는 `send`를 전송된 메시지로, `queue`를 큐에 넣은 메시지로 집계하며 각각의 어설션을 제공합니다.

| 메서드 | 검증하거나 반환하는 값 |
| --- | --- |
| `assert_sent_where(predicate)`, `assert_queued_where(predicate)` | 전송되거나 큐에 넣은 메시지가 조건에 일치함 |
| `assert_sent_times(count)`, `assert_queued_times(count)` | 정확히 `count`개의 메시지가 전송되거나 큐에 들어감 |
| `assert_nothing_sent()` | 전송되거나 큐에 들어간 메시지가 없음 |
| `sent()`, `queued()` | 전송되거나 큐에 넣은 각 메시지를 순서대로 반환 |

<!-- The predicate receives the message, with `to()`, `from()`, and `text()`. A queued message also has `connection()`, `queue()`, and `delay()`, so you may check where its job would go: -->
조건 함수는 `to()`, `from()`, `text()`를 제공하는 메시지를 받습니다. 큐에 넣은 메시지에는 `connection()`, `queue()`, `delay()`도 있어 잡이 전달될 위치를 확인할 수 있습니다.

```rust
sms.assert_queued_where(|message| message.queue() == "sms" && message.delay() == 5.minutes());
```
