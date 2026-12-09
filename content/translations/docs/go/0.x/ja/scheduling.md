<!-- # Task Scheduling -->
# Task Scheduling

- [Introduction](#introduction)
- [Defining schedules](#defining-schedules)
    - [Scheduling commands and programs](#scheduling-commands-and-programs)
    - [Scheduling queued jobs](#scheduling-queued-jobs)
- [Running the scheduler](#running-the-scheduler)
    - [Running the scheduler locally](#running-the-scheduler-locally)
    - [Listing tasks](#listing-tasks)
- [Frequencies and constraints](#frequencies-and-constraints)
    - [Additional constraints](#additional-constraints)
    - [Timezones](#timezones)
- [Preventing overlap](#preventing-overlap)
- [Running on one runner](#running-on-one-runner)
    - [Naming tasks](#naming-tasks)
- [Running tasks in order](#running-tasks-in-order)
- [Sub-minute tasks](#sub-minute-tasks)
    - [Interrupting sub-minute tasks](#interrupting-sub-minute-tasks)
- [Task output](#task-output)
- [Task hooks](#task-hooks)
- [Events](#events)
- [Scheduling from packages](#scheduling-from-packages)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some work in your application happens on a clock instead of in response to a request, such as sending a weekly digest or deleting stale records every night. In the past, you may have written a cron entry on your server for each of these tasks. That keeps your schedule on the server instead of in source control, and you have to log in to the server whenever you want to see or change it. -->
週次ダイジェストの送信や毎晩の古いレコードの削除など、アプリケーションにはリクエストへの応答ではなく時刻に基づいて行う処理があります。従来は処理ごとにサーバーのcronエントリーを記述していたかもしれません。この方法ではスケジュールがソース管理ではなくサーバーに置かれ、確認や変更のたびにサーバーへのログインが必要です。

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravelのスケジューラーでは、実行するコマンドとともにアプリケーションコード内でスケジュールを定義できます。スケジュールもコードレビューを受け、アプリケーションの他の部分と一緒にデプロイされます。サーバーに必要なのは、毎分スケジューラーを実行する1つのcronエントリーだけです。

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- New applications define their schedule in the `Schedule` function in `commands/schedule.go`, which `bootstrap/app.go` passes to the application as `Options.Schedule`. For example, this schedule calls a function every day at midnight to clear a table: -->
新しいアプリケーションは`commands/schedule.go`の`Schedule`関数でスケジュールを定義し、`bootstrap/app.go`が`Options.Schedule`としてアプリケーションに渡します。たとえば次のスケジュールは、毎日午前0時に関数を呼び出してテーブルを空にします。

```go
package commands

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schedule"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("prune-recent-users", func(ctx context.Context) error {
		_, err := db.Table("recent_users").Delete(ctx)

		return err
	}).Daily()
}
```

<!-- `Call` takes a name for the task and the function to run. The name identifies the task in `schedule:list`, in the log, and in the scheduler's locks. If the function returns an error or panics, the task fails. -->
`Call`はタスク名と実行する関数を受け取ります。名前は`schedule:list`、ログ、スケジューラーのロックでタスクを識別します。関数がエラーを返すかパニックを起こすと、タスクは失敗します。

<!-- Each time the task runs, its function receives a `ctx` of its own, which carries your application. Pass that `ctx` to reach the database, the queue, and your application's [services](services.md) with `services.From(ctx)`. For example, this task syncs the invoices that are due with your billing provider every hour: -->
タスクが実行されるたびに、関数はアプリケーションを含む独自の`ctx`を受け取ります。この`ctx`を渡してデータベースやキューにアクセスし、`services.From(ctx)`でアプリケーションの[services](services.md)にアクセスします。たとえば次のタスクは毎時、支払期日の請求書を請求プロバイダーと同期します。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("sync-invoices", func(ctx context.Context) error {
		return services.From(ctx).Billing.SyncDueInvoices(ctx)
	}).Hourly()
}
```

<!-- Here, `Billing` stands for a billing client of your own, which `services.New` builds in `services/services.go`. -->
ここでの`Billing`は、`services/services.go`の`services.New`が作成する独自の請求クライアントを表します。

<!-- The `Schedule` function receives a context too, so the schedule itself may depend on your settings. For example, you might sync invoices only when billing is turned on, at the time your billing settings name: -->
`Schedule`関数もコンテキストを受け取るため、設定に応じてスケジュール自体を変えられます。たとえば請求機能が有効な場合だけ、請求設定に指定した時刻に請求書を同期できます。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	billing := services.From(ctx).Billing

	if billing.SyncEnabled {
		s.Call("sync-invoices", billing.SyncDueInvoices).DailyAt(billing.SyncAt)
	}
}
```

<!-- Laravel's own settings are there as well, through `config.From(ctx)`. -->
Laravel自体の設定も`config.From(ctx)`で取得できます。

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- In addition to functions, you may schedule your own [console commands](console.md#writing-commands) and other programs. `Command` runs one of your commands in a new process of your application. Write the command line as you'd type it after `laravel`. The scheduler splits the line into words the way a shell does, but it doesn't start a shell, so `$HOME` and `*` reach the command exactly as written: -->
関数のほか、独自の[console commands](console.md#writing-commands)や別のプログラムもスケジュールできます。`Command`はアプリケーションの新しいプロセスでコマンドを実行します。コマンドラインは`laravel`の後に入力する形式で記述してください。スケジューラーはシェルと同様に単語へ分割しますが、シェルは起動しないため、`$HOME`や`*`は記述どおりコマンドに渡されます。

```go
s.Command("emails:send Taylor --force").DailyAt("08:00")
```

<!-- When your code computes an argument (like a value from configuration), pass the value after the command line instead. The scheduler adds each of those arguments exactly as given, so spaces, quotes, and `$` need no escaping. To run another program, use `Exec`, which takes the program's name followed by its arguments: -->
コードで引数を算出する場合（設定から取得した値など）は、代わりにコマンドラインの後にその値を渡してください。スケジューラは各引数を指定されたとおりに追加するため、スペース、引用符、`$`をエスケープする必要はありません。別のプログラムを実行するには、`Exec`を使用します。プログラム名に続けて、その引数を指定します。

```go
s.Command("backup:run --disk", config.From(ctx).Filesystems.Default).Daily()
s.Exec("node", "scripts/report.js").Hourly()
```

<!-- If a command line needs a shell's pipes or redirects, use `Shell`: -->
コマンドラインでシェルのパイプやリダイレクトが必要な場合は、`Shell`を使ってください。

```go
s.Shell("node scripts/report.js | gzip > storage/report.gz").Daily()
```

<!-- Pass `Shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`Shell`に渡すのは自分で記述したコマンドラインだけにし、ユーザー入力は絶対に渡さないでください。すべてのプロセスはアプリケーションのベースディレクトリで実行されるため、相対パスはそこが基準です。

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A scheduled function runs inside the `schedule:run` process, so a deploy or a crash can stop the function partway through. For work that takes more than a few seconds, schedule a [queued job](queues.md) with `Job`. When the task is due, the scheduler pushes the job onto your queue, and a worker runs it: -->
スケジュールした関数は`schedule:run`プロセス内で実行されるため、デプロイやクラッシュで途中停止する可能性があります。数秒以上かかる処理は、`Job`で[queued job](queues.md)をスケジュールしてください。実行時刻になるとスケジューラーがジョブをキューへ追加し、ワーカーが実行します。

```go
s.Job(jobs.SendWeeklyDigest{}).WeeklyOn(time.Monday, "08:00")
```

<!-- Use `OnQueue` and `OnConnection` to override the job's default queue or queue connection: -->
ジョブのデフォルトキューやキュー接続を変更するには、`OnQueue`と`OnConnection`を使ってください。

```go
s.Job(jobs.SendWeeklyDigest{}).
	OnConnection("redis").
	OnQueue("emails").
	WeeklyOn(time.Monday, "08:00")
```

<!-- List the job's type in `jobs.All`, as you would for any job you dispatch. -->
他のディスパッチするジョブと同様に、ジョブの型を`jobs.All`に列挙してください。

<a name="running-the-scheduler"></a>
<!-- ## Running the scheduler -->
## Running the scheduler

<!-- The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your built binary: -->
`schedule:run`コマンドは、現在の分に実行すべき全タスクを開始します。サーバーにはビルド済みのバイナリで毎分このコマンドを実行するcronエントリーを1つ追加してください。

```cron
* * * * * cd /path/to/your-app && ./app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. If a task fails, the scheduler logs the error, still runs the other tasks, and then exits with status 1. The scheduler doesn't catch up on minutes it missed (while the server was down, for example). -->
実行時刻を迎えたタスクは同時に実行され、`schedule:run`はすべてのタスクが完了するまで待機してから終了します。タスクが失敗した場合、スケジューラはエラーをログに記録し、ほかのタスクも引き続き実行したうえで、ステータス1で終了します。スケジューラは、実行できなかった分の処理を後から補うことはありません（サーバーが停止していた間など）。

<!--
> [!NOTE]
> On [Laravel Cloud](https://laravel.com/cloud), Cloud runs the scheduler for your application, so you don't need a cron entry.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)では、Cloudがアプリケーションのスケジューラを実行するため、cronエントリは必要ありません。

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Instead, run `schedule:work`, which runs the due tasks at the start of every minute and shows their output until you stop it: -->
通常、ローカルマシンにはcronエントリーを追加しません。代わりに`schedule:work`を実行すると、毎分の開始時に対象タスクを実行し、停止するまで出力を表示します。

```shell
laravel schedule:work
```

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time in UTC, run `schedule:list`. Add `-v` to include each task's full command line, or `--json` for output that other tools can read: -->
全タスクのスケジュールとUTCでの次回実行時刻を見るには、`schedule:list`を実行してください。`-v`で各タスクの完全なコマンドラインを含め、`--json`で他のツールが読み取れる形式にできます。

```shell
laravel schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- The scheduler evaluates cron expressions, days of the week, and time windows in UTC. A task runs every minute unless you give it another frequency. You may choose any of these frequency methods: -->
スケジューラーはcron式、曜日、時間帯をUTCで評価します。別の頻度を指定しない限り、タスクは毎分実行されます。次の頻度メソッドを選択できます。

<!--
| Method | Schedule |
| --- | --- |
| `Cron("*/5 8-17 * * MON-FRI")` | A custom five-field cron expression |
| `EverySecond()`, `EveryFiveSeconds()`, `EveryThirtySeconds()`, and others | Several times within each minute, as [sub-minute tasks](#sub-minute-tasks) describes |
| `EveryMinute()` | Every minute |
| `EveryTwoMinutes()`, `EveryFiveMinutes()`, `EveryFifteenMinutes()`, and others | Every few minutes |
| `Hourly()`, `HourlyAt(17)` | Every hour, at minute zero or the given minute |
| `EveryTwoHours()`, `EverySixHours()`, and others | Every few hours, counting from midnight |
| `Daily()`, `DailyAt("13:00")` | Every day, at midnight or the given time |
| `TwiceDaily(1, 13)`, `TwiceDailyAt(1, 13, 15)` | Every day at the two given hours, at minute zero or the given minute |
| `Weekly()`, `WeeklyOn(time.Monday, "08:00")` | Sunday at midnight, or the given weekday and time |
| `Monthly()`, `MonthlyOn(4, "15:00")` | The first day at midnight, or the given day and time |
| `DaysOfMonth(1, 10, 20)` | The given days of the month, at midnight |
| `TwiceMonthly(1, 16, "13:00")` | Two days of the month, at the given time |
| `LastDayOfMonth("15:00")` | The month's last day, at the given time |
| `Quarterly()`, `QuarterlyOn(4, "14:00")` | The first day of January, April, July, and October at midnight, or the given day and time of those months |
| `Yearly()`, `YearlyOn(time.June, 1, "17:00")` | January 1st at midnight, or the given month, day, and time |
-->
| メソッド | スケジュール |
| --- | --- |
| `Cron("*/5 8-17 * * MON-FRI")` | カスタムの5フィールドcron式 |
| `EverySecond()`、`EveryFiveSeconds()`、`EveryThirtySeconds()`、その他 | [sub-minute tasks](#sub-minute-tasks) に記載されているとおり、毎分、その1分間に複数回 |
| `EveryMinute()` | 毎分 |
| `EveryTwoMinutes()`、`EveryFiveMinutes()`、`EveryFifteenMinutes()` など | 数分ごと |
| `Hourly()`, `HourlyAt(17)` | 毎時0分または指定した分に実行 |
| `EveryTwoHours()`、`EverySixHours()` など | 午前0時を起点に数時間ごと |
| `Daily()`, `DailyAt("13:00")` | 毎日、午前0時または指定した時刻 |
| `TwiceDaily(1, 13)`, `TwiceDailyAt(1, 13, 15)` | 毎日、指定された2つの時刻の0分または指定された分に実行 |
| `Weekly()`, `WeeklyOn(time.Monday, "08:00")` | 日曜日の午前0時、または指定された曜日と時刻 |
| `Monthly()`, `MonthlyOn(4, "15:00")` | 初日の午前0時、または指定した日と時刻 |
| `DaysOfMonth(1, 10, 20)` | 毎月の指定日の午前0時 |
| `TwiceMonthly(1, 16, "13:00")` | 毎月2日間、指定した時刻に |
| `LastDayOfMonth("15:00")` | 月の最終日の指定時刻 |
| `Quarterly()`, `QuarterlyOn(4, "14:00")` | 1月、4月、7月、10月の1日の午前0時、またはそれらの月の指定した日と時刻 |
| `Yearly()`, `YearlyOn(time.June, 1, "17:00")` | 1月1日の午前0時、または指定された月、日、時刻 |

<!-- You may narrow a frequency to certain days of the week with `Weekdays`, `Weekends`, or `Mondays` through `Sundays`. `Days(time.Sunday, time.Wednesday)` picks the days you name, and `At("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`Weekdays`、`Weekends`、`Mondays`から`Sundays`までのメソッドで、頻度を特定の曜日に絞れます。`Days(time.Sunday, time.Wednesday)`は指定した曜日を選び、`At("13:00")`は時刻を設定します。次のタスクは毎週月曜の13:00に実行されます。

```go
s.Command("reports:generate").Weekly().Mondays().At("13:00")
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- Sometimes a task should run only at certain times, like sending emails during business hours. `Between` runs a task only within a window of time, and `UnlessBetween` skips the task within one. Both methods include the end times, and the window may cross midnight (for example, `23:00` to `04:00`): -->
営業時間内にメールを送信する場合など、特定の時間帯にのみタスクを実行したいことがあります。`Between` は指定した時間帯にのみタスクを実行し、`UnlessBetween` は指定した時間帯にタスクをスキップします。どちらのメソッドも終了時刻を含み、時間帯は日付をまたぐこともできます（例：`23:00` から `04:00` まで）。

```go
s.Command("emails:send").Hourly().Between("08:00", "17:00")
```

<!-- `Environments` runs a task only in the given [environments](configuration.md#determining-the-current-environment), as `APP_ENV` sets them: -->
`Environments`は、`APP_ENV`で設定される[environments](configuration.md#determining-the-current-environment)のうち、指定した環境でだけタスクを実行します。

```go
s.Command("emails:send").Daily().Environments("staging", "production")
```

<!-- `When` runs a task only when a function of yours returns `true`, and `Skip` skips the task when its function returns `true`. If you add several `When` functions, the task runs only when every one of them returns `true`. A function that returns an error fails the task. For example, this task skips Christmas Day: -->
`When`は指定した関数が`true`を返した場合だけ実行し、`Skip`は関数が`true`を返した場合に省略します。`When`関数を複数追加すると、すべてが`true`を返した場合だけ実行します。関数がエラーを返すとタスクは失敗します。たとえば次のタスクはクリスマス当日をスキップします。

```go
s.Command("emails:send").Daily().Skip(func(ctx context.Context) (bool, error) {
	_, month, day := date.Now(ctx).UTC().Date()

	return month == time.December && day == 25, nil
})
```

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- The scheduler evaluates all times in UTC. If a task must follow a local timezone across daylight saving transitions (sending a report at 8:00 AM Chicago time all year, for example), schedule both candidate UTC hours and check the local hour in a `When` predicate: -->
スケジューラーはすべての時刻を UTC で評価します。夏時間の切り替えをまたいでタスクをローカルタイムゾーンに従わせる必要がある場合（たとえば、年間を通じてシカゴ時間の午前 8:00 にレポートを送信する場合）は、候補となる両方の UTC 時刻をスケジュールし、`When` 述語でローカル時刻の時を確認します。

```go
chicago, _ := time.LoadLocation("America/Chicago")

s.Command("reports:send").TwiceDaily(13, 14).When(func(ctx context.Context) (bool, error) {
	return date.Now(ctx).In(chicago).Hour() == 8, nil
})
```

<a name="preventing-overlap"></a>
<!-- ## Preventing overlap -->
## Preventing overlap

<!-- By default, a task starts even if its previous run is still going. To skip a run while an earlier one is still in progress, use `WithoutOverlapping`: -->
デフォルトでは、前回の実行が続いていてもタスクを開始します。前回の実行中に新しい実行を省略するには、`WithoutOverlapping`を使ってください。

```go
s.Command("emails:send").EveryMinute().WithoutOverlapping()
```

<!-- `WithoutOverlapping` holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, like the [`database` store](cache.md#the-database-store) with its lock table. The `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. If you use a lock with the `memory` store, `schedule:list` warns you. -->
`WithoutOverlapping` はタスクの実行中、[cache](cache.md) 内にロックを保持します。各 `schedule:run` は独立したプロセスなので、ロックには、ロックテーブルを備えた [`database` store](cache.md#the-database-store) のように、すべてのプロセスで共有するストアが必要です。`memory` ストアは単一のプロセス内にロックを保持するため、次の分の `schedule:run` からはそのロックが見えません。`memory` ストアでロックを使用すると、`schedule:list` が警告します。

<!-- If your default cache store isn't one that every process shares, you may keep the scheduler's locks in another store with `UseCache`. Pass it a store from [`cache.Use`](cache.md#using-several-stores), and every task's locks go there: -->
デフォルトのキャッシュストアがすべてのプロセスで共有されるものではない場合、`UseCache` を使用して、スケジューラーのロックを別のストアに保持できます。[`cache.Use`](cache.md#using-several-stores) から取得したストアを渡すと、すべてのタスクのロックがそのストアに保存されます。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.UseCache(cache.Use("database"))

	s.Command("emails:send").EveryMinute().WithoutOverlapping()
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `WithoutOverlappingFor` with a length longer than the task's longest run: -->
クラッシュによってロックが残った場合に備え、ロックは 24 時間後に期限切れになります。より短い時間を指定するには、タスクの最長実行時間よりも長い期間を指定して `WithoutOverlappingFor` を使用します。

```go
s.Call("prune-recent-users", pruneRecentUsers).EveryMinute().WithoutOverlappingFor(10 * time.Minute)
```

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
クラッシュでタスクのロックが残った場合、`schedule:clear-cache`コマンドですべてのタスクの重複防止ロックを解除できます。実行中のタスクのロックも解除するため、クラッシュからの復旧時だけ実行してください。

```shell
laravel schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. For example, if three servers run the scheduler, your Friday evening report is generated three times. `OnOneRunner` lets only one server run the task each minute: -->
複数のサーバーで`schedule:run`を実行すると、各サーバーがすべてのタスクを実行します。たとえば3台でスケジューラーを動かすと、金曜夕方のレポートが3回生成されます。`OnOneRunner`は毎分1台のサーバーだけにタスクを実行させます。

```go
s.Command("reports:generate").Fridays().At("17:00").OnOneRunner()
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the other servers skip the task. Every server must share the same cache store, so set the store up as [preventing overlap](#preventing-overlap) describes. -->
最初にタスクへ到達したサーバーがその分のロックをキャッシュで取得し、他のサーバーはタスクを省略します。全サーバーで同じキャッシュストアを共有する必要があるため、[preventing overlap](#preventing-overlap)の説明に従って設定してください。

<!-- `OnOneRunner` doesn't stop a long task from overlapping the next minute's run, so combine it with `WithoutOverlapping` when a run may last longer than a minute. -->
`OnOneRunner`は長いタスクと次の分の実行が重複することを防ぎません。実行が1分を超える可能性がある場合は、`WithoutOverlapping`と組み合わせてください。

<a name="naming-tasks"></a>
<!-- ### Naming tasks -->
### Naming tasks

<!-- Servers recognize a task by its name, its schedule, and the command it runs. A job's task is named after the job's type, so if you schedule one job type several times with different values, give each task its own name with `Name`. Otherwise, the servers can't tell the tasks apart, and only one of them runs: -->
サーバーは名前、スケジュール、実行するコマンドでタスクを識別します。ジョブのタスク名はジョブの型に基づくため、同じ型を異なる値で複数回スケジュールする場合は、`Name`で個別の名前を付けてください。そうしないとサーバーがタスクを区別できず、1つしか実行されません。

```go
s.Job(jobs.SendDigest{Plan: "pro"}).Name("pro-digest").Daily().OnOneRunner()
s.Job(jobs.SendDigest{Plan: "free"}).Name("free-digest").Daily().OnOneRunner()
```

<a name="running-tasks-in-order"></a>
<!-- ## Running tasks in order -->
## Running tasks in order

<!-- Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. Sometimes a later task needs an earlier one's results, such as sending statements only after the accounts are reconciled. Mark the earlier task `Blocking`, and the tasks defined after it wait for it to finish: -->
対象タスクは定義順に開始しますが同時に動作するため、完了順は決まりません。口座の照合後に明細を送る場合など、後続タスクが先行タスクの結果を必要とすることがあります。先行タスクに`Blocking`を指定すると、その後に定義したタスクは完了を待ちます。

```go
s.Command("reports:generate").Hourly()
s.Command("accounts:reconcile").Hourly().Blocking()
s.Command("statements:send").Hourly()
```

<!-- Here, `statements:send` waits for `accounts:reconcile` to finish, but `accounts:reconcile` doesn't wait for `reports:generate`, which started before it. If several steps must always run together, put them in one function or command. -->
ここでは`statements:send`は`accounts:reconcile`の完了を待ちますが、`accounts:reconcile`は先に開始した`reports:generate`を待ちません。複数のステップを常にまとめて実行する必要がある場合は、1つの関数やコマンドに入れてください。

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts `schedule:run` at most once a minute, but a scheduled task may run as often as every second: -->
cronが`schedule:run`を起動できるのは最大で毎分1回ですが、タスク自体は毎秒実行するように設定できます。

```go
s.Command("orders:sync").EveryTenSeconds()
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `EveryTenSeconds().Weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips that repeat. Keep sub-minute tasks short by [scheduling a queued job](#scheduling-queued-jobs) for longer work, and use [`OnOneRunner`](#running-on-one-runner) when several servers run the scheduler. -->
1 分未満の間隔で実行するタスクの実行時刻になると、`schedule:run` はその分の残りの時間も動作し続け、その間にタスクを繰り返し実行します。他の頻度指定メソッドは引き続き実行する分を選択するため、`EveryTenSeconds().Weekdays()` は平日にのみ繰り返し実行されます。前回の実行がまだ続いている間に次の繰り返しの実行時刻になった場合、スケジューラーはその回の実行をスキップします。時間のかかる処理には [scheduling a queued job](#scheduling-queued-jobs) を使用して、1 分未満の間隔で実行するタスクを短く保ち、複数のサーバーでスケジューラーを実行する場合は [`OnOneRunner`](#running-on-one-runner) を使用してください。

<!-- For work that repeats inside each server process (like flushing counts buffered in memory), use a [tick](tasks.md#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
各サーバープロセス内で繰り返す処理（メモリにバッファリングしたカウントのフラッシュなど）には、代わりに [tick](tasks.md#ticks) を使用してください。Tick は `serve` 内で実行され、cron エントリは不要です。

<a name="interrupting-sub-minute-tasks"></a>
<!-- ### Interrupting sub-minute tasks -->
### Interrupting sub-minute tasks

<!-- Because `schedule:run` keeps running for the rest of the minute when a sub-minute task is due, a run that started before you deployed keeps repeating its tasks with your previous build until the minute ends. To stop it sooner, add the `schedule:interrupt` command to your deployment script, after the new binary is in place: -->
1分未満の間隔のタスクがあると`schedule:run`はその分の残りの時間も動作するため、デプロイ前に開始した実行はその分が終わるまで古いビルドでタスクを繰り返します。早く停止するには、デプロイスクリプトに、新しいバイナリの配置後に実行する`schedule:interrupt`コマンドを追加してください。

```shell
./app schedule:interrupt
```

<!-- Each `schedule:run` in progress, on every server, notices the signal within a second. It starts no more repeats, waits for the tasks already running to finish, and exits. The next minute's `schedule:run` uses your new binary. The signal travels through the same cache store as the scheduler's [overlap locks](#preventing-overlap), so that store must be one every process shares, like `database` or `redis`, rather than `memory`. -->
すべてのサーバーで実行中の各 `schedule:run` は、1 秒以内にシグナルを検知します。それ以降は繰り返しの実行を開始せず、すでに実行中のタスクが完了するのを待って終了します。次の分の `schedule:run` は新しいバイナリを使用します。シグナルはスケジューラーの [overlap locks](#preventing-overlap) と同じキャッシュストアを介して伝わるため、そのストアは `memory` ではなく、`database` や `redis` のようにすべてのプロセスで共有されるものである必要があります。

<a name="task-output"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards what a command, program, or shell command prints. To keep the output, use `SendOutputTo`, which replaces a file's contents with the output, or `AppendOutputTo`, which adds the output to the end of a file. A relative path starts at your application's base directory, and the file's directory must already exist: -->
スケジューラーはコマンド、プログラム、シェルコマンドの出力を破棄します。保存するには、ファイルの内容を出力で置き換える`SendOutputTo`、または末尾へ追加する`AppendOutputTo`を使ってください。相対パスはアプリケーションのベースディレクトリが基準で、保存先のディレクトリは事前に存在する必要があります。

```go
s.Command("emails:send").Daily().SendOutputTo("storage/logs/emails.log")

s.Command("emails:send").Daily().AppendOutputTo("storage/logs/emails.log")
```

<!-- A function or a job has no output to capture, so write [log](logging.md) entries from it instead. -->
関数やジョブには取得できる出力がないため、代わりに内部から[log](logging.md)を記録してください。

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- Sometimes you need to know how a task went, for example to alert someone when a nightly import fails. You may run code before a task with `Before`, and after the task with `After`, `OnSuccess`, and `OnFailure`. A task fails when it returns an error, panics, or exits with a status other than 0. If a `Before` hook fails, the task doesn't run. The other hooks receive a `schedule.Result`, which holds the task's `Err`, `ExitCode`, `Duration`, and the path of its `Output` file: -->
夜間のインポートが失敗したときに誰かに通知する場合など、タスクの実行結果を知る必要があることがあります。`Before` を使うとタスクの実行前に、`After`、`OnSuccess`、`OnFailure` を使うとタスクの実行後にコードを実行できます。タスクは、エラーを返すか、パニックを起こすか、0 以外のステータスで終了すると失敗します。`Before` フックが失敗すると、タスクは実行されません。他のフックは `schedule.Result` を受け取ります。これには、タスクの `Err`、`ExitCode`、`Duration` と、`Output` ファイルのパスが含まれます。

```go
s.Command("emails:send").Daily().
	Before(func(ctx context.Context) error {
		slog.InfoContext(ctx, "Sending the emails.")

		return nil
	}).
	OnSuccess(func(ctx context.Context, result schedule.Result) error {
		slog.InfoContext(ctx, "Sent the emails.", "duration", result.Duration)

		return nil
	}).
	OnFailure(func(ctx context.Context, result schedule.Result) error {
		slog.ErrorContext(ctx, "Couldn't send the emails.", "error", result.Err)

		return nil
	})
```

<!-- When a task sends its output to a file with `SendOutputTo` or `AppendOutputTo`, `result.Output` holds the file's path, joined to your application's base directory, so a hook may read the file. For example, this hook copies a report's output to [file storage](filesystem.md), streaming the file rather than reading it into memory: -->
タスクが`SendOutputTo`や`AppendOutputTo`でファイルに出力した場合、`result.Output`にはアプリケーションのベースディレクトリと結合したパスが入るため、フックから読み取れます。たとえば次のフックはレポートの出力を[file storage](filesystem.md)へコピーし、ファイル全体をメモリに読み込まずストリーミングします。

```go
s.Command("reports:generate").Daily().
	SendOutputTo("storage/logs/report.log").
	OnSuccess(func(ctx context.Context, result schedule.Result) error {
		output, err := os.Open(result.Output)
		if err != nil {
			return err
		}
		defer output.Close()

		return storage.Use("s3").WriteStream(ctx, "logs/report.log", output)
	})
```

<!-- To attach the output to an email instead, pass the path to [`mail.AttachFile`](mail.md#attachments). -->
出力をメールに添付するには、パスを[`mail.AttachFile`](mail.md#attachments)に渡してください。

<!-- Inside an `After` hook, which runs whether or not the task succeeded, call `result.Succeeded()` to check whether the task finished cleanly. Like a scheduled function, each hook receives a `ctx` that carries your application, so it may reach your services with `services.From(ctx)`. -->
成功・失敗にかかわらず実行される`After`フック内では、`result.Succeeded()`で正常に完了したかを確認できます。スケジュールした関数と同様に、各フックはアプリケーションを含む`ctx`を受け取るため、`services.From(ctx)`でサービスにアクセスできます。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks handle one task at a time. To handle every task's failures in one place (like reporting them all to your team's chat), listen for the [events](events.md) that the scheduler dispatches from the `schedule` package as tasks run: -->
フックは一度に1つのタスクを処理します。すべてのタスクの失敗を1か所で処理するには（たとえば、すべての失敗をチームのチャットに報告する場合）、タスクの実行に伴ってスケジューラーがディスパッチする、`schedule` パッケージの [events](events.md) をリッスンします。

<!--
| Event | Dispatched when |
| --- | --- |
| `TaskStarting` | A task starts. |
| `TaskFinished` | A task and its hooks finish, whether or not the task succeeded. |
| `TaskSkipped` | A due task doesn't run because of a `When` or `Skip` function, another runner, or an overlap lock. |
| `TaskFailed` | A task, check, lock, or hook fails. |
-->
| イベント | ディスパッチされるタイミング |
| --- | --- |
| `TaskStarting` | タスクが開始したとき。 |
| `TaskFinished` | タスクが成功したかどうかにかかわらず、タスクとそのフックが終了したとき。 |
| `TaskSkipped` | 実行時刻になったタスクが、`When` または `Skip` 関数、別のランナー、あるいは重複実行防止ロックによって実行されないとき。 |
| `TaskFailed` | タスク、チェック、ロック、またはフックが失敗したとき。 |

<!-- Define a [listener](events.md#defining-listeners) in your `listeners` package to alert you when any task fails: -->
いずれかのタスクが失敗したら通知するよう、`listeners`パッケージに[listener](events.md#defining-listeners)を定義してください。

```go
func ReportFailedTask(ctx context.Context, e schedule.TaskFailed) error {
	slog.ErrorContext(ctx, "A scheduled task failed.", "task", e.Result.Task.Name, "error", e.Result.Err)

	return nil
}
```

<!-- To register the listener, add `laravel.Listen(ReportFailedTask)` to `listeners.All`. To learn more about listeners, check out the [events guide](events.md#registering-listeners). -->
リスナーを登録するには、`listeners.All`に`laravel.Listen(ReportFailedTask)`を追加してください。詳しくは[events guide](events.md#registering-listeners)を参照してください。

<!-- While a task runs, Laravel adds the task's name to every line you log with the task's `ctx`, as a `task` field, so you may find a task's lines in your logs without logging its name yourself: -->
タスクの実行中、Laravelはタスクの`ctx`で記録するすべてのログ行に、`task`フィールドとしてタスク名を追加します。自分で名前を記録せずに、ログからそのタスクの行を探せます。

```text
level=INFO msg="Sent the emails." duration=1.204s task=emails:send
```

<!-- To learn more about the fields Laravel adds to log lines, check out the logging guide's section on [commands, jobs, and scheduled tasks](logging.md#command-context). -->
Laravelがログ行に追加するフィールドの詳細は、ロギングガイドの[commands, jobs, and scheduled tasks](logging.md#command-context)を参照してください。

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, like a report it generates every morning. The package schedules them from its `Register` method with `app.Schedule`, and Laravel defines them before the application's own schedule: -->
パッケージには、毎朝生成するレポートなど、独自のタスクを含めることができます。パッケージは `Register` メソッド内で `app.Schedule` を使ってそれらをスケジュールし、Laravel はアプリケーション自体のスケジュールより先にそれらを定義します:

```go
func (Package) Register(app *laravel.Registrar) error {
	app.Commands(&GenerateReport{})
	app.Schedule(func(ctx context.Context, s *schedule.Schedule) {
		s.Command("reports:generate").DailyAt("06:00")
	})

	return nil
}
```

<!-- Here, `GenerateReport` is the package's command. To learn more about writing packages, check out the [package guide](packages.md). -->
ここで`GenerateReport`はパッケージのコマンドです。パッケージの作成については、[package guide](packages.md)を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The scheduler only decides when your tasks run, so your tests don't need to run it. Each task is a command, a job, or a function, and you may test each of those directly with the test client. For each one, write the test you'd write if nothing scheduled it. -->
スケジューラーはタスクの実行時刻だけを決めるため、テストで実行する必要はありません。各タスクはコマンド、ジョブ、関数のいずれかなので、テストクライアントで直接テストできます。スケジュールされていない場合と同じように、それぞれのテストを書いてください。

<!-- A function written inline in `Schedule` can't be called from a test, so give the function you pass to `Call` a name of its own, and schedule it by that name. For example, the nightly cleanup from [Defining schedules](#defining-schedules) might move into a `PruneRecentUsers` function in `commands/schedule.go`: -->
`Schedule`内にインラインで記述した関数はテストから呼べません。そのため、`Call`に渡す関数に名前を付け、その名前で登録してください。たとえば[Defining schedules](#defining-schedules)の夜間クリーンアップは、`commands/schedule.go`の`PruneRecentUsers`関数へ移せます。

```go
package commands

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schedule"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("prune-recent-users", PruneRecentUsers).Daily()
}

func PruneRecentUsers(ctx context.Context) error {
	_, err := db.Table("recent_users").Delete(ctx)

	return err
}
```

<!-- Your test then calls the function with the test client's context, which carries the test's application and database: -->
テストでは、テスト用アプリケーションとデータベースを含むテストクライアントのコンテキストで関数を呼び出します。

```go
package feature_test

import (
	"testing"

	"go.laravel.com/db"

	"app/commands"
	"app/tests"
)

func TestPruningRecentUsersEmptiesTheTable(t *testing.T) {
	client := tests.New(t)

	err := db.Table("recent_users").Insert(client.Context(), db.Values{"name": "Taylor"})
	if err != nil {
		t.Fatal(err)
	}

	if err := commands.PruneRecentUsers(client.Context()); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseCount("recent_users", 0)
}
```

<!-- To test a scheduled command, run its command line with `client.Command`, as the console guide's section on [testing commands](console.md#testing-commands) shows. To test a scheduled job, run one attempt of it with `client.Attempt`, as the queue guide's section on [testing a job](queues.md#testing-a-job) shows: -->
スケジュールしたコマンドは、コンソールガイドの[testing commands](console.md#testing-commands)のように、`client.Command`でコマンドラインを実行してテストします。ジョブはキューガイドの[testing a job](queues.md#testing-a-job)のように、`client.Attempt`で1回の試行を実行してテストしてください。

```go
client.Command("emails:send Taylor --force").AssertSuccessful()
client.Attempt(jobs.SendWeeklyDigest{}).AssertSucceeded()
```

<!-- If your task's work depends on the date, such as a report that covers the previous month, [travel](testing.md#time-travel) to that date before you call the function, command, or job. To check when each task runs, run [`schedule:list`](#listing-tasks), which shows every task's next run time. -->
前月分のレポートなど、タスクの処理が日付に依存する場合は、関数、コマンド、ジョブを呼ぶ前にその日付へ[travel](testing.md#time-travel)してください。各タスクの実行時刻を確認するには、全タスクの次回実行時刻を表示する[`schedule:list`](#listing-tasks)を実行します。
