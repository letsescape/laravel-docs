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
- [Logging](#logging)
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
- [Logging](#logging)
- [Testing](#testing)
    - [Faking results](#faking-results)
    - [Faking failures](#faking-failures)
    - [Preventing stray processes](#preventing-stray-processes)
    - [Available assertions](#available-assertions)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sometimes your application needs another program to do part of its work. For example, you may run `ffmpeg` to make a thumbnail of an uploaded video, or `git` to pull the latest code during a deploy. Laravel's `process` package runs the program and gives you its output and exit code. It stops a program that runs too long, and it stops the program when the request that started it goes away. In your tests, you may fake processes instead of running them. -->
アプリケーションでは、処理の一部を別のプログラムに任せる必要がある場合があります。たとえば、`ffmpeg`を実行してアップロードされた動画のサムネイルを作成したり、`git`を実行してデプロイ中に最新のコードを取得したりすることがあります。Laravelの`process`パッケージはプログラムを実行し、その出力と終了コードを返します。実行時間が長すぎるプログラムを停止し、プログラムを開始したリクエストがなくなったときにも、そのプログラムを停止します。テストでは、プロセスを実行する代わりにフェイクを使用できます。

<!-- The package is built on `os/exec`. Every process takes a context, which carries your application's process runner. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process goes through your application's runner, your tests' [fakes](#testing) can answer every process. -->
このパッケージは`os/exec`を基盤としています。各プロセスは、アプリケーションのプロセスランナーを保持するコンテキストを受け取ります。ハンドラーは`r`を渡し、ジョブ、リスナー、コマンドは受け取った`ctx`を渡します。すべてのプロセスがアプリケーションのランナーを経由するため、テストの[fakes](#testing)はすべてのプロセスに応答できます。

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- To run a program and wait for it to finish, call `process.Run` with the context, the program, and its arguments. No shell runs in between, so the program receives each argument exactly as you wrote it. For example, this handler shows the commit that the server is running: -->
プログラムを実行して終了を待つには、コンテキスト、プログラム、その引数を指定して`process.Run`を呼び出します。間にシェルを介さないため、プログラムは各引数を記述されたとおりに受け取ります。たとえば、このハンドラーはサーバーで実行中のコミットを表示します。

```go
package deploys

import (
	"github.com/laravel/go-framework/process"
	"github.com/laravel/go-framework/web"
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
`Run`は`*process.Result`を返します。これには、プロセスがどのように終了し、何を出力したかが記録されています。

<!--
| Field or method | What it holds |
| --- | --- |
| `Command` | The command line, such as `git log -1 '--format=%h %s'` |
| `ExitCode` | The exit code, or `-1` when the process was killed |
| `Output` | Standard output |
| `ErrorOutput` | Standard error |
| `Successful()` | Whether the exit code is `0` |
| `Failed()` | Whether the process exited with another code, or was killed |
| `EnsureSuccessful()` | A `*process.ExitError` unless the process succeeded |
-->
| フィールドまたはメソッド | 格納される内容 |
| --- | --- |
| `Command` | `git log -1 '--format=%h %s'` などのコマンドライン |
| `ExitCode` | 終了コード、またはプロセスが強制終了された場合は `-1` |
| `Output` | 標準出力 |
| `ErrorOutput` | 標準エラー出力 |
| `Successful()` | 終了コードが`0`かどうか |
| `Failed()` | プロセスが別のコードで終了したか、強制終了されたか |
| `EnsureSuccessful()` | プロセスが成功した場合を除き、`*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text, so you may also run a program that writes an image. To save the image, convert the output with `[]byte(res.Output)`. -->
`Output` と `ErrorOutput` は文字列であり、Go の文字列にはテキストだけでなくバイナリデータも格納できるため、画像を出力するプログラムも実行できます。画像を保存するには、`[]byte(res.Output)` で出力を変換します。

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code isn't an error by itself. For example, `grep` exits with `1` when nothing matches, and your code may treat no matches as an answer. When a failure should stop your code, start with `EnsureSuccessful`. `Run` then returns a `*process.ExitError` when the process doesn't exit with `0`. For example, this command pulls the latest code and fails if `git pull` fails: -->
ゼロ以外の終了コードは、それ自体ではエラーではありません。たとえば、`grep` は一致するものがない場合に `1` で終了し、コードでは一致するものがないことを結果として扱えます。失敗時にコードの実行を停止する必要がある場合は、まず `EnsureSuccessful` を使用します。すると、プロセスが `0` で終了しなかった場合に、`Run` が `*process.ExitError` を返します。たとえば、次のコマンドは最新のコードを取得し、`git pull` が失敗すると失敗します。

```go
package commands

import (
	"context"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/process"
)

// Deploy pulls the latest code.
type Deploy struct{}

func (*Deploy) Name() string        { return "deploy" }
func (*Deploy) Description() string { return "Pull the latest code" }

func (*Deploy) Run(ctx context.Context, c *console.Console) error {
	_, err := process.EnsureSuccessful().Run(ctx, "git", "pull")

	return err
}
```

<!-- You may also call `res.EnsureSuccessful()` on a result you already have. The error's message names the command and its exit code, followed by the end of the command's output, so your logs show why the process failed: -->
すでに取得済みの結果に対して `res.EnsureSuccessful()` を呼び出すこともできます。エラーメッセージにはコマンド名とその終了コードが示され、その後にコマンドの出力の末尾が続くため、ログでプロセスが失敗した理由を確認できます。

```text
process: `git pull` failed with exit code 1

Error output:
fatal: not a git repository (or any of the parent directories): .git
```

<!-- `Run` returns these errors: -->
`Run` は次のエラーを返します。

<!--
| Error | When |
| --- | --- |
| `*process.StartError` | The program couldn't start, such as when it isn't installed. It wraps the error from `os/exec`, so `errors.Is(err, exec.ErrNotFound)` reports a missing program |
| `*process.ExitError` | The process failed, with `EnsureSuccessful`. Its `Result` field holds the `*process.Result` |
| `*process.TimeoutError` | The process ran past its [timeout](#timeouts) and was killed |
| An error that wraps the context's error | The context ended first, such as when the client disconnected, and the process was killed. `errors.Is(err, context.Canceled)` reports it |
-->
| エラー | 発生条件 |
| --- | --- |
| `*process.StartError` | プログラムがインストールされていない場合など、プログラムを起動できなかったとき。`os/exec` からのエラーをラップするため、`errors.Is(err, exec.ErrNotFound)` はプログラムが見つからないことを報告します |
| `*process.ExitError` | プロセスは `EnsureSuccessful` で失敗しました。その `Result` フィールドには `*process.Result` が格納されています |
| `*process.TimeoutError` | プロセスが [timeout](#timeouts) を超えて実行され、強制終了された場合 |
| コンテキストのエラーをラップするエラー | クライアントが切断された場合など、コンテキストが先に終了し、プロセスが強制終了された場合。`errors.Is(err, context.Canceled)` がこれを報告します |

<!-- To handle particular failures, such as a missing program or a file the program can't read, match the error with `errors.Is` and `errors.As`: -->
プログラムが見つからない場合や、プログラムがファイルを読み取れない場合など、特定の失敗を処理するには、`errors.Is` と `errors.As` でエラーを照合します:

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
> ユーザー入力からシェルコマンドを組み立ててはいけません。`Shell(ctx, "convert "+name+" thumbnail.png")` では、細工されたファイル名によってコマンドが実行される可能性があります。代わりに、ユーザー入力を引数として `Run` に渡してください。そうすれば、どのような内容が含まれていても、1 つの引数として扱われます。

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs, such as its directory or its time limit, chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged. That means a runner with the options for one script is a template you may keep and run again. For example, this importer runs the same script for users and then for posts: -->
ディレクトリや制限時間など、プロセスの実行方法を変更するには、`Run` を呼び出す前にオプションをチェーンします。各オプションは新しいランナーを返し、呼び出し元のランナーは変更しません。そのため、あるスクリプト用のオプションを設定したランナーを、保持して再実行できるテンプレートとして使えます。たとえば、このインポーターは、ユーザー用、次に投稿用として同じスクリプトを実行します:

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

<!-- Processes start in your application's [base path](configuration.md). To run a process somewhere else, such as a `frontend` directory that holds your build scripts, pass the directory to `Dir`. `Dir` resolves a relative path against the base path, and you may also give an absolute path: -->
プロセスはアプリケーションの [base path](configuration.md) で開始されます。ビルドスクリプトを格納する `frontend` ディレクトリなど、別の場所でプロセスを実行するには、そのディレクトリを `Dir` に渡します。`Dir` はベースパスを基準に相対パスを解決します。絶対パスを指定することもできます:

```go
res, err := process.Dir("frontend").Run(ctx, "npm", "run", "build")

res, err = process.Dir("/tmp/builds").Run(ctx, "git", "status")
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel kills a process that runs longer than 60 seconds, and `Run` returns a `*process.TimeoutError`. You may change the limit with `Timeout`, or remove it with `Timeout(0)`. You may also set `IdleTimeout`, which kills a process that goes too long without writing any output. An idle timeout catches a script that's stuck waiting on a network call, even when you allow the script to run for a long time: -->
Laravel は 60 秒を超えて実行されるプロセスを強制終了し、`Run` は `*process.TimeoutError` を返します。`Timeout` で制限を変更したり、`Timeout(0)` で制限を解除したりできます。`IdleTimeout` を設定することもできます。これは、何も出力しない状態が長く続いたプロセスを強制終了します。アイドルタイムアウトを使うと、スクリプトの長時間の実行を許可していても、ネットワーク呼び出しを待ったまま動かなくなったスクリプトを検出できます:

```go
res, err := process.Timeout(10*time.Minute).
	IdleTimeout(30*time.Second).
	Run(ctx, "bash", "import.sh")
```

<!-- The error's `Result` holds what the process wrote before Laravel killed it, and the error's `Idle` field is `true` when the process hit the idle timeout. -->
エラーの `Result` には、Laravel がプロセスを強制終了する前にプロセスが出力した内容が格納されます。また、プロセスがアイドルタイムアウトに達した場合、エラーの `Idle` フィールドは `true` になります。

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, such as the directory to import from. `Env` sets a variable, and `UnsetEnv` removes an inherited variable: -->
プロセスは、`.env` ファイルの値を含むアプリケーションの環境を継承します。スクリプトには、インポート元のディレクトリなど、独自の変数が必要になる場合があります。`Env` は変数を設定し、`UnsetEnv` は継承した変数を削除します:

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets such as `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
完全には信頼できないプログラムを実行する場合は、`APP_KEY` などの秘密情報をそのプログラムに渡さないようにしてください。`WithoutInheritingEnv` は、設定した変数だけをプロセスに渡します。ほとんどのプログラムは、呼び出すプログラムを見つけるために `PATH` を必要とするので、`PATH` も設定してください:

```go
res, err := process.WithoutInheritingEnv().
	Env("NODE_ENV", "production").
	Env("PATH", "/usr/local/bin:/usr/bin:/bin").
	Run(ctx, "node", "render.js")
```

<a name="input"></a>
<!-- ### Input -->
### Input

<!-- Some programs read their input from standard input, such as `wc` counting lines. `Input` writes your text to the process's standard input, then closes it. Without `Input`, standard input is empty, so a program that reads it gets no input rather than waiting for some: -->
`wc` が行数を数える場合のように、標準入力から入力を読み取るプログラムもあります。`Input` は、指定したテキストをプロセスの標準入力に書き込んでから、標準入力を閉じます。`Input` を指定しない場合、標準入力は空になるため、それを読み取るプログラムは入力を待つことなく、入力がない状態になります:

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
長時間のビルドやインポートには数分かかることがあり、[console command](console.md) などで進捗を随時表示したい場合があります。`Stdout` と `Stderr` にライターを渡すと、ランナーはプロセスが出力を書き込むたびに、その出力をライターにコピーします。たとえば、次のコマンドはビルドの出力をターミナルに表示します:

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

<!-- The writer may be any `io.Writer`, such as a file. A write that fails doesn't stop the process, and `Run` returns the write's error once the process finishes. -->
ライターには、ファイルなど、任意の `io.Writer` を使用できます。書き込みが失敗してもプロセスは停止せず、プロセスが終了すると `Run` がその書き込みエラーを返します。

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
ファイルに書き込むデータベースダンプなど、メモリに保持したい量を超える出力をプロセスが書き込む場合、`Quietly` は出力を `*process.Result` に含めないようにします。ライターは引き続きすべての出力を受け取ります:

```go
dump, err := os.Create(config.From(ctx).App.StoragePath("backups", "database.sql"))
if err != nil {
	return err
}
defer dump.Close()

_, err = process.Stdout(dump).Quietly().Timeout(0).EnsureSuccessful().Run(ctx, "pg_dump", "forge")
```

<a name="starting-processes"></a>
<!-- ## Starting processes -->
## Starting processes

<!-- `Run` waits for the process to finish. When your code has other work to do in the meantime, `Start` starts the process and returns a `*process.Running` right away. When you need the process's `*process.Result`, call `Wait`: -->
`Run` はプロセスが終了するまで待機します。その間にコードでほかの処理を行う必要がある場合、`Start` はプロセスを開始し、すぐに `*process.Running` を返します。プロセスの `*process.Result` が必要になったら、`Wait` を呼び出してください:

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

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, such as to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
コード側で制御を維持しながら、開始したプロセスの出力を部分ごとに処理したい場合があります。たとえば、各行が届くたびにインポートの進捗をデータベースに記録する場合です。`Chunks` は出力を走査するイテレーターを返し、これを range で反復処理します。ループは、プロセスが出力を閉じるか、`Chunks` に渡したコンテキストが終了すると終了します:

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

<!-- `Chunks` yields what the process wrote to standard output and standard error since it started. If you break out of the loop and range over `Chunks` again, the second loop picks up where the first one stopped. A chunk is whatever the process wrote at once, and may hold part of a line or several lines, so split the text on line breaks yourself when you need whole lines. -->
`Chunks` は、プロセスが開始してから標準出力と標準エラーに書き込んだ内容を返します。ループを抜けて再び `Chunks` を range で反復すると、2 回目のループは最初のループが停止した位置から再開します。チャンクはプロセスが一度に書き込んだ内容であり、行の一部や複数行を含むことがあるため、完全な行が必要な場合は自分でテキストを改行で分割してください。

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready, such as a server, and you need to know when the program is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, such as for the chunk where the server says it's listening. `WaitUntil` returns `true` when a chunk matches. It returns `false` when the context ends first, or when the output ends first because the program exited before it was ready: -->
サーバーなど、準備ができた後も実行を続けるプログラムでは、使用する前に準備ができたことを確認する必要があります。`WaitUntil` は、関数が `true` を返すまで、出力の各チャンクを指定した関数に渡します。たとえば、サーバーがリッスン中であることを示すチャンクで関数がその値を返すようにします。`WaitUntil` は、チャンクが条件に一致すると `true` を返します。コンテキストが先に終了した場合、またはプログラムが準備完了前に終了したために出力が先に終了した場合は、`false` を返します。

```go
server, err := process.Timeout(0).Start(ctx, "node", "bootstrap/ssr/app.js")
if err != nil {
	return err
}

ready, cancel := context.WithTimeout(ctx, 10*time.Second)
defer cancel()

if !server.WaitUntil(ready, func(chunk string) bool { return strings.Contains(chunk, "Listening") }) {
	_, err := server.Stop(time.Second)

	return errors.Join(errors.New("the SSR server didn't start"), err)
}
```

<!-- `WaitUntil` reads the same chunks as [`Chunks`](#reading-output-as-it-arrives), from the moment the process started, so a server that says it's listening before you call `WaitUntil` still matches. A chunk is whatever the process wrote at once, and may hold part of a line or several lines. Match on short text, because text split across two chunks doesn't match. -->
`WaitUntil` は、[`Chunks`](#reading-output-as-it-arrives) と同じチャンクをプロセスの開始時点から読み取るため、`WaitUntil` を呼び出す前にサーバーがリッスン中であることを示していても、一致と判定されます。チャンクはプロセスが一度に書き込んだ内容であり、行の一部や複数行を含むことがあります。2 つのチャンクにまたがるテキストは一致しないため、短いテキストで照合してください。

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- When you're done with a process that keeps running, such as the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
上記のサーバーのように実行を続けるプロセスを使い終えたら、`Stop` に猶予期間を指定して停止します。Unix では、`Stop` はプロセスが後処理を行えるように `SIGTERM` を送信し、猶予期間が終了しても実行中であればプロセスを強制終了します。Windows では、`Stop` はプロセスを即座に強制終了します。`Wait` と同様に、`Stop` はプロセスの `*process.Result` を返します。

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2` を受け取ると設定を再読み込みするサーバーなど、ほかのシグナルに反応するプログラムもあります。Unix では、`Signal` で任意のシグナルをプロセスに送信できます。

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the programs that the process started, such as the programs that a shell command runs. -->
Unix では、シグナル、`Stop`、タイムアウト、コンテキストの終了は、シェルコマンドが実行するプログラムなど、そのプロセスが起動したプログラムにも伝わります。

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, such as two import scripts. The runner is safe to use from several goroutines, so run each process in its own goroutine and wait for all of them: -->
2 つのインポートスクリプトなど、互いに依存しない複数のプロセスを扱うことがあります。ランナーは複数の goroutine から安全に使用できるため、各プロセスをそれぞれの goroutine で実行し、すべての完了を待ちます。

```go
var users, posts *process.Result
var usersErr, postsErr error
var imports sync.WaitGroup
imports.Go(func() {
	users, usersErr = process.EnsureSuccessful().Run(ctx, "bash", "import-users.sh")
})
imports.Go(func() {
	posts, postsErr = process.EnsureSuccessful().Run(ctx, "bash", "import-posts.sh")
})
imports.Wait()

if err := errors.Join(usersErr, postsErr); err != nil {
	return err
}
```

<!-- If you'd rather stop the other processes when one fails, run them with a context that you cancel when a process returns an error. -->
いずれかのプロセスが失敗したときにほかのプロセスを停止したい場合は、プロセスがエラーを返したときにキャンセルするコンテキストを使って実行してください。

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each process logs a `debug` line once it finishes. The line shows the program, `exit_code`, and `duration_ms`, and leaves out the arguments, where passwords and tokens often appear. To see these lines, set `LOG_LEVEL=debug`. -->
各プロセスは終了すると、`debug` のログを1行記録します。この行にはプログラム、`exit_code`、`duration_ms` が表示され、パスワードやトークンが含まれることの多い引数は省略されます。これらの行を表示するには、`LOG_LEVEL=debug` を設定します。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't depend on `ffmpeg` being installed or change your Git checkout. `processtest.New` installs a fake in your test's application, which records the application's processes instead of running them. By default, every process gets an empty, successful result: -->
テストは、`ffmpeg` がインストールされていることに依存したり、Git のチェックアウトを変更したりするべきではありません。`processtest.New` はテストのアプリケーションにフェイクを設定し、アプリケーションのプロセスを実行する代わりに記録します。デフォルトでは、すべてのプロセスが空の成功結果を受け取ります。

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/processtest"

	"app/tests"
)

func TestImportingRunsTheScript(t *testing.T) {
	client := tests.New(t)
	processes := processtest.New(client)

	client.Post("/imports", nil).AssertOK()

	processes.AssertRan("bash import.sh")
}
```

<!-- Each test's application gets its own fake, so tests that run in parallel never share a fake. The fake also answers processes that your test runs itself with `client.Context()`, such as by calling a job's `Handle` or a function of your own. -->
各テストのアプリケーションには専用のフェイクが設定されるため、並列で実行されるテストがフェイクを共有することはありません。このフェイクは、ジョブの `Handle` や独自の関数を呼び出す場合など、テスト自体が `client.Context()` を使って実行するプロセスにも応答します。

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs its `Exec` and `Shell` tasks without the `process` package, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md) は `process` パッケージを使わずに `Exec` タスクと `Shell` タスクを実行するため、プロセスのフェイクではこれらをカバーできません。

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line, such as `git status` for `Run(ctx, "git", "status")`, and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
パターンに一致するコマンドをフェイクするには、`Respond` にパターンを渡します。`*` は任意の文字列に一致します。パターンは、`Run(ctx, "git", "status")` に対する `git status` のようにコマンドライン全体と照合され、最初に一致したパターンがコマンドに応答します。各パターンには、次の3種類の応答のいずれかを指定します。

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result` は、その出力と終了コードをコマンドに返します。
- `processtest.NewSequence` は、コマンドが実行されるたびに異なる結果を順番に返します。
- `processtest.AnswerFunc` は、コマンドを渡して指定の関数を呼び出し、その関数が応答を返します。

<!-- This fake uses all three: -->
このフェイクでは、3種類すべてを使用しています。

```go
processes := processtest.New(client).
	Respond("git rev-parse *", processtest.Result{Output: "a1b2c3\n"}).
	Respond("bash import.sh", processtest.Result{Output: "Importing...\n", ErrorOutput: "No such file\n", ExitCode: 1}).
	Respond("ls *", processtest.NewSequence(processtest.Result{Output: "first\n"}, processtest.Result{Output: "second\n"})).
	Respond("wc -l", processtest.AnswerFunc(func(cmd *process.Command) processtest.Answer {
		return processtest.Result{Output: fmt.Sprintf("%d\n", strings.Count(cmd.Input, "\n"))}
	}))
```

<!-- A faked failure behaves like a real failure. The faked result's `Failed()` is `true`, and `EnsureSuccessful` returns a `*process.ExitError`. Once a sequence runs out, the next run fails with `process.ErrNotFaked`, unless you give the sequence an answer with `WhenEmpty`. Faked output reaches the `Stdout` and `Stderr` writers, `Chunks`, and `WaitUntil` one line at a time, so your tests see the same chunks every time. -->
フェイクされた失敗は、実際の失敗と同じように動作します。フェイクされた結果の `Failed()` は `true` となり、`EnsureSuccessful` は `*process.ExitError` を返します。シーケンスを使い切ると、`WhenEmpty` でシーケンスに応答を指定していない限り、次の実行は `process.ErrNotFaked` で失敗します。フェイクされた出力は、`Stdout` と `Stderr` のライター、`Chunks`、`WaitUntil` に1行ずつ届くため、テストは毎回同じチャンクを受け取ります。

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Your code should also handle a process that never finishes or never starts. `processtest.TimedOut` makes the run fail with a `*process.TimeoutError`, whose `Result` holds the output you give `TimedOut`. `processtest.FailedToStart` makes the run fail with a `*process.StartError` that wraps the error you give it, such as `exec.ErrNotFound` for a program that isn't installed: -->
コードでは、終了しないプロセスや起動しないプロセスも処理する必要があります。`processtest.TimedOut` は `*process.TimeoutError` で実行を失敗させ、その `Result` には `TimedOut` に渡した出力が格納されます。`processtest.FailedToStart` は、渡されたエラーをラップする `*process.StartError` で実行を失敗させます。たとえば、プログラムがインストールされていない場合の `exec.ErrNotFound` などです:

```go
processes := processtest.New(client).
	Respond("ffmpeg *", processtest.TimedOut(processtest.Result{Output: "frame=120\n"})).
	Respond("convert *", processtest.FailedToStart(exec.ErrNotFound)).
	Respond("rsync *", processtest.NewSequence(processtest.TimedOut(processtest.Result{}), processtest.Result{}))
```

<!-- To test code that retries, put the failure in a sequence before a success, as the `rsync` pattern above does. -->
再試行するコードをテストするには、上記の `rsync` パターンのように、シーケンス内で成功の前に失敗を配置します。

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- A process that no pattern matches gets an empty, successful result. To make sure your test fakes every process it expects, call `PreventStrayProcesses`. A process that no pattern matches then fails with `process.ErrNotFaked`, and the error names the command: -->
どのパターンにも一致しないプロセスには、空の成功結果が返されます。テストが想定するすべてのプロセスを模擬していることを確認するには、`PreventStrayProcesses` を呼び出します。すると、どのパターンにも一致しないプロセスは `process.ErrNotFaked` で失敗し、エラーにはそのコマンドが示されます:

```go
processes := processtest.New(client).
	Respond("git *", processtest.Result{}).
	PreventStrayProcesses()
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- Once your test has run your code, check which processes it ran. These assertions match exact command lines: -->
テストでコードを実行したら、どのプロセスが実行されたかを確認します。これらのアサーションは、コマンドラインの完全一致で判定します:

```go
processes.AssertRan("git pull")
processes.AssertRanTimes("git pull", 1)
processes.AssertNotRan("git push")
processes.AssertRanInOrder("git pull", "bash import.sh")
processes.AssertNothingRan()
```

<!-- To check more than the command line, such as the timeout a process ran with, use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
プロセスの実行時に設定されていたタイムアウトなど、コマンドライン以外も確認するには、`AssertRanWhere` を使用します。その関数は各 `*process.Command` を受け取り、少なくとも1つのコマンドに対して `true` を返すと、アサーションは成功します。`*process.Command` には、プロセスの `Program`、`Args`、シェルコマンドの場合の `Script`、`Dir`、`Timeout`、`IdleTimeout`、設定した `Env` 変数、および `Input` が格納されます。その `String` メソッドはコマンドラインを返します:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
コマンドラインでは、`convert 'my photo.png' thumbnail.png` のように、スペースを含む引数が引用符で囲まれます。コードが渡したとおりの引数を確認するには、`Program` と `Args` を比較します:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" && slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
その他の確認には、`Ran()` が実行されたすべてのコマンドを実行順に返します。
