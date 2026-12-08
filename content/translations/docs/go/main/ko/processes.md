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
때로는 애플리케이션이 작업의 일부를 수행하기 위해 다른 프로그램을 필요로 합니다. 예를 들어, 업로드된 동영상의 썸네일을 만들기 위해 `ffmpeg`을 실행하거나, 배포 중에 최신 코드를 가져오기 위해 `git`을 실행할 수 있습니다. Laravel의 `process` 패키지는 프로그램을 실행하고 출력과 종료 코드를 제공합니다. 실행 시간이 너무 긴 프로그램을 중지하며, 프로그램을 시작한 요청이 사라지면 해당 프로그램을 중지합니다. 테스트에서는 프로세스를 실행하는 대신 가짜 프로세스를 사용할 수 있습니다.

<!-- The package is built on `os/exec`. Every process takes a context, which carries your application's process runner. A handler passes `r`, and a job, listener, or command passes the `ctx` it received. Because each process goes through your application's runner, your tests' [fakes](#testing) can answer every process. -->
이 패키지는 `os/exec`을 기반으로 합니다. 모든 프로세스는 애플리케이션의 프로세스 실행기를 담고 있는 컨텍스트를 받습니다. 핸들러는 `r`을 전달하고, 작업, 리스너 또는 명령은 자신이 받은 `ctx`를 전달합니다. 각 프로세스가 애플리케이션의 실행기를 거치므로, 테스트의 [fakes](#testing)가 모든 프로세스에 응답할 수 있습니다.

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- To run a program and wait for it to finish, call `process.Run` with the context, the program, and its arguments. No shell runs in between, so the program receives each argument exactly as you wrote it. For example, this handler shows the commit that the server is running: -->
프로그램을 실행하고 종료될 때까지 기다리려면 컨텍스트, 프로그램 및 인수를 전달하여 `process.Run`을 호출하세요. 중간에 셸이 실행되지 않으므로 프로그램은 각 인수를 작성한 그대로 받습니다. 예를 들어, 이 핸들러는 서버에서 실행 중인 커밋을 보여 줍니다:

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
`Run`은 프로세스가 어떻게 종료되었고 무엇을 출력했는지 설명하는 `*process.Result`을 반환합니다:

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
| 필드 또는 메서드 | 담고 있는 내용 |
| --- | --- |
| `Command` | `git log -1 '--format=%h %s'`과 같은 명령줄 |
| `ExitCode` | 종료 코드 또는 프로세스가 강제로 종료된 경우 `-1` |
| `Output` | 표준 출력 |
| `ErrorOutput` | 표준 오류 |
| `Successful()` | 종료 코드가 `0`인지 여부 |
| `Failed()` | 프로세스가 다른 코드로 종료되었거나 강제 종료되었는지 여부 |
| `EnsureSuccessful()` | 프로세스가 성공하지 않은 경우 `*process.ExitError` |

<!-- `Output` and `ErrorOutput` are strings, and a Go string may hold binary data as well as text, so you may also run a program that writes an image. To save the image, convert the output with `[]byte(res.Output)`. -->
`Output`과 `ErrorOutput`은 문자열이며, Go 문자열은 텍스트뿐 아니라 바이너리 데이터도 담을 수 있으므로 이미지를 출력하는 프로그램도 실행할 수 있습니다. 이미지를 저장하려면 `[]byte(res.Output)`로 출력을 변환하세요.

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code isn't an error by itself. For example, `grep` exits with `1` when nothing matches, and your code may treat no matches as an answer. When a failure should stop your code, start with `EnsureSuccessful`. `Run` then returns a `*process.ExitError` when the process doesn't exit with `0`. For example, this command pulls the latest code and fails if `git pull` fails: -->
0이 아닌 종료 코드 자체가 오류는 아닙니다. 예를 들어, `grep`은 일치하는 항목이 없으면 `1`로 종료되며, 코드에서 일치하는 항목이 없다는 것을 하나의 답으로 처리할 수도 있습니다. 실패 시 코드를 중단해야 한다면 `EnsureSuccessful`로 시작하세요. 그러면 프로세스가 `0`로 종료되지 않을 때 `Run`이 `*process.ExitError`을 반환합니다. 예를 들어, 다음 명령은 최신 코드를 가져오고 `git pull`이 실패하면 실패합니다:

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
이미 가지고 있는 결과에 `res.EnsureSuccessful()`을 호출할 수도 있습니다. 오류 메시지에는 명령과 종료 코드가 표시되고, 그 뒤에 명령 출력의 마지막 부분이 이어지므로 로그에서 프로세스가 실패한 이유를 확인할 수 있습니다:

```text
process: `git pull` failed with exit code 1

Error output:
fatal: not a git repository (or any of the parent directories): .git
```

<!-- `Run` returns these errors: -->
`Run`은 다음 오류를 반환합니다:

<!--
| Error | When |
| --- | --- |
| `*process.StartError` | The program couldn't start, such as when it isn't installed. It wraps the error from `os/exec`, so `errors.Is(err, exec.ErrNotFound)` reports a missing program |
| `*process.ExitError` | The process failed, with `EnsureSuccessful`. Its `Result` field holds the `*process.Result` |
| `*process.TimeoutError` | The process ran past its [timeout](#timeouts) and was killed |
| An error that wraps the context's error | The context ended first, such as when the client disconnected, and the process was killed. `errors.Is(err, context.Canceled)` reports it |
-->
| 오류 | 발생 시점 |
| --- | --- |
| `*process.StartError` | 프로그램이 설치되지 않은 경우와 같이 프로그램을 시작할 수 없을 때 발생합니다. `os/exec`의 오류를 래핑하므로 `errors.Is(err, exec.ErrNotFound)`는 프로그램이 없음을 보고합니다 |
| `*process.ExitError` | 프로세스가 `EnsureSuccessful`와 함께 실패했습니다. 해당 `Result` 필드에는 `*process.Result`가 들어 있습니다 |
| `*process.TimeoutError` | 프로세스가 [timeout](#timeouts)을 초과하여 실행되다가 강제 종료됨 |
| 컨텍스트의 오류를 래핑하는 오류 | 클라이언트 연결이 끊어진 경우처럼 컨텍스트가 먼저 종료되어 프로세스가 강제 종료되었습니다. `errors.Is(err, context.Canceled)`이 이를 보고합니다 |

<!-- To handle particular failures, such as a missing program or a file the program can't read, match the error with `errors.Is` and `errors.As`: -->
프로그램이 없거나 프로그램이 파일을 읽을 수 없는 경우처럼 특정 실패를 처리하려면 `errors.Is` 및 `errors.As`로 오류를 확인하세요:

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
때로는 파이프, 리디렉션, 글로브처럼 셸에서만 제공하는 기능이 필요합니다. `Shell`는 시스템의 셸로 명령줄을 실행합니다. 이 셸은 Unix에서는 `sh -c`이고 Windows에서는 `cmd /C`입니다:

```go
res, err := process.Shell(r, "cat storage/logs/*.log | grep -c ERROR")
```

<!--
> [!WARNING]
> Never build a shell command from user input. `Shell(ctx, "convert "+name+" thumbnail.png")` lets a crafted file name run commands of its own. Pass user input to `Run` as an argument instead, where it stays one argument whatever it contains.
-->
> [!WARNING]
> 사용자 입력으로 셸 명령을 구성하지 마세요. `Shell(ctx, "convert "+name+" thumbnail.png")`는 조작된 파일 이름이 자체적으로 명령을 실행할 수 있게 합니다. 대신 사용자 입력을 `Run`에 인수로 전달하세요. 이렇게 하면 입력에 무엇이 포함되어 있든 하나의 인수로 유지됩니다.

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a process runs, such as its directory or its time limit, chain options before you call `Run`. Each option returns a new runner and leaves the runner you called it on unchanged. That means a runner with the options for one script is a template you may keep and run again. For example, this importer runs the same script for users and then for posts: -->
프로세스의 디렉터리나 시간 제한 등 실행 방식을 변경하려면 `Run`를 호출하기 전에 옵션을 연결하세요. 각 옵션은 새로운 러너를 반환하며, 해당 옵션을 호출한 러너는 변경하지 않습니다. 따라서 특정 스크립트에 맞는 옵션을 설정한 러너를 템플릿으로 보관하고 다시 실행할 수 있습니다. 예를 들어, 다음 임포터는 사용자에 대해 실행한 다음 게시물에 대해 동일한 스크립트를 실행합니다:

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
프로세스는 애플리케이션의 [base path](configuration.md)에서 시작됩니다. 빌드 스크립트가 있는 `frontend` 디렉터리 등 다른 위치에서 프로세스를 실행하려면 `Dir`에 디렉터리를 전달하세요. `Dir`는 기본 경로를 기준으로 상대 경로를 해석하며, 절대 경로를 지정할 수도 있습니다:

```go
res, err := process.Dir("frontend").Run(ctx, "npm", "run", "build")

res, err = process.Dir("/tmp/builds").Run(ctx, "git", "status")
```

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel kills a process that runs longer than 60 seconds, and `Run` returns a `*process.TimeoutError`. You may change the limit with `Timeout`, or remove it with `Timeout(0)`. You may also set `IdleTimeout`, which kills a process that goes too long without writing any output. An idle timeout catches a script that's stuck waiting on a network call, even when you allow the script to run for a long time: -->
Laravel은 60초보다 오래 실행되는 프로세스를 강제 종료하고, `Run`는 `*process.TimeoutError`를 반환합니다. `Timeout`로 제한을 변경하거나 `Timeout(0)`로 제거할 수 있습니다. 아무런 출력도 쓰지 않은 채 너무 오래 실행되는 프로세스를 강제 종료하는 `IdleTimeout`를 설정할 수도 있습니다. 유휴 시간 제한은 스크립트를 장시간 실행하도록 허용하더라도 네트워크 호출을 기다리느라 멈춰 있는 스크립트를 감지합니다:

```go
res, err := process.Timeout(10*time.Minute).
	IdleTimeout(30*time.Second).
	Run(ctx, "bash", "import.sh")
```

<!-- The error's `Result` holds what the process wrote before Laravel killed it, and the error's `Idle` field is `true` when the process hit the idle timeout. -->
오류의 `Result`에는 Laravel이 프로세스를 강제 종료하기 전에 프로세스가 쓴 출력이 담겨 있으며, 프로세스가 유휴 시간 제한에 도달하면 오류의 `Idle` 필드는 `true`입니다.

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. A script may need a variable of its own, such as the directory to import from. `Env` sets a variable, and `UnsetEnv` removes an inherited variable: -->
프로세스는 `.env` 파일의 값을 포함하여 애플리케이션의 환경을 상속합니다. 스크립트에는 가져올 데이터가 있는 디렉터리처럼 자체 변수가 필요할 수 있습니다. `Env`는 변수를 설정하고, `UnsetEnv`는 상속된 변수를 제거합니다:

```go
res, err := process.Env("IMPORT_PATH", "storage/imports").
	Env("BATCH_SIZE", "500").
	UnsetEnv("AWS_SECRET_ACCESS_KEY").
	Run(ctx, "bash", "import.sh")
```

<!-- When you run a program you don't fully trust, keep secrets such as `APP_KEY` away from the program. `WithoutInheritingEnv` gives the process only the variables you set. Most programs need a `PATH` to find the programs they call, so set `PATH` too: -->
완전히 신뢰할 수 없는 프로그램을 실행할 때는 프로그램이 `APP_KEY` 같은 비밀 정보에 접근하지 못하게 하세요. `WithoutInheritingEnv`는 설정한 변수만 프로세스에 전달합니다. 대부분의 프로그램은 호출할 프로그램을 찾기 위해 `PATH`가 필요하므로, `PATH`도 설정하세요:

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
줄 수를 세는 `wc`처럼 일부 프로그램은 표준 입력에서 입력을 읽습니다. `Input`는 텍스트를 프로세스의 표준 입력에 쓴 다음 표준 입력을 닫습니다. `Input`가 없으면 표준 입력이 비어 있으므로, 이를 읽는 프로그램은 입력을 기다리는 대신 아무 입력도 받지 않습니다:

```go
res, err := process.Input("Taylor\nAbigail\n").Run(r, "wc", "-l")
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Give `Stdout` and `Stderr` a writer, and the runner copies the process's output to the writer as the process writes it. For example, this command shows a build's output in the terminal: -->
긴 빌드나 가져오기 작업은 몇 분이 걸릴 수 있으며, [console command](console.md)에서처럼 작업이 진행되는 동안 진행 상황을 표시하고 싶을 수 있습니다. `Stdout`와 `Stderr`에 writer를 전달하면 실행기가 프로세스에서 출력을 쓰는 대로 해당 출력을 writer에 복사합니다. 예를 들어, 다음 명령은 터미널에 빌드 출력을 표시합니다:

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
writer는 파일과 같은 어떤 `io.Writer`든 사용할 수 있습니다. 쓰기가 실패해도 프로세스는 중지되지 않으며, 프로세스가 종료되면 `Run`가 쓰기 오류를 반환합니다.

<!-- When a process writes more output than you want to keep in memory, such as a database dump that you write to a file, `Quietly` leaves the output out of the `*process.Result`. The writers still receive all of the output: -->
파일에 쓰는 데이터베이스 덤프처럼 프로세스가 메모리에 보관하려는 양보다 많은 출력을 쓸 때, `Quietly`는 `*process.Result`에서 출력을 제외합니다. writer는 여전히 모든 출력을 받습니다:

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
`Run`는 프로세스가 종료될 때까지 기다립니다. 그동안 코드에서 다른 작업을 해야 한다면, `Start`는 프로세스를 시작하고 즉시 `*process.Running`를 반환합니다. 프로세스의 `*process.Result`가 필요할 때 `Wait`를 호출하세요:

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

<!-- Sometimes you want to act on each piece of a started process's output while your code keeps control, such as to record an import's progress in your database as each line arrives. `Chunks` returns an iterator over the output, which you range over. The loop ends when the process closes its output, or when the context you give `Chunks` ends: -->
각 줄이 도착할 때마다 가져오기 작업의 진행 상황을 데이터베이스에 기록하는 경우처럼, 코드가 제어권을 유지하면서 시작된 프로세스의 출력 조각마다 작업을 수행하고 싶을 때가 있습니다. `Chunks`는 출력에 대한 반복자를 반환하며, 이를 range로 순회합니다. 프로세스가 출력을 닫거나 `Chunks`에 전달한 컨텍스트가 종료되면 루프가 끝납니다:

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
`Chunks`는 프로세스가 시작된 이후 표준 출력과 표준 오류에 쓴 내용을 반환합니다. 루프를 빠져나온 뒤 `Chunks`를 다시 순회하면 두 번째 루프는 첫 번째 루프가 멈춘 지점부터 이어집니다. 청크는 프로세스가 한 번에 쓴 내용으로, 한 줄의 일부나 여러 줄을 포함할 수 있으므로 온전한 줄이 필요하면 줄바꿈을 기준으로 텍스트를 직접 나누세요.

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready, such as a server, and you need to know when the program is ready before you use it. `WaitUntil` passes each chunk of output to your function until the function returns `true`, such as for the chunk where the server says it's listening. `WaitUntil` returns `true` when a chunk matches. It returns `false` when the context ends first, or when the output ends first because the program exited before it was ready: -->
서버처럼 준비가 완료된 후에도 계속 실행되는 프로그램이 있으며, 이런 프로그램을 사용하려면 먼저 준비가 완료되었는지 알아야 합니다. `WaitUntil`는 서버가 연결을 수신 대기 중이라고 알리는 청크에서처럼 함수가 `true`를 반환할 때까지 출력의 각 청크를 함수에 전달합니다. `WaitUntil`는 청크가 조건에 맞으면 `true`를 반환합니다. 컨텍스트가 먼저 종료되거나, 프로그램이 준비되기 전에 종료되어 출력이 먼저 끝나면 `false`를 반환합니다:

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
`WaitUntil`는 [`Chunks`](#reading-output-as-it-arrives)와 동일하게 프로세스가 시작된 시점부터의 청크를 읽으므로, `WaitUntil`를 호출하기 전에 서버가 연결을 수신 대기 중이라고 알려도 조건에 맞는 것으로 처리됩니다. 청크는 프로세스가 한 번에 쓴 내용으로, 한 줄의 일부나 여러 줄을 포함할 수 있습니다. 두 청크에 걸쳐 나뉜 텍스트는 일치하지 않으므로 짧은 텍스트를 기준으로 일치 여부를 확인하세요.

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- When you're done with a process that keeps running, such as the server above, stop it with `Stop` and a grace period. On Unix, `Stop` sends the process `SIGTERM` so it can clean up, and kills the process if it's still running when the grace period ends. On Windows, `Stop` kills the process at once. Like `Wait`, `Stop` returns the process's `*process.Result`: -->
위의 서버처럼 계속 실행되는 프로세스를 더 이상 사용하지 않을 때는 `Stop`에 유예 시간을 지정하여 중지하세요. Unix에서는 `Stop`가 프로세스에 `SIGTERM`를 보내 정리 작업을 할 수 있도록 하고, 유예 시간이 끝났을 때도 프로세스가 실행 중이면 강제 종료합니다. Windows에서는 `Stop`가 프로세스를 즉시 강제 종료합니다. `Wait`와 마찬가지로 `Stop`는 프로세스의 `*process.Result`를 반환합니다:

```go
res, err := server.Stop(10 * time.Second)
```

<!-- Some programs react to other signals, such as a server that reloads its configuration on `SIGUSR2`. On Unix, `Signal` sends any signal to the process: -->
`SIGUSR2`를 받으면 설정을 다시 불러오는 서버처럼 다른 시그널에 반응하는 프로그램도 있습니다. Unix에서는 `Signal`로 프로세스에 임의의 시그널을 보낼 수 있습니다:

```go
err := server.Signal(syscall.SIGUSR2)
```

<!-- On Unix, signals, `Stop`, timeouts, and the end of the context also reach the programs that the process started, such as the programs that a shell command runs. -->
Unix에서는 시그널, `Stop`, 타임아웃, 컨텍스트 종료가 셸 명령이 실행하는 프로그램처럼 해당 프로세스가 시작한 프로그램에도 전달됩니다.

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Sometimes you have several processes that don't depend on each other, such as two import scripts. The runner is safe to use from several goroutines, so run each process in its own goroutine and wait for all of them: -->
때로는 두 개의 가져오기 스크립트처럼 서로 의존하지 않는 여러 프로세스가 있을 수 있습니다. 실행기는 여러 고루틴에서 안전하게 사용할 수 있으므로 각 프로세스를 별도의 고루틴에서 실행하고 모두 완료될 때까지 기다리세요:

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
하나가 실패했을 때 다른 프로세스를 중지하고 싶다면, 프로세스가 오류를 반환할 때 취소하는 컨텍스트로 프로세스들을 실행하세요.

<a name="logging"></a>
<!-- ## Logging -->
## Logging

<!-- Each process logs a `debug` line once it finishes. The line shows the program, `exit_code`, and `duration_ms`, and leaves out the arguments, where passwords and tokens often appear. To see these lines, set `LOG_LEVEL=debug`. -->
각 프로세스는 완료되면 `debug` 로그 한 줄을 기록합니다. 이 줄에는 프로그램, `exit_code`, `duration_ms`가 표시되며, 비밀번호와 토큰이 자주 포함되는 인수는 제외됩니다. 이 로그를 보려면 `LOG_LEVEL=debug`를 설정하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't depend on `ffmpeg` being installed or change your Git checkout. `processtest.New` installs a fake in your test's application, which records the application's processes instead of running them. By default, every process gets an empty, successful result: -->
테스트는 `ffmpeg`의 설치 여부에 의존하거나 Git 체크아웃을 변경해서는 안 됩니다. `processtest.New`는 테스트의 애플리케이션에 페이크를 설치하여 애플리케이션의 프로세스를 실행하는 대신 기록합니다. 기본적으로 모든 프로세스는 내용이 비어 있는 성공 결과를 받습니다:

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
각 테스트의 애플리케이션에는 자체 페이크가 있으므로 병렬로 실행되는 테스트가 페이크를 공유하는 일은 없습니다. 페이크는 작업의 `Handle`나 직접 작성한 함수를 호출하는 등 테스트 자체에서 `client.Context()`를 사용하여 실행하는 프로세스에도 응답합니다.

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs its `Exec` and `Shell` tasks without the `process` package, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md)는 `process` 패키지 없이 `Exec` 및 `Shell` 작업을 실행하므로 프로세스 페이크는 이러한 작업에 적용되지 않습니다.

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- To fake the commands that match a pattern, pass the pattern to `Respond`, where `*` matches anything. A pattern matches the whole command line, such as `git status` for `Run(ctx, "git", "status")`, and the first pattern that matches answers the command. Each pattern takes one of three answers: -->
패턴과 일치하는 명령을 페이크로 처리하려면 `Respond`에 패턴을 전달하세요. 여기서 `*`는 무엇이든 일치합니다. 패턴은 `Run(ctx, "git", "status")`에 대한 `git status`처럼 전체 명령줄과 일치하며, 처음으로 일치하는 패턴이 명령에 응답합니다. 각 패턴에는 다음 세 가지 응답 중 하나를 지정할 수 있습니다:

<!--
- A `processtest.Result` gives the command that output and exit code.
- `processtest.NewSequence` gives a different result each time the command runs, in turn.
- `processtest.AnswerFunc` calls your function with the command, and the function returns the answer.
-->
- `processtest.Result`는 명령에 해당 출력과 종료 코드를 제공합니다.
- `processtest.NewSequence`는 명령이 실행될 때마다 순서대로 다른 결과를 제공합니다.
- `processtest.AnswerFunc`는 명령을 전달하여 사용자의 함수를 호출하고, 이 함수가 응답을 반환합니다.

<!-- This fake uses all three: -->
이 페이크는 세 가지를 모두 사용합니다:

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
페이크로 처리한 실패는 실제 실패처럼 동작합니다. 페이크 결과의 `Failed()`는 `true`이며, `EnsureSuccessful`는 `*process.ExitError`를 반환합니다. 시퀀스가 소진되면 `WhenEmpty`로 시퀀스에 응답을 지정하지 않는 한 다음 실행은 `process.ErrNotFaked`로 실패합니다. 페이크 출력은 `Stdout` 및 `Stderr` 라이터, `Chunks`, `WaitUntil`에 한 번에 한 줄씩 전달되므로 테스트는 매번 동일한 청크를 받습니다.

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Your code should also handle a process that never finishes or never starts. `processtest.TimedOut` makes the run fail with a `*process.TimeoutError`, whose `Result` holds the output you give `TimedOut`. `processtest.FailedToStart` makes the run fail with a `*process.StartError` that wraps the error you give it, such as `exec.ErrNotFound` for a program that isn't installed: -->
코드는 끝나지 않거나 시작되지 않는 프로세스도 처리해야 합니다. `processtest.TimedOut`는 실행이 `*process.TimeoutError` 오류로 실패하게 하며, 이 오류의 `Result`에는 `TimedOut`에 전달한 출력이 담깁니다. `processtest.FailedToStart`는 전달한 오류를 감싸는 `*process.StartError` 오류로 실행이 실패하게 합니다. 예를 들어 설치되지 않은 프로그램의 경우 `exec.ErrNotFound`를 전달할 수 있습니다:

```go
processes := processtest.New(client).
	Respond("ffmpeg *", processtest.TimedOut(processtest.Result{Output: "frame=120\n"})).
	Respond("convert *", processtest.FailedToStart(exec.ErrNotFound)).
	Respond("rsync *", processtest.NewSequence(processtest.TimedOut(processtest.Result{}), processtest.Result{}))
```

<!-- To test code that retries, put the failure in a sequence before a success, as the `rsync` pattern above does. -->
재시도하는 코드를 테스트하려면 위의 `rsync` 패턴처럼 시퀀스에서 성공 앞에 실패를 배치하세요.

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
테스트에서 코드를 실행한 후 어떤 프로세스가 실행되었는지 확인하세요. 다음 어설션은 명령줄이 정확히 일치하는지 확인합니다:

```go
processes.AssertRan("git pull")
processes.AssertRanTimes("git pull", 1)
processes.AssertNotRan("git push")
processes.AssertRanInOrder("git pull", "bash import.sh")
processes.AssertNothingRan()
```

<!-- To check more than the command line, such as the timeout a process ran with, use `AssertRanWhere`. Its function receives each `*process.Command`, and the assertion passes when the function returns `true` for at least one command. A `*process.Command` holds the process's `Program`, `Args`, `Script` for a shell command, `Dir`, `Timeout`, `IdleTimeout`, the `Env` variables you set, and `Input`. Its `String` method returns the command line: -->
프로세스 실행 시 적용된 타임아웃처럼 명령줄 이외의 항목을 확인하려면 `AssertRanWhere`를 사용하세요. 여기에 전달한 함수는 각 `*process.Command`를 받으며, 하나 이상의 명령에 대해 함수가 `true`를 반환하면 어설션이 통과합니다. `*process.Command`에는 프로세스의 `Program`, `Args`, 셸 명령의 경우 `Script`, `Dir`, `Timeout`, `IdleTimeout`, 설정한 `Env` 변수, 그리고 `Input`가 담깁니다. `String` 메서드는 명령줄을 반환합니다:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.String() == "bash import.sh" && cmd.Timeout == 5*time.Minute
})
```

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `Program` and `Args`: -->
명령줄에서는 `convert 'my photo.png' thumbnail.png`처럼 공백이 포함된 인수를 따옴표로 묶습니다. 코드에서 전달한 그대로 인수를 확인하려면 `Program`와 `Args`를 비교하세요:

```go
processes.AssertRanWhere(func(cmd *process.Command) bool {
	return cmd.Program == "convert" && slices.Equal(cmd.Args, []string{"my photo.png", "thumbnail.png"})
})
```

<!-- For other checks, `Ran()` returns every command that ran, in the order they ran. -->
다른 항목을 확인할 수 있도록 `Ran()`는 실행된 모든 명령을 실행된 순서대로 반환합니다.
