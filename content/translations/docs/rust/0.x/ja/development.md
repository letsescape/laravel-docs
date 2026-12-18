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
Rust向けLaravelアプリケーションの日々の開発では、主にいくつかのツールを使います。`laravel dev` はサーバー、キューワーカー、Viteをまとめて実行し、Cargoはバックエンドのビルドとテストを行い、AIコーディングエージェントは開発者とともに機能を実装、検証します。Cargoは依存関係をソースからコンパイルするため、組み込みのデフォルト設定やいくつかの習慣によって、開発の反復速度とディスクの空き容量が大きく変わります。

<!-- This guide covers your local development workflow, how new Laravel applications keep Cargo build artifacts under control, and how to take advantage of the built-in agent instructions, skills, and cloud-agent workflows. -->
このガイドでは、ローカル開発の流れ、新しいLaravelアプリケーションでCargoのビルド成果物を管理する仕組み、組み込みのエージェント指示、スキル、クラウドエージェントのワークフローの活用方法を説明します。

<a name="running-your-application-locally"></a>
<!-- ## Running your application locally -->
## Running your application locally

<!-- When you work on an application locally, you usually want the web server, a queue worker, and Vite's asset server running at the same time. Start all three together with `laravel dev`: -->
ローカルでアプリケーションを開発する際は、通常、Webサーバー、キューワーカー、Viteのアセットサーバーを同時に実行します。`laravel dev` で3つをまとめて起動してください。

```shell
laravel dev
```

<!-- While `laravel dev` runs, saving a file in `src/`, `Cargo.toml`, `Cargo.lock`, or `.env` rebuilds and restarts your server and queue worker, and refreshes your browser once the server is ready. Frontend edits in `resources/` hot-reload through Vite, and template edits in `resources/views/` reload the page automatically. -->
`laravel dev` の実行中に `src/`、`Cargo.toml`、`Cargo.lock`、`.env` のファイルを保存すると、サーバーとキューワーカーが再ビルド、再起動され、サーバーの準備ができるとブラウザーが更新されます。`resources/` のフロントエンド変更はViteによってホットリロードされ、`resources/views/` のテンプレート変更はページを自動的に再読み込みします。

<!-- If you want to run a single process on its own, such as keeping Vite running while you restart the server by hand, use the individual scripts in `package.json`: -->
Viteを動かしたままサーバーを手動で再起動するなど、1つのプロセスを単独で実行したい場合は、`package.json` の個別スクリプトを使ってください。

```shell
npm run dev:server
npm run dev:queue
npm run dev:vite
```

<!-- Run your application's [console commands](console.md) through the `laravel` CLI from any directory inside your project, such as `laravel migrate` or `laravel route:list`. In environments where the `laravel` CLI isn't installed, run commands through Cargo instead: -->
プロジェクト内のどのディレクトリからでも、`laravel migrate` や `laravel route:list` のように `laravel` CLIでアプリケーションの [console commands](console.md) を実行できます。`laravel` CLIがない環境では、Cargo経由で実行してください。

```shell
cargo run -- route:list
```

<a name="websockets"></a>
<!-- #### WebSockets -->
#### WebSockets

<!-- If your application broadcasts events over WebSockets, run the local Reverb server in another terminal alongside `laravel dev` after enabling Laravel's `reverb` feature: -->
アプリケーションがWebSocketでイベントをブロードキャストする場合は、Laravelの `reverb` 機能を有効にし、`laravel dev` と並行して別のターミナルでローカルReverbサーバーを実行してください。

```shell
laravel reverb:start
```

<!-- To learn more about configuring the local server, check out the [WebSockets guide](websockets.md). -->
ローカルサーバーの設定については、[WebSockets guide](websockets.md) を参照してください。

<a name="verification-commands"></a>
<!-- ### Verification commands -->
### Verification commands

<!-- Before opening a pull request or handing off a change, run your test suite, linter, and frontend checks to catch errors early: -->
プルリクエストを作成したり変更を引き継いだりする前に、テストスイート、リンター、フロントエンドのチェックを実行し、早期にエラーを検出してください。

```shell
cargo test
cargo fmt
cargo clippy --all-targets
npm run types:check
npm run check
```

