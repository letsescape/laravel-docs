# Slack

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
## Introduction

Many teams already watch Slack for deploys, payments, and alerts, so it's often the best place to tell them something happened. Laravel sends [notifications](notifications.md) to Slack as [Block Kit](https://docs.slack.dev/block-kit) messages, with sections, fields, images, and buttons. A button may also run your code when someone clicks it, such as to refund an invoice from the message that reports the payment.

For example, suppose your application has a `Team` model. This notification tells a team that their site was deployed:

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

You send the notification as you send any other notification, as in `notification.Send(r, deployed, &team)`. First, [set up a Slack app](#setting-up-a-slack-app) and give the team a [Slack route](#routing-notifications).

<a name="setting-up-a-slack-app"></a>
## Setting up a Slack app

Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team:

1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.

To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation.

Laravel reads the token into `cfg.Slack.BotToken`. When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. To let other workspaces add your app, you'll set `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET` as well, as [Distributing your app](#distributing-your-app) describes.

<a name="routing-notifications"></a>
## Routing notifications

A notifiable has a `SlackRoute` method that says where its Slack messages go. For example, suppose your teams table has a `slack_channel_id` column, which is empty for a team that hasn't picked a channel:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	return slack.Route{Channel: t.SlackChannelID}
}
```

When `SlackRoute` returns a route without a channel or a webhook, as it does here for a team without a channel, the notifiable doesn't receive Slack messages.

`Channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**.

A route with a `Webhook` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token, as in `slack.Route{Webhook: t.SlackWebhookURL}`. Each webhook posts to the one channel you chose when you created the webhook.

<a name="writing-messages"></a>
## Writing messages

A notification posts to Slack by adding a `slack.Message` to its `Channels`. A message starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it in place of the blocks, so make the text say what the blocks say:

```go
message := slack.Message{Text: "Invoice #42 was paid by Taylor"}
```

<a name="text-and-escaping"></a>
### Text and escaping

Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. A message's text, a section's text, and a section's fields are `slack.Markdown`, which Laravel sends as it is, so text you write may use Slack's formatting, such as `*bold*`, `_italic_`, and `` `code` ``.

Text from anywhere else, such as a customer's name, must be escaped, so a customer who names themselves `<!channel>` can't notify your whole channel. Go won't put a `string` variable in a `Markdown` field, so build markdown with these functions:

| Function | Returns |
| --- | --- |
| `slack.Escape(text)` | The text with `&`, `<`, and `>` escaped |
| `slack.Markdownf("*%s* paid", name)` | Markdown formatted like `fmt.Sprintf`, which escapes each argument unless it's `slack.Markdown` |
| `slack.Mention(userID)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack.Link(url, label)` | A link with an escaped label |
| `slack.Date(t)` | A date and time that each reader sees in their own time zone |

For example, this text mentions a user, links to a site, and shows when the deploy happened. `Markdownf` combines the three without escaping them, because each one is already `slack.Markdown`:

```go
text := slack.Markdownf(
	"%s deployed %s at %s",
	slack.Mention("U0123ABCDEF"),
	slack.Link("https://forge.test", "forge.test"),
	slack.Date(date.Now(ctx)),
)
```

To send markup of your own, such as `<!here>`, convert a constant, as in `slack.Markdown("<!here> The deploy failed.")`. Never convert text that users wrote.

<a name="blocks"></a>
### Blocks

Blocks lay out a message's content, such as a header, a section with fields, and a row of buttons. List them in the message's `Blocks`, from top to bottom. For example, this message reports a paid invoice with the amount, a chart, and links to the invoice and to billing:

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

The `slack` package has a type for each block:

| Block | Shows |
| --- | --- |
| `slack.Header` | Large, bold, plain text |
| `slack.Section` | Markdown text, up to ten fields in two columns, and an accessory beside them, which is a button, a menu, or an image |
| `slack.Divider` | A line between blocks |
| `slack.Image` | An image, with a `Title` above it when you set one |
| `slack.Actions` | Buttons and menus side by side |
| `slack.Context` | Small text and images, such as `slack.Image{...}` next to `slack.Markdown("Deployed by Taylor")` |
| `slack.JSONBlock` | Any block, written as Slack's JSON, for blocks without a type here, such as `rich_text` |

