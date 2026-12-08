<!-- # Dates and time -->
# Dates and time

<!--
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
-->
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
<!-- ## Introduction -->
## Introduction

<!-- Web applications work with dates all the time, from showing when a post was published to expiring invitations and trials. Dates in Laravel are the standard library's `time.Time` values, and lengths of time are `time.Duration` values, so they work with every Go library you already use. The `date` package adds what the standard library leaves out: the current time on a clock that your tests can move, calendar checks such as `date.IsToday`, month arithmetic that stops at the end of a short month, and relative times such as "3 minutes ago": -->
웹 애플리케이션은 게시물의 게시 시점을 표시하는 것부터 초대와 체험 기간을 만료시키는 것까지 늘 날짜를 다룹니다. Laravel의 날짜는 표준 라이브러리의 `time.Time` 값이고, 시간의 길이는 `time.Duration` 값이므로 이미 사용 중인 모든 Go 라이브러리와 호환됩니다. `date` 패키지는 표준 라이브러리에서 제공하지 않는 기능을 추가합니다. 테스트에서 조정할 수 있는 시계의 현재 시간, `date.IsToday` 같은 달력 기반 확인, 일수가 적은 달의 마지막 날을 넘지 않는 월 단위 연산, "3분 전" 같은 상대 시간 표현을 제공합니다:

```go
import "github.com/laravel/go-framework/date"

expiresAt := date.Now(r).AddDate(0, 0, 7)

shown := expiresAt.Format("January 2, 2006")  // October 12, 2026
expired := date.IsPast(r, expiresAt)          // false
posted := date.ForHumans(r, post.CreatedAt)   // 3 minutes ago
```

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `date.Now` returns the current time. It reads the time from the context you pass, which in a handler is `r`, and in a command or a job is its `ctx`: -->
`date.Now`는 현재 시간을 반환합니다. 전달한 컨텍스트에서 시간을 읽으며, 이 컨텍스트는 핸들러에서는 `r`이고 명령이나 작업에서는 해당 명령이나 작업의 `ctx`입니다:

```go
now := date.Now(r)

now.Year()    // 2026
now.Month()   // October
now.Weekday() // Monday
```

