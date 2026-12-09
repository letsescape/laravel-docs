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
> Laravel for Rust は現在ベータ版です。1.0 より前のリリースには、API や設定に破壊的変更が含まれる場合があります。

<!-- Upgrading a Laravel for Rust application is designed to be handled by your AI coding agent. Every published release of `laravel-rust` ships its own version-matched documentation inside the crate, including a release-by-release upgrade log (`docs/upgrade.md`), and every new application includes an `upgrading-laravel-rust` [Agent Skill](development.md#project-instructions-and-skills) that knows how to bump the crate, migrate your codebase, and verify Clippy and your test suite. -->
Laravel for Rust アプリケーションのアップグレードは、AI コーディングエージェントが処理することを前提に設計されています。`laravel-rust` の公開済みリリースにはそれぞれ、リリースごとのアップグレード履歴（`docs/upgrade.md`）を含む、そのバージョンに対応したドキュメントがクレート内に同梱されています。また、新しいアプリケーションには必ず、クレートのバージョン更新、コードベースの移行、Clippy とテストスイートによる検証の方法を把握した `upgrading-laravel-rust` [Agent Skill](development.md#project-instructions-and-skills) が含まれています。

<a name="how-upgrades-work"></a>
<!-- ## How upgrades work -->
## How upgrades work

<!-- Upgrades rely on two pieces working together: -->
アップグレードは、次の 2 つの要素が連携することで実現されます。

<!--
- **A bundled upgrade guide (`docs/upgrade.md`).** Alongside the [version-matched reference guides](development.md#version-matched-framework-documentation) inside `laravel-rust`, each release bundles a `docs/upgrade.md` file listing every breaking API change, what to search for, before-and-after migration examples, and notable default or behavioral changes organized by release. Because it travels inside the crate itself, your agent reads the exact instructions for the release you are upgrading to rather than relying on training data or guesswork.
- **The `upgrading-laravel-rust` skill.** Every new application includes `.agents/skills/upgrading-laravel-rust/SKILL.md`, which walks your coding agent through the full upgrade process from bumping `Cargo.toml` and `Cargo.lock` to verifying Clippy and your tests.
-->
- **同梱のアップグレードガイド（`docs/upgrade.md`）。** 各リリースには、`laravel-rust` 内の [version-matched reference guides](development.md#version-matched-framework-documentation) とともに、`docs/upgrade.md` ファイルが同梱されています。このファイルには、すべての破壊的な API 変更、検索すべき対象、移行前後の例、デフォルト値や動作に関する主な変更が、リリースごとにまとめられています。クレート自体に含まれているため、エージェントは学習データや推測に頼ることなく、アップグレード先のリリースに対応した正確な手順を読み取ります。
- **`upgrading-laravel-rust` スキル。** 新しいアプリケーションには必ず `.agents/skills/upgrading-laravel-rust/SKILL.md` が含まれており、`Cargo.toml` と `Cargo.lock` のバージョン更新から Clippy とテストによる検証まで、アップグレードの全工程をコーディングエージェントに案内します。

<!-- Because `docs/upgrade.md` is organized chronologically by release, you can also jump across multiple releases in a single pass. Your agent applies every version section strictly newer than your starting version in order from oldest to newest. -->
`docs/upgrade.md` はリリースごとに時系列で整理されているため、複数のリリースをまたぐアップグレードも一度で行えます。エージェントは、開始時のバージョンよりも新しいすべてのバージョンのセクションを、古いものから新しいものへ順に適用します。

<a name="running-an-upgrade"></a>
<!-- ## Running an upgrade -->
## Running an upgrade

<!-- Applications created with a recent starter kit already include `.agents/skills/upgrading-laravel-rust/SKILL.md` and list it in `AGENTS.md`. To upgrade, ask your coding agent: -->
最近のスターターキットで作成されたアプリケーションには、すでに `.agents/skills/upgrading-laravel-rust/SKILL.md` が含まれており、`AGENTS.md` に記載されています。アップグレードするには、コーディングエージェントに次のように依頼してください。

```text
Upgrade Laravel to the latest version.
```

<!-- You may also ask for a specific release, such as "Upgrade Laravel to 0.2.0". Following the skill, your agent will: -->
「Laravel を 0.2.0 にアップグレードしてください」のように、特定のリリースを指定することもできます。エージェントはスキルに従って、次の操作を行います。

<!--
1. Record the currently resolved version of `laravel-rust`.
2. Check crates.io for the target version, update `Cargo.toml` (preserving your enabled Cargo features when crossing `0.x` minor versions), and run `cargo update -p laravel-rust`.
3. Locate the newly installed crate's `docs/` directory and read `docs/upgrade.md` in full.
4. Search your application for every breaking change between your previous and target versions, apply the migrations that affect your code, and update any local `.agents/skills/` examples that changed.
5. Format, lint, and test your application (`cargo fmt`, `cargo clippy --all-targets`, `cargo test`, and `cargo run -- route:list`), then report what changed along with any behavioral or `.env` defaults worth reviewing before you deploy.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
-->
1. 現在解決されている `laravel-rust` のバージョンを記録します。
2. crates.io で対象のバージョンを確認し、`Cargo.toml` を更新して（`0.x` のマイナーバージョンをまたぐ場合は、有効にしている Cargo のフィーチャーを維持します）、`cargo update -p laravel-rust` を実行します。
3. 新しくインストールされたクレートの `docs/` ディレクトリを見つけ、`docs/upgrade.md` をすべて読みます。
4. 以前のバージョンと対象のバージョンの間にあるすべての破壊的変更についてアプリケーション内を検索し、コードに影響する移行を適用して、変更されたローカルの `.agents/skills/` の例を更新します。
5. アプリケーションのフォーマット、lint、テスト（`cargo fmt`、`cargo clippy --all-targets`、`cargo test`、`cargo run -- route:list`）を実行し、変更内容とともに、デプロイ前に確認しておくべき動作や `.env` のデフォルト設定を報告します。

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
<!-- ## Adding the upgrade skill to an existing application -->
## Adding the upgrade skill to an existing application

<!-- If your application was created before the `upgrading-laravel-rust` skill was added to the starter kit, paste the following prompt into your coding agent to install the skill, register it in `AGENTS.md`, and run the upgrade in one step: -->
`upgrading-laravel-rust` スキルがスターターキットに追加される前にアプリケーションを作成した場合は、次のプロンプトをコーディングエージェントに貼り付けることで、スキルのインストール、`AGENTS.md` への登録、アップグレードの実行を一度に行えます。

```text
Download https://raw.githubusercontent.com/laravel/rust/0.x/.agents/skills/upgrading-laravel-rust/SKILL.md into .agents/skills/upgrading-laravel-rust/SKILL.md, list `upgrading-laravel-rust` under the Skills section of AGENTS.md if it isn't already there, and then follow that skill to upgrade this application to the latest release of laravel-rust.
```

<!-- Once `.agents/skills/upgrading-laravel-rust/SKILL.md` is committed to your repository, future upgrades only need a quick prompt asking your agent to upgrade Laravel. -->
`.agents/skills/upgrading-laravel-rust/SKILL.md` をリポジトリにコミットした後は、今後のアップグレードでは、Laravel のアップグレードをエージェントに依頼する短いプロンプトだけで済みます。
