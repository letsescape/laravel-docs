<!-- # Strings and numbers -->
# Strings and numbers

<!--
- [Introduction](#introduction)
- [Strings](#strings)
    - [Case](#case)
    - [Plurals](#plurals)
    - [Finding and replacing](#finding-and-replacing)
    - [Shortening and cleaning](#shortening-and-cleaning)
    - [Padding and masking](#padding-and-masking)
    - [Random strings and IDs](#random-strings-and-ids)
- [Numbers](#numbers)
    - [Money](#money)
- [In views](#in-views)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Strings](#strings)
    - [Case](#case)
    - [Plurals](#plurals)
    - [Finding and replacing](#finding-and-replacing)
    - [Shortening and cleaning](#shortening-and-cleaning)
    - [Padding and masking](#padding-and-masking)
    - [Random strings and IDs](#random-strings-and-ids)
- [Numbers](#numbers)
    - [Money](#money)
- [In views](#in-views)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While building your application, you'll often reshape a value before you store or show it. A post's title becomes the slug in its URL, a column's name becomes a heading, a long post becomes a one-line preview, and an order's total in cents becomes `$1,999.50`. The `str` and `number` packages hold functions for this work, and you may call them anywhere, such as in handlers, views, mail, and commands. For example, given a `models.Post` loaded from your database: -->
アプリケーションを構築する際には、値を保存したり表示したりする前に、その形式を変えることがよくあります。投稿のタイトルはURL内のスラッグに、カラム名は見出しに、長い投稿は1行のプレビューに、セント単位の注文合計額は`$1,999.50`になります。`str`パッケージと`number`パッケージには、こうした処理のための関数が用意されており、ハンドラー、ビュー、メール、コマンドなど、どこからでも呼び出せます。たとえば、データベースから読み込んだ`models.Post`がある場合は、次のように使えます。

```go
import (
	"github.com/laravel/go-framework/number"
	"github.com/laravel/go-framework/str"
)

slug := str.Slug(post.Title)           // my-first-post
preview := str.Limit(post.Body, 80)    // the first 80 characters, then ...
views := number.Abbreviate(post.Views) // 1.3M
```

<!-- For upper and lower case, use the standard library's `strings.ToUpper` and `strings.ToLower`, and to remove a prefix or a suffix once, `strings.TrimPrefix` and `strings.TrimSuffix`. To format a date or describe it relative to now, such as "3 minutes ago", check out the [dates and time guide](time.md). -->
大文字と小文字への変換には標準ライブラリの`strings.ToUpper`と`strings.ToLower`を使用し、プレフィックスやサフィックスを1回だけ削除するには`strings.TrimPrefix`と`strings.TrimSuffix`を使用します。日付の書式を設定したり、「3分前」のように現在を基準とした相対的な表現にしたりするには、[dates and time guide](time.md)を参照してください。

<a name="strings"></a>
<!-- ## Strings -->
## Strings

<!-- Lengths, positions, and widths count characters, not bytes, so `str.Limit("这是一段中文", 2)` is `这是...`. -->
長さ、位置、幅はバイト数ではなく文字数で数えるため、`str.Limit("这是一段中文", 2)`は`这是...`になります。

<a name="case"></a>
<!-- ### Case -->
### Case

<!-- Case functions move a name from one convention to another, such as a type's name to a table's name, or a field to a heading: -->
ケース変換関数は、型名からテーブル名への変換や、フィールドから見出しへの変換など、名前をある命名規則から別の命名規則に変換します。

<!--
| Function | Result |
| --- | --- |
| `str.Title("a nice title")` | `A Nice Title` |
| `str.UpperFirst("taylor otwell")` | `Taylor otwell` |
| `str.Headline("EmailNotificationSent")` | `Email Notification Sent` |
| `str.Headline("first_name")` | `First Name` |
| `str.Snake("BlogPost")` | `blog_post` |
| `str.Kebab("BlogPost")` | `blog-post` |
| `str.Studly("blog_post")` | `BlogPost` |
| `str.Camel("blog_post")` | `blogPost` |
| `str.LowerFirst("Taylor")` | `taylor` |
| `str.SplitUpper("laravelOmega")` | `["laravel" "Omega"]` |
| `str.Slug("Hello World!")` | `hello-world` |
| `str.SlugWith("Hello World!", "_")` | `hello_world` |
| `str.ASCII("Ünïcödé Straße")` | `Unicode Strasse` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.Title("a nice title")` | `A Nice Title` |
| `str.UpperFirst("taylor otwell")` | `Taylor otwell` |
| `str.Headline("EmailNotificationSent")` | `Email Notification Sent` |
| `str.Headline("first_name")` | `First Name` |
| `str.Snake("BlogPost")` | `blog_post` |
| `str.Kebab("BlogPost")` | `blog-post` |
| `str.Studly("blog_post")` | `BlogPost` |
| `str.Camel("blog_post")` | `blogPost` |
| `str.LowerFirst("Taylor")` | `taylor` |
| `str.SplitUpper("laravelOmega")` | `["laravel" "Omega"]` |
| `str.Slug("Hello World!")` | `hello-world` |
| `str.SlugWith("Hello World!", "_")` | `hello_world` |
| `str.ASCII("Ünïcödé Straße")` | `Unicode Strasse` |

<!-- Capitals in a row stay together, so `str.Snake("UserID")` is `user_id`. A slug keeps accented letters, so `str.Slug("Café")` is `café`. For a slug of ASCII letters only, such as a file name that another system reads, transliterate first: `str.Slug(str.ASCII("Café"))` is `cafe`. `str.ASCII` transliterates the Latin, Greek, and Cyrillic alphabets, and drops the characters of other scripts, such as Chinese. -->
連続する大文字はひとまとまりのまま扱われるため、`str.Snake("UserID")` は `user_id` になります。スラッグではアクセント付きの文字が保持されるため、`str.Slug("Café")` は `café` になります。別のシステムが読み取るファイル名など、ASCII 文字のみのスラッグにするには、まず翻字します。`str.Slug(str.ASCII("Café"))` は `cafe` になります。`str.ASCII` はラテン文字、ギリシャ文字、キリル文字を翻字し、中国語などの他の文字体系の文字を削除します。

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

<!-- `str.Plural` and `str.Singular` follow English rules, and change only the last word of a name, keeping its case: -->
`str.Plural` と `str.Singular` は英語の規則に従い、大文字と小文字の区別を保持しながら、名前の最後の単語だけを変更します:

<!--
| Function | Result |
| --- | --- |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("people")` | `person` |
| `str.Singular("blog_posts")` | `blog_post` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("people")` | `person` |
| `str.Singular("blog_posts")` | `blog_post` |

<!-- Give `str.Plural` a count, and it returns the word the count needs. A page that shows how many comments a post has needs no `if` for the singular: -->
`str.Plural` に個数を渡すと、その個数に合った形の単語が返されます。投稿のコメント数を表示するページでは、単数形のための `if` は必要ありません:

```html
<p>{{len .Comments}} {{plural "comment" (len .Comments)}}</p>
```

<!-- Laravel names your [models' tables](models.md#table-and-column-names) and your [resource routes' parameters](routing.md#resource-routes) with the same rules. -->
Laravel は、[models' tables](models.md#table-and-column-names) と [resource routes' parameters](routing.md#resource-routes) を同じルールで命名します。

<a name="finding-and-replacing"></a>
<!-- ### Finding and replacing -->
### Finding and replacing

<!-- Paths, URLs, and keys often hold the part you need between separators. These functions return the text around a search, or all of the text when it doesn't contain the search: -->
パス、URL、キーでは、必要な部分が区切り文字の間に含まれていることがよくあります。これらの関数は、検索文字列の前後にあるテキストを返します。検索文字列が含まれていない場合は、テキスト全体を返します:

<!--
| Function | Result |
| --- | --- |
| `str.After("app/Http/Kernel", "/")` | `Http/Kernel` |
| `str.AfterLast("app/Http/Kernel", "/")` | `Kernel` |
| `str.Before("app/Http/Kernel", "/")` | `app` |
| `str.BeforeLast("app/Http/Kernel", "/")` | `app/Http` |
| `str.Between("[a] and [b]", "[", "]")` | `a] and [b` |
| `str.BetweenFirst("[a] and [b]", "[", "]")` | `a` |
| `str.Take("Build something amazing!", 5)` | `Build` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.After("app/Http/Kernel", "/")` | `Http/Kernel` |
| `str.AfterLast("app/Http/Kernel", "/")` | `Kernel` |
| `str.Before("app/Http/Kernel", "/")` | `app` |
| `str.BeforeLast("app/Http/Kernel", "/")` | `app/Http` |
| `str.Between("[a] and [b]", "[", "]")` | `a] and [b` |
| `str.BetweenFirst("[a] and [b]", "[", "]")` | `a` |
| `str.Take("Build something amazing!", 5)` | `Build` |

<!-- `str.Between` and `str.BetweenFirst` skip a separator the text doesn't contain, so `str.BetweenFirst("ACH [INV-0042 ref 9921", "[", "]")` is `INV-0042 ref 9921`, and `str.BetweenFirst("ACH ref 9921", "[", "]")` is the whole memo. When your code depends on whether the separators are there, such as when it reads an invoice number from a payment memo, use `strings.Cut`, which reports what it found: -->
`str.Between` と `str.BetweenFirst` はテキストに含まれていない区切り文字をスキップするため、`str.BetweenFirst("ACH [INV-0042 ref 9921", "[", "]")` は `INV-0042 ref 9921` になり、`str.BetweenFirst("ACH ref 9921", "[", "]")` はメモ全体になります。支払いメモから請求書番号を読み取る場合など、区切り文字の有無にコードの動作が依存する場合は、見つかった内容を報告する `strings.Cut` を使用してください:

```go
_, rest, opened := strings.Cut(memo, "[")
number, _, closed := strings.Cut(rest, "]")
if !opened || !closed {
	return web.Invalid("memo", "Name the invoice in brackets, as in [INV-0042].")
}
if number != invoice.Number {
	return web.Invalid("memo", "The memo names "+number+", not "+invoice.Number+".")
}
```

<!-- `str.Start` and `str.Finish` make sure text starts or ends with exactly one copy of a prefix or a suffix, such as the slash of a path. `str.ReplaceLast` replaces the last match of a search, and `str.ReplaceStart` and `str.ReplaceEnd` replace a match only at the start or the end of the text: -->
`str.Start` と `str.Finish` は、パスのスラッシュなどのプレフィックスまたはサフィックスが、テキストの先頭または末尾にちょうど1つだけ付くようにします。`str.ReplaceLast` は検索で最後に一致した箇所を置換し、`str.ReplaceStart` と `str.ReplaceEnd` はテキストの先頭または末尾で一致した箇所のみを置換します:

<!--
| Function | Result |
| --- | --- |
| `str.Start("this/string", "/")` | `/this/string` |
| `str.Start("//this/string", "/")` | `/this/string` |
| `str.Finish("this/string//", "/")` | `this/string/` |
| `str.ReplaceLast("the fox the dog", "the", "a")` | `the fox a dog` |
| `str.ReplaceStart("Hello World", "Hello", "Laravel")` | `Laravel World` |
| `str.ReplaceEnd("Hello World", "World", "Laravel")` | `Hello Laravel` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.Start("this/string", "/")` | `/this/string` |
| `str.Start("//this/string", "/")` | `/this/string` |
| `str.Finish("this/string//", "/")` | `this/string/` |
| `str.ReplaceLast("the fox the dog", "the", "a")` | `the fox a dog` |
| `str.ReplaceStart("Hello World", "Hello", "Laravel")` | `Laravel World` |
| `str.ReplaceEnd("Hello World", "World", "Laravel")` | `Hello Laravel` |

<!-- To replace several words at once, give `str.Swap` a map. It replaces each word in one pass, so a replacement is never replaced again: -->
複数の単語を一度に置換するには、`str.Swap` にマップを渡します。各単語を1回の処理で置換するため、置換後の単語が再び置換されることはありません:

```go
str.Swap("Tacos are great!", map[string]string{
	"Tacos": "Burritos",
	"great": "fantastic",
}) // Burritos are fantastic!
```

<!-- To check text against a pattern, such as the paths where your application shows a banner, use `str.Resembles`. In the pattern, `*` stands for any characters, so `str.Resembles("posts/1/edit", "posts/*")` is `true`. The match is case-sensitive. -->
アプリケーションでバナーを表示するパスなど、テキストがパターンに一致するかどうかを確認するには、`str.Resembles` を使います。パターン内では、`*` は任意の文字を表すため、`str.Resembles("posts/1/edit", "posts/*")` は `true` になります。照合では大文字と小文字が区別されます。

<a name="shortening-and-cleaning"></a>
<!-- ### Shortening and cleaning -->
### Shortening and cleaning

<!-- When you show a long post or comment in a list, you'll want a preview that fits. `str.Limit` cuts text to a number of characters, and `str.Words` cuts it to a number of words. The other functions tidy text before you show or store it, such as a phone number that you keep as digits only: -->
長い投稿やコメントを一覧に表示するときは、表示領域に収まるプレビューが必要になります。`str.Limit` は文字数でテキストを切り詰め、`str.Words` は単語数で切り詰めます。その他の関数は、数字だけで保存する電話番号など、表示や保存の前にテキストを整えます:

<!--
| Function | Result |
| --- | --- |
| `str.Limit("The quick brown fox", 9)` | `The quick...` |
| `str.LimitWith("The quick brown fox", 9, " →")` | `The quick →` |
| `str.Words("Perfectly balanced, as all things should be.", 3)` | `Perfectly balanced, as...` |
| `str.WordsWith("Perfectly balanced, as all things should be.", 3, " (more)")` | `Perfectly balanced, as (more)` |
| `str.WordCount("Perfectly balanced, as all things should be.")` | `7` |
| `str.WordWrap("The quick brown fox", 10)` | `The quick` and `brown fox`, on two lines |
| `str.Squish("  laravel    framework  ")` | `laravel framework` |
| `str.Deduplicate("/some//odd//path/", '/')` | `/some/odd/path/` |
| `str.Digits("(555) 123-4567")` | `5551234567` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.Limit("The quick brown fox", 9)` | `The quick...` |
| `str.LimitWith("The quick brown fox", 9, " →")` | `The quick →` |
| `str.Words("Perfectly balanced, as all things should be.", 3)` | `Perfectly balanced, as...` |
| `str.WordsWith("Perfectly balanced, as all things should be.", 3, " (more)")` | `Perfectly balanced, as (more)` |
| `str.WordCount("Perfectly balanced, as all things should be.")` | `7` |
| `str.WordWrap("The quick brown fox", 10)` | `The quick` と `brown fox`、2 行で表示 |
| `str.Squish("  laravel    framework  ")` | `laravel framework` |
| `str.Deduplicate("/some//odd//path/", '/')` | `/some/odd/path/` |
| `str.Digits("(555) 123-4567")` | `5551234567` |

<!-- `str.Limit` and `str.Words` leave text that's already short enough as it is, so a short comment shows without the `...`. -->
`str.Limit` と `str.Words` は、すでに十分短いテキストをそのままにするため、短いコメントは `...` なしで表示されます。

<!-- A search results page reads best when each result shows the words around the match. `str.Excerpt` returns the text around the first match of a phrase, ignoring case, with up to a number of characters on each side. It reports `false` when the text doesn't contain the phrase: -->
検索結果ページは、各結果に一致箇所の前後の単語が表示されると最も読みやすくなります。`str.Excerpt` は大文字と小文字を区別せず、フレーズが最初に一致した箇所の前後のテキストを、それぞれ指定された文字数を上限として返します。テキストにフレーズが含まれていない場合は、`false` を返します。

```go
excerpt, ok := str.Excerpt(post.Body, query, 40)
if !ok {
	excerpt = str.Limit(post.Body, 80)
}
```

<!-- Given `This is my name`, the phrase `my`, and 3 characters, the excerpt is `...is my na...`. -->
`This is my name`、フレーズ `my`、文字数 3 を指定すると、抜粋は `...is my na...` になります。

<a name="padding-and-masking"></a>
<!-- ### Padding and masking -->
### Padding and masking

<!-- Padding fills text to a width with a character, such as zeros before an invoice number: -->
パディングは、請求書番号の前にゼロを付ける場合のように、文字を使ってテキストを指定の幅まで埋めます。

<!--
| Function | Result |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("Alien", 8, '-')` | `Alien---` |
| `str.PadBoth("James", 10, '_')` | `__James___` |
-->
| 関数 | 結果 |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("Alien", 8, '-')` | `Alien---` |
| `str.PadBoth("James", 10, '_')` | `__James___` |

<!-- To show part of a secret, such as the end of a card number on a receipt, mask the rest with `str.Mask`. It masks from an index to the end, or for a length when you give one. A negative index counts back from the end, and a negative length leaves that many characters at the end: -->
レシートに記載するカード番号の末尾など、秘密情報の一部を表示するには、`str.Mask`で残りをマスクします。指定したインデックスから末尾まで、または長さを指定した場合はその長さだけマスクします。負のインデックスは末尾からさかのぼって数え、負の長さはその文字数だけ末尾に残します:

```go
str.Mask("taylor@example.com", '*', 3)      // tay***************
str.Mask("taylor@example.com", '*', -11, 3) // taylor@***mple.com
str.Mask("4242424242424242", '*', 0, -4)    // ************4242
```

<a name="random-strings-and-ids"></a>
<!-- ### Random strings and IDs -->
### Random strings and IDs

<!-- `str.Random` returns a string of random letters and digits, such as a token for an invitation link. It reads `crypto/rand`, so the string is safe to use as a secret: -->
`str.Random`は、招待リンクのトークンなどに使える、ランダムな英字と数字からなる文字列を返します。`crypto/rand`を読み取るため、この文字列は秘密情報として安全に使用できます:

```go
invitation.Token = str.Random(40)
```

<!-- `str.Password` returns a password of the length you give, with letters, digits, and symbols, and at least one of each: -->
`str.Password`は、指定した長さのパスワードを返します。英字、数字、記号がそれぞれ少なくとも1つ含まれます:

```go
password := str.Password(16) // such as Rz8!q~Wd0#mPx.4L
```

<!-- For a model's key, use an ID that no two rows share. `str.UUID` returns a random version 4 UUID. `str.UUID7` and `str.ULID` start with the time they were made, so new rows sort after old ones and an index on the key stays compact. Pick `str.UUID7` for a `uuid` column, and `str.ULID` for a shorter key of 26 characters: -->
モデルのキーには、どの2つの行でも重複しないIDを使用します。`str.UUID`は、ランダムなバージョン4のUUIDを返します。`str.UUID7`と`str.ULID`は生成時刻で始まるため、新しい行は古い行の後に並び、キーのインデックスもコンパクトに保たれます。`uuid`カラムには`str.UUID7`を、26文字のより短いキーには`str.ULID`を選びます:

```go
str.UUID()  // 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed
str.UUID7() // 019a3b4c-5d6e-7f80-9a1b-2c3d4e5f6071
str.ULID()  // 01ARZ3NDEKTSV4RRFFQ69G5FAV
```

<a name="numbers"></a>
<!-- ## Numbers -->
## Numbers

<!-- The `number` package formats numbers for people to read. Each function takes any integer or floating-point type, so you may pass a model's `int64` count or a `float64` average without converting it: -->
`number`パッケージは、数値を人が読みやすい形式に整えます。各関数は任意の整数型または浮動小数点型を受け取るため、モデルの`int64`型の件数や`float64`型の平均値を変換せずに渡せます:

<!--
| Function | Result |
| --- | --- |
| `number.Format(1234567)` | `1,234,567` |
| `number.Format(1234.567, 2)` | `1,234.57` |
| `number.Abbreviate(1_250_000)` | `1.3M` |
| `number.FileSize(1536)` | `1.5 KB` |
| `number.Percentage(87.25, 1)` | `87.3%` |
| `number.Ordinal(22)` | `22nd` |
-->
| 関数 | 結果 |
| --- | --- |
| `number.Format(1234567)` | `1,234,567` |
| `number.Format(1234.567, 2)` | `1,234.57` |
| `number.Abbreviate(1_250_000)` | `1.3M` |
| `number.FileSize(1536)` | `1.5 KB` |
| `number.Percentage(87.25, 1)` | `87.3%` |
| `number.Ordinal(22)` | `22nd` |

<!-- A half rounds away from zero, so `number.Format(1234.5)` is `1,235`. Every function formats numbers in English, which puts a comma between thousands. -->
ちょうど半分の値はゼロから遠ざかる方向に丸められるため、`number.Format(1234.5)`は`1,235`になります。すべての関数は英語の書式で数値を整形し、3桁ごとにカンマを挿入します。

<a name="money"></a>
<!-- ### Money -->
### Money

<!-- Money needs exact amounts, so a total never picks up a floating-point error. Applications store it as a whole number of cents, or as a [`numeric.Decimal`](database.md#dates-times-and-decimals) in a `decimal` column. `number.Cents` shows an amount in cents, and `number.Currency` shows one in whole units: -->
金額には正確さが必要であり、合計に浮動小数点誤差が生じてはいけません。アプリケーションでは、金額をセント単位の整数として、または`decimal`列の[`numeric.Decimal`](database.md#dates-times-and-decimals)として保存します。`number.Cents`はセント単位の金額を表示し、`number.Currency`は基本通貨単位の金額を表示します。

```go
number.Cents(199950, "USD")    // $1,999.50
number.Currency(19.5, "EUR")   // €19.50
number.Currency(1999.5, "CHF") // 1,999.50 CHF
```

<!-- `USD`, `EUR`, `GBP`, `JPY`, `CAD`, and `AUD` show their sign before the amount. Other currencies show their code after it. -->
`USD`、`EUR`、`GBP`、`JPY`、`CAD`、`AUD`では、金額の前に通貨記号を表示します。その他の通貨では、金額の後に通貨コードを表示します。

<!-- Currencies without a minor unit, such as the yen and the won, show no decimals. Their amounts are stored in whole units, so `number.Cents` doesn't divide them: -->
円やウォンなどの補助通貨単位を持たない通貨では、小数点以下を表示しません。金額は基本通貨単位の整数で保存されるため、`number.Cents`はその金額を除算しません。

```go
number.Currency(1999, "JPY") // ¥1,999
number.Cents(1999, "JPY")    // ¥1,999
```

<!-- To show a `numeric.Decimal`, round it to the currency's decimals first, which is exact, then pass it as a float. A float can't hold every half cent, so `1.005` passed as it is shows as `$1.00`: -->
`numeric.Decimal`を表示するには、まず通貨の小数桁数に丸めてから、浮動小数点数として渡します。この丸め処理は正確です。浮動小数点数では0.5セント刻みのすべての値を保持できないため、`1.005`をそのまま渡すと`$1.00`と表示されます。

```go
number.Currency(invoice.Total.Round(2).Float64(), "USD") // $1,883.55
```

<a name="in-views"></a>
<!-- ## In views -->
## In views

<!-- Every view can call `upper`, `lower`, `title`, `date`, `forHumans`, `now`, `default`, and `round`, along with list functions such as `join` and `sum`. To learn what each of them does, check out the templates guide's section on [formatting values](templates.md#formatting-values). To call another function from this page in your views, add the function to `ViewFuncs` in `bootstrap/app.go`, under the name your views call. A generic function, such as `number.Abbreviate`, needs its type in brackets: -->
すべてのビューで、`upper`、`lower`、`title`、`date`、`forHumans`、`now`、`default`、`round`に加え、`join`や`sum`などのリスト関数を呼び出せます。それぞれの機能については、テンプレートガイドの[formatting values](templates.md#formatting-values)のセクションを参照してください。このページにある別の関数をビューから呼び出すには、ビューで呼び出す名前で、その関数を`bootstrap/app.go`の`ViewFuncs`に追加します。`number.Abbreviate`などのジェネリック関数では、角括弧内に型を指定する必要があります。

```go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"slug":       str.Slug,
		"limit":      str.Limit,
		"plural":     str.Plural,
		"abbreviate": number.Abbreviate[int64],
	}
},
```

```html
<!-- resources/views/posts/card.html -->

<article>
    <h2><a href="/posts/{{slug .Title}}">{{title .Title}}</a></h2>
    <p>{{limit .Body 120}}</p>
    <p>{{abbreviate .Views}} views · {{forHumans .CreatedAt}}</p>
</article>
```