<!-- To focus on one test or module while you iterate, pass a name filter to Cargo, such as `cargo test posts`. To automatically fix frontend lint and formatting issues, run `npm run check:fix`. To learn more about writing feature tests and configuring your test database, check out the [testing guide](testing.md). -->
反復開発中に特定のテストやモジュールに集中するには、`cargo test posts` のように名前フィルターをCargoに渡してください。フロントエンドのlintやフォーマットの問題を自動修正するには、`npm run check:fix` を実行します。機能テストの作成やテストデータベースの設定については、[testing guide](testing.md) を参照してください。

<a name="managing-cargo-build-artifacts-and-disk-space"></a>
<!-- ## Managing Cargo build artifacts and disk space -->
## Managing Cargo build artifacts and disk space

<!-- Cargo compiles every crate in your dependency graph from source, including the framework, database drivers, and async runtime. If you work on several Laravel applications, switch between Git worktrees, or alternate between debug and release builds, compiled artifacts can grow to tens of gigabytes on disk. New Laravel applications ship with two defaults that reduce that footprint right away, and a handful of Cargo habits keep disk usage predictable over time. -->
Cargoはフレームワーク、データベースドライバー、非同期ランタイムを含む依存グラフ内のすべてのcrateをソースからコンパイルします。複数のLaravelアプリケーションを開発したり、Git worktreeを切り替えたり、デバッグビルドとリリースビルドを使い分けたりすると、コンパイル成果物が数十GBに達することがあります。新しいLaravelアプリケーションには、この容量をすぐに削減する2つのデフォルト設定があり、いくつかのCargoの使い方を習慣にすると、長期的なディスク使用量も予測しやすくなります。

<a name="the-shared-build-cache"></a>
<!-- ### The shared build cache -->
### The shared build cache

<!-- By default, Cargo compiles a separate copy of every dependency inside each project's `target/` directory. If you build three Laravel applications on the same machine, Cargo would normally compile and store the entire dependency tree three separate times. -->
Cargoはデフォルトで、各プロジェクトの `target/` ディレクトリ内にすべての依存関係を個別にコンパイルします。同じマシンで3つのLaravelアプリケーションをビルドすると、通常は依存関係ツリー全体を3回別々にコンパイルして保存します。

<!-- To avoid that duplication, every new Laravel application includes a `.cargo/config.toml` file that points Cargo's intermediate build directory at a single shared location: -->
この重複を避けるため、新しいLaravelアプリケーションには、Cargoの中間ビルドディレクトリを1つの共有場所に設定する `.cargo/config.toml` ファイルが含まれます。

```toml
[build]
build-dir = "{cargo-cache-home}/build/laravel-rust"
```

<!-- With this setting in place, Cargo stores compiled dependencies and intermediate artifacts in one shared directory under your Cargo cache home (`~/.cargo/build/laravel-rust` on macOS and Linux by default). Each application's own `target/` directory stays small because it holds only your project's final binaries. -->
この設定により、Cargoはコンパイル済み依存関係と中間成果物をCargoキャッシュホーム下の共有ディレクトリに保存します（macOSとLinuxではデフォルトで `~/.cargo/build/laravel-rust`）。各アプリケーションの `target/` ディレクトリにはプロジェクトの最終バイナリのみが置かれるため、小さいまま保たれます。

<!-- When you create a second Laravel application, or check out a new Git worktree for a feature branch, Cargo reuses the dependencies it already compiled. A fresh build compiles your application's own code in seconds instead of rebuilding the entire dependency graph and writing another gigabyte or more to disk. -->
2つ目のLaravelアプリケーションを作成したり、機能ブランチ用の新しいGit worktreeをチェックアウトしたりすると、Cargoはコンパイル済みの依存関係を再利用します。新規ビルドでも依存グラフ全体を再構築してディスクにさらに1GB以上書き込む代わりに、アプリケーション自身のコードのみを数秒でコンパイルします。

<!-- If you'd rather keep an application's build artifacts isolated inside its own `target/` directory, remove the `build-dir` line from `.cargo/config.toml`. -->
アプリケーションのビルド成果物を自身の `target/` ディレクトリ内に分離したい場合は、`.cargo/config.toml` の `build-dir` 行を削除してください。

<a name="faster-smaller-development-builds"></a>
<!-- ### Faster, smaller development builds -->
### Faster, smaller development builds

