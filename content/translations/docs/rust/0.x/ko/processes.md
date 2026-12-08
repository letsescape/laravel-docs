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
Laravel의 `laravel::process` 모듈은 애플리케이션에서 외부 프로세스(예: `ffmpeg` 또는 `git`)를 호출할 수 있는 표현력 있는 API를 제공합니다. stdout, stderr, 종료 코드를 캡처하고, 시간 제한을 적용하며, 호출한 요청이 취소되면 자식 프로세스를 종료합니다. 또한 테스트에서 외부 명령을 가짜로 대체할 수 있어 테스트 스위트가 설치된 바이너리에 전혀 의존하지 않습니다.

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- Use `process::run` to execute a command and wait for it to finish. Pass arguments as an array so each item is passed directly to the program without invoking a shell: -->
`process::run`을 사용하면 명령어를 실행하고 완료될 때까지 기다립니다. 쉘을 호출하지 않고 각 항목을 프로그램에 직접 전달하도록 인수를 배열로 전달하세요.

```rust
use laravel::process;

pub async fn show() -> laravel::Result<String> {
    let result = process::run(["git", "log", "-1", "--format=%h %s"]).await?;

    Ok(result.output().into_owned())
}
```

<!-- Inspect the returned `ProcessResult` with these methods: -->
반환된 `ProcessResult`는 다음 메서드로 확인할 수 있습니다.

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
이미지와 같은 바이너리 데이터를 출력하는 프로그램의 경우, `output_bytes()`과 `error_output_bytes()`로 원시 바이트를 읽으세요.

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code returns `Ok(result)` rather than an error. Some commands use non-zero exit codes during normal operation, such as `grep` returning `1` when no lines match. When a non-zero exit code should be treated as a failure, chain `ensure_successful()` to convert it into a `ProcessFailed` error: -->
종료 코드가 0이 아니어도 오류 대신 `Ok(result)`를 반환합니다. 일치하는 행이 없을 때 `grep`이 `1`을 반환하는 것처럼 정상 작동 중에 0이 아닌 종료 코드를 사용하는 명령어도 있습니다. 0이 아닌 종료 코드를 실패로 처리해야 한다면 `ensure_successful()`을 연결해 `ProcessFailed` 오류로 변환하세요.

```rust
use laravel::process;

let result = process::run(["git", "pull"]).await?.ensure_successful()?;
```

<!-- `ProcessFailed` includes the command, exit code, and trailing output in its message so failures are clear in logs. Returning it from a handler produces a `500` response; inspect it directly with `error.is::<ProcessFailed>()`. -->
`ProcessFailed`는 로그에서 실패 원인을 명확히 알 수 있도록 메시지에 명령, 종료 코드, 출력의 마지막 부분을 포함합니다. 핸들러에서 이를 반환하면 `500` 응답이 생성됩니다. `error.is::<ProcessFailed>()`로 직접 확인하세요.

