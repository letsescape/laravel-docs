<!-- # Slack -->
# Slack

<!--
- [Introduction](#introduction)
- [Setting up a Slack app](#setting-up-a-slack-app)
- [Routing notifications](#routing-notifications)
- [Writing messages](#writing-messages)
    - [Text and escaping](#text-and-escaping)
    - [Blocks](#blocks)
    - [Message options](#message-options)
    - [Slack's limits](#slacks-limits)
- [Buttons and menus](#buttons-and-menus)
    - [Receiving interactions](#receiving-interactions)
    - [Writing actions](#writing-actions)
    - [Menus](#menus)
    - [Replying to the user](#replying-to-the-user)
- [Posting to your users' workspaces](#posting-to-your-users-workspaces)
    - [Distributing your app](#distributing-your-app)
    - [Adding the app to a workspace](#adding-the-app-to-a-workspace)
    - [Routing to an installation](#routing-to-an-installation)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Setting up a Slack app](#setting-up-a-slack-app)
- [Routing notifications](#routing-notifications)
- [Writing messages](#writing-messages)
    - [Text and escaping](#text-and-escaping)
    - [Blocks](#blocks)
    - [Message options](#message-options)
    - [Slack's limits](#slacks-limits)
- [Buttons and menus](#buttons-and-menus)
    - [Receiving interactions](#receiving-interactions)
    - [Writing actions](#writing-actions)
    - [Menus](#menus)
    - [Replying to the user](#replying-to-the-user)
- [Posting to your users' workspaces](#posting-to-your-users-workspaces)
    - [Distributing your app](#distributing-your-app)
    - [Adding the app to a workspace](#adding-the-app-to-a-workspace)
    - [Routing to an installation](#routing-to-an-installation)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Many teams already watch Slack for deploys, payments, and alerts, so it's often the best place to tell them something happened. Laravel sends [notifications](notifications.md) to Slack as [Block Kit](https://docs.slack.dev/block-kit) messages, with sections, fields, images, and buttons. A button may also run your code when someone clicks it, such as to refund an invoice from the message that reports the payment. -->
많은 팀이 이미 Slack에서 배포, 결제, 알림을 확인하므로, 무언가 일어났음을 알리기에 Slack이 가장 적합한 경우가 많습니다. Laravel은 섹션, 필드, 이미지, 버튼이 포함된 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 [notifications](notifications.md)을 Slack에 보냅니다. 버튼을 클릭하면 코드가 실행되도록 할 수도 있습니다. 예를 들어 결제를 알리는 메시지에서 청구서를 환불할 수 있습니다.

<!-- For example, suppose your application has a `Team` model. This notification tells a team that their site was deployed: -->
예를 들어 애플리케이션에 `Team` 모델이 있다고 가정해 보겠습니다. 이 알림은 팀에 사이트가 배포되었음을 알립니다:

```go
// notifications/deployed.go
package notifications

import (
	"github.com/laravel/go-framework/notification"
	"github.com/laravel/go-framework/slack"

	"app/models"
)

type Deployed struct {
	Site   string
	Commit string
	URL    string
}

func (n Deployed) Messages(team *models.Team) (notification.Messages, error) {
	return notification.Messages{
		Channels: []any{slack.Message{
			Text: slack.Markdownf("%s was deployed", n.Site),
			Blocks: []slack.Block{
				slack.Header{Text: "Deployment finished"},
				slack.Section{Text: slack.Markdownf("Deployed `%s` to *%s*.", n.Commit, n.Site)},
				slack.Actions{Elements: []slack.Element{
					slack.Button{Label: "View deployment", URL: n.URL, Style: slack.Primary},
				}},
			},
		}},
	}, nil
}
```

<!-- You send the notification as you send any other notification, as in `notification.Send(r, deployed, &team)`. First, [set up a Slack app](#setting-up-a-slack-app) and give the team a [Slack route](#routing-notifications). -->
`notification.Send(r, deployed, &team)`에서처럼 다른 알림과 같은 방식으로 이 알림을 보냅니다. 먼저 [set up a Slack app](#setting-up-a-slack-app)하고 팀에 [Slack route](#routing-notifications)을 부여합니다.

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team: -->
Slack 메시지를 보내기 전에 Slack 앱을 만드세요. 앱은 메시지를 게시하는 봇이며, 앱의 토큰은 `SLACK_BOT_TOKEN`에 넣습니다. 팀을 위한 알림처럼 자신의 워크스페이스에 메시지를 게시하려면:

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)을 열고 **새 앱 만들기**를 선택한 다음 **처음부터 만들기**를 선택합니다. 앱 이름을 지정하고 워크스페이스를 선택합니다.
2. **OAuth 및 권한**을 엽니다. **봇 토큰 범위** 아래에 `chat:write`를 추가합니다.
3. **워크스페이스에 설치**를 선택한 다음 **허용**을 선택합니다.
4. `xoxb-`로 시작하는 **봇 사용자 OAuth 토큰**을 복사하여 `SLACK_BOT_TOKEN`에 넣습니다.
5. 앱이 메시지를 게시할 각 채널에서 `/invite @YourApp`을 입력하여 앱을 초대합니다.

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
초대 없이 모든 공개 채널에 메시지를 게시하려면 `chat:write.public` 범위도 추가하세요. 비공개 채널에는 항상 초대가 필요합니다.

<!-- Laravel reads the token into `cfg.Slack.BotToken`. When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. To let other workspaces add your app, you'll set `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET` as well, as [Distributing your app](#distributing-your-app) describes. -->
Laravel은 토큰을 읽어 `cfg.Slack.BotToken`에 저장합니다. 메시지에 버튼이나 메뉴가 있으면 [Receiving interactions](#receiving-interactions)에 설명된 대로 `SLACK_SIGNING_SECRET`도 설정합니다. 다른 워크스페이스에서 앱을 추가할 수 있도록 하려면 [Distributing your app](#distributing-your-app)에 설명된 대로 `SLACK_CLIENT_ID`와 `SLACK_CLIENT_SECRET`도 설정합니다.

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable has a `SlackRoute` method that says where its Slack messages go. For example, suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
알림 수신 대상에는 Slack 메시지를 보낼 위치를 지정하는 `SlackRoute` 메서드가 있습니다. 예를 들어 teams 테이블에 `slack_channel_id` 열이 있고, 채널을 선택하지 않은 팀의 경우 이 열이 비어 있다고 가정해 보겠습니다:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- When `SlackRoute` returns a route without a channel or a webhook, as it does here for a team without a channel, the notifiable doesn't receive Slack messages. -->
여기서 채널이 없는 팀의 경우처럼 `SlackRoute`이 채널이나 웹훅이 없는 경로를 반환하면 알림 수신 대상은 Slack 메시지를 받지 않습니다.

<!-- `Channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**. -->
`Channel`에는 `C0123ABCDEF` 같은 채널 ID나 `#ops` 같은 이름을 지정합니다. 누군가 채널 이름을 변경한 후에도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack의 채널 세부 정보 하단에서 확인할 수 있습니다. **App Home**에서 **Messages Tab**을 켜면 `U0123ABCDEF` 같은 사용자 ID를 사용하여 사용자와 앱 간의 다이렉트 메시지로 게시할 수 있습니다.

<!-- A route with a `Webhook` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token, as in `slack.Route{Webhook: t.SlackWebhookURL}`. Each webhook posts to the one channel you chose when you created the webhook. -->
`Webhook`이 있는 경로는 `slack.Route{Webhook: t.SlackWebhookURL}`에서처럼 토큰이 필요 없는 [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)으로 대신 게시합니다. 각 웹훅은 웹훅을 생성할 때 선택한 단일 채널에 게시합니다.

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification posts to Slack by adding a `slack.Message` to its `Channels`. A message starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it in place of the blocks, so make the text say what the blocks say: -->
알림은 자신의 `Channels`에 `slack.Message`을 추가하여 Slack에 게시합니다. 메시지는 텍스트로 시작합니다. Slack은 데스크톱 및 모바일 알림에 이 텍스트를 표시하고, 스크린 리더는 블록 대신 이 텍스트를 읽으므로 텍스트가 블록과 같은 내용을 전달하도록 작성하세요:

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`을 마크업으로 해석합니다. 예를 들어 `<!channel>`은 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. 메시지의 텍스트, 섹션의 텍스트, 섹션의 필드는 `slack.Markdown`이며 Laravel이 이를 그대로 전송하므로, 작성하는 텍스트에 `*bold*`, `_italic_`, `` `code` `` 같은 Slack 서식을 사용할 수 있습니다.

<!-- Text from anywhere else, such as a customer's name, must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `Markdown` field, so build markdown with these functions: -->
고객 이름처럼 다른 곳에서 가져온 텍스트는 반드시 이스케이프해야 합니다. 그래야 이름을 `<!channel>`으로 지정한 고객이 채널 전체에 알림을 보낼 수 없습니다. Go에서는 `string` 변수를 `Markdown` 필드에 넣을 수 없으므로 다음 함수로 마크다운을 구성하세요:

<!--
| Function | Returns |
| --- | --- |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Mention(userID)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack.Escape(text)` | `&`, `<`, `>`이 이스케이프 처리된 텍스트 |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf`처럼 형식이 지정된 Markdown. 각 인수가 `slack.Markdown`가 아닌 경우 이스케이프 처리함 |
| `slack.Mention(userID)` | `<@U0123ABCDEF>`처럼 사용자에게 알림을 보내는 멘션 |
| `slack.Link(url, label)` | 레이블이 이스케이프된 링크 |
| `slack.Date(t)` | 각 독자에게 자신의 시간대로 표시되는 날짜와 시간 |

<!-- For example, this text mentions a user, links to a site, and shows when the deploy happened. `Markdownf` combines the three without escaping them, because each one is already `slack.Markdown`: -->
예를 들어, 이 텍스트는 사용자를 멘션하고, 사이트 링크를 제공하며, 배포가 이루어진 시점을 표시합니다. 각각이 이미 `slack.Markdown`이므로 `Markdownf`는 이 세 가지를 이스케이프하지 않고 결합합니다:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own, such as `<!here>`, convert a constant, as in `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>` 같은 마크업을 직접 작성해서 보내려면 `slack.Markdown("<!here> The deploy failed.")`처럼 상수를 변환하세요. 사용자가 작성한 텍스트는 절대 변환하지 마세요.

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- Blocks lay out a message's content, such as a header, a section with fields, and a row of buttons. List them in the message's `Blocks`, from top to bottom. For example, this message reports a paid invoice with the amount, a chart, and links to the invoice and to billing: -->
블록은 헤더, 필드가 있는 섹션, 버튼 행 등 메시지의 콘텐츠를 배치합니다. 메시지의 `Blocks`에 위에서 아래 순서로 나열하세요. 예를 들어, 이 메시지는 결제된 청구서를 금액, 차트, 청구서 및 청구 관리 링크와 함께 알립니다:

```go
message := slack.Message{
	Text: "Invoice #42 was paid",
	Blocks: []slack.Block{
		slack.Header{Text: "Invoice paid"},
		slack.Section{
			Text:      "Taylor paid invoice *#42*.",
			Fields:    []slack.Field{{Label: "Amount", Value: "$1,200"}, {Label: "Plan", Value: "Pro"}},
			Accessory: slack.Image{URL: "https://example.com/avatars/taylor.png", AltText: "Taylor"},
		},
		slack.Divider{},
		slack.Image{URL: "https://example.com/charts/revenue.png", AltText: "Revenue this month"},
		slack.Actions{Elements: []slack.Element{
			slack.Button{Label: "View invoice", URL: "https://example.com/invoices/42", Style: slack.Primary},
			slack.Button{Label: "Billing", URL: "https://example.com/billing"},
		}},
		slack.Context{Elements: []slack.ContextElement{slack.Markdown("Sent by Example")}},
	},
}
```

<!-- The `slack` package has a type for each block: -->
`slack` 패키지에는 각 블록에 해당하는 타입이 있습니다:

<!--
| Block | Shows |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten fields in two columns, and an accessory beside them, which is a button, a menu, or an image |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image, with a `Title` above it when you set one |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, such as `slack.Image{...}` next to `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any block, written as Slack's JSON, for blocks without a type here, such as `rich_text` |
-->
| 블록 | 표시 내용 |
| --- | --- |
| `slack.Header` | 크고 굵은 일반 텍스트 |
| `slack.Section` | 마크다운 텍스트, 두 열로 배치된 최대 10개의 필드, 그리고 그 옆에 표시되는 버튼, 메뉴 또는 이미지 형태의 액세서리 |
| `slack.Divider` | 블록 사이의 구분선 |
| `slack.Image` | 이미지. `Title`을 설정하면 이미지 위에 표시됨 |
| `slack.Actions` | 버튼과 메뉴를 나란히 표시 |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")` 옆의 `slack.Image{...}` 같은 작은 텍스트와 이미지 |
| `slack.JSONBlock` | `rich_text`처럼 여기에 타입이 없는 블록을 위해 Slack의 JSON으로 작성한 임의의 블록 |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs [your code](#writing-actions). `Style: slack.Primary` shows a button in green, and `slack.Danger` shows one in red. `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` asks the user to confirm before the click counts. -->
`URL`이 있는 `slack.Button`은 URL을 열고, `Action`이 있는 것은 [your code](#writing-actions)를 실행합니다. `Style: slack.Primary`는 버튼을 녹색으로 표시하고, `slack.Danger`는 빨간색으로 표시합니다. `Confirm: &slack.Confirm{Text: "Refund $1,200?"}`는 클릭이 유효하게 처리되기 전에 사용자에게 확인을 요청합니다.

<!-- To preview a message while you design it, print the link that `message.BuilderURL()` returns. The link opens Slack's Block Kit Builder with the message's blocks. -->
메시지를 디자인하면서 미리 보려면 `message.BuilderURL()`이 반환하는 링크를 출력하세요. 이 링크는 메시지의 블록이 담긴 Slack의 Block Kit Builder를 엽니다.

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- A message has a few fields besides its blocks. `Thread` replies in the thread of the message with that timestamp, and `ReplyBroadcast` shows the reply in the channel too. `HideLinkPreviews` and `HideMediaPreviews` turn off Slack's previews of links and media. -->
메시지에는 블록 외에도 몇 가지 필드가 있습니다. `Thread`는 해당 타임스탬프를 가진 메시지의 스레드에 답글을 달고, `ReplyBroadcast`는 답글을 채널에도 표시합니다. `HideLinkPreviews`와 `HideMediaPreviews`는 Slack의 링크 및 미디어 미리보기를 끕니다.

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them. For example, this message replies in a deploy's thread as the deploy bot, without a link preview: -->
로켓 아이콘을 사용하는 "Deploy bot"처럼 다른 이름이나 아이콘으로 게시하려면 `Username`과 함께 `IconEmoji` 또는 `IconURL`를 설정하세요. 이 필드에는 `chat:write.customize` 권한 범위가 필요하며, 웹훅은 이 필드를 무시합니다. 예를 들어, 다음 메시지는 링크 미리보기 없이 배포 봇으로 배포 스레드에 답글을 답니다:

```go
message := slack.Message{
	Text:             "Deploy finished.",
	Thread:           "1700000000.000100",
	HideLinkPreviews: true,
	Username:         "Deploy bot",
	IconEmoji:        ":rocket:",
}
```

<a name="slacks-limits"></a>
<!-- ### Slack's limits -->
### Slack's limits

<!-- Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits as the notification builds it, before it sends anything, so a message over a limit fails in your tests rather than only in production. The error names the block: -->
Slack은 메시지당 블록 50개, 섹션 텍스트 3,000자, 버튼 레이블 75자와 같은 Block Kit 제한을 초과하는 메시지를 거부합니다. Laravel은 알림이 각 메시지를 구성할 때, 아무것도 보내기 전에 이러한 제한을 확인하므로, 제한을 초과하는 메시지는 프로덕션에서만 실패하는 것이 아니라 테스트에서 실패합니다. 오류에는 해당 블록이 명시됩니다:

```text
slack: the message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. A [queued notification](notifications.md#queueing-notifications) retries a rate limit or an outage at Slack, and fails without another try for an error that won't go away. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel`과 같은 Slack 오류와 함께 전송이 실패합니다. [queued notification](notifications.md#queueing-notifications)는 속도 제한이나 Slack 장애가 발생하면 재시도하고, 해소되지 않을 오류가 발생하면 재시도 없이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
일부 메시지는 **환불** 버튼이 있는 결제 알림이나 우선순위를 설정하는 메뉴가 있는 인시던트처럼 응답을 요청합니다. 누군가 버튼을 클릭하거나 메뉴에서 항목을 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack이 요청에 서명했는지 확인한 다음 버튼의 액션을 실행합니다. 이 액션은 메시지를 업데이트하거나 클릭한 사람에게 답글을 보낼 수 있습니다.

<a name="receiving-interactions"></a>
<!-- ### Receiving interactions -->
### Receiving interactions

<!--
1. Mount `slack.Interactions` in your API routes, in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. CSRF 보호를 건너뛰는 `routes/api.go`의 API 라우트에 `slack.Interactions`를 마운트하세요:

    ```go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켜세요. **Request URL**을 `https://example.com/api/slack/interactions`와 같은 라우트 URL로 설정하세요. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끄세요. `slack.Interactions`는 HTTP로 요청을 수신하기 때문입니다.
3. **Basic Information**의 **Signing Secret**을 `SLACK_SIGNING_SECRET`에 복사하세요.

<!-- `slack.Interactions` answers a request that Slack didn't sign with a `401`, so nobody else can run your actions. -->
`slack.Interactions`는 Slack이 서명하지 않은 요청에 `401`로 응답하므로, 다른 누구도 액션을 실행할 수 없습니다.

<!-- Slack waits only three seconds for an answer, so `slack.Interactions` queues each action and answers right away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request. -->
Slack은 응답을 3초만 기다리므로, `slack.Interactions`는 각 액션을 큐에 넣고 즉시 응답합니다. [Run a queue worker](queues.md#running-the-worker)하거나, 개발 환경에서는 `QUEUE_CONNECTION=sync`를 설정하여 요청 처리 중에 각 액션을 실행하세요.

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. For example, suppose your users table has a `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
액션은 필드를 데이터로 사용하는 타입입니다. 액션의 `Handle` 메서드는 `ctx`와 `*slack.Interaction`를 받습니다. 예를 들어, users 테이블에 `slack_id` 열과 `is_admin` 열이 있고, invoices 테이블에 null을 허용하는 `refunded_at` 열이 있다고 가정해 보겠습니다. 이 액션은 관리자가 버튼을 클릭하면 청구서를 환불합니다:

```go
// actions/refund.go
package actions

import (
	"context"
	"database/sql"
	"errors"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/slack"

	"app/models"
)

type Refund struct {
	InvoiceID int64 `json:"invoice_id"`
}

func (a Refund) Handle(ctx context.Context, interaction *slack.Interaction) error {
	user, err := model.Query[models.User]().Where("slack_id", "=", interaction.UserID).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return interaction.Reply(ctx, slack.Message{Text: "Connect your Slack account to refund invoices."})
	}
	if err != nil {
		return err
	}
	if !user.IsAdmin {
		return interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
	}

	_, err = db.Table("invoices").
		Where("id", "=", a.InvoiceID).
		Update(ctx, db.Values{"refunded_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	return interaction.Update(ctx, slack.Message{
		Text: slack.Markdownf("Invoice #%d refunded by %s", a.InvoiceID, slack.Mention(interaction.UserID)),
	})
}
```

<!-- List a value of each action type in your application's options, in `bootstrap/app.go`, so the worker can find an action by its name: -->
워커가 이름으로 액션을 찾을 수 있도록 애플리케이션 옵션의 `bootstrap/app.go`에 각 액션 타입의 값을 나열하세요:

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- A [package](packages.md) adds its actions with `app.SlackActions` in its `Register` method. -->
[package](packages.md)는 `Register` 메서드에서 `app.SlackActions`를 사용하여 액션을 추가합니다.

<!-- Put the action in a button, and Slack sends the action back with each click: -->
버튼에 액션을 넣으면 Slack이 클릭할 때마다 해당 액션을 다시 전송합니다:

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- The message stores the action's fields as JSON, and Slack limits how much data a button or menu option holds, so keep the fields to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지는 액션의 필드를 JSON으로 저장하며, Slack은 버튼이나 메뉴 옵션에 담을 수 있는 데이터의 양을 제한하므로, 필드에는 ID만 넣고 나머지는 `Handle`에서 불러오세요. Slack이 각 요청에 서명하므로 누구도 필드를 변경할 수 없지만, 메시지를 볼 수 있는 사람은 누구나 버튼을 클릭할 수 있습니다. 위의 `Refund`처럼, 클릭한 사람에게 액션이 수행하는 작업을 할 권한이 있는지 항상 `Handle`에서 확인하세요.

<!-- The action runs in a queued job, so an error that `Handle` returns fails the job as other jobs fail. If a click names an action type that your options don't list, Laravel logs a warning and the click does nothing. -->
액션은 큐에 등록된 작업에서 실행되므로, `Handle`가 오류를 반환하면 다른 작업과 마찬가지로 해당 작업이 실패합니다. 클릭에 지정된 액션 타입이 옵션에 나열되어 있지 않으면 Laravel은 경고를 기록하고 해당 클릭은 아무 작업도 수행하지 않습니다.

<!-- Slack sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`. Before you move or rename an action, give it an `ActionName` method that returns its old name. Otherwise the buttons in messages you've already sent stop working. For example, if you rename `Refund` to `IssueRefund`, keep the name that Slack already holds: -->
Slack은 클릭할 때마다 액션의 이름을 다시 전송합니다. 기본적으로 이름은 `app/actions.Refund`처럼 타입의 패키지 경로와 이름으로 구성됩니다. 액션을 이동하거나 이름을 변경하기 전에 이전 이름을 반환하는 `ActionName` 메서드를 추가하세요. 그렇지 않으면 이미 보낸 메시지의 버튼이 작동하지 않게 됩니다. 예를 들어 `Refund`의 이름을 `IssueRefund`(으)로 변경한다면 Slack이 이미 보유한 이름을 유지하세요:

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- A `slack.Select` lists options, each with an action of the same type, and picking an option runs its action. For example, suppose your application has a `SetPriority` action, written like `Refund`, whose fields are an `IncidentID` and a `Level`: -->
`slack.Select`는 같은 타입의 액션이 각각 연결된 옵션들을 나열하며, 옵션을 선택하면 해당 액션이 실행됩니다. 예를 들어 애플리케이션에 `Refund`처럼 작성된 `SetPriority` 액션이 있고, 이 액션의 필드가 `IncidentID`와 `Level`라고 가정해 보겠습니다:

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}
```

<!-- Slack has four kinds of menus. Two of them list options that you write, and the other two list the workspace's users or conversations: -->
Slack에는 네 가지 종류의 메뉴가 있습니다. 그중 두 가지는 직접 작성한 옵션을 나열하고, 나머지 두 가지는 워크스페이스의 사용자 또는 대화를 나열합니다:

<!--
| Element | Shows | The action reads |
| --- | --- | --- |
| `slack.Select` | A menu of your options, up to 100 | The picked option's action |
| `slack.Overflow` | A "⋯" button that opens up to five options | The picked option's action |
| `slack.UsersSelect` | A menu of the workspace's users | `interaction.SelectedUser` |
| `slack.ConversationsSelect` | A menu of channels and conversations | `interaction.SelectedConversation` |
-->
| 요소 | 표시 내용 | 액션이 읽는 값 |
| --- | --- | --- |
| `slack.Select` | 직접 작성한 옵션을 최대 100까지 표시하는 메뉴 | 선택한 옵션의 액션 |
| `slack.Overflow` | 최대 다섯 개의 옵션을 여는 "⋯" 버튼 | 선택한 옵션의 액션 |
| `slack.UsersSelect` | 워크스페이스의 사용자 메뉴 | `interaction.SelectedUser` |
| `slack.ConversationsSelect` | 채널 및 대화 메뉴 | `interaction.SelectedConversation` |

<!-- Put menus in an `Actions` block, or beside a section's text as the section's `Accessory`. -->
메뉴를 `Actions` 블록에 넣거나, 섹션의 `Accessory`로 섹션 텍스트 옆에 배치하세요.

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- The `*slack.Interaction` replies through a URL that Slack sends with each click, so it needs no token. It also holds who clicked, as `UserID` and `TeamID`, and where, as `ChannelID` and `MessageTS`. Its methods answer the click: -->
`*slack.Interaction`는 클릭할 때마다 Slack이 보내는 URL을 통해 응답하므로 토큰이 필요하지 않습니다. 또한 클릭한 사람을 `UserID`와 `TeamID`로, 클릭한 위치를 `ChannelID`와 `MessageTS`로 보관합니다. 다음 메서드로 클릭에 응답합니다:

<!--
| Method | Does |
| --- | --- |
| `Reply(ctx, message)` | Posts a message that only the person who clicked can see |
| `Update(ctx, message)` | Replaces the message that holds the button or menu |
| `Delete(ctx)` | Deletes the message that holds the button or menu |
-->
| 메서드 | 기능 |
| --- | --- |
| `Reply(ctx, message)` | 클릭한 사람만 볼 수 있는 메시지를 게시합니다 |
| `Update(ctx, message)` | 버튼이나 메뉴가 포함된 메시지를 교체합니다 |
| `Delete(ctx)` | 버튼이나 메뉴가 포함된 메시지를 삭제합니다 |

<!-- Slack accepts up to five replies to a click, within 30 minutes of the click. To post after that, send a notification. -->
Slack은 클릭 후 30분 이내에 해당 클릭에 대한 응답을 최대 다섯 개까지 허용합니다. 그 이후에 게시하려면 알림을 보내세요.

<a name="posting-to-your-users-workspaces"></a>
<!-- ## Posting to your users' workspaces -->
## Posting to your users' workspaces

<!-- A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
각 팀의 채널에 배포 메시지를 보내는 등 고객에게 알림을 보내는 플랫폼은 각 고객의 워크스페이스에 앱이 설치되어 있어야 합니다. 각 고객은 Slack의 OAuth 흐름을 통해 앱을 추가하며, 이 과정에서 애플리케이션은 해당 고객의 워크스페이스용 봇 토큰을 받습니다.

<a name="distributing-your-app"></a>
<!-- ### Distributing your app -->
### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.
-->
1. 앱 설정에서 **OAuth & Permissions**를 여세요. **Redirect URLs** 아래에 `https://example.com/slack/callback`과 같은 콜백 URL을 추가하세요. 이 URL은 HTTPS를 사용해야 합니다.
2. `chat:write` 및 `incoming-webhook`와 같이 앱에 필요한 봇 토큰 범위를 추가하세요. `incoming-webhook`를 사용하면 앱을 추가하는 사람이 Slack의 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화하세요. 그러면 Slack Marketplace에 등록하지 않아도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**의 **Client ID**와 **Client Secret**을 `SLACK_CLIENT_ID` 및 `SLACK_CLIENT_SECRET`에 복사하세요.

<!-- Laravel reads them into `cfg.Slack.ClientID` and `cfg.Slack.ClientSecret`. -->
Laravel은 이 값들을 읽어 `cfg.Slack.ClientID` 및 `cfg.Slack.ClientSecret`에 넣습니다.

<a name="adding-the-app-to-a-workspace"></a>
<!-- ### Adding the app to a workspace -->
### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first handler stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
앱을 추가하는 데는 두 개의 핸들러가 사용됩니다. 하나는 고객을 Slack으로 보내고, 다른 하나는 Slack이 고객을 다시 보내는 곳입니다. 첫 번째 핸들러는 임의의 `state`를 [session](session.md)에 저장하고 두 번째 핸들러는 이를 확인하므로, 다른 사이트가 자신의 워크스페이스를 고객의 팀에 연결할 수 없습니다.

<!-- For example, suppose each user is on a team through a `TeamID` field, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
예를 들어 각 사용자가 `TeamID` 필드를 통해 팀에 속해 있고, teams 테이블에 `slack_channel_id` 열과 `slack_bot_token`라는 이름의 null을 허용하는 `text` 열이 있다고 가정해 보겠습니다. 봇 토큰을 가진 사람은 누구나 고객의 워크스페이스에서 앱으로 게시할 수 있으므로, [encrypt the column](encryption.md#encrypting-model-columns):

```go
// models/team.go
type Team struct {
	ID             int64                    `json:"id"`
	Name           string                   `json:"name"`
	SlackChannelID string                   `json:"slack_channel_id"`
	SlackBotToken  *crypt.Encrypted[string] `json:"-"`
	CreatedAt      time.Time                `json:"created_at"`
	UpdatedAt      time.Time                `json:"updated_at"`
}
```

<!-- `slack.AuthorizeURL` returns the address of Slack's consent screen, with your client ID, the scopes, and the state. After the customer allows the app, `slack.Install` trades the code that Slack sends back for the workspace's bot token and the channel the customer picked. The callback stores both on the team: -->
`slack.AuthorizeURL`는 클라이언트 ID, 범위, 상태가 포함된 Slack 동의 화면의 주소를 반환합니다. 고객이 앱을 허용하면 `slack.Install`는 Slack이 돌려보낸 코드를 워크스페이스의 봇 토큰 및 고객이 선택한 채널과 교환합니다. 콜백은 둘 다 팀에 저장합니다:

```go
// handlers/slackapp/slackapp.go
package slackapp

import (
	"crypto/rand"
	"net/http"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/slack"
	"github.com/laravel/go-framework/web"

	"app/models"
)

func Connect(r *web.Request) *web.Response {
	state := rand.Text()

	r.Session().Put("slack.state", state)

	return web.Redirect(slack.AuthorizeURL(r, state, "chat:write", "incoming-webhook"))
}

func Callback(r *web.Request) *web.Response {
	state, _ := r.Session().Pull("slack.state").(string)
	if state == "" || state != r.Query("state") {
		return web.Abort(http.StatusForbidden)
	}

	code := r.Query("code")
	if code == "" {
		return web.Abort(http.StatusBadRequest)
	}

	installation, err := slack.Install(r, code)
	if err != nil {
		return web.Fail(err)
	}

	team, err := model.Find[models.Team](r, r.User[models.User]().TeamID)
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &team, db.Values{
		"slack_channel_id": installation.Webhook.ChannelID,
		"slack_bot_token":  installation.BotToken,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Redirect("/settings/notifications")
}
```

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. The `Installation` also holds the workspace's `TeamID` and `TeamName`, which you may store to show the customer which workspace they connected. -->
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 매개변수와 함께 고객을 다시 보내므로, 콜백은 `400`로 응답합니다. `Installation`에는 워크스페이스의 `TeamID` 및 `TeamName`도 들어 있으며, 이를 저장하여 고객에게 어떤 워크스페이스를 연결했는지 보여줄 수 있습니다.

<!-- Register both handlers in your `web` routes, which provide the session, for signed-in users: -->
로그인한 사용자를 위해 세션을 제공하는 `web` 라우트에 두 핸들러를 모두 등록하세요:

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
그런 다음 팀 설정 페이지에 **Add to Slack** 버튼을 추가하여 첫 번째 라우트로 연결하세요:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- ### Routing to an installation -->
### Routing to an installation

<!-- Once a team has added your app, route the team's notifications with the team's own token. A route's `Token` replaces `SLACK_BOT_TOKEN` for that route: -->
팀이 앱을 추가하면 해당 팀의 토큰으로 팀 알림을 라우팅하세요. 라우트의 `Token`은 해당 라우트에서 `SLACK_BOT_TOKEN`을 대체합니다:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

<!-- A team that hasn't added the app gets an empty route, so the team doesn't receive Slack messages. -->
앱을 추가하지 않은 팀에는 빈 라우트가 반환되므로 해당 팀은 Slack 메시지를 받지 않습니다.

<!-- Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
팀은 나중에 설정 페이지에서 선택한 채널과 같은 다른 채널에서 메시지를 받고 싶어 하는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp` 명령으로 앱을 채널에 초대하도록 요청하세요. 앱에 `chat:write.public` 범위가 있으면 공개 채널에는 초대가 필요하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You'll want to check that the right teams hear about the right events without posting to a real workspace. A `slacktest.Fake` records each message in place of posting it. Build the client, then pass it to `slacktest.New`, which installs the fake in the client's application: -->
실제 워크스페이스에 게시하지 않고도 적절한 팀에 적절한 이벤트가 전달되는지 확인하고 싶을 것입니다. `slacktest.Fake`은 각 메시지를 게시하는 대신 기록합니다. 클라이언트를 생성한 다음 `slacktest.New`에 전달하면 클라이언트의 애플리케이션에 페이크가 설치됩니다:

```go
package feature_test

import (
	"strings"
	"testing"

	"github.com/laravel/go-framework/slack"
	"github.com/laravel/go-framework/slacktest"

	"app/tests"
)

func TestDeployingNotifiesTheTeam(t *testing.T) {
	client := tests.New(t)
	posts := slacktest.New(client)

	// Create the team with its Slack channel...

	client.Post("/teams/1/deployments", nil).AssertOK()

	posts.AssertSent(func(post slack.Post) bool {
		return post.Route.Channel == "C0123ABCDEF" && strings.Contains(string(post.Message.Text), "was deployed")
	})
}
```

<!-- A message over [Slack's limits](#slacks-limits) fails the test, as it would fail a real send. Besides `AssertSent`, the fake has `AssertSentTimes(count)`, `AssertNothingSent()`, and `Sent()`, which returns each post in order. -->
[Slack's limits](#slacks-limits)을 초과하는 메시지는 실제 전송이 실패하는 것처럼 테스트도 실패하게 합니다. 페이크는 `AssertSent` 외에도 `AssertSentTimes(count)`, `AssertNothingSent()`, 그리고 각 게시물을 순서대로 반환하는 `Sent()`를 제공합니다.

<!-- The fake records the responses of [actions](#replying-to-the-user) too, in place of sending them to Slack. A response's `Response` field is `slack.Replied`, `slack.Updated`, or `slack.Deleted`, and its route's `Channel` is the channel of the message that was clicked. You may therefore test an action without a click, by calling its `Handle` with an `Interaction` of your own. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
페이크는 [actions](#replying-to-the-user)의 응답도 Slack에 보내는 대신 기록합니다. 응답의 `Response` 필드는 `slack.Replied`, `slack.Updated` 또는 `slack.Deleted`이며, 해당 라우트의 `Channel`는 클릭한 메시지가 있는 채널입니다. 따라서 직접 만든 `Interaction`으로 액션의 `Handle`를 호출하면 클릭 없이도 액션을 테스트할 수 있습니다. 예를 들어, 이 테스트는 [`Refund`](#writing-actions) 액션이 관리자가 아닌 사용자를 거부하는지 확인합니다:

```go
func TestOnlyAdminsCanRefundInvoices(t *testing.T) {
	client := tests.New(t)
	posts := slacktest.New(client)

	// Create a user who isn't an admin, with the Slack ID U0123ABCDEF...

	interaction := &slack.Interaction{UserID: "U0123ABCDEF", ChannelID: "C0123ABCDEF", MessageTS: "1700000000.000100"}
	if err := (actions.Refund{InvoiceID: 42}).Handle(client.Context(), interaction); err != nil {
		t.Fatal(err)
	}

	posts.AssertSent(func(post slack.Post) bool {
		return post.Response == slack.Replied && post.Message.Text == "Only admins can refund invoices."
	})
}
```

<!-- The [notification fake](notifications.md#testing) records Slack messages along with the rest of each notification. `notificationtest.Message[slack.Message](sent)` returns the message that was built, and `false` when the notifiable received none. To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead, and read the body of the request to `slack.com/api/chat.postMessage`. -->
[notification fake](notifications.md#testing)는 각 알림의 나머지 내용과 함께 Slack 메시지를 기록합니다. `notificationtest.Message[slack.Message](sent)`는 생성된 메시지를 반환하며, 알림 수신 대상이 메시지를 받지 않은 경우에는 `false`를 반환합니다. Slack이 수신하는 JSON을 확인하려면 대신 [HTTP client](http-client.md#testing)를 페이크로 대체하고, `slack.com/api/chat.postMessage`로 보내는 요청의 본문을 읽으세요.

<!-- To test your callback without a real workspace, fake Slack's answer to `slack.com/api/oauth.v2.access` with the [HTTP client fake](http-client.md#testing). Then sign in, store a state in the session with [`WithSession`](session.md#testing), and visit the callback with the same state: -->
실제 워크스페이스 없이 콜백을 테스트하려면 [HTTP client fake](http-client.md#testing)를 사용하여 `slack.com/api/oauth.v2.access`에 대한 Slack의 응답을 모의하세요. 그런 다음 로그인하고, [`WithSession`](session.md#testing)를 사용하여 세션에 상태를 저장한 뒤, 동일한 상태로 콜백에 접속하세요:

```go
func TestAddingTheAppStoresTheTeamsChannel(t *testing.T) {
	client := tests.New(t)
	httpclienttest.New(client).Respond("slack.com/api/oauth.v2.access", httpclienttest.JSON(map[string]any{
		"ok":               true,
		"access_token":     "xoxb-test",
		"incoming_webhook": map[string]any{"channel_id": "C0123ABCDEF"},
	}))

	// Create a team and a user in it...

	client.ActingAs(&user).
		WithSession(map[string]any{"slack.state": "test-state"}).
		Get("/slack/callback?state=test-state&code=test-code").
		AssertRedirect("/settings/notifications")
}
```
