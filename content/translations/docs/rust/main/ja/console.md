<!-- # Console -->
# Console

<!--
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Stopping gracefully](#stopping-gracefully)
    - [Logging](#logging)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Listing routes](#listing-routes)
- [Generating an encryption key](#generating-an-encryption-key)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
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
-->
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Stopping gracefully](#stopping-gracefully)
    - [Logging](#logging)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Listing routes](#listing-routes)
- [Generating an encryption key](#generating-an-encryption-key)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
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

<!-- Not every job in your application starts with a web request. You may need to import a CSV file every night, delete stale drafts, or fix a few rows in production. Console commands handle these jobs. They're part of your application's own binary, so a command sees the same configuration, services, and models as your routes. -->
アプリケーションのすべての処理が Web リクエストから始まるわけではありません。毎晩 CSV ファイルをインポートしたり、古い下書きを削除したり、本番環境で数行のデータを修正したりする必要があるかもしれません。コンソールコマンドは、こうした処理を担います。コンソールコマンドはアプリケーション自体のバイナリの一部なので、ルートと同じ設定、サービス、モデルにアクセスできます。

<!-- Run the binary without a command and it serves your application. Name a command and it runs that command instead: -->
コマンドを指定せずにバイナリを実行すると、アプリケーションを配信します。コマンド名を指定すると、代わりにそのコマンドを実行します:

```shell
cargo run                        # serve the application
cargo run -- route:list          # run a command
cargo run -- list                # list every command
cargo run -- help route:list     # show a command's help
```

<!-- The `--` passes the rest of the arguments to your application rather than to Cargo. -->
`--` は、残りの引数を Cargo ではなくアプリケーションに渡します。

<!-- Every command boots your application and runs in an [application context](context.md), so `config`, `resolve`, and the URL helpers work as they do in a handler. A command has no HTTP request, so it can't use the session or the other request helpers. -->
すべてのコマンドはアプリケーションを起動し、[application context](context.md)内で実行されるため、`config`、`resolve`、URL ヘルパーはハンドラー内と同じように動作します。コマンドには HTTP リクエストがないため、セッションやその他のリクエストヘルパーは使用できません。

<a name="serving-your-application"></a>
<!-- ## Serving your application -->
## Serving your application

<!-- The `serve` command runs when you don't name one. It serves your application on `127.0.0.1:8000` until you press Ctrl+C: -->
コマンド名を指定しない場合は、`serve` コマンドが実行されます。Ctrl+C を押すまで、`127.0.0.1:8000` でアプリケーションを配信します:

```shell
cargo run
cargo run -- serve --host=0.0.0.0 --port=8080
```

<!-- The host and port come from the `SERVER_HOST` and `SERVER_PORT` [environment variables](configuration.md#the-built-in-sections), and the options override them. In a container, listen on every interface with `SERVER_HOST=0.0.0.0`. On Laravel Cloud, the server listens on Cloud's `PORT` unless you set `SERVER_HOST` or `SERVER_PORT`. -->
ホストとポートは[environment variables](configuration.md#the-built-in-sections)の `SERVER_HOST` と `SERVER_PORT` から取得され、オプションで上書きされます。コンテナ内では、`SERVER_HOST=0.0.0.0` を使用してすべてのインターフェースで待ち受けます。Laravel Cloud では、`SERVER_HOST` または `SERVER_PORT` を設定しない限り、サーバーは Cloud の `PORT` で待ち受けます。

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When you deploy, your process manager stops the old server with `SIGTERM`. The server stops accepting connections and gives the requests in progress time to finish. Ctrl+C does the same: -->
デプロイ時には、プロセスマネージャーが `SIGTERM` で古いサーバーを停止します。サーバーは接続の受け付けを停止し、処理中のリクエストが完了するまでの時間を確保します。Ctrl+C でも同じ動作になります:

```text
● Stopping. Waiting up to 20s for requests in progress.
```

<!-- `SERVER_SHUTDOWN_TIMEOUT` sets how long the server waits, 20 seconds by default. Requests still running at the deadline get a `503` response. Keep the timeout below your process manager's grace period, so the server finishes stopping before the process manager kills it. -->
`SERVER_SHUTDOWN_TIMEOUT` はサーバーの待機時間を設定し、デフォルトは 20 秒です。期限に達しても実行中のリクエストには、`503` レスポンスが返されます。プロセスマネージャーがサーバーを強制終了する前にサーバーの停止が完了するよう、タイムアウトはプロセスマネージャーの猶予期間より短くしてください。

<!-- [Event streams](responses.md#event-streams) end right away, and browsers reconnect to the new server. [Ticks](tasks.md#ticks) stop repeating, and the ones marked `run_on_shutdown` run once more after requests and [background work](tasks.md#managed-background-work) finish. -->
[Event streams](responses.md#event-streams) はすぐに終了し、ブラウザーは新しいサーバーに再接続します。[Ticks](tasks.md#ticks) は繰り返し実行を停止し、`run_on_shutdown` が指定されたものは、リクエストと [background work](tasks.md#managed-background-work) が完了した後にもう一度実行されます。

<a name="logging"></a>
<!-- ### Logging -->
### Logging

<!-- The server logs each request with its status and duration, along with any failures. `LOG_LEVEL` sets which lines it shows, and defaults to `info`: -->
サーバーは各リクエストのステータスと所要時間を、発生したエラーとともにログに記録します。`LOG_LEVEL` は表示する行を設定し、デフォルトは `info` です:

```shell
LOG_LEVEL=debug cargo run
```

<!-- Every command, not only `serve`, writes to your application's [log channels](logging.md). -->
`serve` だけでなく、すべてのコマンドがアプリケーションの [log channels](logging.md) に書き込みます。

<a name="serving-the-application-yourself"></a>
<!-- ### Serving the application yourself -->
### Serving the application yourself

<!-- To serve your application from your own `main`, such as alongside other services in one process, call `serve`. It still reads `.env` for your configuration. Unlike `run`, it doesn't load `.env` into the process environment or [install the logger](logging.md#installing-the-logger-yourself): -->
1 つのプロセス内で他のサービスと併せて実行する場合など、独自の `main` からアプリケーションを配信するには、`serve` を呼び出します。この場合も、設定のために `.env` を読み込みます。`run` とは異なり、`.env` をプロセス環境にも [install the logger](logging.md#installing-the-logger-yourself) にも読み込みません:

```rust
#[tokio::main]
async fn main() -> std::io::Result<()> {
    app::create().serve("0.0.0.0:8080").await
}
```

<!-- You may also take the underlying Axum router and serve it yourself. Boot the application first, so its services are ready before the first request: -->
基盤となる Axum ルーターを取り出して、自分で配信することもできます。最初のリクエストが届く前にサービスの準備が整うよう、まずアプリケーションを起動してください:

```rust
let app = app::create();
app.boot().await?;

let router = app.into_router();
```

<!-- When you serve the router yourself, shutting down is up to you too. Drain your own work, then call `shutdown` on the `DatabaseManager` to close the database pools. -->
ルーターを自分で配信する場合、シャットダウンも自分で行う必要があります。自身の処理が完了するのを待ってから、`DatabaseManager` の `shutdown` を呼び出してデータベースプールを閉じてください。

<a name="listing-routes"></a>
<!-- ## Listing routes -->
## Listing routes

<!-- `route:list` shows every route your application defines, including the routes its packages add: -->
`route:list` は、パッケージが追加するルートも含め、アプリケーションが定義するすべてのルートを表示します:

```shell
cargo run -- route:list
```

<!--
| Option | What it does |
| --- | --- |
| `-v` | Shows each route's middleware. |
| `-vv` | Shows full handler and middleware paths. |
| `--path=admin` | Lists only routes whose URI contains `admin`. |
| `--handler=users` | Lists only routes whose handler's path contains `users`. |
| `--json` | Prints the routes as JSON, for other tools to read. |
-->
| オプション | 機能 |
| --- | --- |
| `-v` | 各ルートのミドルウェアを表示します。 |
| `-vv` | ハンドラーとミドルウェアの完全なパスを表示します。 |
| `--path=admin` | URI に `admin` を含むルートのみを一覧表示します。 |
| `--handler=users` | ハンドラーのパスに `users` を含むルートのみを一覧表示します。 |
| `--json` | 他のツールで読み取れるように、ルートをJSON形式で出力します。 |

<a name="generating-an-encryption-key"></a>
<!-- ## Generating an encryption key -->
## Generating an encryption key

<!-- Your application [encrypts](encryption.md) its cookies and sessions with the key in `APP_KEY`, so every copy of your application needs one. The `key:generate` command sets `APP_KEY` in your `.env` file to a new, random key. If you don't have a `.env` file yet, it starts from your `.env.example`: -->
アプリケーションは、`APP_KEY` のキーを使って Cookie とセッションを[encrypts](encryption.md)するため、アプリケーションの各コピーにはそれぞれキーが必要です。`key:generate` コマンドは、`.env` ファイルの `APP_KEY` に新しいランダムなキーを設定します。`.env` ファイルがまだない場合は、`.env.example` を基に作成します。

```shell
cargo run -- key:generate
```

<!-- If a key is already set, the command refuses to replace it, because everything encrypted with the old key, such as your users' sessions, would become unreadable. To replace it anyway, pass `--force`, or see [Gracefully rotating encryption keys](encryption.md#gracefully-rotating-encryption-keys) to keep the old key working. To print a new key without writing it anywhere, pass `--show`. -->
キーがすでに設定されている場合、コマンドはその置き換えを拒否します。ユーザーのセッションなど、古いキーで暗号化されたすべてのデータが読み取れなくなるためです。それでも置き換えるには `--force` を渡してください。古いキーを引き続き使えるようにするには、[Gracefully rotating encryption keys](encryption.md#gracefully-rotating-encryption-keys) を参照してください。新しいキーをどこにも書き込まずに表示するには、`--show` を渡してください。

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Besides the built-in commands, you may write your own. The skeleton keeps them in `src/console/`, one file per command. A command is an async function marked with `#[command]` and named as you'd type it. Its arguments are the command's input, which [clap](https://docs.rs/clap/latest/clap/_derive/) parses into typed values. This command publishes a draft post: -->
組み込みコマンドに加えて、独自のコマンドを作成できます。スケルトンでは、コマンドごとに 1 つのファイルを `src/console/` に配置します。コマンドは、`#[command]` を付け、入力時に使う名前を指定した非同期関数です。その引数がコマンドへの入力となり、[clap](https://docs.rs/clap/latest/clap/_derive/) が型付きの値に解析します。このコマンドは下書きの投稿を公開します。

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

<!-- The function's doc comment becomes the command's description in `list` and `--help`, and each argument's doc comment describes that argument. Your application [finds the command](#registering-commands) on its own, so you may run it right away: -->
関数のドキュメントコメントは `list` と `--help` でコマンドの説明となり、各引数のドキュメントコメントはその引数の説明となります。アプリケーションが自動的に[finds the command](#registering-commands)するため、すぐに実行できます。

```shell
cargo run -- posts:publish 42 --force
cargo run -- posts:publish --help
```

<!-- Besides its input, a command may take a `&mut Console` for output and prompts, [services](container.md) as `Inject<T>`, [config sections](configuration.md#your-own-config-sections) as `Section<T>`, and the `&Application`, in any order. These parameters aren't command-line arguments. The skeleton's `inspire` command, for example, takes an `Inject<Inspiring>` to get its quotes. -->
コマンドは入力のほかに、出力とプロンプト用の `&mut Console`、`Inject<T>` としての [services](container.md)、`Section<T>` としての [config sections](configuration.md#your-own-config-sections)、そして `&Application` を任意の順序で受け取れます。これらのパラメーターはコマンドライン引数ではありません。たとえば、スケルトンの `inspire` コマンドは、名言を取得するために `Inject<Inspiring>` を受け取ります。

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- A plain argument, like `id` above, is a positional argument. `#[arg(..)]` takes any of clap's [argument options](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), such as `long` to make the argument an option, `short` to add a one-letter flag, and `default_value_t` to give it a default. This version of `posts:publish` takes several posts and an option with a value: -->
上記の `id` のような通常の引数は、位置引数です。`#[arg(..)]` には clap の任意の [argument options](https://docs.rs/clap/latest/clap/_derive/#arg-attributes) を指定できます。たとえば、`long` は引数をオプションにし、`short` は 1 文字のフラグを追加し、`default_value_t` はデフォルト値を設定します。このバージョンの `posts:publish` は、複数の投稿と値を持つオプションを受け取ります。

```rust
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

<!-- Clap names the option after the argument, with dashes, so you may run it like this: -->
Clap は引数名を基にダッシュを使ったオプション名を付けるため、次のように実行できます。

```shell
cargo run -- posts:publish 3 7 12 -f --min-votes=10
```

<!-- The argument's type decides how it appears on the command line: -->
引数の型によって、コマンドラインでの指定方法が決まります。

<!--
| Type | On the command line |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | A required value |
| `Option<T>` | An optional value |
| `bool` with `#[arg(long)]` | A switch, such as `--force` |
| `Vec<T>` | A repeated value, such as `--tag rust --tag laravel` |
| An enum deriving `clap::ValueEnum`, with `#[arg(value_enum)]` | One of its variants, listed in `--help` |
| A struct deriving `clap::Args`, with `#[command(flatten)]` | A group of options several commands share |
-->
| 型 | コマンドラインでの表記 |
| --- | --- |
| `i64`、`String`、`PathBuf`、およびその他のパースされる型 | 必須の値 |
| `Option<T>` | 省略可能な値 |
| `#[arg(long)]` を指定した `bool` | `--force` などのスイッチ |
| `Vec<T>` | `--tag rust --tag laravel` などの繰り返し指定する値 |
| `clap::ValueEnum` を派生し、`#[arg(value_enum)]` を持つ列挙型 | `--help` に一覧表示されるバリアントのいずれか |
| `clap::Args` を derive し、`#[command(flatten)]` を持つ構造体 | 複数のコマンドで共有するオプションのグループ |

<!-- Options for the command itself, such as an alias, follow its name. Any of clap's [command options](https://docs.rs/clap/latest/clap/_derive/#command-attributes) work there: -->
エイリアスなど、コマンド自体のオプションは名前の後に指定します。ここでは clap の[command options](https://docs.rs/clap/latest/clap/_derive/#command-attributes)をどれでも使用できます:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

<!-- To derive clap's traits, import `clap` from `laravel::console`. You don't need your own clap dependency. -->
clap のトレイトを導出するには、`laravel::console`から`clap`をインポートします。clap を独自に依存関係に追加する必要はありません。

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command that returns `()` or `Ok(())` exits with status `0`. To exit with another status, return a `u8` or a `laravel::Result<u8>`. This version of `posts:publish` fails with status `1` when the post is already published: -->
`()`または`Ok(())`を返すコマンドは、ステータス`0`で終了します。別のステータスで終了するには、`u8`または`laravel::Result<u8>`を返します。このバージョンの`posts:publish`は、投稿がすでに公開されている場合、ステータス`1`で失敗します:

```rust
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

<!-- A command that returns an error, or panics, prints the error to stderr, reports it to your [exception handler](errors.md#reporting-errors), and exits with status `1`. In `posts:publish`, `find_or_fail` returns an error when no post has the ID, so the `?` after it is all the command needs. -->
エラーを返すかパニックを起こしたコマンドは、エラーを標準エラー出力に表示し、[exception handler](errors.md#reporting-errors)に報告して、ステータス`1`で終了します。`posts:publish`では、その ID を持つ投稿が存在しない場合に`find_or_fail`がエラーを返すため、コマンド側で必要なのは、その後に付ける`?`だけです。

<a name="command-structs"></a>
<!-- ### Command structs -->
### Command structs

<!-- If you'd rather keep a command's input in a struct, a command may be a struct that derives `clap::Parser`, with `#[command]` on the impl that holds its `handle` method. The struct's fields are the input, and `handle` takes the same parameters as a command function: -->
コマンドの入力を構造体にまとめたい場合は、`clap::Parser`を導出する構造体をコマンドにし、`handle`メソッドを含む impl に`#[command]`を付けることができます。構造体のフィールドが入力となり、`handle`はコマンド関数と同じパラメーターを受け取ります:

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

<!-- Unlike command functions, command structs need [registering](#registering-commands). -->
コマンド関数とは異なり、コマンド構造体には[registering](#registering-commands)が必要です。

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Laravel registers every `#[command]` function in your application's `app` crate for you. Put them in any module, as long as you declare it with `mod`. -->
Laravel は、アプリケーションの`app`クレートにあるすべての`#[command]`関数を自動的に登録します。`mod`で宣言していれば、どのモジュールに配置してもかまいません。

<!-- Register [command structs](#command-structs) in `src/app.rs` with `add`: -->
`src/app.rs`で`add`を使って[command structs](#command-structs)を登録します:

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

<!-- Registering a name again replaces the earlier command, so your application may replace a package's command or a framework command this way. Packages register their commands from their [service provider](packages.md#commands). -->
同じ名前を再度登録すると、以前のコマンドが置き換えられるため、この方法でアプリケーションからパッケージのコマンドやフレームワークのコマンドを置き換えることができます。パッケージは、[service provider](packages.md#commands)からコマンドを登録します。

<!-- To run a command on a schedule, see [Task scheduling](scheduling.md). -->
スケジュールに従ってコマンドを実行するには、[Task scheduling](scheduling.md)を参照してください。

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- A command writes messages and results to separate streams, so its results stay clean when you pipe them to another program. Messages go to stderr, each with a colored marker: -->
コマンドはメッセージと結果を別々のストリームに書き込むため、結果を別のプログラムにパイプで渡す際にメッセージが混ざりません。メッセージはそれぞれ色付きのマーカーとともに stderr に出力されます。

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

<!-- Results go to stdout. `line` writes a plain line, and `new_line` writes a blank one: -->
結果は stdout に出力されます。`line`は通常の行を書き込み、`new_line`は空行を書き込みます。

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

<!-- `table` also writes to stdout, and wraps to the terminal's width. The header and each row are arrays of the same length: -->
`table`も stdout に書き込み、ターミナルの幅に合わせて折り返します。ヘッダーと各行は、同じ長さの配列です。

```rust
let users = User::all().await?;

console.table(["Name", "Email"], users.iter().map(|user| [&user.name, &user.email]));
```

<!-- To show a titled message on stderr, such as the next steps after an install, use `note`: -->
インストール後の次の手順など、タイトル付きのメッセージを stderr に表示するには、`note`を使用します。

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To color part of a line, write it with `markup`. Tags take `fg`, `bg`, and `options`, separated by semicolons, and `</>` closes a tag: -->
行の一部に色を付けるには、`markup`で書き込みます。タグには`fg`、`bg`、`options`をセミコロンで区切って指定し、`</>`でタグを閉じます。

```rust
use laravel::console::escape_markup;

console.markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>");

let name = console.ask("What is your name?").await?;

console.markup(format!("<fg=sky-400>Hello, {}.</>", escape_markup(&name)));
```

<!-- Colors may be ANSI names such as `red`, Tailwind CSS shades such as `emerald-400`, or hex values such as `#ff8800`. Wrap text you didn't write, such as the answer above, in `escape_markup`, so a `<` in it isn't read as a tag. -->
色には、`red`などの ANSI の色名、`emerald-400`などの Tailwind CSS の色の濃淡、または`#ff8800`などの16進数値を指定できます。上記の回答など、自分で書いていないテキストは`escape_markup`で囲み、その中の`<`がタグとして解釈されないようにしてください。

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts the global `--quiet` (`-q`) and `--verbose` (`-v`) options. You may repeat `-v` up to three times for more detail: -->
すべてのコマンドは、グローバルオプションの `--quiet`（`-q`）と `--verbose`（`-v`）を受け付けます。より詳細な情報を表示するには、`-v` を最大3回まで繰り返し指定できます:

```shell
cargo run -- users:import -v
cargo run -- users:import -vvv
cargo run -- users:import --quiet
```

<!-- Write detail lines with `verbose`, `very_verbose`, and `debug`. Each one shows only at its level or higher: -->
`verbose`、`very_verbose`、`debug` を使って詳細情報の行を出力します。それぞれの行は、対応するレベル以上でのみ表示されます:

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

<!--
| Option | Shows |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures |
| None | Ordinary messages, results, and progress |
| `-v` | Also `verbose` lines |
| `-vv` | Also `very_verbose` lines |
| `-vvv` | Also `debug` lines |
-->
| オプション | 表示内容 |
| --- | --- |
| `-q`, `--quiet` | `console.error`とコマンドの失敗 |
| なし | 通常のメッセージ、結果、進捗 |
| `-v` | `verbose` の行も表示 |
| `-vv` | `very_verbose` の行も表示 |
| `-vvv` | `debug` 行も表示 |

<!-- When a detail is expensive to produce, check the level first: -->
詳細情報の生成にコストがかかる場合は、まずレベルを確認します:

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

<!-- `is_very_verbose`, `is_debug`, and `is_quiet` check the other levels. -->
`is_very_verbose`、`is_debug`、`is_quiet`は、ほかのレベルを確認します。

<a name="prompting-for-input"></a>
<!-- ## Prompting for input -->
## Prompting for input

<!-- Some commands need answers from the person running them, such as the name and email of a user to create. `ask` asks a question, `password` asks for hidden input, and `confirm` asks a yes-or-no question: -->
コマンドによっては、作成するユーザーの名前やメールアドレスなど、実行する人からの回答が必要です。`ask`は質問をし、`password`は入力内容を表示せずに入力を求め、`confirm`は「はい」か「いいえ」で答える質問をします:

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

    create!(User { name: &name, email: &email, password: &password }).await?;

    console.success("User created.");

    Ok(())
}
```

<!-- `ask` and `password` return a `String`, and `confirm` returns a `bool`. A prompt may have a `default`, which the user accepts by pressing Enter: -->
`ask`と`password`は`String`を返し、`confirm`は`bool`を返します。プロンプトには`default`を設定でき、ユーザーはEnterキーを押してその値を受け入れます:

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

<!-- When the user presses Ctrl+C, the prompt returns `PromptError::Cancelled`. If you pass that error on with `?`, the command exits with status `130` without reporting a failure. -->
ユーザーがCtrl+Cを押すと、プロンプトは`PromptError::Cancelled`を返します。そのエラーを`?`で伝播させると、コマンドは失敗を報告せずにステータス`130`で終了します。

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- `required(true)` rejects an empty answer. For other checks, add a `validate` callback that returns an error message to show the user: -->
`required(true)`は空の回答を拒否します。ほかのチェックを行うには、ユーザーに表示するエラーメッセージを返す`validate`コールバックを追加します:

```rust
let email = console.ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') { Ok(()) } else { Err("Enter an email address.") }
    })
    .await?;

let password = console.password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 { Ok(()) } else { Err("Use at least eight characters.") }
    })
    .await?;
```

<!-- On a terminal, the user corrects the answer and tries again. The callback can't be async, so load anything it checks against, such as the emails already taken, before you ask. `placeholder` shows a hint in the empty field without making it the default. -->
ターミナルでは、ユーザーは回答を修正して再試行します。コールバックは非同期にできないため、すでに使用されているメールアドレスなど、照合に必要なものは質問する前に読み込んでおきます。`placeholder`は空のフィールドにヒントを表示しますが、それをデフォルト値にはしません。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- `choice` shows a menu that the user picks from with the arrow keys, and `multiselect` lets them pick several with the space bar. With string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`: -->
`choice`はユーザーが矢印キーで選択するメニューを表示し、`multiselect`はスペースキーで複数の項目を選択できるようにします。選択肢が文字列の場合、`choice`は`String`を返し、`multiselect`は`Vec<String>`を返します:

```rust
let queue = console.choice("Which queue?", ["default", "high"]).default("default").await?;

let roles = console.multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

<!-- A default is one of the options, not an index. Add `.searchable()` to either menu to filter the options as the user types, and `.required(true)` to require at least one selection from a `multiselect`. -->
デフォルト値は選択肢のいずれかであり、インデックスではありません。どちらのメニューにも `.searchable()` を追加すると、ユーザーの入力に応じて選択肢を絞り込めます。また、`.required(true)` を追加すると、`multiselect` で少なくとも1つの選択が必須になります。

<!-- When an option's label should differ from the value you get back, pass `Choice` options. Each one may also carry a hint. A `Choice` keeps its value's type, so a menu may return your own enum: -->
選択肢のラベルを返される値と異なるものにする場合は、`Choice` の選択肢を渡します。それぞれにヒントを付けることもできます。`Choice` は値の型を保持するため、メニューから独自の列挙型を返すこともできます。

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console.choice("Which environment?", [
    Choice::new(Environment::Production, "Production").hint("Live customer traffic"),
    Choice::new(Environment::Staging, "Staging").hint("Testing environment"),
])
    .default(Environment::Staging)
    .await?;
```

<!-- Defaults, validation, and test answers all use the values, never the labels. -->
デフォルト値、バリデーション、テスト用の回答では、すべて値を使用し、ラベルは一切使用しません。

<a name="autocomplete-and-multiline-answers"></a>
<!-- ### Autocomplete and multiline answers -->
### Autocomplete and multiline answers

<!-- `ask` may suggest answers as the user types, from a list or from a closure that receives what they've typed so far: -->
`ask` では、リスト、またはそれまでに入力された内容を受け取るクロージャから、ユーザーの入力中に回答候補を提示できます。

```rust
let language = console.ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console.ask("Which user?")
    .autocomplete(move |input: &str| {
        emails.iter().filter(|email| email.starts_with(input)).cloned().collect()
    })
    .await?;
```

<!-- Suggestions don't restrict the answer, so add validation if the answer must be one of them. The closure runs on every keystroke, so keep it fast. -->
候補は回答を制限しないため、回答が候補のいずれかでなければならない場合は、バリデーションを追加してください。クロージャはキー入力のたびに実行されるため、高速に処理できるようにしてください。

<!-- For a longer answer, add `multiline`. Enter inserts a newline, then **Escape** previews the answer and **Enter** submits it: -->
長い回答には、`multiline` を追加します。Enter で改行を挿入し、その後 **Escape** で回答をプレビューして、**Enter** で送信します。

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or a cron job runs your command, no one is there to answer its prompts. Pass `--no-interaction`, or `-n`, to answer every prompt with its default. The console does the same when no one is at a terminal. Every prompt needs a `.default(..)` in this mode, including confirmations. Otherwise, the command fails with `PromptError::NonInteractive`. -->
デプロイスクリプトや cron ジョブがコマンドを実行する場合、プロンプトに回答する人はいません。`--no-interaction` または `-n` を渡すと、すべてのプロンプトにデフォルト値で回答します。ターミナルに誰もいない場合も、コンソールは同じ動作をします。このモードでは、確認を含むすべてのプロンプトに `.default(..)` が必要です。そうしないと、コマンドは `PromptError::NonInteractive` で失敗します。

<!-- Quiet mode doesn't skip prompts, so pass both options for unattended runs: -->
Quiet モードではプロンプトがスキップされないため、無人実行では両方のオプションを渡してください。

```shell
cargo run -- user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of rows, a progress bar tells the person running it how far along it is. Show a progress bar when you know how much work is left, or a spinner when you don't. This command deletes every unpublished draft, advancing the bar after each one: -->
コマンドで数千行を処理する場合、プログレスバーを表示すると、実行している人に処理がどこまで進んだかを伝えられます。残りの作業量がわかる場合はプログレスバーを、わからない場合はスピナーを表示します。このコマンドは未公開の下書きをすべて削除し、1件削除するたびにバーを進めます。

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;
    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

<!-- A spinner works the same way, without a total: -->
スピナーも同じように動作しますが、合計値はありません。

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

<!-- `message` changes a display's label, and `hint` shows subdued text below it. End a display with `finish`, `cancel`, or `fail`. These change only what's shown. To set the exit status, return a status or an error from your command. -->
`message` は表示のラベルを変更し、`hint` はその下に控えめなテキストを表示します。表示を終了するには、`finish`、`cancel`、または `fail` を使用します。これらは表示内容のみを変更します。終了ステータスを設定するには、コマンドからステータスまたはエラーを返します。

<!-- A progress display borrows the console until it ends, so ask your prompts before you start one. -->
進捗表示は終了するまでコンソールを借用するため、プロンプトでの入力要求は進捗表示を開始する前に行ってください。

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `progress_each` runs a callback for each item in a collection, and advances the bar after each one. It returns the callbacks' results, in order. This loop does the same work as `posts:prune` above: -->
`progress_each` はコレクション内の各要素に対してコールバックを実行し、1つ処理するたびにバーを進めます。コールバックの結果は順番に返されます。このループは上記の `posts:prune` と同じ処理を行います。

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;

console.progress_each("Deleting drafts", drafts, async |draft, mut progress| {
    progress.message(format!("Deleting {}", draft.title));

    draft.delete().await
}).await?;
```

<!-- The collection must know its length, such as a `Vec`, an array, or a range. The first error stops the loop, and `progress_each` returns it. -->
コレクションは、`Vec`、配列、範囲など、自身の長さを把握できるものでなければなりません。最初のエラーでループが停止し、`progress_each` がそのエラーを返します。

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- `spin` shows a spinner while an async closure runs, and returns the closure's result: -->
`spin` は非同期クロージャの実行中にスピナーを表示し、クロージャの結果を返します。

```rust
let users = console.spin("Loading users...", async || User::all().await).await?;
```

<!-- If the closure fails, the spinner shows the failure, and `spin` returns the error. -->
クロージャが失敗すると、スピナーが失敗を表示し、`spin` がエラーを返します。

<!-- To show several bars and spinners at once, under one heading, use `progress_group`. -->
1つの見出しの下に複数のバーとスピナーを同時に表示するには、`progress_group`を使います。

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C, or when a process manager asks it to stop with `SIGTERM`. By default, the command stops at once. To finish the current piece of work first, `trap` the signal and stop when the work is done. This version of `posts:prune` deletes drafts a page at a time, and stops after the page it's on: -->
誰かがCtrl+Cを押したり、プロセスマネージャーが`SIGTERM`で停止を要求したりすると、オペレーティングシステムはコマンドにシグナルを送信します。デフォルトでは、コマンドは即座に停止します。まず現在の作業を終えるには、シグナルを`trap`し、作業が完了してから停止します。このバージョンの`posts:prune`は、下書きを1ページずつ削除し、処理中のページが終わった時点で停止します。

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::{Console, Signal, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let stopping = Arc::new(AtomicBool::new(false));
    let stop = Arc::clone(&stopping);

    console.trap([Signal::Interrupt, Signal::Terminate], move |_| stop.store(true, Ordering::Relaxed))?;

    let mut pages = Post::query().filter(Post::published_at.is_null()).chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if stopping.load(Ordering::Relaxed) {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

<!-- The callback runs on the command's task while the command awaits, so keep it short: set a flag, and do the cleanup in the command. A trapped signal doesn't stop the command or set its exit status. This command returns `Ok(130)` when it stops early, the status a shell gives a command that Ctrl+C stops, so a script that runs it can tell the drafts aren't all deleted. -->
コールバックはコマンドが待機している間にコマンドのタスク上で実行されるため、処理は短くしてください。フラグを設定し、クリーンアップはコマンド内で行います。捕捉されたシグナルは、コマンドを停止したり、終了ステータスを設定したりしません。このコマンドは途中で停止すると`Ok(130)`を返します。これはCtrl+Cで停止したコマンドにシェルが与えるステータスなので、このコマンドを実行するスクリプトは、下書きがすべて削除されたわけではないと判断できます。

<!-- `Signal::Interrupt` is Ctrl+C on every platform. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`. -->
`Signal::Interrupt`は、どのプラットフォームでもCtrl+Cに対応します。Unixでは、`Terminate`、`Hangup`、`Quit`、`User1`、`User2`も捕捉できます。

<!-- To stop waiting on a single piece of work instead, `select!` on `console.shutdown()`, which completes on Ctrl+C or `SIGTERM`. -->
代わりに単一の作業に対する待機をやめるには、Ctrl+Cまたは`SIGTERM`で完了する`console.shutdown()`に対して`select!`を使います。

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Some commands never finish on their own. A command that fetches your feeds every five minutes runs until you stop it, as `serve` and `queue:work` do. Laravel runs every command inside a `command` [span](logging.md#command-context) that lasts as long as the command does. Under a command that never ends, the span stays open for the life of the process, and everything the command does becomes part of one [trace](tracing.md) that never finishes. Add `long_running` to the attribute and the command runs without the span: -->
コマンドの中には、自動では終了しないものもあります。5分ごとにフィードを取得するコマンドは、`serve`や`queue:work`と同様に、停止させるまで動作し続けます。Laravelは、各コマンドを、そのコマンドが動作している間存続する`command` [span](logging.md#command-context)内で実行します。終了しないコマンドでは、スパンはプロセスの存続期間中ずっと開いたままになり、コマンドが行うすべての処理が、完了することのない1つの[trace](tracing.md)の一部になります。属性に`long_running`を追加すると、コマンドはスパンなしで実行されます。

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

<!-- On a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the impl. -->
[command struct](#command-structs)では、implに`#[laravel::console::command(long_running)]`を記述します。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- A command, or a [scheduled callback](scheduling.md), may start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, as a handler does. When the command finishes, the application waits for that work before the process exits. This `posts:announce` command tells a webhook about a post in the background, so the command reports back right away: -->
コマンドや[scheduled callback](scheduling.md)は、ハンドラーと同様に、`task::background`または`event::dispatch_background`を使って[background work](tasks.md#managed-background-work)を開始できます。コマンドが完了すると、アプリケーションはその作業が終わるのを待ってからプロセスを終了します。この`posts:announce`コマンドは、バックグラウンドで投稿についてWebhookに通知するため、コマンドはすぐに応答を返します。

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

<!-- The wait lasts up to `SERVER_SHUTDOWN_TIMEOUT`, 20 seconds by default, and Ctrl+C or `SIGTERM` cuts it short. Background failures go to your [exception handler](errors.md#reporting-errors), but don't change the command's exit status. -->
待機時間は最大で`SERVER_SHUTDOWN_TIMEOUT`、デフォルトでは20秒で、Ctrl+C または`SIGTERM`で短縮されます。バックグラウンドでの失敗は[exception handler](errors.md#reporting-errors)に送られますが、コマンドの終了ステータスは変わりません。

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To run a command in a test, call `command` with the command line, as you'd type it after `cargo run --`: -->
テストでコマンドを実行するには、`cargo run --`の後に入力する形式のコマンドラインを指定して`command`を呼び出します：

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let post = create!(Post { title: "My first post", user: &user }).await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

<!-- The command runs in the test's process, and the result captures stdout and stderr separately. `line` and tables go to stdout, so check them with `assert_output_contains`. Messages, notes, and progress go to stderr, so check them with `assert_error_output_contains`. `assert_exit_code` and `assert_failed` check the exit status. -->
コマンドはテストのプロセス内で実行され、結果には stdout と stderr が個別に記録されます。`line`とテーブルは stdout に出力されるため、`assert_output_contains`で確認します。メッセージ、注記、進捗は stderr に出力されるため、`assert_error_output_contains`で確認します。`assert_exit_code`と`assert_failed`は終了ステータスを確認します。

<!-- The test splits the command line as a shell would, without running one. To pass exact arguments, use `command_args(["posts:publish", "42", "--force"])`. -->
テストはシェルを実行せずに、シェルと同じようにコマンドラインを分割します。引数を正確に渡すには、`command_args(["posts:publish", "42", "--force"])`を使用します。

<!-- To answer prompts, script the answers before you await the command. The answers must match the questions, in the order the command asks them: -->
プロンプトに回答するには、コマンドを await する前に回答を設定します。回答は、コマンドが質問する順序で、それぞれの質問に対応している必要があります：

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

<!-- Use `expects_choice` and `expects_multiselect` for menus, with the menu's values, such as `Environment::Staging`. Once you script one answer, script them all. The test fails on an unanswered expectation, a prompt you didn't expect, or an answer that fails validation. Without any scripted answers, each prompt uses its default. -->
メニューには`expects_choice`と`expects_multiselect`を使用し、`Environment::Staging`などのメニューの値を指定します。回答を1つでも設定したら、すべての回答を設定してください。期待される質問への回答がない場合、予期しないプロンプトが表示された場合、または回答がバリデーションに失敗した場合、テストは失敗します。回答をまったく設定しない場合、各プロンプトはデフォルト値を使用します。

<!-- To test a trap, send a simulated signal with `sends_signal`: -->
トラップをテストするには、`sends_signal`で模擬シグナルを送信します：

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

<!-- Tests don't wait for a command's [background work](#background-work). -->
テストはコマンドの[background work](#background-work)を待ちません。

<!--
> [!WARNING]
> Commands do their real work in tests. `key:generate` without `--show` writes the `.env` file in the working directory, for example. `serve` can't run in a test, so test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> コマンドはテスト内でも実際の処理を行います。たとえば、`--show` なしで `key:generate` を実行すると、作業ディレクトリに `.env` ファイルが書き込まれます。`serve` はテスト内では実行できないため、代わりに [HTTP tests](testing.md#making-requests) でルートをテストしてください。
