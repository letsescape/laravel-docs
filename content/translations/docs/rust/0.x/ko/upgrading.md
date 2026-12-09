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
> Laravel for Rust is currently in beta. Releases before 1.0 may include breaking changes to APIs and configuration.
-->
> [!WARNING]
> Laravel for Rust는 현재 베타 버전입니다. 1.0 이전 릴리스에는 API 및 설정에 대한 호환성을 깨는 변경 사항이 포함될 수 있습니다.

<!-- Upgrading a Laravel for Rust application is designed to be handled by your AI coding agent. Every published release of `laravel-rust` ships its own version-matched documentation inside the crate, including a release-by-release upgrade log (`docs/upgrade.md`), and every new application includes an `upgrading-laravel-rust` [Agent Skill](development.md#project-instructions-and-skills) that knows how to bump the crate, migrate your codebase, and verify Clippy and your test suite. -->
Laravel for Rust 애플리케이션의 업그레이드는 AI 코딩 에이전트가 처리하도록 설계되어 있습니다. `laravel-rust`의 모든 배포 릴리스는 릴리스별 업그레이드 로그(`docs/upgrade.md`)를 비롯하여 해당 버전에 맞는 문서를 크레이트 내부에 포함하며, 모든 새 애플리케이션에는 크레이트 버전을 올리고, 코드베이스를 마이그레이션하고, Clippy 및 테스트 모음을 검증하는 방법을 아는 `upgrading-laravel-rust` [Agent Skill](development.md#project-instructions-and-skills)이 포함됩니다.

<a name="how-upgrades-work"></a>
<!-- ## How upgrades work -->
## How upgrades work

<!-- Upgrades rely on two pieces working together: -->
업그레이드는 다음 두 요소의 연계를 기반으로 합니다:

<!--
- **A bundled upgrade guide (`docs/upgrade.md`).** Alongside the [version-matched reference guides](development.md#version-matched-framework-documentation) inside `laravel-rust`, each release bundles a `docs/upgrade.md` file listing every breaking API change, what to search for, before-and-after migration examples, and notable default or behavioral changes organized by release. Because it travels inside the crate itself, your agent reads the exact instructions for the release you are upgrading to rather than relying on training data or guesswork.
- **The `upgrading-laravel-rust` skill.** Every new application includes `.agents/skills/upgrading-laravel-rust/SKILL.md`, which walks your coding agent through the full upgrade process from bumping `Cargo.toml` and `Cargo.lock` to verifying Clippy and your tests.
-->
- **함께 제공되는 업그레이드 가이드(`docs/upgrade.md`).** 각 릴리스에는 `laravel-rust` 내부의 [version-matched reference guides](development.md#version-matched-framework-documentation)과 함께 `docs/upgrade.md` 파일이 포함됩니다. 이 파일에는 호환성을 깨는 모든 API 변경 사항, 검색할 내용, 마이그레이션 전후 예제, 주요 기본값 또는 동작 변경 사항이 릴리스별로 정리되어 있습니다. 이 파일은 크레이트 자체에 포함되어 제공되므로 에이전트는 학습 데이터나 추측에 의존하는 대신 업그레이드할 릴리스의 정확한 지침을 읽습니다.
- **`upgrading-laravel-rust` 스킬.** 모든 새 애플리케이션에는 `.agents/skills/upgrading-laravel-rust/SKILL.md`이 포함되어 있으며, 이 파일은 `Cargo.toml` 및 `Cargo.lock`의 버전을 올리는 것부터 Clippy 및 테스트를 검증하는 것까지 전체 업그레이드 과정을 코딩 에이전트에게 안내합니다.

<!-- Because `docs/upgrade.md` is organized chronologically by release, you can also jump across multiple releases in a single pass. Your agent applies every version section strictly newer than your starting version in order from oldest to newest. -->
`docs/upgrade.md`은 릴리스별로 시간순으로 정리되어 있으므로 한 번에 여러 릴리스를 건너뛸 수도 있습니다. 에이전트는 시작 버전보다 높은 모든 버전의 섹션을 가장 오래된 버전부터 최신 버전 순서로 적용합니다.

<a name="running-an-upgrade"></a>
<!-- ## Running an upgrade -->
## Running an upgrade

<!-- Applications created with a recent starter kit already include `.agents/skills/upgrading-laravel-rust/SKILL.md` and list it in `AGENTS.md`. To upgrade, ask your coding agent: -->
최근 스타터 키트로 생성한 애플리케이션에는 이미 `.agents/skills/upgrading-laravel-rust/SKILL.md`이 포함되어 있고 `AGENTS.md`에 나열되어 있습니다. 업그레이드하려면 코딩 에이전트에게 다음과 같이 요청하세요:

```text
Upgrade Laravel to the latest version.
```

<!-- You may also ask for a specific release, such as "Upgrade Laravel to 0.2.0". Following the skill, your agent will: -->
"Laravel을 0.2.0(으)로 업그레이드해 줘"와 같이 특정 릴리스를 요청할 수도 있습니다. 에이전트는 스킬에 따라 다음을 수행합니다:

<!--
1. Record the currently resolved version of `laravel-rust`.
2. Check crates.io for the target version, update `Cargo.toml` (preserving your enabled Cargo features when crossing `0.x` minor versions), and run `cargo update -p laravel-rust`.
3. Locate the newly installed crate's `docs/` directory and read `docs/upgrade.md` in full.
4. Search your application for every breaking change between your previous and target versions, apply the migrations that affect your code, and update any local `.agents/skills/` examples that changed.
5. Format, lint, and test your application (`cargo fmt`, `cargo clippy --all-targets`, `cargo test`, and `cargo run -- route:list`), then report what changed along with any behavioral or `.env` defaults worth reviewing before you deploy.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
-->
1. 현재 확정된 `laravel-rust` 버전을 기록합니다.
2. crates.io에서 대상 버전을 확인하고, `Cargo.toml`을 업데이트한 다음(`0.x` 마이너 버전 간에 업그레이드할 때 활성화된 Cargo 기능을 유지하면서), `cargo update -p laravel-rust`을 실행합니다.
3. 새로 설치된 크레이트의 `docs/` 디렉터리를 찾아 `docs/upgrade.md` 전체를 읽습니다.
4. 이전 버전과 대상 버전 사이의 모든 호환성을 깨뜨리는 변경 사항을 애플리케이션에서 검색하고, 코드에 영향을 주는 마이그레이션을 적용하며, 변경된 로컬 `.agents/skills/` 예제를 업데이트합니다.
5. 애플리케이션의 서식을 지정하고, 린트 검사와 테스트를 수행한 다음(`cargo fmt`, `cargo clippy --all-targets`, `cargo test`, `cargo run -- route:list`), 변경 사항과 함께 배포 전에 검토할 만한 동작 또는 `.env` 기본값을 보고합니다.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
<!-- ## Adding the upgrade skill to an existing application -->
## Adding the upgrade skill to an existing application

<!-- If your application was created before the `upgrading-laravel-rust` skill was added to the starter kit, paste the following prompt into your coding agent to install the skill, register it in `AGENTS.md`, and run the upgrade in one step: -->
`upgrading-laravel-rust` 스킬이 스타터 키트에 추가되기 전에 애플리케이션을 생성했다면, 다음 프롬프트를 코딩 에이전트에 붙여넣어 스킬 설치, `AGENTS.md`에 등록, 업그레이드 실행을 한 번에 수행하세요:

```text
Download https://raw.githubusercontent.com/laravel/rust/0.x/.agents/skills/upgrading-laravel-rust/SKILL.md into .agents/skills/upgrading-laravel-rust/SKILL.md, list `upgrading-laravel-rust` under the Skills section of AGENTS.md if it isn't already there, and then follow that skill to upgrade this application to the latest release of laravel-rust.
```

<!-- Once `.agents/skills/upgrading-laravel-rust/SKILL.md` is committed to your repository, future upgrades only need a quick prompt asking your agent to upgrade Laravel. -->
`.agents/skills/upgrading-laravel-rust/SKILL.md`이 저장소에 커밋되면, 이후 업그레이드에서는 에이전트에게 Laravel 업그레이드를 요청하는 간단한 프롬프트만 있으면 됩니다.
