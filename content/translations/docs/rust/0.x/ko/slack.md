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
많은 팀이 이미 Slack에서 배포, 결제, 운영 알림을 확인하므로 Slack은 알림 전달에 적합합니다. Laravel은 섹션, 필드, 이미지와 대화형 버튼이 있는 [Block Kit](https://docs.slack.dev/block-kit) 메시지로 Slack에 [notifications](notifications.md)를 보낼 수 있습니다. 대화형 버튼은 결제 알림에서 청구서를 환불하는 것처럼 애플리케이션 코드를 직접 실행합니다.

<!-- For example, suppose your application has a `Team` model. This notification alerts a team when their site is deployed: -->
예를 들어 애플리케이션에 `Team` 모델이 있다고 가정해 보겠습니다. 다음 알림은 사이트를 배포했을 때 팀에 알립니다.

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
[set up a Slack app](#setting-up-a-slack-app)에 따라 Slack 앱을 설정하고 팀에 [Slack route](#routing-notifications)를 지정한 후 `notification::to(&team).send(deployed)`로 전송하세요.

<a name="setting-up-a-slack-app"></a>
<!-- ## Setting up a Slack app -->
## Setting up a Slack app

<!-- Before you send Slack messages, create a Slack app. The app is the bot that posts your messages, and its token goes in `SLACK_BOT_TOKEN`. To post to your own workspace (alerts for your team, for example): -->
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

<!-- When your messages include buttons or menus, also configure `SLACK_SIGNING_SECRET` for [receiving interactions](#receiving-interactions). Applications that post exclusively to customers' workspaces store per-workspace tokens and leave `SLACK_BOT_TOKEN` unset; configure those under [posting to your users' workspaces](#posting-to-your-users-workspaces). -->
메시지에 버튼이나 메뉴가 있다면 [receiving interactions](#receiving-interactions)를 위해 `SLACK_SIGNING_SECRET`도 설정하세요. 고객의 워크스페이스에만 게시하는 애플리케이션은 워크스페이스별 토큰을 저장하며 `SLACK_BOT_TOKEN`은 설정하지 않습니다. [posting to your users' workspaces](#posting-to-your-users-workspaces)에 따라 설정하세요.

<a name="routing-notifications"></a>
<!-- ## Routing notifications -->
## Routing notifications

<!-- Notifiables implement `ReceivesSlack` to specify where their Slack messages are delivered. -->
알림 수신 대상은 `ReceivesSlack`을 구현해 Slack 메시지의 전달 위치를 지정합니다.

<a name="posting-to-your-own-workspace"></a>
<!-- ### Posting to your own workspace -->
### Posting to your own workspace

<!-- Suppose your teams table has a nullable `slack_channel_id` column: -->
팀 테이블에 nullable인 `slack_channel_id` 컬럼이 있다고 가정해 보겠습니다.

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
여기서 채널을 선택하지 않은 팀의 경우처럼 `slack_route`가 `None`을 반환하면 알림 수신 대상은 Slack 메시지를 받지 않습니다.

<!-- `Route::channel` takes a channel ID (`C0123ABCDEF`) or a name (`#ops`). Prefer IDs, because they still work after someone renames the channel. You'll find a channel's ID at the bottom of its details in Slack. Passing a user ID (`U0123ABCDEF`) posts to that user's direct messages with your app once you enable the **Messages Tab** under **App Home** in your Slack app's settings. -->
`Route::channel`는 채널 ID(`C0123ABCDEF`) 또는 이름(`#ops`)을 받습니다. 누군가 채널 이름을 변경해도 계속 작동하므로 ID를 사용하는 것이 좋습니다. 채널 ID는 Slack의 채널 세부 정보 하단에서 찾을 수 있습니다. Slack 앱 설정의 **App Home** 아래에서 **Messages Tab**을 활성화한 후 사용자 ID(`U0123ABCDEF`)를 전달하면 해당 사용자와 앱 간의 다이렉트 메시지에 게시됩니다.

<!-- If you don't need to pick channels dynamically or manage a bot token, you can route notifications to a Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks) instead using `Route::webhook`. This is useful for letting customers paste a webhook URL into their notification settings, or for posting internal alerts without configuring `SLACK_BOT_TOKEN`: -->
채널을 동적으로 선택하거나 봇 토큰을 관리할 필요가 없다면, 대신 `Route::webhook`을 사용하여 Slack [incoming webhook](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)으로 알림을 라우팅할 수 있습니다. 고객이 알림 설정에 웹훅 URL을 붙여 넣도록 하거나, `SLACK_BOT_TOKEN`을 구성하지 않고 내부 알림을 게시할 때 유용합니다:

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
수신 웹훅은 각각 Slack에서 생성할 때 선택한 특정 채널에 연결되므로 Laravel은 모든 메시지를 해당 채널에 직접 게시합니다. 봇 토큰과 달리 수신 웹훅은 임의의 채널에 게시하거나 발신자의 사용자 이름 및 아이콘을 바꿀 수 없습니다.

<a name="posting-to-your-users-workspaces"></a>
<!-- ### Posting to your users' workspaces -->
### Posting to your users' workspaces

<!-- A platform that notifies its customers (for example, with deployment messages in each team's channel) needs its app in each customer's workspace. Each customer adds your app through Slack's OAuth flow, which gives your application a bot token for their workspace. -->
고객에게 알림을 보내는 플랫폼(예: 각 팀의 채널에 배포 메시지를 보내는 플랫폼)은 각 고객의 워크스페이스에 앱이 있어야 합니다. 각 고객은 Slack의 OAuth 흐름을 통해 앱을 추가하며, 이 과정에서 애플리케이션은 해당 고객의 워크스페이스용 봇 토큰을 받습니다.

<a name="distributing-your-app"></a>
<!-- #### Distributing your app -->
#### Distributing your app

<!--
1. In your app's settings, open **OAuth & Permissions**. Under **Redirect URLs**, add your callback URL (for example, `https://example.com/slack/callback`). It must use HTTPS.
2. Add the bot token scopes your app needs, like `chat:write` and `incoming-webhook`. With `incoming-webhook`, the person who adds the app picks a channel on Slack's consent screen.
3. Open **Manage Distribution** and activate public distribution. Other workspaces can then add your app without a listing in the Slack Marketplace.
4. Copy the **Client ID** and **Client Secret** from **Basic Information**, and add them to your `.env` file:
-->
1. 앱 설정에서 **OAuth & Permissions**를 여세요. **Redirect URLs** 아래에 콜백 URL(예: `https://example.com/slack/callback`)을 추가하세요. 이 URL은 HTTPS를 사용해야 합니다.
2. `chat:write` 및 `incoming-webhook` 등 앱에 필요한 봇 토큰 범위를 추가하세요. `incoming-webhook`를 사용하면 앱을 추가하는 사람이 Slack의 동의 화면에서 채널을 선택합니다.
3. **Manage Distribution**을 열고 공개 배포를 활성화하세요. 그러면 Slack Marketplace에 등록하지 않아도 다른 워크스페이스에서 앱을 추가할 수 있습니다.
4. **Basic Information**에서 **Client ID**와 **Client Secret**을 복사하여 `.env` 파일에 추가하세요:

```ini
SLACK_CLIENT_ID=1234567890.1234567890
SLACK_CLIENT_SECRET=your-client-secret
```

<!-- Laravel reads both values into your `slack` configuration so `slack::authorize_url` and `slack::install` use them automatically. -->
Laravel은 두 값을 `slack` 설정에 읽어 들이므로 `slack::authorize_url`과 `slack::install`이 자동으로 사용합니다.

<a name="adding-the-app-to-a-workspace"></a>
<!-- #### Adding the app to a workspace -->
#### Adding the app to a workspace

<!-- Two handlers add the app: one that sends the customer to Slack, and one that Slack sends them back to. The first stores a random `state` in the session, and the second checks it, so another site can't connect its own workspace to your customer's team. -->
앱 추가에는 두 핸들러를 사용합니다. 하나는 고객을 Slack으로 보내고 다른 하나는 Slack이 고객을 돌려보내는 곳입니다. 첫 핸들러가 무작위 `state`를 세션에 저장하고 두 번째 핸들러가 검사하므로 다른 사이트가 자신의 워크스페이스를 고객 팀에 연결할 수 없습니다.

<!-- Suppose each user has a `team_id` column and your `Team` model defines a nullable `slack_channel_id` column along with an [encrypted](encryption.md#encrypting-model-columns) `slack_bot_token: Option<Encrypted<String>>` column. `slack::authorize_url` builds Slack's consent screen URL with your client ID, the requested scopes, and the `state`. After the customer approves your app, `slack::install` exchanges the code Slack sends back for the workspace's bot token and the channel the customer picked, and the callback stores both on the team: -->
각 사용자에게 `team_id` 컬럼이 있고 `Team` 모델에 nullable인 `slack_channel_id` 컬럼과 [encrypted](encryption.md#encrypting-model-columns) 처리된 `slack_bot_token: Option<Encrypted<String>>` 컬럼이 있다고 가정해 보겠습니다. `slack::authorize_url`은 클라이언트 ID, 요청한 스코프, `state`로 Slack 동의 화면 URL을 만듭니다. 고객이 앱을 승인하면 `slack::install`은 Slack이 반환한 코드를 워크스페이스의 봇 토큰 및 고객이 선택한 채널로 교환하고, 콜백은 둘 다 팀에 저장합니다.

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
고객이 취소하면 Slack은 `code` 대신 `error` 쿼리 파라미터를 붙여 돌려보내므로 콜백은 `400`으로 응답합니다.

<!-- Register both handlers in `routes::web` for authenticated users so the session middleware is active. Assuming the handlers live in `http::handlers::slack_app`: -->
세션 미들웨어가 활성화되도록 인증된 사용자용으로 두 핸들러를 `routes::web`에 등록하세요. 핸들러가 `http::handlers::slack_app`에 있다고 가정하면 다음과 같습니다.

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
그런 다음 팀 설정 페이지의 **Add to Slack** 버튼을 첫 라우트에 연결하세요.

```html
<a href="/slack/connect">Add to Slack</a>
```

<a name="routing-to-an-installation"></a>
<!-- #### Routing to an installation -->
#### Routing to an installation

<!-- Once a team has connected their workspace, update your `ReceivesSlack` implementation to authenticate each notification with that team's own bot token rather than the global `SLACK_BOT_TOKEN`. Because `slack_bot_token` is an `Encrypted<String>` column, Laravel decrypts it automatically when the model loads, so you can pass it straight to `.token(...)`: -->
팀이 워크스페이스를 연결하면 각 알림을 전역 `SLACK_BOT_TOKEN` 대신 해당 팀의 봇 토큰으로 인증하도록 `ReceivesSlack` 구현을 갱신하세요. `slack_bot_token`은 `Encrypted<String>` 컬럼이므로 모델을 로드할 때 Laravel이 자동으로 복호화하며 `.token(...)`에 바로 전달할 수 있습니다.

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

<!-- Teams often want their messages in another channel later, like one they pick on your settings page. Store that channel's ID in `slack_channel_id` instead, and ask the team to invite your app to the channel with `/invite @YourApp`. A public channel needs no invitation when the app has the `chat:write.public` scope. -->
팀은 나중에 설정 페이지에서 선택한 채널 등 다른 채널에서 메시지를 받기를 원하는 경우가 많습니다. 대신 해당 채널의 ID를 `slack_channel_id`에 저장하고, 팀에 `/invite @YourApp`을 사용하여 앱을 채널에 초대하도록 요청하세요. 앱에 `chat:write.public` 범위가 있으면 공개 채널에는 초대가 필요하지 않습니다.

<a name="writing-messages"></a>
<!-- ## Writing messages -->
## Writing messages

<!-- A notification's `slack` method returns a `slack::Message` initialized with fallback text. Slack displays this text in desktop and mobile notifications and exposes it to screen readers instead of blocks, so keep it aligned with your block content: -->
알림의 `slack` 메서드는 대체 텍스트로 초기화한 `slack::Message`를 반환합니다. Slack은 데스크톱과 모바일 알림에 이 텍스트를 표시하고 스크린 리더에도 블록 대신 이 텍스트를 제공하므로 블록 내용과 맞추세요.

```rust
use laravel::slack::Message;

let message = Message::new("Invoice #42 was paid by Taylor");
```

<a name="text-and-escaping"></a>
<!-- ### Text and escaping -->
### Text and escaping

<!-- Slack reads `&`, `<`, and `>` as markup. For example, `<!channel>` notifies a whole channel, and `<https://example.com|click>` is a link. Laravel escapes these characters in every string you give a message, so a customer who names themselves `<!channel>` can't notify your whole channel. Slack's other formatting still works in strings, including `*bold*`, `_italic_`, and `` `code` ``. -->
Slack은 `&`, `<`, `>`를 마크업으로 해석합니다. 예를 들어, `<!channel>`는 채널 전체에 알림을 보내고, `<https://example.com|click>`는 링크입니다. Laravel은 메시지에 전달하는 모든 문자열에서 이러한 문자를 이스케이프하므로, 자신의 이름을 `<!channel>`로 지정한 고객이 채널 전체에 알림을 보낼 수 없습니다. `*bold*`, `_italic_`, `` `code` ``를 비롯한 Slack의 다른 서식은 문자열에서 그대로 작동합니다.

<!-- To send mentions, links, and dates, build `slack::Markdown`, which Laravel sends as it is: -->
멘션, 링크, 날짜를 보내려면 `slack::Markdown`를 생성하세요. Laravel은 이를 그대로 전송합니다:

<!--
| Function | Returns |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | Markdown formatted like `format!` that escapes interpolated arguments unless they are `Markdown` |
| `slack::mention(user_id)` | A mention that notifies the user (`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | A link with an escaped label |
| `slack::date(timestamp)` | A date and time that each reader sees in their own time zone |
| `Markdown::raw(markup)` | Markup you write yourself (for example, `<!here>`) |
-->
| 함수 | 반환값 |
| --- | --- |
| `slack::markdown!("*{}* paid", name)` | `format!`처럼 서식이 지정된 Markdown으로, 보간된 인수가 `Markdown`인 경우를 제외하고 해당 인수를 이스케이프함 |
| `slack::mention(user_id)` | 사용자에게 알림을 보내는 멘션(`<@U0123ABCDEF>`) |
| `slack::link(url, label)` | 레이블이 이스케이프된 링크 |
| `slack::date(timestamp)` | 각 독자에게 자신의 시간대로 표시되는 날짜와 시간 |
| `Markdown::raw(markup)` | 직접 작성한 마크업(예: `<!here>`) |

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
사용자가 작성한 텍스트는 절대로 `Markdown::raw`에 전달하지 마세요.

<a name="blocks"></a>
<!-- ### Blocks -->
### Blocks

<!-- ![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp) -->
![An invoice-paid Slack message with amount and plan fields, plus buttons to view the invoice and open billing](images/slack-invoice-paid.webp)

<!-- Chain block methods on `Message` to stack [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements) in order from top to bottom: -->
`Message`에 블록 메서드를 체이닝하여 [Block Kit elements](https://docs.slack.dev/reference/block-kit/block-elements)를 위에서 아래 순서로 쌓으세요.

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
| `block(block)` | Any block, including a `serde_json::Value` for blocks without a builder (like `rich_text`) |
-->
| 메서드 | 추가하는 요소 |
| --- | --- |
| `header(text)` | 크고 굵은 일반 텍스트 |
| `section(section)` | `Section` 또는 해당 요소에 사용할 텍스트 |
| `divider()` | 블록 사이의 구분선 |
| `image(url, alt_text)` | 이미지 |
| `actions(elements)` | 버튼과 메뉴를 나란히 배치 |
| `context(elements)` | 작은 텍스트와 이미지 |
| `block(block)` | 빌더가 없는 블록(예: `rich_text`)을 위한 `serde_json::Value`를 포함한 모든 블록 |

<!-- A `Section` can contain markdown text, up to ten two-column fields, and a single accessory element (a button, menu, or image). `actions` and `context` accept an array of homogeneous elements, or a tuple when mixing element types (for example, `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`). -->
`Section`에는 마크다운 텍스트, 최대 10개의 2열 필드, 하나의 액세서리 요소(버튼, 메뉴 또는 이미지)를 포함할 수 있습니다. `actions` 및 `context`는 같은 유형의 요소로 구성된 배열을 받으며, 요소 유형을 혼합할 때는 튜플을 받습니다(예: `.context((Image::new(avatar_url, "Taylor"), "Deployed by Taylor"))`).

<!-- Use `Button::link(label, url)` to open a URL and `Button::action(label, action)` to trigger an [interactive action](#writing-actions). Chain `.primary()` for a green button, `.danger()` for a red button, and `.confirm("Refund $1,200?")` to require confirmation before firing the action. -->
URL을 열려면 `Button::link(label, url)`를 사용하고, [interactive action](#writing-actions)을 트리거하려면 `Button::action(label, action)`를 사용하세요. 초록색 버튼에는 `.primary()`를, 빨간색 버튼에는 `.danger()`를 체이닝하고, 액션 실행 전에 확인을 요구하려면 `.confirm("Refund $1,200?")`를 체이닝하세요.

<!--
> [!NOTE]
> To inspect a message's layout while designing it, print `message.builder_url()`, which opens Slack's Block Kit Builder preloaded with your blocks.
-->
> [!NOTE]
> 메시지를 디자인하면서 레이아웃을 확인하려면 `message.builder_url()`를 출력하세요. 블록이 미리 로드된 Slack의 Block Kit Builder가 열립니다.

<a name="message-options"></a>
<!-- ### Message options -->
### Message options

<!-- Beyond blocks, `Message` supports options for threading and link previews: call `thread(ts)` to reply inside an existing thread, `reply_broadcast()` to also echo the reply to the channel, and `unfurl_links(false)` or `unfurl_media(false)` to disable automatic previews. -->
블록 외에도 `Message`는 스레드와 링크 미리보기 옵션을 지원합니다. 기존 스레드 안에 답글을 달려면 `thread(ts)`를, 답글을 채널에도 표시하려면 `reply_broadcast()`를, 자동 미리보기를 비활성화하려면 `unfurl_links(false)` 또는 `unfurl_media(false)`를 호출하세요.

<!-- To post under another name or icon (a "Deploy bot" with a rocket, for example), call `username(name)`, `icon_emoji(":rocket:")`, or `icon_url(url)`. These need the `chat:write.customize` scope, and webhooks ignore them: -->
다른 이름이나 아이콘으로 게시하려면(예: 로켓 아이콘을 사용하는 "Deploy bot") `username(name)`, `icon_emoji(":rocket:")` 또는 `icon_url(url)`를 호출하세요. 여기에는 `chat:write.customize` 권한 범위가 필요하며, 웹훅은 이 설정들을 무시합니다:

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
Slack은 메시지당 블록 50개, 섹션 텍스트 3,000자, 버튼 레이블 75자와 같은 Block Kit 제한을 초과하는 메시지를 거부합니다. Laravel은 전송하기 전에 각 메시지가 이러한 제한을 준수하는지 확인하므로, 제한을 초과한 메시지는 프로덕션에서만 실패하는 것이 아니라 테스트에서 실패합니다.

<!-- When Slack refuses a message for another reason, the send fails with Slack's error, like `channel_not_found` or `not_in_channel`. -->
Slack이 다른 이유로 메시지를 거부하면 `channel_not_found` 또는 `not_in_channel`와 같은 Slack 오류와 함께 전송이 실패합니다.

<a name="buttons-and-menus"></a>
<!-- ## Buttons and menus -->
## Buttons and menus

<!-- Some messages ask for a response, such as a payment alert with a **Refund** button or an incident with a menu to set its priority. When someone clicks a button or picks from a menu, Slack sends a request to your application. Laravel checks that Slack signed the request, then runs the button's action, which may update the message or reply to the person who clicked. -->
**Refund** 버튼이 있는 결제 알림이나 우선순위 설정 메뉴가 있는 사고 알림처럼 응답을 요청하는 메시지도 있습니다. 누군가 버튼을 누르거나 메뉴를 선택하면 Slack이 애플리케이션에 요청을 보냅니다. Laravel은 Slack의 서명을 확인한 뒤 버튼의 액션을 실행하며 액션은 메시지를 갱신하거나 누른 사람에게 답할 수 있습니다.

<a name="receiving-interactions"></a>
<!-- ### Receiving interactions -->
### Receiving interactions

<!-- You only need to configure an interaction endpoint if your Slack messages include interactive action buttons (`Button::action`) or menus. If you only send one-way notifications or link buttons (`Button::link`), you can skip this setup. -->
Slack 메시지에 대화형 액션 버튼(`Button::action`)이나 메뉴가 포함된 경우에만 상호작용 엔드포인트를 구성하면 됩니다. 단방향 알림이나 링크 버튼(`Button::link`)만 보내는 경우에는 이 설정을 건너뛸 수 있습니다.

<!--
1. Add a route for `slack::interactions` to `routes::api`, whose routes skip CSRF protection:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. In your app's settings, open **Interactivity & Shortcuts** and turn on **Interactivity**. Set the **Request URL** to the route's URL (like `https://example.com/api/slack/interactions`). If **Socket Mode** is enabled, turn it off under **Settings** first, because `slack::interactions` receives requests over HTTP.
3. Copy the **Signing Secret** from **Basic Information** into `SLACK_SIGNING_SECRET`.
-->
1. CSRF 보호를 건너뛰는 라우트가 있는 `routes::api`에 `slack::interactions`용 라우트를 추가합니다:

    ```rust
    use laravel::slack;

    pub fn routes(route: &mut Router) {
        route.post("/slack/interactions", slack::interactions);
    }
    ```

2. 앱 설정에서 **Interactivity & Shortcuts**를 열고 **Interactivity**를 켭니다. **Request URL**을 라우트의 URL(예: `https://example.com/api/slack/interactions`)로 설정합니다. **Socket Mode**가 활성화되어 있다면 먼저 **Settings**에서 끕니다. `slack::interactions`는 HTTP로 요청을 수신하기 때문입니다.
3. **Basic Information**의 **Signing Secret**을 `SLACK_SIGNING_SECRET`에 복사합니다.

<!-- Slack expects a response within three seconds, so `slack::interactions` queues each action and responds immediately. [Run a queue worker](queues.md#running-the-worker), or set `QUEUE_CONNECTION=sync` in development to execute actions synchronously during the request. -->
Slack은 3초 이내에 응답을 받아야 하므로, `slack::interactions`는 각 액션을 큐에 넣고 즉시 응답합니다. [Run a queue worker](queues.md#running-the-worker)하거나, 개발 환경에서 `QUEUE_CONNECTION=sync`를 설정하여 요청 처리 중에 액션을 동기적으로 실행하세요.

<a name="writing-actions"></a>
<!-- ### Writing actions -->
### Writing actions

<!-- An action is a serializable struct with `#[slack::action]` on the `impl` defining its async `handle` method. Actions are discovered automatically by Laravel as long as their module is declared in `src/lib.rs`, so you can define an action right alongside the notification that renders its button (for example, in `src/notifications/`), or group them into a dedicated `src/slack/` module as your application grows. -->
액션은 비동기 `handle` 메서드를 정의하는 `impl`에 `#[slack::action]`을 붙인 직렬화 가능한 구조체입니다. 모듈을 `src/lib.rs`에 선언하면 Laravel이 자동으로 발견하므로 버튼을 표시하는 알림 바로 옆(예를 들어 `src/notifications/`)에 액션을 정의하거나 애플리케이션이 커지면 별도의 `src/slack/` 모듈로 묶을 수 있습니다.

<!-- For example, suppose your users table has nullable `slack_id` and `is_admin` columns, and your invoices table has a nullable `refunded_at` column. This action refunds an invoice when an admin clicks its button: -->
예를 들어 사용자 테이블에 nullable인 `slack_id`와 `is_admin` 컬럼이 있고 청구서 테이블에 nullable인 `refunded_at` 컬럼이 있다고 가정해 보겠습니다. 다음 액션은 관리자가 버튼을 누르면 청구서를 환불합니다.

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
버튼에 액션을 넣으면 클릭할 때마다 Slack이 이를 돌려보냅니다.

```rust
use laravel::slack::Button;

Button::action("Refund", Refund { invoice_id: 42 }).danger().confirm("Refund $1,200?")
```

<!-- `handle` takes `self`, and optionally an `&Interaction`, `Inject<T>` services, and `Section<T>` config sections. It returns `()` or `laravel::Result<()>`. -->
`handle`은 `self`를 받고, 선택적으로 `&Interaction`, `Inject<T>` 서비스, `Section<T>` 설정 섹션도 받습니다. `()` 또는 `laravel::Result<()>`를 반환합니다.

<!-- The message stores the action's fields, so keep them to IDs and load the rest in `handle`. Nobody can change the fields, because Slack signs each request, but anyone who can see the message can click the button. Always check in `handle` that the person who clicked may do what the action does, as `Refund` does above. -->
메시지는 액션의 필드를 저장하므로 ID만 넣고 나머지는 `handle`에서 불러오세요. Slack이 각 요청에 서명하므로 필드를 변경할 수는 없지만 메시지를 볼 수 있는 사람은 누구나 버튼을 누를 수 있습니다. 위의 `Refund`처럼 클릭한 사람이 액션을 수행할 권한이 있는지 `handle`에서 항상 검사하세요.

<!-- Because actions run as [queued jobs](queues.md), `#[slack::action]` accepts the same options as [`#[job]`](queues.md#job-options), such as `queue`, `tries`, and a stable `name`: -->
액션은 [queued jobs](queues.md)로 실행하므로 `#[slack::action]`은 `queue`, `tries`, 고정된 `name` 등 [`#[job]`](queues.md#job-options)과 같은 옵션을 받습니다.

```rust
#[slack::action(name = "refund", queue = "slack", tries = 3)]
impl Refund {
    async fn handle(self, interaction: &Interaction) -> laravel::Result<()> {
        // ...
    }
}
```

<!--
> [!NOTE]
> To populate a user's `slack_id`, most apps either look it up by email using Slack's [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API method (which requires the `users:read.email` bot scope) and cache the ID on the user, or store it when a user connects their Slack account via OAuth.
-->
> [!NOTE]
> 사용자의 `slack_id` 값을 채우기 위해 대부분의 앱은 Slack의 [`users.lookupByEmail`](https://docs.slack.dev/reference/methods/users.lookupByEmail) Web API 메서드(`users:read.email` 봇 범위 필요)를 사용하여 이메일로 조회하고 해당 ID를 사용자 정보에 캐시하거나, 사용자가 OAuth를 통해 Slack 계정을 연결할 때 저장합니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- You can add interactive menus inside an `actions` block or attach one beside a section's text with `Section::accessory`. -->
`actions` 블록 안에 대화형 메뉴를 추가하거나 `Section::accessory`로 섹션 텍스트 옆에 붙일 수 있습니다.

<!-- A `Select` displays a dropdown of up to 100 custom options bound to actions of the same type, dispatching the chosen option's action when selected. For example, suppose your application defines a `SetPriority` action with an `incident_id` and a `Level` enum: -->
`Select`는 같은 타입의 액션에 연결된 최대 100개 사용자 지정 옵션의 드롭다운을 표시하고 선택한 옵션의 액션을 디스패치합니다. 예를 들어 애플리케이션에 `incident_id`와 `Level` 열거형을 가진 `SetPriority` 액션이 있다고 가정해 보겠습니다.

```rust
use laravel::slack::{Message, Select};

let priority = Select::new("Set priority")
    .option("Low", SetPriority { incident_id: 7, level: Level::Low })
    .option("High", SetPriority { incident_id: 7, level: Level::High });

Message::new("Incident #7 opened").actions([priority])
```

<!-- When you want a compact "⋯" button instead of a full dropdown, use `Overflow` with up to five options. It pairs naturally with `Section::accessory` for secondary actions: -->
전체 드롭다운 대신 작은 ⋯ 버튼이 필요하다면 최대 5개 옵션을 받는 `Overflow`를 사용하세요. 보조 액션용으로 `Section::accessory`와 잘 어울립니다.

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
워크스페이스 사용자 중에서 선택하게 하려면 디스패치할 액션과 함께 `UsersSelect`를 사용하세요.

```rust
use laravel::slack::{Message, UsersSelect};

Message::new("Incident #7 opened").actions([
    UsersSelect::new("Assign to...", AssignIncident { incident_id: 7 }),
])
```

<!-- Inside your action's `handle` method, call `interaction.selected_user()` to read the chosen user's Slack ID: -->
액션의 `handle` 메서드 안에서 `interaction.selected_user()`를 호출하면 선택한 사용자의 Slack ID를 읽습니다.

```rust
if let Some(slack_user_id) = interaction.selected_user() {
    // Assign the incident...
}
```

<!-- Similarly, `ConversationsSelect` lets someone pick a Slack channel or conversation from the workspace, and `interaction.selected_conversation()` returns the chosen conversation ID inside `handle`: -->
마찬가지로 `ConversationsSelect`는 워크스페이스의 Slack 채널이나 대화를 선택하게 하며 `handle` 안의 `interaction.selected_conversation()`이 선택한 대화 ID를 반환합니다.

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
`Interaction`은 각 상호작용 페이로드에 Slack이 포함한 응답 URL로 응답하므로 봇 토큰이 필요하지 않습니다.

<!-- To send an ephemeral message visible only to the user who clicked the button or menu, call `reply`: -->
버튼이나 메뉴를 누른 사용자에게만 보이는 임시 메시지를 보내려면 `reply`를 호출하세요.

```rust
interaction.reply("Only admins can refund invoices.").await?;
```

<!-- To replace the original message containing the button or menu, call `update`. Both `reply` and `update` accept plain text, `slack::Markdown`, or a full `slack::Message` with blocks: -->
버튼이나 메뉴가 있는 원래 메시지를 교체하려면 `update`를 호출합니다. `reply`와 `update` 모두 일반 텍스트, `slack::Markdown`, 블록이 있는 전체 `slack::Message`를 받습니다.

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
원래 메시지를 완전히 제거하려면 `delete`를 호출하세요.

```rust
interaction.delete().await?;
```

<!-- Slack permits up to five replies per interaction within 30 minutes; after that window, send a regular notification instead. -->
Slack은 상호작용 하나당 30분 이내에 최대 5번의 답글을 허용합니다. 이 시간이 지나면 일반 알림을 보내세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In tests, you can verify that Slack notifications are sent with the expected content without posting to a real workspace. The [notification fake](notifications.md#testing) records Slack messages alongside other channels, and `message::<Slack>()` returns the built message: -->
테스트에서는 실제 워크스페이스에 게시하지 않고 Slack 알림이 예상한 내용으로 전송되는지 검증할 수 있습니다. [notification fake](notifications.md#testing)는 다른 채널과 함께 Slack 메시지도 기록하며 `message::<Slack>()`은 생성된 메시지를 반환합니다.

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
[Slack's limits](#slacks-limits)를 넘은 메시지는 실제 전송처럼 테스트도 실패합니다. Slack이 받는 JSON을 확인하려면 [HTTP client](http-client.md#testing)를 페이크하고 `slack.com/api/chat.postMessage`로 보낸 요청 본문을 읽으세요.
