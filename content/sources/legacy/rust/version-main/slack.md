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

Say your application has a `Team` model. This notification tells a team that their site was deployed:

```rust
use laravel::notification;
use laravel::slack::{self, Button, Message, Section};

pub struct Deployed {
    pub site: String,
    pub commit: String,
    pub url: String,
}

#[notification]
impl Deployed {
    fn slack(&self, _team: &Team) -> Message {
        Message::new(format!("{} was deployed", self.site))
            .header("Deployment finished")
            .section(Section::new(slack::markdown!("Deployed `{}` to *{}*.", self.commit, self.site)))
            .actions([Button::link("View deployment", &self.url).primary()])
    }
}
```

You send it like any other notification, as in `notification::to(&team).send(deployed)`, once you've [set up a Slack app](#setting-up-a-slack-app) and given the team a [Slack route](#routing-notifications).

<a name="setting-up-a-slack-app"></a>
## Setting up a Slack app

Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team:

1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.

To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation.

When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. An application that posts only to its customers' workspaces stores a token for each workspace instead, and may leave `SLACK_BOT_TOKEN` unset. See [Posting to your users' workspaces](#posting-to-your-users-workspaces).

<a name="routing-notifications"></a>
## Routing notifications

A notifiable implements `ReceivesSlack` to say where its Slack messages go. Say your teams table has a nullable `slack_channel_id` column:

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
    }
}
```

When `slack_route` returns `None`, as it does here for a team that hasn't picked a channel, the notifiable doesn't receive Slack messages.

`Route::channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**.

`Route::webhook(url)` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token. Each webhook posts to the one channel you chose when you created it.

<a name="writing-messages"></a>
## Writing messages

A notification's `slack` method returns a `slack::Message`, which starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it instead of the blocks, so make it say what the blocks say:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="text-and-escaping"></a>
### Text and escaping

Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, such as `*bold*`, `_italic_`, and `` `code` ``.

To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is:

| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!`, with each argument escaped unless it's `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself, such as `<!here>` |

Combine them with `markdown!`:

```rust
use laravel::slack;

let text = slack::markdown!(
    "{} deployed {} at {}",
    slack::mention("U0123ABCDEF"),
    slack::link("https://forge.test", "forge.test"),
    slack::date(laravel::now()),
);
```

Never pass text that users wrote to `Markdown::raw`.

<a name="blocks"></a>
### Blocks

Each of `Message`'s block methods adds a block below the ones before it:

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

| Method | Adds |
| --- | --- |
| `header(text)` | Large, bold, plain text |
| `section(section)` | A `Section`, or text for one |
| `divider()` | A line between blocks |
| `image(url, alt_text)` | An image |
| `actions(elements)` | Buttons and menus side by side |
| `context(elements)` | Small text and images |
| `block(block)` | Any block, including a `serde_json::Value` for blocks without a builder, such as `rich_text` |

A `Section` holds markdown text, up to ten fields in two columns, and an accessory beside them: a button, a menu, or an image. `actions` and `context` take an array of one kind of element. To mix kinds, pass a tuple, as in `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`.

`Button::link(label, url)` opens a URL, and `Button::action(label, action)` runs [your code](#writing-actions). `primary()` shows a button in green and `danger()` in red. `confirm("Refund $1,200?")` asks before the click counts.

To preview a message while you design it, print `message.builder_url()`. It links to Slack's Block Kit Builder with the message's blocks.

<a name="message-options"></a>
### Message options

A message has a few options besides its blocks. `thread(ts)` replies in the thread of the message with that timestamp, and `reply_broadcast()` shows the reply in the channel too. `unfurl_links(false)` and `unfurl_media(false)` turn off Slack's previews of links and media.

To post under another name or icon, such as a "Deploy bot" with a rocket, call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them.

<a name="slacks-limits"></a>
### Slack's limits

Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits before it sends anything, so a message over a limit fails in your tests rather than only in production. The error names the block:

```text
the Slack message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`.

<a name="buttons-and-menus"></a>
## Buttons and menus

Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked.

<a name="receiving-interactions"></a>
### Receiving interactions

1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.

Slack waits only three seconds for an answer, so `slack::interactions` queues each action and answers straight away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request.

<a name="writing-actions"></a>
### Writing actions

An action is a serializable struct with `#[slack::action]` on the `impl` that holds its async `handle` method. Say your users table has a nullable `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button:

```rust
use laravel::model::update;
use laravel::slack::{self, Interaction};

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

        interaction
            .update(slack::markdown!("Invoice #{} refunded by {}", self.invoice_id, slack::mention(interaction.user_id())))
            .await
    }
}
```

Put the action in a button, and Slack sends it back with each click:

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

`handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`.

The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above.

The action runs as a [queued job](queues.md), so `#[slack::action(..)]` takes the same options as [`#[job]`](queues.md#job-options), such as `queue = "slack"` and `tries = 3`. Slack sends the action's name back with each click, and the name defaults to the type's path. Before you move or rename an action, give it its old path with `name = ".."`. Otherwise the buttons in messages you've already sent stop working.

<a name="menus"></a>
### Menus

A `Select` lists options, each with an action of the same type, and picking an option runs its action. Say your application has a `SetPriority` action, written like `Refund`, whose fields are an `incident_id` and a `level` from your own `Level` enum:

```rust
use laravel::slack::Select;

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });
```

