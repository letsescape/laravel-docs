<!-- # Laravel AI SDK -->
# Laravel AI SDK

<!--
- [Introduction](#introduction)
- [Installation](#installation)
    - [Configuration](#configuration)
    - [Custom Base URLs](#custom-base-urls)
    - [OpenAI-Compatible Providers](#openai-compatible-providers)
    - [On-Demand Providers](#on-demand-providers)
    - [Provider Support](#provider-support)
- [Agents](#agents)
    - [Prompting](#prompting)
    - [Conversation Context](#conversation-context)
    - [Structured Output](#structured-output)
    - [Attachments](#attachments)
    - [Streaming](#streaming)
    - [Broadcasting](#broadcasting)
    - [Queueing](#queueing)
    - [Tools](#tools)
    - [Deferred Tool Loading](#deferred-tool-loading)
    - [File Storage Tools](#file-storage-tools)
    - [MCP Tools](#mcp-tools)
    - [Skills](#skills)
    - [Provider Tools](#provider-tools)
    - [Sub-Agents](#sub-agents)
    - [Middleware](#middleware)
    - [Anonymous Agents](#anonymous-agents)
    - [Agent Configuration](#agent-configuration)
    - [Provider Options](#provider-options)
    - [Prompt Caching](#prompt-caching)
- [Human Tool Approval](#human-tool-approval)
    - [Complete Approval Flow](#complete-approval-flow)
- [Images](#images)
- [Audio (TTS)](#audio)
- [Transcription (STT)](#transcription)
- [Text Summarization](#text-summarization)
- [Embeddings](#embeddings)
    - [Multimodal Embeddings](#multimodal-embeddings)
    - [Querying Embeddings](#querying-embeddings)
    - [Caching Embeddings](#caching-embeddings)
- [Reranking](#reranking)
    - [Reranking Collections](#reranking-collections)
- [Classification](#classification)
    - [Classifying Images](#classifying-images)
    - [Yes or No Decisions](#yes-or-no-decisions)
    - [Choosing From Collections](#choosing-from-collections)
- [Files](#files)
    - [Using Stored Files in Conversations](#using-stored-files-in-conversations)
- [Vector Stores](#vector-stores)
    - [Adding Files to Stores](#adding-files-to-stores)
    - [Listing Store Documents](#listing-store-documents)
- [Usage](#usage)
- [Failover](#failover)
- [Testing](#testing)
    - [Agents](#testing-agents)
    - [Images](#testing-images)
    - [Audio](#testing-audio)
    - [Transcriptions](#testing-transcriptions)
    - [Embeddings](#testing-embeddings)
    - [Reranking](#testing-reranking)
    - [Classification](#testing-classification)
    - [Files](#testing-files)
    - [Vector Stores](#testing-vector-stores)
- [Events](#events)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Installation](#installation)
    - [Configuration](#configuration)
    - [Custom Base URLs](#custom-base-urls)
    - [OpenAI-Compatible Providers](#openai-compatible-providers)
    - [On-Demand Providers](#on-demand-providers)
    - [Provider Support](#provider-support)
- [Agents](#agents)
    - [Prompting](#prompting)
    - [Conversation Context](#conversation-context)
    - [Structured Output](#structured-output)
    - [Attachments](#attachments)
    - [Streaming](#streaming)
    - [Broadcasting](#broadcasting)
    - [Queueing](#queueing)
    - [Tools](#tools)
    - [Deferred Tool Loading](#deferred-tool-loading)
    - [File Storage Tools](#file-storage-tools)
    - [MCP Tools](#mcp-tools)
    - [Skills](#skills)
    - [Provider Tools](#provider-tools)
    - [Sub-Agents](#sub-agents)
    - [Middleware](#middleware)
    - [Anonymous Agents](#anonymous-agents)
    - [Agent Configuration](#agent-configuration)
    - [Provider Options](#provider-options)
    - [Prompt Caching](#prompt-caching)
- [Human Tool Approval](#human-tool-approval)
    - [Complete Approval Flow](#complete-approval-flow)
- [Images](#images)
- [Audio (TTS)](#audio)
- [Transcription (STT)](#transcription)
- [Text Summarization](#text-summarization)
- [Embeddings](#embeddings)
    - [Multimodal Embeddings](#multimodal-embeddings)
    - [Querying Embeddings](#querying-embeddings)
    - [Caching Embeddings](#caching-embeddings)
- [Reranking](#reranking)
    - [Reranking Collections](#reranking-collections)
- [Classification](#classification)
    - [Classifying Images](#classifying-images)
    - [Yes or No Decisions](#yes-or-no-decisions)
    - [Choosing From Collections](#choosing-from-collections)
- [Files](#files)
    - [Using Stored Files in Conversations](#using-stored-files-in-conversations)
- [Vector Stores](#vector-stores)
    - [Adding Files to Stores](#adding-files-to-stores)
    - [Listing Store Documents](#listing-store-documents)
- [Usage](#usage)
- [Failover](#failover)
- [Testing](#testing)
    - [Agents](#testing-agents)
    - [Images](#testing-images)
    - [Audio](#testing-audio)
    - [Transcriptions](#testing-transcriptions)
    - [Embeddings](#testing-embeddings)
    - [Reranking](#testing-reranking)
    - [Classification](#testing-classification)
    - [Files](#testing-files)
    - [Vector Stores](#testing-vector-stores)
- [Events](#events)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The [Laravel AI SDK](https://github.com/laravel/ai) provides a unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Gemini, and more. With the AI SDK, you can build intelligent agents with tools and structured output, generate images, synthesize and transcribe audio, create vector embeddings, and much more — all using a consistent, Laravel-friendly interface. -->
[Laravel AI SDK](https://github.com/laravel/ai)は、OpenAI、Anthropic、Gemini などの AI プロバイダと連携するための、統一された表現力豊かな API を提供します。AI SDK を使用すると、ツールと構造化出力を備えたインテリジェントなエージェントの構築、画像の生成、音声の合成と文字起こし、ベクトル埋め込みの作成などを、一貫した Laravel に親和性の高いインターフェイスですべて行えます。

<!-- To connect your agents to Slack, Telegram, GitHub, or web chat, use [Laravel Converse](/docs/13.x/converse). To start a new agent with everything already wired together, use [Agent Kit](/docs/13.x/agent-kit). -->
エージェントを Slack、Telegram、GitHub、またはウェブチャットに接続するには、[Laravel Converse](/docs/13.x/converse)を使用します。すべてが接続された状態で新しいエージェントを始めるには、[Agent Kit](/docs/13.x/agent-kit)を使用します。

<a name="installation"></a>
<!-- ## Installation -->
## Installation

<!-- You can install the Laravel AI SDK via Composer: -->
Laravel AI SDK は Composer 経由でインストールできます。

```shell
composer require laravel/ai
```

<!-- Next, you should publish the AI SDK configuration and migration files using the `vendor:publish` Artisan command: -->
次に、`vendor:publish` Artisan コマンドを使用して、AI SDK 構成ファイルと移行ファイルを公開する必要があります。

```shell
php artisan vendor:publish --provider="Laravel\Ai\AiServiceProvider"
```

<!-- Finally, you should run your application's database migrations. This will create a `agent_conversations` and `agent_conversation_messages` table that the AI SDK uses to power its conversation storage: -->
最後に、アプリケーションのデータベース移行を実行する必要があります。これにより、AI SDK が会話を保存するために使用する `agent_conversations` テーブルと `agent_conversation_messages` テーブルが作成されます。

```shell
php artisan migrate
```

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- You may define your AI provider credentials in your application's `config/ai.php` configuration file or as environment variables in your application's `.env` file: -->
AI プロバイダの資格情報は、アプリケーションの `config/ai.php` 構成ファイルで定義することも、アプリケーションの `.env` ファイルで環境変数として定義することもできます。

```ini
ANTHROPIC_API_KEY=
AZURE_OPENAI_API_KEY=
COHERE_API_KEY=
DEEPSEEK_API_KEY=
ELEVENLABS_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=
MISTRAL_API_KEY=
OLLAMA_API_KEY=
OPENAI_API_KEY=
OPENAI_COMPATIBLE_API_KEY=
OPENAI_COMPATIBLE_URL=
OPENROUTER_API_KEY=
JINA_API_KEY=
TYPESAFE_API_KEY=
VOYAGEAI_API_KEY=
XAI_API_KEY=
```

<!-- The default models used for text, images, audio, transcription, and embeddings may also be configured in your application's `config/ai.php` configuration file. -->
テキスト、画像、オーディオ、文字起こし、埋め込みに使用されるデフォルトのモデルは、アプリケーションの `config/ai.php` 構成ファイルで構成することもできます。

<a name="custom-base-urls"></a>
<!-- ### Custom Base URLs -->
### Custom Base URLs

<!-- By default, the Laravel AI SDK connects directly to each provider's public API endpoint. However, you may need to route requests through a different endpoint - for example, when using a proxy service to centralize API key management, implement rate limiting, or route traffic through a corporate gateway. -->
デフォルトでは、Laravel AI SDK は各プロバイダのパブリック API エンドポイントに直接接続します。ただし、プロキシ サービスを使用して API キー管理を一元化したり、レート制限を実装したり、企業ゲートウェイ経由でトラフィックをルーティングしたりする場合など、別のエンドポイントを介してリクエストをルーティングする必要がある場合があります。

<!-- You may configure custom base URLs by adding a `url` parameter to your provider configuration: -->
プロバイダ設定に `url` パラメータを追加することで、カスタム ベース URL を設定できます。

```php
'providers' => [
    'openai' => [
        'driver' => 'openai',
        'key' => env('OPENAI_API_KEY'),
        'url' => env('OPENAI_URL'),
    ],

    'anthropic' => [
        'driver' => 'anthropic',
        'key' => env('ANTHROPIC_API_KEY'),
        'url' => env('ANTHROPIC_URL'),
    ],
],
```

<!-- This is useful when routing requests through a proxy service (such as LiteLLM or Azure OpenAI Gateway) or using alternative endpoints. -->
これは、プロキシ サービス (LiteLLM や Azure OpenAI Gateway など) を介して要求をルーティングする場合、または代替エンドポイントを使用する場合に便利です。

<!-- Custom base URLs are supported for the following providers: OpenAI, Anthropic, Gemini, Groq, Cohere, DeepSeek, xAI, OpenRouter, and TypeSafe. -->
次のプロバイダでは、カスタムのベース URL をサポートしています: OpenAI、Anthropic、Gemini、Groq、Cohere、DeepSeek、xAI、OpenRouter、TypeSafe。

<a name="openai-compatible-providers"></a>
<!-- ### OpenAI-Compatible Providers -->
### OpenAI-Compatible Providers

<!-- If you are using an OpenAI-compatible API, such as LM Studio, vLLM, Together, Fireworks, or a local gateway, you may configure an `openai-compatible` provider. The `url` option is required, while the `key` option is optional and will be sent as a bearer token when present: -->
OpenAI 互換の API を使用している場合は、LM Studio、vLLM、Together、Fireworks、ローカルのゲートウェイなどに対して、`openai-compatible` プロバイダを設定できます。`url` オプションは必須で、`key` オプションは任意です。指定した場合は bearer token として送信されます。

```php
'providers' => [
    'local' => [
        'driver' => 'openai-compatible',
        'url' => env('LOCAL_AI_URL'),
        'key' => env('LOCAL_AI_API_KEY'),
    ],
],
```

<!-- Once configured, you may use the named provider like any other provider: -->
設定後は、他のプロバイダと同じように名前付きプロバイダを使えます。

```php
agent()->prompt('What is Laravel?', provider: 'local', model: 'local-model');
```

<!-- You may also configure a default text model for the provider so that you do not need to pass a model explicitly: -->
プロバイダにデフォルトのテキストモデルも設定しておけば、毎回モデルを明示的に渡す必要がなくなります。

```php
'local' => [
    'driver' => 'openai-compatible',
    'url' => env('LOCAL_AI_URL'),
    'key' => env('LOCAL_AI_API_KEY'),
    'models' => [
        'text' => [
            'default' => env('LOCAL_AI_MODEL'),
        ],
    ],
],
```

<!-- You may add custom HTTP headers to every outgoing request for the provider by defining a `headers` array in its configuration. This is useful when an endpoint requires an additional identifying or authentication header beyond the bearer token: -->
プロバイダへのすべての送信リクエストにカスタム HTTP ヘッダーを追加するには、設定で `headers` 配列を定義します。これは、エンドポイントが bearer トークン以外に識別用または認証用のヘッダーを必要とする場合に便利です。

```php
'local' => [
    'driver' => 'openai-compatible',
    'url' => env('LOCAL_AI_URL'),
    'key' => env('LOCAL_AI_API_KEY'),
    'headers' => [
        'X-Tenant-Id' => env('LOCAL_AI_TENANT_ID'),
    ],
],
```

<!-- OpenAI-compatible providers support text generation, streaming, tools, structured output, image attachments, embeddings, transcription, and classification. If your endpoint requires additional request body fields, provide them using [provider options](#provider-options). -->
OpenAI互換プロバイダは、テキスト生成、ストリーミング、ツール、構造化出力、画像の添付、埋め込み、文字起こし、分類をサポートしています。エンドポイントでリクエストボディに追加のフィールドが必要な場合は、[provider options](#provider-options) を使って指定してください。

<a name="openai-compatible-embeddings"></a>
<!-- #### OpenAI-Compatible Embeddings -->
#### OpenAI-Compatible Embeddings

<!-- Since arbitrary endpoints have no known models, you must configure a default embeddings model to use `embeddings()` with an OpenAI-compatible provider. You may also configure a fixed dimensions value; if omitted, the request is sent without a `dimensions` parameter and the model's native dimensions are used. -->
任意のエンドポイントには既知のモデルがないため、OpenAI互換プロバイダで `embeddings()` を使用するには、デフォルトの embeddings モデルを設定する必要があります。固定の次元数を設定することもできます。省略した場合、リクエストは `dimensions` パラメータなしで送信され、モデル固有の次元数が使用されます。

```php
'local' => [
    'driver' => 'openai-compatible',
    'url' => env('LOCAL_AI_URL'),
    'key' => env('LOCAL_AI_API_KEY'),
    'models' => [
        'embeddings' => [
            'default' => 'text-embedding-qwen3-embedding-0.6b',
            'dimensions' => 1024, // optional
        ],
    ],
],
```

<a name="openai-compatible-transcriptions"></a>
<!-- #### OpenAI-Compatible Transcriptions -->
#### OpenAI-Compatible Transcriptions

<!-- Likewise, you must configure a default transcription model to use `Transcription` with an OpenAI-compatible provider. The audio will be uploaded to the endpoint's `/audio/transcriptions` route as a standard multipart request: -->
同様に、OpenAI互換プロバイダで `Transcription` を使用するためのデフォルトの文字起こしモデルを設定する必要があります。音声は、標準的な multipart リクエストとしてエンドポイントの `/audio/transcriptions` ルートにアップロードされます。

```php
'local' => [
    'driver' => 'openai-compatible',
    'url' => env('LOCAL_AI_URL'),
    'key' => env('LOCAL_AI_API_KEY'),
    'models' => [
        'transcription' => [
            'default' => 'whisper-1',
        ],
    ],
],
```

<!--
> [!NOTE]
> OpenAI-compatible and Groq providers do not support diarization. Invoking the `diarize` method when using these providers will throw an exception.
-->
> [!NOTE]
> OpenAI 互換プロバイダと Groq プロバイダは、話者分離をサポートしていません。これらのプロバイダを使用しているときに`diarize`メソッドを呼び出すと、例外がスローされます。

<a name="openai-compatible-classification"></a>
<!-- #### OpenAI-Compatible Classification -->
#### OpenAI-Compatible Classification

<!-- If your endpoint implements OpenAI's decisions endpoint, you may use [classification](#classification) with an OpenAI-compatible provider. The SDK sends questions to the endpoint's `/decisions` route and supports [image attachments](#classifying-images). Since the SDK does not know which models your endpoint supports, configure a default classification model or pass a model to the `classify` method: -->
エンドポイントが OpenAI の decisions endpoint を実装している場合は、OpenAI 互換プロバイダで [classification](#classification) を使用できます。SDK はエンドポイントの `/decisions` ルートに質問を送信し、[image attachments](#classifying-images) にも対応しています。SDK はエンドポイントがどのモデルに対応しているかを把握していないため、デフォルトの分類モデルを設定するか、`classify` メソッドにモデルを渡してください。

```php
'local' => [
    'driver' => 'openai-compatible',
    'url' => env('LOCAL_AI_URL'),
    'key' => env('LOCAL_AI_API_KEY'),
    'models' => [
        'classification' => [
            'default' => env('LOCAL_AI_MODEL'),
        ],
    ],
],
```

<a name="on-demand-providers"></a>
<!-- ### On-Demand Providers -->
### On-Demand Providers

<!-- Sometimes you may need to use provider credentials that are not defined in your application's configuration file, such as API keys that are stored in your database for each tenant of a multi-tenant application. You may use the `Ai::build` method to create a provider from a configuration array. The array should have the same structure as a provider entry in your application's `config/ai.php` configuration file: -->
マルチテナントアプリケーションの各テナントに対してデータベースに保存された API キーなど、アプリケーションの設定ファイルに定義されていないプロバイダの認証情報を使用する必要がある場合があります。設定配列からプロバイダを作成するには、`Ai::build` メソッドを使用できます。この配列は、アプリケーションの `config/ai.php` 設定ファイルにあるプロバイダエントリと同じ構造にしてください。

```php
use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Ai;

$response = (new SalesCoach)->prompt('Analyze this sales transcript...', provider: [
    Ai::build([
        'driver' => 'anthropic',
        'key' => $user->anthropic_key,
    ]),
]);
```

<!-- On-demand providers may be used anywhere a provider is accepted, including [failover](#failover) lists and when generating images, audio, transcriptions, and embeddings. To specify a model for an on-demand provider, include a `models` array in its configuration: -->
オンデマンドプロバイダは、プロバイダを受け付けるあらゆる場所で使用できます。これには [failover](#failover) リストや、画像、音声、文字起こし、埋め込みを生成する場合も含まれます。オンデマンドプロバイダにモデルを指定するには、設定に `models` 配列を含めます。

```php
$response = (new SalesCoach)->prompt('Analyze this sales transcript...', provider: [
    Ai::build(['driver' => 'anthropic', 'key' => $user->anthropic_key]),
    Ai::build([
        'driver' => 'openai',
        'key' => $user->openai_key,
        'models' => ['text' => ['default' => 'gpt-6']],
    ]),
]);
```

<!-- When an agent should always use an on-demand provider, you may return the provider from the agent's `provider` method. Since the provider is rebuilt when the agent is used, this approach also works well for [queued](#queueing) agents: -->
エージェントで常にオンデマンドプロバイダを使用する場合は、エージェントの `provider` メソッドからプロバイダを返せます。エージェントの使用時にプロバイダが再構築されるため、この方法は [queued](#queueing) エージェントにも適しています。

```php
use Laravel\Ai\Ai;
use Laravel\Ai\Providers\Provider;

public function provider(): Provider
{
    return Ai::build($this->user->aiConfiguration());
}
```

<!--
> [!NOTE]
> You should pass on-demand providers within an array, as shown in the examples above. If you give an on-demand provider a `name` in its configuration array, the name may not match a built-in provider or a provider defined in your `config/ai.php` configuration file.
-->
> [!NOTE]
> 上記の例のように、オンデマンドプロバイダは配列に入れて渡す必要があります。オンデマンドプロバイダの設定配列に`name`を指定する場合、その名前は組み込みプロバイダまたは`config/ai.php`設定ファイルで定義されたプロバイダと一致してはいけません。

<a name="provider-support"></a>
<!-- ### Provider Support -->
### Provider Support

<!-- The AI SDK supports a variety of providers across its features. The following table summarizes which providers are available for each feature: -->
AI SDK は、その機能全体にわたってさまざまなプロバイダをサポートします。次の表は、各機能で利用できるプロバイダをまとめたものです。

<div class="overflow-auto">

<!--
| Feature | Providers |
|---|---|
| Text | OpenAI, OpenAI Compatible, Anthropic, Gemini, Azure, Bedrock, Groq, xAI, DeepSeek, Mistral, Ollama, OpenRouter, Cohere, Laravel Cloud |
| Images | OpenAI, Gemini, xAI, Azure, Bedrock, OpenRouter |
| TTS | OpenAI, ElevenLabs, Gemini, Mistral, OpenRouter |
| STT | OpenAI, OpenAI Compatible, ElevenLabs, Groq, Mistral, Gemini, OpenRouter |
| Embeddings | OpenAI, OpenAI Compatible, Gemini, Azure, Bedrock, Cohere, Mistral, Jina, VoyageAI, Ollama, OpenRouter, Laravel Cloud |
| Reranking | Cohere, Jina, VoyageAI, Bedrock, OpenRouter |
| Classification | OpenAI, OpenAI Compatible, Gemini, TypeSafe, OpenRouter, Laravel Cloud |
| Files | OpenAI, Anthropic, Gemini, Azure, OpenRouter |
-->
| 機能 | プロバイダ |
|---|---|
| テキスト | OpenAI, OpenAI互換, Anthropic, Gemini, Azure, Bedrock, Groq, xAI, DeepSeek, Mistral, Ollama, OpenRouter, Cohere, Laravel Cloud |
| 画像 | OpenAI, Gemini, xAI, Azure, Bedrock, OpenRouter |
| 音声合成 | OpenAI, ElevenLabs, Gemini, Mistral, OpenRouter |
| 音声認識 | OpenAI, OpenAI互換, ElevenLabs, Groq, Mistral, Gemini, OpenRouter |
| 埋め込み | OpenAI, OpenAI互換, Gemini, Azure, Bedrock, Cohere, Mistral, Jina, VoyageAI, Ollama, OpenRouter, Laravel Cloud |
| リランキング | Cohere, Jina, VoyageAI, Bedrock, OpenRouter |
| 分類 | OpenAI, OpenAI互換, Gemini, TypeSafe, OpenRouter, Laravel Cloud |
| ファイル | OpenAI, Anthropic, Gemini, Azure, OpenRouter |

</div>

<!-- The `Laravel\Ai\Enums\Lab` enum may be used to reference providers throughout your code instead of using plain strings: -->
`Laravel\Ai\Enums\Lab` 列挙型は、プレーン文字列を使用する代わりに、コード全体でプロバイダを参照するために使用できます。

```php
use Laravel\Ai\Enums\Lab;

Lab::Anthropic;
Lab::OpenAI;
Lab::OpenAICompatible;
Lab::Gemini;
// ...
```

<a name="agents"></a>
<!-- ## Agents -->
## Agents

<!-- Agents are the fundamental building block for interacting with AI providers in the Laravel AI SDK. Each agent is a dedicated PHP class that encapsulates the instructions, conversation context, tools, and output schema needed to interact with a large language model. Think of an agent as a specialized assistant — a sales coach, a document analyzer, a support bot — that you configure once and prompt as needed throughout your application. -->
エージェントは、Laravel AI SDK で AI プロバイダと対話するための基本的な構成要素です。各エージェントは、大規模な言語モデルと対話するために必要な命令、会話コンテキスト、ツール、出力スキーマをカプセル化する専用の PHP クラスです。エージェントは、一度構成すれば、アプリケーション全体で必要に応じてプロンプトを送信できる、セールス コーチ、ドキュメント アナライザー、サポート ボットなどの専門アシスタントと考えてください。

<!-- You can create an agent via the `make:agent` Artisan command: -->
`make:agent` Artisan コマンドを使用してエージェントを作成できます。

```shell
php artisan make:agent SalesCoach

php artisan make:agent SalesCoach --structured
```

<!-- Within the generated agent class, you can define the system prompt / instructions, message context, available tools, and output schema (if applicable): -->
生成されたエージェント クラス内で、システム プロンプト/指示、メッセージ コンテキスト、利用可能なツール、および出力スキーマ (該当する場合) を定義できます。

```php
<?php

namespace App\Ai\Agents;

use App\Ai\Tools\RetrievePreviousTranscripts;
use App\Models\History;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Messages\Message;
use Laravel\Ai\Promptable;
use Stringable;

class SalesCoach implements Agent, Conversational, HasTools, HasStructuredOutput
{
    use Promptable;

    public function __construct(public User $user) {}

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        return 'You are a sales coach, analyzing transcripts and providing feedback and an overall sales strength score.';
    }

    /**
     * Get the list of messages comprising the conversation so far.
     */
    public function messages(): iterable
    {
        return History::where('user_id', $this->user->id)
            ->latest()
            ->limit(50)
            ->get()
            ->reverse()
            ->map(function ($message) {
                return new Message($message->role, $message->content);
            })->all();
    }

    /**
     * Get the tools available to the agent.
     *
     * @return Tool[]
     */
    public function tools(): iterable
    {
        return [
            new RetrievePreviousTranscripts,
        ];
    }

    /**
     * Get the agent's structured output schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'feedback' => $schema->string()->required(),
            'score' => $schema->integer()->min(1)->max(10)->required(),
        ];
    }
}
```

<a name="prompting"></a>
<!-- ### Prompting -->
### Prompting

<!-- To prompt an agent, first create an instance using the `make` method or standard instantiation, then call `prompt`: -->
エージェントにプロンプトを送信するには、まず `make` メソッドまたは標準のインスタンス化を使用してインスタンスを作成し、次に `prompt` を呼び出します。

```php
$response = (new SalesCoach)
    ->prompt('Analyze this sales transcript...');

return (string) $response;
```

<!-- The `make` method resolves your agent from the container, allowing automatic dependency injection. You may also pass arguments to the agent's constructor: -->
`make` メソッドはコンテナからエージェントを解決し、自動依存注入を可能にします。エージェントのコンストラクターに引数を渡すこともできます。

```php
$agent = SalesCoach::make(user: $user);
```

<!-- By passing additional arguments to the `prompt` method, you may override the default provider, model, or HTTP timeout when prompting: -->
追加の引数を `prompt` メソッドに渡すことで、プロンプトを送信するときにデフォルトのプロバイダ、モデル、または HTTP タイムアウトをオーバーライドできます。

```php
$response = (new SalesCoach)->prompt(
    'Analyze this sales transcript...',
    provider: Lab::Anthropic,
    model: 'claude-sonnet-5',
    timeout: 120,
);
```

<a name="raw-http-responses"></a>
<!-- #### Raw HTTP Responses -->
#### Raw HTTP Responses

<!-- Every response returned from a text-generating agent exposes the raw HTTP response from the underlying provider API call via a `raw` property. This gives you access to provider-specific information that isn't part of the AI SDK's generic response - rate-limit headers, request IDs, or other exact payload fields: -->
テキスト生成エージェントから返されるすべてのレスポンスには、`raw` プロパティを介して、基盤となるプロバイダ API 呼び出しの生の HTTP レスポンスが公開されます。これにより、レート制限ヘッダー、リクエスト ID、その他の正確なペイロードフィールドなど、AI SDK の汎用レスポンスには含まれないプロバイダ固有の情報にアクセスできます。

```php
$response = (new SalesCoach)->prompt('Analyze this sales transcript...');

$response->raw; // Illuminate\Http\Client\Response|null

$response->raw->header('X-RateLimit-Remaining-Requests');
$response->raw->json('id');
```

<!-- In a tool-call loop, each step retains the raw response of its own request: -->
ツール呼び出しループでは、各ステップが自身のリクエストに対する生のレスポンスを保持します。

```php
foreach ($response->steps as $step) {
    $step->raw?->header('X-RateLimit-Remaining-Requests');
}
```

<!-- Image, transcription, embeddings, reranking, classification, and file responses expose the same `raw` property. For example, you may read the cost that OpenRouter reports for a request: -->
画像、文字起こし、埋め込み、リランキング、分類、ファイルの各レスポンスでは、同じ `raw` プロパティを利用できます。たとえば、リクエストに対して OpenRouter が報告するコストを読み取れます。

```php
use Laravel\Ai\Embeddings;

$response = Embeddings::for(['Hello world'])->generate(provider: 'openrouter');

$response->raw?->json('usage.cost');
```

<!-- > **Note:** The `raw` property is `null` when streaming a response, when using the Bedrock provider (which performs its API calls via the AWS SDK instead of an HTTP client), on embeddings that were entirely served from the [cache](#caching-embeddings), on serialized responses, and on faked responses unless one is provided explicitly via `withRawResponse`. -->
> **Note:** レスポンスのストリーミング時、Bedrock プロバイダの使用時（HTTP クライアントではなく AWS SDK を介して API 呼び出しを行います）、完全に[cache](#caching-embeddings)から返された埋め込み、シリアライズされたレスポンス、および`withRawResponse`を介して明示的に指定されていないフェイクレスポンスでは、`raw`プロパティは`null`です。

<a name="conversation-context"></a>
<!-- ### Conversation Context -->
### Conversation Context

<!-- If your agent implements the `Conversational` interface, you may use the `messages` method to return the previous conversation context, if applicable: -->
エージェントが `Conversational` インターフェイスを実装している場合、該当する場合は、`messages` メソッドを使用して前の会話コンテキストを返すことができます。

```php
/**
 * Get the list of messages comprising the conversation so far.
 */
public function messages(): iterable
{
    return $this->user->history()
        ->latest()
        ->limit(50)
        ->get()
        ->reverse()
        ->map(fn ($message) => new Message(
            $message->role, $message->content,
        ))->all();
}
```

<!-- If your agent does not implement the `Conversational` interface, you may use the `withMessages` method to provide the conversation history for a single run, such as a history posted by your application's frontend: -->
エージェントが `Conversational` インターフェースを実装していない場合は、`withMessages` メソッドを使って、1回の実行に会話履歴を提供できます。たとえば、アプリケーションのフロントエンドから投稿された履歴などです。

```php
use Laravel\Ai\Messages\Message;

$response = (new SalesCoach)
    ->withMessages([
        new Message('user', 'Analyze this sales transcript...'),
        new Message('assistant', 'The rep never asked for the close.'),
    ])
    ->prompt('What should they say next time?');
```

<!-- Agents that implement the `Conversational` interface load their own history, so combining the two approaches will throw a `LogicException`. -->
`Conversational` インターフェースを実装するエージェントは独自に履歴を読み込むため、2つのアプローチを組み合わせると `LogicException` がスローされます。

<a name="remembering-conversations"></a>
<!-- #### Remembering Conversations -->
#### Remembering Conversations

<!-- > **Warning:** Before using the `RemembersConversations` trait, you should publish and run the AI SDK migrations using the `vendor:publish` Artisan command. These migrations will create the necessary database tables to store conversations. -->
> **Warning:** `RemembersConversations`トレイトを使用する前に、`vendor:publish` Artisan コマンドを使用して AI SDK のマイグレーションを公開し、実行する必要があります。これらのマイグレーションにより、会話を保存するために必要なデータベーステーブルが作成されます。

<!-- If you would like Laravel to automatically store and retrieve conversation history for your agent, you may use the `RemembersConversations` trait. This trait provides a simple way to persist conversation messages to the database without manually implementing the `Conversational` interface: -->
Laravel にエージェントの会話履歴を自動的に保存および取得させたい場合は、`RemembersConversations` トレイトを使用できます。このトレイトは、`Conversational` インターフェイスを手動で実装せずに、データベースに会話メッセージを永続化する簡単な方法を提供します。

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Concerns\RemembersConversations;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, Conversational
{
    use Promptable, RemembersConversations;

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): string
    {
        return 'You are a sales coach...';
    }
}
```

<!-- When using the `RemembersConversations` trait, do not manually define a `messages` method in your agent class. If a `messages` method is present, it will take precedence over the trait's implementation and conversation history will not be loaded from the database. -->
`RemembersConversations` トレイトを使用する場合は、エージェントクラスに `messages` メソッドを手動で定義しないでください。`messages` メソッドが存在すると、トレイトの実装より優先され、会話履歴がデータベースから読み込まれなくなります。

<!-- To start a new conversation for a user, call the `forUser` method before prompting: -->
ユーザーに対して新しい会話を開始するには、プロンプトを送信する前に `forUser` メソッドを呼び出します。

```php
$response = (new SalesCoach)->forUser($user)->prompt('Hello!');

$conversationId = $response->conversationId;
```

<!-- The conversation ID is returned on the response and can be stored for future reference. If you would like to retrieve all of a user's conversations using Eloquent, you may add the `HasConversations` trait to your user model: -->
会話 ID は応答で返され、将来の参照のために保存できます。 Eloquent を使用してユーザーの会話をすべて取得したい場合は、`HasConversations` トレイトをユーザー モデルに追加できます。

```php
<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Ai\Concerns\HasConversations;

class User extends Authenticatable
{
    use HasConversations;
}
```

<!-- Once the trait has been added to your model, you may retrieve and query the user's conversations via the `conversations` relationship: -->
トレイトをモデルに追加すると、`conversations` リレーションを介してユーザーの会話を取得してクエリできます。

```php
$conversations = $user->conversations()
    ->latest('updated_at')
    ->paginate(20);
```

<!-- To continue an existing conversation, use the `continue` method: -->
既存の会話を続行するには、`continue` メソッドを使用します。

```php
$response = (new SalesCoach)
    ->continue($conversationId, as: $user)
    ->prompt('Tell me more about that.');
```

<!-- The `continueOrStart` method may be used to continue the given conversation, or start a new conversation if the given ID is `null`: -->
指定した ID が `null` の場合は新しい会話を開始し、それ以外の場合は指定した会話を継続するために `continueOrStart` メソッドを使用できます。

```php
$response = (new SalesCoach)
    ->continueOrStart($conversationId, as: $user)
    ->prompt('Hello!');
```

<!-- When using the `RemembersConversations` trait, previous messages are automatically loaded and included in the conversation context when prompting. New messages (both user and assistant) are automatically stored after each interaction. Each response also contains the IDs of the conversation and messages that were stored: -->
`RemembersConversations` トレイトを使用すると、プロンプトを送信する際に過去のメッセージが自動的に読み込まれ、会話のコンテキストに含まれます。新しいメッセージ（ユーザーとアシスタントの両方）は、各やり取りの後に自動的に保存されます。各レスポンスには、保存された会話とメッセージの ID も含まれます。

```php
$response->conversationId;
$response->userMessageId;
$response->assistantMessageId;
```

<!-- By default, the AI SDK generates a title for each new conversation by making an additional AI request. If you would like to disable AI-generated conversation titles, you may set the `ai.conversations.generate_title` configuration option to `false` in your application's `config/ai.php` configuration file: -->
デフォルトでは、AI SDK は追加の AI リクエストを行い、新しい会話ごとにタイトルを生成します。AI による会話タイトルの生成を無効にするには、アプリケーションの `config/ai.php` 設定ファイルで `ai.conversations.generate_title` 設定オプションを `false` に設定します。

```php
'conversations' => [
    'generate_title' => false,
],
```

<!-- When AI-generated conversation titles are disabled, a truncated version of the initial prompt will be used as the conversation's title instead. -->
AI による会話タイトルの生成を無効にすると、代わりに最初のプロンプトを短縮したものが会話のタイトルとして使用されます。

<a name="conversation-participants"></a>
<!-- #### Conversation Participants -->
#### Conversation Participants

<!-- Although users are the most common conversation participants, conversations may belong to any Eloquent model. Use the `forParticipant` method to start a conversation for another type of model: -->
ユーザーが会話の参加者になることが最も一般的ですが、会話は任意の Eloquent モデルに属することができます。別の種類のモデルで会話を開始するには、`forParticipant` メソッドを使用します。

```php
$response = (new SalesCoach)
    ->forParticipant($team)
    ->prompt('Review our latest sales results.');
```

<!-- The participant's morph class and primary key are stored with the conversation. Therefore, models of different types that have the same primary key, such as `User` ID `1` and `Team` ID `1`, have separate conversation histories. The `forUser` method is an alias for `forParticipant`. -->
参加者の morph クラスと主キーは会話とともに保存されます。そのため、`User` ID `1` と `Team` ID `1` のように主キーが同じでも型が異なるモデルは、それぞれ別の会話履歴を持ちます。`forUser` メソッドは `forParticipant` のエイリアスです。

<!-- You may continue the participant's most recent conversation with the agent using the `continueLastConversation` method. Conversations are scoped to the agent, so only conversations that the agent participated in will be continued: -->
`continueLastConversation` メソッドを使うと、参加者がエージェントと行った直近の会話を続けられます。会話はエージェント単位で管理されるため、そのエージェントが参加した会話だけが続行されます。

```php
$response = (new SalesCoach)
    ->continueLastConversation($team)
    ->prompt('Tell me more about that.');
```

<!-- When continuing a specific conversation, pass the participant to the `continue` method: -->
特定の会話を続ける場合は、参加者を `continue` メソッドに渡します。

```php
$response = (new SalesCoach)
    ->continue($conversationId, as: $team)
    ->prompt('Tell me more about that.');
```

<!-- The `HasConversations` trait may be added to any Eloquent model that participates in conversations. The resulting `conversations` relationship is a polymorphic relationship scoped to that model's type and primary key. You may also access the participant that owns a conversation through its inverse relationship: -->
会話に参加する任意の Eloquent モデルに `HasConversations` トレイトを追加できます。これにより作成される `conversations` リレーションは、そのモデルのタイプと主キーにスコープされたポリモーフィックリレーションです。また、逆リレーションを通じて会話を所有する参加者にもアクセスできます。

```php
$conversations = $team->conversations;

$participant = $conversation->participant;
```

<!-- If your application uses multiple participant model types, you should consider defining an [Eloquent morph map](/docs/13.x/eloquent-relationships#custom-polymorphic-types) so that stored participant types are not coupled to your model class names. -->
アプリケーションで複数の参加者モデルの種類を使用している場合は、保存される参加者タイプがモデルクラス名に依存しないよう、[Eloquent morph map](/docs/13.x/eloquent-relationships#custom-polymorphic-types) の定義を検討してください。

<!--
> [!WARNING]
> The `continue` and `continueOrStart` methods do not verify that the given participant owns the conversation. Your application should authorize access to the conversation before continuing it.
-->
> [!WARNING]
> `continue`メソッドと`continueOrStart`メソッドは、指定された参加者が会話の所有者であることを検証しません。アプリケーションでは、会話を続行する前にその会話へのアクセスを認可する必要があります。

<a name="inspecting-stored-conversations"></a>
<!-- #### Inspecting Stored Conversations -->
#### Inspecting Stored Conversations

<!-- When displaying a conversation to your users, you often need details such as message IDs, timestamps, and tool calls. You may resolve the conversation store from the service container to read the stored messages without querying the AI SDK's tables directly: -->
ユーザーに会話を表示する際は、メッセージ ID、タイムスタンプ、ツール呼び出しなどの詳細が必要になることがよくあります。AI SDK のテーブルを直接クエリすることなく、サービスコンテナから会話ストアを解決して保存済みのメッセージを読み取れます。

```php
use Laravel\Ai\Contracts\ConversationStore;

$store = app(ConversationStore::class);
```

<!-- Messages are paginated newest first using a cursor and are returned as `StoredMessage` instances, which contain each message's ID, timestamps, usage, metadata, and attachments: -->
メッセージはカーソルを使用して新しいものから順にページネーションされ、各メッセージの ID、タイムスタンプ、使用量、メタデータ、添付ファイルを含む `StoredMessage` インスタンスとして返されます。

```php
$messages = $store->paginateConversationMessages($conversationId, perPage: 25);

foreach ($messages as $message) {
    $message->id;
    $message->role;
    $message->content;
    $message->createdAt;
    $message->usage;
    $message->status;
}
```

<!-- Each turn, which consists of a user prompt and the assistant's reply, is stored as a list of steps. A step is a single request to the provider, so a turn in which the model calls tools will contain several steps. Each tool result is recorded on the tool call that produced it. The `toolCalls`, `providerToolCalls`, and `toolResults` methods flatten these steps in order, so you do not need to traverse them yourself: -->
各ターンは、ユーザーのプロンプトとアシスタントの返信で構成され、ステップのリストとして保存されます。1つのステップはプロバイダへの単一のリクエストです。そのため、モデルがツールを呼び出すターンには複数のステップが含まれます。各ツールの結果は、その結果を生成したツール呼び出しに記録されます。`toolCalls`、`providerToolCalls`、`toolResults` メソッドは、これらのステップを順番に平坦化するため、自分でたどる必要はありません。

```php
$message->steps;

$message->toolCalls();
$message->providerToolCalls();
$message->toolResults();
```

<!-- A tool call contains a `result` once it has been executed. Tool calls that contain an `approval_reason` but no `result` are still awaiting a [tool approval](#human-tool-approval). -->
ツール呼び出しは、実行されると `result` を含みます。`approval_reason` は含むものの `result` を含まないツール呼び出しは、まだ [tool approval](#human-tool-approval) を待機中です。

<!-- The `status` property contains a `Laravel\Ai\Enums\MessageStatus` instance. A turn that failed partway through is stored as `Failed` along with the steps it had already completed, so tool calls that ran before the failure remain in the history. When the conversation continues, any tool call without a recorded result is sent to the model marked as interrupted, since Laravel cannot determine whether it ran. -->
`status` プロパティには、`Laravel\Ai\Enums\MessageStatus` のインスタンスが含まれます。途中で失敗したターンは、それまでに完了したステップとともに `Failed` として保存されるため、失敗する前に実行されたツール呼び出しは履歴に残ります。会話を続行するとき、実行結果が記録されていないツール呼び出しは、中断されたものとしてモデルに送信されます。Laravel には、そのツール呼び出しが実行されたかどうかを判断できないためです。

<!-- Before continuing a conversation via an ID provided by your application's frontend, you should verify that the conversation was stored for the given participant: -->
アプリケーションのフロントエンドから提供された ID を使って会話を続行する前に、その会話が指定された参加者のものとして保存されていることを確認してください。

```php
abort_unless($store->conversationBelongsTo(
    $conversationId, $user->getMorphClass(), $user->getKey()
), 403);
```

<!-- If the most recent turn is paused awaiting [tool approval](#human-tool-approval), you may render its pending tool calls after a page reload without resuming the run: -->
最新のターンが [tool approval](#human-tool-approval) の承認待ちで一時停止している場合は、実行を再開せずにページを再読み込みした後、保留中のツール呼び出しを表示できます。

```php
foreach ($store->pendingApprovalsFor($conversationId) as $approval) {
    // $approval->id, $approval->tool, $approval->arguments, $approval->reason...
}
```

<!-- These methods are defined by the `PaginatesConversations`, `VerifiesConversationOwnership`, and `ResolvesPendingApprovals` contracts. The included database store implements all three, while a custom store may implement only the contracts it needs. -->
これらのメソッドは、`PaginatesConversations`、`VerifiesConversationOwnership`、`ResolvesPendingApprovals` の各コントラクトで定義されています。付属のデータベースストアは3つすべてを実装していますが、カスタムストアでは必要なコントラクトのみを実装できます。

<a name="structured-output"></a>
<!-- ### Structured Output -->
### Structured Output

<!-- If you would like your agent to return structured output, implement the `HasStructuredOutput` interface, which requires that your agent define a `schema` method: -->
エージェントが構造化された出力を返すようにするには、`HasStructuredOutput` インターフェイスを実装します。これには、エージェントが `schema` メソッドを定義する必要があります。

```php
<?php

namespace App\Ai\Agents;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, HasStructuredOutput
{
    use Promptable;

    // ...

    /**
     * Get the agent's structured output schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'score' => $schema->integer()->required(),
        ];
    }
}
```

<!-- When prompting an agent that returns structured output, you can access the returned `StructuredAgentResponse` like an array: -->
構造化された出力を返すエージェントにプロンプトを送信すると、返された `StructuredAgentResponse` に配列のようにアクセスできます。

```php
$response = (new SalesCoach)->prompt('Analyze this sales transcript...');

return $response['score'];
```

<a name="structured-output-nested-objects"></a>
<!-- #### Nested Objects -->
#### Nested Objects

<!-- To define nested structured output, use the `object` method with a closure: -->
ネストされた構造化出力を定義するには、クロージャを指定した `object` メソッドを使用します。

```php
<?php

namespace App\Ai\Agents;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, HasStructuredOutput
{
    use Promptable;

    // ...

    /**
     * Get the agent's structured output schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'score' => $schema->integer()->required(),
            'metadata' => $schema->object(fn ($schema) => [
                'confidence' => $schema->string()->enum(['low', 'medium', 'high'])->required(),
                'language' => $schema->string()->required(),
            ])->required(),
        ];
    }
}
```

<a name="structured-output-arrays-of-objects"></a>
<!-- #### Arrays of Objects -->
#### Arrays of Objects

<!-- If your agent should return a list of structured items, combine the `array` and `object` methods: -->
エージェントが構造化アイテムのリストを返す必要がある場合は、`array` メソッドと `object` メソッドを組み合わせます。

```php
public function schema(JsonSchema $schema): array
{
    return [
        'feedback' => $schema->array()
            ->items(
                $schema->object(fn ($schema) => [
                    'comment' => $schema->string()->required(),
                    'score' => $schema->integer()->required(),
                ])
            )
            ->required(),
    ];
}
```

<!-- If a value may match one of several schemas, use the `anyOf` method: -->
値が複数のスキーマのいずれかに一致する可能性がある場合は、`anyOf` メソッドを使用します。

```php
public function schema(JsonSchema $schema): array
{
    return [
        'content' => $schema->anyOf([
            $schema->object(fn ($schema) => [
                'type' => $schema->string()->enum(['article'])->required(),
                'title' => $schema->string()->required(),
            ]),
            $schema->object(fn ($schema) => [
                'type' => $schema->string()->enum(['image'])->required(),
                'url' => $schema->string()->required(),
            ]),
        ])->required(),
    ];
}
```

<a name="attachments"></a>
<!-- ### Attachments -->
### Attachments

<!-- When prompting, you may also pass attachments with the prompt to allow the model to inspect images and documents: -->
プロンプトを送信するときに、プロンプトとともに添付ファイルを渡して、モデルが画像やドキュメントを検査できるようにすることもできます。

```php
use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Files;

$response = (new SalesCoach)->prompt(
    'Analyze the attached sales transcript...',
    attachments: [
        Files\Document::fromStorage('transcript.pdf'), // Attach a document from a filesystem disk...
        Files\Document::fromPath('/home/laravel/transcript.md'), // Attach a document from a local path...
        $request->file('transcript'), // Attach an uploaded file...
    ]
);
```

<!-- Likewise, the `Laravel\Ai\Files\Image` class may be used to attach images to a prompt: -->
同様に、`Laravel\Ai\Files\Image` クラスを使用して、プロンプトに画像を添付できます。

```php
use App\Ai\Agents\ImageAnalyzer;
use Laravel\Ai\Files;

$response = (new ImageAnalyzer)->prompt(
    'What is in this image?',
    attachments: [
        Files\Image::fromStorage('photo.jpg'), // Attach an image from a filesystem disk...
        Files\Image::fromPath('/home/laravel/photo.jpg'), // Attach an image from a local path...
        $request->file('photo'), // Attach an uploaded file...
    ]
);
```

<a name="streaming"></a>
<!-- ### Streaming -->
### Streaming

<!-- You may stream an agent's response by invoking the `stream` method. The returned `StreamableAgentResponse` may be returned from a route to automatically send a streaming response (SSE) to the client: -->
`stream` メソッドを呼び出すことで、エージェントの応答をストリーミングできます。返された `StreamableAgentResponse` をルートから返すと、ストリーミング応答 (SSE) がクライアントに自動的に送信されます。

```php
use App\Ai\Agents\SalesCoach;

Route::get('/coach', function () {
    return (new SalesCoach)->stream('Analyze this sales transcript...');
});
```

<!-- The `then` method may be used to provide a closure that will be invoked when the entire response has been streamed to the client: -->
`then` メソッドは、応答全体がクライアントにストリーミングされたときに呼び出されるクロージャを提供するために使用できます。

```php
use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Responses\StreamedAgentResponse;

Route::get('/coach', function () {
    return (new SalesCoach)
        ->stream('Analyze this sales transcript...')
        ->then(function (StreamedAgentResponse $response) {
            // $response->text, $response->events, $response->usage...
        });
});
```

<!-- Alternatively, you may iterate through the streamed events manually: -->
あるいは、ストリーミングされたイベントを手動で反復処理することもできます。

```php
$stream = (new SalesCoach)->stream('Analyze this sales transcript...');

foreach ($stream as $event) {
    // ...
}
```

<!-- The response also contains the model's reasoning and any sources it cited. Both are stored with the assistant message when using the `RemembersConversations` trait: -->
レスポンスには、モデルの推論と引用したソースも含まれます。`RemembersConversations` トレイトを使用すると、これらはアシスタントメッセージとともに保存されます。

```php
use Laravel\Ai\Responses\StreamedAgentResponse;

(new SalesCoach)
    ->stream('Analyze this sales transcript...')
    ->then(function (StreamedAgentResponse $response) {
        $response->reasoning; // '' unless the model returned reasoning text...
        $response->meta->citations;
    });
```

<!-- Reasoning is also available on responses returned by the `prompt` method. -->
`prompt` メソッドが返すレスポンスでは、推論も利用できます。

<a name="streaming-using-the-vercel-ai-sdk-protocol"></a>
<a name="stream-protocols"></a>
<!-- #### Stream Protocols -->
#### Stream Protocols

<!-- By default, streamed responses use the AI SDK's own event format. However, you may use a frontend streaming protocol instead, which allows you to pair your agent with an existing chat interface rather than building your own. -->
デフォルトでは、ストリーミングされたレスポンスに AI SDK 独自のイベント形式を使用します。ただし、代わりにフロントエンドのストリーミングプロトコルを使用することもできます。これにより、独自のチャットインターフェースを構築するのではなく、既存のチャットインターフェースとエージェントを組み合わせられます。

<!-- You may stream the events using the [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) by invoking the `usingVercelDataProtocol` method on the streamable response: -->
ストリーミング可能な応答で `usingVercelDataProtocol` メソッドを呼び出すことにより、[Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) を使用してイベントをストリーミングできます。

```php
use App\Ai\Agents\SalesCoach;

Route::get('/coach', function () {
    return (new SalesCoach)
        ->stream('Analyze this sales transcript...')
        ->usingVercelDataProtocol();
});
```

<!-- You may pass a message ID if your application's frontend assigns its own: -->
アプリケーションのフロントエンドで独自のメッセージ ID を割り当てている場合は、そのメッセージ ID を渡すこともできます。

```php
->usingVercelDataProtocol($request->string('messageId'));
```

<!-- Alternatively, the `usingAgentUserInteractionProtocol` method may be used to stream using the [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com): -->
別の方法として、[Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) を使用してストリーミングするには、`usingAgentUserInteractionProtocol` メソッドを利用できます。

```php
Route::post('/coach', function (Request $request) {
    return (new SalesCoach)
        ->forUser($request->user())
        ->stream($request->string('prompt'))
        ->usingAgentUserInteractionProtocol();
});
```

<!-- The `threadId` and `runId` arguments are optional and default to the conversation ID and the invocation ID: -->
`threadId` と `runId` の引数はオプションで、省略すると会話 ID と呼び出し ID がデフォルト値として使用されます：

```php
->usingAgentUserInteractionProtocol(
    threadId: $request->input('threadId'),
    runId: $request->input('runId'),
);
```

<!-- To use a protocol that the AI SDK does not implement, you may pass your own `Laravel\Ai\Streaming\Protocols\StreamProtocol` implementation to the `usingProtocol` method: -->
AI SDK が実装していないプロトコルを使用するには、独自の `Laravel\Ai\Streaming\Protocols\StreamProtocol` 実装を `usingProtocol` メソッドに渡します。

```php
use App\Ai\Protocols\CustomProtocol;

return (new SalesCoach)
    ->stream('Analyze this sales transcript...')
    ->usingProtocol(new CustomProtocol);
```

<a name="chat-requests"></a>
<a name="frontend-integration"></a>
<!-- #### Frontend Integration -->
#### Frontend Integration

<!-- To add a chat interface to your application's pages, use the [Laravel Converse web chat](/docs/13.x/converse#web-chat). -->
アプリケーションのページにチャットインターフェースを追加するには、[Laravel Converse web chat](/docs/13.x/converse#web-chat)を使用します。

<!-- If you're building your own interface with a library such as Vercel's `useChat` or CopilotKit, your application only needs to handle the requests it sends. Each request contains the conversation history, the newest user message, and any tool approval responses. -->
Vercelの`useChat`やCopilotKitなどのライブラリを使って独自のインターフェースを構築する場合、アプリケーションはそのインターフェースが送信するリクエストだけを処理すれば十分です。各リクエストには会話履歴、最新のユーザーメッセージ、ツールの承認に対する応答が含まれます。

<!-- The `Vercel::chat` and `AgentUserInteraction::chat` methods convert such a request into an object that may be passed directly to an agent's `stream` method: -->
`Vercel::chat`メソッドと`AgentUserInteraction::chat`メソッドは、このようなリクエストをエージェントの`stream`メソッドに直接渡せるオブジェクトに変換します。

```php
use Laravel\Ai\Vercel\Vercel;

Route::post('/chat', function (Request $request) {
    $chat = Vercel::chat($request);

    return (new SupportAgent)
        ->withMessages($chat->history())
        ->stream($chat)
        ->usingProtocol($chat->protocol());
});
```

<!-- If the request contains [approval decisions](#human-tool-approval), the agent will resume using those decisions. Otherwise, the agent is prompted with the request's newest user message and attachments. The `protocol` method returns the protocol used by the client. -->
リクエストに [approval decisions](#human-tool-approval) が含まれている場合、エージェントはその決定を使用して処理を再開します。それ以外の場合、エージェントにはリクエストに含まれる最新のユーザーメッセージと添付ファイルが提示されます。`protocol` メソッドは、クライアントが使用したプロトコルを返します。

<!--
> [!NOTE]
> Agents that implement the `Conversational` interface load their own history, so the `withMessages` method may be omitted.
-->
> [!NOTE]
> `Conversational`インターフェースを実装するエージェントは自分自身の履歴を読み込むため、`withMessages`メソッドは省略できます。

<!-- The `AgentUserInteraction::chat` method provides the same API for AG-UI clients, in addition to the request's thread and run IDs: -->
`AgentUserInteraction::chat` メソッドは、リクエストのスレッドIDと実行IDに加えて、AG-UI クライアントにも同じ API を提供します。

```php
use Laravel\Ai\AgentUserInteraction\AgentUserInteraction;

$chat = AgentUserInteraction::chat($request);

$chat->threadId();
$chat->runId();
```

<!-- You may also convert stored messages back into the format a client expects, allowing the client to display a previous conversation, such as after a page reload: -->
保存されたメッセージをクライアントが期待する形式に戻すこともできます。これにより、ページを再読み込みした後などに、クライアントで以前の会話を表示できます。

```php
$messages = $conversation->messages()->oldest()->get();

return ['messages' => Vercel::toUiMessages($messages)];
```

<!-- The `AgentUserInteraction::toClientState` method performs the same conversion for AG-UI clients, in addition to returning any pending approval interrupts: -->
`AgentUserInteraction::toClientState` メソッドは、保留中の承認割り込みを返すことに加えて、AG-UI クライアントに対しても同じ変換を実行します。

```php
return AgentUserInteraction::toClientState($messages);
```

<a name="broadcasting"></a>
<!-- ### Broadcasting -->
### Broadcasting

<!-- You may broadcast streamed events in a few different ways. First, you can simply invoke the `broadcast` or `broadcastNow` method on a streamed event: -->
ストリーミング イベントは、いくつかの異なる方法でブロードキャストできます。まず、ストリーミング イベントで `broadcast` メソッドまたは `broadcastNow` メソッドを呼び出すだけです。

```php
use App\Ai\Agents\SalesCoach;
use Illuminate\Broadcasting\Channel;

$stream = (new SalesCoach)->stream('Analyze this sales transcript...');

foreach ($stream as $event) {
    $event->broadcast(new Channel('channel-name'));
}
```

<!-- Or, you can invoke an agent's `broadcastOnQueue` method to queue the agent operation and broadcast the streamed events as they are available: -->
または、エージェントの `broadcastOnQueue` メソッドを呼び出して、エージェントの操作をキューに入れ、ストリーミング イベントが利用可能になったときにブロードキャストすることもできます。

```php
(new SalesCoach)->broadcastOnQueue(
    'Analyze this sales transcript...',
    new Channel('channel-name'),
);
```

<!-- Each event is broadcast under its type, such as `stream_start`, `text_delta`, `tool_call`, `tool_result`, and `stream_end`. Errors returned by the provider are always broadcast as `error`, and the provider's own error code is available in the payload's `type` key. When a queued broadcast fails, a `stream_failed` event is broadcast so your frontend can stop waiting for the response. Since these are [custom broadcast names](/docs/13.x/broadcasting#broadcast-name), you should prefix them with a `.` when [listening with Laravel Echo](/docs/13.x/broadcasting#listening-for-events): -->
イベントはそれぞれのタイプでブロードキャストされます。たとえば、`stream_start`、`text_delta`、`tool_call`、`tool_result`、`stream_end` です。プロバイダから返されたエラーは常に `error` としてブロードキャストされ、プロバイダ固有のエラーコードはペイロードの `type` キーで確認できます。キューに入れたブロードキャストが失敗すると、`stream_failed` イベントがブロードキャストされるため、フロントエンドで応答を待つ処理を停止できます。これらのイベントは[custom broadcast names](/docs/13.x/broadcasting#broadcast-name)を使うため、[listening with Laravel Echo](/docs/13.x/broadcasting#listening-for-events)の説明に従ってイベントを受信する際は、イベント名の先頭に `.` を付けてください。

```js
Echo.channel('channel-name')
    .listen('.text_delta', (event) => {
        // event.delta...
    })
    .listen('.error', (event) => {
        // event.type, event.message...
    })
    .listen('.stream_failed', (event) => {
        // ...
    });
```

<a name="skipping-oversized-events"></a>
<!-- #### Skipping Oversized Events -->
#### Skipping Oversized Events

<!-- Some broadcasting platforms limit WebSocket messages to around 10KB. Data-heavy stream events, like large tool results, can exceed this limit and cause broadcasting to fail. You may exclude specific event types from broadcasting using the `WithoutBroadcasting` attribute: -->
一部のブロードキャストプラットフォームでは、WebSocket メッセージのサイズが 10KB 前後に制限されています。大きなツール結果のようにデータ量の多いストリームイベントは、この制限を超えてブロードキャストに失敗することがあります。`WithoutBroadcasting` 属性を使うと、特定のイベント型をブロードキャスト対象から除外できます。

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Attributes\WithoutBroadcasting;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Promptable;
use Laravel\Ai\Streaming\Events\ToolCall;
use Laravel\Ai\Streaming\Events\ToolResult;

#[WithoutBroadcasting(ToolCall::class, ToolResult::class)]
class SearchAgent implements Agent, HasTools
{
    use Promptable;

    // ...
}
```

<!-- The excluded events are never broadcast, but they are still persisted to the `agent_conversation_messages` table, so your frontend can load the full tool data after the stream completes. This works for both queued (`broadcastOnQueue`) and synchronous (`broadcast` / `broadcastNow`) broadcasting. -->
除外したイベントは一切ブロードキャストされませんが、`agent_conversation_messages` テーブルには保存されるため、ストリームの完了後にフロントエンドで完全なツールデータを読み込めます。これは、キューを使う場合の `broadcastOnQueue` と、同期的な `broadcast` / `broadcastNow` の両方で機能します。

<a name="queueing"></a>
<!-- ### Queueing -->
### Queueing

<!-- Using an agent's `queue` method, you may prompt the agent, but allow it to process the response in the background, keeping your application feeling fast and responsive. The `then` and `catch` methods may be used to register closures that will be invoked when a response is available or if an exception occurs: -->
エージェントの `queue` メソッドを使用すると、エージェントにプロンプトを送信し、応答をバックグラウンドで処理させることで、アプリケーションの高速性と応答性を維持できます。 `then` メソッドと `catch` メソッドは、応答が利用可能な場合、または例外が発生した場合に呼び出されるクロージャを登録するために使用できます。

```php
use Illuminate\Http\Request;
use Laravel\Ai\Responses\AgentResponse;
use Throwable;

Route::post('/coach', function (Request $request) {
    (new SalesCoach)
        ->queue($request->input('transcript'))
        ->then(function (AgentResponse $response) {
            // ...
        })
        ->catch(function (Throwable $e) {
            // ...
        });

    return back();
});
```

<a name="tools"></a>
<!-- ### Tools -->
### Tools

<!-- Tools may be used to give agents additional functionality that they can utilize while responding to prompts. Tools can be created using the `make:tool` Artisan command: -->
ツールを使用して、エージェントがプロンプトに応答する際に利用できる追加機能を提供できます。ツールは、`make:tool` Artisan コマンドを使用して作成できます。

```shell
php artisan make:tool RandomNumberGenerator
```

<!-- The generated tool will be placed in your application's `app/Ai/Tools` directory. Each tool contains a `handle` method that will be invoked by the agent when it needs to utilize the tool: -->
生成されたツールは、アプリケーションの `app/Ai/Tools` ディレクトリに配置されます。各ツールには、ツールを利用する必要があるときにエージェントによって呼び出される `handle` メソッドが含まれています。

```php
<?php

namespace App\Ai\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class RandomNumberGenerator implements Tool
{
    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'This tool may be used to generate cryptographically secure random numbers.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        return (string) random_int($request['min'], $request['max']);
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'min' => $schema->integer()->min(0)->required(),
            'max' => $schema->integer()->required(),
        ];
    }
}
```

<!-- Once you have defined your tool, you may return it from the `tools` method of any of your agents: -->
ツールを定義したら、エージェントの `tools` メソッドからツールを返すことができます。

```php
use App\Ai\Tools\RandomNumberGenerator;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        new RandomNumberGenerator,
    ];
}
```

<a name="runtime-tool-overrides"></a>
<!-- #### Runtime Tool Overrides -->
#### Runtime Tool Overrides

<!-- The `withTools` method may be used to replace the tools declared by an agent instance. This is useful for per-tenant or feature-flagged tool sets: -->
`withTools` メソッドを使用すると、エージェントインスタンスで宣言されているツールを置き換えられます。これは、テナントごと、または機能フラグで切り替えるツールセットに便利です。

```php
$response = (new SupportAgent)
    ->withTools([new LookupOrder])
    ->prompt('Where is order 12345?');
```

<!-- You may also pass a closure, which receives the agent's declared tools, allowing you to append to or filter them: -->
クロージャを渡すこともできます。このクロージャにはエージェントが宣言したツールが渡されるため、ツールを追加したり、絞り込んだりできます。

```php
$response = (new SupportAgent)
    ->withTools(fn (array $tools) => [...$tools, new LookupOrder])
    ->prompt('Where is order 12345?');
```

<a name="validating-tool-arguments"></a>
<!-- #### Validating Tool Arguments -->
#### Validating Tool Arguments

<!-- Although your tool's schema constrains the arguments a model may provide, you may validate the incoming arguments using the request's `validate` method: -->
ツールのスキーマによってモデルが指定できる引数は制限されますが、リクエストの `validate` メソッドを使って受け取った引数をバリデーションできます。

```php
public function handle(Request $request): Stringable|string
{
    $validated = $request->validate([
        'city' => 'required|string',
        'days' => 'required|integer|max:7',
    ]);

    return $this->forecast($validated['city'], $validated['days']);
}
```

<!-- When validation fails, the validation messages are returned to the model as the tool's result, allowing it to correct the arguments and call the tool again. -->
バリデーションに失敗すると、バリデーションメッセージがツールの結果としてモデルに返されます。これにより、モデルは引数を修正してツールを再度呼び出せます。

<a name="repairing-tool-calls"></a>
<!-- #### Repairing Tool Calls -->
#### Repairing Tool Calls

<!-- Use the `RepairToolCalls` attribute to let an agent recover when a model calls an unknown local tool. Laravel returns the failed call to the model with the names of the available local tools, allowing it to correct the call: -->
`RepairToolCalls` 属性を使用すると、モデルが未知のローカルツールを呼び出した場合に、エージェントが復旧できるようになります。Laravel は利用可能なローカルツールの名前とともに失敗した呼び出しをモデルへ返すため、モデルは呼び出しを修正できます。

```php
use Laravel\Ai\Attributes\RepairToolCalls;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Promptable;

#[RepairToolCalls]
class SupportAgent implements Agent, HasTools
{
    use Promptable;

    // ...
}
```

<!-- When Laravel derives the maximum number of steps automatically, this attribute adds one step for the repaired call. Explicit `MaxSteps` limits are unchanged. -->
Laravel がステップの最大数を自動的に算出する場合、この属性によって修復された呼び出し用のステップが1つ追加されます。明示的に指定した `MaxSteps` の制限は変わりません。

<a name="handling-tool-failures"></a>
<!-- #### Handling Tool Failures -->
#### Handling Tool Failures

<!-- When a tool throws an exception, the agent's run continues. The exception is reported to your application's exception handler, a `ToolFailed` [event](#events) is dispatched, and the model receives the failure as the tool's result, allowing it to explain what went wrong or try another approach. For example, if a tool throws an exception with the message "Order 1234 can no longer be refunded.", the model receives: -->
ツールで例外が発生しても、エージェントの実行は続行されます。例外はアプリケーションの例外ハンドラに報告され、`ToolFailed` [event](#events) がディスパッチされます。また、モデルはツールの結果として失敗内容を受け取るため、何が問題だったのかを説明したり、別の方法を試したりできます。たとえば、ツールが「Order 1234 can no longer be refunded.」というメッセージの例外をスローすると、モデルは次の内容を受け取ります。

```text
The tool call failed: Order 1234 can no longer be refunded.
```

<!-- The failed result is available through the response's `toolResults`, and streamed responses emit it as a failed `tool_result` event. [Sub-agents](#sub-agents) used as tools are handled the same way when they throw. -->
失敗した結果はレスポンスの `toolResults` から取得でき、ストリーミングレスポンスでは失敗した `tool_result` イベントとして送出されます。ツールとして使用する [Sub-agents](#sub-agents) が例外をスローした場合も、同じように処理されます。

<a name="similarity-search"></a>
<!-- #### Similarity Search -->
#### Similarity Search

<!-- The `SimilaritySearch` tool allows agents to search for documents similar to a given query using vector embeddings stored in your database. This is useful for retrieval-augmented generation (RAG) when you want to give agents access to search your application's data. -->
`SimilaritySearch` ツールを使用すると、エージェントはデータベースに保存されているベクトル埋め込みを使用して、特定のクエリに類似したドキュメントを検索できます。これは、アプリケーションのデータを検索するためのアクセス権をエージェントに付与する場合の検索拡張生成 (RAG) に役立ちます。

<!-- The simplest way to create a similarity search tool is using the `usingModel` method with an Eloquent model that has vector embeddings: -->
類似性検索ツールを作成する最も簡単な方法は、ベクトル埋め込みを含む Eloquent モデルで `usingModel` メソッドを使用することです。

```php
use App\Models\Document;
use Laravel\Ai\Tools\SimilaritySearch;

public function tools(): iterable
{
    return [
        SimilaritySearch::usingModel(Document::class, 'embedding'),
    ];
}
```

<!-- The first argument is the Eloquent model class, and the second argument is the column containing the vector embeddings. -->
最初の引数は Eloquent モデル クラスで、2 番目の引数はベクトル エンベディングを含む列です。

<!-- You may also provide a minimum similarity threshold between `0.0` and `1.0` and a closure to customize the query: -->
`0.0` と `1.0` の間の最小類似性しきい値とクロージャを指定して、クエリをカスタマイズすることもできます。

```php
SimilaritySearch::usingModel(
    model: Document::class,
    column: 'embedding',
    minSimilarity: 0.7,
    limit: 10,
    query: fn ($query) => $query->where('published', true),
),
```

<!-- For more control, you may create a similarity search tool with a custom closure that returns the search results: -->
さらに制御するには、検索結果を返すカスタム クロージャを含む類似性検索ツールを作成できます。

```php
use App\Models\Document;
use Laravel\Ai\Tools\SimilaritySearch;

public function tools(): iterable
{
    return [
        new SimilaritySearch(using: function (string $query) {
            return Document::query()
                ->where('user_id', $this->user->id)
                ->whereVectorSimilarTo('embedding', $query)
                ->limit(10)
                ->get();
        }),
    ];
}
```

<!-- You may customize the tool's description using the `withDescription` method: -->
`withDescription` メソッドを使用してツールの説明をカスタマイズできます。

```php
SimilaritySearch::usingModel(Document::class, 'embedding')
    ->withDescription('Search the knowledge base for relevant articles.'),
```

<a name="deferred-tool-loading"></a>
<!-- ### Deferred Tool Loading -->
### Deferred Tool Loading

<!-- By default, every tool an agent exposes is sent to the provider with each request. When an agent provides a large number of tools, this consumes tokens and may reduce the accuracy of the model's tool selection. Using the `ToolSearch` provider tool with OpenAI, Azure, or Anthropic, you may defer tool definitions so that the provider only loads them when they are needed: -->
エージェントが公開するすべてのツールは、デフォルトでリクエストごとにプロバイダへ送信されます。エージェントが多数のツールを提供していると、トークンを消費し、モデルがツールを選択する精度が低下する可能性があります。OpenAI、Azure、Anthropic では、プロバイダツールの `ToolSearch` を使ってツール定義の読み込みを遅らせ、必要になったときだけプロバイダが読み込むようにできます。

```php
use App\Ai\Tools\RefundOrder;
use App\Ai\Tools\SearchInvoices;
use App\Ai\Tools\Weather;
use Laravel\Ai\Providers\Tools\ToolSearch;

public function tools(): iterable
{
    return [
        new Weather,
        new ToolSearch(tools: [
            new SearchInvoices,
            new RefundOrder,
        ]),
    ];
}
```

<!-- The wrapped tools do not require any modification. The provider will search for and load them when they are relevant to the prompt, after which the agent may call them like any other tool. -->
ラップされたツールを変更する必要はありません。プロバイダがプロンプトに関連するツールを検索して読み込むため、その後エージェントは他のツールと同じようにそれらを呼び出せます。

<!-- When using Anthropic, the `strategy` argument may be used to determine how the provider should search for deferred tools. The supported strategies are `regex` (default) and `bm25`: -->
Anthropic を使用する場合、`strategy` 引数でプロバイダが遅延ツールを検索する方法を決定できます。サポートされている戦略は `regex`（デフォルト）と `bm25` です。

```php
new ToolSearch(tools: [new SearchInvoices], strategy: 'bm25'),
```

<!-- When using Anthropic, additional provider-specific options may be passed to the search tool using the `withProviderOptions` method: -->
Anthropic を使用する場合、`withProviderOptions` メソッドを使って検索ツールにプロバイダ固有の追加オプションを渡せます。

```php
(new ToolSearch(tools: [new SearchInvoices]))
    ->withProviderOptions(['cache_control' => ['type' => 'ephemeral']]),
```

<!--
> [!WARNING]
> Providers that do not support tool search will throw an exception rather than silently discarding the deferred tools. In addition, Anthropic requires that at least one tool is provided outside of the `ToolSearch` wrapper.
-->
> [!WARNING]
> ツール検索をサポートしていないプロバイダは、遅延ツールを黙って破棄するのではなく、例外をスローします。また、Anthropicでは`ToolSearch`ラッパーの外に少なくとも1つのツールを指定する必要があります。

<a name="file-storage-tools"></a>
<!-- ### File Storage Tools -->
### File Storage Tools

<!-- The `FileStorage` tool factory allows you to give agents access to a Laravel [filesystem disk](/docs/13.x/filesystem). The `all` method returns tools that allow the agent to list, read, inspect, generate URLs for, write, delete, copy, and move files on the given disk: -->
`FileStorage` ツールファクトリを使うと、エージェントに Laravel の [filesystem disk](/docs/13.x/filesystem) へのアクセスを許可できます。`all` メソッドは、指定したディスク上のファイルの一覧表示、読み取り、情報の確認、URL の生成、書き込み、削除、コピー、移動をエージェントに許可するツールを返します。

```php
use Laravel\Ai\Tools\FileStorage;

public function tools(): iterable
{
    return FileStorage::all('local');
}
```

<!-- If your agent should only be able to inspect files, use the `readOnly` method: -->
エージェントがファイルの確認だけを行えるようにしたい場合は、`readOnly` メソッドを使います。

```php
return FileStorage::readOnly('local');
```

<!-- These methods return an `Illuminate\Support\Collection`, allowing you to further filter the tools that are provided to the agent: -->
これらのメソッドは `Illuminate\Support\Collection` を返すため、エージェントに提供するツールをさらに絞り込めます。

```php
use Laravel\Ai\Tools\Filesystem\DeleteFile;

return FileStorage::all('s3')
    ->reject(fn ($tool) => $tool instanceof DeleteFile);
```

<a name="mcp-tools"></a>
<!-- ### MCP Tools -->
### MCP Tools

<!-- If your application uses [Laravel MCP](/docs/13.x/mcp), you may give your agents tools exposed by [Model Context Protocol](https://modelcontextprotocol.io) servers. Using the [Laravel MCP client](/docs/13.x/mcp#client), you may connect to a remote or local MCP server and pass its tools directly to your agent. -->
アプリケーションで [Laravel MCP](/docs/13.x/mcp) を使用している場合、[Model Context Protocol](https://modelcontextprotocol.io) サーバーが公開するツールをエージェントに提供できます。[Laravel MCP client](/docs/13.x/mcp#client) を使用すると、リモートまたはローカルの MCP サーバーに接続し、そのツールをエージェントへ直接渡せます。

<!--
> [!NOTE]
> MCP tools require the [Laravel MCP](/docs/13.x/mcp) package to be installed in your application.
-->
> [!NOTE]
> MCPツールを使用するには、アプリケーションに[Laravel MCP](/docs/13.x/mcp)パッケージをインストールする必要があります。

<!-- Because an MCP client's `tools` method returns a collection, spread it into your agent's `tools` array using the `...` operator: -->
MCP クライアントの `tools` メソッドはコレクションを返すため、`...` 演算子を使ってエージェントの `tools` 配列にスプレッドします。

```php
use App\Ai\Tools\RandomNumberGenerator;
use Laravel\Mcp\Client;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        ...Client::web('https://mcp.example.com')
            ->withToken($token)
            ->tools(),

        new RandomNumberGenerator,
    ];
}
```

<!-- The AI SDK automatically wraps each MCP tool so the agent can call it like any other tool. You may also use a [named MCP client](/docs/13.x/mcp#named-clients): -->
AI SDKは各MCPツールを自動的にラップするため、エージェントは他のツールと同じように呼び出せます。また、[named MCP client](/docs/13.x/mcp#named-clients)も使用できます。

```php
use Laravel\Mcp\Facades\Mcp;

public function tools(): iterable
{
    return [
        ...Mcp::client('github')->tools(),
    ];
}
```

<!-- Or connect to a [local MCP server](/docs/13.x/mcp#client-connecting): -->
または、[local MCP server](/docs/13.x/mcp#client-connecting) に接続します。

```php
use Laravel\Mcp\Client;

public function tools(): iterable
{
    return [
        ...Client::local('php', ['artisan', 'mcp:start'])->tools(),
    ];
}
```

<!-- For more information on creating and authenticating MCP clients, including bearer tokens and OAuth, consult the [MCP client documentation](/docs/13.x/mcp#client). -->
MCP クライアントの作成と認証について詳しくは、bearer token や OAuth についての説明を含む [MCP client documentation](/docs/13.x/mcp#client) を参照してください。

<a name="skills"></a>
<!-- ### Skills -->
### Skills

<!-- [Agent Skills](https://agentskills.io) are folders of instructions and supporting files that teach an agent how to perform a specific task. Because skills follow an open standard, the same skill may be shared between your application's agents and the coding agents you use to build your application. -->
[Agent Skills](https://agentskills.io) は、エージェントに特定のタスクの実行方法を教えるための手順や関連ファイルをまとめたフォルダです。スキルはオープンスタンダードに準拠しているため、アプリケーションのエージェントと、アプリケーションの開発に使用するコーディングエージェントの間で同じスキルを共有できます。

<!-- Each skill is a directory within your application's `resources/skills` directory that contains a `SKILL.md` file. Any other files in the directory, such as reference documents, are bundled with the skill: -->
各スキルは、アプリケーションの `resources/skills` ディレクトリ内にある `SKILL.md` ファイルを含むディレクトリです。リファレンス文書など、ディレクトリ内のほかのファイルもスキルに含まれます。

```text
resources/skills/
└── refund-policy/
    ├── SKILL.md
    └── references/EDGE-CASES.md
```

<!-- The `SKILL.md` file begins with YAML frontmatter containing the skill's `name` and a `description` of when the skill should be used, followed by the skill's instructions: -->
`SKILL.md` ファイルの先頭には、スキルの `name` と、どのような場合にスキルを使うべきかを示す `description` を含む YAML frontmatter を記述し、その後にスキルの指示を続けます。

```markdown
---
name: refund-policy
description: Use when a customer asks for a refund or disputes a charge.
---

# Refund Policy

Customers may request a full refund within 30 days of purchase...
```

<!-- If the `name` is omitted, the name of the skill's directory will be used. Skills without a `description` are ignored. -->
`name` を省略すると、スキルのディレクトリ名が使用されます。`description` のないスキルは無視されます。

<!-- To give an agent access to your skills, implement the `HasSkills` interface and return your skill sources from the `skills` method: -->
エージェントがスキルを利用できるようにするには、`HasSkills` インターフェイスを実装し、`skills` メソッドからスキルのソースを返します。

```php
use Laravel\Ai\Contracts\HasSkills;
use Laravel\Ai\Skills\Skill;

class SupportAgent implements Agent, HasSkills
{
    use Promptable;

    public function skills(): iterable
    {
        return [
            resource_path('skills'),
            base_path('.agents/skills'),
            new Skill('house-style', 'Use when you write copy for a customer.', view('skills.house-style')),
            fn () => $this->user->team->skills->map(
                fn ($skill) => new Skill($skill->name, $skill->description, $skill->instructions)
            ),
        ];
    }
}
```

<!-- Sources may be directories, `Skill` instances, or closures returning skills, which are only invoked once the agent needs them. When two skills share a name, the source listed first takes precedence. -->
ソースにはディレクトリ、`Skill` インスタンス、またはスキルを返すクロージャを指定できます。クロージャはエージェントがスキルを必要としたときにのみ呼び出されます。同じ名前のスキルが複数ある場合は、先に指定されたソースが優先されます。

<!-- The agent receives a `LoadSkill` tool that lists each skill's name and description, loading a skill's full instructions and bundled text files only when a prompt calls for it. Binary files and files larger than 256 KB are not returned. -->
エージェントには各スキルの名前と説明を一覧表示する `LoadSkill` ツールが渡されます。プロンプトで要求された場合にのみ、スキルのすべての指示と同梱されたテキストファイルが読み込まれます。バイナリファイルと 256 KB を超えるファイルは返されません。

<a name="provider-tools"></a>
<!-- ### Provider Tools -->
### Provider Tools

<!-- Provider tools are special tools implemented natively by AI providers, offering capabilities like web searching, URL fetching, and file searching. Unlike regular tools, provider tools are executed by the provider itself rather than your application. -->
プロバイダ ツールは、AI プロバイダによってネイティブに実装される特別なツールで、Web 検索、URL フェッチ、ファイル検索などの機能を提供します。通常のツールとは異なり、プロバイダ ツールはアプリケーションではなくプロバイダ自体によって実行されます。

<!-- Provider tools can be returned by your agent's `tools` method. -->
プロバイダ ツールは、エージェントの `tools` メソッドから返すことができます。

<a name="web-search"></a>
<!-- #### Web Search -->
#### Web Search

<!-- The `WebSearch` provider tool allows agents to search the web for real-time information. This is useful for answering questions about current events, recent data, or topics that may have changed since the model's training cutoff. -->
`WebSearch` プロバイダ ツールを使用すると、エージェントは Web でリアルタイム情報を検索できます。これは、現在のイベント、最近のデータ、またはモデルのトレーニングのカットオフ以降に変更された可能性のあるトピックに関する質問に答えるのに役立ちます。

<!-- **Supported providers:** Anthropic, OpenAI, Azure, Gemini, xAI, Groq, OpenRouter -->
**対応プロバイダ:** Anthropic、OpenAI、Azure、Gemini、xAI、Groq、OpenRouter

```php
use Laravel\Ai\Providers\Tools\WebSearch;

public function tools(): iterable
{
    return [
        new WebSearch,
    ];
}
```

<!-- You may configure the web search tool to limit the number of searches or restrict results to specific domains: -->
Web 検索ツールを構成して、検索数を制限したり、結果を特定のドメインに制限したりすることができます。

```php
(new WebSearch)->max(5)->allow(['laravel.com', 'php.net']),
```

<!-- To refine search results based on user location, use the `location` method: -->
ユーザーの場所に基づいて検索結果を絞り込むには、`location` メソッドを使用します。

```php
(new WebSearch)->location(
    city: 'New York',
    region: 'NY',
    country: 'US'
);
```

<!--
> [!NOTE]
> Groq only supports web search on its GPT-OSS models, and ignores the `max`, `allow`, and `location` methods.
-->
> [!NOTE]
> GroqはGPT-OSSモデルでのみWeb検索をサポートし、`max`、`allow`、`location`メソッドを無視します。

<a name="web-fetch"></a>
<!-- #### Web Fetch -->
#### Web Fetch

<!-- The `WebFetch` provider tool allows agents to fetch and read the contents of web pages. This is useful when you need the agent to analyze specific URLs or retrieve detailed information from known web pages. -->
`WebFetch` プロバイダ ツールを使用すると、エージェントは Web ページのコンテンツをフェッチして読み取ることができます。これは、エージェントが特定の URL を分析したり、既知の Web ページから詳細情報を取得したりする必要がある場合に役立ちます。

<!-- **Supported providers:** Anthropic, Gemini, OpenRouter -->
**対応プロバイダ:** Anthropic、Gemini、OpenRouter

```php
use Laravel\Ai\Providers\Tools\WebFetch;

public function tools(): iterable
{
    return [
        new WebFetch,
    ];
}
```

<!-- You may configure the web fetch tool to limit the number of fetches or restrict to specific domains: -->
Web 取得ツールを設定して、取得数を制限したり、特定のドメインに制限したりすることができます。

```php
(new WebFetch)->max(3)->allow(['docs.laravel.com']),
```

<a name="file-search"></a>
<!-- #### File Search -->
#### File Search

<!-- The `FileSearch` provider tool allows agents to search through [files](#files) stored in [vector stores](#vector-stores). This enables retrieval-augmented generation (RAG) by allowing the agent to search your uploaded documents for relevant information. -->
`FileSearch` プロバイダ ツールを使用すると、エージェントは [vector stores](#vector-stores) に保存されている [files](#files) を検索できます。これにより、エージェントがアップロードされたドキュメントで関連情報を検索できるようになり、検索拡張生成 (RAG) が可能になります。

<!-- **Supported providers:** OpenAI, Azure, Gemini, xAI -->
**対応プロバイダ:** OpenAI, Azure, Gemini, xAI

```php
use Laravel\Ai\Providers\Tools\FileSearch;

public function tools(): iterable
{
    return [
        new FileSearch(stores: ['store_id']),
    ];
}
```

<!-- You may provide multiple vector store IDs to search across multiple stores: -->
複数のベクトル ストア ID を指定して、複数のストアを検索できます。

```php
new FileSearch(stores: ['store_1', 'store_2']);
```

<!-- If your files have [metadata](#adding-files-to-stores), you may filter the search results by providing a `where` argument. For simple equality filters, pass an array: -->
ファイルに [metadata](#adding-files-to-stores) がある場合は、`where` 引数を指定して検索結果をフィルタリングできます。単純な等価フィルターの場合は、配列を渡します。

```php
new FileSearch(stores: ['store_id'], where: [
    'author' => 'Taylor Otwell',
    'year' => 2026,
]);
```

<!-- For more complex filters, you may pass a closure that receives a `FileSearchQuery` instance: -->
より複雑なフィルターの場合は、`FileSearchQuery` インスタンスを受け取るクロージャーを渡すことができます。

```php
use Laravel\Ai\Providers\Tools\FileSearchQuery;

new FileSearch(stores: ['store_id'], where: fn (FileSearchQuery $query) =>
    $query->where('author', 'Taylor Otwell')
        ->whereNot('status', 'draft')
        ->whereIn('category', ['news', 'updates'])
);
```

<a name="code-execution"></a>
<!-- #### Code Execution -->
#### Code Execution

<!-- The `CodeExecution` provider tool allows agents to run code in a sandbox hosted by the AI provider. This is useful for performing calculations and analyzing data. -->
`CodeExecution` プロバイダツールを使うと、エージェントは AI プロバイダがホストするサンドボックス内でコードを実行できます。計算の実行やデータの分析に便利です。

<!-- **Supported providers:** Anthropic, OpenAI, Azure, Gemini, xAI, Groq -->
**対応プロバイダ:** Anthropic、OpenAI、Azure、Gemini、xAI、Groq

```php
use Laravel\Ai\Providers\Tools\CodeExecution;

public function tools(): iterable
{
    return [new CodeExecution];
}
```

<!-- When using OpenAI or Azure, you may make [stored files](#files) available to the sandbox via provider options: -->
OpenAI または Azure を使用する場合は、プロバイダオプションを通じて[stored files](#files)をサンドボックスで利用できるようにします。

```php
(new CodeExecution)->withProviderOptions([
    'container' => ['type' => 'auto', 'file_ids' => ['file_123']],
]);
```

<!--
> [!NOTE]
> Groq only supports code execution on its GPT-OSS models.
-->
> [!NOTE]
> GroqはGPT-OSSモデルでのみコード実行をサポートしています。

<a name="sub-agents"></a>
<!-- ### Sub-Agents -->
### Sub-Agents

<!-- Agents may also be returned from another agent's `tools` method. When an agent is returned as a tool, the parent agent may delegate a specific task to the sub-agent and use the sub-agent's response while answering the original prompt. This is useful when a general-purpose agent needs access to specialized agents with their own instructions, tools, model configuration, or provider preferences. -->
別のエージェントの `tools` メソッドからエージェントを返すこともできます。エージェントがツールとして返されると、親エージェントは特定のタスクをサブエージェントに委任し、元のプロンプトに応答する際にサブエージェントの応答を使用することができます。これは、汎用エージェントが独自の命令、ツール、モデル構成、またはプロバイダ設定を備えた専門エージェントにアクセスする必要がある場合に役立ちます。

<!-- For example, a customer support agent could delegate refund eligibility questions to a dedicated refunds agent: -->
たとえば、カスタマー サポート エージェントは、払い戻し資格に関する質問を専用の払い戻しエージェントに委任できます。

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Promptable;

class CustomerSupportAgent implements Agent, HasTools
{
    use Promptable;

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): string
    {
        return 'You help customers with account, order, and billing questions. Delegate refund policy questions to the refunds specialist.';
    }

    /**
     * Get the tools available to the agent.
     *
     * @return Tool[]
     */
    public function tools(): iterable
    {
        return [
            new RefundsAgent,
        ];
    }
}
```

<!-- To customize how the sub-agent is exposed to the parent agent, implement the `CanActAsTool` interface on the sub-agent and define a tool-facing name and description: -->
サブエージェントが親エージェントに公開される方法をカスタマイズするには、サブエージェントに `CanActAsTool` インターフェイスを実装し、ツールとして公開する名前と説明を定義します。

```php
use Laravel\Ai\Attributes\Provider;
use Laravel\Ai\Contracts\CanActAsTool;
use Laravel\Ai\Enums\Lab;

#[Provider(Lab::Anthropic)]
class RefundsAgent implements Agent, CanActAsTool, HasTools
{
    /**
     * Get the agent's tool name.
     */
    public function name(): string
    {
        return 'refunds_specialist';
    }

    /**
     * Get the agent's tool description.
     */
    public function description(): string
    {
        return 'Determine whether an order is eligible for a refund and explain the next step.';
    }

    // ...
}
```

<!-- If a sub-agent does not implement `CanActAsTool`, Laravel will use the agent's class basename as the tool name and a generic description that asks the parent agent to pass a clear, self-contained task description. Each sub-agent invocation runs in isolation and does not receive the parent agent's conversation history. -->
サブエージェントが `CanActAsTool` を実装していない場合、Laravel はエージェントのクラスのベース名をツール名として使用し、親エージェントに明確な自己完結型タスクの説明を渡すように要求する一般的な説明を使用します。各サブエージェントの呼び出しは独立して実行され、親エージェントの会話履歴を受け取りません。

<!--
> [!WARNING]
> Sub-agents do not currently support tools that require [human approval](#human-tool-approval). If a sub-agent's tool requires approval, the sub-agent pauses. However, the parent agent receives a normal tool result and continues its run without notifying your application of the pending approval. Register tools that require approval on the top-level agent.
-->
> [!WARNING]
> サブエージェントは現在、[human approval](#human-tool-approval)を必要とするツールをサポートしていません。サブエージェントのツールに承認が必要な場合、サブエージェントは一時停止します。ただし、親エージェントは通常のツール結果を受け取り、承認待ちであることをアプリケーションに通知せずに実行を続けます。承認が必要なツールはトップレベルのエージェントに登録してください。

<!-- When the parent agent is [streaming](#streaming), its sub-agents stream as well, unless they produce [structured output](#structured-output). For streaming sub-agents, the parent agent emits preliminary `ToolResult` events containing the text the sub-agent has produced so far. The tool call's final result follows these events, so you may skip preliminary events when iterating events manually: -->
親エージェントが[streaming](#streaming)している場合、[structured output](#structured-output)を生成するサブエージェントを除き、そのサブエージェントもストリーミングします。ストリーミング中のサブエージェントについて、親エージェントはサブエージェントがそれまでに生成したテキストを含む予備の `ToolResult` イベントを出力します。ツール呼び出しの最終結果はこれらのイベントの後に続くため、イベントを手動で反復処理する場合は予備イベントをスキップできます。

```php
use Laravel\Ai\Streaming\Events\ToolResult;

foreach ($stream as $event) {
    if ($event instanceof ToolResult && $event->preliminary) {
        continue;
    }

    // ...
}
```

<!-- Response values such as `text`, `usage`, and `toolResults` ignore preliminary events. The [Vercel protocol](#stream-protocols) renders them as native streaming tool output, so `useChat` displays the progress without any custom code, while the AG-UI protocol reports them as activity snapshots. The sub-agent's final text becomes the tool call's result, which is available through the completed response's `toolResults`. The completed response's `text`, `reasoning`, `citations`, and `usage` only include the parent agent's own output. To track the usage of a sub-agent, you may listen for the `AgentStreamed` [event](#events) and compare the event's `prompt->parentInvocationId` with the parent response's `invocationId`. -->
`text`、`usage`、`toolResults` などのレスポンス値は、暫定イベントを無視します。[Vercel protocol](#stream-protocols) はそれらをネイティブなストリーミングツール出力として処理するため、`useChat` はカスタムコードなしで進行状況を表示できます。一方、AG-UI プロトコルではアクティビティスナップショットとして報告されます。サブエージェントの最終的なテキストはツール呼び出しの結果となり、完了したレスポンスの `toolResults` から取得できます。完了したレスポンスの `text`、`reasoning`、`citations`、`usage` に含まれるのは、親エージェント自身の出力のみです。サブエージェントの使用量を追跡するには、`AgentStreamed` [event](#events) をリッスンし、イベントの `prompt->parentInvocationId` と親レスポンスの `invocationId` を比較します。

<a name="middleware"></a>
<!-- ### Middleware -->
### Middleware

<!-- Agents support middleware, allowing you to intercept and modify each generation step before it is sent to the provider. Middleware is invoked once per step, so a run that takes three steps will invoke it three times. Middleware can be created using the `make:agent-middleware` Artisan command: -->
エージェントはミドルウェアをサポートしているため、各生成ステップがプロバイダに送信される前にインターセプトして変更できます。ミドルウェアはステップごとに1回呼び出されるため、3ステップかかる実行では3回呼び出されます。ミドルウェアは、`make:agent-middleware` Artisan コマンドで作成できます。

```shell
php artisan make:agent-middleware LogPrompts
```

<!-- The generated middleware will be placed in your application's `app/Ai/Middleware` directory. To add middleware to an agent, implement the `HasMiddleware` interface and define a `middleware` method that returns an array of middleware classes: -->
生成されたミドルウェアは、アプリケーションの `app/Ai/Middleware` ディレクトリに配置されます。エージェントにミドルウェアを追加するには、`HasMiddleware` インターフェイスを実装し、ミドルウェア クラスの配列を返す `middleware` メソッドを定義します。

```php
<?php

namespace App\Ai\Agents;

use App\Ai\Middleware\LogPrompts;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasMiddleware;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, HasMiddleware
{
    use Promptable;

    // ...

    /**
     * Get the agent's middleware.
     */
    public function middleware(): array
    {
        return [
            new LogPrompts,
        ];
    }
}
```

<!-- Each middleware class should define a `handle` method that receives a `PendingStep` and a `Closure` that passes the step to the next middleware: -->
各ミドルウェアクラスでは、`PendingStep` と、そのステップを次のミドルウェアへ渡す `Closure` を受け取る `handle` メソッドを定義してください。

```php
<?php

namespace App\Ai\Middleware;

use Closure;
use Illuminate\Support\Facades\Log;
use Laravel\Ai\PendingStep;

class LogPrompts
{
    /**
     * Handle the pending generation step.
     */
    public function handle(PendingStep $step, Closure $next)
    {
        Log::info('Prompting agent', ['model' => $step->model]);

        return $next($step);
    }
}
```

<!-- In addition to the `provider`, `model`, `instructions`, `messages`, and `tools` that are about to be sent, the step exposes the steps that have already completed, their combined usage, and the progress of the run: -->
これから送信する `provider`、`model`、`instructions`、`messages`、`tools` に加えて、このステップでは、すでに完了したステップ、それらの合計使用量、実行の進捗状況を取得できます。

```php
$step->steps;
$step->usage;

$step->number;
$step->isFirstStep();
$step->isFinalStep;
```

<!-- The `withModel`, `withInstructions`, `withMessages`, `withTools`, `onlyTools`, `withoutTools`, `withToolChoice`, `withMaxTokens`, and `withProviderOptions` methods each return a copy of the step. For example, you may remove an expensive tool once the agent has used it: -->
`withModel`、`withInstructions`、`withMessages`、`withTools`、`onlyTools`、`withoutTools`、`withToolChoice`、`withMaxTokens`、`withProviderOptions` の各メソッドは、ステップのコピーを返します。たとえば、エージェントが使用した後に、コストの高いツールを削除できます。

```php
public function handle(PendingStep $step, Closure $next)
{
    if (! $step->isFirstStep()) {
        $step = $step->withoutTools('SearchDocumentation');
    }

    return $next($step);
}
```

<!-- Or, you may keep a long tool calling loop within the context window by summarizing the middle of the conversation: -->
または、会話の途中部分を要約することで、長いツール呼び出しループをコンテキストウィンドウ内に保持できます。

```php
use App\Ai\Agents\Summarizer;
use Laravel\Ai\Messages\UserMessage;

public function handle(PendingStep $step, Closure $next)
{
    if (count($step->messages) > 40) {
        $summary = (new Summarizer)->prompt(
            collect(array_slice($step->messages, 1, -10))->map->content->implode("\n"),
        )->text;

        $step = $step->withMessages([
            $step->messages[0],
            new UserMessage("Summary of the conversation so far: {$summary}"),
            ...array_slice($step->messages, -10),
        ]);
    }

    return $next($step);
}
```

<!-- Messages passed to the `withMessages` method only change what is sent for the current step. Later steps and the stored conversation continue to use the full, unsummarized history. -->
`withMessages` メソッドに渡したメッセージは、現在のステップで送信される内容だけを変更します。後続のステップと保存された会話では、引き続き要約されていない完全な履歴が使用されます。

<!-- You may use the `then` method to execute code once the model has answered the step, before its tool calls are executed. This works for both synchronous and streaming responses: -->
モデルがステップに回答した後、ツール呼び出しが実行される前にコードを実行するには、`then` メソッドを使用できます。これは同期レスポンスとストリーミングレスポンスの両方で機能します。

```php
use Laravel\Ai\Gateway\StepResponse;

public function handle(PendingStep $step, Closure $next)
{
    return $next($step)->then(function (StepResponse $response) {
        Log::info('Agent responded', ['text' => $response->text]);
    });
}
```

<!-- Middleware must return the result of `$next`, a `StepResponse`, or `StepResult::stop()`. Return a `StepResponse` to answer the step without invoking the model, such as when serving a cached response. Return `StepResult::stop()` to end the run. Any other return value causes a `LogicException`. -->
ミドルウェアは、`$next` の結果、`StepResponse`、または `StepResult::stop()` を返す必要があります。キャッシュ済みの応答を返す場合など、モデルを呼び出さずにステップへ応答するには `StepResponse` を返してください。実行を終了するには `StepResult::stop()` を返します。それ以外の値を返すと、`LogicException` が発生します。

<a name="stopping-runs"></a>
<!-- #### Stopping Runs -->
#### Stopping Runs

<!-- To end an agent's run before its next model call, use the `Stop` middleware. For example, you may stop a run when a user presses a "stop" button or the run reaches an input-token budget. The response retains the completed steps and their combined usage: -->
エージェントの次のモデル呼び出しを行う前に実行を終了するには、`Stop` ミドルウェアを使用します。たとえば、ユーザーが「停止」ボタンを押したときや、実行が入力トークンの予算に達したときに終了できます。レスポンスには、完了したステップと、それらの合計使用量が保持されます。

```php
use Illuminate\Support\Facades\Cache;
use Laravel\Ai\Contracts\HasMiddleware;
use Laravel\Ai\Middleware\Stop;
use Laravel\Ai\PendingStep;

public function middleware(): array
{
    return [
        // Stop when the user has pressed the "stop" button...
        Stop::when(fn (PendingStep $step) => Cache::has("chat:{$this->user->id}:stopped")),

        // Stop when the run has used at least 50,000 input tokens...
        Stop::unless(fn (PendingStep $step) => $step->usage->inputTokens < 50_000),
    ];
}
```

<!-- Before each step, `when` stops the run if the condition is true, and `unless` stops the run if the condition is false. A stopped streaming run has a `cancelled` finish reason. -->
各ステップの前に、`when` は条件が true の場合に実行を停止し、`unless` は条件が false の場合に実行を停止します。停止したストリーミング実行の終了理由は `cancelled` です。

<!-- Custom middleware may also end the run by returning `StepResult::stop()` instead of the result of `$next`: -->
カスタムミドルウェアは、`$next` の結果ではなく `StepResult::stop()` を返して処理を終了させることもできます。

```php
use Laravel\Ai\Gateway\StepResult;

public function handle(PendingStep $step, Closure $next)
{
    return $this->cancelled($step) ? StepResult::stop() : $next($step);
}
```

<a name="anonymous-agents"></a>
<!-- ### Anonymous Agents -->
### Anonymous Agents

<!-- Sometimes you may want to quickly interact with a model without creating a dedicated agent class. You can create an ad-hoc, anonymous agent using the `agent` function: -->
場合によっては、専用のエージェント クラスを作成せずにモデルをすばやく操作したい場合があります。 `agent` 関数を使用して、アドホックな匿名エージェントを作成できます。

```php
use function Laravel\Ai\{agent};

$response = agent(
    instructions: 'You are an expert at software development.',
    messages: [],
    tools: [],
)->prompt('Tell me about Laravel');
```

<!-- Anonymous agents may also produce structured output: -->
匿名エージェントは構造化された出力を生成することもできます。

```php
use Illuminate\Contracts\JsonSchema\JsonSchema;

use function Laravel\Ai\{agent};

$response = agent(
    schema: fn (JsonSchema $schema) => [
        'number' => $schema->integer()->required(),
    ],
)->prompt('Generate a random number less than 100');
```

<a name="agent-configuration"></a>
<!-- ### Agent Configuration -->
### Agent Configuration

<!-- You may configure text generation options for an agent using PHP attributes. The following attributes are available: -->
PHP 属性を使用して、エージェントのテキスト生成オプションを構成できます。次の属性が使用可能です。

<!-- - `MaxSteps`: The maximum number of steps the agent may take when using tools. - `MaxTokens`: The maximum number of tokens the model may generate. - `Model`: The model the agent should use. - `Provider`: The AI provider (or providers for failover) to use for the agent. - `Temperature`: The sampling temperature to use for generation (0.0 to 1.0). - `Timeout`: The HTTP timeout in seconds for agent requests (default: 60). - `TopP`: The nucleus sampling probability to use for generation (0.0 to 1.0). - `UseCheapestModel`: Use the provider's cheapest text model for cost optimization. - `UseSmartestModel`: Use the provider's most capable text model for complex tasks. -->
- `MaxSteps`: ツールの使用時にエージェントが実行できるステップの最大数。
- `MaxTokens`: モデルが生成できるトークンの最大数。
- `Model`: エージェントが使用するモデル。
- `Provider`: エージェントで使用する AI プロバイダ（フェイルオーバー用に複数指定することもできます）。
- `Temperature`: 生成に使用するサンプリング温度（0.0〜1.0）。
- `Timeout`: エージェントのリクエストに対する HTTP タイムアウト（秒）。デフォルトは 60 です。
- `TopP`: 生成に使用する nucleus sampling の確率（0.0〜1.0）。
- `UseCheapestModel`: コストを最適化するため、プロバイダで最も安価なテキストモデルを使用します。
- `UseSmartestModel`: 複雑なタスクに対応するため、プロバイダで最も高性能なテキストモデルを使用します。

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Attributes\MaxSteps;
use Laravel\Ai\Attributes\MaxTokens;
use Laravel\Ai\Attributes\Model;
use Laravel\Ai\Attributes\Provider;
use Laravel\Ai\Attributes\Temperature;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Attributes\TopP;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Promptable;

#[Provider(Lab::Anthropic)]
#[Model('claude-sonnet-5')]
#[MaxSteps(10)]
#[MaxTokens(4096)]
#[Temperature(0.7)]
#[Timeout(120)]
#[TopP(0.9)]
class SalesCoach implements Agent
{
    use Promptable;

    // ...
}
```

<!-- The `UseCheapestModel` and `UseSmartestModel` attributes allow you to automatically select the most cost-effective or most capable model for a given provider without specifying a model name. This is useful when you want to optimize for cost or capability across different providers: -->
`UseCheapestModel` 属性と `UseSmartestModel` 属性を使用すると、モデル名を指定せずに、特定のプロバイダに対して最もコスト効率の高いモデルまたは最も機能的なモデルを自動的に選択できます。これは、さまざまなプロバイダ間でコストや機能を最適化する場合に役立ちます。

```php
use Laravel\Ai\Attributes\UseCheapestModel;
use Laravel\Ai\Attributes\UseSmartestModel;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Promptable;

#[UseCheapestModel]
class SimpleSummarizer implements Agent
{
    use Promptable;

    // Will use the cheapest model (e.g., Haiku)...
}

#[UseSmartestModel]
class ComplexReasoner implements Agent
{
    use Promptable;

    // Will use the most capable model (e.g., Opus)...
}
```

<!--
> [!NOTE]
> The underlying model selected by `UseCheapestModel` and `UseSmartestModel` may change between releases of the Laravel AI SDK as providers release new models. Switching models can introduce behavioral changes, deprecated parameters, and significant cost differences. If you need a stable, predictable model and pricing, specify the model explicitly using the `Model` attribute.
-->
> [!NOTE]
> `UseCheapestModel`と`UseSmartestModel`によって選択される基盤モデルは、プロバイダが新しいモデルをリリースするにつれて、Laravel AI SDKのリリース間で変更される可能性があります。モデルを切り替えると、動作の変更、パラメータの非推奨化、大幅なコストの違いが生じる可能性があります。安定した予測可能なモデルと料金が必要な場合は、`Model`属性を使用してモデルを明示的に指定してください。

<a name="provider-options"></a>
<!-- ### Provider Options -->
### Provider Options

<!-- If your agent needs to pass provider-specific options (such as OpenAI reasoning effort or penalty settings), implement the `HasProviderOptions` contract and define a `providerOptions` method: -->
エージェントがプロバイダ固有のオプション (OpenAI の推論量やペナルティ設定など) を渡す必要がある場合は、`HasProviderOptions` コントラクトを実装し、`providerOptions` メソッドを定義します。

```php
<?php

namespace App\Ai\Agents;

use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasProviderOptions;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, HasProviderOptions
{
    use Promptable;

    // ...

    /**
     * Get provider-specific generation options.
     */
    public function providerOptions(Lab|string $provider): array
    {
        return match ($provider) {
            Lab::OpenAI => [
                'reasoning' => ['effort' => 'low'],
                'frequency_penalty' => 0.5,
                'presence_penalty' => 0.3,
            ],
            Lab::Anthropic => [
                'thinking' => ['budget_tokens' => 1024],
                'cache_control' => ['type' => 'ephemeral'],
            ],
            default => [],
        };
    }
}
```

<!-- The `providerOptions` method receives the provider currently being used (`Lab` enum or string), allowing you to return different options per provider. This is especially useful when using [failover](#failover), since each fallback provider can receive its own configuration. -->
`providerOptions` メソッドは、現在使用されているプロバイダ (`Lab` 列挙型または文字列) を受け取り、プロバイダごとに異なるオプションを返すことができます。各フォールバック プロバイダが独自の構成を受け取ることができるため、これは [failover](#failover) を使用する場合に特に便利です。

<!-- The Anthropic example above also enables [prompt caching](#prompt-caching) via `cache_control`. -->
上記の Anthropic の例では、`cache_control` を介して [prompt caching](#prompt-caching) も有効になります。

<!-- The [image](#images), [audio](#audio), [transcription](#transcription), [embedding](#embeddings), and [reranking](#reranking) builders accept provider options as well: -->
[image](#images)、[audio](#audio)、[transcription](#transcription)、[embedding](#embeddings)、[reranking](#reranking) の各ビルダもプロバイダオプションを受け付けます。

```php
use Laravel\Ai\Audio;

$audio = Audio::of('I love coding with Laravel.')
    ->withProviderOptions(['speed' => 1.25])
    ->generate();
```

<!-- You may also pass a closure instead of an array, which will receive the provider currently being used. -->
配列の代わりにクロージャを渡すこともできます。このクロージャには、現在使用されているプロバイダが渡されます。

<a name="custom-http-headers"></a>
<!-- #### Custom HTTP Headers -->
#### Custom HTTP Headers

<!-- Headers configured for a provider within your application's `config/ai.php` configuration file are sent with every request that provider makes. To send headers on a per-request basis, such as metadata used by an AI gateway, you may use the `withHeaders` method, which is available on the image, audio, transcription, embedding, and reranking builders, as well as on [file uploads](#files): -->
アプリケーションの `config/ai.php` 設定ファイルでプロバイダに設定したヘッダーは、そのプロバイダが実行するすべてのリクエストに送信されます。AI gateway で使用するメタデータなど、リクエストごとにヘッダーを送信するには、画像、音声、文字起こし、埋め込み、リランキングの各ビルダと [file uploads](#files) で利用できる `withHeaders` メソッドを使用します。

```php
use Laravel\Ai\Embeddings;

$embeddings = Embeddings::for($chunks)
    ->withHeaders(['cf-aig-metadata' => json_encode(['team' => $team->id])])
    ->withProviderOptions(['dimensions' => 1024])
    ->generate();
```

<!-- Headers may also be given as a closure, which receives the provider currently being used. Headers are not included in the request body and do not affect [embedding cache keys](#caching-embeddings). -->
ヘッダーは、現在使用しているプロバイダを受け取るクロージャとして指定することもできます。ヘッダーはリクエストボディに含まれず、[embedding cache keys](#caching-embeddings) にも影響しません。

<a name="prompt-caching"></a>
<!-- ### Prompt Caching -->
### Prompt Caching

<!-- Most providers cache repeated prompt prefixes automatically and bill the cached portion at a discount. OpenAI, Gemini, Groq, DeepSeek, and xAI require no configuration, and you may inspect the savings via the response's usage: -->
多くのプロバイダは、繰り返し使用されるプロンプトのプレフィックスを自動的にキャッシュし、キャッシュされた部分には割引料金を適用します。OpenAI、Gemini、Groq、DeepSeek、xAI では設定は必要ありません。レスポンスの使用量から節約額を確認できます。

```php
$response->usage->cacheReadInputTokens;
$response->usage->cacheWriteInputTokens;
```

<!-- Both of these counts are subsets of the input token total, which is discussed further in the [usage documentation](#usage). -->
どちらのカウントも入力トークン総数に含まれるもので、その総数については [usage documentation](#usage) で詳しく説明します。

<!-- The `anthropic` and `bedrock` providers only cache when asked. The `CacheInstructions` and `CacheToolDefinitions` attributes place a cache breakpoint at the end of your agent's instructions and tool definitions, so every conversation reads that prefix from the cache instead of writing it again: -->
`anthropic` プロバイダと `bedrock` プロバイダは、明示的に指定された場合にのみキャッシュします。`CacheInstructions` 属性と `CacheToolDefinitions` 属性は、エージェントの指示とツール定義の末尾にキャッシュブレークポイントを設定します。これにより、各会話ではそのプレフィックスを再度書き込む代わりに、キャッシュから読み取ります。

```php
use Laravel\Ai\Attributes\CacheInstructions;
use Laravel\Ai\Attributes\CacheToolDefinitions;

#[CacheInstructions]
#[CacheToolDefinitions]
class SalesCoach implements Agent
{
    use Promptable;

    // ...
}
```

<!-- If your instructions change on every request, such as when they embed the current date, use `CacheToolDefinitions` alone. Caching a prefix that changes on every request creates a new cache entry each time, so you pay to write it to the cache without ever reusing it. -->
リクエストごとに指示が変わる場合、たとえば現在の日付を埋め込む場合は、`CacheToolDefinitions` だけを使用してください。リクエストごとに変化するプレフィックスをキャッシュすると、毎回新しいキャッシュエントリが作成されます。そのため、再利用することなくキャッシュへの書き込みコストだけが発生します。

<!-- Providers that do not support these attributes ignore them, so an agent may safely declare them while using [failover](#failover). -->
これらの属性をサポートしないプロバイダは無視するため、エージェントは [failover](#failover) の使用時にも安全に宣言できます。

<!-- Cached prefixes are retained for five minutes by default. Anthropic may retain them for an hour if you pass a TTL to the attribute: -->
キャッシュされたプレフィックスは、デフォルトで5分間保持されます。属性に TTL を渡すことで、Anthropic での保持期間を1時間に指定できます。

```php
#[CacheInstructions('1h')]
#[CacheToolDefinitions('1h')]
```

<!-- Alternatively, Anthropic's automatic caching may be enabled via a top-level `cache_control` [provider option](#provider-options). This places a single breakpoint after the last block of the request, so the breakpoint advances as the conversation grows and each turn reads the previous turns from the cache. Both mechanisms may be combined. -->
また、トップレベルの `cache_control` [provider option](#provider-options) を使って、Anthropic の自動キャッシュを有効にすることもできます。これによりリクエストの最後のブロックの後ろに1つのブレークポイントが設定されるため、会話が進むにつれてブレークポイントも移動し、各ターンでは直前までのターンをキャッシュから読み取ります。どちらの仕組みも組み合わせて使用できます。

<!-- The `CacheMessages` attribute is the attribute equivalent of automatic caching. It places a breakpoint after the last message, so the breakpoint advances as the conversation grows, and it accepts an optional `'1h'` TTL. It is supported by the `anthropic`, `bedrock`, and `openrouter` providers: -->
`CacheMessages` 属性は、自動キャッシュに相当する属性です。最後のメッセージの後にブレークポイントを配置するため、会話が進むにつれてブレークポイントも移動します。また、オプションで `'1h'` の TTL を指定できます。この属性は `anthropic`、`bedrock`、`openrouter` プロバイダでサポートされています。

```php
use Laravel\Ai\Attributes\CacheMessages;
use Laravel\Ai\Attributes\CacheToolDefinitions;

#[CacheToolDefinitions]
#[CacheMessages]
class SalesCoach implements Agent
{
    use Promptable;

    // ...
}
```

<!-- If you also pass a top-level `cache_control` provider option, it takes precedence over the `CacheMessages` attribute. -->
トップレベルの `cache_control` プロバイダオプションも渡した場合、`CacheMessages` 属性より優先されます。

<!--
> [!WARNING]
> Providers build prompts in the order tools, instructions, and messages, so a one-hour breakpoint may not follow a shorter-lived one. For example, `#[CacheToolDefinitions('1h')]` with `#[CacheInstructions('5m')]` is allowed, but `#[CacheInstructions('1h')]` with `#[CacheToolDefinitions('5m')]` throws an `InvalidArgumentException`. Likewise, a one-hour `CacheMessages` attribute or top-level `cache_control` option throws if your instructions or tool definitions are cached for less than an hour.
-->
> [!WARNING]
> プロバイダはツール、指示、メッセージの順にプロンプトを構築するため、1時間のブレークポイントを、それより有効期間の短いブレークポイントの後に配置することはできません。たとえば、`#[CacheToolDefinitions('1h')]` と `#[CacheInstructions('5m')]` の組み合わせは許可されますが、`#[CacheInstructions('1h')]` と `#[CacheToolDefinitions('5m')]` の組み合わせでは `InvalidArgumentException` がスローされます。同様に、指示またはツール定義のキャッシュ期間が1時間未満の場合、1時間の `CacheMessages` 属性またはトップレベルの `cache_control` オプションを指定すると例外がスローされます。

<a name="human-tool-approval"></a>
<!-- ## Human Tool Approval -->
## Human Tool Approval

<!--
> [!WARNING]
> Tool approval requires the paused turn's history to be available when the run is resumed. You should either use a `Conversational` agent, such as one using the `RemembersConversations` trait, or provide the history from your application's frontend using the [`withMessages` method](#conversation-context). Agents that do neither will throw an `ApprovalNotResumableException` when a tool pauses.
-->
> [!WARNING]
> ツールの承認には、実行の再開時に一時停止したターンの履歴を利用できる必要があります。`RemembersConversations`トレイトを使用するものなどの`Conversational`エージェントを使用するか、[`withMessages` method](#conversation-context)を使用してアプリケーションのフロントエンドから履歴を提供してください。どちらも行わないエージェントでは、ツールが一時停止すると`ApprovalNotResumableException`がスローされます。

<!-- Tools that perform sensitive or irreversible actions may require human approval before they are executed. To make a tool approvable, implement the `Approvable` contract and use the `InteractsWithApprovals` trait. Approvable tools require approval by default: -->
機密性の高い操作や取り消せない操作を実行するツールでは、実行前に人間の承認が必要になる場合があります。ツールを承認可能にするには、`Approvable` コントラクトを実装し、`InteractsWithApprovals` トレイトを使用します。承認可能なツールは、デフォルトで承認が必要です。

```php
<?php

namespace App\Ai\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Storage;
use Laravel\Ai\Concerns\InteractsWithApprovals;
use Laravel\Ai\Contracts\Approvable;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class DeleteFile implements Approvable, Tool
{
    use InteractsWithApprovals;

    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'Delete a file from storage.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        Storage::delete($request['path']);

        return "Deleted [{$request['path']}].";
    }

    /**
     * Get the tool's schema definition.
     */
    public function schema(JsonSchema $schema): array
    {
        return [
            'path' => $schema->string()->required(),
        ];
    }
}
```

<!-- To determine whether approval is needed based on the tool call's arguments, define a `needsApproval` method on the tool. This method may return a boolean or an `Approval` instance that includes a reason for the approval request: -->
ツール呼び出しの引数に基づいて承認が必要かどうかを判断するには、ツールに `needsApproval` メソッドを定義します。このメソッドは、ブール値または承認を求める理由を含む `Approval` インスタンスを返せます。

```php
use Laravel\Ai\Approvals\Approval;

/**
 * Determine whether the tool needs approval for the given request.
 */
protected function needsApproval(Request $request): Approval|bool
{
    return str_starts_with($request['path'], 'temporary/')
        ? false
        : Approval::required('This will permanently delete a file.');
}
```

<!-- You may override a tool's approval requirement when returning it from an agent's `tools` method: -->
エージェントの `tools` メソッドからツールを返す際に、ツールの承認要件を上書きできます。

```php
public function tools(): iterable
{
    return [
        (new SendNotification)->withoutApproval(),
        (new DeleteFile)->requireApproval('Deletion review required.'),
    ];
}
```

<!-- When an approvable tool is called, the agent pauses before executing it. You may inspect the response's pending approvals, which contain each tool call's ID, tool name, arguments, and approval reason: -->
承認が必要なツールが呼び出されると、エージェントは実行前に一時停止します。レスポンスの保留中の承認を確認できます。そこには各ツール呼び出しの ID、ツール名、引数、承認理由が含まれます。

```php
$response = (new FileAssistant)
    ->forUser($user)
    ->prompt('Delete the old invoice.');

if ($response->hasPendingApprovals()) {
    foreach ($response->pendingApprovals as $approval) {
        // $approval->id
        // $approval->tool
        // $approval->arguments
        // $approval->reason
    }
}
```

<!-- To resume the agent, continue the conversation and provide a `Decisions` instance containing a decision for each pending tool call. Decisions may approve the call, reject it, or edit its arguments before execution: -->
エージェントを再開するには、会話を続け、保留中の各ツール呼び出しに対する判断を含む `Decisions` インスタンスを渡します。判断では、呼び出しを承認または拒否したり、実行前に引数を編集したりできます。

```php
use Laravel\Ai\Approvals\Decision;
use Laravel\Ai\Approvals\Decisions;

$response = (new FileAssistant)
    ->continue($conversationId, as: $user)
    ->prompt(Decisions::from([
        'call_abc' => Decision::approve(),
        'call_ghi' => Decision::reject('The invoice must be retained.'),
    ]));
```

<!--
> [!WARNING]
> Paused turns are matched by their conversation and pending tool calls, not by the participant that paused them. Therefore, your application should authorize access to the conversation before resuming it, as demonstrated in the [complete approval flow](#complete-approval-flow), or verify access using the conversation store's `conversationBelongsTo` method.
-->
> [!WARNING]
> 一時停止したターンは、それを一時停止した参加者ではなく、会話と承認待ちのツール呼び出しによって照合されます。そのため、[complete approval flow](#complete-approval-flow)に示すように、会話を再開する前にアプリケーションでその会話へのアクセスを認可するか、会話ストアの`conversationBelongsTo`メソッドを使用してアクセスを検証してください。

<!-- The boolean values `true` and `false` may be used as shorthand for approval and rejection. Every pending tool call must receive a decision. Unknown, missing, or previously resolved tool call IDs will cause an `ApprovalMismatchException` to be thrown. You may provide a default for calls without an explicit decision using the `approveRemaining` or `rejectRemaining` methods: -->
ブール値の `true` と `false` は、それぞれ承認と拒否の略記として使用できます。保留中のすべてのツール呼び出しには、判定を与える必要があります。不明なツール呼び出し ID、判定が指定されていないツール呼び出し ID、またはすでに解決済みのツール呼び出し ID があると、`ApprovalMismatchException` がスローされます。明示的な判定がない呼び出しに対しては、`approveRemaining` または `rejectRemaining` メソッドを使用してデフォルトの判定を指定できます。

```php
$decisions = Decisions::from([
    'call_abc' => true,
])->rejectRemaining('Not approved.');

$response = (new FileAssistant)
    ->continue($conversationId, as: $user)
    ->prompt($decisions);
```

<!-- A rejection with a result, such as `Decision::reject('Not approved.')`, is returned to the model so it may continue responding. A rejection without a result stops the generation loop after recording the rejection. -->
結果を伴う拒否（`Decision::reject('Not approved.')` など）はモデルに返され、モデルは応答を続けられます。結果を伴わない拒否は、拒否を記録したあと生成ループを停止します。

<!-- Tool approval is supported by the `prompt`, `stream`, `queue`, `broadcast`, `broadcastNow`, and `broadcastOnQueue` methods. -->
`prompt`、`stream`、`queue`、`broadcast`、`broadcastNow`、`broadcastOnQueue` メソッドでは、ツールの承認をサポートしています。

<!-- During streaming and broadcasting, a pause is represented by a `tool_approval_request` event. When using the [Vercel AI SDK stream protocol](#stream-protocols), approval requests and results are emitted using the protocol's native tool approval parts, and the Agent User Interaction protocol reports them as interrupts. -->
ストリーミングおよびブロードキャスト中の一時停止は、`tool_approval_request` イベントで表されます。[Vercel AI SDK stream protocol](#stream-protocols) を使用する場合、承認リクエストと結果はプロトコル固有のツール承認パートとして発行され、Agent User Interaction protocol では割り込みとして報告されます。

<!-- Clients that use either protocol post their decisions along with the rest of the conversation, so a [chat request](#frontend-integration) may be passed directly to the agent: -->
いずれのプロトコルを使用するクライアントも、会話の他の内容と一緒に判断結果を送信するため、[chat request](#frontend-integration) をエージェントに直接渡せます。

```php
$chat = Vercel::chat($request);

return (new FileAssistant)
    ->continue($conversationId, as: $request->user())
    ->stream($chat)
    ->usingProtocol($chat->protocol());
```

<!-- When a paused turn is resumed, the resumed steps are merged into that turn, so each turn is stored as a single assistant message. The response's `assistantMessageId` contains the ID of the paused message, and that message's usage includes both the pause and the resume. -->
一時停止したターンを再開すると、再開後のステップがそのターンにマージされるため、各ターンは単一のアシスタントメッセージとして保存されます。レスポンスの `assistantMessageId` には一時停止したメッセージの ID が含まれ、そのメッセージの使用量には一時停止と再開の両方の使用量が含まれます。

<!-- For queued agents, the resulting response is passed to the `then` callback, and Laravel also dispatches a `ToolApprovalRequested` event. -->
キューに入れたエージェントでは、生成されたレスポンスが `then` コールバックに渡され、Laravel は `ToolApprovalRequested` イベントもディスパッチします。

<!-- Laravel stores the result of an approved tool before asking the model to continue. If generation then fails, the approval has already been resolved. Continue the conversation with a normal text prompt instead of submitting the same approval decisions again. -->
Laravel は、モデルに続きを尋ねる前に、承認されたツールの実行結果を保存します。その後の生成に失敗した場合、承認処理はすでに完了しています。同じ承認決定を再度送信するのではなく、通常のテキストプロンプトで会話を続けてください。

<a name="complete-approval-flow"></a>
<!-- ### Complete Approval Flow -->
### Complete Approval Flow

<!-- The following route demonstrates a complete approval flow, accepting either a new text prompt or approval decisions from the chat screen. This example assumes the application's `User` model uses the `HasConversations` trait: -->
次のルートは、新しいテキストプロンプトまたはチャット画面からの承認判断を受け付ける、完全な承認フローを示しています。この例では、アプリケーションの `User` モデルが `HasConversations` トレイトを使用することを前提としています。

```php
use App\Ai\Agents\FileAssistant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;
use Laravel\Ai\Approvals\Decision;
use Laravel\Ai\Approvals\Decisions;
use Laravel\Ai\Models\Conversation;

Route::post('/chat/{conversation}', function (Request $request, Conversation $conversation) {
    Gate::authorize('view', $conversation);

    $validated = $request->validate([
        'message' => ['nullable', 'string', 'required_without:decisions', 'prohibits:decisions'],
        'decisions' => ['nullable', 'array', 'required_without:message', 'prohibits:message'],
        'decisions.*.action' => ['required_with:decisions', Rule::in(['approve', 'reject'])],
        'decisions.*.result' => ['nullable', 'string'],
    ]);

    $prompt = isset($validated['decisions'])
        ? Decisions::from(collect($validated['decisions'])->map(
            fn (array $decision) => match ($decision['action']) {
                'approve' => Decision::approve(),
                'reject' => Decision::reject($decision['result'] ?? null),
            }
        )->all())
        : $validated['message'];

    $response = (new FileAssistant)
        ->continue($conversation->id, as: $request->user())
        ->prompt($prompt);

    return [
        'conversation_id' => $response->conversationId,
        'status' => $response->hasPendingApprovals() ? 'awaiting_approval' : 'complete',
        'message' => $response->text,
        'approvals' => $response->pendingApprovals,
    ];
})->middleware('auth');
```

<!-- When the response status is `awaiting_approval`, the chat screen should render the pending approvals and submit the user's choices to the same endpoint using the tool call ID as each decision's key. Otherwise, the screen may submit a plain `message` value: -->
レスポンスのステータスが `awaiting_approval` の場合、チャット画面には保留中の承認を表示し、ユーザーの選択を同じエンドポイントへ送信します。このとき、各判断のキーにはツール呼び出し ID を使用します。それ以外の場合、画面からは単純な `message` 値を送信できます。

```json
{
    "decisions": {
        "call_abc": {
            "action": "approve"
        },
        "call_def": {
            "action": "reject",
            "result": "The invoice must be retained."
        }
    }
}
```

<a name="images"></a>
<!-- ## Images -->
## Images

<!-- The `Laravel\Ai\Image` class may be used to generate images using the `openai`, `gemini`, or `xai` providers: -->
`Laravel\Ai\Image` クラスは、`openai`、`gemini`、または `xai` プロバイダを使用してイメージを生成するために使用できます。

```php
use Laravel\Ai\Image;

$image = Image::of('A donut sitting on the kitchen counter')->generate();

$rawContent = (string) $image;
```

<!-- The `square`, `portrait`, and `landscape` methods may be used to control the aspect ratio of the image, while the `quality` method may be used to guide the model on final image quality (`high`, `medium`, `low`). The `timeout` method may be used to specify the HTTP timeout in seconds: -->
`square`、`portrait`、および `landscape` メソッドは画像のアスペクト比を制御するために使用できますが、`quality` メソッドは最終的な画像品質 (`high`、`medium`、`low`) についてモデルをガイドするために使用できます。 `timeout` メソッドを使用して、HTTP タイムアウトを秒単位で指定できます。

```php
use Laravel\Ai\Image;

$image = Image::of('A donut sitting on the kitchen counter')
    ->quality('high')
    ->landscape()
    ->timeout(120)
    ->generate();
```

<!-- You may attach reference images using the `attachments` method: -->
`attachments` メソッドを使用して参照画像を添付できます。

```php
use Laravel\Ai\Files;
use Laravel\Ai\Image;

$image = Image::of('Update this photo of me to be in the style of an impressionist painting.')
    ->attachments([
        Files\Image::fromStorage('photo.jpg'),
        // Files\Image::fromPath('/home/laravel/photo.jpg'),
        // Files\Image::fromUrl('https://example.com/photo.jpg'),
        // $request->file('photo'),
    ])
    ->landscape()
    ->generate();
```

<!-- Some providers may generate multiple images in a single request. OpenAI, Azure, and xAI accept an `n` [provider option](#provider-options), and the response will contain every image that was returned: -->
プロバイダによっては、1回のリクエストで複数の画像を生成できます。OpenAI、Azure、xAI は `n` [provider option](#provider-options) を受け付け、レスポンスには返されたすべての画像が含まれます。

```php
$response = Image::of('A donut sitting on the kitchen counter')
    ->withProviderOptions(['n' => 4])
    ->generate();

count($response);           // 4
$response->images;          // A collection of generated images...
$response->firstImage();    // The first generated image...
```

<!-- Generated images may be easily stored on the default disk configured in your application's `config/filesystems.php` configuration file: -->
生成されたイメージは、アプリケーションの `config/filesystems.php` 構成ファイルで構成されたデフォルトのディスクに簡単に保存できます。

```php
$image = Image::of('A donut sitting on the kitchen counter')->generate();

$path = $image->store();
$path = $image->storeAs('image.jpg');
$path = $image->storePublicly();
$path = $image->storePubliclyAs('image.jpg');
```

<!-- Image generation may also be queued: -->
イメージ生成をキューに入れることもできます。

```php
use Laravel\Ai\Image;
use Laravel\Ai\Responses\ImageResponse;

Image::of('A donut sitting on the kitchen counter')
    ->portrait()
    ->queue()
    ->then(function (ImageResponse $image) {
        $path = $image->store();

        // ...
    });
```

<a name="audio"></a>
<!-- ## Audio -->
## Audio

<!-- The `Laravel\Ai\Audio` class may be used to generate audio from the given text: -->
`Laravel\Ai\Audio` クラスは、指定されたテキストから音声を生成するために使用できます。

```php
use Laravel\Ai\Audio;

$audio = Audio::of('I love coding with Laravel.')->generate();

$rawContent = (string) $audio;
```

<!-- You may also generate audio from a string using the `toAudio` method available via Laravel's `Stringable` class: -->
Laravel の `Stringable` クラスから利用できる `toAudio` メソッドを使用して、文字列からオーディオを生成することもできます。

```php
use Illuminate\Support\Str;

$audio = Str::of('I love coding with Laravel.')->toAudio();
```

<!-- The `male`, `female`, and `voice` methods may be used to determine the voice of the generated audio: -->
`male`、`female`、および `voice` メソッドを使用して、生成されるオーディオの音声を決定できます。

```php
$audio = Audio::of('I love coding with Laravel.')
    ->female()
    ->generate();

$audio = Audio::of('I love coding with Laravel.')
    ->voice('voice-id-or-name')
    ->generate();
```

<!-- Similarly, the `instructions` method may be used to dynamically coach the model on how the generated audio should sound: -->
同様に、`instructions` メソッドを使用して、生成されたオーディオがどのように聞こえるべきかについてモデルを動的に指導することができます。

```php
$audio = Audio::of('I love coding with Laravel.')
    ->female()
    ->instructions('Said like a pirate')
    ->generate();
```

<!-- Generated audio may be easily stored on the default disk configured in your application's `config/filesystems.php` configuration file: -->
生成されたオーディオは、アプリケーションの `config/filesystems.php` 構成ファイルで構成されたデフォルトのディスクに簡単に保存できます。

```php
$audio = Audio::of('I love coding with Laravel.')->generate();

$path = $audio->store();
$path = $audio->storeAs('audio.mp3');
$path = $audio->storePublicly();
$path = $audio->storePubliclyAs('audio.mp3');
```

<!-- Audio generation may also be queued: -->
オーディオ生成をキューに入れることもできます。

```php
use Laravel\Ai\Audio;
use Laravel\Ai\Responses\AudioResponse;

Audio::of('I love coding with Laravel.')
    ->queue()
    ->then(function (AudioResponse $audio) {
        $path = $audio->store();

        // ...
    });
```

<a name="transcription"></a>
<!-- ## Transcriptions -->
## Transcriptions

<!-- The `Laravel\Ai\Transcription` class may be used to generate a transcript of the given audio: -->
`Laravel\Ai\Transcription` クラスは、指定された音声のトランスクリプトを生成するために使用できます。

```php
use Laravel\Ai\Transcription;

$transcript = Transcription::fromPath('/home/laravel/audio.mp3')->generate();
$transcript = Transcription::fromStorage('audio.mp3')->generate();
$transcript = Transcription::fromUpload($request->file('audio'))->generate();

return (string) $transcript;
```

<!-- The `diarize` method may be used to indicate you would like the response to include the diarized transcript in addition to the raw text transcript, allowing you to access the segmented transcript by speaker: -->
`diarize` メソッドを使用すると、通常の文字起こしテキストに加え、話者ごとに分割した文字起こしを応答に含めるよう指定できます。これにより、話者別の文字起こしにアクセスできます。

```php
$transcript = Transcription::fromStorage('audio.mp3')
    ->diarize()
    ->generate();
```

<!-- Transcription generation may also be queued: -->
文字起こしの生成をキューに入れることもできます。

```php
use Laravel\Ai\Transcription;
use Laravel\Ai\Responses\TranscriptionResponse;

Transcription::fromStorage('audio.mp3')
    ->queue()
    ->then(function (TranscriptionResponse $transcript) {
        // ...
    });
```

<a name="text-summarization"></a>
<!-- ## Text Summarization -->
## Text Summarization

<!-- You may summarize text using the `summarize` method available via Laravel's `Stringable` class. By default, the summary will contain no more than three sentences and will be generated using the configured provider's cheapest text model: -->
Laravel の `Stringable` クラスで利用できる `summarize` メソッドを使って、テキストを要約できます。デフォルトでは、要約は3文以内で、設定したプロバイダが提供する最も安価なテキストモデルを使って生成されます。

```php
use Illuminate\Support\Str;

$summary = Str::of($article)->summarize();
```

<!-- You may specify the maximum number of sentences, provider, model, and timeout used to generate the summary. The `Str` class also offers a static version of the method: -->
要約の生成に使用する文の最大数、プロバイダ、モデル、タイムアウトを指定できます。`Str` クラスには、このメソッドの static 版も用意されています。

```php
use Laravel\Ai\Enums\Lab;

$summary = Str::of($article)->summarize(
    sentences: 4,
    provider: Lab::Anthropic,
    model: 'claude-sonnet-5',
    timeout: 30,
);

$summary = Str::summarize($article, sentences: 4);
```

<a name="embeddings"></a>
<!-- ## Embeddings -->
## Embeddings

<!-- You may easily generate vector embeddings for any given string using the new `toEmbeddings` method available via Laravel's `Stringable` class: -->
Laravel の `Stringable` クラスから利用できる新しい `toEmbeddings` メソッドを使用すると、任意の文字列のベクトル埋め込みを簡単に生成できます。

```php
use Illuminate\Support\Str;

$embeddings = Str::of('Napa Valley has great wine.')->toEmbeddings();
```

<!-- Alternatively, you may use the `Embeddings` class to generate embeddings for multiple inputs at once: -->
あるいは、`Embeddings` クラスを使用して、複数の入力の埋め込みを一度に生成することもできます。

```php
use Laravel\Ai\Embeddings;

$response = Embeddings::for([
    'Napa Valley has great wine.',
    'Laravel is a PHP framework.',
])->generate();

$response->embeddings; // [[0.123, 0.456, ...], [0.789, 0.012, ...]]
```

<!-- You may specify the dimensions and provider for the embeddings: -->
埋め込みのディメンションとプロバイダを指定できます。

```php
$response = Embeddings::for(['Napa Valley has great wine.'])
    ->dimensions(1536)
    ->generate(Lab::OpenAI, 'text-embedding-3-small');
```

<a name="multimodal-embeddings"></a>
<!-- ### Multimodal Embeddings -->
### Multimodal Embeddings

<!-- In addition to strings, the `Embeddings::for` method accepts image, audio, document, and video inputs, allowing you to generate embeddings for non-text content. Gemini supports image, audio, document, and video embeddings, while VoyageAI supports image and video embeddings: -->
文字列に加えて、`Embeddings::for` メソッドは画像、音声、ドキュメント、動画の入力にも対応しているため、テキスト以外のコンテンツの埋め込みを生成できます。Gemini は画像、音声、ドキュメント、動画の埋め込みをサポートし、VoyageAI は画像と動画の埋め込みをサポートします。

```php
use Laravel\Ai\Embeddings;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Files\Image;
use Laravel\Ai\Files\Video;

$response = Embeddings::for([
    'A vineyard at sunset.',
    Image::fromStorage('vineyard.jpg'),
    Video::fromPath('/home/laravel/tour.mp4'),
])->generate(Lab::Gemini);
```

<!-- Multimodal inputs use the same [file classes used for attachments](#attachments). These files may be created from a local path, a filesystem disk, a remote URL, or Base64-encoded content. Images, documents, and videos may also be created from uploaded files, while documents may be created from raw string content: -->
マルチモーダル入力では、[file classes used for attachments](#attachments) と同じファイルクラスを使用します。これらのファイルは、ローカルパス、ファイルシステムディスク、リモート URL、または Base64 エンコードされたコンテンツから作成できます。画像、ドキュメント、動画はアップロードされたファイルからも作成でき、ドキュメントは生の文字列コンテンツから作成することもできます。

```php
use Laravel\Ai\Files\Audio;
use Laravel\Ai\Files\Document;
use Laravel\Ai\Files\Image;
use Laravel\Ai\Files\Video;

Image::fromPath('/home/laravel/photo.jpg');
Image::fromStorage('photo.jpg');
Image::fromUpload($request->file('photo'));

Audio::fromPath('/home/laravel/clip.mp3');
Audio::fromStorage('clip.mp3');

Video::fromPath('/home/laravel/video.mp4');
Video::fromStorage('video.mp4');
Video::fromUpload($request->file('video'));

Document::fromUrl('https://example.com/report.pdf');
Document::fromString('Laravel is a PHP framework.', 'text/plain');
Document::fromUpload($request->file('report'));
```

<!--
> [!NOTE]
> VoyageAI does not allow remote URL media and Base64-encoded media to be mixed in a single request. Local, stored, and uploaded files are sent as Base64-encoded content, and text inputs may be combined with either media source. Consult your provider's documentation to determine which multimodal models and inputs are available.
-->
> [!NOTE]
> VoyageAIでは、リモート URLのメディアとBase64エンコードされたメディアを単一のリクエストに混在させることはできません。ローカルファイル、保存済みファイル、アップロードされたファイルはBase64エンコードされたコンテンツとして送信され、テキスト入力はどちらのメディアソースとも組み合わせることができます。利用可能なマルチモーダルモデルと入力については、プロバイダのドキュメントを確認してください。

<a name="querying-embeddings"></a>
<!-- ### Querying Embeddings -->
### Querying Embeddings

<!-- Once you have generated embeddings, you will typically store them in a `vector` column in your database for later querying. Laravel provides native support for vector columns on PostgreSQL via the `pgvector` extension and MariaDB. To get started, define a `vector` column in your migration, specifying the number of dimensions: -->
埋め込みを生成したら、通常は後でクエリできるように、データベースの `vector` 列に保存します。Laravel は、`pgvector` 拡張機能を介した PostgreSQL のベクトル列に加え、MariaDB のベクトル列もネイティブでサポートしています。まず、マイグレーションで `vector` 列を定義し、次元数を指定します。

```php
Schema::ensureVectorExtensionExists();

Schema::create('documents', function (Blueprint $table) {
    $table->id();
    $table->string('title');
    $table->text('content');
    $table->vector('embedding', dimensions: 1536);
    $table->timestamps();
});
```

<!-- You may also add a vector index to speed up similarity searches. When calling `index` on a vector column, Laravel will automatically create an HNSW index with cosine distance: -->
類似性検索を高速化するためにベクトル インデックスを追加することもできます。ベクトル列で `index` を呼び出すと、Laravel はコサイン距離を使用して HNSW インデックスを自動的に作成します。

```php
$table->vector('embedding', dimensions: 1536)->index();
```

<!-- On your Eloquent model, you should cast the vector column using the `AsVector` cast: -->
Eloquent モデルでは、`AsVector` キャストを使ってベクトル列をキャストする必要があります。

```php
use Illuminate\Database\Eloquent\Casts\AsVector;

protected function casts(): array
{
    return [
        'embedding' => AsVector::class,
    ];
}
```

<!-- To query for similar records, use the `whereVectorSimilarTo` method. This method filters results by a minimum cosine similarity (between `0.0` and `1.0`, where `1.0` is identical) and orders the results by similarity: -->
類似するレコードをクエリするには、`whereVectorSimilarTo` メソッドを使用します。このメソッドは、コサイン類似度の下限値 (`0.0` と `1.0` の間、`1.0` は同一) によって結果をフィルターし、類似度によって結果を並べ替えます。

```php
use App\Models\Document;

$documents = Document::query()
    ->whereVectorSimilarTo('embedding', $queryEmbedding, minSimilarity: 0.4)
    ->limit(10)
    ->get();
```

<!-- The `$queryEmbedding` may be an array of floats or a plain string. When a string is given, Laravel will automatically generate embeddings for it: -->
`$queryEmbedding` は、浮動小数点数の配列またはプレーン文字列の場合があります。文字列が指定されると、Laravel はその文字列の埋め込みを自動的に生成します。

```php
$documents = Document::query()
    ->whereVectorSimilarTo('embedding', 'best wineries in Napa Valley')
    ->limit(10)
    ->get();
```

<!-- If you need more control, you may use the lower-level `whereVectorDistanceLessThan`, `selectVectorDistance`, and `orderByVectorDistance` methods independently: -->
より詳細な制御が必要な場合は、下位レベルの `whereVectorDistanceLessThan`、`selectVectorDistance`、および `orderByVectorDistance` メソッドを個別に使用できます。

```php
$documents = Document::query()
    ->select('*')
    ->selectVectorDistance('embedding', $queryEmbedding, as: 'distance')
    ->whereVectorDistanceLessThan('embedding', $queryEmbedding, maxDistance: 0.3)
    ->orderByVectorDistance('embedding', $queryEmbedding)
    ->limit(10)
    ->get();
```

<!-- If you would like to give an agent the ability to perform similarity searches as a tool, check out the [Similarity Search](#similarity-search) tool documentation. -->
エージェントにツールとして類似性検索を実行できるようにしたい場合は、[Similarity Search](#similarity-search) ツールのドキュメントを確認してください。

<!--
> [!NOTE]
> Vector queries are currently supported on PostgreSQL connections using the `pgvector` extension, or on MariaDB 11.7 or later using its native vector support.
-->
> [!NOTE]
> ベクトルクエリは現在、`pgvector`拡張機能を使用するPostgreSQL接続、またはネイティブのベクトルサポートを使用するMariaDB 11.7以降でサポートされています。

<a name="caching-embeddings"></a>
<!-- ### Caching Embeddings -->
### Caching Embeddings

<!-- Embedding generation can be cached to avoid redundant API calls for identical inputs. To enable caching, set the `ai.caching.embeddings.cache` configuration option to `true`: -->
埋め込み生成をキャッシュして、同一の入力に対する冗長な API 呼び出しを回避できます。キャッシュを有効にするには、`ai.caching.embeddings.cache` 構成オプションを `true` に設定します。

```php
'caching' => [
    'embeddings' => [
        'cache' => true,
        'store' => env('CACHE_STORE', 'database'),
        'individually' => true,
        // ...
    ],
],
```

<!-- When caching is enabled, embeddings are cached for 30 days. The cache key is based on the provider, model, dimensions, and input content, ensuring that identical requests return cached results while different configurations generate fresh embeddings. -->
キャッシュが有効になっている場合、埋め込みは 30 日間キャッシュされます。キャッシュ キーはプロバイダ、モデル、ディメンション、および入力コンテンツに基づいており、異なる構成で新しい埋め込みが生成される一方で、同一のリクエストがキャッシュされた結果を返すことが保証されます。

<!-- By default, each input's embedding is cached under its own key, so a later request may hit the cache for inputs it has seen before even when the set of inputs or their order has changed. To instead cache the entire set of inputs under a single key, set the `ai.caching.embeddings.individually` configuration option to `false`. -->
デフォルトでは、各入力の埋め込みがそれぞれ固有のキーでキャッシュされます。そのため、入力のセットや順序が変わっていても、後続のリクエストで以前に処理した入力のキャッシュが使用されることがあります。入力のセット全体を1つのキーでキャッシュするには、設定オプション `ai.caching.embeddings.individually` を `false` に設定してください。

<!-- You may also enable caching for a specific request using the `cache` method, even when global caching is disabled: -->
グローバル キャッシュが無効になっている場合でも、`cache` メソッドを使用して特定のリクエストのキャッシュを有効にすることもできます。

```php
$response = Embeddings::for(['Napa Valley has great wine.'])
    ->cache()
    ->generate();
```

<!-- You may specify a custom cache duration in seconds: -->
カスタムのキャッシュ期間を秒単位で指定できます。

```php
$response = Embeddings::for(['Napa Valley has great wine.'])
    ->cache(seconds: 3600) // Cache for 1 hour
    ->generate();
```

<!-- The `toEmbeddings` Stringable method also accepts a `cache` argument: -->
`toEmbeddings` Stringable メソッドは、`cache` 引数も受け入れます。

```php
// Cache with default duration...
$embeddings = Str::of('Napa Valley has great wine.')->toEmbeddings(cache: true);

// Cache for a specific duration...
$embeddings = Str::of('Napa Valley has great wine.')->toEmbeddings(cache: 3600);
```

<a name="reranking"></a>
<!-- ## Reranking -->
## Reranking

<!-- Reranking allows you to reorder a list of documents based on their relevance to a given query. This is useful for improving search results by using semantic understanding: -->
リランキングを使用すると、特定のクエリとの関連性に基づいてドキュメントのリストを並べ替えることができます。これは、意味的理解を使用して検索結果を改善するのに役立ちます。

<!-- The `Laravel\Ai\Reranking` class may be used to rerank documents: -->
`Laravel\Ai\Reranking` クラスは、ドキュメントをリランキングするために使用できます。

```php
use Laravel\Ai\Reranking;

$response = Reranking::of([
    'Django is a Python web framework.',
    'Laravel is a PHP web application framework.',
    'React is a JavaScript library for building user interfaces.',
])->rerank('PHP frameworks');

// Access the top result...
$response->first()->document; // "Laravel is a PHP web application framework."
$response->first()->score;    // 0.95
$response->first()->index;    // 1 (original position)
```

<!-- The `limit` method may be used to restrict the number of results returned, while the `timeout` method may be used to specify the HTTP timeout in seconds, which defaults to 30: -->
`limit` メソッドを使うと返される結果の数を制限できます。一方、`timeout` メソッドでは HTTP のタイムアウトを秒単位で指定できます。デフォルトは 30 秒です。

```php
$response = Reranking::of($documents)
    ->limit(5)
    ->timeout(60)
    ->rerank('search query');
```

<a name="reranking-collections"></a>
<!-- ### Reranking Collections -->
### Reranking Collections

<!-- For convenience, Laravel collections may be reranked using the `rerank` macro. The first argument specifies which field(s) to use for reranking, and the second argument is the query: -->
便宜上、Laravel コレクションは `rerank` マクロを使用してリランキングできます。最初の引数はリランキングに使用するフィールドを指定し、2 番目の引数はクエリです。

```php
// Rerank by a single field...
$posts = Post::all()
    ->rerank('body', 'Laravel tutorials');

// Rerank by multiple fields (sent as JSON)...
$reranked = $posts->rerank(['title', 'body'], 'Laravel tutorials');

// Rerank using a closure to build the document...
$reranked = $posts->rerank(
    fn ($post) => $post->title.': '.$post->body,
    'Laravel tutorials'
);
```

<!-- You may also limit the number of results and specify a provider: -->
結果の数を制限してプロバイダを指定することもできます。

```php
$reranked = $posts->rerank(
    by: 'content',
    query: 'Laravel tutorials',
    limit: 10,
    provider: Lab::Cohere,
    timeout: 60,
);
```

<a name="classification"></a>
<!-- ## Classification -->
## Classification

<!--
> [!WARNING]
> Classification is currently experimental and its API may change in future minor releases of the AI SDK.
-->
> [!WARNING]
> 分類は現在実験的な機能であり、そのAPIはAI SDKの今後のマイナーリリースで変更される可能性があります。

<!-- Classification allows you to ask a fixed set of questions about a given string or array of data and receive a typed answer, backed by a probability, for each question instead of free-form text. This is useful for routing, moderation, and scoring, where you need to compare an answer against a threshold or make assertions about it in your tests. -->
Classification を使うと、指定した文字列またはデータ配列に対してあらかじめ定めた質問を行い、自由形式のテキストではなく、各質問への型付きの回答とその確率を受け取れます。これは、回答をしきい値と比較したり、テストで回答をアサーションしたりする必要があるルーティング、モデレーション、スコアリングに役立ちます。

<!-- The `Laravel\Ai\Classification` class may be used to classify content. Each question is given a key, and the corresponding answer may be retrieved from the response using that key: -->
`Laravel\Ai\Classification` クラスを使用してコンテンツを分類できます。各質問にはキーが割り当てられ、そのキーを使って対応する回答をレスポンスから取得できます。

```php
use Laravel\Ai\Classification;
use Laravel\Ai\Classification\Boolean;
use Laravel\Ai\Classification\Choice;
use Laravel\Ai\Classification\Score;

$result = Classification::of($supportRequest)
    ->questions([
        'urgent' => new Boolean('Does this request need an immediate response?', [
            'true' => 'Explicitly time-sensitive',
            'false' => 'No urgency expressed',
        ]),
        'department' => new Choice('Which team should handle this request?', [
            'billing' => 'Payments, invoices, and refunds',
            'technical' => 'Bugs, outages, and integrations',
            'sales' => 'Pricing, plans, and upgrades',
        ]),
        'frustration' => new Score('How frustrated is the customer?', [
            'Calm',
            'Frustrated',
            'Very angry',
        ]),
    ])
    ->classify();
```

<!-- `Boolean` questions return the probability that the answer is "true". The `isTrue` method may be used to determine whether that probability meets a given threshold, which defaults to `0.5`: -->
`Boolean` 形式の質問は、回答が「true」である確率を返します。`isTrue` メソッドを使うと、その確率が指定したしきい値を満たすか判定できます。デフォルトは `0.5` です。

```php
$result['urgent']->probability;             // 0.94
$result['urgent']->isTrue(threshold: 0.8);  // true
```

<!-- `Choice` questions return one of the given options along with the probability of each option. The `confidence` property indicates how certain the provider is across the full set of probabilities, and will be `null` when the provider is unable to measure it: -->
`Choice` 質問は、指定された選択肢のいずれかと、各選択肢の確率を返します。`confidence` プロパティは、すべての確率を考慮したプロバイダの確信度を示します。プロバイダが確信度を測定できない場合は `null` になります。

```php
$result['department']->choice;                      // 'technical'
$result['department']->probabilityOf('technical');  // 0.87
$result['department']->probabilities;               // ['billing' => 0.08, 'technical' => 0.87, 'sales' => 0.05]
$result['department']->confidence;                  // 0.82
```

<!-- `Score` questions return a position on the ordered levels that were provided. The `score` property is probability-weighted and may fall between two levels, while the `level` and `label` methods describe the most probable level: -->
`Score` の質問は、指定された順序付きレベル上の位置を返します。`score` プロパティは確率で重み付けされるため、2つのレベルの間の値になる場合があります。一方、`level` メソッドと `label` メソッドは、最も可能性の高いレベルを表します。

```php
$result['frustration']->score;          // 1.24, the probability-weighted level
$result['frustration']->level();        // 1, the most probable level
$result['frustration']->label();        // 'Frustrated'
$result['frustration']->normalized();   // 0.62, the score as a fraction of the highest level
$result['frustration']->probabilities;  // [0.12, 0.52, 0.36]
```

<!-- The criteria given to a `Boolean` question, the option descriptions given to a `Choice` question, and the levels given to a `Score` question may each be an array when a single sentence is not sufficient. `Choice` questions require at least two options, while `Score` questions require at least two levels. -->
`Boolean` 質問に指定する判定基準、`Choice` 質問に指定する選択肢の説明、`Score` 質問に指定するレベルは、1文では不十分な場合にそれぞれ配列にできます。`Choice` 質問には少なくとも2つの選択肢が必要で、`Score` 質問には少なくとも2つのレベルが必要です。

<!-- The response may be iterated, counted, and accessed as an array. In addition, the `answer` method may be used to retrieve a single answer, while the `collect` method returns all of the answers as a [collection](/docs/13.x/collections): -->
レスポンスは反復処理やカウントができ、配列としてアクセスできます。さらに、`answer` メソッドを使うと単一の回答を取得でき、`collect` メソッドを使うとすべての回答を [collection](/docs/13.x/collections) として返します。

```php
$result->answer('urgent');
$result->collect();

$result->usage;
$result->meta->provider;
```

<a name="classifying-images"></a>
<!-- ### Classifying Images -->
### Classifying Images

<!-- When using the OpenAI, OpenAI-compatible, Gemini, TypeSafe, OpenRouter, or Laravel Cloud providers, images may be classified alongside the given content by passing them as the second argument to the `of` method. Images may be created using the same [file classes used for attachments](#attachments): -->
OpenAI、OpenAI互換、Gemini、TypeSafe、OpenRouter、Laravel Cloud プロバイダを使用する場合、画像を `of` メソッドの第2引数として渡すことで、指定されたコンテンツとともに分類できます。画像は同じ [file classes used for attachments](#attachments) を使用して作成できます。

```php
use Laravel\Ai\Classification;
use Laravel\Ai\Classification\Boolean;
use Laravel\Ai\Files\Image;

$result = Classification::of('Inspect the product in this photo.', [
    Image::fromPath($photo),
])
    ->question('damaged', new Boolean('Does the product have visible damage?'))
    ->classify(provider: 'openai');
```

<!-- To refer to a specific image in a question, attach images with string keys. The SDK sends each image's key to the provider as its name: -->
質問内で特定の画像を指定するには、文字列キーを使って画像を添付します。SDK は各画像のキーを名前としてプロバイダに送信します。

```php
$result = Classification::of('Inspect the products in these photos.', [
    'front' => Image::fromPath($front),
    'back' => Image::fromPath($back),
])
    ->question('damaged', new Boolean('Is the product in `front` or `back` damaged?'))
    ->classify();
```

<a name="yes-or-no-decisions"></a>
<!-- ### Yes or No Decisions -->
### Yes or No Decisions

<!-- For a single yes or no decision, you may use the `decide` method available via Laravel's `Stringable` class, which returns a boolean instead of a full response. You may describe what a "yes" and a "no" mean, and specify the probability the answer must reach, which defaults to `0.5`: -->
はい・いいえの判定を1つ行うには、Laravel の `Stringable` クラスで利用できる `decide` メソッドを使用できます。このメソッドは完全なレスポンスではなく、boolean を返します。「yes」と「no」が何を意味するかを説明し、回答が到達すべき確率も指定できます。デフォルトは `0.5` です。

```php
use Illuminate\Support\Str;

if (Str::of($message)->decide('Is this spam?')) {
    // ...
}

$spam = Str::of($message)->decide('Is this spam?', criteria: [
    'true' => 'Unsolicited bulk mail.',
    'false' => 'A genuine message from a customer.',
], threshold: 0.9);
```

<a name="choosing-from-collections"></a>
<!-- ### Choosing From Collections -->
### Choosing From Collections

<!-- To quickly choose a single item from a list of options, you may use the `decide` method available on Laravel's `Collection` class. The method accepts a question and the text to classify, and returns the chosen item from the collection. -->
選択肢のリストから項目を1つすばやく選ぶには、Laravel の `Collection` クラスで使用できる `decide` メソッドを使います。このメソッドは質問と分類するテキストを受け取り、コレクションから選択した項目を返します。

<!-- Collections of strings and enums may be used directly, while other items should be named using the `by` argument. You may also provide a field, array of fields, or closure via the `describe` argument to give the model more detail about each option: -->
文字列と enum のコレクションはそのまま使用できます。それ以外の項目には `by` 引数で名前を指定してください。また、`describe` 引数を使ってフィールド、フィールドの配列、またはクロージャを指定し、各選択肢についてモデルに詳しい情報を提供することもできます。

```php
$department = collect(['billing', 'technical', 'sales'])
    ->decide('Which team should handle this request?', $ticket->body);

$priority = collect(Priority::cases())
    ->decide('How urgent is this request?', $ticket->body);

$department = Department::all()->decide(
    'Which department should handle this request?',
    $ticket->body,
    by: 'name',
    describe: 'description',
);
```

<!-- The description defined via the `describe` argument serves as the criteria the model uses to determine whether the text matches that option, which is helpful when an option's name alone is ambiguous. When a closure is provided to the `describe` argument, it receives each item and should return a string or array describing it: -->
`describe` 引数で定義した説明は、テキストがその選択肢に一致するかどうかをモデルが判断する基準になります。選択肢の名前だけでは曖昧な場合に便利です。`describe` 引数にクロージャを指定すると、そのクロージャは各項目を受け取ります。クロージャからは、その項目を説明する文字列または配列を返してください。

```php
$priority = collect(Priority::cases())->decide(
    'How urgent is this request?',
    $ticket->body,
    describe: fn (Priority $priority) => $priority->description(),
);
```

<!-- When a collection of strings is keyed by strings, its keys are used as the options and its values as their descriptions, and the chosen key is returned. If a `threshold` is given and the probability of the chosen option is below it, `null` is returned: -->
文字列をキーとする文字列のコレクションでは、キーが選択肢として使用され、値がその説明として使用されます。そして、選択されたキーが返されます。`threshold` を指定し、選択された選択肢の確率がその値を下回った場合は、`null` が返されます。

```php
$department = collect([
    'billing' => 'Payments, invoices, and refunds',
    'technical' => 'Bugs, outages, and integrations',
])->decide('Which team should handle this request?', $ticket->body, threshold: 0.6) ?? 'triage';
```

<a name="files"></a>
<!-- ## Files -->
## Files

<!-- The `Laravel\Ai\Files` class or the individual file classes may be used to store files with your AI provider for later use in conversations. This is useful for large documents or files you want to reference multiple times without re-uploading: -->
`Laravel\Ai\Files` クラスまたは個々のファイル クラスは、後で会話で使用するために AI プロバイダでファイルを保存するために使用できます。これは、再アップロードせずに何度も参照したい大きなドキュメントやファイルの場合に便利です。

```php
use Laravel\Ai\Files\Document;
use Laravel\Ai\Files\Image;

// Store a file from a local path...
$response = Document::fromPath('/home/laravel/document.pdf')->put();
$response = Image::fromPath('/home/laravel/photo.jpg')->put();

// Store a file that is stored on a filesystem disk...
$response = Document::fromStorage('document.pdf', disk: 'local')->put();
$response = Image::fromStorage('photo.jpg', disk: 'local')->put();

// Store a file that is stored on a remote URL...
$response = Document::fromUrl('https://example.com/document.pdf')->put();
$response = Image::fromUrl('https://example.com/photo.jpg')->put();

return $response->id;
```

<!-- You may also store raw content or uploaded files: -->
未加工のコンテンツやアップロードされたファイルを保存することもできます。

```php
use Laravel\Ai\Files;
use Laravel\Ai\Files\Document;

// Store raw content...
$stored = Document::fromString('Hello, World!', 'text/plain')->put();

// Store an uploaded file...
$stored = Document::fromUpload($request->file('document'))->put();
```

<!-- Once a file has been stored, you may reference the file when generating text via agents instead of re-uploading the file: -->
ファイルが保存されると、ファイルを再アップロードする代わりに、エージェント経由でテキストを生成するときにファイルを参照できます。

```php
use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Files;

$response = (new SalesCoach)->prompt(
    'Analyze the attached sales transcript...',
    attachments: [
        Files\Document::fromId('file-id') // Attach a stored document...
    ]
);
```

<!-- To retrieve a previously stored file, use the `get` method on a file instance: -->
以前に保存されたファイルを取得するには、ファイル インスタンスで `get` メソッドを使用します。

```php
use Laravel\Ai\Files\Document;

$file = Document::fromId('file-id')->get();

$file->id;
$file->mimeType();
```

<!-- To delete a file from the provider, use the `delete` method: -->
プロバイダからファイルを削除するには、`delete` メソッドを使用します。

```php
Document::fromId('file-id')->delete();
```

<!-- By default, the `Files` class uses the default AI provider configured in your application's `config/ai.php` configuration file. For most operations, you may specify a different provider using the `provider` argument: -->
デフォルトでは、`Files` クラスは、アプリケーションの `config/ai.php` 構成ファイルで構成されたデフォルトの AI プロバイダを使用します。ほとんどの操作では、`provider` 引数を使用して別のプロバイダを指定できます。

```php
$response = Document::fromPath(
    '/home/laravel/document.pdf'
)->put(provider: Lab::Anthropic);
```

<!-- You may pass provider-specific upload options using the `withProviderOptions` method. For example, you may set OpenAI's file `purpose`: -->
`withProviderOptions` メソッドを使用して、プロバイダごとのアップロードオプションを渡せます。たとえば、OpenAI のファイル `purpose` を設定できます:

```php
use Laravel\Ai\Files\Document;

$response = Document::fromPath('/home/laravel/knowledge.txt')
    ->withProviderOptions(['purpose' => 'assistants'])
    ->put();
```

<!-- To scope options per provider, pass a closure that receives the current provider: -->
プロバイダごとにオプションを分けるには、現在のプロバイダを受け取るクロージャを渡します:

```php
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Files\Document;

$response = Document::fromPath('/home/laravel/training.jsonl')
    ->withProviderOptions(fn (Lab|string $provider) => match ($provider) {
        Lab::OpenAI => ['purpose' => 'fine-tune'],
        default => [],
    })
    ->put();
```

<a name="using-stored-files-in-conversations"></a>
<!-- ### Using Stored Files in Conversations -->
### Using Stored Files in Conversations

<!-- Once a file has been stored with a provider, you may reference it in agent conversations using the `fromId` method on the `Document` or `Image` classes: -->
ファイルがプロバイダに保存されたら、`Document` クラスまたは `Image` クラスの `fromId` メソッドを使用して、エージェントの会話でそのファイルを参照できます。

```php
use App\Ai\Agents\DocumentAnalyzer;
use Laravel\Ai\Files;
use Laravel\Ai\Files\Document;

$stored = Document::fromPath('/path/to/report.pdf')->put();

$response = (new DocumentAnalyzer)->prompt(
    'Summarize this document.',
    attachments: [
        Document::fromId($stored->id),
    ],
);
```

<!-- Similarly, stored images may be referenced using the `Image` class: -->
同様に、格納されたイメージは、`Image` クラスを使用して参照できます。

```php
use Laravel\Ai\Files;
use Laravel\Ai\Files\Image;

$stored = Image::fromPath('/path/to/photo.jpg')->put();

$response = (new ImageAnalyzer)->prompt(
    'What is in this image?',
    attachments: [
        Image::fromId($stored->id),
    ],
);
```

<a name="vector-stores"></a>
<!-- ## Vector Stores -->
## Vector Stores

<!-- Vector stores allow you to create searchable collections of files that can be used for retrieval-augmented generation (RAG). The `Laravel\Ai\Stores` class provides methods for creating, retrieving, and deleting vector stores: -->
ベクター ストアを使用すると、検索拡張生成 (RAG) に使用できる、検索可能なファイルのコレクションを作成できます。 `Laravel\Ai\Stores` クラスは、ベクター ストアを作成、取得、削除するためのメソッドを提供します。

```php
use Laravel\Ai\Stores;

// Create a new vector store...
$store = Stores::create('Knowledge Base');

// Create a store with additional options...
$store = Stores::create(
    name: 'Knowledge Base',
    description: 'Documentation and reference materials.',
    expiresWhenIdleFor: days(30),
);

return $store->id;
```

<!-- To retrieve an existing vector store by its ID, use the `get` method: -->
既存のベクター ストアを ID で取得するには、`get` メソッドを使用します。

```php
use Laravel\Ai\Stores;

$store = Stores::get('store_id');

$store->id;
$store->name;
$store->fileCounts;
$store->ready;
```

<!-- To delete a vector store, use the `delete` method on the `Stores` class or the store instance: -->
ベクター ストアを削除するには、`Stores` クラスまたはストア インスタンスで `delete` メソッドを使用します。

```php
use Laravel\Ai\Stores;

// Delete by ID...
Stores::delete('store_id');

// Or delete via a store instance...
$store = Stores::get('store_id');

$store->delete();
```

<a name="adding-files-to-stores"></a>
<!-- ### Adding Files to Stores -->
### Adding Files to Stores

<!-- Once you have a vector store, you may add [files](#files) to it using the `add` method. Files added to a store are automatically indexed for semantic searching using the [file search provider tool](#file-search): -->
ベクター ストアを作成したら、`add` メソッドを使用してそれに [files](#files) を追加できます。ストアに追加されたファイルは、[file search provider tool](#file-search) を使用したセマンティック検索のために自動的にインデックス付けされます。

```php
use Laravel\Ai\Files\Document;
use Laravel\Ai\Stores;

$store = Stores::get('store_id');

// Add a file that has already been stored with the provider...
$document = $store->add('file_id');
$document = $store->add(Document::fromId('file_id'));

// Or, store and add a file in one step...
$document = $store->add(Document::fromPath('/path/to/document.pdf'));
$document = $store->add(Document::fromStorage('manual.pdf'));
$document = $store->add($request->file('document'));

$document->id;
$document->fileId;
```

<!-- > **Note:** Typically, when adding previously stored files to vector stores, the returned document ID will match the file's previously assigned ID; however, some vector storage providers may return a new, different "document ID". Therefore, it's recommended that you always store both IDs in your database for future reference. -->
> **Note:** 通常、保存済みのファイルをベクトルストアに追加すると、返されるドキュメント ID はファイルに以前割り当てられた ID と一致します。ただし、ベクトルストレージのプロバイダによっては、新しい別の「ドキュメント ID」が返される場合があります。そのため、後で参照できるよう、両方の ID を常にデータベースに保存することをおすすめします。

<!-- When adding a file to a Gemini store, Laravel waits for the import to finish so that the document is searchable once the call returns. A `Laravel\Ai\Exceptions\AiException` will be thrown if the import fails or exceeds five minutes, so you may wish to add Gemini files from a [queued job](/docs/13.x/queues). -->
Gemini ストアにファイルを追加すると、Laravel はインポートが完了するまで待機するため、呼び出しが返ると同時にドキュメントを検索できます。インポートに失敗した場合や5分を超えた場合は `Laravel\Ai\Exceptions\AiException` がスローされるため、Gemini ファイルは [queued job](/docs/13.x/queues) から追加するとよいでしょう。

<!-- You may attach metadata to files when adding them to a store. This metadata can later be used to filter search results when using the [file search provider tool](#file-search): -->
ファイルをストアに追加するときに、ファイルにメタデータを添付できます。このメタデータは、後で [file search provider tool](#file-search) を使用するときに検索結果をフィルタリングするために使用できます。

```php
$store->add(Document::fromPath('/path/to/document.pdf'), metadata: [
    'author' => 'Taylor Otwell',
    'department' => 'Engineering',
    'year' => 2026,
]);
```

<!-- To remove a file from a store, use the `remove` method: -->
ストアからファイルを削除するには、`remove` メソッドを使用します。

```php
$store->remove('file_id');
```

<!-- Removing a file from a vector store does not remove it from the provider's [file storage](#files). To remove a file from the vector store and delete it permanently from file storage, use the `deleteFile` argument: -->
ベクター ストアからファイルを削除しても、プロバイダの [file storage](#files) からは削除されません。ファイルをベクター ストアから削除し、ファイルストレージから完全に削除するには、`deleteFile` 引数を使用します。

```php
$store->remove('file_abc123', deleteFile: true);
```

<a name="listing-store-documents"></a>
<!-- ### Listing Store Documents -->
### Listing Store Documents

<!-- **Supported providers:** OpenAI, Azure, Gemini -->
**対応プロバイダ:** OpenAI, Azure, Gemini

<!-- To list the documents in a store, use the `documents` method. This method returns a [lazy collection](/docs/13.x/collections#lazy-collections), so each page of documents is only requested from the provider as you iterate over the collection: -->
ストア内のドキュメントを一覧表示するには、`documents` メソッドを使用します。このメソッドは [lazy collection](/docs/13.x/collections#lazy-collections) を返すため、コレクションを反復処理する際に、ドキュメントの各ページが必要に応じてプロバイダにリクエストされます。

```php
use Laravel\Ai\Stores;

$store = Stores::get('store_id');

foreach ($store->documents() as $document) {
    $document->id;
    $document->fileId;
    $document->status;
    $document->metadata;
}
```

<!-- The `status` property is a `Laravel\Ai\Enums\StoreDocumentStatus` enum value of `Completed`, `Pending`, or `Failed`, or `null` if the provider does not report a status. You may use the `completed` method to determine if the provider has finished processing a document. Any metadata that was attached when the file was added is returned as an array. -->
`status` プロパティは、`Completed`、`Pending`、`Failed` のいずれかの `Laravel\Ai\Enums\StoreDocumentStatus` enum 値です。プロバイダがステータスを報告しない場合は `null` です。プロバイダがドキュメントの処理を完了したかどうかは、`completed` メソッドで確認できます。ファイルの追加時に付加されたメタデータは、配列として返されます。

<!-- A document's ID is not always the same as the ID of the file it was created from, so you should pass the document itself, or its `id`, to the `remove` method. Gemini does not return the ID of the original file, so the `fileId` property will be `null` for Gemini stores. -->
ドキュメントの ID は、作成元のファイルの ID と必ずしも同じではないため、`remove` メソッドにはドキュメント自体またはその `id` を渡すようにしてください。Gemini は元のファイルの ID を返さないため、Gemini ストアでは `fileId` プロパティは `null` になります。

<!-- Since removing documents changes the pages returned by the provider, you should gather the documents you wish to remove using the `collect` method before removing them: -->
ドキュメントを削除するとプロバイダから返されるページが変わるため、削除前に `collect` メソッドを使用して削除対象のドキュメントを集めてください。

```php
use Laravel\Ai\Enums\StoreDocumentStatus;
use Laravel\Ai\Responses\Data\StoreDocument;

$store->documents()
    ->filter(fn (StoreDocument $document) => $document->status === StoreDocumentStatus::Failed)
    ->collect()
    ->each(fn (StoreDocument $document) => $store->remove($document));
```

<a name="usage"></a>
<!-- ## Usage -->
## Usage

<!-- Every response contains a `usage` property containing the token counts reported by the provider. The input and output counts are totals, so tokens counted as cached or reasoning tokens are also included in the total they belong to: -->
すべてのレスポンスには、プロバイダが報告したトークン数を含む `usage` プロパティがあります。入力と出力のカウントは合計値であるため、キャッシュされたトークンや推論トークンとしてカウントされたトークンも、それぞれ該当する合計に含まれます。

```php
$response = (new SalesCoach)->prompt('Analyze this sales transcript...');

$response->usage->inputTokens;
$response->usage->outputTokens;
$response->usage->totalTokens();
```

<!-- Text generation returns a `Laravel\Ai\Responses\Data\TextUsage` instance, which breaks these totals down further. Each of these values will be `null`, rather than `0`, when the provider does not report it: -->
テキスト生成は `Laravel\Ai\Responses\Data\TextUsage` インスタンスを返し、これらの合計をさらに詳細に分類できます。プロバイダが値を報告しない場合、各値は `0` ではなく `null` になります。

```php
$response->usage->cacheReadInputTokens; // Subset of the input tokens read from a prompt cache...
$response->usage->cacheWriteInputTokens; // Subset of the input tokens written to a prompt cache...
$response->usage->reasoningTokens; // Subset of the output tokens spent on reasoning...

$response->usage->uncachedInputTokens(); // Input tokens that were neither read from nor written to the cache...
```

<!-- Cache reads, cache writes, and uncached input are billed at different rates, so you should price these three counts separately instead of using the input total alone. -->
キャッシュからの読み取り、キャッシュへの書き込み、キャッシュを使用しない入力は料金が異なるため、入力の合計だけを使うのではなく、これら3つを分けて料金を見積もる必要があります。

<!-- The remaining capabilities return a usage object containing the counts specific to them: -->
残りの機能は、それぞれに固有のカウントを含む使用量オブジェクトを返します。

<div class="overflow-auto">

<!-- | Capability | Usage object | Adds | |---|---|---| | Text, classification | `TextUsage` | Cache read, cache write, and reasoning tokens | | Images | `ImageUsage` | `imageInputTokens` and `imageOutputTokens` | | Transcription | `TranscriptionUsage` | `audioSeconds`, the duration of the transcribed audio | | Reranking | `RerankingUsage` | `searchUnits`, which some providers bill instead of tokens | | Audio, embeddings | `Usage` | | -->
| 機能 | 使用量オブジェクト | 追加される情報 |
|---|---|---|
| テキスト、分類 | `TextUsage` | キャッシュの読み取り、キャッシュへの書き込み、推論トークン |
| 画像 | `ImageUsage` | `imageInputTokens` と `imageOutputTokens` |
| 文字起こし | `TranscriptionUsage` | `audioSeconds`。文字起こしした音声の長さ |
| リランキング | `RerankingUsage` | `searchUnits`。トークンの代わりに一部のプロバイダが課金する単位 |
| 音声、埋め込み | `Usage` | |

</div>

<!-- Not every provider reports every count, and counts that a provider does not report will be `null`: -->
すべてのプロバイダがすべてのカウントを報告するわけではありません。プロバイダが報告しないカウントは `null` になります。

```php
use Laravel\Ai\Image;
use Laravel\Ai\Transcription;

Image::of('A donut sitting on the kitchen counter')->generate()->usage->imageOutputTokens;

Transcription::fromPath('/home/laravel/meeting.mp3')->generate()->usage->audioSeconds;
```

<a name="failover"></a>
<!-- ## Failover -->
## Failover

<!-- When prompting or generating other media, you may provide an array of providers / models to automatically failover to a backup provider / model if a service interruption or rate limit is encountered on the primary provider: -->
プロンプトを送信したり、その他のメディアを生成したりするときに、プライマリ プロバイダでサービスの中断またはレート制限が発生した場合に、バックアップ プロバイダ/モデルに自動的にフェイルオーバーするプロバイダ/モデルの配列を指定できます。

```php
use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Image;

$response = (new SalesCoach)->prompt(
    'Analyze this sales transcript...',
    provider: [Lab::OpenAI, Lab::Anthropic],
);

$image = Image::of('A donut sitting on the kitchen counter')
    ->generate(provider: [Lab::Gemini, Lab::xAI]);
```

<!-- Failover only occurs when a `FailoverableException` is thrown — such as a rate limit (`RateLimitedException`), an overloaded or unavailable provider (`ProviderOverloadedException`), or insufficient credits (`InsufficientCreditsException`). Ordinary errors, like a validation or bad request error, will not trigger failover. -->
フェイルオーバーは、`FailoverableException` がスローされた場合にのみ発生します。たとえば、レート制限 (`RateLimitedException`)、過負荷または利用不可のプロバイダ (`ProviderOverloadedException`)、クレジット不足 (`InsufficientCreditsException`) などです。バリデーションエラーや不正なリクエストエラーといった通常のエラーでは、フェイルオーバーは発生しません。

<!-- When you pass a plain list of providers, such as `[Lab::OpenAI, Lab::Anthropic]`, each provider uses its default model. To specify a particular model for each provider in the failover chain, pass an associative array keyed by the provider, using the `Lab` enum's `value` as the key (enum cases cannot be used directly as PHP array keys): -->
`[Lab::OpenAI, Lab::Anthropic]` のようにプロバイダの単純なリストを渡した場合、各プロバイダはそのデフォルトモデルを使用します。フェイルオーバーチェーン内の各プロバイダに特定のモデルを指定するには、`Lab` enum の `value` をキーとして連想配列を渡します（enum のケースは PHP の配列キーとして直接使用できません）。

```php
use Laravel\Ai\Enums\Lab;

$response = (new SalesCoach)->prompt(
    'Analyze this sales transcript...',
    provider: [
        Lab::Gemini->value => 'gemini-3-flash-preview',
        Lab::DeepSeek->value => 'deepseek-v4-pro',
    ],
);
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When faking queued image, audio, transcription, or embeddings generation, any `then` callback registered on the queued generation will be invoked with the faked response, allowing you to test the logic contained within the callback. If you would prefer that these callbacks are not invoked, you may fake the queue using `Queue::fake()` as well. -->
キューに入れた画像、音声、文字起こし、または埋め込みの生成をフェイクすると、キューに入れた生成に登録された `then` コールバックはフェイクしたレスポンスを受け取って呼び出されます。これにより、コールバックに含まれるロジックをテストできます。これらのコールバックを呼び出したくない場合は、`Queue::fake()` を使ってキューもフェイクできます。

<a name="testing-agents"></a>
<!-- ### Agents -->
### Agents

<!-- To fake an agent's responses during tests, call the `fake` method on the agent class. You may optionally provide an array of responses or a closure: -->
テスト中にエージェントのレスポンスを偽装するには、エージェントクラスの `fake` メソッドを呼び出します。必要に応じて、レスポンスの配列またはクロージャを指定できます。

```php
use App\Ai\Agents\SalesCoach;

// Automatically generate a fixed response for every prompt...
SalesCoach::fake();

// Provide a list of prompt responses...
SalesCoach::fake([
    'First response',
    'Second response',
]);

// Dynamically handle prompt responses based on the incoming prompt...
SalesCoach::fake(function (string $prompt) {
    return 'Response for: '.$prompt;
});
```

<!-- When faking an agent that returns structured output, you may provide arrays as responses. The agent will return a structured response containing the given data: -->
構造化出力を返すエージェントを偽装する場合は、レスポンスとして配列を指定できます。エージェントは、指定されたデータを含む構造化レスポンスを返します。

```php
SalesCoach::fake([
    ['score' => 87],
]);
```

<!-- You may also fake a response that is awaiting tool approval: -->
ツールの承認を待機しているレスポンスを偽装することもできます。

```php
use Laravel\Ai\Approvals\PendingApproval;
use Laravel\Ai\Responses\AgentResponse;

FileAssistant::fake([
    AgentResponse::fakeWithPendingApprovals([
        new PendingApproval(
            id: 'call_abc',
            tool: 'DeleteFile',
            arguments: ['path' => 'invoice.pdf'],
            reason: 'This will permanently delete a file.',
        ),
    ]),
]);

$response = (new FileAssistant)->prompt('Delete the invoice.');

$response->hasPendingApprovals(); // true
```

<!-- In addition, you can fake a response that includes reasoning. The fake emits reasoning events, so the reasoning is reported on streamed runs as well: -->
さらに、推論を含むレスポンスを偽装できます。この偽装レスポンスは推論イベントを発行するため、ストリーミング実行でも推論が報告されます。

```php
use Laravel\Ai\Responses\AgentResponse;

SalesCoach::fake([
    AgentResponse::fakeWithReasoning('They asked about pricing.', 'Plans start at $10.'),
]);

$response = (new SalesCoach)->stream('What does it cost?');

foreach ($response as $event) {
    // ...
}

$response->reasoning; // 'They asked about pricing.'
```

<!-- > **Note:** When `Agent::fake()` is invoked on an agent that returns structured output and fake output was not explicitly provided, Laravel will automatically generate fake data that matches your agent's defined output schema. -->
> **Note:** 構造化出力を返すエージェントで `Agent::fake()` が呼び出され、偽の出力が明示的に指定されていない場合、Laravel はエージェントに定義された出力スキーマに一致する偽のデータを自動的に生成します。

<!-- After prompting the agent, you may make assertions about the prompts that were received: -->
エージェントにプロンプトを出した後、受け取ったプロンプトについてアサーションを行うことができます。

```php
use Laravel\Ai\Prompts\AgentPrompt;

SalesCoach::assertPrompted('Analyze this...');

SalesCoach::assertPrompted(function (AgentPrompt $prompt) {
    return $prompt->contains('Analyze');
});

SalesCoach::assertPromptedTimes(3);

SalesCoach::assertNotPrompted('Missing prompt');

SalesCoach::assertNeverPrompted();
```

<!-- When asserting an approval continuation, you may inspect the prompt's approval decisions: -->
承認の継続を検証する際は、プロンプトの承認判断を確認できます。

```php
use Laravel\Ai\Approvals\Decisions;
use Laravel\Ai\Prompts\AgentPrompt;

FileAssistant::fake();

(new FileAssistant)->prompt(Decisions::from([
    'call_abc' => true,
]));

FileAssistant::assertPrompted(function (AgentPrompt $prompt) {
    return $prompt->hasApprovalDecisions()
        && $prompt->approvalDecisions->get('call_abc')->isApproved();
});
```

<!-- For queued agent invocations, use the queued assertion methods: -->
キューに入れられたエージェント呼び出しの場合は、キューへの登録を検証するアサーションメソッドを使用します。

```php
use Laravel\Ai\QueuedAgentPrompt;

SalesCoach::assertQueued('Analyze this...');

SalesCoach::assertQueued(function (QueuedAgentPrompt $prompt) {
    return $prompt->contains('Analyze');
});

SalesCoach::assertNotQueued('Missing prompt');

SalesCoach::assertNeverQueued();
```

<!-- To ensure all agent invocations have a corresponding fake response, you may use `preventStrayPrompts`. If an agent is invoked without a defined fake response, an exception will be thrown: -->
すべてのエージェント呼び出しに対応する偽の応答があることを確認するには、`preventStrayPrompts` を使用できます。偽の応答が定義されていない状態でエージェントが呼び出された場合、例外がスローされます。

```php
SalesCoach::fake()->preventStrayPrompts();
```

<a name="testing-images"></a>
<!-- ### Images -->
### Images

<!-- Image generations may be faked by invoking the `fake` method on the `Image` class. Once image has been faked, various assertions may be performed against the recorded image generation prompts: -->
`Image` クラスの `fake` メソッドを呼び出すことで、画像生成をフェイクできます。画像生成をフェイクすると、記録された画像生成プロンプトに対してさまざまなアサーションを行えます。

```php
use Laravel\Ai\Image;
use Laravel\Ai\Prompts\ImagePrompt;
use Laravel\Ai\Prompts\QueuedImagePrompt;

// Automatically generate a fixed response for every prompt...
Image::fake();

// Provide a list of prompt responses...
Image::fake([
    base64_encode($firstImage),
    base64_encode($secondImage),
]);

// Dynamically handle prompt responses based on the incoming prompt...
Image::fake(function (ImagePrompt $prompt) {
    return base64_encode('...');
});
```

<!-- After generating images, you may make assertions about the prompts that were received: -->
イメージを生成した後、受信したプロンプトについてアサーションを行うことができます。

```php
Image::assertGenerated(function (ImagePrompt $prompt) {
    return $prompt->contains('sunset') && $prompt->isLandscape();
});

Image::assertNotGenerated(
    fn (ImagePrompt $prompt) => $prompt->contains('Missing prompt')
);

Image::assertNothingGenerated();
```

<!-- For queued image generations, use the queued assertion methods: -->
キューに入れた画像生成を検証するには、キューへの登録を検証するアサーションメソッドを使用します。

```php
Image::assertQueued(
    fn (QueuedImagePrompt $prompt) => $prompt->contains('sunset')
);

Image::assertNotQueued(
    fn (QueuedImagePrompt $prompt) => $prompt->contains('Missing prompt')
);

Image::assertNothingQueued();
```

<!-- To ensure all image generations have a corresponding fake response, you may use `preventStrayImages`. If an image is generated without a defined fake response, an exception will be thrown: -->
すべてのイメージ生成に対応する偽の応答があることを確認するには、`preventStrayImages` を使用できます。偽の応答が定義されていない状態でイメージが生成された場合、例外がスローされます。

```php
Image::fake()->preventStrayImages();
```

<a name="testing-audio"></a>
<!-- ### Audio -->
### Audio

<!-- Audio generations may be faked by invoking the `fake` method on the `Audio` class. Once audio has been faked, various assertions may be performed against the recorded audio generation prompts: -->
`Audio` クラスの `fake` メソッドを呼び出すことで、音声生成をフェイクできます。音声生成をフェイクすると、記録された音声生成プロンプトに対してさまざまなアサーションを行えます。

```php
use Laravel\Ai\Audio;
use Laravel\Ai\Prompts\AudioPrompt;
use Laravel\Ai\Prompts\QueuedAudioPrompt;

// Automatically generate a fixed response for every prompt...
Audio::fake();

// Provide a list of prompt responses...
Audio::fake([
    base64_encode($firstAudio),
    base64_encode($secondAudio),
]);

// Dynamically handle prompt responses based on the incoming prompt...
Audio::fake(function (AudioPrompt $prompt) {
    return base64_encode('...');
});
```

<!-- After generating audio, you may make assertions about the prompts that were received: -->
音声を生成した後、受信したプロンプトについてアサーションを行うことができます。

```php
Audio::assertGenerated(function (AudioPrompt $prompt) {
    return $prompt->contains('Hello') && $prompt->isFemale();
});

Audio::assertNotGenerated(
    fn (AudioPrompt $prompt) => $prompt->contains('Missing prompt')
);

Audio::assertNothingGenerated();
```

<!-- For queued audio generations, use the queued assertion methods: -->
キューに入れられたオーディオ生成の場合は、キューへの登録を検証するアサーションメソッドを使用します。

```php
Audio::assertQueued(
    fn (QueuedAudioPrompt $prompt) => $prompt->contains('Hello')
);

Audio::assertNotQueued(
    fn (QueuedAudioPrompt $prompt) => $prompt->contains('Missing prompt')
);

Audio::assertNothingQueued();
```

<!-- To ensure all audio generations have a corresponding fake response, you may use `preventStrayAudio`. If audio is generated without a defined fake response, an exception will be thrown: -->
すべてのオーディオ生成に対応する偽の応答があることを確認するには、`preventStrayAudio` を使用できます。定義された偽の応答なしでオーディオが生成された場合、例外がスローされます。

```php
Audio::fake()->preventStrayAudio();
```

<a name="testing-transcriptions"></a>
<!-- ### Transcriptions -->
### Transcriptions

<!-- Transcription generations may be faked by invoking the `fake` method on the `Transcription` class. Once transcription has been faked, various assertions may be performed against the recorded transcription generation prompts: -->
`Transcription` クラスの `fake` メソッドを呼び出すことで、文字起こしの生成をフェイクできます。文字起こしの生成をフェイクすると、記録された文字起こし生成プロンプトに対してさまざまなアサーションを行えます。

```php
use Laravel\Ai\Transcription;
use Laravel\Ai\Prompts\TranscriptionPrompt;
use Laravel\Ai\Prompts\QueuedTranscriptionPrompt;

// Automatically generate a fixed response for every prompt...
Transcription::fake();

// Provide a list of prompt responses...
Transcription::fake([
    'First transcription text.',
    'Second transcription text.',
]);

// Dynamically handle prompt responses based on the incoming prompt...
Transcription::fake(function (TranscriptionPrompt $prompt) {
    return 'Transcribed text...';
});
```

<!-- After generating transcriptions, you may make assertions about the prompts that were received: -->
文字起こしを生成した後、受信したプロンプトについてアサーションを行うことができます。

```php
Transcription::assertGenerated(function (TranscriptionPrompt $prompt) {
    return $prompt->language === 'en' && $prompt->isDiarized();
});

Transcription::assertNotGenerated(
    fn (TranscriptionPrompt $prompt) => $prompt->language === 'fr'
);

Transcription::assertNothingGenerated();
```

<!-- For queued transcription generations, use the queued assertion methods: -->
キューに入れられたトランスクリプション生成の場合は、キューへの登録を検証するアサーションメソッドを使用します。

```php
Transcription::assertQueued(
    fn (QueuedTranscriptionPrompt $prompt) => $prompt->isDiarized()
);

Transcription::assertNotQueued(
    fn (QueuedTranscriptionPrompt $prompt) => $prompt->language === 'fr'
);

Transcription::assertNothingQueued();
```

<!-- To ensure all transcription generations have a corresponding fake response, you may use `preventStrayTranscriptions`. If a transcription is generated without a defined fake response, an exception will be thrown: -->
すべての転写生成に対応する偽の応答があることを確認するには、`preventStrayTranscriptions` を使用できます。偽の応答が定義されていない状態でトランスクリプションが生成された場合、例外がスローされます。

```php
Transcription::fake()->preventStrayTranscriptions();
```

<a name="testing-embeddings"></a>
<!-- ### Embeddings -->
### Embeddings

<!-- Embeddings generations may be faked by invoking the `fake` method on the `Embeddings` class. Once embeddings has been faked, various assertions may be performed against the recorded embeddings generation prompts: -->
`Embeddings` クラスの `fake` メソッドを呼び出すことで、埋め込みの生成をフェイクできます。埋め込みの生成をフェイクすると、記録された埋め込み生成プロンプトに対してさまざまなアサーションを行えます。

```php
use Laravel\Ai\Embeddings;
use Laravel\Ai\Prompts\EmbeddingsPrompt;
use Laravel\Ai\Prompts\QueuedEmbeddingsPrompt;

// Automatically generate fake embeddings of the proper dimensions for every prompt...
Embeddings::fake();

// Provide a list of prompt responses...
Embeddings::fake([
    [$firstEmbeddingVector],
    [$secondEmbeddingVector],
]);

// Dynamically handle prompt responses based on the incoming prompt...
Embeddings::fake(function (EmbeddingsPrompt $prompt) {
    return array_map(
        fn () => Embeddings::fakeEmbedding($prompt->dimensions),
        $prompt->inputs
    );
});
```

<!-- After generating embeddings, you may make assertions about the prompts that were received: -->
埋め込みを生成した後、受信したプロンプトについてアサーションを行うことができます。

```php
Embeddings::assertGenerated(function (EmbeddingsPrompt $prompt) {
    return $prompt->contains('Laravel') && $prompt->dimensions === 1536;
});

Embeddings::assertNotGenerated(
    fn (EmbeddingsPrompt $prompt) => $prompt->contains('Other')
);

Embeddings::assertNothingGenerated();
```

<!-- For queued embeddings generations, use the queued assertion methods: -->
キューに入れられた埋め込み生成の場合は、キューへの登録を検証するアサーションメソッドを使用します。

```php
Embeddings::assertQueued(
    fn (QueuedEmbeddingsPrompt $prompt) => $prompt->contains('Laravel')
);

Embeddings::assertNotQueued(
    fn (QueuedEmbeddingsPrompt $prompt) => $prompt->contains('Other')
);

Embeddings::assertNothingQueued();
```

<!-- To ensure all embeddings generations have a corresponding fake response, you may use `preventStrayEmbeddings`. If embeddings are generated without a defined fake response, an exception will be thrown: -->
すべての埋め込み生成に対応する偽の応答があることを確認するには、`preventStrayEmbeddings` を使用できます。偽の応答が定義されていない状態で埋め込みが生成された場合、例外がスローされます。

```php
Embeddings::fake()->preventStrayEmbeddings();
```

<a name="testing-reranking"></a>
<!-- ### Reranking -->
### Reranking

<!-- Reranking operations may be faked by invoking the `fake` method on the `Reranking` class: -->
リランキング操作は、`Reranking` クラスの `fake` メソッドを呼び出すことで偽装できます。

```php
use Laravel\Ai\Reranking;
use Laravel\Ai\Prompts\RerankingPrompt;
use Laravel\Ai\Responses\Data\RankedDocument;

// Automatically generate a fake reranked responses...
Reranking::fake();

// Provide custom responses...
Reranking::fake([
    [
        new RankedDocument(index: 0, document: 'First', score: 0.95),
        new RankedDocument(index: 1, document: 'Second', score: 0.80),
    ],
]);
```

<!-- After reranking, you may make assertions about the operations that were performed: -->
リランキング後、実行された操作についてアサーションを行うことができます。

```php
Reranking::assertReranked(function (RerankingPrompt $prompt) {
    return $prompt->contains('Laravel') && $prompt->limit === 5;
});

Reranking::assertNotReranked(
    fn (RerankingPrompt $prompt) => $prompt->contains('Django')
);

Reranking::assertNothingReranked();
```

<a name="testing-classification"></a>
<!-- ### Classification -->
### Classification

<!-- Classification may be faked by invoking the `fake` method on the `Classification` class. If no custom responses are provided, Laravel will automatically generate answers that match the shape of each question: -->
`Classification` クラスの `fake` メソッドを呼び出すことで、分類をモックできます。カスタムレスポンスを指定しない場合、Laravel は各質問の形式に合う回答を自動的に生成します。

```php
use Laravel\Ai\Classification;
use Laravel\Ai\Prompts\ClassificationPrompt;
use Laravel\Ai\Responses\Data\BooleanAnswer;
use Laravel\Ai\Responses\Data\ChoiceAnswer;

// Automatically generate fake answers...
Classification::fake();

// Provide answers for specific questions...
Classification::fake([
    [
        'urgent' => new BooleanAnswer(0.94),
        'department' => new ChoiceAnswer('technical', [
            'billing' => 0.08,
            'technical' => 0.87,
            'sales' => 0.05,
        ], confidence: 0.82),
    ],
]);

// Build answers from the prompt...
Classification::fake(fn (ClassificationPrompt $prompt) => [
    'urgent' => new BooleanAnswer($prompt->contains('ASAP') ? 1.0 : 0.0),
]);
```

<!-- Questions that are omitted from a fake response will still receive a generated answer, so your tests only need to provide the answers they make assertions against. -->
フェイクレスポンスで省略した質問にも生成された回答が返されるため、テストではアサーションの対象にする回答だけを指定すれば十分です。

<!-- After classifying, you may make assertions about the operations that were performed: -->
分類した後は、実行された操作についてアサーションを記述できます。

```php
Classification::assertClassified(function (ClassificationPrompt $prompt) {
    return $prompt->contains('refund') && $prompt->asks('department');
});

Classification::assertNotClassified(
    fn (ClassificationPrompt $prompt) => $prompt->asks('sentiment')
);

Classification::assertNothingClassified();
```

<a name="testing-files"></a>
<!-- ### Files -->
### Files

<!-- File operations may be faked by invoking the `fake` method on the `Files` class: -->
ファイル操作は、`Files` クラスの `fake` メソッドを呼び出すことでフェイクできます。

```php
use Laravel\Ai\Files;

Files::fake();
```

<!-- Once file operations have been faked, you may make assertions about the uploads and deletions that occurred: -->
ファイル操作が偽装されると、発生したアップロードと削除についてアサーションを行うことができます。

```php
use Laravel\Ai\Contracts\Files\StorableFile;
use Laravel\Ai\Files\Document;

// Store files...
Document::fromString('Hello, Laravel!', mimeType: 'text/plain')
    ->as('hello.txt')
    ->put();

// Make assertions...
Files::assertStored(fn (StorableFile $file) =>
    (string) $file === 'Hello, Laravel!' &&
        $file->mimeType() === 'text/plain'
);

Files::assertNotStored(fn (StorableFile $file) =>
    (string) $file === 'Hello, World!'
);

Files::assertNothingStored();
```

<!-- For asserting against file deletions, you may pass a file ID: -->
ファイルの削除をアサートするには、ファイル ID を渡すことができます。

```php
Files::assertDeleted('file-id');
Files::assertNotDeleted('file-id');
Files::assertNothingDeleted();
```

<a name="testing-vector-stores"></a>
<!-- ### Vector Stores -->
### Vector Stores

<!-- Vector store operations may be faked by invoking the `fake` method on the `Stores` class. Faking stores will also fake [file operations](#files) automatically: -->
`Stores` クラスの `fake` メソッドを呼び出すことで、ベクターストアの操作をフェイクできます。ストアをフェイクすると、[file operations](#files) も自動的にフェイクされます。

```php
use Laravel\Ai\Stores;

Stores::fake();
```

<!-- Once store operations have been faked, you may make assertions about the stores that were created or deleted: -->
ストア操作が偽装されると、作成または削除されたストアについてアサーションを行うことができます。

```php
use Laravel\Ai\Stores;

// Create store...
$store = Stores::create('Knowledge Base');

// Make assertions...
Stores::assertCreated('Knowledge Base');

Stores::assertCreated(fn (string $name, ?string $description) =>
    $name === 'Knowledge Base'
);

Stores::assertNotCreated('Other Store');

Stores::assertNothingCreated();
```

<!-- For asserting against store deletions, you may provide the store ID: -->
ストアの削除に対してアサートするには、ストア ID を指定できます。

```php
Stores::assertDeleted('store_id');
Stores::assertNotDeleted('other_store_id');
Stores::assertNothingDeleted();
```

<!-- To assert files were added or removed from a store, use the assertion methods on a given `Store` instance: -->
ファイルがストアに追加またはストアから削除されたことをアサートするには、特定の `Store` インスタンスでアサーション メソッドを使用します。

```php
Stores::fake();

$store = Stores::get('store_id');

// Add / remove files...
$store->add('added_id');
$store->remove('removed_id');

// Make assertions...
$store->assertAdded('added_id');
$store->assertRemoved('removed_id');

$store->assertNotAdded('other_file_id');
$store->assertNotRemoved('other_file_id');
```

<!-- If a file is stored in the provider's [file storage](#files) and added to a vector store in the same request, you may not know the file's provider ID. In this case, you can pass a closure to the `assertAdded` method to assert against the content of the added file: -->
ファイルがプロバイダの [file storage](#files) に保存され、同じリクエスト内のベクター ストアに追加された場合、ファイルのプロバイダ ID がわからない可能性があります。この場合、クロージャを `assertAdded` メソッドに渡して、追加されたファイルのコンテンツに対してアサートできます。

```php
use Laravel\Ai\Contracts\Files\StorableFile;
use Laravel\Ai\Files\Document;

$store->add(Document::fromString('Hello, World!', 'text/plain')->as('hello.txt'));

$store->assertAdded(fn (StorableFile $file) => $file->name() === 'hello.txt');
$store->assertAdded(fn (StorableFile $file) => $file->content() === 'Hello, World!');
```

<!-- When store operations are faked, files added to a store are returned by the store's `documents` method, and removed files are not. You may also seed a fake store with documents using the `withDocuments` method, which accepts file IDs or `StoreDocument` instances: -->
ストア操作を偽装すると、ストアに追加されたファイルはストアの `documents` メソッドから返され、削除されたファイルは返されません。`withDocuments` メソッドを使用して、偽のストアにドキュメントをシードすることもできます。このメソッドはファイル ID または `StoreDocument` インスタンスを受け取ります。

```php
use Laravel\Ai\Enums\StoreDocumentStatus;
use Laravel\Ai\Responses\Data\StoreDocument;
use Laravel\Ai\Stores;

Stores::fake()->withDocuments('store_id', [
    'file_id',
    new StoreDocument('document_id', status: StoreDocumentStatus::Pending),
]);

$documents = Stores::get('store_id')->documents();
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- The Laravel AI SDK dispatches a variety of [events](/docs/13.x/events), including: -->
Laravel AI SDK は、次のようなさまざまな [events](/docs/13.x/events) をディスパッチします。

- `AddingFileToStore`
- `AddingFileToStoreFailed`
- `AgentFailed`
- `AgentFailedOver`
- `AgentPrompted`
- `AgentStreamed`
- `AudioFailed`
- `AudioGenerated`
- `ClassificationFailed`
- `Classified`
- `Classifying`
- `CreatingStore`
- `CreatingStoreFailed`
- `EmbeddingsFailed`
- `EmbeddingsGenerated`
- `FileAddedToStore`
- `FileDeleted`
- `FileRemovedFromStore`
- `FileStored`
- `GeneratingAudio`
- `GeneratingEmbeddings`
- `GeneratingImage`
- `GeneratingTranscription`
- `ImageFailed`
- `ImageGenerated`
- `InvokingTool`
- `PromptingAgent`
- `ProviderFailedOver`
- `RemovingFileFromStore`
- `RemovingFileFromStoreFailed`
- `Reranked`
- `Reranking`
- `RerankingFailed`
- `StartingStep`
- `StepCompleted`
- `StepFailed`
- `StoreCreated`
- `StoreDeleted`
- `StoringFile`
- `StoringFileFailed`
- `StreamingAgent`
- `ToolApprovalRequested`
- `ToolApprovalResolved`
- `ToolFailed`
- `ToolInvoked`
- `TranscriptionFailed`
- `TranscriptionGenerated`

<!-- You can listen to any of these events to log or store AI SDK usage information. -->
これらのイベントのいずれかをリッスンして、AI SDK の使用情報を記録または保存できます。
