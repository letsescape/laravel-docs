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

<!-- Laravel's `process` package runs external programs (like `ffmpeg` to generate a video thumbnail or `git` during a deploy) and gives you their output and exit code. It stops a program that exceeds its timeout or whose request has ended, and lets you fake processes in tests so your suite never depends on binaries installed on the host machine. -->
Laravelの`process`パッケージは、外部プログラム（動画のサムネイルを生成する`ffmpeg`や、デプロイ時の`git`など）を実行し、その出力と終了コードを返します。タイムアウトを超過したプログラムや、リクエストが終了したプログラムを停止します。また、テストでプロセスを偽装できるため、テストスイートがホストマシンにインストールされたバイナリに依存することはありません。

<!-- Every process takes a context, which carries your application. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process runs through your application, your tests' [fakes](#testing) can answer every one of them. -->
すべてのプロセスは、アプリケーションを保持するコンテキストを受け取ります。ハンドラーは`r`を渡し、ジョブ、リスナー、コマンドは受け取った`ctx`を渡します。各プロセスはアプリケーションを通じて実行されるため、テストの[fakes](#testing)ですべてのプロセスに応答できます。

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- To run a program and wait for it to finish, call `process.Run` with the context, the program, and its arguments. No shell runs in between, so the program receives each argument exactly as you wrote it. For example, this handler shows the commit that the server is running: -->
実行して終了を待つには、コンテキスト、プログラム、引数を `process.Run` へ渡します。シェルを介さないので引数は記述どおり届きます。例えば次のハンドラーはサーバーで稼働中のコミットを表示します。

```go
package deploys

import (
	"go.laravel.com/process"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	res, err := process.Run(r, "git", "log", "-1", "--format=%h %s")
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(res.Output)
}
```

<!-- `Run` returns a `*process.Result`, which describes how the process ended and what it wrote: -->
`Run`は`*process.Result`を返します。これには、プロセスがどのように終了し、何を出力したかが記述されています：

<!--
| Field or method | What it holds |
| --- | --- |
| `Command` | The command line, for example `git log -1 '--format=%h %s'` |
| `ExitCode` | The exit code, or `-1` when the process was killed |
| `Output` | Standard output |
| `ErrorOutput` | Standard error |
| `Successful()` | Whether the exit code is `0` |
| `Failed()` | Whether the process exited with another code, or was killed |
| `EnsureSuccessful()` | A `*process.ExitError` unless the process succeeded |
-->
| フィールドまたはメソッド | 格納される内容 |
| --- | --- |
| `Command` | コマンドライン。例: `git log -1 '--format=%h %s'` |
| `ExitCode` | 終了コード、またはプロセスが強制終了された場合は `-1` |
| `Output` | 標準出力 |
| `ErrorOutput` | 標準エラー出力 |
| `Successful()` | 終了コードが `0` かどうか |
| `Failed()` | プロセスが別のコードで終了したか、または強制終了されたか |
| `EnsureSuccessful()` | プロセスが成功した場合を除き、`*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text. For a program that writes an image, convert the output with `[]byte(res.Output)`. -->
`Output` と `ErrorOutput` は文字列であり、Go の文字列はテキストだけでなくバイナリデータも保持できます。画像を書き出すプログラムの場合は、`[]byte(res.Output)` で出力を変換してください。

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code isn't an error by itself, because some programs use one during normal operation, such as `grep` exiting with `1` when no lines match. When a non-zero exit code should count as a failure, start with `EnsureSuccessful`, and `Run` returns a `*process.ExitError` instead of the `*process.Result`: -->
`grep` が一致なしで `1` を返すように、正常時に非ゼロを使うプログラムもあるため、それ自体はエラーではありません。失敗として扱う場合は `EnsureSuccessful` で始めます。`Run` は `*process.Result` の代わりに `*process.ExitError` を返します。

```go
_, err := process.EnsureSuccessful().Run(ctx, "git", "pull")
```

<!-- You may also call `res.EnsureSuccessful()` on a result you already have. The error's message names the command and its exit code, followed by the end of the command's output, so your logs show why the process failed. Returning the error from a handler with `web.Fail` gives the user a `500` response. -->
取得済みの結果にも `res.EnsureSuccessful()` を呼べます。エラーにはコマンド、終了コード、出力の末尾が含まれ、ログで原因を確認できます。ハンドラーから `web.Fail` で返すとユーザーには `500` が返ります。

<!-- `Run` returns these errors: -->
`Run` は次のエラーを返します:

<!--
| Error | When |
| --- | --- |
| `*process.StartError` | The program couldn't start (for example, when it isn't installed). `errors.Is(err, exec.ErrNotFound)` reports a missing program |
| `*process.ExitError` | The process failed, with `EnsureSuccessful`. Its `Result` field holds the `*process.Result` |
| `*process.TimeoutError` | The process ran past its [timeout](#timeouts) and was killed |
| An error that wraps the context's error | The context ended first (for example, when the client disconnected), and the process was killed. `errors.Is(err, context.Canceled)` reports it |
-->
| エラー | 発生条件 |
| --- | --- |
| `*process.StartError` | プログラムを起動できなかった場合（例えば、インストールされていない場合）。`errors.Is(err, exec.ErrNotFound)` はプログラムが見つからないことを報告します |
| `*process.ExitError` | プロセスが `EnsureSuccessful` で失敗しました。その `Result` フィールドには `*process.Result` が格納されています |
| `*process.TimeoutError` | プロセスが [timeout](#timeouts) を超えて実行され、強制終了された |
| コンテキストのエラーをラップするエラー | コンテキストが先に終了し（たとえば、クライアントが切断された場合）、プロセスが強制終了された。`errors.Is(err, context.Canceled)` がこれを報告する |

<!-- To handle particular failures, like a missing program or an image the program can't read, match the error with `errors.Is` and `errors.As`: -->
プログラムが見つからない場合や、プログラムが画像を読み取れない場合など、特定の失敗を処理するには、`errors.Is` と `errors.As` でエラーを照合します。

```go
res, err := process.EnsureSuccessful().Run(r, "convert", path, "thumbnail.png")

var failed *process.ExitError
switch {
case errors.Is(err, exec.ErrNotFound):
	return web.Text("ImageMagick isn't installed.").WithStatus(http.StatusServiceUnavailable)
case errors.As(err, &failed) && failed.Result.ExitCode == 1:
	return web.Text("That image can't be converted.").WithStatus(http.StatusUnprocessableEntity)
case err != nil:
	return web.Fail(err)
}
```

<a name="shell-commands"></a>
<!-- ### Shell commands -->
### Shell commands

<!-- Sometimes you need features that only a shell has, such as pipes, redirects, or globs. `Shell` runs a command line with the system's shell, which is `sh -c` on Unix and `cmd /C` on Windows: -->
パイプ、リダイレクト、グロブなど、シェルにしかない機能が必要になることがあります。`Shell` はシステムのシェルでコマンドラインを実行します。Unix では `sh -c`、Windows では `cmd /C` が使われます:

```go
res, err := process.Shell(r, "cat storage/logs/*.log | grep -c ERROR")
```

<!--
> [!WARNING]
> Never build a shell command from user input. `Shell(ctx, "convert "+name+" thumbnail.png")` lets a crafted file name run commands of its own. Pass user input to `Run` as an argument instead, where it stays one argument whatever it contains.
-->
> [!WARNING]
> ユーザー入力からシェルコマンドを組み立ててはいけません。`Shell(ctx, "convert "+name+" thumbnail.png")` では、細工されたファイル名によって任意のコマンドが実行される可能性があります。代わりに、ユーザー入力を引数として `Run` に渡してください。そうすれば、入力に何が含まれていても、1つの引数として扱われます。

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs (its working directory, time limit, environment variables, or standard input), chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged, so you may keep a runner as a template and run it again. For example, this importer runs the same script for users and then for posts: -->
プロセスの実行方法（作業ディレクトリ、制限時間、環境変数、標準入力）を変更するには、`Run` を呼び出す前にオプションをチェーンします。各オプションは新しいランナーを返し、呼び出し元のランナーは変更しないため、ランナーをテンプレートとして保持して再実行できます。たとえば、次のインポーターは、ユーザーに対して実行した後、投稿に対して同じスクリプトを実行します。

```go
importer := process.Dir("scripts").
	Timeout(2*time.Minute).
	Env("IMPORT_PATH", "storage/imports")

users, err := importer.Run(ctx, "bash", "import.sh", "users")
posts, err := importer.Run(ctx, "bash", "import.sh", "posts")
```

<a name="working-directory"></a>
<!-- ### Working directory -->
### Working directory

<!-- Processes start in your application's [base path](configuration.md#the-base-path). To run a process somewhere else, like a `frontend` directory that holds your build scripts, pass the directory to `Dir`. `Dir` resolves a relative path against the base path, and you may also give an absolute path: -->
プロセスはアプリケーションの [base path](configuration.md#the-base-path) で起動します。ビルドスクリプトを格納する `frontend` ディレクトリなど、別の場所でプロセスを実行するには、そのディレクトリを `Dir` に渡します。`Dir` はベースパスを基準に相対パスを解決します。絶対パスを指定することもできます。

```go
res, err := process.Dir("frontend").Run(ctx, "npm", "run", "build")

res, err = process.Dir("/tmp/builds").Run(ctx, "git", "status")
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel kills a process that runs longer than 60 seconds, and `Run` returns a `*process.TimeoutError`. You may change the limit with `Timeout`, or remove it with `Timeout(0)`. You may also set `IdleTimeout`, which kills a process that goes too long without writing any output. An idle timeout catches a script that's stuck waiting on a network call, even when you allow the script to run for a long time: -->
Laravel は 60 秒を超えるプロセスを強制終了し、`Run` は `*process.TimeoutError` を返します。`Timeout` で変更し、`Timeout(0)` で解除できます。長時間出力がない場合に止める `IdleTimeout` も指定できます。実行時間を長く許可しても、ネットワーク待ちで停止したスクリプトを検出できます。

```go
res, err := process.Timeout(10*time.Minute).
	IdleTimeout(30*time.Second).
	Run(ctx, "bash", "import.sh")
```

<!-- The error's `Result` holds what the process wrote before Laravel killed it, and the error's `Idle` field is `true` when the process hit the idle timeout. -->
エラーの `Result` は強制終了前の出力を持ち、アイドルタイムアウトなら `Idle` が `true` になります。

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, like the directory to import from. `Env` sets a variable, replacing an inherited variable with the same name, and `UnsetEnv` removes an inherited variable: -->
プロセスは、`.env` ファイルの値を含め、アプリケーションの環境を継承します。スクリプトには、インポート元のディレクトリなど、独自の変数が必要になることがあります。`Env` は変数を設定し、継承した同名の変数を置き換えます。`UnsetEnv` は継承した変数を削除します。

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets like `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
完全には信頼できないプログラムを実行するときは、`APP_KEY` などのシークレットをそのプログラムに渡さないようにしてください。`WithoutInheritingEnv` は、設定した変数だけをプロセスに渡します。ほとんどのプログラムは、呼び出すプログラムを見つけるために `PATH` を必要とするので、`PATH` も設定してください。

```go
res, err := process.WithoutInheritingEnv().
	Env("NODE_ENV", "production").
	Env("PATH", "/usr/local/bin:/usr/bin:/bin").
	Run(ctx, "node", "render.js")
```

<a name="input"></a>
<!-- ### Input -->
### Input

<!-- Some programs read their input from standard input, like `wc` counting lines. `Input` writes your text to the process's standard input, then closes it. Without `Input`, standard input is empty, so a program that reads it gets no input rather than waiting for some: -->
行数を数える `wc` のように、標準入力から入力を読み取るプログラムもあります。`Input` はテキストをプロセスの標準入力に書き込み、その後、標準入力を閉じます。`Input` を指定しない場合、標準入力は空になるため、それを読み取るプログラムは入力を待つのではなく、入力がない状態になります。

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, for example in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
長いビルドやインポートには数分かかることがあり、たとえば [console command](console.md) で、実行中の進捗を表示したい場合があります。`Stdout` と `Stderr` にライターを渡すと、ランナーはプロセスが出力を書き込むたびに、その出力をライターにコピーします。たとえば、次のコマンドはビルドの出力をターミナルに表示します。

```go
func (*Build) Run(ctx context.Context, c *console.Console) error {
	_, err := process.Stdout(c.Stdout()).
		Stderr(c.Stderr()).
		Timeout(10*time.Minute).
		EnsureSuccessful().
		Run(ctx, "npm", "run", "build")

	return err
}
```

<!-- The writer may be any `io.Writer`, like a file. A write that fails doesn't stop the process, and `Run` returns the write's error once the process finishes. -->
ライターには、ファイルなど、任意の `io.Writer` を使用できます。書き込みが失敗してもプロセスは停止せず、プロセスが終了すると `Run` がその書き込みのエラーを返します。

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
ファイルに書き込むデータベースダンプなど、メモリに保持したい量を超える出力をプロセスが書き込む場合、`Quietly` を使うと出力が `*process.Result` に含まれなくなります。ライターは引き続きすべての出力を受け取ります。

```go
dump, err := os.Create(config.From(ctx).App.StoragePath("backups", "database.sql"))
if err != nil {
	return err
}
defer dump.Close()

_, err = process.Stdout(dump).
	Quietly().
	Timeout(0).
	EnsureSuccessful().
	Run(ctx, "pg_dump", "forge")
```

<a name="starting-processes"></a>
<!-- ## Starting processes -->
## Starting processes

<!-- `Run` waits for the process to finish. When your code has other work to do in the meantime, `Start` starts the process and returns a `*process.Running` right away. When you need the process's `*process.Result`, call `Wait`: -->
`Run` は終了を待ちます。その間に別の処理をするには、`Start` で起動して `*process.Running` を即座に取得します。`*process.Result` が必要になったら `Wait` を呼びます。

```go
importing, err := process.Timeout(0).Start(ctx, "bash", "import.sh")
if err != nil {
	return err
}

// Do other work while the import runs...

res, err := importing.Wait()
```

<!-- The process stops when the context you give `Start` ends, so a process that a handler starts stops when the request ends. `PID` returns the operating system's process ID. `Done` returns a channel that Laravel closes once the process has finished, so you may wait for the process in a `select`. To start a [shell command](#shell-commands) instead, use `StartShell`. -->
`Start` に渡したコンテキストが終了するとプロセスは停止するため、ハンドラーが開始したプロセスはリクエストが終了すると停止します。`PID` はオペレーティングシステムのプロセス ID を返します。`Done` は、プロセスが終了すると Laravel が閉じるチャネルを返すため、`select` でプロセスを待機できます。代わりに [shell command](#shell-commands) を開始するには、`StartShell` を使用してください。

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, for example to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
コード側で制御を維持しながら、起動したプロセスの出力を部分ごとに処理したい場合があります。たとえば、各行を受け取るたびにインポートの進捗をデータベースに記録する場合です。`Chunks` は出力を走査するイテレーターを返し、range で反復処理できます。プロセスが出力を閉じるか、`Chunks` に渡したコンテキストが終了すると、ループは終了します。

```go
importing, err := process.Timeout(0).Start(ctx, "bash", "import.sh")
if err != nil {
	return err
}

for chunk := range importing.Chunks(ctx) {
	// Record the progress in chunk...
}

res, err := importing.Wait()
```

<!-- `Chunks` yields what the process wrote to standard output and standard error since it started, and a second loop picks up where the first one stopped. A chunk is whatever the process wrote at once, and may hold part of a line or several lines, so split the text on line breaks yourself when you need whole lines. -->
`Chunks` は開始後の標準出力と標準エラーを返し、2 回目のループは前回の続きから読みます。チャンクは一度に書いた内容で、行の一部や複数行になるため、完全な行が必要なら改行で分割してください。

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready (like a server), and you need to know when the server is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, for example when the server prints its listening address. `WaitUntil` returns `true` when a chunk matches, and `false` when the context ends first or the program exits before it's ready: -->
サーバーのように、準備が整ってからも実行を続けるプログラムもあり、使用する前にサーバーの準備が整ったことを知る必要があります。`WaitUntil` は、関数が `true` を返すまで、出力の各チャンクを指定した関数に渡します。たとえば、サーバーがリッスンアドレスを出力したときに、この値を返すようにします。`WaitUntil` は、チャンクが条件に一致すると `true` を返し、先にコンテキストが終了するか、準備が整う前にプログラムが終了すると `false` を返します。

```go
server, err := process.Timeout(0).Start(ctx, "node", "bootstrap/ssr/app.js")
if err != nil {
	return err
}

ready, cancel := context.WithTimeout(ctx, 10*time.Second)
defer cancel()

listening := func(chunk string) bool {
	return strings.Contains(chunk, "Listening")
}

if !server.WaitUntil(ready, listening) {
	_, err := server.Stop(time.Second)

	return errors.Join(errors.New("the SSR server didn't start"), err)
}
```

<!-- `WaitUntil` reads the same chunks as [`Chunks`](#reading-output-as-it-arrives), from the moment the process started, so a server that says it's listening before you call `WaitUntil` still matches. Keep the text you match short, since longer text may be split across two chunks. -->
`WaitUntil` は開始時点から [`Chunks`](#reading-output-as-it-arrives) と同じチャンクを読むため、`WaitUntil` より前の準備完了メッセージにも一致します。長文は二つのチャンクに分かれる場合があるため、短い文字列を照合してください。

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- When you're done with a process that keeps running, like the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
上記のサーバーのように実行を続けるプロセスが不要になったら、`Stop` に猶予期間を指定して停止します。Unix では、`Stop` はプロセスがクリーンアップできるように `SIGTERM` を送信し、猶予期間が終了しても実行中であればプロセスを強制終了します。Windows では、`Stop` はプロセスを即座に強制終了します。`Wait` と同様に、`Stop` はプロセスの `*process.Result` を返します。

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2` で設定を再読み込みするサーバーなど、他のシグナルに反応するものもあります。Unix では `Signal` で任意のシグナルを送れます。

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the child programs that the process started, including those spawned by a shell command. -->
Unix では、シグナル、`Stop`、タイムアウト、コンテキストの終了は、シェルコマンドによって生成されたものも含め、プロセスが起動した子プログラムにも伝わります。

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, like two import scripts. Running them one after another takes as long as both together. Instead, pass a function for each process to [`task.Run`](tasks.md#running-work-concurrently), which runs the functions at once and returns when they've all returned. Each function runs its process with the `ctx` it receives: -->
2 つのインポートスクリプトのように、互いに依存しないプロセスが複数ある場合があります。順番に実行すると、両方の実行時間を合計しただけの時間がかかります。代わりに、各プロセスに対応する関数を [`task.Run`](tasks.md#running-work-concurrently) に渡すと、それらの関数が同時に実行され、すべての関数が戻った時点で戻ります。各関数は、受け取った `ctx` を使ってプロセスを実行します。

```go
var users, posts *process.Result
err := task.Run(ctx,
	func(ctx context.Context) (err error) {
		users, err = process.EnsureSuccessful().Run(ctx, "bash", "import-users.sh")
		return err
	},
	func(ctx context.Context) (err error) {
		posts, err = process.EnsureSuccessful().Run(ctx, "bash", "import-posts.sh")
		return err
	},
)
if err != nil {
	return err
}
```

<!-- When one process fails, `task.Run` ends the other function's context, so Laravel kills the other process rather than letting it run for nothing. `task.Run` then returns the failed process's error. -->
一つが失敗すると `task.Run` は他の関数のコンテキストを終了し、Laravel が残りのプロセスを止めます。その後 `task.Run` は失敗したプロセスのエラーを返します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't depend on `ffmpeg` being installed or change your Git checkout. `processtest.New` installs a fake in your test's application, which records the application's processes instead of running them. By default, every process gets an empty, successful result: -->
テストは、`ffmpeg` がインストールされていることに依存したり、Git のチェックアウトを変更したりするべきではありません。`processtest.New` はテストのアプリケーションにフェイクを設定し、アプリケーションのプロセスを実行する代わりに記録します。デフォルトでは、すべてのプロセスが空の成功結果を受け取ります。

```go
package feature_test

import (
	"testing"

	"go.laravel.com/processtest"

	"app/tests"
)

func TestImportingRunsTheScript(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client)

	client.Post("/imports", nil).AssertOK()

	processes.AssertRan("bash import.sh")
}
```

<!-- Each test's application gets its own fake, so tests that run in parallel never share one. The fake also answers processes that your test runs with `client.Context()`, for example when it calls a job's `Handle` directly. -->
各テストのアプリケーションには専用のフェイクが用意されるため、並列で実行されるテスト間でフェイクが共有されることはありません。このフェイクは、テストが `client.Context()` を使って実行するプロセスにも応答します。たとえば、ジョブの `Handle` を直接呼び出す場合です。

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs its `Exec` and `Shell` tasks without the `process` package, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md)は`process`パッケージを使わずに`Exec`タスクと`Shell`タスクを実行するため、プロセスのフェイクはこれらをカバーしません。

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line (for example, `git status` for `Run(ctx, "git", "status")`), and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
パターンに一致するコマンドをフェイクするには、そのパターンを`Respond`に渡します。`*`は任意の内容に一致します。パターンはコマンドライン全体に対して照合され（たとえば、`Run(ctx, "git", "status")`の場合は`git status`）、最初に一致したパターンがコマンドに応答します。各パターンには、次の3種類の応答のいずれかを指定します。

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result`は、その出力と終了コードをコマンドに返します。
- `processtest.NewSequence`は、コマンドが実行されるたびに異なる結果を順番に返します。
- `processtest.AnswerFunc`は、コマンドを引数として指定した関数を呼び出し、その関数が応答を返します。

<!-- This fake uses all three: -->
次の fake は三つすべてを使います。

```go
processes := processtest.New(client).
	Respond("git rev-parse *", processtest.Result{Output: "a1b2c3\n"}).
	Respond("bash import.sh", processtest.Result{
		Output:      "Importing...\n",
		ErrorOutput: "No such file\n",
		ExitCode:    1,
	}).
	Respond("ls *", processtest.NewSequence(
		processtest.Result{Output: "first\n"},
		processtest.Result{Output: "second\n"},
	)).
	Respond("wc -l", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		lines := strings.Count(cmd.Input, "\n")

		return processtest.Result{Output: fmt.Sprintf("%d\n", lines)}
	}))