| Element | Shows | The action reads |
| --- | --- | --- |
| `Select::new(placeholder)` | A menu of your options, up to 100 | The picked option's action |
| `Overflow::new()` | A "⋯" button that opens up to five options | The picked option's action |
| `UsersSelect::new(placeholder, action)` | A menu of the workspace's users | `interaction.selected_user()` |
| `ConversationsSelect::new(placeholder, action)` | A menu of channels and conversations | `interaction.selected_conversation()` |

Put menus in `actions`, or beside a section's text with `accessory`.

<a name="replying-to-the-user"></a>
### Replying to the user

`Interaction` replies through a URL that Slack sends with each click, so it needs no token:

| Method | Does |
| --- | --- |
| `reply(message)` | Posts a message that only the person who clicked can see |
| `update(message)` | Replaces the message that holds the button or menu |
| `delete()` | Deletes the message that holds the button or menu |

`reply` and `update` take a `slack::Message` or text. Slack accepts up to five replies to a click, within 30 minutes of it. To post after that, send a notification.

<a name="posting-to-your-users-workspaces"></a>
## Posting to your users' workspaces

A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace.

<a name="distributing-your-app"></a>
### Distributing your app

1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.

Your application reads them through a [config section](configuration.md#your-own-config-sections) of your own:

```rust
use laravel::config::Section;

#[derive(Clone, Section)]
pub struct SlackApp {
    #[env("SLACK_CLIENT_ID", required)]
    pub client_id: String,

    #[env("SLACK_CLIENT_SECRET", required)]
    pub client_secret: String,
}
```

<a name="adding-the-app-to-a-workspace"></a>
### Adding the app to a workspace

Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team.

Say each user belongs to a team through a `team_id` column, and your teams table has nullable `slack_channel_id` and `slack_bot_token` columns. The callback stores the channel the customer picked and the bot token, encrypted:

```rust
use laravel::auth::Authenticated;
use laravel::config::Section;
use laravel::crypt;
use laravel::http::client;
use laravel::model::update;

pub async fn connect(app: Section<SlackApp>, session: Session) -> Redirect {
    let state = laravel::str::random(40);

    session.put("slack_state", &state);

    Redirect::to(format!(
        "https://slack.com/oauth/v2/authorize?client_id={}&scope=chat:write,incoming-webhook&state={state}",
        app.client_id,
    ))
}

#[derive(Deserialize)]
struct Installed {
    ok: bool,
    access_token: String,
    incoming_webhook: Webhook,
}

#[derive(Deserialize)]
struct Webhook {
    channel_id: String,
}

pub async fn callback(app: Section<SlackApp>, user: Authenticated<User>, request: Request) -> laravel::Result<Redirect> {
    let state = request.session()?.pull::<String>("slack_state");

    laravel::abort_unless(state.is_some() && state == request.query("state"), 403)?;

    let code = request.query("code").or_abort(400)?;

    let installed: Installed = client::post("https://slack.com/api/oauth.v2.access")
        .form([
            ("code", code.as_str()),
            ("client_id", app.client_id.as_str()),
            ("client_secret", app.client_secret.as_str()),
        ])
        .await?
        .json()?;

    laravel::abort_unless(installed.ok, 400)?;

    let mut team = Team::find_or_fail(user.team_id).await?;

    update!(team {
        slack_channel_id: Some(installed.incoming_webhook.channel_id),
        slack_bot_token: Some(crypt::encrypt_string(&installed.access_token)?),
    })
    .await?;

    Ok(Redirect::to("/settings/notifications"))
}
```

When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`.

Register both handlers in `routes::web`, which provides the session, for signed-in users. Say the handlers live in `http::handlers::slack_app`:

```rust
use laravel::auth::Authenticate;

pub fn routes(route: &mut Router) {
    route.middleware(Authenticate).group(|route| {
        route.get("/slack/connect", slack_app::connect);
        route.get("/slack/callback", slack_app::callback);
    });
}
```

Then link to the first route with an **Add to Slack** button on your team's settings page:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
### Routing to an installation

Route each team's notifications with its own token. `Route::token` replaces `SLACK_BOT_TOKEN` for that route:

```rust
use laravel::crypt;
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        let channel = self.slack_channel_id.as_ref()?;
        let token = crypt::decrypt_string(self.slack_bot_token.as_ref()?).ok()?;

        Some(Route::channel(channel).token(token))
    }
}
```

Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope.

<a name="testing"></a>
## Testing

You'll want to check that the right teams hear about the right events without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages with the rest of each notification, and `message::<Slack>()` returns the message that was built:

```rust
use laravel::model::create;
use laravel::notification::{self, Slack};
use laravel::testing::prelude::*;

#[laravel::test]
async fn deploying_notifies_the_team(app: Application) -> laravel::Result<()> {
    let team = create!(Team { name: "Forge", slack_channel_id: "C0123ABCDEF" }).await?;
    let notifications = notification::fake();

    app.post(format!("/teams/{}/deployments", team.id)).await.assert_ok();

    notifications.assert_sent_to_where::<Deployed>(&team, |sent| {
        sent.message::<Slack>().is_some_and(|message| message.text().contains("was deployed"))
    });

    Ok(())
}
```

A message over [Slack's limits](#slacks-limits) fails the test, as it would fail a real send. To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead, and read the body of the request to `slack.com/api/chat.postMessage`.
