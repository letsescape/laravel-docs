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
## Introduction

The `go.laravel.com/ai` package provides a unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Google Gemini, ElevenLabs, xAI, TypeSafe, Ollama, and Laravel Cloud. With the AI SDK, you can build multi-step agents with tools and structured output, stream responses to browsers, generate and edit images, synthesize and transcribe audio, create vector embeddings, and classify content through one consistent interface.

For a quick one-off request, call `ai.Prompt` with a prompt string and run it against a `context.Context` (such as a `*web.Request`, job context, or command context):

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

When an AI feature grows beyond a single prompt, define a reusable agent value with `ai.Agent`, attach tools, require structured output with `.Output[T]()`, stream tokens directly to browsers, or persist multi-turn conversations in your database. Reusable agents and tools typically live in an `agents/` package alongside your `handlers/` and `models/` packages.

<a name="configuration"></a>
## Configuration

Laravel configures the built-in AI providers from environment variables when your application boots. Set `AI_PROVIDER` to choose the default text provider (`laravel-cloud`, `anthropic`, `openai`, `gemini`, `xai`, `ollama`, or a custom name you register in configuration). You may also choose separate default providers for embeddings (`AI_EMBEDDINGS_PROVIDER`), classification (`AI_CLASSIFICATION_PROVIDER`), image generation (`AI_IMAGES_PROVIDER`), audio generation (`AI_AUDIO_PROVIDER`), and transcription (`AI_TRANSCRIPTION_PROVIDER`):

```env
AI_PROVIDER=laravel-cloud
AI_EMBEDDINGS_PROVIDER=laravel-cloud
AI_CLASSIFICATION_PROVIDER=laravel-cloud
AI_IMAGES_PROVIDER=gemini
AI_AUDIO_PROVIDER=openai
AI_TRANSCRIPTION_PROVIDER=openai
```

If `AI_PROVIDER` is unset, Laravel defaults to `laravel-cloud` for text, embeddings, and classification, `gemini` for images (`AI_IMAGES_PROVIDER`), and `openai` for audio and transcriptions. Every provider's configuration is also available in Go on `config.AI` inside `config.Config`.

<a name="laravel-cloud"></a>
### Laravel Cloud

