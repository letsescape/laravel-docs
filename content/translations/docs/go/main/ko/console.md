<!-- # Console -->
# Console

<!--
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Clearing the cache](#clearing-the-cache)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Menus](#menus)
    - [Suggestions and multiline answers](#suggestions-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Several bars at once](#several-bars-at-once)
- [Stopping a command](#stopping-a-command)
    - [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Clearing the cache](#clearing-the-cache)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Menus](#menus)
    - [Suggestions and multiline answers](#suggestions-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Several bars at once](#several-bars-at-once)
- [Stopping a command](#stopping-a-command)
    - [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Not all of your application's work starts with a web request. You may need to import a CSV file every night, delete stale drafts, or fix a few rows in production. Console commands handle this work. They're part of your application's own binary, so a command reads the same configuration and database as your routes. -->
애플리케이션의 모든 작업이 웹 요청으로 시작되는 것은 아닙니다. 매일 밤 CSV 파일을 가져오거나, 오래된 초안을 삭제하거나, 프로덕션 환경에서 몇 개의 행을 수정해야 할 수도 있습니다. 콘솔 명령어는 이러한 작업을 처리합니다. 콘솔 명령어는 애플리케이션 자체 바이너리의 일부이므로 라우트와 동일한 설정과 데이터베이스를 읽습니다.

<!-- When you run the binary without a command, it serves your application. When you name a command, it runs that command instead: -->
명령어 없이 바이너리를 실행하면 애플리케이션을 서비스합니다. 명령어를 지정하면 대신 해당 명령어를 실행합니다:

```shell
go run .                       # serve the application
go run . route:list            # run a command
go run . list                  # list every command
go run . help route:list       # show a command's help
```

<!-- In production, you run the binary you built with the same arguments, such as `./app migrate --force`. -->
프로덕션 환경에서는 `./app migrate --force`과 같이 동일한 인수로 빌드한 바이너리를 실행합니다.

<!-- This page covers serving your application and writing commands of your own. Each feature's guide covers the commands that come with it. For example, `route:list` is in [Routing](routing.md#listing-your-routes), `key:generate` is in [Encryption](encryption.md), `migrate` is in [Migrations](migrations.md), `queue:work` is in [Queues](queues.md#running-the-worker), and `schedule:run` is in [Task scheduling](scheduling.md#running-the-scheduler). -->
이 페이지에서는 애플리케이션을 서비스하는 방법과 직접 명령어를 작성하는 방법을 다룹니다. 각 기능의 가이드에서는 해당 기능에 포함된 명령어를 다룹니다. 예를 들어, `route:list`은 [Routing](routing.md#listing-your-routes)에서, `key:generate`는 [Encryption](encryption.md)에서, `migrate`는 [Migrations](migrations.md)에서, `queue:work`는 [Queues](queues.md#running-the-worker)에서, `schedule:run`은 [Task scheduling](scheduling.md#running-the-scheduler)에서 다룹니다.

<a name="serving-your-application"></a>
<!-- ## Serving your application -->
## Serving your application

<!-- The `serve` command runs when you don't name one. It serves your application on `127.0.0.1:8000` until you press Ctrl+C. You may pass `--host` and `--port` to listen somewhere else: -->
명령어를 지정하지 않으면 `serve` 명령어가 실행됩니다. Ctrl+C를 누를 때까지 `127.0.0.1:8000`에서 애플리케이션을 서비스합니다. 다른 주소나 포트에서 수신 대기하려면 `--host` 및 `--port`을 전달할 수 있습니다:

```shell
go run .
go run . serve --host=0.0.0.0 --port=8080
```

<!-- Without those options, the host and port come from the `SERVER_HOST` and `SERVER_PORT` [environment variables](configuration.md). In a container, set `SERVER_HOST=0.0.0.0` so the server listens on every interface. On Laravel Cloud, the server listens on the port that Cloud gives it, unless you set `SERVER_HOST` or `SERVER_PORT` yourself. -->
이러한 옵션을 지정하지 않으면 호스트와 포트는 `SERVER_HOST` 및 `SERVER_PORT` [environment variables](configuration.md)에서 가져옵니다. 컨테이너에서는 서버가 모든 인터페이스에서 수신 대기하도록 `SERVER_HOST=0.0.0.0`을 설정하세요. Laravel Cloud에서는 `SERVER_HOST` 또는 `SERVER_PORT`를 직접 설정하지 않는 한, 서버가 Cloud에서 제공하는 포트에서 수신 대기합니다.

<!-- The server logs one line for each request, which shows the request's status and how long it took. `LOG_LEVEL` decides which lines appear, as the [logging guide](logging.md) describes. -->
서버는 각 요청에 대해 한 줄씩 로그를 기록하며, 여기에는 요청의 상태와 소요 시간이 표시됩니다. [logging guide](logging.md)에 설명된 대로, `LOG_LEVEL`이 표시되는 줄을 결정합니다.

<!-- When you deploy, your process manager stops the old server with `SIGTERM`, and Ctrl+C does the same thing on your machine. The server stops accepting connections, then gives the requests, [background work](context.md#background-work), and [ticks](scheduling.md#ticks) in progress up to 20 seconds to finish: -->
배포할 때 프로세스 관리자는 `SIGTERM`로 기존 서버를 중지하며, 로컬 컴퓨터에서는 Ctrl+C가 같은 역할을 합니다. 서버는 연결 수락을 중단한 다음, 진행 중인 요청, [background work](context.md#background-work) 및 [ticks](scheduling.md#ticks)이 완료될 때까지 최대 20초 동안 기다립니다:

```text
● Stopping. Waiting up to 20s for the work in progress.
```

<!-- To change the wait, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds. Keep it below your process manager's grace period, so the server finishes stopping before the process manager kills it. To learn what happens to a request that's still running at the deadline, check out the lifecycle guide's section on [shutting down](lifecycle.md#shutting-down). -->
대기 시간을 변경하려면 `SERVER_SHUTDOWN_TIMEOUT`를 초 단위 값으로 설정하세요. 프로세스 관리자가 서버를 강제로 종료하기 전에 서버가 종료를 마칠 수 있도록, 이 값을 프로세스 관리자의 유예 시간보다 짧게 유지하세요. 제한 시간에 도달해도 계속 실행 중인 요청이 어떻게 처리되는지 알아보려면 수명 주기 가이드의 [shutting down](lifecycle.md#shutting-down) 섹션을 확인하세요.

<a name="serving-the-application-yourself"></a>
<!-- ### Serving the application yourself -->
### Serving the application yourself

<!-- Sometimes you may want your own `main` function, such as one that also runs a queue consumer in the same process. Build the application with `laravel.New`, then call its `Serve` method with an address: -->
같은 프로세스에서 큐 소비자도 실행하는 경우처럼, 직접 작성한 `main` 함수가 필요할 때가 있습니다. `laravel.New`로 애플리케이션을 생성한 다음, 주소를 전달하여 애플리케이션의 `Serve` 메서드를 호출하세요:

```go
package main

import (
	"context"
	"log"

	laravel "github.com/laravel/go-framework"

	"app/bootstrap"
)

func main() {
	app, err := laravel.New(bootstrap.Options())
	if err != nil {
		log.Fatal(err)
	}
	defer app.Close()

	if err := app.Serve(context.Background(), ":8080"); err != nil {
		log.Fatal(err)
	}
}
```

<!-- `Serve` stops gracefully, as the `serve` command does, when its context ends or the process receives `SIGINT` or `SIGTERM`. Unlike `laravel.Run`, `Serve` doesn't set the default logger or copy your `.env` file into the process's environment. Laravel still reads `.env` for your configuration. -->
`Serve`는 컨텍스트가 종료되거나 프로세스가 `SIGINT` 또는 `SIGTERM`을 수신하면 `serve` 명령과 마찬가지로 정상적으로 종료됩니다. `laravel.Run`와 달리 `Serve`는 기본 로거를 설정하거나 `.env` 파일을 프로세스 환경에 복사하지 않습니다. Laravel은 여전히 구성을 위해 `.env`를 읽습니다.

<!-- The application is also a standard `http.Handler`, so you may pass it to an `http.Server` of your own instead. Your server then decides when to stop, and Laravel doesn't run [ticks](scheduling.md#ticks) for it. Once your server has stopped, call `app.WaitBackground` with a deadline to let the requests' [background work](context.md#background-work) finish, then call `app.Close`. -->
애플리케이션은 표준 `http.Handler`이기도 하므로, 대신 직접 만든 `http.Server`에 전달할 수 있습니다. 이 경우 서버가 중지 시점을 결정하며, Laravel은 해당 서버를 위해 [ticks](scheduling.md#ticks)을 실행하지 않습니다. 서버가 중지되면 요청의 [background work](context.md#background-work)이 완료될 수 있도록 마감 시한을 지정하여 `app.WaitBackground`를 호출한 다음, `app.Close`를 호출하세요.

<a name="clearing-the-cache"></a>
<!-- ## Clearing the cache -->
## Clearing the cache

<!-- After a deploy that changes what your application caches, you may want to start from an empty cache. The `cache:clear` command removes every value from your application's [cache](cache.md) store: -->
애플리케이션이 캐시하는 내용을 변경하는 배포 후에는 빈 캐시로 시작하고 싶을 수 있습니다. `cache:clear` 명령은 애플리케이션의 [cache](cache.md) 저장소에서 모든 값을 제거합니다:

```shell
go run . cache:clear
```

<!-- The default `memory` store lives inside each process, so `cache:clear` can only empty the copy in its own process, and the command warns you about that. To empty the cache of a running server, restart the server. -->
기본 `memory` 저장소는 각 프로세스 내부에 있으므로, `cache:clear`는 자신의 프로세스에 있는 복사본만 비울 수 있으며 명령은 이에 대한 경고를 표시합니다. 실행 중인 서버의 캐시를 비우려면 서버를 다시 시작하세요.

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Besides the built-in commands, you may write your own. New applications keep them in the `commands` package, and each command gets its own file. To start a new command, run `make:command` with the name you'll type to run it: -->
기본 제공 명령 외에도 직접 명령을 작성할 수 있습니다. 새 애플리케이션은 명령을 `commands` 패키지에 보관하며, 각 명령에는 별도의 파일이 있습니다. 새 명령 작성을 시작하려면 해당 명령을 실행할 때 입력할 이름을 지정하여 `make:command`을 실행하세요:

```shell
go run . make:command posts:prune
```

<!-- `make:command` writes `commands/prune_posts.go` and adds the new command to the `All` list in `commands/commands.go`, which `bootstrap/app.go` [registers](#registering-commands). A command is a type with four methods. `Name` is what you type to run it, `Description` is its line in `list` and `--help`, `Flags` declares its options, and `Run` does the work. For example, this command deletes drafts that nobody has edited in a while: -->
`make:command`는 `commands/prune_posts.go`를 작성하고 `commands/commands.go`의 `All` 목록에 새 명령어를 추가하며, 이 목록은 `bootstrap/app.go` [registers](#registering-commands). 명령어는 네 가지 메서드가 있는 타입입니다. `Name`는 명령어를 실행할 때 입력하는 이름이고, `Description`는 `list` 및 `--help`에 표시되는 설명이며, `Flags`는 옵션을 선언하고, `Run`은 작업을 수행합니다. 예를 들어, 다음 명령어는 한동안 아무도 수정하지 않은 초안을 삭제합니다:

```go
package commands

import (
	"context"
	"flag"

	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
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

	deleted, err := db.Table("posts").WhereNull("published_at").Where("updated_at", "<", cutoff).Delete(ctx)
	if err != nil {
		return err
	}

	c.Successf("Deleted %d drafts.", deleted)

	return nil
}
```

<!-- Once the command is in the `All` list, you may run it and read its help: -->
명령어가 `All` 목록에 추가되면 실행하고 도움말을 읽을 수 있습니다:

```shell
go run . posts:prune --days=90
go run . posts:prune --help
```

<!-- The `ctx` that `Run` receives carries your application, as `r` does in a handler. That means `config.From(ctx)` returns your configuration, and the queries and models you run with `ctx` use your application's database. `services.From(ctx)` returns your application's own [services](structure.md#the-services-directory), such as a payment provider's client. A command has no HTTP request, so it has no session or cookies. The `*console.Console` writes the command's [output](#writing-output) and asks its [questions](#prompting-for-input). -->
`Run`이 받는 `ctx`는 핸들러의 `r`처럼 애플리케이션을 담고 있습니다. 따라서 `config.From(ctx)`는 설정을 반환하고, `ctx`를 사용해 실행하는 쿼리와 모델은 애플리케이션의 데이터베이스를 사용합니다. `services.From(ctx)`는 결제 제공업체의 클라이언트와 같은 애플리케이션 자체의 [services](structure.md#the-services-directory)를 반환합니다. 명령어에는 HTTP 요청이 없으므로 세션이나 쿠키도 없습니다. `*console.Console`는 명령어의 [output](#writing-output)를 작성하고 [questions](#prompting-for-input)를 통해 질문합니다.

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- `Flags` declares the command's options on a standard `flag.FlagSet`. You'll usually bind each option to a field of the command, as `--days` is bound to `p.days` above. Laravel parses the options before it calls `Run`, and lists them in `--help`. Each run starts from the default you registered, so an option set on one run doesn't carry over to the next. If a command has no options, leave out `Flags`. -->
`Flags`는 표준 `flag.FlagSet`에 명령어의 옵션을 선언합니다. 일반적으로 위에서 `--days`를 `p.days`에 바인딩한 것처럼 각 옵션을 명령어의 필드에 바인딩합니다. Laravel은 `Run`를 호출하기 전에 옵션을 파싱하고, `--help`에 나열합니다. 실행할 때마다 등록한 기본값에서 시작하므로 한 번 실행할 때 설정한 옵션이 다음 실행으로 이어지지 않습니다. 명령어에 옵션이 없으면 `Flags`를 생략하세요.

<!-- Sometimes a command needs values that aren't options, such as the IDs of the posts to publish. Laravel puts the arguments that follow the options in `c.Args`. Describe them in an `Arguments` method, so `--help` lists them and Laravel exits with status 2 when a required argument is missing. For example, this command publishes the posts whose IDs it receives: -->
때로는 명령어에 게시할 게시물의 ID처럼 옵션이 아닌 값이 필요합니다. Laravel은 옵션 뒤에 오는 인수를 `c.Args`에 넣습니다. `Arguments` 메서드에 인수를 정의하면 `--help`에 나열되고 필수 인수가 누락되었을 때 Laravel이 상태 코드 2으로 종료됩니다. 예를 들어, 다음 명령어는 전달받은 ID에 해당하는 게시물을 게시합니다:

```go
package commands

import (
	"context"

	laravel "github.com/laravel/go-framework"
	"github.com/laravel/go-framework/console"
	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"
)

// PublishPosts publishes drafts.
type PublishPosts struct{}

func (*PublishPosts) Name() string        { return "posts:publish" }
func (*PublishPosts) Description() string { return "Publish draft posts" }

func (*PublishPosts) Arguments() []laravel.Argument {
	return []laravel.Argument{{Name: "ID", Description: "The IDs of the posts to publish", Required: true, Many: true}}
}

func (*PublishPosts) Run(ctx context.Context, c *console.Console) error {
	_, err := db.Table("posts").WhereIn("id", c.Args).Update(ctx, db.Values{"published_at": date.Now(ctx)})

	return err
}
```

```shell
go run . posts:publish 3 7 12
```

<!-- Without an `Arguments` method, a command takes no arguments, and Laravel rejects any it receives. -->
`Arguments` 메서드가 없으면 명령어는 인수를 받지 않으며, Laravel은 전달되는 모든 인수를 거부합니다.

<!-- Every command also accepts `-q`, `-v`, `-vv`, and `-vvv` for its [output](#quiet-and-verbose-output), `-n` for its [prompts](#running-unattended), and `-h` for its help. Your commands can't declare options with those names. -->
모든 명령어는 [output](#quiet-and-verbose-output)에 사용할 `-q`, `-v`, `-vv`, `-vvv`와 [prompts](#running-unattended)에 사용할 `-n`, 도움말에 사용할 `-h`도 받습니다. 작성하는 명령어에서는 이러한 이름으로 옵션을 선언할 수 없습니다.

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command whose `Run` returns `nil` exits with status 0. When `Run` returns an error, Laravel prints the error, [reports](errors.md#reporting-errors) it to your report hook and your daily log files, and exits with status 1. A command that panics is reported the same way, with the panic's stack. A mistake on the command line, such as an option the command doesn't have, exits with status 2 and shows the command's usage. -->
`Run`가 `nil`을 반환하는 명령어는 상태 코드 0으로 종료됩니다. `Run`이 오류를 반환하면 Laravel은 오류를 출력하고, 보고 훅과 일별 로그 파일에 [reports](errors.md#reporting-errors)하며, 상태 코드 1으로 종료됩니다. 패닉이 발생한 명령어도 패닉의 스택과 함께 같은 방식으로 보고됩니다. 명령어에 없는 옵션을 사용하는 등 명령줄에서 실수하면 상태 코드 2으로 종료되고 명령어의 사용법이 표시됩니다.

<!-- For example, if a nightly import can't reach the server it reads from, the error reaches your error tracker as well as the cron log. You don't need to report the error yourself before you return it. The terminal shows the error once, because the `stderr` and `stdout` log channels leave out the report's log line. -->
예를 들어, 매일 밤 실행되는 가져오기 작업이 데이터를 읽어 오는 서버에 연결할 수 없으면 오류가 cron 로그뿐 아니라 오류 추적기에도 전달됩니다. 오류를 반환하기 전에 직접 보고할 필요는 없습니다. `stderr` 및 `stdout` 로그 채널이 보고 내용의 로그 줄을 제외하므로 터미널에는 오류가 한 번만 표시됩니다.

<!-- Sometimes a script that runs your command needs a status of its own, such as a check that exits with 3 when it finds problems. Return `console.Exit` with the status, and Laravel exits with that status without printing or reporting anything more: -->
명령을 실행하는 스크립트에 자체 상태 코드가 필요한 경우가 있습니다. 예를 들어, 문제를 발견하면 3으로 종료하는 검사 작업이 그렇습니다. 해당 상태 코드를 지정한 `console.Exit`을 반환하면 Laravel은 더 이상 아무것도 출력하거나 보고하지 않고 해당 상태 코드로 종료합니다:

```go
if len(problems) > 0 {
	c.Errorf("%d posts have broken links.", len(problems))

	return console.Exit(3)
}
```

<!-- A command that [stops because of Ctrl+C](#stopping-a-command) exits with status 130. -->
[stops because of Ctrl+C](#stopping-a-command)하는 명령은 상태 코드 130으로 종료됩니다.

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Go can't find the types in a package on its own, so `commands/commands.go` lists your commands. `make:command` adds each new command to the end of the list: -->
Go는 패키지에 있는 타입을 스스로 찾을 수 없으므로 `commands/commands.go`에 명령을 나열합니다. `make:command`은 새 명령을 각각 목록 끝에 추가합니다:

```go
var All = []laravel.Command{
	&PrunePosts{},
	&PublishPosts{},
}
```

<!-- `bootstrap/app.go` registers the list with `Commands`: -->
`bootstrap/app.go`은 `Commands`으로 목록을 등록합니다:

```go
func Options() laravel.Options {
	return laravel.Options{
		Routes:   laravel.Routes{Web: routes.Web, API: routes.API, Health: "/up"},
		Commands: commands.All,
	}
}
```

<!-- When you write a command by hand, add it to `All` yourself. The `list` command shows your commands beside Laravel's. A colon in the name, as in `posts:prune`, groups the command with the other commands whose names start with `posts`. -->
명령을 직접 작성할 때는 `All`에 직접 추가하세요. `list` 명령은 사용자가 작성한 명령을 Laravel의 명령과 함께 표시합니다. `posts:prune`처럼 이름에 콜론을 넣으면 이름이 `posts`로 시작하는 다른 명령과 같은 그룹으로 묶입니다.

<!-- If you run a command often, you may give it a shorter name to type as well. Add an `Aliases` method that lists the other names, and the command runs by each of them. The command's help lists its aliases: -->
명령을 자주 실행한다면 입력하기 더 짧은 이름을 추가로 지정할 수도 있습니다. 다른 이름을 나열하는 `Aliases` 메서드를 추가하면 각 이름으로 명령을 실행할 수 있습니다. 명령의 도움말에는 별칭이 나열됩니다:

```go
func (*PublishPosts) Aliases() []string { return []string{"publish"} }
```

```shell
go run . publish 3 7 12
```

<!-- An alias can't be the name or alias of another command, so the application refuses to start when two commands claim the same name. -->
별칭은 다른 명령의 이름이나 별칭과 같을 수 없으므로 두 명령이 같은 이름을 사용하면 애플리케이션이 시작을 거부합니다.

<!-- [Packages](packages.md#commands) may add commands too. If one of your commands has the same name as a package's command, your command replaces the package's. If it has the same name as one of Laravel's commands, or as another of your own, the application refuses to start, and the error names the duplicate command. -->
[Packages](packages.md#commands)도 명령어를 추가할 수 있습니다. 여러분의 명령어 중 하나가 패키지의 명령어와 이름이 같으면, 여러분의 명령어가 패키지의 명령어를 대체합니다. Laravel의 명령어 또는 여러분이 작성한 다른 명령어와 이름이 같으면 애플리케이션이 시작을 거부하며, 오류에 중복된 명령어의 이름이 표시됩니다.

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- While a command works, it tells the person running it what it's doing and what it did. Each message starts with a colored marker. Messages that report progress go to standard output along with the command's results. Warnings and errors go to standard error, so a script or a cron log that runs the command can tell a problem apart from its normal output: -->
명령어는 실행되는 동안 실행한 사람에게 무엇을 하고 있는지, 무엇을 했는지 알려줍니다. 각 메시지는 색상이 있는 표시로 시작합니다. 진행 상황을 알리는 메시지는 명령어의 결과와 함께 표준 출력으로 전달됩니다. 경고와 오류는 표준 오류로 전달되므로, 명령어를 실행하는 스크립트나 cron 로그에서 문제를 일반 출력과 구분할 수 있습니다:

```go
c.Info("Importing users...")
c.Step("Reading users.csv...")
c.Success("Imported.")

c.Warn("Skipping a duplicate.")
c.Error("Could not read users.csv.")
```

<!-- A command's results go to standard output too. `Line` writes a line of text, `NewLine` writes an empty line, and `Table` writes rows as aligned columns under their headers: -->
명령어의 결과도 표준 출력으로 전달됩니다. `Line`는 텍스트 한 줄을 출력하고, `NewLine`는 빈 줄을 출력하며, `Table`는 각 헤더 아래에 열을 정렬하여 행을 출력합니다:

```go
c.Line("Import complete.")
c.NewLine()

c.Table([]string{"Name", "Email"}, [][]string{
	{"Taylor", "taylor@laravel.com"},
	{"Abigail", "abigail@laravel.com"},
})
```

<!-- Each method has a version ending in `f` that formats its message as `fmt.Sprintf` does: -->
각 메서드에는 이름이 `f`로 끝나는 버전이 있으며, 이 버전은 `fmt.Sprintf`와 같은 방식으로 메시지의 형식을 지정합니다:

```go
c.Successf("Imported %d users.", imported)
c.Linef("%d rows skipped", skipped)
```

<!-- To show a message with a title, such as the next steps after an install, use `Note`. The title gets the `Info` marker, and the body goes under the title: -->
설치 후 다음 단계 안내처럼 제목이 있는 메시지를 표시하려면 `Note`를 사용하세요. 제목에는 `Info` 표시가 붙고, 본문은 제목 아래에 표시됩니다:

```go
c.Note("Next steps", "Review your configuration, then run the import.")
```

<!-- If you use a library that writes to an `io.Writer`, such as an `encoding/csv` writer, pass it `c.Stdout()`. -->
`encoding/csv` 라이터처럼 `io.Writer`에 쓰는 라이브러리를 사용한다면, 해당 라이브러리에 `c.Stdout()`를 전달하세요.

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To color part of a line, write the line with `Markup`. Inside a tag, `fg` sets the text's color, `bg` sets its background, and `options` sets its style. Separate them with semicolons, and close the tag with `</>`: -->
줄의 일부에 색상을 적용하려면 `Markup`로 해당 줄을 출력하세요. 태그 안에서 `fg`는 텍스트 색상을, `bg`는 배경을, `options`는 스타일을 설정합니다. 각 설정을 세미콜론으로 구분하고, `</>`로 태그를 닫으세요:

```go
c.Markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>")

name, err := c.Ask(ctx, "What is your name?")
if err != nil {
	return err
}

c.Markup("<fg=sky-400>Hello, " + console.Escape(name) + ".</>")
```

<!-- A color may be an ANSI name such as `red` or `bright-blue`, one of the [Tailwind CSS colors](https://tailwindcss.com/docs/colors) such as `emerald-400`, or a hex value such as `#ff8800`. The options are `bold`, `underscore`, `blink`, `reverse`, and `conceal`. Wrap text that you didn't write, such as the user's answer above, in `console.Escape`, so Laravel doesn't read a `<` in the text as a tag. Like `Line`, `Markup` writes to standard output. When the output isn't a terminal, `Markup` writes the text without its styles. -->
색상은 `red`나 `bright-blue` 같은 ANSI 이름, `emerald-400` 같은 [Tailwind CSS colors](https://tailwindcss.com/docs/colors) 중 하나, 또는 `#ff8800` 같은 16진수 값일 수 있습니다. 옵션은 `bold`, `underscore`, `blink`, `reverse`, `conceal`입니다. 위의 사용자 답변처럼 직접 작성하지 않은 텍스트는 `console.Escape`로 감싸서 Laravel이 텍스트의 `<`를 태그로 읽지 않도록 하세요. `Line`처럼 `Markup`도 표준 출력으로 출력합니다. 출력 대상이 터미널이 아니면 `Markup`는 스타일 없이 텍스트를 출력합니다.

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts `-q`, or `--quiet`, which hides everything except `c.Error` and the command's failure. Every command also accepts `-v`, or `--verbose`, for more detail, and `-vv` and `-vvv` for more still. If a script builds the command line, `--verbose=2` and `--verbose=3` set the level with a number: -->
모든 명령은 `-q` 또는 `--quiet`을 지원하며, 이 옵션은 `c.Error`와 명령의 실패를 제외한 모든 내용을 숨깁니다. 또한 모든 명령은 더 자세한 정보를 표시하는 `-v` 또는 `--verbose`를 지원하며, `-vv`와 `-vvv`를 사용하면 더 많은 정보를 표시합니다. 스크립트에서 명령줄을 구성하는 경우, `--verbose=2`과 `--verbose=3`은 숫자로 수준을 설정합니다:

```shell
go run . users:import -v
go run . users:import -vvv
go run . users:import --quiet
```

<!-- To write a line that only appears with more detail, use `Verbose`, `VeryVerbose`, or `Debug`, or their versions ending in `f`. Each line shows only at its own level or higher: -->
더 자세한 정보를 표시할 때만 나타나는 줄을 출력하려면 `Verbose`, `VeryVerbose` 또는 `Debug`를 사용하거나, 이름이 `f`로 끝나는 버전을 사용하세요. 각 줄은 해당 줄의 수준 이상에서만 표시됩니다:

```go
c.Info("Importing users...")
c.Verbose("Reading users.csv")
c.VeryVerbose("Checking each user record")
c.Debug("Using the CSV importer")
```

<!--
| Option | Shows |
| --- | --- |
| `-q`, `--quiet` | `c.Error` and command failures |
| None | Results, messages, and progress |
| `-v` | Also `Verbose` lines |
| `-vv` | Also `VeryVerbose` lines |
| `-vvv` | Also `Debug` lines |
-->
| 옵션 | 표시 내용 |
| --- | --- |
| `-q`, `--quiet` | `c.Error` 및 명령 실패 |
| 없음 | 결과, 메시지 및 진행 상황 |
| `-v` | `Verbose` 줄도 표시 |
| `-vv` | `VeryVerbose` 줄도 표시 |
| `-vvv` | `Debug` 줄도 표시 |

<!-- Sometimes a detail is expensive to work out, such as a count that runs a query. Compare `c.Verbosity` with the level first, so the query only runs when the line will show: -->
쿼리를 실행해 개수를 세는 경우처럼, 세부 정보를 구하는 데 비용이 많이 들 때가 있습니다. 먼저 `c.Verbosity`를 해당 수준과 비교하면 출력될 줄이 있을 때만 쿼리가 실행됩니다:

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

<!-- When a command needs answers from the person running it, such as the name and password of a user to create, you may ask for them. `Ask` asks a question, `Secret` asks for input that stays hidden as it's typed, such as a password, and `Confirm` asks a yes or no question: -->
명령을 실행하는 사람에게 생성할 사용자의 이름과 비밀번호 같은 답변을 받아야 한다면 입력을 요청할 수 있습니다. `Ask`는 질문을 하고, `Secret`는 비밀번호처럼 입력하는 동안 표시되지 않는 입력을 요청하며, `Confirm`는 예 또는 아니요로 답하는 질문을 합니다:

```go
func (*CreateUser) Run(ctx context.Context, c *console.Console) error {
	name, err := c.Ask(ctx, "What is the user's name?", console.Required())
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

	// Create the user...

	c.Success("User created.")

	return nil
}
```

<!-- The last argument to `Confirm` is the answer that the person gets by pressing Enter. To give `Ask` a default, pass an option such as `console.Default("high")`. To check an answer, pass `console.Validate` with a function. When the function returns an error, the prompt shows the error's message and asks again: -->
`Confirm`의 마지막 인수는 사용자가 Enter를 눌렀을 때 선택되는 답변입니다. `Ask`에 기본값을 지정하려면 `console.Default("high")` 같은 옵션을 전달하세요. 답변을 검증하려면 `console.Validate`에 함수를 전달하세요. 함수가 오류를 반환하면 프롬프트에 오류 메시지가 표시되고 다시 입력을 요청합니다:

```go
email, err := c.Ask(ctx, "What is their email address?", console.Required(), console.Validate(func(email string) error {
	if !strings.Contains(email, "@") {
		return errors.New("Enter an email address.")
	}

	return nil
}))
```

<!-- You may also help the person answer. On a terminal, `console.Placeholder` shows an example in the empty answer without making the example the answer. `console.Hint` shows a line under the question, such as what the answer is for: -->
사용자가 답변하도록 도울 수도 있습니다. 터미널에서 `console.Placeholder`는 빈 답변란에 예시를 표시하지만, 그 예시가 답변으로 사용되지는 않습니다. `console.Hint`는 질문 아래에 답변의 용도 같은 안내 문구를 한 줄로 표시합니다:

```go
email, err := c.Ask(ctx, "What is their email address?",
	console.Placeholder("you@example.com"),
	console.Hint("We'll send the welcome email here."),
)
```

<!-- Each prompt takes the command's context, so Ctrl+C stops the prompt, and the command exits with status 130. -->
각 프롬프트는 명령의 컨텍스트를 받으므로 Ctrl+C를 누르면 프롬프트가 중단되고 명령이 상태 130로 종료됩니다.

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- When the answer must be one of a few values, such as an environment, show a menu. `Choice` asks for one choice and returns it. `MultiChoice` lets the person pick several choices and returns them in the order you listed them. On a terminal, the person moves through the menu with the arrow keys and presses Enter to answer. In a `MultiChoice` menu, the space bar picks each choice first. Elsewhere, the person types a choice or its number, or several separated by commas for `MultiChoice`: -->
환경처럼 몇 가지 값 중 하나로 답해야 할 때는 메뉴를 표시하세요. `Choice`는 하나를 선택하도록 요청하고 선택한 항목을 반환합니다. `MultiChoice`는 여러 항목을 선택할 수 있게 하고, 항목을 나열한 순서대로 반환합니다. 터미널에서는 화살표 키로 메뉴를 이동하고 Enter를 눌러 답변합니다. `MultiChoice` 메뉴에서는 먼저 스페이스바로 각 항목을 선택합니다. 그 외의 환경에서는 항목이나 항목의 번호를 입력하며, `MultiChoice`의 경우에는 여러 항목을 쉼표로 구분하여 입력합니다:

```go
env, err := c.Choice(ctx, "Which environment?", []string{"production", "staging"}, console.Default("staging"))
if err != nil {
	return err
}

roles, err := c.MultiChoice(ctx, "Which roles?", []string{"admin", "editor", "viewer"}, console.Defaults("editor"))
```

<!-- A default must be one of the choices. `console.Defaults` lists the choices that `MultiChoice` starts with picked, and `console.Required()` makes `MultiChoice` refuse an answer with no choices. For a long list, add `console.Searchable()`, so the person can filter the menu by typing. -->
기본값은 선택 항목 중 하나여야 합니다. `console.Defaults`는 `MultiChoice`에서 처음부터 선택되어 있을 항목을 나열하고, `console.Required()`는 `MultiChoice`가 아무 항목도 선택하지 않은 답변을 거부하도록 합니다. 목록이 길면 `console.Searchable()`를 추가하여 사용자가 입력으로 메뉴를 필터링할 수 있게 하세요.

<a name="suggestions-and-multiline-answers"></a>
<!-- ### Suggestions and multiline answers -->
### Suggestions and multiline answers

<!-- Sometimes the person may type any answer, but a few answers are likely, such as the languages your team uses. `console.Suggest` offers the suggestions that start with what the person has typed so far. Tab takes the highlighted suggestion, and the arrow keys move between suggestions. When the suggestions depend on what's typed, such as the users whose email address matches, pass a function to `console.SuggestFunc` instead: -->
사용자가 어떤 답변이든 입력할 수 있지만, 팀에서 사용하는 언어처럼 몇 가지 답변이 유력한 경우가 있습니다. `console.Suggest`는 사용자가 지금까지 입력한 내용으로 시작하는 추천 항목을 제공합니다. Tab을 누르면 강조 표시된 추천 항목이 입력되고, 화살표 키로 추천 항목 사이를 이동할 수 있습니다. 이메일 주소가 일치하는 사용자처럼 입력 내용에 따라 추천 항목이 달라지는 경우에는 대신 `console.SuggestFunc`에 함수를 전달하세요:

```go
language, err := c.Ask(ctx, "Which language?", console.Suggest("Go", "Python", "TypeScript"))
if err != nil {
	return err
}

var emails []string
if err := db.Table("users").Pluck(ctx, "email", &emails); err != nil {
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

<!-- Suggestions don't restrict the answer, so add `console.Validate` if the answer must be one of the suggestions. The function runs on every key the person presses, so load what it needs first, as this command loads `emails`, rather than querying the database inside the function. -->
제안은 답변을 제한하지 않으므로, 답변이 반드시 제안 중 하나여야 한다면 `console.Validate`를 추가하세요. 이 함수는 사용자가 키를 누를 때마다 실행되므로, 함수 안에서 데이터베이스를 쿼리하는 대신 이 명령이 `emails`를 미리 로드하는 것처럼 필요한 데이터를 먼저 로드하세요.

<!-- For a longer answer, such as a description, add `console.Multiline()`. Enter then starts a new line. When the person is done, Escape shows the whole answer, and Enter submits it: -->
설명처럼 긴 답변을 받으려면 `console.Multiline()`를 추가하세요. 그러면 Enter를 누를 때 새 줄이 시작됩니다. 작성을 마친 뒤 Escape를 누르면 전체 답변이 표시되고, Enter를 누르면 제출됩니다:

```go
description, err := c.Ask(ctx, "Describe your project", console.Multiline())
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or a cron job runs your command, nobody is there to answer its prompts. Pass `-n`, or `--no-interaction`, and each prompt takes its default. Laravel does the same when standard input isn't a terminal. A prompt without a default then fails, and the error names the question. If a command may run unattended, give each of its prompts a default, or an option that skips the prompt, as `migrate --force` skips its confirmation. -->
배포 스크립트나 cron 작업이 명령을 실행할 때는 프롬프트에 응답할 사람이 없습니다. `-n` 또는 `--no-interaction`를 전달하면 각 프롬프트가 기본값을 사용합니다. Laravel은 표준 입력이 터미널이 아닐 때도 동일하게 동작합니다. 이 경우 기본값이 없는 프롬프트는 실패하며, 오류에 해당 질문이 명시됩니다. 명령이 무인으로 실행될 수 있다면 각 프롬프트에 기본값을 지정하거나, `migrate --force`가 확인 절차를 건너뛰는 것처럼 프롬프트를 건너뛰는 옵션을 제공하세요.

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of rows, a progress bar tells the person running it how far along the work is. Show a progress bar when you know how much work there is, or a spinner when you don't. For example, this command deletes every draft and advances the bar after each one: -->
명령이 수천 개의 행을 처리할 때 진행률 표시줄은 명령을 실행한 사람에게 작업이 얼마나 진행되었는지 알려줍니다. 작업량을 알고 있다면 진행률 표시줄을, 모른다면 스피너를 표시하세요. 예를 들어 다음 명령은 모든 초안을 삭제하고 하나를 삭제할 때마다 표시줄을 앞으로 이동시킵니다:

```go
func (p *PrunePosts) Run(ctx context.Context, c *console.Console) error {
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

<!-- End every bar with `Finish`, `Cancel`, or `Fail`, which replace the bar with a message. These methods only change what the terminal shows, so return an error from `Run` to fail the command as well. While the bar runs, `Message` changes its label, such as to name the draft being deleted, and `Hint` shows dimmed text under the bar, such as the draft's author. An empty hint removes the line. You may call `Advance` from several goroutines at once: -->
모든 표시줄은 `Finish`, `Cancel` 또는 `Fail`로 종료하세요. 이 메서드들은 표시줄을 메시지로 대체합니다. 이 메서드들은 터미널에 표시되는 내용만 변경하므로, 명령도 실패하게 하려면 `Run`에서 오류를 반환하세요. 표시줄이 진행되는 동안 `Message`는 삭제 중인 초안의 이름을 표시하는 등의 용도로 레이블을 변경하며, `Hint`는 초안 작성자와 같은 텍스트를 표시줄 아래에 흐리게 표시합니다. 빈 힌트를 지정하면 해당 줄이 제거됩니다. 여러 고루틴에서 동시에 `Advance`를 호출할 수 있습니다:

```go
bar.Message("Deleting " + draft.Title + "...")
bar.Hint("Last edited by " + draft.Author)
```

<!-- When you can't count the work, such as a single slow query, show a spinner instead. `console.Spin` shows a spinner while a function runs, and returns what the function returns. If the function fails, the spinner shows the failure, and `Spin` returns the error: -->
오래 걸리는 단일 쿼리처럼 작업량을 셀 수 없다면 대신 스피너를 표시하세요. `console.Spin`는 함수가 실행되는 동안 스피너를 표시하고, 함수가 반환하는 값을 반환합니다. 함수가 실패하면 스피너가 실패를 표시하고 `Spin`는 오류를 반환합니다:

```go
users, err := console.Spin(c, "Loading users...", func() ([]models.User, error) {
	return model.Query[models.User]().Get(ctx)
})
```

<!-- To end a spinner yourself, start it with `c.Spinner("Loading users...")`, then end it with `Finish`, `Cancel`, or `Fail`, as you'd end a bar. -->
스피너를 직접 종료하려면 `c.Spinner("Loading users...")`로 시작한 다음, 표시줄을 종료할 때처럼 `Finish`, `Cancel` 또는 `Fail`로 종료하세요.

<!-- While a bar or spinner is showing, the messages your command writes, such as `c.Warn`, appear above the bar. So do the lines your code [logs](logging.md) to the `stderr` channel. Ask any questions before you start a bar or spinner, and show only one at a time. When the output isn't a terminal, such as in a log file or a test, a bar shows only the message it ends with, and `-q` hides everything except `Fail`. -->
표시줄이나 스피너가 표시되는 동안 `c.Warn` 등으로 명령이 출력하는 메시지는 표시줄 위에 나타납니다. 코드가 `stderr` 채널에 [logs](logging.md)하는 줄도 마찬가지입니다. 질문은 표시줄이나 스피너를 시작하기 전에 하고, 한 번에 하나만 표시하세요. 로그 파일이나 테스트처럼 출력 대상이 터미널이 아닌 경우 표시줄은 종료 시의 메시지만 표시하며, `-q`는 `Fail`를 제외한 모든 것을 숨깁니다.

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- Most bars count the items of a slice, so `console.ProgressEach` does that for you. It runs a function for each item, under a bar that advances after each item. This loop does the same work as the `posts:prune` command above, and names each draft as it deletes the draft: -->
대부분의 진행률 표시줄은 슬라이스의 항목 수를 세므로, `console.ProgressEach`가 이 작업을 대신 처리합니다. 각 항목에 대해 함수를 실행하며, 항목 하나를 처리할 때마다 진행률 표시줄이 전진합니다. 이 루프는 위의 `posts:prune` 명령과 동일한 작업을 수행하며, 각 초안을 삭제할 때 해당 초안의 이름을 표시합니다:

```go
err = console.ProgressEach(c, "Deleting drafts...", drafts, func(draft models.Post, bar *console.Progress) error {
	bar.Message("Deleting " + draft.Title + "...")

	return model.Delete(ctx, &draft)
})
```

<!-- The first error stops the loop and fails the bar, and `ProgressEach` returns the error. When the error comes from the context ending, such as after Ctrl+C, the bar shows that the work was cancelled. -->
첫 번째 오류가 발생하면 루프가 중단되고 진행률 표시줄이 실패 상태가 되며, `ProgressEach`가 해당 오류를 반환합니다. Ctrl+C를 누른 뒤처럼 컨텍스트가 종료되어 오류가 발생한 경우, 진행률 표시줄은 작업이 취소되었음을 표시합니다.

<a name="several-bars-at-once"></a>
<!-- ### Several bars at once -->
### Several bars at once

<!-- When a command does several pieces of work at the same time, such as in goroutines of its own, you may show a bar or spinner for each piece under one heading. Create the heading with `c.ProgressGroup`, and start each bar or spinner from the group it returns. End each bar as you'd end any other, then end the group: -->
명령이 자체 고루틴 등에서 여러 작업을 동시에 수행하는 경우, 하나의 제목 아래에 각 작업의 진행률 표시줄이나 스피너를 표시할 수 있습니다. `c.ProgressGroup`로 제목을 만들고, 반환된 그룹에서 각 진행률 표시줄이나 스피너를 시작하세요. 각 진행률 표시줄을 평소와 같이 종료한 다음, 그룹을 종료하세요:

```go
group := c.ProgressGroup("Preparing the application...")
assets := group.Spinner("Building assets...")
records := group.Progress(len(rows), "Importing records...")

var work errgroup.Group
work.Go(func() error {
	if err := buildAssets(ctx); err != nil {
		assets.Fail("Couldn't build the assets.")
		return err
	}
	assets.Finish("Assets built.")

	return nil
})
work.Go(func() error {
	for _, row := range rows {
		if err := db.Table("records").Insert(ctx, row); err != nil {
			records.Fail("Couldn't import the records.")
			return err
		}
		records.Advance(1)
	}
	records.Finish("Records imported.")

	return nil
})

err := work.Wait()
group.Finish("Application ready.")
```

<!-- Here `buildAssets` stands for code of your own, `rows` holds a `db.Values` for each record, and `errgroup` is `golang.org/x/sync/errgroup`. If any bar or spinner in a group failed, the group ends as failed even when you call `Finish`, so the heading never reports success for work that failed. -->
여기서 `buildAssets`는 직접 작성한 코드를 나타내고, `rows`에는 각 레코드의 `db.Values`가 들어 있으며, `errgroup`는 `golang.org/x/sync/errgroup`입니다. 그룹 내 진행률 표시줄이나 스피너 중 하나라도 실패했다면, `Finish`를 호출하더라도 그룹은 실패 상태로 종료되므로 제목에 실패한 작업이 성공한 것으로 표시되는 일은 없습니다.

<a name="stopping-a-command"></a>
<!-- ## Stopping a command -->
## Stopping a command

<!-- The operating system tells your command to stop when someone presses Ctrl+C, or when a process manager sends `SIGTERM`. Laravel then ends the context that `Run` receives. A query in progress fails, and your command may finish the work at hand before it returns. A second Ctrl+C ends the process at once. -->
누군가 Ctrl+C를 누르거나 프로세스 관리자가 `SIGTERM`를 보내면 운영 체제는 명령에 중지하도록 알립니다. 그러면 Laravel은 `Run`가 받는 컨텍스트를 종료합니다. 진행 중인 쿼리는 실패하며, 명령은 반환하기 전에 현재 처리 중인 작업을 마칠 수 있습니다. Ctrl+C를 두 번째로 누르면 프로세스가 즉시 종료됩니다.

<!-- If your command returns an error that wraps the context's error, such as from a query that Ctrl+C canceled, the command exits with status 130 and prints nothing more. If your command sees the context end and returns `nil`, it exits with status 0. -->
Ctrl+C로 취소된 쿼리에서 발생한 오류처럼 명령이 컨텍스트의 오류를 래핑한 오류를 반환하면, 명령은 상태 코드 130로 종료되고 더 이상 아무것도 출력하지 않습니다. 명령이 컨텍스트의 종료를 확인하고 `nil`을 반환하면, 상태 코드 0로 종료됩니다.

<!-- To stop between pieces of work, check `ctx.Err()` before each piece. For example, this command imports a list of users, and when someone presses Ctrl+C, it stops after the user it's importing: -->
작업 사이에 중지하려면 각 작업 전에 `ctx.Err()`를 확인하세요. 예를 들어, 이 명령은 사용자 목록을 가져오며, 누군가 Ctrl+C를 누르면 현재 가져오는 사용자의 처리를 마친 뒤 중지합니다:

```go
func (i *ImportUsers) Run(ctx context.Context, c *console.Console) error {
	users, err := readUsers(i.file)
	if err != nil {
		return err
	}

	for n, user := range users {
		if ctx.Err() != nil {
			c.Warnf("Stopped after %d users. Run the command again to import the rest.", n)

			return nil
		}

		if err := db.Table("users").Insert(ctx, user); err != nil {
			return err
		}
	}

	return nil
}
```

<!-- Here, `readUsers` is your application's own code, which returns a `db.Values` for each row of the file. -->
여기서 `readUsers`는 애플리케이션에서 직접 작성한 코드로, 파일의 각 행에 대해 `db.Values`를 반환합니다.

<a name="handling-signals"></a>
<!-- ### Handling signals -->
### Handling signals

<!-- Ending the context stops a query in progress. Sometimes a command shouldn't stop partway through a step, such as a command that deletes drafts a page at a time. To decide for yourself when to stop, trap the signal instead. List the signals in a `Signals` method, and Laravel sends them to `c.Signals` rather than ending the command's context. This command deletes drafts a hundred at a time, and finishes the page it's on before it stops: -->
컨텍스트가 종료되면 진행 중인 쿼리가 중단됩니다. 초안을 한 페이지씩 삭제하는 명령어처럼, 단계를 처리하는 도중에 중단되면 안 되는 명령어도 있습니다. 중단 시점을 직접 결정하려면 대신 시그널을 포착하세요. `Signals` 메서드에 시그널을 나열하면 Laravel은 명령어의 컨텍스트를 종료하는 대신 해당 시그널을 `c.Signals`로 보냅니다. 이 명령어는 초안을 한 번에 100개씩 삭제하며, 현재 페이지의 처리를 마친 후 중단합니다:

```go
func (*PrunePosts) Signals() []os.Signal { return []os.Signal{os.Interrupt, syscall.SIGTERM} }

func (p *PrunePosts) Run(ctx context.Context, c *console.Console) error {
	for {
		var ids []int64
		err := db.Table("posts").WhereNull("published_at").OrderBy("id").Limit(100).Pluck(ctx, "id", &ids)
		if err != nil || len(ids) == 0 {
			return err
		}
		if _, err := db.Table("posts").WhereIn("id", ids).Delete(ctx); err != nil {
			return err
		}

		select {
		case <-c.Signals:
			c.Warn("Stopped. Run the command again to delete the rest.")

			return console.Exit(130)
		default:
		}
	}
}
```

<!-- When the command stops early, it returns `console.Exit(130)`. A shell gives that status to a command that Ctrl+C stops, so a script that runs `posts:prune` can tell that some drafts are left. A command that traps `os.Interrupt` decides when to stop, so a second Ctrl+C doesn't end the process either. Prompts are the exception. If Ctrl+C or `SIGTERM` arrives while a prompt waits for an answer, the prompt stops, and the command exits with status 130, as it would without the trap. -->
명령어가 일찍 중단되면 `console.Exit(130)`을 반환합니다. 셸은 Ctrl+C로 중단된 명령어에 이 상태 코드를 부여하므로, `posts:prune`을 실행하는 스크립트는 일부 초안이 남아 있음을 알 수 있습니다. `os.Interrupt`를 포착하는 명령어는 중단 시점을 직접 결정하므로, Ctrl+C를 두 번째로 눌러도 프로세스가 종료되지 않습니다. 프롬프트는 예외입니다. 프롬프트가 응답을 기다리는 동안 Ctrl+C 또는 `SIGTERM`이 전달되면 프롬프트가 중단되고, 명령어는 시그널을 포착하지 않을 때와 마찬가지로 상태 코드 130으로 종료됩니다.

<!-- `os.Interrupt` is Ctrl+C on every platform. On Unix, you may also trap `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, and `syscall.SIGUSR2`. For example, a long import might print how many rows it has imported when it receives `SIGUSR1`. -->
`os.Interrupt`은 모든 플랫폼에서 Ctrl+C에 해당합니다. Unix에서는 `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, `syscall.SIGUSR2`도 포착할 수 있습니다. 예를 들어, 시간이 오래 걸리는 가져오기 작업은 `SIGUSR1`을 받으면 지금까지 가져온 행 수를 출력할 수 있습니다.

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Some commands never finish on their own. For example, a command that fetches your feeds every five minutes runs until you stop it, as `serve` does. Wait for the context with `select`, and return when the context ends: -->
일부 명령어는 스스로 종료되지 않습니다. 예를 들어, 5분마다 피드를 가져오는 명령어는 `serve`처럼 직접 중단할 때까지 실행됩니다. `select`로 컨텍스트를 기다리고, 컨텍스트가 종료되면 반환하세요:

```go
func (*WatchFeeds) Run(ctx context.Context, c *console.Console) error {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		if err := refreshFeeds(ctx); err != nil {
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

<!-- Here, `refreshFeeds` is your application's own code that fetches the feeds. -->
여기서 `refreshFeeds`는 피드를 가져오는 애플리케이션 자체 코드입니다.

<!-- Laravel runs every command inside a [trace](tracing.md) span that lasts as long as the command does. For a command that never ends, the span would stay open for the life of the process, and everything the command does would join one trace that never finishes. Add a `LongRunning` method that returns `true`, and Laravel runs the command without the span, as it runs `serve` and `queue:work`: -->
Laravel은 모든 명령어를 명령어 실행 시간 동안 유지되는 [trace](tracing.md) 스팬 안에서 실행합니다. 끝나지 않는 명령어의 경우, 스팬은 프로세스가 살아 있는 동안 계속 열린 상태로 유지되며 명령어가 수행하는 모든 작업은 끝나지 않는 하나의 트레이스에 포함됩니다. `true`를 반환하는 `LongRunning` 메서드를 추가하면 Laravel은 `serve` 및 `queue:work`를 실행할 때처럼 스팬 없이 명령어를 실행합니다:

```go
func (*WatchFeeds) LongRunning() bool { return true }
```

<!-- When the work only needs to happen on a timetable, [schedule](scheduling.md) it instead. The scheduler runs your command each time it's due, and you don't need a process manager to keep it running. -->
작업을 정해진 시간에만 수행하면 된다면, 대신 [schedule](scheduling.md)하세요. 스케줄러가 실행 시간이 될 때마다 명령어를 실행하므로, 명령어를 계속 실행 상태로 유지할 프로세스 관리자가 필요하지 않습니다.

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Sometimes a command should report back right away while slower work finishes behind it, such as a call to another service. A command may start [background work](context.md#background-work) by passing its `ctx` to `laravel.Background`, as a handler calls `r.Background`. When the command returns, Laravel waits for the background work before the process exits. For example, this `posts:announce` command tells a webhook about the post whose ID it receives: -->
다른 서비스 호출처럼 시간이 오래 걸리는 작업은 뒤에서 마무리하도록 두고, 명령어는 즉시 응답해야 할 때가 있습니다. 핸들러가 `r.Background`을 호출하는 것처럼, 명령어도 자신의 `ctx`를 `laravel.Background`에 전달하여 [background work](context.md#background-work)을 시작할 수 있습니다. 명령어가 반환되면 Laravel은 프로세스를 종료하기 전에 백그라운드 작업이 끝나기를 기다립니다. 예를 들어, 이 `posts:announce` 명령어는 전달받은 ID에 해당하는 게시물을 웹훅에 알립니다:

```go
func (*AnnouncePost) Run(ctx context.Context, c *console.Console) error {
	post, err := model.Find[models.Post](ctx, c.Args[0])
	if err != nil {
		return err
	}

	laravel.Background(ctx, func(ctx context.Context) error {
		return webhooks.PostPublished(ctx, post)
	})

	c.Info("Announcing the post.")

	return nil
}
```

<!-- Here `webhooks` stands for code of your own that calls another service. Laravel waits up to `SERVER_SHUTDOWN_TIMEOUT`, 20 seconds by default, then cancels the context of any work still running. Laravel logs the errors and panics of background work, but they don't change the command's exit status. -->
여기서 `webhooks`는 다른 서비스를 호출하는 직접 작성한 코드를 나타냅니다. Laravel은 최대 `SERVER_SHUTDOWN_TIMEOUT`(기본값은 20초) 동안 기다린 후, 아직 실행 중인 작업의 컨텍스트를 취소합니다. Laravel은 백그라운드 작업의 오류와 패닉을 로그에 기록하지만, 이로 인해 명령의 종료 상태가 바뀌지는 않습니다.

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To run a command in a test, build a test client with [`laraveltest.New`](testing.md), then call its `Command` method with the command line as you'd type it after `go run .`: -->
테스트에서 명령을 실행하려면 [`laraveltest.New`](testing.md)로 테스트 클라이언트를 생성한 다음, `go run .` 뒤에 입력할 명령줄을 클라이언트의 `Command` 메서드에 전달하여 호출합니다:

```go
package feature_test

import (
	"testing"

	"github.com/laravel/go-framework/date"
	"github.com/laravel/go-framework/db"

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
		AssertOutputContains("Deleted 2 drafts.")

	client.AssertDatabaseMissing("posts", db.Values{"title": "Old draft"})
	client.AssertDatabaseHas("posts", db.Values{"title": "New draft"})
}
```

<!-- The command runs in the test's process and uses the test client's database, so it sees the rows that the test created. -->
명령은 테스트 프로세스에서 실행되며 테스트 클라이언트의 데이터베이스를 사용하므로, 테스트에서 생성한 행을 조회할 수 있습니다.

<!-- Laravel captures the command's two output streams separately. Results and messages, such as those from `Line`, `Table`, `Info`, and `Success`, go to standard output, so check them with `AssertOutputContains`. Warnings and errors from `Warn` and `Error` go to standard error, so check them with `AssertErrorOutputContains`. The error that `Run` returns goes to standard error too, as it does when you run the command yourself. For example, if `posts:prune` returned the error "Pass at least one day." for `--days=0`, this test would check for its message: -->
Laravel은 명령의 두 출력 스트림을 별도로 캡처합니다. `Line`, `Table`, `Info`, `Success` 등의 결과와 메시지는 표준 출력으로 전달되므로 `AssertOutputContains`로 확인합니다. `Warn`와 `Error`의 경고와 오류는 표준 오류로 전달되므로 `AssertErrorOutputContains`로 확인합니다. `Run`이 반환하는 오류도 명령을 직접 실행할 때와 마찬가지로 표준 오류로 전달됩니다. 예를 들어 `posts:prune`가 `--days=0`에 대해 "Pass at least one day."라는 오류를 반환한다면, 다음 테스트로 해당 메시지를 확인할 수 있습니다:

```go
client.Command("posts:prune --days=0").
	AssertFailed().
	AssertErrorOutputContains("Pass at least one day.")
```

<!-- `AssertOutputMissing` and `AssertErrorOutputMissing` check that a stream doesn't contain some text, and `AssertNoOutput` checks that the command printed nothing. `AssertExitCode` and `AssertFailed` check the exit status. -->
`AssertOutputMissing`와 `AssertErrorOutputMissing`은 스트림에 특정 텍스트가 포함되어 있지 않은지 확인하고, `AssertNoOutput`는 명령이 아무것도 출력하지 않았는지 확인합니다. `AssertExitCode`와 `AssertFailed`는 종료 상태를 확인합니다.

<!-- `Command` splits the command line on spaces, and quotes group words into one argument. To pass the arguments exactly as you write them, use `CommandArgs`: -->
`Command`는 공백을 기준으로 명령줄을 나누며, 따옴표는 단어들을 하나의 인수로 묶습니다. 인수를 작성한 그대로 전달하려면 `CommandArgs`를 사용합니다:

```go
client.CommandArgs([]string{"posts:publish", "42"}).AssertSuccessful()
```

<!-- When a command asks questions, your test answers them. Pass a `laraveltest.Answer` for each question, in the order the command asks them: -->
명령이 질문을 하면 테스트가 답변합니다. 명령이 질문하는 순서대로 각 질문에 대한 `laraveltest.Answer`를 전달합니다:

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("Choose a password", "secret-password"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- The test fails when the command asks a question that the next answer isn't for, or never asks a question that you answered. Without any answers, each prompt takes its default, as with `-n`. Answer a prompt with suggestions as you'd answer any other prompt. Answer a multiline prompt with the lines joined by `\n`, and a `MultiChoice` with the choices separated by commas, such as `"admin, editor"`. -->
명령이 다음 답변에 해당하지 않는 질문을 하거나, 답변을 제공한 질문을 전혀 하지 않으면 테스트가 실패합니다. 답변이 하나도 없으면 `-n`와 마찬가지로 각 프롬프트가 기본값을 사용합니다. 제안이 있는 프롬프트에도 다른 프롬프트와 같은 방식으로 답변합니다. 여러 줄 프롬프트에는 각 줄을 `\n`로 연결하여 답변하고, `MultiChoice`에는 `"admin, editor"`처럼 선택 항목을 쉼표로 구분하여 답변합니다.

<!-- To test a command that [handles signals](#handling-signals), send a signal with `laraveltest.Signal`. The command receives the signal as soon as it reads `c.Signals`, and the test fails if the command never reads the signal: -->
[handles signals](#handling-signals)하는 명령을 테스트하려면 `laraveltest.Signal`로 신호를 보내세요. 명령은 `c.Signals`를 읽는 즉시 신호를 받으며, 명령이 신호를 전혀 읽지 않으면 테스트가 실패합니다:

```go
client.Command("posts:prune", laraveltest.Signal(os.Interrupt)).
	AssertExitCode(130).
	AssertErrorOutputContains("Stopped.")
```

<!--
> [!WARNING]
> Commands do their real work in tests. For example, `key:generate` without `--show` writes your `.env` file. `serve` doesn't return until its context ends, so test your routes with [HTTP tests](testing.md#making-requests) instead.
-->
> [!WARNING]
> 명령은 테스트에서도 실제 작업을 수행합니다. 예를 들어, `--show` 없이 `key:generate`를 실행하면 `.env` 파일을 씁니다. `serve`는 컨텍스트가 종료될 때까지 반환하지 않으므로, 대신 [HTTP tests](testing.md#making-requests)로 라우트를 테스트하세요.
