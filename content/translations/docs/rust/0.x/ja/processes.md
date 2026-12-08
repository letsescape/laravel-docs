<!-- # Processes -->
# Processes

- [Introduction](#introduction)
- [Running processes](#running-processes)
    - [Failed processes](#failed-processes)
    - [Shell commands](#shell-commands)
- [Process options](#process-options)
    - [Working directory](#working-directory)
    - [Timeouts](#timeouts)
    - [Environment variables](#environment-variables)
    - [Input](#input)
- [Reading output while a process runs](#process-output)
- [Starting processes](#starting-processes)
    - [Reading output as it arrives](#reading-output-as-it-arrives)
    - [Waiting for output](#waiting-for-output)
    - [Signals and stopping](#signals-and-stopping)
- [Concurrent processes](#concurrent-processes)
- [Testing](#testing)
    - [Faking results](#faking-results)
    - [Faking failures](#faking-failures)
    - [Preventing stray processes](#preventing-stray-processes)
    - [Available assertions](#available-assertions)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's `laravel::process` module provides an expressive API for invoking external processes (like `ffmpeg` or `git`) from your application. It captures stdout, stderr, and exit codes, enforces timeouts, terminates child processes if the calling request is cancelled, and lets you fake external commands in tests so your suite never depends on installed binaries. -->
Laravel の `laravel::process` モジュールは、アプリケーションから外部プロセス（`ffmpeg` や `git` など）を呼び出すための表現力豊かな API を提供します。標準出力、標準エラー出力、終了コードを取得し、タイムアウトを適用し、呼び出し元のリクエストがキャンセルされた場合には子プロセスを終了します。また、テストで外部コマンドを偽装できるため、テストスイートがインストール済みのバイナリに依存することはありません。

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- Use `process::run` to execute a command and wait for it to finish. Pass arguments as an array so each item is passed directly to the program without invoking a shell: -->
`process::run` はコマンドを実行し、終了まで待機します。シェルを呼び出さずに各項目をプログラムへ直接渡すよう、引数は配列で指定してください。

```rust
use laravel::process;

pub async fn show() -> laravel::Result<String> {
    let result = process::run(["git", "log", "-1", "--format=%h %s"]).await?;

    Ok(result.output().into_owned())
}
```

<!-- Inspect the returned `ProcessResult` with these methods: -->
返された `ProcessResult` は、次のメソッドで確認できます。

```rust
result.command();       // "git log -1 '--format=%h %s'"
result.successful();    // exited with code 0
result.failed();        // exited with another code, or was killed
result.exit_code();     // Some(0), or None when killed
result.output();        // standard output, as text
result.error_output();  // standard error, as text
result.see_in_output("Merge");
result.see_in_error_output("warning");
```

<!-- For programs that output binary data, like images, read raw bytes with `output_bytes()` and `error_output_bytes()`. -->
画像などのバイナリデータを出力するプログラムでは、`output_bytes()` と `error_output_bytes()` を使って生のバイト列を読み取ります。

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code returns `Ok(result)` rather than an error. Some commands use non-zero exit codes during normal operation, such as `grep` returning `1` when no lines match. When a non-zero exit code should be treated as a failure, chain `ensure_successful()` to convert it into a `ProcessFailed` error: -->
終了コードが0以外でも、エラーではなく `Ok(result)` を返します。一致する行がないときに `grep` が `1` を返すように、正常動作で0以外の終了コードを使うコマンドもあります。0以外の終了コードを失敗として扱う場合は、`ensure_successful()` を連結して `ProcessFailed` エラーに変換します。

```rust
use laravel::process;

let result = process::run(["git", "pull"]).await?.ensure_successful()?;
```

<!-- `ProcessFailed` includes the command, exit code, and trailing output in its message so failures are clear in logs. Returning it from a handler produces a `500` response; inspect it directly with `error.is::<ProcessFailed>()`. -->
`ProcessFailed` はメッセージにコマンド、終了コード、出力の末尾を含めるため、ログで失敗の内容が明確になります。ハンドラーからこれを返すと、`500` レスポンスが生成されます。`error.is::<ProcessFailed>()` で直接確認できます。

<!-- `run` itself returns an error when the binary cannot be started (for example, an `io::Error` with `ErrorKind::NotFound` when the program is not installed) or when the process [times out](#timeouts) (`ProcessTimedOut`). You can inspect the returned `laravel::Error` with `downcast_ref` to handle specific failures: -->
`run` 自体は、バイナリを起動できない場合（たとえば、プログラムがインストールされていない場合は `ErrorKind::NotFound` を伴う `io::Error`）、またはプロセスが [times out](#timeouts) した場合（`ProcessTimedOut`）にエラーを返します。返された `laravel::Error` を `downcast_ref` で調べることで、特定の失敗に対処できます。

```rust
use std::io;

use laravel::process::{self, ProcessTimedOut};

match process::run(["ffmpeg", "-i", "clip.mp4", "thumb.jpg"]).await {
    Ok(result) => {
        result.ensure_successful()?;
    }
    Err(error) => {
        if let Some(timed_out) = error.downcast_ref::<ProcessTimedOut>() {
            tracing::warn!(
                output = %timed_out.result().output(),
                "thumbnail generation timed out"
            );

            return Ok(());
        }

        if let Some(io) = error.downcast_ref::<io::Error>()
            && io.kind() == io::ErrorKind::NotFound
        {
            tracing::error!("ffmpeg is not installed");

            return Ok(());
        }

        return Err(error);
    }
}
```

<a name="shell-commands"></a>
<!-- ### Shell commands -->
### Shell commands

<!-- When you need shell features like pipes, redirects, or globs, use `Process::shell` (`sh -c` on Unix, `cmd /C` on Windows): -->
パイプ、リダイレクト、グロブなどのシェル機能が必要な場合は、`Process::shell`（Unix では `sh -c`、Windows では `cmd /C`）を使用します。

```rust
use laravel::process::Process;

let result = Process::shell("cat storage/logs/*.log | grep -c ERROR")
    .run()
    .await?;
```

<!--
> [!WARNING]
> Never interpolate untrusted input into a shell command. `Process::shell(format!("convert {name} thumbnail.png"))` allows command injection. Pass user input as separate arguments to `Process::new` instead, where it is never interpreted by a shell.
-->
> [!WARNING]
> 信頼できない入力をシェルコマンドに埋め込まないでください。`Process::shell(format!("convert {name} thumbnail.png"))` はコマンドインジェクションを可能にします。代わりに、ユーザー入力を個別の引数として `Process::new` に渡してください。そうすれば、シェルによって解釈されることはありません。

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- Construct a `Process` builder to customize working directory, timeouts, environment variables, or standard input before calling `run`: -->
作業ディレクトリ、タイムアウト、環境変数、標準入力を指定するには、`run` の呼び出し前に `Process` ビルダーを構成します。

```rust
use laravel::prelude::*;
use laravel::process::Process;

let result = Process::new(["bash", "import.sh"])
    .path("scripts")
    .timeout(2.minutes())
    .env("IMPORT_PATH", "storage/imports")
    .run()
    .await?;
```

<a name="working-directory"></a>
<!-- ### Working directory -->
### Working directory

<!-- By default, processes run in your application's [base path](configuration.md#the-base-path). Call `path` to run the process in a different working directory. For example, passing `"frontend"` runs the process inside the `frontend` directory of your application's base path. You may also pass an absolute path to run the process in a directory outside your application: -->
デフォルトでは、プロセスはアプリケーションの [base path](configuration.md#the-base-path) で実行されます。別の作業ディレクトリで実行するには `path` を呼び出します。たとえば `"frontend"` を渡すと、ベースパス内の `frontend` ディレクトリで実行されます。絶対パスを渡し、アプリケーション外のディレクトリで実行することもできます。

```rust
use laravel::process::Process;

let result = Process::new(["npm", "run", "build"])
    .path("frontend")
    .run()
    .await?;

let result = Process::new(["git", "status"])
    .path("/tmp/builds")
    .run()
    .await?;
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- By default, Laravel terminates processes after 60 seconds and returns `ProcessTimedOut`. Adjust this limit with `timeout`, disable it with `forever()`, or set `idle_timeout` to stop a process that produces no output for a given duration: -->
Laravel はデフォルトで60秒後にプロセスを終了し、`ProcessTimedOut` を返します。`timeout` で上限を調整し、`forever()` で無効にできます。一定時間出力がないプロセスを停止するには `idle_timeout` を設定します。

```rust
use laravel::prelude::*;
use laravel::process::Process;

Process::new(["bash", "import.sh"])
    .timeout(10.minutes())
    .idle_timeout(30.seconds())
    .run()
    .await?;
```

<!-- On `ProcessTimedOut`, `error.result()` exposes the output captured before termination and `error.is_idle()` tells you whether the idle timeout triggered. -->
`ProcessTimedOut` では、`error.result()` から終了前に取得した出力を読み取れます。`error.is_idle()` はアイドルタイムアウトによるものかどうかを示します。

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including variables loaded from `.env`. Use `env` or `envs` to set variables, and `remove_env` to strip an inherited variable from the child process. Any variable passed to `env` or `envs` overwrites an existing or inherited variable with the same name: -->
プロセスは、`.env` から読み込まれた変数を含めてアプリケーションの環境を継承します。`env` または `envs` で変数を設定し、`remove_env` で継承した変数を子プロセスから除去します。`env` や `envs` に渡した変数は、同名の既存変数や継承した変数を上書きします。

```rust
use laravel::process::Process;

Process::new(["bash", "import.sh"])
    .env("IMPORT_PATH", "storage/imports")
    .envs([("BATCH_SIZE", "500"), ("DRY_RUN", "1")])
    .remove_env("AWS_SECRET_ACCESS_KEY")
    .run()
    .await?;
```

<!-- When invoking untrusted programs, prevent secrets like `APP_KEY` from leaking by calling `without_inheriting_env()` and passing only the variables the program needs (typically including `PATH`): -->
信頼できないプログラムを呼び出す際は、`without_inheriting_env()` を呼び出し、通常は `PATH` を含め、必要な変数だけを渡して `APP_KEY` などの秘密情報の漏えいを防いでください。

```rust
Process::new(["node", "render.js"])
    .without_inheriting_env()
    .env("NODE_ENV", "production")
    .env("PATH", "/usr/local/bin:/usr/bin:/bin")
    .run()
    .await?;
```

<a name="input"></a>
<!-- ### Input -->
### Input

<!-- Pass standard input to a process with `input`, which writes the bytes and closes stdin. Without `input`, stdin is immediately closed so programs never hang waiting for input: -->
`input` で標準入力を渡すと、バイト列を書き込んでから stdin を閉じます。`input` を指定しなければ stdin をすぐに閉じるため、プログラムが入力待ちで停止することはありません。

```rust
use laravel::process::Process;

let result = Process::new(["wc", "-l"])
    .input("Taylor\nAbigail\n")
    .run()
    .await?;
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- For long-running builds or imports (for example, inside a [console command](console.md)), pass a callback to `on_output` to receive stdout and stderr chunks as they arrive: -->
実行に時間がかかるビルドやインポート（たとえば、[console command](console.md) 内での実行）では、`on_output` にコールバックを渡すと、標準出力と標準エラー出力のチャンクを届くたびに受け取れます。

```rust
use laravel::process::{OutputKind, Process};

Process::new(["npm", "run", "build"])
    .on_output(|output| match output.kind() {
        OutputKind::Stdout => print!("{}", output.text()),
        OutputKind::Stderr => eprint!("{}", output.text()),
    })
    .run()
    .await?;
```

<!-- Each chunk contains whatever bytes the OS delivered at once and may span partial or multiple lines; buffer and split on newlines yourself if you need line-by-line processing. -->
各チャンクには OS が一度に渡したバイト列が入り、行の一部や複数行が含まれる場合があります。行単位で処理するには、自分でバッファリングして改行で分割してください。

<!-- If a process writes large volumes of output that you do not want buffered in memory, chain `.quietly()`. `on_output` still receives every chunk while the final `ProcessResult` omits buffered output: -->
大量の出力をメモリに保持したくない場合は `.quietly()` を連結します。`on_output` はすべてのチャンクを受け取りますが、最終的な `ProcessResult` にはバッファリングした出力が含まれません。

```rust
use laravel::process::Process;

Process::new(["pg_dump", "production"])
    .quietly()
    .on_output(|output| print!("{}", output.text()))
    .run()
    .await?
    .ensure_successful()?;
```

<a name="starting-processes"></a>
<!-- ## Starting processes -->
## Starting processes

<!-- To launch a process asynchronously while performing other work, call `start()` to obtain a `RunningProcess` handle, then await `wait()` when you need its `ProcessResult`: -->
ほかの作業をしながら非同期にプロセスを起動するには、`start()` で `RunningProcess` ハンドルを取得し、`ProcessResult` が必要になったら `wait()` を待機します。

```rust
use laravel::process::Process;

let import = Process::new(["bash", "import.sh"]).forever().start()?;

// Perform other work while the import runs...

let result = import.wait().await?.ensure_successful()?;
```

<!-- Call `id()` to inspect the OS process ID and `running()` to check whether the process is still active. -->
`id()` で OS のプロセス ID を確認し、`running()` でプロセスがまだ動作しているか調べます。

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Call `chunks()` on a `RunningProcess` to consume its output as an async stream so you can `await` operations on each chunk as it arrives: -->
`RunningProcess` の `chunks()` を呼び出すと出力を非同期ストリームとして消費でき、各チャンクの到着時に処理を `await` できます。

```rust
use laravel::process::Process;
use laravel::stream::StreamExt;

let mut import = Process::new(["bash", "import.sh"]).forever().start()?;
let mut chunks = import.chunks();

while let Some(output) = chunks.next().await {
    // Handle output.text() or output.bytes()...
}

let result = import.wait().await?;
```

<!-- `chunks()` may only be called once per process. To react to cancellation or other events while streaming, poll the stream inside [`task::select!`](tasks.md#concurrent-operations). -->
`chunks()` はプロセスごとに1回だけ呼び出せます。ストリーミング中にキャンセルやほかのイベントへ反応するには、[`task::select!`](tasks.md#concurrent-operations) 内でストリームをポーリングします。

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- For background daemons or servers that keep running after startup, use `wait_until` to read output chunks until a predicate matches. It returns `true` when matched, or `false` if the process exited first: -->
起動後も動き続けるバックグラウンドデーモンやサーバーでは、`wait_until` で条件に一致するまで出力チャンクを読み取れます。一致すれば `true`、その前にプロセスが終了した場合は `false` を返します。

```rust
use laravel::process::Process;

let mut server = Process::new(["node", "bootstrap/ssr/app.js"])
    .forever()
    .start()?;

if !server
    .wait_until(|output| output.text().contains("Listening"))
    .await
{
    server.wait().await?.ensure_successful()?;
}
```

<!-- Keep the match pattern short, since longer strings may be split across two output chunks. -->
長い文字列は2つの出力チャンクに分かれることがあるため、一致パターンは短くしてください。

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- Stop a running process gracefully with `stop(grace_period)`. On Unix, Laravel sends `Signal::Terminate` and force-kills the process if it has not exited when the grace period elapses; on Windows, it terminates the process immediately. Like `wait`, `stop` returns a `ProcessResult`: -->
実行中のプロセスは `stop(grace_period)` で正常終了できます。Unix では Laravel が `Signal::Terminate` を送り、猶予時間内に終了しなければ強制終了します。Windows では直ちに終了します。`wait` と同様、`stop` は `ProcessResult` を返します。

```rust
use laravel::prelude::*;
use laravel::process::Process;

let server = Process::new(["node", "bootstrap/ssr/app.js"])
    .forever()
    .start()?;

// ...

let result = server.stop(10.seconds()).await?;
```

<!-- On Unix, send any [`Signal`](console.md#handling-signals) with `signal`: -->
Unix では `signal` で任意の [`Signal`](console.md#handling-signals) を送れます。

```rust
use laravel::console::Signal;

server.signal(Signal::User2)?;
```

<!-- Dropping a `RunningProcess` or cancelling an in-flight `run`, `wait`, or `stop` future (for example, when an HTTP client disconnects) automatically terminates the child process and, on Unix, its spawned process group. -->
`RunningProcess` を破棄するか、実行中の `run`、`wait`、`stop` の future をキャンセルすると、子プロセスが自動で終了し、Unix では生成されたプロセスグループも終了します。たとえば HTTP クライアントが切断した場合に、このようなキャンセルが起こります。

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Run multiple processes concurrently with [`task::try_join!`](tasks.md#concurrent-operations). If any process fails to start or times out, `try_join!` returns that error and terminates the others: -->
[`task::try_join!`](tasks.md#concurrent-operations) で複数のプロセスを並行実行します。いずれかの起動に失敗するかタイムアウトすると、`try_join!` はそのエラーを返してほかのプロセスを終了します。

```rust
use laravel::process;
use laravel::task;

let (users, posts) = task::try_join!(
    process::run(["bash", "import-users.sh"]),
    process::run(["bash", "import-posts.sh"]),
)?;

println!("{}", users.output());
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Call `process::fake()` in your tests to record external commands without executing them. By default, every faked process succeeds with empty output: -->
テストで `process::fake()` を呼び出すと、外部コマンドを実行せず記録します。デフォルトでは、フェイクのプロセスはすべて空の出力で成功します。

```rust
use laravel::process;
use laravel::testing::prelude::*;

#[laravel::test]
async fn importing_runs_the_script(app: Application) {
    let processes = process::fake();

    app.post("/imports").await.assert_ok();

    processes.assert_ran("bash import.sh");
}
```

<!-- Keep the returned fake handle alive while exercising your application; dropping it restores real process execution. -->
アプリケーションを動作させる間は、返されたフェイクのハンドルを保持してください。ハンドルを破棄すると実際のプロセス実行に戻ります。

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- Use `.with(pattern, result)` to fake commands matching a wildcard pattern (`*` matches any text) in registration order. Pass a string, a `process::result()`, a `process::sequence`, or a closure receiving `&Invocation`: -->
`.with(pattern, result)` は、登録順にワイルドカードパターンと一致するコマンドをフェイクにします。`*` は任意のテキストに一致します。文字列、`process::result()`、`process::sequence`、または `&Invocation` を受け取るクロージャを渡します。

```rust
use laravel::process::{self, Invocation};

let processes = process::fake()
    .with("git rev-parse *", "a1b2c3\n")
    .with(
        "bash import.sh",
        process::result()
            .output("Importing...\n")
            .error_output("No such file\n")
            .exit_code(1),
    )
    .with("ls *", process::sequence(["first\n", "second\n"]))
    .with("wc -l", |process: &Invocation| {
        let lines = process
            .input()
            .unwrap_or_default()
            .iter()
            .filter(|byte| **byte == b'\n')
            .count();

        process::result().output(format!("{lines}\n"))
    });
```

<!-- Once a `process::sequence` runs out of results, any additional matching command returns an error. When your code streams output with `on_output` or `chunks`, Laravel delivers faked output one line at a time. -->
`process::sequence` の結果を使い切ると、その後に一致するコマンドはエラーを返します。コードが `on_output` や `chunks` で出力をストリーミングする場合、Laravel はフェイクの出力を1行ずつ渡します。

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Simulate timeouts with `timed_out()`, which fails with `ProcessTimedOut`, or startup failures with `failed_to_start(kind)`, which fails with an `io::Error`: -->
`timed_out()` は `ProcessTimedOut` で失敗させてタイムアウトを再現し、`failed_to_start(kind)` は `io::Error` で失敗させて起動失敗を再現します。

```rust
use std::io;

use laravel::process;

let processes = process::fake()
    .with("ffmpeg *", process::result().output("frame=120\n").timed_out())
    .with(
        "convert *",
        process::result().failed_to_start(io::ErrorKind::NotFound),
    )
    .with(
        "rsync *",
        process::sequence([process::result().timed_out(), process::result()]),
    );
```

<!-- Pairing a failure with a success in `process::sequence` lets you test retry logic. -->
`process::sequence` で失敗と成功を組み合わせると、リトライのロジックをテストできます。

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- Call `prevent_stray_processes` to fail any command that does not match an explicit `.with(..)` pattern: -->
明示的な `.with(..)` パターンに一致しないすべてのコマンドを失敗させるには、`prevent_stray_processes` を呼び出します。

```rust
use laravel::process;

let processes = process::fake()
    .with("git *", "")
    .prevent_stray_processes();
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- While a process fake is active, Laravel records every command your application invokes so you can verify which processes ran, how many times they ran, and in what order. You can chain assertions directly on the handle returned by `process::fake()`, passing either a command pattern or a closure for custom checks: -->
プロセスのフェイクが有効な間、Laravel はアプリケーションが呼び出したすべてのコマンドを記録するため、どのプロセスが何回、どの順番で実行されたかを検証できます。`process::fake()` が返したハンドルにアサーションを直接連結し、コマンドパターンまたは独自の検証を行うクロージャを渡せます。

```rust
use laravel::prelude::*;
use laravel::process;

let processes = process::fake();

// Exercise your application...

processes
    .assert_ran("git pull")
    .assert_ran_times("git pull", 1)
    .assert_not_ran("git push")
    .assert_ran_in_order(["git pull", "bash import.sh"])
    .assert_ran_where(|process| {
        process.command() == "bash import.sh"
            && process.timeout() == Some(5.minutes().into())
    });

processes.assert_nothing_ran();
```

<!-- `Invocation` exposes `command`, `program`, `arguments`, `path`, `timeout`, `env`, and `input`. Because command strings quote arguments containing spaces (like `convert 'my photo.png' thumbnail.png`), compare `program()` and `arguments()` directly when checking exact argument lists: -->
`Invocation` は `command`、`program`、`arguments`、`path`、`timeout`、`env`、`input` を公開しています。コマンド文字列ではスペースを含む引数（`convert 'my photo.png' thumbnail.png` など）が引用符で囲まれるため、引数リストの完全一致を確認する場合は、`program()` と `arguments()` を直接比較してください。

```rust
processes.assert_ran_where(|process| {
    process.program() == "convert"
        && process.arguments() == ["my photo.png", "thumbnail.png"]
});
```
