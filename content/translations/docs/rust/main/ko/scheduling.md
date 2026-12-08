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
애플리케이션의 일부 작업은 요청에 대한 응답이 아니라 정해진 시간에 수행됩니다. 주간 요약을 보내거나 매일 밤 오래된 레코드를 삭제하는 작업이 그 예입니다. 과거에는 이러한 작업마다 서버에 cron 항목을 작성했을 수 있습니다. 그러면 일정이 소스 관리 시스템이 아닌 서버에 존재하게 되며, 일정을 확인하거나 변경하려면 서버에 로그인해야 합니다.

<!-- Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute. -->
Laravel의 스케줄러를 사용하면 애플리케이션 코드에서 실행할 명령 옆에 일정을 정의할 수 있습니다. 일정은 코드 검토를 거쳐 애플리케이션의 나머지 부분과 함께 배포되며, 서버에는 매분 스케줄러를 실행하는 cron 항목 하나만 있으면 됩니다.

<a name="defining-schedules"></a>
<!-- ## Defining schedules -->
## Defining schedules

<!-- The skeleton defines its schedule in the `schedule` function in `src/console/mod.rs`. Laravel finds the `#[schedule::tasks]` function in your application on its own, so you don't register it anywhere. To get started, this schedule calls an async function every day at midnight to clear a table: -->
스켈레톤은 `src/console/mod.rs`의 `schedule` 함수에 일정을 정의합니다. Laravel은 애플리케이션에서 `#[schedule::tasks]` 함수를 자동으로 찾으므로 어디에도 등록할 필요가 없습니다. 시작 예제로, 다음 일정은 매일 자정에 비동기 함수를 호출하여 테이블을 비웁니다:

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
콜백은 `()` 또는 `laravel::Result<()>`을 반환하는 비동기 함수나 클로저일 수 있습니다. 또한 서비스를 `Inject<T>`로, [config sections](configuration.md#your-own-config-sections)을 `Section<T>`로 받을 수 있으며, 스케줄러는 작업이 실행될 때마다 이를 해결합니다. 각 실행에는 새로운 [application context](context.md)이 제공되므로 구성, 서비스, 오류 보고가 핸들러에서와 동일하게 작동합니다. 일정 자체가 구성에 의존하는 경우, 다음 섹션에서 보여 주듯이 `schedule` 함수는 애플리케이션의 `&Config`을 두 번째 인자로 받을 수 있습니다.

<a name="scheduling-commands-and-programs"></a>
<!-- ### Scheduling commands and programs -->
### Scheduling commands and programs

<!-- Besides callbacks, you may schedule your own [console commands](console.md#writing-commands) and other programs. `command` runs one of your commands in a new process of your application. Write the command line as you'd type it in a terminal. The scheduler splits it into words the way a shell does, but it doesn't run a shell, so `$HOME` and `*` stay as written: -->
콜백 외에도 직접 만든 [console commands](console.md#writing-commands) 및 다른 프로그램의 실행을 예약할 수 있습니다. `command`은 애플리케이션의 새 프로세스에서 명령 중 하나를 실행합니다. 터미널에 입력하듯이 명령줄을 작성하세요. 스케줄러는 셸과 같은 방식으로 명령줄을 단어로 나누지만 셸을 실행하지는 않으므로, `$HOME` 및 `*`은 작성된 그대로 유지됩니다:

```rust
schedule.command("emails:send Taylor --force").daily_at("08:00");
```

<!-- When your code computes an argument, such as a value from configuration, pass it with `args` instead. `args` adds its values after the command line's own arguments, exactly as given, so spaces, quotes, and `$` need no escaping. `exec` runs another program and takes its arguments the same way: -->
코드에서 구성의 값과 같은 인자를 계산하는 경우에는 대신 `args`으로 전달하세요. `args`은 명령줄 자체의 인자 뒤에 값을 주어진 그대로 추가하므로 공백, 따옴표, `$`을 이스케이프할 필요가 없습니다. `exec`은 다른 프로그램을 실행하며 같은 방식으로 인자를 받습니다:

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
파이프나 리디렉션이 포함된 셸 명령줄을 실행하려면 `shell`을 사용하세요:

```rust
schedule.shell("node scripts/report.js | gzip > storage/report.gz").daily();
```

<!-- Pass `shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there. -->
`shell`에는 직접 작성한 명령줄만 전달하고, 사용자 입력은 절대 전달하지 마세요. 모든 프로세스는 애플리케이션의 기본 디렉터리에서 실행되므로 상대 경로는 이 디렉터리를 기준으로 합니다.

<a name="scheduling-queued-jobs"></a>
<!-- ### Scheduling queued jobs -->
### Scheduling queued jobs

<!-- A callback runs inside the `schedule:run` process, so a deploy or a crash can stop it partway through. For work that takes more than a few seconds, [dispatch a queued job](queues.md#dispatching-jobs) from the callback, and let a queue worker run it: -->
콜백은 `schedule:run` 프로세스 안에서 실행되므로 배포나 비정상 종료로 인해 실행 도중 중단될 수 있습니다. 몇 초 이상 걸리는 작업은 콜백에서 [dispatch a queued job](queues.md#dispatching-jobs)하고, 큐 워커가 실행하도록 하세요:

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
`schedule:run` 명령은 현재 분에 실행하도록 예정된 모든 작업을 시작합니다. 서버에 배포된 애플리케이션의 바이너리를 사용하여 이 명령을 매분 실행하는 cron 항목 하나를 추가하세요:

```cron
* * * * * cd /path/to/your-app && ./your-app schedule:run >> /dev/null 2>&1
```

<!-- Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. When a task fails, the scheduler reports the error to your [exception handler](errors.md#reporting-errors) and still runs the other tasks. The scheduler doesn't catch up on minutes it missed, such as while the server was down. -->
실행 시점이 된 작업들은 동시에 실행되며, `schedule:run`는 모든 작업이 끝날 때까지 기다린 후 종료됩니다. 작업이 실패하면 스케줄러는 오류를 [exception handler](errors.md#reporting-errors)에 보고하고 다른 작업도 계속 실행합니다. 서버가 중단되어 있던 동안처럼 실행을 놓친 분에 해당하는 작업을 스케줄러가 나중에 실행하지는 않습니다.

<a name="running-the-scheduler-locally"></a>
<!-- ### Running the scheduler locally -->
### Running the scheduler locally

<!-- You usually won't add a cron entry on your local machine. Run `schedule:work` instead. It runs `schedule:run` at the start of every minute and shows its output until you stop it: -->
일반적으로 로컬 머신에는 cron 항목을 추가하지 않습니다. 대신 `schedule:work`를 실행하세요. 매분 시작 시 `schedule:run`를 실행하며, 중지할 때까지 출력을 표시합니다:

```shell
cargo run -- schedule:work
```

<a name="listing-tasks"></a>
<!-- ### Listing tasks -->
### Listing tasks

<!-- To see every task with its schedule and next run time in UTC, run `schedule:list`. Add `-v` to include each process's full command line, or `--json` for output that other tools can read: -->
모든 작업의 일정과 UTC 기준 다음 실행 시간을 보려면 `schedule:list`를 실행하세요. 각 프로세스의 전체 명령줄을 포함하려면 `-v`를, 다른 도구가 읽을 수 있는 형식으로 출력하려면 `--json`를 추가하세요:

```shell
cargo run -- schedule:list
```

<a name="frequencies-and-constraints"></a>
<!-- ## Frequencies and constraints -->
## Frequencies and constraints

<!-- A task runs every minute unless you give it another frequency. You may choose any of these: -->
다른 실행 주기를 지정하지 않으면 작업은 매분 실행됩니다. 다음 중 원하는 주기를 선택할 수 있습니다:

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
| 메서드 | 실행 일정 |
| --- | --- |
| `cron("*/5 8-17 * * MON-FRI")` | 사용자 지정 5필드 cron 표현식 |
| `every_second()`, `every_five_seconds()`, `every_thirty_seconds()` 등 | [sub-minute tasks](#sub-minute-tasks)의 설명대로 매분 여러 번 |
| `every_minute()` | 매분 |
| `every_two_minutes()`, `every_five_minutes()`, `every_fifteen_minutes()` 등 | 몇 분마다 |
| `hourly()`, `hourly_at(17)` | 매시간 0분 또는 지정한 분에 |
| `every_two_hours()`, `every_six_hours()` 등 | 자정을 기준으로 몇 시간마다 |
| `daily()`, `daily_at("13:00")` | 매일 자정 또는 지정된 시간에 |
| `twice_daily(1, 13)`, `twice_daily_at(1, 13, 15)` | 매일 지정된 두 시각의 0분 또는 지정된 분에 |
| `weekly()`, `weekly_on(1, "08:00")` | 일요일 자정 또는 지정한 요일과 시간 |
| `monthly()`, `monthly_on(4, "15:00")` | 첫날 자정 또는 지정한 날짜와 시간 |
| `days_of_month([1, 10, 20])` | 매월 지정된 날짜의 자정 |
| `twice_monthly(1, 16, "13:00")` | 매월 두 날짜의 지정된 시간에 |
| `last_day_of_month("15:00")` | 매월 마지막 날, 지정된 시간에 |
| `quarterly()`, `quarterly_on(4, "14:00")` | 1월, 4월, 7월, 10월의 첫날 자정 또는 해당 월의 지정된 날짜와 시간 |
| `yearly()`, `yearly_on(6, 1, "17:00")` | 1월 1일 자정 또는 지정된 월, 일 및 시간 |

<!-- You may narrow a frequency to certain days of the week with `weekdays`, `weekends`, or `mondays` through `sundays`. `days([0, 3])` picks days by number, counting Sunday as 0, and `at("13:00")` sets the time of day. This task runs every Monday at 13:00: -->
`weekdays`, `weekends` 또는 `mondays`부터 `sundays`까지의 메서드로 실행 주기를 특정 요일로 제한할 수 있습니다. `days([0, 3])`는 일요일을 0으로 세어 번호로 요일을 선택하고, `at("13:00")`는 하루 중 실행 시간을 설정합니다. 이 작업은 매주 월요일 13:00에 실행됩니다:

```rust
schedule.command("reports:generate").weekly().mondays().at("13:00");
```

<a name="additional-constraints"></a>
<!-- ### Additional constraints -->
### Additional constraints

<!-- `between` runs a task only within a window of time, and `unless_between` skips it within one. Both include the end times, and the window may cross midnight, such as `23:00` to `04:00`: -->
`between`는 지정된 시간대에만 작업을 실행하고, `unless_between`는 해당 시간대에 작업을 건너뜁니다. 둘 다 종료 시각을 포함하며, 시간대는 `23:00`부터 `04:00`까지처럼 자정을 넘길 수 있습니다:

```rust
schedule.command("emails:send").hourly().between("08:00", "17:00");
```

<!-- `environments` runs a task only in the given [environments](configuration.md#determining-the-current-environment), as `APP_ENV` sets them: -->
`environments`는 `APP_ENV`로 설정한 지정된 [environments](configuration.md#determining-the-current-environment)에서만 작업을 실행합니다:

```rust
schedule.command("emails:send").daily().environments(["staging", "production"]);
```

<!-- `when` runs a task only when an async predicate returns `true`, and `skip` skips the task when one does. A predicate returns `bool` or `laravel::Result<bool>`, and may take services as `Inject<T>` and config sections as `Section<T>`. When you add several `when` predicates, the task runs only if they all return `true`: -->
`when`는 비동기 조건식이 `true`를 반환할 때만 작업을 실행하고, `skip`는 비동기 조건식이 해당 값을 반환하면 작업을 건너뜁니다. 조건식은 `bool` 또는 `laravel::Result<bool>`를 반환하며, 서비스를 `Inject<T>`로, 설정 섹션을 `Section<T>`로 받을 수 있습니다. 여러 `when` 조건식을 추가하면 모두 `true`를 반환할 때만 작업이 실행됩니다:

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
스케줄러는 모든 시간을 UTC로 해석하며, 다른 시간대를 선택할 수 없습니다. 보고서를 연중 시카고 시간으로 8:00에 보내야 한다고 가정해 보겠습니다. 이는 여름에는 UTC 13:00이고 겨울에는 UTC 14:00입니다. 두 UTC 시각 모두에 실행을 예약하고, 현지 시각을 확인하는 `when` 조건식을 추가하세요:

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
기본적으로 작업은 이전 실행이 아직 진행 중이어도 시작됩니다. 이전 실행이 진행 중일 때 실행을 건너뛰려면 `without_overlapping`를 사용하세요:

```rust
schedule.command("emails:send").every_minute().without_overlapping();
```

<!-- `without_overlapping` helps most with tasks whose run time varies, when you can't predict how long a run will take. It holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, such as `database` or `redis`. The default `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it. -->
`without_overlapping`는 실행 시간이 일정하지 않아 실행에 얼마나 걸릴지 예측할 수 없는 작업에 가장 유용합니다. 작업이 실행되는 동안 [cache](cache.md)에 잠금을 유지합니다. 각 `schedule:run`는 별도의 프로세스이므로 잠금에는 `database` 또는 `redis`처럼 모든 프로세스가 공유하는 저장소가 필요합니다. 기본 `memory` 저장소는 하나의 프로세스 내부에 잠금을 보관하므로 다음 분에 실행되는 `schedule:run`는 해당 잠금을 볼 수 없습니다.

<!-- If your default store isn't shared, choose another for the scheduler with `use_cache`, which applies to every task in the schedule. The `database` store needs its [lock table](cache.md#the-database-lock-table): -->
기본 저장소가 공유되지 않는다면 `use_cache`로 스케줄러에 사용할 다른 저장소를 선택하세요. 이 설정은 스케줄의 모든 작업에 적용됩니다. `database` 저장소에는 해당 저장소의 [lock table](cache.md#the-database-lock-table)이 필요합니다:

```rust
#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.use_cache("database");

    schedule.command("emails:send").every_minute().without_overlapping();
}
```

<!-- The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `without_overlapping_for`, and pick a length longer than the task's longest run: -->
비정상 종료로 잠금이 남는 경우에 대비해 잠금은 24시간 후에 만료됩니다. 더 짧은 시간을 지정하려면 `without_overlapping_for`을 사용하고, 작업의 최장 실행 시간보다 긴 시간을 선택하세요:

```rust
use laravel::time::ToSpan;

schedule
    .call(prune_recent_users)
    .name("prune-recent-users")
    .every_minute()
    .without_overlapping_for(10.minutes());
```

<!-- A callback that uses `without_overlapping` needs a `name`, because the scheduler names the lock after the task. The application doesn't start without one. -->
`without_overlapping`을 사용하는 콜백에는 `name`이 필요합니다. 스케줄러가 작업 이름을 기준으로 잠금 이름을 지정하기 때문입니다. 이것이 없으면 애플리케이션이 시작되지 않습니다.

<!-- If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running: -->
비정상 종료로 작업의 잠금이 남으면 `schedule:clear-cache` 명령으로 모든 작업의 중복 실행 방지 잠금을 해제할 수 있습니다. 아직 실행 중인 작업의 잠금도 해제하므로 비정상 종료에서 복구할 때만 실행하세요:

```shell
cargo run -- schedule:clear-cache
```

<a name="running-on-one-runner"></a>
<!-- ## Running on one runner -->
## Running on one runner

<!-- When `schedule:run` runs on several servers, every server runs every task. Say you generate a report every Friday night, and three servers run the scheduler. You get three reports. `on_one_runner` makes sure that only one server runs the task each minute: -->
`schedule:run`이 여러 서버에서 실행되면 모든 서버가 모든 작업을 실행합니다. 매주 금요일 밤에 보고서를 생성하고 서버 세 대에서 스케줄러를 실행한다고 가정해 보세요. 보고서가 세 개 생성됩니다. `on_one_runner`은 매분 서버 한 대만 작업을 실행하도록 보장합니다:

```rust
schedule.command("reports:generate").fridays().at("17:00").on_one_runner();
```

<!-- The first server to reach the task takes a lock in your cache for that minute, and the others skip the task. Every server must share the same cache store, so set it up as [preventing overlap](#preventing-overlap) describes. -->
작업에 가장 먼저 도달한 서버가 해당 분에 대한 잠금을 캐시에 획득하고, 나머지 서버는 작업을 건너뜁니다. 모든 서버가 동일한 캐시 저장소를 공유해야 하므로 [preventing overlap](#preventing-overlap)에 설명된 대로 설정하세요.

<!-- `on_one_runner` doesn't stop a long task from overlapping the next minute's run, so combine it with `without_overlapping` when a run may last longer than a minute. -->
`on_one_runner`은 오래 걸리는 작업이 다음 분의 실행과 겹치는 것을 막지 않으므로, 실행이 1분 넘게 지속될 수 있다면 `without_overlapping`과 함께 사용하세요.

<a name="naming-tasks"></a>
<!-- ### Naming tasks -->
### Naming tasks

<!-- Servers recognize a task by its name, schedule, and the command it runs. A callback that uses `on_one_runner` needs a `name`, because a function's type name can change between builds. When you schedule the same callback several times with different values, give each one its own name: -->
서버는 작업의 이름, 일정, 실행하는 명령으로 작업을 식별합니다. `on_one_runner`을 사용하는 콜백에는 `name`이 필요합니다. 함수의 타입 이름이 빌드마다 달라질 수 있기 때문입니다. 동일한 콜백을 서로 다른 값으로 여러 번 예약할 때는 각각 고유한 이름을 지정하세요:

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
실행할 시간이 된 작업은 정의한 순서대로 시작되지만 동시에 실행되므로 어떤 순서로든 완료될 수 있습니다. 특정 작업 뒤의 작업들이 해당 작업이 끝날 때까지 기다려야 한다면, 해당 작업에 `sequential`을 지정하세요:

```rust
schedule.command("reports:generate").hourly();
schedule.command("accounts:reconcile").hourly().sequential();
schedule.command("statements:send").hourly();
```

<!-- Here, `statements:send` waits for reconciliation to finish, but reconciliation doesn't wait for the report that started before it. If several steps must always run together, put them in one callback or command. -->
여기서 `statements:send`는 대사 작업이 끝날 때까지 기다리지만, 대사 작업은 그보다 먼저 시작된 보고서 작업을 기다리지 않습니다. 여러 단계를 항상 함께 실행해야 한다면 하나의 콜백이나 명령에 넣으세요.

<a name="sub-minute-tasks"></a>
<!-- ## Sub-minute tasks -->
## Sub-minute tasks

<!-- Cron starts a command at most once a minute, but a scheduled task may run as often as every second: -->
Cron은 명령을 최대 1분에 한 번 시작하지만, 예약된 작업은 매초 실행할 수도 있습니다:

```rust
schedule.command("orders:sync").every_ten_seconds();
```

<!-- When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `every_ten_seconds().weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips it. Keep sub-minute tasks short by [dispatching a queued job](#scheduling-queued-jobs) for longer work, and use [`on_one_runner`](#running-on-one-runner) when several servers run the scheduler. -->
1분 미만 간격의 작업을 실행할 시간이 되면 `schedule:run`는 해당 분의 남은 시간 동안 계속 실행되며 그 안에서 작업을 반복합니다. 다른 실행 주기 메서드는 여전히 실행할 분을 선택하므로 `every_ten_seconds().weekdays()`는 평일에만 반복됩니다. 이전 실행이 아직 진행 중일 때 다음 반복 실행 시간이 되면 스케줄러는 해당 실행을 건너뜁니다. 오래 걸리는 작업은 [dispatching a queued job](#scheduling-queued-jobs) 방식으로 처리하여 1분 미만 간격의 작업을 짧게 유지하고, 여러 서버에서 스케줄러를 실행할 때는 [`on_one_runner`](#running-on-one-runner)를 사용하세요.

<!-- Because `schedule:run` keeps running, a process that started before a deploy runs your old code until its minute ends. To stop it sooner, send it `SIGTERM` from your deploy script. It then stops starting repeats and waits for the runs in progress. -->
`schedule:run`가 계속 실행되므로 배포 전에 시작된 프로세스는 해당 분이 끝날 때까지 이전 코드를 실행합니다. 더 일찍 중지하려면 배포 스크립트에서 해당 프로세스에 `SIGTERM`를 보내세요. 그러면 새 반복 실행을 시작하지 않고 진행 중인 실행이 끝나기를 기다립니다.

<!-- For work that repeats inside each server process, such as flushing counts buffered in memory, use a [tick](tasks.md#ticks) instead. Ticks run inside `serve` and need no cron entry. -->
메모리에 버퍼링된 카운트를 플러시하는 것처럼 각 서버 프로세스 내부에서 반복되는 작업에는 대신 [tick](tasks.md#ticks)를 사용하세요. 틱은 `serve` 내부에서 실행되며 cron 항목이 필요하지 않습니다.

<a name="output-and-hooks"></a>
<!-- ## Task output -->
## Task output

<!-- The scheduler discards a process's output by default. To keep it, use `send_output_to`, which replaces a file's contents with the output, or `append_output_to`, which adds the output to the end of a file. Create the file's directory first: -->
스케줄러는 기본적으로 프로세스의 출력을 버립니다. 출력을 보관하려면 파일 내용을 출력으로 대체하는 `send_output_to` 또는 파일 끝에 출력을 추가하는 `append_output_to`를 사용하세요. 먼저 파일이 위치할 디렉터리를 만드세요:

```rust
schedule.command("emails:send").daily().send_output_to("storage/logs/emails.log");
```

<!-- A callback has no output to capture, so [log](logging.md) from callbacks instead. -->
콜백에는 캡처할 출력이 없으므로 콜백에서는 대신 [log](logging.md)를 사용하세요.

<a name="task-hooks"></a>
<!-- ## Task hooks -->
## Task hooks

<!-- You may run code before a task with `before`, and after it with `after`, `on_success`, and `on_failure`. A task fails when it returns an error, panics, or exits with a nonzero status. If a `before` hook fails, the task doesn't run. The other hooks receive an `Event<TaskResult>`, which holds the task's `error`, `exit_code`, `duration`, and `output` file: -->
`before`로 작업 전에 코드를 실행하고, `after`, `on_success`, `on_failure`로 작업 후에 코드를 실행할 수 있습니다. 작업이 오류를 반환하거나, 패닉이 발생하거나, 0이 아닌 상태로 종료되면 작업이 실패합니다. `before` 훅이 실패하면 작업은 실행되지 않습니다. 다른 훅은 작업의 `error`, `exit_code`, `duration` 및 `output` 파일을 담고 있는 `Event<TaskResult>`를 받습니다:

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
콜백과 마찬가지로 훅은 서비스를 `Inject<T>`로, 설정 섹션을 `Section<T>`로 받을 수 있습니다.

<a name="lifecycle-events"></a>
<!-- ## Events -->
## Events

<!-- The scheduler dispatches these [events](events.md) from `laravel::schedule::events` as tasks run. Listen for `ScheduledTaskFailed` to handle every task's failures in one place: -->
스케줄러는 작업이 실행될 때 `laravel::schedule::events`에서 이러한 [events](events.md)를 디스패치합니다. 모든 작업의 실패를 한곳에서 처리하려면 `ScheduledTaskFailed`를 수신하세요:

<!--
| Event | Dispatched when |
| --- | --- |
| `ScheduledTaskStarting` | A task starts. |
| `ScheduledTaskFinished` | A task and its hooks finish, whether or not the task succeeded. |
| `ScheduledTaskSkipped` | A due task doesn't run because of a `when` or `skip` predicate, another runner, or an overlap lock. |
| `ScheduledTaskFailed` | A task, predicate, lock, or hook fails. |
-->
| 이벤트 | 디스패치 시점 |
| --- | --- |
| `ScheduledTaskStarting` | 작업이 시작될 때. |
| `ScheduledTaskFinished` | 작업의 성공 여부와 관계없이 작업과 해당 훅이 완료되었을 때. |
| `ScheduledTaskSkipped` | 실행 시간이 된 작업이 `when` 또는 `skip` 조건식, 다른 실행기 또는 중복 실행 잠금으로 인해 실행되지 않을 때. |
| `ScheduledTaskFailed` | 작업, 조건식, 잠금 또는 훅이 실패할 때. |

<!-- While a task runs, every log line it writes carries the task's description as the `scheduled_task` [context](context.md) value. -->
작업이 실행되는 동안 작업이 기록하는 모든 로그 줄에는 작업의 설명이 `scheduled_task` [context](context.md) 값으로 포함됩니다.

<a name="scheduling-from-packages"></a>
<!-- ## Scheduling from packages -->
## Scheduling from packages

<!-- A package may ship tasks of its own, such as a report it generates every morning. It schedules them from its [service provider's](providers.md) `register` method: -->
패키지는 매일 아침 생성하는 보고서와 같은 자체 작업을 제공할 수 있습니다. 패키지는 자체 [service provider's](providers.md) `register` 메서드에서 이러한 작업을 예약합니다:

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
여기서 `ReportsProvider`는 패키지의 프로바이더이고, `GenerateReport`는 해당 프로바이더의 [command struct](console.md#command-structs)입니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test your schedule, [travel](testing.md#time-travel) to the minute a task should run, then run the scheduler: -->
스케줄을 테스트하려면 작업이 실행되어야 하는 분으로 [travel](testing.md#time-travel)한 다음 스케줄러를 실행하세요:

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
콜백과 프로그램은 평소대로 실행됩니다. 예약된 명령은 새 프로세스 대신 테스트 자체 프로세스에서 실행됩니다. 시간 이동은 `schedule:run`가 시작되는 분을 설정하지만, 1분 미만 간격의 반복 실행은 여전히 실제 시간으로 대기합니다.
