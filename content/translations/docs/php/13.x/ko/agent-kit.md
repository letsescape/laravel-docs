<!-- # Agent Kit -->
# Agent Kit

<!--
- [Introduction](#introduction)
- [Creating an Application](#creating-an-application)
    - [Configuring Your AI Provider](#configuring-your-ai-provider)
    - [Application Structure](#application-structure)
- [Building Your First Agent](#building-your-first-agent)
    - [Writing the Instructions](#writing-the-instructions)
    - [Giving the Agent a Tool](#giving-the-agent-a-tool)
    - [Registering the Bot](#registering-the-bot)
    - [Chatting With the Agent](#chatting-with-the-agent)
    - [Evaluating the Agent](#evaluating-the-agent)
    - [Deploying the Agent](#deploying-the-agent)
    - [Connecting the Agent to Slack](#connecting-the-agent-to-slack)
- [Next Steps](#next-steps)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Creating an Application](#creating-an-application)
    - [Configuring Your AI Provider](#configuring-your-ai-provider)
    - [Application Structure](#application-structure)
- [Building Your First Agent](#building-your-first-agent)
    - [Writing the Instructions](#writing-the-instructions)
    - [Giving the Agent a Tool](#giving-the-agent-a-tool)
    - [Registering the Bot](#registering-the-bot)
    - [Chatting With the Agent](#chatting-with-the-agent)
    - [Evaluating the Agent](#evaluating-the-agent)
    - [Deploying the Agent](#deploying-the-agent)
    - [Connecting the Agent to Slack](#connecting-the-agent-to-slack)
- [Next Steps](#next-steps)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- [Agent Kit](https://github.com/laravel/agent-kit) is a Laravel starter kit for building AI agents that work alongside your team in Slack, Telegram, GitHub, and Microsoft Teams. It brings together the [Laravel AI SDK](/docs/13.x/ai-sdk) for writing your agents and tools, [Laravel Converse](/docs/13.x/converse) for connecting them to chat platforms, and [Laravel MCP](/docs/13.x/mcp) for calling tools on external MCP servers. Conversation memory, webhook routing, and queue processing are already configured, so you can focus on what your agent does. -->
[Agent Kit](https://github.com/laravel/agent-kit)은 Slack, Telegram, GitHub, Microsoft Teams에서 팀과 함께 작업하는 AI 에이전트를 구축하기 위한 Laravel 스타터 키트입니다. 에이전트와 툴을 작성하는 데 사용하는 [Laravel AI SDK](/docs/13.x/ai-sdk), 이를 채팅 플랫폼에 연결하는 [Laravel Converse](/docs/13.x/converse), 외부 MCP 서버의 툴을 호출하는 [Laravel MCP](/docs/13.x/mcp)를 결합합니다. 대화 메모리, 웹훅 라우팅, 큐 처리가 이미 설정되어 있으므로 에이전트의 기능에 집중할 수 있습니다.

<!-- Agent Kit doesn't include a web frontend or user authentication. If you want users to chat with your agent on your application's own pages, start from one of Laravel's full-stack [starter kits](/docs/13.x/starter-kits) and follow the Converse [web chat guide](/docs/13.x/converse#web-chat) instead. -->
Agent Kit에는 웹 프런트엔드나 사용자 인증이 포함되어 있지 않습니다. 사용자가 애플리케이션 자체 페이지에서 에이전트와 채팅하도록 하려면 대신 Laravel의 풀스택 [starter kits](/docs/13.x/starter-kits) 중 하나로 시작하여 Converse의 [web chat guide](/docs/13.x/converse#web-chat)를 따르세요.

<a name="creating-an-application"></a>
<!-- ## Creating an Application -->
## Creating an Application

<!-- Agent Kit requires PHP 8.4 or higher. Create a new application using Composer's `create-project` command: -->
Agent Kit에는 PHP 8.4 이상이 필요합니다. Composer의 `create-project` 명령으로 새 애플리케이션을 생성하세요:

```shell
composer create-project laravel/agent-kit my-agent
```

<!-- This command installs your application's dependencies, creates its `.env` file and SQLite database, generates an application key, and runs your database migrations. It then runs the [Laravel Boost](/docs/13.x/boost) installer, which asks which coding agents you use, such as Claude Code or Cursor, and sets up guidelines for the AI SDK, Converse, and Agent Kit. -->
이 명령은 애플리케이션의 의존성을 설치하고, `.env` 파일과 SQLite 데이터베이스를 생성하고, 애플리케이션 키를 생성한 다음 데이터베이스 마이그레이션을 실행합니다. 그런 다음 [Laravel Boost](/docs/13.x/boost) 설치 프로그램을 실행합니다. 이 설치 프로그램은 Claude Code나 Cursor 등 어떤 코딩 에이전트를 사용하는지 묻고 AI SDK, Converse, Agent Kit에 대한 지침을 설정합니다.

<a name="configuring-your-ai-provider"></a>
<!-- ### Configuring Your AI Provider -->
### Configuring Your AI Provider

<!-- A new application uses OpenAI by default. Add your OpenAI API key to `.env`: -->
새 애플리케이션은 기본적으로 OpenAI를 사용합니다. `.env`에 OpenAI API 키를 추가하세요:

```ini
OPENAI_API_KEY=sk-your-key
```

<!-- You may use any provider the [AI SDK supports](/docs/13.x/ai-sdk#provider-support). For example, if you'd rather use Anthropic, set `ANTHROPIC_API_KEY` in `.env` and change the `default` option in `config/ai.php` to `anthropic`. -->
[AI SDK supports](/docs/13.x/ai-sdk#provider-support)의 어떤 프로바이더든 사용할 수 있습니다. 예를 들어 Anthropic을 사용하고 싶다면, `.env`에 `ANTHROPIC_API_KEY`을 설정하고 `config/ai.php`의 `default` 옵션을 `anthropic`로 변경하세요.

<a name="application-structure"></a>
<!-- ### Application Structure -->
### Application Structure

<!-- Agent Kit follows Laravel's [directory structure](/docs/13.x/structure), trimmed down for agents with a few additions: -->
Agent Kit는 Laravel의 [directory structure](/docs/13.x/structure)를 따르며, 에이전트에 맞게 간소화하고 몇 가지 항목을 추가했습니다:

<div class="content-list" markdown="1">

<!--
- `app/Ai/Agents` holds your agents. A new application starts with an `Assistant` agent.
- `app/Ai/Tools` holds the tools your agents can call. Artisan creates this directory the first time you run `make:tool`.
- `routes/bot.php` registers the bots that connect your agents to chat platforms.
- `tests/Evals` holds your evals, which send real prompts to your agents and grade their answers.
-->
- `app/Ai/Agents`에는 에이전트가 들어 있습니다. 새 애플리케이션에는 기본적으로 `Assistant` 에이전트가 포함되어 있습니다.
- `app/Ai/Tools`에는 에이전트가 호출할 수 있는 도구가 들어 있습니다. Artisan은 `make:tool`을 처음 실행할 때 이 디렉터리를 생성합니다.
- `routes/bot.php`는 에이전트를 채팅 플랫폼에 연결하는 봇을 등록합니다.
- `tests/Evals`에는 에이전트에 실제 프롬프트를 보내고 응답을 채점하는 평가가 들어 있습니다.

</div>

<a name="building-your-first-agent"></a>
<!-- ## Building Your First Agent -->
## Building Your First Agent

<!-- To see how the pieces fit together, we'll build a weather agent that answers questions in Slack. You'll write its instructions, give it a tool that looks up live weather data, chat with it in your terminal, verify its answers with an eval, and connect it to Slack. -->
각 구성 요소가 어떻게 함께 작동하는지 살펴보기 위해 Slack에서 질문에 답하는 날씨 에이전트를 만들어 보겠습니다. 에이전트의 지침을 작성하고, 실시간 날씨 데이터를 조회하는 도구를 제공하고, 터미널에서 에이전트와 대화하고, 평가로 응답을 검증한 다음, Slack에 연결합니다.

<a name="writing-the-instructions"></a>
<!-- ### Writing the Instructions -->
### Writing the Instructions

<!-- A new application starts with an `Assistant` agent in `app/Ai/Agents/Assistant.php`. The class defines the instructions the agent follows and the tools it can call: -->
새 애플리케이션에는 기본적으로 `app/Ai/Agents/Assistant.php`에 `Assistant` 에이전트가 포함되어 있습니다. 이 클래스는 에이전트가 따르는 지침과 호출할 수 있는 도구를 정의합니다:

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Concerns\RemembersConversations;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Promptable;
use Laravel\Ai\Providers\Tools\ProviderTool;
use Stringable;

class Assistant implements Agent, Conversational, HasTools
{
    use Promptable, RemembersConversations;

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        return <<<'MD'
        You are a helpful assistant.
        MD;
    }

    /**
     * Get the tools available to the agent.
     *
     * @return list<Agent|Tool|ProviderTool>
     */
    public function tools(): iterable
    {
        return [
            // ...Mcp::client('github')->tools(),
        ];
    }
}
```

<!-- The [`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) trait stores each conversation in your database, so the agent keeps earlier messages from a Slack thread in its conversation history. -->
[`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) 트레이트는 각 대화를 데이터베이스에 저장하므로 에이전트는 Slack 스레드의 이전 메시지를 대화 기록에 유지합니다.

<!-- An agent's `instructions` method may return a plain string or a [Blade view](/docs/13.x/blade). Returning a view lets you include live application data, such as today's date, directly in the prompt. Because a new application doesn't include a `resources` directory, create `resources/views/instructions/assistant.blade.php`: -->
에이전트의 `instructions` 메서드는 일반 문자열이나 [Blade view](/docs/13.x/blade)를 반환할 수 있습니다. 뷰를 반환하면 오늘 날짜와 같은 실시간 애플리케이션 데이터를 프롬프트에 직접 포함할 수 있습니다. 새 애플리케이션에는 `resources` 디렉터리가 없으므로 `resources/views/instructions/assistant.blade.php`를 생성하세요:

```blade
You are a weather assistant for a team spread across many cities.

Answer questions about the weather and nothing else. Keep replies to a
sentence or two. You are talking in a chat window, not writing a report.
Always name the city a reading is for.

Today is {{ now()->toFormattedDateString() }}.
```

<!-- Next, update `app/Ai/Agents/Assistant.php` so its `instructions` method returns that view: -->
다음으로, `app/Ai/Agents/Assistant.php`를 수정하여 `instructions` 메서드가 해당 뷰를 반환하도록 하세요:

```php
/**
 * Get the instructions that the agent should follow.
 */
public function instructions(): Stringable|string
{
    return view('instructions.assistant');
}
```

<a name="giving-the-agent-a-tool"></a>
<!-- ### Giving the Agent a Tool -->
### Giving the Agent a Tool

<!-- Tools let an agent look up live data and take actions. Without a tool, the model can only draw on what it learned during training, so it has no way to check today's weather. Generate a weather tool using the `make:tool` Artisan command: -->
도구를 사용하면 에이전트가 실시간 데이터를 조회하고 작업을 수행할 수 있습니다. 도구가 없으면 모델은 훈련 중 학습한 내용만 활용할 수 있으므로 오늘의 날씨를 확인할 방법이 없습니다. `make:tool` Artisan 명령어를 사용하여 날씨 도구를 생성하세요:

```shell
php artisan make:tool CurrentWeatherTool
```

<!-- Every tool defines three methods: `description` explains what the tool does, `schema` declares the arguments it accepts, and `handle` runs when the model calls it. This tool fetches live weather data from [Open-Meteo](https://open-meteo.com), which is free and doesn't require an API key. Replace the contents of `app/Ai/Tools/CurrentWeatherTool.php` with the following: -->
모든 도구는 세 가지 메서드를 정의합니다. `description`은 도구가 하는 일을 설명하고, `schema`는 도구가 받는 인수를 선언하며, `handle`은 모델이 도구를 호출할 때 실행됩니다. 이 도구는 무료이며 API 키가 필요 없는 [Open-Meteo](https://open-meteo.com)에서 실시간 날씨 데이터를 가져옵니다. `app/Ai/Tools/CurrentWeatherTool.php`의 내용을 다음으로 교체하세요:

```php
<?php

namespace App\Ai\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Http;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class CurrentWeatherTool implements Tool
{
    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Get the current weather in a city.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        $city = $request->string('city')->trim()->toString();

        $place = Http::get('https://geocoding-api.open-meteo.com/v1/search', [
            'name' => $city,
            'count' => 1,
        ])->json('results.0');

        if ($place === null) {
            return "No city named [{$city}] could be found. Ask the user to confirm the spelling.";
        }

        $current = Http::get('https://api.open-meteo.com/v1/forecast', [
            'latitude' => $place['latitude'],
            'longitude' => $place['longitude'],
            'current' => 'temperature_2m,wind_speed_10m',
        ])->json('current');

        return "{$place['name']}, {$place['country']}: {$current['temperature_2m']}°C, wind {$current['wind_speed_10m']} km/h.";
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'city' => $schema->string()
                ->description('The city to look up, such as "Lisbon" or "Austin, Texas".')
                ->required(),
        ];
    }
}
```

<!-- The first request resolves the city's coordinates, and the second fetches the current temperature and wind speed at those coordinates. If Open-Meteo can't find the city, the tool returns a plain message so the model can ask the user to check the spelling. The model reads `description` and the argument descriptions in `schema` to decide when to call the tool and what arguments to pass. -->
첫 번째 요청은 도시의 좌표를 확인하고, 두 번째 요청은 해당 좌표의 현재 기온과 풍속을 가져옵니다. Open-Meteo가 도시를 찾지 못하면 도구는 모델이 사용자에게 철자를 확인하도록 요청할 수 있게 간단한 메시지를 반환합니다. 모델은 `description`와 `schema`의 인수 설명을 읽고 도구를 호출할 시점과 전달할 인수를 결정합니다.

<!-- Next, register the tool in `app/Ai/Agents/Assistant.php` by returning it from the `tools` method: -->
다음으로, `tools` 메서드에서 도구를 반환하여 `app/Ai/Agents/Assistant.php`에 등록합니다:

```php
use App\Ai\Tools\CurrentWeatherTool;

/**
 * Get the tools available to the agent.
 *
 * @return list<Agent|Tool|ProviderTool>
 */
public function tools(): iterable
{
    return [
        new CurrentWeatherTool,
    ];
}
```

<!-- The AI SDK passes each tool to the model under its class name, so you can refer to `CurrentWeatherTool` by name in your prompt. Update `resources/views/instructions/assistant.blade.php` to require the tool for every weather question: -->
AI SDK는 각 도구를 클래스 이름으로 모델에 전달하므로 프롬프트에서 `CurrentWeatherTool`를 이름으로 참조할 수 있습니다. 모든 날씨 질문에 도구를 사용하도록 `resources/views/instructions/assistant.blade.php`를 수정합니다:

```blade
You are a weather assistant for a team spread across many cities.

Use the `CurrentWeatherTool` tool before answering any question about the weather.
It is your only source, so never answer from memory.

Answer questions about the weather and nothing else. Keep replies to a
sentence or two. You are talking in a chat window, not writing a report.
Always name the city a reading is for.

Today is {{ now()->toFormattedDateString() }}.
```

<a name="registering-the-bot"></a>
<!-- ### Registering the Bot -->
### Registering the Bot

<!-- A [bot](/docs/13.x/converse#defining-bots) connects an agent to one or more chat platforms. You register bots in `routes/bot.php`, giving each bot a name, an agent class, and the connections it listens on. A new application registers `Assistant` as `assistant` without any platform connections. Replace `routes/bot.php` to name the bot `weather` and enable the `slack` connection: -->
[bot](/docs/13.x/converse#defining-bots)는 에이전트를 하나 이상의 채팅 플랫폼에 연결합니다. `routes/bot.php`에서 봇을 등록하며, 각 봇에 이름, 에이전트 클래스, 수신 대기할 연결을 지정합니다. 새 애플리케이션은 플랫폼 연결 없이 `Assistant`를 `assistant`로 등록합니다. 봇 이름을 `weather`로 지정하고 `slack` 연결을 활성화하도록 `routes/bot.php`를 교체합니다:

```php
<?php

use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('weather', Assistant::class)
    ->connection('slack');
```

<!-- The bot's name becomes part of its webhook path, so this bot receives Slack events at `/converse/weather/slack`. Once connected, the bot replies to direct messages and channel mentions. After someone mentions the bot in a channel thread, Converse subscribes the bot to that thread so follow-up replies don't need another mention. -->
봇 이름은 웹훅 경로의 일부가 되므로 이 봇은 `/converse/weather/slack`에서 Slack 이벤트를 수신합니다. 연결되면 봇은 다이렉트 메시지와 채널 멘션에 응답합니다. 누군가 채널 스레드에서 봇을 멘션하면 Converse가 봇을 해당 스레드에 구독시키므로 이후 답글에서는 다시 멘션할 필요가 없습니다.

<!-- To verify your bot registration, run the `converse:list` Artisan command: -->
봇 등록을 확인하려면 `converse:list` Artisan 명령을 실행합니다:

```shell
php artisan converse:list
```

<!-- The output lists `weather` as an `agent` bot listening on `slack` and `terminal`. Converse attaches the `terminal` connection to every bot automatically so you can chat with it from the command line: -->
출력에는 `weather`가 `slack`와 `terminal`에서 수신 대기하는 `agent` 봇으로 표시됩니다. Converse는 모든 봇에 `terminal` 연결을 자동으로 추가하므로 명령줄에서 봇과 대화할 수 있습니다:

```text
+---------+-------+-------------------------+-----------------+----------+-----------+
| Bot     | Kind  | Handlers                | Connections     | Debounce | Schedules |
+---------+-------+-------------------------+-----------------+----------+-----------+
| weather | agent | App\Ai\Agents\Assistant | slack, terminal | 0s       | -         |
+---------+-------+-------------------------+-----------------+----------+-----------+
```

<a name="chatting-with-the-agent"></a>
<!-- ### Chatting With the Agent -->
### Chatting With the Agent

<!-- Before connecting your agent to Slack, try it out locally in your terminal with `converse:chat`. Terminal chat runs synchronously in your shell, so it doesn't need a queue worker, a deployment, or a Slack App: -->
에이전트를 Slack에 연결하기 전에 `converse:chat`를 사용하여 로컬 터미널에서 시험해 보세요. 터미널 채팅은 셸에서 동기적으로 실행되므로 큐 워커, 배포 또는 Slack 앱이 필요하지 않습니다:

```shell
php artisan converse:chat weather
```

<!-- Ask a question about the weather. As the agent responds, the terminal prints each tool call and its output, followed by the agent's reply, token count, and elapsed time: -->
날씨에 관해 질문해 보세요. 에이전트가 응답하는 동안 터미널에는 각 도구 호출과 그 출력이 표시되고, 이어서 에이전트의 답변, 토큰 수, 경과 시간이 표시됩니다:

```text
 ┌ You ─────────────────────────────────────────────────────────┐
 │ Do I need a jacket in Lisbon?                                │
 └──────────────────────────────────────────────────────────────┘

  ⋮ is thinking...
  ⋮ Running CurrentWeatherTool...
  ⏺ CurrentWeatherTool(city: "Lisbon") 812ms
    ⎿ Lisbon, Portugal: 18.4°C, wind 12.6 km/h.

  weather ───────────────────────────────────────────────────────
  It is 18°C and breezy in Lisbon, so a light jacket is enough.

  498 tokens · 2.4s
```

<!-- Type `exit` or press Escape to leave the chat. -->
`exit`를 입력하거나 Escape 키를 눌러 채팅을 종료하세요.

<a name="evaluating-the-agent"></a>
<!-- ### Evaluating the Agent -->
### Evaluating the Agent

<!-- Because an agent's wording varies from run to run, exact string assertions are brittle. Evals send real prompts to your agent and ask a model to grade whether each answer meets the criteria you describe. Agent Kit includes [Pest's](https://pestphp.com) evals plugin, which provides the `toSatisfy` expectation. Replace the example eval in `tests/Evals/AssistantTest.php` with a test for your weather agent: -->
에이전트의 표현은 실행할 때마다 달라지므로 정확한 문자열 일치를 검증하는 단언은 쉽게 깨집니다. 평가는 에이전트에 실제 프롬프트를 보내고, 각 답변이 설명한 기준을 충족하는지 모델에 채점을 요청합니다. Agent Kit에는 `toSatisfy` expectation을 제공하는 [Pest's](https://pestphp.com) 평가 플러그인이 포함되어 있습니다. `tests/Evals/AssistantTest.php`의 예제 평가를 날씨 에이전트용 테스트로 바꾸세요:

```php
<?php

use App\Ai\Agents\Assistant;

it('reports the weather for a city', function () {
    expect(Assistant::class)
        ->prompt('Do I need a jacket in Lisbon?')
        ->toSatisfy('Gives the current temperature in Lisbon');
});
```

<!-- Because this eval prompts `Assistant` directly rather than through a Converse thread, the agent doesn't receive the [built-in tools Converse adds](/docs/13.x/converse#agent-tools) during chat, such as `ListMessages`. -->
이 평가는 Converse 스레드를 통하지 않고 `Assistant`에 직접 프롬프트를 보내므로, 에이전트는 채팅 중에 `ListMessages` 같은 [built-in tools Converse adds](/docs/13.x/converse#agent-tools)를 제공받지 못합니다.

<!-- Pest skips evals during normal test runs so your unit tests stay fast and free. Run your evals by passing `--evals` to the `test` Composer script: -->
Pest는 일반적인 테스트 실행 시 평가를 건너뛰므로 단위 테스트를 빠르고 비용 없이 실행할 수 있습니다. `test` Composer 스크립트에 `--evals`를 전달하여 평가를 실행하세요:

```shell
composer test -- --evals
```

<!--
> [!WARNING]
> Evals send live requests to your AI provider and grade each answer with OpenAI by default, so every run incurs API costs. To grade answers using a different provider, set `PEST_EVALS_LARAVEL_SCORING_PROVIDER` and `PEST_EVALS_LARAVEL_SCORING_MODEL` in `.env`.
-->
> [!WARNING]
> 평가는 AI 프로바이더에게 실제 요청을 보내고 기본적으로 OpenAI를 사용하여 각 답변을 채점하므로 실행할 때마다 API 비용이 발생합니다. 다른 프로바이더를 사용하여 답변을 채점하려면 `.env`에서 `PEST_EVALS_LARAVEL_SCORING_PROVIDER`와 `PEST_EVALS_LARAVEL_SCORING_MODEL`를 설정하세요.

<a name="deploying-the-agent"></a>
<!-- ### Deploying the Agent -->
### Deploying the Agent

<!-- Before you connect your bot to Slack, your application must be reachable at a public HTTPS URL so Slack can verify your webhook endpoint and deliver events. The fastest way to get your agent online is to deploy it to [Laravel Cloud](https://cloud.laravel.com), which gives each environment a free `laravel.cloud` domain with HTTPS and lets you attach a custom domain later. -->
봇을 Slack에 연결하기 전에, Slack이 웹훅 엔드포인트를 검증하고 이벤트를 전달할 수 있도록 공개 HTTPS URL에서 애플리케이션에 접근할 수 있어야 합니다. 에이전트를 온라인으로 전환하는 가장 빠른 방법은 [Laravel Cloud](https://cloud.laravel.com)에 배포하는 것입니다. 이 서비스는 각 환경에 HTTPS가 적용된 무료 `laravel.cloud` 도메인을 제공하며, 나중에 사용자 지정 도메인을 연결할 수 있습니다.

<!-- Push your application to a Git repository on GitHub, GitLab, or Bitbucket, then create a Laravel Cloud application from that repository. In your environment's settings, attach a database, enable a queue worker, and add your `OPENAI_API_KEY` environment variable before deploying. Converse processes every incoming Slack event on your queue, so a queue worker must be running for the bot to reply. -->
애플리케이션을 GitHub, GitLab 또는 Bitbucket의 Git 저장소에 푸시한 다음, 해당 저장소에서 Laravel Cloud 애플리케이션을 생성하세요. 배포하기 전에 환경 설정에서 데이터베이스를 연결하고, 큐 워커를 활성화하고, `OPENAI_API_KEY` 환경 변수를 추가하세요. Converse는 들어오는 모든 Slack 이벤트를 큐에서 처리하므로, 봇이 응답하려면 큐 워커가 실행 중이어야 합니다.

<!-- Once deployed, your bot's Slack webhook URL is your environment's domain followed by the bot's webhook path: -->
배포가 완료되면 봇의 Slack 웹훅 URL은 환경의 도메인 뒤에 봇의 웹훅 경로를 붙인 형태가 됩니다:

```text
https://weather-agent.laravel.cloud/converse/weather/slack
```

<!--
> [!NOTE]
> If you'd rather try your agent in Slack before deploying, run `composer run dev` to start a local development server and queue worker together. Expose that server with a tunnel such as [Expose](https://expose.dev), [ngrok](https://ngrok.com), or [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/), and enter the tunnel's HTTPS URL when `converse:setup` asks for your application's URL.
-->
> [!NOTE]
> 배포하기 전에 Slack에서 에이전트를 먼저 사용해 보고 싶다면, `composer run dev`을 실행하여 로컬 개발 서버와 큐 워커를 함께 시작하세요. [Expose](https://expose.dev), [ngrok](https://ngrok.com) 또는 [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) 같은 터널을 통해 해당 서버를 외부에 노출하고, `converse:setup`에서 애플리케이션의 URL을 요청하면 터널의 HTTPS URL을 입력하세요.

<a name="connecting-the-agent-to-slack"></a>
<!-- ### Connecting the Agent to Slack -->
### Connecting the Agent to Slack

<!-- Converse connects your bot to a chat platform through the `converse:setup` Artisan command. Make sure your bot is already registered on the `slack` connection in `routes/bot.php`, because Converse responds with a `404` status code to webhooks for any connection a bot isn't registered on. Run the setup command for Slack: -->
Converse는 `converse:setup` Artisan 명령어를 통해 봇을 채팅 플랫폼에 연결합니다. 봇이 `routes/bot.php`의 `slack` 연결에 이미 등록되어 있는지 확인하세요. 봇이 등록되지 않은 연결의 웹훅에 대해 Converse는 `404` 상태 코드로 응답하기 때문입니다. Slack용 설정 명령어를 실행하세요:

```shell
php artisan converse:setup slack
```

<!-- The command walks you through creating the Slack App, writes its credentials to your local `.env` file, and points the Slack App at your bot's webhook URL. Copy the variables `converse:setup` wrote into your Laravel Cloud environment's variables and redeploy. Then run `php artisan converse:setup slack` again and enter your deployed URL. Re-run this command whenever your application's URL changes. -->
이 명령어는 Slack 앱 생성 과정을 안내하고, 해당 앱의 인증 정보를 로컬 `.env` 파일에 기록하며, Slack 앱이 봇의 웹훅 URL을 가리키도록 설정합니다. `converse:setup`이 기록한 변수를 Laravel Cloud 환경의 변수에 복사하고 다시 배포하세요. 그런 다음 `php artisan converse:setup slack`을 다시 실행하고 배포된 URL을 입력하세요. 애플리케이션의 URL이 변경될 때마다 이 명령어를 다시 실행하세요.

<!-- Next, invite the bot to each channel it should read by sending `/invite @weather` in the channel. The bot receives direct messages without an invitation. -->
다음으로, 봇이 메시지를 읽어야 하는 각 채널에서 `/invite @weather`을 전송하여 봇을 초대하세요. 봇은 초대 없이도 다이렉트 메시지를 받습니다.

<!-- Now mention `@weather` in a channel you invited it to. While `CurrentWeatherTool` runs, Slack shows the status "Running CurrentWeatherTool...", and the bot then replies in the thread. -->
이제 봇을 초대한 채널에서 `@weather`를 멘션하세요. `CurrentWeatherTool`이 실행되는 동안 Slack에는 "Running CurrentWeatherTool..." 상태가 표시되며, 이후 봇이 스레드에 답장합니다.

<!-- If your bot uses slash commands, add them on your Slack App's **Slash Commands** page, since `converse:setup` doesn't create them for you. Running `converse:setup slack` again updates your existing slash commands to point at the new URL too. -->
봇이 슬래시 명령어를 사용한다면 Slack 앱의 **슬래시 명령어** 페이지에서 추가하세요. `converse:setup`은 슬래시 명령어를 자동으로 생성하지 않기 때문입니다. `converse:setup slack`을 다시 실행하면 기존 슬래시 명령어도 새 URL을 가리키도록 업데이트됩니다.

<!--
> [!NOTE]
> If the bot doesn't reply to a mention, check that your environment has a running queue worker and that `OPENAI_API_KEY` is set.
-->
> [!NOTE]
> 봇이 멘션에 답장하지 않으면 환경에서 큐 워커가 실행 중인지, `OPENAI_API_KEY`이 설정되어 있는지 확인하세요.

<a name="next-steps"></a>
<!-- ## Next Steps -->
## Next Steps

<!-- Now that your weather agent is answering questions in Slack, you're ready to expand what it can do. To return structured output, require [human tool approval](/docs/13.x/ai-sdk#human-tool-approval), configure provider failover, or fake agents in your tests, check out the [AI SDK documentation](/docs/13.x/ai-sdk). -->
이제 날씨 에이전트가 Slack에서 질문에 답하고 있으므로, 기능을 확장할 준비가 되었습니다. 구조화된 출력을 반환하거나, [human tool approval](/docs/13.x/ai-sdk#human-tool-approval)를 요구하거나, 프로바이더 장애 조치를 구성하거나, 테스트에서 에이전트를 페이크로 대체하려면 [AI SDK documentation](/docs/13.x/ai-sdk)를 확인하세요.

<!-- To send interactive cards, handle slash commands, or react to messages in chat, check out the [Converse documentation](/docs/13.x/converse). Its [AI agents](/docs/13.x/converse#ai-agents) section explains [built-in agent tools](/docs/13.x/converse#agent-tools), [tool approvals](/docs/13.x/converse#tool-approvals), and [scheduled turns](/docs/13.x/converse#scheduled-turns). -->
인터랙티브 카드를 보내거나 슬래시 명령어를 처리하거나 채팅 메시지에 반응하려면 [Converse documentation](/docs/13.x/converse)를 참고하세요. [AI agents](/docs/13.x/converse#ai-agents) 섹션에서는 [built-in agent tools](/docs/13.x/converse#agent-tools), [tool approvals](/docs/13.x/converse#tool-approvals), [scheduled turns](/docs/13.x/converse#scheduled-turns)를 설명합니다.

<!-- You may also connect your bot to [Telegram](/docs/13.x/converse#telegram), [GitHub](/docs/13.x/converse#github), or [Microsoft Teams](/docs/13.x/converse#microsoft-teams). Add the connections in `routes/bot.php`: -->
봇을 [Telegram](/docs/13.x/converse#telegram), [GitHub](/docs/13.x/converse#github) 또는 [Microsoft Teams](/docs/13.x/converse#microsoft-teams)에 연결할 수도 있습니다. `routes/bot.php`에 연결을 추가하세요:

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('weather', Assistant::class)
    ->connection('slack', 'telegram', 'github', 'teams');
```

<!-- Then run `converse:setup` for each new connection, such as `php artisan converse:setup telegram`. -->
그런 다음 새 연결마다 `converse:setup`를 실행합니다. 예를 들면 `php artisan converse:setup telegram`과 같습니다.

<!-- Agent Kit also ships with [Laravel MCP](/docs/13.x/mcp), and `config/mcp.php` already defines clients for GitHub, Linear, and Playwright. To give your agent the [tools from an MCP server](/docs/13.x/ai-sdk#mcp-tools), return them from its `tools` method in `app/Ai/Agents/Assistant.php`: -->
Agent Kit에는 [Laravel MCP](/docs/13.x/mcp)도 포함되어 있으며, `config/mcp.php`에는 GitHub, Linear, Playwright용 클라이언트가 이미 정의되어 있습니다. 에이전트에 [tools from an MCP server](/docs/13.x/ai-sdk#mcp-tools)를 제공하려면 `app/Ai/Agents/Assistant.php`의 `tools` 메서드에서 해당 도구를 반환하세요:

```php
use App\Ai\Tools\CurrentWeatherTool;
use Laravel\Mcp\Facades\Mcp;

/**
 * Get the tools available to the agent.
 *
 * @return list<Agent|Tool|ProviderTool>
 */
public function tools(): iterable
{
    return [
        new CurrentWeatherTool,
        ...Mcp::client('github')->tools(),
    ];
}
```

<!-- The `github` client authenticates with a GitHub personal access token, so set `MCP_GITHUB_TOKEN` in `.env` before returning its tools. -->
`github` 클라이언트는 GitHub 개인 액세스 토큰으로 인증하므로, 해당 클라이언트의 도구를 반환하기 전에 `.env`에서 `MCP_GITHUB_TOKEN`를 설정하세요.
