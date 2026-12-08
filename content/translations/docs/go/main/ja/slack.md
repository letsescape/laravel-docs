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
多くのチームはすでにデプロイ、支払い、アラートを Slack で確認しているため、何かが起きたことを伝えるには Slack が最適な場所であることがよくあります。Laravel は、セクション、フィールド、画像、ボタンを含む [Block Kit](https://docs.slack.dev/block-kit) メッセージとして、[notifications](notifications.md)を Slack に送信します。ボタンをクリックしたときにコードを実行することもできます。たとえば、支払いを報告するメッセージから請求書の返金処理を行えます。

<!-- For example, suppose your application has a `Team` model. This notification tells a team that their site was deployed: -->
たとえば、アプリケーションに `Team` モデルがあるとします。この通知は、チームのサイトがデプロイされたことをチームに伝えます。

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
`notification.Send(r, deployed, &team)`のように、ほかの通知と同じ方法で通知を送信します。まず、[set up a Slack app](#setting-up-a-slack-app)、チームに [Slack route](#routing-notifications) を指定します。

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team: -->
Slack メッセージを送信する前に、Slack アプリを作成します。このアプリはメッセージを投稿するボットで、そのトークンを `SLACK_BOT_TOKEN` に設定します。チーム向けのアラートなどを自分のワークスペースに投稿するには、次の手順を実行します。

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)を開き、**Create New App**、次に **From scratch** を選択します。アプリに名前を付け、ワークスペースを選択します。
2. **OAuth & Permissions** を開きます。**Bot Token Scopes** に `chat:write` を追加します。
3. **Install to Workspace**、次に **Allow** を選択します。
4. `xoxb-` で始まる **Bot User OAuth Token** を `SLACK_BOT_TOKEN` にコピーします。
5. アプリが投稿する各チャンネルで `/invite @YourApp` と入力して、そのチャンネルにアプリを招待します。

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
招待なしで任意のパブリックチャンネルに投稿するには、`chat:write.public` スコープも追加します。プライベートチャンネルでは、常に招待が必要です。

<!-- Laravel reads the token into `cfg.Slack.BotToken`. When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. To let other workspaces add your app, you'll set `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET` as well, as [Distributing your app](#distributing-your-app) describes. -->
Laravel はトークンを `cfg.Slack.BotToken` に読み込みます。メッセージにボタンやメニューが含まれる場合は、[Receiving interactions](#receiving-interactions)で説明されているように、`SLACK_SIGNING_SECRET` も設定します。ほかのワークスペースでアプリを追加できるようにするには、[Distributing your app](#distributing-your-app)で説明されているように、`SLACK_CLIENT_ID` と `SLACK_CLIENT_SECRET` も設定します。

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable has a `SlackRoute` method that says where its Slack messages go. For example, suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel: -->
通知対象には、Slack メッセージの送信先を指定する `SlackRoute` メソッドがあります。たとえば、teams テーブルに `slack_channel_id` カラムがあり、チャンネルを選択していないチームではその値が空になっているとします。

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

<!-- When `SlackRoute` returns a route without a channel or a webhook, as it does here for a team without a channel, the notifiable doesn't receive Slack messages. -->
ここでチャンネルのないチームに対してそうなるように、`SlackRoute` がチャンネルも Webhook もないルートを返す場合、通知対象は Slack メッセージを受信しません。

<!-- `Channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**. -->
`Channel` には、`C0123ABCDEF` などのチャンネル ID、または `#ops` などの名前を指定します。チャンネル名が変更されても引き続き使えるため、ID を推奨します。チャンネル ID は、Slack のチャンネル詳細の一番下にあります。**App Home** の **Messages Tab** を有効にすると、`U0123ABCDEF` などのユーザー ID を指定して、そのユーザーとアプリのダイレクトメッセージに投稿できます。

<!-- A route with a `Webhook` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token, as in `slack.Route{Webhook: t.SlackWebhookURL}`. Each webhook posts to the one channel you chose when you created the webhook. -->
`Webhook` を持つルートは、`slack.Route{Webhook: t.SlackWebhookURL}` のように、代わりにトークンを必要としない [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) に投稿します。各 Webhook は、その Webhook の作成時に選択した 1 つのチャンネルに投稿します。

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification posts to Slack by adding a `slack.Message` to its `Channels`. A message starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it in place of the blocks, so make the text say what the blocks say: -->
通知は、その `Channels` に `slack.Message` を追加することで Slack に投稿します。メッセージはテキストから始まります。Slack はこのテキストをデスクトップ通知とモバイル通知に表示し、スクリーンリーダーはブロックの代わりにこのテキストを読み上げるため、ブロックと同じ内容をテキストで伝えるようにしてください。

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slack は `&`、`<`、`>` をマークアップとして解釈します。たとえば、`<!channel>` はチャンネル全体に通知し、`<https://example.com|click>` はリンクになります。メッセージのテキスト、セクションのテキスト、セクションのフィールドは `slack.Markdown` で、Laravel はこれをそのまま送信するため、自分で書くテキストには `*bold*`、`_italic_`、`` `code` `` などの Slack の書式を使えます。

<!-- Text from anywhere else, such as a customer's name, must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `Markdown` field, so build markdown with these functions: -->
顧客の名前など、ほかの場所から取得したテキストはエスケープする必要があります。これにより、`<!channel>` という名前を付けた顧客がチャンネル全体に通知するのを防げます。Go では `string` 変数を `Markdown` フィールドに入れられないため、次の関数を使って Markdown を組み立ててください。

<!--
| Function | Returns |
| --- | --- |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Mention(userID)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |
-->
| 関数 | 戻り値 |
| --- | --- |
| `slack.Escape(text)` | `&`、`<`、`>`をエスケープしたテキスト |
| `slack.Markdownf("*%s* paid", name)` | `fmt.Sprintf` のように書式設定された Markdown。各引数が `slack.Markdown` でない限り、その引数をエスケープします |
| `slack.Mention(userID)` | `<@U0123ABCDEF>` のように、ユーザーに通知するメンション |
| `slack.Link(url, label)` | ラベルがエスケープされたリンク |
| `slack.Date(t)` | 各閲覧者のタイムゾーンで表示される日時 |

<!-- For example, this text mentions a user, links to a site, and shows when the deploy happened. `Markdownf` combines the three without escaping them, because each one is already `slack.Markdown`: -->
たとえば、このテキストはユーザーにメンションし、サイトへのリンクを示し、デプロイが行われた日時を表示します。`Markdownf` は、3 つの要素がそれぞれすでに `slack.Markdown` であるため、エスケープせずに組み合わせます:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

<!-- To send markup of your own, such as `<!here>`, convert a constant, as in `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote. -->
`<!here>` などの独自のマークアップを送信するには、`slack.Markdown("<!here> The deploy failed.")` のように定数を変換します。ユーザーが書いたテキストは絶対に変換しないでください。

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- Blocks lay out a message's content, such as a header, a section with fields, and a row of buttons. List them in the message's `Blocks`, from top to bottom. For example, this message reports a paid invoice with the amount, a chart, and links to the invoice and to billing: -->
ブロックは、ヘッダー、フィールドを含むセクション、ボタンの行など、メッセージの内容を配置します。メッセージの `Blocks` に、上から下の順で列挙します。たとえば、このメッセージは、金額、グラフ、請求書と請求管理へのリンクを添えて、請求書の支払いが完了したことを報告します:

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
`slack` パッケージには、各ブロックに対応する型があります:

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
| ブロック | 表示内容 |
| --- | --- |
| `slack.Header` | 大きな太字のプレーンテキスト |
| `slack.Section` | Markdown テキスト、2 列で最大 10 個のフィールド、およびその横に配置されるボタン、メニュー、または画像のアクセサリ |
| `slack.Divider` | ブロック間の区切り線 |
| `slack.Image` | 画像。`Title` を設定すると、画像の上に表示されます |
| `slack.Actions` | ボタンとメニューを横並びで表示 |
| `slack.Context` | `slack.Markdown("Deployed by Taylor")` の横にある `slack.Image{...}` などの小さなテキストや画像 |
| `slack.JSONBlock` | `rich_text` など、ここに型がないブロック用に、Slack の JSON で記述された任意のブロック |

<!-- A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs [your code](#writing-actions). `Style: slack.Primary` shows a button in green, and `slack.Danger` shows one in red. `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` asks the user to confirm before the click counts. -->
`URL` を持つ `slack.Button` は URL を開き、`Action` を持つものは [your code](#writing-actions) を実行します。`Style: slack.Primary` はボタンを緑色で表示し、`slack.Danger` は赤色で表示します。`Confirm: &slack.Confirm{Text: "Refund $1,200?"}` は、クリックが有効になる前にユーザーに確認を求めます。

<!-- To preview a message while you design it, print the link that `message.BuilderURL()` returns. The link opens Slack's Block Kit Builder with the message's blocks. -->
メッセージの作成中にプレビューするには、`message.BuilderURL()` が返すリンクを出力します。このリンクを開くと、メッセージのブロックが Slack の Block Kit Builder に表示されます。

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- A message has a few fields besides its blocks. `Thread` replies in the thread of the message with that timestamp, and `ReplyBroadcast` shows the reply in the channel too. `HideLinkPreviews` and `HideMediaPreviews` turn off Slack's previews of links and media. -->
メッセージには、ブロック以外にもいくつかのフィールドがあります。`Thread` はそのタイムスタンプを持つメッセージのスレッドに返信し、`ReplyBroadcast` はその返信をチャンネルにも表示します。`HideLinkPreviews` と `HideMediaPreviews` は、Slack によるリンクとメディアのプレビューを無効にします。

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them. For example, this message replies in a deploy's thread as the deploy bot, without a link preview: -->
ロケットのアイコンを持つ「Deploy bot」など、別の名前やアイコンで投稿するには、`Username` と、`IconEmoji` または `IconURL` を設定します。これらのフィールドには `chat:write.customize` スコープが必要で、Webhook では無視されます。たとえば、次のメッセージはデプロイ用ボットとしてデプロイのスレッドに返信し、リンクのプレビューを表示しません。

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
Slack は、メッセージあたり 50 ブロック、セクションのテキストは 3,000 文字、ボタンのラベルは 75 文字といった Block Kit の制限を超えるメッセージを拒否します。Laravel は、通知が各メッセージを構築する際に、何かを送信する前にこれらの制限に照らしてチェックするため、制限を超えるメッセージは本番環境で初めて失敗するのではなく、テストで失敗します。エラーには該当するブロックが示されます。

```text
slack: the message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. A [queued notification](notifications.md#queueing-notifications) retries a rate limit or an outage at Slack, and fails without another try for an error that won't go away. -->
Slack が別の理由でメッセージを拒否した場合、送信は `channel_not_found` や `not_in_channel` などの Slack のエラーで失敗します。[queued notification](notifications.md#queueing-notifications) は、レート制限や Slack の障害が発生した場合は再試行し、解消されないエラーの場合は再試行せずに失敗します。

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
メッセージによっては、**返金**ボタン付きの支払いアラートや、優先度を設定するメニュー付きのインシデントなど、応答を求めるものがあります。誰かがボタンをクリックしたりメニューから項目を選択したりすると、Slack はアプリケーションにリクエストを送信します。Laravel は、Slack がリクエストに署名したことを確認してから、ボタンのアクションを実行します。このアクションでは、メッセージを更新したり、クリックした人に返信したりできます。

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
1. CSRF 保護をスキップする `routes/api.go` 内の API ルートに、`slack.Interactions` をマウントします。

    ```go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. アプリの設定で **Interactivity & Shortcuts** を開き、**Interactivity** を有効にします。**Request URL** を、`https://example.com/api/slack/interactions` などのルートの URL に設定します。`slack.Interactions` は HTTP 経由でリクエストを受信するため、**Socket Mode** が有効な場合は、まず **Settings** で無効にします。
3. **Basic Information** から **Signing Secret** をコピーして `SLACK_SIGNING_SECRET` に貼り付けます。

<!-- `slack.Interactions` answers a request that Slack didn't sign with a `401`, so nobody else can run your actions. -->
`slack.Interactions` は、Slack が署名していないリクエストに `401` を返すため、ほかの誰もアクションを実行できません。

<!-- Slack waits only three seconds for an answer, so `slack.Interactions` queues each action and answers right away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request. -->
Slack は応答を3秒しか待たないため、`slack.Interactions` は各アクションをキューに入れてすぐに応答します。[Run a queue worker](queues.md#running-the-worker)か、開発時には `QUEUE_CONNECTION=sync` を設定してください。この設定では、リクエスト中に各アクションが実行されます。

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. For example, suppose your users table has a `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
アクションは、そのフィールドをデータとして持つ型です。その `Handle` メソッドは、`ctx` と `*slack.Interaction` を受け取ります。たとえば、users テーブルに `slack_id` カラムと `is_admin` カラムがあり、invoices テーブルに NULL を許容する `refunded_at` カラムがあるとします。このアクションは、管理者がボタンをクリックすると請求書の返金を行います。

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
ワーカーが名前でアクションを見つけられるように、アプリケーションのオプションの `bootstrap/app.go` に、各アクション型の値を列挙します。

```go
SlackActions: []slack.Action{actions.Refund{}},
```

<!-- A [package](packages.md) adds its actions with `app.SlackActions` in its `Register` method. -->
[package](packages.md) は、`Register` メソッド内で `app.SlackActions` を使ってアクションを追加します。

<!-- Put the action in a button, and Slack sends the action back with each click: -->
ボタンにアクションを設定すると、クリックするたびに Slack がアクションを送り返します。

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

<!-- The message stores the action's fields as JSON, and Slack limits how much data a button or menu option holds, so keep the fields to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージにはアクションのフィールドが JSON として保存され、Slack はボタンやメニューの選択肢に保持できるデータ量を制限するため、フィールドには ID のみを格納し、残りは `Handle` で読み込んでください。Slack が各リクエストに署名するため、誰もフィールドを変更できませんが、メッセージを閲覧できる人なら誰でもボタンをクリックできます。上記の `Refund` と同様に、クリックした人にアクションの処理を行う権限があることを、必ず `Handle` で確認してください。

<!-- The action runs in a queued job, so an error that `Handle` returns fails the job as other jobs fail. If a click names an action type that your options don't list, Laravel logs a warning and the click does nothing. -->
アクションはキューに入れられたジョブ内で実行されるため、`Handle` がエラーを返すと、ほかのジョブと同様にそのジョブは失敗します。クリックで指定されたアクション型がオプションに列挙されていない場合、Laravel は警告をログに記録し、そのクリックでは何も起こりません。

<!-- Slack sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`. Before you move or rename an action, give it an `ActionName` method that returns its old name. Otherwise the buttons in messages you've already sent stop working. For example, if you rename `Refund` to `IssueRefund`, keep the name that Slack already holds: -->
Slack はクリックのたびにアクションの名前を送り返します。デフォルトでは、名前は `app/actions.Refund` のように、その型のパッケージパスと名前になります。アクションを移動したり名前を変更したりする前に、元の名前を返す `ActionName` メソッドを追加してください。そうしないと、すでに送信したメッセージ内のボタンが動作しなくなります。たとえば、`Refund` を `IssueRefund` に名前変更する場合は、Slack がすでに保持している名前を維持します。

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- A `slack.Select` lists options, each with an action of the same type, and picking an option runs its action. For example, suppose your application has a `SetPriority` action, written like `Refund`, whose fields are an `IncidentID` and a `Level`: -->
`slack.Select` は選択肢を一覧表示します。各選択肢には同じ型のアクションがあり、選択肢を選ぶとそのアクションが実行されます。たとえば、アプリケーションに `Refund` と同様に記述された `SetPriority` アクションがあり、そのフィールドが `IncidentID` と `Level` であるとします。

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}
```

<!-- Slack has four kinds of menus. Two of them list options that you write, and the other two list the workspace's users or conversations: -->
Slack には 4 種類のメニューがあります。そのうち 2 種類は自分で記述した選択肢を一覧表示し、残りの 2 種類はワークスペースのユーザーまたは会話を一覧表示します。

<!--
| Element | Shows | The action reads |
| --- | --- | --- |
| `slack.Select` | A menu of your options, up to 100 | The picked option's action |
| `slack.Overflow` | A "⋯" button that opens up to five options | The picked option's action |
| `slack.UsersSelect` | A menu of the workspace's users | `interaction.SelectedUser` |
| `slack.ConversationsSelect` | A menu of channels and conversations | `interaction.SelectedConversation` |
-->
| 要素 | 表示内容 | アクションが読み取る値 |
| --- | --- | --- |
| `slack.Select` | 指定した選択肢を最大100まで表示するメニュー | 選択された選択肢のアクション |
| `slack.Overflow` | 最大5つの選択肢を開く「⋯」ボタン | 選択された選択肢のアクション |
| `slack.UsersSelect` | ワークスペースのユーザーのメニュー | `interaction.SelectedUser` |
| `slack.ConversationsSelect` | チャンネルと会話のメニュー | `interaction.SelectedConversation` |

<!-- Put menus in an `Actions` block, or beside a section's text as the section's `Accessory`. -->
メニューは `Actions` ブロック内に配置するか、セクションの `Accessory` としてセクションのテキストの横に配置します。

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- The `*slack.Interaction` replies through a URL that Slack sends with each click, so it needs no token. It also holds who clicked, as `UserID` and `TeamID`, and where, as `ChannelID` and `MessageTS`. Its methods answer the click: -->
`*slack.Interaction` は、クリックのたびに Slack が送信する URL を通じて返信するため、トークンは必要ありません。また、クリックしたユーザーを `UserID` と `TeamID` として、クリックした場所を `ChannelID` と `MessageTS` として保持します。そのメソッドはクリックに応答します。

<!--
| Method | Does |
| --- | --- |
| `Reply(ctx, message)` | Posts a message that only the person who clicked can see |
| `Update(ctx, message)` | Replaces the message that holds the button or menu |
| `Delete(ctx)` | Deletes the message that holds the button or menu |
-->
| メソッド | 動作 |
| --- | --- |
| `Reply(ctx, message)` | クリックした人だけが閲覧できるメッセージを投稿します |
| `Update(ctx, message)` | ボタンまたはメニューを含むメッセージを置き換えます |
| `Delete(ctx)` | ボタンまたはメニューを含むメッセージを削除します |

<!-- Slack accepts up to five replies to a click, within 30 minutes of the click. To post after that, send a notification. -->
Slack は、クリックから 30 分以内であれば、そのクリックに対して最大 5 件の返信を受け付けます。それ以降に投稿するには、通知を送信してください。

<a name="posting-to-your-users-workspaces"></a>
<!-- ## Posting to your users' workspaces -->
## Posting to your users' workspaces

<!-- A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
各チームのチャンネルにデプロイメッセージを送るなど、顧客に通知するプラットフォームでは、各顧客のワークスペースにアプリを追加する必要があります。各顧客が Slack の OAuth フローを通じてアプリを追加すると、アプリケーションはそのワークスペースのボットトークンを取得します。

<a name="distributing-your-app"></a>
<!-- ### Distributing your app -->
### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.
-->
1. アプリの設定で **OAuth & Permissions** を開きます。**Redirect URLs** に、`https://example.com/slack/callback` などのコールバック URL を追加します。HTTPS を使用する必要があります。
2. `chat:write` や `incoming-webhook` など、アプリに必要なボットトークンのスコープを追加します。`incoming-webhook` を使用すると、アプリを追加する人が Slack の同意画面でチャンネルを選択します。
3. **Manage Distribution** を開き、一般配布を有効にします。これにより、Slack Marketplace に掲載しなくても、他のワークスペースでアプリを追加できるようになります。
4. **Basic Information** の **Client ID** と **Client Secret** を、`SLACK_CLIENT_ID` と `SLACK_CLIENT_SECRET` にコピーします。

<!-- Laravel reads them into `cfg.Slack.ClientID` and `cfg.Slack.ClientSecret`. -->
Laravel はこれらを `cfg.Slack.ClientID` と `cfg.Slack.ClientSecret` に読み込みます。

<a name="adding-the-app-to-a-workspace"></a>
<!-- ### Adding the app to a workspace -->
### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first handler stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には 2 つのハンドラーを使用します。1 つは顧客を Slack にリダイレクトし、もう 1 つは Slack から戻ってきた顧客を受け付けます。最初のハンドラーはランダムな `state` を [session](session.md) に保存し、2 つ目のハンドラーがそれを検証することで、別のサイトが自身のワークスペースを顧客のチームに接続できないようにします。

<!-- For example, suppose each user is on a team through a `TeamID` field, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns): -->
たとえば、各ユーザーが `TeamID` フィールドを通じてチームに所属し、teams テーブルに `slack_channel_id` カラムと、`slack_bot_token` という名前の null 許容の `text` カラムがあるとします。ボットトークンを持つ人は誰でも、顧客のワークスペースでアプリとして投稿できるため、[encrypt the column](encryption.md#encrypting-model-columns)：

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
`slack.AuthorizeURL` は、クライアント ID、スコープ、state を含む Slack の同意画面のアドレスを返します。顧客がアプリを許可すると、`slack.Install` は Slack が返すコードと引き換えに、ワークスペースのボットトークンと顧客が選択したチャンネルを取得します。コールバックは両方をチームに保存します：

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
顧客がキャンセルすると、Slack は `code` の代わりに `error` クエリパラメーターを付けて顧客を戻すため、コールバックは `400` を返します。`Installation` にはワークスペースの `TeamID` と `TeamName` も含まれており、これらを保存して、接続したワークスペースを顧客に表示できます。

<!-- Register both handlers in your `web` routes, which provide the session, for signed-in users: -->
サインイン済みのユーザー向けに、セッションを提供する `web` ルートに両方のハンドラーを登録します:

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
次に、チームの設定ページにある **Add to Slack** ボタンから、最初のルートにリンクします:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- ### Routing to an installation -->
### Routing to an installation

<!-- Once a team has added your app, route the team's notifications with the team's own token. A route's `Token` replaces `SLACK_BOT_TOKEN` for that route: -->
チームがアプリを追加したら、そのチーム自身のトークンを使ってチームの通知をルーティングします。ルートの `Token` は、そのルートの `SLACK_BOT_TOKEN` を置き換えます:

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
アプリを追加していないチームには空のルートが返されるため、そのチームは Slack メッセージを受信しません。

<!-- Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
チームは後から、設定ページで選択したチャンネルなど、別のチャンネルでメッセージを受信したくなることがよくあります。その場合は、そのチャンネルの ID を `slack_channel_id` に保存し、`/invite @YourApp` を使ってアプリをそのチャンネルに招待するようチームに依頼します。アプリに `chat:write.public` スコープがある場合、パブリックチャンネルへの招待は不要です。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You'll want to check that the right teams hear about the right events without posting to a real workspace. A `slacktest.Fake` records each message in place of posting it. Build the client, then pass it to `slacktest.New`, which installs the fake in the client's application: -->
実際のワークスペースに投稿せずに、適切なチームに適切なイベントが通知されることを確認したいでしょう。`slacktest.Fake` は、各メッセージを投稿する代わりに記録します。クライアントを作成し、それを `slacktest.New` に渡すと、クライアントのアプリケーションにフェイクが組み込まれます:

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
[Slack's limits](#slacks-limits) を超えるメッセージは、実際の送信で失敗するのと同様に、テストでも失敗します。フェイクには `AssertSent` のほかに、`AssertSentTimes(count)`、`AssertNothingSent()`、および各投稿を順番に返す `Sent()` があります。

<!-- The fake records the responses of [actions](#replying-to-the-user) too, in place of sending them to Slack. A response's `Response` field is `slack.Replied`, `slack.Updated`, or `slack.Deleted`, and its route's `Channel` is the channel of the message that was clicked. You may therefore test an action without a click, by calling its `Handle` with an `Interaction` of your own. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin: -->
フェイクは [actions](#replying-to-the-user) のレスポンスも、Slack に送信する代わりに記録します。レスポンスの `Response` フィールドは `slack.Replied`、`slack.Updated`、または `slack.Deleted` で、そのルートの `Channel` はクリックされたメッセージのチャンネルです。そのため、自分で用意した `Interaction` を使ってアクションの `Handle` を呼び出すことで、クリックせずにアクションをテストできます。たとえば、このテストでは、[`Refund`](#writing-actions) アクションが管理者ではないユーザーを拒否することを確認します:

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
[notification fake](notifications.md#testing)は、各通知の他の内容とともにSlackメッセージを記録します。`notificationtest.Message[slack.Message](sent)`は、構築されたメッセージを返し、通知対象がメッセージを受信していない場合は`false`を返します。Slackが受信するJSONを確認するには、代わりに[HTTP client](http-client.md#testing)をフェイクに置き換え、`slack.com/api/chat.postMessage`へのリクエストの本文を読み取ります。

<!-- To test your callback without a real workspace, fake Slack's answer to `slack.com/api/oauth.v2.access` with the [HTTP client fake](http-client.md#testing). Then sign in, store a state in the session with [`WithSession`](session.md#testing), and visit the callback with the same state: -->
実際のワークスペースを使わずにコールバックをテストするには、[HTTP client fake](http-client.md#testing)を使って`slack.com/api/oauth.v2.access`に対するSlackの応答をフェイクに置き換えます。次に、サインインし、[`WithSession`](session.md#testing)でセッションにstateを保存して、同じstateでコールバックにアクセスします。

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