```

<!-- A faked failure behaves like a real one, so `EnsureSuccessful` returns a `*process.ExitError` for the `bash import.sh` result above. Once a sequence runs out, the next run fails with `process.ErrNotFaked`, unless you give the sequence a final answer with `WhenEmpty`. When your code reads output with the `Stdout` and `Stderr` writers, `Chunks`, or `WaitUntil`, Laravel delivers faked output one line at a time. -->
fake の失敗も実際と同じで、上記の `bash import.sh` では `EnsureSuccessful` が `*process.ExitError` を返します。シーケンス終了後は `WhenEmpty` を指定しない限り `process.ErrNotFaked` で失敗します。`Stdout`、`Stderr`、`Chunks`、`WaitUntil` で読む場合は fake の出力を一行ずつ渡します。

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Your code should also handle a process that never finishes or never starts. `processtest.TimedOut` makes the run fail with a `*process.TimeoutError`, whose `Result` holds the output you give `TimedOut`. `processtest.FailedToStart` makes the run fail with a `*process.StartError` that wraps the error you give it, such as `exec.ErrNotFound` for a program that isn't installed: -->
終わらない、起動できないプロセスも処理すべきです。`processtest.TimedOut` は `TimedOut` に渡した出力を `Result` に持つ `*process.TimeoutError` で失敗させます。`processtest.FailedToStart` は未インストールの `exec.ErrNotFound` など指定したエラーを包む `*process.StartError` で失敗させます。

```go
processes := processtest.New(client).
	Respond("ffmpeg *", processtest.TimedOut(processtest.Result{Output: "frame=120\n"})).
	Respond("convert *", processtest.FailedToStart(exec.ErrNotFound)).
	Respond("rsync *", processtest.NewSequence(
		processtest.TimedOut(processtest.Result{}),
		processtest.Result{},
	))
