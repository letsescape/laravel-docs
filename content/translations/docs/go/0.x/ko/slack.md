<!-- # Slack -->
# Slack

- [Introduction](#introduction)
- [Setting up a Slack app](#setting-up-a-slack-app)
- [Routing notifications](#routing-notifications)
    - [Posting to your own workspace](#posting-to-your-own-workspace)
    - [Posting to your users' workspaces](#posting-to-your-users-workspaces)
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
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Many teams already watch Slack for deploys, payments, and operational alerts, which makes it a natural place to deliver notifications. Laravel can send [notifications](notifications.md) to Slack as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that run your application's code when someone clicks them (for example, refunding an invoice from a payment alert). -->
많은 팀이 이미 Slack에서 배포, 결제, 운영 알림을 확인하므로 Slack은 알림을 전달하기에 자연스러운 공간입니다. Laravel은 섹션, 필드, 이미지, 그리고 클릭하면 애플리케이션 코드를 실행하는 대화형 버튼(예: 결제 알림에서 청구서 환불 처리)이 포함된 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 Slack에 [notifications](notifications.md)을 보낼 수 있습니다.

<!-- For example, suppose your application has a `Team` model. This notification alerts a team when their site is deployed: -->
예를 들어, 애플리케이션에 `Team` 모델이 있다고 가정해 보겠습니다. 다음 알림은 팀의 사이트가 배포되면 해당 팀에 알립니다:

```go
// notifications/deployed.go
package notifications

import (
	"context"

	"go.laravel.com/notification"
	"go.laravel.com/slack"

	"app/models"
)

type Deployed struct {
	Site   string
	Commit string
	URL    string
}

func (n Deployed) Messages(ctx context.Context, team *models.Team) (notification.Messages, error) {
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

<!-- Send it with `notification.Send(r, deployed, team)` once you've [set up a Slack app](#setting-up-a-slack-app) and given the team a [Slack route](#routing-notifications). -->
[set up a Slack app](#setting-up-a-slack-app)에서 Slack 앱을 설정하고 팀에 [Slack route](#routing-notifications)를 지정한 뒤 `notification.Send(r, deployed, team)`으로 보내세요.

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (like alerts for your team): -->
Slack 메시지를 보내기 전에 Slack 앱을 만드세요. 이 앱은 메시지를 게시하는 봇이며, 앱의 토큰은 `SLACK_BOT_TOKEN`에 넣습니다. 자신의 워크스페이스에 게시하려면(예: 팀을 위한 알림) 다음 단계를 따르세요:

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)을 열고 **Create New App**을 선택한 다음 **From scratch**를 선택하세요. 앱 이름을 지정하고 워크스페이스를 선택하세요.
2. **OAuth & Permissions**를 여세요. **Bot Token Scopes** 아래에 `chat:write`를 추가하세요.
3. **Install to Workspace**를 선택한 다음 **Allow**를 선택하세요.
4. `xoxb-`로 시작하는 **Bot User OAuth Token**을 복사하여 `SLACK_BOT_TOKEN`에 넣으세요.
5. 앱이 메시지를 게시할 각 채널에서 `/invite @YourApp`를 입력하여 앱을 초대하세요.

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
초대 없이 공개 채널에 게시하려면 `chat:write.public` 스코프도 추가하세요. 비공개 채널에는 항상 초대가 필요합니다.

<!-- When your messages include buttons or menus, also set `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). Applications that post only to their customers' workspaces store a token for each workspace and leave `SLACK_BOT_TOKEN` unset, as [posting to your users' workspaces](#posting-to-your-users-workspaces) describes. -->
메시지에 버튼이나 메뉴가 있으면 [receiving interactions](#receiving-interactions)를 위해 `SLACK_SIGNING_SECRET`도 설정하세요. 고객의 워크스페이스에만 게시하는 애플리케이션은 [posting to your users' workspaces](#posting-to-your-users-workspaces)에서 설명하는 대로 워크스페이스마다 토큰을 저장하고 `SLACK_BOT_TOKEN`은 설정하지 않습니다.

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable has a `SlackRoute` method that returns a `slack.Route`, which says where its Slack messages are delivered. -->
알림 수신 대상에는 Slack 메시지의 전달 위치를 지정하는 `slack.Route`를 반환하는 `SlackRoute` 메서드가 있습니다.

<a name="posting-to-your-own-workspace"></a>
<!-- ### Posting to your own workspace -->
### Posting to your own workspace

<!-- Suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
teams 테이블에 `slack_channel_id` 컬럼이 있고, 채널을 선택하지 않은 팀에서는 이 값이 비어 있다고 가정하겠습니다.

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- When `SlackRoute` returns a route without a channel or a webhook, as it does here for a team that hasn't picked a channel, the notifiable doesn't receive Slack messages. -->
여기서 채널을 선택하지 않은 팀의 경우처럼 `SlackRoute`가 채널이나 웹훅이 없는 라우트를 반환하면 알림 수신 대상은 Slack 메시지를 받지 않습니다.

<!-- A route's `Channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID (like `U0123ABCDEF`) posts to that user's direct messages with your app once you turn on the **Messages Tab** under **App Home** in your Slack app's settings. -->
라우트의 `Channel`에는 채널 ID(`C0123ABCDEF`) 또는 이름(`#ops`)을 지정할 수 있습니다. 누군가 채널 이름을 변경해도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack의 채널 세부 정보 하단에서 찾을 수 있습니다. Slack 앱 설정의 **App Home** 아래에서 **Messages Tab**을 켜면 사용자 ID(예: `U0123ABCDEF`)로 해당 사용자와 앱 간의 다이렉트 메시지에 게시할 수 있습니다.

<!-- If you don't need to pick channels as your application runs or manage a bot token, you may route notifications to a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead by setting the route's `Webhook`. This is useful for letting customers paste a webhook URL into their notification settings, or for posting internal alerts without setting `SLACK_BOT_TOKEN`: -->
애플리케이션 실행 중에 채널을 선택하거나 봇 토큰을 관리할 필요가 없다면, 라우트의 `Webhook`를 설정하여 대신 Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)으로 알림을 라우팅할 수 있습니다. 이는 고객이 자신의 알림 설정에 웹훅 URL을 붙여 넣도록 하거나, `SLACK_BOT_TOKEN`을 설정하지 않고 내부 알림을 게시할 때 유용합니다:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Webhook: t.SlackWebhookURL}
}
```

<!-- Each incoming webhook is tied to the channel chosen when it was created in Slack, so Laravel posts every message to that channel. Unlike a bot token, an incoming webhook can't post to other channels or change the sender's name and icon. -->
각 수신 웹훅은 Slack에서 생성할 때 선택한 채널에 연결되므로 Laravel은 모든 메시지를 그 채널에 게시합니다. 봇 토큰과 달리 수신 웹훅은 다른 채널에 게시하거나 발신자 이름과 아이콘을 바꿀 수 없습니다.

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, posting deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
고객에게 알림을 보내는 플랫폼(예: 각 팀의 채널에 배포 메시지를 게시하는 플랫폼)은 각 고객의 워크스페이스에 앱이 있어야 합니다. 각 고객은 Slack의 OAuth 흐름을 통해 앱을 추가하며, 이를 통해 애플리케이션은 해당 고객의 워크스페이스용 봇 토큰을 받습니다.

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, like `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. 앱 설정에서 **OAuth & Permissions**를 엽니다. **Redirect URLs** 아래에 `https://example.com/slack/callback`와 같은 콜백 URL을 추가합니다. 반드시 HTTPS를 사용해야 합니다.
2. `chat:write` 및 `incoming-webhook`와 같이 앱에 필요한 봇 토큰 범위를 추가합니다. `incoming-webhook`를 사용하면 앱을 추가하는 사람이 Slack의 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화합니다. 그러면 Slack Marketplace에 등록하지 않아도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**에서 **Client ID**와 **Client Secret**을 복사하여 `.env` 파일에 추가합니다:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values for you, and the `slack` functions in the next section use them, so your application doesn't pass them around itself. -->
Laravel이 두 값을 읽고 다음 절의 `slack` 함수에서 사용하므로 애플리케이션이 직접 이 값들을 전달할 필요가 없습니다.

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
앱을 추가하는 데는 고객을 Slack으로 보내는 핸들러와 Slack이 고객을 돌려보내는 핸들러, 두 개가 필요합니다. 첫 핸들러는 무작위 `state`를 [session](session.md)에 저장하고 두 번째 핸들러는 이를 확인합니다. 따라서 다른 사이트가 자신의 워크스페이스를 고객의 팀에 연결할 수 없습니다.

<!-- Suppose each user has a `team_id` column, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
각 사용자에 `team_id` 컬럼이 있고 teams 테이블에 `slack_channel_id` 컬럼과 null을 허용하는 `slack_bot_token`이라는 `text` 컬럼이 있다고 가정하겠습니다. 봇 토큰을 가진 사람은 누구나 고객의 워크스페이스에 앱의 이름으로 게시할 수 있으므로 [encrypt the column](encryption.md#encrypting-model-columns)에 따라 컬럼을 암호화하세요.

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
`slack.AuthorizeURL`은 클라이언트 ID, 스코프, state가 포함된 Slack 동의 화면의 주소를 반환합니다. 고객이 앱을 허용하면 `slack.Install`은 Slack이 돌려준 코드를 워크스페이스의 봇 토큰과 고객이 선택한 채널로 교환합니다. 콜백은 둘 다 팀에 저장합니다.

```go
// handlers/slackapp/slackapp.go
package slackapp

import (
	"crypto/rand"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"
	"go.laravel.com/web"

	"app/models"
)

func Connect(r *web.Request) *web.Response {
	state := rand.Text()

	r.Session().Put("slack.state", state)

	return web.Redirect(slack.AuthorizeURL(r, state, "chat:write", "incoming-webhook"))
}

func Callback(r *web.Request) *web.Response {
	var params struct {
		State string `json:"state"`
		Code  string `json:"code"`
	}
	if err := r.QueryInto(&params); err != nil {
		return web.Fail(err)
	}

	state, _ := r.Session().Pull[string]("slack.state")
	if state == "" || state != params.State {
		return web.Abort(http.StatusForbidden)
	}

	if params.Code == "" {
		return web.Abort(http.StatusBadRequest)
	}

	installation, err := slack.Install(r, params.Code)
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

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 파라미터를 붙여 돌려보내므로 콜백은 `400`으로 응답합니다.

<!-- Register both handlers in `routes/web.go` for authenticated users, so the session middleware is active: -->
세션 미들웨어가 활성화되도록 `routes/web.go`에서 인증된 사용자용으로 두 핸들러를 등록하세요.

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
그런 다음 팀 설정 페이지의 **Add to Slack** 버튼을 첫 라우트에 연결하세요.

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update the team's `SlackRoute` method to post each notification with that team's own bot token rather than `SLACK_BOT_TOKEN`. Because `SlackBotToken` is a `crypt.Encrypted[string]`, Laravel decrypts it when the model loads, so you may pass its `Value` as the route's `Token`: -->
팀이 워크스페이스를 연결하면 `SLACK_BOT_TOKEN` 대신 해당 팀의 봇 토큰으로 각 알림을 게시하도록 팀의 `SlackRoute` 메서드를 수정하세요. `SlackBotToken`은 `crypt.Encrypted[string]`이므로 모델을 불러올 때 Laravel이 복호화합니다. 따라서 `Value`를 라우트의 `Token`으로 전달할 수 있습니다.

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil || t.SlackChannelID == "" {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

<!-- A team that hasn't added your app gets an empty route, so the team doesn't receive Slack messages. -->
앱을 추가하지 않은 팀에는 빈 라우트가 반환되므로 해당 팀은 Slack 메시지를 받지 않습니다.

<!-- Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
팀은 나중에 설정 페이지에서 선택한 채널과 같은 다른 채널에서 메시지를 받고 싶어 하는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp`를 사용하여 앱을 채널에 초대하도록 요청하세요. 앱에 `chat:write.public` 범위가 있으면 공개 채널에는 초대가 필요하지 않습니다.

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification posts to Slack by adding a `slack.Message` to its `Channels`. A message starts with its fallback text. Slack displays this text in desktop and mobile notifications and gives it to screen readers in place of the blocks, so keep it in step with your blocks: -->
알림은 `Channels`에 `slack.Message`를 추가하여 Slack에 게시합니다. 메시지는 대체 텍스트부터 작성합니다. Slack은 데스크톱과 모바일 알림에 이 텍스트를 표시하고 스크린 리더에는 블록 대신 제공하므로 블록과 내용이 일치하도록 유지하세요.

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write in your code may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`를 마크업으로 해석합니다. 예를 들어 `<!channel>`는 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. 메시지의 텍스트, 섹션의 텍스트, 섹션의 필드는 `slack.Markdown`이며 Laravel은 이를 그대로 전송하므로, 코드에 직접 작성하는 텍스트에는 `*bold*`, `_italic_`, `` `code` ``와 같은 Slack 서식을 사용할 수 있습니다.

<!-- Text from anywhere else (like a customer's name) must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `slack.Markdown` field, so build the markdown with these functions: -->
다른 곳에서 가져온 텍스트(예: 고객 이름)는 반드시 이스케이프해야 합니다. 그래야 자신의 이름을 `<!channel>`로 지정한 고객이 채널 전체에 알림을 보낼 수 없습니다. Go에서는 `string` 변수를 `slack.Markdown` 필드에 넣을 수 없으므로 다음 함수로 마크다운을 구성하세요:

<!--
| Function | Returns |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Mention(userID)` | A mention that notifies the user (for example, `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf`처럼 서식을 지정한 Markdown으로, 각 인수가 `slack.Markdown`가 아니면 이스케이프 처리합니다 |
| `slack.Escape(text)` | `&`, `<`, `>`이 이스케이프 처리된 텍스트 |
| `slack.Mention(userID)` | 사용자에게 알림을 보내는 멘션(예: `<@U0123ABCDEF>`) |
| `slack.Link(url, label)` | 레이블이 이스케이프된 링크 |
| `slack.Date(t)` | 각 독자에게 자신의 시간대로 표시되는 날짜와 시간 |

<!-- Combine them with `Markdownf`, which leaves each one as it is because it's already `slack.Markdown`: -->
`Markdownf`로 조합하세요. 각 항목은 이미 `slack.Markdown`이므로 그대로 유지됩니다:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own like `<!here>`, convert a constant: `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>` 같은 직접 작성한 마크업을 보내려면 상수를 변환하세요: `slack.Markdown("<!here> The deploy failed.")`. 사용자가 작성한 텍스트는 절대 변환하지 마세요.

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- ![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp) -->
![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- List [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) in the message's `Blocks`, in order from top to bottom: -->
메시지의 `Blocks`에 [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements)를 위에서 아래 순서로 나열하세요.

```go
message := slack.Message{
	Text: "Invoice #42 was paid",
	Blocks: []slack.Block{
		slack.Header{Text: "Invoice paid"},
		slack.Section{
			Text: "Taylor paid invoice *#42*.",
			Fields: []slack.Field{
				{Label: "Amount", Value: "$1,200"},
				{Label: "Plan", Value: "Pro"},
			},
			Accessory: slack.Image{URL: "https://example.com/avatars/taylor.png", AltText: "Taylor"},
		},
		slack.Divider{},
		slack.Image{URL: "https://example.com/charts/revenue.png", AltText: "Revenue this month"},
		slack.Actions{Elements: []slack.Element{
			slack.Button{
				Label: "View invoice",
				URL:   "https://example.com/invoices/42",
				Style: slack.Primary,
			},
			slack.Button{Label: "Billing", URL: "https://example.com/billing"},
		}},
		slack.Context{Elements: []slack.ContextElement{slack.Markdown("Sent by Example")}},
	},
}
```

<!--
| Block | Adds |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten two-column fields, and a single accessory (a button, menu, or image) |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, like a `slack.Image` beside `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any block, written as Slack's JSON, for blocks without a type here, like `rich_text` |
-->
| 블록 | 추가하는 내용 |
| --- | --- |
| `slack.Header` | 크고 굵은 일반 텍스트 |
| `slack.Section` | Markdown 텍스트, 2열로 배치되는 최대 10개의 필드, 단일 액세서리(버튼, 메뉴 또는 이미지) |
| `slack.Divider` | 블록 사이의 선 |
| `slack.Image` | 이미지 |
| `slack.Actions` | 버튼과 메뉴를 나란히 배치 |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")` 옆의 `slack.Image` 같은 작은 텍스트와 이미지 |
| `slack.JSONBlock` | `rich_text`처럼 여기에 타입이 없는 블록을 위해 Slack의 JSON으로 작성한 임의의 블록 |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs an [interactive action](#writing-actions). Set `Style: slack.Primary` for a green button or `slack.Danger` for a red button, and `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` to require confirmation before the action runs. -->
`URL`이 있는 `slack.Button`은 URL을 열고, `Action`이 있는 버튼은 [interactive action](#writing-actions)을 실행합니다. 녹색 버튼에는 `Style: slack.Primary`를, 빨간색 버튼에는 `slack.Danger`를 설정하고, 액션을 실행하기 전에 확인을 요구하려면 `Confirm: &slack.Confirm{Text: "Refund $1,200?"}`을 설정하세요.

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print the link that `message.BuilderURL()` returns, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> 메시지를 디자인하면서 레이아웃을 확인하려면 `message.BuilderURL()`이 반환하는 링크를 출력하세요. 이 링크를 열면 블록이 미리 로드된 Slack의 Block Kit Builder가 열립니다.

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- Beyond blocks, a message has fields for threading and link previews: set `Thread` to a message's timestamp to reply inside its thread, `ReplyBroadcast` to also show the reply in the channel, and `HideLinkPreviews` or `HideMediaPreviews` to turn off Slack's automatic previews. -->
메시지에는 블록 외에도 스레드와 링크 미리보기를 위한 필드가 있습니다. 메시지의 스레드 안에 답글을 달려면 `Thread`를 해당 메시지의 타임스탬프로 설정하고, 답글을 채널에도 표시하려면 `ReplyBroadcast`를 설정하고, Slack의 자동 미리보기를 끄려면 `HideLinkPreviews` 또는 `HideMediaPreviews`를 설정하세요.

<!-- To post under another name or icon (for example, a "Deploy bot" with a rocket), set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them: -->
다른 이름이나 아이콘으로 게시하려면(예: 로켓 아이콘을 사용하는 "배포 봇") `Username`과 함께 `IconEmoji` 또는 `IconURL`를 설정하세요. 이 필드에는 `chat:write.customize` 범위가 필요하며, 웹훅은 이 필드를 무시합니다:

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

<!-- Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits as the notification builds it, before it sends anything, so a message over a limit fails in your tests rather than only in production. -->
Slack은 메시지당 블록 50개, 섹션 텍스트 3,000자, 버튼 레이블 75자와 같은 Block Kit 제한을 초과하는 메시지를 거부합니다. Laravel은 알림이 메시지를 구성하는 동안, 어떤 것도 전송하기 전에 각 메시지가 이 제한을 준수하는지 검사합니다. 따라서 제한을 초과하는 메시지는 프로덕션에서만 실패하는 것이 아니라 테스트에서 실패합니다.

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel`과 같은 Slack 오류와 함께 전송이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**Refund** 버튼이 있는 결제 알림이나 우선순위 설정 메뉴가 있는 사고 알림처럼 응답을 요청하는 메시지도 있습니다. 누군가 버튼을 누르거나 메뉴를 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack의 서명을 확인한 뒤 버튼의 액션을 실행하며 액션은 메시지를 갱신하거나 누른 사람에게 답할 수 있습니다.

<a name="receiving-interactions"></a>
<!-- ### Receiving interactions -->
### Receiving interactions

<!-- You only need an interaction endpoint if your messages include buttons with an `Action` or menus. If you only send one-way notifications or buttons with a `URL`, you may skip this setup. -->
메시지에 `Action`이 있는 버튼이나 메뉴가 포함된 경우에만 상호작용 엔드포인트가 필요합니다. 단방향 알림이나 `URL`이 있는 버튼만 보내는 경우에는 이 설정을 건너뛰어도 됩니다.

<!--
1. Mount `slack.Interactions` in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, for example `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. 라우트에 CSRF 보호가 적용되지 않는 `routes/api.go`에 `slack.Interactions`을 마운트하세요:

    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켜세요. **Request URL**을 라우트의 URL(예: `https://example.com/api/slack/interactions`)로 설정하세요. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끄세요. `slack.Interactions`은 HTTP로 요청을 수신하기 때문입니다.
3. **Basic Information**의 **Signing Secret**을 `SLACK_SIGNING_SECRET`에 복사하세요.

<!-- Slack expects a response within three seconds, so `slack.Interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to run actions during the request. -->
Slack은 3초 이내에 응답을 기대하므로, `slack.Interactions`은 각 액션을 큐에 넣고 즉시 응답합니다. [Run a queue worker](queues.md#running-the-worker) 또는 개발 환경에서 `QUEUE_CONNECTION=sync`을 설정하여 요청 처리 중에 액션을 실행하세요.

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. You may define an action beside the notification that renders its button, or group your actions in an `actions` package as your application grows. -->
액션은 필드에 데이터를 담는 타입입니다. `Handle` 메서드는 `ctx`와 `*slack.Interaction`을 받습니다. 버튼을 렌더링하는 알림 옆에 액션을 정의하거나, 애플리케이션이 커지면 `actions` 패키지에 액션을 모아 둘 수 있습니다.

<!-- For example, suppose your users table has `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
예를 들어 users 테이블에 `slack_id`와 `is_admin` 컬럼이 있고 invoices 테이블에 null을 허용하는 `refunded_at` 컬럼이 있다고 가정하겠습니다. 다음 액션은 관리자가 버튼을 누르면 청구서를 환불합니다.

```go
// actions/refund.go
package actions

import (
	"context"
	"database/sql"
	"errors"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/slack"

	"app/models"
)

type Refund struct {
	InvoiceID int64 `json:"invoice_id"`
}

func (a Refund) Handle(ctx context.Context, interaction *slack.Interaction) error {
	user, err := model.Query[models.User]().WhereEq("slack_id", interaction.UserID).First(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return interaction.Reply(ctx, slack.Message{
			Text: "Connect your Slack account to refund invoices.",
		})
	}
	if err != nil {
		return err
	}

	if !user.IsAdmin {
		return interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
	}

	_, err = db.Table("invoices").
		WhereEq("id", a.InvoiceID).
		Update(ctx, db.Values{"refunded_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	text := slack.Markdownf("Invoice #%d refunded by %s", a.InvoiceID, slack.Mention(interaction.UserID))

	return interaction.Update(ctx, slack.Message{Text: text})
}
```

<!-- List a value of each action type in your application's options, in `bootstrap/app.go`, so the queue worker can find an action when Slack sends it back. A click on an action type that isn't listed does nothing: -->
Slack이 액션을 돌려보낼 때 큐 워커가 찾을 수 있도록 `bootstrap/app.go`의 애플리케이션 옵션에 각 액션 타입의 값을 나열하세요. 나열하지 않은 액션 타입의 버튼을 눌러도 아무 작업도 하지 않습니다.

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
버튼에 액션을 넣으면 클릭할 때마다 Slack이 이를 돌려보냅니다.

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- `Handle` returns an `error`, which fails the action's job as an error fails any other job. -->
`Handle`은 `error`를 반환하며, 다른 잡과 마찬가지로 오류가 반환되면 액션의 잡이 실패합니다.

<!-- The message stores the action's fields as JSON, so keep them to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지는 액션의 필드를 JSON으로 저장하므로, 필드에는 ID만 넣고 나머지는 `Handle`에서 불러오세요. Slack이 각 요청에 서명하므로 누구도 필드를 변경할 수 없지만, 메시지를 볼 수 있는 사람은 누구나 버튼을 클릭할 수 있습니다. 위의 `Refund`처럼, 클릭한 사람에게 액션이 수행하는 작업을 할 권한이 있는지 `Handle`에서 항상 확인하세요.

<!-- Because actions run as [queued jobs](queues.md), an action may have the same `JobOptions` method as [other jobs](queues.md#job-options), for example to give it its own queue and a few tries: -->
액션은 [queued jobs](queues.md)으로 실행되므로, [other jobs](queues.md#job-options)와 동일한 `JobOptions` 메서드를 가질 수 있습니다. 예를 들어 액션에 전용 큐와 몇 번의 시도 횟수를 지정할 수 있습니다:

```go
func (Refund) JobOptions() queue.Options {
	return queue.Options{Queue: "slack", Tries: 3}
}
```

<!-- Slack also sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`, so moving or renaming the type breaks the buttons in messages you've already sent. Before you rename an action, give it an `ActionName` method that returns its old name. For example, if you rename `Refund` to `IssueRefund`: -->
Slack은 클릭할 때마다 액션 이름도 돌려보냅니다. 기본 이름은 `app/actions.Refund`처럼 타입의 패키지 경로와 이름이므로 타입을 이동하거나 이름을 바꾸면 이미 보낸 메시지의 버튼이 작동하지 않습니다. 액션 이름을 변경하기 전에 이전 이름을 반환하는 `ActionName` 메서드를 추가하세요. 예를 들어 `Refund`를 `IssueRefund`로 바꾼다면 다음과 같이 작성합니다.

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<!--
> [!NOTE]
> To fill in a user's `slack_id`, most applications either look it up by email with Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method, which needs the `users:read.email` bot scope, and store the ID on the user, or store it when the user connects their Slack account through OAuth.
-->
> [!NOTE]
> 사용자의 `slack_id`을 채우기 위해 대부분의 애플리케이션은 `users:read.email` 봇 범위가 필요한 Slack의 [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API 메서드로 이메일을 통해 조회한 뒤 해당 ID를 사용자 정보에 저장하거나, 사용자가 OAuth를 통해 Slack 계정을 연결할 때 저장합니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- You may add menus inside an `Actions` block, or attach one beside a section's text as the section's `Accessory`. -->
`Actions` 블록 안에 메뉴를 추가하거나 섹션의 `Accessory`로 본문 옆에 붙일 수 있습니다.

<!-- A `slack.Select` displays a dropdown of up to 100 options, each with an action of the same type, and picking an option runs its action. For example, suppose your application defines a `SetPriority` action with an `IncidentID` and a `Level`: -->
`slack.Select`는 최대 100개의 옵션을 드롭다운으로 표시합니다. 각 옵션의 액션은 같은 타입이며 옵션을 선택하면 해당 액션을 실행합니다. 예를 들어 애플리케이션에 `IncidentID`와 `Level`을 갖는 `SetPriority` 액션이 정의되어 있다고 가정하겠습니다.

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}

message := slack.Message{
	Text:   "Incident #7 opened",
	Blocks: []slack.Block{slack.Actions{Elements: []slack.Element{priority}}},
}
```

<!-- When you want a compact "⋯" button instead of a full dropdown, use `slack.Overflow` with up to five options. It pairs well with a section's `Accessory` for secondary actions: -->
전체 드롭다운 대신 작은 "⋯" 버튼을 원한다면 최대 5개의 옵션을 가진 `slack.Overflow`를 사용하세요. 보조 액션을 위한 섹션의 `Accessory`와 잘 어울립니다.

```go
menu := slack.Overflow{Options: []slack.Option{
	{Label: "Acknowledge", Action: actions.ManageIncident{IncidentID: 7, Status: "acknowledged"}},
	{Label: "Close", Action: actions.ManageIncident{IncidentID: 7, Status: "closed"}},
}}

section := slack.Section{Text: "Incident *#7*: API latency spike", Accessory: menu}
```

<!-- To let someone pick from the workspace's users, use `slack.UsersSelect` with the action to run: -->
워크스페이스의 사용자 중에서 선택하게 하려면 실행할 액션과 함께 `slack.UsersSelect`를 사용하세요.

```go
assign := slack.UsersSelect{
	Placeholder: "Assign to...",
	Action:      actions.AssignIncident{IncidentID: 7},
}
```

<!-- Inside your action's `Handle` method, read the chosen user's Slack ID from `interaction.SelectedUser`: -->
액션의 `Handle` 메서드 안에서 `interaction.SelectedUser`로 선택한 사용자의 Slack ID를 읽으세요.

```go
if slackUserID := interaction.SelectedUser; slackUserID != "" {
	// Assign the incident...
}
```

<!-- Similarly, `slack.ConversationsSelect` lets someone pick a channel or conversation from the workspace, and `interaction.SelectedConversation` holds the chosen conversation's ID inside `Handle`: -->
마찬가지로 `slack.ConversationsSelect`는 워크스페이스의 채널이나 대화를 선택하게 합니다. `Handle` 안에서 `interaction.SelectedConversation`이 선택한 대화의 ID를 담습니다.

```go
forward := slack.ConversationsSelect{
	Placeholder: "Forward to channel...",
	Action:      actions.ForwardIncident{IncidentID: 7},
}
```

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- A `*slack.Interaction` responds through the response URL that Slack sends with each click, so it doesn't need a bot token. -->
`*slack.Interaction`은 클릭할 때마다 Slack이 보내는 응답 URL로 응답하므로 봇 토큰이 필요하지 않습니다.

<!-- To send a message that only the person who clicked the button or menu can see, call `Reply`: -->
버튼이나 메뉴를 클릭한 사람만 볼 수 있는 메시지를 보내려면 `Reply`를 호출하세요.

```go
err := interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
```

<!-- To replace the message that holds the button or menu, call `Update`. Both `Reply` and `Update` take a `slack.Message`, so the response may have blocks too: -->
버튼이나 메뉴가 있는 메시지를 대체하려면 `Update`를 호출하세요. `Reply`와 `Update` 모두 `slack.Message`를 받으므로 응답에도 블록을 넣을 수 있습니다.

```go
err := interaction.Update(ctx, slack.Message{
	Text:   "Invoice #42 refunded",
	Blocks: []slack.Block{slack.Section{Text: "Invoice *#42* has been refunded."}},
})
```

<!-- To remove the message altogether, call `Delete`: -->
메시지를 완전히 제거하려면 `Delete`를 호출하세요.

```go
err := interaction.Delete(ctx)
```

<!-- Slack permits up to five responses to a click within 30 minutes. After that, send a notification instead. -->
Slack은 클릭 한 번에 대해 30분 안에 최대 5번의 응답을 허용합니다. 그 이후에는 알림을 보내세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, you may check that Slack notifications are sent with the expected content without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages along with the other channels, and `Message[slack.Message]()` returns the message that was built: -->
테스트에서는 실제 워크스페이스에 게시하지 않고도 Slack 알림이 예상한 내용으로 전송되는지 확인할 수 있습니다. [notification fake](notifications.md#testing)는 다른 채널과 함께 Slack 메시지도 기록하며, `Message[slack.Message]()`는 구성된 메시지를 반환합니다.

```go
package feature_test

import (
	"fmt"
	"strings"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/notificationtest"
	"go.laravel.com/slack"

	"app/models"
	"app/notifications"
	"app/tests"
)

func TestDeployingNotifiesTheTeam(t *testing.T) {
	client := tests.New(t)
	sent := notificationtest.New(client)

	team := &models.Team{Name: "Forge", SlackChannelID: "C0123ABCDEF"}
	if err := model.Create(client.Context(), team); err != nil {
		t.Fatal(err)
	}

	client.Post(fmt.Sprintf("/teams/%d/deployments", team.ID), nil).AssertOK()

	sent.AssertSentTo(team, func(deployed notificationtest.Sent[notifications.Deployed]) bool {
		message, ok := deployed.Message[slack.Message]()

		return ok && strings.Contains(string(message.Text), "was deployed")
	})
}
```

<!-- A message over [Slack's limits](#slacks-limits) fails the test, as it would fail a real send. To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead, and read the body of the request to `slack.com/api/chat.postMessage`. -->
[Slack's limits](#slacks-limits)를 넘은 메시지는 실제 전송처럼 테스트도 실패합니다. Slack이 받는 JSON을 확인하려면 [HTTP client](http-client.md#testing)를 페이크하고 `slack.com/api/chat.postMessage`로 보낸 요청 본문을 읽으세요.

<!-- To test an action, you may call its `Handle` method with an `Interaction` of your own. A `slacktest.Fake` records the action's response in place of sending it to Slack, and sets the response's `Response` field to `slack.Replied`, `slack.Updated`, or `slack.Deleted`. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
액션을 테스트하려면 직접 만든 `Interaction`으로 `Handle` 메서드를 호출할 수 있습니다. `slacktest.Fake`는 Slack에 보내는 대신 액션의 응답을 기록하고, 응답의 `Response` 필드를 `slack.Replied`, `slack.Updated`, `slack.Deleted` 중 하나로 설정합니다. 예를 들어 다음 테스트는 [`Refund`](#writing-actions) 액션이 관리자가 아닌 사용자를 거부하는지 확인합니다.

```go
func TestOnlyAdminsCanRefundInvoices(t *testing.T) {
	client := tests.New(t)
	posts := slacktest.New(client)

	// Create a user who isn't an admin, with the Slack ID U0123ABCDEF...

	interaction := &slack.Interaction{UserID: "U0123ABCDEF", ChannelID: "C0123ABCDEF"}

	err := actions.Refund{InvoiceID: 42}.Handle(client.Context(), interaction)
	if err != nil {
		t.Fatal(err)
	}

	posts.AssertSent(func(post slack.Post) bool {
		return post.Response == slack.Replied && post.Message.Text == "Only admins can refund invoices."
	})
}
```
