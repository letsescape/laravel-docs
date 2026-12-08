<!-- # Task scheduling -->
# Task scheduling

<!--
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
- [Running tasks in order](#running-tasks-in-order)
- [Sub-minute tasks](#sub-minute-tasks)
- [Task output](#task-output)
- [Task hooks](#task-hooks)
- [Events](#events)
- [Scheduling from packages](#scheduling-from-packages)
- [Ticks](#ticks)
- [Testing](#testing)

<a name="introduction"></a>
-->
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
- [Running tasks in order](#running-tasks-in-order)
- [Sub-minute tasks](#sub-minute-tasks)
- [Task output](#task-output)
- [Task hooks](#task-hooks)
- [Events](#events)
- [Scheduling from packages](#scheduling-from-packages)
- [Ticks](#ticks)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some work in your application happens on a clock instead of in response to a request, such as sending a weekly digest or deleting stale records every night. In the past, you may have written a cron entry on your server for each of these tasks. That keeps your schedule on the server instead of in source control, and you have to log in to the server whenever you want to see or change it. -->
アプリケーションの処理には、週次ダイジェストの送信や毎晩の古いレコードの削除など、リクエストに応じてではなく、時刻に基づいて実行されるものがあります。以前は、こうしたタスクごとにサーバー上でcronエントリを記述していたかもしれません。その場合、スケジュールはソース管理下ではなくサーバー上に置かれ、確認や変更のたびにサーバーにログインする必要があります。

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravelのスケジューラーでは、アプリケーションのコード内で、実行するコマンドのすぐそばにスケジュールを定義できます。スケジュールはコードレビューを経て、アプリケーションの他の部分とともにデプロイされます。サーバーに必要なcronエントリは、毎分スケジューラーを実行する1つだけです。

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- New applications define their schedule in the `Schedule` function in `commands/schedule.go`, which `bootstrap/app.go` passes to the application as `Options.Schedule`. The function receives the schedule and a context that carries the application, so it may read your configuration with `config.From(ctx)`. When a task runs, its function receives a `ctx` of its own, and reaches the database, the queue, and the rest of your application through that context. For example, this schedule clears a table every day at midnight: -->
新しいアプリケーションでは、`commands/schedule.go`内の`Schedule`関数でスケジュールを定義し、`bootstrap/app.go`がこの関数を`Options.Schedule`としてアプリケーションに渡します。この関数は、スケジュールと、アプリケーションを保持するコンテキストを受け取るため、`config.From(ctx)`で設定を読み取ることができます。タスクの実行時には、その関数が専用の`ctx`を受け取り、そのコンテキストを通じてデータベース、キュー、アプリケーションの他の部分にアクセスします。たとえば、次のスケジュールは毎日午前0時にテーブルを空にします:

```go
package commands

import (
	"context"

	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/schedule"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("prune-recent-users", func(ctx context.Context) error {
		_, err := db.Table("recent_users").Delete(ctx)

		return err
	}).Daily()
}
```

<!-- `Call` takes a name for the task and the function to run. The name identifies the task in `schedule:list`, in the log, and in the scheduler's locks. If the function returns an error or panics, the task fails. -->
`Call`は、タスクの名前と実行する関数を受け取ります。この名前は、`schedule:list`、ログ、スケジューラーのロックでタスクを識別するために使われます。関数がエラーを返すかパニックを起こすと、タスクは失敗します。

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- In addition to functions, you may schedule your own [console commands](console.md#writing-commands) and other programs. `Command` runs one of your commands in a new process of your application. Write the command line as you'd type it after `go run .`. The scheduler splits the line into words the way a shell does, but it doesn't start a shell, so `$HOME` and `*` reach the command exactly as written: -->
関数に加えて、独自の[console commands](console.md#writing-commands)や他のプログラムもスケジュールできます。`Command`は、アプリケーションの新しいプロセスでコマンドの1つを実行します。コマンドラインは、`go run .`の後に入力するときと同じように記述してください。スケジューラーはシェルと同じ方法で行を単語に分割しますが、シェルは起動しないため、`$HOME`と`*`は記述どおりにコマンドに渡されます:

```go
s.Command("emails:send Taylor --force").DailyAt("08:00")
```

<!-- When your code computes an argument, such as a value from configuration, pass the value after the command line instead. The scheduler adds each of those arguments exactly as given, so spaces, quotes, and `$` need no escaping. To run another program, use `Exec`, which takes the program's name followed by its arguments: -->
設定から取得した値など、コードで引数を算出する場合は、その値をコマンドラインの後に渡してください。スケジューラーはこれらの引数をそれぞれ渡されたとおりに追加するため、スペース、引用符、`$`をエスケープする必要はありません。別のプログラムを実行するには、プログラム名とそれに続く引数を受け取る`Exec`を使用してください:

```go
s.Command("backup:run --disk", config.From(ctx).Filesystems.Default).Daily()
s.Exec("node", "scripts/report.js").Hourly()
```

<!-- If a command line needs a shell's pipes or redirects, use `Shell`: -->
コマンドラインでシェルのパイプやリダイレクトが必要な場合は、`Shell`を使用してください:

```go
s.Shell("node scripts/report.js | gzip > storage/report.gz").Daily()
```

<!-- Pass `Shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`Shell` には自分で書いたコマンドラインのみを渡し、ユーザー入力は決して渡さないでください。すべてのプロセスはアプリケーションのベースディレクトリで実行されるため、相対パスはそこを起点とします。

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A scheduled function runs inside the `schedule:run` process, so a deploy or a crash can stop the function partway through. For work that takes more than a few seconds, schedule a [queued job](queues.md) with `Job`. When the task is due, the scheduler pushes the job onto your queue, and a worker runs it: -->
スケジュールされた関数は `schedule:run` プロセス内で実行されるため、デプロイやクラッシュによって途中で停止する可能性があります。数秒以上かかる処理には、`Job` を使って [queued job](queues.md) をスケジュールしてください。タスクの実行時刻になると、スケジューラがジョブをキューに追加し、ワーカーが実行します。

```go
s.Job(jobs.SendWeeklyDigest{}).WeeklyOn(time.Monday, "08:00")
```

<!-- List the job's type in `jobs.All`, as you would for any job you dispatch. -->
ディスパッチする他のジョブと同様に、ジョブの型を `jobs.All` に列挙してください。

<a name="running-the-scheduler"></a>
<!-- ## Running the scheduler -->
## Running the scheduler

<!-- The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your built binary: -->
`schedule:run` コマンドは、現在の分に実行予定のすべてのタスクを開始します。サーバー上で、ビルド済みのバイナリを使ってこのコマンドを毎分実行する cron エントリを1つ追加してください。

```cron
* * * * * cd /path/to/your-app && ./app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. If a task fails, the scheduler logs the error, still runs the other tasks, and then exits with status 1. The scheduler doesn't catch up on minutes it missed, such as while the server was down. -->
実行時刻になったタスクは同時に実行され、`schedule:run` はすべてのタスクが完了するまで待ってから終了します。タスクが失敗すると、スケジューラはエラーをログに記録し、他のタスクも実行したうえで、ステータス 1 で終了します。サーバーの停止中など、実行できなかった分のタスクをスケジューラが後から実行することはありません。

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Instead, run `schedule:work`, which runs the due tasks at the start of every minute and shows their output until you stop it: -->
通常、ローカルマシンに cron エントリを追加することはありません。代わりに `schedule:work` を実行してください。このコマンドは毎分の開始時に実行予定のタスクを実行し、停止するまでその出力を表示します。

```shell
go run . schedule:work
```

<!-- In new applications, `npm run dev` already runs `schedule:work` alongside your server and queue worker, and restarts the scheduler when your code changes. -->
新しいアプリケーションでは、`npm run dev` がすでにサーバーやキューワーカーとともに `schedule:work` を実行し、コードが変更されるとスケジューラを再起動します。

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time, run `schedule:list`. Add `-v` to include each task's full command line, or `--json` for output that other tools can read: -->
すべてのタスクのスケジュールと次回の実行時刻を確認するには、`schedule:list` を実行してください。各タスクの完全なコマンドラインを含めるには `-v` を、他のツールで読み取れる形式で出力するには `--json` を追加してください。

```shell
go run . schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- A task runs every minute unless you give it another frequency. You may choose any of these frequency methods: -->
別の実行頻度を指定しない限り、タスクは毎分実行されます。以下の実行頻度メソッドのいずれかを選択できます。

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
| `Cron("*/5 8-17 * * MON-FRI")` | 5つのフィールドからなるカスタムcron式 |
| `EverySecond()`、`EveryFiveSeconds()`、`EveryThirtySeconds()` など | [sub-minute tasks](#sub-minute-tasks) の説明に従い、毎分複数回 |
| `EveryMinute()` | 毎分 |
| `EveryTwoMinutes()`、`EveryFiveMinutes()`、`EveryFifteenMinutes()` など | 数分ごと |
| `Hourly()`, `HourlyAt(17)` | 毎時0分または指定した分 |
| `EveryTwoHours()`、`EverySixHours()`など | 午前0時を起点として数時間ごと |
| `Daily()`, `DailyAt("13:00")` | 毎日、午前0時または指定した時刻 |
| `TwiceDaily(1, 13)`, `TwiceDailyAt(1, 13, 15)` | 毎日、指定された2つの時刻の0分または指定された分に実行 |
| `Weekly()`, `WeeklyOn(time.Monday, "08:00")` | 日曜日の午前0時、または指定された曜日と時刻 |
| `Monthly()`, `MonthlyOn(4, "15:00")` | 最初の日の午前0時、または指定された日時 |
| `DaysOfMonth(1, 10, 20)` | 毎月の指定日の午前0時 |
| `TwiceMonthly(1, 16, "13:00")` | 毎月2日間、指定された時刻に |
| `LastDayOfMonth("15:00")` | 月の最終日の指定時刻 |
| `Quarterly()`, `QuarterlyOn(4, "14:00")` | 1月、4月、7月、10月の1日の午前0時、またはそれらの月の指定された日時 |
| `Yearly()`, `YearlyOn(time.June, 1, "17:00")` | 1月1日の午前0時、または指定した月、日、時刻 |

<!-- You may narrow a frequency to certain days of the week with `Weekdays`, `Weekends`, or `Mondays` through `Sundays`. `Days(time.Sunday, time.Wednesday)` picks the days you name, and `At("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`Weekdays`、`Weekends`、または`Mondays`から`Sundays`までを使うと、実行頻度を特定の曜日に絞り込めます。`Days(time.Sunday, time.Wednesday)`は指定した曜日を選択し、`At("13:00")`は時刻を設定します。このタスクは毎週月曜日の13:00に実行されます:

```go
s.Command("reports:generate").Weekly().Mondays().At("13:00")
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- Sometimes a task should run only at certain times, such as sending emails during business hours. `Between` runs a task only within a window of time, and `UnlessBetween` skips the task within one. Both methods include the end times, and the window may cross midnight, such as `23:00` to `04:00`: -->
営業時間内にメールを送信する場合など、特定の時間帯にのみタスクを実行したいことがあります。`Between`は指定した時間帯にのみタスクを実行し、`UnlessBetween`は指定した時間帯にタスクをスキップします。どちらのメソッドも終了時刻を含み、`23:00`から`04:00`のように、時間帯が日付をまたぐこともできます:

```go
s.Command("emails:send").Hourly().Between("08:00", "17:00")
```

<!-- `Environments` runs a task only in the given [environments](configuration.md), as `APP_ENV` sets them: -->
`Environments`は、`APP_ENV`で設定された指定の[environments](configuration.md)でのみタスクを実行します:

```go
s.Command("emails:send").Daily().Environments("staging", "production")
```

<!-- `When` runs a task only when a function of yours returns `true`, and `Skip` skips the task when its function returns `true`. If you add several `When` functions, the task runs only when every one of them returns `true`. A function that returns an error fails the task. For example, this task skips Christmas Day: -->
`When`は独自の関数が`true`を返した場合にのみタスクを実行し、`Skip`はその関数が`true`を返した場合にタスクをスキップします。複数の`When`関数を追加すると、すべての関数が`true`を返した場合にのみタスクが実行されます。関数がエラーを返すと、タスクは失敗します。たとえば、このタスクはクリスマス当日には実行をスキップします:

```go
s.Command("emails:send").Daily().Skip(func(ctx context.Context) (bool, error) {
	_, month, day := date.Now(ctx).Date()

	return month == time.December && day == 25, nil
})
```

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- The scheduler reads every time in UTC unless you give a task a time zone. For example, a report that should go out at 8:00 in Chicago all year is due at 13:00 UTC in summer and 14:00 UTC in winter. `Timezone` reads the task's times in Chicago, so the task follows daylight saving time: -->
タスクにタイムゾーンを指定しない限り、スケジューラはすべての時刻をUTCとして解釈します。たとえば、シカゴで年間を通じて8:00に送信するレポートは、夏にはUTCの13:00、冬にはUTCの14:00が実行時刻になります。`Timezone`はタスクの時刻をシカゴの時刻として解釈するため、タスクは夏時間に従います:

```go
s.Command("reports:send").Timezone("America/Chicago").DailyAt("08:00")
```

<!-- On the days the clocks change, a task scheduled in the hour the clocks skip doesn't run, and a task scheduled in the hour they repeat runs twice. Keep tasks that must run exactly once a day out of the small hours, or schedule them in UTC. -->
時計を切り替える日には、時計が飛ばす時間帯にスケジュールされたタスクは実行されず、時計が繰り返す時間帯にスケジュールされたタスクは2回実行されます。1日に必ず1回だけ実行する必要があるタスクは、深夜から早朝の時間帯を避けるか、UTCでスケジュールしてください。

<a name="preventing-overlap"></a>
<!-- ## Preventing overlap -->
## Preventing overlap

<!-- By default, a task starts even if its previous run is still going. To skip a run while an earlier one is still in progress, use `WithoutOverlapping`: -->
デフォルトでは、前回の実行がまだ続いていてもタスクは開始されます。前の実行が進行中の場合に実行をスキップするには、`WithoutOverlapping`を使います:

```go
s.Command("emails:send").EveryMinute().WithoutOverlapping()
```

<!-- `WithoutOverlapping` holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, such as the [`database` store](cache.md#the-database-store) with its lock table. The `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. If you use a lock with the `memory` store, `schedule:list` warns you. -->
`WithoutOverlapping`は、タスクの実行中、[cache](cache.md)内にロックを保持します。各`schedule:run`は独立したプロセスなので、ロックには、ロックテーブルを備えた[`database` store](cache.md#the-database-store)など、すべてのプロセスが共有するストアが必要です。`memory`ストアはロックを1つのプロセス内に保持するため、次の分の`schedule:run`からはそのロックを参照できません。`memory`ストアでロックを使用すると、`schedule:list`が警告します。

<!-- If your default cache store isn't one that every process shares, you may keep the scheduler's locks in another store with `UseCache`. Pass it a store from [`cache.Named`](cache.md#using-several-stores), and every task's locks go there: -->
デフォルトのキャッシュストアがすべてのプロセスで共有されていない場合は、`UseCache` を使ってスケジューラのロックを別のストアに保存できます。[`cache.Named`](cache.md#using-several-stores) から取得したストアを渡すと、すべてのタスクのロックがそこに保存されます。

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.UseCache(cache.Named(ctx, "database"))

	s.Command("emails:send").EveryMinute().WithoutOverlapping()
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `WithoutOverlappingFor` with a length longer than the task's longest run: -->
クラッシュによってロックが残った場合に備え、ロックは 24 時間後に期限切れになります。より短い時間を指定するには、`WithoutOverlappingFor` を使い、タスクの最長実行時間よりも長い時間を指定します。

```go
s.Call("prune-recent-users", pruneRecentUsers).EveryMinute().WithoutOverlappingFor(10 * time.Minute)
```

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
クラッシュによってタスクのロックが残った場合、`schedule:clear-cache` コマンドですべてのタスクの重複実行防止ロックを解除できます。実行中のタスクのロックも解除されるため、クラッシュからの復旧時にのみ実行してください。

```shell
go run . schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. For example, if three servers run the scheduler, your Friday evening report is generated three times. `OnOneRunner` lets only one server run the task each minute: -->
複数のサーバーで `schedule:run` を実行すると、各サーバーがすべてのタスクを実行します。たとえば、3 台のサーバーでスケジューラを実行すると、金曜日の夕方のレポートが 3 回生成されます。`OnOneRunner` を使うと、各分にタスクを実行するサーバーを 1 台だけにできます。

```go
s.Command("reports:generate").Fridays().At("17:00").OnOneRunner()
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the other servers skip the task. Every server must share the same cache store, so set the store up as [preventing overlap](#preventing-overlap) describes. -->
最初にタスクに到達したサーバーが、その分のロックをキャッシュ内で取得し、ほかのサーバーはタスクをスキップします。すべてのサーバーが同じキャッシュストアを共有する必要があるため、[preventing overlap](#preventing-overlap) の説明に従ってストアを設定してください。

<!-- Servers recognize a task by its name, its schedule, and the command it runs. If you schedule one function or job type several times with different values, give each task its own name. For a job, set the name with `Name`: -->
サーバーは、タスクの名前、スケジュール、実行するコマンドによってタスクを識別します。1 つの関数やジョブの型を異なる値で複数回スケジュールする場合は、各タスクに固有の名前を付けてください。ジョブの場合は、`Name` で名前を設定します。

```go
s.Job(jobs.SendDigest{Plan: "pro"}).Name("pro-digest").Daily().OnOneRunner()
s.Job(jobs.SendDigest{Plan: "free"}).Name("free-digest").Daily().OnOneRunner()
```

<!-- `OnOneRunner` doesn't stop a long task from overlapping the next minute's run, so combine it with `WithoutOverlapping` when a run may last longer than a minute. -->
`OnOneRunner` は、長時間かかるタスクが次の分の実行と重複するのを防ぎません。そのため、実行に 1 分以上かかる可能性がある場合は、`WithoutOverlapping` と組み合わせてください。

<a name="running-tasks-in-order"></a>
<!-- ## Running tasks in order -->
## Running tasks in order

<!-- Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. Sometimes a later task needs an earlier one's results, such as sending statements only after the accounts are reconciled. Mark the earlier task `Sequential`, and the tasks defined after it wait for it to finish: -->
実行時刻になったタスクは定義した順に開始されますが、同時に実行されるため、完了する順序は一定ではありません。口座の照合が完了してから明細を送信する場合など、後のタスクが前のタスクの結果を必要とすることがあります。前のタスクに `Sequential` を指定すると、その後に定義されたタスクは、そのタスクの完了を待ちます。

```go
s.Command("reports:generate").Hourly()
s.Command("accounts:reconcile").Hourly().Sequential()
s.Command("statements:send").Hourly()
```

<!-- Here, `statements:send` waits for `accounts:reconcile` to finish, but `accounts:reconcile` doesn't wait for `reports:generate`, which started before it. If several steps must always run together, put them in one function or command. -->
ここでは、`statements:send` は `accounts:reconcile` が完了するまで待機しますが、`accounts:reconcile` は先に開始された `reports:generate` を待機しません。複数のステップを常にまとめて実行する必要がある場合は、1つの関数またはコマンドにまとめてください。

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts `schedule:run` at most once a minute, but a scheduled task may run as often as every second: -->
Cron が `schedule:run` を起動するのは最大で1分に1回ですが、スケジュールされたタスクは最短で1秒ごとに実行できます。

```go
s.Command("orders:sync").EveryTenSeconds()
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `EveryTenSeconds().Weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips that repeat. Keep sub-minute tasks short by [scheduling a queued job](#scheduling-queued-jobs) for longer work, and use [`OnOneRunner`](#running-on-one-runner) when several servers run the scheduler. -->
1分未満の間隔で実行するタスクの実行時刻になると、`schedule:run` はその分が終わるまで動作を続け、その間にタスクを繰り返し実行します。他の実行頻度メソッドは引き続き実行する分を選択するため、`EveryTenSeconds().Weekdays()` は平日にのみ繰り返し実行されます。前回の実行がまだ続いている間に次の実行時刻になった場合、スケジューラーはその回の実行をスキップします。時間のかかる処理には [scheduling a queued job](#scheduling-queued-jobs) を使用して、1分未満の間隔で実行するタスクを短時間で終わらせてください。また、複数のサーバーでスケジューラーを実行する場合は [`OnOneRunner`](#running-on-one-runner) を使用してください。

<!-- Because `schedule:run` keeps running, a process that started before a deploy runs your old code until its minute ends. To stop the process sooner, send it `SIGTERM` from your deploy script. The process then stops starting repeats and waits for the runs in progress to finish. -->
`schedule:run` は動作を続けるため、デプロイ前に開始されたプロセスは、その分が終わるまで古いコードを実行します。プロセスをより早く停止するには、デプロイスクリプトからそのプロセスに `SIGTERM` を送信してください。すると、プロセスは繰り返し実行の開始をやめ、進行中の実行が完了するまで待機します。

<!-- For work that repeats inside each server process, such as flushing counts buffered in memory, use a [tick](#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
メモリにバッファリングされたカウントのフラッシュなど、各サーバープロセス内で繰り返す処理には、代わりに [tick](#ticks) を使用してください。Tick は `serve` 内で実行され、cron エントリは不要です。

<a name="task-output"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards what a command, program, or shell command prints. To keep the output, use `SendOutputTo`, which replaces a file's contents with the output, or `AppendOutputTo`, which adds the output to the end of a file. A relative path starts at your application's base directory, and the file's directory must already exist: -->
スケジューラーは、コマンド、プログラム、またはシェルコマンドが出力した内容を破棄します。出力を保存するには、ファイルの内容を出力で置き換える `SendOutputTo`、またはファイルの末尾に出力を追加する `AppendOutputTo` を使用してください。相対パスはアプリケーションのベースディレクトリを起点とし、ファイルのディレクトリはあらかじめ存在している必要があります。

```go
s.Command("emails:send").Daily().SendOutputTo("storage/logs/emails.log")
```

<!-- A function or a job has no output to capture, so write [log](logging.md) entries from it instead. -->
関数やジョブにはキャプチャする出力がないため、代わりにその中から [log](logging.md) エントリを書き込んでください。

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- Sometimes you need to know how a task went, such as alerting someone when a nightly import fails. You may run code before a task with `Before`, and after the task with `After`, `OnSuccess`, and `OnFailure`. A task fails when it returns an error, panics, or exits with a status other than 0. If a `Before` hook fails, the task doesn't run. The other hooks receive a `schedule.Result`, which holds the task's `Err`, `ExitCode`, `Duration`, and the path of its `Output` file: -->
夜間のインポートが失敗したときに誰かに通知するなど、タスクの実行結果を知る必要がある場合があります。`Before` を使用するとタスクの前に、`After`、`OnSuccess`、`OnFailure` を使用するとタスクの後にコードを実行できます。タスクがエラーを返す、パニックを起こす、または 0 以外のステータスで終了すると、そのタスクは失敗となります。`Before` フックが失敗すると、タスクは実行されません。他のフックは `schedule.Result` を受け取ります。これには、タスクの `Err`、`ExitCode`、`Duration`、および `Output` ファイルのパスが格納されています。

```go
s.Command("emails:send").Daily().
	OnSuccess(func(ctx context.Context, result schedule.Result) error {
		slog.InfoContext(ctx, "Sent the emails.", "duration", result.Duration)

		return nil
	}).
	OnFailure(func(ctx context.Context, result schedule.Result) error {
		return notification.Send(ctx, notifications.TaskFailed{Task: result.Task.Name}, admin)
	})
```

<!-- Here, `notifications.TaskFailed` and `admin` stand for a notification and a notifiable of your own. Hooks run in the order you add them, and a hook that fails doesn't stop the hooks after it. -->
ここでは、`notifications.TaskFailed` と `admin` は、それぞれ独自の通知と通知先を表します。フックは追加した順に実行され、あるフックが失敗しても、それ以降のフックは停止しません。

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks handle one task at a time. To handle every task's failures in one place, such as reporting them all to your team's chat, listen for the [events](events.md) that the scheduler dispatches from the `schedule` package as tasks run: -->
フックは一度に1つのタスクを処理します。すべてのタスクの失敗をチームのチャットにまとめて報告するなど、1か所で処理するには、タスクの実行時にスケジューラがディスパッチする、`schedule` パッケージの [events](events.md) をリッスンします。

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
| `TaskSkipped` | `When` 関数または `Skip` 関数、別のランナー、または重複実行ロックが原因で、実行時刻になったタスクが実行されないとき。 |
| `TaskFailed` | タスク、チェック、ロック、またはフックが失敗したとき。 |

```go
func ReportFailedTask(ctx context.Context, e schedule.TaskFailed) error {
	slog.ErrorContext(ctx, "A scheduled task failed.", "task", e.Result.Task.Name, "error", e.Result.Err)

	return nil
}
```

<!-- To register the listener, add `laravel.Listen(ReportFailedTask)` to `listeners.All`. To learn more about listeners, check out the [events guide](events.md). -->
リスナーを登録するには、`listeners.All` に `laravel.Listen(ReportFailedTask)` を追加します。リスナーについて詳しくは、[events guide](events.md) を参照してください。

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, such as a report it generates every morning. The package schedules them from its `Register` method with `app.Schedule`, and Laravel defines them before the application's own schedule: -->
パッケージには、毎朝生成するレポートなど、独自のタスクを含めることができます。パッケージは `Register` メソッドから `app.Schedule` を使ってそれらをスケジュールし、Laravel はアプリケーション独自のスケジュールより先にそれらを定義します。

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
ここで、`GenerateReport` はパッケージのコマンドです。パッケージの作成について詳しくは、[package guide](packages.md) を参照してください。

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts you buffer so that you don't write to the database on every request. A tick runs a function at an interval inside each server process, so you may flush that state on a timetable. List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
リクエストのたびにデータベースへ書き込まないようにバッファリングする閲覧数など、一部の状態は各サーバーのメモリ内に保持されます。ティックは各サーバープロセス内で一定の間隔で関数を実行するため、その状態を定期的にフラッシュできます。`bootstrap/app.go` の `Options.Ticks` にティックを列挙します。

```go
Ticks: []laravel.Tick{
	{Name: "flush-view-counts", Every: 10 * time.Second, Run: counts.Flush, RunOnShutdown: true},
},
```

<!-- `counts.Flush` stands for a function of your own, `func(ctx context.Context) error`. Laravel logs a tick's errors and panics, and the next tick runs as usual. A package adds ticks with `app.Ticks` in its `Register` method. -->
`counts.Flush` は、独自に作成する関数 `func(ctx context.Context) error` を表します。Laravel はティックのエラーとパニックをログに記録し、次のティックは通常どおり実行されます。パッケージは `Register` メソッド内で `app.Ticks` を使ってティックを追加します。

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may adjust a tick with these fields: -->
間隔は前のティックが終了した時点から計測されるため、ティックの実行が重なることはありません。次のフィールドでティックを調整できます。

<!--
| Field | Effect |
| --- | --- |
| `Name` | Names the tick in its log lines. Every tick needs a name of its own |
| `Immediately` | Runs the first tick as soon as the server starts, rather than one interval later |
| `Jitter` | Waits up to this much longer or shorter than the interval, at random, so servers started together don't tick at once |
| `RunOnShutdown` | Runs the tick once more when the server stops, after the requests and [background work](context.md#background-work) in progress finish, so what they buffered isn't lost |
-->
| フィールド | 効果 |
| --- | --- |
| `Name` | ログ行に表示される tick の名前を指定します。各 tick には固有の名前が必要です |
| `Immediately` | 1 間隔分待ってからではなく、サーバーの起動直後に最初の tick を実行します |
| `Jitter` | 同時に起動したサーバーが一斉にティックを実行しないように、間隔をランダムに最大でこの値だけ長く、または短くして待機します |
| `RunOnShutdown` | サーバーの停止時に、処理中のリクエストと[background work](context.md#background-work)が完了した後、tick をもう一度実行し、それらがバッファーに蓄えた内容が失われないようにします |

<!-- Only `serve` runs ticks. Other commands, the scheduler, and tests don't, so to run a tick in a test, call the client's `Tick` with the tick's name. `Tick` returns the tick's error, and with [`RefreshDatabase`](testing.md#refreshing-the-database), the tick's queries run in the client's transaction: -->
tickを実行するのは`serve`だけです。他のコマンド、スケジューラ、テストでは実行されないため、テストでtickを実行するには、tickの名前を指定してクライアントの`Tick`を呼び出します。`Tick`はtickのエラーを返し、[`RefreshDatabase`](testing.md#refreshing-the-database)を使用すると、tickのクエリはクライアントのトランザクション内で実行されます:

```go
func TestFlushingSavesViewCounts(t *testing.T) {
	client := tests.New(t)

	if err := client.Tick("flush-view-counts"); err != nil {
		t.Fatal(err)
	}

	// Assert on what the tick saved...
}
```

<!--
> [!NOTE]
> Every server process runs every tick. For work that should run once across all your servers, or at a time of day, schedule a task instead.
-->
> [!NOTE]
> すべてのサーバープロセスがすべてのtickを実行します。すべてのサーバーを通じて一度だけ実行する処理や、特定の時刻に実行する処理には、代わりにタスクをスケジュールしてください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most scheduled work is a command, a job, or a function, and you may test each of those directly, as the console guide's section on [testing commands](console.md#testing-commands) shows. When the timing matters too, such as a cleanup that must run at midnight, [travel](testing.md#time-travel) to the minute the task should run, then run `schedule:run` with the test client. The scheduler runs the tasks that are due at your application's time: -->
スケジュールされた処理のほとんどはコマンド、ジョブ、または関数であり、コンソールガイドの[testing commands](console.md#testing-commands)のセクションで示されているように、それぞれを直接テストできます。深夜0時に実行する必要があるクリーンアップなど、実行タイミングも重要な場合は、[travel](testing.md#time-travel)でタスクを実行する分まで時刻を進めてから、テストクライアントで`schedule:run`を実行します。スケジューラは、アプリケーションの時刻で実行すべきタスクを実行します:

```go
package feature_test

import (
	"testing"
	"time"

	"github.com/laravel/go-framework/db"

	"app/tests"
)

func TestRecentUsersArePrunedAtMidnight(t *testing.T) {
	client := tests.New(t)

	if err := db.Table("recent_users").Insert(client.Context(), db.Values{"name": "Taylor"}); err != nil {
		t.Fatal(err)
	}

	client.TravelTo(time.Date(2026, 11, 19, 0, 0, 0, 0, time.UTC))
	client.Command("schedule:run").AssertSuccessful()

	client.AssertDatabaseCount("recent_users", 0)
}
```

<!-- Functions, jobs, and programs run as usual. Scheduled commands run in the test's own process instead of a new one, so they use the test's database. -->
関数、ジョブ、プログラムは通常どおり実行されます。スケジュールされたコマンドは、新しいプロセスではなくテスト自身のプロセスで実行されるため、テストのデータベースを使用します。

<!-- A sub-minute task repeats in real time for the rest of the minute, so a test of an `EveryTenSeconds` task would wait up to a minute. To skip the wait, run that test inside a `testing/synctest` bubble, where `time.Sleep` moves the clock forward at once. The bubble's clock starts at midnight UTC on January 1st, 2000, so instead of calling `TravelTo`, sleep until the minute you want to test, as in `time.Sleep(time.Until(time.Date(2000, 1, 2, 0, 0, 0, 0, time.UTC)))`. -->
1分未満の間隔で実行するタスクは、その分の残りの時間中、実時間で繰り返されるため、`EveryTenSeconds`タスクのテストでは最大1分待つことになります。待ち時間を省くには、`testing/synctest`のバブル内でそのテストを実行します。そこでは`time.Sleep`が時計を即座に進めます。バブルの時計は2000年1月1日のUTC午前0時から始まるため、`TravelTo`を呼び出す代わりに、`time.Sleep(time.Until(time.Date(2000, 1, 2, 0, 0, 0, 0, time.UTC)))`のように、テストしたい分までスリープしてください。
