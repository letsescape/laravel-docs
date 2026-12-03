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
Laravel의 `process` 패키지는 동영상 썸네일용 `ffmpeg`나 배포 중 `git` 같은 외부 프로그램을 실행하고 출력과 종료 코드를 제공합니다. 제한 시간을 초과하거나 요청이 끝나면 프로그램을 중지하며, 테스트에서는 fake로 대체하여 호스트에 설치된 바이너리에 의존하지 않게 합니다.

<!-- Every process takes a context, which carries your application. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process runs through your application, your tests' [fakes](#testing) can answer every one of them. -->
모든 프로세스는 애플리케이션을 담은 컨텍스트를 받습니다. 핸들러는 `r`을, 잡·리스너·명령어는 받은 `ctx`를 전달합니다. 모두 애플리케이션을 통해 실행되므로 테스트의 [fakes](#testing)가 모든 프로세스에 응답할 수 있습니다.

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
`Run`은 종료 방식과 출력을 설명하는 `*process.Result`를 반환합니다.

| 필드 또는 메서드 | 내용 |
| --- | --- |
| `Command` | `git log -1 '--format=%h %s'` 같은 명령줄 |
| `ExitCode` | 종료 코드. 강제 종료 시 `-1` |
| `Output` | 표준 출력 |
| `ErrorOutput` | 표준 오류 |
| `Successful()` | 종료 코드가 `0`인지 여부 |
| `Failed()` | 다른 코드로 종료되거나 강제 종료됐는지 여부 |
| `EnsureSuccessful()` | 성공하지 않았다면 `*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text. For a program that writes an image, convert the output with `[]byte(res.Output)`. -->
`Output`과 `ErrorOutput`은 문자열이며 Go 문자열에는 텍스트뿐 아니라 바이너리도 담을 수 있습니다. 이미지를 출력하는 프로그램은 `[]byte(res.Output)`으로 변환하세요.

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
`Run`은 다음 오류를 반환합니다.

| 오류 | 발생 조건 |
| --- | --- |
| `*process.StartError` | 미설치 등으로 프로그램을 시작하지 못함. `errors.Is(err, exec.ErrNotFound)`로 프로그램이 없음을 확인 |
| `*process.ExitError` | `EnsureSuccessful`을 사용했고 프로세스가 실패함. `Result` 필드에 `*process.Result` 보관 |
| `*process.TimeoutError` | [timeout](#timeouts)을 초과해 강제 종료됨 |
| 컨텍스트 오류를 감싼 오류 | 클라이언트 연결 종료 등 컨텍스트가 먼저 끝나 강제 종료됨. `errors.Is(err, context.Canceled)`로 확인 |

<!-- To handle particular failures, such as a missing program or an image the program can't read, match the error with `errors.Is` and `errors.As`: -->
프로그램 부재나 읽을 수 없는 이미지 같은 특정 실패는 `errors.Is`와 `errors.As`로 오류를 검사해 처리하세요.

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

> [!WARNING]
> 사용자 입력으로 셸 명령어를 구성하지 마세요. `Shell(ctx, "convert "+name+" thumbnail.png")`에서는 조작된 파일명이 임의 명령어를 실행할 수 있습니다. 대신 `Run`의 인수로 전달하면 내용에 관계없이 하나의 인수로 유지됩니다.

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs, such as its working directory, its time limit, its environment variables, or its standard input, chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged, so you may keep a runner as a template and run it again. For example, this importer runs the same script for users and then for posts: -->
작업 디렉터리, 제한 시간, 환경 변수, 표준 입력 같은 실행 방식을 바꾸려면 `Run` 전에 옵션을 연결하세요. 각 옵션은 새 실행기를 반환하고 원래 실행기는 변경하지 않으므로 템플릿으로 보관해 재사용할 수 있습니다. 다음 가져오기 코드는 같은 스크립트를 사용자와 게시물에 차례로 실행합니다.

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
프로세스는 애플리케이션의 [base path](configuration.md#the-base-path)에서 시작합니다. 빌드 스크립트가 있는 `frontend` 같은 다른 위치에서 실행하려면 `Dir`에 디렉터리를 전달하세요. `Dir`은 상대 경로를 기본 경로 기준으로 해석하며 절대 경로도 받습니다.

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

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, such as the directory to import from. `Env` sets a variable, replacing an inherited variable with the same name, and `UnsetEnv` removes an inherited variable: -->
프로세스는 `.env` 값을 포함해 애플리케이션 환경을 상속합니다. 가져올 디렉터리처럼 스크립트 고유의 변수가 필요할 수 있습니다. `Env`는 같은 이름의 상속 변수를 덮어써 설정하고, `UnsetEnv`는 상속 변수를 제거합니다.

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets such as `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
완전히 신뢰하지 않는 프로그램에는 `APP_KEY` 같은 비밀값을 전달하지 마세요. `WithoutInheritingEnv`는 직접 지정한 변수만 제공합니다. 대부분의 프로그램은 호출할 프로그램을 찾을 `PATH`가 필요하므로 `PATH`도 설정하세요.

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
줄 수를 세는 `wc`처럼 일부 프로그램은 표준 입력을 읽습니다. `Input`은 텍스트를 표준 입력에 쓰고 닫습니다. `Input`이 없으면 표준 입력이 비어 있어 입력을 기다리지 않고 빈 입력을 받습니다.

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
긴 빌드나 가져오기는 수분이 걸릴 수 있어 [console command](console.md) 등에서 진행 상황을 보여주고 싶을 수 있습니다. `Stdout`과 `Stderr`에 writer를 지정하면 출력할 때마다 복사합니다. 다음 명령어는 빌드 출력을 터미널에 표시합니다.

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
writer에는 파일 등 모든 `io.Writer`를 사용할 수 있습니다. 쓰기가 실패해도 프로세스는 중지되지 않으며 종료 후 `Run`이 쓰기 오류를 반환합니다.

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
파일로 쓰는 데이터베이스 덤프처럼 메모리에 보관하기에 출력이 많다면 `Quietly`로 `*process.Result`에서 출력을 제외하세요. writer에는 모든 출력이 전달됩니다.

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
`Start`에 전달한 컨텍스트가 끝나면 프로세스도 중지되므로 핸들러에서 시작한 프로세스는 요청 종료 시 중지됩니다. `PID`는 운영체제 프로세스 ID를 반환하고, `Done`은 종료 시 Laravel이 닫는 채널을 반환하여 `select`로 기다릴 수 있게 합니다. [shell command](#shell-commands)를 시작하려면 `StartShell`을 사용하세요.

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, such as to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
출력 행마다 데이터베이스에 가져오기 진행 상황을 기록하는 경우처럼 제어권을 유지하며 시작한 프로세스의 출력을 처리하고 싶을 수 있습니다. `Chunks`는 range로 반복할 출력 이터레이터를 반환합니다. 프로세스가 출력을 닫거나 `Chunks`에 전달한 컨텍스트가 끝나면 반복문이 끝납니다.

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

<!-- Some programs keep running once they're ready, such as a server, and you need to know when the server is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, such as for the chunk where the server says it's listening. `WaitUntil` returns `true` when a chunk matches, and `false` when the context ends first or the program exits before it's ready: -->
서버처럼 준비 후 계속 실행되는 프로그램은 사용 전에 준비 완료를 알아야 합니다. `WaitUntil`은 수신 중이라는 출력처럼 함수가 `true`를 반환할 때까지 각 청크를 전달합니다. `WaitUntil`은 일치하는 청크가 있으면 `true`, 준비 전에 컨텍스트가 끝나거나 프로그램이 종료되면 `false`를 반환합니다.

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

<!-- When you're done with a process that keeps running, such as the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
위 서버처럼 계속 실행되는 프로세스를 다 사용했다면 유예 시간과 함께 `Stop`을 호출하세요. Unix의 `Stop`은 정리할 수 있도록 `SIGTERM`을 보내고 유예 시간 후에도 실행 중이면 강제 종료합니다. Windows의 `Stop`은 즉시 강제 종료합니다. `Wait`처럼 `Stop`도 `*process.Result`를 반환합니다.

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2`로 설정을 다시 읽는 서버처럼 다른 시그널에 반응하는 프로그램도 있습니다. Unix에서는 `Signal`로 임의의 시그널을 보낼 수 있습니다.

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the programs that the process started, such as the programs that a shell command runs. -->
Unix에서는 시그널, `Stop`, 시간 제한, 컨텍스트 종료가 셸 명령어의 자식 프로그램처럼 해당 프로세스가 시작한 프로그램에도 전달됩니다.

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, such as two import scripts. Running them one after another takes as long as both together. Instead, pass a function for each process to [`task.Run`](tasks.md#running-work-concurrently), which runs the functions at once and returns when they've all returned. Each function runs its process with the `ctx` it receives: -->
가져오기 스크립트 두 개처럼 서로 의존하지 않는 프로세스가 있을 수 있습니다. 순차 실행하면 두 실행 시간의 합만큼 걸립니다. 각 프로세스의 함수를 [`task.Run`](tasks.md#running-work-concurrently)에 전달하면 동시에 실행하고 모두 반환할 때까지 기다립니다. 각 함수는 받은 `ctx`로 프로세스를 실행합니다.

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

<!-- Each test's application gets its own fake, so tests that run in parallel never share one. The fake also answers processes that your test runs with `client.Context()`, such as when it calls a job's `Handle` directly. -->
테스트 애플리케이션마다 독립된 fake가 있으므로 병렬 테스트에서도 공유되지 않습니다. 잡의 `Handle`을 직접 부를 때처럼 `client.Context()`로 실행하는 프로세스에도 응답합니다.

> [!NOTE]
> [scheduler](scheduling.md)는 `process` 패키지 없이 `Exec`와 `Shell` 태스크를 실행하므로 프로세스 fake가 적용되지 않습니다.

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line, such as `git status` for `Run(ctx, "git", "status")`, and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
패턴에 맞는 명령어를 fake로 처리하려면 `Respond`에 패턴을 전달하세요. `*`는 모든 것과 일치합니다. `Run(ctx, "git", "status")`에 대한 `git status`처럼 전체 명령줄을 비교하며 처음 일치한 패턴이 응답합니다. 패턴마다 다음 세 응답 중 하나를 받습니다.

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result`는 지정한 출력과 종료 코드를 제공합니다.
- `processtest.NewSequence`는 실행할 때마다 순서대로 다른 결과를 제공합니다.
- `processtest.AnswerFunc`는 명령어를 함수에 전달하고 함수가 응답을 반환합니다.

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
일치하는 패턴이 없으면 빈 성공 결과를 받습니다. 테스트가 예상하는 모든 프로세스를 fake로 처리하게 하려면 `PreventStrayProcesses`를 호출하세요. 그러면 패턴이 없는 프로세스는 명령어가 포함된 `process.ErrNotFaked` 오류로 실패합니다.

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

<!-- To check more than the command line, such as the timeout a process ran with, use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
제한 시간처럼 명령줄 이외도 확인하려면 `AssertRanWhere`를 사용하세요. 함수가 각 `*process.Command`를 받아 하나 이상에서 `true`를 반환하면 통과합니다. `*process.Command`에는 `Program`, `Args`, 셸 명령어의 `Script`, `Dir`, `Timeout`, `IdleTimeout`, 지정한 `Env`, `Input`이 있습니다. `String` 메서드는 명령줄을 반환합니다.

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
명령줄은 `convert 'my photo.png' thumbnail.png`처럼 공백이 있는 인수를 인용합니다. 코드에서 전달한 그대로 확인하려면 `Program`과 `Args`를 비교하세요.

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" &&
		slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
다른 검사는 `Ran()`으로 실행한 모든 명령어를 실행 순서대로 가져올 수 있습니다.
