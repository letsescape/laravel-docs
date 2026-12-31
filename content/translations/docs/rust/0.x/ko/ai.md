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
Laravel Rust AI SDK는 OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, Laravel Cloud와 같은 AI 프로바이더와 상호작용할 수 있는 통합적이고 표현력 있는 API를 제공합니다. AI SDK를 사용하면 일관된 하나의 인터페이스로 툴과 구조화 출력을 갖춘 다단계 에이전트를 구축하고, 응답을 브라우저로 스트리밍하고, 이미지를 생성하고, 오디오를 합성 및 전사하고, 벡터 임베딩을 생성하고, 콘텐츠를 분류할 수 있습니다.

<!-- For example, a customer support application can define an agent with instructions and tools, then prompt it anywhere in your application: -->
예를 들어 고객 지원 애플리케이션에서 지침과 툴을 갖춘 에이전트를 정의한 다음, 애플리케이션 어디에서나 에이전트에 프롬프트를 보낼 수 있습니다:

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
에이전트에 프롬프트를 보내고 반환된 `Response<T>`에서 출력, 토큰 사용량, 단계 이력을 확인합니다:

```rust
use laravel::ai::Agent;

use crate::ai::agents::SupportAgent;

let response = SupportAgent.prompt("Where is order #42?").await?;

// response.output               -> "Order #42 is out for delivery."
// response.usage.total_tokens() -> total tokens used across all steps
// response.steps.len()          -> number of model steps taken
```

<!-- You can also return a `Response<T>` directly from a route handler, or call `.stream()` to stream server-sent events to the browser. -->
라우트 핸들러에서 `Response<T>`를 직접 반환하거나 `.stream()`을 호출하여 서버 전송 이벤트를 브라우저로 스트리밍할 수도 있습니다.

<!-- When the model calls `lookup_order`, Laravel validates the arguments, runs the function, feeds the tool's output back to the model, and continues until the model finishes answering. You may keep your agents under `src/ai/agents/` and their shared tools under `src/ai/tools/`, or colocate a tool next to the agent that uses it. -->
모델이 `lookup_order`를 호출하면 Laravel은 인수의 유효성을 검증하고 함수를 실행한 뒤, 툴의 출력을 모델에 다시 전달합니다. 이 과정은 모델이 답변을 마칠 때까지 계속됩니다. 에이전트는 `src/ai/agents/`에, 공유 툴은 `src/ai/tools/`에 두거나, 툴을 사용하는 에이전트 옆에 함께 둘 수 있습니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- To use the AI SDK, enable Laravel's `ai` Cargo feature: -->
AI SDK를 사용하려면 Laravel의 `ai` Cargo 기능을 활성화합니다:

```shell
cargo add laravel-rust --features ai
```

<!-- Laravel reads provider settings from your `.env` file. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`): -->
Laravel은 `.env` 파일에서 프로바이더 설정을 읽습니다. `AI_PROVIDER`를 설정하여 기본 텍스트 프로바이더를 선택합니다(`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama` 또는 설정에 등록한 사용자 지정 이름). 임베딩(`AI_EMBEDDINGS_PROVIDER`), 분류(`AI_CLASSIFICATION_PROVIDER`), 이미지 생성(`AI_IMAGES_PROVIDER`), 오디오 생성(`AI_AUDIO_PROVIDER`), 전사(`AI_TRANSCRIPTION_PROVIDER`)에도 각각 별도의 기본 프로바이더를 선택할 수 있습니다:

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
[Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway)를 사용하면 애플리케이션에서 [Laravel Cloud](https://laravel.com/cloud)의 단일 관리형 게이트웨이를 통해 여러 프로바이더의 모델을 호출할 수 있습니다:

<!--
- **One API key across providers:** Access models from Anthropic, OpenAI, Google, and more without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps:** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring:** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.
-->
- **여러 프로바이더에서 하나의 API 키 사용:** 별도의 계정, 키 또는 결제 주기를 관리하지 않고 Anthropic, OpenAI, Google 등의 모델에 접근할 수 있습니다.
- **통합 잔액 및 지출 한도:** 하나의 크레딧 잔액을 사용하고 키별 월간 지출 한도를 설정하여 AI 또는 에이전트 비용이 과도하게 늘어나는 것을 방지합니다.
- **자동 환경 연결:** Laravel Cloud의 환경에 Model Gateway 리소스를 연결하면 `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY`가 자동으로 주입되며, Cloud 대시보드에서 사용량을 추적할 수 있습니다.

<!-- Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`: -->
`laravel-cloud`는 텍스트, 임베딩, 분류의 기본 프로바이더이므로 로컬 개발에는 게이트웨이 키만 있으면 됩니다. Cloud 대시보드나 Cloud CLI로 키를 발급받아 `.env`에 추가합니다:

```ini
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

<!-- Model IDs use a `provider/model` format, like `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other models through stateless Open Responses automatically. -->
모델 ID는 `anthropic/claude-sonnet-5-5` 또는 `openai/gpt-6.2-sol`과 같은 `provider/model` 형식을 사용합니다. Laravel은 Claude 모델을 게이트웨이의 Anthropic Messages 엔드포인트로, 다른 모델은 상태 비저장 Open Responses로 자동 라우팅합니다.

<!-- Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`), and you can override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`). -->
요청은 기본적으로 `https://gateway.laravel.cloud`(`LARAVEL_CLOUD_MODEL_GATEWAY_URL`)로 전송되며, `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL`(기본값: `amazon/nova-2-multimodal-embeddings`), `LARAVEL_CLOUD_CLASSIFICATION_MODEL`(기본값: `cloudflare/clef-2`)을 사용하여 기본 모델과 티어 모델을 재정의할 수 있습니다.

<a name="anthropic"></a>
<!-- ### Anthropic -->
### Anthropic

<!-- To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file. You can also configure the default model or tier models (`Model::Cheapest` and `Model::Smartest`) through environment variables: -->
Anthropic의 Messages API를 사용하려면 `.env` 파일에서 `ANTHROPIC_API_KEY`를 설정하고 `AI_PROVIDER`를 `anthropic`으로 변경합니다. 환경 변수를 통해 기본 모델이나 티어 모델(`Model::Cheapest`와 `Model::Smartest`)을 설정할 수도 있습니다:

```ini
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-api-key
ANTHROPIC_MODEL=claude-sonnet-5-5
```

<!-- Override the tier models with `ANTHROPIC_CHEAPEST_MODEL` and `ANTHROPIC_SMARTEST_MODEL`, or point at a custom endpoint with `ANTHROPIC_BASE_URL`. -->
`ANTHROPIC_CHEAPEST_MODEL` 및 `ANTHROPIC_SMARTEST_MODEL`로 티어 모델을 재정의하거나 `ANTHROPIC_BASE_URL`로 사용자 정의 엔드포인트를 지정합니다.

<a name="anthropic-beta-headers"></a>
<!-- #### Beta headers -->
#### Beta headers

<!-- Anthropic releases some features in beta first, enabled through an `anthropic-beta` HTTP header. To send a beta header (or any custom header) with your Anthropic requests, customize the `anthropic` provider in `src/app.rs`: -->
Anthropic은 일부 기능을 베타로 먼저 출시하며, 이러한 기능은 `anthropic-beta` HTTP 헤더로 활성화합니다. Anthropic 요청에 베타 헤더 또는 사용자 지정 헤더를 보내려면 `src/app.rs`에서 `anthropic` 프로바이더를 사용자 지정합니다:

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
여러 베타 기능을 한 번에 활성화하려면 하나의 헤더에 기능 이름을 쉼표로 구분하여 나열합니다. 특정 프롬프트에만 베타 헤더를 적용하려면 대신 해당 설정을 별도의 프로바이더 이름으로 등록하고 `.provider(...)`로 선택합니다.

<!-- If a beta feature also expects its own field in the request body, pass it under `anthropic` with `provider_options`: -->
베타 기능에 요청 본문의 별도 필드도 필요한 경우 `provider_options`를 사용하여 `anthropic` 아래에 해당 필드를 전달합니다:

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
OpenAI의 Responses API를 사용하려면 `OPENAI_API_KEY`를 설정하고 `AI_PROVIDER`를 `openai`로 변경합니다:

```ini
AI_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-6.2-sol
```

<!-- Override the tier models with `OPENAI_CHEAPEST_MODEL` and `OPENAI_SMARTEST_MODEL`, set the default embeddings model and dimensions with `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`) and `OPENAI_EMBEDDING_DIMENSIONS`, or override the default media models with `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`. -->
`OPENAI_CHEAPEST_MODEL` 및 `OPENAI_SMARTEST_MODEL`로 티어 모델을 재정의하거나, `OPENAI_EMBEDDING_MODEL`(기본값: `text-embedding-3-small`) 및 `OPENAI_EMBEDDING_DIMENSIONS`로 기본 임베딩 모델과 차원을 설정하거나, `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL` 및 `OPENAI_TRANSCRIPTION_MODEL`로 기본 미디어 모델을 재정의합니다.

<a name="gemini"></a>
<!-- ### Gemini -->
### Gemini

<!-- To use Google's Gemini Interactions API, set `GEMINI_API_KEY` and switch `AI_PROVIDER` to `gemini`: -->
Google의 Gemini Interactions API를 사용하려면 `GEMINI_API_KEY`를 설정하고 `AI_PROVIDER`를 `gemini`로 전환합니다:

```ini
AI_PROVIDER=gemini
GEMINI_API_KEY=your-api-key
GEMINI_MODEL=gemini-4-neon
```

<!-- Override the tier models with `GEMINI_CHEAPEST_MODEL` and `GEMINI_SMARTEST_MODEL`, override the embeddings or classification models with `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`) and `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), override the media models with `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`, or set `GEMINI_URL` to use a custom base URL. -->
`GEMINI_CHEAPEST_MODEL`과 `GEMINI_SMARTEST_MODEL`로 티어별 모델을 재정의하거나, `GEMINI_EMBEDDING_MODEL`(기본값: `gemini-embedding-2`)와 `GEMINI_CLASSIFICATION_MODEL`(기본값: `gemini-decision-2`)로 임베딩 또는 분류 모델을 재정의하거나, `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, `GEMINI_TRANSCRIPTION_MODEL`로 미디어 모델을 재정의할 수 있습니다. 또는 `GEMINI_URL`을 설정하여 사용자 지정 기본 URL을 사용할 수 있습니다.

<a name="elevenlabs"></a>
<!-- ### ElevenLabs -->
### ElevenLabs

<!-- To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`: -->
ElevenLabs를 음성 생성 또는 전사에 사용하도록 설정하려면 `ELEVENLABS_API_KEY`를 설정하고 `AI_AUDIO_PROVIDER` 또는 `AI_TRANSCRIPTION_PROVIDER`가 `eleven`을 가리키도록 합니다:

```ini
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

<!-- Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.voice(...)`. -->
Laravel의 기본 ElevenLabs 음성을 사용하려면 유료 요금제가 필요합니다. 무료 요금제를 사용 중이라면 계정에서 사용할 수 있는 음성의 ID를 `.voice(...)`에 전달합니다.

<!-- You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only. -->
`ELEVENLABS_AUDIO_MODEL`(기본값: `eleven_multilingual_v2`)과 `ELEVENLABS_TRANSCRIPTION_MODEL`(기본값: `scribe_v2`)로 기본 모델을 재정의하거나, `ELEVENLABS_URL`을 설정하여 사용자 지정 기본 URL을 지정할 수 있습니다. ElevenLabs는 오디오 생성과 전사만 지원합니다.

<a name="xai"></a>
<!-- ### xAI -->
### xAI

<!-- To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`: -->
xAI의 Grok 모델로 텍스트나 이미지를 생성하려면 `XAI_API_KEY`를 설정하고 `AI_PROVIDER` 또는 `AI_IMAGES_PROVIDER`가 `xai`를 가리키도록 설정합니다:

```ini
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=your-api-key
```

<!-- You may override the default and tier text models with `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, and `XAI_SMARTEST_MODEL`, override the image model with `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`), or set `XAI_URL` to target a custom base URL. -->
`XAI_MODEL`, `XAI_CHEAPEST_MODEL`, `XAI_SMARTEST_MODEL`로 기본 텍스트 모델과 티어별 텍스트 모델을 재정의하거나, `XAI_IMAGE_MODEL`(기본값: `grok-imagine-image-2.0`)로 이미지 모델을 재정의하거나, `XAI_URL`을 설정하여 사용자 지정 기본 URL을 지정할 수 있습니다.

<a name="typesafe"></a>
<!-- ### TypeSafe -->
### TypeSafe

<!-- To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`: -->
TypeSafe의 Jev 분류 모델을 직접 호출하려면 `TYPESAFE_API_KEY`를 설정하고 `AI_CLASSIFICATION_PROVIDER`를 `typesafe`로 전환합니다:

```ini
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

<!-- You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings. -->
`TYPESAFE_URL`을 설정하여 사용자 지정 기본 URL을 지정할 수 있습니다. TypeSafe는 분류 프로바이더이며 텍스트 생성이나 임베딩을 지원하지 않습니다.

<a name="ollama"></a>
<!-- ### Ollama -->
### Ollama

<!-- To run local models with Ollama through its OpenAI-compatible Chat Completions API, set `AI_PROVIDER=ollama` and choose the model you want to run. Laravel connects to `http://localhost:11434/v1` by default: -->
Ollama의 OpenAI 호환 Chat Completions API를 통해 로컬 모델을 실행하려면 `AI_PROVIDER=ollama`를 설정하고 실행할 모델을 선택합니다. Laravel은 기본적으로 `http://localhost:11434/v1`에 연결합니다:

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
각 내장 프로바이더는 `Model::Cheapest`, `Model::Balanced`(모델을 지정하지 않은 경우 사용), `Model::Smartest` 등급에 대한 기본 텍스트 모델을 정의합니다:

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
| 프로바이더 | 가장 저렴함 | 균형 잡힘 | 가장 뛰어남 |
| --- | --- | --- | --- |
| Laravel Cloud | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-fable-5-2` |
| Anthropic | `claude-haiku-5-5` | `claude-sonnet-5-5` | `claude-fable-5-2` |
| OpenAI | `gpt-6-luna` | `gpt-6.2-sol` | `gpt-6.3-astra` |
| Gemini | `gemini-3.5-flash-lite` | `gemini-4-hydrogen` | `gemini-4-carbon` |
| xAI | `grok-4.20-non-reasoning` | `grok-4.7` | `grok-4.7` |
| Ollama | `llama3.2` | `llama3.2` | `llama3.2` |

</div>

<!-- Providers that support [images](#images), [audio](#audio), or [transcriptions](#transcriptions) define default media models: -->
[images](#images), [audio](#audio) 또는 [transcriptions](#transcriptions)를 지원하는 프로바이더는 기본 미디어 모델을 정의합니다:

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Images | Audio | Transcriptions |
| --- | --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | `gpt-4o-mini-tts` | `gpt-transcribe` |
| Gemini | `gemini-nano-banana-3` | `gemini-3.8-flash-lite-tts` | `gemini-3.5-transcribe` |
| ElevenLabs | - | `eleven_multilingual_v2` | `scribe_v2` |
| xAI | `grok-imagine-image-2.0` | - | - |
-->
| 프로바이더 | 이미지 | 오디오 | 전사 |
| --- | --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | `gpt-4o-mini-tts` | `gpt-transcribe` |
| Gemini | `gemini-nano-banana-3` | `gemini-3.8-flash-lite-tts` | `gemini-3.5-transcribe` |
| ElevenLabs | - | `eleven_multilingual_v2` | `scribe_v2` |
| xAI | `grok-imagine-image-2.0` | - | - |

</div>

<!-- Providers that support [embeddings](#embeddings) also define a default embedding model: -->
[embeddings](#embeddings) 기능을 지원하는 프로바이더는 기본 임베딩 모델도 정의합니다:

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Model |
| --- | --- |
| Laravel Cloud | `amazon/nova-2-multimodal-embeddings` |
| OpenAI | `text-embedding-3-small` |
| Gemini | `gemini-embedding-2` |
| Ollama | `nomic-embed-text` |
-->
| 프로바이더 | 모델 |
| --- | --- |
| Laravel Cloud | `amazon/nova-2-multimodal-embeddings` |
| OpenAI | `text-embedding-3-small` |
| Gemini | `gemini-embedding-2` |
| Ollama | `nomic-embed-text` |

</div>

<!-- Providers that support [classification](#classification) define a default decision model: -->
[classification](#classification)을 지원하는 프로바이더는 기본 결정 모델을 정의합니다:

<div style="overflow-x: auto; white-space: nowrap;">

<!--
| Provider | Model |
| --- | --- |
| Laravel Cloud | `cloudflare/clef-2` |
| TypeSafe | `jev-1.14.0` |
| Gemini | `gemini-decision-2` |
-->
| 프로바이더 | 모델 |
| --- | --- |
| Laravel Cloud | `cloudflare/clef-2` |
| TypeSafe | `jev-1.14.0` |
| Gemini | `gemini-decision-2` |

</div>

<a name="providers-and-failover"></a>
<!-- ### Providers and failover -->
### Providers and failover

<!-- When environment variables are not enough, such as when you want to register an OpenAI-compatible gateway or configure automatic failover across providers, customize `laravel::config::ai::Ai` in `src/app.rs`. Start from `Ai::from_env(env)` and add only the providers you need: -->
OpenAI 호환 게이트웨이를 등록하거나 프로바이더 간 자동 장애 조치를 설정하려는 경우처럼 환경 변수만으로 충분하지 않다면 `src/app.rs`에서 `laravel::config::ai::Ai`를 커스터마이징합니다. `Ai::from_env(env)`부터 시작하여 필요한 프로바이더만 추가합니다:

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
장애 조치 프로바이더는 프로바이더가 속도 제한(`429`), 과부하 오류(`529`), 서버 오류(`5xx`) 또는 연결 실패와 같은 일시적인 실패를 반환할 때마다 각 대상을 순서대로 시도합니다. 장애 조치는 클라이언트 유효성 검증 오류(`400`)를 재시도하지 않으며, 스트림이 이미 호출자에게 토큰을 보낸 후에는 프로바이더를 전환하지 않습니다.

<!-- Instead of hard-coding a model ID on an agent that runs across failover providers, pass a model tier such as `Model::Cheapest`, `Model::Balanced`, or `Model::Smartest`: -->
장애 조치 대상 프로바이더에서 실행되는 에이전트에 모델 ID를 하드코딩하는 대신 `Model::Cheapest`, `Model::Balanced` 또는 `Model::Smartest`와 같은 모델 티어를 전달합니다:

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this ticket.")
    .provider("resilient")
    .model(Model::Cheapest)
    .await?;
```

