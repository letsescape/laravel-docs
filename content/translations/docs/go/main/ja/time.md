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
Webアプリケーションは、投稿の公開日時の表示から招待やトライアルの有効期限の設定まで、常に日時を扱います。Laravelの日時は標準ライブラリの`time.Time`値であり、時間の長さは`time.Duration`値なので、すでに使用しているすべてのGoライブラリで利用できます。`date`パッケージは、標準ライブラリにない機能を追加します。テストで進めたり戻したりできる時計の現在時刻、`date.IsToday`などのカレンダーに基づく判定、日数の少ない月では月末に収める月単位の計算、「3分前」などの相対時刻です。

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
`date.Now`は現在時刻を返します。渡されたコンテキストから時刻を読み取ります。ハンドラーでは`r`、コマンドやジョブではその`ctx`を渡します。

```go
now := date.Now(r)

now.Year()    // 2026
now.Month()   // October
now.Weekday() // Monday
```

<!-- Always read the current time with `date.Now`, not `time.Now`, so that your [tests](#testing) can move the clock. Laravel reads the current time with `date.Now` too wherever it checks a time, such as for sessions, cache expiry, signed URLs, rate limits, delayed jobs, and model timestamps. -->
[tests](#testing)で時計を進めたり戻したりできるように、現在時刻は常に`time.Now`ではなく`date.Now`で読み取ってください。Laravelも、セッション、キャッシュの有効期限、署名付きURL、レート制限、遅延ジョブ、モデルのタイムスタンプなど、時刻を確認するすべての箇所で`date.Now`を使って現在時刻を読み取ります。

<!-- For the start of today, call `date.Today`, which returns midnight in the server's location, usually UTC. For the start of today in a user's location, call `date.TodayIn` with the location: -->
今日の開始時刻を取得するには、`date.Today`を呼び出します。これはサーバーのロケーション（通常はUTC）での午前0時を返します。ユーザーのロケーションでの今日の開始時刻を取得するには、そのロケーションを指定して`date.TodayIn`を呼び出します。

```go
today := date.Today(r)
todayInChicago := date.TodayIn(r, chicago)
```

<a name="time-zones"></a>
<!-- ### Time zones -->
### Time zones

<!-- Laravel has no time zone setting of its own. `date.Now` returns the time in the server's location, which is usually UTC, and the scheduler and time travel in tests use the same clock. Keep your dates in UTC while you calculate and store them, and convert them with the time's `In` method when you show a user their local time: -->
Laravelには独自のタイムゾーン設定はありません。`date.Now`はサーバーのロケーション（通常はUTC）での時刻を返し、スケジューラーとテストでのタイムトラベルも同じ時計を使用します。日時の計算と保存にはUTCを使用し、ユーザーに現地時刻を表示するときに、その時刻の`In`メソッドで変換してください。

```go
chicago, err := time.LoadLocation("America/Chicago")
if err != nil {
	return web.Fail(err)
}

local := post.CreatedAt.In(chicago)
```

<!-- Laravel includes the time zone database in your application's binary, so names such as `America/Chicago` load even on a server or container that doesn't have one installed. To check that a form's time zone field holds such a name, validate it with the [`Timezone`](validation.md#dates-and-times) rule. -->
Laravelはアプリケーションのバイナリにタイムゾーンデータベースを含めるため、データベースがインストールされていないサーバーやコンテナでも、`America/Chicago`などの名前を読み込めます。フォームのタイムゾーンフィールドにそのような名前が入力されていることを確認するには、[`Timezone`](validation.md#dates-and-times)ルールでバリデーションしてください。

<a name="formatting-dates"></a>
<!-- ## Formatting dates -->
## Formatting dates

<!-- To show a date, call its `Format` method with a layout. A layout is the date January 2, 2006 at 3:04:05 PM, written the way you'd like your date to look: -->
日時を表示するには、レイアウトを指定してその`Format`メソッドを呼び出します。レイアウトとは、2006年1月2日午後3時04分05秒という日時を、表示したい形式で記述したものです。

```go
now := date.Now(r)

now.Format("January 2, 2006")    // October 5, 2026
now.Format("Jan 2, 15:04")       // Oct 5, 14:30
now.Format("Monday, 3:04 PM")    // Monday, 2:30 PM
now.Format(time.DateOnly)        // 2026-10-05
now.Format(time.RFC3339)         // 2026-10-05T14:30:00Z
```

<!-- The `time` package's documentation lists every [layout element](https://pkg.go.dev/time#pkg-constants) and the predefined layouts, such as `time.DateOnly` and `time.RFC3339`. A time formats in its own location, so convert it with `In` first to show a user's local time. -->
`time` パッケージのドキュメントには、すべての [layout element](https://pkg.go.dev/time#pkg-constants) と、`time.DateOnly` や `time.RFC3339` などの定義済みレイアウトが記載されています。時刻はそれ自体のロケーションでフォーマットされるため、ユーザーの現地時刻を表示するには、まず `In` で変換してください。

<a name="dates-in-views"></a>
<!-- ### Dates in views -->
### Dates in views

<!-- In [templates](templates.md), the `date` function formats a time with the same layouts, and `forHumans` describes it relative to now, as [`date.ForHumans`](#the-time-between-dates) does. Without a layout, `date` shows a time as `October 5, 2026`. To show the time in a user's location, give the location's name after the layout: -->
[templates](templates.md) では、`date` 関数が同じレイアウトを使って時刻をフォーマットし、`forHumans` は [`date.ForHumans`](#the-time-between-dates) と同様に現在からの相対的な時間を表します。レイアウトを指定しない場合、`date` は時刻を `October 5, 2026` として表示します。ユーザーのロケーションで時刻を表示するには、レイアウトの後にロケーション名を指定します:

```html
<time datetime="{{date "2006-01-02T15:04:05Z07:00" .CreatedAt}}">{{date .CreatedAt}}</time>
{{date "Jan 2, 15:04" .CreatedAt}}
{{date "Jan 2, 15:04" "America/Chicago" .CreatedAt}}
{{forHumans .CreatedAt}}
```

<!-- Both render nothing for a nil `*time.Time`, so a nullable column such as `PublishedAt` doesn't need an `if` around it. -->
どちらも `*time.Time` が nil の場合は何も出力しないため、`PublishedAt` のような NULL 許容カラムを `if` で囲む必要はありません。

<a name="date-arithmetic"></a>
<!-- ## Date arithmetic -->
## Date arithmetic

<!-- To find the time two hours from now, call the time's `Add` method with a `time.Duration`. For days, call `AddDate`, which keeps the time of day across a daylight saving change. Each returns a new time and leaves the original as it was: -->
現在から2時間後の時刻を求めるには、時刻の `Add` メソッドに `time.Duration` を渡して呼び出します。日単位の場合は `AddDate` を呼び出します。これは夏時間の切り替えをまたいでも時刻を維持します。どちらも新しい時刻を返し、元の時刻はそのままにします:

```go
now := date.Now(r)

now.Add(2*time.Hour + 30*time.Minute)
now.Add(-15 * time.Minute)
now.AddDate(0, 0, 7)  // a week from now
now.AddDate(0, 0, -3) // three days ago
```

<!-- For months and years, use `date.AddMonths` and `date.AddYears`. When the new month is too short for the day, they stop at its last day, so a monthly subscription that started on January 31 renews on February 28. `AddDate` would overflow into March instead: -->
月と年には、`date.AddMonths` と `date.AddYears` を使用します。新しい月の日数が足りず、該当する日がない場合は、その月の最終日にとどまるため、1月 31 日に開始した月額サブスクリプションは2月 28 日に更新されます。一方、`AddDate` では3月に繰り越されます:

```go
renewsAt := date.AddMonths(subscription.StartedAt, 1)
anniversary := date.AddYears(user.CreatedAt, 1)
lastQuarter := date.AddMonths(date.Now(r), -3)
```

<!-- To round a time, such as to the minute for a report, use the time's `Truncate` method to round down, or `Round` to round to the nearest unit: `now.Truncate(time.Minute)`. -->
レポート用に分単位にするなど、時刻を丸めるには、時刻の `Truncate` メソッドで切り捨てるか、`Round` で最も近い単位に丸めます: `now.Truncate(time.Minute)`。

<a name="start-and-end-of-a-period"></a>
<!-- ### Start and end of a period -->
### Start and end of a period

<!-- To count the orders placed today or this month, query between the start and the end of the period. Each function keeps the time's location: -->
今日または今月の注文数を数えるには、その期間の開始から終了までを対象にクエリを実行します。各関数は時刻のロケーションを維持します:

<!--
| Function | Result for Wednesday, February 14, 2024, 3:04 PM |
| --- | --- |
| `date.StartOfDay(t)` | February 14, 00:00:00 |
| `date.EndOfDay(t)` | February 14, 23:59:59.999999999 |
| `date.StartOfWeek(t)` | Monday, February 12, 00:00:00 |
| `date.FirstOfMonth(t)` | February 1, 00:00:00 |
| `date.LastOfMonth(t)` | February 29, 23:59:59.999999999 |
-->
| 関数 | 2024年2月14日水曜日、午後3:04の場合の結果 |
| --- | --- |
| `date.StartOfDay(t)` | 2月14日、00:00:00 |
| `date.EndOfDay(t)` | 2月14日、23:59:59.999999999 |
| `date.StartOfWeek(t)` | 2月12日（月曜日）、00:00:00 |
| `date.FirstOfMonth(t)` | 2月1日 00:00:00 |
| `date.LastOfMonth(t)` | 2月29日 23:59:59.999999999 |

<!-- For example, this counts the orders placed today: -->
たとえば、次のコードは今日行われた注文を数えます:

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
ある日時が過去かどうかを確認するには `date.IsPast` を、まだ到来していないかどうかを確認するには `date.IsFuture` を使います。どちらもコンテキストから取得した現在時刻と比較します。たとえば、このハンドラーは、30 日間の試用期間が終了するとユーザーを請求ページに移動させます:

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
`date.IsToday`、`date.IsTomorrow`、`date.IsYesterday` もコンテキストを受け取ります。これらは、その時刻自体のロケーションで判定します。UTC の午前 0 時を過ぎた直後でも、シカゴではまだ前日なので、ユーザーにとっての日付を判定する前に時刻を変換してください:

```go
placedToday := date.IsToday(r, order.PlacedAt.In(chicago))
```

<!-- A `date` column, such as an invoice's due date, holds a day rather than a moment, and reads as midnight UTC. Converting it with `In` would move November 20 to the evening of November 19 in Chicago. `date.ShiftTimezone` keeps the day and gives it the user's location, so the checks answer for their calendar: -->
請求書の支払期日のような `date` カラムは、特定の瞬間ではなく日付を保持し、UTC の午前 0 時として読み取られます。これを `In` で変換すると、11 月 20 日がシカゴでは 11 月 19 日の夕方に変わってしまいます。`date.ShiftTimezone` は日付を維持したままユーザーのロケーションを設定するため、ユーザーのカレンダーに基づいて判定できます:

```go
due := date.ShiftTimezone(invoice.DueOn, chicago)

dueTomorrow := date.IsTomorrow(r, due)
daysLeft := date.DiffInDays(date.TodayIn(r, chicago), due)
```

<!-- `date.Today` is midnight on the server's clock, which is usually UTC. Converting it with `In` gives the evening before in Chicago, so a form that defaults to `date.Today(r).In(chicago)` shows yesterday's date all morning. For a user's day, use `date.TodayIn`, which starts the day in their location, as `daysLeft` does above. -->
`date.Today` はサーバーの時計での午前 0 時で、通常は UTC です。これを `In` で変換すると、シカゴでは前日の夕方になるため、デフォルト値が `date.Today(r).In(chicago)` のフォームは午前中ずっと昨日の日付を表示します。ユーザーにとっての日付には、上の `daysLeft` と同様に、ユーザーのロケーションでの一日の始まりを返す `date.TodayIn` を使ってください。

<!-- To compare two times with each other, use their `Before`, `After`, and `Equal` methods, or these functions, which need no context: -->
2 つの時刻を比較するには、それぞれの `Before`、`After`、`Equal` メソッド、またはコンテキストを必要としない次の関数を使います:

<!--
| Function | Reports whether |
| --- | --- |
| `date.IsWeekend(t)`, `date.IsWeekday(t)` | `t` is on a Saturday or a Sunday, or on a day from Monday to Friday. |
| `date.IsSameDay(a, b)` | `a` and `b` are on the same date, in `a`'s location. |
| `date.IsBetween(t, start, end)` | `t` is from `start` to `end`, including both. |
-->
| 関数 | 判定する条件 |
| --- | --- |
| `date.IsWeekend(t)`, `date.IsWeekday(t)` | `t` が土曜日または日曜日か、あるいは月曜日から金曜日のいずれかの日か。 |
| `date.IsSameDay(a, b)` | `a` のロケーションにおいて、`a` と `b` が同じ日付である。 |
| `date.IsBetween(t, start, end)` | `t` が `start` から `end` までの範囲内にある（両端を含む）。 |

<!-- Compare times with `Equal`, not `==`, which also compares their locations. -->
時刻の比較には、場所も比較する `==` ではなく、`Equal` を使用します。

<a name="the-time-between-dates"></a>
<!-- ### The time between dates -->
### The time between dates

<!-- To show how many days a trial has left, count the whole days until it ends with `date.DiffInDays`, or the whole months with `date.DiffInMonths`. The result is negative when the second time is earlier: -->
試用期間の残り日数を表示するには、`date.DiffInDays` で終了までの満日数を数えるか、`date.DiffInMonths` で満月数を数えます。2 番目の時刻のほうが早い場合、結果は負になります。

```go
trialEndsAt := user.CreatedAt.AddDate(0, 0, 30)

daysLeft := date.DiffInDays(date.Now(r), trialEndsAt)
```

<!-- Both follow the calendar, not a count of hours. A day ends at the same time on the next date, so a 23-hour day across a daylight saving change counts as one. A month ends on the same day of the next month, so January 31 to February 29 is no whole month. For hours, minutes, and seconds, subtract the times, which gives a `time.Duration`: `int(trialEndsAt.Sub(date.Now(r)).Hours())` is the whole hours left. -->
どちらも時間数ではなく、暦に従います。1 日は翌日の同じ時刻に終わるため、夏時間の切り替えをまたぐ 23 時間の日も 1 日として数えます。1 か月は翌月の同じ日に終わるため、1 月 31 日から 2 月 29 日までは満 1 か月にはなりません。時間、分、秒については、時刻を引き算すると `time.Duration` が得られます。`int(trialEndsAt.Sub(date.Now(r)).Hours())` は、残りの時間数の整数部分です。

<!-- A list of posts or notifications reads best with relative times. `date.ForHumans` describes how long ago a time was, or how long until it comes, in its largest whole unit. Days, weeks, months, and years follow the calendar, so 30 days from October 5 is still `in 4 weeks`: -->
投稿や通知の一覧は、相対的な時刻で表示すると最も読みやすくなります。`date.ForHumans` は、ある時刻がどれだけ前だったか、またはその時刻まであとどれだけあるかを、整数で表せる最大の単位で表します。日、週、月、年は暦に従うため、10 月 5 日から 30 日後も `in 4 weeks` になります。

```go
date.ForHumans(r, post.CreatedAt)               // 3 minutes ago
date.ForHumans(r, date.Now(r).AddDate(0, 0, 15)) // in 2 weeks
date.ForHumans(r, date.AddMonths(date.Now(r), 3)) // in 3 months
```

<!-- To describe a length of time instead, such as how long an outage lasted, pass a `time.Duration` to `date.DurationForHumans`: -->
代わりに、障害が続いた時間などの時間の長さを表すには、`time.Duration` を `date.DurationForHumans` に渡します。

```go
date.DurationForHumans(incident.ResolvedAt.Sub(incident.StartedAt)) // 4 minutes
```

<a name="lengths-of-time"></a>
<!-- ## Lengths of time -->
## Lengths of time

<!-- Whenever a Laravel function takes a length of time, such as a cache entry's lifetime or a job's delay, pass a `time.Duration`. For example, this caches the number of users for ten minutes: -->
キャッシュエントリの有効期間やジョブの遅延時間など、Laravel の関数が時間の長さを受け取る場合は、常に `time.Duration` を渡します。たとえば、次のコードはユーザー数を 10 分間キャッシュします。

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
設定でも、時間の長さを `time.Duration` 値として保持します。ほとんどは、分単位の `SESSION_LIFETIME` などの環境変数から取得されます。コードで設定するには、`bootstrap/app.go` の `configure` 関数内で該当するフィールドを設定します。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Session.Lifetime = 2 * time.Hour
}
```

<a name="parsing-dates"></a>
<!-- ## Parsing dates -->
## Parsing dates

<!-- When a date arrives as text, such as from a CSV file or another service's API, parse it with `time.Parse` and a layout. For a date without a time of day, or a time without a UTC offset, use `time.ParseInLocation` with the location the text was written in: -->
CSV ファイルや別のサービスの API などから日付をテキストとして受け取った場合は、`time.Parse` とレイアウトを使って解析します。時刻のない日付や UTC オフセットのない時刻には、そのテキストが記述された場所を指定して `time.ParseInLocation` を使用します。

```go
publishedAt, err := time.Parse(time.RFC3339, "2026-10-05T19:30:00Z")
dueOn, err := time.ParseInLocation(time.DateOnly, "2026-10-05", time.UTC)
meetingAt, err := time.ParseInLocation("01/02/2006 3:04 PM", "10/05/2026 2:30 PM", chicago)
```

<!-- To build a time from its parts, such as a meeting at 2:30 PM in Chicago, use `time.Date`: -->
シカゴで午後2:30に開催される会議など、各要素から時刻を組み立てるには、`time.Date`を使います。

```go
meeting := time.Date(2026, time.October, 5, 14, 30, 0, 0, chicago)
```

<!-- Request input reads a `time.Time` field from a timestamp with a UTC offset, such as `2026-10-05T19:30:00Z`. In a form, check a field's text with the [date rules](validation.md#dates-and-times): `Date` for a calendar date, `DateTime` for a timestamp, and `DateFormat` for text in a layout of your own, which you then parse with `time.ParseInLocation`. -->
リクエスト入力は、`2026-10-05T19:30:00Z`のようなUTCオフセット付きのタイムスタンプから`time.Time`フィールドを読み取ります。フォームでは、[date rules](validation.md#dates-and-times)を使ってフィールドのテキストを検証します。カレンダー上の日付には`Date`、タイムスタンプには`DateTime`、独自のレイアウトのテキストには`DateFormat`を使い、そのテキストを`time.ParseInLocation`で解析します。

<a name="storing-dates"></a>
<!-- ## Storing dates -->
## Storing dates

<!-- Store moments, such as a post's `created_at`, as `time.Time` fields, and convert them to a user's location only to show them. A model's `time.Time` field reads and writes the `timestamp` columns that the [schema builder](schema.md) creates, in UTC. A column that may be NULL, such as `published_at`, is a `*time.Time`, which reads NULL as `nil`: -->
投稿の`created_at`などの時点は`time.Time`フィールドとして保存し、表示するときにだけユーザーのロケーションに変換します。モデルの`time.Time`フィールドは、[schema builder](schema.md)が作成する`timestamp`カラムをUTCで読み書きします。`published_at`のようにNULLになり得るカラムは`*time.Time`で、NULLを`nil`として読み取ります。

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
`time.Time`は、`"2026-10-05T19:30:00Z"`のようなRFC 3339形式のテキストとしてJSONにエンコードされるため、JSONや[Inertia](inertia.md)のpropsからデコードすると同じ時点に戻ります。各データベースが日付と時刻をどのように保存するかについては、データベースガイドの[dates, times, and decimals](database.md#dates-times-and-decimals)のセクションを参照してください。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- To test code that depends on the time, such as the trial in [Comparing dates](#comparing-dates), move the application's clock forward with the test client's `Travel` method instead of waiting: -->
[Comparing dates](#comparing-dates) の試用期間のように、時間に依存するコードをテストするには、待機する代わりにテストクライアントの `Travel` メソッドでアプリケーションの時計を進めます。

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
時刻を移動した後、アプリケーションの時刻は`TravelBack`を呼び出すまで停止したままになります。各テストのアプリケーションは個別の時計を持つため、並列で実行されるテストが互いの時刻を動かすことはありません。`TravelTo`や`FreezeSecond`など、ほかの時計メソッドについては、テストガイドの[time travel](testing.md#time-travel)のセクションを参照してください。
