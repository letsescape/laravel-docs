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
多くのチームはすでに Slack でデプロイ、支払い、アラートを確認しているため、何かが起きたことを伝えるには Slack が最適な場所であることがよくあります。Laravel は、セクション、フィールド、画像、ボタンを含む [Block Kit](https://docs.slack.dev/block-kit) メッセージとして、[notifications](notifications.md)を Slack に送信します。ボタンがクリックされたときにコードを実行することもできます。たとえば、支払いを報告するメッセージから請求書の返金処理を行えます。

<!-- Say your application has a `Team` model. This notification tells a team that their site was deployed: -->
アプリケーションに `Team` モデルがあるとします。この通知は、チームにサイトがデプロイされたことを伝えます。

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

<!-- You send it like any other notification, as in `notification::to(&team).send(deployed)`, once you've [set up a Slack app](#setting-up-a-slack-app) and given the team a [Slack route](#routing-notifications). -->
[set up a Slack app](#setting-up-a-slack-app)を済ませ、チームに [Slack route](#routing-notifications) を設定したら、`notification::to(&team).send(deployed)`にあるように、ほかの通知と同じ方法で送信できます。

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team: -->
Slack メッセージを送信する前に、Slack アプリを作成します。このアプリはメッセージを投稿するボットで、そのトークンを `SLACK_BOT_TOKEN` に設定します。チーム向けのアラートなどを自分のワークスペースに投稿するには、次の手順に従います。

<!--
1. Open [Your Apps](https://api.slack.com/apps), select **Create New App**, then **From scratch**. Name the app and pick your workspace.
2. Open **OAuth & Permissions**. Under **Bot Token Scopes**, add `chat:write`.
3. Select **Install to Workspace**, then **Allow**.
4. Copy the **Bot User OAuth Token**, which starts with `xoxb-`, into `SLACK_BOT_TOKEN`.
5. Invite the app to each channel it posts to, by typing `/invite @YourApp` in the channel.
-->
1. [Your Apps](https://api.slack.com/apps)を開き、**Create New App**、**From scratch** の順に選択します。アプリに名前を付け、ワークスペースを選びます。
2. **OAuth & Permissions** を開きます。**Bot Token Scopes** に `chat:write` を追加します。
3. **Install to Workspace**、**Allow** の順に選択します。
4. `xoxb-` で始まる **Bot User OAuth Token** を `SLACK_BOT_TOKEN` にコピーします。
5. アプリが投稿する各チャンネルで `/invite @YourApp` と入力して、そのチャンネルにアプリを招待します。

<!-- To post to any public channel without an invitation, add the `chat:write.public` scope too. Private channels always need the invitation. -->
招待なしで任意のパブリックチャンネルに投稿するには、`chat:write.public` スコープも追加します。プライベートチャンネルでは常に招待が必要です。

<!-- When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. An application that posts only to its customers' workspaces stores a token for each workspace instead, and may leave `SLACK_BOT_TOKEN` unset. See [Posting to your users' workspaces](#posting-to-your-users-workspaces). -->
メッセージにボタンやメニューがある場合は、[Receiving interactions](#receiving-interactions)で説明されているように、`SLACK_SIGNING_SECRET` も設定します。顧客のワークスペースにのみ投稿するアプリケーションでは、代わりにワークスペースごとにトークンを保存し、`SLACK_BOT_TOKEN` は未設定のままにしておくことができます。[Posting to your users' workspaces](#posting-to-your-users-workspaces)を参照してください。

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable implements `ReceivesSlack` to say where its Slack messages go. Say your teams table has a nullable `slack_channel_id` column: -->
通知対象は、Slackメッセージの送信先を指定するために`ReceivesSlack`を実装します。teamsテーブルにNULLを許容する`slack_channel_id`カラムがあるとします:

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
ここでチャンネルを選択していないチームの場合のように、`slack_route`が`None`を返すと、通知対象はSlackメッセージを受信しません。

<!-- `Route::channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**. -->
`Route::channel`は、`C0123ABCDEF`のようなチャンネルID、または`#ops`のような名前を受け取ります。誰かがチャンネル名を変更した後も機能するため、IDの使用を推奨します。チャンネルIDは、Slackのチャンネル詳細の最下部にあります。`U0123ABCDEF`のようなユーザーIDを指定すると、**App Home**の**Messages Tab**を有効にした後、そのユーザーとアプリとのダイレクトメッセージに投稿されます。

<!-- `Route::webhook(url)` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token. Each webhook posts to the one channel you chose when you created it. -->
`Route::webhook(url)`は代わりに[incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)に投稿し、トークンは必要ありません。各Webhookは、作成時に選択した1つのチャンネルに投稿します。

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification's `slack` method returns a `slack::Message`, which starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it instead of the blocks, so make it say what the blocks say: -->
通知の`slack`メソッドは`slack::Message`を返し、まずそのテキストを指定します。Slackはデスクトップ通知とモバイル通知にこのテキストを表示し、スクリーンリーダーはブロックの代わりにこのテキストを読み上げるため、ブロックと同じ内容を伝えるようにしてください:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slackは`&`、`<`、`>`をマークアップとして解釈します。たとえば、`<!channel>`はチャンネル全体に通知し、`<https://example.com|click>`はリンクになります。Laravelはメッセージに渡すすべての文字列でこれらの文字をエスケープするため、自分の名前を`<!channel>`にした顧客がチャンネル全体に通知することはできません。`*bold*`、`_italic_`、`` `code` ``など、Slackのその他の書式設定は文字列内でも引き続き機能します。

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
メンション、リンク、日付を送信するには、`slack::Markdown`を構築します。Laravelはこれをそのまま送信します:

<!--
| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!`, with each argument escaped unless it's `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself, such as `<!here>` |
-->
| 関数 | 戻り値 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!` のように書式設定された Markdown。各引数は、`Markdown` でない限りエスケープされます |
| `slack::mention(user_id)` | `<@U0123ABCDEF>` のようにユーザーに通知するメンション |
| `slack::link(url, label)` | ラベルがエスケープされたリンク |
| `slack::date(timestamp)` | 各閲覧者のタイムゾーンで表示される日時 |
| `Markdown::raw(markup)` | `<!here>` など、自分で記述するマークアップ |

<!-- Combine them with `markdown!`: -->
`markdown!`で組み合わせます:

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
ユーザーが書いたテキストを`Markdown::raw`に渡してはいけません。

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- Each of `Message`'s block methods adds a block below the ones before it: -->
`Message`の各ブロックメソッドは、それまでのブロックの下にブロックを追加します:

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

<!--
| Method | Adds |
| --- | --- |
| `header(text)` | Large, bold, plain text |
| `section(section)` | A `Section`, or text for one |
| `divider()` | A line between blocks |
| `image(url, alt_text)` | An image |
| `actions(elements)` | Buttons and menus side by side |
| `context(elements)` | Small text and images |
| `block(block)` | Any block, including a `serde_json::Value` for blocks without a builder, such as `rich_text` |
-->
| メソッド | 追加する内容 |
| --- | --- |
| `header(text)` | 大きな太字のプレーンテキスト |
| `section(section)` | `Section`、またはそのテキスト |
| `divider()` | ブロック間の区切り線 |
| `image(url, alt_text)` | 画像 |
| `actions(elements)` | ボタンとメニューを横並びで追加 |
| `context(elements)` | 小さなテキストと画像 |
| `block(block)` | 任意のブロック。`rich_text` など、ビルダーのないブロック用の `serde_json::Value` も含む |

<!-- A `Section` holds markdown text, up to ten fields in two columns, and an accessory beside them: a button, a menu, or an image. `actions` and `context` take an array of one kind of element. To mix kinds, pass a tuple, as in `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`. -->
`Section`には、Markdownテキスト、2列に配置される最大10個のフィールド、およびその横に配置されるアクセサリ（ボタン、メニュー、画像）を格納できます。`actions`と`context`は、同じ種類の要素からなる配列を受け取ります。異なる種類を混在させるには、`.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`のようにタプルを渡します。

<!-- `Button::link(label, url)` opens a URL, and `Button::action(label, action)` runs [your code](#writing-actions). `primary()` shows a button in green and `danger()` in red. `confirm("Refund $1,200?")` asks before the click counts. -->
`Button::link(label, url)`はURLを開き、`Button::action(label, action)`は[your code](#writing-actions)を実行します。`primary()`はボタンを緑色で、`danger()`は赤色で表示します。`confirm("Refund $1,200?")`は、クリックが有効になる前に確認を求めます。

<!-- To preview a message while you design it, print `message.builder_url()`. It links to Slack's Block Kit Builder with the message's blocks. -->
メッセージを作成しながらプレビューするには、`message.builder_url()`を出力します。これは、メッセージのブロックを含むSlackのBlock Kit Builderへのリンクです。

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- A message has a few options besides its blocks. `thread(ts)` replies in the thread of the message with that timestamp, and `reply_broadcast()` shows the reply in the channel too. `unfurl_links(false)` and `unfurl_media(false)` turn off Slack's previews of links and media. -->
メッセージには、ブロック以外にもいくつかのオプションがあります。`thread(ts)`は、そのタイムスタンプを持つメッセージのスレッドに返信し、`reply_broadcast()`はその返信をチャンネルにも表示します。`unfurl_links(false)`と`unfurl_media(false)`は、Slackによるリンクとメディアのプレビューを無効にします。

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them. -->
ロケットのアイコンを使った「Deploy bot」など、別の名前やアイコンで投稿するには、`username(name)`、`icon_emoji(":rocket:")`、または`icon_url(url)`を呼び出します。これらには`chat:write.customize`スコープが必要で、Webhookでは無視されます。

<a name="slacks-limits"></a>
<!-- ### Slack's limits -->
### Slack's limits

<!-- Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits before it sends anything, so a message over a limit fails in your tests rather than only in production. The error names the block: -->
Slackは、メッセージあたり50ブロック、セクションのテキスト3,000文字、ボタンのラベル75文字など、Block Kitの制限を超えるメッセージを拒否します。Laravelは、何かを送信する前に各メッセージがこれらの制限内に収まっているかを確認するため、制限を超えるメッセージは本番環境で初めて失敗するのではなく、テストで失敗します。エラーには該当するブロックが示されます。

```text
the Slack message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. -->
Slackが別の理由でメッセージを拒否した場合、送信は`channel_not_found`や`not_in_channel`などのSlackのエラーで失敗します。

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**返金**ボタン付きの支払い通知や、優先度を設定するメニュー付きのインシデントなど、応答を求めるメッセージもあります。誰かがボタンをクリックしたり、メニューから項目を選択したりすると、Slackはアプリケーションにリクエストを送信します。LaravelはSlackがリクエストに署名したことを確認してから、ボタンのアクションを実行します。このアクションでは、メッセージを更新したり、クリックした人に返信したりできます。

<a name="receiving-interactions"></a>
<!-- ### Receiving interactions -->
### Receiving interactions

<!--
1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL, such as `https://example.com/api/slack/interactions`. If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. `slack::interactions` 用のルートを `routes::api` に追加します。ここで定義するルートでは CSRF 保護がスキップされます。

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. アプリの設定で **Interactivity & Shortcuts** を開き、**Interactivity** をオンにします。**Request URL** に、`https://example.com/api/slack/interactions` などのルートの URL を設定します。**Socket Mode** が有効な場合は、まず **Settings** でオフにしてください。`slack::interactions` は HTTP 経由でリクエストを受信するためです。
3. **Basic Information** の **Signing Secret** を `SLACK_SIGNING_SECRET` にコピーします。

<!-- Slack waits only three seconds for an answer, so `slack::interactions` queues each action and answers straight away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request. -->
Slack が応答を待つのは 3 秒間だけなので、`slack::interactions` は各アクションをキューに入れ、すぐに応答します。[Run a queue worker](queues.md#running-the-worker)か、開発時には `QUEUE_CONNECTION=sync` を設定してください。この設定では、リクエストの処理中に各アクションが実行されます。

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` that holds its async `handle` method. Say your users table has a nullable `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
アクションはシリアライズ可能な構造体で、非同期の `handle` メソッドを含む `impl` に `#[slack::action]` を付けます。users テーブルに null 許容の `slack_id` カラムと `is_admin` カラムがあり、invoices テーブルに null 許容の `refunded_at` カラムがあるとします。このアクションは、管理者がボタンをクリックすると請求書の返金を行います。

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

<!-- Put the action in a button, and Slack sends it back with each click: -->
アクションをボタンに設定すると、クリックされるたびに Slack がそのアクションを送り返します。

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle` は `self` を受け取り、必要に応じて `&Interaction`、`Inject<T>` サービス、`Section<T>` 設定セクションも受け取ります。戻り値は `()` または `laravel::Result<()>` です。

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
メッセージにはアクションのフィールドが保存されるため、フィールドは ID だけにし、残りは `handle` で読み込んでください。Slack が各リクエストに署名するため、誰もフィールドを変更できませんが、メッセージを見られる人なら誰でもボタンをクリックできます。上記の `Refund` と同様に、クリックした人にそのアクションの処理を実行する権限があることを、必ず `handle` で確認してください。

<!-- The action runs as a [queued job](queues.md), so `#[slack::action(..)]` takes the same options as [`#[job]`](queues.md#job-options), such as `queue = "slack"` and `tries = 3`. Slack sends the action's name back with each click, and the name defaults to the type's path. Before you move or rename an action, give it its old path with `name = ".."`. Otherwise the buttons in messages you've already sent stop working. -->
アクションは [queued job](queues.md) として実行されるため、`#[slack::action(..)]` は `queue = "slack"` や `tries = 3` など、[`#[job]`](queues.md#job-options) と同じオプションを受け取ります。Slack はクリックされるたびにアクションの名前を送り返します。この名前のデフォルトは型のパスです。アクションを移動したり名前を変更したりする前に、`name = ".."` で元のパスを指定してください。そうしないと、すでに送信したメッセージ内のボタンが機能しなくなります。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- A `Select` lists options, each with an action of the same type, and picking an option runs its action. Say your application has a `SetPriority` action, written like `Refund`, whose fields are an `incident_id` and a `level` from your own `Level` enum: -->
`Select` は選択肢を一覧表示します。各選択肢には同じ型のアクションが設定されており、選択肢を選ぶとそのアクションが実行されます。アプリケーションに、`Refund` と同様に記述された `SetPriority` アクションがあり、そのフィールドが `incident_id` と、独自の `Level` 列挙型の `level` であるとします。

```rust
use laravel::slack::Select;

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });
```

<!--
| Element | Shows | The action reads |
| --- | --- | --- |
| `Select::new(placeholder)` | A menu of your options, up to 100 | The picked option's action |
| `Overflow::new()` | A "⋯" button that opens up to five options | The picked option's action |
| `UsersSelect::new(placeholder, action)` | A menu of the workspace's users | `interaction.selected_user()` |
| `ConversationsSelect::new(placeholder, action)` | A menu of channels and conversations | `interaction.selected_conversation()` |
-->
| 要素 | 表示内容 | アクションが読み取る値 |
| --- | --- | --- |
| `Select::new(placeholder)` | 指定した選択肢を最大100まで表示するメニュー | 選択された選択肢のアクション |
| `Overflow::new()` | 最大5つの選択肢を開く「⋯」ボタン | 選択された項目のアクション |
| `UsersSelect::new(placeholder, action)` | ワークスペースのユーザーのメニュー | `interaction.selected_user()` |
| `ConversationsSelect::new(placeholder, action)` | チャンネルと会話のメニュー | `interaction.selected_conversation()` |

<!-- Put menus in `actions`, or beside a section's text with `accessory`. -->
メニューは `actions` に配置するか、`accessory` を使ってセクションのテキストの横に配置します。

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- `Interaction` replies through a URL that Slack sends with each click, so it needs no token: -->
`Interaction` はクリックのたびに Slack が送信する URL を通じて返信するため、トークンは不要です:

<!--
| Method | Does |
| --- | --- |
| `reply(message)` | Posts a message that only the person who clicked can see |
| `update(message)` | Replaces the message that holds the button or menu |
| `delete()` | Deletes the message that holds the button or menu |
-->
| メソッド | 動作 |
| --- | --- |
| `reply(message)` | クリックした本人だけが閲覧できるメッセージを投稿します |
| `update(message)` | ボタンまたはメニューを含むメッセージを置き換えます |
| `delete()` | ボタンまたはメニューを含むメッセージを削除する |

<!-- `reply` and `update` take a `slack::Message` or text. Slack accepts up to five replies to a click, within 30 minutes of it. To post after that, send a notification. -->
`reply` と `update` は、`slack::Message` またはテキストを受け取ります。Slack は、クリックから 30 分以内であれば、そのクリックに対して最大5件の返信を受け付けます。それ以降に投稿するには、通知を送信してください。

<a name="posting-to-your-users-workspaces"></a>
<!-- ## Posting to your users' workspaces -->
## Posting to your users' workspaces

<!-- A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
各チームのチャンネルにデプロイメッセージを送るなど、顧客に通知するプラットフォームでは、各顧客のワークスペースにアプリを追加する必要があります。各顧客は Slack の OAuth フローを通じてアプリを追加し、このフローによって、アプリケーションはその顧客のワークスペース用のボットトークンを取得します。

<a name="distributing-your-app"></a>
<!-- ### Distributing your app -->
### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.
-->
1. アプリの設定で **OAuth & Permissions** を開きます。**Redirect URLs** に、`https://example.com/slack/callback` などのコールバック URL を追加します。この URL は HTTPS を使用する必要があります。
2. `chat:write` や `incoming-webhook` など、アプリに必要なボットトークンのスコープを追加します。`incoming-webhook` を使用すると、アプリを追加する人が Slack の同意画面でチャンネルを選択します。
3. **Manage Distribution** を開き、公開配布を有効にします。これにより、Slack Marketplace に掲載しなくても、他のワークスペースでアプリを追加できるようになります。
4. **Basic Information** の **Client ID** と **Client Secret** を、`SLACK_CLIENT_ID` と `SLACK_CLIENT_SECRET` にコピーします。

<!-- Your application reads them through a [config section](configuration.md#your-own-config-sections) of your own: -->
アプリケーションは、独自の [config section](configuration.md#your-own-config-sections) を通じてこれらを読み取ります。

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
<!-- ### Adding the app to a workspace -->
### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team. -->
アプリの追加には2つのハンドラーを使用します。1つは顧客を Slack に送り、もう1つは Slack が顧客を戻す先になります。最初のハンドラーはランダムな `state` をセッションに保存し、2つ目のハンドラーはそれを検証します。これにより、別のサイトが自身のワークスペースを顧客のチームに接続できないようにします。

<!-- Say each user belongs to a team through a `team_id` column, and your teams table has nullable `slack_channel_id` and `slack_bot_token` columns. The callback stores the channel the customer picked and the bot token, encrypted: -->
各ユーザーが `team_id` カラムを通じてチームに所属し、teams テーブルに null を許容する `slack_channel_id` と `slack_bot_token` カラムがあるとします。コールバックは、顧客が選択したチャンネルと、暗号化したボットトークンを保存します。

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

<!-- When the customer cancels, Slack sends them back with an `error` query parameter instead of a `code`, so the callback responds with a `400`. -->
顧客がキャンセルすると、Slack は `code` の代わりに `error` クエリパラメーターを付けて顧客を戻すため、コールバックは `400` を返します。

<!-- Register both handlers in `routes::web`, which provides the session, for signed-in users. Say the handlers live in `http::handlers::slack_app`: -->
ログイン済みのユーザー向けに、セッションを提供する `routes::web` に両方のハンドラーを登録します。ハンドラーが `http::handlers::slack_app` にあるとします。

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
次に、チームの設定ページにある **Add to Slack** ボタンから最初のルートにリンクします。

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- ### Routing to an installation -->
### Routing to an installation

<!-- Route each team's notifications with its own token. `Route::token` replaces `SLACK_BOT_TOKEN` for that route: -->
各チームの通知を、そのチーム固有のトークンを使ってルーティングします。そのルートでは、`Route::token` が `SLACK_BOT_TOKEN` を置き換えます。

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

<!-- Teams often want their messages in another channel later, such as one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
チームは後から、設定ページで選択したチャンネルなど、別のチャンネルにメッセージを送りたくなることがよくあります。その場合は、そのチャンネルの ID を `slack_channel_id` に保存し、`/invite @YourApp` を使ってアプリをチャンネルに招待するようチームに依頼します。アプリに `chat:write.public` スコープがある場合、パブリックチャンネルへの招待は不要です。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You'll want to check that the right teams hear about the right events without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages with the rest of each notification, and `message::<Slack>()` returns the message that was built: -->
実際のワークスペースに投稿せずに、適切なチームに適切なイベントが通知されることを確認したいでしょう。[notification fake](notifications.md#testing) は各通知の他の内容とともに Slack メッセージを記録し、`message::<Slack>()` は構築されたメッセージを返します。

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
[Slack's limits](#slacks-limits) を超えるメッセージは、実際の送信でも失敗するのと同様に、テストに失敗します。Slack が受け取る JSON を確認するには、代わりに [HTTP client](http-client.md#testing) をフェイクに置き換え、`slack.com/api/chat.postMessage` へのリクエストの本文を読み取ります。
