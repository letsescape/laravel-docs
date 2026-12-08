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
애플리케이션을 개발하다 보면 문자열을 저장하거나 표시하기 전에 형태를 바꾸는 일이 자주 있습니다. 게시물의 제목은 URL의 슬러그가 되고, 폼 필드의 이름은 오류 메시지의 레이블이 되며, 긴 댓글은 한 줄 미리보기가 됩니다. `Str` 트레이트는 이러한 작업을 위한 헬퍼를 모든 `&str` 및 `String`에 메서드로 추가합니다. [prelude](prelude.md)는 이 트레이트를 가져오므로 애플리케이션 어디에서나 이 메서드를 호출할 수 있습니다:

```rust
use laravel::prelude::*;

let slug = "My First Post".slug();                                       // my-first-post
let label = "first_name".headline();                                     // First Name
let table = "BlogPost".snake().plural();                                 // blog_posts
let preview = "Thanks for the detailed write-up on queues".limit(20);    // Thanks for the detai...
```

<!-- In a file without the prelude, import the trait with `use laravel::str::Str`. -->
프렐루드가 없는 파일에서는 `use laravel::str::Str`로 트레이트를 가져오세요.

<!-- Lengths, positions, and widths count characters, not bytes, so `"这是一段中文".take(2)` is `这是`. Methods that return part of the string, such as `after` and `take`, borrow it and return a `&str`, which can't outlive the original. The rest return a new `String`. -->
길이, 위치, 너비는 바이트가 아닌 문자 단위로 계산하므로 `"这是一段中文".take(2)`의 결과는 `这是`입니다. `after` 및 `take`처럼 문자열의 일부를 반환하는 메서드는 문자열을 빌려서 `&str`를 반환하며, 이는 원본보다 오래 살아 있을 수 없습니다. 나머지 메서드는 새로운 `String`를 반환합니다.

<a name="available-methods"></a>
<!-- ## Available methods -->
## Available methods

<!-- The tables below list every method the `Str` trait adds, grouped by what you'd use it for. The trait's Rustdoc describes each one in full. -->
아래 표에는 `Str` 트레이트가 추가하는 모든 메서드가 용도별로 나열되어 있습니다. 각 메서드에 대한 자세한 설명은 이 트레이트의 Rustdoc에 있습니다.

<a name="case"></a>
<!-- ### Case -->
### Case

<!-- Case conversions move a name from one convention to another, such as a struct's name to a table name, or a column to a heading: -->
케이스 변환은 구조체 이름을 테이블 이름으로 바꾸거나 열을 제목으로 바꾸는 것처럼 이름을 한 명명 규칙에서 다른 명명 규칙으로 변환합니다:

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
| 메서드 | 결과 |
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
슬러그는 악센트가 있는 문자를 유지하므로 `"Café".slug()`는 `café`가 됩니다. 악센트도 제거하려면 먼저 `ascii`를 호출하세요.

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
| 메서드 | 결과 |
| --- | --- |
| `"photo".plural()` | `photos` |
| `"category".plural()` | `categories` |
| `"child".plural()` | `children` |
| `"BlogPost".plural()` | `BlogPosts` |
| `"blog_posts".singular()` | `blog_post` |
| `"people".singular()` | `person` |

<!-- `plural` and `singular` use English rules. In a name such as `BlogPost`, they change the last word and keep its case. -->
`plural` 및 `singular`은 영어 규칙을 사용합니다. `BlogPost`와 같은 이름에서는 마지막 단어를 변경하고 해당 단어의 대소문자를 유지합니다.

<a name="substrings"></a>
<!-- ### Substrings -->
### Substrings

<!-- These methods cut a string at a search string, a prefix, a suffix, or a number of characters: -->
이 메서드들은 검색 문자열, 접두사, 접미사 또는 문자 수를 기준으로 문자열을 자릅니다:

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
| 메서드 | 결과 |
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
문자열에 검색 대상이 포함되어 있지 않으면 이 메서드들은 전체 문자열을 반환합니다.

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
| 메서드 | 결과 |
| --- | --- |
| `"this/string".start("/")` | `/this/string` |
| `"this/string".finish("/")` | `this/string/` |
| `"the fox the dog".replace_last("the", "a")` | `the fox a dog` |
| `"Hello World".replace_start("Hello", "Laravel")` | `Laravel World` |
| `"Hello World".replace_end("World", "Laravel")` | `Hello Laravel` |
| `"Tacos are great!".swap(&[("Tacos", "Burritos"), ("great", "fantastic")])` | `Burritos are fantastic!` |

<!-- `start` and `finish` add the prefix or suffix only when the string doesn't already have it, so `"/this/string".start("/")` is still `/this/string`. `replace_start` and `replace_end` change the text only when the string starts or ends with the search. -->
`start` 및 `finish`은 문자열에 해당 접두사나 접미사가 아직 없는 경우에만 이를 추가하므로, `"/this/string".start("/")`는 그대로 `/this/string`입니다. `replace_start` 및 `replace_end`는 문자열이 검색 문자열로 시작하거나 끝나는 경우에만 텍스트를 변경합니다.

<!-- To replace every match, use the standard library's `replace`. To replace only the first, use `replacen(search, replace, 1)`. -->
일치하는 모든 항목을 바꾸려면 표준 라이브러리의 `replace`을 사용하세요. 첫 번째 항목만 바꾸려면 `replacen(search, replace, 1)`을 사용하세요.

