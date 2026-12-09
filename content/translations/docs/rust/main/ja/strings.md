<!-- # Strings -->
# Strings

<!--
- [Introduction](#introduction)
- [Available methods](#available-methods)
    - [Case](#case)
    - [Plurals](#plurals)
    - [Substrings](#substrings)
    - [Replacing](#replacing)
    - [Shortening and wrapping](#shortening-and-wrapping)
    - [Padding, masking, and cleaning](#padding-masking-and-cleaning)
    - [Matching](#matching)
- [Random strings and identifiers](#random-strings-and-identifiers)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Available methods](#available-methods)
    - [Case](#case)
    - [Plurals](#plurals)
    - [Substrings](#substrings)
    - [Replacing](#replacing)
    - [Shortening and wrapping](#shortening-and-wrapping)
    - [Padding, masking, and cleaning](#padding-masking-and-cleaning)
    - [Matching](#matching)
- [Random strings and identifiers](#random-strings-and-identifiers)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- While building your application, you'll often reshape a string before you store or show it. A post's title becomes the slug in its URL, a form field's name becomes a label in an error message, and a long comment becomes a one-line preview. The `Str` trait adds helpers for these as methods on every `&str` and `String`. The [prelude](prelude.md) imports the trait, so you may call them anywhere in your application: -->
アプリケーションを構築する際には、文字列を保存または表示する前に、その形式を変えることがよくあります。投稿のタイトルを URL のスラッグに、フォームフィールドの名前をエラーメッセージ内のラベルに、長いコメントを 1 行のプレビューに変換する、といった処理です。`Str` トレイトは、こうした処理のためのヘルパーを、すべての `&str` と `String` にメソッドとして追加します。[prelude](prelude.md) がこのトレイトをインポートするため、アプリケーション内のどこからでも呼び出せます。

```rust
use laravel::prelude::*;

let slug = "My First Post".slug();                                       // my-first-post
let label = "first_name".headline();                                     // First Name
let table = "BlogPost".snake().plural();                                 // blog_posts
let preview = "Thanks for the detailed write-up on queues".limit(20);    // Thanks for the detai...
```

<!-- In a file without the prelude, import the trait with `use laravel::str::Str`. -->
prelude を使用していないファイルでは、`use laravel::str::Str` でトレイトをインポートします。

<!-- Lengths, positions, and widths count characters, not bytes, so `"这是一段中文".take(2)` is `这是`. Methods that return part of the string, such as `after` and `take`, borrow it and return a `&str`, which can't outlive the original. The rest return a new `String`. -->
長さ、位置、幅はバイト単位ではなく文字単位で数えるため、`"这是一段中文".take(2)` は `这是` になります。`after` や `take` など、文字列の一部を返すメソッドは、元の文字列を借用して `&str` を返します。そのライフタイムは元の文字列を超えることができません。それ以外のメソッドは、新しい `String` を返します。

<a name="available-methods"></a>
<!-- ## Available methods -->
## Available methods

<!-- The tables below list every method the `Str` trait adds, grouped by what you'd use it for. The trait's Rustdoc describes each one in full. -->
以下の表は、`Str` トレイトが追加するすべてのメソッドを用途別にまとめたものです。このトレイトの Rustdoc には、各メソッドの詳細な説明があります。

<a name="case"></a>
<!-- ### Case -->
### Case

<!-- Case conversions move a name from one convention to another, such as a struct's name to a table name, or a column to a heading: -->
ケース変換は、構造体名をテーブル名に、カラムを見出しに変換する場合のように、名前をある命名規則から別の命名規則に変換します。

<!--
| Method | Result |
| --- | --- |
| `"LaravelRustFramework".snake()` | `laravel_rust_framework` |
| `"LaravelRustFramework".kebab()` | `laravel-rust-framework` |
| `"laravel_rust_framework".studly()` | `LaravelRustFramework` |
| `"laravel_rust_framework".camel()` | `laravelRustFramework` |
| `"a nice title uses the correct case".title()` | `A Nice Title Uses The Correct Case` |
| `"EmailNotificationSent".headline()` | `Email Notification Sent` |
| `"taylor otwell".upper_first()` | `Taylor otwell` |
| `"Taylor".lower_first()` | `taylor` |
| `"laravelRust".split_upper()` | `["laravel", "Rust"]` |
| `"Hello World!".slug()` | `hello-world` |
| `"Hello World!".slug_with("_")` | `hello_world` |
| `"Ünïcödé".ascii()` | `Unicode` |
-->
| メソッド | 結果 |
| --- | --- |
| `"LaravelRustFramework".snake()` | `laravel_rust_framework` |
| `"LaravelRustFramework".kebab()` | `laravel-rust-framework` |
| `"laravel_rust_framework".studly()` | `LaravelRustFramework` |
| `"laravel_rust_framework".camel()` | `laravelRustFramework` |
| `"a nice title uses the correct case".title()` | `A Nice Title Uses The Correct Case` |
| `"EmailNotificationSent".headline()` | `Email Notification Sent` |
| `"taylor otwell".upper_first()` | `Taylor otwell` |
| `"Taylor".lower_first()` | `taylor` |
| `"laravelRust".split_upper()` | `["laravel", "Rust"]` |
| `"Hello World!".slug()` | `hello-world` |
| `"Hello World!".slug_with("_")` | `hello_world` |
| `"Ünïcödé".ascii()` | `Unicode` |

<!-- A slug keeps accented letters, so `"Café".slug()` is `café`. To drop the accents too, call `ascii` first. -->
スラッグではアクセント付きの文字が保持されるため、`"Café".slug()` は `café` になります。アクセントも取り除くには、先に `ascii` を呼び出してください。

<a name="plurals"></a>
<!-- ### Plurals -->
### Plurals

<!--
| Method | Result |
| --- | --- |
| `"photo".plural()` | `photos` |
| `"category".plural()` | `categories` |
| `"child".plural()` | `children` |
| `"BlogPost".plural()` | `BlogPosts` |
| `"blog_posts".singular()` | `blog_post` |
| `"people".singular()` | `person` |
-->
| メソッド | 結果 |
| --- | --- |
| `"photo".plural()` | `photos` |
| `"category".plural()` | `categories` |
| `"child".plural()` | `children` |
| `"BlogPost".plural()` | `BlogPosts` |
| `"blog_posts".singular()` | `blog_post` |
| `"people".singular()` | `person` |

<!-- `plural` and `singular` use English rules. In a name such as `BlogPost`, they change the last word and keep its case. -->
`plural` と `singular` は英語の規則を使用します。`BlogPost` のような名前では、最後の単語を変更し、その単語の大文字・小文字を維持します。

<a name="substrings"></a>
<!-- ### Substrings -->
### Substrings

<!-- These methods cut a string at a search string, a prefix, a suffix, or a number of characters: -->
これらのメソッドは、検索文字列、接頭辞、接尾辞、または文字数を基準に文字列を切り出します。

<!--
| Method | Result |
| --- | --- |
| `"app/Http/Kernel".after("/")` | `Http/Kernel` |
| `"app/Http/Kernel".after_last("/")` | `Kernel` |
| `"app/Http/Kernel".before("/")` | `app` |
| `"app/Http/Kernel".before_last("/")` | `app/Http` |
| `"[a] and [b]".between("[", "]")` | `a] and [b` |
| `"[a] and [b]".between_first("[", "]")` | `a` |
| `"https://laravel.com".chop_start("https://")` | `laravel.com` |
| `"Photograph.rs".chop_end(".rs")` | `Photograph` |
| `"Build something amazing!".take(5)` | `Build` |
-->
| メソッド | 結果 |
| --- | --- |
| `"app/Http/Kernel".after("/")` | `Http/Kernel` |
| `"app/Http/Kernel".after_last("/")` | `Kernel` |
| `"app/Http/Kernel".before("/")` | `app` |
| `"app/Http/Kernel".before_last("/")` | `app/Http` |
| `"[a] and [b]".between("[", "]")` | `a] and [b` |
| `"[a] and [b]".between_first("[", "]")` | `a` |
| `"https://laravel.com".chop_start("https://")` | `laravel.com` |
| `"Photograph.rs".chop_end(".rs")` | `Photograph` |
| `"Build something amazing!".take(5)` | `Build` |

<!-- When the string doesn't contain the search, these methods return the whole string. -->
文字列に検索対象が含まれていない場合、これらのメソッドは文字列全体を返します。

<a name="replacing"></a>
<!-- ### Replacing -->
### Replacing

<!--
| Method | Result |
| --- | --- |
| `"this/string".start("/")` | `/this/string` |
| `"this/string".finish("/")` | `this/string/` |
| `"the fox the dog".replace_last("the", "a")` | `the fox a dog` |
| `"Hello World".replace_start("Hello", "Laravel")` | `Laravel World` |
| `"Hello World".replace_end("World", "Laravel")` | `Hello Laravel` |
| `"Tacos are great!".swap(&[("Tacos", "Burritos"), ("great", "fantastic")])` | `Burritos are fantastic!` |
-->
| メソッド | 結果 |
| --- | --- |
| `"this/string".start("/")` | `/this/string` |
| `"this/string".finish("/")` | `this/string/` |
| `"the fox the dog".replace_last("the", "a")` | `the fox a dog` |
| `"Hello World".replace_start("Hello", "Laravel")` | `Laravel World` |
| `"Hello World".replace_end("World", "Laravel")` | `Hello Laravel` |
| `"Tacos are great!".swap(&[("Tacos", "Burritos"), ("great", "fantastic")])` | `Burritos are fantastic!` |

<!-- `start` and `finish` add the prefix or suffix only when the string doesn't already have it, so `"/this/string".start("/")` is still `/this/string`. `replace_start` and `replace_end` change the text only when the string starts or ends with the search. -->
`start` と `finish` は、文字列にその接頭辞や接尾辞がまだない場合にのみ追加するため、`"/this/string".start("/")` は `/this/string` のままです。`replace_start` と `replace_end` は、文字列が検索文字列で始まる場合、または終わる場合にのみテキストを変更します。

<!-- To replace every match, use the standard library's `replace`. To replace only the first, use `replacen(search, replace, 1)`. -->
一致する箇所をすべて置換するには、標準ライブラリの `replace` を使用します。最初の一致だけを置換するには、`replacen(search, replace, 1)` を使用します。

<a name="shortening-and-wrapping"></a>
<!-- ### Shortening and wrapping -->
### Shortening and wrapping

<!-- When you show a long post or comment in a list, you'll want a preview that fits. `limit` cuts to a number of characters and `words` cuts to a number of words: -->
長い投稿やコメントを一覧に表示する場合は、収まりのよいプレビューが必要になるでしょう。`limit` は指定した文字数で切り詰め、`words` は指定した単語数で切り詰めます:

<!--
| Method | Result |
| --- | --- |
| `"The quick brown fox".limit(9)` | `The quick...` |
| `"The quick brown fox".limit_with(9, " →")` | `The quick →` |
| `"Perfectly balanced, as all things should be.".words(3)` | `Perfectly balanced, as...` |
| `"Perfectly balanced, as all things should be.".words_with(3, " >>>")` | `Perfectly balanced, as >>>` |
| `"This is my name".excerpt("my", 3)` | `Some("...is my na...")` |
| `"The quick brown fox".word_wrap(10)` | `The quick\nbrown fox` |
| `"Hello   world".word_count()` | `2` |
-->
| メソッド | 結果 |
| --- | --- |
| `"The quick brown fox".limit(9)` | `The quick...` |
| `"The quick brown fox".limit_with(9, " →")` | `The quick →` |
| `"Perfectly balanced, as all things should be.".words(3)` | `Perfectly balanced, as...` |
| `"Perfectly balanced, as all things should be.".words_with(3, " >>>")` | `Perfectly balanced, as >>>` |
| `"This is my name".excerpt("my", 3)` | `Some("...is my na...")` |
| `"The quick brown fox".word_wrap(10)` | `The quick\nbrown fox` |
| `"Hello   world".word_count()` | `2` |

<!-- `limit` and `words` add the ending only when they cut the string, and the ending doesn't count toward the limit. `excerpt` returns the phrase with up to `radius` characters on each side, or `None` when the phrase isn't there. -->
`limit` と `words` は、文字列を切り詰める場合にのみ末尾の文字列を追加し、その末尾の文字列は制限にカウントされません。`excerpt` は、フレーズの前後それぞれに最大 `radius` 文字を含めて返し、フレーズが存在しない場合は `None` を返します。

<a name="padding-masking-and-cleaning"></a>
<!-- ### Padding, masking, and cleaning -->
### Padding, masking, and cleaning

<!--
| Method | Result |
| --- | --- |
| `"42".pad_start(5, '0')` | `00042` |
| `"James".pad_end(10, '-')` | `James-----` |
| `"James".pad_both(10, '_')` | `__James___` |
| `"taylor@example.com".mask('*', 3..)` | `tay***************` |
| `"4242424242424242".mask('*', ..12)` | `************4242` |
| `"  laravel    framework  ".squish()` | `laravel framework` |
| `"The   Laravel   Framework".deduplicate(' ')` | `The Laravel Framework` |
| `"(555) 123-4567".digits()` | `5551234567` |
-->
| メソッド | 結果 |
| --- | --- |
| `"42".pad_start(5, '0')` | `00042` |
| `"James".pad_end(10, '-')` | `James-----` |
| `"James".pad_both(10, '_')` | `__James___` |
| `"taylor@example.com".mask('*', 3..)` | `tay***************` |
| `"4242424242424242".mask('*', ..12)` | `************4242` |
| `"  laravel    framework  ".squish()` | `laravel framework` |
| `"The   Laravel   Framework".deduplicate(' ')` | `The Laravel Framework` |
| `"(555) 123-4567".digits()` | `5551234567` |

<!-- `mask` takes a range of character positions, counted from the start. To show only the last four digits of a 16-digit card number, mask `..12`. When the string is already as wide as the width you pass, the padding methods return it unchanged. -->
`mask` は、先頭から数えた文字位置の範囲を受け取ります。16 桁のカード番号の末尾 4 桁だけを表示するには、`..12` をマスクします。文字列の幅が渡した幅とすでに同じ場合、パディングメソッドは文字列を変更せずに返します。

<a name="matching"></a>
<!-- ### Matching -->
### Matching

<!-- `resembles` checks a string against a pattern in which `*` matches any characters, including none. The match is case-sensitive and must cover the whole string, which makes it useful for checking a path against a list of patterns: -->
`resembles` は文字列をパターンと照合します。パターン内の `*` は、文字がない場合も含め、任意の文字に一致します。照合では大文字と小文字が区別され、文字列全体が一致する必要があるため、パスをパターンのリストと照合するのに便利です。

```rust
"posts/1/edit".resembles("posts/*");   // true
"posts/1/edit".resembles("*/edit");    // true
"posts".resembles("posts/*");          // false
```

<!-- For a plain substring, prefix, or suffix, use the standard library's `contains`, `starts_with`, and `ends_with`. For more complex patterns, use the [`regex`](https://docs.rs/regex) crate. -->
単純な部分文字列、接頭辞、接尾辞には、標準ライブラリの `contains`、`starts_with`、`ends_with` を使用します。より複雑なパターンには、[`regex`](https://docs.rs/regex) クレートを使用します。

<a name="random-strings-and-identifiers"></a>
<!-- ## Random strings and identifiers -->
## Random strings and identifiers

<!-- When you send an invitation link or create an API token, you need a value that nobody can guess. The `laravel::str` module's functions make random strings and unique IDs from the operating system's secure random number generator: -->
招待リンクを送信したり API トークンを作成したりするときは、誰にも推測できない値が必要です。`laravel::str` モジュールの関数は、オペレーティングシステムの安全な乱数生成器を使って、ランダムな文字列と一意の ID を生成します。

```rust
use laravel::str;

let token = str::random(40);         // 40 letters and digits
let password = str::password(16);    // letters, digits, and symbols
let id = str::uuid();                // a version 4 UUID
let ordered = str::uuid7();          // a version 7 UUID, which sorts by time
let ulid = str::ulid();              // a ULID, such as 01K7XRWX0E4CMFRGZ8F5T0XFJN
```

<!-- `uuid7` and `ulid` start with the current time, so they sort by when you created them. Prefer them over `uuid` for primary keys, because new rows go at the end of the index instead of at random places in it. -->
`uuid7` と `ulid` は現在時刻で始まるため、作成した時刻順に並びます。主キーには `uuid` よりもこれらを優先してください。新しい行がインデックス内のランダムな位置ではなく、末尾に追加されるためです。

<!-- `laravel::str` re-exports the `Uuid` and `Ulid` types, and models, queries, and route parameters accept both. A model with a `Uuid` or `Ulid` key generates one for you when you create it, as [Primary keys](models.md#primary-keys) describes, so you need `uuid7` and `ulid` only for IDs outside a model's key. -->
`laravel::str` は `Uuid` 型と `Ulid` 型を再エクスポートし、モデル、クエリ、ルートパラメータはいずれも両方の型を受け入れます。[Primary keys](models.md#primary-keys) で説明されているように、`Uuid` または `Ulid` のキーを持つモデルは作成時にキーを生成するため、`uuid7` と `ulid` が必要なのはモデルのキー以外の ID に対してだけです。
