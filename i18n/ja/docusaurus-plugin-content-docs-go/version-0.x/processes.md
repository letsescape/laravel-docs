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

<!-- Laravel's `process` package runs external programs (such as `ffmpeg` to generate a video thumbnail or `git` during a deploy) and gives you their output and exit code. It stops a program that exceeds its timeout or whose request has ended, and lets you fake processes in tests so your suite never depends on binaries installed on the host machine. -->
Laravel の `process` パッケージは、サムネイル生成の `ffmpeg` やデプロイ時の `git` など外部プログラムを実行し、出力と終了コードを返します。タイムアウトやリクエスト終了で停止し、テストでは fake に置き換えられるためホスト上のバイナリに依存しません。

<!-- Every process takes a context, which carries your application. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process runs through your application, your tests' [fakes](#testing) can answer every one of them. -->
各プロセスはアプリケーションを持つコンテキストを受け取ります。ハンドラーは `r`、ジョブ、リスナ、コマンドは受け取った `ctx` を渡します。すべてアプリケーション経由で実行されるため、テストの [fakes](#testing) がすべてに応答できます。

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
`Run` は終了状態と出力を持つ `*process.Result` を返します。

| フィールドまたはメソッド | 内容 |
| --- | --- |
| `Command` | `git log -1 '--format=%h %s'` などのコマンドライン |
| `ExitCode` | 終了コード。強制終了時は `-1` |
| `Output` | 標準出力 |
| `ErrorOutput` | 標準エラー |
| `Successful()` | 終了コードが `0` か |
| `Failed()` | 他のコードで終了または強制終了したか |
| `EnsureSuccessful()` | 成功しなかった場合に `*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text. For a program that writes an image, convert the output with `[]byte(res.Output)`. -->
`Output` と `ErrorOutput` は文字列で、Go の文字列はバイナリも保持できます。画像を出力する場合は `[]byte(res.Output)` で変換します。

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
`Run` は次のエラーを返します。

| エラー | 発生条件 |
| --- | --- |
| `*process.StartError` | 未インストールなどで起動できない。`errors.Is(err, exec.ErrNotFound)` で不存在を判定 |
| `*process.ExitError` | `EnsureSuccessful` 使用時に失敗。`Result` に `*process.Result` を保持 |
| `*process.TimeoutError` | [timeout](#timeouts) を超えて強制終了 |
| コンテキストのエラーを包むエラー | クライアント切断などで先にコンテキストが終了し強制終了。`errors.Is(err, context.Canceled)` で判定 |

<!-- To handle particular failures, such as a missing program or an image the program can't read, match the error with `errors.Is` and `errors.As`: -->
プログラムがない、画像を読めないなどの失敗は、`errors.Is` と `errors.As` で判定して処理します。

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
パイプ、リダイレクト、glob などシェル固有の機能が必要な場合があります。`Shell` は Unix の `sh -c`、Windows の `cmd /C` でコマンドラインを実行します。

```go
res, err := process.Shell(r, "cat storage/logs/*.log | grep -c ERROR")
```

> [!WARNING]
> ユーザー入力からシェルコマンドを構築してはいけません。`Shell(ctx, "convert "+name+" thumbnail.png")` は細工されたファイル名で任意のコマンドを実行できます。代わりに `Run` の引数として渡せば、内容にかかわらず一つの引数として扱われます。

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs, such as its working directory, its time limit, its environment variables, or its standard input, chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged, so you may keep a runner as a template and run it again. For example, this importer runs the same script for users and then for posts: -->
作業ディレクトリ、時間制限、環境変数、標準入力を変えるには `Run` の前にオプションを連結します。各オプションは元を変えず新しい実行器を返すため、ひな型として再利用できます。次のインポーターは同じスクリプトをユーザー、投稿の順に実行します。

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

<!-- Processes start in your application's [base path](configuration.md#the-base-path). To run a process somewhere else, such as a `frontend` directory that holds your build scripts, pass the directory to `Dir`. `Dir` resolves a relative path against the base path, and you may also give an absolute path: -->
プロセスは [base path](configuration.md#the-base-path) で開始します。ビルドスクリプトのある `frontend` など別の場所には `Dir` を使います。`Dir` は相対パスをベースパスから解決し、絶対パスも受け取ります。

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

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, such as the directory to import from. `Env` sets a variable, replacing an inherited variable with the same name, and `UnsetEnv` removes an inherited variable: -->
プロセスは `.env` を含むアプリケーション環境を引き継ぎます。インポート元など独自の変数が必要な場合、`Env` で同名の変数を上書き設定し、`UnsetEnv` で継承した変数を削除できます。

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets such as `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
完全には信頼できないプログラムへ `APP_KEY` などの秘密を渡さないでください。`WithoutInheritingEnv` は明示した変数だけを渡します。多くのプログラムは呼び出し先を探す `PATH` が必要なので、`PATH` も設定します。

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
行を数える `wc` などは標準入力から読み込みます。`Input` はテキストを書き込んで入力を閉じます。`Input` がなければ標準入力は空なので、待機せず入力なしで読み取りが終わります。

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
長いビルドやインポートでは、[console command](console.md) などで進捗を表示したい場合があります。`Stdout` と `Stderr` に writer を渡すと、出力のたびにコピーします。次のコマンドはビルド出力をターミナルに表示します。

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
ファイルなど任意の `io.Writer` を使えます。書き込み失敗ではプロセスは停止せず、終了後に `Run` がそのエラーを返します。

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
ファイルへ書くダンプなど、保持したくないほど出力が多い場合は `Quietly` で `*process.Result` から出力を除外します。writer は引き続き全出力を受け取ります。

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
`Start` のコンテキストが終わると停止するため、ハンドラーから開始したプロセスはリクエスト終了で止まります。`PID` は OS のプロセス ID、`Done` は終了時に Laravel が閉じるチャネルを返すので `select` で待機できます。[shell command](#shell-commands) には `StartShell` を使います。

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, such as to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
行ごとにインポートの進捗を DB へ記録するなど、制御を保ちながら出力を処理したい場合があります。`Chunks` は range で反復できるイテレータを返します。出力が閉じるか、`Chunks` のコンテキストが終わるとループも終了します。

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

<!-- Some programs keep running once they're ready, such as a server, and you need to know when the server is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, such as for the chunk where the server says it's listening. `WaitUntil` returns `true` when a chunk matches, and `false` when the context ends first or the program exits before it's ready: -->
サーバーなど準備後も動くプログラムでは、使用前に準備完了を確認します。`WaitUntil` は待ち受け開始の出力など、関数が `true` を返すまでチャンクを渡します。`WaitUntil` は一致すれば `true`、先にコンテキストやプログラムが終了すれば `false` を返します。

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

<!-- When you're done with a process that keeps running, such as the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
継続実行するプロセスを使い終えたら猶予時間を指定して `Stop` を呼びます。Unix の `Stop` は後処理用に `SIGTERM` を送り、猶予後も動いていれば強制終了します。Windows の `Stop` は即座に強制終了します。`Wait` と同様、`Stop` は `*process.Result` を返します。

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2` で設定を再読み込みするサーバーなど、他のシグナルに反応するものもあります。Unix では `Signal` で任意のシグナルを送れます。

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the programs that the process started, such as the programs that a shell command runs. -->
Unix ではシグナル、`Stop`、タイムアウト、コンテキスト終了は、シェルが起動するものなど子プログラムにも届きます。

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, such as two import scripts. Running them one after another takes as long as both together. Instead, pass a function for each process to [`task.Run`](tasks.md#running-work-concurrently), which runs the functions at once and returns when they've all returned. Each function runs its process with the `ctx` it receives: -->
二つのインポートなど相互依存しない処理を順番に動かすと、合計時間がかかります。各関数を [`task.Run`](tasks.md#running-work-concurrently) に渡すと同時に実行し、すべてが返るまで待ちます。各関数は受け取った `ctx` でプロセスを実行します。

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
テストは `ffmpeg` のインストールに依存したり Git の作業状態を変更すべきではありません。`processtest.New` は fake を設定して実行の代わりに記録し、デフォルトでは空の成功結果を返します。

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

<!-- Each test's application gets its own fake, so tests that run in parallel never share one. The fake also answers processes that your test runs with `client.Context()`, such as when it calls a job's `Handle` directly. -->
テストアプリケーションごとに独立した fake を持つため、並列テストでも共有しません。ジョブの `Handle` を直接呼ぶ場合など、`client.Context()` から実行したプロセスにも応答します。

> [!NOTE]
> [scheduler](scheduling.md) の `Exec` と `Shell` は `process` パッケージを使わないため、プロセスの fake の対象外です。

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line, such as `git status` for `Run(ctx, "git", "status")`, and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
パターンに一致するコマンドを fake にするには `Respond` に渡します。`*` は任意に一致し、`Run(ctx, "git", "status")` の `git status` などコマンドライン全体を比較します。最初に一致したパターンが応答し、次の三種類の応答を使えます。

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result` は指定した出力と終了コードを返します。
- `processtest.NewSequence` は実行するたびに次の結果を返します。
- `processtest.AnswerFunc` はコマンドを関数へ渡し、関数が応答を返します。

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

<!-- To check more than the command line, such as the timeout a process ran with, use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
タイムアウトなども調べるには `AssertRanWhere` を使います。関数は各 `*process.Command` を受け取り、一つ以上で `true` なら通過します。`*process.Command` には `Program`、`Args`、シェル用の `Script`、`Dir`、`Timeout`、`IdleTimeout`、指定した `Env`、`Input` があり、`String` はコマンドラインを返します。

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
コマンドラインは `convert 'my photo.png' thumbnail.png` のように空白のある引数を引用します。渡した引数そのものを検査するには `Program` と `Args` を比較します。

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" &&
		slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
その他の検査では `Ran()` ですべてのコマンドを実行順に取得できます。
