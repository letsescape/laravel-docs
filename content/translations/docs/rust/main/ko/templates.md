<!-- # Templates -->
# Templates

<!--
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
    - [Session data](#session-data)
- [Filters](#filters)
    - [Available filters](#available-filters)
    - [Custom filters and functions](#custom-filters-and-functions)
- [Checking values](#checking-values)
- [Functions](#functions)
- [Whitespace control](#whitespace-control)
- [What isn't supported](#what-isnt-supported)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
-->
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
    - [Session data](#session-data)
- [Filters](#filters)
    - [Available filters](#available-filters)
    - [Custom filters and functions](#custom-filters-and-functions)
- [Checking values](#checking-values)
- [Functions](#functions)
- [Whitespace control](#whitespace-control)
- [What isn't supported](#what-isnt-supported)
- [Debugging templates](#debugging-templates)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most pages need more than fixed HTML. An orders page lists the signed-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are templates written in [Jinja](https://jinja.palletsprojects.com)'s syntax and rendered by [MiniJinja](https://docs.rs/minijinja), with loops, layouts, filters, and reusable components for that work. -->
대부분의 페이지에는 고정된 HTML 이상의 기능이 필요합니다. 주문 페이지는 로그인한 사용자의 주문 목록을 보여주고, 가입 양식은 마지막 제출에서 발생한 오류를 표시하며, 모든 페이지는 같은 헤더와 푸터를 공유합니다. Laravel의 [views](views.md)는 [Jinja](https://jinja.palletsprojects.com)의 문법으로 작성되고 [MiniJinja](https://docs.rs/minijinja)로 렌더링되는 템플릿으로, 이러한 작업을 위한 반복문, 레이아웃, 필터, 재사용 가능한 컴포넌트를 제공합니다.

<!-- This page covers what you'll use day to day. To learn where views live and how a handler renders one, see [Views](views.md). For the rest of the syntax, see MiniJinja's [syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html). -->
이 페이지에서는 일상적으로 사용할 내용을 다룹니다. 뷰가 어디에 있고 핸들러가 뷰를 어떻게 렌더링하는지 알아보려면 [Views](views.md)를 참고하세요. 나머지 문법은 MiniJinja의 [syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html)를 참고하세요.

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display the data given to a view, wrap it in curly braces. If a handler renders `view("welcome", data! { name => "Samantha" })`, the view may display the name like this: -->
뷰에 전달된 데이터를 표시하려면 중괄호로 감싸세요. 핸들러가 `view("welcome", data! { name => "Samantha" })`를 렌더링한다면, 뷰에서 다음과 같이 이름을 표시할 수 있습니다:

```html
<h1>Hello, {{ name }}</h1>
```

<!-- Any [expression](#expressions) works between the braces, such as a value transformed by a [filter](#filters): -->
중괄호 안에는 [filter](#filters)로 변환한 값처럼 어떤 [expression](#expressions)든 사용할 수 있습니다:

```html
Hello, {{ name|upper }}. You have {{ orders|length }} orders.
```

<!-- Every view may also display `app_name` and `app_url`, which hold your `APP_NAME` and `APP_URL`. Data with the same name replaces them. -->
모든 뷰에서 `app_name`와 `app_url`도 표시할 수 있으며, 여기에는 각각 `APP_NAME`와 `APP_URL`가 들어 있습니다. 같은 이름의 데이터가 있으면 이들을 대체합니다.

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value you display is escaped for HTML, so a comment that contains a `<script>` tag shows as text and never runs. A value of `None` displays nothing, and booleans display as `true` and `false`, as in `aria-expanded="{{ open }}"`. -->
표시하는 모든 값은 HTML용으로 이스케이프되므로, `<script>` 태그가 포함된 댓글은 텍스트로 표시되며 절대 실행되지 않습니다. `None` 값은 아무것도 표시하지 않으며, 불리언은 `aria-expanded="{{ open }}"`에서처럼 `true`와 `false`로 표시됩니다.

<!-- To display a value without escaping it, use the `safe` filter: -->
값을 이스케이프하지 않고 표시하려면 `safe` 필터를 사용하세요:

```html
<article>{{ post.body_html|safe }}</article>
```

<!--
> [!WARNING]
> Display only data you trust this way, since anything a user typed could inject scripts into your page. For markup your handler builds, prefer passing it with [`with_html`](views.md#passing-markup).
-->
> [!WARNING]
> 사용자가 입력한 내용으로 페이지에 스크립트가 삽입될 수 있으므로, 이 방식으로는 신뢰할 수 있는 데이터만 표시하세요. 핸들러에서 생성하는 마크업은 [`with_html`](views.md#passing-markup)로 전달하는 것이 좋습니다.

<!-- Lists and maps display in a debugging form, such as `["a", "b"]`. To display one as readable text, join it: `{{ tags|join(", ") }}`. -->
리스트와 맵은 `["a", "b"]`와 같은 디버깅용 형식으로 표시됩니다. 읽기 쉬운 텍스트로 표시하려면 요소를 연결하세요: `{{ tags|join(", ") }}`.

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- Displaying or looping over a variable the view wasn't given is an error, not an empty string. To check for data that may be missing, use `is defined`: -->
뷰에 전달되지 않은 변수를 표시하거나 순회하면 빈 문자열이 되는 것이 아니라 오류가 발생합니다. 누락되었을 수 있는 데이터를 확인하려면 `is defined`를 사용하세요:

```html
{% if user is defined %}
    Hello, {{ user.name }}
{% else %}
    Hello, guest
{% endif %}
```

<!-- `is defined` counts a value of `None` as defined, so write `{% if user is defined and user is not none %}` when the value may be either. A bare `{% if user %}` works too, but it's also false for an empty string, zero, or an empty list. -->
`is defined`는 `None` 값도 정의된 것으로 간주하므로, 값이 두 경우 중 하나일 수 있다면 `{% if user is defined and user is not none %}`를 작성하세요. 단순히 `{% if user %}`만 사용해도 되지만, 빈 문자열, 0 또는 빈 리스트에 대해서도 거짓으로 평가됩니다.

<!-- To fall back to a value instead, use the `default` filter: -->
대신 대체 값을 사용하려면 `default` 필터를 사용하세요:

```html
<title>{{ title|default(app_name) }}</title>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, such as the points of a chart. To hand data to JavaScript, use the `js` filter. It's safe in scripts and in quoted attributes, such as Alpine's `x-data`. Always quote the attribute: -->
페이지의 스크립트에 차트의 데이터 포인트와 같은 핸들러 데이터가 필요한 경우가 있습니다. JavaScript에 데이터를 전달하려면 `js` 필터를 사용하세요. 스크립트와 Alpine의 `x-data`처럼 따옴표로 감싼 속성에서 안전하게 사용할 수 있습니다. 속성값은 항상 따옴표로 감싸세요:

```html
<div x-data="{ points: {{ points|js }} }"></div>

<script>
    const points = {{ points|js }};
</script>
```

<!--
> [!WARNING]
> Don't use `tojson` in a double-quoted attribute. It doesn't escape double quotes, so your data could add attributes of its own. Use `js`, or put `tojson` in a single-quoted attribute, as in `data-points='{{ points|tojson }}'`.
-->
> [!WARNING]
> 큰따옴표로 감싼 속성에는 `tojson`를 사용하지 마세요. 큰따옴표를 이스케이프하지 않으므로 데이터가 자체적으로 속성을 추가할 수 있습니다. `js`를 사용하거나, `data-points='{{ points|tojson }}'`처럼 작은따옴표로 감싼 속성에 `tojson`를 넣으세요.

<a name="raw-blocks"></a>
<!-- ### Raw blocks -->
### Raw blocks

<!-- Some JavaScript frameworks display values with the same curly braces. To leave that markup for the framework, wrap it in a `raw` block, and the template outputs it as it is: -->
일부 JavaScript 프레임워크는 동일한 중괄호로 값을 표시합니다. 해당 마크업을 프레임워크가 처리하도록 남겨 두려면 `raw` 블록으로 감싸세요. 그러면 템플릿이 이를 그대로 출력합니다:

```html
{% raw %}
    <div>Hello, {{ name }}.</div>
{% endraw %}
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- Comments stay out of the rendered HTML: -->
주석은 렌더링된 HTML에 포함되지 않습니다:

```html
{# This comment won't be in the page. #}
```

<a name="expressions"></a>
<!-- ## Expressions -->
## Expressions

<a name="values-fields-and-items"></a>
<!-- ### Values, fields, and items -->
### Values, fields, and items

<!-- Strings take either kind of quote, and you write lists and maps as in JSON: -->
문자열에는 작은따옴표나 큰따옴표를 사용할 수 있으며, 리스트와 맵은 JSON과 같은 방식으로 작성합니다:

```html
{{ "Hello" }} {{ 'world' }} {{ 42 }} {{ 3.14 }} {{ true }} {{ none }}

{% set colors = ["red", "green"] %}
{% set sizes = {"small": 12, "large": 18} %}
```

<!-- Reach a field with a dot, or with brackets when its name isn't a valid identifier. Reach a list item by its index, where negative indexes count from the end, and a slice by a range: -->
필드에는 점으로 접근하거나, 필드 이름이 유효한 식별자가 아닌 경우 대괄호로 접근합니다. 리스트 항목에는 인덱스로 접근하며, 음수 인덱스는 끝에서부터 셉니다. 슬라이스에는 범위로 접근합니다:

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
| Operators | |
| --- | --- |
| `+` `-` `*` `/` `%` | Arithmetic: `10 / 4` is `2.5`. |
| `//` `**` | Division rounded down, and powers: `7 // 2` is `3`, `2 ** 3` is `8`. |
| `==` `!=` `<` `<=` `>` `>=` | Comparison. |
| `and` `or` `not` | Logic. |
| `in` | Membership in a list, string, or map: `"admin" in roles`. |
| `~` | Joins values as strings: `"Order #" ~ order.id`. |
| `x if condition else y` | A conditional value: `{{ "Active" if user.active else "Inactive" }}`. |
| `x is test` | A [test](#checking-values), such as `count is odd`. |
| `x\|filter` | A [filter](#filters), such as `name\|upper`. |
-->
| 연산자 | |
| --- | --- |
| `+` `-` `*` `/` `%` | 산술: `10 / 4`은(는) `2.5`입니다. |
| `//` `**` | 내림 나눗셈과 거듭제곱: `7 // 2`는 `3`이고, `2 ** 3`는 `8`입니다. |
| `==` `!=` `<` `<=` `>` `>=` | 비교. |
| `and` `or` `not` | 논리. |
| `in` | 리스트, 문자열 또는 맵에 포함되는지 확인: `"admin" in roles`. |
| `~` | 값을 문자열로 연결합니다: `"Order #" ~ order.id`. |
| `x if condition else y` | 조건부 값: `{{ "Active" if user.active else "Inactive" }}`. |
| `x is test` | `count is odd`와 같은 [test](#checking-values). |
| `x\|filter` | `name\|upper`와 같은 [filter](#filters). |

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- `if`, `elif`, and `else` choose what to render: -->
`if`, `elif`, `else`는 렌더링할 내용을 선택합니다:

```html
{% if orders|length == 1 %}
    You have one order.
{% elif orders %}
    You have {{ orders|length }} orders.
{% else %}
    You haven't ordered anything yet.
{% endif %}
```

<!-- To render something unless a condition holds, use `not`, as in `{% if not user.verified %}`. -->
조건이 충족되지 않을 때 무언가를 렌더링하려면 `{% if not user.verified %}`처럼 `not`를 사용하세요.

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- `for` loops over a list. Its `else` branch renders when there's nothing to loop over: -->
`for`는 리스트를 순회합니다. 순회할 항목이 없으면 `else` 분기가 렌더링됩니다:

```html
<ul>
    {% for user in users %}
        <li>{{ user.name }}</li>
    {% else %}
        <li>No users.</li>
    {% endfor %}
</ul>
```

<!-- To loop over a map, use the `items` filter to get its keys and values together: -->
맵을 순회하려면 `items` 필터를 사용해 키와 값을 함께 가져오세요:

```html
{% for name, score in scores|items %}
    {{ name }}: {{ score }}
{% endfor %}
```

<!-- A loop may skip items with a condition. `{% continue %}` moves on to the next item, and `{% break %}` ends the loop: -->
반복문은 조건에 따라 항목을 건너뛸 수 있습니다. `{% continue %}`는 다음 항목으로 넘어가고, `{% break %}`는 반복문을 종료합니다:

```html
{% for user in users if user.active %}
    {% if loop.index > 10 %}{% break %}{% endif %}

    <li>{{ user.name }}</li>
{% endfor %}
```

<a name="the-loop-variable"></a>
<!-- ### The loop variable -->
### The loop variable

<!-- Inside a loop, the `loop` variable describes the current iteration: -->
반복문 안에서 `loop` 변수는 현재 반복에 대한 정보를 제공합니다:

<!--
| Property | |
| --- | --- |
| `loop.index` | The current iteration, starting at 1. |
| `loop.index0` | The current index, starting at 0. |
| `loop.revindex`, `loop.revindex0` | The iterations remaining, counting down to 1, or to 0. |
| `loop.first`, `loop.last` | Whether this is the first, or the last, iteration. |
| `loop.length` | The number of items. |
| `loop.previtem`, `loop.nextitem` | The previous and next items, undefined at either end. |
| `loop.cycle(..)` | Cycles through its arguments, as in `loop.cycle("odd", "even")`. |
| `loop.changed(..)` | Whether its argument differs from the last iteration's, such as for a group heading. |
-->
| 속성 | |
| --- | --- |
| `loop.index` | 1부터 시작하는 현재 반복 횟수입니다. |
| `loop.index0` | 0부터 시작하는 현재 인덱스. |
| `loop.revindex`, `loop.revindex0` | 1 또는 0까지 감소하는 남은 반복 횟수입니다. |
| `loop.first`, `loop.last` | 첫 번째 또는 마지막 반복인지 여부. |
| `loop.length` | 항목 수. |
| `loop.previtem`, `loop.nextitem` | 이전 항목과 다음 항목으로, 양쪽 끝에서는 각각 정의되지 않습니다. |
| `loop.cycle(..)` | `loop.cycle("odd", "even")`에서처럼 인수를 순환합니다. |
| `loop.changed(..)` | 그룹 제목 등에 사용할 수 있도록, 인수가 이전 반복의 인수와 다른지 여부. |

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- `set` assigns a variable: -->
`set`는 변수에 값을 할당합니다:

```html
{% set total = orders|map(attribute="total")|sum %}
```

<!-- A block form captures rendered markup: -->
블록 형식은 렌더링된 마크업을 캡처합니다:

```html
{% set greeting %}Welcome back, {{ user.name }}!{% endset %}
```

<!-- `with` sets variables for its block only: -->
`with`는 해당 블록에서만 사용할 변수를 설정합니다:

```html
{% with heading = "Users", count = users|length %}
    <h2>{{ heading }} ({{ count }})</h2>
{% endwith %}
```

<!-- A variable set inside a loop is forgotten when the iteration ends. To keep a running total, set it on a `namespace`: -->
루프 안에서 설정한 변수는 해당 반복이 끝나면 사라집니다. 누적 합계를 유지하려면 `namespace`에 설정하세요:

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

<!-- Most pages share the same structure, such as a header, a navigation bar, and a footer. Repeating that markup in every view would mean editing every view to change it. Instead, define the structure once as a layout, with `block` tags that mark the parts each page fills in: -->
대부분의 페이지는 헤더, 탐색 모음, 푸터와 같은 공통 구조를 가집니다. 모든 뷰에서 이 마크업을 반복하면 이를 변경할 때 모든 뷰를 수정해야 합니다. 대신 각 페이지가 채울 부분을 표시하는 `block` 태그를 사용하여 구조를 레이아웃으로 한 번만 정의하세요:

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

<!-- A page extends the layout and fills its blocks: -->
페이지는 레이아웃을 확장하고 해당 블록을 채웁니다:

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

<!-- A block the page doesn't fill keeps the layout's content, as `sidebar` does here. To keep the layout's content and add to it, display `{{ super() }}` in the page's block: -->
페이지가 채우지 않은 블록은 레이아웃의 내용을 유지하며, 여기서는 `sidebar`가 이에 해당합니다. 레이아웃의 내용을 유지하면서 내용을 추가하려면 페이지의 블록 안에서 `{{ super() }}`를 출력하세요:

```html
{% block sidebar %}
    {{ super() }}

    <p>Filter users by role.</p>
{% endblock %}
```

<!-- Layouts may extend other layouts, and you may render any block on its own as a [fragment](views.md#rendering-fragments). -->
레이아웃은 다른 레이아웃을 확장할 수 있으며, 어떤 블록이든 [fragment](views.md#rendering-fragments)로 단독 렌더링할 수 있습니다.

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- To include one view in another, use `include`. The included view sees the same data: -->
한 뷰에 다른 뷰를 포함하려면 `include`를 사용하세요. 포함된 뷰에서도 동일한 데이터에 접근할 수 있습니다:

```html
{% include "partials.nav" %}
```

<!-- To give it data of its own, wrap it in `with`: -->
포함된 뷰에 별도의 데이터를 전달하려면 `with`로 감싸세요:

```html
{% with heading = "Users" %}
    {% include "partials.header" %}
{% endwith %}
```

<!-- To include a view that may not exist, add `ignore missing`, as in `{% include "partials.promo" ignore missing %}`. -->
존재하지 않을 수도 있는 뷰를 포함하려면 `{% include "partials.promo" ignore missing %}`처럼 `ignore missing`를 추가하세요.

<a name="components-with-macros"></a>
<!-- ## Components with macros -->
## Components with macros

<!-- Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Macros are pieces of markup that take arguments, so you write each piece once and use it as a component. Arguments may have defaults, and you may pass them by position or by name. Define your macros in their own view: -->
대부분의 애플리케이션은 버튼이나 카드 같은 작은 마크업 조각을 여러 페이지에서 반복해서 사용합니다. 매크로는 인수를 받는 마크업 조각이므로, 각 조각을 한 번 작성하고 컴포넌트로 사용할 수 있습니다. 인수에는 기본값을 지정할 수 있으며, 위치나 이름으로 전달할 수 있습니다. 매크로를 별도의 뷰에 정의하세요:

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

<!-- Then import them in each view that uses them: -->
그런 다음 매크로를 사용하는 각 뷰에서 가져오세요:

```html
{% import "components" as ui %}

{{ ui.button("Save", type="submit") }}

{% call ui.card("Orders") %}
    <p>{{ orders|length }} this week</p>
{% endcall %}
```

<!-- `call` passes markup to a macro, which displays it with `caller()`. To import macros by name, use `from`, as in `{% from "components" import button, card %}`. -->
`call`는 매크로에 마크업을 전달하고, 매크로는 `caller()`로 이를 표시합니다. 매크로를 이름으로 가져오려면 `{% from "components" import button, card %}`처럼 `from`를 사용하세요.

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take them as a map, and display them with `attributes(..)`. A map is needed because a macro accepts only the arguments it names, and names like `data-order` can't be arguments. -->
컴포넌트는 클래스나 `data-` 속성과 같은 추가 HTML 속성을 받아야 하는 경우가 많습니다. 이러한 속성을 맵으로 받아 `attributes(..)`로 표시하세요. 매크로는 명시한 이름의 인수만 받을 수 있고 `data-order` 같은 이름은 인수로 사용할 수 없으므로 맵이 필요합니다.

<!-- The `merge` method sets the component's defaults. It adds a given `class` or `style` to the default, and any other given attribute replaces its default: -->
`merge` 메서드는 컴포넌트의 기본값을 설정합니다. 전달된 `class` 또는 `style`는 기본값에 추가하고, 그 외에 전달된 속성은 해당 기본값을 대체합니다:

```html
<!-- resources/views/components/button.html -->

{% macro button(variant="primary", attrs={}) -%}
    <button {{ attributes(attrs).merge(type="button", class=["btn", {"btn-primary": variant == "primary", "btn-ghost": variant == "ghost"}]) }}>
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

<!-- `attributes` escapes text and numbers. `true` displays the bare name, as in `disabled`, and `false`, `none`, or a missing value leaves the attribute out. `class` may be a list of classes and maps of classes to conditions, as in `["btn", {"active": is_active}]`. -->
`attributes`는 텍스트와 숫자를 이스케이프합니다. `true`는 `disabled`처럼 이름만 표시하며, `false`, `none` 또는 값이 없는 경우에는 속성을 생략합니다. `class`는 `["btn", {"active": is_active}]`처럼 클래스와 클래스를 조건에 매핑하는 맵으로 구성된 목록일 수 있습니다.

<!-- For defaults whose names aren't valid arguments, pass `merge` a map first, as in `.merge({"aria-label": label}, class="icon")`. Attributes also have these methods: -->
이름이 유효한 인자가 아닌 기본값의 경우, `.merge({"aria-label": label}, class="icon")`처럼 `merge`에 맵을 먼저 전달하세요. 속성에는 다음 메서드도 있습니다:

<!--
| Method | |
| --- | --- |
| `only(..)`, `except(..)` | Only the attributes with the given names, or all but them: `attributes(attrs).except("id")`. |
| `has(name)` | Whether there's an attribute with the name. |
| `get(name)` | An attribute's value, or `none`. |
-->
| 메서드 | |
| --- | --- |
| `only(..)`, `except(..)` | 지정된 이름의 속성만 포함하거나, 해당 속성을 제외한 모든 속성 포함: `attributes(attrs).except("id")`. |
| `has(name)` | 해당 이름의 속성이 있는지 여부. |
| `get(name)` | 속성의 값 또는 `none`. |

<!-- A component built on another may add to its attributes and pass them along: -->
다른 컴포넌트를 기반으로 만든 컴포넌트는 속성을 추가하여 전달할 수 있습니다:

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

<!-- Every template has functions for the work most pages share, such as loading assets, linking to routes, and protecting forms. -->
모든 템플릿에는 에셋 로드, 라우트 링크 생성, 폼 보호 등 대부분의 페이지에서 공통으로 수행하는 작업을 위한 함수가 있습니다.

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- The `vite` function renders the tags for your [Vite](https://vite.dev) entry points. While `npm run dev` runs, the tags point at the dev server for hot reloading. Otherwise, they point at your build from `npm run build`: -->
`vite` 함수는 [Vite](https://vite.dev) 진입점의 태그를 렌더링합니다. `npm run dev`가 실행되는 동안 태그는 핫 리로딩을 위해 개발 서버를 가리킵니다. 그렇지 않으면 `npm run build`의 빌드 결과물을 가리킵니다:

```html
<head>
    {{ vite("resources/css/app.css") }}
</head>
```

<!-- Each entry point must be listed in `input` in `vite.config.ts`. The skeleton lists only `resources/js/app.tsx`, which imports `resources/css/app.css` for its Inertia pages. To load the stylesheet on its own in a layout, add it to `input` too. For React, put `{{ vite_react_refresh() }}` before the `vite` call. -->
각 진입점은 `vite.config.ts`의 `input`에 나열되어 있어야 합니다. 스켈레톤에는 `resources/js/app.tsx`만 나열되어 있으며, 이 파일은 Inertia 페이지를 위해 `resources/css/app.css`를 가져옵니다. 레이아웃에서 스타일시트를 단독으로 로드하려면 `input`에도 추가하세요. React의 경우 `vite` 호출 앞에 `{{ vite_react_refresh() }}`를 넣으세요.

<!-- While the dev server runs in debug mode, the page also reloads after your application restarts with new code. -->
개발 서버가 디버그 모드로 실행되는 동안에는 애플리케이션이 새 코드로 다시 시작된 후에도 페이지가 새로고침됩니다.

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- The `url` function generates a full URL to a path in your application: -->
`url` 함수는 애플리케이션 내 경로의 전체 URL을 생성합니다:

```html
<a href="{{ url("/about") }}">About us</a>
```

<!-- `route` generates the URL of one of your routes. A template can't refer to a Rust function, so name the route's handler by its path, as `route:list` prints it. The last segments are enough, such as `posts::show` for `app::http::handlers::posts::show`: -->
`route`는 라우트 중 하나의 URL을 생성합니다. 템플릿은 Rust 함수를 참조할 수 없으므로, `route:list`가 출력하는 경로로 라우트의 핸들러를 지정하세요. `app::http::handlers::posts::show`에 대해 `posts::show`를 사용하는 것처럼 마지막 경로 세그먼트만으로도 충분합니다:

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- Arguments fill the route's `{placeholders}` in order, as with [`laravel::url::route`](urls.md#route-parameters). A map, such as a post, fills a placeholder with its `id`, or with the field the placeholder names, such as `slug` for `{post:slug}`. To use another field, pass it yourself, such as `post.slug`. Keyword arguments fill placeholders by name, or go into the query string: -->
인수는 [`laravel::url::route`](urls.md#route-parameters)와 마찬가지로 라우트의 `{placeholders}`를 순서대로 채웁니다. 게시물과 같은 맵은 자신의 `id` 또는 플레이스홀더가 이름으로 지정하는 필드로 플레이스홀더를 채웁니다. 예를 들어 `{post:slug}`에는 `slug`를 사용합니다. 다른 필드를 사용하려면 `post.slug`처럼 직접 전달하세요. 키워드 인수는 이름에 따라 플레이스홀더를 채우거나 쿼리 문자열에 들어갑니다:

```html
{{ route("posts::index") }}                       {# http://localhost/posts #}
{{ route("posts::show", post) }}                  {# http://localhost/posts/1 #}
{{ route("comments::show", post, comment) }}      {# http://localhost/posts/1/comments/2 #}
{{ route("posts::index", page=2) }}               {# http://localhost/posts?page=2 #}
```

<!-- If more than one handler's path ends with the name you give, rendering fails with an error that lists them. Name more of the path to pick one. -->
입력한 이름으로 경로가 끝나는 핸들러가 둘 이상이면, 해당 핸들러 목록을 포함한 오류가 발생하며 렌더링이 실패합니다. 하나를 선택하려면 경로를 더 구체적으로 지정하세요.

<!--
> [!WARNING]
> The compiler can't check these names, so renaming a handler or its module breaks the templates that name it. Tests that render your views catch the broken name.
-->
> [!WARNING]
> 컴파일러는 이러한 이름을 검사할 수 없으므로, 핸들러나 해당 모듈의 이름을 변경하면 그 이름을 사용하는 템플릿이 작동하지 않게 됩니다. 뷰를 렌더링하는 테스트로 잘못된 이름을 찾아낼 수 있습니다.

<!-- `vendor_asset` generates the URL of an asset that a [package](packages.md#assets) serves, as in `{{ vendor_asset("inspire", "inspire.css") }}`. -->
`vendor_asset`는 `{{ vendor_asset("inspire", "inspire.css") }}`처럼 [package](packages.md#assets)에서 제공하는 에셋의 URL을 생성합니다.

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, canonical link, and the rest of its [head metadata](head.md): -->
`head` 함수는 페이지의 제목, 설명, 표준 링크 및 나머지 [head metadata](head.md)를 렌더링합니다:

```html
<head>
    <meta charset="utf-8">
    {{ head() }}
</head>
```

<!-- Handlers set the page's metadata with `head::merge` before they return the view. -->
핸들러는 뷰를 반환하기 전에 `head::merge`로 페이지의 메타데이터를 설정합니다.

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Forms that post to routes in the `web` group need the session's [CSRF token](csrf.md). `csrf_field()` renders a hidden field for it: -->
`web` 그룹의 라우트로 POST 요청을 보내는 폼에는 세션의 [CSRF token](csrf.md)이 필요합니다. `csrf_field()`는 이를 위한 숨겨진 필드를 렌더링합니다:

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- `csrf_token()` returns the token itself, for JavaScript clients to send in an `X-CSRF-TOKEN` header. See [CSRF protection](csrf.md#javascript-and-inertia). -->
`csrf_token()`는 JavaScript 클라이언트가 `X-CSRF-TOKEN` 헤더로 보낼 수 있도록 토큰 자체를 반환합니다. [CSRF protection](csrf.md#javascript-and-inertia)를 참고하세요.

<!-- HTML forms can send only `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route, add a hidden `_method` field, as [form method spoofing](routing.md#form-method-spoofing) describes: -->
HTML 폼은 `GET` 및 `POST` 요청만 보낼 수 있습니다. `PUT`, `PATCH` 또는 `DELETE` 라우트를 호출하려면 [form method spoofing](routing.md#form-method-spoofing)의 설명대로 숨겨진 `_method` 필드를 추가하세요:

```html
<form method="POST" action="{{ route("posts::destroy", post) }}">
    {{ csrf_field() }}
    <input type="hidden" name="_method" value="DELETE">

    <button type="submit">Delete post</button>
</form>
```

<!-- When a form fails [validation](validation.md#validating-in-a-handler), Laravel redirects back, and the view receives the field's errors. To show a field's first message, use `error(..)`. It returns nothing when the field has no errors, so it also works as a check. To keep what the user typed, use `old(..)`, which returns the submitted value, or else its second argument: -->
폼이 [validation](validation.md#validating-in-a-handler)에 실패하면 Laravel은 이전 페이지로 리디렉션하고, 뷰는 해당 필드의 오류를 받습니다. 필드의 첫 번째 메시지를 표시하려면 `error(..)`을 사용하세요. 필드에 오류가 없으면 아무것도 반환하지 않으므로 오류 여부를 확인하는 데도 사용할 수 있습니다. 사용자가 입력한 내용을 유지하려면 `old(..)`을 사용하세요. 이 함수는 제출된 값을 반환하고, 없으면 두 번째 인수를 반환합니다:

```html
<input name="email" value="{{ old("email", user.email) }}" class="{{ "invalid" if error("email") }}">

{% if error("email") %}
    <p class="error">{{ error("email") }}</p>
{% endif %}
```

<!-- Name a nested field with dots, as in `error("address.city")` and `old("address.city")`. `old` never returns password fields. -->
`error("address.city")`과 `old("address.city")`처럼 점으로 중첩 필드의 이름을 지정하세요. `old`은 비밀번호 필드를 절대 반환하지 않습니다.

<!-- Every view also has an `errors` variable, which maps each field to all of its messages. Use it for a summary, as in `{% if errors %}`, or to list every message with `{% for message in errors.email|default([]) %}`. The `default` keeps the loop from failing for a field without errors. On a [page with several forms](validation.md#pages-with-several-forms), name the form to read its errors: `error("email", form="login")`. -->
모든 뷰에는 각 필드를 해당 필드의 모든 메시지에 매핑하는 `errors` 변수도 있습니다. `{% if errors %}`처럼 요약을 표시하는 데 사용하거나, `{% for message in errors.email|default([]) %}`로 모든 메시지를 나열하는 데 사용하세요. `default`는 오류가 없는 필드에서 반복문이 실패하지 않도록 합니다. [page with several forms](validation.md#pages-with-several-forms)에서는 폼의 이름을 지정하여 해당 폼의 오류를 읽으세요: `error("email", form="login")`.

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- The `session` function reads a value from the [session](session.md), such as a flashed status message. A missing value is `none`: -->
`session` 함수는 플래시 상태 메시지와 같은 값을 [session](session.md)에서 읽습니다. 값이 없으면 `none`입니다:

```html
{% if session("status") %}
    <div class="alert">{{ session("status") }}</div>
{% endif %}
```

<!-- `csrf_token()`, `csrf_field()`, and `session(..)` need a session, so they work only in views rendered for routes in the `web` group. -->
`csrf_token()`, `csrf_field()`, `session(..)`에는 세션이 필요하므로 `web` 그룹의 라우트에 대해 렌더링된 뷰에서만 작동합니다.

<a name="filters"></a>
<!-- ## Filters -->
## Filters

<!-- Filters transform a value. Write them after the value with `|`. They may take arguments, and they chain from left to right: -->
필터는 값을 변환합니다. 값 뒤에 `|`를 사용하여 작성하세요. 필터는 인수를 받을 수 있으며, 왼쪽에서 오른쪽으로 연결됩니다:

```html
{{ name|title }}
{{ tags|join(", ") }}
{{ users|selectattr("active")|map(attribute="email")|join(", ") }}
```

<a name="available-filters"></a>
<!-- ### Available filters -->
### Available filters

<!-- These are the filters you'll reach for most. MiniJinja's [filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) lists every filter and its arguments. -->
가장 자주 사용하게 될 필터들입니다. MiniJinja의 [filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html)에는 모든 필터와 각 필터의 인수가 나열되어 있습니다.

<!--
| Strings | |
| --- | --- |
| `upper`, `lower` | Changes the case. |
| `title`, `capitalize` | Capitalizes each word, or only the first. |
| `trim` | Removes whitespace from either end. |
| `replace(from, to)` | Replaces text. |
| `split(separator)`, `lines` | Splits into a list, or into lines. |
| `format(..)` | Fills `%s` placeholders: `"%s of %s"\|format(page, pages)`. |
| `urlencode` | Encodes for a URL's query string. |
-->
| 문자열 | |
| --- | --- |
| `upper`, `lower` | 대소문자를 변환합니다. |
| `title`, `capitalize` | 각 단어의 첫 글자 또는 첫 번째 단어의 첫 글자만 대문자로 바꿉니다. |
| `trim` | 양쪽 끝의 공백을 제거합니다. |
| `replace(from, to)` | 텍스트를 바꿉니다. |
| `split(separator)`, `lines` | 리스트로 분할하거나 줄 단위로 분할합니다. |
| `format(..)` | `%s` 자리 표시자를 채웁니다: `"%s of %s"\|format(page, pages)`. |
| `urlencode` | URL의 쿼리 문자열에 사용할 수 있도록 인코딩합니다. |

<!--
| Lists | |
| --- | --- |
| `length`, `count` | The number of items, also of a string or map. |
| `join(separator)` | Joins items into a string. |
| `first`, `last` | The first or last item. |
| `min`, `max`, `sum` | The smallest, largest, or total. |
| `sort`, `reverse`, `unique` | Sorts, reverses, or removes duplicates. `sort(attribute="name")` sorts by a field. |
| `map(attribute=..)` | Takes a field of each item: `users\|map(attribute="email")`. `map("upper")` applies a filter to each item instead. |
| `select(test)`, `reject(test)` | Keeps, or drops, items that pass a test: `numbers\|select("odd")`. |
| `selectattr(field)`, `rejectattr(field)` | Keeps, or drops, items whose field is true, or passes a test: `users\|selectattr("role", "eq", "admin")`. |
| `groupby(field)` | Groups items by a field, each group with a `grouper` and its `list`. |
| `batch(size)`, `slice(count)` | Splits into rows of a size, or into a number of columns. |
-->
| 목록 | |
| --- | --- |
| `length`, `count` | 항목 수. 문자열이나 맵에도 적용됩니다. |
| `join(separator)` | 항목들을 하나의 문자열로 결합합니다. |
| `first`, `last` | 첫 번째 또는 마지막 항목. |
| `min`, `max`, `sum` | 최솟값, 최댓값 또는 합계. |
| `sort`, `reverse`, `unique` | 정렬하거나, 순서를 뒤집거나, 중복을 제거합니다. `sort(attribute="name")`는 필드를 기준으로 정렬합니다. |
| `map(attribute=..)` | 각 항목의 필드를 가져옵니다: `users\|map(attribute="email")`. `map("upper")`는 대신 각 항목에 필터를 적용합니다. |
| `select(test)`, `reject(test)` | 테스트를 통과한 항목을 유지하거나 제거합니다: `numbers\|select("odd")`. |
| `selectattr(field)`, `rejectattr(field)` | 필드가 참이거나 테스트를 통과하는 항목을 유지하거나 제거합니다: `users\|selectattr("role", "eq", "admin")`. |
| `groupby(field)` | 필드를 기준으로 항목을 그룹화하며, 각 그룹에는 `grouper` 및 해당 `list`이 포함됩니다. |
| `batch(size)`, `slice(count)` | 지정한 크기의 행으로 나누거나, 지정한 개수의 열로 나눕니다. |

<!--
| Numbers | |
| --- | --- |
| `round(precision)` | Rounds: `price\|round(2)`. |
| `abs` | The absolute value. |
| `int`, `float` | Converts to a number. |
-->
| 숫자 | |
| --- | --- |
| `round(precision)` | 반올림: `price\|round(2)`. |
| `abs` | 절댓값. |
| `int`, `float` | 숫자로 변환합니다. |

<!--
| Dates | |
| --- | --- |
| `date(format)` | A date in [strftime's format](https://docs.rs/jiff/latest/jiff/fmt/strtime/), in UTC: `created_at\|date` is `October 5, 2026`, and `created_at\|date("%b %-d, %H:%M")` is `Oct 5, 14:30`. Pass `tz="America/Chicago"` to show it in another timezone. |
| `for_humans` | How long ago, or until: `created_at\|for_humans` is `3 minutes ago`, or `in 2 hours`, measured from [`laravel::now()`](time.md#the-current-time), so tests can move it. |
-->
| 날짜 | |
| --- | --- |
| `date(format)` | UTC 기준 [strftime's format](https://docs.rs/jiff/latest/jiff/fmt/strtime/) 형식의 날짜: `created_at\|date`는 `October 5, 2026`이고, `created_at\|date("%b %-d, %H:%M")`는 `Oct 5, 14:30`입니다. 다른 시간대로 표시하려면 `tz="America/Chicago"`를 전달하세요. |
| `for_humans` | 얼마나 오래전인지 또는 얼마나 남았는지: `created_at\|for_humans`은 `3 minutes ago` 또는 `in 2 hours`이며, [`laravel::now()`](time.md#the-current-time)를 기준으로 측정하므로 테스트에서 이를 이동할 수 있습니다. |

<!-- Both date filters read the dates that your models serialize, such as `2026-10-05T14:30:00Z` and `2026-10-05`. -->
두 날짜 필터 모두 `2026-10-05T14:30:00Z` 및 `2026-10-05`처럼 모델이 직렬화하는 날짜를 읽습니다.

<!--
| Maps | |
| --- | --- |
| `items` | The keys and values, for a loop. |
| `dictsort` | The keys and values, sorted by key. |
-->
| 맵 | |
| --- | --- |
| `items` | 반복문에서 사용할 키와 값. |
| `dictsort` | 키를 기준으로 정렬된 키와 값. |

<!--
| Other | |
| --- | --- |
| `default(value)`, `d(value)` | A fallback for a missing value. |
| `safe` | Marks a value as markup, to display without escaping. |
| `escape`, `e` | Escapes a value now, as displaying it would. |
| `js` | A value as JavaScript, safe in scripts and quoted attributes. See [Passing data to scripts](#passing-data-to-scripts). |
| `tojson` | A value as JSON. |
| `pprint` | A readable form of any value, for debugging. |
-->
| 기타 | |
| --- | --- |
| `default(value)`, `d(value)` | 값이 없을 때 사용할 대체 값. |
| `safe` | 값을 마크업으로 표시하여 이스케이프 처리 없이 출력합니다. |
| `escape`, `e` | 값을 표시할 때처럼 지금 이스케이프합니다. |
| `js` | 스크립트와 따옴표로 묶인 속성에서 안전하게 사용할 수 있는 JavaScript 형식의 값. [Passing data to scripts](#passing-data-to-scripts) 참조. |
| `tojson` | JSON 형식의 값. |
| `pprint` | 디버깅을 위해 모든 값을 읽기 쉬운 형태로 표시합니다. |

<a name="custom-filters-and-functions"></a>
<!-- ### Custom filters and functions -->
### Custom filters and functions

<!-- When the built-in filters don't cover what you need, you may add your own. In `src/app.rs`, call `minijinja` on the view config in `with_views`. Each filter or function is a plain Rust function or closure: -->
내장 필터만으로 필요한 기능을 구현할 수 없다면 직접 필터를 추가할 수 있습니다. `src/app.rs`에서 `with_views`의 뷰 설정에 대해 `minijinja`을 호출하세요. 각 필터나 함수는 일반 Rust 함수 또는 클로저입니다:

```rust
use laravel::prelude::*;

Application::configure()
    .with_views(|views, _| {
        views.minijinja(|environment| {
            environment.add_filter("money", |cents: i64| format!("${}.{:02}", cents / 100, cents % 100));
            environment.add_function("year", || laravel::now().year());
        });
    })
```

```html
{{ order.total|money }} &copy; {{ year() }}
```

<!-- A package may add filters the same way, through `app.views().minijinja(...)` in its service provider's `register` method. Laravel re-exports MiniJinja as `laravel::view::minijinja`, for types such as `Value`. The [`minijinja-contrib`](https://docs.rs/minijinja-contrib) crate has more filters you may add, such as `truncate` and `wordcount`. -->
패키지도 서비스 프로바이더의 `register` 메서드에서 `app.views().minijinja(...)`을 통해 같은 방식으로 필터를 추가할 수 있습니다. Laravel은 `Value` 같은 타입을 사용할 수 있도록 MiniJinja를 `laravel::view::minijinja`로 다시 내보냅니다. [`minijinja-contrib`](https://docs.rs/minijinja-contrib) 크레이트에는 `truncate`, `wordcount` 등 추가할 수 있는 필터가 더 있습니다.

<a name="tests"></a>
<a name="checking-values"></a>
<!-- ## Checking values -->
## Checking values

<!-- To check a value in a condition, such as whether a number is odd, write a test after the value with `is`, or negate it with `is not`: -->
숫자가 홀수인지 여부처럼 조건문에서 값을 검사하려면 값 뒤에 `is`과 함께 테스트를 작성하거나, `is not`로 테스트를 부정하세요:

```html
{% if user is defined %} ... {% endif %}
{% if loop.index is divisibleby(3) %}<hr>{% endif %}
{% if name is not none %} ... {% endif %}
```

<!-- MiniJinja's [test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) lists every test. These are the common ones: -->
MiniJinja의 [test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html)에는 모든 테스트가 나열되어 있습니다. 자주 사용하는 테스트는 다음과 같습니다:

<!--
| Test | Passes when the value |
| --- | --- |
| `defined`, `undefined` | Was, or wasn't, given to the view. |
| `none` | Is `None`. |
| `true`, `false`, `boolean` | Is `true`, `false`, or either. |
| `odd`, `even`, `divisibleby(n)` | Is an odd or even number, or a multiple of `n`. |
| `number`, `integer`, `float`, `string` | Is of that type. |
| `sequence`, `mapping`, `iterable` | Is a list, a map, or anything a loop can go over. |
| `startingwith(text)`, `endingwith(text)` | Is a string that starts, or ends, with the text. |
| `in(list)` | Is in the list, as with the `in` operator. |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | Compares as `==`, `!=`, `<`, `<=`, `>`, and `>=` do, for filters such as `selectattr`. |
| `safe` | Is markup, which won't be escaped. |
-->
| 테스트 | 값이 다음 조건을 만족하면 통과 |
| --- | --- |
| `defined`, `undefined` | 뷰에 전달되었거나 전달되지 않았을 때. |
| `none` | `None`인 경우. |
| `true`, `false`, `boolean` | `true`이거나, `false`이거나, 둘 중 하나일 때. |
| `odd`, `even`, `divisibleby(n)` | 홀수 또는 짝수이거나 `n`의 배수일 때. |
| `number`, `integer`, `float`, `string` | 해당 타입인 경우. |
| `sequence`, `mapping`, `iterable` | 리스트, 맵 또는 루프로 순회할 수 있는 항목인 경우. |
| `startingwith(text)`, `endingwith(text)` | 해당 텍스트로 시작하거나 끝나는 문자열인 경우. |
| `in(list)` | `in` 연산자와 마찬가지로 목록에 있을 때. |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | `selectattr` 등의 필터에서 `==`, `!=`, `<`, `<=`, `>`, `>=`과 같은 방식으로 비교합니다. |
| `safe` | 이스케이프되지 않는 마크업일 때. |

<a name="functions"></a>
<!-- ## Functions -->
## Functions

<!-- Besides [Laravel's helpers](#laravels-helpers), and `feature(..)` for [feature flags](feature-flags.md#sharing-features-with-pages), MiniJinja provides these functions: -->
[Laravel's helpers](#laravels-helpers) 및 [feature flags](feature-flags.md#sharing-features-with-pages)용 `feature(..)` 외에도 MiniJinja는 다음 함수를 제공합니다:

<!--
| Function | |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | A list of numbers: `{% for i in range(1, 6) %}`. |
| `dict(..)` | A map from its arguments: `dict(size="large", color="red")`. |
| `namespace(..)` | An object that keeps values set inside loops. See [Setting variables](#setting-variables). |
| `debug()` | Everything the template can see. See [Debugging templates](#debugging-templates). |
-->
| 함수 | |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | 숫자 목록: `{% for i in range(1, 6) %}`. |
| `dict(..)` | 인수로 만든 맵: `dict(size="large", color="red")`. |
| `namespace(..)` | 루프 안에서 설정된 값을 유지하는 객체입니다. [Setting variables](#setting-variables)을 참조하세요. |
| `debug()` | 템플릿에서 접근할 수 있는 모든 항목. [Debugging templates](#debugging-templates)을 참조하세요. |

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- A `-` inside a tag's delimiter removes the whitespace on that side, including newlines: -->
태그 구분자 안의 `-`는 줄바꿈을 포함하여 해당 쪽의 공백을 제거합니다:

```html
<ul>
    {%- for item in items %}
    <li>{{ item }}</li>
    {%- endfor %}
</ul>
```

<a name="what-isnt-supported"></a>
<!-- ## What isn't supported -->
## What isn't supported

<!-- Some things that other template languages offer aren't available: -->
다른 템플릿 언어에서 제공하는 일부 기능은 사용할 수 없습니다:

<!--
- **Methods of values.** Templates can't call methods such as `name.upper()`. Use [filters](#filters), and add your own for anything missing.
- **Rust code.** Templates can't run code of their own. Put logic in your handler, or in a [custom filter](#custom-filters-and-functions).
- **Component tags.** Tags such as `<x-button>` don't work. Use [macros](#components-with-macros).
- **Stacks.** A view can't push content into a stack that a layout displays elsewhere. Use blocks, or pass what a layout needs as data.
- **Translations.** Templates have no translation helper, and `{% trans %}` isn't available.

<a name="debugging-templates"></a>
-->
- **값의 메서드.** 템플릿에서는 `name.upper()`와 같은 메서드를 호출할 수 없습니다. [filters](#filters)를 사용하고, 부족한 기능은 직접 추가하세요.
- **Rust 코드.** 템플릿은 자체 코드를 실행할 수 없습니다. 로직은 핸들러나 [custom filter](#custom-filters-and-functions)에 넣으세요.
- **컴포넌트 태그.** `<x-button>`와 같은 태그는 작동하지 않습니다. [macros](#components-with-macros)를 사용하세요.
- **스택.** 뷰는 레이아웃이 다른 위치에 표시하는 스택에 콘텐츠를 넣을 수 없습니다. 블록을 사용하거나 레이아웃에 필요한 것을 데이터로 전달하세요.
- **번역.** 템플릿에는 번역 헬퍼가 없으며, `{% trans %}`도 사용할 수 없습니다.

<a name="debugging-templates"></a>
<!-- ## Debugging templates -->
## Debugging templates

<!-- A template that fails to render, such as one that displays a misspelled variable, causes a server error. In [debug mode](errors.md#debug-mode), the error page shows the template's file and line, with the source around it. -->
철자가 틀린 변수를 표시하는 경우처럼 템플릿 렌더링에 실패하면 서버 오류가 발생합니다. [debug mode](errors.md#debug-mode)에서는 오류 페이지에 템플릿의 파일과 줄이 주변 소스와 함께 표시됩니다.

<!-- To see everything a template can see, display `debug()`: -->
템플릿에서 접근할 수 있는 모든 것을 확인하려면 `debug()`를 표시하세요:

```html
<pre>{{ debug() }}</pre>
```
