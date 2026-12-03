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

<!-- Many teams already monitor Slack for deploys, payments, and operational alerts, making it a natural place to deliver notifications. Laravel can send [notifications](notifications.md) to Slack as [Block Kit](https://docs.slack.dev/block-kit) messages with sections, fields, images, and interactive buttons that trigger application code directly, such as refunding an invoice from a payment alert. -->
多くのチームはすでにSlackでデプロイ、決済、運用アラートを確認しているため、Slackは通知の配信先として適しています。Laravelはセクション、フィールド、画像、インタラクティブなボタンを備えた [Block Kit](https://docs.slack.dev/block-kit) メッセージとしてSlackへ [notifications](notifications.md) を送信できます。ボタンからは、支払い通知に対する請求の返金など、アプリケーションのコードを直接実行できます。

<!-- For example, suppose your application has a `Team` model. This notification alerts a team when their site is deployed: -->
たとえば、アプリケーションに `Team` モデルがあるとします。この通知は、サイトのデプロイ時にチームへ知らせます。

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
            .section(Section::new(slack::markdown!(
                "Deployed `{}` to *{}*.",
                self.commit,
                self.site,
            )))
            .actions([Button::link("View deployment", &self.url).primary()])
    }
}
```

<!-- Send it through `notification::to(&team).send(deployed)` once you've [set up a Slack app](#setting-up-a-slack-app) and given the team a [Slack route](#routing-notifications). -->
[set up a Slack app](#setting-up-a-slack-app) に従ってSlackアプリを設定し、チームに [Slack route](#routing-notifications) を指定したら、`notification::to(&team).send(deployed)` で送信します。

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

<!-- When your messages include buttons or menus, also configure `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). Applications that post exclusively to customers' workspaces store per-workspace tokens and leave `SLACK_BOT_TOKEN` unset; configure those under [posting to your users' workspaces](#posting-to-your-users-workspaces). -->
メッセージにボタンやメニューを含める場合は、[receiving interactions](#receiving-interactions) のために `SLACK_SIGNING_SECRET` も設定します。顧客のワークスペースにのみ投稿するアプリケーションでは、ワークスペースごとのトークンを保存し、`SLACK_BOT_TOKEN` は未設定にします。[posting to your users' workspaces](#posting-to-your-users-workspaces) に従って設定してください。

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- Notifiables implement `ReceivesSlack` to specify where their Slack messages are delivered. -->
通知先は `ReceivesSlack` を実装し、Slackメッセージの配信先を指定します。

<a name="posting-to-your-own-workspace"></a>
<!-- ### Posting to your own workspace -->
### Posting to your own workspace

<!-- Suppose your teams table has a nullable `slack_channel_id` column: -->
teamsテーブルにnullableな `slack_channel_id` カラムがあるとします。

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_channel_id.as_deref().map(Route::channel)
    }
}
```

<!-- When `slack_route` returns `None`, as it does here for a team that hasn't picked a channel, the notifiable doesn't receive Slack messages. -->
この例のチャネル未選択のチームのように `slack_route` が `None` を返した場合、その通知先はSlackメッセージを受信しません。

<!-- `Route::channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. Passing a user ID, such as `U0123ABCDEF`, posts to that user's direct messages with your app once you enable the **Messages Tab** under **App Home** in your Slack app's settings. -->
`Route::channel` は `C0123ABCDEF` のようなチャネルID、または `#ops` のような名前を受け取ります。名前が変更されても使えるため、IDを推奨します。チャネルIDはSlackのチャネル詳細の最下部にあります。Slackアプリ設定の **App Home** で **Messages Tab** を有効にしてから `U0123ABCDEF` のようなユーザーIDを渡すと、そのユーザーとアプリのダイレクトメッセージへ投稿します。

