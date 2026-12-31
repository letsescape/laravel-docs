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
## Introduction

The Laravel Rust AI SDK provides a unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, and Laravel Cloud. With the AI SDK, you can build multi-step agents with tools and structured output, stream responses to the browser, generate images, synthesize and transcribe audio, create vector embeddings, and classify content using one consistent interface.

For example, a customer support application can define an agent with instructions and tools, then prompt it anywhere in your application:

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

Prompt the agent and inspect the returned `Response<T>` for its output, token usage, and step history:

```rust
use laravel::ai::Agent;

use crate::ai::agents::SupportAgent;

let response = SupportAgent.prompt("Where is order #42?").await?;

// response.output               -> "Order #42 is out for delivery."
// response.usage.total_tokens() -> total tokens used across all steps
// response.steps.len()          -> number of model steps taken
```

You can also return a `Response<T>` directly from a route handler, or call `.stream()` to stream server-sent events to the browser.

When the model calls `lookup_order`, Laravel validates the arguments, runs the function, feeds the tool's output back to the model, and continues until the model finishes answering. You may keep your agents under `src/ai/agents/` and their shared tools under `src/ai/tools/`, or colocate a tool next to the agent that uses it.

<a name="configuration"></a>
## Configuration

To use the AI SDK, enable Laravel's `ai` Cargo feature:

```shell
cargo add laravel-rust --features ai
```

Laravel reads provider settings from your `.env` file. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`):

```ini
AI_PROVIDER=laravel-cloud
AI_EMBEDDINGS_PROVIDER=laravel-cloud
AI_CLASSIFICATION_PROVIDER=laravel-cloud
AI_IMAGES_PROVIDER=gemini
AI_AUDIO_PROVIDER=openai
AI_TRANSCRIPTION_PROVIDER=openai
```

<a name="laravel-cloud"></a>
### Laravel Cloud

The [Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) lets your application call models across providers through a single managed gateway on [Laravel Cloud](https://laravel.com/cloud):

- **One API key across providers:** Access models from Anthropic, OpenAI, Google, and more without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps:** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring:** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.

Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`:

```ini
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

Model IDs use a `provider/model` format, like `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other models through stateless Open Responses automatically.

Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`), and you can override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`).

<a name="anthropic"></a>
### Anthropic

To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file. You can also configure the default model or tier models (`Model::Cheapest` and `Model::Smartest`) through environment variables:

```ini
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-api-key
ANTHROPIC_MODEL=claude-sonnet-5-5
```

Override the tier models with `ANTHROPIC_CHEAPEST_MODEL` and `ANTHROPIC_SMARTEST_MODEL`, or point at a custom endpoint with `ANTHROPIC_BASE_URL`.

<a name="anthropic-beta-headers"></a>
#### Beta headers

Anthropic releases some features in beta first, enabled through an `anthropic-beta` HTTP header. To send a beta header (or any custom header) with your Anthropic requests, customize the `anthropic` provider in `src/app.rs`:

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

To enable several beta features at once, list their names in one header, separated by commas. If you only want a beta header on certain prompts, register the configuration under its own provider name instead and select it with `.provider(...)`.

If a beta feature also expects its own field in the request body, pass it under `anthropic` with `provider_options`:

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
### OpenAI

To use OpenAI's Responses API, set `OPENAI_API_KEY` and switch `AI_PROVIDER` to `openai`:

```ini
AI_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-6.2-sol
```

Override the tier models with `OPENAI_CHEAPEST_MODEL` and `OPENAI_SMARTEST_MODEL`, set the default embeddings model and dimensions with `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`) and `OPENAI_EMBEDDING_DIMENSIONS`, or override the default media models with `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`.

<a name="gemini"></a>
### Gemini

To use Google's Gemini Interactions API, set `GEMINI_API_KEY` and switch `AI_PROVIDER` to `gemini`:

```ini
AI_PROVIDER=gemini
GEMINI_API_KEY=your-api-key
GEMINI_MODEL=gemini-4-neon
```

Override the tier models with `GEMINI_CHEAPEST_MODEL` and `GEMINI_SMARTEST_MODEL`, override the embeddings or classification models with `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`) and `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), override the media models with `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`, or set `GEMINI_URL` to use a custom base URL.

<a name="elevenlabs"></a>
### ElevenLabs

To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`:

```ini
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.voice(...)`.

You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only.

<a name="xai"></a>
### xAI

To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`:

```ini
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=your-api-key
```

You may override the default and tier text models with `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, and `XAI_SMARTEST_MODEL`, override the image model with `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`), or set `XAI_URL` to target a custom base URL.

<a name="typesafe"></a>
### TypeSafe

To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`:

```ini
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings.

<a name="ollama"></a>
### Ollama

To run local models with Ollama through its OpenAI-compatible Chat Completions API, set `AI_PROVIDER=ollama` and choose the model you want to run. Laravel connects to `http://localhost:11434/v1` by default:

```ini
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/v1
OLLAMA_MODEL=llama3.2
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

<a name="default-models"></a>
### Default models

Each built-in provider defines default text models for the `Model::Cheapest`, `Model::Balanced` (used when no model is specified), and `Model::Smartest` tiers:

<div style="overflow-x: auto; white-space: nowrap;">

| Provider | Cheapest | Balanced | Smartest |
| --- | --- | --- | --- |
| Laravel Cloud | `anthropic/claude-haiku-5-5` | `anthropic/claude-sonnet-5-5` | `anthropic/claude-fable-5-2` |
| Anthropic | `claude-haiku-5-5` | `claude-sonnet-5-5` | `claude-fable-5-2` |
| OpenAI | `gpt-6-luna` | `gpt-6.2-sol` | `gpt-6.3-astra` |
| Gemini | `gemini-3.5-flash-lite` | `gemini-4-hydrogen` | `gemini-4-carbon` |
| xAI | `grok-4.20-non-reasoning` | `grok-4.7` | `grok-4.7` |
| Ollama | `llama3.2` | `llama3.2` | `llama3.2` |

</div>

Providers that support [images](#images), [audio](#audio), or [transcriptions](#transcriptions) define default media models:

<div style="overflow-x: auto; white-space: nowrap;">

| Provider | Images | Audio | Transcriptions |
| --- | --- | --- | --- |
| OpenAI | `gpt-image-2.6-flare` | `gpt-4o-mini-tts` | `gpt-transcribe` |
| Gemini | `gemini-nano-banana-3` | `gemini-3.8-flash-lite-tts` | `gemini-3.5-transcribe` |
| ElevenLabs | - | `eleven_multilingual_v2` | `scribe_v2` |
| xAI | `grok-imagine-image-2.0` | - | - |

</div>

Providers that support [embeddings](#embeddings) also define a default embedding model:

<div style="overflow-x: auto; white-space: nowrap;">

| Provider | Model |
| --- | --- |
| Laravel Cloud | `amazon/nova-2-multimodal-embeddings` |
| OpenAI | `text-embedding-3-small` |
| Gemini | `gemini-embedding-2` |
| Ollama | `nomic-embed-text` |

</div>

Providers that support [classification](#classification) define a default decision model:

<div style="overflow-x: auto; white-space: nowrap;">

| Provider | Model |
| --- | --- |
| Laravel Cloud | `cloudflare/clef-2` |
| TypeSafe | `jev-1.14.0` |
| Gemini | `gemini-decision-2` |

</div>

<a name="providers-and-failover"></a>
### Providers and failover

When environment variables are not enough, such as when you want to register an OpenAI-compatible gateway or configure automatic failover across providers, customize `laravel::config::ai::Ai` in `src/app.rs`. Start from `Ai::from_env(env)` and add only the providers you need:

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

A failover provider tries each target in order whenever a provider returns a transient failure, such as a rate limit (`429`), an overloaded error (`529`), a server error (`5xx`), or a connection failure. Failover never retries client validation errors (`400`) and never switches providers after a stream has already sent tokens to the caller.

Instead of hard-coding a model ID on an agent that runs across failover providers, pass a model tier such as `Model::Cheapest`, `Model::Balanced`, or `Model::Smartest`:

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this ticket.")
    .provider("resilient")
    .model(Model::Cheapest)
    .await?;
```

