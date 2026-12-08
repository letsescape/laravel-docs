<!-- # Dates and Time -->
# Dates and Time

<!--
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
-->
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

<!-- Almost every application works with dates. A post shows when it was published, an invitation expires after a week, and a trial ends 30 days after sign-up. Laravel re-exports the [Jiff](https://docs.rs/jiff) date library as `laravel::time`, so you don't need a separate dependency. Jiff converts between timezones, accounts for daylight saving time, and adds months and days by the calendar, so a month after January 31 is the end of February. -->
거의 모든 애플리케이션은 날짜를 다룹니다. 게시물에는 게시된 시점이 표시되고, 초대는 일주일 후에 만료되며, 체험 기간은 가입 후 30일이 지나면 끝납니다. Laravel은 [Jiff](https://docs.rs/jiff) 날짜 라이브러리를 `laravel::time`로 다시 내보내므로 별도의 의존성이 필요하지 않습니다. Jiff는 시간대 간 변환을 수행하고, 일광 절약 시간을 반영하며, 달력을 기준으로 월과 일을 더하므로 1월 31일에서 한 달 후는 2월 말일이 됩니다.

<!-- You'll mostly use three of its types: -->
주로 다음 세 가지 타입을 사용하게 됩니다:

<!--
| Type | Use it for |
| --- | --- |
| `Zoned` | A moment in a timezone, for showing and calculating dates. `laravel::now()` returns one. |
| `Timestamp` | A moment without a timezone, for storing and comparing, like a Unix timestamp. |
| `civil::Date` | A date on the calendar, without a time, such as a birthday. |
-->
| 타입 | 용도 |
| --- | --- |
| `Zoned` | 날짜를 표시하고 계산하기 위한, 특정 시간대의 한 시점. `laravel::now()`은 이 타입의 값을 반환합니다. |
| `Timestamp` | Unix 타임스탬프처럼 저장과 비교에 사용하는 시간대 없는 시점. |
| `civil::Date` | 생일처럼 시간 없이 달력상의 날짜를 나타낼 때 사용합니다. |

<!-- The `Dates` trait in `laravel::time` adds helpers to all three, such as `is_past`, `plus`, `minus`, `diff_in_days`, and `format`. The [prelude](prelude.md) imports it. -->
`laravel::time`의 `Dates` 트레이트는 세 타입 모두에 `is_past`, `plus`, `minus`, `diff_in_days`, `format` 같은 헬퍼를 추가합니다. [prelude](prelude.md)에서 이 트레이트를 가져옵니다.

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `laravel::now()` returns the current time as a `Zoned` in UTC. You may call it anywhere in your application, such as in a handler or a job: -->
`laravel::now()`은 현재 시간을 UTC 기준의 `Zoned`으로 반환합니다. 핸들러나 작업 등 애플리케이션 어디에서나 호출할 수 있습니다:

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

<!-- Always read the time with `laravel::now()`, not Jiff's `Zoned::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC. -->
[tests](#testing)에서 시계를 조정할 수 있도록, 항상 Jiff의 `Zoned::now()`이나 표준 라이브러리의 `SystemTime::now()` 대신 `laravel::now()`으로 시간을 읽으세요. 시간 없이 오늘 날짜만 필요하다면 `laravel::time::today()`을 호출하세요. UTC 기준의 `civil::Date`을 반환합니다.

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- Laravel has no application-wide timezone setting. Its clock, time travel in tests, and [scheduled tasks](scheduling.md#timezones) all use UTC. Keep your dates in UTC while you calculate and store them, and convert them with `in_tz` when you show a user their local time: -->
Laravel에는 애플리케이션 전체에 적용되는 시간대 설정이 없습니다. 시계, 테스트의 시간 이동 기능, [scheduled tasks](scheduling.md#timezones)은 모두 UTC를 사용합니다. 날짜를 계산하고 저장할 때는 UTC로 유지하고, 사용자에게 현지 시간을 표시할 때 `in_tz`으로 변환하세요:

```rust
let chicago = laravel::now().in_tz("America/Chicago")?;
```

<!-- Jiff includes the IANA time zone database, so names such as `America/Chicago` work even on a server that doesn't have one installed. -->
Jiff에는 IANA 시간대 데이터베이스가 포함되어 있으므로, 해당 데이터베이스가 설치되지 않은 서버에서도 `America/Chicago` 같은 이름을 사용할 수 있습니다.

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call `format` with `strftime`'s `%` directives: -->
날짜를 표시하려면 `strftime`의 `%` 지시자를 사용하여 `format`을 호출하세요:

```rust
use laravel::time::Dates;

let now = laravel::now();

now.format("%B %-d, %Y");        // October 5, 2026
now.format("%b %-d, %H:%M");     // Oct 5, 14:30
now.format("%A, %-I:%M %p");     // Monday, 2:30 PM
now.format("%Y-%m-%d");          // 2026-10-05
```

<!-- Jiff's documentation lists [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/). `format` panics on an invalid format, so cover the formats you write with a test. A `Timestamp` formats in UTC, so convert it with `in_tz` first to show a user's local time. -->
Jiff 문서에는 [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/)이 나열되어 있습니다. `format`은 형식이 유효하지 않으면 패닉을 일으키므로, 작성한 형식을 테스트로 검증하세요. `Timestamp`은 UTC로 형식을 지정하므로, 사용자의 현지 시간을 표시하려면 먼저 `in_tz`으로 변환하세요.

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter says how long ago or until it is, as [`for_humans`](#the-time-between-dates) does in Rust. Without a format, `date` shows a date such as `October 5, 2026`. Dates display in UTC unless you pass a `tz`: -->
[templates](templates.md)에서 `date` 필터는 동일한 지시자로 날짜 형식을 지정하고, `for_humans` 필터는 Rust의 [`for_humans`](#the-time-between-dates)처럼 얼마나 오래전인지 또는 얼마나 남았는지 알려줍니다. 형식을 지정하지 않으면 `date`는 `October 5, 2026` 같은 날짜를 표시합니다. `tz`을 전달하지 않으면 날짜는 UTC로 표시됩니다:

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
지금부터 일주일 후나 3일 전의 날짜를 구하려면 기간을 인수로 `plus` 또는 `minus`을 호출하세요. 각각 새 날짜를 반환하고 원본은 그대로 유지합니다. prelude에서도 가져오는 `ToSpan`는 모든 단위의 정수로 기간을 구성합니다:

```rust
use laravel::time::{Dates, ToSpan};

let now = laravel::now();

now.plus(1.week());
now.minus(3.days());
now.plus(2.hours().minutes(30));
now.plus(1.month());                    // A month after January 31 is February 28
```

<!-- Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change keeps the same time of day. For a span that comes from user input, use Jiff's `checked_add` and `checked_sub` instead. They return an error where `plus` and `minus` panic, when the result falls outside the years -9999 to 9999. -->
일, 주, 월은 날짜의 시간대를 따르므로, 일광 절약 시간 전환을 걸쳐 하루를 더해도 하루 중 시각은 동일하게 유지됩니다. 사용자 입력에서 가져온 기간에는 대신 Jiff의 `checked_add`와 `checked_sub`을 사용하세요. 결과가 -9999년부터 9999년까지의 범위를 벗어나면 `plus`와 `minus`은 패닉을 일으키지만, 이 메서드들은 오류를 반환합니다.

<!-- To move a date to the start or end of a period, such as to count the orders placed today, use these Jiff methods. Each returns a `Result`: -->
오늘 접수된 주문 수를 세는 경우처럼 날짜를 기간의 시작이나 끝으로 이동하려면 다음 Jiff 메서드를 사용하세요. 각각 `Result`를 반환합니다:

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
날짜가 지났는지 확인하려면 `is_past`을 사용하고, 아직 오지 않았는지 확인하려면 `is_future`를 사용하세요. 둘 다 `laravel::now()`와 비교합니다. 이 핸들러는 30일 체험 기간이 끝나면 사용자를 결제 페이지로 보냅니다:

```rust
use laravel::auth::Authenticated;

pub async fn show(user: Authenticated<User>) -> laravel::Result<Response> {
    if user.created_at.plus(30.days()).is_past() {
        return Ok(Redirect::to("/billing").into_response());
    }

    Ok(view("dashboard", data! { name => &user.name }).into_response())
}
```

<!-- The other checks are `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, and `is_weekday`. They use a `Zoned`'s own timezone, and UTC for a `Timestamp`. Just after midnight UTC, it's still yesterday in Chicago, so convert the date before you ask about a user's day: -->
그 밖의 확인 메서드로는 `is_today`, `is_tomorrow`, `is_yesterday`, `is_weekend`, `is_weekday`가 있습니다. 이 메서드들은 `Zoned`에는 해당 값의 시간대를 사용하고, `Timestamp`에는 UTC를 사용합니다. UTC로 자정이 막 지난 시점에도 시카고에서는 아직 어제이므로, 사용자의 날짜를 확인하기 전에 날짜를 변환하세요:

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

<!-- To compare two dates, use operators such as `<` and `==`, or `is_same_day(&other)` and `is_between(&start, &end)`. `is_between` includes both ends. -->
두 날짜를 비교하려면 `<` 및 `==` 같은 연산자나 `is_same_day(&other)` 및 `is_between(&start, &end)`을 사용하세요. `is_between`는 양 끝을 모두 포함합니다.

<a name="the-time-between-dates"></a>
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `diff_in_days`. `diff_in_hours`, `diff_in_minutes`, and `diff_in_seconds` count the other units. The result is negative when the other date is earlier: -->
체험 기간이 며칠 남았는지 표시하려면 `diff_in_days`으로 종료 시점까지 남은 온전한 일수를 계산하세요. `diff_in_hours`, `diff_in_minutes`, `diff_in_seconds`은 다른 단위로 계산합니다. 상대 날짜가 더 이르면 결과는 음수입니다:

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

<!-- For a span in several units, such as 2 hours and 30 minutes, use Jiff's `until` and `since`. -->
2시간 30분처럼 여러 단위로 구성된 기간에는 Jiff의 `until`와 `since`을 사용하세요.

<!-- `for_humans` says how long ago or until a date is, in words: -->
`for_humans`는 특정 날짜가 얼마나 지났는지 또는 그 날짜까지 얼마나 남았는지를 말로 표현합니다:

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Anywhere Laravel takes a length of time, such as a cache lifetime or a job's delay, you may pass a span such as `10.minutes()`. This handler caches the number of users for ten minutes: -->
캐시 수명이나 작업 지연 시간처럼 Laravel이 시간 길이를 받는 곳에는 어디든 `10.minutes()`와 같은 기간을 전달할 수 있습니다. 이 핸들러는 사용자 수를 10분 동안 캐시합니다:

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

<!-- A job's delay and a temporary URL's expiration may also be a date, such as `laravel::now().end_of_day()?`, to wait or last until then. -->
작업 지연 시간과 임시 URL의 만료 시점에는 `laravel::now().end_of_day()?`와 같은 날짜를 지정하여 해당 시점까지 기다리거나 유효하도록 할 수도 있습니다.

<!-- When Laravel holds or reports a length of time, such as the session lifetime in your configuration, it's an `ExactDuration`. You may compare it with a span, as in `lifetime > 1.hour()`, and it dereferences to a `std::time::Duration` for libraries that take one. To set one in [configuration](configuration.md), convert a span with `into` in `src/app.rs`: -->
Laravel이 설정의 세션 수명과 같은 시간 길이를 보관하거나 반환할 때는 `ExactDuration`를 사용합니다. `lifetime > 1.hour()`처럼 기간과 비교할 수 있으며, `std::time::Duration`를 받는 라이브러리에서 사용할 수 있도록 해당 타입으로 역참조됩니다. [configuration](configuration.md)에서 값을 설정하려면 `src/app.rs`에서 `into`를 사용하여 기간을 변환하세요:

```rust
Application::configure()
    .with_config(|config, _| {
        config.session.lifetime = 2.hours().into();
    })
```

<a name="parsing-dates"></a>
<!-- ## Parsing dates -->
## Parsing dates

<!-- Dates often arrive as text, from a form, an API, or a file. To parse one, call `parse` and name the type you expect: -->
날짜는 폼, API 또는 파일에서 텍스트로 전달되는 경우가 많습니다. 날짜를 파싱하려면 `parse`를 호출하고 기대하는 타입을 명시하세요:

```rust
use laravel::time::{Timestamp, Zoned, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: Zoned = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

<!-- To build a date from its parts, such as a meeting a user booked for 2:30 PM their time, start from `civil::date`: -->
사용자가 현지 시간으로 오후 2:30에 예약한 회의처럼 개별 구성 요소로 날짜를 만들려면 `civil::date`에서 시작하세요:

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

<!-- Request [input](requests.md#typed-input-values) deserializes into these types like any other value. For a form, declare the [`date`](validation.md#calendar-dates) rule on a `civil::Date` field, or [`datetime`](validation.md#date-times) on a `Timestamp` field. For other formats, use [`date_format`](validation.md#date-formats) on a `String` field, then parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`. -->
요청의 [input](requests.md#typed-input-values)는 다른 값과 마찬가지로 이러한 타입으로 역직렬화됩니다. 폼에서는 `civil::Date` 필드에 [`date`](validation.md#calendar-dates) 규칙을 선언하거나 `Timestamp` 필드에 [`datetime`](validation.md#date-times) 규칙을 선언하세요. 다른 형식의 경우 `String` 필드에 [`date_format`](validation.md#date-formats)를 사용한 다음 `civil::Date::strptime("%d/%m/%Y", &input)?`로 파싱하세요.

<a name="storing-and-serializing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store moments, such as a post's `created_at`, as `Timestamp`s, and convert them to `Zoned` values when you show them. A `Timestamp` field reads the columns that the schema builder's [`timestamps()`](schema.md#column-types) and `soft_deletes()` add, and a `civil::Date` field reads a `date` column: -->
게시물의 `created_at`와 같은 시점은 `Timestamp`로 저장하고, 표시할 때 `Zoned` 값으로 변환하세요. `Timestamp` 필드는 스키마 빌더의 [`timestamps()`](schema.md#column-types)와 `soft_deletes()`가 추가하는 열을 읽고, `civil::Date` 필드는 `date` 열을 읽습니다:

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

<!-- Jiff's types support Serde. A `Timestamp` serializes as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it round-trips through JSON and your [Inertia](inertia.md) props. See [Dates, timestamps, and decimals](database.md#dates-timestamps-and-decimals) for how each database stores them. -->
Jiff의 타입은 Serde를 지원합니다. `Timestamp`는 `"2026-10-05T19:30:00Z"`와 같은 RFC 3339 텍스트로 직렬화되므로 JSON과 [Inertia](inertia.md) props를 통해 왕복 변환할 수 있습니다. 각 데이터베이스에서 이를 저장하는 방식은 [Dates, timestamps, and decimals](database.md#dates-timestamps-and-decimals)를 참고하세요.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting: -->
[Comparing dates](#comparing-dates)의 체험 기간처럼 시간에 의존하는 코드를 테스트하려면 기다리는 대신 `travel`로 애플리케이션의 시계를 앞으로 이동하세요:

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

<!-- [Time travel](testing.md#time-travel) covers the other ways to move the clock, and how it stands still between calls. -->
[Time travel](testing.md#time-travel)에서는 시계를 이동하는 다른 방법과 호출 사이에 시계가 멈춰 있는 방식을 다룹니다.