<!-- If you don't need to pick channels dynamically or manage a bot token, you can route notifications to a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead using `Route::webhook`. This is useful for letting customers paste a webhook URL into their notification settings, or for posting internal alerts without configuring `SLACK_BOT_TOKEN`: -->
チャネルの動的な選択やBotトークンの管理が不要な場合は、`Route::webhook` を使ってSlackの [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) へ通知を送れます。顧客に通知設定へWebhook URLを貼り付けてもらう場合や、`SLACK_BOT_TOKEN` を設定せずに内部アラートを投稿する場合に便利です。

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        self.slack_webhook_url.as_deref().map(Route::webhook)
    }
}
```

<!-- Each incoming webhook is tied to the specific channel chosen when it was created in Slack, so Laravel posts every message directly to that channel. Unlike bot tokens, incoming webhooks cannot post to arbitrary channels or customize the sender's username and icon. -->
各Incoming WebhookはSlackで作成時に選択した特定のチャネルに紐付くため、Laravelはすべてのメッセージをそのチャネルに直接投稿します。Botトークンとは異なり、Incoming Webhookでは任意のチャネルへの投稿や、送信者のユーザー名・アイコンの変更はできません。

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

<!-- Laravel reads both values into your `slack` configuration so `slack::authorize_url` and `slack::install` use them automatically. -->
Laravelは両方の値を `slack` 設定に読み込むため、`slack::authorize_url` と `slack::install` が自動的に使用します。

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には2つのハンドラーを使います。1つは顧客をSlackへ送り、もう1つはSlackから戻ってきた顧客を受け付けます。前者がランダムな `state` をセッションに保存し、後者が検証するため、別のサイトが自分のワークスペースを顧客のチームへ接続することを防げます。

<!-- Suppose each user has a `team_id` column and your `Team` model defines a nullable `slack_channel_id` column along with an [encrypted](encryption.md#encrypting-model-columns) `slack_bot_token: Option<Encrypted<String>>` column. `slack::authorize_url` builds Slack's consent screen URL with your client ID, the requested scopes, and the `state`. After the customer approves your app, `slack::install` exchanges the code Slack sends back for the workspace's bot token and the channel the customer picked, and the callback stores both on the team: -->
各ユーザーに `team_id` カラムがあり、`Team` モデルにnullableな `slack_channel_id` カラムと、[encrypted](encryption.md#encrypting-model-columns) の `slack_bot_token: Option<Encrypted<String>>` カラムがあるとします。`slack::authorize_url` はクライアントID、要求するスコープ、`state` からSlackの同意画面URLを作ります。顧客が承認すると、`slack::install` がSlackから返されたコードをワークスペースのBotトークンと選択されたチャネルに交換し、コールバックが両方をチームに保存します。

```rust
use laravel::auth::Authenticated;
use laravel::model::update;
use laravel::prelude::*;
use laravel::slack;

pub async fn connect(session: Session) -> laravel::Result<Redirect> {
    let state = laravel::str::random(40);

    session.put("slack_state", &state);

    Ok(Redirect::to(slack::authorize_url(
        &state,
        ["chat:write", "incoming-webhook"],
    )?))
}

#[laravel::query]
pub struct Callback {
    code: String,
    state: String,
}

pub async fn callback(
    user: Authenticated<User>,
    session: Session,
    Query(Callback { code, state: sent }): Query<Callback>,
) -> laravel::Result<Redirect> {
    let state = session.pull::<String>("slack_state");
    laravel::abort_unless(state.as_deref() == Some(sent.as_str()), 403)?;

    let installation = slack::install(&code).await?;

    let mut team = Team::find_or_fail(user.team_id).await?;

    update!(team {
        slack_channel_id: installation.webhook.map(|webhook| webhook.channel_id),
        slack_bot_token: installation.bot_token,
    })
    .await?;

    Ok(Redirect::to("/settings/notifications"))
}
```

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
顧客がキャンセルすると、Slackは `code` の代わりに `error` クエリパラメータを付けて戻すため、コールバックは `400` を返します。

<!-- Register both handlers in `routes::web` for authenticated users so the session middleware is active. Assuming the handlers live in `http::handlers::slack_app`: -->
セッションミドルウェアが有効になるよう、両方のハンドラーを認証済みユーザー向けに `routes::web` へ登録します。`http::handlers::slack_app` に配置されている場合は次のようになります。

```rust
use laravel::auth::Authenticate;

