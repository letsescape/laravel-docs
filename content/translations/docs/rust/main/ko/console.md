<!-- # Console -->
# Console

<!--
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Stopping gracefully](#stopping-gracefully)
    - [Logging](#logging)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Listing routes](#listing-routes)
- [Generating an encryption key](#generating-an-encryption-key)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Autocomplete and multiline answers](#autocomplete-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Running work with a spinner](#running-work-with-a-spinner)
- [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Stopping gracefully](#stopping-gracefully)
    - [Logging](#logging)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Listing routes](#listing-routes)
- [Generating an encryption key](#generating-an-encryption-key)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Autocomplete and multiline answers](#autocomplete-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Running work with a spinner](#running-work-with-a-spinner)
- [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Not every job in your application starts with a web request. You may need to import a CSV file every night, delete stale drafts, or fix a few rows in production. Console commands handle these jobs. They're part of your application's own binary, so a command sees the same configuration, services, and models as your routes. -->
애플리케이션의 모든 작업이 웹 요청으로 시작되는 것은 아닙니다. 매일 밤 CSV 파일을 가져오거나, 오래된 초안을 삭제하거나, 프로덕션 환경에서 몇 개의 행을 수정해야 할 수도 있습니다. 콘솔 명령은 이러한 작업을 처리합니다. 콘솔 명령은 애플리케이션 자체 바이너리의 일부이므로 라우트와 동일한 설정, 서비스, 모델에 접근할 수 있습니다.

<!-- Run the binary without a command and it serves your application. Name a command and it runs that command instead: -->
명령을 지정하지 않고 바이너리를 실행하면 애플리케이션을 서비스합니다. 명령을 지정하면 대신 해당 명령을 실행합니다:

```shell
cargo run                        # serve the application
cargo run -- route:list          # run a command
cargo run -- list                # list every command
cargo run -- help route:list     # show a command's help
```

<!-- The `--` passes the rest of the arguments to your application rather than to Cargo. -->
`--`는 나머지 인수를 Cargo가 아닌 애플리케이션에 전달합니다.

<!-- Every command boots your application and runs in an [application context](context.md), so `config`, `resolve`, and the URL helpers work as they do in a handler. A command has no HTTP request, so it can't use the session or the other request helpers. -->
모든 명령은 애플리케이션을 부팅하고 [application context](context.md)에서 실행되므로 `config`, `resolve` 및 URL 헬퍼는 핸들러에서와 동일하게 동작합니다. 명령에는 HTTP 요청이 없으므로 세션이나 다른 요청 헬퍼를 사용할 수 없습니다.

<a name="serving-your-application"></a>
<!-- ## Serving your application -->
## Serving your application

<!-- The `serve` command runs when you don't name one. It serves your application on `127.0.0.1:8000` until you press Ctrl+C: -->
명령을 지정하지 않으면 `serve` 명령이 실행됩니다. Ctrl+C를 누를 때까지 `127.0.0.1:8000`에서 애플리케이션을 서비스합니다:

```shell
cargo run
cargo run -- serve --host=0.0.0.0 --port=8080
```

<!-- The host and port come from the `SERVER_HOST` and `SERVER_PORT` [environment variables](configuration.md#the-built-in-sections), and the options override them. In a container, listen on every interface with `SERVER_HOST=0.0.0.0`. On Laravel Cloud, the server listens on Cloud's `PORT` unless you set `SERVER_HOST` or `SERVER_PORT`. -->
호스트와 포트는 `SERVER_HOST` 및 `SERVER_PORT` [environment variables](configuration.md#the-built-in-sections)에서 가져오며, 옵션으로 이 값을 재정의할 수 있습니다. 컨테이너에서는 `SERVER_HOST=0.0.0.0`를 사용해 모든 인터페이스에서 수신 대기하세요. Laravel Cloud에서는 `SERVER_HOST` 또는 `SERVER_PORT`를 설정하지 않는 한 서버가 Cloud의 `PORT`에서 수신 대기합니다.

<a name="stopping-gracefully"></a>
<!-- ### Stopping gracefully -->
### Stopping gracefully

<!-- When you deploy, your process manager stops the old server with `SIGTERM`. The server stops accepting connections and gives the requests in progress time to finish. Ctrl+C does the same: -->
배포 시 프로세스 관리자는 `SIGTERM`로 기존 서버를 중지합니다. 서버는 연결 수락을 중단하고 진행 중인 요청이 완료될 시간을 줍니다. Ctrl+C도 동일하게 동작합니다:

```text
● Stopping. Waiting up to 20s for requests in progress.
```

<!-- `SERVER_SHUTDOWN_TIMEOUT` sets how long the server waits, 20 seconds by default. Requests still running at the deadline get a `503` response. Keep the timeout below your process manager's grace period, so the server finishes stopping before the process manager kills it. -->
`SERVER_SHUTDOWN_TIMEOUT`는 서버가 기다리는 시간을 설정하며, 기본값은 20초입니다. 제한 시간이 지나도 실행 중인 요청에는 `503` 응답이 반환됩니다. 프로세스 관리자가 서버를 강제로 종료하기 전에 서버가 종료를 마칠 수 있도록, 제한 시간을 프로세스 관리자의 유예 시간보다 짧게 설정하세요.

<!-- [Event streams](responses.md#event-streams) end right away, and browsers reconnect to the new server. [Ticks](tasks.md#ticks) stop repeating, and the ones marked `run_on_shutdown` run once more after requests and [background work](tasks.md#managed-background-work) finish. -->
[Event streams](responses.md#event-streams)는 즉시 종료되고, 브라우저는 새 서버에 다시 연결합니다. [Ticks](tasks.md#ticks)는 반복 실행을 멈추며, `run_on_shutdown`로 표시된 항목은 요청과 [background work](tasks.md#managed-background-work)이 완료된 후 한 번 더 실행됩니다.

<a name="logging"></a>
<!-- ### Logging -->
### Logging

<!-- The server logs each request with its status and duration, along with any failures. `LOG_LEVEL` sets which lines it shows, and defaults to `info`: -->
서버는 각 요청의 상태와 소요 시간을 기록하고, 실패가 발생하면 함께 기록합니다. `LOG_LEVEL`는 표시할 로그 줄을 설정하며, 기본값은 `info`입니다:

```shell
LOG_LEVEL=debug cargo run
```

<!-- Every command, not only `serve`, writes to your application's [log channels](logging.md). -->
`serve`뿐만 아니라 모든 명령이 애플리케이션의 [log channels](logging.md)에 기록합니다.

<a name="serving-the-application-yourself"></a>
<!-- ### Serving the application yourself -->
### Serving the application yourself

<!-- To serve your application from your own `main`, such as alongside other services in one process, call `serve`. It still reads `.env` for your configuration. Unlike `run`, it doesn't load `.env` into the process environment or [install the logger](logging.md#installing-the-logger-yourself): -->
하나의 프로세스에서 다른 서비스와 함께 실행하는 경우처럼, 자체 `main`에서 애플리케이션을 서빙하려면 `serve`를 호출하세요. 이 경우에도 설정을 위해 `.env`를 읽습니다. `run`와 달리, `.env`를 프로세스 환경이나 [install the logger](logging.md#installing-the-logger-yourself)에 로드하지 않습니다:

```rust
#[tokio::main]
async fn main() -> std::io::Result<()> {
    app::create().serve("0.0.0.0:8080").await
}
```

<!-- You may also take the underlying Axum router and serve it yourself. Boot the application first, so its services are ready before the first request: -->
기반이 되는 Axum 라우터를 가져와 직접 서빙할 수도 있습니다. 첫 요청 전에 서비스가 준비되도록 애플리케이션을 먼저 부팅하세요:

```rust
let app = app::create();
app.boot().await?;

let router = app.into_router();
```

<!-- When you serve the router yourself, shutting down is up to you too. Drain your own work, then call `shutdown` on the `DatabaseManager` to close the database pools. -->
라우터를 직접 서빙하는 경우 종료도 직접 처리해야 합니다. 진행 중인 작업이 모두 완료되도록 기다린 다음, `DatabaseManager`에서 `shutdown`를 호출하여 데이터베이스 풀을 닫으세요.

<a name="listing-routes"></a>
<!-- ## Listing routes -->
## Listing routes

<!-- `route:list` shows every route your application defines, including the routes its packages add: -->
`route:list`는 패키지가 추가하는 라우트를 포함하여 애플리케이션에 정의된 모든 라우트를 표시합니다:

```shell
cargo run -- route:list
```

<!--
| Option | What it does |
| --- | --- |
| `-v` | Shows each route's middleware. |
| `-vv` | Shows full handler and middleware paths. |
| `--path=admin` | Lists only routes whose URI contains `admin`. |
| `--handler=users` | Lists only routes whose handler's path contains `users`. |
| `--json` | Prints the routes as JSON, for other tools to read. |
-->
| 옵션 | 기능 |
| --- | --- |
| `-v` | 각 라우트의 미들웨어를 표시합니다. |
| `-vv` | 핸들러와 미들웨어의 전체 경로를 표시합니다. |
| `--path=admin` | URI에 `admin`이 포함된 라우트만 나열합니다. |
| `--handler=users` | 핸들러 경로에 `users`이 포함된 라우트만 나열합니다. |
| `--json` | 다른 도구에서 읽을 수 있도록 라우트를 JSON으로 출력합니다. |

<a name="generating-an-encryption-key"></a>
<!-- ## Generating an encryption key -->
## Generating an encryption key

<!-- Your application [encrypts](encryption.md) its cookies and sessions with the key in `APP_KEY`, so every copy of your application needs one. The `key:generate` command sets `APP_KEY` in your `.env` file to a new, random key. If you don't have a `.env` file yet, it starts from your `.env.example`: -->
애플리케이션은 `APP_KEY`의 키로 쿠키와 세션을 [encrypts](encryption.md)하므로, 애플리케이션의 모든 사본에 키가 필요합니다. `key:generate` 명령은 `.env` 파일의 `APP_KEY`을 새로운 무작위 키로 설정합니다. 아직 `.env` 파일이 없다면 `.env.example`을 바탕으로 시작합니다:

```shell
cargo run -- key:generate
```

<!-- If a key is already set, the command refuses to replace it, because everything encrypted with the old key, such as your users' sessions, would become unreadable. To replace it anyway, pass `--force`, or see [Gracefully rotating encryption keys](encryption.md#gracefully-rotating-encryption-keys) to keep the old key working. To print a new key without writing it anywhere, pass `--show`. -->
키가 이미 설정되어 있으면 명령은 키 교체를 거부합니다. 사용자 세션처럼 기존 키로 암호화된 모든 데이터를 읽을 수 없게 되기 때문입니다. 그래도 교체하려면 `--force`을 전달하고, 기존 키가 계속 작동하도록 유지하려면 [Gracefully rotating encryption keys](encryption.md#gracefully-rotating-encryption-keys)을 참고하세요. 새 키를 어디에도 기록하지 않고 출력하려면 `--show`을 전달하세요.

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Besides the built-in commands, you may write your own. The skeleton keeps them in `src/console/`, one file per command. A command is an async function marked with `#[command]` and named as you'd type it. Its arguments are the command's input, which [clap](https://docs.rs/clap/latest/clap/_derive/) parses into typed values. This command publishes a draft post: -->
내장 명령 외에도 직접 명령을 작성할 수 있습니다. 스켈레톤은 명령을 `src/console/`에 명령당 하나의 파일로 보관합니다. 명령은 `#[command]`으로 표시된 비동기 함수이며, 입력할 때 사용할 이름이 지정됩니다. 함수의 인자는 명령의 입력이며, [clap](https://docs.rs/clap/latest/clap/_derive/)이 이를 타입이 지정된 값으로 파싱합니다. 이 명령은 초안 게시물을 게시합니다:

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(
    /// The ID of the post to publish.
    id: i64,
    /// Publish the post again if it's already published.
    #[arg(long)]
    force: bool,
    console: &mut Console,
) -> laravel::Result<()> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() && !force {
        console.info(format!("Post `{id}` is already published."));

        return Ok(());
    }

    update!(post { published_at: laravel::now() }).await?;

    console.success(format!("Post `{id}` published."));

    Ok(())
}
```

<!-- The function's doc comment becomes the command's description in `list` and `--help`, and each argument's doc comment describes that argument. Your application [finds the command](#registering-commands) on its own, so you may run it right away: -->
함수의 문서 주석은 `list`과 `--help`에서 명령의 설명이 되고, 각 인자의 문서 주석은 해당 인자를 설명합니다. 애플리케이션이 자동으로 [finds the command](#registering-commands)하므로 바로 실행할 수 있습니다:

```shell
cargo run -- posts:publish 42 --force
cargo run -- posts:publish --help
```

<!-- Besides its input, a command may take a `&mut Console` for output and prompts, [services](container.md) as `Inject<T>`, [config sections](configuration.md#your-own-config-sections) as `Section<T>`, and the `&Application`, in any order. These parameters aren't command-line arguments. The skeleton's `inspire` command, for example, takes an `Inject<Inspiring>` to get its quotes. -->
명령은 입력 외에도 출력과 프롬프트를 위한 `&mut Console`, `Inject<T>` 형태의 [services](container.md), `Section<T>` 형태의 [config sections](configuration.md#your-own-config-sections), 그리고 `&Application`을 순서에 관계없이 받을 수 있습니다. 이러한 매개변수는 명령줄 인자가 아닙니다. 예를 들어 스켈레톤의 `inspire` 명령은 명언을 가져오기 위해 `Inject<Inspiring>`을 받습니다.

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- A plain argument, like `id` above, is a positional argument. `#[arg(..)]` takes any of clap's [argument options](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), such as `long` to make the argument an option, `short` to add a one-letter flag, and `default_value_t` to give it a default. This version of `posts:publish` takes several posts and an option with a value: -->
위의 `id`처럼 일반적인 인자는 위치 인자입니다. `#[arg(..)]`에는 clap의 모든 [argument options](https://docs.rs/clap/latest/clap/_derive/#arg-attributes)을 사용할 수 있습니다. 예를 들어 `long`으로 인자를 옵션으로 만들고, `short`으로 한 글자 플래그를 추가하고, `default_value_t`으로 기본값을 지정할 수 있습니다. 이 버전의 `posts:publish`은 여러 게시물과 값이 있는 옵션을 받습니다:

```rust
/// Publish draft posts.
#[command("posts:publish")]
pub async fn publish_posts(
    /// The IDs of the posts to publish.
    #[arg(required = true)]
    ids: Vec<i64>,
    /// Publish posts that are already published again.
    #[arg(short, long)]
    force: bool,
    /// Publish only the posts with at least this many votes.
    #[arg(long, value_name = "VOTES", default_value_t = 0)]
    min_votes: i64,
    console: &mut Console,
) -> laravel::Result<()> {
    // ...

    Ok(())
}
```

<!-- Clap names the option after the argument, with dashes, so you may run it like this: -->
Clap은 인자 이름을 바탕으로 대시를 사용하여 옵션 이름을 지정하므로 다음과 같이 실행할 수 있습니다:

```shell
cargo run -- posts:publish 3 7 12 -f --min-votes=10
```

<!-- The argument's type decides how it appears on the command line: -->
인자의 타입에 따라 명령줄에서 표시되는 방식이 결정됩니다:

<!--
| Type | On the command line |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | A required value |
| `Option<T>` | An optional value |
| `bool` with `#[arg(long)]` | A switch, such as `--force` |
| `Vec<T>` | A repeated value, such as `--tag rust --tag laravel` |
| An enum deriving `clap::ValueEnum`, with `#[arg(value_enum)]` | One of its variants, listed in `--help` |
| A struct deriving `clap::Args`, with `#[command(flatten)]` | A group of options several commands share |
-->
| 타입 | 명령줄에서의 형태 |
| --- | --- |
| `i64`, `String`, `PathBuf` 및 기타 파싱되는 타입 | 필수 값 |
| `Option<T>` | 선택적 값 |
| `#[arg(long)]`이 있는 `bool` | `--force` 같은 스위치 |
| `Vec<T>` | `--tag rust --tag laravel`과 같이 반복되는 값 |
| `clap::ValueEnum`를 파생하고 `#[arg(value_enum)]`가 있는 열거형 | `--help`에 나열된 열거형 variant 중 하나 |
| `clap::Args`를 derive하고 `#[command(flatten)]`이 있는 구조체 | 여러 명령이 공유하는 옵션 그룹 |

<!-- Options for the command itself, such as an alias, follow its name. Any of clap's [command options](https://docs.rs/clap/latest/clap/_derive/#command-attributes) work there: -->
별칭과 같은 명령 자체의 옵션은 이름 뒤에 옵니다. 여기에는 clap의 모든 [command options](https://docs.rs/clap/latest/clap/_derive/#command-attributes)을 사용할 수 있습니다:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

<!-- To derive clap's traits, import `clap` from `laravel::console`. You don't need your own clap dependency. -->
clap의 트레이트를 derive하려면 `laravel::console`에서 `clap`을 가져오세요. 별도의 clap 의존성은 필요하지 않습니다.

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command that returns `()` or `Ok(())` exits with status `0`. To exit with another status, return a `u8` or a `laravel::Result<u8>`. This version of `posts:publish` fails with status `1` when the post is already published: -->
`()` 또는 `Ok(())`을 반환하는 명령은 상태 코드 `0`로 종료됩니다. 다른 상태 코드로 종료하려면 `u8` 또는 `laravel::Result<u8>`을 반환하세요. 이 버전의 `posts:publish`은 게시물이 이미 게시된 경우 상태 코드 `1`으로 실패합니다:

```rust
/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(id: i64, console: &mut Console) -> laravel::Result<u8> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() {
        console.error(format!("Post `{id}` is already published."));

        return Ok(1);
    }

    update!(post { published_at: laravel::now() }).await?;

    Ok(0)
}
```

<!-- A command that returns an error, or panics, prints the error to stderr, reports it to your [exception handler](errors.md#reporting-errors), and exits with status `1`. In `posts:publish`, `find_or_fail` returns an error when no post has the ID, so the `?` after it is all the command needs. -->
오류를 반환하거나 패닉이 발생한 명령은 오류를 stderr에 출력하고, [exception handler](errors.md#reporting-errors)에 보고한 다음, 상태 코드 `1`로 종료됩니다. `posts:publish`에서 `find_or_fail`은 해당 ID를 가진 게시물이 없으면 오류를 반환하므로, 명령에서는 그 뒤에 `?`만 붙이면 됩니다.

<a name="command-structs"></a>
<!-- ### Command structs -->
### Command structs

<!-- If you'd rather keep a command's input in a struct, a command may be a struct that derives `clap::Parser`, with `#[command]` on the impl that holds its `handle` method. The struct's fields are the input, and `handle` takes the same parameters as a command function: -->
명령의 입력을 구조체에 보관하고 싶다면, `clap::Parser`을 derive하는 구조체로 명령을 만들고 `handle` 메서드가 있는 impl에 `#[command]`을 붙일 수 있습니다. 구조체의 필드가 입력이며, `handle`은 명령 함수와 동일한 매개변수를 받습니다:

```rust
use laravel::console::{Console, clap};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[derive(clap::Parser)]
#[command(name = "posts:publish")]
pub struct PublishPost {
    /// The ID of the post to publish.
    id: i64,
}

#[laravel::console::command]
impl PublishPost {
    async fn handle(self, console: &mut Console) -> laravel::Result<()> {
        let mut post = Post::find_or_fail(self.id).await?;

        update!(post { published_at: laravel::now() }).await?;

        console.success(format!("Post `{}` published.", self.id));

        Ok(())
    }
}
```

<!-- Unlike command functions, command structs need [registering](#registering-commands). -->
명령 함수와 달리 명령 구조체에는 [registering](#registering-commands)이 필요합니다.

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Laravel registers every `#[command]` function in your application's `app` crate for you. Put them in any module, as long as you declare it with `mod`. -->
Laravel은 애플리케이션의 `app` 크레이트에 있는 모든 `#[command]` 함수를 자동으로 등록합니다. `mod`로 선언한 모듈이라면 어디에든 이 함수들을 넣을 수 있습니다.

<!-- Register [command structs](#command-structs) in `src/app.rs` with `add`: -->
`add`을 사용하여 `src/app.rs`에 [command structs](#command-structs)을 등록하세요:

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

<!-- Registering a name again replaces the earlier command, so your application may replace a package's command or a framework command this way. Packages register their commands from their [service provider](packages.md#commands). -->
같은 이름을 다시 등록하면 이전 명령이 대체되므로, 애플리케이션은 이 방식으로 패키지의 명령이나 프레임워크 명령을 대체할 수 있습니다. 패키지는 [service provider](packages.md#commands)에서 명령을 등록합니다.

<!-- To run a command on a schedule, see [Task scheduling](scheduling.md). -->
일정에 따라 명령을 실행하려면 [Task scheduling](scheduling.md)을 참고하세요.

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- A command writes messages and results to separate streams, so its results stay clean when you pipe them to another program. Messages go to stderr, each with a colored marker: -->
명령은 메시지와 결과를 별도의 스트림에 출력하므로, 결과를 다른 프로그램으로 파이프할 때 메시지가 섞이지 않습니다. 메시지는 각각 색상이 있는 표시와 함께 stderr로 출력됩니다:

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

<!-- Results go to stdout. `line` writes a plain line, and `new_line` writes a blank one: -->
결과는 stdout으로 출력됩니다. `line`는 일반 텍스트 한 줄을 출력하고, `new_line`는 빈 줄을 출력합니다:

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

<!-- `table` also writes to stdout, and wraps to the terminal's width. The header and each row are arrays of the same length: -->
`table`도 stdout으로 출력하며, 터미널 너비에 맞춰 줄을 바꿉니다. 헤더와 각 행은 길이가 같은 배열입니다:

```rust
let users = User::all().await?;

console.table(["Name", "Email"], users.iter().map(|user| [&user.name, &user.email]));
```

<!-- To show a titled message on stderr, such as the next steps after an install, use `note`: -->
설치 후 다음 단계 안내처럼 제목이 있는 메시지를 stderr에 표시하려면 `note`를 사용하세요:

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To color part of a line, write it with `markup`. Tags take `fg`, `bg`, and `options`, separated by semicolons, and `</>` closes a tag: -->
줄의 일부에 색상을 적용하려면 `markup`로 출력하세요. 태그에는 `fg`, `bg`, `options`를 세미콜론으로 구분하여 지정하며, `</>`로 태그를 닫습니다:

```rust
use laravel::console::escape_markup;

console.markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>");

let name = console.ask("What is your name?").await?;

console.markup(format!("<fg=sky-400>Hello, {}.</>", escape_markup(&name)));
```

<!-- Colors may be ANSI names such as `red`, Tailwind CSS shades such as `emerald-400`, or hex values such as `#ff8800`. Wrap text you didn't write, such as the answer above, in `escape_markup`, so a `<` in it isn't read as a tag. -->
색상에는 `red` 같은 ANSI 이름, `emerald-400` 같은 Tailwind CSS 색상, `#ff8800` 같은 16진수 값을 사용할 수 있습니다. 위의 응답처럼 직접 작성하지 않은 텍스트는 `escape_markup`로 감싸서, 그 안의 `<`가 태그로 해석되지 않도록 하세요.

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts the global `--quiet` (`-q`) and `--verbose` (`-v`) options. You may repeat `-v` up to three times for more detail: -->
모든 명령은 전역 옵션 `--quiet`(`-q`) 및 `--verbose`(`-v`)를 지원합니다. 더 자세한 정보를 보려면 `-v`를 최대 세 번까지 반복할 수 있습니다:

```shell
cargo run -- users:import -v
cargo run -- users:import -vvv
cargo run -- users:import --quiet
```

<!-- Write detail lines with `verbose`, `very_verbose`, and `debug`. Each one shows only at its level or higher: -->
`verbose`, `very_verbose`, `debug`로 상세 정보 줄을 출력하세요. 각 줄은 해당 수준 이상에서만 표시됩니다:

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

<!--
| Option | Shows |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures |
| None | Ordinary messages, results, and progress |
| `-v` | Also `verbose` lines |
| `-vv` | Also `very_verbose` lines |
| `-vvv` | Also `debug` lines |
-->
| 옵션 | 표시 내용 |
| --- | --- |
| `-q`, `--quiet` | `console.error` 및 명령 실패 |
| 없음 | 일반 메시지, 결과 및 진행 상황 |
| `-v` | `verbose` 줄도 표시 |
| `-vv` | `very_verbose` 줄도 표시 |
| `-vvv` | `debug` 줄도 표시 |

<!-- When a detail is expensive to produce, check the level first: -->
상세 정보를 생성하는 데 비용이 많이 든다면 먼저 레벨을 확인하세요:

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

<!-- `is_very_verbose`, `is_debug`, and `is_quiet` check the other levels. -->
`is_very_verbose`, `is_debug`, `is_quiet`는 다른 레벨을 확인합니다.

<a name="prompting-for-input"></a>
<!-- ## Prompting for input -->
## Prompting for input

<!-- Some commands need answers from the person running them, such as the name and email of a user to create. `ask` asks a question, `password` asks for hidden input, and `confirm` asks a yes-or-no question: -->
일부 명령은 생성할 사용자의 이름과 이메일처럼 명령을 실행하는 사람의 답변이 필요합니다. `ask`는 질문을 하고, `password`는 입력 내용이 표시되지 않는 입력을 요청하며, `confirm`는 예 또는 아니요로 답하는 질문을 합니다:

```rust
use laravel::console::{Console, command};
use laravel::model::create;

use crate::models::User;

/// Create a user.
#[command("user:create")]
pub async fn create_user(console: &mut Console) -> laravel::Result<()> {
    let name = console.ask("What is the user's name?").required(true).await?;
    let email = console.ask("What is their email address?").required(true).await?;
    let password = console.password("Choose a password").required(true).await?;

    if !console.confirm("Create the user?").default(true).await? {
        return Ok(());
    }

    create!(User { name: &name, email: &email, password: &password }).await?;

    console.success("User created.");

    Ok(())
}
```

<!-- `ask` and `password` return a `String`, and `confirm` returns a `bool`. A prompt may have a `default`, which the user accepts by pressing Enter: -->
`ask`와 `password`는 `String`를 반환하고, `confirm`는 `bool`를 반환합니다. 프롬프트에는 `default`를 지정할 수 있으며, 사용자는 Enter를 눌러 이를 수락합니다:

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

<!-- When the user presses Ctrl+C, the prompt returns `PromptError::Cancelled`. If you pass that error on with `?`, the command exits with status `130` without reporting a failure. -->
사용자가 Ctrl+C를 누르면 프롬프트는 `PromptError::Cancelled`를 반환합니다. 이 오류를 `?`로 전파하면 명령은 실패를 보고하지 않고 상태 코드 `130`로 종료됩니다.

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- `required(true)` rejects an empty answer. For other checks, add a `validate` callback that returns an error message to show the user: -->
`required(true)`는 빈 답변을 거부합니다. 다른 검사를 수행하려면 사용자에게 표시할 오류 메시지를 반환하는 `validate` 콜백을 추가하세요:

```rust
let email = console.ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') { Ok(()) } else { Err("Enter an email address.") }
    })
    .await?;

let password = console.password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 { Ok(()) } else { Err("Use at least eight characters.") }
    })
    .await?;
```

<!-- On a terminal, the user corrects the answer and tries again. The callback can't be async, so load anything it checks against, such as the emails already taken, before you ask. `placeholder` shows a hint in the empty field without making it the default. -->
터미널에서는 사용자가 답변을 수정하고 다시 시도합니다. 콜백은 비동기일 수 없으므로 이미 사용 중인 이메일과 같이 검사에 대조할 데이터는 질문하기 전에 불러오세요. `placeholder`는 빈 필드에 힌트를 표시하지만 이를 기본값으로 설정하지는 않습니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- `choice` shows a menu that the user picks from with the arrow keys, and `multiselect` lets them pick several with the space bar. With string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`: -->
`choice`는 사용자가 화살표 키로 선택할 수 있는 메뉴를 표시하고, `multiselect`는 스페이스바로 여러 항목을 선택할 수 있게 합니다. 선택 항목이 문자열이면 `choice`는 `String`를 반환하고 `multiselect`는 `Vec<String>`를 반환합니다:

```rust
let queue = console.choice("Which queue?", ["default", "high"]).default("default").await?;

let roles = console.multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

<!-- A default is one of the options, not an index. Add `.searchable()` to either menu to filter the options as the user types, and `.required(true)` to require at least one selection from a `multiselect`. -->
기본값은 인덱스가 아니라 옵션 중 하나입니다. 두 메뉴 모두 `.searchable()`를 추가하면 사용자가 입력할 때 옵션을 필터링할 수 있고, `.required(true)`를 추가하면 `multiselect`에서 하나 이상 선택하도록 요구할 수 있습니다.

<!-- When an option's label should differ from the value you get back, pass `Choice` options. Each one may also carry a hint. A `Choice` keeps its value's type, so a menu may return your own enum: -->
옵션의 레이블이 반환받는 값과 달라야 한다면 `Choice` 옵션을 전달하세요. 각 옵션에는 힌트도 포함할 수 있습니다. `Choice`는 값의 타입을 유지하므로 메뉴에서 직접 정의한 열거형을 반환할 수 있습니다:

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console.choice("Which environment?", [
    Choice::new(Environment::Production, "Production").hint("Live customer traffic"),
    Choice::new(Environment::Staging, "Staging").hint("Testing environment"),
])
    .default(Environment::Staging)
    .await?;
```

<!-- Defaults, validation, and test answers all use the values, never the labels. -->
기본값, 유효성 검사, 테스트 응답은 모두 값을 사용하며, 레이블은 절대 사용하지 않습니다.

<a name="autocomplete-and-multiline-answers"></a>
<!-- ### Autocomplete and multiline answers -->
### Autocomplete and multiline answers

<!-- `ask` may suggest answers as the user types, from a list or from a closure that receives what they've typed so far: -->
`ask`는 사용자가 입력하는 동안 목록이나 지금까지 입력한 내용을 받는 클로저에서 응답을 제안할 수 있습니다:

```rust
let language = console.ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console.ask("Which user?")
    .autocomplete(move |input: &str| {
        emails.iter().filter(|email| email.starts_with(input)).cloned().collect()
    })
    .await?;
```

<!-- Suggestions don't restrict the answer, so add validation if the answer must be one of them. The closure runs on every keystroke, so keep it fast. -->
제안은 응답을 제한하지 않으므로, 응답이 반드시 제안 중 하나여야 한다면 유효성 검사를 추가하세요. 클로저는 키를 누를 때마다 실행되므로 빠르게 실행되도록 하세요.

<!-- For a longer answer, add `multiline`. Enter inserts a newline, then **Escape** previews the answer and **Enter** submits it: -->
더 긴 응답을 입력하려면 `multiline`를 추가하세요. Enter를 누르면 줄바꿈이 삽입되고, 이후 **Escape**를 누르면 응답을 미리 보고 **Enter**를 누르면 제출합니다:

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or a cron job runs your command, no one is there to answer its prompts. Pass `--no-interaction`, or `-n`, to answer every prompt with its default. The console does the same when no one is at a terminal. Every prompt needs a `.default(..)` in this mode, including confirmations. Otherwise, the command fails with `PromptError::NonInteractive`. -->
배포 스크립트나 cron 작업이 명령을 실행할 때는 프롬프트에 응답할 사람이 없습니다. 모든 프롬프트에 기본값으로 응답하려면 `--no-interaction` 또는 `-n`를 전달하세요. 터미널에 아무도 없을 때도 콘솔은 동일하게 동작합니다. 이 모드에서는 확인 프롬프트를 포함한 모든 프롬프트에 `.default(..)`가 필요합니다. 그렇지 않으면 명령이 `PromptError::NonInteractive` 오류로 실패합니다.

<!-- Quiet mode doesn't skip prompts, so pass both options for unattended runs: -->
조용한 모드에서는 프롬프트를 건너뛰지 않으므로, 무인 실행 시에는 두 옵션을 모두 전달하세요:

```shell
cargo run -- user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of rows, a progress bar tells the person running it how far along it is. Show a progress bar when you know how much work is left, or a spinner when you don't. This command deletes every unpublished draft, advancing the bar after each one: -->
명령이 수천 개의 행을 처리할 때 진행률 표시줄은 명령을 실행한 사람에게 작업이 얼마나 진행되었는지 알려 줍니다. 남은 작업량을 알고 있다면 진행률 표시줄을, 모른다면 스피너를 표시하세요. 이 명령은 게시되지 않은 모든 초안을 삭제하고, 하나씩 삭제할 때마다 표시줄을 진행시킵니다:

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;
    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

<!-- A spinner works the same way, without a total: -->
스피너도 전체 작업량 없이 같은 방식으로 작동합니다:

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

<!-- `message` changes a display's label, and `hint` shows subdued text below it. End a display with `finish`, `cancel`, or `fail`. These change only what's shown. To set the exit status, return a status or an error from your command. -->
`message`는 표시 요소의 레이블을 변경하고, `hint`는 그 아래에 흐리게 표시된 텍스트를 보여 줍니다. `finish`, `cancel` 또는 `fail`로 표시를 종료하세요. 이들은 화면에 표시되는 내용만 변경합니다. 종료 상태를 설정하려면 명령에서 상태 또는 오류를 반환하세요.

<!-- A progress display borrows the console until it ends, so ask your prompts before you start one. -->
진행 상황 표시는 종료될 때까지 콘솔을 빌리므로, 표시를 시작하기 전에 프롬프트로 질문하세요.

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `progress_each` runs a callback for each item in a collection, and advances the bar after each one. It returns the callbacks' results, in order. This loop does the same work as `posts:prune` above: -->
`progress_each`는 컬렉션의 각 항목에 대해 콜백을 실행하고, 각 콜백 실행 후 표시줄을 진행시킵니다. 콜백의 결과는 순서대로 반환합니다. 이 루프는 위의 `posts:prune`와 같은 작업을 수행합니다:

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;

console.progress_each("Deleting drafts", drafts, async |draft, mut progress| {
    progress.message(format!("Deleting {}", draft.title));

    draft.delete().await
}).await?;
```

<!-- The collection must know its length, such as a `Vec`, an array, or a range. The first error stops the loop, and `progress_each` returns it. -->
컬렉션은 `Vec`, 배열, 범위처럼 자신의 길이를 알고 있어야 합니다. 첫 번째 오류가 발생하면 루프가 중단되고, `progress_each`가 해당 오류를 반환합니다.

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- `spin` shows a spinner while an async closure runs, and returns the closure's result: -->
`spin`는 비동기 클로저가 실행되는 동안 스피너를 표시하고, 클로저의 결과를 반환합니다:

```rust
let users = console.spin("Loading users...", async || User::all().await).await?;
```

<!-- If the closure fails, the spinner shows the failure, and `spin` returns the error. -->
클로저가 실패하면 스피너에 실패가 표시되고, `spin`가 오류를 반환합니다.

<!-- To show several bars and spinners at once, under one heading, use `progress_group`. -->
여러 진행률 표시줄과 스피너를 하나의 제목 아래에 한꺼번에 표시하려면 `progress_group`을 사용하세요.

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C, or when a process manager asks it to stop with `SIGTERM`. By default, the command stops at once. To finish the current piece of work first, `trap` the signal and stop when the work is done. This version of `posts:prune` deletes drafts a page at a time, and stops after the page it's on: -->
누군가 Ctrl+C를 누르거나 프로세스 관리자가 `SIGTERM`으로 중지를 요청하면 운영 체제는 명령에 시그널을 보냅니다. 기본적으로 명령은 즉시 중지됩니다. 현재 작업을 먼저 마치려면 시그널을 `trap`하고 작업이 끝나면 중지하세요. 이 버전의 `posts:prune`은 초안을 한 페이지씩 삭제하고, 현재 페이지를 처리한 뒤 중지합니다:

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::{Console, Signal, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let stopping = Arc::new(AtomicBool::new(false));
    let stop = Arc::clone(&stopping);

    console.trap([Signal::Interrupt, Signal::Terminate], move |_| stop.store(true, Ordering::Relaxed))?;

    let mut pages = Post::query().filter(Post::published_at.is_null()).chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if stopping.load(Ordering::Relaxed) {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

<!-- The callback runs on the command's task while the command awaits, so keep it short: set a flag, and do the cleanup in the command. A trapped signal doesn't stop the command or set its exit status. This command returns `Ok(130)` when it stops early, the status a shell gives a command that Ctrl+C stops, so a script that runs it can tell the drafts aren't all deleted. -->
콜백은 명령이 대기하는 동안 명령의 태스크에서 실행되므로 짧게 유지하세요. 플래그를 설정하고 정리 작업은 명령에서 수행하세요. 포착한 시그널은 명령을 중지하거나 종료 상태를 설정하지 않습니다. 이 명령은 조기에 중지할 때 `Ok(130)`을 반환합니다. 이는 Ctrl+C로 중지된 명령에 셸이 부여하는 상태이므로, 이 명령을 실행하는 스크립트는 초안이 모두 삭제되지는 않았다는 것을 알 수 있습니다.

<!-- `Signal::Interrupt` is Ctrl+C on every platform. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`. -->
`Signal::Interrupt`은 모든 플랫폼에서 Ctrl+C에 해당합니다. Unix에서는 `Terminate`, `Hangup`, `Quit`, `User1`, `User2`도 포착할 수 있습니다.

<!-- To stop waiting on a single piece of work instead, `select!` on `console.shutdown()`, which completes on Ctrl+C or `SIGTERM`. -->
대신 단일 작업에 대한 대기를 중단하려면 Ctrl+C 또는 `SIGTERM`에서 완료되는 `console.shutdown()`에 대해 `select!`을 사용하세요.

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Some commands never finish on their own. A command that fetches your feeds every five minutes runs until you stop it, as `serve` and `queue:work` do. Laravel runs every command inside a `command` [span](logging.md#command-context) that lasts as long as the command does. Under a command that never ends, the span stays open for the life of the process, and everything the command does becomes part of one [trace](tracing.md) that never finishes. Add `long_running` to the attribute and the command runs without the span: -->
일부 명령은 스스로 종료되지 않습니다. 5분마다 피드를 가져오는 명령은 `serve` 및 `queue:work`처럼 사용자가 중지할 때까지 실행됩니다. Laravel은 모든 명령을 명령의 실행 시간만큼 유지되는 `command` [span](logging.md#command-context) 안에서 실행합니다. 끝나지 않는 명령에서는 스팬이 프로세스가 살아 있는 동안 계속 열려 있고, 명령이 수행하는 모든 작업이 끝나지 않는 하나의 [trace](tracing.md)에 포함됩니다. 속성에 `long_running`을 추가하면 명령이 스팬 없이 실행됩니다:

```rust
use laravel::console::command;
use laravel::prelude::*;
use laravel::task;

use crate::feeds;

/// Fetch new posts from every feed until stopped.
#[command("feeds:watch", long_running)]
pub async fn watch_feeds() -> laravel::Result<()> {
    loop {
        feeds::refresh().await?;

        task::sleep(5.minutes()).await;
    }
}
```

<!-- On a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the impl. -->
[command struct](#command-structs)에서는 impl에 `#[laravel::console::command(long_running)]`을 작성하세요.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- A command, or a [scheduled callback](scheduling.md), may start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, as a handler does. When the command finishes, the application waits for that work before the process exits. This `posts:announce` command tells a webhook about a post in the background, so the command reports back right away: -->
명령이나 [scheduled callback](scheduling.md)은 핸들러와 마찬가지로 `task::background` 또는 `event::dispatch_background`으로 [background work](tasks.md#managed-background-work)을 시작할 수 있습니다. 명령이 끝나면 애플리케이션은 프로세스가 종료되기 전에 해당 작업이 끝나기를 기다립니다. 이 `posts:announce` 명령은 백그라운드에서 웹훅에 게시물 정보를 전달하므로 명령은 즉시 응답합니다:

```rust
use laravel::console::{Console, command};
use laravel::http::client;
use laravel::task;
use serde_json::json;

use crate::models::Post;

/// Announce a published post to the newsletter service.
#[command("posts:announce")]
pub async fn announce_post(id: i64, console: &mut Console) -> laravel::Result<()> {
    let post = Post::find_or_fail(id).await?;
    let title = post.title.clone();

    task::background(async move {
        client::post("https://example.com/webhooks/announcements")
            .json(json!({ "post_id": post.id, "title": post.title }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    console.success(format!("Announcing `{title}`."));

    Ok(())
}
```

<!-- The wait lasts up to `SERVER_SHUTDOWN_TIMEOUT`, 20 seconds by default, and Ctrl+C or `SIGTERM` cuts it short. Background failures go to your [exception handler](errors.md#reporting-errors), but don't change the command's exit status. -->
대기는 최대 `SERVER_SHUTDOWN_TIMEOUT`까지 지속되며, 기본값은 20초입니다. Ctrl+C 또는 `SIGTERM`로 대기를 조기에 종료할 수 있습니다. 백그라운드 작업의 실패는 [exception handler](errors.md#reporting-errors)에 기록되지만, 명령의 종료 상태는 변경하지 않습니다.

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To run a command in a test, call `command` with the command line, as you'd type it after `cargo run --`: -->
테스트에서 명령을 실행하려면 `cargo run --` 뒤에 입력할 명령줄을 `command`에 전달하여 호출하세요:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let post = create!(Post { title: "My first post", user: &user }).await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

<!-- The command runs in the test's process, and the result captures stdout and stderr separately. `line` and tables go to stdout, so check them with `assert_output_contains`. Messages, notes, and progress go to stderr, so check them with `assert_error_output_contains`. `assert_exit_code` and `assert_failed` check the exit status. -->
명령은 테스트의 프로세스에서 실행되며, 결과에는 stdout과 stderr가 별도로 캡처됩니다. `line`과 표는 stdout으로 출력되므로 `assert_output_contains`로 확인하세요. 메시지, 참고 사항, 진행 상황은 stderr로 출력되므로 `assert_error_output_contains`로 확인하세요. `assert_exit_code`과 `assert_failed`는 종료 상태를 확인합니다.

<!-- The test splits the command line as a shell would, without running one. To pass exact arguments, use `command_args(["posts:publish", "42", "--force"])`. -->
테스트는 셸을 실행하지 않고도 셸과 같은 방식으로 명령줄을 분리합니다. 정확한 인수를 전달하려면 `command_args(["posts:publish", "42", "--force"])`를 사용하세요.

<!-- To answer prompts, script the answers before you await the command. The answers must match the questions, in the order the command asks them: -->
프롬프트에 응답하려면 명령을 await하기 전에 응답을 미리 지정하세요. 응답은 명령이 질문하는 순서대로 각 질문과 일치해야 합니다:

```rust
#[laravel::test]
async fn it_creates_a_user(app: Application) {
    app.command("user:create")
        .expects_question("What is the user's name?", "Taylor")
        .expects_question("What is their email address?", "taylor@laravel.com")
        .expects_password("Choose a password", "secret-password")
        .expects_confirmation("Create the user?", true)
        .await
        .assert_successful();
}
```

<!-- Use `expects_choice` and `expects_multiselect` for menus, with the menu's values, such as `Environment::Staging`. Once you script one answer, script them all. The test fails on an unanswered expectation, a prompt you didn't expect, or an answer that fails validation. Without any scripted answers, each prompt uses its default. -->
메뉴에는 `expects_choice`과 `expects_multiselect`를 사용하고, `Environment::Staging` 같은 메뉴의 값을 전달하세요. 응답을 하나라도 미리 지정했다면 모든 응답을 지정해야 합니다. 응답하지 않은 예상 질문, 예상하지 않은 프롬프트 또는 유효성 검사를 통과하지 못한 응답이 있으면 테스트가 실패합니다. 미리 지정한 응답이 없으면 각 프롬프트는 기본값을 사용합니다.

<!-- To test a trap, send a simulated signal with `sends_signal`: -->
트랩을 테스트하려면 `sends_signal`로 모의 시그널을 보내세요:

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

<!-- Tests don't wait for a command's [background work](#background-work). -->
테스트는 명령의 [background work](#background-work)를 기다리지 않습니다.

<!--
> [!WARNING]
> Commands do their real work in tests. `key:generate` without `--show` writes the `.env` file in the working directory, for example. `serve` can't run in a test, so test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> 명령은 테스트에서 실제 작업을 수행합니다. 예를 들어, `--show` 없이 `key:generate`을 실행하면 작업 디렉터리에 `.env` 파일을 씁니다. `serve`은 테스트에서 실행할 수 없으므로, 대신 [HTTP tests](testing.md#making-requests)으로 라우트를 테스트하세요.
