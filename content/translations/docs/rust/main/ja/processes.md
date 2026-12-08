<!-- # Processes -->
# Processes

<!--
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
-->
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

<!-- Sometimes your application needs another program to do part of its work, such as `ffmpeg` to make a thumbnail of an uploaded video, or `git` to pull the latest code during a deploy. The `laravel::process` module runs the program and gives you its output and exit code. It stops a program that runs too long, and it stops the program when the request that started it goes away. In your tests, you may fake processes instead of running them. -->
アプリケーションでは、処理の一部を別のプログラムに任せる必要がある場合があります。たとえば、`ffmpeg`でアップロードされた動画のサムネイルを作成したり、`git`でデプロイ中に最新のコードを取得したりする場合です。`laravel::process`モジュールはプログラムを実行し、その出力と終了コードを返します。実行時間が長すぎるプログラムを停止し、プログラムを開始したリクエストがなくなった場合にも、そのプログラムを停止します。テストでは、プロセスを実行する代わりに疑似的なプロセスを使用できます。

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- `process::run` runs a command and waits for it to finish. A command is a list of arguments, and the program receives each one exactly as you wrote it, with no shell in between. This handler shows the commit that the server is running: -->
`process::run`はコマンドを実行し、終了するまで待機します。コマンドは引数のリストであり、間にシェルを介さず、プログラムは各引数を記述されたとおりに受け取ります。このハンドラは、サーバーで実行中のコミットを表示します。

```rust
use laravel::process;

pub async fn show() -> laravel::Result<String> {
    let result = process::run(["git", "log", "-1", "--format=%h %s"]).await?;

    Ok(result.output().into_owned())
}
```

<!-- The result describes what happened: -->
結果には、何が起きたかが示されます。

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

<!-- When a program writes binary data, such as an image, read it with `output_bytes()` and `error_output_bytes()`. -->
プログラムが画像などのバイナリデータを書き出す場合は、`output_bytes()`と`error_output_bytes()`で読み取ってください。

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code is a result, not an error. `grep` exits with `1` when nothing matches, for example, and your code may treat that as an answer. When a failure should stop your code, chain `ensure_successful`. It returns the result when the process succeeded, and a `ProcessFailed` error when it didn't: -->
ゼロ以外の終了コードは結果であり、エラーではありません。たとえば、`grep`は何も一致しない場合に`1`で終了しますが、コードではそれを答えとして扱うことができます。失敗時にコードの実行を停止する必要がある場合は、`ensure_successful`をチェーンします。プロセスが成功した場合は結果を返し、成功しなかった場合は`ProcessFailed`エラーを返します。

```rust
use laravel::process;

let result = process::run(["git", "pull"]).await?.ensure_successful()?;
```

<!-- The error's message names the command and its exit code, followed by the end of its output, so your logs show why the process failed. A handler that returns the error responds with a `500`. To handle the failure yourself, check for it with `error.is::<ProcessFailed>()`. -->
エラーメッセージにはコマンドとその終了コードが示され、その後に出力の末尾が続くため、ログでプロセスが失敗した理由を確認できます。このエラーを返すハンドラは、`500`で応答します。失敗を自分で処理するには、`error.is::<ProcessFailed>()`で確認してください。

