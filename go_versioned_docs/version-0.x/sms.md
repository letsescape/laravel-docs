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

<!-- Text messages reach users who aren't looking at their email, which makes them a good fit for sign-in codes and urgent alerts. The `sms` package sends text messages through [Telnyx](https://telnyx.com) in production, and writes them to your log in development. -->
문자 메시지는 이메일을 확인하지 않는 사용자에게도 도달하므로 로그인 코드와 긴급 알림에 적합합니다. `sms` 패키지는 프로덕션에서는 [Telnyx](https://telnyx.com)를 통해 문자 메시지를 보내고, 개발 환경에서는 로그에 기록합니다.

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

<!-- By default, Laravel uses the `log` sender so new applications never send real text messages until you configure Telnyx. It logs each recipient at `info` and the message text at `debug`. To view message text locally without turning on debug logs everywhere, raise the `sms` package's log level: -->
Laravel은 기본적으로 `log` 발신자를 사용하므로 Telnyx를 설정하기 전에는 새 애플리케이션에서 실제 문자 메시지를 보내지 않습니다. 각 수신자는 `info`, 메시지 본문은 `debug` 수준으로 기록합니다. 모든 로그에 디버그 수준을 켜지 않고 로컬에서 메시지 본문을 보려면 `sms` 패키지의 로그 수준을 높이세요.

```ini
LOG_LEVEL=info,sms=debug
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

<!-- `Send` returns once Telnyx accepts a message, but a carrier may still refuse to deliver it. US carriers, for example, block messages from numbers that aren't registered for 10DLC. You'll find those failures in the message's status in the Telnyx portal, not in an error from `Send`. -->
`Send`는 Telnyx가 메시지를 수락하면 반환되지만, 통신사가 여전히 전달을 거부할 수 있습니다. 예를 들어 미국 통신사는 10DLC에 등록되지 않은 번호에서 보낸 메시지를 차단합니다. 이러한 실패는 `Send`의 오류가 아니라 Telnyx 포털의 메시지 상태에서 확인할 수 있습니다.

<a name="adding-senders"></a>
<!-- ### Adding senders -->
### Adding senders

<!-- If your application needs a second Telnyx account or messaging profile, such as separating on-call alerts from customer messages, add a named sender in your options' [`Configure` function](configuration.md#changing-laravels-configuration) in `bootstrap/app.go`: -->
당직 알림과 고객 메시지를 분리하는 등 두 번째 Telnyx 계정이나 메시징 프로필이 필요하면 `bootstrap/app.go`의 옵션에 있는 [`Configure` function](configuration.md#changing-laravels-configuration)에 이름을 지정한 발신자를 추가하세요.

```go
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

<!-- A sender's `From` number replaces `SMS_FROM` for its messages, falling back to `SMS_FROM` when empty. Setting a number [on the message itself](#sending-messages) overrides both. -->
발신자의 `From` 번호는 해당 발신자의 메시지에서 `SMS_FROM`을 대체하며, 비어 있으면 `SMS_FROM`을 사용합니다. [on the message itself](#sending-messages)에서 메시지 자체에 번호를 설정하면 두 값보다 우선합니다.

<!-- To send through the `alerts` sender, name it with `sms.Use`. It works with `Send` and `Queue`: -->
`alerts` 발신자를 통해 보내려면 `sms.Use`에 이름을 지정하세요. `Send`와 `Queue` 모두에서 사용할 수 있습니다.

```go
err := sms.Use("alerts").To("+15555550123").Send(ctx, "The deploy finished.")
```

<a name="sending-messages"></a>
<!-- ## Sending messages -->
## Sending messages

<!-- To send a text message, pass the recipient's number to `sms.To`, then pass the request and the text to `Send`. For example, suppose your application has an `Order` [model](models.md) and a `phone` column on `users` that may be empty. This handler texts the customer when their order ships: -->
문자 메시지를 보내려면 `sms.To`에 수신자 번호를 전달한 다음 `Send`에 요청과 본문을 전달하세요. 예를 들어 애플리케이션에 `Order` [model](models.md)과 비어 있을 수 있는 `users`의 `phone` 컬럼이 있다고 가정하겠습니다. 다음 핸들러는 주문을 발송하면 고객에게 문자 메시지를 보냅니다.

```go
package orders

import (
	"fmt"

	"go.laravel.com/model"
	"go.laravel.com/sms"
	"go.laravel.com/web"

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
		text := fmt.Sprintf("Order #%d has shipped.", order.ID)
		if err := sms.To(customer.Phone).Send(r, text); err != nil {
			return web.Fail(err)
		}
	}

	return web.Back()
}
```

<!-- `Send` waits for the provider to accept the message. A [command](console.md), a job, or a listener passes the `ctx` it received in place of `r`. To send from a number other than `SMS_FROM`, call `From` before `Send`: -->
`Send`는 프로바이더가 메시지를 수락할 때까지 기다립니다. [command](console.md), 잡 또는 리스너에서는 `r` 대신 전달받은 `ctx`를 사용합니다. `SMS_FROM`과 다른 번호에서 보내려면 `Send` 전에 `From`을 호출하세요.

```go
err := sms.To("+15555550123").From("+15555550199").Send(r, "Your order shipped.")
```

<!-- Laravel validates the recipient and text before calling Telnyx, so an invalid number or empty message returns an error from `Send` right away. Messages are not automatically truncated: Telnyx splits long messages into multiple segments and bills per segment (up to 160 characters for GSM text, or 70 characters when emoji or non-GSM characters are included), so keep alerts and verification codes concise. -->
Laravel은 Telnyx를 호출하기 전에 수신자와 본문의 유효성을 검증하므로, 잘못된 번호나 빈 메시지는 `Send`에서 즉시 오류를 반환합니다. 메시지는 자동으로 잘리지 않습니다. Telnyx는 긴 메시지를 여러 세그먼트로 나누고 세그먼트별로 요금을 부과합니다(GSM 문자는 최대 160자, 이모지나 비GSM 문자가 포함되면 최대 70자). 따라서 알림과 인증 코드는 간결하게 작성하세요.

<a name="phone-numbers"></a>
<!-- ### Phone numbers -->
### Phone numbers

<!-- Recipient phone numbers must be in E.164 format with a leading `+` and country code, such as `+15555550123`. `sms.To` strips formatting characters such as spaces, dashes, dots, and parentheses, so `+1 (555) 555-0123` is valid. -->
수신자 전화번호는 `+15555550123`처럼 앞에 `+`와 국가 코드가 있는 E.164 형식이어야 합니다. `sms.To`는 공백, 대시, 점, 괄호 같은 서식 문자를 제거하므로 `+1 (555) 555-0123`도 유효합니다.

<!-- Numbers without a country code, such as `555-0123`, fail validation because national numbers are ambiguous across countries, so store user phone numbers in E.164 format when you collect them. `sms.Normalize` returns a number in that format, or an error, so a handler that saves a user's settings may check the number and tell the user what to fix: -->
`555-0123`처럼 국가 코드가 없는 번호는 국가에 따라 의미가 달라 유효성 검증에 실패하므로, 사용자 전화번호를 수집할 때 E.164 형식으로 저장하세요. `sms.Normalize`는 이 형식의 번호 또는 오류를 반환합니다. 따라서 사용자 설정을 저장하는 핸들러에서 번호를 확인하고 수정할 내용을 사용자에게 알릴 수 있습니다.

```go
phone, err := sms.Normalize(form.Phone)
if err != nil {
	return web.Invalid(
		"phone",
		"Enter your phone number with its country code, such as +1 555 555 0123.",
	)
}
```

<a name="queueing-messages"></a>
<!-- ### Queueing messages -->
### Queueing messages

<!-- Sending SMS synchronously during a request adds external network latency and ties the request's success to Telnyx availability. Call `Queue` instead to deliver messages through a [queue worker](queues.md#running-the-worker) with automatic retries on failure. Before calling `Queue`, you may delay delivery with `Delay`, or pick a specific queue with `OnQueue` and a connection with `OnConnection`: -->
요청 중에 SMS를 동기적으로 보내면 외부 네트워크 지연이 추가되고 요청의 성공 여부가 Telnyx의 가용성에 의존하게 됩니다. 대신 `Queue`를 호출하면 [queue worker](queues.md#running-the-worker)를 통해 메시지를 전달하고 실패 시 자동으로 재시도합니다. `Queue` 호출 전에 `Delay`로 전달을 지연하거나, `OnQueue`로 특정 큐를, `OnConnection`으로 연결을 선택할 수 있습니다.

```go
err := sms.To("+15555550123").
	Delay(5*time.Minute).
	OnQueue("sms").
	Queue(r, "Your order shipped.")
```

<!-- The job holds the message encrypted with your application key, so you may queue sign-in codes. Like every job, it waits for the current [database transaction](queues.md#jobs-and-database-transactions) to commit, and a rollback discards it. A retry doesn't text the customer twice, because every attempt sends Telnyx the same idempotency key. -->
잡은 애플리케이션 키로 암호화한 메시지를 보관하므로 로그인 코드를 큐에 넣을 수 있습니다. 모든 잡과 마찬가지로 현재 [database transaction](queues.md#jobs-and-database-transactions)의 커밋을 기다리며, 롤백되면 폐기됩니다. 모든 시도에서 Telnyx에 같은 멱등성 키를 보내므로 재시도해도 고객에게 문자 메시지를 두 번 보내지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You don't want your test suite texting real phones. `smstest.New` installs a fake in your test's application that records messages instead of sending them, and checks each one as a real send would, so an invalid number still fails the test: -->
테스트 스위트에서 실제 전화로 문자 메시지를 보내서는 안 됩니다. `smstest.New`는 테스트 애플리케이션에 페이크를 설치하여 메시지를 보내는 대신 기록합니다. 실제 전송과 동일하게 각 메시지를 검사하므로 잘못된 번호는 여전히 테스트를 실패시킵니다.

```go
package feature_test

import (
	"fmt"
	"strings"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/sms"
	"go.laravel.com/smstest"

	"app/models"
	"app/tests"
)

func TestCustomersHearWhenTheirOrderShips(t *testing.T) {
	client := tests.New(t)
	texts := smstest.New(client)

	user := models.User{Name: "Taylor", Email: "taylor@laravel.com", Phone: "+15555550123"}
	if err := model.Create(client.Context(), &user); err != nil {
		t.Fatal(err)
	}

	order := models.Order{UserID: user.ID, Total: 2500}
	if err := model.Create(client.Context(), &order); err != nil {
		t.Fatal(err)
	}

	page := fmt.Sprintf("/orders/%d", order.ID)
	client.From(page).Post(page+"/ship", nil).AssertRedirectBack()

	texts.AssertSent(func(message sms.Message) bool {
		return message.To == "+15555550123" && strings.Contains(message.Text, "has shipped")
	})
}
```

<!-- The fake counts `Send` as sent and `Queue` as queued, and has assertions for each: -->
페이크는 `Send`를 전송으로, `Queue`를 큐 등록으로 집계하며 각각에 대한 어서션을 제공합니다.

| 메서드 | 검증 또는 반환 내용 |
| --- | --- |
| `AssertSent(match)`, `AssertQueued(match)` | 전송되거나 큐에 등록된 메시지가 `match`와 일치함 |
| `AssertSentTimes(count)`, `AssertQueuedTimes(count)` | 정확히 `count`개의 메시지가 전송되거나 큐에 등록됨 |
| `AssertNothingSent()` | 전송되거나 큐에 등록된 메시지가 없음 |
| `Sent()`, `Queued()` | 전송되거나 큐에 등록된 각 메시지를 순서대로 반환 |

<!-- `AssertSent` passes `match` an `sms.Message`, with `To`, `From`, and `Text` fields. `AssertQueued` passes an `sms.QueuedMessage`, which also has `Sender`, `Connection`, `Queue`, and `Delay` fields, so you may check where its job would go: -->
`AssertSent`는 `To`, `From`, `Text` 필드가 있는 `sms.Message`를 `match`에 전달합니다. `AssertQueued`는 `Sender`, `Connection`, `Queue`, `Delay` 필드도 있는 `sms.QueuedMessage`를 전달하므로 잡이 어디로 전달될지 확인할 수 있습니다.

```go
texts.AssertQueued(func(message sms.QueuedMessage) bool {
	return message.Queue == "sms" && message.Delay == 5*time.Minute
})
```
