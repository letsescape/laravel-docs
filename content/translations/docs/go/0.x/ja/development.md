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
Go 版 Laravel の日常的な開発では、サーバー・キューワーカー・Vite をまとめて実行する `laravel dev`、バックエンドのビルドとテストを行う Go ツールチェーン、機能の実装と検証を支援する AI コーディングエージェントが中心になります。

<!-- This guide covers your local development workflow and how to get the most out of the agent instructions, skills, and cloud-agent workflows included in every new application. -->
このガイドでは、ローカル開発の流れと、新規アプリケーションに含まれるエージェント向け指示、スキル、クラウドエージェントのワークフローを活用する方法を説明します。

<a name="running-your-application-locally"></a>
<!-- ## Running your application locally -->
## Running your application locally

<!-- When you work on an application locally, you usually want the web server, a queue worker, and Vite's asset server running at the same time. Start all three together with `laravel dev`: -->
ローカルでアプリケーションを開発する際は、通常、Webサーバー、キューワーカー、Viteのアセットサーバーを同時に実行します。`laravel dev` で3つをまとめて起動してください。

```shell
laravel dev
```

<!-- While `laravel dev` runs, saving a `.go` file, `go.mod`, `go.sum`, or `.env` rebuilds and restarts your server and queue worker, and refreshes your browser once the server is ready. Frontend edits in `resources/` hot-reload through Vite, and template edits in `resources/views/` reload the page automatically. -->
`laravel dev` の実行中に `.go` ファイル、`go.mod`、`go.sum`、`.env` を保存すると、サーバーとキューワーカーを再ビルド・再起動し、準備ができ次第ブラウザを更新します。`resources/` のフロントエンド変更は Vite でホットリロードされ、`resources/views/` のテンプレート変更ではページが自動で再読み込みされます。

<!-- If you want to run a single process on its own, such as keeping Vite running while you restart the server by hand, use the individual scripts in `package.json`: -->
Viteを動かしたままサーバーを手動で再起動するなど、1つのプロセスを単独で実行したい場合は、`package.json` の個別スクリプトを使ってください。

```shell
npm run dev:server
npm run dev:queue
npm run dev:vite
```

<!-- Run your application's [console commands](console.md) through the `laravel` CLI from any directory inside your project, such as `laravel migrate` or `laravel route:list`. In environments where the `laravel` CLI isn't installed, run commands through Go instead: -->
プロジェクト内の任意のディレクトリから、`laravel` CLI で `laravel migrate` や `laravel route:list` などの [console commands](console.md) を実行できます。`laravel` CLI がない環境では Go から実行します。

```shell
go run . route:list
```

<a name="websockets"></a>
<!-- ### WebSockets -->
### WebSockets

<!-- If your application broadcasts events over WebSockets, run the local Reverb server in another terminal alongside `laravel dev`: -->
WebSocket でイベントをブロードキャストする場合は、別のターミナルで `laravel dev` とともにローカル Reverb サーバーを実行します。

```shell
laravel reverb:start
```

<!-- To learn more about configuring the local server, check out the [WebSockets guide](websockets.md). -->
ローカルサーバーの設定については、[WebSockets guide](websockets.md) を参照してください。

<a name="verification-commands"></a>
<!-- ### Verification commands -->
### Verification commands

<!-- Before opening a pull request or handing off a change, run your test suite, Go checks, and frontend checks to catch errors early: -->
プルリクエストの作成や変更の引き渡し前に、テストスイート、Go の検査、フロントエンドの検査を実行し、早期にエラーを見つけます。

```shell
go test ./...
gofmt -w .
go vet ./...
npm run types:check
npm run check
```

<!-- To focus on a single package or test while you iterate, pass a package path and `-run` filter to Go, such as `go test ./tests/feature -run TestPosts`. Go caches passing test runs when your Go files haven't changed, so pass `-count=1` when you want to force every test to run again after changing `.env`, environment variables, or external state: -->
作業中に特定のパッケージやテストだけを実行するには、`go test ./tests/feature -run TestPosts` のようにパッケージパスと `-run` フィルターを Go に渡します。Go ファイルが変わっていなければ成功したテスト結果はキャッシュされます。`.env`、環境変数、外部状態の変更後に全テストを強制実行するには `-count=1` を指定します。

```shell
go test -count=1 ./...
```

<!-- To automatically fix frontend lint and formatting issues, run `npm run check:fix`. To learn more about writing feature tests and configuring your test database, check out the [testing guide](testing.md). -->
フロントエンドの lint と書式の問題を自動修正するには `npm run check:fix` を実行します。機能テストの作成やテスト用データベースの設定は、[testing guide](testing.md) を参照してください。

