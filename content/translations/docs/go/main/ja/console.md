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
アプリケーションの処理がすべて Web リクエストから始まるとは限りません。毎晩 CSV ファイルをインポートしたり、古い下書きを削除したり、本番環境で数行のデータを修正したりする必要があるかもしれません。コンソールコマンドはこうした処理を担います。コンソールコマンドはアプリケーション自体のバイナリに含まれているため、ルートと同じ設定やデータベースを読み取ります。

<!-- When you run the binary without a command, it serves your application. When you name a command, it runs that command instead: -->
コマンドを指定せずにバイナリを実行すると、アプリケーションを配信します。コマンド名を指定すると、代わりにそのコマンドを実行します。

```shell
go run .                       # serve the application
go run . route:list            # run a command
go run . list                  # list every command
go run . help route:list       # show a command's help
```

<!-- In production, you run the binary you built with the same arguments, such as `./app migrate --force`. -->
本番環境では、`./app migrate --force` のように、ビルドしたバイナリを同じ引数で実行します。

<!-- This page covers serving your application and writing commands of your own. Each feature's guide covers the commands that come with it. For example, `route:list` is in [Routing](routing.md#listing-your-routes), `key:generate` is in [Encryption](encryption.md), `migrate` is in [Migrations](migrations.md), `queue:work` is in [Queues](queues.md#running-the-worker), and `schedule:run` is in [Task scheduling](scheduling.md#running-the-scheduler). -->
このページでは、アプリケーションの配信と独自のコマンドの作成について説明します。各機能に付属するコマンドは、その機能のガイドで説明しています。たとえば、`route:list` は [Routing](routing.md#listing-your-routes)、`key:generate` は [Encryption](encryption.md)、`migrate` は [Migrations](migrations.md)、`queue:work` は [Queues](queues.md#running-the-worker)、`schedule:run` は [Task scheduling](scheduling.md#running-the-scheduler) で説明しています。

<a name="serving-your-application"></a>
<!-- ## Serving your application -->
## Serving your application

<!-- The `serve` command runs when you don't name one. It serves your application on `127.0.0.1:8000` until you press Ctrl+C. You may pass `--host` and `--port` to listen somewhere else: -->
コマンド名を指定しない場合は、`serve` コマンドが実行されます。Ctrl+C を押すまで、`127.0.0.1:8000` でアプリケーションを配信します。別のアドレスやポートで待ち受けるには、`--host` と `--port` を渡します。

```shell
go run .
go run . serve --host=0.0.0.0 --port=8080
```

<!-- Without those options, the host and port come from the `SERVER_HOST` and `SERVER_PORT` [environment variables](configuration.md). In a container, set `SERVER_HOST=0.0.0.0` so the server listens on every interface. On Laravel Cloud, the server listens on the port that Cloud gives it, unless you set `SERVER_HOST` or `SERVER_PORT` yourself. -->
これらのオプションを指定しない場合、ホストとポートには [environment variables](configuration.md) の `SERVER_HOST` と `SERVER_PORT` の値が使われます。コンテナでは、サーバーがすべてのインターフェースで待ち受けるように、`SERVER_HOST=0.0.0.0` を設定してください。Laravel Cloud では、`SERVER_HOST` または `SERVER_PORT` を自分で設定しない限り、サーバーは Cloud が割り当てたポートで待ち受けます。

<!-- The server logs one line for each request, which shows the request's status and how long it took. `LOG_LEVEL` decides which lines appear, as the [logging guide](logging.md) describes. -->
サーバーはリクエストごとにログを 1 行記録し、そのリクエストのステータスと処理にかかった時間を示します。[logging guide](logging.md) で説明しているように、どの行を出力するかは `LOG_LEVEL` によって決まります。

<!-- When you deploy, your process manager stops the old server with `SIGTERM`, and Ctrl+C does the same thing on your machine. The server stops accepting connections, then gives the requests, [background work](context.md#background-work), and [ticks](scheduling.md#ticks) in progress up to 20 seconds to finish: -->
デプロイ時には、プロセスマネージャーが `SIGTERM` で古いサーバーを停止します。手元のマシンでは Ctrl+C が同じ動作をします。サーバーは接続の受け付けを停止し、処理中のリクエスト、[background work](context.md#background-work)、[ticks](scheduling.md#ticks) が完了するまで最大 20 秒待機します。

```text
● Stopping. Waiting up to 20s for the work in progress.
```

<!-- To change the wait, set `SERVER_SHUTDOWN_TIMEOUT` to a number of seconds. Keep it below your process manager's grace period, so the server finishes stopping before the process manager kills it. To learn what happens to a request that's still running at the deadline, check out the lifecycle guide's section on [shutting down](lifecycle.md#shutting-down). -->
待機時間を変更するには、`SERVER_SHUTDOWN_TIMEOUT` に秒数を設定します。プロセスマネージャーがサーバーを強制終了する前に停止処理を完了できるよう、プロセスマネージャーの猶予期間より短く設定してください。期限に達しても実行中のリクエストがどうなるかについては、ライフサイクルガイドの [shutting down](lifecycle.md#shutting-down) のセクションを参照してください。

<a name="serving-the-application-yourself"></a>
<!-- ### Serving the application yourself -->
### Serving the application yourself

<!-- Sometimes you may want your own `main` function, such as one that also runs a queue consumer in the same process. Build the application with `laravel.New`, then call its `Serve` method with an address: -->
同じプロセスでキューコンシューマーも実行する場合など、独自の `main` 関数を使いたいことがあります。`laravel.New` でアプリケーションを構築し、アドレスを指定してその `Serve` メソッドを呼び出します。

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
`Serve` は、`serve` コマンドと同様に、コンテキストが終了するか、プロセスが `SIGINT` または `SIGTERM` を受信すると、グレースフルに停止します。`laravel.Run` とは異なり、`Serve` はデフォルトのロガーを設定せず、`.env` ファイルをプロセスの環境にコピーすることもありません。Laravel は引き続き設定のために `.env` を読み込みます。

<!-- The application is also a standard `http.Handler`, so you may pass it to an `http.Server` of your own instead. Your server then decides when to stop, and Laravel doesn't run [ticks](scheduling.md#ticks) for it. Once your server has stopped, call `app.WaitBackground` with a deadline to let the requests' [background work](context.md#background-work) finish, then call `app.Close`. -->
アプリケーションは標準の `http.Handler` でもあるため、代わりに独自の `http.Server` に渡すこともできます。その場合、停止するタイミングは独自のサーバーが決定し、Laravel はそのサーバーのために [ticks](scheduling.md#ticks) を実行しません。サーバーが停止したら、期限を指定して `app.WaitBackground` を呼び出し、リクエストの [background work](context.md#background-work) が完了するのを待ってから、`app.Close` を呼び出してください。

<a name="clearing-the-cache"></a>
<!-- ## Clearing the cache -->
## Clearing the cache

<!-- After a deploy that changes what your application caches, you may want to start from an empty cache. The `cache:clear` command removes every value from your application's [cache](cache.md) store: -->
アプリケーションがキャッシュする内容を変更するデプロイの後は、空のキャッシュから始めたい場合があります。`cache:clear` コマンドは、アプリケーションの [cache](cache.md) ストアからすべての値を削除します。

```shell
go run . cache:clear
```

<!-- The default `memory` store lives inside each process, so `cache:clear` can only empty the copy in its own process, and the command warns you about that. To empty the cache of a running server, restart the server. -->
デフォルトの `memory` ストアは各プロセス内に存在するため、`cache:clear` が空にできるのは自身のプロセス内のコピーだけであり、コマンドはその点について警告します。実行中のサーバーのキャッシュを空にするには、サーバーを再起動してください。

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Besides the built-in commands, you may write your own. New applications keep them in the `commands` package, and each command gets its own file. To start a new command, run `make:command` with the name you'll type to run it: -->
組み込みコマンドに加えて、独自のコマンドを作成することもできます。新しいアプリケーションでは、コマンドは `commands` パッケージに格納され、各コマンドに専用のファイルが用意されます。新しいコマンドの作成を始めるには、実行時に入力する名前を指定して `make:command` を実行します。

```shell
go run . make:command posts:prune
```

<!-- `make:command` writes `commands/prune_posts.go` and adds the new command to the `All` list in `commands/commands.go`, which `bootstrap/app.go` [registers](#registering-commands). A command is a type with four methods. `Name` is what you type to run it, `Description` is its line in `list` and `--help`, `Flags` declares its options, and `Run` does the work. For example, this command deletes drafts that nobody has edited in a while: -->
`make:command` は `commands/prune_posts.go` を書き込み、新しいコマンドを `commands/commands.go` 内の `All` リストに追加します。このリストは `bootstrap/app.go` が [registers](#registering-commands) します。コマンドは、4つのメソッドを持つ型です。`Name` は実行時に入力する名前、`Description` は `list` と `--help` に表示される説明行です。`Flags` はオプションを宣言し、`Run` は処理を実行します。たとえば、次のコマンドは、しばらく誰も編集していない下書きを削除します:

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
コマンドが `All` リストに登録されると、実行したり、ヘルプを読んだりできます:

```shell
go run . posts:prune --days=90
go run . posts:prune --help
```

<!-- The `ctx` that `Run` receives carries your application, as `r` does in a handler. That means `config.From(ctx)` returns your configuration, and the queries and models you run with `ctx` use your application's database. `services.From(ctx)` returns your application's own [services](structure.md#the-services-directory), such as a payment provider's client. A command has no HTTP request, so it has no session or cookies. The `*console.Console` writes the command's [output](#writing-output) and asks its [questions](#prompting-for-input). -->
`Run` が受け取る `ctx` は、ハンドラー内の `r` と同様に、アプリケーションを保持しています。そのため、`config.From(ctx)` は設定を返し、`ctx` を使って実行するクエリやモデルはアプリケーションのデータベースを使用します。`services.From(ctx)` は、決済プロバイダーのクライアントなど、アプリケーション独自の [services](structure.md#the-services-directory) を返します。コマンドには HTTP リクエストがないため、セッションも Cookie もありません。`*console.Console` はコマンドの [output](#writing-output) を書き込み、[questions](#prompting-for-input) で入力を求めます。

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- `Flags` declares the command's options on a standard `flag.FlagSet`. You'll usually bind each option to a field of the command, as `--days` is bound to `p.days` above. Laravel parses the options before it calls `Run`, and lists them in `--help`. Each run starts from the default you registered, so an option set on one run doesn't carry over to the next. If a command has no options, leave out `Flags`. -->
`Flags` は、標準の `flag.FlagSet` にコマンドのオプションを宣言します。通常は、上記の `--days` が `p.days` にバインドされているように、各オプションをコマンドのフィールドにバインドします。Laravel は `Run` を呼び出す前にオプションを解析し、`--help` に一覧表示します。実行するたびに登録したデフォルト値から始まるため、ある実行で設定したオプションが次の実行に引き継がれることはありません。コマンドにオプションがない場合は、`Flags` を省略してください。

<!-- Sometimes a command needs values that aren't options, such as the IDs of the posts to publish. Laravel puts the arguments that follow the options in `c.Args`. Describe them in an `Arguments` method, so `--help` lists them and Laravel exits with status 2 when a required argument is missing. For example, this command publishes the posts whose IDs it receives: -->
コマンドには、公開する投稿の ID など、オプションではない値が必要になることがあります。Laravel は、オプションの後に続く引数を `c.Args` に格納します。`Arguments` メソッドでそれらを定義すると、`--help` に一覧表示され、必須の引数が欠けている場合は Laravel がステータス 2 で終了します。たとえば、次のコマンドは、受け取った ID に該当する投稿を公開します:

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
`Arguments` メソッドがない場合、コマンドは引数を受け付けず、Laravel は渡された引数をすべて拒否します。

<!-- Every command also accepts `-q`, `-v`, `-vv`, and `-vvv` for its [output](#quiet-and-verbose-output), `-n` for its [prompts](#running-unattended), and `-h` for its help. Your commands can't declare options with those names. -->
すべてのコマンドは、[output](#quiet-and-verbose-output) 用の `-q`、`-v`、`-vv`、`-vvv`、[prompts](#running-unattended) 用の `-n`、ヘルプ用の `-h` も受け付けます。独自のコマンドで、これらの名前のオプションを宣言することはできません。

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command whose `Run` returns `nil` exits with status 0. When `Run` returns an error, Laravel prints the error, [reports](errors.md#reporting-errors) it to your report hook and your daily log files, and exits with status 1. A command that panics is reported the same way, with the panic's stack. A mistake on the command line, such as an option the command doesn't have, exits with status 2 and shows the command's usage. -->
`Run` が `nil` を返すコマンドは、ステータス 0 で終了します。`Run` がエラーを返すと、Laravel はエラーを表示し、レポートフックと日次ログファイルに [reports](errors.md#reporting-errors) して、ステータス 1 で終了します。パニックが発生したコマンドも、パニックのスタックとともに同じ方法で報告されます。コマンドに存在しないオプションを指定するなど、コマンドラインに誤りがある場合は、ステータス 2 で終了し、コマンドの使用方法を表示します。

<!-- For example, if a nightly import can't reach the server it reads from, the error reaches your error tracker as well as the cron log. You don't need to report the error yourself before you return it. The terminal shows the error once, because the `stderr` and `stdout` log channels leave out the report's log line. -->
たとえば、夜間のインポートで読み取り元のサーバーに接続できない場合、そのエラーは cron のログだけでなく、エラートラッカーにも送られます。エラーを返す前に自分で報告する必要はありません。`stderr` と `stdout` のログチャンネルでは報告時のログ行が省かれるため、ターミナルにエラーが表示されるのは一度だけです。

<!-- Sometimes a script that runs your command needs a status of its own, such as a check that exits with 3 when it finds problems. Return `console.Exit` with the status, and Laravel exits with that status without printing or reporting anything more: -->
コマンドを実行するスクリプトで、問題が見つかった場合に 3 で終了するチェックなど、独自のステータスが必要になることがあります。そのステータスを指定して `console.Exit` を返すと、Laravel はそれ以上何も出力も報告もせず、そのステータスで終了します。

```go
if len(problems) > 0 {
	c.Errorf("%d posts have broken links.", len(problems))

	return console.Exit(3)
}
```

<!-- A command that [stops because of Ctrl+C](#stopping-a-command) exits with status 130. -->
[stops because of Ctrl+C](#stopping-a-command) するコマンドは、ステータス 130 で終了します。

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Go can't find the types in a package on its own, so `commands/commands.go` lists your commands. `make:command` adds each new command to the end of the list: -->
Go はパッケージ内の型を自動で見つけられないため、`commands/commands.go` にコマンドを列挙します。`make:command` は新しいコマンドをリストの末尾に追加します。

```go
var All = []laravel.Command{
	&PrunePosts{},
	&PublishPosts{},
}
```

<!-- `bootstrap/app.go` registers the list with `Commands`: -->
`bootstrap/app.go` は `Commands` にリストを登録します。

```go
func Options() laravel.Options {
	return laravel.Options{
		Routes:   laravel.Routes{Web: routes.Web, API: routes.API, Health: "/up"},
		Commands: commands.All,
	}
}
```

<!-- When you write a command by hand, add it to `All` yourself. The `list` command shows your commands beside Laravel's. A colon in the name, as in `posts:prune`, groups the command with the other commands whose names start with `posts`. -->
コマンドを手作業で記述した場合は、自分で `All` に追加してください。`list` コマンドは、Laravel のコマンドとともに独自のコマンドを表示します。`posts:prune` のように名前にコロンを含めると、名前が `posts` で始まるほかのコマンドと同じグループに分類されます。

<!-- If you run a command often, you may give it a shorter name to type as well. Add an `Aliases` method that lists the other names, and the command runs by each of them. The command's help lists its aliases: -->
よく実行するコマンドには、入力用の短い名前を付けることもできます。別名を列挙する `Aliases` メソッドを追加すると、どの別名でもそのコマンドを実行できます。コマンドのヘルプには、そのエイリアスが表示されます。

```go
func (*PublishPosts) Aliases() []string { return []string{"publish"} }
```

```shell
go run . publish 3 7 12
```

<!-- An alias can't be the name or alias of another command, so the application refuses to start when two commands claim the same name. -->
エイリアスには別のコマンドの名前やエイリアスを使用できないため、2 つのコマンドが同じ名前を使用すると、アプリケーションは起動を拒否します。

<!-- [Packages](packages.md#commands) may add commands too. If one of your commands has the same name as a package's command, your command replaces the package's. If it has the same name as one of Laravel's commands, or as another of your own, the application refuses to start, and the error names the duplicate command. -->
[Packages](packages.md#commands)もコマンドを追加することがあります。独自のコマンドがパッケージのコマンドと同じ名前の場合、独自のコマンドがパッケージのコマンドを置き換えます。Laravelのコマンドや、ほかの独自のコマンドと同じ名前の場合、アプリケーションは起動を拒否し、エラーには重複したコマンド名が示されます。

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- While a command works, it tells the person running it what it's doing and what it did. Each message starts with a colored marker. Messages that report progress go to standard output along with the command's results. Warnings and errors go to standard error, so a script or a cron log that runs the command can tell a problem apart from its normal output: -->
コマンドは処理中に、何をしているか、何をしたかを実行者に伝えます。各メッセージは色付きのマーカーで始まります。進行状況を報告するメッセージは、コマンドの結果とともに標準出力に送られます。警告とエラーは標準エラー出力に送られるため、コマンドを実行するスクリプトやcronログで、問題を通常の出力と区別できます。

```go
c.Info("Importing users...")
c.Step("Reading users.csv...")
c.Success("Imported.")

c.Warn("Skipping a duplicate.")
c.Error("Could not read users.csv.")
```

<!-- A command's results go to standard output too. `Line` writes a line of text, `NewLine` writes an empty line, and `Table` writes rows as aligned columns under their headers: -->
コマンドの結果も標準出力に送られます。`Line`はテキストを1行出力し、`NewLine`は空行を出力し、`Table`は各見出しの下に列を揃えて行を出力します。

```go
c.Line("Import complete.")
c.NewLine()

c.Table([]string{"Name", "Email"}, [][]string{
	{"Taylor", "taylor@laravel.com"},
	{"Abigail", "abigail@laravel.com"},
})
```

<!-- Each method has a version ending in `f` that formats its message as `fmt.Sprintf` does: -->
各メソッドには、末尾が`f`のバージョンがあり、`fmt.Sprintf`と同じようにメッセージを整形します。

```go
c.Successf("Imported %d users.", imported)
c.Linef("%d rows skipped", skipped)
```

<!-- To show a message with a title, such as the next steps after an install, use `Note`. The title gets the `Info` marker, and the body goes under the title: -->
インストール後の次の手順など、タイトル付きのメッセージを表示するには、`Note`を使います。タイトルには`Info`マーカーが付き、本文はタイトルの下に表示されます。

```go
c.Note("Next steps", "Review your configuration, then run the import.")
```

<!-- If you use a library that writes to an `io.Writer`, such as an `encoding/csv` writer, pass it `c.Stdout()`. -->
`encoding/csv`ライターなど、`io.Writer`に書き込むライブラリを使う場合は、`c.Stdout()`を渡してください。

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To color part of a line, write the line with `Markup`. Inside a tag, `fg` sets the text's color, `bg` sets its background, and `options` sets its style. Separate them with semicolons, and close the tag with `</>`: -->
行の一部に色を付けるには、`Markup`でその行を出力します。タグ内では、`fg`で文字色、`bg`で背景色、`options`でスタイルを設定します。これらをセミコロンで区切り、`</>`でタグを閉じます。

```go
c.Markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>")

name, err := c.Ask(ctx, "What is your name?")
if err != nil {
	return err
}

c.Markup("<fg=sky-400>Hello, " + console.Escape(name) + ".</>")
```

<!-- A color may be an ANSI name such as `red` or `bright-blue`, one of the [Tailwind CSS colors](https://tailwindcss.com/docs/colors) such as `emerald-400`, or a hex value such as `#ff8800`. The options are `bold`, `underscore`, `blink`, `reverse`, and `conceal`. Wrap text that you didn't write, such as the user's answer above, in `console.Escape`, so Laravel doesn't read a `<` in the text as a tag. Like `Line`, `Markup` writes to standard output. When the output isn't a terminal, `Markup` writes the text without its styles. -->
色には、`red`や`bright-blue`などのANSI名、`emerald-400`などの[Tailwind CSS colors](https://tailwindcss.com/docs/colors)のいずれか、または`#ff8800`などの16進数値を指定できます。オプションは`bold`、`underscore`、`blink`、`reverse`、`conceal`です。上記のユーザーの回答など、自分で書いていないテキストは`console.Escape`で囲み、Laravelがテキスト内の`<`をタグとして解釈しないようにしてください。`Line`と同様に、`Markup`は標準出力に書き込みます。出力先がターミナルでない場合、`Markup`はスタイルを付けずにテキストを出力します。

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts `-q`, or `--quiet`, which hides everything except `c.Error` and the command's failure. Every command also accepts `-v`, or `--verbose`, for more detail, and `-vv` and `-vvv` for more still. If a script builds the command line, `--verbose=2` and `--verbose=3` set the level with a number: -->
すべてのコマンドは `-q` または `--quiet` を受け付け、これらを指定すると `c.Error` とコマンドの失敗以外はすべて非表示になります。また、すべてのコマンドは、より詳細な情報を表示するための `-v` または `--verbose` と、さらに詳細な情報を表示するための `-vv` と `-vvv` も受け付けます。スクリプトでコマンドラインを組み立てる場合は、`--verbose=2` と `--verbose=3` でレベルを数値で設定できます:

```shell
go run . users:import -v
go run . users:import -vvv
go run . users:import --quiet
```

<!-- To write a line that only appears with more detail, use `Verbose`, `VeryVerbose`, or `Debug`, or their versions ending in `f`. Each line shows only at its own level or higher: -->
詳細度を上げた場合にのみ表示される行を出力するには、`Verbose`、`VeryVerbose`、`Debug`、またはそれらの名前の末尾に `f` が付いたものを使用します。各行は、その行のレベル以上の場合にのみ表示されます:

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
| オプション | 表示内容 |
| --- | --- |
| `-q`, `--quiet` | `c.Error`とコマンドの失敗 |
| なし | 結果、メッセージ、進捗 |
| `-v` | `Verbose` の行も表示 |
| `-vv` | `VeryVerbose` の行も表示 |
| `-vvv` | `Debug` の行も表示 |

<!-- Sometimes a detail is expensive to work out, such as a count that runs a query. Compare `c.Verbosity` with the level first, so the query only runs when the line will show: -->
クエリを実行して件数を取得する場合など、詳細情報の算出にコストがかかることがあります。まず `c.Verbosity` をレベルと比較して、その行が表示される場合にのみクエリが実行されるようにします:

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
作成するユーザーの名前やパスワードなど、コマンドの実行者からの回答が必要な場合は、入力を求めることができます。`Ask` は質問をし、`Secret` はパスワードなど、入力中も内容が表示されない入力を求め、`Confirm` は「はい」か「いいえ」で答える質問をします:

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
`Confirm` の最後の引数は、実行者が Enter を押したときに採用される回答です。`Ask` にデフォルト値を設定するには、`console.Default("high")` などのオプションを渡します。回答を検証するには、関数を指定した `console.Validate` を渡します。関数がエラーを返すと、プロンプトにそのエラーメッセージが表示され、再び入力を求めます:

```go
email, err := c.Ask(ctx, "What is their email address?", console.Required(), console.Validate(func(email string) error {
	if !strings.Contains(email, "@") {
		return errors.New("Enter an email address.")
	}

	return nil
}))
```

<!-- You may also help the person answer. On a terminal, `console.Placeholder` shows an example in the empty answer without making the example the answer. `console.Hint` shows a line under the question, such as what the answer is for: -->
回答を助ける情報を示すこともできます。ターミナルでは、`console.Placeholder` は空の回答欄に例を表示しますが、その例が回答として採用されることはありません。`console.Hint` は、回答の用途などを質問の下に1行で表示します:

```go
email, err := c.Ask(ctx, "What is their email address?",
	console.Placeholder("you@example.com"),
	console.Hint("We'll send the welcome email here."),
)
```

<!-- Each prompt takes the command's context, so Ctrl+C stops the prompt, and the command exits with status 130. -->
各プロンプトはコマンドのコンテキストを受け取るため、Ctrl+C を押すとプロンプトが停止し、コマンドはステータス 130 で終了します。

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- When the answer must be one of a few values, such as an environment, show a menu. `Choice` asks for one choice and returns it. `MultiChoice` lets the person pick several choices and returns them in the order you listed them. On a terminal, the person moves through the menu with the arrow keys and presses Enter to answer. In a `MultiChoice` menu, the space bar picks each choice first. Elsewhere, the person types a choice or its number, or several separated by commas for `MultiChoice`: -->
環境など、いくつかの値の中から回答を選ぶ必要がある場合は、メニューを表示します。`Choice` は1つの選択肢を選ぶよう求め、それを返します。`MultiChoice` は複数の選択肢を選べるようにし、指定した一覧の順序でそれらを返します。ターミナルでは、実行者は矢印キーでメニュー内を移動し、Enter を押して回答します。`MultiChoice` メニューでは、まずスペースキーで各選択肢を選びます。それ以外では、選択肢またはその番号を入力します。`MultiChoice` の場合は、複数の選択肢または番号をカンマで区切って入力します:

```go
env, err := c.Choice(ctx, "Which environment?", []string{"production", "staging"}, console.Default("staging"))
if err != nil {
	return err
}

roles, err := c.MultiChoice(ctx, "Which roles?", []string{"admin", "editor", "viewer"}, console.Defaults("editor"))
```

<!-- A default must be one of the choices. `console.Defaults` lists the choices that `MultiChoice` starts with picked, and `console.Required()` makes `MultiChoice` refuse an answer with no choices. For a long list, add `console.Searchable()`, so the person can filter the menu by typing. -->
デフォルト値は選択肢のいずれかである必要があります。`console.Defaults` は `MultiChoice` が開始時に選択済みにする選択肢を指定し、`console.Required()` は選択肢が1つも選ばれていない回答を `MultiChoice` が拒否するようにします。リストが長い場合は `console.Searchable()` を追加すると、文字を入力してメニューを絞り込めるようになります。

<a name="suggestions-and-multiline-answers"></a>
<!-- ### Suggestions and multiline answers -->
### Suggestions and multiline answers

<!-- Sometimes the person may type any answer, but a few answers are likely, such as the languages your team uses. `console.Suggest` offers the suggestions that start with what the person has typed so far. Tab takes the highlighted suggestion, and the arrow keys move between suggestions. When the suggestions depend on what's typed, such as the users whose email address matches, pass a function to `console.SuggestFunc` instead: -->
自由に回答を入力できる場合でも、チームで使用している言語など、いくつかの回答が想定されることがあります。`console.Suggest` は、それまでに入力された文字列で始まる候補を提示します。Tab を押すと強調表示された候補が採用され、矢印キーで候補間を移動できます。メールアドレスが一致するユーザーなど、入力内容によって候補が変わる場合は、代わりに `console.SuggestFunc` に関数を渡します:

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
候補は回答を制限しないため、回答が候補のいずれかでなければならない場合は `console.Validate` を追加してください。この関数はユーザーがキーを押すたびに実行されるため、関数内でデータベースにクエリを実行するのではなく、このコマンドが `emails` を読み込むように、必要なデータを先に読み込んでください。

<!-- For a longer answer, such as a description, add `console.Multiline()`. Enter then starts a new line. When the person is done, Escape shows the whole answer, and Enter submits it: -->
説明などの長い回答には、`console.Multiline()` を追加してください。これにより、Enter で改行できるようになります。入力が終わったら、Escape で回答全体を表示し、Enter で送信します。

```go
description, err := c.Ask(ctx, "Describe your project", console.Multiline())
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or a cron job runs your command, nobody is there to answer its prompts. Pass `-n`, or `--no-interaction`, and each prompt takes its default. Laravel does the same when standard input isn't a terminal. A prompt without a default then fails, and the error names the question. If a command may run unattended, give each of its prompts a default, or an option that skips the prompt, as `migrate --force` skips its confirmation. -->
デプロイスクリプトや cron ジョブがコマンドを実行する場合、プロンプトに答える人はいません。`-n` または `--no-interaction` を渡すと、各プロンプトでデフォルト値が使用されます。標準入力がターミナルでない場合も、Laravel は同じ動作をします。この場合、デフォルト値のないプロンプトは失敗し、エラーにはその質問が示されます。コマンドを無人で実行する可能性がある場合は、各プロンプトにデフォルト値を設定するか、`migrate --force` が確認をスキップするように、プロンプトをスキップするオプションを用意してください。

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of rows, a progress bar tells the person running it how far along the work is. Show a progress bar when you know how much work there is, or a spinner when you don't. For example, this command deletes every draft and advances the bar after each one: -->
コマンドが数千行を処理する場合、プログレスバーによって、実行しているユーザーに作業の進み具合を伝えられます。作業量がわかっている場合はプログレスバーを、わからない場合はスピナーを表示してください。たとえば、このコマンドはすべての下書きを削除し、1 件削除するごとにバーを進めます。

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
すべてのバーは `Finish`、`Cancel`、または `Fail` で終了してください。これらはバーをメッセージに置き換えます。これらのメソッドはターミナルの表示を変えるだけなので、コマンド自体も失敗させるには `Run` からエラーを返してください。バーの表示中は、`Message` でラベルを変更して、削除中の下書きの名前などを表示できます。また、`Hint` はバーの下に薄い文字で、下書きの作成者などを表示します。空のヒントを指定すると、その行が削除されます。`Advance` は複数の goroutine から同時に呼び出せます。

```go
bar.Message("Deleting " + draft.Title + "...")
bar.Hint("Last edited by " + draft.Author)
```

<!-- When you can't count the work, such as a single slow query, show a spinner instead. `console.Spin` shows a spinner while a function runs, and returns what the function returns. If the function fails, the spinner shows the failure, and `Spin` returns the error: -->
時間のかかる単一のクエリなど、作業量を数えられない場合は、代わりにスピナーを表示してください。`console.Spin` は関数の実行中にスピナーを表示し、その関数の戻り値を返します。関数が失敗すると、スピナーは失敗を表示し、`Spin` はエラーを返します。

```go
users, err := console.Spin(c, "Loading users...", func() ([]models.User, error) {
	return model.Query[models.User]().Get(ctx)
})
```

<!-- To end a spinner yourself, start it with `c.Spinner("Loading users...")`, then end it with `Finish`, `Cancel`, or `Fail`, as you'd end a bar. -->
スピナーを自分で終了するには、`c.Spinner("Loading users...")` で開始し、バーを終了する場合と同じように、`Finish`、`Cancel`、または `Fail` で終了してください。

<!-- While a bar or spinner is showing, the messages your command writes, such as `c.Warn`, appear above the bar. So do the lines your code [logs](logging.md) to the `stderr` channel. Ask any questions before you start a bar or spinner, and show only one at a time. When the output isn't a terminal, such as in a log file or a test, a bar shows only the message it ends with, and `-q` hides everything except `Fail`. -->
バーやスピナーの表示中は、`c.Warn` など、コマンドが出力するメッセージはバーの上に表示されます。コードが `stderr` チャネルに[logs](logging.md)行も同様です。質問はすべてバーやスピナーを開始する前に行い、一度に表示するのは 1 つだけにしてください。ログファイルやテストなど、出力先がターミナルでない場合、バーは終了時のメッセージだけを表示し、`-q` は `Fail` 以外をすべて非表示にします。

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- Most bars count the items of a slice, so `console.ProgressEach` does that for you. It runs a function for each item, under a bar that advances after each item. This loop does the same work as the `posts:prune` command above, and names each draft as it deletes the draft: -->
ほとんどのバーはスライスの要素を数えるため、`console.ProgressEach` がその処理を代行します。各要素に対して関数を実行し、要素の処理が終わるたびにバーを進めます。このループは上記の `posts:prune` コマンドと同じ処理を行い、各下書きを削除する際にその名前を表示します。

```go
err = console.ProgressEach(c, "Deleting drafts...", drafts, func(draft models.Post, bar *console.Progress) error {
	bar.Message("Deleting " + draft.Title + "...")

	return model.Delete(ctx, &draft)
})
```

<!-- The first error stops the loop and fails the bar, and `ProgressEach` returns the error. When the error comes from the context ending, such as after Ctrl+C, the bar shows that the work was cancelled. -->
最初のエラーでループが停止し、バーが失敗状態になり、`ProgressEach` がそのエラーを返します。Ctrl+C の後など、コンテキストの終了が原因でエラーが発生した場合、バーは処理がキャンセルされたことを表示します。

<a name="several-bars-at-once"></a>
<!-- ### Several bars at once -->
### Several bars at once

<!-- When a command does several pieces of work at the same time, such as in goroutines of its own, you may show a bar or spinner for each piece under one heading. Create the heading with `c.ProgressGroup`, and start each bar or spinner from the group it returns. End each bar as you'd end any other, then end the group: -->
コマンドが独自の goroutine 内などで複数の処理を同時に行う場合、1つの見出しの下に各処理のバーやスピナーを表示できます。`c.ProgressGroup` で見出しを作成し、返されたグループから各バーやスピナーを開始します。各バーを通常どおり終了してから、グループを終了します。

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
ここでは、`buildAssets` は独自のコードを表し、`rows` はレコードごとの `db.Values` を保持し、`errgroup` は `golang.org/x/sync/errgroup` です。グループ内のいずれかのバーやスピナーが失敗した場合、`Finish` を呼び出してもグループは失敗状態で終了するため、失敗した処理について見出しが成功を示すことはありません。

<a name="stopping-a-command"></a>
<!-- ## Stopping a command -->
## Stopping a command

<!-- The operating system tells your command to stop when someone presses Ctrl+C, or when a process manager sends `SIGTERM`. Laravel then ends the context that `Run` receives. A query in progress fails, and your command may finish the work at hand before it returns. A second Ctrl+C ends the process at once. -->
誰かが Ctrl+C を押すか、プロセスマネージャーが `SIGTERM` を送信すると、オペレーティングシステムはコマンドに停止を通知します。その後、Laravel は `Run` が受け取るコンテキストを終了します。実行中のクエリは失敗し、コマンドは現在の処理を完了してから戻ることができます。2回目の Ctrl+C でプロセスは即座に終了します。

<!-- If your command returns an error that wraps the context's error, such as from a query that Ctrl+C canceled, the command exits with status 130 and prints nothing more. If your command sees the context end and returns `nil`, it exits with status 0. -->
Ctrl+C によってキャンセルされたクエリなどから、コンテキストのエラーをラップしたエラーをコマンドが返す場合、コマンドはステータス 130 で終了し、それ以上何も出力しません。コマンドがコンテキストの終了を検知して `nil` を返す場合、ステータス 0 で終了します。

<!-- To stop between pieces of work, check `ctx.Err()` before each piece. For example, this command imports a list of users, and when someone presses Ctrl+C, it stops after the user it's importing: -->
処理と処理の間で停止するには、各処理の前に `ctx.Err()` を確認します。たとえば、このコマンドはユーザーのリストをインポートし、誰かが Ctrl+C を押すと、インポート中のユーザーの処理を終えてから停止します。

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
ここで、`readUsers` はアプリケーション独自のコードで、ファイルの各行に対して `db.Values` を返します。

<a name="handling-signals"></a>
<!-- ### Handling signals -->
### Handling signals

<!-- Ending the context stops a query in progress. Sometimes a command shouldn't stop partway through a step, such as a command that deletes drafts a page at a time. To decide for yourself when to stop, trap the signal instead. List the signals in a `Signals` method, and Laravel sends them to `c.Signals` rather than ending the command's context. This command deletes drafts a hundred at a time, and finishes the page it's on before it stops: -->
コンテキストが終了すると、実行中のクエリは停止します。下書きを1ページずつ削除するコマンドのように、処理の途中で停止すべきでないコマンドもあります。停止するタイミングを自分で決めるには、代わりにシグナルを捕捉します。`Signals` メソッドにシグナルを列挙すると、Laravel はコマンドのコンテキストを終了する代わりに、それらを `c.Signals` に送ります。このコマンドは下書きを100件ずつ削除し、現在のページの処理を終えてから停止します:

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
コマンドが途中で停止すると、`console.Exit(130)` を返します。シェルは Ctrl+C で停止したコマンドにこのステータスを付与するため、`posts:prune` を実行するスクリプトは下書きがまだ残っていることを判別できます。`os.Interrupt` を捕捉するコマンドは停止するタイミングを自分で決めるため、Ctrl+C をもう一度押してもプロセスは終了しません。ただし、プロンプトは例外です。プロンプトが回答を待っている間に Ctrl+C または `SIGTERM` を受け取ると、プロンプトは停止し、コマンドはシグナルを捕捉していない場合と同じようにステータス 130 で終了します。

<!-- `os.Interrupt` is Ctrl+C on every platform. On Unix, you may also trap `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, and `syscall.SIGUSR2`. For example, a long import might print how many rows it has imported when it receives `SIGUSR1`. -->
`os.Interrupt` は、どのプラットフォームでも Ctrl+C に相当します。Unix では、`syscall.SIGTERM`、`syscall.SIGHUP`、`syscall.SIGQUIT`、`syscall.SIGUSR1`、`syscall.SIGUSR2` も捕捉できます。たとえば、時間のかかるインポート処理では、`SIGUSR1` を受け取ったときに、それまでにインポートした行数を表示できます。

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Some commands never finish on their own. For example, a command that fetches your feeds every five minutes runs until you stop it, as `serve` does. Wait for the context with `select`, and return when the context ends: -->
自動では終了しないコマンドもあります。たとえば、5分ごとにフィードを取得するコマンドは、`serve` と同じように、停止させるまで実行され続けます。`select` でコンテキストを待機し、コンテキストが終了したら return します:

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
ここで、`refreshFeeds` はフィードを取得するアプリケーション独自のコードです。

<!-- Laravel runs every command inside a [trace](tracing.md) span that lasts as long as the command does. For a command that never ends, the span would stay open for the life of the process, and everything the command does would join one trace that never finishes. Add a `LongRunning` method that returns `true`, and Laravel runs the command without the span, as it runs `serve` and `queue:work`: -->
Laravel は、各コマンドを、そのコマンドの実行中ずっと続く [trace](tracing.md) スパン内で実行します。終了しないコマンドでは、プロセスが存続する限りスパンが開いたままとなり、コマンドが行うすべての処理が、いつまでも完了しない1つのトレースに含まれます。`true` を返す `LongRunning` メソッドを追加すると、Laravel は `serve` や `queue:work` と同じように、スパンなしでコマンドを実行します:

```go
func (*WatchFeeds) LongRunning() bool { return true }
```

<!-- When the work only needs to happen on a timetable, [schedule](scheduling.md) it instead. The scheduler runs your command each time it's due, and you don't need a process manager to keep it running. -->
処理を決まったスケジュールで実行するだけでよい場合は、代わりにその処理を [schedule](scheduling.md) してください。スケジューラが予定時刻になるたびにコマンドを実行するため、実行を維持するためのプロセスマネージャは必要ありません。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Sometimes a command should report back right away while slower work finishes behind it, such as a call to another service. A command may start [background work](context.md#background-work) by passing its `ctx` to `laravel.Background`, as a handler calls `r.Background`. When the command returns, Laravel waits for the background work before the process exits. For example, this `posts:announce` command tells a webhook about the post whose ID it receives: -->
別のサービスへの呼び出しなど、時間のかかる処理をバックグラウンドで完了させながら、コマンドはすぐに応答を返すべき場合があります。ハンドラが `r.Background` を呼び出すのと同じように、コマンドは自身の `ctx` を `laravel.Background` に渡すことで [background work](context.md#background-work) を開始できます。コマンドが return すると、Laravel はバックグラウンド処理の完了を待ってからプロセスを終了します。たとえば、この `posts:announce` コマンドは、受け取った ID に対応する投稿について Webhook に通知します:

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
ここで、`webhooks` は別のサービスを呼び出す独自のコードを表します。Laravel は最大で `SERVER_SHUTDOWN_TIMEOUT`（デフォルトでは 20 秒）待機し、その後、まだ実行中の処理のコンテキストをキャンセルします。Laravel はバックグラウンド処理のエラーとパニックをログに記録しますが、それらによってコマンドの終了ステータスが変わることはありません。

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To run a command in a test, build a test client with [`laraveltest.New`](testing.md), then call its `Command` method with the command line as you'd type it after `go run .`: -->
テストでコマンドを実行するには、[`laraveltest.New`](testing.md) でテストクライアントを作成し、`go run .` の後に入力する形式のコマンドラインを指定して、そのクライアントの `Command` メソッドを呼び出します。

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
コマンドはテストのプロセス内で実行され、テストクライアントのデータベースを使用するため、テストで作成した行を参照できます。

<!-- Laravel captures the command's two output streams separately. Results and messages, such as those from `Line`, `Table`, `Info`, and `Success`, go to standard output, so check them with `AssertOutputContains`. Warnings and errors from `Warn` and `Error` go to standard error, so check them with `AssertErrorOutputContains`. The error that `Run` returns goes to standard error too, as it does when you run the command yourself. For example, if `posts:prune` returned the error "Pass at least one day." for `--days=0`, this test would check for its message: -->
Laravel はコマンドの2つの出力ストリームを個別にキャプチャします。`Line`、`Table`、`Info`、`Success` などによる結果やメッセージは標準出力に送られるため、`AssertOutputContains` で確認します。`Warn` と `Error` による警告やエラーは標準エラー出力に送られるため、`AssertErrorOutputContains` で確認します。`Run` が返すエラーも、自分でコマンドを実行した場合と同様に標準エラー出力に送られます。たとえば、`posts:prune` が `--days=0` に対して「Pass at least one day.」というエラーを返した場合、次のテストでそのメッセージを確認できます。

```go
client.Command("posts:prune --days=0").
	AssertFailed().
	AssertErrorOutputContains("Pass at least one day.")
```

<!-- `AssertOutputMissing` and `AssertErrorOutputMissing` check that a stream doesn't contain some text, and `AssertNoOutput` checks that the command printed nothing. `AssertExitCode` and `AssertFailed` check the exit status. -->
`AssertOutputMissing` と `AssertErrorOutputMissing` はストリームに特定のテキストが含まれていないことを確認し、`AssertNoOutput` はコマンドが何も出力しなかったことを確認します。`AssertExitCode` と `AssertFailed` は終了ステータスを確認します。

<!-- `Command` splits the command line on spaces, and quotes group words into one argument. To pass the arguments exactly as you write them, use `CommandArgs`: -->
`Command` はコマンドラインをスペースで分割し、引用符は複数の単語を1つの引数にまとめます。引数を記述したとおりにそのまま渡すには、`CommandArgs` を使用します。

```go
client.CommandArgs([]string{"posts:publish", "42"}).AssertSuccessful()
```

<!-- When a command asks questions, your test answers them. Pass a `laraveltest.Answer` for each question, in the order the command asks them: -->
コマンドが質問をすると、テストがそれに回答します。コマンドが質問する順序で、各質問に対する `laraveltest.Answer` を渡します。

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("Choose a password", "secret-password"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- The test fails when the command asks a question that the next answer isn't for, or never asks a question that you answered. Without any answers, each prompt takes its default, as with `-n`. Answer a prompt with suggestions as you'd answer any other prompt. Answer a multiline prompt with the lines joined by `\n`, and a `MultiChoice` with the choices separated by commas, such as `"admin, editor"`. -->
コマンドが次の回答に対応しない質問をした場合、または回答を用意した質問をしなかった場合、テストは失敗します。回答が1つもない場合、`-n` と同様に、各プロンプトでデフォルト値が使われます。候補が表示されるプロンプトには、他のプロンプトと同じように回答します。複数行のプロンプトには各行を `\n` で連結して回答し、`MultiChoice` には `"admin, editor"` のように選択肢をカンマで区切って回答します。

<!-- To test a command that [handles signals](#handling-signals), send a signal with `laraveltest.Signal`. The command receives the signal as soon as it reads `c.Signals`, and the test fails if the command never reads the signal: -->
[handles signals](#handling-signals)コマンドをテストするには、`laraveltest.Signal`でシグナルを送信します。コマンドは`c.Signals`を読み取るとすぐにシグナルを受信し、コマンドがシグナルを読み取らない場合、テストは失敗します:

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
> コマンドはテスト中も実際の処理を行います。たとえば、`--show`なしで`key:generate`を実行すると、`.env`ファイルに書き込みます。`serve`はコンテキストが終了するまで戻らないため、ルートのテストには代わりに[HTTP tests](testing.md#making-requests)を使用してください。
