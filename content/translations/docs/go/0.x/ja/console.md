<!-- # Console -->
# Console

- [Introduction](#introduction)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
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
アプリケーションのすべての処理がHTTPリクエストで始まるわけではありません。毎晩CSVファイルを取り込んだり、古い下書きを削除したり、本番環境の数行を修正したりする場合があります。コンソールコマンドはアプリケーション自体のバイナリからこれらの処理を実行し、設定、サービス、モデルに完全にアクセスできます。

<!-- Running your application's binary with no command serves your application. Passing a command name runs that command instead. While you develop, run commands through the [Laravel CLI](installation.md#installing-the-laravel-cli), which builds your application and then runs the command you name: -->
コマンドを指定せずにアプリケーションのバイナリを実行すると、アプリケーションを配信します。コマンド名を渡すと、代わりにそのコマンドを実行します。開発中は [Laravel CLI](installation.md#installing-the-laravel-cli) を通して実行してください。CLIがアプリケーションをビルドし、指定したコマンドを実行します。

```shell
laravel serve                 # serve the application
laravel route:list            # run a command
laravel list                  # list every command
laravel help route:list       # show a command's help
```

<!-- In production, you run the binary you built with the same arguments, such as `./app migrate --force`. -->
本番では、`./app migrate --force` のように、ビルドしたバイナリに同じ引数を渡して実行します。

<!-- Every command receives a context that carries your application, so `config.From(ctx)`, your database queries, and your [log channels](logging.md) work as they do in handlers. Because there is no incoming HTTP request, a command has no session or cookies. -->
すべてのコマンドはアプリケーションを含むコンテキストを受け取るため、`config.From(ctx)`、データベースクエリ、[log channels](logging.md) はハンドラと同じように動作します。受信するHTTPリクエストがないため、コマンドにはセッションもクッキーもありません。

<a name="writing-commands"></a>
<!-- ## Writing commands -->
## Writing commands

<!-- Beyond the built-in commands, you may write your own. New applications keep each command in its own file in the `commands` package. To start a new command, run `make:command` with the name you'll type to run it: -->
組み込みコマンドに加え、独自のコマンドも作成できます。新しいアプリケーションでは、`commands` パッケージ内の個別ファイルに各コマンドを配置します。新しいコマンドを作るには、実行時に入力する名前で `make:command` を実行します。

```shell
laravel make:command posts:prune
```

<!-- `make:command` writes `commands/prune_posts.go` and adds the command to the `All` list in `commands/commands.go`, which your application [registers](#registering-commands). A command is a type with a `Name`, which you type to run it, a `Description`, which `list` and `--help` show, and a `Run` method, which does the work. For example, this command deletes drafts that nobody has edited in a while: -->
`make:command` は `commands/prune_posts.go` を作成し、アプリケーションが [registers](#registering-commands) する `commands/commands.go` の `All` 一覧にコマンドを追加します。コマンドは、実行時に入力する `Name`、`list` と `--help` に表示する `Description`、処理を実行する `Run` メソッドを持つ型です。たとえば次のコマンドは、しばらく誰も編集していない下書きを削除します。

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
コマンドを `All` 一覧に追加すると、実行したりヘルプを読んだりできます。

```shell
laravel posts:prune --days=90
laravel posts:prune --help
```

<!-- The `ctx` that `Run` receives carries your application, as `r` does in a handler, so the queries you run with `ctx` use your application's database. `services.From(ctx)` returns your application's own [services](services.md), such as a payment provider's client. The `*console.Console`, `c`, writes the command's [output](#writing-output) and asks its [questions](#prompting-for-input). -->
`Run` が受け取る `ctx` はハンドラの `r` と同様にアプリケーションを含むため、`ctx` で実行するクエリはアプリケーションのデータベースを使います。`services.From(ctx)` は、決済プロバイダのクライアントなど、アプリケーション独自の [services](services.md) を返します。`*console.Console` の `c` は、コマンドの [output](#writing-output) を書き込み、[questions](#prompting-for-input) を尋ねます。

<a name="arguments-and-options"></a>
<!-- ### Arguments and options -->
### Arguments and options

<!-- The `Flags` method declares the command's options on a standard `flag.FlagSet`, usually bound to the command's fields, as `--days` is bound to `p.days` above. Laravel parses the options before it calls `Run` and lists them in `--help`. Each run starts from the defaults you declared, so an option set on one run doesn't carry over to the next. If a command has no options, leave out `Flags`. -->
`Flags` メソッドは標準の `flag.FlagSet` にコマンドのオプションを宣言します。上の `--days` が `p.days` にバインドされるように、通常はコマンドのフィールドにバインドします。Laravelは `Run` を呼び出す前にオプションを解析し、`--help` に一覧表示します。各実行は宣言したデフォルト値から始まるため、ある実行で設定したオプションが次の実行に引き継がれることはありません。オプションがなければ `Flags` を省略してください。

<!-- Sometimes a command needs values that aren't options, such as the IDs of the posts to publish. Laravel puts the arguments that follow the options in `c.Args`. Describe them in an `Arguments` method, so `--help` lists them and Laravel exits with status 2 when a required argument is missing. This command publishes the posts whose IDs it receives, and accepts a `--force` switch to publish posts that are already published again: -->
公開する投稿のIDなど、オプションではない値が必要なコマンドもあります。Laravelはオプションの後の引数を `c.Args` に格納します。`Arguments` メソッドで説明すると、`--help` に表示され、必須引数がない場合にLaravelがステータス2で終了します。次のコマンドは受け取ったIDの投稿を公開し、公開済み投稿を再公開するための `--force` スイッチを受け付けます。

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
`Arguments` メソッドのないコマンドは引数を取らず、Laravelは渡された引数を拒否します。すべてのコマンドは [output](#quiet-and-verbose-output) 用の `-q`、`-v`、`-vv`、`-vvv`、[prompts](#running-unattended) 用の `-n`、ヘルプ用の `-h` も受け付けるため、これらの名前で独自のオプションを宣言できません。

<a name="exit-status"></a>
<!-- ### Exit status -->
### Exit status

<!-- A command whose `Run` returns `nil` exits with status 0. If `Run` returns an error or panics, Laravel prints the error, [reports](errors.md#reporting-errors) it through your report hook, and exits with status 1. So if a nightly import can't reach the server it reads from, the error reaches your error tracker as well as the cron log, and you don't need to report it yourself before you return it. A mistake on the command line, such as an option the command doesn't have, exits with status 2 and shows the command's usage. -->
`Run` が `nil` を返すコマンドはステータス0で終了します。`Run` がエラーを返すかパニックすると、Laravelはエラーを表示し、報告フックで [reports](errors.md#reporting-errors) して、ステータス1で終了します。そのため、夜間のインポートが読み取り先のサーバーに接続できない場合、エラーはcronログとエラートラッカーの両方に届き、返す前に自分で報告する必要はありません。存在しないオプションなどのコマンドラインの誤りはステータス2で終了し、コマンドの使用方法を表示します。

<!-- Sometimes a script that runs your command needs a status of its own, such as a check that exits with 3 when it finds problems. Return `console.Exit` with the status, and Laravel exits with that status without printing or reporting anything more: -->
問題を見つけたら3で終了するチェックなど、コマンドを実行するスクリプトが独自のステータスを必要とする場合があります。ステータスを指定して `console.Exit` を返すと、Laravelは追加の表示や報告をせず、そのステータスで終了します。

```go
if len(problems) > 0 {
	c.Errorf("%d posts have broken links.", len(problems))

	return console.Exit(3)
}
```

<a name="registering-commands"></a>
<!-- ## Registering commands -->
## Registering commands

<!-- Your application lists its commands in `commands/commands.go`, and `make:command` adds each new command to the end of the list. When you write a command by hand, add it to `All` yourself: -->
アプリケーションのコマンド一覧は `commands/commands.go` にあり、`make:command` が新しいコマンドを末尾に追加します。手動でコマンドを作った場合は、自分で `All` に追加してください。

```go
var All = []laravel.Command{
	&PrunePosts{},
	&PublishPosts{},
}
```

<!-- `bootstrap/app.go` registers the list through the `Commands` option: -->
`bootstrap/app.go` は `Commands` オプションを通して一覧を登録します。

```go
func Options() laravel.Options {
	return laravel.Options{
		// ...
		Commands: commands.All,
	}
}
```

<!-- The `list` command shows your commands beside Laravel's, grouped by the prefix before the colon, such as `posts`. If you run a command often, you may give it a shorter name to type as well. Add an `Aliases` method that lists the other names, and the command's help shows them: -->
`list` コマンドは独自のコマンドをLaravelのコマンドと一緒に表示し、`posts` などコロンの前の接頭辞でグループ化します。よく使うコマンドには短い名前も付けられます。別名を列挙する `Aliases` メソッドを追加すると、コマンドのヘルプに表示されます。

```go
func (*PublishPosts) Aliases() []string { return []string{"publish"} }
```

<!-- [Packages](packages.md#commands) may add commands too. If one of your commands has the same name as a package's command, your command replaces the package's. If it has the same name or alias as one of Laravel's commands, or as another of your own, the application refuses to start, and the error names the duplicate command. -->
[Packages](packages.md#commands) もコマンドを追加できます。独自のコマンドがパッケージのコマンドと同名なら、独自のコマンドが置き換えます。Laravelのコマンドや別の独自コマンドと名前またはエイリアスが重複すると、アプリケーションは起動を拒否し、エラーに重複したコマンド名を表示します。

<!-- To run console commands on a recurring schedule, configure them in the [task scheduler](scheduling.md). -->
定期的にコマンドを実行するには、[task scheduler](scheduling.md)に設定してください。

<a name="writing-output"></a>
<!-- ## Writing output -->
## Writing output

<!-- While a command works, it tells the person running it what it's doing and what it did. Each message starts with a colored marker. Messages go to standard error, and the command's results, such as `Line` and `Table` output, go to standard output, so a script piping the command's output gets only its results: -->
コマンドの実行中は、実行者に現在の処理と完了した処理を知らせます。各メッセージは色付きのマーカーで始まります。メッセージは標準エラーへ、`Line` や `Table` の出力などの結果は標準出力へ送るため、出力をパイプで受け取るスクリプトには結果だけが渡ります。

```go
c.Info("Importing users...")
c.Step("Reading users.csv...")
c.Success("Imported.")

c.Warn("Skipping a duplicate.")
c.Error("Could not read users.csv.")
```

<!-- Use `Line` to write a plain line of text and `NewLine` to write an empty line: -->
通常のテキストを1行書くには `Line`、空行には `NewLine` を使います。

```go
c.Line("Import complete.")
c.NewLine()
c.Line("Next steps...")
```

<!-- `Table` writes rows under their headers to standard output, wrapping cells to fit the terminal's width. To color a cell by its value, such as a status, pass it through `Paint` with a tone: `console.Success`, `console.Warning`, `console.Error`, `console.Info`, `console.Accent`, or `console.Muted`. The columns still line up: -->
`Table` はヘッダの下に行を標準出力へ書き、端末の幅に合わせてセルを折り返します。ステータスなど値によってセルを色付けするには、`Paint` にセルとトーンを渡します。トーンには `console.Success`、`console.Warning`、`console.Error`、`console.Info`、`console.Accent`、`console.Muted` があり、列の位置は揃ったままです。

```go
c.Table([]string{"Invoice", "Status"}, [][]string{
	{"1024", c.Paint(console.Success, "Paid")},
	{"1025", c.Paint(console.Warning, "Overdue")},
})
```

<!-- Each method has a version ending in `f` that formats its message as `fmt.Sprintf` does: -->
各メソッドには、`fmt.Sprintf` のようにメッセージを整形する、名前が `f` で終わるバージョンがあります。

```go
c.Successf("Imported %d users.", imported)
c.Linef("%d rows skipped", skipped)
```

<!-- To display a titled message block, such as the next steps after an install, use `Note`: -->
インストール後の次の手順など、タイトル付きのメッセージブロックを表示するには `Note` を使います。

```go
c.Note("Next steps", "Review your configuration, then run the import.")
```

<!-- If you use a library that writes to an `io.Writer`, such as an `encoding/csv` writer, pass it `c.Stdout()`. -->
`encoding/csv` のライタなど、`io.Writer` に書き込むライブラリには `c.Stdout()` を渡します。

<a name="styled-text"></a>
<!-- ### Styled text -->
### Styled text

<!-- To style parts of a line, use `Markup`. Tags accept `fg`, `bg`, and `options` separated by semicolons, and `</>` closes the tag: -->
行の一部にスタイルを付けるには `Markup` を使います。タグはセミコロン区切りの `fg`、`bg`、`options` を受け付け、`</>` で閉じます。

```go
c.Markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>")

name, err := c.Ask(ctx, "What is your name?")
if err != nil {
	return err
}

c.Markup("<fg=sky-400>Hello, " + console.Escape(name) + ".</>")
```

<!-- Colors accept ANSI names such as `red`, [Tailwind CSS colors](https://tailwindcss.com/docs/colors) such as `emerald-400`, or hex codes such as `#ff8800`. Always wrap text you didn't write, such as the user's answer above, in `console.Escape`, so a `<` in the text isn't read as a tag. When the output isn't a terminal, `Markup` writes the text without its styles. -->
色には `red` などのANSI名、`emerald-400` などの [Tailwind CSS colors](https://tailwindcss.com/docs/colors)、`#ff8800` などの16進コードを使えます。上のユーザーの回答など、自分が書いたものではないテキストは必ず `console.Escape` で包み、テキスト内の `<` がタグとして解釈されないようにしてください。出力先が端末でなければ、`Markup` はスタイルなしでテキストを書き込みます。

<a name="quiet-and-verbose-output"></a>
<!-- ### Quiet and verbose output -->
### Quiet and verbose output

<!-- Every command accepts the `--quiet` (`-q`) and `--verbose` (`-v`) options. Repeat `-v` up to three times for more detail: -->
すべてのコマンドは `--quiet`（`-q`）と `--verbose`（`-v`）を受け付けます。詳しい出力にするには `-v` を最大3回繰り返します。

```shell
laravel users:import -v
laravel users:import -vvv
laravel users:import --quiet
```

<!-- Write lines that only appear with more detail using `Verbose`, `VeryVerbose`, and `Debug`, or their versions ending in `f`. Each line prints only when the person passes that level or higher: -->
詳細出力でのみ表示する行は、`Verbose`、`VeryVerbose`、`Debug`、または名前が `f` で終わるバージョンで書きます。各行は、実行者がそのレベル以上を指定した場合にのみ表示されます。

```go
c.Info("Importing users...")
c.Verbose("Reading users.csv")
c.VeryVerbose("Checking each user record")
c.Debug("Using the CSV importer")
```

| オプション | 表示する出力 |
| --- | --- |
| `-q`, `--quiet` | `c.Error` とコマンドの失敗のみ。 |
| なし | 標準のメッセージ、結果、進捗。 |
| `-v` | `Verbose` の行を追加。 |
| `-vv` | `VeryVerbose` の行を追加。 |
| `-vvv` | `Debug` の行を追加。 |

<!-- When working out a detail is expensive, such as a count that runs a query, compare `c.Verbosity` with the level first, so the query only runs when the line will show: -->
クエリで件数を数えるなど、詳細情報の計算コストが高い場合は、先に `c.Verbosity` とレベルを比較してください。行が表示される場合だけクエリが実行されます。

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

<!-- When a command needs answers from the person running it, such as the name and email address of a new user, you may ask for them. Use `Ask` for text, `Secret` for input that stays hidden as it's typed, such as a password, and `Confirm` for yes or no questions: -->
新しいユーザーの名前やメールアドレスなど、実行者の回答が必要な場合は質問できます。テキストには `Ask`、パスワードなど入力中に隠す値には `Secret`、はい・いいえの質問には `Confirm` を使います。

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
`Ask` と `Secret` は `string`、`Confirm` は `bool` を返します。`Confirm` の最後の引数は、Enterを押したときに選ばれる回答です。Enterで受け入れられるデフォルト値を `Ask` に指定するには、`console.Default` を渡します。

```go
queue, err := c.Ask(ctx, "Which queue?", console.Default("default"))
```

<!-- Each prompt takes the command's context, so if the person presses Ctrl+C during a prompt, the prompt returns the context's error. Returning that error exits the command with status 130 without reporting an error. -->
各プロンプトはコマンドのコンテキストを受け取ります。入力中にCtrl+Cを押すと、プロンプトはコンテキストのエラーを返します。そのエラーを返すと、エラーを報告せずにコマンドがステータス130で終了します。

<a name="validating-answers"></a>
<!-- ### Validating answers -->
### Validating answers

<!-- Passing `console.Required()` rejects empty answers. For rules of your own, pass `console.Validate` with a function that returns an error when the answer is invalid. The prompt shows the error's message and asks again until the person gives a valid answer: -->
`console.Required()` を渡すと空の回答を拒否します。独自のルールには、回答が無効なときにエラーを返す関数を `console.Validate` に渡します。プロンプトはエラーメッセージを表示し、有効な回答が得られるまで再度質問します。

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

<!-- `console.Placeholder` shows dimmed example text in an empty answer without making the example the answer. `console.Hint` shows a line under the question, such as what the answer is for: -->
`console.Placeholder` は空の回答欄に薄い色の例文を表示しますが、それを回答にはしません。`console.Hint` は、回答の用途などを質問の下に1行表示します。

```go
email, err := c.Ask(ctx, "What is their email address?",
	console.Hint("We'll send the welcome email here."),
)
```

<a name="menus"></a>
<!-- ### Menus -->
### Menus

<!-- When the answer must be one of a few values, such as an environment, show a menu. `Choice` asks for one choice, which the person picks with the arrow keys, and returns it. `MultiChoice` lets the person pick several with the space bar, and returns them in the order you listed them: -->
環境など、いくつかの値から回答を選ぶ場合はメニューを表示します。`Choice` は矢印キーで1つを選択させ、その値を返します。`MultiChoice` はスペースキーで複数選択でき、列挙した順序で選択値を返します。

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
デフォルト値は選択肢のいずれかである必要があります。`console.Defaults` は、`MultiChoice` で初めから選択する項目を指定します。どちらのメニューにも `console.Searchable()` を追加すると、入力で選択肢を絞り込めます。`console.Required()` を追加すると、`MultiChoice` で最低1つの選択が必要になります。

<!-- When you want a choice's label to differ from the value it returns, such as an environment constant of your own or a record's ID beside its name, pass `console.Item` values to `c.Select`. Each item has the `Value` that `Select` returns, the `Label` the menu shows, and an optional `Hint` shown dimmed beside the label: -->
独自の環境定数や、名前に対応するレコードのIDなど、選択肢のラベルと戻り値を変えたい場合は、`c.Select` に `console.Item` の値を渡します。各項目には `Select` が返す `Value`、メニューに表示する `Label`、ラベルの横に薄く表示する任意の `Hint` があります。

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

<!-- `c.MultiSelect` does the same for several choices and returns their values. Defaults and validation functions take the items' values, such as `Staging`, rather than their labels. -->
`c.MultiSelect` は複数の選択肢に対して同じ処理を行い、その値を返します。デフォルト値とバリデーション関数には、ラベルではなく `Staging` などの項目の値を使います。

<a name="suggestions-and-multiline-answers"></a>
<!-- ### Suggestions and multiline answers -->
### Suggestions and multiline answers

<!-- `Ask` can suggest answers as the person types, from either a fixed list with `console.Suggest` or a function of what's typed so far with `console.SuggestFunc`. Tab takes the highlighted suggestion: -->
`Ask` は入力中に回答候補を提示できます。`console.Suggest` で固定の一覧を使うか、`console.SuggestFunc` で現在までの入力を受け取る関数を使います。Tabで強調表示された候補を選べます。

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
候補は入力できる値を制限しません。回答を既知の選択肢に一致させる必要があれば、`console.Validate` を追加してください。関数はキーを押すたびに実行されます。関数内でデータベースにクエリする代わりに、このコマンドが `emails` を読み込むように、必要な情報を先に読み込んでください。

<!-- For longer answers, add `console.Multiline()`. Pressing Enter starts a new line, and pressing Escape shows the whole answer, which Enter then submits: -->
長い回答には `console.Multiline()` を追加します。Enterで改行し、Escapeで回答全体を表示します。その後Enterで送信します。

```go
description, err := c.Ask(ctx, "Describe your project", console.Multiline())
```

<a name="running-unattended"></a>
<!-- ### Running unattended -->
### Running unattended

<!-- When a deploy script or cron job runs your command, nobody is there to answer its prompts. Pass `--no-interaction` (`-n`), and each prompt takes its default. Laravel does the same when standard input isn't a terminal. A prompt without a default then fails, and the error names the question, so give each prompt of a command that may run unattended a default, or an option that skips the prompt, as `migrate --force` skips its confirmation. -->
デプロイスクリプトやcronジョブがコマンドを実行するときは、プロンプトに答える人がいません。`--no-interaction`（`-n`）を渡すと、各プロンプトがデフォルト値を使います。標準入力が端末でない場合もLaravelは同様に処理します。このときデフォルト値のないプロンプトは失敗し、エラーに質問が表示されます。無人で実行する可能性があるコマンドでは、各プロンプトにデフォルト値を指定するか、`migrate --force` が確認を省略するように、プロンプトを省略するオプションを設けてください。

<!-- Because `--quiet` doesn't turn off prompts on its own, pass both options for fully unattended runs: -->
`--quiet` だけではプロンプトが無効にならないため、完全な無人実行では両方のオプションを渡します。

```shell
laravel user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
<!-- ## Showing progress -->
## Showing progress

<!-- When a command works through thousands of records, a progress bar shows the person running it how far along the work is. Use a progress bar when you know the total number of items, or a spinner when you don't. For example, this command deletes unpublished drafts while advancing a progress bar: -->
コマンドが数千件のレコードを処理するとき、進捗バーで実行者に進み具合を示せます。項目の総数が分かる場合は進捗バー、分からない場合はスピナーを使います。たとえば次のコマンドは、未公開の下書きを削除しながら進捗バーを進めます。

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
スピナーも総数を指定しない点以外は同じライフサイクルです。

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
表示ラベルを変えるには `Message`、その下に薄い文字を表示するには `Hint` を呼び出します。すべての進捗バーやスピナーを `Finish`、`Cancel`、`Fail` のいずれかで終了してください。これらは端末の表示だけを変えるため、コマンド自体も失敗させるには `Run` からエラーを返します。`Advance` は複数のゴルーチンから同時に呼び出せます。

<!-- While a progress bar or spinner is showing, the messages your command writes, such as `c.Warn`, appear above it. Ask any questions before you start one, and show one at a time. When the output isn't a terminal, such as in a log file, a progress bar shows only the message it ends with. -->
進捗バーやスピナーの表示中、`c.Warn` などのメッセージはその上に表示されます。質問は開始前に済ませ、表示は一度に1つにしてください。ログファイルなど出力先が端末でない場合、進捗バーは終了時のメッセージだけを表示します。

<a name="processing-collections"></a>
<!-- ### Processing collections -->
### Processing collections

<!-- `c.ProgressEach` runs a function for each item of a slice and advances the progress bar after each one. Here is `posts:prune` written with `ProgressEach`: -->
`c.ProgressEach` はスライスの各項目に関数を実行し、項目ごとに進捗バーを進めます。次は `ProgressEach` で記述した `posts:prune` です。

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
関数がエラーを返すと、`ProgressEach` は直ちに停止し、進捗バーを失敗表示にしてエラーを返します。

<a name="running-work-with-a-spinner"></a>
<!-- ### Running work with a spinner -->
### Running work with a spinner

<!-- Use `c.Spin` to show a spinner while a function runs and return what the function returns: -->
関数の実行中にスピナーを表示し、関数の戻り値を返すには `c.Spin` を使います。

```go
users, err := c.Spin("Loading users...", func() ([]models.User, error) {
	return model.Query[models.User]().Get(ctx)
})
```

<!-- If the function returns an error, the spinner shows the failure and `Spin` returns the error. -->
関数がエラーを返すと、スピナーが失敗を表示し、`Spin` はエラーを返します。

<!-- To show several progress bars and spinners together under one heading, such as for work that runs in goroutines of its own, start them from the `*console.ProgressGroup` that `c.ProgressGroup` returns, then end that group with `Finish`. -->
個別のゴルーチンで実行する処理など、1つの見出しの下に複数の進捗バーやスピナーを表示するには、`c.ProgressGroup` が返す `*console.ProgressGroup` から開始し、最後に `Finish` でグループを終了します。

<a name="handling-signals"></a>
<!-- ## Handling signals -->
## Handling signals

<!-- The operating system sends your command a signal when someone presses Ctrl+C or when a process manager sends `SIGTERM`. By default, Laravel then ends the context that `Run` receives, so a query in progress fails. If your command returns an error that wraps the context's error, it exits with status 130 and prints nothing more, and a second Ctrl+C ends the process at once. -->
Ctrl+Cが押されるか、プロセスマネージャが `SIGTERM` を送ると、OSはコマンドにシグナルを送ります。デフォルトではLaravelが `Run` に渡したコンテキストを終了し、実行中のクエリが失敗します。コマンドがコンテキストのエラーをラップしたエラーを返すと、追加出力なしでステータス130で終了します。2回目のCtrl+Cでプロセスは直ちに終了します。

<!-- Sometimes a command shouldn't stop partway through a step. To finish the current unit of work before exiting, trap the signal. List the signals in a `Signals` method, and Laravel sends them to `c.Signals` instead of ending the command's context, so you may stop at a safe checkpoint. `console.ShutdownSignals()` returns the standard shutdown signals for the current platform (`os.Interrupt` and `SIGTERM` on Unix, `os.Interrupt` on Windows). For example, this command deletes drafts a hundred at a time and stops after finishing the current page: -->
ステップの途中でコマンドを停止すべきでない場合もあります。現在の作業単位を終えてから終了するには、シグナルを捕捉します。`Signals` メソッドでシグナルを列挙すると、Laravelはコマンドのコンテキストを終了せずに `c.Signals` へ送るため、安全な区切りで停止できます。`console.ShutdownSignals()` は現在のプラットフォームの標準終了シグナル（Unixでは `os.Interrupt` と `SIGTERM`、Windowsでは `os.Interrupt`）を返します。たとえば次のコマンドは下書きを100件ずつ削除し、現在のページを完了した後に停止します。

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
シグナルの捕捉自体はコマンドを停止せず、終了ステータスも変更しません。2回目のCtrl+Cでもプロセスは終了しません。中断時に `console.Exit(130)` を返すと、Ctrl+Cの標準的なシェルの慣習に従い、呼び出し元のスクリプトに未完了を伝えられます。ただし、回答待ちのプロンプトはシグナルが届くと停止し、コマンドはステータス130で終了します。

<!-- `os.Interrupt` handles Ctrl+C on every platform. On Unix, you may also trap `syscall.SIGTERM`, `syscall.SIGHUP`, `syscall.SIGQUIT`, `syscall.SIGUSR1`, and `syscall.SIGUSR2`. -->
`os.Interrupt` はすべてのプラットフォームでCtrl+Cを処理します。Unixでは `syscall.SIGTERM`、`syscall.SIGHUP`、`syscall.SIGQUIT`、`syscall.SIGUSR1`、`syscall.SIGUSR2` も捕捉できます。

<a name="long-running-commands"></a>
<!-- ### Long-running commands -->
### Long-running commands

<!-- Commands such as `serve`, `queue:work`, or a feed poller of your own run until they're stopped. Wait for the context with `select`, and return when the context ends. By default, Laravel runs each command inside a [trace](tracing.md) span for its whole lifetime. On a command that never exits, that span stays open forever and groups all of the command's work into a single unfinished trace. Add a `LongRunning` method that returns `true`, and the command runs without the span: -->
`serve`、`queue:work`、独自のフィードポーラーなどは、停止されるまで実行されます。`select` でコンテキストを待ち、終了したら戻ってください。デフォルトでは、Laravelはコマンドの全実行期間を1つの [trace](tracing.md) スパン内で実行します。終了しないコマンドではスパンが永久に開いたままになり、すべての処理が1つの未完了トレースにまとめられます。`true` を返す `LongRunning` メソッドを追加すると、スパンなしで実行されます。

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
決まった時刻だけに実行すればよい処理なら、[schedule](scheduling.md) を使ってください。コマンドを常時動かすためのプロセスマネージャが不要になります。

<!-- If a long-running command keeps state in memory that needs periodic upkeep, such as counters you flush to the database, enable your application's [ticks](tasks.md#ticks) for that command by adding a `WithTicks` method returning `true`: -->
データベースへ書き出すカウンタなど、定期的な保守が必要な状態を長時間実行するコマンドがメモリに保持する場合、`true` を返す `WithTicks` メソッドを追加して、そのコマンドの [ticks](tasks.md#ticks) を有効にします。

```go
func (*WatchFeeds) LongRunning() bool { return true }
func (*WatchFeeds) WithTicks() bool   { return true }
```

<!-- Inside those ticks, `laravel.CurrentHost(ctx)` reports `HostCommand` with `Command` set to `"feeds:watch"`, and any tick with `RunOnShutdown` runs one final time when the command exits. -->
これらのtick内では、`laravel.CurrentHost(ctx)` は `Command` が `"feeds:watch"` に設定された `HostCommand` を返します。`RunOnShutdown` が設定されたtickは、コマンド終了時に最後の1回を実行します。

<a name="background-work"></a>
<!-- ## Background work -->
## Background work

<!-- Console commands and [scheduled tasks](scheduling.md) can start [background work](context.md#background-work) by passing their `ctx` to `laravel.Background`, as handlers call `r.Background`. When the command returns, Laravel waits for the background work to finish before the process exits. For example, this command announces a post to a webhook in the background: -->
ハンドラが `r.Background` を呼び出すように、コンソールコマンドや [scheduled tasks](scheduling.md) は `ctx` を `laravel.Background` に渡して [background work](context.md#background-work) を開始できます。コマンドが戻った後、Laravelはバックグラウンド処理の完了を待ってからプロセスを終了します。たとえば次のコマンドは、バックグラウンドで投稿をWebhookへ通知します。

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
Laravelは最大 `SERVER_SHUTDOWN_TIMEOUT`（デフォルト20秒）待ち、その後まだ実行中の処理のコンテキストをキャンセルします。バックグラウンド処理のエラーやパニックはログに記録されますが、コマンドの終了ステータスは変えません。

<a name="testing-commands"></a>
<!-- ## Testing commands -->
## Testing commands

<!-- To test a command, build a test client with [`laraveltest.New`](testing.md#configuring-your-tests), then pass the command line (the part after `laravel`) to its `Command` method: -->
コマンドをテストするには、[`laraveltest.New`](testing.md#configuring-your-tests) でテストクライアントを構築し、`Command` メソッドにコマンドライン（`laravel` の後の部分）を渡します。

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

<!-- The command runs in the test's process with the test client's database, so it sees the rows the test created. Laravel captures standard output and standard error separately. Results from `Line` and `Table` go to standard output (`AssertOutputContains`), while messages, such as those from `Info`, `Success`, `Warn`, and `Error`, and the error `Run` returns go to standard error (`AssertErrorOutputContains`). Use `AssertOutputMissing`, `AssertErrorOutputMissing`, and `AssertNoOutput` to check for absent output, and `AssertExitCode` or `AssertFailed` to check the exit status. -->
コマンドはテストのプロセス内でテストクライアントのデータベースを使って実行されるため、テストが作成した行を参照できます。Laravelは標準出力と標準エラーを個別にキャプチャします。`Line` と `Table` の結果は標準出力（`AssertOutputContains`）へ、`Info`、`Success`、`Warn`、`Error` などのメッセージと `Run` が返すエラーは標準エラー（`AssertErrorOutputContains`）へ送られます。出力がないことは `AssertOutputMissing`、`AssertErrorOutputMissing`、`AssertNoOutput` で、終了ステータスは `AssertExitCode` または `AssertFailed` で確認します。

<!-- `Command` splits the command line on spaces, and quotes group words into one argument. To pass exact argument strings, use `CommandArgs`: -->
`Command` はコマンドラインを空白で分割し、引用符で囲んだ語を1つの引数にまとめます。正確な引数文字列を渡すには `CommandArgs` を使います。

```go
client.CommandArgs([]string{"posts:publish", "42", "--force"}).AssertSuccessful()
```

<!-- To test prompts, pass a `laraveltest.Answer` for each question, in the order the command asks them: -->
プロンプトをテストするには、コマンドが質問する順序で各質問に `laraveltest.Answer` を渡します。

```go
client.Command("user:create",
	laraveltest.Answer("What is the user's name?", "Taylor"),
	laraveltest.Answer("What is their email address?", "taylor@laravel.com"),
	laraveltest.Answer("Choose a password", "secret-password"),
	laraveltest.Answer("Create the user?", "yes"),
).AssertSuccessful()
```

<!-- Answer a `MultiChoice` with the choices separated by commas, such as `"admin, editor"`, a `Select` or `MultiSelect` with the items' labels, such as `"Staging"`, and a multiline prompt with the lines joined by `\n`. The test fails when the command asks a question that the next answer isn't for, or never asks a question that you answered. Without any answers, each prompt takes its default, as with `-n`. -->
`MultiChoice` には `"admin, editor"` のようなカンマ区切りの選択肢、`Select` や `MultiSelect` には `"Staging"` のような項目のラベル、複数行プロンプトには `\n` で結合した行で回答します。コマンドの質問が次の回答と一致しない場合や、回答を用意した質問をしない場合はテストが失敗します。回答を渡さなければ、`-n` と同様に各プロンプトがデフォルト値を使います。

<!-- To test signal traps, send a simulated signal with `laraveltest.Signal`: -->
シグナルの捕捉をテストするには、`laraveltest.Signal` で模擬シグナルを送ります。

```go
client.Command("posts:prune", laraveltest.Signal(os.Interrupt)).
	AssertExitCode(130).
	AssertErrorOutputContains("Stopped.")
```

> [!WARNING]
> コマンドはテストでも実際の処理を行います。たとえば、`--show` なしで `key:generate` を実行すると `.env` ファイルに書き込みます。`serve` はコンテキストが終了するまで戻らないため、ルートは [HTTP tests](testing.md#making-requests) でテストしてください。
