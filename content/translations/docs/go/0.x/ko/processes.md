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
Laravel의 `process` 패키지는 외부 프로그램(예: 동영상 썸네일을 생성하는 `ffmpeg` 또는 배포 중 실행하는 `git`)을 실행하고 해당 프로그램의 출력과 종료 코드를 제공합니다. 제한 시간을 초과하거나 요청이 종료된 프로그램을 중지하며, 테스트에서 프로세스를 가짜로 대체할 수 있어 테스트 모음이 호스트 머신에 설치된 바이너리에 의존하지 않습니다.

<!-- Every process takes a context, which carries your application. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process runs through your application, your tests' [fakes](#testing) can answer every one of them. -->
모든 프로세스는 애플리케이션을 담고 있는 컨텍스트를 받습니다. 핸들러는 `r`을 전달하고, 작업, 리스너 또는 명령은 자신이 받은 `ctx`를 전달합니다. 각 프로세스가 애플리케이션을 통해 실행되므로 테스트의 [fakes](#testing)가 모든 프로세스에 응답할 수 있습니다.

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- To run a program and wait for it to finish, call `process.Run` with the context, the program, and its arguments. No shell runs in between, so the program receives each argument exactly as you wrote it. For example, this handler shows the commit that the server is running: -->
프로그램을 실행하고 종료까지 기다리려면 컨텍스트, 프로그램, 인수를 `process.Run`에 전달하세요. 셸을 거치지 않으므로 각 인수는 작성한 그대로 전달됩니다. 예를 들어 다음 핸들러는 서버가 실행 중인 커밋을 표시합니다.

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
`Run`는 프로세스가 어떻게 종료되었고 무엇을 출력했는지 설명하는 `*process.Result`를 반환합니다:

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
| 필드 또는 메서드 | 담고 있는 내용 |
| --- | --- |
| `Command` | 명령줄, 예: `git log -1 '--format=%h %s'` |
| `ExitCode` | 종료 코드 또는 프로세스가 강제 종료된 경우 `-1` |
| `Output` | 표준 출력 |
| `ErrorOutput` | 표준 오류 |
| `Successful()` | 종료 코드가 `0`인지 여부 |
| `Failed()` | 프로세스가 다른 코드로 종료되었거나 강제 종료되었는지 여부 |
| `EnsureSuccessful()` | 프로세스가 성공하지 않은 경우 `*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text. For a program that writes an image, convert the output with `[]byte(res.Output)`. -->
`Output`와 `ErrorOutput`는 문자열이며, Go 문자열은 텍스트뿐만 아니라 바이너리 데이터도 담을 수 있습니다. 이미지를 출력하는 프로그램의 경우, `[]byte(res.Output)`를 사용하여 출력을 변환하세요.

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code isn't an error by itself, because some programs use one during normal operation, such as `grep` exiting with `1` when no lines match. When a non-zero exit code should count as a failure, start with `EnsureSuccessful`, and `Run` returns a `*process.ExitError` instead of the `*process.Result`: -->
`grep`이 일치하는 행이 없으면 `1`로 종료하는 것처럼 일부 프로그램은 정상 동작에도 0이 아닌 코드를 사용하므로 그 자체로 오류는 아닙니다. 실패로 처리해야 한다면 `EnsureSuccessful`로 시작하세요. 그러면 `Run`은 `*process.Result` 대신 `*process.ExitError`를 반환합니다.

```go
_, err := process.EnsureSuccessful().Run(ctx, "git", "pull")
```

<!-- You may also call `res.EnsureSuccessful()` on a result you already have. The error's message names the command and its exit code, followed by the end of the command's output, so your logs show why the process failed. Returning the error from a handler with `web.Fail` gives the user a `500` response. -->
이미 받은 결과에 `res.EnsureSuccessful()`을 호출할 수도 있습니다. 오류 메시지에는 명령어, 종료 코드, 출력의 마지막 부분이 포함되어 로그에서 실패 원인을 확인할 수 있습니다. 핸들러가 `web.Fail`로 이 오류를 반환하면 사용자에게 `500`으로 응답합니다.

<!-- `Run` returns these errors: -->
`Run`는 다음 오류를 반환합니다:

<!--
| Error | When |
| --- | --- |
| `*process.StartError` | The program couldn't start (for example, when it isn't installed). `errors.Is(err, exec.ErrNotFound)` reports a missing program |
| `*process.ExitError` | The process failed, with `EnsureSuccessful`. Its `Result` field holds the `*process.Result` |
| `*process.TimeoutError` | The process ran past its [timeout](#timeouts) and was killed |
| An error that wraps the context's error | The context ended first (for example, when the client disconnected), and the process was killed. `errors.Is(err, context.Canceled)` reports it |
-->
| 오류 | 발생 시점 |
| --- | --- |
| `*process.StartError` | 프로그램을 시작할 수 없을 때(예: 프로그램이 설치되어 있지 않은 경우). `errors.Is(err, exec.ErrNotFound)`은 프로그램이 없음을 나타냄 |
| `*process.ExitError` | 프로세스가 `EnsureSuccessful`와 함께 실패했습니다. 해당 `Result` 필드에는 `*process.Result`이 들어 있습니다 |
| `*process.TimeoutError` | 프로세스가 [timeout](#timeouts)을 초과하여 실행되어 강제 종료됨 |
| 컨텍스트의 오류를 래핑하는 오류 | 컨텍스트가 먼저 종료되어(예: 클라이언트의 연결이 끊어진 경우) 프로세스가 강제 종료되었습니다. `errors.Is(err, context.Canceled)`가 이를 보고합니다 |

<!-- To handle particular failures, like a missing program or an image the program can't read, match the error with `errors.Is` and `errors.As`: -->
프로그램이 없거나 프로그램이 이미지를 읽지 못하는 등의 특정 실패를 처리하려면 `errors.Is`와 `errors.As`로 오류를 확인하세요:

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
파이프, 리다이렉트, 글로브처럼 셸만 제공하는 기능이 필요할 수 있습니다. `Shell`은 Unix의 `sh -c`, Windows의 `cmd /C`로 명령줄을 실행합니다.

```go
res, err := process.Shell(r, "cat storage/logs/*.log | grep -c ERROR")
```

<!--
> [!WARNING]
> Never build a shell command from user input. `Shell(ctx, "convert "+name+" thumbnail.png")` lets a crafted file name run commands of its own. Pass user input to `Run` as an argument instead, where it stays one argument whatever it contains.
-->
> [!WARNING]
> 사용자 입력으로 셸 명령을 구성하지 마세요. `Shell(ctx, "convert "+name+" thumbnail.png")`를 사용하면 조작된 파일 이름이 자체적으로 명령을 실행할 수 있습니다. 대신 사용자 입력을 `Run`에 인수로 전달하세요. 그러면 어떤 내용이 들어 있든 하나의 인수로 유지됩니다.

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs (its working directory, time limit, environment variables, or standard input), chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged, so you may keep a runner as a template and run it again. For example, this importer runs the same script for users and then for posts: -->
프로세스 실행 방식(작업 디렉터리, 제한 시간, 환경 변수 또는 표준 입력)을 변경하려면 `Run`를 호출하기 전에 옵션을 체인으로 연결하세요. 각 옵션은 새 러너를 반환하며, 해당 옵션을 호출한 러너는 변경하지 않습니다. 따라서 러너를 템플릿으로 보관하고 다시 실행할 수 있습니다. 예를 들어, 다음 임포터는 사용자에 대해 실행한 다음 게시물에 대해 동일한 스크립트를 실행합니다:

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
프로세스는 애플리케이션의 [base path](configuration.md#the-base-path)에서 시작됩니다. 빌드 스크립트가 있는 `frontend` 디렉터리처럼 다른 위치에서 프로세스를 실행하려면 해당 디렉터리를 `Dir`에 전달하세요. `Dir`는 기본 경로를 기준으로 상대 경로를 해석하며, 절대 경로를 지정할 수도 있습니다:

```go
res, err := process.Dir("frontend").Run(ctx, "npm", "run", "build")

res, err = process.Dir("/tmp/builds").Run(ctx, "git", "status")
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel kills a process that runs longer than 60 seconds, and `Run` returns a `*process.TimeoutError`. You may change the limit with `Timeout`, or remove it with `Timeout(0)`. You may also set `IdleTimeout`, which kills a process that goes too long without writing any output. An idle timeout catches a script that's stuck waiting on a network call, even when you allow the script to run for a long time: -->
Laravel은 60초를 초과한 프로세스를 강제 종료하고 `Run`은 `*process.TimeoutError`를 반환합니다. `Timeout`으로 제한을 바꾸거나 `Timeout(0)`으로 없앨 수 있습니다. 출력이 너무 오래 없으면 종료하는 `IdleTimeout`도 설정할 수 있습니다. 긴 실행을 허용해도 네트워크 호출에서 멈춘 스크립트를 유휴 시간 제한으로 감지할 수 있습니다.

```go
res, err := process.Timeout(10*time.Minute).
	IdleTimeout(30*time.Second).
	Run(ctx, "bash", "import.sh")
```

<!-- The error's `Result` holds what the process wrote before Laravel killed it, and the error's `Idle` field is `true` when the process hit the idle timeout. -->
오류의 `Result`는 강제 종료 전 출력을 담고, 유휴 시간 제한에 도달했다면 `Idle` 필드가 `true`입니다.

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, like the directory to import from. `Env` sets a variable, replacing an inherited variable with the same name, and `UnsetEnv` removes an inherited variable: -->
프로세스는 `.env` 파일의 값을 포함하여 애플리케이션의 환경을 상속합니다. 스크립트에는 가져올 파일이 있는 디렉터리와 같은 자체 변수가 필요할 수 있습니다. `Env`는 변수를 설정하며 같은 이름의 상속된 변수를 대체하고, `UnsetEnv`는 상속된 변수를 제거합니다:

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets like `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
완전히 신뢰할 수 없는 프로그램을 실행할 때는 `APP_KEY` 같은 비밀 정보에 프로그램이 접근하지 못하게 하세요. `WithoutInheritingEnv`는 직접 설정한 변수만 프로세스에 제공합니다. 대부분의 프로그램은 자신이 호출하는 프로그램을 찾기 위해 `PATH`가 필요하므로 `PATH`도 설정하세요:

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
줄 수를 세는 `wc`처럼 일부 프로그램은 표준 입력에서 입력을 읽습니다. `Input`는 텍스트를 프로세스의 표준 입력에 쓴 다음 표준 입력을 닫습니다. `Input`가 없으면 표준 입력이 비어 있으므로, 이를 읽는 프로그램은 입력을 기다리는 대신 아무 입력도 받지 않습니다:

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, for example in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
오래 걸리는 빌드나 가져오기 작업은 몇 분이 걸릴 수 있으며, 예를 들어 [console command](console.md)에서 작업 중 진행 상황을 보여주고 싶을 수 있습니다. `Stdout`와 `Stderr`에 라이터를 전달하면 러너가 프로세스에서 출력을 쓰는 대로 해당 출력을 라이터에 복사합니다. 예를 들어, 다음 명령은 빌드 출력을 터미널에 표시합니다:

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
파일과 같은 어떤 `io.Writer`든 출력 대상으로 사용할 수 있습니다. 쓰기에 실패해도 프로세스는 중지되지 않으며, 프로세스가 종료되면 `Run`이 쓰기 오류를 반환합니다.

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
파일에 쓰는 데이터베이스 덤프처럼 프로세스가 메모리에 보관하려는 양보다 많은 출력을 쓰는 경우, `Quietly`는 `*process.Result`에서 출력을 제외합니다. 출력 대상은 여전히 모든 출력을 받습니다:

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
`Run`은 종료까지 기다립니다. 그동안 다른 작업을 하려면 `Start`로 시작하여 `*process.Running`을 즉시 받으세요. `*process.Result`가 필요할 때 `Wait`를 호출합니다.

```go
importing, err := process.Timeout(0).Start(ctx, "bash", "import.sh")
if err != nil {
	return err
}

// Do other work while the import runs...

res, err := importing.Wait()
```

<!-- The process stops when the context you give `Start` ends, so a process that a handler starts stops when the request ends. `PID` returns the operating system's process ID. `Done` returns a channel that Laravel closes once the process has finished, so you may wait for the process in a `select`. To start a [shell command](#shell-commands) instead, use `StartShell`. -->
`Start`에 전달한 컨텍스트가 종료되면 프로세스가 중지되므로, 핸들러가 시작한 프로세스는 요청이 종료되면 중지됩니다. `PID`는 운영 체제의 프로세스 ID를 반환합니다. `Done`는 프로세스가 종료되면 Laravel이 닫는 채널을 반환하므로, `select`에서 프로세스를 기다릴 수 있습니다. 대신 [shell command](#shell-commands)를 시작하려면 `StartShell`를 사용하세요.

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, for example to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
때로는 코드가 제어권을 유지하면서 시작된 프로세스의 출력 각 부분을 처리하고 싶을 수 있습니다. 예를 들어 각 줄이 도착할 때마다 가져오기 진행 상황을 데이터베이스에 기록할 수 있습니다. `Chunks`는 출력을 순회할 수 있는 이터레이터를 반환합니다. 프로세스가 출력을 닫거나 `Chunks`에 전달한 컨텍스트가 종료되면 반복문이 끝납니다:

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
`Chunks`는 시작 이후 표준 출력과 표준 오류에 쓴 내용을 제공하며 두 번째 반복은 첫 번째가 멈춘 곳에서 이어집니다. 청크는 한 번에 출력한 데이터로, 행 일부나 여러 행일 수 있으므로 전체 행이 필요하면 줄바꿈으로 직접 분리하세요.

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready (like a server), and you need to know when the server is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, for example when the server prints its listening address. `WaitUntil` returns `true` when a chunk matches, and `false` when the context ends first or the program exits before it's ready: -->
일부 프로그램은 서버처럼 준비가 완료된 후에도 계속 실행되므로, 서버를 사용하기 전에 준비가 완료되었는지 알아야 합니다. `WaitUntil`는 함수가 `true`를 반환할 때까지 각 출력 청크를 함수에 전달합니다. 예를 들어 서버가 수신 대기 주소를 출력할 때 이를 반환할 수 있습니다. `WaitUntil`는 조건에 맞는 청크가 있으면 `true`를 반환하고, 컨텍스트가 먼저 종료되거나 프로그램이 준비되기 전에 종료되면 `false`를 반환합니다:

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
`WaitUntil`은 프로세스 시작부터 [`Chunks`](#reading-output-as-it-arrives)와 동일한 청크를 읽으므로 `WaitUntil` 호출 전에 수신 준비 메시지가 출력됐어도 일치합니다. 긴 텍스트는 청크 두 개에 나뉠 수 있으므로 짧은 텍스트로 비교하세요.

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- When you're done with a process that keeps running, like the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
위의 서버처럼 계속 실행되는 프로세스를 더 이상 사용하지 않을 때는 `Stop`에 유예 시간을 지정하여 중지하세요. Unix에서 `Stop`는 프로세스가 정리 작업을 수행할 수 있도록 `SIGTERM`를 보내고, 유예 시간이 끝났을 때도 프로세스가 실행 중이면 강제로 종료합니다. Windows에서 `Stop`는 프로세스를 즉시 강제로 종료합니다. `Wait`와 마찬가지로 `Stop`는 프로세스의 `*process.Result`를 반환합니다:

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2`로 설정을 다시 읽는 서버처럼 다른 시그널에 반응하는 프로그램도 있습니다. Unix에서는 `Signal`로 임의의 시그널을 보낼 수 있습니다.

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the child programs that the process started, including those spawned by a shell command. -->
Unix에서는 시그널, `Stop`, 시간 초과, 컨텍스트 종료가 프로세스에서 시작한 자식 프로그램에도 전달됩니다. 여기에는 셸 명령으로 생성된 프로그램도 포함됩니다.

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, like two import scripts. Running them one after another takes as long as both together. Instead, pass a function for each process to [`task.Run`](tasks.md#running-work-concurrently), which runs the functions at once and returns when they've all returned. Each function runs its process with the `ctx` it receives: -->
때로는 두 개의 가져오기 스크립트처럼 서로 의존하지 않는 여러 프로세스가 있을 수 있습니다. 이들을 차례로 실행하면 두 프로세스의 실행 시간을 합한 만큼 시간이 걸립니다. 대신 각 프로세스에 해당하는 함수를 [`task.Run`](tasks.md#running-work-concurrently)에 전달하면 함수들을 동시에 실행하고 모든 함수가 반환된 후에 반환합니다. 각 함수는 전달받은 `ctx`를 사용하여 자신의 프로세스를 실행합니다:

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
하나가 실패하면 `task.Run`이 다른 함수의 컨텍스트를 종료하므로 Laravel은 나머지 프로세스를 불필요하게 실행하지 않고 강제 종료합니다. 이후 `task.Run`은 실패한 프로세스의 오류를 반환합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't depend on `ffmpeg` being installed or change your Git checkout. `processtest.New` installs a fake in your test's application, which records the application's processes instead of running them. By default, every process gets an empty, successful result: -->
테스트는 `ffmpeg` 설치에 의존하거나 Git 체크아웃을 변경해서는 안 됩니다. `processtest.New`는 테스트 애플리케이션에 fake를 설치하여 실행 대신 프로세스를 기록합니다. 기본적으로 모두 빈 성공 결과를 받습니다.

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
각 테스트의 애플리케이션에는 자체 페이크가 있으므로, 병렬로 실행되는 테스트들이 페이크를 공유하는 일은 없습니다. 페이크는 테스트가 `client.Context()`로 실행하는 프로세스에도 응답합니다. 예를 들어 작업의 `Handle`를 직접 호출하는 경우가 이에 해당합니다.

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs its `Exec` and `Shell` tasks without the `process` package, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md)은 `process` 패키지를 사용하지 않고 `Exec` 및 `Shell` 작업을 실행하므로, 프로세스 페이크는 이 작업들에 적용되지 않습니다.

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line (for example, `git status` for `Run(ctx, "git", "status")`), and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
패턴과 일치하는 명령을 페이크로 처리하려면 `Respond`에 패턴을 전달하세요. 여기서 `*`는 무엇이든 일치시킵니다. 패턴은 전체 명령줄과 일치해야 하며(예를 들어 `Run(ctx, "git", "status")`의 경우 `git status`), 처음으로 일치하는 패턴이 명령에 응답합니다. 각 패턴에는 다음 세 가지 응답 중 하나를 지정합니다:

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result`는 해당 출력과 종료 코드를 명령에 제공합니다.
- `processtest.NewSequence`는 명령이 실행될 때마다 서로 다른 결과를 순서대로 제공합니다.
- `processtest.AnswerFunc`는 명령을 인수로 전달하여 사용자의 함수를 호출하고, 함수는 응답을 반환합니다.

<!-- This fake uses all three: -->
다음 fake는 세 가지를 모두 사용합니다.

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
fake 실패도 실제처럼 동작하므로 위의 `bash import.sh` 결과에서 `EnsureSuccessful`은 `*process.ExitError`를 반환합니다. 시퀀스가 소진되면 `WhenEmpty`로 마지막 응답을 지정하지 않은 한 다음 실행은 `process.ErrNotFaked`로 실패합니다. `Stdout`, `Stderr`, `Chunks`, `WaitUntil`로 출력을 읽을 때 Laravel은 fake 출력을 한 줄씩 전달합니다.

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Your code should also handle a process that never finishes or never starts. `processtest.TimedOut` makes the run fail with a `*process.TimeoutError`, whose `Result` holds the output you give `TimedOut`. `processtest.FailedToStart` makes the run fail with a `*process.StartError` that wraps the error you give it, such as `exec.ErrNotFound` for a program that isn't installed: -->
끝나지 않거나 시작하지 못하는 프로세스도 처리해야 합니다. `processtest.TimedOut`은 `TimedOut`에 준 출력을 `Result`에 담은 `*process.TimeoutError`로 실패시킵니다. `processtest.FailedToStart`는 설치되지 않은 프로그램의 `exec.ErrNotFound`처럼 지정한 오류를 감싼 `*process.StartError`로 실패시킵니다.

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
`rsync` 패턴처럼 시퀀스에서 실패 후 성공을 배치하면 재시도 코드를 테스트할 수 있습니다.

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- A process that no pattern matches gets an empty, successful result. To make sure your test fakes every process it expects, call `PreventStrayProcesses`. A process that no pattern matches then fails with `process.ErrNotFaked`, and the error names the command: -->
어떤 패턴과도 일치하지 않는 프로세스는 비어 있는 성공 결과를 받습니다. 테스트에서 예상하는 모든 프로세스를 가짜로 대체하도록 하려면 `PreventStrayProcesses`를 호출하세요. 그러면 어떤 패턴과도 일치하지 않는 프로세스는 `process.ErrNotFaked` 오류로 실패하며, 오류에 해당 명령이 명시됩니다:

```go
processes := processtest.New(client).
	Respond("git *", processtest.Result{}).
	PreventStrayProcesses()
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- Once your test has run your code, check which processes it ran. These assertions match exact command lines: -->
코드를 실행한 뒤 어떤 프로세스를 실행했는지 확인하세요. 다음 검증은 명령줄이 정확히 일치하는지 검사합니다.

```go
processes.AssertRan("git pull")
processes.AssertRanTimes("git pull", 1)
processes.AssertNotRan("git push")
processes.AssertRanInOrder("git pull", "bash import.sh")
processes.AssertNothingRan()
```

<!-- To check more than the command line (like the timeout a process ran with), use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
명령줄 외의 정보(예: 프로세스 실행 시 적용된 타임아웃)도 확인하려면 `AssertRanWhere`를 사용하세요. 이 함수는 각 `*process.Command`를 전달받으며, 하나 이상의 명령에 대해 `true`를 반환하면 검증을 통과합니다. `*process.Command`에는 프로세스의 `Program`, `Args`, 셸 명령의 `Script`, `Dir`, `Timeout`, `IdleTimeout`, 사용자가 설정한 `Env` 변수, `Input`가 담겨 있습니다. `String` 메서드는 명령줄을 반환합니다:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, like `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
명령줄에서는 `convert 'my photo.png' thumbnail.png`처럼 공백이 포함된 인수를 따옴표로 감쌉니다. 코드에서 전달한 그대로 인수를 확인하려면 `Program`와 `Args`를 비교하세요:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" &&
		slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
다른 항목을 확인할 수 있도록 `Ran()`는 실행된 모든 명령을 실행된 순서대로 반환합니다.
