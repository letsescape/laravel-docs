# Dates and time

- [Introduction](#introduction)
- [The current time](#the-current-time)
    - [Time zones](#time-zones)
- [Formatting dates](#formatting-dates)
    - [Dates in views](#dates-in-views)
- [Date arithmetic](#date-arithmetic)
    - [Start and end of a period](#start-and-end-of-a-period)
    - [Comparing dates](#comparing-dates)
    - [The time between dates](#the-time-between-dates)
- [Lengths of time](#lengths-of-time)
- [Parsing dates](#parsing-dates)
- [Storing dates](#storing-dates)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Web applications work with dates all the time, from showing when a post was published to expiring invitations and trials. Dates in Laravel are the standard library's `time.Time` values, and lengths of time are `time.Duration` values, so they work with every Go library you already use. The `date` package adds what the standard library leaves out: the current time on a clock that your tests can move, calendar checks such as `date.IsToday`, month arithmetic that stops at the end of a short month, and relative times such as "3 minutes ago":

```go
import "github.com/laravel/go-framework/date"

expiresAt := date.Now(r).AddDate(0, 0, 7)

shown := expiresAt.Format("January 2, 2006")  // October 12, 2026
expired := date.IsPast(r, expiresAt)          // false
posted := date.ForHumans(r, post.CreatedAt)   // 3 minutes ago
```

<a name="the-current-time"></a>
## The current time

`date.Now` returns the current time. It reads the time from the context you pass, which in a handler is `r`, and in a command or a job is its `ctx`:

```go
now := date.Now(r)

now.Year()    // 2026
now.Month()   // October
now.Weekday() // Monday
```

Always read the current time with `date.Now`, not `time.Now`, so that your [tests](#testing) can move the clock. Laravel reads the current time with `date.Now` too wherever it checks a time, such as for sessions, cache expiry, signed URLs, rate limits, delayed jobs, and model timestamps.

For the start of today, call `date.Today`, which returns midnight in the server's location, usually UTC. For the start of today in a user's location, call `date.TodayIn` with the location:

```go
today := date.Today(r)
todayInChicago := date.TodayIn(r, chicago)
```

<a name="time-zones"></a>
### Time zones

Laravel has no time zone setting of its own. `date.Now` returns the time in the server's location, which is usually UTC, and the scheduler and time travel in tests use the same clock. Keep your dates in UTC while you calculate and store them, and convert them with the time's `In` method when you show a user their local time:

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return web.Fail(err)
}

local := post.CreatedAt.In(chicago)
```

Laravel includes the time zone database in your application's binary, so names such as `America/Chicago` load even on a server or container that doesn't have one installed. To check that a form's time zone field holds such a name, validate it with the [`Timezone`](validation.md#dates-and-times) rule.

<a name="formatting-dates"></a>
## Formatting dates

To show a date, call its `Format` method with a layout. A layout is the date January 2, 2006 at 3:04:05 PM, written the way you'd like your date to look:

```go
now := date.Now(r)

now.Format("January 2, 2006")    // October 5, 2026
now.Format("Jan 2, 15:04")       // Oct 5, 14:30
now.Format("Monday, 3:04 PM")    // Monday, 2:30 PM
now.Format(time.DateOnly)        // 2026-10-05
now.Format(time.RFC3339)         // 2026-10-05T14:30:00Z
```

The `time` package's documentation lists every [layout element](https://pkg.go.dev/time#pkg-constants) and the predefined layouts, such as `time.DateOnly` and `time.RFC3339`. A time formats in its own location, so convert it with `In` first to show a user's local time.

<a name="dates-in-views"></a>
### Dates in views

In [templates](templates.md), the `date` function formats a time with the same layouts, and `forHumans` describes it relative to now, as [`date.ForHumans`](#the-time-between-dates) does. Without a layout, `date` shows a time as `October 5, 2026`. To show the time in a user's location, give the location's name after the layout:

```html
<time datetime="{{date "2006-01-02T15:04:05Z07:00" .CreatedAt}}">{{date .CreatedAt}}</time>
{{date "Jan 2, 15:04" .CreatedAt}}
{{date "Jan 2, 15:04" "America/Chicago" .CreatedAt}}
{{forHumans .CreatedAt}}
```

Both render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it.

<a name="date-arithmetic"></a>
## Date arithmetic

To find the time two hours from now, call the time's `Add` method with a `time.Duration`. For days, call `AddDate`, which keeps the time of day across a daylight saving change. Each returns a new time and leaves the original as it was:

```go
now := date.Now(r)

now.Add(2*time.Hour + 30*time.Minute)
now.Add(-15 * time.Minute)
now.AddDate(0, 0, 7)  // a week from now
now.AddDate(0, 0, -3) // three days ago
```

For months and years, use `date.AddMonths` and `date.AddYears`. When the new month is too short for the day, they stop at its last day, so a monthly subscription that started on January 31 renews on February 28. `AddDate` would overflow into March instead:

```go
renewsAt := date.AddMonths(subscription.StartedAt, 1)
anniversary := date.AddYears(user.CreatedAt, 1)
lastQuarter := date.AddMonths(date.Now(r), -3)
```

To round a time, such as to the minute for a report, use the time's `Truncate` method to round down, or `Round` to round to the nearest unit: `now.Truncate(time.Minute)`.

<a name="start-and-end-of-a-period"></a>
### Start and end of a period

To count the orders placed today or this month, query between the start and the end of the period. Each function keeps the time's location:

| Function | Result for Wednesday, February 14, 2024, 3:04 PM |
| --- | --- |
| `date.StartOfDay(t)` | February 14, 00:00:00 |
| `date.EndOfDay(t)` | February 14, 23:59:59.999999999 |
| `date.StartOfWeek(t)` | Monday, February 12, 00:00:00 |
| `date.FirstOfMonth(t)` | February 1, 00:00:00 |
| `date.LastOfMonth(t)` | February 29, 23:59:59.999999999 |

For example, this counts the orders placed today:

```go
now := date.Now(r)

count, err := model.Query[models.Order]().
	Where("placed_at", ">=", date.StartOfDay(now)).
	Where("placed_at", "<=", date.EndOfDay(now)).
	Count(r)
```

<a name="comparing-dates"></a>
### Comparing dates

To check whether a date has passed, use `date.IsPast`, or `date.IsFuture` for one that hasn't come yet. Both compare with the current time from the context. For example, this handler sends users to the billing page once their 30-day trial is over:

```go
func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if date.IsPast(r, user.CreatedAt.AddDate(0, 0, 30)) {
		return web.Redirect("/billing")
	}

	return web.View("dashboard", user)
}
```

`date.IsToday`, `date.IsTomorrow`, and `date.IsYesterday` take a context too. They answer in the time's own location. Just after midnight UTC, it's still yesterday in Chicago, so convert a time before you ask about a user's day:

```go
placedToday := date.IsToday(r, order.PlacedAt.In(chicago))
```

A `date` column, such as an invoice's due date, holds a day rather than a moment, and reads as midnight UTC. Converting it with `In` would move November 20 to the evening of November 19 in Chicago. `date.ShiftTimezone` keeps the day and gives it the user's location, so the checks answer for their calendar:

```go
due := date.ShiftTimezone(invoice.DueOn, chicago)

dueTomorrow := date.IsTomorrow(r, due)
daysLeft := date.DiffInDays(date.TodayIn(r, chicago), due)
```

`date.Today` is midnight on the server's clock, which is usually UTC. Converting it with `In` gives the evening before in Chicago, so a form that defaults to `date.Today(r).In(chicago)` shows yesterday's date all morning. For a user's day, use `date.TodayIn`, which starts the day in their location, as `daysLeft` does above.

To compare two times with each other, use their `Before`, `After`, and `Equal` methods, or these functions, which need no context:

| Function | Reports whether |
| --- | --- |
| `date.IsWeekend(t)`, `date.IsWeekday(t)` | `t` is on a Saturday or a Sunday, or on a day from Monday to Friday. |
| `date.IsSameDay(a, b)` | `a` and `b` are on the same date, in `a`'s location. |
| `date.IsBetween(t, start, end)` | `t` is from `start` to `end`, including both. |

Compare times with `Equal`, not `==`, which also compares their locations.

<a name="the-time-between-dates"></a>
### The time between dates

To show how many days a trial has left, count the whole days until it ends with `date.DiffInDays`, or the whole months with `date.DiffInMonths`. The result is negative when the second time is earlier:

```go
trialEndsAt := user.CreatedAt.AddDate(0, 0, 30)

daysLeft := date.DiffInDays(date.Now(r), trialEndsAt)
```

Both follow the calendar, not a count of hours. A day ends at the same time on the next date, so a 23-hour day across a daylight saving change counts as one. A month ends on the same day of the next month, so January 31 to February 29 is no whole month. For hours, minutes, and seconds, subtract the times, which gives a `time.Duration`: `int(trialEndsAt.Sub(date.Now(r)).Hours())` is the whole hours left.

A list of posts or notifications reads best with relative times. `date.ForHumans` describes how long ago a time was, or how long until it comes, in its largest whole unit. Days, weeks, months, and years follow the calendar, so 30 days from October 5 is still `in 4 weeks`:

```go
date.ForHumans(r, post.CreatedAt)               // 3 minutes ago
date.ForHumans(r, date.Now(r).AddDate(0, 0, 15)) // in 2 weeks
date.ForHumans(r, date.AddMonths(date.Now(r), 3)) // in 3 months
```

To describe a length of time instead, such as how long an outage lasted, pass a `time.Duration` to `date.DurationForHumans`:

```go
date.DurationForHumans(incident.ResolvedAt.Sub(incident.StartedAt)) // 4 minutes
```

<a name="lengths-of-time"></a>
## Lengths of time

Whenever a Laravel function takes a length of time, such as a cache entry's lifetime or a job's delay, pass a `time.Duration`. For example, this caches the number of users for ten minutes:

```go
import (
	"time"

	"github.com/laravel/go-framework/cache"
	"github.com/laravel/go-framework/db"
)

count, err := db.Table("users").Count(r)
if err != nil {
	return web.Fail(err)
}

err = cache.Put(r, "users:count", count, 10*time.Minute)
```

Configuration holds lengths of time as `time.Duration` values too. Most come from environment variables, such as `SESSION_LIFETIME` in minutes. To set one in code, set its field in the `configure` function in `bootstrap/app.go`:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lifetime = 2 * time.Hour
}
```

<a name="parsing-dates"></a>
## Parsing dates

When a date arrives as text, such as from a CSV file or another service's API, parse it with `time.Parse` and a layout. For a date without a time of day, or a time without a UTC offset, use `time.ParseInLocation` with the location the text was written in:

```go
publishedAt, err := time.Parse(time.RFC3339, "2026-10-05T19:30:00Z")
dueOn, err := time.ParseInLocation(time.DateOnly, "2026-10-05", time.UTC)
meetingAt, err := time.ParseInLocation("01/02/2006 3:04 PM", "10/05/2026 2:30 PM", chicago)
```

To build a time from its parts, such as a meeting at 2:30 PM in Chicago, use `time.Date`:

```go
meeting := time.Date(2026, time.October, 5, 14, 30, 0, 0, chicago)
```

Request input reads a `time.Time` field from a timestamp with a UTC offset, such as `2026-10-05T19:30:00Z`. In a form, check a field's text with the [date rules](validation.md#dates-and-times): `Date` for a calendar date, `DateTime` for a timestamp, and `DateFormat` for text in a layout of your own, which you then parse with `time.ParseInLocation`.

<a name="storing-dates"></a>
## Storing dates

Store moments, such as a post's `created_at`, as `time.Time` fields, and convert them to a user's location only to show them. A model's `time.Time` field reads and writes the `timestamp` columns that the [schema builder](schema.md) creates, in UTC. A column that may be NULL, such as `published_at`, is a `*time.Time`, which reads NULL as `nil`:

```go
type Post struct {
	ID          int64      `json:"id"`
	Title       string     `json:"title"`
	PublishedAt *time.Time `json:"published_at"`
	CreatedAt   time.Time  `json:"created_at"`
}

recent, err := model.Query[models.Post]().
	Where("created_at", ">", date.Now(r).AddDate(0, 0, -7)).
	Get(r)
```

A `time.Time` encodes to JSON as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it decodes back to the same moment from JSON and [Inertia](inertia.md) props. To learn how each database stores dates and times, check out the database guide's section on [dates, times, and decimals](database.md#dates-times-and-decimals).

<a name="testing"></a>
## Testing

To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with the test client's `Travel` method instead of waiting:

```go
package feature_test

import (
	"testing"
	"time"

	"app/database/factories"
	"app/tests"
)

func TestTheDashboardRedirectsToBillingAfterTheTrial(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Travel(31 * 24 * time.Hour)

	client.ActingAs(&user).Get("/dashboard").AssertRedirect("/billing")
}
```

After it travels, the application's time stands still until you call `TravelBack`. Each test's application keeps a separate clock, so tests that run in parallel don't move each other's time. To learn about the other clock methods, such as `TravelTo` and `FreezeSecond`, check out the testing guide's section on [time travel](testing.md#time-travel).
