<!-- # Upgrading -->
# Upgrading

<!--
- [Introduction](#introduction)
- [How upgrades work](#how-upgrades-work)
- [Running an upgrade](#running-an-upgrade)
- [Adding the upgrade skill to an existing application](#adding-the-upgrade-skill-to-an-existing-application)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [How upgrades work](#how-upgrades-work)
- [Running an upgrade](#running-an-upgrade)
- [Adding the upgrade skill to an existing application](#adding-the-upgrade-skill-to-an-existing-application)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!--
> [!WARNING]
> Laravel for Go is currently in beta. Releases before 1.0 may include breaking changes to APIs and configuration.
-->
> [!WARNING]
> Laravel for Go는 현재 베타 버전입니다. 1.0 이전 릴리스에는 API 및 설정에 대한 호환성이 깨지는 변경 사항이 포함될 수 있습니다.

<!-- Upgrading a Laravel for Go application is designed to be handled by your AI coding agent. Every release ships its own version-matched documentation inside the Go module, including a release-by-release upgrade log (`docs/upgrade.md`), and every new application includes an `upgrading-laravel-go` [Agent Skill](development.md#project-instructions-and-skills) that knows how to bump the module, migrate your codebase, and verify your test suite. -->
Laravel for Go 애플리케이션의 업그레이드는 AI 코딩 에이전트가 처리하도록 설계되었습니다. 모든 릴리스는 릴리스별 업그레이드 로그(`docs/upgrade.md`)를 비롯하여 해당 버전에 맞는 문서를 Go 모듈 내부에 포함하며, 모든 새 애플리케이션에는 모듈 버전을 올리고, 코드베이스를 마이그레이션하고, 테스트 스위트를 검증하는 방법을 아는 `upgrading-laravel-go` [Agent Skill](development.md#project-instructions-and-skills)이 포함됩니다.

<a name="how-upgrades-work"></a>
<!-- ## How upgrades work -->
## How upgrades work

<!-- Upgrades rely on two pieces working together: -->
업그레이드는 다음 두 요소가 함께 작동하는 방식으로 이루어집니다:

<!--
- **A bundled upgrade guide (`docs/upgrade.md`).** Alongside the [version-matched reference guides](development.md#version-matched-framework-documentation) inside `go.laravel.com`, each release bundles a `docs/upgrade.md` file listing every breaking API change, what to search for, before-and-after migration examples, and notable default or behavioral changes organized by release. Because it ships inside the module itself, your agent reads the exact instructions for the release you are upgrading to rather than relying on training data or guesswork.
- **The `upgrading-laravel-go` skill.** Every new application includes `.agents/skills/upgrading-laravel-go/SKILL.md`, which walks your coding agent through the full upgrade process from bumping `go.mod` to verifying your tests.
-->
- **함께 제공되는 업그레이드 가이드(`docs/upgrade.md`).** 각 릴리스에는 `go.laravel.com` 내부의 [version-matched reference guides](development.md#version-matched-framework-documentation)과 함께 `docs/upgrade.md` 파일이 포함됩니다. 이 파일에는 호환성이 깨지는 모든 API 변경 사항, 검색해야 할 항목, 마이그레이션 전후 예제, 주요 기본값 또는 동작 변경 사항이 릴리스별로 정리되어 있습니다. 모듈 자체에 포함되어 제공되므로 에이전트는 학습 데이터나 추측에 의존하는 대신 업그레이드 대상 릴리스의 정확한 지침을 읽습니다.
- **`upgrading-laravel-go` 스킬.** 모든 새 애플리케이션에는 `.agents/skills/upgrading-laravel-go/SKILL.md`이 포함되어 있으며, 이 파일은 `go.mod`의 버전을 올리는 것부터 테스트를 검증하는 것까지 전체 업그레이드 과정을 코딩 에이전트에 안내합니다.

<!-- Because `docs/upgrade.md` is organized chronologically by release, you can also jump across multiple releases in a single pass. Your agent applies every version section strictly newer than your starting version in order from oldest to newest. -->
`docs/upgrade.md`은 릴리스별로 시간순으로 정리되어 있으므로 한 번에 여러 릴리스를 건너뛰어 업그레이드할 수도 있습니다. 에이전트는 시작 버전보다 이후인 모든 버전 섹션을 오래된 버전부터 최신 버전 순서로 적용합니다.

<a name="running-an-upgrade"></a>
<!-- ## Running an upgrade -->
## Running an upgrade

<!-- Applications created with a recent starter kit already include `.agents/skills/upgrading-laravel-go/SKILL.md` and list it in `AGENTS.md`. To upgrade, ask your coding agent: -->
최근 스타터 키트로 생성한 애플리케이션에는 이미 `.agents/skills/upgrading-laravel-go/SKILL.md`이 포함되어 있으며 `AGENTS.md`에 나열되어 있습니다. 업그레이드하려면 코딩 에이전트에 다음과 같이 요청하세요:

```text
Upgrade Laravel to the latest version.
```

<!-- You may also ask for a specific release, such as "Upgrade Laravel to v0.2.0". Following the skill, your agent will: -->
"Laravel을 v0.2.0로 업그레이드해 줘"와 같이 특정 릴리스를 요청할 수도 있습니다. 에이전트는 스킬에 따라 다음 작업을 수행합니다:

<!--
1. Record the currently installed version of `go.laravel.com`.
2. Bump `go.laravel.com` in `go.mod` and run `go mod tidy`.
3. Locate the newly installed module's `docs/` directory and read `docs/upgrade.md` in full.
4. Search your application for every breaking change between your previous and target versions, apply the migrations that affect your code, and update any local `.agents/skills/` examples that changed.
5. Format, vet, and test your application (`gofmt`, `go vet ./...`, `go test ./...`, and `go run . route:list`), then report what changed along with any behavioral or `.env` defaults worth reviewing before you deploy.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
-->
1. 현재 설치된 `go.laravel.com` 버전을 기록합니다.
2. `go.mod`에서 `go.laravel.com` 버전을 올리고 `go mod tidy`을 실행합니다.
3. 새로 설치된 모듈의 `docs/` 디렉터리를 찾아 `docs/upgrade.md` 전체를 읽습니다.
4. 이전 버전과 대상 버전 사이의 모든 호환성을 깨뜨리는 변경 사항을 애플리케이션에서 찾아보고, 코드에 영향을 주는 마이그레이션을 적용하고, 변경된 로컬 `.agents/skills/` 예제를 업데이트합니다.
5. 애플리케이션의 코드 서식을 정리하고, 정적 분석과 테스트를 수행한 다음(`gofmt`, `go vet ./...`, `go test ./...`, `go run . route:list`), 변경 사항과 함께 배포 전에 검토할 만한 동작 또는 `.env` 기본값을 보고합니다.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
<!-- ## Adding the upgrade skill to an existing application -->
## Adding the upgrade skill to an existing application

<!-- If your application was created before the `upgrading-laravel-go` skill was added to the starter kit, paste the following prompt into your coding agent to install the skill, register it in `AGENTS.md`, and run the upgrade in one step: -->
`upgrading-laravel-go` 스킬이 스타터 키트에 추가되기 전에 애플리케이션을 생성했다면, 다음 프롬프트를 코딩 에이전트에 붙여 넣어 스킬 설치, `AGENTS.md`에 등록, 업그레이드 실행을 한 번에 진행하세요:

```text
Download https://raw.githubusercontent.com/laravel/go/0.x/.agents/skills/upgrading-laravel-go/SKILL.md into .agents/skills/upgrading-laravel-go/SKILL.md, list `upgrading-laravel-go` under the Skills section of AGENTS.md if it isn't already there, and then follow that skill to upgrade this application to the latest release of go.laravel.com.
```

<!-- Once `.agents/skills/upgrading-laravel-go/SKILL.md` is committed to your repository, future upgrades only need a quick prompt asking your agent to upgrade Laravel. -->
`.agents/skills/upgrading-laravel-go/SKILL.md`을 저장소에 커밋하고 나면, 이후 업그레이드는 에이전트에게 Laravel 업그레이드를 요청하는 짧은 프롬프트만으로 진행할 수 있습니다.
