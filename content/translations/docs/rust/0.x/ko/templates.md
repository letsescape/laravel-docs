<!-- # Templates -->
# Templates

- [Introduction](#introduction)
- [Displaying data](#displaying-data)
    - [Escaping](#escaping)
    - [Missing data](#missing-data)
    - [Passing data to scripts](#passing-data-to-scripts)
    - [Raw blocks](#raw-blocks)
    - [Comments](#comments)
- [Expressions](#expressions)
    - [Values, fields, and items](#values-fields-and-items)
    - [Operators](#operators)
- [Control structures](#control-structures)
    - [If statements](#if-statements)
    - [Checking values](#checking-values)
    - [Loops](#loops)
    - [The loop variable](#the-loop-variable)
    - [Setting variables](#setting-variables)
- [Layouts](#layouts)
    - [Including views](#including-views)
- [Components with macros](#components-with-macros)
    - [Component attributes](#component-attributes)
- [Laravel's helpers](#laravels-helpers)
    - [Assets with Vite](#assets-with-vite)
    - [URLs](#urls)
    - [Head metadata](#head-metadata)
    - [Forms and CSRF](#forms-and-csrf)
    - [Validation errors and old input](#validation-errors-and-old-input)
    - [Session data](#session-data)
- [Filters](#filters)
    - [Available filters](#available-filters)
    - [Custom filters and functions](#custom-filters-and-functions)
- [Functions](#functions)
- [Whitespace control](#whitespace-control)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel's [views](views.md) use [Jinja](https://jinja.palletsprojects.com) template syntax, rendered by [MiniJinja](https://docs.rs/minijinja). Templates give you expressions, conditionals, loops, reusable layouts, filters, and macro components so your HTML stays clean and expressive. -->
Laravel의 [views](views.md)는 [MiniJinja](https://docs.rs/minijinja)로 렌더링하는 [Jinja](https://jinja.palletsprojects.com) 템플릿 문법을 사용합니다. 템플릿은 표현식, 조건문, 반복문, 재사용 가능한 레이아웃, 필터, 매크로 컴포넌트를 제공하여 HTML을 깔끔하고 표현력 있게 유지합니다.

<!--
> [!NOTE]
> To learn where view files live and how handlers pass data to them, check out the [views guide](views.md). For the full template language reference, check out [MiniJinja's syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html).
-->
> [!NOTE]
> 뷰 파일의 위치와 핸들러가 뷰에 데이터를 전달하는 방법을 알아보려면 [views guide](views.md)를 참고하세요. 전체 템플릿 언어 레퍼런스는 [MiniJinja's syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html)를 참고하세요.

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To output data passed to a view, wrap the variable name in double curly braces. For example, if a handler returns `view("welcome", data! { name => "Samantha" })`, your template may display `name` like this: -->
뷰로 전달한 데이터를 출력하려면 변수 이름을 이중 중괄호로 감싸세요. 핸들러가 `view("welcome", data! { name => "Samantha" })`를 반환하면 템플릿에서 다음처럼 `name`을 표시할 수 있습니다.

```html
<h1>Hello, {{ name }}</h1>
```

<!-- Any [expression](#expressions) works inside curly braces, including values transformed by a [filter](#filters): -->
중괄호 안에는 [filter](#filters)로 변환한 값을 포함해 모든 [expression](#expressions)을 사용할 수 있습니다.

```html
Hello, {{ name|upper }}. You have {{ orders|length }} orders.
```

<!-- Every view also has access to `app_name` and `app_url`, populated from `APP_NAME` and `APP_URL`. If your handler passes its own `app_name` or `app_url` value, that value overrides the default. -->
모든 뷰에서 `APP_NAME`과 `APP_URL`로 채워진 `app_name`과 `app_url`에 접근할 수 있습니다. 핸들러가 자체 `app_name`이나 `app_url`을 전달하면 기본값을 덮어씁니다.

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value output with `{{ ... }}` is HTML-escaped automatically, so user input containing `<script>` tags renders as plain text rather than executing. `None` outputs nothing, and booleans output as `true` or `false` (for example, `aria-expanded="{{ open }}"`). -->
`{{ ... }}`로 출력하는 모든 값은 자동으로 HTML 이스케이프되므로 `<script>` 태그를 포함한 사용자 입력도 실행되지 않고 일반 텍스트로 표시됩니다. `None`은 아무것도 출력하지 않으며 불리언은 `true` 또는 `false`로 출력됩니다(예: `aria-expanded="{{ open }}"`).

<!-- To output trusted HTML without escaping it, apply the `safe` filter: -->
신뢰할 수 있는 HTML을 이스케이프 없이 출력하려면 `safe` 필터를 적용하세요.

```html
<article>{{ post.body_html|safe }}</article>
```

<!--
> [!WARNING]
> Only use `safe` on HTML you trust, since unescaped user input can inject scripts into your page. When your handler builds trusted HTML, prefer passing it with [`with_html`](views.md#passing-markup).
-->
> [!WARNING]
> 이스케이프되지 않은 사용자 입력은 페이지에 스크립트를 삽입할 수 있으므로, 신뢰할 수 있는 HTML에만 `safe`를 사용하세요. 핸들러에서 신뢰할 수 있는 HTML을 생성할 때는 [`with_html`](views.md#passing-markup)를 사용해 전달하는 것이 좋습니다.

<!-- Lists and maps output in a debug representation (`["a", "b"]`). To format a list as readable text, join it with the `join` filter: `{{ tags|join(", ") }}`. -->
리스트와 맵은 디버그 표현 형식(`["a", "b"]`)으로 출력됩니다. 리스트를 읽기 쉬운 텍스트로 표시하려면 `join` 필터로 항목을 연결하세요: `{{ tags|join(", ") }}`.

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- Referencing or looping over a variable that wasn't passed to the view fails with an error rather than rendering an empty string. To check whether a variable was provided, use `is defined`: -->
전달하지 않은 변수를 참조하거나 반복하면 빈 문자열 대신 오류가 발생합니다. 변수가 제공되었는지 확인하려면 `is defined`를 사용하세요.

```html
{% if user is defined %}
    Hello, {{ user.name }}
{% else %}
    Hello, guest
{% endif %}
```

<!-- Because `is defined` treats `None` as defined, write `{% if user is defined and user is not none %}` when a value might be either missing or `None`. A plain `{% if user %}` works too, though it also evaluates to `false` for empty strings, zero, and empty lists. -->
`is defined`는 `None`도 정의된 것으로 보므로 값이 없거나 `None`일 수 있으면 `{% if user is defined and user is not none %}`을 사용하세요. 단순한 `{% if user %}`도 작동하지만 빈 문자열, 0, 빈 목록도 `false`로 평가합니다.

<!-- To provide a fallback value for a missing variable, use the `default` filter: -->
누락된 변수의 대체값에는 `default` 필터를 사용하세요.

```html
<title>{{ title|default(app_name) }}</title>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes client-side JavaScript needs data from your handler, such as data points for a chart. Use the `js` filter to serialize values safely inside `<script>` tags and quoted HTML attributes (like Alpine's `x-data`). Always quote the attribute: -->
때로는 클라이언트 측 JavaScript에서 차트의 데이터 포인트와 같은 핸들러의 데이터가 필요합니다. `js` 필터를 사용하면 `<script>` 태그와 따옴표로 감싼 HTML 속성(예: Alpine의 `x-data`) 안에서 값을 안전하게 직렬화할 수 있습니다. 속성값은 항상 따옴표로 감싸세요:

```html
<div x-data="{ points: {{ points|js }} }"></div>

<script>
    const points = {{ points|js }};
</script>
```

<!--
> [!WARNING]
> Never use `tojson` inside a double-quoted HTML attribute. Because `tojson` doesn't escape double quotes, user data could break out of the attribute. Use `js`, or wrap `tojson` in single quotes (`data-points='{{ points|tojson }}'`).
-->
> [!WARNING]
> 큰따옴표로 감싼 HTML 속성 안에서는 절대로 `tojson`를 사용하지 마세요. `tojson`는 큰따옴표를 이스케이프하지 않으므로 사용자 데이터가 속성 밖으로 벗어날 수 있습니다. `js`를 사용하거나 `tojson`를 작은따옴표로 감싸세요(`data-points='{{ points|tojson }}'`).

<a name="raw-blocks"></a>
<!-- ### Raw blocks -->
### Raw blocks

<!-- Some frontend libraries also use `{{ ... }}` syntax. To prevent MiniJinja from parsing that markup, wrap it in a `raw` block so it is output untouched: -->
일부 프런트엔드 라이브러리도 `{{ ... }}` 문법을 사용합니다. MiniJinja가 파싱하지 않고 그대로 출력하도록 `raw` 블록으로 감싸세요.

```html
{% raw %}
    <div>Hello, {{ name }}.</div>
{% endraw %}
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- Template comments are stripped out and never appear in the rendered HTML: -->
템플릿 주석은 제거되며 렌더링된 HTML에 나타나지 않습니다.

```html
{# This comment won't be in the page. #}
```

<a name="expressions"></a>
<!-- ## Expressions -->
## Expressions

<a name="values-fields-and-items"></a>
<!-- ### Values, fields, and items -->
### Values, fields, and items

<!-- Strings accept single or double quotes, and lists and maps use JSON-like syntax: -->
문자열에는 작은따옴표나 큰따옴표를 사용하고 목록과 맵은 JSON과 유사한 문법을 사용합니다.

```html
{{ "Hello" }} {{ 'world' }} {{ 42 }} {{ 3.14 }} {{ true }} {{ none }}

{% set colors = ["red", "green"] %}
{% set sizes = {"small": 12, "large": 18} %}
```

<!-- Access fields with dot notation, or bracket notation when a key isn't a valid identifier. Access list items by index (negative indexes count from the end) and slice lists with ranges: -->
필드는 점 표기법으로, 키가 유효한 식별자가 아니면 대괄호 표기법으로 접근하세요. 목록 항목은 인덱스로 접근하고(음수 인덱스는 끝에서 셉니다), 범위로 슬라이스하세요.

```html
{{ user.name }}
{{ user["first-name"] }}
{{ orders[0].number }}
{{ orders[-1].number }}
{{ items[1:3]|join(", ") }}
```

<a name="operators"></a>
<!-- ### Operators -->
### Operators

<!--
| Operators | Meaning |
| --- | --- |
| `+` `-` `*` `/` `%` | Arithmetic: `10 / 4` is `2.5`. |
| `//` `**` | Floor division and exponentiation: `7 // 2` is `3`, `2 ** 3` is `8`. |
| `==` `!=` `<` `<=` `>` `>=` | Comparison. |
| `and` `or` `not` | Boolean logic. |
| `in` | Membership in a list, string, or map: `"admin" in roles`. |
| `~` | String concatenation: `"Order #" ~ order.id`. |
| `x if condition else y` | Inline conditional: `{{ "Active" if user.active else "Inactive" }}`. |
| `x is test` | A [value test](#checking-values) (`count is odd`). |
| `x\|filter` | A [filter](#filters) (`name\|upper`). |
-->
| 연산자 | 의미 |
| --- | --- |
| `+` `-` `*` `/` `%` | 산술: `10 / 4`는 `2.5`입니다. |
| `//` `**` | 내림 나눗셈과 거듭제곱: `7 // 2`는 `3`, `2 ** 3`는 `8`입니다. |
| `==` `!=` `<` `<=` `>` `>=` | 비교. |
| `and` `or` `not` | 불리언 논리. |
| `in` | 리스트, 문자열 또는 맵에 포함되는지 여부: `"admin" in roles`. |
| `~` | 문자열 연결: `"Order #" ~ order.id`. |
| `x if condition else y` | 인라인 조건식: `{{ "Active" if user.active else "Inactive" }}`. |
| `x is test` | [value test](#checking-values)(`count is odd`). |
| `x\|filter` | [filter](#filters)(`name\|upper`). |

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Use `if`, `elif`, and `else` blocks to render markup conditionally: -->
조건에 따라 마크업을 렌더링하려면 `if`, `elif`, `else` 블록을 사용하세요.

```html
{% if orders|length == 1 %}
    You have one order.
{% elif orders %}
    You have {{ orders|length }} orders.
{% else %}
    You haven't ordered anything yet.
{% endif %}
```

<!-- Use `not` to negate a condition (`{% if not user.verified %}`). -->
조건을 부정하려면 `not`를 사용하세요(`{% if not user.verified %}`).

<a name="checking-values"></a>
<!-- ### Checking values -->
### Checking values

<!-- To test a value in a condition (for example, checking whether a number is odd), write `is` (or `is not`) followed by a test name: -->
조건에서 값을 검사하려면(예: 숫자가 홀수인지 확인), `is`(또는 `is not`) 뒤에 테스트 이름을 작성하세요:

```html
{% if user is defined %} ... {% endif %}
{% if loop.index is divisibleby(3) %}<hr>{% endif %}
{% if name is not none %} ... {% endif %}
```

<!-- Check out [MiniJinja's test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) for the full list. These are the most common tests: -->
전체 목록은 [MiniJinja's test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html)를 참고하세요. 자주 사용하는 테스트는 다음과 같습니다.

<!--
| Test | Passes when the value |
| --- | --- |
| `defined`, `undefined` | Was or wasn't passed to the view. |
| `none` | Is `None`. |
| `true`, `false`, `boolean` | Is `true`, `false`, or either boolean. |
| `odd`, `even`, `divisibleby(n)` | Is odd, even, or a multiple of `n`. |
| `number`, `integer`, `float`, `string` | Has that type. |
| `sequence`, `mapping`, `iterable` | Is a list, map, or any iterable collection. |
| `startingwith(text)`, `endingwith(text)` | Is a string starting or ending with the given text. |
| `in(list)` | Appears in the list (equivalent to the `in` operator). |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | Compares like `==`, `!=`, `<`, `<=`, `>`, and `>=`, useful inside `selectattr`. |
| `safe` | Is already marked as trusted HTML. |
-->
| 테스트 | 값이 다음 조건을 충족하면 통과 |
| --- | --- |
| `defined`, `undefined` | 뷰에 전달되었거나 전달되지 않았을 때. |
| `none` | `None`인 경우. |
| `true`, `false`, `boolean` | `true`, `false` 또는 두 불리언 값 중 하나일 때. |
| `odd`, `even`, `divisibleby(n)` | 홀수, 짝수 또는 `n`의 배수일 때. |
| `number`, `integer`, `float`, `string` | 해당 타입인 경우. |
| `sequence`, `mapping`, `iterable` | 리스트, 맵 또는 반복 가능한 컬렉션인 경우. |
| `startingwith(text)`, `endingwith(text)` | 주어진 텍스트로 시작하거나 끝나는 문자열인 경우. |
| `in(list)` | 목록에 포함되어 있을 때(`in` 연산자와 동일). |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | `==`, `!=`, `<`, `<=`, `>`, `>=`처럼 비교하며, `selectattr` 안에서 유용합니다. |
| `safe` | 이미 신뢰할 수 있는 HTML로 표시되어 있을 때. |

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- Use `for` to iterate over a list. An optional `else` branch renders when the list is empty: -->
목록은 `for`로 반복하세요. 선택적인 `else` 분기는 목록이 비었을 때 렌더링됩니다.

```html
<ul>
    {% for user in users %}
        <li>{{ user.name }}</li>
    {% else %}
        <li>No users.</li>
    {% endfor %}
</ul>
```

<!-- To iterate over a map's keys and values together, apply the `items` filter: -->
맵의 키와 값을 함께 반복하려면 `items` 필터를 적용하세요.

```html
{% for name, score in scores|items %}
    {{ name }}: {{ score }}
{% endfor %}
```

<!-- You may filter a loop inline with `if`, skip an iteration with `{% continue %}`, or stop early with `{% break %}`: -->
`if`로 반복 대상을 인라인 필터링하고 `{% continue %}`로 한 회차를 건너뛰거나 `{% break %}`로 일찍 종료할 수 있습니다.

```html
{% for user in users if user.active %}
    {% if loop.index > 10 %}{% break %}{% endif %}

    <li>{{ user.name }}</li>
{% endfor %}
```

<a name="the-loop-variable"></a>
<!-- ### The loop variable -->
### The loop variable

<!-- Inside any `for` loop, the `loop` variable exposes information about the current iteration: -->
모든 `for` 반복에서 `loop` 변수로 현재 반복 정보를 읽을 수 있습니다.

<!--
| Property | Description |
| --- | --- |
| `loop.index` | The current iteration, starting at 1. |
| `loop.index0` | The current index, starting at 0. |
| `loop.revindex`, `loop.revindex0` | Remaining iterations, counting down to 1 or 0. |
| `loop.first`, `loop.last` | Whether this is the first or last iteration. |
| `loop.length` | Total number of items in the loop. |
| `loop.previtem`, `loop.nextitem` | The previous and next items (undefined at the boundaries). |
| `loop.cycle(..)` | Cycles through its arguments (`loop.cycle("odd", "even")`). |
| `loop.changed(..)` | Whether its argument changed since the previous iteration, useful for group headings. |
-->
| 속성 | 설명 |
| --- | --- |
| `loop.index` | 1부터 시작하는 현재 반복 횟수입니다. |
| `loop.index0` | 0부터 시작하는 현재 인덱스. |
| `loop.revindex`, `loop.revindex0` | 1 또는 0까지 감소하는 남은 반복 횟수. |
| `loop.first`, `loop.last` | 첫 번째 또는 마지막 반복인지 여부. |
| `loop.length` | 루프의 전체 항목 수. |
| `loop.previtem`, `loop.nextitem` | 이전 항목과 다음 항목(경계에서는 정의되지 않음). |
| `loop.cycle(..)` | 인수를 순환합니다(`loop.cycle("odd", "even")`). |
| `loop.changed(..)` | 인수가 이전 반복 이후 변경되었는지 여부로, 그룹 제목에 유용합니다. |

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- Use `set` to assign a local variable inside a template: -->
템플릿 안에서 지역 변수를 할당하려면 `set`을 사용하세요.

```html
{% set total = orders|map(attribute="total")|sum %}
```

<!-- The block form captures rendered markup into a variable: -->
블록 형식은 렌더링한 마크업을 변수에 저장합니다.

```html
{% set greeting %}Welcome back, {{ user.name }}!{% endset %}
```

<!-- Use `with` to scope variables to a single block: -->
변수 범위를 단일 블록으로 제한하려면 `with`를 사용하세요.

```html
{% with heading = "Users", count = users|length %}
    <h2>{{ heading }} ({{ count }})</h2>
{% endwith %}
```

<!-- Variables assigned inside a loop don't persist across iterations. To accumulate a value across loop iterations, store it on a `namespace`: -->
반복 안에서 할당한 변수는 다음 반복까지 유지되지 않습니다. 반복 전체에 걸쳐 값을 누적하려면 `namespace`에 저장하세요.

```html
{% set totals = namespace(paid=0) %}

{% for order in orders if order.paid %}
    {% set totals.paid = totals.paid + order.total %}
{% endfor %}

Paid: {{ totals.paid }}
```

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages in an application share the same outer structure, such as a header, navigation bar, and footer. Define that shared structure once in a layout template and mark replaceable sections with `block` tags: -->
대부분의 페이지는 헤더, 내비게이션 바, 푸터 같은 외곽 구조를 공유합니다. 레이아웃 템플릿에 한 번 정의하고 교체 가능한 영역을 `block` 태그로 표시하세요.

```html
<!-- resources/views/layouts/app.html -->

<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <title>{% block title %}{% endblock %} - {{ app_name }}</title>
        {{ vite("resources/css/app.css") }}
    </head>
    <body>
        {% block sidebar %}
            <nav><a href="/users">Users</a></nav>
        {% endblock %}

        {% block content %}{% endblock %}
    </body>
</html>
```

<!-- Child views extend the layout with `extends` and override the blocks they need: -->
자식 뷰는 `extends`로 레이아웃을 확장하고 필요한 블록을 재정의합니다.

```html
<!-- resources/views/users/index.html -->

{% extends "layouts.app" %}

{% block title %}Users{% endblock %}

{% block content %}
    <ul>
        {% for user in users %}
            <li>{{ user.name }}</li>
        {% endfor %}
    </ul>
{% endblock %}
```

<!-- Any block a child view doesn't override keeps the layout's default content (`sidebar` above). To keep the layout's content and append to it, call `{{ super() }}` inside the child block: -->
자식 뷰에서 재정의하지 않은 블록은 레이아웃의 기본 콘텐츠(위의 `sidebar`)를 유지합니다. 레이아웃의 콘텐츠를 유지하면서 내용을 추가하려면 자식 블록 안에서 `{{ super() }}`을 호출하세요:

```html
{% block sidebar %}
    {{ super() }}

    <p>Filter users by role.</p>
{% endblock %}
```

<!-- Layouts may extend other layouts, and any named block may be rendered on its own as a [fragment](views.md#rendering-fragments). -->
레이아웃은 다른 레이아웃을 확장할 수 있으며 이름이 있는 블록은 [fragment](views.md#rendering-fragments)로 단독 렌더링할 수 있습니다.

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- To embed one template inside another, use `include`. The included template inherits all variables from the current template: -->
다른 템플릿을 삽입하려면 `include`를 사용하세요. 포함된 템플릿은 현재 템플릿의 모든 변수를 상속합니다.

```html
{% include "partials.nav" %}
```

<!-- To pass additional scoped variables to the included view, wrap it in `with`: -->
포함한 뷰에 추가적인 범위 제한 변수를 전달하려면 `with`로 감싸세요.

```html
{% with heading = "Users" %}
    {% include "partials.header" %}
{% endwith %}
```

<!-- To skip an include silently if the file doesn't exist, add `ignore missing`: `{% include "partials.promo" ignore missing %}`. -->
파일이 없을 때 아무 알림 없이 포함을 건너뛰려면 `ignore missing`을 추가하세요: `{% include "partials.promo" ignore missing %}`.

<a name="components-with-macros"></a>
<!-- ## Components with macros -->
## Components with macros

<!-- When you reuse small UI elements such as buttons or cards across many pages, define them as macros. Macros work like functions that return markup, accept positional or keyword arguments with optional defaults, and can live in a shared template: -->
버튼이나 카드 같은 작은 UI를 여러 페이지에서 재사용한다면 매크로로 정의하세요. 매크로는 마크업을 반환하는 함수처럼 동작하며 기본값을 지정할 수 있는 위치 인수나 키워드 인수를 받고 공유 템플릿에 둘 수 있습니다.

```html
<!-- resources/views/components.html -->

{% macro button(label, type="button", variant="primary") %}
    <button type="{{ type }}" class="button button-{{ variant }}">{{ label }}</button>
{% endmacro %}

{% macro card(title) %}
    <section class="card">
        <h2>{{ title }}</h2>
        {{ caller() }}
    </section>
{% endmacro %}
```

<!-- Import the macros in any template that needs them: -->
필요한 템플릿에서 매크로를 임포트하세요.

```html
{% import "components" as ui %}

{{ ui.button("Save", type="submit") }}

{% call ui.card("Orders") %}
    <p>{{ orders|length }} this week</p>
{% endcall %}
```

<!-- A `call` block passes inner markup to the macro, which renders it where `{{ caller() }}` appears. To import specific macros by name without a namespace, use `{% from "components" import button, card %}`. -->
`call` 블록은 내부 마크업을 매크로에 전달하며 매크로는 `{{ caller() }}` 위치에 렌더링합니다. 네임스페이스 없이 특정 매크로만 가져오려면 `{% from "components" import button, card %}`를 사용하세요.

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- Reusable components often need to accept arbitrary HTML attributes like extra classes or `data-*` attributes. Accept them as an `attrs={}` map and render them with `attributes(..)`. -->
재사용 가능한 컴포넌트는 추가 클래스나 `data-*` 속성과 같은 임의의 HTML 속성을 받아야 하는 경우가 많습니다. 이러한 속성을 `attrs={}` 맵으로 받아 `attributes(..)`으로 렌더링하세요.

<!-- Calling `merge` sets default attributes for the component: `class` and `style` values are merged with the caller's values, while any other caller-supplied attribute overrides its default: -->
`merge`을 호출하면 컴포넌트의 기본 속성이 설정됩니다. `class` 및 `style` 값은 호출자가 전달한 값과 병합되며, 호출자가 전달한 다른 모든 속성은 해당 기본값을 재정의합니다:

```html
<!-- resources/views/components/button.html -->

{% macro button(variant="primary", attrs={}) -%}
    <button {{ attributes(attrs).merge(
        type="button",
        class=[
            "btn",
            {"btn-primary": variant == "primary", "btn-ghost": variant == "ghost"}
        ]
    ) }}>
        {{ caller() }}
    </button>
{%- endmacro %}
```

```html
{% from "components.button" import button %}

{% call button(variant="ghost", attrs={
    "class": "mr-2",
    "type": "submit",
    "data-order": order.id,
    "disabled": not order.can_ship,
}) %}
    Ship order
{% endcall %}
```

```html
<button type="submit" class="btn btn-ghost mr-2" data-order="42" disabled>
    Ship order
</button>
```

<!-- `attributes` escapes strings and numbers automatically. Boolean `true` renders a bare attribute like `disabled`, while `false`, `none`, or missing values omit the attribute. `class` accepts lists and conditional maps (`["btn", {"active": is_active}]`). -->
`attributes`은 문자열과 숫자를 자동으로 이스케이프합니다. 불리언 `true`는 `disabled`처럼 값 없는 속성을 렌더링하며, `false`, `none` 또는 누락된 값은 해당 속성을 생략합니다. `class`는 리스트와 조건부 맵(`["btn", {"active": is_active}]`)을 받습니다.

<!-- For default attributes whose names aren't valid identifiers (like `aria-label`), pass a map as the first argument to `merge`: `.merge({"aria-label": label}, class="icon")`. Attributes also provide these methods: -->
이름이 유효한 식별자가 아닌 기본 속성(예: `aria-label`)의 경우, `merge`의 첫 번째 인수로 맵을 전달하세요: `.merge({"aria-label": label}, class="icon")`. 속성은 다음 메서드도 제공합니다:

<!--
| Method | Description |
| --- | --- |
| `only(..)`, `except(..)` | Keeps only the named attributes, or excludes them: `attributes(attrs).except("id")`. |
| `has(name)` | Returns whether the attribute is present. |
| `get(name)` | Returns the attribute's value, or `none`. |
-->
| 메서드 | 설명 |
| --- | --- |
| `only(..)`, `except(..)` | 지정된 이름의 속성만 유지하거나 제외합니다: `attributes(attrs).except("id")`. |
| `has(name)` | 속성이 존재하는지 여부를 반환합니다. |
| `get(name)` | 속성의 값 또는 `none`을 반환합니다. |

<!-- A component wrapping another component may merge its own defaults and forward the attributes: -->
다른 컴포넌트를 감싸는 컴포넌트는 자체 기본값을 병합하고 속성을 전달할 수 있습니다.

```html
{% macro icon_button(icon, attrs={}) -%}
    {% call button(attrs=attributes(attrs).merge({"aria-label": icon}, class="icon-button")) %}
        <i class="icon-{{ icon }}"></i>
    {% endcall %}
{%- endmacro %}
```

<a name="laravels-helpers"></a>
<!-- ## Laravel's helpers -->
## Laravel's helpers

<!-- Every template includes built-in Laravel helper functions for loading assets, generating URLs, rendering head metadata, protecting forms, and reading session data. -->
모든 템플릿에는 자산 로딩, URL 생성, head 메타데이터 렌더링, 폼 보호, 세션 데이터 읽기를 위한 Laravel 내장 헬퍼 함수가 있습니다.

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- The `vite` function renders script and stylesheet tags for your [Vite](https://vite.dev) entry points. While `npm run dev` is running, the tags point to Vite's development server for hot reloading; otherwise, they point to your production build from `npm run build`: -->
`vite` 함수는 [Vite](https://vite.dev) 진입점의 스크립트와 스타일시트 태그를 렌더링합니다. `npm run dev` 실행 중에는 핫 리로드용 Vite 개발 서버를 가리키고, 그 외에는 `npm run build`의 프로덕션 빌드를 가리킵니다.

```html
<head>
    {{ vite("resources/css/app.css") }}
</head>
```

<!-- Every entry point must be listed in `input` inside `vite.config.ts`. New applications list `resources/js/app.tsx` (which imports `resources/css/app.css` for Inertia pages), so add `resources/css/app.css` to `input` if you load it directly in a server-rendered layout. For React entry points, include `{{ vite_react_refresh() }}` before `{{ vite(...) }}`. -->
모든 진입점은 `vite.config.ts`의 `input`에 있어야 합니다. 새 애플리케이션에는 Inertia 페이지용 `resources/css/app.css`를 임포트하는 `resources/js/app.tsx`가 나열됩니다. 서버 렌더링 레이아웃에서 CSS를 직접 로드하면 `resources/css/app.css`를 `input`에 추가하세요. React 진입점에는 `{{ vite(...) }}` 전에 `{{ vite_react_refresh() }}`를 넣으세요.

<!-- While Vite's dev server is running in debug mode, the browser also reloads automatically when your Rust application restarts with new code. -->
Vite 개발 서버가 디버그 모드로 실행 중이면 Rust 애플리케이션이 새 코드로 다시 시작될 때 브라우저도 자동으로 새로고침됩니다.

<a name="serving-assets-from-a-cdn"></a>
<!-- #### Serving assets from a CDN -->
#### Serving assets from a CDN

<!-- To serve your Vite build from a CDN, set `ASSET_URL` both where you run `npm run build` and where your application runs: -->
CDN에서 Vite 빌드를 제공하려면 `npm run build`을 실행하는 곳과 애플리케이션이 실행되는 곳 모두에서 `ASSET_URL`을 설정합니다:

```ini
ASSET_URL=https://cdn.example.com
```

<!-- Then upload `public/build` to the CDN as `/build`, and keep the manifest on your server too. Your pages load each file from the CDN: -->
그런 다음 `public/build`를 CDN에 `/build`로 업로드하고 매니페스트도 서버에 유지합니다. 페이지는 CDN에서 각 파일을 로드합니다:

```text
https://cdn.example.com/build/assets/app-4f2a.js
```

<!-- The CDN must allow cross-origin requests from your application, or browsers won't run your scripts. -->
CDN은 애플리케이션의 교차 출처 요청을 허용해야 합니다. 그렇지 않으면 브라우저에서 스크립트를 실행하지 않습니다.

<a name="content-security-policy-nonces"></a>
<!-- #### Content Security Policy nonces -->
#### Content Security Policy nonces

<!-- A strict `Content-Security-Policy` header blocks inline scripts and external scripts that do not carry a per-request nonce. To generate a nonce for each request, write a [middleware](middleware.md) that creates a random token, registers it with `view::use_csp_nonce`, and allows the same nonce in the response's `Content-Security-Policy` header: -->
엄격한 `Content-Security-Policy` 헤더는 요청별 nonce가 없는 인라인·외부 스크립트를 차단합니다. 요청마다 nonce를 만들려면 무작위 토큰을 생성하여 `view::use_csp_nonce`에 등록하고 응답의 `Content-Security-Policy` 헤더에서 같은 nonce를 허용하는 [middleware](middleware.md)를 작성하세요.

```rust
use laravel::http::{Next, Request, Response, middleware};
use laravel::view;

#[middleware]
pub async fn csp_headers(request: Request, next: Next) -> Response {
    let nonce = laravel::str::random(32);

    view::use_csp_nonce(&nonce);

    let response = next.run(request).await;

    response.with_header(
        "content-security-policy",
        format!("script-src 'nonce-{nonce}' 'strict-dynamic'; style-src 'nonce-{nonce}'"),
    )
}
```

<!-- Once set, every `<script>` and `<link>` tag that `vite(...)` and `vite_react_refresh()` emit includes `nonce="..."`. Laravel's built-in error pages carry the nonce on their inline styles and scripts as well, so they render under the same policy. For an inline script in a template, such as applying a visitor's theme before the page paints, call `csp_nonce()`: -->
설정한 후에는 `vite(...)`와 `vite_react_refresh()`가 출력하는 모든 `<script>` 및 `<link>` 태그에 `nonce="..."`가 포함됩니다. Laravel의 내장 오류 페이지도 인라인 스타일과 스크립트에 nonce를 포함하므로 동일한 정책에 따라 렌더링됩니다. 페이지가 그려지기 전에 방문자의 테마를 적용하는 경우처럼 템플릿에서 인라인 스크립트를 사용하려면 `csp_nonce()`를 호출합니다:

```html
<script nonce="{{ csp_nonce() }}">
    // Runs only when the nonce matches the response header...
</script>
```

<!-- In a handler or middleware, `view::csp_nonce()` returns the same nonce as an `Option<String>`. -->
핸들러나 미들웨어에서 `view::csp_nonce()`는 같은 nonce를 `Option<String>`으로 반환합니다.

<a name="subresource-integrity"></a>
<!-- #### Subresource integrity -->
#### Subresource integrity

<!-- [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) lets the browser verify that each script and stylesheet matches the exact file your build produced. Vite's default manifest omits integrity hashes, so install `vite-plugin-manifest-sri` to include them: -->
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity)는 브라우저가 스크립트와 스타일시트를 빌드 결과와 정확히 비교하도록 합니다. Vite 기본 매니페스트에는 무결성 해시가 없으므로 `vite-plugin-manifest-sri`를 설치하세요.

```shell
npm install --save-dev vite-plugin-manifest-sri
```

<!-- Add the plugin to your `vite.config.ts`: -->
`vite.config.ts`에 플러그인을 추가하세요.

```ts
import manifestSRI from 'vite-plugin-manifest-sri';

export default defineConfig({
    plugins: [
        // ...
        manifestSRI(),
    ],
});
```

<!-- After your next `npm run build`, every tag that `vite(...)` emits carries its file's `integrity` attribute (for example, `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-..."></script>`). While Vite's development server runs, Laravel omits `integrity` because files change as you save. -->
다음 `npm run build` 이후에는 `vite(...)`이 생성하는 모든 태그에 해당 파일의 `integrity` 속성(예: `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-..."></script>`)이 포함됩니다. Vite 개발 서버가 실행 중일 때는 저장할 때마다 파일이 변경되므로 Laravel이 `integrity`을 생략합니다.

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- The `url` function generates an absolute URL for a path in your application: -->
`url`은 애플리케이션 경로의 절대 URL을 만듭니다.

```html
<a href="{{ url("/about") }}">About us</a>
```

<!-- The `route` function generates a URL for one of your routes by naming its handler's path as printed by `route:list`. The trailing segments are enough (`posts::show` for `app::http::handlers::posts::show`): -->
`route` 함수는 `route:list`이 출력하는 핸들러 경로를 지정하여 라우트의 URL을 생성합니다. 경로의 끝부분만 지정해도 됩니다(`app::http::handlers::posts::show`의 경우 `posts::show`):

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- Positional arguments fill route `{placeholders}` in order, matching [`laravel::url::route`](urls.md#route-parameters). Passing a map or model fills the placeholder with its `id`, or with the column named in the placeholder (`slug` for `{post:slug}`). Keyword arguments fill placeholders by name or append to the query string: -->
위치 인수는 [`laravel::url::route`](urls.md#route-parameters)에 맞춰 라우트의 `{placeholders}`을 순서대로 채웁니다. 맵이나 모델을 전달하면 해당 항목의 `id` 또는 플레이스홀더에 지정된 열의 값(`{post:slug}`의 경우 `slug`)으로 플레이스홀더를 채웁니다. 키워드 인수는 이름으로 플레이스홀더를 채우거나 쿼리 문자열에 추가됩니다:

```html
{{ route("posts::index") }}                  {# http://localhost/posts #}
{{ route("posts::show", post) }}             {# http://localhost/posts/1 #}
{{ route("comments::show", post, comment) }} {# http://localhost/posts/1/comments/2 #}
{{ route("posts::index", page=2) }}          {# http://localhost/posts?page=2 #}
```

<!-- If more than one handler ends with the path you provided, rendering fails with an error listing the matches so you can include more of the module path. -->
지정한 경로로 끝나는 핸들러가 둘 이상이면 일치하는 항목을 나열하는 오류와 함께 렌더링이 실패하므로, 모듈 경로를 더 길게 지정할 수 있습니다.

<!-- To link to an asset shipped by a [package](packages.md#assets), call `vendor_asset`: `{{ vendor_asset("inspire", "inspire.css") }}`. -->
[package](packages.md#assets)에서 제공하는 애셋에 링크하려면 `vendor_asset`을 호출하세요: `{{ vendor_asset("inspire", "inspire.css") }}`.

<!--
> [!WARNING]
> Because template strings aren't checked by the Rust compiler, renaming a handler or module breaks any template that names it. Write HTTP tests that render your views to catch broken route names early.
-->
> [!WARNING]
> 템플릿 문자열은 Rust 컴파일러가 검사하지 않으므로 핸들러나 모듈의 이름을 변경하면 해당 이름을 사용하는 모든 템플릿이 제대로 작동하지 않게 됩니다. 뷰를 렌더링하는 HTTP 테스트를 작성하여 잘못된 라우트 이름을 조기에 발견하세요.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, canonical link, and other [head metadata](head.md): -->
`head`는 페이지 제목, 설명, canonical 링크와 기타 [head metadata](head.md)를 렌더링합니다.

```html
<head>
    <meta charset="utf-8">
    {{ head() }}
</head>
```

<!-- Handlers customize a page's metadata with `head::merge` before returning the view. -->
핸들러는 뷰를 반환하기 전에 `head::merge`로 메타데이터를 지정합니다.

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Forms posting to routes in the `web` group must include the session's [CSRF token](csrf.md). Call `csrf_field()` inside the form to render the hidden `_token` input: -->
`web` 그룹 라우트에 POST하는 폼은 세션의 [CSRF token](csrf.md)을 포함해야 합니다. 폼 안에서 `csrf_field()`로 숨겨진 `_token` 입력을 렌더링하세요.

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- Call `csrf_token()` to output the raw CSRF token string for JavaScript clients sending an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia). -->
`X-CSRF-TOKEN` 헤더를 보내는 JavaScript 클라이언트용 원시 토큰 문자열은 `csrf_token()`으로 출력하세요. 자세한 방법은 [JavaScript and Inertia](csrf.md#javascript-and-inertia)를 참고하세요.

<!-- Because HTML forms only support `GET` and `POST`, include a hidden `_method` field for `PUT`, `PATCH`, and `DELETE` routes using [form method spoofing](routing.md#form-method-spoofing): -->
HTML 폼은 `GET`과 `POST`만 지원하므로 `PUT`, `PATCH`, `DELETE` 라우트에는 [form method spoofing](routing.md#form-method-spoofing)으로 숨겨진 `_method` 필드를 추가하세요.

```html
<form method="POST" action="{{ route("posts::destroy", post) }}">
    {{ csrf_field() }}
    <input type="hidden" name="_method" value="DELETE">

    <button type="submit">Delete post</button>
</form>
```

<a name="validation-errors-and-old-input"></a>
<!-- ### Validation errors and old input -->
### Validation errors and old input

<!-- When a form fails [validation](validation.md#validating-in-a-handler), Laravel redirects back and makes the validation errors and old input available to the view. Call `error(..)` to display a field's first error message (it returns nothing when the field has no errors, so it works in `if` checks too), and call `old(..)` to repopulate what the user typed (falling back to its second argument): -->
폼의 [validation](validation.md#validating-in-a-handler)이 실패하면 Laravel은 이전 페이지로 리디렉션하고 뷰에 오류와 이전 입력을 제공합니다. `error(..)`는 필드의 첫 오류 메시지를 표시하며 오류가 없으면 아무것도 반환하지 않아 `if`에도 쓸 수 있습니다. `old(..)`로 입력을 다시 채우며 값이 없으면 두 번째 인수로 대체합니다.

```html
<input
    name="email"
    value="{{ old("email", user.email) }}"
    class="{{ "invalid" if error("email") }}"
>

{% if error("email") %}
    <p class="error">{{ error("email") }}</p>
{% endif %}
```

<!-- Use "dot" notation for nested fields, like `error("address.city")` and `old("address.city")`. `old` never returns password fields. -->
중첩된 필드에는 `error("address.city")` 및 `old("address.city")`처럼 "점" 표기법을 사용하세요. `old`은 비밀번호 필드를 절대 반환하지 않습니다.

<!-- Every view also receives an `errors` map containing all messages per field. Use it for an error summary (`{% if errors %}`) or to list every error on a field (`{% for message in errors.email %}`). On a [page with several forms](validation.md#pages-with-several-forms), pass the form name to read its errors: `error("email", form="login")`. -->
모든 뷰는 각 필드의 모든 메시지가 담긴 `errors` 맵도 받습니다. 이를 사용하여 오류 요약을 표시하거나(`{% if errors %}`) 필드의 모든 오류를 나열하세요(`{% for message in errors.email %}`). [page with several forms](validation.md#pages-with-several-forms)에서는 폼 이름을 전달하여 해당 폼의 오류를 읽으세요: `error("email", form="login")`.

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- The `session` function reads a key from the [session](session.md), such as a flashed status banner, returning `none` if the key isn't present: -->
`session`은 플래시 상태 배너 등 [session](session.md)의 키를 읽으며 없으면 `none`을 반환합니다.

```html
{% if session("status") %}
    <div class="alert">{{ session("status") }}</div>
{% endif %}
```

<!-- `csrf_token()`, `csrf_field()`, and `session(..)` require a session and work only in views rendered for routes in the `web` group. -->
`csrf_token()`, `csrf_field()`, `session(..)`은 세션이 필요하므로 `web` 그룹 라우트의 뷰에서만 작동합니다.

<a name="filters"></a>
<!-- ## Filters -->
## Filters

<!-- Filters transform values using the `|` operator. They accept optional arguments and chain from left to right: -->
필터는 `|` 연산자로 값을 변환합니다. 선택적 인수를 받으며 왼쪽부터 연결됩니다.

```html
{{ name|title }}
{{ tags|join(", ") }}
{{ users|selectattr("active")|map(attribute="email")|join(", ") }}
```

<a name="available-filters"></a>
<!-- ### Available filters -->
### Available filters

<!-- These are the filters you'll reach for most often. Check out [MiniJinja's filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) for the complete list. -->
자주 사용하는 필터는 다음과 같습니다. 전체 목록은 [MiniJinja's filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html)를 참고하세요.

<!--
| Strings | Description |
| --- | --- |
| `upper`, `lower` | Converts text to uppercase or lowercase. |
| `title`, `capitalize` | Capitalizes each word, or only the first word. |
| `trim` | Strips whitespace from both ends. |
| `replace(from, to)` | Replaces occurrences of text. |
| `split(separator)`, `lines` | Splits a string into a list by separator or by lines. |
| `format(..)` | Fills `%s` placeholders: `"%s of %s"\|format(page, pages)`. |
| `urlencode` | Percent-encodes text for a URL query string. |
-->
| 문자열 | 설명 |
| --- | --- |
| `upper`, `lower` | 텍스트를 대문자 또는 소문자로 변환합니다. |
| `title`, `capitalize` | 각 단어 또는 첫 번째 단어만 첫 글자를 대문자로 바꿉니다. |
| `trim` | 양쪽 끝의 공백을 제거합니다. |
| `replace(from, to)` | 일치하는 텍스트를 바꿉니다. |
| `split(separator)`, `lines` | 구분자 또는 줄을 기준으로 문자열을 분할하여 리스트로 만듭니다. |
| `format(..)` | `%s` 자리 표시자를 채웁니다: `"%s of %s"\|format(page, pages)`. |
| `urlencode` | URL 쿼리 문자열에 사용할 텍스트를 퍼센트 인코딩합니다. |

<!--
| Lists | Description |
| --- | --- |
| `length`, `count` | Returns the number of items (also works on strings and maps). |
| `join(separator)` | Joins items into a single string. |
| `first`, `last` | Returns the first or last item. |
| `min`, `max`, `sum` | Returns the smallest, largest, or total value. |
| `sort`, `reverse`, `unique` | Sorts, reverses, or deduplicates items (`sort(attribute="name")` sorts by field). |
| `map(attribute=..)` | Extracts a field from each item (`users\|map(attribute="email")`), or applies a filter (`map("upper")`). |
| `select(test)`, `reject(test)` | Keeps or drops items matching a test: `numbers\|select("odd")`. |
| `selectattr(field)`, `rejectattr(field)` | Keeps or drops items whose field is truthy or passes a test: `users\|selectattr("role", "eq", "admin")`. |
| `groupby(field)` | Groups items by field into objects with `grouper` and `list`. |
| `batch(size)`, `slice(count)` | Splits a list into fixed-size rows or a given number of columns. |
-->
| 목록 | 설명 |
| --- | --- |
| `length`, `count` | 항목 수를 반환합니다(문자열과 맵에서도 작동합니다). |
| `join(separator)` | 항목들을 하나의 문자열로 결합합니다. |
| `first`, `last` | 첫 번째 또는 마지막 항목을 반환합니다. |
| `min`, `max`, `sum` | 최솟값, 최댓값 또는 합계를 반환합니다. |
| `sort`, `reverse`, `unique` | 항목을 정렬하거나, 순서를 뒤집거나, 중복을 제거합니다(`sort(attribute="name")`는 필드를 기준으로 정렬합니다). |
| `map(attribute=..)` | 각 항목에서 필드를 추출하거나(`users\|map(attribute="email")`), 필터를 적용합니다(`map("upper")`). |
| `select(test)`, `reject(test)` | 조건에 맞는 항목을 유지하거나 제거합니다: `numbers\|select("odd")`. |
| `selectattr(field)`, `rejectattr(field)` | 필드가 참으로 평가되거나 테스트를 통과하는 항목을 유지하거나 제외합니다: `users\|selectattr("role", "eq", "admin")`. |
| `groupby(field)` | 필드를 기준으로 항목을 그룹화하여 `grouper` 및 `list`이 있는 객체로 만듭니다. |
| `batch(size)`, `slice(count)` | 목록을 고정 크기의 행 또는 지정된 수의 열로 나눕니다. |

<!--
| Numbers | Description |
| --- | --- |
| `round(precision)` | Rounds to a number of decimal places: `price\|round(2)`. |
| `abs` | Returns the absolute value. |
| `int`, `float` | Converts to an integer or floating-point number. |
-->
| 숫자 | 설명 |
| --- | --- |
| `round(precision)` | 지정된 소수 자릿수로 반올림합니다: `price\|round(2)`. |
| `abs` | 절댓값을 반환합니다. |
| `int`, `float` | 정수 또는 부동소수점 숫자로 변환합니다. |

<!--
| Dates | Description |
| --- | --- |
| `date(format)` | Formats a date in UTC using [strftime syntax](https://docs.rs/jiff/latest/jiff/fmt/strtime/): `created_at\|date` renders `October 5, 2026`, and `created_at\|date("%b %-d, %H:%M")` renders `Oct 5, 14:30`. Pass `tz="America/Chicago"` for another timezone. |
| `for_humans` | Formats a relative time like `3 minutes ago` or `in 2 hours`, measured from [`laravel::now()`](time.md#the-current-time). |
| `compact_for_humans` | Abbreviates the unit in a relative time: `{{ post.created_at\|compact_for_humans }}` renders `3m ago` instead of `3 minutes ago`. |
-->
| 날짜 | 설명 |
| --- | --- |
| `date(format)` | [strftime syntax](https://docs.rs/jiff/latest/jiff/fmt/strtime/)을 사용하여 UTC 날짜의 형식을 지정합니다: `created_at\|date`는 `October 5, 2026`을 렌더링하고, `created_at\|date("%b %-d, %H:%M")`는 `Oct 5, 14:30`를 렌더링합니다. 다른 시간대를 사용하려면 `tz="America/Chicago"`을 전달하세요. |
| `for_humans` | [`laravel::now()`](time.md#the-current-time)을 기준으로 측정한 상대 시간을 `3 minutes ago` 또는 `in 2 hours`와 같은 형식으로 표시합니다. |
| `compact_for_humans` | 상대 시간의 단위를 축약합니다: `{{ post.created_at\|compact_for_humans }}`은 `3 minutes ago` 대신 `3m ago`를 표시합니다. |

<!-- These filters accept ISO date and timestamp strings serialized by your models (for example, `2026-10-05T14:30:00Z` and `2026-10-05`). -->
이 필터들은 모델에서 직렬화한 ISO 날짜 및 타임스탬프 문자열(예: `2026-10-05T14:30:00Z` 및 `2026-10-05`)을 받습니다.

<!--
| Maps | Description |
| --- | --- |
| `items` | Returns key-value pairs for iterating in a loop. |
| `dictsort` | Returns key-value pairs sorted by key. |
-->
| 맵 | 설명 |
| --- | --- |
| `items` | 루프에서 반복할 수 있도록 키-값 쌍을 반환합니다. |
| `dictsort` | 키를 기준으로 정렬된 키-값 쌍을 반환합니다. |

<!--
| Other | Description |
| --- | --- |
| `default(value)`, `d(value)` | Returns a fallback when a variable is undefined. |
| `safe` | Marks a value as trusted HTML so it isn't escaped. |
| `escape`, `e` | Escapes a value immediately. |
| `js` | Encodes a value safely for [scripts and quoted attributes](#passing-data-to-scripts). |
| `tojson` | Serializes a value as JSON. |
| `pprint` | Pretty-prints a value for debugging. |
-->
| 기타 | 설명 |
| --- | --- |
| `default(value)`, `d(value)` | 변수가 정의되지 않은 경우 대체 값을 반환합니다. |
| `safe` | 값을 신뢰할 수 있는 HTML로 표시하여 이스케이프되지 않도록 합니다. |
| `escape`, `e` | 값을 즉시 이스케이프합니다. |
| `js` | [scripts and quoted attributes](#passing-data-to-scripts)에 사용할 수 있도록 값을 안전하게 인코딩합니다. |
| `tojson` | 값을 JSON으로 직렬화합니다. |
| `pprint` | 디버깅을 위해 값을 보기 좋게 출력합니다. |

<a name="custom-filters-and-functions"></a>
<!-- ### Custom filters and functions -->
### Custom filters and functions

<!-- When the built-in filters don't cover what you need, register your own inside `with_views` in `src/app.rs` using `views.minijinja(...)`. Each filter or function is a regular Rust function or closure: -->
내장 필터로 부족하면 `src/app.rs`의 `with_views` 안에서 `views.minijinja(...)`로 직접 등록하세요. 각 필터나 함수는 일반 Rust 함수나 클로저입니다.

```rust
use laravel::prelude::*;

Application::configure()
    .with_views(|views, _| {
        views.minijinja(|environment| {
            environment.add_filter("money", |cents: i64| {
                format!("${}.{:02}", cents / 100, cents % 100)
            });

            environment.add_function("year", || laravel::now().year());
        });
    })
```

```html
{{ order.total|money }} &copy; {{ year() }}
```

<!-- A package may register custom filters and functions by calling `app.views().minijinja(...)` inside its [service provider's](packages.md#service-providers) `register` method. Laravel re-exports MiniJinja at `laravel::view::minijinja` for types such as `Value`, and the [`minijinja-contrib`](https://docs.rs/minijinja-contrib) crate provides additional filters like `truncate` and `wordcount`. -->
패키지는 [service provider's](packages.md#service-providers) `register` 메서드에서 `app.views().minijinja(...)`를 호출해 사용자 정의 필터와 함수를 등록할 수 있습니다. Laravel은 `Value` 같은 타입을 위해 MiniJinja를 `laravel::view::minijinja`에 재노출하며, [`minijinja-contrib`](https://docs.rs/minijinja-contrib)는 `truncate`, `wordcount` 같은 추가 필터를 제공합니다.

<a name="functions"></a>
<!-- ## Functions -->
## Functions

<!-- In addition to [Laravel's helpers](#laravels-helpers) and `feature(..)` for [feature flags](feature-flags.md#sharing-features-with-pages), MiniJinja provides these built-in functions: -->
[Laravel's helpers](#laravels-helpers)와 [feature flags](feature-flags.md#sharing-features-with-pages)용 `feature(..)` 외에 MiniJinja는 다음 내장 함수를 제공합니다.

<!--
| Function | Description |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | Generates a sequence of numbers: `{% for i in range(1, 6) %}`. |
| `dict(..)` | Builds a map from keyword arguments: `dict(size="large", color="red")`. |
| `namespace(..)` | Creates a mutable object for [updating values inside loops](#setting-variables). |
| `debug()` | Outputs all variables in scope for [debugging templates](#debugging-templates). |
-->
| 함수 | 설명 |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | 숫자 시퀀스를 생성합니다: `{% for i in range(1, 6) %}`. |
| `dict(..)` | 키워드 인수로 맵을 만듭니다: `dict(size="large", color="red")`. |
| `namespace(..)` | [updating values inside loops](#setting-variables)에 사용할 가변 객체를 생성합니다. |
| `debug()` | [debugging templates](#debugging-templates)의 스코프에 있는 모든 변수를 출력합니다. |

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- Adding `-` inside a tag's delimiter strips surrounding whitespace (including newlines) on that side: -->
태그 구분자 안에 `-`를 추가하면 해당 쪽의 주변 공백과 줄바꿈을 제거합니다.

```html
<ul>
    {%- for item in items %}
    <li>{{ item }}</li>
    {%- endfor %}
</ul>
```

<a name="debugging-templates"></a>
<!-- ## Debugging templates -->
## Debugging templates

<!-- A template that fails to render (for example, one referencing a misspelled variable) produces a server error. In [debug mode](errors.md#debug-mode), the error page highlights the template's file, line, and surrounding source. -->
렌더링에 실패하는 템플릿(예: 철자가 잘못된 변수를 참조하는 템플릿)은 서버 오류를 발생시킵니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지에 템플릿의 파일, 줄, 주변 소스가 강조 표시됩니다.

<!-- To inspect every variable currently available in a template, output `debug()`: -->
템플릿에서 현재 사용할 수 있는 모든 변수를 확인하려면 `debug()`를 출력하세요:

```html
<pre>{{ debug() }}</pre>
```