<!-- `run` itself returns an error when the program can't start, such as when it isn't installed, and when the process [times out](#timeouts). -->
`run`自体は、プログラムがインストールされていないなどの理由で起動できない場合や、プロセスが[times out](#timeouts)場合にエラーを返します。

<a name="shell-commands"></a>
<!-- ### Shell commands -->
### Shell commands

<!-- When you need pipes, redirects, or globs, `Process::shell` runs a command line with the system's shell, `sh -c` on Unix and `cmd /C` on Windows: -->
パイプ、リダイレクト、グロブが必要な場合、`Process::shell` はシステムのシェル（Unix では `sh -c`、Windows では `cmd /C`）でコマンドラインを実行します。

```rust
use laravel::process::Process;

let result = Process::shell("cat storage/logs/*.log | grep -c ERROR").run().await?;
```

<!--
> [!WARNING]
> Never build a shell command from user input. `Process::shell(format!("convert {name} thumbnail.png"))` lets a crafted file name run commands of its own. Pass user input to `Process::new` as an argument instead, where it stays one argument whatever it contains.
-->
> [!WARNING]
> ユーザー入力からシェルコマンドを組み立てないでください。`Process::shell(format!("convert {name} thumbnail.png"))` では、細工されたファイル名によって任意のコマンドが実行される可能性があります。代わりに、ユーザー入力を引数として `Process::new` に渡してください。そうすれば、どのような内容でも単一の引数として扱われます。

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a command runs, build a `Process`, chain its options, then call `run`: -->
コマンドの実行方法を変更するには、`Process` を作成し、オプションをチェーンしてから `run` を呼び出します。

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

<!-- Processes start in your application's [base path](configuration.md#the-base-path). `path` sets another directory, relative to the base path unless you give an absolute path. -->
プロセスはアプリケーションの [base path](configuration.md#the-base-path) で開始されます。`path` は別のディレクトリを設定します。絶対パスを指定しない限り、ベースパスからの相対パスとして扱われます。

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel stops a process that runs longer than 60 seconds, and `run` returns a `ProcessTimedOut` error. You may change the limit with `timeout`, or remove it with `forever()`. `idle_timeout` stops a process that goes too long without writing anything, which catches a script stuck waiting on a network call even when you allow it to run for a long time: -->
Laravel は実行時間が 60 秒を超えたプロセスを停止し、`run` は `ProcessTimedOut` エラーを返します。`timeout` で制限を変更するか、`forever()` で解除できます。`idle_timeout` は、何も出力しない状態が長く続いたプロセスを停止します。これにより、長時間の実行を許可していても、ネットワーク呼び出しを待ったまま動かなくなったスクリプトを検出できます。

```rust
use laravel::prelude::*;
use laravel::process::Process;

Process::new(["bash", "import.sh"])
    .timeout(10.minutes())
    .idle_timeout(30.seconds())
    .run()
    .await?;
```

<!-- The error's `result()` holds what the process wrote before it stopped, and `is_idle()` tells you which limit it hit. -->
エラーの `result()` にはプロセスが停止するまでに出力した内容が保持され、`is_idle()` はどの制限に達したかを示します。

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. `env` and `envs` add variables, and `env_remove` removes an inherited one: -->
プロセスは、`.env` ファイルの値を含むアプリケーションの環境を継承します。`env` と `envs` は変数を追加し、`env_remove` は継承した変数を削除します。

```rust
use laravel::process::Process;

Process::new(["bash", "import.sh"])
    .env("IMPORT_PATH", "storage/imports")
    .envs([("BATCH_SIZE", "500"), ("DRY_RUN", "1")])
    .env_remove("AWS_SECRET_ACCESS_KEY")
    .run()
    .await?;
```

<!-- When you run a program you don't fully trust, keep secrets such as `APP_KEY` away from it. `without_inheriting_env()` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set that too: -->
完全には信頼できないプログラムを実行する場合は、`APP_KEY` などの機密情報を渡さないようにしてください。`without_inheriting_env()` は、設定した変数だけをプロセスに渡します。ほとんどのプログラムは、呼び出すプログラムを見つけるために `PATH` を必要とするため、それも設定してください。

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

<!-- `input` writes to the process's standard input, then closes it. Without `input`, standard input is empty, so a program that reads it gets no input rather than waiting for some: -->
`input` はプロセスの標準入力に書き込んでから、それを閉じます。`input` がない場合、標準入力は空なので、それを読み取るプログラムは入力を待つことなく、何も受け取りません。

```rust
use laravel::process::Process;

let result = Process::new(["wc", "-l"]).input("Taylor\nAbigail\n").run().await?;
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Pass a callback to `on_output`, and it receives each chunk of standard output and standard error as the process writes it: -->
時間のかかるビルドやインポートには数分かかることがあり、[console command](console.md) などで進捗を逐次表示したい場合があります。`on_output` にコールバックを渡すと、プロセスが標準出力と標準エラーに書き込むたびに、そのチャンクを受け取ります。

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

<!-- A chunk is whatever the process wrote at once. It may hold part of a line or several lines, and that can change from run to run, so don't treat a chunk as a line. To work with lines, collect the text and split it yourself. -->
チャンクとは、プロセスが一度に書き込んだデータです。行の一部や複数の行が含まれることがあり、その区切りは実行ごとに変わる可能性があるため、チャンクを1行として扱わないでください。行単位で処理するには、テキストを集めて自分で分割してください。

<!-- When a process writes more output than you want to keep in memory, `quietly` leaves it out of the result. `on_output` still receives all of it. -->
プロセスがメモリに保持したい量を超える出力を書き込む場合、`quietly` はその出力を結果に含めません。`on_output` は引き続きすべての出力を受け取ります。

<a name="starting-processes"></a>
<!-- ## Starting processes -->
## Starting processes

<!-- `run` waits for the process to finish. When your code has other work to do in the meantime, `start` starts the process and returns a `RunningProcess` right away. Call `wait` when you need the result: -->
`run` はプロセスが終了するまで待機します。その間にコードでほかの処理を行う必要がある場合、`start` はプロセスを起動し、すぐに `RunningProcess` を返します。結果が必要になったら `wait` を呼び出してください。

```rust
use laravel::process::Process;

let import = Process::new(["bash", "import.sh"]).forever().start()?;

// Do other work while the import runs...

let result = import.wait().await?.ensure_successful()?;
```

<!-- `id()` returns the operating system's process ID, and `running()` tells you whether the process is still running. -->
`id()` はオペレーティングシステムのプロセスIDを返し、`running()` はプロセスがまだ実行中かどうかを示します。

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- `chunks` returns the process's output as a stream, starting from the moment the process started. The stream ends when the process closes its output. Unlike with an `on_output` callback, you may `await` other work for each chunk. This code writes an import's output to a log file as it arrives: -->
`chunks` は、プロセスが起動した時点からの出力をストリームとして返します。プロセスが出力を閉じると、ストリームは終了します。`on_output` コールバックの場合とは異なり、チャンクごとにほかの処理を `await` できます。このコードは、インポートの出力を受け取るたびにログファイルに書き込みます。

```rust
use laravel::process::Process;
use laravel::stream::StreamExt;
use tokio::io::AsyncWriteExt;

let mut import = Process::new(["bash", "import.sh"]).forever().start()?;
let mut log = tokio::fs::File::create(laravel::config().app.storage_path("logs/import.log")).await?;
let mut chunks = import.chunks();

while let Some(output) = chunks.next().await {
    log.write_all(output.bytes()).await?;
}

let result = import.wait().await?;
```

<!-- You may take the `chunks` stream only once. To react to something else while you read, such as a request to cancel, read the stream inside [`task::select!`](tasks.md#concurrent-operations). -->
`chunks` ストリームを取得できるのは一度だけです。読み取り中にキャンセル要求などの別のイベントに対応するには、[`task::select!`](tasks.md#concurrent-operations) 内でストリームを読み取ってください。

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready, such as a server. `wait_until` reads chunks until one matches, such as the chunk where the server says it's listening. It returns `true` when a chunk matches, or `false` if the output ends first, which means the program exited before it was ready: -->
サーバーなど、準備が整った後も実行を続けるプログラムがあります。`wait_until` は、サーバーが待ち受け中であることを示すチャンクなど、一致するチャンクが見つかるまでチャンクを読み取ります。チャンクが一致すると `true` を返し、その前に出力が終了すると `false` を返します。後者は、準備が整う前にプログラムが終了したことを意味します:

```rust
use laravel::process::Process;

let mut server = Process::new(["node", "bootstrap/ssr/app.js"]).forever().start()?;

if !server.wait_until(|output| output.text().contains("Listening")).await {
    server.wait().await?.ensure_successful()?;
}
```

<!-- Match on short text, because text split across two chunks doesn't match. -->
2つのチャンクに分割されたテキストは一致しないため、短いテキストで照合してください。

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- To stop a process gracefully, call `stop` with a grace period. On Unix, `stop` sends the process `Signal::Terminate` so it can clean up, and kills it if it's still running when the grace period ends. On Windows, it kills the process at once. Like `wait`, `stop` returns the result: -->
プロセスを正常に停止するには、猶予期間を指定して `stop` を呼び出します。Unix では、`stop` はプロセスが後処理できるように `Signal::Terminate` を送信し、猶予期間が終了してもまだ実行中であれば強制終了します。Windows では、プロセスを即座に強制終了します。`wait` と同様に、`stop` は結果を返します:

```rust
use laravel::prelude::*;
use laravel::process::Process;

let server = Process::new(["node", "bootstrap/ssr/app.js"]).forever().start()?;

// ...

let result = server.stop(10.seconds()).await?;
```

<!-- On Unix, `signal` sends any [`Signal`](console.md#handling-signals) to the process: -->
Unix では、`signal` は任意の [`Signal`](console.md#handling-signals) をプロセスに送信します:

```rust
use laravel::console::Signal;

server.signal(Signal::User2)?;
```

<!-- Dropping a `RunningProcess` kills the process. So does dropping a `run`, `wait`, or `stop` that hasn't finished, such as when a client disconnects mid-request. On Unix, stopping a process also stops the programs it started, such as the programs a shell command runs. -->
`RunningProcess` をドロップすると、プロセスが強制終了されます。リクエストの途中でクライアントが切断された場合など、まだ完了していない `run`、`wait`、`stop` をドロップした場合も同様です。Unix では、プロセスを停止すると、そのプロセスが起動したプログラム（シェルコマンドが実行するプログラムなど）も停止します。

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- To run several processes at once and wait for all of them, use [`task::try_join!`](tasks.md#concurrent-operations). It returns the results in the order you wrote the processes. If one of them fails to run, `try_join!` returns its error and kills the others: -->
複数のプロセスを同時に実行し、すべての完了を待つには、[`task::try_join!`](tasks.md#concurrent-operations) を使用します。結果はプロセスを記述した順序で返されます。いずれかのプロセスを実行できなかった場合、`try_join!` はそのエラーを返し、ほかのプロセスを強制終了します:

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
<a name="fake-lifetime"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't depend on `ffmpeg` being installed or change your Git checkout. `process::fake()` records processes instead of running them, and gives every process an empty, successful result unless you give it another: -->
テストは、`ffmpeg` がインストールされていることに依存したり、Git のチェックアウトを変更したりするべきではありません。`process::fake()` はプロセスを実行する代わりに記録し、別の結果を指定しない限り、すべてのプロセスに空の成功結果を返します:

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

<!-- Keep the handle that `process::fake()` returns alive while you exercise your application. Once you drop it, processes run for real again. -->
アプリケーションを動作させている間は、`process::fake()` が返すハンドルを保持してください。ハンドルをドロップすると、プロセスは再び実際に実行されるようになります。

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs `exec` and `shell` tasks without `laravel::process`, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md)は`laravel::process`を使わずに`exec`と`shell`のタスクを実行するため、プロセスのフェイクではこれらをカバーできません。

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- `with` fakes the commands that match a pattern, where `*` matches anything. A pattern matches the command line, such as `git status` for `["git", "status"]`, and the first matching pattern wins. Pass `with` a string of output, a `process::result()`, a `process::sequence` of results for successive runs, or a closure that receives the process and returns a result: -->
`with`はパターンに一致するコマンドをフェイクします。`*`は何にでも一致します。パターンはコマンドラインに対して照合されます。たとえば、`["git", "status"]`には`git status`が一致し、最初に一致したパターンが優先されます。`with`には、出力文字列、`process::result()`、連続する実行で使う結果の`process::sequence`、またはプロセスを受け取って結果を返すクロージャを渡します。

```rust
use laravel::process::{self, Invocation};

let processes = process::fake()
    .with("git rev-parse *", "a1b2c3\n")
    .with("bash import.sh", process::result().output("Importing...\n").error_output("No such file\n").exit_code(1))
    .with("ls *", process::sequence(["first\n", "second\n"]))
    .with("wc -l", |process: &Invocation| {
        let lines = process.input().unwrap_or_default().iter().filter(|byte| **byte == b'\n').count();

        process::result().output(format!("{lines}\n"))
    });
```

<!-- A faked failure behaves like a real one: the result's `failed()` is `true`, and `ensure_successful` returns a `ProcessFailed` error. Once a sequence runs out, the next run fails. Faked output reaches `on_output` and `chunks` one line at a time, so your tests see the same chunks every time. -->
フェイクした失敗は実際の失敗と同じように動作します。結果の`failed()`は`true`になり、`ensure_successful`は`ProcessFailed`エラーを返します。シーケンスを使い切ると、次の実行は失敗します。フェイクした出力は`on_output`と`chunks`に1行ずつ届くため、テストでは毎回同じチャンクを受け取ります。

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- To test a process that fails to run, use `timed_out` or `failed_to_start`. `timed_out` makes the run fail with `ProcessTimedOut`. `failed_to_start` makes it fail with the `io::Error` that a missing program would cause: -->
実行に失敗するプロセスをテストするには、`timed_out`または`failed_to_start`を使います。`timed_out`は`ProcessTimedOut`で実行を失敗させます。`failed_to_start`は、プログラムが見つからない場合に発生する`io::Error`で実行を失敗させます。

```rust
use std::io;

use laravel::process;

let processes = process::fake()
    .with("ffmpeg *", process::result().output("frame=120\n").timed_out())
    .with("convert *", process::result().failed_to_start(io::ErrorKind::NotFound))
    .with("rsync *", process::sequence([process::result().timed_out(), process::result()]));
```

<!-- A sequence, as with `rsync` above, lets you test code that retries. -->
上記の`rsync`のようにシーケンスを使うと、再試行するコードをテストできます。

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- To make sure nothing runs that you didn't fake, call `prevent_stray_processes`. A process that no pattern matches then fails, instead of succeeding with no output: -->
フェイクしていないものが実行されないようにするには、`prevent_stray_processes`を呼び出します。すると、どのパターンにも一致しないプロセスは、出力なしで成功するのではなく失敗します。

```rust
use laravel::process;

let processes = process::fake().with("git *", "").prevent_stray_processes();
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- These assertions match exact command lines, and you may chain them: -->
これらのアサーションはコマンドラインの完全一致を確認し、チェーンして使用できます。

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
        process.command() == "bash import.sh" && process.timeout() == Some(5.minutes().into())
    });

processes.assert_nothing_ran();
```

<!-- The `Invocation` that `assert_ran_where` receives has the process's `command`, `program`, `arguments`, `path`, `timeout`, `env` variables, and `input`. `timeout` returns an `Option`, so compare it with `Some(..)` and convert your span with `into`, as above. -->
`assert_ran_where`が受け取る`Invocation`には、プロセスの`command`、`program`、`arguments`、`path`、`timeout`、`env`変数、および`input`が含まれます。`timeout`は`Option`を返すため、上記のように`Some(..)`と比較し、`into`で期間を変換してください。

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `program` and `arguments`: -->
コマンドラインでは、`convert 'my photo.png' thumbnail.png` のように、スペースを含む引数を引用符で囲みます。コードが渡したとおりの引数を正確に確認するには、`program` と `arguments` を比較します。

```rust
processes.assert_ran_where(|process| {
    process.program() == "convert" && process.arguments() == ["my photo.png", "thumbnail.png"]
});
```
