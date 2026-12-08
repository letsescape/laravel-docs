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
ほぼすべてのアプリケーションで日付を扱います。投稿には公開日時が表示され、招待は1週間後に期限切れになり、トライアルは登録から30日後に終了します。Laravelは日付ライブラリ[Jiff](https://docs.rs/jiff)を`laravel::time`として再エクスポートしているため、別途依存関係を追加する必要はありません。Jiffはタイムゾーン間の変換や夏時間の考慮を行い、暦に従って月や日を加算するため、1月31日の1か月後は2月末になります。

<!-- You'll mostly use three of its types: -->
主に使用するのは、次の3つの型です:

<!--
| Type | Use it for |
| --- | --- |
| `Zoned` | A moment in a timezone, for showing and calculating dates. `laravel::now()` returns one. |
| `Timestamp` | A moment without a timezone, for storing and comparing, like a Unix timestamp. |
| `civil::Date` | A date on the calendar, without a time, such as a birthday. |
-->
| 型 | 用途 |
| --- | --- |
| `Zoned` | 日付の表示や計算に使う、タイムゾーン内のある時点。`laravel::now()` はこれを返します。 |
| `Timestamp` | Unixタイムスタンプのように、保存や比較に使うタイムゾーンを持たない時点。 |
| `civil::Date` | 誕生日など、時刻を含まないカレンダー上の日付。 |

<!-- The `Dates` trait in `laravel::time` adds helpers to all three, such as `is_past`, `plus`, `minus`, `diff_in_days`, and `format`. The [prelude](prelude.md) imports it. -->
`laravel::time` の `Dates` トレイトは、3つすべてに `is_past`、`plus`、`minus`、`diff_in_days`、`format` などのヘルパーを追加します。[prelude](prelude.md) がこのトレイトをインポートします。

<a name="the-current-time"></a>
<!-- ## The current time -->
## The current time

<!-- `laravel::now()` returns the current time as a `Zoned` in UTC. You may call it anywhere in your application, such as in a handler or a job: -->
`laravel::now()` は、現在の時刻を UTC の `Zoned` として返します。ハンドラーやジョブなど、アプリケーション内のどこからでも呼び出せます。

```rust
let now = laravel::now();

now.year();          // 2026
now.date();          // 2026-10-05
now.weekday();       // Monday
```

<!-- Always read the time with `laravel::now()`, not Jiff's `Zoned::now()` or the standard library's `SystemTime::now()`, so your [tests](#testing) can move the clock. For today's date without a time, call `laravel::time::today()`, which returns a `civil::Date` in UTC. -->
[tests](#testing) で時計を進めたり戻したりできるように、時刻の取得には必ず `laravel::now()` を使い、Jiff の `Zoned::now()` や標準ライブラリの `SystemTime::now()` は使わないでください。時刻を含まない今日の日付を取得するには、`laravel::time::today()` を呼び出します。これは UTC の `civil::Date` を返します。

<a name="timezones"></a>
<!-- ### Timezones -->
### Timezones

<!-- Laravel has no application-wide timezone setting. Its clock, time travel in tests, and [scheduled tasks](scheduling.md#timezones) all use UTC. Keep your dates in UTC while you calculate and store them, and convert them with `in_tz` when you show a user their local time: -->
Laravel には、アプリケーション全体のタイムゾーン設定はありません。時計、テストでのタイムトラベル、[scheduled tasks](scheduling.md#timezones) はすべて UTC を使用します。日付の計算と保存には UTC を使い、ユーザーに現地時刻を表示するときに `in_tz` で変換してください。

```rust
let chicago = laravel::now().in_tz("America/Chicago")?;
```

<!-- Jiff includes the IANA time zone database, so names such as `America/Chicago` work even on a server that doesn't have one installed. -->
Jiff には IANA タイムゾーンデータベースが含まれているため、データベースがインストールされていないサーバーでも、`America/Chicago` などの名前を使用できます。

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call `format` with `strftime`'s `%` directives: -->
日付を表示するには、`strftime` の `%` ディレクティブを指定して `format` を呼び出します。

```rust
use laravel::time::Dates;

let now = laravel::now();

now.format("%B %-d, %Y");        // October 5, 2026
now.format("%b %-d, %H:%M");     // Oct 5, 14:30
now.format("%A, %-I:%M %p");     // Monday, 2:30 PM
now.format("%Y-%m-%d");          // 2026-10-05
```

<!-- Jiff's documentation lists [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/). `format` panics on an invalid format, so cover the formats you write with a test. A `Timestamp` formats in UTC, so convert it with `in_tz` first to show a user's local time. -->
Jiff のドキュメントには [every directive](https://docs.rs/jiff/latest/jiff/fmt/strtime/) が記載されています。`format` は無効な書式を指定するとパニックになるため、記述した書式をテストで検証してください。`Timestamp` は UTC で書式設定されるため、ユーザーの現地時刻を表示するには、まず `in_tz` で変換してください。

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` filter formats a date with the same directives, and the `for_humans` filter says how long ago or until it is, as [`for_humans`](#the-time-between-dates) does in Rust. Without a format, `date` shows a date such as `October 5, 2026`. Dates display in UTC unless you pass a `tz`: -->
[templates](templates.md) では、`date` フィルターが同じディレクティブで日付を書式設定し、`for_humans` フィルターが、Rust の [`for_humans`](#the-time-between-dates) と同様に、その日時からどれくらい経過したか、またはその日時まであとどれくらいあるかを示します。書式を指定しない場合、`date` は `October 5, 2026` のような日付を表示します。`tz` を渡さない限り、日付は UTC で表示されます。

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
今から1週間後や3日前の日付を求めるには、期間を指定して `plus` または `minus` を呼び出します。どちらも新しい日付を返し、元の日付はそのまま保持します。prelude でもインポートされる `ToSpan` は、任意の単位の整数から期間を作成します:

```rust
use laravel::time::{Dates, ToSpan};

let now = laravel::now();

now.plus(1.week());
now.minus(3.days());
now.plus(2.hours().minutes(30));
now.plus(1.month());                    // A month after January 31 is February 28
```

<!-- Days, weeks, and months follow the date's timezone, so adding a day across a daylight saving change keeps the same time of day. For a span that comes from user input, use Jiff's `checked_add` and `checked_sub` instead. They return an error where `plus` and `minus` panic, when the result falls outside the years -9999 to 9999. -->
日、週、月は日付のタイムゾーンに従うため、夏時間の切り替えをまたいで1日を加算しても、時刻は変わりません。ユーザー入力から得た期間には、代わりに Jiff の `checked_add` と `checked_sub` を使用してください。結果が -9999 年から 9999 年の範囲外になると、`plus` と `minus` はパニックを起こしますが、これらはエラーを返します。

<!-- To move a date to the start or end of a period, such as to count the orders placed today, use these Jiff methods. Each returns a `Result`: -->
今日の注文数を数える場合など、日付を期間の開始または終了に移動するには、以下の Jiff メソッドを使用します。いずれも `Result` を返します:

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
日付が過ぎたかどうかを確認するには `is_past` を、まだ到来していないかどうかを確認するには `is_future` を使用します。どちらも `laravel::now()` と比較します。このハンドラーは、30 日間のトライアルが終了したユーザーを請求ページに送ります:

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
ほかの確認用メソッドには、`is_today`、`is_tomorrow`、`is_yesterday`、`is_weekend`、`is_weekday` があります。これらは `Zoned` にはその日付自体のタイムゾーンを、`Timestamp` には UTC を使用します。UTC で午前0時を過ぎたばかりのとき、シカゴではまだ前日なので、ユーザーにとっての日を確認する前に日付を変換してください:

```rust
user.created_at.in_tz("America/Chicago")?.is_today();
```

<!-- To compare two dates, use operators such as `<` and `==`, or `is_same_day(&other)` and `is_between(&start, &end)`. `is_between` includes both ends. -->
2つの日付を比較するには、`<` や `==` などの演算子、または `is_same_day(&other)` と `is_between(&start, &end)` を使用します。`is_between` は両端を含みます。

<a name="the-time-between-dates"></a>
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `diff_in_days`. `diff_in_hours`, `diff_in_minutes`, and `diff_in_seconds` count the other units. The result is negative when the other date is earlier: -->
トライアルの残り日数を表示するには、`diff_in_days` で終了までの満日数を数えます。`diff_in_hours`、`diff_in_minutes`、`diff_in_seconds` はほかの単位で数えます。相手の日付のほうが前の場合、結果は負になります:

```rust
let trial_ends_at = user.created_at.plus(30.days());

let days_left = laravel::now().timestamp().diff_in_days(&trial_ends_at);
```

<!-- For a span in several units, such as 2 hours and 30 minutes, use Jiff's `until` and `since`. -->
2 時間 30 分のように複数の単位で期間を求めるには、Jiff の `until` と `since` を使用します。

<!-- `for_humans` says how long ago or until a date is, in words: -->
`for_humans` は、ある日時がどれくらい前か、またはその日時まであとどれくらいかを言葉で表します:

```rust
user.created_at.for_humans();                   // 3 minutes ago
user.created_at.plus(30.days()).for_humans();   // in 4 weeks
laravel::time::today().for_humans();            // today
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Anywhere Laravel takes a length of time, such as a cache lifetime or a job's delay, you may pass a span such as `10.minutes()`. This handler caches the number of users for ten minutes: -->
キャッシュの有効期間やジョブの遅延時間など、Laravel が時間の長さを受け取る箇所では、`10.minutes()` のような期間を渡せます。このハンドラーはユーザー数を10分間キャッシュします:

```rust
use laravel::cache;
use laravel::time::ToSpan;

let count = User::query().count().await?;

cache::put("users:count", count, 10.minutes()).await?;
```

<!-- A job's delay and a temporary URL's expiration may also be a date, such as `laravel::now().end_of_day()?`, to wait or last until then. -->
ジョブの遅延時間や一時 URL の有効期限には、`laravel::now().end_of_day()?` のような日時も指定でき、その日時まで待機させたり、有効にしたりできます。

<!-- When Laravel holds or reports a length of time, such as the session lifetime in your configuration, it's an `ExactDuration`. You may compare it with a span, as in `lifetime > 1.hour()`, and it dereferences to a `std::time::Duration` for libraries that take one. To set one in [configuration](configuration.md), convert a span with `into` in `src/app.rs`: -->
設定内のセッションの有効期間など、Laravel が保持または報告する時間の長さは `ExactDuration` です。`lifetime > 1.hour()` のように期間と比較でき、`std::time::Duration` を受け取るライブラリ向けに、その型に参照外しされます。[configuration](configuration.md) で設定するには、`src/app.rs` 内で `into` を使って期間を変換します:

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
日付は、フォーム、API、ファイルからテキストとして届くことがよくあります。解析するには、`parse` を呼び出して、期待する型を指定します:

```rust
use laravel::time::{Timestamp, Zoned, civil};

let timestamp: Timestamp = "2026-10-05T19:30:00Z".parse()?;
let zoned: Zoned = "2026-10-05T14:30:00-05:00[America/Chicago]".parse()?;
let date: civil::Date = "2026-10-05".parse()?;
```

<!-- To build a date from its parts, such as a meeting a user booked for 2:30 PM their time, start from `civil::date`: -->
ユーザーが現地時間の午後 2:30 に予約した会議など、各要素から日時を組み立てるには、`civil::date` から始めます:

```rust
let meeting = civil::date(2026, 10, 5).at(14, 30, 0, 0).in_tz("America/Chicago")?;
```

<!-- Request [input](requests.md#typed-input-values) deserializes into these types like any other value. For a form, declare the [`date`](validation.md#calendar-dates) rule on a `civil::Date` field, or [`datetime`](validation.md#date-times) on a `Timestamp` field. For other formats, use [`date_format`](validation.md#date-formats) on a `String` field, then parse it with `civil::Date::strptime("%d/%m/%Y", &input)?`. -->
リクエストの [input](requests.md#typed-input-values) は、ほかの値と同様にこれらの型にデシリアライズされます。フォームでは、`civil::Date` フィールドに [`date`](validation.md#calendar-dates) ルールを、または `Timestamp` フィールドに [`datetime`](validation.md#date-times) を宣言します。ほかの形式では、`String` フィールドに [`date_format`](validation.md#date-formats) を使い、その後 `civil::Date::strptime("%d/%m/%Y", &input)?` で解析します。

<a name="storing-and-serializing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store moments, such as a post's `created_at`, as `Timestamp`s, and convert them to `Zoned` values when you show them. A `Timestamp` field reads the columns that the schema builder's [`timestamps()`](schema.md#column-types) and `soft_deletes()` add, and a `civil::Date` field reads a `date` column: -->
投稿の `created_at` などの時点は `Timestamp` として保存し、表示するときに `Zoned` 値に変換します。`Timestamp` フィールドはスキーマビルダーの [`timestamps()`](schema.md#column-types) と `soft_deletes()` が追加するカラムを読み取り、`civil::Date` フィールドは `date` カラムを読み取ります:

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
Jiffの型はSerdeをサポートしています。`Timestamp`は、`"2026-10-05T19:30:00Z"`のようなRFC 3339形式のテキストとしてシリアライズされるため、JSONや[Inertia](inertia.md)のpropsを介して元の値に復元できます。各データベースでの保存方法については、[Dates, timestamps, and decimals](database.md#dates-timestamps-and-decimals)を参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with `travel` instead of waiting: -->
[Comparing dates](#comparing-dates)のトライアルのように、時刻に依存するコードをテストするには、待機する代わりに`travel`でアプリケーションの時計を進めます。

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
[Time travel](testing.md#time-travel)では、時計を動かすその他の方法と、呼び出しの間に時計が停止したままになる仕組みを説明しています。
