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
많은 팀이 이미 Slack에서 배포, 결제, 경고를 확인하므로, 어떤 일이 발생했음을 알리기에 Slack이 가장 적합한 곳인 경우가 많습니다. Laravel은 섹션, 필드, 이미지, 버튼이 포함된 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 [notifications](notifications.md)을 Slack에 보냅니다. 버튼을 클릭하면 코드가 실행되도록 할 수도 있습니다. 예를 들어 결제를 알리는 메시지에서 청구서를 환불할 수 있습니다.

<!-- Say your application has a `Team` model. This notification tells a team that their site was deployed: -->
애플리케이션에 `Team` 모델이 있다고 가정해 보겠습니다. 이 알림은 팀에 해당 사이트가 배포되었음을 알립니다:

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
[set up a Slack app](#setting-up-a-slack-app) 작업을 완료하고 팀에 [Slack route](#routing-notifications)을 지정하면, `notification::to(&team).send(deployed)`에서처럼 다른 알림과 동일하게 보낼 수 있습니다.

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace, such as alerts for your team: -->
Slack 메시지를 보내기 전에 Slack 앱을 만드세요. 이 앱은 메시지를 게시하는 봇이며, 앱의 토큰은 `SLACK_BOT_TOKEN`에 설정합니다. 팀을 위한 경고 등 자신의 워크스페이스에 메시지를 게시하려면 다음과 같이 하세요:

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
초대 없이 모든 공개 채널에 메시지를 게시하려면 `chat:write.public` 범위도 추가하세요. 비공개 채널에는 항상 초대가 필요합니다.

<!-- When your messages have buttons or menus, you'll also set `SLACK_SIGNING_SECRET`, as [Receiving interactions](#receiving-interactions) describes. An application that posts only to its customers' workspaces stores a token for each workspace instead, and may leave `SLACK_BOT_TOKEN` unset. See [Posting to your users' workspaces](#posting-to-your-users-workspaces). -->
메시지에 버튼이나 메뉴가 있으면 [Receiving interactions](#receiving-interactions)의 설명에 따라 `SLACK_SIGNING_SECRET`도 설정해야 합니다. 고객의 워크스페이스에만 메시지를 게시하는 애플리케이션은 대신 워크스페이스마다 토큰을 저장하며, `SLACK_BOT_TOKEN`을 설정하지 않아도 됩니다. [Posting to your users' workspaces](#posting-to-your-users-workspaces)을 참조하세요.

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- A notifiable implements `ReceivesSlack` to say where its Slack messages go. Say your teams table has a nullable `slack_channel_id` column: -->
알림 수신 대상은 `ReceivesSlack`를 구현하여 Slack 메시지를 받을 위치를 지정합니다. teams 테이블에 null을 허용하는 `slack_channel_id` 열이 있다고 가정해 보겠습니다:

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
여기에서 채널을 선택하지 않은 팀의 경우처럼 `slack_route`가 `None`을 반환하면 알림 수신 대상은 Slack 메시지를 받지 않습니다.

<!-- `Route::channel` takes a channel ID, such as `C0123ABCDEF`, or a name, such as `#ops`. Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. A user ID, such as `U0123ABCDEF`, posts to the user's direct messages with your app, once you turn on the **Messages Tab** under **App Home**. -->
`Route::channel`는 `C0123ABCDEF` 같은 채널 ID나 `#ops` 같은 이름을 받습니다. 누군가 채널 이름을 바꿔도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack의 채널 세부 정보 하단에서 찾을 수 있습니다. **앱 홈**에서 **메시지 탭**을 켜면 `U0123ABCDEF` 같은 사용자 ID로 앱과 해당 사용자 간의 다이렉트 메시지에 게시할 수 있습니다.

<!-- `Route::webhook(url)` posts to an [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead, which needs no token. Each webhook posts to the one channel you chose when you created it. -->
`Route::webhook(url)`는 대신 토큰이 필요 없는 [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)에 게시합니다. 각 웹훅은 생성할 때 선택한 하나의 채널에 게시합니다.

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification's `slack` method returns a `slack::Message`, which starts with its text. Slack shows the text in desktop and mobile notifications, and screen readers read it instead of the blocks, so make it say what the blocks say: -->
알림의 `slack` 메서드는 텍스트로 시작하는 `slack::Message`를 반환합니다. Slack은 이 텍스트를 데스크톱 및 모바일 알림에 표시하고, 화면 읽기 프로그램은 블록 대신 이 텍스트를 읽으므로 블록과 같은 내용을 담도록 작성하세요:

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, such as `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`를 마크업으로 해석합니다. 예를 들어 `<!channel>`는 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. Laravel은 메시지에 전달하는 모든 문자열에서 이러한 문자를 이스케이프하므로, 자신의 이름을 `<!channel>`로 설정한 고객이 채널 전체에 알림을 보낼 수 없습니다. `*bold*`, `_italic_`, `` `code` `` 같은 Slack의 다른 서식은 문자열에서도 계속 작동합니다.

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
멘션, 링크, 날짜를 보내려면 `slack::Markdown`를 구성하세요. Laravel은 이를 그대로 전송합니다:

<!--
| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!`, with each argument escaped unless it's `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user, as in `<@U0123ABCDEF>` |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself, such as `<!here>` |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!` 형식의 Markdown으로, 각 인수가 `Markdown`인 경우를 제외하고 이스케이프 처리됨 |
| `slack::mention(user_id)` | `<@U0123ABCDEF>`처럼 사용자에게 알림을 보내는 멘션 |
| `slack::link(url, label)` | 레이블이 이스케이프된 링크 |
| `slack::date(timestamp)` | 각 독자에게 자신의 시간대로 표시되는 날짜와 시간 |
| `Markdown::raw(markup)` | `<!here>`처럼 직접 작성한 마크업 |

<!-- Combine them with `markdown!`: -->
`markdown!`를 사용해 조합하세요:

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
사용자가 작성한 텍스트를 `Markdown::raw`에 절대 전달하지 마세요.

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- Each of `Message`'s block methods adds a block below the ones before it: -->
`Message`의 각 블록 메서드는 앞서 추가된 블록 아래에 블록을 추가합니다:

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
| 메서드 | 추가하는 요소 |
| --- | --- |
| `header(text)` | 크고 굵은 일반 텍스트 |
| `section(section)` | `Section` 또는 이를 위한 텍스트 |
| `divider()` | 블록 사이의 구분선 |
| `image(url, alt_text)` | 이미지 |
| `actions(elements)` | 나란히 배치된 버튼과 메뉴 |
| `context(elements)` | 작은 텍스트와 이미지 |
| `block(block)` | `rich_text`처럼 빌더가 없는 블록을 위한 `serde_json::Value`를 포함한 모든 블록 |

<!-- A `Section` holds markdown text, up to ten fields in two columns, and an accessory beside them: a button, a menu, or an image. `actions` and `context` take an array of one kind of element. To mix kinds, pass a tuple, as in `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`. -->
`Section`에는 마크다운 텍스트, 두 열로 배치된 최대 열 개의 필드, 그리고 그 옆에 버튼, 메뉴 또는 이미지 같은 보조 요소가 들어갑니다. `actions`과 `context`는 한 종류의 요소로 이루어진 배열을 받습니다. 여러 종류를 섞으려면 `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`처럼 튜플을 전달하세요.

<!-- `Button::link(label, url)` opens a URL, and `Button::action(label, action)` runs [your code](#writing-actions). `primary()` shows a button in green and `danger()` in red. `confirm("Refund $1,200?")` asks before the click counts. -->
`Button::link(label, url)`는 URL을 열고, `Button::action(label, action)`는 [your code](#writing-actions)를 실행합니다. `primary()`는 버튼을 녹색으로, `danger()`는 빨간색으로 표시합니다. `confirm("Refund $1,200?")`는 클릭이 유효한 것으로 처리되기 전에 확인을 요청합니다.

<!-- To preview a message while you design it, print `message.builder_url()`. It links to Slack's Block Kit Builder with the message's blocks. -->
메시지를 디자인하면서 미리 보려면 `message.builder_url()`를 출력하세요. 메시지의 블록이 포함된 Slack의 Block Kit Builder로 연결됩니다.

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- A message has a few options besides its blocks. `thread(ts)` replies in the thread of the message with that timestamp, and `reply_broadcast()` shows the reply in the channel too. `unfurl_links(false)` and `unfurl_media(false)` turn off Slack's previews of links and media. -->
메시지에는 블록 외에도 몇 가지 옵션이 있습니다. `thread(ts)`는 해당 타임스탬프를 가진 메시지의 스레드에 답글을 달고, `reply_broadcast()`는 답글을 채널에도 표시합니다. `unfurl_links(false)`와 `unfurl_media(false)`는 Slack의 링크 및 미디어 미리보기를 끕니다.

<!-- To post under another name or icon, such as a "Deploy bot" with a rocket, call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them. -->
로켓 아이콘을 사용하는 "배포 봇"처럼 다른 이름이나 아이콘으로 게시하려면 `username(name)`, `icon_emoji(":rocket:")` 또는 `icon_url(url)`를 호출하세요. 이 기능에는 `chat:write.customize` 범위가 필요하며, 웹훅은 이를 무시합니다.

<a name="slacks-limits"></a>
<!-- ### Slack's limits -->
### Slack's limits

<!-- Slack refuses messages over its Block Kit limits, such as 50 blocks a message, 3,000 characters of section text, and 75 characters in a button's label. Laravel checks each message against these limits before it sends anything, so a message over a limit fails in your tests rather than only in production. The error names the block: -->
Slack은 메시지당 블록 50개, 섹션 텍스트 3,000자, 버튼 레이블 75자 같은 Block Kit 제한을 초과하는 메시지를 거부합니다. Laravel은 무엇이든 전송하기 전에 각 메시지가 이러한 제한을 준수하는지 확인하므로, 제한을 초과하는 메시지는 프로덕션에서만 실패하는 대신 테스트에서 실패합니다. 오류에는 해당 블록이 명시됩니다:

```text
the Slack message can't be sent: block 3 (section): text has 3,214 characters; Slack allows 3,000
```

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, such as `channel_not_found` or `not_in_channel`. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel` 같은 Slack 오류와 함께 전송이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**환불** 버튼이 있는 결제 알림이나 우선순위를 설정하는 메뉴가 있는 인시던트처럼 응답을 요청하는 메시지도 있습니다. 누군가 버튼을 클릭하거나 메뉴에서 항목을 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack이 요청에 서명했는지 확인한 다음 버튼의 액션을 실행합니다. 이 액션은 메시지를 업데이트하거나 클릭한 사람에게 답글을 보낼 수 있습니다.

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
1. CSRF 보호를 건너뛰는 라우트가 정의된 `routes::api`에 `slack::interactions`용 라우트를 추가합니다:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켭니다. **Request URL**을 `https://example.com/api/slack/interactions`와 같은 라우트 URL로 설정합니다. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끕니다. `slack::interactions`는 HTTP로 요청을 받기 때문입니다.
3. **Basic Information**의 **Signing Secret**을 `SLACK_SIGNING_SECRET`에 복사합니다.

<!-- Slack waits only three seconds for an answer, so `slack::interactions` queues each action and answers straight away. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development, which runs each action during the request. -->
Slack은 응답을 3초만 기다리므로 `slack::interactions`는 각 액션을 큐에 넣고 즉시 응답합니다. [Run a queue worker](queues.md#running-the-worker)하거나, 개발 환경에서 `QUEUE_CONNECTION=sync`를 설정하면 요청 처리 중에 각 액션이 실행됩니다.

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` that holds its async `handle` method. Say your users table has a nullable `slack_id` column and an `is_admin` column, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
액션은 비동기 `handle` 메서드가 포함된 `impl`에 `#[slack::action]`를 적용한 직렬화 가능한 구조체입니다. users 테이블에 null을 허용하는 `slack_id` 열과 `is_admin` 열이 있고, invoices 테이블에 null을 허용하는 `refunded_at` 열이 있다고 가정해 보겠습니다. 이 액션은 관리자가 버튼을 클릭하면 청구서를 환불합니다:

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
버튼에 액션을 넣으면 Slack이 클릭할 때마다 해당 액션을 다시 전송합니다:

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle`는 `self`를 받으며, 선택적으로 `&Interaction`, `Inject<T>` 서비스, `Section<T>` 설정 섹션도 받습니다. 반환값은 `()` 또는 `laravel::Result<()>`입니다.

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지에는 액션의 필드가 저장되므로 필드에는 ID만 두고 나머지는 `handle`에서 불러오세요. Slack이 각 요청에 서명하므로 누구도 필드를 변경할 수 없지만, 메시지를 볼 수 있는 사람은 누구나 버튼을 클릭할 수 있습니다. 위의 `Refund`처럼, 클릭한 사람에게 액션이 수행하는 작업을 실행할 권한이 있는지 `handle`에서 항상 확인하세요.

<!-- The action runs as a [queued job](queues.md), so `#[slack::action(..)]` takes the same options as [`#[job]`](queues.md#job-options), such as `queue = "slack"` and `tries = 3`. Slack sends the action's name back with each click, and the name defaults to the type's path. Before you move or rename an action, give it its old path with `name = ".."`. Otherwise the buttons in messages you've already sent stop working. -->
액션은 [queued job](queues.md)으로 실행되므로 `#[slack::action(..)]`는 `queue = "slack"` 및 `tries = 3` 등 [`#[job]`](queues.md#job-options)와 동일한 옵션을 받습니다. Slack은 클릭할 때마다 액션 이름을 다시 전송하며, 이름의 기본값은 타입의 경로입니다. 액션을 옮기거나 이름을 바꾸기 전에 `name = ".."`로 기존 경로를 지정하세요. 그렇지 않으면 이미 보낸 메시지의 버튼이 작동하지 않게 됩니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- A `Select` lists options, each with an action of the same type, and picking an option runs its action. Say your application has a `SetPriority` action, written like `Refund`, whose fields are an `incident_id` and a `level` from your own `Level` enum: -->
`Select`는 각각 동일한 타입의 액션이 연결된 옵션을 나열하며, 옵션을 선택하면 해당 액션이 실행됩니다. 애플리케이션에 `Refund`처럼 작성된 `SetPriority` 액션이 있고, 이 액션의 필드가 `incident_id`와 직접 정의한 `Level` 열거형의 `level`라고 가정해 보겠습니다:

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
| 요소 | 표시 내용 | 액션이 읽는 값 |
| --- | --- | --- |
| `Select::new(placeholder)` | 지정한 옵션을 최대 100까지 표시하는 메뉴 | 선택한 옵션의 액션 |
| `Overflow::new()` | 최대 5개의 옵션을 여는 "⋯" 버튼 | 선택한 옵션의 액션 |
| `UsersSelect::new(placeholder, action)` | 워크스페이스의 사용자 메뉴 | `interaction.selected_user()` |
| `ConversationsSelect::new(placeholder, action)` | 채널 및 대화 메뉴 | `interaction.selected_conversation()` |

<!-- Put menus in `actions`, or beside a section's text with `accessory`. -->
메뉴를 `actions`에 넣거나, `accessory`을 사용해 섹션의 텍스트 옆에 배치하세요.

<a name="replying-to-the-user"></a>
<!-- ### Replying to the user -->
### Replying to the user

<!-- `Interaction` replies through a URL that Slack sends with each click, so it needs no token: -->
`Interaction`은 클릭할 때마다 Slack이 보내는 URL을 통해 응답하므로 토큰이 필요하지 않습니다:

<!--
| Method | Does |
| --- | --- |
| `reply(message)` | Posts a message that only the person who clicked can see |
| `update(message)` | Replaces the message that holds the button or menu |
| `delete()` | Deletes the message that holds the button or menu |
-->
| 메서드 | 기능 |
| --- | --- |
| `reply(message)` | 클릭한 사람만 볼 수 있는 메시지를 게시합니다 |
| `update(message)` | 버튼이나 메뉴가 포함된 메시지를 교체합니다 |
| `delete()` | 버튼이나 메뉴가 포함된 메시지를 삭제합니다 |

<!-- `reply` and `update` take a `slack::Message` or text. Slack accepts up to five replies to a click, within 30 minutes of it. To post after that, send a notification. -->
`reply` 및 `update`은 `slack::Message` 또는 텍스트를 받습니다. Slack은 클릭 후 30분 이내에 해당 클릭에 대한 응답을 최대 5개까지 허용합니다. 그 이후에 게시하려면 알림을 보내세요.

<a name="posting-to-your-users-workspaces"></a>
<!-- ## Posting to your users' workspaces -->
## Posting to your users' workspaces

<!-- A platform that notifies its customers, such as with deployment messages in each team's channel, needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
각 팀의 채널에 배포 메시지를 보내는 등 고객에게 알림을 보내는 플랫폼은 각 고객의 워크스페이스에 앱이 있어야 합니다. 각 고객은 Slack의 OAuth 흐름을 통해 앱을 추가하며, 이 과정에서 애플리케이션은 해당 고객의 워크스페이스용 봇 토큰을 받습니다.

<a name="distributing-your-app"></a>
<!-- ### Distributing your app -->
### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL, such as `https://example.com/slack/callback`. It must use HTTPS.
2. Add the bot token scopes your app needs, such as `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information** into `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`.
-->
1. 앱 설정에서 **OAuth & Permissions**를 여세요. **Redirect URLs** 아래에 `https://example.com/slack/callback`과 같은 콜백 URL을 추가하세요. HTTPS를 사용해야 합니다.
2. `chat:write` 및 `incoming-webhook`처럼 앱에 필요한 봇 토큰 범위를 추가하세요. `incoming-webhook`를 사용하면 앱을 추가하는 사람이 Slack의 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화하세요. 그러면 Slack Marketplace에 등록하지 않아도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**에서 **Client ID**와 **Client Secret**을 복사하여 `SLACK_CLIENT_ID` 및 `SLACK_CLIENT_SECRET`에 넣으세요.

<!-- Your application reads them through a [config section](configuration.md#your-own-config-sections) of your own: -->
애플리케이션은 직접 정의한 [config section](configuration.md#your-own-config-sections)을 통해 이 값을 읽습니다:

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
두 핸들러가 앱을 추가합니다. 하나는 고객을 Slack으로 보내고, 다른 하나는 Slack이 돌려보낸 고객을 받습니다. 첫 번째 핸들러는 세션에 무작위 `state`를 저장하고, 두 번째 핸들러는 이를 확인하여 다른 사이트가 자신의 워크스페이스를 고객의 팀에 연결할 수 없도록 합니다.

<!-- Say each user belongs to a team through a `team_id` column, and your teams table has nullable `slack_channel_id` and `slack_bot_token` columns. The callback stores the channel the customer picked and the bot token, encrypted: -->
각 사용자가 `team_id` 열을 통해 팀에 속하고, teams 테이블에 null을 허용하는 `slack_channel_id` 및 `slack_bot_token` 열이 있다고 가정해 보겠습니다. 콜백은 고객이 선택한 채널과 봇 토큰을 암호화하여 저장합니다:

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
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 매개변수와 함께 고객을 돌려보내므로, 콜백은 `400`로 응답합니다.

<!-- Register both handlers in `routes::web`, which provides the session, for signed-in users. Say the handlers live in `http::handlers::slack_app`: -->
로그인한 사용자를 위해 세션을 제공하는 `routes::web`에 두 핸들러를 모두 등록하세요. 핸들러가 `http::handlers::slack_app`에 있다고 가정해 보겠습니다:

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
그런 다음 팀 설정 페이지의 **Slack에 추가** 버튼을 첫 번째 라우트에 연결하세요:

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- ### Routing to an installation -->
### Routing to an installation

<!-- Route each team's notifications with its own token. `Route::token` replaces `SLACK_BOT_TOKEN` for that route: -->
각 팀의 알림을 해당 팀의 토큰으로 라우팅하세요. 해당 라우트에서는 `Route::token`이 `SLACK_BOT_TOKEN`을 대체합니다:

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
팀은 나중에 설정 페이지에서 선택한 채널과 같은 다른 채널에서 메시지를 받고 싶어 하는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp`을 사용해 앱을 채널로 초대해 달라고 요청하세요. 앱에 `chat:write.public` 범위가 있으면 공개 채널에는 초대가 필요하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- You'll want to check that the right teams hear about the right events without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages with the rest of each notification, and `message::<Slack>()` returns the message that was built: -->
실제 워크스페이스에 게시하지 않고도 올바른 팀에 올바른 이벤트가 전달되는지 확인하고 싶을 것입니다. [notification fake](notifications.md#testing)은 각 알림의 나머지 내용과 함께 Slack 메시지를 기록하고, `message::<Slack>()`은 생성된 메시지를 반환합니다:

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
[Slack's limits](#slacks-limits)을 초과하는 메시지는 실제 전송에서도 실패하므로 테스트에 실패합니다. Slack이 수신하는 JSON을 확인하려면 대신 [HTTP client](http-client.md#testing)을 가짜로 대체하고, `slack.com/api/chat.postMessage`로 보내는 요청의 본문을 읽으세요.