<!-- Each provider in the failover list resolves `Model::Cheapest`, `Model::Balanced` (the provider's default model), and `Model::Smartest` to its own configured tier model. -->
장애 조치 목록의 각 프로바이더는 `Model::Cheapest`, `Model::Balanced`(프로바이더의 기본 모델), `Model::Smartest`를 해당 프로바이더에 설정된 티어 모델로 해석합니다.

<a name="runtime-providers-and-user-keys"></a>
<!-- ### Runtime providers and user keys -->
### Runtime providers and user keys

<!-- Some multi-tenant applications let each workspace or user supply their own API key instead of sharing one key from the environment. Rather than registering a provider globally in `src/app.rs`, you may pass a built-in provider configuration directly to `provider` on any prompt or agent: -->
일부 멀티 테넌트 애플리케이션에서는 환경의 키 하나를 공유하는 대신 각 워크스페이스나 사용자가 자체 API 키를 제공할 수 있습니다. `src/app.rs`에 프로바이더를 전역으로 등록하는 대신 프롬프트나 에이전트의 `provider`에 내장 프로바이더 설정을 직접 전달할 수 있습니다:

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
모든 내장 프로바이더 구조체는 `with_api_key` 생성자(`Anthropic::with_api_key`, `OpenAi::with_api_key`, `Gemini::with_api_key`, `LaravelCloud::with_api_key`)와 `base_url` 및 `default_model` 같은 체이닝 가능한 세터를 제공합니다. OpenAI 호환 엔드포인트에는 `OpenAiCompatible::new("https://api.groq.com/openai/v1").api_key(key)`를 직접 전달합니다.

<!-- Laravel constructs these providers for that single run and never caches them in the application registry, so one tenant's credentials cannot leak to another request. -->
Laravel은 해당 실행에만 사용할 프로바이더를 생성하고 애플리케이션 레지스트리에 캐시하지 않으므로, 한 테넌트의 자격 증명이 다른 요청으로 유출될 수 없습니다.

<!-- To fail over across different runtime or configured providers without matching array types, chain `fallback` after `provider`: -->
배열 타입을 일치시키지 않고 런타임 프로바이더나 설정된 프로바이더 간에 장애 조치를 수행하려면 `provider` 뒤에 `fallback`을 체이닝합니다:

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
재사용 가능한 에이전트가 특정 테넌트에 대해 실행될 때는 테넌트의 키를 에이전트 구조체에 저장하고 `Agent::options`에서 반환합니다. Laravel은 에이전트의 툴 루프에 있는 모든 단계에서 해당 프로바이더를 재사용합니다:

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
런타임에 생성한 커스텀 `TextProvider` 인스턴스가 있다면 `ai::custom_provider(instance)` 또는 `ProviderTarget::custom_named("name", instance)`를 사용하여 `provider`에 직접 전달할 수 있습니다. 테스트에서는 `ai::fake()`가 런타임 프로바이더를 전달하는 호출도 가로채므로 테스트 스위트가 실제 HTTP 요청을 보내지 않습니다.

<a name="custom-providers"></a>
<!-- ### Custom providers -->
### Custom providers

<!-- To integrate an internal gateway or another model vendor, implement `TextProvider` and register the driver on `app.ai()` in `src/app.rs` or a [service provider](packages.md#service-providers). A `TextProvider` handles one model step at a time, while Laravel's loop still runs tools, structured output retries, middleware, approvals, and streaming on top of it: -->
내부 게이트웨이나 다른 모델 벤더를 통합하려면 `TextProvider`를 구현하고 `src/app.rs` 또는 [service provider](packages.md#service-providers)에서 `app.ai()`에 드라이버를 등록합니다. `TextProvider`는 한 번에 하나의 모델 단계를 처리하며, Laravel의 루프는 그 위에서 툴 실행, 구조화 출력 재시도, 미들웨어, 승인, 스트리밍을 계속 처리합니다:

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
`stream_step`은 `StepEvent` 항목의 스트림을 반환하며, 여기에는 증분 텍스트 청크를 위한 `StepEvent::TextDelta` 등이 포함됩니다. 스트림은 완료된 단계의 텍스트, 프로바이더 이름, 모델 ID를 담은 `StepEvent::Finish(StepResponse)`로 끝납니다. `stream_step`만 구현하면 `TextProvider::generate_step`이 스트림을 자동으로 수집하지만, 프로바이더에 더 빠른 비스트리밍 엔드포인트가 있다면 이를 오버라이드할 수 있습니다.

<!-- Register the driver with `extend` in `src/app.rs` and point a named provider in `Ai` at it: -->
`src/app.rs`에서 `extend`를 사용하여 드라이버를 등록하고 `Ai`의 이름이 지정된 프로바이더가 해당 드라이버를 가리키도록 설정합니다:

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
Laravel은 처음 사용할 때 팩토리를 지연 호출하면서 [container](container.md)와 프로바이더의 `definition`을 전달합니다. 이를 통해 공유 싱글턴 인스턴스를 가져오거나 정의에서 커스텀 설정을 읽을 수 있습니다.

<!-- If you are shipping a custom provider in a package, register the driver by calling `app.ai().extend(...)` inside your [service provider's](packages.md#service-providers) `register` method so applications can reference it by name in their `Ai` configuration. -->
패키지에 커스텀 프로바이더를 포함하여 배포하는 경우, 서비스 프로바이더([service provider's](packages.md#service-providers))의 `register` 메서드 안에서 `app.ai().extend(...)`를 호출하여 드라이버를 등록합니다. 그러면 애플리케이션의 `Ai` 설정에서 드라이버를 이름으로 참조할 수 있습니다.

<a name="prompts"></a>
<!-- ## Prompts -->
## Prompts

<!-- When you need a quick generation without defining a dedicated agent struct, call `ai::prompt` for plain text or `ai::agent` when you want system instructions, tools, or structured output. Both return a `PendingPrompt` that you can `.await` or `.stream()`: -->
전용 에이전트 구조체를 정의하지 않고 빠르게 생성해야 할 때는 일반 텍스트의 경우 `ai::prompt`를, 시스템 지침, 툴 또는 구조화 출력이 필요한 경우 `ai::agent`를 호출합니다. 두 호출 모두 `.await` 또는 `.stream()`을 사용할 수 있는 `PendingPrompt`를 반환합니다:

```rust
use laravel::ai;

let summary = ai::prompt("Summarize this changelog in two bullets.")
    .await?
    .output;
```

<!-- Use `ai::agent` when the call needs system instructions: -->
호출에 시스템 지침이 필요할 때는 `ai::agent`를 사용합니다:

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
일회성 프롬프트와 이름이 지정된 에이전트는 모두 await하기 전에 생성 설정을 구성할 수 있는 `PendingPrompt`를 반환합니다. 프로바이더와 모델 ID를 선택하고, `temperature` 또는 `top_p`로 샘플링을 조정하고, `max_tokens`로 출력 길이를 제한하고, `max_steps`로 툴 호출 반복을 제한하고, 요청 `timeout`을 설정할 수 있습니다:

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
프로바이더별 모델 ID를 하드코딩하는 대신 모델 티어(`Model::Cheapest`, `Model::Balanced` 또는 `Model::Smartest`)를 전달하고, 기본 프로바이더가 실패할 경우 시도할 `fallback` 프로바이더를 체이닝할 수 있습니다:

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this support ticket.")
    .provider("anthropic")
    .fallback("openai")
    .model(Model::Cheapest)
    .await?;
```

<!-- For reasoning-capable models, you can also control how much thinking effort the model spends with `reasoning` (`ReasoningEffort::Low`, `Medium`, or `High`): -->
추론을 지원하는 모델에서는 `reasoning`(`ReasoningEffort::Low`, `Medium` 또는 `High`)으로 모델이 추론에 들이는 노력의 정도를 제어할 수도 있습니다:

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
프롬프트와 함께 이미지, PDF 또는 기타 문서를 보내려면 임의의 `PendingPrompt`에서 `ai::Attachment`를 `.attach(...)`에 전달합니다.

<!-- Use `Attachment::from_bytes` when you already have the file's contents in memory, or `Attachment::from_url` to pass a remote image or document by URL: -->
파일 내용이 이미 메모리에 있는 경우 `Attachment::from_bytes`를 사용하고, 원격 이미지나 문서를 URL로 전달하려면 `Attachment::from_url`을 사용합니다:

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
기본 [storage disk](filesystem.md), 이름이 지정된 스토리지 디스크 또는 애플리케이션의 기본 경로를 기준으로 한 로컬 경로에서 파일을 첨부하려면 `Attachment::from_storage`, `Attachment::from_storage_disk` 또는 `Attachment::from_path`를 사용합니다. 각각 경로에서 MIME 타입과 파일 이름을 추론하고 프롬프트가 실행될 때 파일을 읽습니다:

```rust
use laravel::ai::{self, Attachment};

let response = ai::prompt("Summarize the line items on this invoice.")
    .attach(Attachment::from_storage("invoices/2026-04.pdf"))
    .await?;

let report = Attachment::from_storage_disk("s3", "reports/q1.pdf");
let terms = Attachment::from_path("resources/terms.pdf");
```

<!-- To attach an [uploaded file](requests.md#files) from a multipart form submission, pass `&input.receipt` directly to `.attach(...)`. Laravel reads the upload lazily when the request runs, and the same works across `ai::embed`, `ai::classify`, `ai::image`, and `ai::transcribe`: -->
멀티파트 폼으로 업로드한 파일([uploaded file](requests.md#files))을 첨부하려면 `&input.receipt`를 `.attach(...)`에 직접 전달합니다. Laravel은 요청을 실행할 때 비로소 업로드된 파일을 읽으며, `ai::embed`, `ai::classify`, `ai::image`, `ai::transcribe`에서도 동일하게 작동합니다:

```rust
use laravel::ai;

let response = ai::prompt("Extract the merchant name and total from this receipt.")
    .attach(&input.receipt)
    .await?;
```

<!-- When you need to customize the display filename or override the inferred MIME type on any attachment (including `Attachment::from_upload(&input.receipt)`), chain `.name(...)` and `.content_type(...)`: -->
`Attachment::from_upload(&input.receipt)`를 포함한 모든 첨부 파일에서 표시할 파일 이름을 사용자 지정하거나 추론된 MIME 타입을 재정의하려면 `.name(...)`과 `.content_type(...)`을 체이닝합니다:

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
일회성 프롬프트는 빠른 생성에 유용하지만, 대부분의 AI 기능은 단일 프롬프트 호출만으로는 부족해집니다. 재사용 가능한 지침, 툴, 모델 설정 또는 구조화 출력을 묶어 라우트 핸들러, 큐에 등록된 잡, 테스트에서 공유하려면 전용 에이전트 구조체를 정의합니다. 에이전트는 티켓 요약, 청구 업무 또는 문서 작성을 돕는 전문 어시스턴트로, 한 번 설정한 후 애플리케이션에서 필요한 곳마다 프롬프트를 전달할 수 있습니다.

<a name="defining-agents"></a>
<!-- ### Defining agents -->
### Defining agents

<!-- By convention, place your agents in `src/ai/agents/` and their shared tools in `src/ai/tools/` (or keep a tool next to the agent that uses it). -->
관례에 따라 에이전트는 `src/ai/agents/`에, 에이전트가 공유하는 툴은 `src/ai/tools/`에 배치합니다. 또는 툴을 사용하는 에이전트 옆에 둘 수도 있습니다.

<!-- When an agent has fixed instructions and no per-invocation state, apply `#[ai::agent]` directly to a unit struct. You can declare its `instructions`, `output`, `tools`, `middleware`, and model options in the attribute: -->
에이전트에 고정된 지침이 있고 호출별 상태가 없다면 유닛 구조체에 `#[ai::agent]`를 직접 적용합니다. 속성에서 `instructions`, `output`, `tools`, `middleware`와 모델 옵션을 선언할 수 있습니다:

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
에이전트에 호출별 상태, 동적 지침 또는 사용자 지정 루프 훅이 필요하다면 대신 구조체에 `Agent` 트레이트를 구현하고 `impl` 블록에 `#[ai::agent]`를 적용합니다:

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
에이전트를 정의한 후에는 라우트 핸들러, 큐에 등록된 잡, 콘솔 명령어 등 애플리케이션 어디에서나 에이전트 인스턴스에서 `.prompt(...)`를 호출하고 결과를 기다릴 수 있습니다:

```rust
use laravel::ai::Agent;

use crate::ai::agents::TicketSummarizer;

let response = TicketSummarizer
    .prompt(&ticket.body)
    .await?;

let summary = &response.output;
```

<!-- Any option declared in `#[ai::agent(...)]` can be overridden for a single call through the `PendingPrompt` builder before awaiting: -->
`#[ai::agent(...)]`에서 선언한 모든 옵션은 결과를 기다리기 전에 `PendingPrompt` 빌더를 통해 단일 호출에 대해 재정의할 수 있습니다:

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
에이전트에 프롬프트를 전달할 때 `.attach(...)`를 체이닝하여 [attachments](#attachments)를 포함할 수도 있습니다:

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
`Response<T>`에는 파싱된 `output`(일반 텍스트 에이전트의 경우 `String`, 그 외에는 사용자의 [structured output](#structured-output) 타입)과 함께 마지막 단계의 원시 `text`, 모델의 `reasoning`이 있는 경우 해당 값, 웹 검색 툴에서 수집한 `citations`, 응답한 `provider` 및 `model`이 담깁니다:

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
모든 응답은 `response.usage`에서 모든 단계의 토큰 수를 집계합니다. `input_tokens`에는 모델에 전송된 전체 프롬프트 토큰 수(캐시된 토큰 포함)가, `output_tokens`에는 생성된 전체 완성 토큰 수(추론 토큰 포함)가 담기며, `total_tokens()`는 두 값의 합을 반환합니다:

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
프로바이더가 [prompt caching](#prompt-caching) 또는 추론 사용량을 보고하면 `cache_read_input_tokens`, `cache_write_input_tokens`, `reasoning_tokens`에 이러한 선택적 토큰 수가 담깁니다. 캐시에서 읽지도 캐시에 쓰지도 않은 입력 토큰 수가 필요하면 `uncached_input_tokens()`를 호출합니다:

```rust
let cached = response.usage.cache_read_input_tokens.unwrap_or(0);
let uncached = response.usage.uncached_input_tokens();
```

<!-- Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `raw_usage` holds the provider's own `usage` object as a `serde_json::Value`, so you can read any field the provider sends: -->
일부 프로바이더는 Anthropic의 `speed`와 웹 검색 횟수처럼 요청 비용에 영향을 주지만 토큰 수는 아닌 세부 정보도 보고합니다. 각 단계의 `raw_usage`에는 프로바이더 자체의 `usage` 객체가 `serde_json::Value`로 담겨 있으므로, 프로바이더가 보낸 모든 필드를 읽을 수 있습니다:

```rust
for step in &response.steps {
    let speed = step.raw_usage["speed"].as_str();
    let searches = step.raw_usage["server_tool_use"]["web_search_requests"].as_u64();

    tracing::info!(step = step.number, speed, searches, "Step finished");
}
```

<!-- The keys inside `raw_usage` differ between providers. A key the provider didn't send reads as `null`, so `as_str` and `as_u64` return `None` for it. -->
`raw_usage` 안의 키는 프로바이더마다 다릅니다. 프로바이더가 보내지 않은 키는 `null`로 읽히므로, 해당 키에 대해 `as_str`와 `as_u64`는 `None`을 반환합니다.

<!-- `response.steps` records every completed model turn in order, while `response.stopped_by` tells you why the loop ended (for example, `StoppedBy::Model`, `StoppedBy::MaxSteps`, or `StoppedBy::Approval`). -->
`response.steps`는 완료된 모든 모델 턴을 순서대로 기록하며, `response.stopped_by`는 루프가 종료된 이유를 알려줍니다(예: `StoppedBy::Model`, `StoppedBy::MaxSteps` 또는 `StoppedBy::Approval`).

<!-- #### Returning responses from handlers -->
#### Returning responses from handlers

<!-- `Response<T>` implements `IntoResponse`, so you can return an awaited prompt directly from a route handler: -->
`Response<T>`는 `IntoResponse`를 구현하므로 라우트 핸들러에서 await한 프롬프트를 직접 반환할 수 있습니다:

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
`.prompt(...).await`를 사용하면 전체 생성이 끝날 때까지 기다린 후 하나의 HTTP 응답을 전송하며, 스트리밍하지 않습니다. `Response<String>`은 `200 OK` 일반 텍스트를 반환하고, 구조화 출력 타입을 사용하는 `Response<T>`는 `200 OK` JSON을 반환하며, 툴 승인을 위해 일시 중지된 응답은 `pending_approvals`를 포함하는 `202 Accepted` JSON을 반환합니다.

<!-- To stream tokens to the browser as they arrive, call `.stream()` instead as shown in [HTTP streams](#http-streams). -->
토큰이 도착하는 대로 브라우저에 스트리밍하려면 [HTTP streams](#http-streams)에 표시된 것처럼 대신 `.stream()`을 호출합니다.

<a name="prompt-caching"></a>
<!-- ### Prompt caching -->
### Prompt caching

<!-- When an agent sends long instructions or many tool definitions on every turn, enable prompt caching in `#[ai::agent(...)]` or on the call to mark those blocks for provider-side caching: -->
에이전트가 매 턴마다 긴 지침이나 많은 툴 정의를 전송하는 경우, 해당 블록을 프로바이더 측 캐싱 대상으로 표시하려면 `#[ai::agent(...)]` 또는 호출 시 프롬프트 캐싱을 활성화합니다:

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
Anthropic은 이러한 플래그를 임시 `cache_control` 중단점으로 변환하며, 프로바이더가 `cache_write_input_tokens`와 `cache_read_input_tokens`를 반환하면 `response.usage`에 표시합니다.

<a name="streaming"></a>
<!-- ## Streaming -->
## Streaming

<a name="http-streams"></a>
<!-- ### HTTP streams -->
### HTTP streams

<!-- `PendingPrompt::stream()` returns a `Stream<T>` that implements `IntoResponse`, so you can return it directly from any route handler as server-sent events: -->
`PendingPrompt::stream()`은 `IntoResponse`를 구현하는 `Stream<T>`를 반환하므로, 모든 라우트 핸들러에서 이를 서버 전송 이벤트로 직접 반환할 수 있습니다:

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
기본적으로 Laravel은 JSON 페이로드를 포함한 명명된 SSE 이벤트(`stream_start`, `text_delta`, `tool_call`, `tool_result`, `step_finish`, `stream_end`)를 전송합니다:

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
사용자 정의 SSE 파서를 작성하지 않고 기존 프런트엔드 채팅 라이브러리와 통합하려면 `.vercel()`로 전송 형식을 [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol)로 전환하거나(`useChat`과 호환), `.ag_ui()`를 사용해 [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com)로 전환합니다(CopilotKit 같은 AG-UI 클라이언트와 호환):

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
[TanStack AI](https://tanstack.com/ai)와 같은 일부 AG-UI 클라이언트는 자체 `threadId`와 `runId`를 정해 각 요청에 포함하고, 응답에도 같은 값이 포함되기를 기대합니다. 기본적으로 Laravel은 [conversation's](#conversations) ID를 `threadId`로 보고하고 각 프롬프트에 대해 새로운 `runId`를 생성합니다. 대신 클라이언트의 ID를 보고하려면 `thread_id`와 `run_id`에 전달합니다:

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
브라우저 연결이 스트리밍 도중 끊어지면 Laravel은 스트림 수신자를 드롭하고 업스트림 프로바이더 요청을 즉시 취소하여 사용하지 않은 토큰에 대한 비용이 발생하지 않도록 합니다.

<!-- To record how a streamed response ends, attach `on_finish`, which receives the final `Response<T>`, and `on_error`, which receives the error when the stream fails, such as when the provider is overloaded partway through. If the browser disconnects first, Laravel runs `on_abort` instead: -->
스트리밍 응답이 어떻게 종료되는지 기록하려면 최종 `Response<T>`를 받는 `on_finish`와, 처리 도중 프로바이더에 과부하가 걸리는 등 스트림이 실패했을 때 오류를 받는 `on_error`를 연결합니다. 브라우저 연결이 먼저 끊어지면 Laravel은 대신 `on_abort`를 실행합니다:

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
`Stream<T>`은 `futures_util::Stream<Item = laravel::Result<Event<T>>>`을 구현하므로 Rust에서 이벤트를 순회하거나, `on_finish`, `on_error` 또는 `on_abort` 콜백을 연결하거나, `.finish().await`를 호출하여 최종 `Response<T>`를 수집할 수 있습니다:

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
스트림은 다음 `Event<T>` 배리언트를 산출합니다:

<!--
- **Lifecycle**: `StreamStart`, `StepStart`, `StepFinish(Step)`, `Finished(Response<T>)`
- **Text**: `TextStart`, `TextDelta { id, delta }`, `TextEnd`
- **Reasoning**: `ReasoningStart`, `ReasoningDelta { id, delta }`, `ReasoningEnd`
- **Tools**: `ToolInputStart`, `ToolInputDelta`, `ToolInputError`, `ToolCall(ToolCall)`, `ToolResult { result, preliminary }`, `ToolApprovalRequest { pending_approvals }`
- **Provider metadata**: `ProviderTool`, `Citation(Citation)`

<a name="broadcasting-streams"></a>
-->
- **생명주기**: `StreamStart`, `StepStart`, `StepFinish(Step)`, `Finished(Response<T>)`
- **텍스트**: `TextStart`, `TextDelta { id, delta }`, `TextEnd`
- **추론**: `ReasoningStart`, `ReasoningDelta { id, delta }`, `ReasoningEnd`
- **툴**: `ToolInputStart`, `ToolInputDelta`, `ToolInputError`, `ToolCall(ToolCall)`, `ToolResult { result, preliminary }`, `ToolApprovalRequest { pending_approvals }`
- **프로바이더 메타데이터**: `ProviderTool`, `Citation(Citation)`

<a name="broadcasting-streams"></a>
<!-- ### Broadcasting streams -->
### Broadcasting streams

<!-- To stream an agent's output from a [queued job](queues.md) to connected browsers over WebSockets, call `broadcast` with a [broadcast channel](broadcasting.md): -->
[queued job](queues.md)에서 연결된 브라우저로 WebSockets를 통해 에이전트의 출력을 스트리밍하려면 `broadcast`를 [broadcast channel](broadcasting.md)과 함께 호출합니다:

```rust
use laravel::ai;
use laravel::broadcast::Channel;

let response = ai::prompt("Generate the quarterly summary.")
    .broadcast(Channel::private("reports.42")?)
    .await?;
```

<!-- Each stream event is published immediately to the channel under its event name (such as `text_delta` and `stream_end`), and `broadcast` resolves to the final `Response<T>` once generation completes. -->
각 스트림 이벤트는 이벤트 이름(예: `text_delta` 및 `stream_end`)으로 채널에 즉시 게시되며, 생성이 완료되면 `broadcast`는 최종 `Response<T>`로 확인됩니다.

<a name="conversations"></a>
<!-- ## Storing conversations -->
## Storing conversations

<!-- By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history automatically, you don't need an extra trait or attribute on your agent: create the conversation tables and call `.for_user(...)` when invoking the agent. -->
기본적으로 에이전트 호출은 상태를 유지하지 않으며 데이터베이스에 아무것도 쓰지 않습니다. 여러 턴의 채팅 기록을 자동으로 저장하는 데 에이전트의 추가 트레이트나 속성은 필요하지 않습니다. 대화 테이블을 생성하고 에이전트를 호출할 때 `.for_user(...)`를 호출하면 됩니다.

<!-- First, create the `agent_conversations` and `agent_conversation_messages` tables by placing `laravel::ai::tables!()` in a [migration](migrations.md) file: -->
먼저 [migration](migrations.md) 파일에 `laravel::ai::tables!()`를 배치하여 `agent_conversations` 및 `agent_conversation_messages` 테이블을 생성합니다:

```rust
// database/migrations/0001_01_01_000004_create_agent_conversations_tables.rs
laravel::ai::tables!();
```

<!-- Next, scope an agent to an owner by passing a [model](models.md) reference (like `&user`) or a `(type, id)` tuple (like `("users", user_id)`) to `for_user`. The first turn creates a new conversation row, derives a `title` from the opening prompt, and returns the generated UUIDv7 on `response.conversation_id`. On subsequent turns, pass that ID to `resume` so Laravel loads the prior messages and appends the new turn: -->
다음으로 [model](models.md) 참조(예: `&user`) 또는 `(type, id)` 튜플(예: `("users", user_id)`)을 `for_user`에 전달하여 에이전트의 스코프를 소유자로 한정합니다. 첫 번째 턴에서는 새 대화 행을 생성하고, 첫 프롬프트에서 `title`을 도출하며, 생성된 UUIDv7을 `response.conversation_id`에 반환합니다. 이후 턴에서는 해당 ID를 `resume`에 전달하여 Laravel이 이전 메시지를 로드하고 새 턴을 추가하도록 합니다:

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
엔드포인트가 선택적 대화 ID를 허용하는 경우(`None`이면 새 대화를 시작하고 `Some`이면 계속함), 이를 `.conversation(...)`에 직접 전달합니다:

```rust
let reply = SupportAgent
    .for_user(&user)
    .conversation(input.conversation_id)
    .prompt(&input.message)
    .await?;
```

<!-- For one-off prompts, `.conversation(input.conversation_id, &user)` does the same in a single call. -->
일회성 프롬프트의 경우 `.conversation(input.conversation_id, &user)`은 한 번의 호출로 같은 작업을 수행합니다.

<!-- Laravel verifies that the stored conversation's `(participant_type, participant_id)` matches the caller before loading any messages. If another user tries to resume someone else's conversation ID, Laravel aborts with `404 Not Found`. -->
Laravel은 메시지를 로드하기 전에 저장된 대화의 `(participant_type, participant_id)`가 호출자와 일치하는지 확인합니다. 다른 사용자가 타인의 대화 ID로 대화를 재개하려고 하면 Laravel은 `404 Not Found`로 중단합니다.

<!-- Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database. -->
Laravel은 전체 턴이 완료될 때까지 기다리지 않고 각 단계가 끝나는 즉시 메시지를 저장합니다. 여러 단계로 이루어진 실행이 도중에 실패하거나 클라이언트 연결이 끊어져도 사용자의 프롬프트와 완료된 툴 호출은 데이터베이스에 남습니다.

<!-- When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `Attachment::from_storage`. -->
메시지에 스토리지 디스크나 로컬 경로의 첨부 파일([attachments](#attachments))이 있으면 Laravel은 각 파일에 대한 참조를 저장하고 이후 대화 턴에서 파일을 다시 읽으므로, 대화가 계속될 수 있는 동안 파일을 유지해야 합니다. 파일이 삭제된 경우 Laravel은 첨부 파일을 더 이상 사용할 수 없다고 모델에 알리고 대화를 계속합니다. 업로드된 파일은 메시지와 함께 데이터베이스에 저장되므로, 큰 파일을 업로드할 때는 먼저 파일을 저장하고([store the file](filesystem.md)) `Attachment::from_storage`로 첨부합니다.

<a name="limiting-loaded-messages"></a>
<!-- #### Limiting loaded messages -->
#### Limiting loaded messages

<!-- When resuming a conversation, Laravel loads the most recent 100 messages by default (and trims any leading orphaned tool-result message if the cutoff splits a tool call pair). To change that window, set `max_conversation_messages` in `#[ai::agent(...)]` or chain `.max_conversation_messages(...)` on a call: -->
대화를 재개할 때 Laravel은 기본적으로 가장 최근 메시지 100개를 로드합니다. 이때 경계에서 툴 호출 쌍이 나뉘면 앞부분에 짝 없이 남은 툴 결과 메시지를 제거합니다. 이 범위를 변경하려면 `#[ai::agent(...)]`에서 `max_conversation_messages`를 설정하거나 호출에 `.max_conversation_messages(...)`를 체이닝합니다:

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
데이터베이스에서 비활성 대화와 해당 메시지를 삭제하려면 보존 기간을 지정하여 `ai::prune_conversations`를 호출합니다(예: [scheduled task](scheduling.md) 내부에서 호출). 삭제된 대화의 수가 반환됩니다:

```rust
use laravel::ai;
use laravel::time::ToSpan;

let deleted = ai::prune_conversations(30.days()).await?;
```

<a name="attaching-metadata"></a>
<!-- #### Attaching metadata -->
#### Attaching metadata

<!-- To store application-specific metadata (like a `ticket_id` or `source`) on a conversation and its messages, chain `.meta(...)` onto `for_user` or the prompt. Laravel merges your keys into `agent_conversations.meta` and into `agent_conversation_messages.meta` alongside the framework's `provider`, `model`, `invocation_id`, and `citations` fields: -->
대화와 해당 메시지에 애플리케이션별 메타데이터(예: `ticket_id` 또는 `source`)를 저장하려면 `for_user` 또는 프롬프트에 `.meta(...)`를 체이닝합니다. Laravel은 지정한 키를 `agent_conversations.meta`에 병합하고, `agent_conversation_messages.meta`에는 프레임워크의 `provider`, `model`, `invocation_id`, `citations` 필드와 함께 병합합니다:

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
`laravel::ai::tables!()` 마이그레이션은 직접 쿼리할 수도 있는 테이블 두 개를 생성합니다. 예를 들어 사용자의 대화 사이드바를 렌더링하거나, 토큰 사용량을 확인하거나, 승인을 기다리는 턴을 찾는 데 사용할 수 있습니다.

<!-- **`agent_conversations`** (indexed on `(participant_type, participant_id, updated_at)` and `(updated_at)`): -->
**`agent_conversations`** (`(participant_type, participant_id, updated_at)` 및 `(updated_at)`에 인덱스가 설정됨):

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
| 컬럼 | 설명 |
| --- | --- |
| `id` | UUIDv7 문자열 기본 키 |
| `participant_type` | 소유 모델의 morph 이름(또는 사용자 지정 타입 문자열) |
| `participant_id` | 소유 모델의 기본 키(또는 사용자 지정 ID 문자열) |
| `title` | 첫 프롬프트에서 생성된 제목 |
| `meta` | 사용자 지정 대화 메타데이터를 위한 nullable JSON 객체 |
| `created_at`, `updated_at` | 타임스탬프 |

<!-- **`agent_conversation_messages`** (indexed on `(conversation_id, id)` and `(conversation_id, status, created_at)`): -->
**`agent_conversation_messages`** (`(conversation_id, id)` 및 `(conversation_id, status, created_at)`에 인덱스 적용):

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
| 컬럼 | 설명 |
| --- | --- |
| `id` | 자동 증가하는 기본 키 |
| `conversation_id` | `agent_conversations.id`에 연결 |
| `agent` | 해당 턴을 처리한 에이전트의 이름 |
| `role` | `"system"`, `"user"`, `"assistant"` 또는 `"tool"` |
| `status` | `"completed"`, `"awaiting_approval"` 또는 `"failed"` |
| `content` | 표시 또는 검색을 위한 일반 텍스트 콘텐츠 |
| `payload` | 재생을 위한 전체 직렬화된 `Message` JSON(툴 호출, 결과, 추론, 첨부 파일) |
| `usage` | assistant 턴의 nullable JSON 토큰 수 |
| `meta` | `provider`, `model`, `invocation_id`, `citations` 및 사용자 정의 `.meta(...)` 필드가 포함된 nullable JSON |
| `created_at` | 타임스탬프 |

<a name="structured-output"></a>
<!-- ## Structured output -->
## Structured output

<!-- Free-form text works well for chat replies, but many workflows need structured data your application can branch on or store in a database, like summarizing an incoming support ticket with a confidence score and an optional assignee. Parsing those values out of prose is brittle, so Laravel lets you ask the model for a typed Rust struct instead. -->
자유 형식 텍스트는 채팅 답변에 적합하지만, 많은 워크플로에는 애플리케이션에서 분기 처리하거나 데이터베이스에 저장할 수 있는 구조화된 데이터가 필요합니다. 예를 들어 접수된 지원 티켓을 신뢰도 점수 및 선택적인 담당자와 함께 요약하는 경우가 있습니다. 일반 텍스트에서 이러한 값을 파싱하는 방식은 취약하므로, Laravel에서는 대신 모델에 타입이 지정된 Rust 구조체를 요청할 수 있습니다.

<!-- Derive `ai::Schema` on a `Serialize` and `Deserialize` struct and pass it to `output` in `#[ai::agent]`. Laravel generates a JSON Schema from your struct, sends it to the model, and parses the reply into your type: -->
`Serialize`와 `Deserialize`를 구현한 구조체에 `ai::Schema`를 derive하고, 해당 구조체를 `#[ai::agent]`의 `output`에 전달합니다. Laravel은 구조체에서 JSON Schema를 생성해 모델에 전송하고, 응답을 해당 타입으로 파싱합니다:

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
`TriageAgent.prompt(...)`를 호출하면 `Response<TicketTriage>`가 반환되므로, `response.output`은 이미 타입이 지정된 `TicketTriage`입니다:

```rust
let triage = TriageAgent
    .prompt("Checkout returns HTTP 500 for every card.")
    .await?
    .output;
```

<!-- #### Ad-hoc structured output -->
#### Ad-hoc structured output

<!-- When you don't need a reusable agent struct, you can request structured output on a one-off `ai::agent` call with `output::<T>()`: -->
재사용 가능한 에이전트 구조체가 필요하지 않다면, 일회성 `ai::agent` 호출에서 `output::<T>()`를 사용해 구조화 출력을 요청할 수 있습니다:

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
`ai::Schema`를 파생한 열거형은 출력 구조체의 필드로 사용하거나 최상위 출력 자체로 사용할 수 있으며, `#[serde(rename_all = "snake_case")]` 같은 표준 Serde 속성이 적용됩니다:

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
필드나 열거형 배리언트에 이름과 타입 외에 추가 지침이 필요하면 문서 주석을 추가합니다. Laravel은 모델을 위해 문서 주석을 JSON Schema의 `description` 필드로 포함합니다:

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
Rust 타입은 이미 강력한 기본 스키마를 적용합니다. 필수 필드에는 `required`가 표시됩니다. `Option<T>` 필드는 선택 사항입니다. 숫자와 불리언은 해당 타입과 일치해야 하며, 열거형에는 선언된 배리언트만 사용할 수 있습니다.

<!-- When you need tighter bounds than the type system expresses, add `#[validate(..)]` attributes to your fields. Supported constraints are `min` (or `min_value`), `max` (or `max_value`), `min_length`, `max_length`, `min_items`, `max_items`, and `pattern`: -->
타입 시스템이 표현하는 것보다 더 엄격한 제약이 필요하면 필드에 `#[validate(..)]` 속성을 추가합니다. 지원되는 제약 조건은 `min`(또는 `min_value`), `max`(또는 `max_value`), `min_length`, `max_length`, `min_items`, `max_items`, `pattern`입니다:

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
모델이 잘못된 형식의 JSON을 반환하거나 `#[validate(..)]` 제약 조건을 위반하면, Laravel은 허용된 실행 단계가 남아 있을 때 유효성 검증 오류를 자동으로 추가하고 한 번 재시도합니다. 재시도도 실패하면 호출은 `ai::InvalidOutput` 오류를 반환합니다.

<a name="tools"></a>
<!-- ## Tools -->
## Tools

<a name="defining-tools"></a>
<!-- ### Defining tools -->
### Defining tools

<!-- Tools give an agent the ability to look up data from your application or perform actions while generating a response. Every `#[ai::tool]` function runs inside the active Laravel application context, so it can query your database and models directly, read from `cache` or `storage`, and inject services from the container. -->
툴을 사용하면 에이전트가 응답을 생성하는 동안 애플리케이션에서 데이터를 조회하거나 작업을 수행할 수 있습니다. 모든 `#[ai::tool]` 함수는 활성 Laravel 애플리케이션 컨텍스트에서 실행되므로 데이터베이스와 모델을 직접 쿼리하고, `cache` 또는 `storage`에서 데이터를 읽고, 컨테이너에서 서비스를 주입받을 수 있습니다.

<!-- Mark an `async fn` with `#[ai::tool]`, document the function and its parameters with doc comments, and return it from your agent's `tools` method: -->
`async fn`에 `#[ai::tool]`을 표시하고, 문서화 주석으로 함수와 해당 파라미터를 설명한 다음, 에이전트의 `tools` 메서드에서 반환합니다:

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
각 파라미터의 타입, 문서화 주석, `#[validate(..)]` 규칙이 모델에 전송되는 JSON Schema가 됩니다. 실패할 수 없는 툴은 `laravel::Result`를 생략하고 `Serialize` 값 또는 `ToolOutput`을 직접 반환할 수 있습니다:

```rust
/// Return the current UTC timestamp.
#[ai::tool]
async fn current_time() -> String {
    laravel::now().to_string()
}
```

<!-- You can mix `#[ai::tool]` functions with [provider tools](#provider-tools) in your agent's `tools` method, or attach a tool to an individual prompt call with `.tool(...)`: -->
에이전트의 `tools` 메서드에서 `#[ai::tool]` 함수와 [provider tools](#provider-tools)를 함께 사용하거나, `.tool(...)`을 사용해 개별 프롬프트 호출에 툴을 추가할 수 있습니다:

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
`#[ai::tool]`은 원래 `async fn`을 그대로 유지하므로, 모델을 사용하지 않고 단위 테스트에서 `lookup_order(42).await`를 직접 호출할 수도 있습니다.

<a name="injecting-the-agent-and-services"></a>
<!-- #### Injecting the agent and services -->
#### Injecting the agent and services

<!-- Tool functions can borrow the running agent instance as a leading `&MyAgent` parameter and resolve `Inject<T>` or `Section<T>` parameters from the [service container](container.md). None of these injected parameters appear in the JSON Schema sent to the model. Because tools may run concurrently, the agent parameter must be a shared reference: -->
툴 함수는 실행 중인 에이전트 인스턴스를 첫 번째 `&MyAgent` 파라미터로 빌려 사용하고, `Inject<T>` 또는 `Section<T>` 파라미터를 [service container](container.md)에서 주입받을 수 있습니다. 이렇게 주입된 파라미터는 모델에 전송되는 JSON Schema에 나타나지 않습니다. 툴이 동시에 실행될 수 있으므로 에이전트 파라미터는 공유 참조여야 합니다:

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
툴에 현재 호출에 관한 메타데이터가 필요하거나 실행 중 진행 상황을 스트리밍해야 한다면 `ToolContext` 파라미터를 추가합니다. 주입된 서비스와 마찬가지로 `ToolContext`는 모델의 JSON Schema에 나타나지 않습니다.

<!-- `ToolContext` exposes `invocation_id`, `tool_call_id`, and `step_number` for logging or correlation, along with `progress` to emit intermediate progress updates while a slow tool is still working: -->
`ToolContext`는 로깅이나 상관관계 추적에 사용할 수 있는 `invocation_id`, `tool_call_id`, `step_number`와 실행 속도가 느린 툴이 작동하는 동안 중간 진행 상황을 전송할 수 있는 `progress`를 노출합니다:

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
진행 상황은 툴이 실행되는 동안 클라이언트에 실시간으로 스트리밍되며 AI 프로바이더에는 전송되지 않으므로 모든 프로바이더에서 동일하게 작동합니다. Laravel의 기본 SSE 스트림에서는 각 업데이트가 `preliminary: true`를 포함한 `tool_result` 이벤트로 도착합니다. `.vercel()` 스트림에서는 `preliminary: true`를 포함한 `tool-output-available` 청크로, `.ag_ui()` 스트림에서는 `ACTIVITY_SNAPSHOT` 이벤트(`activityType: "TOOL_OUTPUT"`)로 전송됩니다. 에이전트를 스트리밍 없이 호출하면(예: 큐에 추가된 잡에서 호출하거나 `.await`를 사용한 경우) `ctx.progress`는 아무 동작도 수행하지 않습니다.

<a name="concurrency-and-errors"></a>
<!-- ### Concurrency and errors -->
### Concurrency and errors

<!-- When a model requests several tool calls in one step, Laravel runs them concurrently and returns their results in the order the model requested them. To cap how many tool calls can run at the same time, set `tool_call_concurrency` on an agent or on an individual prompt: -->
모델이 한 단계에서 여러 툴 호출을 요청하면 Laravel은 이를 동시에 실행하고 모델이 요청한 순서대로 결과를 반환합니다. 동시에 실행할 수 있는 툴 호출의 수를 제한하려면 에이전트 또는 개별 프롬프트에 `tool_call_concurrency`를 설정합니다:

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
특정 툴이 같은 단계의 다른 툴 호출과 겹치지 않고 단독으로 실행되도록 하려면 `sequential`로 표시합니다:

```rust
/// Append an entry to the account ledger.
#[ai::tool(sequential)]
async fn record_ledger_entry(amount: i64, memo: String) -> laravel::Result<String> {
    // Write the entry...
    Ok("Recorded.".into())
}
```

<!-- Tool errors follow a safe default so internal failures do not leak into model prompts. Errors with a `4xx` HTTP status, such as `laravel::abort_with(404, "Order #999 does not exist.")`, and argument validation errors are returned to the model as a failed tool result so the model can recover. Any `5xx` or unexpected error is reported through `laravel::report` and returned to the model as `"The tool call failed."`. -->
툴 오류는 내부 실패가 모델 프롬프트에 노출되지 않도록 안전한 기본 동작을 따릅니다. `laravel::abort_with(404, "Order #999 does not exist.")`와 같이 HTTP 상태가 `4xx`인 오류와 인수 유효성 검증 오류는 모델이 복구할 수 있도록 실패한 툴 결과로 모델에 반환됩니다. 모든 `5xx` 또는 예상치 못한 오류는 `laravel::report`를 통해 보고되고 `"The tool call failed."`로 모델에 반환됩니다.

<a name="sub-agents"></a>
<!-- ### Sub-agents -->
### Sub-agents

<!-- Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `laravel::ai::tools::agent`, you can expose any `Agent` as a tool that a parent agent can delegate work to. -->
복잡한 워크플로는 모든 지시사항과 툴을 하나의 프롬프트에 넣는 것보다 특정 분야에 집중하는 여러 전문가에게 나누는 편이 더 잘 작동하는 경우가 많습니다. `laravel::ai::tools::agent`를 사용하면 모든 `Agent`를 부모 에이전트가 작업을 위임할 수 있는 툴로 노출할 수 있습니다.

<!-- When the parent model decides to delegate, it invokes the sub-agent tool with a `prompt` string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent. For example, a customer support agent can delegate deep billing investigations to a dedicated `BillingSpecialist` agent: -->
부모 모델이 위임하기로 결정하면 `prompt` 문자열과 함께 하위 에이전트 툴을 호출합니다. 하위 에이전트는 자체 모델, 지시사항, 툴을 사용하여 실행된 후 최종 출력을 부모 에이전트에 반환합니다. 예를 들어 고객 지원 에이전트는 심층적인 청구 조사를 전담 `BillingSpecialist` 에이전트에 위임할 수 있습니다:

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
`tools::agent`는 하위 에이전트를 생성하는 모든 클로저를 허용하므로 부모 에이전트에서 컨텍스트(예: `tenant_id` 또는 `user_id`)를 캡처하여 전문가에게 전달할 수 있습니다:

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
하위 에이전트가 [structured output](#structured-output) 타입을 정의하면 Laravel은 출력을 상위 에이전트에 반환하기 전에 자동으로 JSON으로 직렬화합니다.

<!--
> [!NOTE]
> Sub-agents can't use tools that require [human approval](#tool-approvals). If a sub-agent calls one, the tool doesn't run, and the parent agent is told that the sub-agent's call failed. Register tools that need approval on the parent agent instead.
-->
> [!NOTE]
> 하위 에이전트는 [human approval](#tool-approvals)이 필요한 툴을 사용할 수 없습니다. 하위 에이전트가 이러한 툴을 호출하면 툴은 실행되지 않으며, 상위 에이전트에 하위 에이전트의 호출이 실패했다는 사실이 전달됩니다. 승인이 필요한 툴은 대신 상위 에이전트에 등록합니다.

<a name="dynamic-and-provider-tools"></a>
<!-- ### Dynamic and provider tools -->
### Dynamic and provider tools

<!-- Beyond compile-time `#[ai::tool]` functions, Laravel supports tools whose schemas are built at runtime as well as built-in tools hosted by the AI provider. -->
Laravel은 컴파일 타임에 정의되는 `#[ai::tool]` 함수 외에도 런타임에 스키마가 만들어지는 툴과 AI 프로바이더에서 호스팅하는 내장 툴을 지원합니다.

<a name="dynamic-tools"></a>
<!-- #### Dynamic tools -->
#### Dynamic tools

<!-- When a tool's schema is only known at runtime (like an MCP tool or a database-defined webhook), build it with `Tool::dynamic`: -->
MCP 툴이나 데이터베이스에 정의된 웹훅처럼 툴의 스키마를 런타임에만 알 수 있는 경우 `Tool::dynamic`으로 툴을 만듭니다:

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
AI 프로바이더의 인프라에서 실행되는 내장 툴은 `laravel::ai::tools`에 있습니다:

```rust
use laravel::ai::{Tools, tools};

let tools = Tools::new()
    .with(tools::web_search().max_uses(3))
    .with(tools::web_fetch())
    .with(tools::code_execution());
```

<!-- `ai::tools` provides `web_search()`, `web_fetch()`, `code_execution()`, and `file_search(store_ids)`. The Laravel Cloud Model Gateway doesn't run provider tools, so `laravel-cloud` refuses them before sending the request. -->
`ai::tools`은 `web_search()`, `web_fetch()`, `code_execution()`, `file_search(store_ids)`를 제공합니다. Laravel Cloud Model Gateway는 프로바이더 툴을 실행하지 않으므로 `laravel-cloud`는 요청을 보내기 전에 이를 거부합니다.

<a name="tool-choice-and-repair"></a>
<!-- ### Tool choice and repair -->
### Tool choice and repair

<!-- To force the model to call a tool on the first step, pass `ToolChoice::Required` or `ToolChoice::tool("...")` to `.tool_choice(...)` (or `ToolChoice::None` to disable tools for a prompt): -->
모델이 첫 번째 단계에서 툴을 호출하도록 강제하려면 `ToolChoice::Required` 또는 `ToolChoice::tool("...")`을 `.tool_choice(...)`에 전달합니다. 프롬프트에서 툴을 비활성화하려면 `ToolChoice::None`을 전달합니다:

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
첫 번째 단계가 완료되면 Laravel은 강제된 툴 선택을 자동 선택으로 되돌려 모델이 무한히 반복하는 대신 최종 답변을 작성할 수 있도록 합니다.

<!-- If a model hallucinates a tool name or emits malformed arguments, you can enable `repair_unknown_tools(true)` so unknown tool names become a recoverable tool error listing the available tools. For custom repair logic, such as mapping an alias or fixing a JSON shape, attach `repair_tool_call`: -->
모델이 존재하지 않는 툴 이름을 만들어 내거나 잘못된 형식의 인수를 출력하는 경우 `repair_unknown_tools(true)`를 활성화하면 알 수 없는 툴 이름이 사용 가능한 툴 목록을 포함하는 복구 가능한 툴 오류로 처리됩니다. 별칭을 매핑하거나 JSON 구조를 수정하는 등의 사용자 정의 복구 로직을 사용하려면 `repair_tool_call`을 연결합니다:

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
Laravel은 `.await`와 `.stream()` 모두에서 모든 다단계 생성을 하나의 단계 루프로 실행합니다. 이 루프는 두 가지 방식으로 커스터마이징할 수 있습니다. 에이전트별 판단을 위한 경량 `prepare_step` 및 `stop_when` 훅과 캐싱, 예산, 가드레일, 텔레메트리 같은 횡단 관심사를 위한 재사용 가능한 `Middleware`입니다. 두 방식은 같은 `PendingStep` 파이프라인에서 동작하며 함께 조합할 수 있습니다.

<a name="preparing-steps-and-stop-conditions"></a>
<!-- ### Preparing steps and stop conditions -->
### Preparing steps and stop conditions

<!-- Use `prepare_step` when you want to inspect completed steps and adjust the next step before it goes to the provider. For example, an agent might start on a cheaper model to gather facts with read-only tools and switch to a stronger model with no tools for the final answer: -->
완료된 단계를 살펴보고 다음 단계가 프로바이더로 전달되기 전에 조정하려면 `prepare_step`을 사용합니다. 예를 들어 에이전트는 더 저렴한 모델에서 읽기 전용 툴로 사실을 수집하기 시작한 다음, 최종 답변을 위해 툴 없이 더 강력한 모델로 전환할 수 있습니다:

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
단일 프롬프트 호출에 `prepare_step`과 `stop_when`을 연결하고 `Stop` 조건 하나 또는 조건 목록을 전달할 수도 있습니다:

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
`after_steps`, `on_tool_call`, `on_token_budget` 외에도 `Stop`은 `Stop::on_any_tool_call(["a", "b"])`과 커스텀 판정 함수를 위한 `Stop::when(|ctx| ...)`을 제공합니다.

<!-- After the prompt finishes, inspect `response.stopped_by` to see why the loop ended: -->
프롬프트가 완료되면 `response.stopped_by`를 확인하여 루프가 종료된 이유를 알아볼 수 있습니다:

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
긴 툴 호출 루프에서는 크기가 큰 툴 출력과 추론 블록이 쌓여 입력 토큰 비용이 증가하거나 모델의 컨텍스트 윈도우를 차지할 수 있습니다. `prepare_step` 안에서 `ai::prune_messages`를 호출하면 모델에 전송되는 메모리 내 메시지에서 오래된 추론 또는 툴 페이로드를 제거하면서 남은 모든 툴 호출과 그 결과의 짝을 유지할 수 있습니다. 이는 프로바이더에 전송되는 내용에만 영향을 주며, 영구 저장된 [conversation](#conversations)에서 메시지를 삭제하지는 않습니다.

<!-- Pass the pruned messages to `with_messages` (for the current step only) or `replace_history` (to carry the compacted message list forward into later steps of the loop): -->
정리된 메시지를 `with_messages`(현재 단계에만 적용) 또는 `replace_history`(압축된 메시지 목록을 루프의 이후 단계에도 전달)에 전달합니다:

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
프로바이더 호출 자체를 감싸거나, 캐시된 응답으로 호출을 건너뛰거나, 루프를 조기에 중단하거나, 여러 에이전트에서 하나의 폴리시를 재사용하려면 `ai::Middleware`를 구현합니다. HTTP 미들웨어와 마찬가지로 각 계층은 `PendingStep`과 `Next` 핸들을 받아 `StepResult`를 반환합니다:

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
`#[ai::agent(middleware = [...])]` 또는 `Agent::middleware`를 통해 에이전트에 미들웨어를 연결하거나, `.middleware(EnforceTokenBudget { max_tokens: 50_000 })`로 호출별로 연결합니다. 이때 단일 미들웨어 또는 `ai::middleware![...]`를 전달할 수 있습니다:

```rust
use laravel::ai::{self, Agent};

#[ai::agent(
    instructions = "You are a helpful support assistant.",
    middleware = [EnforceTokenBudget { max_tokens: 50_000 }],
)]
pub struct BudgetedSupportAgent;
```

<!-- A middleware can return `next.run(step).await?` to proceed, `StepResult::respond(response)` to short-circuit the provider with a cached or synthetic step response, or `StepResult::stop()` to end the loop cleanly with `StoppedBy::Middleware`. Use `prepare_step` and `stop_when` for rules specific to one agent; reach for `Middleware` when you need to wrap the provider call, cache responses, or reuse one policy across agents. -->
미들웨어는 계속 진행하려면 `next.run(step).await?`를, 캐시된 응답이나 인위적으로 생성한 스텝 응답으로 프로바이더 호출을 건너뛰려면 `StepResult::respond(response)`를, `StoppedBy::Middleware`와 함께 루프를 정상적으로 종료하려면 `StepResult::stop()`을 반환할 수 있습니다. 한 에이전트에만 적용되는 규칙에는 `prepare_step`과 `stop_when`을 사용하고, 프로바이더 호출을 감싸거나 응답을 캐시하거나 여러 에이전트에서 하나의 폴리시를 재사용해야 할 때는 `Middleware`를 사용합니다.

<a name="tool-approvals"></a>
<!-- ## Tool approvals -->
## Tool approvals

<a name="requiring-approval"></a>
<!-- ### Requiring approval -->
### Requiring approval

<!-- Some tools perform sensitive or irreversible actions, such as deleting files, sending emails, or issuing refunds, and should pause for human confirmation before running. Add `approve` to `#[ai::tool]` to always require approval before the tool executes: -->
일부 툴은 파일 삭제, 이메일 전송, 환불 처리와 같이 민감하거나 되돌릴 수 없는 작업을 수행하므로 실행 전에 일시 중지하여 사람의 확인을 받아야 합니다. 툴 실행 전에 항상 승인을 요구하려면 `#[ai::tool]`에 `approve`를 추가합니다:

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
일괄적으로 승인을 요구하는 것이 지나치게 엄격하다면 `approve = predicate`로 판별 함수를 전달하여 제안된 인수를 검사하고 확인이 필요한지 동적으로 결정합니다. 판별 함수의 파라미터는 공유 참조(`&u64`, `&String`)를 받으므로 승인 여부를 확인할 때 인수를 복제하지 않습니다. `None`을 반환하면 툴이 즉시 실행되고, `Some(Approval::required(..))`을 반환하면 스텝 루프가 일시 중지되며 검토자를 위한 사유가 첨부됩니다:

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
툴 호출을 승인해도 사용자가 해당 작업을 수행할 권한이 있는지는 확인하지 않으므로, 라우트 핸들러에서처럼 툴 내부에서 작업을 인가해야 합니다. 이 예제에서는 `OrderPolicy`의 `refund` 메서드가 사용자의 주문 환불 가능 여부를 결정합니다. 폴리시 작성에 관한 자세한 내용은 가이드를 확인합니다([authorization guide](authorization.md#writing-policies)).

<!-- You can also override a tool's approval setting per agent in `fn tools(&self)` using `.without_approval()` or `.require_approval(...)`: -->
또한 `fn tools(&self)`에서 `.without_approval()` 또는 `.require_approval(...)`을 사용하여 에이전트별로 툴의 승인 설정을 재정의할 수 있습니다:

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
승인이 필요한 툴이 호출되면 `prompt().await`는 툴을 실행하지 않고 정상적으로 일시 중지되며, `response.is_awaiting_approval()`을 `true`로 설정하고 `response.pending_approvals`를 채웁니다. 각 `PendingApproval`은 툴 호출의 `id`, `tool` 이름, 제안된 `arguments` 및 선택적 `reason`을 제공합니다:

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
일시 중지된 [conversation](#conversations)을 재개하려면 대기 중인 모든 툴 호출을 포함하는 `Decisions` 값으로 `.for_user(&user).resume(conversation_id).approvals(decisions)`를 호출합니다. `resume`이 조회 범위를 `user`로 제한하므로 Laravel은 대화 소유권을 자동으로 확인하고, 다른 사용자가 대화를 소유한 경우 `404`를 반환합니다:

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
툴을 실행하기 전에 모델이 제안한 인수를 수정하거나, `.approve_remaining()` 또는 `.reject_remaining(...)`으로 나머지 대기 중인 호출에 적용할 대체 결정을 지정할 수도 있습니다:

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
단일 호출이나 일괄 처리의 경우 `Decisions::approve(id)`, `Decisions::approve_all()`, `Decisions::reject(id, reason)`, `Decisions::reject_all(reason)`을 간결한 단축 표현으로 사용할 수 있습니다.

<!-- If you aren't using database conversations, store `paused.messages` yourself (for example, in the session or cache) and pass them back to `resume_approvals`: -->
데이터베이스에 대화를 저장하지 않는 경우 `paused.messages`를 직접 저장하고(예: 세션 또는 캐시에 저장) `resume_approvals`에 다시 전달합니다:

```rust
let final_response = BillingAgent { user }
    .resume_approvals(paused.messages, decisions)
    .await?;
```

<!-- A rejection with a reason is sent back to the model as a tool result so it can adjust its plan and reply. Passing an empty reason (`""`) stops the loop cleanly without calling the model again. Every pending tool call must receive a decision; submitting stale, missing, or unknown call IDs fails with a `409` `ApprovalMismatch` error. -->
사유가 포함된 거부는 툴 결과로 모델에 다시 전달되어 모델이 계획을 조정하고 응답할 수 있습니다. 빈 사유(`""`)를 전달하면 모델을 다시 호출하지 않고 루프가 깔끔하게 중지됩니다. 대기 중인 모든 툴 호출에 대한 결정을 내려야 합니다. 오래되었거나 누락되었거나 알 수 없는 호출 ID를 제출하면 `409` `ApprovalMismatch` 오류가 발생합니다.

<!-- During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.vercel()` streams, and interrupts on `.ag_ui()` streams. -->
[streaming](#streaming) 중에 일시 중지되면 Laravel의 기본 SSE 스트림에서는 `tool_approval_request` 이벤트가, `.vercel()` 스트림에서는 네이티브 툴 승인 파트가, `.ag_ui()` 스트림에서는 인터럽트가 발생합니다.

<a name="complete-approval-flow"></a>
<!-- ### Complete approval flow -->
### Complete approval flow

<!-- In a web application, a single chat endpoint can handle both new user messages and approval decisions for an existing conversation. The handler below loads the authenticated user's conversation, submits either the new message or the user's approval decisions, and returns the updated state to your frontend: -->
웹 애플리케이션에서는 단일 채팅 엔드포인트가 새 사용자 메시지와 기존 대화의 승인 결정을 모두 처리할 수 있습니다. 아래 핸들러는 인증된 사용자의 대화를 불러오고, 새 메시지 또는 사용자의 승인 결정을 제출한 다음, 업데이트된 상태를 프런트엔드에 반환합니다:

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
응답 상태가 `awaiting_approval`이면 프런트엔드가 `approvals`의 대기 중인 호출을 렌더링하고, 각 툴 호출 ID에 대해 `true` 또는 `false`를 지정하여 사용자의 선택을 동일한 엔드포인트로 전송합니다:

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
툴 승인에 몇 시간이나 며칠이 걸릴 수 있는 경우(예: 재무 관리자가 큰 금액의 환불을 검토하기를 기다리는 경우) 툴 승인을 지속성 있는 [workflows](workflows.md)와 함께 사용할 수 있습니다. `Response`, `Message`, `Decisions`는 모두 `Serialize`와 `Deserialize`를 구현하므로, 워크플로는 한 단계에서 에이전트를 실행하고 `run.wait_for`로 실행 상태를 저장한 채 검토자가 응답할 때까지 대기한 후 다음 단계에서 에이전트를 재개할 수 있습니다. 대기 중에는 큐 워커를 점유하지 않습니다:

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
관리자가 애플리케이션에서 대기 중인 환불을 검토하면 라우트 핸들러가 `workflow::resume` 함수를 사용해 관리자의 `Decisions`를 대기 중인 워크플로에 전달합니다:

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
대기 토큰은 비밀 값이 아니라 식별자이므로 [authorization](authorization.md) 또는 [signed URL](urls.md#signed-urls)로 승인 라우트를 보호합니다. `workflow::resume` 함수가 결정 사항을 전달하면 Laravel은 워크플로를 깨우고, 모델을 다시 호출하지 않고 저장된 `"draft refund"` 결과를 재생한 다음 `"finish refund"`를 실행하여 에이전트 턴을 완료합니다.

<a name="images"></a>
<!-- ## Images -->
## Images

<!-- The `ai::image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `ImageResponse` gives you the raw encoded image bytes (`&[u8]`, such as PNG or JPEG) alongside its `mime_type()`, ready to return from an HTTP response, encode with `to_data_url()`, or [store on disk](#storing-images): -->
`ai::image` 헬퍼는 `gemini`, `openai`, `xai` 또는 모든 `OpenAiCompatible` 프로바이더를 통해 이미지를 생성하고 편집합니다. 반환된 `ImageResponse`에서 `bytes()` 메서드는 PNG나 JPEG 등의 형식으로 인코딩된 이미지의 원시 바이트(`&[u8]`)를 반환하고, `mime_type()` 메서드는 이미지의 MIME 타입을 반환합니다. 이 이미지를 HTTP 응답으로 반환하거나 `to_data_url()`로 인코딩하거나 디스크에 저장할 수 있습니다([store on disk](#storing-images)):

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
`laravel::prelude::*`를 통해 AI 확장 트레이트를 스코프로 가져오므로, 임의의 문자열에 직접 `.to_image()`를 체이닝하여 동일한 `PendingImage` 요청을 생성할 수도 있습니다:

```rust
use laravel::prelude::*;

let image = "A watercolor coffee shop at sunrise"
    .to_image()
    .landscape()
    .await?;
```

<!-- Inspect `image.usage` for reported token counts (`total_tokens()`, `image_input_tokens`, and `image_output_tokens`) alongside `image.provider` and `image.model`. -->
`image.usage`에서 보고된 토큰 수(`total_tokens()`, `image_input_tokens`, `image_output_tokens`)와 `image.provider` 및 `image.model`을 확인합니다.

<a name="generating-and-editing-images"></a>
<!-- ### Generating and editing images -->
### Generating and editing images

<!-- Control the image's aspect ratio with `.square()`, `.portrait()`, `.landscape()`, or `.size("16:9")`, and choose the output quality with `ImageQuality::Low`, `ImageQuality::Medium`, or `ImageQuality::High`. Because image generation can take longer than a text call, `.timeout(...)` defaults to 120 seconds and accepts any duration span: -->
`.square()`, `.portrait()`, `.landscape()` 또는 `.size("16:9")`로 이미지의 가로세로 비율을 제어하고, `ImageQuality::Low`, `ImageQuality::Medium` 또는 `ImageQuality::High`로 출력 품질을 선택합니다. 이미지 생성은 텍스트 호출보다 오래 걸릴 수 있으므로 `.timeout(...)`의 기본값은 120초이며 임의의 시간 범위를 지정할 수 있습니다:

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
생성된 이미지를 먼저 디스크에 기록하지 않고 `<img>` 태그나 JSON 응답에 직접 임베딩하려면 `to_data_url()`을 호출하여 base64 `data:` URI로 인코딩합니다:

```rust
let image = ai::image("A minimal logo for a weather app").await?;

let data_url = image.to_data_url();
// "data:image/png;base64,..."
```

<a name="editing-images"></a>
<!-- #### Editing images -->
#### Editing images

<!-- To edit an existing image or guide the style of a new one, attach reference images with `.attach(...)` or `.attachments([...])`. You may pass an `Attachment` from storage, a local path, a URL, raw bytes, or an `&UploadedFile` from a request directly. When editing with OpenAI, you may also pass a transparency mask with `.mask(...)`: -->
기존 이미지를 편집하거나 새 이미지의 스타일을 지정하려면 `.attach(...)` 또는 `.attachments([...])`로 참조 이미지를 첨부합니다. 스토리지, 로컬 경로, URL 또는 원시 바이트로 만든 `Attachment`나 요청에서 가져온 `&UploadedFile`을 직접 전달할 수 있습니다. OpenAI로 편집할 때는 `.mask(...)`로 투명도 마스크를 전달할 수도 있습니다:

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
`.provider_option(...)`을 통해 `n`을 전달하면 OpenAI와 xAI는 한 번의 요청으로 여러 이미지를 반환할 수 있습니다. `response.images`, `response.len()` 또는 `response.first()`를 통해 생성된 각 이미지를 확인합니다:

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
모든 호출에서 `.provider(...)`와 `.model(...)`로 프로바이더나 모델을 재정의하거나, `ai::failover(["gemini", "openai"])`를 전달하여 프로바이더를 사용할 수 없을 때 자동으로 대체 프로바이더를 사용하거나, `OpenAi::with_api_key(...)` 또는 `Xai::with_api_key(...)`와 같은 런타임 프로바이더 설정을 전달할 수 있습니다:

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
모든 `ImageResponse`와 `GeneratedImage`는 생성된 이미지를 설정된 [storage disks](filesystem.md)에 기록할 수 있도록 `.store(...)`와 `.store_as(...)`를 제공합니다. 두 메서드는 모두 `PendingMediaStore`를 반환하며, 이를 await하면 기본 디스크에 기록하고 `.disk(...)`를 체이닝하면 지정된 디스크에 기록합니다:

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
이미지 생성에는 몇 초가 걸릴 수 있으므로 HTTP 요청을 블로킹하는 대신 [queued job](queues.md)에서 디스패치하는 것을 고려하세요.

<a name="audio"></a>
<!-- ## Audio -->
## Audio

<!-- The `ai::audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `AudioResponse` gives you the raw encoded audio file bytes (`&[u8]`, such as MP3 or WAV) alongside its `mime_type()`, ready to return from an HTTP handler, embed in an `<audio>` tag with `to_data_url()`, or [store on disk](#storing-audio): -->
`ai::audio` 헬퍼는 `openai`, `gemini`, `eleven` 또는 임의의 `OpenAiCompatible` 프로바이더를 사용하여 텍스트를 음성으로 변환합니다. 반환된 `AudioResponse`에서 `bytes()` 메서드는 MP3나 WAV 등의 형식으로 인코딩된 오디오 파일의 원시 바이트(`&[u8]`)를 반환하고, `mime_type()` 메서드는 오디오의 MIME 타입을 반환합니다. 이 오디오를 HTTP 핸들러에서 반환하거나, `to_data_url()`을 사용하여 `<audio>` 태그에 임베드하거나, 디스크에 저장할 수 있습니다([store on disk](#storing-audio)):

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
`laravel::prelude::*`를 스코프로 가져오면 모든 문자열에 `.to_audio()`를 직접 체이닝할 수도 있습니다:

```rust
use laravel::prelude::*;

let audio = "Welcome to your weekly digest."
    .to_audio()
    .female()
    .await?;
```

<!-- Inspect `audio.usage` for reported token counts alongside `audio.provider` and `audio.model`. -->
`audio.usage`를 확인하면 보고된 토큰 수와 함께 `audio.provider` 및 `audio.model`을 확인할 수 있습니다.

<a name="generating-speech"></a>
<!-- ### Generating speech -->
### Generating speech

<!-- Choose a default voice with `.female()` or `.male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.voice(...)`. You may also guide pacing, tone, or accent with `.instructions(...)`: -->
`.female()` 또는 `.male()`로 기본 음성을 선택하거나, `.voice(...)`로 프로바이더별 음성 이름 또는 ElevenLabs 음성 ID를 전달합니다. `.instructions(...)`로 말의 속도, 어조 또는 억양을 지정할 수도 있습니다:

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
`.provider(...)`로 프로바이더를 전환하거나, 자동 장애 조치를 위해 `ai::failover(["openai", "eleven"])`를 전달하거나, `.provider_option(...)`을 통해 ElevenLabs의 `output_format` 및 `voice_settings`와 같은 프로바이더별 옵션을 전달합니다:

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
OpenAI와 ElevenLabs는 기본적으로 MP3 오디오(`audio/mpeg`)를 반환합니다. Gemini는 원시 PCM 오디오를 반환하며, Laravel은 브라우저와 플레이어에서 바로 재생할 수 있도록 이를 표준 WAV 파일(`audio/wav`)로 자동 변환합니다.

<a name="storing-audio"></a>
<!-- ### Storing audio -->
### Storing audio

<!-- Store generated audio on your application's [storage disks](filesystem.md) with `.store(...)` or `.store_as(...)`. Chain `.disk(...)` before awaiting to write to a named disk such as `public` or `s3`: -->
`.store(...)` 또는 `.store_as(...)`를 사용해 생성된 오디오를 애플리케이션의 [storage disks](filesystem.md)에 저장합니다. `public` 또는 `s3`와 같은 이름이 지정된 디스크에 쓰려면 await하기 전에 `.disk(...)`를 체이닝합니다:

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
`ai::transcribe` 헬퍼는 `openai`, `gemini`, `eleven` 또는 `OpenAiCompatible` 프로바이더를 사용하여 음성 오디오를 텍스트로 변환합니다. 예를 들어 팟캐스트나 회의 툴에서 업로드된 녹음 파일을 받아 `ai::transcribe`를 사용하거나 `UploadedFile` 또는 `Attachment`에 `.to_transcription()`을 체이닝하여 바로 전사할 수 있습니다:

```rust
use laravel::prelude::*;

let transcript = input.recording.to_transcription().await?;

// transcript.text -> "Welcome to episode twelve..."
```

<!-- Inspect `transcript.usage` for reported token counts and optional audio duration (`transcript.usage.audio_seconds`) alongside `transcript.provider` and `transcript.model`. -->
`transcript.usage`에서 보고된 토큰 수와 선택적으로 제공되는 오디오 길이(`transcript.usage.audio_seconds`)를 `transcript.provider` 및 `transcript.model`과 함께 확인합니다.

<a name="transcribing-audio"></a>
<!-- ### Transcribing audio -->
### Transcribing audio

<!-- Pass any `Attachment` or `&UploadedFile` to `ai::transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy: -->
스토리지의 파일, 로컬 경로, 원시 바이트 또는 원격 URL을 비롯한 모든 `Attachment` 또는 `&UploadedFile`을 `ai::transcribe`에 전달합니다. 음성의 언어를 미리 알고 있다면 정확도를 높이기 위해 ISO-639-1 언어 코드와 함께 `.language(...)`를 체이닝합니다:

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
`.provider(...)` 및 `.model(...)`로 프로바이더 또는 모델을 재정의하거나, 프로바이더를 사용할 수 없을 때 자동으로 대체하도록 `ai::failover(["openai", "gemini"])`를 전달합니다.

<a name="speaker-diarization"></a>
<!-- ### Speaker diarization -->
### Speaker diarization

<!-- When an audio recording contains multiple voices, chain `.diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.segments` to read each `TranscriptionSegment`: -->
오디오 녹음에 여러 사람의 목소리가 포함된 경우 `.diarize()`를 체이닝하면 각 발화의 화자와 타임스탬프가 포함된 세그먼트를 받을 수 있습니다. `transcript.segments`를 순회하여 각 `TranscriptionSegment`를 읽습니다:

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
Gemini(`gemini-3.5-transcribe`)와 ElevenLabs(`scribe_v2`)는 기본 모델에서 화자 분리를 지원합니다. OpenAI의 기본 `gpt-transcribe` 모델은 화자 분리를 지원하지 않으므로 OpenAI로 화자를 분리할 때는 `gpt-4o-transcribe-diarize`를 선택합니다:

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
벡터 임베딩은 텍스트, 이미지, 오디오, 문서를 각각의 의미가 담긴 밀집 숫자 배열로 변환하여 시맨틱 검색, 추천, 검색 증강 생성(RAG)을 지원합니다. 단일 입력이나 수천 개의 청크에 대한 임베딩을 생성하고, 자동으로 캐시하고, PostgreSQL 또는 MariaDB 벡터 컬럼에 저장하고, 모델이나 에이전트에서 직접 검색할 수 있습니다.

<a name="generating-embeddings"></a>
<!-- ### Generating embeddings -->
### Generating embeddings

<!-- When you need a single vector, call `ai::embed` and await it. The returned `EmbeddingResponse` holds the `embedding`, `usage`, `provider`, `model`, and `cached` flag, and you can store `response.embedding` directly in a [vector column](#querying-embeddings): -->
벡터 하나가 필요하면 `ai::embed`를 호출하고 완료를 기다립니다. 반환된 `EmbeddingResponse`에는 `embedding`, `usage`, `provider`, `model`, `cached` 플래그가 포함되며, `response.embedding`을 [vector column](#querying-embeddings)에 직접 저장할 수 있습니다:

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
`laravel::prelude::*`를 스코프로 가져오면 편리한 단축 방법으로 임의의 문자열, `UploadedFile` 또는 `Attachment`에 `.to_embedding()`을 직접 체이닝할 수도 있으며, 동일한 빌더 메서드를 모두 사용할 수 있습니다:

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
여러 단락이나 문서를 한 번에 인덱싱할 때는 문자열 이터레이터를 `ai::embeddings`에 전달합니다. Laravel은 이를 함께 전송하고, `embeddings` 필드가 입력 순서와 일치하는 `EmbeddingsResponse`를 반환합니다:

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
`laravel::prelude::*`를 스코프로 가져오면 문자열의 슬라이스, 배열 또는 `Vec`에서 `.to_embeddings()`를 직접 호출할 수도 있습니다.

<a name="document-and-query-hints"></a>
<!-- #### Document and query hints -->
#### Document and query hints

<!-- When indexing articles for search, call `for_document` on the article and `for_query` on the search term. Models like Gemini and Amazon Nova use this hint to distinguish indexed content from search queries: -->
검색을 위해 문서를 인덱싱할 때는 문서에서 `for_document`를, 검색어에서 `for_query`를 호출합니다. Gemini 및 Amazon Nova와 같은 모델은 이 힌트를 사용하여 인덱싱된 콘텐츠와 검색 쿼리를 구분합니다:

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
문서를 검색하는 대신 주제별로 그룹화하는 경우 `purpose`로 임베딩을 어떻게 사용할지 Gemini에 알릴 수 있습니다:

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
고객이 자체 API 키를 제공하는 경우 단일 요청에 대해 프로바이더를 설정할 수 있습니다. 타임아웃, HTTP 헤더 및 프로바이더 옵션도 설정할 수 있습니다:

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
LM Studio, vLLM, Mistral, OpenRouter와 같은 OpenAI 호환 엔드포인트의 경우 `src/app.rs`에서 `OpenAiCompatible`에 `embedding_model`을 설정합니다. `embedding_dimensions`를 설정하지 않고 `.dimensions(..)`를 생략하면 Laravel은 `dimensions` 파라미터를 생략하여 엔드포인트가 모델의 기본 차원을 사용하도록 합니다:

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
> Anthropic은 임베딩 엔드포인트를 제공하지 않으므로 `AI_PROVIDER`가 `anthropic`인 경우에도 `AI_EMBEDDINGS_PROVIDER`은 기본적으로 `laravel-cloud`로 설정됩니다. `.env`에서 `AI_EMBEDDINGS_PROVIDER`를 `laravel-cloud`, `openai`, `gemini`, `ollama` 또는 임베딩을 지원하는 다른 프로바이더로 설정하세요.

<a name="multimodal-embeddings"></a>
<!-- ### Multimodal embeddings -->
### Multimodal embeddings

<!-- Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings. -->
멀티모달 임베딩을 사용하면 파일에 캡션이나 전사 내용이 없어도 일반 텍스트로 사진, 오디오, 동영상을 검색할 수 있습니다. Laravel Cloud(기본적으로 `amazon/nova-2-multimodal-embeddings` 사용)와 Gemini(`gemini-embedding-2`)는 모두 멀티모달 임베딩을 지원합니다.

<!-- For example, you can embed a photo from storage as an [attachment](#attachments), store its vector in your database, and later search your photos using plain text: -->
예를 들어 스토리지의 사진을 [attachment](#attachments)로 임베딩하고 해당 벡터를 데이터베이스에 저장한 다음, 나중에 일반 텍스트로 사진을 검색할 수 있습니다:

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
각 첨부 파일에 대해 `input`을 체이닝하여 단일 배치에 텍스트와 미디어 파일을 혼합할 수도 있습니다. Laravel은 제공한 순서대로 각 항목에 대해 별도의 벡터를 반환합니다:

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
Gemini의 `gemini-embedding-2` 모델은 PDF도 지원하며, `EmbeddingInput::multimodal`을 사용하여 사진과 캡션을 하나의 벡터로 결합할 수 있습니다:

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
로컬 파일과 스토리지에 저장된 파일은 요청이 실행될 때 읽으며, [embedding caching](#caching-embeddings)이 활성화된 경우 파일 내용을 해시하여 캐시 키에 포함합니다.

<!--
> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.
-->
> [!NOTE]
> Laravel Cloud에서는 원격 URL 대신 바이트, 로컬 경로 또는 스토리지 디스크에서 첨부 파일을 전달하고, 오디오 및 동영상 클립을 30초 이하로 유지하며, 한 배치에 포함된 인코딩된 파일의 전체 크기가 10 MiB를 초과하면 더 작은 배치로 나눕니다([smaller batches](#batching-and-streaming)).

<a name="querying-embeddings"></a>
<!-- ### Querying embeddings -->
### Querying embeddings

<!-- You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you're using PostgreSQL, install `pgvector` on your server. Then, enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension. -->
PostgreSQL 또는 MariaDB 11.7 이상에서 임베딩을 [vector column](schema.md#vector-columns)에 저장할 수 있습니다. PostgreSQL을 사용한다면 서버에 `pgvector`를 설치합니다. 그런 다음 테이블을 생성하기 전에 [migration](migrations.md)에서 확장 기능을 활성화합니다. MariaDB는 확장 기능 없이 벡터를 지원합니다.

<!-- The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default: -->
컬럼의 차원 수는 모델이 반환하는 벡터의 차원 수와 일치해야 합니다. 예를 들어 OpenAI의 `text-embedding-3-small`은 기본적으로 1,536차원을 반환합니다:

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
[model](models.md)에서 컬럼을 `laravel::db::Vector`로 선언합니다:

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
[query builder](queries.md)로 문서를 삽입할 때 문서의 텍스트를 `db::vector`에 전달합니다. Laravel은 행을 삽입하기 전에 임베딩을 생성합니다. 이미 임베딩을 생성했다면 대신 `response.embedding`을 `values!`에 직접 전달할 수 있습니다:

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
`similar_to` 또는 `cosine_distance`에 문자열을 전달하면 Laravel이 쿼리 임베딩을 생성하고 캐시합니다:

```rust
use crate::models::Document;

let documents = Document::query()
    .similar_to(Document::embedding, "best wineries in Napa Valley", 0.4)
    .limit(10)
    .get()
    .await?;
```

<!-- You may also pass an `Embedding`, `EmbeddingResponse`, `db::Vector`, or `&[f32]` to either method. To retrieve the distance alongside each title, use the query builder. Laravel embeds the search term only once, even though the query uses the distance three times: -->
두 메서드 모두에 `Embedding`, `EmbeddingResponse`, `db::Vector` 또는 `&[f32]`를 전달할 수도 있습니다. 각 제목과 함께 거리를 조회하려면 쿼리 빌더를 사용합니다. 쿼리에서 거리를 세 번 사용하더라도 Laravel은 검색어를 한 번만 임베딩합니다:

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
에이전트가 유사도를 기준으로 데이터베이스 테이블을 검색해야 하는 경우가 매우 흔하므로, Laravel은 직접 사용자 정의 쿼리 툴을 작성할 필요가 없도록 내장 `tools::similarity_search` 툴을 제공합니다. 모델의 벡터 컬럼을 `tools::similarity_search`에 전달하면 툴이 일치하는 레코드에서 벡터 컬럼을 제거한 후 에이전트에 반환합니다. `query`를 사용하면 결과를 게시된 문서로 제한하는 등 에이전트가 읽을 수 있는 레코드를 제한할 수 있습니다:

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
에이전트가 받는 필드를 직접 선택하려면 `tools::similarity_search_using`에 클로저를 전달합니다. 예를 들어 문서를 추천하는 툴은 제목만 반환하면 될 수 있습니다:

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
동일한 쿼리나 변경되지 않은 문단의 임베딩을 반복해서 생성하면 시간과 API 비용이 낭비됩니다. `.env`의 환경 변수를 통해 전역 임베딩 캐싱을 활성화할 수 있습니다.

```ini
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

<!-- When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order. -->
캐싱을 활성화하면 임베딩은 기본적으로 30일 동안 저장되며, 키는 프로바이더, 모델, 차원, 목적, 프로바이더 옵션, 입력 콘텐츠를 바탕으로 생성됩니다(요청별 HTTP 헤더는 제외). `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true`를 사용하면(기본값) 배치의 각 입력이 고유한 키로 캐시됩니다. 배치에 이미 임베딩을 생성한 입력이 있으면 Laravel은 캐시에 있는 항목을 한 번의 왕복 요청으로 불러오고, 캐시에 없는 항목만 프로바이더에 요청한 다음 최종 벡터를 원래 순서대로 조합합니다.

<!-- You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on: -->
단일 호출에 대해 캐싱을 활성화하거나 사용자 지정 TTL 또는 캐시 스토어를 선택할 수도 있고, 전역 캐싱이 활성화된 경우 캐싱을 사용하지 않도록 설정할 수도 있습니다.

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
[queued job](queues.md) 또는 콘솔 명령어에서 테이블을 백필하는 경우처럼 한 번에 수백 또는 수천 개의 임베딩을 생성할 때 Laravel은 각 프로바이더의 요청당 제한(Laravel Cloud는 입력 96개, Gemini는 100개, OpenAI는 2,048개)을 넘지 않도록 큰 배치를 자동으로 분할합니다. `batch`와 `concurrency`를 체이닝하여 더 작은 청크를 병렬로 전송하면서도 반환된 벡터의 원래 순서를 유지할 수 있습니다.

```rust
use laravel::ai;

let response = ai::embeddings(document_chunks)
    .batch(256)
    .concurrency(4)
    .await?;
```

<!-- Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.deduplicate(false)` if you want every element sent verbatim. -->
Laravel은 기본적으로 단일 배치 내의 동일한 입력도 중복 제거합니다. 고유한 입력마다 임베딩을 한 번 생성하고 해당 벡터를 일치하는 모든 위치에 배포합니다. 모든 요소를 그대로 전송하려면 `.deduplicate(false)`를 전달합니다.

<!-- When indexing a large dataset, you can call `stream` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `EmbeddingBatch` includes the `offset` of its first input so you can match each vector back to its original model: -->
대규모 데이터셋을 인덱싱할 때는 `stream`을 호출하여 모든 청크가 완료될 때까지 기다리지 않고 각 배치가 완료되는 즉시 저장할 수 있습니다. 동시 실행되는 배치는 순서대로 완료되지 않을 수 있으므로 각 `EmbeddingBatch`에는 첫 번째 입력의 `offset`이 포함되어 있어 각 벡터를 원래 모델과 연결할 수 있습니다.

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
`Embedding`, `EmbeddingResponse`, `EmbeddingsResponse`는 `Serialize`와 `Deserialize`를 구현하므로 실행 상태가 저장되는 [workflow](workflows.md) 단계에서 임베딩을 직접 반환할 수도 있습니다. 따라서 재시도할 때 완료된 임베딩 작업에 대한 비용이 다시 청구되지 않습니다.

<a name="classification"></a>
<!-- ## Classification -->
## Classification

<!-- When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly. -->
애플리케이션에 빠른 라우팅, 스팸 필터링, 콘텐츠 검토 또는 분류 판단이 필요할 때 채팅 모델에 프롬프트를 보내고 서술형 응답을 파싱하면 지연 시간이 늘어나고 안정성이 떨어집니다. 분류 모델은 텍스트, 구조화된 JSON 또는 이미지를 타입이 지정된 질문에 따라 평가하고 보정된 확률을 직접 반환합니다.

<!-- Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`). -->
Laravel은 기본적으로 분류 호출을 `laravel-cloud`(`cloudflare/clef-2`)로 라우팅하며, TypeSafe(`jev-1.14.0`)와 Google Gemini(`gemini-decision-2`)도 지원합니다.

<a name="yes-no-decisions"></a>
<!-- ### Yes / no decisions -->
### Yes / no decisions

<!-- To ask a yes/no question about text, a file upload, or an attachment, call `ai::classify` with `.decide(...)`. Awaiting returns a `ClassificationResponse<BooleanAnswer>` that derefs directly to `BooleanAnswer`, giving you `probability`, `is_true()`, `is_false()`, `is_true_above(threshold)`, `is_false_above(threshold)`, and `is_confident(threshold)`: -->
텍스트, 파일 업로드 또는 첨부 파일에 대해 예/아니요 질문을 하려면 `.decide(...)`와 함께 `ai::classify`를 호출합니다. await하면 `BooleanAnswer`로 직접 역참조되는 `ClassificationResponse<BooleanAnswer>`가 반환되므로 `probability`, `is_true()`, `is_false()`, `is_true_above(threshold)`, `is_false_above(threshold)`, `is_confident(threshold)`를 사용할 수 있습니다:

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
`laravel::prelude::*`를 스코프로 가져오면 모든 문자열, `UploadedFile` 또는 `Attachment`에 `.decide(...)`를 직접 체이닝할 수도 있습니다. await하면 일반 `bool`이 반환되며, 기본적으로 `0.5` 임계값이 사용됩니다. `.threshold(...)`로 임계값을 더 엄격하게 설정하거나, `.if_true(...)`와 `.if_false(...)`로 기준을 명확히 할 수 있습니다. 또는 await하기 전에 `.answer()`를 호출하여 전체 `BooleanAnswer`를 확인할 수 있습니다:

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
입력을 여러 카테고리 중 하나로 분류하려면 `ai::classify`에서 `.choose(...)`를 호출합니다. await하면 `ChoiceAnswer<String>`으로 역참조되는 `ClassificationResponse<ChoiceAnswer<String>>`이 반환되며, 선택된 `choice`와 해당 `probability`, `confidence`, `is_confident(threshold)`, `probability_of(key)`에 접근할 수 있습니다:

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
`laravel::prelude::*`를 스코프로 가져오면 문자열, `(key, description)` 쌍 또는 `#[derive(ai::Choice)]` enum으로 이루어진 배열, 슬라이스 또는 `Vec`에 `.decide(question, input)`를 직접 체이닝하여 선택된 항목을 바로 반환받을 수도 있습니다:

```rust
use laravel::prelude::*;

let team = ["billing", "shipping", "technical"]
    .decide("Which team should handle this?", &ticket.body)
    .await?;
```

<!-- For models or custom structs, chain `.by(...)` to supply each item's label and optionally `.describe(...)` to give the model extra criteria. Awaiting returns a reference to the winning item in the slice: -->
모델이나 사용자 정의 구조체의 경우 `.by(...)`를 체이닝하여 각 항목의 레이블을 제공하고, 선택적으로 `.describe(...)`를 체이닝하여 모델에 추가 기준을 제공합니다. await하면 슬라이스에서 선택된 항목에 대한 참조가 반환됩니다:

```rust
use laravel::prelude::*;

let department = departments
    .decide("Which department should handle this?", &ticket.body)
    .by(|d| &d.name)
    .describe(|d| &d.description)
    .await?;
```

<!-- If you want to handle low-confidence results explicitly, chain `.threshold(...)` before awaiting. The return type becomes `Option<...>` and resolves to `None` when the winning option's probability falls below your threshold: -->
신뢰도가 낮은 결과를 명시적으로 처리하려면 await하기 전에 `.threshold(...)`를 체이닝합니다. 반환 타입은 `Option<...>`이 되며, 선택된 옵션의 확률이 설정한 임계값 미만이면 `None`을 반환합니다:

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
컬렉션에 대한 판단을 await하기 전에 `.answer()`를 호출하면 대신 전체 `ChoiceAnswer<String>` 확률 분포를 확인할 수 있습니다.

<a name="rating-on-a-scale"></a>
<!-- ### Rating on a scale -->
### Rating on a scale

<!-- To score input along an ordered scale, call `.rate(...)` on `ai::classify` with either labeled levels or a count like `5usize` (which creates numbered levels `"1"` through `"5"`). Awaiting returns a `ClassificationResponse<ScoreAnswer>` that derefs to `ScoreAnswer`. The `score` field is a probability-weighted position along your ordered levels (so it may fall between two levels), `normalized()` scales it into `0.0..=1.0`, and `top_level()` / `top_label()` return the most probable level: -->
순서가 있는 척도에 따라 입력의 점수를 매기려면 `ai::classify`에서 레이블이 지정된 수준 또는 `5usize`와 같은 개수를 전달하여 `.rate(...)`를 호출합니다. 이 예에서는 `"1"`부터 `"5"`까지 번호가 매겨진 수준이 생성됩니다. await하면 `ScoreAnswer`로 역참조되는 `ClassificationResponse<ScoreAnswer>`가 반환됩니다. `score` 필드는 순서가 있는 수준에서 확률로 가중한 위치이므로 두 수준 사이의 값이 될 수 있습니다. `normalized()`는 이 값을 `0.0..=1.0` 범위로 조정하고, `top_level()` / `top_label()`은 가장 확률이 높은 수준을 반환합니다:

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
한 요청에서 동일한 입력에 대해 여러 기준을 평가하려면 `ai::classify`에서 `.boolean`, `.choice`, `.score` 질문을 체이닝합니다. 모든 질문이 함께 평가되어 `ClassificationResponse`로 반환되며, 여기서 `.boolean(key)`, `.choice(key)`, `.score(key)`는 위에서 살펴본 것과 같은 `BooleanAnswer`, `ChoiceAnswer<String>`, `ScoreAnswer` 타입을 각각 반환합니다:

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
선택 옵션에 설명이 필요하지 않다면 옵션 키를 직접 전달하고, `.score`에 `5usize`와 같은 개수를 전달하여 번호가 매겨진 수준을 생성합니다(`"1"`부터 `"5"`까지):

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
데이터베이스나 설정에서 질문을 동적으로 구성한다면 `BooleanQuestion`, `ChoiceQuestion`, `ScoreQuestion`을 사용하여 `(key, Question)` 쌍의 이터레이터를 `.questions(...)`에 전달합니다.

<a name="typed-classification-structs"></a>
<!-- ### Typed classification structs -->
### Typed classification structs

<!-- When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Derive `ai::Choice` on an enum and `ai::Classify` on a struct so each field's doc comment (or `#[ask("...")]` attribute) becomes its question and the compiler checks every field and match arm: -->
여러 핸들러나 잡에서 동일한 도메인 객체를 분류할 때 문자열 키를 직접 조회하면 오타가 생길 수 있습니다. enum에 `ai::Choice`를, struct에 `ai::Classify`를 derive하면 각 필드의 문서 주석(또는 `#[ask("...")]` 속성)이 해당 필드의 질문이 되고, 컴파일러가 모든 필드와 match arm을 검사합니다:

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
`TicketTriage::classify(&ticket.body)`(또는 `ai::classify_as::<TicketTriage>(&ticket.body)`)를 호출합니다. 반환된 `ClassificationResponse<TicketTriage>`는 `TicketTriage`로 역참조되므로 enum을 매칭하고 확률을 직접 확인할 수 있습니다:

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
열거형 배리언트 이름은 `snake_case` 형식의 전송용 키로 변환되며(`TechnicalSupport`는 `"technical_support"`가 됩니다), `#[choice(rename = "...")]`은 배리언트의 키를 재정의합니다. `#[derive(Classify)]` 구조체에서는 선택된 배리언트만 필요한 경우 래퍼 없이 `Department` 필드를 사용하거나, `#[classify(key = "...")]`로 질문의 전송용 키를 재정의하거나, `#[classify(true_description = "...", false_description = "...")]`으로 명시적인 불리언 기준을 지정할 수도 있습니다.

<!-- To ask a single choice question against a `#[derive(Choice)]` enum without defining a wrapper struct, call `Department::decide`: -->
래퍼 struct를 정의하지 않고 `#[derive(Choice)]` enum에 대해 단일 선택 질문을 하려면 `Department::decide`를 호출합니다:

```rust
let department = Department::decide(
    "Which department should handle this?",
    &ticket.body,
)
.await?;
```

<!-- Chain `.threshold(0.8)` on `Department::decide(...)` to return `Option<Department>`, or call `.answer()` (or `ai::classify(&ticket.body).choose_enum::<Department>(...)`) to inspect the full `ChoiceAnswer<Department>`. -->
`Department::decide(...)`에 `.threshold(0.8)`를 체이닝하여 `Option<Department>`를 반환하거나, `.answer()`(또는 `ai::classify(&ticket.body).choose_enum::<Department>(...)`)를 호출하여 전체 `ChoiceAnswer<Department>`를 확인합니다.

<a name="multimodal-and-structured-inputs"></a>
<!-- ### Multimodal and structured inputs -->
### Multimodal and structured inputs

<!-- Classification models can evaluate structured JSON records and media attachments alongside plain text. Pass a `serde_json::Value` to `ai::classify`, or chain `.context(&value)` to attach any `Serialize` struct to a text input, and chain `.attach(...)` to include images or documents: -->
분류 모델은 일반 텍스트와 함께 구조화된 JSON 레코드와 미디어 첨부 파일을 평가할 수 있습니다. `serde_json::Value`를 `ai::classify`에 전달하거나 `.context(&value)`를 체이닝하여 텍스트 입력에 `Serialize` 구조체를 첨부하고, `.attach(...)`를 체이닝하여 이미지나 문서를 포함할 수 있습니다:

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
Cloudflare Clef 2와 TypeSafe Jev는 요청당 최대 32개의 이미지 첨부 파일을 허용합니다. Clef 2는 PNG, JPEG, WebP 이미지를 허용하며 이미지와 함께 텍스트 또는 구조화된 데이터가 필요합니다. Google Gemini의 의사결정 모델은 이미지, 오디오, 동영상, PDF 첨부 파일을 허용합니다.

<a name="classification-providers-and-failover"></a>
<!-- ### Classification providers and failover -->
### Classification providers and failover

<!-- Override the provider or model on any classification call with `.provider(...)` and `.model(...)`, or pass `ai::failover([...])` to fall back automatically when a provider is rate-limited or unavailable: -->
모든 분류 호출에서 `.provider(...)`와 `.model(...)`로 프로바이더나 모델을 재정의하거나, `ai::failover([...])`를 전달하여 프로바이더에 속도 제한이 적용되거나 프로바이더를 사용할 수 없을 때 자동으로 대체하도록 설정할 수 있습니다:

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
Laravel은 모든 AI 호출에서 `laravel::ai::events`의 타입이 지정된 [events](events.md)를 디스패치합니다. 이를 통해 모든 호출에 미들웨어를 추가하지 않고도 사용량을 기록하거나 토큰 사용량에 따라 요금을 청구하고, 장애 조치에 대한 알림을 보낼 수 있습니다:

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
- `AgentPrompted`: 에이전트 실행이 완료되면 디스패치되며, 단계 수, 전체 `Usage`, `StoppedBy`를 포함합니다.
- `StepCompleted`와 `StepFailed`: 각 프로바이더 단계가 성공하거나 실패한 후 디스패치됩니다.
- `ToolInvoked`와 `ToolFailed`: 각 툴이 완료된 후 디스패치됩니다.
- `ToolApprovalRequested`: 실행이 승인을 기다리며 일시 중지될 때마다 디스패치됩니다.
- `AgentFailedOver`: 텍스트 생성 중 장애 조치 프로바이더가 한 대상에서 다음 대상으로 전환할 때 디스패치됩니다.
- `GeneratingImage`, `ImageGenerated`, `ImageFailed`: 이미지 생성 전후에 디스패치되며, `provider`, `model`, `image_count`, `ImageUsage`를 포함합니다.
- `GeneratingAudio`, `AudioGenerated`, `AudioFailed`: 오디오 생성 전후에 디스패치되며, `provider`, `model`, `mime_type`, `byte_len`, `Usage`를 포함합니다.
- `GeneratingTranscription`, `TranscriptionGenerated`, `TranscriptionFailed`: 전사 전후에 디스패치되며, `provider`, `model`, `segment_count`, `TranscriptionUsage`를 포함합니다.
- `GeneratingEmbeddings`, `EmbeddingsGenerated`, `EmbeddingsFailed`: 임베딩 생성 전후에 디스패치되며, 입력 수, 차원 수, `Usage`, `cache_hits`, `cache_misses`를 포함합니다.
- `Classifying`, `Classified`, `ClassificationFailed`: 분류 전후에 디스패치되며, `provider`, `model`, `question_count`, `Usage`를 포함합니다.

<!-- Every run also emits `tracing` spans (`ai.prompt`, `ai.step`, `ai.tool`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify`) tagged with OpenTelemetry semantic attributes (`gen_ai.agent.name`, `gen_ai.system`, `gen_ai.request.model`, `gen_ai.tool.name`, and `gen_ai.embeddings.dimension.count`). To export them, check out the [tracing guide](tracing.md). -->
모든 실행은 OpenTelemetry 시맨틱 속성(`gen_ai.agent.name`, `gen_ai.system`, `gen_ai.request.model`, `gen_ai.tool.name`, `gen_ai.embeddings.dimension.count`)이 태그된 `tracing` 스팬(`ai.prompt`, `ai.step`, `ai.tool`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, `laravel.ai.classify`)도 내보냅니다. 이를 내보내려면 [tracing guide](tracing.md)를 참조하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<a name="testing-agents"></a>
<!-- ### Testing agents -->
### Testing agents

<!-- Call `MyAgent::fake()` in your tests to replace real provider calls for that agent with deterministic replies and inspect what your application prompted. Multiple typed agent fakes can be active in the same test, and each stays active until its guard drops. -->
테스트에서 `MyAgent::fake()`를 호출하면 해당 에이전트의 실제 프로바이더 호출을 미리 정해진 응답으로 대체하고 애플리케이션이 전달한 프롬프트를 확인할 수 있습니다. 같은 테스트에서 타입이 지정된 여러 에이전트 페이크를 활성화할 수 있으며, 각각은 가드가 드롭될 때까지 활성 상태를 유지합니다.

<!-- For straightforward prompts, chain `.reply(...)` with a fixed reply (either a string or the agent's structured `Output` type), or `.reply_with(...)` to compute a reply dynamically from the incoming prompt: -->
단순한 프롬프트의 경우 고정된 응답(문자열 또는 에이전트의 구조화된 `Output` 타입)과 함께 `.reply(...)`를 체이닝하거나, 들어오는 프롬프트에서 응답을 동적으로 계산하도록 `.reply_with(...)`를 체이닝합니다:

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
`.prevent_stray_prompts()`를 호출하면 스크립트로 지정된 응답이 없는 모든 프롬프트가 실패하므로 테스트 스위트가 실수로 실제 AI 프로바이더에 접근하지 않습니다. `fake.assert_not_prompted()`로 에이전트가 호출되지 않았는지 검증할 수도 있습니다.

<!-- To compute a reply dynamically based on what your application sent, pass a closure to `.reply_with(...)`: -->
애플리케이션이 보낸 내용을 바탕으로 응답을 동적으로 계산하려면 `.reply_with(...)`에 클로저를 전달합니다:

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
에이전트가 툴을 사용하면 하나의 프롬프트가 여러 단계에 걸쳐 처리됩니다. 첫 번째 단계에서 모델이 툴 호출을 요청하면 Laravel이 실제 `#[ai::tool]` 함수를 실행하고 그 결과를 다시 전달합니다. 다음 단계에서는 모델이 최종 답변을 생성합니다.

<!-- Use `.script([...])` with `Reply` builders to script each step in order: -->
`.script([...])`를 `Reply` 빌더와 함께 사용하여 각 단계를 순서대로 스크립트로 지정합니다:

<!--
- `Reply::call(tool_name, arguments)` makes the fake request a single tool call on that step, causing Laravel to run your actual tool function with those JSON arguments.
- `Reply::calls(vec![(name, args), ...])` requests multiple parallel tool calls in a single step.
- `Reply::text("...")` returns a final plain-text reply and finishes the loop.
- `Reply::output(value)` returns a serialized [structured output](#structured-output) value and finishes the loop.
-->
- `Reply::call(tool_name, arguments)`은 해당 단계에서 페이크가 단일 툴 호출을 요청하도록 하여 Laravel이 해당 JSON 인수로 실제 툴 함수를 실행하게 합니다.
- `Reply::calls(vec![(name, args), ...])`는 한 단계에서 여러 툴 호출을 병렬로 요청합니다.
- `Reply::text("...")`는 최종 일반 텍스트 응답을 반환하고 루프를 종료합니다.
- `Reply::output(value)`은 직렬화된 [structured output](#structured-output) 값을 반환하고 루프를 종료합니다.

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
구조화 출력을 사용하는 에이전트의 경우 `Reply::output(...)`으로 스크립트를 끝냅니다:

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
테스트에서 여러 에이전트 또는 일회성 `ai::prompt` 호출을 포괄하는 단일 페이크가 필요한 경우 `ai::fake()`를 호출하고 각 에이전트의 타입을 `.reply::<MyAgent>(...)`, `.script::<MyAgent>([...])`, `.assert_prompted::<MyAgent>(...)`에 전달합니다:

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
`fake.assert_nothing_prompted()`를 사용하여 어떤 에이전트에도 프롬프트가 전달되지 않았는지 단언할 수도 있습니다.

<a name="testing-images"></a>
<!-- ### Testing images -->
### Testing images

<!-- Call `ai::fake_images()` to intercept `ai::image` calls in your tests. By default, every call returns a valid 1x1 PNG image so handlers that store or forward the bytes continue to work without hitting a live provider: -->
테스트에서 `ai::image` 호출을 가로채려면 `ai::fake_images()`를 호출합니다. 기본적으로 모든 호출은 유효한 1x1 PNG 이미지를 반환하므로, 바이트를 저장하거나 전달하는 핸들러가 실제 프로바이더에 접근하지 않고도 계속 동작합니다:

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
`assert_generated`에 전달된 클로저는 `&RecordedImage`를 받습니다. 여기에는 `prompt`, `size`, `quality`, `attachments`, `mask`, `provider`, `model`과 함께 `contains(...)`, `is_square()`, `is_landscape()`, `is_portrait()`가 노출됩니다.

<!-- When a test needs specific image bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_images(...)`, or `.reply_with(...)`, and chain `.prevent_stray_images()`: -->
테스트에 특정 이미지 바이트가 필요하거나 예상치 못한 호출을 거부하려면 `.reply(...)`, `.reply_images(...)` 또는 `.reply_with(...)`로 응답을 큐에 추가하고 `.prevent_stray_images()`를 체이닝합니다:

```rust
let fake = ai::fake_images()
    .reply(b"fake-png-bytes")
    .prevent_stray_images();
```

<!-- You can also assert that no images were generated with `fake.assert_nothing_generated()`. -->
`fake.assert_nothing_generated()`를 사용하여 이미지가 생성되지 않았는지 단언할 수도 있습니다.

<a name="testing-audio"></a>
<!-- ### Testing audio -->
### Testing audio

<!-- Call `ai::fake_audio()` to intercept `ai::audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider: -->
테스트에서 `ai::audio` 호출을 가로채려면 `ai::fake_audio()`를 호출합니다. 기본적으로 모든 호출은 플레이스홀더 `audio/mpeg` 바이트를 반환하므로, 오디오를 저장하거나 반환하는 핸들러가 실제 프로바이더에 접근하지 않고도 동작합니다:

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
`assert_generated`에 전달된 클로저는 `&RecordedAudio`를 받습니다. 여기에는 `text`, `voice`, `instructions`, `provider`, `model`과 함께 `contains(...)`, `is_female()`, `is_male()`이 노출됩니다.

<!-- When a test needs specific audio bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_with_mime(...)`, or `.reply_with(...)`, and chain `.prevent_stray_audio()`: -->
테스트에 특정 오디오 바이트가 필요하거나 예상치 못한 호출을 거부하려면 `.reply(...)`, `.reply_with_mime(...)` 또는 `.reply_with(...)`로 응답을 큐에 추가하고 `.prevent_stray_audio()`를 체이닝합니다:

```rust
let fake = ai::fake_audio()
    .reply(b"fake-mp3-bytes")
    .prevent_stray_audio();
```

<!-- You can also assert that no audio was generated with `fake.assert_nothing_generated()`, or check that no call matched a predicate with `fake.assert_not_generated(...)`. -->
`fake.assert_nothing_generated()`로 오디오가 생성되지 않았음을 단언하거나, `fake.assert_not_generated(...)`로 조건자와 일치하는 호출이 없었는지 확인할 수도 있습니다.

<a name="testing-transcriptions"></a>
<!-- ### Testing transcriptions -->
### Testing transcriptions

<!-- Call `ai::fake_transcriptions()` to intercept `ai::transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider: -->
테스트에서 `ai::transcribe` 호출을 가로채려면 `ai::fake_transcriptions()`를 호출합니다. 기본적으로 모든 호출은 플레이스홀더 전사 텍스트를 반환하므로 테스트가 실제 프로바이더에 도달하지 않습니다:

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
`assert_generated`에 전달된 클로저는 `&RecordedTranscription`을 받으며, 이를 통해 `audio`, `language`, `diarized`(또는 `is_diarized()`), `provider`, `model`에 접근할 수 있습니다.

<!-- When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.reply(...)`, `.reply_segments(...)`, or `.reply_with(...)`, and chain `.prevent_stray_transcriptions()`: -->
테스트에 특정 전사 텍스트, 명시적인 화자 세그먼트 또는 엄격한 호출 일치 검사가 필요한 경우 `.reply(...)`, `.reply_segments(...)` 또는 `.reply_with(...)`를 사용하고 `.prevent_stray_transcriptions()`를 체이닝합니다:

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
`fake.assert_nothing_generated()`로 전사가 실행되지 않았음을 단언하거나, `fake.assert_not_generated(...)`로 조건과 일치하는 호출이 없었는지 확인할 수도 있습니다.

<a name="testing-embeddings"></a>
<!-- ### Testing embeddings -->
### Testing embeddings

<!-- Call `ai::fake_embeddings()` to intercept `ai::embed`, `ai::embeddings`, and `similar_to` calls in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache until the guard drops, so your tests never reach a live provider: -->
테스트에서 `ai::embed`, `ai::embeddings`, `similar_to` 호출을 가로채려면 `ai::fake_embeddings()`를 호출합니다. 이 페이크는 입력이 같으면 요청한 차원에 맞는 동일한 벡터를 반환하고 가드가 드롭될 때까지 자체 인메모리 캐시를 사용하므로 테스트가 실제 프로바이더에 도달하지 않습니다:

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
`assert_generated`에 전달된 클로저는 `&RecordedEmbedding`을 받으며, 이를 통해 `inputs`, `dimensions`, `purpose`, `provider`, `model`과 함께 `contains(...)` 및 `texts()`에 접근할 수 있습니다. `fake.assert_nothing_generated()`로 임베딩이 전혀 생성되지 않았음을 단언할 수도 있습니다.

<a name="testing-classification"></a>
<!-- ### Testing classification -->
### Testing classification

<!-- Call `ai::fake_classification()` to intercept classification calls in your tests. For single-question calls (`.decide`, `.choose`, `.choose_enum`, and collection or enum decisions), pass a `bool`, an `f64` probability, a choice key (`"shipping"` or `("shipping", 0.4)`), or a `#[derive(ai::Choice)]` enum variant directly to `.reply(...)`: -->
테스트에서 분류 호출을 가로채려면 `ai::fake_classification()`을 호출합니다. 단일 질문 호출(`.decide`, `.choose`, `.choose_enum` 및 컬렉션 또는 enum 결정)의 경우 `bool`, `f64` 확률, 선택 키(`"shipping"` 또는 `("shipping", 0.4)`) 또는 `#[derive(ai::Choice)]` enum 배리언트를 `.reply(...)`에 직접 전달합니다:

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
`.reply_with(...)`에서 단일 질문에 대한 응답을 동적으로 계산하고, 앞서 설명한 축약 값 중 하나를 반환할 수도 있습니다:

```rust
let fake = ai::fake_classification()
    .reply_with(|req| req.contains("Free crypto"));
```

<!-- The closure passed to `assert_classified` receives a `&RecordedClassification`, exposing `input`, `questions`, `provider`, and `model`, along with `contains(...)`, `has_question(...)`, and `question(...)`. -->
`assert_classified`에 전달된 클로저는 `&RecordedClassification`을 받습니다. 이 객체는 `input`, `questions`, `provider`, `model`과 함께 `contains(...)`, `has_question(...)`, `question(...)`을 제공합니다.

<!-- When a call asks multiple questions (or uses a `#[derive(Classify)]` struct), chain `.boolean(...)`, `.choice(...)`, and `.score(...)` on `ClassificationReply`, compute replies dynamically with `.reply_with(...)`, and reject unexpected calls with `.prevent_stray_classifications()`: -->
호출에서 여러 질문을 하거나 `#[derive(Classify)]` 구조체를 사용하는 경우, `ClassificationReply`에서 `.boolean(...)`, `.choice(...)`, `.score(...)`를 체이닝하고, `.reply_with(...)`로 응답을 동적으로 계산하며, `.prevent_stray_classifications()`로 예상치 못한 호출을 거부합니다:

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
미리 지정된 응답이 없으면 페이크는 각 질문의 타입에 맞는 중립적인 기본값을 반환합니다. 또한 `fake.assert_nothing_classified()`로 분류 호출이 실행되지 않았음을 단언할 수 있습니다.