Each provider in the failover list resolves `Model::Cheapest`, `Model::Balanced` (the provider's default model), and `Model::Smartest` to its own configured tier model.

<a name="runtime-providers-and-user-keys"></a>
### Runtime providers and user keys

Some multi-tenant applications let each workspace or user supply their own API key instead of sharing one key from the environment. Rather than registering a provider globally in `src/app.rs`, you may pass a built-in provider configuration directly to `provider` on any prompt or agent:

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

Every built-in provider struct offers a `with_api_key` constructor (`Anthropic::with_api_key`, `OpenAi::with_api_key`, `Gemini::with_api_key`, and `LaravelCloud::with_api_key`) along with chainable setters such as `base_url` and `default_model`. For an OpenAI-compatible endpoint, pass `OpenAiCompatible::new("https://api.groq.com/openai/v1").api_key(key)` directly.

Laravel constructs these providers for that single run and never caches them in the application registry, so one tenant's credentials cannot leak to another request.

To fail over across different runtime or configured providers without matching array types, chain `fallback` after `provider`:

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

When a reusable agent runs for a specific tenant, store the tenant's key on the agent struct and return it from `Agent::options`. Laravel reuses that provider across every step of the agent's tool loop:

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

If you have a custom `TextProvider` instance built at runtime, you may pass it directly to `provider` with `ai::custom_provider(instance)` or `ProviderTarget::custom_named("name", instance)`. In tests, `ai::fake()` still intercepts calls that pass a runtime provider, so your test suite never sends live HTTP requests.

<a name="custom-providers"></a>
### Custom providers

To integrate an internal gateway or another model vendor, implement `TextProvider` and register the driver on `app.ai()` in `src/app.rs` or a [service provider](packages.md#service-providers). A `TextProvider` handles one model step at a time, while Laravel's loop still runs tools, structured output retries, middleware, approvals, and streaming on top of it:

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

`stream_step` returns a stream of `StepEvent` items (such as `StepEvent::TextDelta` for incremental text chunks) ending with `StepEvent::Finish(StepResponse)` containing the completed step's text, provider name, and model ID. You only need to implement `stream_step`; `TextProvider::generate_step` collects the stream automatically, though you may override it when your provider has a faster non-streaming endpoint.

Register the driver with `extend` in `src/app.rs` and point a named provider in `Ai` at it:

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

Laravel invokes the factory lazily on first use, passing the [container](container.md) and the provider's `definition` so you can resolve shared singletons or read custom settings from the definition.

If you are shipping a custom provider in a package, register the driver by calling `app.ai().extend(...)` inside your [service provider's](packages.md#service-providers) `register` method so applications can reference it by name in their `Ai` configuration.

<a name="prompts"></a>
## Prompts

When you need a quick generation without defining a dedicated agent struct, call `ai::prompt` for plain text or `ai::agent` when you want system instructions, tools, or structured output. Both return a `PendingPrompt` that you can `.await` or `.stream()`:

```rust
use laravel::ai;

let summary = ai::prompt("Summarize this changelog in two bullets.")
    .await?
    .output;
```

Use `ai::agent` when the call needs system instructions:

```rust
use laravel::ai;

let response = ai::agent("You are a terse technical editor.")
    .prompt("Tighten this paragraph: ...")
    .await?;
```

<a name="prompt-options"></a>
### Prompt options

Both one-off prompts and named agents return a `PendingPrompt` whose generation settings can be configured before awaiting. You can choose a provider and model ID, adjust sampling with `temperature` or `top_p`, cap output length with `max_tokens`, limit tool-calling loops with `max_steps`, and set a request `timeout`:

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

Rather than hard-coding a provider-specific model ID, you can pass a model tier (`Model::Cheapest`, `Model::Balanced`, or `Model::Smartest`) and chain `fallback` providers to try if the primary provider fails:

```rust
use laravel::ai::{self, Model};

let response = ai::prompt("Classify this support ticket.")
    .provider("anthropic")
    .fallback("openai")
    .model(Model::Cheapest)
    .await?;
```

For reasoning-capable models, you can also control how much thinking effort the model spends with `reasoning` (`ReasoningEffort::Low`, `Medium`, or `High`):

```rust
use laravel::ai::{self, Model, ReasoningEffort};

let response = ai::prompt("Debug why this SQL query produces duplicate rows.")
    .model(Model::Smartest)
    .reasoning(ReasoningEffort::High)
    .await?;
```

<a name="attachments"></a>
### Attachments

To send images, PDFs, or other documents alongside a prompt, pass an `ai::Attachment` to `.attach(...)` on any `PendingPrompt`.

Use `Attachment::from_bytes` when you already have the file's contents in memory, or `Attachment::from_url` to pass a remote image or document by URL:

```rust
use laravel::ai::{self, Attachment};

let response = ai::prompt("Extract the invoice total from this PDF.")
    .attach(Attachment::from_bytes(pdf_bytes, "application/pdf"))
    .await?;

let description = ai::prompt("Describe what is shown in this screenshot.")
    .attach(Attachment::from_url("https://example.com/screen.png", "image/png"))
    .await?;
```

To attach a file from your default [storage disk](filesystem.md), a named storage disk, or a local path relative to your application's base path, use `Attachment::from_storage`, `Attachment::from_storage_disk`, or `Attachment::from_path`. Each infers the MIME type and filename from the path and reads the file when the prompt runs:

```rust
use laravel::ai::{self, Attachment};

let response = ai::prompt("Summarize the line items on this invoice.")
    .attach(Attachment::from_storage("invoices/2026-04.pdf"))
    .await?;

let report = Attachment::from_storage_disk("s3", "reports/q1.pdf");
let terms = Attachment::from_path("resources/terms.pdf");
```

To attach an [uploaded file](requests.md#files) from a multipart form submission, pass `&input.receipt` directly to `.attach(...)`. Laravel reads the upload lazily when the request runs, and the same works across `ai::embed`, `ai::classify`, `ai::image`, and `ai::transcribe`:

```rust
use laravel::ai;

let response = ai::prompt("Extract the merchant name and total from this receipt.")
    .attach(&input.receipt)
    .await?;
```

When you need to customize the display filename or override the inferred MIME type on any attachment (including `Attachment::from_upload(&input.receipt)`), chain `.name(...)` and `.content_type(...)`:

```rust
use laravel::ai::Attachment;

let invoice = Attachment::from_storage("exports/42.bin")
    .name("invoice-42.pdf")
    .content_type("application/pdf");
```

<a name="agents"></a>
## Agents

While one-off prompts are great for quick generations, most AI features outgrow a single prompt call. When you want to package reusable instructions, tools, model configuration, or structured output so they can be shared across route handlers, queued jobs, and tests, define a dedicated agent struct. Think of an agent as a focused assistant (such as a ticket summarizer, billing specialist, or documentation helper) that you configure once and prompt wherever your application needs it.

<a name="defining-agents"></a>
### Defining agents

By convention, place your agents in `src/ai/agents/` and their shared tools in `src/ai/tools/` (or keep a tool next to the agent that uses it).

When an agent has fixed instructions and no per-invocation state, apply `#[ai::agent]` directly to a unit struct. You can declare its `instructions`, `output`, `tools`, `middleware`, and model options in the attribute:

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

When an agent needs per-invocation state, dynamic instructions, or custom loop hooks, implement the `Agent` trait on your struct and place `#[ai::agent]` on the `impl` block instead:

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
### Invoking agents

Once you have defined an agent, call `.prompt(...)` on an instance of it and await the result anywhere in your application, such as a route handler, queued job, or console command:

```rust
use laravel::ai::Agent;

use crate::ai::agents::TicketSummarizer;

let response = TicketSummarizer
    .prompt(&ticket.body)
    .await?;

let summary = &response.output;
```

Any option declared in `#[ai::agent(...)]` can be overridden for a single call through the `PendingPrompt` builder before awaiting:

```rust
use laravel::ai::Agent;

use crate::ai::agents::BillingAgent;

let response = BillingAgent { user }
    .prompt("Why was my invoice higher this month?")
    .model("claude-opus-5-5")
    .max_steps(5)
    .await?;
```

You can also include [attachments](#attachments) when prompting an agent by chaining `.attach(...)`:

```rust
use laravel::ai::{Agent, Attachment};

use crate::ai::agents::BillingAgent;

let response = BillingAgent { user }
    .prompt("Review the line items on this invoice.")
    .attach(Attachment::from_storage("invoices/2026-04.pdf"))
    .await?;
```

#### Inspecting the response

`Response<T>` holds the parsed `output` (`String` for plain-text agents, or your [structured output](#structured-output) type) alongside the raw final-step `text`, any model `reasoning`, `citations` collected from web search tools, and the `provider` and `model` that answered:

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

#### Token usage and steps

Every response aggregates token counts across all steps in `response.usage`. `input_tokens` holds the total prompt tokens sent to the model (including any cached tokens), `output_tokens` holds the total completion tokens generated (including any reasoning tokens), and `total_tokens()` returns their sum:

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

When a provider reports [prompt caching](#prompt-caching) or reasoning usage, `cache_read_input_tokens`, `cache_write_input_tokens`, and `reasoning_tokens` hold those optional counts. Call `uncached_input_tokens()` when you need the number of input tokens that were neither read from nor written to cache:

```rust
let cached = response.usage.cache_read_input_tokens.unwrap_or(0);
let uncached = response.usage.uncached_input_tokens();
```

Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `raw_usage` holds the provider's own `usage` object as a `serde_json::Value`, so you can read any field the provider sends:

```rust
for step in &response.steps {
    let speed = step.raw_usage["speed"].as_str();
    let searches = step.raw_usage["server_tool_use"]["web_search_requests"].as_u64();

    tracing::info!(step = step.number, speed, searches, "Step finished");
}
```

The keys inside `raw_usage` differ between providers. A key the provider didn't send reads as `null`, so `as_str` and `as_u64` return `None` for it.

`response.steps` records every completed model turn in order, while `response.stopped_by` tells you why the loop ended (for example, `StoppedBy::Model`, `StoppedBy::MaxSteps`, or `StoppedBy::Approval`).

#### Returning responses from handlers

`Response<T>` implements `IntoResponse`, so you can return an awaited prompt directly from a route handler:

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

Awaiting `.prompt(...).await` waits for the full generation to finish before sending a single HTTP response; it does not stream. `Response<String>` returns `200 OK` plain text, a `Response<T>` with a structured output type returns `200 OK` JSON, and a response paused for tool approval returns `202 Accepted` JSON containing `pending_approvals`.

To stream tokens to the browser as they arrive, call `.stream()` instead as shown in [HTTP streams](#http-streams).

<a name="prompt-caching"></a>
### Prompt caching

When an agent sends long instructions or many tool definitions on every turn, enable prompt caching in `#[ai::agent(...)]` or on the call to mark those blocks for provider-side caching:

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

Anthropic translates these flags into ephemeral `cache_control` breakpoints, and `response.usage` reports `cache_write_input_tokens` and `cache_read_input_tokens` when the provider returns them.

<a name="streaming"></a>
## Streaming

<a name="http-streams"></a>
### HTTP streams

`PendingPrompt::stream()` returns a `Stream<T>` that implements `IntoResponse`, so you can return it directly from any route handler as server-sent events:

```rust
use laravel::ai::{self, Stream};
use laravel::prelude::*;

pub async fn chat(message: String) -> Stream<String> {
    ai::agent("You are a helpful assistant.")
        .prompt(message)
        .stream()
}
```

By default, Laravel emits named SSE events (`stream_start`, `text_delta`, `tool_call`, `tool_result`, `step_finish`, `stream_end`) with JSON payloads:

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

To integrate with an existing frontend chat library without writing a custom SSE parser, switch the wire format to the [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) with `.vercel()` (compatible with `useChat`) or the [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) with `.ag_ui()` (compatible with AG-UI clients like CopilotKit):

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

Some AG-UI clients, such as [TanStack AI](https://tanstack.com/ai), choose their own `threadId` and `runId`, send them with each request, and expect to see them again in the response. By default, Laravel reports the [conversation's](#conversations) ID as the `threadId` and generates a new `runId` for each prompt. To report the client's IDs instead, pass them to `thread_id` and `run_id`:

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

When a browser disconnects mid-stream, Laravel drops the stream receiver and cancels the upstream provider request immediately so you stop paying for unused tokens.

To record how a streamed response ends, attach `on_finish`, which receives the final `Response<T>`, and `on_error`, which receives the error when the stream fails, such as when the provider is overloaded partway through. If the browser disconnects first, Laravel runs `on_abort` instead:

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
### Consuming streams in Rust

`Stream<T>` implements `futures_util::Stream<Item = laravel::Result<Event<T>>>`, so you can iterate over events in Rust, attach `on_finish`, `on_error`, or `on_abort` callbacks, or call `.finish().await` to collect the final `Response<T>`:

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

A stream yields the following `Event<T>` variants:

- **Lifecycle**: `StreamStart`, `StepStart`, `StepFinish(Step)`, `Finished(Response<T>)`
- **Text**: `TextStart`, `TextDelta { id, delta }`, `TextEnd`
- **Reasoning**: `ReasoningStart`, `ReasoningDelta { id, delta }`, `ReasoningEnd`
- **Tools**: `ToolInputStart`, `ToolInputDelta`, `ToolInputError`, `ToolCall(ToolCall)`, `ToolResult { result, preliminary }`, `ToolApprovalRequest { pending_approvals }`
- **Provider metadata**: `ProviderTool`, `Citation(Citation)`

<a name="broadcasting-streams"></a>
### Broadcasting streams

To stream an agent's output from a [queued job](queues.md) to connected browsers over WebSockets, call `broadcast` with a [broadcast channel](broadcasting.md):

```rust
use laravel::ai;
use laravel::broadcast::Channel;

let response = ai::prompt("Generate the quarterly summary.")
    .broadcast(Channel::private("reports.42")?)
    .await?;
```

Each stream event is published immediately to the channel under its event name (such as `text_delta` and `stream_end`), and `broadcast` resolves to the final `Response<T>` once generation completes.

<a name="conversations"></a>
## Storing conversations

By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history automatically, you don't need an extra trait or attribute on your agent: create the conversation tables and call `.for_user(...)` when invoking the agent.

First, create the `agent_conversations` and `agent_conversation_messages` tables by placing `laravel::ai::tables!()` in a [migration](migrations.md) file:

```rust
// database/migrations/0001_01_01_000004_create_agent_conversations_tables.rs
laravel::ai::tables!();
```

Next, scope an agent to an owner by passing a [model](models.md) reference (like `&user`) or a `(type, id)` tuple (like `("users", user_id)`) to `for_user`. The first turn creates a new conversation row, derives a `title` from the opening prompt, and returns the generated UUIDv7 on `response.conversation_id`. On subsequent turns, pass that ID to `resume` so Laravel loads the prior messages and appends the new turn:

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

When an endpoint accepts an optional conversation ID (starting a new conversation when `None` and continuing when `Some`), pass it directly to `.conversation(...)`:

```rust
let reply = SupportAgent
    .for_user(&user)
    .conversation(input.conversation_id)
    .prompt(&input.message)
    .await?;
```

For one-off prompts, `.conversation(input.conversation_id, &user)` does the same in a single call.

Laravel verifies that the stored conversation's `(participant_type, participant_id)` matches the caller before loading any messages. If another user tries to resume someone else's conversation ID, Laravel aborts with `404 Not Found`.

Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database.

When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `Attachment::from_storage`.

<a name="limiting-loaded-messages"></a>
#### Limiting loaded messages

When resuming a conversation, Laravel loads the most recent 100 messages by default (and trims any leading orphaned tool-result message if the cutoff splits a tool call pair). To change that window, set `max_conversation_messages` in `#[ai::agent(...)]` or chain `.max_conversation_messages(...)` on a call:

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
#### Pruning old conversations

To remove inactive conversations and their messages from your database, call `ai::prune_conversations` with a retention window (for example, inside a [scheduled task](scheduling.md)). It returns the number of conversations deleted:

```rust
use laravel::ai;
use laravel::time::ToSpan;

let deleted = ai::prune_conversations(30.days()).await?;
```

<a name="attaching-metadata"></a>
#### Attaching metadata

To store application-specific metadata (like a `ticket_id` or `source`) on a conversation and its messages, chain `.meta(...)` onto `for_user` or the prompt. Laravel merges your keys into `agent_conversations.meta` and into `agent_conversation_messages.meta` alongside the framework's `provider`, `model`, `invocation_id`, and `citations` fields:

```rust
use serde_json::json;

let reply = SupportAgent
    .for_user(user)
    .meta(json!({ "ticket_id": ticket.id, "source": "web" }))
    .prompt("Where is my order?")
    .await?;
```

<a name="conversation-tables"></a>
#### Database tables

The `laravel::ai::tables!()` migration creates two tables that you can also query directly (for example, to render a user's conversation sidebar, inspect token usage, or find turns awaiting approval).

**`agent_conversations`** (indexed on `(participant_type, participant_id, updated_at)` and `(updated_at)`):

| Column | Description |
| --- | --- |
| `id` | UUIDv7 string primary key |
| `participant_type` | Owning model's morph name (or custom type string) |
| `participant_id` | Owning model's primary key (or custom ID string) |
| `title` | Title derived from the opening prompt |
| `meta` | Nullable JSON object for custom conversation metadata |
| `created_at`, `updated_at` | Timestamps |

**`agent_conversation_messages`** (indexed on `(conversation_id, id)` and `(conversation_id, status, created_at)`):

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

<a name="structured-output"></a>
## Structured output

Free-form text works well for chat replies, but many workflows need structured data your application can branch on or store in a database, like summarizing an incoming support ticket with a confidence score and an optional assignee. Parsing those values out of prose is brittle, so Laravel lets you ask the model for a typed Rust struct instead.

Derive `ai::Schema` on a `Serialize` and `Deserialize` struct and pass it to `output` in `#[ai::agent]`. Laravel generates a JSON Schema from your struct, sends it to the model, and parses the reply into your type:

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

Calling `TriageAgent.prompt(...)` returns `Response<TicketTriage>`, so `response.output` is already a typed `TicketTriage`:

```rust
let triage = TriageAgent
    .prompt("Checkout returns HTTP 500 for every card.")
    .await?
    .output;
```

#### Ad-hoc structured output

When you don't need a reusable agent struct, you can request structured output on a one-off `ai::agent` call with `output::<T>()`:

```rust
let triage = ai::agent("Classify incoming customer support tickets.")
    .output::<TicketTriage>()
    .prompt("How do I update my billing email?")
    .await?
    .output;
```

#### Enums and field descriptions

Enums deriving `ai::Schema` can be used as fields inside an output struct (or as the top-level output itself), respecting standard Serde attributes like `#[serde(rename_all = "snake_case")]`:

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

When a field or enum variant needs extra guidance beyond its name and type, add a doc comment. Laravel includes doc comments as JSON Schema `description` fields for the model:

```rust
#[derive(Debug, Clone, Serialize, Deserialize, Schema)]
pub struct TicketTriage {
    /// Lowercase team handle without a leading `@`, like "billing" or "infra".
    pub assignee: Option<String>,
}
```

#### Validating model output

Your Rust types already enforce a strong baseline schema: non-optional fields are marked `required` (while `Option<T>` fields are optional), numbers and booleans must match their types, and enums are restricted to their declared variants.

When you need tighter bounds than the type system expresses, add `#[validate(..)]` attributes to your fields. Supported constraints are `min` (or `min_value`), `max` (or `max_value`), `min_length`, `max_length`, `min_items`, `max_items`, and `pattern`:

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

If the model returns malformed JSON or violates a `#[validate(..)]` constraint, Laravel automatically appends the validation error and retries once when step budget remains. If the retry also fails, the call returns an `ai::InvalidOutput` error.

<a name="tools"></a>
## Tools

<a name="defining-tools"></a>
### Defining tools

Tools give an agent the ability to look up data from your application or perform actions while generating a response. Every `#[ai::tool]` function runs inside the active Laravel application context, so it can query your database and models directly, read from `cache` or `storage`, and inject services from the container.

Mark an `async fn` with `#[ai::tool]`, document the function and its parameters with doc comments, and return it from your agent's `tools` method:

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

Each parameter's type, doc comment, and `#[validate(..)]` rules become the JSON Schema sent to the model. Tools that cannot fail may omit `laravel::Result` and return any `Serialize` value or `ToolOutput` directly:

```rust
/// Return the current UTC timestamp.
#[ai::tool]
async fn current_time() -> String {
    laravel::now().to_string()
}
```

You can mix `#[ai::tool]` functions with [provider tools](#provider-tools) in your agent's `tools` method, or attach a tool to an individual prompt call with `.tool(...)`:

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

Because `#[ai::tool]` leaves your original `async fn` intact, you can also call `lookup_order(42).await` directly in a unit test without involving a model.

<a name="injecting-the-agent-and-services"></a>
#### Injecting the agent and services

Tool functions can borrow the running agent instance as a leading `&MyAgent` parameter and resolve `Inject<T>` or `Section<T>` parameters from the [service container](container.md). None of these injected parameters appear in the JSON Schema sent to the model. Because tools may run concurrently, the agent parameter must be a shared reference:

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
#### Tool context

If a tool needs metadata about the current invocation or wants to stream progress updates while it runs, add a `ToolContext` parameter. Like injected services, `ToolContext` never appears in the model's JSON Schema.

`ToolContext` exposes `invocation_id`, `tool_call_id`, and `step_number` for logging or correlation, along with `progress` to emit intermediate progress updates while a slow tool is still working:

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

Progress updates are streamed live to your client while the tool is still running and are never sent to the AI provider, so they work identically with every provider. On Laravel's default SSE stream, each update arrives as a `tool_result` event with `preliminary: true`; on `.vercel()` streams, it emits a `tool-output-available` chunk with `preliminary: true`; and on `.ag_ui()` streams, it emits an `ACTIVITY_SNAPSHOT` event (`activityType: "TOOL_OUTPUT"`). When the agent is invoked without streaming (for example, in a queued job or with `.await`), `ctx.progress` is a silent no-op.

<a name="concurrency-and-errors"></a>
### Concurrency and errors

When a model requests several tool calls in one step, Laravel runs them concurrently and returns their results in the order the model requested them. To cap how many tool calls can run at the same time, set `tool_call_concurrency` on an agent or on an individual prompt:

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

To force a specific tool to run alone without overlapping other tool calls in the same step, mark it `sequential`:

```rust
/// Append an entry to the account ledger.
#[ai::tool(sequential)]
async fn record_ledger_entry(amount: i64, memo: String) -> laravel::Result<String> {
    // Write the entry...
    Ok("Recorded.".into())
}
```

Tool errors follow a safe default so internal failures do not leak into model prompts. Errors with a `4xx` HTTP status, such as `laravel::abort_with(404, "Order #999 does not exist.")`, and argument validation errors are returned to the model as a failed tool result so the model can recover. Any `5xx` or unexpected error is reported through `laravel::report` and returned to the model as `"The tool call failed."`.

<a name="sub-agents"></a>
### Sub-agents

Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `laravel::ai::tools::agent`, you can expose any `Agent` as a tool that a parent agent can delegate work to.

When the parent model decides to delegate, it invokes the sub-agent tool with a `prompt` string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent. For example, a customer support agent can delegate deep billing investigations to a dedicated `BillingSpecialist` agent:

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

Because `tools::agent` accepts any closure that constructs the sub-agent, you can capture context from the parent agent (such as a `tenant_id` or `user_id`) and forward it to the specialist:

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

If the sub-agent defines a [structured output](#structured-output) type, Laravel serializes its output to JSON automatically before returning it to the parent agent.

> [!NOTE]
> Sub-agents can't use tools that require [human approval](#tool-approvals). If a sub-agent calls one, the tool doesn't run, and the parent agent is told that the sub-agent's call failed. Register tools that need approval on the parent agent instead.

<a name="dynamic-and-provider-tools"></a>
### Dynamic and provider tools

Beyond compile-time `#[ai::tool]` functions, Laravel supports tools whose schemas are built at runtime as well as built-in tools hosted by the AI provider.

<a name="dynamic-tools"></a>
#### Dynamic tools

When a tool's schema is only known at runtime (like an MCP tool or a database-defined webhook), build it with `Tool::dynamic`:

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
#### Provider tools

Built-in tools executed on the AI provider's infrastructure live in `laravel::ai::tools`:

```rust
use laravel::ai::{Tools, tools};

let tools = Tools::new()
    .with(tools::web_search().max_uses(3))
    .with(tools::web_fetch())
    .with(tools::code_execution());
```

`ai::tools` provides `web_search()`, `web_fetch()`, `code_execution()`, and `file_search(store_ids)`. The Laravel Cloud Model Gateway doesn't run provider tools, so `laravel-cloud` refuses them before sending the request.

<a name="tool-choice-and-repair"></a>
### Tool choice and repair

To force the model to call a tool on the first step, pass `ToolChoice::Required` or `ToolChoice::tool("...")` to `.tool_choice(...)` (or `ToolChoice::None` to disable tools for a prompt):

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

After the first step completes, Laravel automatically releases a forced tool choice back to automatic selection so the model can write its final answer instead of looping forever.

If a model hallucinates a tool name or emits malformed arguments, you can enable `repair_unknown_tools(true)` so unknown tool names become a recoverable tool error listing the available tools. For custom repair logic, such as mapping an alias or fixing a JSON shape, attach `repair_tool_call`:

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
## Controlling the step loop

Laravel runs every multi-step generation through a single step loop for both `.await` and `.stream()`. You can customize that loop in two ways: lightweight `prepare_step` and `stop_when` hooks for per-agent decisions, and reusable `Middleware` for cross-cutting concerns such as caching, budgets, guardrails, and telemetry. Both operate on the same `PendingStep` pipeline and compose together.

<a name="preparing-steps-and-stop-conditions"></a>
### Preparing steps and stop conditions

Use `prepare_step` when you want to inspect completed steps and adjust the next step before it goes to the provider. For example, an agent might start on a cheaper model to gather facts with read-only tools and switch to a stronger model with no tools for the final answer:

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

You may also attach `prepare_step` and `stop_when` to a single prompt call, passing either one `Stop` condition or a list of them:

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

In addition to `after_steps`, `on_tool_call`, and `on_token_budget`, `Stop` also provides `Stop::on_any_tool_call(["a", "b"])` and `Stop::when(|ctx| ...)` for custom predicates.

After the prompt finishes, inspect `response.stopped_by` to see why the loop ended:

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
### Pruning messages

Long tool-calling loops can accumulate bulky tool outputs and reasoning blocks that inflate input token costs or crowd the model's context window. Inside `prepare_step`, call `ai::prune_messages` to trim old reasoning or tool payloads from the in-memory messages sent to the model while keeping every surviving tool call paired with its result. This only affects what is sent to the provider and never deletes messages from a persisted [conversation](#conversations).

Pass the pruned messages to `with_messages` (for the current step only) or `replace_history` (to carry the compacted message list forward into later steps of the loop):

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
### Step middleware

When you want to wrap the provider call itself, short-circuit it with a cached response, halt the loop early, or reuse one policy across several agents, implement `ai::Middleware`. Like HTTP middleware, each layer receives the `PendingStep` and a `Next` handle and returns a `StepResult`:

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

Attach middleware on an agent through `#[ai::agent(middleware = [...])]` or `Agent::middleware`, or per call with `.middleware(EnforceTokenBudget { max_tokens: 50_000 })` (which accepts either a single middleware or `ai::middleware![...]`):

```rust
use laravel::ai::{self, Agent};

#[ai::agent(
    instructions = "You are a helpful support assistant.",
    middleware = [EnforceTokenBudget { max_tokens: 50_000 }],
)]
pub struct BudgetedSupportAgent;
```

A middleware can return `next.run(step).await?` to proceed, `StepResult::respond(response)` to short-circuit the provider with a cached or synthetic step response, or `StepResult::stop()` to end the loop cleanly with `StoppedBy::Middleware`. Use `prepare_step` and `stop_when` for rules specific to one agent; reach for `Middleware` when you need to wrap the provider call, cache responses, or reuse one policy across agents.

<a name="tool-approvals"></a>
## Tool approvals

<a name="requiring-approval"></a>
### Requiring approval

Some tools perform sensitive or irreversible actions, such as deleting files, sending emails, or issuing refunds, and should pause for human confirmation before running. Add `approve` to `#[ai::tool]` to always require approval before the tool executes:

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

When blanket approval is too strict, pass a predicate with `approve = predicate` to inspect the proposed arguments and decide dynamically whether confirmation is needed. Predicate parameters receive shared references (`&u64`, `&String`) so checking approval never clones arguments. Returning `None` runs the tool immediately, while returning `Some(Approval::required(..))` pauses the step loop and attaches a reason for the reviewer:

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

Approving a tool call doesn't check that the user is allowed to perform the action, so authorize the action inside the tool, as you would in a route handler. In this example, the `refund` method of `OrderPolicy` decides whether the user may refund the order. To learn more about writing policies, check out the [authorization guide](authorization.md#writing-policies).

You can also override a tool's approval setting per agent in `fn tools(&self)` using `.without_approval()` or `.require_approval(...)`:

```rust
fn tools(&self) -> Tools<Self> {
    Tools::new()
        .with(send_notification::tool().without_approval())
        .with(delete_file::tool().require_approval("Deletion review required."))
}
```

<a name="resuming-after-approval"></a>
### Inspecting and resuming approvals

When a gated tool is called, `prompt().await` pauses cleanly without executing the tool, sets `response.is_awaiting_approval()` to `true`, and populates `response.pending_approvals`. Each `PendingApproval` gives you the tool call's `id`, `tool` name, proposed `arguments`, and optional `reason`:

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

To resume a paused [conversation](#conversations), call `.for_user(&user).resume(conversation_id).approvals(decisions)` with a `Decisions` value covering every pending tool call. Because `resume` scopes the lookup to `user`, Laravel automatically enforces conversation ownership and returns `404` if another user owns the conversation:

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

You can also edit the model's proposed arguments before running the tool, or supply a fallback for any remaining pending calls with `.approve_remaining()` or `.reject_remaining(...)`:

```rust
use laravel::ai::Decisions;
use serde_json::json;

// Approve with edited arguments...
let decisions = Decisions::edit("call_abc", json!({ "order_id": 99, "amount": 5_000 }));

// Or approve one call and reject the rest...
let decisions = Decisions::approve("call_abc")
    .reject_remaining("Not approved.");
```

For single-call or bulk cases, `Decisions::approve(id)`, `Decisions::approve_all()`, `Decisions::reject(id, reason)`, and `Decisions::reject_all(reason)` provide concise shorthands.

If you aren't using database conversations, store `paused.messages` yourself (for example, in the session or cache) and pass them back to `resume_approvals`:

```rust
let final_response = BillingAgent { user }
    .resume_approvals(paused.messages, decisions)
    .await?;
```

A rejection with a reason is sent back to the model as a tool result so it can adjust its plan and reply. Passing an empty reason (`""`) stops the loop cleanly without calling the model again. Every pending tool call must receive a decision; submitting stale, missing, or unknown call IDs fails with a `409` `ApprovalMismatch` error.

During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.vercel()` streams, and interrupts on `.ag_ui()` streams.

<a name="complete-approval-flow"></a>
### Complete approval flow

In a web application, a single chat endpoint can handle both new user messages and approval decisions for an existing conversation. The handler below loads the authenticated user's conversation, submits either the new message or the user's approval decisions, and returns the updated state to your frontend:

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

When the response status is `awaiting_approval`, your frontend renders the pending calls in `approvals` and posts the user's choices back to the same endpoint, with `true` or `false` for each tool call ID:

```json
{
    "decisions": {
        "call_abc": true,
        "call_def": false
    }
}
```

<a name="combining-approvals-with-workflows"></a>
### Combining approvals with workflows

When a tool approval might take hours or days (for example, waiting for a finance manager to review a large refund), you can pair tool approvals with durable [workflows](workflows.md). Because `Response`, `Message`, and `Decisions` all implement `Serialize` and `Deserialize`, a workflow can run the agent in one step, suspend durably with `run.wait_for` until a reviewer responds, and resume the agent in the next step without holding a queue worker open in the meantime:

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

When a manager reviews the pending refund in your application, your route handler delivers their `Decisions` to the waiting workflow with `workflow::resume`:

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

Because a wait token is an identifier rather than a secret, protect the approval route with [authorization](authorization.md) or a [signed URL](urls.md#signed-urls). Once `workflow::resume` delivers the decisions, Laravel wakes the workflow, replays the stored `"draft refund"` result without calling the model again, and runs `"finish refund"` to complete the agent turn.

<a name="images"></a>
## Images

The `ai::image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `ImageResponse` gives you the raw encoded image bytes (`&[u8]`, such as PNG or JPEG) alongside its `mime_type()`, ready to return from an HTTP response, encode with `to_data_url()`, or [store on disk](#storing-images):

```rust
use laravel::ai;
use laravel::prelude::*;

let image = ai::image("A watercolor coffee shop at sunrise").await?;

let response = image
    .bytes()
    .to_vec()
    .with_header("content-type", image.mime_type());
```

Because `laravel::prelude::*` brings the AI extension traits into scope, you may also chain `.to_image()` directly on any string to build the same `PendingImage` request:

```rust
use laravel::prelude::*;

let image = "A watercolor coffee shop at sunrise"
    .to_image()
    .landscape()
    .await?;
```

Inspect `image.usage` for reported token counts (`total_tokens()`, `image_input_tokens`, and `image_output_tokens`) alongside `image.provider` and `image.model`.

<a name="generating-and-editing-images"></a>
### Generating and editing images

Control the image's aspect ratio with `.square()`, `.portrait()`, `.landscape()`, or `.size("16:9")`, and choose the output quality with `ImageQuality::Low`, `ImageQuality::Medium`, or `ImageQuality::High`. Because image generation can take longer than a text call, `.timeout(...)` defaults to 120 seconds and accepts any duration span:

```rust
use laravel::ai::{self, ImageQuality};
use laravel::time::ToSpan;

let image = ai::image("A donut sitting on a sunlit kitchen counter")
    .landscape()
    .quality(ImageQuality::High)
    .timeout(90.seconds())
    .await?;
```

To embed a generated image directly in an `<img>` tag or JSON response without writing it to disk first, call `to_data_url()` to encode it as a base64 `data:` URI:

```rust
let image = ai::image("A minimal logo for a weather app").await?;

let data_url = image.to_data_url();
// "data:image/png;base64,..."
```

<a name="editing-images"></a>
#### Editing images

To edit an existing image or guide the style of a new one, attach reference images with `.attach(...)` or `.attachments([...])`. You may pass an `Attachment` from storage, a local path, a URL, raw bytes, or an `&UploadedFile` from a request directly. When editing with OpenAI, you may also pass a transparency mask with `.mask(...)`:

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
#### Returning multiple images

OpenAI and xAI can return multiple images in one request when you pass `n` through `.provider_option(...)`. Inspect every generated image through `response.images`, `response.len()`, or `response.first()`:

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
#### Providers and failover

Override the provider or model on any call with `.provider(...)` and `.model(...)`, pass `ai::failover(["gemini", "openai"])` to fall back automatically when a provider is unavailable, or supply a runtime provider config such as `OpenAi::with_api_key(...)` or `Xai::with_api_key(...)`:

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
### Storing images

Every `ImageResponse` and `GeneratedImage` provides `.store(...)` and `.store_as(...)` to write the generated image to your configured [storage disks](filesystem.md). Both methods return a `PendingMediaStore` that writes to your default disk when awaited, or to a named disk when you chain `.disk(...)`:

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

Because image generation can take several seconds, consider dispatching it from a [queued job](queues.md) rather than blocking an HTTP request.

<a name="audio"></a>
## Audio

The `ai::audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAiCompatible` provider. Calling `bytes()` on the returned `AudioResponse` gives you the raw encoded audio file bytes (`&[u8]`, such as MP3 or WAV) alongside its `mime_type()`, ready to return from an HTTP handler, embed in an `<audio>` tag with `to_data_url()`, or [store on disk](#storing-audio):

```rust
use laravel::ai;
use laravel::prelude::*;

let audio = ai::audio("Welcome to your weekly digest.").await?;

let response = audio
    .bytes()
    .to_vec()
    .with_header("content-type", audio.mime_type());
```

With `laravel::prelude::*` in scope, you may also chain `.to_audio()` directly on any string:

```rust
use laravel::prelude::*;

let audio = "Welcome to your weekly digest."
    .to_audio()
    .female()
    .await?;
```

Inspect `audio.usage` for reported token counts alongside `audio.provider` and `audio.model`.

<a name="generating-speech"></a>
### Generating speech

Choose a default voice with `.female()` or `.male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.voice(...)`. You may also guide pacing, tone, or accent with `.instructions(...)`:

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

Switch providers with `.provider(...)`, pass `ai::failover(["openai", "eleven"])` for automatic failover, or pass provider-specific options such as ElevenLabs' `output_format` and `voice_settings` through `.provider_option(...)`:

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

OpenAI and ElevenLabs return MP3 audio (`audio/mpeg`) by default. Gemini returns raw PCM audio that Laravel wraps into a standard WAV file (`audio/wav`) automatically so browsers and players can play it directly.

<a name="storing-audio"></a>
### Storing audio

Store generated audio on your application's [storage disks](filesystem.md) with `.store(...)` or `.store_as(...)`. Chain `.disk(...)` before awaiting to write to a named disk such as `public` or `s3`:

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
## Transcriptions

The `ai::transcribe` helper converts spoken audio into text using `openai`, `gemini`, `eleven`, or any `OpenAiCompatible` provider. For example, a podcast or meeting tool can accept an uploaded recording and transcribe it directly with `ai::transcribe` or by chaining `.to_transcription()` on an `UploadedFile` or `Attachment`:

```rust
use laravel::prelude::*;

let transcript = input.recording.to_transcription().await?;

// transcript.text -> "Welcome to episode twelve..."
```

Inspect `transcript.usage` for reported token counts and optional audio duration (`transcript.usage.audio_seconds`) alongside `transcript.provider` and `transcript.model`.

<a name="transcribing-audio"></a>
### Transcribing audio

Pass any `Attachment` or `&UploadedFile` to `ai::transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy:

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

Override the provider or model with `.provider(...)` and `.model(...)`, or pass `ai::failover(["openai", "gemini"])` to fall back automatically when a provider is unavailable.

<a name="speaker-diarization"></a>
### Speaker diarization

When an audio recording contains multiple voices, chain `.diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.segments` to read each `TranscriptionSegment`:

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

Gemini (`gemini-3.5-transcribe`) and ElevenLabs (`scribe_v2`) support speaker diarization on their default models. OpenAI's default `gpt-transcribe` model does not support diarization, so select `gpt-4o-transcribe-diarize` when diarizing with OpenAI:

```rust
let transcript = ai::transcribe(&input.recording)
    .diarize()
    .provider("openai")
    .model("gpt-4o-transcribe-diarize")
    .await?;
```

<a name="embeddings"></a>
## Embeddings

Vector embeddings turn text, images, audio, and documents into dense numeric arrays that capture semantic meaning, powering semantic search, recommendations, and retrieval-augmented generation (RAG). You can generate embeddings for a single input or thousands of chunks, cache them automatically, store them in PostgreSQL or MariaDB vector columns, and search them directly from your models or agents.

<a name="generating-embeddings"></a>
### Generating embeddings

When you need a single vector, call `ai::embed` and await it. The returned `EmbeddingResponse` holds the `embedding`, `usage`, `provider`, `model`, and `cached` flag, and you can store `response.embedding` directly in a [vector column](#querying-embeddings):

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

When `laravel::prelude::*` is in scope, you can also chain `.to_embedding()` directly on any string, `UploadedFile`, or `Attachment` as a convenient shortcut, with all the same builder methods available:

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
#### Embedding multiple inputs

When you are indexing multiple paragraphs or documents at once, pass any iterator of strings to `ai::embeddings`. Laravel sends them together and returns an `EmbeddingsResponse` whose `embeddings` field matches your input order:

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

With `laravel::prelude::*` in scope, you can also call `.to_embeddings()` directly on a slice, array, or `Vec` of strings.

<a name="document-and-query-hints"></a>
#### Document and query hints

When indexing articles for search, call `for_document` on the article and `for_query` on the search term. Models like Gemini and Amazon Nova use this hint to distinguish indexed content from search queries:

```rust
use laravel::ai;

let doc_embedding = ai::embed("Napa Valley has great wine.")
    .for_document()
    .await?;

let query_embedding = ai::embed("best wineries in Napa")
    .for_query()
    .await?;
```

If you're grouping articles by topic instead of searching them, you may tell Gemini how you plan to use the embeddings with `purpose`:

```rust
use laravel::ai::{self, EmbeddingPurpose};

let articles = ai::embeddings(["Growing wine grapes", "Choosing a vineyard"])
    .provider("gemini")
    .purpose(EmbeddingPurpose::Clustering)
    .await?;
```

<a name="per-request-embedding-options"></a>
#### Per-request providers and options

If your customers supply their own API keys, you may configure the provider for a single request. You may also set a timeout, HTTP headers, and provider options:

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
#### OpenAI-compatible endpoints

For OpenAI-compatible endpoints (such as LM Studio, vLLM, Mistral, or OpenRouter), configure an `embedding_model` on `OpenAiCompatible` in `src/app.rs`. If you leave `embedding_dimensions` unset and omit `.dimensions(..)`, Laravel omits the `dimensions` parameter so the endpoint uses the model's native dimensions:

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

> [!NOTE]
> Anthropic does not offer an embeddings endpoint, so `AI_EMBEDDINGS_PROVIDER` defaults to `laravel-cloud` even when `AI_PROVIDER` is `anthropic`. Set `AI_EMBEDDINGS_PROVIDER` to `laravel-cloud`, `openai`, `gemini`, `ollama`, or another embedding-capable provider in `.env`.

<a name="multimodal-embeddings"></a>
### Multimodal embeddings

Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings.

For example, you can embed a photo from storage as an [attachment](#attachments), store its vector in your database, and later search your photos using plain text:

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

You can also mix text and media files in a single batch by chaining `input` for each attachment. Laravel returns a separate vector for each item in the order you supplied it:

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

Gemini's `gemini-embedding-2` model also supports PDFs and can combine a photo and its caption into a single vector using `EmbeddingInput::multimodal`:

```rust
use laravel::ai::EmbeddingInput;

let joint = ai::embed(EmbeddingInput::multimodal(
    "A vineyard at sunset.",
    [Attachment::from_storage("vineyard.jpg")],
))
.provider("gemini")
.await?;
```

Local and stored files are read when the request runs, and their contents are hashed into the cache key when [embedding caching](#caching-embeddings) is enabled.

> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.

<a name="querying-embeddings"></a>
### Querying embeddings

You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you're using PostgreSQL, install `pgvector` on your server. Then, enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension.

The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default:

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

Declare the column as `laravel::db::Vector` on your [model](models.md):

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

When inserting a document with the [query builder](queries.md), pass its text to `db::vector`. Laravel generates the embedding before inserting the row. If you've already generated the embedding, you may pass `response.embedding` directly to `values!` instead:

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

When you pass a string to `similar_to` or `cosine_distance`, Laravel generates and caches the query embedding for you:

```rust
use crate::models::Document;

let documents = Document::query()
    .similar_to(Document::embedding, "best wineries in Napa Valley", 0.4)
    .limit(10)
    .get()
    .await?;
```

You may also pass an `Embedding`, `EmbeddingResponse`, `db::Vector`, or `&[f32]` to either method. To retrieve the distance alongside each title, use the query builder. Laravel embeds the search term only once, even though the query uses the distance three times:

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
### Similarity search tool

Because letting an agent search a database table by similarity is such a common need, Laravel includes a built-in `tools::similarity_search` tool so you don't have to write a custom querying tool yourself. Pass the model's vector column to `tools::similarity_search`, and the tool returns matching records to the agent with the vector column stripped. Use `query` to restrict which records the agent may read, such as limiting results to published articles:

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

If you'd like to choose which fields the agent receives, pass a closure to `tools::similarity_search_using`. For example, a tool that recommends articles may only need to return their titles:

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
### Caching embeddings

Repeatedly embedding identical queries or unchanged paragraphs wastes latency and API spend. You can enable global embedding caching through environment variables in `.env`:

```ini
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order.

You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on:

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
### Batching and streaming

When you are generating hundreds or thousands of embeddings at a time, such as backfilling a table in a [queued job](queues.md) or console command, Laravel automatically splits large batches to stay within each provider's per-request limit (96 inputs on Laravel Cloud, 100 on Gemini, and 2,048 on OpenAI). You can also chain `batch` and `concurrency` to send smaller chunks in parallel while keeping the returned vectors in your original order:

```rust
use laravel::ai;

let response = ai::embeddings(document_chunks)
    .batch(256)
    .concurrency(4)
    .await?;
```

Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.deduplicate(false)` if you want every element sent verbatim.

When indexing a large dataset, you can call `stream` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `EmbeddingBatch` includes the `offset` of its first input so you can match each vector back to its original model:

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

Because `Embedding`, `EmbeddingResponse`, and `EmbeddingsResponse` implement `Serialize` and `Deserialize`, you can also return embeddings directly from durable [workflow](workflows.md) steps so retries never re-bill completed embedding work.

<a name="classification"></a>
## Classification

When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly.

Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`).

<a name="yes-no-decisions"></a>
### Yes / no decisions

To ask a yes/no question about text, a file upload, or an attachment, call `ai::classify` with `.decide(...)`. Awaiting returns a `ClassificationResponse<BooleanAnswer>` that derefs directly to `BooleanAnswer`, giving you `probability`, `is_true()`, `is_false()`, `is_true_above(threshold)`, `is_false_above(threshold)`, and `is_confident(threshold)`:

```rust
use laravel::ai;

let spam = ai::classify(&comment.body)
    .decide("Is this comment spam?")
    .await?;

if spam.is_true_above(0.85) {
    // Hold the comment for moderation...
}
```

When `laravel::prelude::*` is in scope, you can also chain `.decide(...)` directly onto any string, `UploadedFile`, or `Attachment`. Awaiting returns a plain `bool` (using a `0.5` threshold by default), and you can tighten the threshold with `.threshold(...)`, clarify criteria with `.if_true(...)` and `.if_false(...)`, or call `.answer()` before awaiting to inspect the full `BooleanAnswer`:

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
### Choosing an option

To classify input into one of several categories, call `.choose(...)` on `ai::classify`. Awaiting returns a `ClassificationResponse<ChoiceAnswer<String>>` that derefs to `ChoiceAnswer<String>`, exposing the winning `choice`, its `probability`, `confidence`, `is_confident(threshold)`, and `probability_of(key)`:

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

When `laravel::prelude::*` is in scope, you can also chain `.decide(question, input)` directly onto an array, slice, or `Vec` of strings, `(key, description)` pairs, or `#[derive(ai::Choice)]` enums to get the winning item back directly:

```rust
use laravel::prelude::*;

let team = ["billing", "shipping", "technical"]
    .decide("Which team should handle this?", &ticket.body)
    .await?;
```

For models or custom structs, chain `.by(...)` to supply each item's label and optionally `.describe(...)` to give the model extra criteria. Awaiting returns a reference to the winning item in the slice:

```rust
use laravel::prelude::*;

let department = departments
    .decide("Which department should handle this?", &ticket.body)
    .by(|d| &d.name)
    .describe(|d| &d.description)
    .await?;
```

If you want to handle low-confidence results explicitly, chain `.threshold(...)` before awaiting. The return type becomes `Option<...>` and resolves to `None` when the winning option's probability falls below your threshold:

```rust
let team = ["billing", "shipping", "technical"]
    .decide("Which team should handle this?", &ticket.body)
    .threshold(0.8)
    .await?;

if let Some(team) = team {
    // Assign the ticket to the chosen team...
}
```

Call `.answer()` before awaiting any collection decision to inspect the full `ChoiceAnswer<String>` probability distribution instead.

<a name="rating-on-a-scale"></a>
### Rating on a scale

To score input along an ordered scale, call `.rate(...)` on `ai::classify` with either labeled levels or a count like `5usize` (which creates numbered levels `"1"` through `"5"`). Awaiting returns a `ClassificationResponse<ScoreAnswer>` that derefs to `ScoreAnswer`. The `score` field is a probability-weighted position along your ordered levels (so it may fall between two levels), `normalized()` scales it into `0.0..=1.0`, and `top_level()` / `top_label()` return the most probable level:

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
### Asking multiple questions

When you want to evaluate several criteria against the same input in one request, chain `.boolean`, `.choice`, and `.score` questions on `ai::classify`. All questions are evaluated together and returned in a `ClassificationResponse`, where `.boolean(key)`, `.choice(key)`, and `.score(key)` return the same `BooleanAnswer`, `ChoiceAnswer<String>`, and `ScoreAnswer` types shown above:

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

If your choice options don't need descriptions, pass option keys directly, and pass a count like `5usize` to `.score` to create numbered levels (`"1"` through `"5"`):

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

If you build questions dynamically from a database or configuration, pass any iterator of `(key, Question)` pairs to `.questions(...)` using `BooleanQuestion`, `ChoiceQuestion`, and `ScoreQuestion`.

<a name="typed-classification-structs"></a>
### Typed classification structs

When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Derive `ai::Choice` on an enum and `ai::Classify` on a struct so each field's doc comment (or `#[ask("...")]` attribute) becomes its question and the compiler checks every field and match arm:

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

Call `TicketTriage::classify(&ticket.body)` (or `ai::classify_as::<TicketTriage>(&ticket.body)`). The returned `ClassificationResponse<TicketTriage>` derefs to `TicketTriage` so you can match on the enum and inspect probabilities directly:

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

Enum variant names convert to `snake_case` wire keys (`TechnicalSupport` becomes `"technical_support"`), and `#[choice(rename = "...")]` overrides a variant's key. On `#[derive(Classify)]` structs, you can also use bare `Department` fields when you only need the winning variant, override a question's wire key with `#[classify(key = "...")]`, or supply explicit boolean criteria with `#[classify(true_description = "...", false_description = "...")]`.

To ask a single choice question against a `#[derive(Choice)]` enum without defining a wrapper struct, call `Department::decide`:

```rust
let department = Department::decide(
    "Which department should handle this?",
    &ticket.body,
)
.await?;
```

Chain `.threshold(0.8)` on `Department::decide(...)` to return `Option<Department>`, or call `.answer()` (or `ai::classify(&ticket.body).choose_enum::<Department>(...)`) to inspect the full `ChoiceAnswer<Department>`.

<a name="multimodal-and-structured-inputs"></a>
### Multimodal and structured inputs

Classification models can evaluate structured JSON records and media attachments alongside plain text. Pass a `serde_json::Value` to `ai::classify`, or chain `.context(&value)` to attach any `Serialize` struct to a text input, and chain `.attach(...)` to include images or documents:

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

Cloudflare Clef 2 and TypeSafe Jev accept up to 32 image attachments per request. Clef 2 accepts PNG, JPEG, and WebP images and needs text or structured data alongside them. Google Gemini's decision models accept images, audio, video, and PDF attachments.

<a name="classification-providers-and-failover"></a>
### Classification providers and failover

Override the provider or model on any classification call with `.provider(...)` and `.model(...)`, or pass `ai::failover([...])` to fall back automatically when a provider is rate-limited or unavailable:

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
## Events and tracing

Laravel dispatches typed [events](events.md) in `laravel::ai::events` across every AI call so you can log usage, bill tokens, or alert on failovers without adding middleware to every call:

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

Every run also emits `tracing` spans (`ai.prompt`, `ai.step`, `ai.tool`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify`) tagged with OpenTelemetry semantic attributes (`gen_ai.agent.name`, `gen_ai.system`, `gen_ai.request.model`, `gen_ai.tool.name`, and `gen_ai.embeddings.dimension.count`). To export them, check out the [tracing guide](tracing.md).

<a name="testing"></a>
## Testing

<a name="testing-agents"></a>
### Testing agents

Call `MyAgent::fake()` in your tests to replace real provider calls for that agent with deterministic replies and inspect what your application prompted. Multiple typed agent fakes can be active in the same test, and each stays active until its guard drops.

For straightforward prompts, chain `.reply(...)` with a fixed reply (either a string or the agent's structured `Output` type), or `.reply_with(...)` to compute a reply dynamically from the incoming prompt:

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

Calling `.prevent_stray_prompts()` fails any prompt that does not have a scripted reply, ensuring your test suite never accidentally reaches a live AI provider. You can also assert that an agent was never invoked with `fake.assert_not_prompted()`.

To compute a reply dynamically based on what your application sent, pass a closure to `.reply_with(...)`:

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
#### Scripting multi-step tool runs

When an agent uses tools, a single prompt spans multiple steps: on the first step the model asks to call a tool, Laravel executes your real `#[ai::tool]` function and feeds its result back, and on the next step the model produces its final answer.

Use `.script([...])` with `Reply` builders to script each step in order:

- `Reply::call(tool_name, arguments)` makes the fake request a single tool call on that step, causing Laravel to run your actual tool function with those JSON arguments.
- `Reply::calls(vec![(name, args), ...])` requests multiple parallel tool calls in a single step.
- `Reply::text("...")` returns a final plain-text reply and finishes the loop.
- `Reply::output(value)` returns a serialized [structured output](#structured-output) value and finishes the loop.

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

For an agent with structured output, end the script with `Reply::output(...)`:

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
#### Faking all agents

When a test needs a single fake covering multiple agents (or one-off `ai::prompt` calls), call `ai::fake()` and pass each agent's type to `.reply::<MyAgent>(...)`, `.script::<MyAgent>([...])`, and `.assert_prompted::<MyAgent>(...)`:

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

You can also assert that no agent was prompted at all with `fake.assert_nothing_prompted()`.

<a name="testing-images"></a>
### Testing images

Call `ai::fake_images()` to intercept `ai::image` calls in your tests. By default, every call returns a valid 1x1 PNG image so handlers that store or forward the bytes continue to work without hitting a live provider:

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

The closure passed to `assert_generated` receives a `&RecordedImage`, exposing `prompt`, `size`, `quality`, `attachments`, `mask`, `provider`, and `model`, along with `contains(...)`, `is_square()`, `is_landscape()`, and `is_portrait()`.

When a test needs specific image bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_images(...)`, or `.reply_with(...)`, and chain `.prevent_stray_images()`:

```rust
let fake = ai::fake_images()
    .reply(b"fake-png-bytes")
    .prevent_stray_images();
```

You can also assert that no images were generated with `fake.assert_nothing_generated()`.

<a name="testing-audio"></a>
### Testing audio

Call `ai::fake_audio()` to intercept `ai::audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider:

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

The closure passed to `assert_generated` receives a `&RecordedAudio`, exposing `text`, `voice`, `instructions`, `provider`, and `model`, along with `contains(...)`, `is_female()`, and `is_male()`.

When a test needs specific audio bytes or wants to reject unexpected calls, queue replies with `.reply(...)`, `.reply_with_mime(...)`, or `.reply_with(...)`, and chain `.prevent_stray_audio()`:

```rust
let fake = ai::fake_audio()
    .reply(b"fake-mp3-bytes")
    .prevent_stray_audio();
```

You can also assert that no audio was generated with `fake.assert_nothing_generated()`, or check that no call matched a predicate with `fake.assert_not_generated(...)`.

<a name="testing-transcriptions"></a>
### Testing transcriptions

Call `ai::fake_transcriptions()` to intercept `ai::transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider:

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

The closure passed to `assert_generated` receives a `&RecordedTranscription`, exposing `audio`, `language`, `diarized` (or `is_diarized()`), `provider`, and `model`.

When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.reply(...)`, `.reply_segments(...)`, or `.reply_with(...)`, and chain `.prevent_stray_transcriptions()`:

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

You can also assert that no transcriptions ran with `fake.assert_nothing_generated()`, or verify no call matched a condition with `fake.assert_not_generated(...)`.

<a name="testing-embeddings"></a>
### Testing embeddings

Call `ai::fake_embeddings()` to intercept `ai::embed`, `ai::embeddings`, and `similar_to` calls in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache until the guard drops, so your tests never reach a live provider:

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

The closure passed to `assert_generated` receives a `&RecordedEmbedding`, exposing `inputs`, `dimensions`, `purpose`, `provider`, and `model`, along with `contains(...)` and `texts()`. You can also assert that no embeddings were generated at all with `fake.assert_nothing_generated()`.

<a name="testing-classification"></a>
### Testing classification

Call `ai::fake_classification()` to intercept classification calls in your tests. For single-question calls (`.decide`, `.choose`, `.choose_enum`, and collection or enum decisions), pass a `bool`, an `f64` probability, a choice key (`"shipping"` or `("shipping", 0.4)`), or a `#[derive(ai::Choice)]` enum variant directly to `.reply(...)`:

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

You may also compute single-question replies dynamically in `.reply_with(...)`, returning any of those same shorthand values:

```rust
let fake = ai::fake_classification()
    .reply_with(|req| req.contains("Free crypto"));
```

The closure passed to `assert_classified` receives a `&RecordedClassification`, exposing `input`, `questions`, `provider`, and `model`, along with `contains(...)`, `has_question(...)`, and `question(...)`.

When a call asks multiple questions (or uses a `#[derive(Classify)]` struct), chain `.boolean(...)`, `.choice(...)`, and `.score(...)` on `ClassificationReply`, compute replies dynamically with `.reply_with(...)`, and reject unexpected calls with `.prevent_stray_classifications()`:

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

Without scripted replies, the fake returns neutral defaults matching each question's type, and you can assert that no classification calls ran with `fake.assert_nothing_classified()`.
