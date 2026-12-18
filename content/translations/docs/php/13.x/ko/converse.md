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
[Laravel Converse](https://github.com/laravel/converse)는 Slack, Telegram, GitHub, Microsoft Teams와 자체 애플리케이션의 웹 페이지에서 소통하는 챗봇을 구축할 수 있는 통합 API를 제공합니다. 봇을 한 번 작성하면 Converse가 각 플랫폼의 웹훅, 스레드, 메시지 형식을 처리합니다.

<!-- For example, you might build a support bot that answers questions in your team's Slack channels, replies to new GitHub issues, and chats with customers on your application's help page. Converse also integrates with the [Laravel AI SDK](/docs/13.x/ai-sdk), so an AI agent can answer your bot's messages while Converse manages conversation memory, typing indicators, [tools](#agent-tools), and [tool approvals](#tool-approvals). -->
예를 들어 팀의 Slack 채널에서 질문에 답하고, 새로운 GitHub 이슈에 답변하며, 애플리케이션의 도움말 페이지에서 고객과 대화하는 지원 봇을 구축할 수 있습니다. Converse는 [Laravel AI SDK](/docs/13.x/ai-sdk)와도 통합되므로 AI 에이전트가 봇의 메시지에 답하는 동안 Converse가 대화 메모리, 입력 중 표시, [tools](#agent-tools), [tool approvals](#tool-approvals)을 관리할 수 있습니다.

<!-- If you're starting a new agent project from scratch, check out [Agent Kit](/docs/13.x/agent-kit), which ships with Converse and the AI SDK already configured. -->
새로운 에이전트 프로젝트를 처음부터 시작한다면, Converse와 AI SDK가 이미 구성된 상태로 제공되는 [Agent Kit](/docs/13.x/agent-kit)을 살펴보세요.

<a name="installation"></a>
<!-- ## Installation -->
## Installation

<!-- Converse requires PHP 8.4 or higher. Install it in your application with Composer: -->
Converse를 사용하려면 PHP 8.4 이상이 필요합니다. Composer로 애플리케이션에 설치하세요:

```shell
composer require laravel/converse
```

<!-- Next, run the `converse:install` Artisan command: -->
다음으로, `converse:install` Artisan 명령어를 실행하세요:

```shell
php artisan converse:install
```

<!-- This command publishes `config/converse.php`, `routes/bot.php`, and the Converse and AI SDK migrations. It also generates an `Assistant` agent in `app/Ai/Agents`, registers it as the `assistant` bot, and offers to run your database migrations. -->
이 명령어는 `config/converse.php`, `routes/bot.php` 및 Converse와 AI SDK의 마이그레이션을 게시합니다. 또한 `app/Ai/Agents`에 `Assistant` 에이전트를 생성하고, 이를 `assistant` 봇으로 등록하며, 데이터베이스 마이그레이션을 실행할지 묻습니다.

<!-- During installation, the command asks whether you plan to build a web chat. Answering yes registers the `assistant` bot on the `web` connection and, in an Inertia application using Vue or React, scaffolds the chat page described in the [web chat guide](#web-chat). Answering no leaves `assistant` without platform connections until you add them in `routes/bot.php`. You may skip this prompt by passing `--without-web`. -->
설치 중에 명령어는 웹 채팅을 구축할 계획인지 묻습니다. yes로 응답하면 `assistant` 봇을 `web` 연결에 등록하고, Vue 또는 React를 사용하는 Inertia 애플리케이션에서는 [web chat guide](#web-chat)에 설명된 채팅 페이지의 기본 구조를 생성합니다. no로 응답하면 `routes/bot.php`에서 플랫폼 연결을 추가할 때까지 `assistant`에 플랫폼 연결이 없는 상태로 유지됩니다. `--without-web`을 전달하여 이 질문을 건너뛸 수 있습니다.

<!-- The `Assistant` agent uses the AI SDK's default provider, so add your provider's credentials, such as `OPENAI_API_KEY`, to `.env`. To configure another provider, check out the [AI SDK configuration guide](/docs/13.x/ai-sdk#configuration). -->
`Assistant` 에이전트는 AI SDK의 기본 프로바이더를 사용하므로, `OPENAI_API_KEY` 등의 프로바이더 자격 증명을 `.env`에 추가하세요. 다른 프로바이더를 구성하려면 [AI SDK configuration guide](/docs/13.x/ai-sdk#configuration)를 참고하세요.

<!-- Once Converse is installed, test the `assistant` bot right in your terminal with `php artisan converse:chat assistant`. To learn more about terminal chat options, check out [chatting from the terminal](#chatting-from-the-terminal). -->
Converse를 설치한 후 `php artisan converse:chat assistant` 명령어로 터미널에서 바로 `assistant` 봇을 테스트하세요. 터미널 채팅 옵션에 대해 자세히 알아보려면 [chatting from the terminal](#chatting-from-the-terminal)를 참고하세요.

<!--
> [!WARNING]
> Converse processes messages from chat platforms and web chats on your queue, so your bots reply only while a [queue worker](/docs/13.x/queues#running-the-queue-worker) is running.
-->
> [!WARNING]
> Converse는 채팅 플랫폼과 웹 채팅의 메시지를 큐에서 처리하므로, [queue worker](/docs/13.x/queues#running-the-queue-worker)가 실행 중일 때만 봇이 응답합니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Converse keeps its settings in `config/converse.php`. Its `connections` array pairs each driver with the credentials for a single platform account, and starts with one connection for every supported platform: -->
Converse는 설정을 `config/converse.php`에 저장합니다. `connections` 배열은 각 드라이버를 단일 플랫폼 계정의 자격 증명과 연결하며, 처음에는 지원되는 플랫폼마다 하나의 연결이 포함되어 있습니다:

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
각 연결은 하나의 계정을 나타내므로, 별도의 Slack 워크스페이스를 위한 두 개의 Slack 연결처럼 같은 드라이버를 사용하는 연결을 여러 개 정의할 수 있습니다. `web` 연결의 옵션에 대해서는 [running web turns](#running-web-turns)을 참고하세요.

<a name="webhooks"></a>
<!-- ### Webhooks -->
### Webhooks

<!-- Each bot receives webhooks for its connections at this URL: -->
각 봇은 다음 URL에서 해당 봇의 연결에 대한 웹훅을 수신합니다:

```text
{APP_URL}/converse/{bot}/{connection}
```

<!-- For example, a bot named `support` receives Slack webhooks at `/converse/support/slack`. Converse verifies and acknowledges every incoming webhook immediately, then processes the event on your queue. -->
예를 들어, 이름이 `support`인 봇은 `/converse/support/slack`에서 Slack 웹훅을 수신합니다. Converse는 수신되는 모든 웹훅을 즉시 검증하고 수신 확인 응답을 보낸 다음, 큐에서 이벤트를 처리합니다.

<!-- A bot accepts webhooks only for connections [registered on that bot](#defining-bots) in `routes/bot.php`. Converse returns a `404` status code for webhooks sent to any unregistered connection, including a platform's verification request. Register the bot on its connection before configuring the platform. -->
봇은 `routes/bot.php`에서 [registered on that bot](#defining-bots) 연결에 대해서만 웹훅을 수락합니다. Converse는 플랫폼의 검증 요청을 포함하여 등록되지 않은 연결로 전송된 웹훅에 대해 `404` 상태 코드를 반환합니다. 플랫폼을 구성하기 전에 해당 연결에 봇을 등록하세요.

<a name="queues"></a>
<!-- ### Queues -->
### Queues

<!-- Converse uses your application's default queue connection and queue name unless you override them with `CONVERSE_QUEUE_CONNECTION` and `CONVERSE_QUEUE_NAME`: -->
Converse는 `CONVERSE_QUEUE_CONNECTION` 및 `CONVERSE_QUEUE_NAME`로 재정의하지 않는 한 애플리케이션의 기본 큐 연결과 큐 이름을 사용합니다:

```ini
CONVERSE_QUEUE_CONNECTION=redis
CONVERSE_QUEUE_NAME=converse
```

<!-- Queued jobs that answer your bots' messages time out after 60 seconds by default. If your agents call several slow tools, raise the limit with `CONVERSE_TURN_TIMEOUT`, keeping your queue connection's [`retry_after`](/docs/13.x/queues#job-expiration) value higher than the timeout: -->
봇의 메시지에 응답하는 큐 작업은 기본적으로 60초 후에 시간 초과됩니다. 에이전트가 느린 도구를 여러 개 호출하는 경우, 큐 연결의 [`retry_after`](/docs/13.x/queues#job-expiration) 값을 시간 제한보다 높게 유지하면서 `CONVERSE_TURN_TIMEOUT`로 제한을 늘리세요:

```ini
CONVERSE_TURN_TIMEOUT=180
```

<!-- This timeout also applies to web chat turns, as covered in [running web turns](#running-web-turns). -->
이 시간 제한은 [running web turns](#running-web-turns)에서 설명하는 웹 채팅 턴에도 적용됩니다.

<a name="rate-limits"></a>
<!-- ### Rate Limits -->
### Rate Limits

<!-- When Slack, Telegram, GitHub, or Microsoft Teams rate-limits an API request, Converse waits for the duration the platform asks for before retrying. For short waits, up to 5 seconds by default, Converse pauses the job and retries the request in place. You may adjust that threshold by adding `rate_limit_wait` to the `turns` array in `config/converse.php`: -->
Slack, Telegram, GitHub 또는 Microsoft Teams가 API 요청의 속도를 제한하면 Converse는 플랫폼에서 지정한 시간 동안 기다린 후 재시도합니다. 기본적으로 최대 5초의 짧은 대기 시간에는 Converse가 잡을 일시 중지하고 같은 자리에서 요청을 재시도합니다. `config/converse.php`의 `turns` 배열에 `rate_limit_wait`을 추가하여 이 기준값을 조정할 수 있습니다:

```php
'turns' => [
    // ...
    'rate_limit_wait' => 10,
],
```

<!-- For longer waits, Converse releases the job back onto your [queue](#queues) so it runs again once the wait expires, and it releases rate-limited actions, reactions, and commands back onto the queue too. Each job gets up to 3 attempts by default, which you may change with `max_attempts` in the `turns` array. Once attempts run out, Converse drops the turn without sending a failure message. Because the `sync`, `deferred`, and `background` queue drivers can't delay jobs, a rate-limited job on those drivers fails immediately, and Converse re-processes its messages when the next message arrives. -->
대기 시간이 더 길면 Converse는 대기 시간이 끝난 후 작업이 다시 실행되도록 작업을 [queue](#queues)에 되돌려 놓으며, 속도 제한이 적용된 액션, 반응 및 명령도 큐에 되돌려 놓습니다. 각 작업은 기본적으로 최대 3회 시도하며, `turns` 배열의 `max_attempts`로 이를 변경할 수 있습니다. 시도 횟수를 모두 소진하면 Converse는 실패 메시지를 보내지 않고 턴을 삭제합니다. `sync`, `deferred` 및 `background` 큐 드라이버는 작업을 지연시킬 수 없으므로, 이러한 드라이버에서 속도 제한이 적용된 작업은 즉시 실패하며 Converse는 다음 메시지가 도착하면 해당 메시지들을 다시 처리합니다.

<!-- A retried handler runs from the beginning, so it resends any messages it sent before hitting the rate limit. For an agent bot, Converse caches the finished reply and sends it on the next attempt without prompting the agent again, unless a new message arrived in the meantime. -->
재시도되는 핸들러는 처음부터 실행되므로 속도 제한에 도달하기 전에 보냈던 모든 메시지를 다시 보냅니다. 에이전트 봇의 경우, Converse는 완성된 응답을 캐시하고 그사이에 새 메시지가 도착하지 않았다면 에이전트에 다시 프롬프트를 보내지 않고 다음 시도에서 해당 응답을 보냅니다.

<!-- Outside a turn, such as in your own queued jobs, a rate-limited request throws `RateLimitedException`. Call its `retryAfter` method to get the number of seconds to wait: -->
직접 만든 큐 작업과 같이 턴 외부에서는 속도 제한이 적용된 요청이 `RateLimitedException`를 던집니다. 기다려야 할 시간을 초 단위로 얻으려면 해당 예외의 `retryAfter` 메서드를 호출하세요:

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
Converse는 애플리케이션의 기본 데이터베이스 연결에 스레드와 메시지를 저장하고, 봇이 응답하는 동안 각 스레드를 잠그는 데 기본 캐시 저장소를 사용합니다. 캐시 저장소는 [atomic locks](/docs/13.x/cache#atomic-locks)를 지원해야 하며, 여러 서버에서 큐 워커를 실행하는 경우 모든 워커가 동일한 캐시 저장소를 공유해야 합니다. 다른 데이터베이스 연결이나 캐시 저장소를 선택하려면 `CONVERSE_DB_CONNECTION` 및 `CONVERSE_CACHE_STORE`를 설정하세요:

```ini
CONVERSE_DB_CONNECTION=pgsql
CONVERSE_CACHE_STORE=redis
```

<!-- Converse saves [files users send](#attachments) to your application's default filesystem disk. Because a queue worker stores each file while handling the message and your web server may later serve it to the browser, both processes must be able to reach the same disk. When your queue workers run on separate servers from your web server, as on [Laravel Cloud](https://cloud.laravel.com), store attachments in object storage such as an S3 bucket. -->
Converse는 [files users send](#attachments)을 애플리케이션의 기본 파일시스템 디스크에 저장합니다. 큐 워커가 메시지를 처리하면서 각 파일을 저장하고 웹 서버가 나중에 해당 파일을 브라우저에 제공할 수 있으므로, 두 프로세스 모두 동일한 디스크에 접근할 수 있어야 합니다. [Laravel Cloud](https://cloud.laravel.com)에서처럼 큐 워커가 웹 서버와 별도의 서버에서 실행되는 경우, 첨부 파일을 S3 버킷과 같은 객체 스토리지에 저장하세요.

<a name="platforms"></a>
<!-- ## Platforms -->
## Platforms

<!-- Converse ships with drivers for Slack, Telegram, GitHub, and Microsoft Teams. Each platform requires its own credentials and sends webhooks to a public HTTPS URL, such as your [Laravel Cloud](https://cloud.laravel.com) domain or a tunnel from [Laravel Herd](https://herd.laravel.com), [Expose](https://expose.dev), or [Ngrok](https://ngrok.com/). -->
Converse는 Slack, Telegram, GitHub, Microsoft Teams용 드라이버를 제공합니다. 각 플랫폼에는 별도의 인증 정보가 필요하며, [Laravel Cloud](https://cloud.laravel.com) 도메인이나 [Laravel Herd](https://herd.laravel.com), [Expose](https://expose.dev) 또는 [Ngrok](https://ngrok.com/)의 터널과 같은 공개 HTTPS URL로 웹훅을 보냅니다.

<!-- Run the `converse:setup` Artisan command to connect a platform and write its credentials to your local `.env` file. If the webhook URL points at a deployed environment, copy those variables into your production environment as well. You may re-run `converse:setup` whenever your URL changes, and pass `--bot` when several bots share a connection. -->
`converse:setup` Artisan 명령어를 실행하여 플랫폼을 연결하고 인증 정보를 로컬 `.env` 파일에 기록합니다. 웹훅 URL이 배포된 환경을 가리킨다면 해당 변수들을 프로덕션 환경에도 복사합니다. URL이 변경될 때마다 `converse:setup`를 다시 실행할 수 있으며, 여러 봇이 연결을 공유하는 경우 `--bot`을 전달합니다.

<a name="slack"></a>
<!-- ### Slack -->
### Slack

<!-- The fastest way to connect a Slack bot is `converse:setup`. Make sure you've [registered your bot on the `slack` connection](#webhooks) first, then run: -->
Slack 봇을 연결하는 가장 빠른 방법은 `converse:setup`입니다. 먼저 [registered your bot on the `slack` connection](#webhooks)했는지 확인한 후 다음을 실행하세요:

```shell
php artisan converse:setup slack
```

<!-- The command creates the Slack App with an app configuration token that you can generate under **Your App Configuration Tokens** at [api.slack.com/apps](https://api.slack.com/apps). Converse doesn't save that token. After you install the app and paste its bot token, the command writes `SLACK_BOT_TOKEN` and `SLACK_WEBHOOK_SECRET` to `.env` and points the app at your webhook URL, which Slack verifies right away. -->
이 명령어는 [api.slack.com/apps](https://api.slack.com/apps)의 **Your App Configuration Tokens**에서 생성할 수 있는 앱 구성 토큰으로 Slack 앱을 생성합니다. Converse는 해당 토큰을 저장하지 않습니다. 앱을 설치하고 봇 토큰을 붙여 넣으면, 명령어가 `SLACK_BOT_TOKEN`과 `SLACK_WEBHOOK_SECRET`을 `.env`에 기록하고 앱이 웹훅 URL을 가리키도록 설정하며, Slack은 이 URL을 즉시 검증합니다.

<a name="configuring-slack-manually"></a>
<!-- #### Configuring Slack Manually -->
#### Configuring Slack Manually

<!-- If you'd rather create the Slack App yourself, make sure your application is reachable at a public HTTPS URL and your bot is [registered on the `slack` connection](#webhooks) first, because Slack sends a verification request as soon as you create the app. While developing locally, expose your application with a tunnel such as [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/), [Expose](https://expose.dev), or [Ngrok](https://ngrok.com/). -->
Slack 앱을 직접 생성하려면 먼저 애플리케이션에 공개 HTTPS URL로 접근할 수 있고 봇이 [registered on the `slack` connection](#webhooks)되어 있는지 확인하세요. 앱을 생성하는 즉시 Slack이 검증 요청을 보내기 때문입니다. 로컬에서 개발하는 동안에는 [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/), [Expose](https://expose.dev) 또는 [Ngrok](https://ngrok.com/)과 같은 터널을 사용하여 애플리케이션을 외부에 노출하세요.

<!-- Open [api.slack.com/apps](https://api.slack.com/apps), click **Create New App**, choose **From a manifest**, and select your workspace. Paste the manifest below, replacing `support` with your bot's name and each URL with your bot's [webhook URL](#webhooks): -->
[api.slack.com/apps](https://api.slack.com/apps)을 열고 **Create New App**을 클릭한 다음 **From a manifest**를 선택하고 워크스페이스를 선택하세요. 아래 매니페스트를 붙여 넣되, `support`를 봇의 이름으로 바꾸고 각 URL을 봇의 [webhook URL](#webhooks)로 바꾸세요:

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
Slack 앱을 생성하면 Slack은 요청 URL이 아직 검증되지 않았다는 경고를 표시합니다. 서명 시크릿을 설정하기 전까지 Converse가 Slack의 검증 요청을 거부하므로 이는 정상적인 동작입니다.

<!-- Install the Slack App in your workspace, then copy the "Bot User OAuth Token" from **Install App** and the "Signing Secret" from **Basic Information** into your environment variables: -->
워크스페이스에 Slack 앱을 설치한 다음, **Install App**의 "Bot User OAuth Token"과 **Basic Information**의 "Signing Secret"을 환경 변수에 복사하세요:

```ini
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_WEBHOOK_SECRET=your-signing-secret
```

<!-- Redeploy your application, then click **Click here to verify** in the warning on the **App Manifest** page. Slack resends the verification challenge and Converse confirms the endpoint. -->
애플리케이션을 다시 배포한 다음, **App Manifest** 페이지의 경고에서 **Click here to verify**를 클릭하세요. Slack이 검증 요청을 다시 보내면 Converse가 엔드포인트를 확인합니다.

<!-- Next, invite the bot to every channel it should read by sending `/invite @support` in each channel. The bot receives direct messages without an invitation. Reinstall the Slack App in your workspace whenever you change its scopes. -->
다음으로, 봇이 읽어야 하는 각 채널에서 `/invite @support`를 보내 봇을 초대하세요. 봇은 초대 없이도 다이렉트 메시지를 받습니다. 봇의 권한 범위를 변경할 때마다 워크스페이스에 Slack 앱을 다시 설치하세요.

<!-- Your bot answers the manifest's `/support` slash command only when its [handler](#creating-handlers) implements `HandlesCommands`, because agent bots don't answer slash commands on their own. If you don't need slash commands, remove the `slash_commands` block from the manifest. -->
에이전트 봇은 자체적으로 슬래시 명령에 응답하지 않으므로, 봇의 [handler](#creating-handlers)가 `HandlesCommands`를 구현한 경우에만 봇이 매니페스트의 `/support` 슬래시 명령에 응답합니다. 슬래시 명령이 필요하지 않다면 매니페스트에서 `slash_commands` 블록을 제거하세요.

<a name="telegram"></a>
<!-- ### Telegram -->
### Telegram

<!-- The fastest way to connect a Telegram bot is `converse:setup`. Make sure you've [registered your bot on the `telegram` connection](#webhooks) first, then run: -->
Telegram 봇을 연결하는 가장 빠른 방법은 `converse:setup`입니다. 먼저 [registered your bot on the `telegram` connection](#webhooks)했는지 확인한 다음 실행하세요:

```shell
php artisan converse:setup telegram
```

<!-- The command walks you through creating the bot with [@BotFather](https://t.me/botfather), writes `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and `TELEGRAM_WEBHOOK_SECRET` to `.env`, and registers your bot's webhook URL with Telegram. -->
이 명령은 [@BotFather](https://t.me/botfather)로 봇을 생성하는 과정을 안내하고, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`를 `.env`에 기록하며, 봇의 웹훅 URL을 Telegram에 등록합니다.

<a name="configuring-telegram-manually"></a>
<!-- #### Configuring Telegram Manually -->
#### Configuring Telegram Manually

<!-- If you'd rather configure the bot yourself, send `/newbot` to [@BotFather](https://t.me/botfather). Add the bot's token, its username without the `@`, and a random webhook secret to `.env`. Telegram allows letters, numbers, underscores, and hyphens in the secret: -->
봇을 직접 설정하려면 [@BotFather](https://t.me/botfather)에게 `/newbot`를 보내세요. 봇의 토큰, `@`를 제외한 사용자 이름, 임의의 웹훅 시크릿을 `.env`에 추가하세요. Telegram은 시크릿에 문자, 숫자, 밑줄, 하이픈을 허용합니다:

```ini
TELEGRAM_BOT_TOKEN=123456789:your-bot-token
TELEGRAM_BOT_USERNAME=support_bot
TELEGRAM_WEBHOOK_SECRET=your-random-secret
```

<!-- Next, register the bot's webhook URL and secret with Telegram, substituting your bot token, webhook URL, and secret: -->
다음으로, 봇 토큰, 웹훅 URL, 시크릿을 자신의 값으로 바꾸어 봇의 웹훅 URL과 시크릿을 Telegram에 등록하세요:

```shell
curl -X POST "https://api.telegram.org/bot<your-bot-token>/setWebhook" \
    -d "url=https://example.com/converse/support/telegram" \
    -d "secret_token=<your-webhook-secret>" \
    -d "allowed_updates=[\"message\",\"edited_message\",\"channel_post\",\"edited_channel_post\",\"callback_query\",\"message_reaction\"]"
```

<!-- By default, Telegram's privacy mode limits a bot to group messages aimed directly at it, such as commands and replies to the bot. To receive every message in a group, send `/setprivacy` to BotFather, choose "Disable", then remove the bot from each group and add it back. Telegram also delivers reaction events only to bots that are group administrators. -->
기본적으로 Telegram의 프라이버시 모드는 봇이 명령이나 봇에 대한 답장처럼 봇을 직접 대상으로 하는 그룹 메시지만 받도록 제한합니다. 그룹의 모든 메시지를 받으려면 BotFather에 `/setprivacy`를 보내고 "Disable"을 선택한 다음, 각 그룹에서 봇을 제거하고 다시 추가하세요. 또한 Telegram은 그룹 관리자인 봇에만 반응 이벤트를 전달합니다.

<!-- On Telegram, each chat is a channel. In a group with topics enabled, each topic is its own thread. Otherwise, the entire chat is a single thread. -->
Telegram에서는 각 채팅이 채널입니다. 주제가 활성화된 그룹에서는 각 주제가 별도의 스레드입니다. 그렇지 않으면 전체 채팅이 하나의 스레드입니다.

<a name="github"></a>
<!-- ### GitHub -->
### GitHub

<!-- On GitHub, a repository is a channel, each issue or pull request is a thread, and each comment is a message. Your bot posts comments as a GitHub App. -->
GitHub에서는 저장소가 채널이고, 각 이슈 또는 풀 리퀘스트가 스레드이며, 각 댓글이 메시지입니다. 봇은 GitHub App으로 댓글을 게시합니다.

<!-- The fastest way to connect a GitHub bot is `converse:setup`. Make sure you've [registered your bot on the `github` connection](#webhooks) first, then run: -->
GitHub 봇을 연결하는 가장 빠른 방법은 `converse:setup`입니다. 먼저 [registered your bot on the `github` connection](#webhooks)했는지 확인한 다음, 다음 명령을 실행하세요:

```shell
php artisan converse:setup github
```

<!-- The command opens a GitHub page prefilled with the permissions, events, and webhook URL your bot needs. Once you confirm on GitHub, the command writes `GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET` to `.env` and prints a link to install the app. -->
이 명령은 봇에 필요한 권한, 이벤트, 웹훅 URL이 미리 입력된 GitHub 페이지를 엽니다. GitHub에서 확인하면 이 명령은 `GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`를 `.env`에 기록하고 앱 설치 링크를 출력합니다.

<a name="configuring-github-manually"></a>
<!-- #### Configuring GitHub Manually -->
#### Configuring GitHub Manually

<!-- If you'd rather create the GitHub App yourself, open **Settings > Developer settings > GitHub Apps** for your user or organization, click **New GitHub App**, and configure these settings: -->
GitHub App을 직접 만들려면 사용자 또는 조직의 **Settings > Developer settings > GitHub Apps**를 열고 **New GitHub App**을 클릭한 다음, 다음 설정을 구성하세요:

<div class="content-list" markdown="1">

<!--
- **Webhook URL**: Your bot's [webhook URL](#webhooks), such as `https://example.com/converse/support/github`.
- **Webhook secret**: A random string that Converse uses to verify each webhook.
- **Repository permissions**: "Read and write" for **Issues** and **Pull requests**, and "Read-only" for **Metadata**.
- **Subscribe to events**: **Issues**, **Issue comment**, **Pull request**, and **Pull request review comment**.
- **Where can this GitHub App be installed?**: "Any account" if the app should serve accounts other than your own.
-->
- **Webhook URL**: `https://example.com/converse/support/github`와 같은 봇의 [webhook URL](#webhooks).
- **Webhook secret**: Converse가 각 웹훅을 검증하는 데 사용하는 임의의 문자열.
- **Repository permissions**: **Issues**와 **Pull requests**에는 "Read and write", **Metadata**에는 "Read-only".
- **Subscribe to events**: **Issues**, **Issue comment**, **Pull request**, **Pull request review comment**.
- **Where can this GitHub App be installed?**: 앱이 자신의 계정 외에 다른 계정에도 서비스를 제공해야 한다면 "Any account".

</div>

<!-- Once you create the app, copy its "App ID" and click **Generate a private key**. Install the app on the repositories your bot serves, then add the App ID, private key, and webhook secret to `.env`. Wrap the key in double quotes so it can span multiple lines, or pass a `file://` URL pointing to the key file: -->
앱을 만든 후 "App ID"를 복사하고 **Generate a private key**를 클릭하세요. 봇이 서비스를 제공하는 저장소에 앱을 설치한 다음, App ID, 개인 키, 웹훅 시크릿을 `.env`에 추가하세요. 키가 여러 줄에 걸쳐 작성될 수 있도록 큰따옴표로 감싸거나, 키 파일을 가리키는 `file://` URL을 전달하세요:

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
GitHub Enterprise Server에서 호스팅되는 저장소의 경우, `config/converse.php`의 `github` 연결에 인스턴스의 API URL을 값으로 갖는 `base_url` 옵션을 추가하세요:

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
이슈나 풀 리퀘스트의 본문은 해당 스레드의 첫 번째 메시지입니다. 풀 리퀘스트의 **Files changed** 탭에 달린 댓글은 별도의 스레드를 형성하므로, 봇의 답글은 응답 대상인 리뷰 댓글 아래에 표시됩니다. Converse는 `@{slug}`와 `@{slug}[bot]`를 모두 멘션으로 처리하며, 여기서 `{slug}`는 GitHub 앱의 슬러그입니다.

<!-- GitHub renders comments as GitHub Flavored Markdown. Converse posts plain strings as literal text, so Markdown characters are escaped and `@` handles don't notify anyone. To format a comment or mention a user, send a [`Markdown` instance](#sending-messages). Converse also renders [cards](#cards) as Markdown, turning link buttons into links and other controls into bold labels. -->
GitHub는 댓글을 GitHub Flavored Markdown으로 렌더링합니다. Converse는 일반 문자열을 문자 그대로의 텍스트로 게시하므로 Markdown 문자는 이스케이프되며 `@` 핸들은 누구에게도 알림을 보내지 않습니다. 댓글에 서식을 적용하거나 사용자를 멘션하려면 [`Markdown` instance](#sending-messages)를 보내세요. Converse는 [cards](#cards)도 Markdown으로 렌더링하며, 링크 버튼은 링크로, 다른 컨트롤은 굵은 글씨 레이블로 변환합니다.

<!-- Because GitHub doesn't support interactive buttons, [tool approval](#tool-approvals) requests ask the user to reply with a word such as `approve` or `reject`. The reply may mention the bot, as in `@support approve`. -->
GitHub는 대화형 버튼을 지원하지 않으므로, [tool approval](#tool-approvals) 요청은 사용자에게 `approve` 또는 `reject` 같은 단어로 답장하도록 안내합니다. 답장에는 `@support approve`처럼 봇을 멘션할 수 있습니다.

<!-- On GitHub, an event's [user](#bot-events) `id` method returns the author's GitHub login, such as `taylorotwell`. -->
GitHub에서 이벤트의 [user](#bot-events)의 `id` 메서드는 `taylorotwell` 같은 작성자의 GitHub 로그인 이름을 반환합니다.

<!-- Your bot may add and remove the eight reactions GitHub supports, which map to these `Emoji` enum cases: `ThumbsUp`, `ThumbsDown`, `Laugh`, `Thinking`, `Heart`, `Party`, `Rocket`, and `Eyes`. GitHub doesn't deliver reaction events to your bot, and while your bot may edit an issue or pull request body, it can't delete it. To check which other features GitHub supports, check out the [capabilities](#capabilities) table. -->
봇은 GitHub가 지원하는 8가지 리액션을 추가하거나 제거할 수 있습니다. 이 리액션은 다음 `Emoji` enum 케이스에 대응합니다: `ThumbsUp`, `ThumbsDown`, `Laugh`, `Thinking`, `Heart`, `Party`, `Rocket`, `Eyes`. GitHub는 리액션 이벤트를 봇에 전달하지 않으며, 봇은 이슈나 풀 리퀘스트의 본문을 수정할 수 있지만 삭제할 수는 없습니다. GitHub가 지원하는 다른 기능을 확인하려면 [capabilities](#capabilities) 표를 참고하세요.

<a name="microsoft-teams"></a>
<!-- ### Microsoft Teams -->
### Microsoft Teams

<!-- On Microsoft Teams, a personal chat with your bot is a direct message, and a group chat is a channel with a single thread. In a Teams channel, each post and its replies form a thread, so your bot answers in the reply chain where it was mentioned. -->
Microsoft Teams에서 봇과의 개인 채팅은 다이렉트 메시지이며, 그룹 채팅은 단일 스레드가 있는 채널입니다. Teams 채널에서는 각 게시물과 그에 대한 답글이 하나의 스레드를 이루므로, 봇은 자신이 멘션된 답글 체인에서 응답합니다.

<!-- The fastest way to connect a Teams bot is `converse:setup`. Make sure you've [registered your bot on the `teams` connection](#webhooks) first, then run: -->
Teams 봇을 연결하는 가장 빠른 방법은 `converse:setup`입니다. 먼저 [registered your bot on the `teams` connection](#webhooks) 확인한 다음 실행합니다:

```shell
php artisan converse:setup teams
```

<!-- You'll need a Microsoft 365 account that may upload custom Teams apps. The command can't set the bot's messaging endpoint for you, so it shows your webhook URL and walks you through creating the bot in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots). Once you paste the bot ID, client secret, and tenant ID, the command checks them with Microsoft Entra and writes `TEAMS_CLIENT_ID`, `TEAMS_CLIENT_SECRET`, and `TEAMS_TENANT_ID` to `.env`. -->
사용자 지정 Teams 앱을 업로드할 수 있는 Microsoft 365 계정이 필요합니다. 이 명령어는 봇의 메시징 엔드포인트를 설정할 수 없으므로 웹훅 URL을 표시하고 [Teams Developer Portal](https://dev.teams.microsoft.com/bots)에서 봇을 만드는 과정을 안내합니다. 봇 ID, 클라이언트 시크릿, 테넌트 ID를 붙여 넣으면 명령어가 Microsoft Entra로 이를 확인하고 `TEAMS_CLIENT_ID`, `TEAMS_CLIENT_SECRET`, `TEAMS_TENANT_ID`를 `.env`에 기록합니다.

<a name="configuring-microsoft-teams-manually"></a>
<!-- #### Configuring Microsoft Teams Manually -->
#### Configuring Microsoft Teams Manually

<!-- If you'd rather configure the bot yourself, open **Tools > Bot management** in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots) and create a new bot. Under **Configure**, choose **HTTPS endpoint** and enter your bot's [webhook URL](#webhooks), such as `https://example.com/converse/support/teams`. Under **Client secrets**, add a secret and copy its value. Then add the bot ID, the secret, and your Microsoft Entra tenant ID to `.env`: -->
봇을 직접 설정하려면 [Teams Developer Portal](https://dev.teams.microsoft.com/bots)에서 **Tools > Bot management**를 열고 새 봇을 만듭니다. **Configure**에서 **HTTPS endpoint**를 선택하고 `https://example.com/converse/support/teams`와 같은 봇의 [webhook URL](#webhooks)를 입력합니다. **Client secrets**에서 시크릿을 추가하고 해당 값을 복사합니다. 그런 다음 봇 ID, 시크릿, Microsoft Entra 테넌트 ID를 `.env`에 추가합니다:

```ini
TEAMS_CLIENT_ID=00000000-0000-0000-0000-000000000000
TEAMS_CLIENT_SECRET=your-client-secret
TEAMS_TENANT_ID=00000000-0000-0000-0000-000000000000
```

<!-- To message the bot, add it to a Teams app under **Apps > App features > Bot** in the Developer Portal and choose **Preview in Teams**. -->
봇에 메시지를 보내려면 Developer Portal의 **Apps > App features > Bot**에서 Teams 앱에 봇을 추가하고 **Preview in Teams**를 선택합니다.

<!--
> [!WARNING]
> When `TEAMS_TENANT_ID` is empty, the bot is multi-tenant and accepts messages from any Microsoft 365 organization that installs it. Set the tenant ID to limit the bot to your own organization.
-->
> [!WARNING]
> `TEAMS_TENANT_ID`이 비어 있으면 봇은 멀티 테넌트로 동작하며, 봇을 설치한 모든 Microsoft 365 조직의 메시지를 수락합니다. 봇을 자체 조직으로 제한하려면 테넌트 ID를 설정합니다.

<a name="microsoft-teams-platform-differences"></a>
<!-- #### Microsoft Teams Platform Differences -->
#### Microsoft Teams Platform Differences

<!-- By default, Teams sends your bot only the channel and group chat messages that mention it. Converse removes the bot's own mention from the message text, and turns mentions of other people into `@Name`. -->
기본적으로 Teams는 봇을 멘션한 채널 및 그룹 채팅 메시지만 봇에 전송합니다. Converse는 메시지 텍스트에서 봇 자체에 대한 멘션을 제거하고, 다른 사람에 대한 멘션은 `@Name`으로 변환합니다.

<!-- On Teams, an event's [user](#bot-events) `id` method returns the person's Microsoft Entra object ID, or their Teams user ID when Teams doesn't send one. Converse posts plain strings as plain text. To format a message or mention a user, send a [`Markdown` instance](#sending-messages). -->
Teams에서 이벤트의 [user](#bot-events) `id` 메서드는 해당 사용자의 Microsoft Entra 개체 ID를 반환하며, Teams가 개체 ID를 보내지 않으면 Teams 사용자 ID를 반환합니다. Converse는 일반 문자열을 서식 없는 텍스트로 게시합니다. 메시지에 서식을 적용하거나 사용자를 멘션하려면 [`Markdown` instance](#sending-messages)를 전송합니다.

<!-- Converse renders [cards](#cards) as Adaptive Cards, so buttons, menus, and [tool approvals](#tool-approvals) work as they do on Slack. Teams bots can't add reactions or send ephemeral messages, and Converse doesn't download files users send on Teams. To check which other features Teams supports, check out the [capabilities](#capabilities) table. -->
Converse는 [cards](#cards)을 Adaptive Cards로 렌더링하므로 버튼, 메뉴, [tool approvals](#tool-approvals)이 Slack에서와 같이 작동합니다. Teams 봇은 반응을 추가하거나 임시 메시지를 보낼 수 없으며, Converse는 사용자가 Teams에서 보낸 파일을 다운로드하지 않습니다. Teams가 지원하는 다른 기능을 확인하려면 [capabilities](#capabilities) 표를 참조하세요.

<a name="github-installation-tokens"></a>
<!-- #### GitHub Installation Tokens -->
#### GitHub Installation Tokens

<!-- Sometimes another GitHub client, such as GitHub's MCP server, should act as your bot. Instead of signing a GitHub App token yourself, you may ask the GitHub driver for an installation access token using the `installationToken` method. Since `Converse::connection` may return any driver, check for the `GithubDriver` before calling it: -->
GitHub의 MCP 서버와 같은 다른 GitHub 클라이언트가 봇 역할을 해야 할 때가 있습니다. GitHub App 토큰에 직접 서명하는 대신 `installationToken` 메서드로 GitHub 드라이버에 설치 액세스 토큰을 요청할 수 있습니다. `Converse::connection`은 어떤 드라이버든 반환할 수 있으므로, 이 메서드를 호출하기 전에 `GithubDriver`인지 확인하세요.

```php
use Laravel\Converse\Drivers\Github\GithubDriver;
use Laravel\Converse\Facades\Converse;

$github = Converse::connection('github');

if ($github instanceof GithubDriver) {
    $token = $github->installationToken('laravel/converse');
}
```

<!-- By default, the token can only reach the repository you name, which makes it safe to hand to an agent's tools. If the client needs every repository your GitHub App's installation serves, set the `scoped` argument to `false`. Converse then returns the same token it uses for its own GitHub requests: -->
기본적으로 토큰은 지정한 리포지터리에만 접근할 수 있으므로 에이전트의 툴에 안전하게 전달할 수 있습니다. 클라이언트가 GitHub App의 설치가 제공하는 모든 리포지터리에 접근해야 한다면 `scoped` 인수를 `false`로 설정하세요. 그러면 Converse는 자체 GitHub 요청에 사용하는 것과 동일한 토큰을 반환합니다.

```php
$token = $github->installationToken('laravel/converse', scoped: false);
```

<!-- GitHub installation tokens expire after an hour. Converse caches each token and replaces it before it expires, so you should call `installationToken` each time you need a token instead of storing the value yourself. -->
GitHub 설치 토큰은 한 시간 후에 만료됩니다. Converse는 각 토큰을 캐시하고 만료되기 전에 교체하므로, 값을 직접 저장하는 대신 토큰이 필요할 때마다 `installationToken`을 호출해야 합니다.

<a name="defining-bots"></a>
<!-- ## Defining Bots -->
## Defining Bots

<!-- You register bots in `routes/bot.php` with the `Converse` facade. Running `converse:install` already registers the `assistant` bot there: -->
`Converse` 파사드를 사용하여 `routes/bot.php`에 봇을 등록합니다. `converse:install`을 실행하면 이미 해당 파일에 `assistant` 봇이 등록됩니다:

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
모든 봇에는 이름, 하나 이상의 [connections](#configuration), 그리고 수신 메시지에 응답하는 AI 에이전트 또는 핸들러가 있습니다:

<div class="content-list" markdown="1">

<!--
- An **agent bot** answers messages with an [AI agent](#ai-agents) and is registered with `Converse::agent`. Choose an agent bot for open-ended conversations, such as answering support questions.
- A **handler bot** answers messages with a PHP [handler](#handlers) class you write and is registered with `Converse::bot`. Choose a handler bot for predictable commands and workflows, such as running a deployment when someone types `/deploy`.
-->
- **에이전트 봇**은 [AI agent](#ai-agents)로 메시지에 응답하며, `Converse::agent`로 등록합니다. 지원 질문에 답변하는 것과 같은 개방형 대화에는 에이전트 봇을 선택하세요.
- **핸들러 봇**은 직접 작성한 PHP [handler](#handlers) 클래스로 메시지에 응답하며, `Converse::bot`로 등록합니다. 누군가 `/deploy`을 입력하면 배포를 실행하는 것과 같이 예측 가능한 명령과 워크플로에는 핸들러 봇을 선택하세요.

</div>

<!-- An agent bot can also pair with a handler for specific events such as slash commands. To learn how they work together, check out [combining agents and handlers](#combining-agents-and-handlers). -->
에이전트 봇은 슬래시 명령과 같은 특정 이벤트를 처리하기 위해 핸들러와 함께 사용할 수도 있습니다. 둘을 함께 사용하는 방법은 [combining agents and handlers](#combining-agents-and-handlers)을 확인하세요.

<!-- Generate an agent with `php artisan make:bot SupportAgent --agent`, or a handler with `php artisan make:bot DeployBot`. To learn how to customize each class, check out [agent bots](#agent-bots) and [creating handlers](#creating-handlers). Register them in `routes/bot.php` using `connection` for one or more connection names, or `connections` for an array: -->
`php artisan make:bot SupportAgent --agent`으로 에이전트를 생성하거나, `php artisan make:bot DeployBot`으로 핸들러를 생성하세요. 각 클래스를 사용자 정의하는 방법은 [agent bots](#agent-bots) 및 [creating handlers](#creating-handlers)을 확인하세요. 하나 이상의 연결 이름에는 `connection`를, 배열에는 `connections`를 사용하여 `routes/bot.php`에 등록하세요:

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
봇이 스레드의 새 메시지에 응답하는 각 회차를 "턴"이라고 합니다. Converse는 스레드마다 한 번에 최대 하나의 턴을 실행합니다.

<!-- To inspect every registered bot and its connections, run the `converse:list` Artisan command: -->
등록된 모든 봇과 각 봇의 연결을 확인하려면 `converse:list` Artisan 명령을 실행하세요:

```shell
php artisan converse:list
```

<a name="chatting-from-the-terminal"></a>
<!-- ### Chatting From the Terminal -->
### Chatting From the Terminal

<!-- While building a bot, you can chat with it locally in your terminal using `converse:chat`: -->
봇을 개발하는 동안 `converse:chat`을 사용하여 로컬 터미널에서 봇과 대화할 수 있습니다:

```shell
php artisan converse:chat support
```

<!-- To chat as one of your application's users, pass the user's ID to `--user`. Converse loads the user through the guard configured on the bot's `web` connection, or your application's default guard, and runs it through your [user resolver](#identifying-web-users) if you've defined one. Each bot event's `user` method returns that user, and an agent bot receives them as its [`$participant`](#agent-bots), as on the `web` connection: -->
애플리케이션의 사용자 중 한 명으로 대화하려면 사용자의 ID를 `--user`에 전달하세요. Converse는 봇의 `web` 연결에 설정된 가드 또는 애플리케이션의 기본 가드를 통해 사용자를 불러오고, [user resolver](#identifying-web-users)를 정의했다면 이를 통해 사용자를 처리합니다. 각 봇 이벤트의 `user` 메서드는 해당 사용자를 반환하며, 에이전트 봇은 `web` 연결에서와 마찬가지로 해당 사용자를 자신의 [`$participant`](#agent-bots)로 받습니다:

```shell
php artisan converse:chat support --user=1
```

<!-- Terminal chat runs synchronously in your shell, so it doesn't need a chat platform, a deployment, or a queue worker. For agent bots, it also prints each tool call the agent makes. -->
터미널 채팅은 셸에서 동기적으로 실행되므로 채팅 플랫폼이나 배포, 큐 워커가 필요하지 않습니다. 에이전트 봇의 경우 에이전트가 수행하는 각 도구 호출도 출력합니다.

<!-- Every line you type arrives as a direct message. If a handler implements `HandlesMentions` without implementing `HandlesDirectMessages` or `HandlesMessages`, Converse delivers terminal messages to `handleMention`, so the handler generated by `make:bot` answers them out of the box. -->
입력하는 모든 줄은 다이렉트 메시지로 도착합니다. 핸들러가 `HandlesDirectMessages`이나 `HandlesMessages`를 구현하지 않고 `HandlesMentions`을 구현하면 Converse는 터미널 메시지를 `handleMention`에 전달하므로, `make:bot`로 생성한 핸들러는 별도의 설정 없이 이러한 메시지에 응답합니다.

<!-- Lines starting with `/` arrive as slash commands, except for built-in terminal chat commands, which you can list by typing `/help`. Type `exit` or press Escape to leave the chat. The command prints the thread's ID so you can resume the conversation later with `--thread`. When resuming a user conversation, pass the same `--user` ID you started with. -->
`/`로 시작하는 줄은 슬래시 명령어로 도착하지만, 내장 터미널 채팅 명령어는 예외이며 `/help`를 입력하면 그 목록을 볼 수 있습니다. 채팅을 종료하려면 `exit`를 입력하거나 Escape 키를 누르세요. 이 명령어는 나중에 `--thread`로 대화를 재개할 수 있도록 스레드의 ID를 출력합니다. 사용자 대화를 재개할 때는 처음 시작할 때 사용한 것과 동일한 `--user` ID를 전달하세요.

<!-- You may omit the bot name when your application defines only one bot. You may also pass a message as the second argument to send a single prompt, print the reply, and exit: -->
애플리케이션에 봇이 하나만 정의되어 있다면 봇 이름을 생략할 수 있습니다. 메시지를 두 번째 인수로 전달하여 프롬프트 하나를 보내고 응답을 출력한 후 종료할 수도 있습니다:

```shell
php artisan converse:chat support "Where is my order?"
```

<a name="debouncing-messages"></a>
<!-- ### Debouncing Messages -->
### Debouncing Messages

<!-- People often send several short messages in a row instead of one paragraph. Call `debounce` to wait a few seconds after a message arrives before starting a turn, so Converse groups follow-up messages into the same turn: -->
사람들은 한 문단 대신 짧은 메시지 여러 개를 연달아 보내는 경우가 많습니다. `debounce`을 호출하면 메시지가 도착한 후 턴을 시작하기 전에 몇 초 동안 기다리므로, Converse가 후속 메시지를 같은 턴으로 묶습니다:

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->debounce(3);
```

<!-- To apply a default debounce delay to every bot, set `CONVERSE_TURN_DEBOUNCE` in `.env`. -->
모든 봇에 기본 디바운스 지연 시간을 적용하려면 `.env`에서 `CONVERSE_TURN_DEBOUNCE`을 설정하세요.

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Middleware let you inspect, transform, or drop incoming bot events before your bot handles them. Generate a middleware class in `app/Bots/Middleware` with `make:bot-middleware`: -->
미들웨어를 사용하면 봇이 수신 이벤트를 처리하기 전에 이벤트를 검사하거나 변환하거나 삭제할 수 있습니다. `make:bot-middleware`을 사용하여 `app/Bots/Middleware`에 미들웨어 클래스를 생성하세요:

```shell
php artisan make:bot-middleware EnsureUserIsEmployee
```

<!-- Call `$next($event)` to pass the event to your bot, or return `null` to drop it: -->
`$next($event)`을 호출하여 이벤트를 봇에 전달하거나, `null`을 반환하여 이벤트를 삭제하세요:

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
클래스 이름, 클로저, 미들웨어 인스턴스를 받는 `middleware`을 사용하여 `routes/bot.php`에서 봇에 미들웨어를 연결하세요:

```php
use App\Ai\Agents\SupportAgent;
use App\Bots\Middleware\EnsureUserIsEmployee;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->middleware(EnsureUserIsEmployee::class);
```

<!-- For example, to restrict a bot to direct messages, pass a closure that drops every other event: -->
예를 들어, 봇이 다이렉트 메시지만 처리하도록 제한하려면 다른 모든 이벤트를 삭제하는 클로저를 전달하세요:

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
Converse가 턴 도중 도착한 메시지를 다음 턴으로 [batches](#batched-messages)하면, 미들웨어는 배치의 각 메시지마다 한 번씩 실행됩니다. 미들웨어가 삭제한 메시지는 해당 턴에서 제외되며, 통과한 메시지 중 가장 최신 메시지가 해당 턴을 이끕니다.

<!-- Middleware also runs for [scheduled](#scheduled-turns) and [prompted](#prompting-agents) turns, where the user is anonymous, so `EnsureUserIsEmployee` above would drop them. Check `$event->isScheduled()` if you want to let those turns through. -->
미들웨어는 [scheduled](#scheduled-turns) 턴과 [prompted](#prompting-agents) 턴에도 실행됩니다. 이러한 턴에서는 사용자가 익명이므로 위의 `EnsureUserIsEmployee`은 해당 턴을 삭제합니다. 이러한 턴을 통과시키려면 `$event->isScheduled()`을 확인하세요.

<a name="ai-agents"></a>
<!-- ## AI Agents -->
## AI Agents

<!-- Any agent built with the [Laravel AI SDK](/docs/13.x/ai-sdk) can answer a bot's messages. Converse installs the AI SDK as a dependency, and `converse:install` publishes the migrations agents need to store conversation history. -->
[Laravel AI SDK](/docs/13.x/ai-sdk)으로 만든 모든 에이전트는 봇의 메시지에 응답할 수 있습니다. Converse는 AI SDK를 의존성으로 설치하며, `converse:install`은 에이전트가 대화 기록을 저장하는 데 필요한 마이그레이션을 게시합니다.

<a name="agent-bots"></a>
<!-- ### Agent Bots -->
### Agent Bots

<!-- An agent that answers a bot's messages should use the AI SDK's [`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) trait so it keeps earlier messages from each thread in its conversation history. Running `make:bot` with `--agent` generates an agent with that trait already applied, or you may generate one with the AI SDK's `make:agent` command and add the trait yourself: -->
봇의 메시지에 응답하는 에이전트는 각 스레드의 이전 메시지를 대화 기록에 유지하도록 AI SDK의 [`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) 트레이트를 사용해야 합니다. `make:bot`을 `--agent`과 함께 실행하면 해당 트레이트가 이미 적용된 에이전트가 생성됩니다. 또는 AI SDK의 `make:agent` 명령으로 에이전트를 생성하고 트레이트를 직접 추가할 수도 있습니다:

```shell
php artisan make:bot SupportAgent --agent
```

<!-- Once registered with `Converse::agent`, the agent answers mentions, direct messages, and messages in subscribed threads, and Converse shows a typing indicator while it works. Unlike a handler bot, an agent bot doesn't wait for an in-progress turn to finish: if a new message arrives mid-turn, Converse stops the current turn and starts a new one with every waiting message. Stopping a turn won't undo work that a tool has already executed. -->
`Converse::agent`로 등록하면 에이전트는 멘션, 다이렉트 메시지, 구독 중인 스레드의 메시지에 응답하며, Converse는 에이전트가 작업하는 동안 입력 중 표시를 보여줍니다. 핸들러 봇과 달리 에이전트 봇은 진행 중인 턴이 끝날 때까지 기다리지 않습니다. 턴 도중에 새 메시지가 도착하면 Converse는 현재 턴을 중단하고 대기 중인 모든 메시지로 새 턴을 시작합니다. 턴을 중단해도 도구가 이미 실행한 작업은 취소되지 않습니다.

<!-- On Slack, Telegram, and `converse:chat`, agent bots don't answer slash commands. To handle slash commands, [pair the agent with a handler](#combining-agents-and-handlers) that implements `HandlesCommands`. On the `web` connection, a message starting with `/` is treated as a slash command only when the bot's handler implements `HandlesCommands`. Otherwise, it reaches the agent as a regular message. -->
Slack, Telegram, `converse:chat`에서 에이전트 봇은 슬래시 명령어에 응답하지 않습니다. 슬래시 명령어를 처리하려면 `HandlesCommands`를 구현하는 [pair the agent with a handler](#combining-agents-and-handlers). `web` 연결에서는 봇의 핸들러가 `HandlesCommands`를 구현하는 경우에만 `/`로 시작하는 메시지를 슬래시 명령어로 처리합니다. 그렇지 않으면 일반 메시지로 에이전트에 전달됩니다.

<!-- By default, an agent bot subscribes to every thread where someone mentions it, so follow-up replies don't need another mention. Call `unsubscribeFromMentions` in `routes/bot.php` to require a mention on every message: -->
기본적으로 에이전트 봇은 누군가 자신을 멘션한 모든 스레드를 구독하므로 후속 답글에서는 다시 멘션할 필요가 없습니다. 모든 메시지에 멘션을 요구하려면 `routes/bot.php`에서 `unsubscribeFromMentions`를 호출하세요:

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->unsubscribeFromMentions();
```

<!-- If you need to choose which agent handles a turn at runtime, pass a closure to `Converse::agent`. Converse passes the current `Thread` to the closure: -->
런타임에 턴을 처리할 에이전트를 선택해야 한다면 `Converse::agent`에 클로저를 전달하세요. Converse는 현재 `Thread`를 클로저에 전달합니다:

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
발신자를 에이전트에 전달하는 등의 용도로 최신 `BotEvent`를 받으려면 클로저에 `$message` 매개변수를 선언할 수도 있습니다. 예약된 턴과 [prompted](#prompting-agents) 턴에서는 해당 사용자가 익명입니다:

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', fn (BotEvent $message) => new SupportAgent($message->user()))
    ->connection('slack');
```

<!-- On the [`web` connection](#web-chat), or when [chatting from the terminal](#chatting-from-the-terminal) with `--user`, your closure may also declare a `$participant` parameter to receive the chat's owner. Typically, this is your application's authenticated user, so you can pass them to your agent and its tools to scope queries to their own records: -->
[`web` connection](#web-chat)에서 또는 `--user`로 [chatting from the terminal](#chatting-from-the-terminal)할 때, 클로저에 `$participant` 매개변수를 선언하여 채팅 소유자를 받을 수도 있습니다. 일반적으로 이는 애플리케이션의 인증된 사용자이므로, 이 사용자를 에이전트와 도구에 전달하여 쿼리 범위를 해당 사용자의 레코드로 한정할 수 있습니다:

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
> 웹 턴은 인증된 사용자가 없는 큐에서 실행되므로 에이전트와 도구 내부에서 `auth()->user()`는 `null`를 반환합니다. 대신 에이전트에 `$participant`를 전달하세요. [guests](#allowing-guests)의 경우와 다른 연결에서는 터미널에서 `--user`로 채팅하지 않는 한 `$participant`는 `null`입니다.

<a name="agent-tools"></a>
<!-- ### Agent Tools -->
### Agent Tools

<!-- Converse gives every agent bot built-in tools for interacting with the current thread. With these tools, an agent can read thread history, look up users and channels, download attachments, add and remove reactions, and manage thread subscriptions. The tools are grouped by capability: -->
Converse는 모든 에이전트 봇에 현재 스레드와 상호 작용할 수 있는 내장 도구를 제공합니다. 이러한 도구를 통해 에이전트는 스레드 기록을 읽고, 사용자와 채널을 조회하고, 첨부 파일을 다운로드하고, 반응을 추가하거나 제거하고, 스레드 구독을 관리할 수 있습니다. 도구는 기능별로 분류되어 있습니다:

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
| 그룹 | 도구 | 기본 활성화 여부 |
| --- | --- | --- |
| `threadContext` | `ListMessages`, `ListUsers`, `GetUser`, `GetChannel`, `DownloadAttachment` | 예 |
| `reactions` | `AddReaction`, `RemoveReaction` | 예 |
| `subscriptions` | `Subscribe`, `Unsubscribe` | 예 |
| `messaging` | `SendMessage`, `EditMessage`, `DeleteMessage`, `UpdateStatus` | 아니요 |
| `cards` | `SendCard`, `EditCard` | 아니요 |

</div>

<!-- Converse registers only the tools supported in the current thread. For example, reaction tools are registered only when the platform supports [reactions](#capabilities), and `ListUsers`, `GetChannel`, `Subscribe`, and `Unsubscribe` aren't registered in direct messages. Because a web chat has a single user and no channel, agents on the `web` connection receive none of the default tools. -->
Converse는 현재 스레드에서 지원되는 도구만 등록합니다. 예를 들어, 반응 도구는 플랫폼이 [reactions](#capabilities)을 지원하는 경우에만 등록되며, 다이렉트 메시지에서는 `ListUsers`, `GetChannel`, `Subscribe`, `Unsubscribe`가 등록되지 않습니다. 웹 채팅에는 사용자가 한 명뿐이고 채널이 없으므로, `web` 연결의 에이전트에는 기본 도구가 하나도 제공되지 않습니다.

<!-- To disable specific default tools for an agent bot, call `withoutTools` in `routes/bot.php`: -->
에이전트 봇의 특정 기본 도구를 비활성화하려면 `routes/bot.php`에서 `withoutTools`을 호출하세요:

```php
use App\Ai\Agents\SupportAgent;
use Laravel\Converse\Ai\Tools\Subscribe;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->connection('slack')
    ->withoutTools([Subscribe::class]);
```

<!-- The `messaging` and `cards` groups are disabled by default. To enable them, return them from your agent's `tools` method using `Converse::tools()`: -->
`messaging` 및 `cards` 그룹은 기본적으로 비활성화되어 있습니다. 활성화하려면 에이전트의 `tools` 메서드에서 `Converse::tools()`을 사용하여 해당 그룹을 반환하세요:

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
`cards` 도구를 사용하면 에이전트가 버튼이 있는 대화형 [cards](#cards)를 보낼 수 있습니다. 이 버튼 중 하나를 클릭하면 에이전트의 새 턴이 시작됩니다. 대신 직접 작성한 PHP 코드로 버튼 클릭을 처리하려면 [`HandlesActions`](#handling-button-clicks)를 구현하는 [pair the agent with a handler](#combining-agents-and-handlers). 도구 승인 버튼은 여전히 Converse가 자동으로 처리합니다.

<!-- On Slack, you may also return `SendEphemeralMessage` from your agent's `tools` method to send a reply visible only to the user who started the turn. Unlike the grouped tools, `SendEphemeralMessage` [requires approval](#tool-approvals) by default. Call `withoutApproval` if the agent should send ephemeral messages without asking: -->
Slack에서는 에이전트의 `tools` 메서드에서 `SendEphemeralMessage`을 반환하여 해당 턴을 시작한 사용자에게만 보이는 답장을 보낼 수도 있습니다. 그룹으로 묶인 도구와 달리, `SendEphemeralMessage`은 기본적으로 [requires approval](#tool-approvals). 에이전트가 묻지 않고 임시 메시지를 보내야 한다면 `withoutApproval`을 호출하세요:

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
직접 만든 [AI SDK tools](/docs/13.x/ai-sdk#tools)는 Converse의 도구와 함께 실행됩니다. 스레드에 따라 조건부로 사용자 정의 도구를 등록하려면 도구에 `shouldRegister` 메서드를 추가하세요. Converse는 현재 `Thread`를 전달하고, 타입 힌트가 지정된 다른 의존성을 [service container](/docs/13.x/container)에서 주입하며, 메서드가 `true`를 반환하는 경우에만 도구를 등록합니다:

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
Converse는 봇이 스레드에 응답할 때만 `shouldRegister`을 호출합니다. `(new SupportAgent)->prompt('...')`처럼 에이전트에 직접 프롬프트를 보내면 사용자 정의 도구는 항상 등록되지만, `Converse::tools()`가 반환하는 그룹은 활성 스레드가 필요하므로 비어 있습니다.

<a name="using-the-current-thread-in-tools"></a>
<!-- #### Using the Current Thread in Tools -->
#### Using the Current Thread in Tools

<!-- Your custom tools can also act on the current thread, such as sending a card. Resolve `Laravel\Converse\ThreadContext` from the [service container](/docs/13.x/container) and call its `thread` method, which returns `null` when you prompt the agent directly outside a bot: -->
사용자 정의 도구는 카드 전송 등 현재 스레드에 대한 작업도 수행할 수 있습니다. [service container](/docs/13.x/container)에서 `Laravel\Converse\ThreadContext`를 가져와 `thread` 메서드를 호출하세요. 이 메서드는 봇 외부에서 에이전트에 직접 프롬프트를 보내면 `null`을 반환합니다:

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
에이전트 봇이 [requires approval](/docs/13.x/ai-sdk#human-tool-approval) 도구를 호출할 때마다 Converse는 턴을 일시 중지하고 **승인** 및 **거부** 버튼이 있는 카드를 보냅니다. 사용자가 응답하면 Converse는 턴을 재개합니다. 승인이 필요한 사용자 정의 도구도 추가 설정 없이 자동으로 작동합니다.

<!--
> [!NOTE]
> Tool approvals require an agent that uses the `RemembersConversations` trait.
-->
> [!NOTE]
> 도구 승인을 사용하려면 `RemembersConversations` 트레이트를 사용하는 에이전트가 필요합니다.

<!-- Converse's built-in tool groups don't require approval by default. To require approval for specific tools, pass their class names to `requireApproval` on the tool group: -->
Converse의 내장 도구 그룹은 기본적으로 승인이 필요하지 않습니다. 특정 도구에 승인을 요구하려면 해당 도구의 클래스 이름을 도구 그룹의 `requireApproval`에 전달하세요:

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
인수 없이 `requireApproval`를 호출하면 해당 그룹에서 승인을 지원하는 모든 도구에 승인이 필요합니다. `threadContext` 도구와 `UpdateStatus`에는 승인이 필요하지 않습니다.

<!-- Only the user whose message started the turn can answer the approval request. On [scheduled](#scheduled-turns) and [prompted](#prompting-agents) turns, where no user started the turn, anyone in the thread can answer. -->
턴을 시작한 메시지의 사용자만 승인 요청에 응답할 수 있습니다. 사용자가 턴을 시작하지 않은 [scheduled](#scheduled-turns) 및 [prompted](#prompting-agents) 턴에서는 스레드에 있는 누구나 응답할 수 있습니다.

<!-- Users can answer by clicking a button or replying with a single word such as `yes`, `approve`, `no`, or `reject`. On platforms without buttons, such as [GitHub](#github-platform-differences), replying with text is the only option. -->
사용자는 버튼을 클릭하거나 `yes`, `approve`, `no` 또는 `reject` 같은 단어 하나로 답장하여 응답할 수 있습니다. [GitHub](#github-platform-differences)처럼 버튼이 없는 플랫폼에서는 텍스트로 답장하는 것만 가능합니다.

<!-- The approval card shows all of the tool's arguments in full. If the arguments are too large for the platform to display, Converse refuses to run the tool and notifies the user in the thread that the request was too large to review. -->
승인 카드에는 도구의 모든 인수가 생략 없이 표시됩니다. 인수가 너무 커서 플랫폼에 표시할 수 없으면 Converse는 도구 실행을 거부하고, 요청이 너무 커서 검토할 수 없다는 사실을 스레드에서 사용자에게 알립니다.

<!-- On chat platforms, pending approvals expire after one hour by default. To change that duration, add `approval_ttl` in seconds to the `turns` array in `config/converse.php`: -->
채팅 플랫폼에서 대기 중인 승인은 기본적으로 1시간 후에 만료됩니다. 이 시간을 변경하려면 `config/converse.php`의 `turns` 배열에 `approval_ttl`를 초 단위로 추가하세요:

```php
'turns' => [
    // ...
    'approval_ttl' => 7200,
],
```

<!-- Converse dispatches `ApprovalRequested` and `ApprovalResolved` [events](/docs/13.x/events) on chat platforms as approvals are requested and decided. Register listeners in the `boot` method of `AppServiceProvider` to audit or log each decision: -->
Converse는 채팅 플랫폼에서 승인이 요청되고 결정될 때 `ApprovalRequested` 및 `ApprovalResolved` [events](/docs/13.x/events)를 디스패치합니다. 각 결정을 감사하거나 로그로 기록하려면 `AppServiceProvider`의 `boot` 메서드에 리스너를 등록하세요:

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
`web` 연결에서는 브라우저가 대신 승인 요청을 렌더링하고 제출하며, Converse는 `WebApprovalRequested` 및 `WebApprovalResolved`를 디스패치합니다. 프런트엔드에서 승인을 처리하려면 [approving tools in the browser](#approving-tools-in-the-browser)을 확인하세요.

<a name="scheduled-turns"></a>
<!-- ### Scheduled Turns -->
### Scheduled Turns

<!-- An agent bot can run on a schedule through Laravel's [task scheduler](/docs/13.x/scheduling). In `routes/bot.php`, call `schedule` with a prompt and an optional schedule name, call `in` to choose a destination, and chain any [scheduler frequency method](/docs/13.x/scheduling#schedule-frequency-options): -->
에이전트 봇은 Laravel의 [task scheduler](/docs/13.x/scheduling)를 통해 일정에 따라 실행될 수 있습니다. `routes/bot.php`에서 프롬프트와 선택 사항인 일정 이름을 인수로 `schedule`를 호출하고, `in`를 호출하여 대상을 선택한 다음, 원하는 [scheduler frequency method](/docs/13.x/scheduling#schedule-frequency-options)를 체이닝하세요:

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
선택 사항인 두 번째 인수는 `converse:schedule:run`로 일정을 실행할 수 있도록 일정에 이름을 지정합니다. 이름의 기본값은 봇의 이름이므로, 봇이 일정을 둘 이상 정의하는 경우 각 일정에 고유한 이름을 지정하세요.

<!-- The `in` method accepts a channel ID or name such as `#general`, and on Slack it also accepts a username such as `@taylor` to send a direct message. You may chain `in` multiple times to target several destinations, after calling `connection`. -->
`in` 메서드는 채널 ID나 `#general` 같은 이름을 받으며, Slack에서는 다이렉트 메시지를 보내기 위해 `@taylor` 같은 사용자 이름도 받습니다. `connection`를 호출한 후 `in`를 여러 번 체이닝하여 여러 대상을 지정할 수 있습니다.

<!-- If the agent decides there's nothing to report, such as when asked to post failed deployments and none failed, Converse sends no message. When the agent does post, users can reply in that thread without mentioning the bot. -->
실패한 배포를 게시하라는 요청을 받았지만 실패한 배포가 없는 경우처럼 에이전트가 보고할 내용이 없다고 판단하면 Converse는 메시지를 보내지 않습니다. 에이전트가 게시하면 사용자는 봇을 멘션하지 않고도 해당 스레드에서 답장할 수 있습니다.

<!-- Schedules use your application's timezone by default. Set `CONVERSE_SCHEDULES_TIMEZONE` in `.env` to change the default for every schedule, or chain `timezone` onto a single schedule: -->
일정은 기본적으로 애플리케이션의 시간대를 사용합니다. 모든 일정의 기본값을 변경하려면 `.env`에서 `CONVERSE_SCHEDULES_TIMEZONE`를 설정하고, 개별 일정의 시간대를 변경하려면 해당 일정에 `timezone`을 체이닝하세요:

```php
->weekdays()
->dailyAt('09:00')
->timezone('Europe/Lisbon');
```

<!-- To disable all scheduled turns, such as on your local machine, set `CONVERSE_SCHEDULES_ENABLED=false` in `.env`. -->
로컬 컴퓨터에서와 같이 예약된 모든 턴을 비활성화하려면 `.env`에서 `CONVERSE_SCHEDULES_ENABLED=false`를 설정하세요.

<!-- List every registered schedule with `converse:schedule:list`, or dispatch one immediately to your queue with `converse:schedule:run`: -->
`converse:schedule:list`로 등록된 모든 스케줄을 나열하거나, `converse:schedule:run`로 스케줄 하나를 즉시 큐에 디스패치할 수 있습니다:

```shell
php artisan converse:schedule:list

php artisan converse:schedule:run support daily-summary
```

<!--
> [!NOTE]
> Scheduled turns require both a running [scheduler](/docs/13.x/scheduling#running-the-scheduler) and a queue worker.
-->
> [!NOTE]
> 예약된 턴에는 실행 중인 [scheduler](/docs/13.x/scheduling#running-the-scheduler)와 큐 워커가 모두 필요합니다.

<a name="prompting-agents"></a>
<!-- ### Prompting Agents -->
### Prompting Agents

<!-- When an event in your application should trigger an agent turn, such as a failed deployment inside an event listener or queued job, call `prompt` on a thread retrieved from the agent bot. Like scheduled turns, the prompted turn runs on your queue: -->
이벤트 리스너나 큐에 등록된 작업 내에서 발생한 배포 실패처럼 애플리케이션의 이벤트가 에이전트 턴을 트리거해야 하는 경우, 에이전트 봇에서 가져온 스레드에서 `prompt`를 호출하세요. 예약된 턴과 마찬가지로, 프롬프트로 시작된 턴은 큐에서 실행됩니다:

```php
use Laravel\Converse\Facades\Converse;

Converse::bot('support')
    ->thread('slack', '#deployments')
    ->prompt("Deployment {$deployment->id} failed. Find out why and tell the team.");
```

<!-- Pass a `key` argument to make the prompt idempotent. Converse ignores any subsequent prompt with the same key in the same thread, preventing a retried job from triggering duplicate turns: -->
프롬프트가 멱등성을 갖도록 하려면 `key` 인수를 전달하세요. Converse는 같은 스레드에서 동일한 키를 가진 후속 프롬프트를 모두 무시하여, 재시도된 작업이 중복 턴을 트리거하지 않도록 합니다:

```php
->prompt('Summarize the incident.', key: "incident-{$incident->id}");
```

<!-- Unlike an incoming user message, a prompted turn waits for any active turn in the thread to finish instead of interrupting it. As with scheduled turns, Converse posts nothing if the agent decides there's nothing to report. -->
수신되는 사용자 메시지와 달리, 프롬프트로 시작된 턴은 스레드에서 진행 중인 턴을 중단하지 않고 완료될 때까지 기다립니다. 예약된 턴과 마찬가지로, 에이전트가 보고할 내용이 없다고 판단하면 Converse는 아무것도 게시하지 않습니다.

<a name="handlers"></a>
<!-- ## Handlers -->
## Handlers

<!-- Handler bots answer messages with your own PHP code instead of an AI agent. For example, a handler bot might trigger a deployment when someone runs `/deploy`, or post an interactive card when an order needs review. -->
핸들러 봇은 AI 에이전트 대신 직접 작성한 PHP 코드로 메시지에 응답합니다. 예를 들어, 누군가 `/deploy`를 실행하면 핸들러 봇이 배포를 트리거하거나, 주문 검토가 필요할 때 대화형 카드를 게시할 수 있습니다.

<a name="creating-handlers"></a>
<!-- ### Creating Handlers -->
### Creating Handlers

<!-- Generate a new handler in `app/Bots` using the `make:bot` Artisan command: -->
`make:bot` Artisan 명령어를 사용하여 `app/Bots`에 새 핸들러를 생성하세요:

```shell
php artisan make:bot DeployBot
```

<!-- Converse resolves handlers through the [service container](/docs/13.x/container), so you can type-hint any dependencies in the constructor. Implement the contract for each type of event your handler should receive: -->
Converse는 [service container](/docs/13.x/container)를 통해 핸들러를 해결하므로, 생성자에서 필요한 모든 의존성에 타입 힌트를 지정할 수 있습니다. 핸들러가 수신해야 하는 각 이벤트 유형에 해당하는 계약을 구현하세요:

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
Converse는 `Laravel\Converse\Contracts`에서 다음 핸들러 계약을 제공하며, Converse가 확인하는 순서대로 나열되어 있습니다:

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
| 계약 | 메서드 | 전달받는 값 |
| --- | --- | --- |
| `HandlesDirectMessages` | `handleDirectMessage` | 봇에게 직접 전송된 메시지. |
| `HandlesSubscribedMessages` | `handleSubscribedMessage` | [subscribed threads](#subscriptions)의 메시지. |
| `HandlesMentions` | `handleMention` | 봇을 멘션하는 메시지. |
| `HandlesMessages` | `handleMessage` | 그 외 모든 메시지. |
| `HandlesMessageUpdates` | `handleMessageUpdate` | 수정된 메시지. |
| `HandlesMessageDeletions` | `handleMessageDeletion` | 삭제된 메시지. |
| `HandlesCommands` | `handleCommand` | 슬래시 명령어. |
| `HandlesActions` | `handleAction` | 버튼 클릭 및 메뉴 선택. |
| `HandlesReactions` | `handleReaction` | 이모지 반응. |
| `HandlesFallback` | `handleFallback` | 다른 어떤 메서드에서도 처리하지 않는 모든 이벤트. |

</div>

<!-- Converse calls only the first matching method in this table, even if a message matches multiple contracts, and always ignores events triggered by your bot itself. -->
Converse는 메시지가 여러 계약과 일치하더라도 이 표에서 처음으로 일치하는 메서드만 호출하며, 봇 자체가 트리거한 이벤트는 항상 무시합니다.

<!-- The handler generated by `make:bot` implements only `HandlesMentions`. In [terminal chat](#chatting-from-the-terminal) and [web chat](#web-chat), where every message is a direct message, Converse routes those messages to `handleMention` so the generated handler works out of the box. -->
`make:bot`로 생성된 핸들러는 `HandlesMentions`만 구현합니다. 모든 메시지가 다이렉트 메시지인 [terminal chat](#chatting-from-the-terminal) 및 [web chat](#web-chat)에서는 Converse가 해당 메시지를 `handleMention`로 라우팅하므로 생성된 핸들러를 바로 사용할 수 있습니다.

<a name="bot-events"></a>
<!-- ### Bot Events -->
### Bot Events

<!-- Each handler method receives an event from `Laravel\Converse\BotEvents`, such as the `Message` event passed to `handleMention`. Every event provides a `thread` method returning the event's [`Thread`](#threads): -->
각 핸들러 메서드는 `handleMention`에 전달되는 `Message` 이벤트와 같이 `Laravel\Converse\BotEvents`의 이벤트를 받습니다. 모든 이벤트는 해당 이벤트의 [`Thread`](#threads)를 반환하는 `thread` 메서드를 제공합니다:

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
| 이벤트 | 메서드 |
| --- | --- |
| `Message` | `id`, `text`, `user`, `sentAt`, `isMention`, `isDirectMessage`, `isEdited`, `isScheduled`, `attachments`, `batch`, `others`, `addReaction`, `removeReaction` |
| `Command` | `name`, `text`, `user` |
| `Action` | `actionId`, `value`, `messageId`, `user` |
| `Reaction` | `emoji`, `is`, `isAdded`, `messageId`, `user` |
| `MessageUpdated` | `message` |
| `MessageDeleted` | `messageId`, `deletedAt` |

</div>

<!-- An event's `user` method returns a `Laravel\Converse\User` instance with `id`, `name`, `username`, `isBot`, and `isAnonymous` methods. `name` and `username` return `null` when the platform doesn't supply them, and `isAnonymous` returns `true` for guests and scheduled turns. -->
이벤트의 `user` 메서드는 `id`, `name`, `username`, `isBot`, `isAnonymous` 메서드가 있는 `Laravel\Converse\User` 인스턴스를 반환합니다. 플랫폼에서 해당 정보를 제공하지 않으면 `name`과 `username`은 `null`을 반환하고, 게스트와 예약된 턴의 경우 `isAnonymous`은 `true`를 반환합니다.

<!-- On a `Command` event, `name` returns the command name without its leading slash: -->
`Command` 이벤트에서 `name`은 맨 앞의 슬래시를 제외한 명령어 이름을 반환합니다:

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
플랫폼마다 이모지 이름이 다르므로, `is`을 사용하여 반응을 `Emoji` 열거형의 케이스와 비교하세요:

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
각 플랫폼은 Slack의 `U0123456789`과 같이 자체 사용자 ID를 부여하므로, 같은 사람이라도 플랫폼마다 ID가 다릅니다. Converse는 각 플랫폼 계정을 애플리케이션 사용자 중 한 명과 연결할 수 있습니다. 먼저 연결 정보를 저장하는 마이그레이션을 배포하고 실행하세요:

```shell
php artisan vendor:publish --tag=converse-account-migrations

php artisan migrate
```

<!-- The migration stores the application user in a `morphs` column. If your users have UUID or ULID keys, change it to `uuidMorphs` or `ulidMorphs` in the published migration before migrating. -->
마이그레이션은 애플리케이션 사용자를 `morphs` 컬럼에 저장합니다. 사용자의 키가 UUID 또는 ULID인 경우, 마이그레이션을 실행하기 전에 배포된 마이그레이션에서 이를 `uuidMorphs` 또는 `ulidMorphs`로 변경하세요.

<!-- Once a platform account is linked, the `account` method of a [bot event](#bot-events) returns the application user who owns it, or `null` if nobody has linked the account yet: -->
플랫폼 계정이 연결되면 [bot event](#bot-events)의 `account` 메서드는 해당 계정을 소유한 애플리케이션 사용자를 반환하며, 아직 아무도 계정을 연결하지 않았다면 `null`을 반환합니다:

```php
public function handleMessage(Message $message): void
{
    $user = $message->account();

    // ...
}
```

<!-- Because an agent bot closure can accept both the web chat's [`$participant`](#agent-bots) and the incoming `$message`, one bot definition can resolve the application user across every connection: -->
에이전트 봇 클로저는 웹 채팅의 [`$participant`](#agent-bots)과 수신된 `$message`을 모두 받을 수 있으므로, 하나의 봇 정의로 모든 연결에서 애플리케이션 사용자를 확인할 수 있습니다:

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
계정을 연결한 사람에게만 응답하려면 봇에 `RequireLinkedAccount` [middleware](#middleware)를 추가하세요:

```php
use Laravel\Converse\Accounts\RequireLinkedAccount;

Converse::agent('support', SupportAgent::class)
    ->connection('slack', 'telegram', 'github')
    ->middleware(RequireLinkedAccount::class);
```

<!-- The middleware drops events from people without a linked account and sends them a link instead. Anyone who opens the link becomes the owner of the platform account, so the middleware only sends it where the sender alone can see it: in the direct message the user wrote from, as an ephemeral message on Slack, or by direct message on Telegram. When the bot cannot message a Telegram user first, it asks them to send it a direct message. Until the user links, the bot keeps offering the same link. Events from other bots and from Telegram channels cannot be linked, so the middleware drops them without sending a link. The middleware does not apply to web chat or the terminal, where the [connection's guard and guest settings](#web-chat) decide who may chat, and the `account` method returns `null` there. -->
이 미들웨어는 계정을 연결하지 않은 사용자의 이벤트를 무시하고 대신 링크를 보냅니다. 링크를 여는 사람은 누구나 해당 플랫폼 계정의 소유자가 되므로, 미들웨어는 발신자만 볼 수 있는 곳으로만 링크를 보냅니다. 즉, 사용자가 메시지를 보낸 다이렉트 메시지 대화, Slack의 임시 메시지 또는 Telegram의 다이렉트 메시지로 보냅니다. 봇이 Telegram 사용자에게 먼저 메시지를 보낼 수 없는 경우에는 사용자에게 봇으로 다이렉트 메시지를 보내도록 요청합니다. 사용자가 계정을 연결할 때까지 봇은 같은 링크를 계속 제공합니다. 다른 봇과 Telegram 채널에서 발생한 이벤트는 계정을 연결할 수 없으므로, 미들웨어는 링크를 보내지 않고 해당 이벤트를 무시합니다. 이 미들웨어는 웹 채팅이나 터미널에는 적용되지 않습니다. 여기서는 [connection's guard and guest settings](#web-chat)이 채팅할 수 있는 사용자를 결정하며, `account` 메서드는 `null`을 반환합니다.

<!-- The link opens a confirmation page in your application, behind the `web` and `auth` middleware. Like [Laravel Fortify](/docs/13.x/fortify), Converse does not ship this page, so you should tell Converse how to render it using the `linkAccountView` method, typically in the `boot` method of your application's `AppServiceProvider`. The closure receives a `PendingLink` that describes the platform account: -->
이 링크는 애플리케이션에서 `web` 및 `auth` 미들웨어로 보호되는 확인 페이지를 엽니다. [Laravel Fortify](/docs/13.x/fortify)와 마찬가지로 Converse는 이 페이지를 제공하지 않으므로, `linkAccountView` 메서드를 사용하여 페이지를 렌더링하는 방법을 Converse에 알려야 합니다. 일반적으로 애플리케이션의 `AppServiceProvider`에 있는 `boot` 메서드에서 설정합니다. 클로저는 플랫폼 계정을 설명하는 `PendingLink`을 받습니다:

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
이 페이지는 로그인한 사용자에게 확인을 요청하고, 링크의 `url`로 `POST` 요청을 전송해야 합니다. 누군가 사용자에게 자신의 링크를 보내 열어 달라고 요청할 수 있으며, 사용자가 확인하면 그 사람의 채팅 계정이 해당 사용자로서 활동할 수 있게 됩니다. 따라서 페이지에는 플랫폼과 계정 핸들을 명시하고, 사용자가 직접 봇에 링크를 요청한 경우에만 계속 진행하도록 안내해야 합니다. 표시 이름은 위조될 수 있으므로 이름 대신 핸들을 표시하세요:

```blade
<form method="POST" action="{{ $action }}">
    @csrf

    <p>Connect the {{ $platform }} account <strong>{{ $handle }}</strong> to your account?</p>

    <p>Only continue if you asked the bot for this link yourself.</p>

    <button type="submit">Connect</button>
</form>
```

<!-- Once the user confirms, Converse links the account, dispatches the `Laravel\Converse\Events\AccountLinked` event, and redirects the browser to `/`, flashing the connection name to the session as `converse.linked`. The bot then tells the user the account is connected and answers the message the user sent before linking, so they do not need to send it again. You may change the redirect path, the middleware that guards these routes, and how many seconds a link stays valid in the `accounts` section of the `config/converse.php` configuration file. -->
사용자가 확인하면 Converse는 계정을 연결하고, `Laravel\Converse\Events\AccountLinked` 이벤트를 디스패치하고, 연결 이름을 세션에 `converse.linked`이라는 플래시 데이터로 저장한 뒤 브라우저를 `/`로 리디렉션합니다. 그런 다음 봇은 사용자에게 계정이 연결되었음을 알리고 연결 전에 사용자가 보낸 메시지에 응답하므로, 사용자는 메시지를 다시 보낼 필요가 없습니다. `config/converse.php` 설정 파일의 `accounts` 섹션에서 리디렉션 경로, 이 라우트들을 보호하는 미들웨어, 링크의 유효 시간(초)을 변경할 수 있습니다.

<!-- On GitHub, every comment is public, so the bot instead posts a link that signs the user in with GitHub. Signing in proves who owns the GitHub account, so a stranger who opens the link can only link their own account. To support this, add the GitHub App's client ID and client secret to your `.env` file, and add `https://example.com/converse/accounts/github/callback` as the app's callback URL. The `converse:setup` command does both for you when it creates the app. For an app that already exists, generate a client secret and add the callback URL in the app's settings on GitHub, and if you have published the `config/converse.php` configuration file, add the `client_id` and `client_secret` options to its `github` connection: -->
GitHub에서는 모든 댓글이 공개되므로, 봇은 대신 사용자가 GitHub로 로그인할 수 있는 링크를 게시합니다. 로그인하면 GitHub 계정의 소유자가 누구인지 증명되므로, 낯선 사람이 링크를 열더라도 자신의 계정만 연결할 수 있습니다. 이를 지원하려면 GitHub App의 클라이언트 ID와 클라이언트 시크릿을 `.env` 파일에 추가하고, 앱의 콜백 URL로 `https://example.com/converse/accounts/github/callback`을 추가하세요. `converse:setup` 명령은 앱을 생성할 때 이 두 작업을 모두 수행합니다. 이미 존재하는 앱이라면 GitHub의 앱 설정에서 클라이언트 시크릿을 생성하고 콜백 URL을 추가하세요. 또한 `config/converse.php` 설정 파일을 게시했다면 해당 파일의 `github` 연결에 `client_id` 및 `client_secret` 옵션을 추가하세요:

```ini
GITHUB_CLIENT_ID=Iv1.0123456789abcdef
GITHUB_CLIENT_SECRET=your-client-secret
```

<!-- GitHub logins may change, and a new user may later take a login that someone else gave up. For this reason, Converse links each GitHub account by its numeric ID, which it reads from each comment's webhook, so a link never follows a login to a new owner. -->
GitHub 로그인 이름은 변경될 수 있으며, 누군가 더 이상 사용하지 않는 로그인 이름을 나중에 새로운 사용자가 사용할 수도 있습니다. 이러한 이유로 Converse는 각 댓글의 웹훅에서 읽은 숫자 ID를 기준으로 각 GitHub 계정을 연결합니다. 따라서 로그인 이름의 소유자가 바뀌더라도 계정 연결이 새 소유자에게 넘어가지 않습니다.

<a name="linking-accounts-from-your-application"></a>
<!-- #### Linking Accounts From Your Application -->
#### Linking Accounts From Your Application

<!-- Users may also start linking from your application, such as from a settings page. The `linkCode` method creates a short-lived code for the given user and connection: -->
사용자는 설정 페이지와 같은 애플리케이션 내 페이지에서도 계정 연결을 시작할 수 있습니다. `linkCode` 메서드는 지정된 사용자와 연결에 대해 유효 기간이 짧은 코드를 생성합니다:

```php
use Laravel\Converse\Facades\Converse;

$code = Converse::linkCode($request->user(), 'telegram');

$code->code(); // link-...
$code->url();  // https://t.me/your_bot?start=link-...
```

<!-- When a user sends the code to your bot in a direct message, Converse links their platform account to your user and replies that the account is connected. Anyone who sends the code first gets linked, so you should show it only to the signed-in user. Each code works once, and a code posted in a channel or group the bot can read stops working right away. A code never moves a platform account that is already linked to a different user, so that user must unlink it first. On Telegram, the `url` method returns a link that opens a chat with your bot and sends the code for the user. On GitHub, it returns the URL that signs the user in with GitHub. On Slack, `url` returns `null`, so you should show the code and ask the user to send it to your bot in a direct message. -->
사용자가 다이렉트 메시지로 봇에 코드를 보내면 Converse는 해당 플랫폼 계정을 애플리케이션의 사용자 계정에 연결하고 계정이 연결되었다고 응답합니다. 누구든 코드를 먼저 보내는 사람이 연결되므로, 로그인한 사용자에게만 코드를 보여 주어야 합니다. 각 코드는 한 번만 사용할 수 있으며, 봇이 읽을 수 있는 채널이나 그룹에 게시된 코드는 즉시 사용할 수 없게 됩니다. 코드는 이미 다른 사용자에게 연결된 플랫폼 계정을 옮기지 않으므로, 해당 사용자가 먼저 연결을 해제해야 합니다. Telegram에서 `url` 메서드는 봇과의 채팅을 열고 사용자를 대신하여 코드를 보내는 링크를 반환합니다. GitHub에서는 사용자가 GitHub로 로그인할 수 있는 URL을 반환합니다. Slack에서 `url`은 `null`을 반환하므로, 코드를 표시하고 사용자에게 다이렉트 메시지로 봇에 코드를 보내도록 요청해야 합니다.

<!-- To link, look up, or unlink an account yourself, use the `linkAccount`, `linkedAccount`, and `unlinkAccount` methods. Every link is stored as a `Laravel\Converse\Models\LinkedAccount` model, so you may add a relationship to your `User` model to list or remove a user's links: -->
계정을 직접 연결, 조회 또는 연결 해제하려면 `linkAccount`, `linkedAccount`, `unlinkAccount` 메서드를 사용하세요. 모든 연결은 `Laravel\Converse\Models\LinkedAccount` 모델로 저장되므로, `User` 모델에 관계를 추가하여 사용자의 연결 목록을 조회하거나 연결을 제거할 수 있습니다:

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
추가 멘션 없이도 핸들러가 스레드의 모든 후속 메시지를 받아야 한다면 해당 스레드에서 `subscribe`를 호출하세요. Converse는 구독한 스레드의 후속 메시지를 `handleSubscribedMessage`로 라우팅합니다:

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
스레드 수신을 중단하려면 `unsubscribe`를 호출하고, 봇이 현재 구독 중인지 확인하려면 `isSubscribed`를 호출하세요.

<a name="batched-messages"></a>
<!-- ### Batched Messages -->
### Batched Messages

<!-- Messages that arrive while a handler bot is mid-turn or [debouncing](#debouncing-messages) wait until the next turn, and Converse passes the newest message to your handler. Call `batch` to iterate through every message in the turn from oldest to newest: -->
핸들러 봇이 턴을 진행 중이거나 [debouncing](#debouncing-messages)인 동안 도착한 메시지는 다음 턴까지 대기하며, Converse는 가장 최신 메시지를 핸들러에 전달합니다. 턴의 모든 메시지를 오래된 순서부터 최신 순서로 순회하려면 `batch`를 호출하세요:

```php
foreach ($message->batch() as $turnMessage) {
    // ...
}
```

<!-- Call `others` to get those same messages excluding the newest message. -->
가장 최신 메시지를 제외한 동일한 메시지들을 가져오려면 `others`를 호출하세요.

<a name="combining-agents-and-handlers"></a>
<!-- ### Combining Agents and Handlers -->
### Combining Agents and Handlers

<!-- Sometimes you want an AI agent to handle open-ended conversation while your own PHP code handles specific events such as slash commands or button clicks. Pass a handler class to `handler` on your agent bot in `routes/bot.php`: -->
때로는 AI 에이전트가 자유로운 대화를 처리하고, 직접 작성한 PHP 코드가 슬래시 명령이나 버튼 클릭과 같은 특정 이벤트를 처리하도록 하고 싶을 수 있습니다. `routes/bot.php`에서 에이전트 봇의 `handler`에 핸들러 클래스를 전달하세요:

```php
use App\Ai\Agents\SupportAgent;
use App\Bots\SupportBot;
use Laravel\Converse\Facades\Converse;

Converse::agent('support', SupportAgent::class)
    ->handler(SupportBot::class)
    ->connection('slack');
```

<!-- Your handler receives every event type covered by the contracts it implements. The agent continues to receive all remaining mentions, direct messages, messages in subscribed threads and bot-started threads, button clicks, and [scheduled](#scheduled-turns) or [prompted](#prompting-agents) turns. If your handler implements `HandlesFallback`, `handleFallback` receives only events that neither the handler nor the agent claims. -->
핸들러는 자신이 구현한 계약에서 다루는 모든 이벤트 유형을 받습니다. 에이전트는 나머지 모든 멘션, 다이렉트 메시지, 구독한 스레드 및 봇이 시작한 스레드의 메시지, 버튼 클릭, [scheduled](#scheduled-turns) 또는 [prompted](#prompting-agents) 턴을 계속 받습니다. 핸들러가 `HandlesFallback`를 구현하면 `handleFallback`는 핸들러와 에이전트 어느 쪽도 처리를 맡지 않는 이벤트만 받습니다.

<!-- Keep in mind that `HandlesMessages` catches every message not claimed by another handler contract, including mentions and direct messages. If your handler implements `HandlesMessages`, the agent will answer only button clicks and scheduled or prompted turns. -->
`HandlesMessages`는 멘션과 다이렉트 메시지를 포함하여 다른 핸들러 계약이 처리를 맡지 않는 모든 메시지를 받는다는 점을 기억하세요. 핸들러가 `HandlesMessages`를 구현하면 에이전트는 버튼 클릭과 예약되거나 프롬프트로 요청된 턴에만 응답합니다.

<a name="threads"></a>
<!-- ## Threads -->
## Threads

<!-- A `Laravel\Converse\Thread` represents one conversation thread on a platform, such as a Slack thread or a GitHub issue. Inside an AI tool, access the active thread through the [thread context](#using-the-current-thread-in-tools). -->
`Laravel\Converse\Thread`는 Slack 스레드나 GitHub 이슈와 같은 플랫폼의 대화 스레드 하나를 나타냅니다. AI 도구 내에서는 [thread context](#using-the-current-thread-in-tools)를 통해 활성 스레드에 접근합니다.

<!-- To post outside a turn, such as from a queued job, fetch a thread with `thread` on any bot. Pass the connection name, a channel ID or name, and an optional thread ID. Without a thread ID, Converse posts directly to the channel, which GitHub doesn't support: -->
큐에 등록된 작업에서처럼 턴 외부에서 메시지를 게시하려면 아무 봇에서나 `thread`를 사용하여 스레드를 가져옵니다. 연결 이름, 채널 ID 또는 이름, 선택 사항인 스레드 ID를 전달합니다. 스레드 ID가 없으면 Converse는 채널에 직접 메시지를 게시하며, GitHub는 이를 지원하지 않습니다:

```php
use Laravel\Converse\Facades\Converse;

$channel = Converse::bot('support')->thread('slack', '#support');

$thread = Converse::bot('support')->thread('slack', '#support', '1712345678.000100');

$issue = Converse::bot('support')->thread('github', 'laravel/converse', '42');
```

<!-- `Converse::bot` returns any registered bot, whether it's an agent bot or a handler bot. As with `in` on a [scheduled turn](#scheduled-turns), `thread` resolves channel names such as `#support` to their platform ID. -->
`Converse::bot`는 에이전트 봇이든 핸들러 봇이든 등록된 모든 봇을 반환합니다. [scheduled turn](#scheduled-turns)의 `in`와 마찬가지로, `thread`는 `#support`와 같은 채널 이름을 해당 플랫폼 ID로 변환합니다.

<!-- To reply to a thread later, such as when a long-running job completes, store the thread's `connection`, `channel()->id()`, and `id` values and pass them back to `thread`: -->
오래 실행되는 작업이 완료되었을 때처럼 나중에 스레드에 답장하려면 스레드의 `connection`, `channel()->id()`, `id` 값을 저장하고 `thread`에 다시 전달합니다:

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
문자열, `Markdown` 인스턴스 또는 [card](#cards)를 전달하여 `send`를 호출합니다. 이 메서드는 `SentMessage` 인스턴스를 반환합니다:

```php
use Laravel\Converse\Markdown;

$thread->send('Deployment complete.');

$thread->send(Markdown::make('**Deployed**. See the [release notes](https://example.com).'));
```

<!-- To mention a user, interpolate `$thread->mention($user)` inside a `Markdown` message: -->
사용자를 멘션하려면 `Markdown` 메시지 안에 `$thread->mention($user)`를 삽입합니다:

```php
$thread->send(Markdown::make('Reviewed by '.$thread->mention($message->user())));
```

<!-- Call `sendEphemeral` to send a message visible only to the user who triggered the event. On platforms without ephemeral messages, Converse sends the user a direct message instead, and inside a direct message it sends a regular reply. Outside a turn, pass the recipient as the second argument: -->
이벤트를 발생시킨 사용자에게만 보이는 메시지를 보내려면 `sendEphemeral`를 호출합니다. 임시 메시지를 지원하지 않는 플랫폼에서는 Converse가 대신 사용자에게 다이렉트 메시지를 보내며, 다이렉트 메시지 내에서는 일반 답장을 보냅니다. 턴 외부에서는 수신자를 두 번째 인수로 전달합니다:

```php
$message->thread()->sendEphemeral('Only you can see this message.');

$thread->sendEphemeral('Only you can see this message.', $userId);
```

<!-- Because GitHub supports neither ephemeral messages nor direct messages, `sendEphemeral` throws `UnsupportedCapabilityException` on GitHub. -->
GitHub는 임시 메시지와 다이렉트 메시지를 모두 지원하지 않으므로, GitHub에서 `sendEphemeral`는 `UnsupportedCapabilityException`를 발생시킵니다.

<a name="editing-deleting-and-reacting"></a>
<!-- ### Editing, Deleting, and Reacting -->
### Editing, Deleting, and Reacting

<!-- You can edit, delete, and react to the `SentMessage` returned by `send`: -->
`send`에서 반환된 `SentMessage`을 수정하거나 삭제하고 반응을 추가할 수 있습니다:

```php
use Laravel\Converse\Enums\Emoji;

$sent = $thread->send('Working on it...');

$sent->edit('All done!');
$sent->addReaction(Emoji::ThumbsUp);
$sent->removeReaction(Emoji::ThumbsUp);
$sent->delete();
```

<!-- You can also react directly to an incoming `Message` in a handler, such as to acknowledge that your bot received it: -->
핸들러에서 수신한 `Message`에 직접 반응을 추가하여 봇이 메시지를 수신했음을 알릴 수도 있습니다:

```php
$message->addReaction(Emoji::Eyes);
```

<!-- When you only have a message's ID, such as `$action->messageId()` from an `Action` or `Reaction` event, call `edit`, `delete`, `addReaction`, or `removeReaction` on the thread: -->
`Action` 또는 `Reaction` 이벤트의 `$action->messageId()`처럼 메시지 ID만 있는 경우, 스레드에서 `edit`, `delete`, `addReaction` 또는 `removeReaction`을 호출하세요:

```php
$thread->edit($messageId, 'All done!');

$thread->addReaction($messageId, Emoji::ThumbsUp);
```

<!-- Alongside `Emoji` enum cases, reaction methods accept an emoji character or shortcode such as `'👀'` or `'eyes'`. Each platform limits which reactions bots can use. `ThumbsUp`, `ThumbsDown`, `Heart`, `Party`, and `Eyes` work across Slack, Telegram, and GitHub. -->
반응 메서드는 `Emoji` 열거형 케이스뿐 아니라 `'👀'` 또는 `'eyes'`와 같은 이모지 문자나 단축 코드도 받습니다. 각 플랫폼은 봇이 사용할 수 있는 반응을 제한합니다. `ThumbsUp`, `ThumbsDown`, `Heart`, `Party`, `Eyes`은 Slack, Telegram, GitHub 모두에서 작동합니다.

<!--
> [!NOTE]
> Telegram allows one reaction per message from your bot, so adding a new reaction replaces the previous one.
-->
> [!NOTE]
> Telegram에서는 봇이 메시지당 하나의 반응만 추가할 수 있으므로, 새 반응을 추가하면 이전 반응이 대체됩니다.

<a name="typing-indicators"></a>
<!-- ### Typing Indicators -->
### Typing Indicators

<!-- Call `updateStatus` to show the platform's typing indicator and `clearStatus` to hide it. Slack and `converse:chat` also display the status text you pass, defaulting to "is thinking..." when omitted. Slack shows status text only inside threads, Telegram and Teams ignore the text, and on platforms without typing indicators such as GitHub, both methods do nothing: -->
플랫폼의 입력 중 표시를 표시하려면 `updateStatus`을 호출하고 숨기려면 `clearStatus`을 호출하세요. Slack과 `converse:chat`은 전달한 상태 텍스트도 표시하며, 생략하면 기본값인 "is thinking..."을 표시합니다. Slack은 스레드 내에서만 상태 텍스트를 표시하고, Telegram과 Teams는 텍스트를 무시하며, GitHub처럼 입력 중 표시가 없는 플랫폼에서는 두 메서드 모두 아무 동작도 하지 않습니다.

```php
$thread->updateStatus('Searching the docs...');

$thread->clearStatus();
```

<a name="thread-metadata"></a>
<!-- ### Thread Metadata -->
### Thread Metadata

<!-- Each thread can persist key-value metadata in your database so your bot can keep state across turns: -->
각 스레드는 데이터베이스에 키-값 메타데이터를 영구 저장할 수 있으므로, 봇이 대화 차례 간에 상태를 유지할 수 있습니다:

```php
$thread->putMeta('step', 'awaiting-order-number');

$step = $thread->meta('step', 'start');

$thread->forgetMeta('step');
```

<!-- Pass a default value as the second argument to `meta` when the key might not exist yet. -->
키가 아직 존재하지 않을 수 있는 경우, `meta`의 두 번째 인수로 기본값을 전달하세요.

<a name="message-history"></a>
<!-- ### Message History -->
### Message History

<!-- Call `messages` to retrieve up to 500 messages from the thread, newest first. Pass the oldest message ID you've read as `cursor` to page further back. On platforms without a history API, such as Telegram and Teams, Converse returns the messages stored in your database for that thread instead: -->
`messages`을 호출하면 스레드에서 최대 500개의 메시지를 최신순으로 가져옵니다. 더 이전 메시지를 페이지 단위로 가져오려면 읽은 메시지 중 가장 오래된 메시지의 ID를 `cursor`로 전달하세요. Telegram과 Teams처럼 히스토리 API가 없는 플랫폼에서는 Converse가 대신 해당 스레드에 대해 데이터베이스에 저장된 메시지를 반환합니다.

```php
foreach ($thread->messages(limit: 20) as $message) {
    // ...
}

$older = $thread->messages(limit: 20, cursor: $message->id());
```

<!-- Call `users` to list the human participants in the thread, excluding bots, and `attachments` to list every attachment Converse stored for the thread. Call `getUser` to look up a user's details, which returns `null` on platforms that don't support user lookups: -->
`users`을 호출하면 봇을 제외한 스레드의 사람 참여자 목록을 가져오고, `attachments`을 호출하면 Converse가 해당 스레드에 대해 저장한 모든 첨부 파일 목록을 가져옵니다. 사용자 세부 정보를 조회하려면 `getUser`을 호출하세요. 사용자 조회를 지원하지 않는 플랫폼에서는 `null`을 반환합니다:

```php
$user = $thread->getUser($userId);
```

<a name="channels-and-direct-messages"></a>
<!-- ### Channels and Direct Messages -->
### Channels and Direct Messages

<!-- To post in the parent channel instead of replying inside the thread, call `forChannel`, which returns a `Thread` targeting the channel itself. Because every GitHub comment lives on an issue or pull request, channel threads aren't available on GitHub: -->
스레드 안에서 답글을 다는 대신 상위 채널에 게시하려면 `forChannel`을 호출하세요. 이 메서드는 채널 자체를 대상으로 하는 `Thread`을 반환합니다. 모든 GitHub 댓글은 이슈나 풀 리퀘스트에 속하므로 GitHub에서는 채널 스레드를 사용할 수 없습니다:

```php
$thread->forChannel()->send('Deployment v2.0 is live.');
```

<!-- Call `channel` to get a `Channel` instance with `id`, `name`, `memberCount`, and `isDirectMessage` methods. Any field the platform doesn't supply is `null`. -->
`channel`을 호출하면 `id`, `name`, `memberCount`, `isDirectMessage` 메서드가 있는 `Channel` 인스턴스를 가져옵니다. 플랫폼이 제공하지 않는 필드는 `null`입니다.

<!-- To start a direct message with a user, call `directMessage` on the bot: -->
사용자와 다이렉트 메시지를 시작하려면 봇에서 `directMessage`을 호출하세요:

```php
use Laravel\Converse\Facades\Converse;

Converse::bot('support')
    ->directMessage('slack', $userId)
    ->send('Your export is ready.');
```

<!-- On Telegram, your bot can send a direct message only to a user who has already started a chat with it. -->
Telegram에서 봇은 이미 자신과 채팅을 시작한 사용자에게만 다이렉트 메시지를 보낼 수 있습니다.

<a name="capabilities"></a>
<!-- ### Capabilities -->
### Capabilities

<!-- Each platform supports a different set of features. Converse throws `UnsupportedCapabilityException` if you edit, delete, react, send an attachment, send an ephemeral message, or open a direct message on a platform that doesn't support it. Check support ahead of time with `supports` and the `Capability` enum: -->
플랫폼마다 지원하는 기능이 다릅니다. 지원하지 않는 플랫폼에서 편집, 삭제, 반응 추가, 첨부 파일 전송, 임시 메시지 전송 또는 다이렉트 메시지 시작을 시도하면 Converse는 `UnsupportedCapabilityException`을 던집니다. `supports`과 `Capability` 열거형으로 지원 여부를 미리 확인하세요:

```php
use Laravel\Converse\Enums\Capability;

if ($thread->supports(Capability::EditMessage)) {
    $sent->edit('Updated.');
}
```

<!-- This table shows which platforms support the most common `Capability` enum cases: -->
이 표는 가장 일반적인 `Capability` 열거형 케이스를 지원하는 플랫폼을 보여 줍니다:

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
| 기능 | Slack | Telegram | GitHub | Teams |
| --- | --- | --- | --- | --- |
| `EditMessage` | 예 | 예 | 예 | 예 |
| `DeleteMessage` | 예 | 예 | 예 | 예 |
| `AddReaction` | 예 | 예 | 예 | 아니요 |
| `RemoveReaction` | 예 | 예 | 예 | 아니요 |
| `UpdateStatus` | 예 | 예 | 아니요 | 예 |
| `SendAttachment` | 예 | 예 | 아니요 | 아니요 |
| `DownloadAttachment` | 예 | 예 | 아니요 | 아니요 |
| `SendEphemeralMessage` | 예 | 아니요 | 아니요 | 아니요 |
| `OpenDirectMessage` | 예 | 예 | 아니요 | 아니요 |
| `ListMessages` | 예 | 아니요 | 예 | 아니요 |
| `GetUser` | 예 | 아니요 | 예 | 아니요 |
| `GetChannel` | 예 | 예 | 예 | 아니요 |

</div>

<a name="cards"></a>
<!-- ## Cards -->
## Cards

<!-- Cards are structured messages that each driver renders natively. Slack receives Block Kit blocks, Telegram receives formatted text with an inline keyboard, GitHub receives GitHub Flavored Markdown, and Microsoft Teams receives Adaptive Cards. On the `web` connection, cards render only their fallback text without buttons or menus: -->
카드는 각 드라이버가 네이티브로 렌더링하는 구조화된 메시지입니다. Slack은 Block Kit 블록을, Telegram은 인라인 키보드가 포함된 서식 있는 텍스트를, GitHub는 GitHub Flavored Markdown을, Microsoft Teams는 Adaptive Cards를 받습니다. `web` 연결에서는 카드가 버튼이나 메뉴 없이 대체 텍스트만 렌더링합니다:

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
Slack은 알림에 대체 텍스트를 표시하고, 다른 플랫폼은 카드에 표시할 콘텐츠가 없을 때 대체 텍스트를 사용합니다. 대체 텍스트를 생략하면 Converse는 카드 제목을 대신 사용합니다. `Laravel\Converse\Cards` 네임스페이스는 다음 요소를 제공합니다:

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
| 요소 | 설명 |
| --- | --- |
| `Text` | Markdown 텍스트 블록입니다. |
| `Image` | 선택적 대체 텍스트가 있는 이미지. |
| `Fields` 및 `Field` | 레이블과 값의 쌍. |
| `Table` | 헤더, 행, 선택적 캡션. |
| `Section` | 요소 그룹. |
| `Divider` | 구분선. |
| `Link` | 링크. |
| `Actions` | 컨트롤 행. |
| `Button` | 봇에 액션을 보내는 버튼입니다. |
| `LinkButton` | URL을 여는 버튼입니다. |
| `Select` 및 `RadioSelect` | 옵션 메뉴. |

</div>

<!-- Cards and their elements are immutable. Methods such as `withLabel` and `primary` return a new instance, so chain them or assign the returned instance to a variable. -->
카드와 카드 요소는 불변입니다. `withLabel` 및 `primary` 같은 메서드는 새 인스턴스를 반환하므로, 메서드를 체이닝하거나 반환된 인스턴스를 변수에 할당하세요.

<!-- Converse throws `InvalidCardException` when a card exceeds platform limits, such as more than 25 controls in an `Actions` row or more than 100 options in a `Select`. -->
Converse는 `Actions` 행의 컨트롤이 25개를 초과하거나 `Select`의 옵션이 100개를 초과하는 등 카드가 플랫폼 제한을 초과하면 `InvalidCardException`을 발생시킵니다.

<a name="handling-button-clicks"></a>
<!-- ### Handling Button Clicks -->
### Handling Button Clicks

<!-- When a user clicks a `Button`, Converse passes an `Action` event to your handler's `handleAction` method, provided your handler implements `HandlesActions`. Call `actionId` to read the button's ID and `value` to read its value. Typically, you'll edit the card after handling the click so the buttons can't be clicked again: -->
사용자가 `Button`을 클릭하면, 핸들러가 `HandlesActions`을 구현한 경우 Converse는 핸들러의 `handleAction` 메서드에 `Action` 이벤트를 전달합니다. 버튼의 ID를 읽으려면 `actionId`를 호출하고, 값을 읽으려면 `value`를 호출하세요. 일반적으로 클릭을 처리한 후에는 버튼을 다시 클릭할 수 없도록 카드를 수정합니다:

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
봇에서 클릭을 처리하는 대신 다른 애플리케이션으로 전달하려면 공개 HTTPS URL을 인수로 `withCallbackUrl`을 호출하세요. Converse는 큐에 등록된 작업에서 각 클릭을 POST 요청으로 전송하며, `once`을 체이닝하면 첫 번째 클릭만 전달합니다:

```php
use Laravel\Converse\Cards\Button;

Button::make('approve-refund')
    ->withLabel('Approve')
    ->withCallbackUrl('https://example.com/webhooks/refunds')
    ->once();
```

<!-- Each callback request sends a JSON body containing `type`, `actionId`, `value`, `user`, `threadId`, `messageId`, and `deliveryId`. The `deliveryId` value, which also appears in the `Converse-Delivery` header, stays identical across retries so you can deduplicate deliveries. -->
각 콜백 요청은 `type`, `actionId`, `value`, `user`, `threadId`, `messageId`, `deliveryId`을 포함하는 JSON 본문을 전송합니다. `Converse-Delivery` 헤더에도 포함되는 `deliveryId` 값은 재시도 시에도 동일하게 유지되므로 중복 전달을 제거할 수 있습니다.

<!-- Converse caches callback buttons for 30 days. After the first click on a `once` button, or once a button expires, clicks fall back to your bot as normal `Action` events, so `handleAction` should ignore action IDs it doesn't expect. -->
Converse는 콜백 버튼을 30일 동안 캐시합니다. `once` 버튼을 처음 클릭한 후 또는 버튼이 만료된 후에는 클릭이 일반 `Action` 이벤트로 봇에 전달되므로, `handleAction`은 예상하지 않은 액션 ID를 무시해야 합니다.

<!-- Converse signs every callback request using `CONVERSE_CALLBACKS_SIGNING_SECRET`, which must be set to a dedicated random secret. Sending a callback button without this secret throws `InvalidActionCallbackException`. If the receiving application also uses Converse, attach the `converse.signed` middleware to the endpoint. `converse.signed` responds with `403` when the signature is invalid, the timestamp is more than five minutes off, or a nonce is replayed. Define the route in `routes/api.php`, or exempt it from CSRF protection, because Converse doesn't send a CSRF token: -->
Converse는 `CONVERSE_CALLBACKS_SIGNING_SECRET`을 사용하여 모든 콜백 요청에 서명하며, 이 값은 전용 무작위 시크릿으로 설정해야 합니다. 이 시크릿 없이 콜백 버튼을 전송하면 `InvalidActionCallbackException`이 발생합니다. 수신 애플리케이션도 Converse를 사용한다면 엔드포인트에 `converse.signed` 미들웨어를 적용하세요. `converse.signed`은 서명이 유효하지 않거나, 타임스탬프가 5분 넘게 차이 나거나, nonce가 재사용되면 `403`으로 응답합니다. Converse는 CSRF 토큰을 전송하지 않으므로 `routes/api.php`에 라우트를 정의하거나 해당 라우트를 CSRF 보호에서 제외하세요:

```php
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/refunds', function () {
    // ...
})->middleware('converse.signed');
```

<!-- Pass a number of seconds as a middleware parameter to tighten or extend the timestamp window: -->
타임스탬프 허용 범위를 줄이거나 늘리려면 미들웨어 매개변수로 초 단위의 값을 전달하세요:

```php
->middleware('converse.signed:60');
```

<!-- If the receiving application doesn't use Converse, store the shared secret in a configuration value such as `services.converse.signing_secret` and verify `Converse-Signature` yourself. The header holds `v1=` followed by the HMAC SHA-256 hash of `Converse-Timestamp`, `Converse-Nonce`, and the raw request body joined by periods. Reject requests whose `Converse-Timestamp` is too old: -->
수신 애플리케이션이 Converse를 사용하지 않는 경우, 공유 비밀 키를 `services.converse.signing_secret` 같은 설정 값에 저장하고 `Converse-Signature`을 직접 검증하세요. 이 헤더에는 `v1=` 뒤에 `Converse-Timestamp`, `Converse-Nonce`, 원시 요청 본문을 마침표로 연결한 값의 HMAC SHA-256 해시가 들어 있습니다. `Converse-Timestamp`이 너무 오래된 요청은 거부하세요:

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
`Select` 및 `RadioSelect` 요소도 사용자가 옵션을 선택하면 `Action` 이벤트를 보냅니다. `actionId`은 메뉴의 ID를 반환하고, `value`는 선택한 옵션의 값을 반환합니다:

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
Slack은 `Select`을 드롭다운 메뉴로, `RadioSelect`을 라디오 버튼으로 렌더링합니다. Telegram은 각 옵션을 버튼으로 렌더링하고, Teams는 `Select`를 드롭다운으로, `RadioSelect`을 제출 버튼이 있는 라디오 버튼으로 렌더링하며, GitHub는 옵션을 텍스트로 렌더링합니다.

<a name="link-buttons"></a>
<!-- ### Link Buttons -->
### Link Buttons

<!-- Use `LinkButton` when a button should open a URL directly in the user's browser instead of sending an `Action` event to your bot: -->
버튼이 봇에 `Action` 이벤트를 보내는 대신 사용자의 브라우저에서 URL을 직접 열어야 하는 경우 `LinkButton`을 사용하세요:

```php
use Laravel\Converse\Cards\LinkButton;

LinkButton::make('View the order', 'https://example.com/orders/1042');
```

<a name="raw-platform-payloads"></a>
<!-- ### Raw Platform Payloads -->
### Raw Platform Payloads

<!-- When you need platform-specific formatting beyond what `Card` provides, pass the driver name and raw payload to `withRaw`. Other platforms still render the standard card: -->
`Card`이 제공하는 범위를 넘어서는 플랫폼별 서식이 필요한 경우, 드라이버 이름과 원시 페이로드를 `withRaw`에 전달하세요. 다른 플랫폼은 계속 표준 카드를 렌더링합니다:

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
GitHub의 경우, 댓글의 Markdown을 원시 페이로드의 `body` 키에 넣으세요:

```php
->withRaw('github', ['body' => "> [!TIP]\n> **Version 2.0** has shipped."]);
```

<!-- For Microsoft Teams, pass the Adaptive Card itself as the raw payload: -->
Microsoft Teams에서는 Adaptive Card 자체를 원시 페이로드로 전달합니다:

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
Converse는 메시지를 봇에 전달하기 전에 각 첨부 파일을 다운로드하여 설정된 첨부 파일 디스크에 저장합니다. `$message->attachments()`으로 저장된 파일을 읽으세요:

```php
foreach ($message->attachments() as $attachment) {
    $name = $attachment->name();
    $mimeType = $attachment->mimeType();
    $contents = $attachment->contents();

    $attachment->store('exports/'.$name);
}
```

<!-- By default, Converse accepts up to 5 files per message, up to 10 MB each, restricted to images, PDFs, plain text, and CSV files. Converse verifies each file's MIME type from its contents rather than its filename. Adjust these limits under `attachments` in `config/converse.php`, where `mime_types` accepts wildcards such as `image/*`. The same limits apply to uploads on the [`web` connection](#web-chat), which rejects messages over those limits with a `422` response. -->
기본적으로 Converse는 메시지당 최대 5개의 파일을 허용하며, 각 파일의 크기는 최대 10 MB이고 이미지, PDF, 일반 텍스트, CSV 파일로 제한됩니다. Converse는 파일명이 아닌 내용을 기반으로 각 파일의 MIME 유형을 검증합니다. `config/converse.php`의 `attachments`에서 이러한 제한을 조정하세요. 여기서 `mime_types`는 `image/*` 같은 와일드카드를 허용합니다. 동일한 제한이 [`web` connection](#web-chat)의 업로드에도 적용되며, 제한을 초과하는 메시지는 `422` 응답과 함께 거부됩니다.

<!-- Files that fail these checks aren't stored. Inspect skipped files with `unavailableAttachments` and read why each was rejected with `unavailable`: -->
이 검사를 통과하지 못한 파일은 저장되지 않습니다. `unavailableAttachments`으로 건너뛴 파일을 확인하고 `unavailable`으로 각 파일이 거부된 이유를 확인하세요:

```php
foreach ($message->unavailableAttachments() as $attachment) {
    $message->thread()->send(
        "I skipped {$attachment->name()}: {$attachment->unavailable()}."
    );
}
```

<!-- GitHub doesn't send attachments to bots, so `attachments` always returns an empty collection on GitHub. -->
GitHub는 봇에 첨부 파일을 보내지 않으므로, GitHub에서 `attachments`은 항상 빈 컬렉션을 반환합니다.

<!--
> [!WARNING]
> Because users upload these files, Converse refuses to store them on a public disk. When your queue workers run on separate servers from your web server, use [object storage](#database-and-cache) such as S3 so both processes can access the files.
-->
> [!WARNING]
> 이 파일들은 사용자가 업로드하므로 Converse는 공개 디스크에 저장하는 것을 허용하지 않습니다. 큐 워커가 웹 서버와 별도의 서버에서 실행되는 경우, 두 프로세스 모두 파일에 접근할 수 있도록 S3와 같은 [object storage](#database-and-cache)를 사용하세요.

<!-- To send a file from your bot, pass an `Attachment` instance and an optional caption to `sendAttachment`: -->
봇에서 파일을 보내려면 `Attachment` 인스턴스와 선택적 캡션을 `sendAttachment`에 전달하세요:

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
Converse를 사용하면 애플리케이션의 웹 페이지 안에서도 직접 채팅을 제공할 수 있습니다. 웹 채팅은 `web` 연결에 등록된 봇과 `@laravel/converse-react` 또는 `@laravel/converse-vue`의 `Chat` 컴포넌트를 연결합니다.

<!-- Answering yes to the web chat prompt during `converse:install` scaffolds everything for you: it registers `assistant` on the `web` connection, publishes the web chat migration, publishes a chat page and its components, adds the `/chat` routes, and offers to install and build the frontend package. -->
`converse:install` 실행 중 웹 채팅 설정 질문에 yes로 응답하면 필요한 모든 기본 구성이 생성됩니다. `web` 연결에 `assistant`을 등록하고, 웹 채팅 마이그레이션을 게시하고, 채팅 페이지와 해당 컴포넌트를 게시하고, `/chat` 라우트를 추가하며, 프런트엔드 패키지를 설치하고 빌드할지 묻습니다.

<!-- The installer publishes the chat page to `resources/js/pages` and its components to `resources/js/components/converse`, where you can customize them freely. Re-running `converse:install` never overwrites published files unless you pass `--force`. -->
설치 프로그램은 채팅 페이지를 `resources/js/pages`에, 해당 컴포넌트를 `resources/js/components/converse`에 게시하며, 이 위치에서 자유롭게 사용자 정의할 수 있습니다. `converse:install`을 다시 실행해도 `--force`를 전달하지 않는 한 게시된 파일을 절대 덮어쓰지 않습니다.

<a name="rendering-the-chat"></a>
<!-- ### Rendering the Chat -->
### Rendering the Chat

<!-- To wire up web chat manually, start by publishing and running the web chat migration, which creates the tables that store each web turn and its events: -->
웹 채팅을 수동으로 구성하려면 먼저 웹 채팅 마이그레이션을 게시하고 실행하세요. 이 마이그레이션은 각 웹 대화 턴과 해당 이벤트를 저장하는 테이블을 생성합니다:

```shell
php artisan vendor:publish --tag=converse-web-migrations

php artisan migrate
```

<!-- Next, register your bot on the `web` connection in `routes/bot.php`: -->
다음으로, `routes/bot.php`에서 `web` 연결에 봇을 등록합니다:

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', Assistant::class)
    ->connection('web');
```

<!-- Any agent on the `web` connection must use the AI SDK's `RemembersConversations` trait, because Converse reads the browser's message transcript from the agent's stored conversation. -->
Converse는 에이전트에 저장된 대화에서 브라우저의 메시지 기록을 읽으므로, `web` 연결의 모든 에이전트는 AI SDK의 `RemembersConversations` 트레이트를 사용해야 합니다.

<!-- Handler bots work on the `web` connection too. Every web message arrives as a direct message, and a handler that implements neither `HandlesDirectMessages` nor `HandlesMessages` receives them in `handleMention`. -->
핸들러 봇은 `web` 연결에서도 작동합니다. 모든 웹 메시지는 다이렉트 메시지로 도착하며, `HandlesDirectMessages`와 `HandlesMessages` 중 어느 것도 구현하지 않은 핸들러는 `handleMention`에서 이 메시지를 수신합니다.

<!-- The `web` connection registers routes for sending messages, streaming events, downloading attachments, and cancelling turns. Those routes apply every middleware listed under `middleware` in `config/converse.php`, defaulting to `['web']`. Your [bot middleware](#middleware) runs on web turns as well. -->
`web` 연결은 메시지 전송, 이벤트 스트리밍, 첨부 파일 다운로드, 턴 취소를 위한 라우트를 등록합니다. 이 라우트에는 `config/converse.php`의 `middleware` 아래에 나열된 모든 미들웨어가 적용되며, 기본값은 `['web']`입니다. [bot middleware](#middleware)도 웹 턴에서 실행됩니다.

<!-- Next, pass the chat props to your Inertia page with `Converse::chat`. Those props include the authenticated user's latest thread with the bot and the URLs for the bot's endpoints. Protect the page route with `auth` middleware so a signed-in user owns the chat. Unless you [allow guests](#allowing-guests), calling `Converse::chat` without an authenticated user throws `AuthenticationException` and the bot's routes respond with `401`: -->
다음으로, `Converse::chat`를 사용해 Inertia 페이지에 채팅 props를 전달합니다. 이 props에는 인증된 사용자와 봇 간의 최신 스레드 및 봇 엔드포인트의 URL이 포함됩니다. 로그인한 사용자가 채팅을 소유하도록 `auth` 미들웨어로 페이지 라우트를 보호합니다. [allow guests](#allowing-guests)하지 않는 한, 인증된 사용자 없이 `Converse::chat`를 호출하면 `AuthenticationException`이 발생하고 봇의 라우트는 `401`로 응답합니다:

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
사용하는 프레임워크의 프런트엔드 패키지를 설치합니다:

```shell tab=React
npm install @laravel/converse-react
```

```shell tab=Vue
npm install @laravel/converse-vue
```

<!-- Finally, render the `Chat` component with the `chat` prop from your page. Its render prop or slot exposes the thread's `messages`, a `composer` for the user's draft, and `isAwaitingContent`. Calling `composer.submit` sends and clears the draft, while `composer.clear` empties it without sending. `isAwaitingContent` returns `true` while a reply has started with no content yet, so you can show a "Thinking..." indicator: -->
마지막으로, 페이지의 `chat` prop을 사용해 `Chat` 컴포넌트를 렌더링합니다. 이 컴포넌트의 렌더 prop 또는 슬롯은 스레드의 `messages`, 사용자 초안을 위한 `composer`, 그리고 `isAwaitingContent`을 제공합니다. `composer.submit`를 호출하면 초안을 전송하고 비우며, `composer.clear`는 전송하지 않고 비웁니다. `isAwaitingContent`는 응답이 시작되었지만 아직 내용이 없는 동안 `true`를 반환하므로, "Thinking..." 표시를 보여줄 수 있습니다:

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
각 메시지의 `content` 속성에는 전체 텍스트가 담겨 있습니다. 턴에 도구 호출이나 추론이 포함되어 있으면, 대신 `message.parts`를 렌더링해 각 부분을 도착한 순서대로 표시합니다. `isAwaitingContent`와 달리 `isAwaitingNextPart`는 도구 호출이 끝난 후 모델이 다음 부분을 준비하는 동안에도 `true`를 반환하므로, 응답이 재개될 때까지 각 부분 아래에 "Thinking..." 표시를 계속 보여줄 수 있습니다.

<!-- Tools run by the AI provider itself, such as `WebSearch` or `WebFetch`, appear as a single `provider-tool` part per call. `toolName` holds the tool's name, `state` transitions from `running` to `complete` or `error`, and `data` carries the provider's latest details such as the search query. -->
`WebSearch` 또는 `WebFetch`처럼 AI 프로바이더 자체에서 실행하는 도구는 호출당 하나의 `provider-tool` 파트로 표시됩니다. `toolName`에는 도구 이름이 담기고, `state`는 `running`에서 `complete` 또는 `error`로 전환되며, `data`에는 검색 쿼리와 같은 프로바이더의 최신 세부 정보가 담깁니다.

<!-- Each message's `citations` array lists every cited source once. Each entry provides `title`, `url`, and `host`, such as `laravel.com`, so you can display citations below the reply. -->
각 메시지의 `citations` 배열에는 인용된 모든 출처가 한 번씩 나열됩니다. 각 항목은 `title`, `url`, 그리고 `laravel.com`와 같은 `host`를 제공하므로 응답 아래에 인용 출처를 표시할 수 있습니다.

<!-- To scroll each new prompt to the top of the transcript as the reply streams in, check out [scrolling the transcript](#scrolling-the-transcript). -->
응답이 스트리밍되는 동안 각각의 새 프롬프트를 대화 기록 맨 위로 스크롤하려면 [scrolling the transcript](#scrolling-the-transcript)를 참고하세요.

<!-- The chat's `status` value tracks the current state: `ready`, `submitted`, `streaming`, `resuming`, or `error`. For example, show a status message while `status` is `submitted` or `streaming`: -->
채팅의 `status` 값은 현재 상태를 추적합니다. 상태는 `ready`, `submitted`, `streaming`, `resuming` 또는 `error`입니다. 예를 들어, `status`이 `submitted` 또는 `streaming`인 동안 상태 메시지를 표시할 수 있습니다:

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
턴 도중에 전송된 메시지는 [queued automatically](#sending-messages-from-the-browser)되므로 봇이 응답하는 동안 입력을 비활성화할 필요가 없습니다.

<!-- A message's `id` updates to the persisted database ID once the turn finishes, while `key` stays constant. Always key rendered messages by `message.key` so React or Vue doesn't remount them at the end of a turn. -->
메시지의 `id`는 턴이 끝나면 데이터베이스에 저장된 ID로 업데이트되지만, `key`는 일정하게 유지됩니다. React 또는 Vue가 턴이 끝날 때 메시지를 다시 마운트하지 않도록 렌더링된 메시지의 키에는 항상 `message.key`를 사용하세요.

<!-- Converse streams Markdown to the browser rather than HTML. While a reply is streaming, its Markdown can be temporarily incomplete, such as an unclosed link. Pass `message.content` to `renderStreamingMarkdown`, which escapes unsafe input and returns HTML safe for `dangerouslySetInnerHTML` in React or `v-html` in Vue: -->
Converse는 HTML 대신 Markdown을 브라우저로 스트리밍합니다. 응답이 스트리밍되는 동안 Markdown은 닫히지 않은 링크처럼 일시적으로 불완전할 수 있습니다. `message.content`를 `renderStreamingMarkdown`에 전달하세요. 이 함수는 안전하지 않은 입력을 이스케이프하고 React의 `dangerouslySetInnerHTML` 또는 Vue의 `v-html`에서 안전하게 사용할 수 있는 HTML을 반환합니다:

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
대부분의 AI 채팅 인터페이스처럼 `Chat`는 각각의 새 사용자 프롬프트를 대화 기록 맨 위로 스크롤하고, 그 아래에서 응답이 스트리밍되는 동안 프롬프트를 해당 위치에 고정할 수 있습니다. 사용자는 화면 하단을 따라가는 대신 답변의 첫 줄부터 읽습니다.

<!-- To enable this behavior, attach `composer.container` as the `ref` on your scrollable transcript element, add `promptAttribute` to every user message element, and place an empty element with `composer.spacerStyle` at the end of the transcript. The spacer creates enough room at the bottom for the newest prompt to scroll to the top. -->
이 동작을 활성화하려면 스크롤 가능한 대화 내역 요소의 `ref`로 `composer.container`을 연결하고, 모든 사용자 메시지 요소에 `promptAttribute`를 추가한 다음, 대화 내역 끝에 `composer.spacerStyle`이 적용된 빈 요소를 배치하세요. 이 간격 요소는 최신 프롬프트가 맨 위로 스크롤될 수 있도록 하단에 충분한 공간을 만듭니다.

<!-- Because the transcript container scrolls instead of the page, full-page chats place the scrollable container above the form in a flex column filling the viewport. The chat scaffolded by `converse:install` already uses this layout: -->
페이지 대신 대화 내역 컨테이너가 스크롤되므로, 전체 페이지 채팅에서는 뷰포트를 채우는 세로 방향 flex 컨테이너 안에서 스크롤 가능한 컨테이너를 폼 위에 배치합니다. `converse:install`으로 생성한 채팅에는 이미 이 레이아웃이 사용됩니다:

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
스타터 키트의 앱 레이아웃처럼 헤더를 렌더링하는 레이아웃 안에서는 열이 전체 뷰포트 대신 헤더 아래 공간을 채우도록 크기를 설정하세요.

<!-- By default, `Chat` anchors each new prompt 24 pixels below the top of the scrollable container. Change that offset with `scroll-padding-top` on the scrollable element. Because `Chat` reads the property for each new prompt, the offset can respond to breakpoints: -->
기본적으로 `Chat`은 스크롤 가능한 컨테이너의 상단에서 24픽셀 아래에 새 프롬프트를 고정합니다. 스크롤 가능한 요소의 `scroll-padding-top`로 이 오프셋을 변경하세요. `Chat`은 새 프롬프트마다 이 속성을 읽으므로 오프셋을 중단점에 따라 조정할 수 있습니다:

```tsx tab=React
<div ref={composer.container} className="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

```vue tab=Vue
<div :ref="composer.container" class="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

<!-- You may also pass a pixel number to the `anchorOffset` prop on `Chat`, which overrides the CSS property: -->
`Chat`의 `anchorOffset` prop에 픽셀 단위의 숫자를 전달할 수도 있으며, 이 값은 CSS 속성보다 우선합니다:

```tsx tab=React
<Chat chat={chat} anchorOffset={48}>
```

```vue tab=Vue
<Chat :chat :anchor-offset="48">
```

<!-- Whether you use `scroll-padding-top` or `anchorOffset`, leave at least that much gap between messages so the previous message stays out of view. The `gap-6` utility above matches the default 24-pixel offset. -->
`scroll-padding-top`과 `anchorOffset` 중 어느 것을 사용하든 이전 메시지가 화면에 보이지 않도록 메시지 사이에 최소한 해당 오프셋만큼의 간격을 두세요. 위의 `gap-6` 유틸리티는 기본 24픽셀 오프셋과 일치합니다.

<!-- To disable prompt anchoring altogether, such as in a compact sidebar chat, pass `false` to the `anchorPrompts` prop on `Chat`. -->
작은 사이드바 채팅 등에서 프롬프트 고정 기능을 완전히 비활성화하려면 `Chat`의 `anchorPrompts` prop에 `false`를 전달하세요.

<a name="running-web-turns"></a>
<!-- ### Running Web Turns -->
### Running Web Turns

<!-- The `web` connection is configured in `config/converse.php`: -->
`web` 연결은 `config/converse.php`에서 설정합니다:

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
기본적으로 Converse는 각 웹 턴을 큐에 디스패치하므로 [queue worker](/docs/13.x/queues#running-the-queue-worker)가 실행 중이어야 합니다. 각 턴은 최대 `CONVERSE_TURN_TIMEOUT`초 동안 실행될 수 있으며, 연결별로 `run_timeout`을 사용하여 이 값을 재정의할 수 있습니다.

<!--
> [!WARNING]
> Your queue connection's [`retry_after`](/docs/13.x/queues#job-expiration) value must be greater than this timeout. Otherwise, Converse throws an exception when a user sends a message.
-->
> [!WARNING]
> 큐 연결의 [`retry_after`](/docs/13.x/queues#job-expiration) 값은 이 타임아웃보다 커야 합니다. 그렇지 않으면 사용자가 메시지를 보낼 때 Converse가 예외를 발생시킵니다.

<!-- When your application uses the `sync` queue driver, Converse runs the turn after sending the HTTP response, so no queue worker is required. That doesn't work under `php artisan serve`, because the built-in PHP server can't finish a response early. Locally, use [Laravel Herd](https://herd.laravel.com) instead. The turn timeout isn't enforced for turns running after the response. -->
애플리케이션에서 `sync` 큐 드라이버를 사용하면 Converse는 HTTP 응답을 보낸 후 턴을 실행하므로 큐 워커가 필요하지 않습니다. PHP 내장 서버는 응답을 일찍 완료할 수 없으므로 `php artisan serve`에서는 이 방식이 작동하지 않습니다. 로컬에서는 대신 [Laravel Herd](https://herd.laravel.com)를 사용하세요. 응답 후에 실행되는 턴에는 턴 타임아웃이 적용되지 않습니다.

<a name="streaming-and-polling"></a>
<!-- #### Streaming and Polling -->
#### Streaming and Polling

<!-- By default, the browser reads each turn's events over a server-sent event stream, holding a PHP worker open while the turn runs. To avoid tying up PHP workers during long turns, switch to polling with `CONVERSE_WEB_TRANSPORT`: -->
기본적으로 브라우저는 서버 전송 이벤트 스트림을 통해 각 턴의 이벤트를 읽으며, 턴이 실행되는 동안 PHP 워커를 계속 점유합니다. 긴 턴이 실행되는 동안 PHP 워커가 묶여 있는 것을 방지하려면 `CONVERSE_WEB_TRANSPORT`을 사용하여 폴링으로 전환하세요:

```ini
CONVERSE_WEB_TRANSPORT=poll
```

<!-- With polling, the browser checks for new events every 2 seconds, or every `poll_interval` seconds if configured on the connection, so answers arrive in short chunks instead of token by token. You can also set the transport for a single bot in `routes/bot.php` with `poll` or `stream`, passing an optional interval in seconds: -->
폴링을 사용하면 브라우저는 2초마다, 또는 연결에 설정된 경우 `poll_interval`초마다 새 이벤트를 확인하므로 답변이 토큰 단위가 아닌 짧은 청크 단위로 도착합니다. `routes/bot.php`에서 `poll` 또는 `stream`를 사용하여 개별 봇의 전송 방식도 설정할 수 있으며, 선택적으로 초 단위의 간격을 전달할 수 있습니다:

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('assistant', Assistant::class)
    ->connection('web')
    ->poll(5);
```

<!-- Converse limits each user to following a thread's stream 10 times per minute so one visitor can't tie up workers by repeatedly reopening streams. Polling and catch-up requests aren't rate-limited. To adjust this limit, define the `converse-stream` [rate limiter](/docs/13.x/routing#rate-limiting) in the `boot` method of `AppServiceProvider`: -->
Converse는 한 방문자가 스트림을 반복해서 다시 열어 워커를 점유하지 못하도록 각 사용자가 스레드의 스트림을 구독하는 횟수를 분당 10회로 제한합니다. 폴링 및 누락된 이벤트를 가져오는 요청에는 요청 빈도 제한이 적용되지 않습니다. 이 제한을 조정하려면 `AppServiceProvider`의 `boot` 메서드에서 `converse-stream` [rate limiter](/docs/13.x/routing#rate-limiting)를 정의하세요:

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
제한기는 모든 스트림 요청에서 실행되므로, `follow`가 `false`인 누락된 이벤트를 가져오는 요청에는 `Limit::none()`을 반환하세요.

<a name="limiting-turns"></a>
<!-- #### Limiting Turns -->
#### Limiting Turns

<!-- Because every turn can call your AI provider, Converse limits each user to 10 turns per minute per bot across all of their threads. Because a [guest](#allowing-guests) could start a new session to reset their per-session counter, Converse also caps all guests sharing an IP address at 30 turns per minute per bot. Rejected requests, such as duplicates or messages sent while a thread is locked, don't count against this limit. To customize the limit, define the `converse-send` [rate limiter](/docs/13.x/routing#rate-limiting) in the `boot` method of `AppServiceProvider`: -->
모든 턴에서 AI 프로바이더를 호출할 수 있으므로 Converse는 각 사용자의 모든 스레드에 걸쳐 봇당 분당 10턴으로 제한합니다. [guest](#allowing-guests)는 새 세션을 시작하여 세션별 카운터를 초기화할 수 있으므로 Converse는 동일한 IP 주소를 공유하는 모든 게스트의 합계도 봇당 분당 30턴으로 제한합니다. 중복 요청이나 스레드가 잠긴 동안 전송된 메시지처럼 거부된 요청은 이 제한에 포함되지 않습니다. 제한을 사용자 지정하려면 `AppServiceProvider`의 `boot` 메서드에서 `converse-send` [rate limiter](/docs/13.x/routing#rate-limiting)를 정의하세요:

```php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

RateLimiter::for('converse-send', function (Request $request) {
    return Limit::perMinute(30)->by(($request->user()?->id ?: $request->ip()).'|'.$request->route('bot'));
});
```

<!-- Keying the limit by user and bot gives each bot a separate quota. If your `web` connection uses a custom [`guard`](#identifying-web-users), read the user from that guard, such as `$request->user('admin')`. Return `Limit::none()` to disable turn rate limiting. Because Converse checks the limit before a turn produces a response, `converse-send` doesn't support `after` limits. -->
사용자와 봇을 기준으로 제한 키를 지정하면 각 봇에 별도의 할당량이 부여됩니다. `web` 연결에서 사용자 지정 [`guard`](#identifying-web-users)를 사용하는 경우, `$request->user('admin')`와 같이 해당 가드에서 사용자를 가져오세요. 턴 속도 제한을 비활성화하려면 `Limit::none()`을 반환하세요. Converse는 턴이 응답을 생성하기 전에 제한을 확인하므로, `converse-send`는 `after` 제한을 지원하지 않습니다.

<!-- You may also return multiple limits together. For example, combine a per-minute limit to stop bursts with a daily limit to cap per-user AI spend: -->
여러 제한을 함께 반환할 수도 있습니다. 예를 들어, 요청 폭주를 막는 분당 제한과 사용자별 AI 지출의 상한을 설정하는 일일 제한을 결합할 수 있습니다:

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
사용자가 제한을 초과하면 Converse는 `429`으로 응답합니다. 채팅은 [`errorCode`](#handling-errors)를 `rate_limited`로 설정하고 `error`에 대기해야 하는 초 수를 채웁니다. `Chat`는 해당 메시지를 대기 중에 전송된 메시지와 함께 자동으로 큐에 다시 넣은 다음, 대기 시간이 끝나면 전송합니다. `waitingUntil`는 종료 타임스탬프를 에포크 기준 밀리초 단위로 저장하고, `waitingSeconds`는 매초 감소하므로 실시간 카운트다운을 표시할 수 있습니다:

```tsx tab=React
{waitingSeconds !== null && <p>Sending again in {waitingSeconds}s.</p>}
```

```vue tab=Vue
<p v-if="waitingSeconds !== null">Sending again in {{ waitingSeconds }}s.</p>
```

<!-- Converse also caps each user at 3 concurrent running turns per bot across all of their threads, responding with `429` and the `concurrent_turn_limit` error code beyond that cap. Change the cap with `concurrent_turns` on your `web` connection in `config/converse.php`: -->
Converse는 또한 각 사용자가 자신의 모든 스레드에 걸쳐 봇별로 동시에 실행할 수 있는 턴을 3개로 제한하며, 이 상한을 초과하면 `429` 및 `concurrent_turn_limit` 오류 코드로 응답합니다. `config/converse.php`의 `web` 연결에서 `concurrent_turns`으로 상한을 변경하세요:

```php
'web' => [
    'driver' => 'web',
    // ...
    'concurrent_turns' => 5,
],
```

<!-- Set `concurrent_turns` to `0` to allow unlimited concurrent turns. Don't add Laravel's `throttle` middleware to the `web` connection's `middleware` array, because it would also throttle stream, cancellation, and file download requests. -->
동시 턴을 무제한으로 허용하려면 `concurrent_turns`를 `0`로 설정하세요. Laravel의 `throttle` 미들웨어를 `web` 연결의 `middleware` 배열에 추가하지 마세요. 스트림, 취소 및 파일 다운로드 요청까지 제한하기 때문입니다.

<a name="paginating-messages"></a>
<!-- ### Paginating Messages -->
### Paginating Messages

<!-- In an [Inertia](https://inertiajs.com) application, `Converse::chat` loads the newest 50 messages as an Inertia scroll prop. Change the page size with `perPage`: -->
[Inertia](https://inertiajs.com) 애플리케이션에서 `Converse::chat`는 최신 메시지 50개를 Inertia 스크롤 prop으로 로드합니다. `perPage`으로 페이지 크기를 변경하세요:

```php
'chat' => Converse::chat('assistant')->perPage(20),
```

<!-- To load older messages as the user scrolls up, spread `infiniteScrollProps` onto Inertia's `InfiniteScroll` component, wrapping only the messages inside it: -->
사용자가 위로 스크롤할 때 이전 메시지를 로드하려면, Inertia의 `InfiniteScroll` 컴포넌트에 `infiniteScrollProps`를 펼쳐 전달하고 그 안에는 메시지만 감싸세요:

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
Inertia 외부에서는 `infiniteScrollProps`가 `null`이며 채팅 props에는 최신 메시지 페이지만 포함됩니다. `Converse::chat`가 반환하는 `ChatProps` 객체는 `Arrayable` 및 `Jsonable`를 구현하므로, Blade 뷰에 전달하거나 라우트에서 JSON으로 반환할 수도 있습니다.

<a name="starting-new-threads"></a>
<!-- ### Starting New Threads -->
### Starting New Threads

<!-- Pass `new: true` to `Converse::chat` to start a fresh thread instead of resuming the user's latest one. To build a "New conversation" button, add a POST route that flashes `new_conversation` to the session and redirects back to the chat, then forward that session flag to `Converse::chat`: -->
사용자의 가장 최근 스레드를 재개하는 대신 새 스레드를 시작하려면 `Converse::chat`에 `new: true`을 전달하세요. "새 대화" 버튼을 만들려면 세션에 `new_conversation`을 플래시 데이터로 저장하고 채팅으로 다시 리디렉션하는 POST 라우트를 추가한 다음, 해당 세션 플래그를 `Converse::chat`에 전달하세요:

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
플래시 데이터로 저장한 값은 한 번의 요청 동안만 유지되므로, 리디렉션하면 새 스레드가 하나 열립니다. 사용자가 해당 스레드에서 메시지를 보낸 후 페이지를 새로고침하면 그 새 스레드가 재개됩니다.

<!-- On Inertia pages, wrap the button in Inertia's `Form` component and reset `chat.messages` on submission. Otherwise, `InfiniteScroll` retains its scroll state across same-page visits and shows older messages from the previous thread: -->
Inertia 페이지에서는 버튼을 Inertia의 `Form` 컴포넌트로 감싸고 제출 시 `chat.messages`을 초기화하세요. 그렇지 않으면 `InfiniteScroll`이 같은 페이지를 다시 방문할 때도 스크롤 상태를 유지하여 이전 스레드의 오래된 메시지를 표시합니다:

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
`composer`을 사용하는 것 외에도 채팅의 `send` 함수를 사용해 프로그래밍 방식으로 메시지를 보낼 수 있습니다. 기본적으로 턴이 실행 중일 때 보낸 메시지는 해당 턴이 끝날 때까지 브라우저에서 대기합니다. `queued`은 이러한 대기 중인 메시지를 제공하며, 이 메시지들은 브라우저 메모리에만 존재하므로 페이지를 새로고침하면 삭제됩니다.

<!-- Control how mid-turn messages behave with the `queue` prop on `Chat`: -->
`Chat`의 `queue` prop으로 턴 진행 중에 보낸 메시지의 처리 방식을 제어하세요:

<div class="content-list" markdown="1">

<!--
- `queue`: Hold the message until the current turn finishes. This is the default.
- `drop`: Discard the message.
- `interrupt`: Stop the current turn and send the new message.
-->
- `queue`: 현재 턴이 끝날 때까지 메시지를 보류합니다. 기본값입니다.
- `drop`: 메시지를 버립니다.
- `interrupt`: 현재 턴을 중단하고 새 메시지를 보냅니다.

</div>

<!-- For example, to interrupt an in-progress reply whenever the user sends a new message: -->
예를 들어, 사용자가 새 메시지를 보낼 때마다 진행 중인 응답을 중단하려면:

```tsx tab=React
<Chat chat={chat} queue="interrupt">
```

```vue tab=Vue
<Chat :chat queue="interrupt">
```

<!-- `send` resolves to `false` when a message is dropped. Interrupted turns stop at the next streamed event, though your AI provider still bills for tokens already generated. -->
메시지가 버려지면 `send`은 `false`로 이행됩니다. 중단된 턴은 다음 스트리밍 이벤트에서 멈추지만, AI 제공업체는 이미 생성된 토큰에 대해 계속 요금을 청구합니다.

<!-- To let users stop a reply manually, call `cancel`. Any partial answer already streamed stays visible on screen. -->
사용자가 응답을 수동으로 중지할 수 있게 하려면 `cancel`을 호출하세요. 이미 스트리밍된 부분 답변은 화면에 그대로 표시됩니다.

<!-- A web chat reads updates from the server only while a turn is running, so messages sent from another browser tab or device normally appear on the next send or reload. To pull updates sooner, call `sync` through a ref on `Chat`, such as when a [broadcast event](/docs/13.x/broadcasting) arrives: -->
웹 채팅은 턴이 진행 중일 때만 서버에서 업데이트를 읽으므로, 다른 브라우저 탭이나 기기에서 보낸 메시지는 일반적으로 다음 메시지를 보내거나 새로고침할 때 표시됩니다. 업데이트를 더 빨리 가져오려면 [broadcast event](/docs/13.x/broadcasting)가 도착했을 때처럼 `Chat`의 ref를 통해 `sync`를 호출하세요:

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
Converse는 턴이 시작되고 완료될 때 `WebTurnAccepted`와 `WebTurnFinished`를 디스패치합니다. 두 이벤트 모두 `thread`와 `owner`를 제공하므로, 소유자의 비공개 채널에 페이로드 없이 가벼운 알림을 브로드캐스트할 수 있습니다. `sync`가 스레드 스트림에서 새 이벤트를 직접 가져오기 때문입니다:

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
페이지에서 Laravel Echo로 `.ChatUpdated`를 수신하고 `onThreadChanged`를 호출하세요. `$event->owner()`는 게스트에 대해 `null`을 반환하므로, 이 예제는 로그인한 사용자에게만 브로드캐스트합니다.

<!-- On `WebTurnAccepted`, `isFirstTurn()` returns `true` for the first message in a brand-new thread, which is useful when you want to refresh a sidebar list of conversations. -->
`WebTurnAccepted`에서 `isFirstTurn()`는 새로 생성된 스레드의 첫 번째 메시지에 대해 `true`를 반환하므로, 사이드바의 대화 목록을 새로고침하려 할 때 유용합니다.

<a name="sending-files-from-the-browser"></a>
<!-- ### Sending Files From the Browser -->
### Sending Files From the Browser

<!-- The composer can attach files alongside a message draft. Call `composer.addFiles` when the user picks or pastes files, `composer.removeFile` to detach one, and read `composer.files` to render the pending attachments. Submitting the composer sends the attached files with the draft: -->
작성기는 메시지 초안에 파일을 첨부할 수 있습니다. 사용자가 파일을 선택하거나 붙여넣을 때 `composer.addFiles`를 호출하고, 파일 하나의 첨부를 해제하려면 `composer.removeFile`를 호출하며, 전송 대기 중인 첨부 파일을 렌더링하려면 `composer.files`를 읽으세요. 작성기를 제출하면 첨부된 파일이 초안과 함께 전송됩니다:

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
선택할 때마다 파일 입력을 비우면 사용자가 같은 파일을 다시 선택할 수 있습니다.

<!-- `composer.accept` provides the allowed MIME types for the file input's `accept` attribute. The composer also validates files against your [attachment limits](#attachments) as they're added so invalid files are caught before upload, listing rejected files and their reasons in `composer.rejectedFiles`: -->
`composer.accept`는 파일 입력의 `accept` 속성에 사용할 허용 MIME 유형을 제공합니다. 작성기는 파일이 추가될 때 [attachment limits](#attachments)에 따라 파일의 유효성을 검사하여 업로드 전에 유효하지 않은 파일을 감지하고, 거부된 파일과 그 사유를 `composer.rejectedFiles`에 나열합니다:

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
브라우저는 파일 이름만으로 MIME 유형을 추론하므로, 작성기는 텍스트 파일과 MIME 유형이 보고되지 않은 파일을 서버로 전송하도록 허용하며, 서버에서 Converse가 파일 내용을 검사합니다.

<!-- You may also pass files directly to `send`, and a message may contain files with no text: -->
파일을 `send`에 직접 전달할 수도 있으며, 메시지에 텍스트 없이 파일만 포함할 수도 있습니다:

```ts
send("Here is the receipt.", { files: [file] });
```

<!-- Attached files appear immediately on the user's message as `file` parts. Their `url` property holds a browser object URL for newly sent files and a signed download URL for stored files. Signed URLs are accessible only to the thread's owner and expire after one day by default, or after `url_ttl` seconds in the `attachments` array of `config/converse.php`. Browsers display images, audio, and video inline and download other file types. -->
첨부된 파일은 사용자의 메시지에 `file` 부분으로 즉시 표시됩니다. 해당 파일의 `url` 속성에는 새로 전송한 파일의 경우 브라우저 객체 URL이, 저장된 파일의 경우 서명된 다운로드 URL이 들어 있습니다. 서명된 URL은 스레드 소유자만 액세스할 수 있으며 기본적으로 하루 후에 만료되거나, `config/converse.php`의 `attachments` 배열에 있는 `url_ttl`초 후에 만료됩니다. 브라우저는 이미지, 오디오, 비디오를 인라인으로 표시하고 다른 유형의 파일은 다운로드합니다.

<!-- Converse saves browser uploads to your attachment disk alongside [attachments from other platforms](#attachments). Handlers read them via `$message->attachments()`, and [agents](#ai-agents) receive them as prompt attachments. Because your queue worker writes each file while your web server serves it back to the browser, configure [object storage](#database-and-cache) such as S3 when they run on separate servers. -->
Converse는 브라우저에서 업로드한 파일을 [attachments from other platforms](#attachments)과 함께 첨부 파일 디스크에 저장합니다. 핸들러는 `$message->attachments()`를 통해 파일을 읽고, [agents](#ai-agents)는 이를 프롬프트 첨부 파일로 받습니다. 큐 워커가 각 파일을 쓰고 웹 서버가 이를 브라우저에 제공하므로, 둘이 별도의 서버에서 실행되는 경우 S3와 같은 [object storage](#database-and-cache)를 구성하세요.

<!-- The server enforces your [attachment limits](#attachments) as well, rejecting invalid uploads with a `422` response. `validationErrors` lists per-file errors under `files.0`, `files.1`, and so on, and whole-upload errors such as exceeding the file count under `files`. Because only regular messages may carry files, attaching files to an [approval response](#approving-tools-in-the-browser) or slash command fails validation with a `422` response too. -->
서버도 [attachment limits](#attachments)을 적용하여 유효하지 않은 업로드를 `422` 응답으로 거부합니다. `validationErrors`는 파일별 오류를 `files.0`, `files.1` 등의 항목 아래에 나열하고, 파일 개수 초과와 같은 전체 업로드 오류를 `files` 아래에 나열합니다. 일반 메시지에만 파일을 포함할 수 있으므로, [approval response](#approving-tools-in-the-browser)이나 슬래시 명령에 파일을 첨부하는 경우에도 유효성 검사에 실패하여 `422` 응답이 반환됩니다.

<!-- The browser submits messages with files as multipart requests. PHP drops files larger than `upload_max_filesize`, while PHP's `post_max_size` and your web server's body limit, such as Nginx's `client_max_body_size`, reject oversized requests with `413`. Make sure those server limits are at least as large as the maximum file and message size you allow in `config/converse.php`. -->
브라우저는 파일이 포함된 메시지를 멀티파트 요청으로 제출합니다. PHP는 `upload_max_filesize`보다 큰 파일을 버리며, PHP의 `post_max_size`과 Nginx의 `client_max_body_size` 같은 웹 서버의 본문 크기 제한은 크기가 초과된 요청을 `413`으로 거부합니다. 이러한 서버 제한이 `config/converse.php`에서 허용하는 최대 파일 및 메시지 크기 이상인지 확인하세요.

<a name="approving-tools-in-the-browser"></a>
<!-- ### Approving Tools in the Browser -->
### Approving Tools in the Browser

<!-- When an agent pauses for [tool approval](#tool-approvals), its message status becomes `awaiting_approval` and `message.approvals` lists every waiting tool call. Render the pending approvals on that message and wire **Approve** and **Reject** buttons to `approve` and `reject`: -->
에이전트가 [tool approval](#tool-approvals)을 위해 일시 중지하면 메시지 상태가 `awaiting_approval`이 되고, `message.approvals`에 대기 중인 모든 도구 호출이 나열됩니다. 해당 메시지에 대기 중인 승인 요청을 렌더링하고 **승인** 및 **거부** 버튼을 `approve` 및 `reject`에 연결하세요:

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
핸들러 봇은 도구 승인을 위해 일시 중지하는 일이 없으므로, 핸들러 봇의 `can.approve`는 `false`입니다.

<!-- The chat's `pendingApprovals` value also exposes the approvals on the newest awaiting message, so you can render an approval prompt outside the transcript, such as above the message form. -->
채팅의 `pendingApprovals` 값은 가장 최근의 대기 중인 메시지에 있는 승인 요청도 제공하므로, 메시지 양식 위와 같이 대화 기록 바깥에 승인 프롬프트를 표시할 수 있습니다.

<!-- When a turn pauses on multiple tool calls at once, `approve` and `reject` collect each decision in `decisions` keyed by approval ID and send all decisions together once every tool call has an answer. Use `decisions` to show which items the user has already answered: -->
한 턴이 여러 도구 호출에서 동시에 일시 중지되면, `approve` 및 `reject`는 승인 ID를 키로 사용하여 각 결정을 `decisions`에 모으고 모든 도구 호출에 대한 응답이 준비되면 모든 결정을 함께 전송합니다. `decisions`를 사용하여 사용자가 이미 응답한 항목을 표시하세요:

```tsx tab=React
{decisions[approval.id] && <p>Waiting for the other approvals...</p>}
```

```vue tab=Vue
<p v-if="decisions[approval.id]">Waiting for the other approvals...</p>
```

<!-- To submit every decision in a single call, pass a map of approval IDs to `respond`: -->
모든 결정을 한 번의 호출로 제출하려면 승인 ID 맵을 `respond`에 전달하세요:

```ts
await respond({
    "call-1": { action: "approve" },
    "call-2": { action: "reject" },
});
```

<!-- Converse dispatches `WebApprovalRequested` when a web turn pauses for approval and `WebApprovalResolved` when the browser submits its decisions. Both events expose `thread` and `approvals`, and `WebApprovalResolved` provides `decisionFor` to inspect the decision for a specific approval. -->
Converse는 웹 턴이 승인을 위해 일시 중지되면 `WebApprovalRequested`를 디스패치하고, 브라우저가 결정을 제출하면 `WebApprovalResolved`를 디스패치합니다. 두 이벤트 모두 `thread` 및 `approvals`를 제공하며, `WebApprovalResolved`는 특정 승인에 대한 결정을 확인할 수 있도록 `decisionFor`를 제공합니다.

<a name="reacting-to-the-chat"></a>
<!-- ### Reacting to the Chat -->
### Reacting to the Chat

<!-- The `onToolResult` callback on `Chat` fires as soon as a tool call returns its result. When an agent's tool modifies application data, use `onToolResult` to refresh the affected Inertia props: -->
`Chat`의 `onToolResult` 콜백은 도구 호출이 결과를 반환하는 즉시 실행됩니다. 에이전트의 도구가 애플리케이션 데이터를 수정하면 `onToolResult`를 사용하여 영향을 받는 Inertia props를 새로 고치세요:

```tsx tab=React
<Chat chat={chat} onToolResult={() => router.reload({ only: ["todos"] })}>
```

```vue tab=Vue
<Chat :chat :on-tool-result="() => router.reload({ only: ['todos'] })">
```

<!-- The callback receives the tool call part with `toolName`, `input`, `output`, `errorText`, and `state`, which is `complete`, `error`, or `denied`. For tools that require [approval](#approving-tools-in-the-browser), `onToolResult` runs after the user resolves the approval. -->
콜백은 `toolName`, `input`, `output`, `errorText` 및 `state`를 포함하는 도구 호출 부분을 받으며, 마지막 항목의 값은 `complete`, `error` 또는 `denied`입니다. [approval](#approving-tools-in-the-browser)이 필요한 도구의 경우, 사용자가 승인 여부를 결정한 후 `onToolResult`가 실행됩니다.

<!-- The `onFinish` callback receives the bot's message at the end of each turn. Because pausing for approval also ends the current turn, `message.status` may be `awaiting_approval`: -->
`onFinish` 콜백은 각 턴이 끝날 때 봇의 메시지를 받습니다. 승인을 위한 일시 중지도 현재 턴을 종료하므로, `message.status`는 `awaiting_approval`일 수 있습니다:

```tsx tab=React
<Chat chat={chat} onFinish={(message) => console.log(message.content)}>
```

```vue tab=Vue
<Chat :chat :on-finish="(message) => console.log(message.content)">
```

<!-- Both callbacks also fire for turns sent from another tab or device once the chat reads them, such as after calling [`sync`](#sending-messages-from-the-browser). If a tab reconnects after those events were [pruned](#pruning-threads), the chat catches up from the stored transcript without invoking either callback. -->
두 콜백은 다른 탭이나 기기에서 전송된 턴에 대해서도 [`sync`](#sending-messages-from-the-browser) 호출 후와 같이 채팅이 해당 턴을 읽으면 실행됩니다. 해당 이벤트가 [pruned](#pruning-threads)된 후 탭이 다시 연결되면, 채팅은 두 콜백을 호출하지 않고 저장된 대화 기록을 통해 최신 상태를 반영합니다.

<!-- For lower-level integrations, `onEvent` receives every raw AG-UI event as it streams in. -->
더 낮은 수준의 통합을 위해 `onEvent`는 스트리밍되는 모든 원시 AG-UI 이벤트를 수신합니다.

<a name="handling-errors"></a>
<!-- ### Handling Errors -->
### Handling Errors

<!-- When a request fails, the user's message stays on screen and `error` holds the error message. Call `retry` to resend the failed request or `clearError` to dismiss it. Because handler bots don't replay failed turns, check `can.retry` before rendering a retry button: -->
요청이 실패하면 사용자의 메시지는 화면에 그대로 남고 `error`에 오류 메시지가 저장됩니다. 실패한 요청을 다시 보내려면 `retry`을 호출하고, 오류를 닫으려면 `clearError`를 호출하세요. 핸들러 봇은 실패한 턴을 다시 실행하지 않으므로 재시도 버튼을 렌더링하기 전에 `can.retry`을 확인하세요:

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
`error`와 함께 제공되는 `errorCode`은 사용자가 더 이상 대기 중이 아닌 승인 요청에 응답했을 때 `approval_mismatch`와 같은 기계 판독 가능한 코드를 제공합니다. 업로드가 [attachment limits](#attachments)을 초과하는 등의 이유로 서버가 `422`으로 요청을 거부하면, `validationErrors`에 필드 이름을 키로 하는 오류가 저장됩니다. `clearError`을 호출하면 세 값이 모두 초기화됩니다.

<!-- To run side effects whenever a request fails, pass an `onError` callback to `Chat`: -->
요청이 실패할 때마다 부수 효과를 실행하려면 `Chat`에 `onError` 콜백을 전달하세요:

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
기본적으로 Converse는 각 웹 채팅을 애플리케이션의 기본 인증 가드로 로그인한 사용자와 연결합니다. 관리자 패널 가드와 같은 다른 가드를 사용하려면 `config/converse.php`의 `web` 연결에 `guard`를 설정하고, `auth:admin`과 같은 해당 가드에 맞는 미들웨어로 채팅 페이지 라우트를 보호하세요:

```php
'guard' => 'admin',
```

<!-- If a web chat should be scoped to something other than the `User` model, such as a `TeamMember`, register a closure with `Converse::resolveUsersUsing` in the `boot` method of `AppServiceProvider`. The closure receives the incoming `Request` and the web connection's name: -->
웹 채팅의 범위를 `User` 모델 대신 `TeamMember`과 같은 다른 대상으로 지정해야 한다면, `AppServiceProvider`의 `boot` 메서드에서 `Converse::resolveUsersUsing`로 클로저를 등록하세요. 이 클로저는 들어오는 `Request`와 웹 연결의 이름을 전달받습니다:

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
리졸버는 Eloquent 모델이나 `id` 속성이 있는 객체를 반환해야 하며, 현재 요청이 해당 참가자로 채팅할 권한을 가진 경우에만 그 참가자를 반환해야 합니다. 리졸버가 등록되면 Converse는 연결의 `guard` 옵션을 무시하므로, 클로저 안에서 `$request->user('admin')`와 같이 필요한 가드에서 사용자를 가져오세요.

<!-- Your resolver also runs during [terminal chat](#chatting-from-the-terminal) with `--user`. In that case, Converse passes the terminal connection name and a request whose `user` method returns the user loaded from that guard. -->
`--user`을 사용하는 [terminal chat](#chatting-from-the-terminal) 중에도 리졸버가 실행됩니다. 이 경우 Converse는 터미널 연결 이름과, `user` 메서드가 해당 가드에서 불러온 사용자를 반환하는 요청을 전달합니다.

<!-- On the `web` connection, every bot event's `user` method returns a `Laravel\Converse\User` built from the resolved model's key and `name` attribute. To customize those fields, define `toConverseUser` on your `User` model or on the model returned by your resolver: -->
`web` 연결에서는 모든 봇 이벤트의 `user` 메서드가 리졸버로 확인한 모델의 키와 `name` 속성으로 생성한 `Laravel\Converse\User`를 반환합니다. 이 필드들을 사용자 지정하려면 `User` 모델이나 리졸버가 반환하는 모델에 `toConverseUser`를 정의하세요:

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
기본적으로 Converse는 로그인하지 않은 방문자의 웹 채팅 요청을 차단합니다. `web` 연결에서 게스트를 허용하려면 `config/converse.php`에서 `guests`를 `true`로 설정하거나 `.env`에서 `CONVERSE_WEB_GUESTS=true`를 설정하세요:

```php
'guests' => true,
```

<!-- Because guest chats run your agent for any visitor, Converse automatically applies the [`converse-send` rate limiter](#limiting-turns) at 10 turns per minute per session and 30 turns per minute per IP address. You can tighten those limits in `converse-send` or lower `concurrent_turns` on the connection. -->
게스트 채팅은 모든 방문자에 대해 에이전트를 실행하므로, Converse는 세션당 분당 10턴, IP 주소당 분당 30턴으로 [`converse-send` rate limiter](#limiting-turns)를 자동 적용합니다. `converse-send`에서 이 제한을 강화하거나 연결의 `concurrent_turns` 값을 낮출 수 있습니다.

<!-- Remove `auth` and `verified` middleware from your chat page route so guests can load the page. Converse scopes each guest's threads to their session, and every bot event's `user` method returns an anonymous user. -->
게스트가 페이지를 불러올 수 있도록 채팅 페이지 라우트에서 `auth` 및 `verified` 미들웨어를 제거하세요. Converse는 각 게스트의 스레드 범위를 해당 게스트의 세션으로 제한하며, 모든 봇 이벤트의 `user` 메서드는 익명 사용자를 반환합니다.

<!-- To allow guests for a single bot without opening the whole connection, call `allowGuests` in `routes/bot.php`. This takes precedence over the connection's `guests` option: -->
연결 전체를 개방하지 않고 단일 봇에 대해서만 게스트를 허용하려면 `routes/bot.php`에서 `allowGuests`를 호출하세요. 이 설정은 연결의 `guests` 옵션보다 우선합니다:

```php
use App\Ai\Agents\SalesAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('sales', SalesAgent::class)
    ->connection('web')
    ->allowGuests();
```

<!-- Pass `false` to block guests on a specific bot even when the connection allows them: -->
연결에서 게스트를 허용하더라도 특정 봇에서는 게스트를 차단하려면 `false`를 전달하세요:

```php
use App\Ai\Agents\BillingAgent;
use Laravel\Converse\Facades\Converse;

Converse::agent('billing', BillingAgent::class)
    ->connection('web')
    ->allowGuests(false);
```

<!-- Because each web connection registers separate routes and options, you can also define a dedicated `guest` connection with tighter limits, such as fewer concurrent turns, while signed-in users stay on `web`: -->
각 웹 연결은 별도의 라우트와 옵션을 등록하므로, 로그인한 사용자는 `web`에 그대로 두고 동시 턴 수를 줄이는 등 더 엄격한 제한을 적용한 전용 `guest` 연결을 정의할 수도 있습니다:

```php
'guest' => [
    'driver' => 'web',
    'middleware' => ['web'],
    'guests' => true,
    'concurrent_turns' => 1,
],
```

<!-- Register your bot on both connections in `routes/bot.php`, and pass `connection: 'guest'` to `Converse::chat` on public pages: -->
`routes/bot.php`에서 두 연결 모두에 봇을 등록하고, 공개 페이지에서는 `Converse::chat`에 `connection: 'guest'`를 전달하세요:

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
웹 채팅을 렌더링할 때는 `Chat` 컴포넌트를 사용하는 것이 권장됩니다. 내부적으로는 React의 `useChat` 훅과 Vue의 컴포저블을 감싸며, 이들은 마크업을 렌더링하지 않고 동일한 채팅 상태와 액션을 제공합니다. 컴포넌트 구조를 완전히 제어하고 싶다면 `useChat`를 직접 호출하고 작성기와 [transcript scrolling](#scrolling-the-transcript)을 직접 연결하세요:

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
Vue에서는 채팅 페이로드를 게터로 전달하여 Inertia 부분 새로고침과 이전 메시지 페이지가 대화 내역을 반응형으로 업데이트하도록 하세요. `useChat`에서 허용하는 모든 옵션을 살펴보려면 [React package README](https://github.com/laravel/converse/tree/1.x/packages/react#readme) 또는 [Vue package README](https://github.com/laravel/converse/tree/1.x/packages/vue#readme)을 확인하세요.

<a name="custom-drivers"></a>
<!-- ## Custom Drivers -->
## Custom Drivers

<!-- To integrate another chat platform, register a custom driver with `Converse::extend` in the `boot` method of `AppServiceProvider`: -->
다른 채팅 플랫폼을 통합하려면 `AppServiceProvider`의 `boot` 메서드에서 `Converse::extend`으로 사용자 정의 드라이버를 등록하세요:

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
그런 다음 `config/converse.php`에서 해당 드라이버를 사용하는 연결을 구성하세요:

```php
'connections' => [
    'discord' => [
        'driver' => 'discord',
        'bot_token' => env('DISCORD_BOT_TOKEN'),
    ],
],
```

<!-- Extend `Laravel\Converse\Drivers\Driver` and implement `events`, which turns an incoming webhook payload into bot events, and `sendMessage`. To accept webhooks, also implement `ReceivesWebhooks` and verify request authenticity in `verify`: -->
`Laravel\Converse\Drivers\Driver`을 확장하고, 수신 웹훅 페이로드를 봇 이벤트로 변환하는 `events`과 `sendMessage`를 구현하세요. 웹훅을 수신하려면 `ReceivesWebhooks`도 구현하고 `verify`에서 요청의 진위를 검증하세요:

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
드라이버의 연결 설정은 `$this->config`에서 사용할 수 있습니다.

<!-- In `events`, yield one bot event per incoming message. Attach the platform's message ID with `withId` and event ID with `withEventId` so Converse can deduplicate repeated webhooks, and pass `isSelf: true` on `User` for messages sent by the bot itself so Converse ignores them: -->
`events`에서 수신 메시지마다 봇 이벤트 하나를 yield하세요. Converse가 반복되는 웹훅의 중복을 제거할 수 있도록 `withId`으로 플랫폼의 메시지 ID를, `withEventId`로 이벤트 ID를 첨부하세요. 봇 자체가 보낸 메시지는 Converse가 무시하도록 `User`에 `isSelf: true`을 전달하세요:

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
플랫폼에서 지원하는 각 기능에 대해 `Laravel\Converse\Contracts\Drivers`의 해당 인터페이스를 구현하세요. 각 인터페이스는 대응하는 [capability](#capabilities)을 활성화합니다. 예를 들어 `SupportsEditMessages`는 `Capability::EditMessage`을 활성화합니다. 두 가지 추가 인터페이스는 웹훅과 에이전트의 동작을 사용자 정의합니다:

<div class="content-list" markdown="1">

<!--
- `SupportsCreateInlineResponses`: Return an immediate HTTP response from `createInlineResponse` for webhooks that require one, such as a platform verification challenge.
- `SuppliesAgentHistory`: Tell Converse that agents already receive their message history elsewhere, such as from stored conversations, so Converse doesn't register the `ListMessages` tool.
-->
- `SupportsCreateInlineResponses`: 플랫폼 검증 챌린지처럼 즉각적인 HTTP 응답이 필요한 웹훅에 대해 `createInlineResponse`에서 해당 응답을 반환합니다.
- `SuppliesAgentHistory`: 에이전트가 저장된 대화 등 다른 곳에서 이미 메시지 기록을 받는다는 사실을 Converse에 알려, Converse가 `ListMessages` 도구를 등록하지 않도록 합니다.

</div>

<!-- You may also implement `ProvidesSetup` so `php artisan converse:setup` can configure your platform interactively. Its `setup` method receives a `Laravel\Converse\Setup` helper and can use [Laravel Prompts](/docs/13.x/prompts) to collect credentials: -->
`php artisan converse:setup`가 대화형으로 플랫폼을 구성할 수 있도록 `ProvidesSetup`도 구현할 수 있습니다. 이 인터페이스의 `setup` 메서드는 `Laravel\Converse\Setup` 헬퍼를 받으며, [Laravel Prompts](/docs/13.x/prompts)를 사용하여 자격 증명을 수집할 수 있습니다:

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
`$setup->webhookUrl()`는 애플리케이션의 공개 URL을 입력하라는 메시지를 표시하고 봇의 웹훅 URL을 반환합니다. `$setup->webhookSecret()`는 구성된 비밀 값을 반환하거나 새로운 무작위 비밀 값을 생성합니다. `$setup->writeEnvironment()`는 연결과 키 이름을 사용하여 변경된 각 값을 `DISCORD_BOT_TOKEN`와 같은 이름으로 `.env`에 기록하고 런타임 구성 배열을 업데이트하지만, 현재 드라이버 인스턴스는 원래의 `$this->config`를 유지합니다.

<a name="pruning-threads"></a>
<!-- ## Pruning Threads -->
## Pruning Threads

<!-- Converse retains threads and web chat events for `CONVERSE_STORAGE_RETENTION` days, defaulting to 60. Any thread with no active subscription and no activity for that many days becomes eligible for pruning along with its messages and stored attachments. Converse doesn't prune the separate conversations stored by the AI SDK. -->
Converse는 스레드와 웹 채팅 이벤트를 `CONVERSE_STORAGE_RETENTION`일 동안 보관하며, 기본값은 60입니다. 활성 구독이 없고 해당 일수 동안 활동이 없는 모든 스레드는 메시지 및 저장된 첨부 파일과 함께 정리 대상이 됩니다. Converse는 AI SDK가 저장한 별도의 대화를 정리하지 않습니다.

<!-- Both `Thread` and `ThreadEvent` are [prunable Eloquent models](/docs/13.x/eloquent#pruning-models). Because `model:prune` discovers models only under `app/Models`, pass Converse's models explicitly when scheduling pruning in `routes/console.php`. If your application doesn't use [web chat](#web-chat), pass only `Thread::class`: -->
`Thread`와 `ThreadEvent`는 모두 [prunable Eloquent models](/docs/13.x/eloquent#pruning-models)입니다. `model:prune`는 `app/Models` 아래에 있는 모델만 찾으므로, `routes/console.php`에서 정리 작업을 예약할 때 Converse의 모델을 명시적으로 전달하세요. 애플리케이션에서 [web chat](#web-chat)를 사용하지 않는 경우에는 `Thread::class`만 전달하세요:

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
테스트 스위트에서는 봇이 실제 Slack 또는 Telegram API를 호출하지 않도록 해야 합니다. `Converse::fake()`를 호출하여 발신 메시지를 메모리에 캡처하고, `Converse::incoming()`로 수신 이벤트를 디스패치한 다음, 페이크를 대상으로 단언하세요.

<!-- Because Converse persists incoming messages to your database and runs turns on your queue, use `RefreshDatabase` and the `sync` queue driver in your tests: -->
Converse는 수신 메시지를 데이터베이스에 영구 저장하고 큐에서 턴을 실행하므로, 테스트에서 `RefreshDatabase`와 `sync` 큐 드라이버를 사용하세요:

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
봇은 이벤트의 연결에 이미 등록되어 있어야 합니다. 문자열 단언은 주어진 텍스트를 포함하는 모든 기록된 메시지와 일치하며, 카드는 대체 텍스트를 기준으로 일치 여부를 확인하고, 첨부 파일은 캡션을 기준으로, 캡션이 없으면 파일 이름을 기준으로 일치 여부를 확인합니다. 임시 메시지는 전송된 메시지로 기록됩니다. 페이크는 다음 단언을 제공합니다:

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
대부분의 어설션에는 `assertNotSent`, `assertNotEdited`, `assertNotDeleted`, `assertReactionNotAdded`, `assertAttachmentNotSent`, `assertNoApprovalRequested` 등 부정형 어설션도 있습니다.

<!-- For finer assertions, pass a closure to `assertSent`, `assertNotSent`, `assertEdited`, `assertNotEdited`, `assertAttachmentSent`, `assertAttachmentNotSent`, or `assertDirectMessageSent`. The closure receives the message content, which may be a string, `Markdown`, or `Card`, along with the target `Thread`: -->
더 세밀하게 검증하려면 `assertSent`, `assertNotSent`, `assertEdited`, `assertNotEdited`, `assertAttachmentSent`, `assertAttachmentNotSent` 또는 `assertDirectMessageSent`에 클로저를 전달하세요. 클로저는 대상 `Thread`와 함께 문자열, `Markdown` 또는 `Card`일 수 있는 메시지 내용을 받습니다:

```php
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Thread;

$fake->assertSent(function (mixed $content, Thread $thread) {
    return $content instanceof Card && $thread->channel()->id() === 'C0123456789';
});
```

<!-- To test an agent bot without calling your AI provider, [fake the agent](/docs/13.x/ai-sdk#testing-agents) before sending the event: -->
AI 프로바이더를 호출하지 않고 에이전트 봇을 테스트하려면 이벤트를 보내기 전에 [fake the agent](/docs/13.x/ai-sdk#testing-agents):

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
버튼 클릭을 테스트하려면 [combined agent and handler example](#combining-agents-and-handlers)의 `SupportBot`처럼 핸들러가 `HandlesActions`을 구현하는 봇에 `Action` 이벤트를 보내세요:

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
에이전트의 도구가 사용자를 조회하거나 첨부 파일을 다운로드할 때는 `withUsers`과 `withAttachmentContents`로 페이크에 초기 데이터를 설정하세요. `withUsers`와 `withChannels`는 [scheduled turns](#scheduled-turns)이 확인하는 `@user` 및 `#channel` 대상도 제공합니다:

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
[web chat](#web-chat)은 HTTP를 통해 메시지를 수신하므로, 인증된 사용자로 봇의 `web` 라우트에 POST 요청을 보내고 `Converse::chat`에서 결과 메시지를 읽어 테스트하세요:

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
`sync` 큐 드라이버를 사용하면 HTTP 요청이 반환되기 전에 턴이 완료됩니다.