<!-- Full debug symbols for every third-party crate make development builds much slower to link and far larger on disk. Every new application trims debug information in `Cargo.toml` while keeping readable stack traces for your own code: -->
すべてのサードパーティcrateの完全なデバッグシンボルを含めると、開発ビルドのリンクが大幅に遅くなり、ディスク使用量も増えます。新しいアプリケーションでは、自分のコードの読みやすいスタックトレースを維持しつつ、`Cargo.toml` でデバッグ情報を削減しています。

```toml
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
debug = false
```

<!-- `debug = "line-tables-only"` keeps file names and line numbers in panics and backtraces for your application without writing full variable debug tables. Setting `debug = false` for `[profile.dev.package."*"]` omits debug symbols for third-party crates altogether. -->
`debug = "line-tables-only"` は、完全な変数デバッグテーブルを生成せず、アプリケーションのpanicやbacktraceにファイル名と行番号を残します。`[profile.dev.package."*"]` に `debug = false` を設定すると、サードパーティcrateのデバッグシンボルを完全に省略します。

<!-- If you attach a native debugger such as `lldb` or `gdb` and want to inspect local variables inside your application, change `debug = "line-tables-only"` to `debug = true` while you debug, then switch it back when you're done. -->
`lldb` や `gdb` などのネイティブデバッガーを接続してアプリケーションのローカル変数を調べたい場合は、デバッグ中に `debug = "line-tables-only"` を `debug = true` に変更し、終了後に元に戻してください。

<a name="cleaning-up-build-artifacts"></a>
<!-- ### Cleaning up build artifacts -->
### Cleaning up build artifacts

<!-- Over time, updating Rust toolchains, upgrading dependencies, or switching feature flags leaves older compiled artifacts in your build cache. Before deleting anything, preview what `cargo clean` would remove and how much space it will reclaim: -->
Rustツールチェーンや依存関係の更新、機能フラグの切り替えによって、古いコンパイル成果物がビルドキャッシュに残ります。削除する前に、`cargo clean` が削除する内容と回収できる容量を確認してください。

```shell
cargo clean --dry-run
```

<!-- To clear only your current application's compiled artifacts while leaving compiled dependencies intact in the shared cache, pass `--workspace`: -->
共有キャッシュ内のコンパイル済み依存関係を維持し、現在のアプリケーションの成果物のみを削除するには、`--workspace` を渡してください。

```shell
cargo clean --workspace
```

<!-- If you ran local production builds with `cargo build --release` and want to reclaim that space without affecting development builds, clean the release profile alone: -->
`cargo build --release` でローカルの本番ビルドを行い、開発ビルドに影響させずに容量を回収したい場合は、リリースプロファイルだけをクリーンしてください。

```shell
cargo clean --release
```

<!-- When you want to wipe both your project's `target/` directory and the entire shared build cache at `~/.cargo/build/laravel-rust`, run `cargo clean` with no flags: -->
プロジェクトの `target/` ディレクトリと `~/.cargo/build/laravel-rust` の共有ビルドキャッシュ全体を削除するには、フラグなしで `cargo clean` を実行してください。

```shell
cargo clean
```

<!--
> [!WARNING]
> Because `.cargo/config.toml` points `build-dir` at `~/.cargo/build/laravel-rust`, running `cargo clean` with no flags deletes the shared build cache for every Laravel application on your machine. The next build of any application will recompile its dependencies from scratch. Use `cargo clean --workspace` when you only want to clean your current project.
-->
> [!WARNING]
> `.cargo/config.toml` が `build-dir` の参照先を `~/.cargo/build/laravel-rust` に設定しているため、フラグなしで `cargo clean` を実行すると、マシン上のすべての Laravel アプリケーションで共有されるビルドキャッシュが削除されます。どのアプリケーションも、次回のビルド時には依存関係が最初から再コンパイルされます。現在のプロジェクトだけをクリーンアップしたい場合は、`cargo clean --workspace` を使用してください。

<a name="keeping-cargo-caches-lean"></a>
<!-- ### Keeping Cargo caches lean -->
### Keeping Cargo caches lean

<!-- A few habits keep Cargo from filling your drive over months of work: -->
いくつかの習慣で、長期間の作業でもCargoがドライブを埋め尽くすのを防げます。

