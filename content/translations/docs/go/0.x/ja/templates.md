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
多くのページには固定の HTML 以上の機能が必要です。例えば、注文ページにはログインユーザーの注文を並べ、登録フォームには前回送信時のエラーを表示し、全ページで同じヘッダーとフッターを共有します。Laravel の [views](views.md) は Go の [`html/template`](https://pkg.go.dev/html/template) パッケージで記述します。このパッケージは条件分岐、ループ、レイアウト、コンポーネントを提供し、各値を表示先に応じてエスケープします。Laravel は、ルートへのリンク、フォームの保護、アセットの読み込みなど、多くのページで共通する処理の関数を追加します。

<!--
> [!NOTE]
> To learn where view files live and how handlers pass data to them, check out the [views guide](views.md). For the full template language reference, check out the documentation of the [`text/template`](https://pkg.go.dev/text/template) package, whose syntax `html/template` shares.
-->
> [!NOTE]
> ビューファイルの配置場所や、ハンドラーからビューにデータを渡す方法については、[views guide](views.md)を参照してください。テンプレート言語の完全なリファレンスについては、[`text/template`](https://pkg.go.dev/text/template)パッケージのドキュメントを参照してください。`html/template`も同じ構文を使用します。

<a name="displaying-data"></a>
<!-- ## Displaying data -->
## Displaying data

<!-- To display data passed to a view, wrap it in double curly braces. A view receives one value from its handler, which the view calls `.`, and `.Title` reads that value's `Title` field. For example, if a handler returns `web.View("posts.show", post)`, your template may display the post like this: -->
ビューに渡されたデータを表示するには、二重の波括弧で囲んでください。ビューはハンドラから 1 つの値を受け取り、それを `.` と呼びます。`.Title` はその値の `Title` フィールドを読み取ります。例えば、ハンドラが `web.View("posts.show", post)` を返す場合、テンプレートでは次のように記事を表示できます。

```html
<!-- resources/views/posts/show.html -->

<article>
    <h1>{{.Title}}</h1>
    <p>{{.Votes}} votes</p>
</article>
```

<!-- Any [expression](#expressions) works inside the braces, including a value passed to a [formatting function](#formatting-values): -->
[formatting function](#formatting-values) に渡す値を含め、どの [expression](#expressions) も波括弧の中で使えます。

```html
Hello, {{.User.Name | upper}}. You have {{len .Orders}} orders.
```

<!-- You may also display values inside HTML attributes, like an image's URL or its alt text. Quote the attribute's value as you would in plain HTML: -->
画像のURLや代替テキストなど、HTML属性の中にも値を表示できます。通常のHTMLと同じように、属性値を引用符で囲んでください。

```html
<img src="{{.User.AvatarURL}}" alt="{{.User.Name}}">
```

<!-- Every view may also read your application's name, URL, and other settings with `config` (for example, `{{config.App.Name}}`). -->
どのビューからも、`config`を使ってアプリケーションの名前、URL、その他の設定を読み取れます（例：`{{config.App.Name}}`）。

<a name="escaping"></a>
<!-- ### Escaping -->
### Escaping

<!-- Every value is escaped for the place it appears, so user input that contains a `<script>` tag shows as text and never runs. A `javascript:` link that a user typed renders as `#ZgotmplZ`, which goes nowhere, and a value in a `style` attribute can't add a background image of the user's choosing. Booleans display as `true` or `false`: `aria-expanded="{{.Open}}"`. -->
すべての値は表示される場所に応じてエスケープされるため、`<script>`タグを含むユーザー入力はテキストとして表示され、実行されることはありません。ユーザーが入力した`javascript:`リンクは、どこにも移動しない`#ZgotmplZ`として出力されます。また、`style`属性内の値によって、ユーザーが選んだ背景画像が追加されることもありません。ブール値は`true`または`false`として表示されます：`aria-expanded="{{.Open}}"`。

<!-- A slice displays in Go's own format (like `[go web]`). To show a list as readable text, join its items with `join`: `{{.Tags | join ", "}}`. -->
スライスはGo独自の形式（`[go web]`など）で表示されます。リストを読みやすいテキストとして表示するには、`join`で要素を連結します：`{{.Tags | join ", "}}`。

<!-- To display HTML that you trust as it is (for example, the output of your own Markdown renderer), pass it from your handler as a `template.HTML`. To learn more, check out the views guide's section on [passing markup](views.md#passing-markup). -->
信頼できるHTML（たとえば、独自のMarkdownレンダラーの出力）をそのまま表示するには、ハンドラーから`template.HTML`として渡してください。詳しくは、ビューガイドの[passing markup](views.md#passing-markup)のセクションを参照してください。

<a name="missing-data"></a>
<!-- ### Missing data -->
### Missing data

<!-- A view fails to render when it reads a field that its data doesn't have (like a misspelled `{{.Titel}}`). It also fails when it reads a field through a nil pointer (for example, `{{.User.Name}}` on a page for a guest whose `User` is nil). To show something only when a value is there, use `with`. It skips its body when the value is empty or nil, and inside the body, `.` is the value: -->
ビューに渡されたデータに存在しないフィールド（スペルを間違えた`{{.Titel}}`など）を読み取ると、ビューのレンダリングは失敗します。nilポインターを介してフィールドを読み取った場合も失敗します（たとえば、`User`がnilであるゲスト向けのページで`{{.User.Name}}`を読み取る場合）。値が存在するときだけ何かを表示するには、`with`を使います。値が空またはnilの場合は本体がスキップされ、本体の中では`.`がその値を表します。

```html
{{with .User}}
    Hello, {{.Name}}
{{else}}
    Hello, guest
{{end}}
```

<!-- A map is more forgiving, and a key it doesn't have renders nothing. A nil pointer that you display on its own renders as `<nil>`, so give a nullable column a fallback with `default`: -->
マップはより寛容で、存在しないキーは何もレンダリングしません。nil ポインタをそのまま表示すると `<nil>` とレンダリングされるため、NULL を許可するカラムには `default` で代替値を指定してください。

```html
<p>{{.Bio | default "No bio yet."}}</p>
```

<a name="passing-data-to-scripts"></a>
<!-- ### Passing data to scripts -->
### Passing data to scripts

<!-- Sometimes a script on the page needs your handler's data, like the points of a chart. Inside a `<script>` element, a value is written as a JavaScript value, so a slice becomes an array and a string is quoted: -->
ページ内のスクリプトで、グラフの点など、ハンドラーのデータが必要になることがあります。`<script>`要素内では、値はJavaScriptの値として出力されるため、スライスは配列になり、文字列は引用符で囲まれます。

```html
<script>
    const points = {{.Points}};
</script>
```

<!-- For an attribute that holds JavaScript (like Alpine's `x-data`), encode the value as JSON with `json`. Always quote the attribute: -->
JavaScript を保持する属性（Alpine の `x-data` など）では、`json` を使って値を JSON にエンコードします。属性値は必ず引用符で囲んでください:

```html
<div x-data="{{json .Chart}}"></div>
```

<!--
> [!WARNING]
> Don't use `json` inside a `<script>` element. The view already writes values there as JavaScript, so `json`'s output would arrive as a quoted string rather than an object.
-->
> [!WARNING]
> `<script>` 要素内では `json` を使わないでください。ビューはすでにそこで値を JavaScript として出力するため、`json` の出力はオブジェクトではなく、引用符で囲まれた文字列として渡されます。

<a name="literal-braces"></a>
<!-- ### Literal braces -->
### Literal braces

<!-- Some frontend libraries, such as Vue, also use `{{ ... }}` in markup. To write those braces into the page rather than have the view read them, output them as a string. A string in backticks keeps everything inside it as it is, so you may write longer markup in it without escaping each brace: -->
Vue など一部のフロントエンドライブラリも、マークアップで `{{ ... }}` を使います。ビューにこれらの波括弧を解釈させずページに書き込むには、文字列として出力してください。バッククォートで囲んだ文字列は内容をそのまま保持するため、波括弧を個別にエスケープせずに長いマークアップを記述できます。

```html
<div id="app">{{`{{ message }} from {{ sender }}`}}</div>
```

<a name="comments"></a>
<!-- ### Comments -->
### Comments

<!-- `html/template` removes every HTML comment from a view, so `<!-- ... --&gt;` never reaches the browser. When you want to leave a note for whoever edits the view next, write a template comment instead: -->
`html/template` はビューからすべての HTML コメントを削除するため、`<!-- ... -->` はブラウザに届きません。次にビューを編集する人へメモを残す場合は、テンプレートコメントを記述してください。

```html
{{/* The public page of a published post. */}}
<h1>{{.Title}}</h1>
```

<!-- If a mail view needs Outlook's conditional comments, write them with the [`mso`](mail.md#outlook) function. -->
メールビューで Outlook の条件付きコメントが必要な場合は、[`mso`](mail.md#outlook) 関数で記述してください。

<a name="expressions"></a>
<!-- ## Expressions -->
## Expressions

<a name="values-fields-and-items"></a>
<!-- ### Values, fields, and items -->
### Values, fields, and items

<!-- Strings use double quotes, or backticks for a raw string that keeps backslashes as they are. Numbers and the booleans `true` and `false` are written as in Go. Templates have no syntax for lists and maps, so build them with `list` and `dict`: -->
文字列には二重引用符を使い、バックスラッシュをそのまま保持する生文字列にはバッククォートを使います。数値と真偽値 `true`、`false` は Go と同じように記述します。テンプレートにはリストやマップの構文がないため、`list` と `dict` で作成してください。

```html
{{"Hello"}} {{`C:\Reports`}} {{42}} {{3.14}} {{true}}

{{$zones := list "UTC" "America/Chicago"}}
{{$sizes := dict "small" 12 "large" 18}}
```

<!-- Read a field, or a map's key, with a dot. When a key isn't a valid name (like `first-name`), or when you want a list's item by its position, use `index`. Positions start at 0, and `last` returns a list's last item. `slice` takes part of a list, and `len` counts its items: -->
フィールドやマップのキーは、ドットを使って読み取ります。キーが有効な名前ではない場合（`first-name` など）や、位置を指定してリストの要素を取得したい場合は、`index` を使います。位置は 0 から始まり、`last` はリストの最後の要素を返します。`slice` はリストの一部を取り出し、`len` は要素数を数えます:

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
フィールドはメソッドでもかまいません。引数のないメソッドはフィールドのように読み取り、引数のあるメソッドは `{{.CreatedAt.Format "January 2, 2006"}}` のように名前の後に空白区切りで引数を取ります。メソッドが値とエラーを返す場合、エラーが nil でなければレンダリングは失敗します。

<a name="operators"></a>
<!-- ### Operators -->
### Operators

<!-- Templates have no operators like `==` or `+`. Comparisons and logic are functions, and like every function, they take their arguments after their name: -->
テンプレートには、`==` や `+` のような演算子はありません。比較と論理演算は関数であり、すべての関数と同様に、名前の後に引数を指定します:

<!--
| Functions | Meaning |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | Comparison: `eq .Status "paid"`. `eq` also takes several values, and passes when the first matches any of the others: `eq .Status "paid" "refunded"`. |
| `and` `or` `not` | Boolean logic. `and` stops at the first empty value, so `and .User .User.Verified` is safe for a guest. |
| `print`, `printf` | Joins values into text: `print "Order #" .ID`, or formats them as `fmt.Sprintf` does: `printf "%.2f" .Average`. |
| `x \| function` | A pipeline, which passes `x` as the function's last argument: `.Name \| upper`. |
| `(...)` | Groups a call inside another call: `len (index .Orders 0).Items`. |
-->
| 関数 | 意味 |
| --- | --- |
| `eq` `ne` `lt` `le` `gt` `ge` | 比較: `eq .Status "paid"`。`eq` は複数の値も受け取り、最初の値が他のいずれかの値と一致すると真になります: `eq .Status "paid" "refunded"`。 |
| `and` `or` `not` | ブール論理。`and` は最初の空の値で停止するため、`and .User .User.Verified` はゲストに対しても安全です。 |
| `print`, `printf` | 値を連結してテキストにします: `print "Order #" .ID`。または、`fmt.Sprintf` と同様に書式を設定します: `printf "%.2f" .Average`。 |
| `x \| function` | `x` を関数の最後の引数として渡すパイプライン: `.Name \| upper`。 |
| `(...)` | 別の呼び出しの中で呼び出しをグループ化します: `len (index .Orders 0).Items`。 |

<!-- Comparing values of different types (for example, the number `1` with the text `"1"`) fails the render with "incompatible types for comparison". Templates have no arithmetic, so add up values with `sum` from the [list functions](#working-with-lists), or work them out in your handler. For an inline choice between two values, write a short `if`: `{{if .Active}}Active{{else}}Inactive{{end}}`. -->
異なる型の値（たとえば、数値 `1` とテキスト `"1"`）を比較すると、「incompatible types for comparison」というエラーでレンダリングが失敗します。テンプレートでは算術演算ができないため、[list functions](#working-with-lists) の `sum` を使って値を合計するか、ハンドラー内で計算してください。2つの値のいずれかをインラインで選ぶには、短い `if` を記述します：`{{if .Active}}Active{{else}}Inactive{{end}}`。

<a name="control-structures"></a>
<!-- ## Control structures -->
## Control structures

<a name="if-statements"></a>
<!-- ### If statements -->
### If statements

<!-- Most pages show something different depending on their data, like a message for a customer who hasn't ordered anything yet. Use `if`, `else if`, and `else` to choose what to render: -->
ほとんどのページでは、まだ何も注文していない顧客へのメッセージなど、データに応じて異なる内容を表示します。`if`、`else if`、`else` を使って、レンダリングする内容を選択します：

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
条件を否定するには `not` を使います：`{{if not .User.Verified}}`。

<!-- To render something only in one environment (for example, an analytics script in production), compare the application's [environment](configuration.md#determining-the-current-environment) from `config`: -->
特定の環境でのみ何かをレンダリングするには（たとえば、本番環境での解析スクリプト）、`config` から取得したアプリケーションの [environment](configuration.md#determining-the-current-environment) を比較します：

```html
{{if eq config.App.Env "production"}}
    <script defer src="/js/analytics.js"></script>
{{end}}
```

<a name="checking-values"></a>
<!-- ### Checking values -->
### Checking values

<!-- A condition passes when its value isn't empty, so `{{if .Orders}}` checks whether there are any orders, and `{{if .Coupon}}` checks whether a `*Coupon` was set. These values count as empty: -->
条件は値が空でなければ真になるため、`{{if .Orders}}` は注文の有無を、`{{if .Coupon}}` は `*Coupon` が設定されたかどうかを確認します。次の値は空と見なされます。

<!--
| Value | Empty when it's |
| --- | --- |
| A boolean | `false`. |
| A number | `0`. |
| A string | `""`. |
| A slice or map | Without items, or nil. |
| A pointer or interface | nil. |
-->
| 値 | 空とみなされる条件 |
| --- | --- |
| 真偽値 | `false`。 |
| 数値 | `0`。 |
| 文字列 | `""`。 |
| スライスまたはマップ | 要素がない、または nil の場合。 |
| ポインタまたはインターフェース | nil の場合。 |

<!-- A struct is never empty, not even a zero `time.Time`. To check whether a time is set, call its `IsZero` method (`{{if not .ShippedAt.IsZero}}`), or store a nullable column as a `*time.Time`, which is nil when the column is `NULL`. -->
構造体は、ゼロ値の `time.Time` であっても空にはなりません。時刻が設定されているかを確認するには、その `IsZero` メソッドを呼び出すか（`{{if not .ShippedAt.IsZero}}`）、NULL を許容するカラムを `*time.Time` として格納します。この値は、カラムが `NULL` の場合に nil になります。

<a name="loops"></a>
<!-- ### Loops -->
### Loops

<!-- To render a list, loop over a slice, a map, or a number with `range`. Inside the loop, `.` is the current item, and `$` is still the view's data. You may name the item, as in `$user`, and add an `else` that renders when there's nothing to loop over: -->
一覧をレンダリングするには、`range` でスライス、マップ、または数値を反復してください。ループ内の `.` は現在の項目を指し、`$` は引き続きビューのデータを指します。`$user` のように項目に名前を付け、反復する対象がない場合にレンダリングする `else` を追加できます。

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
マップのキーと値を一緒に反復するには、両方に名前を付けてください。マップはキーの順序で反復されるため、毎回同じ順序の一覧がレンダリングされます。

```html
{{range $name, $score := .Scores}}
    {{$name}}: {{$score}}
{{end}}
```

<!-- You may skip an item with `{{continue}}`, or stop the loop early with `{{break}}`: -->
`{{continue}}` で項目をスキップしたり、`{{break}}` でループを早く終了したりできます。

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
スライスに 2 つの変数を指定すると、最初の変数は 0 から始まる項目のインデックスになります。インデックスが空なのは最初の項目だけなので、`{{if $i}}` は最初以外のすべての項目の前に区切り文字を書き込みます。

```html
{{range $i, $tag := .Tags}}{{if $i}}, {{end}}{{$tag}}{{end}}
```

<!-- To mark the first item, compare its index with `0`: `<li class="{{if eq $i 0}}first{{end}}">`. -->
最初の項目を示すには、そのインデックスを `0` と比較します：`<li class="{{if eq $i 0}}first{{end}}">`。

<a name="setting-variables"></a>
<!-- ### Setting variables -->
### Setting variables

<!-- When you use a value more than once, like an order total, assign it to a variable with `:=`: -->
注文合計のように、ある値を複数回使用する場合は、`:=` を使って変数に代入します。

```html
{{$total := sum "Total" .Orders}}
<p>Total: {{$total}}</p>
```

<!-- To change a variable later, assign it with `=`. A variable you change inside a loop keeps its new value on the next item and after the loop, so a loop may remember the previous item. For example, this list of orders, sorted by status, shows a heading each time the status changes: -->
後で変数を変更するには、`=` で代入してください。ループ内で変更した変数は次の項目でもループ後でも新しい値を保持するため、ループで前の項目を記憶できます。例えば、次の注文一覧はステータス順に並んでおり、ステータスが変わるたびに見出しを表示します。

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
`with` は、本体内の `.` を 1 つの値に設定し、その値が空なら本体をスキップします。

```html
{{with .Coupon}}<p>Coupon {{.Code}} applied.</p>{{end}}
```

<!-- For more than a little logic, write a [function of your own](#functions-of-your-own), or work the value out in the handler and pass it in. -->
少し複雑なロジックには、[function of your own](#functions-of-your-own) を記述するか、ハンドラで値を計算して渡してください。

<a name="layouts"></a>
<!-- ## Layouts -->
## Layouts

<!-- Most pages in an application share the same outer structure, such as a header, a navigation bar, and a footer. Define that shared structure once in a layout, and mark each place a page fills with a `block`. The markup inside a block is its default content: -->
アプリケーション内の多くのページは、ヘッダー、ナビゲーションバー、フッターなどの外側の構造を共有します。その共通構造をレイアウトに一度定義し、各ページが埋める箇所を `block` で示してください。ブロック内のマークアップがデフォルトの内容になります。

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
次に、各ページは `template` でレイアウトをレンダリングし、`define` で必要なブロックを埋めます。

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
ページで定義されていないブロックは、レイアウトのデフォルトの内容を保持します（上記のサイドバーなど）。Laravel は各ビューを、そのビューがインクルードするファイルと一緒に解析するため、`users.index` が定義する `content` が別のページに表示されることはありません。あるページでサイドバーを置き換えるには、そのブロックも定義します。

```html
{{define "sidebar"}}<p>Filter users by role.</p>{{end}}
```

<!-- A page's block replaces the layout's default content entirely. To keep the default navigation and add to it, move the navigation into a view of its own and [include it](#including-views) from both the layout and the page. -->
ページのブロックは、レイアウトのデフォルトの内容を完全に置き換えます。デフォルトのナビゲーションを保持したまま内容を追加するには、ナビゲーションを専用のビューに移し、レイアウトとページの両方から [include it](#including-views)。

<!-- `head` renders the page's `<title>` through your application's title template (for example, `Users · Laravel`), along with the description and social tags that the page's [head metadata](head.md) sets. A page may also set its own title by passing one to `head`: `{{head "Users"}}`. `head` writes its tags where you call it, so a call inside the page's `content` block would put the tags in the `<body>`. To let pages set the title, wrap the layout's `head` call in a block of its own: -->
`head` は、アプリケーションのタイトルテンプレートを通じてページの `<title>`（たとえば `Users · Laravel`）をレンダリングし、ページの [head metadata](head.md) が設定する説明とソーシャルタグもレンダリングします。ページは `head` にタイトルを渡して、独自のタイトルを設定することもできます：`{{head "Users"}}`。`head` は呼び出された場所にタグを書き出すため、ページの `content` ブロック内で呼び出すと、タグは `<body>` 内に配置されます。ページ側でタイトルを設定できるようにするには、レイアウトの `head` の呼び出しを専用のブロックで囲みます。

```html
{{block "head" .}}{{head}}{{end}}
```

<!-- Then a page defines the `head` block, and may build the title from its data: -->
その後、ページで `head` ブロックを定義し、データからタイトルを作成できます。

```html
{{define "head"}}{{head (print "Orders for " .Customer.Name)}}{{end}}
```

<!-- A layout may extend another layout. For example, `resources/views/admin/layout.html` might render `layout` and define `content` as the admin menu followed by `{{block "admin" .}}{{end}}`. Each admin page then renders `admin.layout` and fills the `admin` block. Any block may also be rendered on its own as a [fragment](views.md#rendering-fragments), like a form that htmx swaps in place. -->
レイアウトは別のレイアウトを拡張できます。たとえば、`resources/views/admin/layout.html` で `layout` をレンダリングし、`content` を管理メニューの後に `{{block "admin" .}}{{end}}` が続く内容として定義できます。各管理ページは `admin.layout` をレンダリングし、`admin` ブロックの内容を設定します。また、htmx がその場で差し替えるフォームのように、どのブロックも単独で [fragment](views.md#rendering-fragments) としてレンダリングできます。

<a name="including-views"></a>
<!-- ### Including views -->
### Including views

<!-- Some markup repeats within a page, like a card for each post in a list. To include one view in another, name the view with `template`, and pass it the data it needs: -->
一覧の各投稿に表示するカードのように、ページ内で繰り返し使われるマークアップもあります。あるビューを別のビューにインクルードするには、`template` でビュー名を指定し、必要なデータを渡します。

```html
{{range .Posts}}
    {{template "posts.card" .}}
{{end}}
```

<!-- `template` passes one value. To pass several values, build a map with `dict`, which takes names and values in pairs: -->
`template` は 1 つの値を渡します。複数の値を渡すには、名前と値をペアで受け取る `dict` でマップを作成してください。

```html
{{template "posts.card" (dict "Post" . "Compact" true)}}
```

<!-- `template` takes the view's name as written in the view, not a value from your data. To choose a view at run time (for example, a dedicated page for certain plans), choose the name in your handler. To learn how, check out the views guide's section on [determining if a view exists](views.md#determining-if-a-view-exists). -->
`template` は、データ内の値ではなく、ビュー内に記述されたビュー名を受け取ります。実行時にビューを選ぶには（たとえば、特定のプラン向けの専用ページなど）、ハンドラーで名前を選択します。方法については、ビューガイドの[determining if a view exists](views.md#determining-if-a-view-exists)のセクションを参照してください。

<a name="components"></a>
<!-- ## Components -->
## Components

<!-- Most applications repeat small pieces of markup, like buttons and cards, across many pages. Write each piece once as a view in `resources/views/components`, and include it wherever you need it. A component that wraps other markup (for example, a card around its content) takes that markup as one of its values: -->
ほとんどのアプリケーションでは、ボタンやカードなどの小さなマークアップを多くのページで繰り返し使用します。それぞれを `resources/views/components` 内のビューとして一度だけ記述し、必要な場所でインクルードします。他のマークアップを囲むコンポーネント（たとえば、コンテンツを囲むカード）は、そのマークアップを値の1つとして受け取ります。

```html
<!-- resources/views/components/card.html -->

<section class="card">
    <h2>{{.Title}}</h2>
    {{.Content}}
</section>
```

<!-- A view can't write the card's content inside the `template` call. Instead, the page writes each card's content as a block of its own, and `render` turns the block into HTML for the card to show. The block reads the data that you pass to `render`, which is the page's own data in this example: -->
ビューでは、`template` 呼び出しの中にカードの内容を書けません。代わりに、ページで各カードの内容を独立したブロックとして記述し、`render` でカードが表示する HTML に変換します。ブロックは `render` に渡したデータを読み取り、この例ではページ自身のデータを使います。

```html
{{template "components.card" (dict "Title" "Orders" "Content" (render "orders" .))}}
{{template "components.card" (dict "Title" "Invoices" "Content" (render "invoices" .))}}

{{define "orders"}}<p>{{len .Orders}} this week</p>{{end}}
{{define "invoices"}}<p>{{len .Invoices}} unpaid</p>{{end}}
```

<!-- `render` escapes the block's values as it renders the block, so the card displays the HTML that `render` returns without escaping it again. -->
`render` はブロックのレンダリング時にその値をエスケープするため、カードは `render` が返す HTML を再度エスケープせずに表示します。

<a name="component-attributes"></a>
<!-- ### Component attributes -->
### Component attributes

<!-- Reusable components often need to accept extra HTML attributes, like a class or a `data-` attribute. Take the attributes as a map, and write them on the component's element with `merge`, which adds the component's defaults. A `class` or `style` that the page passes adds to the default, and any other attribute the page passes replaces the default: -->
再利用可能なコンポーネントでは、クラスや `data-` 属性など、追加の HTML 属性を受け取る必要がよくあります。属性をマップとして受け取り、コンポーネントのデフォルト値を追加する `merge` を使って、コンポーネントの要素に書き出します。ページから渡される `class` または `style` はデフォルト値に追加され、ページから渡されるその他の属性はデフォルト値を置き換えます。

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
`disabled` などのブール属性は、`true` の場合は値なしでレンダリングされ、`false` の場合は省略されます。

<!-- `merge` escapes every attribute value using Go's `html/template` rules for that attribute. If you need to pass a trusted URL, script, or style through `merge`, wrap it in `template.URL`, `template.JS`, or `template.CSS` in your handler: -->
`merge` は、各属性に対する Go の `html/template` のルールに従って、すべての属性値をエスケープします。信頼できる URL、スクリプト、スタイルを `merge` 経由で渡す必要がある場合は、ハンドラー内で `template.URL`、`template.JS`、または `template.CSS` でラップしてください。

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
Laravel は、アセットの読み込み、URL の生成、head メタデータのレンダリング、フォームの保護、セッションデータの読み取りなど、多くのページに共通する処理のための関数をすべてのビューに提供します。各ヘルパーは、現在のリクエストなど、必要なものをレンダリング時に読み取るため、自分でリクエストを引き渡す必要はありません。

<!-- Every helper works in views that `web.View` renders, and in views that [`view.Render`](views.md#rendering-a-view-to-a-string) renders with a request. A [mail view](mail.md#mail-views), or a view that a job or a command renders, has no request. There, the helpers that read the request fail the render: `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, `errors`, `session`, `auth`, `guest`, `can`, `cannot`, and `head`. The other helpers still work: `user` returns nothing, `feature` works for application-wide flags or when you pass a scope, `route` and `url` build URLs that start with `APP_URL`, and `vite`, `viteAsset`, and `vendorAsset` need only the application. -->
すべてのヘルパーは、`web.View` がレンダリングするビューと、[`view.Render`](views.md#rendering-a-view-to-a-string) がリクエスト付きでレンダリングするビューで動作します。[mail view](mail.md#mail-views) や、ジョブまたはコマンドがレンダリングするビューには、リクエストがありません。その場合、リクエストを読み取るヘルパーを使用するとレンダリングが失敗します。該当するのは、`csrfField`、`csrfToken`、`old`、`selected`、`checked`、`error`、`errors`、`session`、`auth`、`guest`、`can`、`cannot`、`head` です。その他のヘルパーは引き続き動作します。`user` は何も返さず、`feature` はアプリケーション全体のフラグに対して、またはスコープを渡した場合に動作し、`route` と `url` は `APP_URL` で始まる URL を生成し、`vite`、`viteAsset`、`vendorAsset` はアプリケーションのみを必要とします。

<a name="assets-with-vite"></a>
<!-- ### Assets with Vite -->
### Assets with Vite

<!-- Your layout loads its scripts and styles through [Vite](vite.md). `vite` writes the `<script>` and `<link>` tags for your entry points, pointing to Vite's development server while it runs and to your production build otherwise. For React entry points, call `viteReactRefresh` before `vite`. `viteAsset` returns the URL of an image or font that Vite versioned: -->
レイアウトは [Vite](vite.md) を通じてスクリプトとスタイルを読み込みます。`vite` はエントリーポイントの `<script>` と `<link>` タグを書き込み、Vite の開発サーバーが実行中ならそのサーバーを、それ以外では本番ビルドを指します。React のエントリーポイントでは、`vite` の前に `viteReactRefresh` を呼び出してください。`viteAsset` は Vite がバージョンを付けた画像やフォントの URL を返します。

```html
<head>
    {{viteReactRefresh}}
    {{vite "resources/css/app.css" "resources/js/app.tsx"}}
</head>
<img src="{{viteAsset "resources/images/logo.png"}}" alt="Acme">
```

<!-- To learn how to run Vite, list your entry points, and give a script of your own the request's `cspNonce`, check out the [asset bundling guide](vite.md). -->
Vite の実行、エントリーポイントの指定、独自のスクリプトへのリクエストの `cspNonce` の設定方法は、[asset bundling guide](vite.md) を参照してください。

<a name="urls"></a>
<!-- ### URLs -->
### URLs

<!-- Writing URLs by hand means editing every view when a route's path changes. Instead, build the URL to a [named route](routing.md#named-routes) with `route`, which uses the host that the request arrived at. Give the route's parameters as names and values in pairs. A parameter that isn't in the route's path goes in the query string: -->
URL を手書きすると、ルートのパスが変わったときにすべてのビューを編集する必要があります。代わりに、リクエストを受けたホストを使う `route` で [named route](routing.md#named-routes) の URL を生成してください。ルートパラメータは名前と値のペアで渡します。ルートのパスにないパラメータはクエリ文字列に入ります。

```html
<a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
<a href="{{route "posts.index" "page" 2}}">Next page</a>
```

<!-- If the route doesn't exist or a parameter is missing, the render fails, so a broken link shows up as an error in your tests rather than as a dead link on your site. To learn how to write those tests, check out the views guide's section on [testing views](views.md#testing-views). -->
ルートが存在しない場合やパラメーターが不足している場合はレンダリングが失敗するため、リンク切れはサイト上の無効なリンクとしてではなく、テストでエラーとして現れます。こうしたテストの書き方については、ビューガイドの[testing views](views.md#testing-views)のセクションを参照してください。

<!-- For a path that has no route name (like a page that `route.View` registers), `url` builds the full URL: `{{url "/about"}}`. To link to an asset shipped by a [package](packages.md#assets), call `vendorAsset` (`{{vendorAsset "inspire" "inspire.css"}}`). To render a paginator's page links, include Laravel's `pagination::links` view (`{{template "pagination::links" .Posts}}`). To learn more, check out the pagination guide's section on [rendering links in views](pagination.md#rendering-links-in-views). -->
ルート名のないパス（`route.View` が登録するページなど）では、`url` が完全な URL を構築します：`{{url "/about"}}`。[package](packages.md#assets) に同梱されたアセットにリンクするには、`vendorAsset` を呼び出します（`{{vendorAsset "inspire" "inspire.css"}}`）。ページネーターのページリンクをレンダリングするには、Laravel の `pagination::links` ビューをインクルードします（`{{template "pagination::links" .Posts}}`）。詳しくは、ページネーションガイドの [rendering links in views](pagination.md#rendering-links-in-views) のセクションをご覧ください。

<a name="head-metadata"></a>
<!-- ### Head metadata -->
### Head metadata

<!-- The `head` function renders the page's title, description, and social tags from its [head metadata](head.md). Call it inside your layout's `<head>` element: -->
`head` 関数は、ページの [head metadata](head.md) からタイトル、説明、ソーシャルタグをレンダリングします。レイアウトの `<head>` 要素内で呼び出してください。

```html
<head>
    <meta charset="utf-8">
    {{head}}
</head>
```

<!-- Handlers customize a page's metadata with `head.Merge` before returning the view: `head.Merge(r, head.Head{Title: "Users"})`. To let a page set its title from inside a layout, check out the section on [layouts](#layouts). -->
ハンドラーは、ビューを返す前に `head.Merge` を使ってページのメタデータをカスタマイズします：`head.Merge(r, head.Head{Title: "Users"})`。ページがレイアウト内からタイトルを設定できるようにするには、[layouts](#layouts) のセクションをご覧ください。

<a name="forms-and-csrf"></a>
<!-- ### Forms and CSRF -->
### Forms and CSRF

<!-- Each form that posts to your application must include the [CSRF](csrf.md) token, and `csrfField` writes the hidden `_token` field that holds it. HTML forms can only send `GET` and `POST`, so a form that updates or deletes a record also adds `methodField` with the method the route expects: -->
アプリケーションに POST するすべてのフォームには [CSRF](csrf.md) トークンを含める必要があり、`csrfField` がそのトークンを持つ非表示の `_token` フィールドを書き込みます。HTML フォームが送信できるのは `GET` と `POST` だけなので、レコードを更新または削除するフォームには、ルートが想定するメソッドを指定した `methodField` も追加します。

```html
<form method="POST" action="{{route "posts.update" "post" .ID}}">
    {{csrfField}}
    {{methodField "PUT"}}

    <!-- ... -->
</form>
```

<!-- `csrfToken` returns the CSRF token itself, for JavaScript that sends it in an `X-CSRF-TOKEN` header. To learn more about sending the CSRF token from JavaScript, check out the CSRF protection guide's section on [JavaScript and Inertia](csrf.md#javascript-and-inertia). -->
`csrfToken` は、JavaScript が `X-CSRF-TOKEN` ヘッダーで送信するための CSRF トークンそのものを返します。JavaScript から CSRF トークンを送る方法は、CSRF 保護ガイドの [JavaScript and Inertia](csrf.md#javascript-and-inertia) を参照してください。

<a name="validation-errors-and-old-input"></a>
<!-- ### Validation errors and old input -->
### Validation errors and old input

<!-- After a form fails [validation](validation.md), Laravel redirects the user back to the form. `error` returns a field's first message, or `""` when the field has none, and `old` returns what the user typed, so the page can show both: -->
フォームの [validation](validation.md) が失敗すると、Laravel はユーザーをフォームへリダイレクトします。`error` はフィールドの最初のメッセージを返し、なければ `""` を返します。`old` はユーザーの入力値を返すため、ページに両方を表示できます。

```html
<label for="title">Title</label>
<input id="title" name="title" value="{{old "title"}}">

{{with error "title"}}<p class="error">{{.}}</p>{{end}}
```

<!-- Name a nested field with dots, as in `{{old "address.city"}}`. `old` never returns password fields. -->
`{{old "address.city"}}` のように、ネストしたフィールド名はドットで指定してください。`old` はパスワードフィールドを返しません。

<!-- An edit form starts with the record's current values. Pass the current value to `old` as its default, whatever its type, and the field shows that value until the user submits the form. A number shows as text, and a `nil` pointer shows nothing. After a failed submission, the field shows what the user typed, and a field the user emptied stays empty: -->
編集フォームはレコードの現在の値で始まります。型にかかわらず現在の値を `old` のデフォルト値として渡すと、ユーザーがフォームを送信するまでその値が表示されます。数値はテキストとして表示され、`nil` ポインタは何も表示しません。送信が失敗するとユーザーの入力値が表示され、ユーザーが空にしたフィールドは空のままになります。

```html
<input name="title" value="{{old "title" .Book.Title}}">
<input name="pages" value="{{old "pages" .Book.Pages}}">
<textarea name="notes">{{old "notes" .Book.Notes}}</textarea>
```

<!-- Select menus and checkboxes need a little more, because each option decides on its own whether it's chosen. For a select menu, `selected` reports whether an option is the field's choice, from what the user submitted or else from the current value. For checkboxes and radio buttons, `checked` reports whether the box is checked, from the same two sources. Values match when they display as the same text, so the number `3` matches the submitted text `"3"`, and a list (like a post's tags) matches any of its items: -->
選択メニューとチェックボックスでは、各選択肢が選択されているかどうかを個別に判断するため、もう少し処理が必要です。選択メニューでは、`selected` がユーザーの送信内容、またはそれがなければ現在の値に基づいて、その選択肢がフィールドで選択されているかどうかを返します。チェックボックスとラジオボタンでは、`checked` が同じ 2 つの情報源に基づいて、チェックされているかどうかを返します。値は同じテキストとして表示される場合に一致するため、数値 `3` は送信されたテキスト `"3"` と一致し、リスト（投稿のタグなど）はそのいずれかの項目と一致します：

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
単独のチェックボックスは現在の値として `bool` を受け取れます。初期状態が未チェックの新規フォームでは `false` を使えます。ブラウザは未チェックのチェックボックスについて何も送信しないため、その前に同名の非表示フィールドを置いてください。これにより、送信が失敗しても、ユーザーがチェックを外したチェックボックスは未チェックのままになります。

```html
<input type="hidden" name="published" value="0">
<input
    type="checkbox"
    name="published"
    value="1"{{if checked "published" 1 .Post.Published}} checked{{end}}
>
```

<!-- To list every message above the form, loop over `errors`. It lists the fields in the order your form's struct declares them, so the list reads top to bottom like the form: -->
フォームの上にすべてのメッセージを並べるには、`errors` を反復してください。フォームの構造体で宣言した順にフィールドが並ぶため、フォームと同じく上から下へ読めます。

```html
{{with errors}}
    <ul class="errors">
        {{range .}}{{range .Messages}}<li>{{.}}</li>{{end}}{{end}}
    </ul>
{{end}}
```

<!-- If a page has [several forms](validation.md#pages-with-several-forms) whose errors go in named bags, pass the bag's name last: `{{error "email" "login"}}` and `{{errors "login"}}`. To learn how to show a form's errors without a redirect (for example, for a form that htmx swaps in place), check out the views guide's section on [rendering fragments](views.md#rendering-fragments). -->
ページに、エラーが名前付きバッグに格納される [several forms](validation.md#pages-with-several-forms) がある場合は、バッグ名を最後に渡します：`{{error "email" "login"}}` と `{{errors "login"}}`。リダイレクトせずにフォームのエラーを表示する方法（たとえば、htmx がその場で差し替えるフォームの場合）については、ビューガイドの [rendering fragments](views.md#rendering-fragments) のセクションをご覧ください。

<a name="users-and-abilities"></a>
<!-- ### Users and abilities -->
### Users and abilities

<!-- Most layouts show something different to a logged-in user, like their name in place of a **Log in** link. `auth` reports whether a user is logged in, and `guest` reports whether the visitor is a guest. `user` returns the logged-in user, or nothing for a guest, so `with` shows the user's name only when there is a user: -->
ほとんどのレイアウトでは、ログイン済みのユーザーに対して、**ログイン**リンクの代わりに名前を表示するなど、表示内容を変えます。`auth` はユーザーがログインしているかどうかを返し、`guest` は訪問者がゲストかどうかを返します。`user` はログイン済みのユーザーを返し、ゲストの場合は何も返さないため、`with` はユーザーが存在する場合にのみユーザー名を表示します：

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
著者が閲覧する記事の **編集** リンクなど、一部のリンクはアクセス可能なユーザーにだけ意味があります。そのようなユーザーにだけリンクを表示するには、`can` に [ability](authorization.md) を渡してください。`cannot` は逆に動作します。ビューは渡された関数しか呼び出せないため、[functions of your own](#functions-of-your-own) の説明に従い、`bootstrap/app.go` の `ViewFuncs` にポリシーを追加してください。ビューの値はポインタではないため、記事を値として受け取り、そのアドレスをポリシーに渡してください。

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
`can` はハンドラ内の `auth.Can` と同じように能力を確認するため、ハンドラでユーザーが編集できる記事を判断する必要はありません。

<!--
> [!WARNING]
> Hiding a link doesn't protect the action behind it. The handler for the action must still call [`auth.Authorize`](authorization.md#checking-abilities).
-->
> [!WARNING]
> リンクを非表示にしても、そのリンク先のアクションは保護されません。そのアクションのハンドラーでは、引き続き [`auth.Authorize`](authorization.md#checking-abilities) を呼び出す必要があります。

<a name="feature-flags"></a>
<!-- ### Feature flags -->
### Feature flags

<!-- To show or hide part of a page behind a [feature flag](feature-flags.md), call `feature` with the flag's stored name. It checks the flag for the logged-in user (or globally for an application-wide flag), returning its type's zero value (`false` or `""`) when inactive or the flag's value when active. For a flag scoped to another model, like a team, pass the scope as the second argument: -->
[feature flag](feature-flags.md) に応じてページの一部を表示または非表示にするには、保存されているフラグ名を指定して `feature` を呼び出します。ログイン済みのユーザーに対してフラグを確認し（アプリケーション全体のフラグの場合はグローバルに確認）、無効な場合はその型のゼロ値（`false` または `""`）を、有効な場合はフラグの値を返します。チームなど、別のモデルをスコープとするフラグの場合は、第 2 引数にスコープを渡します：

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
フォームを保存した後は、リダイレクトがセッションに [flashed](responses.md#redirecting-with-flashed-session-data) したステータスメッセージをよく表示します。`session` はセッションの値を読み取り、該当する値がなければ何も返さないため、`with` は本体をスキップします。

```html
{{with session "status"}}<div class="alert">{{.}}</div>{{end}}
```

<!-- `shared` reads a value that a middleware shared with every view (for example, the team the user works in): `{{with shared "team"}}{{.Name}}{{end}}`. To learn how to share one, check out the views guide's section on [sharing data with all views](views.md#sharing-data-with-all-views). -->
`shared` は、ミドルウェアがすべてのビューと共有した値（たとえば、ユーザーが所属するチーム）を読み取ります：`{{with shared "team"}}{{.Name}}{{end}}`。値を共有する方法については、ビューガイドの [sharing data with all views](views.md#sharing-data-with-all-views) のセクションをご覧ください。

<!-- `csrfField`, `csrfToken`, `old`, `selected`, `checked`, `error`, and `session` need a session. On routes outside the `web` middleware group, they render or return nothing. -->
`csrfField`、`csrfToken`、`old`、`selected`、`checked`、`error`、`session`にはセッションが必要です。`web`ミドルウェアグループ外のルートでは、何も描画せず、何も返しません。

<a name="formatting-values"></a>
<!-- ## Formatting values -->
## Formatting values

<!-- Values often need formatting before they reach the page, like a date in your customer's format or a name in title case. Laravel gives every view the formatting functions most pages need. A function that takes options takes the value last, so you may also pass the value through a pipeline with `|`, and chain pipelines from left to right: -->
値はページに表示される前に、顧客が使う形式の日付やタイトルケースの名前などに整形する必要がよくあります。Laravelは、ほとんどのページで必要となる整形関数をすべてのビューに提供します。オプションを受け取る関数は値を最後の引数として受け取るため、`|`を使ってパイプライン経由で値を渡し、パイプラインを左から右へとつなげることもできます。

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
| 関数 | 結果 |
| --- | --- |
| `upper`, `lower` | 値のテキストを大文字または小文字にしたもの。 |
| `title` | 各単語の先頭を大文字に変換: `{{title "a nice title"}}` は `A Nice Title` になります。 |
| `date` | [layout](https://pkg.go.dev/time#pkg-constants)形式の`time.Time`。別のものを指定しない限り`January 2, 2006`：`{{date "Jan 2, 15:04" .PlacedAt}}`。そのロケーションで表示するには、レイアウトの後にロケーションを指定します：`{{date "Jan 2, 15:04" "America/Chicago" .PlacedAt}}`。時点ではなく日付を保持する`date`列の場合は、ロケーションを省略します。 |
| `forHumans` | ある時刻からどれくらい経過したか、またはその時刻まであとどれくらいか: `3 minutes ago`、または`in 2 hours`。 |
| `compactForHumans` | ある時刻からの経過時間、またはある時刻までの残り時間を、単位を省略形にして表示します。`{{compactForHumans .CreatedAt}}` は `3 minutes ago` の代わりに `3m ago` を表示します。 |
| `now` | アプリケーションのクロックの現在時刻。テストでは [time travel](testing.md#time-travel) がこのクロックを進めます: `{{date "2006" now}}`。 |
| `default` | `""`、`0`、`nil`、またはゼロ値の `time.Time` などの空の値に対する代替値: `{{.Bio \| default "No bio yet."}}`。 |
| `round` | 整数、または指定した小数点以下の桁数に丸めた数値: `{{round 2 .Average}}`。[`numeric.Decimal`](database.md#dates-times-and-decimals) は正確に丸め、その小数点以下の桁数を保持するため、`19.5` の `{{round 2 .Price}}` は `19.50` になります。 |

<!-- `date`, `forHumans`, and `compactForHumans` also take a [`date.Date`](time.md#calendar-dates). Both relative formats show `today` for today's date. All three render nothing for a nil or zero `time.Time` or `date.Date`, so a nullable column or an empty create-form model doesn't need an `if` around it. -->
`date`、`forHumans`、`compactForHumans` は [`date.Date`](time.md#calendar-dates) も受け取ります。2 つの相対形式は、今日の日付を `today` と表示します。3 つとも nil またはゼロ値の `time.Time` や `date.Date` には何もレンダリングしないため、NULL を許可するカラムや空の新規作成フォームのモデルを `if` で囲む必要はありません。

<a name="working-with-lists"></a>
<!-- ### Working with lists -->
### Working with lists

<!-- A page often needs a list in a different shape than your handler loaded it (for example, orders grouped by their status). Laravel adds these list functions to every view: -->
ページでは、ハンドラーが読み込んだものとは異なる形式のリストが必要になることがよくあります（たとえば、ステータス別にグループ化された注文など）。Laravel は、すべてのビューに次のリスト関数を追加します。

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
| 関数 | 結果 |
| --- | --- |
| `list` | 固定の選択肢など、指定した値のリスト: `{{range list "UTC" "America/Chicago"}}`。 |
| `join` | 区切り文字で連結した、テキストとしての各項目: `{{.Tags \| join ", "}}`。 |
| `first`, `last` | 最初または最後の要素。空のリストの場合は何も返しません。 |
| `sort` | 順序どおりに、またはフィールドで並べ替えられた項目: `{{range sort "Name" .Users}}`。 |
| `reverse`, `unique` | 順序を逆にした項目、または重複を除いた項目。 |
| `pluck` | 各項目のフィールド: `{{pluck "Email" .Users \| join ", "}}`。 |
| `groupBy` | フィールドを共有するグループにまとめられた項目。各グループには、その`Key`と`Items`が含まれます。 |
| `batch` | グリッド用に、指定した数の項目を各行に配置したもの: `{{range batch 3 .Products}}`。 |
| `sum`, `min`, `max` | 数値またはフィールドの合計値、最小値、最大値：`{{sum "Total" .Orders}}`。 |
| `seq` | 1 から最後の数まで、または最初の数から最後の数までの数値: `{{range seq 1 5}}`。 |

<!-- A field may name a nested field (like `Author.Name`) or a key of a map. Money kept as [`numeric.Decimal`](database.md#dates-times-and-decimals) works with each function, so `sum` adds amounts exactly, and `sort`, `min`, and `max` compare them as numbers. `min` and `max` of an empty list return nothing, so pair them with `default` or `with`. -->
フィールドには、ネストされたフィールド（`Author.Name` など）やマップのキーを指定できます。[`numeric.Decimal`](database.md#dates-times-and-decimals) として保持されている金額は各関数で扱えるため、`sum` は金額を正確に加算し、`sort`、`min`、`max` は数値として比較します。空のリストに対する `min` と `max` は何も返さないため、`default` または `with` と組み合わせてください。

<!-- For example, this orders page groups the orders by their status and shows each group's total: -->
たとえば、この注文ページでは注文をステータス別にグループ化し、各グループの合計を表示します。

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
組み込み関数で必要な処理をまかなえない場合（たとえば、顧客向けに注文ステータスの名前を付ける場合）は、`bootstrap/app.go` の `ViewFuncs` オプションに独自の関数を追加します。各関数は通常の Go 関数です。`ViewFuncs` は各レンダリングのコンテキストである `ctx` を受け取るため、リクエストやアプリケーションを必要とする関数は、Laravel のヘルパーと同様に `ctx` から読み取ります。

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
`daysLeft` は `date.Now(ctx)` を使ってアプリケーションの時計から時刻を読み取るため、テスト内で [time travel](testing.md#time-travel) を行うと、その時刻も変わります。

<!-- The `str`, `number`, and `date` packages have more functions than every view gets, such as `str.Limit` for shortening a description and `number.Cents` for showing an amount of money. You may add any of them to `ViewFuncs` as well. A generic function needs its type in brackets (`number.Cents[int64]`): -->
`str`、`number`、`date` パッケージには、すべてのビューで利用できる関数以外にも、説明を短くする `str.Limit` や金額を表示する `number.Cents` などの関数があります。これらもどれでも `ViewFuncs` に追加できます。ジェネリック関数では、角括弧内に型を指定する必要があります（`number.Cents[int64]`）。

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
追加できるほかの関数（`str.Excerpt`、`number.FileSize`、`date.ForHumans` など）については、[strings and numbers guide](strings.md) と [dates and time guide](time.md) を参照してください。

<!-- A view passes each value to a function as it is, without converting it. So a function that takes a `string` fails on a named string type, such as `type Status string`, and the render stops with the error "wrong type for value; expected string". To accept such values, take `any` and format the value with `fmt.Sprint`, or take your own type: -->
ビューは各値を変換せず、そのまま関数に渡します。そのため、`string` を受け取る関数は、`type Status string` のような名前付き文字列型では失敗し、「wrong type for value; expected string」というエラーでレンダリングが停止します。このような値を受け取るには、`any` を受け取って `fmt.Sprint` で値を整形するか、独自の型を受け取るようにします。

```go
"headline": func(value any) string { return str.Headline(fmt.Sprint(value)) },
```

<!-- If your function has the same name as one of Laravel's helpers, your views use your function instead. A package may add functions for every view with `app.ViewFuncs`. To learn more, check out the package guide's section on [what a package can add](packages.md#what-a-package-can-add). -->
独自の関数が Laravel のヘルパと同名の場合、ビューは独自の関数を使います。パッケージは `app.ViewFuncs` で全ビューに関数を追加できます。詳細は、パッケージガイドの [what a package can add](packages.md#what-a-package-can-add) を参照してください。

<a name="whitespace-control"></a>
<!-- ## Whitespace control -->
## Whitespace control

<!-- Adding `-` inside a tag's braces removes the whitespace, including newlines, on that side of the tag. Put a space between the `-` and the rest of the tag, because `{{-3}}` is the number -3: -->
タグの波括弧内に `-` を追加すると、タグのその側にある改行を含む空白が削除されます。`{{-3}}` は数値の -3 になるため、`-` とタグの残りの部分の間に空白を入れてください。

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
Laravel はアプリケーションの起動時にすべてのビューを解析します。解析できないビューや、定義されていない関数を呼び出すビューがあると、ファイル名を示すエラーが発生してアプリケーションが停止します。

<!-- A misspelled field or view name (`{{.Titel}}`) parses fine and fails only when that line renders. The request then gets a `500` response, and the error names the view and the line. A mistake in a branch that rarely runs (for example, inside `{{if .Refunded}}`) can wait a long time to show up. To catch it early, give each view a [test](views.md#testing-views) that renders each of its branches. -->
フィールド名やビュー名のスペルが間違っていても（`{{.Titel}}`）、解析は正常に行われ、その行がレンダリングされたときに初めてエラーになります。その場合、リクエストには `500` レスポンスが返され、エラーにはビュー名と行が示されます。めったに実行されない分岐内の間違い（たとえば、`{{if .Refunded}}` の内部）は、表面化するまでに長い時間がかかることがあります。早期に発見するには、各ビューに、そのすべての分岐をレンダリングする[test](views.md#testing-views)を用意してください。

<!-- When a view doesn't show what you expect, look at the data it has. `dump` renders a value in Go syntax inside a `<pre>` element, and puts each field on a line of its own. For a pointer, `dump` shows the value it points to, so a nullable column reads `&"Pays by ACH"`, and `{{dump user}}` shows the logged-in user's fields: -->
ビューに期待どおりの内容が表示されない場合は、そのビューが持つデータを確認してください。`dump` は、`<pre>` 要素内に Go の構文で値をレンダリングし、各フィールドをそれぞれ別の行に表示します。ポインタの場合、`dump` は参照先の値を表示するため、NULL を許容するカラムは `&"Pays by ACH"` と表示され、`{{dump user}}` はログイン中のユーザーのフィールドを表示します：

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
`dump` は [debug mode](errors.md#debug-mode) でだけレンダリングされるため、ビューに残し忘れた `dump` 呼び出しが本番環境で表示されることはありません。
