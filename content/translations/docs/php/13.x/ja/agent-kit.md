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
[Agent Kit](https://github.com/laravel/agent-kit)は、Slack、Telegram、GitHub、Microsoft Teamsでチームと一緒に作業するAIエージェントを構築するためのLaravelスターターキットです。エージェントとツールを作成するための[Laravel AI SDK](/docs/13.x/ai-sdk)、チャットプラットフォームに接続するための[Laravel Converse](/docs/13.x/converse)、外部MCPサーバのツールを呼び出すための[Laravel MCP](/docs/13.x/mcp)を組み合わせています。会話の記憶、Webhookルーティング、キュー処理はすでに設定されているため、エージェントの動作に集中できます。

<!-- Agent Kit doesn't include a web frontend or user authentication. If you want users to chat with your agent on your application's own pages, start from one of Laravel's full-stack [starter kits](/docs/13.x/starter-kits) and follow the Converse [web chat guide](/docs/13.x/converse#web-chat) instead. -->
Agent Kitには、Webフロントエンドやユーザー認証は含まれていません。アプリケーション独自のページでユーザーがエージェントとチャットできるようにするには、代わりにLaravelのフルスタック[starter kits](/docs/13.x/starter-kits)のいずれかから始め、Converseの[web chat guide](/docs/13.x/converse#web-chat)に従ってください。

<a name="creating-an-application"></a>
<!-- ## Creating an Application -->
## Creating an Application

<!-- Agent Kit requires PHP 8.4 or higher. Create a new application using Composer's `create-project` command: -->
Agent KitにはPHP 8.4以上が必要です。Composerの`create-project`コマンドを使用して、新しいアプリケーションを作成してください。

```shell
composer create-project laravel/agent-kit my-agent
```

<!-- This command installs your application's dependencies, creates its `.env` file and SQLite database, generates an application key, and runs your database migrations. It then runs the [Laravel Boost](/docs/13.x/boost) installer, which asks which coding agents you use, such as Claude Code or Cursor, and sets up guidelines for the AI SDK, Converse, and Agent Kit. -->
このコマンドは、アプリケーションの依存関係をインストールし、`.env`ファイルとSQLiteデータベースを作成し、アプリケーションキーを生成して、データベースマイグレーションを実行します。その後、[Laravel Boost](/docs/13.x/boost)インストーラーを実行します。このインストーラーは、Claude CodeやCursorなど、使用しているコーディングエージェントを尋ね、AI SDK、Converse、Agent Kitのガイドラインを設定します。

<a name="configuring-your-ai-provider"></a>
<!-- ### Configuring Your AI Provider -->
### Configuring Your AI Provider

<!-- A new application uses OpenAI by default. Add your OpenAI API key to `.env`: -->
新しいアプリケーションは、デフォルトでOpenAIを使用します。OpenAI APIキーを`.env`に追加してください。

```ini
OPENAI_API_KEY=sk-your-key
```

<!-- You may use any provider the [AI SDK supports](/docs/13.x/ai-sdk#provider-support). For example, if you'd rather use Anthropic, set `ANTHROPIC_API_KEY` in `.env` and change the `default` option in `config/ai.php` to `anthropic`. -->
[AI SDK supports](/docs/13.x/ai-sdk#provider-support)のどのプロバイダーでも使用できます。たとえば、Anthropicを使用したい場合は、`.env`で`ANTHROPIC_API_KEY`を設定し、`config/ai.php`の`default`オプションを`anthropic`に変更してください。

<a name="application-structure"></a>
<!-- ### Application Structure -->
### Application Structure

<!-- Agent Kit follows Laravel's [directory structure](/docs/13.x/structure), trimmed down for agents with a few additions: -->
Agent KitはLaravelの[directory structure](/docs/13.x/structure)に従い、エージェント向けに簡素化し、いくつかの要素を追加しています。

<div class="content-list" markdown="1">

<!--
- `app/Ai/Agents` holds your agents. A new application starts with an `Assistant` agent.
- `app/Ai/Tools` holds the tools your agents can call. Artisan creates this directory the first time you run `make:tool`.
- `routes/bot.php` registers the bots that connect your agents to chat platforms.
- `tests/Evals` holds your evals, which send real prompts to your agents and grade their answers.
-->
- `app/Ai/Agents` にはエージェントを配置します。新しいアプリケーションには、最初から `Assistant` エージェントが用意されています。
- `app/Ai/Tools` にはエージェントが呼び出せるツールを配置します。Artisan は、`make:tool` を初めて実行したときにこのディレクトリを作成します。
- `routes/bot.php` では、エージェントをチャットプラットフォームに接続するボットを登録します。
- `tests/Evals` には評価を配置します。評価では、エージェントに実際のプロンプトを送信し、その回答を採点します。

</div>

<a name="building-your-first-agent"></a>
<!-- ## Building Your First Agent -->
## Building Your First Agent

<!-- To see how the pieces fit together, we'll build a weather agent that answers questions in Slack. You'll write its instructions, give it a tool that looks up live weather data, chat with it in your terminal, verify its answers with an eval, and connect it to Slack. -->
各要素がどのように連携するかを確認するために、Slack で質問に答える天気エージェントを構築します。エージェントへの指示を書き、リアルタイムの気象データを検索するツールを与え、ターミナルで会話し、評価で回答を検証してから、Slack に接続します。

<a name="writing-the-instructions"></a>
<!-- ### Writing the Instructions -->
### Writing the Instructions

<!-- A new application starts with an `Assistant` agent in `app/Ai/Agents/Assistant.php`. The class defines the instructions the agent follows and the tools it can call: -->
新しいアプリケーションには、最初から `app/Ai/Agents/Assistant.php` に `Assistant` エージェントが用意されています。このクラスは、エージェントが従う指示と、呼び出せるツールを定義します。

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
[`RemembersConversations`](/docs/13.x/ai-sdk#remembering-conversations) トレイトは各会話をデータベースに保存するため、エージェントは Slack スレッド内の過去のメッセージを会話履歴に保持します。

<!-- An agent's `instructions` method may return a plain string or a [Blade view](/docs/13.x/blade). Returning a view lets you include live application data, such as today's date, directly in the prompt. Because a new application doesn't include a `resources` directory, create `resources/views/instructions/assistant.blade.php`: -->
エージェントの `instructions` メソッドは、通常の文字列または [Blade view](/docs/13.x/blade) を返すことができます。ビューを返すと、今日の日付などの最新のアプリケーションデータをプロンプトに直接含められます。新しいアプリケーションには `resources` ディレクトリが含まれていないため、`resources/views/instructions/assistant.blade.php` を作成します。

```blade
You are a weather assistant for a team spread across many cities.

Answer questions about the weather and nothing else. Keep replies to a
sentence or two. You are talking in a chat window, not writing a report.
Always name the city a reading is for.

Today is {{ now()->toFormattedDateString() }}.
```

<!-- Next, update `app/Ai/Agents/Assistant.php` so its `instructions` method returns that view: -->
次に、`app/Ai/Agents/Assistant.php` を更新して、`instructions` メソッドがそのビューを返すようにします。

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
ツールを使うと、エージェントはリアルタイムのデータを検索し、アクションを実行できます。ツールがなければ、モデルはトレーニング中に学習した内容しか利用できないため、今日の天気を確認する方法がありません。`make:tool` Artisan コマンドを使用して、天気ツールを生成します。

```shell
php artisan make:tool CurrentWeatherTool
```

<!-- Every tool defines three methods: `description` explains what the tool does, `schema` declares the arguments it accepts, and `handle` runs when the model calls it. This tool fetches live weather data from [Open-Meteo](https://open-meteo.com), which is free and doesn't require an API key. Replace the contents of `app/Ai/Tools/CurrentWeatherTool.php` with the following: -->
すべてのツールは 3 つのメソッドを定義します。`description` はツールの機能を説明し、`schema` は受け取る引数を宣言し、`handle` はモデルがツールを呼び出したときに実行されます。このツールは、無料で API キーを必要としない [Open-Meteo](https://open-meteo.com) からリアルタイムの気象データを取得します。`app/Ai/Tools/CurrentWeatherTool.php` の内容を次のように置き換えます。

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
最初のリクエストで都市の座標を特定し、2つ目のリクエストでその座標の現在の気温と風速を取得します。Open-Meteoが都市を見つけられない場合、ツールは簡単なメッセージを返し、モデルがユーザーにスペルの確認を求められるようにします。モデルは`description`と`schema`内の引数の説明を読み、いつツールを呼び出すか、どの引数を渡すかを判断します。

<!-- Next, register the tool in `app/Ai/Agents/Assistant.php` by returning it from the `tools` method: -->
次に、`tools`メソッドからツールを返すことで、`app/Ai/Agents/Assistant.php`にツールを登録します。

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
AI SDKは各ツールをそのクラス名でモデルに渡すため、プロンプト内で`CurrentWeatherTool`を名前で参照できます。天気に関するすべての質問でツールの使用を必須にするよう、`resources/views/instructions/assistant.blade.php`を更新します。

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
[bot](/docs/13.x/converse#defining-bots)は、エージェントを1つ以上のチャットプラットフォームに接続します。ボットは`routes/bot.php`に登録し、それぞれに名前、エージェントクラス、待ち受ける接続を指定します。新しいアプリケーションでは、プラットフォームへの接続を設定せずに、`Assistant`が`assistant`として登録されます。`routes/bot.php`を置き換えて、ボットに`weather`という名前を付け、`slack`接続を有効にします。

```php
<?php

use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('weather', Assistant::class)
    ->connection('slack');
```

<!-- The bot's name becomes part of its webhook path, so this bot receives Slack events at `/converse/weather/slack`. Once connected, the bot replies to direct messages and channel mentions. After someone mentions the bot in a channel thread, Converse subscribes the bot to that thread so follow-up replies don't need another mention. -->
ボットの名前はWebhookパスの一部になるため、このボットは`/converse/weather/slack`でSlackイベントを受信します。接続すると、ボットはダイレクトメッセージとチャンネルでのメンションに返信します。誰かがチャンネルのスレッドでボットにメンションすると、Converseはボットにそのスレッドを購読させるため、その後の返信では再度メンションする必要がありません。

<!-- To verify your bot registration, run the `converse:list` Artisan command: -->
ボットの登録を確認するには、`converse:list` Artisanコマンドを実行します。

```shell
php artisan converse:list
```

<!-- The output lists `weather` as an `agent` bot listening on `slack` and `terminal`. Converse attaches the `terminal` connection to every bot automatically so you can chat with it from the command line: -->
出力には、`weather`が`slack`と`terminal`で待ち受ける`agent`ボットとして表示されます。Converseはすべてのボットに`terminal`接続を自動的に追加するため、コマンドラインからボットとチャットできます。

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
エージェントをSlackに接続する前に、`converse:chat`を使ってローカルのターミナルで試してみましょう。ターミナルチャットはシェル内で同期的に実行されるため、キューワーカー、デプロイ、Slackアプリは必要ありません。

```shell
php artisan converse:chat weather
```

<!-- Ask a question about the weather. As the agent responds, the terminal prints each tool call and its output, followed by the agent's reply, token count, and elapsed time: -->
天気について質問してみましょう。エージェントが応答する際、ターミナルには各ツール呼び出しとその出力が表示され、その後にエージェントの回答、トークン数、経過時間が表示されます。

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
`exit`と入力するか、Escapeキーを押すとチャットを終了できます。

<a name="evaluating-the-agent"></a>
<!-- ### Evaluating the Agent -->
### Evaluating the Agent

<!-- Because an agent's wording varies from run to run, exact string assertions are brittle. Evals send real prompts to your agent and ask a model to grade whether each answer meets the criteria you describe. Agent Kit includes [Pest's](https://pestphp.com) evals plugin, which provides the `toSatisfy` expectation. Replace the example eval in `tests/Evals/AssistantTest.php` with a test for your weather agent: -->
エージェントの表現は実行ごとに変わるため、文字列の完全一致を検証するアサーションは壊れやすくなります。評価では、エージェントに実際のプロンプトを送信し、各回答が指定した基準を満たしているかどうかをモデルに採点させます。Agent Kitには[Pest's](https://pestphp.com)の評価プラグインが含まれており、`toSatisfy`エクスペクテーションを提供します。`tests/Evals/AssistantTest.php`にある評価のサンプルを、天気エージェントのテストに置き換えてください。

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
この評価では、Converseのスレッドを経由せずに`Assistant`へ直接プロンプトを送信するため、エージェントには、チャット時に提供される`ListMessages`などの[built-in tools Converse adds](/docs/13.x/converse#agent-tools)が渡されません。

<!-- Pest skips evals during normal test runs so your unit tests stay fast and free. Run your evals by passing `--evals` to the `test` Composer script: -->
Pestは通常のテスト実行時には評価をスキップするため、ユニットテストは高速かつ無料のまま実行できます。`test` Composerスクリプトに`--evals`を渡して評価を実行してください。

```shell
composer test -- --evals
```

<!--
> [!WARNING]
> Evals send live requests to your AI provider and grade each answer with OpenAI by default, so every run incurs API costs. To grade answers using a different provider, set `PEST_EVALS_LARAVEL_SCORING_PROVIDER` and `PEST_EVALS_LARAVEL_SCORING_MODEL` in `.env`.
-->
> [!WARNING]
> 評価ではAIプロバイダーに実際のリクエストを送信し、デフォルトではOpenAIで各回答を採点するため、実行のたびにAPIの料金が発生します。別のプロバイダーで回答を採点するには、`.env`で`PEST_EVALS_LARAVEL_SCORING_PROVIDER`と`PEST_EVALS_LARAVEL_SCORING_MODEL`を設定してください。

<a name="deploying-the-agent"></a>
<!-- ### Deploying the Agent -->
### Deploying the Agent

<!-- Before you connect your bot to Slack, your application must be reachable at a public HTTPS URL so Slack can verify your webhook endpoint and deliver events. The fastest way to get your agent online is to deploy it to [Laravel Cloud](https://cloud.laravel.com), which gives each environment a free `laravel.cloud` domain with HTTPS and lets you attach a custom domain later. -->
ボットをSlackに接続する前に、SlackがWebhookエンドポイントを検証してイベントを配信できるよう、公開HTTPS URLでアプリケーションにアクセスできる必要があります。エージェントをオンラインにする最も手早い方法は、[Laravel Cloud](https://cloud.laravel.com)にデプロイすることです。各環境にHTTPS対応の無料の`laravel.cloud`ドメインが提供され、後からカスタムドメインを追加することもできます。

<!-- Push your application to a Git repository on GitHub, GitLab, or Bitbucket, then create a Laravel Cloud application from that repository. In your environment's settings, attach a database, enable a queue worker, and add your `OPENAI_API_KEY` environment variable before deploying. Converse processes every incoming Slack event on your queue, so a queue worker must be running for the bot to reply. -->
アプリケーションをGitHub、GitLab、またはBitbucketのGitリポジトリにプッシュし、そのリポジトリからLaravel Cloudアプリケーションを作成してください。デプロイする前に、環境の設定でデータベースを接続し、キューワーカーを有効にして、`OPENAI_API_KEY`環境変数を追加してください。Converseは受信したすべてのSlackイベントをキューで処理するため、ボットが返信するにはキューワーカーが実行されている必要があります。

<!-- Once deployed, your bot's Slack webhook URL is your environment's domain followed by the bot's webhook path: -->
デプロイ後、ボットの Slack Webhook URL は、環境のドメインにボットの Webhook パスを続けたものになります。

```text
https://weather-agent.laravel.cloud/converse/weather/slack
```

<!--
> [!NOTE]
> If you'd rather try your agent in Slack before deploying, run `composer run dev` to start a local development server and queue worker together. Expose that server with a tunnel such as [Expose](https://expose.dev), [ngrok](https://ngrok.com), or [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/), and enter the tunnel's HTTPS URL when `converse:setup` asks for your application's URL.
-->
> [!NOTE]
> デプロイ前に Slack でエージェントを試したい場合は、`composer run dev`を実行して、ローカル開発サーバーとキューワーカーを同時に起動してください。[Expose](https://expose.dev)、[ngrok](https://ngrok.com)、[Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/)などのトンネルを使ってそのサーバーを公開し、`converse:setup`でアプリケーションの URL を求められたら、トンネルの HTTPS URL を入力してください。

<a name="connecting-the-agent-to-slack"></a>
<!-- ### Connecting the Agent to Slack -->
### Connecting the Agent to Slack

<!-- Converse connects your bot to a chat platform through the `converse:setup` Artisan command. Make sure your bot is already registered on the `slack` connection in `routes/bot.php`, because Converse responds with a `404` status code to webhooks for any connection a bot isn't registered on. Run the setup command for Slack: -->
Converse は、`converse:setup` Artisan コマンドを通じてボットをチャットプラットフォームに接続します。ボットが登録されていない接続への Webhook に対して、Converse は`404`ステータスコードを返すため、`routes/bot.php`の`slack`接続にボットがすでに登録されていることを確認してください。Slack 用のセットアップコマンドを実行します。

```shell
php artisan converse:setup slack
```

<!-- The command walks you through creating the Slack App, writes its credentials to your local `.env` file, and points the Slack App at your bot's webhook URL. Copy the variables `converse:setup` wrote into your Laravel Cloud environment's variables and redeploy. Then run `php artisan converse:setup slack` again and enter your deployed URL. Re-run this command whenever your application's URL changes. -->
このコマンドは、Slack アプリの作成を案内し、その認証情報をローカルの`.env`ファイルに書き込み、Slack アプリの接続先をボットの Webhook URL に設定します。`converse:setup`が書き込んだ変数を Laravel Cloud 環境の変数にコピーして、再デプロイしてください。その後、`php artisan converse:setup slack`を再度実行し、デプロイした URL を入力してください。アプリケーションの URL が変わるたびに、このコマンドを再実行してください。

<!-- Next, invite the bot to each channel it should read by sending `/invite @weather` in the channel. The bot receives direct messages without an invitation. -->
次に、ボットが読み取る必要のある各チャンネルで`/invite @weather`を送信し、ボットを招待してください。ボットは招待なしでダイレクトメッセージを受信します。

<!-- Now mention `@weather` in a channel you invited it to. While `CurrentWeatherTool` runs, Slack shows the status "Running CurrentWeatherTool...", and the bot then replies in the thread. -->
ボットを招待したチャンネルで`@weather`にメンションしてください。`CurrentWeatherTool`の実行中、Slack には「CurrentWeatherTool を実行中...」というステータスが表示され、その後ボットがスレッドに返信します。

<!-- If your bot uses slash commands, add them on your Slack App's **Slash Commands** page, since `converse:setup` doesn't create them for you. Running `converse:setup slack` again updates your existing slash commands to point at the new URL too. -->
ボットでスラッシュコマンドを使用する場合は、Slack アプリの **Slash Commands** ページで追加してください。`converse:setup`では作成されません。`converse:setup slack`を再度実行すると、既存のスラッシュコマンドの接続先も新しい URL に更新されます。

<!--
> [!NOTE]
> If the bot doesn't reply to a mention, check that your environment has a running queue worker and that `OPENAI_API_KEY` is set.
-->
> [!NOTE]
> ボットがメンションに返信しない場合は、環境でキューワーカーが実行されていることと、`OPENAI_API_KEY`が設定されていることを確認してください。

<a name="next-steps"></a>
<!-- ## Next Steps -->
## Next Steps

<!-- Now that your weather agent is answering questions in Slack, you're ready to expand what it can do. To return structured output, require [human tool approval](/docs/13.x/ai-sdk#human-tool-approval), configure provider failover, or fake agents in your tests, check out the [AI SDK documentation](/docs/13.x/ai-sdk). -->
天気エージェントがSlackで質問に回答できるようになったので、その機能を拡張する準備が整いました。構造化された出力を返す、[human tool approval](/docs/13.x/ai-sdk#human-tool-approval)を必須にする、プロバイダーのフェイルオーバーを設定する、テストでエージェントをフェイクする方法については、[AI SDK documentation](/docs/13.x/ai-sdk)を参照してください。

<!-- To send interactive cards, handle slash commands, or react to messages in chat, check out the [Converse documentation](/docs/13.x/converse). Its [AI agents](/docs/13.x/converse#ai-agents) section explains [built-in agent tools](/docs/13.x/converse#agent-tools), [tool approvals](/docs/13.x/converse#tool-approvals), and [scheduled turns](/docs/13.x/converse#scheduled-turns). -->
インタラクティブなカードの送信、スラッシュコマンドの処理、チャット内のメッセージへのリアクションについては、[Converse documentation](/docs/13.x/converse)を参照してください。[AI agents](/docs/13.x/converse#ai-agents)のセクションでは、[built-in agent tools](/docs/13.x/converse#agent-tools)、[tool approvals](/docs/13.x/converse#tool-approvals)、[scheduled turns](/docs/13.x/converse#scheduled-turns)について説明しています。

<!-- You may also connect your bot to [Telegram](/docs/13.x/converse#telegram), [GitHub](/docs/13.x/converse#github), or [Microsoft Teams](/docs/13.x/converse#microsoft-teams). Add the connections in `routes/bot.php`: -->
ボットを[Telegram](/docs/13.x/converse#telegram)、[GitHub](/docs/13.x/converse#github)、[Microsoft Teams](/docs/13.x/converse#microsoft-teams)に接続することもできます。`routes/bot.php`に接続を追加してください。

```php
use App\Ai\Agents\Assistant;
use Laravel\Converse\Facades\Converse;

Converse::agent('weather', Assistant::class)
    ->connection('slack', 'telegram', 'github', 'teams');
```

<!-- Then run `converse:setup` for each new connection, such as `php artisan converse:setup telegram`. -->
次に、新しい接続ごとに`converse:setup`を実行します。たとえば、`php artisan converse:setup telegram`を実行します。

<!-- Agent Kit also ships with [Laravel MCP](/docs/13.x/mcp), and `config/mcp.php` already defines clients for GitHub, Linear, and Playwright. To give your agent the [tools from an MCP server](/docs/13.x/ai-sdk#mcp-tools), return them from its `tools` method in `app/Ai/Agents/Assistant.php`: -->
Agent Kitには[Laravel MCP](/docs/13.x/mcp)も同梱されており、`config/mcp.php`にはGitHub、Linear、Playwright用のクライアントがすでに定義されています。エージェントに[tools from an MCP server](/docs/13.x/ai-sdk#mcp-tools)を提供するには、`app/Ai/Agents/Assistant.php`内の`tools`メソッドからそれらを返してください:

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
`github`クライアントはGitHubの個人アクセストークンで認証するため、そのツールを返す前に、`.env`で`MCP_GITHUB_TOKEN`を設定してください。
