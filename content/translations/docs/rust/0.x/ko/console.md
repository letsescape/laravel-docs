<!-- # Console -->
# Console

- [Introduction](#introduction)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
    - [Isolatable commands](#isolatable-commands)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Searching](#searching)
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

<!-- Not every task in your application begins with an HTTP request. You may need to import a CSV file nightly, prune stale drafts, or repair data in production. Console commands handle these tasks directly from your application's binary, with full access to your configuration, services, and models. -->
애플리케이션의 모든 작업이 HTTP 요청에서 시작하는 것은 아닙니다. 매일 밤 CSV 파일을 가져오거나, 오래된 초안을 정리하거나, 운영 데이터를 복구해야 할 수 있습니다. 콘솔 명령어는 설정, 서비스, 모델에 모두 접근하면서 애플리케이션 바이너리에서 직접 이런 작업을 처리합니다.

<!-- Running your application binary with no command starts the HTTP server. Passing a command name executes that command instead. While you develop, run commands through the [Laravel CLI](installation.md#installing-the-laravel-cli), which compiles your application and then runs the command you name. It shows the compiler's output only when the build fails: -->
명령어 없이 애플리케이션 바이너리를 실행하면 HTTP 서버가 시작됩니다. 명령어 이름을 전달하면 해당 명령어를 실행합니다. 개발 중에는 애플리케이션을 컴파일한 후 지정한 명령어를 실행하는 [Laravel CLI](installation.md#installing-the-laravel-cli)를 사용하세요. 빌드가 실패한 경우에만 컴파일러 출력을 표시합니다.

```shell
laravel serve                # serve the application
laravel route:list           # run a command
laravel list                 # list every command
laravel help route:list      # show a command's help
```

<!-- In production, you run the binary you built with the same arguments (`./app migrate --force`). -->
프로덕션에서는 빌드한 바이너리를 동일한 인수로 실행합니다(`./app migrate --force`).

<!-- Every command boots your application and executes inside an [application context](context.md), so `config`, `resolve`, URL helpers, and your [log channels](logging.md) work as they do in HTTP handlers. Because there is no incoming HTTP request, session and request helpers are not available. -->
모든 명령은 애플리케이션을 부팅하고 [application context](context.md) 내에서 실행되므로, `config`, `resolve`, URL 헬퍼 및 [log channels](logging.md)은 HTTP 핸들러에서와 동일하게 작동합니다. 들어오는 HTTP 요청이 없으므로 세션 및 요청 헬퍼는 사용할 수 없습니다.

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Beyond the built-in commands, you can write your own. New applications place each command in its own file under `src/console/`. Define a command by annotating an async function with `#[command]` and its name. Its parameters define the command's input, parsed into typed values by [clap](https://docs.rs/clap/latest/clap/_derive/). For example, this command publishes a draft post: -->
내장 명령어 외에 직접 명령어를 작성할 수 있습니다. 새 애플리케이션은 `src/console/` 아래 개별 파일에 명령어를 둡니다. 비동기 함수에 `#[command]`와 이름을 붙여 정의합니다. 함수 파라미터가 명령어 입력을 정의하며 [clap](https://docs.rs/clap/latest/clap/_derive/)이 타입이 있는 값으로 파싱합니다. 예를 들어 다음 명령어는 초안 게시물을 발행합니다.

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

<!-- The function's doc comment becomes the description shown in `list` and `--help`, and each argument's doc comment documents that argument. Laravel [discovers command functions](#registering-commands) automatically, so you can run the command immediately: -->
함수의 문서 주석은 `list`와 `--help`에 표시되는 설명이 되고, 각 인수의 문서 주석은 해당 인수의 설명이 됩니다. Laravel이 명령어 함수를 자동 탐색하므로 바로 실행할 수 있습니다([discovers command functions](#registering-commands)).

```shell
laravel posts:publish 42 --force
laravel posts:publish --help
```

<!-- In addition to CLI arguments, a command may accept `&mut Console` for output and prompts, [services](container.md) via `Inject<T>`, [config sections](configuration.md#your-own-config-sections) via `Section<T>`, and `&Application`, in any order. These injected parameters are excluded from command-line parsing. For example, the included `inspire` command takes `Inject<Inspiring>` to retrieve its quotes. -->
명령어는 CLI 인수 외에 출력과 프롬프트를 위한 `&mut Console`, `Inject<T>`를 통한 [services](container.md), `Section<T>`를 통한 [config sections](configuration.md#your-own-config-sections), `&Application`을 순서에 관계없이 받을 수 있습니다. 이 주입 파라미터는 명령줄 파싱에서 제외합니다. 예를 들어 기본 제공되는 `inspire` 명령어는 명언을 얻기 위해 `Inject<Inspiring>`을 받습니다.

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- A plain parameter like `id` above defines a positional argument. `#[arg(..)]` supports any of clap's [argument attributes](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), including `long` for named options, `short` for single-letter flags, and `default_value_t` for default values. This version of `posts:publish` accepts multiple IDs and a `--min-votes` option: -->
위의 `id` 같은 일반 파라미터는 위치 인수를 정의합니다. `#[arg(..)]`는 이름 있는 옵션의 `long`, 한 글자 플래그의 `short`, 기본값의 `default_value_t`를 포함한 clap의 모든 [argument attributes](https://docs.rs/clap/latest/clap/_derive/#arg-attributes)를 지원합니다. 다음 `posts:publish`는 여러 ID와 `--min-votes` 옵션을 받습니다.

```rust
use laravel::console::{Console, command};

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

<!-- Clap converts snake-case parameter names into kebab-case flags: -->
Clap은 스네이크 케이스 파라미터 이름을 케밥 케이스 플래그로 변환합니다.

```shell
laravel posts:publish 3 7 12 -f --min-votes=10
```

<!-- Each parameter's Rust type determines how clap parses it: -->
각 매개변수의 Rust 타입에 따라 clap이 해당 매개변수를 파싱하는 방식이 결정됩니다:

<!--
| Type | Command-line behavior |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | Required value. |
| `Option<T>` | Optional value. |
| `bool` with `#[arg(long)]` | Boolean switch (`--force`). |
| `Vec<T>` | Repeated value (`--tag rust --tag laravel`). |
| Enum deriving `clap::ValueEnum` with `#[arg(value_enum)]` | One of the enum's variants, listed in `--help`. |
| Struct deriving `clap::Args` with `#[command(flatten)]` | Shared group of options reused across commands. |
-->
| 타입 | 명령줄 동작 |
| --- | --- |
| `i64`, `String`, `PathBuf` 및 기타 파싱되는 타입 | 필수 값. |
| `Option<T>` | 선택적 값. |
| `#[arg(long)]`이 있는 `bool` | 불리언 스위치(`--force`). |
| `Vec<T>` | 반복되는 값(`--tag rust --tag laravel`). |
| `#[arg(value_enum)]`을 사용하여 `clap::ValueEnum`을 derive하는 열거형 | `--help`에 나열된 열거형의 배리언트 중 하나. |
| `#[command(flatten)]`을 사용하여 `clap::Args`을 derive하는 구조체 | 여러 명령에서 재사용되는 공통 옵션 그룹. |

<!-- Command-level attributes, like aliases, follow the command name. Any of clap's [command attributes](https://docs.rs/clap/latest/clap/_derive/#command-attributes) are supported: -->
별칭과 같은 명령 수준 속성은 명령 이름 뒤에 옵니다. clap의 모든 [command attributes](https://docs.rs/clap/latest/clap/_derive/#command-attributes)이 지원됩니다:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

<!-- To derive clap traits, import `clap` from `laravel::console` rather than adding a separate `clap` dependency to your `Cargo.toml`. -->
clap 트레이트를 derive하려면 `Cargo.toml`에 별도 `clap` 의존성을 추가하는 대신 `laravel::console`에서 `clap`을 가져오세요.

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command returning `()` or `Ok(())` exits with status `0`. To return a specific exit code, return `u8` or `laravel::Result<u8>`. For example, this command exits with status `1` if the post is already published: -->
`()` 또는 `Ok(())`를 반환하는 명령어는 상태 `0`으로 종료합니다. 특정 종료 코드를 사용하려면 `u8` 또는 `laravel::Result<u8>`를 반환하세요. 예를 들어 다음 명령어는 게시물이 이미 발행됐으면 상태 `1`로 종료합니다.

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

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

<!-- If a command returns `Err` or panics, Laravel prints the error to stderr, reports it through your [error handler](errors.md#reporting-errors), and exits with status `1`. In the example above, `find_or_fail` returns an error when the post does not exist, so propagating it with `?` handles missing records cleanly. -->
명령어가 `Err`를 반환하거나 패닉을 일으키면 Laravel이 stderr에 오류를 출력하고 [error handler](errors.md#reporting-errors)로 보고한 뒤 상태 `1`로 종료합니다. 위 예제에서 `find_or_fail`은 게시물이 없으면 오류를 반환하므로 `?`로 전파하면 없는 레코드를 깔끔하게 처리할 수 있습니다.

<a name="command-structs"></a>
<!-- ### Command structs -->
### Command structs

<!-- If you prefer organizing a command's input in a struct, derive `clap::Parser` on the struct and place `#[laravel::console::command]` on the `impl` block containing its `handle` method. The struct's fields define the CLI arguments, and `handle` accepts the same injected parameters as a command function: -->
명령어 입력을 구조체로 구성하고 싶다면 구조체에 `clap::Parser`를 derive하고 `handle` 메서드가 포함된 `impl` 블록에 `#[laravel::console::command]`를 붙이세요. 구조체 필드가 CLI 인수를 정의하며 `handle`은 명령어 함수와 같은 주입 파라미터를 받습니다.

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

<!-- Unlike command functions, command structs must be [registered explicitly](#registering-commands). -->
명령어 함수와 달리 명령어 구조체는 명시적으로 등록해야 합니다([registered explicitly](#registering-commands)).

<a name="isolatable-commands"></a>
<!-- ### Isolatable commands -->
### Isolatable commands

<!-- Sometimes you may want to ensure that only one instance of a command can run at a time. To opt a command into isolation, add `isolatable` to the `#[command]` attribute on a command function or a command struct's `impl` block: -->
명령어의 인스턴스가 한 번에 하나만 실행되도록 해야 할 때가 있습니다. 명령어에 격리를 적용하려면 명령어 함수 또는 명령어 구조체의 `impl` 블록에 있는 `#[command]` 속성에 `isolatable`을 추가합니다:

```rust
use laravel::console::command;

#[command("posts:publish", isolatable)]
async fn publish_posts() {
    // ...
}
```

<!--
> [!WARNING]
> To coordinate locks across separate processes or servers, configure a shared cache store like `database` or `redis` as your application's default cache driver. The default `memory` store only coordinates runs within a single process.
-->
> [!WARNING]
> 별도의 프로세스나 서버 간에 락을 조정하려면 `database` 또는 `redis`와 같은 공유 캐시 스토어를 애플리케이션의 기본 캐시 드라이버로 설정합니다. 기본 `memory` 스토어는 단일 프로세스 내의 실행만 조정합니다.

<!-- Marking a command as `isolatable` automatically adds an `--isolated` option to the command without you having to declare it yourself. When you run the command with `--isolated`, Laravel tries to acquire an [atomic lock](cache.md#atomic-locks) using your application's default cache store: -->
명령어를 `isolatable`로 표시하면 직접 선언하지 않아도 명령어에 `--isolated` 옵션이 자동으로 추가됩니다. `--isolated` 옵션으로 명령어를 실행하면 Laravel은 애플리케이션의 기본 캐시 스토어를 사용하여 [atomic lock](cache.md#atomic-locks)을 획득하려고 시도합니다:

```shell
laravel posts:publish --isolated
```

<!-- If another instance of the command is already running, Laravel prints `The [posts:publish] command is already running.` and skips executing the handler. Without the `--isolated` flag, the command runs normally without checking or acquiring the lock. -->
명령어의 다른 인스턴스가 이미 실행 중이면 Laravel은 `The [posts:publish] command is already running.` 메시지를 출력하고 핸들러 실행을 건너뜁니다. `--isolated` 플래그가 없으면 락을 확인하거나 획득하지 않고 명령어가 정상적으로 실행됩니다.

<!-- If you want a command to always acquire the lock on every run without callers needing to pass `--isolated`, use `isolated` instead of `isolatable`: -->
호출자가 `--isolated`를 전달하지 않아도 명령어가 실행될 때마다 항상 락을 획득하도록 하려면 `isolatable` 대신 `isolated`를 사용합니다:

```rust
use laravel::console::command;

#[command("posts:publish", isolated)]
async fn publish_posts() {
    // ...
}
```

<a name="customizing-the-exit-code"></a>
<!-- #### Customizing the exit code -->
#### Customizing the exit code

<!-- By default, when an isolated command is skipped because another instance is already running, it still exits with status code `0` (success). If a script or monitoring job needs to know that the command was skipped, you can pass a custom exit code (between `0` and `255`) to the `--isolated` option: -->
기본적으로 격리된 명령어가 다른 인스턴스의 실행으로 인해 건너뛰어져도 상태 코드 `0`(성공)으로 종료됩니다. 스크립트나 모니터링 잡에서 명령어가 건너뛰어졌는지 알아야 한다면 `--isolated` 옵션에 사용자 지정 종료 코드(`0`부터 `255`까지)를 전달할 수 있습니다:

```shell
laravel posts:publish --isolated=12
```

<a name="lock-id"></a>
<!-- #### Lock ID -->
#### Lock ID

<!-- By default, Laravel keys the lock on the command's name, so only one instance of the command can run at a time regardless of its arguments. Sometimes you may want to allow concurrent runs for different inputs, such as letting two different teams run `users:import` at the same time while still preventing duplicate imports for the same team. -->
기본적으로 Laravel은 명령어 이름을 락의 키로 사용하므로 인수와 관계없이 한 번에 하나의 명령어 인스턴스만 실행할 수 있습니다. 같은 팀의 중복 가져오기는 방지하면서 서로 다른 두 팀이 동시에 `users:import`를 실행하도록 허용하는 등, 입력이 다르면 동시 실행을 허용하고 싶을 때가 있습니다.

<!-- On a command struct, define an `isolatable_id` method returning a value that scopes the lock (any type implementing `Display`): -->
명령어 구조체에서 락의 범위를 지정하는 값을 반환하는 `isolatable_id` 메서드를 정의합니다(`Display`를 구현하는 모든 타입 가능):

```rust
use laravel::console::clap;

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    team: u64,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolatable_id(&self) -> u64 {
        self.team
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="lock-expiration"></a>
<!-- #### Lock expiration -->
#### Lock expiration

<!-- Laravel automatically releases the lock as soon as your command finishes, even if it returns an error. If the process is killed or interrupted before it can release the lock, the lock expires automatically after one hour. -->
Laravel은 명령어가 오류를 반환하더라도 실행이 끝나는 즉시 락을 자동으로 해제합니다. 락을 해제하기 전에 프로세스가 강제 종료되거나 중단되면 락은 한 시간 후에 자동으로 만료됩니다.

<!-- For a command that runs every few minutes, an hour is a long time to stay blocked after a crash. To change that fallback expiration, add `isolated_for` to the `#[command]` attribute. Choose a duration longer than the command's expected runtime, since another instance can start once the lock expires: -->
몇 분마다 실행되는 명령어가 비정상 종료된 후 한 시간 동안 차단되는 것은 긴 시간입니다. 이 대체 만료 시간을 변경하려면 `#[command]` 속성에 `isolated_for`를 추가합니다. 잠금이 만료되면 다른 인스턴스가 시작될 수 있으므로 명령어의 예상 실행 시간보다 긴 기간을 선택합니다:

```rust
use laravel::console::command;

#[command("feeds:sync", isolated, isolated_for = 10.minutes())]
async fn sync_feeds() {
    // ...
}
```

<!-- If the expiration depends on the command's arguments, define an `isolated_for` method on a [command struct](#command-structs) instead. For example, you may give a full import more time than an incremental one: -->
만료 시간이 명령어의 인수에 따라 달라진다면 대신 [command struct](#command-structs)에 `isolated_for` 메서드를 정의합니다. 예를 들어 전체 가져오기에 증분 가져오기보다 더 긴 시간을 줄 수 있습니다:

```rust
use laravel::console::clap;
use laravel::time::{Span, ToSpan};

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    #[arg(long)]
    full: bool,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolated_for(&self) -> Span {
        if self.full { 2.hours() } else { 15.minutes() }
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Laravel automatically discovers and registers every `#[command]` function in your application's `app` crate, regardless of which module it lives in, as long as the module is declared with `mod`. -->
모듈을 `mod`로 선언했다면 Laravel은 애플리케이션의 `app` 크레이트 안 어느 모듈에 있든 모든 `#[command]` 함수를 자동 탐색하고 등록합니다.

<!-- Register [command structs](#command-structs) in `src/app.rs` using `commands.add`: -->
`src/app.rs`에서 `commands.add`로 [command structs](#command-structs)를 등록하세요.

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

<!-- Registering a command with the same name replaces the previous definition, allowing your application to override package or framework commands. Packages register their commands through their [service provider](packages.md#commands). -->
같은 이름으로 명령어를 등록하면 이전 정의를 대체하므로 패키지나 프레임워크 명령어를 재정의할 수 있습니다. 패키지는 [service provider](packages.md#commands)를 통해 명령어를 등록합니다.

<!-- To run console commands on a recurring schedule, configure them in the [task scheduler](scheduling.md). -->
콘솔 명령어를 정기적으로 실행하려면 [task scheduler](scheduling.md)에 설정하세요.

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- Commands write status messages and primary output to separate streams so piped output stays clean. Status messages go to stderr with colored markers: -->
명령어는 파이프로 전달하는 출력이 깔끔하게 유지되도록 상태 메시지와 주요 출력을 별도 스트림에 씁니다. 상태 메시지는 색상 표시와 함께 stderr로 보냅니다.

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

<!-- Primary output goes to stdout. Use `line` to print a plain line and `new_line` to print a blank line: -->
주요 출력은 stdout으로 보냅니다. `line`으로 일반 행을, `new_line`으로 빈 행을 출력하세요.

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

<!-- `table` also writes to stdout and wraps cells to fit the terminal width. Pass a header array and rows of matching length: -->
`table`도 stdout에 출력하며 터미널 너비에 맞게 셀을 줄바꿈합니다. 머리글 배열과 길이가 같은 행들을 전달하세요.

```rust
let users = User::all().await?;

console.table(
    ["Name", "Email"],
    users.iter().map(|user| [&user.name, &user.email]),
);
```

<!-- To display a titled message block on stderr (post-install instructions, for example), use `note`: -->
stderr에 제목이 있는 메시지 블록(예: 설치 후 안내)을 표시하려면 `note`을 사용하세요:

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To style parts of a line, use `markup`. Tags accept `fg`, `bg`, and `options` separated by semicolons, and `</>` closes the tag: -->
행 일부에 스타일을 적용하려면 `markup`을 사용하세요. 태그에 `fg`, `bg`, `options`를 세미콜론으로 구분해 지정하고 `</>`로 닫습니다.

```rust
use laravel::console::escape_markup;

console.markup(
    "<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>",
);

let name = console.ask("What is your name?").await?;

console.markup(format!(
    "<fg=sky-400>Hello, {}.</>",
    escape_markup(&name),
));
```

<!-- Colors accept ANSI names (`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors) (`emerald-400`), or hex codes (`#ff8800`). Always wrap untrusted or user-supplied text with `escape_markup` so `<` characters are not parsed as tags. -->
색상에는 ANSI 이름(`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors)(`emerald-400`) 또는 16진수 코드(`#ff8800`)를 사용할 수 있습니다. 신뢰할 수 없거나 사용자가 제공한 텍스트는 항상 `escape_markup`로 감싸서 `<` 문자가 태그로 해석되지 않도록 하세요.

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command supports the global `--quiet` (`-q`) and `--verbose` (`-v`) flags. Repeat `-v` up to three times to increase detail: -->
모든 명령어는 전역 `--quiet`(`-q`), `--verbose`(`-v`) 플래그를 지원합니다. `-v`를 최대 세 번 반복하면 출력이 더 자세해집니다.

```shell
laravel users:import -v
laravel users:import -vvv
laravel users:import --quiet
```

<!-- Write verbosity-gated messages using `verbose`, `very_verbose`, and `debug`. Each line prints only when the user passes that verbosity level or higher: -->
`verbose`, `very_verbose`, `debug`로 상세 수준에 따라 표시할 메시지를 작성하세요. 각 행은 사용자가 해당 수준 이상을 지정했을 때만 출력됩니다.

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

<!--
| Flag | Output shown |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures only. |
| None | Standard messages, output, and progress displays. |
| `-v` | Adds `verbose` lines. |
| `-vv` | Adds `very_verbose` lines. |
| `-vvv` | Adds `debug` lines. |
-->
| 플래그 | 표시되는 출력 |
| --- | --- |
| `-q`, `--quiet` | `console.error` 및 명령 실패만 표시. |
| 없음 | 표준 메시지, 출력 및 진행 상황 표시. |
| `-v` | `verbose` 줄을 추가로 표시합니다. |
| `-vv` | `very_verbose` 줄을 추가로 표시합니다. |
| `-vvv` | `debug` 줄을 추가합니다. |

<!-- When computing diagnostic output is expensive, check the verbosity level before doing the work: -->
진단 출력을 계산하는 비용이 크다면 작업 전에 상세 수준을 확인하세요.

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

<!-- Use `is_very_verbose`, `is_debug`, and `is_quiet` to check the other levels. -->
다른 수준은 `is_very_verbose`, `is_debug`, `is_quiet`으로 확인합니다.

<a name="prompting-for-input"></a>
<!-- ## Prompting for input -->
## Prompting for input

<!-- When a command needs interactive input from the person running it, such as the name and email of a new user, use `ask` for text, `password` for hidden input, and `confirm` for yes-or-no questions: -->
새 사용자의 이름과 이메일처럼 실행자의 대화형 입력이 필요하면 텍스트는 `ask`, 숨김 입력은 `password`, 예·아니요 질문은 `confirm`을 사용하세요.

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

    create!(User {
        name: &name,
        email: &email,
        password: &password,
    })
    .await?;

    console.success("User created.");

    Ok(())
}
```

<!-- `ask` and `password` return a `String`, while `confirm` returns a `bool`. You may provide a `default` that the user can accept by pressing Enter: -->
`ask`와 `password`는 `String`을, `confirm`은 `bool`을 반환합니다. Enter를 눌러 선택할 수 있는 `default`를 지정할 수 있습니다.

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

<!-- If the user presses Ctrl+C during a prompt, Laravel returns `PromptError::Cancelled`. Propagating it with `?` exits the command with status `130` without reporting an error. -->
프롬프트 도중 사용자가 Ctrl+C를 누르면 Laravel은 `PromptError::Cancelled`를 반환합니다. `?`로 전파하면 오류 보고 없이 상태 `130`으로 명령어를 종료합니다.

<!-- For destructive commands that should pause before running in production, call `confirm_to_proceed` with your command's `--force` flag. When `APP_ENV` is `production` and `force` is `false`, Laravel warns that the application is in production and asks for confirmation with a default of no, returning `false` after printing `"Command cancelled."` if the user declines: -->
프로덕션에서 실행하기 전에 확인을 위해 일시 중지해야 하는 파괴적인 명령어의 경우, 명령어의 `--force` 플래그를 인수로 전달하여 `confirm_to_proceed`를 호출합니다. `APP_ENV` 값이 `production`이고 `force`가 `false`이면 Laravel은 애플리케이션이 프로덕션 환경에 있다고 경고하고 기본값을 "아니요"로 설정한 확인 메시지를 표시합니다. 사용자가 거부하면 `"Command cancelled."`를 출력한 후 `false`를 반환합니다:

```rust
if !console.confirm_to_proceed(force).await? {
    return Ok(1);
}
```

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- Passing `.required(true)` rejects empty answers. For custom validation rules, attach a `validate` closure that returns an error message when the input is invalid: -->
`.required(true)`를 전달하면 빈 답을 거부합니다. 사용자 정의 유효성 검증 규칙은 잘못된 입력에 오류 메시지를 반환하는 `validate` 클로저로 추가하세요.

```rust
let email = console
    .ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') {
            Ok(())
        } else {
            Err("Enter an email address.")
        }
    })
    .await?;

let password = console
    .password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 {
            Ok(())
        } else {
            Err("Use at least eight characters.")
        }
    })
    .await?;
```

<!-- In an interactive terminal, validation errors re-prompt the user until they provide a valid answer. Because `validate` is synchronous, load any data it needs (existing emails, for example) before displaying the prompt. `placeholder` renders dimmed hint text in an empty input without setting a default value. -->
대화형 터미널에서는 유효성 검사 오류가 발생하면 사용자가 유효한 답변을 입력할 때까지 다시 입력을 요청합니다. `validate`는 동기식이므로 필요한 데이터(예: 기존 이메일 주소)는 프롬프트를 표시하기 전에 불러오세요. `placeholder`는 기본값을 설정하지 않고 빈 입력란에 흐리게 표시된 힌트 텍스트를 렌더링합니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- Use `choice` to present a single-select menu navigated with arrow keys, and `multiselect` to allow toggling multiple options with the space bar. When given string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`: -->
`choice`는 방향키로 이동하는 단일 선택 메뉴를, `multiselect`는 스페이스 바로 여러 옵션을 선택하는 메뉴를 제공합니다. 문자열 옵션을 전달하면 `choice`는 `String`을, `multiselect`는 `Vec<String>`을 반환합니다.

```rust
let queue = console
    .choice("Which queue?", ["default", "high"])
    .default("default")
    .await?;

let roles = console
    .multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

<!-- Defaults match an option's value rather than its index. Chain `.searchable()` on either menu to let users filter options by typing, and `.required(true)` on `multiselect` to require at least one selection. To pick from a large table without loading every row up front, use a [search prompt](#searching) instead. -->
기본값은 옵션의 인덱스가 아닌 값과 일치합니다. 어느 메뉴에서든 `.searchable()`을 체이닝하면 사용자가 입력하여 옵션을 필터링할 수 있고, `multiselect`에서 `.required(true)`를 체이닝하면 하나 이상 선택하도록 요구할 수 있습니다. 큰 테이블에서 모든 행을 미리 로드하지 않고 선택하려면 대신 [search prompt](#searching)를 사용합니다.

<!-- When you want an option's display label to differ from its returned value, pass `Choice` items. Each `Choice` can also include a hint and preserves your value's Rust type, like an enum: -->
옵션의 표시 레이블을 반환 값과 다르게 하려면 `Choice` 항목을 전달하세요. 각 `Choice`에는 힌트도 포함할 수 있으며, 열거형과 같은 값의 Rust 타입이 유지됩니다:

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console
    .choice(
        "Which environment?",
        [
            Choice::new(Environment::Production, "Production")
                .hint("Live customer traffic"),
            Choice::new(Environment::Staging, "Staging")
                .hint("Testing environment"),
        ],
    )
    .default(Environment::Staging)
    .await?;
```

<!-- Defaults, validation callbacks, and scripted test answers all operate on the underlying choice values rather than their display labels. -->
기본값, 유효성 검증 콜백, 테스트에서 지정한 답은 모두 표시 라벨이 아닌 실제 선택값을 사용합니다.

<a name="searching"></a>
<!-- ### Searching -->
### Searching

<!-- A `searchable` menu filters options you've already loaded into memory, which isn't practical when picking from a large table. Instead, use `search` to query matching options as the user types. Laravel calls your closure with the current search text (starting with an empty string when the prompt opens) and displays the `Choice` items you return: -->
`searchable` 메뉴는 이미 메모리에 로드된 옵션을 필터링하므로 큰 테이블에서 선택할 때는 실용적이지 않습니다. 대신 `search`를 사용하면 사용자가 입력할 때 일치하는 옵션을 조회할 수 있습니다. Laravel은 현재 검색 텍스트를 인수로 전달하여 클로저를 호출하고 반환된 `Choice` 항목을 표시합니다. 프롬프트가 열릴 때 검색 텍스트는 빈 문자열로 시작합니다:

```rust
use laravel::console::Choice;

let user_id = console
    .search("Which user?", |query: String| async move {
        let users = User::query()
            .filter(User::name.contains(&query))
            .limit(10)
            .get()
            .await?;

        Ok(users.into_iter().map(|user| Choice::new(user.id, user.name)))
    })
    .placeholder("Search by name")
    .await?;
```

<!-- Laravel waits for each query to finish before redrawing the list, so keep the query fast and limit the number of rows returned. If your closure returns an error, the prompt fails with `PromptError::Search`. -->
Laravel은 목록을 다시 그리기 전에 각 쿼리가 끝날 때까지 기다리므로 쿼리를 빠르게 유지하고 반환되는 행 수를 제한합니다. 클로저가 오류를 반환하면 프롬프트가 실패하고 `PromptError::Search`가 반환됩니다.

<!-- You may also chain `.validate(...)` to check the chosen value before the prompt accepts it: -->
프롬프트가 선택된 값을 받아들이기 전에 해당 값을 확인하도록 `.validate(...)`를 체이닝할 수도 있습니다:

```rust
let user_id = console
    .search("Which user?", search_users)
    .validate(|&id| {
        if id == 1 {
            Err("That user is protected.")
        } else {
            Ok(())
        }
    })
    .await?;
```

<!-- Because a search prompt can't define a default value, it fails with `PromptError::NonInteractive` when the command [runs unattended](#running-unattended). Accept the value as a command argument as well, and only prompt when the caller omits it. -->
검색 프롬프트는 기본값을 정의할 수 없으므로 사용자 개입 없이 명령어를 실행하면([runs unattended](#running-unattended)) `PromptError::NonInteractive`와 함께 실패합니다. 이 값을 명령어 인수로도 받고 호출자가 값을 생략한 경우에만 프롬프트를 표시합니다.

<a name="autocomplete-and-multiline-answers"></a>
<!-- ### Autocomplete and multiline answers -->
### Autocomplete and multiline answers

<!-- `ask` can suggest completions as the user types, using either a static list or a closure that receives the current input: -->
`ask`는 고정 목록이나 현재 입력을 받는 클로저로 사용자 입력 중 자동 완성을 제안할 수 있습니다.

```rust
let language = console
    .ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console
    .ask("Which user?")
    .autocomplete(move |input: &str| {
        emails
            .iter()
            .filter(|email| email.starts_with(input))
            .cloned()
            .collect()
    })
    .await?;
```

<!-- Autocomplete suggestions do not restrict what the user may enter, so add `.validate(..)` if the input must match a known option. Keep autocomplete closures fast since they run on every keystroke. -->
자동 완성 후보는 입력할 수 있는 값을 제한하지 않으므로 알려진 옵션과 반드시 일치해야 한다면 `.validate(..)`를 추가하세요. 자동 완성 클로저는 키를 누를 때마다 실행되므로 빠르게 처리해야 합니다.

<!-- For longer responses, chain `.multiline()`. Pressing Enter inserts a newline; pressing **Escape** previews the text and **Enter** submits it: -->
긴 답에는 `.multiline()`을 연결하세요. Enter는 줄바꿈을 넣고, **Escape**는 텍스트를 미리 보여주며 **Enter**로 제출합니다.

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or cron job runs your command, nobody is present to answer interactive prompts. Pass `--no-interaction` (`-n`) to automatically answer every prompt with its default value. Laravel also enters non-interactive mode automatically when stdin is not attached to a terminal. Every prompt that runs in non-interactive mode (including confirmations) needs a `.default(..)`, or the command fails with `PromptError::NonInteractive`. Because `search` prompts can't have a default, skip them when the caller supplies the value on the command line. -->
배포 스크립트나 cron 잡에서 명령어를 실행할 때는 대화형 프롬프트에 답할 사람이 없습니다. 모든 프롬프트에 기본값으로 자동 응답하려면 `--no-interaction`(`-n`) 옵션을 전달합니다. stdin이 터미널에 연결되어 있지 않은 경우에도 Laravel은 자동으로 비대화형 모드에 진입합니다. 비대화형 모드에서 실행되는 모든 프롬프트에는 확인 프롬프트를 포함해 `.default(..)`가 필요하며, 그렇지 않으면 명령어가 `PromptError::NonInteractive`와 함께 실패합니다. `search` 프롬프트에는 기본값을 설정할 수 없으므로 호출자가 명령줄에서 값을 제공하면 해당 프롬프트를 건너뜁니다.

<!-- Because `--quiet` does not disable prompts on its own, pass both flags for fully unattended runs: -->
`--quiet`만으로 프롬프트가 꺼지지는 않으므로 완전한 무인 실행에는 두 플래그를 함께 전달하세요.

```shell
laravel user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command processes thousands of records, displaying a progress bar shows how far along the work is. Use a progress bar when you know the total number of items, or a spinner when the total is unknown. For example, this command deletes unpublished drafts while advancing a progress bar: -->
수천 개 레코드를 처리할 때 진행률 막대로 작업이 얼마나 진행됐는지 보여줄 수 있습니다. 전체 항목 수를 알면 진행률 막대를, 모르면 스피너를 사용하세요. 예를 들어 다음 명령어는 미발행 초안을 삭제하면서 진행률 막대를 갱신합니다.

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query()
        .filter(Post::published_at.is_null())
        .get()
        .await?;

    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

<!-- A spinner follows the same lifecycle without a total count: -->
스피너도 전체 개수 없이 같은 생명주기를 따릅니다.

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

<!-- Call `message` to update the display's label and `hint` to render dimmed text underneath it. End any progress bar or spinner with `finish`, `cancel`, or `fail`. These methods only update the visual display; return an exit code or error from your command to control its exit status. -->
`message`로 표시 라벨을 갱신하고 `hint`로 아래에 옅은 텍스트를 표시합니다. 모든 진행률 막대와 스피너는 `finish`, `cancel`, `fail`로 끝내세요. 이 메서드는 시각 표시만 갱신하므로 종료 상태는 명령어에서 종료 코드나 오류를 반환해 제어합니다.

<!-- Because a progress display holds a mutable borrow of `Console` until finished, complete any interactive prompts before starting one. -->
진행 상황 표시가 끝날 때까지 `Console`의 가변 빌림을 유지하므로 시작 전에 대화형 프롬프트를 모두 마치세요.

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `progress_each` iterates over a collection, runs an async closure for each item, and advances the progress bar automatically, returning the collected outputs in order. Here is `posts:prune` written with `progress_each`: -->
`progress_each`는 컬렉션을 순회하며 각 항목에 비동기 클로저를 실행하고 진행률 막대를 자동 갱신한 뒤 결과를 순서대로 모아 반환합니다. 다음은 `progress_each`로 작성한 `posts:prune`입니다.

```rust
let drafts = Post::query()
    .filter(Post::published_at.is_null())
    .get()
    .await?;

console
    .progress_each("Deleting drafts", drafts, async |draft, mut progress| {
        progress.message(format!("Deleting {}", draft.title));

        draft.delete().await
    })
    .await?;
```

<!-- The collection must have a known length (a `Vec`, array, or range). If any iteration returns an error, `progress_each` stops immediately and returns that error. -->
컬렉션은 길이를 알 수 있어야 합니다(`Vec`, 배열 또는 범위). 반복 중 하나라도 오류를 반환하면 `progress_each`는 즉시 중단하고 해당 오류를 반환합니다.

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- Use `spin` to show a spinner while an async closure executes and return its output: -->
비동기 클로저 실행 중 스피너를 보여주고 결과를 반환하려면 `spin`을 사용하세요.

```rust
let users = console
    .spin("Loading users...", async || User::all().await)
    .await?;
```

<!-- If the closure returns an error, the spinner marks itself as failed and `spin` propagates the error. -->
클로저가 오류를 반환하면 스피너는 실패로 표시되고 `spin`이 오류를 전파합니다.

<!-- To render multiple progress bars and spinners together under a shared heading, use `progress_group`. -->
공통 제목 아래 여러 진행률 막대와 스피너를 함께 표시하려면 `progress_group`을 사용하세요.

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C or when a process manager sends `SIGTERM`. By default, the command terminates immediately. To finish the current unit of work before exiting, call `console.trap_shutdown` and check `is_requested` at a safe checkpoint. For example, this command deletes drafts in pages and stops after finishing the current page: -->
Ctrl+C를 누르거나 프로세스 관리자가 `SIGTERM`을 보내면 운영체제가 명령어에 신호를 전달합니다. 기본적으로 명령어는 즉시 종료됩니다. 현재 작업 단위를 마치고 종료하려면 `console.trap_shutdown`을 호출하고 안전한 지점에서 `is_requested`를 확인하세요. 다음 예제는 초안을 페이지 단위로 삭제하며 현재 페이지를 마친 뒤 중단합니다.

```rust
use laravel::console::{Console, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let shutdown = console.trap_shutdown()?;

    let mut pages = Post::query()
        .filter(Post::published_at.is_null())
        .chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if shutdown.is_requested() {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

<!-- `trap_shutdown` traps Ctrl+C (`Signal::Interrupt`) on all platforms and `SIGTERM` (`Signal::Terminate`) on Unix. Trapping a signal does not exit the command or change its exit status. Returning `Ok(130)` when interrupted follows the standard shell convention for Ctrl+C so calling scripts know the work did not finish. -->
`trap_shutdown`은 모든 플랫폼의 Ctrl+C(`Signal::Interrupt`)와 Unix의 `SIGTERM`(`Signal::Terminate`)을 가로챕니다. 신호를 가로채도 명령어가 종료되거나 종료 상태가 바뀌지는 않습니다. 중단 시 `Ok(130)`을 반환하면 Ctrl+C의 표준 셸 관례를 따르므로 호출 스크립트가 작업 미완료를 알 수 있습니다.

<!-- The `Shutdown` handle returned by `trap_shutdown` is `Clone` and provides `wait`, so you can race an async operation against shutdown using `task::select!`: -->
`trap_shutdown`이 반환하는 `Shutdown` 핸들은 `Clone`이며 `wait`를 제공하므로 `task::select!`로 비동기 작업과 종료 신호를 함께 기다릴 수 있습니다.

```rust
use laravel::task;

task::select! {
    result = sync_feeds() => result?,
    _ = shutdown.wait() => {
        console.info("Shutting down...");
    }
}
```

<!-- To handle other signals, such as `Signal::Hangup` to reload configuration on Unix, register a callback with `console.trap`. Signal callbacks execute on the command's task while it awaits, so keep them brief and handle cleanup in your main loop: -->
Unix에서 설정을 다시 읽는 `Signal::Hangup`처럼 다른 신호를 처리하려면 `console.trap`에 콜백을 등록하세요. 신호 콜백은 명령어 태스크가 대기하는 동안 실행되므로 짧게 처리하고 정리는 주 반복문에서 수행하세요.

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::Signal;

let reload = Arc::new(AtomicBool::new(false));
let flag = Arc::clone(&reload);

console.trap(Signal::Hangup, move |_| {
    flag.store(true, Ordering::Relaxed);
})?;
```

<!-- `Signal::Interrupt` handles Ctrl+C on all platforms. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`. -->
`Signal::Interrupt`는 모든 플랫폼에서 Ctrl+C를 처리합니다. Unix에서는 `Terminate`, `Hangup`, `Quit`, `User1`, `User2`도 가로챌 수 있습니다.

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Commands like `serve`, `queue:work`, or a custom feed poller run indefinitely until stopped. By default, Laravel wraps each command in a `command` [span](logging.md#command-context) for its entire lifetime. On a command that never exits, that span stays open forever and groups all work into a single unfinished [trace](tracing.md). Add `long_running` to the attribute so the command runs without an enclosing span: -->
`serve`, `queue:work` 또는 사용자 정의 피드 폴러와 같은 명령은 중지할 때까지 무기한 실행됩니다. 기본적으로 Laravel은 각 명령을 전체 수명 동안 `command` [span](logging.md#command-context)로 감쌉니다. 종료되지 않는 명령에서는 해당 스팬이 영원히 열린 상태로 유지되며 모든 작업을 하나의 완료되지 않은 [trace](tracing.md)로 묶습니다. 명령을 둘러싸는 스팬 없이 실행되도록 속성에 `long_running`를 추가하세요:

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

<!-- For a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the `impl` block. -->
[command struct](#command-structs)에서는 `impl` 블록에 `#[laravel::console::command(long_running)]`을 작성합니다.

<!-- If a long-running command keeps state in memory that needs periodic upkeep, such as counters you flush to the database, you may enable your application's [ticks](tasks.md#ticks) for that command by adding `with_ticks` (for example, `#[command("feeds:watch", long_running, with_ticks)]`). Inside those ticks, the process host is `Host::Command("feeds:watch")`, and any tick marked with `run_on_shutdown` runs one final time when the command exits. -->
장기 실행 명령어가 데이터베이스에 주기적으로 반영할 카운터 등 관리가 필요한 상태를 메모리에 유지한다면 `with_ticks`를 추가해 해당 명령어에서 애플리케이션의 [ticks](tasks.md#ticks)를 활성화할 수 있습니다. 예를 들면 `#[command("feeds:watch", long_running, with_ticks)]`입니다. 이 틱 안에서 프로세스 호스트는 `Host::Command("feeds:watch")`이며, `run_on_shutdown`으로 표시한 틱은 명령어 종료 시 마지막으로 한 번 실행됩니다.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Console commands and [scheduled callbacks](scheduling.md) can start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, like HTTP handlers do. When the command returns, Laravel waits for in-flight background work to finish before exiting. For example, this command announces a post to a webhook in the background: -->
콘솔 명령어와 [scheduled callbacks](scheduling.md)도 HTTP 핸들러처럼 `task::background`나 `event::dispatch_background`로 [background work](tasks.md#managed-background-work)를 시작할 수 있습니다. 명령어가 반환되면 Laravel은 진행 중인 백그라운드 작업이 끝난 뒤 종료합니다. 예를 들어 다음 명령어는 백그라운드에서 웹훅으로 게시물을 알립니다.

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

<!-- Laravel waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default), and Ctrl+C or `SIGTERM` cuts the wait short. Background task failures are sent to your [error handler](errors.md#reporting-errors) without changing the command's exit status. -->
Laravel은 `SERVER_SHUTDOWN_TIMEOUT`(기본 20초)까지 기다리며 Ctrl+C나 `SIGTERM`으로 대기를 일찍 끝낼 수 있습니다. 백그라운드 태스크 실패는 명령어 종료 상태를 바꾸지 않고 [error handler](errors.md#reporting-errors)로 보냅니다.

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To test a command, pass the command string (the part after `laravel`) to `app.command`: -->
명령어를 테스트하려면 `laravel` 뒤에 오는 명령어 문자열을 `app.command`에 전달하세요.

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let post = create!(Post {
        title: "My first post",
        user: &user,
    })
    .await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

<!-- The command executes in the test's process, and the returned assertion helper captures stdout and stderr separately. `line` and `table` output go to stdout (`assert_output_contains`), while status messages, notes, and progress go to stderr (`assert_error_output_contains`). Use `assert_output_missing`, `assert_error_output_missing`, and `assert_no_output` to check absent output, and `assert_exit_code` or `assert_failed` to verify exit codes. -->
명령어는 테스트 프로세스에서 실행되며 반환된 단언 헬퍼가 stdout과 stderr를 따로 캡처합니다. `line`과 `table` 출력은 stdout(`assert_output_contains`)으로, 상태 메시지·안내·진행 상황은 stderr(`assert_error_output_contains`)로 보냅니다. 출력이 없음을 확인하려면 `assert_output_missing`, `assert_error_output_missing`, `assert_no_output`을, 종료 코드를 검증하려면 `assert_exit_code`나 `assert_failed`를 사용하세요.

<!-- `app.command` splits the string using shell-like quoting without invoking a shell. To pass exact argument strings directly, use `app.command_args(["posts:publish", "42", "--force"])`. -->
`app.command`는 셸을 실행하지 않고 셸과 비슷한 인용 규칙으로 문자열을 분리합니다. 정확한 인수 문자열을 직접 전달하려면 `app.command_args(["posts:publish", "42", "--force"])`를 사용하세요.

<!-- To test interactive prompts, script the answers in the order the command asks them before awaiting: -->
대화형 프롬프트를 테스트하려면 await 전에 명령어가 질문하는 순서대로 답을 지정하세요.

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

<!-- Use `expects_choice` and `expects_multiselect` for menus, passing the underlying choice values (like `Environment::Staging`). For search prompts, call `expects_search` with the prompt text, search query, and selected value (for example, `.expects_search("Which user?", "tay", 1)`). Laravel runs your search closure with that query and fails the test if the selected value isn't among the results. -->
메뉴에는 `expects_choice`와 `expects_multiselect`를 사용하고, `Environment::Staging`과 같은 실제 선택값을 전달합니다. 검색 프롬프트에는 프롬프트 텍스트, 검색 쿼리, 선택한 값을 인수로 `expects_search`를 호출합니다(예: `.expects_search("Which user?", "tay", 1)`). Laravel은 해당 쿼리로 검색 클로저를 실행하며, 선택한 값이 결과에 없으면 테스트가 실패합니다.

<!-- Once you script any answer, you must script every prompt the command asks; the test fails on an unused expectation, an unexpected prompt, or an answer rejected by validation. Without scripted answers, each prompt uses its default. -->
응답을 하나라도 스크립트로 지정하면 명령어가 표시하는 모든 프롬프트의 응답을 스크립트로 지정해야 합니다. 사용되지 않은 기대값, 예상하지 못한 프롬프트 또는 유효성 검증에서 거부된 응답이 있으면 테스트가 실패합니다. 스크립트로 지정한 응답이 없으면 각 프롬프트는 기본값을 사용합니다.

<!-- To test signal traps, send a simulated signal with `sends_signal`: -->
시그널 트랩을 테스트하려면 `sends_signal`로 모의 시그널을 보내세요:

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

<!-- Tests do not wait for a command's [background work](#background-work). -->
테스트는 명령어의 [background work](#background-work)를 기다리지 않습니다.

<!--
> [!WARNING]
> Commands execute their real side effects in tests. For example, running `key:generate` without `--show` modifies `.env` in your working directory. `serve` cannot run inside a test; test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> 명령은 테스트에서도 실제 부수 효과를 발생시킵니다. 예를 들어, `--show` 없이 `key:generate`를 실행하면 작업 디렉터리의 `.env`가 수정됩니다. `serve`는 테스트 내에서 실행할 수 없습니다. 대신 [HTTP tests](testing.md#making-requests)로 라우트를 테스트하세요.
