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
애플리케이션의 일부 작업은 요청에 대한 응답이 아니라 정해진 시간에 실행됩니다. 주간 요약을 보내거나 매일 밤 오래된 레코드를 삭제하는 작업이 그 예입니다. 이전에는 이러한 작업마다 서버에 cron 항목을 작성했을 수 있습니다. 이렇게 하면 일정이 소스 관리 시스템 대신 서버에 보관되므로, 일정을 확인하거나 변경할 때마다 서버에 로그인해야 합니다.

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravel의 스케줄러를 사용하면 애플리케이션 코드에서 실행할 명령 옆에 일정을 정의할 수 있습니다. 일정은 코드 리뷰를 거치고 애플리케이션의 나머지 부분과 함께 배포되며, 서버에는 매분 스케줄러를 실행하는 cron 항목 하나만 있으면 됩니다.

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- New applications define their schedule in the `Schedule` function in `commands/schedule.go`, which `bootstrap/app.go` passes to the application as `Options.Schedule`. The function receives the schedule and a context that carries the application, so it may read your configuration with `config.From(ctx)`. When a task runs, its function receives a `ctx` of its own, and reaches the database, the queue, and the rest of your application through that context. For example, this schedule clears a table every day at midnight: -->
새 애플리케이션은 `commands/schedule.go`의 `Schedule` 함수에 일정을 정의하며, `bootstrap/app.go`는 이 함수를 `Options.Schedule`로 애플리케이션에 전달합니다. 이 함수는 일정과 애플리케이션을 담은 컨텍스트를 받으므로 `config.From(ctx)`로 설정을 읽을 수 있습니다. 작업이 실행될 때 해당 함수는 자체 `ctx`를 받으며, 이 컨텍스트를 통해 데이터베이스, 큐, 애플리케이션의 나머지 부분에 접근합니다. 예를 들어, 다음 일정은 매일 자정에 테이블을 비웁니다:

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
`Call`는 작업 이름과 실행할 함수를 받습니다. 이 이름은 `schedule:list`, 로그, 스케줄러의 잠금에서 작업을 식별합니다. 함수가 오류를 반환하거나 패닉을 일으키면 작업이 실패합니다.

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- In addition to functions, you may schedule your own [console commands](console.md#writing-commands) and other programs. `Command` runs one of your commands in a new process of your application. Write the command line as you'd type it after `go run .`. The scheduler splits the line into words the way a shell does, but it doesn't start a shell, so `$HOME` and `*` reach the command exactly as written: -->
함수뿐만 아니라 직접 작성한 [console commands](console.md#writing-commands) 및 다른 프로그램도 예약할 수 있습니다. `Command`는 애플리케이션의 새 프로세스에서 명령 중 하나를 실행합니다. `go run .` 뒤에 입력하는 것과 같은 방식으로 명령줄을 작성하세요. 스케줄러는 셸과 같은 방식으로 명령줄을 단어로 나누지만 셸을 시작하지는 않으므로, `$HOME` 및 `*`는 작성한 그대로 명령에 전달됩니다:

```go
s.Command("emails:send Taylor --force").DailyAt("08:00")
```

<!-- When your code computes an argument, such as a value from configuration, pass the value after the command line instead. The scheduler adds each of those arguments exactly as given, so spaces, quotes, and `$` need no escaping. To run another program, use `Exec`, which takes the program's name followed by its arguments: -->
설정에서 가져온 값처럼 코드에서 인수를 계산하는 경우에는 그 값을 명령줄 뒤에 전달하세요. 스케줄러는 각 인수를 주어진 그대로 추가하므로 공백, 따옴표, `$`를 이스케이프할 필요가 없습니다. 다른 프로그램을 실행하려면 프로그램 이름과 그 뒤에 인수를 받는 `Exec`를 사용하세요:

```go
s.Command("backup:run --disk", config.From(ctx).Filesystems.Default).Daily()
s.Exec("node", "scripts/report.js").Hourly()
```

<!-- If a command line needs a shell's pipes or redirects, use `Shell`: -->
명령줄에 셸의 파이프나 리디렉션이 필요하면 `Shell`를 사용하세요:

```go
s.Shell("node scripts/report.js | gzip > storage/report.gz").Daily()
```

<!-- Pass `Shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`Shell`에는 직접 작성한 명령줄만 전달하고, 사용자 입력은 절대 전달하지 마세요. 모든 프로세스는 애플리케이션의 기본 디렉터리에서 실행되므로 상대 경로는 해당 디렉터리를 기준으로 합니다.

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A scheduled function runs inside the `schedule:run` process, so a deploy or a crash can stop the function partway through. For work that takes more than a few seconds, schedule a [queued job](queues.md) with `Job`. When the task is due, the scheduler pushes the job onto your queue, and a worker runs it: -->
예약된 함수는 `schedule:run` 프로세스 내에서 실행되므로 배포나 비정상 종료로 인해 실행 도중 중단될 수 있습니다. 몇 초 이상 걸리는 작업은 `Job`를 사용하여 [queued job](queues.md)을 예약하세요. 실행 시간이 되면 스케줄러가 작업을 큐에 넣고 워커가 실행합니다:

```go
s.Job(jobs.SendWeeklyDigest{}).WeeklyOn(time.Monday, "08:00")
```

<!-- List the job's type in `jobs.All`, as you would for any job you dispatch. -->
디스패치하는 다른 작업과 마찬가지로, 작업의 타입을 `jobs.All`에 나열하세요.

<a name="running-the-scheduler"></a>
<!-- ## Running the scheduler -->
## Running the scheduler

<!-- The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your built binary: -->
`schedule:run` 명령은 현재 분에 실행하도록 예약된 모든 작업을 시작합니다. 서버에 빌드한 바이너리를 사용하여 매분 이 명령을 실행하는 cron 항목 하나를 추가하세요:

```cron
* * * * * cd /path/to/your-app && ./app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. If a task fails, the scheduler logs the error, still runs the other tasks, and then exits with status 1. The scheduler doesn't catch up on minutes it missed, such as while the server was down. -->
실행 시간이 된 작업들은 동시에 실행되며, `schedule:run`는 모든 작업이 완료될 때까지 기다린 후 종료됩니다. 작업이 실패하면 스케줄러는 오류를 기록하고 다른 작업들도 계속 실행한 다음 상태 1로 종료됩니다. 스케줄러는 서버가 중단된 동안처럼 실행을 놓친 분의 작업을 나중에 실행하지 않습니다.

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Instead, run `schedule:work`, which runs the due tasks at the start of every minute and shows their output until you stop it: -->
일반적으로 로컬 머신에는 cron 항목을 추가하지 않습니다. 대신 `schedule:work`를 실행하세요. 이 명령은 매분 시작 시 실행 시간이 된 작업들을 실행하고, 중지할 때까지 해당 작업의 출력을 표시합니다:

```shell
go run . schedule:work
```

<!-- In new applications, `npm run dev` already runs `schedule:work` alongside your server and queue worker, and restarts the scheduler when your code changes. -->
새 애플리케이션에서는 `npm run dev`가 이미 서버 및 큐 워커와 함께 `schedule:work`를 실행하며, 코드가 변경되면 스케줄러를 다시 시작합니다.

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time, run `schedule:list`. Add `-v` to include each task's full command line, or `--json` for output that other tools can read: -->
모든 작업의 일정과 다음 실행 시간을 보려면 `schedule:list`를 실행하세요. 각 작업의 전체 명령줄을 포함하려면 `-v`를 추가하고, 다른 도구에서 읽을 수 있는 형식으로 출력하려면 `--json`를 추가하세요:

```shell
go run . schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- A task runs every minute unless you give it another frequency. You may choose any of these frequency methods: -->
작업은 다른 실행 주기를 지정하지 않으면 매분 실행됩니다. 다음 실행 주기 메서드 중 하나를 선택할 수 있습니다:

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
| 메서드 | 일정 |
| --- | --- |
| `Cron("*/5 8-17 * * MON-FRI")` | 사용자 지정 5개 필드 cron 표현식 |
| `EverySecond()`, `EveryFiveSeconds()`, `EveryThirtySeconds()` 등 | [sub-minute tasks](#sub-minute-tasks)에 설명된 대로 매분 여러 번 |
| `EveryMinute()` | 매분 |
| `EveryTwoMinutes()`, `EveryFiveMinutes()`, `EveryFifteenMinutes()` 등 | 몇 분마다 |
| `Hourly()`, `HourlyAt(17)` | 매시간 0분 또는 지정한 분에 |
| `EveryTwoHours()`, `EverySixHours()` 등 | 자정부터 계산하여 몇 시간마다 |
| `Daily()`, `DailyAt("13:00")` | 매일 자정 또는 지정된 시간에 |
| `TwiceDaily(1, 13)`, `TwiceDailyAt(1, 13, 15)` | 매일 지정된 두 시각의 0분 또는 지정된 분에 실행 |
| `Weekly()`, `WeeklyOn(time.Monday, "08:00")` | 일요일 자정 또는 지정한 요일과 시간 |
| `Monthly()`, `MonthlyOn(4, "15:00")` | 첫날 자정 또는 지정한 날짜와 시간 |
| `DaysOfMonth(1, 10, 20)` | 매월 지정된 날짜의 자정 |
| `TwiceMonthly(1, 16, "13:00")` | 매월 두 날짜의 지정된 시간에 |
| `LastDayOfMonth("15:00")` | 매월 마지막 날, 지정된 시간에 |
| `Quarterly()`, `QuarterlyOn(4, "14:00")` | 1월, 4월, 7월, 10월의 첫날 자정 또는 해당 월의 지정된 날짜와 시간 |
| `Yearly()`, `YearlyOn(time.June, 1, "17:00")` | 1월 1일 자정 또는 지정한 월, 일, 시간 |

<!-- You may narrow a frequency to certain days of the week with `Weekdays`, `Weekends`, or `Mondays` through `Sundays`. `Days(time.Sunday, time.Wednesday)` picks the days you name, and `At("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`Weekdays`, `Weekends` 또는 `Mondays`부터 `Sundays`까지의 메서드로 실행 주기를 특정 요일로 제한할 수 있습니다. `Days(time.Sunday, time.Wednesday)`는 지정한 요일을 선택하고, `At("13:00")`는 하루 중 실행 시각을 설정합니다. 이 작업은 매주 월요일 13:00에 실행됩니다:

```go
s.Command("reports:generate").Weekly().Mondays().At("13:00")
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- Sometimes a task should run only at certain times, such as sending emails during business hours. `Between` runs a task only within a window of time, and `UnlessBetween` skips the task within one. Both methods include the end times, and the window may cross midnight, such as `23:00` to `04:00`: -->
업무 시간 중 이메일을 보내는 경우처럼 작업을 특정 시간에만 실행해야 할 때가 있습니다. `Between`는 지정한 시간대 내에서만 작업을 실행하고, `UnlessBetween`는 해당 시간대 내에서 작업을 건너뜁니다. 두 메서드 모두 종료 시각을 포함하며, 시간대는 `23:00`부터 `04:00`까지처럼 자정을 넘길 수 있습니다:

```go
s.Command("emails:send").Hourly().Between("08:00", "17:00")
```

<!-- `Environments` runs a task only in the given [environments](configuration.md), as `APP_ENV` sets them: -->
`Environments`는 `APP_ENV`가 설정하는 지정된 [environments](configuration.md)에서만 작업을 실행합니다:

```go
s.Command("emails:send").Daily().Environments("staging", "production")
```

<!-- `When` runs a task only when a function of yours returns `true`, and `Skip` skips the task when its function returns `true`. If you add several `When` functions, the task runs only when every one of them returns `true`. A function that returns an error fails the task. For example, this task skips Christmas Day: -->
`When`는 사용자가 작성한 함수가 `true`를 반환할 때만 작업을 실행하고, `Skip`는 해당 함수가 `true`를 반환하면 작업을 건너뜁니다. `When` 함수를 여러 개 추가하면 모든 함수가 `true`를 반환할 때만 작업이 실행됩니다. 함수가 오류를 반환하면 작업이 실패합니다. 예를 들어, 이 작업은 크리스마스 당일에는 실행을 건너뜁니다:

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
작업에 시간대를 지정하지 않으면 스케줄러는 모든 시각을 UTC로 해석합니다. 예를 들어, 연중 시카고 시각으로 8:00에 발송해야 하는 보고서는 여름에는 UTC 13:00에, 겨울에는 UTC 14:00에 발송해야 합니다. `Timezone`는 작업의 시각을 시카고 시각으로 해석하므로 작업에 일광 절약 시간이 적용됩니다:

```go
s.Command("reports:send").Timezone("America/Chicago").DailyAt("08:00")
```

<!-- On the days the clocks change, a task scheduled in the hour the clocks skip doesn't run, and a task scheduled in the hour they repeat runs twice. Keep tasks that must run exactly once a day out of the small hours, or schedule them in UTC. -->
시계가 조정되는 날에는 시계를 앞당기면서 건너뛰는 시간에 예약된 작업은 실행되지 않고, 시계를 되돌리면서 반복되는 시간에 예약된 작업은 두 번 실행됩니다. 하루에 정확히 한 번 실행되어야 하는 작업은 새벽 시간을 피해 예약하거나 UTC로 예약하세요.

<a name="preventing-overlap"></a>
<!-- ## Preventing overlap -->
## Preventing overlap

<!-- By default, a task starts even if its previous run is still going. To skip a run while an earlier one is still in progress, use `WithoutOverlapping`: -->
기본적으로 작업은 이전 실행이 아직 진행 중이어도 시작됩니다. 이전 실행이 진행 중일 때 실행을 건너뛰려면 `WithoutOverlapping`를 사용하세요:

```go
s.Command("emails:send").EveryMinute().WithoutOverlapping()
```

<!-- `WithoutOverlapping` holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, such as the [`database` store](cache.md#the-database-store) with its lock table. The `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. If you use a lock with the `memory` store, `schedule:list` warns you. -->
`WithoutOverlapping`는 작업이 실행되는 동안 [cache](cache.md)에 잠금을 유지합니다. 각 `schedule:run`는 별도의 프로세스이므로 잠금에는 잠금 테이블이 있는 [`database` store](cache.md#the-database-store)처럼 모든 프로세스가 공유하는 저장소가 필요합니다. `memory` 저장소는 하나의 프로세스 내부에 잠금을 유지하므로 다음 분의 `schedule:run`는 이 잠금을 볼 수 없습니다. `memory` 저장소에서 잠금을 사용하면 `schedule:list`가 경고합니다.

<!-- If your default cache store isn't one that every process shares, you may keep the scheduler's locks in another store with `UseCache`. Pass it a store from [`cache.Named`](cache.md#using-several-stores), and every task's locks go there: -->
기본 캐시 저장소가 모든 프로세스에서 공유하는 저장소가 아니라면, `UseCache`을 사용해 스케줄러의 잠금을 다른 저장소에 보관할 수 있습니다. [`cache.Named`](cache.md#using-several-stores)의 저장소를 전달하면 모든 작업의 잠금이 해당 저장소에 보관됩니다:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.UseCache(cache.Named(ctx, "database"))

	s.Command("emails:send").EveryMinute().WithoutOverlapping()
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `WithoutOverlappingFor` with a length longer than the task's longest run: -->
비정상 종료로 잠금이 남는 경우에 대비해 잠금은 24시간 후에 만료됩니다. 더 짧은 시간을 지정하려면 `WithoutOverlappingFor`을 사용하되, 작업의 최장 실행 시간보다 긴 기간을 지정하세요:

```go
s.Call("prune-recent-users", pruneRecentUsers).EveryMinute().WithoutOverlappingFor(10 * time.Minute)
```

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
비정상 종료로 작업의 잠금이 남으면 `schedule:clear-cache` 명령으로 모든 작업의 중복 실행 방지 잠금을 해제할 수 있습니다. 아직 실행 중인 작업의 잠금도 해제하므로, 비정상 종료에서 복구할 때만 실행하세요:

```shell
go run . schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. For example, if three servers run the scheduler, your Friday evening report is generated three times. `OnOneRunner` lets only one server run the task each minute: -->
여러 서버에서 `schedule:run`이 실행되면 모든 서버가 모든 작업을 실행합니다. 예를 들어 서버 세 대가 스케줄러를 실행하면 금요일 저녁 보고서가 세 번 생성됩니다. `OnOneRunner`을 사용하면 매분 서버 한 대만 작업을 실행합니다:

```go
s.Command("reports:generate").Fridays().At("17:00").OnOneRunner()
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the other servers skip the task. Every server must share the same cache store, so set the store up as [preventing overlap](#preventing-overlap) describes. -->
작업에 가장 먼저 도달한 서버가 해당 분에 대한 잠금을 캐시에 획득하고, 다른 서버는 작업을 건너뜁니다. 모든 서버가 같은 캐시 저장소를 공유해야 하므로, [preventing overlap](#preventing-overlap)에 설명된 대로 저장소를 설정하세요.

<!-- Servers recognize a task by its name, its schedule, and the command it runs. If you schedule one function or job type several times with different values, give each task its own name. For a job, set the name with `Name`: -->
서버는 작업의 이름, 일정, 실행하는 명령으로 작업을 식별합니다. 하나의 함수나 작업 유형을 서로 다른 값으로 여러 번 예약한다면 각 작업에 고유한 이름을 지정하세요. 작업의 경우 `Name`으로 이름을 설정하세요:

```go
s.Job(jobs.SendDigest{Plan: "pro"}).Name("pro-digest").Daily().OnOneRunner()
s.Job(jobs.SendDigest{Plan: "free"}).Name("free-digest").Daily().OnOneRunner()
```

<!-- `OnOneRunner` doesn't stop a long task from overlapping the next minute's run, so combine it with `WithoutOverlapping` when a run may last longer than a minute. -->
`OnOneRunner`은 오래 걸리는 작업이 다음 분의 실행과 겹치는 것을 막지 않으므로, 실행이 1분보다 오래 걸릴 수 있다면 `WithoutOverlapping`과 함께 사용하세요.

<a name="running-tasks-in-order"></a>
<!-- ## Running tasks in order -->
## Running tasks in order

<!-- Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. Sometimes a later task needs an earlier one's results, such as sending statements only after the accounts are reconciled. Mark the earlier task `Sequential`, and the tasks defined after it wait for it to finish: -->
실행 시점이 된 작업은 정의한 순서대로 시작되지만 동시에 실행되므로, 완료 순서는 달라질 수 있습니다. 계정 정산이 끝난 후에만 명세서를 보내는 경우처럼, 뒤의 작업에 앞선 작업의 결과가 필요할 때도 있습니다. 앞선 작업에 `Sequential`을 지정하면 그 뒤에 정의된 작업은 해당 작업이 끝날 때까지 기다립니다:

```go
s.Command("reports:generate").Hourly()
s.Command("accounts:reconcile").Hourly().Sequential()
s.Command("statements:send").Hourly()
```

<!-- Here, `statements:send` waits for `accounts:reconcile` to finish, but `accounts:reconcile` doesn't wait for `reports:generate`, which started before it. If several steps must always run together, put them in one function or command. -->
여기서 `statements:send`는 `accounts:reconcile`이 끝날 때까지 기다리지만, `accounts:reconcile`는 자신보다 먼저 시작된 `reports:generate`을 기다리지 않습니다. 여러 단계를 항상 함께 실행해야 한다면 하나의 함수나 명령에 넣으세요.

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts `schedule:run` at most once a minute, but a scheduled task may run as often as every second: -->
Cron은 `schedule:run`를 1분에 최대 한 번 시작하지만, 예약된 작업은 최대 1초마다 실행할 수 있습니다:

```go
s.Command("orders:sync").EveryTenSeconds()
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `EveryTenSeconds().Weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips that repeat. Keep sub-minute tasks short by [scheduling a queued job](#scheduling-queued-jobs) for longer work, and use [`OnOneRunner`](#running-on-one-runner) when several servers run the scheduler. -->
1분 미만 간격의 작업을 실행할 시간이 되면 `schedule:run`는 해당 분의 남은 시간 동안 계속 실행되면서 작업을 반복합니다. 다른 주기 메서드는 여전히 실행할 분을 선택하므로 `EveryTenSeconds().Weekdays()`는 평일에만 반복됩니다. 이전 실행이 아직 진행 중일 때 다음 반복 실행 시간이 되면 스케줄러는 해당 반복 실행을 건너뜁니다. 오래 걸리는 작업에는 [scheduling a queued job](#scheduling-queued-jobs) 방식을 사용하여 1분 미만 간격의 작업을 짧게 유지하고, 여러 서버에서 스케줄러를 실행할 때는 [`OnOneRunner`](#running-on-one-runner)을 사용하세요.

<!-- Because `schedule:run` keeps running, a process that started before a deploy runs your old code until its minute ends. To stop the process sooner, send it `SIGTERM` from your deploy script. The process then stops starting repeats and waits for the runs in progress to finish. -->
`schedule:run`가 계속 실행되므로 배포 전에 시작된 프로세스는 해당 분이 끝날 때까지 이전 코드를 실행합니다. 프로세스를 더 일찍 중지하려면 배포 스크립트에서 해당 프로세스에 `SIGTERM`을 보내세요. 그러면 프로세스는 반복 실행을 더 이상 시작하지 않고 진행 중인 실행이 끝날 때까지 기다립니다.

<!-- For work that repeats inside each server process, such as flushing counts buffered in memory, use a [tick](#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
메모리에 버퍼링된 카운트를 플러시하는 것처럼 각 서버 프로세스 내부에서 반복되는 작업에는 대신 [tick](#ticks)을 사용하세요. 틱은 `serve` 내부에서 실행되며 cron 항목이 필요하지 않습니다.

<a name="task-output"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards what a command, program, or shell command prints. To keep the output, use `SendOutputTo`, which replaces a file's contents with the output, or `AppendOutputTo`, which adds the output to the end of a file. A relative path starts at your application's base directory, and the file's directory must already exist: -->
스케줄러는 명령, 프로그램 또는 셸 명령이 출력하는 내용을 버립니다. 출력을 보관하려면 파일 내용을 출력으로 대체하는 `SendOutputTo` 또는 파일 끝에 출력을 추가하는 `AppendOutputTo`을 사용하세요. 상대 경로는 애플리케이션의 기본 디렉터리를 기준으로 하며, 파일이 위치할 디렉터리는 이미 존재해야 합니다:

```go
s.Command("emails:send").Daily().SendOutputTo("storage/logs/emails.log")
```

<!-- A function or a job has no output to capture, so write [log](logging.md) entries from it instead. -->
함수나 작업에는 캡처할 출력이 없으므로 대신 그 안에서 [log](logging.md) 항목을 기록하세요.

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- Sometimes you need to know how a task went, such as alerting someone when a nightly import fails. You may run code before a task with `Before`, and after the task with `After`, `OnSuccess`, and `OnFailure`. A task fails when it returns an error, panics, or exits with a status other than 0. If a `Before` hook fails, the task doesn't run. The other hooks receive a `schedule.Result`, which holds the task's `Err`, `ExitCode`, `Duration`, and the path of its `Output` file: -->
야간 가져오기가 실패했을 때 누군가에게 알림을 보내는 경우처럼 작업이 어떻게 진행되었는지 알아야 할 때가 있습니다. `Before`로 작업 전에 코드를 실행하고, `After`, `OnSuccess`, `OnFailure`으로 작업 후에 코드를 실행할 수 있습니다. 작업이 오류를 반환하거나, 패닉이 발생하거나, 0 이외의 상태로 종료되면 작업이 실패합니다. `Before` 훅이 실패하면 작업은 실행되지 않습니다. 다른 훅은 작업의 `Err`, `ExitCode`, `Duration` 및 `Output` 파일의 경로가 담긴 `schedule.Result`을 받습니다:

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
여기서 `notifications.TaskFailed`와 `admin`는 직접 정의한 알림과 알림 수신 대상을 나타냅니다. 훅은 추가한 순서대로 실행되며, 훅이 실패해도 그 뒤의 훅은 중단되지 않습니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks handle one task at a time. To handle every task's failures in one place, such as reporting them all to your team's chat, listen for the [events](events.md) that the scheduler dispatches from the `schedule` package as tasks run: -->
훅은 한 번에 하나의 작업을 처리합니다. 모든 작업의 실패를 팀 채팅에 보고하는 것처럼 한곳에서 처리하려면, 작업이 실행되는 동안 스케줄러가 디스패치하는 `schedule` 패키지의 [events](events.md)를 수신하세요:

<!--
| Event | Dispatched when |
| --- | --- |
| `TaskStarting` | A task starts. |
| `TaskFinished` | A task and its hooks finish, whether or not the task succeeded. |
| `TaskSkipped` | A due task doesn't run because of a `When` or `Skip` function, another runner, or an overlap lock. |
| `TaskFailed` | A task, check, lock, or hook fails. |
-->
| 이벤트 | 발생 시점 |
| --- | --- |
| `TaskStarting` | 작업이 시작될 때. |
| `TaskFinished` | 작업의 성공 여부와 관계없이 작업과 해당 훅이 완료될 때. |
| `TaskSkipped` | 실행 시간이 된 작업이 `When` 또는 `Skip` 함수, 다른 실행기 또는 중복 실행 잠금으로 인해 실행되지 않을 때. |
| `TaskFailed` | 작업, 검사, 잠금 또는 훅이 실패할 때. |

```go
func ReportFailedTask(ctx context.Context, e schedule.TaskFailed) error {
	slog.ErrorContext(ctx, "A scheduled task failed.", "task", e.Result.Task.Name, "error", e.Result.Err)

	return nil
}
```

<!-- To register the listener, add `laravel.Listen(ReportFailedTask)` to `listeners.All`. To learn more about listeners, check out the [events guide](events.md). -->
리스너를 등록하려면 `listeners.All`에 `laravel.Listen(ReportFailedTask)`를 추가하세요. 리스너에 대해 자세히 알아보려면 [events guide](events.md)를 참고하세요.

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, such as a report it generates every morning. The package schedules them from its `Register` method with `app.Schedule`, and Laravel defines them before the application's own schedule: -->
패키지는 매일 아침 생성하는 보고서처럼 자체 작업을 제공할 수 있습니다. 패키지는 `Register` 메서드에서 `app.Schedule`를 사용하여 이러한 작업을 예약하며, Laravel은 애플리케이션 자체 스케줄보다 먼저 이 작업들을 정의합니다:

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
여기서 `GenerateReport`는 패키지의 명령어입니다. 패키지 작성에 대해 자세히 알아보려면 [package guide](packages.md)를 참고하세요.

<a name="ticks"></a>
<!-- ## Ticks -->
## Ticks

<!-- Some state lives in each server's memory, such as view counts you buffer so that you don't write to the database on every request. A tick runs a function at an interval inside each server process, so you may flush that state on a timetable. List your ticks in `Options.Ticks` in `bootstrap/app.go`: -->
요청마다 데이터베이스에 쓰지 않도록 버퍼링하는 조회 수처럼, 일부 상태는 각 서버의 메모리에 저장됩니다. 틱은 각 서버 프로세스 내에서 일정 간격으로 함수를 실행하므로, 정해진 일정에 따라 해당 상태를 플러시할 수 있습니다. `bootstrap/app.go`의 `Options.Ticks`에 틱을 나열하세요:

```go
Ticks: []laravel.Tick{
	{Name: "flush-view-counts", Every: 10 * time.Second, Run: counts.Flush, RunOnShutdown: true},
},
```

<!-- `counts.Flush` stands for a function of your own, `func(ctx context.Context) error`. Laravel logs a tick's errors and panics, and the next tick runs as usual. A package adds ticks with `app.Ticks` in its `Register` method. -->
`counts.Flush`는 직접 작성한 함수인 `func(ctx context.Context) error`를 나타냅니다. Laravel은 틱의 오류와 패닉을 로그에 기록하며, 다음 틱은 평소대로 실행됩니다. 패키지는 `Register` 메서드에서 `app.Ticks`를 사용하여 틱을 추가합니다.

<!-- The interval counts from when the previous tick finishes, so ticks never overlap. You may adjust a tick with these fields: -->
간격은 이전 틱이 끝난 시점부터 계산되므로 틱은 절대 겹쳐 실행되지 않습니다. 다음 필드로 틱을 조정할 수 있습니다:

<!--
| Field | Effect |
| --- | --- |
| `Name` | Names the tick in its log lines. Every tick needs a name of its own |
| `Immediately` | Runs the first tick as soon as the server starts, rather than one interval later |
| `Jitter` | Waits up to this much longer or shorter than the interval, at random, so servers started together don't tick at once |
| `RunOnShutdown` | Runs the tick once more when the server stops, after the requests and [background work](context.md#background-work) in progress finish, so what they buffered isn't lost |
-->
| 필드 | 효과 |
| --- | --- |
| `Name` | 로그 줄에 표시할 틱의 이름을 지정합니다. 모든 틱에는 고유한 이름이 필요합니다 |
| `Immediately` | 한 주기가 지난 후가 아니라 서버가 시작되는 즉시 첫 번째 틱을 실행합니다 |
| `Jitter` | 함께 시작된 서버들이 동시에 틱을 실행하지 않도록, 대기 시간을 무작위로 정해 설정된 간격보다 최대 이 값만큼 더 길거나 짧게 기다립니다 |
| `RunOnShutdown` | 서버가 중지될 때 진행 중인 요청과 [background work](context.md#background-work)이 완료된 후 틱을 한 번 더 실행하여, 이들이 버퍼에 저장한 내용이 손실되지 않도록 합니다 |

<!-- Only `serve` runs ticks. Other commands, the scheduler, and tests don't, so to run a tick in a test, call the client's `Tick` with the tick's name. `Tick` returns the tick's error, and with [`RefreshDatabase`](testing.md#refreshing-the-database), the tick's queries run in the client's transaction: -->
`serve`만 틱을 실행합니다. 다른 명령, 스케줄러, 테스트는 틱을 실행하지 않으므로, 테스트에서 틱을 실행하려면 틱 이름을 전달하여 클라이언트의 `Tick`을 호출하세요. `Tick`는 틱의 오류를 반환하며, [`RefreshDatabase`](testing.md#refreshing-the-database)을 사용하면 틱의 쿼리가 클라이언트의 트랜잭션에서 실행됩니다:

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
> 모든 서버 프로세스가 모든 틱을 실행합니다. 전체 서버에서 한 번만 실행하거나 하루 중 특정 시각에 실행해야 하는 작업은 대신 작업으로 예약하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most scheduled work is a command, a job, or a function, and you may test each of those directly, as the console guide's section on [testing commands](console.md#testing-commands) shows. When the timing matters too, such as a cleanup that must run at midnight, [travel](testing.md#time-travel) to the minute the task should run, then run `schedule:run` with the test client. The scheduler runs the tasks that are due at your application's time: -->
예약된 작업은 대부분 명령, 잡 또는 함수이며, 콘솔 가이드의 [testing commands](console.md#testing-commands) 섹션에서 설명하듯 각각 직접 테스트할 수 있습니다. 자정에 실행해야 하는 정리 작업처럼 실행 시점도 중요하다면, [travel](testing.md#time-travel)으로 작업이 실행되어야 하는 분으로 이동한 다음 테스트 클라이언트로 `schedule:run`를 실행하세요. 스케줄러는 애플리케이션의 시간을 기준으로 실행 시점이 된 작업을 실행합니다:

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
함수, 잡, 프로그램은 평소처럼 실행됩니다. 예약된 명령은 새 프로세스 대신 테스트 자체의 프로세스에서 실행되므로 테스트의 데이터베이스를 사용합니다.

<!-- A sub-minute task repeats in real time for the rest of the minute, so a test of an `EveryTenSeconds` task would wait up to a minute. To skip the wait, run that test inside a `testing/synctest` bubble, where `time.Sleep` moves the clock forward at once. The bubble's clock starts at midnight UTC on January 1st, 2000, so instead of calling `TravelTo`, sleep until the minute you want to test, as in `time.Sleep(time.Until(time.Date(2000, 1, 2, 0, 0, 0, 0, time.UTC)))`. -->
1분 미만 간격의 작업은 해당 분의 남은 시간 동안 실시간으로 반복되므로, `EveryTenSeconds` 작업을 테스트하면 최대 1분까지 기다리게 됩니다. 대기 시간을 건너뛰려면 `testing/synctest` 버블 안에서 해당 테스트를 실행하세요. 버블 안에서는 `time.Sleep`이 시계를 즉시 앞으로 이동시킵니다. 버블의 시계는 2000년 1월 1일 UTC 자정에 시작하므로, `TravelTo`을 호출하는 대신 `time.Sleep(time.Until(time.Date(2000, 1, 2, 0, 0, 0, 0, time.UTC)))`처럼 테스트하려는 분까지 슬립하세요.
