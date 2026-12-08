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
주간 요약 발송이나 매일 밤 오래된 레코드 삭제처럼 애플리케이션의 일부 작업은 요청에 대한 응답이 아니라 정해진 시각에 수행됩니다. 과거에는 이런 작업마다 서버에 cron 항목을 작성했을 수 있습니다. 그러면 일정이 소스 관리 대신 서버에 저장되므로 확인하거나 변경할 때마다 서버에 로그인해야 합니다.

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravel 스케줄러를 사용하면 실행할 명령어 옆에 애플리케이션 코드로 일정을 정의할 수 있습니다. 일정도 코드 리뷰를 거쳐 다른 애플리케이션 코드와 함께 배포됩니다. 서버에는 매분 스케줄러를 실행하는 cron 항목 하나만 필요합니다.

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- New applications define their schedule in the `Schedule` function in `commands/schedule.go`, which `bootstrap/app.go` passes to the application as `Options.Schedule`. For example, this schedule calls a function every day at midnight to clear a table: -->
새 애플리케이션은 `commands/schedule.go`의 `Schedule` 함수에서 일정을 정의하며, `bootstrap/app.go`는 이를 `Options.Schedule`로 애플리케이션에 전달합니다. 예를 들어 다음 일정은 매일 자정에 함수를 호출하여 테이블을 비웁니다.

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
`Call`은 작업 이름과 실행할 함수를 받습니다. 이름은 `schedule:list`, 로그, 스케줄러 잠금에서 작업을 식별합니다. 함수가 오류를 반환하거나 패닉을 일으키면 작업이 실패합니다.

<!-- Each time the task runs, its function receives a `ctx` of its own, which carries your application. Pass that `ctx` to reach the database, the queue, and your application's [services](services.md) with `services.From(ctx)`. For example, this task syncs the invoices that are due with your billing provider every hour: -->
작업이 실행될 때마다 함수는 애플리케이션을 담은 자체 `ctx`를 받습니다. 이 `ctx`를 전달하여 데이터베이스, 큐 및 `services.From(ctx)`를 통한 애플리케이션의 [services](services.md)에 접근하세요. 예를 들어 다음 작업은 매시간 결제 기한이 된 청구서를 결제 프로바이더와 동기화합니다.

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("sync-invoices", func(ctx context.Context) error {
		return services.From(ctx).Billing.SyncDueInvoices(ctx)
	}).Hourly()
}
```

<!-- Here, `Billing` stands for a billing client of your own, which `services.New` builds in `services/services.go`. -->
여기서 `Billing`은 `services/services.go`의 `services.New`가 생성하는 자체 결제 클라이언트를 뜻합니다.

<!-- The `Schedule` function receives a context too, so the schedule itself may depend on your settings. For example, you might sync invoices only when billing is turned on, at the time your billing settings name: -->
`Schedule` 함수도 컨텍스트를 받으므로 일정 자체가 설정에 따라 달라질 수 있습니다. 예를 들어 결제가 활성화되어 있을 때만 결제 설정에 지정된 시각에 청구서를 동기화할 수 있습니다.

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	billing := services.From(ctx).Billing

	if billing.SyncEnabled {
		s.Call("sync-invoices", billing.SyncDueInvoices).DailyAt(billing.SyncAt)
	}
}
```

