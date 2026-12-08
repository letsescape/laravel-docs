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

<!-- Many teams already watch Slack for deploys, payments, and operational alerts, which makes it a natural place to deliver notifications. Laravel can send [notifications](notifications.md) to Slack as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that run your application's code when someone clicks them, such as refunding an invoice from a payment alert. -->
多くのチームがすでにSlackでデプロイ、支払い、運用アラートを確認しているため、Slackは通知の配信先として自然な場所です。Laravelはセクション、フィールド、画像、対話型ボタンを持つ [Block Kit](https://docs.slack.dev/block-kit) メッセージとして、Slackへ [notifications](notifications.md) を送れます。ボタンをクリックすると、支払い通知から請求書を返金するなど、アプリケーションのコードを実行できます。

<!-- For example, suppose your application has a `Team` model. This notification alerts a team when their site is deployed: -->
たとえば、アプリケーションに `Team` モデルがあるとします。この通知は、サイトのデプロイ時にチームへ知らせます。

```go
// notifications/deployed.go
package notifications

import (
	"go.laravel.com/notification"
	"go.laravel.com/slack"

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

<!-- Send it with `notification.Send(r, deployed, team)` once you've [set up a Slack app](#setting-up-a-slack-app) and given the team a [Slack route](#routing-notifications). -->
[set up a Slack app](#setting-up-a-slack-app) に従ってSlackアプリを設定し、チームに [Slack route](#routing-notifications) を指定したら、`notification.Send(r, deployed, team)` で送信してください。

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team: -->
Slackメッセージを送信する前に、Slackアプリを作成します。このアプリはメッセージを投稿するBotで、そのトークンを `SLACK_BOT_TOKEN` に設定します。チームへのアラートなど、自分のワークスペースへ投稿するには次のように設定します。

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps) を開き、**Create New App**、**From scratch** の順に選択します。アプリに名前を付け、ワークスペースを選びます。
2. **OAuth & Permissions** を開き、**Bot Token Scopes** に `chat:write` を追加します。
3. **Install to Workspace**、**Allow** の順に選択します。
4. `xoxb-` で始まる **Bot User OAuth Token** をコピーして `SLACK_BOT_TOKEN` に設定します。
5. 投稿先の各チャネルで `/invite @YourApp` と入力し、アプリを招待します。

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
招待なしで任意の公開チャネルへ投稿するには、`chat:write.public` スコープも追加してください。非公開チャネルでは常に招待が必要です。

<!-- When your messages include buttons or menus, also set `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). Applications that post only to their customers' workspaces store a token for each workspace and leave `SLACK_BOT_TOKEN` unset, as [posting to your users' workspaces](#posting-to-your-users-workspaces) describes. -->
メッセージにボタンやメニューを含める場合は、[receiving interactions](#receiving-interactions) のために `SLACK_SIGNING_SECRET` も設定してください。顧客のワークスペースにのみ投稿するアプリケーションは、[posting to your users' workspaces](#posting-to-your-users-workspaces) の説明に従い、ワークスペースごとにトークンを保存し、`SLACK_BOT_TOKEN` は設定しません。

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable has a `SlackRoute` method that returns a `slack.Route`, which says where its Slack messages are delivered. -->
通知対象は、Slackメッセージの送信先を示す `slack.Route` を返す `SlackRoute` メソッドを持ちます。

<a name="posting-to-your-own-workspace"></a>
<!-- ### Posting to your own workspace -->
### Posting to your own workspace

<!-- Suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
teamsテーブルに `slack_channel_id` カラムがあり、チャネルを選択していないチームでは空になるとします。

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- When `SlackRoute` returns a route without a channel or a webhook, as it does here for a team that hasn't picked a channel, the notifiable doesn't receive Slack messages. -->
この例でチャネルを選んでいないチームのように、`SlackRoute` がチャネルもWebhookもないルートを返すと、その通知対象はSlackメッセージを受け取りません。

<!-- A route's `Channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to that user's direct messages with your app once you turn on the **Messages Tab** under **App Home** in your Slack app's settings. -->
ルートの `Channel` は、`C0123ABCDEF` などのチャネルID、または `#ops` などの名前を受け取ります。チャネル名が変更されても使えるIDを優先してください。IDはSlackのチャネル詳細の下部にあります。Slackアプリ設定の **App Home** で **Messages Tab** を有効にすると、`U0123ABCDEF` などのユーザーIDで、そのユーザーとアプリのダイレクトメッセージへ投稿できます。

<!-- If you don't need to pick channels as your application runs or manage a bot token, you may route notifications to a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead by setting the route's `Webhook`. This is useful for letting customers paste a webhook URL into their notification settings, or for posting internal alerts without setting `SLACK_BOT_TOKEN`: -->
実行時にチャネルを選択したりBotトークンを管理したりする必要がなければ、ルートの `Webhook` を設定してSlackの [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) に通知を送れます。顧客が通知設定にWebhook URLを貼り付ける場合や、`SLACK_BOT_TOKEN` を設定せず内部アラートを投稿する場合に便利です。

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Webhook: t.SlackWebhookURL}
}
```

<!-- Each incoming webhook is tied to the channel chosen when it was created in Slack, so Laravel posts every message to that channel. Unlike a bot token, an incoming webhook can't post to other channels or change the sender's name and icon. -->
各Incoming WebhookはSlackで作成時に選んだチャネルに結び付いているため、Laravelはすべてのメッセージをそのチャネルへ投稿します。Botトークンと異なり、Incoming Webhookは別のチャネルに投稿したり、送信者の名前やアイコンを変えたりできません。

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
各チームのチャネルにデプロイ通知を送るなど、顧客へ通知するプラットフォームでは、各顧客のワークスペースにアプリを追加する必要があります。顧客がSlackのOAuthフローでアプリを追加すると、そのワークスペースのBotトークンがアプリケーションに発行されます。

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. アプリ設定で **OAuth & Permissions** を開きます。**Redirect URLs** に `https://example.com/slack/callback` などのコールバックURLを追加します。HTTPSが必須です。
2. `chat:write` や `incoming-webhook` など、アプリに必要なBotトークンスコープを追加します。`incoming-webhook` がある場合、アプリを追加する人がSlackの同意画面でチャネルを選びます。
3. **Manage Distribution** を開き、公開配布を有効にします。これにより、Slack Marketplaceへ掲載しなくても、ほかのワークスペースにアプリを追加できます。
4. **Basic Information** から **Client ID** と **Client Secret** をコピーし、`.env` ファイルに追加します。

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values for you, and the `slack` functions in the next section use them, so your application doesn't pass them around itself. -->
Laravelが両方の値を読み取り、次の節の `slack` 関数が使用するため、アプリケーションで値を受け渡す必要はありません。

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には、顧客をSlackへ送るハンドラと、Slackが顧客を戻す先のハンドラの2つを使います。最初のハンドラはランダムな `state` を [session](session.md) に保存し、2つ目が検査します。これにより、別のサイトが自分のワークスペースを顧客のチームに接続することを防ぎます。

