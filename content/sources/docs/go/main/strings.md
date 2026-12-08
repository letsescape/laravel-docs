# Strings and numbers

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
## Introduction

While building your application, you'll often reshape a value before you store or show it. A post's title becomes the slug in its URL, a column's name becomes a heading, a long post becomes a one-line preview, and an order's total in cents becomes `$1,999.50`. The `str` and `number` packages hold functions for this work, and you may call them anywhere, such as in handlers, views, mail, and commands. For example, given a `models.Post` loaded from your database:

```go
import (
	"github.com/laravel/go-framework/number"
	"github.com/laravel/go-framework/str"
)

slug := str.Slug(post.Title)           // my-first-post
preview := str.Limit(post.Body, 80)    // the first 80 characters, then ...
views := number.Abbreviate(post.Views) // 1.3M
```

For upper and lower case, use the standard library's `strings.ToUpper` and `strings.ToLower`, and to remove a prefix or a suffix once, `strings.TrimPrefix` and `strings.TrimSuffix`. To format a date or describe it relative to now, such as "3 minutes ago", check out the [dates and time guide](time.md).

<a name="strings"></a>
## Strings

Lengths, positions, and widths count characters, not bytes, so `str.Limit("这是一段中文", 2)` is `这是...`.

<a name="case"></a>
### Case

Case functions move a name from one convention to another, such as a type's name to a table's name, or a field to a heading:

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

Capitals in a row stay together, so `str.Snake("UserID")` is `user_id`. A slug keeps accented letters, so `str.Slug("Café")` is `café`. For a slug of ASCII letters only, such as a file name that another system reads, transliterate first: `str.Slug(str.ASCII("Café"))` is `cafe`. `str.ASCII` transliterates the Latin, Greek, and Cyrillic alphabets, and drops the characters of other scripts, such as Chinese.

<a name="plurals"></a>
### Plurals

`str.Plural` and `str.Singular` follow English rules, and change only the last word of a name, keeping its case:

| Function | Result |
| --- | --- |
| `str.Plural("category")` | `categories` |
| `str.Plural("child")` | `children` |
| `str.Plural("BlogPost")` | `BlogPosts` |
| `str.Singular("people")` | `person` |
| `str.Singular("blog_posts")` | `blog_post` |

Give `str.Plural` a count, and it returns the word the count needs. A page that shows how many comments a post has needs no `if` for the singular:

```html
<p>{{len .Comments}} {{plural "comment" (len .Comments)}}</p>
```