A `slack.Button` with a `URL` opens the URL, and one with an `Action` runs [your code](#writing-actions). `Style: slack.Primary` shows a button in green, and `slack.Danger` shows one in red. `Confirm: &slack.Confirm{Text: "Refund $1,200?"}` asks the user to confirm before the click counts.

To preview a message while you design it, print the link that `message.BuilderURL()` returns. The link opens Slack's Block Kit Builder with the message's blocks.

<a name="message-options"></a>
### Message options

A message has a few fields besides its blocks. `Thread` replies in the thread of the message with that timestamp, and `ReplyBroadcast` shows the reply in the channel too. `HideLinkPreviews` and `HideMediaPreviews` turn off Slack's previews of links and media.

To post under another name or icon, such as a "Deploy bot" with a rocket, set `Username`, and `IconEmoji` or `IconURL`. These fields need the `chat:write.customize` scope, and webhooks ignore them. For example, this message replies in a deploy's thread as the deploy bot, without a link preview:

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
### Slack's limits

Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits as the notification builds it, before it sends anything, so a message over a limit fails in your tests rather than only in production. The error names the block:

```text
slack: the message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. A [queued notification](notifications.md#queueing-notifications) retries a rate limit or an outage at Slack, and fails without another try for an error that won't go away.

<a name="buttons-and-menus"></a>
## Buttons and menus

Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked.

<a name="receiving-interactions"></a>
### Receiving interactions

1. Mount `slack.Interactions` in your API routes, in `routes/api.go`, whose routes skip CSRF protection:

    ```go
    route.Handle("POST /slack/interactions", slack.Interactions{})
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack.Interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.

`slack.Interactions` answers a request that Slack didn't sign with a `401`, so nobody else can run your actions.

Slack waits only three seconds for an answer, so `slack.Interactions` queues each action and answers right away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request.

<a name="writing-actions"></a>
### Writing actions

An action is a type whose fields are its data. Its `Handle` method receives the `ctx` and a `*slack.Interaction`. For example, suppose your users table has a `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button:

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

List a value of each action type in your application's options, in `bootstrap/app.go`, so the worker can find an action by its name:

```go
SlackActions: []slack.Action{actions.Refund{}},
```

A [package](packages.md) adds its actions with `app.SlackActions` in its `Register` method.

Put the action in a button, and Slack sends the action back with each click:

```go
slack.Button{
	Label:   "Refund",
	Action:  actions.Refund{InvoiceID: 42},
	Style:   slack.Danger,
	Confirm: &slack.Confirm{Text: "Refund $1,200?"},
}
```

The message stores the action's fields as JSON, and Slack limits how much data a button or menu option holds, so keep the fields to IDs and load the rest in `Handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `Handle` that the person who clicked may do what the action does, as `Refund` does above.

The action runs in a queued job, so an error that `Handle` returns fails the job as other jobs fail. If a click names an action type that your options don't list, Laravel logs a warning and the click does nothing.

Slack sends the action's name back with each click. By default, the name is the type's package path and name, such as `app/actions.Refund`. Before you move or rename an action, give it an `ActionName` method that returns its old name. Otherwise the buttons in messages you've already sent stop working. For example, if you rename `Refund` to `IssueRefund`, keep the name that Slack already holds:

```go
func (IssueRefund) ActionName() string { return "app/actions.Refund" }
```

<a name="menus"></a>
### Menus

A `slack.Select` lists options, each with an action of the same type, and picking an option runs its action. For example, suppose your application has a `SetPriority` action, written like `Refund`, whose fields are an `IncidentID` and a `Level`:

```go
priority := slack.Select{Placeholder: "Set priority", Options: []slack.Option{
	{Label: "Low", Action: actions.SetPriority{IncidentID: 7, Level: "low"}},
	{Label: "High", Action: actions.SetPriority{IncidentID: 7, Level: "high"}},
}}
```

Slack has four kinds of menus. Two of them list options that you write, and the other two list the workspace's users or conversations:

| Element | Shows | The action reads |
| --- | --- | --- |
| `slack.Select` | A menu of your options, up to 100 | The picked option's action |
| `slack.Overflow` | A "⋯" button that opens up to five options | The picked option's action |
| `slack.UsersSelect` | A menu of the workspace's users | `interaction.SelectedUser` |
| `slack.ConversationsSelect` | A menu of channels and conversations | `interaction.SelectedConversation` |

Put menus in an `Actions` block, or beside a section's text as the section's `Accessory`.

<a name="replying-to-the-user"></a>
### Replying to the user

The `*slack.Interaction` replies through a URL that Slack sends with each click, so it needs no token. It also holds who clicked, as `UserID` and `TeamID`, and where, as `ChannelID` and `MessageTS`. Its methods answer the click:

| Method | Does |
| --- | --- |
| `Reply(ctx, message)` | Posts a message that only the person who clicked can see |
| `Update(ctx, message)` | Replaces the message that holds the button or menu |
| `Delete(ctx)` | Deletes the message that holds the button or menu |

Slack accepts up to five replies to a click, within 30 minutes of the click. To post after that, send a notification.

<a name="posting-to-your-users-workspaces"></a>
## Posting to your users' workspaces

A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace.

<a name="distributing-your-app"></a>
### Distributing your app

1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.

Laravel reads them into `cfg.Slack.ClientID` and `cfg.Slack.ClientSecret`.

<a name="adding-the-app-to-a-workspace"></a>
### Adding the app to a workspace

Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first handler stores a random `state` in the [session](session.md), and the second checks it, so another site can't connect its own workspace to your customer's team.

For example, suppose each user is on a team through a `TeamID` field, and your teams table has a `slack_channel_id` column and a nullable `text` column named `slack_bot_token`. Anyone who holds the bot token can post as your app in the customer's workspace, so [encrypt the column](encryption.md#encrypting-model-columns):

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

`slack.AuthorizeURL` returns the address of Slack's consent screen, with your client ID, the scopes, and the state. After the customer allows the app, `slack.Install` trades the code that Slack sends back for the workspace's bot token and the channel the customer picked. The callback stores both on the team:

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

When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. The `Installation` also holds the workspace's `TeamID` and `TeamName`, which you may store to show the customer which workspace they connected.

Register both handlers in your `web` routes, which provide the session, for signed-in users:

```go
// routes/web.go
route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
	route.Get("/slack/connect", slackapp.Connect)
	route.Get("/slack/callback", slackapp.Callback)
})
```

Then link to the first route with an **Add to Slack** button on your team's settings page:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
### Routing to an installation

Once a team has added your app, route the team's notifications with the team's own token. A route's `Token` replaces `SLACK_BOT_TOKEN` for that route:

```go
// models/team.go
func (t Team) SlackRoute() slack.Route {
	if t.SlackBotToken == nil {
		return slack.Route{}
	}

	return slack.Route{Channel: t.SlackChannelID, Token: t.SlackBotToken.Value}
}
```

A team that hasn't added the app gets an empty route, so the team doesn't receive Slack messages.

Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope.

<a name="testing"></a>
## Testing

You'll want to check that the right teams hear about the right events without posting to a real workspace. A `slacktest.Fake` records each message in place of posting it. Build the client, then pass it to `slacktest.New`, which installs the fake in the client's application:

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

A message over [Slack's limits](#slacks-limits) fails the test, as it would fail a real send. Besides `AssertSent`, the fake has `AssertSentTimes(count)`, `AssertNothingSent()`, and `Sent()`, which returns each post in order.

The fake records the responses of [actions](#replying-to-the-user) too, in place of sending them to Slack. A response's `Response` field is `slack.Replied`, `slack.Updated`, or `slack.Deleted`, and its route's `Channel` is the channel of the message that was clicked. You may therefore test an action without a click, by calling its `Handle` with an `Interaction` of your own. For example, this test checks that the [`Refund`](#writing-actions) action turns away a user who isn't an admin:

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

The [notification fake](notifications.md#testing) records Slack messages along with the rest of each notification. `notificationtest.Message[slack.Message](sent)` returns the message that was built, and `false` when the notifiable received none. To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead, and read the body of the request to `slack.com/api/chat.postMessage`.

To test your callback without a real workspace, fake Slack's answer to `slack.com/api/oauth.v2.access` with the [HTTP client fake](http-client.md#testing). Then sign in, store a state in the session with [`WithSession`](session.md#testing), and visit the callback with the same state:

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