<a name="developing-with-ai-agents"></a>
<!-- ## Developing with AI agents -->
## Developing with AI agents

<!-- Laravel's predictable package layout, explicit wiring, and fast test feedback loops give AI coding agents the context they need to write idiomatic code. Every new Laravel application includes project instructions and focused agent skills that tell an agent where packages belong, how your application is tested, and where to read the exact documentation for your installed framework version. -->
Laravel の予測しやすいパッケージ構成、明示的な接続、素早いテストのフィードバックは、AI エージェントが慣例に沿ったコードを書くための文脈になります。新規アプリケーションには、パッケージの配置先、テスト方法、インストール済みのバージョンに合う文書の場所を示すプロジェクト指示と用途別スキルが含まれます。

<a name="project-instructions-and-skills"></a>
<!-- ### Project instructions and skills -->
### Project instructions and skills

<!-- At the root of every new application, you'll find two instruction files and a `.agents/skills/` directory: -->
新しいアプリケーションのルートには、2つの指示ファイルと `.agents/skills/` ディレクトリがあります。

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
- `AGENTS.md` は、リソース指向のハンドラーパッケージ、テストの実践方法、新しいパッケージの配置場所など、アプリケーションの構成、検証コマンド、規約の簡潔な概要をコーディングエージェントに提供します。
- `CLAUDE.md` は `@AGENTS.md` をインポートするため、どちらのファイルを探すツールも同じ指示を読みます。
- `.agents/skills/` には8つの [Agent Skills](https://agentskills.io) が含まれており、エージェントはアプリケーションの特定の領域で作業するときに、必要に応じてそれらを読み込みます。
    - `writing-laravel-go-apps` は、インストール済みのフレームワークドキュメントの検索、ドメイン別のパッケージ整理、簡潔な CRUD ハンドラーパッケージとサブリソースの作成、`actions/` での再利用可能なアクション関数の抽出、Laravel for Go の慣用的な書き方の遵守を支援します。
    - `database-and-models` は、モデル構造体、リレーションシップタグと Eager Loading、`migrations.All` に登録する前進のみのマイグレーション、フレームワークのテーブルヘルパー、`database/factories/` 内のファクトリーを扱います。
    - `validation-and-input` は、型付きのボディバリデーション（`r.Validate` と `r.Bind`）、クエリ構造体（`r.Query` と `r.QueryInto`）、`rule.Field` を使った `validation.For`、`model.Unique`/`model.Exists`、カスタムルールを扱います。
    - `auth-and-authorization` は、`auth.Session[models.User]`、`models.CurrentUser`、名前付き認証ルート、`auth.Ability` ポリシー関数、`auth.Authorize` チェックを扱います。
    - `queues-and-workflows` は、バックグラウンドタスク、キューに入れたジョブ、永続的なワークフロー、イベント/リスナーの使い分け、`jobs.All`/`workflows.All`/`listeners.All` での明示的な登録、決定論的なワークフローステップ、最小限の処理を行うスケジュール済みコールバックを扱います。
    - `testing-laravel-go-apps` は、`tests/feature/` 配下での HTTP 機能テストの作成、`laraveltest.RefreshDatabase` とファクトリーの使用、サブシステムのフェイクへの置き換え、`client.Context()` を使ったジョブ、リスナー、スケジュールされたロジックの直接的なテストについて、エージェントを案内します。
    - `inertia-frontend` は、Inertia v3、React、TypeScript、Tailwind CSS v4 を使ったページ、フォーム、共有 props、Vite Plus アセットの構築について、エージェントを案内します。
    - `upgrading-laravel-go` は、`go.laravel.com` のアップグレード、新しいリリースに同梱された `docs/upgrade.md` の確認、該当する破壊的変更への移行の適用、テストの検証について、エージェントを案内します。

<!-- Update `AGENTS.md` and `.agents/skills/` as your application grows. Add notes about your domain terminology, custom services in `services/services.go`, and internal conventions so every agent session follows your team's patterns. -->
アプリケーションの成長に合わせて `AGENTS.md` と `.agents/skills/` を更新してください。ドメイン用語、`services/services.go` 内のカスタムサービス、内部規約についてのメモを追加し、すべてのエージェントセッションがチームのパターンに従うようにしてください。

<a name="version-matched-framework-documentation"></a>
<!-- ### Version-matched framework documentation -->
### Version-matched framework documentation

<!-- Because Laravel for Go evolves quickly, an AI agent that relies on memorized training data or web searches can guess outdated signatures or confuse APIs from other frameworks. To prevent that, the `go.laravel.com` module bundles the complete Markdown guides for the exact version your application depends on. -->
Go 版 Laravel は進化が速いため、学習データや Web 検索に頼る AI エージェントは、古いシグネチャを推測したり他のフレームワークの API と混同したりすることがあります。その対策として、`go.laravel.com` モジュールには依存先の正確なバージョンに対応する Markdown ガイド一式が同梱されています。

<!-- The `writing-laravel-go-apps` skill includes a small helper script that prints the path to the installed documentation directory for your current `go.mod`: -->
`writing-laravel-go-apps` スキルには、現在の `go.mod` に対応するインストール済み文書ディレクトリのパスを表示する小さなヘルパスクリプトがあります。

```shell
.agents/skills/writing-laravel-go-apps/scripts/docs-path.sh
```

<!-- Agents run this script to read `<docs>/documentation.md` and open the exact guide for the feature they're working on before writing code. You can run the script yourself anytime you want to search or browse the offline guides that match your application's installed version. -->
エージェントはコードを書く前にこのスクリプトを実行し、`<docs>/documentation.md` を読んで、対象機能の正確なガイドを開きます。インストール済みバージョンに対応するオフラインガイドを検索、閲覧したいときには、自分で実行することもできます。

<a name="developing-with-cloud-agents"></a>
<!-- ### Developing with cloud agents -->
### Developing with cloud agents

<!-- Alongside local development, Laravel for Go pairs well with cloud coding agents such as [Amp](https://ampcode.com), [Cursor](https://cursor.com), and [Devin](https://devin.ai). Running several cloud agents in parallel lets you move through features, refactors, and bug fixes far faster than working serially on one branch at a time: -->
Go 版 Laravel は、ローカル開発に加えて [Amp](https://ampcode.com)、[Cursor](https://cursor.com)、[Devin](https://devin.ai) などのクラウドエージェントとも組み合わせやすくなっています。複数を並行実行すると、一度に一つのブランチで順番に作業するより、機能開発、リファクタリング、バグ修正を大幅に速められます。

<!--
- **Parallel progress across features.** You can assign independent tasks to separate cloud agents at once, such as adding a resource endpoint, writing a background job, and updating an Inertia page, then review pull requests as they finish.
- **Fast verification before you review.** Go's fast compilation, `go vet`, TypeScript's type checker, and Laravel's isolated database feature tests give remote agents clear, objective feedback. Paired with `AGENTS.md`, `.agents/skills/`, and the bundled version-matched docs, a cloud agent can implement a feature, run `go test ./...` and `npm run check`, fix any issues on its own, and open a ready-to-review pull request.
- **Live review on every pull request.** When you host your application on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud), preview environments build and deploy every pull request automatically. You can test an agent's work in a real browser at a live preview URL before merging, without even checking out the branch locally.
-->
- **機能ごとの並行作業。** リソースのエンドポイント追加、バックグラウンドジョブ作成、Inertia ページ更新などを別々のクラウドエージェントへ同時に割り当て、完成したプルリクエストからレビューできます。
- **レビュー前の迅速な検証。** Go の高速コンパイル、`go vet`、TypeScript 型チェッカー、Laravel の隔離されたデータベース機能テストは、明確で客観的なフィードバックを提供します。`AGENTS.md`、`.agents/skills/`、バージョンが一致する同梱文書を併用すれば、エージェントが実装、`go test ./...` と `npm run check` の実行、問題修正を行い、レビュー可能なプルリクエストを作成できます。
- **各プルリクエストを実環境でレビュー。** [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) では、プレビュー環境がすべてのプルリクエストを自動ビルド・デプロイします。ローカルでブランチをチェックアウトせずに、マージ前の作業を実際のブラウザと公開プレビュー URL でテストできます。

<!-- To get the most out of parallel cloud agents, keep your tests fast and self-contained using [`RefreshDatabase`](testing.md#refreshing-the-database) and subsystem fakes, keep `AGENTS.md` current as your architecture grows, and split features into clear, independent tasks that agents can verify end to end. -->
並列クラウドエージェントを活用するには、[`RefreshDatabase`](testing.md#refreshing-the-database) とサブシステムのフェイクでテストを高速かつ自己完結に保ち、構成の変化に合わせて `AGENTS.md` を更新し、エージェントが一貫して検証できる明確で独立したタスクに機能を分割してください。
