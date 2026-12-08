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
애플리케이션을 개발하다 보면 값을 저장하거나 표시하기 전에 형태를 바꿔야 할 때가 많습니다. 게시물의 제목은 URL의 슬러그가 되고, 열 이름은 제목이 되며, 긴 게시물은 한 줄 미리보기가 되고, 센트 단위의 주문 총액은 `$1,999.50`이 됩니다. `str` 및 `number` 패키지는 이러한 작업을 위한 함수를 제공하며, 핸들러, 뷰, 메일, 명령어 등 어디서나 호출할 수 있습니다. 예를 들어 데이터베이스에서 불러온 `models.Post`이 있다고 가정해 보겠습니다:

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
대문자와 소문자로 변환하려면 표준 라이브러리의 `strings.ToUpper` 및 `strings.ToLower`을 사용하고, 접두사나 접미사를 한 번 제거하려면 `strings.TrimPrefix` 및 `strings.TrimSuffix`을 사용하세요. 날짜 형식을 지정하거나 "3분 전"처럼 현재를 기준으로 표현하려면 [dates and time guide](time.md)을 참고하세요.

<a name="strings"></a>
<!-- ## Strings -->
## Strings

<!-- Lengths, positions, and widths count characters, not bytes, so `str.Limit("这是一段中文", 2)` is `这是...`. -->
길이, 위치, 너비는 바이트가 아닌 문자 단위로 계산하므로 `str.Limit("这是一段中文", 2)`은 `这是...`입니다.

<a name="case"></a>
<!-- ### Case -->
### Case

<!-- Case functions move a name from one convention to another, such as a type's name to a table's name, or a field to a heading: -->
케이스 변환 함수는 타입 이름을 테이블 이름으로, 필드를 제목으로 바꾸는 것처럼 이름을 한 명명 규칙에서 다른 명명 규칙으로 변환합니다:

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
| 함수 | 결과 |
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
연속된 대문자는 함께 유지되므로 `str.Snake("UserID")`는 `user_id`가 됩니다. 슬러그는 악센트가 있는 문자를 유지하므로 `str.Slug("Café")`는 `café`가 됩니다. 다른 시스템에서 읽는 파일 이름처럼 ASCII 문자로만 구성된 슬러그가 필요하다면 먼저 음역하세요. `str.Slug(str.ASCII("Café"))`는 `cafe`가 됩니다. `str.ASCII`는 라틴 문자, 그리스 문자, 키릴 문자를 음역하고 중국어와 같은 다른 문자 체계의 문자는 제거합니다.

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

<!-- `str.Plural` and `str.Singular` follow English rules, and change only the last word of a name, keeping its case: -->
`str.Plural`와 `str.Singular`는 영어 규칙을 따르며, 이름의 마지막 단어만 대소문자를 유지하면서 변경합니다:

<!--
| Function | Result |
| --- | --- |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("people")` | `person` |
| `str.Singular("blog_posts")` | `blog_post` |
-->
| 함수 | 결과 |
| --- | --- |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("people")` | `person` |
| `str.Singular("blog_posts")` | `blog_post` |

<!-- Give `str.Plural` a count, and it returns the word the count needs. A page that shows how many comments a post has needs no `if` for the singular: -->
`str.Plural`에 개수를 전달하면 해당 개수에 맞는 단어를 반환합니다. 게시물의 댓글 수를 표시하는 페이지에서는 단수형을 위한 `if`이 필요하지 않습니다:

```html
<p>{{len .Comments}} {{plural "comment" (len .Comments)}}</p>
```

