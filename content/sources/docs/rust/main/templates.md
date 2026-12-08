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
## Introduction

Most pages need more than fixed HTML. An orders page lists the signed-in user's orders, a sign-up form shows the errors from its last submission, and every page shares the same header and footer. Laravel's [views](views.md) are templates written in [Jinja](https://jinja.palletsprojects.com)'s syntax and rendered by [MiniJinja](https://docs.rs/minijinja), with loops, layouts, filters, and reusable components for that work.

This page covers what you'll use day to day. To learn where views live and how a handler renders one, see [Views](views.md). For the rest of the syntax, see MiniJinja's [syntax documentation](https://docs.rs/minijinja/latest/minijinja/syntax/index.html).

<a name="displaying-data"></a>
## Displaying data

To display the data given to a view, wrap it in curly braces. If a handler renders `view("welcome", data! { name => "Samantha" })`, the view may display the name like this:

```html
<h1>Hello, {{ name }}</h1>
```

Any [expression](#expressions) works between the braces, such as a value transformed by a [filter](#filters):

```html
Hello, {{ name|upper }}. You have {{ orders|length }} orders.
```

Every view may also display `app_name` and `app_url`, which hold your `APP_NAME` and `APP_URL`. Data with the same name replaces them.

<a name="escaping"></a>
### Escaping

Every value you display is escaped for HTML, so a comment that contains a `<script>` tag shows as text and never runs. A value of `None` displays nothing, and booleans display as `true` and `false`, as in `aria-expanded="{{ open }}"`.

To display a value without escaping it, use the `safe` filter:

```html
<article>{{ post.body_html|safe }}</article>
```

> [!WARNING]
> Display only data you trust this way, since anything a user typed could inject scripts into your page. For markup your handler builds, prefer passing it with [`with_html`](views.md#passing-markup).

Lists and maps display in a debugging form, such as `["a", "b"]`. To display one as readable text, join it: `{{ tags|join(", ") }}`.

<a name="missing-data"></a>
### Missing data

Displaying or looping over a variable the view wasn't given is an error, not an empty string. To check for data that may be missing, use `is defined`:

```html
{% if user is defined %}
    Hello, {{ user.name }}
{% else %}
    Hello, guest
{% endif %}
```

`is defined` counts a value of `None` as defined, so write `{% if user is defined and user is not none %}` when the value may be either. A bare `{% if user %}` works too, but it's also false for an empty string, zero, or an empty list.

To fall back to a value instead, use the `default` filter:

```html
<title>{{ title|default(app_name) }}</title>
```

<a name="passing-data-to-scripts"></a>
### Passing data to scripts

Sometimes a script on the page needs your handler's data, such as the points of a chart. To hand data to JavaScript, use the `js` filter. It's safe in scripts and in quoted attributes, such as Alpine's `x-data`. Always quote the attribute:

```html
<div x-data="{ points: {{ points|js }} }"></div>

<script>
    const points = {{ points|js }};
</script>
```

> [!WARNING]
> Don't use `tojson` in a double-quoted attribute. It doesn't escape double quotes, so your data could add attributes of its own. Use `js`, or put `tojson` in a single-quoted attribute, as in `data-points='{{ points|tojson }}'`.

<a name="raw-blocks"></a>
### Raw blocks

Some JavaScript frameworks display values with the same curly braces. To leave that markup for the framework, wrap it in a `raw` block, and the template outputs it as it is:

```html
{% raw %}
    <div>Hello, {{ name }}.</div>
{% endraw %}
```

<a name="comments"></a>
### Comments

Comments stay out of the rendered HTML:

```html
{# This comment won't be in the page. #}
```

<a name="expressions"></a>
## Expressions

<a name="values-fields-and-items"></a>
### Values, fields, and items

Strings take either kind of quote, and you write lists and maps as in JSON:

```html
{{ "Hello" }} {{ 'world' }} {{ 42 }} {{ 3.14 }} {{ true }} {{ none }}

{% set colors = ["red", "green"] %}
{% set sizes = {"small": 12, "large": 18} %}
```

Reach a field with a dot, or with brackets when its name isn't a valid identifier. Reach a list item by its index, where negative indexes count from the end, and a slice by a range:

```html
{{ user.name }}
{{ user["first-name"] }}
{{ orders[0].number }}
{{ orders[-1].number }}
{{ items[1:3]|join(", ") }}
```

<a name="operators"></a>
### Operators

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

<a name="control-structures"></a>
## Control structures

<a name="if-statements"></a>
### If statements

`if`, `elif`, and `else` choose what to render:

```html
{% if orders|length == 1 %}
    You have one order.
{% elif orders %}
    You have {{ orders|length }} orders.
{% else %}
    You haven't ordered anything yet.
{% endif %}
```

To render something unless a condition holds, use `not`, as in `{% if not user.verified %}`.

<a name="loops"></a>
### Loops

`for` loops over a list. Its `else` branch renders when there's nothing to loop over:

```html
<ul>
    {% for user in users %}
        <li>{{ user.name }}</li>
    {% else %}
        <li>No users.</li>
    {% endfor %}
</ul>
```

To loop over a map, use the `items` filter to get its keys and values together:

```html
{% for name, score in scores|items %}
    {{ name }}: {{ score }}
{% endfor %}
```

A loop may skip items with a condition. `{% continue %}` moves on to the next item, and `{% break %}` ends the loop:

```html
{% for user in users if user.active %}
    {% if loop.index > 10 %}{% break %}{% endif %}

    <li>{{ user.name }}</li>
{% endfor %}
```

<a name="the-loop-variable"></a>
### The loop variable

Inside a loop, the `loop` variable describes the current iteration:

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

<a name="setting-variables"></a>
### Setting variables

`set` assigns a variable:

```html
{% set total = orders|map(attribute="total")|sum %}
```

A block form captures rendered markup:

```html
{% set greeting %}Welcome back, {{ user.name }}!{% endset %}
```

`with` sets variables for its block only:

```html
{% with heading = "Users", count = users|length %}
    <h2>{{ heading }} ({{ count }})</h2>
{% endwith %}
```

A variable set inside a loop is forgotten when the iteration ends. To keep a running total, set it on a `namespace`:

```html
{% set totals = namespace(paid=0) %}

{% for order in orders if order.paid %}
    {% set totals.paid = totals.paid + order.total %}
{% endfor %}

Paid: {{ totals.paid }}
```

<a name="layouts"></a>
## Layouts

Most pages share the same structure, such as a header, a navigation bar, and a footer. Repeating that markup in every view would mean editing every view to change it. Instead, define the structure once as a layout, with `block` tags that mark the parts each page fills in:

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

A page extends the layout and fills its blocks:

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

A block the page doesn't fill keeps the layout's content, as `sidebar` does here. To keep the layout's content and add to it, display `{{ super() }}` in the page's block:

```html
{% block sidebar %}
    {{ super() }}

    <p>Filter users by role.</p>
{% endblock %}
```

Layouts may extend other layouts, and you may render any block on its own as a [fragment](views.md#rendering-fragments).

<a name="including-views"></a>
### Including views

To include one view in another, use `include`. The included view sees the same data:

```html
{% include "partials.nav" %}
```

To give it data of its own, wrap it in `with`:

```html
{% with heading = "Users" %}
    {% include "partials.header" %}
{% endwith %}
```

To include a view that may not exist, add `ignore missing`, as in `{% include "partials.promo" ignore missing %}`.

<a name="components-with-macros"></a>
## Components with macros

Most applications repeat small pieces of markup, such as buttons and cards, across many pages. Macros are pieces of markup that take arguments, so you write each piece once and use it as a component. Arguments may have defaults, and you may pass them by position or by name. Define your macros in their own view:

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

Then import them in each view that uses them:

```html
{% import "components" as ui %}

{{ ui.button("Save", type="submit") }}

{% call ui.card("Orders") %}
    <p>{{ orders|length }} this week</p>
{% endcall %}
```

`call` passes markup to a macro, which displays it with `caller()`. To import macros by name, use `from`, as in `{% from "components" import button, card %}`.

<a name="component-attributes"></a>
### Component attributes

A component often needs to accept extra HTML attributes, such as a class or a `data-` attribute. Take them as a map, and display them with `attributes(..)`. A map is needed because a macro accepts only the arguments it names, and names like `data-order` can't be arguments.

The `merge` method sets the component's defaults. It adds a given `class` or `style` to the default, and any other given attribute replaces its default:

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

`attributes` escapes text and numbers. `true` displays the bare name, as in `disabled`, and `false`, `none`, or a missing value leaves the attribute out. `class` may be a list of classes and maps of classes to conditions, as in `["btn", {"active": is_active}]`.

For defaults whose names aren't valid arguments, pass `merge` a map first, as in `.merge({"aria-label": label}, class="icon")`. Attributes also have these methods:

| Method | |
| --- | --- |
| `only(..)`, `except(..)` | Only the attributes with the given names, or all but them: `attributes(attrs).except("id")`. |
| `has(name)` | Whether there's an attribute with the name. |
| `get(name)` | An attribute's value, or `none`. |

A component built on another may add to its attributes and pass them along:

```html
{% macro icon_button(icon, attrs={}) -%}
    {% call button(attrs=attributes(attrs).merge({"aria-label": icon}, class="icon-button")) %}
        <i class="icon-{{ icon }}"></i>
    {% endcall %}
{%- endmacro %}
```

<a name="laravels-helpers"></a>
## Laravel's helpers

Every template has functions for the work most pages share, such as loading assets, linking to routes, and protecting forms.

<a name="assets-with-vite"></a>
### Assets with Vite

The `vite` function renders the tags for your [Vite](https://vite.dev) entry points. While `npm run dev` runs, the tags point at the dev server for hot reloading. Otherwise, they point at your build from `npm run build`:

```html
<head>
    {{ vite("resources/css/app.css") }}
</head>
```

Each entry point must be listed in `input` in `vite.config.ts`. The skeleton lists only `resources/js/app.tsx`, which imports `resources/css/app.css` for its Inertia pages. To load the stylesheet on its own in a layout, add it to `input` too. For React, put `{{ vite_react_refresh() }}` before the `vite` call.

While the dev server runs in debug mode, the page also reloads after your application restarts with new code.

<a name="urls"></a>
### URLs

The `url` function generates a full URL to a path in your application:

```html
<a href="{{ url("/about") }}">About us</a>
```

`route` generates the URL of one of your routes. A template can't refer to a Rust function, so name the route's handler by its path, as `route:list` prints it. The last segments are enough, such as `posts::show` for `app::http::handlers::posts::show`:

```html
<a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
```

Arguments fill the route's `{placeholders}` in order, as with [`laravel::url::route`](urls.md#route-parameters). A map, such as a post, fills a placeholder with its `id`, or with the field the placeholder names, such as `slug` for `{post:slug}`. To use another field, pass it yourself, such as `post.slug`. Keyword arguments fill placeholders by name, or go into the query string:

```html
{{ route("posts::index") }}                       {# http://localhost/posts #}
{{ route("posts::show", post) }}                  {# http://localhost/posts/1 #}
{{ route("comments::show", post, comment) }}      {# http://localhost/posts/1/comments/2 #}
{{ route("posts::index", page=2) }}               {# http://localhost/posts?page=2 #}
```

If more than one handler's path ends with the name you give, rendering fails with an error that lists them. Name more of the path to pick one.

> [!WARNING]
> The compiler can't check these names, so renaming a handler or its module breaks the templates that name it. Tests that render your views catch the broken name.

`vendor_asset` generates the URL of an asset that a [package](packages.md#assets) serves, as in `{{ vendor_asset("inspire", "inspire.css") }}`.

<a name="head-metadata"></a>
### Head metadata

The `head` function renders the page's title, description, canonical link, and the rest of its [head metadata](head.md):

```html
<head>
    <meta charset="utf-8">
    {{ head() }}
</head>
```

Handlers set the page's metadata with `head::merge` before they return the view.

<a name="forms-and-csrf"></a>
### Forms and CSRF

Forms that post to routes in the `web` group need the session's [CSRF token](csrf.md). `csrf_field()` renders a hidden field for it:

```html
<form method="POST" action="/profile">
    {{ csrf_field() }}

    <!-- ... -->
</form>
```

`csrf_token()` returns the token itself, for JavaScript clients to send in an `X-CSRF-TOKEN` header. See [CSRF protection](csrf.md#javascript-and-inertia).

HTML forms can send only `GET` and `POST` requests. To call a `PUT`, `PATCH`, or `DELETE` route, add a hidden `_method` field, as [form method spoofing](routing.md#form-method-spoofing) describes:

```html
<form method="POST" action="{{ route("posts::destroy", post) }}">
    {{ csrf_field() }}
    <input type="hidden" name="_method" value="DELETE">

    <button type="submit">Delete post</button>
</form>
```

When a form fails [validation](validation.md#validating-in-a-handler), Laravel redirects back, and the view receives the field's errors. To show a field's first message, use `error(..)`. It returns nothing when the field has no errors, so it also works as a check. To keep what the user typed, use `old(..)`, which returns the submitted value, or else its second argument:

```html
<input name="email" value="{{ old("email", user.email) }}" class="{{ "invalid" if error("email") }}">

{% if error("email") %}
    <p class="error">{{ error("email") }}</p>
{% endif %}
```

Name a nested field with dots, as in `error("address.city")` and `old("address.city")`. `old` never returns password fields.

Every view also has an `errors` variable, which maps each field to all of its messages. Use it for a summary, as in `{% if errors %}`, or to list every message with `{% for message in errors.email|default([]) %}`. The `default` keeps the loop from failing for a field without errors. On a [page with several forms](validation.md#pages-with-several-forms), name the form to read its errors: `error("email", form="login")`.

<a name="session-data"></a>
### Session data

The `session` function reads a value from the [session](session.md), such as a flashed status message. A missing value is `none`:

```html
{% if session("status") %}
    <div class="alert">{{ session("status") }}</div>
{% endif %}
```

`csrf_token()`, `csrf_field()`, and `session(..)` need a session, so they work only in views rendered for routes in the `web` group.

<a name="filters"></a>
## Filters

Filters transform a value. Write them after the value with `|`. They may take arguments, and they chain from left to right:

```html
{{ name|title }}
{{ tags|join(", ") }}
{{ users|selectattr("active")|map(attribute="email")|join(", ") }}
```

<a name="available-filters"></a>
### Available filters

These are the filters you'll reach for most. MiniJinja's [filter reference](https://docs.rs/minijinja/latest/minijinja/filters/index.html) lists every filter and its arguments.

| Strings | |
| --- | --- |
| `upper`, `lower` | Changes the case. |
| `title`, `capitalize` | Capitalizes each word, or only the first. |
| `trim` | Removes whitespace from either end. |
| `replace(from, to)` | Replaces text. |
| `split(separator)`, `lines` | Splits into a list, or into lines. |
| `format(..)` | Fills `%s` placeholders: `"%s of %s"\|format(page, pages)`. |
| `urlencode` | Encodes for a URL's query string. |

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

| Numbers | |
| --- | --- |
| `round(precision)` | Rounds: `price\|round(2)`. |
| `abs` | The absolute value. |
| `int`, `float` | Converts to a number. |

| Dates | |
| --- | --- |
| `date(format)` | A date in [strftime's format](https://docs.rs/jiff/latest/jiff/fmt/strtime/), in UTC: `created_at\|date` is `October 5, 2026`, and `created_at\|date("%b %-d, %H:%M")` is `Oct 5, 14:30`. Pass `tz="America/Chicago"` to show it in another timezone. |
| `for_humans` | How long ago, or until: `created_at\|for_humans` is `3 minutes ago`, or `in 2 hours`, measured from [`laravel::now()`](time.md#the-current-time), so tests can move it. |

Both date filters read the dates that your models serialize, such as `2026-10-05T14:30:00Z` and `2026-10-05`.

| Maps | |
| --- | --- |
| `items` | The keys and values, for a loop. |
| `dictsort` | The keys and values, sorted by key. |

| Other | |
| --- | --- |
| `default(value)`, `d(value)` | A fallback for a missing value. |
| `safe` | Marks a value as markup, to display without escaping. |
| `escape`, `e` | Escapes a value now, as displaying it would. |
| `js` | A value as JavaScript, safe in scripts and quoted attributes. See [Passing data to scripts](#passing-data-to-scripts). |
| `tojson` | A value as JSON. |
| `pprint` | A readable form of any value, for debugging. |

<a name="custom-filters-and-functions"></a>
### Custom filters and functions

When the built-in filters don't cover what you need, you may add your own. In `src/app.rs`, call `minijinja` on the view config in `with_views`. Each filter or function is a plain Rust function or closure:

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

A package may add filters the same way, through `app.views().minijinja(...)` in its service provider's `register` method. Laravel re-exports MiniJinja as `laravel::view::minijinja`, for types such as `Value`. The [`minijinja-contrib`](https://docs.rs/minijinja-contrib) crate has more filters you may add, such as `truncate` and `wordcount`.

<a name="tests"></a>
<a name="checking-values"></a>
## Checking values

To check a value in a condition, such as whether a number is odd, write a test after the value with `is`, or negate it with `is not`:

```html
{% if user is defined %} ... {% endif %}
{% if loop.index is divisibleby(3) %}<hr>{% endif %}
{% if name is not none %} ... {% endif %}
```

MiniJinja's [test reference](https://docs.rs/minijinja/latest/minijinja/tests/index.html) lists every test. These are the common ones:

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

<a name="functions"></a>
## Functions

Besides [Laravel's helpers](#laravels-helpers), and `feature(..)` for [feature flags](feature-flags.md#sharing-features-with-pages), MiniJinja provides these functions:

| Function | |
| --- | --- |
| `range(stop)`, `range(start, stop, step)` | A list of numbers: `{% for i in range(1, 6) %}`. |
| `dict(..)` | A map from its arguments: `dict(size="large", color="red")`. |
| `namespace(..)` | An object that keeps values set inside loops. See [Setting variables](#setting-variables). |
| `debug()` | Everything the template can see. See [Debugging templates](#debugging-templates). |

<a name="whitespace-control"></a>
## Whitespace control

A `-` inside a tag's delimiter removes the whitespace on that side, including newlines:

```html
<ul>
    {%- for item in items %}
    <li>{{ item }}</li>
    {%- endfor %}
</ul>
```

<a name="what-isnt-supported"></a>
## What isn't supported

Some things that other template languages offer aren't available:

- **Methods of values.** Templates can't call methods such as `name.upper()`. Use [filters](#filters), and add your own for anything missing.
- **Rust code.** Templates can't run code of their own. Put logic in your handler, or in a [custom filter](#custom-filters-and-functions).
- **Component tags.** Tags such as `<x-button>` don't work. Use [macros](#components-with-macros).
- **Stacks.** A view can't push content into a stack that a layout displays elsewhere. Use blocks, or pass what a layout needs as data.
- **Translations.** Templates have no translation helper, and `{% trans %}` isn't available.

<a name="debugging-templates"></a>
## Debugging templates

A template that fails to render, such as one that displays a misspelled variable, causes a server error. In [debug mode](errors.md#debug-mode), the error page shows the template's file and line, with the source around it.

To see everything a template can see, display `debug()`:

```html
<pre>{{ debug() }}</pre>
```