```

<!-- Putting a failure before a success in a sequence, as the `rsync` pattern does, lets you test code that retries. -->
`rsync` のように失敗の後へ成功を置くと、再試行するコードをテストできます。

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- A process that no pattern matches gets an empty, successful result. To make sure your test fakes every process it expects, call `PreventStrayProcesses`. A process that no pattern matches then fails with `process.ErrNotFaked`, and the error names the command: -->
一致しないプロセスは空の成功結果を受け取ります。すべてを明示的に fake するには `PreventStrayProcesses` を呼びます。一致しないものはコマンド名を含む `process.ErrNotFaked` で失敗します。

```go
processes := processtest.New(client).
	Respond("git *", processtest.Result{}).
	PreventStrayProcesses()
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- Once your test has run your code, check which processes it ran. These assertions match exact command lines: -->
コードを実行したら、どのプロセスを動かしたか確認します。次の検証はコマンドラインの完全一致を調べます。

```go
processes.AssertRan("git pull")
processes.AssertRanTimes("git pull", 1)
processes.AssertNotRan("git push")
processes.AssertRanInOrder("git pull", "bash import.sh")
processes.AssertNothingRan()
```

<!-- To check more than the command line (like the timeout a process ran with), use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
コマンドライン以外の情報（プロセスの実行時のタイムアウトなど）を確認するには、`AssertRanWhere`を使います。その関数は各`*process.Command`を受け取り、少なくとも1つのコマンドに対して`true`を返すと、アサーションが成功します。`*process.Command`には、プロセスの`Program`、`Args`、シェルコマンドの場合の`Script`、`Dir`、`Timeout`、`IdleTimeout`、設定した`Env`変数、および`Input`が格納されます。その`String`メソッドはコマンドラインを返します。

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, like `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
コマンドラインでは、`convert 'my photo.png' thumbnail.png`のように、スペースを含む引数が引用符で囲まれます。コードが渡したとおりの引数を正確に確認するには、`Program`と`Args`を比較します。

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" &&
		slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
その他の確認には、`Ran()` が実行されたすべてのコマンドを実行順に返します。