<!-- Always read the current time with `date.Now`, not `time.Now`, so that your [tests](#testing) can move the clock. Laravel reads the current time with `date.Now` too wherever it checks a time, such as for sessions, cache expiry, signed URLs, rate limits, delayed jobs, and model timestamps. -->
[tests](#testing)에서 시계를 조정할 수 있도록 현재 시간은 항상 `time.Now`이 아닌 `date.Now`로 읽으세요. Laravel도 세션, 캐시 만료, 서명된 URL, 요청 빈도 제한, 지연된 작업, 모델 타임스탬프 등 시간을 확인하는 모든 곳에서 `date.Now`로 현재 시간을 읽습니다.

<!-- For the start of today, call `date.Today`, which returns midnight in the server's location, usually UTC. For the start of today in a user's location, call `date.TodayIn` with the location: -->
오늘의 시작 시간을 구하려면 `date.Today`를 호출하세요. 서버의 시간대(일반적으로 UTC)를 기준으로 자정을 반환합니다. 사용자의 시간대를 기준으로 오늘의 시작 시간을 구하려면 해당 시간대를 전달하여 `date.TodayIn`을 호출하세요:

```go
today := date.Today(r)
todayInChicago := date.TodayIn(r, chicago)
```

<a name="time-zones"></a>
<!-- ### Time zones -->
### Time zones

<!-- Laravel has no time zone setting of its own. `date.Now` returns the time in the server's location, which is usually UTC, and the scheduler and time travel in tests use the same clock. Keep your dates in UTC while you calculate and store them, and convert them with the time's `In` method when you show a user their local time: -->
Laravel에는 자체 시간대 설정이 없습니다. `date.Now`는 서버의 시간대(일반적으로 UTC)를 기준으로 시간을 반환하며, 스케줄러와 테스트의 시간 이동 기능도 같은 시계를 사용합니다. 날짜를 계산하고 저장할 때는 UTC로 유지하고, 사용자에게 현지 시간을 표시할 때는 해당 시간의 `In` 메서드로 변환하세요:

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return web.Fail(err)
}

local := post.CreatedAt.In(chicago)
```

<!-- Laravel includes the time zone database in your application's binary, so names such as `America/Chicago` load even on a server or container that doesn't have one installed. To check that a form's time zone field holds such a name, validate it with the [`Timezone`](validation.md#dates-and-times) rule. -->
Laravel은 애플리케이션 바이너리에 시간대 데이터베이스를 포함하므로, 시간대 데이터베이스가 설치되지 않은 서버나 컨테이너에서도 `America/Chicago` 같은 이름을 불러올 수 있습니다. 폼의 시간대 필드에 이러한 이름이 들어 있는지 확인하려면 [`Timezone`](validation.md#dates-and-times) 규칙으로 유효성을 검사하세요.

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call its `Format` method with a layout. A layout is the date January 2, 2006 at 3:04:05 PM, written the way you'd like your date to look: -->
날짜를 표시하려면 레이아웃을 전달하여 해당 날짜의 `Format` 메서드를 호출하세요. 레이아웃은 2006년 1월 2일 오후 3:04:05를 원하는 날짜 표시 형식으로 작성한 것입니다:

```go
now := date.Now(r)

now.Format("January 2, 2006")    // October 5, 2026
now.Format("Jan 2, 15:04")       // Oct 5, 14:30
now.Format("Monday, 3:04 PM")    // Monday, 2:30 PM
now.Format(time.DateOnly)        // 2026-10-05
now.Format(time.RFC3339)         // 2026-10-05T14:30:00Z
```

<!-- The `time` package's documentation lists every [layout element](https://pkg.go.dev/time#pkg-constants) and the predefined layouts, such as `time.DateOnly` and `time.RFC3339`. A time formats in its own location, so convert it with `In` first to show a user's local time. -->
`time` 패키지의 문서에는 모든 [layout element](https://pkg.go.dev/time#pkg-constants) 및 `time.DateOnly`, `time.RFC3339` 같은 미리 정의된 레이아웃이 나열되어 있습니다. 시간은 자체 시간대를 기준으로 형식이 지정되므로, 사용자의 현지 시간을 표시하려면 먼저 `In`로 변환하세요.

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` function formats a time with the same layouts, and `forHumans` describes it relative to now, as [`date.ForHumans`](#the-time-between-dates) does. Without a layout, `date` shows a time as `October 5, 2026`. To show the time in a user's location, give the location's name after the layout: -->
[templates](templates.md)에서 `date` 함수는 동일한 레이아웃으로 시간의 형식을 지정하고, `forHumans`는 [`date.ForHumans`](#the-time-between-dates)처럼 현재를 기준으로 상대적인 시간을 표현합니다. 레이아웃을 지정하지 않으면 `date`는 시간을 `October 5, 2026` 형식으로 표시합니다. 사용자의 시간대로 시간을 표시하려면 레이아웃 뒤에 시간대 이름을 지정하세요:

```html
<time datetime="{{date "2006-01-02T15:04:05Z07:00" .CreatedAt}}">{{date .CreatedAt}}</time>
{{date "Jan 2, 15:04" .CreatedAt}}
{{date "Jan 2, 15:04" "America/Chicago" .CreatedAt}}
{{forHumans .CreatedAt}}
```

<!-- Both render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it. -->
둘 다 nil인 `*time.Time`에 대해서는 아무것도 렌더링하지 않으므로, `PublishedAt`처럼 null을 허용하는 열을 `if`로 감쌀 필요가 없습니다.

<a name="date-arithmetic"></a>
<!-- ## Date arithmetic -->
## Date arithmetic

<!-- To find the time two hours from now, call the time's `Add` method with a `time.Duration`. For days, call `AddDate`, which keeps the time of day across a daylight saving change. Each returns a new time and leaves the original as it was: -->
지금부터 두 시간 후의 시간을 구하려면 시간의 `Add` 메서드에 `time.Duration`을 전달하여 호출하세요. 일 단위로 계산하려면 `AddDate`를 호출하세요. 이 메서드는 일광 절약 시간제 전환이 있어도 시각을 유지합니다. 각 메서드는 새 시간을 반환하고 원래 시간은 그대로 둡니다:

```go
now := date.Now(r)

now.Add(2*time.Hour + 30*time.Minute)
now.Add(-15 * time.Minute)
now.AddDate(0, 0, 7)  // a week from now
now.AddDate(0, 0, -3) // three days ago
```

<!-- For months and years, use `date.AddMonths` and `date.AddYears`. When the new month is too short for the day, they stop at its last day, so a monthly subscription that started on January 31 renews on February 28. `AddDate` would overflow into March instead: -->
월과 연도에는 `date.AddMonths` 및 `date.AddYears`을 사용하세요. 새 달의 일수가 해당 일자보다 적으면 그 달의 마지막 날로 제한하므로, 1월 31일에 시작한 월간 구독은 2월 28일에 갱신됩니다. 반면 `AddDate`는 초과한 일수만큼 3월로 넘어갑니다:

```go
renewsAt := date.AddMonths(subscription.StartedAt, 1)
anniversary := date.AddYears(user.CreatedAt, 1)
lastQuarter := date.AddMonths(date.Now(r), -3)
```

<!-- To round a time, such as to the minute for a report, use the time's `Truncate` method to round down, or `Round` to round to the nearest unit: `now.Truncate(time.Minute)`. -->
보고서용으로 분 단위로 맞추는 등 시간을 반올림하려면, 시간의 `Truncate` 메서드로 내림하거나 `Round`으로 가장 가까운 단위로 반올림하세요: `now.Truncate(time.Minute)`.

<a name="start-and-end-of-a-period"></a>
<!-- ### Start and end of a period -->
### Start and end of a period

<!-- To count the orders placed today or this month, query between the start and the end of the period. Each function keeps the time's location: -->
오늘 또는 이번 달에 접수된 주문 수를 세려면 해당 기간의 시작과 끝 사이를 조회하세요. 각 함수는 시간의 시간대를 유지합니다:

<!--
| Function | Result for Wednesday, February 14, 2024, 3:04 PM |
| --- | --- |
| `date.StartOfDay(t)` | February 14, 00:00:00 |
| `date.EndOfDay(t)` | February 14, 23:59:59.999999999 |
| `date.StartOfWeek(t)` | Monday, February 12, 00:00:00 |
| `date.FirstOfMonth(t)` | February 1, 00:00:00 |
| `date.LastOfMonth(t)` | February 29, 23:59:59.999999999 |
-->
| 함수 | 2024년 2월 14일 수요일 오후 3:04에 대한 결과 |
| --- | --- |
| `date.StartOfDay(t)` | 2월 14일, 00:00:00 |
| `date.EndOfDay(t)` | 2월 14일, 23:59:59.999999999 |
| `date.StartOfWeek(t)` | 2월 12일 월요일, 00:00:00 |
| `date.FirstOfMonth(t)` | 2월 1일, 00:00:00 |
| `date.LastOfMonth(t)` | 2월 29일, 23:59:59.999999999 |

<!-- For example, this counts the orders placed today: -->
예를 들어, 다음 코드는 오늘 접수된 주문 수를 셉니다:

```go
now := date.Now(r)

count, err := model.Query[models.Order]().
	Where("placed_at", ">=", date.StartOfDay(now)).
	Where("placed_at", "<=", date.EndOfDay(now)).
	Count(r)
```

<a name="comparing-dates"></a>
<!-- ### Comparing dates -->
### Comparing dates

<!-- To check whether a date has passed, use `date.IsPast`, or `date.IsFuture` for one that hasn't come yet. Both compare with the current time from the context. For example, this handler sends users to the billing page once their 30-day trial is over: -->
날짜가 지났는지 확인하려면 `date.IsPast`을 사용하고, 아직 오지 않았는지 확인하려면 `date.IsFuture`을 사용하세요. 둘 다 컨텍스트의 현재 시간과 비교합니다. 예를 들어, 다음 핸들러는 30일 무료 체험이 끝나면 사용자를 결제 페이지로 보냅니다:

```go
func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if date.IsPast(r, user.CreatedAt.AddDate(0, 0, 30)) {
		return web.Redirect("/billing")
	}

	return web.View("dashboard", user)
}
```

<!-- `date.IsToday`, `date.IsTomorrow`, and `date.IsYesterday` take a context too. They answer in the time's own location. Just after midnight UTC, it's still yesterday in Chicago, so convert a time before you ask about a user's day: -->
`date.IsToday`, `date.IsTomorrow`, `date.IsYesterday`도 컨텍스트를 받습니다. 이 함수들은 해당 시간 자체에 지정된 위치를 기준으로 결과를 반환합니다. UTC로 자정이 막 지난 시점에도 시카고에서는 아직 어제이므로, 사용자의 날짜를 확인하기 전에 시간을 변환하세요:

```go
placedToday := date.IsToday(r, order.PlacedAt.In(chicago))
```

<!-- A `date` column, such as an invoice's due date, holds a day rather than a moment, and reads as midnight UTC. Converting it with `In` would move November 20 to the evening of November 19 in Chicago. `date.ShiftTimezone` keeps the day and gives it the user's location, so the checks answer for their calendar: -->
청구서의 납부 기한과 같은 `date` 열은 특정 순간이 아닌 날짜를 저장하며, UTC 자정으로 읽힙니다. 이를 `In`으로 변환하면 11월 20일이 시카고에서는 11월 19일 저녁으로 바뀝니다. `date.ShiftTimezone`은 날짜를 유지하면서 사용자의 위치를 지정하므로, 확인 결과가 사용자의 달력을 기준으로 나옵니다:

```go
due := date.ShiftTimezone(invoice.DueOn, chicago)

dueTomorrow := date.IsTomorrow(r, due)
daysLeft := date.DiffInDays(date.TodayIn(r, chicago), due)
```

<!-- `date.Today` is midnight on the server's clock, which is usually UTC. Converting it with `In` gives the evening before in Chicago, so a form that defaults to `date.Today(r).In(chicago)` shows yesterday's date all morning. For a user's day, use `date.TodayIn`, which starts the day in their location, as `daysLeft` does above. -->
`date.Today`은 서버 시계 기준 자정이며, 서버 시계는 일반적으로 UTC를 사용합니다. 이를 `In`으로 변환하면 시카고에서는 전날 저녁이 되므로, 기본값이 `date.Today(r).In(chicago)`인 폼은 오전 내내 어제 날짜를 표시합니다. 사용자의 날짜를 기준으로 하려면, 위의 `daysLeft`처럼 사용자 위치에서 하루가 시작되는 시간을 반환하는 `date.TodayIn`을 사용하세요.

<!-- To compare two times with each other, use their `Before`, `After`, and `Equal` methods, or these functions, which need no context: -->
두 시간을 서로 비교하려면 각 시간의 `Before`, `After`, `Equal` 메서드를 사용하거나, 컨텍스트가 필요 없는 다음 함수들을 사용하세요:

<!--
| Function | Reports whether |
| --- | --- |
| `date.IsWeekend(t)`, `date.IsWeekday(t)` | `t` is on a Saturday or a Sunday, or on a day from Monday to Friday. |
| `date.IsSameDay(a, b)` | `a` and `b` are on the same date, in `a`'s location. |
| `date.IsBetween(t, start, end)` | `t` is from `start` to `end`, including both. |
-->
| 함수 | 다음 여부를 반환 |
| --- | --- |
| `date.IsWeekend(t)`, `date.IsWeekday(t)` | `t`이 토요일 또는 일요일인지, 아니면 월요일부터 금요일 사이의 날인지 여부. |
| `date.IsSameDay(a, b)` | `a`의 위치에서 `a`과 `b`가 같은 날짜에 해당하는지 여부. |
| `date.IsBetween(t, start, end)` | `t`이 `start`부터 `end`까지의 범위에 있으며 양 끝을 모두 포함함. |

<!-- Compare times with `Equal`, not `==`, which also compares their locations. -->
시간을 비교할 때는 위치까지 비교하는 `==` 대신 `Equal`을 사용하세요.

<a name="the-time-between-dates"></a>
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `date.DiffInDays`, or the whole months with `date.DiffInMonths`. The result is negative when the second time is earlier: -->
체험 기간이 며칠 남았는지 표시하려면 `date.DiffInDays`으로 종료까지 남은 온전한 일수를 계산하거나, `date.DiffInMonths`으로 온전한 개월 수를 계산하세요. 두 번째 시간이 더 이르면 결과는 음수입니다:

```go
trialEndsAt := user.CreatedAt.AddDate(0, 0, 30)

daysLeft := date.DiffInDays(date.Now(r), trialEndsAt)
```

<!-- Both follow the calendar, not a count of hours. A day ends at the same time on the next date, so a 23-hour day across a daylight saving change counts as one. A month ends on the same day of the next month, so January 31 to February 29 is no whole month. For hours, minutes, and seconds, subtract the times, which gives a `time.Duration`: `int(trialEndsAt.Sub(date.Now(r)).Hours())` is the whole hours left. -->
둘 다 시간 수가 아닌 달력을 기준으로 계산합니다. 하루는 다음 날짜의 같은 시각에 끝나므로, 일광 절약 시간제 변경으로 23시간이 된 하루도 하루로 계산합니다. 한 달은 다음 달의 같은 일자에 끝나므로, 1월 31일부터 2월 29일까지는 온전한 한 달이 아닙니다. 시, 분, 초 단위로 계산하려면 두 시간을 빼세요. 그러면 `time.Duration`이 반환됩니다. `int(trialEndsAt.Sub(date.Now(r)).Hours())`는 남은 시간을 시간 단위의 정수로 나타냅니다.

<!-- A list of posts or notifications reads best with relative times. `date.ForHumans` describes how long ago a time was, or how long until it comes, in its largest whole unit. Days, weeks, months, and years follow the calendar, so 30 days from October 5 is still `in 4 weeks`: -->
게시물이나 알림 목록은 상대 시간으로 표시할 때 가장 읽기 좋습니다. `date.ForHumans`은 특정 시간이 얼마나 오래전이었는지, 또는 그때까지 얼마나 남았는지를 정수로 표현할 수 있는 가장 큰 단위로 설명합니다. 일, 주, 월, 년은 달력을 기준으로 하므로, 10월 5일부터 30일 후도 여전히 `in 4 weeks`으로 표시됩니다:

```go
date.ForHumans(r, post.CreatedAt)               // 3 minutes ago
date.ForHumans(r, date.Now(r).AddDate(0, 0, 15)) // in 2 weeks
date.ForHumans(r, date.AddMonths(date.Now(r), 3)) // in 3 months
```

<!-- To describe a length of time instead, such as how long an outage lasted, pass a `time.Duration` to `date.DurationForHumans`: -->
장애가 얼마나 오래 지속되었는지와 같이 시간의 길이를 설명하려면 `time.Duration`을 `date.DurationForHumans`에 전달하세요:

```go
date.DurationForHumans(incident.ResolvedAt.Sub(incident.StartedAt)) // 4 minutes
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Whenever a Laravel function takes a length of time, such as a cache entry's lifetime or a job's delay, pass a `time.Duration`. For example, this caches the number of users for ten minutes: -->
캐시 항목의 수명이나 작업의 지연 시간처럼 Laravel 함수가 시간의 길이를 인수로 받을 때는 `time.Duration`을 전달하세요. 예를 들어, 다음 코드는 사용자 수를 10분 동안 캐시합니다:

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

<!-- Configuration holds lengths of time as `time.Duration` values too. Most come from environment variables, such as `SESSION_LIFETIME` in minutes. To set one in code, set its field in the `configure` function in `bootstrap/app.go`: -->
설정에서도 시간의 길이를 `time.Duration` 값으로 저장합니다. 대부분은 분 단위인 `SESSION_LIFETIME`과 같은 환경 변수에서 가져옵니다. 코드에서 설정하려면 `bootstrap/app.go`의 `configure` 함수에서 해당 필드를 설정하세요:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lifetime = 2 * time.Hour
}
```

<a name="parsing-dates"></a>
<!-- ## Parsing dates -->
## Parsing dates

<!-- When a date arrives as text, such as from a CSV file or another service's API, parse it with `time.Parse` and a layout. For a date without a time of day, or a time without a UTC offset, use `time.ParseInLocation` with the location the text was written in: -->
CSV 파일이나 다른 서비스의 API 등에서 날짜를 텍스트로 받으면 `time.Parse`과 레이아웃으로 파싱하세요. 시각이 없는 날짜나 UTC 오프셋이 없는 시간에는 텍스트를 작성할 때 기준으로 삼은 위치와 함께 `time.ParseInLocation`을 사용하세요:

```go
publishedAt, err := time.Parse(time.RFC3339, "2026-10-05T19:30:00Z")
dueOn, err := time.ParseInLocation(time.DateOnly, "2026-10-05", time.UTC)
meetingAt, err := time.ParseInLocation("01/02/2006 3:04 PM", "10/05/2026 2:30 PM", chicago)
```

<!-- To build a time from its parts, such as a meeting at 2:30 PM in Chicago, use `time.Date`: -->
시카고에서 오후 2:30에 열리는 회의처럼 각 구성 요소로 시간을 만들려면 `time.Date`를 사용하세요:

```go
meeting := time.Date(2026, time.October, 5, 14, 30, 0, 0, chicago)
```

<!-- Request input reads a `time.Time` field from a timestamp with a UTC offset, such as `2026-10-05T19:30:00Z`. In a form, check a field's text with the [date rules](validation.md#dates-and-times): `Date` for a calendar date, `DateTime` for a timestamp, and `DateFormat` for text in a layout of your own, which you then parse with `time.ParseInLocation`. -->
요청 입력은 `2026-10-05T19:30:00Z`처럼 UTC 오프셋이 포함된 타임스탬프에서 `time.Time` 필드를 읽습니다. 폼에서는 [date rules](validation.md#dates-and-times)로 필드의 텍스트를 검사하세요. 달력 날짜에는 `Date`, 타임스탬프에는 `DateTime`, 직접 정의한 레이아웃의 텍스트에는 `DateFormat`를 사용한 다음, 해당 텍스트를 `time.ParseInLocation`로 파싱합니다.

<a name="storing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store moments, such as a post's `created_at`, as `time.Time` fields, and convert them to a user's location only to show them. A model's `time.Time` field reads and writes the `timestamp` columns that the [schema builder](schema.md) creates, in UTC. A column that may be NULL, such as `published_at`, is a `*time.Time`, which reads NULL as `nil`: -->
게시물의 `created_at` 같은 시점은 `time.Time` 필드로 저장하고, 표시할 때만 사용자의 시간대로 변환하세요. 모델의 `time.Time` 필드는 [schema builder](schema.md)가 생성하는 `timestamp` 열을 UTC로 읽고 씁니다. `published_at`처럼 NULL일 수 있는 열은 `*time.Time`이며, NULL을 `nil`로 읽습니다:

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

<!-- A `time.Time` encodes to JSON as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it decodes back to the same moment from JSON and [Inertia](inertia.md) props. To learn how each database stores dates and times, check out the database guide's section on [dates, times, and decimals](database.md#dates-times-and-decimals). -->
`time.Time`는 JSON으로 인코딩될 때 `"2026-10-05T19:30:00Z"`와 같은 RFC 3339 텍스트가 되므로, JSON과 [Inertia](inertia.md) props에서 디코딩하면 동일한 시점으로 복원됩니다. 각 데이터베이스가 날짜와 시간을 저장하는 방법은 데이터베이스 가이드의 [dates, times, and decimals](database.md#dates-times-and-decimals) 섹션을 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with the test client's `Travel` method instead of waiting: -->
[Comparing dates](#comparing-dates)의 체험 기간처럼 시간에 의존하는 코드를 테스트하려면, 기다리는 대신 테스트 클라이언트의 `Travel` 메서드로 애플리케이션의 시계를 앞으로 이동하세요:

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

<!-- After it travels, the application's time stands still until you call `TravelBack`. Each test's application keeps a separate clock, so tests that run in parallel don't move each other's time. To learn about the other clock methods, such as `TravelTo` and `FreezeSecond`, check out the testing guide's section on [time travel](testing.md#time-travel). -->
시간을 이동한 후에는 `TravelBack`를 호출할 때까지 애플리케이션의 시간이 멈춰 있습니다. 각 테스트의 애플리케이션은 별도의 시계를 유지하므로, 병렬로 실행되는 테스트가 서로의 시간을 이동시키지 않습니다. `TravelTo` 및 `FreezeSecond` 같은 다른 시계 메서드에 대해서는 테스트 가이드의 [time travel](testing.md#time-travel) 섹션을 확인하세요.
