<!-- # Dates and Time -->
# Dates and Time

- [Introduction](#introduction)
- [The current time](#the-current-time)
    - [Timezones](#timezones)
- [Formatting dates](#formatting-dates)
    - [Dates in views](#dates-in-views)
- [Date arithmetic](#date-arithmetic)
    - [Comparing dates](#comparing-dates)
    - [The time between dates](#the-time-between-dates)
- [Calendar dates](#calendar-dates)
- [Lengths of time](#lengths-of-time)
- [Parsing dates](#parsing-dates)
- [Storing dates](#storing-dates)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Web applications constantly work with dates and timestamps, from displaying when a post was published to expiring invitations and trials. Dates in Laravel are the standard library's `time` values, so they work with every Go library you already use, and you don't need a separate dependency. -->
웹 애플리케이션은 글의 게시 시각 표시부터 초대와 체험 기간 만료까지 날짜와 타임스탬프를 끊임없이 다룹니다. Laravel의 날짜는 표준 라이브러리의 `time` 값이므로 이미 사용하는 모든 Go 라이브러리와 호환되고 별도 의존성도 필요하지 않습니다.

<!-- Most application code works with three types: -->
대부분의 애플리케이션 코드는 세 가지 타입을 사용합니다:

<!--
| Type | Use it for |
| --- | --- |
| `time.Time` | A moment paired with a location, used for formatting, comparisons, and storage (`date.Now` returns one). |
| `time.Duration` | A length of time, like a cache entry's lifetime or a job's delay. |
| `date.Date` | A [calendar date](#calendar-dates) without a time of day, like an invoice's due date. |
-->
| 타입 | 용도 |
| --- | --- |
| `time.Time` | 위치 정보가 결합된 시점으로, 형식 지정, 비교 및 저장에 사용합니다(`date.Now`이 이 타입의 값을 반환합니다). |
| `time.Duration` | 캐시 항목의 수명이나 작업의 지연 시간과 같은 시간의 길이. |
| `date.Date` | 청구서의 납부 기한처럼 시각이 없는 [calendar date](#calendar-dates). |

<!-- The `date` package adds what the standard library leaves out: the current time on a clock your tests can move, checks like `date.IsPast` and `date.IsToday`, month arithmetic that stops at the end of a short month, and relative times like "3 minutes ago". -->
`date` 패키지는 표준 라이브러리에 없는 기능을 추가합니다. 테스트에서 조정할 수 있는 시계의 현재 시각, `date.IsPast` 및 `date.IsToday` 같은 검사, 일수가 적은 달의 말일을 넘지 않는 월 단위 연산, 그리고 "3분 전" 같은 상대 시간 표현을 제공합니다.

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `date.Now` returns the current time as a `time.Time`. It reads the application's clock from the context you pass, which in a handler is `r`, and in a command or a job is its `ctx`: -->
`date.Now`는 현재 시각을 `time.Time`으로 반환합니다. 전달한 컨텍스트에서 애플리케이션 시계를 읽습니다. 핸들러에서는 `r`을, 명령어나 잡에서는 해당 `ctx`를 전달합니다.

```go
import "go.laravel.com/date"

now := date.Now(r)

now.Year()    // 2026
now.Month()   // October
now.Weekday() // Monday
```

<!-- Always read the time with `date.Now`, not the standard library's `time.Now`, so your [tests](#testing) can move the clock. For today's date without a time, call `date.Today`, which returns a [`date.Date`](#calendar-dates) in the server's location, usually UTC. For today's date in a user's location, call `date.TodayIn(r, chicago)` instead. -->
[tests](#testing)에서 시계를 움직일 수 있도록 항상 표준 라이브러리의 `time.Now` 대신 `date.Now`로 시각을 읽으세요. 시각 없이 오늘 날짜를 얻으려면 `date.Today`를 호출합니다. 이 함수는 보통 UTC인 서버의 위치를 기준으로 [`date.Date`](#calendar-dates)를 반환합니다. 사용자의 위치를 기준으로 오늘 날짜를 얻으려면 대신 `date.TodayIn(r, chicago)`를 호출합니다.

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- Laravel has no application-wide timezone setting. `date.Now` returns the time in the server's location, which is usually UTC. Keep your dates in UTC while you calculate and store them, and convert them with the time's `In` method when you show a user their local time: -->
Laravel에는 애플리케이션 전체에 적용하는 시간대 설정이 없습니다. `date.Now`는 서버의 위치를 기준으로 시각을 반환하며 보통 UTC입니다. 계산하고 저장할 때는 날짜를 UTC로 유지하고, 사용자에게 현지 시각을 표시할 때 시간 값의 `In` 메서드로 변환하세요.

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return web.Fail(err)
}

local := post.CreatedAt.In(chicago)
```

<!-- Laravel includes the IANA time zone database in your application's binary, so names like `America/Chicago` load even on a server or container that doesn't have one installed. -->
Laravel은 애플리케이션 바이너리에 IANA 시간대 데이터베이스를 포함하므로, 이 데이터베이스가 설치되지 않은 서버나 컨테이너에서도 `America/Chicago` 같은 이름을 로드할 수 있습니다.

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call its `Format` method with a layout. A layout is the date January 2, 2006 at 3:04:05 PM, written the way you'd like your date to look: -->
날짜를 표시하려면 레이아웃을 전달하여 `Format` 메서드를 호출합니다. 레이아웃은 2006년 1월 2일 오후 3시 4분 5초를 원하는 날짜 표시 형식으로 작성한 것입니다.

```go
now := date.Now(r)

now.Format("January 2, 2006") // October 5, 2026
now.Format("Jan 2, 15:04")    // Oct 5, 14:30
now.Format("Monday, 3:04 PM") // Monday, 2:30 PM
now.Format(time.DateOnly)     // 2026-10-05
```

<!-- The `time` package's documentation lists every [layout element](https://pkg.go.dev/time#pkg-constants) and the predefined layouts, including `time.DateOnly` and `time.RFC3339`. A time formats in its own location, so convert it with `In` first to show a user's local time. -->
`time` 패키지 문서에는 모든 [layout element](https://pkg.go.dev/time#pkg-constants) 및 `time.DateOnly`와 `time.RFC3339`를 비롯한 미리 정의된 레이아웃이 나열되어 있습니다. 시각은 자체 시간대를 기준으로 형식이 지정되므로, 사용자의 현지 시각을 표시하려면 먼저 `In`로 변환하세요.

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` function formats a time with the same layouts, and the `forHumans` function describes it relative to now, as [`date.ForHumans`](#the-time-between-dates) does in Go code. Without a layout, `date` renders times like `October 5, 2026`. Times display in their own location unless you give a location's name after the layout: -->
[templates](templates.md)에서는 `date` 함수가 같은 레이아웃으로 시각의 형식을 지정합니다. `forHumans` 함수는 Go 코드의 [`date.ForHumans`](#the-time-between-dates)처럼 현재를 기준으로 상대 시각을 표시합니다. 레이아웃이 없으면 `date`는 `October 5, 2026`처럼 표시합니다. 레이아웃 뒤에 위치 이름을 지정하지 않으면 시간 값 자체의 위치로 표시합니다.

```html
{{/* October 5, 2026 */}}
<time datetime="{{date "2006-01-02T15:04:05Z07:00" .CreatedAt}}">{{date .CreatedAt}}</time>

{{date "Jan 2, 15:04" .CreatedAt}}                     {{/* Oct 5, 14:30 */}}
{{date "Jan 2, 15:04" "America/Chicago" .CreatedAt}}   {{/* Oct 5, 09:30 */}}
{{forHumans .CreatedAt}}                               {{/* 3 minutes ago */}}
```

<a name="date-arithmetic"></a>
<!-- ## Date arithmetic -->
## Date arithmetic

<!-- To find the time two hours from now, call the time's `Add` method with a `time.Duration`. For days, call `AddDate` instead, so adding a day across a daylight saving change keeps the same time of day. Each returns a new time and leaves the original as it was: -->
지금부터 두 시간 뒤의 시각은 `time.Duration`을 전달하여 시간 값의 `Add` 메서드를 호출하면 구할 수 있습니다. 날짜 단위로 더할 때는 `AddDate`를 사용하세요. 일광 절약 시간 전환을 지나 하루를 더해도 같은 시각을 유지합니다. 두 메서드 모두 새 시간 값을 반환하고 원래 값은 그대로 둡니다.

```go
now := date.Now(r)

now.Add(2*time.Hour + 30*time.Minute)
now.Add(-15 * time.Minute)
now.AddDate(0, 0, 7)  // A week from now
now.AddDate(0, 0, -3) // Three days ago
```

<!-- For months and years, use `date.AddMonths` and `date.AddYears`. When the new month is too short for the day, they stop at its last day, so a monthly subscription that started on January 31 renews on February 28. `AddDate` would overflow into March instead: -->
월과 연도에는 `date.AddMonths`와 `date.AddYears`를 사용하세요. 새 달에 해당 날짜가 없으면 마지막 날에서 멈춥니다. 따라서 1월 31일에 시작한 월간 구독은 2월 28일에 갱신됩니다. 반면 `AddDate`는 넘치는 날짜를 3월로 넘깁니다.

```go
renewsAt := date.AddMonths(subscription.StartedAt, 1)
anniversary := date.AddYears(user.CreatedAt, 1)
```

<!-- To move a time to the start or end of a period (for example, to count the orders placed today), use these functions. Each keeps the time's location, and the time's `Truncate` method rounds it down to a unit: -->
시각을 기간의 시작이나 끝으로 옮기려면(예를 들어 오늘 접수된 주문 수를 세려면) 다음 함수를 사용하세요. 각 함수는 시각의 시간대를 유지하며, 시각의 `Truncate` 메서드는 지정한 단위로 내림합니다.

```go
date.StartOfDay(now)      // October 5, 00:00:00
date.EndOfDay(now)        // October 5, 23:59:59.999999999
date.StartOfWeek(now)     // Monday, October 5, 00:00:00
date.FirstOfMonth(now)    // October 1, 00:00:00
date.LastOfMonth(now)     // October 31, 23:59:59.999999999
now.Truncate(time.Minute) // October 5, 14:30:00
```

<a name="comparing-dates"></a>
<!-- ### Comparing dates -->
### Comparing dates

<!-- To check whether a date has passed, use `date.IsPast`, or `date.IsFuture` for one that hasn't come yet. Both compare with `date.Now`, so they take the context. This handler sends users to the billing page once their 30-day trial is over: -->
날짜가 지났는지는 `date.IsPast`로, 아직 오지 않았는지는 `date.IsFuture`로 확인합니다. 두 함수 모두 `date.Now`와 비교하므로 컨텍스트를 받습니다. 다음 핸들러는 30일 체험 기간이 끝난 사용자를 결제 페이지로 보냅니다.

```go
func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if date.IsPast(r, user.CreatedAt.AddDate(0, 0, 30)) {
		return web.Redirect("/billing")
	}

	return web.View("dashboard", user)
}
```

<!-- The other checks are `date.IsToday`, `date.IsTomorrow`, `date.IsYesterday`, `date.IsWeekend`, and `date.IsWeekday`. They use the time's own location. Just after midnight UTC, it's still yesterday in Chicago, so convert the time before you ask about a user's day: -->
다른 검사 함수로는 `date.IsToday`, `date.IsTomorrow`, `date.IsYesterday`, `date.IsWeekend`, `date.IsWeekday`가 있습니다. 각 함수는 시간 값 자체의 위치를 사용합니다. UTC로 자정이 막 지난 시각에도 시카고는 아직 전날이므로 사용자 기준의 날짜를 확인하기 전에 시간 값을 변환하세요.

```go
date.IsToday(r, user.CreatedAt.In(chicago))
```

<!-- To compare two times, use their `Before`, `After`, and `Equal` methods, or `date.IsSameDay` and `date.IsBetween` (`date.IsBetween` includes both ends). Compare times with `Equal` rather than `==`, which also compares their locations: -->
두 시간 값을 비교하려면 `Before`, `After`, `Equal` 메서드나 `date.IsSameDay`, `date.IsBetween`을 사용합니다(`date.IsBetween`은 양 끝을 포함합니다). 위치까지 비교하는 `==` 대신 `Equal`로 시간 값을 비교하세요.

```go
startsAt := date.Now(r)
endsAt := startsAt.AddDate(0, 0, 7)

if invoice.PaidAt.Before(invoice.DueAt) {
	// Paid before the due date...
}

if date.IsSameDay(event.StartsAt, event.EndsAt) {
	// Single-day event...
}

if date.IsBetween(date.Now(r), startsAt, endsAt) {
	// Promotion is currently active...
}
```

<a name="the-time-between-dates"></a>
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `date.DiffInDays`, or the whole months with `date.DiffInMonths`. The result is negative when the second time is earlier. Both follow the calendar rather than counting hours, so a 23-hour day across a daylight saving change still counts as one day: -->
체험 기간이 며칠 남았는지 표시하려면 `date.DiffInDays`로 종료까지의 온전한 일수를, `date.DiffInMonths`로 온전한 개월 수를 구합니다. 두 번째 시각이 더 이르면 결과는 음수입니다. 두 함수는 시간을 세는 대신 달력을 따릅니다. 따라서 일광 절약 시간 전환으로 하루가 23시간이어도 하루로 셉니다.

```go
trialEndsAt := user.CreatedAt.AddDate(0, 0, 30)

daysLeft := date.DiffInDays(date.Now(r), trialEndsAt)
```

<!-- For hours, minutes, and seconds, subtract the times with `Sub`, which returns a `time.Duration`: -->
시, 분, 초의 차이는 `Sub`로 시간 값을 빼서 구합니다. 결과는 `time.Duration`입니다.

```go
elapsed := finishedAt.Sub(startedAt)

elapsed.Hours()   // 2.5
elapsed.Minutes() // 150
```

<!-- `date.ForHumans` formats a time as a human-readable relative string, in its largest whole unit: -->
`date.ForHumans`는 시간 값을 가장 큰 정수 단위로 표현한, 사람이 읽기 쉬운 상대 시간 문자열로 만듭니다.

```go
date.ForHumans(r, user.CreatedAt)                   // 3 minutes ago
date.ForHumans(r, user.CreatedAt.AddDate(0, 0, 30)) // in 4 weeks
```

<!-- In a table or activity feed, use `date.CompactForHumans` to shorten the unit while keeping `ago` or `in`: -->
표나 활동 피드에서는 `date.CompactForHumans`를 사용하여 `ago`나 `in`은 유지하고 단위 표기를 줄입니다.

```go
date.CompactForHumans(r, user.CreatedAt) // 3m ago
```

<!-- To describe a length of time instead, like how long an outage lasted, pass a `time.Duration` to `date.DurationForHumans`: -->
대신 장애가 지속된 시간처럼 시간의 길이를 표현하려면 `time.Duration`를 `date.DurationForHumans`에 전달하세요.

```go
date.DurationForHumans(incident.ResolvedAt.Sub(incident.StartedAt)) // 4 minutes
```

<a name="calendar-dates"></a>
<!-- ## Calendar dates -->
## Calendar dates

<!-- Sometimes you need a day on the calendar with no time of day, such as an invoice's due date or a user's birthday. A `time.Time` would give the date a time and a location, and converting it to a user's location could move November 20 to the evening of November 19. Use a `date.Date` instead, which holds only a year, a month, and a day: -->
청구서 만기일이나 사용자의 생일처럼 시각이 없는 달력상의 날짜가 필요할 때가 있습니다. `time.Time`을 사용하면 날짜에 시각과 위치가 부여되어 사용자의 위치로 변환할 때 11월 20일이 11월 19일 저녁으로 바뀔 수 있습니다. 대신 연도, 월, 일만 담는 `date.Date`를 사용하세요.

```go
type Invoice struct {
	ID     int64      `json:"id"`
	DueOn  date.Date  `json:"due_on"`
	PaidOn *date.Date `json:"paid_on"`
}
```

<!-- To ask whether an invoice is overdue for a user, compare its date with today's date in the user's location. Compare dates with `==`, `Before`, and `After`, and count the days between them with `DaysUntil`, which is negative when the other date is earlier: -->
사용자 기준으로 청구서가 연체되었는지 확인하려면 만기일을 사용자 위치의 오늘 날짜와 비교합니다. 날짜 비교에는 `==`, `Before`, `After`를 사용하고, 두 날짜 사이의 일수는 `DaysUntil`로 구합니다. 다른 날짜가 더 이르면 음수가 반환됩니다.

```go
today := date.TodayIn(r, chicago)

overdue := invoice.DueOn.Before(today)
dueToday := invoice.DueOn == today
daysLeft := today.DaysUntil(invoice.DueOn)
```

<!-- To move a date, call its `AddDays`, `AddMonths`, or `AddYears` method. `AddMonths` stops at the end of a short month, as `date.AddMonths` does for a time. To show a date, call `Format` with a layout, `String` for `2026-11-20`, or `ForHumans` for a string like `in 3 days`: -->
날짜를 옮기려면 해당 날짜의 `AddDays`, `AddMonths` 또는 `AddYears` 메서드를 호출하세요. `AddMonths`는 `date.AddMonths`가 시각에 대해 처리하는 것처럼 일수가 적은 달의 말일을 넘지 않습니다. 날짜를 표시하려면 레이아웃을 지정하여 `Format`를 호출하거나, `2026-11-20` 형식에는 `String`를, `in 3 days` 같은 문자열에는 `ForHumans`를 호출하세요.

```go
invoice.DueOn.AddDays(-3)               // 2026-11-17
invoice.DueOn.Format("January 2, 2006") // November 20, 2026
invoice.DueOn.ForHumans(r)              // in 3 days
```

<!-- To get the date of a time, call `date.Of(t.In(chicago))`, which takes the date in the time's own location. To go the other way, for example to query the orders placed on a day, `invoice.DueOn.In(chicago)` returns midnight at the start of the date in Chicago. -->
시각에서 날짜를 얻으려면 `date.Of(t.In(chicago))`를 호출하세요. 이 함수는 해당 시각의 자체 시간대를 기준으로 날짜를 가져옵니다. 반대로 변환하려는 경우, 예를 들어 특정 날짜에 접수된 주문을 조회하려는 경우에는 `invoice.DueOn.In(chicago)`가 시카고에서 해당 날짜가 시작되는 자정을 반환합니다.

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Whenever a Laravel function accepts a length of time, such as a cache entry's lifetime or a job's delay, pass a `time.Duration` like `10 * time.Minute`. For example, this handler caches the user count for ten minutes: -->
캐시 항목의 수명이나 잡의 지연 시간처럼 Laravel 함수가 시간 길이를 받으면 `10 * time.Minute` 같은 `time.Duration`을 전달합니다. 다음 핸들러는 사용자 수를 10분간 캐시합니다.

```go
import (
	"time"

	"go.laravel.com/cache"
	"go.laravel.com/db"
)

count, err := db.Table("users").Count(r)
if err != nil {
	return web.Fail(err)
}

err = cache.Put(r, "users:count", count, 10*time.Minute)
```

<!-- Job delays and temporary signed URLs also accept an explicit target time through their `Until` forms, including `queue.DelayUntil` and `urls.TemporarySignedRouteUntil`. -->
작업 지연과 임시 서명 URL도 `queue.DelayUntil` 및 `urls.TemporarySignedRouteUntil`를 비롯한 `Until` 형태를 통해 명시적인 목표 시각을 받습니다.

<!-- Configuration holds lengths of time as `time.Duration` values too, like your session lifetime, which most applications set in minutes with `SESSION_LIFETIME`. To set one in code, change its field in your options' `Configure` function in `bootstrap/app.go`: -->
설정에서도 세션 수명과 같은 시간 길이를 `time.Duration` 값으로 저장하며, 대부분의 애플리케이션은 `SESSION_LIFETIME`을 사용해 세션 수명을 분 단위로 설정합니다. 코드에서 시간 길이를 설정하려면 `bootstrap/app.go`에 있는 옵션의 `Configure` 함수에서 해당 필드를 변경하세요:

```go
func Options() laravel.Options {
	return laravel.Options{
		Configure: func(cfg *config.Config, env *config.Env) {
			cfg.Session.Lifetime = 2 * time.Hour
		},
		// ...
	}
}
```

<!-- To learn more, check out the configuration guide's section on [changing Laravel's configuration](configuration.md#changing-laravels-configuration). -->
자세한 내용은 설정 가이드의 [changing Laravel's configuration](configuration.md#changing-laravels-configuration) 절을 참고하세요.

<a name="parsing-dates"></a>
<!-- ## Parsing dates -->
## Parsing dates

<!-- When dates arrive as text from a form, an API, or a file, parse them with `time.Parse` and a layout. For a time written without a UTC offset, use `time.ParseInLocation` with the location the text was written in. For a calendar date, use `date.Parse`: -->
폼, API, 파일에서 텍스트로 받은 날짜는 `time.Parse`와 레이아웃으로 파싱합니다. UTC 오프셋 없이 작성한 시각에는 텍스트를 작성한 위치와 함께 `time.ParseInLocation`을 사용하세요. 달력 날짜에는 `date.Parse`를 사용합니다.

```go
publishedAt, err := time.Parse(time.RFC3339, "2026-10-05T19:30:00Z")
meetingAt, err := time.ParseInLocation("01/02/2006 3:04 PM", "10/05/2026 2:30 PM", chicago)
dueOn, err := date.Parse("2026-10-05")
```

<!-- To build a time from its calendar parts (for example, a meeting scheduled for 2:30 PM in Chicago), use `time.Date`: -->
달력상의 구성 요소로 시간을 만들려면(예를 들어, 시카고에서 오후 2:30에 예정된 회의) `time.Date`을 사용하세요:

```go
meeting := time.Date(2026, time.October, 5, 14, 30, 0, 0, chicago)
```

<!-- Request input [binds](requests.md#retrieving-input) directly into these types: a `time.Time` field reads a timestamp with a UTC offset (`2026-10-05T19:30:00Z`), and a `date.Date` field reads a calendar date (`2026-10-05`). In a validated form, the [date rules](validation.md#dates-and-times) check a field's text: `Date` for a calendar date, `DateTime` for a timestamp, and `DateFormat` for text in a layout of your own, which you then parse with `time.ParseInLocation`. -->
요청 입력은 이러한 타입으로 직접 [binds](requests.md#retrieving-input)됩니다. `time.Time` 필드는 UTC 오프셋이 있는 타임스탬프(`2026-10-05T19:30:00Z`)를 읽고, `date.Date` 필드는 달력 날짜(`2026-10-05`)를 읽습니다. 유효성 검사를 수행하는 폼에서 [date rules](validation.md#dates-and-times)는 필드의 텍스트를 검사합니다. 달력 날짜에는 `Date`, 타임스탬프에는 `DateTime`, 직접 지정한 레이아웃의 텍스트에는 `DateFormat`을 사용하며, 이 텍스트는 이후 `time.ParseInLocation`으로 파싱합니다.

<a name="storing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store moments like a post's `created_at` as `time.Time`, and convert them to a user's location when you show them. A `time.Time` field maps to the columns created by [`Timestamps()`](schema.md#column-types) and `SoftDeletes()`, in UTC, and a `date.Date` field maps to `date` columns. A column that may be NULL (like `published_at`) is a pointer, which reads NULL as `nil`: -->
게시물의 `created_at`과 같은 시점은 `time.Time`으로 저장하고, 표시할 때 사용자의 시간대로 변환하세요. `time.Time` 필드는 [`Timestamps()`](schema.md#column-types)과 `SoftDeletes()`가 생성하는 컬럼에 UTC로 매핑되며, `date.Date` 필드는 `date` 컬럼에 매핑됩니다. NULL일 수 있는 컬럼(예: `published_at`)은 포인터이며, NULL을 `nil`로 읽습니다:

```go
type Post struct {
	ID          int64      `json:"id"`
	Title       string     `json:"title"`
	PublishedOn *date.Date `json:"published_on"`
	CreatedAt   time.Time  `json:"created_at"`
}

recent, err := model.Query[models.Post]().
	Where("created_at", ">", date.Now(r).AddDate(0, 0, -7)).
	Get(r)
```

<!-- By default, Laravel stores times with microsecond precision and truncates outgoing times to that precision before writing them to the database. You may change this with `DB_TIME_PRECISION`. To learn more, check out the database guide's section on [time precision](database.md#time-precision). -->
기본적으로 Laravel은 시간을 마이크로초 정밀도로 저장하며, 데이터베이스에 쓰기 전에 저장할 시간을 해당 정밀도까지 잘라냅니다. `DB_TIME_PRECISION`으로 이를 변경할 수 있습니다. 자세한 내용은 데이터베이스 가이드의 [time precision](database.md#time-precision) 섹션을 참고하세요.

<!-- A `time.Time` encodes to JSON as RFC 3339 text (for example, `"2026-10-05T19:30:00Z"`), so it round-trips through JSON and [Inertia](inertia.md) props. To learn how each database stores dates and times, check out the database guide's section on [dates, times, and decimals](database.md#dates-times-and-decimals). -->
`time.Time`은 JSON에서 RFC 3339 텍스트(예: `"2026-10-05T19:30:00Z"`)로 인코딩되므로, JSON과 [Inertia](inertia.md) props를 통해 왕복 변환할 수 있습니다. 각 데이터베이스가 날짜와 시간을 저장하는 방식은 데이터베이스 가이드의 [dates, times, and decimals](database.md#dates-times-and-decimals) 섹션을 참고하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with the test client's `Travel` method instead of waiting: -->
[Comparing dates](#comparing-dates)의 체험 기간처럼 시간에 의존하는 코드를 테스트할 때는 기다리는 대신 테스트 클라이언트의 `Travel` 메서드로 애플리케이션 시계를 앞으로 이동합니다.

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

<!-- For the other clock methods, such as `TravelTo` and `Freeze`, and details on how the time stands still after it travels, check out the testing guide's section on [time travel](testing.md#time-travel). -->
`TravelTo`와 `Freeze` 같은 다른 시계 메서드 및 이동 후 시간이 멈추는 방식은 테스트 가이드의 [time travel](testing.md#time-travel) 절을 참고하세요.
