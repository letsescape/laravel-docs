<!-- # Console -->
# Console

- [Introduction](#introduction)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
    - [Isolatable commands](#isolatable-commands)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Searching](#searching)
    - [Autocomplete and multiline answers](#autocomplete-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Running work with a spinner](#running-work-with-a-spinner)
- [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Not every task in your application begins with an HTTP request. You may need to import a CSV file nightly, prune stale drafts, or repair data in production. Console commands handle these tasks directly from your application's binary, with full access to your configuration, services, and models. -->
アプリケーションのすべての処理がHTTPリクエストで始まるわけではありません。毎晩のCSVインポート、古い下書きの削除、本番データの修復が必要な場合もあります。コンソールコマンドは、設定、サービス、モデルへの完全なアクセスを持ち、アプリケーションのバイナリから直接これらを処理します。

<!-- Running your application binary with no command starts the HTTP server. Passing a command name executes that command instead. While you develop, run commands through the [Laravel CLI](installation.md#installing-the-laravel-cli), which compiles your application and then runs the command you name. It shows the compiler's output only when the build fails: -->
コマンドを指定せずにアプリケーションのバイナリを実行すると、HTTPサーバーが起動します。コマンド名を渡すと、そのコマンドを実行します。開発中は[Laravel CLI](installation.md#installing-the-laravel-cli)を使ってください。アプリケーションをコンパイルしてから指定したコマンドを実行し、ビルド失敗時にだけコンパイラの出力を表示します。

```shell
laravel serve                # serve the application
laravel route:list           # run a command
laravel list                 # list every command
laravel help route:list      # show a command's help
```

<!-- In production, you run the binary you built with the same arguments (`./app migrate --force`). -->
本番環境では、ビルドしたバイナリを同じ引数で実行します（`./app migrate --force`）。

<!-- Every command boots your application and executes inside an [application context](context.md), so `config`, `resolve`, URL helpers, and your [log channels](logging.md) work as they do in HTTP handlers. Because there is no incoming HTTP request, session and request helpers are not available. -->
すべてのコマンドはアプリケーションを起動し、[application context](context.md)内で実行されるため、`config`、`resolve`、URL ヘルパー、および[log channels](logging.md)は HTTP ハンドラー内と同じように動作します。受信する HTTP リクエストがないため、セッションヘルパーとリクエストヘルパーは利用できません。

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Beyond the built-in commands, you can write your own. New applications place each command in its own file under `src/console/`. Define a command by annotating an async function with `#[command]` and its name. Its parameters define the command's input, parsed into typed values by [clap](https://docs.rs/clap/latest/clap/_derive/). For example, this command publishes a draft post: -->
組み込みコマンド以外にも、独自のコマンドを作れます。新しいアプリケーションでは `src/console/` 配下の個別ファイルに配置します。非同期関数に `#[command]` と名前を付けて定義してください。パラメータが入力を定義し、[clap](https://docs.rs/clap/latest/clap/_derive/)が型付きの値に解析します。たとえば、次のコマンドは下書きの投稿を公開します。

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(
    /// The ID of the post to publish.
    id: i64,
    /// Publish the post again if it's already published.
    #[arg(long)]
    force: bool,
    console: &mut Console,
) -> laravel::Result<()> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() && !force {
        console.info(format!("Post `{id}` is already published."));

        return Ok(());
    }

    update!(post { published_at: laravel::now() }).await?;

    console.success(format!("Post `{id}` published."));

    Ok(())
}
```

<!-- The function's doc comment becomes the description shown in `list` and `--help`, and each argument's doc comment documents that argument. Laravel [discovers command functions](#registering-commands) automatically, so you can run the command immediately: -->
関数のドキュメントコメントは `list` と `--help` に表示する説明になり、各引数のドキュメントコメントはその引数の説明になります。Laravelはコマンド関数を自動検出するため、すぐに実行できます（[discovers command functions](#registering-commands)）。

```shell
laravel posts:publish 42 --force
laravel posts:publish --help
```

<!-- In addition to CLI arguments, a command may accept `&mut Console` for output and prompts, [services](container.md) via `Inject<T>`, [config sections](configuration.md#your-own-config-sections) via `Section<T>`, and `&Application`, in any order. These injected parameters are excluded from command-line parsing. For example, the included `inspire` command takes `Inject<Inspiring>` to retrieve its quotes. -->
CLI引数のほかに、出力やプロンプト用の `&mut Console`、`Inject<T>` による[services](container.md)、`Section<T>` による[config sections](configuration.md#your-own-config-sections)、`&Application` を任意の順序で受け取れます。これらの注入パラメータはコマンドライン解析の対象外です。たとえば、付属の `inspire` コマンドは引用を取得するために `Inject<Inspiring>` を受け取ります。

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- A plain parameter like `id` above defines a positional argument. `#[arg(..)]` supports any of clap's [argument attributes](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), including `long` for named options, `short` for single-letter flags, and `default_value_t` for default values. This version of `posts:publish` accepts multiple IDs and a `--min-votes` option: -->
上の `id` のような通常のパラメータは位置引数を定義します。`#[arg(..)]` は、名前付きオプションの `long`、1文字フラグの `short`、デフォルト値の `default_value_t` を含む、clapのすべての[argument attributes](https://docs.rs/clap/latest/clap/_derive/#arg-attributes)をサポートします。次の `posts:publish` は複数のIDと `--min-votes` オプションを受け取ります。

```rust
use laravel::console::{Console, command};

/// Publish draft posts.
#[command("posts:publish")]
pub async fn publish_posts(
    /// The IDs of the posts to publish.
    #[arg(required = true)]
    ids: Vec<i64>,
    /// Publish posts that are already published again.
    #[arg(short, long)]
    force: bool,
    /// Publish only the posts with at least this many votes.
    #[arg(long, value_name = "VOTES", default_value_t = 0)]
    min_votes: i64,
    console: &mut Console,
) -> laravel::Result<()> {
    // ...

    Ok(())
}
```

<!-- Clap converts snake-case parameter names into kebab-case flags: -->
Clapはスネークケースのパラメータ名をケバブケースのフラグに変換します。

```shell
laravel posts:publish 3 7 12 -f --min-votes=10
```

<!-- Each parameter's Rust type determines how clap parses it: -->
各パラメーターの Rust の型によって、clap がそのパラメーターをどのように解析するかが決まります:

<!--
| Type | Command-line behavior |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | Required value. |
| `Option<T>` | Optional value. |
| `bool` with `#[arg(long)]` | Boolean switch (`--force`). |
| `Vec<T>` | Repeated value (`--tag rust --tag laravel`). |
| Enum deriving `clap::ValueEnum` with `#[arg(value_enum)]` | One of the enum's variants, listed in `--help`. |
| Struct deriving `clap::Args` with `#[command(flatten)]` | Shared group of options reused across commands. |
-->
| 型 | コマンドラインでの動作 |
| --- | --- |
| `i64`、`String`、`PathBuf`、およびその他の解析される型 | 必須の値。 |
| `Option<T>` | 省略可能な値。 |
| `#[arg(long)]` を指定した `bool` | ブール値のスイッチ（`--force`）。 |
| `Vec<T>` | 繰り返し指定する値（`--tag rust --tag laravel`）。 |
| `#[arg(value_enum)]` を指定して `clap::ValueEnum` を derive する列挙型 | `--help` に一覧表示される、その列挙型のバリアントのいずれか。 |
| `#[command(flatten)]` を持つ、`clap::Args` を導出する構造体 | コマンド間で再利用される共通のオプショングループ。 |

<!-- Command-level attributes, like aliases, follow the command name. Any of clap's [command attributes](https://docs.rs/clap/latest/clap/_derive/#command-attributes) are supported: -->
エイリアスなどのコマンドレベルの属性は、コマンド名の後に指定します。clap の [command attributes](https://docs.rs/clap/latest/clap/_derive/#command-attributes) はすべてサポートされています:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

<!-- To derive clap traits, import `clap` from `laravel::console` rather than adding a separate `clap` dependency to your `Cargo.toml`. -->
clapのトレイトをderiveするには、`Cargo.toml` に別の `clap` 依存関係を追加せず、`laravel::console` から `clap` をインポートしてください。

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command returning `()` or `Ok(())` exits with status `0`. To return a specific exit code, return `u8` or `laravel::Result<u8>`. For example, this command exits with status `1` if the post is already published: -->
`()` または `Ok(())` を返すコマンドは、ステータス `0` で終了します。特定の終了コードには `u8` または `laravel::Result<u8>` を返してください。たとえば、次のコマンドは投稿が公開済みの場合にステータス `1` で終了します。

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(id: i64, console: &mut Console) -> laravel::Result<u8> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() {
        console.error(format!("Post `{id}` is already published."));

        return Ok(1);
    }

    update!(post { published_at: laravel::now() }).await?;

    Ok(0)
}
```

<!-- If a command returns `Err` or panics, Laravel prints the error to stderr, reports it through your [error handler](errors.md#reporting-errors), and exits with status `1`. In the example above, `find_or_fail` returns an error when the post does not exist, so propagating it with `?` handles missing records cleanly. -->
コマンドが `Err` を返すかパニックすると、Laravelはstderrにエラーを出力し、[error handler](errors.md#reporting-errors)で報告してステータス `1` で終了します。上の例では、投稿が存在しないと `find_or_fail` がエラーを返すため、`?` で伝播すれば欠落したレコードを適切に処理できます。

<a name="command-structs"></a>
<!-- ### Command structs -->
### Command structs

<!-- If you prefer organizing a command's input in a struct, derive `clap::Parser` on the struct and place `#[laravel::console::command]` on the `impl` block containing its `handle` method. The struct's fields define the CLI arguments, and `handle` accepts the same injected parameters as a command function: -->
入力を構造体にまとめたい場合は、構造体に `clap::Parser` をderiveし、`handle` メソッドを含む `impl` ブロックに `#[laravel::console::command]` を付けてください。構造体のフィールドがCLI引数を定義し、`handle` はコマンド関数と同じ注入パラメータを受け取ります。

```rust
use laravel::console::{Console, clap};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[derive(clap::Parser)]
#[command(name = "posts:publish")]
pub struct PublishPost {
    /// The ID of the post to publish.
    id: i64,
}

#[laravel::console::command]
impl PublishPost {
    async fn handle(self, console: &mut Console) -> laravel::Result<()> {
        let mut post = Post::find_or_fail(self.id).await?;

        update!(post { published_at: laravel::now() }).await?;

        console.success(format!("Post `{}` published.", self.id));

        Ok(())
    }
}
```

<!-- Unlike command functions, command structs must be [registered explicitly](#registering-commands). -->
コマンド関数と異なり、コマンド構造体は明示的に登録する必要があります（[registered explicitly](#registering-commands)）。

<a name="isolatable-commands"></a>
<!-- ### Isolatable commands -->
### Isolatable commands

<!-- Sometimes you may want to ensure that only one instance of a command can run at a time. To opt a command into isolation, add `isolatable` to the `#[command]` attribute on a command function or a command struct's `impl` block: -->
コマンドのインスタンスが一度に1つだけ実行されるようにしたい場合があります。コマンドを分離対象にするには、コマンド関数またはコマンド構造体の `impl` ブロックにある `#[command]` 属性に `isolatable` を追加します:

```rust
use laravel::console::command;

#[command("posts:publish", isolatable)]
async fn publish_posts() {
    // ...
}
```

<!--
> [!WARNING]
> To coordinate locks across separate processes or servers, configure a shared cache store like `database` or `redis` as your application's default cache driver. The default `memory` store only coordinates runs within a single process.
-->
> [!WARNING]
> 別々のプロセスやサーバ間でロックを調整するには、`database` や `redis` などの共有キャッシュストアをアプリケーションのデフォルトのキャッシュドライバとして設定してください。デフォルトの `memory` ストアは、単一のプロセス内の実行のみを調整します。

<!-- Marking a command as `isolatable` automatically adds an `--isolated` option to the command without you having to declare it yourself. When you run the command with `--isolated`, Laravel tries to acquire an [atomic lock](cache.md#atomic-locks) using your application's default cache store: -->
コマンドを `isolatable` として指定すると、自分で宣言しなくても `--isolated` オプションがコマンドに自動的に追加されます。`--isolated` を付けてコマンドを実行すると、Laravel はアプリケーションのデフォルトのキャッシュストアを使って [atomic lock](cache.md#atomic-locks) の取得を試みます:

```shell
laravel posts:publish --isolated
```

<!-- If another instance of the command is already running, Laravel prints `The [posts:publish] command is already running.` and skips executing the handler. Without the `--isolated` flag, the command runs normally without checking or acquiring the lock. -->
コマンドの別のインスタンスがすでに実行中の場合、Laravel は `The [posts:publish] command is already running.` と出力し、ハンドラの実行をスキップします。`--isolated` フラグがない場合、コマンドはロックの確認や取得を行わずに通常どおり実行されます。

<!-- If you want a command to always acquire the lock on every run without callers needing to pass `--isolated`, use `isolated` instead of `isolatable`: -->
呼び出し側が `--isolated` を渡さなくても、コマンドが実行のたびに必ずロックを取得するようにするには、`isolatable` の代わりに `isolated` を使います:

```rust
use laravel::console::command;

#[command("posts:publish", isolated)]
async fn publish_posts() {
    // ...
}
```

<a name="customizing-the-exit-code"></a>
<!-- #### Customizing the exit code -->
#### Customizing the exit code

<!-- By default, when an isolated command is skipped because another instance is already running, it still exits with status code `0` (success). If a script or monitoring job needs to know that the command was skipped, you can pass a custom exit code (between `0` and `255`) to the `--isolated` option: -->
デフォルトでは、分離されたコマンドが別のインスタンスの実行中を理由にスキップされた場合でも、ステータスコード `0`（成功）で終了します。スクリプトや監視ジョブでコマンドがスキップされたことを把握する必要がある場合は、`--isolated` オプションにカスタム終了コード（`0` から `255` まで）を渡せます:

```shell
laravel posts:publish --isolated=12
```

<a name="lock-id"></a>
<!-- #### Lock ID -->
#### Lock ID

<!-- By default, Laravel keys the lock on the command's name, so only one instance of the command can run at a time regardless of its arguments. Sometimes you may want to allow concurrent runs for different inputs, such as letting two different teams run `users:import` at the same time while still preventing duplicate imports for the same team. -->
デフォルトでは、Laravel はコマンド名をロックのキーとして使うため、引数に関係なく、一度に実行できるコマンドのインスタンスは1つだけです。同じチームの重複インポートは防ぎつつ、異なる2つのチームが同時に `users:import` を実行できるようにするなど、異なる入力に対して並行実行を許可したい場合があります。

<!-- On a command struct, define an `isolatable_id` method returning a value that scopes the lock (any type implementing `Display`): -->
コマンド構造体に、ロックの範囲を定める値（`Display` を実装する任意の型）を返す `isolatable_id` メソッドを定義します:

```rust
use laravel::console::clap;

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    team: u64,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolatable_id(&self) -> u64 {
        self.team
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="lock-expiration"></a>
<!-- #### Lock expiration -->
#### Lock expiration

<!-- Laravel automatically releases the lock as soon as your command finishes, even if it returns an error. If the process is killed or interrupted before it can release the lock, the lock expires automatically after one hour. -->
Laravelは、コマンドがエラーを返した場合でも、終了するとすぐにロックを解放します。ロックを解放する前にプロセスが強制終了または中断された場合、ロックは1時間後に自動的に期限切れになります。

<!-- For a command that runs every few minutes, an hour is a long time to stay blocked after a crash. To change that fallback expiration, add `isolated_for` to the `#[command]` attribute. Choose a duration longer than the command's expected runtime, since another instance can start once the lock expires: -->
数分おきに実行されるコマンドでは、クラッシュ後に1時間ブロックされたままになるのは長すぎます。このフォールバックの有効期限を変更するには、`#[command]`属性に`isolated_for`を追加します。ロックの有効期限が切れると別のインスタンスが開始される可能性があるため、コマンドの想定実行時間より長い期間を指定してください:

```rust
use laravel::console::command;

#[command("feeds:sync", isolated, isolated_for = 10.minutes())]
async fn sync_feeds() {
    // ...
}
```

<!-- If the expiration depends on the command's arguments, define an `isolated_for` method on a [command struct](#command-structs) instead. For example, you may give a full import more time than an incremental one: -->
有効期限がコマンドの引数に依存する場合は、代わりに[command struct](#command-structs)に`isolated_for`メソッドを定義します。例えば、完全インポートには増分インポートより長い時間を設定できます:

```rust
use laravel::console::clap;
use laravel::time::{Span, ToSpan};

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    #[arg(long)]
    full: bool,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolated_for(&self) -> Span {
        if self.full { 2.hours() } else { 15.minutes() }
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Laravel automatically discovers and registers every `#[command]` function in your application's `app` crate, regardless of which module it lives in, as long as the module is declared with `mod`. -->
モジュールを `mod` で宣言してあれば、Laravelはアプリケーションの `app` クレート内のどのモジュールにある `#[command]` 関数も、自動検出して登録します。

<!-- Register [command structs](#command-structs) in `src/app.rs` using `commands.add`: -->
`src/app.rs` で `commands.add` を使い、[command structs](#command-structs)を登録してください。

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

<!-- Registering a command with the same name replaces the previous definition, allowing your application to override package or framework commands. Packages register their commands through their [service provider](packages.md#commands). -->
同じ名前のコマンドを登録すると以前の定義が置き換わるため、アプリケーションからパッケージやフレームワークのコマンドを上書きできます。パッケージは[service provider](packages.md#commands)を通じてコマンドを登録します。

<!-- To run console commands on a recurring schedule, configure them in the [task scheduler](scheduling.md). -->
定期的にコマンドを実行するには、[task scheduler](scheduling.md)に設定してください。

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- Commands write status messages and primary output to separate streams so piped output stays clean. Status messages go to stderr with colored markers: -->
コマンドは、パイプに渡す出力を明確に保つため、状態メッセージと主要な出力を別々のストリームに書き込みます。状態メッセージは色付きのマーカーとともにstderrに出力します。

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

<!-- Primary output goes to stdout. Use `line` to print a plain line and `new_line` to print a blank line: -->
主要な出力はstdoutに送ります。通常の行には `line`、空行には `new_line` を使います。

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

<!-- `table` also writes to stdout and wraps cells to fit the terminal width. Pass a header array and rows of matching length: -->
`table` もstdoutに出力し、ターミナルの幅に収まるようセルを折り返します。ヘッダー配列と、それと同じ長さの各行を渡してください。

```rust
let users = User::all().await?;

console.table(
    ["Name", "Email"],
    users.iter().map(|user| [&user.name, &user.email]),
);
```

<!-- To display a titled message block on stderr (post-install instructions, for example), use `note`: -->
タイトル付きのメッセージブロックを stderr に表示するには（インストール後の手順など）、`note` を使用します:

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To style parts of a line, use `markup`. Tags accept `fg`, `bg`, and `options` separated by semicolons, and `</>` closes the tag: -->
行の一部にスタイルを付けるには `markup` を使います。タグには `fg`、`bg`、`options` をセミコロン区切りで指定し、`</>` で閉じます。

```rust
use laravel::console::escape_markup;

console.markup(
    "<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>",
);

let name = console.ask("What is your name?").await?;

console.markup(format!(
    "<fg=sky-400>Hello, {}.</>",
    escape_markup(&name),
));
```

<!-- Colors accept ANSI names (`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors) (`emerald-400`), or hex codes (`#ff8800`). Always wrap untrusted or user-supplied text with `escape_markup` so `<` characters are not parsed as tags. -->
色には ANSI 名（`red`）、[Tailwind CSS colors](https://tailwindcss.com/docs/colors)（`emerald-400`）、または16進数コード（`#ff8800`）を指定できます。`<` 文字がタグとして解析されないように、信頼できないテキストやユーザーが入力したテキストは必ず `escape_markup` で囲んでください。

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command supports the global `--quiet` (`-q`) and `--verbose` (`-v`) flags. Repeat `-v` up to three times to increase detail: -->
すべてのコマンドはグローバルな `--quiet`（`-q`）と `--verbose`（`-v`）フラグをサポートします。`-v` は3回まで重ねて詳細度を上げられます。

```shell
laravel users:import -v
laravel users:import -vvv
laravel users:import --quiet
```

<!-- Write verbosity-gated messages using `verbose`, `very_verbose`, and `debug`. Each line prints only when the user passes that verbosity level or higher: -->
`verbose`、`very_verbose`、`debug` で詳細度に応じたメッセージを書きます。各行は、ユーザーがその詳細度以上を指定したときだけ出力されます。

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

<!--
| Flag | Output shown |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures only. |
| None | Standard messages, output, and progress displays. |
| `-v` | Adds `verbose` lines. |
| `-vv` | Adds `very_verbose` lines. |
| `-vvv` | Adds `debug` lines. |
-->
| フラグ | 表示される出力 |
| --- | --- |
| `-q`, `--quiet` | `console.error` とコマンドの失敗のみ。 |
| なし | 標準メッセージ、出力、進捗表示。 |
| `-v` | `verbose` の行を追加します。 |
| `-vv` | `very_verbose` の行を追加します。 |
| `-vvv` | `debug` 行を追加します。 |

<!-- When computing diagnostic output is expensive, check the verbosity level before doing the work: -->
診断出力の計算にコストがかかる場合は、処理の前に詳細度を確認してください。

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

<!-- Use `is_very_verbose`, `is_debug`, and `is_quiet` to check the other levels. -->
他のレベルは `is_very_verbose`、`is_debug`、`is_quiet` で確認します。

<a name="prompting-for-input"></a>
<!-- ## Prompting for input -->
## Prompting for input

<!-- When a command needs interactive input from the person running it, such as the name and email of a new user, use `ask` for text, `password` for hidden input, and `confirm` for yes-or-no questions: -->
新しいユーザーの名前やメールアドレスなど、実行者から対話的な入力を得るには、テキストに `ask`、非表示の入力に `password`、はい・いいえの質問に `confirm` を使います。

```rust
use laravel::console::{Console, command};
use laravel::model::create;

use crate::models::User;

/// Create a user.
#[command("user:create")]
pub async fn create_user(console: &mut Console) -> laravel::Result<()> {
    let name = console.ask("What is the user's name?").required(true).await?;
    let email = console.ask("What is their email address?").required(true).await?;
    let password = console.password("Choose a password").required(true).await?;

    if !console.confirm("Create the user?").default(true).await? {
        return Ok(());
    }

    create!(User {
        name: &name,
        email: &email,
        password: &password,
    })
    .await?;

    console.success("User created.");

    Ok(())
}
```

<!-- `ask` and `password` return a `String`, while `confirm` returns a `bool`. You may provide a `default` that the user can accept by pressing Enter: -->
`ask` と `password` は `String`、`confirm` は `bool` を返します。Enterで選択できる `default` を指定できます。

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

<!-- If the user presses Ctrl+C during a prompt, Laravel returns `PromptError::Cancelled`. Propagating it with `?` exits the command with status `130` without reporting an error. -->
プロンプト中にCtrl+Cを押すと、Laravelは `PromptError::Cancelled` を返します。`?` で伝播すると、エラーを報告せずステータス `130` でコマンドを終了します。

<!-- For destructive commands that should pause before running in production, call `confirm_to_proceed` with your command's `--force` flag. When `APP_ENV` is `production` and `force` is `false`, Laravel warns that the application is in production and asks for confirmation with a default of no, returning `false` after printing `"Command cancelled."` if the user declines: -->
本番環境で実行前に確認のため一時停止すべき破壊的なコマンドでは、コマンドの`--force`フラグを渡して`confirm_to_proceed`を呼び出します。`APP_ENV`が`production`で、`force`が`false`の場合、Laravelはアプリケーションが本番環境にあることを警告し、デフォルトを「いいえ」として確認を求めます。ユーザーが拒否した場合は、`"Command cancelled."`を出力してから`false`を返します。

```rust
if !console.confirm_to_proceed(force).await? {
    return Ok(1);
}
```

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- Passing `.required(true)` rejects empty answers. For custom validation rules, attach a `validate` closure that returns an error message when the input is invalid: -->
`.required(true)` を指定すると空の回答を拒否します。独自のバリデーションには、入力が不正なときにエラーメッセージを返す `validate` クロージャを追加してください。

```rust
let email = console
    .ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') {
            Ok(())
        } else {
            Err("Enter an email address.")
        }
    })
    .await?;

let password = console
    .password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 {
            Ok(())
        } else {
            Err("Use at least eight characters.")
        }
    })
    .await?;
```

<!-- In an interactive terminal, validation errors re-prompt the user until they provide a valid answer. Because `validate` is synchronous, load any data it needs (existing emails, for example) before displaying the prompt. `placeholder` renders dimmed hint text in an empty input without setting a default value. -->
対話型ターミナルでは、検証エラーが発生すると、有効な回答が入力されるまでユーザーに再入力を求めます。`validate` は同期的に実行されるため、必要なデータ（既存のメールアドレスなど）はプロンプトを表示する前に読み込んでください。`placeholder` は、デフォルト値を設定せずに、空の入力欄に薄い色のヒントテキストを表示します。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- Use `choice` to present a single-select menu navigated with arrow keys, and `multiselect` to allow toggling multiple options with the space bar. When given string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`: -->
`choice` は矢印キーで操作する単一選択メニュー、`multiselect` はスペースキーで複数項目を切り替えるメニューを表示します。文字列の選択肢を渡すと、`choice` は `String`、`multiselect` は `Vec<String>` を返します。

```rust
let queue = console
    .choice("Which queue?", ["default", "high"])
    .default("default")
    .await?;

let roles = console
    .multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

<!-- Defaults match an option's value rather than its index. Chain `.searchable()` on either menu to let users filter options by typing, and `.required(true)` on `multiselect` to require at least one selection. To pick from a large table without loading every row up front, use a [search prompt](#searching) instead. -->
デフォルト値はインデックスではなく、選択肢の値と照合されます。どちらのメニューでも`.searchable()`をチェーンすると、ユーザーが入力して選択肢を絞り込めます。また、`multiselect`に`.required(true)`をチェーンすると、少なくとも1つの選択を必須にできます。大きなテーブルからすべての行を事前に読み込まずに選択するには、代わりに[search prompt](#searching)を使用します。

<!-- When you want an option's display label to differ from its returned value, pass `Choice` items. Each `Choice` can also include a hint and preserves your value's Rust type, like an enum: -->
選択肢の表示ラベルを返される値と異なるものにしたい場合は、`Choice` の項目を渡します。各 `Choice` にはヒントも含めることができ、列挙型など、値の Rust の型が保持されます。

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console
    .choice(
        "Which environment?",
        [
            Choice::new(Environment::Production, "Production")
                .hint("Live customer traffic"),
            Choice::new(Environment::Staging, "Staging")
                .hint("Testing environment"),
        ],
    )
    .default(Environment::Staging)
    .await?;
```

<!-- Defaults, validation callbacks, and scripted test answers all operate on the underlying choice values rather than their display labels. -->
デフォルト値、バリデーションコールバック、テストで指定する回答は、すべて表示ラベルではなく実際の選択肢の値を使います。

<a name="searching"></a>
<!-- ### Searching -->
### Searching

<!-- A `searchable` menu filters options you've already loaded into memory, which isn't practical when picking from a large table. Instead, use `search` to query matching options as the user types. Laravel calls your closure with the current search text (starting with an empty string when the prompt opens) and displays the `Choice` items you return: -->
`searchable`メニューは、すでにメモリに読み込まれた選択肢を絞り込むため、大きなテーブルから選択する場合には実用的ではありません。代わりに`search`を使用すると、ユーザーの入力に合わせて一致する選択肢をクエリできます。Laravelは現在の検索テキストを渡してクロージャを呼び出し（プロンプトを開いたときは空の文字列から始まります）、返された`Choice`項目を表示します。

```rust
use laravel::console::Choice;

let user_id = console
    .search("Which user?", |query: String| async move {
        let users = User::query()
            .filter(User::name.contains(&query))
            .limit(10)
            .get()
            .await?;

        Ok(users.into_iter().map(|user| Choice::new(user.id, user.name)))
    })
    .placeholder("Search by name")
    .await?;
```

<!-- Laravel waits for each query to finish before redrawing the list, so keep the query fast and limit the number of rows returned. If your closure returns an error, the prompt fails with `PromptError::Search`. -->
Laravelは各クエリの完了を待ってからリストを再描画するため、クエリを高速に保ち、返される行数を制限してください。クロージャがエラーを返した場合、プロンプトは`PromptError::Search`で失敗します。

<!-- You may also chain `.validate(...)` to check the chosen value before the prompt accepts it: -->
`.validate(...)`をチェーンして、プロンプトが選択された値を受け入れる前に検証することもできます。

```rust
let user_id = console
    .search("Which user?", search_users)
    .validate(|&id| {
        if id == 1 {
            Err("That user is protected.")
        } else {
            Ok(())
        }
    })
    .await?;
```

<!-- Because a search prompt can't define a default value, it fails with `PromptError::NonInteractive` when the command [runs unattended](#running-unattended). Accept the value as a command argument as well, and only prompt when the caller omits it. -->
検索プロンプトにはデフォルト値を定義できないため、コマンドを無人で実行する場合（[runs unattended](#running-unattended)）、`PromptError::NonInteractive`で失敗します。コマンドの引数としても値を受け取り、呼び出し元が値を省略した場合にのみプロンプトを表示してください。

<a name="autocomplete-and-multiline-answers"></a>
<!-- ### Autocomplete and multiline answers -->
### Autocomplete and multiline answers

<!-- `ask` can suggest completions as the user types, using either a static list or a closure that receives the current input: -->
`ask` は固定リストや現在の入力を受け取るクロージャを使い、入力中に補完候補を提示できます。

```rust
let language = console
    .ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console
    .ask("Which user?")
    .autocomplete(move |input: &str| {
        emails
            .iter()
            .filter(|email| email.starts_with(input))
            .cloned()
            .collect()
    })
    .await?;
```

<!-- Autocomplete suggestions do not restrict what the user may enter, so add `.validate(..)` if the input must match a known option. Keep autocomplete closures fast since they run on every keystroke. -->
補完候補は入力値を制限しないため、既知の選択肢に一致する必要があれば `.validate(..)` を追加してください。補完クロージャはキー入力ごとに実行されるため、短時間で処理してください。

<!-- For longer responses, chain `.multiline()`. Pressing Enter inserts a newline; pressing **Escape** previews the text and **Enter** submits it: -->
長い回答には `.multiline()` を指定してください。Enterで改行を入れ、**Escape**でプレビューし、**Enter**で送信します。

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or cron job runs your command, nobody is present to answer interactive prompts. Pass `--no-interaction` (`-n`) to automatically answer every prompt with its default value. Laravel also enters non-interactive mode automatically when stdin is not attached to a terminal. Every prompt that runs in non-interactive mode (including confirmations) needs a `.default(..)`, or the command fails with `PromptError::NonInteractive`. Because `search` prompts can't have a default, skip them when the caller supplies the value on the command line. -->
デプロイスクリプトや cron ジョブがコマンドを実行する場合、対話型プロンプトに回答する人はいません。`--no-interaction`（`-n`）を渡すと、すべてのプロンプトにデフォルト値で自動的に回答します。stdin がターミナルに接続されていない場合も、Laravel は自動的に非対話モードに入ります。非対話モードで実行されるすべてのプロンプト（確認を含む）には `.default(..)` が必要です。そうでない場合、コマンドは `PromptError::NonInteractive` で失敗します。`search` プロンプトにはデフォルト値を設定できないため、呼び出し元がコマンドラインで値を指定した場合はスキップしてください。

<!-- Because `--quiet` does not disable prompts on its own, pass both flags for fully unattended runs: -->
`--quiet` だけではプロンプトを無効にしないため、完全な無人実行では両方のフラグを渡してください。

```shell
laravel user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command processes thousands of records, displaying a progress bar shows how far along the work is. Use a progress bar when you know the total number of items, or a spinner when the total is unknown. For example, this command deletes unpublished drafts while advancing a progress bar: -->
数千件のレコードを処理するとき、プログレスバーで進捗を表示できます。総数が分かる場合はプログレスバー、不明な場合はスピナーを使います。たとえば、次のコマンドは未公開の下書きを削除しながらプログレスバーを進めます。

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query()
        .filter(Post::published_at.is_null())
        .get()
        .await?;

    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

<!-- A spinner follows the same lifecycle without a total count: -->
スピナーも総数を指定しない点以外は同じライフサイクルです。

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

<!-- Call `message` to update the display's label and `hint` to render dimmed text underneath it. End any progress bar or spinner with `finish`, `cancel`, or `fail`. These methods only update the visual display; return an exit code or error from your command to control its exit status. -->
`message` でラベルを更新し、`hint` で下に薄い文字を表示します。プログレスバーやスピナーは `finish`、`cancel`、`fail` で終了してください。これらは表示だけを更新するため、終了ステータスはコマンドからコードやエラーを返して制御します。

<!-- Because a progress display holds a mutable borrow of `Console` until finished, complete any interactive prompts before starting one. -->
進捗表示は終了まで `Console` を可変借用するため、開始前にすべての対話型プロンプトを完了してください。

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `progress_each` iterates over a collection, runs an async closure for each item, and advances the progress bar automatically, returning the collected outputs in order. Here is `posts:prune` written with `progress_each`: -->
`progress_each` はコレクションを反復し、各項目で非同期クロージャを実行して自動でプログレスバーを進め、出力を順番に集めて返します。以下は `progress_each` を使った `posts:prune` です。

```rust
let drafts = Post::query()
    .filter(Post::published_at.is_null())
    .get()
    .await?;

console
    .progress_each("Deleting drafts", drafts, async |draft, mut progress| {
        progress.message(format!("Deleting {}", draft.title));

        draft.delete().await
    })
    .await?;
```

<!-- The collection must have a known length (a `Vec`, array, or range). If any iteration returns an error, `progress_each` stops immediately and returns that error. -->
コレクションの長さは既知である必要があります（`Vec`、配列、範囲など）。いずれかの反復でエラーが返されると、`progress_each` は直ちに停止し、そのエラーを返します。

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- Use `spin` to show a spinner while an async closure executes and return its output: -->
非同期クロージャの実行中にスピナーを表示し、その出力を返すには `spin` を使います。

```rust
let users = console
    .spin("Loading users...", async || User::all().await)
    .await?;
```

<!-- If the closure returns an error, the spinner marks itself as failed and `spin` propagates the error. -->
クロージャがエラーを返すと、スピナーは失敗表示となり、`spin` がエラーを伝播します。

<!-- To render multiple progress bars and spinners together under a shared heading, use `progress_group`. -->
共通の見出しの下に複数のプログレスバーやスピナーを表示するには、`progress_group` を使います。

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C or when a process manager sends `SIGTERM`. By default, the command terminates immediately. To finish the current unit of work before exiting, call `console.trap_shutdown` and check `is_requested` at a safe checkpoint. For example, this command deletes drafts in pages and stops after finishing the current page: -->
Ctrl+Cを押すかプロセスマネージャーが `SIGTERM` を送ると、OSはコマンドにシグナルを送信します。デフォルトでは即座に終了します。現在の処理単位を終えてから終了するには、`console.trap_shutdown` を呼び出し、安全な地点で `is_requested` を確認します。次の例では下書きをページ単位で削除し、現在のページを終えてから停止します。

```rust
use laravel::console::{Console, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let shutdown = console.trap_shutdown()?;

    let mut pages = Post::query()
        .filter(Post::published_at.is_null())
        .chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if shutdown.is_requested() {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

<!-- `trap_shutdown` traps Ctrl+C (`Signal::Interrupt`) on all platforms and `SIGTERM` (`Signal::Terminate`) on Unix. Trapping a signal does not exit the command or change its exit status. Returning `Ok(130)` when interrupted follows the standard shell convention for Ctrl+C so calling scripts know the work did not finish. -->
`trap_shutdown` は全プラットフォームのCtrl+C（`Signal::Interrupt`）とUnixの `SIGTERM`（`Signal::Terminate`）を捕捉します。シグナルの捕捉だけでは終了したり終了ステータスが変わったりしません。中断時に `Ok(130)` を返すと、Ctrl+Cの標準的なシェル規約に従い、呼び出し元のスクリプトが未完了を認識できます。

<!-- The `Shutdown` handle returned by `trap_shutdown` is `Clone` and provides `wait`, so you can race an async operation against shutdown using `task::select!`: -->
`trap_shutdown` が返す `Shutdown` ハンドルは `Clone` で、`wait` を提供するため、`task::select!` で非同期処理とシャットダウンを競合させられます。

```rust
use laravel::task;

task::select! {
    result = sync_feeds() => result?,
    _ = shutdown.wait() => {
        console.info("Shutting down...");
    }
}
```

<!-- To handle other signals, such as `Signal::Hangup` to reload configuration on Unix, register a callback with `console.trap`. Signal callbacks execute on the command's task while it awaits, so keep them brief and handle cleanup in your main loop: -->
Unixで設定を再読込する `Signal::Hangup` など、他のシグナルは `console.trap` にコールバックを登録して処理します。コールバックはコマンドのタスクが待機中に実行されるため、短い処理に留め、後処理はメインループで行ってください。

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::Signal;

let reload = Arc::new(AtomicBool::new(false));
let flag = Arc::clone(&reload);

console.trap(Signal::Hangup, move |_| {
    flag.store(true, Ordering::Relaxed);
})?;
```

<!-- `Signal::Interrupt` handles Ctrl+C on all platforms. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`. -->
`Signal::Interrupt` は全プラットフォームでCtrl+Cを処理します。Unixでは `Terminate`、`Hangup`、`Quit`、`User1`、`User2` も捕捉できます。

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Commands like `serve`, `queue:work`, or a custom feed poller run indefinitely until stopped. By default, Laravel wraps each command in a `command` [span](logging.md#command-context) for its entire lifetime. On a command that never exits, that span stays open forever and groups all work into a single unfinished [trace](tracing.md). Add `long_running` to the attribute so the command runs without an enclosing span: -->
`serve`、`queue:work`、カスタムのフィードポーラーなどのコマンドは、停止されるまで無期限に実行されます。デフォルトでは、Laravel は各コマンドを、その実行期間全体にわたって `command` [span](logging.md#command-context) で囲みます。終了しないコマンドでは、そのスパンが永遠に開いたままとなり、すべての処理が1つの未完了の [trace](tracing.md) にまとめられます。コマンドを囲むスパンなしで実行するには、属性に `long_running` を追加します。

```rust
use laravel::console::command;
use laravel::prelude::*;
use laravel::task;

use crate::feeds;

/// Fetch new posts from every feed until stopped.
#[command("feeds:watch", long_running)]
pub async fn watch_feeds() -> laravel::Result<()> {
    loop {
        feeds::refresh().await?;

        task::sleep(5.minutes()).await;
    }
}
```

<!-- For a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the `impl` block. -->
[command struct](#command-structs)では、`impl` ブロックに `#[laravel::console::command(long_running)]` を指定します。

<!-- If a long-running command keeps state in memory that needs periodic upkeep, such as counters you flush to the database, you may enable your application's [ticks](tasks.md#ticks) for that command by adding `with_ticks` (for example, `#[command("feeds:watch", long_running, with_ticks)]`). Inside those ticks, the process host is `Host::Command("feeds:watch")`, and any tick marked with `run_on_shutdown` runs one final time when the command exits. -->
長時間動くコマンドで、定期的にデータベースへ反映するカウンターなど、保守が必要な状態をメモリに保持する場合、`with_ticks` を追加して[ticks](tasks.md#ticks)を有効にできます。たとえば `#[command("feeds:watch", long_running, with_ticks)]` と指定します。そのtick内のプロセスホストは `Host::Command("feeds:watch")` で、`run_on_shutdown` 付きのtickは終了時に最後の1回が実行されます。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Console commands and [scheduled callbacks](scheduling.md) can start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, like HTTP handlers do. When the command returns, Laravel waits for in-flight background work to finish before exiting. For example, this command announces a post to a webhook in the background: -->
コンソールコマンドと[scheduled callbacks](scheduling.md)も、HTTPハンドラーと同様に `task::background` や `event::dispatch_background` で[background work](tasks.md#managed-background-work)を開始できます。コマンドが返ると、Laravelは進行中の処理の完了を待って終了します。たとえば、次のコマンドはバックグラウンドでWebhookに投稿を通知します。

```rust
use laravel::console::{Console, command};
use laravel::http::client;
use laravel::task;
use serde_json::json;

use crate::models::Post;

/// Announce a published post to the newsletter service.
#[command("posts:announce")]
pub async fn announce_post(id: i64, console: &mut Console) -> laravel::Result<()> {
    let post = Post::find_or_fail(id).await?;
    let title = post.title.clone();

    task::background(async move {
        client::post("https://example.com/webhooks/announcements")
            .json(json!({ "post_id": post.id, "title": post.title }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    console.success(format!("Announcing `{title}`."));

    Ok(())
}
```

<!-- Laravel waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default), and Ctrl+C or `SIGTERM` cuts the wait short. Background task failures are sent to your [error handler](errors.md#reporting-errors) without changing the command's exit status. -->
Laravelは `SERVER_SHUTDOWN_TIMEOUT`（デフォルト20秒）まで待機し、Ctrl+Cや `SIGTERM` で待機を打ち切ります。バックグラウンドタスクの失敗は、終了ステータスを変えず[error handler](errors.md#reporting-errors)に送信します。

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To test a command, pass the command string (the part after `laravel`) to `app.command`: -->
コマンドをテストするには、`laravel` の後に続く文字列を `app.command` に渡します。

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let post = create!(Post {
        title: "My first post",
        user: &user,
    })
    .await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

<!-- The command executes in the test's process, and the returned assertion helper captures stdout and stderr separately. `line` and `table` output go to stdout (`assert_output_contains`), while status messages, notes, and progress go to stderr (`assert_error_output_contains`). Use `assert_output_missing`, `assert_error_output_missing`, and `assert_no_output` to check absent output, and `assert_exit_code` or `assert_failed` to verify exit codes. -->
コマンドはテストのプロセス内で実行され、戻り値のアサーションヘルパがstdoutとstderrを別々に取得します。`line` と `table` はstdout（`assert_output_contains`）、状態メッセージ、注記、進捗はstderr（`assert_error_output_contains`）に出力します。出力がないことの確認には `assert_output_missing`、`assert_error_output_missing`、`assert_no_output` を、終了コードには `assert_exit_code` または `assert_failed` を使います。

<!-- `app.command` splits the string using shell-like quoting without invoking a shell. To pass exact argument strings directly, use `app.command_args(["posts:publish", "42", "--force"])`. -->
`app.command` はシェルを起動せず、シェル風の引用規則で文字列を分割します。正確な引数文字列を直接渡すには、`app.command_args(["posts:publish", "42", "--force"])` を使ってください。

<!-- To test interactive prompts, script the answers in the order the command asks them before awaiting: -->
対話型プロンプトのテストでは、awaitする前に、質問の順序に沿って回答を指定してください。

```rust
#[laravel::test]
async fn it_creates_a_user(app: Application) {
    app.command("user:create")
        .expects_question("What is the user's name?", "Taylor")
        .expects_question("What is their email address?", "taylor@laravel.com")
        .expects_password("Choose a password", "secret-password")
        .expects_confirmation("Create the user?", true)
        .await
        .assert_successful();
}
```

<!-- Use `expects_choice` and `expects_multiselect` for menus, passing the underlying choice values (like `Environment::Staging`). For search prompts, call `expects_search` with the prompt text, search query, and selected value (for example, `.expects_search("Which user?", "tay", 1)`). Laravel runs your search closure with that query and fails the test if the selected value isn't among the results. -->
メニューには `expects_choice` と `expects_multiselect` を使用し、基になる選択肢の値（`Environment::Staging` など）を渡します。検索プロンプトでは、プロンプトのテキスト、検索クエリ、選択された値を指定して `expects_search` を呼び出します（例: `.expects_search("Which user?", "tay", 1)`）。Laravel はそのクエリで検索クロージャを実行し、選択された値が結果に含まれていなければテストを失敗させます。

<!-- Once you script any answer, you must script every prompt the command asks; the test fails on an unused expectation, an unexpected prompt, or an answer rejected by validation. Without scripted answers, each prompt uses its default. -->
いずれかの回答をスクリプトで指定した場合は、コマンドが表示するすべてのプロンプトに対して回答を指定する必要があります。使用されなかった期待値、予期しないプロンプト、またはバリデーションで拒否された回答があると、テストは失敗します。回答をスクリプトで指定しない場合、各プロンプトではデフォルト値が使用されます。

<!-- To test signal traps, send a simulated signal with `sends_signal`: -->
シグナルトラップをテストするには、`sends_signal` で模擬シグナルを送信します。

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

<!-- Tests do not wait for a command's [background work](#background-work). -->
テストではコマンドの[background work](#background-work)を待ちません。

<!--
> [!WARNING]
> Commands execute their real side effects in tests. For example, running `key:generate` without `--show` modifies `.env` in your working directory. `serve` cannot run inside a test; test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> コマンドはテスト内でも実際の副作用を発生させます。たとえば、`--show` なしで `key:generate` を実行すると、作業ディレクトリ内の `.env` が変更されます。`serve` はテスト内では実行できません。代わりに [HTTP tests](testing.md#making-requests) でルートをテストしてください。
