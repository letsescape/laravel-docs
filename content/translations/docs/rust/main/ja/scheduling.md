<!-- # Task Scheduling -->
# Task Scheduling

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
    - [Naming tasks](#naming-tasks)
- [Running tasks in order](#concurrent-tasks)
- [Sub-minute tasks](#sub-minute-tasks)
- [Task output](#output-and-hooks)
- [Task hooks](#task-hooks)
- [Events](#lifecycle-events)
- [Scheduling from packages](#scheduling-from-packages)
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
    - [Naming tasks](#naming-tasks)
- [Running tasks in order](#concurrent-tasks)
- [Sub-minute tasks](#sub-minute-tasks)
- [Task output](#output-and-hooks)
- [Task hooks](#task-hooks)
- [Events](#lifecycle-events)
- [Scheduling from packages](#scheduling-from-packages)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Some work in your application happens on a clock instead of in response to a request, such as sending a weekly digest or deleting stale records every night. In the past, you may have written a cron entry on your server for each of these tasks. Then your schedule lives on the server instead of in source control, and you have to log in to the server to see or change it. -->
アプリケーションの処理には、週次ダイジェストの送信や毎晩の古いレコードの削除など、リクエストへの応答ではなく、時刻に従って実行されるものがあります。以前は、こうしたタスクごとにサーバー上で cron エントリを記述していたかもしれません。その場合、スケジュールはソース管理下ではなくサーバー上に存在するため、確認や変更のたびにサーバーにログインする必要があります。

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravel のスケジューラーを使うと、アプリケーションのコード内で、実行するコマンドのすぐそばにスケジュールを定義できます。スケジュールはコードレビューを受け、アプリケーションの他の部分と一緒にデプロイされます。サーバーには、スケジューラーを毎分実行する cron エントリが 1 つあれば十分です。

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- The skeleton defines its schedule in the `schedule` function in `src/console/mod.rs`. Laravel finds the `#[schedule::tasks]` function in your application on its own, so you don't register it anywhere. To get started, this schedule calls an async function every day at midnight to clear a table: -->
スケルトンでは、`src/console/mod.rs` 内の `schedule` 関数でスケジュールを定義しています。Laravel はアプリケーション内の `#[schedule::tasks]` 関数を自動的に検出するため、どこかに登録する必要はありません。まず、このスケジュールでは毎日午前 0 時に非同期関数を呼び出し、テーブルを空にします。

```rust
use laravel::db;
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.call(prune_recent_users).daily();
}

async fn prune_recent_users() -> laravel::Result<()> {
    db::table("recent_users").delete().await?;

    Ok(())
}
```

<!-- A callback may be an async function or closure that returns `()` or `laravel::Result<()>`. It may also take services as `Inject<T>` and [config sections](configuration.md#your-own-config-sections) as `Section<T>`, which the scheduler resolves each time the task runs. Each run gets a fresh [application context](context.md), so configuration, services, and error reporting work as they do in a handler. When the schedule itself depends on configuration, the `schedule` function may take the application's `&Config` as a second argument, as the next section shows. -->
コールバックには、`()` または `laravel::Result<()>` を返す非同期関数やクロージャを指定できます。また、サービスを `Inject<T>` として、[config sections](configuration.md#your-own-config-sections) を `Section<T>` として受け取ることもでき、スケジューラーはタスクを実行するたびにこれらを解決します。実行ごとに新しい [application context](context.md) が提供されるため、設定、サービス、エラーレポートはハンドラー内と同じように機能します。スケジュール自体が設定に依存する場合は、次のセクションで示すように、`schedule` 関数の第 2 引数としてアプリケーションの `&Config` を受け取ることができます。

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- Besides callbacks, you may schedule your own [console commands](console.md#writing-commands) and other programs. `command` runs one of your commands in a new process of your application. Write the command line as you'd type it in a terminal. The scheduler splits it into words the way a shell does, but it doesn't run a shell, so `$HOME` and `*` stay as written: -->
コールバックに加えて、独自の [console commands](console.md#writing-commands) や他のプログラムもスケジュールできます。`command` は、アプリケーションの新しいプロセスでコマンドの 1 つを実行します。コマンドラインは、ターミナルに入力するときと同じように記述してください。スケジューラーはシェルと同じ方法でコマンドラインを単語に分割しますが、シェルは実行しないため、`$HOME` と `*` は記述されたままになります。

```rust
schedule.command("emails:send Taylor --force").daily_at("08:00");
```

<!-- When your code computes an argument, such as a value from configuration, pass it with `args` instead. `args` adds its values after the command line's own arguments, exactly as given, so spaces, quotes, and `$` need no escaping. `exec` runs another program and takes its arguments the same way: -->
設定の値など、コードで引数を算出する場合は、代わりに `args` で渡してください。`args` は、コマンドライン自体の引数の後に、渡された値をそのまま追加するため、スペース、引用符、`$` をエスケープする必要はありません。`exec` は別のプログラムを実行し、同じ方法で引数を受け取ります。

```rust
use laravel::config::Config;
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule, config: &Config) {
    schedule.command("backup:run --disk").args([&config.filesystems.default]).daily();
    schedule.exec("node").args(["scripts/report.js"]).hourly();
}
```

<!-- To run a shell command line, with pipes or redirects, use `shell`: -->
パイプやリダイレクトを含むシェルのコマンドラインを実行するには、`shell` を使用します。

```rust
schedule.shell("node scripts/report.js | gzip > storage/report.gz").daily();
```

<!-- Pass `shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`shell`には自分で記述したコマンドラインのみを渡し、ユーザー入力は決して渡さないでください。各プロセスはアプリケーションのベースディレクトリで実行されるため、相対パスはそこを起点とします。

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A callback runs inside the `schedule:run` process, so a deploy or a crash can stop it partway through. For work that takes more than a few seconds, [dispatch a queued job](queues.md#dispatching-jobs) from the callback, and let a queue worker run it: -->
コールバックは`schedule:run`プロセス内で実行されるため、デプロイやクラッシュによって途中で停止する可能性があります。数秒以上かかる処理の場合は、コールバックから[dispatch a queued job](queues.md#dispatching-jobs)し、キューワーカーに実行させてください。

```rust
use laravel::schedule::{self, Schedule};

use crate::jobs::SendWeeklyDigest;

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule
        .call(async || -> laravel::Result<()> {
            SendWeeklyDigest.dispatch().await?;

            Ok(())
        })
        .weekly_on(1, "08:00");
}
```

<a name="running-the-scheduler"></a>
<!-- ## Running the scheduler -->
## Running the scheduler

<!-- The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your deployed application's binary: -->
`schedule:run`コマンドは、現在の分に実行予定のすべてのタスクを開始します。サーバーでは、デプロイ済みのアプリケーションのバイナリを使用して、このコマンドを毎分実行するcronエントリを1つ追加してください。

```cron
* * * * * cd /path/to/your-app && ./your-app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. When a task fails, the scheduler reports the error to your [exception handler](errors.md#reporting-errors) and still runs the other tasks. The scheduler doesn't catch up on minutes it missed, such as while the server was down. -->
実行予定のタスクは同時に実行され、`schedule:run`はすべてのタスクの完了を待ってから終了します。タスクが失敗すると、スケジューラーは[exception handler](errors.md#reporting-errors)にエラーを報告し、ほかのタスクも引き続き実行します。サーバーの停止中など、実行を逃した分のタスクをスケジューラーが後から実行することはありません。

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Run `schedule:work` instead. It runs `schedule:run` at the start of every minute and shows its output until you stop it: -->
通常、ローカルマシンにはcronエントリを追加しません。代わりに`schedule:work`を実行してください。毎分の開始時に`schedule:run`を実行し、停止するまでその出力を表示します。

```shell
cargo run -- schedule:work
```

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time in UTC, run `schedule:list`. Add `-v` to include each process's full command line, or `--json` for output that other tools can read: -->
すべてのタスクのスケジュールと次回実行時刻（UTC）を確認するには、`schedule:list`を実行してください。各プロセスの完全なコマンドラインを含めるには`-v`を、ほかのツールで読み取れる形式で出力するには`--json`を追加してください。

```shell
cargo run -- schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- A task runs every minute unless you give it another frequency. You may choose any of these: -->
別の頻度を指定しない限り、タスクは毎分実行されます。以下のいずれかを選択できます。

<!--
| Method | Schedule |
| --- | --- |
| `cron("*/5 8-17 * * MON-FRI")` | A custom five-field cron expression |
| `every_second()`, `every_five_seconds()`, `every_thirty_seconds()`, and others | Several times within each minute, as [sub-minute tasks](#sub-minute-tasks) describes |
| `every_minute()` | Every minute |
| `every_two_minutes()`, `every_five_minutes()`, `every_fifteen_minutes()`, and others | Every few minutes |
| `hourly()`, `hourly_at(17)` | Every hour, at minute zero or the given minute |
| `every_two_hours()`, `every_six_hours()`, and others | Every few hours, counting from midnight |
| `daily()`, `daily_at("13:00")` | Every day, at midnight or the given time |
| `twice_daily(1, 13)`, `twice_daily_at(1, 13, 15)` | Every day at the two given hours, at minute zero or the given minute |
| `weekly()`, `weekly_on(1, "08:00")` | Sunday at midnight, or the given weekday and time |
| `monthly()`, `monthly_on(4, "15:00")` | The first day at midnight, or the given day and time |
| `days_of_month([1, 10, 20])` | The given days of the month, at midnight |
| `twice_monthly(1, 16, "13:00")` | Two days of the month, at the given time |
| `last_day_of_month("15:00")` | The month's last day, at the given time |
| `quarterly()`, `quarterly_on(4, "14:00")` | The first day of January, April, July, and October at midnight, or the given day and time of those months |
| `yearly()`, `yearly_on(6, 1, "17:00")` | January 1st at midnight, or the given month, day, and time |
-->
| メソッド | スケジュール |
| --- | --- |
| `cron("*/5 8-17 * * MON-FRI")` | カスタムの5フィールドcron式 |
| `every_second()`、`every_five_seconds()`、`every_thirty_seconds()` など | [sub-minute tasks](#sub-minute-tasks) の説明に従い、毎分数回 |
| `every_minute()` | 毎分 |
| `every_two_minutes()`、`every_five_minutes()`、`every_fifteen_minutes()` など | 数分ごと |
| `hourly()`, `hourly_at(17)` | 毎時0分または指定した分 |
| `every_two_hours()`、`every_six_hours()`など | 午前0時を起点に数時間ごと |
| `daily()`, `daily_at("13:00")` | 毎日、午前0時または指定した時刻 |
| `twice_daily(1, 13)`, `twice_daily_at(1, 13, 15)` | 毎日、指定した2つの時刻の0分または指定した分に実行 |
| `weekly()`, `weekly_on(1, "08:00")` | 日曜日の午前0時、または指定された曜日と時刻 |
| `monthly()`, `monthly_on(4, "15:00")` | 初日の午前0時、または指定された日時 |
| `days_of_month([1, 10, 20])` | 毎月指定された日の午前0時 |
| `twice_monthly(1, 16, "13:00")` | 毎月2日、指定した時刻に |
| `last_day_of_month("15:00")` | 月の最終日の指定時刻 |
| `quarterly()`, `quarterly_on(4, "14:00")` | 1月、4月、7月、10月の1日の午前0時、またはそれらの月の指定された日と時刻 |
| `yearly()`, `yearly_on(6, 1, "17:00")` | 1月1日の午前0時、または指定された月、日、時刻 |

<!-- You may narrow a frequency to certain days of the week with `weekdays`, `weekends`, or `mondays` through `sundays`. `days([0, 3])` picks days by number, counting Sunday as 0, and `at("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`weekdays`、`weekends`、または`mondays`から`sundays`までのメソッドを使うと、実行頻度を特定の曜日に絞り込めます。`days([0, 3])`は日曜日を0として番号で曜日を選択し、`at("13:00")`は時刻を設定します。このタスクは毎週月曜日の13:00に実行されます:

```rust
schedule.command("reports:generate").weekly().mondays().at("13:00");
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- `between` runs a task only within a window of time, and `unless_between` skips it within one. Both include the end times, and the window may cross midnight, such as `23:00` to `04:00`: -->
`between`は指定した時間帯にのみタスクを実行し、`unless_between`は指定した時間帯にタスクをスキップします。どちらも終了時刻を含み、時間帯は`23:00`から`04:00`のように深夜0時をまたぐこともできます:

```rust
schedule.command("emails:send").hourly().between("08:00", "17:00");
```

<!-- `environments` runs a task only in the given [environments](configuration.md#determining-the-current-environment), as `APP_ENV` sets them: -->
`environments`は、`APP_ENV`で設定された[environments](configuration.md#determining-the-current-environment)のうち、指定したものにおいてのみタスクを実行します:

```rust
schedule.command("emails:send").daily().environments(["staging", "production"]);
```

<!-- `when` runs a task only when an async predicate returns `true`, and `skip` skips the task when one does. A predicate returns `bool` or `laravel::Result<bool>`, and may take services as `Inject<T>` and config sections as `Section<T>`. When you add several `when` predicates, the task runs only if they all return `true`: -->
`when`は非同期の述語が`true`を返す場合にのみタスクを実行し、`skip`は非同期の述語が同じ値を返す場合にタスクをスキップします。述語は`bool`または`laravel::Result<bool>`を返し、サービスを`Inject<T>`として、設定セクションを`Section<T>`として受け取ることができます。複数の`when`述語を追加した場合、すべてが`true`を返す場合にのみタスクが実行されます:

```rust
schedule
    .command("emails:send")
    .daily()
    .skip(async || {
        let today = laravel::now();

        today.month() == 12 && today.day() == 25
    });
```

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- The scheduler reads every time in UTC, and you can't choose another timezone. Say a report should go out at 8:00 in Chicago all year, which is 13:00 UTC in summer and 14:00 UTC in winter. Schedule both UTC hours, and add a `when` predicate that checks the local hour: -->
スケジューラはすべての時刻をUTCとして解釈し、別のタイムゾーンを選択することはできません。年間を通してシカゴの8:00にレポートを送信する必要があるとします。これは夏にはUTCの13:00、冬にはUTCの14:00に相当します。両方のUTC時刻をスケジュールし、現地の時を確認する`when`述語を追加します:

```rust
schedule
    .command("reports:send")
    .twice_daily(13, 14)
    .when(async || -> laravel::Result<bool> { Ok(laravel::now().in_tz("America/Chicago")?.hour() == 8) });
```

<a name="preventing-overlap"></a>
<!-- ## Preventing overlap -->
## Preventing overlap

<!-- By default, a task starts even if its previous run is still going. To skip a run while an earlier one is still in progress, use `without_overlapping`: -->
デフォルトでは、前回の実行がまだ続いていてもタスクは開始されます。以前の実行がまだ進行中の場合に実行をスキップするには、`without_overlapping`を使用します:

```rust
schedule.command("emails:send").every_minute().without_overlapping();
```

<!-- `without_overlapping` helps most with tasks whose run time varies, when you can't predict how long a run will take. It holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, such as `database` or `redis`. The default `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. -->
`without_overlapping`は、実行時間が変動し、実行にかかる時間を予測できないタスクで特に役立ちます。タスクの実行中は[cache](cache.md)内にロックを保持します。各`schedule:run`は独立したプロセスなので、ロックには`database`や`redis`など、すべてのプロセスで共有するストアが必要です。デフォルトの`memory`ストアはロックを1つのプロセス内に保持するため、翌分の`schedule:run`からはそのロックを参照できません。

<!-- If your default store isn't shared, choose another for the scheduler with `use_cache`, which applies to every task in the schedule. The `database` store needs its [lock table](cache.md#the-database-lock-table): -->
デフォルトのストアが共有されていない場合は、`use_cache`でスケジューラ用に別のストアを選択してください。この設定はスケジュール内のすべてのタスクに適用されます。`database`ストアには、その[lock table](cache.md#the-database-lock-table)が必要です:

```rust
#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.use_cache("database");

    schedule.command("emails:send").every_minute().without_overlapping();
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `without_overlapping_for`, and pick a length longer than the task's longest run: -->
クラッシュによってロックが残った場合に備え、ロックは 24 時間後に期限切れになります。より短い時間を指定するには、`without_overlapping_for` を使用し、タスクの最長実行時間よりも長い時間を選択してください:

```rust
use laravel::time::ToSpan;

schedule
    .call(prune_recent_users)
    .name("prune-recent-users")
    .every_minute()
    .without_overlapping_for(10.minutes());
```

<!-- A callback that uses `without_overlapping` needs a `name`, because the scheduler names the lock after the task. The application doesn't start without one. -->
`without_overlapping` を使用するコールバックには `name` が必要です。スケジューラーがタスク名に基づいてロックに名前を付けるためです。これがないとアプリケーションは起動しません。

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
クラッシュによってタスクのロックが残った場合、`schedule:clear-cache` コマンドですべてのタスクの重複実行防止用ロックを解除できます。実行中のタスクのロックも解除されるため、クラッシュからの復旧時にのみ実行してください:

```shell
cargo run -- schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. Say you generate a report every Friday night, and three servers run the scheduler. You get three reports. `on_one_runner` makes sure that only one server runs the task each minute: -->
`schedule:run` が複数のサーバーで実行される場合、各サーバーがすべてのタスクを実行します。たとえば、毎週金曜日の夜にレポートを生成し、3 台のサーバーでスケジューラーを実行しているとします。その場合、3 つのレポートが生成されます。`on_one_runner` を使用すると、各分にタスクを実行するサーバーが 1 台だけになることが保証されます:

```rust
schedule.command("reports:generate").fridays().at("17:00").on_one_runner();
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the others skip the task. Every server must share the same cache store, so set it up as [preventing overlap](#preventing-overlap) describes. -->
最初にタスクに到達したサーバーが、その分のロックをキャッシュ内で取得し、ほかのサーバーはタスクをスキップします。すべてのサーバーが同じキャッシュストアを共有する必要があるため、[preventing overlap](#preventing-overlap) の説明に従って設定してください。

<!-- `on_one_runner` doesn't stop a long task from overlapping the next minute's run, so combine it with `without_overlapping` when a run may last longer than a minute. -->
`on_one_runner` は、長時間実行されるタスクが翌分の実行と重複することを防ぎません。そのため、実行に 1 分以上かかる可能性がある場合は、`without_overlapping` と組み合わせてください。

<a name="naming-tasks"></a>
<!-- ### Naming tasks -->
### Naming tasks

<!-- Servers recognize a task by its name, schedule, and the command it runs. A callback that uses `on_one_runner` needs a `name`, because a function's type name can change between builds. When you schedule the same callback several times with different values, give each one its own name: -->
サーバーは、タスクの名前、スケジュール、および実行するコマンドによってタスクを識別します。`on_one_runner` を使用するコールバックには `name` が必要です。関数の型名がビルドごとに変わる可能性があるためです。同じコールバックを異なる値で複数回スケジュールする場合は、それぞれに固有の名前を付けてください:

```rust
for account in [42, 84] {
    schedule
        .call(move || async move { tracing::info!(account, "Checking account") })
        .name(format!("check-account-{account}"))
        .hourly()
        .on_one_runner();
}
```

<a name="concurrent-tasks"></a>
<!-- ## Running tasks in order -->
## Running tasks in order

<!-- Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. When the tasks after one should wait for it to finish, mark it `sequential`: -->
実行時刻になったタスクは定義した順序で開始されますが、同時に実行されるため、完了する順序は一定ではありません。あるタスクより後のタスクが、そのタスクの完了を待つ必要がある場合は、そのタスクに `sequential` を指定してください:

```rust
schedule.command("reports:generate").hourly();
schedule.command("accounts:reconcile").hourly().sequential();
schedule.command("statements:send").hourly();
```

<!-- Here, `statements:send` waits for reconciliation to finish, but reconciliation doesn't wait for the report that started before it. If several steps must always run together, put them in one callback or command. -->
ここでは、`statements:send` は照合処理が完了するのを待ちますが、照合処理はその前に開始されたレポートの完了を待ちません。複数のステップを常にまとめて実行する必要がある場合は、1つのコールバックまたはコマンドにまとめてください。

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts a command at most once a minute, but a scheduled task may run as often as every second: -->
Cron がコマンドを開始する頻度は最大で1分に1回ですが、スケジュールされたタスクは最短で1秒ごとに実行できます。

```rust
schedule.command("orders:sync").every_ten_seconds();
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `every_ten_seconds().weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips it. Keep sub-minute tasks short by [dispatching a queued job](#scheduling-queued-jobs) for longer work, and use [`on_one_runner`](#running-on-one-runner) when several servers run the scheduler. -->
1分未満の間隔で実行するタスクの実行時刻になると、`schedule:run` はその分の残りの時間も動作し続け、その間にタスクを繰り返し実行します。他の頻度指定メソッドは引き続き実行する分を選択するため、`every_ten_seconds().weekdays()` は平日にのみ繰り返し実行されます。前回の実行がまだ続いている間に次の実行時刻になった場合、スケジューラはその回の実行をスキップします。時間のかかる処理には [dispatching a queued job](#scheduling-queued-jobs) を使用して、1分未満の間隔で実行するタスクを短く保ち、複数のサーバーでスケジューラを実行する場合は [`on_one_runner`](#running-on-one-runner) を使用してください。

<!-- Because `schedule:run` keeps running, a process that started before a deploy runs your old code until its minute ends. To stop it sooner, send it `SIGTERM` from your deploy script. It then stops starting repeats and waits for the runs in progress. -->
`schedule:run` は動作し続けるため、デプロイ前に開始されたプロセスは、その分が終わるまで古いコードを実行します。より早く停止するには、デプロイスクリプトからそのプロセスに `SIGTERM` を送信してください。すると、繰り返し実行の開始を停止し、実行中の処理が終わるのを待ちます。

<!-- For work that repeats inside each server process, such as flushing counts buffered in memory, use a [tick](tasks.md#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
メモリにバッファリングされたカウントのフラッシュなど、各サーバープロセス内で繰り返す処理には、代わりに [tick](tasks.md#ticks) を使用してください。Tick は `serve` 内で実行され、cron エントリは必要ありません。

<a name="output-and-hooks"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards a process's output by default. To keep it, use `send_output_to`, which replaces a file's contents with the output, or `append_output_to`, which adds the output to the end of a file. Create the file's directory first: -->
スケジューラはデフォルトでプロセスの出力を破棄します。出力を保存するには、ファイルの内容を出力で置き換える `send_output_to`、またはファイルの末尾に出力を追加する `append_output_to` を使用してください。まず、ファイルの保存先ディレクトリを作成してください。

```rust
schedule.command("emails:send").daily().send_output_to("storage/logs/emails.log");
```

<!-- A callback has no output to capture, so [log](logging.md) from callbacks instead. -->
コールバックにはキャプチャする出力がないため、代わりにコールバック内で [log](logging.md) を使用してください。

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- You may run code before a task with `before`, and after it with `after`, `on_success`, and `on_failure`. A task fails when it returns an error, panics, or exits with a nonzero status. If a `before` hook fails, the task doesn't run. The other hooks receive an `Event<TaskResult>`, which holds the task's `error`, `exit_code`, `duration`, and `output` file: -->
`before` を使用するとタスクの前に、`after`、`on_success`、`on_failure` を使用するとタスクの後にコードを実行できます。タスクがエラーを返す、パニックを起こす、またはゼロ以外のステータスで終了すると、そのタスクは失敗となります。`before` フックが失敗した場合、タスクは実行されません。他のフックは `Event<TaskResult>` を受け取ります。これには、タスクの `error`、`exit_code`、`duration`、および `output` ファイルが含まれます。

```rust
use laravel::event::Event;
use laravel::schedule::TaskResult;

schedule
    .command("emails:send")
    .daily()
    .before(async || tracing::info!("Sending emails"))
    .on_success(async |result: Event<TaskResult>| {
        tracing::info!(duration = %result.duration, "Sent emails");
    })
    .on_failure(async |result: Event<TaskResult>| {
        tracing::error!(error = ?result.error, "Couldn't send emails");
    });
```

<!-- Like callbacks, hooks may take services as `Inject<T>` and config sections as `Section<T>`. -->
コールバックと同様に、フックはサービスを `Inject<T>` として、設定セクションを `Section<T>` として受け取ることができます。

<a name="lifecycle-events"></a>
<!-- ## Events -->
## Events

<!-- The scheduler dispatches these [events](events.md) from `laravel::schedule::events` as tasks run. Listen for `ScheduledTaskFailed` to handle every task's failures in one place: -->
スケジューラは、タスクの実行に伴い、これらの [events](events.md) を `laravel::schedule::events` からディスパッチします。すべてのタスクの失敗を一か所で処理するには、`ScheduledTaskFailed` をリッスンします。

<!--
| Event | Dispatched when |
| --- | --- |
| `ScheduledTaskStarting` | A task starts. |
| `ScheduledTaskFinished` | A task and its hooks finish, whether or not the task succeeded. |
| `ScheduledTaskSkipped` | A due task doesn't run because of a `when` or `skip` predicate, another runner, or an overlap lock. |
| `ScheduledTaskFailed` | A task, predicate, lock, or hook fails. |
-->
| イベント | ディスパッチされるタイミング |
| --- | --- |
| `ScheduledTaskStarting` | タスクが開始されたとき。 |
| `ScheduledTaskFinished` | タスクが成功したかどうかにかかわらず、タスクとそのフックが完了したとき。 |
| `ScheduledTaskSkipped` | 実行時刻になったタスクが、`when` または `skip` の述語、別のランナー、または重複実行防止ロックにより実行されないとき。 |
| `ScheduledTaskFailed` | タスク、述語、ロック、またはフックが失敗したとき。 |

<!-- While a task runs, every log line it writes carries the task's description as the `scheduled_task` [context](context.md) value. -->
タスクの実行中に書き込まれるすべてのログ行には、`scheduled_task` [context](context.md) の値としてタスクの説明が付与されます。

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, such as a report it generates every morning. It schedules them from its [service provider's](providers.md) `register` method: -->
パッケージには、毎朝生成するレポートなど、独自のタスクを含めることができます。これらのタスクは、パッケージの [service provider's](providers.md) `register` メソッドからスケジュールします。

```rust
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

impl ServiceProvider for ReportsProvider {
    fn register(&self, app: &mut Registrar) {
        app.commands().add::<GenerateReport>();

        app.schedule().command("reports:generate").daily_at("06:00");
    }
}
```

<!-- Here, `ReportsProvider` is the package's provider, and `GenerateReport` is its [command struct](console.md#command-structs). -->
ここで、`ReportsProvider` はパッケージのプロバイダーであり、`GenerateReport` はその [command struct](console.md#command-structs) です。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test your schedule, [travel](testing.md#time-travel) to the minute a task should run, then run the scheduler: -->
スケジュールをテストするには、タスクが実行されるはずの分まで [travel](testing.md#time-travel) してから、スケジューラーを実行します。

```rust
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

#[laravel::test]
async fn it_prunes_recent_users_at_midnight(app: Application) {
    app.travel_to("2026-10-06T00:00:00Z".parse::<Timestamp>().unwrap());

    app.command("schedule:run").await.assert_successful();

    // Assert that the old records are gone...
}
```

<!-- Callbacks and programs run as usual. Scheduled commands run in the test's own process instead of a new one. Time travel sets the minute that `schedule:run` starts in, but sub-minute repeats still wait in real time. -->
コールバックとプログラムは通常どおり実行されます。スケジュールされたコマンドは、新しいプロセスではなく、テスト自体のプロセス内で実行されます。タイムトラベルによって `schedule:run` が開始する分が設定されますが、1分未満の間隔での繰り返しでは、引き続き実時間で待機します。
