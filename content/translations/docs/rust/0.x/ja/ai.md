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
    - [Prompt caching](#prompt-caching)
- [Streaming](#streaming)
    - [HTTP streams](#http-streams)
    - [Consuming streams in Rust](#consuming-streams-in-rust)
    - [Broadcasting streams](#broadcasting-streams)
- [Storing conversations](#conversations)
- [Structured output](#structured-output)
- [Tools](#tools)
    - [Defining tools](#defining-tools)
    - [Concurrency and errors](#concurrency-and-errors)
    - [Sub-agents](#sub-agents)
    - [Dynamic and provider tools](#dynamic-and-provider-tools)
    - [Tool choice and repair](#tool-choice-and-repair)
- [Controlling the step loop](#controlling-the-step-loop)
    - [Preparing steps and stop conditions](#preparing-steps-and-stop-conditions)
    - [Pruning messages](#pruning-messages)
    - [Step middleware](#step-middleware)
- [Tool approvals](#tool-approvals)
    - [Requiring approval](#requiring-approval)
    - [Inspecting and resuming approvals](#resuming-after-approval)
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
    - [Testing images](#testing-images)
    - [Testing audio](#testing-audio)
    - [Testing transcriptions](#testing-transcriptions)
    - [Testing embeddings](#testing-embeddings)
    - [Testing classification](#testing-classification)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- The Laravel Rust AI SDK provides a unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, and Laravel Cloud. With the AI SDK, you can build multi-step agents with tools and structured output, stream responses to the browser, generate images, synthesize and transcribe audio, create vector embeddings, and classify content using one consistent interface. -->
Laravel Rust AI SDKは、OpenAI、Anthropic、Google Gemini、ElevenLabs、xAI、Laravel CloudなどのAIプロバイダとやり取りするための、統一された表現力豊かなAPIを提供します。AI SDKを使うと、一貫した単一のインターフェースで、ツールと構造化出力を備えた複数ステップのエージェントの構築、ブラウザへのレスポンスのストリーミング、画像の生成、音声の合成と文字起こし、ベクトル埋め込みの作成、コンテンツの分類ができます。

<!-- For example, a customer support application can define an agent with instructions and tools, then prompt it anywhere in your application: -->
例えば、カスタマーサポートアプリケーションでは、指示とツールを備えたエージェントを定義し、アプリケーション内のどこからでもプロンプトを送信できます。

```rust
use laravel::ai;

#[ai::agent(
    model = "claude-sonnet-5-5",
    instructions = "You are a concise customer support assistant.",
    tools = [lookup_order],
)]
pub struct SupportAgent;

#[ai::tool]
async fn lookup_order(order_id: u64) -> laravel::Result<String> {
    // Load the order from your database...
    Ok(format!("Order #{order_id} is out for delivery."))
}
```

<!-- Prompt the agent and inspect the returned `Response<T>` for its output, token usage, and step history: -->
エージェントにプロンプトを送信し、返された`Response<T>`で出力、トークン使用量、ステップ履歴を確認します。

```rust
use laravel::ai::Agent;

use crate::ai::agents::SupportAgent;

let response = SupportAgent.prompt("Where is order #42?").await?;

// response.output               -> "Order #42 is out for delivery."
// response.usage.total_tokens() -> total tokens used across all steps
// response.steps.len()          -> number of model steps taken
```

<!-- You can also return a `Response<T>` directly from a route handler, or call `.stream()` to stream server-sent events to the browser. -->
ルートハンドラから`Response<T>`を直接返すことも、`.stream()`を呼び出してサーバー送信イベントをブラウザにストリーミングすることもできます。

<!-- When the model calls `lookup_order`, Laravel validates the arguments, runs the function, feeds the tool's output back to the model, and continues until the model finishes answering. You may keep your agents under `src/ai/agents/` and their shared tools under `src/ai/tools/`, or colocate a tool next to the agent that uses it. -->
モデルが`lookup_order`を呼び出すと、Laravelは引数をバリデーションし、関数を実行して、ツールの出力をモデルに返します。この処理はモデルが回答を完了するまで続きます。エージェントを`src/ai/agents/`の下に、共有ツールを`src/ai/tools/`の下に配置することも、ツールをそれを使用するエージェントの隣に配置することもできます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- To use the AI SDK, enable Laravel's `ai` Cargo feature: -->
AI SDKを使用するには、Laravelの`ai` Cargo機能を有効にします。

```shell
cargo add laravel-rust --features ai
```

<!-- Laravel reads provider settings from your `.env` file. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`): -->
Laravelは`.env`ファイルからプロバイダの設定を読み込みます。`AI_PROVIDER`を設定して、デフォルトのテキストプロバイダ（`laravel-cloud`、`anthropic`、`openai`、`gemini`、`xai`、`ollama`、または設定で登録したカスタム名）を選択します。埋め込み（`AI_EMBEDDINGS_PROVIDER`）、分類（`AI_CLASSIFICATION_PROVIDER`）、画像生成（`AI_IMAGES_PROVIDER`）、音声生成（`AI_AUDIO_PROVIDER`）、文字起こし（`AI_TRANSCRIPTION_PROVIDER`）には、それぞれ別のデフォルトプロバイダを選択することもできます:

```ini
AI_PROVIDER=laravel-cloud
AI_EMBEDDINGS_PROVIDER=laravel-cloud
AI_CLASSIFICATION_PROVIDER=laravel-cloud
AI_IMAGES_PROVIDER=gemini
AI_AUDIO_PROVIDER=openai
AI_TRANSCRIPTION_PROVIDER=openai
```

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- The [Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) lets your application call models across providers through a single managed gateway on [Laravel Cloud](https://laravel.com/cloud): -->
[Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway)を使用すると、アプリケーションは[Laravel Cloud](https://laravel.com/cloud)上の単一のマネージドゲートウェイを通じて、さまざまなプロバイダのモデルを呼び出せます。

<!--
- **One API key across providers:** Access models from Anthropic, OpenAI, Google, and more without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps:** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring:** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.
-->
- **プロバイダ間で共通のAPIキー:** アカウント、キー、請求サイクルを個別に管理することなく、Anthropic、OpenAI、Googleなどのモデルにアクセスできます。
- **残高と支出上限の一元管理:** 共通のクレジット残高を使用し、キーごとに月間支出上限を設定することで、AIやエージェントのコストが膨らむのを防ぎます。
- **環境への自動設定:** Laravel Cloudの環境にModel Gatewayリソースを追加すると、`LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY`が自動的に注入され、Cloudダッシュボードで使用状況を追跡できます。

<!-- Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`: -->
`laravel-cloud`はテキスト、埋め込み、分類のデフォルトプロバイダであるため、ローカル開発にはゲートウェイキーだけが必要です。CloudダッシュボードまたはCloud CLIでキーを発行し、`.env`に追加します:

```ini
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

<!-- Model IDs use a `provider/model` format, like `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other models through stateless Open Responses automatically. -->
モデルIDは、`anthropic/claude-sonnet-5-5`や`openai/gpt-6.2-sol`のように`provider/model`形式を使用します。Laravelは、ClaudeモデルをゲートウェイのAnthropic Messagesエンドポイントに、その他のモデルをステートレスなOpen Responsesに自動的にルーティングします。

<!-- Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`), and you can override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`). -->
リクエストはデフォルトで`https://gateway.laravel.cloud`に送信されます（`LARAVEL_CLOUD_MODEL_GATEWAY_URL`）。デフォルトモデルとティアモデルは、`LARAVEL_CLOUD_MODEL`、`LARAVEL_CLOUD_CHEAPEST_MODEL`、`LARAVEL_CLOUD_SMARTEST_MODEL`、`LARAVEL_CLOUD_EMBEDDING_MODEL`（デフォルトは`amazon/nova-2-multimodal-embeddings`）、`LARAVEL_CLOUD_CLASSIFICATION_MODEL`（デフォルトは`cloudflare/clef-2`）で上書きできます。

<a name="anthropic"></a>
<!-- ### Anthropic -->
### Anthropic

<!-- To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file. You can also configure the default model or tier models (`Model::Cheapest` and `Model::Smartest`) through environment variables: -->
AnthropicのMessages APIを使用するには、`.env`ファイルで`ANTHROPIC_API_KEY`を設定し、`AI_PROVIDER`を`anthropic`に切り替えます。デフォルトモデルやティアモデル（`Model::Cheapest`と`Model::Smartest`）も環境変数で設定できます:

```ini
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-api-key
ANTHROPIC_MODEL=claude-sonnet-5-5
```

<!-- Override the tier models with `ANTHROPIC_CHEAPEST_MODEL` and `ANTHROPIC_SMARTEST_MODEL`, or point at a custom endpoint with `ANTHROPIC_BASE_URL`. -->
`ANTHROPIC_CHEAPEST_MODEL`と`ANTHROPIC_SMARTEST_MODEL`でティアモデルを上書きするか、`ANTHROPIC_BASE_URL`でカスタムエンドポイントを指定します。

<a name="anthropic-beta-headers"></a>
<!-- #### Beta headers -->
#### Beta headers

<!-- Anthropic releases some features in beta first, enabled through an `anthropic-beta` HTTP header. To send a beta header (or any custom header) with your Anthropic requests, customize the `anthropic` provider in `src/app.rs`: -->
Anthropicは一部の機能を最初にベータ版としてリリースし、`anthropic-beta` HTTPヘッダで有効にします。Anthropicへのリクエストでベータヘッダ（または任意のカスタムヘッダ）を送信するには、`src/app.rs`で`anthropic`プロバイダをカスタマイズします:

```rust
use laravel::config::ai::{Ai, Anthropic};

.with_config(|config, env| {
    let mut ai = Ai::from_env(env);

    ai.add_provider(
        "anthropic",
        Anthropic::from_env(env)
            .header("anthropic-beta", "server-side-fallback-2026-07-01"),
    );

    config.set(ai);
})
```

<!-- To enable several beta features at once, list their names in one header, separated by commas. If you only want a beta header on certain prompts, register the configuration under its own provider name instead and select it with `.provider(...)`. -->
複数のベータ機能を一度に有効にするには、名前をカンマで区切って一つのヘッダに列挙します。特定のプロンプトにのみベータヘッダを付けたい場合は、代わりに設定を別のプロバイダ名で登録し、`.provider(...)`で選択します。

<!-- If a beta feature also expects its own field in the request body, pass it under `anthropic` with `provider_options`: -->
ベータ機能がリクエスト本文にも専用のフィールドを必要とする場合は、`provider_options`を使って`anthropic`の下に渡します:

```rust
use laravel::ai::{self, ProviderOptions};
use serde_json::json;

let options = ProviderOptions::new()
    .set("anthropic", "fallbacks", json!("default"));

let response = ai::prompt("What drives the vacancy loss in this deal?")
    .provider("anthropic")
    .provider_options(options)
    .await?;
```

<a name="openai"></a>
<!-- ### OpenAI -->
### OpenAI

<!-- To use OpenAI's Responses API, set `OPENAI_API_KEY` and switch `AI_PROVIDER` to `openai`: -->
OpenAIのResponses APIを使用するには、`OPENAI_API_KEY`を設定し、`AI_PROVIDER`を`openai`に切り替えます。

```ini
AI_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-6.2-sol
```

<!-- Override the tier models with `OPENAI_CHEAPEST_MODEL` and `OPENAI_SMARTEST_MODEL`, set the default embeddings model and dimensions with `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`) and `OPENAI_EMBEDDING_DIMENSIONS`, or override the default media models with `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`. -->
`OPENAI_CHEAPEST_MODEL`と`OPENAI_SMARTEST_MODEL`でティアモデルを上書きするか、`OPENAI_EMBEDDING_MODEL`（デフォルトは`text-embedding-3-small`）と`OPENAI_EMBEDDING_DIMENSIONS`でデフォルトの埋め込みモデルと次元数を設定するか、`OPENAI_IMAGE_MODEL`、`OPENAI_AUDIO_MODEL`、`OPENAI_TRANSCRIPTION_MODEL`でデフォルトのメディアモデルを上書きします。

<a name="gemini"></a>
<!-- ### Gemini -->
### Gemini

<!-- To use Google's Gemini Interactions API, set `GEMINI_API_KEY` and switch `AI_PROVIDER` to `gemini`: -->
Google の Gemini Interactions API を使用するには、`GEMINI_API_KEY` を設定し、`AI_PROVIDER` を `gemini` に切り替えます。

```ini
AI_PROVIDER=gemini
GEMINI_API_KEY=your-api-key
GEMINI_MODEL=gemini-4-neon
```

<!-- Override the tier models with `GEMINI_CHEAPEST_MODEL` and `GEMINI_SMARTEST_MODEL`, override the embeddings or classification models with `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`) and `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), override the media models with `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`, or set `GEMINI_URL` to use a custom base URL. -->
`GEMINI_CHEAPEST_MODEL` と `GEMINI_SMARTEST_MODEL` でティアモデルを、`GEMINI_EMBEDDING_MODEL`（デフォルトは `gemini-embedding-2`）と `GEMINI_CLASSIFICATION_MODEL`（デフォルトは `gemini-decision-2`）で埋め込みモデルまたは分類モデルを、`GEMINI_IMAGE_MODEL`、`GEMINI_AUDIO_MODEL`、`GEMINI_TRANSCRIPTION_MODEL` でメディアモデルを上書きできます。また、`GEMINI_URL` を設定してカスタムベース URL を使用することもできます。

<a name="elevenlabs"></a>
<!-- ### ElevenLabs -->
### ElevenLabs

<!-- To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`: -->
音声生成または文字起こしに ElevenLabs を設定するには、`ELEVENLABS_API_KEY` を設定し、`AI_AUDIO_PROVIDER` または `AI_TRANSCRIPTION_PROVIDER` に `eleven` を指定します。

```ini
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

<!-- Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.voice(...)`. -->
Laravel のデフォルトの ElevenLabs 音声には有料プランが必要です。無料プランを利用している場合は、アカウントで使用できる音声の ID を `.voice(...)` に渡してください。

<!-- You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only. -->
`ELEVENLABS_AUDIO_MODEL`（デフォルトは `eleven_multilingual_v2`）と `ELEVENLABS_TRANSCRIPTION_MODEL`（デフォルトは `scribe_v2`）でデフォルトモデルを上書きするか、`ELEVENLABS_URL` を設定してカスタムベース URL を指定できます。ElevenLabs は音声生成と文字起こしのみをサポートします。

<a name="xai"></a>
<!-- ### xAI -->
### xAI

<!-- To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`: -->
xAI の Grok モデルでテキストまたは画像を生成するには、`XAI_API_KEY` を設定し、`AI_PROVIDER` または `AI_IMAGES_PROVIDER` に `xai` を指定します。

```ini
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=your-api-key
```

<!-- You may override the default and tier text models with `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, and `XAI_SMARTEST_MODEL`, override the image model with `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`), or set `XAI_URL` to target a custom base URL. -->
`XAI_MODEL`、`XAI_CHEAPEST_MODEL`、`XAI_SMARTEST_MODEL` でデフォルトおよびティアのテキストモデルを上書きするか、`XAI_IMAGE_MODEL`（デフォルトは `grok-imagine-image-2.0`）で画像モデルを上書きするか、`XAI_URL` を設定してカスタムベース URL を指定できます。

<a name="typesafe"></a>
<!-- ### TypeSafe -->
### TypeSafe

<!-- To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`: -->
TypeSafe の Jev 分類モデルを直接呼び出すには、`TYPESAFE_API_KEY` を設定し、`AI_CLASSIFICATION_PROVIDER` を `typesafe` に切り替えます。

```ini
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

<!-- You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings. -->
`TYPESAFE_URL` を設定してカスタムベース URL を指定できます。TypeSafe は分類プロバイダであり、テキスト生成や埋め込みをサポートしていません。

<a name="ollama"></a>
<!-- ### Ollama -->
### Ollama

<!-- To run local models with Ollama through its OpenAI-compatible Chat Completions API, set `AI_PROVIDER=ollama` and choose the model you want to run. Laravel connects to `http://localhost:11434/v1` by default: -->
OllamaのOpenAI互換Chat Completions APIを通じてローカルモデルを実行するには、`AI_PROVIDER=ollama`を設定し、実行するモデルを選択します。Laravelはデフォルトで`http://localhost:11434/v1`に接続します。

```ini
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/v1
OLLAMA_MODEL=llama3.2
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

<a name="default-models"></a>
<!-- ### Default models -->
### Default models

<!-- Each built-in provider defines default text models for the `Model::Cheapest`, `Model::Balanced` (used when no model is specified), and `Model::Smartest` tiers: -->
各組み込みプロバイダは、`Model::Cheapest`、`Model::Balanced`（モデルが指定されていない場合に使用）、`Model::Smartest`の各階層にデフォルトのテキストモデルを定義しています。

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
| プロバイダ | 最も安価 | バランス型 | 最も高性能 |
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

<!-- Providers that support [embeddings](#embeddings) also define a default embedding model: -->
[embeddings](#embeddings)をサポートするプロバイダは、デフォルトの埋め込みモデルも定義しています。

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
[classification](#classification)をサポートするプロバイダは、デフォルトの判断モデルを定義します。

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

<a name="providers-and-failover"></a>
<!-- ### Providers and failover -->
### Providers and failover

<!-- When environment variables are not enough, such as when you want to register an OpenAI-compatible gateway or configure automatic failover across providers, customize `laravel::config::ai::Ai` in `src/app.rs`. Start from `Ai::from_env(env)` and add only the providers you need: -->
OpenAI互換のゲートウェイを登録する場合や、プロバイダ間の自動フェイルオーバーを設定する場合など、環境変数だけでは不十分な場合は、`src/app.rs`で`laravel::config::ai::Ai`をカスタマイズします。`Ai::from_env(env)`から始め、必要なプロバイダだけを追加します:

```rust
use laravel::config::ai::{Ai, OpenAiCompatible, ProviderConfig};

.with_config(|config, env| {
    let mut ai = Ai::from_env(env);

    ai.add_provider(
        "groq",
        OpenAiCompatible::new("https://api.groq.com/openai/v1")
            .api_key(env.get("GROQ_API_KEY").unwrap_or_default())
            .default_model("llama-3.3-70b-versatile"),
    );

    ai.add_provider(
        "resilient",
        ProviderConfig::failover(["anthropic", "openai", "groq"]),
    );

    ai.default = "resilient".into();

    config.set(ai);
})
```

<!-- A failover provider tries each target in order whenever a provider returns a transient failure, such as a rate limit (`429`), an overloaded error (`529`), a server error (`5xx`), or a connection failure. Failover never retries client validation errors (`400`) and never switches providers after a stream has already sent tokens to the caller. -->
フェイルオーバープロバイダは、プロバイダがレート制限（`429`）、過負荷エラー（`529`）、サーバエラー（`5xx`）、接続障害などの一時的な失敗を返すたびに、各対象を順番に試します。フェイルオーバーはクライアントのバリデーションエラー（`400`）を再試行せず、ストリームがすでに呼び出し元にトークンを送信した後はプロバイダを切り替えません。

<!-- Instead of hard-coding a model ID on an agent that runs across failover providers, pass a model tier such as `Model::Cheapest`, `Model::Balanced`, or `Model::Smartest`: -->
フェイルオーバー対象のプロバイダ間で動作するエージェントにモデル IDをハードコードする代わりに、`Model::Cheapest`、`Model::Balanced`、`Model::Smartest`などのモデルティアを渡します:

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this ticket.")
    .provider("resilient")
    .model(Model::Cheapest)
    .await?;
```

<!-- Each provider in the failover list resolves `Model::Cheapest`, `Model::Balanced` (the provider's default model), and `Model::Smartest` to its own configured tier model. -->
フェイルオーバーリスト内の各プロバイダは、`Model::Cheapest`、`Model::Balanced`（プロバイダのデフォルトモデル）、`Model::Smartest`を、それぞれに設定されたティアのモデルに解決します。

<a name="runtime-providers-and-user-keys"></a>
<!-- ### Runtime providers and user keys -->
### Runtime providers and user keys

<!-- Some multi-tenant applications let each workspace or user supply their own API key instead of sharing one key from the environment. Rather than registering a provider globally in `src/app.rs`, you may pass a built-in provider configuration directly to `provider` on any prompt or agent: -->
マルチテナントアプリケーションの中には、環境から取得した単一のキーを共有する代わりに、各ワークスペースやユーザーが独自の API キーを指定できるものがあります。`src/app.rs`でプロバイダをグローバルに登録する代わりに、任意のプロンプトまたはエージェントの`provider`に組み込みプロバイダの設定を直接渡すことができます:

```rust
use laravel::ai;
use laravel::config::ai::Gemini;

pub async fn summarize(api_key: &str, text: &str) -> laravel::Result<String> {
    let response = ai::prompt(format!("Summarize this document:\n\n{text}"))
        .provider(Gemini::with_api_key(api_key))
        .await?;

    Ok(response.output)
}
```

<!-- Every built-in provider struct offers a `with_api_key` constructor (`Anthropic::with_api_key`, `OpenAi::with_api_key`, `Gemini::with_api_key`, and `LaravelCloud::with_api_key`) along with chainable setters such as `base_url` and `default_model`. For an OpenAI-compatible endpoint, pass `OpenAiCompatible::new("https://api.groq.com/openai/v1").api_key(key)` directly. -->
すべての組み込みプロバイダの構造体には、`with_api_key`コンストラクタ（`Anthropic::with_api_key`、`OpenAi::with_api_key`、`Gemini::with_api_key`、`LaravelCloud::with_api_key`）と、`base_url`や`default_model`などのチェーン可能なセッターが用意されています。OpenAI互換のエンドポイントには、`OpenAiCompatible::new("https://api.groq.com/openai/v1").api_key(key)`を直接渡します。

<!-- Laravel constructs these providers for that single run and never caches them in the application registry, so one tenant's credentials cannot leak to another request. -->
Laravelはこれらのプロバイダをその実行のためだけに生成し、アプリケーションのレジストリにキャッシュしないため、あるテナントの認証情報が別のリクエストに漏れることはありません。

<!-- To fail over across different runtime or configured providers without matching array types, chain `fallback` after `provider`: -->
配列の型を一致させずに、異なる実行時プロバイダや設定済みプロバイダ間でフェイルオーバーするには、`provider`の後に`fallback`をチェーンします:

```rust
use laravel::ai::{self, Model};
use laravel::config::ai::{Anthropic, Gemini};

pub async fn answer(anthropic_key: &str, gemini_key: &str, question: &str) -> laravel::Result<String> {
    let response = ai::prompt(question)
        .provider(Anthropic::with_api_key(anthropic_key))
        .fallback(Gemini::with_api_key(gemini_key))
        .fallback("openai")
        .model(Model::Balanced)
        .await?;

    Ok(response.output)
}
```

<!-- When a reusable agent runs for a specific tenant, store the tenant's key on the agent struct and return it from `Agent::options`. Laravel reuses that provider across every step of the agent's tool loop: -->
再利用可能なエージェントを特定のテナント向けに実行する場合は、テナントのキーをエージェントの構造体に保存し、`Agent::options` から返します。Laravel は、エージェントのツールループのすべてのステップでそのプロバイダを再利用します:

```rust
use laravel::ai::{Agent, AgentOptions};
use laravel::config::ai::Anthropic;

pub struct WorkspaceAssistant {
    pub api_key: String,
}

impl Agent for WorkspaceAssistant {
    type Output = String;

    fn instructions(&self) -> String {
        "You answer questions about this workspace.".into()
    }

    fn options(&self) -> AgentOptions {
        AgentOptions::default()
            .provider(Anthropic::with_api_key(&self.api_key))
    }
}
```

<!-- If you have a custom `TextProvider` instance built at runtime, you may pass it directly to `provider` with `ai::custom_provider(instance)` or `ProviderTarget::custom_named("name", instance)`. In tests, `ai::fake()` still intercepts calls that pass a runtime provider, so your test suite never sends live HTTP requests. -->
実行時に構築したカスタム `TextProvider` インスタンスがある場合は、`ai::custom_provider(instance)` または `ProviderTarget::custom_named("name", instance)` を使って `provider` に直接渡せます。テストでは、実行時プロバイダを渡す呼び出しも `ai::fake()` が引き続きインターセプトするため、テストスイートが実際の HTTP リクエストを送信することはありません。

<a name="custom-providers"></a>
<!-- ### Custom providers -->
### Custom providers

<!-- To integrate an internal gateway or another model vendor, implement `TextProvider` and register the driver on `app.ai()` in `src/app.rs` or a [service provider](packages.md#service-providers). A `TextProvider` handles one model step at a time, while Laravel's loop still runs tools, structured output retries, middleware, approvals, and streaming on top of it: -->
内部ゲートウェイや別のモデルベンダを統合するには、`TextProvider` を実装し、`src/app.rs` または [service provider](packages.md#service-providers) で `app.ai()` にドライバを登録します。`TextProvider` は一度にモデルの1ステップを処理し、Laravel のループはその上でツール、構造化出力のリトライ、ミドルウェア、承認、ストリーミングを引き続き実行します:

```rust
use laravel::ai::{StepEvent, StepRequest, StepResponse, StepStream, TextProvider};
use laravel::http::client;
use serde::Deserialize;
use serde_json::json;

struct InternalGateway {
    endpoint: String,
}

#[derive(Deserialize)]
struct GatewayReply {
    text: String,
}

impl TextProvider for InternalGateway {
    async fn stream_step(
        &self,
        request: &StepRequest,
    ) -> laravel::Result<StepStream> {
        let reply: GatewayReply = client::post(&self.endpoint)
            .json(json!({
                "model": request.model,
                "messages": request.messages,
            }))
            .await?
            .json()?;

        let response = StepResponse::text(
            &reply.text,
            &request.provider,
            &request.model,
        );

        let stream = futures_util::stream::iter([
            Ok(StepEvent::TextDelta {
                id: "0".into(),
                delta: reply.text,
            }),
            Ok(StepEvent::Finish(response)),
        ]);

        Ok(Box::pin(stream))
    }
}
```

<!-- `stream_step` returns a stream of `StepEvent` items (such as `StepEvent::TextDelta` for incremental text chunks) ending with `StepEvent::Finish(StepResponse)` containing the completed step's text, provider name, and model ID. You only need to implement `stream_step`; `TextProvider::generate_step` collects the stream automatically, though you may override it when your provider has a faster non-streaming endpoint. -->
`stream_step` は `StepEvent` アイテムのストリームを返します。アイテムには、増分テキストチャンク用の `StepEvent::TextDelta` などがあり、ストリームは完了したステップのテキスト、プロバイダ名、モデル ID を含む `StepEvent::Finish(StepResponse)` で終わります。実装が必要なのは `stream_step` のみです。`TextProvider::generate_step` がストリームを自動的に収集しますが、プロバイダにより高速な非ストリーミングのエンドポイントがある場合は、オーバーライドできます。

<!-- Register the driver with `extend` in `src/app.rs` and point a named provider in `Ai` at it: -->
`src/app.rs` で `extend` を使ってドライバを登録し、`Ai` の名前付きプロバイダがそのドライバを参照するようにします:

```rust
// src/app.rs
use laravel::config::ai::{Ai, ProviderConfig};

Application::configure()
    .with_config(|config, env| {
        let mut ai = Ai::from_env(env);

        ai.add_provider(
            "gateway",
            ProviderConfig::custom("internal-gateway")
                .default_model("internal-v1"),
        );

        config.set(ai);
    })
    .with_services(|app| {
        app.ai().extend("internal-gateway", async |_app, _definition| {
            Ok(InternalGateway {
                endpoint: "https://llm.internal".into(),
            })
        });
    })
```

<!-- Laravel invokes the factory lazily on first use, passing the [container](container.md) and the provider's `definition` so you can resolve shared singletons or read custom settings from the definition. -->
Laravel は初回使用時にファクトリを遅延呼び出しし、[container](container.md) とプロバイダの `definition` を渡します。これにより、共有シングルトンを解決したり、定義からカスタム設定を読み取ったりできます。

<!-- If you are shipping a custom provider in a package, register the driver by calling `app.ai().extend(...)` inside your [service provider's](packages.md#service-providers) `register` method so applications can reference it by name in their `Ai` configuration. -->
パッケージにカスタムプロバイダを含めて配布する場合は、サービスプロバイダ（[service provider's](packages.md#service-providers)）の `register` メソッド内で `app.ai().extend(...)` を呼び出してドライバを登録します。これにより、アプリケーションは `Ai` 設定でドライバを名前で参照できます。

<a name="prompts"></a>
<!-- ## Prompts -->
## Prompts

<!-- When you need a quick generation without defining a dedicated agent struct, call `ai::prompt` for plain text or `ai::agent` when you want system instructions, tools, or structured output. Both return a `PendingPrompt` that you can `.await` or `.stream()`: -->
専用のエージェント構造体を定義せずにすばやく生成する必要がある場合は、プレーンテキストには `ai::prompt` を、システム指示、ツール、構造化出力が必要な場合は `ai::agent` を呼び出します。どちらも、`.await` または `.stream()` を使える `PendingPrompt` を返します:

```rust
use laravel::ai;

let summary = ai::prompt("Summarize this changelog in two bullets.")
    .await?
    .output;
```

<!-- Use `ai::agent` when the call needs system instructions: -->
呼び出しにシステム指示が必要な場合は、`ai::agent`を使用します。

```rust
use laravel::ai;

let response = ai::agent("You are a terse technical editor.")
    .prompt("Tighten this paragraph: ...")
    .await?;
```

<a name="prompt-options"></a>
<!-- ### Prompt options -->
### Prompt options

<!-- Both one-off prompts and named agents return a `PendingPrompt` whose generation settings can be configured before awaiting. You can choose a provider and model ID, adjust sampling with `temperature` or `top_p`, cap output length with `max_tokens`, limit tool-calling loops with `max_steps`, and set a request `timeout`: -->
単発のプロンプトと名前付きエージェントはどちらも`PendingPrompt`を返し、awaitする前に生成設定を変更できます。プロバイダとモデルIDの選択、`temperature`または`top_p`によるサンプリングの調整、`max_tokens`による出力長の制限、`max_steps`によるツール呼び出しループの制限、リクエストの`timeout`の設定ができます。

```rust
use laravel::ai;
use laravel::time::ToSpan;

let response = ai::prompt("Summarize this changelog in two bullets.")
    .provider("anthropic")
    .model("claude-sonnet-5-5")
    .max_tokens(300)
    .timeout(30.seconds())
    .await?;
```

<!-- Rather than hard-coding a provider-specific model ID, you can pass a model tier (`Model::Cheapest`, `Model::Balanced`, or `Model::Smartest`) and chain `fallback` providers to try if the primary provider fails: -->
プロバイダ固有のモデルIDをハードコードする代わりに、モデルティア（`Model::Cheapest`、`Model::Balanced`、または`Model::Smartest`）を渡し、プライマリプロバイダが失敗した場合に試す`fallback`プロバイダをチェーンできます。

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this support ticket.")
    .provider("anthropic")
    .fallback("openai")
    .model(Model::Cheapest)
    .await?;
```

<!-- For reasoning-capable models, you can also control how much thinking effort the model spends with `reasoning` (`ReasoningEffort::Low`, `Medium`, or `High`): -->
推論機能を備えたモデルでは、`reasoning`（`ReasoningEffort::Low`、`Medium`、または`High`）を使用して、モデルが推論にかける労力を制御することもできます。

```rust
use laravel::ai::{self, Model, ReasoningEffort};

let response = ai::prompt("Debug why this SQL query produces duplicate rows.")
    .model(Model::Smartest)
    .reasoning(ReasoningEffort::High)
    .await?;
```

<a name="attachments"></a>
<!-- ### Attachments -->
### Attachments

<!-- To send images, PDFs, or other documents alongside a prompt, pass an `ai::Attachment` to `.attach(...)` on any `PendingPrompt`. -->
プロンプトとともに画像、PDF、その他のドキュメントを送信するには、任意の`PendingPrompt`の`.attach(...)`に`ai::Attachment`を渡します。

<!-- Use `Attachment::from_bytes` when you already have the file's contents in memory, or `Attachment::from_url` to pass a remote image or document by URL: -->
ファイルの内容がすでにメモリにある場合は`Attachment::from_bytes`を使用し、リモートの画像やドキュメントをURLで渡す場合は`Attachment::from_url`を使用します。

```rust
use laravel::ai::{self, Attachment};

let response = ai::prompt("Extract the invoice total from this PDF.")
    .attach(Attachment::from_bytes(pdf_bytes, "application/pdf"))
    .await?;

let description = ai::prompt("Describe what is shown in this screenshot.")
    .attach(Attachment::from_url("https://example.com/screen.png", "image/png"))
    .await?;
```

<!-- To attach a file from your default [storage disk](filesystem.md), a named storage disk, or a local path relative to your application's base path, use `Attachment::from_storage`, `Attachment::from_storage_disk`, or `Attachment::from_path`. Each infers the MIME type and filename from the path and reads the file when the prompt runs: -->
デフォルトの[storage disk](filesystem.md)、名前付きストレージディスク、またはアプリケーションのベースパスからの相対ローカルパスからファイルを添付するには、`Attachment::from_storage`、`Attachment::from_storage_disk`、または`Attachment::from_path`を使用します。それぞれパスからMIMEタイプとファイル名を推測し、プロンプトの実行時にファイルを読み込みます。

```rust
use laravel::ai::{self, Attachment};

let response = ai::prompt("Summarize the line items on this invoice.")
    .attach(Attachment::from_storage("invoices/2026-04.pdf"))
    .await?;

let report = Attachment::from_storage_disk("s3", "reports/q1.pdf");
let terms = Attachment::from_path("resources/terms.pdf");
```

<!-- To attach an [uploaded file](requests.md#files) from a multipart form submission, pass `&input.receipt` directly to `.attach(...)`. Laravel reads the upload lazily when the request runs, and the same works across `ai::embed`, `ai::classify`, `ai::image`, and `ai::transcribe`: -->
マルチパートフォームの送信から[uploaded file](requests.md#files)を添付するには、`&input.receipt`を`.attach(...)`に直接渡します。Laravelはリクエストの実行時にアップロードされたファイルを遅延読み込みします。同じ方法は`ai::embed`、`ai::classify`、`ai::image`、`ai::transcribe`でも使用できます。

```rust
use laravel::ai;

let response = ai::prompt("Extract the merchant name and total from this receipt.")
    .attach(&input.receipt)
    .await?;
```

<!-- When you need to customize the display filename or override the inferred MIME type on any attachment (including `Attachment::from_upload(&input.receipt)`), chain `.name(...)` and `.content_type(...)`: -->
`Attachment::from_upload(&input.receipt)`を含む任意の添付ファイルで、表示用のファイル名をカスタマイズしたり、推測されたMIMEタイプを上書きしたりするには、`.name(...)`と`.content_type(...)`をチェーンします。

```rust
use laravel::ai::Attachment;

let invoice = Attachment::from_storage("exports/42.bin")
    .name("invoice-42.pdf")
    .content_type("application/pdf");
```

<a name="agents"></a>
<!-- ## Agents -->
## Agents

<!-- While one-off prompts are great for quick generations, most AI features outgrow a single prompt call. When you want to package reusable instructions, tools, model configuration, or structured output so they can be shared across route handlers, queued jobs, and tests, define a dedicated agent struct. Think of an agent as a focused assistant (such as a ticket summarizer, billing specialist, or documentation helper) that you configure once and prompt wherever your application needs it. -->
単発のプロンプトは素早く生成するのに便利ですが、ほとんどのAI機能では、やがて単一のプロンプト呼び出しでは足りなくなります。再利用可能な指示、ツール、モデル設定、構造化出力をまとめ、ルートハンドラ、キューに投入されたジョブ、テストで共有したい場合は、専用のエージェント構造体を定義します。エージェントは、チケットの要約、請求処理、ドキュメント作成の支援など、特定の役割に特化したアシスタントと考えてください。一度設定すれば、アプリケーション内の必要な場所からプロンプトを送信できます。

<a name="defining-agents"></a>
<!-- ### Defining agents -->
### Defining agents

<!-- By convention, place your agents in `src/ai/agents/` and their shared tools in `src/ai/tools/` (or keep a tool next to the agent that uses it). -->
慣例として、エージェントは`src/ai/agents/`に、共有ツールは`src/ai/tools/`に配置します（または、ツールを使用するエージェントの隣に配置します）。

<!-- When an agent has fixed instructions and no per-invocation state, apply `#[ai::agent]` directly to a unit struct. You can declare its `instructions`, `output`, `tools`, `middleware`, and model options in the attribute: -->
エージェントの指示が固定されており、呼び出しごとの状態を持たない場合は、ユニット構造体に`#[ai::agent]`を直接適用します。属性には`instructions`、`output`、`tools`、`middleware`、モデルオプションを宣言できます。

```rust
// src/ai/agents/ticket_summarizer.rs
use laravel::ai::{self, Agent};

#[ai::agent(
    provider = "anthropic",
    model = "claude-sonnet-5-5",
    instructions = "Summarize incoming support tickets in two concise sentences.",
    max_steps = 4,
)]
pub struct TicketSummarizer;
```

<!-- When an agent needs per-invocation state, dynamic instructions, or custom loop hooks, implement the `Agent` trait on your struct and place `#[ai::agent]` on the `impl` block instead: -->
エージェントに呼び出しごとの状態、動的な指示、またはカスタムループフックが必要な場合は、構造体に`Agent`トレイトを実装し、代わりに`#[ai::agent]`を`impl`ブロックに配置します。

```rust
use laravel::ai::{self, Agent};
use laravel::prelude::*;

use crate::models::User;

pub struct BillingAgent {
    pub user: User,
}

#[ai::agent(
    provider = "anthropic",
    model = "claude-sonnet-5-5",
    max_steps = 10,
    timeout = 60.seconds(),
)]
impl Agent for BillingAgent {
    fn instructions(&self) -> String {
        format!("You help {} with invoices and refunds.", self.user.name)
    }
}
```

<a name="invoking-agents"></a>
<!-- ### Invoking agents -->
### Invoking agents

<!-- Once you have defined an agent, call `.prompt(...)` on an instance of it and await the result anywhere in your application, such as a route handler, queued job, or console command: -->
エージェントを定義したら、そのインスタンスで`.prompt(...)`を呼び出し、ルートハンドラ、キューに投入されたジョブ、コンソールコマンドなど、アプリケーション内の任意の場所で結果をawaitできます。

```rust
use laravel::ai::Agent;

use crate::ai::agents::TicketSummarizer;

let response = TicketSummarizer
    .prompt(&ticket.body)
    .await?;

let summary = &response.output;
```

<!-- Any option declared in `#[ai::agent(...)]` can be overridden for a single call through the `PendingPrompt` builder before awaiting: -->
`#[ai::agent(...)]`で宣言されたオプションは、awaitする前に`PendingPrompt`ビルダを通じて、単一の呼び出しに対して上書きできます。

```rust
use laravel::ai::Agent;

use crate::ai::agents::BillingAgent;

let response = BillingAgent { user }
    .prompt("Why was my invoice higher this month?")
    .model("claude-opus-5-5")
    .max_steps(5)
    .await?;
```

<!-- You can also include [attachments](#attachments) when prompting an agent by chaining `.attach(...)`: -->
エージェントにプロンプトを送信する際に、`.attach(...)`をチェーンすることで[attachments](#attachments)を含めることもできます。

```rust
use laravel::ai::{Agent, Attachment};

use crate::ai::agents::BillingAgent;

let response = BillingAgent { user }
    .prompt("Review the line items on this invoice.")
    .attach(Attachment::from_storage("invoices/2026-04.pdf"))
    .await?;
```

<!-- #### Inspecting the response -->
#### Inspecting the response

<!-- `Response<T>` holds the parsed `output` (`String` for plain-text agents, or your [structured output](#structured-output) type) alongside the raw final-step `text`, any model `reasoning`, `citations` collected from web search tools, and the `provider` and `model` that answered: -->
`Response<T>`には、解析済みの`output`（プレーンテキストのエージェントでは`String`、それ以外では指定した[structured output](#structured-output)型）に加え、最終ステップの生の`text`、モデルの`reasoning`、Web検索ツールから収集された`citations`、応答した`provider`と`model`が格納されます。

```rust
let response = BillingAgent { user }
    .prompt("Why was my invoice higher this month?")
    .await?;

// Plain-text responses implement Display and AsRef<str>...
let reply = &response.output;

if !response.reasoning.is_empty() {
    tracing::debug!(reasoning = %response.reasoning, "Model reasoning");
}

for citation in &response.citations {
    tracing::info!(url = %citation.url, "Cited source");
}
```

<!-- #### Token usage and steps -->
#### Token usage and steps

<!-- Every response aggregates token counts across all steps in `response.usage`. `input_tokens` holds the total prompt tokens sent to the model (including any cached tokens), `output_tokens` holds the total completion tokens generated (including any reasoning tokens), and `total_tokens()` returns their sum: -->
各レスポンスでは、すべてのステップのトークン数が`response.usage`に集計されます。`input_tokens`にはモデルに送信されたプロンプトトークンの合計（キャッシュされたトークンを含む）が、`output_tokens`には生成された完了トークンの合計（推論トークンを含む）が格納され、`total_tokens()`はそれらの合計を返します。

```rust
tracing::info!(
    provider = %response.provider,
    model = %response.model,
    input_tokens = response.usage.input_tokens,
    output_tokens = response.usage.output_tokens,
    total_tokens = response.usage.total_tokens(),
    steps = response.steps.len(),
    stopped_by = ?response.stopped_by,
    "Agent run completed",
);
```

<!-- When a provider reports [prompt caching](#prompt-caching) or reasoning usage, `cache_read_input_tokens`, `cache_write_input_tokens`, and `reasoning_tokens` hold those optional counts. Call `uncached_input_tokens()` when you need the number of input tokens that were neither read from nor written to cache: -->
プロバイダが[prompt caching](#prompt-caching)または推論の使用量を報告した場合、`cache_read_input_tokens`、`cache_write_input_tokens`、`reasoning_tokens`にそれらのオプションの数値が格納されます。キャッシュから読み取られず、キャッシュにも書き込まれなかった入力トークンの数が必要な場合は、`uncached_input_tokens()`を呼び出します。

```rust
let cached = response.usage.cache_read_input_tokens.unwrap_or(0);
let uncached = response.usage.uncached_input_tokens();
```

<!-- Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `raw_usage` holds the provider's own `usage` object as a `serde_json::Value`, so you can read any field the provider sends: -->
一部のプロバイダは、Anthropicの`speed`やWeb検索回数など、トークン数ではないもののリクエストの料金に影響する詳細も報告します。各ステップの`raw_usage`には、プロバイダ独自の`usage`オブジェクトが`serde_json::Value`として保持されるため、プロバイダが送信する任意のフィールドを読み取れます。

```rust
for step in &response.steps {
    let speed = step.raw_usage["speed"].as_str();
    let searches = step.raw_usage["server_tool_use"]["web_search_requests"].as_u64();

    tracing::info!(step = step.number, speed, searches, "Step finished");
}
```

<!-- The keys inside `raw_usage` differ between providers. A key the provider didn't send reads as `null`, so `as_str` and `as_u64` return `None` for it. -->
`raw_usage`内のキーはプロバイダによって異なります。プロバイダが送信しなかったキーは`null`として読み取られるため、`as_str`と`as_u64`はそのキーに対して`None`を返します。

<!-- `response.steps` records every completed model turn in order, while `response.stopped_by` tells you why the loop ended (for example, `StoppedBy::Model`, `StoppedBy::MaxSteps`, or `StoppedBy::Approval`). -->
`response.steps`には完了したモデルのターンがすべて順に記録され、`response.stopped_by`はループが終了した理由（`StoppedBy::Model`、`StoppedBy::MaxSteps`、`StoppedBy::Approval`など）を示します。

<!-- #### Returning responses from handlers -->
#### Returning responses from handlers

<!-- `Response<T>` implements `IntoResponse`, so you can return an awaited prompt directly from a route handler: -->
`Response<T>`は`IntoResponse`を実装しているため、ルートハンドラからawaitしたプロンプトを直接返せます。

```rust
use laravel::ai::{self, Agent};
use laravel::prelude::*;

use crate::ai::agents::TicketSummarizer;

#[laravel::input]
pub struct SummarizeTicket {
    #[validate(required)]
    pub ticket: String,
}

pub async fn summarize(
    Valid(input): Valid<SummarizeTicket>,
) -> laravel::Result<ai::Response<String>> {
    TicketSummarizer.prompt(&input.ticket).await
}
```

<!-- Awaiting `.prompt(...).await` waits for the full generation to finish before sending a single HTTP response; it does not stream. `Response<String>` returns `200 OK` plain text, a `Response<T>` with a structured output type returns `200 OK` JSON, and a response paused for tool approval returns `202 Accepted` JSON containing `pending_approvals`. -->
`.prompt(...).await`を使うと、生成がすべて完了するまで待ってから単一のHTTPレスポンスを送信します。ストリーミングは行いません。`Response<String>`は`200 OK`のプレーンテキストを返し、構造化出力型を持つ`Response<T>`は`200 OK`のJSONを返します。ツールの承認待ちで一時停止したレスポンスは、`pending_approvals`を含む`202 Accepted`のJSONを返します。

<!-- To stream tokens to the browser as they arrive, call `.stream()` instead as shown in [HTTP streams](#http-streams). -->
トークンを到着次第ブラウザにストリーミングするには、代わりに[HTTP streams](#http-streams)に示すように`.stream()`を呼び出します。

<a name="prompt-caching"></a>
<!-- ### Prompt caching -->
### Prompt caching

<!-- When an agent sends long instructions or many tool definitions on every turn, enable prompt caching in `#[ai::agent(...)]` or on the call to mark those blocks for provider-side caching: -->
エージェントがターンごとに長い指示や多数のツール定義を送信する場合は、`#[ai::agent(...)]`または呼び出し時にプロンプトキャッシュを有効にし、それらのブロックをプロバイダ側でキャッシュする対象としてマークします。

```rust
#[ai::agent(
    model = "claude-sonnet-5-5",
    cache_instructions,
    cache_tool_definitions,
)]
impl Agent for DocsAgent {
    fn instructions(&self) -> String {
        include_str!("../../docs/reference.md").into()
    }
}
```

<!-- Anthropic translates these flags into ephemeral `cache_control` breakpoints, and `response.usage` reports `cache_write_input_tokens` and `cache_read_input_tokens` when the provider returns them. -->
Anthropic はこれらのフラグを一時的な `cache_control` ブレークポイントに変換します。また、プロバイダが `cache_write_input_tokens` と `cache_read_input_tokens` を返した場合、`response.usage` がそれらを報告します。

<a name="streaming"></a>
<!-- ## Streaming -->
## Streaming

<a name="http-streams"></a>
<!-- ### HTTP streams -->
### HTTP streams

<!-- `PendingPrompt::stream()` returns a `Stream<T>` that implements `IntoResponse`, so you can return it directly from any route handler as server-sent events: -->
`PendingPrompt::stream()` は `IntoResponse` を実装した `Stream<T>` を返すため、任意のルートハンドラからサーバ送信イベントとして直接返すことができます。

```rust
use laravel::ai::{self, Stream};
use laravel::prelude::*;

pub async fn chat(message: String) -> Stream<String> {
    ai::agent("You are a helpful assistant.")
        .prompt(message)
        .stream()
}
```

<!-- By default, Laravel emits named SSE events (`stream_start`, `text_delta`, `tool_call`, `tool_result`, `step_finish`, `stream_end`) with JSON payloads: -->
デフォルトでは、LaravelはJSONペイロードを含む名前付きSSEイベント（`stream_start`、`text_delta`、`tool_call`、`tool_result`、`step_finish`、`stream_end`）を送出します。

```text
event: stream_start
data: {"type":"stream_start","invocation_id":"...","provider":"anthropic","model":"claude-sonnet-5-5"}

event: text_delta
data: {"type":"text_delta","id":"text-0","delta":"Hello"}

event: text_delta
data: {"type":"text_delta","id":"text-0","delta":", world!"}

event: stream_end
data: {"type":"stream_end","output":"Hello, world!","usage":{"input_tokens":18,"output_tokens":4}}
```

<!-- To integrate with an existing frontend chat library without writing a custom SSE parser, switch the wire format to the [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) with `.vercel()` (compatible with `useChat`) or the [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) with `.ag_ui()` (compatible with AG-UI clients like CopilotKit): -->
カスタム SSE パーサを作成せずに既存のフロントエンドチャットライブラリと連携するには、`.vercel()` を使用して通信形式を [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) に切り替えるか（`useChat` と互換）、`.ag_ui()` を使用して [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) に切り替えます（CopilotKit などの AG-UI クライアントと互換）。

```rust
// Vercel AI SDK stream protocol (sets `x-vercel-ai-ui-message-stream: v1`)...
pub async fn vercel_chat(message: String) -> Stream<String> {
    ai::agent("You are a helpful assistant.")
        .prompt(message)
        .stream()
        .vercel()
}

// Agent User Interaction (AG-UI) protocol...
pub async fn ag_ui_chat(message: String) -> Stream<String> {
    ai::agent("You are a helpful assistant.")
        .prompt(message)
        .stream()
        .ag_ui()
}
```

<!-- Some AG-UI clients, such as [TanStack AI](https://tanstack.com/ai), choose their own `threadId` and `runId`, send them with each request, and expect to see them again in the response. By default, Laravel reports the [conversation's](#conversations) ID as the `threadId` and generates a new `runId` for each prompt. To report the client's IDs instead, pass them to `thread_id` and `run_id`: -->
[TanStack AI](https://tanstack.com/ai)などの一部のAG-UIクライアントは、独自の`threadId`と`runId`を選択して各リクエストに含め、レスポンスにも同じIDが含まれることを期待します。デフォルトでは、Laravelは[conversation's](#conversations) IDを`threadId`として報告し、プロンプトごとに新しい`runId`を生成します。代わりにクライアントのIDを報告するには、`thread_id`と`run_id`にIDを渡します。

```rust
#[laravel::input]
#[serde(rename_all = "camelCase")]
#[validate(authenticated)]
pub struct ChatInput {
    pub message: String,
    pub thread_id: String,
    pub run_id: String,
}

pub async fn chat(Valid(input): Valid<ChatInput>) -> Stream<String> {
    ai::agent("You are a helpful assistant.")
        .prompt(input.message)
        .stream()
        .ag_ui()
        .thread_id(input.thread_id)
        .run_id(input.run_id)
}
```

<!-- When a browser disconnects mid-stream, Laravel drops the stream receiver and cancels the upstream provider request immediately so you stop paying for unused tokens. -->
ブラウザがストリームの途中で切断されると、Laravel はストリームレシーバを破棄し、上流のプロバイダへのリクエストを即座にキャンセルするため、未使用のトークンに対する料金が発生しなくなります。

<!-- To record how a streamed response ends, attach `on_finish`, which receives the final `Response<T>`, and `on_error`, which receives the error when the stream fails, such as when the provider is overloaded partway through. If the browser disconnects first, Laravel runs `on_abort` instead: -->
ストリーミングレスポンスがどのように終了したかを記録するには、最終的な`Response<T>`を受け取る`on_finish`と、処理の途中でプロバイダが過負荷になるなどしてストリームが失敗したときにエラーを受け取る`on_error`を設定します。ブラウザが先に切断された場合、Laravelは代わりに`on_abort`を実行します。

```rust
use laravel::ai::{self, Stream};

pub async fn chat(message: String) -> Stream {
    ai::prompt(message)
        .stream()
        .on_finish(async |response| record_usage(response.usage).await)
        .on_error(async |error| record_failure(&error).await)
        .on_abort(|| tracing::info!("client disconnected mid-stream"))
}
```

<a name="consuming-streams-in-rust"></a>
<!-- ### Consuming streams in Rust -->
### Consuming streams in Rust

<!-- `Stream<T>` implements `futures_util::Stream<Item = laravel::Result<Event<T>>>`, so you can iterate over events in Rust, attach `on_finish`, `on_error`, or `on_abort` callbacks, or call `.finish().await` to collect the final `Response<T>`: -->
`Stream<T>`は`futures_util::Stream<Item = laravel::Result<Event<T>>>`を実装しているため、Rustでイベントを反復処理したり、`on_finish`、`on_error`、`on_abort`のコールバックを設定したり、`.finish().await`を呼び出して最終的な`Response<T>`を取得したりできます。

```rust
use futures_util::StreamExt;
use laravel::ai::{self, Event};

let mut stream = ai::prompt("Write a haiku about Rust.")
    .stream()
    .on_finish(|response| async move {
        tracing::info!(tokens = response.usage.total_tokens(), "stream finished");
        Ok(())
    });

while let Some(event) = stream.next().await {
    if let Event::TextDelta { delta, .. } = event? {
        print!("{delta}");
    }
}
```

<!-- A stream yields the following `Event<T>` variants: -->
ストリームは次の `Event<T>` バリアントを返します。

<!--
- **Lifecycle**: `StreamStart`, `StepStart`, `StepFinish(Step)`, `Finished(Response<T>)`
- **Text**: `TextStart`, `TextDelta { id, delta }`, `TextEnd`
- **Reasoning**: `ReasoningStart`, `ReasoningDelta { id, delta }`, `ReasoningEnd`
- **Tools**: `ToolInputStart`, `ToolInputDelta`, `ToolInputError`, `ToolCall(ToolCall)`, `ToolResult { result, preliminary }`, `ToolApprovalRequest { pending_approvals }`
- **Provider metadata**: `ProviderTool`, `Citation(Citation)`

<a name="broadcasting-streams"></a>
-->
- **ライフサイクル**: `StreamStart`, `StepStart`, `StepFinish(Step)`, `Finished(Response<T>)`
- **テキスト**: `TextStart`, `TextDelta { id, delta }`, `TextEnd`
- **推論**: `ReasoningStart`, `ReasoningDelta { id, delta }`, `ReasoningEnd`
- **ツール**: `ToolInputStart`, `ToolInputDelta`, `ToolInputError`, `ToolCall(ToolCall)`, `ToolResult { result, preliminary }`, `ToolApprovalRequest { pending_approvals }`
- **プロバイダメタデータ**: `ProviderTool`, `Citation(Citation)`

<a name="broadcasting-streams"></a>
<!-- ### Broadcasting streams -->
### Broadcasting streams

<!-- To stream an agent's output from a [queued job](queues.md) to connected browsers over WebSockets, call `broadcast` with a [broadcast channel](broadcasting.md): -->
[queued job](queues.md)から接続中のブラウザにWebSocket経由でエージェントの出力をストリーミングするには、[broadcast channel](broadcasting.md)を指定して`broadcast`を呼び出します。

```rust
use laravel::ai;
use laravel::broadcast::Channel;

let response = ai::prompt("Generate the quarterly summary.")
    .broadcast(Channel::private("reports.42")?)
    .await?;
```

<!-- Each stream event is published immediately to the channel under its event name (such as `text_delta` and `stream_end`), and `broadcast` resolves to the final `Response<T>` once generation completes. -->
各ストリームイベントは、そのイベント名（`text_delta`や`stream_end`など）でチャネルに直ちに公開されます。また、生成が完了すると、`broadcast`は最終的な`Response<T>`に解決されます。

<a name="conversations"></a>
<!-- ## Storing conversations -->
## Storing conversations

<!-- By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history automatically, you don't need an extra trait or attribute on your agent: create the conversation tables and call `.for_user(...)` when invoking the agent. -->
デフォルトでは、エージェントの呼び出しはステートレスで、データベースには何も書き込みません。複数ターンのチャット履歴を自動的に永続化するために、エージェントにトレイトや属性を追加する必要はありません。会話テーブルを作成し、エージェントの呼び出し時に`.for_user(...)`を呼び出します。

<!-- First, create the `agent_conversations` and `agent_conversation_messages` tables by placing `laravel::ai::tables!()` in a [migration](migrations.md) file: -->
まず、[migration](migrations.md)ファイルに`laravel::ai::tables!()`を記述して、`agent_conversations`テーブルと`agent_conversation_messages`テーブルを作成します。

```rust
// database/migrations/0001_01_01_000004_create_agent_conversations_tables.rs
laravel::ai::tables!();
```

<!-- Next, scope an agent to an owner by passing a [model](models.md) reference (like `&user`) or a `(type, id)` tuple (like `("users", user_id)`) to `for_user`. The first turn creates a new conversation row, derives a `title` from the opening prompt, and returns the generated UUIDv7 on `response.conversation_id`. On subsequent turns, pass that ID to `resume` so Laravel loads the prior messages and appends the new turn: -->
次に、[model](models.md)参照（`&user`など）または`(type, id)`タプル（`("users", user_id)`など）を`for_user`に渡し、エージェントを所有者にスコープします。最初のターンでは、新しい会話の行を作成し、最初のプロンプトから`title`を生成して、生成されたUUIDv7を`response.conversation_id`で返します。以降のターンでは、そのIDを`resume`に渡すことで、Laravelがそれまでのメッセージを読み込み、新しいターンを追加します。

```rust
use laravel::ai::Agent;

use crate::ai::agents::SupportAgent;
use crate::models::User;

pub async fn chat(user: &User) -> laravel::Result<String> {
    // Start a new conversation for this user...
    let first = SupportAgent
        .for_user(user)
        .prompt("Hi, my name is Taylor.")
        .await?;

    let conversation_id = first.conversation_id.expect("conversation created");

    // Continue the same conversation later...
    let second = SupportAgent
        .for_user(user)
        .resume(&conversation_id)
        .prompt("What is my name?")
        .await?;

    Ok(second.output)
}
```

<!-- When an endpoint accepts an optional conversation ID (starting a new conversation when `None` and continuing when `Some`), pass it directly to `.conversation(...)`: -->
エンドポイントがオプションの会話IDを受け取る場合（`None`なら新しい会話を開始し、`Some`なら会話を続行します）、そのIDを`.conversation(...)`に直接渡します。

```rust
let reply = SupportAgent
    .for_user(&user)
    .conversation(input.conversation_id)
    .prompt(&input.message)
    .await?;
```

<!-- For one-off prompts, `.conversation(input.conversation_id, &user)` does the same in a single call. -->
単発のプロンプトの場合、`.conversation(input.conversation_id, &user)`を使えば同じことを1回の呼び出しで実行できます。

<!-- Laravel verifies that the stored conversation's `(participant_type, participant_id)` matches the caller before loading any messages. If another user tries to resume someone else's conversation ID, Laravel aborts with `404 Not Found`. -->
Laravelはメッセージを読み込む前に、保存された会話の`(participant_type, participant_id)`が呼び出し元と一致することを確認します。別のユーザーが他人の会話IDを使って会話を再開しようとすると、Laravelは`404 Not Found`で処理を中断します。

<!-- Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database. -->
Laravelはターン全体の完了を待たずに、各ステップが終了するとすぐにそのメッセージを保存します。複数ステップの実行が途中で失敗した場合や、クライアントの接続が切断された場合でも、ユーザーのプロンプトと完了済みのツール呼び出しはデータベースに残ります。

<!-- When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `Attachment::from_storage`. -->
メッセージにストレージディスクまたはローカルパスからの添付ファイル（[attachments](#attachments)）がある場合、Laravel は各ファイルへの参照を保存し、後続のターンで再度読み込みます。そのため、会話が続く可能性のある間はファイルを保持してください。ファイルが削除された場合、Laravel は添付ファイルが利用できなくなったことをモデルに伝え、会話を続行します。アップロードされたファイルはメッセージとともにデータベースに保存されるため、大きなファイルをアップロードする場合は、まずファイルを保存し（[store the file](filesystem.md)）、`Attachment::from_storage` で添付してください。

<a name="limiting-loaded-messages"></a>
<!-- #### Limiting loaded messages -->
#### Limiting loaded messages

<!-- When resuming a conversation, Laravel loads the most recent 100 messages by default (and trims any leading orphaned tool-result message if the cutoff splits a tool call pair). To change that window, set `max_conversation_messages` in `#[ai::agent(...)]` or chain `.max_conversation_messages(...)` on a call: -->
会話を再開するとき、Laravelはデフォルトで最新の100件のメッセージを読み込みます（取得範囲の境界でツール呼び出しのペアが分断された場合は、先頭に残った対応する呼び出しのないツール結果メッセージを除去します）。この取得範囲を変更するには、`#[ai::agent(...)]`で`max_conversation_messages`を設定するか、呼び出しに`.max_conversation_messages(...)`をチェーンします。

```rust
#[ai::agent(
    model = "claude-sonnet-5-5",
    max_conversation_messages = 50,
)]
impl Agent for SupportAgent {
    // ...
}

// Or override it for a single turn...
let reply = SupportAgent
    .for_user(user)
    .resume(&conversation_id)
    .max_conversation_messages(25)
    .prompt("What did we decide?")
    .await?;
```

<a name="pruning-old-conversations"></a>
<!-- #### Pruning old conversations -->
#### Pruning old conversations

<!-- To remove inactive conversations and their messages from your database, call `ai::prune_conversations` with a retention window (for example, inside a [scheduled task](scheduling.md)). It returns the number of conversations deleted: -->
非アクティブな会話とそのメッセージをデータベースから削除するには、保持期間を指定して`ai::prune_conversations`を呼び出します（たとえば[scheduled task](scheduling.md)内で呼び出します）。削除された会話の数が返されます。

```rust
use laravel::ai;
use laravel::time::ToSpan;

let deleted = ai::prune_conversations(30.days()).await?;
```

<a name="attaching-metadata"></a>
<!-- #### Attaching metadata -->
#### Attaching metadata

<!-- To store application-specific metadata (like a `ticket_id` or `source`) on a conversation and its messages, chain `.meta(...)` onto `for_user` or the prompt. Laravel merges your keys into `agent_conversations.meta` and into `agent_conversation_messages.meta` alongside the framework's `provider`, `model`, `invocation_id`, and `citations` fields: -->
アプリケーション固有のメタデータ（`ticket_id`や`source`など）を会話とそのメッセージに保存するには、`for_user`またはプロンプトに`.meta(...)`をチェーンします。Laravelは指定したキーを`agent_conversations.meta`にマージし、`agent_conversation_messages.meta`にもフレームワークの`provider`、`model`、`invocation_id`、`citations`フィールドとともにマージします。

```rust
use serde_json::json;

let reply = SupportAgent
    .for_user(user)
    .meta(json!({ "ticket_id": ticket.id, "source": "web" }))
    .prompt("Where is my order?")
    .await?;
```

<a name="conversation-tables"></a>
<!-- #### Database tables -->
#### Database tables

<!-- The `laravel::ai::tables!()` migration creates two tables that you can also query directly (for example, to render a user's conversation sidebar, inspect token usage, or find turns awaiting approval). -->
`laravel::ai::tables!()`マイグレーションは、直接クエリすることもできる2つのテーブルを作成します（たとえば、ユーザーの会話サイドバーの表示、トークンの使用状況の確認、承認待ちのターンの検索に使用できます）。

<!-- **`agent_conversations`** (indexed on `(participant_type, participant_id, updated_at)` and `(updated_at)`): -->
**`agent_conversations`**（`(participant_type, participant_id, updated_at)`と`(updated_at)`にインデックスが設定されています）:

<!--
| Column | Description |
| --- | --- |
| `id` | UUIDv7 string primary key |
| `participant_type` | Owning model's morph name (or custom type string) |
| `participant_id` | Owning model's primary key (or custom ID string) |
| `title` | Title derived from the opening prompt |
| `meta` | Nullable JSON object for custom conversation metadata |
| `created_at`, `updated_at` | Timestamps |
-->
| カラム | 説明 |
| --- | --- |
| `id` | UUIDv7文字列の主キー |
| `participant_type` | 所有モデルのmorph名（またはカスタム型文字列） |
| `participant_id` | 所有モデルの主キー（またはカスタムID文字列） |
| `title` | 最初のプロンプトから生成されたタイトル |
| `meta` | カスタム会話メタデータ用のnull許容JSONオブジェクト |
| `created_at`, `updated_at` | タイムスタンプ |

<!-- **`agent_conversation_messages`** (indexed on `(conversation_id, id)` and `(conversation_id, status, created_at)`): -->
**`agent_conversation_messages`**（`(conversation_id, id)`と`(conversation_id, status, created_at)`にインデックスを設定）：

<!--
| Column | Description |
| --- | --- |
| `id` | Auto-incrementing primary key |
| `conversation_id` | Links to `agent_conversations.id` |
| `agent` | Name of the agent that handled the turn |
| `role` | `"system"`, `"user"`, `"assistant"`, or `"tool"` |
| `status` | `"completed"`, `"awaiting_approval"`, or `"failed"` |
| `content` | Plain text content for display or search |
| `payload` | Full serialized `Message` JSON for replay (tool calls, results, reasoning, attachments) |
| `usage` | Nullable JSON token counts on assistant turns |
| `meta` | Nullable JSON with `provider`, `model`, `invocation_id`, `citations`, and custom `.meta(...)` fields |
| `created_at` | Timestamp |
-->
| カラム | 説明 |
| --- | --- |
| `id` | 自動インクリメントの主キー |
| `conversation_id` | `agent_conversations.id`へのリンク |
| `agent` | ターンを処理したエージェントの名前 |
| `role` | `"system"`、`"user"`、`"assistant"`、または`"tool"` |
| `status` | `"completed"`、`"awaiting_approval"`、または`"failed"` |
| `content` | 表示または検索用のプレーンテキストコンテンツ |
| `payload` | 再生用のシリアライズされた完全な`Message` JSON（ツール呼び出し、結果、推論、添付ファイル） |
| `usage` | アシスタントのターンにおけるnull許容のJSON形式のトークン数 |
| `meta` | `provider`、`model`、`invocation_id`、`citations`、およびカスタムの`.meta(...)`フィールドを含むnull許容のJSON |
| `created_at` | タイムスタンプ |

<a name="structured-output"></a>
<!-- ## Structured output -->
## Structured output

<!-- Free-form text works well for chat replies, but many workflows need structured data your application can branch on or store in a database, like summarizing an incoming support ticket with a confidence score and an optional assignee. Parsing those values out of prose is brittle, so Laravel lets you ask the model for a typed Rust struct instead. -->
自由形式のテキストはチャットの応答には適していますが、多くのワークフローでは、受信したサポートチケットを信頼度スコアと任意の担当者を付けて要約する場合のように、アプリケーションが条件分岐に使用したり、データベースに保存したりできる構造化データが必要です。文章からこれらの値を解析して取り出す方法は壊れやすいため、Laravelでは代わりに型付きのRust構造体をモデルに要求できます。

<!-- Derive `ai::Schema` on a `Serialize` and `Deserialize` struct and pass it to `output` in `#[ai::agent]`. Laravel generates a JSON Schema from your struct, sends it to the model, and parses the reply into your type: -->
`Serialize` と `Deserialize` を実装する構造体に `ai::Schema` を導出し、`#[ai::agent]` の `output` に渡します。Laravel は構造体から JSON Schema を生成してモデルに送信し、応答を指定した型にパースします。

```rust
use laravel::ai::{self, Schema};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
pub struct TicketTriage {
    pub summary: String,
    pub confidence: u8,
    pub assignee: Option<String>,
}

#[ai::agent(
    model = "claude-sonnet-5-5",
    instructions = "Classify incoming customer support tickets.",
    output = TicketTriage,
)]
pub struct TriageAgent;
```

<!-- Calling `TriageAgent.prompt(...)` returns `Response<TicketTriage>`, so `response.output` is already a typed `TicketTriage`: -->
`TriageAgent.prompt(...)`を呼び出すと`Response<TicketTriage>`が返されるため、`response.output`はすでに型付きの`TicketTriage`です:

```rust
let triage = TriageAgent
    .prompt("Checkout returns HTTP 500 for every card.")
    .await?
    .output;
```

<!-- #### Ad-hoc structured output -->
#### Ad-hoc structured output

<!-- When you don't need a reusable agent struct, you can request structured output on a one-off `ai::agent` call with `output::<T>()`: -->
再利用可能なエージェント構造体が不要な場合は、単発の`ai::agent`呼び出しで`output::<T>()`を使って構造化出力を要求できます:

```rust
let triage = ai::agent("Classify incoming customer support tickets.")
    .output::<TicketTriage>()
    .prompt("How do I update my billing email?")
    .await?
    .output;
```

<!-- #### Enums and field descriptions -->
#### Enums and field descriptions

<!-- Enums deriving `ai::Schema` can be used as fields inside an output struct (or as the top-level output itself), respecting standard Serde attributes like `#[serde(rename_all = "snake_case")]`: -->
`ai::Schema`を導出した列挙型は、出力構造体内のフィールドとして、またはトップレベルの出力そのものとして使用でき、`#[serde(rename_all = "snake_case")]`のような標準のSerde属性が反映されます:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
#[serde(rename_all = "snake_case")]
pub enum Priority {
    Low,
    Normal,
    Urgent,
}

#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
pub struct TicketTriage {
    pub priority: Priority,
    pub summary: String,
}
```

<!-- When a field or enum variant needs extra guidance beyond its name and type, add a doc comment. Laravel includes doc comments as JSON Schema `description` fields for the model: -->
フィールドや列挙型のバリアントに、名前と型以外の追加の指示が必要な場合は、ドキュメントコメントを追加します。Laravelはモデル向けのJSON Schemaの`description`フィールドにドキュメントコメントを含めます:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
pub struct TicketTriage {
    /// Lowercase team handle without a leading `@`, like "billing" or "infra".
    pub assignee: Option<String>,
}
```

<!-- #### Validating model output -->
#### Validating model output

<!-- Your Rust types already enforce a strong baseline schema: non-optional fields are marked `required` (while `Option<T>` fields are optional), numbers and booleans must match their types, and enums are restricted to their declared variants. -->
Rustの型はすでに強固な基本スキーマを強制しています。必須フィールドには`required`が設定され（`Option<T>`フィールドは任意です）、数値と真偽値はそれぞれの型に一致する必要があり、列挙型は宣言されたバリアントに制限されます。

<!-- When you need tighter bounds than the type system expresses, add `#[validate(..)]` attributes to your fields. Supported constraints are `min` (or `min_value`), `max` (or `max_value`), `min_length`, `max_length`, `min_items`, `max_items`, and `pattern`: -->
型システムで表現できる範囲よりも厳しい制限が必要な場合は、フィールドに`#[validate(..)]`属性を追加します。サポートされている制約は、`min`（または`min_value`）、`max`（または`max_value`）、`min_length`、`max_length`、`min_items`、`max_items`、`pattern`です:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
pub struct TicketTriage {
    #[validate(min_length = 5, max_length = 140)]
    pub summary: String,
    #[validate(min = 0, max = 100)]
    pub confidence: u8,
    pub assignee: Option<String>,
}
```

<!-- If the model returns malformed JSON or violates a `#[validate(..)]` constraint, Laravel automatically appends the validation error and retries once when step budget remains. If the retry also fails, the call returns an `ai::InvalidOutput` error. -->
モデルが不正な形式の JSON を返した場合や、`#[validate(..)]` の制約に違反した場合、Laravel はバリデーションエラーを自動的に追加し、ステップ数に余裕があれば一度再試行します。再試行も失敗した場合、呼び出しは `ai::InvalidOutput` エラーを返します。

<a name="tools"></a>
<!-- ## Tools -->
## Tools

<a name="defining-tools"></a>
<!-- ### Defining tools -->
### Defining tools

<!-- Tools give an agent the ability to look up data from your application or perform actions while generating a response. Every `#[ai::tool]` function runs inside the active Laravel application context, so it can query your database and models directly, read from `cache` or `storage`, and inject services from the container. -->
ツールを使用すると、エージェントはレスポンスの生成中にアプリケーションのデータを検索したり、アクションを実行したりできます。各 `#[ai::tool]` 関数はアクティブな Laravel アプリケーションのコンテキスト内で実行されるため、データベースやモデルに直接クエリを実行し、`cache` や `storage` から読み取り、コンテナからサービスを注入できます。

<!-- Mark an `async fn` with `#[ai::tool]`, document the function and its parameters with doc comments, and return it from your agent's `tools` method: -->
`async fn` に `#[ai::tool]` を付け、関数とそのパラメータをドキュメントコメントで説明し、エージェントの `tools` メソッドから返します。

```rust
use laravel::ai::{self, Agent, Tools};
use serde_json::{Value, json};

use crate::models::Order;

pub struct SupportAgent;

/// Look up an order's current status.
#[ai::tool]
async fn lookup_order(
    /// Numeric order ID to inspect.
    #[validate(min = 1)]
    order_id: u64,
) -> laravel::Result<Value> {
    let order = Order::find_or_fail(order_id as i64).await?;

    Ok(json!({ "order_id": order.id, "status": order.status }))
}

#[ai::agent(model = "claude-sonnet-5-5")]
impl Agent for SupportAgent {
    fn instructions(&self) -> String {
        "Answer questions about customer orders.".into()
    }

    fn tools(&self) -> Tools<Self> {
        ai::tools![lookup_order]
    }
}
```

<!-- Each parameter's type, doc comment, and `#[validate(..)]` rules become the JSON Schema sent to the model. Tools that cannot fail may omit `laravel::Result` and return any `Serialize` value or `ToolOutput` directly: -->
各パラメータの型、ドキュメントコメント、`#[validate(..)]` ルールが、モデルに送信される JSON Schema になります。失敗する可能性のないツールは `laravel::Result` を省略し、任意の `Serialize` 値または `ToolOutput` を直接返すことができます。

```rust
/// Return the current UTC timestamp.
#[ai::tool]
async fn current_time() -> String {
    laravel::now().to_string()
}
```

<!-- You can mix `#[ai::tool]` functions with [provider tools](#provider-tools) in your agent's `tools` method, or attach a tool to an individual prompt call with `.tool(...)`: -->
エージェントの `tools` メソッドで `#[ai::tool]` 関数と [provider tools](#provider-tools) を組み合わせたり、`.tool(...)` を使用して個々のプロンプト呼び出しにツールを追加したりできます。

```rust
// Combine custom tools and provider tools on an agent...
fn tools(&self) -> Tools<Self> {
    ai::tools![lookup_order, ai::tools::web_search()]
}

// Or attach a tool for a single prompt...
let reply = SupportAgent
    .prompt("What is the latest shipping policy for order #42?")
    .tool(ai::tools::web_search())
    .await?;
```

<!-- Because `#[ai::tool]` leaves your original `async fn` intact, you can also call `lookup_order(42).await` directly in a unit test without involving a model. -->
`#[ai::tool]` は元の `async fn` を変更せずに残すため、モデルを介さずにユニットテストで `lookup_order(42).await` を直接呼び出すこともできます。

<a name="injecting-the-agent-and-services"></a>
<!-- #### Injecting the agent and services -->
#### Injecting the agent and services

<!-- Tool functions can borrow the running agent instance as a leading `&MyAgent` parameter and resolve `Inject<T>` or `Section<T>` parameters from the [service container](container.md). None of these injected parameters appear in the JSON Schema sent to the model. Because tools may run concurrently, the agent parameter must be a shared reference: -->
ツール関数は、先頭の `&MyAgent` パラメータとして実行中のエージェントインスタンスを借用し、`Inject<T>` または `Section<T>` パラメータを [service container](container.md) から解決できます。これらの注入されたパラメータは、モデルに送信される JSON Schema には一切含まれません。ツールは並行して実行される可能性があるため、エージェントパラメータは共有参照でなければなりません。

```rust
use laravel::ai;
use laravel::container::Inject;
use serde_json::{Value, json};

use crate::services::BillingClient;

pub struct SupportAgent {
    pub tenant_id: i64,
}

/// Look up an order for the current tenant.
#[ai::tool]
async fn lookup_order(
    agent: &SupportAgent,
    billing: Inject<BillingClient>,
    /// Numeric order ID to inspect.
    #[validate(min = 1)]
    order_id: u64,
) -> laravel::Result<Value> {
    let status = billing.order_status(agent.tenant_id, order_id).await?;

    Ok(json!({ "order_id": order_id, "status": status }))
}
```

<a name="tool-context"></a>
<!-- #### Tool context -->
#### Tool context

<!-- If a tool needs metadata about the current invocation or wants to stream progress updates while it runs, add a `ToolContext` parameter. Like injected services, `ToolContext` never appears in the model's JSON Schema. -->
ツールが現在の呼び出しに関するメタデータを必要とする場合や、実行中に進捗情報をストリーミングする場合は、`ToolContext` パラメータを追加します。注入されたサービスと同様に、`ToolContext` はモデルの JSON Schema には含まれません。

<!-- `ToolContext` exposes `invocation_id`, `tool_call_id`, and `step_number` for logging or correlation, along with `progress` to emit intermediate progress updates while a slow tool is still working: -->
`ToolContext`は、ログ記録や相関付けに使える`invocation_id`、`tool_call_id`、`step_number`に加え、処理に時間がかかるツールの実行中に途中経過を送信するための`progress`を提供します。

```rust
use laravel::ai::{self, ToolContext};
use serde_json::{Value, json};

/// Generate a sales report for the given month.
#[ai::tool]
async fn build_sales_report(
    ctx: ToolContext,
    /// Month in YYYY-MM format.
    month: String,
) -> laravel::Result<Value> {
    tracing::info!(
        invocation_id = %ctx.invocation_id,
        tool_call_id = %ctx.tool_call_id,
        step = ctx.step_number,
        "Building sales report",
    );

    ctx.progress(format!("Compiling {month} report..."));

    // Run the report query...

    Ok(json!({ "month": month, "total_cents": 482_500 }))
}
```

<!-- Progress updates are streamed live to your client while the tool is still running and are never sent to the AI provider, so they work identically with every provider. On Laravel's default SSE stream, each update arrives as a `tool_result` event with `preliminary: true`; on `.vercel()` streams, it emits a `tool-output-available` chunk with `preliminary: true`; and on `.ag_ui()` streams, it emits an `ACTIVITY_SNAPSHOT` event (`activityType: "TOOL_OUTPUT"`). When the agent is invoked without streaming (for example, in a queued job or with `.await`), `ctx.progress` is a silent no-op. -->
進捗の更新は、ツールの実行中にクライアントへリアルタイムでストリーミングされ、AIプロバイダには送信されないため、どのプロバイダでも同じように動作します。LaravelのデフォルトのSSEストリームでは、各更新は`preliminary: true`を含む`tool_result`イベントとして届きます。`.vercel()`ストリームでは`preliminary: true`を含む`tool-output-available`チャンクとして、`.ag_ui()`ストリームでは`ACTIVITY_SNAPSHOT`イベント（`activityType: "TOOL_OUTPUT"`）として送信されます。エージェントがストリーミングなしで呼び出された場合（例えば、キューに入れられたジョブ内や`.await`を使用した場合）、`ctx.progress`は何もせず、エラーも出しません。

<a name="concurrency-and-errors"></a>
<!-- ### Concurrency and errors -->
### Concurrency and errors

<!-- When a model requests several tool calls in one step, Laravel runs them concurrently and returns their results in the order the model requested them. To cap how many tool calls can run at the same time, set `tool_call_concurrency` on an agent or on an individual prompt: -->
モデルが1つのステップで複数のツール呼び出しを要求すると、Laravelはそれらを並行して実行し、モデルが要求した順序で結果を返します。同時に実行できるツール呼び出しの数を制限するには、エージェントまたは個々のプロンプトに`tool_call_concurrency`を設定します。

```rust
// On an agent...
#[ai::agent(model = "claude-sonnet-5-5", tool_call_concurrency = 4)]
impl Agent for SupportAgent {
    // ...
}

// Or on an individual prompt...
let reply = SupportAgent
    .prompt("Check the status of my recent orders.")
    .tool_call_concurrency(4)
    .await?;
```

<!-- To force a specific tool to run alone without overlapping other tool calls in the same step, mark it `sequential`: -->
特定のツールが同じステップ内の他のツール呼び出しと重ならず、単独で実行されるようにするには、`sequential`を指定します。

```rust
/// Append an entry to the account ledger.
#[ai::tool(sequential)]
async fn record_ledger_entry(amount: i64, memo: String) -> laravel::Result<String> {
    // Write the entry...
    Ok("Recorded.".into())
}
```

<!-- Tool errors follow a safe default so internal failures do not leak into model prompts. Errors with a `4xx` HTTP status, such as `laravel::abort_with(404, "Order #999 does not exist.")`, and argument validation errors are returned to the model as a failed tool result so the model can recover. Any `5xx` or unexpected error is reported through `laravel::report` and returned to the model as `"The tool call failed."`. -->
ツールのエラーには、内部の障害がモデルのプロンプトに漏れないよう、安全なデフォルトの処理が適用されます。`laravel::abort_with(404, "Order #999 does not exist.")`など、HTTPステータスが`4xx`のエラーと引数のバリデーションエラーは、モデルが復旧できるよう、失敗したツールの結果としてモデルに返されます。`5xx`または予期しないエラーはすべて`laravel::report`を通じて報告され、`"The tool call failed."`としてモデルに返されます。

<a name="sub-agents"></a>
<!-- ### Sub-agents -->
### Sub-agents

<!-- Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `laravel::ai::tools::agent`, you can expose any `Agent` as a tool that a parent agent can delegate work to. -->
複雑なワークフローは、すべての指示とツールを1つのプロンプトに詰め込むよりも、特定の分野に特化した専門エージェントに分割したほうがうまく機能することがよくあります。`laravel::ai::tools::agent`を使うと、任意の`Agent`を、親エージェントが作業を委任できるツールとして公開できます。

<!-- When the parent model decides to delegate, it invokes the sub-agent tool with a `prompt` string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent. For example, a customer support agent can delegate deep billing investigations to a dedicated `BillingSpecialist` agent: -->
親モデルが委任を決めると、`prompt`文字列を指定してサブエージェントツールを呼び出します。サブエージェントは独自のモデル、指示、ツールを使って実行され、最終出力を親エージェントに返します。例えば、カスタマーサポートエージェントは、請求に関する詳細な調査を専用の`BillingSpecialist`エージェントに委任できます。

```rust
use laravel::ai::{self, Agent, Tools, tools};

#[derive(Default)]
pub struct BillingSpecialist;

#[ai::agent(model = "claude-opus-5-5")]
impl Agent for BillingSpecialist {
    fn instructions(&self) -> String {
        "Investigate billing discrepancies, refunds, and invoice history.".into()
    }

    fn tools(&self) -> Tools<Self> {
        ai::tools![lookup_invoice, calculate_proration]
    }
}

pub struct SupportAgent;

#[ai::agent(model = "claude-sonnet-5-5")]
impl Agent for SupportAgent {
    fn instructions(&self) -> String {
        "Help customers with general questions and delegate billing issues.".into()
    }

    fn tools(&self) -> Tools<Self> {
        ai::tools![
            lookup_order,
            tools::agent(
                "billing_specialist",
                "Investigate billing discrepancies, refunds, and invoice history.",
                BillingSpecialist::default,
            ),
        ]
    }
}
```

<!-- Because `tools::agent` accepts any closure that constructs the sub-agent, you can capture context from the parent agent (such as a `tenant_id` or `user_id`) and forward it to the specialist: -->
`tools::agent`はサブエージェントを生成する任意のクロージャを受け入れるため、親エージェントからコンテキスト（`tenant_id`や`user_id`など）をキャプチャし、専門エージェントに渡すことができます。

```rust
fn tools(&self) -> Tools<Self> {
    let tenant_id = self.tenant_id;

    ai::tools![
        tools::agent(
            "billing_specialist",
            "Investigate billing discrepancies for the current tenant.",
            move || BillingSpecialist { tenant_id },
        ),
    ]
}
```

<!-- If the sub-agent defines a [structured output](#structured-output) type, Laravel serializes its output to JSON automatically before returning it to the parent agent. -->
サブエージェントが[structured output](#structured-output)型を定義している場合、Laravelは出力を親エージェントに返す前に自動的にJSONへシリアライズします。

<!--
> [!NOTE]
> Sub-agents can't use tools that require [human approval](#tool-approvals). If a sub-agent calls one, the tool doesn't run, and the parent agent is told that the sub-agent's call failed. Register tools that need approval on the parent agent instead.
-->
> [!NOTE]
> サブエージェントは、[human approval](#tool-approvals)を必要とするツールを使用できません。サブエージェントがそのようなツールを呼び出すと、ツールは実行されず、サブエージェントの呼び出しが失敗したことが親エージェントに通知されます。承認が必要なツールは、代わりに親エージェントに登録してください。

<a name="dynamic-and-provider-tools"></a>
<!-- ### Dynamic and provider tools -->
### Dynamic and provider tools

<!-- Beyond compile-time `#[ai::tool]` functions, Laravel supports tools whose schemas are built at runtime as well as built-in tools hosted by the AI provider. -->
Laravelは、コンパイル時の`#[ai::tool]`関数に加えて、実行時にスキーマを構築するツールや、AIプロバイダがホストする組み込みツールもサポートしています。

<a name="dynamic-tools"></a>
<!-- #### Dynamic tools -->
#### Dynamic tools

<!-- When a tool's schema is only known at runtime (like an MCP tool or a database-defined webhook), build it with `Tool::dynamic`: -->
ツールのスキーマが実行時にしかわからない場合（MCPツールやデータベースで定義されたWebhookなど）は、`Tool::dynamic`を使って構築します。

```rust
use laravel::ai::{self, Tool, ToolOutput};
use serde_json::json;

let ping = Tool::dynamic(
    "ping",
    "Check whether a service responds.",
    json!({
        "type": "object",
        "properties": { "host": { "type": "string" } },
        "required": ["host"],
    }),
    |_ctx, args| async move {
        let host = args["host"].as_str().unwrap_or_default();

        Ok(ToolOutput::text(format!("{host} is reachable.")))
    },
);

let reply = ai::agent("Check service health.")
    .tool(ping)
    .prompt("Is api.example.com reachable?")
    .await?;
```

<a name="provider-tools"></a>
<!-- #### Provider tools -->
#### Provider tools

<!-- Built-in tools executed on the AI provider's infrastructure live in `laravel::ai::tools`: -->
AIプロバイダのインフラストラクチャで実行される組み込みツールは、`laravel::ai::tools`にあります。

```rust
use laravel::ai::{Tools, tools};

let tools = Tools::new()
    .with(tools::web_search().max_uses(3))
    .with(tools::web_fetch())
    .with(tools::code_execution());
```

<!-- `ai::tools` provides `web_search()`, `web_fetch()`, `code_execution()`, and `file_search(store_ids)`. The Laravel Cloud Model Gateway doesn't run provider tools, so `laravel-cloud` refuses them before sending the request. -->
`ai::tools`は`web_search()`、`web_fetch()`、`code_execution()`、`file_search(store_ids)`を提供します。Laravel Cloud Model Gatewayはプロバイダツールを実行しないため、`laravel-cloud`はリクエストを送信する前にそれらを拒否します。

<a name="tool-choice-and-repair"></a>
<!-- ### Tool choice and repair -->
### Tool choice and repair

<!-- To force the model to call a tool on the first step, pass `ToolChoice::Required` or `ToolChoice::tool("...")` to `.tool_choice(...)` (or `ToolChoice::None` to disable tools for a prompt): -->
最初のステップでモデルにツールの呼び出しを強制するには、`.tool_choice(...)`に`ToolChoice::Required`または`ToolChoice::tool("...")`を渡します（プロンプトでツールを無効にするには`ToolChoice::None`を渡します）。

```rust
use laravel::ai::ToolChoice;

// Require the model to call at least one tool on the first step...
let response = SupportAgent { tenant_id: 7 }
    .prompt("Check order #42")
    .tool_choice(ToolChoice::Required)
    .await?;

// Or require a specific tool by name...
let response = SupportAgent { tenant_id: 7 }
    .prompt("Check order #42")
    .tool_choice(ToolChoice::tool("lookup_order"))
    .await?;
```

<!-- After the first step completes, Laravel automatically releases a forced tool choice back to automatic selection so the model can write its final answer instead of looping forever. -->
最初のステップが完了すると、Laravelは強制されたツール選択を自動的に解除して自動選択に戻します。これにより、モデルは無限にループする代わりに最終回答を生成できます。

<!-- If a model hallucinates a tool name or emits malformed arguments, you can enable `repair_unknown_tools(true)` so unknown tool names become a recoverable tool error listing the available tools. For custom repair logic, such as mapping an alias or fixing a JSON shape, attach `repair_tool_call`: -->
モデルが存在しないツール名を生成したり、不正な形式の引数を出力したりする場合は、`repair_unknown_tools(true)`を有効にすると、不明なツール名を利用可能なツールの一覧を含む回復可能なツールエラーにできます。エイリアスのマッピングやJSONの構造の修正など、独自の修復ロジックには`repair_tool_call`を指定します。

```rust
let response = SupportAgent { tenant_id: 7 }
    .prompt("Check order #42")
    .repair_tool_call(|failed| async move {
        if failed.tool_call.name == "get_order" {
            let mut fixed = failed.tool_call;

            fixed.name = "lookup_order".into();

            return Ok(Some(fixed));
        }

        Ok(None)
    })
    .await?;
```

<a name="controlling-the-step-loop"></a>
<!-- ## Controlling the step loop -->
## Controlling the step loop

<!-- Laravel runs every multi-step generation through a single step loop for both `.await` and `.stream()`. You can customize that loop in two ways: lightweight `prepare_step` and `stop_when` hooks for per-agent decisions, and reusable `Middleware` for cross-cutting concerns such as caching, budgets, guardrails, and telemetry. Both operate on the same `PendingStep` pipeline and compose together. -->
Laravelは、`.await`と`.stream()`の両方で、すべての複数ステップの生成を単一のステップループで実行します。このループは、エージェントごとの判断に使用する軽量な`prepare_step`および`stop_when`フックと、キャッシュ、予算、ガードレール、テレメトリなどの横断的な関心事に使用する再利用可能な`Middleware`の2つの方法でカスタマイズできます。どちらも同じ`PendingStep`パイプラインで動作し、組み合わせて使用できます。

<a name="preparing-steps-and-stop-conditions"></a>
<!-- ### Preparing steps and stop conditions -->
### Preparing steps and stop conditions

<!-- Use `prepare_step` when you want to inspect completed steps and adjust the next step before it goes to the provider. For example, an agent might start on a cheaper model to gather facts with read-only tools and switch to a stronger model with no tools for the final answer: -->
完了したステップを調べ、次のステップがプロバイダに送られる前に調整するには、`prepare_step`を使用します。たとえば、エージェントが低コストのモデルと読み取り専用のツールを使って事実を収集し、最終的な回答ではツールを使わず、より高性能なモデルに切り替えることができます。

```rust
use laravel::ai::{self, Agent, PendingStep, Stop};

#[derive(Default)]
pub struct ResearchAgent;

#[ai::agent(model = "claude-sonnet-5-5")]
impl Agent for ResearchAgent {
    fn instructions(&self) -> String {
        "Gather facts first, then synthesize a clear report.".into()
    }

    async fn prepare_step(&self, step: PendingStep) -> laravel::Result<PendingStep> {
        if step.number >= 3 {
            return Ok(step.with_model("claude-opus-5-5").without_any_tools());
        }

        Ok(step)
    }

    fn stop_when(&self) -> Vec<Stop> {
        vec![
            Stop::after_steps(8),
            Stop::on_token_budget(40_000),
        ]
    }
}
```

<!-- You may also attach `prepare_step` and `stop_when` to a single prompt call, passing either one `Stop` condition or a list of them: -->
`prepare_step`と`stop_when`を単一のプロンプト呼び出しに付加し、`Stop`条件を1つ、またはそのリストを渡すこともできます。

```rust
use laravel::ai::Stop;

let response = ResearchAgent
    .prompt("Summarize Q3 churn drivers.")
    .prepare_step(|step| async move {
        Ok(step.with_max_tokens(1_024))
    })
    .stop_when([
        Stop::after_steps(6),
        Stop::on_tool_call("finish"),
        Stop::on_token_budget(25_000),
    ])
    .await?;
```

<!-- In addition to `after_steps`, `on_tool_call`, and `on_token_budget`, `Stop` also provides `Stop::on_any_tool_call(["a", "b"])` and `Stop::when(|ctx| ...)` for custom predicates. -->
`after_steps`、`on_tool_call`、`on_token_budget`に加え、`Stop`は`Stop::on_any_tool_call(["a", "b"])`と、カスタム述語用の`Stop::when(|ctx| ...)`も提供します。

<!-- After the prompt finishes, inspect `response.stopped_by` to see why the loop ended: -->
プロンプトの処理が完了したら、`response.stopped_by`を調べてループが終了した理由を確認します。

```rust
use laravel::ai::StoppedBy;

match response.stopped_by {
    StoppedBy::Model => { /* The model finished normally... */ }
    StoppedBy::MaxSteps | StoppedBy::StopCondition => { /* Hit a step or stop condition limit... */ }
    StoppedBy::Middleware => { /* Halted by step middleware... */ }
    StoppedBy::Approval => { /* Paused waiting for tool approval... */ }
    _ => {}
}
```

<a name="pruning-messages"></a>
<!-- ### Pruning messages -->
### Pruning messages

<!-- Long tool-calling loops can accumulate bulky tool outputs and reasoning blocks that inflate input token costs or crowd the model's context window. Inside `prepare_step`, call `ai::prune_messages` to trim old reasoning or tool payloads from the in-memory messages sent to the model while keeping every surviving tool call paired with its result. This only affects what is sent to the provider and never deletes messages from a persisted [conversation](#conversations). -->
ツール呼び出しのループが長くなると、かさばるツール出力や推論ブロックが蓄積し、入力トークンのコストが増えたり、モデルのコンテキストウィンドウを圧迫したりすることがあります。`prepare_step`内で`ai::prune_messages`を呼び出すと、モデルに送信されるメモリ内のメッセージから古い推論やツールのペイロードを削減しつつ、残されたすべてのツール呼び出しとその結果の対応関係を維持できます。これはプロバイダに送信される内容にのみ影響し、永続化された[conversation](#conversations)からメッセージが削除されることはありません。

<!-- Pass the pruned messages to `with_messages` (for the current step only) or `replace_history` (to carry the compacted message list forward into later steps of the loop): -->
削減したメッセージを`with_messages`（現在のステップのみ）または`replace_history`（圧縮したメッセージリストをループの後続ステップに引き継ぐ場合）に渡します。

```rust
use laravel::ai::{self, Keep, PendingStep, Prune};

async fn prepare_step(&self, step: PendingStep) -> laravel::Result<PendingStep> {
    if step.messages().len() > 20 {
        let pruned = ai::prune_messages(
            step.messages(),
            &Prune::default()
                .reasoning(Keep::LastMessages(1))
                .tool_calls(Keep::LastMessages(4)),
        );

        return Ok(step.replace_history(pruned));
    }

    Ok(step)
}
```

<a name="step-middleware"></a>
<!-- ### Step middleware -->
### Step middleware

<!-- When you want to wrap the provider call itself, short-circuit it with a cached response, halt the loop early, or reuse one policy across several agents, implement `ai::Middleware`. Like HTTP middleware, each layer receives the `PendingStep` and a `Next` handle and returns a `StepResult`: -->
プロバイダの呼び出し自体をラップする場合、キャッシュされたレスポンスで呼び出しを短絡する場合、ループを早期に停止する場合、または複数のエージェントで1つのポリシーを再利用する場合は、`ai::Middleware`を実装します。HTTPミドルウェアと同様に、各レイヤーは`PendingStep`と`Next`ハンドルを受け取り、`StepResult`を返します。

```rust
use laravel::ai::{Middleware, Next, PendingStep, StepResponse, StepResult};

pub struct EnforceTokenBudget {
    pub max_tokens: u64,
}

impl Middleware for EnforceTokenBudget {
    async fn handle(&self, step: PendingStep, next: Next) -> laravel::Result<StepResult> {
        if step.usage().total_tokens() >= self.max_tokens {
            return Ok(StepResult::stop());
        }

        let result = next.run(step).await?;

        Ok(result.on_complete(|response: &StepResponse| {
            tracing::info!(
                model = %response.model,
                tokens = response.usage.total_tokens(),
                "AI step completed"
            );
        }))
    }
}
```

<!-- Attach middleware on an agent through `#[ai::agent(middleware = [...])]` or `Agent::middleware`, or per call with `.middleware(EnforceTokenBudget { max_tokens: 50_000 })` (which accepts either a single middleware or `ai::middleware![...]`): -->
エージェントにミドルウェアを追加するには、`#[ai::agent(middleware = [...])]`または`Agent::middleware`を使用します。呼び出しごとに追加するには`.middleware(EnforceTokenBudget { max_tokens: 50_000 })`を使用します（単一のミドルウェアまたは`ai::middleware![...]`を受け付けます）。

```rust
use laravel::ai::{self, Agent};

#[ai::agent(
    instructions = "You are a helpful support assistant.",
    middleware = [EnforceTokenBudget { max_tokens: 50_000 }],
)]
pub struct BudgetedSupportAgent;
```

<!-- A middleware can return `next.run(step).await?` to proceed, `StepResult::respond(response)` to short-circuit the provider with a cached or synthetic step response, or `StepResult::stop()` to end the loop cleanly with `StoppedBy::Middleware`. Use `prepare_step` and `stop_when` for rules specific to one agent; reach for `Middleware` when you need to wrap the provider call, cache responses, or reuse one policy across agents. -->
ミドルウェアは、処理を続行するには`next.run(step).await?`、キャッシュされた、または合成されたステップレスポンスでプロバイダの処理を短絡するには`StepResult::respond(response)`、`StoppedBy::Middleware`でループを正常に終了するには`StepResult::stop()`を返せます。1つのエージェントに固有のルールには`prepare_step`と`stop_when`を使用します。プロバイダの呼び出しをラップする場合、レスポンスをキャッシュする場合、または複数のエージェント間で1つのポリシーを再利用する場合は、`Middleware`を使用します。

<a name="tool-approvals"></a>
<!-- ## Tool approvals -->
## Tool approvals

<a name="requiring-approval"></a>
<!-- ### Requiring approval -->
### Requiring approval

<!-- Some tools perform sensitive or irreversible actions, such as deleting files, sending emails, or issuing refunds, and should pause for human confirmation before running. Add `approve` to `#[ai::tool]` to always require approval before the tool executes: -->
ファイルの削除、メールの送信、返金など、機密性の高い操作や取り消せない操作を行うツールは、実行前に人間の確認を得るために一時停止する必要があります。ツールの実行前に常に承認を必須にするには、`#[ai::tool]`に`approve`を追加します。

```rust
use laravel::ai;
use laravel::storage;

/// Delete a file from storage.
#[ai::tool(approve)]
async fn delete_file(path: String) -> laravel::Result<String> {
    storage::delete(&path).await?;

    Ok(format!("Deleted {path}."))
}
```

<!-- When blanket approval is too strict, pass a predicate with `approve = predicate` to inspect the proposed arguments and decide dynamically whether confirmation is needed. Predicate parameters receive shared references (`&u64`, `&String`) so checking approval never clones arguments. Returning `None` runs the tool immediately, while returning `Some(Approval::required(..))` pauses the step loop and attaches a reason for the reviewer: -->
一律の承認が厳しすぎる場合は、`approve = predicate`で述語を渡し、提案された引数を検査して、確認が必要かどうかを動的に判断します。述語のパラメータは共有参照（`&u64`、`&String`）を受け取るため、承認の確認時に引数がクローンされることはありません。`None`を返すとツールが直ちに実行され、`Some(Approval::required(..))`を返すとステップループが一時停止し、確認者向けの理由が付加されます。

```rust
use laravel::ai::{self, Approval};
use laravel::prelude::*;

use crate::models::Order;
use crate::policies::order::OrderPolicy;

/// Issue a refund for an order.
#[ai::tool(approve = requires_confirmation)]
async fn issue_refund(
    agent: &BillingAgent,
    order_id: u64,
    amount: u64,
) -> laravel::Result<String> {
    let order = Order::find_or_fail(order_id).await?;

    agent.user.authorize(OrderPolicy::refund, &order).await?;

    // Process the refund...

    Ok(format!("Refunded {amount} cents on order #{order_id}."))
}

fn requires_confirmation(
    _agent: &BillingAgent,
    order_id: &u64,
    amount: &u64,
) -> Option<Approval> {
    (*amount > 5_000).then(|| {
        Approval::required(format!(
            "Refund ${:.2} on order #{order_id}?",
            *amount as f64 / 100.0
        ))
    })
}
```

<!-- Approving a tool call doesn't check that the user is allowed to perform the action, so authorize the action inside the tool, as you would in a route handler. In this example, the `refund` method of `OrderPolicy` decides whether the user may refund the order. To learn more about writing policies, check out the [authorization guide](authorization.md#writing-policies). -->
ツール呼び出しの承認時には、ユーザーがその操作を実行する権限を持っているかは確認されません。そのため、ルートハンドラと同様に、ツール内で操作を認可してください。この例では、`OrderPolicy`の`refund`メソッドが、ユーザーが注文を返金できるかどうかを判断します。ポリシーの作成について詳しくは、認可ガイドを確認してください（[authorization guide](authorization.md#writing-policies)）。

<!-- You can also override a tool's approval setting per agent in `fn tools(&self)` using `.without_approval()` or `.require_approval(...)`: -->
`fn tools(&self)`で`.without_approval()`または`.require_approval(...)`を使用して、ツールの承認設定をエージェントごとに上書きすることもできます。

```rust
fn tools(&self) -> Tools<Self> {
    Tools::new()
        .with(send_notification::tool().without_approval())
        .with(delete_file::tool().require_approval("Deletion review required."))
}
```

<a name="resuming-after-approval"></a>
<!-- ### Inspecting and resuming approvals -->
### Inspecting and resuming approvals

<!-- When a gated tool is called, `prompt().await` pauses cleanly without executing the tool, sets `response.is_awaiting_approval()` to `true`, and populates `response.pending_approvals`. Each `PendingApproval` gives you the tool call's `id`, `tool` name, proposed `arguments`, and optional `reason`: -->
承認が必要なツールが呼び出されると、`prompt().await`はツールを実行せずに正常に一時停止し、`response.is_awaiting_approval()`を`true`に設定して、`response.pending_approvals`に値を格納します。各`PendingApproval`から、ツール呼び出しの`id`、`tool`名、提案された`arguments`、およびオプションの`reason`を取得できます。

```rust
let response = BillingAgent { user: user.clone() }
    .for_user(&user)
    .prompt("Refund $120 on order #99.")
    .await?;

if response.is_awaiting_approval() {
    for approval in &response.pending_approvals {
        // approval.id, approval.tool, approval.arguments, approval.reason...
    }
}
```

<!-- To resume a paused [conversation](#conversations), call `.for_user(&user).resume(conversation_id).approvals(decisions)` with a `Decisions` value covering every pending tool call. Because `resume` scopes the lookup to `user`, Laravel automatically enforces conversation ownership and returns `404` if another user owns the conversation: -->
一時停止した[conversation](#conversations)を再開するには、保留中のすべてのツール呼び出しを対象とする`Decisions`値を指定して`.for_user(&user).resume(conversation_id).approvals(decisions)`を呼び出します。`resume`は検索範囲を`user`に限定するため、Laravelは会話の所有権を自動的に検証し、別のユーザーが会話を所有している場合は`404`を返します。

```rust
use laravel::ai::{Decision, Decisions};

let decisions = Decisions::new()
    .with("call_abc", Decision::approve())
    .with("call_def", Decision::reject("The invoice must be retained."));

let response = BillingAgent { user: user.clone() }
    .for_user(&user)
    .resume(conversation_id)
    .approvals(decisions)
    .await?;
```

<!-- You can also edit the model's proposed arguments before running the tool, or supply a fallback for any remaining pending calls with `.approve_remaining()` or `.reject_remaining(...)`: -->
ツールを実行する前にモデルが提案した引数を編集したり、`.approve_remaining()`または`.reject_remaining(...)`を使用して残りの保留中の呼び出しに対するフォールバックを指定したりすることもできます。

```rust
use laravel::ai::Decisions;
use serde_json::json;

// Approve with edited arguments...
let decisions = Decisions::edit("call_abc", json!({ "order_id": 99, "amount": 5_000 }));

// Or approve one call and reject the rest...
let decisions = Decisions::approve("call_abc")
    .reject_remaining("Not approved.");
```

<!-- For single-call or bulk cases, `Decisions::approve(id)`, `Decisions::approve_all()`, `Decisions::reject(id, reason)`, and `Decisions::reject_all(reason)` provide concise shorthands. -->
単一の呼び出しや一括処理には、`Decisions::approve(id)`、`Decisions::approve_all()`、`Decisions::reject(id, reason)`、`Decisions::reject_all(reason)`という簡潔なショートハンドが用意されています。

<!-- If you aren't using database conversations, store `paused.messages` yourself (for example, in the session or cache) and pass them back to `resume_approvals`: -->
データベースに会話を保存していない場合は、`paused.messages`を自分で保存し（例えばセッションやキャッシュに保存します）、`resume_approvals`に渡してください。

```rust
let final_response = BillingAgent { user }
    .resume_approvals(paused.messages, decisions)
    .await?;
```

<!-- A rejection with a reason is sent back to the model as a tool result so it can adjust its plan and reply. Passing an empty reason (`""`) stops the loop cleanly without calling the model again. Every pending tool call must receive a decision; submitting stale, missing, or unknown call IDs fails with a `409` `ApprovalMismatch` error. -->
理由付きの拒否はツールの結果としてモデルに返され、モデルが計画を調整して応答できるようになります。空の理由（`""`）を渡すと、モデルを再度呼び出さずにループが正常に停止します。保留中のすべてのツール呼び出しに判断を指定する必要があります。古い呼び出しID、欠落した呼び出しID、または不明な呼び出しIDを送信すると、`409` `ApprovalMismatch`エラーが発生します。

<!-- During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.vercel()` streams, and interrupts on `.ag_ui()` streams. -->
[streaming](#streaming)中に一時停止すると、LaravelのデフォルトのSSEストリームでは`tool_approval_request`イベントが、`.vercel()`ストリームではネイティブのツール承認パートが、`.ag_ui()`ストリームでは割り込みが出力されます。

<a name="complete-approval-flow"></a>
<!-- ### Complete approval flow -->
### Complete approval flow

<!-- In a web application, a single chat endpoint can handle both new user messages and approval decisions for an existing conversation. The handler below loads the authenticated user's conversation, submits either the new message or the user's approval decisions, and returns the updated state to your frontend: -->
Webアプリケーションでは、単一のチャットエンドポイントで、新しいユーザーメッセージと既存の会話に対する承認判断の両方を処理できます。以下のハンドラは、認証済みユーザーの会話を読み込み、新しいメッセージまたはユーザーの承認判断のいずれかを送信し、更新された状態をフロントエンドに返します。

```rust
use std::collections::HashMap;

use laravel::ai::{Agent, Decision, Decisions};
use laravel::auth::Authenticated;
use laravel::prelude::*;
use serde_json::json;

use crate::ai::BillingAgent;
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct ChatInput {
    pub message: Option<String>,
    pub decisions: Option<HashMap<String, bool>>,
}

pub async fn chat(
    Authenticated(user): Authenticated<User>,
    Params(conversation_id): Params<String>,
    Valid(input): Valid<ChatInput>,
) -> laravel::Result<Json<serde_json::Value>> {
    let agent = BillingAgent { user: user.clone() }
        .for_user(&user)
        .resume(conversation_id);

    let response = if let Some(decisions) = input.decisions {
        let decisions: Decisions = decisions
            .into_iter()
            .map(|(id, approved)| match approved {
                true => (id, Decision::approve()),
                false => (id, Decision::reject("The user declined.")),
            })
            .collect();

        agent.approvals(decisions).await?
    } else if let Some(message) = input.message {
        agent.prompt(message).await?
    } else {
        return Err(laravel::abort_with(422, "Provide either a message or decisions."));
    };

    Ok(Json(json!({
        "conversation_id": response.conversation_id,
        "status": if response.is_awaiting_approval() { "awaiting_approval" } else { "complete" },
        "message": response.output,
        "approvals": response.pending_approvals,
    })))
}
```

<!-- When the response status is `awaiting_approval`, your frontend renders the pending calls in `approvals` and posts the user's choices back to the same endpoint, with `true` or `false` for each tool call ID: -->
レスポンスのステータスが`awaiting_approval`の場合、フロントエンドは`approvals`内の保留中の呼び出しを表示し、各ツール呼び出しIDに対して`true`または`false`を指定して、ユーザーの選択を同じエンドポイントにPOSTします。

```json
{
    "decisions": {
        "call_abc": true,
        "call_def": false
    }
}
```

<a name="combining-approvals-with-workflows"></a>
<!-- ### Combining approvals with workflows -->
### Combining approvals with workflows

<!-- When a tool approval might take hours or days (for example, waiting for a finance manager to review a large refund), you can pair tool approvals with durable [workflows](workflows.md). Because `Response`, `Message`, and `Decisions` all implement `Serialize` and `Deserialize`, a workflow can run the agent in one step, suspend durably with `run.wait_for` until a reviewer responds, and resume the agent in the next step without holding a queue worker open in the meantime: -->
ツールの承認に数時間または数日かかる可能性がある場合（例えば、多額の返金を財務マネージャが確認するのを待つ場合）、ツール承認を実行状態を永続化する[workflows](workflows.md)と組み合わせることができます。`Response`、`Message`、`Decisions`はいずれも`Serialize`と`Deserialize`を実装しているため、ワークフローはあるステップでエージェントを実行し、レビュー担当者が応答するまで`run.wait_for`で実行状態を保存して一時停止し、その間キューワーカーを占有することなく、次のステップでエージェントを再開できます。

```rust
use laravel::ai::{Agent, Decisions};
use laravel::queue::Queueable;
use laravel::workflow::{Run, workflow};

use crate::ai::BillingAgent;
use crate::models::User;

#[derive(Queueable)]
pub struct ProcessRefund {
    pub user: User,
    pub order_id: u64,
}

#[workflow(name = "billing.process_refund")]
impl ProcessRefund {
    async fn handle(self, run: &Run) -> laravel::Result<()> {
        let paused = run
            .step(
                "draft refund",
                BillingAgent { user: self.user.clone() }
                    .prompt(format!("Refund order #{}", self.order_id)),
            )
            .await?;

        if paused.is_awaiting_approval() {
            let token = format!("refunds.{}.approval", self.order_id);

            run.step(
                "notify manager",
                self.notify_manager(&paused.pending_approvals),
            )
            .await?;

            let decisions = run.wait_for::<Decisions>(token).await?;

            run.step(
                "finish refund",
                BillingAgent { user: self.user.clone() }
                    .resume_approvals(paused.messages, decisions),
            )
            .await?;
        }

        Ok(())
    }
}
```

<!-- When a manager reviews the pending refund in your application, your route handler delivers their `Decisions` to the waiting workflow with `workflow::resume`: -->
マネージャがアプリケーションで保留中の返金を確認すると、ルートハンドラは`workflow::resume`を使って、その`Decisions`を待機中のワークフローに渡します。

```rust
use laravel::ai::Decisions;
use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::workflow;

use crate::models::User;

pub async fn approve_refund(
    Authenticated(user): Authenticated<User>,
    Params(order_id): Params<u64>,
) -> laravel::Result<Redirect> {
    laravel::abort_unless(user.is_manager, 403)?;

    workflow::resume(
        format!("refunds.{order_id}.approval"),
        Decisions::approve_all(),
    )
    .await?;

    Ok(Redirect::back())
}
```

<!-- Because a wait token is an identifier rather than a secret, protect the approval route with [authorization](authorization.md) or a [signed URL](urls.md#signed-urls). Once `workflow::resume` delivers the decisions, Laravel wakes the workflow, replays the stored `"draft refund"` result without calling the model again, and runs `"finish refund"` to complete the agent turn. -->
待機トークンはシークレットではなく識別子であるため、[authorization](authorization.md)または[signed URL](urls.md#signed-urls)で承認ルートを保護してください。`workflow::resume`が判定結果を渡すと、Laravelはワークフローを再開し、モデルを再度呼び出さずに保存された`"draft refund"`の結果を再生して、`"finish refund"`を実行し、エージェントのターンを完了します。

<a name="images"></a>
<!-- ## Images -->
## Images

<!-- The `ai::image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `ImageResponse` gives you the raw encoded image bytes (`&[u8]`, such as PNG or JPEG) alongside its `mime_type()`, ready to return from an HTTP response, encode with `to_data_url()`, or [store on disk](#storing-images): -->
`ai::image`ヘルパは、`gemini`、`openai`、`xai`、または任意の`OpenAiCompatible`プロバイダを通じて画像を生成・編集します。返された`ImageResponse`では、`bytes()`でPNGやJPEGなどの形式にエンコードされた画像の生のバイト列（`&[u8]`）を、`mime_type()`で画像のMIMEタイプを取得できます。画像はHTTPレスポンスとして返したり、`to_data_url()`でエンコードしたり、ディスクに保存したりできます（[store on disk](#storing-images)）。

```rust
use laravel::ai;
use laravel::prelude::*;

let image = ai::image("A watercolor coffee shop at sunrise").await?;

let response = image
    .bytes()
    .to_vec()
    .with_header("content-type", image.mime_type());
```

<!-- Because `laravel::prelude::*` brings the AI extension traits into scope, you may also chain `.to_image()` directly on any string to build the same `PendingImage` request: -->
`laravel::prelude::*`によってAI拡張トレイトがスコープに取り込まれるため、任意の文字列に直接`.to_image()`をチェーンして、同じ`PendingImage`リクエストを構築することもできます。

```rust
use laravel::prelude::*;

let image = "A watercolor coffee shop at sunrise"
    .to_image()
    .landscape()
    .await?;
```

<!-- Inspect `image.usage` for reported token counts (`total_tokens()`, `image_input_tokens`, and `image_output_tokens`) alongside `image.provider` and `image.model`. -->
`image.usage`を調べると、報告されたトークン数（`total_tokens()`、`image_input_tokens`、`image_output_tokens`）を`image.provider`および`image.model`と併せて確認できます。

<a name="generating-and-editing-images"></a>
<!-- ### Generating and editing images -->
### Generating and editing images

<!-- Control the image's aspect ratio with `.square()`, `.portrait()`, `.landscape()`, or `.size("16:9")`, and choose the output quality with `ImageQuality::Low`, `ImageQuality::Medium`, or `ImageQuality::High`. Because image generation can take longer than a text call, `.timeout(...)` defaults to 120 seconds and accepts any duration span: -->
`.square()`、`.portrait()`、`.landscape()`、または`.size("16:9")`で画像のアスペクト比を制御し、`ImageQuality::Low`、`ImageQuality::Medium`、または`ImageQuality::High`で出力品質を選択できます。画像生成にはテキストの呼び出しよりも時間がかかる場合があるため、`.timeout(...)`のデフォルトは120秒で、任意の期間を指定できます。

```rust
use laravel::ai::{self, ImageQuality};
use laravel::time::ToSpan;

let image = ai::image("A donut sitting on a sunlit kitchen counter")
    .landscape()
    .quality(ImageQuality::High)
    .timeout(90.seconds())
    .await?;
```

<!-- To embed a generated image directly in an `<img>` tag or JSON response without writing it to disk first, call `to_data_url()` to encode it as a base64 `data:` URI: -->
生成された画像をディスクに書き込まずに`<img>`タグやJSONレスポンスに直接埋め込むには、`to_data_url()`を呼び出してbase64の`data:` URIにエンコードします。

```rust
let image = ai::image("A minimal logo for a weather app").await?;

let data_url = image.to_data_url();
// "data:image/png;base64,..."
```

<a name="editing-images"></a>
<!-- #### Editing images -->
#### Editing images

<!-- To edit an existing image or guide the style of a new one, attach reference images with `.attach(...)` or `.attachments([...])`. You may pass an `Attachment` from storage, a local path, a URL, raw bytes, or an `&UploadedFile` from a request directly. When editing with OpenAI, you may also pass a transparency mask with `.mask(...)`: -->
既存の画像を編集したり、新しい画像のスタイルを指定したりするには、`.attach(...)`または`.attachments([...])`で参照画像を添付します。ストレージ、ローカルパス、URL、生バイト列から作成した`Attachment`、またはリクエストから取得した`&UploadedFile`を直接渡すことができます。OpenAIで編集する場合は、`.mask(...)`で透明度マスクを渡すこともできます。

```rust
use laravel::ai::{self, Attachment};

let styled = ai::image("Make this photo look like an oil painting.")
    .attach(&input.photo)
    .landscape()
    .await?;

let edited = ai::image("Replace the background with a mountain lake.")
    .attach(Attachment::from_storage("products/mug.png"))
    .mask(Attachment::from_storage("products/mug-mask.png"))
    .provider("openai")
    .await?;
```

<a name="returning-multiple-images"></a>
<!-- #### Returning multiple images -->
#### Returning multiple images

<!-- OpenAI and xAI can return multiple images in one request when you pass `n` through `.provider_option(...)`. Inspect every generated image through `response.images`, `response.len()`, or `response.first()`: -->
OpenAIとxAIは、`.provider_option(...)`を通じて`n`を渡すと、1回のリクエストで複数の画像を返すことができます。生成された各画像は、`response.images`、`response.len()`、または`response.first()`で確認できます。

```rust
use laravel::ai;
use serde_json::json;

let response = ai::image("A minimal logo for a weather app")
    .provider("openai")
    .provider_option("openai", "n", json!(4))
    .await?;

for generated in &response.images {
    generated.store("logos").await?;
}
```

<a name="image-providers-and-failover"></a>
<!-- #### Providers and failover -->
#### Providers and failover

<!-- Override the provider or model on any call with `.provider(...)` and `.model(...)`, pass `ai::failover(["gemini", "openai"])` to fall back automatically when a provider is unavailable, or supply a runtime provider config such as `OpenAi::with_api_key(...)` or `Xai::with_api_key(...)`: -->
任意の呼び出しで`.provider(...)`と`.model(...)`を使用してプロバイダやモデルを上書きしたり、`ai::failover(["gemini", "openai"])`を渡してプロバイダが利用できない場合に自動的にフォールバックしたり、`OpenAi::with_api_key(...)`や`Xai::with_api_key(...)`などの実行時のプロバイダ設定を指定したりできます。

```rust
use laravel::ai;
use laravel::config::ai::OpenAi;

let image = ai::image("A minimalist mountain cabin at dusk")
    .provider(ai::failover(["gemini", "openai"]))
    .await?;

let custom = ai::image("A minimalist mountain cabin at dusk")
    .provider(OpenAi::with_api_key(&user.openai_key))
    .model("gpt-image-2.6-flare")
    .await?;
```

<a name="storing-images"></a>
<!-- ### Storing images -->
### Storing images

<!-- Every `ImageResponse` and `GeneratedImage` provides `.store(...)` and `.store_as(...)` to write the generated image to your configured [storage disks](filesystem.md). Both methods return a `PendingMediaStore` that writes to your default disk when awaited, or to a named disk when you chain `.disk(...)`: -->
すべての`ImageResponse`と`GeneratedImage`は、生成された画像を設定済みの[storage disks](filesystem.md)に書き込むための`.store(...)`と`.store_as(...)`を提供します。どちらのメソッドも`PendingMediaStore`を返します。これをawaitするとデフォルトのディスクに書き込み、`.disk(...)`をチェーンすると指定した名前のディスクに書き込みます。

```rust
use laravel::ai;

let image = ai::image("A vintage travel poster of Lisbon")
    .portrait()
    .await?;

let path = image.store("posters").await?;

let public_path = image
    .store_as("posters", "lisbon.png")
    .disk("public")
    .await?;
```

<!-- Because image generation can take several seconds, consider dispatching it from a [queued job](queues.md) rather than blocking an HTTP request. -->
画像の生成には数秒かかることがあるため、HTTPリクエストをブロックする代わりに、[queued job](queues.md)からディスパッチすることを検討してください。

<a name="audio"></a>
<!-- ## Audio -->
## Audio

<!-- The `ai::audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `AudioResponse` gives you the raw encoded audio file bytes (`&[u8]`, such as MP3 or WAV) alongside its `mime_type()`, ready to return from an HTTP handler, embed in an `<audio>` tag with `to_data_url()`, or [store on disk](#storing-audio): -->
`ai::audio`ヘルパは、`openai`、`gemini`、`eleven`、または任意の`OpenAiCompatible`プロバイダを使用してテキストを音声に変換します。返された`AudioResponse`では、`bytes()`でMP3やWAVなどの形式にエンコードされた音声ファイルの生のバイト列（`&[u8]`）を、`mime_type()`で音声のMIMEタイプを取得できます。音声はHTTPハンドラから返したり、`to_data_url()`を使用して`<audio>`タグに埋め込んだり、ディスクに保存したりできます（[store on disk](#storing-audio)）。

```rust
use laravel::ai;
use laravel::prelude::*;

let audio = ai::audio("Welcome to your weekly digest.").await?;

let response = audio
    .bytes()
    .to_vec()
    .with_header("content-type", audio.mime_type());
```

<!-- With `laravel::prelude::*` in scope, you may also chain `.to_audio()` directly on any string: -->
`laravel::prelude::*`がスコープ内にある場合は、任意の文字列に直接`.to_audio()`をチェーンすることもできます。

```rust
use laravel::prelude::*;

let audio = "Welcome to your weekly digest."
    .to_audio()
    .female()
    .await?;
```

<!-- Inspect `audio.usage` for reported token counts alongside `audio.provider` and `audio.model`. -->
`audio.usage`を調べると、報告されたトークン数を`audio.provider`および`audio.model`と併せて確認できます。

<a name="generating-speech"></a>
<!-- ### Generating speech -->
### Generating speech

<!-- Choose a default voice with `.female()` or `.male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.voice(...)`. You may also guide pacing, tone, or accent with `.instructions(...)`: -->
`.female()`または`.male()`でデフォルトの音声を選択するか、`.voice(...)`でプロバイダ固有の音声名またはElevenLabsの音声IDを渡します。`.instructions(...)`を使用して、話す速度、トーン、アクセントを指定することもできます。

```rust
use laravel::ai;

let audio = ai::audio("All hands on deck, the release is live!")
    .female()
    .instructions("Speak with warm enthusiasm.")
    .await?;

let custom = ai::audio("Your shipment arrives tomorrow morning.")
    .voice("nova")
    .provider("openai")
    .await?;
```

<!-- Switch providers with `.provider(...)`, pass `ai::failover(["openai", "eleven"])` for automatic failover, or pass provider-specific options such as ElevenLabs' `output_format` and `voice_settings` through `.provider_option(...)`: -->
`.provider(...)`でプロバイダを切り替えるか、`ai::failover(["openai", "eleven"])`を渡して自動フェイルオーバーを設定するか、ElevenLabsの`output_format`や`voice_settings`などのプロバイダ固有のオプションを`.provider_option(...)`で渡します。

```rust
use laravel::ai;
use serde_json::json;

let audio = ai::audio("Breaking news from the studio.")
    .female()
    .provider("eleven")
    .provider_option(
        "eleven",
        "output_format",
        json!("mp3_44100_128"),
    )
    .provider_option(
        "eleven",
        "voice_settings",
        json!({ "stability": 0.6 }),
    )
    .await?;
```

<!-- OpenAI and ElevenLabs return MP3 audio (`audio/mpeg`) by default. Gemini returns raw PCM audio that Laravel wraps into a standard WAV file (`audio/wav`) automatically so browsers and players can play it directly. -->
OpenAIとElevenLabsは、デフォルトでMP3音声（`audio/mpeg`）を返します。Geminiは生のPCM音声を返しますが、ブラウザやプレーヤーで直接再生できるように、Laravelが自動的に標準のWAVファイル（`audio/wav`）に変換します。

<a name="storing-audio"></a>
<!-- ### Storing audio -->
### Storing audio

<!-- Store generated audio on your application's [storage disks](filesystem.md) with `.store(...)` or `.store_as(...)`. Chain `.disk(...)` before awaiting to write to a named disk such as `public` or `s3`: -->
`.store(...)`または`.store_as(...)`を使用して、生成された音声をアプリケーションの[storage disks](filesystem.md)に保存します。`public`や`s3`などの名前付きディスクに書き込むには、awaitする前に`.disk(...)`をチェーンします。

```rust
use laravel::ai;

let audio = ai::audio("Thanks for subscribing.").female().await?;

let path = audio.store("announcements").await?;

let public_path = audio
    .store_as("announcements", "welcome.mp3")
    .disk("public")
    .await?;
```

<a name="transcriptions"></a>
<!-- ## Transcriptions -->
## Transcriptions

<!-- The `ai::transcribe` helper converts spoken audio into text using `openai`, `gemini`, `eleven`, or any `OpenAiCompatible` provider. For example, a podcast or meeting tool can accept an uploaded recording and transcribe it directly with `ai::transcribe` or by chaining `.to_transcription()` on an `UploadedFile` or `Attachment`: -->
`ai::transcribe`ヘルパは、`openai`、`gemini`、`eleven`、または任意の`OpenAiCompatible`プロバイダを使用して、音声をテキストに変換します。例えば、ポッドキャストや会議ツールでは、アップロードされた録音を受け取り、`ai::transcribe`を使用するか、`UploadedFile`または`Attachment`に`.to_transcription()`をチェーンして直接文字起こしできます。

```rust
use laravel::prelude::*;

let transcript = input.recording.to_transcription().await?;

// transcript.text -> "Welcome to episode twelve..."
```

<!-- Inspect `transcript.usage` for reported token counts and optional audio duration (`transcript.usage.audio_seconds`) alongside `transcript.provider` and `transcript.model`. -->
`transcript.usage`を確認すると、`transcript.provider`と`transcript.model`に加えて、報告されたトークン数と、存在する場合は音声の長さ（`transcript.usage.audio_seconds`）を確認できます。

<a name="transcribing-audio"></a>
<!-- ### Transcribing audio -->
### Transcribing audio

<!-- Pass any `Attachment` or `&UploadedFile` to `ai::transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy: -->
ストレージのファイル、ローカルパス、生のバイト列、リモートURLなど、任意の`Attachment`または`&UploadedFile`を`ai::transcribe`に渡します。話されている言語があらかじめわかっている場合は、ISO-639-1言語コードを指定して`.language(...)`をチェーンすると、精度が向上します。

```rust
use laravel::ai::{self, Attachment};
use laravel::time::ToSpan;

let transcript = ai::transcribe(
    Attachment::from_storage("recordings/call.mp3"),
)
.language("en")
.timeout(60.seconds())
.await?;
```

<!-- Override the provider or model with `.provider(...)` and `.model(...)`, or pass `ai::failover(["openai", "gemini"])` to fall back automatically when a provider is unavailable. -->
`.provider(...)`と`.model(...)`でプロバイダまたはモデルを上書きするか、`ai::failover(["openai", "gemini"])`を渡して、プロバイダを利用できない場合に自動的にフォールバックします。

<a name="speaker-diarization"></a>
<!-- ### Speaker diarization -->
### Speaker diarization

<!-- When an audio recording contains multiple voices, chain `.diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.segments` to read each `TranscriptionSegment`: -->
録音に複数の話者の声が含まれる場合は、`.diarize()`をチェーンすると、各発話の話者を識別するタイムスタンプ付きのセグメントを取得できます。`transcript.segments`を反復処理して、各`TranscriptionSegment`を読み取ります。

```rust
use laravel::ai::{self, Attachment};

let transcript = ai::transcribe(
    Attachment::from_storage("meetings/standup.mp3"),
)
.diarize()
.provider("gemini")
.await?;

for segment in &transcript.segments {
    println!(
        "[{:.1}s - {:.1}s] {}: {}",
        segment.start_seconds,
        segment.end_seconds,
        segment.speaker,
        segment.text,
    );
}
```

<!-- Gemini (`gemini-3.5-transcribe`) and ElevenLabs (`scribe_v2`) support speaker diarization on their default models. OpenAI's default `gpt-transcribe` model does not support diarization, so select `gpt-4o-transcribe-diarize` when diarizing with OpenAI: -->
Gemini（`gemini-3.5-transcribe`）とElevenLabs（`scribe_v2`）は、デフォルトモデルで話者分離をサポートしています。OpenAIのデフォルトの`gpt-transcribe`モデルは話者分離をサポートしていないため、OpenAIで話者分離を行う場合は`gpt-4o-transcribe-diarize`を選択してください。

```rust
let transcript = ai::transcribe(&input.recording)
    .diarize()
    .provider("openai")
    .model("gpt-4o-transcribe-diarize")
    .await?;
```

<a name="embeddings"></a>
<!-- ## Embeddings -->
## Embeddings

<!-- Vector embeddings turn text, images, audio, and documents into dense numeric arrays that capture semantic meaning, powering semantic search, recommendations, and retrieval-augmented generation (RAG). You can generate embeddings for a single input or thousands of chunks, cache them automatically, store them in PostgreSQL or MariaDB vector columns, and search them directly from your models or agents. -->
ベクトル埋め込みは、テキスト、画像、音声、ドキュメントを意味を捉えた高密度の数値配列に変換し、セマンティック検索、レコメンデーション、検索拡張生成（RAG）を実現します。単一の入力から数千のチャンクまで埋め込みを生成し、自動的にキャッシュして、PostgreSQLまたはMariaDBのベクトルカラムに保存し、モデルやエージェントから直接検索できます。

<a name="generating-embeddings"></a>
<!-- ### Generating embeddings -->
### Generating embeddings

<!-- When you need a single vector, call `ai::embed` and await it. The returned `EmbeddingResponse` holds the `embedding`, `usage`, `provider`, `model`, and `cached` flag, and you can store `response.embedding` directly in a [vector column](#querying-embeddings): -->
単一のベクトルが必要な場合は、`ai::embed`を呼び出してawaitします。返される`EmbeddingResponse`には、`embedding`、`usage`、`provider`、`model`、および`cached`フラグが含まれ、`response.embedding`を[vector column](#querying-embeddings)に直接保存できます。

```rust
use laravel::ai;
use laravel::model::create;

use crate::models::Document;

let response = ai::embed("Napa Valley has great wine.").await?;

let document = create!(Document {
    title: "Napa Valley Guide",
    content: "Napa Valley has great wine.",
    embedding: response.embedding,
})
.await?;
```

<!-- When `laravel::prelude::*` is in scope, you can also chain `.to_embedding()` directly on any string, `UploadedFile`, or `Attachment` as a convenient shortcut, with all the same builder methods available: -->
`laravel::prelude::*`がスコープ内にある場合は、便利なショートカットとして、任意の文字列、`UploadedFile`、または`Attachment`に`.to_embedding()`を直接チェーンすることもできます。同じビルダメソッドをすべて使用できます。

```rust
use laravel::prelude::*;

let response = "Napa Valley has great wine."
    .to_embedding()
    .dimensions(1536)
    .for_document()
    .cache()
    .await?;
```

<a name="embedding-multiple-inputs"></a>
<!-- #### Embedding multiple inputs -->
#### Embedding multiple inputs

<!-- When you are indexing multiple paragraphs or documents at once, pass any iterator of strings to `ai::embeddings`. Laravel sends them together and returns an `EmbeddingsResponse` whose `embeddings` field matches your input order: -->
複数の段落やドキュメントを一度にインデックス化する場合は、文字列のイテレータを`ai::embeddings`に渡します。Laravelはそれらをまとめて送信し、`embeddings`フィールドが入力順序に対応する`EmbeddingsResponse`を返します。

```rust
use laravel::ai;

let response = ai::embeddings([
    "Napa Valley has great wine.",
    "Laravel is a Rust web framework.",
])
.dimensions(1536)
.provider("openai")
.model("text-embedding-3-small")
.await?;

for embedding in &response.embeddings {
    // Store each vector alongside its document...
}
```

<!-- With `laravel::prelude::*` in scope, you can also call `.to_embeddings()` directly on a slice, array, or `Vec` of strings. -->
`laravel::prelude::*`がスコープ内にある場合は、文字列のスライス、配列、または`Vec`で`.to_embeddings()`を直接呼び出すこともできます。

<a name="document-and-query-hints"></a>
<!-- #### Document and query hints -->
#### Document and query hints

<!-- When indexing articles for search, call `for_document` on the article and `for_query` on the search term. Models like Gemini and Amazon Nova use this hint to distinguish indexed content from search queries: -->
検索用に記事をインデックス化する場合は、記事に対して`for_document`を、検索語に対して`for_query`を呼び出します。GeminiやAmazon Novaのようなモデルは、このヒントを使ってインデックス化されたコンテンツと検索クエリを区別します。

```rust
use laravel::ai;

let doc_embedding = ai::embed("Napa Valley has great wine.")
    .for_document()
    .await?;

let query_embedding = ai::embed("best wineries in Napa")
    .for_query()
    .await?;
```

<!-- If you're grouping articles by topic instead of searching them, you may tell Gemini how you plan to use the embeddings with `purpose`: -->
記事を検索するのではなくトピックごとにグループ化する場合は、`purpose`を使って埋め込みの使用目的をGeminiに伝えることができます。

```rust
use laravel::ai::{self, EmbeddingPurpose};

let articles = ai::embeddings(["Growing wine grapes", "Choosing a vineyard"])
    .provider("gemini")
    .purpose(EmbeddingPurpose::Clustering)
    .await?;
```

<a name="per-request-embedding-options"></a>
<!-- #### Per-request providers and options -->
#### Per-request providers and options

<!-- If your customers supply their own API keys, you may configure the provider for a single request. You may also set a timeout, HTTP headers, and provider options: -->
顧客が独自のAPIキーを提供する場合は、単一のリクエストに対してプロバイダを設定できます。タイムアウト、HTTPヘッダー、プロバイダオプションを設定することもできます。

```rust
use laravel::ai;
use laravel::config::ai::OpenAi;
use laravel::time::ToSpan;
use serde_json::json;

let response = ai::embed("Summarize quarterly revenue trends.")
    .provider(OpenAi::with_api_key("user-openai-key"))
    .timeout(30.seconds())
    .header("X-Tenant-Id", "acme")
    .provider_option("openai", "user", json!("user-42"))
    .await?;
```

<a name="openai-compatible-embedding-endpoints"></a>
<!-- #### OpenAI-compatible endpoints -->
#### OpenAI-compatible endpoints

<!-- For OpenAI-compatible endpoints (such as LM Studio, vLLM, Mistral, or OpenRouter), configure an `embedding_model` on `OpenAiCompatible` in `src/app.rs`. If you leave `embedding_dimensions` unset and omit `.dimensions(..)`, Laravel omits the `dimensions` parameter so the endpoint uses the model's native dimensions: -->
OpenAI互換のエンドポイント（LM Studio、vLLM、Mistral、OpenRouterなど）では、`src/app.rs`の`OpenAiCompatible`に`embedding_model`を設定します。`embedding_dimensions`を未設定のままにして`.dimensions(..)`を省略すると、Laravelは`dimensions`パラメータを省略し、エンドポイントはモデル固有の次元数を使用します。

```rust
use laravel::config::ai::{Ai, OpenAiCompatible};

.with_config(|config, env| {
    let mut ai = Ai::from_env(env);

    ai.add_provider(
        "local",
        OpenAiCompatible::new("http://localhost:1234/v1")
            .embedding_model("text-embedding-qwen3-embedding-0.6b")
            .embedding_dimensions(1024),
    );

    config.set(ai);
})
```

<!--
> [!NOTE]
> Anthropic does not offer an embeddings endpoint, so `AI_EMBEDDINGS_PROVIDER` defaults to `laravel-cloud` even when `AI_PROVIDER` is `anthropic`. Set `AI_EMBEDDINGS_PROVIDER` to `laravel-cloud`, `openai`, `gemini`, `ollama`, or another embedding-capable provider in `.env`.
-->
> [!NOTE]
> Anthropicは埋め込みエンドポイントを提供していないため、`AI_PROVIDER`が`anthropic`の場合でも、`AI_EMBEDDINGS_PROVIDER`のデフォルトは`laravel-cloud`です。`.env`で、`AI_EMBEDDINGS_PROVIDER`に`laravel-cloud`、`openai`、`gemini`、`ollama`、または埋め込みに対応した別のプロバイダを設定してください。

<a name="multimodal-embeddings"></a>
<!-- ### Multimodal embeddings -->
### Multimodal embeddings

<!-- Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings. -->
マルチモーダル埋め込みを使用すると、ファイルにキャプションや文字起こしがなくても、プレーンテキストで写真、音声、動画を検索できます。Laravel Cloud（デフォルトで`amazon/nova-2-multimodal-embeddings`を使用）とGemini（`gemini-embedding-2`）はいずれもマルチモーダル埋め込みをサポートしています。

<!-- For example, you can embed a photo from storage as an [attachment](#attachments), store its vector in your database, and later search your photos using plain text: -->
例えば、ストレージの写真を[attachment](#attachments)として埋め込み、そのベクトルをデータベースに保存して、後でプレーンテキストを使用して写真を検索できます。

```rust
use laravel::ai::{self, Attachment};
use laravel::model::create;

use crate::models::Photo;

// Embed and store a photo...
let response = ai::embed(Attachment::from_storage("vineyard.jpg"))
    .for_document()
    .await?;

let photo = create!(Photo {
    path: "vineyard.jpg",
    embedding: response.embedding,
})
.await?;

// Later, find matching photos using plain text...
let photos = Photo::query()
    .similar_to(Photo::embedding, "Grapevines at sunset", 0.5)
    .limit(10)
    .get()
    .await?;
```

<!-- You can also mix text and media files in a single batch by chaining `input` for each attachment. Laravel returns a separate vector for each item in the order you supplied it: -->
各添付ファイルに対して`input`をチェーンすることで、テキストとメディアファイルを単一のバッチに混在させることもできます。Laravelは、指定された順序で各項目に個別のベクトルを返します。

```rust
let batch = ai::embeddings(["A vineyard at sunset."])
    .input(Attachment::from_storage("vineyard.jpg"))
    .input(Attachment::from_path("resources/interview.wav"))
    .input(Attachment::from_path("resources/tour.mp4"))
    .provider("laravel-cloud")
    .await?;

for embedding in &batch.embeddings {
    // Store each vector alongside its item...
}
```

<!-- Gemini's `gemini-embedding-2` model also supports PDFs and can combine a photo and its caption into a single vector using `EmbeddingInput::multimodal`: -->
Geminiの`gemini-embedding-2`モデルはPDFもサポートしており、`EmbeddingInput::multimodal`を使用して写真とそのキャプションを単一のベクトルにまとめることができます。

```rust
use laravel::ai::EmbeddingInput;

let joint = ai::embed(EmbeddingInput::multimodal(
    "A vineyard at sunset.",
    [Attachment::from_storage("vineyard.jpg")],
))
.provider("gemini")
.await?;
```

<!-- Local and stored files are read when the request runs, and their contents are hashed into the cache key when [embedding caching](#caching-embeddings) is enabled. -->
ローカルファイルと保存済みのファイルはリクエストの実行時に読み込まれます。[embedding caching](#caching-embeddings)が有効な場合は、その内容がハッシュ化されてキャッシュキーに組み込まれます。

<!--
> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.
-->
> [!NOTE]
> Laravel Cloudでは、添付ファイルをリモートURLではなく、バイト列、ローカルパス、またはストレージディスクから渡し、音声と動画のクリップを30秒以下にしてください。また、バッチ内のエンコード済みファイルの合計サイズが10 MiBを超える場合は、より小さなバッチに分割してください（[smaller batches](#batching-and-streaming)）。

<a name="querying-embeddings"></a>
<!-- ### Querying embeddings -->
### Querying embeddings

<!-- You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you're using PostgreSQL, install `pgvector` on your server. Then, enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension. -->
埋め込みは、PostgreSQLまたはMariaDB 11.7以降の[vector column](schema.md#vector-columns)に保存できます。PostgreSQLを使用する場合は、サーバに`pgvector`をインストールしてください。その後、テーブルを作成する前に、[migration](migrations.md)で拡張機能を有効にします。MariaDBは拡張機能なしでベクトルをサポートしています。

<!-- The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default: -->
カラムの次元数は、モデルが返すベクトルの次元数と一致する必要があります。たとえば、OpenAIの`text-embedding-3-small`はデフォルトで1,536次元を返します。

```rust
use laravel::db::{Driver, Transaction};

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    if tx.driver() == Driver::Postgres {
        tx.schema().ensure_vector_extension().await?;
    }

    tx.schema()
        .create("documents", |table| {
            table.id();
            table.string("title");
            table.text("content");
            table.boolean("published").default(false);
            table.vector("embedding", 1536).index();
            table.timestamps();
        })
        .await
}
```

<!-- Declare the column as `laravel::db::Vector` on your [model](models.md): -->
[model](models.md)でカラムを`laravel::db::Vector`として宣言します。

```rust
use laravel::db::Vector;
use laravel::model::model;

#[model]
pub struct Document {
    pub id: i64,
    pub title: String,
    pub content: String,
    pub published: bool,
    pub embedding: Vector,
}
```

<!-- When inserting a document with the [query builder](queries.md), pass its text to `db::vector`. Laravel generates the embedding before inserting the row. If you've already generated the embedding, you may pass `response.embedding` directly to `values!` instead: -->
[query builder](queries.md)を使用してドキュメントを挿入する場合は、そのテキストを`db::vector`に渡します。Laravelは行を挿入する前に埋め込みを生成します。すでに埋め込みを生成している場合は、代わりに`response.embedding`を`values!`に直接渡すことができます。

```rust
use laravel::db::{self, values};

db::table("documents")
    .insert(values! {
        title: "Napa Valley Guide",
        content: "Napa Valley has great wine.",
        published: true,
        embedding: db::vector("Napa Valley has great wine."),
    })
    .await?;
```

<!-- When you pass a string to `similar_to` or `cosine_distance`, Laravel generates and caches the query embedding for you: -->
`similar_to`または`cosine_distance`に文字列を渡すと、Laravelがクエリの埋め込みを生成してキャッシュします。

```rust
use crate::models::Document;

let documents = Document::query()
    .similar_to(Document::embedding, "best wineries in Napa Valley", 0.4)
    .limit(10)
    .get()
    .await?;
```

<!-- You may also pass an `Embedding`, `EmbeddingResponse`, `db::Vector`, or `&[f32]` to either method. To retrieve the distance alongside each title, use the query builder. Laravel embeds the search term only once, even though the query uses the distance three times: -->
どちらのメソッドにも、`Embedding`、`EmbeddingResponse`、`db::Vector`、または`&[f32]`を渡すこともできます。各タイトルとともに距離を取得するには、クエリビルダを使用します。クエリでは距離を3回使用していますが、Laravelが検索語の埋め込みを生成するのは1回だけです。

```rust
use laravel::db;

use crate::models::Document;

let distance = Document::embedding.cosine_distance("best wineries in Napa Valley");

let documents: Vec<(String, f64)> = db::table("documents")
    .select(("title", distance.clone().alias("distance")))
    .filter(distance.clone().le(0.3))
    .order_by(distance)
    .limit(10)
    .get()
    .await?;
```

<a name="similarity-search-tool"></a>
<!-- ### Similarity search tool -->
### Similarity search tool

<!-- Because letting an agent search a database table by similarity is such a common need, Laravel includes a built-in `tools::similarity_search` tool so you don't have to write a custom querying tool yourself. Pass the model's vector column to `tools::similarity_search`, and the tool returns matching records to the agent with the vector column stripped. Use `query` to restrict which records the agent may read, such as limiting results to published articles: -->
エージェントにデータベーステーブルを類似度で検索させることはよくあるため、Laravelには組み込みの`tools::similarity_search`ツールが用意されており、カスタムのクエリツールを自分で作成する必要はありません。モデルのベクトルカラムを`tools::similarity_search`に渡すと、ツールは一致するレコードからベクトルカラムを除いてエージェントに返します。`query`を使用すると、たとえば結果を公開済みの記事に限定するなど、エージェントが読み取れるレコードを制限できます。

```rust
use laravel::ai::{self, Agent, Tools, tools};

use crate::models::Document;

pub struct DocsAgent;

#[ai::agent(model = "claude-sonnet-5-5")]
impl Agent for DocsAgent {
    fn instructions(&self) -> String {
        "Answer questions using the documentation search tool.".into()
    }

    fn tools(&self) -> Tools<Self> {
        ai::tools![
            tools::similarity_search(Document::embedding)
                .min_similarity(0.5)
                .limit(10)
                .query(|q| q.filter(Document::published.eq(true)))
                .description("Search published documentation articles."),
        ]
    }
}
```

<!-- If you'd like to choose which fields the agent receives, pass a closure to `tools::similarity_search_using`. For example, a tool that recommends articles may only need to return their titles: -->
エージェントが受け取るフィールドを選択するには、`tools::similarity_search_using`にクロージャを渡します。たとえば、記事を推薦するツールでは、タイトルだけを返せば十分な場合があります。

```rust
use laravel::ai::{self, tools};

use crate::models::Document;

let search = tools::similarity_search_using(
    "search_docs",
    "Find published articles to recommend.",
    |query| async move {
        Document::query()
            .filter(Document::published.eq(true))
            .similar_to(Document::embedding, query, 0.5)
            .limit(5)
            .pluck(Document::title)
            .await
    },
);

let reply = ai::agent("Answer questions about our docs.")
    .tool(search)
    .prompt("Which articles cover Redis configuration?")
    .await?;
```

<a name="caching-embeddings"></a>
<!-- ### Caching embeddings -->
### Caching embeddings

<!-- Repeatedly embedding identical queries or unchanged paragraphs wastes latency and API spend. You can enable global embedding caching through environment variables in `.env`: -->
同じクエリや変更されていない段落の埋め込みを繰り返し生成すると、時間と API 費用が無駄になります。`.env`の環境変数を使って、埋め込みのキャッシュをグローバルに有効にできます。

```ini
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

<!-- When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order. -->
キャッシュが有効な場合、埋め込みはデフォルトで30日間保存されます。キーはプロバイダ、モデル、次元数、目的、プロバイダオプション、入力内容から生成されます（リクエストごとの HTTP ヘッダは含まれません）。`AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true`（デフォルト）の場合、バッチ内の各入力はそれぞれ固有のキーでキャッシュされます。バッチに埋め込みを生成済みの入力が含まれている場合、Laravel はキャッシュヒットした項目を一度のラウンドトリップで読み込み、キャッシュミスした項目だけをプロバイダにリクエストし、最終的なベクトルを元の順序に並べ直します。

<!-- You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on: -->
単一の呼び出しに対してキャッシュを有効にしたり、任意の TTL やキャッシュストアを選択したり、グローバルキャッシュが有効な場合にキャッシュを無効にしたりすることもできます。

```rust
use laravel::ai;
use laravel::time::ToSpan;

// Cache with the default 30-day TTL...
let cached = ai::embeddings(["Napa Valley has great wine."])
    .cache()
    .await?;

// Cache for a custom duration on a specific cache store...
let query = ai::embed("best wineries in Napa Valley")
    .cache_for(1.hour())
    .cache_store("redis")
    .await?;

// Bypass caching when global caching is enabled...
let fresh = ai::embed("live breaking update")
    .without_cache()
    .await?;
```

<a name="batching-and-streaming"></a>
<!-- ### Batching and streaming -->
### Batching and streaming

<!-- When you are generating hundreds or thousands of embeddings at a time, such as backfilling a table in a [queued job](queues.md) or console command, Laravel automatically splits large batches to stay within each provider's per-request limit (96 inputs on Laravel Cloud, 100 on Gemini, and 2,048 on OpenAI). You can also chain `batch` and `concurrency` to send smaller chunks in parallel while keeping the returned vectors in your original order: -->
[queued job](queues.md)やコンソールコマンドでテーブルをバックフィルする場合など、一度に数百から数千の埋め込みを生成する際、Laravel は各プロバイダのリクエストごとの上限（Laravel Cloud では96件、Gemini では100件、OpenAI では2,048件の入力）を超えないように、大きなバッチを自動的に分割します。`batch`と`concurrency`をチェーンして、返されるベクトルの元の順序を維持しながら、より小さなチャンクを並列に送信することもできます。

```rust
use laravel::ai;

let response = ai::embeddings(document_chunks)
    .batch(256)
    .concurrency(4)
    .await?;
```

<!-- Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.deduplicate(false)` if you want every element sent verbatim. -->
Laravel はデフォルトで、単一のバッチ内の同一の入力を重複排除します。各入力の埋め込みを一度だけ生成し、そのベクトルを一致するすべての位置に展開します。すべての要素をそのまま送信する場合は、`.deduplicate(false)`を渡してください。

<!-- When indexing a large dataset, you can call `stream` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `EmbeddingBatch` includes the `offset` of its first input so you can match each vector back to its original model: -->
大規模なデータセットのインデックスを作成する際は、`stream`を呼び出すことで、すべてのチャンクの完了を待たずに、各バッチの完了後すぐに永続化できます。並行して処理されるバッチは順不同で完了する可能性があるため、各`EmbeddingBatch`には最初の入力の`offset`が含まれており、各ベクトルを元のモデルに対応付けることができます。

```rust
use futures_util::StreamExt;
use laravel::ai;
use laravel::model::update;

use crate::models::Document;

let mut documents = Document::query().get().await?;

let contents: Vec<String> = documents
    .iter()
    .map(|doc| doc.content.clone())
    .collect();

let mut stream = ai::embeddings(contents)
    .batch(256)
    .concurrency(4)
    .stream();

while let Some(chunk) = stream.next().await {
    let chunk = chunk?;

    for (index, embedding) in chunk.embeddings.into_iter().enumerate() {
        let document = &mut documents[chunk.offset + index];

        update!(document { embedding }).await?;
    }
}
```

<!-- Because `Embedding`, `EmbeddingResponse`, and `EmbeddingsResponse` implement `Serialize` and `Deserialize`, you can also return embeddings directly from durable [workflow](workflows.md) steps so retries never re-bill completed embedding work. -->
`Embedding`、`EmbeddingResponse`、`EmbeddingsResponse`は`Serialize`と`Deserialize`を実装しているため、永続的な[workflow](workflows.md)ステップから埋め込みを直接返すこともできます。これにより、再試行時に完了済みの埋め込み処理に対して再び課金されることはありません。

<a name="classification"></a>
<!-- ## Classification -->
## Classification

<!-- When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly. -->
アプリケーションで高速なルーティング、スパムフィルタリング、モデレーション、トリアージの判断が必要な場合、チャットモデルにプロンプトを送り、文章を解析すると、遅延が生じ、処理が不安定になります。分類モデルは、型付きの質問に対してテキスト、構造化された JSON、または画像を評価し、較正された確率を直接返します。

<!-- Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`). -->
Laravelはデフォルトで分類の呼び出しを`laravel-cloud`（`cloudflare/clef-2`）にルーティングし、TypeSafe（`jev-1.14.0`）とGoogle Gemini（`gemini-decision-2`）にも対応しています。

<a name="yes-no-decisions"></a>
<!-- ### Yes / no decisions -->
### Yes / no decisions

<!-- To ask a yes/no question about text, a file upload, or an attachment, call `ai::classify` with `.decide(...)`. Awaiting returns a `ClassificationResponse<BooleanAnswer>` that derefs directly to `BooleanAnswer`, giving you `probability`, `is_true()`, `is_false()`, `is_true_above(threshold)`, `is_false_above(threshold)`, and `is_confident(threshold)`: -->
テキスト、アップロードされたファイル、または添付ファイルについて yes/no の質問をするには、`ai::classify` を `.decide(...)` とともに呼び出します。await すると、`BooleanAnswer` に直接デリファレンスされる `ClassificationResponse<BooleanAnswer>` が返され、`probability`、`is_true()`、`is_false()`、`is_true_above(threshold)`、`is_false_above(threshold)`、`is_confident(threshold)` を利用できます。

```rust
use laravel::ai;

let spam = ai::classify(&comment.body)
    .decide("Is this comment spam?")
    .await?;

if spam.is_true_above(0.85) {
    // Hold the comment for moderation...
}
```

<!-- When `laravel::prelude::*` is in scope, you can also chain `.decide(...)` directly onto any string, `UploadedFile`, or `Attachment`. Awaiting returns a plain `bool` (using a `0.5` threshold by default), and you can tighten the threshold with `.threshold(...)`, clarify criteria with `.if_true(...)` and `.if_false(...)`, or call `.answer()` before awaiting to inspect the full `BooleanAnswer`: -->
`laravel::prelude::*` がスコープ内にある場合は、任意の文字列、`UploadedFile`、または `Attachment` に直接 `.decide(...)` をチェーンすることもできます。await すると通常の `bool` が返されます（デフォルトでは `0.5` のしきい値を使用します）。また、`.threshold(...)` でしきい値を厳しくしたり、`.if_true(...)` と `.if_false(...)` で基準を明確にしたり、await する前に `.answer()` を呼び出して `BooleanAnswer` 全体を確認したりできます。

```rust
use laravel::prelude::*;

if comment.body
    .decide("Is this comment spam?")
    .threshold(0.85)
    .await?
{
    // Hold the comment for moderation...
}
```

<a name="choosing-an-option"></a>
<!-- ### Choosing an option -->
### Choosing an option

<!-- To classify input into one of several categories, call `.choose(...)` on `ai::classify`. Awaiting returns a `ClassificationResponse<ChoiceAnswer<String>>` that derefs to `ChoiceAnswer<String>`, exposing the winning `choice`, its `probability`, `confidence`, `is_confident(threshold)`, and `probability_of(key)`: -->
入力を複数のカテゴリのいずれかに分類するには、`ai::classify` に対して `.choose(...)` を呼び出します。await すると、`ChoiceAnswer<String>` にデリファレンスされる `ClassificationResponse<ChoiceAnswer<String>>` が返され、選択された `choice`、その `probability`、`confidence`、`is_confident(threshold)`、`probability_of(key)` にアクセスできます。

```rust
use laravel::ai;

let team = ai::classify(&ticket.body)
    .choose("Which team should handle this?", [
        "billing",
        "shipping",
        "technical",
    ])
    .await?;

// team.choice                    -> "shipping"
// team.probability               -> 0.94
// team.probability_of("billing") -> Some(0.04)
```

<!-- When `laravel::prelude::*` is in scope, you can also chain `.decide(question, input)` directly onto an array, slice, or `Vec` of strings, `(key, description)` pairs, or `#[derive(ai::Choice)]` enums to get the winning item back directly: -->
`laravel::prelude::*` がスコープ内にある場合は、文字列、`(key, description)` のペア、または `#[derive(ai::Choice)]` 列挙型の配列、スライス、`Vec` に直接 `.decide(question, input)` をチェーンして、選択された項目を直接取得することもできます。

```rust
use laravel::prelude::*;

let team = ["billing", "shipping", "technical"]
    .decide("Which team should handle this?", &ticket.body)
    .await?;
```

<!-- For models or custom structs, chain `.by(...)` to supply each item's label and optionally `.describe(...)` to give the model extra criteria. Awaiting returns a reference to the winning item in the slice: -->
モデルまたはカスタム構造体の場合は、`.by(...)` をチェーンして各項目のラベルを指定し、必要に応じて `.describe(...)` でモデルに追加の基準を与えます。await すると、スライス内の選択された項目への参照が返されます。

```rust
use laravel::prelude::*;

let department = departments
    .decide("Which department should handle this?", &ticket.body)
    .by(|d| &d.name)
    .describe(|d| &d.description)
    .await?;
```

<!-- If you want to handle low-confidence results explicitly, chain `.threshold(...)` before awaiting. The return type becomes `Option<...>` and resolves to `None` when the winning option's probability falls below your threshold: -->
信頼度の低い結果を明示的に処理する場合は、await する前に `.threshold(...)` をチェーンします。戻り値の型は `Option<...>` になり、選択された選択肢の確率がしきい値を下回ると `None` になります。

```rust
let team = ["billing", "shipping", "technical"]
    .decide("Which team should handle this?", &ticket.body)
    .threshold(0.8)
    .await?;

if let Some(team) = team {
    // Assign the ticket to the chosen team...
}
```

<!-- Call `.answer()` before awaiting any collection decision to inspect the full `ChoiceAnswer<String>` probability distribution instead. -->
代わりに `ChoiceAnswer<String>` の確率分布全体を確認するには、コレクションの判定を await する前に `.answer()` を呼び出します。

<a name="rating-on-a-scale"></a>
<!-- ### Rating on a scale -->
### Rating on a scale

<!-- To score input along an ordered scale, call `.rate(...)` on `ai::classify` with either labeled levels or a count like `5usize` (which creates numbered levels `"1"` through `"5"`). Awaiting returns a `ClassificationResponse<ScoreAnswer>` that derefs to `ScoreAnswer`. The `score` field is a probability-weighted position along your ordered levels (so it may fall between two levels), `normalized()` scales it into `0.0..=1.0`, and `top_level()` / `top_label()` return the most probable level: -->
順序付きの尺度に沿って入力を採点するには、`ai::classify`で`.rate(...)`を呼び出し、ラベル付きのレベルまたは`5usize`のような個数を指定します（`"1"`から`"5"`までの番号付きレベルが作成されます）。awaitすると、`ScoreAnswer`にデリファレンスされる`ClassificationResponse<ScoreAnswer>`が返されます。`score`フィールドは、順序付きレベル上の確率で重み付けされた位置を表し（そのため、2つのレベルの間になる場合があります）、`normalized()`はそれを`0.0..=1.0`にスケーリングします。`top_level()` / `top_label()`は最も確率の高いレベルを返します。

```rust
use laravel::ai;

let clarity = ai::classify(&draft.body)
    .rate("How clear are the instructions?", [
        "Unclear",
        "Adequate",
        "Crystal clear",
    ])
    .await?;

// clarity.score        -> 1.24 (probability-weighted position across levels 0..=2)
// clarity.top_level()  -> Some(1)
// clarity.top_label()  -> Some("Adequate")
// clarity.normalized() -> 0.62 (score as a fraction of the highest level)

if !clarity.meets_normalized(0.7) {
    // Flag the draft for editing...
}
```

<a name="asking-multiple-questions"></a>
<!-- ### Asking multiple questions -->
### Asking multiple questions

<!-- When you want to evaluate several criteria against the same input in one request, chain `.boolean`, `.choice`, and `.score` questions on `ai::classify`. All questions are evaluated together and returned in a `ClassificationResponse`, where `.boolean(key)`, `.choice(key)`, and `.score(key)` return the same `BooleanAnswer`, `ChoiceAnswer<String>`, and `ScoreAnswer` types shown above: -->
同じ入力に対して複数の基準を1つのリクエストで評価するには、`ai::classify`で`.boolean`、`.choice`、`.score`の質問をチェーンします。すべての質問がまとめて評価され、`ClassificationResponse`で返されます。`.boolean(key)`、`.choice(key)`、`.score(key)`は、上記と同じ`BooleanAnswer`、`ChoiceAnswer<String>`、`ScoreAnswer`の型を返します。

```rust
use laravel::ai;

let response = ai::classify(&ticket.body)
    .boolean("is_urgent", "Does this message convey urgency?")
    .choice("department", "Which team should handle this?", [
        ("billing", "Payments, invoicing, and refunds"),
        ("shipping", "Damaged, missing, or delayed deliveries"),
        ("technical", "Bugs, outages, and API errors"),
    ])
    .score("frustration", "How frustrated is the customer?", [
        "Calm, stating facts",
        "Frustrated but civil",
        "Very angry",
    ])
    .await?;

if response.boolean("is_urgent")?.is_true_above(0.8) {
    // Escalate immediately...
}

let department = response.choice("department")?;
let frustration = response.score("frustration")?;
```

<!-- If your choice options don't need descriptions, pass option keys directly, and pass a count like `5usize` to `.score` to create numbered levels (`"1"` through `"5"`): -->
選択肢に説明が不要な場合は、選択肢のキーを直接渡します。また、`.score`に`5usize`のような個数を渡すと、番号付きレベル（`"1"`から`"5"`まで）が作成されます。

```rust
let response = ai::classify(&draft.body)
    .choice("format", "What kind of article is this?", [
        "tutorial",
        "announcement",
        "opinion",
    ])
    .score("actionability", "How actionable are the steps?", 5usize)
    .await?;
```

<!-- If you build questions dynamically from a database or configuration, pass any iterator of `(key, Question)` pairs to `.questions(...)` using `BooleanQuestion`, `ChoiceQuestion`, and `ScoreQuestion`. -->
データベースや設定から質問を動的に構築する場合は、`BooleanQuestion`、`ChoiceQuestion`、`ScoreQuestion`を使って、`(key, Question)`のペアの任意のイテレータを`.questions(...)`に渡します。

<a name="typed-classification-structs"></a>
<!-- ### Typed classification structs -->
### Typed classification structs

<!-- When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Derive `ai::Choice` on an enum and `ai::Classify` on a struct so each field's doc comment (or `#[ask("...")]` attribute) becomes its question and the compiler checks every field and match arm: -->
複数のハンドラやジョブで同じドメインオブジェクトを分類する場合、文字列キーを手動で参照するとタイプミスが入り込む余地があります。enumに`ai::Choice`を、構造体に`ai::Classify`をderiveすると、各フィールドのドキュメントコメント（または`#[ask("...")]`属性）がその質問になり、コンパイラがすべてのフィールドとmatchアームをチェックします。

```rust
use laravel::ai::{Choice, ChoiceAnswer, Classify, ScoreAnswer};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Choice)]
pub enum Department {
    Billing,
    Shipping,
    TechnicalSupport,
}

#[derive(Debug, Classify)]
pub struct TicketTriage {
    /// Does this message convey urgency?
    #[classify(threshold = 0.8)]
    pub is_urgent: bool,

    /// Which team should handle this ticket?
    pub department: ChoiceAnswer<Department>,

    /// How frustrated is the customer?
    #[classify(levels = ["Calm", "Frustrated", "Very angry"])]
    pub frustration: ScoreAnswer,
}
```

<!-- Call `TicketTriage::classify(&ticket.body)` (or `ai::classify_as::<TicketTriage>(&ticket.body)`). The returned `ClassificationResponse<TicketTriage>` derefs to `TicketTriage` so you can match on the enum and inspect probabilities directly: -->
`TicketTriage::classify(&ticket.body)`（または`ai::classify_as::<TicketTriage>(&ticket.body)`）を呼び出します。返された`ClassificationResponse<TicketTriage>`は`TicketTriage`にデリファレンスされるため、enumに対してmatchを使い、確率を直接確認できます。

```rust
let triage = TicketTriage::classify(&ticket.body).await?;

match triage.department.choice {
    Department::Shipping if triage.is_urgent => {
        // Page the fulfillment team...
    }
    Department::Billing => {
        // Route to billing...
    }
    _ => {
        // Add to the standard queue...
    }
}
```

<!-- Enum variant names convert to `snake_case` wire keys (`TechnicalSupport` becomes `"technical_support"`), and `#[choice(rename = "...")]` overrides a variant's key. On `#[derive(Classify)]` structs, you can also use bare `Department` fields when you only need the winning variant, override a question's wire key with `#[classify(key = "...")]`, or supply explicit boolean criteria with `#[classify(true_description = "...", false_description = "...")]`. -->
enumのバリアント名は`snake_case`のワイヤキーに変換され（`TechnicalSupport`は`"technical_support"`になります）、`#[choice(rename = "...")]`でバリアントのキーを上書きできます。`#[derive(Classify)]`構造体では、最も確率の高いバリアントだけが必要な場合に`Department`フィールドをそのまま使うことや、`#[classify(key = "...")]`で質問のワイヤキーを上書きすること、`#[classify(true_description = "...", false_description = "...")]`で明示的な真偽値の基準を指定することもできます。

<!-- To ask a single choice question against a `#[derive(Choice)]` enum without defining a wrapper struct, call `Department::decide`: -->
ラッパー構造体を定義せずに、`#[derive(Choice)]` enumに対して単一選択の質問をするには、`Department::decide`を呼び出します。

```rust
let department = Department::decide(
    "Which department should handle this?",
    &ticket.body,
)
.await?;
```

<!-- Chain `.threshold(0.8)` on `Department::decide(...)` to return `Option<Department>`, or call `.answer()` (or `ai::classify(&ticket.body).choose_enum::<Department>(...)`) to inspect the full `ChoiceAnswer<Department>`. -->
`Option<Department>`を返すには`Department::decide(...)`に`.threshold(0.8)`をチェーンします。`ChoiceAnswer<Department>`全体を確認するには、`.answer()`（または`ai::classify(&ticket.body).choose_enum::<Department>(...)`）を呼び出します。

<a name="multimodal-and-structured-inputs"></a>
<!-- ### Multimodal and structured inputs -->
### Multimodal and structured inputs

<!-- Classification models can evaluate structured JSON records and media attachments alongside plain text. Pass a `serde_json::Value` to `ai::classify`, or chain `.context(&value)` to attach any `Serialize` struct to a text input, and chain `.attach(...)` to include images or documents: -->
分類モデルは、プレーンテキストとともに構造化された JSON レコードやメディアの添付ファイルを評価できます。`serde_json::Value`を`ai::classify`に渡すか、`.context(&value)`をチェーンして任意の`Serialize`構造体をテキスト入力に添付します。画像やドキュメントを含めるには`.attach(...)`をチェーンします。

```rust
use laravel::ai::{self, Attachment};
use serde_json::json;

let review = ai::classify(&listing.description)
    .context(&json!({
        "price": listing.price,
        "seller_verified": seller.verified,
    }))
    .attach(Attachment::from_storage(&listing.photo_path))
    .boolean("matches_photo", "Does the photo match the item description?")
    .boolean("policy_violation", "Does the listing violate marketplace rules?")
    .await?;
```

<!-- Cloudflare Clef 2 and TypeSafe Jev accept up to 32 image attachments per request. Clef 2 accepts PNG, JPEG, and WebP images and needs text or structured data alongside them. Google Gemini's decision models accept images, audio, video, and PDF attachments. -->
Cloudflare Clef 2とTypeSafe Jevは、リクエストごとに最大32枚の画像添付ファイルを受け付けます。Clef 2はPNG、JPEG、WebP画像を受け付け、画像とともにテキストまたは構造化データが必要です。Google Geminiの判断モデルは、画像、音声、動画、PDFの添付ファイルを受け付けます。

<a name="classification-providers-and-failover"></a>
<!-- ### Classification providers and failover -->
### Classification providers and failover

<!-- Override the provider or model on any classification call with `.provider(...)` and `.model(...)`, or pass `ai::failover([...])` to fall back automatically when a provider is rate-limited or unavailable: -->
任意の分類呼び出しで`.provider(...)`と`.model(...)`を使ってプロバイダやモデルを上書きできます。また、`ai::failover([...])`を渡すと、プロバイダがレート制限されている場合や利用できない場合に自動的にフォールバックします。

```rust
use laravel::ai;
use laravel::config::ai::TypeSafe;
use laravel::time::ToSpan;

let response = ai::classify(&ticket.body)
    .decide("Is this an active outage?")
    .provider(ai::failover(["laravel-cloud", "gemini"]))
    .timeout(5.seconds())
    .await?;

let direct = ai::classify(&ticket.body)
    .decide("Is this an active outage?")
    .provider(TypeSafe::with_api_key(user.typesafe_key()))
    .await?;
```

<a name="events-and-tracing"></a>
<!-- ## Events and tracing -->
## Events and tracing

<!-- Laravel dispatches typed [events](events.md) in `laravel::ai::events` across every AI call so you can log usage, bill tokens, or alert on failovers without adding middleware to every call: -->
Laravel は、すべての AI 呼び出しで`laravel::ai::events`内の型付き[events](events.md)をディスパッチします。これにより、各呼び出しにミドルウェアを追加することなく、使用量のログ記録、トークンの課金、フェイルオーバー時のアラート通知ができます。

<!--
- `AgentPrompted`: dispatched when an agent run finishes, carrying step count, total `Usage`, and `StoppedBy`.
- `StepCompleted` and `StepFailed`: dispatched after each provider step succeeds or fails.
- `ToolInvoked` and `ToolFailed`: dispatched after each tool finishes.
- `ToolApprovalRequested`: dispatched whenever a run pauses awaiting approval.
- `AgentFailedOver`: dispatched when a failover provider switches from one target to the next during text generation.
- `GeneratingImage`, `ImageGenerated`, and `ImageFailed`: dispatched around image generation, carrying `provider`, `model`, `image_count`, and `ImageUsage`.
- `GeneratingAudio`, `AudioGenerated`, and `AudioFailed`: dispatched around audio generation, carrying `provider`, `model`, `mime_type`, `byte_len`, and `Usage`.
- `GeneratingTranscription`, `TranscriptionGenerated`, and `TranscriptionFailed`: dispatched around transcription, carrying `provider`, `model`, `segment_count`, and `TranscriptionUsage`.
- `GeneratingEmbeddings`, `EmbeddingsGenerated`, and `EmbeddingsFailed`: dispatched around embedding generation, carrying input count, dimensions, `Usage`, `cache_hits`, and `cache_misses`.
- `Classifying`, `Classified`, and `ClassificationFailed`: dispatched around classification, carrying `provider`, `model`, `question_count`, and `Usage`.
-->
- `AgentPrompted`: エージェントの実行が終了したときにディスパッチされ、ステップ数、合計`Usage`、`StoppedBy`を含みます。
- `StepCompleted`と`StepFailed`: 各プロバイダステップが成功または失敗した後にディスパッチされます。
- `ToolInvoked`と`ToolFailed`: 各ツールの終了後にディスパッチされます。
- `ToolApprovalRequested`: 実行が承認待ちで一時停止するたびにディスパッチされます。
- `AgentFailedOver`: テキスト生成中にフェイルオーバープロバイダがあるターゲットから次のターゲットに切り替わったときにディスパッチされます。
- `GeneratingImage`、`ImageGenerated`、`ImageFailed`: 画像生成の前後にディスパッチされ、`provider`、`model`、`image_count`、`ImageUsage`を含みます。
- `GeneratingAudio`、`AudioGenerated`、`AudioFailed`: 音声生成の前後にディスパッチされ、`provider`、`model`、`mime_type`、`byte_len`、`Usage`を含みます。
- `GeneratingTranscription`、`TranscriptionGenerated`、`TranscriptionFailed`: 文字起こしの前後にディスパッチされ、`provider`、`model`、`segment_count`、`TranscriptionUsage`を含みます。
- `GeneratingEmbeddings`、`EmbeddingsGenerated`、`EmbeddingsFailed`: 埋め込み生成の前後にディスパッチされ、入力数、次元数、`Usage`、`cache_hits`、`cache_misses`を含みます。
- `Classifying`、`Classified`、`ClassificationFailed`: 分類の前後にディスパッチされ、`provider`、`model`、`question_count`、`Usage`を含みます。

<!-- Every run also emits `tracing` spans (`ai.prompt`, `ai.step`, `ai.tool`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify`) tagged with OpenTelemetry semantic attributes (`gen_ai.agent.name`, `gen_ai.system`, `gen_ai.request.model`, `gen_ai.tool.name`, and `gen_ai.embeddings.dimension.count`). To export them, check out the [tracing guide](tracing.md). -->
各実行では、OpenTelemetry のセマンティック属性（`gen_ai.agent.name`、`gen_ai.system`、`gen_ai.request.model`、`gen_ai.tool.name`、`gen_ai.embeddings.dimension.count`）が付いた`tracing`スパン（`ai.prompt`、`ai.step`、`ai.tool`、`laravel.ai.image`、`laravel.ai.audio`、`laravel.ai.transcribe`、`ai.embed`、`laravel.ai.classify`）も出力されます。これらをエクスポートするには、[tracing guide](tracing.md)を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="testing-agents"></a>
<!-- ### Testing agents -->
### Testing agents

<!-- Call `MyAgent::fake()` in your tests to replace real provider calls for that agent with deterministic replies and inspect what your application prompted. Multiple typed agent fakes can be active in the same test, and each stays active until its guard drops. -->
テストで`MyAgent::fake()`を呼び出すと、そのエージェントの実際のプロバイダ呼び出しを決定的な応答に置き換え、アプリケーションが送信したプロンプトを確認できます。同じテストで複数の型付きエージェントのフェイクを有効にでき、それぞれのガードがドロップされるまで有効なままです。

<!-- For straightforward prompts, chain `.reply(...)` with a fixed reply (either a string or the agent's structured `Output` type), or `.reply_with(...)` to compute a reply dynamically from the incoming prompt: -->
単純なプロンプトの場合は、固定の応答（文字列またはエージェントの構造化された`Output`型）を指定して`.reply(...)`をチェーンするか、受信したプロンプトから応答を動的に生成するために`.reply_with(...)`をチェーンします。

```rust
use laravel::ai::Agent;
use laravel::testing::prelude::*;
use serde_json::json;

use crate::ai::agents::SupportAgent;

#[laravel::test]
async fn support_endpoint_prompts_the_agent(app: Application) {
    let fake = SupportAgent::fake()
        .reply("Your subscription renews on the 1st of each month.")
        .prevent_stray_prompts();

    app.post("/support/ask")
        .json(json!({ "question": "When does my subscription renew?" }))
        .await
        .assert_ok();

    fake.assert_prompted(|prompt| prompt.text().contains("subscription"));
    fake.assert_prompted_times(1);
}
```

<!-- Calling `.prevent_stray_prompts()` fails any prompt that does not have a scripted reply, ensuring your test suite never accidentally reaches a live AI provider. You can also assert that an agent was never invoked with `fake.assert_not_prompted()`. -->
`.prevent_stray_prompts()`を呼び出すと、スクリプトで応答が指定されていないプロンプトはすべて失敗するため、テストスイートが誤って稼働中の AI プロバイダにアクセスすることを防げます。また、`fake.assert_not_prompted()`を使って、エージェントが一度も呼び出されなかったことをアサートできます。

<!-- To compute a reply dynamically based on what your application sent, pass a closure to `.reply_with(...)`: -->
アプリケーションが送信した内容に基づいて応答を動的に生成するには、`.reply_with(...)`にクロージャを渡します。

```rust
let fake = SupportAgent::fake().reply_with(|prompt| {
    if prompt.text().contains("refund") {
        "Please contact billing for refunds.".into()
    } else {
        "How can I help?".into()
    }
});
```

<a name="scripting-multi-step-tool-runs"></a>
<!-- #### Scripting multi-step tool runs -->
#### Scripting multi-step tool runs

<!-- When an agent uses tools, a single prompt spans multiple steps: on the first step the model asks to call a tool, Laravel executes your real `#[ai::tool]` function and feeds its result back, and on the next step the model produces its final answer. -->
エージェントがツールを使用する場合、単一のプロンプトは複数のステップにまたがります。最初のステップでモデルがツールの呼び出しを要求し、Laravel が実際の`#[ai::tool]`関数を実行してその結果を返します。次のステップで、モデルが最終的な回答を生成します。

<!-- Use `.script([...])` with `Reply` builders to script each step in order: -->
`.script([...])`と`Reply`ビルダを使って、各ステップを順番にスクリプト化します。

<!--
- `Reply::call(tool_name, arguments)` makes the fake request a single tool call on that step, causing Laravel to run your actual tool function with those JSON arguments.
- `Reply::calls(vec![(name, args), ...])` requests multiple parallel tool calls in a single step.
- `Reply::text("...")` returns a final plain-text reply and finishes the loop.
- `Reply::output(value)` returns a serialized [structured output](#structured-output) value and finishes the loop.
-->
- `Reply::call(tool_name, arguments)`は、そのステップでフェイクに単一のツール呼び出しを要求させ、Laravel がそれらの JSON 引数を使って実際のツール関数を実行するようにします。
- `Reply::calls(vec![(name, args), ...])`は、単一のステップで複数の並列ツール呼び出しを要求します。
- `Reply::text("...")`は、最終的なプレーンテキストの応答を返し、ループを終了します。
- `Reply::output(value)`は、シリアライズされた[structured output](#structured-output)値を返し、ループを終了します。

```rust
use laravel::ai::{Agent, Reply};
use laravel::testing::prelude::*;
use serde_json::json;

use crate::ai::agents::SupportAgent;

#[laravel::test]
async fn support_agent_looks_up_orders(app: Application) {
    let fake = SupportAgent::fake()
        .script([
            Reply::call("lookup_order", json!({ "order_id": 42 })),
            Reply::text("Order #42 is out for delivery."),
        ])
        .prevent_stray_prompts();

    app.post("/support/ask")
        .json(json!({ "question": "Where is order #42?" }))
        .await
        .assert_ok();

    fake.assert_prompted(|prompt| prompt.text().contains("#42"));
    fake.assert_tool_called("lookup_order");
}
```

<!-- For an agent with structured output, end the script with `Reply::output(...)`: -->
構造化出力を持つエージェントの場合は、`Reply::output(...)`でスクリプトを終了します。

```rust
let fake = TriageAgent::fake().script([
    Reply::call("lookup_order", json!({ "order_id": 42 })),
    Reply::output(TicketTriage {
        summary: "Customer asked about order #42.".into(),
        confidence: 95,
        assignee: Some("shipping".into()),
    }),
]);
```

<a name="faking-all-agents"></a>
<!-- #### Faking all agents -->
#### Faking all agents

<!-- When a test needs a single fake covering multiple agents (or one-off `ai::prompt` calls), call `ai::fake()` and pass each agent's type to `.reply::<MyAgent>(...)`, `.script::<MyAgent>([...])`, and `.assert_prompted::<MyAgent>(...)`: -->
テストで複数のエージェント（または単発の`ai::prompt`呼び出し）を対象とする単一のフェイクが必要な場合は、`ai::fake()`を呼び出し、各エージェントの型を`.reply::<MyAgent>(...)`、`.script::<MyAgent>([...])`、`.assert_prompted::<MyAgent>(...)`に渡します。

```rust
use laravel::ai::{self, Agent};
use laravel::testing::prelude::*;

let fake = ai::fake()
    .reply::<SupportAgent>("I've checked your order.")
    .reply::<BillingSpecialist>("No duplicate charges found.")
    .prevent_stray_prompts();

// Run code that invokes one or both agents...

fake.assert_prompted::<SupportAgent>(|prompt| prompt.text().contains("order"));
```

<!-- You can also assert that no agent was prompted at all with `fake.assert_nothing_prompted()`. -->
`fake.assert_nothing_prompted()`を使って、どのエージェントにもプロンプトが送信されなかったことをアサートすることもできます。

<a name="testing-images"></a>
<!-- ### Testing images -->
### Testing images

<!-- Call `ai::fake_images()` to intercept `ai::image` calls in your tests. By default, every call returns a valid 1x1 PNG image so handlers that store or forward the bytes continue to work without hitting a live provider: -->
`ai::fake_images()`を呼び出すと、テスト内で`ai::image`の呼び出しをインターセプトできます。デフォルトでは、すべての呼び出しが有効な1x1 PNG画像を返すため、バイトを保存または転送するハンドラは、実際のプロバイダにアクセスせずに動作し続けます。

```rust
use laravel::ai;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn generating_a_post_cover_stores_the_image(app: Application) {
    let fake = ai::fake_images();

    app.post("/posts/42/cover")
        .json(json!({ "prompt": "A sunrise over coastal cliffs" }))
        .await
        .assert_ok();

    fake.assert_generated(|req| req.contains("sunrise") && req.is_landscape());
    fake.assert_generated_times(1);
    fake.assert_not_generated(|req| req.contains("night"));
}
```

<!-- The closure passed to `assert_generated` receives a `&RecordedImage`, exposing `prompt`, `size`, `quality`, `attachments`, `mask`, `provider`, and `model`, along with `contains(...)`, `is_square()`, `is_landscape()`, and `is_portrait()`. -->
`assert_generated`に渡されるクロージャは`&RecordedImage`を受け取り、`prompt`、`size`、`quality`、`attachments`、`mask`、`provider`、`model`に加え、`contains(...)`、`is_square()`、`is_landscape()`、`is_portrait()`を利用できます。

<!-- When a test needs specific image bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_images(...)`, or `.reply_with(...)`, and chain `.prevent_stray_images()`: -->
テストで特定の画像バイトが必要な場合や、予期しない呼び出しを拒否したい場合は、`.reply(...)`、`.reply_images(...)`、または`.reply_with(...)`で応答をキューに追加し、`.prevent_stray_images()`をチェーンします。

```rust
let fake = ai::fake_images()
    .reply(b"fake-png-bytes")
    .prevent_stray_images();
```

<!-- You can also assert that no images were generated with `fake.assert_nothing_generated()`. -->
`fake.assert_nothing_generated()`を使って、画像が生成されなかったことをアサートすることもできます。

<a name="testing-audio"></a>
<!-- ### Testing audio -->
### Testing audio

<!-- Call `ai::fake_audio()` to intercept `ai::audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider: -->
`ai::fake_audio()`を呼び出すと、テスト内で`ai::audio`の呼び出しをインターセプトできます。デフォルトでは、すべての呼び出しがプレースホルダの`audio/mpeg`バイトを返すため、音声を保存または返すハンドラは、実際のプロバイダにアクセスせずに動作します。

```rust
use laravel::ai;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn narrating_an_article_generates_audio(app: Application) {
    let fake = ai::fake_audio();

    app.post("/articles/7/narrate")
        .json(json!({ "voice": "female" }))
        .await
        .assert_ok();

    fake.assert_generated(|req| req.contains("Laravel") && req.is_female());
    fake.assert_generated_times(1);
}
```

<!-- The closure passed to `assert_generated` receives a `&RecordedAudio`, exposing `text`, `voice`, `instructions`, `provider`, and `model`, along with `contains(...)`, `is_female()`, and `is_male()`. -->
`assert_generated`に渡されるクロージャは`&RecordedAudio`を受け取り、`text`、`voice`、`instructions`、`provider`、`model`に加え、`contains(...)`、`is_female()`、`is_male()`を利用できます。

<!-- When a test needs specific audio bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_with_mime(...)`, or `.reply_with(...)`, and chain `.prevent_stray_audio()`: -->
テストで特定の音声バイトが必要な場合や、予期しない呼び出しを拒否したい場合は、`.reply(...)`、`.reply_with_mime(...)`、または`.reply_with(...)`で応答をキューに追加し、`.prevent_stray_audio()`をチェーンします。

```rust
let fake = ai::fake_audio()
    .reply(b"fake-mp3-bytes")
    .prevent_stray_audio();
```

<!-- You can also assert that no audio was generated with `fake.assert_nothing_generated()`, or check that no call matched a predicate with `fake.assert_not_generated(...)`. -->
`fake.assert_nothing_generated()`で音声が生成されなかったことをアサートするか、`fake.assert_not_generated(...)`で述語に一致する呼び出しがなかったことを確認することもできます。

<a name="testing-transcriptions"></a>
<!-- ### Testing transcriptions -->
### Testing transcriptions

<!-- Call `ai::fake_transcriptions()` to intercept `ai::transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider: -->
テスト内で`ai::transcribe`の呼び出しをインターセプトするには、`ai::fake_transcriptions()`を呼び出します。デフォルトでは、すべての呼び出しがプレースホルダの文字起こしテキストを返すため、テストが実際のプロバイダにアクセスすることはありません。

```rust
use laravel::ai;
use laravel::http::client::Attachment;
use laravel::testing::prelude::*;

#[laravel::test]
async fn uploading_a_voice_note_transcribes_the_audio(app: Application) {
    let fake = ai::fake_transcriptions();

    app.post("/voice-notes")
        .attach(
            "recording",
            Attachment::from_data(b"RIFF....WAVE".as_slice(), "note.wav"),
        )
        .await
        .assert_created();

    fake.assert_generated(|req| {
        req.language.as_deref() == Some("en") && req.is_diarized()
    });
    fake.assert_generated_times(1);
}
```

<!-- The closure passed to `assert_generated` receives a `&RecordedTranscription`, exposing `audio`, `language`, `diarized` (or `is_diarized()`), `provider`, and `model`. -->
`assert_generated`に渡されるクロージャは`&RecordedTranscription`を受け取り、`audio`、`language`、`diarized`（または`is_diarized()`）、`provider`、`model`にアクセスできます。

<!-- When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.reply(...)`, `.reply_segments(...)`, or `.reply_with(...)`, and chain `.prevent_stray_transcriptions()`: -->
テストで特定の文字起こしテキスト、明示的な話者セグメント、または厳密な呼び出しの照合が必要な場合は、`.reply(...)`、`.reply_segments(...)`、または`.reply_with(...)`を使用し、`.prevent_stray_transcriptions()`をチェーンします。

```rust
use laravel::ai::{self, TranscriptionSegment};

let fake = ai::fake_transcriptions()
    .reply_segments(
        "Ship the release tomorrow.",
        [TranscriptionSegment::new(
            "Ship the release tomorrow.",
            "Speaker 1",
            0.0,
            2.4,
        )],
    )
    .prevent_stray_transcriptions();
```

<!-- You can also assert that no transcriptions ran with `fake.assert_nothing_generated()`, or verify no call matched a condition with `fake.assert_not_generated(...)`. -->
`fake.assert_nothing_generated()`で文字起こしが実行されなかったことをアサートするか、`fake.assert_not_generated(...)`で条件に一致する呼び出しがなかったことを確認することもできます。

<a name="testing-embeddings"></a>
<!-- ### Testing embeddings -->
### Testing embeddings

<!-- Call `ai::fake_embeddings()` to intercept `ai::embed`, `ai::embeddings`, and `similar_to` calls in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache until the guard drops, so your tests never reach a live provider: -->
テスト内で`ai::embed`、`ai::embeddings`、`similar_to`の呼び出しをインターセプトするには、`ai::fake_embeddings()`を呼び出します。フェイクは要求された次元数に一致する決定的なベクトルを返し、ガードがドロップされるまで独自のインメモリキャッシュを使用するため、テストが実際のプロバイダにアクセスすることはありません。

```rust
use laravel::ai;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn publishing_an_article_generates_an_embedding(app: Application) {
    let fake = ai::fake_embeddings();

    app.post("/articles")
        .json(json!({
            "title": "Napa Valley Guide",
            "content": "Napa Valley has great wine.",
        }))
        .await
        .assert_created();

    fake.assert_generated(|req| {
        req.contains("Napa Valley") && req.dimensions == Some(1536)
    });

    fake.assert_generated_times(1);
    fake.assert_not_generated(|req| req.contains("Other"));
}
```

<!-- The closure passed to `assert_generated` receives a `&RecordedEmbedding`, exposing `inputs`, `dimensions`, `purpose`, `provider`, and `model`, along with `contains(...)` and `texts()`. You can also assert that no embeddings were generated at all with `fake.assert_nothing_generated()`. -->
`assert_generated`に渡されるクロージャは`&RecordedEmbedding`を受け取り、`inputs`、`dimensions`、`purpose`、`provider`、`model`のほか、`contains(...)`と`texts()`にアクセスできます。`fake.assert_nothing_generated()`で埋め込みがまったく生成されなかったことをアサートすることもできます。

<a name="testing-classification"></a>
<!-- ### Testing classification -->
### Testing classification

<!-- Call `ai::fake_classification()` to intercept classification calls in your tests. For single-question calls (`.decide`, `.choose`, `.choose_enum`, and collection or enum decisions), pass a `bool`, an `f64` probability, a choice key (`"shipping"` or `("shipping", 0.4)`), or a `#[derive(ai::Choice)]` enum variant directly to `.reply(...)`: -->
テスト内で分類の呼び出しをインターセプトするには、`ai::fake_classification()`を呼び出します。単一の質問に対する呼び出し（`.decide`、`.choose`、`.choose_enum`、およびコレクションまたはenumの判定）では、`bool`、`f64`の確率、選択肢のキー（`"shipping"`または`("shipping", 0.4)`）、または`#[derive(ai::Choice)]`のenumバリアントを`.reply(...)`に直接渡します。

```rust
use laravel::ai;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn spam_comments_are_held_for_moderation(app: Application) {
    let fake = ai::fake_classification().reply(true);

    app.post("/comments")
        .json(json!({ "body": "Free crypto giveaway, click now!" }))
        .await
        .assert_created();

    fake.assert_classified(|req| req.contains("Free crypto"));
    fake.assert_classified_times(1);
}
```

<!-- You may also compute single-question replies dynamically in `.reply_with(...)`, returning any of those same shorthand values: -->
`.reply_with(...)`で単一の質問に対する回答を動的に計算し、同じ省略形式の値を返すこともできます。

```rust
let fake = ai::fake_classification()
    .reply_with(|req| req.contains("Free crypto"));
```

<!-- The closure passed to `assert_classified` receives a `&RecordedClassification`, exposing `input`, `questions`, `provider`, and `model`, along with `contains(...)`, `has_question(...)`, and `question(...)`. -->
`assert_classified`に渡されるクロージャは`&RecordedClassification`を受け取り、`input`、`questions`、`provider`、`model`のほか、`contains(...)`、`has_question(...)`、`question(...)`を利用できます。

<!-- When a call asks multiple questions (or uses a `#[derive(Classify)]` struct), chain `.boolean(...)`, `.choice(...)`, and `.score(...)` on `ClassificationReply`, compute replies dynamically with `.reply_with(...)`, and reject unexpected calls with `.prevent_stray_classifications()`: -->
呼び出しで複数の質問を行う場合（または`#[derive(Classify)]`構造体を使用する場合）は、`ClassificationReply`に`.boolean(...)`、`.choice(...)`、`.score(...)`をチェーンし、`.reply_with(...)`で回答を動的に計算して、`.prevent_stray_classifications()`で予期しない呼び出しを拒否します。

```rust
use laravel::ai::{self, ClassificationReply};

#[laravel::test]
async fn urgent_tickets_are_escalated(app: Application) {
    let fake = ai::fake_classification()
        .reply(
            ClassificationReply::new()
                .boolean("is_urgent", 0.94)
                .choice("department", "shipping", 0.91)
                .score("frustration", 1.85, [0.05, 0.10, 0.85]),
        )
        .prevent_stray_classifications();

    app.post("/tickets")
        .json(json!({
            "body": "My order arrived shattered and I need a replacement today.",
        }))
        .await
        .assert_created();

    fake.assert_classified(|req| {
        req.contains("shattered") && req.has_question("is_urgent")
    });

    fake.assert_classified_times(1);
}
```

<!-- Without scripted replies, the fake returns neutral defaults matching each question's type, and you can assert that no classification calls ran with `fake.assert_nothing_classified()`. -->
スクリプトで指定された回答がない場合、フェイクは各質問の型に合った中立的なデフォルト値を返します。また、`fake.assert_nothing_classified()`を使って分類の呼び出しが実行されなかったことをアサートできます。