pub fn routes(route: &mut Router) {
    route.middleware(Authenticate).group(|route| {
        route.get("/slack/connect", slack_app::connect);
        route.get("/slack/callback", slack_app::callback);
    });
}
```

<!-- Then link to the first route with an **Add to Slack** button on your team's settings page: -->
続いて、チーム設定ページの **Add to Slack** ボタンを最初のルートにリンクします。

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update your `ReceivesSlack` implementation to authenticate each notification with that team's own bot token rather than the global `SLACK_BOT_TOKEN`. Because `slack_bot_token` is an `Encrypted<String>` column, Laravel decrypts it automatically when the model loads, so you can pass it straight to `.token(...)`: -->
チームがワークスペースを接続したら、各通知をグローバルな `SLACK_BOT_TOKEN` ではなくチーム自身のBotトークンで認証するよう、`ReceivesSlack` の実装を更新します。`slack_bot_token` は `Encrypted<String>` カラムなので、モデルの読み込み時にLaravelが自動的に復号し、そのまま `.token(...)` へ渡せます。

```rust
use laravel::notification::ReceivesSlack;
use laravel::slack::Route;

impl ReceivesSlack for Team {
    fn slack_route(&self) -> Option<Route> {
        Some(
            Route::channel(self.slack_channel_id.as_deref()?)
                .token(self.slack_bot_token.as_ref()?.as_str()),
        )
    }
}
```

<!-- Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
後からチームが、設定ページで選んだ別のチャネルなどへメッセージを送信したい場合があります。そのチャネルIDを `slack_channel_id` に保存し、`/invite @YourApp` でアプリを招待してもらってください。アプリに `chat:write.public` スコープがあれば、公開チャネルへの招待は不要です。

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification's `slack` method returns a `slack::Message` initialized with fallback text. Slack displays this text in desktop and mobile notifications and exposes it to screen readers instead of blocks, so keep it aligned with your block content: -->
通知の `slack` メソッドは、代替テキストで初期化した `slack::Message` を返します。Slackはこのテキストをデスクトップとモバイルの通知に表示し、スクリーンリーダーにもブロックの代わりに提供するため、ブロックの内容と一致させてください。

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slackは `&`、`<`、`>` をマークアップとして解釈します。たとえば `<!channel>` はチャネル全体への通知、`<https://example.com|click>` はリンクです。Laravelはメッセージに渡されたすべての文字列でこれらをエスケープするため、`<!channel>` と名乗る顧客がチャネル全体に通知することはできません。`*bold*`、`_italic_`、`` `code` `` など、Slackのほかの書式は文字列内でも使用できます。

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
メンション、リンク、日時を送るには、Laravelがそのまま送信する `slack::Markdown` を作成してください。

| 関数 | 戻り値 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!` と同様に整形し、補間する引数が `Markdown` 以外ならエスケープするMarkdown |
| `slack::mention(user_id)` | `<@U0123ABCDEF>` のようにユーザーへ通知するメンション |
| `slack::link(url, label)` | ラベルをエスケープしたリンク |
| `slack::date(timestamp)` | 各読者のタイムゾーンで表示される日時 |
| `Markdown::raw(markup)` | `<!here>` など自分で記述したマークアップ |

<!-- Combine them with `markdown!`: -->
`markdown!` で組み合わせます。

```rust
use laravel::slack;