Laravel names your [models' tables](models.md#table-and-column-names) and your [resource routes' parameters](routing.md#resource-routes) with the same rules.

<a name="finding-and-replacing"></a>
### Finding and replacing

Paths, URLs, and keys often hold the part you need between separators. These functions return the text around a search, or all of the text when it doesn't contain the search:

| Function | Result |
| --- | --- |
| `str.After("app/Http/Kernel", "/")` | `Http/Kernel` |
| `str.AfterLast("app/Http/Kernel", "/")` | `Kernel` |
| `str.Before("app/Http/Kernel", "/")` | `app` |
| `str.BeforeLast("app/Http/Kernel", "/")` | `app/Http` |
| `str.Between("[a] and [b]", "[", "]")` | `a] and [b` |
| `str.BetweenFirst("[a] and [b]", "[", "]")` | `a` |
| `str.Take("Build something amazing!", 5)` | `Build` |

`str.Between` and `str.BetweenFirst` skip a separator the text doesn't contain, so `str.BetweenFirst("ACH [INV-0042 ref 9921", "[", "]")` is `INV-0042 ref 9921`, and `str.BetweenFirst("ACH ref 9921", "[", "]")` is the whole memo. When your code depends on whether the separators are there, such as when it reads an invoice number from a payment memo, use `strings.Cut`, which reports what it found:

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

`str.Start` and `str.Finish` make sure text starts or ends with exactly one copy of a prefix or a suffix, such as the slash of a path. `str.ReplaceLast` replaces the last match of a search, and `str.ReplaceStart` and `str.ReplaceEnd` replace a match only at the start or the end of the text:

| Function | Result |
| --- | --- |
| `str.Start("this/string", "/")` | `/this/string` |
| `str.Start("//this/string", "/")` | `/this/string` |
| `str.Finish("this/string//", "/")` | `this/string/` |
| `str.ReplaceLast("the fox the dog", "the", "a")` | `the fox a dog` |
| `str.ReplaceStart("Hello World", "Hello", "Laravel")` | `Laravel World` |
| `str.ReplaceEnd("Hello World", "World", "Laravel")` | `Hello Laravel` |

To replace several words at once, give `str.Swap` a map. It replaces each word in one pass, so a replacement is never replaced again:

```go
str.Swap("Tacos are great!", map[string]string{
	"Tacos": "Burritos",
	"great": "fantastic",
}) // Burritos are fantastic!
```

To check text against a pattern, such as the paths where your application shows a banner, use `str.Resembles`. In the pattern, `*` stands for any characters, so `str.Resembles("posts/1/edit", "posts/*")` is `true`. The match is case-sensitive.

<a name="shortening-and-cleaning"></a>
### Shortening and cleaning

When you show a long post or comment in a list, you'll want a preview that fits. `str.Limit` cuts text to a number of characters, and `str.Words` cuts it to a number of words. The other functions tidy text before you show or store it, such as a phone number that you keep as digits only:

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

`str.Limit` and `str.Words` leave text that's already short enough as it is, so a short comment shows without the `...`.

A search results page reads best when each result shows the words around the match. `str.Excerpt` returns the text around the first match of a phrase, ignoring case, with up to a number of characters on each side. It reports `false` when the text doesn't contain the phrase:

```go
excerpt, ok := str.Excerpt(post.Body, query, 40)
if !ok {
	excerpt = str.Limit(post.Body, 80)
}
```

Given `This is my name`, the phrase `my`, and 3 characters, the excerpt is `...is my na...`.

<a name="padding-and-masking"></a>
### Padding and masking

Padding fills text to a width with a character, such as zeros before an invoice number:

| Function | Result |
| --- | --- |
| `str.PadStart("42", 5, '0')` | `00042` |
| `str.PadEnd("Alien", 8, '-')` | `Alien---` |
| `str.PadBoth("James", 10, '_')` | `__James___` |

To show part of a secret, such as the end of a card number on a receipt, mask the rest with `str.Mask`. It masks from an index to the end, or for a length when you give one. A negative index counts back from the end, and a negative length leaves that many characters at the end:

```go
str.Mask("taylor@example.com", '*', 3)      // tay***************
str.Mask("taylor@example.com", '*', -11, 3) // taylor@***mple.com
str.Mask("4242424242424242", '*', 0, -4)    // ************4242
```

<a name="random-strings-and-ids"></a>
### Random strings and IDs

`str.Random` returns a string of random letters and digits, such as a token for an invitation link. It reads `crypto/rand`, so the string is safe to use as a secret:

```go
invitation.Token = str.Random(40)
```

`str.Password` returns a password of the length you give, with letters, digits, and symbols, and at least one of each:

```go
password := str.Password(16) // such as Rz8!q~Wd0#mPx.4L
```

For a model's key, use an ID that no two rows share. `str.UUID` returns a random version 4 UUID. `str.UUID7` and `str.ULID` start with the time they were made, so new rows sort after old ones and an index on the key stays compact. Pick `str.UUID7` for a `uuid` column, and `str.ULID` for a shorter key of 26 characters:

```go
str.UUID()  // 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed
str.UUID7() // 019a3b4c-5d6e-7f80-9a1b-2c3d4e5f6071
str.ULID()  // 01ARZ3NDEKTSV4RRFFQ69G5FAV
```

<a name="numbers"></a>
## Numbers

The `number` package formats numbers for people to read. Each function takes any integer or floating-point type, so you may pass a model's `int64` count or a `float64` average without converting it:

| Function | Result |
| --- | --- |
| `number.Format(1234567)` | `1,234,567` |
| `number.Format(1234.567, 2)` | `1,234.57` |
| `number.Abbreviate(1_250_000)` | `1.3M` |
| `number.FileSize(1536)` | `1.5 KB` |
| `number.Percentage(87.25, 1)` | `87.3%` |
| `number.Ordinal(22)` | `22nd` |

A half rounds away from zero, so `number.Format(1234.5)` is `1,235`. Every function formats numbers in English, which puts a comma between thousands.

<a name="money"></a>
### Money

Money needs exact amounts, so a total never picks up a floating-point error. Applications store it as a whole number of cents, or as a [`numeric.Decimal`](database.md#dates-times-and-decimals) in a `decimal` column. `number.Cents` shows an amount in cents, and `number.Currency` shows one in whole units:

```go
number.Cents(199950, "USD")    // $1,999.50
number.Currency(19.5, "EUR")   // €19.50
number.Currency(1999.5, "CHF") // 1,999.50 CHF
```

`USD`, `EUR`, `GBP`, `JPY`, `CAD`, and `AUD` show their sign before the amount. Other currencies show their code after it.

Currencies without a minor unit, such as the yen and the won, show no decimals. Their amounts are stored in whole units, so `number.Cents` doesn't divide them:

```go
number.Currency(1999, "JPY") // ¥1,999
number.Cents(1999, "JPY")    // ¥1,999
```

To show a `numeric.Decimal`, round it to the currency's decimals first, which is exact, then pass it as a float. A float can't hold every half cent, so `1.005` passed as it is shows as `$1.00`:

```go
number.Currency(invoice.Total.Round(2).Float64(), "USD") // $1,883.55
```

<a name="in-views"></a>
## In views

Every view can call `upper`, `lower`, `title`, `date`, `forHumans`, `now`, `default`, and `round`, along with list functions such as `join` and `sum`. To learn what each of them does, check out the templates guide's section on [formatting values](templates.md#formatting-values). To call another function from this page in your views, add the function to `ViewFuncs` in `bootstrap/app.go`, under the name your views call. A generic function, such as `number.Abbreviate`, needs its type in brackets:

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
