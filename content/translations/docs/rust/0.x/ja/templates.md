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
Laravel の [views](views.md) は [MiniJinja](https://docs.rs/minijinja) で描画する [Jinja](https://jinja.palletsprojects.com) テンプレート構文を使います。式、条件分岐、ループ、再利用可能なレイアウト、フィルタ、マクロコンポーネントにより、HTML を簡潔で表現力豊かに保てます。

> [!NOTE]
> ビューファイルの場所とハンドラーからのデータの渡し方は [views guide](views.md) を参照してください。言語全体のリファレンスは [MiniJinja's syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html) にあります。

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To output data passed to a view, wrap the variable name in double curly braces. For example, if a handler returns `view("welcome", data! { name => "Samantha" })`, your template may display `name` like this: -->
ビューに渡したデータを出力するには、変数名を二重波括弧で囲みます。ハンドラーが `view("welcome", data! { name => "Samantha" })` を返す場合、テンプレートで次のように `name` を表示できます。

```html
<h1>Hello, {{ name }}</h1>
```

<!-- Any [expression](#expressions) works inside curly braces, including values transformed by a [filter](#filters): -->
波括弧内では [filter](#filters) で変換した値も含め、任意の [expression](#expressions) が使えます。

```html
Hello, {{ name|upper }}. You have {{ orders|length }} orders.
```

<!-- Every view also has access to `app_name` and `app_url`, populated from `APP_NAME` and `APP_URL`. If your handler passes its own `app_name` or `app_url` value, that value overrides the default. -->
すべてのビューで `APP_NAME` と `APP_URL` から設定した `app_name` と `app_url` にアクセスできます。ハンドラーが独自の `app_name` や `app_url` を渡すと、デフォルトを上書きします。

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value output with `{{ ... }}` is HTML-escaped automatically, so user input containing `<script>` tags renders as plain text rather than executing. `None` outputs nothing, and booleans output as `true` or `false` (for example, `aria-expanded="{{ open }}"`). -->
`{{ ... }}` の出力はすべて自動で HTML エスケープされ、`<script>` を含む入力も実行されず通常のテキストになります。`None` は何も出力せず、真偽値は `true` または `false` になります（例 `aria-expanded="{{ open }}"`）。

<!-- To output trusted HTML without escaping it, apply the `safe` filter: -->
信頼できる HTML をエスケープせず出力するには `safe` フィルタを使います。

```html
<article>{{ post.body_html|safe }}</article>
```

> [!WARNING]
> 未エスケープの入力はスクリプトを注入できるため、信頼する HTML にだけ `safe` を使ってください。ハンドラーが信頼できる HTML を生成する場合は [`with_html`](views.md#passing-markup) での受け渡しを優先します。

<!-- Lists and maps output in a debug representation such as `["a", "b"]`. To format a list as readable text, join it with the `join` filter: `{{ tags|join(", ") }}`. -->
リストやマップは `["a", "b"]` のようなデバッグ形式で出力されます。読みやすい文章にするには `join` フィルタで連結します。`{{ tags|join(", ") }}`。

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- Referencing or looping over a variable that wasn't passed to the view fails with an error rather than rendering an empty string. To check whether a variable was provided, use `is defined`: -->
渡していない変数の参照や反復は、空文字列にならずエラーになります。存在確認には `is defined` を使います。

```html
{% if user is defined %}
    Hello, {{ user.name }}
{% else %}
    Hello, guest
{% endif %}
```

<!-- Because `is defined` treats `None` as defined, write `{% if user is defined and user is not none %}` when a value might be either missing or `None`. A plain `{% if user %}` works too, though it also evaluates to `false` for empty strings, zero, and empty lists. -->
`is defined` は `None` も定義済みと扱うため、未定義または `None` の可能性がある場合は `{% if user is defined and user is not none %}` と書きます。`{% if user %}` も使えますが、空文字列、ゼロ、空リストも `false` と評価します。

<!-- To provide a fallback value for a missing variable, use the `default` filter: -->
未定義の変数に代替値を指定するには `default` フィルタを使います。

```html
<title>{{ title|default(app_name) }}</title>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes client-side JavaScript needs data from your handler, such as data points for a chart. Use the `js` filter to serialize values safely inside `<script>` tags and quoted HTML attributes (such as Alpine's `x-data`). Always quote the attribute: -->
グラフのデータ点など、JavaScript がハンドラーのデータを必要とする場合があります。`<script>` タグや引用符付き属性（Alpine の `x-data` など）で安全に直列化するには `js` フィルタを使います。属性は必ず引用符で囲んでください。

```html
<div x-data="{ points: {{ points|js }} }"></div>

<script>
    const points = {{ points|js }};
</script>
```

> [!WARNING]
> 二重引用符の HTML 属性内で `tojson` を使ってはいけません。`tojson` は二重引用符をエスケープしないため、ユーザーデータが属性を抜け出す可能性があります。`js` を使うか、`data-points='{{ points|tojson }}'` のように `tojson` を単一引用符で囲んでください。

<a name="raw-blocks"></a>
<!-- ### Raw blocks -->
### Raw blocks

<!-- Some frontend libraries also use `{{ ... }}` syntax. To prevent MiniJinja from parsing that markup, wrap it in a `raw` block so it is output untouched: -->
`{{ ... }}` を使うフロントエンドライブラリもあります。MiniJinja に解析させずそのまま出すには `raw` ブロックで囲みます。

```html
{% raw %}
    <div>Hello, {{ name }}.</div>
{% endraw %}
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- Template comments are stripped out and never appear in the rendered HTML: -->
テンプレートコメントは取り除かれ、生成する HTML には現れません。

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
文字列には単一・二重引用符を使え、リストとマップは JSON に似た構文です。

```html
{{ "Hello" }} {{ 'world' }} {{ 42 }} {{ 3.14 }} {{ true }} {{ none }}

{% set colors = ["red", "green"] %}
{% set sizes = {"small": 12, "large": 18} %}
```

<!-- Access fields with dot notation, or bracket notation when a key isn't a valid identifier. Access list items by index (negative indexes count from the end) and slice lists with ranges: -->
フィールドはドット表記、キーが識別子として無効なら角括弧表記でアクセスします。リストはインデックスで参照でき（負数は末尾から数えます）、範囲でスライスできます。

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

| 演算子 | 意味 |
| --- | --- |
| `+` `-` `*` `/` `%` | 算術演算。`10 / 4` は `2.5` です。 |
| `//` `**` | 切り捨て除算と累乗。`7 // 2` は `3`、`2 ** 3` は `8` です。 |
| `==` `!=` `<` `<=` `>` `>=` | 比較。 |
| `and` `or` `not` | 論理演算。 |
| `in` | リスト、文字列、マップに含まれるかを確認。`"admin" in roles`。 |
| `~` | 文字列連結。`"Order #" ~ order.id`。 |
| `x if condition else y` | インライン条件式。`{{ "Active" if user.active else "Inactive" }}`。 |
| `x is test` | `count is odd` などの [value test](#checking-values)。 |
| `x\|filter` | `name\|upper` などの [filter](#filters)。 |

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Use `if`, `elif`, and `else` blocks to render markup conditionally: -->
条件に応じて描画するには `if`、`elif`、`else` を使います。

```html
{% if orders|length == 1 %}
    You have one order.
{% elif orders %}
    You have {{ orders|length }} orders.
{% else %}
    You haven't ordered anything yet.
{% endif %}
```

<!-- Use `not` to negate a condition, such as `{% if not user.verified %}`. -->
`{% if not user.verified %}` のように `not` で条件を否定します。

<a name="checking-values"></a>
<!-- ### Checking values -->
### Checking values

<!-- To test a value in a condition, such as checking whether a number is odd, write `is` (or `is not`) followed by a test name: -->
数値が奇数かなどを判定するには、`is`（または `is not`）にテスト名を続けます。

```html
{% if user is defined %} ... {% endif %}
{% if loop.index is divisibleby(3) %}<hr>{% endif %}
{% if name is not none %} ... {% endif %}
```

<!-- Check out [MiniJinja's test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) for the full list. These are the most common tests: -->
全一覧は [MiniJinja's test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) を参照してください。よく使うものは次のとおりです。

| テスト | 値が次の条件で成立 |
| --- | --- |
| `defined`, `undefined` | ビューに渡された、または渡されていません。 |
| `none` | `None` です。 |
| `true`, `false`, `boolean` | `true`、`false`、またはいずれかの真偽値です。 |
| `odd`, `even`, `divisibleby(n)` | 奇数、偶数、`n` の倍数です。 |
| `number`, `integer`, `float`, `string` | その型です。 |
| `sequence`, `mapping`, `iterable` | リスト、マップ、反復可能なコレクションです。 |
| `startingwith(text)`, `endingwith(text)` | 指定テキストで始まる、または終わる文字列です。 |
| `in(list)` | リストに含まれます（`in` 演算子と同じ）。 |
| `eq`, `ne`, `lt`, `le`, `gt`, `ge` | `==`、`!=`、`<`、`<=`、`>`、`>=` と同様に比較し、`selectattr` 内で便利です。 |
| `safe` | 信頼できる HTML としてマーク済みです。 |

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- Use `for` to iterate over a list. An optional `else` branch renders when the list is empty: -->
リストは `for` で反復します。任意の `else` はリストが空のときに描画します。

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
マップのキーと値を一緒に反復するには `items` を使います。

```html
{% for name, score in scores|items %}
    {{ name }}: {{ score }}
{% endfor %}
```

<!-- You may filter a loop inline with `if`, skip an iteration with `{% continue %}`, or stop early with `{% break %}`: -->
`if` で対象を絞り、`{% continue %}` で反復をスキップしたり、`{% break %}` で終了したりできます。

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
すべての `for` ループで `loop` 変数から現在の反復情報を取得できます。

| プロパティ | 説明 |
| --- | --- |
| `loop.index` | 1 始まりの現在の反復番号。 |
| `loop.index0` | 0 始まりの現在のインデックス。 |
| `loop.revindex`, `loop.revindex0` | 1 または 0 まで減少する残りの反復数。 |
| `loop.first`, `loop.last` | 最初または最後の反復かどうか。 |
| `loop.length` | ループ内の項目総数。 |
| `loop.previtem`, `loop.nextitem` | 前と次の項目（境界では未定義）。 |
| `loop.cycle(..)` | `loop.cycle("odd", "even")` のように引数を循環します。 |
| `loop.changed(..)` | 前回から引数が変化したかを示し、グループ見出しに便利です。 |

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- Use `set` to assign a local variable inside a template: -->
テンプレート内のローカル変数の代入には `set` を使います。

```html
{% set total = orders|map(attribute="total")|sum %}
```

<!-- The block form captures rendered markup into a variable: -->
ブロック形式は描画したマークアップを変数に格納します。

```html
{% set greeting %}Welcome back, {{ user.name }}!{% endset %}
```

<!-- Use `with` to scope variables to a single block: -->
変数のスコープを 1 ブロックに限定するには `with` を使います。

```html
{% with heading = "Users", count = users|length %}
    <h2>{{ heading }} ({{ count }})</h2>
{% endwith %}
```

<!-- Variables assigned inside a loop don't persist across iterations. To accumulate a value across loop iterations, store it on a `namespace`: -->
ループ内で代入した変数は次の反復まで保持されません。値を蓄積するには `namespace` に保存します。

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
多くのページはヘッダー、ナビゲーション、フッターなどの外枠を共有します。レイアウトに一度定義し、置換できる部分に `block` を付けます。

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
子ビューは `extends` で継承し、必要なブロックを上書きします。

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

<!-- Any block a child view doesn't override keeps the layout's default content (such as `sidebar` above). To keep the layout's content and append to it, call `{{ super() }}` inside the child block: -->
子が上書きしないブロックは、上の `sidebar` のようにデフォルトを保持します。元の内容に追加するには子ブロックで `{{ super() }}` を呼びます。

```html
{% block sidebar %}
    {{ super() }}

    <p>Filter users by role.</p>
{% endblock %}
```

<!-- Layouts may extend other layouts, and any named block may be rendered on its own as a [fragment](views.md#rendering-fragments). -->
レイアウトは別のレイアウトを継承でき、名前付きブロックは [fragment](views.md#rendering-fragments) として個別に描画できます。

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- To embed one template inside another, use `include`. The included template inherits all variables from the current template: -->
別のテンプレートを埋め込むには `include` を使います。埋め込んだテンプレートは現在の全変数を継承します。

```html
{% include "partials.nav" %}
```

<!-- To pass additional scoped variables to the included view, wrap it in `with`: -->
追加のスコープ付き変数を渡すには `with` で囲みます。

```html
{% with heading = "Users" %}
    {% include "partials.header" %}
{% endwith %}
```

<!-- To skip an include silently if the file doesn't exist, add `ignore missing`, as in `{% include "partials.promo" ignore missing %}`. -->
ファイルがない場合に黙ってスキップするには、`{% include "partials.promo" ignore missing %}` のように `ignore missing` を付けます。

<a name="components-with-macros"></a>
<!-- ## Components with macros -->
## Components with macros

<!-- When you reuse small UI elements such as buttons or cards across many pages, define them as macros. Macros work like functions that return markup, accept positional or keyword arguments with optional defaults, and can live in a shared template: -->
ボタンやカードなどの小さな UI を再利用するにはマクロで定義します。マークアップを返す関数のように動作し、任意のデフォルト値を持つ位置引数やキーワード引数を受け取り、共通テンプレートに配置できます。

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
必要なテンプレートでマクロをインポートします。

```html
{% import "components" as ui %}

{{ ui.button("Save", type="submit") }}

{% call ui.card("Orders") %}
    <p>{{ orders|length }} this week</p>
{% endcall %}
```

<!-- A `call` block passes inner markup to the macro, which renders it where `{{ caller() }}` appears. To import specific macros by name without a namespace, use `{% from "components" import button, card %}`. -->
`call` ブロックは内部マークアップを渡し、マクロは `{{ caller() }}` の位置で描画します。名前空間なしで特定のマクロを読み込むには `{% from "components" import button, card %}` を使います。

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- Reusable components often need to accept arbitrary HTML attributes such as extra classes or `data-*` attributes. Accept them as an `attrs={}` map and render them with `attributes(..)`. -->
再利用するコンポーネントにはクラスや `data-*` など任意の属性が必要なことがあります。`attrs={}` マップで受け取り、`attributes(..)` で描画します。

<!-- Calling `merge` sets default attributes for the component: `class` and `style` values are merged with the caller's values, while any other caller-supplied attribute overrides its default: -->
`merge` はデフォルト属性を設定します。`class` と `style` は呼び出し側の値と統合し、それ以外は呼び出し側の値が上書きします。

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

<!-- `attributes` escapes strings and numbers automatically. Boolean `true` renders a bare attribute such as `disabled`, while `false`, `none`, or missing values omit the attribute. `class` accepts lists and conditional maps such as `["btn", {"active": is_active}]`. -->
`attributes` は文字列と数値を自動エスケープします。`true` は `disabled` のような値のない属性を出力し、`false`、`none`、未指定値は属性を省略します。`class` は `["btn", {"active": is_active}]` のようなリストや条件付きマップを受け取ります。

<!-- For default attributes whose names aren't valid identifiers (such as `aria-label`), pass a map as the first argument to `merge`: `.merge({"aria-label": label}, class="icon")`. Attributes also provide these methods: -->
`aria-label` のような識別子として無効な名前には、`.merge({"aria-label": label}, class="icon")` のように `merge` の第 1 引数へマップを渡します。属性は次のメソッドも提供します。

| メソッド | 説明 |
| --- | --- |
| `only(..)`, `except(..)` | 指定属性だけを残すか除外します。`attributes(attrs).except("id")`。 |
| `has(name)` | 属性の有無を返します。 |
| `get(name)` | 属性の値か `none` を返します。 |

<!-- A component wrapping another component may merge its own defaults and forward the attributes: -->
別のコンポーネントを包む場合、独自のデフォルトを統合して属性を転送できます。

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
すべてのテンプレートにアセット読み込み、URL 生成、head メタデータ描画、フォーム保護、セッション読み取り用の Laravel ヘルパが含まれます。

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- The `vite` function renders script and stylesheet tags for your [Vite](https://vite.dev) entry points. While `npm run dev` is running, the tags point to Vite's development server for hot reloading; otherwise, they point to your production build from `npm run build`: -->
`vite` は [Vite](https://vite.dev) のエントリーポイント用タグを描画します。`npm run dev` 実行中はホットリロード用開発サーバーを、それ以外は `npm run build` の本番ビルドを参照します。

```html
<head>
    {{ vite("resources/css/app.css") }}
</head>
```

<!-- Every entry point must be listed in `input` inside `vite.config.ts`. New applications list `resources/js/app.tsx` (which imports `resources/css/app.css` for Inertia pages), so add `resources/css/app.css` to `input` if you load it directly in a server-rendered layout. For React entry points, include `{{ vite_react_refresh() }}` before `{{ vite(...) }}`. -->
全エントリーポイントを `vite.config.ts` の `input` に指定してください。新規アプリには Inertia 用の `resources/css/app.css` を読み込む `resources/js/app.tsx` があるため、サーバー描画レイアウトで直接 CSS を読む場合は `resources/css/app.css` を `input` に追加します。React では `{{ vite(...) }}` の前に `{{ vite_react_refresh() }}` を置きます。

<!-- While Vite's dev server is running in debug mode, the browser also reloads automatically when your Rust application restarts with new code. -->
Vite 開発サーバーのデバッグモードでは、Rust アプリが新しいコードで再起動するとブラウザーも自動更新します。

<a name="content-security-policy-nonces"></a>
<!-- #### Content Security Policy nonces -->
#### Content Security Policy nonces

<!-- A strict `Content-Security-Policy` header blocks inline scripts and external scripts that do not carry a per-request nonce. To generate a nonce for each request, write a [middleware](middleware.md) that creates a random token, registers it with `view::use_csp_nonce`, and allows the same nonce in the response's `Content-Security-Policy` header: -->
厳格な `Content-Security-Policy` はリクエストごとの nonce のないインライン・外部スクリプトを遮断します。ランダムトークンを作り、`view::use_csp_nonce` に登録し、応答の `Content-Security-Policy` で同じ nonce を許可する [middleware](middleware.md) を書いてください。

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

<!-- Once set, every `<script>` and `<link>` tag that `vite(...)` and `vite_react_refresh()` emit includes `nonce="..."`. For an inline script in a template, such as applying a visitor's theme before the page paints, call `csp_nonce()`: -->
設定後は `vite(...)` と `vite_react_refresh()` が出力するすべての `<script>` と `<link>` に `nonce="..."` が付きます。描画前のテーマ設定などのインラインスクリプトには `csp_nonce()` を使います。

```html
<script nonce="{{ csp_nonce() }}">
    // Runs only when the nonce matches the response header...
</script>
```

<!-- In a handler or middleware, `view::csp_nonce()` returns the same nonce as an `Option<String>`. -->
ハンドラーやミドルウェアでは `view::csp_nonce()` が同じ nonce を `Option<String>` で返します。

<a name="subresource-integrity"></a>
<!-- #### Subresource integrity -->
#### Subresource integrity

<!-- [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) lets the browser verify that each script and stylesheet matches the exact file your build produced. Vite's default manifest omits integrity hashes, so install `vite-plugin-manifest-sri` to include them: -->
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) はスクリプトとスタイルシートがビルド結果と一致するか検証できます。Vite の既定マニフェストにはハッシュがないため、`vite-plugin-manifest-sri` を導入します。

```shell
npm install --save-dev vite-plugin-manifest-sri
```

<!-- Add the plugin to your `vite.config.ts`: -->
`vite.config.ts` にプラグインを追加します。

```ts
import manifestSRI from 'vite-plugin-manifest-sri';

export default defineConfig({
    plugins: [
        // ...
        manifestSRI(),
    ],
});
```

<!-- After your next `npm run build`, every tag that `vite(...)` emits carries its file's `integrity` attribute, such as `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-..."></script>`. While Vite's development server runs, Laravel omits `integrity` because files change as you save. -->
次の `npm run build` 後、`vite(...)` のすべてのタグには `<script type="module" src="/build/assets/app-4f2a.js" integrity="sha384-..."></script>` のように `integrity` が付きます。開発サーバーでは保存のたびに変化するため Laravel は `integrity` を省略します。

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- The `url` function generates an absolute URL for a path in your application: -->
`url` はアプリケーション内のパスの絶対 URL を生成します。

```html
<a href="{{ url("/about") }}">About us</a>
```

<!-- The `route` function generates a URL for one of your routes by naming its handler's path as printed by `route:list`. The trailing segments are enough, such as `posts::show` for `app::http::handlers::posts::show`: -->
`route` は `route:list` のハンドラーパスで URL を生成します。`app::http::handlers::posts::show` には `posts::show` のように末尾だけでも十分です。

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

<!-- Positional arguments fill route `{placeholders}` in order, matching [`laravel::url::route`](urls.md#route-parameters). Passing a map or model fills the placeholder with its `id`, or with the column named in the placeholder (such as `slug` for `{post:slug}`). Keyword arguments fill placeholders by name or append to the query string: -->
位置引数は [`laravel::url::route`](urls.md#route-parameters) と同様に `{placeholders}` を順に埋めます。マップやモデルは `id` または指定カラム（`{post:slug}` の `slug` など）を使います。キーワード引数は名前で埋めるかクエリ文字列に追加されます。

```html
{{ route("posts::index") }}                  {# http://localhost/posts #}
{{ route("posts::show", post) }}             {# http://localhost/posts/1 #}
{{ route("comments::show", post, comment) }} {# http://localhost/posts/1/comments/2 #}
{{ route("posts::index", page=2) }}          {# http://localhost/posts?page=2 #}
```

<!-- If more than one handler ends with the path you provided, rendering fails with an error listing the matches so you can include more of the module path. -->
末尾が一致するハンドラーが複数あると候補を示すエラーになるため、モジュールパスをより長く指定できます。

<!-- To link to an asset shipped by a [package](packages.md#assets), call `vendor_asset`, such as `{{ vendor_asset("inspire", "inspire.css") }}`. -->
[package](packages.md#assets) のアセットには `{{ vendor_asset("inspire", "inspire.css") }}` のように `vendor_asset` を使います。

> [!WARNING]
> Rust コンパイラはテンプレート文字列を検査しないため、ハンドラーやモジュールの改名は参照元を壊します。ビューを描画する HTTP テストで早期に検出してください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, canonical link, and other [head metadata](head.md): -->
`head` はタイトル、説明、canonical リンクなどの [head metadata](head.md) を描画します。

```html
<head>
    <meta charset="utf-8">
    {{ head() }}
</head>
```

<!-- Handlers customize a page's metadata with `head::merge` before returning the view. -->
ハンドラーはビューを返す前に `head::merge` でメタデータを設定します。

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Forms posting to routes in the `web` group must include the session's [CSRF token](csrf.md). Call `csrf_field()` inside the form to render the hidden `_token` input: -->
`web` グループへ POST するフォームには [CSRF token](csrf.md) が必要です。フォーム内の `csrf_field()` で非表示の `_token` 入力を描画します。

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

<!-- Call `csrf_token()` to output the raw CSRF token string for JavaScript clients sending an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia). -->
`X-CSRF-TOKEN` を送る JavaScript 用の生の文字列は `csrf_token()` で出力します。詳細は [JavaScript and Inertia](csrf.md#javascript-and-inertia) を参照してください。

<!-- Because HTML forms only support `GET` and `POST`, include a hidden `_method` field for `PUT`, `PATCH`, and `DELETE` routes using [form method spoofing](routing.md#form-method-spoofing): -->
HTML フォームは `GET` と `POST` のみ対応するため、`PUT`、`PATCH`、`DELETE` には [form method spoofing](routing.md#form-method-spoofing) で非表示の `_method` を追加します。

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
フォームの [validation](validation.md#validating-in-a-handler) が失敗すると戻り先へリダイレクトし、エラーと以前の入力をビューへ渡します。`error(..)` は最初のエラーを表示し、なければ何も返さないため `if` にも使えます。`old(..)` は入力を復元し、なければ第 2 引数を使います。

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

<!-- Use "dot" notation for nested fields, such as `error("address.city")` and `old("address.city")`. `old` never returns password fields. -->
ネストしたフィールドには `error("address.city")` や `old("address.city")` のドット表記を使います。`old` はパスワードを返しません。

<!-- Every view also receives an `errors` map containing all messages per field. Use it for an error summary (`{% if errors %}`) or to list every error on a field (`{% for message in errors.email %}`). On a [page with several forms](validation.md#pages-with-several-forms), pass the form name to read its errors: `error("email", form="login")`. -->
全ビューはフィールドごとの全メッセージを含む `errors` も受け取ります。概要（`{% if errors %}`）や全件表示（`{% for message in errors.email %}`）に使えます。[page with several forms](validation.md#pages-with-several-forms) では `error("email", form="login")` のようにフォーム名を渡します。

<a name="session-data"></a>
<!-- ### Session data -->
### Session data

<!-- The `session` function reads a key from the [session](session.md), such as a flashed status banner, returning `none` if the key isn't present: -->
`session` はフラッシュしたバナーなど [session](session.md) のキーを読み、なければ `none` を返します。

```html
{% if session("status") %}
    <div class="alert">{{ session("status") }}</div>
{% endif %}
```

<!-- `csrf_token()`, `csrf_field()`, and `session(..)` require a session and work only in views rendered for routes in the `web` group. -->
`csrf_token()`、`csrf_field()`、`session(..)` はセッションが必要で、`web` グループのビューでだけ使えます。

<a name="filters"></a>
<!-- ## Filters -->
## Filters

<!-- Filters transform values using the `|` operator. They accept optional arguments and chain from left to right: -->
フィルタは `|` 演算子で値を変換し、任意の引数を受け取って左から順に適用されます。

```html
{{ name|title }}
{{ tags|join(", ") }}
{{ users|selectattr("active")|map(attribute="email")|join(", ") }}
```

<a name="available-filters"></a>
<!-- ### Available filters -->
### Available filters

<!-- These are the filters you'll reach for most often. Check out [MiniJinja's filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) for the complete list. -->
よく使うフィルタは次のとおりです。全一覧は [MiniJinja's filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) を参照してください。

| 文字列 | 説明 |
| --- | --- |
| `upper`, `lower` | 大文字または小文字へ変換します。 |
| `title`, `capitalize` | 各単語または最初の単語の頭文字を大文字にします。 |
| `trim` | 両端の空白を除去します。 |
| `replace(from, to)` | 該当するテキストを置換します。 |
| `split(separator)`, `lines` | 区切り文字または行で分割してリストにします。 |
| `format(..)` | `%s` を埋めます。`"%s of %s"\|format(page, pages)`。 |
| `urlencode` | URL クエリ文字列用にパーセントエンコードします。 |

| リスト | 説明 |
| --- | --- |
| `length`, `count` | 項目数を返します（文字列やマップにも対応）。 |
| `join(separator)` | 項目を 1 つの文字列に連結します。 |
| `first`, `last` | 最初または最後の項目を返します。 |
| `min`, `max`, `sum` | 最小値、最大値、合計を返します。 |
| `sort`, `reverse`, `unique` | 整列、逆順化、重複除去を行います（`sort(attribute="name")` はフィールドで整列）。 |
| `map(attribute=..)` | 各項目のフィールドを抽出（`users\|map(attribute="email")`）、またはフィルタを適用します（`map("upper")`）。 |
| `select(test)`, `reject(test)` | テストに一致する項目を保持・除去します。`numbers\|select("odd")`。 |
| `selectattr(field)`, `rejectattr(field)` | フィールドが真またはテストに合格する項目を保持・除去します。`users\|selectattr("role", "eq", "admin")`。 |
| `groupby(field)` | フィールドでグループ化し、`grouper` と `list` を持つオブジェクトにします。 |
| `batch(size)`, `slice(count)` | 固定サイズの行または指定列数に分割します。 |

| 数値 | 説明 |
| --- | --- |
| `round(precision)` | 指定小数桁に丸めます。`price\|round(2)`。 |
| `abs` | 絶対値を返します。 |
| `int`, `float` | 整数または浮動小数点数に変換します。 |

| 日付 | 説明 |
| --- | --- |
| `date(format)` | [strftime syntax](https://docs.rs/jiff/latest/jiff/fmt/strtime/) で UTC 日付を整形します。`created_at\|date` は `October 5, 2026`、`created_at\|date("%b %-d, %H:%M")` は `Oct 5, 14:30` を出力します。別の時間帯には `tz="America/Chicago"` を渡します。 |
| `for_humans` | [`laravel::now()`](time.md#the-current-time) を基準に `3 minutes ago` や `in 2 hours` などの相対時間に整形します。 |
| `compact_for_humans` | 相対時間の単位を省略します。`{{ post.created_at\|compact_for_humans }}` は `3 minutes ago` の代わりに `3m ago` を出力します。 |

<!-- These filters accept ISO date and timestamp strings serialized by your models, such as `2026-10-05T14:30:00Z` and `2026-10-05`. -->
これらはモデルが直列化した `2026-10-05T14:30:00Z` や `2026-10-05` などの ISO 文字列を受け取ります。

| マップ | 説明 |
| --- | --- |
| `items` | 反復用のキーと値のペアを返します。 |
| `dictsort` | キーで整列したペアを返します。 |

| その他 | 説明 |
| --- | --- |
| `default(value)`, `d(value)` | 未定義の変数に代替値を返します。 |
| `safe` | エスケープしないよう信頼できる HTML としてマークします。 |
| `escape`, `e` | 直ちにエスケープします。 |
| `js` | [scripts and quoted attributes](#passing-data-to-scripts) 用に安全にエンコードします。 |
| `tojson` | JSON に直列化します。 |
| `pprint` | デバッグ用に見やすく整形して出力します。 |

<a name="custom-filters-and-functions"></a>
<!-- ### Custom filters and functions -->
### Custom filters and functions

<!-- When the built-in filters don't cover what you need, register your own inside `with_views` in `src/app.rs` using `views.minijinja(...)`. Each filter or function is a regular Rust function or closure: -->
組み込みフィルタで足りない場合は `src/app.rs` の `with_views` 内で `views.minijinja(...)` を使い登録します。各フィルタや関数は普通の Rust 関数かクロージャです。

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
パッケージは [service provider's](packages.md#service-providers) `register` 内で `app.views().minijinja(...)` を呼び独自のフィルタや関数を登録できます。Laravel は `Value` などの型のため `laravel::view::minijinja` で MiniJinja を再公開し、[`minijinja-contrib`](https://docs.rs/minijinja-contrib) は `truncate`、`wordcount` などを追加提供します。

<a name="functions"></a>
<!-- ## Functions -->
## Functions

<!-- In addition to [Laravel's helpers](#laravels-helpers) and `feature(..)` for [feature flags](feature-flags.md#sharing-features-with-pages), MiniJinja provides these built-in functions: -->
[Laravel's helpers](#laravels-helpers) と [feature flags](feature-flags.md#sharing-features-with-pages) 用の `feature(..)` に加え、MiniJinja は次の関数を提供します。

| 関数 | 説明 |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | 数列を生成します。`{% for i in range(1, 6) %}`。 |
| `dict(..)` | キーワード引数からマップを作ります。`dict(size="large", color="red")`。 |
| `namespace(..)` | [updating values inside loops](#setting-variables) 用の変更可能なオブジェクトを作ります。 |
| `debug()` | [debugging templates](#debugging-templates) 用にスコープ内の全変数を出力します。 |

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- Adding `-` inside a tag's delimiter strips surrounding whitespace (including newlines) on that side: -->
タグの区切り内に `-` を加えると、その側の周囲の空白（改行も含む）を除去します。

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

<!-- A template that fails to render, such as one referencing a misspelled variable, produces a server error. In [debug mode](errors.md#debug-mode), the error page highlights the template's file, line, and surrounding source. -->
変数名の誤記などで描画に失敗するとサーバーエラーになります。[debug mode](errors.md#debug-mode) ではファイル、行、周辺ソースを強調表示します。

<!-- To inspect every variable currently available in a template, output `debug()`: -->
テンプレートで使用できる全変数を調べるには `debug()` を出力します。

```html
<pre>{{ debug() }}</pre>
```
