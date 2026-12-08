# Dates and Time

- [Introduction](#introduction)
- [The current time](#the-current-time)
    - [Timezones](#timezones)
- [Formatting dates](#formatting-dates)
    - [Dates in views](#dates-in-views)
- [Date arithmetic](#date-arithmetic)
    - [Comparing dates](#comparing-dates)
    - [The time between dates](#the-time-between-dates)
- [Lengths of time](#lengths-of-time)
- [Parsing dates](#parsing-dates)
- [Storing dates](#storing-and-serializing-dates)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Web applications constantly work with dates and timestamps, from displaying when a post was published to expiring invitations and trials. Laravel re-exports the [Jiff](https://docs.rs/jiff) date and time library as `laravel::time`, so you do not need to add a separate dependency. Jiff handles timezone conversions, daylight saving transitions, and calendar-aware arithmetic (so adding one month to January 31 lands on the end of February).

Most application code works with three types:

| Type | Use it for |
| --- | --- |
| `ZonedDateTime` | A moment paired with a timezone, used for formatting and calendar calculations (`laravel::now()` returns one). |
| `Timestamp` | A timezone-independent instant, ideal for database storage and comparisons. |
| `civil::Date` | A calendar date without a time of day, such as a birthday. |

The `Dates` trait in `laravel::time` adds convenience helpers such as `is_past`, `plus`, `minus`, `diff_in_days`, and `format` to all three types, and is included in the [prelude](prelude.md).

<a name="the-current-time"></a>
## The current time

`laravel::now()` returns the current time as a `ZonedDateTime` in UTC. You may call it anywhere in your application, such as in a handler or a job:

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

Always read the time with `laravel::now()`, not Jiff's `ZonedDateTime::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC.

<a name="timezones"></a>
### Timezones

Laravel has no application-wide timezone setting. Its clock, time travel in tests, and [scheduled tasks](scheduling.md#timezones) all use UTC. Keep your dates in UTC while you calculate and store them, and convert them with `in_tz` when you show a user their local time:

```rust
let chicago = laravel::now().in_tz("America/Chicago")?;
```

Jiff includes the IANA time zone database, so names such as `America/Chicago` work even on a server that doesn't have one installed.

<a name="formatting-dates"></a>
## Formatting dates

To show a date, call `format` with `strftime`'s `%` directives:

```rust
use laravel::time::Dates;

let now = laravel::now();

now.format("%B %-d, %Y");        // October 5, 2026
now.format("%b %-d, %H:%M");     // Oct 5, 14:30
now.format("%A, %-I:%M %p");     // Monday, 2:30 PM
now.format("%Y-%m-%d");          // 2026-10-05
```

Jiff's documentation lists [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/). `format` panics on an invalid format, so cover the formats you write with a test. A `Timestamp` formats in UTC, so convert it with `in_tz` first to show a user's local time.

<a name="dates-in-views"></a>
### Dates in views

In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter formats a relative time string matching [`for_humans`](#the-time-between-dates) in Rust. Without a format, `date` renders dates like `October 5, 2026`. Dates display in UTC unless you pass a `tz`:

```html
<time datetime="{{ post.created_at }}">{{ post.created_at|date }}</time>   {# October 5, 2026 #}
{{ post.created_at|date("%b %-d, %H:%M") }}                               {# Oct 5, 14:30 #}
{{ post.created_at|date(tz="America/Chicago") }}                          {# October 5, 2026 #}
{{ post.created_at|for_humans }}                                           {# 3 minutes ago #}
```

<a name="date-arithmetic"></a>
## Date arithmetic

To find the date a week from now or three days ago, call `plus` or `minus` with a span. Each returns a new date and leaves the original as it was. `ToSpan`, which the prelude also imports, builds spans from integers in any unit:

```rust
use laravel::time::{Dates, ToSpan};

let now = laravel::now();

now.plus(1.week());
now.minus(3.days());
now.plus(2.hours().minutes(30));
now.plus(1.month());   // A month after January 31 is February 28
```

Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change preserves the same time of day. For spans from user input, use Jiff's `checked_add` and `checked_sub` instead, which return an error rather than panicking when the computed date falls outside the years -9999 to 9999.

To move a date to the start or end of a period, such as to count the orders placed today, use these Jiff methods. Each returns a `Result`:

```rust
use laravel::time::Unit;

now.start_of_day()?;
now.end_of_day()?;
now.first_of_month()?;
now.last_of_month()?;
now.round(Unit::Minute)?;
```

<a name="comparing-dates"></a>
### Comparing dates

To check whether a date has passed, use `is_past`, or `is_future` for one that hasn't come yet. Both compare with `laravel::now()`. This handler sends users to the billing page once their 30-day trial is over:

```rust
use laravel::prelude::*;

pub async fn show(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.created_at.plus(30.days()).is_past() {
        return Ok(Redirect::to("/billing").into_response());
    }

    Ok(view("dashboard", data! { name => &user.name }).into_response())
}
```

The other checks are `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, and `is_weekday`. They use a `ZonedDateTime`'s own timezone, and UTC for a `Timestamp`. Just after midnight UTC, it's still yesterday in Chicago, so convert the date before you ask about a user's day:

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

To compare two dates, use operators such as `<` and `==`, or `is_same_day` and `is_between` (`is_between` is inclusive of both endpoints):

```rust
let starts_at = laravel::now();
let ends_at = starts_at.plus(7.days());

if invoice.paid_at < invoice.due_at {
    // Paid before the due date...
}

if event.starts_at.is_same_day(&event.ends_at) {
    // Single-day event...
}

if laravel::now().is_between(&starts_at, &ends_at) {
    // Promotion is currently active...
}
```

<a name="the-time-between-dates"></a>
### The time between dates

To show how many days a trial has left, count the whole days until it ends with `diff_in_days`. `diff_in_hours`, `diff_in_minutes`, and `diff_in_seconds` count the other units. The result is negative when the other date is earlier:

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

For a span broken across several units, such as 2 hours and 30 minutes, use Jiff's `until` and `since`. Pass a `(Unit, &date)` tuple when you want to specify the largest unit in the span:

```rust
use laravel::time::Unit;

let elapsed = finished_at.since(&started_at)?;

elapsed.get_hours();    // 2
elapsed.get_minutes();  // 30

let remaining = laravel::now().until((Unit::Day, &deadline))?;

remaining.get_days();   // 4
remaining.get_hours();  // 6
```

`for_humans` formats a date as a human-readable relative string:

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

In a table or activity feed, use `compact_for_humans` to shorten the unit while keeping `ago` or `in`:

```rust
user.created_at.compact_for_humans();   // 3m ago
```

<a name="lengths-of-time"></a>
## Lengths of time

Whenever a Laravel API accepts a duration, such as a cache TTL or a job delay, pass a span like `10.minutes()`. For example, this caches the user count for ten minutes:

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

Job delays and temporary URL expirations also accept an explicit target date such as `laravel::now().end_of_day()?`.

When Laravel stores or exposes a configured duration (such as your session lifetime), it uses `ExactDuration`. You may compare it directly against a span (such as `lifetime > 1.hour()`), and it dereferences to `std::time::Duration` for standard library or third-party APIs. To assign one in [configuration](configuration.md), call `.into()` on a span in `src/app.rs`:

```rust
Application::configure()
    .with_config(|config, _| {
        config.session.lifetime = 2.hours().into();
    })
```

<a name="parsing-dates"></a>
## Parsing dates

When dates arrive as strings from a form, API, or file, call `parse` with the target type:

```rust
use laravel::time::{Timestamp, ZonedDateTime, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: ZonedDateTime = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

To construct a date from individual calendar components, such as a meeting scheduled for 2:30 PM in Chicago, start from `civil::date`:

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

Request [input](requests.md#retrieving-input) deserializes directly into these types. In a [validated form](validation.md#calendar-dates), a `civil::Date` field validates calendar dates and a `Timestamp` field validates [timestamps with a UTC offset](validation.md#date-times). For custom formats, apply [`date_format`](validation.md#date-formats) to a `String` field and parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`.

<a name="storing-and-serializing-dates"></a>
## Storing dates

Store instants such as a post's `created_at` as `Timestamp`, and convert them to `ZonedDateTime` when formatting for a user's local timezone. `Timestamp` maps to the columns created by [`timestamps()`](schema.md#column-types) and `soft_deletes()`, while `civil::Date` maps to `date` columns:

```rust
use laravel::db;
use laravel::time::{Timestamp, civil::Date};

#[derive(db::FromRow)]
pub struct Post {
    pub title: String,
    pub published_on: Option<Date>,
    pub created_at: Timestamp,
}

let recent: Vec<Post> = db::table("posts")
    .filter(db::col("created_at").gt(laravel::now().minus(7.days()).timestamp()))
    .get()
    .await?;
```

By default, Laravel stores timestamps with microsecond precision (6 fractional digits) and truncates outgoing values to that precision before writing them to the database. You can customize this with `DB_TIME_PRECISION`; see [time precision](database.md#time-precision) in the database guide for details.

Jiff's types support Serde. A `Timestamp` serializes as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it round-trips through JSON and [Inertia](inertia.md) props. To learn how each database engine stores dates and timestamps, check out [dates and timestamps](database.md#dates-and-timestamps) in the database guide.

<a name="testing"></a>
## Testing

To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting:

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_redirects_to_billing_after_the_trial(
    app: Application,
) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor Otwell",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    app.travel(31.days());

    app.get("/dashboard").acting_as(&user).await.assert_redirect_to("/billing");

    Ok(())
}
```

For additional clock helpers and details on freezing time between calls, check out [time travel](testing.md#time-travel) in the testing guide.
