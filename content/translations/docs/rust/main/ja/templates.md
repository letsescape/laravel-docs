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
ほとんどのページでは、固定の HTML だけでは足りません。注文ページにはログイン中のユーザーの注文一覧を表示し、新規登録フォームには直前の送信時のエラーを表示し、すべてのページで同じヘッダーとフッターを共有します。Laravel の [views](views.md) は、[Jinja](https://jinja.palletsprojects.com) の構文で記述し、[MiniJinja](https://docs.rs/minijinja) でレンダリングするテンプレートです。こうした処理のために、ループ、レイアウト、フィルター、再利用可能なコンポーネントを備えています。

<!-- This page covers what you'll use day to day. To learn where views live and how a handler renders one, see [Views](views.md). For the rest of the syntax, see MiniJinja's [syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html). -->
このページでは、日常的に使う機能を説明します。ビューの配置場所と、ハンドラーがビューをレンダリングする方法については、[Views](views.md) を参照してください。それ以外の構文については、MiniJinja の [syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html) を参照してください。

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display the data given to a view, wrap it in curly braces. If a handler renders `view("welcome", data! { name => "Samantha" })`, the view may display the name like this: -->
ビューに渡されたデータを表示するには、そのデータを波括弧で囲みます。ハンドラーが `view("welcome", data! { name => "Samantha" })` をレンダリングする場合、ビューでは次のように名前を表示できます。

```html
<h1>Hello, {{ name }}</h1>
```

<!-- Any [expression](#expressions) works between the braces, such as a value transformed by a [filter](#filters): -->
波括弧の間では、[filter](#filters) で変換した値など、任意の [expression](#expressions) を使用できます。

```html
Hello, {{ name|upper }}. You have {{ orders|length }} orders.
```

<!-- Every view may also display `app_name` and `app_url`, which hold your `APP_NAME` and `APP_URL`. Data with the same name replaces them. -->
どのビューでも、`APP_NAME` と `APP_URL` を保持する `app_name` と `app_url` を表示できます。同じ名前のデータがある場合は、それらが置き換えられます。

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value you display is escaped for HTML, so a comment that contains a `<script>` tag shows as text and never runs. A value of `None` displays nothing, and booleans display as `true` and `false`, as in `aria-expanded="{{ open }}"`. -->
表示するすべての値は HTML 用にエスケープされるため、`<script>` タグを含むコメントはテキストとして表示され、実行されることはありません。値が `None` の場合は何も表示されず、真偽値は `aria-expanded="{{ open }}"` のように `true` と `false` として表示されます。

<!-- To display a value without escaping it, use the `safe` filter: -->
値をエスケープせずに表示するには、`safe` フィルターを使用します。

```html
<article>{{ post.body_html|safe }}</article>
```

<!--
> [!WARNING]
> Display only data you trust this way, since anything a user typed could inject scripts into your page. For markup your handler builds, prefer passing it with [`with_html`](views.md#passing-markup).
-->
> [!WARNING]
> ユーザーが入力した内容によってページにスクリプトが挿入される可能性があるため、この方法では信頼できるデータだけを表示してください。ハンドラーで構築したマークアップは、[`with_html`](views.md#passing-markup) を使って渡すことを推奨します。

<!-- Lists and maps display in a debugging form, such as `["a", "b"]`. To display one as readable text, join it: `{{ tags|join(", ") }}`. -->
リストとマップは、`["a", "b"]` のようなデバッグ用の形式で表示されます。読みやすいテキストとして表示するには、結合してください: `{{ tags|join(", ") }}`。

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- Displaying or looping over a variable the view wasn't given is an error, not an empty string. To check for data that may be missing, use `is defined`: -->
ビューに渡されていない変数を表示したり、その変数をループ処理したりすると、空文字列にはならず、エラーになります。データが存在しない可能性がある場合は、`is defined` を使って確認します:

```html
{% if user is defined %}
    Hello, {{ user.name }}
{% else %}
    Hello, guest
{% endif %}
```

<!-- `is defined` counts a value of `None` as defined, so write `{% if user is defined and user is not none %}` when the value may be either. A bare `{% if user %}` works too, but it's also false for an empty string, zero, or an empty list. -->
`is defined` は値が `None` の場合も定義済みと見なすため、値がどちらの場合にもなり得るときは `{% if user is defined and user is not none %}` と記述してください。単に `{% if user %}` と書いても機能しますが、空文字列、ゼロ、空のリストの場合も偽になります。

<!-- To fall back to a value instead, use the `default` filter: -->
代わりにフォールバック値を使うには、`default` フィルターを使用します:

```html
<title>{{ title|default(app_name) }}</title>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, such as the points of a chart. To hand data to JavaScript, use the `js` filter. It's safe in scripts and in quoted attributes, such as Alpine's `x-data`. Always quote the attribute: -->
ページ上のスクリプトで、グラフの点など、ハンドラーのデータが必要になることがあります。JavaScript にデータを渡すには、`js` フィルターを使用します。スクリプト内でも、Alpine の `x-data` のような引用符で囲まれた属性内でも安全に使用できます。属性値は必ず引用符で囲んでください:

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
> 二重引用符で囲まれた属性内では `tojson` を使用しないでください。二重引用符をエスケープしないため、データによって独自の属性が追加される可能性があります。`js` を使用するか、`data-points='{{ points|tojson }}'` のように、単一引用符で囲まれた属性内に `tojson` を記述してください。

<a name="raw-blocks"></a>
<!-- ### Raw blocks -->
### Raw blocks

<!-- Some JavaScript frameworks display values with the same curly braces. To leave that markup for the framework, wrap it in a `raw` block, and the template outputs it as it is: -->
一部の JavaScript フレームワークは、同じ波括弧を使って値を表示します。そのマークアップをフレームワーク用に残すには、`raw` ブロックで囲んでください。テンプレートはそのまま出力します:

```html
{% raw %}
    <div>Hello, {{ name }}.</div>
{% endraw %}
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- Comments stay out of the rendered HTML: -->
コメントはレンダリングされた HTML には含まれません:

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
文字列にはどちらの種類の引用符も使え、リストとマップは JSON と同じように記述します:

```html
{{ "Hello" }} {{ 'world' }} {{ 42 }} {{ 3.14 }} {{ true }} {{ none }}

{% set colors = ["red", "green"] %}
{% set sizes = {"small": 12, "large": 18} %}
```

<!-- Reach a field with a dot, or with brackets when its name isn't a valid identifier. Reach a list item by its index, where negative indexes count from the end, and a slice by a range: -->
フィールドにはドットでアクセスし、名前が有効な識別子でない場合は角括弧でアクセスします。リストの要素にはインデックスでアクセスし、負のインデックスは末尾から数えます。スライスには範囲でアクセスします:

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
| 演算子 | |
| --- | --- |
| `+` `-` `*` `/` `%` | 算術演算: `10 / 4` は `2.5` です。 |
| `//` `**` | 切り捨て除算と累乗: `7 // 2` は `3`、`2 ** 3` は `8` です。 |
| `==` `!=` `<` `<=` `>` `>=` | 比較。 |
| `and` `or` `not` | 論理演算。 |
| `in` | リスト、文字列、またはマップに含まれるかどうか: `"admin" in roles`。 |
| `~` | 値を文字列として連結します: `"Order #" ~ order.id`。 |
| `x if condition else y` | 条件付きの値: `{{ "Active" if user.active else "Inactive" }}`。 |
| `x is test` | `count is odd`などの[test](#checking-values)。 |
| `x\|filter` | `name\|upper` などの [filter](#filters)。 |

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- `if`, `elif`, and `else` choose what to render: -->
`if`、`elif`、`else`は、何をレンダリングするかを選択します:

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
条件が成立しない場合に何かをレンダリングするには、`{% if not user.verified %}`のように`not`を使います。

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- `for` loops over a list. Its `else` branch renders when there's nothing to loop over: -->
`for`はリストを反復処理します。反復処理するものがない場合は、`else`分岐がレンダリングされます:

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
マップを反復処理するには、`items`フィルターを使ってキーと値を一緒に取得します:

```html
{% for name, score in scores|items %}
    {{ name }}: {{ score }}
{% endfor %}
```

<!-- A loop may skip items with a condition. `{% continue %}` moves on to the next item, and `{% break %}` ends the loop: -->
ループでは、条件に応じて項目をスキップできます。`{% continue %}`は次の項目に進み、`{% break %}`はループを終了します:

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
ループ内では、`loop`変数が現在の反復についての情報を示します:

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
| プロパティ | |
| --- | --- |
| `loop.index` | 1から始まる、現在の反復回数。 |
| `loop.index0` | 0 から始まる現在のインデックス。 |
| `loop.revindex`, `loop.revindex0` | 残りの反復回数。1 または 0 までカウントダウンします。 |
| `loop.first`, `loop.last` | 最初の反復か、最後の反復かを示します。 |
| `loop.length` | 要素の数。 |
| `loop.previtem`, `loop.nextitem` | 前後の項目。両端ではそれぞれ未定義になります。 |
| `loop.cycle(..)` | `loop.cycle("odd", "even")` のように、引数を順に循環します。 |
| `loop.changed(..)` | グループの見出しなどに使うために、引数が前回の反復時と異なるかどうか。 |

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- `set` assigns a variable: -->
`set` は変数に値を代入します:

```html
{% set total = orders|map(attribute="total")|sum %}
```

<!-- A block form captures rendered markup: -->
ブロック形式では、レンダリングされたマークアップを取り込みます:

```html
{% set greeting %}Welcome back, {{ user.name }}!{% endset %}
```

<!-- `with` sets variables for its block only: -->
`with` は、そのブロック内でのみ有効な変数を設定します:

```html
{% with heading = "Users", count = users|length %}
    <h2>{{ heading }} ({{ count }})</h2>
{% endwith %}
```

<!-- A variable set inside a loop is forgotten when the iteration ends. To keep a running total, set it on a `namespace`: -->
ループ内で設定された変数は、反復が終了すると失われます。累計を保持するには、`namespace` に設定します:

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
ほとんどのページは、ヘッダー、ナビゲーションバー、フッターなど、同じ構造を共有しています。そのマークアップをすべてのビューで繰り返すと、変更する際にすべてのビューを編集する必要があります。代わりに、各ページが埋める部分を `block` タグで示し、構造をレイアウトとして一度だけ定義します:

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
ページはレイアウトを継承し、そのブロックを埋めます:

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
ページが埋めないブロックには、ここでの `sidebar` のように、レイアウトの内容が保持されます。レイアウトの内容を保持して追加するには、ページのブロック内で `{{ super() }}` を表示します:

```html
{% block sidebar %}
    {{ super() }}

    <p>Filter users by role.</p>
{% endblock %}
```

<!-- Layouts may extend other layouts, and you may render any block on its own as a [fragment](views.md#rendering-fragments). -->
レイアウトは他のレイアウトを継承でき、任意のブロックを単独で [fragment](views.md#rendering-fragments) としてレンダリングできます。

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- To include one view in another, use `include`. The included view sees the same data: -->
あるビューを別のビューに含めるには、`include` を使います。含められたビューは同じデータを参照できます。

```html
{% include "partials.nav" %}
```

<!-- To give it data of its own, wrap it in `with`: -->
そのビュー専用のデータを渡すには、`with` で囲みます。

```html
{% with heading = "Users" %}
    {% include "partials.header" %}
{% endwith %}
```

<!-- To include a view that may not exist, add `ignore missing`, as in `{% include "partials.promo" ignore missing %}`. -->
存在しない可能性のあるビューを含めるには、`{% include "partials.promo" ignore missing %}` のように `ignore missing` を追加します。

<a name="components-with-macros"></a>
<!-- ## Components with macros -->
## Components with macros

<!-- Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Macros are pieces of markup that take arguments, so you write each piece once and use it as a component. Arguments may have defaults, and you may pass them by position or by name. Define your macros in their own view: -->
ほとんどのアプリケーションでは、ボタンやカードなどの小さなマークアップを多くのページで繰り返し使います。マクロは引数を受け取るマークアップなので、それぞれを一度記述すれば、コンポーネントとして使えます。引数にはデフォルト値を設定でき、位置または名前で渡せます。専用のビューでマクロを定義します。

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
次に、マクロを使用する各ビューでインポートします。

```html
{% import "components" as ui %}

{{ ui.button("Save", type="submit") }}

{% call ui.card("Orders") %}
    <p>{{ orders|length }} this week</p>
{% endcall %}
```

<!-- `call` passes markup to a macro, which displays it with `caller()`. To import macros by name, use `from`, as in `{% from "components" import button, card %}`. -->
`call` はマクロにマークアップを渡し、マクロは `caller()` でそれを表示します。名前を指定してマクロをインポートするには、`{% from "components" import button, card %}` のように `from` を使います。

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take them as a map, and display them with `attributes(..)`. A map is needed because a macro accepts only the arguments it names, and names like `data-order` can't be arguments. -->
コンポーネントでは、クラスや `data-` 属性など、追加の HTML 属性を受け取る必要がよくあります。それらをマップとして受け取り、`attributes(..)` で表示します。マクロが受け取れるのは名前を定義した引数だけであり、`data-order` のような名前は引数に使えないため、マップが必要です。

<!-- The `merge` method sets the component's defaults. It adds a given `class` or `style` to the default, and any other given attribute replaces its default: -->
`merge` メソッドはコンポーネントのデフォルト値を設定します。指定された `class` または `style` はデフォルト値に追加され、それ以外の指定された属性は、その属性のデフォルト値を置き換えます。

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
`attributes` はテキストと数値をエスケープします。`true` は `disabled` のように名前だけを表示し、`false`、`none`、または値がない場合は属性を省略します。`class` には、`["btn", {"active": is_active}]` のように、クラスと、クラスを条件に対応付けるマップからなるリストを指定できます。

<!-- For defaults whose names aren't valid arguments, pass `merge` a map first, as in `.merge({"aria-label": label}, class="icon")`. Attributes also have these methods: -->
名前が有効な引数名ではないデフォルト値については、`.merge({"aria-label": label}, class="icon")` のように、まず `merge` にマップを渡します。属性には次のメソッドもあります:

<!--
| Method | |
| --- | --- |
| `only(..)`, `except(..)` | Only the attributes with the given names, or all but them: `attributes(attrs).except("id")`. |
| `has(name)` | Whether there's an attribute with the name. |
| `get(name)` | An attribute's value, or `none`. |
-->
| メソッド | |
| --- | --- |
| `only(..)`, `except(..)` | 指定された名前の属性のみ、またはそれらを除くすべての属性: `attributes(attrs).except("id")`。 |
| `has(name)` | その名前の属性が存在するかどうか。 |
| `get(name)` | 属性の値、または `none`。 |

<!-- A component built on another may add to its attributes and pass them along: -->
別のコンポーネントを基にしたコンポーネントは、その属性に追加して渡すことができます。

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
すべてのテンプレートには、アセットの読み込み、ルートへのリンク、フォームの保護など、多くのページに共通する処理のための関数が用意されています。

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- The `vite` function renders the tags for your [Vite](https://vite.dev) entry points. While `npm run dev` runs, the tags point at the dev server for hot reloading. Otherwise, they point at your build from `npm run build`: -->
`vite` 関数は、[Vite](https://vite.dev) のエントリーポイント用のタグを出力します。`npm run dev` の実行中は、ホットリロードのためにタグが開発サーバーを参照します。それ以外の場合は、`npm run build` によるビルドを参照します。

```html
<head>
    {{ vite("resources/css/app.css") }}
</head>
```

<!-- Each entry point must be listed in `input` in `vite.config.ts`. The skeleton lists only `resources/js/app.tsx`, which imports `resources/css/app.css` for its Inertia pages. To load the stylesheet on its own in a layout, add it to `input` too. For React, put `{{ vite_react_refresh() }}` before the `vite` call. -->
各エントリーポイントは、`vite.config.ts` の `input` に記載する必要があります。スケルトンには `resources/js/app.tsx` だけが記載されており、Inertia ページ用に `resources/css/app.css` をインポートしています。レイアウトでスタイルシートを単独で読み込むには、それも `input` に追加してください。React では、`vite` の呼び出しの前に `{{ vite_react_refresh() }}` を配置してください。

<!-- While the dev server runs in debug mode, the page also reloads after your application restarts with new code. -->
開発サーバーがデバッグモードで動作している間は、新しいコードでアプリケーションが再起動した後にもページが再読み込みされます。

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- The `url` function generates a full URL to a path in your application: -->
`url` 関数は、アプリケーション内のパスへの完全な URL を生成します。

```html
<a href="{{ url("/about") }}">About us</a>
```

<!-- `route` generates the URL of one of your routes. A template can't refer to a Rust function, so name the route's handler by its path, as `route:list` prints it. The last segments are enough, such as `posts::show` for `app::http::handlers::posts::show`: -->
`route` は、ルートのいずれかの URL を生成します。テンプレートから Rust の関数を参照することはできないため、`route:list` が出力するパスでルートのハンドラーを指定してください。`app::http::handlers::posts::show` に対する `posts::show` のように、末尾のセグメントだけで十分です。

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- Arguments fill the route's `{placeholders}` in order, as with [`laravel::url::route`](urls.md#route-parameters). A map, such as a post, fills a placeholder with its `id`, or with the field the placeholder names, such as `slug` for `{post:slug}`. To use another field, pass it yourself, such as `post.slug`. Keyword arguments fill placeholders by name, or go into the query string: -->
引数は、[`laravel::url::route`](urls.md#route-parameters) と同様に、ルートの `{placeholders}` を順番に埋めます。投稿などのマップは、その `id`、または `{post:slug}` に対する `slug` のようにプレースホルダーが指定するフィールドでプレースホルダーを埋めます。別のフィールドを使うには、`post.slug` のように自分で渡してください。キーワード引数は名前でプレースホルダーを埋めるか、クエリ文字列に追加されます。

```html
{{ route("posts::index") }}                       {# http://localhost/posts #}
{{ route("posts::show", post) }}                  {# http://localhost/posts/1 #}
{{ route("comments::show", post, comment) }}      {# http://localhost/posts/1/comments/2 #}
{{ route("posts::index", page=2) }}               {# http://localhost/posts?page=2 #}
```

<!-- If more than one handler's path ends with the name you give, rendering fails with an error that lists them. Name more of the path to pick one. -->
指定した名前でパスが終わるハンドラーが複数ある場合、レンダリングは失敗し、それらを列挙するエラーが発生します。1つを選ぶには、パスをより詳しく指定してください。

<!--
> [!WARNING]
> The compiler can't check these names, so renaming a handler or its module breaks the templates that name it. Tests that render your views catch the broken name.
-->
> [!WARNING]
> コンパイラーはこれらの名前をチェックできないため、ハンドラーやそのモジュールの名前を変更すると、その名前を指定しているテンプレートが動作しなくなります。ビューをレンダリングするテストで、無効になった名前を検出できます。

<!-- `vendor_asset` generates the URL of an asset that a [package](packages.md#assets) serves, as in `{{ vendor_asset("inspire", "inspire.css") }}`. -->
`vendor_asset` は、`{{ vendor_asset("inspire", "inspire.css") }}` のように、[package](packages.md#assets) が配信するアセットの URL を生成します。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, canonical link, and the rest of its [head metadata](head.md): -->
`head` 関数は、ページのタイトル、説明、正規 URL へのリンク、およびその他の [head metadata](head.md) をレンダリングします。

```html
<head>
    <meta charset="utf-8">
    {{ head() }}
</head>
```

<!-- Handlers set the page's metadata with `head::merge` before they return the view. -->
ハンドラーはビューを返す前に、`head::merge` でページのメタデータを設定します。

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Forms that post to routes in the `web` group need the session's [CSRF token](csrf.md). `csrf_field()` renders a hidden field for it: -->
`web` グループのルートに POST するフォームには、セッションの [CSRF token](csrf.md) が必要です。`csrf_field()` は、そのための隠しフィールドをレンダリングします。

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- `csrf_token()` returns the token itself, for JavaScript clients to send in an `X-CSRF-TOKEN` header. See [CSRF protection](csrf.md#javascript-and-inertia). -->
`csrf_token()` はトークン自体を返し、JavaScript クライアントはそれを `X-CSRF-TOKEN` ヘッダーで送信できます。[CSRF protection](csrf.md#javascript-and-inertia) を参照してください。

<!-- HTML forms can send only `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route, add a hidden `_method` field, as [form method spoofing](routing.md#form-method-spoofing) describes: -->
HTML フォームは `GET` リクエストと `POST` リクエストのみを送信できます。`PUT`、`PATCH`、または `DELETE` のルートを呼び出すには、[form method spoofing](routing.md#form-method-spoofing) の説明に従って、隠し `_method` フィールドを追加します。

```html
<form method="POST" action="{{ route("posts::destroy", post) }}">
    {{ csrf_field() }}
    <input type="hidden" name="_method" value="DELETE">

    <button type="submit">Delete post</button>
</form>
```

<!-- When a form fails [validation](validation.md#validating-in-a-handler), Laravel redirects back, and the view receives the field's errors. To show a field's first message, use `error(..)`. It returns nothing when the field has no errors, so it also works as a check. To keep what the user typed, use `old(..)`, which returns the submitted value, or else its second argument: -->
フォームが[validation](validation.md#validating-in-a-handler)に失敗すると、Laravel は元のページにリダイレクトし、ビューはフィールドのエラーを受け取ります。フィールドの最初のメッセージを表示するには、`error(..)`を使います。フィールドにエラーがない場合は何も返さないため、チェックにも使えます。ユーザーが入力した内容を保持するには、`old(..)`を使います。これは送信された値を返し、そうでなければ第2引数を返します。

```html
<input name="email" value="{{ old("email", user.email) }}" class="{{ "invalid" if error("email") }}">

{% if error("email") %}
    <p class="error">{{ error("email") }}</p>
{% endif %}
```

<!-- Name a nested field with dots, as in `error("address.city")` and `old("address.city")`. `old` never returns password fields. -->
ネストされたフィールドは、`error("address.city")`や`old("address.city")`のようにドットで指定します。`old`はパスワードフィールドを返すことはありません。

<!-- Every view also has an `errors` variable, which maps each field to all of its messages. Use it for a summary, as in `{% if errors %}`, or to list every message with `{% for message in errors.email|default([]) %}`. The `default` keeps the loop from failing for a field without errors. On a [page with several forms](validation.md#pages-with-several-forms), name the form to read its errors: `error("email", form="login")`. -->
すべてのビューには`errors`変数もあり、各フィールドをそのすべてのメッセージに対応付けます。`{% if errors %}`のように概要の表示に使うか、`{% for message in errors.email|default([]) %}`ですべてのメッセージを一覧表示できます。`default`により、エラーのないフィールドでもループが失敗しません。[page with several forms](validation.md#pages-with-several-forms)では、フォーム名を指定してそのエラーを読み取ります: `error("email", form="login")`。

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- The `session` function reads a value from the [session](session.md), such as a flashed status message. A missing value is `none`: -->
`session`関数は、フラッシュされたステータスメッセージなどの値を[session](session.md)から読み取ります。値が存在しない場合は`none`になります:

```html
{% if session("status") %}
    <div class="alert">{{ session("status") }}</div>
{% endif %}
```

<!-- `csrf_token()`, `csrf_field()`, and `session(..)` need a session, so they work only in views rendered for routes in the `web` group. -->
`csrf_token()`、`csrf_field()`、`session(..)`にはセッションが必要なため、`web`グループ内のルートに対してレンダリングされるビューでのみ動作します。

<a name="filters"></a>
<!-- ## Filters -->
## Filters

<!-- Filters transform a value. Write them after the value with `|`. They may take arguments, and they chain from left to right: -->
フィルターは値を変換します。値の後に`|`を付けて記述します。引数を受け取ることができ、左から右へと連鎖します:

```html
{{ name|title }}
{{ tags|join(", ") }}
{{ users|selectattr("active")|map(attribute="email")|join(", ") }}
```

<a name="available-filters"></a>
<!-- ### Available filters -->
### Available filters

<!-- These are the filters you'll reach for most. MiniJinja's [filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) lists every filter and its arguments. -->
以下は、最もよく使うフィルターです。MiniJinja の[filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html)には、すべてのフィルターとその引数が記載されています。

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
| 文字列 | |
| --- | --- |
| `upper`, `lower` | 大文字・小文字を変換します。 |
| `title`, `capitalize` | 各単語の先頭文字、または最初の単語の先頭文字だけを大文字にします。 |
| `trim` | 両端の空白文字を削除します。 |
| `replace(from, to)` | テキストを置換します。 |
| `split(separator)`, `lines` | リスト、または行に分割します。 |
| `format(..)` | `%s` プレースホルダーを埋めます: `"%s of %s"\|format(page, pages)`。 |
| `urlencode` | URL のクエリ文字列用にエンコードします。 |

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
| リスト | |
| --- | --- |
| `length`, `count` | 要素数。文字列やマップにも適用できます。 |
| `join(separator)` | 要素を結合して文字列にします。 |
| `first`, `last` | 最初または最後の項目。 |
| `min`, `max`, `sum` | 最小値、最大値、または合計。 |
| `sort`, `reverse`, `unique` | 並べ替え、逆順への変更、または重複の削除を行います。`sort(attribute="name")` はフィールドで並べ替えます。 |
| `map(attribute=..)` | 各要素のフィールドを取得します: `users\|map(attribute="email")`。`map("upper")` は代わりに各要素にフィルターを適用します。 |
| `select(test)`, `reject(test)` | テストに合格する項目を残す、または除外します: `numbers\|select("odd")`。 |
| `selectattr(field)`, `rejectattr(field)` | フィールドが true であるか、テストに合格する項目を保持、または除外します: `users\|selectattr("role", "eq", "admin")`。 |
| `groupby(field)` | フィールドごとに項目をグループ化し、各グループに `grouper` とその `list` を含めます。 |
| `batch(size)`, `slice(count)` | 指定したサイズの行、または指定した数の列に分割します。 |

<!--
| Numbers | |
| --- | --- |
| `round(precision)` | Rounds: `price\|round(2)`. |
| `abs` | The absolute value. |
| `int`, `float` | Converts to a number. |
-->
| 数値 | |
| --- | --- |
| `round(precision)` | 丸めます: `price\|round(2)`。 |
| `abs` | 絶対値。 |
| `int`, `float` | 数値に変換します。 |

<!--
| Dates | |
| --- | --- |
| `date(format)` | A date in [strftime's format](https://docs.rs/jiff/latest/jiff/fmt/strtime/), in UTC: `created_at\|date` is `October 5, 2026`, and `created_at\|date("%b %-d, %H:%M")` is `Oct 5, 14:30`. Pass `tz="America/Chicago"` to show it in another timezone. |
| `for_humans` | How long ago, or until: `created_at\|for_humans` is `3 minutes ago`, or `in 2 hours`, measured from [`laravel::now()`](time.md#the-current-time), so tests can move it. |
-->
| 日付 | |
| --- | --- |
| `date(format)` | UTC の [strftime's format](https://docs.rs/jiff/latest/jiff/fmt/strtime/) 形式の日付: `created_at\|date` は `October 5, 2026`、`created_at\|date("%b %-d, %H:%M")` は `Oct 5, 14:30` です。別のタイムゾーンで表示するには、`tz="America/Chicago"` を渡します。 |
| `for_humans` | どれくらい前か、またはどれくらい先か: `created_at\|for_humans` は `3 minutes ago` または `in 2 hours` です。[`laravel::now()`](time.md#the-current-time) を基準に測定するため、テストでその基準を動かせます。 |

<!-- Both date filters read the dates that your models serialize, such as `2026-10-05T14:30:00Z` and `2026-10-05`. -->
どちらの日付フィルターも、`2026-10-05T14:30:00Z`や`2026-10-05`など、モデルがシリアライズする日付を読み取ります。

<!--
| Maps | |
| --- | --- |
| `items` | The keys and values, for a loop. |
| `dictsort` | The keys and values, sorted by key. |
-->
| マップ | |
| --- | --- |
| `items` | ループ用のキーと値。 |
| `dictsort` | キーで並べ替えたキーと値。 |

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
| その他 | |
| --- | --- |
| `default(value)`, `d(value)` | 値が存在しない場合の代替値。 |
| `safe` | 値をマークアップとしてマークし、エスケープせずに表示します。 |
| `escape`, `e` | 表示時と同じように、値を即座にエスケープします。 |
| `js` | スクリプト内や引用符で囲まれた属性内で安全に使用できる、JavaScript としての値。[Passing data to scripts](#passing-data-to-scripts)を参照してください。 |
| `tojson` | JSON としての値。 |
| `pprint` | デバッグ用に任意の値を読みやすい形式で表したもの。 |

<a name="custom-filters-and-functions"></a>
<!-- ### Custom filters and functions -->
### Custom filters and functions

<!-- When the built-in filters don't cover what you need, you may add your own. In `src/app.rs`, call `minijinja` on the view config in `with_views`. Each filter or function is a plain Rust function or closure: -->
組み込みのフィルターで必要な処理をまかなえない場合は、独自のフィルターを追加できます。`src/app.rs`で、`with_views`内のビュー設定に対して`minijinja`を呼び出します。各フィルターや関数は、通常のRust関数またはクロージャです。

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
パッケージも同じように、サービスプロバイダーの`register`メソッド内で`app.views().minijinja(...)`を通じてフィルターを追加できます。Laravelは、`Value`などの型を利用できるように、MiniJinjaを`laravel::view::minijinja`として再エクスポートしています。[`minijinja-contrib`](https://docs.rs/minijinja-contrib)クレートには、`truncate`や`wordcount`など、追加できるフィルターがさらに用意されています。

<a name="tests"></a>
<a name="checking-values"></a>
<!-- ## Checking values -->
## Checking values

<!-- To check a value in a condition, such as whether a number is odd, write a test after the value with `is`, or negate it with `is not`: -->
数値が奇数かどうかなど、条件式で値を確認するには、値の後に`is`を使ってテストを記述するか、`is not`を使ってそのテストを否定します。

```html
{% if user is defined %} ... {% endif %}
{% if loop.index is divisibleby(3) %}<hr>{% endif %}
{% if name is not none %} ... {% endif %}
```

<!-- MiniJinja's [test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) lists every test. These are the common ones: -->
MiniJinjaの[test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html)には、すべてのテストが記載されています。よく使われるものは次のとおりです。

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
| テスト | 値が次の条件を満たす場合に成功 |
| --- | --- |
| `defined`, `undefined` | ビューに渡された、または渡されなかった。 |
| `none` | `None` である。 |
| `true`, `false`, `boolean` | `true`、`false`、またはそのいずれかである。 |
| `odd`, `even`, `divisibleby(n)` | 奇数または偶数、あるいは `n` の倍数である。 |
| `number`, `integer`, `float`, `string` | その型である。 |
| `sequence`, `mapping`, `iterable` | リスト、マップ、またはループで反復処理できるものである。 |
| `startingwith(text)`, `endingwith(text)` | 指定されたテキストで始まる、または終わる文字列である。 |
| `in(list)` | `in` 演算子と同様に、リストに含まれている。 |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | `selectattr` などのフィルターで、`==`、`!=`、`<`、`<=`、`>`、`>=` と同じように比較します。 |
| `safe` | エスケープされないマークアップである。 |

<a name="functions"></a>
<!-- ## Functions -->
## Functions

<!-- Besides [Laravel's helpers](#laravels-helpers), and `feature(..)` for [feature flags](feature-flags.md#sharing-features-with-pages), MiniJinja provides these functions: -->
[Laravel's helpers](#laravels-helpers)と、[feature flags](feature-flags.md#sharing-features-with-pages)用の`feature(..)`に加えて、MiniJinja は次の関数を提供します:

<!--
| Function | |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | A list of numbers: `{% for i in range(1, 6) %}`. |
| `dict(..)` | A map from its arguments: `dict(size="large", color="red")`. |
| `namespace(..)` | An object that keeps values set inside loops. See [Setting variables](#setting-variables). |
| `debug()` | Everything the template can see. See [Debugging templates](#debugging-templates). |
-->
| 関数 | |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | 数値のリスト: `{% for i in range(1, 6) %}`。 |
| `dict(..)` | 引数から作成したマップ: `dict(size="large", color="red")`。 |
| `namespace(..)` | ループ内で設定された値を保持するオブジェクト。[Setting variables](#setting-variables)を参照してください。 |
| `debug()` | テンプレートから参照できるすべてのもの。[Debugging templates](#debugging-templates)を参照してください。 |

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- A `-` inside a tag's delimiter removes the whitespace on that side, including newlines: -->
タグの区切り文字の内側に `-` を置くと、その側の空白文字が改行も含めて削除されます:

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
ほかのテンプレート言語が提供する機能のうち、利用できないものがあります:

<!--
- **Methods of values.** Templates can't call methods such as `name.upper()`. Use [filters](#filters), and add your own for anything missing.
- **Rust code.** Templates can't run code of their own. Put logic in your handler, or in a [custom filter](#custom-filters-and-functions).
- **Component tags.** Tags such as `<x-button>` don't work. Use [macros](#components-with-macros).
- **Stacks.** A view can't push content into a stack that a layout displays elsewhere. Use blocks, or pass what a layout needs as data.
- **Translations.** Templates have no translation helper, and `{% trans %}` isn't available.

<a name="debugging-templates"></a>
-->
- **値のメソッド。** テンプレートでは、`name.upper()` などのメソッドを呼び出せません。[filters](#filters) を使い、足りないものは独自に追加してください。
- **Rust コード。** テンプレートでは独自のコードを実行できません。ロジックはハンドラーまたは [custom filter](#custom-filters-and-functions) に記述してください。
- **コンポーネントタグ。** `<x-button>` などのタグは機能しません。[macros](#components-with-macros) を使ってください。
- **スタック。** ビューから、レイアウトが別の場所に表示するスタックにコンテンツをプッシュすることはできません。ブロックを使うか、レイアウトに必要なものをデータとして渡してください。
- **翻訳。** テンプレートには翻訳ヘルパーがなく、`{% trans %}` も利用できません。

<a name="debugging-templates"></a>
<!-- ## Debugging templates -->
## Debugging templates

<!-- A template that fails to render, such as one that displays a misspelled variable, causes a server error. In [debug mode](errors.md#debug-mode), the error page shows the template's file and line, with the source around it. -->
変数名のスペルを間違えた変数を表示するテンプレートなど、レンダリングに失敗するテンプレートはサーバーエラーを引き起こします。[debug mode](errors.md#debug-mode) では、エラーページにテンプレートのファイルと行が、その周辺のソースとともに表示されます。

<!-- To see everything a template can see, display `debug()`: -->
テンプレートから参照できるものをすべて確認するには、`debug()` を表示してください:

```html
<pre>{{ debug() }}</pre>
```
