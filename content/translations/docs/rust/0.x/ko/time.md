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
- [Lengths of time](#lengths-of-time)
- [Parsing dates](#parsing-dates)
- [Storing dates](#storing-and-serializing-dates)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Web applications constantly work with dates and timestamps, from displaying when a post was published to expiring invitations and trials. Laravel re-exports the [Jiff](https://docs.rs/jiff) date and time library as `laravel::time`, so you do not need to add a separate dependency. Jiff handles timezone conversions, daylight saving transitions, and calendar-aware arithmetic (so adding one month to January 31 lands on the end of February). -->
웹 애플리케이션은 게시물 게시 시각 표시부터 초대와 체험 기간 만료까지 날짜와 타임스탬프를 끊임없이 다룹니다. Laravel은 [Jiff](https://docs.rs/jiff) 날짜·시간 라이브러리를 `laravel::time`으로 다시 내보내므로 별도 의존성을 추가할 필요가 없습니다. Jiff는 시간대 변환, 일광 절약 시간 전환, 달력을 고려한 연산을 처리합니다. 예를 들어 1월 31일에 한 달을 더하면 2월의 마지막 날이 됩니다.

<!-- Most application code works with three types: -->
대부분의 애플리케이션 코드는 다음 세 가지 타입을 사용합니다:

<!--
| Type | Use it for |
| --- | --- |
| `ZonedDateTime` | A moment paired with a timezone, used for formatting and calendar calculations (`laravel::now()` returns one). |
| `Timestamp` | A timezone-independent instant, ideal for database storage and comparisons. |
| `civil::Date` | A calendar date without a time of day, like a birthday. |
-->
| 타입 | 용도 |
| --- | --- |
| `ZonedDateTime` | 시간대와 결합된 시점으로, 서식 지정 및 달력 계산에 사용됩니다(`laravel::now()`이 이 타입을 반환합니다). |
| `Timestamp` | 시간대에 독립적인 시점으로, 데이터베이스 저장 및 비교에 적합합니다. |
| `civil::Date` | 생일처럼 하루 중 시각이 없는 달력 날짜. |

<!-- The `Dates` trait in `laravel::time` adds convenience helpers (`is_past`, `plus`, `minus`, `diff_in_days`, `format`) to all three types, and is included in the [prelude](prelude.md). -->
`laravel::time`의 `Dates` 트레이트는 세 타입 모두에 편의 헬퍼(`is_past`, `plus`, `minus`, `diff_in_days`, `format`)를 추가하며, [prelude](prelude.md)에 포함되어 있습니다.

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `laravel::now()` returns the current time as a `ZonedDateTime` in UTC. You may call it anywhere in your application, including in a handler or a job: -->
`laravel::now()`는 현재 시간을 UTC의 `ZonedDateTime`로 반환합니다. 핸들러나 작업을 포함해 애플리케이션 어디에서나 호출할 수 있습니다:

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

<!-- Always read the time with `laravel::now()`, not Jiff's `ZonedDateTime::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC. -->
[tests](#testing)에서 시계를 이동할 수 있도록 Jiff의 `ZonedDateTime::now()`나 표준 라이브러리의 `SystemTime::now()` 대신 항상 `laravel::now()`로 시간을 읽으세요. 시간 없이 오늘 날짜만 필요하면 UTC의 `civil::Date`를 반환하는 `laravel::time::today()`를 호출하세요.

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- Laravel has no application-wide timezone setting. Its clock, time travel in tests, and [scheduled tasks](scheduling.md#timezones) all use UTC. Keep your dates in UTC while you calculate and store them, and convert them with `in_tz` when you show a user their local time: -->
Laravel에는 애플리케이션 전체의 시간대 설정이 없습니다. 시계, 테스트의 시간 이동, [scheduled tasks](scheduling.md#timezones)는 모두 UTC를 사용합니다. 계산하고 저장할 때는 날짜를 UTC로 유지하고, 사용자에게 현지 시각을 보여줄 때 `in_tz`로 변환하세요.

```rust
let chicago = laravel::now().in_tz("America/Chicago")?;
```

<!-- Jiff includes the IANA time zone database, so names like `America/Chicago` work even on a server that doesn't have one installed. -->
Jiff에는 IANA 시간대 데이터베이스가 포함되어 있으므로, 이 데이터베이스가 설치되지 않은 서버에서도 `America/Chicago` 같은 이름을 사용할 수 있습니다.

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call `format` with `strftime`'s `%` directives: -->
날짜를 표시하려면 `strftime`의 `%` 지시자를 지정하여 `format`을 호출하세요.

```rust
use laravel::time::Dates;

let now = laravel::now();

now.format("%B %-d, %Y");        // October 5, 2026
now.format("%b %-d, %H:%M");     // Oct 5, 14:30
now.format("%A, %-I:%M %p");     // Monday, 2:30 PM
now.format("%Y-%m-%d");          // 2026-10-05
```

<!-- Jiff's documentation lists [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/). `format` panics on an invalid format, so cover the formats you write with a test. A `Timestamp` formats in UTC, so convert it with `in_tz` first to show a user's local time. -->
Jiff 문서에 [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/)가 정리되어 있습니다. 잘못된 형식을 지정하면 `format`이 패닉을 일으키므로 사용하는 형식을 테스트하세요. `Timestamp`는 UTC로 형식화되므로 사용자 현지 시각을 표시하려면 먼저 `in_tz`로 변환하세요.

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter formats a relative time string matching [`for_humans`](#the-time-between-dates) in Rust. Without a format, `date` renders dates like `October 5, 2026`. Dates display in UTC unless you pass a `tz`: -->
[templates](templates.md)에서 `date` 필터는 같은 지시자로 날짜를 형식화하고, `for_humans` 필터는 Rust의 [`for_humans`](#the-time-between-dates)와 같은 상대 시간 문자열을 만듭니다. 형식을 지정하지 않으면 `date`는 `October 5, 2026` 같은 형태로 날짜를 표시합니다. `tz`를 전달하지 않으면 UTC로 표시됩니다.

```html
<time datetime="{{ post.created_at }}">{{ post.created_at|date }}</time>   {# October 5, 2026 #}
{{ post.created_at|date("%b %-d, %H:%M") }}                               {# Oct 5, 14:30 #}
{{ post.created_at|date(tz="America/Chicago") }}                          {# October 5, 2026 #}
{{ post.created_at|for_humans }}                                           {# 3 minutes ago #}
```

<a name="date-arithmetic"></a>
<!-- ## Date arithmetic -->
## Date arithmetic

<!-- To find the date a week from now or three days ago, call `plus` or `minus` with a span. Each returns a new date and leaves the original as it was. `ToSpan`, which the prelude also imports, builds spans from integers in any unit: -->
일주일 뒤나 사흘 전의 날짜를 구하려면 기간을 전달해 `plus`나 `minus`를 호출하세요. 둘 다 원본을 변경하지 않고 새 날짜를 반환합니다. prelude에 포함된 `ToSpan`으로 정수를 원하는 단위의 기간으로 만들 수 있습니다.

```rust
use laravel::time::{Dates, ToSpan};

let now = laravel::now();

now.plus(1.week());
now.minus(3.days());
now.plus(2.hours().minutes(30));
now.plus(1.month());   // A month after January 31 is February 28
```

<!-- Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change preserves the same time of day. For spans from user input, use Jiff's `checked_add` and `checked_sub` instead, which return an error rather than panicking when the computed date falls outside the years -9999 to 9999. -->
일, 주, 월은 날짜의 시간대를 따르므로, 일광 절약 시간 전환을 거쳐 하루를 더해도 하루 중 시각은 동일하게 유지됩니다. 사용자 입력으로 받은 기간에는 대신 Jiff의 `checked_add`와 `checked_sub`를 사용하세요. 계산된 날짜가 -9999년부터 9999년까지의 범위를 벗어나면 패닉을 일으키는 대신 오류를 반환합니다.

<!-- To move a date to the start or end of a period (for example, to count the orders placed today), use these Jiff methods. Each returns a `Result`: -->
날짜를 특정 기간의 시작이나 끝으로 이동하려면(예를 들어 오늘 접수된 주문 수를 세려면) 다음 Jiff 메서드를 사용하세요. 각 메서드는 `Result`를 반환합니다:

```rust
use laravel::time::Unit;

now.start_of_day()?;
now.end_of_day()?;
now.first_of_month()?;
now.last_of_month()?;
now.round(Unit::Minute)?;
```

<a name="comparing-dates"></a>
<!-- ### Comparing dates -->
### Comparing dates

<!-- To check whether a date has passed, use `is_past`, or `is_future` for one that hasn't come yet. Both compare with `laravel::now()`. This handler sends users to the billing page once their 30-day trial is over: -->
날짜가 지났는지는 `is_past`로, 아직 오지 않았는지는 `is_future`로 확인합니다. 둘 다 `laravel::now()`와 비교합니다. 다음 핸들러는 30일 체험 기간이 끝난 사용자를 결제 페이지로 보냅니다.

```rust
use laravel::prelude::*;

pub async fn show(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.created_at.plus(30.days()).is_past() {
        return Ok(Redirect::to("/billing").into_response());
    }

    Ok(view("dashboard", data! { name => &user.name }).into_response())
}
```

<!-- The other checks are `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, and `is_weekday`. They use a `ZonedDateTime`'s own timezone, and UTC for a `Timestamp`. Just after midnight UTC, it's still yesterday in Chicago, so convert the date before you ask about a user's day: -->
다른 검사 메서드로는 `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, `is_weekday`가 있습니다. `ZonedDateTime`에서는 해당 날짜의 시간대를, `Timestamp`에서는 UTC를 사용합니다. UTC 자정 직후에는 시카고에서 아직 전날이므로 사용자의 날짜를 확인하기 전에 변환하세요.

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

<!-- To compare two dates, use standard operators like `<` and `==`, or `is_same_day` and `is_between` (`is_between` is inclusive of both endpoints): -->
두 날짜를 비교하려면 `<`와 `==` 같은 표준 연산자나 `is_same_day`와 `is_between`를 사용하세요(`is_between`는 양쪽 끝점을 모두 포함합니다):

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
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `diff_in_days`. `diff_in_hours`, `diff_in_minutes`, and `diff_in_seconds` count the other units. The result is negative when the other date is earlier: -->
체험 기간의 남은 일수를 표시하려면 `diff_in_days`로 종료까지 남은 온전한 일수를 계산하세요. 다른 단위는 `diff_in_hours`, `diff_in_minutes`, `diff_in_seconds`로 계산합니다. 비교 대상 날짜가 이전이면 결과가 음수입니다.

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

<!-- For a span broken across several units (2 hours and 30 minutes, for example), use Jiff's `until` and `since`. Pass a `(Unit, &date)` tuple when you want to specify the largest unit in the span: -->
여러 단위로 나뉜 기간(예: 2시간 30분)에는 Jiff의 `until`와 `since`를 사용하세요. 기간에서 가장 큰 단위를 지정하려면 `(Unit, &date)` 튜플을 전달하세요:

```rust
use laravel::time::Unit;

let elapsed = finished_at.since(&started_at)?;

elapsed.get_hours();    // 2
elapsed.get_minutes();  // 30

let remaining = laravel::now().until((Unit::Day, &deadline))?;

remaining.get_days();   // 4
remaining.get_hours();  // 6
```

<!-- `for_humans` formats a date as a human-readable relative string: -->
`for_humans`는 날짜를 사람이 읽기 쉬운 상대 시간 문자열로 형식화합니다.

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

<!-- In a table or activity feed, use `compact_for_humans` to shorten the unit while keeping `ago` or `in`: -->
표나 활동 피드에서는 `compact_for_humans`로 `ago`나 `in`을 유지하면서 단위를 축약할 수 있습니다.

```rust
user.created_at.compact_for_humans();   // 3m ago
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Whenever a Laravel API accepts a duration, such as a cache TTL or a job delay, pass a span like `10.minutes()`. For example, this caches the user count for ten minutes: -->
캐시 TTL이나 잡 지연처럼 Laravel API가 기간을 받는 곳에는 `10.minutes()` 같은 기간을 전달하세요. 예를 들어 다음 코드는 사용자 수를 10분간 캐시합니다.

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

<!-- Job delays and temporary URL expirations also accept an explicit target date, like `laravel::now().end_of_day()?`. -->
작업 지연과 임시 URL 만료에도 `laravel::now().end_of_day()?`처럼 명시적인 목표 날짜를 지정할 수 있습니다.

<!-- When Laravel stores or exposes a configured duration (your session lifetime, for example), it uses `ExactDuration`. You may compare it directly against a span (`lifetime > 1.hour()`), and it dereferences to `std::time::Duration` for standard library or third-party APIs. To assign one in [configuration](configuration.md), call `.into()` on a span in `src/app.rs`: -->
Laravel은 설정된 기간(예: 세션 수명)을 저장하거나 노출할 때 `ExactDuration`을 사용합니다. 이를 기간 값(`lifetime > 1.hour()`)과 직접 비교할 수 있으며, 표준 라이브러리나 서드파티 API에서 사용할 수 있도록 `std::time::Duration`으로 역참조됩니다. [configuration](configuration.md)에서 값을 할당하려면 `src/app.rs`의 기간 값에 대해 `.into()`을 호출하세요:

```rust
Application::configure()
    .with_config(|config, _| {
        config.session.lifetime = 2.hours().into();
    })
```

<a name="parsing-dates"></a>
<!-- ## Parsing dates -->
## Parsing dates

<!-- When dates arrive as strings from a form, API, or file, call `parse` with the target type: -->
폼, API, 파일에서 날짜가 문자열로 들어오면 대상 타입의 `parse`를 호출하세요.

```rust
use laravel::time::{Timestamp, ZonedDateTime, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: ZonedDateTime = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

<!-- To construct a date from individual calendar components, such as a meeting scheduled for 2:30 PM in Chicago, start from `civil::date`: -->
시카고 오후 2시 30분으로 예약된 회의처럼 각 달력 요소로 날짜를 구성하려면 `civil::date`에서 시작하세요.

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

<!-- Request [input](requests.md#retrieving-input) deserializes directly into these types. In a [validated form](validation.md#calendar-dates), a `civil::Date` field validates calendar dates and a `Timestamp` field validates [timestamps with a UTC offset](validation.md#date-times). For custom formats, apply [`date_format`](validation.md#date-formats) to a `String` field and parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`. -->
요청 [input](requests.md#retrieving-input)은 이 타입들로 직접 역직렬화됩니다. [validated form](validation.md#calendar-dates)에서 `civil::Date` 필드는 달력 날짜를, `Timestamp` 필드는 [timestamps with a UTC offset](validation.md#date-times)을 검증합니다. 사용자 지정 형식에는 `String` 필드에 [`date_format`](validation.md#date-formats)을 적용하고 `civil::Date::strptime("%d/%m/%Y", &input)?`로 파싱하세요.

<a name="storing-and-serializing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store instants like a post's `created_at` as `Timestamp`, and convert them to `ZonedDateTime` when formatting for a user's local timezone. `Timestamp` maps to the columns created by [`timestamps()`](schema.md#column-types) and `soft_deletes()`, while `civil::Date` maps to `date` columns: -->
게시물의 `created_at`과 같은 시점은 `Timestamp`으로 저장하고, 사용자의 현지 시간대에 맞춰 형식을 지정할 때 `ZonedDateTime`으로 변환하세요. `Timestamp`은 [`timestamps()`](schema.md#column-types) 및 `soft_deletes()`로 생성한 열에 매핑되고, `civil::Date`은 `date` 열에 매핑됩니다:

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

<!-- By default, Laravel stores timestamps with microsecond precision (6 fractional digits) and truncates outgoing values to that precision before writing them to the database. You can customize this with `DB_TIME_PRECISION`; see [time precision](database.md#time-precision) in the database guide for details. -->
기본적으로 Laravel은 타임스탬프를 마이크로초 정밀도(소수점 이하 6자리)로 저장하며, 데이터베이스에 쓰기 전에 출력 값을 해당 정밀도로 잘라냅니다. `DB_TIME_PRECISION`로 이를 사용자 지정할 수 있습니다. 자세한 내용은 데이터베이스 가이드의 [time precision](database.md#time-precision)을 참조하세요.

<!-- Jiff's types support Serde. A `Timestamp` serializes as RFC 3339 text (`"2026-10-05T19:30:00Z"`), so it round-trips through JSON and [Inertia](inertia.md) props. To learn how each database engine stores dates and timestamps, check out [dates and timestamps](database.md#dates-and-timestamps) in the database guide. -->
Jiff의 타입은 Serde를 지원합니다. `Timestamp`은 RFC 3339 텍스트(`"2026-10-05T19:30:00Z"`)로 직렬화되므로 JSON 및 [Inertia](inertia.md) props를 통해 왕복 변환할 수 있습니다. 각 데이터베이스 엔진이 날짜와 타임스탬프를 저장하는 방법을 알아보려면 데이터베이스 가이드의 [dates and timestamps](database.md#dates-and-timestamps)을 확인하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting: -->
[Comparing dates](#comparing-dates)의 체험 기간처럼 시간에 의존하는 코드를 테스트하려면 기다리는 대신 `travel`로 애플리케이션 시계를 앞으로 이동하세요.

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

<!-- For additional clock helpers and details on freezing time between calls, check out [time travel](testing.md#time-travel) in the testing guide. -->
추가 시계 헬퍼와 호출 사이에 시간을 고정하는 방법은 테스트 가이드의 [time travel](testing.md#time-travel)을 참고하세요.
