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

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `sms` package sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
문자 메시지는 이메일을 확인하지 않는 사용자에게도 전달되므로 로그인 코드와 긴급 알림에 적합합니다. `sms` 패키지는 프로덕션 환경에서는 [Telnyx](https://telnyx.com)을 통해 문자 메시지를 전송하고, 개발 환경에서는 로그에 기록합니다.

<!-- When you want to reach users on more than one channel, such as an email and a text message about the same paid invoice, send a [notification](notifications.md#sms-messages) instead. Notifications send their text messages with the configuration on this page. -->
동일한 결제 완료 청구서에 대한 이메일과 문자 메시지처럼 여러 채널로 사용자에게 연락하려면 대신 [notification](notifications.md#sms-messages)을 보내세요. 알림은 이 페이지의 설정을 사용하여 문자 메시지를 전송합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Your application should text real phones in production but not on your machine, so Laravel reads its SMS settings from environment variables. Set these variables in `.env`, and Laravel reads them into `cfg.SMS`: -->
애플리케이션은 프로덕션 환경에서는 실제 휴대폰으로 문자 메시지를 보내야 하지만 로컬 컴퓨터에서는 보내지 않아야 하므로, Laravel은 환경 변수에서 SMS 설정을 읽습니다. `.env`에 다음 변수를 설정하면 Laravel이 이를 읽어 `cfg.SMS`에 반영합니다:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `SMS_SENDER` | The default sender | `log` |
| `SMS_FROM` | The number, short code, or sender ID that messages come from | None |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | Where [queued messages](#queueing-messages) and [notifications' texts](notifications.md#queueing-notifications) go | The queue's default connection, and that connection's default queue |
-->
| 변수 | 설정 항목 | 기본값 |
| --- | --- | --- |
| `SMS_SENDER` | 기본 발신자 | `log` |
| `SMS_FROM` | 메시지를 발신하는 번호, 단축 코드 또는 발신자 ID | 없음 |
| `SMS_QUEUE_CONNECTION`, `SMS_QUEUE` | [queued messages](#queueing-messages) 및 [notifications' texts](notifications.md#queueing-notifications)의 전송 대상 | 큐의 기본 연결 및 해당 연결의 기본 큐 |

<!-- The default `log` sender sends nothing, so a new application can't text anyone until you choose Telnyx. It logs each message's recipient at the `info` level and its text at `debug`. To read the text in development, such as a sign-in code you need to type in, set `LOG_LEVEL=debug`. -->
기본 `log` 발신자는 아무것도 보내지 않으므로, Telnyx를 선택하기 전까지 새 애플리케이션은 누구에게도 문자 메시지를 보낼 수 없습니다. 각 메시지의 수신자는 `info` 수준으로, 본문은 `debug` 수준으로 기록합니다. 개발 중에 입력해야 하는 로그인 코드와 같은 본문을 읽으려면 `LOG_LEVEL=debug`을 설정하세요.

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
Telnyx는 메시지가 어떤 번호에서 발신되는지 알아야 하므로 `SMS_FROM`, `TELNYX_MESSAGING_PROFILE_ID` 또는 둘 다 설정하세요. 메시징 프로필만 설정하면 Telnyx가 해당 프로필의 번호 풀에서 번호를 선택합니다.

<!-- `Send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `Send`. -->
`Send`는 Telnyx가 메시지를 수락하면 반환되지만, 통신사가 여전히 메시지 전달을 거부할 수 있습니다. 예를 들어 미국 통신사는 10DLC에 등록되지 않은 번호에서 오는 메시지를 차단합니다. 이러한 실패는 `Send`의 오류가 아니라 Telnyx 포털의 메시지 상태에서 확인할 수 있습니다.

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- Your application may need a second Telnyx account or messaging profile, such as one that keeps on-call alerts apart from customer messages. You may add a named sender for it in the [`Configure` function](configuration.md#changing-laravels-configuration) of your options in `bootstrap/app.go`: -->
애플리케이션에 두 번째 Telnyx 계정이나 메시징 프로필이 필요할 수 있습니다. 예를 들어 당직 알림을 고객 메시지와 분리하기 위한 용도일 수 있습니다. 이를 위해 `bootstrap/app.go`에 있는 옵션의 [`Configure` function](configuration.md#changing-laravels-configuration)에 이름이 있는 발신자를 추가할 수 있습니다:

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.SMS.Senders = map[string]config.Telnyx{
		"alerts": {
			Key:                env.String("TELNYX_ALERTS_KEY", ""),
			MessagingProfileID: "40017f8e-49bd-4f6a-a7a2-9c1b5d7a2f61",
			From:               "+15555550150",
		},
	}
}
```

<!-- A sender's `From` replaces `SMS_FROM` for its messages. A sender without a `From` sends from `SMS_FROM`. When a message [sets its own number](#sending-messages), Laravel uses that number instead of either one. -->
발신자의 `From`는 해당 발신자의 메시지에서 `SMS_FROM`를 대체합니다. `From`가 없는 발신자는 `SMS_FROM`에서 발신합니다. 메시지가 [sets its own number](#sending-messages)하면 Laravel은 앞의 두 값 대신 해당 번호를 사용합니다.

<!-- To send through the `alerts` sender, name it with `sms.Use`, which works with both `Send` and `Queue`: -->
`alerts` 발신자를 통해 보내려면 `sms.Use`로 이름을 지정하세요. 이는 `Send`와 `Queue` 모두에서 작동합니다:

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<!-- A [notification's](notifications.md#sms-messages) text names the sender in its `Sender` field, as in `sms.Text{Body: body, Sender: "alerts"}`. Naming a sender that doesn't exist panics, because a misspelled name is a mistake in your code rather than in the request. -->
[notification's](notifications.md#sms-messages) 문자는 `sms.Text{Body: body, Sender: "alerts"}`처럼 `Sender` 필드에 발신자 이름을 지정합니다. 존재하지 않는 발신자를 지정하면 패닉이 발생합니다. 이름의 오타는 요청이 아니라 코드의 실수이기 때문입니다.

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms.To`, then pass the request and the text to `Send`. For example, suppose your application has an `Order` [model](models.md), and your users table has a `phone` column that may be empty. This handler texts the customer when their order ships: -->
문자 메시지를 보내려면 수신자의 번호를 `sms.To`에 전달한 다음, 요청과 메시지 내용을 `Send`에 전달하세요. 예를 들어, 애플리케이션에 `Order` [model](models.md)이 있고 users 테이블에는 비어 있을 수 있는 `phone` 열이 있다고 가정해 보겠습니다. 이 핸들러는 주문이 발송되면 고객에게 문자를 보냅니다:

```go
package orders

import (
	"fmt"

	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Ship(r *web.Request) *web.Response {
	order, err := model.FromRoute[models.Order](r, "order")
	if err != nil {
		return web.Fail(err)
	}
	customer, err := model.Find[models.User](r, order.UserID)
	if err != nil {
		return web.Fail(err)
	}

	// Ship the order...

	if customer.Phone != "" {
		if err := sms.To(customer.Phone).Send(r, fmt.Sprintf("Order #%d has shipped.", order.ID)); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- `Send` waits for the provider to accept the message. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. To send from a number other than `SMS_FROM`, call `From` first: -->
`Send`는 제공업체가 메시지를 수락할 때까지 기다립니다. [command](console.md), 작업 또는 리스너는 `r` 대신 자신이 받은 `ctx`를 전달합니다. `SMS_FROM` 이외의 번호에서 보내려면 먼저 `From`를 호출하세요:

```go
err := sms.To("+15555550123").From("+15555550199").Send(r, "Your order shipped.")
```

<!-- Laravel checks the message before it sends anything, so an invalid number or an empty text returns an error from `Send` before the request reaches Telnyx. Laravel doesn't shorten or split the text. Instead, Telnyx splits a long message into parts and charges for each part. A message of up to 160 characters fits in one part, or up to 70 characters when it contains emoji or other characters outside the GSM alphabet, so keep sign-in codes and alerts short. -->
Laravel은 전송하기 전에 메시지를 검사하므로, 번호가 유효하지 않거나 메시지 내용이 비어 있으면 요청이 Telnyx에 도달하기 전에 `Send`에서 오류를 반환합니다. Laravel은 메시지 내용을 줄이거나 나누지 않습니다. 대신 Telnyx가 긴 메시지를 여러 부분으로 나누고 각 부분에 요금을 부과합니다. 최대 160자의 메시지는 한 부분에 들어가며, 이모지나 GSM 문자 집합에 없는 다른 문자가 포함된 경우에는 최대 70자까지 들어가므로 로그인 코드와 알림은 짧게 유지하세요.

<!-- When your application [exports traces](tracing.md), each send is an `sms.send` span inside the span of the request, command, or job that sends it. The span names the sender and the message's ID, but never the number or the text, so sign-in codes stay out of your traces. -->
애플리케이션이 [exports traces](tracing.md)하면, 각 전송은 이를 수행하는 요청, 명령 또는 작업의 스팬 안에 있는 `sms.send` 스팬이 됩니다. 이 스팬에는 발신자와 메시지 ID가 기록되지만 번호나 메시지 내용은 절대 기록되지 않으므로 로그인 코드가 트레이스에 남지 않습니다.

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- A recipient is a phone number in E.164 form, with its leading `+` and country code, such as `+15555550123`. Laravel removes spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` works too. -->
수신자는 `+15555550123`처럼 맨 앞의 `+`와 국가 코드를 포함하는 E.164 형식의 전화번호입니다. Laravel은 공백, 대시, 마침표, 괄호를 제거하므로 `+1 (555) 555-0123`도 사용할 수 있습니다.

<!-- A number without a country code, such as `555-0123`, fails the send, because the same national number exists in many countries. Store numbers in E.164 form when users enter them, rather than fixing them up when you send. `sms.Normalize` returns a number in that form, or an error, so a handler that saves a user's settings may check the number and show the user what to fix: -->
`555-0123`처럼 국가 코드가 없는 번호는 여러 국가에 동일한 국내 번호가 존재하므로 전송에 실패합니다. 전송할 때 번호를 수정하지 말고, 사용자가 번호를 입력할 때 E.164 형식으로 저장하세요. `sms.Normalize`는 해당 형식의 번호 또는 오류를 반환하므로, 사용자 설정을 저장하는 핸들러에서 번호를 검사하고 사용자에게 수정할 사항을 보여줄 수 있습니다:

```go
phone, err := sms.Normalize(r.String("phone"))
if err != nil {
	return web.Invalid("phone", "Enter your phone number with its country code, such as +1 555 555 0123.")
}
```

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Waiting on Telnyx slows down the response, and when Telnyx is briefly down, the request fails too. `Queue` sends the message from a [queue worker](queues.md#running-the-worker) instead, which retries the message when the provider fails. Before you call `Queue`, you may delay the message with `Delay`, and choose where its job goes with `OnConnection` and `OnQueue`: -->
Telnyx를 기다리면 응답이 느려지고, Telnyx가 잠시 중단되면 요청도 실패합니다. `Queue`는 대신 [queue worker](queues.md#running-the-worker)에서 메시지를 보내며, 제공업체에 장애가 발생하면 메시지 전송을 재시도합니다. `Queue`를 호출하기 전에 `Delay`로 메시지를 지연시키고, `OnConnection`와 `OnQueue`로 작업이 들어갈 위치를 선택할 수 있습니다:

```go
err := sms.To("+15555550123").
	Delay(5*time.Minute).
	OnQueue("sms").
	Queue(r, "Your order shipped.")
```

<!-- The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. The job tries three times, ten seconds and then a minute apart. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. When Telnyx refuses the message for good, such as for a number it can't text, the job fails without another try. -->
작업은 애플리케이션 키로 암호화된 메시지를 보관하므로 로그인 코드도 큐에 넣을 수 있습니다. 모든 작업과 마찬가지로 현재 [database transaction](queues.md#jobs-and-database-transactions)가 커밋될 때까지 기다리며, 롤백되면 폐기됩니다. 작업은 처음에는 10초, 그다음에는 1분 간격으로 총 세 번 시도합니다. 매번 시도할 때마다 Telnyx에 동일한 멱등성 키를 보내므로 재시도해도 고객에게 문자가 두 번 전송되지 않습니다. 문자를 보낼 수 없는 번호와 같은 이유로 Telnyx가 메시지를 영구적으로 거부하면 작업은 다시 시도하지 않고 실패합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. An `smstest.Fake` records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test. Build the client, then pass it to `smstest.New`, which installs the fake in the client's application: -->
테스트 스위트가 실제 휴대폰으로 문자를 보내서는 안 됩니다. `smstest.Fake`는 메시지를 전송하는 대신 기록하고, 실제로 전송할 때와 동일하게 각 메시지를 검사하므로 유효하지 않은 번호는 여전히 테스트를 실패하게 합니다. 클라이언트를 생성한 다음 `smstest.New`에 전달하면 클라이언트의 애플리케이션에 페이크가 설치됩니다:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/sms"
	"github.com/laravel/go-framework/smstest"

	"app/tests"
)

func TestCustomersHearWhenTheirOrderShips(t *testing.T) {
	client := tests.New(t)
	texts := smstest.New(client)

	// Create the customer and their order...

	client.Post("/orders/1/ship", nil).AssertRedirect("/orders")

	texts.AssertSent(func(message sms.Message) bool {
		return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
	})
}
```

<!-- The fake counts `Send` as sent and `Queue` as queued, and has assertions for each: -->
페이크는 `Send`를 전송된 것으로, `Queue`를 큐에 추가된 것으로 집계하며, 각각에 대한 검증 메서드를 제공합니다:

<!--
| Method | Checks or returns |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | A sent, or queued, message matches `match` |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | Exactly `count` messages were sent, or queued |
| `AssertNothingSent()` | No message was sent or queued |
| `Sent()`, `Queued()` | Each sent, or queued, message, in order |
-->
| 메서드 | 확인 또는 반환 내용 |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | 전송되었거나 큐에 추가된 메시지가 `match`와 일치하는지 확인 |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | 정확히 `count`개의 메시지가 전송되었거나 큐에 추가되었는지 확인 |
| `AssertNothingSent()` | 전송되거나 큐에 추가된 메시지가 없음 |
| `Sent()`, `Queued()` | 전송되거나 큐에 추가된 각 메시지(순서대로) |

<!-- An `sms.Message` has `To`, `From`, and `Text` fields. A queued message is an `sms.QueuedMessage`, which also has `Sender`, `Connection`, `Queue`, and `Delay` fields, so you may check where its job would go. A message queued inside a transaction is recorded once the transaction commits: -->
`sms.Message`에는 `To`, `From`, `Text` 필드가 있습니다. 대기열에 추가된 메시지는 `sms.QueuedMessage`이며, `Sender`, `Connection`, `Queue`, `Delay` 필드도 있으므로 해당 작업이 어디로 전달될지 확인할 수 있습니다. 트랜잭션 내에서 대기열에 추가된 메시지는 트랜잭션이 커밋되면 기록됩니다:

```go
texts.AssertQueued(func(message sms.QueuedMessage) bool {
	return message.Queue == "sms" && message.Delay == 5*time.Minute
})
```

<!-- A [queued notification](notifications.md#queueing-notifications)'s text counts as sent, because tests run the notification's job on the `sync` queue. To check that a notification was queued, use the [notification fake](notifications.md#testing). -->
테스트는 `sync` 대기열에서 알림 작업을 실행하므로 [queued notification](notifications.md#queueing-notifications)의 문자는 전송된 것으로 간주됩니다. 알림이 대기열에 추가되었는지 확인하려면 [notification fake](notifications.md#testing)를 사용하세요.
