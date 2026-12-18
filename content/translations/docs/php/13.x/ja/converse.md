<!-- # Laravel Converse -->
# Laravel Converse

<!--
- [Introduction](#introduction)
- [Installation](#installation)
- [Configuration](#configuration)
    - [Webhooks](#webhooks)
    - [Queues](#queues)
    - [Rate Limits](#rate-limits)
    - [Database, Cache, and Storage](#database-and-cache)
- [Platforms](#platforms)
    - [Slack](#slack)
    - [Telegram](#telegram)
    - [GitHub](#github)
    - [Microsoft Teams](#microsoft-teams)
- [Defining Bots](#defining-bots)
    - [Chatting From the Terminal](#chatting-from-the-terminal)
    - [Debouncing Messages](#debouncing-messages)
    - [Middleware](#middleware)
- [AI Agents](#ai-agents)
    - [Agent Bots](#agent-bots)
    - [Agent Tools](#agent-tools)
    - [Tool Approvals](#tool-approvals)
    - [Scheduled Turns](#scheduled-turns)
    - [Prompting Agents](#prompting-agents)
- [Handlers](#handlers)
    - [Creating Handlers](#creating-handlers)
    - [Bot Events](#bot-events)
    - [Linking Platform Accounts](#linking-platform-accounts)
    - [Subscriptions](#subscriptions)
    - [Batched Messages](#batched-messages)
    - [Combining Agents and Handlers](#combining-agents-and-handlers)
- [Threads](#threads)
    - [Sending Messages](#sending-messages)
    - [Editing, Deleting, and Reacting](#editing-deleting-and-reacting)
    - [Typing Indicators](#typing-indicators)
    - [Thread Metadata](#thread-metadata)
    - [Message History](#message-history)
    - [Channels and Direct Messages](#channels-and-direct-messages)
    - [Capabilities](#capabilities)
- [Cards](#cards)
    - [Handling Button Clicks](#handling-button-clicks)
    - [Menus](#menus)
    - [Link Buttons](#link-buttons)
    - [Raw Platform Payloads](#raw-platform-payloads)
- [Attachments](#attachments)
- [Web Chat](#web-chat)
    - [Rendering the Chat](#rendering-the-chat)
    - [Running Web Turns](#running-web-turns)
    - [Paginating Messages](#paginating-messages)
    - [Starting New Threads](#starting-new-threads)
    - [Sending Messages From the Browser](#sending-messages-from-the-browser)
    - [Sending Files From the Browser](#sending-files-from-the-browser)
    - [Approving Tools in the Browser](#approving-tools-in-the-browser)
    - [Reacting to the Chat](#reacting-to-the-chat)
    - [Handling Errors](#handling-errors)
    - [Identifying Web Users](#identifying-web-users)
    - [Allowing Guests](#allowing-guests)
    - [Building Your Own Chat](#building-your-own-chat)
- [Custom Drivers](#custom-drivers)
- [Pruning Threads](#pruning-threads)
- [Testing](#testing)
    - [Testing Web Chats](#testing-web-chats)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Installation](#installation)
- [Configuration](#configuration)
    - [Webhooks](#webhooks)
    - [Queues](#queues)
    - [Rate Limits](#rate-limits)
    - [Database, Cache, and Storage](#database-and-cache)
- [Platforms](#platforms)
    - [Slack](#slack)
    - [Telegram](#telegram)
    - [GitHub](#github)
    - [Microsoft Teams](#microsoft-teams)
- [Defining Bots](#defining-bots)
    - [Chatting From the Terminal](#chatting-from-the-terminal)
    - [Debouncing Messages](#debouncing-messages)
    - [Middleware](#middleware)
- [AI Agents](#ai-agents)
    - [Agent Bots](#agent-bots)
    - [Agent Tools](#agent-tools)
    - [Tool Approvals](#tool-approvals)
    - [Scheduled Turns](#scheduled-turns)
    - [Prompting Agents](#prompting-agents)
- [Handlers](#handlers)
    - [Creating Handlers](#creating-handlers)
    - [Bot Events](#bot-events)
    - [Linking Platform Accounts](#linking-platform-accounts)
    - [Subscriptions](#subscriptions)
    - [Batched Messages](#batched-messages)
    - [Combining Agents and Handlers](#combining-agents-and-handlers)
- [Threads](#threads)
    - [Sending Messages](#sending-messages)
    - [Editing, Deleting, and Reacting](#editing-deleting-and-reacting)
    - [Typing Indicators](#typing-indicators)
    - [Thread Metadata](#thread-metadata)
    - [Message History](#message-history)
    - [Channels and Direct Messages](#channels-and-direct-messages)
    - [Capabilities](#capabilities)
- [Cards](#cards)
    - [Handling Button Clicks](#handling-button-clicks)
    - [Menus](#menus)
    - [Link Buttons](#link-buttons)
    - [Raw Platform Payloads](#raw-platform-payloads)
- [Attachments](#attachments)
- [Web Chat](#web-chat)
    - [Rendering the Chat](#rendering-the-chat)
    - [Running Web Turns](#running-web-turns)
    - [Paginating Messages](#paginating-messages)
    - [Starting New Threads](#starting-new-threads)
    - [Sending Messages From the Browser](#sending-messages-from-the-browser)
    - [Sending Files From the Browser](#sending-files-from-the-browser)
    - [Approving Tools in the Browser](#approving-tools-in-the-browser)
    - [Reacting to the Chat](#reacting-to-the-chat)
    - [Handling Errors](#handling-errors)
    - [Identifying Web Users](#identifying-web-users)
    - [Allowing Guests](#allowing-guests)
    - [Building Your Own Chat](#building-your-own-chat)
- [Custom Drivers](#custom-drivers)
- [Pruning Threads](#pruning-threads)
- [Testing](#testing)
    - [Testing Web Chats](#testing-web-chats)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- [Laravel Converse](https://github.com/laravel/converse) gives you a unified API for building chat bots that communicate across Slack, Telegram, GitHub, Microsoft Teams, and your own application's web pages. You write your bot once, and Converse handles each platform's webhooks, threads, and message formats. -->
[Laravel Converse](https://github.com/laravel/converse)は、Slack、Telegram、GitHub、Microsoft Teams、および自分のアプリケーションのウェブページでやり取りするチャットボットを構築するための統一 API を提供します。ボットを一度作成すれば、Converse が各プラットフォームの Webhook、スレッド、メッセージ形式を処理します。

<!-- For example, you might build a support bot that answers questions in your team's Slack channels, replies to new GitHub issues, and chats with customers on your application's help page. Converse also integrates with the [Laravel AI SDK](/docs/13.x/ai-sdk), so an AI agent can answer your bot's messages while Converse manages conversation memory, typing indicators, [tools](#agent-tools), and [tool approvals](#tool-approvals). -->
例えば、チームの Slack チャネルで質問に答え、新しい GitHub issue に返信し、アプリケーションのヘルプページで顧客とチャットするサポートボットを構築できます。Converse は[Laravel AI SDK](/docs/13.x/ai-sdk)とも連携するため、Converse が会話の記憶、入力中の表示、[tools](#agent-tools)、[tool approvals](#tool-approvals)を管理する一方で、AI エージェントがボットのメッセージに応答できます。

<!-- If you're starting a new agent project from scratch, check out [Agent Kit](/docs/13.x/agent-kit), which ships with Converse and the AI SDK already configured. -->
新しいエージェントプロジェクトをゼロから始める場合は、ConverseとAI SDKが設定済みの状態で提供される[Agent Kit](/docs/13.x/agent-kit)をご覧ください。

<a name="installation"></a>
<!-- ## Installation -->
## Installation

<!-- Converse requires PHP 8.4 or higher. Install it in your application with Composer: -->
ConverseにはPHP 8.4以上が必要です。Composerを使ってアプリケーションにインストールしてください。

```shell
composer require laravel/converse
```

<!-- Next, run the `converse:install` Artisan command: -->
次に、`converse:install` Artisanコマンドを実行します。

```shell
php artisan converse:install
```

<!-- This command publishes `config/converse.php`, `routes/bot.php`, and the Converse and AI SDK migrations. It also generates an `Assistant` agent in `app/Ai/Agents`, registers it as the `assistant` bot, and offers to run your database migrations. -->
このコマンドは、`config/converse.php`、`routes/bot.php`、およびConverseとAI SDKのマイグレーションを公開します。また、`app/Ai/Agents`に`Assistant`エージェントを生成し、`assistant`ボットとして登録して、データベースのマイグレーションを実行するかどうかを確認します。

<!-- During installation, the command asks whether you plan to build a web chat. Answering yes registers the `assistant` bot on the `web` connection and, in an Inertia application using Vue or React, scaffolds the chat page described in the [web chat guide](#web-chat). Answering no leaves `assistant` without platform connections until you add them in `routes/bot.php`. You may skip this prompt by passing `--without-web`. -->
インストール中に、このコマンドはWebチャットを構築する予定があるかどうかを確認します。はいと答えると、`assistant`ボットが`web`接続に登録され、VueまたはReactを使用するInertiaアプリケーションでは、[web chat guide](#web-chat)で説明されているチャットページのひな形が生成されます。いいえと答えると、`routes/bot.php`でプラットフォーム接続を追加するまで、`assistant`にはプラットフォーム接続がない状態になります。`--without-web`を渡すことで、このプロンプトをスキップできます。

<!-- The `Assistant` agent uses the AI SDK's default provider, so add your provider's credentials, such as `OPENAI_API_KEY`, to `.env`. To configure another provider, check out the [AI SDK configuration guide](/docs/13.x/ai-sdk#configuration). -->
`Assistant`エージェントはAI SDKのデフォルトプロバイダーを使用するため、`OPENAI_API_KEY`などのプロバイダーの認証情報を`.env`に追加してください。別のプロバイダーを設定するには、[AI SDK configuration guide](/docs/13.x/ai-sdk#configuration)を参照してください。

<!-- Once Converse is installed, test the `assistant` bot right in your terminal with `php artisan converse:chat assistant`. To learn more about terminal chat options, check out [chatting from the terminal](#chatting-from-the-terminal). -->
Converseをインストールしたら、`php artisan converse:chat assistant`を使ってターミナルで直接`assistant`ボットをテストしてください。ターミナルでのチャットのオプションについて詳しくは、[chatting from the terminal](#chatting-from-the-terminal)を参照してください。

<!--
> [!WARNING]
> Converse processes messages from chat platforms and web chats on your queue, so your bots reply only while a [queue worker](/docs/13.x/queues#running-the-queue-worker) is running.
-->
> [!WARNING]
> ConverseはチャットプラットフォームやWebチャットからのメッセージをキューで処理するため、ボットは[queue worker](/docs/13.x/queues#running-the-queue-worker)が実行されている間だけ応答します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Converse keeps its settings in `config/converse.php`. Its `connections` array pairs each driver with the credentials for a single platform account, and starts with one connection for every supported platform: -->
Converseの設定は`config/converse.php`に保存されます。その`connections`配列は、各ドライバーと単一のプラットフォームアカウントの認証情報を組み合わせるもので、初期状態ではサポートされている各プラットフォームに1つずつ接続が用意されています。

```php
'connections' => [
    'slack' => [
        'driver' => 'slack',
        'bot_token' => env('SLACK_BOT_TOKEN'),
        'webhook_secret' => env('SLACK_WEBHOOK_SECRET'),
    ],

    'telegram' => [
        'driver' => 'telegram',
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
        'bot_username' => env('TELEGRAM_BOT_USERNAME'),
        'webhook_secret' => env('TELEGRAM_WEBHOOK_SECRET'),
    ],

    'github' => [
        'driver' => 'github',
        'app_id' => env('GITHUB_APP_ID'),
        'private_key' => env('GITHUB_PRIVATE_KEY'),
        'webhook_secret' => env('GITHUB_WEBHOOK_SECRET'),
    ],

    'teams' => [
        'driver' => 'teams',
        'client_id' => env('TEAMS_CLIENT_ID'),
        'client_secret' => env('TEAMS_CLIENT_SECRET'),
        'tenant_id' => env('TEAMS_TENANT_ID'),
    ],

    'web' => [
        'driver' => 'web',
        // ...
    ],
],
```

<!-- Because each connection represents one account, you may define multiple connections using the same driver, such as two Slack connections for separate Slack workspaces. To learn about the `web` connection's options, check out [running web turns](#running-web-turns). -->
各接続は一つのアカウントに対応するため、別々の Slack ワークスペース用に二つの Slack 接続を定義するなど、同じドライバを使用する複数の接続を定義できます。`web`接続のオプションについては、[running web turns](#running-web-turns)を参照してください。

<a name="webhooks"></a>
<!-- ### Webhooks -->
### Webhooks

<!-- Each bot receives webhooks for its connections at this URL: -->
各ボットは、自身の接続へのWebhookを次のURLで受信します。

```text
{APP_URL}/converse/{bot}/{connection}
```

<!-- For example, a bot named `support` receives Slack webhooks at `/converse/support/slack`. Converse verifies and acknowledges every incoming webhook immediately, then processes the event on your queue. -->
たとえば、`support`という名前のボットは、`/converse/support/slack`でSlackのWebhookを受信します。Converseは受信したすべてのWebhookを即座に検証して受信確認を返し、その後キューでイベントを処理します。

<!-- A bot accepts webhooks only for connections [registered on that bot](#defining-bots) in `routes/bot.php`. Converse returns a `404` status code for webhooks sent to any unregistered connection, including a platform's verification request. Register the bot on its connection before configuring the platform. -->
ボットは、`routes/bot.php`で[registered on that bot](#defining-bots)接続に対するWebhookのみを受け付けます。未登録の接続に送信されたWebhookには、プラットフォームの検証リクエストを含め、Converseは`404`ステータスコードを返します。プラットフォームを設定する前に、ボットをその接続に登録してください。

<a name="queues"></a>
<!-- ### Queues -->
### Queues

<!-- Converse uses your application's default queue connection and queue name unless you override them with `CONVERSE_QUEUE_CONNECTION` and `CONVERSE_QUEUE_NAME`: -->
Converseは、`CONVERSE_QUEUE_CONNECTION`と`CONVERSE_QUEUE_NAME`で上書きしない限り、アプリケーションのデフォルトのキュー接続とキュー名を使用します。

```ini
CONVERSE_QUEUE_CONNECTION=redis
CONVERSE_QUEUE_NAME=converse
```

<!-- Queued jobs that answer your bots' messages time out after 60 seconds by default. If your agents call several slow tools, raise the limit with `CONVERSE_TURN_TIMEOUT`, keeping your queue connection's [`retry_after`](/docs/13.x/queues#job-expiration) value higher than the timeout: -->
ボットのメッセージに応答するキュー内のジョブは、デフォルトで60秒後にタイムアウトします。エージェントが低速なツールを複数呼び出す場合は、`CONVERSE_TURN_TIMEOUT`で制限を引き上げ、キュー接続の[`retry_after`](/docs/13.x/queues#job-expiration)の値をタイムアウトより大きく保ってください。

```ini
CONVERSE_TURN_TIMEOUT=180
```

<!-- This timeout also applies to web chat turns, as covered in [running web turns](#running-web-turns). -->
このタイムアウトは、[running web turns](#running-web-turns)で説明しているように、Webチャットのターンにも適用されます。

<a name="rate-limits"></a>
<!-- ### Rate Limits -->
### Rate Limits

<!-- When Slack, Telegram, GitHub, or Microsoft Teams rate-limits an API request, Converse waits for the duration the platform asks for before retrying. For short waits, up to 5 seconds by default, Converse pauses the job and retries the request in place. You may adjust that threshold by adding `rate_limit_wait` to the `turns` array in `config/converse.php`: -->
Slack、Telegram、GitHub、Microsoft Teams が API リクエストをレート制限した場合、Converse はプラットフォームが指定した時間だけ待ってから再試行します。デフォルトで5秒以下の短い待機時間の場合、Converse はジョブを一時停止し、その場でリクエストを再試行します。このしきい値は、`config/converse.php`の`turns`配列に`rate_limit_wait`を追加して調整できます。

```php
'turns' => [
    // ...
    'rate_limit_wait' => 10,
],
```

<!-- For longer waits, Converse releases the job back onto your [queue](#queues) so it runs again once the wait expires, and it releases rate-limited actions, reactions, and commands back onto the queue too. Each job gets up to 3 attempts by default, which you may change with `max_attempts` in the `turns` array. Once attempts run out, Converse drops the turn without sending a failure message. Because the `sync`, `deferred`, and `background` queue drivers can't delay jobs, a rate-limited job on those drivers fails immediately, and Converse re-processes its messages when the next message arrives. -->
待機時間が長い場合、Converseはジョブを[queue](#queues)に戻し、待機時間が経過したら再び実行されるようにします。レート制限を受けたアクション、リアクション、コマンドもキューに戻します。各ジョブはデフォルトで最大3回試行されます。この回数は`turns`配列の`max_attempts`で変更できます。試行回数を使い切ると、Converseは失敗メッセージを送信せずにターンを破棄します。`sync`、`deferred`、`background`キュードライバはジョブを遅延させられないため、これらのドライバでレート制限を受けたジョブは即座に失敗し、次のメッセージが届いたときにConverseがそのメッセージを再処理します。

<!-- A retried handler runs from the beginning, so it resends any messages it sent before hitting the rate limit. For an agent bot, Converse caches the finished reply and sends it on the next attempt without prompting the agent again, unless a new message arrived in the meantime. -->
再試行されるハンドラは最初から実行されるため、レート制限に達する前に送信したメッセージをすべて再送信します。エージェントボットの場合、Converseは完成した返信をキャッシュし、その間に新しいメッセージが届いていなければ、エージェントに再度プロンプトを送ることなく、次の試行でその返信を送信します。

<!-- Outside a turn, such as in your own queued jobs, a rate-limited request throws `RateLimitedException`. Call its `retryAfter` method to get the number of seconds to wait: -->
独自のキュー内のジョブなど、ターンの外では、レート制限を受けたリクエストは`RateLimitedException`をスローします。その`retryAfter`メソッドを呼び出すと、待機すべき秒数を取得できます。

```php
use Laravel\Converse\Exceptions\RateLimitedException;

try {
    $thread->send('Your deployment finished.');
} catch (RateLimitedException $exception) {
    $this->release($exception->retryAfter());
}
```

<a name="database-and-cache"></a>
<!-- ### Database, Cache, and Storage -->
### Database, Cache, and Storage

<!-- Converse stores threads and messages on your application's default database connection, and uses your default cache store to lock each thread while a bot answers it. The cache store must support [atomic locks](/docs/13.x/cache#atomic-locks), and if you run queue workers across multiple servers, every worker must share the same cache store. Set `CONVERSE_DB_CONNECTION` and `CONVERSE_CACHE_STORE` to choose a different database connection or cache store: -->
Converseは、アプリケーションのデフォルトのデータベース接続にスレッドとメッセージを保存し、デフォルトのキャッシュストアを使用して、ボットが応答している間、各スレッドをロックします。キャッシュストアは[atomic locks](/docs/13.x/cache#atomic-locks)をサポートしている必要があり、複数のサーバーでキューワーカーを実行する場合は、すべてのワーカーで同じキャッシュストアを共有する必要があります。別のデータベース接続またはキャッシュストアを選択するには、`CONVERSE_DB_CONNECTION`と`CONVERSE_CACHE_STORE`を設定してください。

```ini
CONVERSE_DB_CONNECTION=pgsql
CONVERSE_CACHE_STORE=redis
```

<!-- Converse saves [files users send](#attachments) to your application's default filesystem disk. Because a queue worker stores each file while handling the message and your web server may later serve it to the browser, both processes must be able to reach the same disk. When your queue workers run on separate servers from your web server, as on [Laravel Cloud](https://cloud.laravel.com), store attachments in object storage such as an S3 bucket. -->
Converseは[files users send](#attachments)をアプリケーションのデフォルトのファイルシステムディスクに保存します。キューワーカーがメッセージの処理中に各ファイルを保存し、その後Webサーバーがそのファイルをブラウザに配信する可能性があるため、両方のプロセスが同じディスクにアクセスできる必要があります。[Laravel Cloud](https://cloud.laravel.com)のように、キューワーカーがWebサーバーとは別のサーバーで実行される場合は、添付ファイルをS3バケットなどのオブジェクトストレージに保存してください。

<a name="platforms"></a>
<!-- ## Platforms -->
## Platforms

<!-- Converse ships with drivers for Slack, Telegram, GitHub, and Microsoft Teams. Each platform requires its own credentials and sends webhooks to a public HTTPS URL, such as your [Laravel Cloud](https://cloud.laravel.com) domain or a tunnel from [Laravel Herd](https://herd.laravel.com), [Expose](https://expose.dev), or [Ngrok](https://ngrok.com/). -->
Converse には Slack、Telegram、GitHub、Microsoft Teams 用のドライバが付属しています。各プラットフォームにはそれぞれ認証情報が必要で、[Laravel Cloud](https://cloud.laravel.com)のドメインや、[Laravel Herd](https://herd.laravel.com)、[Expose](https://expose.dev)、[Ngrok](https://ngrok.com/)によるトンネルなど、公開 HTTPS URL に Webhook を送信します。

<!-- Run the `converse:setup` Artisan command to connect a platform and write its credentials to your local `.env` file. If the webhook URL points at a deployed environment, copy those variables into your production environment as well. You may re-run `converse:setup` whenever your URL changes, and pass `--bot` when several bots share a connection. -->
`converse:setup` Artisan コマンドを実行してプラットフォームに接続し、認証情報をローカルの`.env`ファイルに書き込みます。Webhook URL がデプロイ済みの環境を指している場合は、それらの変数を本番環境にもコピーしてください。URL が変更されたときはいつでも`converse:setup`を再実行できます。また、複数のボットが接続を共有する場合は`--bot`を渡します。

<a name="slack"></a>
<!-- ### Slack -->
### Slack

<!-- The fastest way to connect a Slack bot is `converse:setup`. Make sure you've [registered your bot on the `slack` connection](#webhooks) first, then run: -->
Slackボットを接続する最も手早い方法は`converse:setup`です。まず[registered your bot on the `slack` connection](#webhooks)が済んでいることを確認してから、次を実行してください。

```shell
php artisan converse:setup slack
```

<!-- The command creates the Slack App with an app configuration token that you can generate under **Your App Configuration Tokens** at [api.slack.com/apps](https://api.slack.com/apps). Converse doesn't save that token. After you install the app and paste its bot token, the command writes `SLACK_BOT_TOKEN` and `SLACK_WEBHOOK_SECRET` to `.env` and points the app at your webhook URL, which Slack verifies right away. -->
このコマンドは、[api.slack.com/apps](https://api.slack.com/apps)の**Your App Configuration Tokens**で生成できるアプリ設定トークンを使用してSlackアプリを作成します。Converseはこのトークンを保存しません。アプリをインストールしてボットトークンを貼り付けると、コマンドは`SLACK_BOT_TOKEN`と`SLACK_WEBHOOK_SECRET`を`.env`に書き込み、アプリの接続先をWebhook URLに設定します。SlackはそのURLをすぐに検証します。

<a name="configuring-slack-manually"></a>
<!-- #### Configuring Slack Manually -->
#### Configuring Slack Manually

<!-- If you'd rather create the Slack App yourself, make sure your application is reachable at a public HTTPS URL and your bot is [registered on the `slack` connection](#webhooks) first, because Slack sends a verification request as soon as you create the app. While developing locally, expose your application with a tunnel such as [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/), [Expose](https://expose.dev), or [Ngrok](https://ngrok.com/). -->
Slackアプリを自分で作成する場合は、まずアプリケーションが公開HTTPS URLでアクセス可能であり、ボットが[registered on the `slack` connection](#webhooks)であることを確認してください。アプリを作成するとすぐにSlackが検証リクエストを送信するためです。ローカルで開発する際は、[Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/)、[Expose](https://expose.dev)、[Ngrok](https://ngrok.com/)などのトンネルを使用してアプリケーションを公開してください。

<!-- Open [api.slack.com/apps](https://api.slack.com/apps), click **Create New App**, choose **From a manifest**, and select your workspace. Paste the manifest below, replacing `support` with your bot's name and each URL with your bot's [webhook URL](#webhooks): -->
[api.slack.com/apps](https://api.slack.com/apps)を開き、**Create New App**をクリックし、**From a manifest**を選択して、ワークスペースを選択します。以下のマニフェストを貼り付け、`support`をボットの名前に、各URLをボットの[webhook URL](#webhooks)に置き換えてください。

```json
{
    "display_information": {
        "name": "support"
    },
    "features": {
        "app_home": {
            "home_tab_enabled": false,
            "messages_tab_enabled": true,
            "messages_tab_read_only_enabled": false
        },
        "bot_user": {
            "display_name": "support",
            "always_online": true
        },
        "agent_view": {
            "agent_description": "Answers questions from the support team."
        },
        "slash_commands": [
            {
                "command": "/support",
                "url": "https://example.com/converse/support/slack",
                "description": "Talk to the support bot",
                "should_escape": false
            }
        ]
    },
    "oauth_config": {
        "scopes": {
            "bot": [
                "app_mentions:read",
                "assistant:write",
                "channels:history",
                "channels:read",
                "chat:write",
                "chat:write.public",
                "commands",
                "files:read",
                "files:write",
                "groups:history",
                "groups:read",
                "im:history",
                "im:read",
                "im:write",
                "mpim:history",
                "mpim:read",
                "reactions:read",
                "reactions:write",
                "users:read"
            ]
        },
        "pkce_enabled": false
    },
    "settings": {
        "event_subscriptions": {
            "request_url": "https://example.com/converse/support/slack",
            "bot_events": [
                "app_mention",
                "message.channels",
                "message.groups",
                "message.im",
                "message.mpim",
                "reaction_added",
                "reaction_removed"
            ]
        },
        "interactivity": {
            "is_enabled": true,
            "request_url": "https://example.com/converse/support/slack"
        },
        "org_deploy_enabled": false,
        "socket_mode_enabled": false,
        "token_rotation_enabled": false,
        "is_mcp_enabled": false
    }
}
```

<!-- Once you create the Slack App, Slack warns that the request URL isn't verified yet. That's expected, because Converse rejects Slack's verification request until you configure the signing secret. -->
Slackアプリを作成すると、リクエストURLがまだ検証されていないという警告がSlackに表示されます。署名シークレットを設定するまでConverseはSlackの検証リクエストを拒否するため、これは想定どおりの動作です。

<!-- Install the Slack App in your workspace, then copy the "Bot User OAuth Token" from **Install App** and the "Signing Secret" from **Basic Information** into your environment variables: -->
Slack アプリをワークスペースにインストールし、**Install App** の「Bot User OAuth Token」と **Basic Information** の「Signing Secret」を環境変数にコピーしてください。

```ini
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_WEBHOOK_SECRET=your-signing-secret
```

<!-- Redeploy your application, then click **Click here to verify** in the warning on the **App Manifest** page. Slack resends the verification challenge and Converse confirms the endpoint. -->
アプリケーションを再デプロイし、**App Manifest** ページの警告にある **Click here to verify** をクリックしてください。Slack が検証チャレンジを再送信し、Converse がエンドポイントを確認します。

<!-- Next, invite the bot to every channel it should read by sending `/invite @support` in each channel. The bot receives direct messages without an invitation. Reinstall the Slack App in your workspace whenever you change its scopes. -->
次に、ボットが読み取る必要のあるすべてのチャンネルで `/invite @support` を送信して、ボットを招待してください。ボットは招待なしでダイレクトメッセージを受信できます。スコープを変更するたびに、Slack アプリをワークスペースに再インストールしてください。

<!-- Your bot answers the manifest's `/support` slash command only when its [handler](#creating-handlers) implements `HandlesCommands`, because agent bots don't answer slash commands on their own. If you don't need slash commands, remove the `slash_commands` block from the manifest. -->
エージェントボットは単独ではスラッシュコマンドに応答しないため、ボットがマニフェストの `/support` スラッシュコマンドに応答するのは、その [handler](#creating-handlers) が `HandlesCommands` を実装している場合のみです。スラッシュコマンドが不要な場合は、マニフェストから `slash_commands` ブロックを削除してください。

<a name="telegram"></a>
<!-- ### Telegram -->
### Telegram

<!-- The fastest way to connect a Telegram bot is `converse:setup`. Make sure you've [registered your bot on the `telegram` connection](#webhooks) first, then run: -->
Telegram ボットを接続する最も手早い方法は `converse:setup` です。まず [registered your bot on the `telegram` connection](#webhooks) が済んでいることを確認してから、次を実行してください。

```shell
php artisan converse:setup telegram
```

<!-- The command walks you through creating the bot with [@BotFather](https://t.me/botfather), writes `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and `TELEGRAM_WEBHOOK_SECRET` to `.env`, and registers your bot's webhook URL with Telegram. -->
このコマンドは、[@BotFather](https://t.me/botfather) を使ったボットの作成を案内し、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_BOT_USERNAME`、`TELEGRAM_WEBHOOK_SECRET` を `.env` に書き込み、ボットの Webhook URL を Telegram に登録します。

<a name="configuring-telegram-manually"></a>
<!-- #### Configuring Telegram Manually -->
#### Configuring Telegram Manually

<!-- If you'd rather configure the bot yourself, send `/newbot` to [@BotFather](https://t.me/botfather). Add the bot's token, its username without the `@`, and a random webhook secret to `.env`. Telegram allows letters, numbers, underscores, and hyphens in the secret: -->
ボットを自分で設定したい場合は、[@BotFather](https://t.me/botfather) に `/newbot` を送信してください。ボットのトークン、`@` を除いたユーザー名、ランダムな Webhook シークレットを `.env` に追加してください。Telegram では、シークレットに英字、数字、アンダースコア、ハイフンを使用できます。

```ini
TELEGRAM_BOT_TOKEN=123456789:your-bot-token
TELEGRAM_BOT_USERNAME=support_bot
TELEGRAM_WEBHOOK_SECRET=your-random-secret
```

<!-- Next, register the bot's webhook URL and secret with Telegram, substituting your bot token, webhook URL, and secret: -->
次に、ボットのトークン、Webhook URL、シークレットをご自身のものに置き換えて、ボットの Webhook URL とシークレットを Telegram に登録してください。

```shell
curl -X POST "https://api.telegram.org/bot<your-bot-token>/setWebhook" \
    -d "url=https://example.com/converse/support/telegram" \
    -d "secret_token=<your-webhook-secret>" \
    -d "allowed_updates=[\"message\",\"edited_message\",\"channel_post\",\"edited_channel_post\",\"callback_query\",\"message_reaction\"]"
```

<!-- By default, Telegram's privacy mode limits a bot to group messages aimed directly at it, such as commands and replies to the bot. To receive every message in a group, send `/setprivacy` to BotFather, choose "Disable", then remove the bot from each group and add it back. Telegram also delivers reaction events only to bots that are group administrators. -->
デフォルトでは、Telegramのプライバシーモードにより、ボットが受信できるグループメッセージは、コマンドやボットへの返信など、ボットに直接向けられたものに制限されます。グループ内のすべてのメッセージを受信するには、BotFatherに`/setprivacy`を送信し、「Disable」を選択してから、各グループからボットを削除して再度追加してください。また、Telegramはグループ管理者であるボットにのみリアクションイベントを配信します。

<!-- On Telegram, each chat is a channel. In a group with topics enabled, each topic is its own thread. Otherwise, the entire chat is a single thread. -->
Telegramでは、各チャットがチャネルです。トピックが有効なグループでは、各トピックがそれぞれ独立したスレッドになります。それ以外の場合は、チャット全体が1つのスレッドになります。

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- On GitHub, a repository is a channel, each issue or pull request is a thread, and each comment is a message. Your bot posts comments as a GitHub App. -->
GitHubでは、リポジトリがチャネル、各Issueまたはプルリクエストがスレッド、各コメントがメッセージです。ボットはGitHub Appとしてコメントを投稿します。

<!-- The fastest way to connect a GitHub bot is `converse:setup`. Make sure you've [registered your bot on the `github` connection](#webhooks) first, then run: -->
GitHubボットを接続する最も速い方法は`converse:setup`です。まず[registered your bot on the `github` connection](#webhooks)ことを確認してから、次を実行してください。

```shell
php artisan converse:setup github
```

<!-- The command opens a GitHub page prefilled with the permissions, events, and webhook URL your bot needs. Once you confirm on GitHub, the command writes `GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET` to `.env` and prints a link to install the app. -->
このコマンドは、ボットに必要な権限、イベント、Webhook URLがあらかじめ入力されたGitHubページを開きます。GitHubで確認すると、コマンドは`GITHUB_APP_ID`、`GITHUB_PRIVATE_KEY`、`GITHUB_WEBHOOK_SECRET`、`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`を`.env`に書き込み、アプリをインストールするためのリンクを表示します。

<a name="configuring-github-manually"></a>
<!-- #### Configuring GitHub Manually -->
#### Configuring GitHub Manually

<!-- If you'd rather create the GitHub App yourself, open **Settings > Developer settings > GitHub Apps** for your user or organization, click **New GitHub App**, and configure these settings: -->
GitHub Appを自分で作成したい場合は、ユーザーまたは組織の**Settings > Developer settings > GitHub Apps**を開き、**New GitHub App**をクリックして、次の設定を行ってください。

<div class="content-list" markdown="1">

<!--
- **Webhook URL**: Your bot's [webhook URL](#webhooks), such as `https://example.com/converse/support/github`.
- **Webhook secret**: A random string that Converse uses to verify each webhook.
- **Repository permissions**: "Read and write" for **Issues** and **Pull requests**, and "Read-only" for **Metadata**.
- **Subscribe to events**: **Issues**, **Issue comment**, **Pull request**, and **Pull request review comment**.
- **Where can this GitHub App be installed?**: "Any account" if the app should serve accounts other than your own.
-->
- **Webhook URL**: ボットの[webhook URL](#webhooks)。例：`https://example.com/converse/support/github`。
- **Webhook secret**: Converseが各Webhookの検証に使用するランダムな文字列。
- **Repository permissions**: **Issues**と**Pull requests**には「Read and write」、**Metadata**には「Read-only」。
- **Subscribe to events**: **Issues**、**Issue comment**、**Pull request**、**Pull request review comment**。
- **Where can this GitHub App be installed?**: 自分以外のアカウントでもアプリを利用する場合は「Any account」。

</div>

<!-- Once you create the app, copy its "App ID" and click **Generate a private key**. Install the app on the repositories your bot serves, then add the App ID, private key, and webhook secret to `.env`. Wrap the key in double quotes so it can span multiple lines, or pass a `file://` URL pointing to the key file: -->
アプリを作成したら、その「App ID」をコピーし、**Generate a private key**をクリックしてください。ボットが対応するリポジトリにアプリをインストールしてから、App ID、秘密鍵、Webhookシークレットを`.env`に追加してください。鍵を複数行にわたって記述できるように二重引用符で囲むか、鍵ファイルを指す`file://` URLを指定してください。

```ini
GITHUB_APP_ID=123456
GITHUB_WEBHOOK_SECRET=your-random-secret
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA...
-----END RSA PRIVATE KEY-----"

# Or...
GITHUB_PRIVATE_KEY=file:///path/to/your-app.private-key.pem
```

<!-- For repositories hosted on GitHub Enterprise Server, add a `base_url` option with your instance's API URL to the `github` connection in `config/converse.php`: -->
GitHub Enterprise Server でホストされているリポジトリでは、`config/converse.php` の `github` 接続に、インスタンスの API URL を指定した `base_url` オプションを追加します:

```php
'github' => [
    'driver' => 'github',
    // ...
    'base_url' => 'https://github.example.com/api/v3',
],
```

<a name="github-platform-differences"></a>
<!-- #### GitHub Platform Differences -->
#### GitHub Platform Differences

<!-- The body of an issue or pull request is the first message in its thread. Comments on a pull request's **Files changed** tab form separate threads, so your bot's reply appears under the review comment it answers. Converse treats both `@{slug}` and `@{slug}[bot]` as mentions, where `{slug}` is your GitHub App's slug. -->
Issue またはプルリクエストの本文は、そのスレッドの最初のメッセージです。プルリクエストの **Files changed** タブにあるコメントは個別のスレッドを形成するため、ボットの返信は返信先のレビューコメントの下に表示されます。Converse は `@{slug}` と `@{slug}[bot]` の両方をメンションとして扱います。ここで、`{slug}` は GitHub App のスラッグです。

<!-- GitHub renders comments as GitHub Flavored Markdown. Converse posts plain strings as literal text, so Markdown characters are escaped and `@` handles don't notify anyone. To format a comment or mention a user, send a [`Markdown` instance](#sending-messages). Converse also renders [cards](#cards) as Markdown, turning link buttons into links and other controls into bold labels. -->
GitHub はコメントを GitHub Flavored Markdown としてレンダリングします。Converse は通常の文字列をそのままのテキストとして投稿するため、Markdown の文字はエスケープされ、`@` ハンドルによる通知は誰にも送信されません。コメントを整形したり、ユーザーにメンションしたりするには、[`Markdown` instance](#sending-messages) を送信します。Converse は [cards](#cards) も Markdown としてレンダリングし、リンクボタンをリンクに、その他のコントロールを太字のラベルに変換します。

<!-- Because GitHub doesn't support interactive buttons, [tool approval](#tool-approvals) requests ask the user to reply with a word such as `approve` or `reject`. The reply may mention the bot, as in `@support approve`. -->
GitHub はインタラクティブなボタンをサポートしていないため、[tool approval](#tool-approvals) リクエストでは、`approve` や `reject` などの単語で返信するようユーザーに求めます。返信には、`@support approve` のようにボットへのメンションを含めることもできます。

<!-- On GitHub, an event's [user](#bot-events) `id` method returns the author's GitHub login, such as `taylorotwell`. -->
GitHub では、イベントの [user](#bot-events) の `id` メソッドは、`taylorotwell` などの投稿者の GitHub ログイン名を返します。

<!-- Your bot may add and remove the eight reactions GitHub supports, which map to these `Emoji` enum cases: `ThumbsUp`, `ThumbsDown`, `Laugh`, `Thinking`, `Heart`, `Party`, `Rocket`, and `Eyes`. GitHub doesn't deliver reaction events to your bot, and while your bot may edit an issue or pull request body, it can't delete it. To check which other features GitHub supports, check out the [capabilities](#capabilities) table. -->
ボットは、GitHub がサポートする8種類のリアクションを追加および削除できます。これらは次の`Emoji`列挙型のケースに対応します。`ThumbsUp`、`ThumbsDown`、`Laugh`、`Thinking`、`Heart`、`Party`、`Rocket`、`Eyes`。GitHub はリアクションイベントをボットに配信しません。また、ボットは issue やプルリクエストの本文を編集できますが、削除はできません。GitHub がサポートするその他の機能については、[capabilities](#capabilities)の表を参照してください。

<a name="microsoft-teams"></a>
<!-- ### Microsoft Teams -->
### Microsoft Teams

<!-- On Microsoft Teams, a personal chat with your bot is a direct message, and a group chat is a channel with a single thread. In a Teams channel, each post and its replies form a thread, so your bot answers in the reply chain where it was mentioned. -->
Microsoft Teamsでは、ボットとの個人チャットはダイレクトメッセージであり、グループチャットは単一のスレッドを持つチャネルです。Teamsのチャネルでは、各投稿とその返信がスレッドを形成するため、ボットはメンションされた返信チェーン内で回答します。

<!-- The fastest way to connect a Teams bot is `converse:setup`. Make sure you've [registered your bot on the `teams` connection](#webhooks) first, then run: -->
Teamsボットに接続する最も簡単な方法は`converse:setup`です。まず[registered your bot on the `teams` connection](#webhooks)ことを確認してから、次のコマンドを実行します。

```shell
php artisan converse:setup teams
```

<!-- You'll need a Microsoft 365 account that may upload custom Teams apps. The command can't set the bot's messaging endpoint for you, so it shows your webhook URL and walks you through creating the bot in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots). Once you paste the bot ID, client secret, and tenant ID, the command checks them with Microsoft Entra and writes `TEAMS_CLIENT_ID`, `TEAMS_CLIENT_SECRET`, and `TEAMS_TENANT_ID` to `.env`. -->
カスタムTeamsアプリをアップロードできるMicrosoft 365アカウントが必要です。このコマンドではボットのメッセージングエンドポイントを設定できないため、Webhook URLを表示し、[Teams Developer Portal](https://dev.teams.microsoft.com/bots)でボットを作成する手順を案内します。ボットID、クライアントシークレット、テナントIDを貼り付けると、コマンドはMicrosoft Entraでそれらを確認し、`TEAMS_CLIENT_ID`、`TEAMS_CLIENT_SECRET`、`TEAMS_TENANT_ID`を`.env`に書き込みます。

<a name="configuring-microsoft-teams-manually"></a>
<!-- #### Configuring Microsoft Teams Manually -->
#### Configuring Microsoft Teams Manually

<!-- If you'd rather configure the bot yourself, open **Tools > Bot management** in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots) and create a new bot. Under **Configure**, choose **HTTPS endpoint** and enter your bot's [webhook URL](#webhooks), such as `https://example.com/converse/support/teams`. Under **Client secrets**, add a secret and copy its value. Then add the bot ID, the secret, and your Microsoft Entra tenant ID to `.env`: -->
ボットを自分で設定する場合は、[Teams Developer Portal](https://dev.teams.microsoft.com/bots)で**Tools > Bot management**を開き、新しいボットを作成します。**Configure**で**HTTPS endpoint**を選択し、ボットの[webhook URL](#webhooks)を入力します。例えば、`https://example.com/converse/support/teams`です。**Client secrets**でシークレットを追加し、その値をコピーします。次に、ボットID、シークレット、Microsoft EntraテナントIDを`.env`に追加します。

```ini
TEAMS_CLIENT_ID=00000000-0000-0000-0000-000000000000
TEAMS_CLIENT_SECRET=your-client-secret
TEAMS_TENANT_ID=00000000-0000-0000-0000-000000000000
```

<!-- To message the bot, add it to a Teams app under **Apps > App features > Bot** in the Developer Portal and choose **Preview in Teams**. -->
ボットにメッセージを送信するには、Developer Portalの**Apps > App features > Bot**でTeamsアプリにボットを追加し、**Preview in Teams**を選択します。

<!--
> [!WARNING]
> When `TEAMS_TENANT_ID` is empty, the bot is multi-tenant and accepts messages from any Microsoft 365 organization that installs it. Set the tenant ID to limit the bot to your own organization.
-->
> [!WARNING]
> `TEAMS_TENANT_ID`が空の場合、ボットはマルチテナントとなり、インストールしたすべてのMicrosoft 365組織からのメッセージを受け入れます。ボットを自分の組織に限定するには、テナントIDを設定します。

<a name="microsoft-teams-platform-differences"></a>
<!-- #### Microsoft Teams Platform Differences -->
#### Microsoft Teams Platform Differences

<!-- By default, Teams sends your bot only the channel and group chat messages that mention it. Converse removes the bot's own mention from the message text, and turns mentions of other people into `@Name`. -->
デフォルトでは、Teamsはボットをメンションしたチャネルおよびグループチャットのメッセージのみをボットに送信します。Converseはメッセージテキストからボット自身へのメンションを削除し、他の人へのメンションを`@Name`に変換します。

<!-- On Teams, an event's [user](#bot-events) `id` method returns the person's Microsoft Entra object ID, or their Teams user ID when Teams doesn't send one. Converse posts plain strings as plain text. To format a message or mention a user, send a [`Markdown` instance](#sending-messages). -->
Teamsでは、イベントの[user](#bot-events)の`id`メソッドは、その人のMicrosoft EntraオブジェクトIDを返します。TeamsがオブジェクトIDを送信しない場合は、その人のTeamsユーザーIDを返します。Converseは通常の文字列をプレーンテキストとして投稿します。メッセージを整形したり、ユーザーをメンションしたりするには、[`Markdown` instance](#sending-messages)を送信します。

<!-- Converse renders [cards](#cards) as Adaptive Cards, so buttons, menus, and [tool approvals](#tool-approvals) work as they do on Slack. Teams bots can't add reactions or send ephemeral messages, and Converse doesn't download files users send on Teams. To check which other features Teams supports, check out the [capabilities](#capabilities) table. -->
Converse は [cards](#cards) を Adaptive Cards としてレンダリングするため、ボタン、メニュー、[tool approvals](#tool-approvals) は Slack と同じように動作します。Teams のボットはリアクションの追加やエフェメラルメッセージの送信ができず、Converse は Teams でユーザーが送信したファイルをダウンロードしません。Teams がサポートするその他の機能については、[capabilities](#capabilities) の表を確認してください。

<a name="github-installation-tokens"></a>
<!-- #### GitHub Installation Tokens -->
#### GitHub Installation Tokens

<!-- Sometimes another GitHub client, such as GitHub's MCP server, should act as your bot. Instead of signing a GitHub App token yourself, you may ask the GitHub driver for an installation access token using the `installationToken` method. Since `Converse::connection` may return any driver, check for the `GithubDriver` before calling it: -->
GitHub の MCP サーバのような別の GitHub クライアントをボットとして動作させるべき場合があります。GitHub App トークンに自分で署名する代わりに、`installationToken` メソッドを使用して GitHub ドライバからインストールアクセストークンを取得できます。`Converse::connection` は任意のドライバを返す可能性があるため、メソッドを呼び出す前に `GithubDriver` を確認してください。

```php
use Laravel\Converse\Drivers\Github\GithubDriver;
use Laravel\Converse\Facades\Converse;

$github = Converse::connection('github');

if ($github instanceof GithubDriver) {
    $token = $github->installationToken('laravel/converse');
}
```

<!-- By default, the token can only reach the repository you name, which makes it safe to hand to an agent's tools. If the client needs every repository your GitHub App's installation serves, set the `scoped` argument to `false`. Converse then returns the same token it uses for its own GitHub requests: -->
デフォルトでは、トークンは指定したリポジトリにしかアクセスできないため、エージェントのツールに安全に渡せます。クライアントが GitHub App のインストール対象となるすべてのリポジトリにアクセスする必要がある場合は、`scoped` 引数を `false` に設定してください。Converse は、自身の GitHub リクエストに使用するものと同じトークンを返します。

```php
$token = $github->installationToken('laravel/converse', scoped: false);
```

<!-- GitHub installation tokens expire after an hour. Converse caches each token and replaces it before it expires, so you should call `installationToken` each time you need a token instead of storing the value yourself. -->
GitHub インストールトークンは1時間後に期限切れになります。Converse は各トークンをキャッシュし、期限が切れる前に置き換えるため、値を自分で保存する代わりに、トークンが必要になるたびに `installationToken` を呼び出してください。

<a name="defining-bots"></a>
<!-- ## Defining Bots -->
## Defining Bots

<!-- You register bots in `routes/bot.php` with the `Converse` facade. Running `converse:install` already registers the `assistant` bot there: -->
`Converse`ファサードを使って、`routes/bot.php`にボットを登録します。`converse:install`を実行すると、そこに`assistant`ボットが登録されます。

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', Assistant::class)
    ->connections([
        'web',
        // 'slack',
        // 'telegram',
    ]);
```

<!-- Every bot has a name, one or more [connections](#configuration), and either an AI agent or a handler that answers incoming messages: -->
すべてのボットには名前、1つ以上の[connections](#configuration)、そして受信メッセージに応答するAIエージェントまたはハンドラーがあります。

<div class="content-list" markdown="1">

<!--
- An **agent bot** answers messages with an [AI agent](#ai-agents) and is registered with `Converse::agent`. Choose an agent bot for open-ended conversations, such as answering support questions.
- A **handler bot** answers messages with a PHP [handler](#handlers) class you write and is registered with `Converse::bot`. Choose a handler bot for predictable commands and workflows, such as running a deployment when someone types `/deploy`.
-->
- **エージェントボット**は[AI agent](#ai-agents)を使ってメッセージに応答し、`Converse::agent`で登録します。サポートに関する質問への回答など、自由な形式の会話にはエージェントボットを選んでください。
- **ハンドラーボット**は自分で記述したPHPの[handler](#handlers)クラスを使ってメッセージに応答し、`Converse::bot`で登録します。誰かが`/deploy`と入力したときにデプロイを実行するなど、動作が予測可能なコマンドやワークフローにはハンドラーボットを選んでください。

</div>

<!-- An agent bot can also pair with a handler for specific events such as slash commands. To learn how they work together, check out [combining agents and handlers](#combining-agents-and-handlers). -->
エージェントボットは、スラッシュコマンドなどの特定のイベントに対応するハンドラーと組み合わせることもできます。両者の連携については、[combining agents and handlers](#combining-agents-and-handlers)を参照してください。

<!-- Generate an agent with `php artisan make:bot SupportAgent --agent`, or a handler with `php artisan make:bot DeployBot`. To learn how to customize each class, check out [agent bots](#agent-bots) and [creating handlers](#creating-handlers). Register them in `routes/bot.php` using `connection` for one or more connection names, or `connections` for an array: -->
`php artisan make:bot SupportAgent --agent`でエージェントを生成するか、`php artisan make:bot DeployBot`でハンドラーを生成してください。各クラスのカスタマイズ方法については、[agent bots](#agent-bots)と[creating handlers](#creating-handlers)を参照してください。1つ以上の接続名を指定する場合は`connection`を、配列を指定する場合は`connections`を使って、`routes/bot.php`に登録します。

```php
use App\Ai\Agents\SupportAgent;
use App\Bots\DeployBot;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack', 'telegram');

Converse::bot('deploy', DeployBot::class)
    ->connection('slack');
```

<!-- Each time a bot answers new messages in a thread is called a "turn". Converse runs at most one turn per thread at a time. -->
ボットがスレッド内の新しいメッセージに応答する1回分を「ターン」と呼びます。Converseは、スレッドごとに同時に最大1つのターンを実行します。

<!-- To inspect every registered bot and its connections, run the `converse:list` Artisan command: -->
登録されているすべてのボットとその接続を確認するには、`converse:list` Artisanコマンドを実行してください。

```shell
php artisan converse:list
```

<a name="chatting-from-the-terminal"></a>
<!-- ### Chatting From the Terminal -->
### Chatting From the Terminal

<!-- While building a bot, you can chat with it locally in your terminal using `converse:chat`: -->
ボットの開発中は、`converse:chat`を使用して、ローカルのターミナルでボットとチャットできます。

```shell
php artisan converse:chat support
```

<!-- To chat as one of your application's users, pass the user's ID to `--user`. Converse loads the user through the guard configured on the bot's `web` connection, or your application's default guard, and runs it through your [user resolver](#identifying-web-users) if you've defined one. Each bot event's `user` method returns that user, and an agent bot receives them as its [`$participant`](#agent-bots), as on the `web` connection: -->
アプリケーションのユーザーの1人としてチャットするには、ユーザーIDを`--user`に渡します。Converseは、ボットの`web`接続に設定されたガード、またはアプリケーションのデフォルトガードを通じてユーザーを読み込み、[user resolver](#identifying-web-users)を定義している場合はそれを通じてユーザーを処理します。各ボットイベントの`user`メソッドはそのユーザーを返し、エージェントボットは`web`接続の場合と同様に、そのユーザーを[`$participant`](#agent-bots)として受け取ります。

```shell
php artisan converse:chat support --user=1
```

<!-- Terminal chat runs synchronously in your shell, so it doesn't need a chat platform, a deployment, or a queue worker. For agent bots, it also prints each tool call the agent makes. -->
ターミナルチャットはシェル内で同期的に実行されるため、チャットプラットフォーム、デプロイ、キューワーカーは必要ありません。エージェントボットの場合は、エージェントが行う各ツール呼び出しも出力されます。

<!-- Every line you type arrives as a direct message. If a handler implements `HandlesMentions` without implementing `HandlesDirectMessages` or `HandlesMessages`, Converse delivers terminal messages to `handleMention`, so the handler generated by `make:bot` answers them out of the box. -->
入力した各行はダイレクトメッセージとして届きます。ハンドラーが`HandlesDirectMessages`も`HandlesMessages`も実装せずに`HandlesMentions`を実装している場合、Converseはターミナルからのメッセージを`handleMention`に渡すため、`make:bot`で生成されたハンドラーはそのままで応答できます。

<!-- Lines starting with `/` arrive as slash commands, except for built-in terminal chat commands, which you can list by typing `/help`. Type `exit` or press Escape to leave the chat. The command prints the thread's ID so you can resume the conversation later with `--thread`. When resuming a user conversation, pass the same `--user` ID you started with. -->
`/`で始まる行はスラッシュコマンドとして届きます。ただし、組み込みのターミナルチャットコマンドは例外で、`/help`と入力すると一覧を表示できます。チャットを終了するには、`exit`と入力するか、Escapeキーを押します。このコマンドはスレッドのIDを出力するため、後で`--thread`を使用して会話を再開できます。ユーザーの会話を再開する際は、開始時と同じ`--user` IDを渡してください。

<!-- You may omit the bot name when your application defines only one bot. You may also pass a message as the second argument to send a single prompt, print the reply, and exit: -->
アプリケーションで定義しているボットが1つだけの場合は、ボット名を省略できます。また、2番目の引数としてメッセージを渡すことで、プロンプトを1つ送信し、返信を出力して終了することもできます。

```shell
php artisan converse:chat support "Where is my order?"
```

<a name="debouncing-messages"></a>
<!-- ### Debouncing Messages -->
### Debouncing Messages

<!-- People often send several short messages in a row instead of one paragraph. Call `debounce` to wait a few seconds after a message arrives before starting a turn, so Converse groups follow-up messages into the same turn: -->
人は、1つの段落を送る代わりに、短いメッセージを連続して送ることがよくあります。`debounce`を呼び出すと、メッセージが届いてからターンを開始するまで数秒間待機し、Converseが後続のメッセージを同じターンにまとめます。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->debounce(3);
```

<!-- To apply a default debounce delay to every bot, set `CONVERSE_TURN_DEBOUNCE` in `.env`. -->
すべてのボットにデフォルトのデバウンス遅延を適用するには、`.env`で`CONVERSE_TURN_DEBOUNCE`を設定します。

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Middleware let you inspect, transform, or drop incoming bot events before your bot handles them. Generate a middleware class in `app/Bots/Middleware` with `make:bot-middleware`: -->
ミドルウェアを使うと、ボットが受信イベントを処理する前に、そのイベントを検査、変換、または破棄できます。`make:bot-middleware`を使って、`app/Bots/Middleware`にミドルウェアクラスを生成します。

```shell
php artisan make:bot-middleware EnsureUserIsEmployee
```

<!-- Call `$next($event)` to pass the event to your bot, or return `null` to drop it: -->
`$next($event)`を呼び出すとイベントをボットに渡し、`null`を返すとイベントを破棄します。

```php
<?php

namespace App\Bots\Middleware;

use Closure;
use Laravel\Converse\Contracts\BotEvent;

class EnsureUserIsEmployee
{
    /**
     * Handle an incoming bot event.
     */
    public function handle(BotEvent $event, Closure $next): mixed
    {
        if (! in_array($event->user()->id(), config('services.slack.employees', []))) {
            return null;
        }

        return $next($event);
    }
}
```

<!-- Attach middleware to a bot in `routes/bot.php` with `middleware`, which accepts class names, closures, and middleware instances: -->
`routes/bot.php`で`middleware`を使ってボットにミドルウェアを適用します。クラス名、クロージャ、ミドルウェアのインスタンスを指定できます。

```php
use App\Ai\Agents\SupportAgent;
use App\Bots\Middleware\EnsureUserIsEmployee;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->middleware(EnsureUserIsEmployee::class);
```

<!-- For example, to restrict a bot to direct messages, pass a closure that drops every other event: -->
たとえば、ボットをダイレクトメッセージに限定するには、それ以外のすべてのイベントを破棄するクロージャを渡します。

```php
use App\Ai\Agents\SupportAgent;
use Closure;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->middleware(function (BotEvent $event, Closure $next) {
        return $event->isDirectMessage() ? $next($event) : null;
    });
```

<!-- When Converse [batches](#batched-messages) messages that arrive mid-turn into the next turn, your middleware runs once for each message in the batch. A message your middleware drops is left out of the turn, and the newest message that passes drives it. -->
Converseがターンの途中で届いたメッセージを次のターンに[batches](#batched-messages)すると、ミドルウェアはバッチ内の各メッセージに対して1回ずつ実行されます。ミドルウェアが破棄したメッセージはそのターンから除外され、通過した最新のメッセージがそのターンを駆動します。

<!-- Middleware also runs for [scheduled](#scheduled-turns) and [prompted](#prompting-agents) turns, where the user is anonymous, so `EnsureUserIsEmployee` above would drop them. Check `$event->isScheduled()` if you want to let those turns through. -->
ミドルウェアは[scheduled](#scheduled-turns)および[prompted](#prompting-agents)ターンでも実行されます。これらのターンではユーザーが匿名であるため、上記の`EnsureUserIsEmployee`はこれらを破棄します。これらのターンを通過させたい場合は、`$event->isScheduled()`を確認してください。

<a name="ai-agents"></a>
<!-- ## AI Agents -->
## AI Agents

<!-- Any agent built with the [Laravel AI SDK](/docs/13.x/ai-sdk) can answer a bot's messages. Converse installs the AI SDK as a dependency, and `converse:install` publishes the migrations agents need to store conversation history. -->
[Laravel AI SDK](/docs/13.x/ai-sdk)で構築されたエージェントは、どれでもボットのメッセージに応答できます。ConverseはAI SDKを依存関係としてインストールし、`converse:install`はエージェントが会話履歴を保存するために必要なマイグレーションを公開します。

<a name="agent-bots"></a>
<!-- ### Agent Bots -->
### Agent Bots

<!-- An agent that answers a bot's messages should use the AI SDK's [`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) trait so it keeps earlier messages from each thread in its conversation history. Running `make:bot` with `--agent` generates an agent with that trait already applied, or you may generate one with the AI SDK's `make:agent` command and add the trait yourself: -->
ボットのメッセージに応答するエージェントは、各スレッドの過去のメッセージを会話履歴に保持するために、AI SDKの[`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations)トレイトを使用する必要があります。`make:bot`を`--agent`付きで実行すると、そのトレイトが適用済みのエージェントが生成されます。または、AI SDKの`make:agent`コマンドでエージェントを生成し、自分でトレイトを追加することもできます。

```shell
php artisan make:bot SupportAgent --agent
```

<!-- Once registered with `Converse::agent`, the agent answers mentions, direct messages, and messages in subscribed threads, and Converse shows a typing indicator while it works. Unlike a handler bot, an agent bot doesn't wait for an in-progress turn to finish: if a new message arrives mid-turn, Converse stops the current turn and starts a new one with every waiting message. Stopping a turn won't undo work that a tool has already executed. -->
`Converse::agent`で登録すると、エージェントはメンション、ダイレクトメッセージ、購読中のスレッド内のメッセージに応答し、Converseは処理中に入力インジケーターを表示します。ハンドラーボットとは異なり、エージェントボットは進行中のターンが終わるのを待ちません。ターンの途中で新しいメッセージが届くと、Converseは現在のターンを停止し、待機中のすべてのメッセージを含めて新しいターンを開始します。ターンを停止しても、ツールがすでに実行した作業は取り消されません。

<!-- On Slack, Telegram, and `converse:chat`, agent bots don't answer slash commands. To handle slash commands, [pair the agent with a handler](#combining-agents-and-handlers) that implements `HandlesCommands`. On the `web` connection, a message starting with `/` is treated as a slash command only when the bot's handler implements `HandlesCommands`. Otherwise, it reaches the agent as a regular message. -->
Slack、Telegram、`converse:chat`では、エージェントボットはスラッシュコマンドに応答しません。スラッシュコマンドを処理するには、`HandlesCommands`を実装する[pair the agent with a handler](#combining-agents-and-handlers)。`web`接続では、`/`で始まるメッセージは、ボットのハンドラーが`HandlesCommands`を実装している場合にのみスラッシュコマンドとして扱われます。それ以外の場合は、通常のメッセージとしてエージェントに届きます。

<!-- By default, an agent bot subscribes to every thread where someone mentions it, so follow-up replies don't need another mention. Call `unsubscribeFromMentions` in `routes/bot.php` to require a mention on every message: -->
デフォルトでは、エージェントボットは自分がメンションされたすべてのスレッドを購読するため、その後の返信で再度メンションする必要はありません。すべてのメッセージでメンションを必須にするには、`routes/bot.php`で`unsubscribeFromMentions`を呼び出します。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->unsubscribeFromMentions();
```

<!-- If you need to choose which agent handles a turn at runtime, pass a closure to `Converse::agent`. Converse passes the current `Thread` to the closure: -->
ターンを処理するエージェントを実行時に選択する必要がある場合は、`Converse::agent`にクロージャを渡します。Converseは現在の`Thread`をクロージャに渡します。

```php
use App\Ai\Agents\ConciergeAgent;
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;

Converse::agent('support', fn (Thread $thread) => $thread->isDirectMessage()
    ? new ConciergeAgent
    : new SupportAgent
)->connection('slack');
```

<!-- Your closure may also declare a `$message` parameter to receive the newest `BotEvent`, such as to pass the sender to your agent. On scheduled and [prompted](#prompting-agents) turns, that user is anonymous: -->
クロージャでは、`$message`パラメーターを宣言して最新の`BotEvent`を受け取ることもできます。たとえば、送信者をエージェントに渡す場合に使用します。スケジュールされたターンおよび[prompted](#prompting-agents)のターンでは、そのユーザーは匿名です。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', fn (BotEvent $message) => new SupportAgent($message->user()))
    ->connection('slack');
```

<!-- On the [`web` connection](#web-chat), or when [chatting from the terminal](#chatting-from-the-terminal) with `--user`, your closure may also declare a `$participant` parameter to receive the chat's owner. Typically, this is your application's authenticated user, so you can pass them to your agent and its tools to scope queries to their own records: -->
[`web` connection](#web-chat)では、または`--user`を使用して[chatting from the terminal](#chatting-from-the-terminal)場合、クロージャで`$participant`パラメーターを宣言してチャットの所有者を受け取ることもできます。通常、これはアプリケーションの認証済みユーザーなので、エージェントとそのツールに渡すことで、クエリの対象をそのユーザー自身のレコードに限定できます。

```php
use App\Ai\Agents\Assistant;
use App\Models\User;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', fn (?User $participant) => new Assistant($participant))
    ->connection('web');
```

<!--
> [!WARNING]
> Web turns run on your queue, where no user is authenticated, so `auth()->user()` returns `null` inside your agent and its tools. Pass `$participant` to your agent instead. `$participant` is `null` for [guests](#allowing-guests) and on other connections unless you chat from the terminal with `--user`.
-->
> [!WARNING]
> Webのターンはキュー上で実行され、そこではユーザーが認証されていないため、エージェントとそのツール内では`auth()->user()`は`null`を返します。代わりに`$participant`をエージェントに渡してください。[guests](#allowing-guests)の場合、および他の接続では、`--user`を使用してターミナルからチャットする場合を除き、`$participant`は`null`です。

<a name="agent-tools"></a>
<!-- ### Agent Tools -->
### Agent Tools

<!-- Converse gives every agent bot built-in tools for interacting with the current thread. With these tools, an agent can read thread history, look up users and channels, download attachments, add and remove reactions, and manage thread subscriptions. The tools are grouped by capability: -->
Converseは、現在のスレッドを操作するための組み込みツールをすべてのエージェントボットに提供します。これらのツールを使用すると、エージェントはスレッド履歴の読み取り、ユーザーやチャンネルの検索、添付ファイルのダウンロード、リアクションの追加と削除、スレッドの購読の管理を行えます。ツールは機能別にグループ化されています。

<div class="overflow-auto">

<!--
| Group | Tools | Enabled by Default |
| --- | --- | --- |
| `threadContext` | `ListMessages`, `ListUsers`, `GetUser`, `GetChannel`, `DownloadAttachment` | Yes |
| `reactions` | `AddReaction`, `RemoveReaction` | Yes |
| `subscriptions` | `Subscribe`, `Unsubscribe` | Yes |
| `messaging` | `SendMessage`, `EditMessage`, `DeleteMessage`, `UpdateStatus` | No |
| `cards` | `SendCard`, `EditCard` | No |
-->
| グループ | ツール | デフォルトで有効 |
| --- | --- | --- |
| `threadContext` | `ListMessages`, `ListUsers`, `GetUser`, `GetChannel`, `DownloadAttachment` | はい |
| `reactions` | `AddReaction`, `RemoveReaction` | はい |
| `subscriptions` | `Subscribe`, `Unsubscribe` | はい |
| `messaging` | `SendMessage`, `EditMessage`, `DeleteMessage`, `UpdateStatus` | いいえ |
| `cards` | `SendCard`, `EditCard` | いいえ |

</div>

<!-- Converse registers only the tools supported in the current thread. For example, reaction tools are registered only when the platform supports [reactions](#capabilities), and `ListUsers`, `GetChannel`, `Subscribe`, and `Unsubscribe` aren't registered in direct messages. Because a web chat has a single user and no channel, agents on the `web` connection receive none of the default tools. -->
Converseは、現在のスレッドでサポートされているツールのみを登録します。たとえば、リアクションツールはプラットフォームが[reactions](#capabilities)をサポートしている場合にのみ登録され、`ListUsers`、`GetChannel`、`Subscribe`、`Unsubscribe`はダイレクトメッセージでは登録されません。Webチャットにはユーザーが1人しかおらず、チャンネルもないため、`web`接続のエージェントにはデフォルトのツールが一切提供されません。

<!-- To disable specific default tools for an agent bot, call `withoutTools` in `routes/bot.php`: -->
エージェントボットで特定のデフォルトツールを無効にするには、`routes/bot.php`で`withoutTools`を呼び出します。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Ai\Tools\Subscribe;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->withoutTools([Subscribe::class]);
```

<!-- The `messaging` and `cards` groups are disabled by default. To enable them, return them from your agent's `tools` method using `Converse::tools()`: -->
`messaging`と`cards`のグループは、デフォルトでは無効です。有効にするには、`Converse::tools()`を使用してエージェントの`tools`メソッドからそれらを返します。

```php
use Laravel\Converse\Facades\Converse;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        ...Converse::tools()->messaging(),
        ...Converse::tools()->cards(),
    ];
}
```

<!-- The `cards` tools let an agent send interactive [cards](#cards) with buttons. Clicking one of those buttons starts a new turn for the agent. To handle button clicks with your own PHP code instead, [pair the agent with a handler](#combining-agents-and-handlers) that implements [`HandlesActions`](#handling-button-clicks). Converse still handles tool approval buttons automatically. -->
`cards`ツールを使用すると、エージェントはボタン付きのインタラクティブな[cards](#cards)を送信できます。いずれかのボタンをクリックすると、エージェントの新しいターンが始まります。代わりに独自のPHPコードでボタンのクリックを処理するには、[`HandlesActions`](#handling-button-clicks)を実装した[pair the agent with a handler](#combining-agents-and-handlers)。ツールの承認ボタンは、引き続きConverseが自動的に処理します。

<!-- On Slack, you may also return `SendEphemeralMessage` from your agent's `tools` method to send a reply visible only to the user who started the turn. Unlike the grouped tools, `SendEphemeralMessage` [requires approval](#tool-approvals) by default. Call `withoutApproval` if the agent should send ephemeral messages without asking: -->
Slackでは、エージェントの`tools`メソッドから`SendEphemeralMessage`を返すことで、そのターンを開始したユーザーにのみ表示される返信を送信することもできます。グループ化されたツールとは異なり、`SendEphemeralMessage`はデフォルトで[requires approval](#tool-approvals)。エージェントが確認せずにエフェメラルメッセージを送信する必要がある場合は、`withoutApproval`を呼び出します。

```php
use Laravel\Converse\Ai\Tools\Slack\SendEphemeralMessage;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        (new SendEphemeralMessage)->withoutApproval(),
    ];
}
```

<!-- Your own [AI SDK tools](/docs/13.x/ai-sdk#tools) run alongside Converse's tools. To register a custom tool conditionally based on the thread, add a `shouldRegister` method to the tool. Converse passes the current `Thread`, injects any other type-hinted dependencies from the [service container](/docs/13.x/container), and registers the tool only when the method returns `true`: -->
独自の[AI SDK tools](/docs/13.x/ai-sdk#tools)はConverseのツールと並行して実行されます。スレッドに基づく条件付きでカスタムツールを登録するには、ツールに`shouldRegister`メソッドを追加します。Converseは現在の`Thread`を渡し、型ヒントが指定されたその他の依存関係を[service container](/docs/13.x/container)から注入し、メソッドが`true`を返す場合にのみツールを登録します。

```php
use Laravel\Converse\Enums\Capability;
use Laravel\Converse\Thread;

/**
 * Determine if the tool should be registered for the given thread.
 */
public function shouldRegister(Thread $thread): bool
{
    return $thread->supports(Capability::EditMessage);
}
```

<!-- Converse calls `shouldRegister` only when a bot is answering a thread. If you prompt the agent directly, as in `(new SupportAgent)->prompt('...')`, your custom tool is always registered, while the groups returned by `Converse::tools()` are empty because they require an active thread. -->
Converseは、ボットがスレッドに応答している場合にのみ`shouldRegister`を呼び出します。`(new SupportAgent)->prompt('...')`のようにエージェントに直接プロンプトを送信した場合、カスタムツールは常に登録されますが、`Converse::tools()`が返すグループはアクティブなスレッドを必要とするため空になります。

<a name="using-the-current-thread-in-tools"></a>
<!-- #### Using the Current Thread in Tools -->
#### Using the Current Thread in Tools

<!-- Your custom tools can also act on the current thread, such as sending a card. Resolve `Laravel\Converse\ThreadContext` from the [service container](/docs/13.x/container) and call its `thread` method, which returns `null` when you prompt the agent directly outside a bot: -->
カスタムツールは、カードの送信など、現在のスレッドに対する操作も実行できます。[service container](/docs/13.x/container)から`Laravel\Converse\ThreadContext`を解決し、その`thread`メソッドを呼び出します。このメソッドは、ボットの外部でエージェントに直接プロンプトを送信した場合、`null`を返します。

```php
use App\Models\Order;
use Laravel\Ai\Tools\Request;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Cards\Text;
use Laravel\Converse\ThreadContext;
use Stringable;

/**
 * Execute the tool.
 */
public function handle(Request $request): Stringable|string
{
    $thread = app(ThreadContext::class)->thread();

    if ($thread === null) {
        return 'This tool may only be used in a chat.';
    }

    $order = Order::findOrFail($request['order_id']);

    $thread->send(
        Card::make("Order #{$order->id}")
            ->withChildren(Text::make("**Total:** {$order->total}"))
            ->withFallback("Order #{$order->id}"),
    );

    return 'The order card was sent.';
}
```

<a name="tool-approvals"></a>
<!-- ### Tool Approvals -->
### Tool Approvals

<!-- Whenever an agent bot calls a tool that [requires approval](/docs/13.x/ai-sdk#human-tool-approval), Converse pauses the turn and sends a card with **Approve** and **Reject** buttons. Once the user responds, Converse resumes the turn. Your own tools that require approval work automatically with no extra configuration. -->
エージェントボットが[requires approval](/docs/13.x/ai-sdk#human-tool-approval)ツールを呼び出すたびに、Converseはターンを一時停止し、**承認**ボタンと**拒否**ボタンを備えたカードを送信します。ユーザーが応答すると、Converseはターンを再開します。承認が必要な独自のツールも、追加の設定なしで自動的に動作します。

<!--
> [!NOTE]
> Tool approvals require an agent that uses the `RemembersConversations` trait.
-->
> [!NOTE]
> ツールの承認には、`RemembersConversations`トレイトを使用するエージェントが必要です。

<!-- Converse's built-in tool groups don't require approval by default. To require approval for specific tools, pass their class names to `requireApproval` on the tool group: -->
Converseの組み込みツールグループは、デフォルトでは承認を必要としません。特定のツールで承認を必須にするには、そのクラス名をツールグループの`requireApproval`に渡します。

```php
use Laravel\Converse\Ai\Tools\SendMessage;
use Laravel\Converse\Facades\Converse;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        ...Converse::tools()->messaging()->requireApproval(SendMessage::class),
    ];
}
```

<!-- Calling `requireApproval` with no arguments requires approval for every tool in that group that supports it. The `threadContext` tools and `UpdateStatus` never require approval. -->
引数なしで`requireApproval`を呼び出すと、そのグループ内で承認に対応しているすべてのツールで承認が必須になります。`threadContext`ツールと`UpdateStatus`は、承認を必要とすることはありません。

<!-- Only the user whose message started the turn can answer the approval request. On [scheduled](#scheduled-turns) and [prompted](#prompting-agents) turns, where no user started the turn, anyone in the thread can answer. -->
承認リクエストに回答できるのは、ターンの開始につながったメッセージを送信したユーザーだけです。ユーザーが開始していない[scheduled](#scheduled-turns)ターンと[prompted](#prompting-agents)ターンでは、スレッド内の誰でも回答できます。

<!-- Users can answer by clicking a button or replying with a single word such as `yes`, `approve`, `no`, or `reject`. On platforms without buttons, such as [GitHub](#github-platform-differences), replying with text is the only option. -->
ユーザーは、ボタンをクリックするか、`yes`、`approve`、`no`、`reject`などの単語1つで返信することで回答できます。[GitHub](#github-platform-differences)などのボタンがないプラットフォームでは、テキストで返信する方法のみ利用できます。

<!-- The approval card shows all of the tool's arguments in full. If the arguments are too large for the platform to display, Converse refuses to run the tool and notifies the user in the thread that the request was too large to review. -->
承認カードには、ツールのすべての引数が省略されずに表示されます。引数が大きすぎてプラットフォームで表示できない場合、Converseはツールの実行を拒否し、リクエストが大きすぎて確認できなかったことをスレッド内でユーザーに通知します。

<!-- On chat platforms, pending approvals expire after one hour by default. To change that duration, add `approval_ttl` in seconds to the `turns` array in `config/converse.php`: -->
チャットプラットフォームでは、保留中の承認はデフォルトで1時間後に期限切れになります。この期間を変更するには、`config/converse.php`内の`turns`配列に`approval_ttl`を秒単位で追加します。

```php
'turns' => [
    // ...
    'approval_ttl' => 7200,
],
```

<!-- Converse dispatches `ApprovalRequested` and `ApprovalResolved` [events](/docs/13.x/events) on chat platforms as approvals are requested and decided. Register listeners in the `boot` method of `AppServiceProvider` to audit or log each decision: -->
Converseは、チャットプラットフォームで承認が要求され、決定されると、`ApprovalRequested`と`ApprovalResolved`の[events](/docs/13.x/events)をディスパッチします。各決定を監査またはログに記録するには、`AppServiceProvider`の`boot`メソッドでリスナーを登録します。

```php
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Laravel\Converse\Events\ApprovalResolved;

/**
 * Bootstrap any application services.
 */
public function boot(): void
{
    Event::listen(function (ApprovalResolved $event) {
        Log::info('Tool approval resolved.', ['approved' => $event->isApproved()]);
    });
}
```

<!-- On the `web` connection, the browser renders and submits approval requests instead, and Converse dispatches `WebApprovalRequested` and `WebApprovalResolved`. To handle approvals in your frontend, check out [approving tools in the browser](#approving-tools-in-the-browser). -->
`web`接続では、代わりにブラウザーが承認リクエストを表示して送信し、Converseが`WebApprovalRequested`と`WebApprovalResolved`をディスパッチします。フロントエンドで承認を処理するには、[approving tools in the browser](#approving-tools-in-the-browser)を参照してください。

<a name="scheduled-turns"></a>
<!-- ### Scheduled Turns -->
### Scheduled Turns

<!-- An agent bot can run on a schedule through Laravel's [task scheduler](/docs/13.x/scheduling). In `routes/bot.php`, call `schedule` with a prompt and an optional schedule name, call `in` to choose a destination, and chain any [scheduler frequency method](/docs/13.x/scheduling#schedule-frequency-options): -->
エージェントボットは、Laravelの[task scheduler](/docs/13.x/scheduling)を通じてスケジュールに従って実行できます。`routes/bot.php`で、プロンプトと任意のスケジュール名を指定して`schedule`を呼び出し、`in`を呼び出して送信先を選択し、任意の[scheduler frequency method](/docs/13.x/scheduling#schedule-frequency-options)をチェーンします。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->schedule('Summarize yesterday and flag anything unusual.', 'daily-summary')
    ->in('slack', '#general')
    ->weekdays()
    ->dailyAt('09:00');
```

<!-- The optional second argument names the schedule so you can trigger it with `converse:schedule:run`. Because the name defaults to the bot's name, give each schedule a unique name when a bot defines more than one. -->
省略可能な第2引数でスケジュールに名前を付けると、`converse:schedule:run`で実行できます。デフォルトではボットの名前が使われるため、ボットが複数のスケジュールを定義する場合は、それぞれに一意の名前を付けてください。

<!-- The `in` method accepts a channel ID or name such as `#general`, and on Slack it also accepts a username such as `@taylor` to send a direct message. You may chain `in` multiple times to target several destinations, after calling `connection`. -->
`in`メソッドは、チャンネルIDまたは`#general`のような名前を受け取ります。Slackでは、ダイレクトメッセージを送信するために、`@taylor`のようなユーザー名も受け取ります。`connection`を呼び出した後に`in`を複数回チェーンすると、複数の送信先を指定できます。

<!-- If the agent decides there's nothing to report, such as when asked to post failed deployments and none failed, Converse sends no message. When the agent does post, users can reply in that thread without mentioning the bot. -->
失敗したデプロイを投稿するよう求められたものの失敗したものがない場合など、エージェントが報告することはないと判断した場合、Converseはメッセージを送信しません。エージェントが投稿した場合、ユーザーはボットにメンションせずにそのスレッドで返信できます。

<!-- Schedules use your application's timezone by default. Set `CONVERSE_SCHEDULES_TIMEZONE` in `.env` to change the default for every schedule, or chain `timezone` onto a single schedule: -->
スケジュールは、デフォルトでアプリケーションのタイムゾーンを使用します。すべてのスケジュールのデフォルトを変更するには、`.env`で`CONVERSE_SCHEDULES_TIMEZONE`を設定します。または、個別のスケジュールに`timezone`をチェーンします。

```php
->weekdays()
->dailyAt('09:00')
->timezone('Europe/Lisbon');
```

<!-- To disable all scheduled turns, such as on your local machine, set `CONVERSE_SCHEDULES_ENABLED=false` in `.env`. -->
ローカルマシン上などで、スケジュールされたすべてのターンを無効にするには、`.env`で`CONVERSE_SCHEDULES_ENABLED=false`を設定します。

<!-- List every registered schedule with `converse:schedule:list`, or dispatch one immediately to your queue with `converse:schedule:run`: -->
`converse:schedule:list`で登録済みのすべてのスケジュールを一覧表示するか、`converse:schedule:run`でいずれかを即座にキューにディスパッチできます。

```shell
php artisan converse:schedule:list

php artisan converse:schedule:run support daily-summary
```

<!--
> [!NOTE]
> Scheduled turns require both a running [scheduler](/docs/13.x/scheduling#running-the-scheduler) and a queue worker.
-->
> [!NOTE]
> スケジュールされたターンには、実行中の[scheduler](/docs/13.x/scheduling#running-the-scheduler)とキューワーカーの両方が必要です。

<a name="prompting-agents"></a>
<!-- ### Prompting Agents -->
### Prompting Agents

<!-- When an event in your application should trigger an agent turn, such as a failed deployment inside an event listener or queued job, call `prompt` on a thread retrieved from the agent bot. Like scheduled turns, the prompted turn runs on your queue: -->
イベントリスナーやキューに入れられたジョブ内でのデプロイ失敗など、アプリケーション内のイベントをきっかけにエージェントのターンを開始するには、エージェントボットから取得したスレッドで`prompt`を呼び出します。スケジュールされたターンと同様に、プロンプトによって開始されたターンはキューで実行されます。

```php
use Laravel\Converse\Facades\Converse;

Converse::bot('support')
    ->thread('slack', '#deployments')
    ->prompt("Deployment {$deployment->id} failed. Find out why and tell the team.");
```

<!-- Pass a `key` argument to make the prompt idempotent. Converse ignores any subsequent prompt with the same key in the same thread, preventing a retried job from triggering duplicate turns: -->
プロンプトを冪等にするには、`key`引数を渡します。Converseは、同じスレッド内で同じキーを持つ後続のプロンプトをすべて無視し、再試行されたジョブによってターンが重複して開始されるのを防ぎます。

```php
->prompt('Summarize the incident.', key: "incident-{$incident->id}");
```

<!-- Unlike an incoming user message, a prompted turn waits for any active turn in the thread to finish instead of interrupting it. As with scheduled turns, Converse posts nothing if the agent decides there's nothing to report. -->
受信したユーザーメッセージとは異なり、プロンプトによって開始されたターンは、スレッド内で実行中のターンを中断せず、その終了を待ちます。スケジュールされたターンと同様に、報告することがないとエージェントが判断した場合、Converseは何も投稿しません。

<a name="handlers"></a>
<!-- ## Handlers -->
## Handlers

<!-- Handler bots answer messages with your own PHP code instead of an AI agent. For example, a handler bot might trigger a deployment when someone runs `/deploy`, or post an interactive card when an order needs review. -->
ハンドラーボットは、AIエージェントの代わりに独自のPHPコードでメッセージに応答します。たとえば、誰かが`/deploy`を実行したときにデプロイを開始したり、注文の確認が必要なときにインタラクティブなカードを投稿したりできます。

<a name="creating-handlers"></a>
<!-- ### Creating Handlers -->
### Creating Handlers

<!-- Generate a new handler in `app/Bots` using the `make:bot` Artisan command: -->
`make:bot` Artisanコマンドを使用して、`app/Bots`に新しいハンドラーを生成します。

```shell
php artisan make:bot DeployBot
```

<!-- Converse resolves handlers through the [service container](/docs/13.x/container), so you can type-hint any dependencies in the constructor. Implement the contract for each type of event your handler should receive: -->
Converseは[service container](/docs/13.x/container)を通じてハンドラーを解決するため、コンストラクターで任意の依存関係を型指定できます。ハンドラーが受信すべきイベントの種類ごとに、コントラクトを実装してください。

```php
<?php

namespace App\Bots;

use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Contracts\HandlesMentions;

class DeployBot implements HandlesMentions
{
    /**
     * Handle a message that mentions the bot.
     */
    public function handleMention(Message $message): void
    {
        $message->thread()->send('Hello, '.($message->user()->name() ?? 'there').'!');
    }
}
```

<!-- Converse provides these handler contracts in `Laravel\Converse\Contracts`, listed in the order Converse checks them: -->
Converse は、`Laravel\Converse\Contracts` に以下のハンドラー契約を提供しています。Converse がチェックする順に記載しています。

<div class="overflow-auto">

<!--
| Contract | Method | Receives |
| --- | --- | --- |
| `HandlesDirectMessages` | `handleDirectMessage` | Messages sent directly to the bot. |
| `HandlesSubscribedMessages` | `handleSubscribedMessage` | Messages in [subscribed threads](#subscriptions). |
| `HandlesMentions` | `handleMention` | Messages that mention the bot. |
| `HandlesMessages` | `handleMessage` | Any other message. |
| `HandlesMessageUpdates` | `handleMessageUpdate` | Edited messages. |
| `HandlesMessageDeletions` | `handleMessageDeletion` | Deleted messages. |
| `HandlesCommands` | `handleCommand` | Slash commands. |
| `HandlesActions` | `handleAction` | Button clicks and menu selections. |
| `HandlesReactions` | `handleReaction` | Emoji reactions. |
| `HandlesFallback` | `handleFallback` | Any event that no other method handles. |
-->
| コントラクト | メソッド | 受け取るもの |
| --- | --- | --- |
| `HandlesDirectMessages` | `handleDirectMessage` | ボットに直接送信されたメッセージ。 |
| `HandlesSubscribedMessages` | `handleSubscribedMessage` | [subscribed threads](#subscriptions) 内のメッセージ。 |
| `HandlesMentions` | `handleMention` | ボットにメンションしたメッセージ。 |
| `HandlesMessages` | `handleMessage` | その他のメッセージ。 |
| `HandlesMessageUpdates` | `handleMessageUpdate` | 編集されたメッセージ。 |
| `HandlesMessageDeletions` | `handleMessageDeletion` | 削除されたメッセージ。 |
| `HandlesCommands` | `handleCommand` | スラッシュコマンド。 |
| `HandlesActions` | `handleAction` | ボタンのクリックとメニューの選択。 |
| `HandlesReactions` | `handleReaction` | 絵文字リアクション。 |
| `HandlesFallback` | `handleFallback` | 他のどのメソッドでも処理されないイベント。 |

</div>

<!-- Converse calls only the first matching method in this table, even if a message matches multiple contracts, and always ignores events triggered by your bot itself. -->
Converseは、メッセージが複数のコントラクトに一致する場合でも、この表で最初に一致するメソッドのみを呼び出し、ボット自身がトリガーしたイベントは常に無視します。

<!-- The handler generated by `make:bot` implements only `HandlesMentions`. In [terminal chat](#chatting-from-the-terminal) and [web chat](#web-chat), where every message is a direct message, Converse routes those messages to `handleMention` so the generated handler works out of the box. -->
`make:bot`によって生成されるハンドラーは、`HandlesMentions`のみを実装します。すべてのメッセージがダイレクトメッセージである[terminal chat](#chatting-from-the-terminal)と[web chat](#web-chat)では、Converseがそれらのメッセージを`handleMention`にルーティングするため、生成されたハンドラーはそのまま動作します。

<a name="bot-events"></a>
<!-- ### Bot Events -->
### Bot Events

<!-- Each handler method receives an event from `Laravel\Converse\BotEvents`, such as the `Message` event passed to `handleMention`. Every event provides a `thread` method returning the event's [`Thread`](#threads): -->
各ハンドラーメソッドは、`handleMention`に渡される`Message`イベントなど、`Laravel\Converse\BotEvents`からのイベントを受け取ります。すべてのイベントには、そのイベントの[`Thread`](#threads)を返す`thread`メソッドが用意されています。

<div class="overflow-auto">

<!--
| Event | Methods |
| --- | --- |
| `Message` | `id`, `text`, `user`, `sentAt`, `isMention`, `isDirectMessage`, `isEdited`, `isScheduled`, `attachments`, `batch`, `others`, `addReaction`, `removeReaction` |
| `Command` | `name`, `text`, `user` |
| `Action` | `actionId`, `value`, `messageId`, `user` |
| `Reaction` | `emoji`, `is`, `isAdded`, `messageId`, `user` |
| `MessageUpdated` | `message` |
| `MessageDeleted` | `messageId`, `deletedAt` |
-->
| イベント | メソッド |
| --- | --- |
| `Message` | `id`, `text`, `user`, `sentAt`, `isMention`, `isDirectMessage`, `isEdited`, `isScheduled`, `attachments`, `batch`, `others`, `addReaction`, `removeReaction` |
| `Command` | `name`, `text`, `user` |
| `Action` | `actionId`, `value`, `messageId`, `user` |
| `Reaction` | `emoji`, `is`, `isAdded`, `messageId`, `user` |
| `MessageUpdated` | `message` |
| `MessageDeleted` | `messageId`, `deletedAt` |

</div>

<!-- An event's `user` method returns a `Laravel\Converse\User` instance with `id`, `name`, `username`, `isBot`, and `isAnonymous` methods. `name` and `username` return `null` when the platform doesn't supply them, and `isAnonymous` returns `true` for guests and scheduled turns. -->
イベントの`user`メソッドは、`id`、`name`、`username`、`isBot`、`isAnonymous`メソッドを持つ`Laravel\Converse\User`インスタンスを返します。プラットフォームが名前とユーザー名を提供しない場合、`name`と`username`は`null`を返し、ゲストとスケジュールされたターンの場合、`isAnonymous`は`true`を返します。

<!-- On a `Command` event, `name` returns the command name without its leading slash: -->
`Command`イベントでは、`name`は先頭のスラッシュを除いたコマンド名を返します。

```php
use App\Jobs\DeployApplication;
use Laravel\Converse\BotEvents\Command;

/**
 * Handle a slash command.
 */
public function handleCommand(Command $command): void
{
    match ($command->name()) {
        'deploy' => DeployApplication::dispatch($command->thread()),
        default => $command->thread()->send("Unknown command [/{$command->name()}]."),
    };
}
```

<!-- Because each platform names emoji differently, compare reactions against cases of the `Emoji` enum using `is`: -->
絵文字の名前はプラットフォームごとに異なるため、`is`を使用してリアクションを`Emoji`列挙型のケースと比較します。

```php
use Laravel\Converse\BotEvents\Reaction;
use Laravel\Converse\Enums\Emoji;

/**
 * Handle an emoji reaction.
 */
public function handleReaction(Reaction $reaction): void
{
    if ($reaction->is(Emoji::ThumbsUp) && $reaction->isAdded()) {
        // ...
    }
}
```

<a name="linking-platform-accounts"></a>
<!-- ### Linking Platform Accounts -->
### Linking Platform Accounts

<!-- Every platform assigns its own user ID, such as `U0123456789` on Slack, so the same person has a different ID on each platform. Converse can link each platform account to one of your application's users. First, publish and run the migration that stores the links: -->
各プラットフォームは、Slackの`U0123456789`のように独自のユーザーIDを割り当てるため、同じ人でもプラットフォームごとに異なるIDを持ちます。Converseでは、各プラットフォームのアカウントをアプリケーションのユーザーのいずれかに紐付けられます。まず、紐付けを保存するマイグレーションを公開して実行します。

```shell
php artisan vendor:publish --tag=converse-account-migrations

php artisan migrate
```

<!-- The migration stores the application user in a `morphs` column. If your users have UUID or ULID keys, change it to `uuidMorphs` or `ulidMorphs` in the published migration before migrating. -->
このマイグレーションは、アプリケーションのユーザーを`morphs`カラムに保存します。ユーザーのキーがUUIDまたはULIDの場合は、マイグレーションを実行する前に、公開したマイグレーションでこのカラムを`uuidMorphs`または`ulidMorphs`に変更してください。

<!-- Once a platform account is linked, the `account` method of a [bot event](#bot-events) returns the application user who owns it, or `null` if nobody has linked the account yet: -->
プラットフォームのアカウントが紐付けられると、[bot event](#bot-events)の`account`メソッドは、そのアカウントを所有するアプリケーションのユーザーを返します。まだ誰もそのアカウントを紐付けていない場合は、`null`を返します。

```php
public function handleMessage(Message $message): void
{
    $user = $message->account();

    // ...
}
```

<!-- Because an agent bot closure can accept both the web chat's [`$participant`](#agent-bots) and the incoming `$message`, one bot definition can resolve the application user across every connection: -->
エージェントボットのクロージャは、ウェブチャットの[`$participant`](#agent-bots)と受信した`$message`の両方を受け取れるため、1つのボット定義ですべての接続にわたってアプリケーションのユーザーを解決できます。

```php
use App\Ai\Agents\SupportAgent;
use App\Models\User;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', fn (?User $participant, Message $message) => new SupportAgent(
    $participant ?? $message->account(),
))->connection('web', 'slack', 'telegram');
```

<a name="requiring-linked-accounts"></a>
<!-- #### Requiring Linked Accounts -->
#### Requiring Linked Accounts

<!-- To answer only people who have linked their account, add the `RequireLinkedAccount` [middleware](#middleware) to your bot: -->
アカウントを紐付けた人にのみ応答するには、ボットに`RequireLinkedAccount` [middleware](#middleware)を追加します。

```php
use Laravel\Converse\Accounts\RequireLinkedAccount;

Converse::agent('support', SupportAgent::class)
    ->connection('slack', 'telegram', 'github')
    ->middleware(RequireLinkedAccount::class);
```

<!-- The middleware drops events from people without a linked account and sends them a link instead. Anyone who opens the link becomes the owner of the platform account, so the middleware only sends it where the sender alone can see it: in the direct message the user wrote from, as an ephemeral message on Slack, or by direct message on Telegram. When the bot cannot message a Telegram user first, it asks them to send it a direct message. Until the user links, the bot keeps offering the same link. Events from other bots and from Telegram channels cannot be linked, so the middleware drops them without sending a link. The middleware does not apply to web chat or the terminal, where the [connection's guard and guest settings](#web-chat) decide who may chat, and the `account` method returns `null` there. -->
このミドルウェアは、アカウントを連携していないユーザーからのイベントを破棄し、代わりにリンクを送信します。リンクを開いた人は誰でもそのプラットフォームアカウントの所有者になるため、ミドルウェアは送信者だけが閲覧できる場所にのみリンクを送信します。具体的には、ユーザーがメッセージを送ったダイレクトメッセージ内、Slackのエフェメラルメッセージ、またはTelegramのダイレクトメッセージです。ボットからTelegramユーザーに先にメッセージを送信できない場合は、ボットにダイレクトメッセージを送るようユーザーに求めます。ユーザーが連携するまで、ボットは同じリンクを提示し続けます。他のボットやTelegramチャンネルからのイベントは連携できないため、ミドルウェアはリンクを送信せずにそれらを破棄します。このミドルウェアはWebチャットやターミナルには適用されません。そこでは[connection's guard and guest settings](#web-chat)によってチャットできるユーザーが決まり、`account`メソッドは`null`を返します。

<!-- The link opens a confirmation page in your application, behind the `web` and `auth` middleware. Like [Laravel Fortify](/docs/13.x/fortify), Converse does not ship this page, so you should tell Converse how to render it using the `linkAccountView` method, typically in the `boot` method of your application's `AppServiceProvider`. The closure receives a `PendingLink` that describes the platform account: -->
このリンクは、アプリケーション内の`web`および`auth`ミドルウェアで保護された確認ページを開きます。[Laravel Fortify](/docs/13.x/fortify)と同様に、Converseにはこのページが付属していないため、`linkAccountView`メソッドを使ってレンダリング方法をConverseに指定する必要があります。通常は、アプリケーションの`AppServiceProvider`の`boot`メソッド内で指定します。クロージャは、プラットフォームアカウントを表す`PendingLink`を受け取ります。

```php
use Laravel\Converse\Accounts\PendingLink;
use Laravel\Converse\Facades\Converse;

Converse::linkAccountView(fn (PendingLink $link) => view('accounts.link', [
    'platform' => $link->platform(),
    'handle' => $link->user()->username() ?? $link->user()->id(),
    'action' => $link->url(),
]));
```

<!-- The page should ask the signed-in user to confirm, and submit a `POST` request to the link's `url`. Someone may send a user their own link and ask them to open it, and confirming would let that person's chat account act as the user. So the page should name the platform and the account's handle, and tell the user to continue only if they asked the bot for the link. Display names may be faked, so show the handle rather than the name: -->
このページでは、サインインしているユーザーに確認を求め、リンクの`url`に`POST`リクエストを送信する必要があります。誰かが自分のリンクをユーザーに送って開くよう依頼する可能性があり、ユーザーが確認すると、その人のチャットアカウントがユーザーとして操作できるようになります。そのため、ページにはプラットフォーム名とアカウントのハンドルを表示し、自分でボットにリンクを求めた場合にのみ続行するようユーザーに伝える必要があります。表示名は偽装される可能性があるため、名前ではなくハンドルを表示してください。

```blade
<form method="POST" action="{{ $action }}">
    @csrf

    <p>Connect the {{ $platform }} account <strong>{{ $handle }}</strong> to your account?</p>

    <p>Only continue if you asked the bot for this link yourself.</p>

    <button type="submit">Connect</button>
</form>
```

<!-- Once the user confirms, Converse links the account, dispatches the `Laravel\Converse\Events\AccountLinked` event, and redirects the browser to `/`, flashing the connection name to the session as `converse.linked`. The bot then tells the user the account is connected and answers the message the user sent before linking, so they do not need to send it again. You may change the redirect path, the middleware that guards these routes, and how many seconds a link stays valid in the `accounts` section of the `config/converse.php` configuration file. -->
ユーザーが確認すると、Converseはアカウントを連携し、`Laravel\Converse\Events\AccountLinked`イベントをディスパッチして、ブラウザを`/`にリダイレクトします。その際、接続名を`converse.linked`としてセッションのフラッシュデータに保存します。その後、ボットはアカウントが接続されたことをユーザーに伝え、連携前にユーザーが送信したメッセージに応答するため、ユーザーが再送信する必要はありません。リダイレクト先のパス、これらのルートを保護するミドルウェア、リンクの有効期間の秒数は、`config/converse.php`設定ファイルの`accounts`セクションで変更できます。

<!-- On GitHub, every comment is public, so the bot instead posts a link that signs the user in with GitHub. Signing in proves who owns the GitHub account, so a stranger who opens the link can only link their own account. To support this, add the GitHub App's client ID and client secret to your `.env` file, and add `https://example.com/converse/accounts/github/callback` as the app's callback URL. The `converse:setup` command does both for you when it creates the app. For an app that already exists, generate a client secret and add the callback URL in the app's settings on GitHub, and if you have published the `config/converse.php` configuration file, add the `client_id` and `client_secret` options to its `github` connection: -->
GitHubではすべてのコメントが公開されるため、ボットは代わりにGitHubでユーザーをサインインさせるリンクを投稿します。サインインによってGitHubアカウントの所有者が証明されるため、見知らぬ人がリンクを開いても、自分のアカウントしか連携できません。これに対応するには、GitHub AppのクライアントIDとクライアントシークレットを`.env`ファイルに追加し、アプリのコールバックURLとして`https://example.com/converse/accounts/github/callback`を追加してください。`converse:setup`コマンドは、アプリの作成時にこの両方を行います。既存のアプリの場合は、GitHub上のアプリ設定でクライアントシークレットを生成してコールバックURLを追加してください。また、`config/converse.php`設定ファイルを公開済みの場合は、その`github`接続に`client_id`と`client_secret`のオプションを追加してください。

```ini
GITHUB_CLIENT_ID=Iv1.0123456789abcdef
GITHUB_CLIENT_SECRET=your-client-secret
```

<!-- GitHub logins may change, and a new user may later take a login that someone else gave up. For this reason, Converse links each GitHub account by its numeric ID, which it reads from each comment's webhook, so a link never follows a login to a new owner. -->
GitHubのログイン名は変更される場合があり、誰かが手放したログイン名を後から新しいユーザーが取得する可能性があります。そのため、Converseは各コメントのWebhookから読み取った数値IDで各GitHubアカウントを連携します。これにより、ログイン名が新しい所有者に渡っても、連携が引き継がれることはありません。

<a name="linking-accounts-from-your-application"></a>
<!-- #### Linking Accounts From Your Application -->
#### Linking Accounts From Your Application

<!-- Users may also start linking from your application, such as from a settings page. The `linkCode` method creates a short-lived code for the given user and connection: -->
ユーザーは、設定ページなど、アプリケーションから連携を開始することもできます。`linkCode`メソッドは、指定されたユーザーと接続に対して有効期間の短いコードを作成します。

```php
use Laravel\Converse\Facades\Converse;

$code = Converse::linkCode($request->user(), 'telegram');

$code->code(); // link-...
$code->url();  // https://t.me/your_bot?start=link-...
```

<!-- When a user sends the code to your bot in a direct message, Converse links their platform account to your user and replies that the account is connected. Anyone who sends the code first gets linked, so you should show it only to the signed-in user. Each code works once, and a code posted in a channel or group the bot can read stops working right away. A code never moves a platform account that is already linked to a different user, so that user must unlink it first. On Telegram, the `url` method returns a link that opens a chat with your bot and sends the code for the user. On GitHub, it returns the URL that signs the user in with GitHub. On Slack, `url` returns `null`, so you should show the code and ask the user to send it to your bot in a direct message. -->
ユーザーがダイレクトメッセージでボットにコードを送信すると、Converseはそのプラットフォームアカウントをアプリケーションのユーザーに連携し、アカウントが接続されたことを返信します。最初にコードを送信した人が誰であっても連携されるため、コードはサインインしているユーザーにのみ表示する必要があります。各コードは一度だけ使用でき、ボットが読み取れるチャンネルやグループに投稿されたコードは、直ちに無効になります。コードによって、すでに別のユーザーに連携されているプラットフォームアカウントが移動することはないため、そのユーザーが先に連携を解除する必要があります。Telegramでは、`url`メソッドはボットとのチャットを開き、ユーザーに代わってコードを送信するリンクを返します。GitHubでは、GitHubでユーザーをサインインさせるURLを返します。Slackでは、`url`は`null`を返すため、コードを表示し、ダイレクトメッセージでボットに送信するようユーザーに求める必要があります。

<!-- To link, look up, or unlink an account yourself, use the `linkAccount`, `linkedAccount`, and `unlinkAccount` methods. Every link is stored as a `Laravel\Converse\Models\LinkedAccount` model, so you may add a relationship to your `User` model to list or remove a user's links: -->
アカウントの連携、検索、連携解除を自分で行うには、`linkAccount`、`linkedAccount`、`unlinkAccount` メソッドを使用します。各連携は `Laravel\Converse\Models\LinkedAccount` モデルとして保存されるため、`User` モデルにリレーションを追加して、ユーザーの連携を一覧表示したり削除したりできます。

```php
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Models\LinkedAccount;

Converse::linkAccount('slack', 'U0123456789', $user);

Converse::linkedAccount('slack', 'U0123456789'); // App\Models\User

Converse::unlinkAccount('slack', 'U0123456789');

/**
 * Get the user's linked chat accounts.
 */
public function linkedAccounts(): MorphMany
{
    return $this->morphMany(LinkedAccount::class, 'account');
}
```

<a name="subscriptions"></a>
<!-- ### Subscriptions -->
### Subscriptions

<!-- Call `subscribe` on a thread when your handler should receive every follow-up message in that thread without needing another mention. Converse routes subsequent messages in subscribed threads to `handleSubscribedMessage`: -->
再度メンションされなくても、スレッド内の後続のメッセージをすべてハンドラで受信するには、そのスレッドで `subscribe` を呼び出します。Converse は、購読中のスレッド内の後続のメッセージを `handleSubscribedMessage` にルーティングします。

```php
use Laravel\Converse\BotEvents\Message;

/**
 * Handle a message that mentions the bot.
 */
public function handleMention(Message $message): void
{
    $message->thread()->subscribe();
}
```

<!-- Call `unsubscribe` to stop listening to the thread, or `isSubscribed` to check whether the bot is currently subscribed. -->
スレッドの受信を停止するには `unsubscribe` を呼び出し、ボットが現在購読しているかどうかを確認するには `isSubscribed` を呼び出します。

<a name="batched-messages"></a>
<!-- ### Batched Messages -->
### Batched Messages

<!-- Messages that arrive while a handler bot is mid-turn or [debouncing](#debouncing-messages) wait until the next turn, and Converse passes the newest message to your handler. Call `batch` to iterate through every message in the turn from oldest to newest: -->
ハンドラボットがターンの途中、または [debouncing](#debouncing-messages) の間に届いたメッセージは、次のターンまで待機し、Converse が最新のメッセージをハンドラに渡します。ターン内のすべてのメッセージを古い順に処理するには、`batch` を呼び出します。

```php
foreach ($message->batch() as $turnMessage) {
    // ...
}
```

<!-- Call `others` to get those same messages excluding the newest message. -->
最新のメッセージを除いた同じメッセージ群を取得するには、`others` を呼び出します。

<a name="combining-agents-and-handlers"></a>
<!-- ### Combining Agents and Handlers -->
### Combining Agents and Handlers

<!-- Sometimes you want an AI agent to handle open-ended conversation while your own PHP code handles specific events such as slash commands or button clicks. Pass a handler class to `handler` on your agent bot in `routes/bot.php`: -->
自由な会話は AI エージェントに任せ、スラッシュコマンドやボタンクリックなどの特定のイベントは独自の PHP コードで処理したい場合があります。`routes/bot.php` で、エージェントボットの `handler` にハンドラクラスを渡します。

```php
use App\Ai\Agents\SupportAgent;
use App\Bots\SupportBot;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->handler(SupportBot::class)
    ->connection('slack');
```

<!-- Your handler receives every event type covered by the contracts it implements. The agent continues to receive all remaining mentions, direct messages, messages in subscribed threads and bot-started threads, button clicks, and [scheduled](#scheduled-turns) or [prompted](#prompting-agents) turns. If your handler implements `HandlesFallback`, `handleFallback` receives only events that neither the handler nor the agent claims. -->
ハンドラは、実装しているコントラクトが対象とするすべての種類のイベントを受信します。エージェントは引き続き、残りのすべてのメンション、ダイレクトメッセージ、購読中のスレッドおよびボットが開始したスレッド内のメッセージ、ボタンクリック、[scheduled](#scheduled-turns) または [prompted](#prompting-agents) ターンを受信します。ハンドラが `HandlesFallback` を実装している場合、`handleFallback` はハンドラもエージェントも処理対象としないイベントのみを受信します。

<!-- Keep in mind that `HandlesMessages` catches every message not claimed by another handler contract, including mentions and direct messages. If your handler implements `HandlesMessages`, the agent will answer only button clicks and scheduled or prompted turns. -->
`HandlesMessages` は、メンションやダイレクトメッセージを含め、他のハンドラコントラクトが処理対象としないすべてのメッセージを受け取る点に注意してください。ハンドラが `HandlesMessages` を実装している場合、エージェントはボタンクリックと、スケジュールされたターンまたはプロンプトによるターンにのみ応答します。

<a name="threads"></a>
<!-- ## Threads -->
## Threads

<!-- A `Laravel\Converse\Thread` represents one conversation thread on a platform, such as a Slack thread or a GitHub issue. Inside an AI tool, access the active thread through the [thread context](#using-the-current-thread-in-tools). -->
`Laravel\Converse\Thread` は、Slack のスレッドや GitHub の issue など、プラットフォーム上の1つの会話スレッドを表します。AI ツール内では、[thread context](#using-the-current-thread-in-tools) を通じてアクティブなスレッドにアクセスします。

<!-- To post outside a turn, such as from a queued job, fetch a thread with `thread` on any bot. Pass the connection name, a channel ID or name, and an optional thread ID. Without a thread ID, Converse posts directly to the channel, which GitHub doesn't support: -->
キューに入れられたジョブからなど、ターンの外で投稿するには、任意のボットの `thread` でスレッドを取得します。接続名、チャンネルの ID または名前、および任意のスレッド ID を渡します。スレッド ID を指定しない場合、Converse はチャンネルに直接投稿しますが、GitHub はこれをサポートしていません:

```php
use Laravel\Converse\Facades\Converse;

$channel = Converse::bot('support')->thread('slack', '#support');

$thread = Converse::bot('support')->thread('slack', '#support', '1712345678.000100');

$issue = Converse::bot('support')->thread('github', 'laravel/converse', '42');
```

<!-- `Converse::bot` returns any registered bot, whether it's an agent bot or a handler bot. As with `in` on a [scheduled turn](#scheduled-turns), `thread` resolves channel names such as `#support` to their platform ID. -->
`Converse::bot` は、エージェントボットかハンドラーボットかにかかわらず、登録されている任意のボットを返します。[scheduled turn](#scheduled-turns) の `in` と同様に、`thread` は `#support` などのチャンネル名をプラットフォーム上の ID に解決します。

<!-- To reply to a thread later, such as when a long-running job completes, store the thread's `connection`, `channel()->id()`, and `id` values and pass them back to `thread`: -->
長時間実行されるジョブが完了したときなど、後でスレッドに返信するには、スレッドの `connection`、`channel()->id()`、`id` の値を保存し、それらを再び `thread` に渡します:

```php
$order->update([
    'chat_connection' => $thread->connection(),
    'chat_channel' => $thread->channel()->id(),
    'chat_thread' => $thread->id(),
]);

Converse::bot('support')
    ->thread($order->chat_connection, $order->chat_channel, $order->chat_thread)
    ->send('Your order has shipped.');
```

<a name="sending-messages"></a>
<!-- ### Sending Messages -->
### Sending Messages

<!-- Call `send` with a string, a `Markdown` instance, or a [card](#cards). It returns a `SentMessage` instance: -->
文字列、`Markdown` インスタンス、または [card](#cards) を指定して `send` を呼び出します。`SentMessage` インスタンスが返されます:

```php
use Laravel\Converse\Markdown;

$thread->send('Deployment complete.');

$thread->send(Markdown::make('**Deployed**. See the [release notes](https://example.com).'));
```

<!-- To mention a user, interpolate `$thread->mention($user)` inside a `Markdown` message: -->
ユーザーをメンションするには、`Markdown` メッセージ内に `$thread->mention($user)` を埋め込みます:

```php
$thread->send(Markdown::make('Reviewed by '.$thread->mention($message->user())));
```

<!-- Call `sendEphemeral` to send a message visible only to the user who triggered the event. On platforms without ephemeral messages, Converse sends the user a direct message instead, and inside a direct message it sends a regular reply. Outside a turn, pass the recipient as the second argument: -->
イベントをトリガーしたユーザーにのみ表示されるメッセージを送信するには、`sendEphemeral` を呼び出します。エフェメラルメッセージをサポートしていないプラットフォームでは、Converse は代わりにそのユーザーにダイレクトメッセージを送信し、ダイレクトメッセージ内では通常の返信を送信します。ターンの外では、第2引数に受信者を渡します:

```php
$message->thread()->sendEphemeral('Only you can see this message.');

$thread->sendEphemeral('Only you can see this message.', $userId);
```

<!-- Because GitHub supports neither ephemeral messages nor direct messages, `sendEphemeral` throws `UnsupportedCapabilityException` on GitHub. -->
GitHub はエフェメラルメッセージもダイレクトメッセージもサポートしていないため、GitHub では `sendEphemeral` が `UnsupportedCapabilityException` をスローします。

<a name="editing-deleting-and-reacting"></a>
<!-- ### Editing, Deleting, and Reacting -->
### Editing, Deleting, and Reacting

<!-- You can edit, delete, and react to the `SentMessage` returned by `send`: -->
`send` が返す `SentMessage` を編集、削除したり、リアクションを付けたりできます。

```php
use Laravel\Converse\Enums\Emoji;

$sent = $thread->send('Working on it...');

$sent->edit('All done!');
$sent->addReaction(Emoji::ThumbsUp);
$sent->removeReaction(Emoji::ThumbsUp);
$sent->delete();
```

<!-- You can also react directly to an incoming `Message` in a handler, such as to acknowledge that your bot received it: -->
ボットがメッセージを受信したことを示す場合などには、ハンドラ内で受信した `Message` に直接リアクションを付けることもできます。

```php
$message->addReaction(Emoji::Eyes);
```

<!-- When you only have a message's ID, such as `$action->messageId()` from an `Action` or `Reaction` event, call `edit`, `delete`, `addReaction`, or `removeReaction` on the thread: -->
`Action` または `Reaction` イベントの `$action->messageId()` など、メッセージの ID しかない場合は、スレッドで `edit`、`delete`、`addReaction`、または `removeReaction` を呼び出します。

```php
$thread->edit($messageId, 'All done!');

$thread->addReaction($messageId, Emoji::ThumbsUp);
```

<!-- Alongside `Emoji` enum cases, reaction methods accept an emoji character or shortcode such as `'👀'` or `'eyes'`. Each platform limits which reactions bots can use. `ThumbsUp`, `ThumbsDown`, `Heart`, `Party`, and `Eyes` work across Slack, Telegram, and GitHub. -->
リアクションメソッドは、`Emoji` 列挙型のケースに加えて、`'👀'` や `'eyes'` などの絵文字文字列やショートコードも受け付けます。各プラットフォームでは、ボットが使用できるリアクションが制限されています。`ThumbsUp`、`ThumbsDown`、`Heart`、`Party`、`Eyes` は、Slack、Telegram、GitHub のいずれでも使用できます。

<!--
> [!NOTE]
> Telegram allows one reaction per message from your bot, so adding a new reaction replaces the previous one.
-->
> [!NOTE]
> Telegram では、ボットが付けられるリアクションはメッセージごとに 1 つなので、新しいリアクションを追加すると、前のリアクションが置き換えられます。

<a name="typing-indicators"></a>
<!-- ### Typing Indicators -->
### Typing Indicators

<!-- Call `updateStatus` to show the platform's typing indicator and `clearStatus` to hide it. Slack and `converse:chat` also display the status text you pass, defaulting to "is thinking..." when omitted. Slack shows status text only inside threads, Telegram and Teams ignore the text, and on platforms without typing indicators such as GitHub, both methods do nothing: -->
プラットフォームの入力中インジケータを表示するには `updateStatus` を、非表示にするには `clearStatus` を呼び出します。Slack と `converse:chat` では、渡したステータステキストも表示されます。省略した場合のデフォルトは "is thinking..." です。Slack はスレッド内でのみステータステキストを表示し、Telegram と Teams はテキストを無視します。GitHub のように入力中インジケータがないプラットフォームでは、どちらのメソッドも何もしません。

```php
$thread->updateStatus('Searching the docs...');

$thread->clearStatus();
```

<a name="thread-metadata"></a>
<!-- ### Thread Metadata -->
### Thread Metadata

<!-- Each thread can persist key-value metadata in your database so your bot can keep state across turns: -->
各スレッドはキーと値の形式のメタデータをデータベースに永続化できるため、ボットはターンをまたいで状態を保持できます。

```php
$thread->putMeta('step', 'awaiting-order-number');

$step = $thread->meta('step', 'start');

$thread->forgetMeta('step');
```

<!-- Pass a default value as the second argument to `meta` when the key might not exist yet. -->
キーがまだ存在しない可能性がある場合は、`meta` の第 2 引数としてデフォルト値を渡します。

<a name="message-history"></a>
<!-- ### Message History -->
### Message History

<!-- Call `messages` to retrieve up to 500 messages from the thread, newest first. Pass the oldest message ID you've read as `cursor` to page further back. On platforms without a history API, such as Telegram and Teams, Converse returns the messages stored in your database for that thread instead: -->
`messages` を呼び出すと、スレッドから最大 500 件のメッセージを新しい順に取得できます。さらに過去のメッセージを取得するには、読み取った中で最も古いメッセージの ID を `cursor` として渡します。Telegram や Teams のように履歴 API がないプラットフォームでは、Converse は代わりに、そのスレッドについてデータベースに保存されたメッセージを返します。

```php
foreach ($thread->messages(limit: 20) as $message) {
    // ...
}

$older = $thread->messages(limit: 20, cursor: $message->id());
```

<!-- Call `users` to list the human participants in the thread, excluding bots, and `attachments` to list every attachment Converse stored for the thread. Call `getUser` to look up a user's details, which returns `null` on platforms that don't support user lookups: -->
`users`を呼び出すと、ボットを除くスレッド内の人間の参加者を一覧表示できます。`attachments`を呼び出すと、Converseがそのスレッドについて保存したすべての添付ファイルを一覧表示できます。ユーザーの詳細を取得するには`getUser`を呼び出します。ユーザー検索をサポートしていないプラットフォームでは、`null`を返します。

```php
$user = $thread->getUser($userId);
```

<a name="channels-and-direct-messages"></a>
<!-- ### Channels and Direct Messages -->
### Channels and Direct Messages

<!-- To post in the parent channel instead of replying inside the thread, call `forChannel`, which returns a `Thread` targeting the channel itself. Because every GitHub comment lives on an issue or pull request, channel threads aren't available on GitHub: -->
スレッド内で返信する代わりに親チャンネルに投稿するには、`forChannel`を呼び出します。これは、チャンネル自体を対象とする`Thread`を返します。GitHubのコメントはすべてIssueまたはプルリクエストに属するため、GitHubではチャンネルスレッドを利用できません。

```php
$thread->forChannel()->send('Deployment v2.0 is live.');
```

<!-- Call `channel` to get a `Channel` instance with `id`, `name`, `memberCount`, and `isDirectMessage` methods. Any field the platform doesn't supply is `null`. -->
`channel`を呼び出すと、`id`、`name`、`memberCount`、`isDirectMessage`メソッドを持つ`Channel`インスタンスを取得できます。プラットフォームが提供しないフィールドはすべて`null`になります。

<!-- To start a direct message with a user, call `directMessage` on the bot: -->
ユーザーとのダイレクトメッセージを開始するには、ボットで`directMessage`を呼び出します。

```php
use Laravel\Converse\Facades\Converse;

Converse::bot('support')
    ->directMessage('slack', $userId)
    ->send('Your export is ready.');
```

<!-- On Telegram, your bot can send a direct message only to a user who has already started a chat with it. -->
Telegramでは、ボットがダイレクトメッセージを送信できるのは、そのボットとのチャットをすでに開始したユーザーだけです。

<a name="capabilities"></a>
<!-- ### Capabilities -->
### Capabilities

<!-- Each platform supports a different set of features. Converse throws `UnsupportedCapabilityException` if you edit, delete, react, send an attachment, send an ephemeral message, or open a direct message on a platform that doesn't support it. Check support ahead of time with `supports` and the `Capability` enum: -->
各プラットフォームがサポートする機能は異なります。編集、削除、リアクション、添付ファイルの送信、一時的なメッセージの送信、ダイレクトメッセージの開始を、それぞれの操作をサポートしていないプラットフォームで行うと、Converseは`UnsupportedCapabilityException`をスローします。`supports`と`Capability`列挙型を使用して、サポート状況を事前に確認してください。

```php
use Laravel\Converse\Enums\Capability;

if ($thread->supports(Capability::EditMessage)) {
    $sent->edit('Updated.');
}
```

<!-- This table shows which platforms support the most common `Capability` enum cases: -->
次の表は、`Capability`列挙型の最も一般的なケースをどのプラットフォームがサポートしているかを示しています。

<div class="overflow-auto">

<!--
| Capability | Slack | Telegram | GitHub | Teams |
| --- | --- | --- | --- | --- |
| `EditMessage` | Yes | Yes | Yes | Yes |
| `DeleteMessage` | Yes | Yes | Yes | Yes |
| `AddReaction` | Yes | Yes | Yes | No |
| `RemoveReaction` | Yes | Yes | Yes | No |
| `UpdateStatus` | Yes | Yes | No | Yes |
| `SendAttachment` | Yes | Yes | No | No |
| `DownloadAttachment` | Yes | Yes | No | No |
| `SendEphemeralMessage` | Yes | No | No | No |
| `OpenDirectMessage` | Yes | Yes | No | No |
| `ListMessages` | Yes | No | Yes | No |
| `GetUser` | Yes | No | Yes | No |
| `GetChannel` | Yes | Yes | Yes | No |
-->
| 機能 | Slack | Telegram | GitHub | Teams |
| --- | --- | --- | --- | --- |
| `EditMessage` | はい | はい | はい | はい |
| `DeleteMessage` | はい | はい | はい | はい |
| `AddReaction` | はい | はい | はい | いいえ |
| `RemoveReaction` | はい | はい | はい | いいえ |
| `UpdateStatus` | はい | はい | いいえ | はい |
| `SendAttachment` | はい | はい | いいえ | いいえ |
| `DownloadAttachment` | はい | はい | いいえ | いいえ |
| `SendEphemeralMessage` | はい | いいえ | いいえ | いいえ |
| `OpenDirectMessage` | はい | はい | いいえ | いいえ |
| `ListMessages` | はい | いいえ | はい | いいえ |
| `GetUser` | はい | いいえ | はい | いいえ |
| `GetChannel` | はい | はい | はい | いいえ |

</div>

<a name="cards"></a>
<!-- ## Cards -->
## Cards

<!-- Cards are structured messages that each driver renders natively. Slack receives Block Kit blocks, Telegram receives formatted text with an inline keyboard, GitHub receives GitHub Flavored Markdown, and Microsoft Teams receives Adaptive Cards. On the `web` connection, cards render only their fallback text without buttons or menus: -->
カードは、各ドライバがネイティブにレンダリングする構造化メッセージです。Slack には Block Kit ブロック、Telegram にはインラインキーボード付きの書式設定されたテキスト、GitHub には GitHub Flavored Markdown、Microsoft Teams には Adaptive Cards が送られます。`web` 接続では、カードはボタンやメニューなしでフォールバックテキストのみがレンダリングされます:

```php
use Laravel\Converse\Cards\Actions;
use Laravel\Converse\Cards\Button;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Cards\Field;
use Laravel\Converse\Cards\Fields;
use Laravel\Converse\Cards\Text;

$thread->send(
    Card::make('Refund request')
        ->withChildren(
            Text::make('**Order #1042** on the _Pro_ plan'),
            Fields::make(Field::make('Amount', '$49.00')),
            Actions::make(
                Button::make('approve-refund')
                    ->withLabel('Approve')
                    ->withValue('1042')
                    ->primary(),
                Button::make('deny-refund')
                    ->withLabel('Deny')
                    ->withValue('1042')
                    ->danger(),
            ),
        )
        ->withFallback('Refund request for order #1042'),
);
```

<!-- Slack shows the fallback text in notifications, while other platforms use it when a card has no visible content. If you omit fallback text, Converse falls back to the card's title. The `Laravel\Converse\Cards` namespace provides these elements: -->
Slack は通知にフォールバックテキストを表示し、他のプラットフォームはカードに表示可能なコンテンツがない場合にそれを使用します。フォールバックテキストを省略すると、Converse はカードのタイトルを代わりに使用します。`Laravel\Converse\Cards` 名前空間は、次の要素を提供します:

<div class="overflow-auto">

<!--
| Element | Description |
| --- | --- |
| `Text` | A block of Markdown text. |
| `Image` | An image with optional alt text. |
| `Fields` and `Field` | Pairs of labels and values. |
| `Table` | Headers, rows, and an optional caption. |
| `Section` | A group of elements. |
| `Divider` | A separator. |
| `Link` | A link. |
| `Actions` | A row of controls. |
| `Button` | A button that sends an action to your bot. |
| `LinkButton` | A button that opens a URL. |
| `Select` and `RadioSelect` | A menu of options. |
-->
| 要素 | 説明 |
| --- | --- |
| `Text` | Markdownテキストのブロック。 |
| `Image` | 代替テキストを任意で指定できる画像。 |
| `Fields` と `Field` | ラベルと値のペア。 |
| `Table` | ヘッダー、行、および省略可能なキャプション。 |
| `Section` | 要素のグループ。 |
| `Divider` | 区切り線。 |
| `Link` | リンク。 |
| `Actions` | コントロールの行。 |
| `Button` | ボットにアクションを送信するボタン。 |
| `LinkButton` | URL を開くボタン。 |
| `Select` と `RadioSelect` | 選択肢のメニュー。 |

</div>

<!-- Cards and their elements are immutable. Methods such as `withLabel` and `primary` return a new instance, so chain them or assign the returned instance to a variable. -->
カードとその要素は不変です。`withLabel`や`primary`などのメソッドは新しいインスタンスを返すため、メソッドをチェーンするか、返されたインスタンスを変数に代入してください。

<!-- Converse throws `InvalidCardException` when a card exceeds platform limits, such as more than 25 controls in an `Actions` row or more than 100 options in a `Select`. -->
`Actions`行のコントロールが25個を超える場合や、`Select`の選択肢が100個を超える場合など、カードがプラットフォームの制限を超えると、Converseは`InvalidCardException`をスローします。

<a name="handling-button-clicks"></a>
<!-- ### Handling Button Clicks -->
### Handling Button Clicks

<!-- When a user clicks a `Button`, Converse passes an `Action` event to your handler's `handleAction` method, provided your handler implements `HandlesActions`. Call `actionId` to read the button's ID and `value` to read its value. Typically, you'll edit the card after handling the click so the buttons can't be clicked again: -->
ユーザーが`Button`をクリックすると、ハンドラーが`HandlesActions`を実装している場合、Converseはハンドラーの`handleAction`メソッドに`Action`イベントを渡します。ボタンのIDを読み取るには`actionId`を、値を読み取るには`value`を呼び出してください。通常は、クリックを処理した後にカードを編集し、ボタンを再度クリックできないようにします。

```php
use App\Models\Order;
use Laravel\Converse\BotEvents\Action;

/**
 * Handle a button click or menu selection.
 */
public function handleAction(Action $action): void
{
    if ($action->actionId() !== 'approve-refund') {
        return;
    }

    Order::findOrFail($action->value())->refund();

    if ($action->messageId() !== null) {
        $action->thread()->edit($action->messageId(), "Refund for order #{$action->value()} approved.");
    }
}
```

<!-- To forward clicks to another application instead of handling them in your bot, call `withCallbackUrl` with a public HTTPS URL. Converse posts each click from a queued job, and chaining `once` delivers only the first click: -->
ボットでクリックを処理する代わりに別のアプリケーションに転送するには、公開HTTPS URLを指定して`withCallbackUrl`を呼び出してください。Converseはキューに登録されたジョブから各クリックをPOSTし、`once`をチェーンすると最初のクリックのみを配信します。

```php
use Laravel\Converse\Cards\Button;

Button::make('approve-refund')
    ->withLabel('Approve')
    ->withCallbackUrl('https://example.com/webhooks/refunds')
    ->once();
```

<!-- Each callback request sends a JSON body containing `type`, `actionId`, `value`, `user`, `threadId`, `messageId`, and `deliveryId`. The `deliveryId` value, which also appears in the `Converse-Delivery` header, stays identical across retries so you can deduplicate deliveries. -->
各コールバックリクエストは、`type`、`actionId`、`value`、`user`、`threadId`、`messageId`、`deliveryId`を含むJSONボディを送信します。`Converse-Delivery`ヘッダーにも含まれる`deliveryId`の値は、再試行時も同じままなので、配信の重複を排除できます。

<!-- Converse caches callback buttons for 30 days. After the first click on a `once` button, or once a button expires, clicks fall back to your bot as normal `Action` events, so `handleAction` should ignore action IDs it doesn't expect. -->
Converseはコールバックボタンを30日間キャッシュします。`once`ボタンの最初のクリック後、またはボタンの有効期限が切れた後は、クリックは通常の`Action`イベントとしてボットに渡されるため、`handleAction`では想定していないアクションIDを無視する必要があります。

<!-- Converse signs every callback request using `CONVERSE_CALLBACKS_SIGNING_SECRET`, which must be set to a dedicated random secret. Sending a callback button without this secret throws `InvalidActionCallbackException`. If the receiving application also uses Converse, attach the `converse.signed` middleware to the endpoint. `converse.signed` responds with `403` when the signature is invalid, the timestamp is more than five minutes off, or a nonce is replayed. Define the route in `routes/api.php`, or exempt it from CSRF protection, because Converse doesn't send a CSRF token: -->
Converseは`CONVERSE_CALLBACKS_SIGNING_SECRET`を使用してすべてのコールバックリクエストに署名します。これには専用のランダムなシークレットを設定する必要があります。このシークレットなしでコールバックボタンを送信すると、`InvalidActionCallbackException`がスローされます。受信側のアプリケーションもConverseを使用している場合は、エンドポイントに`converse.signed`ミドルウェアを適用してください。署名が無効な場合、タイムスタンプが5分を超えてずれている場合、またはnonceが再利用された場合、`converse.signed`は`403`を返します。ConverseはCSRFトークンを送信しないため、ルートを`routes/api.php`で定義するか、CSRF保護の対象から除外してください。

```php
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/refunds', function () {
    // ...
})->middleware('converse.signed');
```

<!-- Pass a number of seconds as a middleware parameter to tighten or extend the timestamp window: -->
タイムスタンプの許容時間幅を狭めたり広げたりするには、ミドルウェアのパラメーターとして秒数を渡してください。

```php
->middleware('converse.signed:60');
```

<!-- If the receiving application doesn't use Converse, store the shared secret in a configuration value such as `services.converse.signing_secret` and verify `Converse-Signature` yourself. The header holds `v1=` followed by the HMAC SHA-256 hash of `Converse-Timestamp`, `Converse-Nonce`, and the raw request body joined by periods. Reject requests whose `Converse-Timestamp` is too old: -->
受信側のアプリケーションがConverseを使用していない場合は、共有シークレットを`services.converse.signing_secret`などの設定値に保存し、`Converse-Signature`を自分で検証してください。このヘッダーには、`v1=`に続いて、`Converse-Timestamp`、`Converse-Nonce`、生のリクエストボディをピリオドで連結したもののHMAC SHA-256ハッシュが格納されています。`Converse-Timestamp`が古すぎるリクエストは拒否してください:

```php
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/refunds', function (Request $request) {
    $payload = $request->header('Converse-Timestamp').'.'.$request->header('Converse-Nonce').'.'.$request->getContent();

    $signature = 'v1='.hash_hmac('sha256', $payload, config('services.converse.signing_secret'));

    abort_unless(hash_equals($signature, (string) $request->header('Converse-Signature')), 403);
    abort_unless(abs(time() - (int) $request->header('Converse-Timestamp')) <= 300, 403);

    // ...
});
```

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- `Select` and `RadioSelect` elements also send an `Action` event when a user chooses an option. `actionId` returns the menu's ID, and `value` returns the selected option's value: -->
`Select`要素と`RadioSelect`要素も、ユーザーが選択肢を選ぶと`Action`イベントを送信します。`actionId`はメニューのIDを返し、`value`は選択された選択肢の値を返します:

```php
use Laravel\Converse\Cards\Actions;
use Laravel\Converse\Cards\Select;

Actions::make(
    Select::make('priority')
        ->withPlaceholder('Choose a priority')
        ->option('High', 'high')
        ->option('Low', 'low'),
);
```

<!-- Slack renders `Select` as a dropdown menu and `RadioSelect` as radio buttons. Telegram renders each option as a button, Teams renders `Select` as a dropdown and `RadioSelect` as radio buttons with a submit button, and GitHub renders the options as text. -->
Slack は `Select` をドロップダウンメニュー、`RadioSelect` をラジオボタンとしてレンダリングします。Telegram は各選択肢をボタンとして、Teams は `Select` をドロップダウン、`RadioSelect` を送信ボタン付きのラジオボタンとして、GitHub は選択肢をテキストとしてレンダリングします。

<a name="link-buttons"></a>
<!-- ### Link Buttons -->
### Link Buttons

<!-- Use `LinkButton` when a button should open a URL directly in the user's browser instead of sending an `Action` event to your bot: -->
ボットに`Action`イベントを送信する代わりに、ユーザーのブラウザでURLを直接開くボタンにするには、`LinkButton`を使用してください:

```php
use Laravel\Converse\Cards\LinkButton;

LinkButton::make('View the order', 'https://example.com/orders/1042');
```

<a name="raw-platform-payloads"></a>
<!-- ### Raw Platform Payloads -->
### Raw Platform Payloads

<!-- When you need platform-specific formatting beyond what `Card` provides, pass the driver name and raw payload to `withRaw`. Other platforms still render the standard card: -->
`Card`が提供する機能を超えたプラットフォーム固有の書式設定が必要な場合は、ドライバー名と生のペイロードを`withRaw`に渡してください。他のプラットフォームでは引き続き標準のカードが表示されます:

```php
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Cards\Text;

Card::make('Release notes')
    ->withChildren(Text::make('Version 2.0 has shipped.'))
    ->withRaw('slack', ['blocks' => [
        ['type' => 'section', 'text' => ['type' => 'mrkdwn', 'text' => '*Version 2.0* has shipped.']],
    ]]);
```

<!-- For GitHub, put the comment's Markdown in the raw payload's `body` key: -->
GitHubでは、コメントのMarkdownを生のペイロードの`body`キーに設定してください:

```php
->withRaw('github', ['body' => "> [!TIP]\n> **Version 2.0** has shipped."]);
```

<!-- For Microsoft Teams, pass the Adaptive Card itself as the raw payload: -->
Microsoft Teams の場合は、Adaptive Card 自体を生のペイロードとして渡します:

```php
->withRaw('teams', [
    'type' => 'AdaptiveCard',
    'version' => '1.5',
    'body' => [['type' => 'TextBlock', 'text' => '**Version 2.0** has shipped.', 'wrap' => true]],
]);
```

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- Before passing a message to your bot, Converse downloads and stores each attached file on your configured attachment disk. Read stored files with `$message->attachments()`: -->
Converseは、ボットにメッセージを渡す前に、各添付ファイルをダウンロードし、設定済みの添付ファイル用ディスクに保存します。保存されたファイルは`$message->attachments()`で読み取れます:

```php
foreach ($message->attachments() as $attachment) {
    $name = $attachment->name();
    $mimeType = $attachment->mimeType();
    $contents = $attachment->contents();

    $attachment->store('exports/'.$name);
}
```

<!-- By default, Converse accepts up to 5 files per message, up to 10 MB each, restricted to images, PDFs, plain text, and CSV files. Converse verifies each file's MIME type from its contents rather than its filename. Adjust these limits under `attachments` in `config/converse.php`, where `mime_types` accepts wildcards such as `image/*`. The same limits apply to uploads on the [`web` connection](#web-chat), which rejects messages over those limits with a `422` response. -->
デフォルトでは、Converseはメッセージごとに最大5個のファイルを受け付けます。各ファイルの上限は10 MBで、画像、PDF、プレーンテキスト、CSVファイルに制限されています。Converseは、ファイル名ではなく内容から各ファイルのMIMEタイプを検証します。これらの制限は、`config/converse.php`内の`attachments`で調整できます。`mime_types`には`image/*`などのワイルドカードを指定できます。同じ制限が[`web` connection](#web-chat)でのアップロードにも適用され、制限を超えるメッセージは`422`レスポンスで拒否されます。

<!-- Files that fail these checks aren't stored. Inspect skipped files with `unavailableAttachments` and read why each was rejected with `unavailable`: -->
これらのチェックに合格しなかったファイルは保存されません。`unavailableAttachments`でスキップされたファイルを確認し、`unavailable`で各ファイルが拒否された理由を確認できます。

```php
foreach ($message->unavailableAttachments() as $attachment) {
    $message->thread()->send(
        "I skipped {$attachment->name()}: {$attachment->unavailable()}."
    );
}
```

<!-- GitHub doesn't send attachments to bots, so `attachments` always returns an empty collection on GitHub. -->
GitHubはボットに添付ファイルを送信しないため、GitHubでは`attachments`は常に空のコレクションを返します。

<!--
> [!WARNING]
> Because users upload these files, Converse refuses to store them on a public disk. When your queue workers run on separate servers from your web server, use [object storage](#database-and-cache) such as S3 so both processes can access the files.
-->
> [!WARNING]
> これらのファイルはユーザーがアップロードするため、Converseはパブリックディスクへの保存を拒否します。キューワーカーをWebサーバーとは別のサーバーで実行する場合は、両方のプロセスがファイルにアクセスできるように、S3などの[object storage](#database-and-cache)を使用してください。

<!-- To send a file from your bot, pass an `Attachment` instance and an optional caption to `sendAttachment`: -->
ボットからファイルを送信するには、`Attachment`インスタンスと任意のキャプションを`sendAttachment`に渡します。

```php
use Laravel\Converse\Attachment;

$thread->sendAttachment(Attachment::fromStorage('reports/summary.pdf'), "This month's summary.");

$thread->sendAttachment(Attachment::fromPath(storage_path('app/exports/orders.csv')));

$thread->sendAttachment(Attachment::fromContents($csv, 'export.csv', 'text/csv'));
```

<a name="web-chat"></a>
<!-- ## Web Chat -->
## Web Chat

<!-- Converse can also power a chat directly inside your application's web pages. A web chat pairs a bot registered on the `web` connection with the `Chat` component from `@laravel/converse-react` or `@laravel/converse-vue`. -->
Converseを使えば、アプリケーションのWebページ内で直接チャットを動作させることもできます。Webチャットは、`web`接続に登録されたボットと、`@laravel/converse-react`または`@laravel/converse-vue`の`Chat`コンポーネントを組み合わせます。

<!-- Answering yes to the web chat prompt during `converse:install` scaffolds everything for you: it registers `assistant` on the `web` connection, publishes the web chat migration, publishes a chat page and its components, adds the `/chat` routes, and offers to install and build the frontend package. -->
`converse:install`の実行中にWebチャットのプロンプトでyesと答えると、必要なひな形がすべて作成されます。`web`接続に`assistant`を登録し、Webチャットのマイグレーション、チャットページとそのコンポーネントを公開し、`/chat`ルートを追加したうえで、フロントエンドパッケージのインストールとビルドを提案します。

<!-- The installer publishes the chat page to `resources/js/pages` and its components to `resources/js/components/converse`, where you can customize them freely. Re-running `converse:install` never overwrites published files unless you pass `--force`. -->
インストーラーはチャットページを`resources/js/pages`に、そのコンポーネントを`resources/js/components/converse`に公開します。これらは自由にカスタマイズできます。`converse:install`を再実行しても、`--force`を渡さない限り、公開済みのファイルが上書きされることはありません。

<a name="rendering-the-chat"></a>
<!-- ### Rendering the Chat -->
### Rendering the Chat

<!-- To wire up web chat manually, start by publishing and running the web chat migration, which creates the tables that store each web turn and its events: -->
Webチャットを手動で設定するには、まずWebチャットのマイグレーションを公開して実行します。このマイグレーションは、Webでの各ターンとそのイベントを保存するテーブルを作成します。

```shell
php artisan vendor:publish --tag=converse-web-migrations

php artisan migrate
```

<!-- Next, register your bot on the `web` connection in `routes/bot.php`: -->
次に、`routes/bot.php` で `web` 接続にボットを登録します。

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', Assistant::class)
    ->connection('web');
```

<!-- Any agent on the `web` connection must use the AI SDK's `RemembersConversations` trait, because Converse reads the browser's message transcript from the agent's stored conversation. -->
`web` 接続上のすべてのエージェントは、AI SDK の `RemembersConversations` トレイトを使用する必要があります。これは、Converse がエージェントの保存済みの会話からブラウザのメッセージ履歴を読み取るためです。

<!-- Handler bots work on the `web` connection too. Every web message arrives as a direct message, and a handler that implements neither `HandlesDirectMessages` nor `HandlesMessages` receives them in `handleMention`. -->
ハンドラーボットは `web` 接続でも動作します。すべての Web メッセージはダイレクトメッセージとして届き、`HandlesDirectMessages` も `HandlesMessages` も実装していないハンドラーは、`handleMention` でそれらを受信します。

<!-- The `web` connection registers routes for sending messages, streaming events, downloading attachments, and cancelling turns. Those routes apply every middleware listed under `middleware` in `config/converse.php`, defaulting to `['web']`. Your [bot middleware](#middleware) runs on web turns as well. -->
`web` 接続は、メッセージの送信、イベントのストリーミング、添付ファイルのダウンロード、ターンのキャンセルのためのルートを登録します。これらのルートには、`config/converse.php` の `middleware` に列挙されたすべてのミドルウェアが適用され、デフォルトは `['web']` です。[bot middleware](#middleware) も Web のターンで実行されます。

<!-- Next, pass the chat props to your Inertia page with `Converse::chat`. Those props include the authenticated user's latest thread with the bot and the URLs for the bot's endpoints. Protect the page route with `auth` middleware so a signed-in user owns the chat. Unless you [allow guests](#allowing-guests), calling `Converse::chat` without an authenticated user throws `AuthenticationException` and the bot's routes respond with `401`: -->
次に、`Converse::chat` を使ってチャットの props を Inertia ページに渡します。これらの props には、認証済みユーザーとボットの最新のスレッド、およびボットのエンドポイントの URL が含まれます。ログイン済みユーザーがチャットを所有するように、ページのルートを `auth` ミドルウェアで保護してください。[allow guests](#allowing-guests)しない限り、認証済みユーザーがいない状態で `Converse::chat` を呼び出すと `AuthenticationException` がスローされ、ボットのルートは `401` を返します。

```php
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Laravel\Converse\Facades\Converse;

Route::get('/chat', function () {
    return Inertia::render('Chat', [
        'chat' => Converse::chat('assistant'),
    ]);
})->middleware('auth')->name('chat');
```

<!-- Install the frontend package for your framework: -->
使用しているフレームワーク用のフロントエンドパッケージをインストールします。

```shell tab=React
npm install @laravel/converse-react
```

```shell tab=Vue
npm install @laravel/converse-vue
```

<!-- Finally, render the `Chat` component with the `chat` prop from your page. Its render prop or slot exposes the thread's `messages`, a `composer` for the user's draft, and `isAwaitingContent`. Calling `composer.submit` sends and clears the draft, while `composer.clear` empties it without sending. `isAwaitingContent` returns `true` while a reply has started with no content yet, so you can show a "Thinking..." indicator: -->
最後に、ページからの `chat` prop を使って `Chat` コンポーネントをレンダリングします。その render prop またはスロットは、スレッドの `messages`、ユーザーの下書き用の `composer`、および `isAwaitingContent` を公開します。`composer.submit` を呼び出すと下書きが送信されて消去され、`composer.clear` は送信せずに下書きを空にします。`isAwaitingContent` は、返信が開始されていてもまだ内容がない間は `true` を返すため、「Thinking...」というインジケーターを表示できます。

```tsx tab=React
import { Chat } from "@laravel/converse-react";
import type { ChatPayload } from "@laravel/converse-react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    return (
        <Chat chat={chat}>
            {({ messages, composer, isAwaitingContent }) => (
                <>
                    {messages.map((message) => (
                        <div key={message.key}>
                            <strong>{message.role}</strong>
                            <p>{isAwaitingContent(message) ? "Thinking..." : message.content}</p>
                        </div>
                    ))}

                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            composer.submit();
                        }}
                    >
                        <input
                            value={composer.draft}
                            onChange={(event) => composer.setDraft(event.target.value)}
                        />

                        <button type="submit">Send</button>
                    </form>
                </>
            )}
        </Chat>
    );
}
```

```vue tab=Vue
<script setup lang="ts">
import { Chat } from "@laravel/converse-vue";
import type { ChatPayload } from "@laravel/converse-vue";

defineProps<{ chat: ChatPayload }>();
</script>

<template>
    <Chat :chat v-slot="{ messages, composer, isAwaitingContent }">
        <div v-for="message in messages" :key="message.key">
            <strong>{{ message.role }}</strong>
            <p>{{ isAwaitingContent(message) ? "Thinking..." : message.content }}</p>
        </div>

        <form @submit.prevent="composer.submit()">
            <input v-model="composer.draft" />

            <button type="submit">Send</button>
        </form>
    </Chat>
</template>
```

<!-- Each message's `content` property holds its full text. When a turn includes tool calls or reasoning, render `message.parts` instead to display each piece in the order it arrived. Unlike `isAwaitingContent`, `isAwaitingNextPart` also returns `true` after a tool call finishes while the model prepares its next part, so you can keep a "Thinking..." indicator visible below the parts until the reply resumes. -->
各メッセージの `content` プロパティには、その全文が格納されます。ターンにツール呼び出しや推論が含まれる場合は、代わりに `message.parts` をレンダリングして、各部分を到着順に表示します。`isAwaitingContent` とは異なり、`isAwaitingNextPart` はツール呼び出しが終了し、モデルが次の部分を準備している間も `true` を返すため、返信が再開するまで各部分の下に「Thinking...」というインジケーターを表示し続けることができます。

<!-- Tools run by the AI provider itself, such as `WebSearch` or `WebFetch`, appear as a single `provider-tool` part per call. `toolName` holds the tool's name, `state` transitions from `running` to `complete` or `error`, and `data` carries the provider's latest details such as the search query. -->
`WebSearch`や`WebFetch`など、AIプロバイダー自体が実行するツールは、呼び出しごとに単一の`provider-tool`パートとして表示されます。`toolName`にはツール名が格納され、`state`は`running`から`complete`または`error`に遷移し、`data`には検索クエリなど、プロバイダーからの最新の詳細情報が含まれます。

<!-- Each message's `citations` array lists every cited source once. Each entry provides `title`, `url`, and `host`, such as `laravel.com`, so you can display citations below the reply. -->
各メッセージの`citations`配列には、引用された各ソースが1回ずつ列挙されます。各エントリには`title`、`url`、および`laravel.com`などの`host`が含まれるため、返信の下に引用元を表示できます。

<!-- To scroll each new prompt to the top of the transcript as the reply streams in, check out [scrolling the transcript](#scrolling-the-transcript). -->
返信がストリーミングされる際に、新しいプロンプトを毎回会話履歴の先頭にスクロールする方法については、[scrolling the transcript](#scrolling-the-transcript)を参照してください。

<!-- The chat's `status` value tracks the current state: `ready`, `submitted`, `streaming`, `resuming`, or `error`. For example, show a status message while `status` is `submitted` or `streaming`: -->
チャットの`status`値は、現在の状態（`ready`、`submitted`、`streaming`、`resuming`、または`error`）を追跡します。たとえば、`status`が`submitted`または`streaming`の間は、ステータスメッセージを表示します。

```tsx tab=React
<Chat chat={chat}>
    {({ messages, composer, status }) => (
        <>
            {/* ... */}

            {(status === "submitted" || status === "streaming") && <p>Answering...</p>}
        </>
    )}
</Chat>
```

```vue tab=Vue
<Chat :chat v-slot="{ messages, composer, status }">
    <!-- ... -->

    <p v-if="status === 'submitted' || status === 'streaming'">Answering...</p>
</Chat>
```

<!-- Because messages sent mid-turn are [queued automatically](#sending-messages-from-the-browser), you don't need to disable the input while the bot is replying. -->
ターンの途中で送信されたメッセージは[queued automatically](#sending-messages-from-the-browser)ため、ボットが返信している間も入力を無効にする必要はありません。

<!-- A message's `id` updates to the persisted database ID once the turn finishes, while `key` stays constant. Always key rendered messages by `message.key` so React or Vue doesn't remount them at the end of a turn. -->
メッセージの`id`は、ターンが終了すると永続化されたデータベースIDに更新されますが、`key`は変わりません。ターンの終了時にReactやVueがメッセージを再マウントしないように、レンダリングするメッセージのキーには常に`message.key`を使用してください。

<!-- Converse streams Markdown to the browser rather than HTML. While a reply is streaming, its Markdown can be temporarily incomplete, such as an unclosed link. Pass `message.content` to `renderStreamingMarkdown`, which escapes unsafe input and returns HTML safe for `dangerouslySetInnerHTML` in React or `v-html` in Vue: -->
ConverseはHTMLではなくMarkdownをブラウザにストリーミングします。返信のストリーミング中は、閉じられていないリンクなど、Markdownが一時的に不完全な状態になることがあります。`message.content`を`renderStreamingMarkdown`に渡してください。この関数は安全でない入力をエスケープし、Reactの`dangerouslySetInnerHTML`やVueの`v-html`で安全に使用できるHTMLを返します。

```tsx tab=React
import { renderStreamingMarkdown } from "@laravel/converse-react";

{messages.map((message) => (
    <div
        key={message.key}
        dangerouslySetInnerHTML={{ __html: renderStreamingMarkdown(message.content) }}
    />
))}
```

```vue tab=Vue
<script setup lang="ts">
import { renderStreamingMarkdown } from "@laravel/converse-vue";
</script>

<template>
    <div
        v-for="message in messages"
        :key="message.key"
        v-html="renderStreamingMarkdown(message.content)"
    />
</template>
```

<a name="scrolling-the-transcript"></a>
<!-- #### Scrolling the Transcript -->
#### Scrolling the Transcript

<!-- Like most AI chat interfaces, `Chat` can scroll each new user prompt to the top of the transcript and anchor it there while the reply streams below it. The user reads the answer from its first line rather than chasing the bottom of the screen. -->
ほとんどのAIチャットインターフェースと同様に、`Chat`は新しいユーザープロンプトを毎回会話履歴の先頭にスクロールし、その下で返信がストリーミングされる間、プロンプトをその位置に固定できます。ユーザーは画面の下端を追いかけることなく、回答を最初の行から読むことができます。

<!-- To enable this behavior, attach `composer.container` as the `ref` on your scrollable transcript element, add `promptAttribute` to every user message element, and place an empty element with `composer.spacerStyle` at the end of the transcript. The spacer creates enough room at the bottom for the newest prompt to scroll to the top. -->
この動作を有効にするには、スクロール可能なトランスクリプト要素の`ref`として`composer.container`を指定し、すべてのユーザーメッセージ要素に`promptAttribute`を追加して、トランスクリプトの末尾に`composer.spacerStyle`を指定した空の要素を配置します。このスペーサーにより、最新のプロンプトを先頭までスクロールできるだけの余白が下部に確保されます。

<!-- Because the transcript container scrolls instead of the page, full-page chats place the scrollable container above the form in a flex column filling the viewport. The chat scaffolded by `converse:install` already uses this layout: -->
ページではなくトランスクリプトのコンテナーがスクロールするため、全画面のチャットでは、ビューポート全体を埋める縦方向のフレックスコンテナー内で、スクロール可能なコンテナーをフォームの上に配置します。`converse:install`で生成されるチャットのひな形は、すでにこのレイアウトを使用しています。

```tsx tab=React
import { promptAttribute } from "@laravel/converse-react";

<div className="flex h-dvh flex-col">
    <div ref={composer.container} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
        {messages.map((message) => (
            <div key={message.key} {...(message.role === "user" ? { [promptAttribute]: "" } : {})}>
                {message.content}
            </div>
        ))}

        <div style={composer.spacerStyle} />
    </div>

    <form>{/* ... */}</form>
</div>
```

```vue tab=Vue
<script setup lang="ts">
import { promptAttribute } from "@laravel/converse-vue";
</script>

<template>
    <div class="flex h-dvh flex-col">
        <div :ref="composer.container" class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
            <div
                v-for="message in messages"
                :key="message.key"
                v-bind="message.role === 'user' ? { [promptAttribute]: '' } : {}"
            >
                {{ message.content }}
            </div>

            <div :style="composer.spacerStyle" />
        </div>

        <form><!-- ... --></form>
    </div>
</template>
```

<!-- Inside a layout that renders a header, such as a starter kit's app layout, size the column to fill the space below the header instead of the full viewport. -->
スターターキットのアプリレイアウトなど、ヘッダーを表示するレイアウト内では、ビューポート全体ではなくヘッダーの下の領域を埋めるようにカラムのサイズを設定します。

<!-- By default, `Chat` anchors each new prompt 24 pixels below the top of the scrollable container. Change that offset with `scroll-padding-top` on the scrollable element. Because `Chat` reads the property for each new prompt, the offset can respond to breakpoints: -->
デフォルトでは、`Chat`は新しいプロンプトをそれぞれ、スクロール可能なコンテナーの上端から24ピクセル下の位置に固定します。このオフセットは、スクロール可能な要素の`scroll-padding-top`で変更できます。`Chat`は新しいプロンプトごとにこのプロパティを読み取るため、オフセットをブレークポイントに応じて変更できます。

```tsx tab=React
<div ref={composer.container} className="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

```vue tab=Vue
<div :ref="composer.container" class="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

<!-- You may also pass a pixel number to the `anchorOffset` prop on `Chat`, which overrides the CSS property: -->
`Chat`の`anchorOffset`プロパティにピクセル数を渡すこともできます。これにより、CSSプロパティが上書きされます。

```tsx tab=React
<Chat chat={chat} anchorOffset={48}>
```

```vue tab=Vue
<Chat :chat :anchor-offset="48">
```

<!-- Whether you use `scroll-padding-top` or `anchorOffset`, leave at least that much gap between messages so the previous message stays out of view. The `gap-6` utility above matches the default 24-pixel offset. -->
`scroll-padding-top`と`anchorOffset`のどちらを使用する場合も、前のメッセージが表示領域に入らないように、メッセージ間に少なくともそのオフセットと同じだけの間隔を空けてください。上記の`gap-6`ユーティリティは、デフォルトの24ピクセルのオフセットと一致します。

<!-- To disable prompt anchoring altogether, such as in a compact sidebar chat, pass `false` to the `anchorPrompts` prop on `Chat`. -->
コンパクトなサイドバーチャットなどでプロンプトの固定を完全に無効にするには、`Chat`の`anchorPrompts`プロパティに`false`を渡します。

<a name="running-web-turns"></a>
<!-- ### Running Web Turns -->
### Running Web Turns

<!-- The `web` connection is configured in `config/converse.php`: -->
`web`接続は`config/converse.php`で設定します。

```php
'web' => [
    'driver' => 'web',
    'middleware' => ['web'],
    'guard' => env('CONVERSE_WEB_GUARD'),
    'guests' => env('CONVERSE_WEB_GUESTS', false),
    'transport' => env('CONVERSE_WEB_TRANSPORT', 'stream'),
],
```

<!-- By default, Converse dispatches each web turn to your queue, so a [queue worker](/docs/13.x/queues#running-the-queue-worker) must be running. Each turn can run for up to `CONVERSE_TURN_TIMEOUT` seconds, unless you override it per connection with `run_timeout`. -->
デフォルトでは、Converseは各Webターンをキューにディスパッチするため、[queue worker](/docs/13.x/queues#running-the-queue-worker)が実行されている必要があります。各ターンは最大`CONVERSE_TURN_TIMEOUT`秒間実行できます。ただし、接続ごとに`run_timeout`で上書きした場合は、その値が使用されます。

<!--
> [!WARNING]
> Your queue connection's [`retry_after`](/docs/13.x/queues#job-expiration) value must be greater than this timeout. Otherwise, Converse throws an exception when a user sends a message.
-->
> [!WARNING]
> キュー接続の[`retry_after`](/docs/13.x/queues#job-expiration)の値は、このタイムアウトより大きくなければなりません。そうでない場合、ユーザーがメッセージを送信するとConverseが例外をスローします。

<!-- When your application uses the `sync` queue driver, Converse runs the turn after sending the HTTP response, so no queue worker is required. That doesn't work under `php artisan serve`, because the built-in PHP server can't finish a response early. Locally, use [Laravel Herd](https://herd.laravel.com) instead. The turn timeout isn't enforced for turns running after the response. -->
アプリケーションで`sync`キュードライバーを使用する場合、ConverseはHTTPレスポンスを送信した後にターンを実行するため、キューワーカーは不要です。PHPの組み込みサーバーはレスポンスを早期に完了できないため、`php artisan serve`ではこの動作は機能しません。ローカルでは、代わりに[Laravel Herd](https://herd.laravel.com)を使用してください。レスポンス送信後に実行されるターンには、ターンのタイムアウトは適用されません。

<a name="streaming-and-polling"></a>
<!-- #### Streaming and Polling -->
#### Streaming and Polling

<!-- By default, the browser reads each turn's events over a server-sent event stream, holding a PHP worker open while the turn runs. To avoid tying up PHP workers during long turns, switch to polling with `CONVERSE_WEB_TRANSPORT`: -->
デフォルトでは、ブラウザーはサーバー送信イベントのストリームを通じて各ターンのイベントを読み取り、ターンの実行中はPHPワーカーを占有します。長いターンの間にPHPワーカーが占有されるのを避けるには、`CONVERSE_WEB_TRANSPORT`でポーリングに切り替えてください。

```ini
CONVERSE_WEB_TRANSPORT=poll
```

<!-- With polling, the browser checks for new events every 2 seconds, or every `poll_interval` seconds if configured on the connection, so answers arrive in short chunks instead of token by token. You can also set the transport for a single bot in `routes/bot.php` with `poll` or `stream`, passing an optional interval in seconds: -->
ポーリングでは、ブラウザーは2秒ごと、または接続で設定されている場合は`poll_interval`秒ごとに新しいイベントを確認するため、回答はトークン単位ではなく短いまとまりで届きます。また、`routes/bot.php`で`poll`または`stream`を使用して、単一のボットのトランスポートを設定することもできます。必要に応じて、秒単位の間隔を渡せます。

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', Assistant::class)
    ->connection('web')
    ->poll(5);
```

<!-- Converse limits each user to following a thread's stream 10 times per minute so one visitor can't tie up workers by repeatedly reopening streams. Polling and catch-up requests aren't rate-limited. To adjust this limit, define the `converse-stream` [rate limiter](/docs/13.x/routing#rate-limiting) in the `boot` method of `AppServiceProvider`: -->
Converseは、各ユーザーがスレッドのストリームを追跡できる回数を1分あたり10回に制限し、1人の訪問者がストリームを繰り返し開き直してワーカーを占有できないようにしています。ポーリングとキャッチアップリクエストにはレート制限は適用されません。この制限を調整するには、`AppServiceProvider`の`boot`メソッドで`converse-stream`の[rate limiter](/docs/13.x/routing#rate-limiting)を定義してください。

```php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

RateLimiter::for('converse-stream', function (Request $request) {
    return $request->boolean('follow', true)
        ? Limit::perMinute(5)->by(($request->user()?->id ?: $request->ip()).'|'.$request->route('thread'))
        : Limit::none();
});
```

<!-- Your limiter runs on every stream request, so return `Limit::none()` for catch-up requests where `follow` is `false`. -->
リミッターはすべてのストリームリクエストで実行されるため、`follow`が`false`であるキャッチアップリクエストでは`Limit::none()`を返してください。

<a name="limiting-turns"></a>
<!-- #### Limiting Turns -->
#### Limiting Turns

<!-- Because every turn can call your AI provider, Converse limits each user to 10 turns per minute per bot across all of their threads. Because a [guest](#allowing-guests) could start a new session to reset their per-session counter, Converse also caps all guests sharing an IP address at 30 turns per minute per bot. Rejected requests, such as duplicates or messages sent while a thread is locked, don't count against this limit. To customize the limit, define the `converse-send` [rate limiter](/docs/13.x/routing#rate-limiting) in the `boot` method of `AppServiceProvider`: -->
各ターンでAIプロバイダーを呼び出す可能性があるため、Converseは各ユーザーのターン数を、すべてのスレッドを通算してボットごとに1分あたり10ターンに制限します。[guest](#allowing-guests)は新しいセッションを開始してセッションごとのカウンターをリセットできるため、Converseは同じIPアドレスを共有するすべてのゲストについても、ボットごとに1分あたり合計30ターンを上限としています。重複したリクエストや、スレッドがロックされている間に送信されたメッセージなど、拒否されたリクエストはこの制限にカウントされません。制限をカスタマイズするには、`AppServiceProvider`の`boot`メソッドで`converse-send`の[rate limiter](/docs/13.x/routing#rate-limiting)を定義してください。

```php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

RateLimiter::for('converse-send', function (Request $request) {
    return Limit::perMinute(30)->by(($request->user()?->id ?: $request->ip()).'|'.$request->route('bot'));
});
```

<!-- Keying the limit by user and bot gives each bot a separate quota. If your `web` connection uses a custom [`guard`](#identifying-web-users), read the user from that guard, such as `$request->user('admin')`. Return `Limit::none()` to disable turn rate limiting. Because Converse checks the limit before a turn produces a response, `converse-send` doesn't support `after` limits. -->
ユーザーとボットをキーにして制限を設定すると、各ボットに個別の割り当てが適用されます。`web`接続でカスタムの[`guard`](#identifying-web-users)を使用している場合は、`$request->user('admin')`のように、そのガードからユーザーを取得してください。ターンのレート制限を無効にするには、`Limit::none()`を返します。Converseはターンがレスポンスを生成する前に制限をチェックするため、`converse-send`は`after`制限をサポートしていません。

<!-- You may also return multiple limits together. For example, combine a per-minute limit to stop bursts with a daily limit to cap per-user AI spend: -->
複数の制限をまとめて返すこともできます。例えば、急激なリクエストの増加を抑えるための1分あたりの制限と、ユーザーごとのAI利用費に上限を設けるための1日あたりの制限を組み合わせます。

```php
RateLimiter::for('converse-send', function (Request $request) {
    $key = ($request->user()?->id ?: $request->ip()).'|'.$request->route('bot');

    return [
        Limit::perMinute(10)->by($key),
        Limit::perDay(200)->by($key),
    ];
});
```

<!-- When a user exceeds the limit, Converse responds with `429`. The chat sets [`errorCode`](#handling-errors) to `rate_limited` and populates `error` with how many seconds to wait. `Chat` automatically re-queues that message along with any messages sent while waiting, then sends them once the cooldown ends. `waitingUntil` holds the end timestamp in epoch milliseconds, and `waitingSeconds` counts down each second so you can display a live countdown: -->
ユーザーが制限を超えると、Converseは`429`で応答します。チャットは[`errorCode`](#handling-errors)を`rate_limited`に設定し、`error`に待機する秒数を格納します。`Chat`は、そのメッセージを待機中に送信されたメッセージとともに自動的にキューに戻し、クールダウンが終了すると送信します。`waitingUntil`は終了時刻をエポックからのミリ秒数で保持し、`waitingSeconds`は1秒ごとにカウントダウンするため、リアルタイムのカウントダウンを表示できます。

```tsx tab=React
{waitingSeconds !== null && <p>Sending again in {waitingSeconds}s.</p>}
```

```vue tab=Vue
<p v-if="waitingSeconds !== null">Sending again in {{ waitingSeconds }}s.</p>
```

<!-- Converse also caps each user at 3 concurrent running turns per bot across all of their threads, responding with `429` and the `concurrent_turn_limit` error code beyond that cap. Change the cap with `concurrent_turns` on your `web` connection in `config/converse.php`: -->
Converseは、各ユーザーがすべてのスレッドを通じてボットごとに同時実行できるターン数も3に制限し、その上限を超えると`429`とエラーコード`concurrent_turn_limit`で応答します。上限を変更するには、`config/converse.php`内の`web`接続で`concurrent_turns`を設定します。

```php
'web' => [
    'driver' => 'web',
    // ...
    'concurrent_turns' => 5,
],
```

<!-- Set `concurrent_turns` to `0` to allow unlimited concurrent turns. Don't add Laravel's `throttle` middleware to the `web` connection's `middleware` array, because it would also throttle stream, cancellation, and file download requests. -->
同時実行するターン数を無制限にするには、`concurrent_turns`を`0`に設定します。Laravelの`throttle`ミドルウェアを`web`接続の`middleware`配列に追加しないでください。ストリーム、キャンセル、ファイルダウンロードのリクエストにもレート制限が適用されてしまうためです。

<a name="paginating-messages"></a>
<!-- ### Paginating Messages -->
### Paginating Messages

<!-- In an [Inertia](https://inertiajs.com) application, `Converse::chat` loads the newest 50 messages as an Inertia scroll prop. Change the page size with `perPage`: -->
[Inertia](https://inertiajs.com)アプリケーションでは、`Converse::chat`は最新の50件のメッセージをInertiaのスクロールプロパティとして読み込みます。ページサイズを変更するには、`perPage`を使用します。

```php
'chat' => Converse::chat('assistant')->perPage(20),
```

<!-- To load older messages as the user scrolls up, spread `infiniteScrollProps` onto Inertia's `InfiniteScroll` component, wrapping only the messages inside it: -->
ユーザーが上にスクロールしたときに古いメッセージを読み込むには、Inertiaの`InfiniteScroll`コンポーネントに`infiniteScrollProps`を展開して渡し、その中にはメッセージだけを配置します。

```tsx tab=React
import { InfiniteScroll } from "@inertiajs/react";

<Chat chat={chat}>
    {({ messages, infiniteScrollProps }) => (
        <InfiniteScroll {...infiniteScrollProps!}>
            {messages.map((message) => (
                <article key={message.key}>{message.content}</article>
            ))}
        </InfiniteScroll>
    )}
</Chat>
```

```vue tab=Vue
<script setup lang="ts">
import { InfiniteScroll } from "@inertiajs/vue3";
</script>

<template>
    <Chat :chat v-slot="{ messages, infiniteScrollProps }">
        <InfiniteScroll v-bind="infiniteScrollProps!">
            <article v-for="message in messages" :key="message.key">
                {{ message.content }}
            </article>
        </InfiniteScroll>
    </Chat>
</template>
```

<!-- Outside Inertia, `infiniteScrollProps` is `null` and the chat props include only the newest page of messages. Because the `ChatProps` object returned by `Converse::chat` implements `Arrayable` and `Jsonable`, you can also pass it to a Blade view or return it as JSON from a route. -->
Inertia以外では、`infiniteScrollProps`は`null`となり、チャットのプロパティには最新のページのメッセージだけが含まれます。`Converse::chat`が返す`ChatProps`オブジェクトは`Arrayable`と`Jsonable`を実装しているため、Bladeビューに渡したり、ルートからJSONとして返したりすることもできます。

<a name="starting-new-threads"></a>
<!-- ### Starting New Threads -->
### Starting New Threads

<!-- Pass `new: true` to `Converse::chat` to start a fresh thread instead of resuming the user's latest one. To build a "New conversation" button, add a POST route that flashes `new_conversation` to the session and redirects back to the chat, then forward that session flag to `Converse::chat`: -->
ユーザーの最新のスレッドを再開する代わりに新しいスレッドを開始するには、`Converse::chat`に`new: true`を渡します。「新しい会話」ボタンを作成するには、`new_conversation`をフラッシュデータとしてセッションに保存し、チャットにリダイレクトするPOSTルートを追加して、そのセッションフラグを`Converse::chat`に渡します。

```php
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Laravel\Converse\Facades\Converse;

Route::get('/chat', function (Request $request) {
    return Inertia::render('Chat', [
        'chat' => Converse::chat('assistant', new: $request->session()->has('new_conversation')),
    ]);
})->middleware('auth')->name('chat');

Route::post('/chat/new', function () {
    return to_route('chat')->with('new_conversation', true);
})->middleware('auth')->name('chat.new');
```

<!-- Because the flashed value lasts for one request, the redirect opens a single new thread. Once the user sends a message in it, reloading the page resumes that new thread. -->
フラッシュデータの値は1回のリクエストでのみ有効なため、リダイレクトによって新しいスレッドが1つ開きます。ユーザーがそのスレッドでメッセージを送信すると、ページの再読み込み時にその新しいスレッドが再開されます。

<!-- On Inertia pages, wrap the button in Inertia's `Form` component and reset `chat.messages` on submission. Otherwise, `InfiniteScroll` retains its scroll state across same-page visits and shows older messages from the previous thread: -->
Inertiaページでは、ボタンをInertiaの`Form`コンポーネントで囲み、送信時に`chat.messages`をリセットします。そうしないと、`InfiniteScroll`が同じページへのアクセス間でスクロール状態を保持し、前のスレッドの古いメッセージを表示します。

```tsx tab=React
import { Form } from "@inertiajs/react";

<Form action="/chat/new" method="post" options={{ reset: ["chat.messages"] }}>
    <button type="submit">New conversation</button>
</Form>
```

```vue tab=Vue
<script setup lang="ts">
import { Form } from "@inertiajs/vue3";
</script>

<template>
    <Form action="/chat/new" method="post" :options="{ reset: ['chat.messages'] }">
        <button type="submit">New conversation</button>
    </Form>
</template>
```

<a name="sending-messages-from-the-browser"></a>
<!-- ### Sending Messages From the Browser -->
### Sending Messages From the Browser

<!-- Besides using `composer`, you can send a message programmatically with the chat's `send` function. By default, messages sent while a turn is running wait in the browser until that turn finishes. `queued` exposes those pending messages, and reloading the page discards them because they live only in browser memory. -->
`composer`を使うほかに、チャットの`send`関数でプログラムからメッセージを送信できます。デフォルトでは、ターンの実行中に送信されたメッセージは、そのターンが終了するまでブラウザ内で待機します。`queued`でこれらの保留中のメッセージにアクセスできますが、ブラウザのメモリ内にしか存在しないため、ページを再読み込みすると破棄されます。

<!-- Control how mid-turn messages behave with the `queue` prop on `Chat`: -->
`Chat`の`queue`プロパティで、ターンの途中に送信されたメッセージの動作を制御します。

<div class="content-list" markdown="1">

<!--
- `queue`: Hold the message until the current turn finishes. This is the default.
- `drop`: Discard the message.
- `interrupt`: Stop the current turn and send the new message.
-->
- `queue`: 現在のターンが終了するまでメッセージを保留します。これがデフォルトです。
- `drop`: メッセージを破棄します。
- `interrupt`: 現在のターンを停止し、新しいメッセージを送信します。

</div>

<!-- For example, to interrupt an in-progress reply whenever the user sends a new message: -->
たとえば、ユーザーが新しいメッセージを送信するたびに進行中の応答を中断するには、次のようにします。

```tsx tab=React
<Chat chat={chat} queue="interrupt">
```

```vue tab=Vue
<Chat :chat queue="interrupt">
```

<!-- `send` resolves to `false` when a message is dropped. Interrupted turns stop at the next streamed event, though your AI provider still bills for tokens already generated. -->
メッセージが破棄されると、`send`は`false`に解決されます。中断されたターンは次のストリーミングイベントで停止しますが、すでに生成されたトークンについては、AIプロバイダーから引き続き課金されます。

<!-- To let users stop a reply manually, call `cancel`. Any partial answer already streamed stays visible on screen. -->
ユーザーが返信を手動で停止できるようにするには、`cancel`を呼び出します。すでにストリーミングされた回答の一部は、そのまま画面に表示されます。

<!-- A web chat reads updates from the server only while a turn is running, so messages sent from another browser tab or device normally appear on the next send or reload. To pull updates sooner, call `sync` through a ref on `Chat`, such as when a [broadcast event](/docs/13.x/broadcasting) arrives: -->
Webチャットはターンの実行中にのみサーバーから更新を読み取るため、別のブラウザータブやデバイスから送信されたメッセージは、通常、次の送信時または再読み込み時に表示されます。より早く更新を取得するには、[broadcast event](/docs/13.x/broadcasting)が届いたときなどに、`Chat`のrefを通じて`sync`を呼び出します。

```tsx tab=React
import { Chat, type ChatPayload, type ChatRef } from "@laravel/converse-react";
import { useRef } from "react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    const conversation = useRef<ChatRef>(null);

    function onThreadChanged() {
        conversation.current?.sync();
    }

    return <Chat chat={chat} ref={conversation}>{/* ... */}</Chat>;
}
```

```vue tab=Vue
<script setup lang="ts">
import { Chat, type ChatPayload } from "@laravel/converse-vue";
import { useTemplateRef } from "vue";

defineProps<{ chat: ChatPayload }>();

const conversation = useTemplateRef("conversation");

function onThreadChanged() {
    conversation.value?.sync();
}
</script>

<template>
    <Chat ref="conversation" :chat>
        <!-- ... -->
    </Chat>
</template>
```

<!-- Converse dispatches `WebTurnAccepted` and `WebTurnFinished` as turns start and complete. Both events expose `thread` and `owner`, so you can broadcast a lightweight ping on the owner's private channel without sending any payload, since `sync` fetches the new events directly from the thread stream: -->
Converseは、ターンの開始時と完了時に`WebTurnAccepted`と`WebTurnFinished`をディスパッチします。どちらのイベントも`thread`と`owner`を公開しているため、所有者のプライベートチャンネルに、ペイロードを送信せずに軽量な通知をブロードキャストできます。`sync`がスレッドのストリームから新しいイベントを直接取得するためです。

```php
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use Laravel\Converse\Events\WebTurnAccepted;
use Laravel\Converse\Events\WebTurnFinished;

Event::listen(function (WebTurnAccepted|WebTurnFinished $event) {
    $owner = $event->owner();

    if ($owner instanceof User) {
        Broadcast::private("App.Models.User.{$owner->id}")->as('ChatUpdated')->send();
    }
});
```

<!-- Listen for `.ChatUpdated` with Laravel Echo on your page and call `onThreadChanged`. Because `$event->owner()` returns `null` for guests, this example broadcasts only to signed-in users. -->
ページ上でLaravel Echoを使って`.ChatUpdated`をリッスンし、`onThreadChanged`を呼び出します。ゲストの場合、`$event->owner()`は`null`を返すため、この例ではサインイン済みのユーザーにのみブロードキャストします。

<!-- On `WebTurnAccepted`, `isFirstTurn()` returns `true` for the first message in a brand-new thread, which is useful when you want to refresh a sidebar list of conversations. -->
`WebTurnAccepted`では、新しく作成されたスレッドの最初のメッセージに対して、`isFirstTurn()`が`true`を返します。これは、サイドバーの会話一覧を更新したい場合に便利です。

<a name="sending-files-from-the-browser"></a>
<!-- ### Sending Files From the Browser -->
### Sending Files From the Browser

<!-- The composer can attach files alongside a message draft. Call `composer.addFiles` when the user picks or pastes files, `composer.removeFile` to detach one, and read `composer.files` to render the pending attachments. Submitting the composer sends the attached files with the draft: -->
コンポーザーでは、メッセージの下書きにファイルを添付できます。ユーザーがファイルを選択または貼り付けたときは`composer.addFiles`を、添付ファイルを1つ取り外すには`composer.removeFile`を呼び出し、送信待ちの添付ファイルを表示するには`composer.files`を読み取ります。コンポーザーを送信すると、添付ファイルが下書きとともに送信されます。

```tsx tab=React
<form
    onSubmit={(event) => {
        event.preventDefault();
        composer.submit();
    }}
>
    <input
        type="file"
        multiple
        accept={composer.accept}
        onChange={(event) => {
            composer.addFiles(event.target.files ?? []);
            event.target.value = "";
        }}
    />

    {composer.files.map((file, index) => (
        <button
            key={`${file.name}-${index}`}
            type="button"
            onClick={() => composer.removeFile(file)}
        >
            Remove {file.name}
        </button>
    ))}

    <input
        value={composer.draft}
        onChange={(event) => composer.setDraft(event.target.value)}
    />

    <button type="submit">Send</button>
</form>
```

```vue tab=Vue
<script setup lang="ts">
function pickedFiles(event: Event): File[] {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    input.value = "";

    return files;
}
</script>

<template>
    <form @submit.prevent="composer.submit()">
        <input
            type="file"
            multiple
            :accept="composer.accept"
            @change="composer.addFiles(pickedFiles($event))"
        />

        <button
            v-for="(file, index) in composer.files"
            :key="`${file.name}-${index}`"
            type="button"
            @click="composer.removeFile(file)"
        >
            Remove {{ file.name }}
        </button>

        <input v-model="composer.draft" />

        <button type="submit">Send</button>
    </form>
</template>
```

<!-- Clearing the file input after each selection lets the user pick the same file again. -->
選択するたびにファイル入力をクリアすると、ユーザーが同じファイルを再び選択できるようになります。

<!-- `composer.accept` provides the allowed MIME types for the file input's `accept` attribute. The composer also validates files against your [attachment limits](#attachments) as they're added so invalid files are caught before upload, listing rejected files and their reasons in `composer.rejectedFiles`: -->
`composer.accept`は、ファイル入力の`accept`属性に使用する、許可されたMIMEタイプを提供します。また、コンポーザーはファイルの追加時に[attachment limits](#attachments)に照らして検証するため、アップロード前に無効なファイルを検出し、拒否されたファイルとその理由を`composer.rejectedFiles`に一覧表示します。

```tsx tab=React
{composer.rejectedFiles.map(({ file, reason }, index) => (
    <p key={`${file.name}-${index}`}>
        {file.name}: {reason}
    </p>
))}
```

```vue tab=Vue
<p
    v-for="({ file, reason }, index) in composer.rejectedFiles"
    :key="`${file.name}-${index}`"
>
    {{ file.name }}: {{ reason }}
</p>
```

<!-- Because browsers infer MIME types from filenames alone, the composer lets text files and files without a reported MIME type pass to the server, where Converse inspects the file contents. -->
ブラウザはファイル名だけから MIME タイプを推測するため、コンポーザーはテキストファイルと MIME タイプが報告されていないファイルをサーバーに送信できるようにし、サーバー側で Converse がファイルの内容を検査します。

<!-- You may also pass files directly to `send`, and a message may contain files with no text: -->
ファイルを `send` に直接渡すこともでき、メッセージにはテキストなしでファイルだけを含めることもできます。

```ts
send("Here is the receipt.", { files: [file] });
```

<!-- Attached files appear immediately on the user's message as `file` parts. Their `url` property holds a browser object URL for newly sent files and a signed download URL for stored files. Signed URLs are accessible only to the thread's owner and expire after one day by default, or after `url_ttl` seconds in the `attachments` array of `config/converse.php`. Browsers display images, audio, and video inline and download other file types. -->
添付ファイルは、ユーザーのメッセージに `file` パートとしてすぐに表示されます。その `url` プロパティには、新しく送信されたファイルの場合はブラウザのオブジェクト URL が、保存済みのファイルの場合は署名付きダウンロード URL が格納されます。署名付き URL にアクセスできるのはスレッドの所有者だけで、有効期限はデフォルトで 1 日後、または `config/converse.php` の `attachments` 配列にある `url_ttl` 秒後です。ブラウザは画像、音声、動画をインラインで表示し、それ以外のファイル形式はダウンロードします。

<!-- Converse saves browser uploads to your attachment disk alongside [attachments from other platforms](#attachments). Handlers read them via `$message->attachments()`, and [agents](#ai-agents) receive them as prompt attachments. Because your queue worker writes each file while your web server serves it back to the browser, configure [object storage](#database-and-cache) such as S3 when they run on separate servers. -->
Converse は、ブラウザからアップロードされたファイルを [attachments from other platforms](#attachments) とともに添付ファイル用ディスクに保存します。ハンドラーは `$message->attachments()` を介してそれらを読み取り、[agents](#ai-agents) はプロンプトの添付ファイルとして受け取ります。キューワーカーが各ファイルを書き込み、ウェブサーバーがそのファイルをブラウザに配信するため、それぞれが別のサーバーで動作する場合は、S3 などの [object storage](#database-and-cache) を設定してください。

<!-- The server enforces your [attachment limits](#attachments) as well, rejecting invalid uploads with a `422` response. `validationErrors` lists per-file errors under `files.0`, `files.1`, and so on, and whole-upload errors such as exceeding the file count under `files`. Because only regular messages may carry files, attaching files to an [approval response](#approving-tools-in-the-browser) or slash command fails validation with a `422` response too. -->
サーバーも [attachment limits](#attachments) を適用し、無効なアップロードを `422` レスポンスで拒否します。`validationErrors` は、ファイルごとのエラーを `files.0`、`files.1` などの下に、ファイル数の超過などのアップロード全体のエラーを `files` の下に一覧表示します。ファイルを含められるのは通常のメッセージだけなので、[approval response](#approving-tools-in-the-browser) またはスラッシュコマンドにファイルを添付した場合も、バリデーションに失敗して `422` レスポンスが返されます。

<!-- The browser submits messages with files as multipart requests. PHP drops files larger than `upload_max_filesize`, while PHP's `post_max_size` and your web server's body limit, such as Nginx's `client_max_body_size`, reject oversized requests with `413`. Make sure those server limits are at least as large as the maximum file and message size you allow in `config/converse.php`. -->
ブラウザは、ファイルを含むメッセージをマルチパートリクエストとして送信します。PHP は `upload_max_filesize` より大きいファイルを破棄します。一方、PHP の `post_max_size` と、Nginx の `client_max_body_size` などのウェブサーバーのボディサイズ制限は、サイズ超過のリクエストを `413` で拒否します。これらのサーバー側の制限が、`config/converse.php` で許可するファイルとメッセージの最大サイズ以上になっていることを確認してください。

<a name="approving-tools-in-the-browser"></a>
<!-- ### Approving Tools in the Browser -->
### Approving Tools in the Browser

<!-- When an agent pauses for [tool approval](#tool-approvals), its message status becomes `awaiting_approval` and `message.approvals` lists every waiting tool call. Render the pending approvals on that message and wire **Approve** and **Reject** buttons to `approve` and `reject`: -->
エージェントが [tool approval](#tool-approvals) のために一時停止すると、そのメッセージのステータスは `awaiting_approval` になり、`message.approvals` に待機中のすべてのツール呼び出しが一覧表示されます。そのメッセージに保留中の承認を表示し、**承認**ボタンと**拒否**ボタンを `approve` と `reject` に接続します。

```tsx tab=React
<Chat chat={chat}>
    {({ messages, can, approve, reject, streaming }) =>
        messages.map((message) => (
            <article key={message.key}>
                <p>{message.content}</p>

                {can.approve &&
                    message.approvals.map((approval) => (
                        <div key={approval.id}>
                            <p>{approval.tool}</p>
                            {approval.reason && <p>{approval.reason}</p>}

                            <button disabled={streaming} onClick={() => approve(approval.id)}>
                                Approve
                            </button>

                            <button disabled={streaming} onClick={() => reject(approval.id)}>
                                Reject
                            </button>
                        </div>
                    ))}
            </article>
        ))
    }
</Chat>
```

```vue tab=Vue
<Chat :chat v-slot="{ messages, can, approve, reject, streaming }">
    <article v-for="message in messages" :key="message.key">
        <p>{{ message.content }}</p>

        <template v-if="can.approve">
            <div v-for="approval in message.approvals" :key="approval.id">
                <p>{{ approval.tool }}</p>
                <p v-if="approval.reason">{{ approval.reason }}</p>

                <button :disabled="streaming" @click="approve(approval.id)">Approve</button>
                <button :disabled="streaming" @click="reject(approval.id)">Reject</button>
            </div>
        </template>
    </article>
</Chat>
```

<!-- Because handler bots never pause for tool approval, `can.approve` is `false` for handler bots. -->
ハンドラーボットはツールの承認のために一時停止することがないため、ハンドラーボットでは `can.approve` は `false` です。

<!-- The chat's `pendingApprovals` value also exposes the approvals on the newest awaiting message, so you can render an approval prompt outside the transcript, such as above the message form. -->
チャットの `pendingApprovals` 値からも、承認待ちの最新メッセージの承認情報を取得できるため、メッセージフォームの上など、会話履歴の外に承認プロンプトを表示できます。

<!-- When a turn pauses on multiple tool calls at once, `approve` and `reject` collect each decision in `decisions` keyed by approval ID and send all decisions together once every tool call has an answer. Use `decisions` to show which items the user has already answered: -->
複数のツール呼び出しでターンが同時に一時停止すると、`approve` と `reject` は承認 ID をキーとして各判断を `decisions` に収集し、すべてのツール呼び出しへの回答が揃った時点で、すべての判断をまとめて送信します。ユーザーがすでに回答した項目を表示するには、`decisions` を使用します。

```tsx tab=React
{decisions[approval.id] && <p>Waiting for the other approvals...</p>}
```

```vue tab=Vue
<p v-if="decisions[approval.id]">Waiting for the other approvals...</p>
```

<!-- To submit every decision in a single call, pass a map of approval IDs to `respond`: -->
すべての判断を 1 回の呼び出しで送信するには、承認 ID のマップを `respond` に渡します。

```ts
await respond({
    "call-1": { action: "approve" },
    "call-2": { action: "reject" },
});
```

<!-- Converse dispatches `WebApprovalRequested` when a web turn pauses for approval and `WebApprovalResolved` when the browser submits its decisions. Both events expose `thread` and `approvals`, and `WebApprovalResolved` provides `decisionFor` to inspect the decision for a specific approval. -->
Converse は、Web のターンが承認待ちで一時停止すると `WebApprovalRequested` を、ブラウザが判断を送信すると `WebApprovalResolved` をディスパッチします。どちらのイベントも `thread` と `approvals` を公開し、`WebApprovalResolved` は特定の承認に対する判断を確認するための `decisionFor` を提供します。

<a name="reacting-to-the-chat"></a>
<!-- ### Reacting to the Chat -->
### Reacting to the Chat

<!-- The `onToolResult` callback on `Chat` fires as soon as a tool call returns its result. When an agent's tool modifies application data, use `onToolResult` to refresh the affected Inertia props: -->
`Chat` の `onToolResult` コールバックは、ツール呼び出しが結果を返すとすぐに実行されます。エージェントのツールがアプリケーションデータを変更した場合は、`onToolResult` を使用して、影響を受ける Inertia の props を更新します。

```tsx tab=React
<Chat chat={chat} onToolResult={() => router.reload({ only: ["todos"] })}>
```

```vue tab=Vue
<Chat :chat :on-tool-result="() => router.reload({ only: ['todos'] })">
```

<!-- The callback receives the tool call part with `toolName`, `input`, `output`, `errorText`, and `state`, which is `complete`, `error`, or `denied`. For tools that require [approval](#approving-tools-in-the-browser), `onToolResult` runs after the user resolves the approval. -->
コールバックは、`toolName`、`input`、`output`、`errorText`、および値が `complete`、`error`、`denied` のいずれかである `state` を含むツール呼び出しパートを受け取ります。[approval](#approving-tools-in-the-browser) が必要なツールでは、ユーザーが承認に対する判断を下した後に `onToolResult` が実行されます。

<!-- The `onFinish` callback receives the bot's message at the end of each turn. Because pausing for approval also ends the current turn, `message.status` may be `awaiting_approval`: -->
`onFinish` コールバックは、各ターンの終了時にボットのメッセージを受け取ります。承認待ちでの一時停止も現在のターンを終了するため、`message.status` は `awaiting_approval` になる場合があります。

```tsx tab=React
<Chat chat={chat} onFinish={(message) => console.log(message.content)}>
```

```vue tab=Vue
<Chat :chat :on-finish="(message) => console.log(message.content)">
```

<!-- Both callbacks also fire for turns sent from another tab or device once the chat reads them, such as after calling [`sync`](#sending-messages-from-the-browser). If a tab reconnects after those events were [pruned](#pruning-threads), the chat catches up from the stored transcript without invoking either callback. -->
どちらのコールバックも、別のタブやデバイスから送信されたターンについて、[`sync`](#sending-messages-from-the-browser) を呼び出した後など、チャットがそれらを読み込んだ時点で実行されます。それらのイベントが [pruned](#pruning-threads) された後にタブが再接続した場合、チャットはどちらのコールバックも呼び出さずに、保存された会話履歴から最新の状態に追いつきます。

<!-- For lower-level integrations, `onEvent` receives every raw AG-UI event as it streams in. -->
より低レベルの連携では、`onEvent` がストリーミングされるすべての生の AG-UI イベントを受け取ります。

<a name="handling-errors"></a>
<!-- ### Handling Errors -->
### Handling Errors

<!-- When a request fails, the user's message stays on screen and `error` holds the error message. Call `retry` to resend the failed request or `clearError` to dismiss it. Because handler bots don't replay failed turns, check `can.retry` before rendering a retry button: -->
リクエストが失敗すると、ユーザーのメッセージは画面に残り、`error` にエラーメッセージが保持されます。失敗したリクエストを再送信するには `retry` を、エラーを非表示にするには `clearError` を呼び出します。ハンドラーボットは失敗したターンを再実行しないため、再試行ボタンを表示する前に `can.retry` を確認してください。

```tsx tab=React
<Chat chat={chat}>
    {({ messages, composer, error, can, retry, clearError }) => (
        <>
            {/* ... */}

            {error && (
                <div>
                    <p>{error}</p>

                    {can.retry && <button onClick={() => retry()}>Retry</button>}

                    <button onClick={() => clearError()}>Dismiss</button>
                </div>
            )}
        </>
    )}
</Chat>
```

```vue tab=Vue
<Chat :chat v-slot="{ messages, composer, error, can, retry, clearError }">
    <!-- ... -->

    <div v-if="error">
        <p>{{ error }}</p>

        <button v-if="can.retry" @click="retry()">Retry</button>

        <button @click="clearError()">Dismiss</button>
    </div>
</Chat>
```

<!-- Alongside `error`, `errorCode` provides a machine-readable code such as `approval_mismatch` when a user answers an approval that's no longer pending. When the server rejects a request with `422`, such as an upload exceeding your [attachment limits](#attachments), `validationErrors` holds the errors keyed by field name. Calling `clearError` resets all three values. -->
`error` に加えて、`errorCode` は、ユーザーがすでに保留中ではなくなった承認に回答した場合に `approval_mismatch` などの機械可読なコードを提供します。[attachment limits](#attachments) を超えるアップロードなど、サーバーが `422` でリクエストを拒否した場合、`validationErrors` はフィールド名をキーとしてエラーを保持します。`clearError` を呼び出すと、これら 3 つの値がすべてリセットされます。

<!-- To run side effects whenever a request fails, pass an `onError` callback to `Chat`: -->
リクエストが失敗するたびに副作用を実行するには、`Chat` に `onError` コールバックを渡します。

```tsx tab=React
<Chat chat={chat} onError={(error) => console.error(error)}>
```

```vue tab=Vue
<Chat :chat :on-error="(error) => console.error(error)">
```

<a name="identifying-web-users"></a>
<!-- ### Identifying Web Users -->
### Identifying Web Users

<!-- By default, Converse associates each web chat with the user signed into your application's default authentication guard. To use another guard, such as an admin panel guard, set `guard` on the `web` connection in `config/converse.php` and protect your chat page route with matching middleware such as `auth:admin`: -->
デフォルトでは、Converse は各 Web チャットを、アプリケーションのデフォルトの認証ガードでサインインしているユーザーに関連付けます。管理パネル用のガードなど、別のガードを使用するには、`config/converse.php` 内の `web` 接続で `guard` を設定し、`auth:admin` などの対応するミドルウェアでチャットページのルートを保護してください。

```php
'guard' => 'admin',
```

<!-- If a web chat should be scoped to something other than the `User` model, such as a `TeamMember`, register a closure with `Converse::resolveUsersUsing` in the `boot` method of `AppServiceProvider`. The closure receives the incoming `Request` and the web connection's name: -->
Web チャットのスコープを `User` モデル以外のもの（`TeamMember` など）にする場合は、`AppServiceProvider` の `boot` メソッド内で `Converse::resolveUsersUsing` を使用してクロージャを登録します。このクロージャは、受信した `Request` と Web 接続の名前を受け取ります。

```php
use App\Models\TeamMember;
use Illuminate\Http\Request;
use Laravel\Converse\Facades\Converse;

/**
 * Bootstrap any application services.
 */
public function boot(): void
{
    Converse::resolveUsersUsing(function (Request $request, string $connection): ?TeamMember {
        return $request->user()?->currentTeamMember;
    });
}
```

<!-- Your resolver must return an Eloquent model or an object with an `id` property, and it should return only a participant the current request is authorized to chat as. Once a resolver is registered, Converse ignores the connection's `guard` option, so read the user from whichever guard you need inside the closure, such as `$request->user('admin')`. -->
リゾルバーは Eloquent モデルまたは `id` プロパティを持つオブジェクトを返す必要があり、現在のリクエストでその参加者としてチャットすることが許可されている参加者のみを返すべきです。リゾルバーを登録すると、Converse は接続の `guard` オプションを無視するため、クロージャ内で `$request->user('admin')` などを使用し、必要なガードからユーザーを取得してください。

<!-- Your resolver also runs during [terminal chat](#chatting-from-the-terminal) with `--user`. In that case, Converse passes the terminal connection name and a request whose `user` method returns the user loaded from that guard. -->
リゾルバーは、`--user` を指定した [terminal chat](#chatting-from-the-terminal) の実行中にも動作します。その場合、Converse はターミナル接続名と、`user` メソッドがそのガードから読み込まれたユーザーを返すリクエストを渡します。

<!-- On the `web` connection, every bot event's `user` method returns a `Laravel\Converse\User` built from the resolved model's key and `name` attribute. To customize those fields, define `toConverseUser` on your `User` model or on the model returned by your resolver: -->
`web` 接続では、すべてのボットイベントの `user` メソッドが、解決されたモデルのキーと `name` 属性から構築された `Laravel\Converse\User` を返します。これらのフィールドをカスタマイズするには、`User` モデル、またはリゾルバーが返すモデルに `toConverseUser` を定義します:

```php
use Laravel\Converse\User as ConverseUser;

/**
 * Get the Converse representation of the user.
 */
public function toConverseUser(): ConverseUser
{
    return new ConverseUser(
        id: (string) $this->getKey(),
        name: $this->name,
        username: $this->email,
    );
}
```

<a name="allowing-guests"></a>
<!-- ### Allowing Guests -->
### Allowing Guests

<!-- By default, Converse blocks web chat requests from visitors who aren't signed in. To allow guests on the `web` connection, set `guests` to `true` in `config/converse.php` or set `CONVERSE_WEB_GUESTS=true` in `.env`: -->
デフォルトでは、Converse はサインインしていない訪問者からの Web チャットリクエストをブロックします。`web` 接続でゲストを許可するには、`config/converse.php` で `guests` を `true` に設定するか、`.env` で `CONVERSE_WEB_GUESTS=true` を設定します:

```php
'guests' => true,
```

<!-- Because guest chats run your agent for any visitor, Converse automatically applies the [`converse-send` rate limiter](#limiting-turns) at 10 turns per minute per session and 30 turns per minute per IP address. You can tighten those limits in `converse-send` or lower `concurrent_turns` on the connection. -->
ゲストチャットでは、どの訪問者に対してもエージェントが実行されるため、Converse は自動的に [`converse-send` rate limiter](#limiting-turns) を適用し、セッションごとに毎分 10 ターン、IP アドレスごとに毎分 30 ターンに制限します。`converse-send` でこれらの制限を厳しくするか、接続の `concurrent_turns` を引き下げることができます。

<!-- Remove `auth` and `verified` middleware from your chat page route so guests can load the page. Converse scopes each guest's threads to their session, and every bot event's `user` method returns an anonymous user. -->
ゲストがページを読み込めるように、チャットページのルートから `auth` と `verified` ミドルウェアを削除します。Converse は各ゲストのスレッドのスコープをそのゲストのセッションに限定し、すべてのボットイベントの `user` メソッドは匿名ユーザーを返します。

<!-- To allow guests for a single bot without opening the whole connection, call `allowGuests` in `routes/bot.php`. This takes precedence over the connection's `guests` option: -->
接続全体を開放せずに単一のボットでゲストを許可するには、`routes/bot.php` で `allowGuests` を呼び出します。これは接続の `guests` オプションより優先されます:

```php
use App\Ai\Agents\SalesAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('sales', SalesAgent::class)
    ->connection('web')
    ->allowGuests();
```

<!-- Pass `false` to block guests on a specific bot even when the connection allows them: -->
接続でゲストを許可している場合でも、特定のボットでゲストをブロックするには、`false` を渡します:

```php
use App\Ai\Agents\BillingAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('billing', BillingAgent::class)
    ->connection('web')
    ->allowGuests(false);
```

<!-- Because each web connection registers separate routes and options, you can also define a dedicated `guest` connection with tighter limits, such as fewer concurrent turns, while signed-in users stay on `web`: -->
各 Web 接続は個別のルートとオプションを登録するため、サインイン済みのユーザーには引き続き `web` を使用しながら、同時ターン数を減らすなど、より厳しい制限を設けた専用の `guest` 接続を定義することもできます:

```php
'guest' => [
    'driver' => 'web',
    'middleware' => ['web'],
    'guests' => true,
    'concurrent_turns' => 1,
],
```

<!-- Register your bot on both connections in `routes/bot.php`, and pass `connection: 'guest'` to `Converse::chat` on public pages: -->
`routes/bot.php` で両方の接続にボットを登録し、公開ページでは `Converse::chat` に `connection: 'guest'` を渡します:

```php
Converse::agent('sales', SalesAgent::class)
    ->connection('web', 'guest');
```

```php
'chat' => Converse::chat('sales', connection: 'guest'),
```

<a name="building-your-own-chat"></a>
<!-- ### Building Your Own Chat -->
### Building Your Own Chat

<!-- The `Chat` component is the recommended way to render web chat. Under the hood, it wraps the `useChat` hook in React and composable in Vue, which expose the same chat state and actions without rendering markup. Call `useChat` directly when you want full control over your component structure, wiring up the composer and [transcript scrolling](#scrolling-the-transcript) yourself: -->
Web チャットの表示には、`Chat` コンポーネントの使用を推奨します。内部では、React の `useChat` フックおよび Vue のコンポーザブルをラップしています。これらは、マークアップを描画せずに同じチャットの状態とアクションを提供します。コンポーネントの構造を完全に制御したい場合は、`useChat` を直接呼び出し、メッセージ入力欄と [transcript scrolling](#scrolling-the-transcript) を自分で連携させてください。

```tsx tab=React
import { useChat, type ChatPayload } from "@laravel/converse-react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    const { messages, send, status } = useChat(chat);

    // ...
}
```

```vue tab=Vue
<script setup lang="ts">
import { useChat, type ChatPayload } from "@laravel/converse-vue";

const props = defineProps<{ chat: ChatPayload }>();

const { messages, send, status } = useChat(() => props.chat);
</script>
```

<!-- In Vue, pass the chat payload as a getter so partial Inertia reloads and older message pages update the transcript reactively. To explore every option `useChat` accepts, check out the [React package README](https://github.com/laravel/converse/tree/1.x/packages/react#readme) or [Vue package README](https://github.com/laravel/converse/tree/1.x/packages/vue#readme). -->
Vue では、チャットのペイロードをゲッターとして渡すことで、Inertia の部分的な再読み込みや過去のメッセージページによって会話履歴がリアクティブに更新されるようにします。`useChat` が受け付けるすべてのオプションについては、[React package README](https://github.com/laravel/converse/tree/1.x/packages/react#readme) または [Vue package README](https://github.com/laravel/converse/tree/1.x/packages/vue#readme) を参照してください。

<a name="custom-drivers"></a>
<!-- ## Custom Drivers -->
## Custom Drivers

<!-- To integrate another chat platform, register a custom driver with `Converse::extend` in the `boot` method of `AppServiceProvider`: -->
別のチャットプラットフォームを統合するには、`AppServiceProvider` の `boot` メソッド内で `Converse::extend` を使ってカスタムドライバーを登録します。

```php
use App\Bots\Drivers\DiscordDriver;
use Laravel\Converse\Facades\Converse;

/**
 * Bootstrap any application services.
 */
public function boot(): void
{
    Converse::extend('discord', fn ($app, array $config) => new DiscordDriver($config));
}
```

<!-- Then configure a connection using that driver in `config/converse.php`: -->
次に、`config/converse.php` でそのドライバーを使用する接続を設定します。

```php
'connections' => [
    'discord' => [
        'driver' => 'discord',
        'bot_token' => env('DISCORD_BOT_TOKEN'),
    ],
],
```

<!-- Extend `Laravel\Converse\Drivers\Driver` and implement `events`, which turns an incoming webhook payload into bot events, and `sendMessage`. To accept webhooks, also implement `ReceivesWebhooks` and verify request authenticity in `verify`: -->
`Laravel\Converse\Drivers\Driver` を継承し、受信した Webhook ペイロードをボットイベントに変換する `events` と、`sendMessage` を実装します。Webhook を受け付けるには、`ReceivesWebhooks` も実装し、`verify` でリクエストの真正性を検証します。

```php
<?php

namespace App\Bots\Drivers;

use Illuminate\Http\Request;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Contracts\Drivers\ReceivesWebhooks;
use Laravel\Converse\Drivers\Driver;
use Laravel\Converse\Markdown;
use Laravel\Converse\SentMessage;
use Laravel\Converse\Thread;

class DiscordDriver extends Driver implements ReceivesWebhooks
{
    /**
     * Determine if the incoming webhook is authentic.
     */
    public function verify(Request $request): bool
    {
        // ...
    }

    /**
     * Convert the webhook payload into bot events.
     */
    public function events(array $payload): iterable
    {
        // ...
    }

    /**
     * Send a message to the given thread.
     */
    public function sendMessage(Thread $thread, Card|Markdown|string $content): SentMessage
    {
        // ...
    }
}
```

<!-- The driver's connection configuration is available on `$this->config`. -->
ドライバーの接続設定は `$this->config` で利用できます。

<!-- In `events`, yield one bot event per incoming message. Attach the platform's message ID with `withId` and event ID with `withEventId` so Converse can deduplicate repeated webhooks, and pass `isSelf: true` on `User` for messages sent by the bot itself so Converse ignores them: -->
`events` では、受信メッセージごとにボットイベントを 1 つ yield します。Converse が繰り返し届く Webhook の重複を排除できるように、`withId` でプラットフォームのメッセージ ID を、`withEventId` でイベント ID を付与します。また、ボット自身が送信したメッセージについては、Converse が無視するように、`User` に `isSelf: true` を渡します。

```php
use DateTimeImmutable;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Thread;
use Laravel\Converse\User;

/**
 * Convert the webhook payload into bot events.
 */
public function events(array $payload): iterable
{
    $author = $payload['author'];

    yield Message::make(
        new Thread($this->connection(), $payload['channel_id']),
        $payload['content'],
        new User($author['id'], name: $author['username'], isSelf: $author['id'] === $this->config['bot_id']),
        new DateTimeImmutable($payload['timestamp']),
    )->withId($payload['id'])->withEventId($payload['event_id']);
}
```

<!-- Implement the corresponding interfaces in `Laravel\Converse\Contracts\Drivers` for every feature your platform supports. Each interface enables its matching [capability](#capabilities), such as `SupportsEditMessages` enabling `Capability::EditMessage`. Two additional interfaces customize webhook and agent behavior: -->
プラットフォームがサポートする各機能について、`Laravel\Converse\Contracts\Drivers` 内の対応するインターフェースを実装します。各インターフェースは、それに対応する [capability](#capabilities) を有効にします。たとえば、`SupportsEditMessages` は `Capability::EditMessage` を有効にします。さらに 2 つのインターフェースで、Webhook とエージェントの動作をカスタマイズできます。

<div class="content-list" markdown="1">

<!--
- `SupportsCreateInlineResponses`: Return an immediate HTTP response from `createInlineResponse` for webhooks that require one, such as a platform verification challenge.
- `SuppliesAgentHistory`: Tell Converse that agents already receive their message history elsewhere, such as from stored conversations, so Converse doesn't register the `ListMessages` tool.
-->
- `SupportsCreateInlineResponses`: プラットフォームの検証チャレンジなど、即時のHTTPレスポンスを必要とするWebhookに対して、`createInlineResponse`からレスポンスを返します。
- `SuppliesAgentHistory`: エージェントが保存済みの会話などの別の場所からすでにメッセージ履歴を受け取っていることをConverseに伝え、Converseが`ListMessages`ツールを登録しないようにします。

</div>

<!-- You may also implement `ProvidesSetup` so `php artisan converse:setup` can configure your platform interactively. Its `setup` method receives a `Laravel\Converse\Setup` helper and can use [Laravel Prompts](/docs/13.x/prompts) to collect credentials: -->
`ProvidesSetup`を実装して、`php artisan converse:setup`がプラットフォームを対話形式で設定できるようにすることもできます。その`setup`メソッドは`Laravel\Converse\Setup`ヘルパーを受け取り、[Laravel Prompts](/docs/13.x/prompts)を使用して認証情報を収集できます。

```php
use Laravel\Converse\Setup;

use function Laravel\Prompts\password;

/**
 * Connect the platform to the bot.
 */
public function setup(Setup $setup): void
{
    $token = password('Bot token', required: true);

    $setup->writeEnvironment([
        'bot_token' => $token,
        'webhook_secret' => $setup->webhookSecret(),
    ]);

    // Register $setup->webhookUrl() with the platform using $token...
}
```

<!-- `$setup->webhookUrl()` prompts for your application's public URL and returns the bot's webhook URL. `$setup->webhookSecret()` returns the configured secret or generates a new random one. `$setup->writeEnvironment()` writes each changed value to `.env` using the connection and key name, such as `DISCORD_BOT_TOKEN`, and updates the runtime configuration array, though the current driver instance keeps its original `$this->config`. -->
`$setup->webhookUrl()`はアプリケーションの公開URLの入力を求め、ボットのWebhook URLを返します。`$setup->webhookSecret()`は設定済みのシークレットを返すか、新しいランダムなシークレットを生成します。`$setup->writeEnvironment()`は、接続名とキー名を使用して、変更された各値を`DISCORD_BOT_TOKEN`などの名前で`.env`に書き込み、実行時の設定配列を更新します。ただし、現在のドライバインスタンスは元の`$this->config`を保持します。

<a name="pruning-threads"></a>
<!-- ## Pruning Threads -->
## Pruning Threads

<!-- Converse retains threads and web chat events for `CONVERSE_STORAGE_RETENTION` days, defaulting to 60. Any thread with no active subscription and no activity for that many days becomes eligible for pruning along with its messages and stored attachments. Converse doesn't prune the separate conversations stored by the AI SDK. -->
ConverseはスレッドとWebチャットイベントを`CONVERSE_STORAGE_RETENTION`日間保持します。デフォルトは60です。有効なサブスクリプションがなく、その日数にわたってアクティビティがないスレッドは、メッセージや保存済みの添付ファイルとともに削除対象になります。Converseは、AI SDKによって別途保存される会話を削除しません。

<!-- Both `Thread` and `ThreadEvent` are [prunable Eloquent models](/docs/13.x/eloquent#pruning-models). Because `model:prune` discovers models only under `app/Models`, pass Converse's models explicitly when scheduling pruning in `routes/console.php`. If your application doesn't use [web chat](#web-chat), pass only `Thread::class`: -->
`Thread`と`ThreadEvent`はどちらも[prunable Eloquent models](/docs/13.x/eloquent#pruning-models)です。`model:prune`は`app/Models`配下のモデルのみを検出するため、`routes/console.php`で削除をスケジュールする際は、Converseのモデルを明示的に渡してください。アプリケーションで[web chat](#web-chat)を使用しない場合は、`Thread::class`のみを渡してください。

```php
use Illuminate\Support\Facades\Schedule;
use Laravel\Converse\Models\Thread;
use Laravel\Converse\Models\ThreadEvent;

Schedule::command('model:prune', [
    '--model' => [ThreadEvent::class, Thread::class],
])->daily();
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- In your test suite, you don't want bots hitting real Slack or Telegram APIs. Call `Converse::fake()` to capture outgoing messages in memory, dispatch an incoming event with `Converse::incoming()`, and assert against the fake. -->
テストスイートでは、ボットが実際のSlackやTelegramのAPIにアクセスすることは避けたいものです。`Converse::fake()`を呼び出して送信メッセージをメモリに記録し、`Converse::incoming()`で受信イベントをディスパッチして、フェイクに対してアサーションを行います。

<!-- Because Converse persists incoming messages to your database and runs turns on your queue, use `RefreshDatabase` and the `sync` queue driver in your tests: -->
Converseは受信メッセージをデータベースに永続化し、キュー上でターンを実行するため、テストでは`RefreshDatabase`と`sync`キュードライバを使用してください。

```php tab=Pest
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;
use Laravel\Converse\User;

test('the bot replies to a mention', function () {
    $fake = Converse::fake();

    Converse::incoming('deploy', Message::make(
        new Thread('slack', 'C0123456789'),
        'Hello @deploy',
        new User('U0000001', name: 'Jane'),
        now()->toDateTimeImmutable(),
    )->withMention());

    $fake->assertSent('Hello, Jane!');
});
```

```php tab=PHPUnit
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;
use Laravel\Converse\User;

public function test_the_bot_replies_to_a_mention(): void
{
    $fake = Converse::fake();

    Converse::incoming('deploy', Message::make(
        new Thread('slack', 'C0123456789'),
        'Hello @deploy',
        new User('U0000001', name: 'Jane'),
        now()->toDateTimeImmutable(),
    )->withMention());

    $fake->assertSent('Hello, Jane!');
}
```

<!-- The bot must already be registered on the event's connection. String assertions match any recorded message containing the given text, cards match against their fallback text, attachments match against their caption or filename when there's no caption, and ephemeral messages are recorded as sent messages. The fake provides these assertions: -->
ボットは、イベントの接続にあらかじめ登録されている必要があります。文字列のアサーションは、指定したテキストを含む記録済みのメッセージに一致します。カードはフォールバックテキストと照合され、添付ファイルはキャプション、またはキャプションがない場合はファイル名と照合されます。一時的なメッセージは送信済みメッセージとして記録されます。フェイクは以下のアサーションを提供します。

```php
use Laravel\Converse\Enums\Emoji;

// Assert a message was sent...
$fake->assertSent('Hello, Jane!');
$fake->assertSentCount(1);
$fake->assertNothingSent();

// Assert a message was edited or deleted...
$fake->assertEdited('approved');
$fake->assertDeleted();

// Assert a reaction was added or removed...
$fake->assertReactionAdded(Emoji::Eyes);
$fake->assertReactionRemoved(Emoji::Eyes);

// Assert an attachment or a direct message was sent...
$fake->assertAttachmentSent();
$fake->assertDirectMessageSent('slack', 'U0000001');

// Assert a typing indicator status was shown...
$fake->assertStatus('Searching the docs...');

// Assert a tool approval was requested or resolved...
$fake->assertApprovalRequested();
$fake->assertApprovalRequested('SendMessage');
$fake->assertApprovalResolved(approved: true);
```

<!-- Most assertions also have negated counterparts, including `assertNotSent`, `assertNotEdited`, `assertNotDeleted`, `assertReactionNotAdded`, `assertAttachmentNotSent`, and `assertNoApprovalRequested`. -->
ほとんどのアサーションには、`assertNotSent`、`assertNotEdited`、`assertNotDeleted`、`assertReactionNotAdded`、`assertAttachmentNotSent`、`assertNoApprovalRequested`など、対応する否定形もあります。

<!-- For finer assertions, pass a closure to `assertSent`, `assertNotSent`, `assertEdited`, `assertNotEdited`, `assertAttachmentSent`, `assertAttachmentNotSent`, or `assertDirectMessageSent`. The closure receives the message content, which may be a string, `Markdown`, or `Card`, along with the target `Thread`: -->
より詳細なアサーションを行うには、`assertSent`、`assertNotSent`、`assertEdited`、`assertNotEdited`、`assertAttachmentSent`、`assertAttachmentNotSent`、または`assertDirectMessageSent`にクロージャを渡します。クロージャは、文字列、`Markdown`、または`Card`であるメッセージ内容と、対象の`Thread`を受け取ります。

```php
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Thread;

$fake->assertSent(function (mixed $content, Thread $thread) {
    return $content instanceof Card && $thread->channel()->id() === 'C0123456789';
});
```

<!-- To test an agent bot without calling your AI provider, [fake the agent](/docs/13.x/ai-sdk#testing-agents) before sending the event: -->
AIプロバイダーを呼び出さずにエージェントボットをテストするには、イベントを送信する前に[fake the agent](/docs/13.x/ai-sdk#testing-agents)します。

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\BotEvents\Message;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;
use Laravel\Converse\User;

SupportAgent::fake(['Hello, Jane!']);

$fake = Converse::fake();

Converse::incoming('support', Message::make(
    new Thread('slack', 'C0123456789'),
    'Hello @support',
    new User('U0000001', name: 'Jane'),
    now()->toDateTimeImmutable(),
)->withMention());

$fake->assertSent('Hello, Jane!');
```

<!-- To test a button click, send an `Action` event to a bot whose handler implements `HandlesActions`, such as `SupportBot` from the [combined agent and handler example](#combining-agents-and-handlers): -->
ボタンのクリックをテストするには、[combined agent and handler example](#combining-agents-and-handlers)の`SupportBot`のように、ハンドラーが`HandlesActions`を実装しているボットに`Action`イベントを送信します。

```php
use Laravel\Converse\BotEvents\Action;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\Thread;
use Laravel\Converse\User;

Converse::incoming('support', new Action(
    new Thread('slack', 'C0123456789'),
    'approve-refund',
    new User('U0000001', name: 'Jane'),
    value: '1042',
    messageId: '1712345678.000100',
));

$fake->assertEdited('approved');
```

<!-- When an agent's tools look up users or download attachments, seed the fake with `withUsers` and `withAttachmentContents`. `withUsers` and `withChannels` also supply the `@user` and `#channel` destinations resolved by [scheduled turns](#scheduled-turns): -->
エージェントのツールがユーザーを検索したり添付ファイルをダウンロードしたりする場合は、`withUsers`と`withAttachmentContents`でフェイクに初期データを設定します。`withUsers`と`withChannels`は、[scheduled turns](#scheduled-turns)によって解決される`@user`と`#channel`の送信先も提供します。

```php
use Laravel\Converse\Channel;
use Laravel\Converse\Facades\Converse;
use Laravel\Converse\User;

$fake = Converse::fake()
    ->withUsers(new User('U0000001', name: 'Jane', username: 'jane'))
    ->withChannels(new Channel('C0123456789', '#support'))
    ->withAttachmentContents('F0000001', 'Invoice contents');
```

<a name="testing-web-chats"></a>
<!-- ### Testing Web Chats -->
### Testing Web Chats

<!-- Because a [web chat](#web-chat) receives messages over HTTP, test it by posting to the bot's `web` route as an authenticated user and reading the resulting messages from `Converse::chat`: -->
[web chat](#web-chat)はHTTP経由でメッセージを受信するため、認証済みユーザーとしてボットの`web`ルートにPOSTし、結果のメッセージを`Converse::chat`から読み取ることでテストします。

```php tab=Pest
use App\Ai\Agents\Assistant;
use App\Models\User;
use Laravel\Converse\Facades\Converse;

test('the assistant answers in the web chat', function () {
    Assistant::fake(['Hello, Jane!']);

    $this->actingAs(User::factory()->create());

    $this->postJson('/converse/assistant/web', [
        'messages' => [['id' => 'message-1', 'role' => 'user', 'content' => 'Hello']],
    ])->assertAccepted();

    $messages = collect(Converse::chat('assistant')->toArray()['messages']);

    expect($messages->firstWhere('role', 'assistant')['content'])->toBe('Hello, Jane!');
});
```

```php tab=PHPUnit
use App\Ai\Agents\Assistant;
use App\Models\User;
use Laravel\Converse\Facades\Converse;

public function test_the_assistant_answers_in_the_web_chat(): void
{
    Assistant::fake(['Hello, Jane!']);

    $this->actingAs(User::factory()->create());

    $this->postJson('/converse/assistant/web', [
        'messages' => [['id' => 'message-1', 'role' => 'user', 'content' => 'Hello']],
    ])->assertAccepted();

    $messages = collect(Converse::chat('assistant')->toArray()['messages']);

    $this->assertSame('Hello, Jane!', $messages->firstWhere('role', 'assistant')['content']);
}
```

<!-- With the `sync` queue driver, the turn finishes before the HTTP request returns. -->
`sync`キュードライバーを使用すると、HTTPリクエストが戻る前にターンが完了します。