The [Laravel Cloud Model Gateway](https://laravel.com/cloud/docs/model-gateway) lets your application call models across providers through a single managed gateway on [Laravel Cloud](https://laravel.com/cloud):

- **One API key across providers.** Access models from Anthropic, OpenAI, Google, Amazon, and Cloudflare without managing separate accounts, keys, or billing cycles.
- **Unified balance and spending caps.** Draw from a single credit balance and set per-key monthly spending limits to prevent runaway AI or agent costs.
- **Automatic environment wiring.** Attaching the Model Gateway resource to an environment on Laravel Cloud injects `LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY` automatically, with usage tracking in the Cloud dashboard.

Because `laravel-cloud` is the default provider for text, embeddings, and classification, local development only needs a gateway key. Mint one from the Cloud dashboard or with the Cloud CLI and add it to `.env`:

```env
LARAVEL_CLOUD_MODEL_GATEWAY_API_KEY=your-gateway-key
```

Model IDs use a `provider/model` format, such as `anthropic/claude-sonnet-5-5` or `openai/gpt-6.2-sol`. Laravel routes Claude models through the gateway's Anthropic Messages endpoint and other text models through stateless Open Responses automatically.

Requests go to `https://gateway.laravel.cloud` by default (`LARAVEL_CLOUD_MODEL_GATEWAY_URL`). You may override the default and tier models with `LARAVEL_CLOUD_MODEL`, `LARAVEL_CLOUD_CHEAPEST_MODEL`, `LARAVEL_CLOUD_SMARTEST_MODEL`, `LARAVEL_CLOUD_EMBEDDING_MODEL` (defaults to `amazon/nova-2-multimodal-embeddings`), `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS`, and `LARAVEL_CLOUD_CLASSIFICATION_MODEL` (defaults to `cloudflare/clef-2`).

> [!NOTE]
> The Laravel Cloud Model Gateway does not fetch remote file URLs. Attach inline bytes, local files, storage paths, or uploads instead of `ai.FromURL`.

<a name="anthropic"></a>
### Anthropic

To use Anthropic's Messages API, set `ANTHROPIC_API_KEY` and switch `AI_PROVIDER` to `anthropic` in your `.env` file:

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-5-5
```

Optional overrides include `ANTHROPIC_URL` (defaults to `https://api.anthropic.com`), `ANTHROPIC_VERSION` (defaults to `2023-06-01`), `ANTHROPIC_CHEAPEST_MODEL`, and `ANTHROPIC_SMARTEST_MODEL`.

<a name="openai"></a>
### OpenAI

Set `OPENAI_API_KEY` to call OpenAI's Responses, Embeddings, Images, Audio, and Transcriptions APIs:

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.2-sol
```

Optional overrides include `OPENAI_URL` (defaults to `https://api.openai.com/v1`), `OPENAI_ORGANIZATION`, `OPENAI_PROJECT`, `OPENAI_CHEAPEST_MODEL`, `OPENAI_SMARTEST_MODEL`, `OPENAI_EMBEDDING_MODEL` (defaults to `text-embedding-3-small`), `OPENAI_EMBEDDING_DIMENSIONS`, `OPENAI_IMAGE_MODEL`, `OPENAI_AUDIO_MODEL`, and `OPENAI_TRANSCRIPTION_MODEL`.

<a name="gemini"></a>
### Gemini

Set `GEMINI_API_KEY` to call Google's Gemini APIs for text, embeddings, classification, images, speech, and transcription:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-4-hydrogen
```

Optional overrides include `GEMINI_URL` (defaults to `https://generativelanguage.googleapis.com`), `GEMINI_CHEAPEST_MODEL`, `GEMINI_SMARTEST_MODEL`, `GEMINI_EMBEDDING_MODEL` (defaults to `gemini-embedding-2`), `GEMINI_EMBEDDING_DIMENSIONS`, `GEMINI_CLASSIFICATION_MODEL` (defaults to `gemini-decision-2`), `GEMINI_IMAGE_MODEL`, `GEMINI_AUDIO_MODEL`, and `GEMINI_TRANSCRIPTION_MODEL`.

<a name="elevenlabs"></a>
### ElevenLabs

To configure ElevenLabs for speech generation or transcription, set `ELEVENLABS_API_KEY` and point `AI_AUDIO_PROVIDER` or `AI_TRANSCRIPTION_PROVIDER` at `eleven`:

```env
AI_AUDIO_PROVIDER=eleven
AI_TRANSCRIPTION_PROVIDER=eleven
ELEVENLABS_API_KEY=your-api-key
```

Laravel's default ElevenLabs voices require a paid plan. If you're on the free plan, pass the ID of a voice your account can use to `.Voice(...)`.

You may override the default models with `ELEVENLABS_AUDIO_MODEL` (defaults to `eleven_multilingual_v2`) and `ELEVENLABS_TRANSCRIPTION_MODEL` (defaults to `scribe_v2`), or set `ELEVENLABS_URL` to target a custom base URL. ElevenLabs supports audio generation and transcription only.

<a name="xai"></a>
### xAI

To generate text or images with xAI's Grok models, set `XAI_API_KEY` and point `AI_PROVIDER` or `AI_IMAGES_PROVIDER` at `xai`:

```env
AI_PROVIDER=xai
AI_IMAGES_PROVIDER=xai
XAI_API_KEY=xai-...
```

Optional overrides include `XAI_URL` (defaults to `https://api.x.ai/v1`), `XAI_MODEL`, `XAI_CHEAPEST_MODEL`, `XAI_SMARTEST_MODEL`, and `XAI_IMAGE_MODEL` (defaults to `grok-imagine-image-2.0`).

<a name="typesafe"></a>
### TypeSafe

To call TypeSafe's Jev classification models directly, set `TYPESAFE_API_KEY` and switch `AI_CLASSIFICATION_PROVIDER` to `typesafe`:

```env
AI_CLASSIFICATION_PROVIDER=typesafe
TYPESAFE_API_KEY=your-api-key
TYPESAFE_CLASSIFICATION_MODEL=jev-1.14.0
```

You may set `TYPESAFE_URL` to target a custom base URL. TypeSafe is a classification provider and does not support text generation or embeddings.

<a name="ollama"></a>
### Ollama

Point `AI_PROVIDER=ollama` at a local Ollama server to run models on your own machine without an API key:

```env
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/v1
OLLAMA_MODEL=llama3.2
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```

You may also configure `OLLAMA_API_KEY`, `OLLAMA_CHEAPEST_MODEL`, and `OLLAMA_SMARTEST_MODEL`.

<a name="default-models"></a>
### Default models

Rather than hardcoding model identifiers across your codebase, pass one of three portable model tiers to `.Model(...)`: `ai.Cheapest`, `ai.Balanced`, or `ai.Smartest`. When you omit `.Model(...)`, Laravel uses the provider's balanced default.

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

Providers that support [embeddings](#embeddings) define a default embedding model:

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

When you need a concrete model identifier instead of a tier, pass `ai.ModelID`:

```go
res, err := ai.Prompt("Draft a changelog entry.").
	Provider(ai.Provider("laravel-cloud")).
	Model(ai.ModelID("openai/gpt-6.2-sol")).
	Run(r)
```

<a name="providers-and-failover"></a>
### Providers and failover

Pass `ai.Provider(name)` to override the default provider for a single prompt or agent. When uptime matters, call `.Failover(...)` with an ordered list of providers:

```go
res, err := ai.Prompt("Summarize the incident timeline.").
	Failover(
		ai.Provider("anthropic").WithModel(ai.Balanced),
		ai.Provider("openai").WithModel(ai.Balanced),
		ai.Provider("gemini").WithModel(ai.Balanced),
	).
	Run(r)
```

Laravel tries each provider in order when an attempt fails with a rate limit (`*ai.RateLimitedError`), overload (`*ai.OverloadedError`), exhausted credits (`*ai.InsufficientCreditsError`), timeout, or `5xx` server error. Client errors (`4xx` validation or bad credentials) fail immediately without trying fallback providers.

> [!NOTE]
> Once any local tool has executed during a multi-step turn, or once a stream has emitted chunks to the client, Laravel stops failing over to a different provider so side effects and partial output stay consistent.

<a name="runtime-providers-and-user-keys"></a>
### Runtime providers and user keys

If your application lets tenants bring their own API keys (BYOK) or routes requests to per-user endpoints, build a provider target at runtime instead of reading from environment variables:

```go
res, err := ai.Prompt("Analyze these quarterly numbers.").
	Provider(ai.OpenAI(tenant.OpenAIKey).WithModel(ai.Smartest)).
	Run(r)
```

Laravel provides runtime constructors for every built-in provider:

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

Each runtime target supports `.WithModel(model)`, `.BaseURL(url)`, `.Header(key, value)`, and `.Option(key, value)`, and you can mix runtime targets inside `ai.Failover(...)`.

<a name="custom-providers"></a>
### Custom providers

To integrate a proprietary gateway or a model vendor that is not built in, implement `ai.TextProvider` and register it in `laravel.Options.AIProviders` (or from a package through `Registrar.AIProvider`):

```go
// bootstrap/app.go
laravel.Options{
	AIProviders: map[string]ai.TextProvider{
		"bedrock": bedrock.New(cfg),
	},
}
```

Once registered, select it with `AI_PROVIDER=bedrock` or `ai.Provider("bedrock")`. If your provider needs per-request runtime configuration, register a factory in `Options.AIDrivers` (or `Registrar.AIDriver`) and select it with `ai.Driver("bedrock", map[string]any{"region": tenant.Region})`.

For one-off inline providers, wrap any `ai.TextProvider` with `ai.Custom(provider)`, or wrap any `ai.EmbeddingProvider`, `ai.ClassificationProvider`, `ai.ImageProvider`, `ai.AudioProvider`, or `ai.TranscriptionProvider` with `ai.CustomService(name, provider)`.

<a name="prompts"></a>
## Prompts

For standalone tasks that do not need a reusable agent definition, build a request with `ai.Prompt` and finish it with `.Run(ctx)` or `.Stream(ctx)`:

```go
res, err := ai.Prompt("Rewrite this paragraph in plain English: " + draft).
	Instructions("Preserve technical accuracy while cutting jargon.").
	Run(r)
```

Every builder method on `ai.Pending[T]` returns a new immutable copy, so you can share a configured base prompt across calls without mutating it.

<a name="prompt-options"></a>
### Prompt options

Tune sampling, budgets, reasoning effort, HTTP headers, timeouts, and provider-specific parameters directly on the prompt or agent:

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

You may also set `.Temperature(0.2)` and `.TopP(0.9)` for providers and models that support sampling controls. Models that forbid custom sampling parameters (such as Claude 5.x, GPT-6.x, and reasoning modes) automatically ignore those fields so shared agents and failover chains stay portable. On Gemini, thinking tokens count against `MaxOutputTokens`, so give reasoning prompts enough budget for both thinking and the final answer.

To supply an explicit multi-turn message history without using the database conversation store, call `.Messages(...)` with `ai.SystemMessage`, `ai.UserMessage`, and `ai.AssistantMessage`:

```go
res, err := ai.Prompt("What else should I pack?").
	Messages(
		ai.UserMessage("I am flying to Tokyo in November."),
		ai.AssistantMessage("Pack layers and a compact umbrella."),
	).
	Run(r)
```

<a name="attachments"></a>
### Attachments

To send images, PDFs, audio clips, or other documents alongside a prompt, pass an attachment to `.Attach(...)`.

Use `ai.FromBytes` when you already have the file's contents in memory, or `ai.FromURL` to reference a remote image or document by URL:

```go
res, err := ai.Prompt("Extract the invoice total from this PDF.").
	Attach(ai.FromBytes(pdfBytes, "application/pdf")).
	Run(ctx)

description, err := ai.Prompt("Describe what is shown in this screenshot.").
	Attach(ai.FromURL("https://example.com/screen.png", "image/png")).
	Run(ctx)
```

To attach a file from your default [storage disk](filesystem.md), a named storage disk, or a local path relative to your application's base path, use `ai.FromStorage`, `ai.FromDisk`, or `ai.FromPath`. Each infers the MIME type and filename from the path and reads the file lazily when the prompt runs:

```go
res, err := ai.Prompt("Summarize the line items on this invoice.").
	Attach(ai.FromStorage("invoices/2026-04.pdf")).
	Run(ctx)

report := ai.FromDisk("s3", "reports/q1.pdf")
terms := ai.FromPath("resources/terms.pdf")
```

To attach a `*web.Upload` from a multipart form request, wrap it with `ai.FromUpload`:

```go
res, err := ai.Prompt("List every line item and the total.").
	Attach(ai.FromUpload(in.Receipt)).
	Run(r)
```

When you need to customize the display filename or override the inferred MIME type on any attachment, chain `.Name(...)` and `.ContentType(...)`:

```go
invoice := ai.FromStorage("exports/42.bin").
	Name("invoice-42.pdf").
	ContentType("application/pdf")
```

<a name="agents"></a>
## Agents

While one-off prompts are great for quick generations, most AI features outgrow a single prompt call. When you want to package reusable instructions, tools, model configuration, middleware, or structured output so they can be shared across handlers, jobs, commands, and workflows, define a reusable agent value with `ai.Agent`. Think of an agent as a focused assistant (such as a support coach, billing specialist, or documentation helper) that you configure once and invoke wherever your application needs it.

<a name="defining-agents"></a>
### Defining agents

By convention, place your agents in an `agents/` package alongside your `handlers/` and `models/` packages, keeping tools next to the agent that uses them or in a shared `tools/` package.

Create a named agent with `ai.Agent(name)`. Because `ai.Definition[T]` is immutable, you can define agents as package-level values or return them from ordinary Go functions that accept domain inputs:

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
### Invoking agents

Call `.Prompt(text)` on an agent definition to create a per-turn `ai.Pending[T]`, override any per-request options or include [attachments](#attachments) if needed, and call `.Run(ctx)`:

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
#### Inspecting the response

`Run(ctx)` returns a typed `*ai.Response[T]`. For text agents, both `res.Output` and `res.Text` hold the final text response; for structured agents, `res.Output` holds the validated Go struct while `res.Text` holds the raw JSON text.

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
#### Token usage and steps

Every response aggregates token counts across all steps in `res.Usage`. `InputTokens` holds the total prompt tokens sent to the model (including cached reads and cache writes), `OutputTokens` holds the total completion tokens generated (including reasoning tokens), and `TotalTokens()` returns their sum:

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

When a provider reports [prompt caching](#prompt-caching) or reasoning usage, `CacheReadTokens`, `CacheWriteTokens`, and `ReasoningTokens` hold those counts. Call `UncachedInputTokens()` when you need the number of input tokens that were neither read from nor written to cache:

```go
cached := res.Usage.CacheReadTokens
uncached := res.Usage.UncachedInputTokens()
```

Some providers also report details that affect what a request costs but aren't token counts, such as Anthropic's `speed` and web search count. Each step's `RawUsage` holds the provider's own `usage` object as raw JSON, so you can decode any field the provider sends:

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

`RawUsage` is `nil` when the provider reports no usage, and the keys inside it differ between providers.

`res.Steps` records every completed model turn in order, while `res.StoppedBy` tells you why the loop ended (for example, `ai.StoppedNatural`, `ai.StoppedMaxSteps`, or `ai.StoppedAwaitingApproval`).

<a name="returning-responses-from-handlers"></a>
#### Returning responses from handlers

You can format and return `res.Output` or `res.Text` in any response your handler needs (such as `web.JSON`, `web.Text`, or an Inertia page). When you want a ready-made JSON response, call `res.Response()` to turn any `*ai.Response[T]` directly into a `*web.Response`.

If the turn paused for human tool approval, `res.Response()` automatically returns the `awaiting_approval` payload with `pending_approvals` and `approval_token`:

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

Calling `Run(r)` waits for the full generation to finish before sending a single HTTP response. To stream tokens to the browser as they arrive, call `.Stream(r)` instead as shown in [HTTP streams](#http-streams).

<a name="prompt-caching"></a>
### Prompt caching

When an agent sends long instructions or many tool definitions on every turn, enable prompt caching on the agent definition or on a single call to mark those blocks for provider-side caching:

```go
var DocsAgent = ai.Agent("docs").
	Model(ai.ModelID("anthropic/claude-sonnet-5-5")).
	Instructions(referenceMarkdown).
	Tools(SearchDocs).
	CacheInstructions(true).
	CacheToolDefinitions(true)
```

Anthropic (directly and through Laravel Cloud Claude models) translates these flags into ephemeral `cache_control` breakpoints, and `res.Usage` reports `CacheWriteTokens` and `CacheReadTokens` when the provider returns them.

<a name="streaming"></a>
## Streaming

Long answers feel much faster when users see tokens as the model generates them. Call `.Stream(ctx)` instead of `.Run(ctx)` to get a lazy `*ai.Stream[T]`. No network request starts until you begin reading events or return the stream from a handler.

<a name="http-streams"></a>
### HTTP streams

Return `stream.Response()` from a handler to stream server-sent events to the browser:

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

By default, Laravel emits named SSE events (`stream_start`, `text_delta`, `tool_call`, `tool_progress`, `tool_result`, `step_finish`, `stream_end`) with JSON payloads:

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

To integrate with an existing frontend chat library without writing a custom SSE parser, switch the wire format to the [Vercel AI SDK stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) with `.Vercel()` (compatible with `useChat` and `useCompletion`) or the [Agent User Interaction (AG-UI) protocol](https://docs.ag-ui.com) with `.AGUI()` (compatible with AG-UI clients like CopilotKit):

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

Some AG-UI clients, such as [TanStack AI](https://tanstack.com/ai), choose their own `threadId` and `runId`, send them with each request, and expect to see them again in the response. By default, Laravel reports the [conversation's](#storing-conversations) ID as the `threadId` and generates a new `runId` for each prompt. To report the client's IDs instead, pass them to `ThreadID` and `RunID` before you call `AGUI`:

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

When a browser disconnects mid-stream, Laravel cancels the upstream provider request immediately so you stop paying for unused tokens. Attach `.OnFinish(...)` to run side effects such as billing once the stream completes, `.OnError(...)` to record the error when the stream fails, such as when the provider is overloaded partway through, and `.OnAbort(...)` to detect early disconnects. `OnAbort` receives a non-canceled copy of the application context so logging and database writes still succeed:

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
### Consuming streams in Go

Inside commands, jobs, or services, range over `stream.Events()` for every event or `stream.Text()` for text deltas only. Breaking out of the loop cancels the provider request and stops any further tool execution:

```go
stream := agents.SupportCoach.Prompt("Explain Go context cancellation.").Stream(ctx)

for delta, err := range stream.Text() {
	if err != nil {
		return err
	}
	fmt.Print(delta)
}
```

To inspect tool calls, progress updates, and the final typed `*ai.Response[T]` together, iterate `stream.Events()`:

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

A stream yields the following `ai.StreamEventKind` values:

- **Lifecycle**: `StreamEventStart`, `StreamEventStepStart`, `StreamEventStepFinish`, `StreamEventFinish`
- **Text**: `StreamEventTextStart`, `StreamEventTextDelta`, `StreamEventTextEnd`
- **Reasoning**: `StreamEventReasoningStart`, `StreamEventReasoningDelta`, `StreamEventReasoningEnd`
- **Tools**: `StreamEventToolInputDelta`, `StreamEventToolInputError`, `StreamEventToolCall`, `StreamEventToolProgress`, `StreamEventToolResult`, `StreamEventApprovalRequest`
- **Provider metadata**: `StreamEventCitation`

If you only need the final response after draining the stream, call `res, err := stream.Finish()`.

<a name="broadcasting-streams"></a>
### Broadcasting streams

When an agent runs inside a background job and pushes live updates to connected browsers over WebSockets, call `stream.Broadcast(ctx, channels...)`. Laravel broadcasts each event as `ai.<event_name>` (such as `ai.text_delta`, `ai.tool_call`, and `ai.stream_end`) and returns the final `*ai.Response[T]`:

```go
ch := broadcast.Private("chats." + chatID)

res, err := agents.SupportCoach.Prompt(message).
	Stream(ctx).
	Broadcast(ctx, ch)
```

To learn more about channels and WebSockets, check out the [Broadcasting](broadcasting.md) guide.

<a name="storing-conversations"></a>
## Storing conversations

By default, agent calls are stateless and don't write anything to your database. To persist multi-turn chat history across HTTP requests, register Laravel's `ai.CreateTables` migration to create the `agent_conversations` and `agent_conversation_messages` tables:

```go
// database/migrations/migrations.go
var All = []db.Migration{
	{Name: "2026_01_01_000000_create_ai_tables", Run: ai.CreateTables},
}
```

Next, scope the first turn to an owner with `.ForUser(...)` and pass the returned `ConversationID` to `.Continue(conversationID, owner)` on every follow-up turn:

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

In a single chat endpoint where the client may omit `conversation_id` on the first message and send it on follow-up turns, use `.Conversation(id, owner)` instead of branching between `ForUser` and `Continue`:

```go
res, err := agents.SupportCoach.Prompt(in.Message).
	Conversation(in.ConversationID, ai.OwnerFromContext(r)).
	Run(r)
```

When you pass an `ai.Owner` (`ai.OwnerFromContext(r)`, `ai.OwnerFor(user.ID)`, or `ai.OwnerForUser(user)`), Laravel enforces ownership on every read, continuation, and deletion. If another user passes someone else's `ConversationID`, Laravel returns `*ai.ConversationNotFoundError`, which `web.Fail` renders as a `404 Not Found` response without leaking whether the conversation exists.

Laravel saves each message as soon as its step finishes rather than waiting until the entire turn completes. If a multi-step run fails partway through or the client disconnects, the user's prompt and any completed tool calls remain in the database.

<a name="managing-conversations"></a>
### Managing conversations

Use `ai.Conversations()` to list, inspect, or delete stored conversations from your handlers or jobs. For example, to render a user's conversation sidebar or load the history of an open chat:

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

The `owner` argument on `Find`, `Messages`, `RecentMessages`, and `Delete` is optional. Passing an `ai.Owner` enforces ownership and returns `*ai.ConversationNotFoundError` (`404 Not Found`) if another user owns the conversation; omitting it lets admin tools or background jobs look up or delete a conversation by ID alone.

<a name="attachments-in-stored-conversations"></a>
### Attachments in stored conversations

When a message has [attachments](#attachments) from a storage disk or a local path, Laravel stores a reference to each file and reads it again on later turns, so keep the files for as long as the conversation may continue. If a file has been deleted, Laravel tells the model that the attachment is no longer available and continues the conversation. Uploaded files are saved in the database with the message, so for large uploads, [store the file](filesystem.md) first and attach it with `ai.FromStorage`.

<a name="limiting-loaded-messages"></a>
### Limiting loaded messages

When resuming a conversation, Laravel loads the most recent 100 messages by default (`ai.DefaultMaxConversationMessages`) and trims any leading orphaned tool-result message if the cutoff splits a tool call pair. To change that window, call `.MaxConversationMessages(...)` on an agent definition or a single turn:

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
### Pruning old conversations

Call `ai.PruneConversations(ctx, olderThan)` from a scheduled task to remove inactive conversations and their messages:

```go
// Delete conversations untouched for more than 30 days...
deleted, err := ai.PruneConversations(ctx, 30*24*time.Hour)
```

<a name="attaching-metadata"></a>
### Attaching metadata

Call `.Meta(key, value)` to store custom JSON metadata (such as a tenant ID or request source) alongside the persisted message rows for that turn:

```go
res, err := agents.SupportCoach.Prompt(question).
	ForUser(ai.OwnerFromContext(r)).
	Meta("tenant_id", tenant.ID).
	Run(r)
```

<a name="database-tables"></a>
### Database tables

The `ai.CreateTables` migration creates two tables that you can also query directly (for example, to render a user's conversation sidebar, inspect token usage, or find turns awaiting approval).

**`agent_conversations`** (indexed on `(user_id, updated_at)` and `(updated_at)`):

| Column | Description |
| --- | --- |
| `id` | UUIDv7 string primary key |
| `user_id` | Nullable owner ID string |
| `agent` | Name of the agent that owns the conversation |
| `title` | Title derived from the opening prompt or `.ConversationTitle(...)` |
| `pending_state` | Nullable JSON state for turns paused awaiting tool approval |
| `created_at`, `updated_at` | Timestamps |

**`agent_conversation_messages`** (indexed on `(conversation_id, created_at)` and `(user_id)`):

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

<a name="structured-output"></a>
## Structured output

When your application needs typed data instead of prose, call `.Output[T]()` on an agent definition or prompt. Laravel derives a JSON Schema from `T`'s struct tags and sends it to the provider. Laravel validates the JSON response against the schema before decoding it into `res.Output`:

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

Calling `.Output[T]()` preserves any tools, instructions, middleware, and provider settings already attached to the agent or prompt. You may also create a typed agent directly with `ai.AgentOf[TicketTriage]("ticket-triager")`.

<a name="ad-hoc-structured-output"></a>
### Ad-hoc structured output

For one-off extractions, chain `.Output[T]()` on `ai.Prompt` or start directly with `ai.Structured[T]`:

```go
res, err := ai.Structured[TicketTriage]("Classify: " + ticket.Body).
	Model(ai.Cheapest).
	Run(r)
```

<a name="enums-and-field-descriptions"></a>
### Enums and field descriptions

Guide the model and tighten validation with standard `json`, `description`, and `ai` struct tags:

- `description:"..."` adds a JSON Schema description for the field.
- `ai:"enum=a|b|c"` restricts a string field to an explicit list of values.
- `ai:"min=N,max=N"` enforces numeric bounds (or minimum/maximum length on strings and slices).
- `ai:"min_len=N,max_len=N"` enforces rune counts on strings or element counts on slices.
- `ai:"pattern=REGEX"` validates a string against a Go regular expression.
- `ai:"required"` or `ai:"optional"` overrides whether a field is required (pointer fields and `omitempty`/`omitzero` fields default to optional).

For schemas that cannot be expressed with struct tags, implement `ai.SchemaProvider` (`Schema() ai.Schema`) on your type.

<a name="validating-model-output"></a>
### Validating model output

Laravel validates the model's raw JSON against your schema constraints before decoding into Go. If the first response violates a constraint or contains invalid JSON, Laravel automatically runs one repair retry that feeds the validation error back to the model. If the repaired response still fails validation, `Run` returns `*ai.InvalidOutputError`.

<a name="tools"></a>
## Tools

Tools let an agent look up live database rows, call internal services, or take actions on behalf of the user. When a model requests a tool call, Laravel validates the arguments, runs your Go handler, feeds the JSON result back to the model, and continues the loop until the model produces a final answer or hits a stop condition.

<a name="defining-tools"></a>
### Defining tools

Build a typed tool with `ai.Function[In, Out]`. Laravel derives the tool's input JSON Schema from `In`, validates incoming arguments against it, and marshals `Out` back to JSON for the model:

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
#### Accessing services and the database

Every tool handler receives the active `context.Context` from `Run(ctx)` or `Stream(ctx)`. That means `services.From(ctx)`, `db` queries (including any open `db.Transaction`), `cache`, `storage`, and `auth.ID(ctx)` work inside tool handlers the same way they work inside HTTP handlers.

When an agent runs outside an HTTP request, such as inside a queued job or workflow step, attach the user to the context with `auth.WithUser` before running the agent if your tools read `auth.ID(ctx)`:

```go
ctx = auth.WithUser(ctx, &user)

res, err := OrderAgent.Prompt("Summarize my recent orders.").Run(ctx)
```

<a name="tool-context"></a>
#### Tool context

Inside a tool handler, call `ai.ToolContextFrom(ctx)` to read the current `CallID`, `ToolName`, `InvocationID`, and `StepNumber` for logging or correlation. For long-running tools in a streaming run, call `ai.Progress(ctx, data)` to emit live preliminary updates to the client:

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

Progress updates are streamed live to your client while the tool is still running and are never sent to the AI provider, so they work identically with every provider. On Laravel's default SSE stream, each update arrives as a `tool_progress` event; on `.Vercel()` streams, it emits a `tool-output-available` chunk with `preliminary: true`; and on `.AGUI()` streams, it emits a `CUSTOM` event (`name: "tool_progress"`). When the agent runs without streaming (for example, in a queued job or with `.Run(ctx)`), `ai.Progress` is a silent no-op.

<a name="concurrency-and-errors"></a>
### Concurrency and errors

By default, Laravel executes tool calls sequentially (`ToolConcurrency(1)`), which keeps database transactions and ordered side effects predictable. When an agent exposes independent read-only tools and you want parallel execution within a step, set `.ToolConcurrency(n)`:

```go
var ResearchAgent = ai.Agent("researcher").
	Tools(SearchDocs, FetchMetrics).
	ToolConcurrency(4)
```

Set a per-tool deadline with `.Timeout(10 * time.Second)` on any `ai.Tool`. If a tool handler returns an error or panics, Laravel catches it, dispatches `ai.ToolFailed`, and returns an error `ai.ToolResult` to the model so the model can recover or explain the failure instead of crashing the request.

<a name="sub-agents"></a>
### Sub-agents

Complex workflows often work better when split across focused specialists rather than stuffing every instruction and tool into a single prompt. With `ai.AgentTool`, you can expose any `ai.Definition[T]` as a tool that a coordinator agent can delegate work to.

When the parent model decides to delegate, it invokes the sub-agent tool with a prompt string. The sub-agent runs with its own model, instructions, and tools, and returns its final output back to the parent agent (automatically serialized to JSON if the sub-agent uses [structured output](#structured-output)):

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

> [!NOTE]
> Sub-agents can't use tools that require [human approval](#tool-approvals). If a sub-agent calls one, the tool doesn't run, and the parent agent is told that the sub-agent's call failed. Register tools that need approval on the parent agent instead.

<a name="dynamic-and-provider-tools"></a>
### Dynamic and provider tools

<a name="dynamic-tools"></a>
#### Dynamic tools

When a tool's schema is only known at runtime, such as tools loaded from an MCP server or database-defined webhooks, create it with `ai.Dynamic` and attach it to any agent or prompt:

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
#### Provider tools

Enable provider-hosted capabilities alongside your local tools:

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

The Laravel Cloud Model Gateway does not run provider tools, so `laravel-cloud` refuses them before sending the request.

<a name="tool-choice-and-repair"></a>
### Tool choice and repair

To force the model to call a tool, pass `ai.ToolChoiceRequired` or `ai.ToolChoiceNamed("...")` to `.ToolChoice(...)` (or `ai.ToolChoiceNone` to disable tools for a prompt):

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

If a model hallucinates a misspelled tool name or malformed arguments, register `.RepairToolCall(...)` to inspect the failure and return a corrected `*ai.ToolCall`. By default, an unfixed unknown tool name fails the run with `*ai.NoSuchToolError`; enable `.RepairUnknownTools(true)` to send the list of available tools back to the model as a tool error result so it can retry on the next step (which also increases the default step budget by 1):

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
## Controlling the step loop

Every tool-using agent runs a step loop: prepare the step, call the model, validate output or execute tools, and repeat until the model finishes or a limit is reached. Laravel gives you both lightweight per-agent hooks (`PrepareStep`, `OnStart`, `OnStepStart`, `OnStepFinish`, `OnToolStart`, `OnToolFinish`, `StopWhen`) and composable `ai.Middleware` so you can customize the loop without rewriting it.

<a name="preparing-steps-and-stop-conditions"></a>
### Preparing steps and stop conditions

Use `.PrepareStep(...)` to adjust the model tier, instructions, tools, tool choice, or messages right before each model call. For example, you might force a research tool on step 1 with a cheaper model and switch to `ai.Smartest` for the final synthesis:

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

Built-in stop conditions include `ai.StepCountIs(n)`, `ai.HasToolCall(name)`, `ai.TokenBudgetExceeds(tokens)`, `ai.FinishReasonIs(reason)`, `ai.AnyStop(...)`, and `ai.AllStop(...)`.

You can also attach `.PrepareStep(...)` and `.StopWhen(...)` to a single prompt call, and inspect `res.StoppedBy` afterwards to see why the loop ended:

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

If the loop reaches `.MaxSteps(n)` without finishing naturally or matching a stop condition, `Run` returns `*ai.TooManyStepsError`.

<a name="pruning-messages"></a>
### Pruning messages

Long tool loops can accumulate large tool outputs and reasoning blocks that inflate token costs or crowd the context window. Call `ai.PruneMessages` inside `PrepareStep` to keep the in-memory messages sent to the provider compact while always preserving system messages and avoiding orphaned tool result turns. This never deletes messages from a persisted [conversation](#storing-conversations):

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
### Step middleware

When you want to reuse logging, guardrails, rate limits, or permission checks across multiple agents, package them as an `ai.Middleware` with `Step` and/or `Tool` interceptors and attach them with `.Use(...)`:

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

Returning `ai.StopStep()` on `outcome.Action` ends the loop cleanly after the current step with `ai.StoppedMiddleware`. Use `PrepareStep` and `StopWhen` for rules specific to one agent; reach for `ai.Middleware` when you need to wrap provider or tool calls, cache responses, or reuse one policy across multiple agents.

<a name="tool-approvals"></a>
## Tool approvals

Some tools carry real-world consequences, such as issuing refunds, deleting records, or deploying releases. Mark those tools for human approval so Laravel pauses the agent loop before executing them and resumes only after a person approves or denies each call.

<a name="requiring-approval"></a>
### Requiring approval

Call `.NeedsApproval()` to always require human confirmation before a tool executes:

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

When blanket approval is too strict, call `.NeedsApprovalWhen(fn)` to decide dynamically from the tool's arguments:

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

Laravel re-evaluates approval predicates after `RepairToolCall` runs, so repaired arguments can never bypass a conditional approval check.

Approving a tool call doesn't check that the user is allowed to perform the action, so authorize the action inside the tool, as you would in a route handler. In this example, the `RefundOrder` policy decides whether the user may refund the order. To learn more about writing policies, check out the [authorization guide](authorization.md#writing-policies).

<a name="inspecting-and-resuming-approvals"></a>
### Inspecting and resuming approvals

When one or more tools require approval, `Run` returns a response with `res.AwaitingApproval() == true`, `res.StoppedBy == ai.StoppedAwaitingApproval`, the list of `res.PendingApprovals`, and a sealed `res.ApprovalToken` encrypted and authenticated with `APP_KEY` so clients cannot tamper with pending tool arguments or history. If the turn is backed by a database conversation (`ForUser`, `Continue`, `Conversation`, or `Remember`), Laravel saves the pending state on the conversation row and expects you to resume via `Resume(conversationID, decisions, owner)`:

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

Build decisions with `ai.Approve(callID)`, `ai.ApproveWith(callID, editedArgs)`, `ai.Deny(callID, reason)`, and `ai.AlwaysApprove(callID)`:

```go
decisions := ai.Approve(callID)
// Or edit arguments before execution:
decisions = ai.ApproveWith(callID, RefundInput{OrderID: "ord_1042", Amount: 50})
// Or deny with feedback the model sees:
decisions = ai.Deny(callID, "Order is past the 30-day refund window.")
// Or approve and skip future prompts for this tool in the resumed turn:
decisions = ai.AlwaysApprove(callID)
```

Laravel validates the entire `Decisions` set against every pending call before executing any approved tool. If a call ID is missing, unknown, or the token was tampered with, Laravel returns `*ai.ApprovalMismatchError` (HTTP `409 Conflict`) without executing a single tool.

During [streaming](#streaming), a pause emits a `tool_approval_request` event on Laravel's default SSE stream, native tool approval parts on `.Vercel()` streams, and interrupts on `.AGUI()` streams.

<a name="complete-approval-flow"></a>
### Complete approval flow

For database-backed conversations, the approval flow spans two HTTP handlers. First, start the conversation with `.ForUser(...)` or `.Conversation(...)`. When a tool requires approval, `res.Response()` returns the conversation ID along with the list of pending tool calls so your frontend can prompt the user:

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

Next, add a second route that accepts the user's decisions for the paused conversation. Read whether the user approved each call, build the `ai.Decisions`, and pass them to `agent.Resume(conversationID, decisions, owner)` to execute approved tools and continue the agent loop:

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

When `res.Response()` returns `awaiting_approval`, your frontend renders the pending calls and posts the user's choices back to the decision endpoint, with `true` or `false` for each tool call ID:

```json
{
	"decisions": {
		"call_abc": true,
		"call_def": false
	}
}
```

For stateless flows without conversation tables, bind `approval_token` into an `ai.ApprovalToken` field (or call `ai.ParseApprovalToken(raw)`) and resume with `agent.ContinueWith(token, decisions).Run(r)`:

```go
res, err := BillingAgent.ContinueWith(in.ApprovalToken, decisions).Run(r)
```

<a name="combining-approvals-with-workflows"></a>
### Combining approvals with workflows

Approval pauses work naturally inside durable [Workflows](workflows.md). Run the initial agent call inside a workflow step, suspend the workflow with `run.WaitFor(...)` while waiting for a manager's decision over hours or days, and resume the agent from `ApprovalToken` in the next step. Because `ai.Decisions` serializes cleanly as JSON, you can pass it directly through a `workflow.Token[ai.Decisions]`:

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

When a manager approves or denies the refund in your application, deliver their decision to the waiting workflow with `workflow.Resume`:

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

Because a wait token is an identifier rather than a secret, protect the approval route with [authorization](authorization.md) or a [signed URL](urls.md#signed-urls). Once `workflow.Resume` delivers the decision, Laravel wakes the workflow, replays the stored `"propose"` result without calling the model again, and runs `"complete"` to finish the agent turn. Because `issue_refund` authorizes the logged-in user, store the user's ID on the workflow struct and attach it inside each step with `auth.WithUser`.

<a name="images"></a>
## Images

The `ai.Image` helper generates and edits images through `gemini`, `openai`, `xai`, or any `OpenAICompatible` provider. Calling `Bytes()` on the returned `*ai.ImageResponse` gives you the raw encoded image bytes (`[]byte`, such as PNG or JPEG) alongside its `MimeType()`, ready to return from an HTTP handler with `Response()`, encode with `DataURL()`, or [store on disk](#storing-images):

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

Inspect `img.Usage` for reported token counts (`TotalTokens()`, `ImageInputTokens`, and `ImageOutputTokens`) alongside `img.Provider` and `img.Model`.

<a name="generating-and-editing-images"></a>
### Generating and editing images

Control the image's aspect ratio with `.Square()`, `.Portrait()`, `.Landscape()`, or `.Size(ai.ImageSize("16:9"))`, and choose the output quality with `ai.ImageQualityLow`, `ai.ImageQualityMedium`, or `ai.ImageQualityHigh`. Because image generation can take longer than a text call, `.Timeout(...)` defaults to 120 seconds:

```go
img, err := ai.Image("A donut sitting on a sunlit kitchen counter").
	Landscape().
	Quality(ai.ImageQualityHigh).
	Timeout(90 * time.Second).
	Run(r)
```

To embed a generated image directly in an `<img>` tag or JSON response without writing it to disk first, call `DataURL()` to encode it as a base64 `data:` URI:

```go
img, err := ai.Image("A minimal logo for a weather app").Run(r)
if err != nil {
	return web.Fail(err)
}

dataURL := img.DataURL()
// "data:image/png;base64,..."
```

<a name="editing-images"></a>
#### Editing images

To edit an existing image or guide the style of a new one, attach reference images with `.Attach(...)` or `.Upload(file)`. You may pass any `ai.Attachment` from storage, a local path, a URL, raw bytes, or an uploaded `*web.Upload` file from a request:

```go
styled, err := ai.Image("Make this photo look like an oil painting.").
	Upload(in.Photo).
	Landscape().
	Run(r)
```

When editing with OpenAI, you may also pass a transparency mask with `.Mask(...)` to restrict changes to a specific region:

```go
edited, err := ai.Image("Replace the background with a mountain lake.").
	Attach(ai.FromStorage("products/mug.png")).
	Mask(ai.FromStorage("products/mug-mask.png")).
	Provider(ai.Provider("openai")).
	Run(r)
```

<a name="returning-multiple-images"></a>
#### Returning multiple images

OpenAI and xAI can return multiple images in one request when you pass `n` through `.ProviderOption(...)`. Inspect every generated image through `res.Images`, `res.Len()`, or `res.First()`:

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
#### Providers and failover

Override the provider or model on any call with `.Provider(...)` and `.Model(...)`, call `.Failover(...)` to fall back automatically when a provider is unavailable, or supply a runtime provider target such as `ai.OpenAI(key)` or `ai.XAI(key)`:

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
### Storing images

Every `*ai.ImageResponse` and `ai.GeneratedImage` provides `.Store(ctx, directory, opts...)` and `.StoreAs(ctx, directory, name, opts...)` to write the generated image to your configured [storage disks](filesystem.md). Both methods write to your default disk, or to a named disk when you pass `ai.Disk(name)`. If `name` omits a file extension, Laravel appends the extension matching the image's MIME type (also available from `.Extension()`):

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

Because image generation can take several seconds, consider dispatching it from a [queued job](queues.md) rather than blocking an HTTP request.

<a name="audio"></a>
## Audio

The `ai.Audio` helper turns text into spoken audio using `openai`, `gemini`, `eleven`, or any `OpenAICompatible` provider. The returned `*ai.AudioResponse` holds the raw encoded audio file bytes (`res.Bytes`, such as MP3 or WAV) alongside `res.MimeType`, ready to return from an HTTP handler with `Response()`, embed in an `<audio>` tag with `DataURL()`, or [store on disk](#storing-audio):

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

Inspect `audio.Usage` for reported token counts alongside `audio.Provider` and `audio.Model`.

<a name="generating-speech"></a>
### Generating speech

Choose a default voice with `.Female()` or `.Male()`, or pass a provider-specific voice name or ElevenLabs voice ID with `.Voice(...)`. You may also guide pacing, tone, or accent with `.Instructions(...)`:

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

Switch providers with `.Provider(...)`, call `.Failover(...)` for automatic failover, or pass provider-specific options such as ElevenLabs' `output_format` and `voice_settings` through `.ProviderOption(...)`:

```go
audio, err := ai.Audio("Breaking news from the studio.").
	Female().
	Provider(ai.Provider("eleven")).
	ProviderOption("eleven", "output_format", "mp3_44100_128").
	ProviderOption("eleven", "voice_settings", map[string]any{"stability": 0.6}).
	Run(r)
```

OpenAI and ElevenLabs return MP3 audio (`audio/mpeg`) by default. Gemini returns raw PCM audio that Laravel wraps into a standard WAV file (`audio/wav`) automatically so browsers and players can play it directly.

<a name="storing-audio"></a>
### Storing audio

Store generated audio on your application's [storage disks](filesystem.md) with `.Store(ctx, directory, opts...)` or `.StoreAs(ctx, directory, name, opts...)`. Pass `ai.Disk(...)` to write to a named disk such as `public` or `s3`. If `name` omits a file extension, Laravel uses the audio's MIME type to choose one. You may check the extension with `audio.Extension()`:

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
## Transcriptions

The `ai.Transcribe` helper converts spoken audio into text using `openai`, `gemini`, `eleven`, or any `OpenAICompatible` provider. For example, a podcast or meeting handler can accept an uploaded recording and transcribe it directly with `ai.TranscribeUpload`:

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

Inspect `transcript.Usage` for reported token counts and optional audio duration (`transcript.Usage.AudioSeconds`) alongside `transcript.Provider` and `transcript.Model`.

<a name="transcribing-audio"></a>
### Transcribing audio

Pass any `ai.Attachment` to `ai.Transcribe`, including files from storage, local paths, raw bytes, or remote URLs. Chain `.Language(...)` with an ISO-639-1 language code when you know the spoken language up front to improve accuracy:

```go
transcript, err := ai.Transcribe(ai.FromStorage("recordings/call.mp3")).
	Language("en").
	Timeout(60 * time.Second).
	Run(r)
```

Override the provider or model with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is unavailable.

<a name="speaker-diarization"></a>
### Speaker diarization

When an audio recording contains multiple voices, chain `.Diarize()` to receive timestamped segments identifying who spoke each phrase. Iterate over `transcript.Segments` to read each `ai.TranscriptionSegment`:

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

Gemini (`gemini-3.5-transcribe`) and ElevenLabs (`scribe_v2`) support speaker diarization on their default models. On OpenAI, calling `.Diarize()` without an explicit `.Model(...)` selects `gpt-4o-transcribe-diarize` automatically because OpenAI's default `gpt-transcribe` model does not support diarization. Speaker identifiers (`segment.Speaker`) reflect each provider's format (such as `"A"`, `"spk:0"`, or `"speaker_0"`):

```go
transcript, err := ai.TranscribeUpload(recording).
	Diarize().
	Provider(ai.Provider("openai")).
	Model("gpt-4o-transcribe-diarize").
	Run(r)
```

<a name="embeddings"></a>
## Embeddings

Vector embeddings turn text, images, audio, and documents into dense numeric arrays that capture semantic meaning, powering semantic search, recommendations, and retrieval-augmented generation (RAG). You can generate embeddings for a single input or thousands of chunks, cache them automatically, store them in PostgreSQL or MariaDB vector columns, and search them directly from your queries or agents.

<a name="generating-embeddings"></a>
### Generating embeddings

When you need a single vector, call `ai.Embed` and run it against the request context. The returned `*ai.EmbeddingResponse` holds `Embedding` (an alias for `db.Vector`), `Usage`, `Provider`, `Model`, and `Cached`, so you can store `res.Embedding` directly in a [vector column](#querying-embeddings):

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
#### Embedding multiple inputs

When you are indexing multiple paragraphs or documents at once, pass strings to `ai.Embeddings`. Laravel sends them together and returns an `*ai.EmbeddingsResponse` whose `Embeddings` slice matches your input order (with `CacheHits` reporting how many inputs were served from cache):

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
#### Document and query hints

When indexing articles for search, call `ForDocument()` on the article and `ForQuery()` on the search term. Models such as Gemini and Amazon Nova use this hint to distinguish indexed content from search queries:

```go
docEmbedding, err := ai.Embed("Napa Valley has great wine.").
	ForDocument().
	Run(r)

queryEmbedding, err := ai.Embed("best wineries in Napa").
	ForQuery().
	Run(r)
```

If you are grouping articles by topic instead of searching them, tell Gemini how you plan to use the embeddings with `Purpose`:

```go
articles, err := ai.Embeddings("Growing wine grapes", "Choosing a vineyard").
	Provider(ai.Provider("gemini")).
	Purpose(ai.PurposeClustering).
	Run(r)
```

<a name="per-request-embedding-options"></a>
#### Per-request providers and options

If your customers supply their own API keys, configure the provider for a single request. You may also set a timeout, HTTP headers, and provider options:

```go
res, err := ai.Embed("Summarize quarterly revenue trends.").
	Provider(ai.OpenAI(tenant.OpenAIKey)).
	Timeout(30 * time.Second).
	Header("X-Tenant-Id", "acme").
	ProviderOption("openai", "user", "user-42").
	Run(r)
```

<a name="openai-compatible-embedding-endpoints"></a>
#### OpenAI-compatible endpoints

For OpenAI-compatible endpoints such as LM Studio, vLLM, Mistral, or OpenRouter, pass `ai.OpenAICompatible(...)` with your `.Model(...)` (or configure `config.AI.Ollama` via `config.AIOpenAICompatible`). If you leave `EmbeddingDimensions` unset and omit `.Dimensions(...)`, Laravel omits the `dimensions` parameter so the endpoint uses the model's native dimensions:

```go
res, err := ai.Embed("Index this product description.").
	Provider(ai.OpenAICompatible("http://localhost:1234/v1", "")).
	Model("text-embedding-qwen3-embedding-0.6b").
	Dimensions(1024).
	Run(r)
```

> [!NOTE]
> Anthropic does not offer an embeddings endpoint, so `AI_EMBEDDINGS_PROVIDER` defaults to `laravel-cloud` even when `AI_PROVIDER` is `anthropic`. Set `AI_EMBEDDINGS_PROVIDER` to `laravel-cloud`, `openai`, `gemini`, `ollama`, or another embedding-capable provider in `.env`. Embeddings also reject `ai.Failover(...)` because vectors from different embedding models live in incompatible vector spaces.

<a name="multimodal-embeddings"></a>
### Multimodal embeddings

Multimodal embeddings let you search photos, audio, and video using plain text, even when the files have no captions or transcripts. Both Laravel Cloud (using `amazon/nova-2-multimodal-embeddings` by default) and Gemini (`gemini-embedding-2`) support multimodal embeddings.

For example, embed a photo from storage with `ai.EmbedAttachment` (or an HTTP upload with `ai.EmbedUpload`), store its vector in your database, and later search your photos using plain text:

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

You can also mix text and media files in a single batch by chaining `.Input(...)` for each attachment. Laravel returns a separate vector for each item in the order you supplied it:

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

Gemini's `gemini-embedding-2` model also supports PDFs and can combine a photo and its caption into a single vector using `ai.MultimodalEmbedding`:

```go
joint, err := ai.EmbedInput(ai.MultimodalEmbedding(
	"A vineyard at sunset.",
	ai.FromStorage("vineyard.jpg"),
)).
	Provider(ai.Provider("gemini")).
	Run(r)
```

Local and stored files are read when the request runs, and their contents are hashed into the cache key when [embedding caching](#caching-embeddings) is enabled.

> [!NOTE]
> On Laravel Cloud, pass attachments from bytes, a local path, or a storage disk rather than a remote URL, keep audio and video clips at 30 seconds or under, and use [smaller batches](#batching-and-streaming) if a batch's encoded files exceed 10 MiB.

<a name="querying-embeddings"></a>
### Querying embeddings

You may store embeddings in a [vector column](schema.md#vector-columns) on PostgreSQL or MariaDB 11.7 and later. If you are using PostgreSQL, install `pgvector` on your server and enable the extension in your [migration](migrations.md) before creating the table. MariaDB supports vectors without an extension.

The column's dimensions must match the vectors your model returns. For example, OpenAI's `text-embedding-3-small` returns 1,536 dimensions by default:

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

> [!NOTE]
> PostgreSQL `pgvector` HNSW indexes (created by `.Index()`) support at most 2,000 dimensions. Gemini (`gemini-embedding-2`) and Laravel Cloud (`amazon/nova-2-multimodal-embeddings`) default to 3,072 dimensions, and Laravel Cloud accepts `256`, `384`, `1024`, or `3072` dimensions. When indexing with `.Index()` on PostgreSQL, set `LARAVEL_CLOUD_EMBEDDING_DIMENSIONS=1024` (with `table.Vector("embedding", 1024).Index()`) or `GEMINI_EMBEDDING_DIMENSIONS=1536` (with `table.Vector("embedding", 1536).Index()`) so both writes and vector similarity queries use matching dimensions.

Declare the column as `ai.Embedding` (or `db.Vector`) on your struct:

```go
type Document struct {
	ID        int64        `db:"id" json:"id"`
	Title     string       `db:"title" json:"title"`
	Content   string       `db:"content" json:"content"`
	Published bool         `db:"published" json:"published"`
	Embedding ai.Embedding `db:"embedding" json:"embedding"`
}
```

When inserting or updating rows, wrap plain text in `db.Embed` so Laravel embeds it automatically (batched across rows when inserting a slice):

```go
err := db.Table("documents").Insert(r, db.Values{
	"title":     "Napa Valley Guide",
	"content":   "Napa Valley has great wine.",
	"published": true,
	"embedding": db.Embed("Napa Valley has great wine."),
})
```

Pass a plain search phrase directly to `WhereVectorSimilarTo` on the [query builder](queries.md#vector-similarity) or `model.Query` to embed and cache the phrase with query hints and filter rows by cosine similarity:

```go
documents, err := db.Table("documents").
	WhereEq("published", true).
	WhereVectorSimilarTo("embedding", "best wineries in Napa Valley", 0.4).
	Limit(10).
	Get[Document](r)
```

To sort all rows by closeness without a minimum threshold, pass the phrase directly to `OrderByVectorDistance`:

```go
documents, err := db.Table("documents").
	OrderByVectorDistance("embedding", "best wineries in Napa Valley").
	Limit(10).
	Get[Document](r)
```

If you already hold a vector (`ai.Embedding`, `db.Vector`, or `[]float32`), pass it directly to `Insert`, `WhereVectorSimilarTo`, or `OrderByVectorDistance`.

<a name="similarity-search-tool"></a>
### Similarity search tool

Because letting an agent search a database table by similarity is a common requirement, Laravel includes a built-in `ai.SimilaritySearch[T]` tool (named `"similarity_search"` by default) so you do not have to write a custom querying tool yourself. Pass the table name and vector column to `ai.SimilaritySearch[Document]("documents", "embedding")`, and the tool returns matching records to the agent with the vector column stripped from JSON.

Use `.Query(...)` to restrict which records the agent may read, such as limiting results to published articles, and optionally override `.Name(...)`, `.Provider(...)`, `.Model(...)`, or `.Dimensions(...)`:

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

If you want to choose which fields the agent receives or customize the query flow, pass a callback to `ai.SimilaritySearchUsing`:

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
### Caching embeddings

Repeatedly embedding identical queries or unchanged paragraphs wastes latency and API spend. Enable global embedding caching through environment variables in `.env`:

```env
AI_EMBEDDINGS_CACHE=true
AI_EMBEDDINGS_CACHE_STORE=redis
AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true
```

When caching is enabled, embeddings are stored for 30 days by default under a key derived from the provider, model, dimensions, purpose, provider options, and input content (per-request HTTP headers are excluded). With `AI_EMBEDDINGS_CACHE_INDIVIDUALLY=true` (the default), each input in a batch is cached under its own key: if a batch contains inputs you have already embedded, Laravel loads those hits from the cache in one round trip, requests only the cache misses from the provider, and stitches the final vectors back into your original order.

You may also enable caching for a single call, pick a custom TTL or cache store, or opt out when global caching is on:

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
### Batching and streaming

When you generate hundreds or thousands of embeddings at a time, such as backfilling a table in a [queued job](queues.md) or console command, Laravel automatically splits large batches to stay within each provider's per-request limit (96 inputs on Laravel Cloud, 100 on Gemini, and 2,048 on OpenAI). Chain `Batch` and `Concurrency` to send smaller chunks in parallel while keeping the returned vectors in your original order:

```go
res, err := ai.Embeddings(documentChunks...).
	Batch(256).
	Concurrency(4).
	Run(ctx)
```

Laravel also deduplicates identical inputs within a single batch by default, embedding each unique input once and fanning the vector out to every matching position. Pass `.Deduplicate(false)` if you want every element sent verbatim.

When indexing a large dataset, call `Stream(ctx)` to persist each batch as soon as it finishes instead of waiting for every chunk to complete. Because concurrent batches may finish out of order, each `ai.EmbeddingBatch` includes the `Offset` of its first input so you can match each vector back to its original record:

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

Because `ai.Embedding`, `ai.EmbeddingResponse`, and `ai.EmbeddingsResponse` serialize cleanly to JSON, you can also return embeddings directly from durable [workflow](workflows.md) steps so retries never re-bill completed embedding work.

<a name="classification"></a>
## Classification

When your application needs fast routing, spam filtering, moderation, or triage decisions, prompting a chat model and parsing prose adds latency and fragility. Classification models evaluate text, structured JSON, or images against typed questions and return calibrated probabilities directly.

Laravel routes classification calls through `laravel-cloud` (`cloudflare/clef-2`) by default, and also supports TypeSafe (`jev-1.14.0`) and Google Gemini (`gemini-decision-2`).

<a name="yes-no-decisions"></a>
### Yes / no decisions

To ask a yes or no question about text, a file upload, or an attachment, call `ai.Classify` with `.Decide(...)`. Calling `.Run(ctx)` returns `*ai.ClassificationResponse[ai.BooleanAnswer]` whose `Result` gives you `Probability`, `Confidence`, `IsTrue()`, `IsFalse()`, `IsTrueAbove(threshold)`, `IsFalseAbove(threshold)`, and `IsConfident(threshold)`:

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

When you only need a `bool` back, call `.Bool(ctx)` (with an optional `.Threshold(...)` and `.IfTrue(...)` / `.IfFalse(...)` criteria), or use the `ai.Decide` shorthand for a default `0.5` threshold:

```go
isSpam, err := ai.Classify(comment.Body).
	Decide("Is this comment spam?").
	Threshold(0.85).
	Bool(r)

isUrgent, err := ai.Decide(r, "Is this message urgent?", ticket.Body)
```

<a name="choosing-an-option"></a>
### Choosing an option

To classify input into one of several categories, call `.Choose(...)` on `ai.Classify`. Running it returns `*ai.ClassificationResponse[ai.ChoiceAnswer]` whose `Result` exposes the winning `Choice`, its `Probability`, `Confidence`, `IsConfident(threshold)`, and `ProbabilityOf(key)`:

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

To classify into a slice of domain structs and receive the winning item back directly, call `ai.ChooseFrom`:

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

When `.Threshold(...)` is set and the winning option's probability falls below the threshold, `matched` is `false`.

<a name="rating-on-a-scale"></a>
### Rating on a scale

To score input along an ordered scale, call `.Rate(...)` with labeled levels or `.RateScale(...)` with a count such as `5` (which creates numbered levels `"1"` through `"5"`). The returned `ai.ScoreAnswer` exposes `Score` (the probability-weighted position along your ordered levels), `Normalized()` (scaled into `0.0..1.0`), `TopLevel()`, `TopLabel()`, and `MeetsNormalized(threshold)`:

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
### Asking multiple questions

When you want to evaluate several criteria against the same input in one request, chain `.Boolean`, `.Choice`, and `.Score` questions on `ai.Classify`. All questions are evaluated together and returned in `*ai.ClassificationResponse[ai.ClassificationAnswers]`, where `.Boolean(key)`, `.Choice(key)`, and `.Score(key)` return the same `BooleanAnswer`, `ChoiceAnswer`, and `ScoreAnswer` types:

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

If your choice options do not need descriptions, use `.ChoiceKeys(...)`, and use `.ScoreScale(key, question, 5)` to create numbered levels (`"1"` through `"5"`):

```go
res, err := ai.Classify(draft.Body).
	ChoiceKeys("format", "What kind of article is this?", "tutorial", "announcement", "opinion").
	ScoreScale("actionability", "How actionable are the steps?", 5).
	Run(r)
```

If you build questions dynamically from a database or configuration, pass `ai.Question` values constructed with `ai.BooleanQuestion`, `ai.ChoiceQuestion`, and `ai.ScoreQuestion` to `.Questions(...)`.

<a name="typed-classification-structs"></a>
### Typed classification structs

When you classify the same domain object across handlers or jobs, looking up string keys by hand leaves room for typos. Define a struct with `ask:"..."` and `ai:"..."` tags and call `ai.ClassifyAs[T]`:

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

Struct fields support `bool` or `ai.BooleanAnswer` (with optional `threshold=0.8`), `string` or `ai.ChoiceAnswer` (with `options=a|b|c`), and `float64` or `ai.ScoreAnswer` (with `levels=Low|Medium|High` or `scale=5`).

<a name="multimodal-and-structured-inputs"></a>
### Multimodal and structured inputs

Classification models can evaluate structured JSON records and media attachments alongside plain text. Call `ai.ClassifyJSON(value)` for a structured record, or chain `.Context(value)` and `.Attach(...)` onto `ai.Classify` (or start directly from a file upload with `ai.ClassifyUpload`):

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

Cloudflare Clef 2 and TypeSafe Jev accept up to 32 image attachments per request. Clef 2 accepts PNG, JPEG, and WebP images and needs text or structured data alongside them. Google Gemini's decision models accept images, audio, video, and PDF attachments.

<a name="classification-providers-and-failover"></a>
### Classification providers and failover

Override the provider or model on any classification call with `.Provider(...)` and `.Model(...)`, or call `.Failover(...)` to fall back automatically when a provider is rate-limited or unavailable:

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
## Events and tracing

Laravel dispatches typed [events](events.md) across every AI call so you can log usage, bill customers, or alert on provider failovers without cluttering agent definitions:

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

When OpenTelemetry [tracing](tracing.md) is enabled, Laravel creates `ai.agent.run`, `ai.step`, `ai.tool.execute`, `laravel.ai.image`, `laravel.ai.audio`, `laravel.ai.transcribe`, `ai.embed`, and `laravel.ai.classify` spans tagged with `gen_ai.*` attributes while keeping prompt contents and raw error bodies out of span attributes.

<a name="testing"></a>
## Testing

Install AI fakes on any `laraveltest.Client` using the `aitest` package to test prompts, agents, tools, structured outputs, approvals, streaming, images, audio, transcriptions, embeddings, classification, and failover without making real network calls.

<a name="testing-agents"></a>
### Testing agents

Queue scripted replies with `fake.Respond(...)`, call `fake.PreventStrayPrompts()` so unexpected model requests fail loudly, and assert on what was sent (`AssertPromptedCount` counts individual model steps, so a run that calls a tool once and then answers counts as 2):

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

For custom assertions, pass a predicate to `fake.AssertPrompted(fn)` or `fake.AssertNotPrompted(fn)`. Each callback receives an `aitest.RecordedRequest` exposing `Agent`, `Provider`, `Request`, and `LastUserText()`. You can also verify that no prompts ran at all with `fake.AssertNothingPrompted()`.

For structured-output agents, pass a Go struct to `aitest.Structured(value)`:

```go
fake.Respond(aitest.Structured(TicketTriage{
	Category: "billing",
	Priority: 2,
	Summary:  "Customer requested a duplicate invoice copy.",
	Tags:     []string{"invoice"},
}))
```

<a name="scripting-multi-step-tool-runs"></a>
#### Scripting multi-step tool runs

Queue tool-call steps with `aitest.Call(toolName, args)` followed by the model's final answer. Your real Go tool handlers execute during the test, including database queries and approval checks:

```go
fake.Respond(
	aitest.Call("lookup_order", map[string]any{"order_id": "ord_1042"}),
	aitest.Text("Order ord_1042 shipped yesterday."),
)

res, err := agents.OrderAgent.Prompt("Where is ord_1042?").Run(client.Context())
fake.AssertToolCalled("lookup_order")
```

Use `fake.AssertAgentToolCalled("order-agent", "lookup_order")` to scope the assertion to one agent, and `aitest.Reply{}.CallWithID("call_1", "issue_refund", args)` when you want deterministic call IDs for testing approval resumption.

<a name="faking-specific-agents-and-providers"></a>
#### Faking specific agents and providers

Scope scripted replies to a specific agent with `aitest.ForAgent(fake, agent, replies...)` or `fake.For("agent-name", replies...)`. To test provider failover, script per-provider responses with `fake.ForProvider(name, replies...)` and error helpers (`aitest.RateLimited()`, `aitest.Overloaded()`, `aitest.InsufficientCredits()`, or `aitest.Fail(err)`):

```go
fake.ForProvider("anthropic", aitest.RateLimited())
fake.ForProvider("openai", aitest.Text("Answered by fallback provider."))

res, err := ai.Prompt("Hello").
	Failover(ai.Provider("anthropic"), ai.Provider("openai")).
	Run(client.Context())
```

To compute replies dynamically from the incoming request, register a callback with `fake.RespondFunc`:

```go
fake.RespondFunc(func(req aitest.RecordedRequest) (aitest.Reply, error) {
	if strings.Contains(req.LastUserText(), "refund") {
		return aitest.Text("Please contact billing for refunds."), nil
	}
	return aitest.Text("How can I help?"), nil
})
```

<a name="testing-images"></a>
### Testing images

Call `aitest.FakeImages(client)` to intercept `ai.Image` calls in your tests. By default, every call returns a valid 1x1 PNG image so handlers that store or forward the bytes continue to work without hitting a live provider:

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

The callback passed to `AssertGenerated` receives an `aitest.RecordedImage`, exposing `Prompt`, `Size`, `Quality`, `Attachments`, `Mask`, `Provider`, and `Model`, along with `Contains(...)`, `IsSquare()`, `IsLandscape()`, and `IsPortrait()`.

When a test needs specific image bytes or wants to reject any unscripted call (disabling the default 1x1 PNG reply), queue replies with `.Respond(bytes)`, `.RespondImages(...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`:

```go
fake := aitest.FakeImages(client).
	Respond([]byte("fake-png-bytes")).
	PreventStray()
```

You can also assert that no images were generated with `fake.AssertNothingGenerated()`.

<a name="testing-audio"></a>
### Testing audio

Call `aitest.FakeAudio(client)` to intercept `ai.Audio` calls in your tests. By default, every call returns placeholder `audio/mpeg` bytes so handlers that store or return the audio work without hitting a live provider:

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

The callback passed to `AssertGenerated` receives an `aitest.RecordedAudio`, exposing `Text`, `Voice`, `Instructions`, `Provider`, and `Model`, along with `Contains(...)`, `IsFemale()`, and `IsMale()`.

When a test needs specific audio bytes or wants to reject any unscripted call (disabling the default placeholder reply), queue replies with `.Respond(bytes)`, `.RespondWithMime(bytes, mime)`, or `.RespondFunc(...)`, and chain `.PreventStray()`:

```go
fake := aitest.FakeAudio(client).
	Respond([]byte("fake-mp3-bytes")).
	PreventStray()
```

You can also assert that no audio was generated with `fake.AssertNothingGenerated()`, or check that no call matched a predicate with `fake.AssertNotGenerated(...)`.

<a name="testing-transcriptions"></a>
### Testing transcriptions

Call `aitest.FakeTranscriptions(client)` to intercept `ai.Transcribe` calls in your tests. By default, every call returns placeholder transcript text so your tests never hit a live provider:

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

The callback passed to `AssertGenerated` receives an `aitest.RecordedTranscription`, exposing `Audio`, `Language`, `Diarized` (or `IsDiarized()`), `Provider`, and `Model`.

When a test needs specific transcript text, explicit speaker segments, or strict call matching, use `.Respond(text)`, `.RespondSegments(text, segments...)`, or `.RespondFunc(...)`, and chain `.PreventStray()`:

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

You can also assert that no transcriptions ran with `fake.AssertNothingGenerated()`, or verify no call matched a condition with `fake.AssertNotGenerated(...)`.

<a name="testing-embeddings"></a>
### Testing embeddings

Call `aitest.FakeEmbeddings(client)` to intercept `ai.Embed`, `ai.Embeddings`, and vector similarity queries in your tests. The fake returns deterministic vectors matching the requested dimensions and uses its own in-memory cache so your tests never reach a live provider:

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

The callback passed to `AssertGenerated` receives an `aitest.RecordedEmbedding`, exposing `Inputs`, `Dimensions`, `Purpose`, `Provider`, and `Model`, along with `Contains(...)` and `Texts()`. You can also generate deterministic unit vectors for seeding database rows with `aitest.FakeEmbedding(1536)` or `aitest.FakeEmbeddingFor("doc-1", 1536)`, and assert that no embeddings were generated with `fake.AssertNothingGenerated()`.

<a name="testing-classification"></a>
### Testing classification

Call `aitest.FakeClassification(client)` to intercept classification calls in your tests. For single-question calls (`Decide`, `Choose`, and `ChooseFrom`), pass a `bool`, a `float64` probability, or a choice key (`"shipping"`) directly to `.Respond(...)`:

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

You may also compute single-question replies dynamically in `.RespondFunc(...)`, returning any of those shorthand values:

```go
fake := aitest.FakeClassification(client).RespondFunc(func(req aitest.RecordedClassification) (any, error) {
	return req.Contains("Free crypto"), nil
})
```

The callback passed to `AssertClassified` receives an `aitest.RecordedClassification`, exposing `Input`, `Questions` (each an `ai.Question` whose prompt text is on `Instructions`), `Provider`, and `Model`, along with `Contains(...)`, `HasQuestion(...)`, and `Question(...)`. Single-question calls use the keys `"decision"` (`Decide`), `"choice"` (`Choose` and `ChooseFrom`), and `"score"` (`Rate` and `RateScale`).

When a call asks multiple questions (or uses `ai.ClassifyAs[T]`), chain `.Boolean(...)`, `.Choice(...)`, `.ChoiceProbabilities(...)`, and `.Score(...)` on `aitest.NewClassificationReply()` (or `.Decide(...)`, `.Choose(...)`, and `.Rate(...)` for single-question replies), and reject unexpected calls with `.PreventStray()`:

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

Without scripted replies, the fake returns neutral defaults matching each question's type, and you can assert that no classification calls ran with `fake.AssertNothingClassified()`.
