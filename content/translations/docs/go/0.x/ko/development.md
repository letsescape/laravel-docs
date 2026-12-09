<!-- # Development -->
# Development

- [Introduction](#introduction)
- [Running your application locally](#running-your-application-locally)
    - [WebSockets](#websockets)
    - [Verification commands](#verification-commands)
- [Developing with AI agents](#developing-with-ai-agents)
    - [Project instructions and skills](#project-instructions-and-skills)
    - [Version-matched framework documentation](#version-matched-framework-documentation)
    - [Developing with cloud agents](#developing-with-cloud-agents)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Day-to-day work on a Laravel for Go application centers on a few tools: `laravel dev` for running your server, queue worker, and Vite together, the Go toolchain for building and testing your backend, and the AI coding agents that can implement and verify features alongside you. -->
Go용 Laravel 애플리케이션의 일상적인 개발은 몇 가지 도구를 중심으로 진행됩니다. 서버·큐 워커·Vite를 함께 실행하는 `laravel dev`, 백엔드를 빌드하고 테스트하는 Go 도구 체인, 함께 기능을 구현하고 검증하는 AI 코딩 에이전트입니다.

<!-- This guide covers your local development workflow and how to get the most out of the agent instructions, skills, and cloud-agent workflows included in every new application. -->
이 가이드는 로컬 개발 흐름과 새 애플리케이션에 포함된 에이전트 지침, 스킬, 클라우드 에이전트 작업 흐름을 활용하는 방법을 설명합니다.

<a name="running-your-application-locally"></a>
<!-- ## Running your application locally -->
## Running your application locally

<!-- When you work on an application locally, you usually want the web server, a queue worker, and Vite's asset server running at the same time. Start all three together with `laravel dev`: -->
로컬에서 애플리케이션을 개발할 때는 보통 웹 서버, 큐 워커, Vite 자산 서버를 동시에 실행합니다. `laravel dev`로 세 프로세스를 함께 시작하세요.

```shell
laravel dev
```

<!-- While `laravel dev` runs, saving a `.go` file, `go.mod`, `go.sum`, or `.env` rebuilds and restarts your server and queue worker, and refreshes your browser once the server is ready. Frontend edits in `resources/` hot-reload through Vite, and template edits in `resources/views/` reload the page automatically. -->
`laravel dev` 실행 중 `.go` 파일, `go.mod`, `go.sum`, `.env`를 저장하면 서버와 큐 워커를 다시 빌드하고 재시작하며, 서버가 준비되면 브라우저를 새로고침합니다. `resources/`의 프런트엔드 수정은 Vite로 핫 리로드되고, `resources/views/`의 템플릿 수정은 페이지를 자동으로 다시 로드합니다.

<!-- If you want to run a single process on its own, such as keeping Vite running while you restart the server by hand, use the individual scripts in `package.json`: -->
Vite를 계속 실행하면서 서버만 수동으로 재시작하는 등 개별 프로세스를 따로 실행하려면 `package.json`의 개별 스크립트를 사용하세요.

```shell
npm run dev:server
npm run dev:queue
npm run dev:vite
```

<!-- Run your application's [console commands](console.md) through the `laravel` CLI from any directory inside your project, such as `laravel migrate` or `laravel route:list`. In environments where the `laravel` CLI isn't installed, run commands through Go instead: -->
프로젝트 내부의 어느 디렉터리에서든 `laravel` CLI를 통해 `laravel migrate`, `laravel route:list` 같은 [console commands](console.md)를 실행할 수 있습니다. `laravel` CLI가 설치되지 않은 환경에서는 Go로 실행하세요.

```shell
go run . route:list
```

<a name="websockets"></a>
<!-- ### WebSockets -->
### WebSockets

<!-- If your application broadcasts events over WebSockets, run the local Reverb server in another terminal alongside `laravel dev`: -->
WebSocket으로 이벤트를 브로드캐스팅하는 애플리케이션은 다른 터미널에서 `laravel dev`와 함께 로컬 Reverb 서버를 실행하세요.

```shell
laravel reverb:start
```

<!-- To learn more about configuring the local server, check out the [WebSockets guide](websockets.md). -->
로컬 서버 설정에 관한 자세한 내용은 [WebSockets guide](websockets.md)를 확인하세요.

<a name="verification-commands"></a>
<!-- ### Verification commands -->
### Verification commands

<!-- Before opening a pull request or handing off a change, run your test suite, Go checks, and frontend checks to catch errors early: -->
풀 리퀘스트를 열거나 변경을 인계하기 전에 테스트 모음, Go 검사, 프런트엔드 검사를 실행해 오류를 미리 발견하세요.

```shell
go test ./...
gofmt -w .
go vet ./...
npm run types:check
npm run check
```

<!-- To focus on a single package or test while you iterate, pass a package path and `-run` filter to Go, such as `go test ./tests/feature -run TestPosts`. Go caches passing test runs when your Go files haven't changed, so pass `-count=1` when you want to force every test to run again after changing `.env`, environment variables, or external state: -->
개발 중 특정 패키지나 테스트만 실행하려면 `go test ./tests/feature -run TestPosts`처럼 패키지 경로와 `-run` 필터를 Go에 전달하세요. Go 파일이 바뀌지 않으면 성공한 테스트 실행 결과가 캐시되므로, `.env`, 환경 변수, 외부 상태를 변경한 뒤 모든 테스트를 강제로 다시 실행하려면 `-count=1`을 전달합니다.

```shell
go test -count=1 ./...
```

<!-- To automatically fix frontend lint and formatting issues, run `npm run check:fix`. To learn more about writing feature tests and configuring your test database, check out the [testing guide](testing.md). -->
프런트엔드 린트 및 서식 문제를 자동 수정하려면 `npm run check:fix`를 실행하세요. 기능 테스트 작성과 테스트 데이터베이스 설정은 [testing guide](testing.md)를 참고하세요.

<a name="developing-with-ai-agents"></a>
<!-- ## Developing with AI agents -->
## Developing with AI agents

<!-- Laravel's predictable package layout, explicit wiring, and fast test feedback loops give AI coding agents the context they need to write idiomatic code. Every new Laravel application includes project instructions and focused agent skills that tell an agent where packages belong, how your application is tested, and where to read the exact documentation for your installed framework version. -->
Laravel의 예측 가능한 패키지 배치, 명시적인 연결, 빠른 테스트 피드백은 AI 코딩 에이전트가 관례에 맞는 코드를 작성하는 데 필요한 맥락을 제공합니다. 새 Laravel 애플리케이션에는 패키지 위치, 테스트 방법, 설치한 프레임워크 버전에 맞는 문서 위치를 알려 주는 프로젝트 지침과 용도별 에이전트 스킬이 포함됩니다.

<a name="project-instructions-and-skills"></a>
<!-- ### Project instructions and skills -->
### Project instructions and skills

<!-- At the root of every new application, you'll find two instruction files and a `.agents/skills/` directory: -->
새 애플리케이션의 루트에는 두 개의 지침 파일과 `.agents/skills/` 디렉터리가 있습니다:

<!--
- `AGENTS.md` gives coding agents a concise overview of your application's layout, verification commands, and conventions, including resource-oriented handler packages, testing practices, and where new packages belong.
- `CLAUDE.md` imports `@AGENTS.md`, so tools that look for either file read the same instructions.
- `.agents/skills/` holds eight [Agent Skills](https://agentskills.io) that agents load on demand when working on specific areas of your application:
    - `writing-laravel-go-apps` helps agents locate the installed framework docs, organize packages by domain, write lean CRUD handler packages and sub-resources, extract reusable action functions in `actions/`, and follow Laravel for Go idioms.
    - `database-and-models` covers model structs, relationship tags and eager loading, forward-only migrations registered in `migrations.All`, framework table helpers, and factories in `database/factories/`.
    - `validation-and-input` covers typed body validation (`r.Validate` and `r.Bind`), query structs (`r.Query` and `r.QueryInto`), `validation.For` with `rule.Field`, `model.Unique`/`model.Exists`, and custom rules.
    - `auth-and-authorization` covers `auth.Session[models.User]`, `models.CurrentUser`, named auth routes, `auth.Ability` policy functions, and `auth.Authorize` checks.
    - `queues-and-workflows` covers choosing between background tasks, queued jobs, durable workflows, and events/listeners, explicit registration in `jobs.All`/`workflows.All`/`listeners.All`, deterministic workflow steps, and thin scheduled callbacks.
    - `testing-laravel-go-apps` guides agents through writing HTTP feature tests under `tests/feature/`, using `laraveltest.RefreshDatabase` and factories, faking subsystems, and testing jobs, listeners, and scheduled logic directly with `client.Context()`.
    - `inertia-frontend` guides agents through building Inertia v3, React, TypeScript, and Tailwind CSS v4 pages, forms, shared props, and Vite Plus assets.
    - `upgrading-laravel-go` guides agents through upgrading `go.laravel.com`, reading the new release's bundled `docs/upgrade.md`, applying applicable breaking-change migrations, and verifying tests.
-->
- `AGENTS.md`는 코딩 에이전트에게 애플리케이션의 구조, 검증 명령어, 규칙을 간략히 설명하며, 리소스 중심의 핸들러 패키지, 테스트 방식, 새 패키지를 배치할 위치도 다룹니다.
- `CLAUDE.md`는 `@AGENTS.md`를 가져오므로, 두 파일 중 어느 파일을 찾는 도구든 동일한 지침을 읽습니다.
- `.agents/skills/`에는 에이전트가 애플리케이션의 특정 영역에서 작업할 때 필요에 따라 로드하는 8개의 [Agent Skills](https://agentskills.io)가 있습니다:
    - `writing-laravel-go-apps`는 에이전트가 설치된 프레임워크 문서를 찾고, 도메인별로 패키지를 구성하고, 간결한 CRUD 핸들러 패키지와 하위 리소스를 작성하고, `actions/`에 재사용 가능한 액션 함수를 추출하고, Laravel for Go의 관용적인 작성 방식을 따르도록 돕습니다.
    - `database-and-models`는 모델 구조체, 관계 태그와 즉시 로딩, `migrations.All`에 등록된 정방향 전용 마이그레이션, 프레임워크 테이블 헬퍼, `database/factories/`의 팩토리를 다룹니다.
    - `validation-and-input`는 타입 기반 본문 유효성 검사(`r.Validate` 및 `r.Bind`), 쿼리 구조체(`r.Query` 및 `r.QueryInto`), `validation.For`와 `rule.Field`의 함께 사용, `model.Unique`/`model.Exists`, 사용자 정의 규칙을 다룹니다.
    - `auth-and-authorization`는 `auth.Session[models.User]`, `models.CurrentUser`, 이름이 지정된 인증 라우트, `auth.Ability` 정책 함수, `auth.Authorize` 검사를 다룹니다.
    - `queues-and-workflows`는 백그라운드 작업, 큐에 등록된 작업, 영속적 워크플로, 이벤트/리스너 중 선택하는 방법, `jobs.All`/`workflows.All`/`listeners.All`에서의 명시적 등록, 결정론적 워크플로 단계, 간결한 예약 콜백을 다룹니다.
    - `testing-laravel-go-apps`는 에이전트가 `tests/feature/` 아래에 HTTP 기능 테스트를 작성하고, `laraveltest.RefreshDatabase`와 팩토리를 사용하고, 하위 시스템을 페이크로 대체하고, `client.Context()`로 작업, 리스너, 예약된 로직을 직접 테스트하도록 안내합니다.
    - `inertia-frontend`는 에이전트가 Inertia v3, React, TypeScript, Tailwind CSS v4 페이지, 폼, 공유 props, Vite Plus 에셋을 만들도록 안내합니다.
    - `upgrading-laravel-go`는 에이전트가 `go.laravel.com`를 업그레이드하고, 새 릴리스에 포함된 `docs/upgrade.md`를 읽고, 해당하는 호환성이 깨지는 변경 사항에 대한 마이그레이션을 적용하고, 테스트를 검증하도록 안내합니다.

<!-- Update `AGENTS.md` and `.agents/skills/` as your application grows. Add notes about your domain terminology, custom services in `services/services.go`, and internal conventions so every agent session follows your team's patterns. -->
애플리케이션이 성장함에 따라 `AGENTS.md`와 `.agents/skills/`를 업데이트하세요. 모든 에이전트 세션이 팀의 패턴을 따르도록 도메인 용어, `services/services.go`의 사용자 정의 서비스, 내부 규칙에 대한 설명을 추가하세요.

<a name="version-matched-framework-documentation"></a>
<!-- ### Version-matched framework documentation -->
### Version-matched framework documentation

<!-- Because Laravel for Go evolves quickly, an AI agent that relies on memorized training data or web searches can guess outdated signatures or confuse APIs from other frameworks. To prevent that, the `go.laravel.com` module bundles the complete Markdown guides for the exact version your application depends on. -->
Go용 Laravel은 빠르게 발전하므로, 학습 데이터나 웹 검색에 의존하는 AI 에이전트가 오래된 시그니처를 추측하거나 다른 프레임워크의 API와 혼동할 수 있습니다. 이를 방지하기 위해 `go.laravel.com` 모듈에는 애플리케이션이 의존하는 정확한 버전의 전체 Markdown 가이드가 포함됩니다.

<!-- The `writing-laravel-go-apps` skill includes a small helper script that prints the path to the installed documentation directory for your current `go.mod`: -->
`writing-laravel-go-apps` 스킬에는 현재 `go.mod`에 맞는 설치된 문서 디렉터리 경로를 출력하는 작은 헬퍼 스크립트가 있습니다.

```shell
.agents/skills/writing-laravel-go-apps/scripts/docs-path.sh
```

<!-- Agents run this script to read `<docs>/documentation.md` and open the exact guide for the feature they're working on before writing code. You can run the script yourself anytime you want to search or browse the offline guides that match your application's installed version. -->
에이전트는 코드를 작성하기 전에 이 스크립트를 실행해 `<docs>/documentation.md`를 읽고 작업할 기능의 정확한 가이드를 엽니다. 설치된 애플리케이션 버전과 일치하는 오프라인 가이드를 검색하거나 살펴보고 싶을 때 직접 이 스크립트를 실행할 수도 있습니다.

<a name="developing-with-cloud-agents"></a>
<!-- ### Developing with cloud agents -->
### Developing with cloud agents

<!-- Alongside local development, Laravel for Go pairs well with cloud coding agents such as [Amp](https://ampcode.com), [Cursor](https://cursor.com), and [Devin](https://devin.ai). Running several cloud agents in parallel lets you move through features, refactors, and bug fixes far faster than working serially on one branch at a time: -->
Go용 Laravel은 로컬 개발뿐 아니라 [Amp](https://ampcode.com), [Cursor](https://cursor.com), [Devin](https://devin.ai) 같은 클라우드 코딩 에이전트와도 잘 맞습니다. 여러 클라우드 에이전트를 병렬 실행하면 한 번에 브랜치 하나에서 순서대로 작업할 때보다 기능 개발, 리팩터링, 버그 수정을 훨씬 빠르게 진행할 수 있습니다.

<!--
- **Parallel progress across features.** You can assign independent tasks to separate cloud agents at once, such as adding a resource endpoint, writing a background job, and updating an Inertia page, then review pull requests as they finish.
- **Fast verification before you review.** Go's fast compilation, `go vet`, TypeScript's type checker, and Laravel's isolated database feature tests give remote agents clear, objective feedback. Paired with `AGENTS.md`, `.agents/skills/`, and the bundled version-matched docs, a cloud agent can implement a feature, run `go test ./...` and `npm run check`, fix any issues on its own, and open a ready-to-review pull request.
- **Live review on every pull request.** When you host your application on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud), preview environments build and deploy every pull request automatically. You can test an agent's work in a real browser at a live preview URL before merging, without even checking out the branch locally.
-->
- **기능별 병렬 진행.** 리소스 엔드포인트 추가, 백그라운드 잡 작성, Inertia 페이지 갱신처럼 독립적인 작업을 여러 클라우드 에이전트에 동시에 할당하고, 완료되는 풀 리퀘스트를 검토할 수 있습니다.
- **리뷰 전에 빠르게 검증.** Go의 빠른 컴파일, `go vet`, TypeScript 타입 검사기, Laravel의 격리된 데이터베이스 기능 테스트는 원격 에이전트에 명확하고 객관적인 피드백을 제공합니다. `AGENTS.md`, `.agents/skills/`, 버전이 일치하는 동봉 문서와 함께 활용하면 에이전트가 기능을 구현하고 `go test ./...`와 `npm run check`를 실행하며 문제를 직접 해결한 뒤 리뷰할 수 있는 풀 리퀘스트를 열 수 있습니다.
- **모든 풀 리퀘스트를 실제 환경에서 검토.** [Laravel Cloud](deployment.md#deploying-to-laravel-cloud)에 애플리케이션을 호스팅하면 미리보기 환경이 모든 풀 리퀘스트를 자동으로 빌드하고 배포합니다. 로컬에 브랜치를 체크아웃하지 않고도 병합 전에 실제 브라우저와 미리보기 URL에서 에이전트의 작업을 테스트할 수 있습니다.

<!-- To get the most out of parallel cloud agents, keep your tests fast and self-contained using [`RefreshDatabase`](testing.md#refreshing-the-database) and subsystem fakes, keep `AGENTS.md` current as your architecture grows, and split features into clear, independent tasks that agents can verify end to end. -->
병렬 클라우드 에이전트를 충분히 활용하려면 [`RefreshDatabase`](testing.md#refreshing-the-database)와 하위 시스템의 가짜 구현으로 테스트를 빠르고 독립적으로 유지하고, 아키텍처가 성장할 때 `AGENTS.md`를 갱신하며, 에이전트가 처음부터 끝까지 검증할 수 있는 명확하고 독립적인 작업으로 기능을 나누세요.
