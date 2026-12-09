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
애플리케이션에서 작업의 일부를 처리하기 위해 다른 프로그램이 필요할 때가 있습니다. 예를 들어 업로드된 동영상의 썸네일을 만드는 데 `ffmpeg`을 사용하거나, 배포 중 최신 코드를 가져오는 데 `git`를 사용할 수 있습니다. `laravel::process` 모듈은 프로그램을 실행하고 출력과 종료 코드를 제공합니다. 실행 시간이 너무 긴 프로그램을 중지하며, 프로그램을 시작한 요청이 사라지면 해당 프로그램도 중지합니다. 테스트에서는 프로세스를 실제로 실행하는 대신 가짜 프로세스를 사용할 수 있습니다.

<a name="running-processes"></a>
<!-- ## Running processes -->
## Running processes

<!-- `process::run` runs a command and waits for it to finish. A command is a list of arguments, and the program receives each one exactly as you wrote it, with no shell in between. This handler shows the commit that the server is running: -->
`process::run`은 명령을 실행하고 완료될 때까지 기다립니다. 명령은 인수 목록이며, 중간에 셸을 거치지 않고 각 인수가 작성한 그대로 프로그램에 전달됩니다. 이 핸들러는 서버에서 실행 중인 커밋을 보여 줍니다:

```rust
use laravel::process;

pub async fn show() -> laravel::Result<String> {
    let result = process::run(["git", "log", "-1", "--format=%h %s"]).await?;

    Ok(result.output().into_owned())
}
```

<!-- The result describes what happened: -->
결과는 어떤 일이 일어났는지 설명합니다:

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
프로그램이 이미지와 같은 바이너리 데이터를 출력할 때는 `output_bytes()`과 `error_output_bytes()`로 읽으세요.

<a name="failed-processes"></a>
<!-- ### Failed processes -->
### Failed processes

<!-- A non-zero exit code is a result, not an error. `grep` exits with `1` when nothing matches, for example, and your code may treat that as an answer. When a failure should stop your code, chain `ensure_successful`. It returns the result when the process succeeded, and a `ProcessFailed` error when it didn't: -->
0이 아닌 종료 코드는 오류가 아니라 결과입니다. 예를 들어 `grep`는 일치하는 항목이 없으면 `1`로 종료하며, 코드에서 이를 답으로 취급할 수 있습니다. 실패 시 코드 실행을 중단해야 한다면 `ensure_successful`를 체이닝하세요. 프로세스가 성공하면 결과를 반환하고, 성공하지 못하면 `ProcessFailed` 오류를 반환합니다:

```rust
use laravel::process;

let result = process::run(["git", "pull"]).await?.ensure_successful()?;
```

<!-- The error's message names the command and its exit code, followed by the end of its output, so your logs show why the process failed. A handler that returns the error responds with a `500`. To handle the failure yourself, check for it with `error.is::<ProcessFailed>()`. -->
오류 메시지에는 명령과 종료 코드가 표시되고 그 뒤에 출력의 끝부분이 이어지므로, 로그에서 프로세스가 실패한 이유를 확인할 수 있습니다. 이 오류를 반환하는 핸들러는 `500`으로 응답합니다. 실패를 직접 처리하려면 `error.is::<ProcessFailed>()`로 확인하세요.

