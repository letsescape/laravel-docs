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
Laravel은 기존 애플리케이션에 AI 기능 하나를 추가하거나 처음부터 독립형 에이전트를 구축할 때 애플리케이션에 AI를 통합할 수 있는 공식 패키지를 제공합니다. 각 패키지는 작업의 한 부분을 담당하며, 개별적으로 사용하거나 함께 사용할 수 있습니다:

<div class="content-list" markdown="1">

<!--
- [Laravel AI SDK](/docs/13.x/ai-sdk) provides a unified API for AI providers such as OpenAI, Anthropic, and Gemini. Use it to build agents and their tools, generate images, transcribe audio, create embeddings, and more.
- [Laravel Converse](/docs/13.x/converse) connects your agents to Slack, Telegram, GitHub, Microsoft Teams, and web chat on your application's own pages.
- [Laravel MCP](/docs/13.x/mcp) lets AI clients such as ChatGPT and Claude interact with your application, and lets your agents call tools on external MCP servers.
- [Laravel Boost](/docs/13.x/boost) gives coding agents such as Claude Code and Cursor Laravel guidelines, documentation, and tools so they write accurate Laravel code.
-->
- [Laravel AI SDK](/docs/13.x/ai-sdk)는 OpenAI, Anthropic, Gemini와 같은 AI 프로바이더를 위한 통합 API를 제공합니다. 이를 사용하여 에이전트와 툴을 구축하고, 이미지를 생성하고, 오디오를 전사하고, 임베딩을 만드는 등의 작업을 할 수 있습니다.
- [Laravel Converse](/docs/13.x/converse)는 에이전트를 Slack, Telegram, GitHub, Microsoft Teams 및 애플리케이션 자체 페이지의 웹 채팅에 연결합니다.
- [Laravel MCP](/docs/13.x/mcp)를 사용하면 ChatGPT와 Claude 같은 AI 클라이언트가 애플리케이션과 상호작용하고, 에이전트가 외부 MCP 서버의 툴을 호출할 수 있습니다.
- [Laravel Boost](/docs/13.x/boost)는 Claude Code와 Cursor 같은 코딩 에이전트가 정확한 Laravel 코드를 작성하도록 Laravel 가이드라인, 문서 및 툴을 제공합니다.

</div>

<!-- Where you start depends on whether you're adding AI to an existing application or building a new agent. -->
어디서 시작할지는 기존 애플리케이션에 AI를 추가하는지, 새로운 에이전트를 구축하는지에 따라 달라집니다.

<a name="adding-ai-to-an-existing-application"></a>
<!-- ## Adding AI to an Existing Application -->
## Adding AI to an Existing Application

<!-- Start with the [AI SDK](/docs/13.x/ai-sdk) when you want to add AI to an existing Laravel application. It gives you everything you need to call models from your PHP code, whether you're summarizing documents, classifying support tickets, or answering questions against your own data. -->
기존 Laravel 애플리케이션에 AI를 추가하려면 [AI SDK](/docs/13.x/ai-sdk)부터 시작하세요. 문서 요약, 지원 티켓 분류 또는 자체 데이터를 바탕으로 한 질문 답변 등 PHP 코드에서 모델을 호출하는 데 필요한 모든 것을 제공합니다.

<!-- When you want users to chat with your agents in Slack, Telegram, GitHub, Microsoft Teams, or a chat widget on your own pages, add [Laravel Converse](/docs/13.x/converse). Converse is optional, so you may install it whenever you need chat integrations. -->
사용자가 Slack, Telegram, GitHub, Microsoft Teams 또는 자체 페이지의 채팅 위젯에서 에이전트와 채팅하도록 하려면 [Laravel Converse](/docs/13.x/converse)를 추가하세요. Converse는 선택 사항이므로 채팅 연동이 필요할 때 언제든지 설치할 수 있습니다.

<!-- To let AI clients such as ChatGPT and Claude read your application's data or take actions for your users, add [Laravel MCP](/docs/13.x/mcp). It lets you expose parts of your application as tools, resources, and prompts that MCP clients can call. It also works in the other direction: your agents can [connect to external MCP servers](/docs/13.x/mcp#client), such as GitHub or Linear, and use the tools those servers provide. -->
ChatGPT와 Claude 같은 AI 클라이언트가 애플리케이션의 데이터를 읽거나 사용자를 대신해 작업을 수행하도록 하려면 [Laravel MCP](/docs/13.x/mcp)를 추가하세요. 이를 통해 애플리케이션의 일부를 MCP 클라이언트가 호출할 수 있는 툴, 리소스, 프롬프트로 노출할 수 있습니다. 반대 방향으로도 작동합니다. 에이전트가 GitHub나 Linear와 같은 [connect to external MCP servers](/docs/13.x/mcp#client) 해당 서버에서 제공하는 툴을 사용할 수 있습니다.

<a name="building-a-new-agent"></a>
<!-- ## Building a New Agent -->
## Building a New Agent

<!-- If you're building a new agent, start with [Agent Kit](/docs/13.x/agent-kit). Agent Kit is a Laravel starter kit that ships with the AI SDK, Converse, Laravel MCP, and Laravel Boost installed and wired together. Conversation memory, webhook routing, and queue processing are already configured, so you can create an application with one command and start writing your agent right away. -->
새로운 에이전트를 구축한다면 [Agent Kit](/docs/13.x/agent-kit)부터 시작하세요. Agent Kit은 AI SDK, Converse, Laravel MCP, Laravel Boost가 설치되고 서로 연결된 상태로 제공되는 Laravel 스타터 키트입니다. 대화 메모리, 웹훅 라우팅, 큐 처리가 이미 구성되어 있으므로 명령어 하나로 애플리케이션을 생성하고 바로 에이전트 작성을 시작할 수 있습니다.

<!-- Agent Kit doesn't include a web frontend or user authentication. If you want users to chat with your agent on your application's own pages, start from one of Laravel's full-stack [starter kits](/docs/13.x/starter-kits) and add the AI SDK and Converse instead. -->
Agent Kit에는 웹 프런트엔드나 사용자 인증이 포함되어 있지 않습니다. 사용자가 애플리케이션의 자체 페이지에서 에이전트와 채팅할 수 있도록 하려면, 대신 Laravel의 풀스택 [starter kits](/docs/13.x/starter-kits) 중 하나로 시작하고 AI SDK와 Converse를 추가하세요.
