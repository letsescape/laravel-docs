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
> Laravel for Goは現在ベータ版です。1.0より前のリリースには、APIや設定に破壊的変更が含まれる場合があります。

<!-- Upgrading a Laravel for Go application is designed to be handled by your AI coding agent. Every release ships its own version-matched documentation inside the Go module, including a release-by-release upgrade log (`docs/upgrade.md`), and every new application includes an `upgrading-laravel-go` [Agent Skill](development.md#project-instructions-and-skills) that knows how to bump the module, migrate your codebase, and verify your test suite. -->
Laravel for Goアプリケーションのアップグレードは、AIコーディングエージェントが処理することを想定して設計されています。各リリースには、リリースごとのアップグレードログ（`docs/upgrade.md`）を含む、そのバージョンに対応したドキュメントがGoモジュール内に同梱されています。また、新しいアプリケーションにはすべて、モジュールのバージョン更新、コードベースの移行、テストスイートの検証方法を把握した`upgrading-laravel-go` [Agent Skill](development.md#project-instructions-and-skills)が含まれています。

<a name="how-upgrades-work"></a>
<!-- ## How upgrades work -->
## How upgrades work

<!-- Upgrades rely on two pieces working together: -->
アップグレードは、次の2つの要素が連携することで行われます。

<!--
- **A bundled upgrade guide (`docs/upgrade.md`).** Alongside the [version-matched reference guides](development.md#version-matched-framework-documentation) inside `go.laravel.com`, each release bundles a `docs/upgrade.md` file listing every breaking API change, what to search for, before-and-after migration examples, and notable default or behavioral changes organized by release. Because it ships inside the module itself, your agent reads the exact instructions for the release you are upgrading to rather than relying on training data or guesswork.
- **The `upgrading-laravel-go` skill.** Every new application includes `.agents/skills/upgrading-laravel-go/SKILL.md`, which walks your coding agent through the full upgrade process from bumping `go.mod` to verifying your tests.
-->
- **同梱のアップグレードガイド（`docs/upgrade.md`）。** 各リリースには、`go.laravel.com`内の[version-matched reference guides](development.md#version-matched-framework-documentation)とともに、`docs/upgrade.md`ファイルが同梱されています。このファイルには、APIのすべての破壊的変更、検索すべき内容、移行前後の例、デフォルト値や動作に関する注目すべき変更が、リリースごとにまとめられています。モジュール自体に同梱されているため、エージェントは学習データや推測に頼ることなく、アップグレード先のリリースに対応した正確な手順を読み取ります。
- **`upgrading-laravel-go`スキル。** 新しいアプリケーションにはすべて`.agents/skills/upgrading-laravel-go/SKILL.md`が含まれており、`go.mod`のバージョン更新からテストの検証まで、アップグレードの全工程をコーディングエージェントに案内します。

<!-- Because `docs/upgrade.md` is organized chronologically by release, you can also jump across multiple releases in a single pass. Your agent applies every version section strictly newer than your starting version in order from oldest to newest. -->
`docs/upgrade.md`はリリースごとに時系列で整理されているため、複数のリリースをまたいで一度にアップグレードすることもできます。エージェントは、開始時のバージョンより新しいすべてのバージョンのセクションを、古いものから新しいものへ順に適用します。

<a name="running-an-upgrade"></a>
<!-- ## Running an upgrade -->
## Running an upgrade

<!-- Applications created with a recent starter kit already include `.agents/skills/upgrading-laravel-go/SKILL.md` and list it in `AGENTS.md`. To upgrade, ask your coding agent: -->
最近のスターターキットで作成されたアプリケーションには、すでに`.agents/skills/upgrading-laravel-go/SKILL.md`が含まれており、`AGENTS.md`に記載されています。アップグレードするには、コーディングエージェントに次のように依頼してください。

```text
Upgrade Laravel to the latest version.
```

<!-- You may also ask for a specific release, such as "Upgrade Laravel to v0.2.0". Following the skill, your agent will: -->
「Laravelをv0.2.0にアップグレードしてください」のように、特定のリリースを指定することもできます。エージェントはスキルに従い、次の操作を行います。

<!--
1. Record the currently installed version of `go.laravel.com`.
2. Bump `go.laravel.com` in `go.mod` and run `go mod tidy`.
3. Locate the newly installed module's `docs/` directory and read `docs/upgrade.md` in full.
4. Search your application for every breaking change between your previous and target versions, apply the migrations that affect your code, and update any local `.agents/skills/` examples that changed.
5. Format, vet, and test your application (`gofmt`, `go vet ./...`, `go test ./...`, and `go run . route:list`), then report what changed along with any behavioral or `.env` defaults worth reviewing before you deploy.

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
-->
1. 現在インストールされている `go.laravel.com` のバージョンを記録します。
2. `go.mod` 内の `go.laravel.com` のバージョンを上げ、`go mod tidy` を実行します。
3. 新しくインストールされたモジュールの `docs/` ディレクトリを見つけ、`docs/upgrade.md` を全文読みます。
4. 以前のバージョンと対象バージョンの間にあるすべての破壊的変更についてアプリケーション内を検索し、コードに影響する移行を適用し、変更されたローカルの `.agents/skills/` の例を更新します。
5. アプリケーションのフォーマット、静的解析、テスト（`gofmt`、`go vet ./...`、`go test ./...`、`go run . route:list`）を行い、変更内容とともに、デプロイ前に確認しておくべき動作上のデフォルト設定や `.env` のデフォルト設定を報告します。

<a name="adding-the-upgrade-skill-to-an-existing-application"></a>
<!-- ## Adding the upgrade skill to an existing application -->
## Adding the upgrade skill to an existing application

<!-- If your application was created before the `upgrading-laravel-go` skill was added to the starter kit, paste the following prompt into your coding agent to install the skill, register it in `AGENTS.md`, and run the upgrade in one step: -->
`upgrading-laravel-go` スキルがスターターキットに追加される前にアプリケーションを作成した場合は、次のプロンプトをコーディングエージェントに貼り付けると、スキルのインストール、`AGENTS.md` への登録、アップグレードの実行を一度に行えます。

```text
Download https://raw.githubusercontent.com/laravel/go/0.x/.agents/skills/upgrading-laravel-go/SKILL.md into .agents/skills/upgrading-laravel-go/SKILL.md, list `upgrading-laravel-go` under the Skills section of AGENTS.md if it isn't already there, and then follow that skill to upgrade this application to the latest release of go.laravel.com.
```

<!-- Once `.agents/skills/upgrading-laravel-go/SKILL.md` is committed to your repository, future upgrades only need a quick prompt asking your agent to upgrade Laravel. -->
`.agents/skills/upgrading-laravel-go/SKILL.md` をリポジトリにコミットすれば、以降のアップグレードでは、Laravel をアップグレードするようエージェントに依頼する短いプロンプトだけで済みます。