let text = slack::markdown!(
    "{} deployed {} at {}",
    slack::mention("U0123ABCDEF"),
    slack::link("https://forge.test", "forge.test"),
    slack::date(laravel::now()),
);
```

<!-- Never pass text that users wrote to `Markdown::raw`. -->
ユーザーが書いたテキストを `Markdown::raw` へ渡してはいけません。

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- ![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp) -->
![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- Chain block methods on `Message` to stack [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) in order from top to bottom: -->
`Message` のブロックメソッドをチェーンして、[Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) を上から下へ順に配置します。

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

| メソッド | 追加する内容 |
| --- | --- |
| `header(text)` | 大きく太いプレーンテキスト |
| `section(section)` | `Section`、またはそのテキスト |
| `divider()` | ブロック間の区切り線 |
| `image(url, alt_text)` | 画像 |
| `actions(elements)` | 横並びのボタンやメニュー |
| `context(elements)` | 小さなテキストと画像 |
| `block(block)` | `rich_text` などビルダのないブロック用の `serde_json::Value` を含む任意のブロック |

<!-- A `Section` can contain markdown text, up to ten two-column fields, and a single accessory element (a button, menu, or image). `actions` and `context` accept an array of homogeneous elements, or a tuple when mixing element types (such as `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`). -->
`Section` にはMarkdownテキスト、2列表示のフィールドを最大10個、アクセサリー要素（ボタン、メニュー、画像）を1つ含められます。`actions` と `context` は同じ型の要素の配列を受け取り、異なる型を混在させる場合は `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))` のようなタプルを受け取ります。

<!-- Use `Button::link(label, url)` to open a URL and `Button::action(label, action)` to trigger an [interactive action](#writing-actions). Chain `.primary()` for a green button, `.danger()` for a red button, and `.confirm("Refund $1,200?")` to require confirmation before firing the action. -->
URLを開くには `Button::link(label, url)`、[interactive action](#writing-actions) を実行するには `Button::action(label, action)` を使用します。`.primary()` で緑、`.danger()` で赤のボタンにし、`.confirm("Refund $1,200?")` をチェーンすると実行前の確認を求められます。

> [!NOTE]
> 設計中にメッセージのレイアウトを確認するには、`message.builder_url()` を出力してください。作成したブロックが読み込まれたSlackのBlock Kit Builderを開けます。

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- Beyond blocks, `Message` supports options for threading and link previews: call `thread(ts)` to reply inside an existing thread, `reply_broadcast()` to also echo the reply to the channel, and `unfurl_links(false)` or `unfurl_media(false)` to disable automatic previews. -->
`Message` はブロック以外にも、スレッドやリンクプレビューのオプションをサポートします。既存スレッド内への返信は `thread(ts)`、返信をチャネルにも表示するには `reply_broadcast()`、自動プレビューの無効化は `unfurl_links(false)` または `unfurl_media(false)` を呼び出します。

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them: -->
ロケットのアイコンを使うデプロイBotなど、別の名前やアイコンで投稿するには、`username(name)`、`icon_emoji(":rocket:")`、`icon_url(url)` を呼び出します。`chat:write.customize` スコープが必要で、Webhookでは無視されます。

```rust
use laravel::slack::Message;

Message::new("Deploy finished.")
    .thread(&self.thread_ts)
    .unfurl_links(false)
    .username("Deploy bot")
    .icon_emoji(":rocket:")
```

<a name="slacks-limits"></a>
<!-- ### Slack's limits -->
### Slack's limits

<!-- Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits before it sends anything, so a message over a limit fails in your tests rather than only in production. -->
Slackはメッセージあたり50ブロック、セクションテキスト3,000文字、ボタンのラベル75文字など、Block Kitの上限を超えたメッセージを拒否します。Laravelは送信前に各メッセージを検査するため、上限超過は本番環境で初めて発覚するのではなく、テストでも失敗します。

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

<!-- You only need to configure an interaction endpoint if your Slack messages include interactive action buttons (`Button::action`) or menus. If you only send one-way notifications or link buttons (`Button::link`), you can skip this setup. -->
Slackメッセージにインタラクティブなアクションボタン（`Button::action`）やメニューを含める場合だけ、インタラクション用エンドポイントが必要です。一方向の通知やリンクボタン（`Button::link`）だけなら、この設定は省略できます。

<!-- 1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection: -->
1. CSRF保護をスキップする `routes::api` に `slack::interactions` のルートを追加します。

<!--
    ```rust
    use laravel::slack;
-->
    ```rust
    use laravel::slack;

<!--
    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```
-->
    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

<!--
2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
2. アプリ設定で **Interactivity & Shortcuts** を開き、**Interactivity** を有効にします。**Request URL** を `https://example.com/api/slack/interactions` などのルートURLに設定します。`slack::interactions` はHTTPでリクエストを受けるため、**Socket Mode** が有効なら、先に **Settings** で無効にしてください。
3. **Basic Information** の **Signing Secret** を `SLACK_SIGNING_SECRET` にコピーします。