<!--
- **Clear the shared cache after Rust upgrades.** Each `rustup update` produces a new set of compiled artifacts alongside the old toolchain's artifacts. Running `cargo clean` once after updating Rust removes the stale files right away.
- **Remove old Rust toolchains.** If you install nightly or pinned toolchains alongside stable, list what's installed with `rustup toolchain list` and remove ones you no longer need with `rustup toolchain remove <name>`.
- **Enable only the Cargo features you use.** Optional drivers in `Cargo.toml`, such as `database-mysql`, `redis`, `s3`, or `sqs`, each pull in additional crates. Removing features your application doesn't use trims both compile times and cache size.
- **Avoid local release builds unless you need them.** Release builds compile a separate optimized copy of your entire dependency graph. Rely on development builds locally, and let your CI pipeline or [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) handle release builds when you deploy.
- **Keep an eye on Cargo's cache directories.** Alongside `~/.cargo/build/laravel-rust`, Cargo stores downloaded crate archives and unpacked sources in `~/.cargo/registry`. If disk space gets tight, inspect both directories to see where space has accumulated.
-->
- **Rust更新後に共有キャッシュを削除します。** `rustup update` のたびに、古いツールチェーンの成果物と並んで新しいコンパイル成果物が生成されます。Rust更新後に `cargo clean` を1回実行すれば、古いファイルをすぐに削除できます。
- **古いRustツールチェーンを削除します。** stableに加えてnightlyやバージョン固定のツールチェーンをインストールした場合は、`rustup toolchain list` で一覧を確認し、不要なものを `rustup toolchain remove <name>` で削除してください。
- **使うCargo機能だけを有効にします。** `Cargo.toml` の `database-mysql`、`redis`、`s3`、`sqs` などのオプションドライバーは、それぞれ追加のcrateを取り込みます。使わない機能を削除すると、コンパイル時間とキャッシュ容量の両方を削減できます。
- **必要な場合だけローカルのリリースビルドを実行します。** リリースビルドは依存グラフ全体の最適化済みコピーを別途コンパイルします。ローカルでは開発ビルドを使い、デプロイ時のリリースビルドはCIパイプラインや [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) に任せてください。
- **Cargoのキャッシュディレクトリを確認します。** Cargoは `~/.cargo/build/laravel-rust` に加え、`~/.cargo/registry` にダウンロードしたcrateアーカイブと展開済みソースを保存します。容量が不足したら、両方のディレクトリを確認して蓄積箇所を調べてください。

<a name="developing-with-ai-agents"></a>
<!-- ## Developing with AI agents -->
## Developing with AI agents

<!-- Laravel's predictable directory layout, strong static typing, and built-in test helpers give AI coding agents the context they need to write idiomatic code. Every new Laravel application includes project instructions and focused agent skills that tell an agent where files belong, how your application is tested, and where to read the exact documentation for your installed framework version. -->
Laravelの予測しやすいディレクトリ構成、強い静的型付け、組み込みのテストヘルパーは、AIコーディングエージェントが慣用的なコードを書くための文脈を提供します。新しいLaravelアプリケーションには、ファイルの配置先、テスト方法、インストール済みフレームワークと同じバージョンの正確なドキュメントの場所を伝えるプロジェクト指示と、用途を絞ったエージェントスキルが含まれます。

<a name="project-instructions-and-skills"></a>
<!-- ### Project instructions and skills -->
### Project instructions and skills

