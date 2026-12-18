<!-- # Development -->
# Development

- [Introduction](#introduction)
- [Running your application locally](#running-your-application-locally)
    - [Verification commands](#verification-commands)
- [Managing Cargo build artifacts and disk space](#managing-cargo-build-artifacts-and-disk-space)
    - [The shared build cache](#the-shared-build-cache)
    - [Faster, smaller development builds](#faster-smaller-development-builds)
    - [Cleaning up build artifacts](#cleaning-up-build-artifacts)
    - [Keeping Cargo caches lean](#keeping-cargo-caches-lean)
- [Developing with AI agents](#developing-with-ai-agents)
    - [Project instructions and skills](#project-instructions-and-skills)
    - [Version-matched framework documentation](#version-matched-framework-documentation)
    - [Developing with cloud agents](#developing-with-cloud-agents)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Day-to-day work on a Laravel for Rust application centers on a few tools: `laravel dev` for running your server, queue worker, and Vite together, Cargo for building and testing your backend, and the AI coding agents that can implement and verify features alongside you. Because Cargo compiles your dependencies from source, a few built-in defaults and habits make a large difference in how fast you iterate and how much disk space your machine keeps free. -->
Rust용 Laravel 애플리케이션의 일상적인 개발에는 몇 가지 도구를 주로 사용합니다. `laravel dev`는 서버, 큐 워커, Vite를 함께 실행하고, Cargo는 백엔드를 빌드하고 테스트하며, AI 코딩 에이전트는 개발자와 함께 기능을 구현하고 검증합니다. Cargo는 의존성을 소스에서 컴파일하므로 기본 제공 설정과 몇 가지 습관이 반복 개발 속도와 디스크 여유 공간에 큰 영향을 줍니다.

<!-- This guide covers your local development workflow, how new Laravel applications keep Cargo build artifacts under control, and how to take advantage of the built-in agent instructions, skills, and cloud-agent workflows. -->
이 가이드에서는 로컬 개발 흐름, 새 Laravel 애플리케이션이 Cargo 빌드 산출물을 관리하는 방식, 기본 제공 에이전트 지침과 스킬 및 클라우드 에이전트 작업 흐름을 활용하는 방법을 설명합니다.

<a name="running-your-application-locally"></a>
<!-- ## Running your application locally -->
## Running your application locally

<!-- When you work on an application locally, you usually want the web server, a queue worker, and Vite's asset server running at the same time. Start all three together with `laravel dev`: -->
로컬에서 애플리케이션을 개발할 때는 보통 웹 서버, 큐 워커, Vite 자산 서버를 동시에 실행합니다. `laravel dev`로 세 프로세스를 함께 시작하세요.

```shell
laravel dev
```

<!-- While `laravel dev` runs, saving a file in `src/`, `Cargo.toml`, `Cargo.lock`, or `.env` rebuilds and restarts your server and queue worker, and refreshes your browser once the server is ready. Frontend edits in `resources/` hot-reload through Vite, and template edits in `resources/views/` reload the page automatically. -->
`laravel dev` 실행 중 `src/`, `Cargo.toml`, `Cargo.lock`, `.env`의 파일을 저장하면 서버와 큐 워커를 다시 빌드하고 시작하며, 서버가 준비되면 브라우저를 새로고침합니다. `resources/`의 프런트엔드 수정은 Vite를 통해 핫 리로드되고, `resources/views/`의 템플릿 수정은 페이지를 자동으로 새로고침합니다.

<!-- If you want to run a single process on its own, such as keeping Vite running while you restart the server by hand, use the individual scripts in `package.json`: -->
Vite를 계속 실행하면서 서버만 수동으로 재시작하는 등 개별 프로세스를 따로 실행하려면 `package.json`의 개별 스크립트를 사용하세요.

```shell
npm run dev:server
npm run dev:queue
npm run dev:vite
```

<!-- Run your application's [console commands](console.md) through the `laravel` CLI from any directory inside your project, such as `laravel migrate` or `laravel route:list`. In environments where the `laravel` CLI isn't installed, run commands through Cargo instead: -->
프로젝트 내부의 어느 디렉터리에서든 `laravel migrate`나 `laravel route:list`처럼 `laravel` CLI로 애플리케이션의 [console commands](console.md)를 실행하세요. `laravel` CLI가 설치되지 않은 환경에서는 Cargo로 명령어를 실행하세요.

```shell
cargo run -- route:list
```

<a name="websockets"></a>
<!-- #### WebSockets -->
#### WebSockets

<!-- If your application broadcasts events over WebSockets, run the local Reverb server in another terminal alongside `laravel dev` after enabling Laravel's `reverb` feature: -->
애플리케이션이 WebSocket으로 이벤트를 브로드캐스트한다면 Laravel의 `reverb` 기능을 활성화한 뒤 다른 터미널에서 `laravel dev`와 함께 로컬 Reverb 서버를 실행하세요.

```shell
laravel reverb:start
```

<!-- To learn more about configuring the local server, check out the [WebSockets guide](websockets.md). -->
로컬 서버 설정에 관한 자세한 내용은 [WebSockets guide](websockets.md)를 확인하세요.

<a name="verification-commands"></a>
<!-- ### Verification commands -->
### Verification commands

<!-- Before opening a pull request or handing off a change, run your test suite, linter, and frontend checks to catch errors early: -->
풀 리퀘스트를 열거나 변경 사항을 전달하기 전에 테스트 스위트, 린터, 프런트엔드 검사를 실행해 오류를 일찍 발견하세요.

```shell
cargo test
cargo fmt
cargo clippy --all-targets
npm run types:check
npm run check
```

<!-- To focus on one test or module while you iterate, pass a name filter to Cargo, such as `cargo test posts`. To automatically fix frontend lint and formatting issues, run `npm run check:fix`. To learn more about writing feature tests and configuring your test database, check out the [testing guide](testing.md). -->
반복 개발 중 하나의 테스트나 모듈에 집중하려면 `cargo test posts`처럼 Cargo에 이름 필터를 전달하세요. 프런트엔드 린트와 서식 문제를 자동으로 수정하려면 `npm run check:fix`를 실행하세요. 기능 테스트 작성과 테스트 데이터베이스 설정은 [testing guide](testing.md)를 참고하세요.

<a name="managing-cargo-build-artifacts-and-disk-space"></a>
<!-- ## Managing Cargo build artifacts and disk space -->
## Managing Cargo build artifacts and disk space

<!-- Cargo compiles every crate in your dependency graph from source, including the framework, database drivers, and async runtime. If you work on several Laravel applications, switch between Git worktrees, or alternate between debug and release builds, compiled artifacts can grow to tens of gigabytes on disk. New Laravel applications ship with two defaults that reduce that footprint right away, and a handful of Cargo habits keep disk usage predictable over time. -->
Cargo는 프레임워크, 데이터베이스 드라이버, 비동기 런타임을 포함해 의존성 그래프의 모든 crate를 소스에서 컴파일합니다. 여러 Laravel 애플리케이션을 개발하거나, Git worktree를 전환하거나, 디버그와 릴리스 빌드를 번갈아 실행하면 컴파일 산출물이 디스크에서 수십 GB까지 커질 수 있습니다. 새 Laravel 애플리케이션은 이 용량을 즉시 줄여 주는 두 가지 기본 설정을 제공하며, 몇 가지 Cargo 사용 습관으로 장기간 디스크 사용량을 예측 가능하게 유지할 수 있습니다.

<a name="the-shared-build-cache"></a>
<!-- ### The shared build cache -->
### The shared build cache

<!-- By default, Cargo compiles a separate copy of every dependency inside each project's `target/` directory. If you build three Laravel applications on the same machine, Cargo would normally compile and store the entire dependency tree three separate times. -->
기본적으로 Cargo는 각 프로젝트의 `target/` 디렉터리 안에 모든 의존성을 별도로 컴파일합니다. 같은 컴퓨터에서 Laravel 애플리케이션 세 개를 빌드하면 일반적으로 전체 의존성 트리를 세 번 따로 컴파일하고 저장합니다.

<!-- To avoid that duplication, every new Laravel application includes a `.cargo/config.toml` file that points Cargo's intermediate build directory at a single shared location: -->
이러한 중복을 피하도록 모든 새 Laravel 애플리케이션에는 Cargo의 중간 빌드 디렉터리를 하나의 공유 위치로 지정하는 `.cargo/config.toml` 파일이 포함됩니다.

```toml
[build]
build-dir = "{cargo-cache-home}/build/laravel-rust"
```

<!-- With this setting in place, Cargo stores compiled dependencies and intermediate artifacts in one shared directory under your Cargo cache home (`~/.cargo/build/laravel-rust` on macOS and Linux by default). Each application's own `target/` directory stays small because it holds only your project's final binaries. -->
이 설정을 사용하면 Cargo는 컴파일한 의존성과 중간 산출물을 Cargo 캐시 홈 아래의 공유 디렉터리에 저장합니다(macOS와 Linux의 기본값은 `~/.cargo/build/laravel-rust`). 각 애플리케이션의 `target/` 디렉터리에는 프로젝트의 최종 바이너리만 들어가므로 크기가 작게 유지됩니다.

<!-- When you create a second Laravel application, or check out a new Git worktree for a feature branch, Cargo reuses the dependencies it already compiled. A fresh build compiles your application's own code in seconds instead of rebuilding the entire dependency graph and writing another gigabyte or more to disk. -->
두 번째 Laravel 애플리케이션을 만들거나 기능 브랜치용 새 Git worktree를 체크아웃하면 Cargo가 이미 컴파일한 의존성을 재사용합니다. 새 빌드에서는 전체 의존성 그래프를 다시 빌드하고 디스크에 1GB 이상을 추가로 쓰는 대신 애플리케이션 자체 코드만 몇 초 만에 컴파일합니다.

<!-- If you'd rather keep an application's build artifacts isolated inside its own `target/` directory, remove the `build-dir` line from `.cargo/config.toml`. -->
애플리케이션의 빌드 산출물을 자체 `target/` 디렉터리에 격리하려면 `.cargo/config.toml`의 `build-dir` 줄을 제거하세요.

<a name="faster-smaller-development-builds"></a>
<!-- ### Faster, smaller development builds -->
### Faster, smaller development builds

<!-- Full debug symbols for every third-party crate make development builds much slower to link and far larger on disk. Every new application trims debug information in `Cargo.toml` while keeping readable stack traces for your own code: -->
모든 외부 crate의 전체 디버그 심볼을 포함하면 개발 빌드의 링크 시간이 크게 늘고 디스크 사용량도 커집니다. 새 애플리케이션은 자체 코드의 읽기 쉬운 스택 추적을 유지하면서 `Cargo.toml`에서 디버그 정보를 줄입니다.

```toml
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
debug = false
```

<!-- `debug = "line-tables-only"` keeps file names and line numbers in panics and backtraces for your application without writing full variable debug tables. Setting `debug = false` for `[profile.dev.package."*"]` omits debug symbols for third-party crates altogether. -->
`debug = "line-tables-only"`는 전체 변수 디버그 테이블을 쓰지 않으면서 애플리케이션의 panic과 backtrace에 파일명과 줄 번호를 유지합니다. `[profile.dev.package."*"]`에 `debug = false`를 설정하면 외부 crate의 디버그 심볼을 완전히 제외합니다.

<!-- If you attach a native debugger such as `lldb` or `gdb` and want to inspect local variables inside your application, change `debug = "line-tables-only"` to `debug = true` while you debug, then switch it back when you're done. -->
`lldb`나 `gdb` 같은 네이티브 디버거를 연결해 애플리케이션 내부의 지역 변수를 조사하려면 디버깅하는 동안 `debug = "line-tables-only"`를 `debug = true`로 바꾸고, 완료한 뒤 원래대로 돌리세요.

<a name="cleaning-up-build-artifacts"></a>
<!-- ### Cleaning up build artifacts -->
### Cleaning up build artifacts

<!-- Over time, updating Rust toolchains, upgrading dependencies, or switching feature flags leaves older compiled artifacts in your build cache. Before deleting anything, preview what `cargo clean` would remove and how much space it will reclaim: -->
시간이 지나 Rust 툴체인이나 의존성을 업데이트하고 기능 플래그를 바꾸면 빌드 캐시에 오래된 컴파일 산출물이 남습니다. 삭제하기 전에 `cargo clean`이 제거할 항목과 확보할 공간을 미리 확인하세요.

```shell
cargo clean --dry-run
```

<!-- To clear only your current application's compiled artifacts while leaving compiled dependencies intact in the shared cache, pass `--workspace`: -->
공유 캐시의 컴파일된 의존성을 유지하면서 현재 애플리케이션의 컴파일 산출물만 지우려면 `--workspace`를 전달하세요.

```shell
cargo clean --workspace
```

<!-- If you ran local production builds with `cargo build --release` and want to reclaim that space without affecting development builds, clean the release profile alone: -->
`cargo build --release`로 로컬 프로덕션 빌드를 실행했고 개발 빌드에 영향을 주지 않으면서 공간을 확보하려면 릴리스 프로필만 정리하세요.

```shell
cargo clean --release
```

<!-- When you want to wipe both your project's `target/` directory and the entire shared build cache at `~/.cargo/build/laravel-rust`, run `cargo clean` with no flags: -->
프로젝트의 `target/` 디렉터리와 `~/.cargo/build/laravel-rust`의 공유 빌드 캐시 전체를 모두 지우려면 플래그 없이 `cargo clean`을 실행하세요.

```shell
cargo clean
```

<!--
> [!WARNING]
> Because `.cargo/config.toml` points `build-dir` at `~/.cargo/build/laravel-rust`, running `cargo clean` with no flags deletes the shared build cache for every Laravel application on your machine. The next build of any application will recompile its dependencies from scratch. Use `cargo clean --workspace` when you only want to clean your current project.
-->
> [!WARNING]
> `.cargo/config.toml`에서 `build-dir`이(가) `~/.cargo/build/laravel-rust`을(를) 가리키도록 설정하므로, 플래그 없이 `cargo clean`을(를) 실행하면 컴퓨터에 있는 모든 Laravel 애플리케이션의 공유 빌드 캐시가 삭제됩니다. 이후 어떤 애플리케이션이든 다음에 빌드할 때는 의존성을 처음부터 다시 컴파일합니다. 현재 프로젝트만 정리하려면 `cargo clean --workspace`을(를) 사용하세요.

<a name="keeping-cargo-caches-lean"></a>
<!-- ### Keeping Cargo caches lean -->
### Keeping Cargo caches lean

<!-- A few habits keep Cargo from filling your drive over months of work: -->
몇 가지 습관을 들이면 여러 달 작업해도 Cargo가 드라이브를 가득 채우지 않도록 할 수 있습니다.

<!--
- **Clear the shared cache after Rust upgrades.** Each `rustup update` produces a new set of compiled artifacts alongside the old toolchain's artifacts. Running `cargo clean` once after updating Rust removes the stale files right away.
- **Remove old Rust toolchains.** If you install nightly or pinned toolchains alongside stable, list what's installed with `rustup toolchain list` and remove ones you no longer need with `rustup toolchain remove <name>`.
- **Enable only the Cargo features you use.** Optional drivers in `Cargo.toml`, such as `database-mysql`, `redis`, `s3`, or `sqs`, each pull in additional crates. Removing features your application doesn't use trims both compile times and cache size.
- **Avoid local release builds unless you need them.** Release builds compile a separate optimized copy of your entire dependency graph. Rely on development builds locally, and let your CI pipeline or [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) handle release builds when you deploy.
- **Keep an eye on Cargo's cache directories.** Alongside `~/.cargo/build/laravel-rust`, Cargo stores downloaded crate archives and unpacked sources in `~/.cargo/registry`. If disk space gets tight, inspect both directories to see where space has accumulated.
-->
- **Rust 업그레이드 후 공유 캐시를 정리하세요.** `rustup update`를 실행할 때마다 이전 툴체인 산출물 옆에 새 컴파일 산출물이 생성됩니다. Rust를 업데이트한 후 `cargo clean`을 한 번 실행하면 오래된 파일을 즉시 제거합니다.
- **오래된 Rust 툴체인을 제거하세요.** stable과 함께 nightly나 특정 버전의 툴체인을 설치했다면 `rustup toolchain list`로 목록을 확인하고 필요 없어진 툴체인을 `rustup toolchain remove <name>`으로 제거하세요.
- **사용하는 Cargo 기능만 활성화하세요.** `Cargo.toml`의 `database-mysql`, `redis`, `s3`, `sqs` 같은 선택적 드라이버는 각각 추가 crate를 가져옵니다. 사용하지 않는 기능을 제거하면 컴파일 시간과 캐시 크기가 모두 줄어듭니다.
- **필요한 경우에만 로컬 릴리스 빌드를 실행하세요.** 릴리스 빌드는 전체 의존성 그래프의 최적화된 사본을 별도로 컴파일합니다. 로컬에서는 개발 빌드를 사용하고, 배포할 때 CI 파이프라인이나 [Laravel Cloud](deployment.md#deploying-to-laravel-cloud)가 릴리스 빌드를 처리하도록 하세요.
- **Cargo 캐시 디렉터리를 확인하세요.** Cargo는 `~/.cargo/build/laravel-rust` 외에 `~/.cargo/registry`에 다운로드한 crate 아카이브와 압축을 푼 소스를 저장합니다. 디스크 공간이 부족하면 두 디렉터리를 살펴보고 공간이 어디에 쌓였는지 확인하세요.

<a name="developing-with-ai-agents"></a>
<!-- ## Developing with AI agents -->
## Developing with AI agents

<!-- Laravel's predictable directory layout, strong static typing, and built-in test helpers give AI coding agents the context they need to write idiomatic code. Every new Laravel application includes project instructions and focused agent skills that tell an agent where files belong, how your application is tested, and where to read the exact documentation for your installed framework version. -->
Laravel의 예측 가능한 디렉터리 구조, 강력한 정적 타입, 내장 테스트 도우미는 AI 코딩 에이전트가 관용적인 코드를 작성하는 데 필요한 문맥을 제공합니다. 모든 새 Laravel 애플리케이션에는 파일을 배치할 위치, 테스트 방법, 설치된 프레임워크 버전의 정확한 문서를 읽을 위치를 안내하는 프로젝트 지침과 특정 작업에 집중한 에이전트 스킬이 포함됩니다.

<a name="project-instructions-and-skills"></a>
<!-- ### Project instructions and skills -->
### Project instructions and skills

<!-- At the root of every new application, you'll find two instruction files and a `.agents/skills/` directory: -->
새로 생성한 모든 애플리케이션의 루트에는 두 개의 지침 파일과 `.agents/skills/` 디렉터리가 있습니다:

<!--
- `AGENTS.md` gives coding agents a concise overview of your application's layout, verification commands, and conventions, including resource-oriented handlers, testing practices, and where new code belongs.
- `CLAUDE.md` imports `@AGENTS.md`, so tools that look for either file read the same instructions.
- `.agents/skills/` holds eight [Agent Skills](https://agentskills.io) that agents load on demand when working on specific areas of your application:
    - `writing-laravel-rust-apps` helps agents locate the installed framework docs, organize code by domain, write lean CRUD handlers and sub-resources, extract reusable action functions under `src/actions/`, and follow Laravel for Rust idioms.
    - `database-and-models` covers `#[model]` structs, typed column queries, eager-loaded relationships, forward-only migrations, framework table macros, and keeping each model's policy and factory in the same file.
    - `validation-and-input` covers typed body validation (`Valid<T>` and `#[laravel::input]`), lenient query structs (`Query<T>` and `#[laravel::query]`), required authorization attributes, and custom validation rules.
    - `auth-and-authorization` covers `Authenticatable` users, `#[laravel::auth::page(...)]` routes, `Authenticated<User>`, `#[policy]` structs, and compile-time-checked `user.authorize(...)` checks.
    - `queues-and-workflows` covers choosing between tasks, queued jobs, durable workflows, and events/listeners, declaring modules so attributes are discovered, deterministic workflow steps, and thin scheduled callbacks.
    - `testing-laravel-rust-apps` guides agents through writing HTTP feature tests under `tests/`, using `refresh_database` and model factories, faking subsystems, and testing jobs, listeners, and scheduled logic directly.
    - `inertia-frontend` guides agents through building Inertia v3, React, TypeScript, and Tailwind CSS v4 pages, forms, shared props, and Vite Plus assets.
    - `upgrading-laravel-rust` guides agents through upgrading `laravel-rust`, reading the new release's bundled `docs/upgrade.md`, applying applicable breaking-change migrations, and verifying clippy and tests.
-->
- `AGENTS.md`은(는) 코딩 에이전트에게 애플리케이션의 구조, 검증 명령어, 규칙을 간결하게 설명하며, 리소스 중심 핸들러, 테스트 방식, 새 코드를 배치할 위치 등을 포함합니다.
- `CLAUDE.md`은(는) `@AGENTS.md`을(를) 가져오므로, 두 파일 중 어느 것을 찾는 도구든 동일한 지침을 읽습니다.
- `.agents/skills/`에는 에이전트가 애플리케이션의 특정 영역에서 작업할 때 필요에 따라 로드하는 8개의 [Agent Skills](https://agentskills.io)이(가) 있습니다:
    - `writing-laravel-rust-apps`은(는) 에이전트가 설치된 프레임워크 문서를 찾고, 도메인별로 코드를 구성하고, 간결한 CRUD 핸들러와 하위 리소스를 작성하고, 재사용 가능한 액션 함수를 `src/actions/` 아래에 추출하고, Laravel for Rust의 관용적인 패턴을 따르도록 돕습니다.
    - `database-and-models`은(는) `#[model]` 구조체, 타입이 지정된 컬럼 쿼리, 즉시 로딩된 관계, 순방향 전용 마이그레이션, 프레임워크 테이블 매크로, 각 모델의 정책과 팩토리를 같은 파일에 두는 방식을 다룹니다.
    - `validation-and-input`은(는) 타입이 지정된 본문 유효성 검사(`Valid<T>` 및 `#[laravel::input]`), 엄격하지 않은 쿼리 구조체(`Query<T>` 및 `#[laravel::query]`), 필수 인가 속성, 사용자 정의 유효성 검사 규칙을 다룹니다.
    - `auth-and-authorization`은(는) `Authenticatable` 사용자, `#[laravel::auth::page(...)]` 라우트, `Authenticated<User>`, `#[policy]` 구조체, 컴파일 시점에 검증되는 `user.authorize(...)` 검사를 다룹니다.
    - `queues-and-workflows`은(는) 태스크, 대기열 작업, 내구성 있는 워크플로, 이벤트/리스너 중에서 선택하는 방법, 속성이 발견되도록 모듈을 선언하는 방법, 결정론적 워크플로 단계, 간결한 예약 콜백을 다룹니다.
    - `testing-laravel-rust-apps`은(는) 에이전트가 `tests/` 아래에 HTTP 기능 테스트를 작성하고, `refresh_database` 및 모델 팩토리를 사용하고, 하위 시스템을 가짜 구현으로 대체하고, 작업, 리스너, 예약된 로직을 직접 테스트하도록 안내합니다.
    - `inertia-frontend`은(는) 에이전트가 Inertia v3, React, TypeScript, Tailwind CSS v4 페이지, 폼, 공유 props, Vite Plus 에셋을 구축하도록 안내합니다.
    - `upgrading-laravel-rust`은(는) 에이전트가 `laravel-rust`을(를) 업그레이드하고, 새 릴리스에 포함된 `docs/upgrade.md`을(를) 읽고, 해당하는 호환성 파괴 변경 사항에 대한 마이그레이션을 적용하고, clippy와 테스트를 통해 검증하도록 안내합니다.

<!-- Update `AGENTS.md` and `.agents/skills/` as your application grows. Add notes about your domain terminology, custom services, and internal conventions so every agent session follows your team's patterns. -->
애플리케이션이 성장함에 따라 `AGENTS.md` 및 `.agents/skills/`을(를) 업데이트하세요. 모든 에이전트 세션이 팀의 패턴을 따르도록 도메인 용어, 사용자 정의 서비스, 내부 규칙에 관한 설명을 추가하세요.

<a name="version-matched-framework-documentation"></a>
<!-- ### Version-matched framework documentation -->
### Version-matched framework documentation

<!-- Because Laravel for Rust evolves quickly, an AI agent that relies on memorized training data or web searches can guess outdated signatures or confuse APIs from other frameworks. To prevent that, the `laravel-rust` crate bundles the complete Markdown guides for the exact version your application depends on. -->
Rust용 Laravel은 빠르게 발전하므로 학습 데이터나 웹 검색에 의존하는 AI 에이전트는 오래된 시그니처를 추측하거나 다른 프레임워크의 API와 혼동할 수 있습니다. 이를 방지하기 위해 `laravel-rust` crate는 애플리케이션이 의존하는 정확한 버전의 Markdown 가이드 전체를 포함합니다.

<!-- The `writing-laravel-rust-apps` skill includes a small helper script that prints the path to the installed documentation directory for your current `Cargo.lock`: -->
`writing-laravel-rust-apps` 스킬에는 현재 `Cargo.lock`에 설치된 문서 디렉터리의 경로를 출력하는 작은 헬퍼 스크립트가 포함되어 있습니다:

```shell
node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs
```

<!-- Agents run this script to read `<docs>/documentation.md` and open the exact guide for the feature they're working on before writing code. You can run the script yourself anytime you want to search or browse the offline guides that match your application's installed version. -->
에이전트는 코드를 작성하기 전에 이 스크립트를 실행하여 `<docs>/documentation.md`을 읽고 작업 중인 기능에 해당하는 정확한 가이드를 엽니다. 애플리케이션에 설치된 버전과 일치하는 오프라인 가이드를 검색하거나 살펴보고 싶을 때 언제든지 직접 스크립트를 실행할 수 있습니다.

<a name="developing-with-cloud-agents"></a>
<!-- ### Developing with cloud agents -->
### Developing with cloud agents

<!-- You can build Laravel for Rust applications locally on your laptop, and the shared build cache makes local iteration much smoother. Even so, the best day-to-day experience with Laravel for Rust comes from leaning into cloud coding agents, such as [Amp](https://ampcode.com), [Cursor](https://cursor.com), and [Devin](https://devin.ai), and running several of them in parallel. -->
노트북에서 Rust용 Laravel 애플리케이션을 로컬로 빌드할 수 있으며, 공유 빌드 캐시 덕분에 반복 개발이 훨씬 원활해집니다. 그래도 Rust용 Laravel의 일상적인 개발을 가장 쾌적하게 진행하려면 [Amp](https://ampcode.com), [Cursor](https://cursor.com), [Devin](https://devin.ai) 같은 클라우드 코딩 에이전트를 적극 활용하고 여러 에이전트를 병렬로 실행하는 것이 좋습니다.

<!-- Rust's compiler catches a wide class of bugs before your code ever runs, though compiling large dependency graphs and running full test suites locally takes disk space, CPU, and time. Running that work in parallel cloud agents lets you keep the compiler's guarantees without fighting disk space or waiting on local builds: -->
Rust 컴파일러는 코드가 실행되기 전에 다양한 버그를 발견하지만, 큰 의존성 그래프의 컴파일과 전체 테스트의 로컬 실행에는 디스크 공간, CPU, 시간이 필요합니다. 이 작업을 클라우드 에이전트에서 병렬로 실행하면 공간을 관리하거나 로컬 빌드를 기다리는 부담 없이 컴파일러의 보장을 유지할 수 있습니다.

<!--
- **No local disk space or hardware strain.** Cloud sandboxes handle compilation, build caches, and test databases on remote machines, so you aren't constantly managing gigabytes of Cargo artifacts or listening to laptop fans spin while you work.
- **Parallel progress instead of waiting on builds.** Rather than sitting through one compile-and-test cycle at a time on a single branch, you can assign three or four independent tasks to separate cloud agents at once, such as adding a resource endpoint, writing a background job, and updating an Inertia page, and review pull requests as they arrive.
- **Fast verification before you review.** Rust's type checker, `cargo clippy`, TypeScript's type checker, and Laravel's isolated database feature tests give remote agents fast, objective feedback. Paired with `AGENTS.md`, `.agents/skills/`, and the bundled version-matched docs, a cloud agent can implement a feature, run `cargo test` and `npm run check`, resolve compiler or test failures on its own, and open a ready-to-review pull request.
- **Live review on every pull request.** When you host your application on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud), preview environments build and deploy every pull request automatically. You can test an agent's work in a real browser at a live preview URL before merging, without even checking out the branch locally.
-->
- **로컬 디스크와 하드웨어의 부담이 줄어듭니다.** 클라우드 샌드박스는 원격 컴퓨터에서 컴파일, 빌드 캐시, 테스트 데이터베이스를 처리하므로 개발 중 수 GB의 Cargo 산출물을 계속 관리하거나 노트북 팬 소음을 들을 필요가 없습니다.
- **빌드를 기다리는 동안에도 병렬로 진행합니다.** 한 브랜치에서 컴파일과 테스트를 한 번씩 기다리는 대신, 리소스 엔드포인트 추가, 백그라운드 잡 작성, Inertia 페이지 수정처럼 독립적인 작업 서너 개를 별도의 클라우드 에이전트에 동시에 맡기고 풀 리퀘스트가 도착하는 대로 검토할 수 있습니다.
- **리뷰 전에 빠르게 검증합니다.** Rust 타입 검사기, `cargo clippy`, TypeScript 타입 검사기, Laravel의 격리된 데이터베이스 기능 테스트는 원격 에이전트에게 빠르고 객관적인 피드백을 줍니다. `AGENTS.md`, `.agents/skills/`, 버전이 일치하는 번들 문서와 함께 사용하면 클라우드 에이전트가 기능을 구현하고 `cargo test`와 `npm run check`를 실행하며 컴파일러나 테스트 오류를 스스로 해결한 뒤 리뷰할 준비가 된 풀 리퀘스트를 열 수 있습니다.
- **모든 풀 리퀘스트를 실제 환경에서 검토합니다.** 애플리케이션을 [Laravel Cloud](deployment.md#deploying-to-laravel-cloud)에서 호스팅하면 미리보기 환경이 모든 풀 리퀘스트를 자동으로 빌드하고 배포합니다. 로컬에서 브랜치를 체크아웃하지 않고도 병합 전에 실제 브라우저로 미리보기 URL에서 에이전트의 작업을 테스트할 수 있습니다.

<!-- To get the most out of parallel cloud agents, keep your tests fast and self-contained using [`refresh_database`](testing.md#refreshing-the-database) and subsystem fakes, keep `AGENTS.md` current as your architecture grows, and split features into clear, independent tasks that agents can verify end to end. -->
병렬 클라우드 에이전트를 최대한 활용하려면 [`refresh_database`](testing.md#refreshing-the-database)와 하위 시스템 fake로 테스트를 빠르고 독립적으로 유지하고, 아키텍처가 성장하면 `AGENTS.md`를 갱신하며, 에이전트가 처음부터 끝까지 검증할 수 있는 명확하고 독립적인 작업으로 기능을 나누세요.
