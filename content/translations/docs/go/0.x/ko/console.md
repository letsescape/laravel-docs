<!-- # Console -->
# Console

- [Introduction](#introduction)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Isolatable commands](#isolatable-commands)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Searching](#searching)
    - [Suggestions and multiline answers](#suggestions-and-multiline-answers)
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

<!-- Not every task in your application begins with an HTTP request. You may need to import a CSV file every night, delete stale drafts, or fix a few rows in production. Console commands handle these tasks from your application's own binary, with full access to your configuration, services, and models. -->
애플리케이션의 모든 작업이 HTTP 요청으로 시작하지는 않습니다. 매일 밤 CSV 파일을 가져오거나, 오래된 초안을 삭제하거나, 프로덕션에서 일부 행을 수정해야 할 수 있습니다. 콘솔 명령어는 애플리케이션 자체 바이너리에서 이러한 작업을 처리하며 설정, 서비스, 모델에 완전히 접근할 수 있습니다.

<!-- Running your application's binary with no command serves your application. Passing a command name runs that command instead. While you develop, run commands through the [Laravel CLI](installation.md#installing-the-laravel-cli), which builds your application and then runs the command you name: -->
명령어 없이 애플리케이션 바이너리를 실행하면 애플리케이션을 서비스합니다. 명령어 이름을 전달하면 대신 해당 명령어를 실행합니다. 개발 중에는 [Laravel CLI](installation.md#installing-the-laravel-cli)로 명령어를 실행하세요. CLI는 애플리케이션을 빌드한 뒤 지정한 명령어를 실행합니다.

```shell
laravel serve                 # serve the application
laravel route:list            # run a command
laravel list                  # list every command
laravel help route:list       # show a command's help
```

<!-- In production, you run the binary you built with the same arguments, for example `./app migrate --force`. -->
프로덕션에서는 빌드한 바이너리를 동일한 인수로 실행합니다. 예를 들면 `./app migrate --force`입니다.

<!-- Every command receives a context that carries your application, so `config.From(ctx)`, your database queries, and your [log channels](logging.md) work as they do in handlers. Because there is no incoming HTTP request, a command has no session or cookies. -->
모든 명령은 애플리케이션을 담고 있는 컨텍스트를 받으므로, `config.From(ctx)`, 데이터베이스 쿼리, [log channels](logging.md)이 핸들러에서와 동일하게 작동합니다. 들어오는 HTTP 요청이 없으므로 명령에는 세션이나 쿠키가 없습니다.

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Beyond the built-in commands, you may write your own. New applications keep each command in its own file in the `commands` package. To start a new command, run `make:command` with the name you'll type to run it: -->
내장 명령어 외에 직접 명령어를 작성할 수도 있습니다. 새 애플리케이션은 `commands` 패키지에서 각 명령어를 별도의 파일에 보관합니다. 새 명령어를 만들려면 실행할 때 입력할 이름으로 `make:command`를 실행하세요.

```shell
laravel make:command posts:prune
```

<!-- `make:command` writes `commands/prune_posts.go` and adds the command to the `All` list in `commands/commands.go`, which your application [registers](#registering-commands). A command is a type with a `Name`, which you type to run it, a `Description`, which `list` and `--help` show, and a `Run` method, which does the work. For example, this command deletes drafts that nobody has edited in a while: -->
`make:command`는 `commands/prune_posts.go`를 작성하고 애플리케이션이 [registers](#registering-commands)하는 `commands/commands.go`의 `All` 목록에 명령어를 추가합니다. 명령어는 실행할 때 입력하는 `Name`, `list`와 `--help`에 표시되는 `Description`, 실제 작업을 수행하는 `Run` 메서드를 가진 타입입니다. 예를 들어 다음 명령어는 한동안 아무도 편집하지 않은 초안을 삭제합니다.

```go
package commands

import (
	"context"
	"flag"

	"go.laravel.com/console"
	"go.laravel.com/date"
	"go.laravel.com/db"
)

// PrunePosts deletes stale drafts.
type PrunePosts struct {
	days int
}

func (*PrunePosts) Name() string        { return "posts:prune" }
func (*PrunePosts) Description() string { return "Delete drafts that nobody has edited in a while" }

func (p *PrunePosts) Flags(flags *flag.FlagSet) {
	flags.IntVar(&p.days, "days", 30, "Delete drafts last edited more than this many `days` ago")
}

func (p *PrunePosts) Run(ctx context.Context, c *console.Console) error {
	cutoff := date.Now(ctx).AddDate(0, 0, -p.days)

	deleted, err := db.Table("posts").
		WhereNull("published_at").
		Where("updated_at", "<", cutoff).
		Delete(ctx)
	if err != nil {
		return err
	}

	c.Successf("Deleted %d drafts.", deleted)

	return nil
}
```

<!-- Once the command is in the `All` list, you may run it and read its help: -->
명령어를 `All` 목록에 추가하면 실행하고 도움말을 볼 수 있습니다.

```shell
laravel posts:prune --days=90
laravel posts:prune --help
```

<!-- The `ctx` that `Run` receives carries your application, as `r` does in a handler, so the queries you run with `ctx` use your application's database. `services.From(ctx)` returns your application's own [services](services.md), like a payment provider's client. The `*console.Console`, `c`, writes the command's [output](#writing-output) and asks its [questions](#prompting-for-input). -->
`Run`이 받는 `ctx`는 핸들러의 `r`처럼 애플리케이션을 담고 있으므로, `ctx`로 실행하는 쿼리는 애플리케이션의 데이터베이스를 사용합니다. `services.From(ctx)`는 결제 제공업체의 클라이언트와 같은 애플리케이션 자체의 [services](services.md)을 반환합니다. `*console.Console`인 `c`는 명령의 [output](#writing-output)을 작성하고 [questions](#prompting-for-input)을 묻습니다.

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- The `Flags` method declares the command's options on a standard `flag.FlagSet`, usually bound to the command's fields, as `--days` is bound to `p.days` above. Laravel parses the options before it calls `Run` and lists them in `--help`. Each run starts from the defaults you declared, so an option set on one run doesn't carry over to the next. If a command has no options, leave out `Flags`. -->
`Flags` 메서드는 표준 `flag.FlagSet`에 명령의 옵션을 선언하며, 위에서 `--days`가 `p.days`에 바인딩된 것처럼 일반적으로 명령의 필드에 바인딩합니다. Laravel은 `Run`을 호출하기 전에 옵션을 파싱하고 `--help`에 나열합니다. 매 실행은 선언한 기본값에서 시작하므로, 한 번의 실행에서 설정한 옵션이 다음 실행으로 이어지지 않습니다. 명령에 옵션이 없다면 `Flags`를 생략하세요.

<!-- Sometimes a command needs values that aren't options, like the IDs of the posts to publish. Laravel puts the arguments that follow the options in `c.Args`. Describe them in an `Arguments` method, so `--help` lists them and Laravel exits with status 2 when a required argument is missing. This command publishes the posts whose IDs it receives, and accepts a `--force` switch to publish posts that are already published again: -->
때로는 명령에 게시할 게시물의 ID처럼 옵션이 아닌 값이 필요합니다. Laravel은 옵션 뒤에 오는 인수를 `c.Args`에 넣습니다. `Arguments` 메서드에 해당 인수를 기술하면 `--help`에 나열되며, 필수 인수가 누락된 경우 Laravel은 상태 코드 2로 종료합니다. 이 명령은 전달받은 ID에 해당하는 게시물을 게시하며, 이미 게시된 게시물을 다시 게시하기 위한 `--force` 스위치를 받습니다:

```go
package commands

import (
	"context"
	"flag"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/date"
	"go.laravel.com/db"
)

// PublishPosts publishes draft posts.
type PublishPosts struct {
	force bool
}

func (*PublishPosts) Name() string        { return "posts:publish" }
func (*PublishPosts) Description() string { return "Publish draft posts" }

func (p *PublishPosts) Flags(flags *flag.FlagSet) {
	flags.BoolVar(&p.force, "force", false, "Publish posts that are already published again")
}

func (*PublishPosts) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "ID", Description: "The IDs of the posts to publish", Required: true, Many: true},
	}
}

func (p *PublishPosts) Run(ctx context.Context, c *console.Console) error {
	posts := db.Table("posts").WhereIn("id", c.Args)
	if !p.force {
		posts = posts.WhereNull("published_at")
	}

	published, err := posts.Update(ctx, db.Values{"published_at": date.Now(ctx)})
	if err != nil {
		return err
	}

	c.Successf("Published %d posts.", published)

	return nil
}
```

```shell
laravel posts:publish 3 7 12 --force
```

<!-- Without an `Arguments` method, a command takes no arguments, and Laravel rejects any it receives. Every command also accepts `-q`, `-v`, `-vv`, and `-vvv` for its [output](#quiet-and-verbose-output), `-n` for its [prompts](#running-unattended), and `-h` for its help, so your commands can't declare options with those names. -->
`Arguments` 메서드가 없는 명령어는 인수를 받지 않으며 Laravel은 전달된 인수를 거부합니다. 모든 명령어는 [output](#quiet-and-verbose-output)에 대한 `-q`, `-v`, `-vv`, `-vvv`, [prompts](#running-unattended)에 대한 `-n`, 도움말에 대한 `-h`도 받습니다. 따라서 명령어에서 이 이름으로 옵션을 선언할 수 없습니다.

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command whose `Run` returns `nil` exits with status 0. If `Run` returns an error or panics, Laravel prints the error, [reports](errors.md#reporting-errors) it through your report hook, and exits with status 1. So if a nightly import can't reach the server it reads from, the error reaches your error tracker as well as the cron log, and you don't need to report it yourself before you return it. A mistake on the command line (for example, an option the command doesn't have) exits with status 2 and shows the command's usage. -->
`Run`이 `nil`을 반환하는 명령은 상태 코드 0으로 종료합니다. `Run`이 오류를 반환하거나 패닉을 일으키면 Laravel은 오류를 출력하고, 보고 훅을 통해 해당 오류를 [reports](errors.md#reporting-errors)하고, 상태 코드 1로 종료합니다. 따라서 야간 가져오기 작업이 데이터를 읽어 오는 서버에 연결할 수 없다면, 오류가 cron 로그뿐 아니라 오류 추적기에도 전달되므로 반환하기 전에 직접 보고할 필요가 없습니다. 명령줄에 실수가 있으면(예: 명령에 없는 옵션 사용) 상태 코드 2로 종료하고 명령의 사용법을 표시합니다.

<!-- Sometimes a script that runs your command needs a status of its own, like a check that exits with 3 when it finds problems. Return `console.Exit` with the status, and Laravel exits with that status without printing or reporting anything more: -->
때로는 명령을 실행하는 스크립트에 자체 상태 코드가 필요합니다. 예를 들어 문제를 발견하면 3으로 종료하는 검사 작업이 있습니다. 상태 코드와 함께 `console.Exit`을 반환하면 Laravel은 추가로 출력하거나 보고하지 않고 해당 상태 코드로 종료합니다:

```go
if len(problems) > 0 {
	c.Errorf("%d posts have broken links.", len(problems))

	return console.Exit(3)
}
```

<a name="isolatable-commands"></a>
<!-- ### Isolatable commands -->
### Isolatable commands

<!-- Sometimes you may want to ensure that only one instance of a command can run at a time. For example, if your nightly cleanup is still running, you may want to skip a second cleanup. To let callers run `posts:prune` in isolation, add an `Isolation` method to `PrunePosts`: -->
때로는 명령어의 인스턴스가 한 번에 하나만 실행되도록 해야 할 수 있습니다. 예를 들어 매일 밤 실행되는 정리 작업이 아직 진행 중이라면 두 번째 정리 작업을 건너뛰고 싶을 수 있습니다. 호출자가 `posts:prune`을 격리하여 실행할 수 있도록 하려면 `PrunePosts`에 `Isolation` 메서드를 추가합니다:

```go
func (*PrunePosts) Isolation([]string) console.Isolation {
	return console.Isolation{}
}
```

<!-- Laravel automatically adds an `--isolated` option to the command. You don't need to declare it in `Flags`. When you run the command with `--isolated`, Laravel tries to acquire an [atomic lock](cache.md#atomic-locks) using your application's default cache store: -->
Laravel은 명령어에 `--isolated` 옵션을 자동으로 추가합니다. `Flags`에 이를 선언할 필요가 없습니다. `--isolated` 옵션으로 명령어를 실행하면 Laravel은 애플리케이션의 기본 캐시 스토어를 사용해 [atomic lock](cache.md#atomic-locks)을 획득하려고 시도합니다:

```shell
laravel posts:prune --isolated
```

<!-- If another instance holds the lock, Laravel prints `The [posts:prune] command is already running.` and skips `Run`. Without `--isolated`, the command runs normally without checking or acquiring the lock. -->
다른 인스턴스가 락을 보유하고 있으면 Laravel은 `The [posts:prune] command is already running.`을 출력하고 `Run`을 건너뜁니다. `--isolated`가 없으면 락을 확인하거나 획득하지 않고 명령어를 정상적으로 실행합니다.

<!--
> [!WARNING]
> To coordinate locks across processes or servers, configure each instance to use the same [cache store](cache.md#configuration) and prefix. New applications use the `database` store. You may also use `redis`. The `memory` store only coordinates runs within a single process.
-->
> [!WARNING]
> 프로세스나 서버 간에 락을 조정하려면 각 인스턴스가 동일한 [cache store](cache.md#configuration)와 접두사를 사용하도록 설정합니다. 새 애플리케이션은 `database` 스토어를 사용합니다. `redis`를 사용할 수도 있습니다. `memory` 스토어는 단일 프로세스 내의 실행만 조정합니다.

<!-- If you'd like the command to acquire the lock on every run without callers needing to pass `--isolated`, set `Always` to `true`: -->
호출자가 `--isolated`를 전달하지 않아도 명령어가 실행될 때마다 락을 획득하도록 하려면 `Always`를 `true`로 설정합니다:

```go
func (*PrunePosts) Isolation([]string) console.Isolation {
	return console.Isolation{Always: true}
}
```

<a name="customizing-the-exit-code"></a>
<!-- #### Customizing the exit code -->
#### Customizing the exit code

<!-- By default, a command that Laravel skips because another instance holds the lock exits with status `0` (success). If a script or monitoring job needs to know that Laravel skipped the command, pass a custom exit code between `0` and `255`: -->
기본적으로 다른 인스턴스가 락을 보유하고 있어 Laravel이 건너뛴 명령어는 상태 `0`(성공)으로 종료됩니다. 스크립트나 모니터링 잡에서 Laravel이 명령어를 건너뛰었는지 알아야 한다면 `0`부터 `255` 사이의 사용자 지정 종료 코드를 전달합니다:

```shell
laravel posts:prune --isolated=12
```

<a name="lock-id"></a>
<!-- #### Lock ID -->
#### Lock ID

<!-- By default, Laravel uses the command's name for the lock, regardless of its arguments. Sometimes you may want to allow concurrent runs for different inputs. For example, you might let two teams import users at the same time while preventing duplicate imports for the same team. -->
기본적으로 Laravel은 인수와 관계없이 명령어의 이름을 락에 사용합니다. 입력이 다르면 동시 실행을 허용하고 싶을 수 있습니다. 예를 들어 두 팀이 동시에 사용자를 가져오도록 허용하면서 같은 팀에 대한 중복 가져오기는 방지할 수 있습니다.

<!-- Laravel calls `Isolation` after parsing your flags and checking the required arguments. You may use the command's fields or the positional arguments passed to `Isolation` to choose the lock ID. For example, on a `users:import` command, use the required team ID as the lock ID: -->
Laravel은 플래그를 파싱하고 필수 인수를 확인한 후 `Isolation`을 호출합니다. 명령어의 필드나 `Isolation`에 전달된 위치 인수를 사용해 락 ID를 선택할 수 있습니다. 예를 들어 `users:import` 명령어에서는 필수 팀 ID를 락 ID로 사용합니다:

```go
func (*ImportUsers) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "TEAM", Description: "The team to import", Required: true},
	}
}

func (*ImportUsers) Isolation(args []string) console.Isolation {
	return console.Isolation{Always: true, ID: args[0]}
}
```

<a name="lock-expiration"></a>
<!-- #### Lock expiration -->
#### Lock expiration

<!-- Laravel releases the lock as soon as your command finishes, even if it returns an error. If the process stops before it can release the lock, the lock expires automatically after one hour. -->
Laravel은 명령어가 오류를 반환하더라도 완료되는 즉시 잠금을 해제합니다. 잠금을 해제하기 전에 프로세스가 중지되면 잠금은 1시간 후 자동으로 만료됩니다.

<!-- To change the expiration, set `ExpiresAfter` to a `time.Duration`. Choose a duration longer than the command's expected runtime, since another instance can start once the lock expires: -->
만료 시간을 변경하려면 `ExpiresAfter`를 `time.Duration`로 설정합니다. 잠금이 만료되면 다른 인스턴스가 시작될 수 있으므로 명령어의 예상 실행 시간보다 긴 시간을 선택합니다:

```go
func (*ImportUsers) Isolation(args []string) console.Isolation {
	return console.Isolation{
		Always:       true,
		ID:           args[0],
		ExpiresAfter: 15 * time.Minute,
	}
}
```

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Your application lists its commands in `commands/commands.go`, and `make:command` adds each new command to the end of the list. When you write a command by hand, add it to `All` yourself: -->
애플리케이션의 명령어 목록은 `commands/commands.go`에 있으며 `make:command`는 새 명령어를 목록 끝에 추가합니다. 명령어를 수동으로 작성했다면 `All`에 직접 추가하세요.

```go
var All = []laravel.Command{
	&PrunePosts{},
	&PublishPosts{},
}
```

<!-- `bootstrap/app.go` registers the list through the `Commands` option: -->
`bootstrap/app.go`는 `Commands` 옵션으로 목록을 등록합니다.

```go
func Options() laravel.Options {
	return laravel.Options{
		// ...
		Commands: commands.All,
	}
}
```

<!-- The `list` command shows your commands beside Laravel's, grouped by the prefix before the colon (like `posts`). If you run a command often, you may give it a shorter name to type as well. Add an `Aliases` method that lists the other names, and the command's help shows them: -->
`list` 명령은 사용자가 만든 명령을 Laravel의 명령과 함께 표시하며, 콜론 앞의 접두사(예: `posts`)를 기준으로 그룹화합니다. 명령을 자주 실행한다면 입력하기 더 짧은 이름도 지정할 수 있습니다. 다른 이름을 나열하는 `Aliases` 메서드를 추가하면 명령의 도움말에 해당 이름이 표시됩니다:

```go
func (*PublishPosts) Aliases() []string { return []string{"publish"} }
```

<!-- [Packages](packages.md#commands) may add commands too. If one of your commands has the same name as a package's command, your command replaces the package's. If it has the same name or alias as one of Laravel's commands, or as another of your own, the application refuses to start, and the error names the duplicate command. -->
[Packages](packages.md#commands)도 명령어를 추가할 수 있습니다. 직접 만든 명령어와 패키지 명령어의 이름이 같으면 직접 만든 명령어가 패키지 명령어를 대체합니다. Laravel 명령어나 다른 자체 명령어와 이름 또는 별칭이 같으면 애플리케이션이 시작되지 않고 오류에 중복 명령어 이름이 표시됩니다.

<!-- To run console commands on a recurring schedule, configure them in the [task scheduler](scheduling.md). -->
콘솔 명령어를 정기적으로 실행하려면 [task scheduler](scheduling.md)에 설정하세요.

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- While a command works, it tells the person running it what it's doing and what it did. Each message starts with a colored marker. Messages go to standard error, and the command's results, such as `Line` and `Table` output, go to standard output, so a script piping the command's output gets only its results: -->
명령어가 작동하는 동안 실행자에게 현재 작업과 완료한 작업을 알립니다. 각 메시지는 색상이 있는 표시로 시작합니다. 메시지는 표준 오류로, `Line`과 `Table` 출력 같은 명령어 결과는 표준 출력으로 보냅니다. 따라서 명령어 출력을 파이프로 받는 스크립트는 결과만 받습니다.

```go
c.Info("Importing users...")
c.Step("Reading users.csv...")
c.Success("Imported.")

c.Warn("Skipping a duplicate.")
c.Error("Could not read users.csv.")
```

<!-- Use `Line` to write a plain line of text and `NewLine` to write an empty line: -->
일반 텍스트 한 줄을 쓰려면 `Line`을, 빈 줄을 쓰려면 `NewLine`을 사용하세요.

```go
c.Line("Import complete.")
c.NewLine()
c.Line("Next steps...")
```

<!-- `Table` writes rows under their headers to standard output, wrapping cells to fit the terminal's width. To color a cell by its value, like a status, pass it through `Paint` with a tone: `console.Success`, `console.Warning`, `console.Error`, `console.Info`, `console.Accent`, or `console.Muted`. The columns still line up: -->
`Table`는 각 헤더 아래에 행을 표준 출력으로 쓰며, 터미널 너비에 맞게 셀 내용을 줄바꿈합니다. 상태와 같은 셀 값에 따라 색상을 지정하려면 `Paint`에 셀 값과 함께 `console.Success`, `console.Warning`, `console.Error`, `console.Info`, `console.Accent` 또는 `console.Muted` 톤을 전달하세요. 열 정렬은 그대로 유지됩니다:

```go
c.Table([]string{"Invoice", "Status"}, [][]string{
	{"1024", c.Paint(console.Success, "Paid")},
	{"1025", c.Paint(console.Warning, "Overdue")},
})
```

<!-- Each method has a version ending in `f` that formats its message as `fmt.Sprintf` does: -->
각 메서드에는 `fmt.Sprintf`처럼 메시지 형식을 지정하는, 이름이 `f`로 끝나는 버전이 있습니다.

```go
c.Successf("Imported %d users.", imported)
c.Linef("%d rows skipped", skipped)
```

<!-- To display a titled message block (for example, the next steps after an install), use `Note`: -->
제목이 있는 메시지 블록(예: 설치 후 다음 단계)을 표시하려면 `Note`를 사용하세요:

```go
c.Note("Next steps", "Review your configuration, then run the import.")
```

<!-- If you use a library that writes to an `io.Writer`, like an `encoding/csv` writer, pass it `c.Stdout()`. -->
`encoding/csv` writer처럼 `io.Writer`에 쓰는 라이브러리를 사용한다면 해당 라이브러리에 `c.Stdout()`를 전달하세요.

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To style parts of a line, use `Markup`. Tags accept `fg`, `bg`, and `options` separated by semicolons, and `</>` closes the tag: -->
줄의 일부에 스타일을 지정하려면 `Markup`을 사용하세요. 태그는 세미콜론으로 구분한 `fg`, `bg`, `options`를 받으며 `</>`로 닫습니다.

```go
c.Markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>")

name, err := c.Ask(ctx, "What is your name?")
if err != nil {
	return err
}

c.Markup("<fg=sky-400>Hello, " + console.Escape(name) + ".</>")
```

<!-- Colors accept ANSI names (`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors) (`emerald-400`), or hex codes (`#ff8800`). Always wrap text you didn't write, like the user's answer above, in `console.Escape`, so a `<` in the text isn't read as a tag. When the output isn't a terminal, `Markup` writes the text without its styles. -->
색상에는 ANSI 이름(`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors)(`emerald-400`) 또는 16진수 코드(`#ff8800`)를 사용할 수 있습니다. 위의 사용자 답변처럼 직접 작성하지 않은 텍스트는 항상 `console.Escape`로 감싸서 텍스트에 있는 `<`가 태그로 해석되지 않도록 하세요. 출력 대상이 터미널이 아니면 `Markup`는 스타일 없이 텍스트를 씁니다.

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts the `--quiet` (`-q`) and `--verbose` (`-v`) options. Repeat `-v` up to three times for more detail: -->
모든 명령어는 `--quiet` (`-q`)와 `--verbose` (`-v`) 옵션을 받습니다. 더 자세히 표시하려면 `-v`를 최대 세 번 반복하세요.

```shell
laravel users:import -v
laravel users:import -vvv
laravel users:import --quiet
```

<!-- Write lines that only appear with more detail using `Verbose`, `VeryVerbose`, and `Debug`, or their versions ending in `f`. Each line prints only when the person passes that level or higher: -->
상세 출력에서만 표시할 줄은 `Verbose`, `VeryVerbose`, `Debug` 또는 이름이 `f`로 끝나는 버전으로 작성하세요. 각 줄은 사용자가 해당 수준 이상을 지정할 때만 출력됩니다.

```go
c.Info("Importing users...")
c.Verbose("Reading users.csv")
c.VeryVerbose("Checking each user record")
c.Debug("Using the CSV importer")
```

<!--
| Option | Output shown |
| --- | --- |
| `-q`, `--quiet` | `c.Error` and command failures only. |
| None | Standard messages, results, and progress. |
| `-v` | Adds `Verbose` lines. |
| `-vv` | Adds `VeryVerbose` lines. |
| `-vvv` | Adds `Debug` lines. |
-->
| 옵션 | 표시되는 출력 |
| --- | --- |
| `-q`, `--quiet` | `c.Error` 및 명령 실패만 표시. |
| 없음 | 표준 메시지, 결과 및 진행 상황. |
| `-v` | `Verbose` 줄을 추가로 표시합니다. |
| `-vv` | `VeryVerbose` 줄을 추가로 표시합니다. |
| `-vvv` | `Debug` 줄을 추가로 표시합니다. |

<!-- When working out a detail is expensive, such as a count that runs a query, compare `c.Verbosity` with the level first, so the query only runs when the line will show: -->
쿼리로 개수를 세는 것처럼 상세 정보를 계산하는 비용이 크다면 먼저 `c.Verbosity`를 수준과 비교하세요. 그러면 해당 줄이 표시될 때만 쿼리가 실행됩니다.

```go
if c.Verbosity >= console.Verbose {
	count, err := db.Table("users").Count(ctx)
	if err != nil {
		return err
	}

	c.Verbosef("%d users before the import", count)
}
```

<a name="prompting-for-input"></a>
<!-- ## Prompting for input -->
## Prompting for input

<!-- When a command needs answers from the person running it (for example, the name and email address of a new user), you may ask for them. Use `Ask` for text, `Secret` for input that stays hidden as it's typed (like a password), and `Confirm` for yes or no questions: -->
명령을 실행하는 사람에게 답변을 받아야 하는 경우(예: 새 사용자의 이름과 이메일 주소), 질문을 할 수 있습니다. 텍스트에는 `Ask`을, 입력하는 동안 내용이 숨겨지는 입력(예: 비밀번호)에는 `Secret`을, 예 또는 아니요로 답하는 질문에는 `Confirm`를 사용하세요:

```go
package commands

import (
	"context"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/hash"
)

// CreateUser creates a user.
type CreateUser struct{}

func (*CreateUser) Name() string        { return "user:create" }
func (*CreateUser) Description() string { return "Create a user" }

func (*CreateUser) Run(ctx context.Context, c *console.Console) error {
	name, err := c.Ask(ctx, "What is the user's name?", console.Required())
	if err != nil {
		return err
	}

	email, err := c.Ask(ctx, "What is their email address?", console.Required())
	if err != nil {
		return err
	}

	password, err := c.Secret(ctx, "Choose a password", console.Required())
	if err != nil {
		return err
	}

	create, err := c.Confirm(ctx, "Create the user?", true)
	if err != nil || !create {
		return err
	}

	hashed, err := hash.Make(ctx, password)
	if err != nil {
		return err
	}

	err = db.Table("users").Insert(ctx, db.Values{"name": name, "email": email, "password": hashed})
	if err != nil {
		return err
	}

	c.Success("User created.")

	return nil
}
```

<!-- `Ask` and `Secret` return a `string`, while `Confirm` returns a `bool`. The last argument to `Confirm` is the answer the person gets by pressing Enter. To give `Ask` a default that the person can accept by pressing Enter, pass `console.Default`: -->
`Ask`와 `Secret`은 `string`을, `Confirm`은 `bool`을 반환합니다. `Confirm`의 마지막 인수는 Enter를 눌렀을 때 선택되는 답변입니다. Enter로 수락할 수 있는 기본값을 `Ask`에 지정하려면 `console.Default`를 전달하세요.

```go
queue, err := c.Ask(ctx, "Which queue?", console.Default("default"))
```

<!-- Each prompt takes the command's context, so if the person presses Ctrl+C during a prompt, the prompt returns the context's error. Returning that error exits the command with status 130 without reporting an error. -->
각 프롬프트는 명령어의 컨텍스트를 받습니다. 따라서 프롬프트 도중 Ctrl+C를 누르면 프롬프트는 컨텍스트의 오류를 반환합니다. 해당 오류를 반환하면 오류를 보고하지 않고 상태 130으로 명령어가 종료됩니다.

<!-- For destructive commands that should pause before running in production, call `ConfirmToProceed` with your command's `--force` flag. When `APP_ENV` is `production` and `force` is `false`, Laravel warns that the application is in production and asks for confirmation with a default of no, returning `false` after printing `"Command cancelled."` if the user declines: -->
프로덕션에서 실행하기 전에 확인해야 하는 파괴적인 명령어의 경우, 명령어의 `--force` 플래그를 전달하여 `ConfirmToProceed`를 호출합니다. `APP_ENV`가 `production`이고 `force`가 `false`이면 Laravel은 애플리케이션이 프로덕션 환경에 있다고 경고하고 기본값을 아니요로 하여 확인을 요청합니다. 사용자가 거부하면 `"Command cancelled."`을 출력한 후 `false`을 반환합니다:

```go
ok, err := c.ConfirmToProceed(ctx, p.force)
if err != nil {
	return err
}
if !ok {
	return console.Exit(1)
}
```

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- Passing `console.Required()` rejects empty answers. For rules of your own, pass `console.Validate` with a function that returns an error when the answer is invalid. The prompt shows the error's message and asks again until the person gives a valid answer: -->
`console.Required()`를 전달하면 빈 답변을 거부합니다. 자체 규칙에는 유효하지 않은 답변에 오류를 반환하는 함수를 `console.Validate`에 전달하세요. 프롬프트는 오류 메시지를 표시하고 유효한 답변을 받을 때까지 다시 묻습니다.

```go
email, err := c.Ask(ctx, "What is their email address?",
	console.Placeholder("you@example.com"),
	console.Required(),
	console.Validate(func(email string) error {
		if !strings.Contains(email, "@") {
			return errors.New("Enter an email address.")
		}

		return nil
	}),
)
```

<!-- `console.Placeholder` shows dimmed example text in an empty answer without making the example the answer. `console.Hint` shows a line under the question explaining what the answer is for: -->
`console.Placeholder`은 빈 답변에 흐리게 표시된 예시 텍스트를 보여 주며, 이 예시를 답변으로 설정하지는 않습니다. `console.Hint`는 질문 아래에 답변의 용도를 설명하는 한 줄을 표시합니다:

```go
email, err := c.Ask(ctx, "What is their email address?",
	console.Hint("We'll send the welcome email here."),
)
```

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- When the answer must be one of a few values, like an environment, show a menu. `Choice` asks for one choice, which the person picks with the arrow keys, and returns it. `MultiChoice` lets the person pick several with the space bar, and returns them in the order you listed them: -->
환경처럼 몇 가지 값 중 하나를 답으로 선택해야 하는 경우 메뉴를 표시하세요. `Choice`는 방향키로 항목 하나를 선택하도록 요청하고 선택한 항목을 반환합니다. `MultiChoice`는 스페이스바로 여러 항목을 선택할 수 있게 하며, 항목을 나열한 순서대로 반환합니다:

```go
env, err := c.Choice(ctx, "Which environment?", []string{"production", "staging"},
	console.Default("staging"),
)
if err != nil {
	return err
}

roles, err := c.MultiChoice(ctx, "Which roles?", []string{"admin", "editor", "viewer"},
	console.Defaults("editor"),
)
```

<!-- A default must be one of the choices, and `console.Defaults` lists the choices that `MultiChoice` starts with picked. Add `console.Searchable()` to either menu to let the person filter the choices by typing, and `console.Required()` to make `MultiChoice` require at least one choice. -->
기본값은 선택지 중 하나여야 하며 `console.Defaults`는 `MultiChoice`에서 처음부터 선택되어 있을 항목들을 나열합니다. 어느 메뉴든 `console.Searchable()`을 추가하면 입력하여 선택지를 필터링할 수 있습니다. `console.Required()`를 추가하면 `MultiChoice`에서 최소 하나를 선택해야 합니다.

<!-- When you want a choice's label to differ from the value it returns, such as an environment constant of your own or a record's ID beside its name, pass `console.Item` values to `c.Select`. Each item has the `Value` that `Select` returns, the `Label` the menu shows, and an optional `Hint` shown dimmed beside the label: -->
자체 환경 상수나 이름 옆의 레코드 ID처럼 선택지의 표시 이름과 반환값을 다르게 하려면 `c.Select`에 `console.Item` 값들을 전달하세요. 각 항목에는 `Select`가 반환할 `Value`, 메뉴에 표시할 `Label`, 표시 이름 옆에 흐리게 나타낼 선택적 `Hint`가 있습니다.

```go
type Environment int

const (
	Production Environment = iota + 1
	Staging
)

env, err := c.Select(ctx, "Which environment?", []console.Item[Environment]{
	{Value: Production, Label: "Production", Hint: "Live customer traffic"},
	{Value: Staging, Label: "Staging", Hint: "Testing environment"},
}, console.Default(Staging))
```

<!-- `c.MultiSelect` does the same for several choices and returns their values. Defaults and validation functions take the items' values (like `Staging`) rather than their labels. -->
`c.MultiSelect`는 여러 항목을 선택할 때 같은 방식으로 동작하며 선택한 항목의 값을 반환합니다. 기본값과 유효성 검사 함수에는 항목의 레이블 대신 값(예: `Staging`)을 사용합니다.

<a name="searching"></a>
<!-- ### Searching -->
### Searching

<!-- A searchable menu filters choices that are already in memory, so picking one user from thousands would mean loading every user first. Use `c.Search` to query the options as the person types instead. Laravel calls your function with the current query, starting with an empty string when the prompt opens, and lists the `console.Item` results it returns. Like `c.Select`, `c.Search` returns the chosen item's `Value`: -->
검색 가능한 메뉴는 이미 메모리에 있는 선택 항목을 필터링하므로, 수천 명 중 한 명을 선택하려면 먼저 모든 사용자를 로드해야 합니다. 대신 `c.Search`를 사용하면 사용자가 입력하는 동안 선택 항목을 쿼리할 수 있습니다. Laravel은 프롬프트가 열릴 때 빈 문자열로 시작하여 현재 검색어를 전달하며 함수를 호출하고, 함수가 반환하는 `console.Item` 결과를 목록에 표시합니다. `c.Select`와 마찬가지로 `c.Search`는 선택한 항목의 `Value`를 반환합니다:

```go
userID, err := c.Search(ctx, "Which user?", func(ctx context.Context, query string) ([]console.Item[int64], error) {
	users, err := model.Query[models.User]().
		WhereContains("name", query).
		Limit(10).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	items := make([]console.Item[int64], len(users))
	for i, user := range users {
		items[i] = console.Item[int64]{Value: user.ID, Label: user.Name, Hint: user.Email}
	}

	return items, nil
}, console.Placeholder("Search by name..."))
```

<!-- Laravel waits for each search to finish before redrawing the prompt, so limit the result count and keep the query fast. If your search function returns an error, `c.Search` closes the prompt and returns that error. You may also pass `console.Hint` and `console.Validate` to guide the user or check the selected value before accepting it: -->
Laravel은 각 검색이 끝날 때까지 기다린 후 프롬프트를 다시 그리므로 결과 수를 제한하고 쿼리가 빠르게 실행되도록 하세요. 검색 함수가 오류를 반환하면 `c.Search`는 프롬프트를 닫고 해당 오류를 반환합니다. 사용자에게 안내를 제공하거나 선택한 값을 수락하기 전에 확인하도록 `console.Hint`과 `console.Validate`를 전달할 수도 있습니다:

```go
userID, err := c.Search(ctx, "Which user?", findUsers,
	console.Hint("Search by name or email."),
	console.Validate(func(id int64) error {
		if id == 1 {
			return errors.New("That user is protected.")
		}

		return nil
	}),
)
```

<!-- Search prompts don't accept `console.Default`, so they fail when the command [runs unattended](#running-unattended). Accept the value as a flag or positional argument as well, and prompt only when it's omitted. -->
검색 프롬프트는 `console.Default`를 허용하지 않으므로 명령어가 [runs unattended](#running-unattended)일 때 실패합니다. 값을 플래그나 위치 인수로도 받을 수 있게 하고, 값이 생략된 경우에만 프롬프트를 표시하세요.

<a name="suggestions-and-multiline-answers"></a>
<!-- ### Suggestions and multiline answers -->
### Suggestions and multiline answers

<!-- `Ask` can suggest answers as the person types, from either a fixed list with `console.Suggest` or a function of what's typed so far with `console.SuggestFunc`. Tab takes the highlighted suggestion: -->
`Ask`는 입력 중에 답변을 제안할 수 있습니다. `console.Suggest`로 고정 목록을 사용하거나 `console.SuggestFunc`로 현재까지 입력한 내용을 받는 함수를 사용합니다. Tab을 누르면 강조된 제안을 선택합니다.

```go
language, err := c.Ask(ctx, "Which language?", console.Suggest("Go", "Python", "TypeScript"))
if err != nil {
	return err
}

emails, err := db.Table("users").Pluck[string](ctx, "email")
if err != nil {
	return err
}

email, err := c.Ask(ctx, "Which user?", console.SuggestFunc(func(input string) []string {
	var matches []string
	for _, email := range emails {
		if strings.HasPrefix(email, input) {
			matches = append(matches, email)
		}
	}

	return matches
}))
```

<!-- Suggestions don't restrict what the person may enter, so add `console.Validate` if the answer must match a known option. The function runs on every key the person presses, so load what it needs first, as this command loads `emails`, rather than querying the database inside the function. -->
제안은 입력 가능한 값을 제한하지 않습니다. 따라서 답변이 정해진 옵션과 일치해야 한다면 `console.Validate`를 추가하세요. 함수는 키를 누를 때마다 실행됩니다. 함수 안에서 데이터베이스를 쿼리하는 대신, 이 명령어에서 `emails`를 불러오는 것처럼 필요한 데이터를 미리 불러오세요.

<!-- For longer answers, add `console.Multiline()`. Pressing Enter starts a new line, and pressing Escape shows the whole answer, which Enter then submits: -->
긴 답변에는 `console.Multiline()`을 추가하세요. Enter를 누르면 새 줄이 시작되고, Escape를 누르면 전체 답변이 표시됩니다. 이때 Enter를 누르면 제출됩니다.

```go
description, err := c.Ask(ctx, "Describe your project", console.Multiline())
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or cron job runs your command, nobody is there to answer its prompts. Pass `--no-interaction` (`-n`), and each prompt takes its default. Laravel does the same when standard input isn't a terminal. A prompt without a default then fails, and the error names the question, so give each prompt of a command that may run unattended a default, or an option that skips the prompt, as `migrate --force` skips its confirmation. -->
배포 스크립트나 cron 잡이 명령어를 실행하면 프롬프트에 답할 사람이 없습니다. `--no-interaction` (`-n`)을 전달하면 각 프롬프트가 기본값을 사용합니다. 표준 입력이 터미널이 아니어도 Laravel은 동일하게 처리합니다. 이때 기본값이 없는 프롬프트는 실패하고 오류에 질문이 표시됩니다. 따라서 무인 실행될 수 있는 명령어는 각 프롬프트에 기본값을 지정하거나, `migrate --force`가 확인을 건너뛰는 것처럼 프롬프트를 건너뛰는 옵션을 제공하세요.

<!-- Because `--quiet` doesn't turn off prompts on its own, pass both options for fully unattended runs: -->
`--quiet`만으로는 프롬프트가 꺼지지 않으므로 완전한 무인 실행에는 두 옵션을 모두 전달하세요.

```shell
laravel user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of records, a progress bar shows the person running it how far along the work is. Use a progress bar when you know the total number of items, or a spinner when you don't. For example, this command deletes unpublished drafts while advancing a progress bar: -->
명령어가 수천 개의 레코드를 처리할 때 진행률 표시줄로 실행자에게 작업이 얼마나 진행되었는지 보여줄 수 있습니다. 전체 항목 수를 알면 진행률 표시줄을, 모르면 스피너를 사용하세요. 예를 들어 다음 명령어는 미발행 초안을 삭제하면서 진행률 표시줄을 갱신합니다.

```go
package commands

import (
	"context"

	"go.laravel.com/console"
	"go.laravel.com/model"

	"app/models"
)

// PrunePosts deletes unpublished drafts.
type PrunePosts struct{}

func (*PrunePosts) Name() string        { return "posts:prune" }
func (*PrunePosts) Description() string { return "Delete every unpublished draft" }

func (*PrunePosts) Run(ctx context.Context, c *console.Console) error {
	drafts, err := model.Query[models.Post]().WhereNull("published_at").Get(ctx)
	if err != nil {
		return err
	}

	bar := c.Progress(len(drafts), "Deleting drafts...")

	for _, draft := range drafts {
		if err := model.Delete(ctx, &draft); err != nil {
			bar.Fail("Couldn't delete the drafts.")

			return err
		}

		bar.Advance(1)
	}

	bar.Finish("Drafts deleted.")

	return nil
}
```

<!-- A spinner follows the same lifecycle without a total count: -->
스피너도 전체 개수 없이 같은 생명주기를 따릅니다.

```go
spinner := c.Spinner("Loading users...")

users, err := model.Query[models.User]().Get(ctx)
if err != nil {
	spinner.Fail("Couldn't load the users.")

	return err
}

spinner.Finish("Users loaded.")
```

<!-- Call `Message` to change the display's label and `Hint` to show dimmed text under it. End every progress bar or spinner with `Finish`, `Cancel`, or `Fail`. These methods only change what the terminal shows, so return an error from `Run` to fail the command as well. You may call `Advance` from several goroutines at once. -->
표시되는 레이블을 변경하려면 `Message`를 호출하고, 그 아래에 흐리게 표시된 텍스트를 보여 주려면 `Hint`를 호출하세요. 모든 진행률 표시줄이나 스피너는 `Finish`, `Cancel` 또는 `Fail`로 종료하세요. 이러한 메서드는 터미널에 표시되는 내용만 변경하므로, 명령도 실패하게 하려면 `Run`에서 오류를 반환하세요. 여러 고루틴에서 동시에 `Advance`를 호출할 수 있습니다.

<!-- While a progress bar or spinner is showing, the messages your command writes (like `c.Warn`) appear above it. Ask any questions before you start one, and show one at a time. When the output isn't a terminal, for example in a log file, a progress bar shows only the message it ends with. -->
진행률 표시줄이나 스피너가 표시되는 동안 명령이 출력하는 메시지(예: `c.Warn`)는 그 위에 나타납니다. 질문은 진행률 표시줄이나 스피너를 시작하기 전에 하고, 한 번에 하나씩 표시하세요. 출력 대상이 터미널이 아닌 경우(예: 로그 파일), 진행률 표시줄은 종료 시의 메시지만 표시합니다.

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `c.ProgressEach` runs a function for each item of a slice and advances the progress bar after each one. Here is `posts:prune` written with `ProgressEach`: -->
`c.ProgressEach`는 슬라이스의 각 항목에 함수를 실행하고 매 항목 후 진행률 표시줄을 갱신합니다. 다음은 `ProgressEach`로 작성한 `posts:prune`입니다.

```go
drafts, err := model.Query[models.Post]().WhereNull("published_at").Get(ctx)
if err != nil {
	return err
}

return c.ProgressEach(
	"Deleting drafts...",
	drafts,
	func(draft models.Post, bar *console.Progress) error {
		bar.Message("Deleting " + draft.Title + "...")

		return model.Delete(ctx, &draft)
	},
)
```

<!-- If the function returns an error, `ProgressEach` stops at once, fails the progress bar, and returns the error. -->
함수가 오류를 반환하면 `ProgressEach`는 즉시 중단하고 진행률 표시줄을 실패로 표시한 뒤 오류를 반환합니다.

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- Use `c.Spin` to show a spinner while a function runs and return what the function returns: -->
함수 실행 중 스피너를 표시하고 함수의 반환값을 반환하려면 `c.Spin`을 사용하세요.

```go
users, err := c.Spin("Loading users...", func() ([]models.User, error) {
	return model.Query[models.User]().Get(ctx)
})
```

<!-- If the function returns an error, the spinner shows the failure and `Spin` returns the error. -->
함수가 오류를 반환하면 스피너가 실패를 표시하고 `Spin`이 오류를 반환합니다.

<!-- To show several progress bars and spinners together under one heading (for example, for work running in its own goroutines), start them from the `*console.ProgressGroup` that `c.ProgressGroup` returns, then end that group with `Finish`. -->
여러 진행률 표시줄과 스피너를 하나의 제목 아래에 함께 표시하려면(예: 각자의 고루틴에서 실행되는 작업의 경우), `c.ProgressGroup`이 반환하는 `*console.ProgressGroup`에서 시작한 다음 `Finish`로 해당 그룹을 종료하세요.

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C or when a process manager sends `SIGTERM`. By default, Laravel then ends the context that `Run` receives, so a query in progress fails. If your command returns an error that wraps the context's error, it exits with status 130 and prints nothing more, and a second Ctrl+C ends the process at once. -->
사용자가 Ctrl+C를 누르거나 프로세스 관리자가 `SIGTERM`을 보내면 운영체제는 명령어에 시그널을 보냅니다. 기본적으로 Laravel은 이때 `Run`이 받은 컨텍스트를 종료하여 진행 중인 쿼리가 실패합니다. 명령어가 컨텍스트 오류를 감싼 오류를 반환하면 추가 출력 없이 상태 130으로 종료합니다. Ctrl+C를 두 번 누르면 프로세스가 즉시 종료됩니다.

<!-- Sometimes a command shouldn't stop partway through a step. To finish the current unit of work before exiting, trap the signal. List the signals in a `Signals` method, and Laravel sends them to `c.Signals` instead of ending the command's context, so you may stop at a safe checkpoint. `console.ShutdownSignals()` returns the standard shutdown signals for the current platform (`os.Interrupt` and `SIGTERM` on Unix, `os.Interrupt` on Windows). For example, this command deletes drafts a hundred at a time and stops after finishing the current page: -->
단계 도중에 명령어를 멈추면 안 되는 경우도 있습니다. 현재 작업 단위를 완료한 뒤 종료하려면 시그널을 포착하세요. `Signals` 메서드에 시그널을 나열하면 Laravel은 명령어의 컨텍스트를 종료하는 대신 `c.Signals`로 전달하여 안전한 지점에서 멈출 수 있게 합니다. `console.ShutdownSignals()`는 현재 플랫폼의 표준 종료 시그널(Unix에서는 `os.Interrupt`와 `SIGTERM`, Windows에서는 `os.Interrupt`)을 반환합니다. 예를 들어 다음 명령어는 초안을 한 번에 100개씩 삭제하고 현재 페이지를 마친 뒤 멈춥니다.

```go
package commands

import (
	"context"
	"os"

	"go.laravel.com/console"
	"go.laravel.com/db"
)

// PrunePosts deletes unpublished drafts.
type PrunePosts struct{}

func (*PrunePosts) Name() string         { return "posts:prune" }
func (*PrunePosts) Description() string  { return "Delete every unpublished draft" }
func (*PrunePosts) Signals() []os.Signal { return console.ShutdownSignals() }

func (*PrunePosts) Run(ctx context.Context, c *console.Console) error {
	for {
		ids, err := db.Table("posts").
			WhereNull("published_at").
			OrderBy("id").
			Limit(100).
			Pluck[int64](ctx, "id")
		if err != nil || len(ids) == 0 {
			return err
		}

		if _, err := db.Table("posts").WhereIn("id", ids).Delete(ctx); err != nil {
			return err
		}

		select {
		case <-c.Signals:
			c.Info("Stopped. Run the command again to delete the rest.")

			return console.Exit(130)
		default:
		}
	}
}
```

<!-- Trapping a signal doesn't stop the command or change its exit status, and a second Ctrl+C doesn't end the process either. Returning `console.Exit(130)` when interrupted follows the standard shell convention for Ctrl+C, so calling scripts know the work didn't finish. A prompt still stops when the signal arrives while it waits for an answer, and the command exits with status 130. -->
시그널 포착 자체로는 명령어가 멈추거나 종료 상태가 바뀌지 않으며 두 번째 Ctrl+C도 프로세스를 종료하지 않습니다. 중단될 때 `console.Exit(130)`을 반환하면 Ctrl+C의 표준 셸 관례를 따라 호출한 스크립트가 작업이 완료되지 않았음을 알 수 있습니다. 다만 답변을 기다리는 프롬프트는 시그널이 도착하면 멈추며 명령어는 상태 130으로 종료합니다.

<!-- `os.Interrupt` handles Ctrl+C on every platform. On Unix, you may also trap `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, and `syscall.SIGUSR2`. -->
`os.Interrupt`는 모든 플랫폼에서 Ctrl+C를 처리합니다. Unix에서는 `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, `syscall.SIGUSR2`도 포착할 수 있습니다.

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Commands such as `serve`, `queue:work`, or a feed poller of your own run until they're stopped. Wait for the context with `select`, and return when the context ends. By default, Laravel runs each command inside a [trace](tracing.md) span for its whole lifetime. On a command that never exits, that span stays open forever and groups all of the command's work into a single unfinished trace. Add a `LongRunning` method that returns `true`, and the command runs without the span: -->
`serve`, `queue:work` 또는 직접 만든 피드 폴러 같은 명령어는 중단될 때까지 실행됩니다. `select`로 컨텍스트를 기다렸다가 컨텍스트가 종료되면 반환하세요. 기본적으로 Laravel은 명령어의 전체 수명 동안 하나의 [trace](tracing.md) 스팬 안에서 명령어를 실행합니다. 종료되지 않는 명령어에서는 스팬이 계속 열려 있고 모든 작업이 하나의 미완료 트레이스로 묶입니다. `true`를 반환하는 `LongRunning` 메서드를 추가하면 스팬 없이 명령어를 실행합니다.

```go
package commands

import (
	"context"
	"time"

	"go.laravel.com/console"

	"app/feeds"
)

// WatchFeeds fetches new posts until it's stopped.
type WatchFeeds struct{}

func (*WatchFeeds) Name() string        { return "feeds:watch" }
func (*WatchFeeds) Description() string { return "Fetch new posts from every feed until stopped" }
func (*WatchFeeds) LongRunning() bool   { return true }

func (*WatchFeeds) Run(ctx context.Context, c *console.Console) error {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		if err := feeds.Refresh(ctx); err != nil {
			return err
		}

		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
	}
}
```

<!-- When the work only needs to happen on a timetable, [schedule](scheduling.md) it instead, so you don't need a process manager to keep the command running. -->
정해진 시간에만 수행하면 되는 작업이라면 [schedule](scheduling.md)을 사용하세요. 그러면 명령어를 계속 실행하기 위한 프로세스 관리자가 필요하지 않습니다.

<!-- If a long-running command keeps state in memory that needs periodic upkeep, such as counters you flush to the database, enable your application's [ticks](tasks.md#ticks) for that command by adding a `WithTicks` method returning `true`: -->
데이터베이스로 내보낼 카운터처럼 장기 실행 명령어가 주기적으로 관리해야 하는 상태를 메모리에 보관한다면, `true`를 반환하는 `WithTicks` 메서드를 추가하여 해당 명령어에서 애플리케이션의 [ticks](tasks.md#ticks)를 활성화하세요.

```go
func (*WatchFeeds) LongRunning() bool { return true }
func (*WatchFeeds) WithTicks() bool   { return true }
```

<!-- Inside those ticks, `laravel.CurrentHost(ctx)` reports `HostCommand` with `Command` set to `"feeds:watch"`, and any tick with `RunOnShutdown` runs one final time when the command exits. -->
이 틱 안에서 `laravel.CurrentHost(ctx)`는 `Command`가 `"feeds:watch"`로 설정된 `HostCommand`를 반환합니다. `RunOnShutdown`이 설정된 틱은 명령어가 종료될 때 마지막으로 한 번 실행됩니다.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Console commands and [scheduled tasks](scheduling.md) can start [background work](context.md#background-work) by passing their `ctx` to `laravel.Background`, as handlers call `r.Background`. When the command returns, Laravel waits for the background work to finish before the process exits. For example, this command announces a post to a webhook in the background: -->
핸들러에서 `r.Background`를 호출하듯, 콘솔 명령어와 [scheduled tasks](scheduling.md)는 `ctx`를 `laravel.Background`에 전달하여 [background work](context.md#background-work)를 시작할 수 있습니다. 명령어가 반환되면 Laravel은 백그라운드 작업이 끝날 때까지 기다린 뒤 프로세스를 종료합니다. 예를 들어 다음 명령어는 백그라운드에서 웹훅으로 게시물을 알립니다.

```go
package commands

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/httpclient"
	"go.laravel.com/model"

	"app/models"
)

// AnnouncePost announces a published post.
type AnnouncePost struct{}

func (*AnnouncePost) Name() string        { return "posts:announce" }
func (*AnnouncePost) Description() string { return "Announce a post to the newsletter service" }

func (*AnnouncePost) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{
			Name:        "ID",
			Description: "The ID of the post to announce",
			Required:    true,
		},
	}
}

func (*AnnouncePost) Run(ctx context.Context, c *console.Console) error {
	post, err := model.Find[models.Post](ctx, c.Args[0])
	if err != nil {
		return err
	}

	laravel.Background(ctx, func(ctx context.Context) error {
		_, err := httpclient.JSON(map[string]any{"post_id": post.ID, "title": post.Title}).
			EnsureSuccessful().
			Post(ctx, "https://example.com/webhooks/announcements")

		return err
	})

	c.Successf("Announcing %q.", post.Title)

	return nil
}
```

<!-- Laravel waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default), then cancels the context of any work still running. Background work's errors and panics are logged without changing the command's exit status. -->
Laravel은 최대 `SERVER_SHUTDOWN_TIMEOUT`(기본값 20초)까지 기다린 뒤 실행 중인 작업의 컨텍스트를 취소합니다. 백그라운드 작업의 오류와 패닉은 기록되지만 명령어의 종료 상태는 바꾸지 않습니다.

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To test a command, build a test client with [`laraveltest.New`](testing.md#configuring-your-tests), then pass the command line (the part after `laravel`) to its `Command` method: -->
명령어를 테스트하려면 [`laraveltest.New`](testing.md#configuring-your-tests)로 테스트 클라이언트를 구성한 다음 `Command` 메서드에 명령줄(`laravel` 뒤의 부분)을 전달하세요.

```go
package feature_test

import (
	"testing"

	"go.laravel.com/date"
	"go.laravel.com/db"

	"app/tests"
)

func TestPruningDeletesOnlyStaleDrafts(t *testing.T) {
	client := tests.New(t)
	now := date.Now(client.Context())

	err := db.Table("posts").Insert(client.Context(),
		db.Values{"title": "Old draft", "updated_at": now.AddDate(0, -2, 0)},
		db.Values{"title": "Older draft", "updated_at": now.AddDate(0, -3, 0)},
		db.Values{"title": "New draft", "updated_at": now},
	)
	if err != nil {
		t.Fatal(err)
	}

	client.Command("posts:prune --days=30").
		AssertSuccessful().
		AssertErrorOutputContains("Deleted 2 drafts.")

	client.AssertDatabaseMissing("posts", db.Values{"title": "Old draft"})
	client.AssertDatabaseHas("posts", db.Values{"title": "New draft"})
}
```

<!-- The command runs in the test's process with the test client's database, so it sees the rows the test created. Laravel captures standard output and standard error separately. Results from `Line` and `Table` go to standard output (`AssertOutputContains`), while messages (from `Info`, `Success`, `Warn`, and `Error`) and the error `Run` returns go to standard error (`AssertErrorOutputContains`). Use `AssertOutputMissing`, `AssertErrorOutputMissing`, and `AssertNoOutput` to check for absent output, and `AssertExitCode` or `AssertFailed` to check the exit status. -->
명령은 테스트 클라이언트의 데이터베이스를 사용하여 테스트 프로세스에서 실행되므로 테스트가 생성한 행에 접근할 수 있습니다. Laravel은 표준 출력과 표준 오류를 별도로 캡처합니다. `Line` 및 `Table`의 결과는 표준 출력(`AssertOutputContains`)으로 전달되고, 메시지(`Info`, `Success`, `Warn`, `Error`에서 생성)와 `Run`이 반환하는 오류는 표준 오류(`AssertErrorOutputContains`)로 전달됩니다. 출력이 없는지 확인하려면 `AssertOutputMissing`, `AssertErrorOutputMissing`, `AssertNoOutput`을 사용하고, 종료 상태를 확인하려면 `AssertExitCode` 또는 `AssertFailed`을 사용하세요.

<!-- `Command` splits the command line on spaces, and quotes group words into one argument. To pass exact argument strings, use `CommandArgs`: -->
`Command`은 명령줄을 공백으로 분리하며, 따옴표는 여러 단어를 하나의 인수로 묶습니다. 인수 문자열을 정확히 전달하려면 `CommandArgs`을 사용하세요:

```go
client.CommandArgs([]string{"posts:publish", "42", "--force"}).AssertSuccessful()
```

<!-- To test prompts, pass a `laraveltest.Answer` for each question, in the order the command asks them: -->
프롬프트를 테스트하려면 명령어가 질문하는 순서대로 각 질문에 `laraveltest.Answer`를 전달하세요.

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("What is their email address?", "taylor@laravel.com"),
	laraveltest.Answer("Choose a password", "secret-password"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- Answer a `MultiChoice` with the choices separated by commas (like `"admin, editor"`), a `Select` or `MultiSelect` with the items' labels (like `"Staging"`), and a multiline prompt with the lines joined by `\n`. For `c.Search` prompts, pass `laraveltest.AnswerSearch` with the query to run and the label or 1-based position of the result to pick: -->
`MultiChoice`에는 선택 항목을 쉼표로 구분하여 답하고(예: `"admin, editor"`), `Select` 또는 `MultiSelect`에는 항목의 레이블로 답하며(예: `"Staging"`), 여러 줄 프롬프트에는 각 줄을 `\n`로 연결하여 답합니다. `c.Search` 프롬프트에는 실행할 검색어와 선택할 결과의 레이블 또는 1부터 시작하는 위치를 `laraveltest.AnswerSearch`에 전달합니다:

```go
client.Command("users:ban",
	laraveltest.AnswerSearch("Which user?", "tay", "Taylor Otwell"),
	laraveltest.Answer("Ban this user?", "yes"),
).AssertSuccessful()
```

<!-- The test fails when the command asks a question that the next answer isn't for, or never asks a question that you answered. Without any answers, each prompt takes its default, as with `-n`. -->
명령어가 다음 답변에 해당하지 않는 질문을 하거나 답변을 지정한 질문을 하지 않으면 테스트가 실패합니다. 답변이 없으면 `-n`에서와 같이 각 프롬프트는 기본값을 사용합니다.

<!-- To test signal traps, send a simulated signal with `laraveltest.Signal`: -->
시그널 트랩을 테스트하려면 `laraveltest.Signal`으로 모의 시그널을 보내세요:

```go
client.Command("posts:prune", laraveltest.Signal(os.Interrupt)).
	AssertExitCode(130).
	AssertErrorOutputContains("Stopped.")
```

<!--
> [!WARNING]
> Commands do their real work in tests. For example, running `key:generate` without `--show` writes your `.env` file. `serve` doesn't return until its context ends, so test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> 명령은 테스트에서도 실제 작업을 수행합니다. 예를 들어 `--show` 없이 `key:generate`을 실행하면 `.env` 파일에 씁니다. `serve`은 해당 컨텍스트가 종료될 때까지 반환하지 않으므로, 대신 [HTTP tests](testing.md#making-requests)으로 라우트를 테스트하세요.
