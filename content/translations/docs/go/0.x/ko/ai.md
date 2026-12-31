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
`go.laravel.com/ai` 패키지는 OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, TypeSafe, Ollama, Laravel Cloud와 같은 AI 프로바이더와 상호작용하기 위한 통합되고 표현력 있는 API를 제공합니다. AI SDK를 사용하면 하나의 일관된 인터페이스를 통해 툴과 구조화 출력을 사용하는 다단계 에이전트를 구축하고, 브라우저로 응답을 스트리밍하며, 이미지를 생성하고 편집하고, 오디오를 합성하고 전사하며, 벡터 임베딩을 생성하고 콘텐츠를 분류할 수 있습니다.

<!-- For a quick one-off request, call `ai.Prompt` with a prompt string and run it against a `context.Context` (such as a `*web.Request`, job context, or command context): -->
일회성 요청을 빠르게 처리하려면 프롬프트 문자열을 전달하여 `ai.Prompt`를 호출하고 `context.Context`(예: `*web.Request`, 잡 컨텍스트 또는 명령어 컨텍스트)에서 실행합니다:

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
AI 기능이 단일 프롬프트 이상의 규모로 확장되면 `ai.Agent`로 재사용 가능한 에이전트 값을 정의하고, 툴을 연결하며, `.Output[T]()`로 구조화 출력을 요구하거나, 브라우저로 토큰을 직접 스트리밍하거나, 여러 턴에 걸친 대화를 데이터베이스에 저장할 수 있습니다. 재사용 가능한 에이전트와 툴은 일반적으로 `handlers/` 및 `models/` 패키지와 나란히 `agents/` 패키지에 둡니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Laravel configures the built-in AI providers from environment variables when your application boots. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`): -->
Laravel은 애플리케이션이 부팅될 때 환경 변수를 바탕으로 내장 AI 프로바이더를 설정합니다. 기본 텍스트 프로바이더를 선택하려면 `AI_PROVIDER`를 설정합니다(`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama` 또는 설정에 등록한 사용자 지정 이름). 임베딩(`AI_EMBEDDINGS_PROVIDER`), 분류(`AI_CLASSIFICATION_PROVIDER`), 이미지 생성(`AI_IMAGES_PROVIDER`), 오디오 생성(`AI_AUDIO_PROVIDER`), 전사(`AI_TRANSCRIPTION_PROVIDER`)에 각각 별도의 기본 프로바이더를 선택할 수도 있습니다:

```env
AI_PROVIDER=laravel-cloud
AI_EMBEDDINGS_PROVIDER=laravel-cloud
AI_CLASSIFICATION_PROVIDER=laravel-cloud
AI_IMAGES_PROVIDER=gemini
AI_AUDIO_PROVIDER=openai
AI_TRANSCRIPTION_PROVIDER=openai
```

<!-- If `AI_PROVIDER` is unset, Laravel defaults to `laravel-cloud` for text, embeddings, and classification, `gemini` for images (`AI_IMAGES_PROVIDER`), and `openai` for audio and transcriptions. Every provider's configuration is also available in Go on `config.AI` inside `config.Config`. -->
`AI_PROVIDER`가 설정되지 않은 경우 Laravel은 텍스트, 임베딩, 분류에는 `laravel-cloud`를, 이미지(`AI_IMAGES_PROVIDER`)에는 `gemini`를, 오디오와 전사에는 `openai`를 기본값으로 사용합니다. 모든 프로바이더의 설정은 Go에서도 `config.Config` 내부의 `config.AI`를 통해 사용할 수 있습니다.

<a name="laravel-cloud"></a>
<!-- ### Laravel Cloud -->
### Laravel Cloud

<!-- The [Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) lets your application call models across providers through a single managed gateway on [Laravel Cloud](https://laravel.com/cloud): -->
[Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway)를 사용하면 애플리케이션에서 [Laravel Cloud](https://laravel.com/cloud)의 단일 관리형 게이트웨이를 통해 여러 프로바이더의 모델을 호출할 수 있습니다:

<!--
- **One API key across providers.** Access models from Anthropic, OpenAI, Google, Amazon, and Cloudflare without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps.** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring.** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.
-->
- **여러 프로바이더에 하나의 API 키 사용.** 별도의 계정, 키 또는 청구 주기를 관리하지 않고 Anthropic, OpenAI, Google, Amazon, Cloudflare의 모델에 액세스할 수 있습니다.
- **통합 잔액 및 지출 한도.** 단일 크레딧 잔액을 사용하고 키별 월간 지출 한도를 설정하여 AI 또는 에이전트 비용이 과도하게 늘어나는 것을 방지합니다.
- **자동 환경 연결.** Laravel Cloud의 환경에 Model Gateway 리소스를 연결하면 `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY`가 자동으로 주입되며, Cloud 대시보드에서 사용량을 추적할 수 있습니다.

<!-- Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`: -->
`laravel-cloud`는 텍스트, 임베딩, 분류의 기본 프로바이더이므로 로컬 개발에는 게이트웨이 키만 필요합니다. Cloud 대시보드 또는 Cloud CLI에서 키를 발급받아 `.env`에 추가합니다:

```env
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

<!-- Model IDs use a `provider/model` format, such as `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other text models through stateless Open Responses automatically. -->
모델 ID는 `anthropic/claude-sonnet-5-5` 또는 `openai/gpt-6.2-sol`과 같은 `provider/model` 형식을 사용합니다. Laravel은 Claude 모델을 게이트웨이의 Anthropic Messages 엔드포인트로, 다른 텍스트 모델은 상태 비저장 Open Responses로 자동 라우팅합니다.

<!-- Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`). You may override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS`, and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`). -->
요청은 기본적으로 `https://gateway.laravel.cloud`로 전송됩니다(`LARAVEL_CLOUD_MODEL_GATEWAY_URL`). `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL`(기본값: `amazon/nova-2-multimodal-embeddings`), `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS`, `LARAVEL_CLOUD_CLASSIFICATION_MODEL`(기본값: `cloudflare/clef-2`)을 사용하여 기본 모델과 등급별 모델을 재정의할 수 있습니다.

<!--
> [!NOTE]
> The Laravel Cloud Model Gateway does not fetch remote file URLs. Attach inline bytes, local files, storage paths, or uploads instead of `ai.FromURL`.
-->
> [!NOTE]
> Laravel Cloud Model Gateway는 원격 URL에서 파일을 가져오지 않습니다. `ai.FromURL` 대신 인라인 바이트, 로컬 파일, 스토리지 경로 또는 업로드 파일을 첨부하세요.

<a name="anthropic"></a>
<!-- ### Anthropic -->
### Anthropic

<!-- To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file: -->
Anthropic의 Messages API를 사용하려면 `.env` 파일에서 `ANTHROPIC_API_KEY`를 설정하고 `AI_PROVIDER`를 `anthropic`으로 변경하세요:

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-5-5
```

<!-- Optional overrides include `ANTHROPIC_URL` (defaults to `https://api.anthropic.com`), `ANTHROPIC_VERSION` (defaults to `2023-06-01`), `ANTHROPIC_CHEAPEST_MODEL`, and `ANTHROPIC_SMARTEST_MODEL`. -->
선택적으로 재정의할 수 있는 항목에는 `ANTHROPIC_URL`(기본값: `https://api.anthropic.com`), `ANTHROPIC_VERSION`(기본값: `2023-06-01`), `ANTHROPIC_CHEAPEST_MODEL`, `ANTHROPIC_SMARTEST_MODEL`이 있습니다.

<a name="openai"></a>
<!-- ### OpenAI -->
### OpenAI

<!-- Set `OPENAI_API_KEY` to call OpenAI's Responses, Embeddings, Images, Audio, and Transcriptions APIs: -->
OpenAI의 Responses, Embeddings, Images, Audio, Transcriptions API를 호출하려면 `OPENAI_API_KEY`를 설정하세요:

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.2-sol
```

<!-- Optional overrides include `OPENAI_URL` (defaults to `https://api.openai.com/v1`), `OPENAI_ORGANIZATION`, `OPENAI_PROJECT`, `OPENAI_CHEAPEST_MODEL`, `OPENAI_SMARTEST_MODEL`, `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`), `OPENAI_EMBEDDING_DIMENSIONS`, `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`. -->
선택적으로 재정의할 수 있는 항목에는 `OPENAI_URL`(기본값: `https://api.openai.com/v1`), `OPENAI_ORGANIZATION`, `OPENAI_PROJECT`, `OPENAI_CHEAPEST_MODEL`, `OPENAI_SMARTEST_MODEL`, `OPENAI_EMBEDDING_MODEL`(기본값: `text-embedding-3-small`), `OPENAI_EMBEDDING_DIMENSIONS`, `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, `OPENAI_TRANSCRIPTION_MODEL`이 있습니다.

<a name="gemini"></a>
<!-- ### Gemini -->
### Gemini

<!-- Set `GEMINI_API_KEY` to call Google's Gemini APIs for text, embeddings, classification, images, speech, and transcription: -->
텍스트, 임베딩, 분류, 이미지, 음성, 전사를 위한 Google의 Gemini API를 호출하려면 `GEMINI_API_KEY`를 설정하세요:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-4-hydrogen
```

<!-- Optional overrides include `GEMINI_URL` (defaults to `https://generativelanguage.googleapis.com`), `GEMINI_CHEAPEST_MODEL`, `GEMINI_SMARTEST_MODEL`, `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`), `GEMINI_EMBEDDING_DIMENSIONS`, `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`. -->
선택적으로 재정의할 수 있는 항목에는 `GEMINI_URL`(기본값: `https://generativelanguage.googleapis.com`), `GEMINI_CHEAPEST_MODEL`, `GEMINI_SMARTEST_MODEL`, `GEMINI_EMBEDDING_MODEL`(기본값: `gemini-embedding-2`), `GEMINI_EMBEDDING_DIMENSIONS`, `GEMINI_CLASSIFICATION_MODEL`(기본값: `gemini-decision-2`), `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, `GEMINI_TRANSCRIPTION_MODEL`이 있습니다.

<a name="elevenlabs"></a>
<!-- ### ElevenLabs -->
### ElevenLabs

<!-- To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`: -->
ElevenLabs에서 음성을 생성하거나 전사하도록 설정하려면 `ELEVENLABS_API_KEY`를 설정하고 `AI_AUDIO_PROVIDER` 또는 `AI_TRANSCRIPTION_PROVIDER`가 `eleven`을 가리키도록 합니다:

```env
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

<!-- Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.Voice(...)`. -->
Laravel의 기본 ElevenLabs 음성을 사용하려면 유료 플랜이 필요합니다. 무료 플랜을 사용 중이라면 계정에서 사용할 수 있는 음성의 ID를 `.Voice(...)`에 전달하세요.

<!-- You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only. -->
`ELEVENLABS_AUDIO_MODEL`(기본값: `eleven_multilingual_v2`)과 `ELEVENLABS_TRANSCRIPTION_MODEL`(기본값: `scribe_v2`)로 기본 모델을 재정의하거나, `ELEVENLABS_URL`을 설정해 사용자 지정 기본 URL을 지정할 수 있습니다. ElevenLabs는 오디오 생성과 전사만 지원합니다.

<a name="xai"></a>
<!-- ### xAI -->
### xAI

<!-- To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`: -->
xAI의 Grok 모델로 텍스트나 이미지를 생성하려면 `XAI_API_KEY`를 설정하고 `AI_PROVIDER` 또는 `AI_IMAGES_PROVIDER`가 `xai`를 가리키도록 설정합니다:

```env
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=xai-...
```

<!-- Optional overrides include `XAI_URL` (defaults to `https://api.x.ai/v1`), `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, `XAI_SMARTEST_MODEL`, and `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`). -->
선택적으로 재정의할 수 있는 항목에는 `XAI_URL`(기본값: `https://api.x.ai/v1`), `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, `XAI_SMARTEST_MODEL`, `XAI_IMAGE_MODEL`(기본값: `grok-imagine-image-2.0`)가 있습니다.

<a name="typesafe"></a>
<!-- ### TypeSafe -->
### TypeSafe

<!-- To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`: -->
TypeSafe의 Jev 분류 모델을 직접 호출하려면 `TYPESAFE_API_KEY`를 설정하고 `AI_CLASSIFICATION_PROVIDER`를 `typesafe`로 변경합니다:

```env
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

<!-- You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings. -->
`TYPESAFE_URL`을 설정해 사용자 지정 기본 URL을 지정할 수 있습니다. TypeSafe는 분류 프로바이더이며 텍스트 생성이나 임베딩을 지원하지 않습니다.

<a name="ollama"></a>
<!-- ### Ollama -->
### Ollama

<!-- Point `AI_PROVIDER=ollama` at a local Ollama server to run models on your own machine without an API key: -->
API 키 없이 로컬 머신에서 모델을 실행하려면 `AI_PROVIDER=ollama`로 설정하여 로컬 Ollama 서버를 사용합니다:

```env
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/v1
OLLAMA_MODEL=llama3.2
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

<!-- You may also configure `OLLAMA_API_KEY`, `OLLAMA_CHEAPEST_MODEL`, and `OLLAMA_SMARTEST_MODEL`. -->
`OLLAMA_API_KEY`, `OLLAMA_CHEAPEST_MODEL`, `OLLAMA_SMARTEST_MODEL`도 설정할 수 있습니다.

<a name="default-models"></a>
<!-- ### Default models -->
### Default models

<!-- Rather than hardcoding model identifiers across your codebase, pass one of three portable model tiers to `.Model(...)`: `ai.Cheapest`, `ai.Balanced`, or `ai.Smartest`. When you omit `.Model(...)`, Laravel uses the provider's balanced default. -->
코드베이스 전반에 모델 식별자를 하드코딩하는 대신, 이식 가능한 세 가지 모델 티어인 `ai.Cheapest`, `ai.Balanced`, `ai.Smartest` 중 하나를 `.Model(...)`에 전달합니다. `.Model(...)`을 생략하면 Laravel은 프로바이더의 균형 잡힌 기본 모델을 사용합니다.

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
| 프로바이더 | 가장 저렴한 모델 | 균형 잡힌 모델 | 가장 똑똑한 모델 |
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