<!-- Slack expects a response within three seconds, so `slack::interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to execute actions synchronously during the request. -->
Slackは3秒以内の応答を要求するため、`slack::interactions` は各アクションをキューへ入れ、直ちに応答します。[Run a queue worker](queues.md#running-the-worker) に従ってキューワーカーを起動するか、開発環境で `QUEUE_CONNECTION=sync` を設定し、リクエスト中に同期実行してください。

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` defining its async `handle` method. Actions are discovered automatically by Laravel as long as their module is declared in `src/lib.rs`, so you can define an action right alongside the notification that renders its button (for example, in `src/notifications/`), or group them into a dedicated `src/slack/` module as your application grows. -->
アクションは、非同期の `handle` メソッドを定義する `impl` に `#[slack::action]` を付けたシリアライズ可能な構造体です。モジュールが `src/lib.rs` に宣言されていればLaravelが自動検出するため、ボタンを描画する通知のそば（例として `src/notifications/`）に定義することも、アプリケーションの成長に合わせて専用の `src/slack/` モジュールへまとめることもできます。

<!-- For example, suppose your users table has nullable `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
たとえば、usersテーブルにnullableな `slack_id` と `is_admin` カラム、invoicesテーブルにnullableな `refunded_at` カラムがあるとします。このアクションは、管理者がボタンを押したときに請求を返金します。

```rust
use laravel::model::update;
use laravel::slack::{self, Interaction};
use serde::{Deserialize, Serialize};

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

        let message = slack::markdown!(
            "Invoice #{} refunded by {}",
            self.invoice_id,
            slack::mention(interaction.user_id()),
        );

        interaction.update(message).await
    }
}
```

<!-- Put the action in a button, and Slack sends it back with each click: -->
ボタンにアクションを設定すると、クリックのたびにSlackがそれを送り返します。

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle` は `self` を受け取り、必要に応じて `&Interaction`、`Inject<T>` サービス、`Section<T>` 設定セクションも受け取ります。戻り値は `()` または `laravel::Result<()>` です。

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージにはアクションのフィールドが保存されるため、IDだけにして残りは `handle` で読み込んでください。Slackが各リクエストに署名するためフィールドは改変できませんが、メッセージを見られる人は誰でもボタンを押せます。上の `Refund` のように、操作した人がそのアクションを実行する権限を持つか、`handle` で必ず確認してください。