<!-- `run` itself returns an error when the program can't start, such as when it isn't installed, and when the process [times out](#timeouts). -->
프로그램이 설치되지 않은 경우처럼 프로그램을 시작할 수 없을 때와 프로세스에서 [times out](#timeouts)이 발생할 때는 `run` 자체가 오류를 반환합니다.

<a name="shell-commands"></a>
<!-- ### Shell commands -->
### Shell commands

<!-- When you need pipes, redirects, or globs, `Process::shell` runs a command line with the system's shell, `sh -c` on Unix and `cmd /C` on Windows: -->
파이프, 리디렉션 또는 글로브가 필요할 때는 `Process::shell`이 시스템 셸을 사용해 명령줄을 실행합니다. Unix에서는 `sh -c`, Windows에서는 `cmd /C`를 사용합니다:

```rust
use laravel::process::Process;

let result = Process::shell("cat storage/logs/*.log | grep -c ERROR").run().await?;
```

<!--
> [!WARNING]
> Never build a shell command from user input. `Process::shell(format!("convert {name} thumbnail.png"))` lets a crafted file name run commands of its own. Pass user input to `Process::new` as an argument instead, where it stays one argument whatever it contains.
-->
> [!WARNING]
> 사용자 입력으로 셸 명령을 만들지 마세요. `Process::shell(format!("convert {name} thumbnail.png"))`을 사용하면 조작된 파일 이름이 자체적으로 명령을 실행할 수 있습니다. 대신 사용자 입력을 `Process::new`에 인수로 전달하세요. 그러면 어떤 내용이 포함되어 있든 하나의 인수로 유지됩니다.

<a name="process-options"></a>
<!-- ## Process options -->
## Process options

<!-- To change how a command runs, build a `Process`, chain its options, then call `run`: -->
명령의 실행 방식을 변경하려면 `Process`을 만들고 옵션을 체인으로 연결한 다음 `run`을 호출하세요:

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
프로세스는 애플리케이션의 [base path](configuration.md#the-base-path)에서 시작됩니다. `path`은 다른 디렉터리를 설정하며, 절대 경로를 지정하지 않으면 기본 경로를 기준으로 하는 상대 경로로 해석됩니다.

<a name="timeouts"></a>
<!-- ### Timeouts -->
### Timeouts

<!-- Laravel stops a process that runs longer than 60 seconds, and `run` returns a `ProcessTimedOut` error. You may change the limit with `timeout`, or remove it with `forever()`. `idle_timeout` stops a process that goes too long without writing anything, which catches a script stuck waiting on a network call even when you allow it to run for a long time: -->
Laravel은 60초보다 오래 실행되는 프로세스를 중지하고, `run`은 `ProcessTimedOut` 오류를 반환합니다. `timeout`으로 제한을 변경하거나 `forever()`로 제거할 수 있습니다. `idle_timeout`은 아무것도 출력하지 않는 상태가 너무 오래 지속되는 프로세스를 중지합니다. 따라서 장시간 실행을 허용하더라도 네트워크 호출을 기다리다 멈춘 스크립트를 감지할 수 있습니다:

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
오류의 `result()`에는 프로세스가 중지되기 전에 출력한 내용이 담겨 있으며, `is_idle()`은 어떤 제한에 도달했는지 알려줍니다.

<a name="environment-variables"></a>
<!-- ### Environment variables -->
### Environment variables

<!-- Processes inherit your application's environment, including the values from your `.env` file. `env` and `envs` add variables, and `env_remove` removes an inherited one: -->
프로세스는 `.env` 파일의 값을 포함하여 애플리케이션의 환경을 상속합니다. `env`과 `envs`는 변수를 추가하고, `env_remove`은 상속된 변수를 제거합니다:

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
완전히 신뢰하지 않는 프로그램을 실행할 때는 `APP_KEY`과 같은 비밀 정보에 접근하지 못하도록 하세요. `without_inheriting_env()`은 직접 설정한 변수만 프로세스에 제공합니다. 대부분의 프로그램은 자신이 호출하는 프로그램을 찾기 위해 `PATH`가 필요하므로 이것도 설정하세요:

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
`input`는 프로세스의 표준 입력에 데이터를 쓴 다음 닫습니다. `input`이 없으면 표준 입력이 비어 있으므로, 이를 읽는 프로그램은 입력을 기다리는 대신 아무 입력도 받지 않습니다:

```rust
use laravel::process::Process;

let result = Process::new(["wc", "-l"]).input("Taylor\nAbigail\n").run().await?;
```

<a name="process-output"></a>
<!-- ## Reading output while a process runs -->
## Reading output while a process runs

<!-- A long build or import may take minutes, and you may want to show its progress as it goes, such as in a [console command](console.md). Pass a callback to `on_output`, and it receives each chunk of standard output and standard error as the process writes it: -->
오래 걸리는 빌드나 가져오기 작업은 몇 분이 걸릴 수 있으며, [console command](console.md) 등에서 진행 상황을 실시간으로 표시하고 싶을 수 있습니다. `on_output`에 콜백을 전달하면 프로세스가 표준 출력과 표준 오류에 데이터를 쓸 때마다 콜백이 각 청크를 받습니다:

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
청크는 프로세스가 한 번에 쓴 데이터입니다. 한 줄의 일부나 여러 줄을 담을 수 있고, 이는 실행할 때마다 달라질 수 있으므로 청크를 한 줄로 취급하지 마세요. 줄 단위로 처리하려면 텍스트를 모아서 직접 나누세요.

<!-- When a process writes more output than you want to keep in memory, `quietly` leaves it out of the result. `on_output` still receives all of it. -->
프로세스가 메모리에 보관하려는 양보다 더 많은 출력을 쓰는 경우, `quietly`는 해당 출력을 결과에서 제외합니다. `on_output`은 여전히 모든 출력을 받습니다.

<a name="starting-processes"></a>
<!-- ## Starting processes -->
## Starting processes

<!-- `run` waits for the process to finish. When your code has other work to do in the meantime, `start` starts the process and returns a `RunningProcess` right away. Call `wait` when you need the result: -->
`run`는 프로세스가 끝날 때까지 기다립니다. 그동안 코드에서 다른 작업을 해야 한다면, `start`은 프로세스를 시작하고 즉시 `RunningProcess`를 반환합니다. 결과가 필요할 때 `wait`를 호출하세요:

```rust
use laravel::process::Process;

let import = Process::new(["bash", "import.sh"]).forever().start()?;

// Do other work while the import runs...

let result = import.wait().await?.ensure_successful()?;
```

<!-- `id()` returns the operating system's process ID, and `running()` tells you whether the process is still running. -->
`id()`는 운영 체제의 프로세스 ID를 반환하고, `running()`은 프로세스가 아직 실행 중인지 알려줍니다.

<a name="reading-output-as-it-arrives"></a>
<!-- ### Reading output as it arrives -->
### Reading output as it arrives

<!-- `chunks` returns the process's output as a stream, starting from the moment the process started. The stream ends when the process closes its output. Unlike with an `on_output` callback, you may `await` other work for each chunk. This code writes an import's output to a log file as it arrives: -->
`chunks`는 프로세스가 시작된 시점부터의 출력을 스트림으로 반환합니다. 스트림은 프로세스가 출력을 닫으면 끝납니다. `on_output` 콜백과 달리, 각 청크마다 다른 작업을 `await`할 수 있습니다. 이 코드는 가져오기 작업의 출력이 도착할 때마다 로그 파일에 씁니다:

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
`chunks` 스트림은 한 번만 가져올 수 있습니다. 읽는 동안 취소 요청과 같은 다른 이벤트에 반응하려면 [`task::select!`](tasks.md#concurrent-operations) 안에서 스트림을 읽으세요.

<a name="waiting-for-output"></a>
<!-- ### Waiting for output -->
### Waiting for output

<!-- Some programs keep running once they're ready, such as a server. `wait_until` reads chunks until one matches, such as the chunk where the server says it's listening. It returns `true` when a chunk matches, or `false` if the output ends first, which means the program exited before it was ready: -->
서버처럼 준비가 끝난 후에도 계속 실행되는 프로그램이 있습니다. `wait_until`는 서버가 수신 대기 중임을 알리는 청크처럼 조건에 일치하는 청크가 나올 때까지 청크를 읽습니다. 청크가 일치하면 `true`를 반환하고, 그 전에 출력이 끝나면 `false`를 반환합니다. 이는 프로그램이 준비되기 전에 종료되었다는 뜻입니다:

```rust
use laravel::process::Process;

let mut server = Process::new(["node", "bootstrap/ssr/app.js"]).forever().start()?;

if !server.wait_until(|output| output.text().contains("Listening")).await {
    server.wait().await?.ensure_successful()?;
}
```

<!-- Match on short text, because text split across two chunks doesn't match. -->
두 청크에 걸쳐 나뉜 텍스트는 일치하지 않으므로 짧은 텍스트를 기준으로 일치 여부를 확인하세요.

<a name="signals-and-stopping"></a>
<!-- ### Signals and stopping -->
### Signals and stopping

<!-- To stop a process gracefully, call `stop` with a grace period. On Unix, `stop` sends the process `Signal::Terminate` so it can clean up, and kills it if it's still running when the grace period ends. On Windows, it kills the process at once. Like `wait`, `stop` returns the result: -->
프로세스를 정상적으로 종료하려면 유예 시간을 지정하여 `stop`를 호출하세요. Unix에서 `stop`는 프로세스가 정리 작업을 수행할 수 있도록 `Signal::Terminate`를 보내고, 유예 시간이 끝났을 때도 실행 중이면 강제로 종료합니다. Windows에서는 프로세스를 즉시 강제로 종료합니다. `wait`와 마찬가지로 `stop`는 결과를 반환합니다:

```rust
use laravel::prelude::*;
use laravel::process::Process;

let server = Process::new(["node", "bootstrap/ssr/app.js"]).forever().start()?;

// ...

let result = server.stop(10.seconds()).await?;
```

<!-- On Unix, `signal` sends any [`Signal`](console.md#handling-signals) to the process: -->
Unix에서 `signal`는 프로세스에 임의의 [`Signal`](console.md#handling-signals)를 보냅니다:

```rust
use laravel::console::Signal;

server.signal(Signal::User2)?;
```

<!-- Dropping a `RunningProcess` kills the process. So does dropping a `run`, `wait`, or `stop` that hasn't finished, such as when a client disconnects mid-request. On Unix, stopping a process also stops the programs it started, such as the programs a shell command runs. -->
`RunningProcess`를 드롭하면 프로세스가 강제로 종료됩니다. 요청 도중 클라이언트의 연결이 끊기는 경우처럼, 아직 완료되지 않은 `run`, `wait` 또는 `stop`를 드롭해도 마찬가지입니다. Unix에서는 프로세스를 중지하면 셸 명령이 실행하는 프로그램처럼 해당 프로세스가 시작한 프로그램도 중지됩니다.

<a name="concurrent-processes"></a>
<!-- ## Concurrent processes -->
## Concurrent processes

<!-- To run several processes at once and wait for all of them, use [`task::try_join!`](tasks.md#concurrent-operations). It returns the results in the order you wrote the processes. If one of them fails to run, `try_join!` returns its error and kills the others: -->
여러 프로세스를 동시에 실행하고 모두 완료될 때까지 기다리려면 [`task::try_join!`](tasks.md#concurrent-operations)를 사용하세요. 프로세스를 작성한 순서대로 결과를 반환합니다. 프로세스 중 하나가 실행에 실패하면 `try_join!`는 해당 오류를 반환하고 나머지 프로세스를 강제로 종료합니다:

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
테스트는 `ffmpeg`의 설치 여부에 의존하거나 Git 체크아웃을 변경해서는 안 됩니다. `process::fake()`는 프로세스를 실행하는 대신 기록하며, 다른 결과를 지정하지 않으면 모든 프로세스에 비어 있는 성공 결과를 제공합니다:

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
애플리케이션을 실행하며 테스트하는 동안 `process::fake()`가 반환하는 핸들이 살아 있도록 유지하세요. 핸들을 드롭하면 프로세스가 다시 실제로 실행됩니다.

<!--
> [!NOTE]
> The [scheduler](scheduling.md) runs `exec` and `shell` tasks without `laravel::process`, so a process fake doesn't cover them.
-->
> [!NOTE]
> [scheduler](scheduling.md)은 `laravel::process` 없이 `exec` 및 `shell` 작업을 실행하므로 프로세스 페이크는 이러한 작업에 적용되지 않습니다.

<a name="faking-results"></a>
<!-- ### Faking results -->
### Faking results

<!-- `with` fakes the commands that match a pattern, where `*` matches anything. A pattern matches the command line, such as `git status` for `["git", "status"]`, and the first matching pattern wins. Pass `with` a string of output, a `process::result()`, a `process::sequence` of results for successive runs, or a closure that receives the process and returns a result: -->
`with`은 패턴과 일치하는 명령을 페이크 처리하며, `*`은 무엇이든 일치시킵니다. 패턴은 명령줄과 일치하는지 확인합니다. 예를 들어 `["git", "status"]`에는 `git status`를 사용하며, 처음 일치하는 패턴이 적용됩니다. `with`에 출력 문자열, `process::result()`, 연속 실행에 사용할 결과의 `process::sequence` 또는 프로세스를 받아 결과를 반환하는 클로저를 전달하세요:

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
페이크 처리된 실패는 실제 실패와 동일하게 동작합니다. 결과의 `failed()`은 `true`이며, `ensure_successful`는 `ProcessFailed` 오류를 반환합니다. 시퀀스가 소진되면 다음 실행은 실패합니다. 페이크 출력은 한 번에 한 줄씩 `on_output` 및 `chunks`에 전달되므로 테스트에서는 매번 동일한 청크를 받습니다.

<a name="faking-failures"></a>
<!-- ### Faking failures -->
### Faking failures

<!-- To test a process that fails to run, use `timed_out` or `failed_to_start`. `timed_out` makes the run fail with `ProcessTimedOut`. `failed_to_start` makes it fail with the `io::Error` that a missing program would cause: -->
실행에 실패하는 프로세스를 테스트하려면 `timed_out` 또는 `failed_to_start`을 사용하세요. `timed_out`는 `ProcessTimedOut`으로 실행을 실패하게 합니다. `failed_to_start`는 프로그램이 없을 때 발생하는 `io::Error`로 실행을 실패하게 합니다:

```rust
use std::io;

use laravel::process;

let processes = process::fake()
    .with("ffmpeg *", process::result().output("frame=120\n").timed_out())
    .with("convert *", process::result().failed_to_start(io::ErrorKind::NotFound))
    .with("rsync *", process::sequence([process::result().timed_out(), process::result()]));
```

<!-- A sequence, as with `rsync` above, lets you test code that retries. -->
위의 `rsync`과 같은 시퀀스를 사용하면 재시도하는 코드를 테스트할 수 있습니다.

<a name="preventing-stray-processes"></a>
<!-- ### Preventing stray processes -->
### Preventing stray processes

<!-- To make sure nothing runs that you didn't fake, call `prevent_stray_processes`. A process that no pattern matches then fails, instead of succeeding with no output: -->
페이크 처리하지 않은 프로세스가 실행되지 않도록 하려면 `prevent_stray_processes`을 호출하세요. 그러면 어떤 패턴과도 일치하지 않는 프로세스는 출력 없이 성공하는 대신 실패합니다:

```rust
use laravel::process;

let processes = process::fake().with("git *", "").prevent_stray_processes();
```

<a name="available-assertions"></a>
<!-- ### Available assertions -->
### Available assertions

<!-- These assertions match exact command lines, and you may chain them: -->
이러한 어설션은 명령줄이 정확히 일치하는지 확인하며, 체이닝할 수 있습니다:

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
`assert_ran_where`이 받는 `Invocation`에는 프로세스의 `command`, `program`, `arguments`, `path`, `timeout`, `env` 변수 및 `input`이 있습니다. `timeout`는 `Option`을 반환하므로 위와 같이 `Some(..)`과 비교하고 `into`를 사용하여 시간 범위를 변환하세요.

<!-- A command line quotes an argument that contains spaces, as in `convert 'my photo.png' thumbnail.png`. To check arguments exactly as your code passed them, compare `program` and `arguments`: -->
명령줄에서는 `convert 'my photo.png' thumbnail.png`처럼 공백이 포함된 인수를 따옴표로 묶습니다. 코드에서 전달한 그대로 인수를 확인하려면 `program` 및 `arguments`를 비교하세요:

```rust
processes.assert_ran_where(|process| {
    process.program() == "convert" && process.arguments() == ["my photo.png", "thumbnail.png"]
});
```