<!-- Suppose each user has a `team_id` column, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
各ユーザーに `team_id` カラムがあり、teamsテーブルに `slack_channel_id` カラムと、null許容の `text` カラム `slack_bot_token` があるとします。Botトークンを持つ人は誰でも顧客のワークスペースでアプリとして投稿できるため、[encrypt the column](encryption.md#encrypting-model-columns) に従ってカラムを暗号化してください。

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
`slack.AuthorizeURL` は、クライアントID、スコープ、stateを含むSlack同意画面のアドレスを返します。顧客がアプリを許可すると、`slack.Install` がSlackから返されたコードを、ワークスペースのBotトークンと顧客が選んだチャネルに交換します。コールバックは両方をチームに保存します。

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
顧客がキャンセルすると、Slackは `code` の代わりに `error` クエリパラメータを付けて戻すため、コールバックは `400` を返します。

<!-- Register both handlers in `routes/web.go` for authenticated users, so the session middleware is active: -->
セッションミドルウェアが有効になるよう、`routes/web.go` で認証済みユーザー向けに両ハンドラを登録してください。

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
続いて、チーム設定ページの **Add to Slack** ボタンを最初のルートにリンクします。

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update the team's `SlackRoute` method to post each notification with that team's own bot token rather than `SLACK_BOT_TOKEN`. Because `SlackBotToken` is a `crypt.Encrypted[string]`, Laravel decrypts it when the model loads, so you may pass its `Value` as the route's `Token`: -->
チームがワークスペースを接続したら、`SLACK_BOT_TOKEN` ではなくそのチーム専用のBotトークンで各通知を投稿するように、`SlackRoute` メソッドを変更してください。`SlackBotToken` は `crypt.Encrypted[string]` のため、モデルの読み込み時にLaravelが復号します。その `Value` をルートの `Token` として渡せます。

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
アプリを追加していないチームには空のルートが返るため、Slackメッセージは届きません。

<!-- Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
後からチームが、設定ページで選んだ別のチャネルなどへメッセージを送信したい場合があります。そのチャネルIDを `slack_channel_id` に保存し、`/invite @YourApp` でアプリを招待してもらってください。アプリに `chat:write.public` スコープがあれば、公開チャネルへの招待は不要です。

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification posts to Slack by adding a `slack.Message` to its `Channels`. A message starts with its fallback text. Slack displays this text in desktop and mobile notifications and gives it to screen readers in place of the blocks, so keep it in step with your blocks: -->
通知は `Channels` に `slack.Message` を追加してSlackへ投稿します。メッセージは代替テキストから作成します。Slackはデスクトップやモバイルの通知にこのテキストを表示し、スクリーンリーダーにはブロックの代わりに提供するため、ブロックと内容を一致させてください。

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write in your code may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slackは `&`、`<`、`>` をマークアップとして解釈します。たとえば `<!channel>` はチャネル全体に通知し、`<https://example.com|click>` はリンクです。メッセージのテキスト、セクションのテキストとフィールドは `slack.Markdown` で、Laravelはそのまま送信します。そのためコード内のテキストでは、`*bold*`、`_italic_`、`` `code` `` などのSlack書式を使えます。

<!-- Text from anywhere else, such as a customer's name, must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `slack.Markdown` field, so build the markdown with these functions: -->
顧客名など外部からのテキストは必ずエスケープしてください。名前を `<!channel>` にした顧客がチャネル全体へ通知できないようにするためです。Goは `string` 変数を `slack.Markdown` フィールドへ代入できないため、次の関数でマークダウンを作成してください。

| 関数 | 戻り値 |
| --- | --- |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf` と同様に整形したマークダウン。`slack.Markdown` 以外の各引数をエスケープします |
| `slack.Escape(text)` | `&`、`<`、`>` をエスケープしたテキスト |
| `slack.Mention(userID)` | `<@U0123ABCDEF>` のようにユーザーへ通知するメンション |
| `slack.Link(url, label)` | ラベルをエスケープしたリンク |
| `slack.Date(t)` | 各閲覧者のタイムゾーンで表示される日時 |

<!-- Combine them with `Markdownf`, which leaves each one as it is because it's already `slack.Markdown`: -->
`Markdownf` で組み合わせてください。各値はすでに `slack.Markdown` のため、そのまま保持されます。

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own, such as `<!here>`, convert a constant, as in `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>` など独自のマークアップを送るには、`slack.Markdown("<!here> The deploy failed.")` のように定数を変換してください。ユーザーが書いたテキストは絶対に変換しないでください。

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- ![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp) -->
![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- List [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) in the message's `Blocks`, in order from top to bottom: -->
メッセージの `Blocks` に、[Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) を上から下の順に並べてください。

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

| ブロック | 追加する内容 |
| --- | --- |
| `slack.Header` | 大きな太字のプレーンテキスト |
| `slack.Section` | マークダウンテキスト、2列で配置する最大10個のフィールド、1つのアクセサリ（ボタン、メニュー、画像） |
| `slack.Divider` | ブロック間の区切り線 |
| `slack.Image` | 画像 |
| `slack.Actions` | 横に並べたボタンとメニュー |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")` の隣にある `slack.Image` など、小さなテキストや画像 |
| `slack.JSONBlock` | `rich_text` など、ここに型がないブロックをSlackのJSONで記述した任意のブロック |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs an [interactive action](#writing-actions). Set `Style: slack.Primary` for a green button or `slack.Danger` for a red button, and `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` to require confirmation before the action runs. -->
`URL` を持つ `slack.Button` はURLを開き、`Action` を持つ場合は [interactive action](#writing-actions) を実行します。緑のボタンには `Style: slack.Primary`、赤のボタンには `slack.Danger` を設定してください。実行前の確認を求めるには、`Confirm: &slack.Confirm{Text: "Refund $1,200?"}` を設定します。

> [!NOTE]
> メッセージのデザイン中にレイアウトを確認するには、`message.BuilderURL()` が返すリンクを出力してください。ブロックが読み込まれた状態のSlack Block Kit Builderが開きます。

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- Beyond blocks, a message has fields for threading and link previews: set `Thread` to a message's timestamp to reply inside its thread, `ReplyBroadcast` to also show the reply in the channel, and `HideLinkPreviews` or `HideMediaPreviews` to turn off Slack's automatic previews. -->
メッセージにはブロック以外に、スレッドやリンクプレビューのフィールドがあります。スレッド内で返信するには `Thread` にメッセージのタイムスタンプを設定し、チャネルにも返信を表示するには `ReplyBroadcast` を設定します。Slackの自動プレビューを無効にするには、`HideLinkPreviews` または `HideMediaPreviews` を設定してください。

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them: -->
ロケットのアイコンを持つ "Deploy bot" など、別の名前やアイコンで投稿するには、`Username` と、`IconEmoji` または `IconURL` を設定してください。これらのフィールドには `chat:write.customize` スコープが必要で、Webhookでは無視されます。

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
Slackは、1メッセージ50ブロック、セクションテキスト3,000文字、ボタンのラベル75文字など、Block Kitの上限を超えるメッセージを拒否します。Laravelは送信前の通知作成時に各メッセージを検査するため、上限を超えるメッセージは本番だけでなくテストでも失敗します。

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. -->
別の理由でSlackがメッセージを拒否した場合、`channel_not_found` や `not_in_channel` などSlackのエラーで送信が失敗します。

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**Refund** ボタン付きの決済アラートや、優先度を設定するメニュー付きのインシデント通知など、応答を求めるメッセージもあります。ボタンやメニューが操作されると、Slackがアプリケーションへリクエストを送ります。LaravelはSlackの署名を確認してからボタンのアクションを実行し、メッセージの更新や操作した人への返信を行えます。

<a name="receiving-interactions"></a>
<!-- ### Receiving interactions -->
### Receiving interactions

<!-- You only need an interaction endpoint if your messages include buttons with an `Action` or menus. If you only send one-way notifications or buttons with a `URL`, you may skip this setup. -->
インタラクション用エンドポイントが必要なのは、メッセージに `Action` を持つボタンやメニューがある場合だけです。一方向の通知や `URL` 付きボタンのみを送る場合は、この設定を省略できます。

<!-- 1. Mount `slack.Interactions` in `routes/api.go`, whose routes skip CSRF protection: -->
1. CSRF保護をスキップするルートを持つ `routes/api.go` に、`slack.Interactions` を登録します。

<!--
    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```
-->
    ```go
    // routes/api.go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

<!--
2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
2. アプリ設定で **Interactivity & Shortcuts** を開き、**Interactivity** を有効にします。**Request URL** に `https://example.com/api/slack/interactions` などのルートURLを設定します。`slack.Interactions` はHTTPで受信するため、**Socket Mode** が有効な場合は、先に **Settings** で無効にします。
3. **Basic Information** の **Signing Secret** を `SLACK_SIGNING_SECRET` にコピーします。

<!-- Slack expects a response within three seconds, so `slack.Interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to run actions during the request. -->
Slackは3秒以内の応答を要求するため、`slack.Interactions` は各アクションをキューに入れ、すぐに応答します。[Run a queue worker](queues.md#running-the-worker) に従ってキューワーカーを起動するか、開発環境では `QUEUE_CONNECTION=sync` を設定し、リクエスト中にアクションを実行してください。

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. You may define an action beside the notification that renders its button, or group your actions in an `actions` package as your application grows. -->
アクションは、フィールドにデータを保持する型です。`Handle` メソッドは `ctx` と `*slack.Interaction` を受け取ります。ボタンをレンダリングする通知の隣にアクションを定義することも、アプリケーションの成長に合わせて `actions` パッケージへまとめることもできます。

<!-- For example, suppose your users table has `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
たとえばusersテーブルに `slack_id` と `is_admin` カラムがあり、invoicesテーブルにnull許容の `refunded_at` カラムがあるとします。このアクションは管理者がボタンをクリックすると請求書を返金します。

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
	user, err := model.Query[models.User]().Where("slack_id", "=", interaction.UserID).First(ctx)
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
		Where("id", "=", a.InvoiceID).
		Update(ctx, db.Values{"refunded_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	text := slack.Markdownf("Invoice #%d refunded by %s", a.InvoiceID, slack.Mention(interaction.UserID))

	return interaction.Update(ctx, slack.Message{Text: text})
}
```

<!-- List a value of each action type in your application's options, in `bootstrap/app.go`, so the queue worker can find an action when Slack sends it back. A click on an action type that isn't listed does nothing: -->
Slackから返されたアクションをキューワーカーが見つけられるように、`bootstrap/app.go` のアプリケーションオプションに各アクション型の値を列挙してください。登録されていない型のアクションをクリックしても何も起こりません。

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
ボタンにアクションを設定すると、クリックのたびにSlackがそれを送り返します。

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- `Handle` returns an `error`, which fails the action's job as an error fails any other job. -->
`Handle` は `error` を返し、ほかのジョブと同様に、エラーがあるとアクションのジョブが失敗します。

<!-- The message stores the action's fields as JSON, so keep them to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージはアクションのフィールドをJSONで保持するため、フィールドはIDだけにし、残りは `Handle` で取得してください。Slackが各リクエストに署名するためフィールドは変更できませんが、メッセージを見られる人は誰でもボタンを押せます。上記の `Refund` のように、クリックした人に操作の権限があるかを `Handle` で必ず確認してください。

<!-- Because actions run as [queued jobs](queues.md), an action may have the same `JobOptions` method as [other jobs](queues.md#job-options), such as to give it its own queue and a few tries: -->
アクションは [queued jobs](queues.md) として実行されるため、[other jobs](queues.md#job-options) と同じ `JobOptions` メソッドを持てます。たとえば専用のキューと数回の試行を指定できます。

```go
func (Refund) JobOptions() queue.Options {
	return queue.Options{Queue: "slack", Tries: 3}
}
```

<!-- Slack also sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`, so moving or renaming the type breaks the buttons in messages you've already sent. Before you rename an action, give it an `ActionName` method that returns its old name. For example, if you rename `Refund` to `IssueRefund`: -->
Slackはクリックのたびにアクション名も返します。デフォルトでは `app/actions.Refund` のように型のパッケージパスと名前を使うため、型を移動または改名すると、送信済みメッセージのボタンが動かなくなります。改名する前に、以前の名前を返す `ActionName` メソッドを追加してください。たとえば `Refund` を `IssueRefund` に改名する場合は次のようにします。

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

> [!NOTE]
> ユーザーの `slack_id` を設定するには、多くのアプリケーションが、`users:read.email` Botスコープを必要とするSlackの [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web APIメソッドでメールアドレスから検索してIDを保存するか、ユーザーがOAuthでSlackアカウントを接続した際に保存します。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- You may add menus inside an `Actions` block, or attach one beside a section's text as the section's `Accessory`. -->
`Actions` ブロック内にメニューを追加したり、セクションの `Accessory` としてテキストの隣に配置したりできます。

<!-- A `slack.Select` displays a dropdown of up to 100 options, each with an action of the same type, and picking an option runs its action. For example, suppose your application defines a `SetPriority` action with an `IncidentID` and a `Level`: -->
`slack.Select` は最大100個の選択肢をドロップダウンで表示します。各選択肢は同じ型のアクションを持ち、選択するとそのアクションを実行します。たとえばアプリケーションに `IncidentID` と `Level` を持つ `SetPriority` アクションがあるとします。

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
通常のドロップダウンではなく小さな "⋯" ボタンを使いたい場合は、最大5個の選択肢を持つ `slack.Overflow` を使用してください。補助的なアクションとして、セクションの `Accessory` に適しています。

```go
menu := slack.Overflow{Options: []slack.Option{
	{Label: "Acknowledge", Action: actions.ManageIncident{IncidentID: 7, Status: "acknowledged"}},
	{Label: "Close", Action: actions.ManageIncident{IncidentID: 7, Status: "closed"}},
}}

section := slack.Section{Text: "Incident *#7*: API latency spike", Accessory: menu}
```

<!-- To let someone pick from the workspace's users, use `slack.UsersSelect` with the action to run: -->
ワークスペースのユーザーから選べるようにするには、実行するアクションを指定して `slack.UsersSelect` を使ってください。

```go
assign := slack.UsersSelect{
	Placeholder: "Assign to...",
	Action:      actions.AssignIncident{IncidentID: 7},
}
```

<!-- Inside your action's `Handle` method, read the chosen user's Slack ID from `interaction.SelectedUser`: -->
アクションの `Handle` メソッド内で、`interaction.SelectedUser` から選択されたユーザーのSlack IDを読み取ってください。

```go
if slackUserID := interaction.SelectedUser; slackUserID != "" {
	// Assign the incident...
}
```

<!-- Similarly, `slack.ConversationsSelect` lets someone pick a channel or conversation from the workspace, and `interaction.SelectedConversation` holds the chosen conversation's ID inside `Handle`: -->
同様に、`slack.ConversationsSelect` はワークスペースのチャネルや会話を選択できます。`Handle` 内では `interaction.SelectedConversation` に選択された会話のIDが入ります。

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
`*slack.Interaction` は、クリックごとにSlackから渡されるレスポンスURLを使って応答するため、Botトークンは不要です。

<!-- To send a message that only the person who clicked the button or menu can see, call `Reply`: -->
ボタンやメニューをクリックした人だけが見られるメッセージを送るには、`Reply` を呼び出してください。

```go
err := interaction.Reply(ctx, slack.Message{Text: "Only admins can refund invoices."})
```

<!-- To replace the message that holds the button or menu, call `Update`. Both `Reply` and `Update` take a `slack.Message`, so the response may have blocks too: -->
ボタンやメニューを含むメッセージを置き換えるには、`Update` を呼び出してください。`Reply` と `Update` はどちらも `slack.Message` を受け取るため、応答にもブロックを含められます。

```go
err := interaction.Update(ctx, slack.Message{
	Text:   "Invoice #42 refunded",
	Blocks: []slack.Block{slack.Section{Text: "Invoice *#42* has been refunded."}},
})
```

<!-- To remove the message altogether, call `Delete`: -->
メッセージを完全に削除するには、`Delete` を呼び出してください。

```go
err := interaction.Delete(ctx)
```

<!-- Slack permits up to five responses to a click within 30 minutes. After that, send a notification instead. -->
Slackは1回のクリックに対し、30分以内に最大5回の応答を許可します。それ以降は通知を送ってください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, you may check that Slack notifications are sent with the expected content without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages along with the other channels, and `Message[slack.Message]()` returns the message that was built: -->
テストでは実際のワークスペースに投稿せず、Slack通知が期待した内容で送信されることを確認できます。[notification fake](notifications.md#testing) はほかのチャネルとともにSlackメッセージも記録し、`Message[slack.Message]()` が作成されたメッセージを返します。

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
[Slack's limits](#slacks-limits) を超えるメッセージは、実際の送信と同様にテストでも失敗します。Slackが受け取るJSONを調べるには、[HTTP client](http-client.md#testing) をフェイクして `slack.com/api/chat.postMessage` へのリクエストボディを確認してください。

<!-- To test an action, you may call its `Handle` method with an `Interaction` of your own. A `slacktest.Fake` records the action's response in place of sending it to Slack, and sets the response's `Response` field to `slack.Replied`, `slack.Updated`, or `slack.Deleted`. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
アクションをテストするには、自分で作成した `Interaction` を渡して `Handle` メソッドを呼び出せます。`slacktest.Fake` はSlackへの送信の代わりにアクションの応答を記録し、応答の `Response` フィールドを `slack.Replied`、`slack.Updated`、`slack.Deleted` のいずれかに設定します。たとえば、このテストは [`Refund`](#writing-actions) アクションが管理者以外のユーザーを拒否することを確認します。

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