<!-- Because actions run as [queued jobs](queues.md), `#[slack::action]` accepts the same options as [`#[job]`](queues.md#job-options), such as `queue`, `tries`, and a stable `name`: -->
アクションは [queued jobs](queues.md) として実行されるため、`#[slack::action]` は `queue`、`tries`、安定した `name` など、[`#[job]`](queues.md#job-options) と同じオプションを受け取ります。

```rust
#[slack::action(name = "refund", queue = "slack", tries = 3)]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        // ...
    }
}
```

> [!NOTE]
> ユーザーの `slack_id` を設定するには、多くのアプリはSlackの [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web APIメソッドでメールアドレスから検索してユーザーにキャッシュするか、OAuthでSlackアカウントを接続した際に保存します。メールアドレス検索には `users:read.email` Botスコープが必要です。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- You can add interactive menus inside an `actions` block or attach one beside a section's text with `Section::accessory`. -->
`actions` ブロック内にインタラクティブなメニューを追加したり、`Section::accessory` でセクションのテキスト横に配置したりできます。

<!-- A `Select` displays a dropdown of up to 100 custom options bound to actions of the same type, dispatching the chosen option's action when selected. For example, suppose your application defines a `SetPriority` action with an `incident_id` and a `Level` enum: -->
`Select` は、同じ型のアクションに結び付いた最大100個のカスタム選択肢をドロップダウンに表示し、選択された項目のアクションをディスパッチします。たとえば、`incident_id` と `Level` 列挙型を持つ `SetPriority` アクションがあるとします。

```rust
use laravel::slack::{Message, Select};

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });

Message::new("Incident #7 opened").actions([priority])
```

<!-- When you want a compact "⋯" button instead of a full dropdown, use `Overflow` with up to five options. It pairs naturally with `Section::accessory` for secondary actions: -->
完全なドロップダウンではなく小さな「⋯」ボタンにしたい場合は、最大5個の選択肢を持つ `Overflow` を使用します。補助的なアクションとして `Section::accessory` と組み合わせるのに適しています。

```rust
use laravel::slack::{Overflow, Section};

let menu = Overflow::new()
    .option(
        "Acknowledge",
        ManageIncident { incident_id: 7, action: IncidentAction::Acknowledge },
    )
    .option("Close", ManageIncident { incident_id: 7, action: IncidentAction::Close });

Section::new("Incident *#7*: API latency spike").accessory(menu)
```

<!-- To let someone pick from the workspace's users, use `UsersSelect` with the action to dispatch: -->
ワークスペースのユーザーから選んでもらうには、実行するアクションとともに `UsersSelect` を使用します。

```rust
use laravel::slack::{Message, UsersSelect};

Message::new("Incident #7 opened").actions([
    UsersSelect::new("Assign to...", AssignIncident { incident_id: 7 }),
])
```

<!-- Inside your action's `handle` method, call `interaction.selected_user()` to read the chosen user's Slack ID: -->
アクションの `handle` メソッド内で `interaction.selected_user()` を呼び出すと、選択されたユーザーのSlack IDを取得できます。

```rust
if let Some(slack_user_id) = interaction.selected_user() {
    // Assign the incident...
}
```

<!-- Similarly, `ConversationsSelect` lets someone pick a Slack channel or conversation from the workspace, and `interaction.selected_conversation()` returns the chosen conversation ID inside `handle`: -->
同様に `ConversationsSelect` はワークスペース内のSlackチャネルや会話を選択でき、`handle` 内の `interaction.selected_conversation()` が選択した会話IDを返します。

```rust
use laravel::slack::{ConversationsSelect, Message};

Message::new("Incident #7 opened").actions([
    ConversationsSelect::new("Forward to channel...", ForwardIncident { incident_id: 7 }),
])
```

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- `Interaction` responds through the response URL Slack includes with each interaction payload, so it does not require a bot token. -->
`Interaction` はSlackが各インタラクションのペイロードに含める応答URLを使って返答するため、Botトークンは不要です。

<!-- To send an ephemeral message visible only to the user who clicked the button or menu, call `reply`: -->
ボタンやメニューを操作したユーザーだけに見える一時的なメッセージを送るには、`reply` を呼び出します。

```rust
interaction.reply("Only admins can refund invoices.").await?;
```

<!-- To replace the original message containing the button or menu, call `update`. Both `reply` and `update` accept plain text, `slack::Markdown`, or a full `slack::Message` with blocks: -->
ボタンやメニューを含む元のメッセージを置き換えるには `update` を呼び出します。`reply` と `update` はどちらもプレーンテキスト、`slack::Markdown`、ブロック付きの完全な `slack::Message` を受け取ります。

```rust
use laravel::slack::{Message, Section};

interaction
    .update(
        Message::new("Invoice #42 refunded")
            .section(Section::new("Invoice *#42* has been refunded.")),
    )
    .await?;
```

<!-- To remove the original message altogether, call `delete`: -->
元のメッセージを完全に削除するには、`delete` を呼び出します。

```rust
interaction.delete().await?;
```

<!-- Slack permits up to five replies per interaction within 30 minutes; after that window, send a regular notification instead. -->
Slackでは1回のインタラクションにつき30分以内に最大5回返信できます。その時間を過ぎたら、通常の通知を送信してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, you can verify that Slack notifications are sent with the expected content without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages alongside other channels, and `message::<Slack>()` returns the built message: -->
テストでは実際のワークスペースへ投稿せずに、Slack通知が期待した内容で送られることを検証できます。[notification fake](notifications.md#testing) は他のチャネルとともにSlackメッセージも記録し、`message::<Slack>()` で構築されたメッセージを取得できます。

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

<!-- A message over [Slack's limits](#slacks-limits) fails the test, as it would fail a real send. To check the JSON that Slack receives, fake the [HTTP client](http-client.md#testing) instead, and read the body of the request to `slack.com/api/chat.postMessage`. -->
[Slack's limits](#slacks-limits) を超えるメッセージは、実際の送信と同様にテストでも失敗します。Slackが受け取るJSONを調べるには、[HTTP client](http-client.md#testing) をフェイクして `slack.com/api/chat.postMessage` へのリクエストボディを確認してください。
