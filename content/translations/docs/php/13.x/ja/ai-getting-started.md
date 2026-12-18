<!-- # AI: Getting Started -->
# AI: Getting Started

<!--
- [Introduction](#ai-introduction)
- [Adding AI to an Existing Application](#adding-ai-to-an-existing-application)
- [Building a New Agent](#building-a-new-agent)

<a name="ai-introduction"></a>
-->
- [Introduction](#ai-introduction)
- [Adding AI to an Existing Application](#adding-ai-to-an-existing-application)
- [Building a New Agent](#building-a-new-agent)

<a name="ai-introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel offers first-party packages for building AI into your applications, whether you're adding a single AI feature to an existing application or building a standalone agent from scratch. Each package handles one part of the work, and you may use them on their own or together: -->
Laravelは、既存のアプリケーションに単一のAI機能を追加する場合でも、独立したエージェントをゼロから構築する場合でも、アプリケーションにAIを組み込むための公式パッケージを提供しています。各パッケージは作業の一部を担い、単独でも組み合わせても使用できます。

<div class="content-list" markdown="1">

<!--
- [Laravel AI SDK](/docs/13.x/ai-sdk) provides a unified API for AI providers such as OpenAI, Anthropic, and Gemini. Use it to build agents and their tools, generate images, transcribe audio, create embeddings, and more.
- [Laravel Converse](/docs/13.x/converse) connects your agents to Slack, Telegram, GitHub, Microsoft Teams, and web chat on your application's own pages.
- [Laravel MCP](/docs/13.x/mcp) lets AI clients such as ChatGPT and Claude interact with your application, and lets your agents call tools on external MCP servers.
- [Laravel Boost](/docs/13.x/boost) gives coding agents such as Claude Code and Cursor Laravel guidelines, documentation, and tools so they write accurate Laravel code.
-->
- [Laravel AI SDK](/docs/13.x/ai-sdk)は、OpenAI、Anthropic、GeminiなどのAIプロバイダ向けに統一されたAPIを提供します。エージェントとそのツールの構築、画像の生成、音声の文字起こし、埋め込みの作成などに使用できます。
- [Laravel Converse](/docs/13.x/converse)は、エージェントをSlack、Telegram、GitHub、Microsoft Teams、およびアプリケーションのページ上のWebチャットに接続します。
- [Laravel MCP](/docs/13.x/mcp)を使用すると、ChatGPTやClaudeなどのAIクライアントがアプリケーションとやり取りでき、エージェントが外部MCPサーバのツールを呼び出せます。
- [Laravel Boost](/docs/13.x/boost)は、Claude CodeやCursorなどのコーディングエージェントにLaravelのガイドライン、ドキュメント、ツールを提供し、正確なLaravelコードを記述できるようにします。

</div>

<!-- Where you start depends on whether you're adding AI to an existing application or building a new agent. -->
どこから始めるかは、既存のアプリケーションにAIを追加するのか、新しいエージェントを構築するのかによって異なります。

<a name="adding-ai-to-an-existing-application"></a>
<!-- ## Adding AI to an Existing Application -->
## Adding AI to an Existing Application

<!-- Start with the [AI SDK](/docs/13.x/ai-sdk) when you want to add AI to an existing Laravel application. It gives you everything you need to call models from your PHP code, whether you're summarizing documents, classifying support tickets, or answering questions against your own data. -->
既存のLaravelアプリケーションにAIを追加する場合は、まず[AI SDK](/docs/13.x/ai-sdk)を使用します。ドキュメントの要約、サポートチケットの分類、独自のデータに基づく質問への回答など、PHPコードからモデルを呼び出すために必要なものがすべて揃っています。

<!-- When you want users to chat with your agents in Slack, Telegram, GitHub, Microsoft Teams, or a chat widget on your own pages, add [Laravel Converse](/docs/13.x/converse). Converse is optional, so you may install it whenever you need chat integrations. -->
ユーザーがSlack、Telegram、GitHub、Microsoft Teams、または独自のページ上のチャットウィジェットでエージェントとチャットできるようにするには、[Laravel Converse](/docs/13.x/converse)を追加します。Converseはオプションなので、チャット連携が必要になったときにいつでもインストールできます。

<!-- To let AI clients such as ChatGPT and Claude read your application's data or take actions for your users, add [Laravel MCP](/docs/13.x/mcp). It lets you expose parts of your application as tools, resources, and prompts that MCP clients can call. It also works in the other direction: your agents can [connect to external MCP servers](/docs/13.x/mcp#client), such as GitHub or Linear, and use the tools those servers provide. -->
ChatGPTやClaudeなどのAIクライアントがアプリケーションのデータを読み取ったり、ユーザーに代わって操作を実行したりできるようにするには、[Laravel MCP](/docs/13.x/mcp)を追加します。これにより、アプリケーションの一部をMCPクライアントが呼び出せるツール、リソース、プロンプトとして公開できます。逆方向にも機能します。エージェントはGitHubやLinearなどの[connect to external MCP servers](/docs/13.x/mcp#client)、それらのサーバが提供するツールを使用できます。

<a name="building-a-new-agent"></a>
<!-- ## Building a New Agent -->
## Building a New Agent

<!-- If you're building a new agent, start with [Agent Kit](/docs/13.x/agent-kit). Agent Kit is a Laravel starter kit that ships with the AI SDK, Converse, Laravel MCP, and Laravel Boost installed and wired together. Conversation memory, webhook routing, and queue processing are already configured, so you can create an application with one command and start writing your agent right away. -->
新しいエージェントを構築する場合は、[Agent Kit](/docs/13.x/agent-kit)から始めましょう。Agent Kitは、AI SDK、Converse、Laravel MCP、Laravel Boostがインストールされ、相互に連携する状態で提供されるLaravelのスターターキットです。会話メモリ、Webhookルーティング、キュー処理はすでに設定されているため、1つのコマンドでアプリケーションを作成し、すぐにエージェントの記述を始められます。

<!-- Agent Kit doesn't include a web frontend or user authentication. If you want users to chat with your agent on your application's own pages, start from one of Laravel's full-stack [starter kits](/docs/13.x/starter-kits) and add the AI SDK and Converse instead. -->
Agent Kitには、Webフロントエンドやユーザー認証は含まれていません。アプリケーション内のページでユーザーがエージェントとチャットできるようにしたい場合は、代わりにLaravelのフルスタック[starter kits](/docs/13.x/starter-kits)のいずれかを使って始め、AI SDKとConverseを追加してください。