<!-- At the root of every new application, you'll find two instruction files and a `.agents/skills/` directory: -->
新しいアプリケーションのルートには、2 つの指示ファイルと `.agents/skills/` ディレクトリがあります。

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
- `AGENTS.md` は、アプリケーションの構成、検証コマンド、規約の簡潔な概要をコーディングエージェントに提供します。これには、リソース指向のハンドラー、テストの実践方法、新しいコードの配置場所が含まれます。
- `CLAUDE.md` は `@AGENTS.md` をインポートするため、どちらのファイルを探すツールも同じ指示を読み込みます。
- `.agents/skills/` には 8 つの [Agent Skills](https://agentskills.io) が格納されており、エージェントはアプリケーションの特定の領域で作業する際に、必要に応じて読み込みます。
    - `writing-laravel-rust-apps` は、インストール済みのフレームワークドキュメントの場所の特定、ドメインごとのコードの整理、簡潔な CRUD ハンドラーとサブリソースの作成、`src/actions/` 配下への再利用可能なアクション関数の抽出、Laravel for Rust のイディオムへの準拠を支援します。
    - `database-and-models` は、`#[model]` 構造体、型付きカラムクエリ、イーガーロードされたリレーション、前方のみに進むマイグレーション、フレームワークのテーブルマクロ、各モデルのポリシーとファクトリーを同じファイルに保持する方法を扱います。
    - `validation-and-input` は、型付きのボディバリデーション（`Valid<T>` と `#[laravel::input]`）、制約の緩いクエリ構造体（`Query<T>` と `#[laravel::query]`）、必須の認可属性、カスタムバリデーションルールを扱います。
    - `auth-and-authorization` は、`Authenticatable` ユーザー、`#[laravel::auth::page(...)]` ルート、`Authenticated<User>`、`#[policy]` 構造体、コンパイル時に検証される `user.authorize(...)` チェックを扱います。
    - `queues-and-workflows` は、タスク、キューに入れるジョブ、永続的なワークフロー、イベント／リスナーの使い分け、属性が検出されるようにするモジュール宣言、決定論的なワークフローステップ、最小限の処理を行うスケジュール済みコールバックを扱います。
    - `testing-laravel-rust-apps` は、`tests/` 配下での HTTP 機能テストの作成、`refresh_database` とモデルファクトリーの使用、サブシステムのフェイク化、ジョブ、リスナー、スケジュールされたロジックの直接テストについてエージェントを案内します。
    - `inertia-frontend` は、Inertia v3、React、TypeScript、Tailwind CSS v4 を使用したページ、フォーム、共有 props、Vite Plus アセットの構築についてエージェントを案内します。
    - `upgrading-laravel-rust` は、`laravel-rust` のアップグレード、新しいリリースに同梱された `docs/upgrade.md` の確認、該当する破壊的変更への移行の適用、clippy とテストによる検証についてエージェントを案内します。

<!-- Update `AGENTS.md` and `.agents/skills/` as your application grows. Add notes about your domain terminology, custom services, and internal conventions so every agent session follows your team's patterns. -->
アプリケーションの成長に合わせて、`AGENTS.md` と `.agents/skills/` を更新してください。ドメイン用語、カスタムサービス、内部規約に関するメモを追加し、すべてのエージェントセッションがチームのパターンに従うようにしてください。

<a name="version-matched-framework-documentation"></a>
<!-- ### Version-matched framework documentation -->
### Version-matched framework documentation

<!-- Because Laravel for Rust evolves quickly, an AI agent that relies on memorized training data or web searches can guess outdated signatures or confuse APIs from other frameworks. To prevent that, the `laravel-rust` crate bundles the complete Markdown guides for the exact version your application depends on. -->
Rust向けLaravelは急速に進化しているため、学習データやWeb検索に頼るAIエージェントは、古いシグネチャを推測したり、他のフレームワークのAPIと混同したりする可能性があります。これを防ぐため、`laravel-rust` crateには、アプリケーションが依存する正確なバージョンのMarkdownガイド一式が同梱されています。

<!-- The `writing-laravel-rust-apps` skill includes a small helper script that prints the path to the installed documentation directory for your current `Cargo.lock`: -->
`writing-laravel-rust-apps`スキルには、現在の`Cargo.lock`に対応するインストール済みドキュメントのディレクトリパスを出力する、小さなヘルパスクリプトが含まれています。

```shell
node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs
```

<!-- Agents run this script to read `<docs>/documentation.md` and open the exact guide for the feature they're working on before writing code. You can run the script yourself anytime you want to search or browse the offline guides that match your application's installed version. -->
エージェントはコードを書く前にこのスクリプトを実行して`<docs>/documentation.md`を読み、作業中の機能に対応するガイドを開きます。アプリケーションにインストールされているバージョンに対応するオフラインガイドを検索または閲覧したいときは、いつでも自分でスクリプトを実行できます。

<a name="developing-with-cloud-agents"></a>
<!-- ### Developing with cloud agents -->
### Developing with cloud agents

<!-- You can build Laravel for Rust applications locally on your laptop, and the shared build cache makes local iteration much smoother. Even so, the best day-to-day experience with Laravel for Rust comes from leaning into cloud coding agents, such as [Amp](https://ampcode.com), [Cursor](https://cursor.com), and [Devin](https://devin.ai), and running several of them in parallel. -->
Rust向けLaravelアプリケーションはノートPCでローカルにビルドでき、共有ビルドキャッシュによって反復開発も大幅に円滑になります。それでも、日々の開発で最も快適な体験を得るには、[Amp](https://ampcode.com)、[Cursor](https://cursor.com)、[Devin](https://devin.ai) などのクラウドコーディングエージェントを活用し、複数を並列で実行することが効果的です。

<!-- Rust's compiler catches a wide class of bugs before your code ever runs, though compiling large dependency graphs and running full test suites locally takes disk space, CPU, and time. Running that work in parallel cloud agents lets you keep the compiler's guarantees without fighting disk space or waiting on local builds: -->
Rustのコンパイラーはコード実行前に幅広いバグを検出しますが、大きな依存グラフのコンパイルや全テストのローカル実行には、ディスク容量、CPU、時間が必要です。クラウドエージェントで並列実行すれば、容量確保やローカルビルド待ちに追われず、コンパイラーによる保証を維持できます。

<!--
- **No local disk space or hardware strain.** Cloud sandboxes handle compilation, build caches, and test databases on remote machines, so you aren't constantly managing gigabytes of Cargo artifacts or listening to laptop fans spin while you work.
- **Parallel progress instead of waiting on builds.** Rather than sitting through one compile-and-test cycle at a time on a single branch, you can assign three or four independent tasks to separate cloud agents at once, such as adding a resource endpoint, writing a background job, and updating an Inertia page, and review pull requests as they arrive.
- **Fast verification before you review.** Rust's type checker, `cargo clippy`, TypeScript's type checker, and Laravel's isolated database feature tests give remote agents fast, objective feedback. Paired with `AGENTS.md`, `.agents/skills/`, and the bundled version-matched docs, a cloud agent can implement a feature, run `cargo test` and `npm run check`, resolve compiler or test failures on its own, and open a ready-to-review pull request.
- **Live review on every pull request.** When you host your application on [Laravel Cloud](deployment.md#deploying-to-laravel-cloud), preview environments build and deploy every pull request automatically. You can test an agent's work in a real browser at a live preview URL before merging, without even checking out the branch locally.
-->
- **ローカルディスクやハードウェアの負荷を軽減します。** クラウドサンドボックスはリモートマシンでコンパイル、ビルドキャッシュ、テストデータベースを処理するため、数GBのCargo成果物を常に管理したり、作業中にノートPCのファン音を聞いたりする必要がありません。
- **ビルド待ちの間も並列に進められます。** 1つのブランチでコンパイルとテストを順番に待つ代わりに、リソースエンドポイントの追加、バックグラウンドジョブの作成、Inertiaページの更新など、3〜4個の独立したタスクを別々のエージェントに同時に割り当て、届いたプルリクエストからレビューできます。
- **レビュー前にすばやく検証できます。** Rustの型チェッカー、`cargo clippy`、TypeScriptの型チェッカー、Laravelの分離されたデータベース機能テストは、リモートエージェントに迅速で客観的なフィードバックを与えます。`AGENTS.md`、`.agents/skills/`、バージョンが一致する同梱ドキュメントと組み合わせれば、エージェントは機能を実装し、`cargo test` と `npm run check` を実行してコンパイルやテストの失敗を自ら解消し、レビュー可能なプルリクエストを作成できます。
- **すべてのプルリクエストを実環境でレビューできます。** [Laravel Cloud](deployment.md#deploying-to-laravel-cloud) でホストすると、プレビュー環境が各プルリクエストを自動でビルド、デプロイします。ローカルにブランチをチェックアウトすることなく、マージ前に実際のブラウザーでプレビューURLを開き、エージェントの作業をテストできます。

<!-- To get the most out of parallel cloud agents, keep your tests fast and self-contained using [`refresh_database`](testing.md#refreshing-the-database) and subsystem fakes, keep `AGENTS.md` current as your architecture grows, and split features into clear, independent tasks that agents can verify end to end. -->
並列クラウドエージェントを最大限活用するには、[`refresh_database`](testing.md#refreshing-the-database) とサブシステムのfakeでテストを高速かつ自己完結的に保ち、アーキテクチャの成長に合わせて `AGENTS.md` を更新し、機能をエージェントが端から端まで検証できる明確で独立したタスクに分けてください。
