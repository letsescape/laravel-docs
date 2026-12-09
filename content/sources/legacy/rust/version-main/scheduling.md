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
- [Running tasks in order](#concurrent-tasks)
- [Sub-minute tasks](#sub-minute-tasks)
- [Task output](#output-and-hooks)
- [Task hooks](#task-hooks)
- [Events](#lifecycle-events)
- [Scheduling from packages](#scheduling-from-packages)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Some work in your application happens on a clock instead of in response to a request, such as sending a weekly digest or deleting stale records every night. In the past, you may have written a cron entry on your server for each of these tasks. Then your schedule lives on the server instead of in source control, and you have to log in to the server to see or change it.

Laravel's scheduler lets you define your schedule in your application's code, next to the commands it runs. The schedule goes through code review and deploys with the rest of your application, and your server needs only one cron entry, which runs the scheduler every minute.

<a name="defining-schedules"></a>
## Defining schedules

The skeleton defines its schedule in the `schedule` function in `src/console/mod.rs`. Laravel finds the `#[schedule::tasks]` function in your application on its own, so you don't register it anywhere. To get started, this schedule calls an async function every day at midnight to clear a table:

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

A callback may be an async function or closure that returns `()` or `laravel::Result<()>`. It may also take services as `Inject<T>` and [config sections](configuration.md#your-own-config-sections) as `Section<T>`, which the scheduler resolves each time the task runs. Each run gets a fresh [application context](context.md), so configuration, services, and error reporting work as they do in a handler. When the schedule itself depends on configuration, the `schedule` function may take the application's `&Config` as a second argument, as the next section shows.

<a name="scheduling-commands-and-programs"></a>
### Scheduling commands and programs

Besides callbacks, you may schedule your own [console commands](console.md#writing-commands) and other programs. `command` runs one of your commands in a new process of your application. Write the command line as you'd type it in a terminal. The scheduler splits it into words the way a shell does, but it doesn't run a shell, so `$HOME` and `*` stay as written:

```rust
schedule.command("emails:send Taylor --force").daily_at("08:00");
```

When your code computes an argument, such as a value from configuration, pass it with `args` instead. `args` adds its values after the command line's own arguments, exactly as given, so spaces, quotes, and `$` need no escaping. `exec` runs another program and takes its arguments the same way:

```rust
use laravel::config::Config;
use laravel::schedule::{self, Schedule};

#[schedule::tasks]
fn schedule(schedule: &mut Schedule, config: &Config) {
    schedule.command("backup:run --disk").args([&config.filesystems.default]).daily();
    schedule.exec("node").args(["scripts/report.js"]).hourly();
}
```

To run a shell command line, with pipes or redirects, use `shell`:

```rust
schedule.shell("node scripts/report.js | gzip > storage/report.gz").daily();
```

Pass `shell` only command lines you wrote, never user input. Every process runs in your application's base directory, so relative paths start there.

<a name="scheduling-queued-jobs"></a>
### Scheduling queued jobs

A callback runs inside the `schedule:run` process, so a deploy or a crash can stop it partway through. For work that takes more than a few seconds, [dispatch a queued job](queues.md#dispatching-jobs) from the callback, and let a queue worker run it:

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
## Running the scheduler

The `schedule:run` command starts every task that's due in the current minute. On your server, add one cron entry that runs it every minute, using your deployed application's binary:

```cron
* * * * * cd /path/to/your-app && ./your-app schedule:run >> /dev/null 2>&1
```

Due tasks run at the same time, and `schedule:run` waits for all of them to finish before it exits. When a task fails, the scheduler reports the error to your [exception handler](errors.md#reporting-errors) and still runs the other tasks. The scheduler doesn't catch up on minutes it missed, such as while the server was down.

<a name="running-the-scheduler-locally"></a>
### Running the scheduler locally

You usually won't add a cron entry on your local machine. Run `schedule:work` instead. It runs `schedule:run` at the start of every minute and shows its output until you stop it:

```shell
cargo run -- schedule:work
```

<a name="listing-tasks"></a>
### Listing tasks

To see every task with its schedule and next run time in UTC, run `schedule:list`. Add `-v` to include each process's full command line, or `--json` for output that other tools can read:

```shell
cargo run -- schedule:list
```

<a name="frequencies-and-constraints"></a>
## Frequencies and constraints

A task runs every minute unless you give it another frequency. You may choose any of these:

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

You may narrow a frequency to certain days of the week with `weekdays`, `weekends`, or `mondays` through `sundays`. `days([0, 3])` picks days by number, counting Sunday as 0, and `at("13:00")` sets the time of day. This task runs every Monday at 13:00:

```rust
schedule.command("reports:generate").weekly().mondays().at("13:00");
```

<a name="additional-constraints"></a>
### Additional constraints

`between` runs a task only within a window of time, and `unless_between` skips it within one. Both include the end times, and the window may cross midnight, such as `23:00` to `04:00`:

```rust
schedule.command("emails:send").hourly().between("08:00", "17:00");
```

`environments` runs a task only in the given [environments](configuration.md#determining-the-current-environment), as `APP_ENV` sets them:

```rust
schedule.command("emails:send").daily().environments(["staging", "production"]);
```

`when` runs a task only when an async predicate returns `true`, and `skip` skips the task when one does. A predicate returns `bool` or `laravel::Result<bool>`, and may take services as `Inject<T>` and config sections as `Section<T>`. When you add several `when` predicates, the task runs only if they all return `true`:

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
### Timezones

The scheduler reads every time in UTC, and you can't choose another timezone. Say a report should go out at 8:00 in Chicago all year, which is 13:00 UTC in summer and 14:00 UTC in winter. Schedule both UTC hours, and add a `when` predicate that checks the local hour:

```rust
schedule
    .command("reports:send")
    .twice_daily(13, 14)
    .when(async || -> laravel::Result<bool> { Ok(laravel::now().in_tz("America/Chicago")?.hour() == 8) });
```

<a name="preventing-overlap"></a>
## Preventing overlap

By default, a task starts even if its previous run is still going. To skip a run while an earlier one is still in progress, use `without_overlapping`:

```rust
schedule.command("emails:send").every_minute().without_overlapping();
```

`without_overlapping` helps most with tasks whose run time varies, when you can't predict how long a run will take. It holds a lock in your [cache](cache.md) while the task runs. Each `schedule:run` is its own process, so the lock needs a store that every process shares, such as `database` or `redis`. The default `memory` store keeps the lock inside one process, where the next minute's `schedule:run` can't see it.

If your default store isn't shared, choose another for the scheduler with `use_cache`, which applies to every task in the schedule. The `database` store needs its [lock table](cache.md#the-database-lock-table):

```rust
#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.use_cache("database");

    schedule.command("emails:send").every_minute().without_overlapping();
}
```

The lock expires after 24 hours, in case a crash leaves it behind. To choose a shorter time, use `without_overlapping_for`, and pick a length longer than the task's longest run:

```rust
use laravel::time::ToSpan;

schedule
    .call(prune_recent_users)
    .name("prune-recent-users")
    .every_minute()
    .without_overlapping_for(10.minutes());
```

A callback that uses `without_overlapping` needs a `name`, because the scheduler names the lock after the task. The application doesn't start without one.

If a crash leaves a task's lock behind, the `schedule:clear-cache` command releases the overlap locks of every task. Run it only to recover from a crash, because it also releases the locks of tasks that are still running:

```shell
cargo run -- schedule:clear-cache
```

<a name="running-on-one-runner"></a>
## Running on one runner

When `schedule:run` runs on several servers, every server runs every task. Say you generate a report every Friday night, and three servers run the scheduler. You get three reports. `on_one_runner` makes sure that only one server runs the task each minute:

```rust
schedule.command("reports:generate").fridays().at("17:00").on_one_runner();
```

The first server to reach the task takes a lock in your cache for that minute, and the others skip the task. Every server must share the same cache store, so set it up as [preventing overlap](#preventing-overlap) describes.

`on_one_runner` doesn't stop a long task from overlapping the next minute's run, so combine it with `without_overlapping` when a run may last longer than a minute.

<a name="naming-tasks"></a>
### Naming tasks

Servers recognize a task by its name, schedule, and the command it runs. A callback that uses `on_one_runner` needs a `name`, because a function's type name can change between builds. When you schedule the same callback several times with different values, give each one its own name:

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
## Running tasks in order

Due tasks start in the order you defined them, but they run at the same time, so they may finish in any order. When the tasks after one should wait for it to finish, mark it `sequential`:

```rust
schedule.command("reports:generate").hourly();
schedule.command("accounts:reconcile").hourly().sequential();
schedule.command("statements:send").hourly();
```

Here, `statements:send` waits for reconciliation to finish, but reconciliation doesn't wait for the report that started before it. If several steps must always run together, put them in one callback or command.

<a name="sub-minute-tasks"></a>
## Sub-minute tasks

Cron starts a command at most once a minute, but a scheduled task may run as often as every second:

```rust
schedule.command("orders:sync").every_ten_seconds();
```

When a sub-minute task is due, `schedule:run` keeps running for the rest of the minute and repeats the task within it. The other frequency methods still pick the minutes, so `every_ten_seconds().weekdays()` repeats only on weekdays. If a repeat comes due while the previous run is still going, the scheduler skips it. Keep sub-minute tasks short by [dispatching a queued job](#scheduling-queued-jobs) for longer work, and use [`on_one_runner`](#running-on-one-runner) when several servers run the scheduler.

Because `schedule:run` keeps running, a process that started before a deploy runs your old code until its minute ends. To stop it sooner, send it `SIGTERM` from your deploy script. It then stops starting repeats and waits for the runs in progress.

For work that repeats inside each server process, such as flushing counts buffered in memory, use a [tick](tasks.md#ticks) instead. Ticks run inside `serve` and need no cron entry.

<a name="output-and-hooks"></a>
## Task output

The scheduler discards a process's output by default. To keep it, use `send_output_to`, which replaces a file's contents with the output, or `append_output_to`, which adds the output to the end of a file. Create the file's directory first:

```rust
schedule.command("emails:send").daily().send_output_to("storage/logs/emails.log");
```

A callback has no output to capture, so [log](logging.md) from callbacks instead.

<a name="task-hooks"></a>
## Task hooks

You may run code before a task with `before`, and after it with `after`, `on_success`, and `on_failure`. A task fails when it returns an error, panics, or exits with a nonzero status. If a `before` hook fails, the task doesn't run. The other hooks receive an `Event<TaskResult>`, which holds the task's `error`, `exit_code`, `duration`, and `output` file:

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

Like callbacks, hooks may take services as `Inject<T>` and config sections as `Section<T>`.

<a name="lifecycle-events"></a>
## Events

The scheduler dispatches these [events](events.md) from `laravel::schedule::events` as tasks run. Listen for `ScheduledTaskFailed` to handle every task's failures in one place:

| Event | Dispatched when |
| --- | --- |
| `ScheduledTaskStarting` | A task starts. |
| `ScheduledTaskFinished` | A task and its hooks finish, whether or not the task succeeded. |
| `ScheduledTaskSkipped` | A due task doesn't run because of a `when` or `skip` predicate, another runner, or an overlap lock. |
| `ScheduledTaskFailed` | A task, predicate, lock, or hook fails. |

While a task runs, every log line it writes carries the task's description as the `scheduled_task` [context](context.md) value.

<a name="scheduling-from-packages"></a>
## Scheduling from packages

A package may ship tasks of its own, such as a report it generates every morning. It schedules them from its [service provider's](providers.md) `register` method:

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

Here, `ReportsProvider` is the package's provider, and `GenerateReport` is its [command struct](console.md#command-structs).

<a name="testing"></a>
## Testing

To test your schedule, [travel](testing.md#time-travel) to the minute a task should run, then run the scheduler:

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

Callbacks and programs run as usual. Scheduled commands run in the test's own process instead of a new one. Time travel sets the minute that `schedule:run` starts in, but sub-minute repeats still wait in real time.