<!-- Providers that support [embeddings](#embeddings) define a default embedding model: -->
[embeddings](#embeddings) 기능을 지원하는 프로바이더는 기본 임베딩 모델을 정의합니다:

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

<!-- When you need a concrete model identifier instead of a tier, pass `ai.ModelID`: -->
티어 대신 구체적인 모델 식별자가 필요하면 `ai.ModelID`를 전달합니다:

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
단일 프롬프트나 에이전트의 기본 프로바이더를 재정의하려면 `ai.Provider(name)`를 전달합니다. 가동 시간이 중요하다면 순서가 지정된 프로바이더 목록과 함께 `.Failover(...)`를 호출합니다:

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
요청이 속도 제한(`*ai.RateLimitedError`), 과부하(`*ai.OverloadedError`), 크레딧 소진(`*ai.InsufficientCreditsError`), 타임아웃 또는 `5xx` 서버 오류로 실패하면 Laravel은 각 프로바이더를 순서대로 시도합니다. 클라이언트 오류(`4xx` 유효성 검증 실패 또는 잘못된 자격 증명)가 발생하면 대체 프로바이더를 시도하지 않고 즉시 실패합니다.

<!--
> [!NOTE]
> Once any local tool has executed during a multi-step turn, or once a stream has emitted chunks to the client, Laravel stops failing over to a different provider so side effects and partial output stay consistent.
-->
> [!NOTE]
> 여러 단계로 이루어진 턴에서 로컬 툴이 하나라도 실행되거나 스트림이 클라이언트에 청크를 전송한 후에는 부작용과 부분 출력의 일관성을 유지하기 위해 Laravel이 다른 프로바이더로의 장애 조치를 중단합니다.

<a name="runtime-providers-and-user-keys"></a>
<!-- ### Runtime providers and user keys -->
### Runtime providers and user keys

<!-- If your application lets tenants bring their own API keys (BYOK) or routes requests to per-user endpoints, build a provider target at runtime instead of reading from environment variables: -->
애플리케이션에서 테넌트가 자체 API 키를 가져오도록 허용하거나(BYOK) 요청을 사용자별 엔드포인트로 라우팅한다면 환경 변수에서 읽는 대신 런타임에 프로바이더 대상을 생성합니다:

```go
res, err := ai.Prompt("Analyze these quarterly numbers.").
	Provider(ai.OpenAI(tenant.OpenAIKey).WithModel(ai.Smartest)).
	Run(r)
```

<!-- Laravel provides runtime constructors for every built-in provider: -->
Laravel은 모든 내장 프로바이더에 대해 런타임 생성자를 제공합니다:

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
각 런타임 대상은 `.WithModel(model)`, `.BaseURL(url)`, `.Header(key, value)`, `.Option(key, value)`을 지원하며, `ai.Failover(...)` 안에서 런타임 대상을 혼합할 수 있습니다.

<a name="custom-providers"></a>
<!-- ### Custom providers -->
### Custom providers

<!-- To integrate a proprietary gateway or a model vendor that is not built in, implement `ai.TextProvider` and register it in `laravel.Options.AIProviders` (or from a package through `Registrar.AIProvider`): -->
독점 게이트웨이나 내장되어 있지 않은 모델 벤더를 통합하려면 `ai.TextProvider`를 구현하고 `laravel.Options.AIProviders`에 등록합니다(또는 패키지에서 `Registrar.AIProvider`를 통해 등록합니다):

```go
// bootstrap/app.go
laravel.Options{
	AIProviders: map[string]ai.TextProvider{
		"bedrock": bedrock.New(cfg),
	},
}
```

<!-- Once registered, select it with `AI_PROVIDER=bedrock` or `ai.Provider("bedrock")`. If your provider needs per-request runtime configuration, register a factory in `Options.AIDrivers` (or `Registrar.AIDriver`) and select it with `ai.Driver("bedrock", map[string]any{"region": tenant.Region})`. -->
등록한 후에는 `AI_PROVIDER=bedrock` 또는 `ai.Provider("bedrock")`을 사용해 선택합니다. 프로바이더에 요청별 런타임 설정이 필요하면 `Options.AIDrivers` 또는 `Registrar.AIDriver`에 팩토리를 등록하고 `ai.Driver("bedrock", map[string]any{"region": tenant.Region})`로 선택합니다.

<!-- For one-off inline providers, wrap any `ai.TextProvider` with `ai.Custom(provider)`, or wrap any `ai.EmbeddingProvider`, `ai.ClassificationProvider`, `ai.ImageProvider`, `ai.AudioProvider`, or `ai.TranscriptionProvider` with `ai.CustomService(name, provider)`. -->
일회성 인라인 프로바이더의 경우 `ai.TextProvider`를 `ai.Custom(provider)`로 감싸거나, `ai.EmbeddingProvider`, `ai.ClassificationProvider`, `ai.ImageProvider`, `ai.AudioProvider` 또는 `ai.TranscriptionProvider`를 `ai.CustomService(name, provider)`로 감쌉니다.

<a name="prompts"></a>
<!-- ## Prompts -->
## Prompts

<!-- For standalone tasks that do not need a reusable agent definition, build a request with `ai.Prompt` and finish it with `.Run(ctx)` or `.Stream(ctx)`: -->
재사용 가능한 에이전트 정의가 필요하지 않은 독립적인 작업의 경우 `ai.Prompt`로 요청을 구성하고 `.Run(ctx)` 또는 `.Stream(ctx)`을 호출하여 실행합니다.

```go
res, err := ai.Prompt("Rewrite this paragraph in plain English: " + draft).
	Instructions("Preserve technical accuracy while cutting jargon.").
	Run(r)
```

<!-- Every builder method on `ai.Pending[T]` returns a new immutable copy, so you can share a configured base prompt across calls without mutating it. -->
`ai.Pending[T]`의 모든 빌더 메서드는 새로운 불변 복사본을 반환하므로, 설정된 기본 프롬프트를 변경하지 않고 여러 호출에서 공유할 수 있습니다.

<a name="prompt-options"></a>
<!-- ### Prompt options -->
### Prompt options

<!-- Tune sampling, budgets, reasoning effort, HTTP headers, timeouts, and provider-specific parameters directly on the prompt or agent: -->
샘플링, 예산, 추론 노력 수준, HTTP 헤더, 타임아웃, 프로바이더별 파라미터를 프롬프트나 에이전트에서 직접 조정합니다.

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
샘플링 제어를 지원하는 프로바이더와 모델에는 `.Temperature(0.2)`와 `.TopP(0.9)`도 설정할 수 있습니다. 사용자 지정 샘플링 파라미터를 허용하지 않는 모델과 모드(예: Claude 5.x, GPT-6.x, 추론 모드)는 해당 필드를 자동으로 무시하므로 공유 에이전트와 장애 조치 체인의 이식성이 유지됩니다. Gemini에서는 사고 토큰이 `MaxOutputTokens`에 포함되므로, 추론 프롬프트에 사고 과정과 최종 답변을 모두 처리할 수 있는 충분한 예산을 할당합니다.

<!-- To supply an explicit multi-turn message history without using the database conversation store, call `.Messages(...)` with `ai.SystemMessage`, `ai.UserMessage`, and `ai.AssistantMessage`: -->
데이터베이스 대화 저장소를 사용하지 않고 명시적인 다중 턴 메시지 기록을 제공하려면 `ai.SystemMessage`, `ai.UserMessage`, `ai.AssistantMessage`를 인수로 전달하여 `.Messages(...)`를 호출합니다.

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
프롬프트와 함께 이미지, PDF, 오디오 클립 또는 기타 문서를 보내려면 `.Attach(...)`에 첨부 파일을 전달합니다.

<!-- Use `ai.FromBytes` when you already have the file's contents in memory, or `ai.FromURL` to reference a remote image or document by URL: -->
파일 내용이 이미 메모리에 있으면 `ai.FromBytes`를 사용하고, URL로 원격 이미지나 문서를 참조하려면 `ai.FromURL`을 사용합니다:

```go
res, err := ai.Prompt("Extract the invoice total from this PDF.").
	Attach(ai.FromBytes(pdfBytes, "application/pdf")).
	Run(ctx)

description, err := ai.Prompt("Describe what is shown in this screenshot.").
	Attach(ai.FromURL("https://example.com/screen.png", "image/png")).
	Run(ctx)
```

<!-- To attach a file from your default [storage disk](filesystem.md), a named storage disk, or a local path relative to your application's base path, use `ai.FromStorage`, `ai.FromDisk`, or `ai.FromPath`. Each infers the MIME type and filename from the path and reads the file lazily when the prompt runs: -->
기본 [storage disk](filesystem.md), 이름이 지정된 스토리지 디스크 또는 애플리케이션의 기본 경로를 기준으로 한 로컬 경로에서 파일을 첨부하려면 `ai.FromStorage`, `ai.FromDisk` 또는 `ai.FromPath`를 사용합니다. 각각 경로에서 MIME 타입과 파일 이름을 추론하고 프롬프트가 실행될 때 비로소 파일을 읽습니다:

```go
res, err := ai.Prompt("Summarize the line items on this invoice.").
	Attach(ai.FromStorage("invoices/2026-04.pdf")).
	Run(ctx)

report := ai.FromDisk("s3", "reports/q1.pdf")
terms := ai.FromPath("resources/terms.pdf")
```

<!-- To attach a `*web.Upload` from a multipart form request, wrap it with `ai.FromUpload`: -->
multipart 폼 요청에서 `*web.Upload`를 첨부하려면 `ai.FromUpload`로 감쌉니다:

```go
res, err := ai.Prompt("List every line item and the total.").
	Attach(ai.FromUpload(in.Receipt)).
	Run(r)
```

<!-- When you need to customize the display filename or override the inferred MIME type on any attachment, chain `.Name(...)` and `.ContentType(...)`: -->
첨부 파일에 표시할 파일 이름을 사용자 지정하거나 추론된 MIME 타입을 재정의해야 할 때는 `.Name(...)`과 `.ContentType(...)`을 체이닝합니다:

```go
invoice := ai.FromStorage("exports/42.bin").
	Name("invoice-42.pdf").
	ContentType("application/pdf")
```

<a name="agents"></a>
<!-- ## Agents -->
## Agents

<!-- While one-off prompts are great for quick generations, most AI features outgrow a single prompt call. When you want to package reusable instructions, tools, model configuration, middleware, or structured output so they can be shared across handlers, jobs, commands, and workflows, define a reusable agent value with `ai.Agent`. Think of an agent as a focused assistant (such as a support coach, billing specialist, or documentation helper) that you configure once and invoke wherever your application needs it. -->
일회성 프롬프트는 빠른 생성에 유용하지만, 대부분의 AI 기능은 단일 프롬프트 호출만으로는 부족해집니다. 재사용 가능한 지침, 툴, 모델 설정, 미들웨어 또는 구조화 출력을 묶어 핸들러, 잡, 명령어, 워크플로에서 공유하려면 `ai.Agent`로 재사용 가능한 에이전트 값을 정의합니다. 에이전트는 한 번 설정한 후 애플리케이션에서 필요한 곳마다 호출하는 특정 목적의 도우미(예: 지원 코치, 청구 전문가 또는 문서화 도우미)로 생각할 수 있습니다.

<a name="defining-agents"></a>
<!-- ### Defining agents -->
### Defining agents

<!-- By convention, place your agents in an `agents/` package alongside your `handlers/` and `models/` packages, keeping tools next to the agent that uses them or in a shared `tools/` package. -->
관례에 따라 에이전트는 `handlers/` 및 `models/` 패키지와 나란히 `agents/` 패키지에 배치하고, 툴은 이를 사용하는 에이전트 옆이나 공유 `tools/` 패키지에 둡니다.

<!-- Create a named agent with `ai.Agent(name)`. Because `ai.Definition[T]` is immutable, you can define agents as package-level values or return them from ordinary Go functions that accept domain inputs: -->
`ai.Agent(name)`로 이름이 지정된 에이전트를 생성합니다. `ai.Definition[T]`는 불변이므로 에이전트를 패키지 수준의 값으로 정의하거나 도메인 입력을 받는 일반 Go 함수에서 반환할 수 있습니다:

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
에이전트 정의에서 `.Prompt(text)`를 호출하여 각 턴에 사용할 `ai.Pending[T]`를 생성하고, 필요한 경우 요청별 옵션을 재정의하거나 [attachments](#attachments)를 포함한 다음, `.Run(ctx)`을 호출합니다:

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
`Run(ctx)`은 타입이 지정된 `*ai.Response[T]`를 반환합니다. 텍스트 에이전트에서는 `res.Output`과 `res.Text` 모두 최종 텍스트 응답을 담습니다. 구조화 출력 에이전트에서는 `res.Output`이 유효성 검증을 마친 Go 구조체를, `res.Text`가 원시 JSON 텍스트를 담습니다.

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
모든 응답은 `res.Usage`에 모든 단계의 토큰 수를 합산합니다. `InputTokens`는 모델에 전송된 전체 프롬프트 토큰 수를 담고 캐시 읽기와 쓰기를 포함합니다. `OutputTokens`는 생성된 전체 완료 토큰 수를 담고 추론 토큰을 포함하며, `TotalTokens()`는 이 둘의 합을 반환합니다:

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
프로바이더가 [prompt caching](#prompt-caching) 또는 추론 사용량을 보고하면 `CacheReadTokens`, `CacheWriteTokens`, `ReasoningTokens`에 해당 토큰 수가 담깁니다. 캐시에서 읽지도 캐시에 쓰지도 않은 입력 토큰 수가 필요할 때는 `UncachedInputTokens()`를 호출합니다:

```go
cached := res.Usage.CacheReadTokens
uncached := res.Usage.UncachedInputTokens()
```

<!-- Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `RawUsage` holds the provider's own `usage` object as raw JSON, so you can decode any field the provider sends: -->
일부 프로바이더는 Anthropic의 `speed`와 웹 검색 횟수처럼 토큰 수는 아니지만 요청 비용에 영향을 미치는 세부 정보도 보고합니다. 각 단계의 `RawUsage`에는 프로바이더 자체의 `usage` 객체가 원시 JSON으로 저장되므로, 프로바이더가 보내는 모든 필드를 디코딩할 수 있습니다:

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
프로바이더가 사용량을 보고하지 않으면 `RawUsage`는 `nil`이며, 내부 키는 프로바이더마다 다릅니다.

<!-- `res.Steps` records every completed model turn in order, while `res.StoppedBy` tells you why the loop ended (for example, `ai.StoppedNatural`, `ai.StoppedMaxSteps`, or `ai.StoppedAwaitingApproval`). -->
`res.Steps`는 완료된 모든 모델 턴을 순서대로 기록하고, `res.StoppedBy`는 루프가 종료된 이유를 알려줍니다(예: `ai.StoppedNatural`, `ai.StoppedMaxSteps` 또는 `ai.StoppedAwaitingApproval`).

<a name="returning-responses-from-handlers"></a>
<!-- #### Returning responses from handlers -->
#### Returning responses from handlers

<!-- You can format and return `res.Output` or `res.Text` in any response your handler needs (such as `web.JSON`, `web.Text`, or an Inertia page). When you want a ready-made JSON response, call `res.Response()` to turn any `*ai.Response[T]` directly into a `*web.Response`. -->
핸들러에 필요한 응답 형식(예: `web.JSON`, `web.Text` 또는 Inertia 페이지)에 맞게 `res.Output` 또는 `res.Text`의 형식을 지정하여 반환할 수 있습니다. 바로 사용할 수 있는 JSON 응답이 필요하면 `res.Response()`를 호출하여 `*ai.Response[T]`를 `*web.Response`로 직접 변환합니다.

<!-- If the turn paused for human tool approval, `res.Response()` automatically returns the `awaiting_approval` payload with `pending_approvals` and `approval_token`: -->
사람의 툴 승인을 위해 턴이 일시 중지된 경우, `res.Response()`는 `pending_approvals`와 `approval_token`이 포함된 `awaiting_approval` 페이로드를 자동으로 반환합니다:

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
`Run(r)`을 호출하면 전체 생성이 완료될 때까지 기다린 후 단일 HTTP 응답을 전송합니다. 토큰이 도착하는 대로 브라우저에 스트리밍하려면 [HTTP streams](#http-streams)에 나온 것처럼 대신 `.Stream(r)`을 호출합니다.

<a name="prompt-caching"></a>
<!-- ### Prompt caching -->
### Prompt caching

<!-- When an agent sends long instructions or many tool definitions on every turn, enable prompt caching on the agent definition or on a single call to mark those blocks for provider-side caching: -->
에이전트가 매 턴마다 긴 지시 사항이나 많은 툴 정의를 전송하는 경우, 에이전트 정의 또는 개별 호출에서 프롬프트 캐싱을 활성화하여 해당 블록을 프로바이더 측 캐싱 대상으로 표시합니다:

```go
var DocsAgent = ai.Agent("docs").
	Model(ai.ModelID("anthropic/claude-sonnet-5-5")).
	Instructions(referenceMarkdown).
	Tools(SearchDocs).
	CacheInstructions(true).
	CacheToolDefinitions(true)
```

<!-- Anthropic (directly and through Laravel Cloud Claude models) translates these flags into ephemeral `cache_control` breakpoints, and `res.Usage` reports `CacheWriteTokens` and `CacheReadTokens` when the provider returns them. -->
Anthropic은 직접 또는 Laravel Cloud Claude 모델을 통해 이러한 플래그를 임시 `cache_control` 중단점으로 변환하며, 프로바이더가 `CacheWriteTokens`와 `CacheReadTokens`를 반환하면 `res.Usage`에서 이를 보고합니다.

<a name="streaming"></a>
<!-- ## Streaming -->
## Streaming

<!-- Long answers feel much faster when users see tokens as the model generates them. Call `.Stream(ctx)` instead of `.Run(ctx)` to get a lazy `*ai.Stream[T]`. No network request starts until you begin reading events or return the stream from a handler. -->
모델이 토큰을 생성하는 대로 사용자에게 표시하면 긴 답변도 훨씬 빠르게 느껴집니다. 지연 평가되는 `*ai.Stream[T]`를 가져오려면 `.Run(ctx)` 대신 `.Stream(ctx)`을 호출합니다. 이벤트를 읽기 시작하거나 핸들러에서 스트림을 반환하기 전까지는 네트워크 요청이 시작되지 않습니다.

<a name="http-streams"></a>
<!-- ### HTTP streams -->
### HTTP streams

<!-- Return `stream.Response()` from a handler to stream server-sent events to the browser: -->
서버 전송 이벤트를 브라우저로 스트리밍하려면 핸들러에서 `stream.Response()`를 반환합니다:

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
기본적으로 Laravel은 이름이 지정된 SSE 이벤트(`stream_start`, `text_delta`, `tool_call`, `tool_progress`, `tool_result`, `step_finish`, `stream_end`)를 JSON 페이로드와 함께 전송합니다:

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
사용자 정의 SSE 파서를 작성하지 않고 기존 프런트엔드 채팅 라이브러리와 통합하려면, `.Vercel()`을 사용하여 와이어 형식을 [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol)로 전환하거나(`useChat` 및 `useCompletion`과 호환), `.AGUI()`를 사용하여 [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com)로 전환합니다(CopilotKit과 같은 AG-UI 클라이언트와 호환):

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
[TanStack AI](https://tanstack.com/ai)와 같은 일부 AG-UI 클라이언트는 자체 `threadId`와 `runId`를 정하고, 각 요청에 이를 포함해 전송하며, 응답에서도 같은 값을 받기를 기대합니다. 기본적으로 Laravel은 대화 ID([conversation's](#storing-conversations) ID)를 `threadId`로 반환하고 각 프롬프트에 대해 새 `runId`를 생성합니다. 대신 클라이언트의 ID를 반환하려면 `AGUI`를 호출하기 전에 해당 ID를 `ThreadID`와 `RunID`에 전달합니다:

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
브라우저가 스트리밍 중에 연결을 끊으면 Laravel은 업스트림 프로바이더 요청을 즉시 취소하여 사용하지 않은 토큰에 대한 비용 지불을 중단합니다. 스트림이 완료된 후 과금과 같은 부수 작업을 실행하려면 `.OnFinish(...)`를, 진행 중 프로바이더가 과부하되는 등의 이유로 스트림이 실패했을 때 오류를 기록하려면 `.OnError(...)`를, 조기 연결 끊김을 감지하려면 `.OnAbort(...)`를 연결합니다. `OnAbort`는 취소되지 않은 애플리케이션 컨텍스트의 복사본을 전달받으므로 로깅과 데이터베이스 쓰기 작업도 정상적으로 수행됩니다:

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
명령어, 잡 또는 서비스 내에서 모든 이벤트를 처리하려면 `stream.Events()`를, 텍스트 델타만 처리하려면 `stream.Text()`를 순회합니다. 루프를 빠져나가면 프로바이더 요청이 취소되고 이후의 모든 툴 실행이 중단됩니다:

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
툴 호출, 진행 상황 업데이트, 타입이 지정된 최종 `*ai.Response[T]`를 함께 살펴보려면 `stream.Events()`를 순회합니다:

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
스트림은 다음 `ai.StreamEventKind` 값을 생성합니다:

<!--
- **Lifecycle**: `StreamEventStart`, `StreamEventStepStart`, `StreamEventStepFinish`, `StreamEventFinish`
- **Text**: `StreamEventTextStart`, `StreamEventTextDelta`, `StreamEventTextEnd`
- **Reasoning**: `StreamEventReasoningStart`, `StreamEventReasoningDelta`, `StreamEventReasoningEnd`
- **Tools**: `StreamEventToolInputDelta`, `StreamEventToolInputError`, `StreamEventToolCall`, `StreamEventToolProgress`, `StreamEventToolResult`, `StreamEventApprovalRequest`
- **Provider metadata**: `StreamEventCitation`
-->
- **생명주기**: `StreamEventStart`, `StreamEventStepStart`, `StreamEventStepFinish`, `StreamEventFinish`
- **텍스트**: `StreamEventTextStart`, `StreamEventTextDelta`, `StreamEventTextEnd`
- **추론**: `StreamEventReasoningStart`, `StreamEventReasoningDelta`, `StreamEventReasoningEnd`
- **툴**: `StreamEventToolInputDelta`, `StreamEventToolInputError`, `StreamEventToolCall`, `StreamEventToolProgress`, `StreamEventToolResult`, `StreamEventApprovalRequest`
- **프로바이더 메타데이터**: `StreamEventCitation`

<!-- If you only need the final response after draining the stream, call `res, err := stream.Finish()`. -->
스트림을 모두 소비한 후 최종 응답만 필요하다면 `res, err := stream.Finish()`를 호출합니다.

<a name="broadcasting-streams"></a>
<!-- ### Broadcasting streams -->
### Broadcasting streams

<!-- When an agent runs inside a background job and pushes live updates to connected browsers over WebSockets, call `stream.Broadcast(ctx, channels...)`. Laravel broadcasts each event as `ai.<event_name>` (such as `ai.text_delta`, `ai.tool_call`, and `ai.stream_end`) and returns the final `*ai.Response[T]`: -->
에이전트가 백그라운드 잡에서 실행되면서 WebSocket을 통해 연결된 브라우저에 실시간 업데이트를 푸시하는 경우 `stream.Broadcast(ctx, channels...)`를 호출합니다. Laravel은 각 이벤트를 `ai.<event_name>`(예: `ai.text_delta`, `ai.tool_call`, `ai.stream_end`)로 브로드캐스트하고 최종 `*ai.Response[T]`를 반환합니다:

```go
ch := broadcast.Private("chats." + chatID)

res, err := agents.SupportCoach.Prompt(message).
	Stream(ctx).
	Broadcast(ctx, ch)
```

<!-- To learn more about channels and WebSockets, check out the [Broadcasting](broadcasting.md) guide. -->
채널과 WebSocket에 대한 자세한 내용은 [Broadcasting](broadcasting.md) 가이드를 확인하세요.

<a name="storing-conversations"></a>
<!-- ## Storing conversations -->
## Storing conversations

<!-- By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history across HTTP requests, register Laravel's `ai.CreateTables` migration to create the `agent_conversations` and `agent_conversation_messages` tables: -->
기본적으로 에이전트 호출은 상태를 유지하지 않으며 데이터베이스에 아무것도 기록하지 않습니다. 여러 HTTP 요청에 걸쳐 여러 턴의 채팅 기록을 유지하려면 Laravel의 `ai.CreateTables` 마이그레이션을 등록하여 `agent_conversations` 및 `agent_conversation_messages` 테이블을 생성합니다:

```go
// database/migrations/migrations.go
var All = []db.Migration{
	{Name: "2026_01_01_000000_create_ai_tables", Run: ai.CreateTables},
}
```

<!-- Next, scope the first turn to an owner with `.ForUser(...)` and pass the returned `ConversationID` to `.Continue(conversationID, owner)` on every follow-up turn: -->
다음으로 `.ForUser(...)`를 사용해 첫 번째 턴의 범위를 소유자로 지정하고, 첫 번째 턴에서 반환된 `ConversationID`를 이후 각 턴마다 `.Continue(conversationID, owner)`에 전달합니다:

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
클라이언트가 첫 메시지에서는 `conversation_id`를 생략하고 후속 턴에서는 전송할 수 있는 단일 채팅 엔드포인트에서는 `ForUser`와 `Continue` 사이에서 분기하는 대신 `.Conversation(id, owner)`을 사용합니다:

```go
res, err := agents.SupportCoach.Prompt(in.Message).
	Conversation(in.ConversationID, ai.OwnerFromContext(r)).
	Run(r)
```

<!-- When you pass an `ai.Owner` (`ai.OwnerFromContext(r)`, `ai.OwnerFor(user.ID)`, or `ai.OwnerForUser(user)`), Laravel enforces ownership on every read, continuation, and deletion. If another user passes someone else's `ConversationID`, Laravel returns `*ai.ConversationNotFoundError`, which `web.Fail` renders as a `404 Not Found` response without leaking whether the conversation exists. -->
`ai.Owner`(`ai.OwnerFromContext(r)`, `ai.OwnerFor(user.ID)` 또는 `ai.OwnerForUser(user)`)를 전달하면 Laravel은 대화를 조회하거나 이어가거나 삭제할 때마다 소유권을 확인합니다. 다른 사용자의 `ConversationID`를 전달하면 Laravel은 `*ai.ConversationNotFoundError`를 반환하며, `web.Fail`은 대화의 존재 여부를 노출하지 않고 이를 `404 Not Found` 응답으로 표시합니다.

<!-- Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database. -->
Laravel은 전체 턴이 완료될 때까지 기다리지 않고 각 단계가 끝나는 즉시 메시지를 저장합니다. 여러 단계로 이루어진 실행이 도중에 실패하거나 클라이언트 연결이 끊어져도 사용자의 프롬프트와 완료된 툴 호출은 데이터베이스에 남아 있습니다.

<a name="managing-conversations"></a>
<!-- ### Managing conversations -->
### Managing conversations

<!-- Use `ai.Conversations()` to list, inspect, or delete stored conversations from your handlers or jobs. For example, to render a user's conversation sidebar or load the history of an open chat: -->
`ai.Conversations()`를 사용하여 핸들러나 잡에서 저장된 대화 목록을 조회하거나 대화를 살펴보거나 삭제할 수 있습니다. 예를 들어 사용자의 대화 사이드바를 표시하거나 열려 있는 채팅의 기록을 불러올 수 있습니다:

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
`Find`, `Messages`, `RecentMessages`, `Delete`의 `owner` 인수는 선택 사항입니다. `ai.Owner`를 전달하면 소유권을 확인하며, 다른 사용자가 대화를 소유한 경우 `*ai.ConversationNotFoundError`(`404 Not Found`)를 반환합니다. 이를 생략하면 관리자 툴이나 백그라운드 잡이 ID만으로 대화를 조회하거나 삭제할 수 있습니다.

<a name="attachments-in-stored-conversations"></a>
<!-- ### Attachments in stored conversations -->
### Attachments in stored conversations

<!-- When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `ai.FromStorage`. -->
메시지에 스토리지 디스크나 로컬 경로의 첨부 파일([attachments](#attachments))이 있으면 Laravel은 각 파일에 대한 참조를 저장하고 이후 턴에서 다시 읽습니다. 따라서 대화가 계속될 수 있는 동안 파일을 유지해야 합니다. 파일이 삭제된 경우 Laravel은 첨부 파일을 더 이상 사용할 수 없다고 모델에 알리고 대화를 계속합니다. 업로드한 파일은 메시지와 함께 데이터베이스에 저장되므로, 큰 파일을 업로드할 때는 먼저 파일을 저장하고([store the file](filesystem.md)) `ai.FromStorage`로 첨부합니다.

<a name="limiting-loaded-messages"></a>
<!-- ### Limiting loaded messages -->
### Limiting loaded messages

<!-- When resuming a conversation, Laravel loads the most recent 100 messages by default (`ai.DefaultMaxConversationMessages`) and trims any leading orphaned tool-result message if the cutoff splits a tool call pair. To change that window, call `.MaxConversationMessages(...)` on an agent definition or a single turn: -->
대화를 재개할 때 Laravel은 기본적으로 가장 최근 메시지 100개를 불러오며(`ai.DefaultMaxConversationMessages`), 잘리는 지점에서 툴 호출 쌍이 분리되면 맨 앞에 남은 짝이 없는 툴 결과 메시지를 제거합니다. 이 범위를 변경하려면 에이전트 정의나 단일 턴에서 `.MaxConversationMessages(...)`를 호출합니다:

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
비활성 대화와 해당 메시지를 제거하려면 예약된 작업에서 `ai.PruneConversations(ctx, olderThan)`를 호출합니다:

```go
// Delete conversations untouched for more than 30 days...
deleted, err := ai.PruneConversations(ctx, 30*24*time.Hour)
```

<a name="attaching-metadata"></a>
<!-- ### Attaching metadata -->
### Attaching metadata

<!-- Call `.Meta(key, value)` to store custom JSON metadata (such as a tenant ID or request source) alongside the persisted message rows for that turn: -->
해당 턴에서 영구 저장되는 메시지 행과 함께 사용자 정의 JSON 메타데이터(예: 테넌트 ID 또는 요청 출처)를 저장하려면 `.Meta(key, value)`를 호출합니다:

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
`ai.CreateTables` 마이그레이션은 직접 쿼리할 수도 있는 테이블 두 개를 생성합니다. 예를 들어 사용자의 대화 사이드바를 렌더링하거나, 토큰 사용량을 확인하거나, 승인을 기다리는 턴을 찾는 데 사용할 수 있습니다.

<!-- **`agent_conversations`** (indexed on `(user_id, updated_at)` and `(updated_at)`): -->
**`agent_conversations`** (`(user_id, updated_at)` 및 `(updated_at)`에 인덱스가 생성됨):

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
| 컬럼 | 설명 |
| --- | --- |
| `id` | UUIDv7 문자열 기본 키 |
| `user_id` | nullable 소유자 ID 문자열 |
| `agent` | 대화를 소유한 에이전트의 이름 |
| `title` | 첫 프롬프트 또는 `.ConversationTitle(...)`에서 도출한 제목 |
| `pending_state` | 툴 승인을 기다리며 일시 중지된 턴의 nullable JSON 상태 |
| `created_at`, `updated_at` | 타임스탬프 |

<!-- **`agent_conversation_messages`** (indexed on `(conversation_id, created_at)` and `(user_id)`): -->
**`agent_conversation_messages`** (`(conversation_id, created_at)` 및 `(user_id)`에 인덱스가 있음):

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
| 컬럼 | 설명 |
| --- | --- |
| `id` | UUIDv7 문자열 기본 키 |
| `conversation_id` | `agent_conversations.id`에 연결 |
| `user_id` | nullable 소유자 ID 문자열 |
| `agent` | 턴을 처리한 에이전트의 이름 |
| `role` | `"system"`, `"user"`, `"assistant"` 또는 `"tool"` |
| `status` | `"completed"`, `"awaiting_approval"` 또는 `"failed"` |
| `content` | 표시 또는 검색을 위한 일반 텍스트 콘텐츠 |
| `parts` | 재생을 위해 직렬화된 메시지 파트 JSON |
| `attachments` | 메시지와 함께 전송된 nullable JSON 첨부 파일 |
| `tool_calls` | 턴에서 요청된 nullable JSON 툴 호출 |
| `tool_results` | 턴에서 반환된 nullable JSON 툴 결과 |
| `usage` | 어시스턴트 턴의 nullable JSON 토큰 수 |
| `meta` | 프로바이더 메타데이터와 사용자 정의 `.Meta(...)` 필드가 포함된 nullable JSON |
| `created_at` | 타임스탬프 |

<a name="structured-output"></a>
<!-- ## Structured output -->
## Structured output

<!-- When your application needs typed data instead of prose, call `.Output[T]()` on an agent definition or prompt. Laravel derives a JSON Schema from `T`'s struct tags and sends it to the provider. Laravel validates the JSON response against the schema before decoding it into `res.Output`: -->
애플리케이션에 일반 텍스트 대신 타입이 지정된 데이터가 필요하면 에이전트 정의 또는 프롬프트에서 `.Output[T]()`를 호출합니다. Laravel은 `T`의 구조체 태그에서 JSON Schema를 생성하여 프로바이더에 보냅니다. Laravel은 JSON 응답을 `res.Output`로 디코딩하기 전에 스키마에 대해 유효성을 검증합니다:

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
`.Output[T]()`를 호출해도 에이전트나 프롬프트에 이미 연결된 툴, 지시사항, 미들웨어, 프로바이더 설정은 그대로 유지됩니다. `ai.AgentOf[TicketTriage]("ticket-triager")`로 타입이 지정된 에이전트를 직접 생성할 수도 있습니다.

<a name="ad-hoc-structured-output"></a>
<!-- ### Ad-hoc structured output -->
### Ad-hoc structured output

<!-- For one-off extractions, chain `.Output[T]()` on `ai.Prompt` or start directly with `ai.Structured[T]`: -->
일회성 추출에는 `ai.Prompt`에 `.Output[T]()`를 체이닝하거나 `ai.Structured[T]`로 바로 시작합니다:

```go
res, err := ai.Structured[TicketTriage]("Classify: " + ticket.Body).
	Model(ai.Cheapest).
	Run(r)
```

<a name="enums-and-field-descriptions"></a>
<!-- ### Enums and field descriptions -->
### Enums and field descriptions

<!-- Guide the model and tighten validation with standard `json`, `description`, and `ai` struct tags: -->
표준 `json`, `description`, `ai` 구조체 태그로 모델을 안내하고 유효성 검증을 강화할 수 있습니다:

<!--
- `description:"..."` adds a JSON Schema description for the field.
- `ai:"enum=a|b|c"` restricts a string field to an explicit list of values.
- `ai:"min=N,max=N"` enforces numeric bounds (or minimum/maximum length on strings and slices).
- `ai:"min_len=N,max_len=N"` enforces rune counts on strings or element counts on slices.
- `ai:"pattern=REGEX"` validates a string against a Go regular expression.
- `ai:"required"` or `ai:"optional"` overrides whether a field is required (pointer fields and `omitempty`/`omitzero` fields default to optional).
-->
- `description:"..."` 태그는 필드에 JSON Schema 설명을 추가합니다.
- `ai:"enum=a|b|c"` 태그는 문자열 필드의 값을 명시된 목록으로 제한합니다.
- `ai:"min=N,max=N"` 태그는 숫자 범위 제한을 적용합니다. 문자열과 슬라이스에는 최소 및 최대 길이를 적용합니다.
- `ai:"min_len=N,max_len=N"` 태그는 문자열의 룬 수나 슬라이스의 요소 수를 제한합니다.
- `ai:"pattern=REGEX"` 태그는 Go 정규 표현식으로 문자열을 검증합니다.
- `ai:"required"` 또는 `ai:"optional"` 태그는 필수 필드 여부를 재정의합니다. 포인터 필드와 `omitempty`/`omitzero` 필드는 기본적으로 선택 사항입니다.

<!-- For schemas that cannot be expressed with struct tags, implement `ai.SchemaProvider` (`Schema() ai.Schema`) on your type. -->
구조체 태그로 표현할 수 없는 스키마의 경우 타입에 `ai.SchemaProvider` (`Schema() ai.Schema`)를 구현합니다.

<a name="validating-model-output"></a>
<!-- ### Validating model output -->
### Validating model output

<!-- Laravel validates the model's raw JSON against your schema constraints before decoding into Go. If the first response violates a constraint or contains invalid JSON, Laravel automatically runs one repair retry that feeds the validation error back to the model. If the repaired response still fails validation, `Run` returns `*ai.InvalidOutputError`. -->
Laravel은 Go로 디코딩하기 전에 모델의 원시 JSON이 스키마 제약 조건을 충족하는지 검증합니다. 첫 번째 응답이 제약 조건을 위반하거나 유효하지 않은 JSON을 포함하면 Laravel은 유효성 검증 오류를 모델에 다시 전달하여 자동으로 한 번 수정을 재시도합니다. 수정된 응답도 유효성 검증에 실패하면 `Run`은 `*ai.InvalidOutputError`를 반환합니다.

<a name="tools"></a>
<!-- ## Tools -->
## Tools

<!-- Tools let an agent look up live database rows, call internal services, or take actions on behalf of the user. When a model requests a tool call, Laravel validates the arguments, runs your Go handler, feeds the JSON result back to the model, and continues the loop until the model produces a final answer or hits a stop condition. -->
툴을 사용하면 에이전트가 실시간 데이터베이스 행을 조회하거나 내부 서비스를 호출하거나 사용자를 대신해 작업을 수행할 수 있습니다. 모델이 툴 호출을 요청하면 Laravel은 인수를 검증하고, Go 핸들러를 실행한 뒤 JSON 결과를 모델에 다시 전달합니다. 모델이 최종 답변을 생성하거나 중지 조건에 도달할 때까지 이 과정을 반복합니다.

<a name="defining-tools"></a>
<!-- ### Defining tools -->
### Defining tools

<!-- Build a typed tool with `ai.Function[In, Out]`. Laravel derives the tool's input JSON Schema from `In`, validates incoming arguments against it, and marshals `Out` back to JSON for the model: -->
`ai.Function[In, Out]`으로 타입이 지정된 툴을 만듭니다. Laravel은 `In`에서 툴의 입력 JSON Schema를 도출하고, 들어오는 인수를 이에 따라 검증한 다음, 모델에 반환할 수 있도록 `Out`을 JSON으로 마샬링합니다:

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
모든 툴 핸들러는 `Run(ctx)` 또는 `Stream(ctx)`에서 활성 `context.Context`를 받습니다. 따라서 툴 핸들러 안에서 `services.From(ctx)`, `db` 쿼리(열려 있는 모든 `db.Transaction` 포함), `cache`, `storage`, `auth.ID(ctx)`를 HTTP 핸들러에서와 동일하게 사용할 수 있습니다.

<!-- When an agent runs outside an HTTP request, such as inside a queued job or workflow step, attach the user to the context with `auth.WithUser` before running the agent if your tools read `auth.ID(ctx)`: -->
큐에 등록된 잡이나 워크플로 단계 내부처럼 HTTP 요청 외부에서 에이전트를 실행할 때, 툴이 `auth.ID(ctx)`를 읽는다면 에이전트를 실행하기 전에 `auth.WithUser`로 컨텍스트에 사용자를 연결합니다:

```go
ctx = auth.WithUser(ctx, &user)

res, err := OrderAgent.Prompt("Summarize my recent orders.").Run(ctx)
```

<a name="tool-context"></a>
<!-- #### Tool context -->
#### Tool context

<!-- Inside a tool handler, call `ai.ToolContextFrom(ctx)` to read the current `CallID`, `ToolName`, `InvocationID`, and `StepNumber` for logging or correlation. For long-running tools in a streaming run, call `ai.Progress(ctx, data)` to emit live preliminary updates to the client: -->
툴 핸들러 안에서 `ai.ToolContextFrom(ctx)`를 호출하면 로깅이나 상관관계 추적에 사용할 현재 `CallID`, `ToolName`, `InvocationID`, `StepNumber`를 읽을 수 있습니다. 스트리밍 실행에서 오래 걸리는 툴은 `ai.Progress(ctx, data)`를 호출하여 클라이언트에 중간 업데이트를 실시간으로 보낼 수 있습니다:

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
진행 상황 업데이트는 툴이 실행되는 동안 클라이언트에 실시간으로 스트리밍되며 AI 프로바이더에는 전송되지 않으므로, 모든 프로바이더에서 동일하게 작동합니다. Laravel의 기본 SSE 스트림에서는 각 업데이트가 `tool_progress` 이벤트로 도착하고, `.Vercel()` 스트림에서는 `preliminary: true`가 포함된 `tool-output-available` 청크로, `.AGUI()` 스트림에서는 `CUSTOM` 이벤트(`name: "tool_progress"`)로 전송됩니다. 에이전트를 스트리밍 없이 실행할 때는(예: 큐에 등록된 잡이나 `.Run(ctx)`을 사용하는 경우) `ai.Progress`는 아무 동작도 하지 않습니다.

<a name="concurrency-and-errors"></a>
<!-- ### Concurrency and errors -->
### Concurrency and errors

<!-- By default, Laravel executes tool calls sequentially (`ToolConcurrency(1)`), which keeps database transactions and ordered side effects predictable. When an agent exposes independent read-only tools and you want parallel execution within a step, set `.ToolConcurrency(n)`: -->
기본적으로 Laravel은 툴 호출을 순차적으로 실행하므로(`ToolConcurrency(1)`) 데이터베이스 트랜잭션과 순서가 있는 부수 효과를 예측할 수 있습니다. 에이전트가 독립적인 읽기 전용 툴을 제공하고 한 단계 내에서 병렬로 실행하려면 `.ToolConcurrency(n)`를 설정합니다:

```go
var ResearchAgent = ai.Agent("researcher").
	Tools(SearchDocs, FetchMetrics).
	ToolConcurrency(4)
```

<!-- Set a per-tool deadline with `.Timeout(10 * time.Second)` on any `ai.Tool`. If a tool handler returns an error or panics, Laravel catches it, dispatches `ai.ToolFailed`, and returns an error `ai.ToolResult` to the model so the model can recover or explain the failure instead of crashing the request. -->
`ai.Tool`에서 `.Timeout(10 * time.Second)`으로 툴별 실행 시간 제한을 설정합니다. 툴 핸들러가 오류를 반환하거나 패닉이 발생하면 Laravel은 이를 포착하고 `ai.ToolFailed`를 디스패치한 다음 오류가 담긴 `ai.ToolResult`를 모델에 반환합니다. 따라서 요청이 중단되는 대신 모델이 복구하거나 실패를 설명할 수 있습니다.

<a name="sub-agents"></a>
<!-- ### Sub-agents -->
### Sub-agents

<!-- Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `ai.AgentTool`, you can expose any `ai.Definition[T]` as a tool that a coordinator agent can delegate work to. -->
복잡한 워크플로는 모든 지시와 툴을 하나의 프롬프트에 넣는 것보다 특정 작업에 집중하는 전문가에게 나누어 맡길 때 더 잘 작동하는 경우가 많습니다. `ai.AgentTool`을 사용하면 모든 `ai.Definition[T]`를 조정 에이전트가 작업을 위임할 수 있는 툴로 제공할 수 있습니다.

<!-- When the parent model decides to delegate, it invokes the sub-agent tool with a prompt string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent (automatically serialized to JSON if the sub-agent uses [structured output](#structured-output)): -->
상위 모델이 위임하기로 결정하면 프롬프트 문자열로 하위 에이전트 툴을 호출합니다. 하위 에이전트는 자체 모델, 지침, 툴을 사용해 실행되며 최종 출력을 상위 에이전트에 반환합니다. 하위 에이전트가 [structured output](#structured-output)을 사용하는 경우 출력은 자동으로 JSON으로 직렬화됩니다:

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
> 하위 에이전트는 [human approval](#tool-approvals)이 필요한 툴을 사용할 수 없습니다. 하위 에이전트가 이러한 툴을 호출하면 툴이 실행되지 않고, 상위 에이전트에 하위 에이전트의 호출이 실패했다는 사실이 전달됩니다. 승인이 필요한 툴은 대신 상위 에이전트에 등록하세요.

<a name="dynamic-and-provider-tools"></a>
<!-- ### Dynamic and provider tools -->
### Dynamic and provider tools

<a name="dynamic-tools"></a>
<!-- #### Dynamic tools -->
#### Dynamic tools

<!-- When a tool's schema is only known at runtime, such as tools loaded from an MCP server or database-defined webhooks, create it with `ai.Dynamic` and attach it to any agent or prompt: -->
MCP 서버에서 불러온 툴이나 데이터베이스에 정의된 웹훅처럼 툴의 스키마를 런타임에만 알 수 있는 경우, `ai.Dynamic`으로 툴을 생성하고 에이전트나 프롬프트에 연결합니다:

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
로컬 툴과 함께 프로바이더가 호스팅하는 기능을 활성화합니다:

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
Laravel Cloud Model Gateway는 프로바이더 툴을 실행하지 않으므로 `laravel-cloud`는 요청을 보내기 전에 이를 거부합니다.

<a name="tool-choice-and-repair"></a>
<!-- ### Tool choice and repair -->
### Tool choice and repair

<!-- To force the model to call a tool, pass `ai.ToolChoiceRequired` or `ai.ToolChoiceNamed("...")` to `.ToolChoice(...)` (or `ai.ToolChoiceNone` to disable tools for a prompt): -->
모델이 툴을 호출하도록 강제하려면 `.ToolChoice(...)`에 `ai.ToolChoiceRequired` 또는 `ai.ToolChoiceNamed("...")`를 전달합니다. 프롬프트에서 툴을 비활성화하려면 `ai.ToolChoiceNone`을 전달합니다:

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
모델이 환각으로 철자가 틀린 툴 이름이나 잘못된 형식의 인수를 생성하면 `.RepairToolCall(...)`을 등록해 실패 원인을 확인하고 수정된 `*ai.ToolCall`을 반환합니다. 기본적으로 알 수 없는 툴 이름이 수정되지 않으면 실행이 `*ai.NoSuchToolError`로 실패합니다. `.RepairUnknownTools(true)`를 활성화하면 사용 가능한 툴 목록을 툴 오류 결과로 모델에 다시 보내 다음 단계에서 재시도할 수 있습니다. 이 설정은 기본 실행 단계의 상한도 1단계 늘립니다:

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
툴을 사용하는 모든 에이전트는 단계 루프를 실행합니다. 단계를 준비하고, 모델을 호출하고, 출력의 유효성을 검증하거나 툴을 실행하는 과정을 모델이 완료되거나 한도에 도달할 때까지 반복합니다. Laravel은 에이전트별 경량 훅(`PrepareStep`, `OnStart`, `OnStepStart`, `OnStepFinish`, `OnToolStart`, `OnToolFinish`, `StopWhen`)과 조합 가능한 `ai.Middleware`를 모두 제공하므로 루프를 다시 작성하지 않고도 커스터마이징할 수 있습니다.

<a name="preparing-steps-and-stop-conditions"></a>
<!-- ### Preparing steps and stop conditions -->
### Preparing steps and stop conditions

<!-- Use `.PrepareStep(...)` to adjust the model tier, instructions, tools, tool choice, or messages right before each model call. For example, you might force a research tool on step 1 with a cheaper model and switch to `ai.Smartest` for the final synthesis: -->
`.PrepareStep(...)`을 사용하면 각 모델 호출 직전에 모델 등급, 지침, 툴, 툴 선택 또는 메시지를 조정할 수 있습니다. 예를 들어 1단계에서는 더 저렴한 모델로 리서치 툴을 강제로 사용하고 최종 종합을 위해 `ai.Smartest`로 전환할 수 있습니다:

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
기본 제공 중지 조건에는 `ai.StepCountIs(n)`, `ai.HasToolCall(name)`, `ai.TokenBudgetExceeds(tokens)`, `ai.FinishReasonIs(reason)`, `ai.AnyStop(...)`, `ai.AllStop(...)`이 있습니다.

<!-- You can also attach `.PrepareStep(...)` and `.StopWhen(...)` to a single prompt call, and inspect `res.StoppedBy` afterwards to see why the loop ended: -->
단일 프롬프트 호출에 `.PrepareStep(...)`과 `.StopWhen(...)`을 연결하고, 이후 `res.StoppedBy`를 확인해 루프가 종료된 이유를 알아볼 수도 있습니다:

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
루프가 정상적으로 끝나지 않고 중지 조건도 충족하지 못한 채 `.MaxSteps(n)`에 도달하면, `Run`은 `*ai.TooManyStepsError`를 반환합니다.

<a name="pruning-messages"></a>
<!-- ### Pruning messages -->
### Pruning messages

<!-- Long tool loops can accumulate large tool outputs and reasoning blocks that inflate token costs or crowd the context window. Call `ai.PruneMessages` inside `PrepareStep` to keep the in-memory messages sent to the provider compact while always preserving system messages and avoiding orphaned tool result turns. This never deletes messages from a persisted [conversation](#storing-conversations): -->
긴 툴 루프에서는 대량의 툴 출력과 추론 블록이 쌓여 토큰 비용이 증가하거나 컨텍스트 윈도우가 부족해질 수 있습니다. `PrepareStep` 내에서 `ai.PruneMessages`를 호출하면 시스템 메시지를 항상 보존하고 짝이 없는 툴 결과 턴을 방지하면서, 프로바이더에 전송되는 메모리 내 메시지의 크기를 줄일 수 있습니다. 이 작업은 영구 저장된 [conversation](#storing-conversations)에서 메시지를 삭제하지 않습니다:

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
여러 에이전트에서 로깅, 가드레일, 속도 제한 또는 권한 검사를 재사용하려면 `Step` 및/또는 `Tool` 인터셉터를 포함하는 `ai.Middleware`로 묶고 `.Use(...)`로 연결합니다:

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
`outcome.Action`에서 `ai.StopStep()`을 반환하면 현재 단계가 끝난 후 `ai.StoppedMiddleware`와 함께 루프가 정상적으로 종료됩니다. 단일 에이전트에만 적용되는 규칙에는 `PrepareStep`과 `StopWhen`을 사용하고, 프로바이더 또는 툴 호출을 감싸거나 응답을 캐시하거나 여러 에이전트에서 하나의 폴리시를 재사용해야 할 때는 `ai.Middleware`를 사용합니다.

<a name="tool-approvals"></a>
<!-- ## Tool approvals -->
## Tool approvals

<!-- Some tools carry real-world consequences, such as issuing refunds, deleting records, or deploying releases. Mark those tools for human approval so Laravel pauses the agent loop before executing them and resumes only after a person approves or denies each call. -->
일부 툴은 환불 처리, 레코드 삭제, 릴리스 배포와 같이 현실에 영향을 미치는 작업을 수행합니다. 이러한 툴에 사람의 승인이 필요하다고 표시하면 Laravel은 툴을 실행하기 전에 에이전트 루프를 일시 중지하고, 사람이 각 호출을 승인하거나 거부한 후에만 다시 진행합니다.

<a name="requiring-approval"></a>
<!-- ### Requiring approval -->
### Requiring approval

<!-- Call `.NeedsApproval()` to always require human confirmation before a tool executes: -->
툴이 실행되기 전에 항상 사람의 확인을 받으려면 `.NeedsApproval()`을 호출합니다:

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
모든 호출에 승인을 요구하는 것이 너무 엄격한 경우 `.NeedsApprovalWhen(fn)`을 호출하여 툴의 인수를 기준으로 승인 필요 여부를 동적으로 결정합니다:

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
Laravel은 `RepairToolCall`이 실행된 후 승인 조건을 다시 평가하므로 수정된 인수가 조건부 승인 검사를 우회할 수 없습니다.

<!-- Approving a tool call doesn't check that the user is allowed to perform the action, so authorize the action inside the tool, as you would in a route handler. In this example, the `RefundOrder` policy decides whether the user may refund the order. To learn more about writing policies, check out the [authorization guide](authorization.md#writing-policies). -->
툴 호출을 승인해도 사용자에게 해당 작업을 수행할 권한이 있는지는 확인하지 않으므로, 라우트 핸들러에서처럼 툴 내부에서 작업을 인가해야 합니다. 이 예제에서는 `RefundOrder` 폴리시가 사용자의 주문 환불 가능 여부를 결정합니다. 폴리시 작성에 대한 자세한 내용은 인가 가이드([authorization guide](authorization.md#writing-policies))를 참고하세요.

<a name="inspecting-and-resuming-approvals"></a>
<!-- ### Inspecting and resuming approvals -->
### Inspecting and resuming approvals

<!-- When one or more tools require approval, `Run` returns a response with `res.AwaitingApproval() == true`, `res.StoppedBy == ai.StoppedAwaitingApproval`, the list of `res.PendingApprovals`, and a sealed `res.ApprovalToken` encrypted and authenticated with `APP_KEY` so clients cannot tamper with pending tool arguments or history. If the turn is backed by a database conversation (`ForUser`, `Continue`, `Conversation`, or `Remember`), Laravel saves the pending state on the conversation row and expects you to resume via `Resume(conversationID, decisions, owner)`: -->
하나 이상의 툴에 승인이 필요한 경우 `Run`은 `res.AwaitingApproval() == true`, `res.StoppedBy == ai.StoppedAwaitingApproval`, `res.PendingApprovals` 목록, 그리고 `APP_KEY`로 암호화 및 인증한 `res.ApprovalToken`을 포함한 응답을 반환합니다. 따라서 클라이언트는 대기 중인 툴 인수나 이력을 변조할 수 없습니다. 해당 턴이 데이터베이스 기반 대화(`ForUser`, `Continue`, `Conversation` 또는 `Remember`)에 속한 경우 Laravel은 대화 행에 대기 상태를 저장하며, `Resume(conversationID, decisions, owner)`를 호출하여 재개해야 합니다:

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
`ai.Approve(callID)`, `ai.ApproveWith(callID, editedArgs)`, `ai.Deny(callID, reason)`, `ai.AlwaysApprove(callID)`으로 결정 사항을 구성합니다:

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
Laravel은 승인된 툴을 실행하기 전에 대기 중인 모든 호출에 대해 전체 `Decisions` 집합을 검증합니다. 호출 ID가 누락되었거나 알 수 없는 ID가 포함된 경우 또는 토큰이 변조된 경우 Laravel은 툴을 하나도 실행하지 않고 `*ai.ApprovalMismatchError`(HTTP `409 Conflict`)를 반환합니다.

<!-- During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.Vercel()` streams, and interrupts on `.AGUI()` streams. -->
[streaming](#streaming) 중에 일시 중지되면 Laravel의 기본 SSE 스트림에서는 `tool_approval_request` 이벤트가, `.Vercel()` 스트림에서는 네이티브 툴 승인 파트가, `.AGUI()` 스트림에서는 인터럽트가 발생합니다.

<a name="complete-approval-flow"></a>
<!-- ### Complete approval flow -->
### Complete approval flow

<!-- For database-backed conversations, the approval flow spans two HTTP handlers. First, start the conversation with `.ForUser(...)` or `.Conversation(...)`. When a tool requires approval, `res.Response()` returns the conversation ID along with the list of pending tool calls so your frontend can prompt the user: -->
데이터베이스 기반 대화의 승인 흐름은 두 HTTP 핸들러에 걸쳐 진행됩니다. 먼저 `.ForUser(...)` 또는 `.Conversation(...)`으로 대화를 시작합니다. 툴에 승인이 필요하면 `res.Response()`는 프런트엔드가 사용자에게 승인을 요청할 수 있도록 대화 ID와 대기 중인 툴 호출 목록을 반환합니다:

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
다음으로 일시 중지된 대화에 대한 사용자의 결정 사항을 받는 두 번째 라우트를 추가합니다. 사용자가 각 호출을 승인했는지 확인하고 `ai.Decisions`를 구성한 다음, 이를 `agent.Resume(conversationID, decisions, owner)`에 전달하여 승인된 툴을 실행하고 에이전트 루프를 계속합니다:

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
`res.Response()`가 `awaiting_approval`을 반환하면 프런트엔드는 대기 중인 호출을 표시하고, 각 툴 호출 ID에 대해 `true` 또는 `false`를 담아 사용자의 선택을 결정 엔드포인트로 다시 전송합니다:

```json
{
	"decisions": {
		"call_abc": true,
		"call_def": false
	}
}
```

<!-- For stateless flows without conversation tables, bind `approval_token` into an `ai.ApprovalToken` field (or call `ai.ParseApprovalToken(raw)`) and resume with `agent.ContinueWith(token, decisions).Run(r)`: -->
대화 테이블을 사용하지 않는 상태 비저장 흐름에서는 `approval_token`을 `ai.ApprovalToken` 필드에 바인딩하거나 `ai.ParseApprovalToken(raw)`을 호출한 다음, `agent.ContinueWith(token, decisions).Run(r)`으로 재개합니다:

```go
res, err := BillingAgent.ContinueWith(in.ApprovalToken, decisions).Run(r)
```

<a name="combining-approvals-with-workflows"></a>
<!-- ### Combining approvals with workflows -->
### Combining approvals with workflows

<!-- Approval pauses work naturally inside durable [Workflows](workflows.md). Run the initial agent call inside a workflow step, suspend the workflow with `run.WaitFor(...)` while waiting for a manager's decision over hours or days, and resume the agent from `ApprovalToken` in the next step. Because `ai.Decisions` serializes cleanly as JSON, you can pass it directly through a `workflow.Token[ai.Decisions]`: -->
실행 상태를 저장하는 [Workflows](workflows.md)에서도 승인을 기다리는 동안 실행을 일시 중단할 수 있습니다. 워크플로 단계에서 첫 에이전트 호출을 실행하고, 관리자의 결정을 기다리는 몇 시간 또는 며칠 동안 `run.WaitFor(...)`로 워크플로를 일시 중단합니다. 다음 단계에서는 `ApprovalToken`을 사용하여 에이전트 실행을 재개합니다. `ai.Decisions`는 JSON으로 직렬화할 수 있으므로 `workflow.Token[ai.Decisions]` 타입으로 직접 전달할 수 있습니다:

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
애플리케이션에서 관리자가 환불을 승인하거나 거부하면 `workflow.Resume`으로 해당 결정을 대기 중인 워크플로에 전달합니다:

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
대기 토큰은 비밀값이 아닌 식별자이므로 [authorization](authorization.md) 또는 [signed URL](urls.md#signed-urls)로 승인 라우트를 보호합니다. `workflow.Resume`가 결정을 전달하면 Laravel은 워크플로를 깨우고, 모델을 다시 호출하지 않고 저장된 `"propose"` 결과를 재생한 다음 `"complete"`를 실행하여 에이전트 턴을 완료합니다. `issue_refund`가 로그인한 사용자를 인가하므로 사용자의 ID를 워크플로 구조체에 저장하고 각 단계에서 `auth.WithUser`로 연결합니다.

<a name="images"></a>
<!-- ## Images -->
## Images

<!-- The `ai.Image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAICompatible` provider. Calling `Bytes()` on the returned `*ai.ImageResponse` gives you the raw encoded image bytes (`[]byte`, such as PNG or JPEG) alongside its `MimeType()`, ready to return from an HTTP handler with `Response()`, encode with `DataURL()`, or [store on disk](#storing-images): -->
`ai.Image` 헬퍼는 `gemini`, `openai`, `xai` 또는 모든 `OpenAICompatible` 프로바이더를 통해 이미지를 생성하고 편집합니다. 반환된 `*ai.ImageResponse`에서 `Bytes()` 메서드는 PNG나 JPEG 등의 형식으로 인코딩된 이미지의 원시 바이트(`[]byte`)를 반환하고, `MimeType()` 메서드는 이미지의 MIME 타입을 반환합니다. `Response()`로 HTTP 핸들러에서 이미지를 반환하거나, `DataURL()`로 인코딩하거나, 디스크에 저장할 수 있습니다([store on disk](#storing-images)):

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
`img.Usage`를 확인하여 보고된 토큰 수(`TotalTokens()`, `ImageInputTokens`, `ImageOutputTokens`)와 함께 `img.Provider` 및 `img.Model`을 확인합니다.

<a name="generating-and-editing-images"></a>
<!-- ### Generating and editing images -->
### Generating and editing images

<!-- Control the image's aspect ratio with `.Square()`, `.Portrait()`, `.Landscape()`, or `.Size(ai.ImageSize("16:9"))`, and choose the output quality with `ai.ImageQualityLow`, `ai.ImageQualityMedium`, or `ai.ImageQualityHigh`. Because image generation can take longer than a text call, `.Timeout(...)` defaults to 120 seconds: -->
`.Square()`, `.Portrait()`, `.Landscape()` 또는 `.Size(ai.ImageSize("16:9"))`로 이미지의 가로세로 비율을 제어하고, `ai.ImageQualityLow`, `ai.ImageQualityMedium` 또는 `ai.ImageQualityHigh`로 출력 품질을 선택합니다. 이미지 생성은 텍스트 호출보다 오래 걸릴 수 있으므로 `.Timeout(...)`의 기본값은 120초입니다:

```go
img, err := ai.Image("A donut sitting on a sunlit kitchen counter").
	Landscape().
	Quality(ai.ImageQualityHigh).
	Timeout(90 * time.Second).
	Run(r)
```

<!-- To embed a generated image directly in an `<img>` tag or JSON response without writing it to disk first, call `DataURL()` to encode it as a base64 `data:` URI: -->
생성된 이미지를 먼저 디스크에 쓰지 않고 `<img>` 태그나 JSON 응답에 직접 포함하려면 `DataURL()`을 호출하여 base64 `data:` URI로 인코딩합니다:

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
기존 이미지를 편집하거나 새 이미지의 스타일을 지정하려면 `.Attach(...)` 또는 `.Upload(file)`로 참조 이미지를 첨부합니다. 스토리지, 로컬 경로, URL 또는 원시 바이트로 만든 `ai.Attachment`나 요청에서 업로드된 `*web.Upload` 파일을 전달할 수 있습니다:

```go
styled, err := ai.Image("Make this photo look like an oil painting.").
	Upload(in.Photo).
	Landscape().
	Run(r)
```

<!-- When editing with OpenAI, you may also pass a transparency mask with `.Mask(...)` to restrict changes to a specific region: -->
OpenAI로 편집할 때는 `.Mask(...)`로 투명도 마스크를 전달하여 변경 사항을 특정 영역으로 제한할 수도 있습니다:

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
`.ProviderOption(...)`을 통해 `n`을 전달하면 OpenAI와 xAI는 한 요청에서 여러 이미지를 반환할 수 있습니다. `res.Images`, `res.Len()` 또는 `res.First()`를 통해 생성된 각 이미지를 확인합니다:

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
모든 호출에서 `.Provider(...)`와 `.Model(...)`로 프로바이더나 모델을 재정의하거나, `.Failover(...)`를 호출하여 프로바이더를 사용할 수 없을 때 자동으로 대체 프로바이더로 전환하거나, `ai.OpenAI(key)` 또는 `ai.XAI(key)`와 같은 런타임 프로바이더 대상을 지정할 수 있습니다:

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
모든 `*ai.ImageResponse`와 `ai.GeneratedImage`는 생성된 이미지를 설정된 [storage disks](filesystem.md)에 쓰는 `.Store(ctx, directory, opts...)`와 `.StoreAs(ctx, directory, name, opts...)`를 제공합니다. 두 메서드 모두 기본 디스크에 쓰며, `ai.Disk(name)`를 전달하면 지정한 이름의 디스크에 씁니다. `name`에 파일 확장자가 없으면 Laravel은 이미지의 MIME 타입에 맞는 확장자를 추가합니다. 이 확장자는 `.Extension()`에서도 확인할 수 있습니다:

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
이미지 생성에는 몇 초가 걸릴 수 있으므로 HTTP 요청을 차단하는 대신 [queued job](queues.md)에서 디스패치하는 것을 고려하세요.

<a name="audio"></a>
<!-- ## Audio -->
## Audio

<!-- The `ai.Audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAICompatible` provider. The returned `*ai.AudioResponse` holds the raw encoded audio file bytes (`res.Bytes`, such as MP3 or WAV) alongside `res.MimeType`, ready to return from an HTTP handler with `Response()`, embed in an `<audio>` tag with `DataURL()`, or [store on disk](#storing-audio): -->
`ai.Audio` 헬퍼는 `openai`, `gemini`, `eleven` 또는 임의의 `OpenAICompatible` 프로바이더를 사용하여 텍스트를 음성으로 변환합니다. 반환된 `*ai.AudioResponse`의 `res.Bytes` 필드에는 MP3나 WAV 등의 형식으로 인코딩된 오디오 파일의 원시 바이트가, `res.MimeType` 필드에는 MIME 타입이 들어 있습니다. `Response()`로 HTTP 핸들러에서 오디오를 반환하거나, `DataURL()`로 `<audio>` 태그에 포함하거나, 디스크에 저장할 수 있습니다([store on disk](#storing-audio)):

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
보고된 토큰 수는 `audio.Usage`에서 확인하고, `audio.Provider`와 `audio.Model`도 함께 확인합니다.

<a name="generating-speech"></a>
<!-- ### Generating speech -->
### Generating speech

<!-- Choose a default voice with `.Female()` or `.Male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.Voice(...)`. You may also guide pacing, tone, or accent with `.Instructions(...)`: -->
`.Female()` 또는 `.Male()`로 기본 음성을 선택하거나, `.Voice(...)`로 프로바이더별 음성 이름 또는 ElevenLabs 음성 ID를 전달합니다. `.Instructions(...)`로 말하기 속도, 어조 또는 억양을 지정할 수도 있습니다:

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
`.Provider(...)`로 프로바이더를 전환하거나, 자동 장애 조치를 위해 `.Failover(...)`를 호출하거나, `.ProviderOption(...)`을 통해 ElevenLabs의 `output_format` 및 `voice_settings`와 같은 프로바이더별 옵션을 전달합니다:

```go
audio, err := ai.Audio("Breaking news from the studio.").
	Female().
	Provider(ai.Provider("eleven")).
	ProviderOption("eleven", "output_format", "mp3_44100_128").
	ProviderOption("eleven", "voice_settings", map[string]any{"stability": 0.6}).
	Run(r)
```

<!-- OpenAI and ElevenLabs return MP3 audio (`audio/mpeg`) by default. Gemini returns raw PCM audio that Laravel wraps into a standard WAV file (`audio/wav`) automatically so browsers and players can play it directly. -->
OpenAI와 ElevenLabs는 기본적으로 MP3 오디오(`audio/mpeg`)를 반환합니다. Gemini는 원시 PCM 오디오를 반환하며, Laravel은 브라우저와 플레이어에서 직접 재생할 수 있도록 이를 표준 WAV 파일(`audio/wav`)로 자동 변환합니다.

<a name="storing-audio"></a>
<!-- ### Storing audio -->
### Storing audio

<!-- Store generated audio on your application's [storage disks](filesystem.md) with `.Store(ctx, directory, opts...)` or `.StoreAs(ctx, directory, name, opts...)`. Pass `ai.Disk(...)` to write to a named disk such as `public` or `s3`. If `name` omits a file extension, Laravel uses the audio's MIME type to choose one. You may check the extension with `audio.Extension()`: -->
`.Store(ctx, directory, opts...)` 또는 `.StoreAs(ctx, directory, name, opts...)`로 생성된 오디오를 애플리케이션의 [storage disks](filesystem.md)에 저장합니다. `public` 또는 `s3`와 같이 이름이 지정된 디스크에 쓰려면 `ai.Disk(...)`을 전달합니다. `name`에 파일 확장자가 없으면 Laravel은 오디오의 MIME 타입을 사용하여 확장자를 선택합니다. `audio.Extension()`로 확장자를 확인할 수 있습니다:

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
`ai.Transcribe` 헬퍼는 `openai`, `gemini`, `eleven` 또는 임의의 `OpenAICompatible` 프로바이더를 사용하여 음성 오디오를 텍스트로 변환합니다. 예를 들어 팟캐스트 또는 회의 핸들러는 업로드된 녹음 파일을 받아 `ai.TranscribeUpload`로 직접 전사할 수 있습니다:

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
보고된 토큰 수와 선택적으로 제공되는 오디오 길이(`transcript.Usage.AudioSeconds`)는 `transcript.Usage`에서 확인하고, `transcript.Provider`와 `transcript.Model`도 함께 확인합니다.

<a name="transcribing-audio"></a>
<!-- ### Transcribing audio -->
### Transcribing audio

<!-- Pass any `ai.Attachment` to `ai.Transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.Language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy: -->
스토리지의 파일, 로컬 경로, 원시 바이트 또는 원격 URL을 포함하여 임의의 `ai.Attachment`를 `ai.Transcribe`에 전달합니다. 음성 언어를 미리 알고 있다면 정확도를 높이기 위해 ISO-639-1 언어 코드를 지정한 `.Language(...)`를 체이닝합니다:

```go
transcript, err := ai.Transcribe(ai.FromStorage("recordings/call.mp3")).
	Language("en").
	Timeout(60 * time.Second).
	Run(r)
```

<!-- Override the provider or model with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is unavailable. -->
`.Provider(...)`와 `.Model(...)`로 프로바이더 또는 모델을 재정의하거나, `.Failover(...)`를 호출하여 프로바이더를 사용할 수 없을 때 자동으로 대체하도록 할 수 있습니다.

<a name="speaker-diarization"></a>
<!-- ### Speaker diarization -->
### Speaker diarization

<!-- When an audio recording contains multiple voices, chain `.Diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.Segments` to read each `ai.TranscriptionSegment`: -->
오디오 녹음에 여러 사람의 목소리가 포함된 경우, `.Diarize()`를 체이닝하면 각 발화의 화자와 타임스탬프가 포함된 세그먼트를 받을 수 있습니다. `transcript.Segments`를 순회하여 각 `ai.TranscriptionSegment`를 읽습니다:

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
Gemini(`gemini-3.5-transcribe`)와 ElevenLabs(`scribe_v2`)는 기본 모델에서 화자 분리를 지원합니다. OpenAI에서는 기본 `gpt-transcribe` 모델이 화자 분리를 지원하지 않으므로, `.Model(...)`을 명시하지 않고 `.Diarize()`를 호출하면 `gpt-4o-transcribe-diarize`가 자동으로 선택됩니다. 화자 식별자(`segment.Speaker`)는 각 프로바이더의 형식(예: `"A"`, `"spk:0"` 또는 `"speaker_0"`)을 따릅니다:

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
벡터 임베딩은 텍스트, 이미지, 오디오, 문서를 각각의 의미가 담긴 밀집 숫자 배열로 변환하여 의미 기반 검색, 추천, 검색 증강 생성(RAG)에 활용됩니다. 단일 입력이나 수천 개의 청크에 대한 임베딩을 생성하고, 자동으로 캐시하며, PostgreSQL 또는 MariaDB 벡터 컬럼에 저장하고, 쿼리나 에이전트에서 직접 검색할 수 있습니다.

<a name="generating-embeddings"></a>
<!-- ### Generating embeddings -->
### Generating embeddings

<!-- When you need a single vector, call `ai.Embed` and run it against the request context. The returned `*ai.EmbeddingResponse` holds `Embedding` (an alias for `db.Vector`), `Usage`, `Provider`, `Model`, and `Cached`, so you can store `res.Embedding` directly in a [vector column](#querying-embeddings): -->
단일 벡터가 필요하면 `ai.Embed`를 호출하고 요청 컨텍스트에서 실행합니다. 반환된 `*ai.EmbeddingResponse`에는 `Embedding`(`db.Vector`의 별칭), `Usage`, `Provider`, `Model`, `Cached`가 포함되어 있으므로 `res.Embedding`을 [vector column](#querying-embeddings)에 직접 저장할 수 있습니다:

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
여러 단락이나 문서를 한 번에 인덱싱할 때는 `ai.Embeddings`에 문자열을 전달합니다. Laravel은 이를 함께 전송하고 `Embeddings` 슬라이스가 입력 순서와 일치하는 `*ai.EmbeddingsResponse`를 반환합니다(`CacheHits`는 캐시에서 제공된 입력의 수를 나타냅니다):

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
검색을 위해 기사를 인덱싱할 때는 기사에 대해 `ForDocument()`를, 검색어에 대해 `ForQuery()`를 호출합니다. Gemini와 Amazon Nova 같은 모델은 이 힌트를 사용하여 인덱싱된 콘텐츠와 검색 쿼리를 구분합니다:

```go
docEmbedding, err := ai.Embed("Napa Valley has great wine.").
	ForDocument().
	Run(r)

queryEmbedding, err := ai.Embed("best wineries in Napa").
	ForQuery().
	Run(r)
```

<!-- If you are grouping articles by topic instead of searching them, tell Gemini how you plan to use the embeddings with `Purpose`: -->
기사를 검색하는 대신 주제별로 그룹화하려면 `Purpose`로 임베딩의 사용 목적을 Gemini에 알려줍니다:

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
고객이 자체 API 키를 제공한다면 단일 요청에 사용할 프로바이더를 설정합니다. 타임아웃, HTTP 헤더, 프로바이더 옵션을 설정할 수도 있습니다:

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
LM Studio, vLLM, Mistral 또는 OpenRouter와 같은 OpenAI 호환 엔드포인트의 경우 `ai.OpenAICompatible(...)`로 프로바이더를 지정하고 `.Model(...)`로 모델을 지정합니다(또는 `config.AIOpenAICompatible`을 통해 `config.AI.Ollama`를 설정합니다). `EmbeddingDimensions`를 설정하지 않고 `.Dimensions(...)`를 생략하면 Laravel은 `dimensions` 파라미터를 생략하므로 엔드포인트에서 모델의 기본 차원을 사용합니다:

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
> Anthropic은 임베딩 엔드포인트를 제공하지 않으므로 `AI_PROVIDER`가 `anthropic`인 경우에도 `AI_EMBEDDINGS_PROVIDER`는 기본적으로 `laravel-cloud`를 사용합니다. `.env`에서 `AI_EMBEDDINGS_PROVIDER`를 `laravel-cloud`, `openai`, `gemini`, `ollama` 또는 임베딩을 지원하는 다른 프로바이더로 설정합니다. 서로 다른 임베딩 모델의 벡터는 호환되지 않는 벡터 공간에 있으므로 임베딩은 `ai.Failover(...)`도 허용하지 않습니다.

<a name="multimodal-embeddings"></a>
<!-- ### Multimodal embeddings -->
### Multimodal embeddings

<!-- Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings. -->
멀티모달 임베딩을 사용하면 파일에 캡션이나 전사 내용이 없어도 일반 텍스트로 사진, 오디오, 동영상을 검색할 수 있습니다. Laravel Cloud(기본적으로 `amazon/nova-2-multimodal-embeddings` 사용)와 Gemini(`gemini-embedding-2`) 모두 멀티모달 임베딩을 지원합니다.

<!-- For example, embed a photo from storage with `ai.EmbedAttachment` (or an HTTP upload with `ai.EmbedUpload`), store its vector in your database, and later search your photos using plain text: -->
예를 들어 `ai.EmbedAttachment`로 스토리지의 사진을 임베딩하거나 `ai.EmbedUpload`로 HTTP 업로드를 임베딩하고, 생성된 벡터를 데이터베이스에 저장한 다음, 나중에 일반 텍스트로 사진을 검색할 수 있습니다:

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
각 첨부 파일에 대해 `.Input(...)`을 체이닝하여 단일 배치에 텍스트와 미디어 파일을 함께 넣을 수도 있습니다. Laravel은 제공된 순서대로 각 항목에 대한 별도의 벡터를 반환합니다:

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
Gemini의 `gemini-embedding-2` 모델은 PDF도 지원하며 `ai.MultimodalEmbedding`을 사용하여 사진과 캡션을 단일 벡터로 결합할 수 있습니다:

```go
joint, err := ai.EmbedInput(ai.MultimodalEmbedding(
	"A vineyard at sunset.",
	ai.FromStorage("vineyard.jpg"),
)).
	Provider(ai.Provider("gemini")).
	Run(r)
```

<!-- Local and stored files are read when the request runs, and their contents are hashed into the cache key when [embedding caching](#caching-embeddings) is enabled. -->
로컬 파일과 스토리지에 저장된 파일은 요청이 실행될 때 읽으며, [embedding caching](#caching-embeddings)이 활성화되어 있으면 파일 내용이 해시되어 캐시 키에 포함됩니다.

<!--
> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.
-->
> [!NOTE]
> Laravel Cloud에서는 원격 URL 대신 바이트, 로컬 경로 또는 스토리지 디스크에서 첨부 파일을 전달하고, 오디오 및 비디오 클립은 30초 이하로 유지하며, 한 배치에 포함된 인코딩된 파일의 전체 크기가 10 MiB를 초과하면 더 작은 배치로 나눕니다([smaller batches](#batching-and-streaming)).

<a name="querying-embeddings"></a>
<!-- ### Querying embeddings -->
### Querying embeddings

<!-- You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you are using PostgreSQL, install `pgvector` on your server and enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension. -->
PostgreSQL 또는 MariaDB 11.7 이상에서는 임베딩을 [vector column](schema.md#vector-columns)에 저장할 수 있습니다. PostgreSQL을 사용하는 경우 테이블을 생성하기 전에 서버에 `pgvector`를 설치하고 [migration](migrations.md)에서 확장 기능을 활성화합니다. MariaDB는 확장 기능 없이 벡터를 지원합니다.

<!-- The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default: -->
컬럼의 차원 수는 모델이 반환하는 벡터의 차원 수와 일치해야 합니다. 예를 들어 OpenAI의 `text-embedding-3-small`은 기본적으로 1,536차원 벡터를 반환합니다:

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
> PostgreSQL `pgvector` HNSW 인덱스(`.Index()`로 생성)는 최대 2,000차원까지 지원합니다. Gemini(`gemini-embedding-2`)와 Laravel Cloud(`amazon/nova-2-multimodal-embeddings`)의 기본 차원 수는 3,072이며, Laravel Cloud는 `256`, `384`, `1024` 또는 `3072`차원을 허용합니다. PostgreSQL에서 `.Index()`로 인덱싱할 때는 쓰기와 벡터 유사도 쿼리 모두 일치하는 차원 수를 사용하도록 `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS=1024`(`table.Vector("embedding", 1024).Index()`와 함께) 또는 `GEMINI_EMBEDDING_DIMENSIONS=1536`(`table.Vector("embedding", 1536).Index()`와 함께)를 설정합니다.

<!-- Declare the column as `ai.Embedding` (or `db.Vector`) on your struct: -->
구조체에서 컬럼을 `ai.Embedding`(또는 `db.Vector`)로 선언합니다:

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
행을 삽입하거나 업데이트할 때 일반 텍스트를 `db.Embed`로 감싸면 Laravel이 자동으로 임베딩합니다(슬라이스를 삽입할 때는 여러 행을 일괄 처리합니다):

```go
err := db.Table("documents").Insert(r, db.Values{
	"title":     "Napa Valley Guide",
	"content":   "Napa Valley has great wine.",
	"published": true,
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

<!-- Pass a plain search phrase directly to `WhereVectorSimilarTo` on the [query builder](queries.md#vector-similarity) or `model.Query` to embed and cache the phrase with query hints and filter rows by cosine similarity: -->
[query builder](queries.md#vector-similarity) 또는 `model.Query`의 `WhereVectorSimilarTo`에 일반 검색 구문을 직접 전달하면 쿼리 힌트와 함께 해당 구문을 임베딩하고 캐시하며, 코사인 유사도를 기준으로 행을 필터링합니다:

```go
documents, err := db.Table("documents").
	WhereEq("published", true).
	WhereVectorSimilarTo("embedding", "best wineries in Napa Valley", 0.4).
	Limit(10).
	Get[Document](r)
```

<!-- To sort all rows by closeness without a minimum threshold, pass the phrase directly to `OrderByVectorDistance`: -->
최소 임계값 없이 모든 행을 근접도순으로 정렬하려면 구문을 `OrderByVectorDistance`에 직접 전달합니다:

```go
documents, err := db.Table("documents").
	OrderByVectorDistance("embedding", "best wineries in Napa Valley").
	Limit(10).
	Get[Document](r)
```

<!-- If you already hold a vector (`ai.Embedding`, `db.Vector`, or `[]float32`), pass it directly to `Insert`, `WhereVectorSimilarTo`, or `OrderByVectorDistance`. -->
이미 벡터(`ai.Embedding`, `db.Vector` 또는 `[]float32`)를 가지고 있다면 `Insert`, `WhereVectorSimilarTo` 또는 `OrderByVectorDistance`에 직접 전달합니다.

<a name="similarity-search-tool"></a>
<!-- ### Similarity search tool -->
### Similarity search tool

<!-- Because letting an agent search a database table by similarity is a common requirement, Laravel includes a built-in `ai.SimilaritySearch[T]` tool (named `"similarity_search"` by default) so you do not have to write a custom querying tool yourself. Pass the table name and vector column to `ai.SimilaritySearch[Document]("documents", "embedding")`, and the tool returns matching records to the agent with the vector column stripped from JSON. -->
에이전트가 유사도를 기준으로 데이터베이스 테이블을 검색하도록 하는 것은 흔한 요구사항이므로, Laravel은 커스텀 쿼리 툴을 직접 작성할 필요가 없도록 내장 `ai.SimilaritySearch[T]` 툴을 제공합니다. 기본 이름은 `"similarity_search"`입니다. `ai.SimilaritySearch[Document]("documents", "embedding")`에 테이블 이름과 벡터 컬럼을 전달하면 툴이 일치하는 레코드를 찾아 벡터 컬럼을 제외한 JSON으로 에이전트에 반환합니다.

<!-- Use `.Query(...)` to restrict which records the agent may read, such as limiting results to published articles, and optionally override `.Name(...)`, `.Provider(...)`, `.Model(...)`, or `.Dimensions(...)`: -->
`.Query(...)`를 사용하여 결과를 게시된 문서로 제한하는 등 에이전트가 읽을 수 있는 레코드를 제한하고, 필요에 따라 `.Name(...)`, `.Provider(...)`, `.Model(...)` 또는 `.Dimensions(...)`를 재정의합니다:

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
에이전트가 받는 필드를 선택하거나 쿼리 흐름을 맞춤 설정하려면 `ai.SimilaritySearchUsing`에 콜백을 전달합니다:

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
동일한 쿼리나 변경되지 않은 문단을 반복해서 임베딩하면 시간이 걸리고 API 비용이 낭비됩니다. `.env`의 환경 변수를 통해 전역 임베딩 캐싱을 활성화합니다:

```env
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

<!-- When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order. -->
캐싱이 활성화되면 임베딩은 프로바이더, 모델, 차원, 목적, 프로바이더 옵션, 입력 콘텐츠에서 도출한 키로 기본 30일 동안 저장됩니다(요청별 HTTP 헤더는 제외). `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true`를 사용하면(기본값) 배치의 각 입력이 고유한 키로 캐시됩니다. 배치에 이미 임베딩한 입력이 포함되어 있으면 Laravel은 캐시에 적중한 항목을 한 번의 왕복 요청으로 불러오고, 캐시에 없는 항목만 프로바이더에 요청한 다음 최종 벡터를 원래 순서대로 합칩니다.

<!-- You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on: -->
단일 호출에 대해 캐싱을 활성화하거나, 사용자 지정 TTL 또는 캐시 스토어를 선택하거나, 전역 캐싱이 켜져 있을 때 캐싱을 사용하지 않을 수도 있습니다:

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
[queued job](queues.md) 또는 콘솔 명령어에서 테이블의 데이터를 채우는 경우처럼 한 번에 수백 또는 수천 개의 임베딩을 생성할 때, Laravel은 각 프로바이더의 요청당 제한(Laravel Cloud는 입력 96개, Gemini는 100개, OpenAI는 2,048개)을 넘지 않도록 큰 배치를 자동으로 분할합니다. `Batch`와 `Concurrency`를 체이닝하면 반환된 벡터의 원래 순서를 유지하면서 더 작은 청크를 병렬로 보낼 수 있습니다:

```go
res, err := ai.Embeddings(documentChunks...).
	Batch(256).
	Concurrency(4).
	Run(ctx)
```

<!-- Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.Deduplicate(false)` if you want every element sent verbatim. -->
Laravel은 기본적으로 단일 배치 내의 동일한 입력도 중복 제거하여 각 고유 입력을 한 번만 임베딩하고, 해당 벡터를 일치하는 모든 위치에 배포합니다. 모든 요소를 원문 그대로 전송하려면 `.Deduplicate(false)`를 전달합니다.

<!-- When indexing a large dataset, call `Stream(ctx)` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `ai.EmbeddingBatch` includes the `Offset` of its first input so you can match each vector back to its original record: -->
대규모 데이터셋을 인덱싱할 때는 `Stream(ctx)`을 호출하여 모든 청크가 완료될 때까지 기다리지 않고 각 배치가 완료되는 즉시 저장합니다. 동시에 실행되는 배치는 순서와 다르게 완료될 수 있으므로, 각 `ai.EmbeddingBatch`에는 첫 번째 입력의 `Offset`이 포함되어 있어 각 벡터를 원래 레코드와 연결할 수 있습니다:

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
`ai.Embedding`, `ai.EmbeddingResponse`, `ai.EmbeddingsResponse`는 JSON으로 문제없이 직렬화되므로, 영속적인 [workflow](workflows.md) 단계에서 임베딩을 직접 반환하여 재시도 시 완료된 임베딩 작업에 대한 비용이 다시 청구되지 않도록 할 수도 있습니다.

<a name="classification"></a>
<!-- ## Classification -->
## Classification

<!-- When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly. -->
애플리케이션에 빠른 라우팅, 스팸 필터링, 콘텐츠 검토 또는 우선순위 분류 결정이 필요한 경우, 채팅 모델에 프롬프트를 전달하고 자연어 응답을 파싱하면 지연이 늘고 안정성이 떨어집니다. 분류 모델은 타입이 지정된 질문을 기준으로 텍스트, 구조화된 JSON 또는 이미지를 평가하고 보정된 확률을 직접 반환합니다.

<!-- Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`). -->
Laravel은 기본적으로 분류 호출을 `laravel-cloud`(`cloudflare/clef-2`)를 통해 처리하며, TypeSafe(`jev-1.14.0`)와 Google Gemini(`gemini-decision-2`)도 지원합니다.

<a name="yes-no-decisions"></a>
<!-- ### Yes / no decisions -->
### Yes / no decisions

<!-- To ask a yes or no question about text, a file upload, or an attachment, call `ai.Classify` with `.Decide(...)`. Calling `.Run(ctx)` returns `*ai.ClassificationResponse[ai.BooleanAnswer]` whose `Result` gives you `Probability`, `Confidence`, `IsTrue()`, `IsFalse()`, `IsTrueAbove(threshold)`, `IsFalseAbove(threshold)`, and `IsConfident(threshold)`: -->
텍스트, 업로드된 파일 또는 첨부 파일에 관해 예 또는 아니요로 답할 수 있는 질문을 하려면 `ai.Classify`를 `.Decide(...)`와 함께 호출합니다. `.Run(ctx)`을 호출하면 `*ai.ClassificationResponse[ai.BooleanAnswer]`가 반환되며, 그 `Result`를 통해 `Probability`, `Confidence`, `IsTrue()`, `IsFalse()`, `IsTrueAbove(threshold)`, `IsFalseAbove(threshold)`, `IsConfident(threshold)`를 사용할 수 있습니다:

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
`bool`만 반환받으면 되는 경우 `.Bool(ctx)`을 호출하거나(선택적으로 `.Threshold(...)` 및 `.IfTrue(...)` / `.IfFalse(...)` 기준 사용), 기본 `0.5` 임계값을 사용하는 축약형 `ai.Decide`를 사용합니다:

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
입력을 여러 카테고리 중 하나로 분류하려면 `ai.Classify`에서 `.Choose(...)`를 호출합니다. 이를 실행하면 `*ai.ClassificationResponse[ai.ChoiceAnswer]`가 반환되며, 그 `Result`를 통해 선택된 `Choice`, 해당 `Probability`, `Confidence`, `IsConfident(threshold)`, `ProbabilityOf(key)`에 접근할 수 있습니다:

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
도메인 구조체 슬라이스의 각 항목을 분류 후보로 사용하고 선택된 항목을 직접 반환받으려면 `ai.ChooseFrom`을 호출합니다:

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
`.Threshold(...)`가 설정되어 있고 선택된 옵션의 확률이 임계값보다 낮으면 `matched`는 `false`입니다.

<a name="rating-on-a-scale"></a>
<!-- ### Rating on a scale -->
### Rating on a scale

<!-- To score input along an ordered scale, call `.Rate(...)` with labeled levels or `.RateScale(...)` with a count such as `5` (which creates numbered levels `"1"` through `"5"`). The returned `ai.ScoreAnswer` exposes `Score` (the probability-weighted position along your ordered levels), `Normalized()` (scaled into `0.0..1.0`), `TopLevel()`, `TopLabel()`, and `MeetsNormalized(threshold)`: -->
순서가 있는 척도로 입력을 평가하려면 레이블이 지정된 수준과 함께 `.Rate(...)`를 호출하거나 `5`와 같은 개수와 함께 `.RateScale(...)`을 호출합니다. 후자는 `"1"`부터 `"5"`까지 번호가 매겨진 수준을 생성합니다. 반환된 `ai.ScoreAnswer`는 `Score`(순서가 있는 수준에서 확률에 따라 가중된 위치), `Normalized()`(`0.0..1.0` 범위로 조정됨), `TopLevel()`, `TopLabel()`, `MeetsNormalized(threshold)`를 제공합니다:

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
하나의 요청에서 동일한 입력에 대해 여러 기준을 평가하려면 `ai.Classify`에 `.Boolean`, `.Choice`, `.Score` 질문을 체인으로 연결합니다. 모든 질문은 함께 평가되어 `*ai.ClassificationResponse[ai.ClassificationAnswers]`로 반환되며, 여기서 `.Boolean(key)`, `.Choice(key)`, `.Score(key)`는 각각 동일한 `BooleanAnswer`, `ChoiceAnswer`, `ScoreAnswer` 타입을 반환합니다:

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
선택 옵션에 설명이 필요하지 않으면 `.ChoiceKeys(...)`를 사용하고, 번호가 매겨진 수준(`"1"`부터 `"5"`까지)을 생성하려면 `.ScoreScale(key, question, 5)`를 사용합니다:

```go
res, err := ai.Classify(draft.Body).
	ChoiceKeys("format", "What kind of article is this?", "tutorial", "announcement", "opinion").
	ScoreScale("actionability", "How actionable are the steps?", 5).
	Run(r)
```

<!-- If you build questions dynamically from a database or configuration, pass `ai.Question` values constructed with `ai.BooleanQuestion`, `ai.ChoiceQuestion`, and `ai.ScoreQuestion` to `.Questions(...)`. -->
데이터베이스나 설정에서 동적으로 질문을 구성하는 경우 `ai.BooleanQuestion`, `ai.ChoiceQuestion`, `ai.ScoreQuestion`으로 생성한 `ai.Question` 값을 `.Questions(...)`에 전달합니다.

<a name="typed-classification-structs"></a>
<!-- ### Typed classification structs -->
### Typed classification structs

<!-- When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Define a struct with `ask:"..."` and `ai:"..."` tags and call `ai.ClassifyAs[T]`: -->
여러 핸들러나 잡에서 동일한 도메인 객체를 분류할 때 문자열 키를 직접 조회하면 오타가 발생할 수 있습니다. `ask:"..."` 및 `ai:"..."` 태그가 있는 구조체를 정의하고 `ai.ClassifyAs[T]`를 호출합니다:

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
구조체의 필드 타입이 `bool` 또는 `ai.BooleanAnswer`이면 `threshold=0.8`을 선택적으로 지정할 수 있습니다. `string` 또는 `ai.ChoiceAnswer`에는 `options=a|b|c`를 지정합니다. `float64` 또는 `ai.ScoreAnswer`에는 `levels=Low|Medium|High` 또는 `scale=5`를 지정합니다.

<a name="multimodal-and-structured-inputs"></a>
<!-- ### Multimodal and structured inputs -->
### Multimodal and structured inputs

<!-- Classification models can evaluate structured JSON records and media attachments alongside plain text. Call `ai.ClassifyJSON(value)` for a structured record, or chain `.Context(value)` and `.Attach(...)` onto `ai.Classify` (or start directly from a file upload with `ai.ClassifyUpload`): -->
분류 모델은 일반 텍스트와 함께 구조화된 JSON 레코드와 미디어 첨부 파일을 평가할 수 있습니다. 구조화된 레코드에는 `ai.ClassifyJSON(value)`를 호출하거나, `ai.Classify`에 `.Context(value)`와 `.Attach(...)`를 체이닝합니다(또는 `ai.ClassifyUpload`로 파일 업로드에서 직접 시작할 수 있습니다):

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
Cloudflare Clef 2와 TypeSafe Jev는 요청당 최대 32개의 이미지 첨부 파일을 허용합니다. Clef 2는 PNG, JPEG, WebP 이미지를 허용하며 이미지와 함께 텍스트 또는 구조화된 데이터가 필요합니다. Google Gemini의 결정 모델은 이미지, 오디오, 비디오, PDF 첨부 파일을 허용합니다.

<a name="classification-providers-and-failover"></a>
<!-- ### Classification providers and failover -->
### Classification providers and failover

<!-- Override the provider or model on any classification call with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is rate-limited or unavailable: -->
모든 분류 호출에서 `.Provider(...)`와 `.Model(...)`로 프로바이더나 모델을 재정의하거나, `.Failover(...)`를 호출하여 프로바이더가 속도 제한에 걸리거나 사용 불가능할 때 자동으로 대체 프로바이더로 전환할 수 있습니다:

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
Laravel은 모든 AI 호출에서 타입이 지정된 [events](events.md)를 디스패치하므로 에이전트 정의를 복잡하게 만들지 않고도 사용량을 기록하거나, 고객에게 요금을 청구하거나, 프로바이더 장애 전환 시 알림을 보낼 수 있습니다:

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
- `ai.Prompting`, `ai.Prompted`, `ai.PromptFailed`는 각 에이전트 또는 프롬프트 실행을 전후하여 발생하며 `Agent`, `Provider`, `Model`, `Usage`, `Steps`, 중지 이유 또는 `Err`, `Duration`을 전달합니다.
- `ai.StepStarting`과 `ai.StepFinished`는 모든 모델 단계를 전후하여 발생합니다.
- `ai.ToolCalling`, `ai.ToolCalled`, `ai.ToolFailed`는 모든 로컬 툴 실행을 전후하여 발생하며 `Tool`, `CallID`, `Duration`을 전달합니다(실패 시 `Err`도 전달합니다).
- `ai.ProviderFailed`는 백업 프로바이더로 장애 전환하기 전을 포함하여 프로바이더 시도에서 오류가 발생할 때마다 발생합니다.
- `ai.ApprovalRequested`는 사람의 툴 승인을 기다리며 턴이 일시 중지될 때 발생합니다.
- `ai.GeneratingImage`, `ai.ImageGenerated`, `ai.ImageFailed`는 이미지 생성을 전후하여 발생하며 `Provider`, `Model`, `ImageCount`, `Usage`(`ImageUsage`)를 전달합니다.
- `ai.GeneratingAudio`, `ai.AudioGenerated`, `ai.AudioFailed`는 오디오 생성을 전후하여 발생하며 `Provider`, `Model`, `MimeType`, `ByteLen`, `Usage`를 전달합니다.
- `ai.GeneratingTranscription`, `ai.TranscriptionGenerated`, `ai.TranscriptionFailed`는 전사를 전후하여 발생하며 `Provider`, `Model`, `SegmentCount`, `Usage`(`TranscriptionUsage`)를 전달합니다.
- `ai.GeneratingEmbeddings`, `ai.EmbeddingsGenerated`, `ai.EmbeddingsFailed`는 임베딩 생성을 전후하여 발생하며 `InputCount`, `Dimensions`, `Usage`, `CacheHits`, `CacheMisses`를 전달합니다.
- `ai.Classifying`, `ai.Classified`, `ai.ClassificationFailed`는 분류를 전후하여 발생하며 `Provider`, `Model`, `QuestionCount`, `Usage`를 전달합니다.

<!-- When OpenTelemetry [tracing](tracing.md) is enabled, Laravel creates `ai.agent.run`, `ai.step`, `ai.tool.execute`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify` spans tagged with `gen_ai.*` attributes while keeping prompt contents and raw error bodies out of span attributes. -->
OpenTelemetry [tracing](tracing.md)이 활성화되면 Laravel은 `gen_ai.*` 속성으로 태그가 지정된 `ai.agent.run`, `ai.step`, `ai.tool.execute`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, `laravel.ai.classify` 스팬을 생성하면서 프롬프트 내용과 원시 오류 본문은 스팬 속성에 포함하지 않습니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Install AI fakes on any `laraveltest.Client` using the `aitest` package to test prompts, agents, tools, structured outputs, approvals, streaming, images, audio, transcriptions, embeddings, classification, and failover without making real network calls. -->
`aitest` 패키지를 사용하여 모든 `laraveltest.Client`에 AI 페이크를 설치하면 실제 네트워크 호출 없이 프롬프트, 에이전트, 툴, 구조화 출력, 승인, 스트리밍, 이미지, 오디오, 전사, 임베딩, 분류 및 장애 전환을 테스트할 수 있습니다.

<a name="testing-agents"></a>
<!-- ### Testing agents -->
### Testing agents

<!-- Queue scripted replies with `fake.Respond(...)`, call `fake.PreventStrayPrompts()` so unexpected model requests fail loudly, and assert on what was sent (`AssertPromptedCount` counts individual model steps, so a run that calls a tool once and then answers counts as 2): -->
`fake.Respond(...)`로 미리 작성한 응답을 큐에 넣고, 예상치 못한 모델 요청이 명확하게 실패하도록 `fake.PreventStrayPrompts()`를 호출한 다음, 전송된 내용을 검증합니다(`AssertPromptedCount`는 개별 모델 단계의 수를 세므로 툴을 한 번 호출한 후 답변하는 실행은 2로 계산됩니다):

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
사용자 정의 검증을 작성하려면 `fake.AssertPrompted(fn)` 또는 `fake.AssertNotPrompted(fn)`에 조건 함수를 전달합니다. 각 콜백은 `Agent`, `Provider`, `Request`, `LastUserText()`를 노출하는 `aitest.RecordedRequest`를 받습니다. `fake.AssertNothingPrompted()`를 사용하면 프롬프트가 전혀 실행되지 않았는지도 확인할 수 있습니다.

<!-- For structured-output agents, pass a Go struct to `aitest.Structured(value)`: -->
구조화 출력을 사용하는 에이전트의 경우 `aitest.Structured(value)`에 Go 구조체를 전달합니다:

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
`aitest.Call(toolName, args)`을 사용해 툴 호출 단계를 큐에 추가한 다음 모델의 최종 답변을 추가합니다. 테스트 중에는 데이터베이스 쿼리와 승인 검사를 포함하여 실제 Go 툴 핸들러가 실행됩니다:

```go
fake.Respond(
	aitest.Call("lookup_order", map[string]any{"order_id": "ord_1042"}),
	aitest.Text("Order ord_1042 shipped yesterday."),
)

res, err := agents.OrderAgent.Prompt("Where is ord_1042?").Run(client.Context())
fake.AssertToolCalled("lookup_order")
```

<!-- Use `fake.AssertAgentToolCalled("order-agent", "lookup_order")` to scope the assertion to one agent, and `aitest.Reply{}.CallWithID("call_1", "issue_refund", args)` when you want deterministic call IDs for testing approval resumption. -->
`fake.AssertAgentToolCalled("order-agent", "lookup_order")`를 사용하면 검증 범위를 하나의 에이전트로 한정할 수 있으며, 승인 후 실행 재개를 테스트할 때 고정된 호출 ID가 필요하면 `aitest.Reply{}.CallWithID("call_1", "issue_refund", args)`를 사용합니다.

<a name="faking-specific-agents-and-providers"></a>
<!-- #### Faking specific agents and providers -->
#### Faking specific agents and providers

<!-- Scope scripted replies to a specific agent with `aitest.ForAgent(fake, agent, replies...)` or `fake.For("agent-name", replies...)`. To test provider failover, script per-provider responses with `fake.ForProvider(name, replies...)` and error helpers (`aitest.RateLimited()`, `aitest.Overloaded()`, `aitest.InsufficientCredits()`, or `aitest.Fail(err)`): -->
`aitest.ForAgent(fake, agent, replies...)` 또는 `fake.For("agent-name", replies...)`를 사용해 스크립트로 지정한 응답의 범위를 특정 에이전트로 한정합니다. 프로바이더 페일오버를 테스트하려면 `fake.ForProvider(name, replies...)`와 오류 헬퍼(`aitest.RateLimited()`, `aitest.Overloaded()`, `aitest.InsufficientCredits()` 또는 `aitest.Fail(err)`)를 사용해 프로바이더별 응답을 스크립트로 지정합니다:

```go
fake.ForProvider("anthropic", aitest.RateLimited())
fake.ForProvider("openai", aitest.Text("Answered by fallback provider."))

res, err := ai.Prompt("Hello").
	Failover(ai.Provider("anthropic"), ai.Provider("openai")).
	Run(client.Context())
```

<!-- To compute replies dynamically from the incoming request, register a callback with `fake.RespondFunc`: -->
수신된 요청을 바탕으로 응답을 동적으로 생성하려면 `fake.RespondFunc` 메서드로 콜백을 등록합니다:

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
테스트에서 `ai.Image` 호출을 가로채려면 `aitest.FakeImages(client)`를 호출합니다. 기본적으로 모든 호출은 유효한 1x1 PNG 이미지를 반환하므로 바이트를 저장하거나 전달하는 핸들러가 실제 프로바이더에 접근하지 않고도 계속 동작합니다:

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
`AssertGenerated`에 전달된 콜백은 `Prompt`, `Size`, `Quality`, `Attachments`, `Mask`, `Provider`, `Model`과 함께 `Contains(...)`, `IsSquare()`, `IsLandscape()`, `IsPortrait()`를 노출하는 `aitest.RecordedImage`를 받습니다.

<!-- When a test needs specific image bytes or wants to reject any unscripted call (disabling the default 1x1 PNG reply), queue replies with `.Respond(bytes)`, `.RespondImages(...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
테스트에 특정 이미지 바이트가 필요하거나 스크립트에 지정되지 않은 호출을 모두 거부하려면(기본 1x1 PNG 응답 비활성화) `.Respond(bytes)`, `.RespondImages(...)` 또는 `.RespondFunc(...)` 메서드로 응답을 큐에 추가하고 `.PreventStray()`를 체이닝합니다:

```go
fake := aitest.FakeImages(client).
	Respond([]byte("fake-png-bytes")).
	PreventStray()
```

<!-- You can also assert that no images were generated with `fake.AssertNothingGenerated()`. -->
`fake.AssertNothingGenerated()`를 사용하여 이미지가 생성되지 않았는지 단언할 수도 있습니다.

<a name="testing-audio"></a>
<!-- ### Testing audio -->
### Testing audio

<!-- Call `aitest.FakeAudio(client)` to intercept `ai.Audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider: -->
테스트에서 `ai.Audio` 호출을 가로채려면 `aitest.FakeAudio(client)`를 호출합니다. 기본적으로 모든 호출은 플레이스홀더 `audio/mpeg` 바이트를 반환하므로, 오디오를 저장하거나 반환하는 핸들러가 실제 프로바이더에 연결하지 않고도 동작합니다:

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
`AssertGenerated`에 전달된 콜백은 `aitest.RecordedAudio`를 받으며, 여기에는 `Text`, `Voice`, `Instructions`, `Provider`, `Model`과 함께 `Contains(...)`, `IsFemale()`, `IsMale()`이 노출됩니다.

<!-- When a test needs specific audio bytes or wants to reject any unscripted call (disabling the default placeholder reply), queue replies with `.Respond(bytes)`, `.RespondWithMime(bytes, mime)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
테스트에 특정 오디오 바이트가 필요하거나 스크립트에 지정되지 않은 호출을 모두 거부하려면(기본 플레이스홀더 응답 비활성화) `.Respond(bytes)`, `.RespondWithMime(bytes, mime)` 또는 `.RespondFunc(...)` 메서드로 응답을 큐에 추가하고 `.PreventStray()`를 체이닝합니다:

```go
fake := aitest.FakeAudio(client).
	Respond([]byte("fake-mp3-bytes")).
	PreventStray()
```

<!-- You can also assert that no audio was generated with `fake.AssertNothingGenerated()`, or check that no call matched a predicate with `fake.AssertNotGenerated(...)`. -->
`fake.AssertNothingGenerated()`를 사용하여 오디오가 생성되지 않았는지 단언하거나, `fake.AssertNotGenerated(...)`를 사용하여 조건자와 일치하는 호출이 없는지 확인할 수도 있습니다.

<a name="testing-transcriptions"></a>
<!-- ### Testing transcriptions -->
### Testing transcriptions

<!-- Call `aitest.FakeTranscriptions(client)` to intercept `ai.Transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider: -->
테스트에서 `ai.Transcribe` 호출을 가로채려면 `aitest.FakeTranscriptions(client)`를 호출합니다. 기본적으로 모든 호출은 플레이스홀더 전사 텍스트를 반환하므로 테스트가 실제 프로바이더에 연결하지 않습니다:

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
`AssertGenerated`에 전달된 콜백은 `aitest.RecordedTranscription`을 받으며, 여기에는 `Audio`, `Language`, `Diarized`(또는 `IsDiarized()`), `Provider`, `Model`이 노출됩니다.

<!-- When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.Respond(text)`, `.RespondSegments(text, segments...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`: -->
테스트에 특정 전사 텍스트, 명시적인 화자 세그먼트 또는 엄격한 호출 일치가 필요한 경우 `.Respond(text)`, `.RespondSegments(text, segments...)` 또는 `.RespondFunc(...)` 메서드를 사용하고 `.PreventStray()`를 체이닝합니다:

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
`fake.AssertNothingGenerated()`로 전사가 실행되지 않았음을 단언하거나, `fake.AssertNotGenerated(...)`로 조건에 일치하는 호출이 없었는지 검증할 수도 있습니다.

<a name="testing-embeddings"></a>
<!-- ### Testing embeddings -->
### Testing embeddings

<!-- Call `aitest.FakeEmbeddings(client)` to intercept `ai.Embed`, `ai.Embeddings`, and vector similarity queries in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache so your tests never reach a live provider: -->
테스트에서 `ai.Embed`, `ai.Embeddings` 및 벡터 유사도 쿼리를 가로채려면 `aitest.FakeEmbeddings(client)`를 호출합니다. 이 페이크는 입력이 같으면 요청한 차원에 맞는 동일한 벡터를 반환하고 자체 인메모리 캐시를 사용하므로 테스트가 실제 프로바이더에 도달하지 않습니다:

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
`AssertGenerated`에 전달된 콜백은 `aitest.RecordedEmbedding`을 받으며, 이를 통해 `Inputs`, `Dimensions`, `Purpose`, `Provider`, `Model`과 `Contains(...)`, `Texts()`에 접근할 수 있습니다. 또한 `aitest.FakeEmbedding(1536)` 또는 `aitest.FakeEmbeddingFor("doc-1", 1536)`으로 데이터베이스 행을 시딩할 때 사용할 재현 가능한 단위 벡터를 생성하고, `fake.AssertNothingGenerated()`로 임베딩이 생성되지 않았음을 단언할 수 있습니다.

<a name="testing-classification"></a>
<!-- ### Testing classification -->
### Testing classification

<!-- Call `aitest.FakeClassification(client)` to intercept classification calls in your tests. For single-question calls (`Decide`, `Choose`, and `ChooseFrom`), pass a `bool`, a `float64` probability, or a choice key (`"shipping"`) directly to `.Respond(...)`: -->
테스트에서 분류 호출을 가로채려면 `aitest.FakeClassification(client)`를 호출합니다. 단일 질문 호출(`Decide`, `Choose`, `ChooseFrom`)의 경우 `bool`, `float64` 확률 또는 선택지 키(`"shipping"`)를 `.Respond(...)`에 직접 전달합니다:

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
`.RespondFunc(...)`에서 단일 질문 응답을 동적으로 계산하고 이러한 축약 값 중 하나를 반환할 수도 있습니다:

```go
fake := aitest.FakeClassification(client).RespondFunc(func(req aitest.RecordedClassification) (any, error) {
	return req.Contains("Free crypto"), nil
})
```

<!-- The callback passed to `AssertClassified` receives an `aitest.RecordedClassification`, exposing `Input`, `Questions` (each an `ai.Question` whose prompt text is on `Instructions`), `Provider`, and `Model`, along with `Contains(...)`, `HasQuestion(...)`, and `Question(...)`. Single-question calls use the keys `"decision"` (`Decide`), `"choice"` (`Choose` and `ChooseFrom`), and `"score"` (`Rate` and `RateScale`). -->
`AssertClassified`에 전달된 콜백은 `aitest.RecordedClassification`을 받으며, 이를 통해 `Input`, `Questions`(각각 프롬프트 텍스트가 `Instructions`에 있는 `ai.Question`), `Provider`, `Model`과 `Contains(...)`, `HasQuestion(...)`, `Question(...)`에 접근할 수 있습니다. 단일 질문 호출은 `"decision"`(`Decide`), `"choice"`(`Choose` 및 `ChooseFrom`), `"score"`(`Rate` 및 `RateScale`) 키를 사용합니다.

<!-- When a call asks multiple questions (or uses `ai.ClassifyAs[T]`), chain `.Boolean(...)`, `.Choice(...)`, `.ChoiceProbabilities(...)`, and `.Score(...)` on `aitest.NewClassificationReply()` (or `.Decide(...)`, `.Choose(...)`, and `.Rate(...)` for single-question replies), and reject unexpected calls with `.PreventStray()`: -->
호출에서 여러 질문을 하거나 `ai.ClassifyAs[T]`를 사용하는 경우 `aitest.NewClassificationReply()`에 `.Boolean(...)`, `.Choice(...)`, `.ChoiceProbabilities(...)`, `.Score(...)`를 체이닝하고, 단일 질문 응답의 경우에는 `.Decide(...)`, `.Choose(...)`, `.Rate(...)`를 체이닝합니다. 예상치 못한 호출은 `.PreventStray()`로 거부합니다:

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
스크립트로 지정한 응답이 없으면 페이크는 각 질문의 타입에 맞는 중립적인 기본값을 반환하며, `fake.AssertNothingClassified()`를 사용하여 분류 호출이 실행되지 않았는지 단언할 수 있습니다.