<a name="shortening-and-wrapping"></a>
<!-- ### Shortening and wrapping -->
### Shortening and wrapping

<!-- When you show a long post or comment in a list, you'll want a preview that fits. `limit` cuts to a number of characters and `words` cuts to a number of words: -->
목록에 긴 게시물이나 댓글을 표시할 때는 적절한 길이의 미리보기가 필요합니다. `limit`은 지정한 문자 수에 맞춰 자르고, `words`은 지정한 단어 수에 맞춰 자릅니다:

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
| 메서드 | 결과 |
| --- | --- |
| `"The quick brown fox".limit(9)` | `The quick...` |
| `"The quick brown fox".limit_with(9, " →")` | `The quick →` |
| `"Perfectly balanced, as all things should be.".words(3)` | `Perfectly balanced, as...` |
| `"Perfectly balanced, as all things should be.".words_with(3, " >>>")` | `Perfectly balanced, as >>>` |
| `"This is my name".excerpt("my", 3)` | `Some("...is my na...")` |
| `"The quick brown fox".word_wrap(10)` | `The quick\nbrown fox` |
| `"Hello   world".word_count()` | `2` |

<!-- `limit` and `words` add the ending only when they cut the string, and the ending doesn't count toward the limit. `excerpt` returns the phrase with up to `radius` characters on each side, or `None` when the phrase isn't there. -->
`limit`와 `words`는 문자열을 자를 때만 끝부분을 추가하며, 끝부분은 제한 길이에 포함되지 않습니다. `excerpt`는 구문의 양쪽에 각각 최대 `radius`개의 문자를 포함하여 반환하며, 구문이 없으면 `None`를 반환합니다.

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
| 메서드 | 결과 |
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
`mask`는 시작부터 세는 문자 위치의 범위를 받습니다. 16자리 카드 번호의 마지막 네 자리만 표시하려면 `..12`를 마스킹하세요. 문자열의 너비가 이미 전달한 너비와 같으면 패딩 메서드는 문자열을 변경하지 않고 반환합니다.

<a name="matching"></a>
<!-- ### Matching -->
### Matching

<!-- `resembles` checks a string against a pattern in which `*` matches any characters, including none. The match is case-sensitive and must cover the whole string, which makes it useful for checking a path against a list of patterns: -->
`resembles`는 `*`가 문자가 없는 경우를 포함하여 어떤 문자와도 일치하는 패턴을 기준으로 문자열을 검사합니다. 일치는 대소문자를 구분하며 문자열 전체를 포함해야 하므로, 패턴 목록에 대해 경로를 검사할 때 유용합니다:

```rust
"posts/1/edit".resembles("posts/*");   // true
"posts/1/edit".resembles("*/edit");    // true
"posts".resembles("posts/*");          // false
```

<!-- For a plain substring, prefix, or suffix, use the standard library's `contains`, `starts_with`, and `ends_with`. For more complex patterns, use the [`regex`](https://docs.rs/regex) crate. -->
단순한 부분 문자열, 접두사 또는 접미사에는 표준 라이브러리의 `contains`, `starts_with`, `ends_with`를 사용하세요. 더 복잡한 패턴에는 [`regex`](https://docs.rs/regex) 크레이트를 사용하세요.

<a name="random-strings-and-identifiers"></a>
<!-- ## Random strings and identifiers -->
## Random strings and identifiers

<!-- When you send an invitation link or create an API token, you need a value that nobody can guess. The `laravel::str` module's functions make random strings and unique IDs from the operating system's secure random number generator: -->
초대 링크를 보내거나 API 토큰을 만들 때는 아무도 추측할 수 없는 값이 필요합니다. `laravel::str` 모듈의 함수는 운영 체제의 안전한 난수 생성기를 사용하여 무작위 문자열과 고유 ID를 만듭니다:

```rust
use laravel::str;

let token = str::random(40);         // 40 letters and digits
let password = str::password(16);    // letters, digits, and symbols
let id = str::uuid();                // a version 4 UUID
let ordered = str::uuid7();          // a version 7 UUID, which sorts by time
let ulid = str::ulid();              // a ULID, such as 01K7XRWX0E4CMFRGZ8F5T0XFJN
```

<!-- `uuid7` and `ulid` start with the current time, so they sort by when you created them. Prefer them over `uuid` for primary keys, because new rows go at the end of the index instead of at random places in it. -->
`uuid7`와 `ulid`는 현재 시간으로 시작하므로 생성한 시간순으로 정렬됩니다. 새 행이 인덱스 내의 임의 위치가 아닌 끝에 추가되므로, 기본 키에는 `uuid`보다 이들을 사용하는 것이 좋습니다.

<!-- `laravel::str` re-exports the `Uuid` and `Ulid` types, and models, queries, and route parameters accept both. A model with a `Uuid` or `Ulid` key generates one for you when you create it, as [Primary keys](models.md#primary-keys) describes, so you need `uuid7` and `ulid` only for IDs outside a model's key. -->
`laravel::str`는 `Uuid` 및 `Ulid` 타입을 다시 내보내며, 모델, 쿼리, 라우트 매개변수는 두 타입을 모두 받습니다. [Primary keys](models.md#primary-keys)에서 설명하는 것처럼, `Uuid` 또는 `Ulid` 키가 있는 모델은 생성 시 해당 키를 자동으로 생성하므로, 모델의 키 이외의 ID에만 `uuid7`와 `ulid`가 필요합니다.