<!-- `run` itself returns an error when the binary cannot be started (for example, an `io::Error` with `ErrorKind::NotFound` when the program is not installed) or when the process [times out](#timeouts) (`ProcessTimedOut`). You can inspect the returned `laravel::Error` with `downcast_ref` to handle specific failures: -->
`run` 자체는 바이너리를 시작할 수 없을 때(예를 들어, 프로그램이 설치되어 있지 않아 `ErrorKind::NotFound`를 포함한 `io::Error`가 발생할 때) 또는 프로세스가 [times out](#timeouts)일 때(`ProcessTimedOut`) 오류를 반환합니다. 특정 실패를 처리하려면 반환된 `laravel::Error`를 `downcast_ref`로 확인할 수 있습니다:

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
파이프, 리디렉션, 글로브와 같은 셸 기능이 필요할 때는 `Process::shell`를 사용하세요(Unix에서는 `sh -c`, Windows에서는 `cmd /C`):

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
> 신뢰할 수 없는 입력을 셸 명령에 절대 보간하지 마세요. `Process::shell(format!("convert {name} thumbnail.png"))`는 명령 주입을 허용합니다. 대신 사용자 입력을 `Process::new`에 별도의 인수로 전달하세요. 이렇게 전달된 입력은 셸에서 절대 해석되지 않습니다.

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- Construct a `Process` builder to customize working directory, timeouts, environment variables, or standard input before calling `run`: -->
`run` 호출 전에 작업 디렉터리, 시간 제한, 환경 변수, 표준 입력을 지정하려면 `Process` 빌더를 구성하세요.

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
기본적으로 프로세스는 애플리케이션의 [base path](configuration.md#the-base-path)에서 실행됩니다. 다른 작업 디렉터리에서 실행하려면 `path`를 호출하세요. 예를 들어 `"frontend"`를 전달하면 애플리케이션 기본 경로의 `frontend` 디렉터리에서 실행됩니다. 절대 경로를 전달해 애플리케이션 밖의 디렉터리에서 실행할 수도 있습니다.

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
Laravel은 기본적으로 60초 후에 프로세스를 종료하고 `ProcessTimedOut`을 반환합니다. `timeout`으로 제한 시간을 조정하고 `forever()`로 해제할 수 있습니다. 일정 시간 출력이 없는 프로세스를 중지하려면 `idle_timeout`을 설정하세요.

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
`ProcessTimedOut`에서 `error.result()`는 종료 전에 캡처한 출력을 제공하며, `error.is_idle()`은 유휴 시간 제한이 원인인지 알려줍니다.

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including variables loaded from `.env`. Use `env` or `envs` to set variables, and `remove_env` to strip an inherited variable from the child process. Any variable passed to `env` or `envs` overwrites an existing or inherited variable with the same name: -->
프로세스는 `.env`에서 불러온 변수를 포함해 애플리케이션 환경을 상속합니다. `env`나 `envs`로 변수를 설정하고 `remove_env`로 자식 프로세스에서 상속한 변수를 제거하세요. `env`나 `envs`에 전달한 변수는 이름이 같은 기존 변수나 상속한 변수를 덮어씁니다.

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
신뢰할 수 없는 프로그램을 호출할 때는 `without_inheriting_env()`를 호출하고 프로그램에 필요한 변수만 전달해 `APP_KEY` 같은 비밀 정보가 유출되지 않도록 하세요. 일반적으로 `PATH`도 필요합니다.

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
`input`으로 표준 입력을 전달하면 바이트를 쓴 뒤 stdin을 닫습니다. `input`을 지정하지 않으면 stdin을 즉시 닫으므로 프로그램이 입력을 기다리며 멈추지 않습니다.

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
오래 실행되는 빌드나 가져오기 작업의 경우(예: [console command](console.md) 내부에서), `on_output`에 콜백을 전달하면 stdout과 stderr 청크를 도착하는 대로 받을 수 있습니다:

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
각 청크는 운영체제가 한 번에 전달한 바이트를 담으며, 행의 일부나 여러 행을 포함할 수 있습니다. 행 단위 처리가 필요하면 직접 버퍼링하고 줄바꿈으로 나누세요.

<!-- If a process writes large volumes of output that you do not want buffered in memory, chain `.quietly()`. `on_output` still receives every chunk while the final `ProcessResult` omits buffered output: -->
프로세스 출력이 많아 메모리에 보관하고 싶지 않으면 `.quietly()`를 연결하세요. `on_output`은 계속 모든 청크를 받지만 최종 `ProcessResult`에는 버퍼링한 출력이 포함되지 않습니다.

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
다른 작업을 하는 동안 프로세스를 비동기로 실행하려면 `start()`를 호출해 `RunningProcess` 핸들을 얻고, `ProcessResult`가 필요할 때 `wait()`를 기다리세요.

```rust
use laravel::process::Process;

let import = Process::new(["bash", "import.sh"]).forever().start()?;

// Perform other work while the import runs...

let result = import.wait().await?.ensure_successful()?;
```

<!-- Call `id()` to inspect the OS process ID and `running()` to check whether the process is still active. -->
`id()`로 운영체제 프로세스 ID를 확인하고 `running()`으로 프로세스가 계속 실행 중인지 확인하세요.

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- Call `chunks()` on a `RunningProcess` to consume its output as an async stream so you can `await` operations on each chunk as it arrives: -->
`RunningProcess`에서 `chunks()`를 호출하면 출력을 비동기 스트림으로 소비할 수 있으므로 청크가 도착할 때마다 처리 작업을 `await`할 수 있습니다.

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
`chunks()`는 프로세스당 한 번만 호출할 수 있습니다. 스트리밍 중 취소나 다른 이벤트에 반응하려면 [`task::select!`](tasks.md#concurrent-operations) 안에서 스트림을 폴링하세요.

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- For background daemons or servers that keep running after startup, use `wait_until` to read output chunks until a predicate matches. It returns `true` when matched, or `false` if the process exited first: -->
시작 후 계속 실행되는 백그라운드 데몬이나 서버에서는 `wait_until`로 조건에 맞는 출력 청크가 나올 때까지 읽을 수 있습니다. 일치하면 `true`, 그 전에 프로세스가 종료되면 `false`를 반환합니다.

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
긴 문자열은 두 출력 청크로 나뉠 수 있으므로 일치시킬 패턴은 짧게 유지하세요.

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- Stop a running process gracefully with `stop(grace_period)`. On Unix, Laravel sends `Signal::Terminate` and force-kills the process if it has not exited when the grace period elapses; on Windows, it terminates the process immediately. Like `wait`, `stop` returns a `ProcessResult`: -->
실행 중인 프로세스는 `stop(grace_period)`로 정상 종료할 수 있습니다. Unix에서는 Laravel이 `Signal::Terminate`를 보내고 유예 시간이 지나도 종료하지 않으면 강제 종료합니다. Windows에서는 즉시 종료합니다. `wait`와 마찬가지로 `stop`은 `ProcessResult`를 반환합니다.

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
Unix에서는 `signal`로 임의의 [`Signal`](console.md#handling-signals)을 보낼 수 있습니다.

```rust
use laravel::console::Signal;

server.signal(Signal::User2)?;
```

<!-- Dropping a `RunningProcess` or cancelling an in-flight `run`, `wait`, or `stop` future (for example, when an HTTP client disconnects) automatically terminates the child process and, on Unix, its spawned process group. -->
`RunningProcess`를 해제하거나 실행 중인 `run`, `wait`, `stop` future를 취소하면 자식 프로세스가 자동 종료되며, Unix에서는 해당 프로세스가 생성한 프로세스 그룹도 종료됩니다. 예를 들어 HTTP 클라이언트의 연결이 끊겼을 때 이런 취소가 발생할 수 있습니다.

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- Run multiple processes concurrently with [`task::try_join!`](tasks.md#concurrent-operations). If any process fails to start or times out, `try_join!` returns that error and terminates the others: -->
[`task::try_join!`](tasks.md#concurrent-operations)으로 여러 프로세스를 동시에 실행하세요. 하나라도 시작에 실패하거나 시간 초과가 발생하면 `try_join!`은 해당 오류를 반환하고 나머지를 종료합니다.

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
테스트에서 `process::fake()`를 호출하면 외부 명령어를 실행하지 않고 기록합니다. 기본적으로 모든 가짜 프로세스는 빈 출력으로 성공합니다.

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
애플리케이션을 테스트하는 동안 반환된 가짜 핸들을 유지하세요. 핸들을 해제하면 실제 프로세스 실행으로 돌아갑니다.

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- Use `.with(pattern, result)` to fake commands matching a wildcard pattern (`*` matches any text) in registration order. Pass a string, a `process::result()`, a `process::sequence`, or a closure receiving `&Invocation`: -->
`.with(pattern, result)`를 사용하면 등록 순서에 따라 와일드카드 패턴에 맞는 명령어를 가짜로 처리합니다. `*`는 모든 텍스트와 일치합니다. 문자열, `process::result()`, `process::sequence`, 또는 `&Invocation`을 받는 클로저를 전달하세요.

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
`process::sequence`의 결과를 모두 사용하면 이후에 일치하는 명령어는 오류를 반환합니다. 코드가 `on_output`이나 `chunks`로 출력을 스트리밍하면 Laravel은 가짜 출력을 한 번에 한 줄씩 전달합니다.

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- Simulate timeouts with `timed_out()`, which fails with `ProcessTimedOut`, or startup failures with `failed_to_start(kind)`, which fails with an `io::Error`: -->
`timed_out()`은 `ProcessTimedOut`으로 실패하게 해 시간 초과를 재현하고, `failed_to_start(kind)`는 `io::Error`로 실패하게 해 시작 실패를 재현합니다.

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
`process::sequence`에서 실패와 성공을 함께 지정하면 재시도 로직을 테스트할 수 있습니다.

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- Call `prevent_stray_processes` to fail any command that does not match an explicit `.with(..)` pattern: -->
명시적인 `.with(..)` 패턴과 일치하지 않는 명령어를 모두 실패시키려면 `prevent_stray_processes`를 호출하세요.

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
프로세스 가짜가 활성화된 동안 Laravel은 애플리케이션이 호출한 모든 명령어를 기록하므로 어떤 프로세스가 몇 번, 어떤 순서로 실행됐는지 검증할 수 있습니다. `process::fake()`가 반환한 핸들에 어설션을 직접 연결할 수 있으며, 명령어 패턴이나 사용자 정의 검사용 클로저를 전달합니다.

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
`Invocation`는 `command`, `program`, `arguments`, `path`, `timeout`, `env`, `input`를 제공합니다. 명령 문자열에서는 공백이 포함된 인수(예: `convert 'my photo.png' thumbnail.png`)를 따옴표로 감싸므로, 정확한 인수 목록을 확인할 때는 `program()`와 `arguments()`를 직접 비교하세요:

```rust
processes.assert_ran_where(|process| {
    process.program() == "convert"
        && process.arguments() == ["my photo.png", "thumbnail.png"]
});
```
