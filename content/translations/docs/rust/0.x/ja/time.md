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
Web アプリケーションでは、投稿日時の表示から招待や試用期間の失効まで、日付とタイムスタンプを頻繁に扱います。Laravel は日時ライブラリ [Jiff](https://docs.rs/jiff) を `laravel::time` として再エクスポートするため、別の依存関係を追加する必要はありません。Jiff はタイムゾーン変換、夏時間の切り替え、暦を考慮した計算に対応しています。例えば 1 月 31 日に 1 か月を加えると 2 月の末日になります。

<!-- Most application code works with three types: -->
アプリケーションのコードでは、主に次の三つの型を使います。

| タイプ | 用途 |
| --- | --- |
| `ZonedDateTime` | タイムゾーンを伴う時点。書式設定や暦の計算に使います（`laravel::now()` の戻り値）。 |
| `Timestamp` | タイムゾーンに依存しない瞬間。データベースへの保存や比較に適しています。 |
| `civil::Date` | 誕生日など、時刻を伴わない暦の日付。 |

<!-- The `Dates` trait in `laravel::time` adds convenience helpers such as `is_past`, `plus`, `minus`, `diff_in_days`, and `format` to all three types, and is included in the [prelude](prelude.md). -->
`laravel::time` の `Dates` トレイトは、三つの型すべてに `is_past`、`plus`、`minus`、`diff_in_days`、`format` などの便利なヘルパを追加し、[prelude](prelude.md) に含まれています。

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `laravel::now()` returns the current time as a `ZonedDateTime` in UTC. You may call it anywhere in your application, such as in a handler or a job: -->
`laravel::now()` は現在の UTC 時刻を `ZonedDateTime` として返します。ハンドラーやジョブなど、アプリケーションのどこからでも呼び出せます。

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

<!-- Always read the time with `laravel::now()`, not Jiff's `ZonedDateTime::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC. -->
[tests](#testing) で時刻を進められるよう、時刻の取得には Jiff の `ZonedDateTime::now()` や標準ライブラリの `SystemTime::now()` ではなく、常に `laravel::now()` を使ってください。時刻を伴わない今日の日付には、UTC の `civil::Date` を返す `laravel::time::today()` を呼び出します。

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- Laravel has no application-wide timezone setting. Its clock, time travel in tests, and [scheduled tasks](scheduling.md#timezones) all use UTC. Keep your dates in UTC while you calculate and store them, and convert them with `in_tz` when you show a user their local time: -->
Laravel にはアプリケーション全体のタイムゾーン設定がありません。時計、テストの時間移動、[scheduled tasks](scheduling.md#timezones) はすべて UTC を使います。計算と保存は UTC で行い、ユーザーに現地時刻を表示するときに `in_tz` で変換してください。

```rust
let chicago = laravel::now().in_tz("America/Chicago")?;
```

<!-- Jiff includes the IANA time zone database, so names such as `America/Chicago` work even on a server that doesn't have one installed. -->
Jiff は IANA タイムゾーンデータベースを内蔵しているため、データベースがインストールされていないサーバーでも `America/Chicago` などの名前を使えます。

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call `format` with `strftime`'s `%` directives: -->
日付を表示するには、`strftime` の `%` 指定子を使って `format` を呼び出します。

```rust
use laravel::time::Dates;

let now = laravel::now();

now.format("%B %-d, %Y");        // October 5, 2026
now.format("%b %-d, %H:%M");     // Oct 5, 14:30
now.format("%A, %-I:%M %p");     // Monday, 2:30 PM
now.format("%Y-%m-%d");          // 2026-10-05
```

<!-- Jiff's documentation lists [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/). `format` panics on an invalid format, so cover the formats you write with a test. A `Timestamp` formats in UTC, so convert it with `in_tz` first to show a user's local time. -->
Jiff のドキュメントには [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/) が一覧されています。無効な書式では `format` がパニックを起こすため、使用する書式をテストしてください。`Timestamp` は UTC で書式設定されるので、ユーザーの現地時刻を表示するには先に `in_tz` で変換します。

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter formats a relative time string matching [`for_humans`](#the-time-between-dates) in Rust. Without a format, `date` renders dates like `October 5, 2026`. Dates display in UTC unless you pass a `tz`: -->
[templates](templates.md) では、`date` フィルターが同じ指定子で日付を書式設定し、`for_humans` フィルターが Rust の [`for_humans`](#the-time-between-dates) と同じ相対時刻の文字列を生成します。書式を省略すると、`date` は `October 5, 2026` のように表示します。`tz` を渡さない限り、日付は UTC で表示されます。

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
1 週間後や 3 日前の日付を求めるには、期間を渡して `plus` または `minus` を呼び出します。どちらも元の日付を変更せず新しい日付を返します。prelude に含まれる `ToSpan` は、整数から各種単位の期間を作成します。

```rust
use laravel::time::{Dates, ToSpan};

let now = laravel::now();

now.plus(1.week());
now.minus(3.days());
now.plus(2.hours().minutes(30));
now.plus(1.month());   // A month after January 31 is February 28
```

<!-- Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change preserves the same time of day. For spans from user input, use Jiff's `checked_add` and `checked_sub` instead, which return an error rather than panicking when the computed date falls outside the years -9999 to 9999. -->
日、週、月の計算は日付のタイムゾーンに従うため、夏時間の切り替えをまたいで 1 日加えても同じ時刻が保たれます。ユーザー入力による期間には、Jiff の `checked_add` と `checked_sub` を使ってください。計算結果が -9999 年から 9999 年の範囲外になると、パニックではなくエラーを返します。

<!-- To move a date to the start or end of a period, such as to count the orders placed today, use these Jiff methods. Each returns a `Result`: -->
今日の注文数を数える場合など、日付を期間の始まりや終わりに移動するには、次の Jiff メソッドを使います。それぞれ `Result` を返します。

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
日付が過去かどうかは `is_past`、まだ到来していないかどうかは `is_future` で確認します。どちらも `laravel::now()` と比較します。次のハンドラーは、30 日間の試用期間が終了したユーザーを請求ページへ送ります。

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
ほかに `is_today`、`is_tomorrow`、`is_yesterday`、`is_weekend`、`is_weekday` があります。`ZonedDateTime` ではその日付のタイムゾーンを、`Timestamp` では UTC を使います。UTC の午前 0 時直後はシカゴではまだ前日なので、ユーザーにとっての日付を調べる前に変換してください。

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

<!-- To compare two dates, use operators such as `<` and `==`, or `is_same_day` and `is_between` (`is_between` is inclusive of both endpoints): -->
二つの日付を比較するには、`<` や `==` などの演算子、または `is_same_day` や `is_between` を使います（`is_between` は両端を含みます）。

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
試用期間の残り日数を表示するには、`diff_in_days` で終了までの完全な日数を数えます。ほかの単位には `diff_in_hours`、`diff_in_minutes`、`diff_in_seconds` を使います。比較先の日付が過去なら結果は負になります。

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

<!-- For a span broken across several units, such as 2 hours and 30 minutes, use Jiff's `until` and `since`. Pass a `(Unit, &date)` tuple when you want to specify the largest unit in the span: -->
2 時間 30 分など、複数の単位に分けた期間には Jiff の `until` と `since` を使います。期間の最大単位を指定する場合は、`(Unit, &date)` タプルを渡します。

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
`for_humans` は日付を人が読みやすい相対時刻の文字列に変換します。

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

<!-- In a table or activity feed, use `compact_for_humans` to shorten the unit while keeping `ago` or `in`: -->
表やアクティビティフィードでは、`compact_for_humans` を使うと `ago` または `in` を残したまま単位を短縮できます。

```rust
user.created_at.compact_for_humans();   // 3m ago
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Whenever a Laravel API accepts a duration, such as a cache TTL or a job delay, pass a span like `10.minutes()`. For example, this caches the user count for ten minutes: -->
キャッシュの TTL やジョブの遅延など、Laravel API が期間を受け取る箇所には `10.minutes()` のような期間を渡します。例えば次のコードはユーザー数を 10 分間キャッシュします。

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

<!-- Job delays and temporary URL expirations also accept an explicit target date such as `laravel::now().end_of_day()?`. -->
ジョブの遅延や一時 URL の有効期限には、`laravel::now().end_of_day()?` のように具体的な日時も指定できます。

<!-- When Laravel stores or exposes a configured duration (such as your session lifetime), it uses `ExactDuration`. You may compare it directly against a span (such as `lifetime > 1.hour()`), and it dereferences to `std::time::Duration` for standard library or third-party APIs. To assign one in [configuration](configuration.md), call `.into()` on a span in `src/app.rs`: -->
Laravel は、セッションの有効期間など設定された期間の保存や公開に `ExactDuration` を使います。`lifetime > 1.hour()` のように期間と直接比較でき、標準ライブラリや外部 API で使えるよう `std::time::Duration` に逆参照されます。[configuration](configuration.md) で設定するには、`src/app.rs` で期間に `.into()` を呼び出します。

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
フォーム、API、ファイルから日付を文字列として受け取ったら、変換先の型を指定して `parse` を呼び出します。

```rust
use laravel::time::{Timestamp, ZonedDateTime, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: ZonedDateTime = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

<!-- To construct a date from individual calendar components, such as a meeting scheduled for 2:30 PM in Chicago, start from `civil::date`: -->
シカゴの午後 2 時 30 分に予定した会議など、暦の各要素から日時を作るには `civil::date` から始めます。

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

<!-- Request [input](requests.md#retrieving-input) deserializes directly into these types. In a [validated form](validation.md#calendar-dates), a `civil::Date` field validates calendar dates and a `Timestamp` field validates [timestamps with a UTC offset](validation.md#date-times). For custom formats, apply [`date_format`](validation.md#date-formats) to a `String` field and parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`. -->
リクエストの [input](requests.md#retrieving-input) は、これらの型へ直接デシリアライズされます。[validated form](validation.md#calendar-dates) では `civil::Date` フィールドが暦の日付を、`Timestamp` フィールドが [timestamps with a UTC offset](validation.md#date-times) を検証します。独自の書式には `String` フィールドに [`date_format`](validation.md#date-formats) を適用し、`civil::Date::strptime("%d/%m/%Y", &input)?` で解析します。

<a name="storing-and-serializing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store instants such as a post's `created_at` as `Timestamp`, and convert them to `ZonedDateTime` when formatting for a user's local timezone. `Timestamp` maps to the columns created by [`timestamps()`](schema.md#column-types) and `soft_deletes()`, while `civil::Date` maps to `date` columns: -->
投稿の `created_at` などの時点は `Timestamp` で保存し、ユーザーの現地タイムゾーンで表示する際に `ZonedDateTime` へ変換します。`Timestamp` は [`timestamps()`](schema.md#column-types) と `soft_deletes()` が作成するカラムに、`civil::Date` は `date` カラムに対応します。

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
デフォルトでは、Laravel はタイムスタンプをマイクロ秒精度（小数点以下 6 桁）で保存し、データベースへの書き込み前に値をその精度で切り捨てます。`DB_TIME_PRECISION` で変更できます。詳しくはデータベースガイドの [time precision](database.md#time-precision) を参照してください。

<!-- Jiff's types support Serde. A `Timestamp` serializes as RFC 3339 text, such as `"2026-10-05T19:30:00Z"`, so it round-trips through JSON and [Inertia](inertia.md) props. To learn how each database engine stores dates and timestamps, check out [dates and timestamps](database.md#dates-and-timestamps) in the database guide. -->
Jiff の型は Serde に対応しています。`Timestamp` は `"2026-10-05T19:30:00Z"` などの RFC 3339 文字列にシリアライズされ、JSON や [Inertia](inertia.md) の props を通じて相互変換できます。各データベースエンジンの日時の保存方法については、データベースガイドの [dates and timestamps](database.md#dates-and-timestamps) を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting: -->
[Comparing dates](#comparing-dates) の試用期間など、時刻に依存するコードをテストするには、待機する代わりに `travel` でアプリケーションの時計を進めます。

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
追加の時計ヘルパや、呼び出しの間に時刻を固定する方法については、テストガイドの [time travel](testing.md#time-travel) を参照してください。
