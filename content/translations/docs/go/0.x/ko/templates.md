<!-- # Templates -->
# Templates

- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Missing data](#missing-data)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Literal braces](#literal-braces)
    - [Comments](#comments)
- [Expressions](#expressions)
    - [Values, fields, and items](#values-fields-and-items)
    - [Operators](#operators)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Checking values](#checking-values)
    - [Loops](#loops)
    - [The loop index](#the-loop-index)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Including views](#including-views)
- [Components](#components)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Head metadata](#head-metadata)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Users and abilities](#users-and-abilities)
    - [Feature flags](#feature-flags)
    - [Session data](#session-data)
- [Formatting values](#formatting-values)
    - [Working with lists](#working-with-lists)
    - [Functions of your own](#functions-of-your-own)
- [Whitespace control](#whitespace-control)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most pages need more than fixed HTML. For example, an orders page lists the logged-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are written with Go's [`html/template`](https://pkg.go.dev/html/template) package, which gives you conditions, loops, layouts, and components, and escapes every value for the place it appears. Laravel adds functions for the work most pages share, such as linking to routes, protecting forms, and loading assets. -->
대부분의 페이지에는 고정된 HTML 이상의 기능이 필요합니다. 예를 들어 주문 페이지는 로그인한 사용자의 주문을 나열하고, 회원 가입 폼은 마지막 제출의 오류를 표시하며, 모든 페이지는 같은 헤더와 푸터를 공유합니다. Laravel의 [views](views.md)는 Go의 [`html/template`](https://pkg.go.dev/html/template) 패키지로 작성합니다. 이 패키지는 조건문, 반복문, 레이아웃, 컴포넌트를 제공하고 각 값이 나타나는 위치에 맞게 이스케이프합니다. Laravel은 라우트 연결, 폼 보호, 에셋 로드처럼 대부분의 페이지가 공유하는 작업을 위한 함수를 추가합니다.

<!--
> [!NOTE]
> To learn where view files live and how handlers pass data to them, check out the [views guide](views.md). For the full template language reference, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares.
-->
> [!NOTE]
> 뷰 파일의 위치와 핸들러가 뷰에 데이터를 전달하는 방법을 알아보려면 [views guide](views.md)를 참고하세요. 템플릿 언어의 전체 참조 문서는 [`text/template`](https://pkg.go.dev/text/template) 패키지의 문서를 참고하세요. `html/template`도 이 패키지와 같은 문법을 사용합니다.

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display data passed to a view, wrap it in double curly braces. A view receives one value from its handler, which the view calls `.`, and `.Title` reads that value's `Title` field. For example, if a handler returns `web.View("posts.show", post)`, your template may display the post like this: -->
뷰에 전달한 데이터를 표시하려면 이중 중괄호로 감싸세요. 뷰는 핸들러에서 값 하나를 받아 `.`으로 부르며, `.Title`은 해당 값의 `Title` 필드를 읽습니다. 예를 들어 핸들러가 `web.View("posts.show", post)`를 반환하면 템플릿에서 다음과 같이 게시물을 표시할 수 있습니다.

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

<!-- Any [expression](#expressions) works inside the braces, including a value passed to a [formatting function](#formatting-values): -->
[formatting function](#formatting-values)에 전달한 값을 포함하여 어떤 [expression](#expressions)이든 중괄호 안에서 사용할 수 있습니다.

```html
Hello, {{.User.Name | upper}}. You have {{len .Orders}} orders.
```

<!-- You may also display values inside HTML attributes, like an image's URL or its alt text. Quote the attribute's value as you would in plain HTML: -->
이미지의 URL이나 대체 텍스트처럼 HTML 속성 안에도 값을 표시할 수 있습니다. 일반 HTML에서처럼 속성값을 따옴표로 감싸세요:

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<!-- Every view may also read your application's name, URL, and other settings with `config` (for example, `{{config.App.Name}}`). -->
모든 뷰에서 `config`를 사용하여 애플리케이션의 이름, URL 및 기타 설정을 읽을 수도 있습니다(예: `{{config.App.Name}}`).

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value is escaped for the place it appears, so user input that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. Booleans display as `true` or `false`: `aria-expanded="{{.Open}}"`. -->
모든 값은 표시되는 위치에 맞게 이스케이프되므로, `<script>` 태그가 포함된 사용자 입력은 텍스트로 표시되며 절대 실행되지 않습니다. 사용자가 입력한 `javascript:` 링크는 어디로도 이동하지 않는 `#ZgotmplZ`로 렌더링되며, `style` 속성의 값으로는 사용자가 선택한 배경 이미지를 추가할 수 없습니다. 불리언은 `true` 또는 `false`로 표시됩니다: `aria-expanded="{{.Open}}"`.

<!-- A slice displays in Go's own format (like `[go web]`). To show a list as readable text, join its items with `join`: `{{.Tags | join ", "}}`. -->
슬라이스는 Go 고유의 형식으로 표시됩니다(예: `[go web]`). 목록을 읽기 쉬운 텍스트로 표시하려면 `join`으로 항목을 연결하세요: `{{.Tags | join ", "}}`.

<!-- To display HTML that you trust as it is (for example, the output of your own Markdown renderer), pass it from your handler as a `template.HTML`. To learn more, check out the views guide's section on [passing markup](views.md#passing-markup). -->
신뢰할 수 있는 HTML을 그대로 표시하려면(예: 자체 Markdown 렌더러의 출력), 핸들러에서 `template.HTML`로 전달하세요. 자세한 내용은 뷰 가이드의 [passing markup](views.md#passing-markup) 섹션을 참고하세요.

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- A view fails to render when it reads a field that its data doesn't have (like a misspelled `{{.Titel}}`). It also fails when it reads a field through a nil pointer (for example, `{{.User.Name}}` on a page for a guest whose `User` is nil). To show something only when a value is there, use `with`. It skips its body when the value is empty or nil, and inside the body, `.` is the value: -->
뷰가 데이터에 없는 필드를 읽으면 렌더링에 실패합니다(예: 철자가 틀린 `{{.Titel}}`). nil 포인터를 통해 필드를 읽을 때도 실패합니다(예: `User`이 nil인 게스트용 페이지에서 `{{.User.Name}}`을 읽는 경우). 값이 있을 때만 무언가를 표시하려면 `with`를 사용하세요. 값이 비어 있거나 nil이면 본문을 건너뛰며, 본문 안에서 `.`은 해당 값입니다:

```html
{{with .User}}
    Hello, {{.Name}}
{{else}}
    Hello, guest
{{end}}
```

<!-- A map is more forgiving, and a key it doesn't have renders nothing. A nil pointer that you display on its own renders as `<nil>`, so give a nullable column a fallback with `default`: -->
맵은 더 관대하여 없는 키는 아무것도 렌더링하지 않습니다. nil 포인터 자체를 표시하면 `<nil>`로 렌더링되므로, NULL을 허용하는 컬럼에는 `default`로 대체 값을 지정하세요.

```html
<p>{{.Bio | default "No bio yet."}}</p>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, like the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted: -->
때로는 페이지의 스크립트에 차트의 데이터 포인트처럼 핸들러의 데이터가 필요합니다. `<script>` 요소 안에서는 값이 JavaScript 값으로 작성되므로, 슬라이스는 배열이 되고 문자열은 따옴표로 감싸집니다:

```html
<script>
    const points = {{.Points}};
</script>
```

<!-- For an attribute that holds JavaScript (like Alpine's `x-data`), encode the value as JSON with `json`. Always quote the attribute: -->
JavaScript를 담는 속성(예: Alpine의 `x-data`)에서는 `json`을 사용해 값을 JSON으로 인코딩하세요. 속성값은 항상 따옴표로 감싸세요:

```html
<div x-data="{{json .Chart}}"></div>
```

<!--
> [!WARNING]
> Don't use `json` inside a `<script>` element. The view already writes values there as JavaScript, so `json`'s output would arrive as a quoted string rather than an object.
-->
> [!WARNING]
> `<script>` 요소 안에서는 `json`을 사용하지 마세요. 뷰가 이미 그 안에 값을 JavaScript로 출력하므로, `json`의 출력은 객체가 아니라 따옴표로 감싼 문자열로 전달됩니다.

<a name="literal-braces"></a>
<!-- ### Literal braces -->
### Literal braces

<!-- Some frontend libraries, such as Vue, also use `{{ ... }}` in markup. To write those braces into the page rather than have the view read them, output them as a string. A string in backticks keeps everything inside it as it is, so you may write longer markup in it without escaping each brace: -->
Vue 같은 일부 프런트엔드 라이브러리도 마크업에서 `{{ ... }}`를 사용합니다. 뷰가 이 중괄호를 해석하지 않고 페이지에 쓰게 하려면 문자열로 출력하세요. 백틱으로 감싼 문자열은 내부의 모든 내용을 그대로 유지하므로, 각 중괄호를 이스케이프하지 않고 긴 마크업을 작성할 수 있습니다.

```html
<div id="app">{{`{{ message }} from {{ sender }}`}}</div>
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- `html/template` removes every HTML comment from a view, so `<!-- ... --&gt;` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead: -->
`html/template`은 뷰에서 모든 HTML 주석을 제거하므로 `<!-- ... -->`는 브라우저에 전달되지 않습니다. 다음에 뷰를 수정할 사람에게 메모를 남기려면 템플릿 주석을 작성하세요.

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

<!-- If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function. -->
메일 뷰에 Outlook 조건부 주석이 필요하면 [`mso`](mail.md#outlook) 함수로 작성하세요.

<a name="expressions"></a>
<!-- ## Expressions -->
## Expressions

<a name="values-fields-and-items"></a>
<!-- ### Values, fields, and items -->
### Values, fields, and items

<!-- Strings use double quotes, or backticks for a raw string that keeps backslashes as they are. Numbers and the booleans `true` and `false` are written as in Go. Templates have no syntax for lists and maps, so build them with `list` and `dict`: -->
문자열은 큰따옴표를 사용하며, 역슬래시를 그대로 유지하는 원시 문자열에는 백틱을 사용합니다. 숫자와 불리언 `true`, `false`는 Go와 같이 작성합니다. 템플릿에는 목록과 맵 문법이 없으므로 `list`와 `dict`로 만드세요.

```html
{{"Hello"}} {{`C:\Reports`}} {{42}} {{3.14}} {{true}}

{{$zones := list "UTC" "America/Chicago"}}
{{$sizes := dict "small" 12 "large" 18}}
```

<!-- Read a field, or a map's key, with a dot. When a key isn't a valid name (like `first-name`), or when you want a list's item by its position, use `index`. Positions start at 0, and `last` returns a list's last item. `slice` takes part of a list, and `len` counts its items: -->
필드나 맵의 키를 읽으려면 점을 사용하세요. 키가 유효한 이름이 아니거나(예: `first-name`), 리스트의 항목을 위치로 가져오려면 `index`를 사용하세요. 위치는 0부터 시작하며, `last`는 리스트의 마지막 항목을 반환합니다. `slice`는 리스트의 일부를 가져오고, `len`는 항목 수를 셉니다:

```html
{{.User.Name}}
{{.Settings.theme}}
{{index .Settings "first-name"}}
{{(index .Orders 0).Number}}
{{(last .Orders).Number}}
{{slice .Items 1 3 | join ", "}}
{{len .Orders}}
```

<!-- A field may also be a method. A method without arguments reads like a field, and a method with arguments takes them after its name, separated by spaces, as in `{{.CreatedAt.Format "January 2, 2006"}}`. If a method returns a value and an error, the render fails when the error isn't nil. -->
필드는 메서드일 수도 있습니다. 인수가 없는 메서드는 필드처럼 읽고, 인수가 있는 메서드는 `{{.CreatedAt.Format "January 2, 2006"}}`처럼 이름 뒤에 공백으로 구분한 인수를 받습니다. 메서드가 값과 오류를 반환하면, 오류가 nil이 아닐 때 렌더링이 실패합니다.

<a name="operators"></a>
<!-- ### Operators -->
### Operators

<!-- Templates have no operators like `==` or `+`. Comparisons and logic are functions, and like every function, they take their arguments after their name: -->
템플릿에는 `==`나 `+` 같은 연산자가 없습니다. 비교와 논리는 함수이며, 모든 함수와 마찬가지로 이름 뒤에 인수를 받습니다:

<!--
| Functions | Meaning |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | Comparison: `eq .Status "paid"`. `eq` also takes several values, and passes when the first matches any of the others: `eq .Status "paid" "refunded"`. |
| `and` `or` `not` | Boolean logic. `and` stops at the first empty value, so `and .User .User.Verified` is safe for a guest. |
| `print`, `printf` | Joins values into text: `print "Order #" .ID`, or formats them as `fmt.Sprintf` does: `printf "%.2f" .Average`. |
| `x \| function` | A pipeline, which passes `x` as the function's last argument: `.Name \| upper`. |
| `(...)` | Groups a call inside another call: `len (index .Orders 0).Items`. |
-->
| 함수 | 의미 |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | 비교: `eq .Status "paid"`. `eq`도 여러 값을 받으며, 첫 번째 값이 나머지 값 중 하나와 일치하면 참을 반환합니다: `eq .Status "paid" "refunded"`. |
| `and` `or` `not` | 불리언 논리. `and`은 첫 번째 빈 값에서 멈추므로 게스트에게도 `and .User .User.Verified`는 안전합니다. |
| `print`, `printf` | 값들을 텍스트로 연결합니다: `print "Order #" .ID`. 또는 `fmt.Sprintf`처럼 형식을 지정합니다: `printf "%.2f" .Average`. |
| `x \| function` | `x`을 함수의 마지막 인수로 전달하는 파이프라인: `.Name \| upper`. |
| `(...)` | 다른 호출 안에서 호출을 그룹화합니다: `len (index .Orders 0).Items`. |

<!-- Comparing values of different types (for example, the number `1` with the text `"1"`) fails the render with "incompatible types for comparison". Templates have no arithmetic, so add up values with `sum` from the [list functions](#working-with-lists), or work them out in your handler. For an inline choice between two values, write a short `if`: `{{if .Active}}Active{{else}}Inactive{{end}}`. -->
서로 다른 타입의 값(예: 숫자 `1`과 텍스트 `"1"`)을 비교하면 "incompatible types for comparison" 오류와 함께 렌더링이 실패합니다. 템플릿에는 산술 연산이 없으므로 [list functions](#working-with-lists)의 `sum`로 값을 더하거나 핸들러에서 계산하세요. 인라인으로 두 값 중 하나를 선택하려면 짧은 `if`를 작성하세요: `{{if .Active}}Active{{else}}Inactive{{end}}`.

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Most pages show something different depending on their data, like a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render: -->
대부분의 페이지는 아직 주문한 적이 없는 고객에게 메시지를 보여 주는 것처럼 데이터에 따라 다른 내용을 표시합니다. `if`, `else if`, `else`를 사용해 렌더링할 내용을 선택하세요:

```html
{{if eq (len .Orders) 1}}
    <p>You have one order.</p>
{{else if .Orders}}
    <p>You have {{len .Orders}} orders.</p>
{{else}}
    <p>You haven't ordered anything yet.</p>
{{end}}
```

<!-- Use `not` to negate a condition: `{{if not .User.Verified}}`. -->
조건을 부정하려면 `not`를 사용하세요: `{{if not .User.Verified}}`.

<!-- To render something only in one environment (for example, an analytics script in production), compare the application's [environment](configuration.md#determining-the-current-environment) from `config`: -->
특정 환경에서만 무언가를 렌더링하려면(예: 프로덕션 환경의 분석 스크립트), `config`에서 가져온 애플리케이션의 [environment](configuration.md#determining-the-current-environment)를 비교하세요:

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="checking-values"></a>
<!-- ### Checking values -->
### Checking values

<!-- A condition passes when its value isn't empty, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Coupon}}` checks whether a `*Coupon` was set. These values count as empty: -->
조건은 값이 비어 있지 않으면 참이므로, `{{if .Orders}}`는 주문이 있는지 확인하고 `{{if .Coupon}}`은 `*Coupon`이 설정되었는지 확인합니다. 다음 값은 비어 있는 것으로 간주합니다.

<!--
| Value | Empty when it's |
| --- | --- |
| A boolean | `false`. |
| A number | `0`. |
| A string | `""`. |
| A slice or map | Without items, or nil. |
| A pointer or interface | nil. |
-->
| 값 | 비어 있는 것으로 간주되는 경우 |
| --- | --- |
| 불리언 | `false`. |
| 숫자 | `0`. |
| 문자열 | `""`. |
| 슬라이스 또는 맵 | 항목이 없거나 nil일 때. |
| 포인터 또는 인터페이스 | nil일 때. |

<!-- A struct is never empty, not even a zero `time.Time`. To check whether a time is set, call its `IsZero` method (`{{if not .ShippedAt.IsZero}}`), or store a nullable column as a `*time.Time`, which is nil when the column is `NULL`. -->
구조체는 절대 비어 있지 않으며, 제로 값인 `time.Time`도 마찬가지입니다. 시간이 설정되어 있는지 확인하려면 해당 값의 `IsZero` 메서드를 호출하거나(`{{if not .ShippedAt.IsZero}}`), null을 허용하는 컬럼을 `*time.Time`로 저장하세요. 이 값은 컬럼이 `NULL`일 때 nil입니다.

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the item, as in `$user`, and add an `else` that renders when there's nothing to loop over: -->
목록을 렌더링하려면 `range`로 슬라이스, 맵 또는 숫자를 반복하세요. 반복문 안에서 `.`은 현재 항목이고, `$`는 계속 뷰의 데이터입니다. `$user`처럼 항목에 이름을 지정하고, 반복할 항목이 없을 때 렌더링하는 `else`를 추가할 수 있습니다.

```html
<ul>
    {{range $user := .Users}}
        <li>{{$user.Name}} of {{$.Team.Name}}</li>
    {{else}}
        <li>No users yet.</li>
    {{end}}
</ul>
```

<!-- To loop over a map's keys and values together, name both. A map loops in the order of its keys, so the list comes out the same on every render: -->
맵의 키와 값을 함께 반복하려면 둘 다 이름을 지정하세요. 맵은 키 순서대로 반복하므로 렌더링할 때마다 같은 목록이 나옵니다.

```html
{{range $name, $score := .Scores}}
    {{$name}}: {{$score}}
{{end}}
```

<!-- You may skip an item with `{{continue}}`, or stop the loop early with `{{break}}`: -->
`{{continue}}`로 항목을 건너뛰거나 `{{break}}`로 반복문을 일찍 종료할 수 있습니다.

```html
{{range .Users}}
    {{if not .Active}}{{continue}}{{end}}
    {{if gt .Rank 10}}{{break}}{{end}}

    <li>{{.Name}}</li>
{{end}}
```

<a name="the-loop-index"></a>
<!-- ### The loop index -->
### The loop index

<!-- When you name two variables for a slice, the first is the item's index, starting at 0. The index is empty only for the first item, so `{{if $i}}` writes a separator before every item except the first: -->
슬라이스에 변수 두 개를 지정하면 첫 번째 변수는 0부터 시작하는 항목 인덱스입니다. 첫 항목의 인덱스만 빈 값으로 취급되므로, `{{if $i}}`는 첫 항목을 제외한 모든 항목 앞에 구분자를 씁니다.

```html
{{range $i, $tag := .Tags}}{{if $i}}, {{end}}{{$tag}}{{end}}
```

<!-- To mark the first item, compare its index with `0`: `<li class="{{if eq $i 0}}first{{end}}">`. -->
첫 번째 항목을 표시하려면 인덱스를 `0`과 비교하세요: `<li class="{{if eq $i 0}}first{{end}}">`.

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- When you use a value more than once, like an order total, assign it to a variable with `:=`: -->
주문 총액처럼 값을 두 번 이상 사용할 때는 `:=`를 사용하여 변수에 할당하세요:

```html
{{$total := sum "Total" .Orders}}
<p>Total: {{$total}}</p>
```

<!-- To change a variable later, assign it with `=`. A variable you change inside a loop keeps its new value on the next item and after the loop, so a loop may remember the previous item. For example, this list of orders, sorted by status, shows a heading each time the status changes: -->
나중에 변수를 변경하려면 `=`로 할당하세요. 반복문 안에서 변경한 변수는 다음 항목과 반복문 이후에도 새 값을 유지하므로 이전 항목을 기억할 수 있습니다. 예를 들어 다음 주문 목록은 상태순으로 정렬되어 있으며 상태가 바뀔 때마다 제목을 표시합니다.

```html
{{$status := ""}}
{{range .Orders}}
    {{if ne .Status $status}}
        <h2>{{title .Status}}</h2>
        {{$status = .Status}}
    {{end}}

    <p>#{{.Number}}</p>
{{end}}
```

<!-- `with` sets `.` to one value for its body instead, and skips the body when that value is empty: -->
`with`는 대신 본문에서 `.`을 하나의 값으로 설정하며, 값이 비어 있으면 본문을 건너뜁니다.

```html
{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

<!-- For more than a little logic, write a [function of your own](#functions-of-your-own), or work the value out in the handler and pass it in. -->
로직이 조금만 복잡해져도 [function of your own](#functions-of-your-own)을 작성하거나 핸들러에서 값을 계산하여 전달하세요.

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages in an application share the same outer structure, such as a header, a navigation bar, and a footer. Define that shared structure once in a layout, and mark each place a page fills with a `block`. The markup inside a block is its default content: -->
애플리케이션의 대부분 페이지는 헤더, 내비게이션 바, 푸터 같은 외부 구조를 공유합니다. 이 공통 구조를 레이아웃에 한 번 정의하고, 페이지가 채울 각 위치를 `block`으로 표시하세요. 블록 안의 마크업은 기본 내용입니다.

```html
<!-- resources/views/layout.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        {{head}}
        {{vite "resources/css/app.css"}}
    </head>
    <body>
        {{block "sidebar" .}}
            <nav><a href="/users">Users</a></nav>
        {{end}}

        <main>
            {{block "content" .}}{{end}}
        </main>
    </body>
</html>
```

<!-- Each page then renders the layout with `template`, and fills the blocks it needs with `define`: -->
그다음 각 페이지는 `template`으로 레이아웃을 렌더링하고 `define`으로 필요한 블록을 채웁니다.

```html
<!-- resources/views/users/index.html -->

{{template "layout" .}}

{{define "content"}}
<ul>
    {{range .Users}}
        <li>{{.Name}}</li>
    {{end}}
</ul>
{{end}}
```

<!-- Any block a page doesn't define keeps the layout's default content (like the sidebar above). Laravel parses each view together with the files it includes, so the `content` that `users.index` defines never shows up in another page. To replace the sidebar on one page, define that block too: -->
페이지에서 정의하지 않은 블록은 레이아웃의 기본 콘텐츠를 유지합니다(위의 사이드바처럼). Laravel은 각 뷰를 해당 뷰가 포함하는 파일과 함께 파싱하므로, `users.index`에서 정의한 `content`는 다른 페이지에 나타나지 않습니다. 특정 페이지의 사이드바를 교체하려면 해당 블록도 정의하세요:

```html
{{define "sidebar"}}<p>Filter users by role.</p>{{end}}
```

<!-- A page's block replaces the layout's default content entirely. To keep the default navigation and add to it, move the navigation into a view of its own and [include it](#including-views) from both the layout and the page. -->
페이지의 블록은 레이아웃의 기본 콘텐츠를 완전히 대체합니다. 기본 내비게이션을 유지하면서 내용을 추가하려면 내비게이션을 별도의 뷰로 옮기고 레이아웃과 페이지 양쪽에서 [include it](#including-views).

<!-- `head` renders the page's `<title>` through your application's title template (for example, `Users · Laravel`), along with the description and social tags that the page's [head metadata](head.md) sets. A page may also set its own title by passing one to `head`: `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own: -->
`head`는 애플리케이션의 제목 템플릿(예: `Users · Laravel`)을 통해 페이지의 `<title>`를 렌더링하며, 페이지의 [head metadata](head.md)에서 설정한 설명 및 소셜 태그도 함께 렌더링합니다. 페이지는 `head`에 제목을 전달하여 자체 제목을 설정할 수도 있습니다: `{{head "Users"}}`. `head`는 호출된 위치에 태그를 출력하므로, 페이지의 `content` 블록 안에서 호출하면 태그가 `<body>` 안에 들어갑니다. 페이지에서 제목을 설정할 수 있도록 하려면 레이아웃의 `head` 호출을 별도의 블록으로 감싸세요:

```html
{{block "head" .}}{{head}}{{end}}
```

<!-- Then a page defines the `head` block, and may build the title from its data: -->
그다음 페이지가 `head` 블록을 정의하고 데이터로 제목을 만들 수 있습니다.

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

<!-- A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. Any block may also be rendered on its own as a [fragment](views.md#rendering-fragments), like a form that htmx swaps in place. -->
레이아웃은 다른 레이아웃을 확장할 수 있습니다. 예를 들어, `resources/views/admin/layout.html`는 `layout`를 렌더링하고 `content`를 관리자 메뉴 뒤에 `{{block "admin" .}}{{end}}`가 오는 형태로 정의할 수 있습니다. 그러면 각 관리자 페이지는 `admin.layout`를 렌더링하고 `admin` 블록을 채웁니다. htmx가 제자리에서 교체하는 폼처럼, 어떤 블록이든 [fragment](views.md#rendering-fragments)로 단독 렌더링할 수도 있습니다.

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- Some markup repeats within a page, like a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs: -->
목록의 각 게시물에 대한 카드처럼, 일부 마크업은 페이지 내에서 반복됩니다. 한 뷰를 다른 뷰에 포함하려면 `template`로 뷰 이름을 지정하고 필요한 데이터를 전달하세요:

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

<!-- `template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs: -->
`template`은 값 하나를 전달합니다. 여러 값을 전달하려면 이름과 값을 쌍으로 받는 `dict`로 맵을 만드세요.

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<!-- `template` takes the view's name as written in the view, not a value from your data. To choose a view at run time (for example, a dedicated page for certain plans), choose the name in your handler. To learn how, check out the views guide's section on [determining if a view exists](views.md#determining-if-a-view-exists). -->
`template`는 데이터의 값이 아니라 뷰에 작성된 뷰 이름을 받습니다. 런타임에 뷰를 선택하려면(예: 특정 요금제 전용 페이지) 핸들러에서 이름을 선택하세요. 방법을 알아보려면 뷰 가이드의 [determining if a view exists](views.md#determining-if-a-view-exists) 섹션을 확인하세요.

<a name="components"></a>
<!-- ## Components -->
## Components

<!-- Most applications repeat small pieces of markup, like buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup (for example, a card around its content) takes that markup as one of its values: -->
대부분의 애플리케이션은 버튼이나 카드 같은 작은 마크업 조각을 여러 페이지에서 반복해서 사용합니다. 각 조각을 `resources/views/components`에 뷰로 한 번 작성하고, 필요한 곳마다 포함하세요. 다른 마크업을 감싸는 컴포넌트(예: 콘텐츠를 감싸는 카드)는 해당 마크업을 값 중 하나로 받습니다:

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

<!-- A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example: -->
뷰는 `template` 호출 안에 카드 내용을 작성할 수 없습니다. 대신 페이지에서 각 카드 내용을 별도 블록으로 작성하고, `render`가 블록을 카드에 표시할 HTML로 변환합니다. 블록은 `render`에 전달한 데이터를 읽으며, 이 예제에서는 페이지 자체 데이터입니다.

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

<!-- `render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again. -->
`render`는 블록을 렌더링하면서 블록의 값을 이스케이프하므로, 카드는 `render`가 반환한 HTML을 다시 이스케이프하지 않고 표시합니다.

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- Reusable components often need to accept extra HTML attributes, like a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default: -->
재사용 가능한 컴포넌트는 클래스나 `data-` 속성 같은 추가 HTML 속성을 받아야 하는 경우가 많습니다. 속성을 맵으로 받고, 컴포넌트의 기본값을 추가하는 `merge`를 사용하여 컴포넌트의 요소에 속성을 작성하세요. 페이지에서 전달하는 `class` 또는 `style`는 기본값에 추가되고, 페이지에서 전달하는 다른 속성은 기본값을 대체합니다:

```html
<!-- resources/views/components/button.html -->

<button {{merge .Attrs (dict "type" "button" "class" "btn")}}>{{.Label}}</button>
```

```html
{{template "components.button" (dict
    "Label" "Ship order"
    "Attrs" (dict "type" "submit" "class" "mr-2" "data-order" .ID "disabled" (not .CanShip))
)}}
```

```html
<button class="btn mr-2" data-order="42" disabled type="submit">Ship order</button>
```

<!-- Boolean attributes like `disabled` render without a value when `true` and are omitted when `false`. -->
`disabled` 같은 불리언 속성은 `true`일 때 값 없이 렌더링되고, `false`일 때 생략됩니다.

<!-- `merge` escapes every attribute value using Go's `html/template` rules for that attribute. If you need to pass a trusted URL, script, or style through `merge`, wrap it in `template.URL`, `template.JS`, or `template.CSS` in your handler: -->
`merge`는 각 속성에 대한 Go의 `html/template` 규칙을 사용하여 모든 속성 값을 이스케이프합니다. 신뢰할 수 있는 URL, 스크립트 또는 스타일을 `merge`를 통해 전달해야 한다면, 핸들러에서 `template.URL`, `template.JS` 또는 `template.CSS`로 감싸세요:

```go
return web.View("orders.show", map[string]any{
	"PhoneURL": template.URL("tel:+15550100"),
})
```

```html
{{template "components.link" (dict "Label" "Call support" "Attrs" (dict "href" .PhoneURL))}}
```

<a name="laravels-helpers"></a>
<!-- ## Laravel's helpers -->
## Laravel's helpers

<!-- Laravel gives every view functions for the work most pages share, such as loading assets, generating URLs, rendering head metadata, protecting forms, and reading session data. Each helper reads what it needs (like the current request) from the render, so you don't pass the request along yourself. -->
Laravel은 에셋 로드, URL 생성, head 메타데이터 렌더링, 폼 보호, 세션 데이터 읽기 등 대부분의 페이지에서 공통으로 수행하는 작업을 위한 함수를 모든 뷰에 제공합니다. 각 헬퍼는 렌더링에서 필요한 정보(예: 현재 요청)를 읽으므로 요청을 직접 전달할 필요가 없습니다.

<!-- Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, the helpers that read the request fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. The other helpers still work: `user` returns nothing, `feature` works for application-wide flags or when you pass a scope, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application. -->
모든 헬퍼는 `web.View`가 렌더링하는 뷰와 [`view.Render`](views.md#rendering-a-view-to-a-string)가 요청과 함께 렌더링하는 뷰에서 작동합니다. [mail view](mail.md#mail-views) 또는 작업이나 명령이 렌더링하는 뷰에는 요청이 없습니다. 이러한 뷰에서는 요청을 읽는 헬퍼가 렌더링을 실패하게 만듭니다: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, `head`. 다른 헬퍼는 계속 작동합니다: `user`는 아무것도 반환하지 않고, `feature`는 애플리케이션 전체 플래그에 대해 또는 스코프를 전달할 때 작동하며, `route`와 `url`는 `APP_URL`로 시작하는 URL을 생성하고, `vite`, `viteAsset`, `vendorAsset`는 애플리케이션만 필요로 합니다.

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, pointing to Vite's development server while it runs and to your production build otherwise. For React entry points, call `viteReactRefresh` before `vite`. `viteAsset` returns the URL of an image or font that Vite versioned: -->
레이아웃은 [Vite](vite.md)를 통해 스크립트와 스타일을 불러옵니다. `vite`는 진입점의 `<script>` 및 `<link>` 태그를 작성하며, Vite 개발 서버가 실행 중이면 그 서버를, 그렇지 않으면 운영 빌드를 가리킵니다. React 진입점은 `vite` 전에 `viteReactRefresh`를 호출하세요. `viteAsset`은 Vite가 버전을 지정한 이미지나 폰트의 URL을 반환합니다.

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- To learn how to run Vite, list your entry points, and give a script of your own the request's `cspNonce`, check out the [asset bundling guide](vite.md). -->
Vite 실행, 진입점 나열, 자체 스크립트에 요청의 `cspNonce`를 지정하는 방법은 [asset bundling guide](vite.md)를 참고하세요.

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string: -->
URL을 직접 작성하면 라우트 경로가 변경될 때 모든 뷰를 수정해야 합니다. 대신 요청이 도착한 호스트를 사용하는 `route`로 [named route](routing.md#named-routes)의 URL을 만드세요. 라우트 파라미터는 이름과 값을 쌍으로 지정합니다. 라우트 경로에 없는 파라미터는 쿼리 문자열에 들어갑니다.

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

<!-- If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. To learn how to write those tests, check out the views guide's section on [testing views](views.md#testing-views). -->
라우트가 존재하지 않거나 매개변수가 누락되면 렌더링이 실패하므로, 잘못된 링크가 사이트에서 작동하지 않는 링크로 나타나는 대신 테스트에서 오류로 나타납니다. 이러한 테스트를 작성하는 방법을 알아보려면 뷰 가이드의 [testing views](views.md#testing-views) 섹션을 확인하세요.

<!-- For a path that has no route name (like a page that `route.View` registers), `url` builds the full URL: `{{url "/about"}}`. To link to an asset shipped by a [package](packages.md#assets), call `vendorAsset` (`{{vendorAsset "inspire" "inspire.css"}}`). To render a paginator's page links, include Laravel's `pagination::links` view (`{{template "pagination::links" .Posts}}`). To learn more, check out the pagination guide's section on [rendering links in views](pagination.md#rendering-links-in-views). -->
라우트 이름이 없는 경로(예: `route.View`이 등록하는 페이지)의 경우, `url`이 전체 URL을 생성합니다: `{{url "/about"}}`. [package](packages.md#assets)에서 제공하는 에셋에 링크하려면 `vendorAsset`를 호출하세요(`{{vendorAsset "inspire" "inspire.css"}}`). 페이지네이터의 페이지 링크를 렌더링하려면 Laravel의 `pagination::links` 뷰를 포함하세요(`{{template "pagination::links" .Posts}}`). 자세한 내용은 페이지네이션 가이드의 [rendering links in views](pagination.md#rendering-links-in-views) 섹션을 확인하세요.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, and social tags from its [head metadata](head.md). Call it inside your layout's `<head>` element: -->
`head` 함수는 페이지의 [head metadata](head.md)에서 제목, 설명, 소셜 태그를 렌더링합니다. 레이아웃의 `<head>` 요소 안에서 호출하세요.

```html
<head>
    <meta charset="utf-8">
    {{head}}
</head>
```

<!-- Handlers customize a page's metadata with `head.Merge` before returning the view: `head.Merge(r, head.Head{Title: "Users"})`. To let a page set its title from inside a layout, check out the section on [layouts](#layouts). -->
핸들러는 뷰를 반환하기 전에 `head.Merge`으로 페이지의 메타데이터를 맞춤 설정합니다: `head.Merge(r, head.Head{Title: "Users"})`. 페이지가 레이아웃 내부에서 제목을 설정하도록 하려면 [layouts](#layouts) 섹션을 확인하세요.

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden `_token` field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects: -->
애플리케이션에 POST하는 모든 폼에는 [CSRF](csrf.md) 토큰을 포함해야 하며, `csrfField`는 이 토큰을 담은 숨겨진 `_token` 필드를 작성합니다. HTML 폼은 `GET`과 `POST`만 보낼 수 있으므로, 레코드를 갱신하거나 삭제하는 폼에는 라우트가 기대하는 메서드로 `methodField`도 추가합니다.

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}

    <!-- ... -->
</form>
```

<!-- `csrfToken` returns the CSRF token itself, for JavaScript that sends it in an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia). -->
`csrfToken`은 JavaScript가 `X-CSRF-TOKEN` 헤더로 전송할 수 있도록 CSRF 토큰 자체를 반환합니다. JavaScript에서 CSRF 토큰을 보내는 방법은 CSRF 보호 가이드의 [JavaScript and Inertia](csrf.md#javascript-and-inertia) 절을 참고하세요.

<a name="validation-errors-and-old-input"></a>
<!-- ### Validation errors and old input -->
### Validation errors and old input

<!-- After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, or `""` when the field has none, and `old` returns what the user typed, so the page can show both: -->
폼의 [validation](validation.md)이 실패하면 Laravel은 사용자를 폼으로 다시 리디렉션합니다. `error`는 필드의 첫 메시지를 반환하고 메시지가 없으면 `""`를 반환하며, `old`는 사용자가 입력한 값을 반환하므로 페이지에 둘 다 표시할 수 있습니다.

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

<!-- Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields. -->
`{{old "address.city"}}`처럼 중첩 필드는 점으로 이름을 지정하세요. `old`는 비밀번호 필드를 반환하지 않습니다.

<!-- An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty: -->
수정 폼은 레코드의 현재 값으로 시작합니다. 타입과 관계없이 현재 값을 `old`의 기본값으로 전달하면, 사용자가 폼을 제출할 때까지 필드에 그 값이 표시됩니다. 숫자는 텍스트로 표시되고 `nil` 포인터는 아무것도 표시하지 않습니다. 제출이 실패하면 사용자가 입력한 값이 표시되며, 사용자가 비운 필드는 빈 상태를 유지합니다.

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

<!-- Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list (like a post's tags) matches any of its items: -->
선택 메뉴와 체크박스에는 조금 더 처리가 필요합니다. 각 옵션이 선택되었는지를 개별적으로 결정하기 때문입니다. 선택 메뉴에서는 `selected`이 사용자가 제출한 값 또는 제출한 값이 없으면 현재 값을 바탕으로 해당 옵션이 필드에서 선택된 항목인지 알려줍니다. 체크박스와 라디오 버튼에서는 `checked`이 동일한 두 출처의 값을 바탕으로 체크 여부를 알려줍니다. 값이 같은 텍스트로 표시되면 일치하는 것으로 간주하므로, 숫자 `3`은 제출된 텍스트 `"3"`과 일치하고, 목록(예: 게시물의 태그)은 그 안의 항목 중 어느 것과도 일치합니다:

```html
<select name="rating">
    {{range $rating := seq 5}}
        <option
            value="{{$rating}}"{{if selected "rating" $rating $.Book.Rating}} selected{{end}}
        >{{$rating}}</option>
    {{end}}
</select>

{{range .AllTags}}
    <input type="checkbox" name="tags[]" value="{{.}}"{{if checked "tags" . $.Post.Tags}} checked{{end}}>
{{end}}
```

<!-- A single checkbox may take a `bool` as its current value, or `false` on a new form where the box starts unchecked. A browser sends nothing for a box that isn't checked, so put a hidden field with the same name before the box. After a failed submission, the box then stays unchecked if the user unchecked it: -->
단일 체크박스는 현재 값으로 `bool`을 받을 수 있으며, 처음에 체크되지 않은 새 폼에서는 `false`를 받을 수 있습니다. 브라우저는 체크되지 않은 체크박스의 값을 보내지 않으므로 체크박스 앞에 같은 이름의 숨겨진 필드를 두세요. 그러면 제출이 실패하더라도 사용자가 체크를 해제한 체크박스는 해제 상태를 유지합니다.

```html
<input type="hidden" name="published" value="0">
<input
    type="checkbox"
    name="published"
    value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}
>
```

<!-- To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form: -->
폼 위에 모든 메시지를 나열하려면 `errors`를 반복하세요. 폼 구조체의 선언 순서대로 필드를 나열하므로 폼과 같은 위에서 아래 순서로 읽을 수 있습니다.

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last: `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect (for example, for a form that htmx swaps in place), check out the views guide's section on [rendering fragments](views.md#rendering-fragments). -->
페이지에 오류가 이름 있는 백에 저장되는 [several forms](validation.md#pages-with-several-forms)이 있다면, 백의 이름을 마지막 인수로 전달하세요: `{{error "email" "login"}}` 및 `{{errors "login"}}`. 리디렉션 없이 폼의 오류를 표시하는 방법(예: htmx가 제자리에서 교체하는 폼의 경우)은 뷰 가이드의 [rendering fragments](views.md#rendering-fragments) 섹션을 확인하세요.

<a name="users-and-abilities"></a>
<!-- ### Users and abilities -->
### Users and abilities

<!-- Most layouts show something different to a logged-in user, like their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user: -->
대부분의 레이아웃은 로그인한 사용자에게 **로그인** 링크 대신 사용자 이름을 표시하는 등 다른 내용을 보여줍니다. `auth`은 사용자의 로그인 여부를 알려주고, `guest`은 방문자가 게스트인지 알려줍니다. `user`는 로그인한 사용자를 반환하고 게스트인 경우 아무것도 반환하지 않으므로, `with`은 사용자가 있을 때만 사용자 이름을 표시합니다:

```html
<nav>
    {{with user}}
        <span>{{.Name}}</span>
    {{else}}
        <a href="{{route "login"}}">Log in</a>
    {{end}}
</nav>
```

<!-- Some links make sense only to users who may follow them, such as **Edit** on a post that its author is reading. To show a link only to those users, pass an [ability](authorization.md) to `can`, and `cannot` does the opposite. A view can only call the functions you give it, so add your policies to `ViewFuncs` in `bootstrap/app.go`, as the section on [functions of your own](#functions-of-your-own) shows. A view's values aren't pointers, so take the post as a value and pass its address to the policy: -->
작성자가 읽는 게시물의 **수정** 링크처럼, 일부 링크는 해당 링크에 접근할 수 있는 사용자에게만 의미가 있습니다. 그런 사용자에게만 링크를 표시하려면 `can`에 [ability](authorization.md)를 전달하세요. `cannot`은 그 반대로 동작합니다. 뷰는 전달받은 함수만 호출할 수 있으므로 [functions of your own](#functions-of-your-own) 절처럼 `bootstrap/app.go`의 `ViewFuncs`에 폴리시를 추가하세요. 뷰의 값은 포인터가 아니므로 게시물을 값으로 받고 그 주소를 폴리시에 전달하세요.

```go
"updatePost": func(post models.Post) auth.Ability[models.User] { return policies.UpdatePost(&post) },
```

```html
{{range .Posts}}
    <article>
        <h2>{{.Title}}</h2>
        {{if can (updatePost .)}}<a href="{{route "posts.edit" "post" .ID}}">Edit</a>{{end}}
    </article>
{{end}}
```

<!-- `can` checks the ability as `auth.Can` does in a handler, so your handler doesn't need to work out which posts the user may edit. -->
`can`은 핸들러의 `auth.Can`처럼 능력을 검사하므로, 핸들러에서 사용자가 어떤 게시물을 수정할 수 있는지 계산할 필요가 없습니다.

<!--
> [!WARNING]
> Hiding a link doesn't protect the action behind it. The handler for the action must still call [`auth.Authorize`](authorization.md#checking-abilities).
-->
> [!WARNING]
> 링크를 숨겨도 그 링크가 실행하는 작업은 보호되지 않습니다. 해당 작업의 핸들러는 여전히 [`auth.Authorize`](authorization.md#checking-abilities)을 호출해야 합니다.

<a name="feature-flags"></a>
<!-- ### Feature flags -->
### Feature flags

<!-- To show or hide part of a page behind a [feature flag](feature-flags.md), call `feature` with the flag's stored name. It checks the flag for the logged-in user (or globally for an application-wide flag), returning its type's zero value (`false` or `""`) when inactive or the flag's value when active. For a flag scoped to another model, like a team, pass the scope as the second argument: -->
[feature flag](feature-flags.md)에 따라 페이지의 일부를 표시하거나 숨기려면 플래그의 저장된 이름으로 `feature`을 호출하세요. 로그인한 사용자에 대해 플래그를 확인하고(애플리케이션 전체에 적용되는 플래그라면 전역적으로 확인), 비활성 상태일 때는 해당 타입의 제로 값(`false` 또는 `""`)을, 활성 상태일 때는 플래그의 값을 반환합니다. 팀과 같은 다른 모델을 범위로 지정한 플래그의 경우, 두 번째 인수로 범위를 전달하세요:

```html
{{if feature "new_api"}}
	<a href="/api/docs">Try the new API</a>
{{end}}

{{if feature "billing_v2" .Team}}
	<a href="/billing">Manage billing</a>
{{end}}
```

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- After a form saves, you'll often show a status message that the redirect [flashed](responses.md#redirecting-with-flashed-session-data) to the session. `session` reads a value from the session, and returns nothing when the session has no such value, so `with` skips its body: -->
폼을 저장한 뒤에는 리디렉션에서 세션에 [flashed](responses.md#redirecting-with-flashed-session-data)한 상태 메시지를 표시하는 경우가 많습니다. `session`은 세션 값을 읽고 해당 값이 없으면 아무것도 반환하지 않으므로 `with`는 본문을 건너뜁니다.

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

<!-- `shared` reads a value that a middleware shared with every view (for example, the team the user works in): `{{with shared "team"}}{{.Name}}{{end}}`. To learn how to share one, check out the views guide's section on [sharing data with all views](views.md#sharing-data-with-all-views). -->
`shared`은 미들웨어가 모든 뷰에 공유한 값(예: 사용자가 일하는 팀)을 읽습니다: `{{with shared "team"}}{{.Name}}{{end}}`. 값을 공유하는 방법은 뷰 가이드의 [sharing data with all views](views.md#sharing-data-with-all-views) 섹션을 확인하세요.

<!-- `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing. -->
`csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `session`에는 세션이 필요합니다. `web` 미들웨어 그룹 외부의 라우트에서는 아무것도 렌더링하거나 반환하지 않습니다.

<a name="formatting-values"></a>
<!-- ## Formatting values -->
## Formatting values

<!-- Values often need formatting before they reach the page, like a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, and chain pipelines from left to right: -->
값은 페이지에 표시되기 전에 형식을 지정해야 하는 경우가 많습니다. 예를 들어 날짜를 고객이 사용하는 형식으로 표시하거나 이름의 각 단어 첫 글자를 대문자로 표시할 수 있습니다. Laravel은 모든 뷰에 대부분의 페이지에서 필요한 형식 지정 함수를 제공합니다. 옵션을 받는 함수는 값을 마지막 인수로 받으므로, `|`를 사용해 파이프라인으로 값을 전달하고 파이프라인을 왼쪽에서 오른쪽으로 연결할 수도 있습니다:

```html
<tr>
    <td>{{title .CustomerName}}</td>
    <td>{{.Status | upper}}</td>
    <td>{{date "Jan 2, 15:04" .PlacedAt}}</td>
    <td>{{forHumans .CreatedAt}}</td>
    <td>{{.Notes | default "No notes"}}</td>
    <td>{{pluck "Email" .Users | join ", "}}</td>
</tr>
```

<!--
| Function | Result |
| --- | --- |
| `upper`, `lower` | The value's text in upper or lower case. |
| `title` | Each word capitalized: `{{title "a nice title"}}` is `A Nice Title`. |
| `date` | A `time.Time` in a [layout](https://pkg.go.dev/time#pkg-constants), `January 2, 2006` unless you give another: `{{date "Jan 2, 15:04" .PlacedAt}}`. Give a location after the layout to show it there: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. Leave the location out for a `date` column, which holds a day rather than a moment. |
| `forHumans` | How long ago, or until, a time is: `3 minutes ago`, or `in 2 hours`. |
| `compactForHumans` | How long ago, or until, a time is, with an abbreviated unit: `{{compactForHumans .CreatedAt}}` renders `3m ago` instead of `3 minutes ago`. |
| `now` | The current time on the application's clock, which [time travel](testing.md#time-travel) moves in tests: `{{date "2006" now}}`. |
| `default` | A fallback for an empty value, such as `""`, `0`, `nil`, or a zero `time.Time`: `{{.Bio \| default "No bio yet."}}`. |
| `round` | A number rounded to whole numbers, or to the decimals you give: `{{round 2 .Average}}`. A [`numeric.Decimal`](database.md#dates-times-and-decimals) rounds exactly and keeps those decimals, so `{{round 2 .Price}}` of `19.5` is `19.50`. |
-->
| 함수 | 결과 |
| --- | --- |
| `upper`, `lower` | 값의 텍스트를 대문자 또는 소문자로 표시합니다. |
| `title` | 각 단어의 첫 글자를 대문자로 변환: `{{title "a nice title"}}`은 `A Nice Title`이 됩니다. |
| `date` | [layout](https://pkg.go.dev/time#pkg-constants) 형식의 `time.Time`. 다른 값을 지정하지 않으면 `January 2, 2006`: `{{date "Jan 2, 15:04" .PlacedAt}}`. 해당 위치 기준으로 표시하려면 레이아웃 뒤에 위치를 지정하세요: `{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`. 시점이 아닌 날짜를 저장하는 `date` 열에는 위치를 생략하세요. |
| `forHumans` | 특정 시점이 얼마나 지났거나 얼마나 남았는지: `3 minutes ago` 또는 `in 2 hours`. |
| `compactForHumans` | 특정 시각으로부터 얼마나 지났는지 또는 특정 시각까지 얼마나 남았는지를 축약된 단위로 표시: `{{compactForHumans .CreatedAt}}`는 `3 minutes ago` 대신 `3m ago`를 출력합니다. |
| `now` | 애플리케이션 시계의 현재 시간으로, 테스트에서는 [time travel](testing.md#time-travel)이 이 시간을 이동시킵니다: `{{date "2006" now}}`. |
| `default` | `""`, `0`, `nil` 또는 값이 0인 `time.Time`와 같은 빈 값에 사용할 대체 값: `{{.Bio \| default "No bio yet."}}`. |
| `round` | 정수 또는 지정한 소수 자릿수로 반올림한 숫자: `{{round 2 .Average}}`. [`numeric.Decimal`](database.md#dates-times-and-decimals)는 정확하게 반올림하고 해당 소수 자릿수를 유지하므로, `19.5`의 `{{round 2 .Price}}`는 `19.50`입니다. |

<!-- `date`, `forHumans`, and `compactForHumans` also take a [`date.Date`](time.md#calendar-dates). Both relative formats show `today` for today's date. All three render nothing for a nil or zero `time.Time` or `date.Date`, so a nullable column or an empty create-form model doesn't need an `if` around it. -->
`date`, `forHumans`, `compactForHumans`는 [`date.Date`](time.md#calendar-dates)도 받습니다. 두 상대 형식은 오늘 날짜를 `today`로 표시합니다. 세 함수 모두 nil 또는 제로 값인 `time.Time`이나 `date.Date`에는 아무것도 렌더링하지 않으므로, NULL을 허용하는 컬럼이나 빈 생성 폼 모델 주위에 `if`를 둘 필요가 없습니다.

<a name="working-with-lists"></a>
<!-- ### Working with lists -->
### Working with lists

<!-- A page often needs a list in a different shape than your handler loaded it (for example, orders grouped by their status). Laravel adds these list functions to every view: -->
페이지에서는 핸들러가 불러온 것과 다른 형태의 목록이 필요한 경우가 많습니다(예: 상태별로 그룹화된 주문). Laravel은 모든 뷰에 다음 목록 함수를 추가합니다:

<!--
| Function | Result |
| --- | --- |
| `list` | A list of the values you give, like fixed options: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | The items as text, joined by a separator: `{{.Tags \| join ", "}}`. |
| `first`, `last` | The first or last item, or nothing for an empty list. |
| `sort` | The items in order, or ordered by a field: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | The items in the opposite order, or without repeats. |
| `pluck` | A field of each item: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | The items in groups that share a field, each with its `Key` and its `Items`. |
| `batch` | The items in rows of a size, for a grid: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | The total, smallest, or largest of the numbers, or of a field: `{{sum "Total" .Orders}}`. |
| `seq` | The numbers from 1 to a last one, or from a first to a last: `{{range seq 1 5}}`. |
-->
| 함수 | 결과 |
| --- | --- |
| `list` | 고정된 선택 항목처럼 지정한 값으로 구성된 목록: `{{range list "UTC" "America/Chicago"}}`. |
| `join` | 구분자로 연결한 항목들의 텍스트: `{{.Tags \| join ", "}}`. |
| `first`, `last` | 첫 번째 또는 마지막 항목. 빈 목록이면 아무것도 반환하지 않습니다. |
| `sort` | 항목을 순서대로 정렬하거나 필드를 기준으로 정렬합니다: `{{range sort "Name" .Users}}`. |
| `reverse`, `unique` | 순서를 뒤집거나 중복을 제거한 항목들. |
| `pluck` | 각 항목의 필드: `{{pluck "Email" .Users \| join ", "}}`. |
| `groupBy` | 필드 값이 같은 항목을 묶은 그룹으로, 각 그룹에는 해당 `Key` 및 `Items`가 포함됩니다. |
| `batch` | 그리드용으로 지정된 크기의 행으로 나눈 항목: `{{range batch 3 .Products}}`. |
| `sum`, `min`, `max` | 숫자 또는 필드 값의 합계, 최솟값 또는 최댓값: `{{sum "Total" .Orders}}`. |
| `seq` | 1부터 마지막 수까지, 또는 첫 번째 수부터 마지막 수까지의 수: `{{range seq 1 5}}`. |

<!-- A field may name a nested field (like `Author.Name`) or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`. -->
필드는 중첩 필드(예: `Author.Name`)나 맵의 키를 가리킬 수 있습니다. [`numeric.Decimal`](database.md#dates-times-and-decimals)로 저장된 금액은 각 함수에서 사용할 수 있으므로, `sum`는 금액을 정확하게 더하고 `sort`, `min`, `max`는 금액을 숫자로 비교합니다. 빈 목록에 대한 `min`와 `max`는 아무것도 반환하지 않으므로 `default` 또는 `with`와 함께 사용하세요.

<!-- For example, this orders page groups the orders by their status and shows each group's total: -->
예를 들어, 이 주문 페이지는 주문을 상태별로 그룹화하고 각 그룹의 총액을 표시합니다:

```html
{{range groupBy "Status" .Orders}}
    <h2>{{title .Key}} ({{len .Items}})</h2>
    <p>Total: {{sum "Total" .Items | round 2}}</p>
    <ul>
        {{range .Items}}<li>#{{.Number}}</li>{{end}}
    </ul>
{{end}}
```

<a name="functions-of-your-own"></a>
<!-- ### Functions of your own -->
### Functions of your own

<!-- When the built-in functions don't cover what you need (for example, naming an order's status for your customers), add a function of your own to the `ViewFuncs` option in `bootstrap/app.go`. Each function is an ordinary Go function. `ViewFuncs` receives `ctx`, the context of each render, so a function that needs the request or the application reads it from `ctx`, as Laravel's helpers do: -->
내장 함수로 필요한 작업을 처리할 수 없다면(예: 고객에게 보여 줄 주문 상태의 이름 지정), `bootstrap/app.go`의 `ViewFuncs` 옵션에 직접 만든 함수를 추가하세요. 각 함수는 일반적인 Go 함수입니다. `ViewFuncs`는 각 렌더링의 컨텍스트인 `ctx`를 받으므로, 요청이나 애플리케이션이 필요한 함수는 Laravel의 헬퍼처럼 `ctx`에서 이를 읽습니다:

```go
// bootstrap/app.go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"statusLabel": orders.StatusLabel,
		"daysLeft": func(end time.Time) int {
			return int(end.Sub(date.Now(ctx)).Hours() / 24)
		},
	}
},
```

```html
<p>{{statusLabel .Status}}</p>
<p>{{daysLeft .Trial.EndsAt}} days left in your trial.</p>
```

<!-- `daysLeft` reads the time from the application's clock with `date.Now(ctx)`, so [time travel](testing.md#time-travel) in a test moves it too. -->
`daysLeft`는 `date.Now(ctx)`를 사용해 애플리케이션의 시계에서 시간을 읽으므로, 테스트에서 [time travel](testing.md#time-travel)를 사용하면 이 시간도 이동합니다.

<!-- The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. You may add any of them to `ViewFuncs` as well. A generic function needs its type in brackets (`number.Cents[int64]`): -->
`str`, `number`, `date` 패키지에는 모든 뷰에 기본으로 제공되는 함수 외에도 설명을 줄이는 `str.Limit`, 금액을 표시하는 `number.Cents` 등의 함수가 있습니다. 이 함수들도 `ViewFuncs`에 추가할 수 있습니다. 제네릭 함수는 대괄호 안에 타입을 지정해야 합니다(`number.Cents[int64]`):

```go
ViewFuncs: func(ctx context.Context) template.FuncMap {
	return template.FuncMap{
		"limit":  str.Limit,
		"plural": str.Plural,
		"cents":  number.Cents[int64],
	}
},
```

```html
<td>{{limit .Description 60}}</td>
<td>{{len .Items}} {{plural "item" (len .Items)}}</td>
<td>{{cents .TotalCents "USD"}}</td>
```

<!-- To find the other functions you may add (including `str.Excerpt`, `number.FileSize`, and `date.ForHumans`), check out the [strings and numbers guide](strings.md) and the [dates and time guide](time.md). -->
추가할 수 있는 다른 함수(`str.Excerpt`, `number.FileSize`, `date.ForHumans` 포함)를 찾으려면 [strings and numbers guide](strings.md)와 [dates and time guide](time.md)를 살펴보세요.

<!-- A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, and the render stops with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type: -->
뷰는 각 값을 변환하지 않고 그대로 함수에 전달합니다. 따라서 `string`을 받는 함수에 `type Status string`처럼 이름이 지정된 문자열 타입을 전달하면 실패하며, "wrong type for value; expected string" 오류와 함께 렌더링이 중단됩니다. 이러한 값을 받으려면 `any`를 받아 `fmt.Sprint`로 값의 형식을 지정하거나, 직접 정의한 타입을 받으세요:

```go
"headline": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<!-- If your function has the same name as one of Laravel's helpers, your views use your function instead. A package may add functions for every view with `app.ViewFuncs`. To learn more, check out the package guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
자체 함수 이름이 Laravel 헬퍼와 같으면 뷰는 자체 함수를 사용합니다. 패키지는 `app.ViewFuncs`로 모든 뷰에 함수를 추가할 수 있습니다. 자세한 내용은 패키지 가이드의 [what a package can add](packages.md#what-a-package-can-add) 절을 참고하세요.

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- Adding `-` inside a tag's braces removes the whitespace, including newlines, on that side of the tag. Put a space between the `-` and the rest of the tag, because `{{-3}}` is the number -3: -->
태그의 중괄호 안에 `-`를 추가하면 태그의 해당 쪽에 있는 줄바꿈을 포함한 공백이 제거됩니다. `{{-3}}`은 숫자 -3이므로 `-`와 태그의 나머지 부분 사이에 공백을 두세요.

```html
<ul>
    {{- range .Items}}
    <li>{{.}}</li>
    {{- end}}
</ul>
```

<a name="debugging-templates"></a>
<!-- ## Debugging templates -->
## Debugging templates

<!-- Laravel parses every view when the application starts. A view that doesn't parse, or that calls a function no one defined, stops the application with an error that names the file. -->
Laravel은 애플리케이션이 시작될 때 모든 뷰를 파싱합니다. 파싱할 수 없거나 아무도 정의하지 않은 함수를 호출하는 뷰가 있으면, 파일 이름이 명시된 오류와 함께 애플리케이션이 중단됩니다.

<!-- A misspelled field or view name (`{{.Titel}}`) parses fine and fails only when that line renders. The request then gets a `500` response, and the error names the view and the line. A mistake in a branch that rarely runs (for example, inside `{{if .Refunded}}`) can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches. -->
필드나 뷰 이름의 철자가 잘못되어도(`{{.Titel}}`) 파싱은 정상적으로 이루어지며, 해당 줄이 렌더링될 때만 오류가 발생합니다. 그러면 해당 요청에 `500` 응답이 반환되고, 오류에는 뷰 이름과 줄 번호가 표시됩니다. 드물게 실행되는 분기(예: `{{if .Refunded}}` 내부)에 있는 실수는 드러나기까지 오랜 시간이 걸릴 수 있습니다. 이를 조기에 발견하려면 각 뷰에 모든 분기를 렌더링하는 [test](views.md#testing-views)를 작성하세요.

<!-- When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields: -->
뷰에 예상한 내용이 표시되지 않으면 뷰가 가진 데이터를 살펴보세요. `dump`는 `<pre>` 요소 안에 값을 Go 구문으로 렌더링하고, 각 필드를 별도의 줄에 표시합니다. 포인터의 경우 `dump`는 포인터가 가리키는 값을 보여 주므로, null을 허용하는 열은 `&"Pays by ACH"`로 표시되고, `{{dump user}}`는 로그인한 사용자의 필드를 보여 줍니다:

```html
{{dump .Invoice.LineItems}}
```

```text
[]models.LineItem{
  models.LineItem{
    ID: 8,
    Description: "Design sprint",
    Notes: &"Workshop with the founders",
    Quantity: numeric.MustParse("1.50"),
  },
}
```

<!-- `dump` renders only in [debug mode](errors.md#debug-mode), so a `dump` call that you forget in a view never shows in production. -->
`dump`는 [debug mode](errors.md#debug-mode)에서만 렌더링되므로, 뷰에서 제거하는 것을 잊은 `dump` 호출이 운영 환경에 표시되지는 않습니다.