<!-- Laravel's own settings are there as well, through `config.From(ctx)`. -->
Laravel 자체 설정도 `config.From(ctx)`로 사용할 수 있습니다.

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- In addition to functions, you may schedule your own [console commands](console.md#writing-commands) and other programs. `Command` runs one of your commands in a new process of your application. Write the command line as you'd type it after `laravel`. The scheduler splits the line into words the way a shell does, but it doesn't start a shell, so `$HOME` and `*` reach the command exactly as written: -->
함수 외에도 자체 [console commands](console.md#writing-commands)나 다른 프로그램을 예약할 수 있습니다. `Command`는 애플리케이션의 새 프로세스에서 명령어를 실행합니다. 명령줄은 `laravel` 뒤에 입력하는 것처럼 작성하세요. 스케줄러는 셸처럼 명령줄을 단어로 나누지만 셸을 시작하지는 않으므로 `$HOME`과 `*`는 작성한 그대로 명령어에 전달됩니다.

```go
s.Command("emails:send Taylor --force").DailyAt("08:00")
```

<!-- When your code computes an argument (like a value from configuration), pass the value after the command line instead. The scheduler adds each of those arguments exactly as given, so spaces, quotes, and `$` need no escaping. To run another program, use `Exec`, which takes the program's name followed by its arguments: -->
코드에서 인수를 계산하는 경우(예: 설정에서 가져온 값)에는 해당 값을 명령줄 뒤에 전달하세요. 스케줄러는 각 인수를 주어진 그대로 추가하므로 공백, 따옴표, `$`를 이스케이프할 필요가 없습니다. 다른 프로그램을 실행하려면 프로그램 이름과 그 뒤에 인수를 받는 `Exec`를 사용하세요:

```go
s.Command("backup:run --disk", config.From(ctx).Filesystems.Default).Daily()
s.Exec("node", "scripts/report.js").Hourly()
```

<!-- If a command line needs a shell's pipes or redirects, use `Shell`: -->
명령줄에 셸 파이프나 리다이렉션이 필요하면 `Shell`을 사용하세요.

```go
s.Shell("node scripts/report.js | gzip > storage/report.gz").Daily()
```

<!-- Pass `Shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`Shell`에는 직접 작성한 명령줄만 전달하고 사용자 입력은 절대 전달하지 마세요. 모든 프로세스는 애플리케이션의 기본 디렉터리에서 실행되므로 상대 경로는 이 디렉터리를 기준으로 합니다.

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A scheduled function runs inside the `schedule:run` process, so a deploy or a crash can stop the function partway through. For work that takes more than a few seconds, schedule a [queued job](queues.md) with `Job`. When the task is due, the scheduler pushes the job onto your queue, and a worker runs it: -->
예약된 함수는 `schedule:run` 프로세스 안에서 실행되므로 배포나 비정상 종료로 중간에 멈출 수 있습니다. 몇 초 이상 걸리는 처리는 `Job`으로 [queued job](queues.md)을 예약하세요. 실행 시각이 되면 스케줄러가 잡을 큐에 넣고 워커가 실행합니다.

```go
s.Job(jobs.SendWeeklyDigest{}).WeeklyOn(time.Monday, "08:00")
```

<!-- Use `OnQueue` and `OnConnection` to override the job's default queue or queue connection: -->
잡의 기본 큐나 큐 연결을 변경하려면 `OnQueue`와 `OnConnection`을 사용하세요.

```go
s.Job(jobs.SendWeeklyDigest{}).
	OnConnection("redis").
	OnQueue("emails").
	WeeklyOn(time.Monday, "08:00")
```

<!-- List the job's type in `jobs.All`, as you would for any job you dispatch. -->
다른 디스패치 잡처럼 잡의 타입을 `jobs.All`에 나열하세요.

<a name="running-the-scheduler"></a>
<!-- ## Running the scheduler -->
## Running the scheduler

<!-- The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your built binary: -->
`schedule:run` 명령어는 현재 분에 실행할 모든 작업을 시작합니다. 서버에는 빌드한 바이너리로 이 명령어를 매분 실행하는 cron 항목 하나를 추가하세요.

```cron
* * * * * cd /path/to/your-app && ./app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. If a task fails, the scheduler logs the error, still runs the other tasks, and then exits with status 1. The scheduler doesn't catch up on minutes it missed (while the server was down, for example). -->
실행 시간이 된 작업은 동시에 실행되며, `schedule:run`는 모든 작업이 완료될 때까지 기다린 후 종료됩니다. 작업이 실패하면 스케줄러는 오류를 기록하고 나머지 작업도 계속 실행한 다음 상태 코드 1로 종료됩니다. 스케줄러는 놓친 분 단위의 실행을 나중에 보충하지 않습니다(예: 서버가 중단되어 있던 동안).

<!--
> [!NOTE]
> On [Laravel Cloud](https://laravel.com/cloud), Cloud runs the scheduler for your application, so you don't need a cron entry.
-->
> [!NOTE]
> [Laravel Cloud](https://laravel.com/cloud)에서는 Cloud가 애플리케이션의 스케줄러를 실행하므로 cron 항목이 필요하지 않습니다.

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Instead, run `schedule:work`, which runs the due tasks at the start of every minute and shows their output until you stop it: -->
로컬 컴퓨터에는 보통 cron 항목을 추가하지 않습니다. 대신 `schedule:work`를 실행하면 매분 시작 시 실행할 작업을 실행하고, 중지할 때까지 출력을 보여 줍니다.

```shell
laravel schedule:work
```

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time in UTC, run `schedule:list`. Add `-v` to include each task's full command line, or `--json` for output that other tools can read: -->
모든 작업의 일정과 UTC 기준 다음 실행 시각을 보려면 `schedule:list`를 실행하세요. `-v`를 추가하면 각 작업의 전체 명령줄을 포함하고, `--json`을 추가하면 다른 도구가 읽을 수 있는 형식으로 출력합니다.

```shell
laravel schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- The scheduler evaluates cron expressions, days of the week, and time windows in UTC. A task runs every minute unless you give it another frequency. You may choose any of these frequency methods: -->
스케줄러는 cron 표현식, 요일, 시간 구간을 UTC 기준으로 평가합니다. 다른 주기를 지정하지 않으면 작업은 매분 실행됩니다. 다음 주기 메서드 중 하나를 선택할 수 있습니다.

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
| `Cron("*/5 8-17 * * MON-FRI")` | 사용자 지정 5필드 cron 표현식 |
| `EverySecond()`, `EveryFiveSeconds()`, `EveryThirtySeconds()` 등 | [sub-minute tasks](#sub-minute-tasks)의 설명에 따라 매분 여러 번 |
| `EveryMinute()` | 매분 |
| `EveryTwoMinutes()`, `EveryFiveMinutes()`, `EveryFifteenMinutes()` 등 | 몇 분마다 |
| `Hourly()`, `HourlyAt(17)` | 매시간 0분 또는 지정한 분에 |
| `EveryTwoHours()`, `EverySixHours()` 등 | 자정을 기준으로 몇 시간마다 |
| `Daily()`, `DailyAt("13:00")` | 매일 자정 또는 지정된 시간에 |
| `TwiceDaily(1, 13)`, `TwiceDailyAt(1, 13, 15)` | 매일 지정된 두 시간에, 0분 또는 지정된 분에 실행 |
| `Weekly()`, `WeeklyOn(time.Monday, "08:00")` | 일요일 자정 또는 지정된 요일과 시간 |
| `Monthly()`, `MonthlyOn(4, "15:00")` | 첫날 자정 또는 지정한 날짜와 시간 |
| `DaysOfMonth(1, 10, 20)` | 매월 지정된 날짜의 자정 |
| `TwiceMonthly(1, 16, "13:00")` | 매월 두 날짜의 지정된 시간에 |
| `LastDayOfMonth("15:00")` | 매월 마지막 날, 지정된 시간에 |
| `Quarterly()`, `QuarterlyOn(4, "14:00")` | 1월, 4월, 7월, 10월의 첫날 자정 또는 해당 월의 지정된 날짜와 시간 |
| `Yearly()`, `YearlyOn(time.June, 1, "17:00")` | 1월 1일 자정 또는 지정한 월, 일, 시간 |

<!-- You may narrow a frequency to certain days of the week with `Weekdays`, `Weekends`, or `Mondays` through `Sundays`. `Days(time.Sunday, time.Wednesday)` picks the days you name, and `At("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`Weekdays`, `Weekends`, `Mondays`부터 `Sundays`까지의 메서드로 주기를 특정 요일에 한정할 수 있습니다. `Days(time.Sunday, time.Wednesday)`는 지정한 요일을 선택하고 `At("13:00")`는 하루 중 시각을 설정합니다. 다음 작업은 매주 월요일 13:00에 실행됩니다.

```go
s.Command("reports:generate").Weekly().Mondays().At("13:00")
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- Sometimes a task should run only at certain times, like sending emails during business hours. `Between` runs a task only within a window of time, and `UnlessBetween` skips the task within one. Both methods include the end times, and the window may cross midnight (for example, `23:00` to `04:00`): -->
업무 시간에 이메일을 보내는 경우처럼, 특정 시간에만 작업을 실행해야 할 때가 있습니다. `Between`는 지정한 시간 범위 내에서만 작업을 실행하고, `UnlessBetween`는 지정한 시간 범위 내에서 작업을 건너뜁니다. 두 메서드 모두 종료 시각을 포함하며, 시간 범위는 자정을 넘길 수도 있습니다(예: `23:00`부터 `04:00`까지).

```go
s.Command("emails:send").Hourly().Between("08:00", "17:00")
```

<!-- `Environments` runs a task only in the given [environments](configuration.md#determining-the-current-environment), as `APP_ENV` sets them: -->
`Environments`는 `APP_ENV`로 설정한 [environments](configuration.md#determining-the-current-environment) 중 지정한 환경에서만 작업을 실행합니다.

```go
s.Command("emails:send").Daily().Environments("staging", "production")
```

<!-- `When` runs a task only when a function of yours returns `true`, and `Skip` skips the task when its function returns `true`. If you add several `When` functions, the task runs only when every one of them returns `true`. A function that returns an error fails the task. For example, this task skips Christmas Day: -->
`When`은 지정한 함수가 `true`를 반환할 때만 작업을 실행하고, `Skip`은 함수가 `true`를 반환하면 건너뜁니다. `When` 함수를 여러 개 추가하면 모두 `true`를 반환해야 작업이 실행됩니다. 함수가 오류를 반환하면 작업이 실패합니다. 예를 들어 다음 작업은 크리스마스에 실행하지 않습니다.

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
스케줄러는 모든 시간을 UTC 기준으로 평가합니다. 일광 절약 시간제 전환에도 작업이 현지 시간대를 따라야 한다면(예: 연중 시카고 시간으로 오전 8:00에 보고서를 보내는 경우), 가능한 두 UTC 시각을 모두 예약하고 `When` 조건 함수에서 현지 시각을 확인하세요:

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
기본적으로 작업은 이전 실행이 진행 중이어도 시작합니다. 이전 실행이 끝나지 않았다면 새 실행을 건너뛰려면 `WithoutOverlapping`을 사용하세요.

```go
s.Command("emails:send").EveryMinute().WithoutOverlapping()
```

<!-- `WithoutOverlapping` holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, like the [`database` store](cache.md#the-database-store) with its lock table. The `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. If you use a lock with the `memory` store, `schedule:list` warns you. -->
`WithoutOverlapping`는 작업이 실행되는 동안 [cache](cache.md)에 잠금을 유지합니다. 각 `schedule:run`는 별도의 프로세스이므로, 잠금에는 잠금 테이블이 있는 [`database` store](cache.md#the-database-store)처럼 모든 프로세스가 공유하는 저장소가 필요합니다. `memory` 저장소는 하나의 프로세스 내부에 잠금을 보관하므로 다음 분의 `schedule:run`는 이를 확인할 수 없습니다. `memory` 저장소에서 잠금을 사용하면 `schedule:list`가 경고를 표시합니다.

<!-- If your default cache store isn't one that every process shares, you may keep the scheduler's locks in another store with `UseCache`. Pass it a store from [`cache.Use`](cache.md#using-several-stores), and every task's locks go there: -->
기본 캐시 저장소가 모든 프로세스에서 공유하는 저장소가 아니라면, `UseCache`를 사용해 스케줄러의 잠금을 다른 저장소에 보관할 수 있습니다. [`cache.Use`](cache.md#using-several-stores)에서 가져온 저장소를 전달하면 모든 작업의 잠금이 해당 저장소에 보관됩니다:

```go
func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.UseCache(cache.Use("database"))

	s.Command("emails:send").EveryMinute().WithoutOverlapping()
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `WithoutOverlappingFor` with a length longer than the task's longest run: -->
비정상 종료로 잠금이 남는 경우에 대비해 잠금은 24시간 후에 만료됩니다. 더 짧은 시간을 지정하려면 작업의 최대 실행 시간보다 긴 기간을 `WithoutOverlappingFor`에 지정하세요:

```go
s.Call("prune-recent-users", pruneRecentUsers).EveryMinute().WithoutOverlappingFor(10 * time.Minute)
```

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
비정상 종료로 작업 잠금이 남았다면 `schedule:clear-cache` 명령어로 모든 작업의 중복 실행 방지 잠금을 해제할 수 있습니다. 실행 중인 작업의 잠금도 해제하므로 비정상 종료에서 복구할 때만 실행하세요.

```shell
laravel schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. For example, if three servers run the scheduler, your Friday evening report is generated three times. `OnOneRunner` lets only one server run the task each minute: -->
여러 서버에서 `schedule:run`을 실행하면 모든 서버가 모든 작업을 실행합니다. 예를 들어 세 서버가 스케줄러를 실행하면 금요일 저녁 보고서가 세 번 생성됩니다. `OnOneRunner`는 매분 한 서버만 작업을 실행하게 합니다.

```go
s.Command("reports:generate").Fridays().At("17:00").OnOneRunner()
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the other servers skip the task. Every server must share the same cache store, so set the store up as [preventing overlap](#preventing-overlap) describes. -->
작업에 먼저 도달한 서버가 해당 분의 잠금을 캐시에서 획득하고 다른 서버는 작업을 건너뜁니다. 모든 서버가 같은 캐시 저장소를 공유해야 하므로 [preventing overlap](#preventing-overlap)에 설명된 대로 저장소를 설정하세요.

<!-- `OnOneRunner` doesn't stop a long task from overlapping the next minute's run, so combine it with `WithoutOverlapping` when a run may last longer than a minute. -->
`OnOneRunner`는 오래 걸리는 작업이 다음 분의 실행과 겹치는 것을 막지 않습니다. 실행이 1분을 넘을 수 있다면 `WithoutOverlapping`과 함께 사용하세요.

<a name="naming-tasks"></a>
<!-- ### Naming tasks -->
### Naming tasks

<!-- Servers recognize a task by its name, its schedule, and the command it runs. A job's task is named after the job's type, so if you schedule one job type several times with different values, give each task its own name with `Name`. Otherwise, the servers can't tell the tasks apart, and only one of them runs: -->
서버는 작업 이름, 일정, 실행하는 명령어로 작업을 구분합니다. 잡 작업의 이름은 잡 타입을 따릅니다. 같은 잡 타입을 값만 바꿔 여러 번 예약한다면 `Name`으로 각 작업에 고유한 이름을 지정하세요. 그렇지 않으면 서버가 작업들을 구분할 수 없어 하나만 실행합니다.

```go
s.Job(jobs.SendDigest{Plan: "pro"}).Name("pro-digest").Daily().OnOneRunner()
s.Job(jobs.SendDigest{Plan: "free"}).Name("free-digest").Daily().OnOneRunner()
```

<a name="running-tasks-in-order"></a>
<!-- ## Running tasks in order -->
## Running tasks in order

<!-- Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. Sometimes a later task needs an earlier one's results, such as sending statements only after the accounts are reconciled. Mark the earlier task `Blocking`, and the tasks defined after it wait for it to finish: -->
실행할 작업들은 정의한 순서대로 시작하지만 동시에 실행되므로 완료 순서는 달라질 수 있습니다. 계정 정산이 끝난 뒤에만 명세서를 발송하는 것처럼 뒤 작업에 앞 작업의 결과가 필요할 수 있습니다. 앞 작업에 `Blocking`을 지정하면 그 뒤에 정의한 작업들이 완료를 기다립니다.

```go
s.Command("reports:generate").Hourly()
s.Command("accounts:reconcile").Hourly().Blocking()
s.Command("statements:send").Hourly()
```

<!-- Here, `statements:send` waits for `accounts:reconcile` to finish, but `accounts:reconcile` doesn't wait for `reports:generate`, which started before it. If several steps must always run together, put them in one function or command. -->
여기서 `statements:send`는 `accounts:reconcile`이 끝나기를 기다리지만, `accounts:reconcile`은 먼저 시작한 `reports:generate`를 기다리지 않습니다. 여러 단계가 항상 함께 실행되어야 한다면 하나의 함수나 명령어에 넣으세요.

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts `schedule:run` at most once a minute, but a scheduled task may run as often as every second: -->
cron은 `schedule:run`을 최대 매분 한 번 시작하지만, 예약된 작업은 매초 실행할 수도 있습니다.

```go
s.Command("orders:sync").EveryTenSeconds()
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `EveryTenSeconds().Weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips that repeat. Keep sub-minute tasks short by [scheduling a queued job](#scheduling-queued-jobs) for longer work, and use [`OnOneRunner`](#running-on-one-runner) when several servers run the scheduler. -->
1분 미만 주기 작업의 실행 시점이 되면, `schedule:run`는 해당 분의 남은 시간 동안 계속 실행되며 그 안에서 작업을 반복합니다. 다른 주기 메서드는 여전히 실행할 분을 선택하므로, `EveryTenSeconds().Weekdays()`는 평일에만 반복됩니다. 이전 실행이 아직 진행 중일 때 다음 반복 실행 시점이 되면 스케줄러는 해당 반복을 건너뜁니다. 오래 걸리는 작업에는 [scheduling a queued job](#scheduling-queued-jobs) 방식을 사용해 1분 미만 주기 작업을 짧게 유지하고, 여러 서버에서 스케줄러를 실행할 때는 [`OnOneRunner`](#running-on-one-runner)를 사용하세요.

<!-- For work that repeats inside each server process (like flushing counts buffered in memory), use a [tick](tasks.md#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
각 서버 프로세스 내부에서 반복되는 작업(예: 메모리에 버퍼링된 카운트 플러시)에는 대신 [tick](tasks.md#ticks)을 사용하세요. 틱은 `serve` 내부에서 실행되며 cron 항목이 필요하지 않습니다.

<a name="interrupting-sub-minute-tasks"></a>
<!-- ### Interrupting sub-minute tasks -->
### Interrupting sub-minute tasks

<!-- Because `schedule:run` keeps running for the rest of the minute when a sub-minute task is due, a run that started before you deployed keeps repeating its tasks with your previous build until the minute ends. To stop it sooner, add the `schedule:interrupt` command to your deployment script, after the new binary is in place: -->
1분 미만 주기의 작업이 있으면 `schedule:run`이 그 분의 남은 시간에도 실행되므로, 배포 전에 시작한 실행은 해당 분이 끝날 때까지 이전 빌드로 작업을 반복합니다. 더 일찍 멈추려면 배포 스크립트에서 새 바이너리를 배치한 뒤 `schedule:interrupt` 명령어를 실행하도록 추가하세요.

```shell
./app schedule:interrupt
```

<!-- Each `schedule:run` in progress, on every server, notices the signal within a second. It starts no more repeats, waits for the tasks already running to finish, and exits. The next minute's `schedule:run` uses your new binary. The signal travels through the same cache store as the scheduler's [overlap locks](#preventing-overlap), so that store must be one every process shares, like `database` or `redis`, rather than `memory`. -->
모든 서버에서 실행 중인 각 `schedule:run`는 1초 이내에 신호를 감지합니다. 더 이상 반복 실행을 시작하지 않고, 이미 실행 중인 작업이 완료되기를 기다린 후 종료합니다. 다음 분의 `schedule:run`는 새 바이너리를 사용합니다. 신호는 스케줄러의 [overlap locks](#preventing-overlap)와 동일한 캐시 저장소를 통해 전달되므로, 해당 저장소는 `memory`가 아니라 `database` 또는 `redis`처럼 모든 프로세스가 공유하는 저장소여야 합니다.

<a name="task-output"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards what a command, program, or shell command prints. To keep the output, use `SendOutputTo`, which replaces a file's contents with the output, or `AppendOutputTo`, which adds the output to the end of a file. A relative path starts at your application's base directory, and the file's directory must already exist: -->
스케줄러는 명령어, 프로그램, 셸 명령어의 출력을 버립니다. 출력을 보관하려면 파일 내용을 출력으로 바꾸는 `SendOutputTo`나 파일 끝에 덧붙이는 `AppendOutputTo`를 사용하세요. 상대 경로는 애플리케이션의 기본 디렉터리를 기준으로 하며, 파일을 담을 디렉터리는 미리 존재해야 합니다.

```go
s.Command("emails:send").Daily().SendOutputTo("storage/logs/emails.log")

s.Command("emails:send").Daily().AppendOutputTo("storage/logs/emails.log")
```

<!-- A function or a job has no output to capture, so write [log](logging.md) entries from it instead. -->
함수나 잡에는 캡처할 출력이 없으므로 대신 내부에서 [log](logging.md)를 기록하세요.

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- Sometimes you need to know how a task went, for example to alert someone when a nightly import fails. You may run code before a task with `Before`, and after the task with `After`, `OnSuccess`, and `OnFailure`. A task fails when it returns an error, panics, or exits with a status other than 0. If a `Before` hook fails, the task doesn't run. The other hooks receive a `schedule.Result`, which holds the task's `Err`, `ExitCode`, `Duration`, and the path of its `Output` file: -->
야간 가져오기가 실패했을 때 누군가에게 알림을 보내는 경우처럼, 작업이 어떻게 진행되었는지 알아야 할 때가 있습니다. `Before`로 작업 전에 코드를 실행하고, `After`, `OnSuccess`, `OnFailure`로 작업 후에 코드를 실행할 수 있습니다. 작업이 오류를 반환하거나, 패닉을 일으키거나, 0 이외의 상태로 종료되면 작업이 실패합니다. `Before` 훅이 실패하면 작업이 실행되지 않습니다. 다른 훅은 `schedule.Result`을 받으며, 여기에는 작업의 `Err`, `ExitCode`, `Duration` 및 `Output` 파일의 경로가 들어 있습니다:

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
작업이 `SendOutputTo` 또는 `AppendOutputTo`로 파일에 출력하면 `result.Output`은 애플리케이션 기본 디렉터리와 결합한 파일 경로를 담으므로 훅에서 파일을 읽을 수 있습니다. 예를 들어 다음 훅은 보고서 출력을 [file storage](filesystem.md)로 복사하며, 메모리에 전부 읽는 대신 파일을 스트리밍합니다.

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
출력을 이메일에 첨부하려면 경로를 [`mail.AttachFile`](mail.md#attachments)에 전달하세요.

<!-- Inside an `After` hook, which runs whether or not the task succeeded, call `result.Succeeded()` to check whether the task finished cleanly. Like a scheduled function, each hook receives a `ctx` that carries your application, so it may reach your services with `services.From(ctx)`. -->
성공 여부와 관계없이 실행되는 `After` 훅 안에서는 `result.Succeeded()`로 작업이 정상 완료되었는지 확인하세요. 예약된 함수처럼 각 훅은 애플리케이션을 담은 `ctx`를 받으므로 `services.From(ctx)`로 서비스에 접근할 수 있습니다.

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Hooks handle one task at a time. To handle every task's failures in one place (like reporting them all to your team's chat), listen for the [events](events.md) that the scheduler dispatches from the `schedule` package as tasks run: -->
훅은 한 번에 하나의 작업을 처리합니다. 모든 작업의 실패를 한곳에서 처리하려면(예: 팀 채팅에 모두 보고), 작업이 실행될 때 스케줄러가 디스패치하는 `schedule` 패키지의 [events](events.md)을 수신하세요:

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
| `TaskSkipped` | 실행 시간이 된 작업이 `When` 또는 `Skip` 함수, 다른 러너 또는 중복 실행 잠금으로 인해 실행되지 않을 때. |
| `TaskFailed` | 작업, 검사, 잠금 또는 훅이 실패할 때. |

<!-- Define a [listener](events.md#defining-listeners) in your `listeners` package to alert you when any task fails: -->
어떤 작업이든 실패하면 알림을 받도록 `listeners` 패키지에 [listener](events.md#defining-listeners)를 정의하세요.

```go
func ReportFailedTask(ctx context.Context, e schedule.TaskFailed) error {
	slog.ErrorContext(ctx, "A scheduled task failed.", "task", e.Result.Task.Name, "error", e.Result.Err)

	return nil
}
```

<!-- To register the listener, add `laravel.Listen(ReportFailedTask)` to `listeners.All`. To learn more about listeners, check out the [events guide](events.md#registering-listeners). -->
리스너를 등록하려면 `listeners.All`에 `laravel.Listen(ReportFailedTask)`를 추가하세요. 자세한 내용은 [events guide](events.md#registering-listeners)를 참고하세요.

<!-- While a task runs, Laravel adds the task's name to every line you log with the task's `ctx`, as a `task` field, so you may find a task's lines in your logs without logging its name yourself: -->
작업 실행 중 Laravel은 작업의 `ctx`로 기록하는 모든 로그 줄에 작업 이름을 `task` 필드로 추가합니다. 따라서 직접 이름을 기록하지 않아도 로그에서 해당 작업의 줄을 찾을 수 있습니다.

```text
level=INFO msg="Sent the emails." duration=1.204s task=emails:send
```

<!-- To learn more about the fields Laravel adds to log lines, check out the logging guide's section on [commands, jobs, and scheduled tasks](logging.md#command-context). -->
Laravel이 로그 줄에 추가하는 필드에 관한 자세한 내용은 로깅 가이드의 [commands, jobs, and scheduled tasks](logging.md#command-context)를 참고하세요.

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, like a report it generates every morning. The package schedules them from its `Register` method with `app.Schedule`, and Laravel defines them before the application's own schedule: -->
패키지는 매일 아침 생성하는 보고서와 같은 자체 작업을 포함할 수 있습니다. 패키지는 `Register` 메서드에서 `app.Schedule`을 사용하여 이러한 작업을 예약하며, Laravel은 애플리케이션 자체 일정보다 먼저 이러한 작업을 정의합니다:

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
여기서 `GenerateReport`는 패키지의 명령어입니다. 패키지 작성에 관한 자세한 내용은 [package guide](packages.md)를 참고하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- The scheduler only decides when your tasks run, so your tests don't need to run it. Each task is a command, a job, or a function, and you may test each of those directly with the test client. For each one, write the test you'd write if nothing scheduled it. -->
스케줄러는 작업 실행 시점만 결정하므로 테스트에서 실행할 필요는 없습니다. 각 작업은 명령어, 잡 또는 함수이며 테스트 클라이언트로 각각 직접 테스트할 수 있습니다. 일정이 없는 경우와 같은 방식으로 각 테스트를 작성하세요.

<!-- A function written inline in `Schedule` can't be called from a test, so give the function you pass to `Call` a name of its own, and schedule it by that name. For example, the nightly cleanup from [Defining schedules](#defining-schedules) might move into a `PruneRecentUsers` function in `commands/schedule.go`: -->
`Schedule` 안에 인라인으로 작성한 함수는 테스트에서 호출할 수 없습니다. 따라서 `Call`에 전달할 함수에 별도 이름을 붙이고 그 이름으로 예약하세요. 예를 들어 [Defining schedules](#defining-schedules)의 야간 정리를 `commands/schedule.go`의 `PruneRecentUsers` 함수로 옮길 수 있습니다.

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
그런 다음 테스트에서는 테스트용 애플리케이션과 데이터베이스를 담은 테스트 클라이언트의 컨텍스트로 함수를 호출합니다.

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
예약된 명령어를 테스트하려면 콘솔 가이드의 [testing commands](console.md#testing-commands)처럼 `client.Command`로 명령줄을 실행하세요. 예약된 잡은 큐 가이드의 [testing a job](queues.md#testing-a-job)처럼 `client.Attempt`로 한 번의 실행을 테스트하세요.

```go
client.Command("emails:send Taylor --force").AssertSuccessful()
client.Attempt(jobs.SendWeeklyDigest{}).AssertSucceeded()
```

<!-- If your task's work depends on the date, such as a report that covers the previous month, [travel](testing.md#time-travel) to that date before you call the function, command, or job. To check when each task runs, run [`schedule:list`](#listing-tasks), which shows every task's next run time. -->
지난달을 대상으로 하는 보고서처럼 작업 내용이 날짜에 따라 달라진다면 함수, 명령어, 잡을 호출하기 전에 해당 날짜로 [travel](testing.md#time-travel)하세요. 각 작업의 실행 시점을 확인하려면 모든 작업의 다음 실행 시각을 보여 주는 [`schedule:list`](#listing-tasks)를 실행하세요.
