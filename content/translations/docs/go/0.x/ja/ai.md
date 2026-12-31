<!-- # AI SDK -->
# AI SDK

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Laravel Cloud](#laravel-cloud)
    - [Anthropic](#anthropic)
    - [OpenAI](#openai)
    - [Gemini](#gemini)
    - [ElevenLabs](#elevenlabs)
    - [xAI](#xai)
    - [TypeSafe](#typesafe)
    - [Ollama](#ollama)
    - [Default models](#default-models)
    - [Providers and failover](#providers-and-failover)
    - [Runtime providers and user keys](#runtime-providers-and-user-keys)
    - [Custom providers](#custom-providers)
- [Prompts](#prompts)
    - [Prompt options](#prompt-options)
    - [Attachments](#attachments)
- [Agents](#agents)
    - [Defining agents](#defining-agents)
    - [Invoking agents](#invoking-agents)
        - [Inspecting the response](#inspecting-the-response)
        - [Token usage and steps](#token-usage-and-steps)
        - [Returning responses from handlers](#returning-responses-from-handlers)
    - [Prompt caching](#prompt-caching)
- [Streaming](#streaming)
    - [HTTP streams](#http-streams)
    - [Consuming streams in Go](#consuming-streams-in-go)
    - [Broadcasting streams](#broadcasting-streams)
- [Storing conversations](#storing-conversations)
    - [Managing conversations](#managing-conversations)
    - [Attachments in stored conversations](#attachments-in-stored-conversations)
    - [Limiting loaded messages](#limiting-loaded-messages)
    - [Pruning old conversations](#pruning-old-conversations)
    - [Attaching metadata](#attaching-metadata)
    - [Database tables](#database-tables)
- [Structured output](#structured-output)
    - [Ad-hoc structured output](#ad-hoc-structured-output)
    - [Enums and field descriptions](#enums-and-field-descriptions)
    - [Validating model output](#validating-model-output)
- [Tools](#tools)
    - [Defining tools](#defining-tools)
        - [Accessing services and the database](#accessing-services-and-the-database)
        - [Tool context](#tool-context)
    - [Concurrency and errors](#concurrency-and-errors)
    - [Sub-agents](#sub-agents)
    - [Dynamic and provider tools](#dynamic-and-provider-tools)
        - [Dynamic tools](#dynamic-tools)
        - [Provider tools](#provider-tools)
    - [Tool choice and repair](#tool-choice-and-repair)
- [Controlling the step loop](#controlling-the-step-loop)
    - [Preparing steps and stop conditions](#preparing-steps-and-stop-conditions)
    - [Pruning messages](#pruning-messages)
    - [Step middleware](#step-middleware)
- [Tool approvals](#tool-approvals)
    - [Requiring approval](#requiring-approval)
    - [Inspecting and resuming approvals](#inspecting-and-resuming-approvals)
    - [Complete approval flow](#complete-approval-flow)
    - [Combining approvals with workflows](#combining-approvals-with-workflows)
- [Images](#images)
    - [Generating and editing images](#generating-and-editing-images)
    - [Storing images](#storing-images)
- [Audio](#audio)
    - [Generating speech](#generating-speech)
    - [Storing audio](#storing-audio)
- [Transcriptions](#transcriptions)
    - [Transcribing audio](#transcribing-audio)
    - [Speaker diarization](#speaker-diarization)
- [Embeddings](#embeddings)
    - [Generating embeddings](#generating-embeddings)
    - [Multimodal embeddings](#multimodal-embeddings)
    - [Querying embeddings](#querying-embeddings)
    - [Similarity search tool](#similarity-search-tool)
    - [Caching embeddings](#caching-embeddings)
    - [Batching and streaming](#batching-and-streaming)
- [Classification](#classification)
    - [Yes / no decisions](#yes-no-decisions)
    - [Choosing an option](#choosing-an-option)
    - [Rating on a scale](#rating-on-a-scale)
    - [Asking multiple questions](#asking-multiple-questions)
    - [Typed classification structs](#typed-classification-structs)
    - [Multimodal and structured inputs](#multimodal-and-structured-inputs)
    - [Classification providers and failover](#classification-providers-and-failover)
- [Events and tracing](#events-and-tracing)
- [Testing](#testing)
    - [Testing agents](#testing-agents)
        - [Scripting multi-step tool runs](#scripting-multi-step-tool-runs)
        - [Faking specific agents and providers](#faking-specific-agents-and-providers)
    - [Testing images](#testing-images)
    - [Testing audio](#testing-audio)
    - [Testing transcriptions](#testing-transcriptions)
    - [Testing embeddings](#testing-embeddings)
    - [Testing classification](#testing-classification)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The `go.laravel.com/ai` package provides a unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, TypeSafe, Ollama, and Laravel Cloud. With the AI SDK, you can build multi-step agents with tools and structured output, stream responses to browsers, generate and edit images, synthesize and transcribe audio, create vector embeddings, and classify content through one consistent interface. -->
`go.laravel.com/ai` パッケージは、OpenAI、Anthropic、Google Gemini、ElevenLabs、xAI、TypeSafe、Ollama、Laravel Cloud などの AI プロバイダとやり取りするための、統一された表現力豊かな API を提供します。AI SDK を使用すると、一貫したインターフェースを通じて、ツールと構造化出力を備えた複数ステップのエージェントの構築、ブラウザへのレスポンスのストリーミング、画像の生成と編集、音声の合成と文字起こし、ベクトル埋め込みの作成、コンテンツの分類ができます。

<!-- For a quick one-off request, call `ai.Prompt` with a prompt string and run it against a `context.Context` (such as a `*web.Request`, job context, or command context): -->
単発のリクエストを手早く実行するには、プロンプト文字列を指定して `ai.Prompt` を呼び出し、`context.Context`（`*web.Request`、ジョブのコンテキスト、コマンドのコンテキストなど）に対して実行します。

```go
res, err := ai
    Prompt("Summarize this changelog in two bullets.").
    Run(ctx)

if err != nil {
	return err
}

// res.Text                -> the model's reply
// res.Usage.TotalTokens() -> total tokens used
```

<!-- When an AI feature grows beyond a single prompt, define a reusable agent value with `ai.Agent`, attach tools, require structured output with `.Output[T]()`, stream tokens directly to browsers, or persist multi-turn conversations in your database. Reusable agents and tools typically live in an `agents/` package alongside your `handlers/` and `models/` packages. -->
AI 機能が単一のプロンプトでは収まらない規模になった場合は、`ai.Agent` で再利用可能なエージェント値を定義し、ツールの追加、`.Output[T]()` による構造化出力の必須化、ブラウザへのトークンの直接ストリーミング、複数ターンの会話のデータベースへの永続化ができます。再利用可能なエージェントとツールは通常、`handlers/` や `models/` パッケージと並ぶ `agents/` パッケージに配置します。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel configures the built-in AI providers from environment variables when your application boots. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`): -->
Laravel はアプリケーションの起動時に、環境変数から組み込みの AI プロバイダを設定します。デフォルトのテキストプロバイダ（`laravel-cloud`、`anthropic`、`openai`、`gemini`、`xai`、`ollama`、または設定で登録したカスタム名）を選択するには、`AI_PROVIDER` を設定します。埋め込み（`AI_EMBEDDINGS_PROVIDER`）、分類（`AI_CLASSIFICATION_PROVIDER`）、画像生成（`AI_IMAGES_PROVIDER`）、音声生成（`AI_AUDIO_PROVIDER`）、文字起こし（`AI_TRANSCRIPTION_PROVIDER`）についても、それぞれ別のデフォルトプロバイダを選択できます。

```env
AI_PROVIDER=laravel-cloud
AI_EMBEDDINGS_PROVIDER=laravel-cloud
AI_CLASSIFICATION_PROVIDER=laravel-cloud
AI_IMAGES_PROVIDER=gemini
AI_AUDIO_PROVIDER=openai
AI_TRANSCRIPTION_PROVIDER=openai
```

<!-- If `AI_PROVIDER` is unset, Laravel defaults to `laravel-cloud` for text, embeddings, and classification, `gemini` for images (`AI_IMAGES_PROVIDER`), and `openai` for audio and transcriptions. Every provider's configuration is also available in Go on `config.AI` inside `config.Config`. -->
`AI_PROVIDER` が設定されていない場合、Laravel はデフォルトとして、テキスト、埋め込み、分類には `laravel-cloud`、画像（`AI_IMAGES_PROVIDER`）には `gemini`、音声と文字起こしには `openai` を使用します。各プロバイダの設定は、Go でも `config.Config` 内の `config.AI` から利用できます。

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- The [Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) lets your application call models across providers through a single managed gateway on [Laravel Cloud](https://laravel.com/cloud): -->
[Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) を使用すると、アプリケーションは [Laravel Cloud](https://laravel.com/cloud) 上の単一のマネージドゲートウェイを通じて、複数のプロバイダのモデルを呼び出せます。

<!--
- **One API key across providers.** Access models from Anthropic, OpenAI, Google, Amazon, and Cloudflare without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps.** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring.** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.
-->
- **プロバイダ間で共通の API キー。** 個別のアカウント、キー、請求サイクルを管理することなく、Anthropic、OpenAI、Google、Amazon、Cloudflare のモデルにアクセスできます。
- **統一された残高と支出上限。** 単一のクレジット残高を利用し、キーごとに月間の支出上限を設定することで、AI やエージェントのコストが膨らむのを防げます。
- **環境への自動設定。** Laravel Cloud の環境に Model Gateway リソースを追加すると、`LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` が自動的に注入され、Cloud ダッシュボードで使用状況を追跡できます。

<!-- Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`: -->
`laravel-cloud` はテキスト、埋め込み、分類のデフォルトプロバイダであるため、ローカル開発にはゲートウェイキーだけが必要です。Cloud ダッシュボードまたは Cloud CLI でキーを発行し、`.env` に追加します。

```env
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

<!-- Model IDs use a `provider/model` format, such as `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other text models through stateless Open Responses automatically. -->
モデルのIDは、`anthropic/claude-sonnet-5-5`や`openai/gpt-6.2-sol`のように`provider/model`形式を使用します。Laravelは、ClaudeモデルをゲートウェイのAnthropic Messagesエンドポイントに、その他のテキストモデルをステートレスなOpen Responsesに自動的にルーティングします。

<!-- Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`). You may override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS`, and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`). -->
リクエストはデフォルトで`https://gateway.laravel.cloud`に送信されます（`LARAVEL_CLOUD_MODEL_GATEWAY_URL`）。デフォルトモデルと各ティアのモデルは、`LARAVEL_CLOUD_MODEL`、`LARAVEL_CLOUD_CHEAPEST_MODEL`、`LARAVEL_CLOUD_SMARTEST_MODEL`、`LARAVEL_CLOUD_EMBEDDING_MODEL`（デフォルトは`amazon/nova-2-multimodal-embeddings`）、`LARAVEL_CLOUD_EMBEDDING_DIMENSIONS`、`LARAVEL_CLOUD_CLASSIFICATION_MODEL`（デフォルトは`cloudflare/clef-2`）で上書きできます。

<!--
> [!NOTE]
> The Laravel Cloud Model Gateway does not fetch remote file URLs. Attach inline bytes, local files, storage paths, or uploads instead of `ai.FromURL`.
-->
> [!NOTE]
> Laravel Cloud Model GatewayはリモートURLからファイルを取得しません。`ai.FromURL`の代わりに、インラインのバイト列、ローカルファイル、ストレージパス、またはアップロードを添付してください。

<a name="anthropic"></a>
<!-- ### Anthropic -->
### Anthropic

<!-- To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file: -->
AnthropicのMessages APIを使用するには、`ANTHROPIC_API_KEY`を設定し、`.env`ファイルで`AI_PROVIDER`を`anthropic`に変更します。

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-5-5
```

<!-- Optional overrides include `ANTHROPIC_URL` (defaults to `https://api.anthropic.com`), `ANTHROPIC_VERSION` (defaults to `2023-06-01`), `ANTHROPIC_CHEAPEST_MODEL`, and `ANTHROPIC_SMARTEST_MODEL`. -->
任意の上書き設定には、`ANTHROPIC_URL`（デフォルトは`https://api.anthropic.com`）、`ANTHROPIC_VERSION`（デフォルトは`2023-06-01`）、`ANTHROPIC_CHEAPEST_MODEL`、`ANTHROPIC_SMARTEST_MODEL`があります。

<a name="openai"></a>
<!-- ### OpenAI -->
### OpenAI

<!-- Set `OPENAI_API_KEY` to call OpenAI's Responses, Embeddings, Images, Audio, and Transcriptions APIs: -->
OpenAIのResponses、Embeddings、Images、Audio、Transcriptions APIを呼び出すには、`OPENAI_API_KEY`を設定します。

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.2-sol
```

<!-- Optional overrides include `OPENAI_URL` (defaults to `https://api.openai.com/v1`), `OPENAI_ORGANIZATION`, `OPENAI_PROJECT`, `OPENAI_CHEAPEST_MODEL`, `OPENAI_SMARTEST_MODEL`, `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`), `OPENAI_EMBEDDING_DIMENSIONS`, `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`. -->
任意の上書き設定には、`OPENAI_URL`（デフォルトは`https://api.openai.com/v1`）、`OPENAI_ORGANIZATION`、`OPENAI_PROJECT`、`OPENAI_CHEAPEST_MODEL`、`OPENAI_SMARTEST_MODEL`、`OPENAI_EMBEDDING_MODEL`（デフォルトは`text-embedding-3-small`）、`OPENAI_EMBEDDING_DIMENSIONS`、`OPENAI_IMAGE_MODEL`、`OPENAI_AUDIO_MODEL`、`OPENAI_TRANSCRIPTION_MODEL`があります。

<a name="gemini"></a>
<!-- ### Gemini -->
### Gemini

<!-- Set `GEMINI_API_KEY` to call Google's Gemini APIs for text, embeddings, classification, images, speech, and transcription: -->
テキスト、埋め込み、分類、画像、音声、文字起こし用のGoogleのGemini APIを呼び出すには、`GEMINI_API_KEY`を設定します。

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-4-hydrogen
```

<!-- Optional overrides include `GEMINI_URL` (defaults to `https://generativelanguage.googleapis.com`), `GEMINI_CHEAPEST_MODEL`, `GEMINI_SMARTEST_MODEL`, `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`), `GEMINI_EMBEDDING_DIMENSIONS`, `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`. -->
任意で上書きできる設定には、`GEMINI_URL`（デフォルトは `https://generativelanguage.googleapis.com`）、`GEMINI_CHEAPEST_MODEL`、`GEMINI_SMARTEST_MODEL`、`GEMINI_EMBEDDING_MODEL`（デフォルトは `gemini-embedding-2`）、`GEMINI_EMBEDDING_DIMENSIONS`、`GEMINI_CLASSIFICATION_MODEL`（デフォルトは `gemini-decision-2`）、`GEMINI_IMAGE_MODEL`、`GEMINI_AUDIO_MODEL`、`GEMINI_TRANSCRIPTION_MODEL`があります。

<a name="elevenlabs"></a>
<!-- ### ElevenLabs -->
### ElevenLabs

<!-- To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`: -->
音声生成または文字起こしに ElevenLabs を設定するには、`ELEVENLABS_API_KEY` を設定し、`AI_AUDIO_PROVIDER` または `AI_TRANSCRIPTION_PROVIDER` に `eleven` を指定します。

```env
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

<!-- Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.Voice(...)`. -->
Laravel のデフォルトの ElevenLabs 音声には有料プランが必要です。無料プランを使用している場合は、アカウントで使用できる音声の ID を `.Voice(...)` に渡してください。

<!-- You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only. -->
`ELEVENLABS_AUDIO_MODEL`（デフォルトは `eleven_multilingual_v2`）と `ELEVENLABS_TRANSCRIPTION_MODEL`（デフォルトは `scribe_v2`）でデフォルトモデルを上書きできます。また、`ELEVENLABS_URL` を設定してカスタムベース URL を指定することもできます。ElevenLabs は音声生成と文字起こしのみをサポートします。

<a name="xai"></a>
<!-- ### xAI -->
### xAI

<!-- To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`: -->
xAI の Grok モデルでテキストまたは画像を生成するには、`XAI_API_KEY` を設定し、`AI_PROVIDER` または `AI_IMAGES_PROVIDER` に `xai` を指定します。

```env
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=xai-...
```

<!-- Optional overrides include `XAI_URL` (defaults to `https://api.x.ai/v1`), `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, `XAI_SMARTEST_MODEL`, and `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`). -->
任意で上書きできる設定には、`XAI_URL`（デフォルトは `https://api.x.ai/v1`）、`XAI_MODEL`、`XAI_CHEAPEST_MODEL`、`XAI_SMARTEST_MODEL`、`XAI_IMAGE_MODEL`（デフォルトは `grok-imagine-image-2.0`）があります。

<a name="typesafe"></a>
<!-- ### TypeSafe -->
### TypeSafe

<!-- To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`: -->
TypeSafe の Jev 分類モデルを直接呼び出すには、`TYPESAFE_API_KEY` を設定し、`AI_CLASSIFICATION_PROVIDER` を `typesafe` に切り替えます。

```env
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

<!-- You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings. -->
`TYPESAFE_URL` を設定してカスタムベース URL を指定できます。TypeSafe は分類プロバイダであり、テキスト生成や埋め込みをサポートしていません。

<a name="ollama"></a>
<!-- ### Ollama -->
### Ollama

<!-- Point `AI_PROVIDER=ollama` at a local Ollama server to run models on your own machine without an API key: -->
`AI_PROVIDER=ollama` と設定してローカルの Ollama サーバを使用すると、API キーなしで自分のマシン上でモデルを実行できます。

```env
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/v1
OLLAMA_MODEL=llama3.2
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

<!-- You may also configure `OLLAMA_API_KEY`, `OLLAMA_CHEAPEST_MODEL`, and `OLLAMA_SMARTEST_MODEL`. -->
`OLLAMA_API_KEY`、`OLLAMA_CHEAPEST_MODEL`、`OLLAMA_SMARTEST_MODEL`も設定できます。

<a name="default-models"></a>
<!-- ### Default models -->
### Default models

<!-- Rather than hardcoding model identifiers across your codebase, pass one of three portable model tiers to `.Model(...)`: `ai.Cheapest`, `ai.Balanced`, or `ai.Smartest`. When you omit `.Model(...)`, Laravel uses the provider's balanced default. -->
コードベース全体でモデル識別子をハードコードする代わりに、`.Model(...)`に`ai.Cheapest`、`ai.Balanced`、`ai.Smartest`のいずれかのポータブルなモデル階層を渡します。`.Model(...)`を省略すると、Laravelはプロバイダのバランスの取れたデフォルトを使用します。

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Cheapest | Balanced | Smartest |
| --- | --- | --- | --- |
| Laravel Cloud | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-fable-5-2` |
| Anthropic | `claude-haiku-5-5` | `claude-sonnet-5-5` | `claude-fable-5-2` |
| OpenAI | `gpt-6-luna` | `gpt-6.2-sol` | `gpt-6.3-astra` |
| Gemini | `gemini-3.5-flash-lite` | `gemini-4-hydrogen` | `gemini-4-carbon` |
| xAI | `grok-4.20-non-reasoning` | `grok-4.7` | `grok-4.7` |
| Ollama | `llama3.2` | `llama3.2` | `llama3.2` |
-->
| プロバイダ | 最安 | バランス型 | 最高性能 |
| --- | --- | --- | --- |
| Laravel Cloud | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-fable-5-2` |
| Anthropic | `claude-haiku-5-5` | `claude-sonnet-5-5` | `claude-fable-5-2` |
| OpenAI | `gpt-6-luna` | `gpt-6.2-sol` | `gpt-6.3-astra` |
| Gemini | `gemini-3.5-flash-lite` | `gemini-4-hydrogen` | `gemini-4-carbon` |
| xAI | `grok-4.20-non-reasoning` | `grok-4.7` | `grok-4.7` |
| Ollama | `llama3.2` | `llama3.2` | `llama3.2` |

</div>

<!-- Providers that support [images](#images), [audio](#audio), or [transcriptions](#transcriptions) define default media models: -->
[images](#images)、[audio](#audio)、または[transcriptions](#transcriptions)をサポートするプロバイダは、デフォルトのメディアモデルを定義します。

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Images | Audio | Transcriptions |
| --- | --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | `gpt-4o-mini-tts` | `gpt-transcribe` |
| Gemini | `gemini-nano-banana-3` | `gemini-3.8-flash-lite-tts` | `gemini-3.5-transcribe` |
| ElevenLabs | - | `eleven_multilingual_v2` | `scribe_v2` |
| xAI | `grok-imagine-image-2.0` | - | - |
-->
| プロバイダ | 画像 | 音声 | 文字起こし |
| --- | --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | `gpt-4o-mini-tts` | `gpt-transcribe` |
| Gemini | `gemini-nano-banana-3` | `gemini-3.8-flash-lite-tts` | `gemini-3.5-transcribe` |
| ElevenLabs | - | `eleven_multilingual_v2` | `scribe_v2` |
| xAI | `grok-imagine-image-2.0` | - | - |

</div>

<!-- Providers that support [embeddings](#embeddings) define a default embedding model: -->
[embeddings](#embeddings)をサポートするプロバイダは、デフォルトの埋め込みモデルを定義しています。

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Model |
| --- | --- |
| Laravel Cloud | `amazon/nova-2-multimodal-embeddings` |
| OpenAI | `text-embedding-3-small` |
| Gemini | `gemini-embedding-2` |
| Ollama | `nomic-embed-text` |
-->
| プロバイダ | モデル |
| --- | --- |
| Laravel Cloud | `amazon/nova-2-multimodal-embeddings` |
| OpenAI | `text-embedding-3-small` |
| Gemini | `gemini-embedding-2` |
| Ollama | `nomic-embed-text` |

</div>

<!-- Providers that support [classification](#classification) define a default decision model: -->
[classification](#classification)をサポートするプロバイダは、デフォルトの意思決定モデルを定義します。

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Model |
| --- | --- |
| Laravel Cloud | `cloudflare/clef-2` |
| TypeSafe | `jev-1.14.0` |
| Gemini | `gemini-decision-2` |
-->
| プロバイダ | モデル |
| --- | --- |
| Laravel Cloud | `cloudflare/clef-2` |
| TypeSafe | `jev-1.14.0` |
| Gemini | `gemini-decision-2` |

</div>

<!-- When you need a concrete model identifier instead of a tier, pass `ai.ModelID`: -->
ティアの代わりに具体的なモデル識別子が必要な場合は、`ai.ModelID` を渡します。

```go
res, err := ai.Prompt("Draft a changelog entry.").
	Provider(ai.Provider("laravel-cloud")).
	Model(ai.ModelID("openai/gpt-6.2-sol")).
	Run(r)
```

<a name="providers-and-failover"></a>
<!-- ### Providers and failover -->
### Providers and failover

<!-- Pass `ai.Provider(name)` to override the default provider for a single prompt or agent. When uptime matters, call `.Failover(...)` with an ordered list of providers: -->
単一のプロンプトまたはエージェントのデフォルトプロバイダを上書きするには、`ai.Provider(name)` を渡します。稼働時間が重要な場合は、プロバイダを優先順に並べたリストを指定して `.Failover(...)` を呼び出します。

```go
res, err := ai.Prompt("Summarize the incident timeline.").
	Failover(
		ai.Provider("anthropic").WithModel(ai.Balanced),
		ai.Provider("openai").WithModel(ai.Balanced),
		ai.Provider("gemini").WithModel(ai.Balanced),
	).
	Run(r)
```

<!-- Laravel tries each provider in order when an attempt fails with a rate limit (`*ai.RateLimitedError`), overload (`*ai.OverloadedError`), exhausted credits (`*ai.InsufficientCreditsError`), timeout, or `5xx` server error. Client errors (`4xx` validation or bad credentials) fail immediately without trying fallback providers. -->
レート制限（`*ai.RateLimitedError`）、過負荷（`*ai.OverloadedError`）、クレジットの枯渇（`*ai.InsufficientCreditsError`）、タイムアウト、または `5xx` サーバエラーによって試行が失敗した場合、Laravel は各プロバイダを順番に試します。クライアントエラー（`4xx` バリデーションまたは不正な認証情報）の場合は、フォールバックプロバイダを試さずに直ちに失敗します。

<!--
> [!NOTE]
> Once any local tool has executed during a multi-step turn, or once a stream has emitted chunks to the client, Laravel stops failing over to a different provider so side effects and partial output stay consistent.
-->
> [!NOTE]
> 複数ステップのターン中にローカルツールが実行された場合、またはストリームがクライアントにチャンクを送信した場合、Laravel は副作用と部分的な出力の一貫性を保つため、別のプロバイダへのフェイルオーバーを停止します。

<a name="runtime-providers-and-user-keys"></a>
<!-- ### Runtime providers and user keys -->
### Runtime providers and user keys

<!-- If your application lets tenants bring their own API keys (BYOK) or routes requests to per-user endpoints, build a provider target at runtime instead of reading from environment variables: -->
アプリケーションがテナント自身の API キーの持ち込み（BYOK）を許可している場合や、ユーザーごとのエンドポイントにリクエストをルーティングする場合は、環境変数から読み取る代わりに、実行時にプロバイダターゲットを構築します。

```go
res, err := ai.Prompt("Analyze these quarterly numbers.").
	Provider(ai.OpenAI(tenant.OpenAIKey).WithModel(ai.Smartest)).
	Run(r)
```

<!-- Laravel provides runtime constructors for every built-in provider: -->
Laravel は、組み込みのすべてのプロバイダに対して実行時コンストラクタを提供します。

```go
ai.Anthropic(apiKey)
ai.OpenAI(apiKey)
ai.Gemini(apiKey)
ai.LaravelCloud(apiKey)
ai.XAI(apiKey)
ai.ElevenLabs(apiKey)
ai.TypeSafe(apiKey)
ai.Ollama("http://gpu.internal:11434/v1")
ai.OpenAICompatible("https://api.groq.com/openai/v1", groqKey)
```

<!-- Each runtime target supports `.WithModel(model)`, `.BaseURL(url)`, `.Header(key, value)`, and `.Option(key, value)`, and you can mix runtime targets inside `ai.Failover(...)`. -->
各実行時ターゲットは `.WithModel(model)`、`.BaseURL(url)`、`.Header(key, value)`、`.Option(key, value)` をサポートしており、`ai.Failover(...)` 内で実行時ターゲットを混在させることができます。

<a name="custom-providers"></a>
<!-- ### Custom providers -->
### Custom providers

<!-- To integrate a proprietary gateway or a model vendor that is not built in, implement `ai.TextProvider` and register it in `laravel.Options.AIProviders` (or from a package through `Registrar.AIProvider`): -->
独自のゲートウェイや組み込まれていないモデルベンダを統合するには、`ai.TextProvider` を実装し、`laravel.Options.AIProviders` に登録します（または、パッケージから `Registrar.AIProvider` を通じて登録します）。

```go
// bootstrap/app.go
laravel.Options{
	AIProviders: map[string]ai.TextProvider{
		"bedrock": bedrock.New(cfg),
	},
}
```

<!-- Once registered, select it with `AI_PROVIDER=bedrock` or `ai.Provider("bedrock")`. If your provider needs per-request runtime configuration, register a factory in `Options.AIDrivers` (or `Registrar.AIDriver`) and select it with `ai.Driver("bedrock", map[string]any{"region": tenant.Region})`. -->
登録後、`AI_PROVIDER=bedrock`または`ai.Provider("bedrock")`で選択します。プロバイダにリクエストごとの実行時設定が必要な場合は、`Options.AIDrivers`（または`Registrar.AIDriver`）にファクトリを登録し、`ai.Driver("bedrock", map[string]any{"region": tenant.Region})`で選択します。

<!-- For one-off inline providers, wrap any `ai.TextProvider` with `ai.Custom(provider)`, or wrap any `ai.EmbeddingProvider`, `ai.ClassificationProvider`, `ai.ImageProvider`, `ai.AudioProvider`, or `ai.TranscriptionProvider` with `ai.CustomService(name, provider)`. -->
一度限りのインラインプロバイダには、任意の`ai.TextProvider`を`ai.Custom(provider)`でラップするか、任意の`ai.EmbeddingProvider`、`ai.ClassificationProvider`、`ai.ImageProvider`、`ai.AudioProvider`、または`ai.TranscriptionProvider`を`ai.CustomService(name, provider)`でラップします。

<a name="prompts"></a>
<!-- ## Prompts -->
## Prompts

<!-- For standalone tasks that do not need a reusable agent definition, build a request with `ai.Prompt` and finish it with `.Run(ctx)` or `.Stream(ctx)`: -->
再利用可能なエージェント定義を必要としない単独のタスクでは、`ai.Prompt`でリクエストを構築し、`.Run(ctx)`または`.Stream(ctx)`で完了します。

```go
res, err := ai.Prompt("Rewrite this paragraph in plain English: " + draft).
	Instructions("Preserve technical accuracy while cutting jargon.").
	Run(r)
```

<!-- Every builder method on `ai.Pending[T]` returns a new immutable copy, so you can share a configured base prompt across calls without mutating it. -->
`ai.Pending[T]`の各ビルダメソッドは変更不可能な新しいコピーを返すため、設定済みのベースプロンプトを変更せずに呼び出し間で共有できます。

<a name="prompt-options"></a>
<!-- ### Prompt options -->
### Prompt options

<!-- Tune sampling, budgets, reasoning effort, HTTP headers, timeouts, and provider-specific parameters directly on the prompt or agent: -->
サンプリング、予算、推論の程度、HTTPヘッダ、タイムアウト、プロバイダ固有のパラメータをプロンプトまたはエージェントで直接調整します。

```go
res, err := ai.Prompt("Design a partitioning strategy for this schema.").
	Instructions("Explain tradeoffs concisely.").
	Model(ai.Smartest).
	Reasoning(ai.ReasoningHigh).
	MaxOutputTokens(2048).
	StopSequences("---").
	Seed(42).
	Timeout(45 * time.Second).
	Header("X-Request-Source", "architecture-review").
	Run(r)
```

<!-- You may also set `.Temperature(0.2)` and `.TopP(0.9)` for providers and models that support sampling controls. Models that forbid custom sampling parameters (such as Claude 5.x, GPT-6.x, and reasoning modes) automatically ignore those fields so shared agents and failover chains stay portable. On Gemini, thinking tokens count against `MaxOutputTokens`, so give reasoning prompts enough budget for both thinking and the final answer. -->
サンプリング制御をサポートするプロバイダとモデルには、`.Temperature(0.2)`と`.TopP(0.9)`も設定できます。カスタムサンプリングパラメータを禁止するモデル（Claude 5.x、GPT-6.x、推論モードなど）では、共有エージェントとフェイルオーバーチェーンの移植性を保つため、これらのフィールドは自動的に無視されます。Geminiでは思考トークンが`MaxOutputTokens`に含まれるため、推論プロンプトには思考と最終回答の両方に十分な予算を割り当ててください。

<!-- To supply an explicit multi-turn message history without using the database conversation store, call `.Messages(...)` with `ai.SystemMessage`, `ai.UserMessage`, and `ai.AssistantMessage`: -->
データベースの会話ストアを使わずに、複数ターンのメッセージ履歴を明示的に渡すには、`ai.SystemMessage`、`ai.UserMessage`、`ai.AssistantMessage`を指定して`.Messages(...)`を呼び出します。

```go
res, err := ai.Prompt("What else should I pack?").
	Messages(
		ai.UserMessage("I am flying to Tokyo in November."),
		ai.AssistantMessage("Pack layers and a compact umbrella."),
	).
	Run(r)
```

<a name="attachments"></a>
<!-- ### Attachments -->
### Attachments

<!-- To send images, PDFs, audio clips, or other documents alongside a prompt, pass an attachment to `.Attach(...)`. -->
画像、PDF、音声クリップ、その他のドキュメントをプロンプトとともに送信するには、`.Attach(...)`に添付ファイルを渡します。

<!-- Use `ai.FromBytes` when you already have the file's contents in memory, or `ai.FromURL` to reference a remote image or document by URL: -->
ファイルの内容がすでにメモリにある場合は `ai.FromBytes` を使用し、リモートの画像やドキュメントを URL で参照する場合は `ai.FromURL` を使用します:

```go
res, err := ai.Prompt("Extract the invoice total from this PDF.").
	Attach(ai.FromBytes(pdfBytes, "application/pdf")).
	Run(ctx)

description, err := ai.Prompt("Describe what is shown in this screenshot.").
	Attach(ai.FromURL("https://example.com/screen.png", "image/png")).
	Run(ctx)
```

<!-- To attach a file from your default [storage disk](filesystem.md), a named storage disk, or a local path relative to your application's base path, use `ai.FromStorage`, `ai.FromDisk`, or `ai.FromPath`. Each infers the MIME type and filename from the path and reads the file lazily when the prompt runs: -->
デフォルトの [storage disk](filesystem.md)、名前付きストレージディスク、またはアプリケーションのベースパスからの相対ローカルパスにあるファイルを添付するには、`ai.FromStorage`、`ai.FromDisk`、または `ai.FromPath` を使用します。いずれもパスから MIME 型とファイル名を推論し、プロンプトの実行時にファイルを遅延読み込みします:

```go
res, err := ai.Prompt("Summarize the line items on this invoice.").
	Attach(ai.FromStorage("invoices/2026-04.pdf")).
	Run(ctx)

report := ai.FromDisk("s3", "reports/q1.pdf")
terms := ai.FromPath("resources/terms.pdf")
```

<!-- To attach a `*web.Upload` from a multipart form request, wrap it with `ai.FromUpload`: -->
マルチパートフォームリクエストから `*web.Upload` を添付するには、`ai.FromUpload` でラップします:

```go
res, err := ai.Prompt("List every line item and the total.").
	Attach(ai.FromUpload(in.Receipt)).
	Run(r)
```

<!-- When you need to customize the display filename or override the inferred MIME type on any attachment, chain `.Name(...)` and `.ContentType(...)`: -->
添付ファイルの表示ファイル名をカスタマイズしたり、推論された MIME 型を上書きしたりする必要がある場合は、`.Name(...)` と `.ContentType(...)` をチェーンします:

```go
invoice := ai.FromStorage("exports/42.bin").
	Name("invoice-42.pdf").
	ContentType("application/pdf")
```

<a name="agents"></a>
<!-- ## Agents -->
## Agents

<!-- While one-off prompts are great for quick generations, most AI features outgrow a single prompt call. When you want to package reusable instructions, tools, model configuration, middleware, or structured output so they can be shared across handlers, jobs, commands, and workflows, define a reusable agent value with `ai.Agent`. Think of an agent as a focused assistant (such as a support coach, billing specialist, or documentation helper) that you configure once and invoke wherever your application needs it. -->
使い捨てのプロンプトは手早く生成するのに便利ですが、ほとんどの AI 機能は単一のプロンプト呼び出しでは収まらなくなります。再利用可能な指示、ツール、モデル設定、ミドルウェア、構造化出力をまとめて、ハンドラ、ジョブ、コマンド、ワークフロー間で共有したい場合は、`ai.Agent` で再利用可能なエージェントの値を定義します。エージェントは、サポートコーチ、請求担当、ドキュメントヘルパなど、一度設定すればアプリケーションが必要とする場所で呼び出せる、特定の役割に特化したアシスタントと考えてください。

<a name="defining-agents"></a>
<!-- ### Defining agents -->
### Defining agents

<!-- By convention, place your agents in an `agents/` package alongside your `handlers/` and `models/` packages, keeping tools next to the agent that uses them or in a shared `tools/` package. -->
慣例として、エージェントは `handlers/` および `models/` パッケージと並ぶ `agents/` パッケージに配置し、ツールはそれを使用するエージェントの近くか、共有の `tools/` パッケージに配置します。

<!-- Create a named agent with `ai.Agent(name)`. Because `ai.Definition[T]` is immutable, you can define agents as package-level values or return them from ordinary Go functions that accept domain inputs: -->
`ai.Agent(name)` で名前付きエージェントを作成します。`ai.Definition[T]` はイミュータブルなので、エージェントをパッケージレベルの値として定義することも、ドメイン入力を受け取る通常の Go 関数から返すこともできます:

```go
// agents/support.go
package agents

import "go.laravel.com/ai"

var SupportCoach = ai.Agent("support-coach").
	Instructions("Help support engineers draft accurate, empathetic customer replies.").
	Model(ai.Balanced).
	MaxSteps(6)

func SupportCoachFor(plan string) ai.Definition[string] {
	return SupportCoach.Instructions(
		"Help support engineers reply to a customer on the " + plan + " plan.",
	)
}
```

<a name="invoking-agents"></a>
<!-- ### Invoking agents -->
### Invoking agents

<!-- Call `.Prompt(text)` on an agent definition to create a per-turn `ai.Pending[T]`, override any per-request options or include [attachments](#attachments) if needed, and call `.Run(ctx)`: -->
エージェント定義で `.Prompt(text)` を呼び出してターンごとの `ai.Pending[T]` を作成し、必要に応じてリクエストごとのオプションを上書きするか [attachments](#attachments) を含めてから、`.Run(ctx)` を呼び出します:

```go
res, err := agents.SupportCoach.
	Prompt("Draft a reply explaining our refund window.").
	Run(r)

res, err = agents.SupportCoach.
	Prompt("Review the line items on this invoice.").
	Attach(ai.FromStorage("invoices/2026-04.pdf")).
	Run(r)
```

<a name="inspecting-the-response"></a>
<!-- #### Inspecting the response -->
#### Inspecting the response

<!-- `Run(ctx)` returns a typed `*ai.Response[T]`. For text agents, both `res.Output` and `res.Text` hold the final text response; for structured agents, `res.Output` holds the validated Go struct while `res.Text` holds the raw JSON text. -->
`Run(ctx)`は型付きの`*ai.Response[T]`を返します。テキストエージェントでは、`res.Output`と`res.Text`の両方に最終的なテキストレスポンスが格納されます。構造化エージェントでは、`res.Output`にバリデーション済みのGo構造体が、`res.Text`に生のJSONテキストが格納されます。

```go
res.Output           // T (string or your structured output struct)
res.Text             // Final assistant text
res.Reasoning        // Model reasoning summary, if any
res.Citations        // Web citations returned by hosted search tools
res.ToolCalls        // All tool calls requested across the run
res.ToolResults      // All tool results returned across the run
res.Messages         // Full message transcript for the turn
res.FinishReason     // ai.FinishStop, ai.FinishToolCalls, ai.FinishLength, ...
res.StoppedBy        // ai.StoppedNatural, ai.StoppedCondition, ai.StoppedAwaitingApproval, ...
res.Provider         // Provider that served the final step
res.Model            // Concrete model ID that answered
res.ConversationID   // Persisted conversation ID when Remember / ForUser is used
```

<a name="token-usage-and-steps"></a>
<!-- #### Token usage and steps -->
#### Token usage and steps

<!-- Every response aggregates token counts across all steps in `res.Usage`. `InputTokens` holds the total prompt tokens sent to the model (including cached reads and cache writes), `OutputTokens` holds the total completion tokens generated (including reasoning tokens), and `TotalTokens()` returns their sum: -->
すべてのレスポンスは、全ステップのトークン数を`res.Usage`に集計します。`InputTokens`にはモデルに送信されたプロンプトトークンの合計数（キャッシュの読み取りと書き込みを含む）が、`OutputTokens`には生成された補完トークンの合計数（推論トークンを含む）が格納され、`TotalTokens()`はそれらの合計を返します。

```go
slog.InfoContext(r, "Agent run completed",
	"provider", res.Provider,
	"model", res.Model,
	"input_tokens", res.Usage.InputTokens,
	"output_tokens", res.Usage.OutputTokens,
	"total_tokens", res.Usage.TotalTokens(),
	"steps", len(res.Steps),
	"stopped_by", res.StoppedBy,
)
```

<!-- When a provider reports [prompt caching](#prompt-caching) or reasoning usage, `CacheReadTokens`, `CacheWriteTokens`, and `ReasoningTokens` hold those counts. Call `UncachedInputTokens()` when you need the number of input tokens that were neither read from nor written to cache: -->
プロバイダが[prompt caching](#prompt-caching)または推論の使用量を報告すると、`CacheReadTokens`、`CacheWriteTokens`、`ReasoningTokens`にそれぞれの数が格納されます。キャッシュから読み取られず、キャッシュにも書き込まれなかった入力トークンの数が必要な場合は、`UncachedInputTokens()`を呼び出します。

```go
cached := res.Usage.CacheReadTokens
uncached := res.Usage.UncachedInputTokens()
```

<!-- Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `RawUsage` holds the provider's own `usage` object as raw JSON, so you can decode any field the provider sends: -->
一部のプロバイダは、Anthropicの`speed`やWeb検索回数など、リクエストのコストに影響しますがトークン数ではない詳細も報告します。各ステップの`RawUsage`には、プロバイダ固有の`usage`オブジェクトが生のJSONとして格納されるため、プロバイダが送信する任意のフィールドをデコードできます。

```go
for _, step := range res.Steps {
	if step.RawUsage == nil {
		continue
	}

	var usage struct {
		Speed         string `json:"speed"`
		ServerToolUse struct {
			WebSearchRequests int `json:"web_search_requests"`
		} `json:"server_tool_use"`
	}
	if err := json.Unmarshal(step.RawUsage, &usage); err != nil {
		return web.Fail(err)
	}

	slog.InfoContext(r, "Step finished",
		"step", step.Number,
		"speed", usage.Speed,
		"searches", usage.ServerToolUse.WebSearchRequests,
	)
}
```

<!-- `RawUsage` is `nil` when the provider reports no usage, and the keys inside it differ between providers. -->
プロバイダが使用量を報告しない場合、`RawUsage`は`nil`になります。また、その中のキーはプロバイダによって異なります。

<!-- `res.Steps` records every completed model turn in order, while `res.StoppedBy` tells you why the loop ended (for example, `ai.StoppedNatural`, `ai.StoppedMaxSteps`, or `ai.StoppedAwaitingApproval`). -->
`res.Steps`は完了したすべてのモデルターンを順番に記録し、`res.StoppedBy`はループが終了した理由（例えば`ai.StoppedNatural`、`ai.StoppedMaxSteps`、`ai.StoppedAwaitingApproval`）を示します。

<a name="returning-responses-from-handlers"></a>
<!-- #### Returning responses from handlers -->
#### Returning responses from handlers

<!-- You can format and return `res.Output` or `res.Text` in any response your handler needs (such as `web.JSON`, `web.Text`, or an Inertia page). When you want a ready-made JSON response, call `res.Response()` to turn any `*ai.Response[T]` directly into a `*web.Response`. -->
`res.Output`または`res.Text`を整形し、ハンドラが必要とする任意のレスポンス（`web.JSON`、`web.Text`、Inertiaページなど）で返すことができます。すぐに使えるJSONレスポンスが必要な場合は、`res.Response()`を呼び出すと、任意の`*ai.Response[T]`を直接`*web.Response`に変換できます。

<!-- If the turn paused for human tool approval, `res.Response()` automatically returns the `awaiting_approval` payload with `pending_approvals` and `approval_token`: -->
ツールの人間による承認を待つためにターンが一時停止した場合、`res.Response()`は`pending_approvals`と`approval_token`を含む`awaiting_approval`ペイロードを自動的に返します。

```go
type AskInput struct {
	Question string `json:"question"`
}

func (f *AskInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Question, rule.Required),
	)
}

func Ask(r *web.Request) *web.Response {
	in, err := r.Validate[AskInput]()
	if err != nil {
		return web.Fail(err)
	}

	res, err := agents.SupportCoach.Prompt(in.Question).Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return res.Response()
}
```

<!-- Calling `Run(r)` waits for the full generation to finish before sending a single HTTP response. To stream tokens to the browser as they arrive, call `.Stream(r)` instead as shown in [HTTP streams](#http-streams). -->
`Run(r)`を呼び出すと、生成がすべて完了するまで待機してから、単一のHTTPレスポンスを送信します。トークンを到着次第ブラウザにストリーミングするには、代わりに[HTTP streams](#http-streams)に示すように`.Stream(r)`を呼び出します。

<a name="prompt-caching"></a>
<!-- ### Prompt caching -->
### Prompt caching

<!-- When an agent sends long instructions or many tool definitions on every turn, enable prompt caching on the agent definition or on a single call to mark those blocks for provider-side caching: -->
エージェントがターンごとに長い指示や多数のツール定義を送信する場合は、エージェント定義または単一の呼び出しでプロンプトキャッシュを有効にし、それらのブロックをプロバイダ側のキャッシュ対象としてマークします。

```go
var DocsAgent = ai.Agent("docs").
	Model(ai.ModelID("anthropic/claude-sonnet-5-5")).
	Instructions(referenceMarkdown).
	Tools(SearchDocs).
	CacheInstructions(true).
	CacheToolDefinitions(true)
```

<!-- Anthropic (directly and through Laravel Cloud Claude models) translates these flags into ephemeral `cache_control` breakpoints, and `res.Usage` reports `CacheWriteTokens` and `CacheReadTokens` when the provider returns them. -->
Anthropicは、直接利用する場合もLaravel CloudのClaudeモデルを通じて利用する場合も、これらのフラグを一時的な`cache_control`ブレークポイントに変換します。また、`res.Usage`はプロバイダが`CacheWriteTokens`と`CacheReadTokens`を返した場合にそれらを報告します。

<a name="streaming"></a>
<!-- ## Streaming -->
## Streaming

<!-- Long answers feel much faster when users see tokens as the model generates them. Call `.Stream(ctx)` instead of `.Run(ctx)` to get a lazy `*ai.Stream[T]`. No network request starts until you begin reading events or return the stream from a handler. -->
モデルがトークンを生成するたびにユーザーがそれを確認できると、長い回答もはるかに速く感じられます。`.Run(ctx)`の代わりに`.Stream(ctx)`を呼び出すと、遅延評価される`*ai.Stream[T]`を取得できます。イベントの読み取りを開始するか、ハンドラからストリームを返すまで、ネットワークリクエストは開始されません。

<a name="http-streams"></a>
<!-- ### HTTP streams -->
### HTTP streams

<!-- Return `stream.Response()` from a handler to stream server-sent events to the browser: -->
サーバー送信イベントをブラウザにストリーミングするには、ハンドラから`stream.Response()`を返します。

```go
type ChatInput struct {
	Message string `json:"message"`
}

func (f *ChatInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Message, rule.Required),
	)
}

func Chat(r *web.Request) *web.Response {
	in, err := r.Validate[ChatInput]()
	if err != nil {
		return web.Fail(err)
	}

	return agents.SupportCoach.Prompt(in.Message).
		Stream(r).
		Response()
}
```

<!-- By default, Laravel emits named SSE events (`stream_start`, `text_delta`, `tool_call`, `tool_progress`, `tool_result`, `step_finish`, `stream_end`) with JSON payloads: -->
デフォルトでは、LaravelはJSONペイロードを持つ名前付きSSEイベント（`stream_start`、`text_delta`、`tool_call`、`tool_progress`、`tool_result`、`step_finish`、`stream_end`）を送信します。

```text
event: stream_start
data: {"type":"stream_start","invocation_id":"...","agent":"support-coach"}

event: text_delta
data: {"type":"text_delta","delta":"Hello"}

event: text_delta
data: {"type":"text_delta","delta":", world!"}

event: stream_end
data: {"type":"stream_end","provider":"anthropic","model":"claude-sonnet-5-5"}
```

<!-- To integrate with an existing frontend chat library without writing a custom SSE parser, switch the wire format to the [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) with `.Vercel()` (compatible with `useChat` and `useCompletion`) or the [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) with `.AGUI()` (compatible with AG-UI clients like CopilotKit): -->
カスタムSSEパーサを作成せずに既存のフロントエンドチャットライブラリと連携するには、`.Vercel()`を使用して転送形式を[Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol)に切り替えるか（`useChat`と`useCompletion`に対応）、`.AGUI()`を使用して[Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com)に切り替えます（CopilotKitなどのAG-UIクライアントに対応）。

```go
// Vercel AI SDK stream protocol (sets x-vercel-ai-ui-message-stream: v1)
func ChatVercel(r *web.Request) *web.Response {
	in, err := r.Validate[ChatInput]()
	if err != nil {
		return web.Fail(err)
	}

	return agents.SupportCoach.Prompt(in.Message).
		Stream(r).
		Vercel()
}

// Agent User Interaction (AG-UI) protocol
func ChatAGUI(r *web.Request) *web.Response {
	in, err := r.Validate[ChatInput]()
	if err != nil {
		return web.Fail(err)
	}

	return agents.SupportCoach.Prompt(in.Message).
		Stream(r).
		AGUI()
}
```

<!-- Some AG-UI clients, such as [TanStack AI](https://tanstack.com/ai), choose their own `threadId` and `runId`, send them with each request, and expect to see them again in the response. By default, Laravel reports the [conversation's](#storing-conversations) ID as the `threadId` and generates a new `runId` for each prompt. To report the client's IDs instead, pass them to `ThreadID` and `RunID` before you call `AGUI`: -->
[TanStack AI](https://tanstack.com/ai)などの一部のAG-UIクライアントは、独自の`threadId`と`runId`を選び、各リクエストで送信して、レスポンスにも同じものが含まれることを期待します。デフォルトでは、Laravelは会話 ID（[conversation's](#storing-conversations) ID）を`threadId`として報告し、プロンプトごとに新しい`runId`を生成します。代わりにクライアントのIDを報告するには、`AGUI`を呼び出す前に、それらを`ThreadID`と`RunID`に渡します。

```go
type AGUIInput struct {
	Message  string `json:"message"`
	ThreadID string `json:"threadId"`
	RunID    string `json:"runId"`
}

func (f *AGUIInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Message, rule.Required),
	)
}

func ChatAGUI(r *web.Request) *web.Response {
	in, err := r.Validate[AGUIInput]()
	if err != nil {
		return web.Fail(err)
	}

	return agents.SupportCoach.Prompt(in.Message).
		Stream(r).
		ThreadID(in.ThreadID).
		RunID(in.RunID).
		AGUI()
}
```

<!-- When a browser disconnects mid-stream, Laravel cancels the upstream provider request immediately so you stop paying for unused tokens. Attach `.OnFinish(...)` to run side effects such as billing once the stream completes, `.OnError(...)` to record the error when the stream fails, such as when the provider is overloaded partway through, and `.OnAbort(...)` to detect early disconnects. `OnAbort` receives a non-canceled copy of the application context so logging and database writes still succeed: -->
ブラウザがストリーミングの途中で切断されると、Laravelは上流のプロバイダへのリクエストを直ちにキャンセルするため、未使用のトークンに対する課金が止まります。ストリームの完了後に課金などの副作用を実行するには`.OnFinish(...)`を、途中でプロバイダが過負荷になるなどしてストリームが失敗したときにエラーを記録するには`.OnError(...)`を、早期の切断を検出するには`.OnAbort(...)`を設定します。`OnAbort`はキャンセルされていないアプリケーションコンテキストのコピーを受け取るため、ログの記録やデータベースへの書き込みも正常に行えます。

```go
return agents.SupportCoach.Prompt(in.Message).
	Stream(r).
	OnFinish(func(ctx context.Context, res *ai.Response[string]) error {
		return recordUsage(ctx, res.Usage)
	}).
	OnError(func(ctx context.Context, err error) {
		recordFailure(ctx, err)
	}).
	OnAbort(func(ctx context.Context) {
		slog.InfoContext(ctx, "client disconnected mid-stream")
	}).
	Response()
```

<a name="consuming-streams-in-go"></a>
<!-- ### Consuming streams in Go -->
### Consuming streams in Go

<!-- Inside commands, jobs, or services, range over `stream.Events()` for every event or `stream.Text()` for text deltas only. Breaking out of the loop cancels the provider request and stops any further tool execution: -->
コマンド、ジョブ、サービス内では、すべてのイベントを取得するには`stream.Events()`を、テキストの差分だけを取得するには`stream.Text()`をrangeで反復処理します。ループを抜けるとプロバイダへのリクエストがキャンセルされ、それ以降のツールの実行も停止します。

```go
stream := agents.SupportCoach.Prompt("Explain Go context cancellation.").Stream(ctx)

for delta, err := range stream.Text() {
	if err != nil {
		return err
	}
	fmt.Print(delta)
}
```

<!-- To inspect tool calls, progress updates, and the final typed `*ai.Response[T]` together, iterate `stream.Events()`: -->
ツール呼び出し、進行状況の更新、最終的な型付き`*ai.Response[T]`をまとめて確認するには、`stream.Events()`を反復処理します。

```go
for ev, err := range stream.Events() {
	if err != nil {
		return err
	}
	switch ev.Kind {
	case ai.StreamEventTextDelta:
		fmt.Print(ev.Delta)
	case ai.StreamEventToolProgress:
		fmt.Printf("\n[progress %s] %s\n", ev.ToolName, ev.Data)
	case ai.StreamEventFinish:
		fmt.Printf("\nTokens used: %d\n", ev.Response.Usage.TotalTokens())
	}
}
```

<!-- A stream yields the following `ai.StreamEventKind` values: -->
ストリームは次の`ai.StreamEventKind`値を返します。

<!--
- **Lifecycle**: `StreamEventStart`, `StreamEventStepStart`, `StreamEventStepFinish`, `StreamEventFinish`
- **Text**: `StreamEventTextStart`, `StreamEventTextDelta`, `StreamEventTextEnd`
- **Reasoning**: `StreamEventReasoningStart`, `StreamEventReasoningDelta`, `StreamEventReasoningEnd`
- **Tools**: `StreamEventToolInputDelta`, `StreamEventToolInputError`, `StreamEventToolCall`, `StreamEventToolProgress`, `StreamEventToolResult`, `StreamEventApprovalRequest`
- **Provider metadata**: `StreamEventCitation`
-->
- **ライフサイクル**: `StreamEventStart`, `StreamEventStepStart`, `StreamEventStepFinish`, `StreamEventFinish`
- **テキスト**: `StreamEventTextStart`, `StreamEventTextDelta`, `StreamEventTextEnd`
- **推論**: `StreamEventReasoningStart`, `StreamEventReasoningDelta`, `StreamEventReasoningEnd`
- **ツール**: `StreamEventToolInputDelta`, `StreamEventToolInputError`, `StreamEventToolCall`, `StreamEventToolProgress`, `StreamEventToolResult`, `StreamEventApprovalRequest`
- **プロバイダのメタデータ**: `StreamEventCitation`

<!-- If you only need the final response after draining the stream, call `res, err := stream.Finish()`. -->
ストリームを最後まで読み取った後の最終レスポンスだけが必要な場合は、`res, err := stream.Finish()`を呼び出します。

<a name="broadcasting-streams"></a>
<!-- ### Broadcasting streams -->
### Broadcasting streams

<!-- When an agent runs inside a background job and pushes live updates to connected browsers over WebSockets, call `stream.Broadcast(ctx, channels...)`. Laravel broadcasts each event as `ai.<event_name>` (such as `ai.text_delta`, `ai.tool_call`, and `ai.stream_end`) and returns the final `*ai.Response[T]`: -->
エージェントがバックグラウンドジョブ内で実行され、接続中のブラウザに WebSocket 経由でリアルタイムの更新をプッシュする場合は、`stream.Broadcast(ctx, channels...)`を呼び出します。Laravel は各イベントを`ai.<event_name>`（`ai.text_delta`、`ai.tool_call`、`ai.stream_end`など）としてブロードキャストし、最終的な`*ai.Response[T]`を返します。

```go
ch := broadcast.Private("chats." + chatID)

res, err := agents.SupportCoach.Prompt(message).
	Stream(ctx).
	Broadcast(ctx, ch)
```

<!-- To learn more about channels and WebSockets, check out the [Broadcasting](broadcasting.md) guide. -->
チャネルと WebSocket について詳しくは、[Broadcasting](broadcasting.md)ガイドを参照してください。

<a name="storing-conversations"></a>
<!-- ## Storing conversations -->
## Storing conversations

<!-- By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history across HTTP requests, register Laravel's `ai.CreateTables` migration to create the `agent_conversations` and `agent_conversation_messages` tables: -->
デフォルトでは、エージェントの呼び出しはステートレスで、データベースには何も書き込みません。複数ターンのチャット履歴を HTTP リクエスト間で永続化するには、Laravel の`ai.CreateTables`マイグレーションを登録して、`agent_conversations`テーブルと`agent_conversation_messages`テーブルを作成します。

```go
// database/migrations/migrations.go
var All = []db.Migration{
	{Name: "2026_01_01_000000_create_ai_tables", Run: ai.CreateTables},
}
```

<!-- Next, scope the first turn to an owner with `.ForUser(...)` and pass the returned `ConversationID` to `.Continue(conversationID, owner)` on every follow-up turn: -->
次に、`.ForUser(...)`を使用して最初のターンをオーナーに紐付け、最初のターンで返された`ConversationID`を後続の各ターンで`.Continue(conversationID, owner)`に渡します。

```go
// Start a new conversation owned by the signed-in user...
first, err := agents.SupportCoach.Prompt("My invoice #1042 looks wrong.").
	ForUser(ai.OwnerFromContext(r)).
	ConversationTitle("Invoice #1042").
	Run(r)
if err != nil {
	return web.Fail(err)
}

// Continue the same conversation on a later request...
second, err := agents.SupportCoach.Prompt("Can you refund the duplicate charge?").
	Continue(first.ConversationID, ai.OwnerFromContext(r)).
	Run(r)
```

<!-- In a single chat endpoint where the client may omit `conversation_id` on the first message and send it on follow-up turns, use `.Conversation(id, owner)` instead of branching between `ForUser` and `Continue`: -->
単一のチャットエンドポイントで、クライアントが最初のメッセージでは`conversation_id`を省略し、後続のターンで送信する場合は、`ForUser`と`Continue`の間で分岐する代わりに`.Conversation(id, owner)`を使用します。

```go
res, err := agents.SupportCoach.Prompt(in.Message).
	Conversation(in.ConversationID, ai.OwnerFromContext(r)).
	Run(r)
```

<!-- When you pass an `ai.Owner` (`ai.OwnerFromContext(r)`, `ai.OwnerFor(user.ID)`, or `ai.OwnerForUser(user)`), Laravel enforces ownership on every read, continuation, and deletion. If another user passes someone else's `ConversationID`, Laravel returns `*ai.ConversationNotFoundError`, which `web.Fail` renders as a `404 Not Found` response without leaking whether the conversation exists. -->
`ai.Owner`（`ai.OwnerFromContext(r)`、`ai.OwnerFor(user.ID)`、または`ai.OwnerForUser(user)`）を渡すと、Laravelはすべての読み取り、続行、削除時に所有権を検証します。別のユーザーが他人の`ConversationID`を渡した場合、Laravelは`*ai.ConversationNotFoundError`を返します。`web.Fail`はこれを`404 Not Found`レスポンスとして表示し、会話の存在を漏らしません。

<!-- Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database. -->
Laravelはターン全体の完了を待たずに、各メッセージをそのステップの完了直後に保存します。複数ステップの実行が途中で失敗した場合やクライアントが切断した場合も、ユーザーのプロンプトと完了済みのツール呼び出しはデータベースに残ります。

<a name="managing-conversations"></a>
<!-- ### Managing conversations -->
### Managing conversations

<!-- Use `ai.Conversations()` to list, inspect, or delete stored conversations from your handlers or jobs. For example, to render a user's conversation sidebar or load the history of an open chat: -->
ハンドラやジョブから保存済みの会話を一覧表示、確認、削除するには、`ai.Conversations()`を使用します。例えば、ユーザーの会話サイドバーを表示したり、開いているチャットの履歴を読み込んだりする場合は、次のようにします。

```go
owner := ai.OwnerFromContext(r)

// List the user's 20 most recently updated conversations...
convs, err := ai.Conversations().ListFor(r, owner, 20)

// Load one conversation and its messages...
conv, err := ai.Conversations().Find(r, convID, owner)
msgs, err := ai.Conversations().Messages(r, convID, owner)

// Or load only the 50 most recent messages...
recent, err := ai.Conversations().RecentMessages(r, convID, 50, owner)

// Delete a conversation and all of its messages...
err = ai.Conversations().Delete(r, convID, owner)
```

<!-- The `owner` argument on `Find`, `Messages`, `RecentMessages`, and `Delete` is optional. Passing an `ai.Owner` enforces ownership and returns `*ai.ConversationNotFoundError` (`404 Not Found`) if another user owns the conversation; omitting it lets admin tools or background jobs look up or delete a conversation by ID alone. -->
`Find`、`Messages`、`RecentMessages`、`Delete`の`owner`引数は省略可能です。`ai.Owner`を渡すと所有権が検証され、会話の所有者が別のユーザーである場合は`*ai.ConversationNotFoundError`（`404 Not Found`）が返されます。省略すると、管理ツールやバックグラウンドジョブはIDだけで会話を検索または削除できます。

<a name="attachments-in-stored-conversations"></a>
<!-- ### Attachments in stored conversations -->
### Attachments in stored conversations

<!-- When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `ai.FromStorage`. -->
メッセージにストレージディスクまたはローカルパスからの添付ファイル（[attachments](#attachments)）がある場合、Laravelは各ファイルへの参照を保存し、後続のターンで再度読み込みます。そのため、会話が続く可能性がある間はファイルを保持してください。ファイルが削除されている場合、Laravelは添付ファイルが利用できなくなったことをモデルに伝え、会話を続行します。アップロードされたファイルはメッセージとともにデータベースに保存されるため、大きなファイルをアップロードする場合は、まずファイルを保存し（[store the file](filesystem.md)）、`ai.FromStorage`で添付してください。

<a name="limiting-loaded-messages"></a>
<!-- ### Limiting loaded messages -->
### Limiting loaded messages

<!-- When resuming a conversation, Laravel loads the most recent 100 messages by default (`ai.DefaultMaxConversationMessages`) and trims any leading orphaned tool-result message if the cutoff splits a tool call pair. To change that window, call `.MaxConversationMessages(...)` on an agent definition or a single turn: -->
会話を再開すると、Laravelはデフォルトで直近の100件のメッセージ（`ai.DefaultMaxConversationMessages`）を読み込みます。切り取り位置がツール呼び出しのペアを分断する場合は、先頭に残った対応する呼び出しのないツール結果メッセージを削除します。この範囲を変更するには、エージェント定義または単一のターンで`.MaxConversationMessages(...)`を呼び出します。

```go
var SupportCoach = ai.Agent("support-coach").
	MaxConversationMessages(50)

// Or override it for a single turn...
res, err := SupportCoach.Prompt("What did we decide?").
	Continue(conversationID, ai.OwnerFromContext(r)).
	MaxConversationMessages(25).
	Run(r)
```

<a name="pruning-old-conversations"></a>
<!-- ### Pruning old conversations -->
### Pruning old conversations

<!-- Call `ai.PruneConversations(ctx, olderThan)` from a scheduled task to remove inactive conversations and their messages: -->
非アクティブな会話とそのメッセージを削除するには、スケジュールされたタスクから`ai.PruneConversations(ctx, olderThan)`を呼び出します。

```go
// Delete conversations untouched for more than 30 days...
deleted, err := ai.PruneConversations(ctx, 30*24*time.Hour)
```

<a name="attaching-metadata"></a>
<!-- ### Attaching metadata -->
### Attaching metadata

<!-- Call `.Meta(key, value)` to store custom JSON metadata (such as a tenant ID or request source) alongside the persisted message rows for that turn: -->
そのターンで永続化されるメッセージの行とともに、カスタムのJSONメタデータ（テナントIDやリクエスト元など）を保存するには、`.Meta(key, value)`を呼び出します。

```go
res, err := agents.SupportCoach.Prompt(question).
	ForUser(ai.OwnerFromContext(r)).
	Meta("tenant_id", tenant.ID).
	Run(r)
```

<a name="database-tables"></a>
<!-- ### Database tables -->
### Database tables

<!-- The `ai.CreateTables` migration creates two tables that you can also query directly (for example, to render a user's conversation sidebar, inspect token usage, or find turns awaiting approval). -->
`ai.CreateTables`マイグレーションは、直接クエリすることもできる2つのテーブルを作成します（たとえば、ユーザーの会話サイドバーの表示、トークン使用量の確認、承認待ちのターンの検索に使用できます）。

<!-- **`agent_conversations`** (indexed on `(user_id, updated_at)` and `(updated_at)`): -->
**`agent_conversations`**（`(user_id, updated_at)`と`(updated_at)`にインデックスを作成）：

<!--
| Column | Description |
| --- | --- |
| `id` | UUIDv7 string primary key |
| `user_id` | Nullable owner ID string |
| `agent` | Name of the agent that owns the conversation |
| `title` | Title derived from the opening prompt or `.ConversationTitle(...)` |
| `pending_state` | Nullable JSON state for turns paused awaiting tool approval |
| `created_at`, `updated_at` | Timestamps |
-->
| カラム | 説明 |
| --- | --- |
| `id` | UUIDv7文字列の主キー |
| `user_id` | nullを許容する所有者ID文字列 |
| `agent` | 会話を所有するエージェントの名前 |
| `title` | 最初のプロンプトまたは `.ConversationTitle(...)` から生成されたタイトル |
| `pending_state` | ツールの承認待ちで一時停止したターンの、nullを許容するJSON状態 |
| `created_at`, `updated_at` | タイムスタンプ |

<!-- **`agent_conversation_messages`** (indexed on `(conversation_id, created_at)` and `(user_id)`): -->
**`agent_conversation_messages`**（`(conversation_id, created_at)`と`(user_id)`にインデックスを設定）：

<!--
| Column | Description |
| --- | --- |
| `id` | UUIDv7 string primary key |
| `conversation_id` | Links to `agent_conversations.id` |
| `user_id` | Nullable owner ID string |
| `agent` | Name of the agent that handled the turn |
| `role` | `"system"`, `"user"`, `"assistant"`, or `"tool"` |
| `status` | `"completed"`, `"awaiting_approval"`, or `"failed"` |
| `content` | Plain text content for display or search |
| `parts` | Serialized message parts JSON for replay |
| `attachments` | Nullable JSON attachments sent on the message |
| `tool_calls` | Nullable JSON tool calls requested on the turn |
| `tool_results` | Nullable JSON tool results returned on the turn |
| `usage` | Nullable JSON token counts on assistant turns |
| `meta` | Nullable JSON with provider metadata and custom `.Meta(...)` fields |
| `created_at` | Timestamp |
-->
| カラム | 説明 |
| --- | --- |
| `id` | UUIDv7文字列の主キー |
| `conversation_id` | `agent_conversations.id`へのリンク |
| `user_id` | nullを許容する所有者ID文字列 |
| `agent` | ターンを処理したエージェントの名前 |
| `role` | `"system"`、`"user"`、`"assistant"`、または`"tool"` |
| `status` | `"completed"`、`"awaiting_approval"`、または`"failed"` |
| `content` | 表示または検索用のプレーンテキストコンテンツ |
| `parts` | 再生用にシリアライズされたメッセージパーツのJSON |
| `attachments` | メッセージで送信された添付ファイルのnullを許容するJSON |
| `tool_calls` | ターンで要求されたツール呼び出しのnullを許容するJSON |
| `tool_results` | ターンで返されたツールの実行結果のnullを許容するJSON |
| `usage` | アシスタントのターンにおけるトークン数のnullを許容するJSON |
| `meta` | プロバイダのメタデータとカスタム`.Meta(...)`フィールドを含むnullを許容するJSON |
| `created_at` | タイムスタンプ |

<a name="structured-output"></a>
<!-- ## Structured output -->
## Structured output

<!-- When your application needs typed data instead of prose, call `.Output[T]()` on an agent definition or prompt. Laravel derives a JSON Schema from `T`'s struct tags and sends it to the provider. Laravel validates the JSON response against the schema before decoding it into `res.Output`: -->
アプリケーションで文章ではなく型付きデータが必要な場合は、エージェント定義またはプロンプトで`.Output[T]()`を呼び出します。Laravelは`T`の構造体タグからJSON Schemaを生成し、プロバイダに送信します。LaravelはJSONレスポンスを`res.Output`にデコードする前に、スキーマに対してバリデーションを行います。

```go
type TicketTriage struct {
	Category string   `json:"category" ai:"enum=billing|bug|feature|other"`
	Priority int      `json:"priority" description:"Urgency from 1 (low) to 5 (critical)" ai:"min=1,max=5"`
	Summary  string   `json:"summary" ai:"min_len=10,max_len=200"`
	Tags     []string `json:"tags" ai:"max_len=5"`
}

var Triager = ai.Agent("ticket-triager").
	Instructions("Classify incoming customer support tickets.").
	Output[TicketTriage]()

res, err := Triager.Prompt(ticket.Body).Run(r)
if err != nil {
	return web.Fail(err)
}

// res.Output has type TicketTriage...
priority := res.Output.Priority
```

<!-- Calling `.Output[T]()` preserves any tools, instructions, middleware, and provider settings already attached to the agent or prompt. You may also create a typed agent directly with `ai.AgentOf[TicketTriage]("ticket-triager")`. -->
`.Output[T]()` を呼び出しても、エージェントまたはプロンプトにすでに設定されているツール、指示、ミドルウェア、プロバイダ設定は保持されます。`ai.AgentOf[TicketTriage]("ticket-triager")` を使用して型付きエージェントを直接作成することもできます。

<a name="ad-hoc-structured-output"></a>
<!-- ### Ad-hoc structured output -->
### Ad-hoc structured output

<!-- For one-off extractions, chain `.Output[T]()` on `ai.Prompt` or start directly with `ai.Structured[T]`: -->
一度限りの抽出では、`ai.Prompt` に `.Output[T]()` をチェーンするか、`ai.Structured[T]` から直接開始します。

```go
res, err := ai.Structured[TicketTriage]("Classify: " + ticket.Body).
	Model(ai.Cheapest).
	Run(r)
```

<a name="enums-and-field-descriptions"></a>
<!-- ### Enums and field descriptions -->
### Enums and field descriptions

<!-- Guide the model and tighten validation with standard `json`, `description`, and `ai` struct tags: -->
標準の `json`、`description`、`ai` 構造体タグを使用して、モデルを誘導し、バリデーションを厳格化します。

<!--
- `description:"..."` adds a JSON Schema description for the field.
- `ai:"enum=a|b|c"` restricts a string field to an explicit list of values.
- `ai:"min=N,max=N"` enforces numeric bounds (or minimum/maximum length on strings and slices).
- `ai:"min_len=N,max_len=N"` enforces rune counts on strings or element counts on slices.
- `ai:"pattern=REGEX"` validates a string against a Go regular expression.
- `ai:"required"` or `ai:"optional"` overrides whether a field is required (pointer fields and `omitempty`/`omitzero` fields default to optional).
-->
- `description:"..."` はフィールドに JSON Schema の説明を追加します。
- `ai:"enum=a|b|c"` は文字列フィールドの値を明示的なリストに制限します。
- `ai:"min=N,max=N"` は数値の範囲（または文字列とスライスの最小長と最大長）を適用します。
- `ai:"min_len=N,max_len=N"` は文字列の rune 数またはスライスの要素数を制限します。
- `ai:"pattern=REGEX"` は Go の正規表現に対して文字列を検証します。
- `ai:"required"` または `ai:"optional"` はフィールドが必須かどうかを上書きします（ポインタフィールドと `omitempty`/`omitzero` フィールドはデフォルトで任意です）。

<!-- For schemas that cannot be expressed with struct tags, implement `ai.SchemaProvider` (`Schema() ai.Schema`) on your type. -->
構造体タグで表現できないスキーマについては、型に `ai.SchemaProvider`（`Schema() ai.Schema`）を実装します。

<a name="validating-model-output"></a>
<!-- ### Validating model output -->
### Validating model output

<!-- Laravel validates the model's raw JSON against your schema constraints before decoding into Go. If the first response violates a constraint or contains invalid JSON, Laravel automatically runs one repair retry that feeds the validation error back to the model. If the repaired response still fails validation, `Run` returns `*ai.InvalidOutputError`. -->
Laravel は Go にデコードする前に、モデルの生の JSON をスキーマ制約に照らして検証します。最初のレスポンスが制約に違反しているか、無効な JSON を含む場合、Laravel はバリデーションエラーをモデルに返し、修正のために自動的に一度だけ再試行します。修正後のレスポンスもバリデーションに失敗した場合、`Run` は `*ai.InvalidOutputError` を返します。

<a name="tools"></a>
<!-- ## Tools -->
## Tools

<!-- Tools let an agent look up live database rows, call internal services, or take actions on behalf of the user. When a model requests a tool call, Laravel validates the arguments, runs your Go handler, feeds the JSON result back to the model, and continues the loop until the model produces a final answer or hits a stop condition. -->
ツールを使用すると、エージェントはデータベースの最新の行を検索したり、内部サービスを呼び出したり、ユーザーに代わって操作を実行したりできます。モデルがツールの呼び出しを要求すると、Laravel は引数を検証し、Go ハンドラを実行して、JSON の結果をモデルに返します。その後、モデルが最終的な回答を生成するか、停止条件に達するまでループを続けます。

<a name="defining-tools"></a>
<!-- ### Defining tools -->
### Defining tools

<!-- Build a typed tool with `ai.Function[In, Out]`. Laravel derives the tool's input JSON Schema from `In`, validates incoming arguments against it, and marshals `Out` back to JSON for the model: -->
`ai.Function[In, Out]`を使用して、型付きツールを作成します。Laravelは`In`からツールの入力JSON Schemaを生成し、受信した引数をそれに照らして検証し、モデルに渡すために`Out`をJSONにマーシャリングします。

```go
type OrderLookup struct {
	OrderID string `json:"order_id" description:"The order identifier, such as ord_1042"`
}

type OrderSummary struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Total  int64  `json:"total_cents"`
}

var LookupOrder = ai.Function("lookup_order", "Look up an order's current status and total.",
	func(ctx context.Context, in OrderLookup) (OrderSummary, error) {
		order, err := db.Table("orders").
			WhereEq("id", in.OrderID).
			First[OrderSummary](ctx)
		if err != nil {
			return OrderSummary{}, err
		}
		return order, nil
	},
)

var OrderAgent = ai.Agent("order-assistant").
	Instructions("Answer customer questions about their orders.").
	Tools(LookupOrder)
```

<a name="accessing-services-and-the-database"></a>
<!-- #### Accessing services and the database -->
#### Accessing services and the database

<!-- Every tool handler receives the active `context.Context` from `Run(ctx)` or `Stream(ctx)`. That means `services.From(ctx)`, `db` queries (including any open `db.Transaction`), `cache`, `storage`, and `auth.ID(ctx)` work inside tool handlers the same way they work inside HTTP handlers. -->
すべてのツールハンドラは、`Run(ctx)`または`Stream(ctx)`から有効な`context.Context`を受け取ります。つまり、`services.From(ctx)`、`db`クエリ（開いている`db.Transaction`を含む）、`cache`、`storage`、`auth.ID(ctx)`は、HTTPハンドラ内と同じようにツールハンドラ内でも動作します。

<!-- When an agent runs outside an HTTP request, such as inside a queued job or workflow step, attach the user to the context with `auth.WithUser` before running the agent if your tools read `auth.ID(ctx)`: -->
エージェントがキューに投入されたジョブやワークフローのステップ内など、HTTPリクエストの外部で実行される場合、ツールが`auth.ID(ctx)`を読み取るのであれば、エージェントを実行する前に`auth.WithUser`を使用してユーザーをコンテキストに追加します。

```go
ctx = auth.WithUser(ctx, &user)

res, err := OrderAgent.Prompt("Summarize my recent orders.").Run(ctx)
```

<a name="tool-context"></a>
<!-- #### Tool context -->
#### Tool context

<!-- Inside a tool handler, call `ai.ToolContextFrom(ctx)` to read the current `CallID`, `ToolName`, `InvocationID`, and `StepNumber` for logging or correlation. For long-running tools in a streaming run, call `ai.Progress(ctx, data)` to emit live preliminary updates to the client: -->
ツールハンドラ内で`ai.ToolContextFrom(ctx)`を呼び出すと、ログ記録や相関付けのために現在の`CallID`、`ToolName`、`InvocationID`、`StepNumber`を読み取れます。ストリーミング実行で長時間動作するツールでは、`ai.Progress(ctx, data)`を呼び出して、途中経過をクライアントにリアルタイムで送信します。

```go
var RunReport = ai.Function("run_report", "Generate a quarterly sales report.",
	func(ctx context.Context, in ReportInput) (ReportResult, error) {
		tc := ai.ToolContextFrom(ctx)
		slog.InfoContext(ctx, "Building sales report",
			"invocation_id", tc.InvocationID,
			"call_id", tc.CallID,
			"step", tc.StepNumber,
		)

		_ = ai.Progress(ctx, map[string]any{"stage": "querying", "percent": 25})
		rows, err := loadSalesRows(ctx, in.Quarter)
		if err != nil {
			return ReportResult{}, err
		}

		_ = ai.Progress(ctx, map[string]any{"stage": "summarizing", "percent": 80})
		return summarizeSales(rows), nil
	},
)
```

<!-- Progress updates are streamed live to your client while the tool is still running and are never sent to the AI provider, so they work identically with every provider. On Laravel's default SSE stream, each update arrives as a `tool_progress` event; on `.Vercel()` streams, it emits a `tool-output-available` chunk with `preliminary: true`; and on `.AGUI()` streams, it emits a `CUSTOM` event (`name: "tool_progress"`). When the agent runs without streaming (for example, in a queued job or with `.Run(ctx)`), `ai.Progress` is a silent no-op. -->
進捗更新はツールの実行中にクライアントへリアルタイムでストリーミングされ、AIプロバイダには送信されないため、どのプロバイダでも同じように動作します。LaravelのデフォルトのSSEストリームでは、各更新は`tool_progress`イベントとして届きます。`.Vercel()`ストリームでは`preliminary: true`を含む`tool-output-available`チャンクとして、`.AGUI()`ストリームでは`CUSTOM`イベント（`name: "tool_progress"`）として送信されます。エージェントがストリーミングなしで実行される場合（キューに投入されたジョブ内や`.Run(ctx)`を使用する場合など）、`ai.Progress`は何も行わず、エラーも発生しません。

<a name="concurrency-and-errors"></a>
<!-- ### Concurrency and errors -->
### Concurrency and errors

<!-- By default, Laravel executes tool calls sequentially (`ToolConcurrency(1)`), which keeps database transactions and ordered side effects predictable. When an agent exposes independent read-only tools and you want parallel execution within a step, set `.ToolConcurrency(n)`: -->
デフォルトでは、Laravelはツール呼び出しを順番に実行します（`ToolConcurrency(1)`）。これにより、データベースのトランザクションや順序に依存する副作用を予測しやすくなります。エージェントが独立した読み取り専用ツールを公開しており、ステップ内で並列実行したい場合は、`.ToolConcurrency(n)`を設定します。

```go
var ResearchAgent = ai.Agent("researcher").
	Tools(SearchDocs, FetchMetrics).
	ToolConcurrency(4)
```

<!-- Set a per-tool deadline with `.Timeout(10 * time.Second)` on any `ai.Tool`. If a tool handler returns an error or panics, Laravel catches it, dispatches `ai.ToolFailed`, and returns an error `ai.ToolResult` to the model so the model can recover or explain the failure instead of crashing the request. -->
任意の`ai.Tool`に`.Timeout(10 * time.Second)`を設定して、ツールごとの制限時間を指定します。ツールハンドラがエラーを返すかパニックを起こした場合、Laravelはそれをキャッチし、`ai.ToolFailed`をディスパッチして、エラーを示す`ai.ToolResult`をモデルに返します。これにより、リクエストがクラッシュする代わりに、モデルが失敗から回復するか、その内容を説明できます。

<a name="sub-agents"></a>
<!-- ### Sub-agents -->
### Sub-agents

<!-- Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `ai.AgentTool`, you can expose any `ai.Definition[T]` as a tool that a coordinator agent can delegate work to. -->
複雑なワークフローでは、すべての指示とツールを一つのプロンプトに詰め込むよりも、特定の役割に特化した複数のエージェントに分担させた方がうまく機能することがよくあります。`ai.AgentTool`を使用すると、任意の`ai.Definition[T]`を、調整役のエージェントが作業を委任できるツールとして公開できます。

<!-- When the parent model decides to delegate, it invokes the sub-agent tool with a prompt string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent (automatically serialized to JSON if the sub-agent uses [structured output](#structured-output)): -->
親モデルが委任を決定すると、プロンプト文字列を渡してサブエージェントのツールを呼び出します。サブエージェントは独自のモデル、指示、ツールを使って実行され、最終出力を親エージェントに返します（サブエージェントが[structured output](#structured-output)を使用している場合は、JSONに自動的にシリアライズされます）。

```go
var BillingSpecialist = ai.Agent("billing-specialist").
	Instructions("Investigate billing discrepancies, refunds, and invoice history.").
	Tools(LookupInvoice, LookupRefunds)

var FrontDesk = ai.Agent("front-desk").
	Instructions("Help customers with general questions and delegate billing issues.").
	Tools(
		LookupOrder,
		ai.AgentTool(
			"ask_billing",
			"Investigate billing discrepancies, refunds, and invoice history.",
			BillingSpecialist,
		),
	)
```

<!--
> [!NOTE]
> Sub-agents can't use tools that require [human approval](#tool-approvals). If a sub-agent calls one, the tool doesn't run, and the parent agent is told that the sub-agent's call failed. Register tools that need approval on the parent agent instead.
-->
> [!NOTE]
> サブエージェントは、[human approval](#tool-approvals)を必要とするツールを使用できません。サブエージェントがそのようなツールを呼び出した場合、ツールは実行されず、親エージェントにサブエージェントの呼び出しが失敗したことが通知されます。承認が必要なツールは、代わりに親エージェントに登録してください。

<a name="dynamic-and-provider-tools"></a>
<!-- ### Dynamic and provider tools -->
### Dynamic and provider tools

<a name="dynamic-tools"></a>
<!-- #### Dynamic tools -->
#### Dynamic tools

<!-- When a tool's schema is only known at runtime, such as tools loaded from an MCP server or database-defined webhooks, create it with `ai.Dynamic` and attach it to any agent or prompt: -->
MCPサーバから読み込まれたツールやデータベースで定義されたWebhookなど、ツールのスキーマが実行時にしかわからない場合は、`ai.Dynamic`でツールを作成し、任意のエージェントまたはプロンプトに追加します。

```go
mcpTool := ai.Dynamic("query_crm", "Search CRM contacts.", runtimeSchema,
	func(ctx context.Context, args jsontext.Value) (any, error) {
		return callRemoteMCP(ctx, "query_crm", args)
	},
)

res, err := ai.Prompt("Find open deals for Acme Corp.").
	Tools(mcpTool).
	Run(r)
```

<a name="provider-tools"></a>
<!-- #### Provider tools -->
#### Provider tools

<!-- Enable provider-hosted capabilities alongside your local tools: -->
ローカルツールと併せて、プロバイダがホストする機能を有効にします。

```go
res, err := ai.Prompt("What changed in Go 1.27?").
	Tools(
		ai.WebSearch(ai.AllowedDomains("go.dev"), ai.MaxUses(3)),
		ai.WebFetch(),
		ai.CodeExecution(),
		ai.FileSearch("vs_docs_123"),
	).
	Run(r)
```

<!-- The Laravel Cloud Model Gateway does not run provider tools, so `laravel-cloud` refuses them before sending the request. -->
Laravel Cloud Model Gatewayはプロバイダツールを実行しないため、`laravel-cloud`はリクエストの送信前にそれらを拒否します。

<a name="tool-choice-and-repair"></a>
<!-- ### Tool choice and repair -->
### Tool choice and repair

<!-- To force the model to call a tool, pass `ai.ToolChoiceRequired` or `ai.ToolChoiceNamed("...")` to `.ToolChoice(...)` (or `ai.ToolChoiceNone` to disable tools for a prompt): -->
モデルにツールの呼び出しを強制するには、`ai.ToolChoiceRequired`または`ai.ToolChoiceNamed("...")`を`.ToolChoice(...)`に渡します（プロンプトでツールを無効にするには`ai.ToolChoiceNone`を渡します）。

```go
// Require the model to call at least one tool...
res, err := OrderAgent.Prompt("Check order #42").
	ToolChoice(ai.ToolChoiceRequired).
	Run(r)

// Or require a specific tool by name...
res, err = OrderAgent.Prompt("Check order #42").
	ToolChoice(ai.ToolChoiceNamed("lookup_order")).
	Run(r)
```

<!-- If a model hallucinates a misspelled tool name or malformed arguments, register `.RepairToolCall(...)` to inspect the failure and return a corrected `*ai.ToolCall`. By default, an unfixed unknown tool name fails the run with `*ai.NoSuchToolError`; enable `.RepairUnknownTools(true)` to send the list of available tools back to the model as a tool error result so it can retry on the next step (which also increases the default step budget by 1): -->
モデルがハルシネーションによってスペルの誤ったツール名や不正な形式の引数を生成した場合は、`.RepairToolCall(...)`を登録して失敗の内容を調べ、修正した`*ai.ToolCall`を返します。デフォルトでは、不明なツール名が修正されないと、`*ai.NoSuchToolError`によって実行が失敗します。`.RepairUnknownTools(true)`を有効にすると、使用可能なツールのリストがツールのエラー結果としてモデルに返され、次のステップで再試行できます（これにより、デフォルトのステップ数の上限も1増えます）。

```go
agent := ai.Agent("assistant").
	Tools(LookupOrder).
	RepairUnknownTools(true).
	RepairToolCall(func(ctx context.Context, rc ai.ToolRepairContext) (*ai.ToolCall, error) {
		if rc.Call.Name == "get_order" {
			fixed := rc.Call
			fixed.Name = "lookup_order"
			return &fixed, nil
		}
		return nil, nil
	})
```

<a name="controlling-the-step-loop"></a>
<!-- ## Controlling the step loop -->
## Controlling the step loop

<!-- Every tool-using agent runs a step loop: prepare the step, call the model, validate output or execute tools, and repeat until the model finishes or a limit is reached. Laravel gives you both lightweight per-agent hooks (`PrepareStep`, `OnStart`, `OnStepStart`, `OnStepFinish`, `OnToolStart`, `OnToolFinish`, `StopWhen`) and composable `ai.Middleware` so you can customize the loop without rewriting it. -->
ツールを使用するすべてのエージェントは、ステップの準備、モデルの呼び出し、出力のバリデーションまたはツールの実行を、モデルが終了するか上限に達するまで繰り返すステップループを実行します。Laravelは、エージェントごとの軽量なフック（`PrepareStep`、`OnStart`、`OnStepStart`、`OnStepFinish`、`OnToolStart`、`OnToolFinish`、`StopWhen`）と組み合わせ可能な`ai.Middleware`の両方を提供しているため、ループを書き直さずにカスタマイズできます。

<a name="preparing-steps-and-stop-conditions"></a>
<!-- ### Preparing steps and stop conditions -->
### Preparing steps and stop conditions

<!-- Use `.PrepareStep(...)` to adjust the model tier, instructions, tools, tool choice, or messages right before each model call. For example, you might force a research tool on step 1 with a cheaper model and switch to `ai.Smartest` for the final synthesis: -->
`.PrepareStep(...)`を使用すると、モデルを呼び出す直前にモデルのティア、指示、ツール、ツールの選択、メッセージを調整できます。たとえば、ステップ1ではより安価なモデルで調査ツールの使用を強制し、最終的な統合では`ai.Smartest`に切り替えることができます。

```go
var Analyst = ai.Agent("analyst").
	Tools(LookupMetrics).
	MaxSteps(8).
	PrepareStep(func(ctx context.Context, step *ai.PendingStep) error {
		if step.StepNumber == 1 {
			step.Model = ai.Cheapest
			step.ToolChoice = ai.ToolChoiceRequired
		} else {
			step.Model = ai.Smartest
			step.ToolChoice = ai.ToolChoiceAuto
		}
		return nil
	}).
	StopWhen(ai.TokenBudgetExceeds(50_000))
```

<!-- Built-in stop conditions include `ai.StepCountIs(n)`, `ai.HasToolCall(name)`, `ai.TokenBudgetExceeds(tokens)`, `ai.FinishReasonIs(reason)`, `ai.AnyStop(...)`, and `ai.AllStop(...)`. -->
組み込みの停止条件には、`ai.StepCountIs(n)`、`ai.HasToolCall(name)`、`ai.TokenBudgetExceeds(tokens)`、`ai.FinishReasonIs(reason)`、`ai.AnyStop(...)`、`ai.AllStop(...)`があります。

<!-- You can also attach `.PrepareStep(...)` and `.StopWhen(...)` to a single prompt call, and inspect `res.StoppedBy` afterwards to see why the loop ended: -->
単一のプロンプト呼び出しに`.PrepareStep(...)`と`.StopWhen(...)`を追加し、実行後に`res.StoppedBy`を調べてループが終了した理由を確認することもできます。

```go
res, err := Analyst.Prompt("Summarize Q3 churn drivers.").
	PrepareStep(func(ctx context.Context, step *ai.PendingStep) error {
		step.MaxOutputTokens = 1024
		return nil
	}).
	StopWhen(ai.AnyStop(
		ai.StepCountIs(6),
		ai.HasToolCall("finish"),
		ai.TokenBudgetExceeds(25_000),
	)).
	Run(r)
if err != nil {
	return err
}

switch res.StoppedBy {
case ai.StoppedNatural:
	// The model finished normally...
case ai.StoppedMaxSteps, ai.StoppedCondition:
	// Hit a step limit or stop condition...
case ai.StoppedMiddleware:
	// Halted by step middleware...
case ai.StoppedAwaitingApproval:
	// Paused waiting for tool approval...
}
```

<!-- If the loop reaches `.MaxSteps(n)` without finishing naturally or matching a stop condition, `Run` returns `*ai.TooManyStepsError`. -->
ループが自然に終了せず、停止条件にも一致しないまま`.MaxSteps(n)`に達した場合、`Run`は`*ai.TooManyStepsError`を返します。

<a name="pruning-messages"></a>
<!-- ### Pruning messages -->
### Pruning messages

<!-- Long tool loops can accumulate large tool outputs and reasoning blocks that inflate token costs or crowd the context window. Call `ai.PruneMessages` inside `PrepareStep` to keep the in-memory messages sent to the provider compact while always preserving system messages and avoiding orphaned tool result turns. This never deletes messages from a persisted [conversation](#storing-conversations): -->
長いツールループでは、大きなツール出力や推論ブロックが蓄積され、トークンコストの増大やコンテキストウィンドウの圧迫につながることがあります。`PrepareStep`内で`ai.PruneMessages`を呼び出すと、システムメッセージを常に保持し、対応する呼び出しのないツール結果ターンを避けながら、プロバイダに送信するメモリ内のメッセージをコンパクトに保てます。これにより、永続化された[conversation](#storing-conversations)からメッセージが削除されることはありません。

```go
PrepareStep(func(ctx context.Context, step *ai.PendingStep) error {
	step.Messages = ai.PruneMessages(step.Messages, ai.PruneOptions{
		KeepLastMessages:      20,
		DropToolResultsBefore: 6,
		DropReasoning:         true,
	})
	return nil
})
```

<a name="step-middleware"></a>
<!-- ### Step middleware -->
### Step middleware

<!-- When you want to reuse logging, guardrails, rate limits, or permission checks across multiple agents, package them as an `ai.Middleware` with `Step` and/or `Tool` interceptors and attach them with `.Use(...)`: -->
ログ記録、ガードレール、レート制限、権限チェックを複数のエージェントで再利用する場合は、それらを`Step`と`Tool`の一方または両方のインターセプタを持つ`ai.Middleware`としてまとめ、`.Use(...)`で追加します。

```go
var AuditMiddleware = ai.Middleware{
	Step: func(ctx context.Context, step *ai.PendingStep, next ai.NextStep) (ai.StepOutcome, error) {
		outcome, err := next(ctx, step)
		if err != nil {
			return outcome, err
		}
		if outcome.Step.Usage.TotalTokens() > 25_000 {
			outcome.Action = ai.StopStep()
		}
		return outcome, nil
	},
	Tool: func(ctx context.Context, call ai.ToolCall, next ai.NextTool) (ai.ToolResult, error) {
		return next(ctx, call)
	},
}

var SupportAgent = ai.Agent("support").Use(AuditMiddleware)
```

<!-- Returning `ai.StopStep()` on `outcome.Action` ends the loop cleanly after the current step with `ai.StoppedMiddleware`. Use `PrepareStep` and `StopWhen` for rules specific to one agent; reach for `ai.Middleware` when you need to wrap provider or tool calls, cache responses, or reuse one policy across multiple agents. -->
`outcome.Action`で`ai.StopStep()`を返すと、現在のステップの後に`ai.StoppedMiddleware`でループが正常に終了します。単一のエージェントに固有のルールには`PrepareStep`と`StopWhen`を使用します。プロバイダやツールの呼び出しをラップする場合、レスポンスをキャッシュする場合、または1つのポリシーを複数のエージェントで再利用する場合は、`ai.Middleware`を使用します。

<a name="tool-approvals"></a>
<!-- ## Tool approvals -->
## Tool approvals

<!-- Some tools carry real-world consequences, such as issuing refunds, deleting records, or deploying releases. Mark those tools for human approval so Laravel pauses the agent loop before executing them and resumes only after a person approves or denies each call. -->
返金、レコードの削除、リリースのデプロイなど、一部のツールは実際の影響を伴います。これらのツールに人間による承認が必要であることを指定すると、Laravelはツールを実行する前にエージェントのループを一時停止し、各呼び出しが人間によって承認または拒否された後にのみ再開します。

<a name="requiring-approval"></a>
<!-- ### Requiring approval -->
### Requiring approval

<!-- Call `.NeedsApproval()` to always require human confirmation before a tool executes: -->
ツールの実行前に必ず人間の確認を求めるには、`.NeedsApproval()`を呼び出します。

```go
type DeleteFileInput struct {
	Path string `json:"path"`
}

var DeleteFile = ai.Function("delete_file", "Delete a file from storage.",
	func(ctx context.Context, in DeleteFileInput) (string, error) {
		if err := storage.Delete(ctx, in.Path); err != nil {
			return "", err
		}
		return "Deleted " + in.Path, nil
	},
).NeedsApproval()
```

<!-- When blanket approval is too strict, call `.NeedsApprovalWhen(fn)` to decide dynamically from the tool's arguments: -->
すべての呼び出しで承認を求めるのが厳しすぎる場合は、`.NeedsApprovalWhen(fn)`を呼び出してツールの引数に基づいて動的に判断します。

```go
type RefundInput struct {
	OrderID string  `json:"order_id"`
	Amount  float64 `json:"amount"`
}

var IssueRefund = ai.Function("issue_refund", "Issue a refund for an order.",
	func(ctx context.Context, in RefundInput) (map[string]any, error) {
		order, err := model.Find[models.Order](ctx, in.OrderID)
		if err != nil {
			return nil, err
		}
		if err := auth.Authorize(ctx, policies.RefundOrder(&order)); err != nil {
			return nil, err
		}

		return processRefund(ctx, in.OrderID, in.Amount)
	},
).NeedsApprovalWhen(func(ctx context.Context, in RefundInput) (bool, error) {
	return in.Amount >= 100, nil
})
```

<!-- Laravel re-evaluates approval predicates after `RepairToolCall` runs, so repaired arguments can never bypass a conditional approval check. -->
Laravelは`RepairToolCall`の実行後に承認の判定条件を再評価するため、修正された引数が条件付きの承認チェックを回避することはありません。

<!-- Approving a tool call doesn't check that the user is allowed to perform the action, so authorize the action inside the tool, as you would in a route handler. In this example, the `RefundOrder` policy decides whether the user may refund the order. To learn more about writing policies, check out the [authorization guide](authorization.md#writing-policies). -->
ツール呼び出しの承認時には、ユーザーがそのアクションを実行する権限を持っているかは確認されません。そのため、ルートハンドラと同様に、ツール内でアクションを認可してください。この例では、`RefundOrder`ポリシーがユーザーに注文を返金する権限があるかどうかを判断します。ポリシーの作成方法について詳しくは、認可ガイド（[authorization guide](authorization.md#writing-policies)）を確認してください。

<a name="inspecting-and-resuming-approvals"></a>
<!-- ### Inspecting and resuming approvals -->
### Inspecting and resuming approvals

<!-- When one or more tools require approval, `Run` returns a response with `res.AwaitingApproval() == true`, `res.StoppedBy == ai.StoppedAwaitingApproval`, the list of `res.PendingApprovals`, and a sealed `res.ApprovalToken` encrypted and authenticated with `APP_KEY` so clients cannot tamper with pending tool arguments or history. If the turn is backed by a database conversation (`ForUser`, `Continue`, `Conversation`, or `Remember`), Laravel saves the pending state on the conversation row and expects you to resume via `Resume(conversationID, decisions, owner)`: -->
1つ以上のツールが承認を必要とする場合、`Run`は`res.AwaitingApproval() == true`、`res.StoppedBy == ai.StoppedAwaitingApproval`、`res.PendingApprovals`のリスト、および`APP_KEY`で暗号化・認証された封印済みの`res.ApprovalToken`を含むレスポンスを返します。これにより、クライアントは保留中のツールの引数や履歴を改ざんできません。ターンがデータベースに保存された会話（`ForUser`、`Continue`、`Conversation`、または`Remember`）に紐付いている場合、Laravelは保留中の状態を会話の行に保存し、`Resume(conversationID, decisions, owner)`を介して再開することを想定しています。

```go
res, err := BillingAgent.Prompt("Refund $120 on order #99.").
	ForUser(ai.OwnerFromContext(r)).
	Run(r)
if err != nil {
	return web.Fail(err)
}

if res.AwaitingApproval() {
	for _, approval := range res.PendingApprovals {
		// approval.CallID, approval.ToolName, approval.Arguments...
	}
}
```

<!-- Build decisions with `ai.Approve(callID)`, `ai.ApproveWith(callID, editedArgs)`, `ai.Deny(callID, reason)`, and `ai.AlwaysApprove(callID)`: -->
`ai.Approve(callID)`、`ai.ApproveWith(callID, editedArgs)`、`ai.Deny(callID, reason)`、`ai.AlwaysApprove(callID)`を使って決定を構築します。

```go
decisions := ai.Approve(callID)
// Or edit arguments before execution:
decisions = ai.ApproveWith(callID, RefundInput{OrderID: "ord_1042", Amount: 50})
// Or deny with feedback the model sees:
decisions = ai.Deny(callID, "Order is past the 30-day refund window.")
// Or approve and skip future prompts for this tool in the resumed turn:
decisions = ai.AlwaysApprove(callID)
```

<!-- Laravel validates the entire `Decisions` set against every pending call before executing any approved tool. If a call ID is missing, unknown, or the token was tampered with, Laravel returns `*ai.ApprovalMismatchError` (HTTP `409 Conflict`) without executing a single tool. -->
Laravelは承認されたツールを実行する前に、`Decisions`のセット全体をすべての保留中の呼び出しと照合して検証します。呼び出しIDが欠落しているか不明な場合、またはトークンが改ざんされている場合、Laravelはツールを1つも実行せずに`*ai.ApprovalMismatchError`（HTTP `409 Conflict`）を返します。

<!-- During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.Vercel()` streams, and interrupts on `.AGUI()` streams. -->
[streaming](#streaming)中に一時停止すると、LaravelのデフォルトのSSEストリームでは`tool_approval_request`イベントが、`.Vercel()`ストリームではネイティブのツール承認パートが、`.AGUI()`ストリームでは割り込みが発行されます。

<a name="complete-approval-flow"></a>
<!-- ### Complete approval flow -->
### Complete approval flow

<!-- For database-backed conversations, the approval flow spans two HTTP handlers. First, start the conversation with `.ForUser(...)` or `.Conversation(...)`. When a tool requires approval, `res.Response()` returns the conversation ID along with the list of pending tool calls so your frontend can prompt the user: -->
データベースに保存された会話では、承認フローは2つのHTTPハンドラにまたがります。まず、`.ForUser(...)`または`.Conversation(...)`で会話を開始します。ツールが承認を必要とする場合、`res.Response()`は会話IDと保留中のツール呼び出しのリストを返すため、フロントエンドでユーザーに確認を求めることができます。

```go
type StartRefundInput struct {
	Message string `json:"message"`
}

func (f *StartRefundInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Message, rule.Required),
	)
}

func StartRefundChat(r *web.Request) *web.Response {
	in, err := r.Validate[StartRefundInput]()
	if err != nil {
		return web.Fail(err)
	}

	res, err := BillingAgent.Prompt(in.Message).
		ForUser(ai.OwnerFromContext(r)).
		Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return res.Response()
}
```

<!-- Next, add a second route that accepts the user's decisions for the paused conversation. Read whether the user approved each call, build the `ai.Decisions`, and pass them to `agent.Resume(conversationID, decisions, owner)` to execute approved tools and continue the agent loop: -->
次に、一時停止した会話に対するユーザーの決定を受け取る2つ目のルートを追加します。ユーザーが各呼び出しを承認したかどうかを読み取り、`ai.Decisions`を構築して`agent.Resume(conversationID, decisions, owner)`に渡すことで、承認されたツールを実行し、エージェントのループを続行します。

```go
type DecideRefundInput struct {
	Decisions map[string]bool `json:"decisions"`
}

func (f *DecideRefundInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Decisions, rule.Required),
	)
}

func DecideRefund(r *web.Request) *web.Response {
	in, err := r.Validate[DecideRefundInput]()
	if err != nil {
		return web.Fail(err)
	}

	decisions := ai.NewDecisions()
	for callID, approved := range in.Decisions {
		if approved {
			decisions = decisions.Approve(callID)
		} else {
			decisions = decisions.Deny(callID, "The user declined.")
		}
	}

	convID := ai.ConversationID(r.PathValue("conversation"))

	res, err := BillingAgent.Resume(
		convID,
		decisions,
		ai.OwnerFromContext(r),
	).Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return res.Response()
}
```

<!-- When `res.Response()` returns `awaiting_approval`, your frontend renders the pending calls and posts the user's choices back to the decision endpoint, with `true` or `false` for each tool call ID: -->
`res.Response()`が`awaiting_approval`を返すと、フロントエンドは保留中の呼び出しを表示し、ユーザーの選択を判定エンドポイントにPOSTします。その際、各ツール呼び出しIDに対して`true`または`false`を指定します。

```json
{
	"decisions": {
		"call_abc": true,
		"call_def": false
	}
}
```

<!-- For stateless flows without conversation tables, bind `approval_token` into an `ai.ApprovalToken` field (or call `ai.ParseApprovalToken(raw)`) and resume with `agent.ContinueWith(token, decisions).Run(r)`: -->
会話テーブルを使用しないステートレスなフローでは、`approval_token`を`ai.ApprovalToken`フィールドにバインドするか、`ai.ParseApprovalToken(raw)`を呼び出して、`agent.ContinueWith(token, decisions).Run(r)`で再開します。

```go
res, err := BillingAgent.ContinueWith(in.ApprovalToken, decisions).Run(r)
```

<a name="combining-approvals-with-workflows"></a>
<!-- ### Combining approvals with workflows -->
### Combining approvals with workflows

<!-- Approval pauses work naturally inside durable [Workflows](workflows.md). Run the initial agent call inside a workflow step, suspend the workflow with `run.WaitFor(...)` while waiting for a manager's decision over hours or days, and resume the agent from `ApprovalToken` in the next step. Because `ai.Decisions` serializes cleanly as JSON, you can pass it directly through a `workflow.Token[ai.Decisions]`: -->
承認による一時停止は、永続的な[Workflows](workflows.md)内で自然に機能します。最初のエージェント呼び出しをワークフローのステップ内で実行し、マネージャーの判定を数時間から数日待つ間、`run.WaitFor(...)`でワークフローを中断して、次のステップで`ApprovalToken`からエージェントを再開します。`ai.Decisions`はJSONとして問題なくシリアライズできるため、`workflow.Token[ai.Decisions]`を通じて直接渡せます。

```go
type ProposeResult struct {
	Text  string           `json:"text"`
	Token ai.ApprovalToken `json:"token"`
}

func RefundSignal(orderID string) workflow.Token[ai.Decisions] {
	return workflow.Token[ai.Decisions]("refund-approval:" + orderID)
}

type RefundWorkflow struct {
	OrderID string `json:"order_id"`
}

func (w RefundWorkflow) Handle(run *workflow.Run) (string, error) {
	proposed, err := run.Step("propose", func(ctx context.Context) (ProposeResult, error) {
		res, err := BillingAgent.Prompt("Review and refund order " + w.OrderID).Run(ctx)
		if err != nil {
			return ProposeResult{}, err
		}
		if res.AwaitingApproval() {
			if err := notifyManager(ctx, w.OrderID, res.PendingApprovals); err != nil {
				return ProposeResult{}, err
			}
		}
		return ProposeResult{Text: res.Text, Token: res.ApprovalToken}, nil
	})
	if err != nil || proposed.Token.IsZero() {
		return proposed.Text, err
	}

	decisions, err := run.WaitFor(RefundSignal(w.OrderID))
	if err != nil {
		return "", err
	}

	return run.Step("complete", func(ctx context.Context) (string, error) {
		res, err := BillingAgent.ContinueWith(proposed.Token, decisions).Run(ctx)
		if err != nil {
			return "", err
		}
		return res.Text, nil
	})
}
```

<!-- When a manager approves or denies the refund in your application, deliver their decision to the waiting workflow with `workflow.Resume`: -->
アプリケーションでマネージャーが返金を承認または拒否したら、`workflow.Resume`を使用して待機中のワークフローに判定を渡します。

```go
func ApproveRefund(r *web.Request) *web.Response {
	user := auth.User[models.User](r)
	if user == nil || !user.IsManager {
		return web.Abort(http.StatusForbidden)
	}

	signal := RefundSignal(r.PathValue("order"))
	_, err := workflow.Resume(r, signal, ai.Approve(r.FormValue("call_id")))
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- Because a wait token is an identifier rather than a secret, protect the approval route with [authorization](authorization.md) or a [signed URL](urls.md#signed-urls). Once `workflow.Resume` delivers the decision, Laravel wakes the workflow, replays the stored `"propose"` result without calling the model again, and runs `"complete"` to finish the agent turn. Because `issue_refund` authorizes the logged-in user, store the user's ID on the workflow struct and attach it inside each step with `auth.WithUser`. -->
待機トークンは秘密情報ではなく識別子であるため、承認ルートを[authorization](authorization.md)または[signed URL](urls.md#signed-urls)で保護してください。`workflow.Resume`が判定を届けると、Laravelはワークフローを再開し、モデルを再び呼び出すことなく保存済みの`"propose"`の結果を再生してから、`"complete"`を実行してエージェントのターンを完了します。`issue_refund`はログイン中のユーザーを認可するため、ユーザーのIDをワークフローの構造体に保存し、各ステップ内で`auth.WithUser`を使って付与してください。

<a name="images"></a>
<!-- ## Images -->
## Images

<!-- The `ai.Image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAICompatible` provider. Calling `Bytes()` on the returned `*ai.ImageResponse` gives you the raw encoded image bytes (`[]byte`, such as PNG or JPEG) alongside its `MimeType()`, ready to return from an HTTP handler with `Response()`, encode with `DataURL()`, or [store on disk](#storing-images): -->
`ai.Image`ヘルパは、`gemini`、`openai`、`xai`、または任意の`OpenAICompatible`プロバイダを通じて画像を生成、編集します。返された`*ai.ImageResponse`では、`Bytes()`でPNGやJPEGなどの形式にエンコードされた画像の生のバイト列（`[]byte`）を、`MimeType()`で画像のMIMEタイプを取得できます。画像は`Response()`を使ってHTTPハンドラから返したり、`DataURL()`でエンコードしたり、ディスクに保存したりできます（[store on disk](#storing-images)）。

```go
// handlers/images.go
package handlers

import (
	"go.laravel.com/ai"
	"go.laravel.com/web"
)

func Cover(r *web.Request) *web.Response {
	img, err := ai.Image("A watercolor coffee shop at sunrise").Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return img.Response()
}
```

<!-- Inspect `img.Usage` for reported token counts (`TotalTokens()`, `ImageInputTokens`, and `ImageOutputTokens`) alongside `img.Provider` and `img.Model`. -->
`img.Usage`を調べて、報告されたトークン数（`TotalTokens()`、`ImageInputTokens`、`ImageOutputTokens`）と、`img.Provider`および`img.Model`を確認します。

<a name="generating-and-editing-images"></a>
<!-- ### Generating and editing images -->
### Generating and editing images

<!-- Control the image's aspect ratio with `.Square()`, `.Portrait()`, `.Landscape()`, or `.Size(ai.ImageSize("16:9"))`, and choose the output quality with `ai.ImageQualityLow`, `ai.ImageQualityMedium`, or `ai.ImageQualityHigh`. Because image generation can take longer than a text call, `.Timeout(...)` defaults to 120 seconds: -->
`.Square()`、`.Portrait()`、`.Landscape()`、または`.Size(ai.ImageSize("16:9"))`で画像のアスペクト比を制御し、`ai.ImageQualityLow`、`ai.ImageQualityMedium`、または`ai.ImageQualityHigh`で出力品質を選択します。画像生成にはテキストの呼び出しより時間がかかることがあるため、`.Timeout(...)`のデフォルトは120秒です。

```go
img, err := ai.Image("A donut sitting on a sunlit kitchen counter").
	Landscape().
	Quality(ai.ImageQualityHigh).
	Timeout(90 * time.Second).
	Run(r)
```

<!-- To embed a generated image directly in an `<img>` tag or JSON response without writing it to disk first, call `DataURL()` to encode it as a base64 `data:` URI: -->
生成された画像を、まずディスクに書き込むことなく`<img>`タグやJSONレスポンスに直接埋め込むには、`DataURL()`を呼び出してbase64の`data:` URIにエンコードします。

```go
img, err := ai.Image("A minimal logo for a weather app").Run(r)
if err != nil {
	return web.Fail(err)
}

dataURL := img.DataURL()
// "data:image/png;base64,..."
```

<a name="editing-images"></a>
<!-- #### Editing images -->
#### Editing images

<!-- To edit an existing image or guide the style of a new one, attach reference images with `.Attach(...)` or `.Upload(file)`. You may pass any `ai.Attachment` from storage, a local path, a URL, raw bytes, or an uploaded `*web.Upload` file from a request: -->
既存の画像を編集したり、新しい画像のスタイルを指定したりするには、`.Attach(...)`または`.Upload(file)`で参照画像を添付します。ストレージ、ローカルパス、URL、生のバイト列から作成した`ai.Attachment`、またはリクエストでアップロードされた`*web.Upload`ファイルを渡せます。

```go
styled, err := ai.Image("Make this photo look like an oil painting.").
	Upload(in.Photo).
	Landscape().
	Run(r)
```

<!-- When editing with OpenAI, you may also pass a transparency mask with `.Mask(...)` to restrict changes to a specific region: -->
OpenAIで編集する場合は、`.Mask(...)`で透明度マスクを渡して、変更を特定の領域に制限することもできます。

```go
edited, err := ai.Image("Replace the background with a mountain lake.").
	Attach(ai.FromStorage("products/mug.png")).
	Mask(ai.FromStorage("products/mug-mask.png")).
	Provider(ai.Provider("openai")).
	Run(r)
```

<a name="returning-multiple-images"></a>
<!-- #### Returning multiple images -->
#### Returning multiple images

<!-- OpenAI and xAI can return multiple images in one request when you pass `n` through `.ProviderOption(...)`. Inspect every generated image through `res.Images`, `res.Len()`, or `res.First()`: -->
`.ProviderOption(...)`を通じて`n`を渡すと、OpenAIとxAIは1回のリクエストで複数の画像を返せます。`res.Images`、`res.Len()`、または`res.First()`を通じて、生成された各画像を確認できます。

```go
res, err := ai.Image("A minimal logo for a weather app").
	Provider(ai.Provider("openai")).
	ProviderOption("openai", "n", 4).
	Run(r)
if err != nil {
	return web.Fail(err)
}

for _, generated := range res.Images {
	if _, err := generated.Store(r, "logos"); err != nil {
		return web.Fail(err)
	}
}
```

<a name="image-providers-and-failover"></a>
<!-- #### Providers and failover -->
#### Providers and failover

<!-- Override the provider or model on any call with `.Provider(...)` and `.Model(...)`, call `.Failover(...)` to fall back automatically when a provider is unavailable, or supply a runtime provider target such as `ai.OpenAI(key)` or `ai.XAI(key)`: -->
任意の呼び出しで`.Provider(...)`と`.Model(...)`を使ってプロバイダやモデルを上書きしたり、`.Failover(...)`を呼び出してプロバイダが利用できない場合に自動的にフォールバックしたり、`ai.OpenAI(key)`や`ai.XAI(key)`のように実行時にプロバイダの対象を指定したりできます。

```go
img, err := ai.Image("A minimalist mountain cabin at dusk").
	Failover(ai.Provider("gemini"), ai.Provider("openai")).
	Run(r)

custom, err := ai.Image("A minimalist mountain cabin at dusk").
	Provider(ai.OpenAI(user.OpenAIKey)).
	Model("gpt-image-2.6-flare").
	Run(r)
```

<a name="storing-images"></a>
<!-- ### Storing images -->
### Storing images

<!-- Every `*ai.ImageResponse` and `ai.GeneratedImage` provides `.Store(ctx, directory, opts...)` and `.StoreAs(ctx, directory, name, opts...)` to write the generated image to your configured [storage disks](filesystem.md). Both methods write to your default disk, or to a named disk when you pass `ai.Disk(name)`. If `name` omits a file extension, Laravel appends the extension matching the image's MIME type (also available from `.Extension()`): -->
すべての`*ai.ImageResponse`と`ai.GeneratedImage`には、生成された画像を設定済みの[storage disks](filesystem.md)に書き込むための`.Store(ctx, directory, opts...)`と`.StoreAs(ctx, directory, name, opts...)`が用意されています。どちらのメソッドもデフォルトのディスクに書き込みますが、`ai.Disk(name)`を渡すと名前付きディスクに書き込みます。`name`にファイル拡張子がない場合、Laravelは画像のMIMEタイプに対応する拡張子を追加します。この拡張子は`.Extension()`からも取得できます。

```go
img, err := ai.Image("A vintage travel poster of Lisbon").
	Portrait().
	Run(r)
if err != nil {
	return web.Fail(err)
}

path, err := img.Store(r, "posters")
if err != nil {
	return web.Fail(err)
}

publicPath, err := img.StoreAs(
	r,
	"posters",
	"lisbon.png",
	ai.Disk("public"),
)
```

<!-- Because image generation can take several seconds, consider dispatching it from a [queued job](queues.md) rather than blocking an HTTP request. -->
画像の生成には数秒かかることがあるため、HTTPリクエストをブロックする代わりに、[queued job](queues.md)からディスパッチすることを検討してください。

<a name="audio"></a>
<!-- ## Audio -->
## Audio

<!-- The `ai.Audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAICompatible` provider. The returned `*ai.AudioResponse` holds the raw encoded audio file bytes (`res.Bytes`, such as MP3 or WAV) alongside `res.MimeType`, ready to return from an HTTP handler with `Response()`, embed in an `<audio>` tag with `DataURL()`, or [store on disk](#storing-audio): -->
`ai.Audio`ヘルパは、`openai`、`gemini`、`eleven`、または任意の`OpenAICompatible`プロバイダを使ってテキストを音声に変換します。返された`*ai.AudioResponse`は、エンコードされた音声ファイルの生のバイト列（MP3やWAVなどの`res.Bytes`）を`res.MimeType`とともに保持し、`Response()`を使ってHTTPハンドラから返したり、`DataURL()`を使って`<audio>`タグに埋め込んだり、ディスクに保存したりできます（[store on disk](#storing-audio)）。

```go
// handlers/audio.go
package handlers

import (
	"go.laravel.com/ai"
	"go.laravel.com/web"
)

func DigestAudio(r *web.Request) *web.Response {
	audio, err := ai.Audio("Welcome to your weekly digest.").Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return audio.Response()
}
```

<!-- Inspect `audio.Usage` for reported token counts alongside `audio.Provider` and `audio.Model`. -->
`audio.Usage`を調べると、`audio.Provider`と`audio.Model`に加えて、報告されたトークン数を確認できます。

<a name="generating-speech"></a>
<!-- ### Generating speech -->
### Generating speech

<!-- Choose a default voice with `.Female()` or `.Male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.Voice(...)`. You may also guide pacing, tone, or accent with `.Instructions(...)`: -->
`.Female()`または`.Male()`でデフォルトの音声を選択するか、`.Voice(...)`でプロバイダ固有の音声名またはElevenLabsの音声IDを渡します。`.Instructions(...)`で話す速度、トーン、アクセントを指定することもできます。

```go
audio, err := ai.Audio("All hands on deck, the release is live!").
	Female().
	Instructions("Speak with warm enthusiasm.").
	Run(r)

custom, err := ai.Audio("Your shipment arrives tomorrow morning.").
	Voice("nova").
	Provider(ai.Provider("openai")).
	Run(r)
```

<!-- Switch providers with `.Provider(...)`, call `.Failover(...)` for automatic failover, or pass provider-specific options such as ElevenLabs' `output_format` and `voice_settings` through `.ProviderOption(...)`: -->
`.Provider(...)`でプロバイダを切り替えるか、`.Failover(...)`を呼び出して自動フェイルオーバーを行います。また、ElevenLabsの`output_format`や`voice_settings`などのプロバイダ固有のオプションを`.ProviderOption(...)`で渡すこともできます。

```go
audio, err := ai.Audio("Breaking news from the studio.").
	Female().
	Provider(ai.Provider("eleven")).
	ProviderOption("eleven", "output_format", "mp3_44100_128").
	ProviderOption("eleven", "voice_settings", map[string]any{"stability": 0.6}).
	Run(r)
```

<!-- OpenAI and ElevenLabs return MP3 audio (`audio/mpeg`) by default. Gemini returns raw PCM audio that Laravel wraps into a standard WAV file (`audio/wav`) automatically so browsers and players can play it directly. -->
OpenAIとElevenLabsはデフォルトでMP3音声（`audio/mpeg`）を返します。Geminiは生のPCM音声を返します。Laravelはこれを自動的に標準のWAVファイル（`audio/wav`）に変換するため、ブラウザやプレーヤーで直接再生できます。

<a name="storing-audio"></a>
<!-- ### Storing audio -->
### Storing audio

<!-- Store generated audio on your application's [storage disks](filesystem.md) with `.Store(ctx, directory, opts...)` or `.StoreAs(ctx, directory, name, opts...)`. Pass `ai.Disk(...)` to write to a named disk such as `public` or `s3`. If `name` omits a file extension, Laravel uses the audio's MIME type to choose one. You may check the extension with `audio.Extension()`: -->
生成された音声を`.Store(ctx, directory, opts...)`または`.StoreAs(ctx, directory, name, opts...)`でアプリケーションの[storage disks](filesystem.md)に保存します。`ai.Disk(...)`を渡すと、`public`や`s3`などの名前付きディスクに書き込めます。`name`にファイル拡張子が含まれていない場合、Laravelは音声のMIMEタイプを使って拡張子を選択します。拡張子は`audio.Extension()`で確認できます。

```go
audio, err := ai.Audio("Thanks for subscribing.").Female().Run(r)
if err != nil {
	return web.Fail(err)
}

path, err := audio.Store(r, "announcements")
if err != nil {
	return web.Fail(err)
}

publicPath, err := audio.StoreAs(
	r,
	"announcements",
	"welcome.mp3",
	ai.Disk("public"),
)
```

<a name="transcriptions"></a>
<!-- ## Transcriptions -->
## Transcriptions

<!-- The `ai.Transcribe` helper converts spoken audio into text using `openai`, `gemini`, `eleven`, or any `OpenAICompatible` provider. For example, a podcast or meeting handler can accept an uploaded recording and transcribe it directly with `ai.TranscribeUpload`: -->
`ai.Transcribe`ヘルパは、`openai`、`gemini`、`eleven`、または任意の`OpenAICompatible`プロバイダを使用して、音声をテキストに変換します。たとえば、ポッドキャストや会議のハンドラは、アップロードされた録音を受け取り、`ai.TranscribeUpload`で直接文字起こしできます。

```go
// handlers/voice_notes.go
package handlers

import (
	"go.laravel.com/ai"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type VoiceNoteInput struct {
	Recording *web.Upload `json:"recording"`
}

func (f *VoiceNoteInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Recording, rule.Required),
	)
}

func TranscribeVoiceNote(r *web.Request) *web.Response {
	in, err := r.Validate[VoiceNoteInput]()
	if err != nil {
		return web.Fail(err)
	}

	transcript, err := ai.TranscribeUpload(in.Recording).Run(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]string{
		"text": transcript.Text,
	})
}
```

<!-- Inspect `transcript.Usage` for reported token counts and optional audio duration (`transcript.Usage.AudioSeconds`) alongside `transcript.Provider` and `transcript.Model`. -->
`transcript.Usage`を調べると、`transcript.Provider`と`transcript.Model`に加えて、報告されたトークン数と、利用可能な場合は音声の長さ（`transcript.Usage.AudioSeconds`）を確認できます。

<a name="transcribing-audio"></a>
<!-- ### Transcribing audio -->
### Transcribing audio

<!-- Pass any `ai.Attachment` to `ai.Transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.Language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy: -->
ストレージ上のファイル、ローカルパス、生のバイト列、リモートURLなど、任意の`ai.Attachment`を`ai.Transcribe`に渡します。話されている言語が事前にわかっている場合は、ISO-639-1言語コードを指定して`.Language(...)`をチェーンすると、精度を向上できます。

```go
transcript, err := ai.Transcribe(ai.FromStorage("recordings/call.mp3")).
	Language("en").
	Timeout(60 * time.Second).
	Run(r)
```

<!-- Override the provider or model with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is unavailable. -->
`.Provider(...)`と`.Model(...)`でプロバイダまたはモデルを上書きするか、`.Failover(...)`を呼び出して、プロバイダが利用できない場合に自動的にフォールバックできます。

<a name="speaker-diarization"></a>
<!-- ### Speaker diarization -->
### Speaker diarization

<!-- When an audio recording contains multiple voices, chain `.Diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.Segments` to read each `ai.TranscriptionSegment`: -->
音声録音に複数の話者が含まれる場合は、`.Diarize()`をチェーンすると、各フレーズを誰が話したかを示すタイムスタンプ付きのセグメントを取得できます。`transcript.Segments`を反復処理して、それぞれの`ai.TranscriptionSegment`を読み取ります。

```go
transcript, err := ai.Transcribe(ai.FromStorage("meetings/standup.mp3")).
	Diarize().
	Provider(ai.Provider("gemini")).
	Run(r)
if err != nil {
	return web.Fail(err)
}

for _, segment := range transcript.Segments {
	fmt.Printf(
		"[%.1fs - %.1fs] %s: %s\n",
		segment.StartSeconds,
		segment.EndSeconds,
		segment.Speaker,
		segment.Text,
	)
}
```

<!-- Gemini (`gemini-3.5-transcribe`) and ElevenLabs (`scribe_v2`) support speaker diarization on their default models. On OpenAI, calling `.Diarize()` without an explicit `.Model(...)` selects `gpt-4o-transcribe-diarize` automatically because OpenAI's default `gpt-transcribe` model does not support diarization. Speaker identifiers (`segment.Speaker`) reflect each provider's format (such as `"A"`, `"spk:0"`, or `"speaker_0"`): -->
Gemini（`gemini-3.5-transcribe`）とElevenLabs（`scribe_v2`）は、デフォルトのモデルで話者分離をサポートしています。OpenAIでは、デフォルトの`gpt-transcribe`モデルが話者分離をサポートしていないため、`.Model(...)`を明示せずに`.Diarize()`を呼び出すと、`gpt-4o-transcribe-diarize`が自動的に選択されます。話者識別子（`segment.Speaker`）には、各プロバイダの形式（`"A"`、`"spk:0"`、`"speaker_0"`など）が反映されます。

```go
transcript, err := ai.TranscribeUpload(recording).
	Diarize().
	Provider(ai.Provider("openai")).
	Model("gpt-4o-transcribe-diarize").
	Run(r)
```

<a name="embeddings"></a>
<!-- ## Embeddings -->
## Embeddings

<!-- Vector embeddings turn text, images, audio, and documents into dense numeric arrays that capture semantic meaning, powering semantic search, recommendations, and retrieval-augmented generation (RAG). You can generate embeddings for a single input or thousands of chunks, cache them automatically, store them in PostgreSQL or MariaDB vector columns, and search them directly from your queries or agents. -->
ベクトル埋め込みは、テキスト、画像、音声、ドキュメントを意味的な内容を捉えた密な数値配列に変換し、セマンティック検索、レコメンデーション、検索拡張生成（RAG）を支えます。単一の入力や数千のチャンクに対して埋め込みを生成し、自動的にキャッシュして、PostgreSQLまたはMariaDBのベクトルカラムに保存し、クエリやエージェントから直接検索できます。

<a name="generating-embeddings"></a>
<!-- ### Generating embeddings -->
### Generating embeddings

<!-- When you need a single vector, call `ai.Embed` and run it against the request context. The returned `*ai.EmbeddingResponse` holds `Embedding` (an alias for `db.Vector`), `Usage`, `Provider`, `Model`, and `Cached`, so you can store `res.Embedding` directly in a [vector column](#querying-embeddings): -->
単一のベクトルが必要な場合は、`ai.Embed`を呼び出し、リクエストコンテキストで実行します。返された`*ai.EmbeddingResponse`には`Embedding`（`db.Vector`のエイリアス）、`Usage`、`Provider`、`Model`、`Cached`が含まれるため、`res.Embedding`を[vector column](#querying-embeddings)に直接保存できます。

```go
// handlers/documents.go
package handlers

import (
	"go.laravel.com/ai"
	"go.laravel.com/db"
	"go.laravel.com/web"
)

func StoreDocument(r *web.Request) *web.Response {
	res, err := ai.Embed("Napa Valley has great wine.").
		Dimensions(1536).
		ForDocument().
		Cache().
		Run(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Table("documents").Insert(r, db.Values{
		"title":     "Napa Valley Guide",
		"content":   "Napa Valley has great wine.",
		"published": true,
		"embedding": res.Embedding,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(nil)
}
```

<a name="embedding-multiple-inputs"></a>
<!-- #### Embedding multiple inputs -->
#### Embedding multiple inputs

<!-- When you are indexing multiple paragraphs or documents at once, pass strings to `ai.Embeddings`. Laravel sends them together and returns an `*ai.EmbeddingsResponse` whose `Embeddings` slice matches your input order (with `CacheHits` reporting how many inputs were served from cache): -->
複数の段落やドキュメントを一度にインデックス化する場合は、`ai.Embeddings`に文字列を渡します。Laravelはそれらをまとめて送信し、`*ai.EmbeddingsResponse`を返します。その`Embeddings`スライスは入力順に対応し、`CacheHits`はキャッシュから取得された入力の数を示します。

```go
res, err := ai.Embeddings(
	"Napa Valley has great wine.",
	"Laravel is a Go web framework.",
).
	Dimensions(1536).
	Provider(ai.Provider("openai")).
	Model("text-embedding-3-small").
	Run(r)
if err != nil {
	return web.Fail(err)
}

for _, embedding := range res.Embeddings {
	// Store each vector alongside its document...
	_ = embedding
}
```

<a name="document-and-query-hints"></a>
<!-- #### Document and query hints -->
#### Document and query hints

<!-- When indexing articles for search, call `ForDocument()` on the article and `ForQuery()` on the search term. Models such as Gemini and Amazon Nova use this hint to distinguish indexed content from search queries: -->
検索用に記事をインデックス化する場合は、記事に対して`ForDocument()`を、検索語に対して`ForQuery()`を呼び出します。GeminiやAmazon Novaなどのモデルは、このヒントを使用してインデックス化されたコンテンツと検索クエリを区別します。

```go
docEmbedding, err := ai.Embed("Napa Valley has great wine.").
	ForDocument().
	Run(r)

queryEmbedding, err := ai.Embed("best wineries in Napa").
	ForQuery().
	Run(r)
```

<!-- If you are grouping articles by topic instead of searching them, tell Gemini how you plan to use the embeddings with `Purpose`: -->
記事を検索するのではなくトピック別にグループ化する場合は、`Purpose`を使用して、埋め込みをどのように使用するかをGeminiに伝えます。

```go
articles, err := ai.Embeddings("Growing wine grapes", "Choosing a vineyard").
	Provider(ai.Provider("gemini")).
	Purpose(ai.PurposeClustering).
	Run(r)
```

<a name="per-request-embedding-options"></a>
<!-- #### Per-request providers and options -->
#### Per-request providers and options

<!-- If your customers supply their own API keys, configure the provider for a single request. You may also set a timeout, HTTP headers, and provider options: -->
顧客が独自の API キーを提供する場合は、リクエストごとにプロバイダを設定します。タイムアウト、HTTP ヘッダ、プロバイダオプションを設定することもできます。

```go
res, err := ai.Embed("Summarize quarterly revenue trends.").
	Provider(ai.OpenAI(tenant.OpenAIKey)).
	Timeout(30 * time.Second).
	Header("X-Tenant-Id", "acme").
	ProviderOption("openai", "user", "user-42").
	Run(r)
```

<a name="openai-compatible-embedding-endpoints"></a>
<!-- #### OpenAI-compatible endpoints -->
#### OpenAI-compatible endpoints

<!-- For OpenAI-compatible endpoints such as LM Studio, vLLM, Mistral, or OpenRouter, pass `ai.OpenAICompatible(...)` with your `.Model(...)` (or configure `config.AI.Ollama` via `config.AIOpenAICompatible`). If you leave `EmbeddingDimensions` unset and omit `.Dimensions(...)`, Laravel omits the `dimensions` parameter so the endpoint uses the model's native dimensions: -->
LM Studio、vLLM、Mistral、OpenRouter などの OpenAI 互換エンドポイントでは、`ai.OpenAICompatible(...)` を `.Model(...)` とともに渡します（または `config.AIOpenAICompatible` を介して `config.AI.Ollama` を設定します）。`EmbeddingDimensions` を設定せず、`.Dimensions(...)` を省略すると、Laravel は `dimensions` パラメータを省略し、エンドポイントはモデル固有の次元数を使用します。

```go
res, err := ai.Embed("Index this product description.").
	Provider(ai.OpenAICompatible("http://localhost:1234/v1", "")).
	Model("text-embedding-qwen3-embedding-0.6b").
	Dimensions(1024).
	Run(r)
```

<!--
> [!NOTE]
> Anthropic does not offer an embeddings endpoint, so `AI_EMBEDDINGS_PROVIDER` defaults to `laravel-cloud` even when `AI_PROVIDER` is `anthropic`. Set `AI_EMBEDDINGS_PROVIDER` to `laravel-cloud`, `openai`, `gemini`, `ollama`, or another embedding-capable provider in `.env`. Embeddings also reject `ai.Failover(...)` because vectors from different embedding models live in incompatible vector spaces.
-->
> [!NOTE]
> Anthropic は埋め込みのエンドポイントを提供していないため、`AI_PROVIDER` が `anthropic` の場合でも、`AI_EMBEDDINGS_PROVIDER` のデフォルトは `laravel-cloud` です。`.env` で `AI_EMBEDDINGS_PROVIDER` を `laravel-cloud`、`openai`、`gemini`、`ollama`、または埋め込みに対応する別のプロバイダに設定してください。異なる埋め込みモデルのベクトルは互換性のないベクトル空間に存在するため、埋め込みでは `ai.Failover(...)` も受け付けません。

<a name="multimodal-embeddings"></a>
<!-- ### Multimodal embeddings -->
### Multimodal embeddings

<!-- Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings. -->
マルチモーダル埋め込みを使用すると、ファイルにキャプションや文字起こしがない場合でも、プレーンテキストで写真、音声、動画を検索できます。Laravel Cloud（デフォルトで `amazon/nova-2-multimodal-embeddings` を使用）と Gemini（`gemini-embedding-2`）は、どちらもマルチモーダル埋め込みをサポートしています。

<!-- For example, embed a photo from storage with `ai.EmbedAttachment` (or an HTTP upload with `ai.EmbedUpload`), store its vector in your database, and later search your photos using plain text: -->
たとえば、`ai.EmbedAttachment` を使ってストレージから写真の埋め込みを生成し（または `ai.EmbedUpload` を使って HTTP でアップロードされた写真の埋め込みを生成し）、そのベクトルをデータベースに保存して、後からプレーンテキストで写真を検索できます。

```go
// Embed and store a photo...
res, err := ai.EmbedAttachment(ai.FromStorage("vineyard.jpg")).
	ForDocument().
	Run(r)
if err != nil {
	return web.Fail(err)
}

err = db.Table("photos").Insert(r, db.Values{
	"path":      "vineyard.jpg",
	"embedding": res.Embedding,
})
if err != nil {
	return web.Fail(err)
}

// Later, find matching photos using plain text...
photos, err := db.Table("photos").
	WhereVectorSimilarTo("embedding", "Grapevines at sunset", 0.5).
	Limit(10).
	Get[Photo](r)
```

<!-- You can also mix text and media files in a single batch by chaining `.Input(...)` for each attachment. Laravel returns a separate vector for each item in the order you supplied it: -->
各添付ファイルに対して `.Input(...)` をチェーンすることで、1つのバッチにテキストとメディアファイルを混在させることもできます。Laravel は、各項目に対して個別のベクトルを指定された順序で返します。

```go
batch, err := ai.Embeddings("A vineyard at sunset.").
	Input(ai.FromStorage("vineyard.jpg")).
	Input(ai.FromPath("resources/interview.wav")).
	Input(ai.FromPath("resources/tour.mp4")).
	Provider(ai.Provider("laravel-cloud")).
	Run(r)
if err != nil {
	return web.Fail(err)
}

for _, embedding := range batch.Embeddings {
	// Store each vector alongside its item...
	_ = embedding
}
```

<!-- Gemini's `gemini-embedding-2` model also supports PDFs and can combine a photo and its caption into a single vector using `ai.MultimodalEmbedding`: -->
Gemini の `gemini-embedding-2` モデルは PDF もサポートしており、`ai.MultimodalEmbedding` を使用して写真とそのキャプションを1つのベクトルにまとめることができます。

```go
joint, err := ai.EmbedInput(ai.MultimodalEmbedding(
	"A vineyard at sunset.",
	ai.FromStorage("vineyard.jpg"),
)).
	Provider(ai.Provider("gemini")).
	Run(r)
```

<!-- Local and stored files are read when the request runs, and their contents are hashed into the cache key when [embedding caching](#caching-embeddings) is enabled. -->
ローカルファイルと保存済みのファイルはリクエストの実行時に読み込まれます。[embedding caching](#caching-embeddings) が有効な場合、それらの内容はハッシュ化されてキャッシュキーに含まれます。

<!--
> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.
-->
> [!NOTE]
> Laravel Cloudでは、添付ファイルをリモートURLではなく、バイト列、ローカルパス、またはストレージディスクから渡し、音声と動画のクリップを30秒以下にしてください。また、バッチ内のエンコード済みファイルの合計サイズが10 MiBを超える場合は、より小さなバッチに分割してください（[smaller batches](#batching-and-streaming)）。

<a name="querying-embeddings"></a>
<!-- ### Querying embeddings -->
### Querying embeddings

<!-- You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you are using PostgreSQL, install `pgvector` on your server and enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension. -->
PostgreSQLまたはMariaDB 11.7以降では、埋め込みを[vector column](schema.md#vector-columns)に保存できます。PostgreSQLを使用する場合は、テーブルを作成する前に、サーバに`pgvector`をインストールし、[migration](migrations.md)で拡張機能を有効にしてください。MariaDBは拡張機能なしでベクトルをサポートします。

<!-- The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default: -->
カラムの次元数は、モデルが返すベクトルの次元数と一致している必要があります。たとえば、OpenAIの`text-embedding-3-small`はデフォルトで1,536次元を返します。

```go
// database/migrations/20260401_create_documents.go
package migrations

import (
	"context"

	"go.laravel.com/db/schema"
)

func createDocumentsTable(ctx context.Context) error {
	if err := schema.EnsureVectorExtension(ctx); err != nil {
		return err
	}

	return schema.Create(ctx, "documents", func(table *schema.Blueprint) {
		table.ID()
		table.String("title")
		table.Text("content")
		table.Boolean("published").Default(false)
		table.Vector("embedding", 1536).Index()
		table.Timestamps()
	})
}
```

<!--
> [!NOTE]
> PostgreSQL `pgvector` HNSW indexes (created by `.Index()`) support at most 2,000 dimensions. Gemini (`gemini-embedding-2`) and Laravel Cloud (`amazon/nova-2-multimodal-embeddings`) default to 3,072 dimensions, and Laravel Cloud accepts `256`, `384`, `1024`, or `3072` dimensions. When indexing with `.Index()` on PostgreSQL, set `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS=1024` (with `table.Vector("embedding", 1024).Index()`) or `GEMINI_EMBEDDING_DIMENSIONS=1536` (with `table.Vector("embedding", 1536).Index()`) so both writes and vector similarity queries use matching dimensions.
-->
> [!NOTE]
> PostgreSQLの`pgvector` HNSWインデックス（`.Index()`によって作成）は、最大2,000次元をサポートします。Gemini（`gemini-embedding-2`）とLaravel Cloud（`amazon/nova-2-multimodal-embeddings`）のデフォルトは3,072次元で、Laravel Cloudは`256`、`384`、`1024`、または`3072`次元を受け付けます。PostgreSQLで`.Index()`を使ってインデックスを作成する場合は、書き込みとベクトル類似性クエリの両方で次元数が一致するように、`LARAVEL_CLOUD_EMBEDDING_DIMENSIONS=1024`（`table.Vector("embedding", 1024).Index()`とともに）または`GEMINI_EMBEDDING_DIMENSIONS=1536`（`table.Vector("embedding", 1536).Index()`とともに）を設定してください。

<!-- Declare the column as `ai.Embedding` (or `db.Vector`) on your struct: -->
構造体でカラムを`ai.Embedding`（または`db.Vector`）として宣言します。

```go
type Document struct {
	ID        int64        `db:"id" json:"id"`
	Title     string       `db:"title" json:"title"`
	Content   string       `db:"content" json:"content"`
	Published bool         `db:"published" json:"published"`
	Embedding ai.Embedding `db:"embedding" json:"embedding"`
}
```

<!-- When inserting or updating rows, wrap plain text in `db.Embed` so Laravel embeds it automatically (batched across rows when inserting a slice): -->
行を挿入または更新する際は、プレーンテキストを`db.Embed`で囲むと、Laravelが自動的に埋め込みます（スライスを挿入する場合は、複数の行をまとめてバッチ処理します）。

```go
err := db.Table("documents").Insert(r, db.Values{
	"title":     "Napa Valley Guide",
	"content":   "Napa Valley has great wine.",
	"published": true,
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

<!-- Pass a plain search phrase directly to `WhereVectorSimilarTo` on the [query builder](queries.md#vector-similarity) or `model.Query` to embed and cache the phrase with query hints and filter rows by cosine similarity: -->
[query builder](queries.md#vector-similarity)または`model.Query`の`WhereVectorSimilarTo`にプレーンテキストの検索フレーズを直接渡すと、クエリヒントを使ってフレーズを埋め込み、キャッシュして、コサイン類似度で行を絞り込めます。

```go
documents, err := db.Table("documents").
	WhereEq("published", true).
	WhereVectorSimilarTo("embedding", "best wineries in Napa Valley", 0.4).
	Limit(10).
	Get[Document](r)
```

<!-- To sort all rows by closeness without a minimum threshold, pass the phrase directly to `OrderByVectorDistance`: -->
最小しきい値を設けずに、すべての行を近さの順に並べ替えるには、フレーズを`OrderByVectorDistance`に直接渡します。

```go
documents, err := db.Table("documents").
	OrderByVectorDistance("embedding", "best wineries in Napa Valley").
	Limit(10).
	Get[Document](r)
```

<!-- If you already hold a vector (`ai.Embedding`, `db.Vector`, or `[]float32`), pass it directly to `Insert`, `WhereVectorSimilarTo`, or `OrderByVectorDistance`. -->
すでにベクトル（`ai.Embedding`、`db.Vector`、または`[]float32`）を保持している場合は、`Insert`、`WhereVectorSimilarTo`、または`OrderByVectorDistance`に直接渡します。

<a name="similarity-search-tool"></a>
<!-- ### Similarity search tool -->
### Similarity search tool

<!-- Because letting an agent search a database table by similarity is a common requirement, Laravel includes a built-in `ai.SimilaritySearch[T]` tool (named `"similarity_search"` by default) so you do not have to write a custom querying tool yourself. Pass the table name and vector column to `ai.SimilaritySearch[Document]("documents", "embedding")`, and the tool returns matching records to the agent with the vector column stripped from JSON. -->
エージェントにデータベースのテーブルを類似度で検索させることは一般的な要件であるため、Laravelには組み込みの`ai.SimilaritySearch[T]`ツール（デフォルトの名前は`"similarity_search"`）が用意されており、独自のクエリツールを作成する必要はありません。テーブル名とベクトルカラムを`ai.SimilaritySearch[Document]("documents", "embedding")`に渡すと、ツールは一致するレコードをJSONからベクトルカラムを除いた状態でエージェントに返します。

<!-- Use `.Query(...)` to restrict which records the agent may read, such as limiting results to published articles, and optionally override `.Name(...)`, `.Provider(...)`, `.Model(...)`, or `.Dimensions(...)`: -->
`.Query(...)`を使用して、結果を公開済みの記事に限定するなど、エージェントが読み取れるレコードを制限できます。また、必要に応じて`.Name(...)`、`.Provider(...)`、`.Model(...)`、または`.Dimensions(...)`をオーバーライドできます。

```go
// agents/docs.go
package agents

import (
	"go.laravel.com/ai"
	"go.laravel.com/db"
)

var DocsAgent = ai.Agent("docs").
	Model(ai.Balanced).
	Instructions("Answer questions using the documentation search tool.").
	Tools(
		ai.SimilaritySearch[Document]("documents", "embedding").
			MinSimilarity(0.5).
			Limit(10).
			Query(func(q *db.Query) *db.Query {
				return q.WhereEq("published", true)
			}).
			Description("Search published documentation articles."),
	)
```

<!-- If you want to choose which fields the agent receives or customize the query flow, pass a callback to `ai.SimilaritySearchUsing`: -->
エージェントが受け取るフィールドを選択する場合や、クエリのフローをカスタマイズする場合は、`ai.SimilaritySearchUsing`にコールバックを渡します。

```go
search := ai.SimilaritySearchUsing(
	"search_docs",
	"Find published articles to recommend.",
	func(ctx context.Context, query string) ([]string, error) {
		return db.Table("documents").
			WhereEq("published", true).
			WhereVectorSimilarTo("embedding", query, 0.5).
			Limit(5).
			Pluck[string](ctx, "title")
	},
)

reply, err := ai.Prompt("Which articles cover Redis configuration?").
	Instructions("Answer questions about our docs.").
	Tools(search).
	Run(r)
```

<a name="caching-embeddings"></a>
<!-- ### Caching embeddings -->
### Caching embeddings

<!-- Repeatedly embedding identical queries or unchanged paragraphs wastes latency and API spend. Enable global embedding caching through environment variables in `.env`: -->
同一のクエリや変更されていない段落の埋め込みを繰り返し生成すると、時間とAPI費用が無駄になります。`.env`の環境変数を使用して、埋め込みのグローバルキャッシュを有効にします。

```env
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

<!-- When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order. -->
キャッシュが有効な場合、埋め込みはデフォルトで30日間、プロバイダ、モデル、次元数、目的、プロバイダオプション、入力内容から生成されたキーで保存されます（リクエストごとのHTTPヘッダは除外されます）。`AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true`（デフォルト）の場合、バッチ内の各入力はそれぞれのキーでキャッシュされます。バッチにすでに埋め込みを生成した入力が含まれている場合、Laravelはキャッシュにヒットしたものを一度のラウンドトリップで読み込み、キャッシュにないものだけをプロバイダにリクエストして、最終的なベクトルを元の順序に並べ直します。

<!-- You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on: -->
単一の呼び出しに対してキャッシュを有効にしたり、カスタムTTLやキャッシュストアを選択したり、グローバルキャッシュが有効な場合にキャッシュを無効にしたりすることもできます。

```go
// Cache with the default 30-day TTL...
cached, err := ai.Embeddings("Napa Valley has great wine.").
	Cache().
	Run(r)

// Cache for a custom duration on a specific cache store...
query, err := ai.Embed("best wineries in Napa Valley").
	CacheFor(time.Hour).
	CacheStore("redis").
	Run(r)

// Bypass caching when global caching is enabled...
fresh, err := ai.Embed("live breaking update").
	WithoutCache().
	Run(r)
```

<a name="batching-and-streaming"></a>
<!-- ### Batching and streaming -->
### Batching and streaming

<!-- When you generate hundreds or thousands of embeddings at a time, such as backfilling a table in a [queued job](queues.md) or console command, Laravel automatically splits large batches to stay within each provider's per-request limit (96 inputs on Laravel Cloud, 100 on Gemini, and 2,048 on OpenAI). Chain `Batch` and `Concurrency` to send smaller chunks in parallel while keeping the returned vectors in your original order: -->
[queued job](queues.md)やコンソールコマンドでテーブルをバックフィルする場合など、一度に数百から数千の埋め込みを生成するとき、Laravelは各プロバイダのリクエストあたりの上限（Laravel Cloudでは96件、Geminiでは100件、OpenAIでは2,048件）を超えないように、大きなバッチを自動的に分割します。`Batch`と`Concurrency`をチェーンすると、返されるベクトルを元の順序に保ちながら、より小さなチャンクを並列に送信できます。

```go
res, err := ai.Embeddings(documentChunks...).
	Batch(256).
	Concurrency(4).
	Run(ctx)
```

<!-- Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.Deduplicate(false)` if you want every element sent verbatim. -->
Laravelはデフォルトで、単一のバッチ内にある同一の入力も重複排除します。一意の入力ごとに一度だけ埋め込みを生成し、該当するすべての位置にベクトルを展開します。すべての要素をそのまま送信する場合は、`.Deduplicate(false)`を渡してください。

<!-- When indexing a large dataset, call `Stream(ctx)` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `ai.EmbeddingBatch` includes the `Offset` of its first input so you can match each vector back to its original record: -->
大規模なデータセットにインデックスを作成する場合は、`Stream(ctx)`を呼び出すと、すべてのチャンクの完了を待たずに、各バッチの完了直後に永続化できます。並行して実行されるバッチは順不同で完了する可能性があるため、各`ai.EmbeddingBatch`には最初の入力の`Offset`が含まれており、各ベクトルを元のレコードに対応付けることができます。

```go
docs, err := db.Table("documents").Get[Document](ctx)
if err != nil {
	return err
}

contents := make([]string, len(docs))
for i, doc := range docs {
	contents[i] = doc.Content
}

for chunk, err := range ai.Embeddings(contents...).Batch(256).Concurrency(4).Stream(ctx) {
	if err != nil {
		return err
	}

	for i, embedding := range chunk.Embeddings {
		doc := docs[chunk.Offset+i]

		_, err := db.Table("documents").
			WhereEq("id", doc.ID).
			Update(ctx, db.Values{"embedding": embedding})
		if err != nil {
			return err
		}
	}
}
```

<!-- Because `ai.Embedding`, `ai.EmbeddingResponse`, and `ai.EmbeddingsResponse` serialize cleanly to JSON, you can also return embeddings directly from durable [workflow](workflows.md) steps so retries never re-bill completed embedding work. -->
`ai.Embedding`、`ai.EmbeddingResponse`、`ai.EmbeddingsResponse`は問題なくJSONにシリアライズできるため、実行状態を永続化する[workflow](workflows.md)のステップから埋め込みを直接返すこともできます。これにより、再試行時に完了済みの埋め込み処理に対して再度課金されることがなくなります。

<a name="classification"></a>
<!-- ## Classification -->
## Classification

<!-- When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly. -->
アプリケーションで高速なルーティング、スパムフィルタリング、モデレーション、トリアージの判断が必要な場合、チャットモデルにプロンプトを送り、文章を解析すると、遅延が生じ、処理が不安定になります。分類モデルは、型付きの質問に対してテキスト、構造化されたJSON、または画像を評価し、較正済みの確率を直接返します。

<!-- Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`). -->
Laravelはデフォルトで分類の呼び出しを`laravel-cloud`（`cloudflare/clef-2`）にルーティングします。また、TypeSafe（`jev-1.14.0`）とGoogle Gemini（`gemini-decision-2`）もサポートしています。

<a name="yes-no-decisions"></a>
<!-- ### Yes / no decisions -->
### Yes / no decisions

<!-- To ask a yes or no question about text, a file upload, or an attachment, call `ai.Classify` with `.Decide(...)`. Calling `.Run(ctx)` returns `*ai.ClassificationResponse[ai.BooleanAnswer]` whose `Result` gives you `Probability`, `Confidence`, `IsTrue()`, `IsFalse()`, `IsTrueAbove(threshold)`, `IsFalseAbove(threshold)`, and `IsConfident(threshold)`: -->
テキスト、アップロードされたファイル、または添付ファイルについて、はいかいいえで答える質問をするには、`ai.Classify`を`.Decide(...)`とともに呼び出します。`.Run(ctx)`を呼び出すと`*ai.ClassificationResponse[ai.BooleanAnswer]`が返され、その`Result`から`Probability`、`Confidence`、`IsTrue()`、`IsFalse()`、`IsTrueAbove(threshold)`、`IsFalseAbove(threshold)`、`IsConfident(threshold)`を取得できます。

```go
spam, err := ai.Classify(comment.Body).
	Decide("Is this comment spam?").
	Run(r)
if err != nil {
	return web.Fail(err)
}

if spam.Result.IsTrueAbove(0.85) {
	// Hold the comment for moderation...
}
```

<!-- When you only need a `bool` back, call `.Bool(ctx)` (with an optional `.Threshold(...)` and `.IfTrue(...)` / `.IfFalse(...)` criteria), or use the `ai.Decide` shorthand for a default `0.5` threshold: -->
`bool`だけを返す必要がある場合は、`.Bool(ctx)`を呼び出します。必要に応じて`.Threshold(...)`および`.IfTrue(...)` / `.IfFalse(...)`の条件を指定できます。または、デフォルトの`0.5`しきい値を使用する省略形の`ai.Decide`を使います。

```go
isSpam, err := ai.Classify(comment.Body).
	Decide("Is this comment spam?").
	Threshold(0.85).
	Bool(r)

isUrgent, err := ai.Decide(r, "Is this message urgent?", ticket.Body)
```

<a name="choosing-an-option"></a>
<!-- ### Choosing an option -->
### Choosing an option

<!-- To classify input into one of several categories, call `.Choose(...)` on `ai.Classify`. Running it returns `*ai.ClassificationResponse[ai.ChoiceAnswer]` whose `Result` exposes the winning `Choice`, its `Probability`, `Confidence`, `IsConfident(threshold)`, and `ProbabilityOf(key)`: -->
入力を複数のカテゴリのいずれかに分類するには、`ai.Classify`で`.Choose(...)`を呼び出します。実行すると`*ai.ClassificationResponse[ai.ChoiceAnswer]`が返され、その`Result`から選ばれた`Choice`、その`Probability`、`Confidence`、`IsConfident(threshold)`、`ProbabilityOf(key)`を取得できます。

```go
team, err := ai.Classify(ticket.Body).
	Choose("Which team should handle this?", "billing", "shipping", "technical").
	Run(r)
if err != nil {
	return web.Fail(err)
}

// team.Result.Choice                  -> "shipping"
// team.Result.Probability             -> 0.94
// prob, ok := team.Result.ProbabilityOf("billing")
```

<!-- To classify into a slice of domain structs and receive the winning item back directly, call `ai.ChooseFrom`: -->
ドメイン構造体のスライスの各要素を分類先の候補とし、選ばれた項目を直接受け取るには、`ai.ChooseFrom`を呼び出します。

```go
department, matched, err := ai.ChooseFrom(
	departments,
	"Which department should handle this?",
	ticket.Body,
	func(d Department) string { return d.Name },
).
	Describe(func(d Department) string { return d.Description }).
	Threshold(0.8).
	Run(r)
if err != nil {
	return web.Fail(err)
}

if matched {
	// Assign the ticket to department...
}
```

<!-- When `.Threshold(...)` is set and the winning option's probability falls below the threshold, `matched` is `false`. -->
`.Threshold(...)`が設定されていて、選ばれた選択肢の確率がしきい値を下回る場合、`matched`は`false`になります。

<a name="rating-on-a-scale"></a>
<!-- ### Rating on a scale -->
### Rating on a scale

<!-- To score input along an ordered scale, call `.Rate(...)` with labeled levels or `.RateScale(...)` with a count such as `5` (which creates numbered levels `"1"` through `"5"`). The returned `ai.ScoreAnswer` exposes `Score` (the probability-weighted position along your ordered levels), `Normalized()` (scaled into `0.0..1.0`), `TopLevel()`, `TopLabel()`, and `MeetsNormalized(threshold)`: -->
順序付きの尺度で入力を採点するには、ラベル付きのレベルを指定して`.Rate(...)`を呼び出すか、`5`のような数を指定して`.RateScale(...)`を呼び出します。後者は`"1"`から`"5"`までの番号付きレベルを作成します。返される`ai.ScoreAnswer`では、`Score`（順序付きレベル上の確率で重み付けされた位置）、`Normalized()`（`0.0..1.0`にスケーリングされた値）、`TopLevel()`、`TopLabel()`、`MeetsNormalized(threshold)`を利用できます。

```go
clarity, err := ai.Classify(draft.Body).
	Rate("How clear are the instructions?", "Unclear", "Adequate", "Crystal clear").
	Run(r)
if err != nil {
	return web.Fail(err)
}

// clarity.Result.Score        -> 1.24 (probability-weighted position across levels 0..2)
// clarity.Result.TopLevel()   -> 1, true
// clarity.Result.TopLabel()   -> "Adequate", true
// clarity.Result.Normalized() -> 0.62

if !clarity.Result.MeetsNormalized(0.7) {
	// Flag the draft for editing...
}
```

<a name="asking-multiple-questions"></a>
<!-- ### Asking multiple questions -->
### Asking multiple questions

<!-- When you want to evaluate several criteria against the same input in one request, chain `.Boolean`, `.Choice`, and `.Score` questions on `ai.Classify`. All questions are evaluated together and returned in `*ai.ClassificationResponse[ai.ClassificationAnswers]`, where `.Boolean(key)`, `.Choice(key)`, and `.Score(key)` return the same `BooleanAnswer`, `ChoiceAnswer`, and `ScoreAnswer` types: -->
同じ入力に対して複数の基準を1回のリクエストで評価するには、`ai.Classify`で`.Boolean`、`.Choice`、`.Score`の質問をチェーンします。すべての質問はまとめて評価され、`*ai.ClassificationResponse[ai.ClassificationAnswers]`で返されます。その`.Boolean(key)`、`.Choice(key)`、`.Score(key)`は、それぞれ同じ`BooleanAnswer`、`ChoiceAnswer`、`ScoreAnswer`型を返します。

```go
res, err := ai.Classify(ticket.Body).
	Boolean("is_urgent", "Does this message convey urgency?").
	Choice(
		"department",
		"Which team should handle this?",
		ai.Option("billing", "Payments, invoicing, and refunds"),
		ai.Option("shipping", "Damaged, missing, or delayed deliveries"),
		ai.Option("technical", "Bugs, outages, and API errors"),
	).
	Score(
		"frustration",
		"How frustrated is the customer?",
		"Calm, stating facts",
		"Frustrated but civil",
		"Very angry",
	).
	Run(r)
if err != nil {
	return web.Fail(err)
}

urgent, err := res.Boolean("is_urgent")
if err == nil && urgent.IsTrueAbove(0.8) {
	// Escalate immediately...
}

department, err := res.Choice("department")
frustration, err := res.Score("frustration")
```

<!-- If your choice options do not need descriptions, use `.ChoiceKeys(...)`, and use `.ScoreScale(key, question, 5)` to create numbered levels (`"1"` through `"5"`): -->
選択肢に説明が不要な場合は`.ChoiceKeys(...)`を使用し、番号付きレベル（`"1"`から`"5"`まで）を作成するには`.ScoreScale(key, question, 5)`を使用します。

```go
res, err := ai.Classify(draft.Body).
	ChoiceKeys("format", "What kind of article is this?", "tutorial", "announcement", "opinion").
	ScoreScale("actionability", "How actionable are the steps?", 5).
	Run(r)
```

<!-- If you build questions dynamically from a database or configuration, pass `ai.Question` values constructed with `ai.BooleanQuestion`, `ai.ChoiceQuestion`, and `ai.ScoreQuestion` to `.Questions(...)`. -->
データベースや設定から質問を動的に構築する場合は、`ai.BooleanQuestion`、`ai.ChoiceQuestion`、`ai.ScoreQuestion`で構築した`ai.Question`値を`.Questions(...)`に渡します。

<a name="typed-classification-structs"></a>
<!-- ### Typed classification structs -->
### Typed classification structs

<!-- When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Define a struct with `ask:"..."` and `ai:"..."` tags and call `ai.ClassifyAs[T]`: -->
複数のハンドラやジョブにわたって同じドメインオブジェクトを分類する場合、文字列キーを手動で検索するとタイプミスが生じる可能性があります。`ask:"..."`タグと`ai:"..."`タグを持つ構造体を定義し、`ai.ClassifyAs[T]`を呼び出します。

```go
type TicketTriage struct {
	IsUrgent    bool            `json:"is_urgent" ask:"Does this message convey urgency?" ai:"threshold=0.8"`
	Department  ai.ChoiceAnswer `json:"department" ask:"Which team should handle this ticket?" ai:"options=billing|shipping|technical_support"`
	Frustration ai.ScoreAnswer  `json:"frustration" ask:"How frustrated is the customer?" ai:"levels=Calm|Frustrated|Very angry"`
}

triage, err := ai.ClassifyAs[TicketTriage](ticket.Body).Run(r)
if err != nil {
	return web.Fail(err)
}

switch triage.Result.Department.Choice {
case "shipping":
	if triage.Result.IsUrgent {
		// Page the fulfillment team...
	}
case "billing":
	// Route to billing...
default:
	// Add to the standard queue...
}
```

<!-- Struct fields support `bool` or `ai.BooleanAnswer` (with optional `threshold=0.8`), `string` or `ai.ChoiceAnswer` (with `options=a|b|c`), and `float64` or `ai.ScoreAnswer` (with `levels=Low|Medium|High` or `scale=5`). -->
構造体のフィールドは、`bool`または`ai.BooleanAnswer`（オプションで`threshold=0.8`を指定可能）、`string`または`ai.ChoiceAnswer`（`options=a|b|c`を指定）、および`float64`または`ai.ScoreAnswer`（`levels=Low|Medium|High`または`scale=5`を指定）をサポートします。

<a name="multimodal-and-structured-inputs"></a>
<!-- ### Multimodal and structured inputs -->
### Multimodal and structured inputs

<!-- Classification models can evaluate structured JSON records and media attachments alongside plain text. Call `ai.ClassifyJSON(value)` for a structured record, or chain `.Context(value)` and `.Attach(...)` onto `ai.Classify` (or start directly from a file upload with `ai.ClassifyUpload`): -->
分類モデルは、プレーンテキストとともに構造化された JSON レコードやメディアの添付ファイルを評価できます。構造化レコードには `ai.ClassifyJSON(value)` を呼び出すか、`ai.Classify` に `.Context(value)` と `.Attach(...)` をチェーンしてください（または `ai.ClassifyUpload` を使ってファイルアップロードから直接開始できます）。

```go
review, err := ai.Classify(listing.Description).
	Context(map[string]any{
		"price":           listing.Price,
		"seller_verified": seller.Verified,
	}).
	Attach(ai.FromStorage(listing.PhotoPath)).
	Boolean("matches_photo", "Does the photo match the item description?").
	Boolean("policy_violation", "Does the listing violate marketplace rules?").
	Run(r)
```

<!-- Cloudflare Clef 2 and TypeSafe Jev accept up to 32 image attachments per request. Clef 2 accepts PNG, JPEG, and WebP images and needs text or structured data alongside them. Google Gemini's decision models accept images, audio, video, and PDF attachments. -->
Cloudflare Clef 2 と TypeSafe Jev は、リクエストごとに最大 32 件の画像添付ファイルを受け付けます。Clef 2 は PNG、JPEG、WebP 画像を受け付け、画像とともにテキストまたは構造化データが必要です。Google Gemini の判定モデルは、画像、音声、動画、PDF の添付ファイルを受け付けます。

<a name="classification-providers-and-failover"></a>
<!-- ### Classification providers and failover -->
### Classification providers and failover

<!-- Override the provider or model on any classification call with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is rate-limited or unavailable: -->
任意の分類呼び出しで `.Provider(...)` と `.Model(...)` を使ってプロバイダまたはモデルをオーバーライドできます。また、`.Failover(...)` を呼び出すと、プロバイダがレート制限を受けている場合や利用できない場合に自動的にフォールバックします。

```go
res, err := ai.Classify(ticket.Body).
	Decide("Is this an active outage?").
	Failover(ai.Provider("laravel-cloud"), ai.Provider("gemini")).
	Timeout(5 * time.Second).
	Run(r)

direct, err := ai.Classify(ticket.Body).
	Decide("Is this an active outage?").
	Provider(ai.TypeSafe(user.TypeSafeKey)).
	Run(r)
```

<a name="events-and-tracing"></a>
<!-- ## Events and tracing -->
## Events and tracing

<!-- Laravel dispatches typed [events](events.md) across every AI call so you can log usage, bill customers, or alert on provider failovers without cluttering agent definitions: -->
Laravel はすべての AI 呼び出しで型付きの [events](events.md) をディスパッチするため、エージェントの定義を煩雑にすることなく、使用量のログ記録、顧客への請求、プロバイダのフェイルオーバー時のアラートを行えます。

<!--
- `ai.Prompting`, `ai.Prompted`, and `ai.PromptFailed` fire around each agent or prompt run with `Agent`, `Provider`, `Model`, `Usage`, `Steps`, stop reason or `Err`, and `Duration`.
- `ai.StepStarting` and `ai.StepFinished` fire around every model step.
- `ai.ToolCalling`, `ai.ToolCalled`, and `ai.ToolFailed` fire around every local tool execution, carrying `Tool`, `CallID`, and `Duration` (plus `Err` on failure).
- `ai.ProviderFailed` fires whenever a provider attempt errors, including before failing over to a backup provider.
- `ai.ApprovalRequested` fires when a turn pauses awaiting human tool approval.
- `ai.GeneratingImage`, `ai.ImageGenerated`, and `ai.ImageFailed` fire around image generation, carrying `Provider`, `Model`, `ImageCount`, and `Usage` (`ImageUsage`).
- `ai.GeneratingAudio`, `ai.AudioGenerated`, and `ai.AudioFailed` fire around audio generation, carrying `Provider`, `Model`, `MimeType`, `ByteLen`, and `Usage`.
- `ai.GeneratingTranscription`, `ai.TranscriptionGenerated`, and `ai.TranscriptionFailed` fire around transcription, carrying `Provider`, `Model`, `SegmentCount`, and `Usage` (`TranscriptionUsage`).
- `ai.GeneratingEmbeddings`, `ai.EmbeddingsGenerated`, and `ai.EmbeddingsFailed` fire around embedding generation, carrying `InputCount`, `Dimensions`, `Usage`, `CacheHits`, and `CacheMisses`.
- `ai.Classifying`, `ai.Classified`, and `ai.ClassificationFailed` fire around classification, carrying `Provider`, `Model`, `QuestionCount`, and `Usage`.
-->
- `ai.Prompting`、`ai.Prompted`、`ai.PromptFailed` は、エージェントまたはプロンプトの各実行前後に発火し、`Agent`、`Provider`、`Model`、`Usage`、`Steps`、停止理由または `Err`、および `Duration` を含みます。
- `ai.StepStarting` と `ai.StepFinished` は、モデルの各ステップの前後に発火します。
- `ai.ToolCalling`、`ai.ToolCalled`、`ai.ToolFailed` は、ローカルツールの各実行前後に発火し、`Tool`、`CallID`、`Duration` を含みます（失敗時には `Err` も含みます）。
- `ai.ProviderFailed` は、バックアッププロバイダへのフェイルオーバー前を含め、プロバイダの試行でエラーが発生するたびに発火します。
- `ai.ApprovalRequested` は、ツールに対する人間の承認を待つためにターンが一時停止すると発火します。
- `ai.GeneratingImage`、`ai.ImageGenerated`、`ai.ImageFailed` は画像生成の前後に発火し、`Provider`、`Model`、`ImageCount`、`Usage`（`ImageUsage`）を含みます。
- `ai.GeneratingAudio`、`ai.AudioGenerated`、`ai.AudioFailed` は音声生成の前後に発火し、`Provider`、`Model`、`MimeType`、`ByteLen`、`Usage` を含みます。
- `ai.GeneratingTranscription`、`ai.TranscriptionGenerated`、`ai.TranscriptionFailed` は文字起こしの前後に発火し、`Provider`、`Model`、`SegmentCount`、`Usage`（`TranscriptionUsage`）を含みます。
- `ai.GeneratingEmbeddings`、`ai.EmbeddingsGenerated`、`ai.EmbeddingsFailed` は埋め込み生成の前後に発火し、`InputCount`、`Dimensions`、`Usage`、`CacheHits`、`CacheMisses` を含みます。
- `ai.Classifying`、`ai.Classified`、`ai.ClassificationFailed` は分類の前後に発火し、`Provider`、`Model`、`QuestionCount`、`Usage` を含みます。

<!-- When OpenTelemetry [tracing](tracing.md) is enabled, Laravel creates `ai.agent.run`, `ai.step`, `ai.tool.execute`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify` spans tagged with `gen_ai.*` attributes while keeping prompt contents and raw error bodies out of span attributes. -->
OpenTelemetry の [tracing](tracing.md) が有効な場合、Laravel は `gen_ai.*` 属性をタグ付けした `ai.agent.run`、`ai.step`、`ai.tool.execute`、`laravel.ai.image`、`laravel.ai.audio`、`laravel.ai.transcribe`、`ai.embed`、`laravel.ai.classify` のスパンを作成します。プロンプトの内容と生のエラーボディはスパンの属性に含めません。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Install AI fakes on any `laraveltest.Client` using the `aitest` package to test prompts, agents, tools, structured outputs, approvals, streaming, images, audio, transcriptions, embeddings, classification, and failover without making real network calls. -->
`aitest` パッケージを使って任意の `laraveltest.Client` に AI のフェイクをインストールすると、実際のネットワーク呼び出しを行わずに、プロンプト、エージェント、ツール、構造化出力、承認、ストリーミング、画像、音声、文字起こし、埋め込み、分類、フェイルオーバーをテストできます。

<a name="testing-agents"></a>
<!-- ### Testing agents -->
### Testing agents

<!-- Queue scripted replies with `fake.Respond(...)`, call `fake.PreventStrayPrompts()` so unexpected model requests fail loudly, and assert on what was sent (`AssertPromptedCount` counts individual model steps, so a run that calls a tool once and then answers counts as 2): -->
`fake.Respond(...)` で用意した応答をキューに追加し、想定外のモデルリクエストが明確に失敗するように `fake.PreventStrayPrompts()` を呼び出して、送信内容をアサートします（`AssertPromptedCount` はモデルの各ステップを数えるため、ツールを一度呼び出してから応答する実行は 2 と数えられます）。

```go
func TestTicketSummary(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.New(client).PreventStrayPrompts()

	fake.Respond(aitest.Text("Customer requested a billing receipt."))

	client.PostJSON("/tickets/42/summarize", map[string]any{
		"body": "Could you resend my invoice from March?",
	}).AssertOK().AssertJSON(map[string]any{
		"summary": "Customer requested a billing receipt.",
	})

	fake.AssertPromptedCount(1)
	fake.AssertPromptedText("resend my invoice")
}
```

<!-- For custom assertions, pass a predicate to `fake.AssertPrompted(fn)` or `fake.AssertNotPrompted(fn)`. Each callback receives an `aitest.RecordedRequest` exposing `Agent`, `Provider`, `Request`, and `LastUserText()`. You can also verify that no prompts ran at all with `fake.AssertNothingPrompted()`. -->
カスタムアサーションには、`fake.AssertPrompted(fn)`または`fake.AssertNotPrompted(fn)`に述語を渡します。各コールバックは、`Agent`、`Provider`、`Request`、`LastUserText()`を公開する`aitest.RecordedRequest`を受け取ります。また、`fake.AssertNothingPrompted()`を使用して、プロンプトが一切実行されなかったことを確認できます。

<!-- For structured-output agents, pass a Go struct to `aitest.Structured(value)`: -->
構造化出力エージェントの場合は、`aitest.Structured(value)`にGoの構造体を渡します。

```go
fake.Respond(aitest.Structured(TicketTriage{
	Category: "billing",
	Priority: 2,
	Summary:  "Customer requested a duplicate invoice copy.",
	Tags:     []string{"invoice"},
}))
```

<a name="scripting-multi-step-tool-runs"></a>
<!-- #### Scripting multi-step tool runs -->
#### Scripting multi-step tool runs

<!-- Queue tool-call steps with `aitest.Call(toolName, args)` followed by the model's final answer. Your real Go tool handlers execute during the test, including database queries and approval checks: -->
`aitest.Call(toolName, args)`を使用してツール呼び出しのステップをキューに追加し、その後にモデルの最終回答を追加します。テスト中は、データベースクエリや承認チェックを含め、実際のGoツールハンドラが実行されます。

```go
fake.Respond(
	aitest.Call("lookup_order", map[string]any{"order_id": "ord_1042"}),
	aitest.Text("Order ord_1042 shipped yesterday."),
)

res, err := agents.OrderAgent.Prompt("Where is ord_1042?").Run(client.Context())
fake.AssertToolCalled("lookup_order")
```

<!-- Use `fake.AssertAgentToolCalled("order-agent", "lookup_order")` to scope the assertion to one agent, and `aitest.Reply{}.CallWithID("call_1", "issue_refund", args)` when you want deterministic call IDs for testing approval resumption. -->
アサーションの対象を1つのエージェントに限定するには`fake.AssertAgentToolCalled("order-agent", "lookup_order")`を使用し、承認後の再開をテストするために固定の呼び出しIDが必要な場合は`aitest.Reply{}.CallWithID("call_1", "issue_refund", args)`を使用します。

<a name="faking-specific-agents-and-providers"></a>
<!-- #### Faking specific agents and providers -->
#### Faking specific agents and providers

<!-- Scope scripted replies to a specific agent with `aitest.ForAgent(fake, agent, replies...)` or `fake.For("agent-name", replies...)`. To test provider failover, script per-provider responses with `fake.ForProvider(name, replies...)` and error helpers (`aitest.RateLimited()`, `aitest.Overloaded()`, `aitest.InsufficientCredits()`, or `aitest.Fail(err)`): -->
`aitest.ForAgent(fake, agent, replies...)`または`fake.For("agent-name", replies...)`を使用して、スクリプト化された応答の対象を特定のエージェントに限定します。プロバイダのフェイルオーバーをテストするには、`fake.ForProvider(name, replies...)`とエラーヘルパ（`aitest.RateLimited()`、`aitest.Overloaded()`、`aitest.InsufficientCredits()`、または`aitest.Fail(err)`）を使用してプロバイダごとの応答をスクリプト化します。

```go
fake.ForProvider("anthropic", aitest.RateLimited())
fake.ForProvider("openai", aitest.Text("Answered by fallback provider."))

res, err := ai.Prompt("Hello").
	Failover(ai.Provider("anthropic"), ai.Provider("openai")).
	Run(client.Context())
```

<!-- To compute replies dynamically from the incoming request, register a callback with `fake.RespondFunc`: -->
受信したリクエストから応答を動的に生成するには、`fake.RespondFunc`でコールバックを登録します。

```go
fake.RespondFunc(func(req aitest.RecordedRequest) (aitest.Reply, error) {
	if strings.Contains(req.LastUserText(), "refund") {
		return aitest.Text("Please contact billing for refunds."), nil
	}
	return aitest.Text("How can I help?"), nil
})
```

<a name="testing-images"></a>
<!-- ### Testing images -->
### Testing images

<!-- Call `aitest.FakeImages(client)` to intercept `ai.Image` calls in your tests. By default, every call returns a valid 1x1 PNG image so handlers that store or forward the bytes continue to work without hitting a live provider: -->
`aitest.FakeImages(client)`を呼び出すと、テスト内の`ai.Image`呼び出しをインターセプトできます。デフォルトでは、すべての呼び出しが有効な1x1 PNG画像を返すため、バイト列を保存または転送するハンドラは、実際のプロバイダにアクセスせずに動作し続けます。

```go
func TestPostCoverGeneration(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeImages(client)

	client.PostJSON("/posts/42/cover", map[string]any{
		"prompt": "A sunrise over coastal cliffs",
	}).AssertOK()

	fake.AssertGenerated(func(req aitest.RecordedImage) bool {
		return req.Contains("sunrise") && req.IsLandscape()
	})
	fake.AssertGeneratedTimes(1)
	fake.AssertNotGenerated(func(req aitest.RecordedImage) bool {
		return req.Contains("night")
	})
}
```

<!-- The callback passed to `AssertGenerated` receives an `aitest.RecordedImage`, exposing `Prompt`, `Size`, `Quality`, `Attachments`, `Mask`, `Provider`, and `Model`, along with `Contains(...)`, `IsSquare()`, `IsLandscape()`, and `IsPortrait()`. -->
`AssertGenerated`に渡されるコールバックは、`Prompt`、`Size`、`Quality`、`Attachments`、`Mask`、`Provider`、`Model`に加え、`Contains(...)`、`IsSquare()`、`IsLandscape()`、`IsPortrait()`を公開する`aitest.RecordedImage`を受け取ります。

<!-- When a test needs specific image bytes or wants to reject any unscripted call (disabling the default 1x1 PNG reply), queue replies with `.Respond(bytes)`, `.RespondImages(...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
テストで特定の画像バイト列が必要な場合や、事前に設定されていない呼び出しをすべて拒否する場合は（デフォルトの1x1 PNG応答を無効にして）、`.Respond(bytes)`、`.RespondImages(...)`、または`.RespondFunc(...)`で応答をキューに入れ、`.PreventStray()`をチェーンします:

```go
fake := aitest.FakeImages(client).
	Respond([]byte("fake-png-bytes")).
	PreventStray()
```

<!-- You can also assert that no images were generated with `fake.AssertNothingGenerated()`. -->
`fake.AssertNothingGenerated()`を使用して、画像が生成されなかったことをアサートすることもできます。

<a name="testing-audio"></a>
<!-- ### Testing audio -->
### Testing audio

<!-- Call `aitest.FakeAudio(client)` to intercept `ai.Audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider: -->
`aitest.FakeAudio(client)`を呼び出すと、テスト内の`ai.Audio`の呼び出しをインターセプトできます。デフォルトでは、すべての呼び出しでプレースホルダの`audio/mpeg`バイト列が返されるため、音声を保存または返すハンドラは実際のプロバイダに接続せずに動作します:

```go
func TestArticleNarration(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeAudio(client)

	client.PostJSON("/articles/7/narrate", map[string]any{
		"voice": "female",
	}).AssertOK()

	fake.AssertGenerated(func(req aitest.RecordedAudio) bool {
		return req.Contains("Laravel") && req.IsFemale()
	})
	fake.AssertGeneratedTimes(1)
}
```

<!-- The callback passed to `AssertGenerated` receives an `aitest.RecordedAudio`, exposing `Text`, `Voice`, `Instructions`, `Provider`, and `Model`, along with `Contains(...)`, `IsFemale()`, and `IsMale()`. -->
`AssertGenerated`に渡されるコールバックは`aitest.RecordedAudio`を受け取り、`Text`、`Voice`、`Instructions`、`Provider`、`Model`に加えて、`Contains(...)`、`IsFemale()`、`IsMale()`を利用できます。

<!-- When a test needs specific audio bytes or wants to reject any unscripted call (disabling the default placeholder reply), queue replies with `.Respond(bytes)`, `.RespondWithMime(bytes, mime)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
テストで特定の音声バイト列が必要な場合や、事前に設定されていない呼び出しをすべて拒否する場合は（デフォルトのプレースホルダ応答を無効にして）、`.Respond(bytes)`、`.RespondWithMime(bytes, mime)`、または`.RespondFunc(...)`で応答をキューに入れ、`.PreventStray()`をチェーンします:

```go
fake := aitest.FakeAudio(client).
	Respond([]byte("fake-mp3-bytes")).
	PreventStray()
```

<!-- You can also assert that no audio was generated with `fake.AssertNothingGenerated()`, or check that no call matched a predicate with `fake.AssertNotGenerated(...)`. -->
`fake.AssertNothingGenerated()`を使用して音声が生成されなかったことをアサートしたり、`fake.AssertNotGenerated(...)`を使用して述語に一致する呼び出しがなかったことを確認したりすることもできます。

<a name="testing-transcriptions"></a>
<!-- ### Testing transcriptions -->
### Testing transcriptions

<!-- Call `aitest.FakeTranscriptions(client)` to intercept `ai.Transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider: -->
`aitest.FakeTranscriptions(client)`を呼び出すと、テスト内の`ai.Transcribe`の呼び出しをインターセプトできます。デフォルトでは、すべての呼び出しでプレースホルダの文字起こしテキストが返されるため、テストが実際のプロバイダに接続することはありません:

```go
func TestVoiceNoteTranscription(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeTranscriptions(client)

	client.Upload("/voice-notes", nil, webtest.File{
		Field:   "recording",
		Name:    "note.wav",
		Content: []byte("RIFF....WAVE"),
	}).AssertCreated()

	fake.AssertGenerated(func(req aitest.RecordedTranscription) bool {
		return req.Language == "en" && req.IsDiarized()
	})
	fake.AssertGeneratedTimes(1)
}
```

<!-- The callback passed to `AssertGenerated` receives an `aitest.RecordedTranscription`, exposing `Audio`, `Language`, `Diarized` (or `IsDiarized()`), `Provider`, and `Model`. -->
`AssertGenerated`に渡されるコールバックは`aitest.RecordedTranscription`を受け取り、`Audio`、`Language`、`Diarized`（または`IsDiarized()`）、`Provider`、`Model`を利用できます。

<!-- When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.Respond(text)`, `.RespondSegments(text, segments...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
テストで特定の文字起こしテキスト、明示的な話者セグメント、または厳密な呼び出しの照合が必要な場合は、`.Respond(text)`、`.RespondSegments(text, segments...)`、または`.RespondFunc(...)`を使用し、`.PreventStray()`をチェーンします。

```go
fake := aitest.FakeTranscriptions(client).
	RespondSegments(
		"Ship the release tomorrow.",
		ai.TranscriptionSegment{
			Text:         "Ship the release tomorrow.",
			Speaker:      "Speaker 1",
			StartSeconds: 0.0,
			EndSeconds:   2.4,
		},
	).
	PreventStray()
```

<!-- You can also assert that no transcriptions ran with `fake.AssertNothingGenerated()`, or verify no call matched a condition with `fake.AssertNotGenerated(...)`. -->
`fake.AssertNothingGenerated()`を使用して文字起こしが実行されなかったことをアサートしたり、`fake.AssertNotGenerated(...)`を使用して条件に一致する呼び出しがなかったことを検証したりすることもできます。

<a name="testing-embeddings"></a>
<!-- ### Testing embeddings -->
### Testing embeddings

<!-- Call `aitest.FakeEmbeddings(client)` to intercept `ai.Embed`, `ai.Embeddings`, and vector similarity queries in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache so your tests never reach a live provider: -->
`aitest.FakeEmbeddings(client)`を呼び出すと、テスト内の`ai.Embed`、`ai.Embeddings`、ベクトル類似度クエリをインターセプトします。フェイクは要求された次元数に一致する決定的なベクトルを返し、独自のインメモリキャッシュを使用するため、テストが実際のプロバイダに到達することはありません。

```go
func TestPublishingArticleGeneratesEmbedding(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeEmbeddings(client)

	client.PostJSON("/articles", map[string]any{
		"title":   "Napa Valley Guide",
		"content": "Napa Valley has great wine.",
	}).AssertCreated()

	fake.AssertGenerated(func(req aitest.RecordedEmbedding) bool {
		return req.Contains("Napa Valley") && req.Dimensions == 1536
	})
	fake.AssertGeneratedTimes(1)
	fake.AssertNotGenerated(func(req aitest.RecordedEmbedding) bool {
		return req.Contains("Other")
	})
}
```

<!-- The callback passed to `AssertGenerated` receives an `aitest.RecordedEmbedding`, exposing `Inputs`, `Dimensions`, `Purpose`, `Provider`, and `Model`, along with `Contains(...)` and `Texts()`. You can also generate deterministic unit vectors for seeding database rows with `aitest.FakeEmbedding(1536)` or `aitest.FakeEmbeddingFor("doc-1", 1536)`, and assert that no embeddings were generated with `fake.AssertNothingGenerated()`. -->
`AssertGenerated`に渡されるコールバックは`aitest.RecordedEmbedding`を受け取り、`Inputs`、`Dimensions`、`Purpose`、`Provider`、`Model`のほか、`Contains(...)`と`Texts()`を利用できます。また、`aitest.FakeEmbedding(1536)`または`aitest.FakeEmbeddingFor("doc-1", 1536)`を使用してデータベース行のシード用に決定的な単位ベクトルを生成したり、`fake.AssertNothingGenerated()`を使用して埋め込みが生成されなかったことをアサートしたりすることもできます。

<a name="testing-classification"></a>
<!-- ### Testing classification -->
### Testing classification

<!-- Call `aitest.FakeClassification(client)` to intercept classification calls in your tests. For single-question calls (`Decide`, `Choose`, and `ChooseFrom`), pass a `bool`, a `float64` probability, or a choice key (`"shipping"`) directly to `.Respond(...)`: -->
`aitest.FakeClassification(client)`を呼び出すと、テスト内の分類呼び出しをインターセプトします。単一の質問に対する呼び出し（`Decide`、`Choose`、`ChooseFrom`）では、`bool`、`float64`の確率、または選択肢のキー（`"shipping"`）を`.Respond(...)`に直接渡します。

```go
func TestSpamCommentsAreHeldForModeration(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeClassification(client).Respond(true)

	client.PostJSON("/comments", map[string]any{
		"body": "Free crypto giveaway, click now!",
	}).AssertCreated()

	fake.AssertClassified(func(req aitest.RecordedClassification) bool {
		return req.Contains("Free crypto")
	})
	fake.AssertClassifiedTimes(1)
}
```

<!-- You may also compute single-question replies dynamically in `.RespondFunc(...)`, returning any of those shorthand values: -->
`.RespondFunc(...)`で単一の質問に対する応答を動的に計算し、これらの簡略値のいずれかを返すこともできます。

```go
fake := aitest.FakeClassification(client).RespondFunc(func(req aitest.RecordedClassification) (any, error) {
	return req.Contains("Free crypto"), nil
})
```

<!-- The callback passed to `AssertClassified` receives an `aitest.RecordedClassification`, exposing `Input`, `Questions` (each an `ai.Question` whose prompt text is on `Instructions`), `Provider`, and `Model`, along with `Contains(...)`, `HasQuestion(...)`, and `Question(...)`. Single-question calls use the keys `"decision"` (`Decide`), `"choice"` (`Choose` and `ChooseFrom`), and `"score"` (`Rate` and `RateScale`). -->
`AssertClassified`に渡されるコールバックは`aitest.RecordedClassification`を受け取り、`Input`、`Questions`（それぞれ`ai.Question`で、プロンプトのテキストは`Instructions`にあります）、`Provider`、`Model`のほか、`Contains(...)`、`HasQuestion(...)`、`Question(...)`を利用できます。単一の質問に対する呼び出しでは、キー`"decision"`（`Decide`）、`"choice"`（`Choose`と`ChooseFrom`）、`"score"`（`Rate`と`RateScale`）を使用します。

<!-- When a call asks multiple questions (or uses `ai.ClassifyAs[T]`), chain `.Boolean(...)`, `.Choice(...)`, `.ChoiceProbabilities(...)`, and `.Score(...)` on `aitest.NewClassificationReply()` (or `.Decide(...)`, `.Choose(...)`, and `.Rate(...)` for single-question replies), and reject unexpected calls with `.PreventStray()`: -->
呼び出しが複数の質問を行う場合（または`ai.ClassifyAs[T]`を使用する場合）は、`aitest.NewClassificationReply()`に`.Boolean(...)`、`.Choice(...)`、`.ChoiceProbabilities(...)`、`.Score(...)`をチェーンし（単一の質問に対する応答では`.Decide(...)`、`.Choose(...)`、`.Rate(...)`）、`.PreventStray()`で予期しない呼び出しを拒否します。

```go
func TestUrgentTicketsAreEscalated(t *testing.T) {
	client := laraveltest.New(t, bootstrap.Options())
	fake := aitest.FakeClassification(client).
		Respond(
			aitest.NewClassificationReply().
				Boolean("is_urgent", 0.94).
				Choice("department", "shipping", 0.91).
				Score("frustration", 1.85, 0.05, 0.10, 0.85),
		).
		PreventStray()

	client.PostJSON("/tickets", map[string]any{
		"body": "My order arrived shattered and I need a replacement today.",
	}).AssertCreated()

	fake.AssertClassified(func(req aitest.RecordedClassification) bool {
		return req.Contains("shattered") && req.HasQuestion("is_urgent")
	})
	fake.AssertClassifiedTimes(1)
}
```

<!-- Without scripted replies, the fake returns neutral defaults matching each question's type, and you can assert that no classification calls ran with `fake.AssertNothingClassified()`. -->
スクリプト化された返信がない場合、フェイクは各質問の型に一致する中立的なデフォルト値を返します。また、`fake.AssertNothingClassified()`を使用して分類の呼び出しが実行されなかったことをアサートできます。
