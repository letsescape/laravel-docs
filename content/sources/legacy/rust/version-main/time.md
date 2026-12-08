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

Almost every application works with dates. A post shows when it was published, an invitation expires after a week, and a trial ends 30 days after sign-up. Laravel re-exports the [Jiff](https://docs.rs/jiff) date library as `laravel::time`, so you don't need a separate dependency. Jiff converts between timezones, accounts for daylight saving time, and adds months and days by the calendar, so a month after January 31 is the end of February.

You'll mostly use three of its types:

| Type | Use it for |
| --- | --- |
| `Zoned` | A moment in a timezone, for showing and calculating dates. `laravel::now()` returns one. |
| `Timestamp` | A moment without a timezone, for storing and comparing, like a Unix timestamp. |
| `civil::Date` | A date on the calendar, without a time, such as a birthday. |

The `Dates` trait in `laravel::time` adds helpers to all three, such as `is_past`, `plus`, `minus`, `diff_in_days`, and `format`. The [prelude](prelude.md) imports it.

<a name="the-current-time"></a>
## The current time

`laravel::now()` returns the current time as a `Zoned` in UTC. You may call it anywhere in your application, such as in a handler or a job:

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

Always read the time with `laravel::now()`, not Jiff's `Zoned::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC.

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

In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter says how long ago or until it is, as [`for_humans`](#the-time-between-dates) does in Rust. Without a format, `date` shows a date such as `October 5, 2026`. Dates display in UTC unless you pass a `tz`:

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
now.plus(1.month());                    // A month after January 31 is February 28
```

Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change keeps the same time of day. For a span that comes from user input, use Jiff's `checked_add` and `checked_sub` instead. They return an error where `plus` and `minus` panic, when the result falls outside the years -9999 to 9999.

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
use laravel::auth::Authenticated;

pub async fn show(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.created_at.plus(30.days()).is_past() {
        return Ok(Redirect::to("/billing").into_response());
    }

    Ok(view("dashboard", data! { name => &user.name }).into_response())
}
```

The other checks are `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, and `is_weekday`. They use a `Zoned`'s own timezone, and UTC for a `Timestamp`. Just after midnight UTC, it's still yesterday in Chicago, so convert the date before you ask about a user's day:

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

To compare two dates, use operators such as `<` and `==`, or `is_same_day(&other)` and `is_between(&start, &end)`. `is_between` includes both ends.

<a name="the-time-between-dates"></a>
### The time between dates

To show how many days a trial has left, count the whole days until it ends with `diff_in_days`. `diff_in_hours`, `diff_in_minutes`, and `diff_in_seconds` count the other units. The result is negative when the other date is earlier:

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

For a span in several units, such as 2 hours and 30 minutes, use Jiff's `until` and `since`.

`for_humans` says how long ago or until a date is, in words:

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

<a name="lengths-of-time"></a>
## Lengths of time

Anywhere Laravel takes a length of time, such as a cache lifetime or a job's delay, you may pass a span such as `10.minutes()`. This handler caches the number of users for ten minutes:

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

A job's delay and a temporary URL's expiration may also be a date, such as `laravel::now().end_of_day()?`, to wait or last until then.

When Laravel holds or reports a length of time, such as the session lifetime in your configuration, it's an `ExactDuration`. You may compare it with a span, as in `lifetime > 1.hour()`, and it dereferences to a `std::time::Duration` for libraries that take one. To set one in [configuration](configuration.md), convert a span with `into` in `src/app.rs`:

```rust
Application::configure()
    .with_config(|config, _| {
        config.session.lifetime = 2.hours().into();
    })
```

<a name="parsing-dates"></a>
## Parsing dates

Dates often arrive as text, from a form, an API, or a file. To parse one, call `parse` and name the type you expect:

```rust
use laravel::time::{Timestamp, Zoned, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: Zoned = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

To build a date from its parts, such as a meeting a user booked for 2:30 PM their time, start from `civil::date`:

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

Request [input](requests.md#typed-input-values) deserializes into these types like any other value. For a form, declare the [`date`](validation.md#calendar-dates) rule on a `civil::Date` field, or [`datetime`](validation.md#date-times) on a `Timestamp` field. For other formats, use [`date_format`](validation.md#date-formats) on a `String` field, then parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`.

<a name="storing-and-serializing-dates"></a>
## Storing dates

Store moments, such as a post's `created_at`, as `Timestamp`s, and convert them to `Zoned` values when you show them. A `Timestamp` field reads the columns that the schema builder's [`timestamps()`](schema.md#column-types) and `soft_deletes()` add, and a `civil::Date` field reads a `date` column:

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

Jiff's types support Serde. A `Timestamp` serializes as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it round-trips through JSON and your [Inertia](inertia.md) props. See [Dates, timestamps, and decimals](database.md#dates-timestamps-and-decimals) for how each database stores them.

<a name="testing"></a>
## Testing

To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting:

```rust
use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_dashboard_redirects_to_billing_after_the_trial(app: Application) -> laravel::Result<()> {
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

[Time travel](testing.md#time-travel) covers the other ways to move the clock, and how it stands still between calls.
