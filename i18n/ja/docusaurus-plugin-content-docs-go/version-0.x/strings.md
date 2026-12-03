<!-- # Strings and Numbers -->
# Strings and Numbers

- [Introduction](#introduction)
- [Available functions](#available-functions)
    - [Case](#case)
    - [Plurals](#plurals)
    - [Substrings](#substrings)
    - [Replacing](#replacing)
    - [Shortening and wrapping](#shortening-and-wrapping)
    - [Padding, masking, and cleaning](#padding-masking-and-cleaning)
    - [Matching](#matching)
- [Random strings and identifiers](#random-strings-and-identifiers)
- [Numbers](#numbers)
    - [Money](#money)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel includes a variety of string helpers in the `str` package for common tasks like generating URL slugs, formatting field labels, and truncating previews. Its companion, the `number` package, formats counts, file sizes, and amounts of money for people to read. They're plain functions, so you may call them anywhere in your application, such as in handlers, mail, and commands: -->
Laravel の `str` パッケージは、URL スラッグの生成、フィールドラベルの整形、プレビューの切り詰めなどのヘルパを提供します。併せて使う `number` パッケージは件数、ファイルサイズ、金額を読みやすく整形します。通常の関数なので、ハンドラー、メール、コマンドなど、どこからでも呼べます。

```go
import (
	"go.laravel.com/number"
	"go.laravel.com/str"
)

slug := str.Slug("My First Post")                                      // my-first-post
label := str.Headline("first_name")                                    // First Name
table := str.Plural(str.Snake("BlogPost"))                             // blog_posts
preview := str.Limit("Thanks for the detailed write-up on queues", 20) // Thanks for the detai...
views := number.Abbreviate(1_250_000)                                  // 1.3M
```

<!-- All lengths, positions, and widths count Unicode characters rather than bytes, so `str.Take("这是一段中文", 2)` returns `"这是"`. -->
長さ、位置、幅はすべてバイトではなく Unicode 文字で数えるため、`str.Take("这是一段中文", 2)` は `"这是"` を返します。

<!-- Every view can already call a few formatting functions, such as `title` and `round`. To use another function from this page in your views, such as `str.Limit` or `number.Cents`, check out the templates guide's section on [functions of your own](templates.md#functions-of-your-own). -->
すべてのビューで `title` や `round` など一部の整形関数を呼べます。`str.Limit` や `number.Cents` などほかの関数をビューで使うには、[functions of your own](templates.md#functions-of-your-own) を参照してください。

<a name="available-functions"></a>
<!-- ## Available functions -->
## Available functions

<!-- The tables below list the functions in the `str` package, grouped by category. -->
以下の表は `str` パッケージの関数を分類して示します。

<a name="case"></a>
<!-- ### Case -->
### Case

<!-- Use these functions to convert identifiers and titles between naming conventions: -->
次の関数で識別子やタイトルの命名規則を変換できます。

| 関数 | 結果 |
| --- | --- |
| `str.Snake("BlogPost")` | `blog_post` |
| `str.Snake("UserID")` | `user_id` |
| `str.Kebab("BlogPost")` | `blog-post` |
| `str.Studly("blog_post")` | `BlogPost` |
| `str.Camel("blog_post")` | `blogPost` |
| `str.Title("a nice title uses the correct case")` | `A Nice Title Uses The Correct Case` |
| `str.Headline("EmailNotificationSent")` | `Email Notification Sent` |
| `str.UpperFirst("taylor otwell")` | `Taylor otwell` |
| `str.LowerFirst("Taylor")` | `taylor` |
| `str.SplitUpper("laravelFramework")` | `["laravel" "Framework"]` |
| `str.Slug("Hello World!")` | `hello-world` |
| `str.SlugWith("Hello World!", "_")` | `hello_world` |
| `str.ASCII("Ünïcödé")` | `Unicode` |

<!-- Capitals in a row stay together as one word, so a Go field such as `UserID` becomes `user_id`. A slug keeps accented letters, so `str.Slug("Café")` is `café`. To drop the accents too, call `str.ASCII` first, as in `str.Slug(str.ASCII("Café"))`. -->
連続する大文字は1語として扱うため、Go の `UserID` は `user_id` になります。スラッグはアクセントを維持し、`str.Slug("Café")` は `café` です。アクセントも除くには `str.Slug(str.ASCII("Café"))` のように `str.ASCII` を先に呼びます。

<!-- For upper and lower case, use the standard library's `strings.ToUpper` and `strings.ToLower`. -->
大文字、小文字への変換には標準ライブラリの `strings.ToUpper` と `strings.ToLower` を使います。

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

| 関数 | 結果 |
| --- | --- |
| `str.Plural("photo")` | `photos` |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("blog_posts")` | `blog_post` |
| `str.Singular("people")` | `person` |

<!-- `str.Plural` and `str.Singular` use English rules. In a name such as `BlogPost`, they change the last word and keep its case. -->
`str.Plural` と `str.Singular` は英語の規則を使います。`BlogPost` などでは大文字小文字を維持し、最後の単語を変えます。

<!-- When you show how many of something there are, such as a post's comments, you may pass the count to `str.Plural`. It returns the word unchanged for a count of one and the plural for any other count, so you don't need an `if` for the singular: -->
記事のコメント数などを表示する際は、`str.Plural` に件数を渡せます。1なら元の語、それ以外は複数形を返すため、単数形用の `if` は不要です。

```go
// 1 comment, or 3 comments
summary := fmt.Sprintf("%d %s", len(comments), str.Plural("comment", len(comments)))
```

<a name="substrings"></a>
<!-- ### Substrings -->
### Substrings

<!-- These functions cut a string at a search string or a number of characters: -->
次の関数は検索文字列または文字数で文字列を切り出します。

| 関数 | 結果 |
| --- | --- |
| `str.After("app/Http/Kernel", "/")` | `Http/Kernel` |
| `str.AfterLast("app/Http/Kernel", "/")` | `Kernel` |
| `str.Before("app/Http/Kernel", "/")` | `app` |
| `str.BeforeLast("app/Http/Kernel", "/")` | `app/Http` |
| `str.Between("[a] and [b]", "[", "]")` | `a] and [b` |
| `str.BetweenFirst("[a] and [b]", "[", "]")` | `a` |
| `str.Take("Build something amazing!", 5)` | `Build` |

<!-- When the string doesn't contain the search, these functions return the whole string. If your code needs to know whether the search was there, such as when it reads an invoice number from a payment memo, use the standard library's `strings.Cut`, which also reports whether it found the search. -->
検索文字列がなければ全体を返します。支払いメモから請求書番号を読む場合など、検索対象の有無も必要なら、発見したかどうかも返す標準の `strings.Cut` を使います。

<!-- To remove a prefix or a suffix once, such as the `https://` of a URL, use `strings.TrimPrefix` and `strings.TrimSuffix`. -->
URL の `https://` などの接頭辞や接尾辞を1回取り除くには、`strings.TrimPrefix` と `strings.TrimSuffix` を使います。

<a name="replacing"></a>
<!-- ### Replacing -->
### Replacing

| 関数 | 結果 |
| --- | --- |
| `str.Start("this/string", "/")` | `/this/string` |
| `str.Finish("this/string", "/")` | `this/string/` |
| `str.ReplaceLast("the fox the dog", "the", "a")` | `the fox a dog` |
| `str.ReplaceStart("Hello World", "Hello", "Laravel")` | `Laravel World` |
| `str.ReplaceEnd("Hello World", "World", "Laravel")` | `Hello Laravel` |
| `str.Swap("Tacos are great!", map[string]string{"Tacos": "Burritos", "great": "fantastic"})` | `Burritos are fantastic!` |

<!-- `str.Start` and `str.Finish` make sure the string starts or ends with exactly one copy of the prefix or suffix, so `str.Start("//this/string", "/")` is also `/this/string`. `str.ReplaceStart` and `str.ReplaceEnd` change the text only when the string starts or ends with the search. `str.Swap` replaces every key of the map in one pass, so a replacement is never replaced again. -->
`str.Start` と `str.Finish` は接頭辞や接尾辞がちょうど1回になるようにするため、`str.Start("//this/string", "/")` も `/this/string` になります。`str.ReplaceStart` と `str.ReplaceEnd` は検索文字列で始まる、または終わる場合だけ変更します。`str.Swap` はマップの全キーを1回で置換し、置換結果を再置換しません。

<!-- To replace every match, use the standard library's `strings.ReplaceAll`. To replace only the first, use `strings.Replace(s, search, replace, 1)`. -->
すべての一致を置換するには標準の `strings.ReplaceAll`、最初だけなら `strings.Replace(s, search, replace, 1)` を使います。

<a name="shortening-and-wrapping"></a>
<!-- ### Shortening and wrapping -->
### Shortening and wrapping

<!-- When you show a long post or comment in a list, you'll want a preview that fits. `str.Limit` cuts to a number of characters and `str.Words` cuts to a number of words: -->
長い記事やコメントを一覧に表示するときは、収まる長さのプレビューが必要です。`str.Limit` は文字数、`str.Words` は単語数で切り詰めます。

| 関数 | 結果 |
| --- | --- |
| `str.Limit("The quick brown fox", 9)` | `The quick...` |
| `str.LimitWith("The quick brown fox", 9, " →")` | `The quick →` |
| `str.Words("Perfectly balanced, as all things should be.", 3)` | `Perfectly balanced, as...` |
| `str.WordsWith("Perfectly balanced, as all things should be.", 3, " >>>")` | `Perfectly balanced, as >>>` |
| `str.Excerpt("This is my name", "my", 3)` | `"...is my na..."`, `true` |
| `str.WordWrap("The quick brown fox", 10)` | `The quick\nbrown fox` |
| `str.WordCount("Hello   world")` | `2` |

<!-- `str.Limit` and `str.Words` add the ending only when they cut the string, and the ending doesn't count toward the limit. `str.Excerpt` returns the first match of the phrase, ignoring case, with up to that many characters on each side. It reports `false` when the phrase isn't there, so a search results page may fall back to a preview: -->
`str.Limit` と `str.Words` は切り詰めた場合だけ末尾文字列を加え、その長さは制限に含めません。`str.Excerpt` は大文字小文字を無視して最初に一致した句と、両側それぞれ最大指定文字数を返します。句がなければ `false` を返すので、検索結果で通常のプレビューに切り替えられます。

```go
excerpt, ok := str.Excerpt(post.Body, query, 40)
if !ok {
	excerpt = str.Limit(post.Body, 80)
}
```

<a name="padding-masking-and-cleaning"></a>
<!-- ### Padding, masking, and cleaning -->
### Padding, masking, and cleaning

| 関数 | 結果 |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("James", 10, '-')` | `James-----` |
| `str.PadBoth("James", 10, '_')` | `__James___` |
| `str.Mask("taylor@example.com", '*', 3)` | `tay***************` |
| `str.Mask("4242424242424242", '*', 0, -4)` | `************4242` |
| `str.Squish("  laravel    framework  ")` | `laravel framework` |
| `str.Deduplicate("/docs//strings///methods", '/')` | `/docs/strings/methods` |
| `str.Digits("(555) 123-4567")` | `5551234567` |

<!-- `str.Mask` masks from a character position to the end of the string. You may also pass a length, and a negative length leaves that many characters unmasked at the end, so to show only the last four digits of a card number, mask from `0` with a length of `-4`. A negative position counts back from the end. When the string is already as wide as the width you pass, the padding functions return it unchanged. -->
`str.Mask` は指定位置から末尾までを隠します。長さも指定でき、負の長さは末尾にその文字数を残します。カード末尾4桁だけ見せるには `0` から長さ `-4` で隠します。負の位置は末尾から数えます。文字列が指定幅以上ならパディング関数はそのまま返します。

<a name="matching"></a>
<!-- ### Matching -->
### Matching

<!-- `str.Resembles` checks a string against a pattern in which `*` matches any characters, including none. The match is case-sensitive and must cover the whole string, which makes it useful for checking a path against a list of patterns: -->
`str.Resembles` は `*` が空も含む任意の文字列に一致するパターンで調べます。大文字小文字を区別し、全体が一致する必要があるため、パスをパターン一覧と照合する用途に適しています。

```go
str.Resembles("posts/1/edit", "posts/*") // true
str.Resembles("posts/1/edit", "*/edit")  // true
str.Resembles("posts", "posts/*")        // false
```

<!-- For a plain substring, prefix, or suffix, use the standard library's `strings.Contains`, `strings.HasPrefix`, and `strings.HasSuffix`. For more complex patterns, use the standard library's [`regexp`](https://pkg.go.dev/regexp) package. -->
単純な部分文字列、接頭辞、接尾辞には `strings.Contains`、`strings.HasPrefix`、`strings.HasSuffix` を使います。複雑なパターンには標準の [`regexp`](https://pkg.go.dev/regexp) パッケージを使います。

<a name="random-strings-and-identifiers"></a>
<!-- ## Random strings and identifiers -->
## Random strings and identifiers

<!-- When generating invitation links, API tokens, or unique identifiers, use the functions in the `str` package, which draw from `crypto/rand`, the operating system's cryptographically secure random number generator: -->
招待リンク、API トークン、一意の識別子には `str` パッケージの関数を使います。OS の暗号学的に安全な乱数生成器 `crypto/rand` を使用します。

```go
token := str.Random(40)      // 40 letters and digits
password := str.Password(16) // letters, digits, and symbols
id := str.UUID()             // a version 4 UUID
ordered := str.UUID7()       // a version 7 UUID, which sorts by time
ulid := str.ULID()           // a ULID, such as 01ARZ3NDEKTSV4RRFFQ69G5FAV
```

<!-- Because `str.UUID7` and `str.ULID` embed a creation timestamp at the start, they sort chronologically and append cleanly to database indexes, making them a better choice for primary keys than random `str.UUID` values. Choose `str.UUID7` for a `uuid` column, and `str.ULID` for a shorter key of 26 characters. -->
`str.UUID7` と `str.ULID` は先頭に作成時刻を含むため時系列で並び、インデックスの末尾へ追加しやすく、ランダムな `str.UUID` より主キーに適します。`uuid` カラムには `str.UUID7`、短い26文字のキーには `str.ULID` を選びます。

<!-- Each of these functions returns a `string`. A model with a string [primary key](models.md#primary-keys) doesn't generate its ID, so set the ID before you create the model: -->
各関数は `string` を返します。文字列の [primary key](models.md#primary-keys) を持つモデルは ID を生成しないため、作成前に設定してください。

```go
post := models.Post{ID: str.UUID7(), Title: "My first post"}
if err := model.Create(r, &post); err != nil {
	return web.Fail(err)
}
```

<a name="numbers"></a>
<!-- ## Numbers -->
## Numbers

<!-- When you show a count, a file's size, or a rank, you'll want it formatted the way people read it, such as `1,234,567` rather than `1234567`. The `number` package handles this, and each of its functions takes any integer or floating-point type, so you may pass a model's `int64` count or a `float64` average without converting it: -->
件数、サイズ、順位は `1234567` より `1,234,567` のように読みやすく表示したいものです。`number` は任意の整数や浮動小数点型を受け取るため、`int64` の件数や `float64` の平均を変換せず渡せます。

| 関数 | 結果 |
| --- | --- |
| `number.Format(1234567)` | `1,234,567` |
| `number.Format(1234.567, 2)` | `1,234.57` |
| `number.Abbreviate(1_250_000)` | `1.3M` |
| `number.FileSize(1536)` | `1.5 KB` |
| `number.Percentage(87.25, 1)` | `87.3%` |
| `number.Ordinal(22)` | `22nd` |

<!-- A half rounds away from zero, so `number.Format(1234.5)` is `1,235`. Every function uses English formats, which put a comma between thousands and a period before decimals. -->
中間値はゼロから遠ざかる方向へ丸めるため、`number.Format(1234.5)` は `1,235` です。すべて英語形式を使い、千の区切りはカンマ、小数点はピリオドです。

<a name="money"></a>
<!-- ### Money -->
### Money

<!-- Money needs exact amounts, so a total never picks up a floating-point error. Applications store it as a whole number of cents, or as a [`numeric.Decimal`](database.md#dates-times-and-decimals) in a `decimal` column. `number.Cents` shows an amount stored in cents, and `number.Currency` shows one in whole units: -->
金額は合計に浮動小数点誤差が入らない正確な値が必要です。整数のセント、または `decimal` カラムの [`numeric.Decimal`](database.md#dates-times-and-decimals) で保存します。`number.Cents` はセント単位、`number.Currency` は基本通貨単位で保存された金額を表示します。

```go
number.Cents(199950, "USD")    // $1,999.50
number.Currency(19.5, "EUR")   // €19.50
number.Currency(1999.5, "CHF") // 1,999.50 CHF
```

<!-- `USD`, `EUR`, `GBP`, `JPY`, `CAD`, and `AUD` show their sign before the amount. Other currencies show their code after it. Currencies without a minor unit, such as the yen and the won, show no decimals, and because their amounts are stored in whole units, `number.Cents` doesn't divide them: -->
`USD`、`EUR`、`GBP`、`JPY`、`CAD`、`AUD` は前に記号を、それ以外は後ろに通貨コードを表示します。円やウォンなど補助単位のない通貨は小数を表示せず、基本単位で保存するため `number.Cents` も除算しません。

```go
number.Currency(1999, "JPY") // ¥1,999
number.Cents(1999, "JPY")    // ¥1,999
```

<!-- To show a `numeric.Decimal`, round it to the currency's decimals first, which is exact, then pass it as a `float64`: -->
`numeric.Decimal` は先に通貨の小数桁数へ正確に丸め、その後 `float64` として渡します。

```go
number.Currency(invoice.Total.Round(2).Float64(), "USD") // $1,883.55
```

> [!WARNING]
> `numeric.Decimal` は変換前に丸めてください。`float64` はすべての半セントを正確に表せないため、未処理の `1.005` は `$1.01` ではなく `$1.00` と表示されます。