<!-- Laravel names your [models' tables](models.md#table-and-column-names) and your [resource routes' parameters](routing.md#resource-routes) with the same rules. -->
Laravel은 동일한 규칙으로 [models' tables](models.md#table-and-column-names)과 [resource routes' parameters](routing.md#resource-routes)의 이름을 지정합니다.

<a name="finding-and-replacing"></a>
<!-- ### Finding and replacing -->
### Finding and replacing

<!-- Paths, URLs, and keys often hold the part you need between separators. These functions return the text around a search, or all of the text when it doesn't contain the search: -->
경로, URL, 키에는 필요한 부분이 구분자 사이에 있는 경우가 많습니다. 이 함수들은 검색 문자열 앞뒤의 텍스트를 반환하며, 검색 문자열이 포함되어 있지 않으면 전체 텍스트를 반환합니다:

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
| 함수 | 결과 |
| --- | --- |
| `str.After("app/Http/Kernel", "/")` | `Http/Kernel` |
| `str.AfterLast("app/Http/Kernel", "/")` | `Kernel` |
| `str.Before("app/Http/Kernel", "/")` | `app` |
| `str.BeforeLast("app/Http/Kernel", "/")` | `app/Http` |
| `str.Between("[a] and [b]", "[", "]")` | `a] and [b` |
| `str.BetweenFirst("[a] and [b]", "[", "]")` | `a` |
| `str.Take("Build something amazing!", 5)` | `Build` |

<!-- `str.Between` and `str.BetweenFirst` skip a separator the text doesn't contain, so `str.BetweenFirst("ACH [INV-0042 ref 9921", "[", "]")` is `INV-0042 ref 9921`, and `str.BetweenFirst("ACH ref 9921", "[", "]")` is the whole memo. When your code depends on whether the separators are there, such as when it reads an invoice number from a payment memo, use `strings.Cut`, which reports what it found: -->
`str.Between`와 `str.BetweenFirst`는 텍스트에 없는 구분자를 건너뛰므로, `str.BetweenFirst("ACH [INV-0042 ref 9921", "[", "]")`는 `INV-0042 ref 9921`이고 `str.BetweenFirst("ACH ref 9921", "[", "]")`는 메모 전체입니다. 결제 메모에서 청구서 번호를 읽을 때처럼 코드의 동작이 구분자의 존재 여부에 따라 달라진다면, 무엇을 찾았는지 알려 주는 `strings.Cut`를 사용하세요:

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
`str.Start`와 `str.Finish`는 경로의 슬래시와 같은 접두사나 접미사가 텍스트의 시작이나 끝에 정확히 하나만 있도록 합니다. `str.ReplaceLast`는 검색 결과 중 마지막으로 일치하는 부분을 바꾸고, `str.ReplaceStart`와 `str.ReplaceEnd`는 텍스트의 시작이나 끝에서 일치하는 부분만 바꿉니다:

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
| 함수 | 결과 |
| --- | --- |
| `str.Start("this/string", "/")` | `/this/string` |
| `str.Start("//this/string", "/")` | `/this/string` |
| `str.Finish("this/string//", "/")` | `this/string/` |
| `str.ReplaceLast("the fox the dog", "the", "a")` | `the fox a dog` |
| `str.ReplaceStart("Hello World", "Hello", "Laravel")` | `Laravel World` |
| `str.ReplaceEnd("Hello World", "World", "Laravel")` | `Hello Laravel` |

<!-- To replace several words at once, give `str.Swap` a map. It replaces each word in one pass, so a replacement is never replaced again: -->
여러 단어를 한 번에 바꾸려면 `str.Swap`에 맵을 전달하세요. 한 번의 순회로 각 단어를 바꾸므로, 바뀐 단어가 다시 바뀌는 일은 없습니다:

```go
str.Swap("Tacos are great!", map[string]string{
	"Tacos": "Burritos",
	"great": "fantastic",
}) // Burritos are fantastic!
```

<!-- To check text against a pattern, such as the paths where your application shows a banner, use `str.Resembles`. In the pattern, `*` stands for any characters, so `str.Resembles("posts/1/edit", "posts/*")` is `true`. The match is case-sensitive. -->
애플리케이션에서 배너를 표시하는 경로와 같은 패턴에 텍스트가 일치하는지 확인하려면 `str.Resembles`를 사용하세요. 패턴에서 `*`는 임의의 문자들을 나타내므로, `str.Resembles("posts/1/edit", "posts/*")`는 `true`입니다. 일치 여부를 확인할 때는 대소문자를 구분합니다.

<a name="shortening-and-cleaning"></a>
<!-- ### Shortening and cleaning -->
### Shortening and cleaning

<!-- When you show a long post or comment in a list, you'll want a preview that fits. `str.Limit` cuts text to a number of characters, and `str.Words` cuts it to a number of words. The other functions tidy text before you show or store it, such as a phone number that you keep as digits only: -->
목록에 긴 게시물이나 댓글을 표시할 때는 공간에 맞는 미리보기가 필요합니다. `str.Limit`는 글자 수를 기준으로 텍스트를 자르고, `str.Words`는 단어 수를 기준으로 자릅니다. 다른 함수들은 숫자만 남겨 보관하는 전화번호처럼, 텍스트를 표시하거나 저장하기 전에 정리합니다:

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
| 함수 | 결과 |
| --- | --- |
| `str.Limit("The quick brown fox", 9)` | `The quick...` |
| `str.LimitWith("The quick brown fox", 9, " →")` | `The quick →` |
| `str.Words("Perfectly balanced, as all things should be.", 3)` | `Perfectly balanced, as...` |
| `str.WordsWith("Perfectly balanced, as all things should be.", 3, " (more)")` | `Perfectly balanced, as (more)` |
| `str.WordCount("Perfectly balanced, as all things should be.")` | `7` |
| `str.WordWrap("The quick brown fox", 10)` | `The quick`과 `brown fox`, 두 줄로 표시 |
| `str.Squish("  laravel    framework  ")` | `laravel framework` |
| `str.Deduplicate("/some//odd//path/", '/')` | `/some/odd/path/` |
| `str.Digits("(555) 123-4567")` | `5551234567` |

<!-- `str.Limit` and `str.Words` leave text that's already short enough as it is, so a short comment shows without the `...`. -->
`str.Limit` 및 `str.Words`은 이미 충분히 짧은 텍스트를 그대로 두므로 짧은 댓글은 `...` 없이 표시됩니다.

<!-- A search results page reads best when each result shows the words around the match. `str.Excerpt` returns the text around the first match of a phrase, ignoring case, with up to a number of characters on each side. It reports `false` when the text doesn't contain the phrase: -->
검색 결과 페이지는 각 결과에 일치하는 부분 주변의 단어가 표시될 때 가장 읽기 좋습니다. `str.Excerpt`은 대소문자를 구분하지 않고 구문이 처음 일치하는 부분의 주변 텍스트를 양쪽에서 각각 지정된 최대 문자 수만큼 반환합니다. 텍스트에 해당 구문이 없으면 `false`를 반환합니다:

```go
excerpt, ok := str.Excerpt(post.Body, query, 40)
if !ok {
	excerpt = str.Limit(post.Body, 80)
}
```

<!-- Given `This is my name`, the phrase `my`, and 3 characters, the excerpt is `...is my na...`. -->
`This is my name`, 구문 `my`, 문자 수 3가 주어지면 발췌문은 `...is my na...`입니다.

<a name="padding-and-masking"></a>
<!-- ### Padding and masking -->
### Padding and masking

<!-- Padding fills text to a width with a character, such as zeros before an invoice number: -->
패딩은 송장 번호 앞에 0을 붙이는 것처럼 특정 문자로 텍스트를 지정된 너비까지 채웁니다:

<!--
| Function | Result |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("Alien", 8, '-')` | `Alien---` |
| `str.PadBoth("James", 10, '_')` | `__James___` |
-->
| 함수 | 결과 |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("Alien", 8, '-')` | `Alien---` |
| `str.PadBoth("James", 10, '_')` | `__James___` |

<!-- To show part of a secret, such as the end of a card number on a receipt, mask the rest with `str.Mask`. It masks from an index to the end, or for a length when you give one. A negative index counts back from the end, and a negative length leaves that many characters at the end: -->
영수증에 표시되는 카드 번호의 끝부분처럼 비밀 정보의 일부를 보여주려면 `str.Mask`로 나머지를 마스킹하세요. 지정한 인덱스부터 끝까지 마스킹하거나, 길이를 지정하면 해당 길이만큼 마스킹합니다. 음수 인덱스는 끝에서부터 거꾸로 세며, 음수 길이는 끝에 해당 개수만큼의 문자를 남깁니다:

```go
str.Mask("taylor@example.com", '*', 3)      // tay***************
str.Mask("taylor@example.com", '*', -11, 3) // taylor@***mple.com
str.Mask("4242424242424242", '*', 0, -4)    // ************4242
```

<a name="random-strings-and-ids"></a>
<!-- ### Random strings and IDs -->
### Random strings and IDs

<!-- `str.Random` returns a string of random letters and digits, such as a token for an invitation link. It reads `crypto/rand`, so the string is safe to use as a secret: -->
`str.Random`는 초대 링크용 토큰과 같이 임의의 영문자와 숫자로 이루어진 문자열을 반환합니다. `crypto/rand`를 읽으므로 이 문자열은 비밀 값으로 안전하게 사용할 수 있습니다:

```go
invitation.Token = str.Random(40)
```

<!-- `str.Password` returns a password of the length you give, with letters, digits, and symbols, and at least one of each: -->
`str.Password`는 지정한 길이의 비밀번호를 반환하며, 영문자, 숫자, 기호를 각각 하나 이상 포함합니다:

```go
password := str.Password(16) // such as Rz8!q~Wd0#mPx.4L
```

<!-- For a model's key, use an ID that no two rows share. `str.UUID` returns a random version 4 UUID. `str.UUID7` and `str.ULID` start with the time they were made, so new rows sort after old ones and an index on the key stays compact. Pick `str.UUID7` for a `uuid` column, and `str.ULID` for a shorter key of 26 characters: -->
모델의 키로는 어떤 두 행도 공유하지 않는 ID를 사용하세요. `str.UUID`는 임의의 버전 4 UUID를 반환합니다. `str.UUID7`와 `str.ULID`는 생성된 시각으로 시작하므로 새 행이 기존 행 뒤에 정렬되고 키의 인덱스가 작은 크기로 유지됩니다. `uuid` 열에는 `str.UUID7`를, 26자 길이의 더 짧은 키에는 `str.ULID`를 선택하세요:

```go
str.UUID()  // 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed
str.UUID7() // 019a3b4c-5d6e-7f80-9a1b-2c3d4e5f6071
str.ULID()  // 01ARZ3NDEKTSV4RRFFQ69G5FAV
```

<a name="numbers"></a>
<!-- ## Numbers -->
## Numbers

<!-- The `number` package formats numbers for people to read. Each function takes any integer or floating-point type, so you may pass a model's `int64` count or a `float64` average without converting it: -->
`number` 패키지는 사람이 읽기 쉽도록 숫자 형식을 지정합니다. 각 함수는 모든 정수형 또는 부동소수점형을 받으므로, 모델의 `int64` 개수나 `float64` 평균을 변환 없이 전달할 수 있습니다:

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
| 함수 | 결과 |
| --- | --- |
| `number.Format(1234567)` | `1,234,567` |
| `number.Format(1234.567, 2)` | `1,234.57` |
| `number.Abbreviate(1_250_000)` | `1.3M` |
| `number.FileSize(1536)` | `1.5 KB` |
| `number.Percentage(87.25, 1)` | `87.3%` |
| `number.Ordinal(22)` | `22nd` |

<!-- A half rounds away from zero, so `number.Format(1234.5)` is `1,235`. Every function formats numbers in English, which puts a comma between thousands. -->
절반 값은 0에서 멀어지는 방향으로 반올림하므로 `number.Format(1234.5)`은 `1,235`이 됩니다. 모든 함수는 숫자를 영어 형식으로 표시하며, 천 단위마다 쉼표를 넣습니다.

<a name="money"></a>
<!-- ### Money -->
### Money

<!-- Money needs exact amounts, so a total never picks up a floating-point error. Applications store it as a whole number of cents, or as a [`numeric.Decimal`](database.md#dates-times-and-decimals) in a `decimal` column. `number.Cents` shows an amount in cents, and `number.Currency` shows one in whole units: -->
금액은 정확해야 하므로 합계에 부동 소수점 오차가 발생해서는 안 됩니다. 애플리케이션은 금액을 센트 단위의 정수로 저장하거나, `decimal` 열에 [`numeric.Decimal`](database.md#dates-times-and-decimals)로 저장합니다. `number.Cents`는 센트 단위의 금액을 표시하고, `number.Currency`는 기본 통화 단위의 금액을 표시합니다:

```go
number.Cents(199950, "USD")    // $1,999.50
number.Currency(19.5, "EUR")   // €19.50
number.Currency(1999.5, "CHF") // 1,999.50 CHF
```

<!-- `USD`, `EUR`, `GBP`, `JPY`, `CAD`, and `AUD` show their sign before the amount. Other currencies show their code after it. -->
`USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`는 금액 앞에 통화 기호를 표시합니다. 다른 통화는 금액 뒤에 통화 코드를 표시합니다.

<!-- Currencies without a minor unit, such as the yen and the won, show no decimals. Their amounts are stored in whole units, so `number.Cents` doesn't divide them: -->
엔화와 원화처럼 보조 단위가 없는 통화는 소수점 이하를 표시하지 않습니다. 이러한 통화의 금액은 기본 통화 단위로 저장되므로 `number.Cents`는 금액을 나누지 않습니다:

```go
number.Currency(1999, "JPY") // ¥1,999
number.Cents(1999, "JPY")    // ¥1,999
```

<!-- To show a `numeric.Decimal`, round it to the currency's decimals first, which is exact, then pass it as a float. A float can't hold every half cent, so `1.005` passed as it is shows as `$1.00`: -->
`numeric.Decimal`를 표시하려면 먼저 해당 통화의 소수 자릿수에 맞춰 반올림한 다음 float로 전달하세요. 이 반올림은 정확하게 수행됩니다. float는 모든 0.5센트 단위 값을 표현할 수 없으므로 `1.005`를 그대로 전달하면 `$1.00`로 표시됩니다:

```go
number.Currency(invoice.Total.Round(2).Float64(), "USD") // $1,883.55
```

<a name="in-views"></a>
<!-- ## In views -->
## In views

<!-- Every view can call `upper`, `lower`, `title`, `date`, `forHumans`, `now`, `default`, and `round`, along with list functions such as `join` and `sum`. To learn what each of them does, check out the templates guide's section on [formatting values](templates.md#formatting-values). To call another function from this page in your views, add the function to `ViewFuncs` in `bootstrap/app.go`, under the name your views call. A generic function, such as `number.Abbreviate`, needs its type in brackets: -->
모든 뷰에서 `upper`, `lower`, `title`, `date`, `forHumans`, `now`, `default`, `round`을 호출할 수 있으며, `join` 및 `sum` 같은 리스트 함수도 호출할 수 있습니다. 각 함수의 기능을 알아보려면 템플릿 가이드의 [formatting values](templates.md#formatting-values) 섹션을 참조하세요. 이 페이지의 다른 함수를 뷰에서 호출하려면 뷰에서 호출할 이름으로 해당 함수를 `bootstrap/app.go`의 `ViewFuncs`에 추가하세요. `number.Abbreviate` 같은 제네릭 함수는 대괄호 안에 타입을 지정해야 합니다:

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
